export const tenantRoles = ["owner", "admin", "editor", "viewer"] as const;

export type TenantRole = (typeof tenantRoles)[number];

const roleRank: Record<TenantRole, number> = {
  owner: 4,
  admin: 3,
  editor: 2,
  viewer: 1,
};

export function hasMinimumRole(role: TenantRole, minimumRole: TenantRole): boolean {
  return roleRank[role] >= roleRank[minimumRole];
}

export function canManageTenant(role: TenantRole): boolean {
  return role === "owner" || role === "admin";
}

export function canViewAuditLogs(role: TenantRole): boolean {
  return role === "owner" || role === "admin";
}

export function canDeleteTenant(role: TenantRole): boolean {
  return role === "owner";
}
