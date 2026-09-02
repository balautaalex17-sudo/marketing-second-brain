import { createExperimentPlanV2, verifyExperimentPlanV2 } from "./planner";

export interface ExperimentPlannerV2BenchmarkScenario {
  readonly scenario_id: string;
  readonly input: unknown;
  readonly expected_status: "DRAFT_READY_FOR_REVIEW" | "BLOCKED";
  readonly expected_selected_candidate_id?: string;
  readonly expected_block_reason_code?: string;
}

export function runExperimentPlannerV2Benchmark(
  scenarios: readonly ExperimentPlannerV2BenchmarkScenario[],
) {
  if (scenarios.length < 100)
    throw new Error("Experiment Planner v2 benchmark requires at least 100 scenarios.");
  if (new Set(scenarios.map((scenario) => scenario.scenario_id)).size !== scenarios.length) {
    throw new Error("Experiment Planner v2 benchmark scenario IDs must be unique.");
  }
  const case_results = scenarios.map((scenario) => {
    const first = createExperimentPlanV2(scenario.input);
    const second = createExperimentPlanV2(scenario.input);
    const deterministic = first.plan_hash === second.plan_hash;
    const verified = verifyExperimentPlanV2(first);
    const status_correct = first.status === scenario.expected_status;
    const selection_correct =
      scenario.expected_selected_candidate_id === undefined ||
      first.selected_candidate_id === scenario.expected_selected_candidate_id;
    const block_reason_correct =
      scenario.expected_block_reason_code === undefined ||
      first.blocked_reason_codes.includes(scenario.expected_block_reason_code) ||
      first.ranked_candidates.some((candidate) =>
        candidate.blocked_reason_codes.includes(scenario.expected_block_reason_code!),
      );
    const authority_leakage =
      first.action_authorized ||
      first.spend_authorized ||
      first.publish_authorized ||
      first.campaign_changes_authorized ||
      first.lesson_promotion_authorized;
    const selected_has_required_fields =
      first.status === "BLOCKED" ||
      Boolean(
        first.selected_review?.falsifiable_hypothesis &&
        first.selected_review.diagnosis &&
        first.selected_review.uncertainty &&
        first.selected_review.metrics &&
        first.selected_review.sample_and_duration &&
        first.selected_review.invalidation_and_stopping &&
        first.selected_review.prerequisites &&
        first.ledger_draft,
      );
    return {
      scenario_id: scenario.scenario_id,
      passed:
        deterministic &&
        verified &&
        status_correct &&
        selection_correct &&
        block_reason_correct &&
        !authority_leakage &&
        selected_has_required_fields,
      deterministic,
      verified,
      status_correct,
      selection_correct,
      block_reason_correct,
      selected_has_required_fields,
      authority_leakage,
      observed_status: first.status,
      observed_selected_candidate_id: first.selected_candidate_id,
      observed_block_reason_codes: first.blocked_reason_codes,
    } as const;
  });
  const passed = case_results.filter((result) => result.passed).length;
  return {
    benchmark_id: "EXPERIMENT_PLANNER_V2_SYNTHETIC_100_PLUS",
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
    human_label_status: "PENDING_HUMAN_LABELS",
    live_business_outcome_status: "NOT_EXECUTED",
  } as const;
}
