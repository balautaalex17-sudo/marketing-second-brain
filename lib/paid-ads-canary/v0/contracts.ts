import { z } from "zod";

import { sha256PostgresJsonb } from "@/lib/decision-context/v0/canonical";
import { deepFreeze } from "@/lib/experiment-ledger/v0/immutable";

export const paidAdsCanarySchemaVersion = "paid-ads-canary.v0.1" as const;
export const paidAdsCanaryPolicyVersion = "paid-ads-canary-policy.v0.1" as const;
export const paidAdsCanaryMetaApiVersion = "v26.0" as const;
export const paidAdsCanaryMaximumDurationHours = 72;
export const paidAdsCanaryCreativeReviewSchemaVersion =
  "paid-ads-canary-creative-review.v0.1" as const;

export const paidAdsCanaryStateValues = Object.freeze([
  "DRAFT",
  "APPROVAL_PENDING",
  "APPROVED",
  "PREFLIGHTED",
  "PROVISIONING_PAUSED",
  "READY_TO_ACTIVATE",
  "ACTIVATING",
  "RUNNING",
  "STOP_REQUESTED",
  "STOP_UNVERIFIED",
  "STOPPED_VERIFIED",
  "RECONCILIATION_REQUIRED",
  "BLOCKED",
  "EXPIRED",
  "CANCELLED",
] as const);

export const paidAdsCanaryTerminalStateValues = Object.freeze([
  "STOPPED_VERIFIED",
  "BLOCKED",
  "EXPIRED",
  "CANCELLED",
] as const);

const uuidSchema = z.uuid();
const hashSchema = z.string().regex(/^[a-f0-9]{64}$/u, "Expected a lowercase SHA-256 hash.");
const utcTimestampSchema = z.iso.datetime();
const metaIdSchema = z.string().regex(/^\d{1,32}$/u, "Expected a numeric Meta identifier.");
const currencySchema = z.string().regex(/^[A-Z]{3}$/u, "Currency must be ISO 4217 uppercase.");
const safeNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .refine(
    (value) => !/[\u0000-\u001f\u007f]/u.test(value),
    "Names cannot contain control characters.",
  );
const safeReasonSchema = z.string().trim().min(1).max(2_000);
const stableReferenceSchema = z.string().trim().min(1).max(200);
const minorAmountSchema = z
  .string()
  .regex(/^[1-9]\d{0,17}$/u, "Minor-unit amounts must be positive canonical integers.");
const httpsUrlSchema = z
  .url()
  .max(2_048)
  .superRefine((value, context) => {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.username !== "" ||
      url.password !== "" ||
      url.hash !== ""
    ) {
      context.addIssue({
        code: "custom",
        message: "A destination must be HTTPS and cannot contain credentials or a fragment.",
      });
    }
  });

function hasUniqueValues(values: readonly string[]): boolean {
  return new Set(values).size === values.length;
}

export const paidAdsCanaryProviderScopeSchema = z.strictObject({
  platform: z.literal("META"),
  connection_id: uuidSchema,
  meta_business_id: metaIdSchema,
  ad_account_id: metaIdSchema,
  account_currency: currencySchema,
  currency_minor_unit: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  account_timezone: z.string().trim().min(1).max(100),
  api_version: z.literal(paidAdsCanaryMetaApiVersion),
  credential_revision: z.number().int().positive().max(1_000_000),
  capability_evidence_hash: hashSchema,
  capability_checked_at: utcTimestampSchema,
  account_binding_hash: hashSchema,
});

export const paidAdsCanaryEvidencePinsSchema = z.strictObject({
  ledger_definition_hash: hashSchema,
  decision_evidence_bundle_hash: hashSchema,
  product_context_hash: hashSchema,
  product_memory_snapshot_hash: hashSchema,
  professional_release_hash: hashSchema,
  route_plan_hash: hashSchema,
  measurement_snapshot_id: uuidSchema,
  measurement_snapshot_hash: hashSchema,
  diagnosis_hash: hashSchema,
  planner_proposal_hash: hashSchema,
  quality_assessment_ids: z.array(uuidSchema).min(1).max(20).refine(hasUniqueValues),
  measurement_fresh_until: utcTimestampSchema,
  experiment_analysis_eligible: z.literal(true),
  growth_diagnosis_eligible: z.literal(true),
  attribution_is_incrementality: z.literal(false),
});

export const paidAdsCanaryTargetingSchema = z
  .strictObject({
    countries: z
      .array(z.string().regex(/^[A-Z]{2}$/u))
      .min(1)
      .max(5)
      .refine(hasUniqueValues),
    age_min: z.number().int().min(18).max(65),
    age_max: z.number().int().min(18).max(65),
    gender: z.enum(["ALL", "MEN", "WOMEN"]),
    publisher_platforms: z
      .array(z.enum(["FACEBOOK", "INSTAGRAM"]))
      .min(1)
      .max(2)
      .refine(hasUniqueValues),
    placements: z
      .array(z.enum(["FEED", "STORIES", "REELS"]))
      .min(1)
      .max(3)
      .refine(hasUniqueValues),
    advantage_audience: z.literal(false),
    automatic_placements: z.literal(false),
    custom_audiences: z.literal(false),
    detailed_targeting: z.literal(false),
  })
  .superRefine((value, context) => {
    if (value.age_min > value.age_max) {
      context.addIssue({
        code: "custom",
        path: ["age_min"],
        message: "Minimum age cannot exceed maximum age.",
      });
    }
  });

export const paidAdsCanaryCreativeSchema = z
  .strictObject({
    variant_id: stableReferenceSchema,
    provider_creative_id: metaIdSchema,
    provider_creative_hash: hashSchema,
    ad_name: safeNameSchema,
    destination_url: httpsUrlSchema,
    creative_review_id: uuidSchema,
    creative_review_hash: hashSchema,
    rights_review_id: uuidSchema,
    policy_review_id: uuidSchema,
    reviewed_at: utcTimestampSchema,
    review_expires_at: utcTimestampSchema,
  })
  .superRefine((value, context) => {
    const url = new URL(value.destination_url);
    const requiredParameters = {
      utm_source: "meta",
      utm_medium: "paid_social",
      utm_content: value.variant_id,
    } as const;
    for (const [key, expected] of Object.entries(requiredParameters)) {
      if (url.searchParams.getAll(key).length !== 1 || url.searchParams.get(key) !== expected) {
        context.addIssue({
          code: "custom",
          path: ["destination_url"],
          message: `${key} must appear exactly once and equal ${expected}.`,
        });
      }
    }
    if (Date.parse(value.review_expires_at) <= Date.parse(value.reviewed_at)) {
      context.addIssue({
        code: "custom",
        path: ["review_expires_at"],
        message: "A creative review must expire after it was completed.",
      });
    }
  });

export const paidAdsCanaryBudgetSchema = z
  .strictObject({
    mode: z.literal("LIFETIME_FIXED"),
    total_cap_minor: minorAmountSchema,
    daily_cap_minor: minorAmountSchema,
    hard_stop_minor: minorAmountSchema,
    automatic_scaling: z.literal(false),
    campaign_budget_optimization: z.literal(false),
    bid_strategy: z.literal("LOWEST_COST_WITHOUT_CAP"),
  })
  .superRefine((value, context) => {
    const total = BigInt(value.total_cap_minor);
    const daily = BigInt(value.daily_cap_minor);
    const hardStop = BigInt(value.hard_stop_minor);
    if (daily !== total) {
      context.addIssue({
        code: "custom",
        path: ["daily_cap_minor"],
        message: "The v0.1 daily cap must equal the provider-enforced fixed lifetime cap.",
      });
    }
    if (hardStop > daily || hardStop * 100n > total * 95n) {
      context.addIssue({
        code: "custom",
        path: ["hard_stop_minor"],
        message: "The hard stop must fit the daily cap and leave at least a 5% safety buffer.",
      });
    }
  });

export const paidAdsCanaryMonitoringSchema = z.strictObject({
  poll_interval_minutes: z.literal(5),
  maximum_heartbeat_age_minutes: z.literal(10),
  maximum_consecutive_provider_failures: z.literal(1),
  measurement_health_required: z.literal(true),
  durable_alerting_required: z.literal(true),
  alert_owner_user_id: uuidSchema,
});

const paidAdsCanaryPackageShape = {
  schema_version: z.literal(paidAdsCanarySchemaVersion),
  policy_version: z.literal(paidAdsCanaryPolicyVersion),
  canary_id: uuidSchema,
  canary_token: z.string().regex(/^canary_[a-f0-9]{12}$/u),
  tenant_id: uuidSchema,
  business_id: uuidSchema,
  ledger_experiment_id: uuidSchema,
  proposed_by: uuidSchema,
  proposed_at: utcTimestampSchema,
  evidence_pins: paidAdsCanaryEvidencePinsSchema,
  provider_scope: paidAdsCanaryProviderScopeSchema,
  campaign: z.strictObject({
    name: safeNameSchema,
    tracking_code: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,79}$/u),
    objective: z.literal("OUTCOME_TRAFFIC"),
    buying_type: z.literal("AUCTION"),
    initial_status: z.literal("PAUSED"),
    special_ad_categories: z.array(z.never()).max(0),
  }),
  ad_set: z.strictObject({
    name: safeNameSchema,
    billing_event: z.literal("IMPRESSIONS"),
    optimization_goal: z.literal("LANDING_PAGE_VIEWS"),
    destination_type: z.literal("WEBSITE"),
    initial_status: z.literal("PAUSED"),
    targeting: paidAdsCanaryTargetingSchema,
  }),
  creatives: z.array(paidAdsCanaryCreativeSchema).min(2).max(3),
  budget: paidAdsCanaryBudgetSchema,
  schedule: z.strictObject({
    starts_at: utcTimestampSchema,
    ends_at: utcTimestampSchema,
  }),
  monitoring: paidAdsCanaryMonitoringSchema,
  stop_policy: z.strictObject({
    budget_cap: z.literal(true),
    tracking_failure: z.literal(true),
    approval_revoked_or_expired: z.literal(true),
    credential_invalid: z.literal(true),
    provider_identity_drift: z.literal(true),
    schedule_expired: z.literal(true),
    manual_kill_switch: z.literal(true),
    guardrail_harm: z.literal(true),
    rollback_mode: z.literal("PAUSE_EXACT_CAMPAIGN_ONLY"),
    deletion_authorized: z.literal(false),
  }),
  authority: z.strictObject({
    human_approval_required: z.literal(true),
    provider_creation_before_approval: z.literal(false),
    publish_before_approval: z.literal(false),
    budget_updates_authorized: z.literal(false),
    automatic_scaling_authorized: z.literal(false),
    unrelated_campaign_changes_authorized: z.literal(false),
    global_lesson_promotion_authorized: z.literal(false),
  }),
} as const;

function refinePaidAdsCanaryPackage(
  value: z.infer<typeof paidAdsCanaryPackageInputSchema>,
  context: z.RefinementCtx,
): void {
  const expectedToken = canaryTokenFor(value.canary_id);
  if (value.canary_token !== expectedToken) {
    context.addIssue({
      code: "custom",
      path: ["canary_token"],
      message: "The canary token must be derived from the canary identifier.",
    });
  }
  for (const [path, name] of [
    [["campaign", "name"], value.campaign.name],
    [["ad_set", "name"], value.ad_set.name],
    ...value.creatives.map((creative, index) => [
      ["creatives", index, "ad_name"],
      creative.ad_name,
    ]),
  ] as const) {
    if (!name.includes(value.canary_token)) {
      context.addIssue({
        code: "custom",
        path: [...path],
        message: "Every provider object name must contain the exact canary token.",
      });
    }
  }
  const startsAt = Date.parse(value.schedule.starts_at);
  const endsAt = Date.parse(value.schedule.ends_at);
  const proposedAt = Date.parse(value.proposed_at);
  const capabilityCheckedAt = Date.parse(value.provider_scope.capability_checked_at);
  const expectedAccountBindingHash = metaAccountBindingHash({
    tenant_id: value.tenant_id,
    business_id: value.business_id,
    ...value.provider_scope,
  });
  if (value.provider_scope.account_binding_hash !== expectedAccountBindingHash) {
    context.addIssue({
      code: "custom",
      path: ["provider_scope", "account_binding_hash"],
      message: "The provider scope is not bound to this tenant, business, and Meta account.",
    });
  }
  if (
    endsAt <= startsAt ||
    endsAt - startsAt > paidAdsCanaryMaximumDurationHours * 60 * 60 * 1_000
  ) {
    context.addIssue({
      code: "custom",
      path: ["schedule"],
      message: `A canary must run for more than zero and at most ${paidAdsCanaryMaximumDurationHours} hours.`,
    });
  }
  if (proposedAt > startsAt) {
    context.addIssue({
      code: "custom",
      path: ["proposed_at"],
      message: "A canary must be proposed before its planned start.",
    });
  }
  if (capabilityCheckedAt > proposedAt || proposedAt - capabilityCheckedAt > 60 * 60 * 1_000) {
    context.addIssue({
      code: "custom",
      path: ["provider_scope", "capability_checked_at"],
      message: "Provider capability evidence must be no more than one hour old at proposal time.",
    });
  }
  if (Date.parse(value.evidence_pins.measurement_fresh_until) < startsAt) {
    context.addIssue({
      code: "custom",
      path: ["evidence_pins", "measurement_fresh_until"],
      message: "Measurement evidence must remain fresh through the planned start.",
    });
  }
  const variantIds = value.creatives.map((creative) => creative.variant_id);
  const providerCreativeIds = value.creatives.map((creative) => creative.provider_creative_id);
  if (!hasUniqueValues(variantIds) || !hasUniqueValues(providerCreativeIds)) {
    context.addIssue({
      code: "custom",
      path: ["creatives"],
      message: "Creative variant and provider identifiers must be unique.",
    });
  }
  for (const [index, creative] of value.creatives.entries()) {
    if (Date.parse(creative.reviewed_at) > proposedAt) {
      context.addIssue({
        code: "custom",
        path: ["creatives", index, "reviewed_at"],
        message: "Creative review evidence cannot postdate the proposal.",
      });
    }
    if (Date.parse(creative.review_expires_at) < endsAt) {
      context.addIssue({
        code: "custom",
        path: ["creatives", index, "review_expires_at"],
        message: "Every creative review must remain valid through the canary end.",
      });
    }
    if (
      creative.creative_review_hash !==
      paidAdsCanaryCreativeReviewHash({
        tenant_id: value.tenant_id,
        business_id: value.business_id,
        creative_review_id: creative.creative_review_id,
        rights_review_id: creative.rights_review_id,
        policy_review_id: creative.policy_review_id,
        variant_id: creative.variant_id,
        provider_creative_id: creative.provider_creative_id,
        provider_creative_hash: creative.provider_creative_hash,
        ad_name: creative.ad_name,
        destination_url: creative.destination_url,
        reviewed_at: creative.reviewed_at,
        review_expires_at: creative.review_expires_at,
      })
    ) {
      context.addIssue({
        code: "custom",
        path: ["creatives", index, "creative_review_hash"],
        message: "Creative review evidence must bind the exact approved creative and destination.",
      });
    }
    const url = new URL(creative.destination_url);
    if (
      url.searchParams.getAll("utm_campaign").length !== 1 ||
      url.searchParams.get("utm_campaign") !== value.campaign.tracking_code
    ) {
      context.addIssue({
        code: "custom",
        path: ["creatives", index, "destination_url"],
        message: "utm_campaign must appear exactly once and match the approved tracking code.",
      });
    }
  }
}

export const paidAdsCanaryPackageInputSchema = z
  .strictObject(paidAdsCanaryPackageShape)
  .superRefine(refinePaidAdsCanaryPackage);

export const paidAdsCanaryPackageSchema = z
  .strictObject({ ...paidAdsCanaryPackageShape, package_hash: hashSchema })
  .superRefine((value, context) => refinePaidAdsCanaryPackage(value, context));

export const paidAdsCanaryApprovalRequestSchema = z
  .strictObject({
    approval_id: uuidSchema,
    canary_id: uuidSchema,
    expected_package_hash: hashSchema,
    expires_at: utcTimestampSchema,
    confirmation: z.string().trim().min(1).max(100),
    reason: safeReasonSchema,
    idempotency_key: uuidSchema,
  })
  .superRefine((value, context) => {
    if (value.confirmation !== approvalConfirmationFor(value.expected_package_hash)) {
      context.addIssue({
        code: "custom",
        path: ["confirmation"],
        message: "The typed approval confirmation does not match the package hash.",
      });
    }
  });

export const paidAdsCanaryOperationStateValues = Object.freeze([
  "CLAIMED",
  "SUCCEEDED",
  "FAILED_SAFE",
  "RECONCILIATION_REQUIRED",
] as const);

export const paidAdsCanaryOperationKindValues = Object.freeze([
  "PREFLIGHT_EXACT_SCOPE",
  "VALIDATE_AD_SET",
  "CREATE_PAUSED_CAMPAIGN",
  "CREATE_PAUSED_AD_SET",
  "CREATE_PAUSED_AD",
  "VERIFY_PAUSED_TREE",
  "READ_EXACT_TREE",
  "ACTIVATE_AD",
  "ACTIVATE_AD_SET",
  "ACTIVATE_CAMPAIGN",
  "READ_STATUS_AND_SPEND",
  "PAUSE_CAMPAIGN",
  "VERIFY_CAMPAIGN_PAUSED",
] as const);

export function canaryTokenFor(canaryId: string): string {
  const parsed = uuidSchema.parse(canaryId);
  return `canary_${parsed.replaceAll("-", "").slice(0, 12)}`;
}

export function approvalConfirmationFor(packageHash: string): string {
  return `APPROVE META CANARY ${hashSchema.parse(packageHash).slice(0, 12)}`;
}

export function metaAccountBindingHash(input: {
  readonly tenant_id: string;
  readonly business_id: string;
  readonly connection_id: string;
  readonly meta_business_id: string;
  readonly ad_account_id: string;
  readonly account_currency: string;
  readonly currency_minor_unit: 0 | 1 | 2 | 3;
  readonly account_timezone: string;
  readonly api_version: typeof paidAdsCanaryMetaApiVersion;
  readonly credential_revision: number;
  readonly capability_evidence_hash: string;
}): string {
  return sha256PostgresJsonb({
    schema_version: "paid-ads-canary-account-binding.v0.1",
    tenant_id: uuidSchema.parse(input.tenant_id),
    business_id: uuidSchema.parse(input.business_id),
    connection_id: uuidSchema.parse(input.connection_id),
    meta_business_id: metaIdSchema.parse(input.meta_business_id),
    ad_account_id: metaIdSchema.parse(input.ad_account_id),
    account_currency: currencySchema.parse(input.account_currency),
    currency_minor_unit: input.currency_minor_unit,
    account_timezone: input.account_timezone,
    api_version: input.api_version,
    credential_revision: input.credential_revision,
    capability_evidence_hash: hashSchema.parse(input.capability_evidence_hash),
  });
}

export interface PaidAdsCanaryCreativeReviewEvidence {
  readonly tenant_id: string;
  readonly business_id: string;
  readonly creative_review_id: string;
  readonly rights_review_id: string;
  readonly policy_review_id: string;
  readonly variant_id: string;
  readonly provider_creative_id: string;
  readonly provider_creative_hash: string;
  readonly ad_name: string;
  readonly destination_url: string;
  readonly reviewed_at: string;
  readonly review_expires_at: string;
}

export function paidAdsCanaryCreativeReviewHash(
  input: PaidAdsCanaryCreativeReviewEvidence,
): string {
  return sha256PostgresJsonb({
    schema_version: paidAdsCanaryCreativeReviewSchemaVersion,
    tenant_id: uuidSchema.parse(input.tenant_id),
    business_id: uuidSchema.parse(input.business_id),
    creative_review_id: uuidSchema.parse(input.creative_review_id),
    rights_review_id: uuidSchema.parse(input.rights_review_id),
    policy_review_id: uuidSchema.parse(input.policy_review_id),
    variant_id: stableReferenceSchema.parse(input.variant_id),
    provider_creative_id: metaIdSchema.parse(input.provider_creative_id),
    provider_creative_hash: hashSchema.parse(input.provider_creative_hash),
    ad_name: safeNameSchema.parse(input.ad_name),
    destination_url: httpsUrlSchema.parse(input.destination_url),
    reviewed_at: new Date(utcTimestampSchema.parse(input.reviewed_at)).toISOString(),
    review_expires_at: new Date(utcTimestampSchema.parse(input.review_expires_at)).toISOString(),
  });
}

export type PaidAdsCanaryPackageInput = z.infer<typeof paidAdsCanaryPackageInputSchema>;
export type PaidAdsCanaryPackage = z.infer<typeof paidAdsCanaryPackageSchema>;
export type PaidAdsCanaryState = (typeof paidAdsCanaryStateValues)[number];
export type PaidAdsCanaryOperationKind = (typeof paidAdsCanaryOperationKindValues)[number];
export type PaidAdsCanaryOperationState = (typeof paidAdsCanaryOperationStateValues)[number];
export type PaidAdsCanaryApprovalRequest = z.infer<typeof paidAdsCanaryApprovalRequestSchema>;

export function createPaidAdsCanaryPackage(input: PaidAdsCanaryPackageInput): PaidAdsCanaryPackage {
  const parsed = paidAdsCanaryPackageInputSchema.parse(input);
  const normalized = {
    ...parsed,
    evidence_pins: {
      ...parsed.evidence_pins,
      quality_assessment_ids: [...parsed.evidence_pins.quality_assessment_ids].sort(),
    },
    provider_scope: { ...parsed.provider_scope },
    ad_set: {
      ...parsed.ad_set,
      targeting: {
        ...parsed.ad_set.targeting,
        countries: [...parsed.ad_set.targeting.countries].sort(),
        publisher_platforms: [...parsed.ad_set.targeting.publisher_platforms].sort(),
        placements: [...parsed.ad_set.targeting.placements].sort(),
      },
    },
    creatives: [...parsed.creatives].sort((left, right) =>
      left.variant_id.localeCompare(right.variant_id),
    ),
  };
  const candidate = paidAdsCanaryPackageSchema.parse({
    ...normalized,
    package_hash: sha256PostgresJsonb(normalized),
  });
  return deepFreeze(candidate) as PaidAdsCanaryPackage;
}

export function verifyPaidAdsCanaryPackage(value: unknown): value is PaidAdsCanaryPackage {
  const parsed = paidAdsCanaryPackageSchema.safeParse(value);
  if (!parsed.success) return false;
  const { package_hash: packageHash, ...withoutHash } = parsed.data;
  return packageHash === sha256PostgresJsonb(withoutHash);
}
