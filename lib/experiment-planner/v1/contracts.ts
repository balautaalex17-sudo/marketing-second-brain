import { z } from "zod";

import { experimentPlanSchema, experimentPlannerInputSchema } from "../v0";

export const EXPERIMENT_PLANNER_V1_SCHEMA_VERSION = "experiment-planner.v1.0" as const;
export const EXPERIMENT_PLANNER_V1_POLICY_VERSION = "experiment-planner-policy.v1.0" as const;

const stableIdSchema = z.string().trim().min(1).max(200);
const hashSchema = z.string().regex(/^[a-f0-9]{64}$/u);
const currencySchema = z.string().regex(/^[A-Z]{3}$/u);

export const experimentCandidateAssessmentV1Schema = z
  .strictObject({
    candidate_id: stableIdSchema,
    expected_information_value: z.number().int().min(0).max(100),
    expected_commercial_value: z.number().int().min(0).max(100),
    estimated_cost_minor: z.number().int().nonnegative(),
    currency: currencySchema,
    confidence: z.number().min(0).max(1),
    invalidation_interpretation: z.string().trim().min(1).max(2_000),
    basis_record_ids: z.array(stableIdSchema).min(1),
    required_metric_versions: z.record(stableIdSchema, z.number().int().positive()),
  })
  .superRefine((value, context) => {
    if (new Set(value.basis_record_ids).size !== value.basis_record_ids.length) {
      context.addIssue({
        code: "custom",
        path: ["basis_record_ids"],
        message: "Assessment basis record IDs must be unique.",
      });
    }
  });

export const experimentPlannerV1InputSchema = z
  .strictObject({
    planner_input: experimentPlannerInputSchema,
    assessments: z.array(experimentCandidateAssessmentV1Schema).max(50),
  })
  .superRefine((value, context) => {
    const candidateIds = value.planner_input.candidates.map((candidate) => candidate.candidate_id);
    const assessmentIds = value.assessments.map((assessment) => assessment.candidate_id);
    if (new Set(assessmentIds).size !== assessmentIds.length) {
      context.addIssue({
        code: "custom",
        path: ["assessments"],
        message: "Assessment candidate IDs must be unique.",
      });
    }
    if (
      candidateIds.length !== assessmentIds.length ||
      candidateIds.some((candidateId) => !assessmentIds.includes(candidateId))
    ) {
      context.addIssue({
        code: "custom",
        path: ["assessments"],
        message: "Every governed candidate requires exactly one v1 assessment.",
      });
    }
  });

export const plannerV1CandidateStatusValues = ["ELIGIBLE", "INELIGIBLE"] as const;

export const plannerV1CandidateEvaluationSchema = z.strictObject({
  candidate_id: stableIdSchema,
  status: z.enum(plannerV1CandidateStatusValues),
  expected_information_value: z.number().int().min(0).max(100),
  expected_commercial_value: z.number().int().min(0).max(100),
  estimated_cost_minor: z.number().int().nonnegative(),
  currency: currencySchema,
  confidence: z.number().min(0).max(1),
  invalidation_interpretation: z.string().trim().min(1).max(2_000),
  basis_record_ids: z.array(stableIdSchema).min(1),
  required_metric_versions: z.record(stableIdSchema, z.number().int().positive()),
  ranking_score: z.number().int().nullable(),
  blocked_reason_codes: z.array(stableIdSchema),
  v0_plan_hash: hashSchema,
});

const fixedCapabilityShape = {
  advisory_only: z.literal(true),
  action_authorized: z.literal(false),
  spend_authorized: z.literal(false),
  publish_authorized: z.literal(false),
  campaign_changes_authorized: z.literal(false),
  lesson_promotion_authorized: z.literal(false),
};

export const experimentPlanV1Schema = z
  .strictObject({
    schema_version: z.literal(EXPERIMENT_PLANNER_V1_SCHEMA_VERSION),
    policy_version: z.literal(EXPERIMENT_PLANNER_V1_POLICY_VERSION),
    plan_id: z.string().regex(/^epv1_[a-f0-9]{24}$/u),
    status: z.enum(["DRAFT_READY_FOR_REVIEW", "BLOCKED"]),
    tenant_id: stableIdSchema,
    business_id: stableIdSchema,
    created_at: z.iso.datetime(),
    selected_candidate_id: stableIdSchema.nullable(),
    selected_plan: experimentPlanSchema.nullable(),
    ranked_candidates: z.array(plannerV1CandidateEvaluationSchema),
    blocked_reason_codes: z.array(stableIdSchema),
    ...fixedCapabilityShape,
    plan_hash: hashSchema,
  })
  .superRefine((value, context) => {
    const ready = value.status === "DRAFT_READY_FOR_REVIEW";
    if (ready !== Boolean(value.selected_candidate_id && value.selected_plan)) {
      context.addIssue({
        code: "custom",
        path: ["status"],
        message: "A ready v1 plan requires one selected v0 plan; a blocked plan requires none.",
      });
    }
    if (ready && value.selected_plan?.status !== "DRAFT_READY_FOR_REVIEW") {
      context.addIssue({
        code: "custom",
        path: ["selected_plan"],
        message: "A selected v0 plan must be ready for human review.",
      });
    }
    if (ready && value.selected_plan?.selected_candidate_id !== value.selected_candidate_id) {
      context.addIssue({
        code: "custom",
        path: ["selected_candidate_id"],
        message: "Planner v1 and its selected v0 plan must identify the same candidate.",
      });
    }
    if (ready !== (value.blocked_reason_codes.length === 0)) {
      context.addIssue({
        code: "custom",
        path: ["blocked_reason_codes"],
        message: "Only blocked plans may carry blocking reasons.",
      });
    }
  });

export type ExperimentPlannerV1Input = z.infer<typeof experimentPlannerV1InputSchema>;
export type ExperimentCandidateAssessmentV1 = z.infer<typeof experimentCandidateAssessmentV1Schema>;
export type PlannerV1CandidateEvaluation = z.infer<typeof plannerV1CandidateEvaluationSchema>;
export type ExperimentPlanV1 = z.infer<typeof experimentPlanV1Schema>;
