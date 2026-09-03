import { describe, expect, it } from "vitest";

import { runGrowthDiagnosticianV2Benchmark } from "../../evaluation/growth-diagnostician/v2/benchmark";
import { growthDiagnosticianV2ScenarioInputs } from "../../evaluation/growth-diagnostician/v2/scenario-inputs";
import { runDefaultPlannerV2Benchmark } from "../../evaluation/experiment-planner-v2/benchmark";
import { plannerV2Scenarios } from "../../evaluation/experiment-planner-v2/scenarios";
import {
  makeCandidate,
  makePlannerV2Input,
  makeReview,
} from "../../evaluation/experiment-planner-v2/scenario-inputs";
import { runDecisionSystemV2Evaluation } from "../../evaluation/decision-system-v2/benchmark";
import { createExperimentPlanV2, verifyExperimentPlanV2 } from "../../lib/experiment-planner/v2";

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

  it("keeps the selected v2 candidate and its v1 Ledger draft on the same identity", () => {
    const rejectedV1Favorite = makeCandidate("candidate:v2:v1-favorite");
    const eligibleV2Choice = makeCandidate("candidate:v2:v2-choice");
    const base = makePlannerV2Input(999, {
      candidates: [rejectedV1Favorite, eligibleV2Choice],
    });
    const firstReview = makeReview(rejectedV1Favorite, 999);
    const secondReview = makeReview(eligibleV2Choice, 999);
    const plan = createExperimentPlanV2({
      ...base,
      reviews: [
        {
          ...firstReview,
          retention_evidence: "IMMATURE",
          value_bands: {
            information: "VERY_HIGH",
            commercial: "VERY_HIGH",
            cost: "LOW",
            confidence: "VERY_HIGH",
          },
        },
        {
          ...secondReview,
          value_bands: {
            information: "HIGH",
            commercial: "HIGH",
            cost: "LOW",
            confidence: "HIGH",
          },
        },
      ],
    });

    expect(plan.status).toBe("DRAFT_READY_FOR_REVIEW");
    expect(plan.selected_candidate_id).toBe(eligibleV2Choice.candidate_id);
    expect(plan.selected_review?.candidate_id).toBe(eligibleV2Choice.candidate_id);
    expect(plan.selected_v1_plan?.selected_candidate_id).toBe(eligibleV2Choice.candidate_id);
    expect(
      plan.ranked_candidates.find(
        ({ candidate_id }) => candidate_id === eligibleV2Choice.candidate_id,
      )?.v0_plan_hash,
    ).toBe(
      plan.selected_v1_plan?.ranked_candidates.find(
        ({ candidate_id }) => candidate_id === eligibleV2Choice.candidate_id,
      )?.v0_plan_hash,
    );
    expect(verifyExperimentPlanV2(plan)).toBe(true);
  });

  it("rejects reviews that rewrite the candidate or authoritative diagnosis", () => {
    const base = makePlannerV2Input(1_001);
    const cases = [
      {
        review: {
          ...base.reviews[0],
          falsifiable_hypothesis: {
            ...base.reviews[0].falsifiable_hypothesis,
            statement: "A different hypothesis that was never proposed.",
          },
        },
        code: "V2_HYPOTHESIS_PIN_MISMATCH",
      },
      {
        review: {
          ...base.reviews[0],
          diagnosis: { ...base.reviews[0].diagnosis, primary_bottleneck: "PRICING" },
        },
        code: "V2_DIAGNOSIS_BOTTLENECK_MISMATCH",
      },
      {
        review: {
          ...base.reviews[0],
          diagnosis: { ...base.reviews[0].diagnosis, supporting_evidence_ids: [] },
        },
        code: "V2_DIAGNOSIS_EVIDENCE_PIN_MISMATCH",
      },
    ];

    for (const testCase of cases) {
      const plan = createExperimentPlanV2({ ...base, reviews: [testCase.review] });
      expect(plan.status).toBe("BLOCKED");
      expect(plan.ranked_candidates[0].blocked_reason_codes).toContain(testCase.code);
    }
  });

  it("uses the declared ordinal cost band in candidate ranking", () => {
    const expensive = makeCandidate("candidate:v2:expensive");
    const efficient = makeCandidate("candidate:v2:efficient");
    const base = makePlannerV2Input(1_002, { candidates: [expensive, efficient] });
    const reviews = base.reviews.map((review) => ({
      ...review,
      value_bands: {
        ...review.value_bands,
        cost: review.candidate_id === expensive.candidate_id ? "VERY_HIGH" : "LOW",
      },
    }));
    const plan = createExperimentPlanV2({ ...base, reviews });

    expect(plan.status).toBe("DRAFT_READY_FOR_REVIEW");
    expect(plan.selected_candidate_id).toBe(efficient.candidate_id);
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
