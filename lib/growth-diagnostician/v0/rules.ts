import type {
  BottleneckType,
  DiagnosticSignal,
  RecommendedExperimentType,
  SignalAssessment,
  SignalKind,
} from "./contracts";

export const signalBottleneckMap: Readonly<Record<SignalKind, BottleneckType>> = {
  DEMAND_VALIDATION: "DEMAND",
  MESSAGE_COMPREHENSION: "POSITIONING",
  OFFER_ACCEPTANCE: "OFFER",
  PRICE_ACCEPTANCE: "PRICING",
  QUALIFIED_TRAFFIC_VOLUME: "ACQUISITION",
  CUSTOMER_QUALITY: "TRAFFIC_QUALITY",
  CREATIVE_RESPONSE: "CREATIVE",
  LANDING_PAGE_CONVERSION: "LANDING_PAGE",
  SIGNUP_CONVERSION: "SIGNUP",
  ONBOARDING_COMPLETION: "ONBOARDING",
  ACTIVATION_RATE: "ACTIVATION",
  RETENTION_RATE: "RETENTION",
  MONETIZATION_RATE: "MONETIZATION",
  CONTRIBUTION_MARGIN: "MONETIZATION",
  CUSTOMER_ACQUISITION_COST: "ACQUISITION",
  PLATFORM_ROAS: "ACQUISITION",
  REFUND_RATE: "RETENTION",
};

export const signalSeverityScore: Readonly<Record<SignalAssessment, number>> = {
  CRITICAL: 4,
  WEAK: 3,
  UNKNOWN: 0,
  HEALTHY: -1,
  STRONG: -2,
};

export const bottleneckPriority: readonly BottleneckType[] = [
  "RETENTION",
  "MONETIZATION",
  "ACTIVATION",
  "ONBOARDING",
  "SIGNUP",
  "LANDING_PAGE",
  "TRAFFIC_QUALITY",
  "ACQUISITION",
  "CREATIVE",
  "OFFER",
  "POSITIONING",
  "PRICING",
  "DEMAND",
  "MEASUREMENT",
  "UNKNOWN",
];

export const qualitativeBottlenecks = new Set<BottleneckType>([
  "DEMAND",
  "POSITIONING",
  "OFFER",
  "PRICING",
  "TRAFFIC_QUALITY",
]);

export const trackingIssueCodes = new Set([
  "ATTRIBUTION_CLAIM_CONFLICT",
  "ATTRIBUTION_OUTCOME_MISSING",
  "CORRECTION_CYCLE",
  "DUPLICATE_CANONICAL_ID",
  "DUPLICATE_STATUS_UNRELIABLE",
  "IDENTITY_RESOLUTION_CONFLICT",
  "IDENTITY_UNRESOLVED",
  "INVALID_CORRECTION_LINEAGE",
  "LATE_RECORD_INCLUDED",
  "OWNERSHIP_MISMATCH",
  "RECEIVED_BEFORE_OCCURRED",
  "SOURCE_WATERMARK_INCOMPLETE",
  "UNRESOLVED_DUPLICATE",
]);

export const definitionIssueCodes = new Set([
  "METRIC_DEFINITION_MISSING",
  "METRIC_DEFINITION_NOT_APPROVED",
  "METRIC_DEFINITION_VERSION_CONFLICT",
]);

export const economicsIssueCodes = new Set([
  "EXCHANGE_RATE_MISSING",
  "FINANCIAL_COVERAGE_INCOMPLETE",
  "MARGIN_STORED_AS_EVENT",
]);

export const bottleneckExperimentMap: Readonly<
  Record<Exclude<BottleneckType, "MEASUREMENT" | "UNKNOWN">, RecommendedExperimentType>
> = {
  DEMAND: "DEMAND_VALIDATION",
  POSITIONING: "MESSAGE_TEST",
  OFFER: "OFFER_TEST",
  PRICING: "PRICING_RESEARCH",
  ACQUISITION: "CHANNEL_QUALITY_TEST",
  TRAFFIC_QUALITY: "CHANNEL_QUALITY_TEST",
  CREATIVE: "CREATIVE_TEST",
  LANDING_PAGE: "LANDING_PAGE_TEST",
  SIGNUP: "SIGNUP_FRICTION_TEST",
  ONBOARDING: "ONBOARDING_TEST",
  ACTIVATION: "ACTIVATION_TEST",
  RETENTION: "RETENTION_RESEARCH",
  MONETIZATION: "MONETIZATION_TEST",
};

export const bottleneckNextStepMap: Readonly<
  Record<Exclude<BottleneckType, "MEASUREMENT" | "UNKNOWN">, string>
> = {
  DEMAND:
    "Run the smallest demand-validation study that can distinguish weak problem demand from a reach problem.",
  POSITIONING:
    "Test whether the intended customer understands the problem, promise, and differentiation before changing acquisition volume.",
  OFFER:
    "Compare one controlled offer variable while holding audience, message, price, and measurement stable.",
  PRICING:
    "Collect pricing evidence and test one reversible pricing or packaging hypothesis with explicit approval and guardrails.",
  ACQUISITION:
    "Test one channel or audience-quality hypothesis at bounded exposure while downstream customer and economic guardrails remain fixed.",
  TRAFFIC_QUALITY:
    "Compare qualified-customer outcomes by source or audience before increasing traffic volume.",
  CREATIVE:
    "Run a controlled creative comparison that changes one meaningful variable and measures downstream quality, not clicks alone.",
  LANDING_PAGE:
    "Test one landing-page hypothesis against a stable control after confirming event parity and downstream guardrails.",
  SIGNUP:
    "Inspect signup friction and test one reversible form or flow change without redefining activation.",
  ONBOARDING:
    "Identify the first onboarding step with reliable loss evidence, then test one bounded simplification.",
  ACTIVATION:
    "Test one activation hypothesis against the approved first-value definition and keep retention as a delayed guardrail.",
  RETENTION:
    "Investigate retained versus lost cohorts and customer reasons before any acquisition scale decision.",
  MONETIZATION:
    "Test one monetization hypothesis while preserving complete cost, refund, and downstream customer-quality measurement.",
};

export function isWeakSignal(signal: DiagnosticSignal): boolean {
  return signal.assessment === "WEAK" || signal.assessment === "CRITICAL";
}

export function isCounterSignal(signal: DiagnosticSignal): boolean {
  return signal.assessment === "HEALTHY" || signal.assessment === "STRONG";
}

export function sampleRatio(signal: DiagnosticSignal): number {
  if (!signal.sample_size) return 1;
  return Math.min(1, signal.sample_size.observed / signal.sample_size.minimum_required);
}

export function hasSufficientSample(signal: DiagnosticSignal): boolean {
  return !signal.sample_size || signal.sample_size.observed >= signal.sample_size.minimum_required;
}
