"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { importBusinessProfile } from "@/lib/pilot/profile-service";

export async function importProfileAction(_previous: { error: string }, data: FormData) {
  const file = data.get("profile");
  if (!(file instanceof File) || file.size > 262144 || data.get("confirmed") !== "yes")
    return { error: "Choose a profile under 256 KB and confirm you reviewed its sources." };
  let raw: unknown;
  try {
    raw = JSON.parse(await file.text());
  } catch {
    return { error: "The profile file could not be read as JSON." };
  }
  // Authentication redirects must propagate rather than becoming form errors.
  const { requireTenantContext } = await import("@/lib/auth/require-user");
  await requireTenantContext();
  let businessId: string;
  try {
    businessId = (await importBusinessProfile(raw)).businessId;
  } catch (error) {
    return {
      error:
        error instanceof Error && error.name !== "ZodError"
          ? error.message
          : "The profile has missing or invalid fields. Review its source references.",
    };
  }
  revalidatePath("/app", "layout");
  redirect(`/app/businesses/${businessId}/execution`);
}
