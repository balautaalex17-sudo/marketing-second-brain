import { describe, expect, it } from "vitest";

import {
  CanaryControlError,
  FakeMetaCanaryProvider,
  InMemoryCanaryTelemetryStore,
  approvalConfirmationFor,
  assertCanaryBudgetUnchanged,
  assertCurrentCanaryApproval,
  assertSpendAuthority,
  canaryConsequentialHash,
  createCanaryApprovalService,
  evaluateCanaryStopConditions,
  safetyStopEvent,
  shouldPauseCanary,
  stopPolicyHash,
  type CanaryApproval,
  type CanaryRole,
  type MetaCanaryScope,
  type SpendGovernorPolicy,
  type SpendUsage,
} from "@/lib/paid-ads-canary/v0";
import { sha256PostgresJsonb } from "@/lib/decision-context/v0/canonical";

import { canaryFixtureIds, paidAdsCanaryFixture } from "./fixtures";
import { createPaidAdsCanaryPackage } from "@/lib/paid-ads-canary/v0";

const now = "2026-09-03T10:00:00.000Z";

function approvedPackage() {
  return createPaidAdsCanaryPackage(paidAdsCanaryFixture());
}

function approvalReceipt(
  packageValue = approvedPackage(),
  role: "admin" | "owner" = "owner",
  approvalId = "40000000-0000-4000-8000-000000000001",
): CanaryApproval {
  const body: Omit<CanaryApproval, "approval_hash"> = {
    approval_id: approvalId,
    canary_id: packageValue.canary_id,
    tenant_id: packageValue.tenant_id,
    business_id: packageValue.business_id,
    ledger_experiment_id: packageValue.ledger_experiment_id,
    approved_by: canaryFixtureIds.proposer,
    approved_role: role,
    approved_at: now,
    expires_at: "2026-09-06T10:00:00.000Z",
    expected_package_hash: packageValue.package_hash,
    consequential_hash: canaryConsequentialHash(packageValue),
    provider_account_id: packageValue.provider_scope.ad_account_id,
    provider_business_id: packageValue.provider_scope.meta_business_id,
    provider_connection_id: packageValue.provider_scope.connection_id,
    total_budget_minor: packageValue.budget.total_cap_minor,
    daily_budget_minor: packageValue.budget.daily_cap_minor,
    creative_ids: packageValue.creatives.map((creative) => creative.provider_creative_id),
    starts_at: packageValue.schedule.starts_at,
    ends_at: packageValue.schedule.ends_at,
    stop_policy_hash: stopPolicyHash(packageValue),
    status: "APPROVED",
  };
  return Object.freeze({ ...body, approval_hash: sha256PostgresJsonb(body) });
}

function approvalServiceFor(role: CanaryRole) {
  return createCanaryApprovalService(
    {
      async issueApproval(input) {
        if (role !== "admin" && role !== "owner") {
          throw new CanaryControlError(
            "SPEND_AUTHORITY_DENIED",
            "Database membership does not grant approval authority.",
          );
        }
        return approvalReceipt(input.package, role, input.request.approval_id);
      },
      async revokeApproval() {
        throw new Error("not used by this fixture");
      },
    },
    () => new Date(now),
  );
}

function approvalCommand(packageValue = approvedPackage()) {
  return {
    package: packageValue,
    request: {
      approval_id: "40000000-0000-4000-8000-000000000001",
      canary_id: packageValue.canary_id,
      expected_package_hash: packageValue.package_hash,
      expires_at: "2026-09-06T10:00:00.000Z",
      confirmation: approvalConfirmationFor(packageValue.package_hash),
      reason: "Approve the exact paused Meta canary for the sandbox rehearsal.",
      idempotency_key: "50000000-0000-4000-8000-000000000001",
    },
  } as const;
}

const policy: SpendGovernorPolicy = {
  provider_account_allowlist: ["987654321"],
  experiment_total_ceiling_minor: "10000",
  daily_ceiling_minor: "10000",
  campaign_ceiling_minor: "10000",
  business_daily_ceiling_minor: "10000",
  max_active_canary_campaigns: 1,
  max_campaign_duration_hours: 72,
};

function usage(overrides: Partial<Parameters<typeof assertSpendAuthority>[0]["usage"]> = {}) {
  return {
    experiment_spent_minor: "0",
    campaign_spent_minor: "0",
    business_spent_today_minor: "0",
    active_canary_campaigns: 0,
    ...overrides,
  };
}

describe("paid canary approval controls", () => {
  it.each(["viewer", "editor"] as const)("denies %s approval", async (role) => {
    try {
      await approvalServiceFor(role).issue(approvalCommand());
      throw new Error("expected approval to be denied");
    } catch (error) {
      expect(error).toBeInstanceOf(CanaryControlError);
      expect((error as CanaryControlError).code).toBe("SPEND_AUTHORITY_DENIED");
    }
  });

  it("binds approval to package, provider account, creatives, schedule, and stop policy", () => {
    const packageValue = approvedPackage();
    const approval = approvalReceipt(packageValue);
    expect(approval.consequential_hash).toBe(canaryConsequentialHash(packageValue));
    expect(() => assertCurrentCanaryApproval(packageValue, approval, now)).not.toThrow();

    const changed = createPaidAdsCanaryPackage({
      ...paidAdsCanaryFixture(),
      budget: {
        ...paidAdsCanaryFixture().budget,
        total_cap_minor: "9000",
        daily_cap_minor: "9000",
        hard_stop_minor: "8500",
      },
    });
    expect(() => assertCurrentCanaryApproval(changed, approval, now)).toThrowError(
      expect.objectContaining({ code: "STALE_DECISION_CONTEXT" }),
    );
    expect(() => assertCanaryBudgetUnchanged(packageValue, changed)).toThrowError(
      expect.objectContaining({ code: "STALE_DECISION_CONTEXT" }),
    );
  });
});

describe("paid canary spend governors", () => {
  it("grants only an allowlisted fixed-budget canary", () => {
    const receipt = assertSpendAuthority({
      package: approvedPackage(),
      policy,
      usage: usage(),
      policyVersion: "spend-policy.test",
    });
    expect(receipt).toMatchObject({
      decision: "GRANTED",
      account_id: "987654321",
      automatic_scaling: false,
    });
  });

  const deniedCases: ReadonlyArray<
    readonly [string, { readonly policy?: SpendGovernorPolicy; readonly usage?: SpendUsage }]
  > = [
    ["account allowlist", { policy: { ...policy, provider_account_allowlist: ["111"] } }],
    ["experiment ceiling", { policy: { ...policy, experiment_total_ceiling_minor: "9999" } }],
    ["campaign ceiling", { policy: { ...policy, campaign_ceiling_minor: "9999" } }],
    [
      "business daily ceiling",
      {
        usage: usage({ business_spent_today_minor: "1" }),
        policy: { ...policy, business_daily_ceiling_minor: "10000" },
      },
    ],
    ["active campaign limit", { usage: usage({ active_canary_campaigns: 1 }) }],
  ];

  it.each(deniedCases)("denies %s", (_label, overrides) => {
    expect(() =>
      assertSpendAuthority({
        package: approvedPackage(),
        policy: overrides.policy ?? policy,
        usage: overrides.usage ?? usage(),
        policyVersion: "spend-policy.test",
      }),
    ).toThrowError(expect.objectContaining({ code: "SPEND_AUTHORITY_DENIED" }));
  });
});

describe("fake Meta provider and safety monitoring", () => {
  it("creates only exact paused resources and is replay safe", async () => {
    const packageValue = approvedPackage();
    const scope: MetaCanaryScope = {
      package: packageValue,
      approval: approvalReceipt(packageValue),
    };
    const provider = new FakeMetaCanaryProvider();
    const campaign = await provider.createPausedCampaign(scope, "campaign-op", now);
    const replay = await provider.createPausedCampaign(scope, "campaign-op", now);
    expect(replay.provider_id).toBe(campaign.provider_id);
    expect(campaign.status).toBe("PAUSED");
    expect(campaign.tenant_id).toBe(packageValue.tenant_id);
    expect(campaign.connection_id).toBe(packageValue.provider_scope.connection_id);
    expect(campaign.approval_id).toBe(scope.approval.approval_id);
    expect(campaign.resource_ids.campaign_id).toBe(campaign.provider_id);
    const changedPackage = createPaidAdsCanaryPackage({
      ...paidAdsCanaryFixture(),
      campaign: {
        ...paidAdsCanaryFixture().campaign,
        name: `Changed ${packageValue.canary_token}`,
      },
    });
    const changedScope: MetaCanaryScope = {
      package: changedPackage,
      approval: approvalReceipt(changedPackage),
    };
    await expect(
      provider.createPausedCampaign(changedScope, "campaign-op-drift", now),
    ).rejects.toMatchObject({
      code: "STALE_DECISION_CONTEXT",
    });
  });

  it("pauses when spend or measurement safety is violated and records durable lineage", async () => {
    const packageValue = approvedPackage();
    const snapshot = {
      now,
      spend_minor: packageValue.budget.hard_stop_minor,
      measurement_healthy: true,
      provider_data_fresh: true,
      tracking_definition_unchanged: true,
      approval_valid: true,
      provider_identity_matches: true,
      campaign_payload_hash: sha256Campaign(packageValue),
      manual_kill_switch: false,
      guardrail_healthy: true,
    } as const;
    const reasons = evaluateCanaryStopConditions(packageValue, snapshot);
    expect(reasons).toContain("SPEND_CEILING_REACHED");
    expect(shouldPauseCanary(packageValue, { ...snapshot, measurement_healthy: false })).toBe(true);

    const store = new InMemoryCanaryTelemetryStore();
    await store.append(safetyStopEvent(packageValue, snapshot, reasons));
    expect(await store.list(packageValue.canary_id)).toHaveLength(1);
    await expect(
      store.append({
        ...safetyStopEvent(packageValue, snapshot, reasons),
        event_id: "credential-leak",
        details: { access_token: "never" },
      }),
    ).rejects.toMatchObject({ code: "STALE_DECISION_CONTEXT" });
  });
});

function sha256Campaign(packageValue: ReturnType<typeof approvedPackage>): string {
  return sha256PostgresJsonb(packageValue.campaign);
}
