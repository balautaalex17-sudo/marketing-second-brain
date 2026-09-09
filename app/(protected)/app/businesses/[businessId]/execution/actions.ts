"use server";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { saveExecutionCommand } from "@/lib/execution/service";
import type { Command } from "@/lib/execution/contracts";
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
