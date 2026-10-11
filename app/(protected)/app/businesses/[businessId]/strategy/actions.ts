"use server";
import { revalidatePath } from "next/cache";
import { saveStrategy } from "@/lib/strategy/service";
import type { SaveResult, StrategyCommand } from "@/lib/strategy/contracts";
export async function mutateStrategy(
  businessId: string,
  cycleId: string,
  revision: number,
  command: StrategyCommand,
): Promise<SaveResult> {
  try {
    const result = await saveStrategy(businessId, cycleId, revision, command);
    revalidatePath(`/app/businesses/${businessId}/strategy`);
    revalidatePath(`/app/businesses/${businessId}/research`);
    revalidatePath(`/app/businesses/${businessId}/memory`);
    revalidatePath(`/app/businesses/${businessId}/execution`);
    return result;
  } catch (error) {
    return { error: error instanceof Error ? error.message : "The change could not be saved." };
  }
}
