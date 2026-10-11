import "server-only";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { loadOperatorBusiness } from "@/lib/operator/overview-service";
import {
  commandSchema,
  currentVersion,
  type Actor,
  type Command,
  type ExecutionRecord,
} from "./contracts";
import { applyCommand } from "./workflow";
import { parseExecutionRecord } from "./validation";
import { sha256Canonical } from "@/lib/decision-context/v0/canonical";

interface ExecutionRpcClient {
  rpc(
    name: "load_execution_workspace" | "save_execution_workspace_record",
    args: Record<string, unknown>,
  ): PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>;
}
function parseRecords(
  value: unknown,
  actor: Pick<Actor, "tenantId" | "businessId">,
): ExecutionRecord[] {
  if (!Array.isArray(value)) throw new Error("Execution storage returned an invalid response.");
  return value.map((item) => {
    const row = parseExecutionRecord(item);
    if (
      row?.schemaVersion !== 1 ||
      row.mode !== "authenticated" ||
      row.tenantId !== actor.tenantId ||
      row.businessId !== actor.businessId ||
      !row.versions?.length ||
      !Array.isArray(row.events)
    )
      throw new Error("Execution storage returned an invalid scope.");

    return row;
  });
}
export async function loadExecutionWorkspace(businessId: string) {
  const { tenant, membership, business } = await loadOperatorBusiness(businessId);
  const actor: Actor = {
    id: tenant.userId,
    tenantId: tenant.tenantId,
    businessId: business.id,
    role: membership.role,
    mode: "authenticated",
  };
  const client = (await createSupabaseServerClient()) as unknown as ExecutionRpcClient;
  const result = await client.rpc("load_execution_workspace", { p_business_id: businessId });
  if (result.error)
    throw new Error(
      "Authoritative execution storage is unavailable. Apply and verify the execution workspace migration in the approved environment.",
    );
  return { records: parseRecords(result.data, actor), actor, archived: !!business.archived_at };
}
export interface ExecutionStore {
  load(): Promise<{ actor: Actor; records: ExecutionRecord[]; archived: boolean }>;
  persist(
    record: ExecutionRecord,
    expectedRevision: number,
    requestId: string,
    actor: Actor,
  ): Promise<ExecutionRecord>;
}
/** Narrow command boundary: callers cannot supply actor, prior state, receipts or saved snapshots. */
export async function executeStoredCommand(
  store: ExecutionStore,
  input: { id: string; revision: number; command: Command; requestId: string },
  at: string,
): Promise<ExecutionRecord> {
  const command = commandSchema.parse(input.command);
  const { records, actor, archived } = await store.load();
  if (archived) throw new Error("Archived businesses cannot change execution records.");
  if (actor.mode !== "authenticated")
    throw new Error("Authenticated storage cannot accept demo authority.");
  const previous = records.find((r) => r.id === input.id) ?? null;
  if ((previous?.revision ?? 0) !== input.revision)
    throw new Error("The record changed. Reload before saving.");
  if ((command.type === "start" || command.type === "schedule") && previous?.workType === "experiment")
    throw new Error(
      "Experiment launch requires the authoritative Ledger adapter. This saved design is a draft, not Ledger execution authority.",
    );
  const plan =
    command.type === "create" || command.type === "edit"
      ? command.plan
      : previous
        ? currentVersion(previous).plan
        : null;
  if (command.type === "create" || command.type === "edit") {
    for (const asset of command.plan.assets) {
      if (!asset.creative?.receipt) continue;
      const saved =
        previous &&
        currentVersion(previous).plan.assets.find((item) => item.id === asset.id)?.creative;
      if (!saved?.receipt || sha256Canonical(saved) !== sha256Canonical(asset.creative))
        throw new Error(
          "Only the creative worker can attach a render receipt. Preserve an existing output unchanged or save a new draft without a receipt.",
        );
    }
  }
  if (
    plan?.campaignId &&
    !records.some((r) => r.id === plan.campaignId && r.workType === "campaign" && r.id !== input.id)
  )
    throw new Error("The associated campaign must belong to this business.");
  if (
    plan?.sourceLearningId &&
    !records.some((r) => r.learnings.some((l) => l.id === plan.sourceLearningId))
  )
    throw new Error("The source learning must belong to this business.");
  const next = applyCommand(previous, command, actor, input.id, input.requestId, at);
  return store.persist(next, input.revision, input.requestId, actor);
}
export async function saveExecutionCommand(
  businessId: string,
  id: string,
  revision: number,
  command: Command,
) {
  z.uuid().parse(businessId);
  z.uuid().parse(id);
  z.number().int().nonnegative().parse(revision);
  if (command.type === "start" || command.type === "schedule") {
    const workspace = await loadExecutionWorkspace(businessId);
    const record = workspace.records.find((record) => record.id === id);
    if (record && record.versions[0].plan.decisionId.startsWith("ai-judgment:")) {
      const { assertJudgmentExecutionCurrent } = await import("@/lib/ai-judgment/server");
      await assertJudgmentExecutionCurrent(businessId, record.versions[0].plan.decisionId, id);
    }
  }
  const requestId = crypto.randomUUID();
  return executeStoredCommand(
    {
      load: () => loadExecutionWorkspace(businessId),
      persist: async (record, expectedRevision, operationId, actor) => {
        const client = createSupabaseAdminClient() as unknown as ExecutionRpcClient;
        const result = await client.rpc("save_execution_workspace_record", {
          p_tenant_id: actor.tenantId,
          p_business_id: businessId,
          p_actor_id: actor.id,
          p_record_id: id,
          p_expected_revision: expectedRevision,
          p_request_id: operationId,
          p_record: record,
        });
        if (result.error)
          throw new Error(
            result.error.code === "40001"
              ? "Another operation changed the record. Reload before saving."
              : result.error.code === "42501"
                ? "Current business permissions do not allow this operation."
                : "Authoritative execution storage could not save this change.",
          );
        return parseRecords([result.data], actor)[0];
      },
    },
    { id, revision, command, requestId },
    new Date().toISOString(),
  );
}
