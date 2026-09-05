import { randomUUID } from "node:crypto";

import { z } from "zod";

import { sha256PostgresJsonb } from "@/lib/decision-context/v0/canonical";

import {
  type PaidAdsCanaryOperationKind,
  type PaidAdsCanaryPackage,
  type PaidAdsCanaryState,
  verifyPaidAdsCanaryPackage,
} from "./contracts";
import {
  MetaCanaryProviderError,
  metaCanaryMutationReceiptSchema,
  metaCanaryPreflightReceiptSchema,
  metaCanarySpendReceiptSchema,
  metaCanaryActionTreeReceiptSchema,
  metaCanaryValidationReceiptSchema,
  verifyMetaCanaryProviderReceipt,
  paidAdsCanaryOperationKeyIsCanonical,
  paidAdsCanaryOperationRequestHash,
  type MetaCanaryActionAuthorization,
  type MetaCanaryActionPort,
  type MetaCanaryKnownObjects,
  type MetaCanaryMutationReceipt,
  type MetaCanaryPreflightReceipt,
  type MetaCanaryProviderReceipt,
  type MetaCanarySpendReceipt,
  type MetaCanaryActionTreeReceipt,
  type MetaCanaryValidationReceipt,
} from "./action-port";
import { assertSpendAuthority, type SpendGovernorPolicy, type SpendUsage } from "./spend-governor";
import {
  canaryMeasurementHealthSchema,
  verifyCanaryMeasurementHealth,
  type CanaryMeasurementHealth,
} from "./monitoring";
import {
  metaCanaryAdImmutableHash,
  metaCanaryAdSetImmutableHash,
  metaCanaryCampaignImmutableHash,
} from "./meta-action-payloads";

const uuidSchema = z.uuid();
const metaIdSchema = z.string().regex(/^\d{1,32}$/u);

export type PaidAdsCanaryOperationAuthority = "READ_ONLY" | "GOVERNED_MUTATION" | "EMERGENCY_STOP";

export interface PaidAdsCanaryRunRecord {
  readonly run_id: string;
  readonly approval_id: string;
  readonly approval_expires_at: string;
  readonly spend_authority_id?: string;
  readonly spend_policy_version?: string;
  readonly state: PaidAdsCanaryState;
  readonly canary: PaidAdsCanaryPackage;
  readonly known_objects: {
    readonly campaign_id?: string;
    readonly ad_set_id?: string;
    readonly ad_ids_by_creative_id: Readonly<Record<string, string>>;
  };
}

export interface PaidAdsCanaryOperationClaim {
  readonly disposition: "EXECUTE" | "REPLAY";
  readonly operation_id: string;
  readonly lease_token?: string;
  readonly receipt?: unknown;
}

export interface PaidAdsCanaryMonitoringDecision {
  readonly stop_required: boolean;
  readonly reason_codes: readonly string[];
}

export interface PaidAdsCanarySpendContext {
  readonly policy: SpendGovernorPolicy;
  readonly usage: SpendUsage;
  readonly policy_version: string;
}

export interface PaidAdsCanarySpendReservation {
  readonly spend_authority_id: string;
  readonly policy_version: string;
  readonly package_hash: string;
  readonly approval_id: string;
}

/**
 * Every mutating method below must append the durable audit event in the same
 * database transaction. There is deliberately no optional/best-effort logger.
 */
export interface PaidAdsCanaryExecutionRepository {
  loadRun(runId: string): Promise<PaidAdsCanaryRunRecord>;
  loadSpendContext(input: {
    readonly runId: string;
    readonly expectedPackageHash: string;
    readonly expectedApprovalId: string;
  }): Promise<PaidAdsCanarySpendContext>;
  reserveSpendAuthority(input: {
    readonly runId: string;
    readonly expectedPackageHash: string;
    readonly expectedApprovalId: string;
    readonly expectedAccountId: string;
    readonly expectedPolicyVersion: string;
    readonly checkedAt: string;
  }): Promise<PaidAdsCanarySpendReservation>;
  assertActivationReady(input: {
    readonly runId: string;
    readonly expectedPackageHash: string;
    readonly expectedApprovalId: string;
  }): Promise<void>;
  claimOperation(input: {
    readonly runId: string;
    readonly kind: PaidAdsCanaryOperationKind;
    readonly operationKey: string;
    readonly requestHash: string;
    readonly requestMaterial: Readonly<Record<string, unknown>>;
    readonly authority: PaidAdsCanaryOperationAuthority;
    readonly expectedPackageHash: string;
    readonly expectedApprovalId: string;
    readonly expectedAccountBindingHash: string;
    readonly spendAuthorityId: string | null;
    readonly spendPolicyVersion: string | null;
    readonly checkedAt: string;
  }): Promise<PaidAdsCanaryOperationClaim>;
  assertOperationExecutionAuthorized(input: {
    readonly runId: string;
    readonly operationId: string;
    readonly leaseToken: string;
    readonly requestHash: string;
    readonly operationKind: PaidAdsCanaryOperationKind;
    readonly operationKey: string;
    readonly expectedPackageHash: string;
    readonly expectedApprovalId: string;
    readonly expectedAccountBindingHash: string;
    readonly authority: PaidAdsCanaryOperationAuthority;
    readonly spendAuthorityId: string | null;
    readonly spendPolicyVersion: string | null;
    readonly checkedAt: string;
  }): Promise<void>;
  completeOperation(input: {
    readonly runId: string;
    readonly operationId: string;
    readonly leaseToken: string;
    readonly requestHash: string;
    readonly receipt: MetaCanaryProviderReceipt;
  }): Promise<void>;
  failOperation(input: {
    readonly runId: string;
    readonly operationId: string;
    readonly leaseToken: string;
    readonly requestHash: string;
    readonly errorCode: string;
    readonly outcome: "DEFINITELY_NOT_APPLIED" | "UNKNOWN";
  }): Promise<void>;
  transitionRun(input: {
    readonly runId: string;
    readonly expectedFromState: PaidAdsCanaryState;
    readonly toState: PaidAdsCanaryState;
    readonly reasonCode: string;
    readonly evidenceHash: string;
  }): Promise<void>;
  requestStop(input: {
    readonly runId: string;
    readonly reasonCodes: readonly string[];
    readonly requestId: string;
  }): Promise<void>;
  markStopUnverified(input: {
    readonly runId: string;
    readonly reasonCode: string;
    readonly evidenceHash: string;
  }): Promise<void>;
  confirmStopped(input: {
    readonly runId: string;
    readonly campaignId: string;
    readonly pauseReceiptHash: string;
    readonly verificationReceiptHash: string;
  }): Promise<void>;
  markReconciliationRequired(input: {
    readonly runId: string;
    readonly operationId: string;
    readonly reasonCode: string;
  }): Promise<void>;
  recordMonitoringSnapshot(input: {
    readonly runId: string;
    readonly monitorId: string;
    readonly receipt: MetaCanarySpendReceipt;
    readonly measurementHealth: CanaryMeasurementHealth;
  }): Promise<PaidAdsCanaryMonitoringDecision>;
  evaluateHeartbeat(input: {
    readonly runId: string;
    readonly checkId: string;
  }): Promise<PaidAdsCanaryMonitoringDecision>;
}

export class PaidAdsCanaryExecutionError extends Error {
  readonly code:
    | "RUN_INVALID"
    | "CONTROL_BLOCKED"
    | "PROVIDER_RECEIPT_INVALID"
    | "PROVIDER_OUTCOME_UNKNOWN"
    | "STOP_UNVERIFIED";

  constructor(code: PaidAdsCanaryExecutionError["code"], message: string) {
    super(message);
    this.name = "PaidAdsCanaryExecutionError";
    this.code = code;
  }
}

interface PaidAdsCanaryExecutorDependencies {
  readonly repository: PaidAdsCanaryExecutionRepository;
  readonly provider: MetaCanaryActionPort;
  readonly now?: () => Date;
  readonly requestIdFactory?: () => string;
}

interface StepInput<Receipt extends MetaCanaryProviderReceipt> {
  readonly run: PaidAdsCanaryRunRecord;
  readonly kind: PaidAdsCanaryOperationKind;
  readonly operationKey: string;
  readonly authority: PaidAdsCanaryOperationAuthority;
  readonly requestMaterial: Readonly<Record<string, unknown>>;
  readonly parseReceipt: (value: unknown) => Receipt;
  readonly execute: (authorization: MetaCanaryActionAuthorization) => Promise<Receipt>;
}

function requireReceiptIntegrity<Receipt extends MetaCanaryProviderReceipt>(
  receipt: Receipt,
): Receipt {
  if (!verifyMetaCanaryProviderReceipt(receipt)) {
    throw new PaidAdsCanaryExecutionError(
      "PROVIDER_RECEIPT_INVALID",
      "The provider receipt hash does not match its canonical body.",
    );
  }
  return receipt;
}

function requireReceiptAuthority<Receipt extends MetaCanaryProviderReceipt>(input: {
  readonly run: PaidAdsCanaryRunRecord;
  readonly operationId: string;
  readonly requestHash: string;
  readonly authority: PaidAdsCanaryOperationAuthority;
  readonly receipt: Receipt;
}): Receipt {
  const canary = input.run.canary;
  const receipt = input.receipt;
  const expectedSpendAuthorityId =
    input.authority === "GOVERNED_MUTATION" ? (input.run.spend_authority_id ?? null) : null;
  const expectedSpendPolicyVersion =
    input.authority === "GOVERNED_MUTATION" ? (input.run.spend_policy_version ?? null) : null;
  if (
    receipt.tenant_id !== canary.tenant_id ||
    receipt.business_id !== canary.business_id ||
    receipt.connection_id !== canary.provider_scope.connection_id ||
    receipt.meta_business_id !== canary.provider_scope.meta_business_id ||
    receipt.ad_account_id !== canary.provider_scope.ad_account_id ||
    receipt.canary_id !== canary.canary_id ||
    receipt.ledger_experiment_id !== canary.ledger_experiment_id ||
    receipt.diagnosis_hash !== canary.evidence_pins.diagnosis_hash ||
    receipt.planner_proposal_hash !== canary.evidence_pins.planner_proposal_hash ||
    receipt.execution_policy_version !== canary.policy_version ||
    receipt.package_hash !== canary.package_hash ||
    receipt.account_binding_hash !== canary.provider_scope.account_binding_hash ||
    receipt.approval_id !== input.run.approval_id ||
    receipt.run_id !== input.run.run_id ||
    receipt.operation_id !== input.operationId ||
    receipt.request_hash !== input.requestHash ||
    receipt.authority !== input.authority ||
    receipt.spend_authority_id !== expectedSpendAuthorityId ||
    receipt.spend_policy_version !== expectedSpendPolicyVersion
  ) {
    throw new PaidAdsCanaryExecutionError(
      "PROVIDER_RECEIPT_INVALID",
      "The provider receipt is not bound to the exact approved canary operation.",
    );
  }
  return receipt;
}

function assertExactPreflight(
  canary: PaidAdsCanaryPackage,
  receipt: MetaCanaryPreflightReceipt,
): void {
  const expectedCreatives = [...canary.creatives]
    .map((creative) => ({
      provider_creative_id: creative.provider_creative_id,
      provider_creative_hash: creative.provider_creative_hash,
      destination_url: creative.destination_url,
    }))
    .sort((left, right) => left.provider_creative_id.localeCompare(right.provider_creative_id));
  const observedCreatives = [...receipt.creative_projections].sort((left, right) =>
    left.provider_creative_id.localeCompare(right.provider_creative_id),
  );
  if (
    receipt.connection_id !== canary.provider_scope.connection_id ||
    receipt.meta_business_id !== canary.provider_scope.meta_business_id ||
    receipt.ad_account_id !== canary.provider_scope.ad_account_id ||
    receipt.account_currency !== canary.provider_scope.account_currency ||
    receipt.account_timezone !== canary.provider_scope.account_timezone ||
    receipt.credential_revision !== canary.provider_scope.credential_revision ||
    receipt.capability_evidence_hash !== canary.provider_scope.capability_evidence_hash ||
    sha256PostgresJsonb(observedCreatives) !== sha256PostgresJsonb(expectedCreatives)
  ) {
    throw new PaidAdsCanaryExecutionError(
      "PROVIDER_RECEIPT_INVALID",
      "Meta preflight evidence differs from the exact approved scope.",
    );
  }
}

function assertExactValidation(
  canary: PaidAdsCanaryPackage,
  campaignId: string,
  receipt: MetaCanaryValidationReceipt,
): void {
  if (
    receipt.ad_account_id !== canary.provider_scope.ad_account_id ||
    receipt.campaign_id !== campaignId ||
    receipt.lifetime_budget_minor !== canary.budget.total_cap_minor ||
    receipt.ends_at !== canary.schedule.ends_at
  ) {
    throw new PaidAdsCanaryExecutionError(
      "PROVIDER_RECEIPT_INVALID",
      "Meta validation did not cover the exact approved budget, account, and end time.",
    );
  }
}

function assertMutationReceipt(input: {
  readonly canary: PaidAdsCanaryPackage;
  readonly receipt: MetaCanaryMutationReceipt;
  readonly operation: MetaCanaryMutationReceipt["operation"];
  readonly objectType: MetaCanaryMutationReceipt["object_type"];
  readonly objectId?: string;
  readonly parentObjectId: string | null;
  readonly configuredStatus: "ACTIVE" | "PAUSED";
  readonly permittedEffectiveStatuses: readonly MetaCanaryMutationReceipt["effective_status"][];
  readonly immutableFieldsHash: string;
}): void {
  const receipt = input.receipt;
  if (
    receipt.operation !== input.operation ||
    receipt.object_type !== input.objectType ||
    (input.objectId !== undefined && receipt.provider_object_id !== input.objectId) ||
    receipt.parent_object_id !== input.parentObjectId ||
    receipt.configured_status !== input.configuredStatus ||
    !input.permittedEffectiveStatuses.includes(receipt.effective_status) ||
    receipt.canary_token !== input.canary.canary_token ||
    receipt.immutable_fields_hash !== input.immutableFieldsHash
  ) {
    throw new PaidAdsCanaryExecutionError(
      "PROVIDER_RECEIPT_INVALID",
      "A Meta mutation receipt differs from the exact expected object and state.",
    );
  }
}

function exactKnownObjects(run: PaidAdsCanaryRunRecord): MetaCanaryKnownObjects {
  const campaignId = metaIdSchema.parse(run.known_objects.campaign_id);
  const adSetId = metaIdSchema.parse(run.known_objects.ad_set_id);
  const expectedCreativeIds = run.canary.creatives.map((creative) => creative.provider_creative_id);
  const adIdsByCreativeId = Object.fromEntries(
    expectedCreativeIds.map((creativeId) => [
      creativeId,
      metaIdSchema.parse(run.known_objects.ad_ids_by_creative_id[creativeId]),
    ]),
  );
  if (Object.keys(run.known_objects.ad_ids_by_creative_id).length !== expectedCreativeIds.length) {
    throw new PaidAdsCanaryExecutionError(
      "RUN_INVALID",
      "The persisted Meta ad identifiers do not match the approved creative set.",
    );
  }
  return { campaignId, adSetId, adIdsByCreativeId };
}

function assertExactTree(
  canary: PaidAdsCanaryPackage,
  objects: MetaCanaryKnownObjects,
  receipt: MetaCanaryActionTreeReceipt,
  expectedStatus: "PAUSED" | "PARENT_PAUSED_ACTIVE" | "ACTIVE",
): void {
  const expectedAdIds = Object.values(objects.adIdsByCreativeId).sort();
  const observedAdIds = receipt.ads.map((ad) => ad.provider_object_id).sort();
  const pausedAdSetEffectiveStatuses = ["PAUSED", "CAMPAIGN_PAUSED"] as const;
  const pausedAdEffectiveStatuses = ["PAUSED", "CAMPAIGN_PAUSED", "ADSET_PAUSED"] as const;
  const exactPausedTree =
    receipt.campaign.configured_status === "PAUSED" &&
    receipt.campaign.effective_status === "PAUSED" &&
    receipt.ad_set.configured_status === "PAUSED" &&
    pausedAdSetEffectiveStatuses.includes(receipt.ad_set.effective_status as never) &&
    receipt.ads.every(
      (record) =>
        record.configured_status === "PAUSED" &&
        pausedAdEffectiveStatuses.includes(record.effective_status as never),
    );
  const exactLaunchReadyTree =
    receipt.campaign.configured_status === "PAUSED" &&
    receipt.campaign.effective_status === "PAUSED" &&
    receipt.ad_set.configured_status === "ACTIVE" &&
    pausedAdSetEffectiveStatuses.includes(receipt.ad_set.effective_status as never) &&
    receipt.ads.every(
      (record) =>
        record.configured_status === "ACTIVE" &&
        pausedAdEffectiveStatuses.includes(record.effective_status as never),
    );
  const exactActiveTree = [receipt.campaign, receipt.ad_set, ...receipt.ads].every(
    (record) => record.configured_status === "ACTIVE" && record.effective_status === "ACTIVE",
  );
  if (
    receipt.ad_account_id !== canary.provider_scope.ad_account_id ||
    receipt.campaign.provider_object_id !== objects.campaignId ||
    receipt.ad_set.provider_object_id !== objects.adSetId ||
    JSON.stringify(expectedAdIds) !== JSON.stringify(observedAdIds) ||
    (expectedStatus === "PAUSED" && !exactPausedTree) ||
    (expectedStatus === "PARENT_PAUSED_ACTIVE" && !exactLaunchReadyTree) ||
    (expectedStatus === "ACTIVE" && !exactActiveTree)
  ) {
    throw new PaidAdsCanaryExecutionError(
      "PROVIDER_RECEIPT_INVALID",
      "Meta readback does not match the exact approved campaign tree.",
    );
  }
}

export function createPaidAdsCanaryExecutor(dependencies: PaidAdsCanaryExecutorDependencies) {
  const requestIdFactory = dependencies.requestIdFactory ?? randomUUID;
  const now = dependencies.now ?? (() => new Date());

  async function ensureSpendAuthority(
    run: PaidAdsCanaryRunRecord,
  ): Promise<PaidAdsCanaryRunRecord> {
    const context = await dependencies.repository.loadSpendContext({
      runId: run.run_id,
      expectedPackageHash: run.canary.package_hash,
      expectedApprovalId: run.approval_id,
    });
    const applicationDecision = assertSpendAuthority({
      package: run.canary,
      policy: context.policy,
      usage: context.usage,
      policyVersion: context.policy_version,
    });
    const reservation = await dependencies.repository.reserveSpendAuthority({
      runId: run.run_id,
      expectedPackageHash: run.canary.package_hash,
      expectedApprovalId: run.approval_id,
      expectedAccountId: applicationDecision.account_id,
      expectedPolicyVersion: applicationDecision.policy_version,
      checkedAt: now().toISOString(),
    });
    if (
      reservation.package_hash !== run.canary.package_hash ||
      reservation.approval_id !== run.approval_id ||
      reservation.policy_version !== applicationDecision.policy_version ||
      (run.spend_authority_id !== undefined &&
        run.spend_authority_id !== reservation.spend_authority_id) ||
      (run.spend_policy_version !== undefined &&
        run.spend_policy_version !== reservation.policy_version)
    ) {
      throw new PaidAdsCanaryExecutionError(
        "CONTROL_BLOCKED",
        "The database spend reservation differs from the application decision.",
      );
    }
    uuidSchema.parse(reservation.spend_authority_id);
    const refreshed = await dependencies.repository.loadRun(run.run_id);
    if (
      refreshed.spend_authority_id !== reservation.spend_authority_id ||
      refreshed.spend_policy_version !== reservation.policy_version
    ) {
      throw new PaidAdsCanaryExecutionError(
        "CONTROL_BLOCKED",
        "The persistent spend reservation was not attached to the canary run.",
      );
    }
    return refreshed;
  }

  async function runProviderStep<Receipt extends MetaCanaryProviderReceipt>(
    input: StepInput<Receipt>,
  ): Promise<Receipt> {
    if (
      !paidAdsCanaryOperationKeyIsCanonical({
        canary: input.run.canary,
        kind: input.kind,
        operationKey: input.operationKey,
      })
    ) {
      throw new PaidAdsCanaryExecutionError(
        "CONTROL_BLOCKED",
        "The provider operation key is outside the paid-canary allowlist.",
      );
    }
    const checkedAt = now().toISOString();
    const currentRun = await dependencies.repository.loadRun(input.run.run_id);
    if (
      currentRun.canary.package_hash !== input.run.canary.package_hash ||
      currentRun.approval_id !== input.run.approval_id
    ) {
      throw new PaidAdsCanaryExecutionError(
        "CONTROL_BLOCKED",
        "The persisted approval or canary package changed before provider execution.",
      );
    }
    if (
      input.authority !== "EMERGENCY_STOP" &&
      Date.parse(currentRun.approval_expires_at) <= Date.parse(checkedAt)
    ) {
      throw new PaidAdsCanaryExecutionError(
        "CONTROL_BLOCKED",
        "The human approval expired before the provider operation.",
      );
    }
    if (
      input.authority === "GOVERNED_MUTATION" &&
      (!currentRun.spend_authority_id || !currentRun.spend_policy_version)
    ) {
      throw new PaidAdsCanaryExecutionError(
        "CONTROL_BLOCKED",
        "No persistent spend-authority reservation covers this provider mutation.",
      );
    }
    const requestHash = paidAdsCanaryOperationRequestHash({
      runId: input.run.run_id,
      packageHash: input.run.canary.package_hash,
      kind: input.kind,
      operationKey: input.operationKey,
      authority: input.authority,
      requestMaterial: input.requestMaterial,
    });
    const spendAuthorityId =
      input.authority === "GOVERNED_MUTATION" ? (currentRun.spend_authority_id ?? null) : null;
    const spendPolicyVersion =
      input.authority === "GOVERNED_MUTATION" ? (currentRun.spend_policy_version ?? null) : null;
    const claim = await dependencies.repository.claimOperation({
      runId: input.run.run_id,
      kind: input.kind,
      operationKey: input.operationKey,
      requestHash,
      requestMaterial: input.requestMaterial,
      authority: input.authority,
      expectedPackageHash: currentRun.canary.package_hash,
      expectedApprovalId: currentRun.approval_id,
      expectedAccountBindingHash: currentRun.canary.provider_scope.account_binding_hash,
      spendAuthorityId,
      spendPolicyVersion,
      checkedAt,
    });
    const operationId = uuidSchema.parse(claim.operation_id);
    const leaseToken =
      claim.disposition === "EXECUTE" && claim.lease_token
        ? uuidSchema.parse(claim.lease_token)
        : null;
    const authorization = Object.freeze({
      approvalId: input.run.approval_id,
      runId: input.run.run_id,
      operationId,
      leaseToken: leaseToken ?? "00000000-0000-0000-0000-000000000000",
      requestHash,
      operationKind: input.kind,
      operationKey: input.operationKey,
      requestMaterial: input.requestMaterial,
      authority: input.authority,
      spendAuthorityId,
      spendPolicyVersion,
    });
    if (claim.disposition === "REPLAY") {
      return requireReceiptAuthority({
        run: currentRun,
        operationId,
        requestHash,
        authority: input.authority,
        receipt: requireReceiptIntegrity(input.parseReceipt(claim.receipt)),
      });
    }
    if (!leaseToken) {
      throw new PaidAdsCanaryExecutionError(
        "CONTROL_BLOCKED",
        "The database did not grant a provider-operation lease.",
      );
    }

    let providerCallStarted = false;
    try {
      await dependencies.repository.assertOperationExecutionAuthorized({
        runId: input.run.run_id,
        operationId,
        leaseToken,
        requestHash,
        operationKind: input.kind,
        operationKey: input.operationKey,
        expectedPackageHash: currentRun.canary.package_hash,
        expectedApprovalId: currentRun.approval_id,
        expectedAccountBindingHash: currentRun.canary.provider_scope.account_binding_hash,
        authority: input.authority,
        spendAuthorityId,
        spendPolicyVersion,
        checkedAt: now().toISOString(),
      });
      providerCallStarted = true;
      const receipt = requireReceiptAuthority({
        run: currentRun,
        operationId,
        requestHash,
        authority: input.authority,
        receipt: requireReceiptIntegrity(input.parseReceipt(await input.execute(authorization))),
      });
      await dependencies.repository.completeOperation({
        runId: input.run.run_id,
        operationId,
        leaseToken,
        requestHash,
        receipt,
      });
      return receipt;
    } catch (error) {
      const providerError = error instanceof MetaCanaryProviderError ? error : null;
      const outcome =
        !providerCallStarted || input.authority === "READ_ONLY"
          ? "DEFINITELY_NOT_APPLIED"
          : (providerError?.outcome ?? "UNKNOWN");
      const errorCode =
        providerError?.code ??
        (error instanceof PaidAdsCanaryExecutionError
          ? error.code
          : "UNCLASSIFIED_PROVIDER_FAILURE");
      await dependencies.repository
        .failOperation({
          runId: input.run.run_id,
          operationId,
          leaseToken,
          requestHash,
          errorCode,
          outcome,
        })
        .catch(() => undefined);
      if (outcome === "UNKNOWN") {
        await dependencies.repository
          .markReconciliationRequired({
            runId: input.run.run_id,
            operationId,
            reasonCode: errorCode,
          })
          .catch(() => undefined);
        throw new PaidAdsCanaryExecutionError(
          "PROVIDER_OUTCOME_UNKNOWN",
          "The provider may have applied the action. Automatic retry is forbidden until reconciliation.",
        );
      }
      throw error;
    }
  }

  async function transition(
    run: PaidAdsCanaryRunRecord,
    toState: PaidAdsCanaryState,
    reasonCode: string,
    evidence: unknown,
  ): Promise<PaidAdsCanaryRunRecord> {
    await dependencies.repository.transitionRun({
      runId: run.run_id,
      expectedFromState: run.state,
      toState,
      reasonCode,
      evidenceHash: sha256PostgresJsonb(evidence),
    });
    return dependencies.repository.loadRun(run.run_id);
  }

  async function stop(
    runId: string,
    reasonCodes: readonly string[],
    requestId = requestIdFactory(),
  ) {
    let run = await dependencies.repository.loadRun(uuidSchema.parse(runId));
    await dependencies.repository.requestStop({
      runId: run.run_id,
      reasonCodes: [...new Set(reasonCodes)].sort(),
      requestId,
    });
    run = await dependencies.repository.loadRun(run.run_id);
    const campaignId = run.known_objects.campaign_id;
    if (!campaignId) {
      await dependencies.repository.markStopUnverified({
        runId: run.run_id,
        reasonCode: "PROVIDER_CAMPAIGN_ID_UNKNOWN",
        evidenceHash: sha256PostgresJsonb({ reasonCodes, requestId }),
      });
      throw new PaidAdsCanaryExecutionError(
        "STOP_UNVERIFIED",
        "No exact provider campaign ID is available to verify the emergency stop.",
      );
    }
    const immutableFieldsHash = metaCanaryCampaignImmutableHash(run.canary);
    try {
      const pauseReceipt = await runProviderStep({
        run,
        kind: "PAUSE_CAMPAIGN",
        operationKey: `pause-campaign:${requestId}`,
        authority: "EMERGENCY_STOP",
        requestMaterial: { campaign_id: campaignId, reason_codes: reasonCodes },
        parseReceipt: (value) => metaCanaryMutationReceiptSchema.parse(value),
        execute: (authorization) =>
          dependencies.provider.pauseCampaign(run.canary, campaignId, authorization),
      });
      assertMutationReceipt({
        canary: run.canary,
        receipt: pauseReceipt,
        operation: "PAUSE_CAMPAIGN",
        objectType: "CAMPAIGN",
        objectId: campaignId,
        parentObjectId: null,
        configuredStatus: "PAUSED",
        permittedEffectiveStatuses: ["PAUSED"],
        immutableFieldsHash,
      });
      const verification = await runProviderStep({
        run,
        kind: "VERIFY_CAMPAIGN_PAUSED",
        operationKey: `verify-pause:${requestId}`,
        authority: "EMERGENCY_STOP",
        requestMaterial: { campaign_id: campaignId },
        parseReceipt: (value) => metaCanarySpendReceiptSchema.parse(value),
        execute: (authorization) =>
          dependencies.provider.readStatusAndSpend(run.canary, campaignId, authorization),
      });
      if (
        verification.campaign_id !== campaignId ||
        verification.ad_account_id !== run.canary.provider_scope.ad_account_id ||
        verification.account_currency !== run.canary.provider_scope.account_currency ||
        verification.configured_status !== "PAUSED" ||
        verification.effective_status !== "PAUSED"
      ) {
        throw new PaidAdsCanaryExecutionError(
          "STOP_UNVERIFIED",
          "The provider did not confirm that the exact campaign is paused.",
        );
      }
      await dependencies.repository.confirmStopped({
        runId: run.run_id,
        campaignId,
        pauseReceiptHash: pauseReceipt.receipt_hash,
        verificationReceiptHash: verification.receipt_hash,
      });
      return dependencies.repository.loadRun(run.run_id);
    } catch (error) {
      await dependencies.repository
        .markStopUnverified({
          runId: run.run_id,
          reasonCode: error instanceof PaidAdsCanaryExecutionError ? error.code : "PAUSE_FAILED",
          evidenceHash: sha256PostgresJsonb({ campaignId, reasonCodes, requestId }),
        })
        .catch(() => undefined);
      if (error instanceof PaidAdsCanaryExecutionError) throw error;
      throw new PaidAdsCanaryExecutionError(
        "STOP_UNVERIFIED",
        "The emergency pause was not verified and still requires operator attention.",
      );
    }
  }

  return Object.freeze({
    async provisionAndActivate(runId: string): Promise<PaidAdsCanaryRunRecord> {
      const parsedRunId = uuidSchema.parse(runId);
      try {
        let run = await dependencies.repository.loadRun(parsedRunId);
        if (!verifyPaidAdsCanaryPackage(run.canary)) {
          throw new PaidAdsCanaryExecutionError(
            "RUN_INVALID",
            "The persisted canary package failed its canonical hash check.",
          );
        }
        uuidSchema.parse(run.approval_id);
        const checkedAt = now().getTime();
        if (Date.parse(run.approval_expires_at) <= checkedAt) {
          throw new PaidAdsCanaryExecutionError(
            "CONTROL_BLOCKED",
            "The human approval expired before provider execution.",
          );
        }
        if (Date.parse(run.canary.schedule.starts_at) > checkedAt) {
          throw new PaidAdsCanaryExecutionError(
            "CONTROL_BLOCKED",
            "The human-approved campaign schedule has not started.",
          );
        }

        if (run.state === "APPROVED") {
          run = await ensureSpendAuthority(run);
        } else if (
          ["PREFLIGHTED", "PROVISIONING_PAUSED", "READY_TO_ACTIVATE", "ACTIVATING"].includes(
            run.state,
          ) &&
          (!run.spend_authority_id || !run.spend_policy_version)
        ) {
          throw new PaidAdsCanaryExecutionError(
            "CONTROL_BLOCKED",
            "A resumable canary run is missing its persistent spend reservation.",
          );
        }

        if (run.state === "APPROVED") {
          await dependencies.repository.assertActivationReady({
            runId: run.run_id,
            expectedPackageHash: run.canary.package_hash,
            expectedApprovalId: run.approval_id,
          });
          const preflight = await runProviderStep({
            run,
            kind: "PREFLIGHT_EXACT_SCOPE",
            operationKey: "preflight-exact-scope",
            authority: "READ_ONLY",
            requestMaterial: { provider_scope: run.canary.provider_scope },
            parseReceipt: (value) => metaCanaryPreflightReceiptSchema.parse(value),
            execute: (authorization) =>
              dependencies.provider.preflightExactScope(run.canary, authorization),
          });
          assertExactPreflight(run.canary, preflight);
          run = await transition(run, "PREFLIGHTED", "META_PREFLIGHT_PASSED", {
            preflight: preflight.receipt_hash,
          });
        }

        if (run.state === "PREFLIGHTED") {
          run = await transition(run, "PROVISIONING_PAUSED", "PAUSED_PROVISIONING_STARTED", {
            package_hash: run.canary.package_hash,
          });
        }

        if (run.state === "PROVISIONING_PAUSED") {
          const provisioningPreflight = await runProviderStep({
            run,
            kind: "PREFLIGHT_EXACT_SCOPE",
            operationKey: "preflight-before-provisioning",
            authority: "READ_ONLY",
            requestMaterial: { provider_scope: run.canary.provider_scope },
            parseReceipt: (value) => metaCanaryPreflightReceiptSchema.parse(value),
            execute: (authorization) =>
              dependencies.provider.preflightExactScope(run.canary, authorization),
          });
          assertExactPreflight(run.canary, provisioningPreflight);
          const campaignHash = metaCanaryCampaignImmutableHash(run.canary);
          const campaignReceipt = await runProviderStep({
            run,
            kind: "CREATE_PAUSED_CAMPAIGN",
            operationKey: "create-paused-campaign",
            authority: "GOVERNED_MUTATION",
            requestMaterial: { immutable_fields_hash: campaignHash },
            parseReceipt: (value) => metaCanaryMutationReceiptSchema.parse(value),
            execute: (authorization) =>
              dependencies.provider.createPausedCampaign(run.canary, authorization),
          });
          assertMutationReceipt({
            canary: run.canary,
            receipt: campaignReceipt,
            operation: "CREATE_PAUSED_CAMPAIGN",
            objectType: "CAMPAIGN",
            parentObjectId: null,
            configuredStatus: "PAUSED",
            permittedEffectiveStatuses: ["PAUSED"],
            immutableFieldsHash: campaignHash,
          });
          const campaignId = campaignReceipt.provider_object_id;
          const validation = await runProviderStep({
            run,
            kind: "VALIDATE_AD_SET",
            operationKey: "validate-ad-set",
            // Meta validation is requested with `validate_only`, but it is still
            // transported as a POST. Treat an interrupted request as a
            // consequential unknown outcome and require the same persistent
            // spend authority as every other provider POST.
            authority: "GOVERNED_MUTATION",
            requestMaterial: {
              campaign_id: campaignId,
              budget: run.canary.budget,
              schedule: run.canary.schedule,
              ad_set: run.canary.ad_set,
            },
            parseReceipt: (value) => metaCanaryValidationReceiptSchema.parse(value),
            execute: (authorization) =>
              dependencies.provider.validateAdSet(run.canary, campaignId, authorization),
          });
          assertExactValidation(run.canary, campaignId, validation);
          const adSetHash = metaCanaryAdSetImmutableHash(run.canary, campaignId);
          const adSetReceipt = await runProviderStep({
            run,
            kind: "CREATE_PAUSED_AD_SET",
            operationKey: "create-paused-ad-set",
            authority: "GOVERNED_MUTATION",
            requestMaterial: { campaign_id: campaignId, immutable_fields_hash: adSetHash },
            parseReceipt: (value) => metaCanaryMutationReceiptSchema.parse(value),
            execute: (authorization) =>
              dependencies.provider.createPausedAdSet(run.canary, campaignId, authorization),
          });
          assertMutationReceipt({
            canary: run.canary,
            receipt: adSetReceipt,
            operation: "CREATE_PAUSED_AD_SET",
            objectType: "AD_SET",
            parentObjectId: campaignId,
            configuredStatus: "PAUSED",
            permittedEffectiveStatuses: ["PAUSED", "CAMPAIGN_PAUSED"],
            immutableFieldsHash: adSetHash,
          });
          const adSetId = adSetReceipt.provider_object_id;
          const adIdsByCreativeId: Record<string, string> = {};
          for (const creative of run.canary.creatives) {
            const immutableFieldsHash = metaCanaryAdImmutableHash(run.canary, adSetId, creative);
            const adReceipt = await runProviderStep({
              run,
              kind: "CREATE_PAUSED_AD",
              operationKey: `create-paused-ad:${creative.provider_creative_id}`,
              authority: "GOVERNED_MUTATION",
              requestMaterial: {
                campaign_id: campaignId,
                ad_set_id: adSetId,
                provider_creative_id: creative.provider_creative_id,
                immutable_fields_hash: immutableFieldsHash,
              },
              parseReceipt: (value) => metaCanaryMutationReceiptSchema.parse(value),
              execute: (authorization) =>
                dependencies.provider.createPausedAd(
                  run.canary,
                  campaignId,
                  adSetId,
                  creative,
                  authorization,
                ),
            });
            assertMutationReceipt({
              canary: run.canary,
              receipt: adReceipt,
              operation: "CREATE_PAUSED_AD",
              objectType: "AD",
              parentObjectId: adSetId,
              configuredStatus: "PAUSED",
              permittedEffectiveStatuses: ["PAUSED", "CAMPAIGN_PAUSED", "ADSET_PAUSED"],
              immutableFieldsHash,
            });
            adIdsByCreativeId[creative.provider_creative_id] = adReceipt.provider_object_id;
          }
          const objects: MetaCanaryKnownObjects = { campaignId, adSetId, adIdsByCreativeId };
          const tree = await runProviderStep({
            run,
            kind: "VERIFY_PAUSED_TREE",
            operationKey: "verify-paused-tree",
            authority: "READ_ONLY",
            requestMaterial: {
              campaign_id: objects.campaignId,
              ad_set_id: objects.adSetId,
              ad_ids_by_creative_id: objects.adIdsByCreativeId,
            },
            parseReceipt: (value) => metaCanaryActionTreeReceiptSchema.parse(value),
            execute: (authorization) =>
              dependencies.provider.readExactCanaryTree(run.canary, objects, authorization),
          });
          assertExactTree(run.canary, objects, tree, "PAUSED");
          run = await transition(run, "READY_TO_ACTIVATE", "PAUSED_TREE_VERIFIED", {
            campaign_id: campaignId,
            ad_set_id: adSetId,
            ad_ids_by_creative_id: adIdsByCreativeId,
            receipt_hash: tree.receipt_hash,
          });
        }

        if (run.state === "READY_TO_ACTIVATE") {
          await dependencies.repository.assertActivationReady({
            runId: run.run_id,
            expectedPackageHash: run.canary.package_hash,
            expectedApprovalId: run.approval_id,
          });
          const activationPreflight = await runProviderStep({
            run,
            kind: "PREFLIGHT_EXACT_SCOPE",
            operationKey: "preflight-before-activation",
            authority: "READ_ONLY",
            requestMaterial: { provider_scope: run.canary.provider_scope },
            parseReceipt: (value) => metaCanaryPreflightReceiptSchema.parse(value),
            execute: (authorization) =>
              dependencies.provider.preflightExactScope(run.canary, authorization),
          });
          assertExactPreflight(run.canary, activationPreflight);
          run = await transition(run, "ACTIVATING", "FINAL_ACTIVATION_CHECK_PASSED", {
            checked_at: now().toISOString(),
            preflight_receipt_hash: activationPreflight.receipt_hash,
          });
        }

        if (run.state === "ACTIVATING") {
          const objects = exactKnownObjects(run);
          for (const creative of run.canary.creatives) {
            const adId = objects.adIdsByCreativeId[creative.provider_creative_id]!;
            const immutableFieldsHash = metaCanaryAdImmutableHash(
              run.canary,
              objects.adSetId,
              creative,
            );
            const receipt = await runProviderStep({
              run,
              kind: "ACTIVATE_AD",
              operationKey: `activate-ad:${creative.provider_creative_id}`,
              authority: "GOVERNED_MUTATION",
              requestMaterial: {
                campaign_id: objects.campaignId,
                ad_set_id: objects.adSetId,
                ad_id: adId,
                immutable_fields_hash: immutableFieldsHash,
              },
              parseReceipt: (value) => metaCanaryMutationReceiptSchema.parse(value),
              execute: (authorization) =>
                dependencies.provider.activateAd(
                  run.canary,
                  objects.campaignId,
                  objects.adSetId,
                  adId,
                  authorization,
                ),
            });
            assertMutationReceipt({
              canary: run.canary,
              receipt,
              operation: "ACTIVATE_AD",
              objectType: "AD",
              objectId: adId,
              parentObjectId: objects.adSetId,
              configuredStatus: "ACTIVE",
              permittedEffectiveStatuses: ["PAUSED", "CAMPAIGN_PAUSED", "ADSET_PAUSED"],
              immutableFieldsHash,
            });
          }
          const adSetHash = metaCanaryAdSetImmutableHash(run.canary, objects.campaignId);
          const adSetActivation = await runProviderStep({
            run,
            kind: "ACTIVATE_AD_SET",
            operationKey: "activate-ad-set",
            authority: "GOVERNED_MUTATION",
            requestMaterial: {
              campaign_id: objects.campaignId,
              ad_set_id: objects.adSetId,
              immutable_fields_hash: adSetHash,
            },
            parseReceipt: (value) => metaCanaryMutationReceiptSchema.parse(value),
            execute: (authorization) =>
              dependencies.provider.activateAdSet(
                run.canary,
                objects.campaignId,
                objects.adSetId,
                authorization,
              ),
          });
          assertMutationReceipt({
            canary: run.canary,
            receipt: adSetActivation,
            operation: "ACTIVATE_AD_SET",
            objectType: "AD_SET",
            objectId: objects.adSetId,
            parentObjectId: objects.campaignId,
            configuredStatus: "ACTIVE",
            permittedEffectiveStatuses: ["PAUSED", "CAMPAIGN_PAUSED"],
            immutableFieldsHash: adSetHash,
          });
          const launchReadyTree = await runProviderStep({
            run,
            kind: "READ_EXACT_TREE",
            operationKey: "verify-launch-ready-tree",
            authority: "READ_ONLY",
            requestMaterial: {
              campaign_id: objects.campaignId,
              ad_set_id: objects.adSetId,
              ad_ids_by_creative_id: objects.adIdsByCreativeId,
            },
            parseReceipt: (value) => metaCanaryActionTreeReceiptSchema.parse(value),
            execute: (authorization) =>
              dependencies.provider.readExactCanaryTree(run.canary, objects, authorization),
          });
          assertExactTree(run.canary, objects, launchReadyTree, "PARENT_PAUSED_ACTIVE");
          const campaignHash = metaCanaryCampaignImmutableHash(run.canary);
          const campaignActivation = await runProviderStep({
            run,
            kind: "ACTIVATE_CAMPAIGN",
            operationKey: "activate-campaign",
            authority: "GOVERNED_MUTATION",
            requestMaterial: {
              campaign_id: objects.campaignId,
              ad_set_id: objects.adSetId,
              ad_ids_by_creative_id: objects.adIdsByCreativeId,
              immutable_fields_hash: campaignHash,
            },
            parseReceipt: (value) => metaCanaryMutationReceiptSchema.parse(value),
            execute: (authorization) =>
              dependencies.provider.activateCampaign(run.canary, objects, authorization),
          });
          assertMutationReceipt({
            canary: run.canary,
            receipt: campaignActivation,
            operation: "ACTIVATE_CAMPAIGN",
            objectType: "CAMPAIGN",
            objectId: objects.campaignId,
            parentObjectId: null,
            configuredStatus: "ACTIVE",
            permittedEffectiveStatuses: ["ACTIVE", "IN_PROCESS"],
            immutableFieldsHash: campaignHash,
          });
          const activeTree = await runProviderStep({
            run,
            kind: "READ_STATUS_AND_SPEND",
            operationKey: "initial-active-status-and-spend",
            authority: "READ_ONLY",
            requestMaterial: { campaign_id: objects.campaignId },
            parseReceipt: (value) => metaCanarySpendReceiptSchema.parse(value),
            execute: (authorization) =>
              dependencies.provider.readStatusAndSpend(
                run.canary,
                objects.campaignId,
                authorization,
              ),
          });
          if (
            activeTree.campaign_id !== objects.campaignId ||
            activeTree.ad_account_id !== run.canary.provider_scope.ad_account_id ||
            activeTree.account_currency !== run.canary.provider_scope.account_currency ||
            activeTree.configured_status !== "ACTIVE" ||
            activeTree.effective_status !== "ACTIVE"
          ) {
            await stop(run.run_id, ["INITIAL_ACTIVE_READBACK_FAILED"]);
            throw new PaidAdsCanaryExecutionError(
              "PROVIDER_RECEIPT_INVALID",
              "The exact campaign did not become active as approved.",
            );
          }
          run = await transition(run, "RUNNING", "META_CAMPAIGN_ACTIVE_VERIFIED", {
            activation_receipt_hash: campaignActivation.receipt_hash,
            status_receipt_hash: activeTree.receipt_hash,
          });
        }

        if (run.state !== "RUNNING") {
          throw new PaidAdsCanaryExecutionError(
            "CONTROL_BLOCKED",
            `Canary execution cannot continue from ${run.state}.`,
          );
        }
        return run;
      } catch (error) {
        const latest = await dependencies.repository.loadRun(parsedRunId).catch(() => null);
        if (
          latest?.known_objects.campaign_id &&
          !["STOP_REQUESTED", "STOP_UNVERIFIED", "STOPPED_VERIFIED"].includes(latest.state)
        ) {
          await stop(latest.run_id, ["EXECUTION_ABORTED_FAIL_CLOSED"]).catch(() => undefined);
        }
        throw error;
      }
    },

    async monitor(
      runId: string,
      measurementHealthValue: unknown,
      monitorId = requestIdFactory(),
    ): Promise<PaidAdsCanaryRunRecord> {
      const run = await dependencies.repository.loadRun(uuidSchema.parse(runId));
      const campaignId = metaIdSchema.parse(run.known_objects.campaign_id);
      const measurementHealth = canaryMeasurementHealthSchema.safeParse(measurementHealthValue);
      if (
        !measurementHealth.success ||
        !verifyCanaryMeasurementHealth(measurementHealth.data) ||
        measurementHealth.data.tenant_id !== run.canary.tenant_id ||
        measurementHealth.data.business_id !== run.canary.business_id ||
        measurementHealth.data.canary_id !== run.canary.canary_id ||
        measurementHealth.data.run_id !== run.run_id
      ) {
        return stop(run.run_id, ["MEASUREMENT_HEALTH_INVALID"], monitorId);
      }
      let receipt: MetaCanarySpendReceipt;
      try {
        const objects = exactKnownObjects(run);
        const tree = await runProviderStep({
          run,
          kind: "READ_EXACT_TREE",
          operationKey: `monitor-tree:${monitorId}`,
          authority: "READ_ONLY",
          requestMaterial: {
            campaign_id: objects.campaignId,
            ad_set_id: objects.adSetId,
            ad_ids_by_creative_id: objects.adIdsByCreativeId,
          },
          parseReceipt: (value) => metaCanaryActionTreeReceiptSchema.parse(value),
          execute: (authorization) =>
            dependencies.provider.readExactCanaryTree(run.canary, objects, authorization),
        });
        assertExactTree(run.canary, objects, tree, "ACTIVE");
        receipt = await runProviderStep({
          run,
          kind: "READ_STATUS_AND_SPEND",
          operationKey: `monitor:${monitorId}`,
          authority: "READ_ONLY",
          requestMaterial: { campaign_id: campaignId },
          parseReceipt: (value) => metaCanarySpendReceiptSchema.parse(value),
          execute: (authorization) =>
            dependencies.provider.readStatusAndSpend(run.canary, campaignId, authorization),
        });
      } catch (error) {
        await stop(run.run_id, ["PROVIDER_MONITORING_FAILURE"], monitorId).catch(() => undefined);
        throw error;
      }
      if (
        receipt.campaign_id !== campaignId ||
        receipt.ad_account_id !== run.canary.provider_scope.ad_account_id ||
        receipt.account_currency !== run.canary.provider_scope.account_currency ||
        receipt.campaign_payload_hash !== sha256PostgresJsonb(run.canary.campaign)
      ) {
        await dependencies.repository.requestStop({
          runId: run.run_id,
          reasonCodes: ["MONITOR_SCOPE_MISMATCH"],
          requestId: monitorId,
        });
        return stop(run.run_id, ["MONITOR_SCOPE_MISMATCH"], monitorId);
      }
      let decision: PaidAdsCanaryMonitoringDecision;
      try {
        decision = await dependencies.repository.recordMonitoringSnapshot({
          runId: run.run_id,
          monitorId,
          receipt,
          measurementHealth: measurementHealth.data,
        });
      } catch (error) {
        await stop(run.run_id, ["DURABLE_MONITORING_FAILURE"], monitorId).catch(() => undefined);
        throw error;
      }
      if (
        receipt.effective_status !== "ACTIVE" ||
        receipt.configured_status !== "ACTIVE" ||
        BigInt(receipt.spend_minor) >= BigInt(run.canary.budget.hard_stop_minor) ||
        now().getTime() >= Date.parse(run.canary.schedule.ends_at) ||
        decision.stop_required
      ) {
        const reasonCodes = [
          ...decision.reason_codes,
          ...(BigInt(receipt.spend_minor) >= BigInt(run.canary.budget.hard_stop_minor)
            ? ["HARD_SPEND_STOP_REACHED"]
            : []),
          ...(now().getTime() >= Date.parse(run.canary.schedule.ends_at) ? ["SCHEDULE_ENDED"] : []),
          ...(receipt.effective_status !== "ACTIVE" || receipt.configured_status !== "ACTIVE"
            ? ["PROVIDER_STATUS_DRIFT"]
            : []),
        ];
        return stop(run.run_id, reasonCodes, monitorId);
      }
      return dependencies.repository.loadRun(run.run_id);
    },

    async enforceHeartbeat(
      runId: string,
      checkId = requestIdFactory(),
    ): Promise<PaidAdsCanaryRunRecord> {
      const parsedRunId = uuidSchema.parse(runId);
      const parsedCheckId = uuidSchema.parse(checkId);
      const decision = await dependencies.repository.evaluateHeartbeat({
        runId: parsedRunId,
        checkId: parsedCheckId,
      });
      if (decision.stop_required) {
        return stop(parsedRunId, decision.reason_codes, parsedCheckId);
      }
      return dependencies.repository.loadRun(parsedRunId);
    },

    stop,
  });
}

export type PaidAdsCanaryExecutor = ReturnType<typeof createPaidAdsCanaryExecutor>;
