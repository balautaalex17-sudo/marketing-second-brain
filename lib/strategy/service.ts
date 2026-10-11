import "server-only";
import { z } from "zod";
import { createHash } from "node:crypto";
import { loadOperatorBusiness } from "@/lib/operator/overview-service";
import { loadKnowledgeHub } from "@/lib/operator/knowledge-service";
import { connectedIntelligence } from "@/lib/operator/intelligence";
import { judgmentWorkspaceView, readJudgment } from "@/lib/ai-judgment/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { loadExecutionWorkspace } from "@/lib/execution/service";
import { blankPlan } from "@/lib/execution/demo";
import { applyCommand } from "@/lib/execution/workflow";
import type { ExecutionRecord } from "@/lib/execution/contracts";
import { enrichResearchContext, researchReferences } from "@/lib/research/model";
import { deliveryReferences } from "@/lib/delivery/model";
import { loadResearchEngine } from "@/lib/research-engine/server";
import { researchGraph } from "@/lib/research-engine/projection";
import type { IntelligenceModel } from "@/lib/operator/intelligence";
import { applyStrategyCommand, emptyStrategy, newPriority } from "./model";
import {
  strategyCommandSchema,
  strategySchema,
  type Reference,
  type Strategy,
  type StrategyCommand,
  type StrategyView,
} from "./contracts";

interface PlanningRpc {
  rpc(
    name: string,
    args: Record<string, unknown>,
  ): PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>;
}
export async function loadResearchKnowledge(
  context: IntelligenceModel,
): Promise<IntelligenceModel> {
  if (!context.businessId || context.sample) return context;
  context = researchGraph(context, (await loadResearchEngine(context.businessId)).runs);
  const response = await ((await createSupabaseServerClient()) as unknown as PlanningRpc).rpc(
    "load_strategy_workspace",
    { p_business_id: context.businessId },
  );
  if (response.error)
    return {
      ...context,
      unavailable:
        context.unavailable ||
        "Research knowledge could not load. Other context is shown; reload to try again.",
    };
  if (!response.data) return context;
  const parsed = strategySchema.safeParse(response.data);
  if (!parsed.success || parsed.data.businessId !== context.businessId)
    return {
      ...context,
      unavailable:
        "Research knowledge could not be validated. Reload or contact your workspace administrator.",
    };
  return enrichResearchContext(context, parsed.data);
}
export async function loadStrategyWorkspace(businessId: string): Promise<StrategyView> {
  const { business, tenant, membership } = await loadOperatorBusiness(businessId);
  const actor = { id: tenant.userId, tenantId: tenant.tenantId, businessId, role: membership.role };
  const [hub, execution, judgment, saved] = await Promise.all([
    loadKnowledgeHub(businessId),
    loadExecutionWorkspace(businessId).catch(() => null),
    judgmentWorkspaceView(businessId),
    (async () =>
      ((await createSupabaseServerClient()) as unknown as PlanningRpc).rpc(
        "load_strategy_workspace",
        { p_business_id: businessId },
      ))(),
  ]);
  const context = connectedIntelligence(hub);
  const base = `/app/businesses/${businessId}`;
  const references: Reference[] = context.records.map((r) => ({
    id: r.id,
    title: r.title,
    kind: r.kind,
    version: createHash("sha256")
      .update(
        JSON.stringify([
          r,
          r.sourceIds.map((id) => context.sources.find((source) => source.id === id) ?? null),
        ]),
      )
      .digest("hex"),
    detail: r.description,
    href: `${base}/memory?section=${r.kind === "gap" ? "gaps" : r.kind === "assumption" ? "assumptions" : r.kind === "knowledge" ? "knowledge" : "graph"}&selected=${encodeURIComponent(r.id)}`,
  }));
  for (const source of context.sources)
    references.push({
      id: `source:${source.id}`,
      title: source.name,
      kind: "source",
      version: createHash("sha256").update(JSON.stringify(source)).digest("hex"),
      detail: source.description,
      href: `${base}/memory?section=sources&selected=${encodeURIComponent(source.id)}`,
    });
  for (const run of hub.runs)
    for (const evidence of run.evidence) {
      if (!references.some((r) => r.id === evidence.id))
        references.push({
          id: evidence.id,
          title: evidence.content.slice(0, 100),
          detail: evidence.content,
          kind: evidence.kind,
          version: createHash("sha256").update(JSON.stringify(evidence)).digest("hex"),
          href: `${base}/memory?run=${encodeURIComponent(run.id)}&record=${encodeURIComponent(`run:${evidence.id}`)}`,
        });
    }
  let state = emptyStrategy(tenant.tenantId, businessId);
  let unavailable = saved.error
    ? "Planning storage is unavailable. Apply and verify the Strategy workspace migration in the approved environment before saving."
    : undefined;
  if (saved.data) {
    const parsed = strategySchema.safeParse(saved.data);
    if (
      !parsed.success ||
      parsed.data.businessId !== businessId ||
      parsed.data.tenantId !== tenant.tenantId
    )
      unavailable =
        "Planning records could not be validated. Reload or contact your workspace administrator.";
    else state = parsed.data;
  }
  return {
    state,
    actor,
    context: enrichResearchContext(context, state),
    references: deliveryReferences(state, execution?.records ?? [], researchReferences(state, references), false),
    execution: execution?.records ?? [],
    readOnly: membership.role === "viewer" || !!business.archived_at || !!unavailable,
    unavailable,
    sample: false,
    availableRuns: judgment.runs
      .filter((r) => r.proposal)
      .map((r) => ({ id: r.id, title: r.question })),
  };
}

function stableId(key: string) {
  const hash = createHash("sha256").update(key).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}
export async function saveStrategy(
  businessId: string,
  cycleId: string,
  revision: number,
  raw: StrategyCommand,
) {
  z.uuid().parse(businessId);
  z.number().int().nonnegative().parse(revision);
  const command = strategyCommandSchema.parse(raw);
  const view = await loadStrategyWorkspace(businessId);
  if (view.readOnly) throw new Error(view.unavailable ?? "This workspace is read-only.");
  if (view.state.revision !== revision)
    throw new Error("The plan changed in another session. Reload before saving.");
  const at = new Date().toISOString();
  const requestId = crypto.randomUUID();
  const cycle = view.state.cycles.find((c) => c.id === cycleId);
  let execution: ExecutionRecord | null = null;
  let linkedId = "";
  if (command.type === "investigate" || command.type === "prepare") {
    if (!cycle) throw new Error("Planning cycle is unavailable.");
    const id = command.type === "prepare" ? command.id : command.target;
    const p = cycle.priorities.find((p) => p.id === id);
    const existingId =
      command.type === "prepare" ? p?.commitment?.executionId : cycle.investigations[id];
    linkedId = existingId || stableId(`${businessId}:${cycleId}:${id}:${command.type}`);
    if (!existingId) {
      const plan = blankPlan("authenticated");
      plan.methodology = command.type === "investigate" ? "exploratory" : "operational_check";
      plan.title = command.type === "investigate" ? command.question : (p?.title ?? "");
      plan.objective =
        command.type === "investigate"
          ? `Resolve evidence for ${p?.title ?? id}`
          : (p?.outcome ?? "");
      plan.primaryMetric = p?.measurement || "Review the evidence and record the next decision";
      plan.rationale = p?.why || "Operator requested investigation";
      plan.decisionId = `strategy:${cycleId}:${id}`;
      plan.prerequisites = p?.prerequisites || "Review the scope before execution";
      plan.evidence = (p?.evidenceIds ?? []).flatMap((id) => {
        const ref = view.references.find((r) => r.id === id);
        return ref
          ? [
              {
                id,
                title: ref.title,
                detail: ref.detail || ref.title,
                source: ref.href,
                recordedAt: "",
              },
            ]
          : [];
      });
      execution = applyCommand(
        null,
        {
          type: "create",
          workType: command.type === "investigate" ? "research_study" : "operational_verification",
          plan,
        },
        { ...view.actor, mode: "authenticated" },
        linkedId,
        requestId,
        at,
      );
    }
  }
  let state: Strategy;
  if (command.type === "import") {
    if (!cycle) throw new Error("Create a planning cycle first.");
    const run = await readJudgment(businessId, command.runId);
    if (run.tenantId !== view.actor.tenantId || run.businessId !== businessId || !run.proposal)
      throw new Error("Saved reasoning is unavailable in this business.");
    state = structuredClone(view.state);
    const dest = state.cycles.find((c) => c.id === cycleId)!;
    const proposal = run.proposal;
    for (const candidate of proposal.candidates) {
      const key = `judgment:${run.id}:${candidate.id}`;
      if (dest.priorities.some((p) => p.sourceKey === key)) continue;
      const p = newPriority(
        {
          title: candidate.title,
          outcome: candidate.objective,
          why:
            proposal.selection.candidateId === candidate.id
              ? proposal.selection.whyNow
              : candidate.mechanism,
          measurement: candidate.successObservation,
          stageId: "",
          evidenceIds: candidate.evidenceIds.filter((id) =>
            view.references.some((r) => r.id === id),
          ),
          evidenceAssessment: proposal.uncertainty.evidenceStrength,
          impact: `${candidate.objective}. Estimate only; ${proposal.uncertainty.recommendationUncertainty}`,
          effort: candidate.effort,
          cost: candidate.costs ?? "Not estimated",
          timeToLearn: "Not estimated",
          tradeoffs: candidate.risks.join("; "),
          alternatives: proposal.selection.whyNotAlternative,
          dependencies: [],
          prerequisites: candidate.dependencies.join("; "),
        },
        stableId(key),
        dest.strategyVersion,
        key,
      );
      const rank = proposal.selection.orderedCandidateIds.indexOf(candidate.id);
      p.rank = rank >= 0 ? rank + 1 : null;
      p.orderReason = proposal.selection.whyThis;
      dest.priorities.push(p);
    }
    const stageId = stableId(`${run.id}:diagnosis`);
    if (!dest.stages.some((s) => s.id === stageId))
      dest.stages.push({
        id: stageId,
        title: "Saved diagnosis",
        metric: "",
        value: "",
        definition: "",
        window: "",
        measuredAt: run.createdAt,
        assessment: "Provisional",
        observation: proposal.observedProblemOrOpportunity,
        evidenceIds: [],
        checks: proposal.selection.wouldChangeDecision.join("; "),
        causes: proposal.mechanisms.map((m) => ({
          id: stableId(`${run.id}:${m.id}`),
          title: m.explanation.slice(0, 120),
          observation: m.explanation,
          rationale: `Hypothesis from saved reasoning. ${m.assumptions.join("; ")}`,
          evidenceIds: m.supportingEvidenceIds.filter((id) =>
            view.references.some((r) => r.id === id),
          ),
          opposingIds: m.opposingEvidenceIds.filter((id) =>
            view.references.some((r) => r.id === id),
          ),
          alternatives: proposal.mechanisms
            .filter((other) => other.id !== m.id)
            .map((other) => other.explanation)
            .join("; ")
            .slice(0, 4000),
          checks: m.discriminatingObservation,
        })),
      });
    if (!dest.mainStageId) dest.mainStageId = stageId;
    dest.priorities
      .filter((p) => p.sourceKey.startsWith(`judgment:${run.id}:`))
      .forEach((p) => {
        p.stageId = stageId;
      });
    if (
      dest.priorities.length === cycle.priorities.length &&
      dest.stages.length === cycle.stages.length
    )
      return { state: view.state, execution: view.execution };
    state.revision++;
    dest.events.push({
      id: requestId,
      at,
      actor: view.actor.id,
      action: "import",
      target: `stage:${stageId}`,
      detail: `Imported candidates and provisional diagnosis from saved reasoning: ${run.question}`,
      strategyVersion: dest.strategyVersion,
      evidenceIds: [],
    });
    state = strategySchema.parse(state);
  } else
    state = applyStrategyCommand(
      view.state,
      cycleId,
      command,
      view.actor,
      view.references,
      view.execution,
      at,
      requestId,
      linkedId,
    );
  if (state.revision === revision) return { state, execution: view.execution };
  const client = createSupabaseAdminClient() as unknown as PlanningRpc;
  const result = await client.rpc("save_strategy_workspace", {
    p_business_id: businessId,
    p_tenant_id: view.actor.tenantId,
    p_actor_id: view.actor.id,
    p_expected_revision: revision,
    p_request_id: requestId,
    p_state: state,
    p_execution: execution,
  });
  if (result.error)
    throw new Error(
      result.error.code === "40001"
        ? "Another session changed the plan. Reload and review before saving."
        : result.error.code === "42501"
          ? "Your current permissions do not allow this change."
          : "The change was not saved. Planning or execution storage is unavailable; reload and try again.",
    );
  return {
    state: strategySchema.parse(result.data),
    execution: execution ? [...view.execution, execution] : view.execution,
  };
}
