import { deepFreeze, sha256Canonical } from "../../lib/decision-context/v0/canonical";
import {
  DECISION_EVIDENCE_BUNDLE_VERSION,
  type DecisionEvidenceBundle,
  type EvidenceRecord,
  type MeasurementDefinitionVersion,
  type MeasurementFinancialCoverage,
  type MeasurementMetricEvidence,
  type MeasurementQualityAssessmentRow,
} from "../../lib/decision-context/v0/contract";
import {
  GROWTH_DIAGNOSIS_DECISION_EVIDENCE_ADAPTER_VERSION,
  GROWTH_DIAGNOSIS_DECISION_EVIDENCE_SERVICE_VERSION,
  type DecisionEvidenceGrowthDiagnosis,
} from "../../lib/growth-diagnostician/v0/integration";
import type { GrowthDiagnosisV0 } from "../../lib/growth-diagnostician/v0";
import type {
  GovernedExperimentBlueprint,
  ExperimentPlannerInput,
} from "../../lib/experiment-planner/v0";
import type {
  PlannerV2CandidateReview,
  ExperimentPlannerV2Input,
} from "../../lib/experiment-planner/v2";

const tenantId = "11111111-1111-4111-8111-111111111111";
const businessId = "22222222-2222-4222-8222-222222222222";
const snapshotId = "33333333-3333-4333-8333-333333333333";
const qualityId = "44444444-4444-4444-8444-444444444444";
const financialCoverageId = "88888888-8888-4888-8888-888888888888";
const observedAt = "2026-08-31T10:00:00Z";
const activationDefinition: MeasurementDefinitionVersion = {
  record_kind: "METRIC_DEFINITION",
  id: "55555555-5555-4555-8555-555555555555",
  version: 1,
  hash: "1".repeat(64),
  key: "activation_rate",
  kind: "ACTIVATION",
  status: "APPROVED",
  effective_from: "2026-08-01T00:00:00Z",
  effective_until: null,
};
const retentionDefinition: MeasurementDefinitionVersion = {
  record_kind: "METRIC_DEFINITION",
  id: "66666666-6666-4666-8666-666666666666",
  version: 1,
  hash: "2".repeat(64),
  key: "retention_rate",
  kind: "RETENTION",
  status: "APPROVED",
  effective_from: "2026-08-01T00:00:00Z",
  effective_until: null,
};
const qualityAssessment: MeasurementQualityAssessmentRow = {
  id: qualityId,
  tenant_id: tenantId,
  business_id: businessId,
  window_from: "2026-08-01T00:00:00Z",
  window_to: "2026-08-31T00:00:00Z",
  policy_version: "measurement-quality.v1",
  status: "PASS",
  comparability: "COMPARABLE",
  use_eligibility: {
    EXPERIMENT_ANALYSIS: { status: "ALLOWED" },
    GROWTH_DIAGNOSIS: { status: "ALLOWED" },
  },
  issues: [],
  input_hash: "3".repeat(64),
  evaluated_at: observedAt,
  created_by: "77777777-7777-4777-8777-777777777777",
  created_at: observedAt,
};
const retentionMetric: MeasurementMetricEvidence = {
  metric_definition_id: retentionDefinition.id,
  metric_key: retentionDefinition.key,
  kind: "RETENTION",
  definition_version: retentionDefinition.version,
  definition_hash: retentionDefinition.hash,
  value_status: "OBSERVED_AGGREGATE",
  observed_value: 0.31,
  observation_record_ids: ["RETENTION-OBSERVATION-1"],
  observations: [
    {
      record_id: "RETENTION-OBSERVATION-1",
      record_type: "BEHAVIORAL_EVENT",
      occurred_at: "2026-08-30T10:00:00Z",
      event_name: "retained_customer",
      source_provider: "CONTROLLED_FIXTURE",
      source_identity: "planner-v2-benchmark",
    },
  ],
};
const financialCoverage: MeasurementFinancialCoverage = {
  id: financialCoverageId,
  metric_definition_id: null,
  metric_definition_version: null,
  reporting_currency: "EUR",
  status: "COMPLETE",
  included_cost_categories: ["EXPERIMENT_CAP"],
  missing_cost_categories: [],
  component_statuses: { experiment_cap: "AVAILABLE" },
  evaluated_at: observedAt,
  created_at: observedAt,
};
const productFact: EvidenceRecord = {
  record_id: "PRODUCT-FACT-1",
  state: "FACT",
  key: "ACTIVATION_AUDIENCE",
  value: "New eligible signups",
  verified_at: observedAt,
};
const professionalPrior: EvidenceRecord = {
  record_id: "PROFESSIONAL-PRIOR-1",
  state: "INDUSTRY_CANDIDATE",
  claim: "A bounded onboarding comparison can test activation friction.",
  retrieved_at: observedAt,
};

function makeBundle(): DecisionEvidenceBundle {
  const base: DecisionEvidenceBundle = {
    decision_evidence_bundle_version: DECISION_EVIDENCE_BUNDLE_VERSION,
    tenant_id: tenantId,
    business_id: businessId,
    product: {
      product_context_hash: "a".repeat(64),
      product_memory_snapshot_hash: "b".repeat(64),
      verified_facts: [productFact],
      hypotheses: [],
      unknowns: [],
      directives: [],
      conflicts: [],
    },
    measurement: {
      snapshot_id: snapshotId,
      snapshot_hash: "c".repeat(64),
      window: {
        from: "2026-08-01T00:00:00Z",
        to: "2026-08-31T00:00:00Z",
        revision: 1,
        effective_at: observedAt,
      },
      metrics: [retentionMetric],
      definition_versions: [activationDefinition, retentionDefinition],
      source_watermarks: [],
      financial_coverage: [financialCoverage],
      attribution_claims: [],
      quality_assessments: [qualityAssessment],
      allowed_uses: ["EXPERIMENT_ANALYSIS", "GROWTH_DIAGNOSIS"],
      blocked_uses: [],
      blocking_reasons: [],
    },
    professional: {
      release_id: "professional-release-v0.3.1",
      release_hash: "d".repeat(64),
      evidence_hash: "e".repeat(64),
      route_plan_hash: "f".repeat(64),
      priors: [professionalPrior],
      qualifications: [],
      contradictions: [],
    },
    provenance: {
      included_record_ids: [
        "PRODUCT-FACT-1",
        "PROFESSIONAL-PRIOR-1",
        "RETENTION-OBSERVATION-1",
        financialCoverageId,
      ],
      omission_audit: [],
      constructed_at: "2026-08-31T12:00:00Z",
      authority_revision: {
        tenant_id: tenantId,
        business_id: businessId,
        product_revision: "1",
        professional_revision: "1",
        observed_at: "2026-08-31T12:00:00Z",
      },
      bundle_hash: "0".repeat(64),
    },
    precedence_policy: "VERIFIED_FIRST_PARTY_THEN_HYPOTHESIS_THEN_PROFESSIONAL_PRIOR",
    token_policy: "MANDATORY_BLOCKERS_FIRST_OPTIONAL_OMITTED_FIRST",
    read_only: true,
    immutable: true,
    diagnosis_added: false,
    actions_enabled: false,
  };
  const provenance = {
    included_record_ids: base.provenance.included_record_ids,
    omission_audit: base.provenance.omission_audit,
    constructed_at: base.provenance.constructed_at,
    authority_revision: base.provenance.authority_revision,
  };
  return deepFreeze({
    ...base,
    provenance: { ...base.provenance, bundle_hash: sha256Canonical({ ...base, provenance }) },
  });
}

function makeDiagnosis(bundle: DecisionEvidenceBundle): DecisionEvidenceGrowthDiagnosis {
  const projectionHash = "9".repeat(64);
  const diagnosisBody: Omit<GrowthDiagnosisV0, "diagnosis_id" | "bundle_hash" | "diagnosis_hash"> =
    {
      status: "DIAGNOSIS_AVAILABLE",
      primary_bottleneck: "ACTIVATION",
      secondary_bottlenecks: [],
      confidence: 0.72,
      supporting_evidence_ids: ["PRODUCT-FACT-1"],
      counterevidence_ids: [],
      alternative_explanations: ["Event loss could imitate activation friction."],
      important_unknowns: ["Downstream retention remains a guardrail."],
      recommended_next_step: "Test one reversible onboarding change with a concurrent control.",
      recommended_experiment_type: "ACTIVATION_TEST",
      prohibited_actions: ["EXECUTE_MARKETING_ACTION", "SCALE_ACQUISITION", "CLAIM_CAUSATION"],
      stop_conditions: ["TRACKING_DEGRADES_OR_DEFINITION_DRIFTS", "GUARDRAIL_HARM_OBSERVED"],
    };
  const diagnosisWithoutHash = {
    diagnosis_id: `gdv0_${projectionHash.slice(0, 24)}`,
    bundle_hash: projectionHash,
    ...diagnosisBody,
  };
  const diagnosis: GrowthDiagnosisV0 = {
    ...diagnosisWithoutHash,
    diagnosis_hash: sha256Canonical(diagnosisWithoutHash),
  };
  return deepFreeze({
    service_version: GROWTH_DIAGNOSIS_DECISION_EVIDENCE_SERVICE_VERSION,
    adapter_version: GROWTH_DIAGNOSIS_DECISION_EVIDENCE_ADAPTER_VERSION,
    diagnostic_projection_hash: projectionHash,
    business_model: "SAAS",
    objective: "GROWTH",
    analysis_window: {
      start_at: "2026-08-01T00:00:00.000Z",
      end_at: "2026-08-31T00:00:00.000Z",
      as_of: "2026-08-31T12:00:00.000Z",
    },
    evidence_pins: {
      decision_evidence_bundle_version: DECISION_EVIDENCE_BUNDLE_VERSION,
      decision_evidence_bundle_hash: bundle.provenance.bundle_hash,
      tenant_id: tenantId,
      business_id: businessId,
      product_context_hash: bundle.product.product_context_hash,
      product_memory_snapshot_hash: bundle.product.product_memory_snapshot_hash,
      business_model_fact_id: "PRODUCT-FACT-1",
      measurement_snapshot_id: bundle.measurement.snapshot_id!,
      measurement_snapshot_hash: bundle.measurement.snapshot_hash!,
      measurement_window: bundle.measurement.window!,
      definition_versions: bundle.measurement.definition_versions,
      quality_assessments: bundle.measurement.quality_assessments,
      source_watermark_ids: [],
      financial_coverage_ids: bundle.measurement.financial_coverage.map((record) => record.id),
      attribution_claim_ids: [],
      allowed_uses: bundle.measurement.allowed_uses,
      blocked_uses: bundle.measurement.blocked_uses,
      blocking_reasons: bundle.measurement.blocking_reasons,
      professional_release_id: bundle.professional.release_id!,
      professional_release_hash: bundle.professional.release_hash,
      professional_evidence_hash: bundle.professional.evidence_hash,
      professional_route_plan_hash: bundle.professional.route_plan_hash!,
      included_record_ids: bundle.provenance.included_record_ids,
      omission_audit: bundle.provenance.omission_audit,
    },
    diagnosis,
    rule_trace: [],
    advisory_only: true,
    read_only: true,
    actions_enabled: false,
  });
}

function makeCandidate(
  id: string,
  overrides: Partial<GovernedExperimentBlueprint> = {},
): GovernedExperimentBlueprint {
  return deepFreeze({
    candidate_id: id,
    title: `Bounded activation comparison ${id}`,
    recommended_experiment_type: "ACTIVATION_TEST",
    hypothesis: {
      hypothesis_id: `${id}:hypothesis`,
      statement:
        "Deferring one optional onboarding question will increase activation for eligible new signups.",
      mechanism: "Removing one nonessential interruption reduces early onboarding abandonment.",
      predicted_direction: "INCREASE",
      falsification_condition:
        "Activation does not improve, tracking fails, or retention guardrail crosses its harm threshold.",
      rationale_evidence_refs: [
        "gdv0_999999999999999999999999",
        "PRODUCT-FACT-1",
        "PROFESSIONAL-PRIOR-1",
      ],
      pretest_confidence: {
        value: 0.62,
        basis: "Verified local audience evidence plus a governed Professional prior.",
      },
    },
    knowledge_support: [
      {
        record_id: "PRODUCT-FACT-1",
        supports: [
          "PRIMARY_METRIC",
          "AUDIENCE",
          "GUARDRAILS",
          "SAMPLE_THRESHOLD",
          "BUDGET_CAPS",
          "REQUIRED_APPROVALS",
        ],
      },
      {
        record_id: "PROFESSIONAL-PRIOR-1",
        supports: [
          "HYPOTHESIS",
          "MECHANISM",
          "DESIGN",
          "VARIANTS",
          "RUNTIME_THRESHOLD",
          "FAILURE_CRITERIA",
          "ROLLBACK_CRITERIA",
        ],
      },
    ],
    design: {
      method: "RANDOMIZED_CONTROLLED",
      comparison: "CONCURRENT_CONTROL",
      intervention: {
        intervention_id: `${id}:intervention`,
        intervention_type: "ONBOARDING_CONFIGURATION",
        description: "Defer one optional profile question until after activation.",
        version: "onboarding-config-v1",
        changed_variables: ["optional_question_timing"],
        execution_mode: "OFFLINE_CONTRACT_ONLY",
      },
      variants: [
        {
          variant_id: `${id}:control`,
          role: "CONTROL",
          label: "Current onboarding",
          intervention_ids: [],
          allocation: 0.5,
        },
        {
          variant_id: `${id}:treatment`,
          role: "TREATMENT",
          label: "Deferred optional question",
          intervention_ids: [`${id}:intervention`],
          allocation: 0.5,
        },
      ],
      assignment: {
        method: "RANDOM",
        unit: "account_id",
        randomization_salt_hash: "4".repeat(64),
        allocation_by_variant: { [`${id}:control`]: 0.5, [`${id}:treatment`]: 0.5 },
        stratification_keys: ["device_class"],
      },
      exposure: {
        population: "Eligible new signups entering onboarding after assignment starts.",
        exposure_unit: "account_id",
        minimum_exposure: 200,
        maximum_exposure: 1000,
        planned_start_at: "2026-09-02T00:00:00Z",
        planned_end_at: "2026-09-16T00:00:00Z",
        eligibility_conditions: ["New signup", "Valid assignment receipt"],
        exclusion_conditions: ["Existing account"],
        action_authorized: false,
      },
    },
    budget: {
      currency: "EUR",
      total_cap_minor: 10000,
      daily_cap_minor: 1000,
      approval_reference_id: `${id}:approval`,
      spend_authorized: false,
    },
    primary_metric: {
      metric_key: "activation_rate",
      definition_version: 1,
      unit: "RATIO",
      observation_window: "Three days after assignment",
      desired_direction: "INCREASE",
      minimum_useful_effect: 0.03,
    },
    guardrail_metrics: [
      {
        metric_key: "retention_rate",
        definition_version: 1,
        unit: "RATIO",
        observation_window: "Twenty-eight days after assignment",
        harm_operator: "LT",
        harm_threshold: 0.2,
        required_for_scaling: true,
      },
    ],
    stop_conditions: [
      {
        stop_condition_id: `${id}:retention-harm`,
        type: "GUARDRAIL_HARM",
        metric_key: "retention_rate",
        operator: "LT",
        threshold: 0.2,
        description: "Stop if mature retention falls below the approved harm threshold.",
      },
      {
        stop_condition_id: `${id}:tracking-failure`,
        type: "TRACKING_FAILURE",
        metric_key: "assignment_reconciliation_rate",
        operator: "LT",
        threshold: 0.99,
        description: "Stop if assignment and activation observations do not reconcile.",
      },
    ],
    analysis_plan: {
      analysis_method: "difference_in_proportions",
      estimand: "Intent-to-treat difference in three-day activation rate.",
      minimum_sample_size: 200,
      confidence_level: 0.95,
      exclusion_rules: ["Pre-registered invalid assignment receipt only"],
      missing_data_policy: "Report missingness by variant and do not impute the primary outcome.",
      multiple_comparison_policy: "One primary metric; guardrails are harm checks.",
      decision_rule: "Request human review only after sample, tracking, and guardrail gates pass.",
    },
    minimum_runtime_hours: 168,
    failure_criteria: [
      {
        criterion_id: `${id}:failure`,
        statement: "Tracking loses integrity or mature retention crosses the harm threshold.",
        stop_condition_ids: [`${id}:retention-harm`, `${id}:tracking-failure`],
      },
    ],
    rollback_criteria: [
      {
        criterion_id: `${id}:rollback`,
        trigger_stop_condition_ids: [`${id}:retention-harm`, `${id}:tracking-failure`],
        procedure: "A human operator restores the prior approved onboarding configuration.",
        requires_human_approval: true,
      },
    ],
    expected_information_gain: "HIGH",
    reversibility: "HIGH",
    risk_level: "LOW",
    estimated_effort: "LOW",
    required_approvals: ["HUMAN_EXPERIMENT_REVIEW", "EXECUTION_AUTHORITY_REVIEW"],
    ...overrides,
  });
}

function makeReview(
  candidate: GovernedExperimentBlueprint,
  index: number,
): PlannerV2CandidateReview {
  return {
    candidate_id: candidate.candidate_id,
    falsifiable_hypothesis: {
      statement: candidate.hypothesis.statement,
      positive_interpretation: "Activation improves without guardrail harm.",
      null_interpretation: "No useful activation difference is observed.",
      negative_interpretation: "Activation declines or downstream retention is harmed.",
    },
    diagnosis: {
      primary_bottleneck: "ACTIVATION",
      supporting_evidence_ids: ["PRODUCT-FACT-1"],
      counterevidence_ids: [],
    },
    value_bands: {
      information: index % 7 === 0 ? "VERY_HIGH" : "HIGH",
      commercial: index % 5 === 0 ? "MEDIUM" : "HIGH",
      cost: "LOW",
      confidence: index % 9 === 0 ? "MEDIUM" : "HIGH",
    },
    uncertainty: {
      known_unknowns: [
        "Mature retention is a delayed guardrail.",
        `Segment ${index % 4} may respond differently.`,
      ],
      expected_range: { lower: -0.03, upper: 0.08, unit: "activation_rate_delta" },
    },
    metrics: {
      primary_metric_key: "activation_rate",
      primary_metric_definition_version: 1,
      guardrail_metric_keys: ["retention_rate"],
      guardrail_metric_definition_versions: { retention_rate: 1 },
    },
    sample_and_duration: { minimum_sample_size: 200, minimum_runtime_hours: 168 },
    invalidation_and_stopping: {
      invalidation_conditions: [
        candidate.hypothesis.falsification_condition,
        ...candidate.failure_criteria.map((criterion) => criterion.statement),
      ],
      stopping_conditions: candidate.stop_conditions.map((condition) => condition.description),
    },
    prerequisites: ["Approved metric definitions", "Human experiment review"],
    prohibited_actions: ["EXECUTE_MARKETING_ACTION", "SCALE_ACQUISITION", "PUBLISH_CAMPAIGN"],
    prior_test_status: "NOT_TESTED",
    redundancy_key: null,
    quality_gate: "PASS",
    retention_evidence: "MATURE",
    economics_evidence: "COMPLETE",
    product_fact_resolution: "ALIGNED",
    basis_record_ids: candidate.knowledge_support.map((support) => support.record_id),
    required_metric_versions: { activation_rate: 1, retention_rate: 1 },
    estimated_cost_minor: candidate.budget.total_cap_minor,
    currency: candidate.budget.currency,
  };
}

export function makePlannerV2Input(
  index = 0,
  options: {
    readonly candidates?: readonly GovernedExperimentBlueprint[];
    readonly reviews?: readonly PlannerV2CandidateReview[];
  } = {},
): ExperimentPlannerV2Input {
  const bundle = makeBundle();
  const diagnosis = makeDiagnosis(bundle);
  const candidates = options.candidates ?? [makeCandidate(`candidate:v2:${index}`)];
  const planner_input: ExperimentPlannerInput = {
    decision_context: bundle,
    diagnosis,
    candidates: [...candidates],
    planned_at: "2026-09-01T00:00:00Z",
    freshness_policy: { maximum_context_age_hours: 48, maximum_knowledge_age_hours: 96 },
  };
  return {
    planner_input,
    reviews: [...(options.reviews ?? candidates.map((candidate) => makeReview(candidate, index)))],
  };
}

export { makeCandidate, makeReview };
