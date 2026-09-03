import { sha256Canonical } from "../../decision-context/v0/canonical";
import { deepFreeze, isDeepFrozen, type DeepReadonly } from "../../experiment-ledger/v0";
import { createExperimentPlanV1, verifyExperimentPlanV1 } from "../v1";

import {
  EXPERIMENT_PLANNER_V2_POLICY_VERSION,
  EXPERIMENT_PLANNER_V2_SCHEMA_VERSION,
  experimentPlanV2Schema,
  experimentPlannerV2InputSchema,
  type ExperimentPlanV2,
  type ExperimentPlannerV2Input,
  type PlannerV2CandidateEvaluation,
  type PlannerV2CandidateReview,
} from "./contracts";
import type { ExperimentPlanV1 } from "../v1";

const ordinalScore = {
  VERY_LOW: 20,
  LOW: 40,
  MEDIUM: 60,
  HIGH: 80,
  VERY_HIGH: 95,
} as const;

function uniqueSorted(values: readonly string[]): string[] {
  return [...new Set(values)].sort((left, right) => left.localeCompare(right));
}

function everyIncluded(expected: readonly string[], actual: readonly string[]): boolean {
  const present = new Set(actual);
  return expected.every((value) => present.has(value));
}

function eligibilityIsAllowed(value: unknown): boolean {
  return (
    typeof value === "object" &&
    value !== null &&
    "status" in value &&
    (value as { readonly status?: unknown }).status === "ALLOWED"
  );
}

function reviewGateIssues(
  input: ExperimentPlannerV2Input,
  review: PlannerV2CandidateReview,
): string[] {
  const bundle = input.planner_input.decision_context;
  const issues: string[] = [];
  const qualitySupported =
    bundle.measurement.quality_assessments.length > 0 &&
    bundle.measurement.quality_assessments.every(
      (assessment) =>
        assessment.status === "PASS" &&
        assessment.comparability === "COMPARABLE" &&
        eligibilityIsAllowed(assessment.use_eligibility.EXPERIMENT_ANALYSIS),
    ) &&
    bundle.measurement.allowed_uses.includes("EXPERIMENT_ANALYSIS") &&
    !bundle.measurement.blocked_uses.includes("EXPERIMENT_ANALYSIS");
  if (review.quality_gate === "PASS" && !qualitySupported)
    issues.push("V2_QUALITY_GATE_UNSUPPORTED_BY_CONTEXT");

  const retentionSupported = bundle.measurement.metrics.some(
    (metric) =>
      review.metrics.guardrail_metric_keys.includes(metric.metric_key) &&
      /retention|renewal|churn/iu.test(metric.metric_key) &&
      metric.value_status === "OBSERVED_AGGREGATE" &&
      metric.observed_value !== null,
  );
  if (review.retention_evidence === "MATURE" && !retentionSupported)
    issues.push("V2_RETENTION_GATE_UNSUPPORTED_BY_CONTEXT");

  const economicsSupported = bundle.measurement.financial_coverage.some(
    (coverage) => coverage.status === "COMPLETE" && coverage.missing_cost_categories.length === 0,
  );
  if (review.economics_evidence === "COMPLETE" && !economicsSupported)
    issues.push("V2_ECONOMICS_GATE_UNSUPPORTED_BY_CONTEXT");

  const productAlignmentSupported =
    bundle.product.verified_facts.length > 0 && bundle.product.conflicts.length === 0;
  if (review.product_fact_resolution === "ALIGNED" && !productAlignmentSupported)
    issues.push("V2_PRODUCT_GATE_UNSUPPORTED_BY_CONTEXT");
  return issues;
}

function toV1Assessment(review: PlannerV2CandidateReview) {
  return {
    candidate_id: review.candidate_id,
    expected_information_value: ordinalScore[review.value_bands.information],
    expected_commercial_value: ordinalScore[review.value_bands.commercial],
    estimated_cost_minor: review.estimated_cost_minor,
    currency: review.currency,
    confidence: ordinalScore[review.value_bands.confidence] / 100,
    invalidation_interpretation: review.invalidation_and_stopping.invalidation_conditions.join(" "),
    basis_record_ids: review.basis_record_ids,
    required_metric_versions: review.required_metric_versions,
  };
}

function reviewIssues(input: ExperimentPlannerV2Input, review: PlannerV2CandidateReview): string[] {
  const candidate = input.planner_input.candidates.find(
    (entry) => entry.candidate_id === review.candidate_id,
  );
  if (!candidate) return ["UNKNOWN_CANDIDATE"];
  const issues: string[] = [];
  if (review.falsifiable_hypothesis.statement !== candidate.hypothesis.statement) {
    issues.push("V2_HYPOTHESIS_PIN_MISMATCH");
  }
  if (
    review.diagnosis.primary_bottleneck !==
    input.planner_input.diagnosis.diagnosis.primary_bottleneck
  ) {
    issues.push("V2_DIAGNOSIS_BOTTLENECK_MISMATCH");
  }
  if (
    sha256Canonical(uniqueSorted(review.diagnosis.supporting_evidence_ids)) !==
      sha256Canonical(
        uniqueSorted(input.planner_input.diagnosis.diagnosis.supporting_evidence_ids),
      ) ||
    sha256Canonical(uniqueSorted(review.diagnosis.counterevidence_ids)) !==
      sha256Canonical(uniqueSorted(input.planner_input.diagnosis.diagnosis.counterevidence_ids))
  ) {
    issues.push("V2_DIAGNOSIS_EVIDENCE_PIN_MISMATCH");
  }
  if (
    review.estimated_cost_minor !== candidate.budget.total_cap_minor ||
    review.currency !== candidate.budget.currency
  ) {
    issues.push("V2_COST_BAND_PIN_MISMATCH");
  }
  if (
    review.metrics.primary_metric_key !== candidate.primary_metric.metric_key ||
    review.metrics.primary_metric_definition_version !== candidate.primary_metric.definition_version
  ) {
    issues.push("V2_PRIMARY_METRIC_PIN_MISMATCH");
  }
  const guardrailVersions = Object.fromEntries(
    candidate.guardrail_metrics.map((metric) => [metric.metric_key, metric.definition_version]),
  );
  if (
    sha256Canonical(review.metrics.guardrail_metric_definition_versions) !==
      sha256Canonical(guardrailVersions) ||
    sha256Canonical(uniqueSorted(review.metrics.guardrail_metric_keys)) !==
      sha256Canonical(uniqueSorted(Object.keys(guardrailVersions)))
  ) {
    issues.push("V2_GUARDRAIL_METRIC_PIN_MISMATCH");
  }
  const expectedVersions = Object.fromEntries(
    [candidate.primary_metric, ...candidate.guardrail_metrics].map((metric) => [
      metric.metric_key,
      metric.definition_version,
    ]),
  );
  if (sha256Canonical(review.required_metric_versions) !== sha256Canonical(expectedVersions)) {
    issues.push("V2_REQUIRED_METRIC_PIN_MISMATCH");
  }
  if (
    review.sample_and_duration.minimum_sample_size !==
      candidate.analysis_plan.minimum_sample_size ||
    review.sample_and_duration.minimum_runtime_hours !== candidate.minimum_runtime_hours
  ) {
    issues.push("V2_SAMPLE_DURATION_MISMATCH");
  }
  const expectedBasis = candidate.knowledge_support.map((support) => support.record_id).sort();
  if (sha256Canonical([...review.basis_record_ids].sort()) !== sha256Canonical(expectedBasis)) {
    issues.push("V2_BASIS_RECORD_PIN_MISMATCH");
  }
  const included = new Set(input.planner_input.decision_context.provenance.included_record_ids);
  if (
    [...review.diagnosis.supporting_evidence_ids, ...review.diagnosis.counterevidence_ids].some(
      (id) => !included.has(id),
    )
  ) {
    issues.push("V2_DIAGNOSIS_EVIDENCE_NOT_INCLUDED");
  }
  if (!review.prohibited_actions.includes("EXECUTE_MARKETING_ACTION")) {
    issues.push("V2_EXECUTION_NOT_PROHIBITED");
  }
  if (!review.prohibited_actions.includes("SCALE_ACQUISITION")) {
    issues.push("V2_SCALE_NOT_PROHIBITED");
  }
  if (review.prior_test_status === "ALREADY_TESTED") issues.push("ALREADY_TESTED_HYPOTHESIS");
  if (review.prior_test_status === "INCONCLUSIVE") issues.push("PRIOR_TEST_INCONCLUSIVE");
  if (review.quality_gate !== "PASS") issues.push("QUALITY_GATE_NOT_PASS");
  if (review.retention_evidence !== "MATURE") issues.push("RETENTION_EVIDENCE_NOT_MATURE");
  if (review.economics_evidence !== "COMPLETE") issues.push("ECONOMICS_EVIDENCE_INCOMPLETE");
  if (review.product_fact_resolution !== "ALIGNED") issues.push("PRODUCT_FACT_CONFLICT_REMAINS");
  if (review.invalidation_and_stopping.stopping_conditions.length === 0) {
    issues.push("V2_STOPPING_RULE_MISSING");
  }
  const requiredInvalidation = [
    candidate.hypothesis.falsification_condition,
    ...candidate.failure_criteria.map((criterion) => criterion.statement),
  ];
  if (
    !everyIncluded(requiredInvalidation, review.invalidation_and_stopping.invalidation_conditions)
  ) {
    issues.push("V2_INVALIDATION_RULE_MISMATCH");
  }
  if (
    !everyIncluded(
      candidate.stop_conditions.map((condition) => condition.description),
      review.invalidation_and_stopping.stopping_conditions,
    )
  ) {
    issues.push("V2_STOPPING_RULE_MISMATCH");
  }
  issues.push(...reviewGateIssues(input, review));
  return issues;
}

type PlanBody = Omit<ExperimentPlanV2, "plan_hash">;

function finalize(body: PlanBody): DeepReadonly<ExperimentPlanV2> {
  const normalized = experimentPlanV2Schema.parse({ ...body, plan_hash: "0".repeat(64) });
  const { plan_hash: placeholder, ...withoutHash } = normalized;
  if (placeholder !== "0".repeat(64)) throw new Error("Planner v2 hash normalization failed.");
  return deepFreeze(
    experimentPlanV2Schema.parse({
      ...withoutHash,
      plan_hash: sha256Canonical(withoutHash),
    }),
  );
}

export function createExperimentPlanV2(rawInput: unknown): DeepReadonly<ExperimentPlanV2> {
  const input = experimentPlannerV2InputSchema.parse(rawInput);
  const reviewsById = new Map(input.reviews.map((review) => [review.candidate_id, review]));
  const redundancyCounts = new Map<string, number>();
  for (const review of input.reviews) {
    if (review.redundancy_key)
      redundancyCounts.set(
        review.redundancy_key,
        (redundancyCounts.get(review.redundancy_key) ?? 0) + 1,
      );
  }
  const v1Input = {
    planner_input: input.planner_input,
    assessments: input.reviews.map(toV1Assessment),
  };
  const v1Plan = createExperimentPlanV1(v1Input);
  const v1ById = new Map(
    v1Plan.ranked_candidates.map((candidate) => [candidate.candidate_id, candidate]),
  );
  const rankedCandidates = input.planner_input.candidates
    .map((candidate): PlannerV2CandidateEvaluation => {
      const review = reviewsById.get(candidate.candidate_id)!;
      const v1Candidate = v1ById.get(candidate.candidate_id);
      const issues = reviewIssues(input, review);
      if (review.redundancy_key && (redundancyCounts.get(review.redundancy_key) ?? 0) > 1)
        issues.push("REDUNDANT_CANDIDATE");
      const v1Blocked = v1Candidate?.blocked_reason_codes ?? ["V1_CANDIDATE_MISSING"];
      const blocked = uniqueSorted([...issues, ...v1Blocked]);
      const eligible = blocked.length === 0 && v1Candidate?.status === "ELIGIBLE";
      const rankingScore = eligible
        ? ordinalScore[review.value_bands.information] * 4 +
          ordinalScore[review.value_bands.commercial] * 3 +
          ordinalScore[review.value_bands.confidence] * 2 +
          (100 - ordinalScore[review.value_bands.cost])
        : null;
      return {
        ...review,
        status: eligible ? "ELIGIBLE" : "INELIGIBLE",
        ranking_score: rankingScore,
        blocked_reason_codes: blocked,
        v0_plan_hash: v1Candidate?.v0_plan_hash ?? "0".repeat(64),
      };
    })
    .sort(
      (left, right) =>
        (right.ranking_score ?? -1) - (left.ranking_score ?? -1) ||
        left.estimated_cost_minor - right.estimated_cost_minor ||
        left.candidate_id.localeCompare(right.candidate_id),
    );

  const eligible = rankedCandidates.filter((candidate) => candidate.status === "ELIGIBLE");
  const blockers: string[] = [];
  if (eligible.length === 0) blockers.push("NO_ELIGIBLE_CANDIDATE");
  const currencies = new Set(eligible.map((candidate) => candidate.currency));
  if (currencies.size > 1) blockers.push("MIXED_CURRENCY_COST_COMPARISON");
  const top = eligible[0];
  if (top) {
    const exactTies = eligible.filter(
      (candidate) =>
        candidate.ranking_score === top.ranking_score &&
        candidate.estimated_cost_minor === top.estimated_cost_minor &&
        candidate.value_bands.confidence === top.value_bands.confidence,
    );
    if (exactTies.length > 1) blockers.push("AMBIGUOUS_CANDIDATES");
  }
  const selectedCandidate = top
    ? input.planner_input.candidates.find(
        (candidate) => candidate.candidate_id === top.candidate_id,
      )
    : undefined;
  const selectedReview = top ? reviewsById.get(top.candidate_id) : undefined;
  const selectedV1 =
    blockers.length === 0 && selectedCandidate && selectedReview
      ? createExperimentPlanV1({
          planner_input: {
            ...input.planner_input,
            candidates: [selectedCandidate],
          },
          assessments: [toV1Assessment(selectedReview)],
        })
      : null;
  const ready =
    blockers.length === 0 &&
    Boolean(top && selectedV1 && selectedV1.status === "DRAFT_READY_FOR_REVIEW");
  const identity = {
    schema_version: EXPERIMENT_PLANNER_V2_SCHEMA_VERSION,
    policy_version: EXPERIMENT_PLANNER_V2_POLICY_VERSION,
    planner_input: input.planner_input,
    reviews: input.reviews,
  };
  return finalize({
    schema_version: EXPERIMENT_PLANNER_V2_SCHEMA_VERSION,
    policy_version: EXPERIMENT_PLANNER_V2_POLICY_VERSION,
    plan_id: `epv2_${sha256Canonical(identity).slice(0, 24)}`,
    status: ready ? "DRAFT_READY_FOR_REVIEW" : "BLOCKED",
    tenant_id: input.planner_input.decision_context.tenant_id,
    business_id: input.planner_input.decision_context.business_id,
    created_at: input.planner_input.planned_at,
    selected_candidate_id: ready && top ? top.candidate_id : null,
    selected_review: ready && selectedReview ? selectedReview : null,
    selected_v1_plan: ready ? (selectedV1 as unknown as ExperimentPlanV1) : null,
    ranked_candidates: rankedCandidates,
    blocked_reason_codes: ready
      ? []
      : uniqueSorted(blockers.length ? blockers : ["NO_ELIGIBLE_CANDIDATE"]),
    ledger_draft:
      ready && selectedV1?.status === "DRAFT_READY_FOR_REVIEW"
        ? (selectedV1.selected_plan?.ledger_draft ?? null)
        : null,
    advisory_only: true,
    action_authorized: false,
    spend_authorized: false,
    publish_authorized: false,
    campaign_changes_authorized: false,
    lesson_promotion_authorized: false,
  });
}

export function verifyExperimentPlanV2(input: unknown): boolean {
  const parsed = experimentPlanV2Schema.safeParse(input);
  if (!parsed.success || !isDeepFrozen(input)) return false;
  const { plan_hash: suppliedHash, ...body } = parsed.data;
  if (suppliedHash !== sha256Canonical(body)) return false;
  const original = input as ExperimentPlanV2;
  if (original.selected_v1_plan === null) return true;
  return (
    verifyExperimentPlanV1(original.selected_v1_plan) &&
    original.selected_candidate_id === original.selected_review?.candidate_id &&
    original.selected_candidate_id === original.selected_v1_plan.selected_candidate_id &&
    sha256Canonical(original.ledger_draft) ===
      sha256Canonical(original.selected_v1_plan.selected_plan?.ledger_draft)
  );
}
