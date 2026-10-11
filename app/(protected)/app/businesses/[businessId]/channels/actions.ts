"use server";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { prepareChannelWorkflow, saveChannelSetup } from "@/lib/channels/service";
import type { SaveChannelInput } from "@/lib/channels/contracts";
import type { ChannelId, RecipeId } from "@/lib/channels/catalog";

function refresh(businessId: string) {
  revalidatePath(`/app/businesses/${businessId}/channels`, "layout");
  revalidatePath(`/app/businesses/${businessId}/execution`);
}
function errorMessage(error: unknown) {
  unstable_rethrow(error);
  if (error instanceof z.ZodError) return error.issues[0]?.message ?? "Check the setup details.";
  return error instanceof Error && !error.message.includes("{")
    ? error.message
    : "The change could not be saved. Check your business access and try again.";
}
export async function saveSetup(businessId: string, input: SaveChannelInput) {
  try {
    const record = await saveChannelSetup(businessId, input);
    refresh(businessId);
    return { id: record.id, revision: record.revision };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}
export async function prepareWorkflow(
  businessId: string,
  channelId: ChannelId,
  recipeId: RecipeId,
) {
  try {
    const record = await prepareChannelWorkflow(businessId, { channelId, recipeId });
    refresh(businessId);
    return { id: record.id };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}
