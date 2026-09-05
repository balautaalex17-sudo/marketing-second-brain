import "server-only";

import { z } from "zod";

import { createSupabaseServerClient } from "@/lib/supabase/server";

import {
  CanaryControlError,
  createCanaryApprovalService,
  type CanaryApproval,
  type CanaryApprovalPersistencePort,
} from "./approval";

type CanaryApprovalRpcName =
  | "request_paid_ads_canary_approval"
  | "approve_paid_ads_canary"
  | "revoke_paid_ads_canary_approval";

interface CanaryApprovalDatabaseResult {
  readonly data: unknown;
  readonly error: Readonly<{ code?: string; message: string }> | null;
}

export interface CanaryApprovalRpcClient {
  rpc(
    functionName: CanaryApprovalRpcName,
    args: Readonly<Record<string, unknown>>,
  ): PromiseLike<CanaryApprovalDatabaseResult>;
}

const timestampSchema = z.string().refine((value) => Number.isFinite(Date.parse(value)));
const minorSchema = z
  .union([z.string(), z.number().int().nonnegative()])
  .transform((value) => String(value));

const approvalRowSchema = z
  .object({
    id: z.uuid(),
    tenant_id: z.uuid(),
    business_id: z.uuid(),
    canary_id: z.uuid(),
    ledger_experiment_id: z.uuid(),
    expected_package_hash: z.string().regex(/^[a-f0-9]{64}$/u),
    consequential_hash: z.string().regex(/^[a-f0-9]{64}$/u),
    provider_account_id: z.string().regex(/^\d{1,32}$/u),
    provider_business_id: z.string().regex(/^\d{1,32}$/u),
    provider_connection_id: z.uuid(),
    total_budget_minor: minorSchema,
    daily_budget_minor: minorSchema,
    creative_ids: z
      .array(z.string().regex(/^\d{1,32}$/u))
      .min(2)
      .max(3),
    starts_at: timestampSchema,
    ends_at: timestampSchema,
    stop_policy_hash: z.string().regex(/^[a-f0-9]{64}$/u),
    approved_by: z.uuid(),
    approved_role: z.enum(["admin", "owner"]),
    approved_at: timestampSchema,
    expires_at: timestampSchema,
    state: z.enum(["APPROVED", "REVOKED"]),
    approval_hash: z.string().regex(/^[a-f0-9]{64}$/u),
  })
  .passthrough();

function safeDatabaseError(error: Readonly<{ code?: string; message: string }>) {
  return new CanaryControlError(
    error.code === "42501" ? "SPEND_AUTHORITY_DENIED" : "STALE_DECISION_CONTEXT",
    error.code === "42501"
      ? "The current database membership cannot approve this paid canary."
      : "The approval state changed or violates the exact canary contract.",
  );
}

async function callRpc(
  client: CanaryApprovalRpcClient,
  functionName: CanaryApprovalRpcName,
  args: Readonly<Record<string, unknown>>,
): Promise<unknown> {
  const result = await client.rpc(functionName, args);
  if (result.error) throw safeDatabaseError(result.error);
  return result.data;
}

function projectApproval(value: unknown): CanaryApproval {
  const row = approvalRowSchema.parse(value);
  return Object.freeze({
    approval_id: row.id,
    canary_id: row.canary_id,
    tenant_id: row.tenant_id,
    business_id: row.business_id,
    ledger_experiment_id: row.ledger_experiment_id,
    approved_by: row.approved_by,
    approved_role: row.approved_role,
    approved_at: row.approved_at,
    expires_at: row.expires_at,
    expected_package_hash: row.expected_package_hash,
    consequential_hash: row.consequential_hash,
    provider_account_id: row.provider_account_id,
    provider_business_id: row.provider_business_id,
    provider_connection_id: row.provider_connection_id,
    total_budget_minor: row.total_budget_minor,
    daily_budget_minor: row.daily_budget_minor,
    creative_ids: Object.freeze([...row.creative_ids]),
    starts_at: row.starts_at,
    ends_at: row.ends_at,
    stop_policy_hash: row.stop_policy_hash,
    status: row.state,
    approval_hash: row.approval_hash,
  });
}

export function createCanaryApprovalPersistencePort(
  client: CanaryApprovalRpcClient,
): CanaryApprovalPersistencePort {
  const port: CanaryApprovalPersistencePort = {
    async issueApproval(input) {
      return projectApproval(
        await callRpc(client, "approve_paid_ads_canary", {
          p_canary_id: input.request.canary_id,
          p_approval_id: input.request.approval_id,
          p_expected_package_hash: input.request.expected_package_hash,
          p_expires_at: input.request.expires_at,
          p_confirmation: input.request.confirmation,
          p_reason: input.request.reason,
          p_idempotency_key: input.request.idempotency_key,
          p_request_id: crypto.randomUUID(),
        }),
      );
    },

    async revokeApproval(input) {
      return projectApproval(
        await callRpc(client, "revoke_paid_ads_canary_approval", {
          p_approval_id: input.approvalId,
          p_expected_approval_hash: input.expectedApprovalHash,
          p_reason: input.reason,
          p_request_id: input.requestId,
        }),
      );
    },
  };
  return Object.freeze(port);
}

export async function requestCanaryApprovalReview(input: {
  readonly canaryId: string;
  readonly expectedPackageHash: string;
  readonly requestId: string;
  readonly client?: CanaryApprovalRpcClient;
}): Promise<void> {
  const client =
    input.client ?? ((await createSupabaseServerClient()) as unknown as CanaryApprovalRpcClient);
  await callRpc(client, "request_paid_ads_canary_approval", {
    p_canary_id: input.canaryId,
    p_expected_package_hash: input.expectedPackageHash,
    p_request_id: input.requestId,
  });
}

export async function createProductionCanaryApprovalService() {
  const client = (await createSupabaseServerClient()) as unknown as CanaryApprovalRpcClient;
  return createCanaryApprovalService(createCanaryApprovalPersistencePort(client));
}
