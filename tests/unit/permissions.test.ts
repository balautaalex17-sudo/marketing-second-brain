import { describe, expect, it } from "vitest";

import {
  canAssignRole,
  canManageMemberships,
  canManageTenant,
  canViewAuditLogs,
  hasMinimumRole,
} from "@/lib/auth/permissions";

describe("tenant permissions", () => {
  it("keeps administration limited to owner and admin", () => {
    expect(canManageTenant("owner")).toBe(true);
    expect(canManageTenant("admin")).toBe(true);
    expect(canManageTenant("editor")).toBe(false);
    expect(canManageTenant("viewer")).toBe(false);
  });

  it("keeps audit logs administrative", () => {
    expect(canViewAuditLogs("owner")).toBe(true);
    expect(canViewAuditLogs("viewer")).toBe(false);
  });

  it("prevents non-owners from assigning owner", () => {
    expect(canManageMemberships("admin")).toBe(true);
    expect(canAssignRole("admin", "owner")).toBe(false);
    expect(canAssignRole("owner", "owner")).toBe(true);
  });

  it("uses the documented role hierarchy", () => {
    expect(hasMinimumRole("owner", "editor")).toBe(true);
    expect(hasMinimumRole("viewer", "editor")).toBe(false);
  });
});
