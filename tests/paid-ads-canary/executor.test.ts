import { describe, expect, it } from "vitest";

import { sha256PostgresJsonb } from "@/lib/decision-context/v0/canonical";
import {
  MetaCanaryProviderError,
  PaidAdsCanaryExecutionError,
  assertPaidAdsCanaryTransition,
  createPaidAdsCanaryExecutor,
  createCanaryMeasurementHealth,
  createPaidAdsCanaryPackage,
  metaCanaryMutationReceiptSchema,
  metaCanaryPreflightReceiptSchema,
  metaCanarySpendReceiptSchema,
  metaCanaryActionTreeReceiptSchema,
  metaCanaryValidationReceiptSchema,
  type MetaCanaryActionAuthorization,
  type MetaCanaryActionPort,
  type MetaCanaryKnownObjects,
  type MetaCanaryMutationReceipt,
  type MetaCanaryPreflightReceipt,
  type MetaCanarySpendReceipt,
  type MetaCanaryActionTreeReceipt,
  type MetaCanaryValidationReceipt,
  type PaidAdsCanaryExecutionRepository,
  type PaidAdsCanaryMonitoringDecision,
  type PaidAdsCanaryOperationClaim,
  type PaidAdsCanaryPackage,
  type PaidAdsCanaryRunRecord,
  type PaidAdsCanaryState,
} from "@/lib/paid-ads-canary/v0";

import { paidAdsCanaryFixture } from "./fixtures";

const nowIso = "2026-09-03T10:00:00.000Z";
const approvalId = "60000000-0000-4000-8000-000000000001";
const runId = "60000000-0000-4000-8000-000000000002";

function signedReceipt<Body extends Readonly<Record<string, unknown>>>(body: Body) {
  return { ...body, receipt_hash: sha256PostgresJsonb(body) };
}

function campaignImmutableHash(canary: PaidAdsCanaryPackage): string {
  return sha256PostgresJsonb({
    canary_token: canary.canary_token,
    name: canary.campaign.name,
    objective: canary.campaign.objective,
    buying_type: canary.campaign.buying_type,
    special_ad_categories: canary.campaign.special_ad_categories,
  });
}

function adSetImmutableHash(canary: PaidAdsCanaryPackage, campaignId: string): string {
  return sha256PostgresJsonb({
    canary_token: canary.canary_token,
    campaign_id: campaignId,
    name: canary.ad_set.name,
    billing_event: canary.ad_set.billing_event,
    optimization_goal: canary.ad_set.optimization_goal,
    destination_type: canary.ad_set.destination_type,
    targeting: canary.ad_set.targeting,
    lifetime_budget_minor: canary.budget.total_cap_minor,
    starts_at: canary.schedule.starts_at,
    ends_at: canary.schedule.ends_at,
  });
}

function adImmutableHash(
  canary: PaidAdsCanaryPackage,
  adSetId: string,
  creative: PaidAdsCanaryPackage["creatives"][number],
): string {
  return sha256PostgresJsonb({
    canary_token: canary.canary_token,
    ad_set_id: adSetId,
    name: creative.ad_name,
    provider_creative_id: creative.provider_creative_id,
    provider_creative_hash: creative.provider_creative_hash,
    destination_url: creative.destination_url,
  });
}

class FakeMetaCanaryPort implements MetaCanaryActionPort {
  readonly campaignId = "91001";
  readonly adSetId = "92001";
  readonly adIds = new Map<string, string>();
  readonly calls: string[] = [];
  spendMinor = "0";
  campaignStatus: "ACTIVE" | "PAUSED" = "PAUSED";
  adSetStatus: "ACTIVE" | "PAUSED" = "PAUSED";
  readonly adStatuses = new Map<string, "ACTIVE" | "PAUSED">();
  failAt: string | null = null;
  pauseReadbackRemainsActive = false;
  reportParentPausedStatuses = false;
  activatedAdEffectiveStatus: MetaCanaryMutationReceipt["effective_status"] = "PAUSED";
  treeAdEffectiveStatusOverride: MetaCanaryMutationReceipt["effective_status"] | null = null;
  afterCall: ((name: string) => void) | null = null;

  constructor(
    private readonly events: string[],
    private readonly failureOutcome: "DEFINITELY_NOT_APPLIED" | "UNKNOWN" = "UNKNOWN",
  ) {}

  private before(name: string): void {
    this.calls.push(name);
    this.events.push(`provider:${name}`);
    if (this.failAt === name) {
      throw new MetaCanaryProviderError("TIMEOUT", this.failureOutcome);
    }
    this.afterCall?.(name);
  }

  private base(canary: PaidAdsCanaryPackage, authorization: MetaCanaryActionAuthorization) {
    return {
      schema_version: "paid-ads-canary-provider-receipt.v0.1" as const,
      provider: "META" as const,
      api_version: "v26.0" as const,
      tenant_id: canary.tenant_id,
      business_id: canary.business_id,
      connection_id: canary.provider_scope.connection_id,
      meta_business_id: canary.provider_scope.meta_business_id,
      ad_account_id: canary.provider_scope.ad_account_id,
      canary_id: canary.canary_id,
      ledger_experiment_id: canary.ledger_experiment_id,
      diagnosis_hash: canary.evidence_pins.diagnosis_hash,
      planner_proposal_hash: canary.evidence_pins.planner_proposal_hash,
      execution_policy_version: canary.policy_version,
      package_hash: canary.package_hash,
      account_binding_hash: canary.provider_scope.account_binding_hash,
      approval_id: authorization.approvalId,
      run_id: authorization.runId,
      operation_id: authorization.operationId,
      request_hash: authorization.requestHash,
      authority: authorization.authority,
      spend_authority_id: authorization.spendAuthorityId,
      spend_policy_version: authorization.spendPolicyVersion,
      provider_request_id: `request-${this.calls.length}`,
      observed_at: nowIso,
    };
  }

  async preflightExactScope(
    canary: PaidAdsCanaryPackage,
    authorization: MetaCanaryActionAuthorization,
  ): Promise<MetaCanaryPreflightReceipt> {
    this.before("preflightExactScope");
    return metaCanaryPreflightReceiptSchema.parse(
      signedReceipt({
        ...this.base(canary, authorization),
        receipt_kind: "PREFLIGHT_EXACT_SCOPE",
        connection_id: canary.provider_scope.connection_id,
        meta_business_id: canary.provider_scope.meta_business_id,
        ad_account_id: canary.provider_scope.ad_account_id,
        account_currency: canary.provider_scope.account_currency,
        account_timezone: canary.provider_scope.account_timezone,
        account_active: true,
        billing_ready: true,
        credential_revision: canary.provider_scope.credential_revision,
        capability_evidence_hash: canary.provider_scope.capability_evidence_hash,
        creative_projections: canary.creatives.map((creative) => ({
          provider_creative_id: creative.provider_creative_id,
          provider_creative_hash: creative.provider_creative_hash,
          destination_url: creative.destination_url,
        })),
      }),
    );
  }

  async validateAdSet(
    canary: PaidAdsCanaryPackage,
    campaignId: string,
    authorization: MetaCanaryActionAuthorization,
  ): Promise<MetaCanaryValidationReceipt> {
    this.before("validateAdSet");
    return metaCanaryValidationReceiptSchema.parse(
      signedReceipt({
        ...this.base(canary, authorization),
        receipt_kind: "VALIDATE_AD_SET",
        ad_account_id: canary.provider_scope.ad_account_id,
        campaign_id: campaignId,
        validation_status: "VALID",
        validation_only: true,
        lifetime_budget_minor: canary.budget.total_cap_minor,
        ends_at: canary.schedule.ends_at,
      }),
    );
  }

  private mutation(input: {
    readonly canary: PaidAdsCanaryPackage;
    readonly operation: MetaCanaryMutationReceipt["operation"];
    readonly objectType: MetaCanaryMutationReceipt["object_type"];
    readonly objectId: string;
    readonly parentId: string | null;
    readonly configuredStatus: "ACTIVE" | "PAUSED";
    readonly effectiveStatus: MetaCanaryMutationReceipt["effective_status"];
    readonly immutableFieldsHash: string;
    readonly authorization: MetaCanaryActionAuthorization;
  }): MetaCanaryMutationReceipt {
    return metaCanaryMutationReceiptSchema.parse(
      signedReceipt({
        ...this.base(input.canary, input.authorization),
        receipt_kind: "MUTATION",
        operation: input.operation,
        object_type: input.objectType,
        provider_object_id: input.objectId,
        parent_object_id: input.parentId,
        configured_status: input.configuredStatus,
        effective_status: input.effectiveStatus,
        canary_token: input.canary.canary_token,
        immutable_fields_hash: input.immutableFieldsHash,
      }),
    );
  }

  async createPausedCampaign(
    canary: PaidAdsCanaryPackage,
    authorization: MetaCanaryActionAuthorization,
  ): Promise<MetaCanaryMutationReceipt> {
    this.before("createPausedCampaign");
    return this.mutation({
      canary,
      operation: "CREATE_PAUSED_CAMPAIGN",
      objectType: "CAMPAIGN",
      objectId: this.campaignId,
      parentId: null,
      configuredStatus: "PAUSED",
      effectiveStatus: "PAUSED",
      immutableFieldsHash: campaignImmutableHash(canary),
      authorization,
    });
  }

  async createPausedAdSet(
    canary: PaidAdsCanaryPackage,
    campaignId: string,
    authorization: MetaCanaryActionAuthorization,
  ): Promise<MetaCanaryMutationReceipt> {
    this.before("createPausedAdSet");
    this.adSetStatus = "PAUSED";
    return this.mutation({
      canary,
      operation: "CREATE_PAUSED_AD_SET",
      objectType: "AD_SET",
      objectId: this.adSetId,
      parentId: campaignId,
      configuredStatus: "PAUSED",
      effectiveStatus: this.reportParentPausedStatuses ? "CAMPAIGN_PAUSED" : "PAUSED",
      immutableFieldsHash: adSetImmutableHash(canary, campaignId),
      authorization,
    });
  }

  async createPausedAd(
    canary: PaidAdsCanaryPackage,
    _campaignId: string,
    adSetId: string,
    creative: PaidAdsCanaryPackage["creatives"][number],
    authorization: MetaCanaryActionAuthorization,
  ): Promise<MetaCanaryMutationReceipt> {
    this.before(`createPausedAd:${creative.provider_creative_id}`);
    const adId = String(93001 + this.adIds.size);
    this.adIds.set(creative.provider_creative_id, adId);
    this.adStatuses.set(adId, "PAUSED");
    return this.mutation({
      canary,
      operation: "CREATE_PAUSED_AD",
      objectType: "AD",
      objectId: adId,
      parentId: adSetId,
      configuredStatus: "PAUSED",
      effectiveStatus: this.reportParentPausedStatuses ? "ADSET_PAUSED" : "PAUSED",
      immutableFieldsHash: adImmutableHash(canary, adSetId, creative),
      authorization,
    });
  }

  async readExactCanaryTree(
    canary: PaidAdsCanaryPackage,
    objects: MetaCanaryKnownObjects,
    authorization: MetaCanaryActionAuthorization,
  ): Promise<MetaCanaryActionTreeReceipt> {
    this.before("readExactCanaryTree");
    const adSetEffectiveStatus =
      this.campaignStatus === "ACTIVE"
        ? this.adSetStatus
        : this.adSetStatus === "ACTIVE" || this.reportParentPausedStatuses
          ? "CAMPAIGN_PAUSED"
          : "PAUSED";
    return metaCanaryActionTreeReceiptSchema.parse(
      signedReceipt({
        ...this.base(canary, authorization),
        receipt_kind: "EXACT_TREE",
        ad_account_id: canary.provider_scope.ad_account_id,
        campaign: {
          provider_object_id: objects.campaignId,
          configured_status: this.campaignStatus,
          effective_status: this.campaignStatus,
        },
        ad_set: {
          provider_object_id: objects.adSetId,
          configured_status: this.adSetStatus,
          effective_status: adSetEffectiveStatus,
        },
        ads: Object.values(objects.adIdsByCreativeId).map((providerObjectId) => ({
          provider_object_id: providerObjectId,
          configured_status: this.adStatuses.get(providerObjectId) ?? "PAUSED",
          effective_status:
            this.treeAdEffectiveStatusOverride ??
            (this.campaignStatus === "ACTIVE" && this.adSetStatus === "ACTIVE"
              ? (this.adStatuses.get(providerObjectId) ?? "PAUSED")
              : this.adSetStatus === "ACTIVE"
                ? "CAMPAIGN_PAUSED"
                : this.reportParentPausedStatuses
                  ? "ADSET_PAUSED"
                  : "PAUSED"),
        })),
        hierarchy_verified: true,
        immutable_fields_verified: true,
      }),
    );
  }

  async activateAd(
    canary: PaidAdsCanaryPackage,
    _campaignId: string,
    _adSetId: string,
    adId: string,
    authorization: MetaCanaryActionAuthorization,
  ): Promise<MetaCanaryMutationReceipt> {
    this.before(`activateAd:${adId}`);
    const creativeId = [...this.adIds.entries()].find((entry) => entry[1] === adId)?.[0];
    const creative = canary.creatives.find(
      (candidate) => candidate.provider_creative_id === creativeId,
    )!;
    this.adStatuses.set(adId, "ACTIVE");
    return this.mutation({
      canary,
      operation: "ACTIVATE_AD",
      objectType: "AD",
      objectId: adId,
      parentId: this.adSetId,
      configuredStatus: "ACTIVE",
      effectiveStatus: this.activatedAdEffectiveStatus,
      immutableFieldsHash: adImmutableHash(canary, this.adSetId, creative),
      authorization,
    });
  }

  async activateAdSet(
    canary: PaidAdsCanaryPackage,
    _campaignId: string,
    adSetId: string,
    authorization: MetaCanaryActionAuthorization,
  ): Promise<MetaCanaryMutationReceipt> {
    this.before("activateAdSet");
    this.adSetStatus = "ACTIVE";
    return this.mutation({
      canary,
      operation: "ACTIVATE_AD_SET",
      objectType: "AD_SET",
      objectId: adSetId,
      parentId: this.campaignId,
      configuredStatus: "ACTIVE",
      effectiveStatus: "PAUSED",
      immutableFieldsHash: adSetImmutableHash(canary, this.campaignId),
      authorization,
    });
  }

  async activateCampaign(
    canary: PaidAdsCanaryPackage,
    objects: MetaCanaryKnownObjects,
    authorization: MetaCanaryActionAuthorization,
  ): Promise<MetaCanaryMutationReceipt> {
    this.before("activateCampaign");
    this.campaignStatus = "ACTIVE";
    return this.mutation({
      canary,
      operation: "ACTIVATE_CAMPAIGN",
      objectType: "CAMPAIGN",
      objectId: objects.campaignId,
      parentId: null,
      configuredStatus: "ACTIVE",
      effectiveStatus: "ACTIVE",
      immutableFieldsHash: campaignImmutableHash(canary),
      authorization,
    });
  }

  async readStatusAndSpend(
    canary: PaidAdsCanaryPackage,
    campaignId: string,
    authorization: MetaCanaryActionAuthorization,
  ): Promise<MetaCanarySpendReceipt> {
    this.before("readStatusAndSpend");
    return metaCanarySpendReceiptSchema.parse(
      signedReceipt({
        ...this.base(canary, authorization),
        receipt_kind: "STATUS_AND_SPEND",
        ad_account_id: canary.provider_scope.ad_account_id,
        campaign_id: campaignId,
        campaign_payload_hash: sha256PostgresJsonb(canary.campaign),
        account_currency: canary.provider_scope.account_currency,
        spend_minor: this.spendMinor,
        configured_status: this.campaignStatus,
        effective_status: this.campaignStatus,
        attribution_is_incrementality: false,
      }),
    );
  }

  async pauseCampaign(
    canary: PaidAdsCanaryPackage,
    campaignId: string,
    authorization: MetaCanaryActionAuthorization,
  ): Promise<MetaCanaryMutationReceipt> {
    this.before("pauseCampaign");
    if (!this.pauseReadbackRemainsActive) this.campaignStatus = "PAUSED";
    return this.mutation({
      canary,
      operation: "PAUSE_CAMPAIGN",
      objectType: "CAMPAIGN",
      objectId: campaignId,
      parentId: null,
      configuredStatus: "PAUSED",
      effectiveStatus: this.pauseReadbackRemainsActive ? "ACTIVE" : "PAUSED",
      immutableFieldsHash: campaignImmutableHash(canary),
      authorization,
    });
  }
}

interface StoredOperation {
  readonly operationId: string;
  readonly kind: string;
  readonly operationKey: string;
  readonly requestHash: string;
  readonly authority: string;
  state: "CLAIMED" | "SUCCEEDED" | "FAILED";
  receipt?: unknown;
}

class FakePaidAdsCanaryRepository implements PaidAdsCanaryExecutionRepository {
  state: PaidAdsCanaryState = "APPROVED";
  readonly events: string[] = [];
  readonly operations = new Map<string, StoredOperation>();
  readonly known = {
    campaign_id: undefined as string | undefined,
    ad_set_id: undefined as string | undefined,
    ad_ids_by_creative_id: {} as Record<string, string>,
  };
  auditAvailable = true;
  killSwitch = false;
  activationChecks = 0;
  blockOnActivationCheck: number | null = null;
  failTransitionTo: PaidAdsCanaryState | null = null;
  failMonitoringWrite = false;
  monitoringDecision: PaidAdsCanaryMonitoringDecision = {
    stop_required: false,
    reason_codes: [],
  };
  spendAuthorityGranted = true;
  spendAuthorityId: string | undefined;
  spendPolicyVersion: string | undefined;
  approvalExpiresAt = "2026-09-03T11:30:00.000Z";
  heartbeatAt: Date | null = null;
  afterClaim: ((operationKey: string) => void) | null = null;
  private operationCount = 0;
  clock: () => Date = () => new Date(nowIso);

  constructor(readonly canary: PaidAdsCanaryPackage) {}

  async loadRun(requestedRunId: string): Promise<PaidAdsCanaryRunRecord> {
    expect(requestedRunId).toBe(runId);
    return {
      run_id: runId,
      approval_id: approvalId,
      approval_expires_at: this.approvalExpiresAt,
      spend_authority_id: this.spendAuthorityId,
      spend_policy_version: this.spendPolicyVersion,
      state: this.state,
      canary: this.canary,
      known_objects: this.known,
    };
  }

  async assertActivationReady(): Promise<void> {
    this.activationChecks += 1;
    this.events.push("control:activation-ready");
    if (this.killSwitch || this.blockOnActivationCheck === this.activationChecks) {
      throw new PaidAdsCanaryExecutionError(
        "CONTROL_BLOCKED",
        "A live governor blocked activation.",
      );
    }
  }

  async loadSpendContext() {
    return {
      policy: {
        provider_account_allowlist: [this.canary.provider_scope.ad_account_id],
        experiment_total_ceiling_minor: "10000",
        daily_ceiling_minor: "10000",
        campaign_ceiling_minor: "10000",
        business_daily_ceiling_minor: "10000",
        max_active_canary_campaigns: 1,
        max_campaign_duration_hours: 72,
      },
      usage: {
        experiment_spent_minor: "0",
        campaign_spent_minor: "0",
        business_spent_today_minor: "0",
        active_canary_campaigns: 0,
      },
      policy_version: "test-spend-policy.v1",
    };
  }

  async reserveSpendAuthority(input: {
    readonly expectedPackageHash: string;
    readonly expectedApprovalId: string;
    readonly expectedPolicyVersion: string;
  }) {
    if (!this.spendAuthorityGranted) {
      throw new PaidAdsCanaryExecutionError(
        "CONTROL_BLOCKED",
        "Persistent spend authority was denied.",
      );
    }
    this.spendAuthorityId = "61000000-0000-4000-8000-000000000001";
    this.spendPolicyVersion = input.expectedPolicyVersion;
    return {
      spend_authority_id: this.spendAuthorityId,
      policy_version: this.spendPolicyVersion,
      package_hash: input.expectedPackageHash,
      approval_id: input.expectedApprovalId,
    };
  }

  async claimOperation(input: {
    readonly kind: string;
    readonly operationKey: string;
    readonly requestHash: string;
    readonly requestMaterial: Readonly<Record<string, unknown>>;
    readonly authority: string;
    readonly expectedPackageHash: string;
    readonly expectedApprovalId: string;
    readonly spendAuthorityId: string | null;
    readonly checkedAt: string;
  }): Promise<PaidAdsCanaryOperationClaim> {
    if (!this.auditAvailable) throw new Error("Mandatory audit storage unavailable.");
    if (this.killSwitch && input.authority === "GOVERNED_MUTATION") {
      throw new PaidAdsCanaryExecutionError("CONTROL_BLOCKED", "Kill switch engaged.");
    }
    if (
      input.authority === "GOVERNED_MUTATION" &&
      (!input.spendAuthorityId || input.spendAuthorityId !== this.spendAuthorityId)
    ) {
      throw new PaidAdsCanaryExecutionError(
        "CONTROL_BLOCKED",
        "Persistent spend authority was denied.",
      );
    }
    if (
      input.authority !== "EMERGENCY_STOP" &&
      Date.parse(input.checkedAt) >= Date.parse(this.approvalExpiresAt)
    ) {
      throw new PaidAdsCanaryExecutionError("CONTROL_BLOCKED", "Approval expired.");
    }
    this.events.push(`intent:${input.operationKey}`);
    const existing = this.operations.get(input.operationKey);
    if (existing) {
      if (existing.requestHash !== input.requestHash) throw new Error("Idempotency conflict.");
      if (existing.state === "SUCCEEDED") {
        return {
          disposition: "REPLAY",
          operation_id: existing.operationId,
          receipt: existing.receipt,
        };
      }
      throw new PaidAdsCanaryExecutionError(
        "PROVIDER_OUTCOME_UNKNOWN",
        "An unfinished provider intent requires reconciliation.",
      );
    }
    this.operationCount += 1;
    const operationId = `70000000-0000-4000-8000-${String(this.operationCount).padStart(12, "0")}`;
    this.operations.set(input.operationKey, {
      operationId,
      kind: input.kind,
      operationKey: input.operationKey,
      requestHash: input.requestHash,
      authority: input.authority,
      state: "CLAIMED",
    });
    this.afterClaim?.(input.operationKey);
    return {
      disposition: "EXECUTE",
      operation_id: operationId,
      lease_token: "71000000-0000-4000-8000-000000000001",
    };
  }

  async assertOperationExecutionAuthorized(input: {
    readonly operationId: string;
    readonly requestHash: string;
    readonly operationKind: string;
    readonly operationKey: string;
    readonly authority: string;
    readonly checkedAt: string;
  }): Promise<void> {
    const operation = [...this.operations.values()].find(
      (candidate) => candidate.operationId === input.operationId,
    );
    if (
      !operation ||
      operation.state !== "CLAIMED" ||
      operation.kind !== input.operationKind ||
      operation.operationKey !== input.operationKey ||
      operation.requestHash !== input.requestHash ||
      operation.authority !== input.authority ||
      (this.killSwitch && input.authority !== "EMERGENCY_STOP") ||
      (input.authority !== "EMERGENCY_STOP" &&
        Date.parse(input.checkedAt) >= Date.parse(this.approvalExpiresAt))
    ) {
      throw new PaidAdsCanaryExecutionError(
        "CONTROL_BLOCKED",
        "The claimed operation no longer has current execution authority.",
      );
    }
    this.events.push("control:operation-authority");
  }

  async completeOperation(input: {
    readonly operationId: string;
    readonly requestHash: string;
    readonly receipt: unknown;
  }): Promise<void> {
    const operation = [...this.operations.values()].find(
      (candidate) => candidate.operationId === input.operationId,
    )!;
    if (
      (this.killSwitch && operation.authority !== "EMERGENCY_STOP") ||
      (operation.authority !== "EMERGENCY_STOP" &&
        this.clock().getTime() >= Date.parse(this.approvalExpiresAt))
    ) {
      throw new PaidAdsCanaryExecutionError(
        "CONTROL_BLOCKED",
        "Execution authority changed before provider completion.",
      );
    }
    expect(operation.requestHash).toBe(input.requestHash);
    operation.state = "SUCCEEDED";
    operation.receipt = input.receipt;
    const mutation = metaCanaryMutationReceiptSchema.safeParse(input.receipt);
    if (!mutation.success) return;
    if (mutation.data.operation === "CREATE_PAUSED_CAMPAIGN") {
      this.known.campaign_id = mutation.data.provider_object_id;
    } else if (mutation.data.operation === "CREATE_PAUSED_AD_SET") {
      this.known.ad_set_id = mutation.data.provider_object_id;
    } else if (mutation.data.operation === "CREATE_PAUSED_AD") {
      const creativeId = operation.operationKey.split(":").at(-1)!;
      this.known.ad_ids_by_creative_id[creativeId] = mutation.data.provider_object_id;
    }
    this.events.push(`receipt:${operation.operationKey}`);
  }

  async failOperation(input: { readonly operationId: string }): Promise<void> {
    const operation = [...this.operations.values()].find(
      (candidate) => candidate.operationId === input.operationId,
    );
    if (operation) operation.state = "FAILED";
  }

  async transitionRun(input: {
    readonly expectedFromState: PaidAdsCanaryState;
    readonly toState: PaidAdsCanaryState;
  }): Promise<void> {
    expect(this.state).toBe(input.expectedFromState);
    if (this.failTransitionTo === input.toState) {
      this.failTransitionTo = null;
      throw new Error("Synthetic transition outage.");
    }
    assertPaidAdsCanaryTransition(this.state, input.toState);
    this.state = input.toState;
    if (input.toState === "RUNNING" && this.heartbeatAt === null) {
      this.heartbeatAt = this.clock();
    }
    this.events.push(`state:${input.toState}`);
  }

  async requestStop(): Promise<void> {
    if (["STOP_REQUESTED", "STOP_UNVERIFIED", "STOPPED_VERIFIED"].includes(this.state)) return;
    assertPaidAdsCanaryTransition(this.state, "STOP_REQUESTED");
    this.state = "STOP_REQUESTED";
    this.events.push("state:STOP_REQUESTED");
  }

  async markStopUnverified(): Promise<void> {
    if (this.state !== "STOP_UNVERIFIED") {
      if (this.state !== "STOP_REQUESTED") this.state = "STOP_REQUESTED";
      this.state = "STOP_UNVERIFIED";
    }
    this.events.push("state:STOP_UNVERIFIED");
  }

  async confirmStopped(): Promise<void> {
    assertPaidAdsCanaryTransition(this.state, "STOPPED_VERIFIED");
    this.state = "STOPPED_VERIFIED";
    this.events.push("state:STOPPED_VERIFIED");
  }

  async markReconciliationRequired(): Promise<void> {
    if (this.state !== "RECONCILIATION_REQUIRED") {
      assertPaidAdsCanaryTransition(this.state, "RECONCILIATION_REQUIRED");
      this.state = "RECONCILIATION_REQUIRED";
    }
    this.events.push("state:RECONCILIATION_REQUIRED");
  }

  async recordMonitoringSnapshot(): Promise<PaidAdsCanaryMonitoringDecision> {
    if (this.failMonitoringWrite) throw new Error("Synthetic durable monitoring outage");
    this.heartbeatAt = this.clock();
    return this.killSwitch
      ? { stop_required: true, reason_codes: ["KILL_SWITCH_ENGAGED"] }
      : this.monitoringDecision;
  }

  async evaluateHeartbeat(): Promise<PaidAdsCanaryMonitoringDecision> {
    if (
      this.state === "RUNNING" &&
      (this.heartbeatAt === null ||
        this.clock().getTime() - this.heartbeatAt.getTime() >= 10 * 60 * 1_000)
    ) {
      await this.requestStop();
      return { stop_required: true, reason_codes: ["MONITOR_HEARTBEAT_STALE"] };
    }
    if (
      ["STOP_REQUESTED", "STOP_UNVERIFIED"].includes(this.state) &&
      this.events.includes("state:STOP_REQUESTED")
    ) {
      return { stop_required: true, reason_codes: ["MONITOR_HEARTBEAT_STALE"] };
    }
    return { stop_required: false, reason_codes: [] };
  }
}

function harness(creativeCount = 2) {
  const canary = createPaidAdsCanaryPackage(paidAdsCanaryFixture(creativeCount));
  const repository = new FakePaidAdsCanaryRepository(canary);
  const provider = new FakeMetaCanaryPort(repository.events);
  let requestId = 0;
  let currentNow = new Date(nowIso);
  const executor = createPaidAdsCanaryExecutor({
    repository,
    provider,
    now: () => new Date(currentNow),
    requestIdFactory: () => `80000000-0000-4000-8000-${String(++requestId).padStart(12, "0")}`,
  });
  repository.clock = () => new Date(currentNow);
  return {
    canary,
    repository,
    provider,
    executor,
    setNow: (value: string) => {
      currentNow = new Date(value);
    },
  };
}

function healthyMeasurement(canary: PaidAdsCanaryPackage) {
  return createCanaryMeasurementHealth({
    schema_version: "paid-ads-canary-measurement-health.v0.1",
    tenant_id: canary.tenant_id,
    business_id: canary.business_id,
    canary_id: canary.canary_id,
    run_id: runId,
    measurement_snapshot_id: canary.evidence_pins.measurement_snapshot_id,
    measurement_snapshot_hash: canary.evidence_pins.measurement_snapshot_hash,
    quality_assessment_ids: canary.evidence_pins.quality_assessment_ids,
    observed_at: nowIso,
    measurement_healthy: true,
    tracking_definition_unchanged: true,
    guardrail_healthy: true,
    evidence_source: "FIRST_PARTY_MEASUREMENT",
    simulated: false,
    attribution_is_incrementality: false,
  });
}

describe("paid ads canary executor", () => {
  it("does not contact Meta before the human-approved schedule begins", async () => {
    const { executor, provider, setNow } = harness();
    setNow("2026-09-03T09:45:00.000Z");

    await expect(executor.provisionAndActivate(runId)).rejects.toMatchObject({
      code: "CONTROL_BLOCKED",
    });
    expect(provider.calls).toEqual([]);
  });

  it("rehearses the complete approved consequential path with zero provider money", async () => {
    const { canary, executor, provider, repository } = harness(3);

    expect(repository.state).toBe("APPROVED");
    expect(canary.evidence_pins.diagnosis_hash).toMatch(/^[a-f0-9]{64}$/u);
    expect(canary.evidence_pins.planner_proposal_hash).toMatch(/^[a-f0-9]{64}$/u);
    expect(canary.evidence_pins.ledger_definition_hash).toMatch(/^[a-f0-9]{64}$/u);

    const running = await executor.provisionAndActivate(runId);
    expect(running.state).toBe("RUNNING");
    expect(running.spend_authority_id).toBeDefined();

    const healthy = await executor.monitor(
      runId,
      healthyMeasurement(canary),
      "90000000-0000-4000-8000-000000000100",
    );
    expect(healthy.state).toBe("RUNNING");

    provider.spendMinor = canary.budget.hard_stop_minor;
    const stopped = await executor.monitor(
      runId,
      healthyMeasurement(canary),
      "90000000-0000-4000-8000-000000000101",
    );

    expect(stopped.state).toBe("STOPPED_VERIFIED");
    expect(provider.calls.filter((call) => call.startsWith("createPausedAd:"))).toHaveLength(3);
    expect(provider.calls.at(-2)).toBe("pauseCampaign");
    expect(provider.calls.at(-1)).toBe("readStatusAndSpend");
    expect(repository.events).toContain("state:RUNNING");
    expect(repository.events).toContain("state:STOPPED_VERIFIED");
    for (const providerCall of provider.calls) {
      const providerIndex = repository.events.indexOf(`provider:${providerCall}`);
      expect(
        repository.events.slice(0, providerIndex).some((event) => event.startsWith("intent:")),
      ).toBe(true);
    }
    expect(
      [...repository.operations.values()].every(
        (operation) => operation.state === "SUCCEEDED" && operation.receipt !== undefined,
      ),
    ).toBe(true);
  });

  it("delegates a fresh Measurement descendant to database validation", async () => {
    const { canary, executor, provider } = harness();
    await executor.provisionAndActivate(runId);
    const pinned = healthyMeasurement(canary);
    const { assessment_hash: assessmentHash, ...healthBody } = pinned;
    expect(assessmentHash).toMatch(/^[a-f0-9]{64}$/u);
    const unpinned = createCanaryMeasurementHealth({
      ...healthBody,
      measurement_snapshot_id: "00000000-0000-4000-8000-000000000099",
    });
    const callsBeforeMonitor = provider.calls.length;

    const monitored = await executor.monitor(
      runId,
      unpinned,
      "90000000-0000-4000-8000-000000000102",
    );

    expect(monitored.state).toBe("RUNNING");
    expect(provider.calls.slice(callsBeforeMonitor)).toEqual([
      "readExactCanaryTree",
      "readStatusAndSpend",
    ]);
  });

  it("continues with a fresh descendant after the launch Measurement pin expires", async () => {
    const { canary, executor, provider, repository, setNow } = harness();
    await executor.provisionAndActivate(runId);
    const callsBeforeMonitor = provider.calls.length;
    repository.approvalExpiresAt = "2026-09-03T12:30:00.000Z";
    setNow(canary.evidence_pins.measurement_fresh_until);
    const pinned = healthyMeasurement(canary);
    const { assessment_hash: assessmentHash, ...healthBody } = pinned;
    expect(assessmentHash).toMatch(/^[a-f0-9]{64}$/u);
    const refreshed = createCanaryMeasurementHealth({
      ...healthBody,
      measurement_snapshot_id: "00000000-0000-4000-8000-000000000098",
      measurement_snapshot_hash: "e".repeat(64),
      observed_at: canary.evidence_pins.measurement_fresh_until,
    });

    const monitored = await executor.monitor(
      runId,
      refreshed,
      "90000000-0000-4000-8000-000000000103",
    );

    expect(monitored.state).toBe("RUNNING");
    expect(provider.calls.slice(callsBeforeMonitor)).toEqual([
      "readExactCanaryTree",
      "readStatusAndSpend",
    ]);
  });

  it("requests a stop when the monitor heartbeat is absent for more than ten minutes", async () => {
    const { executor, provider, repository, setNow } = harness();
    await executor.provisionAndActivate(runId);
    const callsBeforeWatchdog = provider.calls.length;
    setNow("2026-09-03T10:11:00.000Z");

    const stopped = await executor.enforceHeartbeat(runId, "90000000-0000-4000-8000-000000000104");

    expect(stopped.state).toBe("STOPPED_VERIFIED");
    expect(repository.state).toBe("STOPPED_VERIFIED");
    expect(provider.calls.slice(callsBeforeWatchdog)).toEqual([
      "pauseCampaign",
      "readStatusAndSpend",
    ]);
  });

  it.each([2, 3])(
    "creates %i paused ads and activates the campaign last",
    async (creativeCount) => {
      const { executor, provider, repository } = harness(creativeCount);

      const result = await executor.provisionAndActivate(runId);

      expect(result.state).toBe("RUNNING");
      expect(provider.calls.filter((call) => call.startsWith("createPausedAd:"))).toHaveLength(
        creativeCount,
      );
      expect(provider.calls.indexOf("activateCampaign")).toBeGreaterThan(
        provider.calls.lastIndexOf("activateAdSet"),
      );
      for (const providerCall of provider.calls) {
        const providerIndex = repository.events.indexOf(`provider:${providerCall}`);
        expect(
          repository.events.slice(0, providerIndex).some((event) => event.startsWith("intent:")),
        ).toBe(true);
      }
    },
  );

  it("accepts only Meta's parent-paused effective states during paused provisioning", async () => {
    const { executor, provider, repository } = harness();
    provider.reportParentPausedStatuses = true;

    const result = await executor.provisionAndActivate(runId);

    expect(result.state).toBe("RUNNING");
    expect(repository.state).toBe("RUNNING");
  });

  it("does not contact Meta when mandatory durable audit storage is unavailable", async () => {
    const { executor, provider, repository } = harness();
    repository.auditAvailable = false;

    await expect(executor.provisionAndActivate(runId)).rejects.toThrow(
      "Mandatory audit storage unavailable",
    );
    expect(provider.calls).toEqual([]);
  });

  it("does not mutate Meta without a persistent spend-authority reservation", async () => {
    const { executor, provider, repository } = harness();
    repository.spendAuthorityGranted = false;

    await expect(executor.provisionAndActivate(runId)).rejects.toMatchObject({
      code: "CONTROL_BLOCKED",
    });
    expect(provider.calls.filter((call) => call.startsWith("create"))).toEqual([]);
  });

  it("rechecks approval expiry immediately before provider mutations", async () => {
    const { executor, provider, repository, setNow } = harness();
    provider.afterCall = (name) => {
      if (name === "validateAdSet") setNow("2026-09-03T12:00:00.000Z");
    };

    await expect(executor.provisionAndActivate(runId)).rejects.toMatchObject({
      code: "PROVIDER_OUTCOME_UNKNOWN",
    });
    expect(provider.calls).not.toContain("createPausedAdSet");
    expect(repository.operations.get("validate-ad-set")?.state).not.toBe("SUCCEEDED");
  });

  it("does not call Meta when a kill switch trips after an operation claim", async () => {
    const { executor, provider, repository } = harness();
    repository.afterClaim = (operationKey) => {
      if (operationKey === "create-paused-campaign") repository.killSwitch = true;
    };

    await expect(executor.provisionAndActivate(runId)).rejects.toMatchObject({
      code: "CONTROL_BLOCKED",
    });
    expect(provider.calls).not.toContain("createPausedCampaign");
  });

  it("never retries an uncertain campaign creation", async () => {
    const { executor, provider, repository } = harness();
    provider.failAt = "createPausedCampaign";

    await expect(executor.provisionAndActivate(runId)).rejects.toMatchObject({
      code: "PROVIDER_OUTCOME_UNKNOWN",
    });
    expect(repository.state).toBe("RECONCILIATION_REQUIRED");
    await expect(executor.provisionAndActivate(runId)).rejects.toMatchObject({
      code: "CONTROL_BLOCKED",
    });
    expect(provider.calls.filter((call) => call === "createPausedCampaign")).toHaveLength(1);
  });

  it("pauses the exact campaign if a kill switch trips before final activation", async () => {
    const { executor, provider, repository } = harness();
    repository.blockOnActivationCheck = 2;

    await expect(executor.provisionAndActivate(runId)).rejects.toMatchObject({
      code: "CONTROL_BLOCKED",
    });
    expect(repository.state).toBe("STOPPED_VERIFIED");
    expect(provider.calls).toContain("pauseCampaign");
    expect(provider.calls).not.toContain("activateCampaign");
  });

  it("never launches while any approved ad is still pending provider review", async () => {
    const { executor, provider, repository } = harness();
    provider.activatedAdEffectiveStatus = "PENDING_REVIEW";

    await expect(executor.provisionAndActivate(runId)).rejects.toMatchObject({
      code: "PROVIDER_RECEIPT_INVALID",
    });

    expect(provider.calls).not.toContain("activateCampaign");
    expect(provider.calls).toContain("pauseCampaign");
    expect(repository.state).toBe("STOPPED_VERIFIED");
  });

  it("lets an emergency pause bypass the kill switch after the spend stop", async () => {
    const { executor, provider, repository } = harness();
    await executor.provisionAndActivate(runId);
    repository.killSwitch = true;

    const result = await executor.stop(
      runId,
      ["SPEND_CEILING_REACHED"],
      "90000000-0000-4000-8000-000000000001",
    );

    expect(result.state).toBe("STOPPED_VERIFIED");
    expect(provider.calls.at(-2)).toBe("pauseCampaign");
    expect(provider.calls.at(-1)).toBe("readStatusAndSpend");
  });

  it("keeps STOP_UNVERIFIED when Meta does not confirm the pause", async () => {
    const { executor, provider, repository } = harness();
    await executor.provisionAndActivate(runId);
    provider.pauseReadbackRemainsActive = true;

    await expect(
      executor.stop(runId, ["MANUAL_KILL_SWITCH"], "90000000-0000-4000-8000-000000000002"),
    ).rejects.toMatchObject({ code: "PROVIDER_RECEIPT_INVALID" });
    expect(repository.state).toBe("STOP_UNVERIFIED");
  });

  it("requests an exact pause when provider monitoring fails", async () => {
    const { canary, executor, provider, repository } = harness();
    await executor.provisionAndActivate(runId);
    provider.failAt = "readStatusAndSpend";

    await expect(
      executor.monitor(runId, healthyMeasurement(canary), "90000000-0000-4000-8000-000000000003"),
    ).rejects.toMatchObject({ code: "TIMEOUT" });

    expect(provider.calls).toContain("pauseCampaign");
    expect(repository.state).toBe("STOP_UNVERIFIED");
  });

  it("pauses when durable monitoring storage is unavailable", async () => {
    const { canary, executor, provider, repository } = harness();
    await executor.provisionAndActivate(runId);
    repository.failMonitoringWrite = true;

    await expect(
      executor.monitor(runId, healthyMeasurement(canary), "90000000-0000-4000-8000-000000000004"),
    ).rejects.toThrow("Synthetic durable monitoring outage");

    expect(provider.calls).toContain("pauseCampaign");
    expect(repository.state).toBe("STOPPED_VERIFIED");
  });

  it("pauses when any approved child ad drifts from the active tree", async () => {
    const { canary, executor, provider, repository } = harness();
    await executor.provisionAndActivate(runId);
    provider.treeAdEffectiveStatusOverride = "DISAPPROVED";

    await expect(
      executor.monitor(runId, healthyMeasurement(canary), "90000000-0000-4000-8000-000000000005"),
    ).rejects.toMatchObject({ code: "PROVIDER_RECEIPT_INVALID" });

    expect(provider.calls).toContain("pauseCampaign");
    expect(repository.state).toBe("STOPPED_VERIFIED");
  });

  it("replays completed preflight receipts after a database transition outage", async () => {
    const { executor, provider, repository } = harness();
    repository.failTransitionTo = "PREFLIGHTED";

    await expect(executor.provisionAndActivate(runId)).rejects.toThrow(
      "Synthetic transition outage",
    );
    await executor.provisionAndActivate(runId);

    expect(provider.calls.filter((call) => call === "preflightExactScope")).toHaveLength(3);
    expect(provider.calls.filter((call) => call === "validateAdSet")).toHaveLength(1);
    expect(repository.state).toBe("RUNNING");
  });
});
