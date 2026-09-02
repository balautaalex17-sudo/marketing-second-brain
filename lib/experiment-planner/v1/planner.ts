import { sha256Canonical } from "../../decision-context/v0/canonical";
import { deepFreeze, isDeepFrozen, type DeepReadonly } from "../../experiment-ledger/v0";
import { createExperimentPlan, verifyExperimentPlan } from "../v0";

import {
  EXPERIMENT_PLANNER_V1_POLICY_VERSION,
  EXPERIMENT_PLANNER_V1_SCHEMA_VERSION,
  experimentPlanV1Schema,
  experimentPlannerV1InputSchema,
  type ExperimentCandidateAssessmentV1,
  type ExperimentPlanV1,
  type ExperimentPlannerV1Input,
  type PlannerV1CandidateEvaluation,
} from "./contracts";

const stableUnique = (values: readonly string[]) =>
  [...new Set(values)].sort((left, right) => left.localeCompare(right));

function metricVersions(candidate: {
  readonly primary_metric: { readonly metric_key: string; readonly definition_version: number };
  readonly guardrail_metrics: readonly {
    readonly metric_key: string;
    readonly definition_version: number;
  }[];
}): Record<string, number> {
  return Object.fromEntries(
    [candidate.primary_metric, ...candidate.guardrail_metrics]
      .map((metric) => [metric.metric_key, metric.definition_version] as const)
      .sort(([left], [right]) => left.localeCompare(right)),
  );
}

function assessmentIssues(
  candidate: ExperimentPlannerV1Input["planner_input"]["candidates"][number],
  assessment: ExperimentCandidateAssessmentV1,
): string[] {
  const issues: string[] = [];
  if (
    sha256Canonical(metricVersions(candidate)) !==
    sha256Canonical(assessment.required_metric_versions)
  ) {
    issues.push("ASSESSMENT_METRIC_PIN_MISMATCH");
  }
  if (
    assessment.estimated_cost_minor !== candidate.budget.total_cap_minor ||
    assessment.currency !== candidate.budget.currency
  ) {
    issues.push("ASSESSMENT_COST_MISMATCH");
  }
  const expectedBasis = candidate.knowledge_support
    .map((support) => support.record_id)
    .sort((left, right) => left.localeCompare(right));
  const suppliedBasis = [...assessment.basis_record_ids].sort((left, right) =>
    left.localeCompare(right),
  );
  if (sha256Canonical(expectedBasis) !== sha256Canonical(suppliedBasis)) {
    issues.push("ASSESSMENT_EVIDENCE_PIN_MISMATCH");
  }
  return issues;
}

function rankingScore(assessment: ExperimentCandidateAssessmentV1): number {
  return (
    assessment.expected_information_value * 4 +
    assessment.expected_commercial_value * 3 +
    Math.round(assessment.confidence * 100) * 2
  );
}

function compareCandidates(
  left: PlannerV1CandidateEvaluation,
  right: PlannerV1CandidateEvaluation,
): number {
  return (
    (right.ranking_score ?? -1) - (left.ranking_score ?? -1) ||
    left.estimated_cost_minor - right.estimated_cost_minor ||
    right.confidence - left.confidence ||
    left.candidate_id.localeCompare(right.candidate_id)
  );
}

type PlanBody = Omit<ExperimentPlanV1, "plan_hash">;

function finalize(body: PlanBody): DeepReadonly<ExperimentPlanV1> {
  const normalized = experimentPlanV1Schema.parse({
    ...body,
    plan_hash: "0".repeat(64),
  });
  const { plan_hash: placeholder, ...normalizedBody } = normalized;
  if (placeholder !== "0".repeat(64)) {
    throw new Error("Planner v1 hash normalization failed.");
  }
  return deepFreeze(
    experimentPlanV1Schema.parse({
      ...normalizedBody,
      plan_hash: sha256Canonical(normalizedBody),
    }),
  );
}

export function createExperimentPlanV1(rawInput: unknown): DeepReadonly<ExperimentPlanV1> {
  const input = experimentPlannerV1InputSchema.parse(rawInput);
  const assessmentByCandidate = new Map(
    input.assessments.map((assessment) => [assessment.candidate_id, assessment]),
  );
  const v0PlanByCandidate = new Map();

  const rankedCandidates = input.planner_input.candidates
    .map((candidate): PlannerV1CandidateEvaluation => {
      const assessment = assessmentByCandidate.get(candidate.candidate_id)!;
      const v0Plan = createExperimentPlan({ ...input.planner_input, candidates: [candidate] });
      v0PlanByCandidate.set(candidate.candidate_id, v0Plan);
      const reasons = [
        ...assessmentIssues(candidate, assessment),
        ...(v0Plan.status === "BLOCKED" ? v0Plan.blocked_reasons.map((reason) => reason.code) : []),
      ];
      const eligible = reasons.length === 0 && v0Plan.status === "DRAFT_READY_FOR_REVIEW";
      return {
        ...assessment,
        status: eligible ? "ELIGIBLE" : "INELIGIBLE",
        ranking_score: eligible ? rankingScore(assessment) : null,
        blocked_reason_codes: stableUnique(reasons),
        v0_plan_hash: v0Plan.plan_hash,
      };
    })
    .sort(compareCandidates);

  const eligible = rankedCandidates.filter((candidate) => candidate.status === "ELIGIBLE");
  const currencies = new Set(eligible.map((candidate) => candidate.currency));
  const blockers: string[] = [];
  if (currencies.size > 1) blockers.push("MIXED_CURRENCY_COST_COMPARISON");
  if (eligible.length === 0) blockers.push("NO_ELIGIBLE_CANDIDATE");

  const top = eligible[0];
  if (top) {
    const exactTies = eligible.filter(
      (candidate) =>
        candidate.ranking_score === top.ranking_score &&
        candidate.estimated_cost_minor === top.estimated_cost_minor &&
        candidate.confidence === top.confidence,
    );
    if (exactTies.length > 1) blockers.push("AMBIGUOUS_CANDIDATES");
  }

  const selectedPlan =
    blockers.length === 0 && top ? v0PlanByCandidate.get(top.candidate_id) : null;
  const ready = selectedPlan?.status === "DRAFT_READY_FOR_REVIEW";
  const identity = {
    schema_version: EXPERIMENT_PLANNER_V1_SCHEMA_VERSION,
    policy_version: EXPERIMENT_PLANNER_V1_POLICY_VERSION,
    planner_input: input.planner_input,
    assessments: input.assessments,
  };

  return finalize({
    schema_version: EXPERIMENT_PLANNER_V1_SCHEMA_VERSION,
    policy_version: EXPERIMENT_PLANNER_V1_POLICY_VERSION,
    plan_id: `epv1_${sha256Canonical(identity).slice(0, 24)}`,
    status: ready ? "DRAFT_READY_FOR_REVIEW" : "BLOCKED",
    tenant_id: input.planner_input.decision_context.tenant_id,
    business_id: input.planner_input.decision_context.business_id,
    created_at: input.planner_input.planned_at,
    selected_candidate_id: ready ? top.candidate_id : null,
    selected_plan: ready ? selectedPlan : null,
    ranked_candidates: rankedCandidates,
    blocked_reason_codes: ready
      ? []
      : stableUnique(blockers.length ? blockers : ["NO_ELIGIBLE_CANDIDATE"]),
    advisory_only: true,
    action_authorized: false,
    spend_authorized: false,
    publish_authorized: false,
    campaign_changes_authorized: false,
    lesson_promotion_authorized: false,
  });
}

export function verifyExperimentPlanV1(input: unknown): boolean {
  const parsed = experimentPlanV1Schema.safeParse(input);
  if (!parsed.success || !isDeepFrozen(input)) return false;
  const { plan_hash: suppliedHash, ...body } = parsed.data;
  if (suppliedHash !== sha256Canonical(body)) return false;
  const original = input as ExperimentPlanV1;
  return (
    original.selected_plan === null ||
    (original.selected_candidate_id === original.selected_plan.selected_candidate_id &&
      verifyExperimentPlan(original.selected_plan))
  );
}
