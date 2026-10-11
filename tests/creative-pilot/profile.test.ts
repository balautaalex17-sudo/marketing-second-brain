import { describe, expect, it } from "vitest";
import profile from "@/data/business-pilots/nexas-work-workspace.json";
import { businessProfileSchema } from "@/lib/pilot/profile-contracts";

describe("real business profile boundary", () => {
  it("accepts the source-linked Nexas profile and keeps candidate offers as hypotheses", () => {
    const result = businessProfileSchema.parse(profile);
    expect(result.hypotheses).toHaveLength(3);
    expect(result.facts.find((f) => f.key === "payment-readiness")?.limitation).toContain(
      "does not establish zero",
    );
    expect(result.session.question).toContain("Do not assume the writing pack wins");
  });
  it("rejects source-less facts and duplicate evidence identities", () => {
    expect(
      businessProfileSchema.safeParse({
        ...profile,
        facts: [{ ...profile.facts[0], sourceId: "missing" }],
      }).success,
    ).toBe(false);
    expect(
      businessProfileSchema.safeParse({
        ...profile,
        sources: [...profile.sources, profile.sources[0]],
      }).success,
    ).toBe(false);
  });
  it("rejects provider authority and result fields in an information import", () => {
    expect(businessProfileSchema.safeParse({ ...profile, approvedSpend: 500 }).success).toBe(false);
    expect(
      businessProfileSchema.safeParse({
        ...profile,
        session: { ...profile.session, status: "completed" },
      }).success,
    ).toBe(false);
  });
});
