import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it, vi } from "vitest";

import { closeSessionForSignOutAudit, type SignOutAuthClient } from "@/lib/auth/sign-out";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function createAuthClient(overrides: Partial<SignOutAuthClient>): SignOutAuthClient {
  return {
    getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } }, error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    ...overrides,
  };
}

describe("sign-out auditing", () => {
  it("does not report success when user identity cannot be obtained", async () => {
    const auth = createAuthClient({
      getUser: vi
        .fn()
        .mockResolvedValue({ data: { user: null }, error: { code: "session_missing" } }),
    });

    await expect(closeSessionForSignOutAudit(auth)).resolves.toEqual({
      success: false,
      reason: "identity_unavailable",
    });
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it("does not report success when Supabase rejects sign-out", async () => {
    const auth = createAuthClient({
      signOut: vi.fn().mockResolvedValue({ error: { code: "network_error" } }),
    });

    await expect(closeSessionForSignOutAudit(auth)).resolves.toEqual({
      success: false,
      reason: "sign_out_failed",
    });
  });

  it("returns an audit actor only after a successful sign-out", async () => {
    await expect(closeSessionForSignOutAudit(createAuthClient({}))).resolves.toEqual({
      success: true,
      actorUserId: "user-1",
    });
  });

  it("keeps the success audit after the failed-outcome guard in the server action", async () => {
    const source = await readFile(path.join(projectRoot, "app/(auth)/actions.ts"), "utf8");
    expect(source.indexOf("if (!outcome.success)")).toBeLessThan(
      source.lastIndexOf("tryWriteAuditLog"),
    );
  });
});
