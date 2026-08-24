import { createHash } from "node:crypto";

const DESIGNS = new Set(["CONTROLLED_RANDOMIZED", "CONTROLLED_NON_RANDOMIZED", "OBSERVATIONAL"]);
const CAUSAL_ELIGIBLE = "ELIGIBLE_WITH_LIMITATIONS";
const NOT_CAUSAL = "NOT_CAUSAL";
const SIMULATION_STATUSES = new Set(["SIMULATED_NOT_OPERATIONAL", "NOT_SIMULATED"]);
const sha256 = (value) => createHash("sha256").update(value).digest("hex");

function fail(message) {
  throw new Error(message);
}

function text(value, field) {
  if (typeof value !== "string" || value.trim() === "") fail(`${field} is required.`);
  return value.trim();
}

function timestamp(value, field) {
  const result = text(value, field);
  if (Number.isNaN(Date.parse(result))) fail(`${field} must be an ISO timestamp.`);
  return result;
}

function scoped(record, label) {
  if (!record || typeof record !== "object") fail(`${label} is required.`);
  text(record.tenant_id, `${label}.tenant_id`);
  text(record.business_id, `${label}.business_id`);
}

function sameScope(left, right) {
  return left.tenant_id === right.tenant_id && left.business_id === right.business_id;
}

function validMeasure(outcome) {
  const hasCounts =
    Number.isFinite(outcome.numerator) &&
    Number.isFinite(outcome.denominator) &&
    outcome.numerator >= 0 &&
    outcome.denominator > 0;
  const hasEffect = Number.isFinite(outcome.effect_size) || Number.isFinite(outcome.effect);
  return hasCounts || hasEffect;
}

function outcomeCausality(design, simulationStatus, requested) {
  if (simulationStatus === "SIMULATED_NOT_OPERATIONAL") {
    if (requested && requested !== NOT_CAUSAL) fail("Simulated outcomes must remain NOT_CAUSAL.");
    return NOT_CAUSAL;
  }
  if (design !== "CONTROLLED_RANDOMIZED") {
    if (requested && requested !== NOT_CAUSAL)
      fail("Only CONTROLLED_RANDOMIZED outcomes can be eligible for causal interpretation.");
    return NOT_CAUSAL;
  }
  if (requested && ![CAUSAL_ELIGIBLE, NOT_CAUSAL].includes(requested))
    fail("Invalid causal_interpretation.");
  return requested ?? CAUSAL_ELIGIBLE;
}

/** Create an immutable experiment plan pinned to the exact context that informed it. */
export function createExperimentRecord({
  tenantId,
  businessId,
  brainRevisionId,
  contextEnvelopeId,
  hypothesis,
  primaryMetric,
  eventDefinitionVersionId,
  design,
  createdAt,
  simulationStatus,
} = {}) {
  const tenant_id = text(tenantId, "tenantId");
  const business_id = text(businessId, "businessId");
  const brain_revision_id = text(brainRevisionId, "brainRevisionId");
  const context_envelope_id = text(contextEnvelopeId, "contextEnvelopeId");
  const event_definition_version_id = text(eventDefinitionVersionId, "eventDefinitionVersionId");
  const created_at = timestamp(createdAt, "createdAt");
  if (!DESIGNS.has(design))
    fail("design must be CONTROLLED_RANDOMIZED, CONTROLLED_NON_RANDOMIZED, or OBSERVATIONAL.");
  if (primaryMetric === undefined || primaryMetric === null || primaryMetric === "")
    fail("primaryMetric is required.");
  const simulation_status = text(simulationStatus, "simulationStatus");
  if (!SIMULATION_STATUSES.has(simulation_status))
    fail("simulationStatus is not an allowed value.");
  const experiment_id = `PB4-EXP-${sha256(`${tenant_id}:${business_id}:${brain_revision_id}:${context_envelope_id}:${hypothesis}:${created_at}`).slice(0, 16)}`;
  return Object.freeze({
    experiment_id,
    stable_id: experiment_id,
    tenant_id,
    business_id,
    brain_revision_id,
    context_envelope_id,
    hypothesis: text(hypothesis, "hypothesis"),
    primary_metric: primaryMetric,
    event_definition_version_id,
    design,
    created_at,
    simulation_status,
    status: "PLANNED",
    immutable: true,
  });
}

/** Append an immutable outcome record. The supplied experiment object is never modified. */
export function recordExperimentOutcome({ experiment, outcome, recordedAt } = {}) {
  scoped(experiment, "experiment");
  text(experiment.experiment_id, "experiment.experiment_id");
  text(experiment.brain_revision_id, "experiment.brain_revision_id");
  text(experiment.context_envelope_id, "experiment.context_envelope_id");
  text(experiment.event_definition_version_id, "experiment.event_definition_version_id");
  if (!DESIGNS.has(experiment.design)) fail("experiment.design is invalid.");
  if (!outcome || typeof outcome !== "object" || !validMeasure(outcome))
    fail("outcome must contain numerator/denominator or an effect size.");
  if (
    (outcome.tenant_id && outcome.tenant_id !== experiment.tenant_id) ||
    (outcome.business_id && outcome.business_id !== experiment.business_id)
  ) {
    fail("Outcome crosses experiment tenant/business scope.");
  }
  const recorded_at = timestamp(recordedAt, "recordedAt");
  if (!SIMULATION_STATUSES.has(experiment.simulation_status))
    fail("experiment.simulation_status is not an allowed value.");
  const causal_interpretation = outcomeCausality(
    experiment.design,
    experiment.simulation_status,
    outcome.causal_interpretation,
  );
  const outcome_id = `PB4-OUT-${sha256(`${experiment.experiment_id}:${recorded_at}:${JSON.stringify(outcome)}`).slice(0, 16)}`;
  return Object.freeze({
    outcome_id,
    stable_id: outcome_id,
    tenant_id: experiment.tenant_id,
    business_id: experiment.business_id,
    experiment_id: experiment.experiment_id,
    brain_revision_id: experiment.brain_revision_id,
    context_envelope_id: experiment.context_envelope_id,
    event_definition_version_id: experiment.event_definition_version_id,
    created_at: recorded_at,
    recorded_at,
    numerator: Number.isFinite(outcome.numerator) ? outcome.numerator : null,
    denominator: Number.isFinite(outcome.denominator) ? outcome.denominator : null,
    effect_size: Number.isFinite(outcome.effect_size)
      ? outcome.effect_size
      : Number.isFinite(outcome.effect)
        ? outcome.effect
        : null,
    quality_notes:
      typeof outcome.quality_notes === "string" ? outcome.quality_notes : "PENDING_QUALITY_REVIEW",
    causal_interpretation,
    simulation_status: experiment.simulation_status,
    immutable: true,
  });
}

/** Make a review-gated local observation. It cannot become a fact by itself. */
export function deriveLessonCandidate({ experiment, outcomeRecord, createdAt } = {}) {
  scoped(experiment, "experiment");
  scoped(outcomeRecord, "outcomeRecord");
  if (!sameScope(experiment, outcomeRecord))
    fail("Outcome crosses experiment tenant/business scope.");
  if (outcomeRecord.experiment_id !== experiment.experiment_id)
    fail("Outcome is not linked to the experiment.");
  if (
    outcomeRecord.brain_revision_id !== experiment.brain_revision_id ||
    outcomeRecord.context_envelope_id !== experiment.context_envelope_id ||
    outcomeRecord.event_definition_version_id !== experiment.event_definition_version_id
  ) {
    fail("Outcome pins do not match the experiment.");
  }
  const created_at = timestamp(createdAt, "createdAt");
  const lesson_candidate_id = `PB4-LES-${sha256(`${experiment.experiment_id}:${outcomeRecord.outcome_id}:${created_at}`).slice(0, 16)}`;
  return Object.freeze({
    lesson_candidate_id,
    stable_id: lesson_candidate_id,
    tenant_id: experiment.tenant_id,
    business_id: experiment.business_id,
    created_at,
    experiment_id: experiment.experiment_id,
    outcome_id: outcomeRecord.outcome_id,
    brain_revision_id: experiment.brain_revision_id,
    context_envelope_id: experiment.context_envelope_id,
    event_definition_version_id: experiment.event_definition_version_id,
    state: "OBSERVATION",
    authority: "LOCAL_OBSERVATION",
    review_status: "PENDING_REVIEW",
    causal_interpretation: outcomeRecord.causal_interpretation,
    simulation_status: experiment.simulation_status,
    statement: `Outcome ${outcomeRecord.outcome_id} is a local ${outcomeRecord.causal_interpretation === NOT_CAUSAL ? "non-causal" : "cautiously eligible"} observation pending human review and replication.`,
    effect_summary:
      outcomeRecord.effect_size ??
      (outcomeRecord.denominator
        ? `${outcomeRecord.numerator}/${outcomeRecord.denominator}`
        : "No effect summary available"),
    promotion_requirements: ["HUMAN_REVIEW", "REPLICATION_OR_MINIMUM_EVIDENCE"],
    immutable: true,
  });
}

export const PB4_DESIGNS = Object.freeze([...DESIGNS]);
export const PB4_CAUSAL_ELIGIBLE = CAUSAL_ELIGIBLE;
export const PB4_NOT_CAUSAL = NOT_CAUSAL;
