"use server";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { saveDelivery, saveMarketingExecution } from "@/lib/delivery/service";
import type { DeliveryCommand } from "@/lib/delivery/contracts";
import type { Command } from "@/lib/execution/contracts";
function message(error: unknown) {
  return error instanceof Error && !error.message.includes("{")
    ? error.message
    : "The change was not saved. Check your workspace access and reload.";
}
export async function mutateDelivery(
  businessId: string,
  cycle: string,
  revision: number,
  command: DeliveryCommand,
  requestId: string,
) {
  try {
    const result = await saveDelivery(
      businessId,
      cycle,
      revision,
      command,
      requestId,
    );
    revalidatePath(`/app/businesses/${businessId}`, "layout");
    return result;
  } catch (error) {
    unstable_rethrow(error);
    return { error: message(error) };
  }
}
export async function mutateMarketingExecution(
  businessId: string,
  id: string,
  revision: number,
  command: Command,
  requestId: string,
) {
  try {
    const record = await saveMarketingExecution(
      businessId,
      id,
      revision,
      command,
      requestId,
    );
    revalidatePath(`/app/businesses/${businessId}`, "layout");
    return { record };
  } catch (error) {
    unstable_rethrow(error);
    return { error: message(error) };
  }
}
