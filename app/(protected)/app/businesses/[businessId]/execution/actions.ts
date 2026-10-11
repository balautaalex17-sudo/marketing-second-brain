"use server";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { saveExecutionCommand, loadExecutionWorkspace } from "@/lib/execution/service";
import { assignedPilot, pilotWorkPlan } from "@/lib/pilot/work";
import { sha256Canonical } from "@/lib/decision-context/v0/canonical";
import type { Command } from "@/lib/execution/contracts";
export async function prepareAssignedPilot(businessId: string): Promise<{ error?: string }> {
  const workspace = await loadExecutionWorkspace(businessId);
  const profile = assignedPilot(businessId);
  if (!profile || workspace.actor.role === "viewer" || workspace.archived)
    return { error: "Pilot unavailable in this business." };
  const h = sha256Canonical({
    businessId,
    tenantId: workspace.actor.tenantId,
    profile: profile.id,
  });
  const id = `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
  if (workspace.records.some((r) => r.id === id)) return {};
  await saveExecutionCommand(businessId, id, 0, {
    type: "create",
    workType: "operational_verification",
    plan: pilotWorkPlan(profile.id),
  });
  revalidatePath(`/app/businesses/${businessId}/execution`);
  return {};
}
export async function mutateExecution(
  businessId: string,
  id: string,
  revision: number,
  command: Command,
) {
  try {
    const record = await saveExecutionCommand(businessId, id, revision, command);
    revalidatePath(`/app/businesses/${businessId}`);
    return { record };
  } catch (error) {
    unstable_rethrow(error);
    return {
      error:
        error instanceof Error && !error.message.includes("{")
          ? error.message
          : "The execution change could not be saved. Check the record and current business access.",
    };
  }
}
