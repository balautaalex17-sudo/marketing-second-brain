import "server-only";
import { requireTenantContext } from "@/lib/auth/require-user";
import { canManageKnowledge } from "@/lib/auth/permissions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loadOperatorBusiness } from "@/lib/operator/overview-service";
import {
  businessProfileSchema,
  profileImportReceiptSchema,
  sessionBriefSchema,
} from "./profile-contracts";

export async function importBusinessProfile(raw: unknown) {
  const tenant = await requireTenantContext();
  if (!canManageKnowledge(tenant.role))
    throw new Error("Only a workspace owner or admin can import business information.");
  const profile = businessProfileSchema.parse(raw);
  if (
    profile.asOf > new Date().toISOString().slice(0, 10) ||
    profile.sources.some((source) => source.recordedAt > profile.asOf)
  ) {
    throw new Error("Source dates must describe evidence already collected.");
  }
  const client = await createSupabaseServerClient();
  const { data, error } = await client.rpc("import_business_profile", {
    p_tenant_id: tenant.tenantId,
    p_profile: profile,
  });
  if (error) {
    if (error.code === "23505")
      throw new Error(
        "This business already exists with different information. Open its Business view to make changes.",
      );
    throw new Error(
      "Business setup could not be saved. Check the database connection and your workspace access; no partial import was kept.",
    );
  }
  return profileImportReceiptSchema.parse(data);
}

export async function loadFirstSessionBrief(businessId: string) {
  const { tenant } = await loadOperatorBusiness(businessId);
  const client = await createSupabaseServerClient();
  const { data, error } = await client
    .from("decision_records")
    .select("id, title, question, summary, created_at")
    .eq("tenant_id", tenant.tenantId)
    .eq("business_id", businessId)
    .eq("decision_type", "FIRST_MARKETING_SESSION")
    .is("archived_at", null)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("The saved session brief could not load. Refresh to try again.");
  return data ? sessionBriefSchema.parse(data) : null;
}
