import "server-only";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { loadStrategyWorkspace } from "@/lib/strategy/service";
import { strategySchema, type StrategyView } from "@/lib/strategy/contracts";
import { executeStoredCommand, loadExecutionWorkspace } from "@/lib/execution/service";
import { type Command, type ExecutionRecord } from "@/lib/execution/contracts";
import { parseExecutionRecord } from "@/lib/execution/validation";
import {
  applyDeliveryCommand,
  canReview,
  enrichDeliveryContext,
  readiness,
  validatePlanLinks,
} from "./model";
import type { DeliveryCommand } from "./contracts";

interface Rpc {
  rpc(
    name: string,
    args?: Record<string, unknown>,
  ): PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>;
}
export async function loadDeliveryWorkspace(businessId: string): Promise<StrategyView> {
  const [view, execution, capability] = await Promise.all([
    loadStrategyWorkspace(businessId),
    loadExecutionWorkspace(businessId).catch(() => null),
    ((await createSupabaseServerClient()) as unknown as Rpc).rpc("delivery_workspace_version"),
  ]);
  const unavailable =
    view.unavailable ||
    (!execution
      ? "Execution storage is unavailable. No records can be changed until it is restored."
      : capability.error
        ? "The connected workspace needs the Delivery & review database migration before saving. Existing records remain available."
        : undefined);
  return {
    ...view,
    context: enrichDeliveryContext(view.context, view.state),
    execution: execution?.records ?? view.execution,
    readOnly: view.readOnly || !!unavailable,
    unavailable,
  };
}
function storageError(code?: string) {
  return new Error(
    code === "40001"
      ? "The plan, evidence, or execution changed in another session. Reload before saving."
      : code === "42501"
        ? "Your current workspace permissions do not allow this change."
        : "The change was not saved. Check storage availability and reload.",
  );
}
export async function saveDelivery(
  businessId: string,
  cycleId: string,
  revision: number,
  command: DeliveryCommand,
  requestId: string,
) {
  z.uuid().parse(businessId);
  z.uuid().parse(requestId);
  z.number().int().nonnegative().parse(revision);
  const view = await loadDeliveryWorkspace(businessId);
  if (view.readOnly) throw new Error(view.unavailable || "This workspace is read-only.");
  if (view.state.cycles.some((c) => c.events.some((e) => e.id === requestId)))
    return { state: view.state, execution: view.execution };
  if (view.state.revision !== revision) throw storageError("40001");
  const state = applyDeliveryCommand(
    view.state,
    cycleId,
    command,
    { ...view.actor, mode: "authenticated" },
    view.execution,
    view.references,
    new Date().toISOString(),
    requestId,
  );
  if (state === view.state) return { state, execution: view.execution };
  const result = await (createSupabaseAdminClient() as unknown as Rpc).rpc(
    "save_delivery_workspace",
    {
      p_business_id: businessId,
      p_tenant_id: view.actor.tenantId,
      p_actor_id: view.actor.id,
      p_expected_revision: revision,
      p_request_id: requestId,
      p_state: state,
      p_execution_pins: view.execution.map((r) => ({ id: r.id, revision: r.revision })),
    },
  );
  if (result.error) throw storageError(result.error.code);
  return { state: strategySchema.parse(result.data), execution: view.execution };
}
export async function saveMarketingExecution(
  businessId: string,
  id: string,
  revision: number,
  command: Command,
  requestId: string,
) {
  z.uuid().parse(businessId);
  z.uuid().parse(id);
  z.uuid().parse(requestId);
  z.number().int().nonnegative().parse(revision);
  const view = await loadDeliveryWorkspace(businessId);
  if (view.readOnly) throw new Error(view.unavailable || "This workspace is read-only.");
  const previous = view.execution.find((r) => r.id === id);
  if (previous?.events.some((e) => e.id === requestId)) return previous;
  if (["start", "schedule", "stop"].includes(command.type) && !canReview(view.actor.role))
    throw new Error("An owner or admin must authorise execution controls.");
  if (command.type === "create" || command.type === "edit")
    validatePlanLinks(command.plan, view.state, view.execution, id);
  if ((command.type === "start" || command.type === "schedule") && previous) {
    const reasons = readiness(previous, view.execution, view.state);
    if (reasons.length) throw new Error(reasons.join(" "));
    if (previous.versions[0].plan.decisionId.startsWith("ai-judgment:")) {
      const { assertJudgmentExecutionCurrent } = await import("@/lib/ai-judgment/server");
      await assertJudgmentExecutionCurrent(businessId, previous.versions[0].plan.decisionId, id);
    }
  }
  return executeStoredCommand(
    {
      load: () => loadExecutionWorkspace(businessId),
      persist: async (record, expected, operationId, actor) => {
        const response = await (createSupabaseAdminClient() as unknown as Rpc).rpc(
          "save_marketing_execution",
          {
            p_business_id: businessId,
            p_tenant_id: actor.tenantId,
            p_actor_id: actor.id,
            p_record_id: id,
            p_expected_revision: expected,
            p_request_id: operationId,
            p_record: record,
            p_plan_revision: view.state.revision,
            p_execution_pins: view.execution.map((r) => ({ id: r.id, revision: r.revision })),
          },
        );
        if (response.error) throw storageError(response.error.code);
        return parseExecutionRecord(response.data) as ExecutionRecord;
      },
    },
    { id, revision, command, requestId },
    new Date().toISOString(),
  );
}
