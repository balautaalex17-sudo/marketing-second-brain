import {
  experimentLedgerSchemaVersion,
  type ContextPins,
  type ExperimentDefinition,
  type ExperimentDesignMethod,
  type ExperimentRecord,
  type ExperimentResultInput,
} from "./contracts";
import { createExperiment } from "./experiment";
import type { DeepReadonly } from "./immutable";
import { transitionExperiment } from "./state-machine";

export const syntheticIds = {
  tenant_id: "70000000-0000-4000-8000-000000000001",
  business_id: "70000000-0000-4000-8000-000000000002",
  experiment_id: "70000000-0000-4000-8000-000000000003",
  result_id: "70000000-0000-4000-8000-000000000004",
  analysis_id: "70000000-0000-4000-8000-000000000005",
  lesson_candidate_id: "70000000-0000-4000-8000-000000000006",
} as const;

const hash = (character: string) => character.repeat(64);

export const syntheticContextPins: ContextPins = {
  product_context_hash: hash("1"),
  product_memory_snapshot_hash: hash("2"),
  professional_release_hash: hash("3"),
  route_plan_hash: hash("4"),
  measurement_snapshot_hash: hash("5"),
  diagnosis_hash: hash("6"),
  metric_definition_versions: {
    conversion_rate: 1,
    retention_28d: 1,
    refund_rate: 1,
    contribution_margin: 1,
  },
  quality_assessment_ids: ["quality:experiment-analysis:v1"],
};

function assignmentFor(method: ExperimentDesignMethod) {
  if (method === "RANDOMIZED_CONTROLLED") {
    return {
      method: "RANDOM" as const,
      unit: "customer_id",
      randomization_salt_hash: hash("7"),
      allocation_by_variant: { control: 0.5, treatment: 0.5 },
      stratification_keys: ["device_type"],
    };
  }
  return {
    method:
      method === "DESCRIPTIVE"
        ? ("NONE" as const)
        : method === "QUASI_EXPERIMENTAL"
          ? ("RULE_BASED" as const)
          : ("SELF_SELECTED" as const),
    unit: "customer_id",
    allocation_by_variant: { control: 0.5, treatment: 0.5 },
    stratification_keys: [],
  };
}

export function syntheticExperimentDefinition(
  method: ExperimentDesignMethod = "RANDOMIZED_CONTROLLED",
  experimentId: string = syntheticIds.experiment_id,
): ExperimentDefinition {
  const comparison =
    method === "RANDOMIZED_CONTROLLED"
      ? ("CONCURRENT_CONTROL" as const)
      : method === "QUASI_EXPERIMENTAL"
        ? ("MATCHED_CONTROL" as const)
        : method === "DESCRIPTIVE"
          ? ("NO_CONTROL" as const)
          : ("HISTORICAL_BASELINE" as const);

  return {
    schema_version: experimentLedgerSchemaVersion,
    experiment_id: experimentId,
    tenant_id: syntheticIds.tenant_id,
    business_id: syntheticIds.business_id,
    created_at: "2026-08-30T08:00:00.000Z",
    privacy_classification: "TENANT_PRIVATE",
    diagnosis_reference: {
      diagnosis_id: "diagnosis:generic:activation",
      diagnosis_hash: syntheticContextPins.diagnosis_hash,
      contract_version: "growth-diagnosis:generic-reference:v0",
      reconciliation_status: "GENERIC_REFERENCE",
      tenant_id: syntheticIds.tenant_id,
      business_id: syntheticIds.business_id,
    },
    context_pins: structuredClone(syntheticContextPins),
    hypothesis: {
      hypothesis_id: "hypothesis:shorter-onboarding",
      statement: "A shorter onboarding flow will increase signup conversion.",
      mechanism: "Removing nonessential fields reduces completion friction.",
      predicted_direction: "INCREASE",
      falsification_condition:
        "Conversion does not improve or a retention, refund, or margin guardrail worsens.",
      rationale_evidence_refs: ["diagnosis:generic:activation"],
      pretest_confidence: {
        value: 0.6,
        basis: "A local diagnosis suggests friction, without prior causal evidence.",
      },
    },
    design: {
      method,
      comparison,
      intervention: {
        intervention_id: "intervention:shorter-onboarding",
        intervention_type: "PRODUCT_FLOW_VARIATION",
        description: "Remove one nonessential onboarding field.",
        version: "onboarding-short-v1",
        changed_variables: ["required_field_count"],
        execution_mode: "OFFLINE_CONTRACT_ONLY",
      },
      variants: [
        {
          variant_id: "control",
          role: "CONTROL",
          label: "Existing onboarding",
          intervention_ids: [],
          allocation: 0.5,
        },
        {
          variant_id: "treatment",
          role: "TREATMENT",
          label: "Short onboarding",
          intervention_ids: ["intervention:shorter-onboarding"],
          allocation: 0.5,
        },
      ],
      assignment: assignmentFor(method),
      exposure: {
        population: "Eligible new customers in this business only.",
        exposure_unit: "customer",
        minimum_exposure: 400,
        maximum_exposure: 2_000,
        planned_start_at: "2026-09-01T00:00:00.000Z",
        planned_end_at: "2026-09-15T00:00:00.000Z",
        eligibility_conditions: ["New customer", "Consent and measurement available"],
        exclusion_conditions: ["Existing customer"],
        action_authorized: false,
      },
    },
    budget: {
      currency: "EUR",
      total_cap_minor: 100_000,
      daily_cap_minor: 10_000,
      approval_reference_id: "approval:budget:synthetic",
      spend_authorized: false,
    },
    primary_metric: {
      metric_key: "conversion_rate",
      definition_version: 1,
      unit: "ratio",
      observation_window: "Within seven days of assignment.",
      desired_direction: "INCREASE",
      minimum_useful_effect: 0.02,
    },
    guardrail_metrics: [
      {
        metric_key: "retention_28d",
        definition_version: 1,
        unit: "ratio",
        observation_window: "Twenty-eight days after conversion.",
        harm_operator: "LT",
        harm_threshold: 0.3,
        required_for_scaling: true,
      },
      {
        metric_key: "refund_rate",
        definition_version: 1,
        unit: "ratio",
        observation_window: "Thirty days after conversion.",
        harm_operator: "GT",
        harm_threshold: 0.08,
        required_for_scaling: true,
      },
    ],
    stop_conditions: [
      {
        stop_condition_id: "stop:tracking-failure",
        type: "TRACKING_FAILURE",
        metric_key: "tracking_failure",
        operator: "EQ",
        threshold: 1,
        description: "Stop when assignment or outcome tracking fails.",
      },
      {
        stop_condition_id: "stop:retention-harm",
        type: "GUARDRAIL_HARM",
        metric_key: "retention_28d",
        operator: "LT",
        threshold: 0.3,
        description: "Stop when the mature retention guardrail crosses its harm threshold.",
      },
      {
        stop_condition_id: "stop:budget-cap",
        type: "BUDGET_CAP",
        metric_key: "spend_minor",
        operator: "GTE",
        threshold: 100_000,
        description: "Stop at the pre-registered total budget cap.",
      },
    ],
    analysis_plan: {
      analysis_method: "difference_in_proportions",
      estimand: "Intent-to-treat absolute difference in conversion rate.",
      minimum_sample_size: 400,
      confidence_level: 0.95,
      exclusion_rules: ["Exclude only pre-registered ineligible records."],
      missing_data_policy: "Report missingness and do not impute an automatic winner.",
      multiple_comparison_policy: "One primary metric; guardrails are safety checks.",
      decision_rule: "Do not scale with missing guardrails or negative contribution margin.",
    },
    measurement_snapshot: {
      snapshot_id: "measurement:snapshot:synthetic:v1",
      content_hash: syntheticContextPins.measurement_snapshot_hash,
      metric_definition_versions: structuredClone(syntheticContextPins.metric_definition_versions),
      quality_assessment_ids: [...syntheticContextPins.quality_assessment_ids],
    },
  };
}

let transitionCounter = 100;

function nextTransitionId(): string {
  transitionCounter += 1;
  return `70000000-0000-4000-8000-${String(transitionCounter).padStart(12, "0")}`;
}

function move(
  experiment: DeepReadonly<ExperimentRecord>,
  to_state: Parameters<typeof transitionExperiment>[1]["to_state"],
  occurred_at: string,
  evidence: Parameters<typeof transitionExperiment>[1]["evidence"] = {},
) {
  return transitionExperiment(experiment, {
    transition_id: nextTransitionId(),
    to_state,
    occurred_at,
    actor_id: "fixture:owner",
    reason: `Synthetic transition to ${to_state}.`,
    evidence,
  });
}

export function completedSyntheticExperiment(
  method: ExperimentDesignMethod = "RANDOMIZED_CONTROLLED",
  experimentId: string = syntheticIds.experiment_id,
): DeepReadonly<ExperimentRecord> {
  let experiment = createExperiment(syntheticExperimentDefinition(method, experimentId));
  experiment = move(experiment, "READY_FOR_REVIEW", "2026-08-30T09:00:00.000Z");
  experiment = move(experiment, "APPROVED", "2026-08-30T10:00:00.000Z", {
    approval_id: "approval:experiment:synthetic",
  });
  experiment = move(experiment, "SCHEDULED", "2026-08-30T11:00:00.000Z");
  experiment = move(experiment, "RUNNING", "2026-09-01T00:00:00.000Z");
  return move(experiment, "COMPLETED", "2026-09-15T00:00:00.000Z");
}

export function stoppedSyntheticExperiment(
  method: ExperimentDesignMethod = "RANDOMIZED_CONTROLLED",
  stopConditionId = "stop:tracking-failure",
  experimentId: string = syntheticIds.experiment_id,
): DeepReadonly<ExperimentRecord> {
  let experiment = createExperiment(syntheticExperimentDefinition(method, experimentId));
  experiment = move(experiment, "READY_FOR_REVIEW", "2026-08-30T09:00:00.000Z");
  experiment = move(experiment, "APPROVED", "2026-08-30T10:00:00.000Z", {
    approval_id: "approval:experiment:synthetic",
  });
  experiment = move(experiment, "SCHEDULED", "2026-08-30T11:00:00.000Z");
  experiment = move(experiment, "RUNNING", "2026-09-01T00:00:00.000Z");
  return move(experiment, "STOPPED", "2026-09-05T00:00:00.000Z", {
    stop_condition_id: stopConditionId,
  });
}

export function syntheticResultInput(
  overrides: Partial<ExperimentResultInput> = {},
): ExperimentResultInput {
  const base: ExperimentResultInput = {
    schema_version: experimentLedgerSchemaVersion,
    result_id: syntheticIds.result_id,
    submission_key: "result:synthetic:1",
    experiment_id: syntheticIds.experiment_id,
    tenant_id: syntheticIds.tenant_id,
    business_id: syntheticIds.business_id,
    submitted_at: "2026-09-16T00:00:00.000Z",
    context_pins: structuredClone(syntheticContextPins),
    measurement_snapshot: {
      snapshot_id: "measurement:snapshot:synthetic:v1",
      content_hash: syntheticContextPins.measurement_snapshot_hash,
      metric_definition_versions: structuredClone(syntheticContextPins.metric_definition_versions),
      quality_assessment_ids: [...syntheticContextPins.quality_assessment_ids],
    },
    evidence_source: "FIRST_PARTY_MEASUREMENT",
    simulated: false,
    tracking_status: "PASS",
    assignment_integrity: "PASS",
    exposure_integrity: "PASS",
    metric_definition_comparability: "MATCHED",
    observed_metric_definition_versions: structuredClone(
      syntheticContextPins.metric_definition_versions,
    ),
    sample: { assigned: 1_000, exposed: 980, analyzed: 950 },
    primary_metric: {
      metric_key: "conversion_rate",
      definition_version: 1,
      status: "OBSERVED",
      control_value: 0.3,
      treatment_value: 0.35,
      absolute_effect: 0.05,
      confidence_interval: [0.02, 0.08],
      sample_size: 950,
    },
    guardrail_metrics: [
      {
        metric_key: "retention_28d",
        definition_version: 1,
        status: "PASSED",
        observed_value: 0.42,
        notes: "Mature retention remained above the pre-registered harm threshold.",
      },
      {
        metric_key: "refund_rate",
        definition_version: 1,
        status: "PASSED",
        observed_value: 0.02,
        notes: "Refund rate remained below the pre-registered harm threshold.",
      },
    ],
    commercial_effect: {
      metric_key: "contribution_margin",
      definition_version: 1,
      reporting_currency: "EUR",
      incremental_revenue_minor: 20_000,
      contribution_margin_delta_minor: 8_000,
      costs_complete: true,
    },
    early_stop: { stopped_early: false },
    protocol_deviations: [],
    confounders: [],
  };
  return { ...base, ...structuredClone(overrides) };
}
