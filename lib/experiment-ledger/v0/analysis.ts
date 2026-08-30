import { sha256Canonical } from "../../measurement/snapshot";

import {
  commercialEffectAssessmentSchema,
  experimentAnalysisSchema,
  experimentLedgerSchemaVersion,
  experimentResultInputSchema,
  lessonCandidateSchema,
  nextDecisionSchema,
  type CausalStatus,
  type CommercialEffectAssessment,
  type ExperimentAnalysis,
  type ExperimentRecord,
  type ExperimentResult,
  type NextDecision,
} from "./contracts";
import { deepFreeze, isDeepFrozen, type DeepReadonly } from "./immutable";
import {
  validateExperimentResultInput,
  verifyExperimentRecord,
  verifyExperimentResult,
} from "./experiment";

export interface AnalyzeExperimentInput {
  readonly analysis_id: string;
  readonly analyzed_at: string;
  readonly lesson_candidate_id: string;
  readonly applicable_conditions: readonly string[];
  readonly excluded_conditions: readonly string[];
}

function deriveCausalStatus(
  experiment: DeepReadonly<ExperimentRecord>,
  result: DeepReadonly<ExperimentResult>,
): CausalStatus {
  if (result.tracking_status === "FAIL" || result.primary_metric.status === "INVALID") {
    return "INVALID_MEASUREMENT";
  }
  if (result.metric_definition_comparability === "CHANGED_INCOMPARABLE") {
    return "INVALID_MEASUREMENT";
  }
  if (result.primary_metric.status === "MISSING") return "INVALID_MEASUREMENT";
  if (result.simulated) return "CAUSAL_NOT_ESTABLISHED";
  if (
    result.primary_metric.status === "IMMATURE" ||
    result.sample.analyzed < experiment.analysis_plan.minimum_sample_size ||
    result.sample.exposed < experiment.design.exposure.minimum_exposure
  ) {
    return "INSUFFICIENT_SAMPLE";
  }
  if (result.evidence_source === "PLATFORM_ATTRIBUTION") return "DESCRIPTIVE_ONLY";
  if (result.evidence_source === "MANUAL_OBSERVATION") return "DESCRIPTIVE_ONLY";
  if (experiment.design.method === "DESCRIPTIVE") return "DESCRIPTIVE_ONLY";
  if (experiment.design.method === "BEFORE_AFTER" || experiment.design.method === "OBSERVATIONAL") {
    return "OBSERVATIONAL_ASSOCIATION";
  }
  if (result.assignment_integrity !== "PASS" || result.exposure_integrity !== "PASS") {
    return "CAUSAL_NOT_ESTABLISHED";
  }
  if (experiment.design.method === "QUASI_EXPERIMENTAL") return "QUASI_EXPERIMENTAL";
  if (experiment.design.method === "RANDOMIZED_CONTROLLED") return "RANDOMIZED_EXPERIMENT";
  return "CAUSAL_NOT_ESTABLISHED";
}

function assessCommercialEffect(
  result: DeepReadonly<ExperimentResult>,
): CommercialEffectAssessment {
  const input = result.commercial_effect;
  const status =
    !input.costs_complete || input.contribution_margin_delta_minor === undefined
      ? "NOT_ESTABLISHED"
      : input.contribution_margin_delta_minor < 0
        ? "NEGATIVE"
        : input.contribution_margin_delta_minor > 0
          ? "POSITIVE"
          : "NEUTRAL";

  return commercialEffectAssessmentSchema.parse({
    status,
    ...input,
    causal_commercial_effect_claimed: false,
  });
}

function guardrailStatus(
  result: DeepReadonly<ExperimentResult>,
): "PASS" | "FAIL" | "MISSING_OR_IMMATURE" {
  if (result.guardrail_metrics.some((metric) => metric.status === "FAILED")) return "FAIL";
  if (
    result.guardrail_metrics.some((metric) =>
      ["MISSING", "IMMATURE", "INVALID"].includes(metric.status),
    )
  ) {
    return "MISSING_OR_IMMATURE";
  }
  return "PASS";
}

function deriveNextDecision(
  experiment: DeepReadonly<ExperimentRecord>,
  result: DeepReadonly<ExperimentResult>,
  causalStatus: CausalStatus,
  guardrails: "PASS" | "FAIL" | "MISSING_OR_IMMATURE",
  commercial: CommercialEffectAssessment,
): NextDecision {
  if (causalStatus === "INVALID_MEASUREMENT") {
    return nextDecisionSchema.parse({
      decision: "FIX_MEASUREMENT",
      rationale_codes: ["ANALYSIS_INVALID"],
      advisory_only: true,
      action_authorized: false,
    });
  }
  if (causalStatus === "INSUFFICIENT_SAMPLE") {
    return nextDecisionSchema.parse({
      decision: "COLLECT_MORE_DATA",
      rationale_codes: ["INSUFFICIENT_SAMPLE"],
      advisory_only: true,
      action_authorized: false,
    });
  }
  if (guardrails === "MISSING_OR_IMMATURE") {
    return nextDecisionSchema.parse({
      decision: "WAIT_FOR_GUARDRAIL_DATA",
      rationale_codes: ["GUARDRAIL_DATA_REQUIRED_FOR_SCALING"],
      advisory_only: true,
      action_authorized: false,
    });
  }
  if (guardrails === "FAIL") {
    return nextDecisionSchema.parse({
      decision: "DO_NOT_SCALE",
      rationale_codes: ["GUARDRAIL_HARM"],
      advisory_only: true,
      action_authorized: false,
    });
  }
  if (commercial.status === "NEGATIVE") {
    return nextDecisionSchema.parse({
      decision: "DO_NOT_SCALE",
      rationale_codes: ["NEGATIVE_CONTRIBUTION_MARGIN"],
      advisory_only: true,
      action_authorized: false,
    });
  }
  if (commercial.status === "NOT_ESTABLISHED") {
    return nextDecisionSchema.parse({
      decision: "WAIT_FOR_ECONOMICS_DATA",
      rationale_codes: ["COMMERCIAL_EFFECT_NOT_ESTABLISHED"],
      advisory_only: true,
      action_authorized: false,
    });
  }
  const effect = result.primary_metric.absolute_effect;
  const usefulPrimaryEffect =
    effect !== undefined &&
    (experiment.primary_metric.desired_direction === "INCREASE"
      ? effect >= experiment.primary_metric.minimum_useful_effect
      : effect <= -experiment.primary_metric.minimum_useful_effect);
  if (
    (causalStatus === "RANDOMIZED_EXPERIMENT" || causalStatus === "QUASI_EXPERIMENTAL") &&
    !usefulPrimaryEffect
  ) {
    return nextDecisionSchema.parse({
      decision: "DO_NOT_SCALE",
      rationale_codes: ["PRIMARY_METRIC_EFFECT_NOT_USEFUL"],
      advisory_only: true,
      action_authorized: false,
    });
  }
  if (causalStatus === "RANDOMIZED_EXPERIMENT" || causalStatus === "QUASI_EXPERIMENTAL") {
    return nextDecisionSchema.parse({
      decision: "REVIEW_FOR_BOUNDED_SCALE",
      rationale_codes: ["VALID_DESIGN_REQUIRES_HUMAN_REVIEW"],
      advisory_only: true,
      action_authorized: false,
    });
  }
  return nextDecisionSchema.parse({
    decision: "REPLICATE",
    rationale_codes: ["CAUSAL_EFFECT_NOT_AUTOMATICALLY_ESTABLISHED"],
    advisory_only: true,
    action_authorized: false,
  });
}

function limitationsFor(
  experiment: DeepReadonly<ExperimentRecord>,
  result: DeepReadonly<ExperimentResult>,
  causalStatus: CausalStatus,
): string[] {
  const limitations = [
    "The ledger classifies evidence strength but does not automatically claim a causal effect.",
    "Any lesson remains scoped to this business and the recorded conditions.",
  ];
  if (result.evidence_source === "PLATFORM_ATTRIBUTION") {
    limitations.push("Platform attribution is reporting evidence, not causal incrementality.");
  }
  if (experiment.design.method === "BEFORE_AFTER") {
    limitations.push("A before/after change does not isolate concurrent changes automatically.");
  }
  if (result.simulated) limitations.push("A simulated result is never causal evidence.");
  if (causalStatus === "INVALID_MEASUREMENT") {
    limitations.push("Measurement integrity failure invalidates effect comparison.");
  }
  if (result.metric_definition_comparability === "CHANGED_COMPATIBLE") {
    limitations.push(
      "Metric definitions changed and require the recorded compatibility rationale.",
    );
  }
  return limitations;
}

export function analyzeExperiment(
  experiment: DeepReadonly<ExperimentRecord>,
  result: DeepReadonly<ExperimentResult>,
  input: AnalyzeExperimentInput,
): DeepReadonly<ExperimentAnalysis> {
  if (!Object.isFrozen(experiment) || !Object.isFrozen(result)) {
    throw new Error("Analysis requires immutable experiment and result records.");
  }
  if (!verifyExperimentRecord(experiment) || !verifyExperimentResult(result)) {
    throw new Error("Analysis input hash verification failed.");
  }
  const rawResultInput = Object.fromEntries(
    Object.entries(result).filter(([key]) => key !== "result_hash"),
  );
  validateExperimentResultInput(experiment, experimentResultInputSchema.parse(rawResultInput));
  if (Date.parse(input.analyzed_at) < Date.parse(result.submitted_at)) {
    throw new Error("Analysis cannot precede result submission.");
  }

  const causalStatus = deriveCausalStatus(experiment, result);
  const analysisValidity = causalStatus === "INVALID_MEASUREMENT" ? "INVALID" : "VALID";
  const guardrails = guardrailStatus(result);
  const commercialEffect = assessCommercialEffect(result);
  const nextDecision = deriveNextDecision(
    experiment,
    result,
    causalStatus,
    guardrails,
    commercialEffect,
  );
  const lessonCandidate =
    analysisValidity === "INVALID" || result.simulated
      ? null
      : lessonCandidateSchema.parse({
          schema_version: experimentLedgerSchemaVersion,
          lesson_candidate_id: input.lesson_candidate_id,
          state: "OBSERVATION",
          tenant_id: experiment.tenant_id,
          business_id: experiment.business_id,
          statement: `Within this business and the recorded conditions, ${experiment.design.intervention.description} was associated with the observed ${experiment.primary_metric.metric_key} outcome; no causal effect is automatically asserted.`,
          applicable_conditions: input.applicable_conditions,
          excluded_conditions: input.excluded_conditions,
          experiment_ids: [experiment.experiment_id],
          analysis_ids: [input.analysis_id],
          causal_status: causalStatus,
          created_at: input.analyzed_at,
          updated_at: input.analyzed_at,
        });

  const withoutHash = {
    schema_version: experimentLedgerSchemaVersion,
    analysis_id: input.analysis_id,
    experiment_id: experiment.experiment_id,
    result_id: result.result_id,
    analyzed_at: input.analyzed_at,
    analysis_validity: analysisValidity,
    causal_status: causalStatus,
    causal_effect_claimed: false as const,
    causal_effect_claim_reason:
      "Evidence classification is not an automatic claim that the intervention caused the effect.",
    limitations: limitationsFor(experiment, result, causalStatus),
    guardrail_status: guardrails,
    commercial_effect: commercialEffect,
    lesson_candidate: lessonCandidate,
    next_decision: nextDecision,
  };
  const analysis = experimentAnalysisSchema.parse({
    ...withoutHash,
    analysis_hash: sha256Canonical(withoutHash),
  });
  return deepFreeze(analysis);
}

export function verifyExperimentAnalysis(analysis: DeepReadonly<ExperimentAnalysis>): boolean {
  if (!isDeepFrozen(analysis)) return false;
  const parsed = experimentAnalysisSchema.safeParse(analysis);
  if (!parsed.success) return false;
  const { analysis_hash: analysisHash, ...withoutHash } = parsed.data;
  return analysisHash === sha256Canonical(withoutHash);
}

export function verifyExperimentAnalysisFor(
  experiment: DeepReadonly<ExperimentRecord>,
  result: DeepReadonly<ExperimentResult>,
  analysis: DeepReadonly<ExperimentAnalysis>,
): boolean {
  if (
    !verifyExperimentAnalysis(analysis) ||
    analysis.experiment_id !== experiment.experiment_id ||
    analysis.result_id !== result.result_id
  ) {
    return false;
  }
  try {
    const candidate = analysis.lesson_candidate;
    const expected = analyzeExperiment(experiment, result, {
      analysis_id: analysis.analysis_id,
      analyzed_at: analysis.analyzed_at,
      lesson_candidate_id: candidate?.lesson_candidate_id ?? "70000000-0000-4000-8000-000000000000",
      applicable_conditions: candidate?.applicable_conditions ?? ["No lesson candidate."],
      excluded_conditions: candidate?.excluded_conditions ?? [],
    });
    return expected.analysis_hash === analysis.analysis_hash;
  } catch {
    return false;
  }
}
