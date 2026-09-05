import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { sha256PostgresJsonb } from "@/lib/decision-context/v0/canonical";
import {
  approvalConfirmationFor,
  canaryConsequentialHash,
  createCanaryApprovalService,
  createPaidAdsCanaryPackage,
  stopPolicyHash,
} from "@/lib/paid-ads-canary/v0";
import {
  createCanaryApprovalPersistencePort,
  requestCanaryApprovalReview,
  type CanaryApprovalRpcClient,
} from "@/lib/paid-ads-canary/v0/supabase-approval";

import { canaryFixtureIds, paidAdsCanaryFixture } from "./fixtures";

const now = "2026-09-03T10:00:00.000Z";
const approvalId = "40000000-0000-4000-8000-000000000001";

class ApprovalClient implements CanaryApprovalRpcClient {
  readonly calls: Array<{
    readonly name: string;
    readonly args: Readonly<Record<string, unknown>>;
  }> = [];
  response: unknown = true;

  async rpc(
    name: Parameters<CanaryApprovalRpcClient["rpc"]>[0],
    args: Readonly<Record<string, unknown>>,
  ) {
    this.calls.push({ name, args });
    return { data: this.response, error: null };
  }
}

function approvedRow() {
  const canary = createPaidAdsCanaryPackage(paidAdsCanaryFixture());
  const body = {
    approval_id: approvalId,
    canary_id: canary.canary_id,
    tenant_id: canary.tenant_id,
    business_id: canary.business_id,
    ledger_experiment_id: canary.ledger_experiment_id,
    approved_by: canaryFixtureIds.proposer,
    approved_role: "owner" as const,
    approved_at: now,
    expires_at: "2026-09-06T10:00:00.000Z",
    expected_package_hash: canary.package_hash,
    consequential_hash: canaryConsequentialHash(canary),
    provider_account_id: canary.provider_scope.ad_account_id,
    provider_business_id: canary.provider_scope.meta_business_id,
    provider_connection_id: canary.provider_scope.connection_id,
    total_budget_minor: canary.budget.total_cap_minor,
    daily_budget_minor: canary.budget.daily_cap_minor,
    creative_ids: canary.creatives.map((creative) => creative.provider_creative_id),
    starts_at: canary.schedule.starts_at,
    ends_at: canary.schedule.ends_at,
    stop_policy_hash: stopPolicyHash(canary),
    status: "APPROVED" as const,
  };
  return {
    canary,
    row: {
      id: approvalId,
      tenant_id: body.tenant_id,
      business_id: body.business_id,
      canary_id: body.canary_id,
      ledger_experiment_id: body.ledger_experiment_id,
      expected_package_hash: body.expected_package_hash,
      consequential_hash: body.consequential_hash,
      provider_account_id: body.provider_account_id,
      provider_business_id: body.provider_business_id,
      provider_connection_id: body.provider_connection_id,
      total_budget_minor: body.total_budget_minor,
      daily_budget_minor: body.daily_budget_minor,
      creative_ids: body.creative_ids,
      starts_at: body.starts_at,
      ends_at: body.ends_at,
      stop_policy_hash: body.stop_policy_hash,
      approved_by: body.approved_by,
      approved_role: body.approved_role,
      approved_at: body.approved_at,
      expires_at: body.expires_at,
      state: body.status,
      approval_hash: sha256PostgresJsonb(body),
    },
  };
}

describe("paid-ads canary Supabase approval adapter", () => {
  it("uses the authenticated database approval and never sends an actor role", async () => {
    const { canary, row } = approvedRow();
    const client = new ApprovalClient();
    client.response = row;
    const service = createCanaryApprovalService(
      createCanaryApprovalPersistencePort(client),
      () => new Date(now),
    );

    const approval = await service.issue({
      package: canary,
      request: {
        approval_id: approvalId,
        canary_id: canary.canary_id,
        expected_package_hash: canary.package_hash,
        expires_at: row.expires_at,
        confirmation: approvalConfirmationFor(canary.package_hash),
        reason: "Owner approves this exact bounded Meta sandbox package.",
        idempotency_key: "50000000-0000-4000-8000-000000000001",
      },
    });

    expect(approval.approved_role).toBe("owner");
    expect(client.calls[0]?.name).toBe("approve_paid_ads_canary");
    expect(client.calls[0]?.args).not.toHaveProperty("actor");
    expect(client.calls[0]?.args).not.toHaveProperty("approved_role");
  });

  it("moves only the exact immutable package into human review", async () => {
    const { canary } = approvedRow();
    const client = new ApprovalClient();

    await requestCanaryApprovalReview({
      canaryId: canary.canary_id,
      expectedPackageHash: canary.package_hash,
      requestId: "50000000-0000-4000-8000-000000000002",
      client,
    });

    expect(client.calls[0]).toEqual({
      name: "request_paid_ads_canary_approval",
      args: {
        p_canary_id: canary.canary_id,
        p_expected_package_hash: canary.package_hash,
        p_request_id: "50000000-0000-4000-8000-000000000002",
      },
    });
  });
});
