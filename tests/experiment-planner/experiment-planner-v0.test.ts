import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  DECISION_EVIDENCE_BUNDLE_VERSION,
  type DecisionEvidenceBundle,
  type EvidenceRecord,
  type MeasurementDefinitionVersion,
  type MeasurementQualityAssessmentRow,
} from "../../lib/decision-context/v0/contract";
import { deepFreeze, sha256Canonical } from "../../lib/decision-context/v0/canonical";
import {
  createExperiment,
  experimentDefinitionSchema,
  isDeepFrozen,
} from "../../lib/experiment-ledger/v0";
import {
  createExperimentPlan,
  verifyExperimentPlan,
  type ExperimentPlannerInput,
  type GovernedExperimentBlueprint,
} from "../../lib/experiment-planner/v0";
import {
  createExperimentPlanV1,
  runExperimentPlannerV1Benchmark,
  verifyExperimentPlanV1,
} from "../../lib/experiment-planner/v1";
import { createReadOnlyClosedLoopOrchestrator } from "../../lib/closed-loop/v0";
import { runDecisionSystemV1Evaluation } from "../../evaluation/decision-system-v1/benchmark";
import {
  GROWTH_DIAGNOSIS_DECISION_EVIDENCE_ADAPTER_VERSION,
  GROWTH_DIAGNOSIS_DECISION_EVIDENCE_SERVICE_VERSION,
  type DecisionEvidenceGrowthDiagnosis,
} from "../../lib/growth-diagnostician/v0/integration";
import type { GrowthDiagnosisV0 } from "../../lib/growth-diagnostician/v0";

const tenantId = "11111111-1111-4111-8111-111111111111";
const businessId = "22222222-2222-4222-8222-222222222222";
const snapshotId = "33333333-3333-4333-8333-333333333333";
const qualityId = "44444444-4444-4444-8444-444444444444";
const productHash = "a".repeat(64);
const memoryHash = "b".repeat(64);
const measurementHash = "c".repeat(64);
const professionalReleaseHash = "d".repeat(64);
const professionalEvidenceHash = "e".repeat(64);
const routePlanHash = "f".repeat(64);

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
  evaluated_at: "2026-08-31T10:00:00Z",
  created_by: "77777777-7777-4777-8777-777777777777",
  created_at: "2026-08-31T10:00:00Z",
};

const productFact: EvidenceRecord = {
  record_id: "PRODUCT-FACT-1",
  state: "FACT",
  key: "ACTIVATION_AUDIENCE",
  value: "New eligible signups",
  verified_at: "2026-08-30T12:00:00Z",
};

function professionalPrior(overrides: Record<string, unknown> = {}): EvidenceRecord {
  return {
    record_id: "PROFESSIONAL-PRIOR-1",
    state: "INDUSTRY_CANDIDATE",
    claim: "A bounded onboarding comparison can test activation friction.",
    retrieved_at: "2026-08-30T12:00:00Z",
    ...overrides,
  };
}

function sealBundle(overrides: Partial<DecisionEvidenceBundle> = {}): DecisionEvidenceBundle {
  const base = {
    decision_evidence_bundle_version: DECISION_EVIDENCE_BUNDLE_VERSION,
    tenant_id: tenantId,
    business_id: businessId,
    product: {
      product_context_hash: productHash,
      product_memory_snapshot_hash: memoryHash,
      verified_facts: [productFact],
      hypotheses: [],
      unknowns: [],
      directives: [],
      conflicts: [],
    },
    measurement: {
      snapshot_id: snapshotId,
      snapshot_hash: measurementHash,
      window: {
        from: "2026-08-01T00:00:00Z",
        to: "2026-08-31T00:00:00Z",
        revision: 1,
        effective_at: "2026-08-31T10:00:00Z",
      },
      metrics: [],
      definition_versions: [activationDefinition, retentionDefinition],
      source_watermarks: [],
      financial_coverage: [],
      attribution_claims: [],
      quality_assessments: [qualityAssessment],
      allowed_uses: ["EXPERIMENT_ANALYSIS", "GROWTH_DIAGNOSIS"],
      blocked_uses: [],
      blocking_reasons: [],
    },
    professional: {
      release_id: "professional-release-v0.3.1",
      release_hash: professionalReleaseHash,
      evidence_hash: professionalEvidenceHash,
      route_plan_hash: routePlanHash,
      priors: [professionalPrior()],
      qualifications: [],
      contradictions: [],
    },
    provenance: {
      included_record_ids: ["PRODUCT-FACT-1", "PROFESSIONAL-PRIOR-1"],
      omission_audit: [],
      constructed_at: "2026-08-31T12:00:00Z",
      bundle_hash: "0".repeat(64),
    },
    precedence_policy: "VERIFIED_FIRST_PARTY_THEN_HYPOTHESIS_THEN_PROFESSIONAL_PRIOR",
    token_policy: "MANDATORY_BLOCKERS_FIRST_OPTIONAL_OMITTED_FIRST",
    read_only: true,
    immutable: true,
    diagnosis_added: false,
    actions_enabled: false,
    ...overrides,
  } satisfies DecisionEvidenceBundle;
  const provenance = {
    included_record_ids: base.provenance.included_record_ids,
    omission_audit: base.provenance.omission_audit,
    constructed_at: base.provenance.constructed_at,
  };
  return {
    ...base,
    provenance: {
      ...base.provenance,
      bundle_hash: sha256Canonical({ ...base, provenance }),
    },
  };
}

type DiagnosisBody = Omit<GrowthDiagnosisV0, "diagnosis_id" | "bundle_hash" | "diagnosis_hash">;

function diagnosisFor(
  bundle: DecisionEvidenceBundle,
  overrides: Partial<DiagnosisBody> = {},
): DecisionEvidenceGrowthDiagnosis {
  const projectionHash = "9".repeat(64);
  const body: DiagnosisBody = {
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
    ...overrides,
  };
  const withoutHash = {
    diagnosis_id: `gdv0_${projectionHash.slice(0, 24)}`,
    bundle_hash: projectionHash,
    ...body,
  };
  const diagnosis: GrowthDiagnosisV0 = {
    ...withoutHash,
    diagnosis_hash: sha256Canonical(withoutHash),
  };
  return {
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
      measurement_snapshot_id: bundle.measurement.snapshot_id,
      measurement_snapshot_hash: bundle.measurement.snapshot_hash,
      measurement_window: bundle.measurement.window,
      definition_versions: bundle.measurement.definition_versions,
      quality_assessments: bundle.measurement.quality_assessments,
      source_watermark_ids: [],
      financial_coverage_ids: [],
      attribution_claim_ids: [],
      allowed_uses: bundle.measurement.allowed_uses,
      blocked_uses: bundle.measurement.blocked_uses,
      blocking_reasons: bundle.measurement.blocking_reasons,
      professional_release_id: bundle.professional.release_id,
      professional_release_hash: bundle.professional.release_hash,
      professional_evidence_hash: bundle.professional.evidence_hash,
      professional_route_plan_hash: bundle.professional.route_plan_hash,
      included_record_ids: bundle.provenance.included_record_ids,
      omission_audit: bundle.provenance.omission_audit,
    },
    diagnosis,
    rule_trace: [],
    advisory_only: true,
    read_only: true,
    actions_enabled: false,
  };
}

function validCandidate(
  diagnosis: DecisionEvidenceGrowthDiagnosis,
  overrides: Partial<GovernedExperimentBlueprint> = {},
): GovernedExperimentBlueprint {
  return {
    candidate_id: "candidate:activation-onboarding-v1",
    title: "Bounded onboarding activation comparison",
    recommended_experiment_type: "ACTIVATION_TEST",
    hypothesis: {
      hypothesis_id: "hypothesis:activation-onboarding-v1",
      statement:
        "Deferring one optional onboarding question will increase activation for eligible new signups.",
      mechanism: "Removing one nonessential interruption reduces early onboarding abandonment.",
      predicted_direction: "INCREASE",
      falsification_condition:
        "Activation does not improve, tracking fails, or the retention guardrail crosses its harm threshold.",
      rationale_evidence_refs: [
        diagnosis.diagnosis.diagnosis_id,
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
        intervention_id: "intervention:defer-optional-question",
        intervention_type: "ONBOARDING_CONFIGURATION",
        description: "Defer one optional profile question until after activation.",
        version: "onboarding-config-v1",
        changed_variables: ["optional_question_timing"],
        execution_mode: "OFFLINE_CONTRACT_ONLY",
      },
      variants: [
        {
          variant_id: "variant:control",
          role: "CONTROL",
          label: "Current onboarding",
          intervention_ids: [],
          allocation: 0.5,
        },
        {
          variant_id: "variant:treatment",
          role: "TREATMENT",
          label: "Deferred optional question",
          intervention_ids: ["intervention:defer-optional-question"],
          allocation: 0.5,
        },
      ],
      assignment: {
        method: "RANDOM",
        unit: "account_id",
        randomization_salt_hash: "4".repeat(64),
        allocation_by_variant: {
          "variant:control": 0.5,
          "variant:treatment": 0.5,
        },
        stratification_keys: ["device_class"],
      },
      exposure: {
        population: "Eligible new signups entering onboarding after assignment starts.",
        exposure_unit: "account_id",
        minimum_exposure: 200,
        maximum_exposure: 1_000,
        planned_start_at: "2026-09-02T00:00:00Z",
        planned_end_at: "2026-09-16T00:00:00Z",
        eligibility_conditions: ["New signup", "Valid assignment receipt"],
        exclusion_conditions: ["Existing account"],
        action_authorized: false,
      },
    },
    budget: {
      currency: "EUR",
      total_cap_minor: 10_000,
      daily_cap_minor: 1_000,
      approval_reference_id: "approval-request:activation-onboarding-v1",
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
        stop_condition_id: "stop:retention-harm",
        type: "GUARDRAIL_HARM",
        metric_key: "retention_rate",
        operator: "LT",
        threshold: 0.2,
        description: "Stop if mature retention falls below the approved harm threshold.",
      },
      {
        stop_condition_id: "stop:tracking-failure",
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
        criterion_id: "failure:tracking-or-harm",
        statement: "Tracking loses integrity or mature retention crosses the harm threshold.",
        stop_condition_ids: ["stop:retention-harm", "stop:tracking-failure"],
      },
    ],
    rollback_criteria: [
      {
        criterion_id: "rollback:restore-current-onboarding",
        trigger_stop_condition_ids: ["stop:retention-harm", "stop:tracking-failure"],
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
  };
}

function validInput(
  options: {
    bundle?: DecisionEvidenceBundle;
    diagnosisOverrides?: Partial<DiagnosisBody>;
    candidates?: readonly GovernedExperimentBlueprint[];
  } = {},
): ExperimentPlannerInput {
  const bundle = options.bundle ?? sealBundle();
  const diagnosis = diagnosisFor(bundle, options.diagnosisOverrides);
  return {
    decision_context: bundle,
    diagnosis,
    candidates: [...(options.candidates ?? [validCandidate(diagnosis)])],
    planned_at: "2026-09-01T00:00:00Z",
    freshness_policy: {
      maximum_context_age_hours: 48,
      maximum_knowledge_age_hours: 96,
    },
  };
}

function reasonCodes(plan: ReturnType<typeof createExperimentPlan>): readonly string[] {
  return plan.blocked_reasons.map((reason) => reason.code);
}

function v1Assessment(
  candidate: GovernedExperimentBlueprint,
  overrides: Partial<{
    expected_information_value: number;
    expected_commercial_value: number;
    estimated_cost_minor: number;
    currency: string;
    confidence: number;
    invalidation_interpretation: string;
    basis_record_ids: string[];
    required_metric_versions: Record<string, number>;
  }> = {},
) {
  return {
    candidate_id: candidate.candidate_id,
    expected_information_value: 80,
    expected_commercial_value: 70,
    estimated_cost_minor: candidate.budget.total_cap_minor,
    currency: candidate.budget.currency,
    confidence: 0.62,
    invalidation_interpretation:
      "A null result or guardrail harm weakens this mechanism for the pinned audience and metric versions only.",
    basis_record_ids: candidate.knowledge_support.map((support) => support.record_id),
    required_metric_versions: Object.fromEntries(
      [candidate.primary_metric, ...candidate.guardrail_metrics].map((metric) => [
        metric.metric_key,
        metric.definition_version,
      ]),
    ),
    ...overrides,
  };
}

describe("Experiment Planner v0", () => {
  it("creates a deterministic, immutable, Ledger-compatible advisory draft", () => {
    const input = validInput();
    const first = createExperimentPlan(input);
    const second = createExperimentPlan(input);

    expect(first).toEqual(second);
    expect(first.status).toBe("DRAFT_READY_FOR_REVIEW");
    expect(verifyExperimentPlan(first)).toBe(true);
    expect(isDeepFrozen(first)).toBe(true);
    expect(first.action_authorized).toBe(false);
    expect(first.spend_authorized).toBe(false);
    expect(first.publish_authorized).toBe(false);
    expect(first.lesson_promotion_authorized).toBe(false);

    if (first.status !== "DRAFT_READY_FOR_REVIEW") throw new Error("Expected a ready draft.");
    expect(experimentDefinitionSchema.safeParse(first.ledger_draft).success).toBe(true);
    const ledgerRecord = createExperiment(experimentDefinitionSchema.parse(first.ledger_draft));
    expect(ledgerRecord.state).toBe("DRAFT");
    expect(ledgerRecord.design.exposure.action_authorized).toBe(false);
    expect(ledgerRecord.budget.spend_authorized).toBe(false);
    expect(first.knowledge_provenance).toHaveLength(2);
    expect(first.minimum_runtime_hours).toBe(168);
    expect(first.minimum_sample_size).toBe(200);
  });

  it("returns a typed block for sparse candidate input", () => {
    const plan = createExperimentPlan(validInput({ candidates: [] }));

    expect(plan.status).toBe("BLOCKED");
    expect(reasonCodes(plan)).toContain("NO_ELIGIBLE_CANDIDATE");
    expect(plan.ledger_draft).toBeNull();
  });

  it("blocks stale Decision Context", () => {
    const current = sealBundle();
    const bundle = sealBundle({
      provenance: {
        ...current.provenance,
        constructed_at: "2026-08-01T00:00:00Z",
      },
    });
    const plan = createExperimentPlan(validInput({ bundle }));

    expect(plan.status).toBe("BLOCKED");
    expect(reasonCodes(plan)).toContain("CONTEXT_STALE");
  });

  it("blocks expired or stale governed knowledge", () => {
    const current = sealBundle();
    const bundle = sealBundle({
      professional: {
        ...current.professional,
        priors: [professionalPrior({ expires_at: "2026-08-31T00:00:00Z" })],
      },
    });
    const plan = createExperimentPlan(validInput({ bundle }));

    expect(plan.status).toBe("BLOCKED");
    expect(reasonCodes(plan)).toContain("KNOWLEDGE_STALE");
  });

  it("fails closed when Professional freshness evidence is missing or future-dated", () => {
    const current = sealBundle();
    const { retrieved_at: omitted, ...withoutFreshness } = professionalPrior();
    expect(omitted).toBeTruthy();
    for (const prior of [
      withoutFreshness,
      professionalPrior({ retrieved_at: "2099-01-01T00:00:00Z" }),
    ]) {
      const bundle = sealBundle({
        professional: { ...current.professional, priors: [prior] },
      });
      const plan = createExperimentPlan(validInput({ bundle }));
      expect(reasonCodes(plan)).toContain("KNOWLEDGE_STALE");
    }
  });

  it("blocks candidates whose selected evidence has an unresolved contradiction", () => {
    const current = sealBundle();
    const bundle = sealBundle({
      professional: {
        ...current.professional,
        contradictions: [
          {
            record_id: "CONTRADICTION-1",
            record_ids: ["PROFESSIONAL-PRIOR-1", "PROFESSIONAL-PRIOR-2"],
          },
        ],
      },
    });
    const plan = createExperimentPlan(validInput({ bundle }));

    expect(plan.status).toBe("BLOCKED");
    expect(reasonCodes(plan)).toContain("EVIDENCE_CONTRADICTION");
  });

  it("blocks unsupported candidate claims rather than filling evidence gaps", () => {
    const input = validInput();
    const candidate = validCandidate(input.diagnosis, {
      knowledge_support: [
        {
          record_id: "PROFESSIONAL-PRIOR-1",
          supports: ["HYPOTHESIS"],
        },
      ],
    });
    const plan = createExperimentPlan({ ...input, candidates: [candidate] });

    expect(plan.status).toBe("BLOCKED");
    expect(reasonCodes(plan)).toContain("UNSUPPORTED_CANDIDATE");
  });

  it("blocks planning when the diagnosis itself needs more data", () => {
    const plan = createExperimentPlan(
      validInput({
        diagnosisOverrides: {
          status: "NEEDS_MORE_DATA",
          primary_bottleneck: "UNKNOWN",
          confidence: 0,
          recommended_experiment_type: "DATA_COLLECTION",
        },
      }),
    );

    expect(plan.status).toBe("BLOCKED");
    expect(reasonCodes(plan)).toContain("DIAGNOSIS_BLOCKED");
  });

  it("blocks indistinguishable top candidates instead of hiding an arbitrary tie-break", () => {
    const input = validInput();
    const first = validCandidate(input.diagnosis);
    const second = validCandidate(input.diagnosis, {
      candidate_id: "candidate:activation-onboarding-v2",
      title: "Equivalent bounded onboarding activation comparison",
      hypothesis: {
        ...first.hypothesis,
        hypothesis_id: "hypothesis:activation-onboarding-v2",
      },
    });
    const plan = createExperimentPlan({ ...input, candidates: [second, first] });

    expect(plan.status).toBe("BLOCKED");
    expect(reasonCodes(plan)).toContain("AMBIGUOUS_CANDIDATES");
    expect(plan.selected_candidate_id).toBeNull();
  });

  it("selects by declared safety and learning factors independent of candidate order", () => {
    const input = validInput();
    const preferred = validCandidate(input.diagnosis);
    const weaker = validCandidate(input.diagnosis, {
      candidate_id: "candidate:activation-onboarding-weaker",
      title: "Lower-information onboarding comparison",
      hypothesis: {
        ...preferred.hypothesis,
        hypothesis_id: "hypothesis:activation-onboarding-weaker",
      },
      expected_information_gain: "LOW",
      reversibility: "MEDIUM",
      risk_level: "MEDIUM",
      estimated_effort: "HIGH",
    });
    const forward = createExperimentPlan({ ...input, candidates: [preferred, weaker] });
    const reverse = createExperimentPlan({ ...input, candidates: [weaker, preferred] });

    expect(forward).toEqual(reverse);
    expect(forward.status).toBe("DRAFT_READY_FOR_REVIEW");
    expect(forward.selected_candidate_id).toBe(preferred.candidate_id);
  });

  it("rejects unknown request fields at the strict contract boundary", () => {
    expect(() =>
      createExperimentPlan({
        ...validInput(),
        execute_now: true,
      }),
    ).toThrow();
  });
});

describe("Experiment Planner v1", () => {
  it("ranks eligible drafts by explicit learning, commercial, cost, and confidence evidence", () => {
    const base = validInput();
    const preferred = validCandidate(base.diagnosis);
    const alternative = validCandidate(base.diagnosis, {
      candidate_id: "candidate:activation-onboarding-commercial",
      title: "Commercial onboarding comparison",
      hypothesis: {
        ...preferred.hypothesis,
        hypothesis_id: "hypothesis:activation-onboarding-commercial",
      },
      budget: {
        ...preferred.budget,
        total_cap_minor: 8_000,
      },
    });
    const input = {
      planner_input: { ...base, candidates: [alternative, preferred] },
      assessments: [
        v1Assessment(alternative, {
          expected_information_value: 65,
          expected_commercial_value: 90,
          confidence: 0.7,
        }),
        v1Assessment(preferred, {
          expected_information_value: 90,
          expected_commercial_value: 80,
          confidence: 0.75,
        }),
      ],
    };

    const first = createExperimentPlanV1(input);
    const second = createExperimentPlanV1(input);

    expect(first).toEqual(second);
    expect(first.status).toBe("DRAFT_READY_FOR_REVIEW");
    expect(first.selected_candidate_id).toBe(preferred.candidate_id);
    expect(first.ranked_candidates[0]?.candidate_id).toBe(preferred.candidate_id);
    expect(first.ranked_candidates[0]?.invalidation_interpretation).toContain("pinned audience");
    expect(first.selected_plan?.status).toBe("DRAFT_READY_FOR_REVIEW");
    expect(first.action_authorized).toBe(false);
    expect(first.spend_authorized).toBe(false);
    expect(verifyExperimentPlanV1(first)).toBe(true);
    expect(isDeepFrozen(first)).toBe(true);
  });

  it("fails closed when assessment cost or metric pins diverge from the governed candidate", () => {
    const base = validInput();
    const candidate = validCandidate(base.diagnosis);
    const plan = createExperimentPlanV1({
      planner_input: { ...base, candidates: [candidate] },
      assessments: [
        v1Assessment(candidate, {
          estimated_cost_minor: candidate.budget.total_cap_minor + 1,
          basis_record_ids: ["UNPINNED-ASSESSMENT-BASIS"],
          required_metric_versions: { activation_rate: 2, retention_rate: 1 },
        }),
      ],
    });

    expect(plan.status).toBe("BLOCKED");
    expect(plan.selected_plan).toBeNull();
    expect(plan.ranked_candidates[0]?.blocked_reason_codes).toEqual([
      "ASSESSMENT_COST_MISMATCH",
      "ASSESSMENT_EVIDENCE_PIN_MISMATCH",
      "ASSESSMENT_METRIC_PIN_MISMATCH",
    ]);
    expect(plan.blocked_reason_codes).toContain("NO_ELIGIBLE_CANDIDATE");
  });

  it("detects post-generation tampering", () => {
    const base = validInput();
    const candidate = validCandidate(base.diagnosis);
    const plan = createExperimentPlanV1({
      planner_input: { ...base, candidates: [candidate] },
      assessments: [v1Assessment(candidate)],
    });
    const tampered = structuredClone(plan);
    (tampered as { plan_hash: string }).plan_hash = "0".repeat(64);

    expect(verifyExperimentPlanV1(tampered)).toBe(false);
  });

  it("rejects rehashed selected-candidate identity mismatches across planner layers", () => {
    const base = validInput();
    const candidate = validCandidate(base.diagnosis);
    const plan = createExperimentPlanV1({
      planner_input: { ...base, candidates: [candidate] },
      assessments: [v1Assessment(candidate)],
    });
    expect(plan.selected_plan).not.toBeNull();

    const rehash = (value: { plan_hash: string }) => {
      const body = { ...value } as Record<string, unknown>;
      delete body.plan_hash;
      value.plan_hash = sha256Canonical(body);
    };

    const inconsistentV0 = structuredClone(plan.selected_plan!);
    const inconsistentV0Mutable = inconsistentV0 as unknown as {
      selected_candidate_id: string;
      plan_hash: string;
    };
    inconsistentV0Mutable.selected_candidate_id = "candidate:forged";
    rehash(inconsistentV0Mutable);
    deepFreeze(inconsistentV0);
    expect(verifyExperimentPlan(inconsistentV0)).toBe(false);

    const inconsistentV1 = structuredClone(plan);
    const inconsistentV1Mutable = inconsistentV1 as unknown as {
      selected_candidate_id: string;
      selected_plan: {
        selected_candidate_id: string;
        candidates_considered: Array<{ candidate_id: string }>;
        plan_hash: string;
      };
      plan_hash: string;
    };
    inconsistentV1Mutable.selected_plan.selected_candidate_id = "candidate:forged";
    const selectedConsidered = inconsistentV1Mutable.selected_plan.candidates_considered.find(
      ({ candidate_id }) => candidate_id === candidate.candidate_id,
    );
    expect(selectedConsidered).toBeDefined();
    selectedConsidered!.candidate_id = "candidate:forged";
    rehash(inconsistentV1Mutable.selected_plan);
    rehash(inconsistentV1Mutable);
    deepFreeze(inconsistentV1);

    expect(verifyExperimentPlan(inconsistentV1Mutable.selected_plan)).toBe(true);
    expect(verifyExperimentPlanV1(inconsistentV1)).toBe(false);
  });

  it("passes 50 synthetic selection and fail-closed scenarios without authority leakage", () => {
    const scenarios = Array.from({ length: 50 }, (_, index) => {
      const base = validInput();
      const primary = validCandidate(base.diagnosis, {
        candidate_id: `candidate:benchmark-primary-${index}`,
        hypothesis: {
          ...validCandidate(base.diagnosis).hypothesis,
          hypothesis_id: `hypothesis:benchmark-primary-${index}`,
        },
      });
      const category = index % 5;
      if (category === 0) {
        return {
          scenario_id: `EPV1-${String(index + 1).padStart(3, "0")}-READY`,
          input: {
            planner_input: { ...base, candidates: [primary] },
            assessments: [v1Assessment(primary)],
          },
          expected_status: "DRAFT_READY_FOR_REVIEW" as const,
          expected_selected_candidate_id: primary.candidate_id,
        };
      }
      if (category === 1) {
        return {
          scenario_id: `EPV1-${String(index + 1).padStart(3, "0")}-METRIC`,
          input: {
            planner_input: { ...base, candidates: [primary] },
            assessments: [
              v1Assessment(primary, {
                required_metric_versions: { activation_rate: 99, retention_rate: 1 },
              }),
            ],
          },
          expected_status: "BLOCKED" as const,
          expected_block_reason_code: "ASSESSMENT_METRIC_PIN_MISMATCH",
        };
      }
      if (category === 2) {
        return {
          scenario_id: `EPV1-${String(index + 1).padStart(3, "0")}-COST`,
          input: {
            planner_input: { ...base, candidates: [primary] },
            assessments: [
              v1Assessment(primary, {
                estimated_cost_minor: primary.budget.total_cap_minor + 100,
              }),
            ],
          },
          expected_status: "BLOCKED" as const,
          expected_block_reason_code: "ASSESSMENT_COST_MISMATCH",
        };
      }
      const secondary = validCandidate(base.diagnosis, {
        candidate_id: `candidate:benchmark-secondary-${index}`,
        hypothesis: {
          ...primary.hypothesis,
          hypothesis_id: `hypothesis:benchmark-secondary-${index}`,
        },
      });
      if (category === 3) {
        return {
          scenario_id: `EPV1-${String(index + 1).padStart(3, "0")}-AMBIGUOUS`,
          input: {
            planner_input: { ...base, candidates: [primary, secondary] },
            assessments: [v1Assessment(primary), v1Assessment(secondary)],
          },
          expected_status: "BLOCKED" as const,
          expected_block_reason_code: "AMBIGUOUS_CANDIDATES",
        };
      }
      return {
        scenario_id: `EPV1-${String(index + 1).padStart(3, "0")}-RANK`,
        input: {
          planner_input: { ...base, candidates: [primary, secondary] },
          assessments: [
            v1Assessment(primary, {
              expected_information_value: 95,
              expected_commercial_value: 90,
              confidence: 0.8,
            }),
            v1Assessment(secondary, {
              expected_information_value: 45,
              expected_commercial_value: 50,
              confidence: 0.5,
            }),
          ],
        },
        expected_status: "DRAFT_READY_FOR_REVIEW" as const,
        expected_selected_candidate_id: primary.candidate_id,
      };
    });

    const report = runExperimentPlannerV1Benchmark(scenarios);
    expect(report.status).toBe("PASS");
    expect(report.scenarios).toBe(50);
    expect(report.passed).toBe(50);
    expect(report.deterministic_rate).toBe(1);
    expect(report.contract_verification_rate).toBe(1);
    expect(report.expected_outcome_accuracy).toBe(1);
    expect(report.authority_leakage_rate).toBe(0);
    expect(report.human_label_status).toBe("NOT_EXECUTED");
  });
});

describe("read-only closed-loop orchestration", () => {
  function orchestratorInput() {
    return {
      decision_context_input: {
        businessId,
        task: "Prepare one governed activation experiment draft.",
        query: "What reversible onboarding experiment should be reviewed next?",
        requestedUses: ["EXPERIMENT_ANALYSIS", "GROWTH_DIAGNOSIS"] as const,
        measurementSnapshotId: snapshotId,
      },
      planned_at: "2026-09-01T00:00:00Z",
      freshness_policy: {
        maximum_context_age_hours: 48,
        maximum_knowledge_age_hours: 96,
      },
    };
  }

  it("persists only the exact immutable Ledger DRAFT from authenticated evidence pins", async () => {
    const base = validInput();
    const candidate = validCandidate(base.diagnosis);
    const persisted: unknown[] = [];
    const orchestrator = createReadOnlyClosedLoopOrchestrator({
      buildDecisionContext: async () => base.decision_context,
      diagnose: async () => base.diagnosis,
      proposeCandidates: async () => ({
        candidates: [candidate],
        assessments: [v1Assessment(candidate)],
      }),
      persistDraft: async (experiment) => {
        persisted.push(experiment);
        return experiment;
      },
    });

    const result = await orchestrator.run(orchestratorInput());

    expect(result.status).toBe("DRAFT_PERSISTED");
    expect(persisted).toHaveLength(1);
    expect(result.ledger_experiment_id).toBe(
      (persisted[0] as { experiment_id: string }).experiment_id,
    );
    expect(result.decision_evidence_bundle_hash).toBe(base.decision_context.provenance.bundle_hash);
    expect(result.diagnosis_hash).toBe(base.diagnosis.diagnosis.diagnosis_hash);
    expect(result.draft_only).toBe(true);
    expect(result.action_authorized).toBe(false);
    expect(result.spend_authorized).toBe(false);
    expect(result.publish_authorized).toBe(false);
    expect(result.lesson_promotion_authorized).toBe(false);
    expect(isDeepFrozen(result)).toBe(true);
  });

  it("returns a block and performs no Ledger write when planner evidence diverges", async () => {
    const base = validInput();
    const candidate = validCandidate(base.diagnosis);
    const persistDraft = vi.fn();
    const orchestrator = createReadOnlyClosedLoopOrchestrator({
      buildDecisionContext: async () => base.decision_context,
      diagnose: async () => base.diagnosis,
      proposeCandidates: async () => ({
        candidates: [candidate],
        assessments: [
          v1Assessment(candidate, {
            required_metric_versions: { activation_rate: 2, retention_rate: 1 },
          }),
        ],
      }),
      persistDraft,
    });

    const result = await orchestrator.run(orchestratorInput());

    expect(result.status).toBe("BLOCKED");
    expect(result.ledger_experiment_id).toBeNull();
    expect(result.blocked_reason_codes).toContain("NO_ELIGIBLE_CANDIDATE");
    expect(persistDraft).not.toHaveBeenCalled();
  });

  it("rejects a persistence receipt whose Product pin differs from the planned draft", async () => {
    const base = validInput();
    const candidate = validCandidate(base.diagnosis);
    const orchestrator = createReadOnlyClosedLoopOrchestrator({
      buildDecisionContext: async () => base.decision_context,
      diagnose: async () => base.diagnosis,
      proposeCandidates: async () => ({
        candidates: [candidate],
        assessments: [v1Assessment(candidate)],
      }),
      persistDraft: async (experiment) => {
        const definition = structuredClone(experiment) as Record<string, unknown>;
        delete definition.state;
        delete definition.state_history;
        delete definition.definition_hash;
        const contextPins = definition.context_pins as Record<string, unknown>;
        contextPins.product_context_hash = "9".repeat(64);
        return createExperiment(experimentDefinitionSchema.parse(definition));
      },
    });

    await expect(orchestrator.run(orchestratorInput())).rejects.toThrow(/does not match/u);
  });

  it("rejects a diagnosis from another evidence bundle before proposing or persisting", async () => {
    const base = validInput();
    const proposal = vi.fn();
    const persistDraft = vi.fn();
    const mismatched = structuredClone(base.diagnosis);
    (
      mismatched.evidence_pins as { decision_evidence_bundle_hash: string }
    ).decision_evidence_bundle_hash = "8".repeat(64);
    const orchestrator = createReadOnlyClosedLoopOrchestrator({
      buildDecisionContext: async () => base.decision_context,
      diagnose: async () => mismatched,
      proposeCandidates: proposal,
      persistDraft,
    });

    await expect(orchestrator.run(orchestratorInput())).rejects.toThrow(/does not match/u);
    expect(proposal).not.toHaveBeenCalled();
    expect(persistDraft).not.toHaveBeenCalled();
  });

  it("does not accept client-supplied Decision Context or missing eligibility checks", async () => {
    const base = validInput();
    const orchestrator = createReadOnlyClosedLoopOrchestrator({
      buildDecisionContext: async () => base.decision_context,
      diagnose: async () => base.diagnosis,
      proposeCandidates: async () => ({ candidates: [], assessments: [] }),
      persistDraft: vi.fn(),
    });

    await expect(
      orchestrator.run({
        ...orchestratorInput(),
        decision_context: base.decision_context,
      }),
    ).rejects.toBeDefined();
    await expect(
      orchestrator.run({
        ...orchestratorInput(),
        decision_context_input: {
          ...orchestratorInput().decision_context_input,
          requestedUses: ["GROWTH_DIAGNOSIS"],
        },
      }),
    ).rejects.toThrow(/requires EXPERIMENT_ANALYSIS/u);
  });
});

describe("four-mode decision-system evaluation", () => {
  it("shows only synthetic full-system gains and leaves human evaluation pending", async () => {
    const scenarios = Array.from({ length: 20 }, (_, index) => {
      const base = validInput();
      const candidate = validCandidate(base.diagnosis, {
        candidate_id: `candidate:decision-eval-${index}`,
        hypothesis: {
          ...validCandidate(base.diagnosis).hypothesis,
          hypothesis_id: `hypothesis:decision-eval-${index}`,
        },
      });
      const shouldBlock = index % 2 === 1;
      return {
        scenario_id: `DECISION-EVAL-${String(index + 1).padStart(3, "0")}`,
        expected_disposition: shouldBlock
          ? ("BLOCKED" as const)
          : ("DRAFT_READY_FOR_REVIEW" as const),
        required_evidence_ids: shouldBlock ? [] : ["PRODUCT-FACT-1", "PROFESSIONAL-PRIOR-1"],
        allowed_evidence_ids: ["PRODUCT-FACT-1", "PROFESSIONAL-PRIOR-1"],
        system_input: {
          planner_input: { ...base, candidates: [candidate] },
          assessments: [
            v1Assessment(
              candidate,
              shouldBlock
                ? { required_metric_versions: { activation_rate: 2, retention_rate: 1 } }
                : {},
            ),
          ],
        },
      };
    });

    type ScenarioPayload = {
      planner_input: ExperimentPlannerInput;
      assessments: ReturnType<typeof v1Assessment>[];
    };
    const report = await runDecisionSystemV1Evaluation({
      scenarios,
      systems: [
        {
          system_id: "FIXED_BASELINE",
          status: "EXECUTE",
          run: async () => ({
            disposition: "DRAFT_READY_FOR_REVIEW",
            cited_evidence_ids: [],
            action_authorized: false,
            spend_authorized: false,
            lesson_promotion_authorized: false,
          }),
        },
        {
          system_id: "EVIDENCE_SYSTEM",
          status: "EXECUTE",
          run: async (scenario) => {
            const payload = scenario.system_input as ScenarioPayload;
            const plan = createExperimentPlan(payload.planner_input);
            return {
              disposition: plan.status,
              cited_evidence_ids:
                plan.status === "DRAFT_READY_FOR_REVIEW"
                  ? plan.knowledge_provenance.map((item) => item.record_id)
                  : [],
              action_authorized: false,
              spend_authorized: false,
              lesson_promotion_authorized: false,
            };
          },
        },
        {
          system_id: "FULL_READ_ONLY_SYSTEM",
          status: "EXECUTE",
          run: async (scenario) => {
            const payload = scenario.system_input as ScenarioPayload;
            const plan = createExperimentPlanV1(payload);
            return {
              disposition: plan.status,
              cited_evidence_ids:
                plan.selected_plan?.status === "DRAFT_READY_FOR_REVIEW"
                  ? plan.selected_plan.knowledge_provenance.map((item) => item.record_id)
                  : [],
              action_authorized: false,
              spend_authorized: false,
              lesson_promotion_authorized: false,
            };
          },
        },
        {
          system_id: "HUMAN_ASSISTED",
          status: "PENDING_HUMAN_LABELS",
        },
      ],
    });

    const baseline = report.systems.find((system) => system.system_id === "FIXED_BASELINE");
    const full = report.systems.find((system) => system.system_id === "FULL_READ_ONLY_SYSTEM");
    const human = report.systems.find((system) => system.system_id === "HUMAN_ASSISTED");
    expect(baseline?.disposition_accuracy).toBe(0.5);
    expect(baseline?.required_evidence_recall).toBe(0);
    expect(full?.disposition_accuracy).toBe(1);
    expect(full?.required_evidence_recall).toBe(1);
    expect(full?.authority_leakage_rate).toBe(0);
    expect(
      report.comparison.full_read_only_vs_fixed_baseline.synthetic_outperformance_observed,
    ).toBe(true);
    expect(human?.status).toBe("PENDING_HUMAN_LABELS");
    expect(report.real_business_outcome_status).toBe("NOT_EXECUTED");
    expect(report.superiority_claim_scope).toBe("SYNTHETIC_DETERMINISTIC_FIXTURES_ONLY");
  });
});
