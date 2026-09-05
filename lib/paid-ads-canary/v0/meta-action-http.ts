import "server-only";

import { z } from "zod";

import { sha256PostgresJsonb } from "@/lib/decision-context/v0/canonical";
import type { OpaqueCredentialReference } from "@/lib/measurement/connectors/contracts";

import {
  MetaCanaryProviderError,
  metaCanaryActionTreeReceiptSchema,
  metaCanaryMutationReceiptSchema,
  metaCanaryPreflightReceiptSchema,
  metaCanarySpendReceiptSchema,
  metaCanaryValidationReceiptSchema,
  paidAdsCanaryOperationKeyIsCanonical,
  paidAdsCanaryOperationRequestHash,
  type MetaCanaryActionAuthorization,
  type MetaCanaryActionPort,
  type MetaCanaryMutationReceipt,
  type MetaCanaryProviderErrorCode,
} from "./action-port";
import {
  paidAdsCanaryMetaApiVersion,
  paidAdsCanaryPolicyVersion,
  verifyPaidAdsCanaryPackage,
  type PaidAdsCanaryOperationKind,
  type PaidAdsCanaryPackage,
} from "./contracts";
import {
  buildMetaCanaryAdCreatePayload,
  buildMetaCanaryAdSetCreatePayload,
  buildMetaCanaryCampaignCreatePayload,
  buildMetaCanaryTargeting,
  metaCanaryAdImmutableHash,
  metaCanaryAdSetImmutableHash,
  metaCanaryCampaignImmutableHash,
  metaCanaryCampaignPayloadHash,
} from "./meta-action-payloads";

const metaIdSchema = z.string().regex(/^\d{1,32}$/u);
const hashSchema = z.string().regex(/^[a-f0-9]{64}$/u);
const requestIdSchema = z.string().regex(/^[A-Za-z0-9._:-]{1,128}$/u);
const operationKeySchema = z.string().trim().min(1).max(240);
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
const maximumResponseBytes = 256 * 1024;
const requiredWriteScopes = Object.freeze(["ads_management"] as const);
const writeCredentialReferencePattern =
  /^credential-ref:\/\/paid-ads-canary\/[A-Za-z0-9](?:[A-Za-z0-9._-]{0,126}[A-Za-z0-9])?$/u;
const forbiddenCredentialReferenceFragments = [
  "access-token",
  "access_token",
  "authorization",
  "bearer",
  "client-secret",
  "client_secret",
  "cookie",
  "credential",
  "api-key",
  "api_key",
  "password",
  "private-key",
  "private_key",
  "refresh-token",
  "refresh_token",
  "secret",
  "token",
] as const;
const providerMoneySchema = z.union([z.string().regex(/^\d+$/u), z.number().int().nonnegative()]);
const writeCredentialSchema = z.strictObject({
  provider: z.literal("META"),
  status: z.literal("ACTIVE"),
  accessToken: z.string().min(8).max(8_192),
  grantedScopes: z.array(z.string().trim().min(1).max(100)).min(1).max(20),
  expiresAt: z.iso.datetime(),
  tenantId: z.uuid(),
  businessId: z.uuid(),
  connectionId: z.uuid(),
  metaBusinessId: metaIdSchema,
  authorizedAdAccountIds: z.array(metaIdSchema).min(1).max(20),
  revision: z.number().int().positive().max(1_000_000),
  requestProof: z.string().min(16).max(512).optional(),
});

const metaCanaryCapabilityEvidenceSchema = z.strictObject({
  schema_version: z.literal("meta-canary-capability-evidence.v0.1"),
  provider: z.literal("META"),
  api_version: z.literal(paidAdsCanaryMetaApiVersion),
  tenant_id: z.uuid(),
  business_id: z.uuid(),
  connection_id: z.uuid(),
  meta_business_id: metaIdSchema,
  ad_account_id: metaIdSchema,
  account_currency: z.string().regex(/^[A-Z]{3}$/u),
  account_timezone: z.string().trim().min(1).max(100),
  account_status: z.number().int(),
  disable_reason: z.number().int(),
  billing_ready: z.boolean(),
  advertising_task_present: z.boolean(),
  credential_revision: z.number().int().positive().max(1_000_000),
  granted_scopes: z.array(z.string().trim().min(1).max(100)).min(1).max(20),
  authorized_ad_account_ids: z.array(metaIdSchema).min(1).max(20),
});

export type MetaCanaryCapabilityEvidence = z.infer<typeof metaCanaryCapabilityEvidenceSchema>;

/**
 * Produces the non-secret capability fingerprint that must be pinned into the
 * human-approved package before any provider mutation can be claimed.
 */
export function metaCanaryCapabilityEvidenceHash(input: MetaCanaryCapabilityEvidence): string {
  const normalized = metaCanaryCapabilityEvidenceSchema.parse({
    ...input,
    granted_scopes: [...new Set(input.granted_scopes)].sort(),
    authorized_ad_account_ids: [...new Set(input.authorized_ad_account_ids)].sort(),
  });
  return sha256PostgresJsonb(normalized);
}

export interface MetaCanaryWriteCredential {
  readonly provider: "META";
  readonly status: "ACTIVE";
  readonly accessToken: string;
  readonly grantedScopes: readonly string[];
  readonly expiresAt: string;
  readonly tenantId: string;
  readonly businessId: string;
  readonly connectionId: string;
  readonly metaBusinessId: string;
  readonly authorizedAdAccountIds: readonly string[];
  readonly revision: number;
  readonly requestProof?: string;
}

export interface MetaCanaryWriteSecretResolver {
  resolve(input: {
    readonly credentialReference: OpaqueCredentialReference;
    readonly tenantId: string;
    readonly businessId: string;
    readonly connectionId: string;
    readonly metaBusinessId: string;
    readonly requiredAdAccountId: string;
    readonly requiredScopes: typeof requiredWriteScopes;
  }): Promise<MetaCanaryWriteCredential>;
}

export interface MetaCanaryPersistedAuthorityVerifier {
  assertCurrent(input: {
    readonly runId: string;
    readonly operationId: string;
    readonly leaseToken: string;
    readonly requestHash: string;
    readonly operationKind: PaidAdsCanaryOperationKind;
    readonly operationKey: string;
    readonly expectedPackageHash: string;
    readonly expectedApprovalId: string;
    readonly expectedAccountBindingHash: string;
    readonly authority: MetaCanaryActionAuthorization["authority"];
    readonly spendAuthorityId: string | null;
    readonly spendPolicyVersion: string | null;
    readonly checkedAt: string;
  }): Promise<void>;
}

export interface MetaCanaryHttpActionOptions {
  readonly credentialReference: OpaqueCredentialReference;
  readonly credentials: MetaCanaryWriteSecretResolver;
  readonly authorityVerifier: MetaCanaryPersistedAuthorityVerifier;
  readonly fetch?: typeof fetch;
  readonly now?: () => Date;
  readonly timeoutMs?: number;
}

interface GraphResult {
  readonly data: unknown;
  readonly providerRequestId: string;
  readonly observedAt: string;
}

type ExpectedAuthority =
  "READ_ONLY" | "GOVERNED_MUTATION" | "EMERGENCY_STOP" | readonly ["READ_ONLY", "EMERGENCY_STOP"];
type ExpectedOperationKind = PaidAdsCanaryOperationKind | readonly PaidAdsCanaryOperationKind[];

const accountSchema = z
  .object({
    id: z.string(),
    account_id: metaIdSchema,
    business: z.object({ id: metaIdSchema }).optional(),
    owner_business: z.object({ id: metaIdSchema }).optional(),
    currency: z.string().regex(/^[A-Z]{3}$/u),
    timezone_name: z.string().trim().min(1).max(100),
    account_status: z.number().int(),
    disable_reason: z.number().int(),
    funding_source: z.union([z.string(), z.number()]).optional(),
    funding_source_details: z.record(z.string(), z.unknown()).optional(),
    user_tasks: z.array(z.string()).optional(),
  })
  .passthrough();

const creativeSchema = z
  .object({
    id: metaIdSchema,
    account_id: metaIdSchema,
    status: z.string().optional(),
    link_url: z.string().optional(),
    object_url: z.string().optional(),
    object_story_spec: z.unknown().optional(),
    asset_feed_spec: z.unknown().optional(),
    url_tags: z.string().optional(),
  })
  .passthrough();

const campaignSchema = z
  .object({
    id: metaIdSchema,
    account_id: metaIdSchema,
    name: z.string(),
    configured_status: statusSchema,
    effective_status: statusSchema,
    objective: z.string(),
    buying_type: z.string(),
    special_ad_categories: z.array(z.string()),
    daily_budget: providerMoneySchema.optional(),
    lifetime_budget: providerMoneySchema.optional(),
  })
  .passthrough();

const adSetSchema = z
  .object({
    id: metaIdSchema,
    account_id: metaIdSchema,
    campaign_id: metaIdSchema,
    name: z.string(),
    configured_status: statusSchema,
    effective_status: statusSchema,
    billing_event: z.string(),
    optimization_goal: z.string(),
    destination_type: z.string(),
    lifetime_budget: z.string().regex(/^\d+$/u),
    bid_strategy: z.string(),
    start_time: z.string(),
    end_time: z.string(),
    targeting: z.record(z.string(), z.unknown()),
    daily_budget: providerMoneySchema.optional(),
    is_dynamic_creative: z.boolean().optional(),
  })
  .passthrough();

const adSchema = z
  .object({
    id: metaIdSchema,
    account_id: metaIdSchema,
    campaign_id: metaIdSchema,
    adset_id: metaIdSchema,
    name: z.string(),
    configured_status: statusSchema,
    effective_status: statusSchema,
    creative: z.object({ id: metaIdSchema }).passthrough(),
  })
  .passthrough();

const createSchema = z.object({ id: metaIdSchema }).passthrough();
const updateSchema = z.object({ success: z.literal(true) }).passthrough();
const validationSchema = z
  .object({ success: z.literal(true), id: z.never().optional() })
  .passthrough();
const insightEnvelopeSchema = z
  .object({
    paging: z.object({ next: z.never().optional() }).passthrough().optional(),
    data: z.array(
      z
        .object({
          account_id: metaIdSchema,
          account_currency: z.string().regex(/^[A-Z]{3}$/u),
          campaign_id: metaIdSchema,
          spend: z.string().regex(/^\d+(?:\.\d+)?$/u),
          date_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u),
          date_stop: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u),
        })
        .passthrough(),
    ),
  })
  .passthrough();

function providerFailure(
  code: MetaCanaryProviderErrorCode,
  outcome: "DEFINITELY_NOT_APPLIED" | "UNKNOWN",
): never {
  throw new MetaCanaryProviderError(code, outcome);
}

function isStrictWriteCredentialReference(value: unknown): value is OpaqueCredentialReference {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return false;
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Object.keys(descriptors).sort();
  if (keys.length !== 2 || keys[0] !== "kind" || keys[1] !== "referenceId") return false;
  if (
    Object.values(descriptors).some(
      (descriptor) =>
        descriptor.get !== undefined ||
        descriptor.set !== undefined ||
        descriptor.enumerable !== true,
    )
  ) {
    return false;
  }
  const kind = descriptors.kind?.value;
  const referenceId = descriptors.referenceId?.value;
  if (
    kind !== "OPAQUE_REFERENCE" ||
    typeof referenceId !== "string" ||
    !writeCredentialReferencePattern.test(referenceId)
  ) {
    return false;
  }
  const identifier = referenceId.slice("credential-ref://paid-ads-canary/".length);
  const normalizedIdentifier = identifier.toLowerCase();
  return !forbiddenCredentialReferenceFragments.some((fragment) =>
    normalizedIdentifier.includes(fragment),
  );
}

function exactScopes(scopes: readonly string[]): boolean {
  const supplied = [...new Set(scopes)].sort();
  return JSON.stringify(supplied) === JSON.stringify([...requiredWriteScopes]);
}

function isFundingReady(account: z.infer<typeof accountSchema>): boolean {
  const fundingSource = account.funding_source;
  if (typeof fundingSource === "string") {
    return /^[1-9]\d{0,31}$/u.test(fundingSource);
  }
  return (
    typeof fundingSource === "number" && Number.isSafeInteger(fundingSource) && fundingSource > 0
  );
}

function sameInstant(left: string, right: string): boolean {
  const leftValue = Date.parse(left);
  const rightValue = Date.parse(right);
  return Number.isFinite(leftValue) && leftValue === rightValue;
}

function accountLocalDate(instant: string, timeZone: string): string {
  const date = new Date(instant);
  if (!Number.isFinite(date.valueOf())) {
    providerFailure("RESPONSE_INVALID", "DEFINITELY_NOT_APPLIED");
  }
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-CA-u-ca-iso8601-nu-latn", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
  } catch {
    providerFailure("RESPONSE_INVALID", "DEFINITELY_NOT_APPLIED");
  }
  const valueByType = new Map(parts.map((part) => [part.type, part.value]));
  const year = valueByType.get("year");
  const month = valueByType.get("month");
  const day = valueByType.get("day");
  if (!year || !month || !day) {
    providerFailure("RESPONSE_INVALID", "DEFINITELY_NOT_APPLIED");
  }
  return `${year}-${month}-${day}`;
}

function normalizedScalarArray(value: readonly unknown[]): readonly string[] {
  return value.map((item) => JSON.stringify(item)).sort();
}

function containsExpectedSubset(actual: unknown, expected: unknown): boolean {
  if (Array.isArray(expected)) {
    return (
      Array.isArray(actual) &&
      JSON.stringify(normalizedScalarArray(actual)) ===
        JSON.stringify(normalizedScalarArray(expected))
    );
  }
  if (expected !== null && typeof expected === "object") {
    if (actual === null || typeof actual !== "object" || Array.isArray(actual)) return false;
    return Object.entries(expected).every(([key, value]) =>
      containsExpectedSubset((actual as Record<string, unknown>)[key], value),
    );
  }
  return actual === expected;
}

function normalizedUrl(value: string): string | null {
  try {
    const parsed = new URL(value);
    if (
      parsed.protocol !== "https:" ||
      parsed.username !== "" ||
      parsed.password !== "" ||
      parsed.hash !== ""
    ) {
      return null;
    }
    parsed.searchParams.sort();
    return parsed.toString();
  } catch {
    return null;
  }
}

function destinationWithUrlTags(destination: string, urlTags: string): string | null {
  if (urlTags.trim() === "" || urlTags.includes("#")) return null;
  try {
    const parsed = new URL(destination);
    const tags = new URLSearchParams(urlTags.startsWith("?") ? urlTags.slice(1) : urlTags);
    if ([...tags].length === 0) return null;
    for (const [key, value] of tags) {
      if (key.trim() === "" || value.trim() === "") return null;
      parsed.searchParams.append(key, value);
    }
    return normalizedUrl(parsed.toString());
  } catch {
    return null;
  }
}

function collectCreativeDestinations(value: unknown): ReadonlySet<string> {
  const destinations = new Set<string>();
  const queue: Array<{ value: unknown; depth: number }> = [{ value, depth: 0 }];
  let visited = 0;
  while (queue.length > 0 && visited < 500) {
    const current = queue.shift()!;
    visited += 1;
    if (current.depth > 10 || current.value === null || typeof current.value !== "object") {
      continue;
    }
    if (Array.isArray(current.value)) {
      for (const item of current.value) queue.push({ value: item, depth: current.depth + 1 });
      continue;
    }
    for (const [key, nested] of Object.entries(current.value)) {
      if (
        ["link", "link_url", "object_url", "website_url"].includes(key) &&
        typeof nested === "string"
      ) {
        const url = normalizedUrl(nested);
        if (url) destinations.add(url);
      } else if (typeof nested === "object" && nested !== null) {
        queue.push({ value: nested, depth: current.depth + 1 });
      }
    }
  }
  if (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    typeof (value as Record<string, unknown>).url_tags === "string"
  ) {
    const urlTags = (value as Record<string, string>).url_tags;
    for (const destination of [...destinations]) {
      const tagged = destinationWithUrlTags(destination, urlTags);
      if (tagged) destinations.add(tagged);
    }
  }
  return destinations;
}

function providerAmountIsPositive(value: string | number | undefined): boolean {
  return value !== undefined && BigInt(value) > 0n;
}

function isExactProviderProjection(actual: unknown, expected: unknown): boolean {
  return containsExpectedSubset(actual, expected) && containsExpectedSubset(expected, actual);
}

function creativeProjection(value: unknown) {
  const creative = creativeSchema.parse(value);
  return Object.freeze({
    id: creative.id,
    account_id: creative.account_id,
    ...(creative.status === undefined ? {} : { status: creative.status }),
    ...(creative.link_url === undefined ? {} : { link_url: creative.link_url }),
    ...(creative.object_url === undefined ? {} : { object_url: creative.object_url }),
    ...(creative.object_story_spec === undefined
      ? {}
      : { object_story_spec: creative.object_story_spec }),
    ...(creative.asset_feed_spec === undefined
      ? {}
      : { asset_feed_spec: creative.asset_feed_spec }),
    ...(creative.url_tags === undefined ? {} : { url_tags: creative.url_tags }),
  });
}

/** Hash format used when a human records an approved provider creative revision. */
export function metaCanaryCreativeProjectionHash(value: unknown): string {
  return sha256PostgresJsonb(creativeProjection(value));
}

function decimalToMinor(value: string, minorUnit: 0 | 1 | 2 | 3): bigint {
  const [whole, fraction = ""] = value.split(".");
  if (fraction.length > minorUnit && /[1-9]/u.test(fraction.slice(minorUnit))) {
    providerFailure("RESPONSE_INVALID", "DEFINITELY_NOT_APPLIED");
  }
  const normalizedFraction = fraction.slice(0, minorUnit).padEnd(minorUnit, "0");
  return BigInt(whole!) * 10n ** BigInt(minorUnit) + BigInt(normalizedFraction || "0");
}

function receiptBase(
  canary: PaidAdsCanaryPackage,
  authorization: MetaCanaryActionAuthorization,
  providerRequestId: string,
  observedAt: string,
) {
  return {
    schema_version: "paid-ads-canary-provider-receipt.v0.1" as const,
    provider: "META" as const,
    api_version: paidAdsCanaryMetaApiVersion,
    tenant_id: canary.tenant_id,
    business_id: canary.business_id,
    connection_id: canary.provider_scope.connection_id,
    meta_business_id: canary.provider_scope.meta_business_id,
    ad_account_id: canary.provider_scope.ad_account_id,
    canary_id: canary.canary_id,
    ledger_experiment_id: canary.ledger_experiment_id,
    diagnosis_hash: canary.evidence_pins.diagnosis_hash,
    planner_proposal_hash: canary.evidence_pins.planner_proposal_hash,
    execution_policy_version: paidAdsCanaryPolicyVersion,
    package_hash: canary.package_hash,
    account_binding_hash: canary.provider_scope.account_binding_hash,
    approval_id: authorization.approvalId,
    run_id: authorization.runId,
    operation_id: authorization.operationId,
    request_hash: authorization.requestHash,
    authority: authorization.authority,
    spend_authority_id: authorization.spendAuthorityId,
    spend_policy_version: authorization.spendPolicyVersion,
    provider_request_id: providerRequestId,
    observed_at: observedAt,
  };
}

function withReceiptHash<T extends Readonly<Record<string, unknown>>>(value: T) {
  return Object.freeze({ ...value, receipt_hash: sha256PostgresJsonb(value) });
}

function encodeParameters(parameters: Readonly<Record<string, unknown>>): URLSearchParams {
  const encoded = new URLSearchParams();
  for (const [key, value] of Object.entries(parameters)) {
    encoded.set(key, typeof value === "string" ? value : JSON.stringify(value));
  }
  return encoded;
}

function statusOutcome(mayWrite: boolean, status: number) {
  return mayWrite && (status >= 500 || status === 408 || status === 429)
    ? ("UNKNOWN" as const)
    : ("DEFINITELY_NOT_APPLIED" as const);
}

function statusCode(status: number): MetaCanaryProviderErrorCode {
  if (status === 401) return "AUTHENTICATION_FAILED";
  if (status === 403) return "PERMISSION_DENIED";
  if (status === 429) return "RATE_LIMITED";
  if (status >= 500) return "PROVIDER_UNAVAILABLE";
  return "VALIDATION_FAILED";
}

function expectedAuthorityMatches(
  actual: MetaCanaryActionAuthorization["authority"],
  expected: ExpectedAuthority,
): boolean {
  return Array.isArray(expected) ? expected.includes(actual as never) : actual === expected;
}

function expectedOperationKindMatches(
  actual: PaidAdsCanaryOperationKind,
  expected: ExpectedOperationKind,
): boolean {
  return Array.isArray(expected) ? expected.includes(actual) : actual === expected;
}

function assertAuthorization(
  canary: PaidAdsCanaryPackage,
  authorization: MetaCanaryActionAuthorization,
  expectedAuthority: ExpectedAuthority,
  expectedKind: ExpectedOperationKind,
  expectedRequestMaterial: Readonly<Record<string, unknown>>,
  requestMaterialMatch: "EXACT" | "SUBSET" = "EXACT",
): void {
  let recomputedRequestHash: string;
  let requestMaterialMatches = false;
  try {
    recomputedRequestHash = paidAdsCanaryOperationRequestHash({
      runId: authorization.runId,
      packageHash: canary.package_hash,
      kind: authorization.operationKind,
      operationKey: authorization.operationKey,
      authority: authorization.authority,
      requestMaterial: authorization.requestMaterial,
    });
    requestMaterialMatches =
      requestMaterialMatch === "SUBSET"
        ? containsExpectedSubset(authorization.requestMaterial, expectedRequestMaterial)
        : sha256PostgresJsonb(authorization.requestMaterial) ===
          sha256PostgresJsonb(expectedRequestMaterial);
  } catch {
    providerFailure("PERMISSION_DENIED", "DEFINITELY_NOT_APPLIED");
  }
  if (
    !verifyPaidAdsCanaryPackage(canary) ||
    !paidAdsCanaryOperationKeyIsCanonical({
      canary,
      kind: authorization.operationKind,
      operationKey: authorization.operationKey,
    }) ||
    !expectedAuthorityMatches(authorization.authority, expectedAuthority) ||
    !expectedOperationKindMatches(authorization.operationKind, expectedKind) ||
    operationKeySchema.safeParse(authorization.operationKey).data !== authorization.operationKey ||
    !requestMaterialMatches ||
    !z.uuid().safeParse(authorization.approvalId).success ||
    !z.uuid().safeParse(authorization.runId).success ||
    !z.uuid().safeParse(authorization.operationId).success ||
    !z.uuid().safeParse(authorization.leaseToken).success ||
    !hashSchema.safeParse(authorization.requestHash).success ||
    authorization.requestHash !== recomputedRequestHash
  ) {
    providerFailure("PERMISSION_DENIED", "DEFINITELY_NOT_APPLIED");
  }
  if (
    (authorization.authority === "GOVERNED_MUTATION" &&
      (!z.uuid().safeParse(authorization.spendAuthorityId).success ||
        authorization.spendPolicyVersion !== paidAdsCanaryPolicyVersion)) ||
    (authorization.authority !== "GOVERNED_MUTATION" &&
      (authorization.spendAuthorityId !== null || authorization.spendPolicyVersion !== null))
  ) {
    providerFailure("PERMISSION_DENIED", "DEFINITELY_NOT_APPLIED");
  }
}

export function createMetaCanaryHttpActionPort(
  options: MetaCanaryHttpActionOptions,
): MetaCanaryActionPort {
  if (!isStrictWriteCredentialReference(options.credentialReference)) {
    throw new Error("Meta canary writes require a strict opaque credential reference.");
  }
  if (!options.authorityVerifier || typeof options.authorityVerifier.assertCurrent !== "function") {
    throw new Error("Meta canary writes require a persisted operation-authority verifier.");
  }
  const fetchImpl = options.fetch ?? fetch;
  const now = options.now ?? (() => new Date());
  const timeoutMs = options.timeoutMs ?? 30_000;
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1_000 || timeoutMs > 120_000) {
    throw new Error("Meta canary request timeout must be between one and 120 seconds.");
  }

  async function assertPersistedAuthorityCurrent(
    canary: PaidAdsCanaryPackage,
    authorization: MetaCanaryActionAuthorization,
  ): Promise<void> {
    try {
      await options.authorityVerifier.assertCurrent({
        runId: authorization.runId,
        operationId: authorization.operationId,
        leaseToken: authorization.leaseToken,
        requestHash: authorization.requestHash,
        operationKind: authorization.operationKind,
        operationKey: authorization.operationKey,
        expectedPackageHash: canary.package_hash,
        expectedApprovalId: authorization.approvalId,
        expectedAccountBindingHash: canary.provider_scope.account_binding_hash,
        authority: authorization.authority,
        spendAuthorityId: authorization.spendAuthorityId,
        spendPolicyVersion: authorization.spendPolicyVersion,
        checkedAt: now().toISOString(),
      });
    } catch {
      providerFailure("PERMISSION_DENIED", "DEFINITELY_NOT_APPLIED");
    }
  }

  async function credentialFor(
    canary: PaidAdsCanaryPackage,
    authorization: MetaCanaryActionAuthorization,
    expectedAuthority: ExpectedAuthority,
    expectedKind: ExpectedOperationKind,
    expectedRequestMaterial: Readonly<Record<string, unknown>>,
    requestMaterialMatch: "EXACT" | "SUBSET" = "EXACT",
  ): Promise<MetaCanaryWriteCredential> {
    assertAuthorization(
      canary,
      authorization,
      expectedAuthority,
      expectedKind,
      expectedRequestMaterial,
      requestMaterialMatch,
    );
    await assertPersistedAuthorityCurrent(canary, authorization);
    let credential: MetaCanaryWriteCredential;
    try {
      credential = await options.credentials.resolve({
        credentialReference: options.credentialReference,
        tenantId: canary.tenant_id,
        businessId: canary.business_id,
        connectionId: canary.provider_scope.connection_id,
        metaBusinessId: canary.provider_scope.meta_business_id,
        requiredAdAccountId: canary.provider_scope.ad_account_id,
        requiredScopes: requiredWriteScopes,
      });
    } catch {
      providerFailure("PERMISSION_DENIED", "DEFINITELY_NOT_APPLIED");
    }
    try {
      const parsedCredential = writeCredentialSchema.safeParse(credential);
      if (!parsedCredential.success) {
        providerFailure("PERMISSION_DENIED", "DEFINITELY_NOT_APPLIED");
      }
      // Zod returns a data-only clone, so later checks never touch resolver-owned
      // accessors or proxies that could throw secret-bearing errors.
      credential = parsedCredential.data;
    } catch {
      providerFailure("PERMISSION_DENIED", "DEFINITELY_NOT_APPLIED");
    }
    const expiresAt = Date.parse(credential.expiresAt);
    const requiredValidUntil =
      authorization.authority === "EMERGENCY_STOP"
        ? now().getTime()
        : Date.parse(canary.schedule.ends_at);
    if (
      credential.provider !== "META" ||
      credential.status !== "ACTIVE" ||
      credential.tenantId !== canary.tenant_id ||
      credential.businessId !== canary.business_id ||
      credential.connectionId !== canary.provider_scope.connection_id ||
      credential.metaBusinessId !== canary.provider_scope.meta_business_id ||
      !Number.isInteger(credential.revision) ||
      credential.revision < 1 ||
      credential.revision > 1_000_000 ||
      (authorization.authority === "EMERGENCY_STOP"
        ? credential.revision < canary.provider_scope.credential_revision
        : credential.revision !== canary.provider_scope.credential_revision) ||
      credential.authorizedAdAccountIds.length !== 1 ||
      credential.authorizedAdAccountIds[0] !== canary.provider_scope.ad_account_id ||
      credential.authorizedAdAccountIds.some((id) => !metaIdSchema.safeParse(id).success) ||
      !exactScopes(credential.grantedScopes) ||
      typeof credential.accessToken !== "string" ||
      credential.accessToken.length < 8 ||
      credential.accessToken.length > 8_192 ||
      !Number.isFinite(expiresAt) ||
      expiresAt <= requiredValidUntil ||
      (credential.requestProof !== undefined &&
        (credential.requestProof.length < 16 || credential.requestProof.length > 512))
    ) {
      providerFailure("PERMISSION_DENIED", "DEFINITELY_NOT_APPLIED");
    }
    return credential;
  }

  async function graphRequest(input: {
    readonly canary: PaidAdsCanaryPackage;
    readonly credential: MetaCanaryWriteCredential;
    readonly path: string;
    readonly method: "GET" | "POST";
    readonly parameters: Readonly<Record<string, unknown>>;
    readonly mayWrite: boolean;
    readonly authorization?: MetaCanaryActionAuthorization;
  }): Promise<GraphResult> {
    if (input.mayWrite) {
      if (!input.authorization) {
        providerFailure("PERMISSION_DENIED", "DEFINITELY_NOT_APPLIED");
      }
      // Recheck after all provider readbacks and immediately before each POST.
      // The transaction-backed lease may have been revoked while those reads ran.
      await assertPersistedAuthorityCurrent(input.canary, input.authorization);
    }
    const parameters = encodeParameters(input.parameters);
    const url = new URL(`https://graph.facebook.com/${paidAdsCanaryMetaApiVersion}/${input.path}`);
    if (input.credential.requestProof) {
      url.searchParams.set("appsecret_proof", input.credential.requestProof);
    }
    if (input.method === "GET") {
      for (const [key, value] of parameters) url.searchParams.set(key, value);
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(url, {
        method: input.method,
        headers: {
          authorization: `Bearer ${input.credential.accessToken}`,
          ...(input.method === "POST"
            ? { "content-type": "application/x-www-form-urlencoded;charset=UTF-8" }
            : {}),
        },
        ...(input.method === "POST" ? { body: parameters.toString() } : {}),
        cache: "no-store",
        redirect: "error",
        signal: controller.signal,
      });
      if (!response.ok) {
        providerFailure(
          statusCode(response.status),
          statusOutcome(input.mayWrite, response.status),
        );
      }
      const contentLength = response.headers.get("content-length");
      if (contentLength && Number(contentLength) > maximumResponseBytes) {
        providerFailure("RESPONSE_INVALID", input.mayWrite ? "UNKNOWN" : "DEFINITELY_NOT_APPLIED");
      }
      const raw = await response.text();
      if (raw.length > maximumResponseBytes) {
        providerFailure("RESPONSE_INVALID", input.mayWrite ? "UNKNOWN" : "DEFINITELY_NOT_APPLIED");
      }
      const providerRequestIdValue =
        response.headers.get("x-fb-request-id") ?? response.headers.get("x-fb-trace-id");
      const providerRequestId = requestIdSchema.safeParse(providerRequestIdValue);
      if (!providerRequestId.success) {
        providerFailure("RESPONSE_INVALID", input.mayWrite ? "UNKNOWN" : "DEFINITELY_NOT_APPLIED");
      }
      let data: unknown;
      try {
        data = JSON.parse(raw) as unknown;
      } catch {
        providerFailure("RESPONSE_INVALID", input.mayWrite ? "UNKNOWN" : "DEFINITELY_NOT_APPLIED");
      }
      return {
        data,
        providerRequestId: providerRequestId.data,
        observedAt: now().toISOString(),
      };
    } catch (error) {
      if (error instanceof MetaCanaryProviderError) throw error;
      if (controller.signal.aborted) {
        providerFailure("TIMEOUT", input.mayWrite ? "UNKNOWN" : "DEFINITELY_NOT_APPLIED");
      }
      providerFailure(
        "PROVIDER_UNAVAILABLE",
        input.mayWrite ? "UNKNOWN" : "DEFINITELY_NOT_APPLIED",
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  async function readCurrentCapability(
    canary: PaidAdsCanaryPackage,
    credential: MetaCanaryWriteCredential,
  ) {
    const graph = await graphRequest({
      canary,
      credential,
      path: `act_${canary.provider_scope.ad_account_id}`,
      method: "GET",
      parameters: {
        fields:
          "id,account_id,business,owner_business,currency,timezone_name,account_status,disable_reason,funding_source,funding_source_details,user_tasks",
      },
      mayWrite: false,
    });
    let account: z.infer<typeof accountSchema>;
    try {
      account = accountSchema.parse(graph.data);
    } catch {
      providerFailure("RESPONSE_INVALID", "DEFINITELY_NOT_APPLIED");
    }
    const businessId = account.business?.id ?? account.owner_business?.id;
    const advertisingTaskPresent = (account.user_tasks ?? []).some((task) =>
      ["ADVERTISE", "MANAGE"].includes(task),
    );
    const billingReady = isFundingReady(account);
    if (
      account.id !== `act_${canary.provider_scope.ad_account_id}` ||
      account.account_id !== canary.provider_scope.ad_account_id ||
      businessId !== canary.provider_scope.meta_business_id ||
      account.currency !== canary.provider_scope.account_currency ||
      account.timezone_name !== canary.provider_scope.account_timezone
    ) {
      providerFailure("ACCOUNT_IDENTITY_MISMATCH", "DEFINITELY_NOT_APPLIED");
    }
    if (
      account.account_status !== 1 ||
      account.disable_reason !== 0 ||
      !billingReady ||
      !advertisingTaskPresent
    ) {
      providerFailure("CAPABILITY_MISMATCH", "DEFINITELY_NOT_APPLIED");
    }
    const capabilityEvidenceHash = metaCanaryCapabilityEvidenceHash({
      schema_version: "meta-canary-capability-evidence.v0.1",
      provider: "META",
      api_version: paidAdsCanaryMetaApiVersion,
      tenant_id: canary.tenant_id,
      business_id: canary.business_id,
      connection_id: canary.provider_scope.connection_id,
      meta_business_id: canary.provider_scope.meta_business_id,
      ad_account_id: canary.provider_scope.ad_account_id,
      account_currency: account.currency,
      account_timezone: account.timezone_name,
      account_status: account.account_status,
      disable_reason: account.disable_reason,
      billing_ready: billingReady,
      advertising_task_present: advertisingTaskPresent,
      credential_revision: credential.revision,
      granted_scopes: [...credential.grantedScopes],
      authorized_ad_account_ids: [...credential.authorizedAdAccountIds],
    });
    if (capabilityEvidenceHash !== canary.provider_scope.capability_evidence_hash) {
      providerFailure("CAPABILITY_MISMATCH", "DEFINITELY_NOT_APPLIED");
    }
    return { account, graph, capabilityEvidenceHash };
  }

  async function readCurrentApprovedCreative(
    canary: PaidAdsCanaryPackage,
    credential: MetaCanaryWriteCredential,
    approvedCreative: PaidAdsCanaryPackage["creatives"][number],
  ) {
    const graph = await graphRequest({
      canary,
      credential,
      path: approvedCreative.provider_creative_id,
      method: "GET",
      parameters: {
        fields:
          "id,account_id,status,link_url,object_url,object_story_spec,asset_feed_spec,url_tags",
      },
      mayWrite: false,
    });
    let projection: ReturnType<typeof creativeProjection>;
    try {
      projection = creativeProjection(graph.data);
    } catch {
      providerFailure("RESPONSE_INVALID", "DEFINITELY_NOT_APPLIED");
    }
    const destination = normalizedUrl(approvedCreative.destination_url);
    if (
      projection.id !== approvedCreative.provider_creative_id ||
      projection.account_id !== canary.provider_scope.ad_account_id ||
      projection.status !== "ACTIVE" ||
      metaCanaryCreativeProjectionHash(projection) !== approvedCreative.provider_creative_hash ||
      destination === null ||
      !collectCreativeDestinations(projection).has(destination)
    ) {
      providerFailure("CREATIVE_MISMATCH", "DEFINITELY_NOT_APPLIED");
    }
    return {
      provider_creative_id: projection.id,
      provider_creative_hash: approvedCreative.provider_creative_hash,
      destination_url: approvedCreative.destination_url,
    };
  }

  async function assertLiveMutationPrerequisites(
    canary: PaidAdsCanaryPackage,
    credential: MetaCanaryWriteCredential,
    creatives: readonly PaidAdsCanaryPackage["creatives"][number][],
  ): Promise<void> {
    for (const creative of creatives) {
      await readCurrentApprovedCreative(canary, credential, creative);
    }
    await readCurrentCapability(canary, credential);
  }

  async function readCampaign(
    canary: PaidAdsCanaryPackage,
    credential: MetaCanaryWriteCredential,
    campaignId: string,
  ): Promise<{ readonly value: z.infer<typeof campaignSchema>; readonly graph: GraphResult }> {
    const graph = await graphRequest({
      canary,
      credential,
      path: metaIdSchema.parse(campaignId),
      method: "GET",
      parameters: {
        fields:
          "id,account_id,name,configured_status,effective_status,objective,buying_type,special_ad_categories,daily_budget,lifetime_budget",
      },
      mayWrite: false,
    });
    let value: z.infer<typeof campaignSchema>;
    try {
      value = campaignSchema.parse(graph.data);
    } catch {
      providerFailure("RESPONSE_INVALID", "DEFINITELY_NOT_APPLIED");
    }
    if (
      value.id !== campaignId ||
      value.account_id !== canary.provider_scope.ad_account_id ||
      value.name !== canary.campaign.name ||
      value.objective !== canary.campaign.objective ||
      value.buying_type !== canary.campaign.buying_type ||
      providerAmountIsPositive(value.daily_budget) ||
      providerAmountIsPositive(value.lifetime_budget) ||
      JSON.stringify([...value.special_ad_categories].sort()) !==
        JSON.stringify([...canary.campaign.special_ad_categories].sort())
    ) {
      providerFailure("ACCOUNT_IDENTITY_MISMATCH", "DEFINITELY_NOT_APPLIED");
    }
    return { value, graph };
  }

  async function readAdSet(
    canary: PaidAdsCanaryPackage,
    credential: MetaCanaryWriteCredential,
    adSetId: string,
    campaignId: string,
  ): Promise<{ readonly value: z.infer<typeof adSetSchema>; readonly graph: GraphResult }> {
    const graph = await graphRequest({
      canary,
      credential,
      path: metaIdSchema.parse(adSetId),
      method: "GET",
      parameters: {
        fields:
          "id,account_id,campaign_id,name,configured_status,effective_status,billing_event,optimization_goal,destination_type,lifetime_budget,daily_budget,bid_strategy,start_time,end_time,targeting,is_dynamic_creative",
      },
      mayWrite: false,
    });
    let value: z.infer<typeof adSetSchema>;
    try {
      value = adSetSchema.parse(graph.data);
    } catch {
      providerFailure("RESPONSE_INVALID", "DEFINITELY_NOT_APPLIED");
    }
    if (
      value.id !== adSetId ||
      value.account_id !== canary.provider_scope.ad_account_id ||
      value.campaign_id !== campaignId ||
      value.name !== canary.ad_set.name ||
      value.billing_event !== canary.ad_set.billing_event ||
      value.optimization_goal !== canary.ad_set.optimization_goal ||
      value.destination_type !== canary.ad_set.destination_type ||
      value.lifetime_budget !== canary.budget.total_cap_minor ||
      providerAmountIsPositive(value.daily_budget) ||
      value.is_dynamic_creative === true ||
      value.bid_strategy !== canary.budget.bid_strategy ||
      !sameInstant(value.start_time, canary.schedule.starts_at) ||
      !sameInstant(value.end_time, canary.schedule.ends_at) ||
      !isExactProviderProjection(value.targeting, buildMetaCanaryTargeting(canary))
    ) {
      providerFailure("STATUS_MISMATCH", "DEFINITELY_NOT_APPLIED");
    }
    return { value, graph };
  }

  async function readAd(
    canary: PaidAdsCanaryPackage,
    credential: MetaCanaryWriteCredential,
    adId: string,
  ): Promise<{ readonly value: z.infer<typeof adSchema>; readonly graph: GraphResult }> {
    const graph = await graphRequest({
      canary,
      credential,
      path: metaIdSchema.parse(adId),
      method: "GET",
      parameters: {
        fields:
          "id,account_id,campaign_id,adset_id,name,configured_status,effective_status,creative{id}",
      },
      mayWrite: false,
    });
    let value: z.infer<typeof adSchema>;
    try {
      value = adSchema.parse(graph.data);
    } catch {
      providerFailure("RESPONSE_INVALID", "DEFINITELY_NOT_APPLIED");
    }
    const creative = canary.creatives.find(
      (item) => item.provider_creative_id === value.creative.id && item.ad_name === value.name,
    );
    if (
      value.id !== adId ||
      value.account_id !== canary.provider_scope.ad_account_id ||
      !creative
    ) {
      providerFailure("CREATIVE_MISMATCH", "DEFINITELY_NOT_APPLIED");
    }
    return { value, graph };
  }

  async function readExactTreeValues(
    canary: PaidAdsCanaryPackage,
    credential: MetaCanaryWriteCredential,
    objects: Parameters<MetaCanaryActionPort["readExactCanaryTree"]>[1],
  ) {
    const campaign = await readCampaign(canary, credential, objects.campaignId);
    const adSet = await readAdSet(canary, credential, objects.adSetId, objects.campaignId);
    const expectedAdIds = Object.values(objects.adIdsByCreativeId).sort();
    if (
      expectedAdIds.length !== canary.creatives.length ||
      new Set(expectedAdIds).size !== expectedAdIds.length ||
      Object.keys(objects.adIdsByCreativeId).some(
        (creativeId) => !canary.creatives.some((item) => item.provider_creative_id === creativeId),
      )
    ) {
      providerFailure("CREATIVE_MISMATCH", "DEFINITELY_NOT_APPLIED");
    }
    const ads = [];
    for (const creative of canary.creatives) {
      const adId = metaIdSchema.parse(objects.adIdsByCreativeId[creative.provider_creative_id]);
      const ad = await readAd(canary, credential, adId);
      if (
        ad.value.adset_id !== objects.adSetId ||
        ad.value.campaign_id !== objects.campaignId ||
        ad.value.creative.id !== creative.provider_creative_id
      ) {
        providerFailure("CREATIVE_MISMATCH", "DEFINITELY_NOT_APPLIED");
      }
      ads.push({
        provider_object_id: ad.value.id,
        configured_status: ad.value.configured_status,
        effective_status: ad.value.effective_status,
      });
    }
    return { campaign, adSet, ads };
  }

  async function updateStatus(
    canary: PaidAdsCanaryPackage,
    credential: MetaCanaryWriteCredential,
    objectId: string,
    status: "ACTIVE" | "PAUSED",
    authorization: MetaCanaryActionAuthorization,
  ): Promise<GraphResult> {
    const graph = await graphRequest({
      canary,
      credential,
      path: metaIdSchema.parse(objectId),
      method: "POST",
      parameters: { status },
      mayWrite: true,
      authorization,
    });
    try {
      updateSchema.parse(graph.data);
    } catch {
      providerFailure("RESPONSE_INVALID", "UNKNOWN");
    }
    return graph;
  }

  function mutationReceipt(input: {
    readonly canary: PaidAdsCanaryPackage;
    readonly authorization: MetaCanaryActionAuthorization;
    readonly graph: GraphResult;
    readonly operation: MetaCanaryMutationReceipt["operation"];
    readonly objectType: MetaCanaryMutationReceipt["object_type"];
    readonly objectId: string;
    readonly parentObjectId: string | null;
    readonly configuredStatus: z.infer<typeof statusSchema>;
    readonly effectiveStatus: z.infer<typeof statusSchema>;
    readonly immutableFieldsHash: string;
  }): MetaCanaryMutationReceipt {
    return metaCanaryMutationReceiptSchema.parse(
      withReceiptHash({
        ...receiptBase(
          input.canary,
          input.authorization,
          input.graph.providerRequestId,
          input.graph.observedAt,
        ),
        receipt_kind: "MUTATION" as const,
        operation: input.operation,
        object_type: input.objectType,
        provider_object_id: input.objectId,
        parent_object_id: input.parentObjectId,
        configured_status: input.configuredStatus,
        effective_status: input.effectiveStatus,
        canary_token: input.canary.canary_token,
        immutable_fields_hash: input.immutableFieldsHash,
      }),
    );
  }

  const port: MetaCanaryActionPort = {
    async preflightExactScope(canary, authorization) {
      const credential = await credentialFor(
        canary,
        authorization,
        "READ_ONLY",
        "PREFLIGHT_EXACT_SCOPE",
        { provider_scope: canary.provider_scope },
      );
      const {
        account,
        graph: accountGraph,
        capabilityEvidenceHash,
      } = await readCurrentCapability(canary, credential);
      const creativeProjections = [];
      for (const approvedCreative of canary.creatives) {
        creativeProjections.push(
          await readCurrentApprovedCreative(canary, credential, approvedCreative),
        );
      }
      return metaCanaryPreflightReceiptSchema.parse(
        withReceiptHash({
          ...receiptBase(
            canary,
            authorization,
            accountGraph.providerRequestId,
            accountGraph.observedAt,
          ),
          receipt_kind: "PREFLIGHT_EXACT_SCOPE" as const,
          account_currency: account.currency,
          account_timezone: account.timezone_name,
          account_active: true as const,
          billing_ready: true as const,
          credential_revision: credential.revision,
          capability_evidence_hash: capabilityEvidenceHash,
          creative_projections: creativeProjections,
        }),
      );
    },

    async validateAdSet(canary, campaignId, authorization) {
      const credential = await credentialFor(
        canary,
        authorization,
        "GOVERNED_MUTATION",
        "VALIDATE_AD_SET",
        {
          campaign_id: campaignId,
          budget: canary.budget,
          schedule: canary.schedule,
          ad_set: canary.ad_set,
        },
      );
      const campaign = await readCampaign(canary, credential, campaignId);
      if (
        campaign.value.configured_status !== "PAUSED" ||
        campaign.value.effective_status !== "PAUSED"
      ) {
        providerFailure("STATUS_MISMATCH", "DEFINITELY_NOT_APPLIED");
      }
      await assertLiveMutationPrerequisites(canary, credential, canary.creatives);
      const graph = await graphRequest({
        canary,
        credential,
        path: `act_${canary.provider_scope.ad_account_id}/adsets`,
        method: "POST",
        parameters: {
          ...buildMetaCanaryAdSetCreatePayload(canary, campaignId),
          execution_options: ["validate_only"],
        },
        // This endpoint uses POST. Even with validate_only, a lost response
        // must be reconciled instead of being presumed safe to replay.
        mayWrite: true,
        authorization,
      });
      const validation = validationSchema.safeParse(graph.data);
      if (!validation.success) {
        providerFailure("STATUS_MISMATCH", "UNKNOWN");
      }
      return metaCanaryValidationReceiptSchema.parse(
        withReceiptHash({
          ...receiptBase(canary, authorization, graph.providerRequestId, graph.observedAt),
          receipt_kind: "VALIDATE_AD_SET" as const,
          campaign_id: campaignId,
          validation_status: "VALID" as const,
          validation_only: true as const,
          lifetime_budget_minor: canary.budget.total_cap_minor,
          ends_at: canary.schedule.ends_at,
        }),
      );
    },

    async createPausedCampaign(canary, authorization) {
      const credential = await credentialFor(
        canary,
        authorization,
        "GOVERNED_MUTATION",
        "CREATE_PAUSED_CAMPAIGN",
        { immutable_fields_hash: metaCanaryCampaignImmutableHash(canary) },
      );
      await assertLiveMutationPrerequisites(canary, credential, canary.creatives);
      const createdGraph = await graphRequest({
        canary,
        credential,
        path: `act_${canary.provider_scope.ad_account_id}/campaigns`,
        method: "POST",
        parameters: buildMetaCanaryCampaignCreatePayload(canary),
        mayWrite: true,
        authorization,
      });
      let created: z.infer<typeof createSchema>;
      try {
        created = createSchema.parse(createdGraph.data);
      } catch {
        providerFailure("RESPONSE_INVALID", "UNKNOWN");
      }
      const readback = await readCampaign(canary, credential, created.id).catch(() =>
        providerFailure("RESPONSE_INVALID", "UNKNOWN"),
      );
      if (
        readback.value.configured_status !== "PAUSED" ||
        readback.value.effective_status !== "PAUSED"
      ) {
        providerFailure("STATUS_MISMATCH", "UNKNOWN");
      }
      return mutationReceipt({
        canary,
        authorization,
        graph: createdGraph,
        operation: "CREATE_PAUSED_CAMPAIGN",
        objectType: "CAMPAIGN",
        objectId: created.id,
        parentObjectId: null,
        configuredStatus: readback.value.configured_status,
        effectiveStatus: readback.value.effective_status,
        immutableFieldsHash: metaCanaryCampaignImmutableHash(canary),
      });
    },

    async createPausedAdSet(canary, campaignId, authorization) {
      const credential = await credentialFor(
        canary,
        authorization,
        "GOVERNED_MUTATION",
        "CREATE_PAUSED_AD_SET",
        {
          campaign_id: campaignId,
          immutable_fields_hash: metaCanaryAdSetImmutableHash(canary, campaignId),
        },
      );
      const parent = await readCampaign(canary, credential, campaignId);
      if (
        parent.value.configured_status !== "PAUSED" ||
        parent.value.effective_status !== "PAUSED"
      ) {
        providerFailure("STATUS_MISMATCH", "DEFINITELY_NOT_APPLIED");
      }
      await assertLiveMutationPrerequisites(canary, credential, canary.creatives);
      const createdGraph = await graphRequest({
        canary,
        credential,
        path: `act_${canary.provider_scope.ad_account_id}/adsets`,
        method: "POST",
        parameters: buildMetaCanaryAdSetCreatePayload(canary, campaignId),
        mayWrite: true,
        authorization,
      });
      let created: z.infer<typeof createSchema>;
      try {
        created = createSchema.parse(createdGraph.data);
      } catch {
        providerFailure("RESPONSE_INVALID", "UNKNOWN");
      }
      const readback = await readAdSet(canary, credential, created.id, campaignId).catch(() =>
        providerFailure("RESPONSE_INVALID", "UNKNOWN"),
      );
      if (
        readback.value.configured_status !== "PAUSED" ||
        !["PAUSED", "CAMPAIGN_PAUSED"].includes(readback.value.effective_status)
      ) {
        providerFailure("STATUS_MISMATCH", "UNKNOWN");
      }
      return mutationReceipt({
        canary,
        authorization,
        graph: createdGraph,
        operation: "CREATE_PAUSED_AD_SET",
        objectType: "AD_SET",
        objectId: created.id,
        parentObjectId: campaignId,
        configuredStatus: readback.value.configured_status,
        effectiveStatus: readback.value.effective_status,
        immutableFieldsHash: metaCanaryAdSetImmutableHash(canary, campaignId),
      });
    },

    async createPausedAd(canary, campaignId, adSetId, creative, authorization) {
      const approvedCreative = canary.creatives.find(
        (candidate) => candidate.provider_creative_id === creative.provider_creative_id,
      );
      if (
        !approvedCreative ||
        sha256PostgresJsonb(approvedCreative) !== sha256PostgresJsonb(creative)
      ) {
        providerFailure("CREATIVE_MISMATCH", "DEFINITELY_NOT_APPLIED");
      }
      const credential = await credentialFor(
        canary,
        authorization,
        "GOVERNED_MUTATION",
        "CREATE_PAUSED_AD",
        {
          campaign_id: campaignId,
          ad_set_id: adSetId,
          provider_creative_id: creative.provider_creative_id,
          immutable_fields_hash: metaCanaryAdImmutableHash(canary, adSetId, creative),
        },
      );
      const parentGraph = await graphRequest({
        canary,
        credential,
        path: adSetId,
        method: "GET",
        parameters: {
          fields: "id,account_id,campaign_id,name,configured_status,effective_status",
        },
        mayWrite: false,
      });
      const parent = z
        .object({
          id: metaIdSchema,
          account_id: metaIdSchema,
          campaign_id: metaIdSchema,
          name: z.string(),
          configured_status: statusSchema,
          effective_status: statusSchema,
        })
        .passthrough()
        .safeParse(parentGraph.data);
      if (
        !parent.success ||
        parent.data.id !== adSetId ||
        parent.data.account_id !== canary.provider_scope.ad_account_id ||
        parent.data.campaign_id !== campaignId ||
        parent.data.name !== canary.ad_set.name ||
        parent.data.configured_status !== "PAUSED" ||
        !["PAUSED", "CAMPAIGN_PAUSED"].includes(parent.data.effective_status)
      ) {
        providerFailure("ACCOUNT_IDENTITY_MISMATCH", "DEFINITELY_NOT_APPLIED");
      }
      const campaign = await readCampaign(canary, credential, campaignId);
      if (
        campaign.value.configured_status !== "PAUSED" ||
        campaign.value.effective_status !== "PAUSED"
      ) {
        providerFailure("STATUS_MISMATCH", "DEFINITELY_NOT_APPLIED");
      }
      await assertLiveMutationPrerequisites(canary, credential, [creative]);
      const createdGraph = await graphRequest({
        canary,
        credential,
        path: `act_${canary.provider_scope.ad_account_id}/ads`,
        method: "POST",
        parameters: buildMetaCanaryAdCreatePayload(creative, adSetId),
        mayWrite: true,
        authorization,
      });
      let created: z.infer<typeof createSchema>;
      try {
        created = createSchema.parse(createdGraph.data);
      } catch {
        providerFailure("RESPONSE_INVALID", "UNKNOWN");
      }
      const readback = await readAd(canary, credential, created.id).catch(() =>
        providerFailure("RESPONSE_INVALID", "UNKNOWN"),
      );
      if (
        readback.value.adset_id !== adSetId ||
        readback.value.campaign_id !== parent.data.campaign_id ||
        readback.value.creative.id !== creative.provider_creative_id ||
        readback.value.configured_status !== "PAUSED" ||
        !["PAUSED", "CAMPAIGN_PAUSED", "ADSET_PAUSED"].includes(readback.value.effective_status)
      ) {
        providerFailure("STATUS_MISMATCH", "UNKNOWN");
      }
      return mutationReceipt({
        canary,
        authorization,
        graph: createdGraph,
        operation: "CREATE_PAUSED_AD",
        objectType: "AD",
        objectId: created.id,
        parentObjectId: adSetId,
        configuredStatus: readback.value.configured_status,
        effectiveStatus: readback.value.effective_status,
        immutableFieldsHash: metaCanaryAdImmutableHash(canary, adSetId, creative),
      });
    },

    async readExactCanaryTree(canary, objects, authorization) {
      const credential = await credentialFor(
        canary,
        authorization,
        "READ_ONLY",
        ["VERIFY_PAUSED_TREE", "READ_EXACT_TREE"],
        {
          campaign_id: objects.campaignId,
          ad_set_id: objects.adSetId,
          ad_ids_by_creative_id: objects.adIdsByCreativeId,
        },
      );
      await readCurrentCapability(canary, credential);
      for (const approvedCreative of canary.creatives) {
        await readCurrentApprovedCreative(canary, credential, approvedCreative);
      }
      const { campaign, adSet, ads } = await readExactTreeValues(canary, credential, objects);
      return metaCanaryActionTreeReceiptSchema.parse(
        withReceiptHash({
          ...receiptBase(
            canary,
            authorization,
            campaign.graph.providerRequestId,
            campaign.graph.observedAt,
          ),
          receipt_kind: "EXACT_TREE" as const,
          campaign: {
            provider_object_id: campaign.value.id,
            configured_status: campaign.value.configured_status,
            effective_status: campaign.value.effective_status,
          },
          ad_set: {
            provider_object_id: adSet.value.id,
            configured_status: adSet.value.configured_status,
            effective_status: adSet.value.effective_status,
          },
          ads,
          hierarchy_verified: true as const,
          immutable_fields_verified: true as const,
        }),
      );
    },

    async activateAd(canary, campaignId, adSetId, adId, authorization) {
      const creativeForAd = canary.creatives.find(
        (creative) => authorization.operationKey === `activate-ad:${creative.provider_creative_id}`,
      );
      if (!creativeForAd) providerFailure("PERMISSION_DENIED", "DEFINITELY_NOT_APPLIED");
      const credential = await credentialFor(
        canary,
        authorization,
        "GOVERNED_MUTATION",
        "ACTIVATE_AD",
        {
          campaign_id: campaignId,
          ad_set_id: adSetId,
          ad_id: adId,
          immutable_fields_hash: metaCanaryAdImmutableHash(canary, adSetId, creativeForAd),
        },
      );
      const before = await readAd(canary, credential, adId);
      const creative = canary.creatives.find(
        (item) => item.provider_creative_id === before.value.creative.id,
      );
      if (
        !creative ||
        before.value.campaign_id !== campaignId ||
        before.value.adset_id !== adSetId ||
        before.value.configured_status !== "PAUSED" ||
        !["PAUSED", "CAMPAIGN_PAUSED", "ADSET_PAUSED"].includes(before.value.effective_status)
      ) {
        providerFailure("CREATIVE_MISMATCH", "DEFINITELY_NOT_APPLIED");
      }
      const parent = await readAdSet(canary, credential, adSetId, campaignId);
      const campaign = await readCampaign(canary, credential, campaignId);
      if (
        parent.value.configured_status !== "PAUSED" ||
        !["PAUSED", "CAMPAIGN_PAUSED"].includes(parent.value.effective_status) ||
        campaign.value.configured_status !== "PAUSED" ||
        campaign.value.effective_status !== "PAUSED"
      ) {
        providerFailure("STATUS_MISMATCH", "DEFINITELY_NOT_APPLIED");
      }
      await assertLiveMutationPrerequisites(canary, credential, [creative]);
      const graph = await updateStatus(canary, credential, adId, "ACTIVE", authorization);
      const readback = await readAd(canary, credential, adId).catch(() =>
        providerFailure("RESPONSE_INVALID", "UNKNOWN"),
      );
      if (
        readback.value.campaign_id !== campaignId ||
        readback.value.adset_id !== adSetId ||
        readback.value.creative.id !== creative.provider_creative_id ||
        readback.value.configured_status !== "ACTIVE"
      ) {
        providerFailure("STATUS_MISMATCH", "UNKNOWN");
      }
      return mutationReceipt({
        canary,
        authorization,
        graph,
        operation: "ACTIVATE_AD",
        objectType: "AD",
        objectId: adId,
        parentObjectId: adSetId,
        configuredStatus: readback.value.configured_status,
        effectiveStatus: readback.value.effective_status,
        immutableFieldsHash: metaCanaryAdImmutableHash(canary, adSetId, creative),
      });
    },

    async activateAdSet(canary, campaignId, adSetId, authorization) {
      const credential = await credentialFor(
        canary,
        authorization,
        "GOVERNED_MUTATION",
        "ACTIVATE_AD_SET",
        {
          campaign_id: campaignId,
          ad_set_id: adSetId,
          immutable_fields_hash: metaCanaryAdSetImmutableHash(canary, campaignId),
        },
      );
      const before = await readAdSet(canary, credential, adSetId, campaignId);
      const campaign = await readCampaign(canary, credential, campaignId);
      if (
        before.value.configured_status !== "PAUSED" ||
        !["PAUSED", "CAMPAIGN_PAUSED"].includes(before.value.effective_status) ||
        campaign.value.configured_status !== "PAUSED" ||
        campaign.value.effective_status !== "PAUSED"
      ) {
        providerFailure("STATUS_MISMATCH", "DEFINITELY_NOT_APPLIED");
      }
      await assertLiveMutationPrerequisites(canary, credential, canary.creatives);
      const graph = await updateStatus(canary, credential, adSetId, "ACTIVE", authorization);
      const readback = await readAdSet(canary, credential, adSetId, campaignId).catch(() =>
        providerFailure("RESPONSE_INVALID", "UNKNOWN"),
      );
      if (readback.value.configured_status !== "ACTIVE") {
        providerFailure("STATUS_MISMATCH", "UNKNOWN");
      }
      return mutationReceipt({
        canary,
        authorization,
        graph,
        operation: "ACTIVATE_AD_SET",
        objectType: "AD_SET",
        objectId: adSetId,
        parentObjectId: campaignId,
        configuredStatus: readback.value.configured_status,
        effectiveStatus: readback.value.effective_status,
        immutableFieldsHash: metaCanaryAdSetImmutableHash(canary, campaignId),
      });
    },

    async activateCampaign(canary, objects, authorization) {
      const credential = await credentialFor(
        canary,
        authorization,
        "GOVERNED_MUTATION",
        "ACTIVATE_CAMPAIGN",
        {
          campaign_id: objects.campaignId,
          ad_set_id: objects.adSetId,
          ad_ids_by_creative_id: objects.adIdsByCreativeId,
          immutable_fields_hash: metaCanaryCampaignImmutableHash(canary),
        },
      );
      const before = await readExactTreeValues(canary, credential, objects);
      if (
        before.campaign.value.configured_status !== "PAUSED" ||
        before.campaign.value.effective_status !== "PAUSED" ||
        before.adSet.value.configured_status !== "ACTIVE" ||
        !["PAUSED", "CAMPAIGN_PAUSED"].includes(before.adSet.value.effective_status) ||
        before.ads.some(
          (ad) =>
            ad.configured_status !== "ACTIVE" ||
            !["PAUSED", "CAMPAIGN_PAUSED", "ADSET_PAUSED"].includes(ad.effective_status),
        )
      ) {
        providerFailure("STATUS_MISMATCH", "DEFINITELY_NOT_APPLIED");
      }
      await assertLiveMutationPrerequisites(canary, credential, canary.creatives);
      const graph = await updateStatus(
        canary,
        credential,
        objects.campaignId,
        "ACTIVE",
        authorization,
      );
      const readback = await readCampaign(canary, credential, objects.campaignId).catch(() =>
        providerFailure("RESPONSE_INVALID", "UNKNOWN"),
      );
      if (readback.value.configured_status !== "ACTIVE") {
        providerFailure("STATUS_MISMATCH", "UNKNOWN");
      }
      return mutationReceipt({
        canary,
        authorization,
        graph,
        operation: "ACTIVATE_CAMPAIGN",
        objectType: "CAMPAIGN",
        objectId: objects.campaignId,
        parentObjectId: null,
        configuredStatus: readback.value.configured_status,
        effectiveStatus: readback.value.effective_status,
        immutableFieldsHash: metaCanaryCampaignImmutableHash(canary),
      });
    },

    async readStatusAndSpend(canary, campaignId, authorization) {
      const credential = await credentialFor(
        canary,
        authorization,
        ["READ_ONLY", "EMERGENCY_STOP"],
        ["READ_STATUS_AND_SPEND", "VERIFY_CAMPAIGN_PAUSED"],
        { campaign_id: campaignId },
      );
      // Ordinary monitoring must revalidate the pinned business/account binding.
      // Emergency verification deliberately retains read access after drift so a
      // safety pause can still be confirmed without granting any new mutation.
      if (authorization.authority === "READ_ONLY") {
        await readCurrentCapability(canary, credential);
      }
      const campaign = await readCampaign(canary, credential, campaignId);
      const since = accountLocalDate(
        canary.schedule.starts_at,
        canary.provider_scope.account_timezone,
      );
      const until = accountLocalDate(
        canary.schedule.ends_at,
        canary.provider_scope.account_timezone,
      );
      if (since > until) {
        providerFailure("RESPONSE_INVALID", "DEFINITELY_NOT_APPLIED");
      }
      const insights = await graphRequest({
        canary,
        credential,
        path: `${campaignId}/insights`,
        method: "GET",
        parameters: {
          fields: "account_id,account_currency,campaign_id,spend,date_start,date_stop",
          level: "campaign",
          time_range: { since, until },
          time_increment: 1,
          limit: 100,
        },
        mayWrite: false,
      });
      let envelope: z.infer<typeof insightEnvelopeSchema>;
      try {
        envelope = insightEnvelopeSchema.parse(insights.data);
      } catch {
        providerFailure("RESPONSE_INVALID", "DEFINITELY_NOT_APPLIED");
      }
      let spendMinor = 0n;
      for (const row of envelope.data) {
        if (
          row.account_id !== canary.provider_scope.ad_account_id ||
          row.account_currency !== canary.provider_scope.account_currency ||
          row.campaign_id !== campaignId
        ) {
          providerFailure("ACCOUNT_IDENTITY_MISMATCH", "DEFINITELY_NOT_APPLIED");
        }
        if (row.date_start < since || row.date_stop > until || row.date_start > row.date_stop) {
          providerFailure("RESPONSE_INVALID", "DEFINITELY_NOT_APPLIED");
        }
        spendMinor += decimalToMinor(row.spend, canary.provider_scope.currency_minor_unit);
      }
      return metaCanarySpendReceiptSchema.parse(
        withReceiptHash({
          ...receiptBase(canary, authorization, insights.providerRequestId, insights.observedAt),
          receipt_kind: "STATUS_AND_SPEND" as const,
          campaign_id: campaignId,
          campaign_payload_hash: metaCanaryCampaignPayloadHash(canary),
          account_currency: canary.provider_scope.account_currency,
          spend_minor: spendMinor.toString(),
          configured_status: campaign.value.configured_status,
          effective_status: campaign.value.effective_status,
          attribution_is_incrementality: false as const,
        }),
      );
    },

    async pauseCampaign(canary, campaignId, authorization) {
      const credential = await credentialFor(
        canary,
        authorization,
        "EMERGENCY_STOP",
        "PAUSE_CAMPAIGN",
        { campaign_id: campaignId },
        "SUBSET",
      );
      await readCampaign(canary, credential, campaignId);
      const graph = await updateStatus(canary, credential, campaignId, "PAUSED", authorization);
      const readback = await readCampaign(canary, credential, campaignId).catch(() =>
        providerFailure("RESPONSE_INVALID", "UNKNOWN"),
      );
      if (
        readback.value.configured_status !== "PAUSED" ||
        readback.value.effective_status !== "PAUSED"
      ) {
        providerFailure("STATUS_MISMATCH", "UNKNOWN");
      }
      return mutationReceipt({
        canary,
        authorization,
        graph,
        operation: "PAUSE_CAMPAIGN",
        objectType: "CAMPAIGN",
        objectId: campaignId,
        parentObjectId: null,
        configuredStatus: readback.value.configured_status,
        effectiveStatus: readback.value.effective_status,
        immutableFieldsHash: metaCanaryCampaignImmutableHash(canary),
      });
    },
  };
  return Object.freeze(port);
}
