import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

async function source(relativePath: string): Promise<string> {
  return readFile(path.join(projectRoot, relativePath), "utf8");
}

describe("Phase 1 implementation contracts", () => {
  it("uses explicit static NEXT_PUBLIC environment references for browser configuration", async () => {
    const environmentSource = await source("lib/validation/env.ts");

    expect(environmentSource).toContain("NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL");
    expect(environmentSource).toContain(
      "NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL",
    );
    expect(environmentSource).toContain(
      "NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY",
    );
    expect(environmentSource).not.toContain("parsePublicEnv(process.env)");
    expect(environmentSource).not.toContain("parseServerEnv(process.env)");
  });

  it("uses the same redirect guard for sign-in and auth callback flows", async () => {
    const [authActions, callbackRoute] = await Promise.all([
      source("app/(auth)/actions.ts"),
      source("app/auth/callback/route.ts"),
    ]);

    expect(authActions).toContain("safeRedirectPath");
    expect(callbackRoute).toContain("safeRedirectPath");
  });

  it("wires terminal Inngest failures to safe structured logging", async () => {
    const workerSource = await source("workers/inngest/foundation-health-check.ts");

    expect(workerSource).toContain("onFailure:");
    expect(workerSource).toContain("inngest.foundation_health_check.failed");
    expect(workerSource).not.toContain("event.data.event.data");
  });

  it("keeps the pgTAP plan aligned with the real assertion count", async () => {
    const sql = await source("supabase/tests/001_tenancy_rls.test.sql");
    const plannedAssertions = Number(sql.match(/select plan\((\d+)\);/)?.[1]);
    const assertions = sql.match(/\b(?:ok|is|throws_ok)\s*\(/g) ?? [];

    expect(plannedAssertions).toBe(21);
    expect(assertions).toHaveLength(plannedAssertions);
    expect(sql).toContain("User B cannot read Tenant A");
    expect(sql).toContain("editor cannot mutate a membership role");
  });
});
