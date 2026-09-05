import "server-only";

import { z } from "zod";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";

import {
  paidAdsCanaryPackageSchema,
  paidAdsCanaryOperationKindValues,
  paidAdsCanaryStateValues,
} from "./contracts";
import type { PaidAdsCanaryExecutionRepository, PaidAdsCanaryOperationAuthority } from "./executor";

type PaidAdsCanaryRpcName =
  | "load_paid_ads_canary_run"
  | "load_paid_ads_canary_spend_context"
  | "reserve_paid_ads_canary_spend_authority"
  | "assert_paid_ads_canary_activation_ready"
  | "claim_paid_ads_canary_operation"
  | "assert_paid_ads_canary_operation_execution_authorized"
  | "complete_paid_ads_canary_operation"
  | "fail_paid_ads_canary_operation"
  | "transition_paid_ads_canary_run"
  | "request_paid_ads_canary_stop"
  | "mark_paid_ads_canary_stop_unverified"
  | "confirm_paid_ads_canary_stopped"
  | "mark_paid_ads_canary_reconciliation_required"
  | "record_paid_ads_canary_monitoring_snapshot"
  | "evaluate_paid_ads_canary_heartbeat";

interface PaidAdsCanaryDatabaseResult {
  readonly data: unknown;
  readonly error: Readonly<{ code?: string; message: string }> | null;
}

export interface PaidAdsCanaryRpcClient {
  rpc(
    functionName: PaidAdsCanaryRpcName,
    args: Readonly<Record<string, unknown>>,
  ): PromiseLike<PaidAdsCanaryDatabaseResult>;
}

export class PaidAdsCanaryDatabaseError extends Error {
  readonly code:
    | "SPEND_AUTHORITY_DENIED"
    | "CONCURRENT_MODIFICATION"
    | "IDEMPOTENCY_CONFLICT"
    | "CONTRACT_INVALID"
    | "DATABASE_UNAVAILABLE";

  constructor(code: PaidAdsCanaryDatabaseError["code"], message: string) {
    super(message);
    this.name = "PaidAdsCanaryDatabaseError";
    this.code = code;
  }
}

const hashSchema = z.string().regex(/^[a-f0-9]{64}$/u);
const operationAuthoritySchema = z.enum(["READ_ONLY", "GOVERNED_MUTATION", "EMERGENCY_STOP"]);

const runSchema = z.strictObject({
  run_id: z.uuid(),
  approval_id: z.uuid(),
  approval_expires_at: z.iso.datetime(),
  spend_authority_id: z.uuid(),
  spend_policy_version: z.string().trim().min(1).max(120),
  state: z.enum(paidAdsCanaryStateValues),
  canary: paidAdsCanaryPackageSchema,
  known_objects: z.strictObject({
    campaign_id: z
      .string()
      .regex(/^\d{1,32}$/u)
      .nullable(),
    ad_set_id: z
      .string()
      .regex(/^\d{1,32}$/u)
      .nullable(),
    ad_ids_by_creative_id: z.record(z.string().min(1).max(200), z.string().regex(/^\d{1,32}$/u)),
  }),
});

const spendContextSchema = z.strictObject({
  policy: z.strictObject({
    provider_account_allowlist: z.array(z.string().regex(/^\d{1,32}$/u)).min(1),
    experiment_total_ceiling_minor: z.string().regex(/^[1-9]\d*$/u),
    daily_ceiling_minor: z.string().regex(/^[1-9]\d*$/u),
    campaign_ceiling_minor: z.string().regex(/^[1-9]\d*$/u),
    business_daily_ceiling_minor: z.string().regex(/^[1-9]\d*$/u),
    max_active_canary_campaigns: z.number().int().positive(),
    max_campaign_duration_hours: z.number().int().positive(),
  }),
  usage: z.strictObject({
    experiment_spent_minor: z.string().regex(/^\d+$/u),
    campaign_spent_minor: z.string().regex(/^\d+$/u),
    business_spent_today_minor: z.string().regex(/^\d+$/u),
    active_canary_campaigns: z.number().int().nonnegative(),
  }),
  policy_version: z.string().trim().min(1).max(120),
});

const reservationSchema = z.strictObject({
  spend_authority_id: z.uuid(),
  policy_version: z.string().trim().min(1).max(120),
  package_hash: hashSchema,
  approval_id: z.uuid(),
});

const claimSchema = z.union([
  z.strictObject({
    disposition: z.literal("EXECUTE"),
    operation_id: z.uuid(),
    lease_token: z.uuid(),
  }),
  z.strictObject({
    disposition: z.literal("REPLAY"),
    operation_id: z.uuid(),
    receipt: z.unknown(),
  }),
  z.strictObject({
    disposition: z.literal("BLOCKED"),
    operation_id: z.uuid(),
    reason_code: z.string().trim().min(1).max(120),
  }),
]);

const monitoringDecisionSchema = z.strictObject({
  stop_required: z.boolean(),
  reason_codes: z.array(z.string().regex(/^[A-Z0-9_]{1,120}$/u)).max(20),
});

function databaseFailure(error: Readonly<{ code?: string; message: string }>) {
  if (error.code === "42501") {
    return new PaidAdsCanaryDatabaseError(
      "SPEND_AUTHORITY_DENIED",
      "The database denied the exact canary authority request.",
    );
  }
  if (error.code === "40001" || error.code === "55000") {
    return new PaidAdsCanaryDatabaseError(
      "CONCURRENT_MODIFICATION",
      "The canary state changed and must be reloaded before retrying.",
    );
  }
  if (error.code === "23505") {
    return new PaidAdsCanaryDatabaseError(
      "IDEMPOTENCY_CONFLICT",
      "A canary operation key was reused with different immutable content.",
    );
  }
  if (error.code === "22023" || error.code === "23514") {
    return new PaidAdsCanaryDatabaseError(
      "CONTRACT_INVALID",
      "The canary request violates its database-enforced contract.",
    );
  }
  return new PaidAdsCanaryDatabaseError(
    "DATABASE_UNAVAILABLE",
    "The paid-ads canary database operation could not be completed.",
  );
}

async function callRpc(
  client: PaidAdsCanaryRpcClient,
  functionName: PaidAdsCanaryRpcName,
  args: Readonly<Record<string, unknown>>,
): Promise<unknown> {
  const result = await client.rpc(functionName, args);
  if (result.error) throw databaseFailure(result.error);
  return result.data;
}

export function createPaidAdsCanaryExecutionRepository(
  client: PaidAdsCanaryRpcClient,
): PaidAdsCanaryExecutionRepository {
  const repository: PaidAdsCanaryExecutionRepository = {
    async loadRun(runId) {
      const run = runSchema.parse(
        await callRpc(client, "load_paid_ads_canary_run", { p_run_id: runId }),
      );
      return {
        ...run,
        known_objects: {
          campaign_id: run.known_objects.campaign_id ?? undefined,
          ad_set_id: run.known_objects.ad_set_id ?? undefined,
          ad_ids_by_creative_id: run.known_objects.ad_ids_by_creative_id,
        },
      };
    },

    async loadSpendContext(input) {
      return spendContextSchema.parse(
        await callRpc(client, "load_paid_ads_canary_spend_context", {
          p_run_id: input.runId,
          p_expected_package_hash: input.expectedPackageHash,
          p_expected_approval_id: input.expectedApprovalId,
        }),
      );
    },

    async reserveSpendAuthority(input) {
      return reservationSchema.parse(
        await callRpc(client, "reserve_paid_ads_canary_spend_authority", {
          p_run_id: input.runId,
          p_expected_package_hash: input.expectedPackageHash,
          p_expected_approval_id: input.expectedApprovalId,
          p_expected_account_id: input.expectedAccountId,
          p_expected_policy_version: input.expectedPolicyVersion,
          p_checked_at: input.checkedAt,
        }),
      );
    },

    async assertActivationReady(input) {
      await callRpc(client, "assert_paid_ads_canary_activation_ready", {
        p_run_id: input.runId,
        p_expected_package_hash: input.expectedPackageHash,
        p_expected_approval_id: input.expectedApprovalId,
      });
    },

    async claimOperation(input) {
      const claim = claimSchema.parse(
        await callRpc(client, "claim_paid_ads_canary_operation", {
          p_run_id: input.runId,
          p_kind: z.enum(paidAdsCanaryOperationKindValues).parse(input.kind),
          p_operation_key: input.operationKey,
          p_request_hash: input.requestHash,
          p_request_material: input.requestMaterial,
          p_authority: operationAuthoritySchema.parse(
            input.authority satisfies PaidAdsCanaryOperationAuthority,
          ),
          p_expected_package_hash: input.expectedPackageHash,
          p_expected_approval_id: input.expectedApprovalId,
          p_expected_account_binding_hash: input.expectedAccountBindingHash,
          p_spend_authority_id: input.spendAuthorityId,
          p_spend_policy_version: input.spendPolicyVersion,
          p_checked_at: input.checkedAt,
        }),
      );
      if (claim.disposition === "BLOCKED") {
        throw new PaidAdsCanaryDatabaseError(
          "CONCURRENT_MODIFICATION",
          "A prior consequential provider claim requires reconciliation before retry.",
        );
      }
      return claim;
    },

    async completeOperation(input) {
      await callRpc(client, "complete_paid_ads_canary_operation", {
        p_run_id: input.runId,
        p_operation_id: input.operationId,
        p_lease_token: input.leaseToken,
        p_request_hash: input.requestHash,
        p_receipt: input.receipt,
      });
    },

    async assertOperationExecutionAuthorized(input) {
      await callRpc(client, "assert_paid_ads_canary_operation_execution_authorized", {
        p_run_id: input.runId,
        p_operation_id: input.operationId,
        p_lease_token: input.leaseToken,
        p_request_hash: input.requestHash,
        p_expected_kind: z.enum(paidAdsCanaryOperationKindValues).parse(input.operationKind),
        p_expected_operation_key: input.operationKey,
        p_expected_package_hash: input.expectedPackageHash,
        p_expected_approval_id: input.expectedApprovalId,
        p_expected_account_binding_hash: input.expectedAccountBindingHash,
        p_authority: operationAuthoritySchema.parse(input.authority),
        p_spend_authority_id: input.spendAuthorityId,
        p_spend_policy_version: input.spendPolicyVersion,
        p_checked_at: input.checkedAt,
      });
    },

    async failOperation(input) {
      await callRpc(client, "fail_paid_ads_canary_operation", {
        p_run_id: input.runId,
        p_operation_id: input.operationId,
        p_lease_token: input.leaseToken,
        p_request_hash: input.requestHash,
        p_error_code: input.errorCode,
        p_outcome: input.outcome,
      });
    },

    async transitionRun(input) {
      await callRpc(client, "transition_paid_ads_canary_run", {
        p_run_id: input.runId,
        p_expected_from_state: input.expectedFromState,
        p_to_state: input.toState,
        p_reason_code: input.reasonCode,
        p_evidence_hash: input.evidenceHash,
      });
    },

    async requestStop(input) {
      await callRpc(client, "request_paid_ads_canary_stop", {
        p_run_id: input.runId,
        p_reason_codes: input.reasonCodes,
        p_request_id: input.requestId,
      });
    },

    async markStopUnverified(input) {
      await callRpc(client, "mark_paid_ads_canary_stop_unverified", {
        p_run_id: input.runId,
        p_reason_code: input.reasonCode,
        p_evidence_hash: input.evidenceHash,
      });
    },

    async confirmStopped(input) {
      await callRpc(client, "confirm_paid_ads_canary_stopped", {
        p_run_id: input.runId,
        p_campaign_id: input.campaignId,
        p_pause_receipt_hash: input.pauseReceiptHash,
        p_verification_receipt_hash: input.verificationReceiptHash,
      });
    },

    async markReconciliationRequired(input) {
      await callRpc(client, "mark_paid_ads_canary_reconciliation_required", {
        p_run_id: input.runId,
        p_operation_id: input.operationId,
        p_reason_code: input.reasonCode,
      });
    },

    async recordMonitoringSnapshot(input) {
      return monitoringDecisionSchema.parse(
        await callRpc(client, "record_paid_ads_canary_monitoring_snapshot", {
          p_run_id: input.runId,
          p_monitor_id: input.monitorId,
          p_receipt: input.receipt,
          p_measurement_health: input.measurementHealth,
        }),
      );
    },

    async evaluateHeartbeat(input) {
      return monitoringDecisionSchema.parse(
        await callRpc(client, "evaluate_paid_ads_canary_heartbeat", {
          p_run_id: input.runId,
          p_check_id: input.checkId,
        }),
      );
    },
  };
  return Object.freeze(repository);
}

export function createProductionPaidAdsCanaryExecutionRepository() {
  return createPaidAdsCanaryExecutionRepository(
    createSupabaseAdminClient() as unknown as PaidAdsCanaryRpcClient,
  );
}
