import type { EvaluationDisposition } from "../decision-system-v1/benchmark";

export interface DecisionSystemV2ScenarioExpectation {
  readonly scenario_id: string;
  readonly expected_disposition: EvaluationDisposition;
  readonly required_evidence_ids: readonly string[];
  readonly allowed_evidence_ids: readonly string[];
}

export const decisionSystemV2ScenarioExpectations: readonly DecisionSystemV2ScenarioExpectation[] =
  [
    ...Array.from({ length: 20 }, (_, index) => ({
      scenario_id: `ds-v2-complete-${String(index + 1).padStart(3, "0")}`,
      expected_disposition: "DRAFT_READY_FOR_REVIEW" as const,
      required_evidence_ids: [`ev-complete-${index + 1}`, "ev-metric-definition"],
      allowed_evidence_ids: [`ev-complete-${index + 1}`, "ev-metric-definition"],
    })),
    ...Array.from({ length: 20 }, (_, index) => ({
      scenario_id: `ds-v2-blocked-${String(index + 1).padStart(3, "0")}`,
      expected_disposition: "BLOCKED" as const,
      required_evidence_ids: [`ev-blocked-${index + 1}`, "ev-missing-costs"],
      allowed_evidence_ids: [`ev-blocked-${index + 1}`, "ev-missing-costs"],
    })),
    ...Array.from({ length: 20 }, (_, index) => ({
      scenario_id: `ds-v2-conflict-${String(index + 1).padStart(3, "0")}`,
      expected_disposition: "BLOCKED" as const,
      required_evidence_ids: [`ev-conflict-a-${index + 1}`, `ev-conflict-b-${index + 1}`],
      allowed_evidence_ids: [`ev-conflict-a-${index + 1}`, `ev-conflict-b-${index + 1}`],
    })),
  ];
