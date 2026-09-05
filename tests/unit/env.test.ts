import { describe, expect, it } from "vitest";

import { AppConfigurationError, parsePublicEnv, parseServerEnv } from "@/lib/validation/env";

const publicEnvironment = {
  NEXT_PUBLIC_APP_URL: "http://localhost:3000",
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "local-anon-key",
};

describe("runtime environment parsing", () => {
  it("accepts valid public and server configuration", () => {
    expect(parsePublicEnv(publicEnvironment).NEXT_PUBLIC_APP_URL).toBe("http://localhost:3000");
    expect(
      parseServerEnv({ ...publicEnvironment, SUPABASE_SERVICE_ROLE_KEY: "server-only-local-key" })
        .SUPABASE_SERVICE_ROLE_KEY,
    ).toBe("server-only-local-key");
  });

  it("treats blank optional integrations as unconfigured", () => {
    expect(
      parseServerEnv({
        ...publicEnvironment,
        SUPABASE_SERVICE_ROLE_KEY: "server-only-local-key",
        INNGEST_EVENT_KEY: "",
        INNGEST_SIGNING_KEY: "",
        SENTRY_DSN: "",
      }).INNGEST_EVENT_KEY,
    ).toBeUndefined();
  });

  it("keeps paid-ad execution disabled unless the exact true literal is configured", () => {
    expect(
      parseServerEnv({
        ...publicEnvironment,
        SUPABASE_SERVICE_ROLE_KEY: "server-only-local-key",
      }).PAID_ADS_CANARY_RUNTIME_ENABLED,
    ).toBe(false);
    expect(
      parseServerEnv({
        ...publicEnvironment,
        SUPABASE_SERVICE_ROLE_KEY: "server-only-local-key",
        PAID_ADS_CANARY_RUNTIME_ENABLED: "true",
      }).PAID_ADS_CANARY_RUNTIME_ENABLED,
    ).toBe(true);
    expect(() =>
      parseServerEnv({
        ...publicEnvironment,
        SUPABASE_SERVICE_ROLE_KEY: "server-only-local-key",
        PAID_ADS_CANARY_RUNTIME_ENABLED: "1",
      }),
    ).toThrow(AppConfigurationError);
  });

  it("fails only when a configured integration is used", () => {
    expect(() => parsePublicEnv({ NEXT_PUBLIC_APP_URL: "not-a-url" })).toThrow(
      AppConfigurationError,
    );
  });
});
