import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

import {
  approvalConfirmationFor,
  canTransitionPaidAdsCanary,
  createCanaryApprovalService,
  createPaidAdsCanaryPackage,
  metaCanaryMutationReceiptSchema,
  paidAdsCanaryProviderScopeSchema,
} from "@/lib/paid-ads-canary/v0";

import { paidAdsCanaryFixture } from "./fixtures";

const canaryMigrationUrl = new URL(
  "../../supabase/migrations/20260903155913_paid_ads_canary_persistence.sql",
  import.meta.url,
);
const canaryPgTapUrl = new URL(
  "../../supabase/tests/011_paid_ads_canary_persistence.test.sql",
  import.meta.url,
);
const canaryLifecyclePgTapUrl = new URL(
  "../../supabase/tests/012_paid_ads_canary_lifecycle.test.sql",
  import.meta.url,
);

function hash(character: string): string {
  return character.repeat(64);
}

describe("paid ads canary security regressions", () => {
  it("rejects a provider scope without a server-verifiable account binding", () => {
    const result = paidAdsCanaryProviderScopeSchema.safeParse({
      platform: "META",
      connection_id: "00000000-0000-4000-8000-000000000006",
      meta_business_id: "111",
      ad_account_id: "222",
      account_currency: "RON",
      currency_minor_unit: 2,
      account_timezone: "Europe/Bucharest",
      api_version: "v26.0",
      credential_revision: 1,
      capability_evidence_hash: hash("a"),
      capability_checked_at: "2026-09-03T09:00:00.000Z",
    });

    expect(result.success).toBe(false);
  });

  it("does not let reconciliation claim a verified stop without a new stop request", () => {
    expect(canTransitionPaidAdsCanary("RECONCILIATION_REQUIRED", "STOPPED_VERIFIED")).toBe(false);
  });

  it("does not let an unknown provider outcome escape containment as BLOCKED", () => {
    expect(canTransitionPaidAdsCanary("RECONCILIATION_REQUIRED", "BLOCKED")).toBe(false);
    expect(canTransitionPaidAdsCanary("RECONCILIATION_REQUIRED", "STOP_REQUESTED")).toBe(true);
  });

  it("rejects mutation receipts that are not bound to the exact authority chain", () => {
    const result = metaCanaryMutationReceiptSchema.safeParse({
      schema_version: "paid-ads-canary-provider-receipt.v0.1",
      provider: "META",
      api_version: "v26.0",
      provider_request_id: "request-1",
      observed_at: "2026-09-03T10:00:00.000Z",
      receipt_kind: "MUTATION",
      operation: "CREATE_PAUSED_CAMPAIGN",
      object_type: "CAMPAIGN",
      provider_object_id: "123",
      parent_object_id: null,
      configured_status: "PAUSED",
      effective_status: "PAUSED",
      canary_token: "canary_000000000000",
      immutable_fields_hash: hash("b"),
      receipt_hash: hash("c"),
    });

    expect(result.success).toBe(false);
  });

  it("requires explicit Ledger, diagnosis, Planner, and policy pins on every provider receipt", () => {
    const packageValue = createPaidAdsCanaryPackage(paidAdsCanaryFixture());
    const result = metaCanaryMutationReceiptSchema.safeParse({
      schema_version: "paid-ads-canary-provider-receipt.v0.1",
      provider: "META",
      api_version: "v26.0",
      tenant_id: packageValue.tenant_id,
      business_id: packageValue.business_id,
      connection_id: packageValue.provider_scope.connection_id,
      meta_business_id: packageValue.provider_scope.meta_business_id,
      ad_account_id: packageValue.provider_scope.ad_account_id,
      canary_id: packageValue.canary_id,
      package_hash: packageValue.package_hash,
      account_binding_hash: packageValue.provider_scope.account_binding_hash,
      approval_id: "40000000-0000-4000-8000-000000000001",
      run_id: "40000000-0000-4000-8000-000000000002",
      operation_id: "40000000-0000-4000-8000-000000000003",
      request_hash: hash("d"),
      authority: "READ_ONLY",
      spend_authority_id: null,
      spend_policy_version: null,
      provider_request_id: "request-1",
      observed_at: "2026-09-03T10:00:00.000Z",
      receipt_kind: "MUTATION",
      operation: "CREATE_PAUSED_CAMPAIGN",
      object_type: "CAMPAIGN",
      provider_object_id: "123",
      parent_object_id: null,
      configured_status: "PAUSED",
      effective_status: "PAUSED",
      canary_token: packageValue.canary_token,
      immutable_fields_hash: hash("e"),
      receipt_hash: hash("f"),
    });

    expect(result.success).toBe(false);
  });

  it("requires database spend authority for every provider mutation", async () => {
    const migration = await readFile(canaryMigrationUrl, "utf8");
    const claimFunction = migration.match(
      /create function public\.claim_paid_ads_canary_operation[\s\S]*?\n\$\$;/u,
    )?.[0];

    const operationPolicyFunction = migration.match(
      /create function paid_ads_canary_private\.operation_allowed_in_state[\s\S]*?\n\$\$;/u,
    )?.[0];

    expect(operationPolicyFunction).toContain(
      "when p_kind in ('CREATE_PAUSED_CAMPAIGN', 'CREATE_PAUSED_AD_SET', 'CREATE_PAUSED_AD') then",
    );
    expect(operationPolicyFunction).toContain(
      "p_state = 'PROVISIONING_PAUSED' and p_authority = 'GOVERNED_MUTATION'",
    );
    expect(operationPolicyFunction).toContain(
      "when p_kind in ('ACTIVATE_AD', 'ACTIVATE_AD_SET', 'ACTIVATE_CAMPAIGN') then",
    );
    expect(operationPolicyFunction).toContain(
      "p_state = 'ACTIVATING' and p_authority = 'GOVERNED_MUTATION'",
    );
    expect(operationPolicyFunction).toMatch(
      /when p_kind = 'VALIDATE_AD_SET' then\s+p_state = 'PROVISIONING_PAUSED' and p_authority = 'GOVERNED_MUTATION'/u,
    );
    expect(operationPolicyFunction).toMatch(
      /when p_kind = 'READ_EXACT_TREE' then\s+p_state in \('ACTIVATING', 'RUNNING'\) and p_authority = 'READ_ONLY'/u,
    );
    expect(claimFunction).not.toContain("perform public.assert_paid_ads_canary_activation_ready");
    expect(claimFunction).toContain(
      "perform paid_ads_canary_private.assert_current_execution_authority",
    );
    expect(migration).toMatch(
      /create function paid_ads_canary_private\.assert_current_execution_authority[\s\S]*?not \(v_canary\.state = any\(p_allowed_states\)\)[\s\S]*?assert_current_evidence[\s\S]*?\n\$\$;/u,
    );
  });

  it("binds every activation and emergency-pause receipt to the persisted object tree", async () => {
    const migration = await readFile(canaryMigrationUrl, "utf8");
    const completeFunction = migration.match(
      /create function public\.complete_paid_ads_canary_operation[\s\S]*?\n\$\$;/u,
    )?.[0];

    expect(completeFunction).toContain(
      "p_receipt ->> 'provider_object_id' is distinct from v_run.provider_campaign_id",
    );
    expect(completeFunction).toContain(
      "p_receipt ->> 'provider_object_id' is distinct from v_run.provider_ad_set_id",
    );
    expect(completeFunction).toContain("is distinct from v_run.provider_ad_ids ->> v_creative_id");
    expect(completeFunction).toContain(
      "Campaign mutation receipt escaped the persisted exact campaign.",
    );
  });

  it("recomputes the atomic closed-loop precondition hash inside PostgreSQL", async () => {
    const migration = await readFile(canaryMigrationUrl, "utf8");
    const registerFunction = migration.match(
      /create function public\.register_closed_loop_decision_authority[\s\S]*?\n\$\$;/u,
    )?.[0];

    expect(registerFunction).toContain(
      "paid_ads_canary_private.sha256((p_precondition - 'precondition_hash')::text)",
    );
  });

  it("fails closed on globally failed or non-comparable Measurement evidence", async () => {
    const migration = await readFile(canaryMigrationUrl, "utf8");
    const evidenceFunction = migration.match(
      /create function paid_ads_canary_private\.assert_current_evidence[\s\S]*?\n\$\$;/u,
    )?.[0];
    const monitoringFunction = migration.match(
      /create function public\.record_paid_ads_canary_monitoring_snapshot[\s\S]*?\n\$\$;/u,
    )?.[0];

    for (const functionDefinition of [evidenceFunction, monitoringFunction]) {
      expect(functionDefinition).toContain("quality.status = 'PASS'");
      expect(functionDefinition).toContain("quality.comparability = 'COMPARABLE'");
      expect(functionDefinition).toContain("v_snapshot.comparability <> 'COMPARABLE'");
    }
    expect(
      migration.match(
        /create function public\.register_closed_loop_decision_authority[\s\S]*?\n\$\$;/u,
      )?.[0],
    ).toContain("quality.comparability = 'COMPARABLE'");
    expect(
      migration.match(
        /create function public\.create_authoritative_experiment_ledger_draft[\s\S]*?\n\$\$;/u,
      )?.[0],
    ).toContain("quality.comparability = 'COMPARABLE'");
  });

  it("does not choose a fixed monetary ceiling in code or migration", async () => {
    const migration = await readFile(canaryMigrationUrl, "utf8");

    expect(migration).not.toMatch(/(?:budget|ceiling|cap)[^\n]*100000/iu);
  });

  it("keeps database-level canary authority and RLS checks in the current pgTAP chain", async () => {
    const [pgTap, lifecyclePgTap] = await Promise.all([
      readFile(canaryPgTapUrl, "utf8"),
      readFile(canaryLifecyclePgTapUrl, "utf8"),
    ]);

    expect(pgTap).toContain("select plan(100);");
    expect(pgTap).toContain("RLS is enabled on every public paid-canary table");
    expect(pgTap).toContain("clients cannot forge provider receipts");
    expect(pgTap).toContain("database policy permits only one active canary campaign");
    expect(pgTap).toContain("monitoring storage cannot label attribution as incrementality");
    expect(pgTap).toContain("no budget update or scaling capability");
    expect(pgTap).toContain("spend authority serializes the governor row");
    expect(pgTap).toContain("RUNNING requires a durable launch-ready full-tree receipt");
    expect(pgTap).toContain("select * from finish();");
    expect(pgTap).toContain("rollback;");
    expect(lifecyclePgTap).toContain("select plan(45);");
    expect(lifecyclePgTap).toContain("review revocation requests a stop");
    expect(lifecyclePgTap).toContain("STOPPED_VERIFIED requires exact campaign pause");
    expect(lifecyclePgTap).toContain("rollback;");
  });

  it("does not trust a caller-supplied owner role as approval authority", async () => {
    const packageValue = createPaidAdsCanaryPackage(paidAdsCanaryFixture());
    const service = createCanaryApprovalService({
      async issueApproval() {
        throw new Error("The persistence port must not receive a spoofed actor field.");
      },
      async revokeApproval() {
        throw new Error("not used");
      },
    });

    await expect(
      service.issue({
        package: packageValue,
        actor: {
          userId: "00000000-0000-4000-8000-000000000099",
          role: "owner",
        },
        request: {
          approval_id: "40000000-0000-4000-8000-000000000099",
          canary_id: packageValue.canary_id,
          expected_package_hash: packageValue.package_hash,
          expires_at: "2026-09-06T10:00:00.000Z",
          confirmation: approvalConfirmationFor(packageValue.package_hash),
          reason: "Spoofed caller-supplied authority must not approve spend.",
          idempotency_key: "40000000-0000-4000-8000-000000000199",
        },
      } as Parameters<typeof service.issue>[0]),
    ).rejects.toMatchObject({ code: "SPEND_AUTHORITY_DENIED" });
  });
});
