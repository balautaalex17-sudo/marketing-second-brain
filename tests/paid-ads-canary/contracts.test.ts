import { describe, expect, it } from "vitest";

import {
  approvalConfirmationFor,
  assertPaidAdsCanaryTransition,
  canTransitionPaidAdsCanary,
  createPaidAdsCanaryPackage,
  isPaidAdsCanaryTerminalState,
  paidAdsCanaryApprovalRequestSchema,
  paidAdsCanaryPackageInputSchema,
  verifyPaidAdsCanaryPackage,
} from "@/lib/paid-ads-canary/v0";

import { canaryFixtureIds, paidAdsCanaryFixture } from "./fixtures";

describe("paid ads canary contract", () => {
  it.each([2, 3])("accepts exactly %i reviewed creatives", (creativeCount) => {
    const canary = createPaidAdsCanaryPackage(paidAdsCanaryFixture(creativeCount));

    expect(canary.creatives).toHaveLength(creativeCount);
    expect(verifyPaidAdsCanaryPackage(canary)).toBe(true);
    expect(Object.isFrozen(canary)).toBe(true);
    expect(Object.isFrozen(canary.creatives)).toBe(true);
  });

  it.each([1, 4])("rejects %i creatives", (creativeCount) => {
    expect(() =>
      paidAdsCanaryPackageInputSchema.parse(paidAdsCanaryFixture(creativeCount)),
    ).toThrow();
  });

  it("rejects scaling, a mutable campaign budget, and a missing stop buffer", () => {
    const input = paidAdsCanaryFixture();
    input.budget.automatic_scaling = true as false;
    input.budget.campaign_budget_optimization = true as false;
    input.budget.hard_stop_minor = input.budget.total_cap_minor;

    const result = paidAdsCanaryPackageInputSchema.safeParse(input);
    expect(result.success).toBe(false);
  });

  it("leaves the monetary ceiling to the owner-configured spend governor", () => {
    const input = paidAdsCanaryFixture();
    input.budget.total_cap_minor = "100001";
    input.budget.daily_cap_minor = "100001";
    input.budget.hard_stop_minor = "95000";

    expect(paidAdsCanaryPackageInputSchema.safeParse(input).success).toBe(true);
  });

  it("does not promise a daily cap below Meta's provider-enforced lifetime cap", () => {
    const input = paidAdsCanaryFixture();
    input.budget.daily_cap_minor = "5000";
    input.budget.hard_stop_minor = "4500";

    expect(paidAdsCanaryPackageInputSchema.safeParse(input).success).toBe(false);
  });

  it("binds every provider object and destination to the canary token and tracking code", () => {
    const wrongName = paidAdsCanaryFixture();
    wrongName.ad_set.name = "Unscoped ad set";
    expect(paidAdsCanaryPackageInputSchema.safeParse(wrongName).success).toBe(false);

    const wrongTracking = paidAdsCanaryFixture();
    wrongTracking.creatives[0]!.destination_url =
      wrongTracking.creatives[0]!.destination_url.replace(
        "traffic-canary-001",
        "different-campaign",
      );
    expect(paidAdsCanaryPackageInputSchema.safeParse(wrongTracking).success).toBe(false);
  });

  it("detects any change after the package is hashed", () => {
    const canary = createPaidAdsCanaryPackage(paidAdsCanaryFixture());
    const tampered = structuredClone(canary) as unknown as {
      campaign: { name: string };
    };
    tampered.campaign.name = `${tampered.campaign.name} changed`;

    expect(verifyPaidAdsCanaryPackage(tampered)).toBe(false);
  });

  it("requires an explicit confirmation tied to the exact package hash", () => {
    const canary = createPaidAdsCanaryPackage(paidAdsCanaryFixture());
    const request = {
      approval_id: "40000000-0000-4000-8000-000000000001",
      canary_id: canaryFixtureIds.canary,
      expected_package_hash: canary.package_hash,
      expires_at: "2026-09-03T11:00:00.000Z",
      confirmation: approvalConfirmationFor(canary.package_hash),
      reason: "Approve the bounded Meta traffic canary after reviewing its exact preview.",
      idempotency_key: "50000000-0000-4000-8000-000000000001",
    };

    expect(paidAdsCanaryApprovalRequestSchema.safeParse(request).success).toBe(true);
    expect(
      paidAdsCanaryApprovalRequestSchema.safeParse({
        ...request,
        confirmation: "APPROVE META CANARY different",
      }).success,
    ).toBe(false);
  });
});

describe("paid ads canary state machine", () => {
  it("allows the reviewed forward path", () => {
    expect(canTransitionPaidAdsCanary("DRAFT", "APPROVAL_PENDING")).toBe(true);
    expect(canTransitionPaidAdsCanary("READY_TO_ACTIVATE", "ACTIVATING")).toBe(true);
    expect(canTransitionPaidAdsCanary("ACTIVATING", "RUNNING")).toBe(true);
  });

  it("never permits a stop request to return to an activation state", () => {
    expect(canTransitionPaidAdsCanary("STOP_REQUESTED", "ACTIVATING")).toBe(false);
    expect(canTransitionPaidAdsCanary("STOP_UNVERIFIED", "RUNNING")).toBe(false);
    expect(() => assertPaidAdsCanaryTransition("STOP_REQUESTED", "RUNNING")).toThrow();
  });

  it("keeps unverified and reconciliation states distinct from a verified stop", () => {
    expect(isPaidAdsCanaryTerminalState("STOP_UNVERIFIED")).toBe(false);
    expect(isPaidAdsCanaryTerminalState("RECONCILIATION_REQUIRED")).toBe(false);
    expect(isPaidAdsCanaryTerminalState("STOPPED_VERIFIED")).toBe(true);
    expect(canTransitionPaidAdsCanary("RECONCILIATION_REQUIRED", "STOP_REQUESTED")).toBe(true);
  });
});
