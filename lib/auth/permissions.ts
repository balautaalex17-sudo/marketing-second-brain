import {
  canManageTenant,
  canViewAuditLogs,
  hasMinimumRole,
  type TenantRole,
} from "@/lib/tenancy/roles";

export { canManageTenant, canViewAuditLogs, hasMinimumRole };

export function canManageMemberships(role: TenantRole): boolean {
  return role === "owner" || role === "admin";
}

export function canAssignRole(actorRole: TenantRole, targetRole: TenantRole): boolean {
  if (!canManageMemberships(actorRole)) return false;
  if (targetRole === "owner") return actorRole === "owner";
  return true;
}
