import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

async function source(relativePath: string): Promise<string> {
  return readFile(path.join(projectRoot, relativePath), "utf8");
}

describe("Phase 1 route contracts", () => {
  it("keeps the public, auth, protected, onboarding, health, and job route entry points", async () => {
    // The current public entry opens the workspace; account creation stays on /signup.
    await expect(source("app/page.tsx")).resolves.toContain('redirect("/workspace")');
    await expect(source("app/(auth)/login/page.tsx")).resolves.toContain("Sign in");
    await expect(source("app/(auth)/signup/page.tsx")).resolves.toContain("Create account");
    await expect(source("app/(protected)/dashboard/layout.tsx")).resolves.toContain(
      "requireTenantContext",
    );
    // Operator Desk redirects the old app entry point; authentication lives in its shared layout.
    await expect(source("app/(protected)/app/page.tsx")).resolves.toContain(
      'redirect("/app/businesses")',
    );
    await expect(source("app/(protected)/app/layout.tsx")).resolves.toContain(
      "requireTenantContext",
    );
    await expect(
      source("app/(protected)/app/businesses/[businessId]/memory/page.tsx"),
    ).resolves.toContain("<LegacyMemory");
    await expect(
      source("app/(protected)/app/businesses/[businessId]/memory/legacy-memory.tsx"),
    ).resolves.toContain("ContextBuilderForm");
    await expect(source("app/onboarding/page.tsx")).resolves.toContain(
      "Create your first workspace",
    );
    await expect(source("app/api/health/route.ts")).resolves.toContain('status: "ok"');
    await expect(source("app/api/inngest/route.ts")).resolves.toContain("serve");
  });

  it("keeps every Phase 2 protected management route behind the shared app layout", async () => {
    const routes = [
      "app/(protected)/app/layout.tsx",
      "app/(protected)/app/businesses/page.tsx",
      "app/(protected)/app/businesses/new/page.tsx",
      "app/(protected)/app/businesses/[businessId]/page.tsx",
      "app/(protected)/app/businesses/[businessId]/memory/page.tsx",
      "app/(protected)/app/knowledge/sources/page.tsx",
      "app/(protected)/app/knowledge/claims/page.tsx",
      "app/(protected)/app/knowledge/playbooks/page.tsx",
    ];
    for (const route of routes) await expect(source(route)).resolves.toBeTruthy();
    await expect(source("app/(protected)/app/layout.tsx")).resolves.toContain(
      "requireTenantContext",
    );
    await expect(
      source("app/(protected)/app/businesses/[businessId]/memory/page.tsx"),
    ).resolves.toContain("<LegacyMemory");
    await expect(
      source("app/(protected)/app/businesses/[businessId]/memory/legacy-memory.tsx"),
    ).resolves.toContain("ContextBuilderForm");
  });
});
