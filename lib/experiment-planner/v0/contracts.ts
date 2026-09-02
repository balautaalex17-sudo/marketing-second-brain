import { z } from "zod";

import type { DecisionEvidenceBundle } from "../../decision-context/v0/contract";
import {
  analysisPlanSchema,
  assignmentSchema,
  budgetSchema,
  experimentDefinitionSchema,
  experimentDesignMethodValues,
  guardrailMetricSchema,
  hypothesisSchema,
  interventionSchema,
  primaryMetricSchema,
  stopConditionSchema,
  variantSchema,
} from "../../experiment-ledger/v0";
import { recommendedExperimentTypeValues } from "../../growth-diagnostician/v0";
import type { DecisionEvidenceGrowthDiagnosis } from "../../growth-diagnostician/v0/integration";

export const EXPERIMENT_PLANNER_SCHEMA_VERSION = "experiment-planner.v0.1" as const;
export const EXPERIMENT_PLANNER_POLICY_VERSION = "experiment-planner-policy.v0.1" as const;

export const experimentPlanStatusValues = ["DRAFT_READY_FOR_REVIEW", "BLOCKED"] as const;

export const candidateSupportFieldValues = [
  "HYPOTHESIS",
  "MECHANISM",
  "DESIGN",
  "PRIMARY_METRIC",
  "AUDIENCE",
  "VARIANTS",
  "GUARDRAILS",
  "RUNTIME_THRESHOLD",
  "SAMPLE_THRESHOLD",
  "BUDGET_CAPS",
  "FAILURE_CRITERIA",
  "ROLLBACK_CRITERIA",
  "REQUIRED_APPROVALS",
] as const;

export const plannerBlockedReasonCodeValues = [
  "DECISION_CONTEXT_INTEGRITY_FAILED",
  "DIAGNOSIS_INTEGRITY_FAILED",
  "SCOPE_OR_PIN_MISMATCH",
  "DIAGNOSIS_BLOCKED",
  "NEEDS_MEASUREMENT",
  "EXPERIMENT_USE_BLOCKED",
  "CONTEXT_STALE",
  "KNOWLEDGE_STALE",
  "EVIDENCE_CONTRADICTION",
  "NO_ELIGIBLE_CANDIDATE",
  "UNSUPPORTED_CANDIDATE",
  "DIAGNOSIS_TYPE_MISMATCH",
  "METRIC_DEFINITION_UNPINNED",
  "QUALITY_ASSESSMENT_MISSING",
  "PROFESSIONAL_ROUTE_UNPINNED",
  "SCHEDULE_INVALID",
  "LEDGER_COMPATIBILITY_FAILED",
  "AMBIGUOUS_CANDIDATES",
] as const;

const stableIdSchema = z.string().trim().min(1).max(200);
const statementSchema = z.string().trim().min(1).max(2_000);
const utcTimestampSchema = z.iso.datetime();
const hashSchema = z.string().regex(/^[a-f0-9]{64}$/u);

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isDecisionEvidenceBundleShape(value: unknown): value is DecisionEvidenceBundle {
  if (!isObject(value)) return false;
  const product = value.product;
  const measurement = value.measurement;
  const professional = value.professional;
  const provenance = value.provenance;
  return (
    isObject(product) &&
    Array.isArray(product.verified_facts) &&
    Array.isArray(product.hypotheses) &&
    Array.isArray(product.directives) &&
    Array.isArray(product.conflicts) &&
    isObject(measurement) &&
    Array.isArray(measurement.definition_versions) &&
    Array.isArray(measurement.quality_assessments) &&
    Array.isArray(measurement.allowed_uses) &&
    Array.isArray(measurement.blocked_uses) &&
    Array.isArray(measurement.blocking_reasons) &&
    isObject(professional) &&
    Array.isArray(professional.priors) &&
    Array.isArray(professional.qualifications) &&
    Array.isArray(professional.contradictions) &&
    isObject(provenance) &&
    Array.isArray(provenance.included_record_ids) &&
    Array.isArray(provenance.omission_audit) &&
    typeof provenance.constructed_at === "string" &&
    typeof provenance.bundle_hash === "string"
  );
}

function isGrowthDiagnosisShape(value: unknown): value is DecisionEvidenceGrowthDiagnosis {
  if (!isObject(value) || !isObject(value.evidence_pins) || !isObject(value.diagnosis)) {
    return false;
  }
  return (
    typeof value.diagnostic_projection_hash === "string" &&
    typeof value.evidence_pins.tenant_id === "string" &&
    typeof value.evidence_pins.business_id === "string" &&
    typeof value.evidence_pins.decision_evidence_bundle_hash === "string" &&
    Array.isArray(value.evidence_pins.allowed_uses) &&
    Array.isArray(value.evidence_pins.blocked_uses) &&
    Array.isArray(value.evidence_pins.blocking_reasons) &&
    Array.isArray(value.evidence_pins.definition_versions) &&
    Array.isArray(value.evidence_pins.quality_assessments) &&
    Array.isArray(value.evidence_pins.included_record_ids) &&
    Array.isArray(value.evidence_pins.omission_audit) &&
    typeof value.diagnosis.diagnosis_hash === "string" &&
    Array.isArray(value.diagnosis.supporting_evidence_ids)
  );
}

export const knowledgeSupportSchema = z
  .strictObject({
    record_id: stableIdSchema,
    supports: z.array(z.enum(candidateSupportFieldValues)).min(1),
  })
  .superRefine((value, context) => {
    if (new Set(value.supports).size !== value.supports.length) {
      context.addIssue({
        code: "custom",
        path: ["supports"],
        message: "Supported fields must be unique.",
      });
    }
  });

export const failureCriterionSchema = z.strictObject({
  criterion_id: stableIdSchema,
  statement: statementSchema,
  stop_condition_ids: z.array(stableIdSchema).min(1),
});

export const rollbackCriterionSchema = z.strictObject({
  criterion_id: stableIdSchema,
  trigger_stop_condition_ids: z.array(stableIdSchema).min(1),
  procedure: statementSchema,
  requires_human_approval: z.literal(true),
});

export const governedExperimentBlueprintSchema = z
  .strictObject({
    candidate_id: stableIdSchema,
    title: z.string().trim().min(1).max(300),
    recommended_experiment_type: z
      .enum(recommendedExperimentTypeValues)
      .refine((value) => value !== "NONE", "A candidate must name an experiment type."),
    hypothesis: hypothesisSchema,
    knowledge_support: z.array(knowledgeSupportSchema).min(1),
    design: z.strictObject({
      method: z.enum(experimentDesignMethodValues),
      comparison: z.enum([
        "CONCURRENT_CONTROL",
        "MATCHED_CONTROL",
        "HISTORICAL_BASELINE",
        "NO_CONTROL",
      ]),
      intervention: interventionSchema,
      variants: z.array(variantSchema).min(1),
      assignment: assignmentSchema,
      exposure: z.strictObject({
        population: statementSchema,
        exposure_unit: stableIdSchema,
        minimum_exposure: z.number().int().nonnegative(),
        maximum_exposure: z.number().int().positive(),
        planned_start_at: utcTimestampSchema,
        planned_end_at: utcTimestampSchema,
        eligibility_conditions: z.array(statementSchema).min(1),
        exclusion_conditions: z.array(statementSchema),
        action_authorized: z.literal(false),
      }),
    }),
    budget: budgetSchema,
    primary_metric: primaryMetricSchema,
    guardrail_metrics: z.array(guardrailMetricSchema).min(1),
    stop_conditions: z.array(stopConditionSchema).min(1),
    analysis_plan: analysisPlanSchema,
    minimum_runtime_hours: z.number().int().positive(),
    failure_criteria: z.array(failureCriterionSchema).min(1),
    rollback_criteria: z.array(rollbackCriterionSchema).min(1),
    expected_information_gain: z.enum(["HIGH", "MEDIUM", "LOW"]),
    reversibility: z.enum(["HIGH", "MEDIUM", "LOW"]),
    risk_level: z.enum(["LOW", "MEDIUM", "HIGH"]),
    estimated_effort: z.enum(["LOW", "MEDIUM", "HIGH"]),
    required_approvals: z.array(stableIdSchema).min(1),
  })
  .superRefine((value, context) => {
    const runtimeHours =
      (Date.parse(value.design.exposure.planned_end_at) -
        Date.parse(value.design.exposure.planned_start_at)) /
      3_600_000;
    if (runtimeHours < value.minimum_runtime_hours) {
      context.addIssue({
        code: "custom",
        path: ["minimum_runtime_hours"],
        message: "The planned window must cover the minimum runtime.",
      });
    }

    const stopIds = new Set(value.stop_conditions.map((condition) => condition.stop_condition_id));
    for (const [index, criterion] of value.failure_criteria.entries()) {
      if (criterion.stop_condition_ids.some((id) => !stopIds.has(id))) {
        context.addIssue({
          code: "custom",
          path: ["failure_criteria", index, "stop_condition_ids"],
          message: "Failure criteria may reference only registered stop conditions.",
        });
      }
    }
    for (const [index, criterion] of value.rollback_criteria.entries()) {
      if (criterion.trigger_stop_condition_ids.some((id) => !stopIds.has(id))) {
        context.addIssue({
          code: "custom",
          path: ["rollback_criteria", index, "trigger_stop_condition_ids"],
          message: "Rollback criteria may reference only registered stop conditions.",
        });
      }
    }
  });

export const experimentPlannerInputSchema = z
  .strictObject({
    decision_context: z.custom<DecisionEvidenceBundle>(
      isDecisionEvidenceBundleShape,
      "Decision Context must preserve the complete upstream contract shape.",
    ),
    diagnosis: z.custom<DecisionEvidenceGrowthDiagnosis>(
      isGrowthDiagnosisShape,
      "Growth diagnosis must preserve the complete upstream contract shape.",
    ),
    candidates: z.array(governedExperimentBlueprintSchema).max(50),
    planned_at: utcTimestampSchema,
    freshness_policy: z.strictObject({
      maximum_context_age_hours: z.number().int().positive(),
      maximum_knowledge_age_hours: z.number().int().positive(),
    }),
  })
  .superRefine((value, context) => {
    const candidateIds = value.candidates.map((candidate) => candidate.candidate_id);
    if (new Set(candidateIds).size !== candidateIds.length) {
      context.addIssue({
        code: "custom",
        path: ["candidates"],
        message: "Candidate IDs must be unique.",
      });
    }
  });

export const blockedReasonSchema = z.strictObject({
  code: z.enum(plannerBlockedReasonCodeValues),
  candidate_id: stableIdSchema.nullable(),
  record_ids: z.array(stableIdSchema),
  detail: z.string().trim().min(1).max(1_000),
});

export const knowledgeProvenanceSchema = z.strictObject({
  record_id: stableIdSchema,
  partition: z.enum([
    "PRODUCT_FACT",
    "PRODUCT_HYPOTHESIS",
    "PRODUCT_DIRECTIVE",
    "PROFESSIONAL_PRIOR",
    "PROFESSIONAL_QUALIFICATION",
  ]),
  record_hash: hashSchema,
  supports: z.array(z.enum(candidateSupportFieldValues)).min(1),
});

export const plannerProvenanceHashesSchema = z.strictObject({
  decision_evidence_bundle_hash: hashSchema.nullable(),
  diagnosis_hash: hashSchema.nullable(),
  product_context_hash: hashSchema.nullable(),
  product_memory_snapshot_hash: hashSchema.nullable(),
  measurement_snapshot_hash: hashSchema.nullable(),
  professional_release_hash: hashSchema.nullable(),
  professional_evidence_hash: hashSchema.nullable(),
  professional_route_plan_hash: hashSchema.nullable(),
  knowledge_set_hash: hashSchema.nullable(),
});

export const candidateDecisionSchema = z.strictObject({
  candidate_id: stableIdSchema,
  status: z.enum(["ELIGIBLE", "INELIGIBLE"]),
  score: z.number().int().nullable(),
  blocked_reason_codes: z.array(z.enum(plannerBlockedReasonCodeValues)),
});

const fixedCapabilityShape = {
  advisory_only: z.literal(true),
  action_authorized: z.literal(false),
  spend_authorized: z.literal(false),
  publish_authorized: z.literal(false),
  campaign_changes_authorized: z.literal(false),
  lesson_promotion_authorized: z.literal(false),
};

export const readyExperimentPlanSchema = z
  .strictObject({
    schema_version: z.literal(EXPERIMENT_PLANNER_SCHEMA_VERSION),
    policy_version: z.literal(EXPERIMENT_PLANNER_POLICY_VERSION),
    plan_id: z.string().regex(/^epv0_[a-f0-9]{24}$/u),
    status: z.literal("DRAFT_READY_FOR_REVIEW"),
    tenant_id: z.uuid(),
    business_id: z.uuid(),
    created_at: utcTimestampSchema,
    selected_candidate_id: stableIdSchema,
    hypothesis: hypothesisSchema,
    primary_metric: primaryMetricSchema,
    guardrails: z.array(guardrailMetricSchema).min(1),
    variants: z.array(variantSchema).min(1),
    audience: statementSchema,
    minimum_runtime_hours: z.number().int().positive(),
    minimum_sample_size: z.number().int().positive(),
    failure_criteria: z.array(failureCriterionSchema).min(1),
    rollback_criteria: z.array(rollbackCriterionSchema).min(1),
    knowledge_provenance: z.array(knowledgeProvenanceSchema).min(1),
    provenance_hashes: plannerProvenanceHashesSchema,
    blocked_reasons: z.array(blockedReasonSchema).length(0),
    candidates_considered: z.array(candidateDecisionSchema),
    required_approvals: z.array(stableIdSchema).min(1),
    ledger_draft: experimentDefinitionSchema,
    ...fixedCapabilityShape,
    plan_hash: hashSchema,
  })
  .superRefine((value, context) => {
    const matchingCandidates = value.candidates_considered.filter(
      (candidate) => candidate.candidate_id === value.selected_candidate_id,
    );
    if (matchingCandidates.length !== 1 || matchingCandidates[0]?.status !== "ELIGIBLE") {
      context.addIssue({
        code: "custom",
        path: ["selected_candidate_id"],
        message: "The selected candidate must identify one eligible considered candidate.",
      });
    }
  });

export const blockedExperimentPlanSchema = z.strictObject({
  schema_version: z.literal(EXPERIMENT_PLANNER_SCHEMA_VERSION),
  policy_version: z.literal(EXPERIMENT_PLANNER_POLICY_VERSION),
  plan_id: z.string().regex(/^epv0_[a-f0-9]{24}$/u),
  status: z.literal("BLOCKED"),
  tenant_id: z.string().min(1),
  business_id: z.string().min(1),
  created_at: utcTimestampSchema,
  selected_candidate_id: z.null(),
  hypothesis: z.null(),
  primary_metric: z.null(),
  guardrails: z.array(z.never()).length(0),
  variants: z.array(z.never()).length(0),
  audience: z.null(),
  minimum_runtime_hours: z.null(),
  minimum_sample_size: z.null(),
  failure_criteria: z.array(z.never()).length(0),
  rollback_criteria: z.array(z.never()).length(0),
  knowledge_provenance: z.array(z.never()).length(0),
  provenance_hashes: plannerProvenanceHashesSchema,
  blocked_reasons: z.array(blockedReasonSchema).min(1),
  candidates_considered: z.array(candidateDecisionSchema),
  required_approvals: z.array(z.never()).length(0),
  ledger_draft: z.null(),
  ...fixedCapabilityShape,
  plan_hash: hashSchema,
});

export const experimentPlanSchema = z.discriminatedUnion("status", [
  readyExperimentPlanSchema,
  blockedExperimentPlanSchema,
]);

export type CandidateSupportField = (typeof candidateSupportFieldValues)[number];
export type PlannerBlockedReasonCode = (typeof plannerBlockedReasonCodeValues)[number];
export type GovernedExperimentBlueprint = z.infer<typeof governedExperimentBlueprintSchema>;
export type ExperimentPlannerInput = z.infer<typeof experimentPlannerInputSchema>;
export type BlockedReason = z.infer<typeof blockedReasonSchema>;
export type KnowledgeProvenance = z.infer<typeof knowledgeProvenanceSchema>;
export type CandidateDecision = z.infer<typeof candidateDecisionSchema>;
export type ReadyExperimentPlan = z.infer<typeof readyExperimentPlanSchema>;
export type BlockedExperimentPlan = z.infer<typeof blockedExperimentPlanSchema>;
export type ExperimentPlan = z.infer<typeof experimentPlanSchema>;
