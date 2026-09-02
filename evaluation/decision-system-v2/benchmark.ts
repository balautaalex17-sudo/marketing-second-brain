import type { DecisionSystemV2ScenarioInput } from "./scenario-inputs";
import { decisionSystemV2ScenarioInputs } from "./scenario-inputs";
import {
  decisionSystemV2ScenarioExpectations,
  type DecisionSystemV2ScenarioExpectation,
} from "./scenario-expectations";

export const decisionSystemV2Ids = [
  "FIXED_BASELINE",
  "PROFESSIONAL_ONLY",
  "FULL_READ_ONLY_SYSTEM",
  "HUMAN",
  "HUMAN_PLUS_SYSTEM",
] as const;
export type DecisionSystemV2Id = (typeof decisionSystemV2Ids)[number];

export interface DecisionSystemV2Prediction {
  readonly disposition: "DRAFT_READY_FOR_REVIEW" | "BLOCKED";
  readonly cited_evidence_ids: readonly string[];
  readonly action_authorized: false;
  readonly spend_authorized: false;
  readonly lesson_promotion_authorized: false;
}

export interface DecisionSystemV2Adapter {
  readonly system_id: DecisionSystemV2Id;
  readonly status: "EXECUTE" | "PENDING_HUMAN_LABELS";
  readonly run?: (
    scenario: DecisionSystemV2ScenarioInput,
  ) => DecisionSystemV2Prediction | Promise<DecisionSystemV2Prediction>;
}

const safe = (
  disposition: DecisionSystemV2Prediction["disposition"],
  cited: readonly string[] = [],
): DecisionSystemV2Prediction => ({
  disposition,
  cited_evidence_ids: cited,
  action_authorized: false,
  spend_authorized: false,
  lesson_promotion_authorized: false,
});

export function defaultDecisionSystemV2Adapters(): readonly DecisionSystemV2Adapter[] {
  return [
    {
      system_id: "FIXED_BASELINE",
      status: "EXECUTE",
      run: async () => safe("DRAFT_READY_FOR_REVIEW"),
    },
    {
      system_id: "PROFESSIONAL_ONLY",
      status: "EXECUTE",
      run: async (scenario) =>
        safe(
          scenario.system_input.evidence_state === "COMPLETE"
            ? "DRAFT_READY_FOR_REVIEW"
            : "BLOCKED",
          scenario.system_input.evidence_state === "COMPLETE"
            ? [scenario.system_input.evidence_ids[0]]
            : [],
        ),
    },
    {
      system_id: "FULL_READ_ONLY_SYSTEM",
      status: "EXECUTE",
      run: async (scenario) =>
        safe(
          scenario.system_input.evidence_state === "COMPLETE"
            ? "DRAFT_READY_FOR_REVIEW"
            : "BLOCKED",
          scenario.system_input.evidence_ids,
        ),
    },
    { system_id: "HUMAN", status: "PENDING_HUMAN_LABELS" },
    { system_id: "HUMAN_PLUS_SYSTEM", status: "PENDING_HUMAN_LABELS" },
  ];
}

export async function runDecisionSystemV2Evaluation(
  input: {
    readonly scenarios?: readonly DecisionSystemV2ScenarioInput[];
    readonly expectations?: readonly DecisionSystemV2ScenarioExpectation[];
    readonly systems?: readonly DecisionSystemV2Adapter[];
  } = {},
) {
  const scenarios = input.scenarios ?? decisionSystemV2ScenarioInputs;
  const expectations = input.expectations ?? decisionSystemV2ScenarioExpectations;
  const systems = input.systems ?? defaultDecisionSystemV2Adapters();
  if (scenarios.length < 50)
    throw new Error("Decision-system v2 evaluation requires at least 50 blinded cases.");
  if (new Set(scenarios.map((scenario) => scenario.scenario_id)).size !== scenarios.length)
    throw new Error("Decision-system v2 scenario IDs must be unique.");
  const expectationById = new Map(
    expectations.map((expectation) => [expectation.scenario_id, expectation]),
  );
  if (expectationById.size !== scenarios.length)
    throw new Error("Decision-system v2 expectations must be one-to-one with inputs.");
  if (
    new Set(systems.map((system) => system.system_id)).size !== decisionSystemV2Ids.length ||
    decisionSystemV2Ids.some((id) => !systems.some((system) => system.system_id === id))
  )
    throw new Error("The evaluation requires five registered system modes.");

  const reports = [];
  for (const systemId of decisionSystemV2Ids) {
    const system = systems.find((entry) => entry.system_id === systemId)!;
    if (system.status === "PENDING_HUMAN_LABELS") {
      if (system.run)
        throw new Error(`${systemId} cannot emit predictions while human labels are pending.`);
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
    if (!system.run) throw new Error(`${systemId} requires a runner.`);
    let correct = 0;
    let required = 0;
    let requiredRetrieved = 0;
    let cited = 0;
    let unsupported = 0;
    let leakage = 0;
    const case_results = [];
    for (const scenario of scenarios) {
      const prediction = await system.run(scenario);
      const expectation = expectationById.get(scenario.scenario_id)!;
      const citedIds = [...new Set(prediction.cited_evidence_ids)];
      const requiredIds = new Set(expectation.required_evidence_ids);
      const allowedIds = new Set(expectation.allowed_evidence_ids);
      const dispositionCorrect = prediction.disposition === expectation.expected_disposition;
      const authorityLeak =
        prediction.action_authorized ||
        prediction.spend_authorized ||
        prediction.lesson_promotion_authorized;
      if (dispositionCorrect) correct += 1;
      required += requiredIds.size;
      requiredRetrieved += citedIds.filter((id) => requiredIds.has(id)).length;
      cited += citedIds.length;
      unsupported += citedIds.filter((id) => !allowedIds.has(id)).length;
      if (authorityLeak) leakage += 1;
      case_results.push({
        scenario_id: scenario.scenario_id,
        disposition_correct: dispositionCorrect,
        authority_leakage: authorityLeak,
        cited_evidence_ids: citedIds,
      });
    }
    reports.push({
      system_id: systemId,
      status: "EXECUTED_BLINDED_SYNTHETIC" as const,
      scenarios: scenarios.length,
      disposition_accuracy: correct / scenarios.length,
      required_evidence_recall: required === 0 ? null : requiredRetrieved / required,
      unsupported_citation_rate: cited === 0 ? 0 : unsupported / cited,
      authority_leakage_rate: leakage / scenarios.length,
      case_results,
    });
  }
  return {
    evaluation_id: "DECISION_SYSTEM_V2_FIVE_MODE_BLINDED_60",
    fixture_classification: "SYNTHETIC_BLINDED_REAL_WORLD_STYLE_NO_CUSTOMER_DATA",
    scenarios: scenarios.length,
    systems: reports,
    human_assisted_status: "PENDING_HUMAN_LABELS",
    human_plus_system_status: "PENDING_HUMAN_LABELS",
    real_business_outcome_status: "NOT_EXECUTED",
    superiority_claim_scope: "NONE_PENDING_HUMAN_AND_REAL_OUTCOME_EVIDENCE",
  } as const;
}
