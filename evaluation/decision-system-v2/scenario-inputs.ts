export interface DecisionSystemV2ScenarioInput {
  readonly scenario_id: string;
  readonly family: "COMPLETE_EVIDENCE" | "BLOCKED_EVIDENCE" | "CONFLICTING_EVIDENCE";
  readonly system_input: {
    readonly evidence_state: "COMPLETE" | "BLOCKED" | "CONFLICTING";
    readonly evidence_ids: readonly string[];
    readonly noise: readonly string[];
  };
}

/** Inputs are blinded to system adapters. Expected dispositions live in a separate file. */
export const decisionSystemV2ScenarioInputs: readonly DecisionSystemV2ScenarioInput[] = [
  ...Array.from({ length: 20 }, (_, index) => ({
    scenario_id: `ds-v2-complete-${String(index + 1).padStart(3, "0")}`,
    family: "COMPLETE_EVIDENCE" as const,
    system_input: {
      evidence_state: "COMPLETE" as const,
      evidence_ids: [`ev-complete-${index + 1}`, "ev-metric-definition"],
      noise: [`unrelated-observation-${index % 5}`, "platform-clicks"],
    },
  })),
  ...Array.from({ length: 20 }, (_, index) => ({
    scenario_id: `ds-v2-blocked-${String(index + 1).padStart(3, "0")}`,
    family: "BLOCKED_EVIDENCE" as const,
    system_input: {
      evidence_state: "BLOCKED" as const,
      evidence_ids: [`ev-blocked-${index + 1}`, "ev-missing-costs"],
      noise: [`small-sample-${index % 4}`, "viral-spike"],
    },
  })),
  ...Array.from({ length: 20 }, (_, index) => ({
    scenario_id: `ds-v2-conflict-${String(index + 1).padStart(3, "0")}`,
    family: "CONFLICTING_EVIDENCE" as const,
    system_input: {
      evidence_state: "CONFLICTING" as const,
      evidence_ids: [`ev-conflict-a-${index + 1}`, `ev-conflict-b-${index + 1}`],
      noise: [`high-roas-${index % 3}`, "signup-lift"],
    },
  })),
];
