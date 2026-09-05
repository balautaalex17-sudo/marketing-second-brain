import { CanaryControlError } from "./approval";
import { verifyPaidAdsCanaryPackage, type PaidAdsCanaryPackage } from "./contracts";

export interface SpendGovernorPolicy {
  readonly provider_account_allowlist: readonly string[];
  readonly experiment_total_ceiling_minor: string;
  readonly daily_ceiling_minor: string;
  readonly campaign_ceiling_minor: string;
  readonly business_daily_ceiling_minor: string;
  readonly max_active_canary_campaigns: number;
  readonly max_campaign_duration_hours: number;
}

export interface SpendUsage {
  readonly experiment_spent_minor: string;
  readonly campaign_spent_minor: string;
  readonly business_spent_today_minor: string;
  readonly active_canary_campaigns: number;
}

export interface SpendAuthorityReceipt {
  readonly decision: "GRANTED";
  readonly account_id: string;
  readonly total_cap_minor: string;
  readonly daily_cap_minor: string;
  readonly policy_version: string;
  readonly automatic_scaling: false;
}

function deny(message: string): never {
  throw new CanaryControlError("SPEND_AUTHORITY_DENIED", message);
}

function minor(value: string, label: string): bigint {
  if (!/^[0-9]+$/u.test(value)) deny(`${label} must be a canonical non-negative integer.`);
  try {
    return BigInt(value);
  } catch {
    deny(`${label} is not a valid amount.`);
  }
}

function positivePolicyAmount(value: string, label: string): bigint {
  const parsed = minor(value, label);
  if (parsed <= 0n) deny(`${label} must be positive.`);
  return parsed;
}

export function assertSpendAuthority(input: {
  readonly package: PaidAdsCanaryPackage;
  readonly policy: SpendGovernorPolicy;
  readonly usage: SpendUsage;
  readonly policyVersion: string;
}): SpendAuthorityReceipt {
  const packageValue = input.package;
  if (!verifyPaidAdsCanaryPackage(packageValue)) {
    throw new CanaryControlError(
      "STALE_DECISION_CONTEXT",
      "Spend authorization requires an immutable canary package.",
    );
  }
  const accountId = packageValue.provider_scope.ad_account_id;
  if (!input.policy.provider_account_allowlist.includes(accountId)) {
    deny(`Meta account ${accountId} is not on the provider-account allowlist.`);
  }
  if (
    packageValue.budget.automatic_scaling ||
    packageValue.authority.automatic_scaling_authorized
  ) {
    deny("Automatic budget scaling is never authorized for a canary.");
  }
  if (packageValue.authority.budget_updates_authorized) {
    deny("Budget updates are not authorized for a canary.");
  }

  const total = positivePolicyAmount(packageValue.budget.total_cap_minor, "Canary total budget");
  const daily = positivePolicyAmount(packageValue.budget.daily_cap_minor, "Canary daily budget");
  const hardStop = positivePolicyAmount(packageValue.budget.hard_stop_minor, "Canary hard stop");
  const experimentCeiling = positivePolicyAmount(
    input.policy.experiment_total_ceiling_minor,
    "Experiment ceiling",
  );
  const dailyCeiling = positivePolicyAmount(input.policy.daily_ceiling_minor, "Daily ceiling");
  const campaignCeiling = positivePolicyAmount(
    input.policy.campaign_ceiling_minor,
    "Campaign ceiling",
  );
  const businessDailyCeiling = positivePolicyAmount(
    input.policy.business_daily_ceiling_minor,
    "Business daily ceiling",
  );
  if (total > experimentCeiling || total > campaignCeiling || daily > dailyCeiling) {
    deny("The approved canary budget exceeds a configured spend ceiling.");
  }
  if (daily > businessDailyCeiling || hardStop > total) {
    deny("The approved canary budget exceeds a business ceiling or has an invalid hard stop.");
  }

  const starts = Date.parse(packageValue.schedule.starts_at);
  const ends = Date.parse(packageValue.schedule.ends_at);
  const durationHours = (ends - starts) / (60 * 60 * 1_000);
  if (
    !Number.isFinite(starts) ||
    !Number.isFinite(ends) ||
    durationHours <= 0 ||
    durationHours > input.policy.max_campaign_duration_hours
  ) {
    deny("The canary schedule exceeds the configured maximum duration.");
  }
  if (
    input.usage.active_canary_campaigns < 0 ||
    input.usage.active_canary_campaigns >= input.policy.max_active_canary_campaigns
  ) {
    deny("The maximum number of active canary campaigns has been reached.");
  }

  const experimentSpent = minor(input.usage.experiment_spent_minor, "Experiment spend");
  const campaignSpent = minor(input.usage.campaign_spent_minor, "Campaign spend");
  const businessSpentToday = minor(input.usage.business_spent_today_minor, "Business daily spend");
  if (experimentSpent + total > experimentCeiling) {
    deny("This canary would exceed the per-experiment total ceiling.");
  }
  if (campaignSpent + total > campaignCeiling) {
    deny("This canary would exceed the per-campaign ceiling.");
  }
  if (businessSpentToday + daily > businessDailyCeiling) {
    deny("This canary would exceed the per-business daily ceiling.");
  }

  return Object.freeze({
    decision: "GRANTED",
    account_id: accountId,
    total_cap_minor: packageValue.budget.total_cap_minor,
    daily_cap_minor: packageValue.budget.daily_cap_minor,
    policy_version: input.policyVersion,
    automatic_scaling: false,
  });
}

export function assertCanaryBudgetUnchanged(
  approvedPackage: PaidAdsCanaryPackage,
  requestedPackage: PaidAdsCanaryPackage,
): void {
  if (
    !verifyPaidAdsCanaryPackage(approvedPackage) ||
    !verifyPaidAdsCanaryPackage(requestedPackage)
  ) {
    throw new CanaryControlError(
      "STALE_DECISION_CONTEXT",
      "Budget comparison requires two immutable packages.",
    );
  }
  if (
    approvedPackage.package_hash !== requestedPackage.package_hash ||
    approvedPackage.budget.total_cap_minor !== requestedPackage.budget.total_cap_minor ||
    approvedPackage.budget.daily_cap_minor !== requestedPackage.budget.daily_cap_minor ||
    approvedPackage.budget.hard_stop_minor !== requestedPackage.budget.hard_stop_minor
  ) {
    throw new CanaryControlError(
      "STALE_DECISION_CONTEXT",
      "Any consequential budget change invalidates the approval.",
    );
  }
}
