import { describe, expect, it } from "vitest";

import { safeRedirectPath } from "@/lib/auth/redirect";

describe("safe redirect paths", () => {
  const fallback = "/dashboard";

  it("rejects backslash and protocol-relative redirect tricks", () => {
    expect(safeRedirectPath("/\\evil.example", fallback)).toBe(fallback);
    expect(
      safeRedirectPath(new URLSearchParams("next=%5Cevil.example").get("next"), fallback),
    ).toBe(fallback);
    expect(safeRedirectPath("//evil.example", fallback)).toBe(fallback);
  });

  it("rejects absolute URLs and ambiguous whitespace or control characters", () => {
    expect(safeRedirectPath("https://evil.example/dashboard", fallback)).toBe(fallback);
    expect(safeRedirectPath(" /dashboard", fallback)).toBe(fallback);
    expect(safeRedirectPath("/dashboard\n", fallback)).toBe(fallback);
  });

  it("normalizes valid application-relative paths", () => {
    expect(safeRedirectPath("/dashboard/../onboarding?source=login#workspace", fallback)).toBe(
      "/onboarding?source=login#workspace",
    );
  });
});
