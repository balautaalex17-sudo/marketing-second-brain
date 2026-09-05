import { paidAdsCanaryTerminalStateValues, type PaidAdsCanaryState } from "./contracts";

export const paidAdsCanaryStateTransitions = Object.freeze({
  DRAFT: Object.freeze(["APPROVAL_PENDING", "CANCELLED"] as const),
  APPROVAL_PENDING: Object.freeze(["APPROVED", "CANCELLED", "EXPIRED"] as const),
  APPROVED: Object.freeze(["PREFLIGHTED", "CANCELLED", "EXPIRED", "BLOCKED"] as const),
  PREFLIGHTED: Object.freeze([
    "PROVISIONING_PAUSED",
    "STOP_REQUESTED",
    "RECONCILIATION_REQUIRED",
    "BLOCKED",
    "EXPIRED",
  ] as const),
  PROVISIONING_PAUSED: Object.freeze([
    "READY_TO_ACTIVATE",
    "STOP_REQUESTED",
    "RECONCILIATION_REQUIRED",
    "BLOCKED",
  ] as const),
  READY_TO_ACTIVATE: Object.freeze([
    "ACTIVATING",
    "STOP_REQUESTED",
    "RECONCILIATION_REQUIRED",
    "EXPIRED",
  ] as const),
  ACTIVATING: Object.freeze(["RUNNING", "STOP_REQUESTED", "RECONCILIATION_REQUIRED"] as const),
  RUNNING: Object.freeze(["STOP_REQUESTED", "RECONCILIATION_REQUIRED"] as const),
  STOP_REQUESTED: Object.freeze(["STOPPED_VERIFIED", "STOP_UNVERIFIED"] as const),
  STOP_UNVERIFIED: Object.freeze(["STOPPED_VERIFIED", "RECONCILIATION_REQUIRED"] as const),
  STOPPED_VERIFIED: Object.freeze([] as const),
  // An uncertain consequential result remains contained until an exact pause
  // is requested and verified. It must never become an inactive terminal row.
  RECONCILIATION_REQUIRED: Object.freeze(["STOP_REQUESTED"] as const),
  BLOCKED: Object.freeze([] as const),
  EXPIRED: Object.freeze([] as const),
  CANCELLED: Object.freeze([] as const),
}) satisfies Readonly<Record<PaidAdsCanaryState, readonly PaidAdsCanaryState[]>>;

export function isPaidAdsCanaryTerminalState(state: PaidAdsCanaryState): boolean {
  return (paidAdsCanaryTerminalStateValues as readonly PaidAdsCanaryState[]).includes(state);
}

export function canTransitionPaidAdsCanary(
  fromState: PaidAdsCanaryState,
  toState: PaidAdsCanaryState,
): boolean {
  return paidAdsCanaryStateTransitions[fromState].includes(toState as never);
}

export function assertPaidAdsCanaryTransition(
  fromState: PaidAdsCanaryState,
  toState: PaidAdsCanaryState,
): void {
  if (!canTransitionPaidAdsCanary(fromState, toState)) {
    throw new Error(`Paid-ads canary transition ${fromState} -> ${toState} is not allowed.`);
  }
}
