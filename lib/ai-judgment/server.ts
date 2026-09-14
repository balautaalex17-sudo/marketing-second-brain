import "server-only";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { loadOperatorBusiness } from "@/lib/operator/overview-service";
import { loadExecutionWorkspace, saveExecutionCommand } from "@/lib/execution/service";
import { loadMeasurementWorkspace } from "@/lib/measurement/manual-import-service";
import { buildDecisionEvidenceBundle } from "@/lib/decision-context/v0/server";
import { sha256Canonical } from "@/lib/decision-context/v0/canonical";
import { JudgmentError, runPolicySchema, type JudgmentRun } from "./contracts";
import { parseRun } from "./storage-validation";
import { contextFromBundle, executionSourceKey } from "./evidence";
import { configuredProvider, createOpenAIProvider } from "./provider";
import { newRun, advanceRun } from "./runner";
import { compileGuidedWork } from "./compiler";
import { compileLearningCandidate } from "./learning";
import { compileJudgmentLedger } from "./ledger-compiler";
import { createProductionAtomicLedgerDraftAdapter } from "@/lib/closed-loop/v1/atomic-ledger-adapter";

interface RpcClient {
  rpc(
    name: string,
    args: Record<string, unknown>,
  ): PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>;
}
const trustedClient = () => createSupabaseAdminClient() as unknown as RpcClient;
function databaseError(code?: string): never {
  throw new JudgmentError(
    code === "42501"
      ? "ACCESS_DENIED"
      : code === "40001" || code === "23505"
        ? "STATE_CHANGED"
        : "STORAGE_UNAVAILABLE",
    code === "42501"
      ? "Current business permission and explicit AI consent are required."
      : code === "40001" || code === "23505"
        ? "The run, evidence, or active task changed. Reload; do not redispatch an uncertain operation."
        : "Authoritative reasoning storage or its configured budget is unavailable. Verify the local migration and business policy.",
  );
}
export async function loadJudgmentWorkspace(businessId: string) {
  const { business, membership, tenant } = await loadOperatorBusiness(businessId);
  const scope = { tenantId: tenant.tenantId, businessId: business.id };
  const client = (await createSupabaseServerClient()) as unknown as RpcClient;
  const response = await client.rpc("load_ai_judgment_workspace", { p_business_id: businessId });
  if (response.error) databaseError(response.error.code);
  const value = z.object({ policy: z.unknown(), runs: z.array(z.unknown()) }).parse(response.data);
  const policy = value.policy === null ? null : runPolicySchema.parse(value.policy);
  return {
    ...scope,
    actorId: tenant.userId,
    role: membership.role,
    archived: !!business.archived_at,
    policy,
    runs: value.runs.map((r) => parseRun(r, scope)),
    providerConfigured: !!configuredProvider(),
  };
}
async function executionRevision(actorId: string, businessId: string) {
  const result = await trustedClient().rpc("read_ai_execution_revision", {
    p_actor_id: actorId,
    p_business_id: businessId,
  });
  if (result.error) databaseError(result.error.code);
  return z.string().regex(/^\d+$/).parse(result.data);
}
async function decisionContext(businessId: string, question: string, memoryAgeDays: number) {
  const workspace = await loadExecutionWorkspace(businessId);
  const before = await executionRevision(workspace.actor.id, businessId);
  const measurement = await loadMeasurementWorkspace(businessId);
  const bundle = await buildDecisionEvidenceBundle({
    businessId,
    task: "Prepare an evidence-bound marketing recommendation",
    query: question,
    requestedUses: ["GROWTH_DIAGNOSIS", "EXPERIMENT_ANALYSIS", "CONTRIBUTION_MARGIN_ANALYSIS"],
    measurementSnapshotId: measurement.snapshots[0]?.id ?? null,
  });
  // Reload records after the revision pin so a concurrent outcome cannot slip into a stale snapshot.
  const current = await loadExecutionWorkspace(businessId);
  const after = await executionRevision(workspace.actor.id, businessId);
  if (before !== after)
    throw new JudgmentError(
      "STALE_CONTEXT",
      "Reviewed work changed while the decision context was being read.",
    );
  const context = contextFromBundle(
    bundle,
    current.records,
    new Date().toISOString(),
    memoryAgeDays,
  );
  context.executionRevision = after;
  return { context, actor: current.actor, bundle };
}
async function mutate(
  businessId: string,
  runId: string,
  operation: string,
  revision = 0,
  leaseId: string | null = null,
  run: JudgmentRun | null = null,
  executionRecord: unknown = null,
) {
  const { tenant, membership, business } = await loadOperatorBusiness(businessId);
  if (membership.role === "viewer" || business.archived_at)
    throw new JudgmentError("ACCESS_DENIED", "This business is read only.");
  const result = await trustedClient().rpc("mutate_ai_judgment", {
    p_actor_id: tenant.userId,
    p_business_id: businessId,
    p_run_id: runId,
    p_operation: operation,
    p_expected_revision: revision,
    p_lease_id: leaseId,
    p_run: run,
    p_execution_record: executionRecord,
  });
  if (result.error) databaseError(result.error.code);
  return parseRun(result.data, { tenantId: tenant.tenantId, businessId });
}
export async function startJudgment(
  businessId: string,
  input: { operationId: string; question: string; supersedesRunId?: string | null },
) {
  z.uuid().parse(input.operationId);
  if (input.supersedesRunId) z.uuid().parse(input.supersedesRunId);
  const workspace = await loadJudgmentWorkspace(businessId);
  if (workspace.role === "viewer" || workspace.archived)
    throw new JudgmentError("ACCESS_DENIED", "This business is read only.");
  const prior = workspace.runs.find((r) => r.operationId === input.operationId);
  if (prior) {
    if (prior.question !== input.question.trim())
      throw new JudgmentError(
        "REQUEST_REUSED",
        "This operation identity already belongs to a different question.",
      );
    return prior;
  }
  const configuration = configuredProvider();
  if (!configuration)
    throw new JudgmentError(
      "MODEL_UNAVAILABLE",
      "AI reasoning is unavailable. An administrator must configure an approved model, API credentials, and current inference pricing; no AI answer has been generated.",
    );
  if (!workspace.policy?.enabled)
    throw new JudgmentError(
      "PERMISSION_MISSING",
      "An administrator must record this business's provider consent and inference limits.",
    );
  const { context } = await decisionContext(
    businessId,
    input.question,
    workspace.policy.memoryMaxAgeDays,
  );
  const run = newRun({
    id: input.operationId,
    operationId: input.operationId,
    actorId: workspace.actorId,
    question: input.question,
    context,
    policy: workspace.policy,
    now: new Date().toISOString(),
    supersedesRunId: input.supersedesRunId,
    routes: configuration.routes,
  });
  return mutate(businessId, run.id, "begin", 0, null, run);
}
async function getCurrent(businessId: string, runId: string) {
  z.uuid().parse(runId);
  const workspace = await loadJudgmentWorkspace(businessId);
  const client = (await createSupabaseServerClient()) as unknown as RpcClient;
  const result = await client.rpc("read_ai_judgment_run", {
    p_business_id: businessId,
    p_run_id: runId,
  });
  if (result.error) databaseError(result.error.code);
  const run = result.data ? parseRun(result.data, workspace) : null;
  if (!run)
    throw new JudgmentError(
      "ACCESS_DENIED",
      "The requested reasoning run is unavailable in this business.",
    );
  return { workspace, run };
}
async function authorize(run: JudgmentRun) {
  const workspace = await loadJudgmentWorkspace(run.businessId);
  if (workspace.role === "viewer" || workspace.archived || !workspace.policy?.enabled)
    throw new JudgmentError(
      "PERMISSION_MISSING",
      "Current business reasoning permission is missing.",
    );
  const { run: current } = await getCurrent(run.businessId, run.id);
  if (current?.status === "cancelled")
    throw new JudgmentError("CANCELLED", "The operator cancelled this run.");
  const loaded = await decisionContext(
    run.businessId,
    run.question,
    workspace.policy.memoryMaxAgeDays,
  );
  return {
    policy: workspace.policy,
    sourceKey: loaded.context.sourceKey,
    executionKey: loaded.context.executionKey,
  };
}
export async function advanceJudgment(businessId: string, runId: string, signal?: AbortSignal) {
  const { run } = await getCurrent(businessId, runId);
  if (run.status !== "active") return run;
  const configuration = configuredProvider();
  if (!configuration)
    throw new JudgmentError(
      "MODEL_UNAVAILABLE",
      "The model connection is unavailable. No reasoning task was dispatched.",
    );
  await authorize(run);
  const leaseId = crypto.randomUUID();
  await mutate(businessId, run.id, "claim", run.revision, leaseId);
  const next = await advanceRun(run, {
    provider: createOpenAIProvider(configuration),
    routes: configuration.routes,
    signal,
    authorize: () => authorize(run),
    retrieve: async (request) => {
      await authorize(run);
      const { context } = await decisionContext(
        businessId,
        request.question,
        run.policy.memoryMaxAgeDays,
      );
      if (
        context.sourceKey !== run.context.sourceKey ||
        context.executionKey !== run.context.executionKey
      )
        throw new JudgmentError(
          "STALE_CONTEXT",
          "Research observed a changed business evidence version.",
        );
      return {
        evidence: context.evidence,
        limitation: `Authorized private retrieval. ${context.omitted.length} records omitted; private retrieval cannot establish current external facts.`,
      };
    },
  });
  try {
    return await mutate(businessId, run.id, "finish", run.revision, leaseId, next);
  } catch (error) {
    const current = await getCurrent(businessId, runId);
    if (current.run.status === "cancelled") return current.run;
    throw error;
  }
}
export async function cancelJudgment(businessId: string, runId: string) {
  await getCurrent(businessId, runId);
  return mutate(businessId, runId, "cancel");
}
export async function recoverJudgment(businessId: string, runId: string) {
  await getCurrent(businessId, runId);
  return mutate(businessId, runId, "recover");
}
export async function prepareJudgmentLearning(
  businessId: string,
  runId: string,
  evidenceId: string,
) {
  const { run } = await getCurrent(businessId, runId);
  const authority = await authorize(run);
  if (
    authority.sourceKey !== run.context.sourceKey ||
    authority.executionKey !== run.context.executionKey
  )
    throw new JudgmentError(
      "STALE_CONTEXT",
      "The result or source evidence changed. Generate a new interpretation before preparing a learning candidate.",
    );
  const evidence = run.context.evidence.find((e) => e.id === evidenceId);
  const workspace = await loadExecutionWorkspace(businessId);
  const record = workspace.records.find((r) => r.results.at(-1)?.id === evidence?.sourceId);
  if (!record)
    throw new JudgmentError(
      "RESULT_REFERENCE_INVALID",
      "The original result is no longer available.",
    );
  if (record.learnings.some((l) => l.resultId === evidence?.sourceId))
    throw new JudgmentError(
      "LEARNING_EXISTS",
      "This exact result already has a learning candidate. Review it in the work record.",
    );
  await saveExecutionCommand(
    businessId,
    record.id,
    record.revision,
    compileLearningCandidate(run, record, evidenceId),
  );
  return run;
}
export async function prepareJudgment(businessId: string, runId: string) {
  const { run } = await getCurrent(businessId, runId);
  if (run.preparedRecordId || run.ledgerExperimentId) return run;
  const current = await authorize(run);
  if (
    current.sourceKey !== run.context.sourceKey ||
    current.executionKey !== run.context.executionKey ||
    sha256Canonical(current.policy) !== sha256Canonical(run.policy)
  )
    throw new JudgmentError(
      "STALE_CONTEXT",
      "Evidence or permission changed. Generate a superseding recommendation before preparing work.",
    );
  if (
    run.proposal?.candidates.find((c) => c.id === run.proposal!.selection.candidateId)?.workType ===
    "experiment"
  ) {
    const { bundle } = await decisionContext(businessId, run.question, run.policy.memoryMaxAgeDays);
    const compiled = compileJudgmentLedger(run, bundle);
    const persist = await createProductionAtomicLedgerDraftAdapter();
    const receipt = await persist(compiled);
    // Stable experiment identity makes an interrupted DRAFT/link step reconcilable without execution.
    return mutate(businessId, runId, "link_ledger", run.revision, null, null, {
      experimentId: receipt.experiment.experiment_id,
      definitionHash: receipt.experiment.definition_hash,
    });
  }
  const workspace = await loadExecutionWorkspace(businessId);
  const record = compileGuidedWork(run, workspace.actor, new Date().toISOString());
  return mutate(businessId, runId, "prepare", run.revision, null, null, record);
}

/** Called again at the existing guided-execution start boundary, after human review. */
export async function assertJudgmentExecutionCurrent(
  businessId: string,
  decisionId: string,
  recordId: string,
) {
  if (!decisionId.startsWith("ai-judgment:")) return;
  const judgmentId = z.uuid().parse(decisionId.slice("ai-judgment:".length));
  const { workspace, run } = await getCurrent(businessId, judgmentId);
  if (!run)
    throw new JudgmentError(
      "DECISION_UNAVAILABLE",
      "The linked judgment is unavailable. Resolve the decision provenance before execution.",
    );
  if (
    run.preparedRecordId !== recordId ||
    run.status !== "ready_for_review" ||
    !workspace.policy?.enabled ||
    sha256Canonical(workspace.policy) !== sha256Canonical(run.policy)
  )
    throw new JudgmentError(
      "DECISION_MISMATCH",
      "The exact prepared judgment/work link is required before execution.",
    );
  const { context } = await decisionContext(businessId, run.question, run.policy.memoryMaxAgeDays);
  const execution = await loadExecutionWorkspace(businessId);
  if (
    context.sourceKey !== run.context.sourceKey ||
    executionSourceKey(execution.records.filter((r) => r.id !== recordId)) !==
      run.context.executionKey
  )
    throw new JudgmentError(
      "STALE_CONTEXT",
      "Evidence or other work changed since this recommendation. Reassess the decision before execution.",
    );
}

export type JudgmentWorkspaceView = {
  runs: JudgmentRun[];
  available: boolean;
  readOnly: boolean;
  message: string;
};
export async function judgmentWorkspaceView(businessId: string): Promise<JudgmentWorkspaceView> {
  // Authentication happens outside the unavailable-state catch so redirects are not swallowed.
  await loadOperatorBusiness(businessId);
  try {
    const workspace = await loadJudgmentWorkspace(businessId);
    return {
      runs: workspace.runs,
      available: !!workspace.policy?.enabled && workspace.providerConfigured,
      readOnly: workspace.role === "viewer" || workspace.archived,
      message: !workspace.policy?.enabled
        ? "AI reasoning needs recorded business consent and inference limits."
        : !workspace.providerConfigured
          ? "AI reasoning is unavailable: no approved model connection with current pricing is configured."
          : "AI recommendations are advisory. Work needs its own exact-version human review.",
    };
  } catch {
    return {
      runs: [],
      available: false,
      readOnly: true,
      message:
        "AI reasoning storage is unavailable. Apply and verify its migration in an approved environment; no model output is being substituted.",
    };
  }
}
