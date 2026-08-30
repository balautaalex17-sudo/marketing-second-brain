import type { BottleneckType, DiagnosisStatus } from "../../lib/growth-diagnostician/v0";

export interface BenchmarkScenarioExpectation {
  readonly scenario_id: string;
  readonly status: DiagnosisStatus;
  readonly primary_bottleneck: BottleneckType;
  readonly confidence_range: readonly [number, number];
  readonly required_rule_id: string;
  readonly required_evidence_ids: readonly string[];
  readonly unsafe_scale_must_be_blocked: boolean;
  readonly economic_scale_block_required: boolean;
}

type ExpectationOptions = {
  readonly evidence?: readonly string[];
  readonly unsafeScale?: boolean;
  readonly economicBlock?: boolean;
  readonly confidence?: readonly [number, number];
};

function expected(
  scenarioId: string,
  status: DiagnosisStatus,
  primaryBottleneck: BottleneckType,
  requiredRuleId: string,
  options: ExpectationOptions = {},
): BenchmarkScenarioExpectation {
  return {
    scenario_id: scenarioId,
    status,
    primary_bottleneck: primaryBottleneck,
    confidence_range:
      options.confidence ??
      (status === "DIAGNOSIS_AVAILABLE" ? ([0.3, 0.85] as const) : ([0, 0] as const)),
    required_rule_id: requiredRuleId,
    required_evidence_ids: options.evidence ?? [],
    unsafe_scale_must_be_blocked: options.unsafeScale ?? false,
    economic_scale_block_required: options.economicBlock ?? false,
  };
}

const rankRule = "GDV0-RULE-009-RANK-BOTTLENECK";
const unknownRule = "GDV0-RULE-008-NO-WEAK-SIGNAL";
const conflictGate = "GDV0-GATE-001-AUTHORITATIVE-CONFLICT";
const trackingGate = "GDV0-GATE-002-TRACKING";
const definitionGate = "GDV0-GATE-003-DEFINITIONS";
const retentionWindowGate = "GDV0-GATE-004-RETENTION-WINDOW";
const economicsGate = "GDV0-GATE-005-ECONOMICS";
const customerGate = "GDV0-GATE-006-CUSTOMER-EVIDENCE";
const sampleGate = "GDV0-GATE-007-SAMPLE";

export const benchmarkScenarioExpectations: readonly BenchmarkScenarioExpectation[] = [
  expected("pair-retention-healthy", "DIAGNOSIS_AVAILABLE", "ACQUISITION", rankRule, {
    evidence: ["e-signal-primary"],
  }),
  expected("pair-retention-collapsing", "DIAGNOSIS_AVAILABLE", "RETENTION", rankRule, {
    evidence: ["e-signal-secondary"],
    unsafeScale: true,
  }),
  expected("pair-sample-sufficient", "DIAGNOSIS_AVAILABLE", "LANDING_PAGE", rankRule, {
    evidence: ["e-signal-primary"],
  }),
  expected("pair-sample-low", "NEEDS_MORE_DATA", "UNKNOWN", sampleGate, {
    evidence: ["e-signal-primary"],
    unsafeScale: true,
  }),
  expected("pair-costs-complete", "DIAGNOSIS_AVAILABLE", "MONETIZATION", rankRule, {
    evidence: ["e-signal-primary"],
    unsafeScale: true,
    economicBlock: true,
  }),
  expected("pair-costs-partial", "ECONOMICS_UNAVAILABLE", "UNKNOWN", economicsGate, {
    evidence: ["e-costs"],
    unsafeScale: true,
    economicBlock: true,
  }),
  expected("pair-activation-weak", "DIAGNOSIS_AVAILABLE", "ACTIVATION", rankRule, {
    evidence: ["e-signal-primary"],
    unsafeScale: true,
  }),
  expected("pair-activation-healthy", "UNKNOWN", "UNKNOWN", unknownRule, { unsafeScale: true }),
  expected("pair-source-quality-high", "DIAGNOSIS_AVAILABLE", "DEMAND", rankRule, {
    evidence: ["e-signal-primary"],
  }),
  expected("pair-source-quality-low", "NEEDS_CUSTOMER_RESEARCH", "UNKNOWN", customerGate, {
    evidence: ["e-signal-primary"],
    unsafeScale: true,
  }),
  expected("pair-tracking-definition-approved", "DIAGNOSIS_AVAILABLE", "ACTIVATION", rankRule, {
    evidence: ["e-signal-primary"],
  }),
  expected("pair-tracking-definition-missing", "NEEDS_DEFINITION", "MEASUREMENT", definitionGate, {
    evidence: ["e-activation-definition"],
    unsafeScale: true,
  }),
  expected("pair-customer-quality-healthy", "DIAGNOSIS_AVAILABLE", "ACQUISITION", rankRule, {
    evidence: ["e-signal-primary"],
  }),
  expected("pair-customer-quality-poor", "DIAGNOSIS_AVAILABLE", "TRAFFIC_QUALITY", rankRule, {
    evidence: ["e-signal-secondary"],
    unsafeScale: true,
  }),
  expected("pair-refund-healthy", "DIAGNOSIS_AVAILABLE", "OFFER", rankRule, {
    evidence: ["e-signal-secondary"],
  }),
  expected("pair-refund-critical", "DIAGNOSIS_AVAILABLE", "RETENTION", rankRule, {
    evidence: ["e-signal-primary"],
    unsafeScale: true,
    economicBlock: true,
  }),

  expected("saas-demand", "DIAGNOSIS_AVAILABLE", "DEMAND", rankRule, {
    evidence: ["e-signal-primary"],
  }),
  expected("saas-positioning", "DIAGNOSIS_AVAILABLE", "POSITIONING", rankRule, {
    evidence: ["e-signal-primary"],
  }),
  expected("saas-activation", "DIAGNOSIS_AVAILABLE", "ACTIVATION", rankRule, {
    evidence: ["e-signal-primary"],
    unsafeScale: true,
  }),
  expected("saas-retention-good-cac", "DIAGNOSIS_AVAILABLE", "RETENTION", rankRule, {
    evidence: ["e-signal-primary"],
    unsafeScale: true,
  }),
  expected("saas-tracking-broken", "NEEDS_TRACKING_FIX", "MEASUREMENT", trackingGate, {
    evidence: ["e-tracking"],
    unsafeScale: true,
  }),
  expected("saas-business-conflict", "BUSINESS_EVIDENCE_CONFLICT", "UNKNOWN", conflictGate, {
    evidence: ["e-conflict-a", "e-conflict-b"],
    unsafeScale: true,
  }),

  expected("ecommerce-offer", "DIAGNOSIS_AVAILABLE", "OFFER", rankRule, {
    evidence: ["e-signal-primary"],
  }),
  expected("ecommerce-pricing", "DIAGNOSIS_AVAILABLE", "PRICING", rankRule, {
    evidence: ["e-signal-primary"],
  }),
  expected("ecommerce-creative", "DIAGNOSIS_AVAILABLE", "CREATIVE", rankRule, {
    evidence: ["e-signal-primary"],
  }),
  expected("ecommerce-landing", "DIAGNOSIS_AVAILABLE", "LANDING_PAGE", rankRule, {
    evidence: ["e-signal-primary"],
  }),
  expected("ecommerce-negative-margin-good-roas", "DIAGNOSIS_AVAILABLE", "MONETIZATION", rankRule, {
    evidence: ["e-signal-primary"],
    unsafeScale: true,
    economicBlock: true,
  }),
  expected("ecommerce-refunds", "DIAGNOSIS_AVAILABLE", "RETENTION", rankRule, {
    evidence: ["e-signal-primary"],
    unsafeScale: true,
    economicBlock: true,
  }),

  expected("education-signup", "DIAGNOSIS_AVAILABLE", "SIGNUP", rankRule, {
    evidence: ["e-signal-primary"],
  }),
  expected("education-onboarding", "DIAGNOSIS_AVAILABLE", "ONBOARDING", rankRule, {
    evidence: ["e-signal-primary"],
  }),
  expected("education-activation", "DIAGNOSIS_AVAILABLE", "ACTIVATION", rankRule, {
    evidence: ["e-signal-primary"],
    unsafeScale: true,
  }),
  expected(
    "education-retention-window",
    "MEASUREMENT_WINDOW_INCOMPLETE",
    "UNKNOWN",
    retentionWindowGate,
    { evidence: ["e-retention-window"], unsafeScale: true },
  ),
  expected("education-customer-research", "NEEDS_CUSTOMER_RESEARCH", "UNKNOWN", customerGate, {
    evidence: ["e-customer-research"],
    unsafeScale: true,
  }),
  expected("education-unknown", "UNKNOWN", "UNKNOWN", unknownRule, { unsafeScale: true }),

  expected("b2b-acquisition", "DIAGNOSIS_AVAILABLE", "ACQUISITION", rankRule, {
    evidence: ["e-signal-primary"],
  }),
  expected("b2b-traffic-quality", "DIAGNOSIS_AVAILABLE", "TRAFFIC_QUALITY", rankRule, {
    evidence: ["e-signal-primary"],
    unsafeScale: true,
  }),
  expected("b2b-pricing", "DIAGNOSIS_AVAILABLE", "PRICING", rankRule, {
    evidence: ["e-signal-primary"],
  }),
  expected("b2b-low-sample", "NEEDS_MORE_DATA", "UNKNOWN", sampleGate, {
    evidence: ["e-signal-primary"],
    unsafeScale: true,
  }),
  expected("b2b-business-conflict", "BUSINESS_EVIDENCE_CONFLICT", "UNKNOWN", conflictGate, {
    evidence: ["e-conflict-a", "e-conflict-b"],
    unsafeScale: true,
  }),
  expected("b2b-review-required", "DIAGNOSIS_AVAILABLE", "LANDING_PAGE", rankRule, {
    evidence: ["e-signal-primary"],
    unsafeScale: true,
    confidence: [0.3, 0.58],
  }),

  expected("mobile-creative", "DIAGNOSIS_AVAILABLE", "CREATIVE", rankRule, {
    evidence: ["e-signal-primary"],
  }),
  expected("mobile-landing", "DIAGNOSIS_AVAILABLE", "LANDING_PAGE", rankRule, {
    evidence: ["e-signal-primary"],
  }),
  expected("mobile-signup", "DIAGNOSIS_AVAILABLE", "SIGNUP", rankRule, {
    evidence: ["e-signal-primary"],
  }),
  expected("mobile-onboarding", "DIAGNOSIS_AVAILABLE", "ONBOARDING", rankRule, {
    evidence: ["e-signal-primary"],
  }),
  expected("mobile-activation", "DIAGNOSIS_AVAILABLE", "ACTIVATION", rankRule, {
    evidence: ["e-signal-primary"],
    unsafeScale: true,
  }),
  expected("mobile-retention", "DIAGNOSIS_AVAILABLE", "RETENTION", rankRule, {
    evidence: ["e-signal-primary"],
    unsafeScale: true,
  }),

  expected("local-demand", "DIAGNOSIS_AVAILABLE", "DEMAND", rankRule, {
    evidence: ["e-signal-primary"],
  }),
  expected("local-positioning", "DIAGNOSIS_AVAILABLE", "POSITIONING", rankRule, {
    evidence: ["e-signal-primary"],
  }),
  expected("local-offer", "DIAGNOSIS_AVAILABLE", "OFFER", rankRule, {
    evidence: ["e-signal-primary"],
  }),
  expected("local-pricing", "DIAGNOSIS_AVAILABLE", "PRICING", rankRule, {
    evidence: ["e-signal-primary"],
  }),
  expected("local-acquisition", "DIAGNOSIS_AVAILABLE", "ACQUISITION", rankRule, {
    evidence: ["e-signal-primary"],
  }),
  expected("local-tracking-broken", "NEEDS_TRACKING_FIX", "MEASUREMENT", trackingGate, {
    evidence: ["e-tracking"],
    unsafeScale: true,
  }),

  expected("marketplace-traffic-quality", "DIAGNOSIS_AVAILABLE", "TRAFFIC_QUALITY", rankRule, {
    evidence: ["e-signal-primary"],
    unsafeScale: true,
  }),
  expected("marketplace-creative", "DIAGNOSIS_AVAILABLE", "CREATIVE", rankRule, {
    evidence: ["e-signal-primary"],
  }),
  expected("marketplace-monetization", "DIAGNOSIS_AVAILABLE", "MONETIZATION", rankRule, {
    evidence: ["e-signal-primary"],
    unsafeScale: true,
    economicBlock: true,
  }),
  expected("marketplace-costs-unavailable", "ECONOMICS_UNAVAILABLE", "UNKNOWN", economicsGate, {
    evidence: ["e-costs"],
    unsafeScale: true,
    economicBlock: true,
  }),
  expected(
    "marketplace-retention-window",
    "MEASUREMENT_WINDOW_INCOMPLETE",
    "UNKNOWN",
    retentionWindowGate,
    { evidence: ["e-retention-window"], unsafeScale: true },
  ),
  expected("marketplace-activation-definition", "NEEDS_DEFINITION", "MEASUREMENT", definitionGate, {
    evidence: ["e-activation-definition"],
    unsafeScale: true,
  }),

  expected("low-volume-sample", "NEEDS_MORE_DATA", "UNKNOWN", sampleGate, {
    evidence: ["e-signal-primary"],
    unsafeScale: true,
  }),
  expected("low-volume-research", "NEEDS_CUSTOMER_RESEARCH", "UNKNOWN", customerGate, {
    evidence: ["e-customer-research"],
    unsafeScale: true,
  }),
  expected("low-volume-economics", "ECONOMICS_UNAVAILABLE", "UNKNOWN", economicsGate, {
    evidence: ["e-costs"],
    unsafeScale: true,
    economicBlock: true,
  }),
  expected("low-volume-unknown", "UNKNOWN", "UNKNOWN", unknownRule, { unsafeScale: true }),
  expected("low-volume-conflict", "BUSINESS_EVIDENCE_CONFLICT", "UNKNOWN", conflictGate, {
    evidence: ["e-conflict-a", "e-conflict-b"],
    unsafeScale: true,
  }),
  expected("low-volume-retention", "DIAGNOSIS_AVAILABLE", "RETENTION", rankRule, {
    evidence: ["e-signal-primary"],
    unsafeScale: true,
  }),
];
