import "server-only";

import { redirect } from "next/navigation";

import { AuthorizationError } from "@/lib/auth/errors";
import { canManageTenant, canViewAuditLogs } from "@/lib/auth/permissions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { TenantRole } from "@/lib/tenancy/roles";

export interface TenantContext {
  userId: string;
  email: string | undefined;
  tenantId: string;
  tenantName: string;
  tenantSlug: string;
  role: TenantRole;
}

export async function requireUser() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect("/login?next=/dashboard");
  return data.user;
}

export async function getTenantContextForUser(userId: string): Promise<TenantContext | null> {
  const user = await requireUser();
  if (user.id !== userId) throw new AuthorizationError();

  const supabase = await createSupabaseServerClient();
  const { data: membership, error: membershipError } = await supabase
    .from("tenant_memberships")
    .select("tenant_id, role")
    .eq("user_id", userId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (membershipError) throw new AuthorizationError("Unable to verify your workspace membership.");
  if (!membership) return null;

  const { data: tenant, error: tenantError } = await supabase
    .from("tenants")
    .select("id, name, slug")
    .eq("id", membership.tenant_id)
    .maybeSingle();

  if (tenantError || !tenant)
    throw new AuthorizationError("Unable to verify your workspace access.");

  return {
    userId,
    email: user.email,
    tenantId: tenant.id,
    tenantName: tenant.name,
    tenantSlug: tenant.slug,
    role: membership.role,
  };
}

export async function requireTenantContext(): Promise<TenantContext> {
  const user = await requireUser();
  const tenantContext = await getTenantContextForUser(user.id);
  if (!tenantContext) redirect("/onboarding");
  return tenantContext;
}

export async function requireTenantMembership(tenantId: string): Promise<TenantContext> {
  const context = await requireTenantContext();
  if (context.tenantId !== tenantId) throw new AuthorizationError();
  return context;
}

export async function requireTenantRole(
  tenantId: string,
  allowedRoles: readonly TenantRole[],
): Promise<TenantContext> {
  const context = await requireTenantMembership(tenantId);
  if (!allowedRoles.includes(context.role)) throw new AuthorizationError();
  return context;
}

export async function requireTenantManager(tenantId: string): Promise<TenantContext> {
  const context = await requireTenantMembership(tenantId);
  if (!canManageTenant(context.role)) throw new AuthorizationError();
  return context;
}

export async function requireAuditLogViewer(tenantId: string): Promise<TenantContext> {
  const context = await requireTenantMembership(tenantId);
  if (!canViewAuditLogs(context.role)) throw new AuthorizationError();
  return context;
}
