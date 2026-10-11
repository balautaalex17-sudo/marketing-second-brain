import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { JudgmentError, type JudgmentRun } from "./contracts";
import { parseRun } from "./storage-validation";
import { configuredAgentProvider, createAccountProvider } from "@/lib/agent-connections/provider";
import { advanceRun, type StepDependencies } from "./runner";
import { retrieveForWorker } from "./worker-retrieval";

export interface JudgmentWorkerStore {
  read(id: string): Promise<JudgmentRun>;
  claim(id: string, revision: number, lease: string): Promise<JudgmentRun>;
  finish(id: string, revision: number, lease: string, run: JudgmentRun): Promise<JudgmentRun>;
}
export async function judgmentWorkerRpc(
  operation: string,
  runId: string,
  revision = 0,
  lease: string | null = null,
  run: JudgmentRun | null = null,
) {
  const client = createSupabaseAdminClient() as unknown as {
    rpc(name: string, args: Record<string, unknown>): Promise<{ data: unknown; error: unknown }>;
  };
  const result = await client.rpc("worker_ai_judgment", {
    p_operation: operation,
    p_run_id: runId,
    p_revision: revision,
    p_lease: lease,
    p_run: run,
  });
  if (result.error)
    throw new JudgmentError(
      "STATE_CHANGED",
      "The saved worker task is unavailable, already leased, or needs reconciliation.",
    );
  const data = result.data as JudgmentRun;
  return parseRun(data, { tenantId: data.tenantId, businessId: data.businessId });
}
const store: JudgmentWorkerStore = {
  read: (id) => judgmentWorkerRpc("read", id),
  claim: (id, revision, lease) => judgmentWorkerRpc("claim", id, revision, lease),
  finish: (id, revision, lease, run) => judgmentWorkerRpc("finish", id, revision, lease, run),
};
/** One DB-leased step; the durable scheduler drives the finite loop, with no browser session. */
export async function processJudgmentTask(
  id: string,
  dependencies?: {
    store: JudgmentWorkerStore;
    provider: StepDependencies["provider"];
    routes: StepDependencies["routes"];
    retrieve?: StepDependencies["retrieve"];
  },
) {
  const persistence = dependencies?.store ?? store;
  let run = await persistence.read(id);
  if (run.status !== "active") return run;
  // Legacy API runs require explicit reconciliation; never migrate active work silently.
  const configuration =
    dependencies ?? (run.agentProvider ? configuredAgentProvider(run.agentProvider) : null);
  if (!configuration)
    throw new JudgmentError(
      "MODEL_UNAVAILABLE",
      "The configured model is unavailable; the pending task has not dispatched inference.",
    );
  const lease = crypto.randomUUID();
  run = await persistence.claim(id, run.revision, lease);
  const authorize = async () => {
    const current = await persistence.read(id);
    if (current.status !== "active")
      throw new JudgmentError(
        current.status === "cancelled" ? "CANCELLED" : "STALE_CONTEXT",
        current.stopReason,
      );
    return {
      policy: current.policy,
      sourceKey: current.context.sourceKey,
      executionKey: current.context.executionKey,
    };
  };
  const next = await advanceRun(run, {
    routes: configuration.routes,
    provider:
      dependencies?.provider ??
      createAccountProvider({ tenantId: run.tenantId, actorId: run.actorId }, run.agentProvider!),
    authorize,
    retrieve: dependencies?.retrieve ?? ((request) => retrieveForWorker(run, request, authorize)),
  });
  return persistence.finish(id, run.revision, lease, next);
}
