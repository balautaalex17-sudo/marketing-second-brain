import { z } from "zod";

import { sha256PostgresJsonb } from "@/lib/decision-context/v0/canonical";

import {
  paidAdsCanaryMetaApiVersion,
  paidAdsCanaryPolicyVersion,
  type PaidAdsCanaryOperationKind,
  type PaidAdsCanaryPackage,
} from "./contracts";

const hashSchema = z.string().regex(/^[a-f0-9]{64}$/u);
const metaIdSchema = z.string().regex(/^\d{1,32}$/u);
const utcTimestampSchema = z.iso.datetime();
const requestIdSchema = z.string().regex(/^[A-Za-z0-9._:-]{1,128}$/u);
const statusSchema = z.enum([
  "ACTIVE",
  "PAUSED",
  "IN_PROCESS",
  "WITH_ISSUES",
  "DISAPPROVED",
  "PENDING_REVIEW",
  "PENDING_BILLING_INFO",
  "PREAPPROVED",
  "CAMPAIGN_PAUSED",
  "ADSET_PAUSED",
  "ARCHIVED",
  "DELETED",
  "UNKNOWN",
]);

const receiptBaseShape = {
  schema_version: z.literal("paid-ads-canary-provider-receipt.v0.1"),
  provider: z.literal("META"),
  api_version: z.literal(paidAdsCanaryMetaApiVersion),
  tenant_id: z.uuid(),
  business_id: z.uuid(),
  connection_id: z.uuid(),
  meta_business_id: metaIdSchema,
  ad_account_id: metaIdSchema,
  canary_id: z.uuid(),
  ledger_experiment_id: z.uuid(),
  diagnosis_hash: hashSchema,
  planner_proposal_hash: hashSchema,
  execution_policy_version: z.literal(paidAdsCanaryPolicyVersion),
  package_hash: hashSchema,
  account_binding_hash: hashSchema,
  approval_id: z.uuid(),
  run_id: z.uuid(),
  operation_id: z.uuid(),
  request_hash: hashSchema,
  authority: z.enum(["READ_ONLY", "GOVERNED_MUTATION", "EMERGENCY_STOP"]),
  spend_authority_id: z.uuid().nullable(),
  spend_policy_version: z.string().trim().min(1).max(100).nullable(),
  provider_request_id: requestIdSchema,
  observed_at: utcTimestampSchema,
} as const;

export const metaCanaryPreflightReceiptSchema = z.strictObject({
  ...receiptBaseShape,
  receipt_kind: z.literal("PREFLIGHT_EXACT_SCOPE"),
  account_currency: z.string().regex(/^[A-Z]{3}$/u),
  account_timezone: z.string().trim().min(1).max(100),
  account_active: z.literal(true),
  billing_ready: z.literal(true),
  credential_revision: z.number().int().positive(),
  capability_evidence_hash: hashSchema,
  creative_projections: z
    .array(
      z.strictObject({
        provider_creative_id: metaIdSchema,
        provider_creative_hash: hashSchema,
        destination_url: z.url().max(2_048),
      }),
    )
    .min(2)
    .max(3),
  receipt_hash: hashSchema,
});

export const metaCanaryValidationReceiptSchema = z.strictObject({
  ...receiptBaseShape,
  receipt_kind: z.literal("VALIDATE_AD_SET"),
  campaign_id: metaIdSchema,
  validation_status: z.literal("VALID"),
  validation_only: z.literal(true),
  lifetime_budget_minor: z.string().regex(/^[1-9]\d{0,17}$/u),
  ends_at: utcTimestampSchema,
  receipt_hash: hashSchema,
});

export const metaCanaryMutationReceiptSchema = z.strictObject({
  ...receiptBaseShape,
  receipt_kind: z.literal("MUTATION"),
  operation: z.enum([
    "CREATE_PAUSED_CAMPAIGN",
    "CREATE_PAUSED_AD_SET",
    "CREATE_PAUSED_AD",
    "ACTIVATE_AD",
    "ACTIVATE_AD_SET",
    "ACTIVATE_CAMPAIGN",
    "PAUSE_CAMPAIGN",
  ]),
  object_type: z.enum(["CAMPAIGN", "AD_SET", "AD"]),
  provider_object_id: metaIdSchema,
  parent_object_id: metaIdSchema.nullable(),
  configured_status: statusSchema,
  effective_status: statusSchema,
  canary_token: z.string().regex(/^canary_[a-f0-9]{12}$/u),
  immutable_fields_hash: hashSchema,
  receipt_hash: hashSchema,
});

const treeObjectSchema = z.strictObject({
  provider_object_id: metaIdSchema,
  configured_status: statusSchema,
  effective_status: statusSchema,
});

export const metaCanaryActionTreeReceiptSchema = z.strictObject({
  ...receiptBaseShape,
  receipt_kind: z.literal("EXACT_TREE"),
  campaign: treeObjectSchema,
  ad_set: treeObjectSchema,
  ads: z.array(treeObjectSchema).min(2).max(3),
  hierarchy_verified: z.literal(true),
  immutable_fields_verified: z.literal(true),
  receipt_hash: hashSchema,
});

export const metaCanarySpendReceiptSchema = z.strictObject({
  ...receiptBaseShape,
  receipt_kind: z.literal("STATUS_AND_SPEND"),
  campaign_id: metaIdSchema,
  campaign_payload_hash: hashSchema,
  account_currency: z.string().regex(/^[A-Z]{3}$/u),
  spend_minor: z.string().regex(/^(?:0|[1-9]\d{0,17})$/u),
  configured_status: statusSchema,
  effective_status: statusSchema,
  attribution_is_incrementality: z.literal(false),
  receipt_hash: hashSchema,
});

export type MetaCanaryPreflightReceipt = z.infer<typeof metaCanaryPreflightReceiptSchema>;
export type MetaCanaryValidationReceipt = z.infer<typeof metaCanaryValidationReceiptSchema>;
export type MetaCanaryMutationReceipt = z.infer<typeof metaCanaryMutationReceiptSchema>;
export type MetaCanaryActionTreeReceipt = z.infer<typeof metaCanaryActionTreeReceiptSchema>;
export type MetaCanarySpendReceipt = z.infer<typeof metaCanarySpendReceiptSchema>;
export type MetaCanaryProviderReceipt =
  | MetaCanaryPreflightReceipt
  | MetaCanaryValidationReceipt
  | MetaCanaryMutationReceipt
  | MetaCanaryActionTreeReceipt
  | MetaCanarySpendReceipt;

export type MetaCanaryProviderErrorCode =
  | "AUTHENTICATION_FAILED"
  | "PERMISSION_DENIED"
  | "CAPABILITY_MISMATCH"
  | "ACCOUNT_IDENTITY_MISMATCH"
  | "CREATIVE_MISMATCH"
  | "VALIDATION_FAILED"
  | "RATE_LIMITED"
  | "TIMEOUT"
  | "PROVIDER_UNAVAILABLE"
  | "RESPONSE_INVALID"
  | "STATUS_MISMATCH";

export class MetaCanaryProviderError extends Error {
  readonly code: MetaCanaryProviderErrorCode;
  readonly outcome: "DEFINITELY_NOT_APPLIED" | "UNKNOWN";

  constructor(code: MetaCanaryProviderErrorCode, outcome: "DEFINITELY_NOT_APPLIED" | "UNKNOWN") {
    super("The Meta canary action returned a typed provider failure.");
    this.name = "MetaCanaryProviderError";
    this.code = code;
    this.outcome = outcome;
  }
}

export interface MetaCanaryKnownObjects {
  readonly campaignId: string;
  readonly adSetId: string;
  readonly adIdsByCreativeId: Readonly<Record<string, string>>;
}

export interface MetaCanaryActionAuthorization {
  readonly approvalId: string;
  readonly runId: string;
  readonly operationId: string;
  readonly leaseToken: string;
  readonly requestHash: string;
  readonly operationKind: PaidAdsCanaryOperationKind;
  readonly operationKey: string;
  readonly requestMaterial: Readonly<Record<string, unknown>>;
  readonly authority: "READ_ONLY" | "GOVERNED_MUTATION" | "EMERGENCY_STOP";
  readonly spendAuthorityId: string | null;
  readonly spendPolicyVersion: string | null;
}

export function paidAdsCanaryOperationRequestHash(input: {
  readonly runId: string;
  readonly packageHash: string;
  readonly kind: PaidAdsCanaryOperationKind;
  readonly operationKey: string;
  readonly authority: MetaCanaryActionAuthorization["authority"];
  readonly requestMaterial: Readonly<Record<string, unknown>>;
}): string {
  return sha256PostgresJsonb({
    schema_version: "paid-ads-canary-operation-request.v0.1",
    run_id: input.runId,
    package_hash: input.packageHash,
    kind: input.kind,
    operation_key: input.operationKey,
    authority: input.authority,
    request: input.requestMaterial,
  });
}

const boundedDynamicOperationSuffixPattern = /^[A-Za-z0-9._:-]{1,128}$/u;

/**
 * Prevents a privileged worker from minting alternate idempotency keys for the
 * same consequential operation. Dynamic suffixes are limited to monitor/stop
 * request IDs; creation and activation steps each have one canonical key.
 */
export function paidAdsCanaryOperationKeyIsCanonical(input: {
  readonly canary: PaidAdsCanaryPackage;
  readonly kind: PaidAdsCanaryOperationKind;
  readonly operationKey: string;
}): boolean {
  const key = input.operationKey;
  switch (input.kind) {
    case "PREFLIGHT_EXACT_SCOPE":
      return [
        "preflight-exact-scope",
        "preflight-before-provisioning",
        "preflight-before-activation",
      ].includes(key);
    case "VALIDATE_AD_SET":
      return key === "validate-ad-set";
    case "CREATE_PAUSED_CAMPAIGN":
      return key === "create-paused-campaign";
    case "CREATE_PAUSED_AD_SET":
      return key === "create-paused-ad-set";
    case "CREATE_PAUSED_AD":
      return input.canary.creatives.some(
        (creative) => key === `create-paused-ad:${creative.provider_creative_id}`,
      );
    case "VERIFY_PAUSED_TREE":
      return key === "verify-paused-tree";
    case "READ_EXACT_TREE":
      return (
        key === "verify-launch-ready-tree" ||
        (key.startsWith("monitor-tree:") &&
          boundedDynamicOperationSuffixPattern.test(key.slice("monitor-tree:".length)))
      );
    case "ACTIVATE_AD":
      return input.canary.creatives.some(
        (creative) => key === `activate-ad:${creative.provider_creative_id}`,
      );
    case "ACTIVATE_AD_SET":
      return key === "activate-ad-set";
    case "ACTIVATE_CAMPAIGN":
      return key === "activate-campaign";
    case "READ_STATUS_AND_SPEND":
      return (
        key === "initial-active-status-and-spend" ||
        (key.startsWith("monitor:") &&
          boundedDynamicOperationSuffixPattern.test(key.slice("monitor:".length)))
      );
    case "PAUSE_CAMPAIGN":
      return (
        key.startsWith("pause-campaign:") &&
        boundedDynamicOperationSuffixPattern.test(key.slice("pause-campaign:".length))
      );
    case "VERIFY_CAMPAIGN_PAUSED":
      return (
        key.startsWith("verify-pause:") &&
        boundedDynamicOperationSuffixPattern.test(key.slice("verify-pause:".length))
      );
  }
}

/**
 * The real-money adapter surface is intentionally separate from the existing
 * read-only connector and the zero-money fake provider. There is no generic
 * request, budget update, scaling, archive, or delete method.
 */
export interface MetaCanaryActionPort {
  preflightExactScope(
    canary: PaidAdsCanaryPackage,
    authorization: MetaCanaryActionAuthorization,
  ): Promise<MetaCanaryPreflightReceipt>;
  validateAdSet(
    canary: PaidAdsCanaryPackage,
    campaignId: string,
    authorization: MetaCanaryActionAuthorization,
  ): Promise<MetaCanaryValidationReceipt>;
  createPausedCampaign(
    canary: PaidAdsCanaryPackage,
    authorization: MetaCanaryActionAuthorization,
  ): Promise<MetaCanaryMutationReceipt>;
  createPausedAdSet(
    canary: PaidAdsCanaryPackage,
    campaignId: string,
    authorization: MetaCanaryActionAuthorization,
  ): Promise<MetaCanaryMutationReceipt>;
  createPausedAd(
    canary: PaidAdsCanaryPackage,
    campaignId: string,
    adSetId: string,
    creative: PaidAdsCanaryPackage["creatives"][number],
    authorization: MetaCanaryActionAuthorization,
  ): Promise<MetaCanaryMutationReceipt>;
  readExactCanaryTree(
    canary: PaidAdsCanaryPackage,
    objects: MetaCanaryKnownObjects,
    authorization: MetaCanaryActionAuthorization,
  ): Promise<MetaCanaryActionTreeReceipt>;
  activateAd(
    canary: PaidAdsCanaryPackage,
    campaignId: string,
    adSetId: string,
    adId: string,
    authorization: MetaCanaryActionAuthorization,
  ): Promise<MetaCanaryMutationReceipt>;
  activateAdSet(
    canary: PaidAdsCanaryPackage,
    campaignId: string,
    adSetId: string,
    authorization: MetaCanaryActionAuthorization,
  ): Promise<MetaCanaryMutationReceipt>;
  activateCampaign(
    canary: PaidAdsCanaryPackage,
    objects: MetaCanaryKnownObjects,
    authorization: MetaCanaryActionAuthorization,
  ): Promise<MetaCanaryMutationReceipt>;
  readStatusAndSpend(
    canary: PaidAdsCanaryPackage,
    campaignId: string,
    authorization: MetaCanaryActionAuthorization,
  ): Promise<MetaCanarySpendReceipt>;
  pauseCampaign(
    canary: PaidAdsCanaryPackage,
    campaignId: string,
    authorization: MetaCanaryActionAuthorization,
  ): Promise<MetaCanaryMutationReceipt>;
}

export function providerReceiptHash(receipt: MetaCanaryProviderReceipt): string {
  const withoutHash = Object.fromEntries(
    Object.entries(receipt).filter(([key]) => key !== "receipt_hash"),
  );
  return sha256PostgresJsonb(withoutHash);
}

export function verifyMetaCanaryProviderReceipt(receipt: MetaCanaryProviderReceipt): boolean {
  return receipt.receipt_hash === providerReceiptHash(receipt);
}
