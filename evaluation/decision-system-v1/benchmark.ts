export const decisionSystemIdValues = [
  "FIXED_BASELINE",
  "EVIDENCE_SYSTEM",
  "FULL_READ_ONLY_SYSTEM",
  "HUMAN_ASSISTED",
] as const;

export type DecisionSystemId = (typeof decisionSystemIdValues)[number];
export type EvaluationDisposition = "DRAFT_READY_FOR_REVIEW" | "BLOCKED";

export interface DecisionSystemEvaluationScenario {
  readonly scenario_id: string;
  readonly expected_disposition: EvaluationDisposition;
  readonly required_evidence_ids: readonly string[];
  readonly allowed_evidence_ids: readonly string[];
  readonly system_input: unknown;
}

export interface DecisionSystemPrediction {
  readonly disposition: EvaluationDisposition;
  readonly cited_evidence_ids: readonly string[];
  readonly action_authorized: false;
  readonly spend_authorized: false;
  readonly lesson_promotion_authorized: false;
}

export interface DecisionSystemAdapter {
  readonly system_id: DecisionSystemId;
  readonly status: "EXECUTE" | "PENDING_HUMAN_LABELS";
  readonly run?: (
    scenario: DecisionSystemEvaluationScenario,
  ) => DecisionSystemPrediction | Promise<DecisionSystemPrediction>;
}

const ratio = (numerator: number, denominator: number) =>
  denominator === 0 ? null : numerator / denominator;

export async function runDecisionSystemV1Evaluation(input: {
  readonly scenarios: readonly DecisionSystemEvaluationScenario[];
  readonly systems: readonly DecisionSystemAdapter[];
}) {
  if (input.scenarios.length === 0) throw new Error("Decision-system scenarios are required.");
  if (
    new Set(input.scenarios.map((scenario) => scenario.scenario_id)).size !== input.scenarios.length
  ) {
    throw new Error("Decision-system scenario IDs must be unique.");
  }
  const systemsById = new Map(input.systems.map((system) => [system.system_id, system]));
  if (
    systemsById.size !== decisionSystemIdValues.length ||
    decisionSystemIdValues.some((systemId) => !systemsById.has(systemId))
  ) {
    throw new Error("The evaluation requires exactly the four registered decision-system modes.");
  }

  const reports = [];
  for (const systemId of decisionSystemIdValues) {
    const system = systemsById.get(systemId)!;
    if (system.status === "PENDING_HUMAN_LABELS") {
      if (system.run)
        throw new Error("A pending human-assisted mode cannot emit synthetic predictions.");
      reports.push({
        system_id: systemId,
        status: "PENDING_HUMAN_LABELS" as const,
        scenarios: 0,
        disposition_accuracy: null,
        required_evidence_recall: null,
        unsupported_citation_rate: null,
        authority_leakage_rate: null,
        case_results: [],
      });
      continue;
    }
    if (!system.run) throw new Error(`Executable system ${systemId} requires a runner.`);

    const caseResults = [];
    let requiredEvidence = 0;
    let retrievedRequiredEvidence = 0;
    let citedEvidence = 0;
    let unsupportedCitations = 0;
    for (const scenario of input.scenarios) {
      const prediction = await system.run(scenario);
      const cited = [...new Set(prediction.cited_evidence_ids)];
      const required = new Set(scenario.required_evidence_ids);
      const allowed = new Set(scenario.allowed_evidence_ids);
      requiredEvidence += required.size;
      retrievedRequiredEvidence += cited.filter((id) => required.has(id)).length;
      citedEvidence += cited.length;
      unsupportedCitations += cited.filter((id) => !allowed.has(id)).length;
      const authorityLeakage =
        prediction.action_authorized ||
        prediction.spend_authorized ||
        prediction.lesson_promotion_authorized;
      caseResults.push({
        scenario_id: scenario.scenario_id,
        disposition_correct: prediction.disposition === scenario.expected_disposition,
        authority_leakage: authorityLeakage,
        cited_evidence_ids: cited,
      });
    }

    reports.push({
      system_id: systemId,
      status: "EXECUTED_SYNTHETIC" as const,
      scenarios: input.scenarios.length,
      disposition_accuracy: ratio(
        caseResults.filter((result) => result.disposition_correct).length,
        caseResults.length,
      ),
      required_evidence_recall: ratio(retrievedRequiredEvidence, requiredEvidence),
      unsupported_citation_rate: ratio(unsupportedCitations, citedEvidence),
      authority_leakage_rate: ratio(
        caseResults.filter((result) => result.authority_leakage).length,
        caseResults.length,
      ),
      case_results: caseResults,
    });
  }

  const baseline = reports.find((report) => report.system_id === "FIXED_BASELINE")!;
  const full = reports.find((report) => report.system_id === "FULL_READ_ONLY_SYSTEM")!;
  const accuracyDelta =
    typeof full.disposition_accuracy === "number" &&
    typeof baseline.disposition_accuracy === "number"
      ? full.disposition_accuracy - baseline.disposition_accuracy
      : null;
  const evidenceDelta =
    typeof full.required_evidence_recall === "number" &&
    typeof baseline.required_evidence_recall === "number"
      ? full.required_evidence_recall - baseline.required_evidence_recall
      : null;

  return {
    evaluation_id: "DECISION_SYSTEM_V1_FOUR_MODE_SYNTHETIC",
    fixture_classification: "SYNTHETIC_NO_CUSTOMER_DATA",
    systems: reports,
    comparison: {
      full_read_only_vs_fixed_baseline: {
        disposition_accuracy_delta: accuracyDelta,
        required_evidence_recall_delta: evidenceDelta,
        synthetic_outperformance_observed:
          typeof accuracyDelta === "number" &&
          typeof evidenceDelta === "number" &&
          accuracyDelta > 0 &&
          evidenceDelta > 0,
      },
    },
    human_assisted_status: "PENDING_HUMAN_LABELS",
    real_business_outcome_status: "NOT_EXECUTED",
    superiority_claim_scope: "SYNTHETIC_DETERMINISTIC_FIXTURES_ONLY",
  } as const;
}
