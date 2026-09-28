import "server-only";
import { z } from "zod";
import { loadOperatorBusiness } from "@/lib/operator/overview-service";
import { loadExecutionWorkspace, saveExecutionCommand } from "@/lib/execution/service";
import { currentVersion, type ExecutionRecord } from "@/lib/execution/contracts";
import { sha256Canonical } from "@/lib/decision-context/v0/canonical";
import { findChannel, type ChannelId } from "./catalog";
import { prepareChannelSchema, saveChannelSchema } from "./contracts";
import {
  channelSetupPlan,
  channelWorkflowPlan,
  setupDecisionId,
  workflowDecisionId,
} from "./plans";

export function channelRecordId(tenantId: string, businessId: string, decisionId: string) {
  const hash = sha256Canonical({ tenantId, businessId, decisionId });
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}
export function findSetup(records: ExecutionRecord[], channelId: ChannelId) {
  return records.find(
    (record) => currentVersion(record).plan.decisionId === setupDecisionId(channelId),
  );
}
export async function loadChannels(businessId: string) {
  const [context, workspace] = await Promise.all([
    loadOperatorBusiness(businessId),
    loadExecutionWorkspace(businessId),
  ]);
  return {
    ...workspace,
    business: context.business,
    canSave: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    readOnly: workspace.actor.role === "viewer" || workspace.archived,
  };
}
export async function saveChannelSetup(businessId: string, raw: unknown) {
  z.uuid().parse(businessId);
  const input = saveChannelSchema.parse(raw);
  const model = await loadChannels(businessId);
  assertWritable(model);
  const channel = findChannel(input.setup.channelId)!;
  const id = channelRecordId(model.actor.tenantId, businessId, setupDecisionId(channel.id));
  const previous = model.records.find((record) => record.id === id);
  if ((previous?.revision ?? 0) !== input.revision)
    throw new Error("The setup changed in another tab. Reload before saving.");
  const previousPlan = previous && currentVersion(previous).plan;
  if (
    previousPlan &&
    previousPlan.account === input.account &&
    JSON.stringify(previousPlan.channelSetup) === JSON.stringify(input.setup)
  )
    return previous;
  const plan = channelSetupPlan(model.business, channel, input.account, input.setup, previousPlan);
  return saveExecutionCommand(
    businessId,
    id,
    input.revision,
    previous
      ? { type: "edit", plan }
      : { type: "create", workType: "operational_verification", plan },
  );
}
export async function prepareChannelWorkflow(businessId: string, raw: unknown) {
  z.uuid().parse(businessId);
  const input = prepareChannelSchema.parse(raw);
  const model = await loadChannels(businessId);
  assertWritable(model);
  const channel = findChannel(input.channelId)!;
  const setup = findSetup(model.records, channel.id);
  const plan = channelWorkflowPlan(
    model.business,
    channel,
    input.recipeId,
    setup && currentVersion(setup).plan,
  );
  const id = channelRecordId(
    model.actor.tenantId,
    businessId,
    workflowDecisionId(channel.id, input.recipeId),
  );
  const existing = model.records.find((record) => record.id === id);
  if (existing) return existing;
  return saveExecutionCommand(businessId, id, 0, {
    type: "create",
    workType: "operational_verification",
    plan,
  });
}
function assertWritable(model: Awaited<ReturnType<typeof loadChannels>>) {
  if (model.readOnly) throw new Error("Current business access is read only.");
  if (!model.canSave)
    throw new Error(
      "Saving needs the app's private database server setting. Your entered details have not been saved.",
    );
}
