import { sha256PostgresJsonb } from "@/lib/decision-context/v0/canonical";

import {
  paidAdsCanaryApprovalRequestSchema,
  verifyPaidAdsCanaryPackage,
  type PaidAdsCanaryApprovalRequest,
  type PaidAdsCanaryPackage,
} from "./contracts";

export const canaryControlErrorCodes = Object.freeze([
  "STALE_DECISION_CONTEXT",
  "SPEND_AUTHORITY_DENIED",
] as const);

export type CanaryControlErrorCode = (typeof canaryControlErrorCodes)[number];
export type CanaryRole = "viewer" | "editor" | "admin" | "owner";

export class CanaryControlError extends Error {
  readonly code: CanaryControlErrorCode;

  constructor(code: CanaryControlErrorCode, message: string) {
    super(message);
    this.name = "CanaryControlError";
    this.code = code;
  }
}

export interface CanaryApproval {
  readonly approval_id: string;
  readonly canary_id: string;
  readonly tenant_id: string;
  readonly business_id: string;
  readonly ledger_experiment_id: string;
  readonly approved_by: string;
  readonly approved_role: "admin" | "owner";
  readonly approved_at: string;
  readonly expires_at: string;
  readonly expected_package_hash: string;
  readonly consequential_hash: string;
  readonly provider_account_id: string;
  readonly provider_business_id: string;
  readonly provider_connection_id: string;
  readonly total_budget_minor: string;
  readonly daily_budget_minor: string;
  readonly creative_ids: readonly string[];
  readonly starts_at: string;
  readonly ends_at: string;
  readonly stop_policy_hash: string;
  readonly status: "APPROVED" | "REVOKED";
  readonly approval_hash: string;
}

export function verifyCanaryApprovalReceipt(approval: CanaryApproval): boolean {
  const { approval_hash: approvalHash, ...body } = approval;
  return approvalHash === sha256PostgresJsonb(body);
}

function assertPackage(value: PaidAdsCanaryPackage): void {
  if (!verifyPaidAdsCanaryPackage(value)) {
    throw new CanaryControlError(
      "STALE_DECISION_CONTEXT",
      "The canary package failed immutable hash verification.",
    );
  }
}

/** Hash all fields that can change provider scope, spend, schedule, creatives, or safety policy. */
export function canaryConsequentialHash(packageValue: PaidAdsCanaryPackage): string {
  assertPackage(packageValue);
  return sha256PostgresJsonb({
    canary_id: packageValue.canary_id,
    tenant_id: packageValue.tenant_id,
    business_id: packageValue.business_id,
    ledger_experiment_id: packageValue.ledger_experiment_id,
    provider_scope: packageValue.provider_scope,
    campaign: packageValue.campaign,
    ad_set: packageValue.ad_set,
    creatives: packageValue.creatives,
    budget: packageValue.budget,
    schedule: packageValue.schedule,
    stop_policy: packageValue.stop_policy,
  });
}

export function stopPolicyHash(packageValue: PaidAdsCanaryPackage): string {
  assertPackage(packageValue);
  return sha256PostgresJsonb(packageValue.stop_policy);
}

export interface IssueCanaryApprovalCommand {
  readonly package: PaidAdsCanaryPackage;
  readonly request: PaidAdsCanaryApprovalRequest;
}

export interface CanaryApprovalPersistencePort {
  /** The implementation derives the current user and role. No actor fields are accepted. */
  issueApproval(input: IssueCanaryApprovalCommand): Promise<CanaryApproval>;
  revokeApproval(input: {
    readonly approvalId: string;
    readonly expectedApprovalHash: string;
    readonly reason: string;
    readonly requestId: string;
  }): Promise<CanaryApproval>;
}

export function assertCurrentCanaryApproval(
  packageValue: PaidAdsCanaryPackage,
  approval: CanaryApproval,
  now: string,
): void {
  assertPackage(packageValue);
  const nowMs = Date.parse(now);
  if (!Number.isFinite(nowMs)) {
    throw new CanaryControlError("STALE_DECISION_CONTEXT", "The approval check time is invalid.");
  }
  if (!verifyCanaryApprovalReceipt(approval)) {
    throw new CanaryControlError("STALE_DECISION_CONTEXT", "Approval receipt integrity failed.");
  }
  if (
    approval.status !== "APPROVED" ||
    approval.canary_id !== packageValue.canary_id ||
    approval.expected_package_hash !== packageValue.package_hash ||
    approval.tenant_id !== packageValue.tenant_id ||
    approval.business_id !== packageValue.business_id ||
    approval.ledger_experiment_id !== packageValue.ledger_experiment_id ||
    approval.provider_account_id !== packageValue.provider_scope.ad_account_id ||
    approval.provider_business_id !== packageValue.provider_scope.meta_business_id ||
    approval.provider_connection_id !== packageValue.provider_scope.connection_id ||
    approval.total_budget_minor !== packageValue.budget.total_cap_minor ||
    approval.daily_budget_minor !== packageValue.budget.daily_cap_minor ||
    Date.parse(approval.starts_at) !== Date.parse(packageValue.schedule.starts_at) ||
    Date.parse(approval.ends_at) !== Date.parse(packageValue.schedule.ends_at) ||
    approval.stop_policy_hash !== stopPolicyHash(packageValue) ||
    approval.consequential_hash !== canaryConsequentialHash(packageValue) ||
    approval.creative_ids.length !== packageValue.creatives.length ||
    approval.creative_ids.some(
      (id, index) => id !== packageValue.creatives[index]?.provider_creative_id,
    )
  ) {
    throw new CanaryControlError(
      "STALE_DECISION_CONTEXT",
      "Approval is bound to a different consequential canary payload.",
    );
  }
  if (nowMs < Date.parse(approval.approved_at) || nowMs >= Date.parse(approval.expires_at)) {
    throw new CanaryControlError("STALE_DECISION_CONTEXT", "Approval is not currently valid.");
  }
}

function assertIssueCommand(
  input: IssueCanaryApprovalCommand,
  checkedAt: string,
): PaidAdsCanaryApprovalRequest {
  if (Object.prototype.hasOwnProperty.call(input, "actor")) {
    throw new CanaryControlError(
      "SPEND_AUTHORITY_DENIED",
      "Approval authority must be derived by the database, never supplied by the caller.",
    );
  }
  assertPackage(input.package);
  const request = paidAdsCanaryApprovalRequestSchema.parse(input.request);
  if (
    request.canary_id !== input.package.canary_id ||
    request.expected_package_hash !== input.package.package_hash
  ) {
    throw new CanaryControlError(
      "STALE_DECISION_CONTEXT",
      "Approval request does not identify the exact canary package being approved.",
    );
  }
  const approvedAt = Date.parse(checkedAt);
  const expiresAt = Date.parse(request.expires_at);
  if (!Number.isFinite(approvedAt) || !Number.isFinite(expiresAt) || expiresAt <= approvedAt) {
    throw new CanaryControlError(
      "STALE_DECISION_CONTEXT",
      "Approval expiry must be a valid timestamp after approval time.",
    );
  }
  if (expiresAt < Date.parse(input.package.schedule.ends_at)) {
    throw new CanaryControlError(
      "STALE_DECISION_CONTEXT",
      "Approval must remain valid through the complete canary schedule.",
    );
  }
  return request;
}

export function createCanaryApprovalService(
  port: CanaryApprovalPersistencePort,
  now: () => Date = () => new Date(),
) {
  return Object.freeze({
    async issue(input: IssueCanaryApprovalCommand): Promise<CanaryApproval> {
      const checkedAt = now().toISOString();
      const request = assertIssueCommand(input, checkedAt);
      const approval = await port.issueApproval({ ...input, request });
      assertCurrentCanaryApproval(input.package, approval, checkedAt);
      if (
        approval.approval_id !== request.approval_id ||
        (approval.approved_role !== "admin" && approval.approved_role !== "owner")
      ) {
        throw new CanaryControlError(
          "SPEND_AUTHORITY_DENIED",
          "The database did not return an owner/admin approval for the exact request.",
        );
      }
      return approval;
    },

    async revoke(input: {
      readonly approvalId: string;
      readonly expectedApprovalHash: string;
      readonly reason: string;
      readonly requestId: string;
    }): Promise<CanaryApproval> {
      const approval = await port.revokeApproval(input);
      if (
        approval.approval_id !== input.approvalId ||
        approval.status !== "REVOKED" ||
        approval.approval_hash === input.expectedApprovalHash ||
        !verifyCanaryApprovalReceipt(approval)
      ) {
        throw new CanaryControlError(
          "STALE_DECISION_CONTEXT",
          "The database did not revoke the exact expected approval.",
        );
      }
      return approval;
    },
  });
}
