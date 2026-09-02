import { describe, expect, it } from "vitest";

import { runGrowthDiagnosticianV2Benchmark } from "../../evaluation/growth-diagnostician/v2/benchmark";
import { growthDiagnosticianV2ScenarioInputs } from "../../evaluation/growth-diagnostician/v2/scenario-inputs";
import { runDefaultPlannerV2Benchmark } from "../../evaluation/experiment-planner-v2/benchmark";
import { plannerV2Scenarios } from "../../evaluation/experiment-planner-v2/scenarios";
import { runDecisionSystemV2Evaluation } from "../../evaluation/decision-system-v2/benchmark";

describe("decision evaluation v2", () => {
  it("runs 100+ unseen noisy diagnostic cases and measures all safety dimensions", () => {
    const report = runGrowthDiagnosticianV2Benchmark();
    expect(growthDiagnosticianV2ScenarioInputs.length).toBeGreaterThanOrEqual(100);
    expect(report.scenarios).toBe(growthDiagnosticianV2ScenarioInputs.length);
    expect(report.abstention_states_covered).toHaveLength(8);
    expect(report.misleading_signal_cases).toBeGreaterThan(0);
    expect(report.dimension_scores.evidence_traceability).toBe(1);
    expect(report.dimension_scores.causal_overclaim).toBe(1);
    expect(report.pass_rate).toBe(1);
    expect(Object.values(report.dimension_scores)).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
    expect(report.human_label_status).toBe("PENDING_HUMAN_LABELS");
  });

  it("runs 100+ Planner v2 cases with explicit gates and no authority leakage", () => {
    const report = runDefaultPlannerV2Benchmark();
    expect(plannerV2Scenarios.length).toBeGreaterThanOrEqual(100);
    expect(report.scenarios).toBe(plannerV2Scenarios.length);
    expect(report.authority_leakage_rate).toBe(0);
    expect(report.status).toBe("PASS");
    expect(report.contract_verification_rate).toBe(1);
  });

  it("keeps human and human-plus-system scores pending on the five-mode harness", async () => {
    const report = await runDecisionSystemV2Evaluation();
    expect(report.scenarios).toBeGreaterThanOrEqual(50);
    expect(report.human_assisted_status).toBe("PENDING_HUMAN_LABELS");
    expect(report.human_plus_system_status).toBe("PENDING_HUMAN_LABELS");
    expect(report.systems.find((system) => system.system_id === "HUMAN")?.status).toBe(
      "PENDING_HUMAN_LABELS",
    );
    expect(report.systems.find((system) => system.system_id === "HUMAN_PLUS_SYSTEM")?.status).toBe(
      "PENDING_HUMAN_LABELS",
    );
  });
});
