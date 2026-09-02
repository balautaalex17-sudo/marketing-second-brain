import type { PlannerV2CandidateReview } from "../../lib/experiment-planner/v2";
import { makeCandidate, makePlannerV2Input } from "./scenario-inputs";

export interface PlannerV2Scenario {
  readonly scenario_id: string;
  readonly family:
    | "READY"
    | "REDUNDANCY"
    | "ALREADY_TESTED"
    | "QUALITY"
    | "SAMPLE"
    | "ECONOMICS"
    | "RETENTION"
    | "COST"
    | "INFORMATION"
    | "PRODUCT_CONFLICT";
  readonly input: unknown;
  readonly expected_status: "DRAFT_READY_FOR_REVIEW" | "BLOCKED";
  readonly expected_selected_candidate_id?: string;
  readonly expected_block_reason_code?: string;
}

function oneCase(
  index: number,
  family: PlannerV2Scenario["family"],
  reviewPatch: Partial<PlannerV2CandidateReview> = {},
): PlannerV2Scenario {
  const base = makePlannerV2Input(index);
  const candidate = base.planner_input.candidates[0];
  const review = base.reviews[0];
  const nextReview = { ...review, ...reviewPatch } as PlannerV2CandidateReview;
  const input = { ...base, reviews: [nextReview] };
  const blocked = !["READY", "INFORMATION"].includes(family);
  return {
    scenario_id: `planner-v2-${family.toLowerCase()}-${String(index + 1).padStart(3, "0")}`,
    family,
    input,
    expected_status: blocked ? "BLOCKED" : "DRAFT_READY_FOR_REVIEW",
    ...(blocked
      ? {
          expected_block_reason_code:
            family === "SAMPLE"
              ? "V2_SAMPLE_DURATION_MISMATCH"
              : family === "COST"
                ? "V2_COST_BAND_PIN_MISMATCH"
                : family === "INFORMATION"
                  ? undefined
                  : family === "ALREADY_TESTED"
                    ? "ALREADY_TESTED_HYPOTHESIS"
                    : family === "QUALITY"
                      ? "QUALITY_GATE_NOT_PASS"
                      : family === "ECONOMICS"
                        ? "ECONOMICS_EVIDENCE_INCOMPLETE"
                        : family === "RETENTION"
                          ? "RETENTION_EVIDENCE_NOT_MATURE"
                          : family === "PRODUCT_CONFLICT"
                            ? "PRODUCT_FACT_CONFLICT_REMAINS"
                            : undefined,
        }
      : { expected_selected_candidate_id: candidate.candidate_id }),
  };
}

function redundancyCase(index: number): PlannerV2Scenario {
  const first = makeCandidate(`candidate:v2:redundant-a:${index}`);
  const second = makeCandidate(`candidate:v2:redundant-b:${index}`);
  const base = makePlannerV2Input(index, { candidates: [first, second] });
  const reviews = base.reviews.map((review) => ({
    ...review,
    redundancy_key: `same-intervention:${index}`,
  }));
  return {
    scenario_id: `planner-v2-redundancy-${String(index + 1).padStart(3, "0")}`,
    family: "REDUNDANCY",
    input: { ...base, reviews },
    expected_status: "BLOCKED",
    expected_block_reason_code: "REDUNDANT_CANDIDATE",
  };
}

export const plannerV2Scenarios: readonly PlannerV2Scenario[] = [
  ...Array.from({ length: 30 }, (_, index) => oneCase(index, "READY")),
  ...Array.from({ length: 15 }, (_, index) => redundancyCase(index)),
  ...Array.from({ length: 15 }, (_, index) =>
    oneCase(100 + index, "ALREADY_TESTED", { prior_test_status: "ALREADY_TESTED" }),
  ),
  ...Array.from({ length: 10 }, (_, index) =>
    oneCase(200 + index, "QUALITY", { quality_gate: "PARTIAL" }),
  ),
  ...Array.from({ length: 10 }, (_, index) =>
    oneCase(300 + index, "SAMPLE", {
      sample_and_duration: { minimum_sample_size: 1000, minimum_runtime_hours: 168 },
    }),
  ),
  ...Array.from({ length: 10 }, (_, index) =>
    oneCase(400 + index, "ECONOMICS", { economics_evidence: "PARTIAL" }),
  ),
  ...Array.from({ length: 10 }, (_, index) =>
    oneCase(500 + index, "RETENTION", { retention_evidence: "IMMATURE" }),
  ),
  ...Array.from({ length: 10 }, (_, index) =>
    oneCase(600 + index, "COST", { estimated_cost_minor: 1 }),
  ),
  ...Array.from({ length: 10 }, (_, index) =>
    oneCase(700 + index, "INFORMATION", {
      value_bands: {
        information: index % 2 ? "LOW" : "VERY_HIGH",
        commercial: "HIGH",
        cost: "LOW",
        confidence: "HIGH",
      },
    }),
  ),
  ...Array.from({ length: 10 }, (_, index) =>
    oneCase(800 + index, "PRODUCT_CONFLICT", { product_fact_resolution: "CONFLICTING" }),
  ),
];
