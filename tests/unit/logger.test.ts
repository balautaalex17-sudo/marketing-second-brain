import { describe, expect, it } from "vitest";

import { redactSafeMetadata } from "@/lib/observability/logger";

describe("safe structured metadata", () => {
  it("redacts nested secrets and direct personal contact data", () => {
    expect(
      redactSafeMetadata({
        request: { accessToken: "never-log-this", nested: { password: "never-log-this" } },
        email: "person@example.com",
        tenantId: "tenant-safe-id",
      }),
    ).toEqual({
      request: { accessToken: "[REDACTED]", nested: { password: "[REDACTED]" } },
      email: "[REDACTED]",
      tenantId: "tenant-safe-id",
    });
  });
});
