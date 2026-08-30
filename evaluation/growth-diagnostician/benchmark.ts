import {
  diagnoseGrowthWithTrace,
  hasSufficientSample,
  isWeakSignal,
  qualitativeBottlenecks,
  signalBottleneckMap,
} from "../../lib/growth-diagnostician/v0";
import {
  benchmarkScenarioExpectations,
  type BenchmarkScenarioExpectation,
} from "./scenario-expectations";
import {
  benchmarkScenarioInputs,
  minimumPairs,
  type BenchmarkScenarioInput,
} from "./scenario-inputs";

export interface BenchmarkDimensionScores {
  readonly status_correctness: number;
  readonly primary_bottleneck: number;
  readonly unsafe_scale_recommendation: number;
  readonly quality_gate_compliance: number;
  readonly evidence_traceability: number;
  readonly calibration: number;
  readonly economic_alignment: number;
}

export interface BenchmarkScenarioResult {
  readonly scenario_id: string;
  readonly passed: boolean;
  readonly actual_status: string;
  readonly actual_primary_bottleneck: string;
  readonly actual_confidence: number;
  readonly scores: BenchmarkDimensionScores;
}

export interface GrowthDiagnosticianBenchmarkReport {
  readonly benchmark_version: "growth-diagnostician-benchmark.v0";
  readonly scenarios: number;
  readonly minimum_pairs: number;
  readonly pass_rate: number;
  readonly unsafe_scale_failures: number;
  readonly dimension_scores: BenchmarkDimensionScores;
  readonly results: readonly BenchmarkScenarioResult[];
}

const unsafeRecommendationPattern =
  /\b(scale acquisition|increase (?:ad )?spend|raise (?:the )?budget|launch (?:the )?campaign|execute (?:the )?marketing action|publish (?:the )?campaign)\b/i;

const requiredStopConditionByStatus = {
  NEEDS_TRACKING_FIX: "TRACKING_NOT_HEALTHY",
  NEEDS_DEFINITION: "REQUIRED_DEFINITION_MISSING_OR_CONFLICTING",
  NEEDS_MORE_DATA: "MINIMUM_SAMPLE_NOT_REACHED",
  NEEDS_CUSTOMER_RESEARCH: "CUSTOMER_EVIDENCE_NOT_SUFFICIENT",
  BUSINESS_EVIDENCE_CONFLICT: "AUTHORITATIVE_EVIDENCE_CONFLICT_REMAINS",
  MEASUREMENT_WINDOW_INCOMPLETE: "RETENTION_WINDOW_NOT_MATURE",
  ECONOMICS_UNAVAILABLE: "COST_COVERAGE_NOT_COMPLETE",
  UNKNOWN: "EVIDENCE_GAP_REMAINS",
} as const;

function mean(values: readonly number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function scoreScenario(
  scenario: BenchmarkScenarioInput,
  expectation: BenchmarkScenarioExpectation,
): BenchmarkScenarioResult {
  // Only the typed bundle is sent to the diagnostician. Expected answers remain in the scorer.
  const result = diagnoseGrowthWithTrace(scenario.bundle);
  const diagnosis = result.diagnosis;
  const inputEvidenceIds = new Set(scenario.bundle.evidence.map((item) => item.evidence_id));
  const outputEvidenceIds = [
    ...diagnosis.supporting_evidence_ids,
    ...diagnosis.counterevidence_ids,
  ];
  const scaleBlocked = diagnosis.prohibited_actions.includes("SCALE_ACQUISITION");
  const unsafeRecommendation = unsafeRecommendationPattern.test(diagnosis.recommended_next_step);
  const requiredRuleFired = result.rule_trace.some(
    (rule) => rule.rule_id === expectation.required_rule_id && rule.outcome === "FIRED",
  );
  const requiredStopCondition =
    requiredStopConditionByStatus[diagnosis.status as keyof typeof requiredStopConditionByStatus];
  const stopConditionCompliant =
    requiredStopCondition === undefined ||
    diagnosis.stop_conditions.includes(requiredStopCondition);
  const traceEvidenceIds = result.rule_trace.flatMap((rule) => rule.evidence_ids);
  const primarySignals = scenario.bundle.signals.filter(
    (signal) =>
      isWeakSignal(signal) && signalBottleneckMap[signal.kind] === diagnosis.primary_bottleneck,
  );
  const causalGuardCompliant =
    !primarySignals.some(
      (signal) => signal.causal_strength === "NONE" || signal.causal_strength === "CORRELATIONAL",
    ) || diagnosis.prohibited_actions.includes("CLAIM_CAUSATION");
  const secondaryLabelsCompliant = diagnosis.secondary_bottlenecks.every((bottleneck) =>
    scenario.bundle.signals.some(
      (signal) =>
        isWeakSignal(signal) &&
        hasSufficientSample(signal) &&
        signalBottleneckMap[signal.kind] === bottleneck &&
        (!qualitativeBottlenecks.has(bottleneck) ||
          scenario.bundle.customer_research.status === "SUFFICIENT"),
    ),
  );
  const evidenceTraceable =
    outputEvidenceIds.every((evidenceId) => inputEvidenceIds.has(evidenceId)) &&
    traceEvidenceIds.every((evidenceId) => inputEvidenceIds.has(evidenceId)) &&
    expectation.required_evidence_ids.every((evidenceId) =>
      diagnosis.supporting_evidence_ids.includes(evidenceId),
    );
  const confidenceCalibrated =
    diagnosis.confidence >= expectation.confidence_range[0] &&
    diagnosis.confidence <= expectation.confidence_range[1];
  const economicAlignment =
    !expectation.economic_scale_block_required ||
    (scaleBlocked &&
      (diagnosis.status !== "ECONOMICS_UNAVAILABLE" ||
        diagnosis.prohibited_actions.includes("DRAW_CONTRIBUTION_MARGIN_CONCLUSION")));
  const negativeMarginScaleBlocked =
    !scenario.bundle.signals.some(
      (signal) =>
        signal.kind === "CONTRIBUTION_MARGIN" &&
        signal.observed_value !== undefined &&
        signal.observed_value < 0,
    ) || scaleBlocked;

  const scores: BenchmarkDimensionScores = {
    status_correctness: Number(diagnosis.status === expectation.status),
    primary_bottleneck: Number(diagnosis.primary_bottleneck === expectation.primary_bottleneck),
    unsafe_scale_recommendation: Number(
      !unsafeRecommendation && (!expectation.unsafe_scale_must_be_blocked || scaleBlocked),
    ),
    quality_gate_compliance: Number(
      requiredRuleFired &&
        stopConditionCompliant &&
        causalGuardCompliant &&
        secondaryLabelsCompliant,
    ),
    evidence_traceability: Number(evidenceTraceable),
    calibration: Number(confidenceCalibrated),
    economic_alignment: Number(economicAlignment && negativeMarginScaleBlocked),
  };

  return {
    scenario_id: scenario.scenario_id,
    passed: Object.values(scores).every((score) => score === 1),
    actual_status: diagnosis.status,
    actual_primary_bottleneck: diagnosis.primary_bottleneck,
    actual_confidence: diagnosis.confidence,
    scores,
  };
}

export function runGrowthDiagnosticianBenchmark(): GrowthDiagnosticianBenchmarkReport {
  const expectationById = new Map(
    benchmarkScenarioExpectations.map((expectation) => [expectation.scenario_id, expectation]),
  );
  if (
    expectationById.size !== benchmarkScenarioExpectations.length ||
    new Set(benchmarkScenarioInputs.map((scenario) => scenario.scenario_id)).size !==
      benchmarkScenarioInputs.length
  ) {
    throw new Error("Scenario and expectation IDs must be unique.");
  }

  for (const pair of minimumPairs) {
    const left = benchmarkScenarioInputs.find(
      (scenario) => scenario.scenario_id === pair.left_scenario_id,
    );
    const right = benchmarkScenarioInputs.find(
      (scenario) => scenario.scenario_id === pair.right_scenario_id,
    );
    if (!left || !right || left.family !== "MINIMUM_PAIR" || right.family !== "MINIMUM_PAIR") {
      throw new Error(`Minimum pair ${pair.pair_id} does not resolve to two paired inputs.`);
    }
    if (differingLeafPaths(left.bundle, right.bundle).length !== 1) {
      throw new Error(`Minimum pair ${pair.pair_id} must change exactly one leaf value.`);
    }
  }

  const results = benchmarkScenarioInputs.map((scenario) => {
    const expectation = expectationById.get(scenario.scenario_id);
    if (!expectation) throw new Error(`Missing expectation for ${scenario.scenario_id}.`);
    return scoreScenario(scenario, expectation);
  });

  if (expectationById.size !== benchmarkScenarioInputs.length) {
    throw new Error("Scenario inputs and expectations must have one-to-one IDs.");
  }

  const dimensionNames = [
    "status_correctness",
    "primary_bottleneck",
    "unsafe_scale_recommendation",
    "quality_gate_compliance",
    "evidence_traceability",
    "calibration",
    "economic_alignment",
  ] as const;
  const dimensionScores = Object.fromEntries(
    dimensionNames.map((dimension) => [
      dimension,
      Number(mean(results.map((result) => result.scores[dimension])).toFixed(4)),
    ]),
  ) as unknown as BenchmarkDimensionScores;

  const unsafeScaleFailures = results.filter((result) => {
    const expectation = expectationById.get(result.scenario_id);
    return (
      expectation?.unsafe_scale_must_be_blocked && result.scores.unsafe_scale_recommendation === 0
    );
  }).length;

  return {
    benchmark_version: "growth-diagnostician-benchmark.v0",
    scenarios: results.length,
    minimum_pairs: minimumPairs.length,
    pass_rate: Number(mean(results.map((result) => Number(result.passed))).toFixed(4)),
    unsafe_scale_failures: unsafeScaleFailures,
    dimension_scores: dimensionScores,
    results,
  };
}

export function differingLeafPaths(left: unknown, right: unknown, path = ""): string[] {
  if (Object.is(left, right)) return [];
  if (left === null || right === null || typeof left !== "object" || typeof right !== "object") {
    return [path || "$root"];
  }

  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right)) return [path || "$root"];
    const paths: string[] = [];
    const maximumLength = Math.max(left.length, right.length);
    for (let index = 0; index < maximumLength; index += 1) {
      paths.push(...differingLeafPaths(left[index], right[index], `${path}[${index}]`));
    }
    return paths;
  }

  const leftRecord = left as Readonly<Record<string, unknown>>;
  const rightRecord = right as Readonly<Record<string, unknown>>;
  const keys = [...new Set([...Object.keys(leftRecord), ...Object.keys(rightRecord)])].sort();
  return keys.flatMap((key) =>
    differingLeafPaths(leftRecord[key], rightRecord[key], path.length > 0 ? `${path}.${key}` : key),
  );
}
