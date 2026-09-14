import "server-only";
import { z } from "zod";
import { sha256Canonical } from "@/lib/decision-context/v0/canonical";
import {
  JUDGMENT_VERSION,
  PROMPT_VERSION,
  POLICY_VERSION,
  JudgmentError,
  proposalSchema,
  assessmentSchema,
  type DecisionContext,
  type JudgmentRun,
  type ModelRoute,
  type RunPolicy,
  type Evidence,
  type ResearchRequest,
  type RunStatus,
} from "./contracts";
import { validateProposal, validateAssessment, mergeEvidence } from "./evidence";
import { ASSESSOR_PROMPT, STRATEGIST_PROMPT } from "./prompts";
import { runNumericalResearch } from "./numerical-tools";
import { costMicrousd, reserveModelCost, routeModel, type JudgmentProvider } from "./provider";

export function newRun(input: {
  id: string;
  operationId: string;
  actorId: string;
  question: string;
  context: DecisionContext;
  policy: RunPolicy;
  now: string;
  supersedesRunId?: string | null;
  mode?: JudgmentRun["mode"];
  ablations?: JudgmentRun["ablations"];
  routes: ModelRoute[];
}): JudgmentRun {
  if (!input.policy.enabled)
    throw new JudgmentError(
      "PERMISSION_MISSING",
      "Business permission for AI reasoning is disabled.",
    );
  const question = z.string().trim().min(5).max(2000).parse(input.question);
  const ablations = input.ablations ?? { memory: true, research: true, challenge: true };
  const context = structuredClone(input.context);
  if (!ablations.memory)
    context.evidence = context.evidence.filter((e) => e.kind !== "reviewed_observation");
  return {
    version: JUDGMENT_VERSION,
    id: input.id,
    operationId: input.operationId,
    actorId: input.actorId,
    tenantId: context.tenantId,
    businessId: context.businessId,
    revision: 0,
    question,
    context,
    policy: input.policy,
    promptVersion: PROMPT_VERSION,
    policyVersion: POLICY_VERSION,
    mode: input.mode ?? "workflow",
    ablations,
    status: "active",
    phase: "diagnose",
    createdAt: input.now,
    deadline: new Date(Date.parse(input.now) + input.policy.deadlineSeconds * 1000).toISOString(),
    supersedesRunId: input.supersedesRunId ?? null,
    proposal: null,
    proposalHistory: [],
    assessment: null,
    challenge: null,
    research: [],
    calls: [],
    spentMicrousd: 0,
    revisionRounds: 0,
    repairAttempts: 0,
    stopReason: "",
    nextStep: {
      owner: "system",
      action: "Assess the business evidence",
      resolvesWhen: "A bounded recommendation is ready for review",
    },
    preparedRecordId: null,
    ledgerExperimentId: null,
    cacheKey: sha256Canonical({
      tenant: context.tenantId,
      business: context.businessId,
      question,
      source: context.sourceKey,
      execution: context.executionKey,
      policy: input.policy,
      prompt: PROMPT_VERSION,
      routes: input.routes,
      ablations,
      mode: input.mode ?? "workflow",
    }),
  };
}
export interface StepDependencies {
  provider: JudgmentProvider;
  routes: ModelRoute[];
  // Persistence claims one lease before this function. Each awaitable tool rechecks current scope.
  authorize: () => Promise<{ policy: RunPolicy; sourceKey: string; executionKey: string }>;
  retrieve: (request: ResearchRequest) => Promise<{ evidence: Evidence[]; limitation: string }>;
  now?: () => string;
  signal?: AbortSignal;
}
export function stopRun(
  run: JudgmentRun,
  status: RunStatus,
  reason: string,
  owner: JudgmentRun["nextStep"]["owner"] = "operator",
): JudgmentRun {
  run.status = status;
  run.stopReason = reason;
  run.nextStep = {
    owner,
    action:
      status === "ready_for_review"
        ? "Review the recommendation and prepare selected work"
        : reason,
    resolvesWhen:
      status === "ready_for_review"
        ? "A human reviews the exact work version; preparation grants no execution approval"
        : "The identified dependency is resolved and a new or permitted resumed run is requested",
  };
  return run;
}
async function revalidate(run: JudgmentRun, deps: StepDependencies) {
  const current = await deps.authorize();
  if (!current.policy.enabled || sha256Canonical(current.policy) !== sha256Canonical(run.policy))
    throw new JudgmentError(
      "PERMISSION_MISSING",
      "Business consent or reasoning limits changed. Start a new authorized run.",
    );
  if (
    current.sourceKey !== run.context.sourceKey ||
    current.executionKey !== run.context.executionKey
  )
    throw new JudgmentError(
      "STALE_CONTEXT",
      "Evidence or reviewed outcomes changed. Create a new recommendation linked to this one.",
    );
  if (
    run.context.evidence.some((e) => e.tenantId !== run.tenantId || e.businessId !== run.businessId)
  )
    throw new JudgmentError(
      "ACCESS_DENIED",
      "The run contains evidence outside its permitted business.",
    );
  const now = deps.now?.() ?? new Date().toISOString();
  if (run.context.evidence.some((e) => e.validUntil && Date.parse(e.validUntil) <= Date.parse(now)))
    throw new JudgmentError(
      "STALE_CONTEXT",
      "A source or reviewed observation expired. Retrieve current evidence before continuing.",
    );
}
const researchIdentity = (r: ResearchRequest) =>
  sha256Canonical({
    method: r.method,
    question: r.question.toLowerCase().replace(/\W+/g, " ").trim(),
  });

/** One persisted, resumable task. There are no external action ports and delegation depth is zero. */
export async function advanceRun(
  original: JudgmentRun,
  deps: StepDependencies,
): Promise<JudgmentRun> {
  const run = structuredClone(original);
  if (run.status !== "active") return run;
  const now = deps.now ?? (() => new Date().toISOString());
  const started = Date.now();
  const wasAborted = () => deps.signal?.aborted;
  if (wasAborted()) return stopRun(run, "cancelled", "The operator cancelled this reasoning run.");
  if (Date.parse(now()) >= Date.parse(run.deadline))
    return stopRun(run, "budget_reached", "The run's time allowance ended.");
  try {
    await revalidate(run, deps);
    if (run.phase === "research") {
      const pending = run.proposal!.researchRequests.slice(
        0,
        Math.max(0, run.policy.maxResearch - run.research.length),
      );
      // Questions are independent; one shared call/time budget and no recursive delegation.
      const seen = new Set(run.research.map((r) => researchIdentity(r.request)));
      const outputs = await Promise.all(
        pending.map(async (request) => {
          const key = researchIdentity(request);
          const base = { request, evidenceIds: [] as string[], retrievedAt: now() };
          if (seen.has(key))
            return {
              result: {
                ...base,
                status: "duplicate" as const,
                limitation: "This decision question has already been investigated.",
              },
              evidence: [] as Evidence[],
            };
          seen.add(key);
          if (["customer_research", "public_primary_source"].includes(request.method))
            return {
              result: {
                ...base,
                status: "unavailable" as const,
                limitation:
                  request.method === "customer_research"
                    ? "Requires actual permitted customer research; public browsing cannot substitute for it."
                    : "Public research is not connected to this run. Obtain a current permitted primary source.",
              },
              evidence: [] as Evidence[],
            };
          await revalidate(run, deps);
          try {
            const result =
              request.method === "private_records"
                ? await deps.retrieve(request)
                : runNumericalResearch(request, run.context.evidence, now());
            if (
              result.evidence.some(
                (e) => e.tenantId !== run.tenantId || e.businessId !== run.businessId,
              )
            )
              throw new JudgmentError(
                "ACCESS_DENIED",
                "Research returned another business's evidence.",
              );
            return {
              result: {
                ...base,
                status: "retrieved" as const,
                evidenceIds: result.evidence.map((e) => e.id),
                limitation: result.limitation,
              },
              evidence: result.evidence,
            };
          } catch (error) {
            if (
              error instanceof JudgmentError &&
              ["ACCESS_DENIED", "STALE_CONTEXT", "PERMISSION_MISSING"].includes(error.code)
            )
              throw error;
            return {
              result: {
                ...base,
                status: "unavailable" as const,
                limitation:
                  "Permitted private retrieval failed; the missing fact remains unresolved.",
              },
              evidence: [] as Evidence[],
            };
          }
        }),
      );
      for (const output of outputs) {
        run.research.push(output.result);
        run.context.evidence = mergeEvidence(run.context.evidence, output.evidence);
      }
      await revalidate(run, deps);
      run.phase = "revise";
      return run;
    }
    if (run.calls.length >= run.policy.maxCalls)
      return stopRun(
        run,
        "budget_reached",
        "The model-call allowance is exhausted; the current proposal remains unapproved.",
      );
    const isAssessment = run.phase === "assess" || run.phase === "challenge";
    let route = routeModel(deps.routes, run.policy, isAssessment ? "assess" : "diagnose", now());
    const operationId = `${run.id}:${run.calls.length + 1}`;
    const request = {
      operationId,
      task: isAssessment ? ("assess" as const) : ("diagnose" as const),
      instructions: isAssessment ? ASSESSOR_PROMPT : STRATEGIST_PROMPT,
      route,
      schema: z.toJSONSchema(isAssessment ? assessmentSchema : proposalSchema) as Record<
        string,
        unknown
      >,
      data: {
        task: run.phase,
        decisionQuestion: run.question,
        context: run.context,
        previousProposal: run.proposal,
        challenge: run.challenge,
        researchResults: run.research,
        previousAssessment: run.assessment,
        taskContract: {
          decisionQuestion: run.question,
          allowedTools: ["private_records", "binary_analysis", "binary_sample_plan"],
          expectedOutput: isAssessment
            ? "claim support and substantive objections"
            : "marketing-judgment.v1",
          completionCriterion: "Useful defensible recommendation or concrete unresolved decision",
          deadline: run.deadline,
          remainingCalls: run.policy.maxCalls - run.calls.length,
          remainingMicrousd: run.policy.maxRunMicrousd - run.spentMicrousd,
          delegationDepth: 0,
        },
        repair: run.repairAttempts
          ? "Previous output failed structural/evidence validation. Correct reference identity, unsupported facts, memory coverage and schema; do not manufacture facts."
          : null,
      },
    };
    const requiredBytes =
      Buffer.byteLength(
        JSON.stringify({
          instructions: request.instructions,
          data: request.data,
          schema: request.schema,
        }),
        "utf8",
      ) + 4096;
    route = routeModel(deps.routes, run.policy, request.task, now(), requiredBytes);
    request.route = route;
    const reserved = reserveModelCost(request);
    if (run.spentMicrousd + reserved > run.policy.maxRunMicrousd)
      return stopRun(
        run,
        "budget_reached",
        "The next model call would exceed the remaining inference budget.",
      );
    const timeout = Math.max(1, Math.min(90_000, Date.parse(run.deadline) - Date.parse(now())));
    const timeoutSignal = AbortSignal.timeout(timeout);
    const signal = deps.signal ? AbortSignal.any([deps.signal, timeoutSignal]) : timeoutSignal;
    const receipt = {
      route: structuredClone(route),
      operationId,
      task: run.phase,
      model: route.model,
      providerResponseId: null as string | null,
      inputTokens: null as number | null,
      outputTokens: null as number | null,
      reservedMicrousd: reserved,
      chargedMicrousd: reserved,
      durationMs: 0,
      status: "unknown" as "completed" | "failed" | "unknown",
      promptVersion: PROMPT_VERSION,
    };
    run.calls.push(receipt);
    run.spentMicrousd += reserved;
    let output: unknown;
    try {
      const response = await deps.provider.generate({ ...request, signal });
      receipt.providerResponseId = response.responseId;
      receipt.model = response.model;
      receipt.inputTokens = response.inputTokens;
      receipt.outputTokens = response.outputTokens;
      receipt.chargedMicrousd = costMicrousd(route, response.inputTokens, response.outputTokens);
      receipt.status = "completed";
      run.spentMicrousd += receipt.chargedMicrousd - reserved;
      output = response.output;
      if (
        response.inputTokens > route.maxInputTokens ||
        response.outputTokens > route.maxOutputTokens ||
        run.spentMicrousd > run.policy.maxRunMicrousd
      )
        return stopRun(
          run,
          "budget_reached",
          "Provider usage exceeded its configured reservation; reconcile actual cost before another run.",
          "administrator",
        );
    } catch (error) {
      if (
        error instanceof JudgmentError &&
        ["MODEL_UNAVAILABLE", "MODEL_MISMATCH"].includes(error.code)
      ) {
        receipt.status = "failed";
        receipt.chargedMicrousd = 0;
        run.spentMicrousd -= reserved;
      }
      throw error;
    } finally {
      receipt.durationMs = Date.now() - started;
    }
    await revalidate(run, deps);
    if (wasAborted())
      return stopRun(
        run,
        "cancelled",
        "Cancelled after the current provider call; usage is retained.",
      );
    try {
      if (isAssessment) {
        const assessment = validateAssessment(output, run.proposal!, run.context);
        if (run.phase === "challenge") {
          run.challenge = assessment;
          run.phase = "revise";
          return run;
        }
        run.assessment = assessment;
        const badFacts = assessment.claims.some(
          (a) =>
            a.status !== "supported" &&
            ["business_fact", "external_fact", "observation"].includes(
              run.proposal!.claims.find((c) => c.id === a.claimId)!.kind,
            ),
        );
        if (
          badFacts ||
          assessment.uncataloguedMaterialAssertions.length ||
          assessment.objections.some((o) => o.material)
        ) {
          if (run.revisionRounds < 2 && run.calls.length + 2 <= run.policy.maxCalls) {
            run.phase = "revise";
            return run;
          }
          return stopRun(
            run,
            "needs_revision",
            "Material claims or objections remain unresolved. Review the marked evidence before preparing work.",
          );
        }
        run.phase = "complete";
        return stopRun(run, "ready_for_review", run.proposal!.stoppingReason);
      }
      const proposal = validateProposal(output, run.context);
      if (run.proposal) {
        run.proposalHistory.push(run.proposal);
        run.revisionRounds++;
      }
      run.proposal = proposal;
      if (
        run.ablations.research &&
        proposal.nextTask === "investigate" &&
        !run.research.length &&
        run.policy.maxResearch > 0 &&
        proposal.researchRequests.length &&
        run.calls.length + 2 <= run.policy.maxCalls
      )
        run.phase = "research";
      else if (
        run.mode === "workflow" &&
        run.ablations.challenge &&
        !run.challenge &&
        (proposal.nextTask === "challenge" ||
          proposal.mechanisms.length >= 3 ||
          proposal.candidates.some((c) => c.experimentIntent !== "none")) &&
        run.calls.length + 3 <= run.policy.maxCalls
      )
        run.phase = "challenge";
      else run.phase = "assess";
      return run;
    } catch (error) {
      if (run.repairAttempts < 1 && run.calls.length < run.policy.maxCalls) {
        run.repairAttempts++;
        return run;
      }
      if (error instanceof JudgmentError) throw error;
      throw new JudgmentError(
        "INVALID_MODEL_OUTPUT",
        "The model response failed structured-output validation after one repair attempt.",
      );
    }
  } catch (error) {
    const code = error instanceof JudgmentError ? error.code : "RUN_FAILED";
    const message =
      error instanceof JudgmentError
        ? error.message
        : "The reasoning task failed. No unsupported output or execution approval was saved.";
    const status: RunStatus =
      code === "CANCELLED"
        ? "cancelled"
        : code === "EXTERNAL_OUTCOME_UNKNOWN" || run.calls.at(-1)?.status === "unknown"
          ? "external_outcome_unknown"
          : code === "STALE_CONTEXT"
            ? "stale_context"
            : ["MODEL_UNAVAILABLE", "PERMISSION_MISSING", "ACCESS_DENIED"].includes(code)
              ? "unavailable"
              : "failed";
    return stopRun(run, status, message, status === "unavailable" ? "administrator" : "operator");
  }
}
