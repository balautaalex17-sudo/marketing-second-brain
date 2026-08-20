"use server";

import { redirect } from "next/navigation";

import { requireUser } from "@/lib/auth/require-user";
import { logger } from "@/lib/observability/logger";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { tenantOnboardingSchema } from "@/lib/validation/tenant";

export async function createTenantAction(formData: FormData): Promise<void> {
  const parsed = tenantOnboardingSchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug"),
  });

  if (!parsed.success) {
    redirect(
      `/onboarding?error=${encodeURIComponent(parsed.error.issues[0]?.message ?? "Invalid workspace details.")}`,
    );
  }

  const user = await requireUser();
  const supabase = await createSupabaseServerClient();
  const { data: tenantId, error } = await supabase.rpc("create_tenant_with_owner", {
    tenant_name: parsed.data.name,
    tenant_slug: parsed.data.slug,
  });

  if (error || !tenantId) {
    logger.warn("tenant.creation_failed", {
      userId: user.id,
      action: "tenant.created",
      errorCode: error?.code,
    });
    redirect(
      "/onboarding?error=This%20workspace%20URL%20is%20unavailable%20or%20could%20not%20be%20created.",
    );
  }

  logger.info("tenant.created", {
    tenantId,
    userId: user.id,
    action: "tenant.created",
  });
  redirect("/dashboard");
}
