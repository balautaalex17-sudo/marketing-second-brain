import { z } from "zod";

import { experimentPlanV1Schema } from "../v1";
import { experimentPlannerInputSchema } from "../v0";

export const EXPERIMENT_PLANNER_V2_SCHEMA_VERSION = "experiment-planner.v2.0" as const;
export const EXPERIMENT_PLANNER_V2_POLICY_VERSION = "experiment-planner-policy.v2.0" as const;

export const plannerV2OrdinalBandValues = [
  "VERY_LOW",
  "LOW",
  "MEDIUM",
  "HIGH",
  "VERY_HIGH",
] as const;
export const plannerV2StatusValues = ["DRAFT_READY_FOR_REVIEW", "BLOCKED"] as const;

const stableIdSchema = z.string().trim().min(1).max(200);
const statementSchema = z.string().trim().min(1).max(2_000);
const hashSchema = z.string().regex(/^[a-f0-9]{64}$/u);
const metricVersionsSchema = z.record(stableIdSchema, z.number().int().positive());

/** A review is authored before planning. The planner never invents an answer for a missing field. */
export const plannerV2CandidateReviewSchema = z
  .strictObject({
    candidate_id: stableIdSchema,
    falsifiable_hypothesis: z.strictObject({
      statement: statementSchema,
      positive_interpretation: statementSchema,
      null_interpretation: statementSchema,
      negative_interpretation: statementSchema,
    }),
    diagnosis: z.strictObject({
      primary_bottleneck: stableIdSchema,
      supporting_evidence_ids: z.array(stableIdSchema),
      counterevidence_ids: z.array(stableIdSchema),
    }),
    value_bands: z.strictObject({
      information: z.enum(plannerV2OrdinalBandValues),
      commercial: z.enum(plannerV2OrdinalBandValues),
      cost: z.enum(plannerV2OrdinalBandValues),
      confidence: z.enum(plannerV2OrdinalBandValues),
    }),
    uncertainty: z
      .strictObject({
        known_unknowns: z.array(statementSchema),
        expected_range: z.strictObject({
          lower: z.number().finite(),
          upper: z.number().finite(),
          unit: stableIdSchema,
        }),
      })
      .superRefine((value, context) => {
        if (value.expected_range.upper < value.expected_range.lower) {
          context.addIssue({
            code: "custom",
            path: ["expected_range"],
            message: "Expected range must be ordered.",
          });
        }
      }),
    metrics: z.strictObject({
      primary_metric_key: stableIdSchema,
      primary_metric_definition_version: z.number().int().positive(),
      guardrail_metric_keys: z.array(stableIdSchema),
      guardrail_metric_definition_versions: metricVersionsSchema,
    }),
    sample_and_duration: z.strictObject({
      minimum_sample_size: z.number().int().positive(),
      minimum_runtime_hours: z.number().int().positive(),
    }),
    invalidation_and_stopping: z.strictObject({
      invalidation_conditions: z.array(statementSchema).min(1),
      stopping_conditions: z.array(statementSchema).min(1),
    }),
    prerequisites: z.array(statementSchema),
    prohibited_actions: z.array(stableIdSchema).min(1),
    /** Optional upstream gates let v2 represent already-tested, redundant, and conflicted work. */
    prior_test_status: z.enum(["NOT_TESTED", "ALREADY_TESTED", "INCONCLUSIVE"]),
    redundancy_key: stableIdSchema.nullable(),
    quality_gate: z.enum(["PASS", "PARTIAL", "FAIL"]),
    retention_evidence: z.enum(["MATURE", "IMMATURE", "UNAVAILABLE"]),
    economics_evidence: z.enum(["COMPLETE", "PARTIAL", "UNAVAILABLE"]),
    product_fact_resolution: z.enum(["ALIGNED", "CONFLICTING", "UNRESOLVED"]),
    basis_record_ids: z.array(stableIdSchema).min(1),
    required_metric_versions: metricVersionsSchema,
    estimated_cost_minor: z.number().int().nonnegative(),
    currency: z.string().regex(/^[A-Z]{3}$/u),
  })
  .superRefine((value, context) => {
    if (new Set(value.basis_record_ids).size !== value.basis_record_ids.length) {
      context.addIssue({
        code: "custom",
        path: ["basis_record_ids"],
        message: "Basis record IDs must be unique.",
      });
    }
    if (
      new Set(value.diagnosis.supporting_evidence_ids).size !==
      value.diagnosis.supporting_evidence_ids.length
    ) {
      context.addIssue({
        code: "custom",
        path: ["diagnosis", "supporting_evidence_ids"],
        message: "Supporting evidence IDs must be unique.",
      });
    }
    if (value.metrics.primary_metric_key in value.metrics.guardrail_metric_definition_versions) {
      context.addIssue({
        code: "custom",
        path: ["metrics"],
        message: "Primary metric cannot also be a guardrail.",
      });
    }
  });

export const experimentPlannerV2InputSchema = z
  .strictObject({
    planner_input: experimentPlannerInputSchema,
    reviews: z.array(plannerV2CandidateReviewSchema).max(50),
  })
  .superRefine((value, context) => {
    const candidateIds = value.planner_input.candidates.map((candidate) => candidate.candidate_id);
    const reviewIds = value.reviews.map((review) => review.candidate_id);
    if (new Set(reviewIds).size !== reviewIds.length) {
      context.addIssue({
        code: "custom",
        path: ["reviews"],
        message: "Review candidate IDs must be unique.",
      });
    }
    if (
      candidateIds.length !== reviewIds.length ||
      candidateIds.some((id) => !reviewIds.includes(id))
    ) {
      context.addIssue({
        code: "custom",
        path: ["reviews"],
        message: "Every candidate requires exactly one v2 review.",
      });
    }
  });

export type PlannerV2CandidateReview = z.infer<typeof plannerV2CandidateReviewSchema>;
export type ExperimentPlannerV2Input = z.infer<typeof experimentPlannerV2InputSchema>;

export const plannerV2CandidateEvaluationSchema = plannerV2CandidateReviewSchema.extend({
  status: z.enum(["ELIGIBLE", "INELIGIBLE"]),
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

export const experimentPlanV2Schema = z
  .strictObject({
    schema_version: z.literal(EXPERIMENT_PLANNER_V2_SCHEMA_VERSION),
    policy_version: z.literal(EXPERIMENT_PLANNER_V2_POLICY_VERSION),
    plan_id: z.string().regex(/^epv2_[a-f0-9]{24}$/u),
    status: z.enum(plannerV2StatusValues),
    tenant_id: stableIdSchema,
    business_id: stableIdSchema,
    created_at: z.iso.datetime(),
    selected_candidate_id: stableIdSchema.nullable(),
    selected_review: plannerV2CandidateReviewSchema.nullable(),
    selected_v1_plan: experimentPlanV1Schema.nullable(),
    ranked_candidates: z.array(plannerV2CandidateEvaluationSchema),
    blocked_reason_codes: z.array(stableIdSchema),
    ledger_draft: z.unknown().nullable(),
    ...fixedCapabilityShape,
    plan_hash: hashSchema,
  })
  .superRefine((value, context) => {
    const ready = value.status === "DRAFT_READY_FOR_REVIEW";
    if (
      ready !==
      Boolean(
        value.selected_candidate_id &&
        value.selected_review &&
        value.selected_v1_plan &&
        value.ledger_draft,
      )
    ) {
      context.addIssue({
        code: "custom",
        path: ["status"],
        message: "Ready v2 plans require a selected review, v1 plan, and Ledger draft.",
      });
    }
    if (
      !ready &&
      (value.selected_candidate_id !== null ||
        value.selected_review !== null ||
        value.selected_v1_plan !== null ||
        value.ledger_draft !== null)
    ) {
      context.addIssue({
        code: "custom",
        path: ["selected_candidate_id"],
        message: "Blocked v2 plans cannot contain selected output.",
      });
    }
    if (ready !== (value.blocked_reason_codes.length === 0)) {
      context.addIssue({
        code: "custom",
        path: ["blocked_reason_codes"],
        message: "Only blocked plans may carry blocking reasons.",
      });
    }
    if (
      ready &&
      (value.selected_review?.candidate_id !== value.selected_candidate_id ||
        value.selected_v1_plan?.selected_candidate_id !== value.selected_candidate_id)
    ) {
      context.addIssue({
        code: "custom",
        path: ["selected_candidate_id"],
        message: "Planner v2 selected artifacts must identify the same candidate.",
      });
    }
  });

export type PlannerV2CandidateEvaluation = z.infer<typeof plannerV2CandidateEvaluationSchema>;
export type ExperimentPlanV2 = z.infer<typeof experimentPlanV2Schema>;
