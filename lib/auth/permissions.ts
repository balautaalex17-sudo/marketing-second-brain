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

/** Knowledge managers can review, approve, archive, and confirm business facts. */
export function canManageKnowledge(role: TenantRole): boolean {
  return role === "owner" || role === "admin";
}

/** Editors can propose their own drafts; viewers remain read-only. */
export function canCreateKnowledgeDraft(role: TenantRole): boolean {
  return role === "owner" || role === "admin" || role === "editor";
}

export function canReviewKnowledge(role: TenantRole): boolean {
  return canManageKnowledge(role);
}
