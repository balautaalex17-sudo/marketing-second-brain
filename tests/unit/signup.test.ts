import { describe, expect, it } from "vitest";

import { signUpSuccessPath } from "@/lib/auth/signup";

describe("signup success routing", () => {
  it("sends an immediately authenticated signup to tenant onboarding", () => {
    expect(signUpSuccessPath({ access_token: "session-present" })).toBe("/onboarding");
  });

  it("asks confirmation-only signups to check their email", () => {
    expect(signUpSuccessPath(null)).toBe(
      "/login?message=Check%20your%20email%20to%20confirm%20your%20account.",
    );
  });
});
