import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  createPaidAdsCanaryPackage,
  paidAdsCanaryCreativeReviewHash,
} from "@/lib/paid-ads-canary/v0";
import {
  createPaidAdsCanaryControlAdapter,
  type CanaryControlRpcClient,
} from "@/lib/paid-ads-canary/v0/supabase-control";

import { canaryFixtureIds, paidAdsCanaryFixture } from "./fixtures";

const requestId = "70000000-0000-4000-8000-000000000001";
const runId = "70000000-0000-4000-8000-000000000002";
const approvalId = "70000000-0000-4000-8000-000000000003";

class ControlClient implements CanaryControlRpcClient {
  readonly calls: Array<{
    readonly name: string;
    readonly args: Readonly<Record<string, unknown>>;
  }> = [];
  response: unknown = null;
  error: Readonly<{ code?: string; message: string }> | null = null;

  async rpc(
    name: Parameters<CanaryControlRpcClient["rpc"]>[0],
    args: Readonly<Record<string, unknown>>,
  ) {
    this.calls.push({ name, args });
    return { data: this.response, error: this.error };
  }
}

function setup() {
  const actorClient = new ControlClient();
  const workerClient = new ControlClient();
  const canary = createPaidAdsCanaryPackage(paidAdsCanaryFixture());
  const adapter = createPaidAdsCanaryControlAdapter({ actorClient, workerClient });
  return { actorClient, workerClient, canary, adapter };
}

describe("paid-ads canary Supabase control adapter", () => {
  it("binds governor configuration to the exact Meta account and owner confirmation", async () => {
    const { actorClient, canary, adapter } = setup();

    await adapter.configureGovernor({
      businessId: canaryFixtureIds.business,
      policyVersion: canary.policy_version,
      accountBindingHash: canary.provider_scope.account_binding_hash,
      metaAdAccountId: canary.provider_scope.ad_account_id,
      accountCurrency: canary.provider_scope.account_currency,
      experimentTotalCeilingMinor: canary.budget.total_cap_minor,
      dailyCeilingMinor: canary.budget.daily_cap_minor,
      campaignCeilingMinor: canary.budget.total_cap_minor,
      businessDailyCeilingMinor: canary.budget.daily_cap_minor,
      maximumCampaignDurationHours: 72,
      confirmation: `CONFIGURE META CANARY ${canary.provider_scope.ad_account_id}`,
      requestId,
    });

    expect(actorClient.calls).toEqual([
      {
        name: "configure_paid_ads_canary_governor",
        args: expect.objectContaining({
          p_business_id: canaryFixtureIds.business,
          p_account_binding_hash: canary.provider_scope.account_binding_hash,
          p_meta_ad_account_id: canary.provider_scope.ad_account_id,
          p_confirmation: `CONFIGURE META CANARY ${canary.provider_scope.ad_account_id}`,
        }),
      },
    ]);
  });

  it("rejects a mismatched account confirmation before any database call", async () => {
    const { actorClient, canary, adapter } = setup();

    await expect(
      adapter.configureGovernor({
        businessId: canaryFixtureIds.business,
        policyVersion: canary.policy_version,
        accountBindingHash: canary.provider_scope.account_binding_hash,
        metaAdAccountId: canary.provider_scope.ad_account_id,
        accountCurrency: canary.provider_scope.account_currency,
        experimentTotalCeilingMinor: canary.budget.total_cap_minor,
        dailyCeilingMinor: canary.budget.daily_cap_minor,
        campaignCeilingMinor: canary.budget.total_cap_minor,
        businessDailyCeilingMinor: canary.budget.daily_cap_minor,
        maximumCampaignDurationHours: 72,
        confirmation: "CONFIGURE META CANARY 111111111",
        requestId,
      }),
    ).rejects.toMatchObject({ code: "SPEND_AUTHORITY_DENIED" });
    expect(actorClient.calls).toHaveLength(0);
  });

  it("registers an exact human creative, rights, and policy review and verifies the receipt", async () => {
    const { actorClient, canary, adapter } = setup();
    const creative = canary.creatives[0];
    const evidence = {
      tenant_id: canary.tenant_id,
      business_id: canary.business_id,
      creative_review_id: creative.creative_review_id,
      rights_review_id: creative.rights_review_id,
      policy_review_id: creative.policy_review_id,
      reviewed_at: creative.reviewed_at,
      review_expires_at: creative.review_expires_at,
      state: "APPROVED" as const,
      creative_review_hash: paidAdsCanaryCreativeReviewHash({
        tenant_id: canary.tenant_id,
        business_id: canary.business_id,
        ...creative,
      }),
    };
    actorClient.response = evidence;

    await expect(
      adapter.registerCreativeReview({
        tenantId: canary.tenant_id,
        businessId: canary.business_id,
        creativeReviewId: creative.creative_review_id,
        rightsReviewId: creative.rights_review_id,
        policyReviewId: creative.policy_review_id,
        variantId: creative.variant_id,
        providerCreativeId: creative.provider_creative_id,
        providerCreativeHash: creative.provider_creative_hash,
        adName: creative.ad_name,
        destinationUrl: creative.destination_url,
        reviewExpiresAt: creative.review_expires_at,
        confirmation:
          `APPROVE META CREATIVE ${creative.provider_creative_id} ` +
          creative.provider_creative_hash.slice(0, 12),
        reason: "Owner reviewed the exact creative, destination, rights, and policy evidence.",
        idempotencyKey: "70000000-0000-4000-8000-000000000004",
        requestId,
      }),
    ).resolves.toEqual(evidence);

    expect(actorClient.calls[0]).toMatchObject({
      name: "register_paid_ads_canary_creative_review",
      args: {
        p_business_id: canary.business_id,
        p_creative_review_id: creative.creative_review_id,
        p_provider_creative_id: creative.provider_creative_id,
        p_provider_creative_hash: creative.provider_creative_hash,
      },
    });
  });

  it("rejects a creative-review receipt whose evidence hash was not produced by the database", async () => {
    const { actorClient, canary, adapter } = setup();
    const creative = canary.creatives[0];
    actorClient.response = {
      tenant_id: canary.tenant_id,
      business_id: canary.business_id,
      creative_review_id: creative.creative_review_id,
      rights_review_id: creative.rights_review_id,
      policy_review_id: creative.policy_review_id,
      creative_review_hash: "0".repeat(64),
      reviewed_at: creative.reviewed_at,
      review_expires_at: creative.review_expires_at,
      state: "APPROVED",
    };

    await expect(
      adapter.registerCreativeReview({
        tenantId: canary.tenant_id,
        businessId: canary.business_id,
        creativeReviewId: creative.creative_review_id,
        rightsReviewId: creative.rights_review_id,
        policyReviewId: creative.policy_review_id,
        variantId: creative.variant_id,
        providerCreativeId: creative.provider_creative_id,
        providerCreativeHash: creative.provider_creative_hash,
        adName: creative.ad_name,
        destinationUrl: creative.destination_url,
        reviewExpiresAt: creative.review_expires_at,
        confirmation:
          `APPROVE META CREATIVE ${creative.provider_creative_id} ` +
          creative.provider_creative_hash.slice(0, 12),
        reason: "Owner reviewed the exact evidence.",
        idempotencyKey: "70000000-0000-4000-8000-000000000005",
        requestId,
      }),
    ).rejects.toMatchObject({ code: "STALE_DECISION_CONTEXT" });
  });

  it("keeps user controls on the actor client and run preparation on the worker client", async () => {
    const { actorClient, workerClient, canary, adapter } = setup();
    actorClient.response = canary.canary_id;

    await expect(adapter.createDraft({ package: canary, requestId })).resolves.toBe(
      canary.canary_id,
    );
    await adapter.setExecutionArmed({
      businessId: canary.business_id,
      metaAdAccountId: canary.provider_scope.ad_account_id,
      armed: false,
      confirmation: "STOP META CANARY",
      reason: "Owner requested the global canary stop.",
      requestId,
    });
    await adapter.prepareRun({
      canaryId: canary.canary_id,
      approvalId,
      runId,
      requestId,
    });

    expect(actorClient.calls.map((call) => call.name)).toEqual([
      "create_paid_ads_canary_draft",
      "set_paid_ads_canary_kill_switch",
    ]);
    expect(workerClient.calls).toEqual([
      {
        name: "prepare_paid_ads_canary_run",
        args: {
          p_canary_id: canary.canary_id,
          p_approval_id: approvalId,
          p_run_id: runId,
          p_request_id: requestId,
        },
      },
    ]);
  });

  it("maps database permission failures to a closed spend-authority denial", async () => {
    const { workerClient, adapter } = setup();
    workerClient.error = { code: "42501", message: "database internals" };

    await expect(
      adapter.prepareRun({
        canaryId: canaryFixtureIds.canary,
        approvalId,
        runId,
        requestId,
      }),
    ).rejects.toMatchObject({ code: "SPEND_AUTHORITY_DENIED" });
  });
});
