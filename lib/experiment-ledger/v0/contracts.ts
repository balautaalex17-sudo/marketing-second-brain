import { z } from "zod";

export const experimentLedgerSchemaVersion = "experiment-ledger.v0.1" as const;
export const experimentLedgerPolicyVersion = "experiment-ledger-policy.v0.1" as const;

export const experimentStateValues = Object.freeze([
  "DRAFT",
  "READY_FOR_REVIEW",
  "APPROVED",
  "SCHEDULED",
  "RUNNING",
  "PAUSED",
  "STOPPED",
  "COMPLETED",
  "ANALYZED",
  "LESSON_CANDIDATE",
  "REJECTED",
  "INVALIDATED",
] as const);

export const causalStatusValues = Object.freeze([
  "DESCRIPTIVE_ONLY",
  "OBSERVATIONAL_ASSOCIATION",
  "QUASI_EXPERIMENTAL",
  "RANDOMIZED_EXPERIMENT",
  "CAUSAL_NOT_ESTABLISHED",
  "INVALID_MEASUREMENT",
  "INSUFFICIENT_SAMPLE",
] as const);

export const lessonStateValues = Object.freeze([
  "OBSERVATION",
  "LOCAL_LESSON_CANDIDATE",
  "REVIEWED_LOCAL_LESSON",
  "REPLICATED_LOCAL_LESSON",
] as const);

export const experimentDesignMethodValues = Object.freeze([
  "RANDOMIZED_CONTROLLED",
  "QUASI_EXPERIMENTAL",
  "OBSERVATIONAL",
  "BEFORE_AFTER",
  "DESCRIPTIVE",
] as const);

export const experimentStateTransitions = Object.freeze({
  DRAFT: Object.freeze(["READY_FOR_REVIEW", "REJECTED", "INVALIDATED"] as const),
  READY_FOR_REVIEW: Object.freeze(["DRAFT", "APPROVED", "REJECTED", "INVALIDATED"] as const),
  APPROVED: Object.freeze(["SCHEDULED", "REJECTED", "INVALIDATED"] as const),
  SCHEDULED: Object.freeze(["RUNNING", "PAUSED", "STOPPED", "REJECTED", "INVALIDATED"] as const),
  RUNNING: Object.freeze(["PAUSED", "STOPPED", "COMPLETED", "INVALIDATED"] as const),
  PAUSED: Object.freeze(["RUNNING", "STOPPED", "INVALIDATED"] as const),
  STOPPED: Object.freeze(["ANALYZED", "INVALIDATED"] as const),
  COMPLETED: Object.freeze(["ANALYZED", "INVALIDATED"] as const),
  ANALYZED: Object.freeze(["LESSON_CANDIDATE", "INVALIDATED"] as const),
  LESSON_CANDIDATE: Object.freeze(["INVALIDATED"] as const),
  REJECTED: Object.freeze([] as const),
  INVALIDATED: Object.freeze([] as const),
}) satisfies Readonly<
  Record<(typeof experimentStateValues)[number], readonly (typeof experimentStateValues)[number][]>
>;

const stableIdSchema = z.string().trim().min(1).max(200);
const statementSchema = z.string().trim().min(1).max(2_000);
const hashSchema = z.string().regex(/^[a-f0-9]{64}$/, "Expected a lowercase SHA-256 hash.");
const utcTimestampSchema = z.iso.datetime();
const currencySchema = z.string().regex(/^[A-Z]{3}$/, "Currency must be ISO 4217 uppercase.");

function hasUniqueValues(values: readonly string[]): boolean {
  return new Set(values).size === values.length;
}

function sameVersionRecord(
  left: Readonly<Record<string, number>>,
  right: Readonly<Record<string, number>>,
): boolean {
  const leftEntries = Object.entries(left).sort(([leftKey], [rightKey]) =>
    leftKey.localeCompare(rightKey),
  );
  const rightEntries = Object.entries(right).sort(([leftKey], [rightKey]) =>
    leftKey.localeCompare(rightKey),
  );
  return JSON.stringify(leftEntries) === JSON.stringify(rightEntries);
}

export const metricDefinitionVersionsSchema = z
  .record(stableIdSchema, z.number().int().positive())
  .refine((versions) => Object.keys(versions).length > 0, {
    message: "At least one metric definition version must be pinned.",
  });

export const contextPinsSchema = z.strictObject({
  product_context_hash: hashSchema,
  product_memory_snapshot_hash: hashSchema,
  professional_release_hash: hashSchema,
  route_plan_hash: hashSchema,
  measurement_snapshot_hash: hashSchema,
  diagnosis_hash: hashSchema,
  metric_definition_versions: metricDefinitionVersionsSchema,
  quality_assessment_ids: z
    .array(stableIdSchema)
    .min(1)
    .refine(hasUniqueValues, "Quality assessment IDs must be unique."),
});

export const diagnosisReferenceSchema = z.strictObject({
  diagnosis_id: stableIdSchema,
  diagnosis_hash: hashSchema,
  contract_version: stableIdSchema,
  reconciliation_status: z.enum(["GENERIC_REFERENCE", "RECONCILED"]),
  tenant_id: z.uuid(),
  business_id: z.uuid(),
});

export const hypothesisSchema = z.strictObject({
  hypothesis_id: stableIdSchema,
  statement: statementSchema,
  mechanism: statementSchema,
  predicted_direction: z.enum(["INCREASE", "DECREASE", "NO_CHANGE"]),
  falsification_condition: statementSchema,
  rationale_evidence_refs: z.array(stableIdSchema).min(1),
  pretest_confidence: z.strictObject({
    value: z.number().min(0).max(1),
    basis: statementSchema,
  }),
});

export const interventionSchema = z.strictObject({
  intervention_id: stableIdSchema,
  intervention_type: stableIdSchema,
  description: statementSchema,
  version: stableIdSchema,
  changed_variables: z.array(stableIdSchema).min(1),
  execution_mode: z.literal("OFFLINE_CONTRACT_ONLY"),
});

export const variantSchema = z.strictObject({
  variant_id: stableIdSchema,
  role: z.enum(["CONTROL", "TREATMENT", "OBSERVED_BASELINE"]),
  label: stableIdSchema,
  intervention_ids: z.array(stableIdSchema),
  allocation: z.number().gt(0).lte(1),
});

export const assignmentSchema = z.strictObject({
  method: z.enum(["RANDOM", "RULE_BASED", "SELF_SELECTED", "NONE"]),
  unit: stableIdSchema,
  randomization_salt_hash: hashSchema.optional(),
  allocation_by_variant: z.record(stableIdSchema, z.number().gt(0).lte(1)),
  stratification_keys: z.array(stableIdSchema),
});

export const exposurePlanSchema = z
  .strictObject({
    population: statementSchema,
    exposure_unit: stableIdSchema,
    minimum_exposure: z.number().int().nonnegative(),
    maximum_exposure: z.number().int().positive(),
    planned_start_at: utcTimestampSchema,
    planned_end_at: utcTimestampSchema,
    eligibility_conditions: z.array(statementSchema).min(1),
    exclusion_conditions: z.array(statementSchema),
    action_authorized: z.literal(false),
  })
  .superRefine((value, context) => {
    if (value.minimum_exposure > value.maximum_exposure) {
      context.addIssue({
        code: "custom",
        message: "Minimum exposure cannot exceed maximum exposure.",
        path: ["minimum_exposure"],
      });
    }
    if (Date.parse(value.planned_start_at) >= Date.parse(value.planned_end_at)) {
      context.addIssue({
        code: "custom",
        message: "Exposure must end after it starts.",
        path: ["planned_end_at"],
      });
    }
  });

export const budgetSchema = z
  .strictObject({
    currency: currencySchema,
    total_cap_minor: z.number().int().nonnegative(),
    daily_cap_minor: z.number().int().nonnegative(),
    approval_reference_id: stableIdSchema,
    spend_authorized: z.literal(false),
  })
  .superRefine((value, context) => {
    if (value.daily_cap_minor > value.total_cap_minor) {
      context.addIssue({
        code: "custom",
        message: "Daily budget cap cannot exceed the experiment cap.",
        path: ["daily_cap_minor"],
      });
    }
  });

const metricReferenceShape = {
  metric_key: stableIdSchema,
  definition_version: z.number().int().positive(),
  unit: stableIdSchema,
  observation_window: statementSchema,
};

export const primaryMetricSchema = z.strictObject({
  ...metricReferenceShape,
  desired_direction: z.enum(["INCREASE", "DECREASE"]),
  minimum_useful_effect: z.number().nonnegative(),
});

export const guardrailMetricSchema = z.strictObject({
  ...metricReferenceShape,
  harm_operator: z.enum(["LT", "LTE", "GT", "GTE"]),
  harm_threshold: z.number(),
  required_for_scaling: z.literal(true),
});

export const stopConditionSchema = z.strictObject({
  stop_condition_id: stableIdSchema,
  type: z.enum([
    "SUCCESS",
    "FUTILITY",
    "GUARDRAIL_HARM",
    "TRACKING_FAILURE",
    "BUDGET_CAP",
    "TIME_LIMIT",
    "MAX_EXPOSURE",
  ]),
  metric_key: stableIdSchema,
  operator: z.enum(["LT", "LTE", "GT", "GTE", "EQ"]),
  threshold: z.number(),
  description: statementSchema,
});

export const analysisPlanSchema = z.strictObject({
  analysis_method: stableIdSchema,
  estimand: statementSchema,
  minimum_sample_size: z.number().int().positive(),
  confidence_level: z.number().gt(0).lt(1),
  exclusion_rules: z.array(statementSchema),
  missing_data_policy: statementSchema,
  multiple_comparison_policy: statementSchema,
  decision_rule: statementSchema,
});

export const measurementSnapshotReferenceSchema = z.strictObject({
  snapshot_id: stableIdSchema,
  content_hash: hashSchema,
  metric_definition_versions: metricDefinitionVersionsSchema,
  quality_assessment_ids: z
    .array(stableIdSchema)
    .min(1)
    .refine(hasUniqueValues, "Quality assessment IDs must be unique."),
});

export const experimentDefinitionSchema = z
  .strictObject({
    schema_version: z.literal(experimentLedgerSchemaVersion),
    experiment_id: z.uuid(),
    tenant_id: z.uuid(),
    business_id: z.uuid(),
    created_at: utcTimestampSchema,
    privacy_classification: z.literal("TENANT_PRIVATE"),
    diagnosis_reference: diagnosisReferenceSchema,
    context_pins: contextPinsSchema,
    hypothesis: hypothesisSchema,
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
      exposure: exposurePlanSchema,
    }),
    budget: budgetSchema,
    primary_metric: primaryMetricSchema,
    guardrail_metrics: z.array(guardrailMetricSchema).min(1),
    stop_conditions: z.array(stopConditionSchema).min(1),
    analysis_plan: analysisPlanSchema,
    measurement_snapshot: measurementSnapshotReferenceSchema,
  })
  .superRefine((value, context) => {
    if (
      value.diagnosis_reference.tenant_id !== value.tenant_id ||
      value.diagnosis_reference.business_id !== value.business_id
    ) {
      context.addIssue({
        code: "custom",
        message: "Diagnosis scope must match the experiment scope.",
        path: ["diagnosis_reference"],
      });
    }
    if (value.diagnosis_reference.diagnosis_hash !== value.context_pins.diagnosis_hash) {
      context.addIssue({
        code: "custom",
        message: "Diagnosis reference hash must match the pinned diagnosis hash.",
        path: ["context_pins", "diagnosis_hash"],
      });
    }
    if (value.measurement_snapshot.content_hash !== value.context_pins.measurement_snapshot_hash) {
      context.addIssue({
        code: "custom",
        message: "Measurement snapshot hash must match the pinned snapshot hash.",
        path: ["context_pins", "measurement_snapshot_hash"],
      });
    }
    if (
      !sameVersionRecord(
        value.measurement_snapshot.metric_definition_versions,
        value.context_pins.metric_definition_versions,
      )
    ) {
      context.addIssue({
        code: "custom",
        message: "Measurement snapshot metric versions must match the experiment pins.",
        path: ["measurement_snapshot", "metric_definition_versions"],
      });
    }
    const pinnedQualityIds = [...value.context_pins.quality_assessment_ids].sort();
    const snapshotQualityIds = [...value.measurement_snapshot.quality_assessment_ids].sort();
    if (JSON.stringify(pinnedQualityIds) !== JSON.stringify(snapshotQualityIds)) {
      context.addIssue({
        code: "custom",
        message: "Measurement snapshot quality assessments must match the experiment pins.",
        path: ["measurement_snapshot", "quality_assessment_ids"],
      });
    }

    const metricVersions = value.context_pins.metric_definition_versions;
    for (const metric of [value.primary_metric, ...value.guardrail_metrics]) {
      if (metricVersions[metric.metric_key] !== metric.definition_version) {
        context.addIssue({
          code: "custom",
          message: `${metric.metric_key} must match its pinned metric definition version.`,
          path: ["context_pins", "metric_definition_versions", metric.metric_key],
        });
      }
    }
    const guardrailKeys = value.guardrail_metrics.map((metric) => metric.metric_key);
    if (
      !hasUniqueValues(guardrailKeys) ||
      guardrailKeys.includes(value.primary_metric.metric_key)
    ) {
      context.addIssue({
        code: "custom",
        message: "Guardrail metrics must be unique and distinct from the primary metric.",
        path: ["guardrail_metrics"],
      });
    }
    const stopConditionIds = value.stop_conditions.map((condition) => condition.stop_condition_id);
    if (!hasUniqueValues(stopConditionIds)) {
      context.addIssue({
        code: "custom",
        message: "Stop condition IDs must be unique.",
        path: ["stop_conditions"],
      });
    }
    for (const [index, condition] of value.stop_conditions.entries()) {
      if (condition.type !== "GUARDRAIL_HARM") continue;
      const guardrail = value.guardrail_metrics.find(
        (metric) => metric.metric_key === condition.metric_key,
      );
      if (
        !guardrail ||
        guardrail.harm_operator !== condition.operator ||
        guardrail.harm_threshold !== condition.threshold
      ) {
        context.addIssue({
          code: "custom",
          message: "A guardrail-harm stop must exactly match a registered guardrail threshold.",
          path: ["stop_conditions", index],
        });
      }
    }

    const variantIds = value.design.variants.map((variant) => variant.variant_id);
    if (!hasUniqueValues(variantIds)) {
      context.addIssue({
        code: "custom",
        message: "Variant IDs must be unique.",
        path: ["design", "variants"],
      });
    }
    const knownInterventionIds = new Set([value.design.intervention.intervention_id]);
    for (const variant of value.design.variants) {
      for (const interventionId of variant.intervention_ids) {
        if (!knownInterventionIds.has(interventionId)) {
          context.addIssue({
            code: "custom",
            message: `Variant ${variant.variant_id} references an unknown intervention.`,
            path: ["design", "variants"],
          });
        }
      }
    }

    const allocations = value.design.assignment.allocation_by_variant;
    if (
      Object.keys(allocations).some((variantId) => !variantIds.includes(variantId)) ||
      variantIds.some((variantId) => allocations[variantId] === undefined)
    ) {
      context.addIssue({
        code: "custom",
        message: "Assignment allocation must cover exactly the declared variants.",
        path: ["design", "assignment", "allocation_by_variant"],
      });
    }
    const allocationTotal = Object.values(allocations).reduce((sum, value) => sum + value, 0);
    if (Math.abs(allocationTotal - 1) > 1e-9) {
      context.addIssue({
        code: "custom",
        message: "Assignment allocation must total 1.",
        path: ["design", "assignment", "allocation_by_variant"],
      });
    }
    for (const variant of value.design.variants) {
      if (Math.abs(variant.allocation - allocations[variant.variant_id]) > 1e-9) {
        context.addIssue({
          code: "custom",
          message: `Variant ${variant.variant_id} allocation must match the assignment plan.`,
          path: ["design", "variants"],
        });
      }
    }

    if (value.design.method === "RANDOMIZED_CONTROLLED") {
      if (value.design.comparison !== "CONCURRENT_CONTROL") {
        context.addIssue({
          code: "custom",
          message: "A randomized design requires a concurrent control comparison.",
          path: ["design", "comparison"],
        });
      }
      if (value.design.assignment.method !== "RANDOM") {
        context.addIssue({
          code: "custom",
          message: "A randomized design requires random assignment.",
          path: ["design", "assignment", "method"],
        });
      }
      if (!value.design.assignment.randomization_salt_hash) {
        context.addIssue({
          code: "custom",
          message: "A randomized design must pin its randomization salt hash.",
          path: ["design", "assignment", "randomization_salt_hash"],
        });
      }
      if (
        !value.design.variants.some((variant) => variant.role === "CONTROL") ||
        !value.design.variants.some((variant) => variant.role === "TREATMENT")
      ) {
        context.addIssue({
          code: "custom",
          message: "A randomized design requires control and treatment variants.",
          path: ["design", "variants"],
        });
      }
    }
    if (value.design.method === "QUASI_EXPERIMENTAL") {
      if (value.design.assignment.method !== "RULE_BASED") {
        context.addIssue({
          code: "custom",
          message: "A quasi-experimental design requires a pre-specified rule-based assignment.",
          path: ["design", "assignment", "method"],
        });
      }
      if (
        value.design.comparison !== "MATCHED_CONTROL" &&
        value.design.comparison !== "CONCURRENT_CONTROL"
      ) {
        context.addIssue({
          code: "custom",
          message: "A quasi-experimental design requires a matched or concurrent control.",
          path: ["design", "comparison"],
        });
      }
      if (
        !value.design.variants.some((variant) => variant.role === "CONTROL") ||
        !value.design.variants.some((variant) => variant.role === "TREATMENT")
      ) {
        context.addIssue({
          code: "custom",
          message: "A quasi-experimental design requires control and treatment variants.",
          path: ["design", "variants"],
        });
      }
    }
  });

export const transitionEvidenceSchema = z.strictObject({
  approval_id: stableIdSchema.optional(),
  stop_condition_id: stableIdSchema.optional(),
  result_id: z.uuid().optional(),
  result_hash: hashSchema.optional(),
  analysis_id: z.uuid().optional(),
  analysis_hash: hashSchema.optional(),
  lesson_candidate_id: z.uuid().optional(),
  lesson_candidate_hash: hashSchema.optional(),
});

export const experimentTransitionSchema = z.strictObject({
  transition_id: z.uuid(),
  experiment_id: z.uuid(),
  from_state: z.enum(experimentStateValues),
  to_state: z.enum(experimentStateValues),
  occurred_at: utcTimestampSchema,
  actor_id: stableIdSchema,
  reason: statementSchema,
  evidence: transitionEvidenceSchema,
  policy_version: z.literal(experimentLedgerPolicyVersion),
});

export const metricOutcomeSchema = z.strictObject({
  metric_key: stableIdSchema,
  definition_version: z.number().int().positive(),
  status: z.enum(["OBSERVED", "MISSING", "IMMATURE", "INVALID"]),
  control_value: z.number().optional(),
  treatment_value: z.number().optional(),
  absolute_effect: z.number().optional(),
  confidence_interval: z
    .tuple([z.number(), z.number()])
    .refine(([lower, upper]) => lower <= upper, "Confidence interval must be ordered.")
    .optional(),
  sample_size: z.number().int().nonnegative(),
});

export const guardrailOutcomeSchema = z.strictObject({
  metric_key: stableIdSchema,
  definition_version: z.number().int().positive(),
  status: z.enum(["PASSED", "FAILED", "MISSING", "IMMATURE", "INVALID"]),
  observed_value: z.number().optional(),
  notes: statementSchema,
});

export const commercialEffectInputSchema = z.strictObject({
  metric_key: stableIdSchema,
  definition_version: z.number().int().positive(),
  reporting_currency: currencySchema,
  incremental_revenue_minor: z.number().int().optional(),
  contribution_margin_delta_minor: z.number().int().optional(),
  costs_complete: z.boolean(),
});

export const earlyStopSchema = z.strictObject({
  stopped_early: z.boolean(),
  stop_condition_id: stableIdSchema.optional(),
  observed_value: z.number().optional(),
  evidence_ref: stableIdSchema.optional(),
});

export const experimentResultInputSchema = z.strictObject({
  schema_version: z.literal(experimentLedgerSchemaVersion),
  result_id: z.uuid(),
  submission_key: stableIdSchema,
  experiment_id: z.uuid(),
  tenant_id: z.uuid(),
  business_id: z.uuid(),
  submitted_at: utcTimestampSchema,
  context_pins: contextPinsSchema,
  measurement_snapshot: measurementSnapshotReferenceSchema,
  evidence_source: z.enum([
    "FIRST_PARTY_MEASUREMENT",
    "PLATFORM_ATTRIBUTION",
    "SIMULATION",
    "MANUAL_OBSERVATION",
  ]),
  simulated: z.boolean(),
  tracking_status: z.enum(["PASS", "FAIL"]),
  assignment_integrity: z.enum(["PASS", "FAIL", "NOT_APPLICABLE"]),
  exposure_integrity: z.enum(["PASS", "FAIL"]),
  metric_definition_comparability: z.enum([
    "MATCHED",
    "CHANGED_COMPATIBLE",
    "CHANGED_INCOMPARABLE",
  ]),
  metric_definition_compatibility_rationale: statementSchema.optional(),
  metric_definition_compatibility_assessment_id: stableIdSchema.optional(),
  observed_metric_definition_versions: metricDefinitionVersionsSchema,
  sample: z.strictObject({
    assigned: z.number().int().nonnegative(),
    exposed: z.number().int().nonnegative(),
    analyzed: z.number().int().nonnegative(),
  }),
  primary_metric: metricOutcomeSchema,
  guardrail_metrics: z.array(guardrailOutcomeSchema),
  commercial_effect: commercialEffectInputSchema,
  early_stop: earlyStopSchema,
  protocol_deviations: z.array(statementSchema),
  confounders: z.array(statementSchema),
});

export const commercialEffectAssessmentSchema = z.strictObject({
  status: z.enum(["POSITIVE", "NEUTRAL", "NEGATIVE", "NOT_ESTABLISHED"]),
  metric_key: stableIdSchema,
  definition_version: z.number().int().positive(),
  reporting_currency: currencySchema,
  incremental_revenue_minor: z.number().int().optional(),
  contribution_margin_delta_minor: z.number().int().optional(),
  costs_complete: z.boolean(),
  causal_commercial_effect_claimed: z.literal(false),
});

export const nextDecisionSchema = z.strictObject({
  decision: z.enum([
    "FIX_MEASUREMENT",
    "COLLECT_MORE_DATA",
    "WAIT_FOR_GUARDRAIL_DATA",
    "WAIT_FOR_ECONOMICS_DATA",
    "DO_NOT_SCALE",
    "REPLICATE",
    "REVIEW_FOR_BOUNDED_SCALE",
  ]),
  rationale_codes: z.array(stableIdSchema).min(1),
  advisory_only: z.literal(true),
  action_authorized: z.literal(false),
});

export const lessonCandidateSchema = z.strictObject({
  schema_version: z.literal(experimentLedgerSchemaVersion),
  lesson_candidate_id: z.uuid(),
  state: z.enum(lessonStateValues),
  tenant_id: z.uuid(),
  business_id: z.uuid(),
  statement: statementSchema,
  applicable_conditions: z.array(statementSchema).min(1),
  excluded_conditions: z.array(statementSchema),
  experiment_ids: z
    .array(z.uuid())
    .min(1)
    .refine(hasUniqueValues, "Experiment evidence must be unique."),
  analysis_ids: z
    .array(z.uuid())
    .min(1)
    .refine(hasUniqueValues, "Analysis evidence must be unique."),
  causal_status: z.enum(causalStatusValues),
  reviewed_by: stableIdSchema.optional(),
  review_reason: statementSchema.optional(),
  created_at: utcTimestampSchema,
  updated_at: utcTimestampSchema,
});

export const experimentAnalysisSchema = z.strictObject({
  schema_version: z.literal(experimentLedgerSchemaVersion),
  analysis_id: z.uuid(),
  experiment_id: z.uuid(),
  result_id: z.uuid(),
  analyzed_at: utcTimestampSchema,
  analysis_validity: z.enum(["VALID", "INVALID"]),
  causal_status: z.enum(causalStatusValues),
  causal_effect_claimed: z.literal(false),
  causal_effect_claim_reason: statementSchema,
  limitations: z.array(statementSchema),
  guardrail_status: z.enum(["PASS", "FAIL", "MISSING_OR_IMMATURE"]),
  commercial_effect: commercialEffectAssessmentSchema,
  lesson_candidate: lessonCandidateSchema.nullable(),
  next_decision: nextDecisionSchema,
  analysis_hash: hashSchema,
});

export type ExperimentState = (typeof experimentStateValues)[number];
export type CausalStatus = (typeof causalStatusValues)[number];
export type LessonState = (typeof lessonStateValues)[number];
export type ExperimentDesignMethod = (typeof experimentDesignMethodValues)[number];
export type ContextPins = z.infer<typeof contextPinsSchema>;
export type ExperimentDefinition = z.infer<typeof experimentDefinitionSchema>;
export type ExperimentTransition = z.infer<typeof experimentTransitionSchema>;
export type ExperimentResultInput = z.infer<typeof experimentResultInputSchema>;
export type CommercialEffectAssessment = z.infer<typeof commercialEffectAssessmentSchema>;
export type NextDecision = z.infer<typeof nextDecisionSchema>;
export type LessonCandidate = z.infer<typeof lessonCandidateSchema>;
export type ExperimentAnalysis = z.infer<typeof experimentAnalysisSchema>;

export interface ExperimentRecord extends ExperimentDefinition {
  readonly state: ExperimentState;
  readonly definition_hash: string;
  readonly state_history: readonly ExperimentTransition[];
}

export interface ExperimentResult extends ExperimentResultInput {
  readonly result_hash: string;
}
