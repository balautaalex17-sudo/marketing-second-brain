import { afterEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/validation/env", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/validation/env")>()),
  // Model Next's compiled public values while the runtime object lacks APP_URL.
  getPublicEnv: () => ({
    NEXT_PUBLIC_APP_URL: "https://disposable-preview.example.com",
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "disposable-publishable-key",
  }),
}));
import { getServerEnv } from "@/lib/validation/env.server";
afterEach(() => vi.unstubAllEnvs());
it("combines compiled public settings with runtime-only server credentials", () => {
  vi.stubEnv("NEXT_PUBLIC_APP_URL", undefined);
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "disposable-secret");
  vi.stubEnv("PAID_ADS_CANARY_RUNTIME_ENABLED", "false");
  expect(getServerEnv().NEXT_PUBLIC_APP_URL).toBe("https://disposable-preview.example.com");
  expect(getServerEnv().SUPABASE_SERVICE_ROLE_KEY).toBe("disposable-secret");
  expect(getServerEnv().PAID_ADS_CANARY_RUNTIME_ENABLED).toBe(false);
});
it("still refuses to save without the private runtime credential", () => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", undefined);
  expect(() => getServerEnv()).toThrow("SUPABASE_SERVICE_ROLE_KEY");
});
