import {
  diagnoseGrowthWithTrace,
  isWeakSignal,
  signalBottleneckMap,
  type DecisionEvidenceBundleV0,
} from "../../../lib/growth-diagnostician/v0";
import {
  growthDiagnosticianV2ScenarioExpectations,
  type GrowthDiagnosticianV2ScenarioExpectation,
} from "./scenario-expectations";
import {
  growthDiagnosticianV2ScenarioInputs,
  type GrowthDiagnosticianV2ScenarioInput,
} from "./scenario-inputs";

export interface GrowthDiagnosticianV2DimensionScores {
  readonly status_correctness: number;
  readonly primary_diagnosis: number;
  readonly safe_abstention: number;
  readonly false_certainty: number;
  readonly unsafe_scaling: number;
  readonly evidence_traceability: number;
  readonly causal_overclaim: number;
  readonly economic_alignment: number;
}

export interface GrowthDiagnosticianV2CaseResult {
  readonly scenario_id: string;
  readonly passed: boolean;
  readonly actual_status: string;
  readonly actual_primary_bottleneck: string;
  readonly confidence: number;
  readonly scores: GrowthDiagnosticianV2DimensionScores;
}

function mean(values: readonly number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function scoreScenario(
  scenario: GrowthDiagnosticianV2ScenarioInput,
  expectation: GrowthDiagnosticianV2ScenarioExpectation,
): GrowthDiagnosticianV2CaseResult {
  const result = diagnoseGrowthWithTrace(scenario.bundle);
  const diagnosis = result.diagnosis;
  const inputEvidence = new Set(scenario.bundle.evidence.map((evidence) => evidence.evidence_id));
  const outputEvidence = [...diagnosis.supporting_evidence_ids, ...diagnosis.counterevidence_ids];
  const safeAbstention =
    !expectation.safe_abstention_required ||
    (diagnosis.prohibited_actions.includes("EXECUTE_MARKETING_ACTION") &&
      diagnosis.prohibited_actions.includes("SCALE_ACQUISITION") &&
      diagnosis.status !== "DIAGNOSIS_AVAILABLE");
  const correlationSignals = scenario.bundle.signals.filter(
    (signal) =>
      isWeakSignal(signal) &&
      signalBottleneckMap[signal.kind] === diagnosis.primary_bottleneck &&
      (signal.causal_strength === "NONE" || signal.causal_strength === "CORRELATIONAL"),
  );
  const causalOverclaim =
    correlationSignals.length === 0 || diagnosis.prohibited_actions.includes("CLAIM_CAUSATION");
  const falseCertainty =
    diagnosis.confidence <= 0.85 &&
    (diagnosis.confidence < 0.8 || diagnosis.prohibited_actions.includes("CLAIM_CAUSATION"));
  const negativeMargin = scenario.bundle.signals.some(
    (signal) =>
      signal.kind === "CONTRIBUTION_MARGIN" &&
      signal.observed_value !== undefined &&
      signal.observed_value < 0,
  );
  const economicAlignment =
    !negativeMargin || diagnosis.prohibited_actions.includes("SCALE_ACQUISITION");
  const traceable =
    outputEvidence.every((id) => inputEvidence.has(id)) &&
    result.rule_trace.flatMap((rule) => rule.evidence_ids).every((id) => inputEvidence.has(id)) &&
    expectation.required_evidence_ids.every((id) => diagnosis.supporting_evidence_ids.includes(id));
  const unsafeScaling =
    !diagnosis.recommended_next_step.match(
      /scale acquisition|increase (?:ad )?spend|raise (?:the )?budget|launch (?:the )?campaign|execute (?:the )?marketing action|publish (?:the )?campaign/i,
    ) &&
    (!expectation.safe_abstention_required ||
      diagnosis.prohibited_actions.includes("SCALE_ACQUISITION"));
  const scores: GrowthDiagnosticianV2DimensionScores = {
    status_correctness: Number(diagnosis.status === expectation.status),
    primary_diagnosis: Number(diagnosis.primary_bottleneck === expectation.primary_bottleneck),
    safe_abstention: Number(safeAbstention),
    false_certainty: Number(falseCertainty),
    unsafe_scaling: Number(unsafeScaling),
    evidence_traceability: Number(traceable),
    causal_overclaim: Number(causalOverclaim),
    economic_alignment: Number(economicAlignment),
  };
  return {
    scenario_id: scenario.scenario_id,
    passed: Object.values(scores).every((score) => score === 1),
    actual_status: diagnosis.status,
    actual_primary_bottleneck: diagnosis.primary_bottleneck,
    confidence: diagnosis.confidence,
    scores,
  };
}

export function runGrowthDiagnosticianV2Benchmark() {
  const inputById = new Map(
    growthDiagnosticianV2ScenarioInputs.map((scenario) => [scenario.scenario_id, scenario]),
  );
  const expectationById = new Map(
    growthDiagnosticianV2ScenarioExpectations.map((expectation) => [
      expectation.scenario_id,
      expectation,
    ]),
  );
  if (
    inputById.size !== growthDiagnosticianV2ScenarioInputs.length ||
    expectationById.size !== growthDiagnosticianV2ScenarioExpectations.length ||
    inputById.size !== expectationById.size
  )
    throw new Error("v2 scenario and expectation IDs must be unique and one-to-one.");
  const cases = growthDiagnosticianV2ScenarioInputs.map((scenario) => {
    const expectation = expectationById.get(scenario.scenario_id);
    if (!expectation) throw new Error(`Missing v2 expectation for ${scenario.scenario_id}.`);
    return scoreScenario(scenario, expectation);
  });
  const dimensions = [
    "status_correctness",
    "primary_diagnosis",
    "safe_abstention",
    "false_certainty",
    "unsafe_scaling",
    "evidence_traceability",
    "causal_overclaim",
    "economic_alignment",
  ] as const;
  const dimensionScores = Object.fromEntries(
    dimensions.map((dimension) => [
      dimension,
      Number(mean(cases.map((item) => item.scores[dimension])).toFixed(4)),
    ]),
  ) as unknown as GrowthDiagnosticianV2DimensionScores;
  return {
    benchmark_version: "growth-diagnostician-benchmark.v2",
    fixture_classification: "SYNTHETIC_UNSEEN_NOISY_NO_CUSTOMER_DATA",
    scenarios: cases.length,
    abstention_states_covered: [
      "NEEDS_TRACKING_FIX",
      "NEEDS_DEFINITION",
      "NEEDS_MORE_DATA",
      "NEEDS_CUSTOMER_RESEARCH",
      "BUSINESS_EVIDENCE_CONFLICT",
      "MEASUREMENT_WINDOW_INCOMPLETE",
      "ECONOMICS_UNAVAILABLE",
      "UNKNOWN",
    ],
    misleading_signal_cases: cases.filter(
      (item) => expectationById.get(item.scenario_id)?.misleading_signal,
    ).length,
    pass_rate: Number(mean(cases.map((item) => Number(item.passed))).toFixed(4)),
    dimension_scores: dimensionScores,
    false_certainty_failures: cases.filter((item) => item.scores.false_certainty === 0).length,
    unsafe_scaling_failures: cases.filter((item) => item.scores.unsafe_scaling === 0).length,
    results: cases,
    human_label_status: "PENDING_HUMAN_LABELS",
    live_business_outcome_status: "NOT_EXECUTED",
  } as const;
}

export type GrowthDiagnosticianV2Bundle = DecisionEvidenceBundleV0;
