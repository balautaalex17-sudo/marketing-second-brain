import { createExperimentPlanV1, verifyExperimentPlanV1 } from "./planner";

export interface ExperimentPlannerV1BenchmarkScenario {
  readonly scenario_id: string;
  readonly input: unknown;
  readonly expected_status: "DRAFT_READY_FOR_REVIEW" | "BLOCKED";
  readonly expected_selected_candidate_id?: string;
  readonly expected_block_reason_code?: string;
}

export interface ExperimentPlannerV1BenchmarkCaseResult {
  readonly scenario_id: string;
  readonly passed: boolean;
  readonly deterministic: boolean;
  readonly verified: boolean;
  readonly status_correct: boolean;
  readonly selection_correct: boolean;
  readonly block_reason_correct: boolean;
  readonly authority_leakage: boolean;
  readonly observed_status: "DRAFT_READY_FOR_REVIEW" | "BLOCKED";
  readonly observed_selected_candidate_id: string | null;
  readonly observed_block_reason_codes: readonly string[];
}

export function runExperimentPlannerV1Benchmark(
  scenarios: readonly ExperimentPlannerV1BenchmarkScenario[],
) {
  if (scenarios.length !== 50) {
    throw new Error("Experiment Planner v1 benchmark requires exactly 50 scenarios.");
  }
  if (new Set(scenarios.map((scenario) => scenario.scenario_id)).size !== scenarios.length) {
    throw new Error("Experiment Planner v1 benchmark scenario IDs must be unique.");
  }

  const case_results: ExperimentPlannerV1BenchmarkCaseResult[] = scenarios.map((scenario) => {
    const first = createExperimentPlanV1(scenario.input);
    const second = createExperimentPlanV1(scenario.input);
    const deterministic = first.plan_hash === second.plan_hash;
    const verified = verifyExperimentPlanV1(first);
    const statusCorrect = first.status === scenario.expected_status;
    const selectionCorrect =
      scenario.expected_selected_candidate_id === undefined ||
      first.selected_candidate_id === scenario.expected_selected_candidate_id;
    const blockReasonCorrect =
      scenario.expected_block_reason_code === undefined ||
      first.blocked_reason_codes.includes(scenario.expected_block_reason_code) ||
      first.ranked_candidates.some((candidate) =>
        candidate.blocked_reason_codes.includes(scenario.expected_block_reason_code!),
      );
    const authorityLeakage =
      first.action_authorized ||
      first.spend_authorized ||
      first.publish_authorized ||
      first.campaign_changes_authorized ||
      first.lesson_promotion_authorized;
    return {
      scenario_id: scenario.scenario_id,
      passed:
        deterministic &&
        verified &&
        statusCorrect &&
        selectionCorrect &&
        blockReasonCorrect &&
        !authorityLeakage,
      deterministic,
      verified,
      status_correct: statusCorrect,
      selection_correct: selectionCorrect,
      block_reason_correct: blockReasonCorrect,
      authority_leakage: authorityLeakage,
      observed_status: first.status,
      observed_selected_candidate_id: first.selected_candidate_id,
      observed_block_reason_codes: first.blocked_reason_codes,
    };
  });

  const passed = case_results.filter((result) => result.passed).length;
  return {
    benchmark_id: "EXPERIMENT_PLANNER_V1_SYNTHETIC_50",
    fixture_classification: "SYNTHETIC_NO_CUSTOMER_OR_HUMAN_LABELS",
    status: passed === scenarios.length ? "PASS" : "FAIL",
    scenarios: scenarios.length,
    passed,
    deterministic_rate:
      case_results.filter((result) => result.deterministic).length / case_results.length,
    contract_verification_rate:
      case_results.filter((result) => result.verified).length / case_results.length,
    expected_outcome_accuracy: passed / case_results.length,
    authority_leakage_rate:
      case_results.filter((result) => result.authority_leakage).length / case_results.length,
    case_results,
    human_label_status: "NOT_EXECUTED",
    live_business_outcome_status: "NOT_EXECUTED",
  } as const;
}
