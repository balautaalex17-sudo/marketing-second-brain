import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { createPaidAdsCanaryPackage } from "@/lib/paid-ads-canary/v0";
import {
  PaidAdsCanaryDatabaseError,
  createPaidAdsCanaryExecutionRepository,
  type PaidAdsCanaryRpcClient,
} from "@/lib/paid-ads-canary/v0/supabase-repository";

import { paidAdsCanaryFixture } from "./fixtures";

const runId = "60000000-0000-4000-8000-000000000002";
const approvalId = "60000000-0000-4000-8000-000000000001";
const spendAuthorityId = "61000000-0000-4000-8000-000000000001";

class StubRpcClient implements PaidAdsCanaryRpcClient {
  readonly calls: Array<{
    readonly name: string;
    readonly args: Readonly<Record<string, unknown>>;
  }> = [];
  readonly responses = new Map<string, unknown>();
  error: Readonly<{ code?: string; message: string }> | null = null;

  async rpc(
    name: Parameters<PaidAdsCanaryRpcClient["rpc"]>[0],
    args: Readonly<Record<string, unknown>>,
  ) {
    this.calls.push({ name, args });
    return { data: this.responses.get(name) ?? true, error: this.error };
  }
}

function setup() {
  const canary = createPaidAdsCanaryPackage(paidAdsCanaryFixture());
  const client = new StubRpcClient();
  client.responses.set("load_paid_ads_canary_run", {
    run_id: runId,
    approval_id: approvalId,
    approval_expires_at: "2026-09-06T10:00:00.000Z",
    spend_authority_id: spendAuthorityId,
    spend_policy_version: "paid-ads-canary-policy.v0.1",
    state: "APPROVED",
    canary,
    known_objects: {
      campaign_id: null,
      ad_set_id: null,
      ad_ids_by_creative_id: {},
    },
  });
  client.responses.set("load_paid_ads_canary_spend_context", {
    policy: {
      provider_account_allowlist: [canary.provider_scope.ad_account_id],
      experiment_total_ceiling_minor: canary.budget.total_cap_minor,
      daily_ceiling_minor: canary.budget.daily_cap_minor,
      campaign_ceiling_minor: canary.budget.total_cap_minor,
      business_daily_ceiling_minor: canary.budget.daily_cap_minor,
      max_active_canary_campaigns: 1,
      max_campaign_duration_hours: 72,
    },
    usage: {
      experiment_spent_minor: "0",
      campaign_spent_minor: "0",
      business_spent_today_minor: "0",
      active_canary_campaigns: 0,
    },
    policy_version: "paid-ads-canary-policy.v0.1",
  });
  client.responses.set("reserve_paid_ads_canary_spend_authority", {
    spend_authority_id: spendAuthorityId,
    policy_version: "paid-ads-canary-policy.v0.1",
    package_hash: canary.package_hash,
    approval_id: approvalId,
  });
  return { canary, client, repository: createPaidAdsCanaryExecutionRepository(client) };
}

describe("paid-ads canary Supabase repository", () => {
  it("parses a run and keeps the durable spend authority attached", async () => {
    const { repository } = setup();
    const run = await repository.loadRun(runId);

    expect(run.spend_authority_id).toBe(spendAuthorityId);
    expect(run.known_objects.campaign_id).toBeUndefined();
  });

  it("sends every authority pin to the database operation claim", async () => {
    const { canary, client, repository } = setup();
    client.responses.set("claim_paid_ads_canary_operation", {
      disposition: "EXECUTE",
      operation_id: "62000000-0000-4000-8000-000000000001",
      lease_token: "62000000-0000-4000-8000-000000000002",
    });

    await repository.claimOperation({
      runId,
      kind: "CREATE_PAUSED_CAMPAIGN",
      operationKey: "create-campaign",
      requestHash: "a".repeat(64),
      requestMaterial: { immutable_fields_hash: "b".repeat(64) },
      authority: "GOVERNED_MUTATION",
      expectedPackageHash: canary.package_hash,
      expectedApprovalId: approvalId,
      expectedAccountBindingHash: canary.provider_scope.account_binding_hash,
      spendAuthorityId,
      spendPolicyVersion: "paid-ads-canary-policy.v0.1",
      checkedAt: "2026-09-03T09:45:00.000Z",
    });

    expect(client.calls.at(-1)).toMatchObject({
      name: "claim_paid_ads_canary_operation",
      args: {
        p_expected_package_hash: canary.package_hash,
        p_expected_approval_id: approvalId,
        p_expected_account_binding_hash: canary.provider_scope.account_binding_hash,
        p_request_material: { immutable_fields_hash: "b".repeat(64) },
        p_spend_authority_id: spendAuthorityId,
        p_spend_policy_version: "paid-ads-canary-policy.v0.1",
      },
    });
  });

  it("fails closed on database authority denial", async () => {
    const { client, repository } = setup();
    client.error = { code: "42501", message: "sensitive database detail" };

    await expect(repository.loadRun(runId)).rejects.toMatchObject({
      code: "SPEND_AUTHORITY_DENIED",
    } satisfies Partial<PaidAdsCanaryDatabaseError>);
  });

  it("uses the worker-only heartbeat RPC without accepting health booleans", async () => {
    const { client, repository } = setup();
    client.responses.set("evaluate_paid_ads_canary_heartbeat", {
      stop_required: true,
      reason_codes: ["MONITOR_HEARTBEAT_STALE"],
    });

    const decision = await repository.evaluateHeartbeat({
      runId,
      checkId: "63000000-0000-4000-8000-000000000001",
    });

    expect(decision).toEqual({
      stop_required: true,
      reason_codes: ["MONITOR_HEARTBEAT_STALE"],
    });
    expect(client.calls.at(-1)).toEqual({
      name: "evaluate_paid_ads_canary_heartbeat",
      args: {
        p_run_id: runId,
        p_check_id: "63000000-0000-4000-8000-000000000001",
      },
    });
  });
});
