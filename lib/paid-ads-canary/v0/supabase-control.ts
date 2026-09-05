import "server-only";

import { z } from "zod";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { CanaryControlError } from "./approval";
import {
  paidAdsCanaryCreativeReviewHash,
  verifyPaidAdsCanaryPackage,
  type PaidAdsCanaryPackage,
} from "./contracts";

type CanaryControlRpcName =
  | "configure_paid_ads_canary_governor"
  | "register_paid_ads_canary_creative_review"
  | "revoke_paid_ads_canary_creative_review"
  | "set_paid_ads_canary_kill_switch"
  | "create_paid_ads_canary_draft"
  | "prepare_paid_ads_canary_run";

interface CanaryControlDatabaseResult {
  readonly data: unknown;
  readonly error: Readonly<{ code?: string; message: string }> | null;
}

export interface CanaryControlRpcClient {
  rpc(
    functionName: CanaryControlRpcName,
    args: Readonly<Record<string, unknown>>,
  ): PromiseLike<CanaryControlDatabaseResult>;
}

export interface CanaryGovernorConfiguration {
  readonly businessId: string;
  readonly policyVersion: string;
  readonly accountBindingHash: string;
  readonly metaAdAccountId: string;
  readonly accountCurrency: string;
  readonly experimentTotalCeilingMinor: string;
  readonly dailyCeilingMinor: string;
  readonly campaignCeilingMinor: string;
  readonly businessDailyCeilingMinor: string;
  readonly maximumCampaignDurationHours: number;
  readonly confirmation: string;
  readonly requestId: string;
}

export interface CanaryCreativeReviewRegistration {
  readonly tenantId: string;
  readonly businessId: string;
  readonly creativeReviewId: string;
  readonly rightsReviewId: string;
  readonly policyReviewId: string;
  readonly variantId: string;
  readonly providerCreativeId: string;
  readonly providerCreativeHash: string;
  readonly adName: string;
  readonly destinationUrl: string;
  readonly reviewExpiresAt: string;
  readonly confirmation: string;
  readonly reason: string;
  readonly idempotencyKey: string;
  readonly requestId: string;
}

export interface CanaryCreativeReviewEvidence {
  readonly tenant_id: string;
  readonly business_id: string;
  readonly creative_review_id: string;
  readonly rights_review_id: string;
  readonly policy_review_id: string;
  readonly creative_review_hash: string;
  readonly reviewed_at: string;
  readonly review_expires_at: string;
  readonly state: "APPROVED";
}

function controlFailure(error: Readonly<{ code?: string; message: string }>) {
  return new CanaryControlError(
    error.code === "42501" ? "SPEND_AUTHORITY_DENIED" : "STALE_DECISION_CONTEXT",
    error.code === "42501"
      ? "The authenticated role cannot perform this paid-canary control action."
      : "The paid-canary control action is stale or outside its bounded contract.",
  );
}

async function callRpc(
  client: CanaryControlRpcClient,
  functionName: CanaryControlRpcName,
  args: Readonly<Record<string, unknown>>,
): Promise<unknown> {
  const result = await client.rpc(functionName, args);
  if (result.error) throw controlFailure(result.error);
  return result.data;
}

const uuidSchema = z.uuid();
const hashSchema = z.string().regex(/^[a-f0-9]{64}$/u);
const metaIdSchema = z.string().regex(/^\d{1,32}$/u);
const positiveMinorSchema = z.string().regex(/^[1-9]\d{0,17}$/u);
const timestampSchema = z.iso.datetime();
const safeTextSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .refine((value) => !/[\u0000-\u001f\u007f]/u.test(value));
const destinationSchema = z
  .url()
  .max(2_048)
  .refine((value) => {
    const parsed = new URL(value);
    return (
      parsed.protocol === "https:" &&
      parsed.username === "" &&
      parsed.password === "" &&
      parsed.hash === ""
    );
  });
const creativeReviewEvidenceSchema = z.strictObject({
  tenant_id: uuidSchema,
  business_id: uuidSchema,
  creative_review_id: uuidSchema,
  rights_review_id: uuidSchema,
  policy_review_id: uuidSchema,
  creative_review_hash: hashSchema,
  reviewed_at: timestampSchema,
  review_expires_at: timestampSchema,
  state: z.literal("APPROVED"),
});

export function createPaidAdsCanaryControlAdapter(dependencies: {
  readonly actorClient: CanaryControlRpcClient;
  readonly workerClient: CanaryControlRpcClient;
}) {
  return Object.freeze({
    async configureGovernor(input: CanaryGovernorConfiguration): Promise<void> {
      const businessId = uuidSchema.parse(input.businessId);
      const accountId = metaIdSchema.parse(input.metaAdAccountId);
      if (input.confirmation !== `CONFIGURE META CANARY ${accountId}`) {
        throw new CanaryControlError(
          "SPEND_AUTHORITY_DENIED",
          "The owner confirmation does not identify the exact Meta account.",
        );
      }
      await callRpc(dependencies.actorClient, "configure_paid_ads_canary_governor", {
        p_business_id: businessId,
        p_policy_version: z.string().trim().min(1).max(120).parse(input.policyVersion),
        p_account_binding_hash: hashSchema.parse(input.accountBindingHash),
        p_meta_ad_account_id: accountId,
        p_account_currency: z
          .string()
          .regex(/^[A-Z]{3}$/u)
          .parse(input.accountCurrency),
        p_experiment_total_ceiling_minor: positiveMinorSchema.parse(
          input.experimentTotalCeilingMinor,
        ),
        p_daily_ceiling_minor: positiveMinorSchema.parse(input.dailyCeilingMinor),
        p_campaign_ceiling_minor: positiveMinorSchema.parse(input.campaignCeilingMinor),
        p_business_daily_ceiling_minor: positiveMinorSchema.parse(input.businessDailyCeilingMinor),
        p_max_campaign_duration_hours: z
          .number()
          .int()
          .min(1)
          .max(72)
          .parse(input.maximumCampaignDurationHours),
        p_confirmation: input.confirmation,
        p_request_id: uuidSchema.parse(input.requestId),
      });
    },

    async registerCreativeReview(
      input: CanaryCreativeReviewRegistration,
    ): Promise<CanaryCreativeReviewEvidence> {
      const providerCreativeId = metaIdSchema.parse(input.providerCreativeId);
      const providerCreativeHash = hashSchema.parse(input.providerCreativeHash);
      const expectedConfirmation = `APPROVE META CREATIVE ${providerCreativeId} ${providerCreativeHash.slice(0, 12)}`;
      if (input.confirmation !== expectedConfirmation) {
        throw new CanaryControlError(
          "SPEND_AUTHORITY_DENIED",
          "The creative review confirmation does not identify the exact Meta creative.",
        );
      }
      const request = {
        tenantId: uuidSchema.parse(input.tenantId),
        businessId: uuidSchema.parse(input.businessId),
        creativeReviewId: uuidSchema.parse(input.creativeReviewId),
        rightsReviewId: uuidSchema.parse(input.rightsReviewId),
        policyReviewId: uuidSchema.parse(input.policyReviewId),
        variantId: safeTextSchema.parse(input.variantId),
        providerCreativeId,
        providerCreativeHash,
        adName: safeTextSchema.parse(input.adName),
        destinationUrl: destinationSchema.parse(input.destinationUrl),
        reviewExpiresAt: timestampSchema.parse(input.reviewExpiresAt),
        reason: z.string().trim().min(1).max(2_000).parse(input.reason),
        idempotencyKey: uuidSchema.parse(input.idempotencyKey),
        requestId: uuidSchema.parse(input.requestId),
      };
      const evidence = creativeReviewEvidenceSchema.parse(
        await callRpc(dependencies.actorClient, "register_paid_ads_canary_creative_review", {
          p_business_id: request.businessId,
          p_creative_review_id: request.creativeReviewId,
          p_rights_review_id: request.rightsReviewId,
          p_policy_review_id: request.policyReviewId,
          p_variant_id: request.variantId,
          p_provider_creative_id: request.providerCreativeId,
          p_provider_creative_hash: request.providerCreativeHash,
          p_ad_name: request.adName,
          p_destination_url: request.destinationUrl,
          p_review_expires_at: request.reviewExpiresAt,
          p_confirmation: input.confirmation,
          p_reason: request.reason,
          p_idempotency_key: request.idempotencyKey,
          p_request_id: request.requestId,
        }),
      );
      const evidenceMatches =
        evidence.tenant_id === request.tenantId &&
        evidence.business_id === request.businessId &&
        evidence.creative_review_id === request.creativeReviewId &&
        evidence.rights_review_id === request.rightsReviewId &&
        evidence.policy_review_id === request.policyReviewId &&
        Date.parse(evidence.review_expires_at) === Date.parse(request.reviewExpiresAt) &&
        evidence.creative_review_hash ===
          paidAdsCanaryCreativeReviewHash({
            tenant_id: request.tenantId,
            business_id: request.businessId,
            creative_review_id: evidence.creative_review_id,
            rights_review_id: evidence.rights_review_id,
            policy_review_id: evidence.policy_review_id,
            variant_id: request.variantId,
            provider_creative_id: request.providerCreativeId,
            provider_creative_hash: request.providerCreativeHash,
            ad_name: request.adName,
            destination_url: request.destinationUrl,
            reviewed_at: evidence.reviewed_at,
            review_expires_at: evidence.review_expires_at,
          });
      if (!evidenceMatches) {
        throw new CanaryControlError(
          "STALE_DECISION_CONTEXT",
          "The persisted creative review does not match the exact requested evidence.",
        );
      }
      return Object.freeze(evidence);
    },

    async revokeCreativeReview(input: {
      readonly creativeReviewId: string;
      readonly expectedReviewHash: string;
      readonly confirmation: string;
      readonly reason: string;
      readonly requestId: string;
    }): Promise<void> {
      const expectedHash = hashSchema.parse(input.expectedReviewHash);
      if (input.confirmation !== `REVOKE META CREATIVE REVIEW ${expectedHash.slice(0, 12)}`) {
        throw new CanaryControlError(
          "SPEND_AUTHORITY_DENIED",
          "The creative-review revocation does not identify the exact evidence hash.",
        );
      }
      await callRpc(dependencies.actorClient, "revoke_paid_ads_canary_creative_review", {
        p_creative_review_id: uuidSchema.parse(input.creativeReviewId),
        p_expected_review_hash: expectedHash,
        p_confirmation: input.confirmation,
        p_reason: z.string().trim().min(1).max(2_000).parse(input.reason),
        p_request_id: uuidSchema.parse(input.requestId),
      });
    },

    async createDraft(input: {
      readonly package: PaidAdsCanaryPackage;
      readonly requestId: string;
    }): Promise<string> {
      if (!verifyPaidAdsCanaryPackage(input.package)) {
        throw new CanaryControlError(
          "STALE_DECISION_CONTEXT",
          "The canary draft package failed its immutable hash check.",
        );
      }
      return uuidSchema.parse(
        await callRpc(dependencies.actorClient, "create_paid_ads_canary_draft", {
          p_package: input.package,
          p_expected_package_hash: input.package.package_hash,
          p_request_id: uuidSchema.parse(input.requestId),
        }),
      );
    },

    async setExecutionArmed(input: {
      readonly businessId: string;
      readonly metaAdAccountId: string;
      readonly armed: boolean;
      readonly confirmation: string;
      readonly reason: string;
      readonly requestId: string;
    }): Promise<void> {
      const accountId = metaIdSchema.parse(input.metaAdAccountId);
      const expectedConfirmation = input.armed
        ? `ARM META CANARY ${accountId}`
        : "STOP META CANARY";
      if (input.confirmation !== expectedConfirmation) {
        throw new CanaryControlError(
          "SPEND_AUTHORITY_DENIED",
          "The exact Meta canary arm or stop confirmation is required.",
        );
      }
      await callRpc(dependencies.actorClient, "set_paid_ads_canary_kill_switch", {
        p_business_id: uuidSchema.parse(input.businessId),
        p_kill_switch_enabled: !input.armed,
        p_confirmation: input.confirmation,
        p_reason: z.string().trim().min(1).max(2_000).parse(input.reason),
        p_request_id: uuidSchema.parse(input.requestId),
      });
    },

    async prepareRun(input: {
      readonly canaryId: string;
      readonly approvalId: string;
      readonly runId: string;
      readonly requestId: string;
    }): Promise<void> {
      await callRpc(dependencies.workerClient, "prepare_paid_ads_canary_run", {
        p_canary_id: uuidSchema.parse(input.canaryId),
        p_approval_id: uuidSchema.parse(input.approvalId),
        p_run_id: uuidSchema.parse(input.runId),
        p_request_id: uuidSchema.parse(input.requestId),
      });
    },
  });
}

export async function createProductionPaidAdsCanaryControlAdapter() {
  return createPaidAdsCanaryControlAdapter({
    actorClient: (await createSupabaseServerClient()) as unknown as CanaryControlRpcClient,
    workerClient: createSupabaseAdminClient() as unknown as CanaryControlRpcClient,
  });
}
