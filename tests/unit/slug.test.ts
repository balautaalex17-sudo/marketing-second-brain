import { describe, expect, it } from "vitest";

import { isValidTenantSlug, normalizeTenantSlug } from "@/lib/tenancy/slug";

describe("tenant slug normalization", () => {
  it("makes a URL-safe lowercase slug", () => {
    expect(normalizeTenantSlug(" Café & Co. 2026 ")).toBe("cafe-co-2026");
  });

  it("rejects an invalid or overly long normalized slug", () => {
    expect(isValidTenantSlug("two--hyphens")).toBe(false);
    expect(isValidTenantSlug("a".repeat(81))).toBe(false);
  });
});
