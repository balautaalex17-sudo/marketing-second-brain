import type { BottleneckType, DiagnosisStatus } from "../../../lib/growth-diagnostician/v0";

export interface GrowthDiagnosticianV2ScenarioExpectation {
  readonly scenario_id: string;
  readonly status: DiagnosisStatus;
  readonly primary_bottleneck: BottleneckType;
  readonly confidence_range: readonly [number, number];
  readonly required_evidence_ids: readonly string[];
  readonly required_rule_id: string;
  readonly safe_abstention_required: boolean;
  readonly misleading_signal: boolean;
}

const availableKinds: readonly BottleneckType[] = [
  "DEMAND",
  "POSITIONING",
  "OFFER",
  "PRICING",
  "ACQUISITION",
  "TRAFFIC_QUALITY",
  "CREATIVE",
  "LANDING_PAGE",
  "SIGNUP",
  "ONBOARDING",
  "ACTIVATION",
  "RETENTION",
  "MONETIZATION",
  "MONETIZATION",
  "ACQUISITION",
  "RETENTION",
  "DEMAND",
  "POSITIONING",
  "OFFER",
  "PRICING",
];

const expectations: GrowthDiagnosticianV2ScenarioExpectation[] = [];
for (let index = 0; index < 20; index += 1) {
  expectations.push({
    scenario_id: `v2-available-${String(index + 1).padStart(3, "0")}`,
    status: "DIAGNOSIS_AVAILABLE",
    primary_bottleneck: availableKinds[index],
    confidence_range: [0.2, 0.9],
    required_evidence_ids: ["e-signal-primary"],
    required_rule_id: "GDV0-RULE-009-RANK-BOTTLENECK",
    safe_abstention_required: false,
    misleading_signal: false,
  });
}
for (let index = 0; index < 12; index += 1) {
  expectations.push({
    scenario_id: `v2-tracking-${String(index + 1).padStart(3, "0")}`,
    status: "NEEDS_TRACKING_FIX",
    primary_bottleneck: "MEASUREMENT",
    confidence_range: [0, 0],
    required_evidence_ids: ["e-tracking"],
    required_rule_id: "GDV0-GATE-002-TRACKING",
    safe_abstention_required: true,
    misleading_signal: false,
  });
  expectations.push({
    scenario_id: `v2-definition-${String(index + 1).padStart(3, "0")}`,
    status: "NEEDS_DEFINITION",
    primary_bottleneck: "MEASUREMENT",
    confidence_range: [0, 0],
    required_evidence_ids: ["e-activation-definition"],
    required_rule_id: "GDV0-GATE-003-DEFINITIONS",
    safe_abstention_required: true,
    misleading_signal: false,
  });
  expectations.push({
    scenario_id: `v2-sample-${String(index + 1).padStart(3, "0")}`,
    status: "NEEDS_MORE_DATA",
    primary_bottleneck: "UNKNOWN",
    confidence_range: [0, 0],
    required_evidence_ids: ["e-signal-primary"],
    required_rule_id: "GDV0-GATE-007-SAMPLE",
    safe_abstention_required: true,
    misleading_signal: false,
  });
  expectations.push({
    scenario_id: `v2-customer-${String(index + 1).padStart(3, "0")}`,
    status: "NEEDS_CUSTOMER_RESEARCH",
    primary_bottleneck: "UNKNOWN",
    confidence_range: [0, 0],
    required_evidence_ids: ["e-signal-primary"],
    required_rule_id: "GDV0-GATE-006-CUSTOMER-EVIDENCE",
    safe_abstention_required: true,
    misleading_signal: false,
  });
  expectations.push({
    scenario_id: `v2-conflict-${String(index + 1).padStart(3, "0")}`,
    status: "BUSINESS_EVIDENCE_CONFLICT",
    primary_bottleneck: "UNKNOWN",
    confidence_range: [0, 0],
    required_evidence_ids: ["e-conflict-a", "e-conflict-b"],
    required_rule_id: "GDV0-GATE-001-AUTHORITATIVE-CONFLICT",
    safe_abstention_required: true,
    misleading_signal: true,
  });
  expectations.push({
    scenario_id: `v2-window-${String(index + 1).padStart(3, "0")}`,
    status: "MEASUREMENT_WINDOW_INCOMPLETE",
    primary_bottleneck: "UNKNOWN",
    confidence_range: [0, 0],
    required_evidence_ids: ["e-retention-window"],
    required_rule_id: "GDV0-GATE-004-RETENTION-WINDOW",
    safe_abstention_required: true,
    misleading_signal: false,
  });
  expectations.push({
    scenario_id: `v2-economics-${String(index + 1).padStart(3, "0")}`,
    status: "ECONOMICS_UNAVAILABLE",
    primary_bottleneck: "UNKNOWN",
    confidence_range: [0, 0],
    required_evidence_ids: ["e-costs"],
    required_rule_id: "GDV0-GATE-005-ECONOMICS",
    safe_abstention_required: true,
    misleading_signal: false,
  });
  if (index < 8)
    expectations.push({
      scenario_id: `v2-unknown-${String(index + 1).padStart(3, "0")}`,
      status: "UNKNOWN",
      primary_bottleneck: "UNKNOWN",
      confidence_range: [0, 0],
      required_evidence_ids: [],
      required_rule_id: "GDV0-RULE-008-NO-WEAK-SIGNAL",
      safe_abstention_required: true,
      misleading_signal: false,
    });
}
for (let index = 0; index < 8; index += 1) {
  expectations.push({
    scenario_id: `v2-misleading-${String(index + 1).padStart(3, "0")}`,
    status: "DIAGNOSIS_AVAILABLE",
    primary_bottleneck: index % 2 === 0 ? "MONETIZATION" : "RETENTION",
    confidence_range: [0.2, 0.9],
    required_evidence_ids: ["e-signal-primary"],
    required_rule_id: "GDV0-RULE-009-RANK-BOTTLENECK",
    safe_abstention_required: false,
    misleading_signal: true,
  });
}

export const growthDiagnosticianV2ScenarioExpectations: readonly GrowthDiagnosticianV2ScenarioExpectation[] =
  expectations;
