import { sha256Canonical } from "../../measurement/snapshot";

import {
  experimentDefinitionSchema,
  experimentStateTransitions,
  experimentTransitionSchema,
  experimentResultInputSchema,
  type ContextPins,
  type ExperimentDefinition,
  type ExperimentRecord,
  type ExperimentResult,
  type ExperimentResultInput,
  type ExperimentState,
  type ExperimentTransition,
} from "./contracts";
import { deepFreeze, isDeepFrozen, type DeepReadonly } from "./immutable";

function sameCanonicalValue(left: unknown, right: unknown): boolean {
  return sha256Canonical(left) === sha256Canonical(right);
}

function assertContextPinsMatch(expected: DeepReadonly<ContextPins>, received: ContextPins): void {
  const scalarPins = [
    "product_context_hash",
    "product_memory_snapshot_hash",
    "professional_release_hash",
    "route_plan_hash",
    "measurement_snapshot_hash",
    "diagnosis_hash",
  ] as const;

  for (const pin of scalarPins) {
    if (expected[pin] !== received[pin]) {
      throw new Error(`Result context hash mismatch: ${pin}.`);
    }
  }
  if (
    !sameCanonicalValue(expected.metric_definition_versions, received.metric_definition_versions)
  ) {
    throw new Error("Result context mismatch: metric_definition_versions.");
  }
  if (
    !sameCanonicalValue(
      [...expected.quality_assessment_ids].sort(),
      [...received.quality_assessment_ids].sort(),
    )
  ) {
    throw new Error("Result context mismatch: quality_assessment_ids.");
  }
}

export function createExperiment(input: ExperimentDefinition): DeepReadonly<ExperimentRecord> {
  const definition = experimentDefinitionSchema.parse(input);
  const record: ExperimentRecord = {
    ...definition,
    state: "DRAFT",
    definition_hash: sha256Canonical(definition),
    state_history: [],
  };
  return deepFreeze(record);
}

function definitionFromRecord(experiment: DeepReadonly<ExperimentRecord>): ExperimentDefinition {
  const definition = Object.fromEntries(
    Object.entries(experiment).filter(
      ([key]) => !["state", "definition_hash", "state_history"].includes(key),
    ),
  );
  return experimentDefinitionSchema.parse(definition);
}

export function verifyExperimentRecord(experiment: DeepReadonly<ExperimentRecord>): boolean {
  try {
    if (!isDeepFrozen(experiment)) return false;
    if (experiment.definition_hash !== sha256Canonical(definitionFromRecord(experiment))) {
      return false;
    }

    let currentState: ExperimentState = "DRAFT";
    let previousAt = experiment.created_at;
    const transitionIds = new Set<string>();
    for (const rawTransition of experiment.state_history) {
      const parsed = experimentTransitionSchema.safeParse(rawTransition);
      if (!parsed.success) return false;
      const transition = parsed.data;
      if (
        transitionIds.has(transition.transition_id) ||
        transition.experiment_id !== experiment.experiment_id ||
        transition.from_state !== currentState ||
        !(experimentStateTransitions[currentState] as readonly ExperimentState[]).includes(
          transition.to_state,
        ) ||
        Date.parse(transition.occurred_at) < Date.parse(previousAt) ||
        !transitionEvidenceIsValid(experiment, transition)
      ) {
        return false;
      }
      transitionIds.add(transition.transition_id);
      currentState = transition.to_state;
      previousAt = transition.occurred_at;
    }
    return currentState === experiment.state;
  } catch {
    return false;
  }
}

export function verifyExperimentResult(result: DeepReadonly<ExperimentResult>): boolean {
  if (!isDeepFrozen(result)) return false;
  const { result_hash: resultHash, ...input } = result;
  const parsed = experimentResultInputSchema.safeParse(input);
  return parsed.success && resultHash === sha256Canonical(parsed.data);
}

function transitionEvidenceIsValid(
  experiment: DeepReadonly<ExperimentRecord>,
  transition: ExperimentTransition,
): boolean {
  if (transition.to_state === "APPROVED" && !transition.evidence.approval_id) return false;
  if (transition.to_state === "STOPPED") {
    if (!transition.evidence.stop_condition_id) return false;
    if (
      !experiment.stop_conditions.some(
        (condition) => condition.stop_condition_id === transition.evidence.stop_condition_id,
      )
    ) {
      return false;
    }
  }
  if (
    transition.to_state === "ANALYZED" &&
    (!transition.evidence.result_id ||
      !transition.evidence.result_hash ||
      !transition.evidence.analysis_id ||
      !transition.evidence.analysis_hash)
  ) {
    return false;
  }
  if (transition.to_state === "LESSON_CANDIDATE") {
    if (
      !transition.evidence.analysis_id ||
      !transition.evidence.analysis_hash ||
      !transition.evidence.lesson_candidate_id ||
      !transition.evidence.lesson_candidate_hash
    ) {
      return false;
    }
  }
  return true;
}

function compare(operator: string, observed: number, threshold: number): boolean {
  if (operator === "LT") return observed < threshold;
  if (operator === "LTE") return observed <= threshold;
  if (operator === "GT") return observed > threshold;
  if (operator === "GTE") return observed >= threshold;
  return observed === threshold;
}

function validateEarlyStop(
  experiment: DeepReadonly<ExperimentRecord>,
  input: ExperimentResultInput,
): void {
  if (experiment.state === "STOPPED" && !input.early_stop.stopped_early) {
    throw new Error("A STOPPED experiment requires valid early-stop evidence.");
  }
  if (experiment.state === "COMPLETED" && input.early_stop.stopped_early) {
    throw new Error("A COMPLETED experiment cannot claim an early stop.");
  }
  if (!input.early_stop.stopped_early) {
    if (
      input.early_stop.stop_condition_id ||
      input.early_stop.observed_value !== undefined ||
      input.early_stop.evidence_ref
    ) {
      throw new Error("A result that did not stop early cannot claim early-stop evidence.");
    }
    return;
  }

  const condition = experiment.stop_conditions.find(
    (candidate) => candidate.stop_condition_id === input.early_stop.stop_condition_id,
  );
  if (!condition) {
    throw new Error("Invalid early stop: the stop condition was not pre-registered.");
  }
  const transitionConditionId = experiment.state_history.at(-1)?.evidence.stop_condition_id;
  if (transitionConditionId !== condition.stop_condition_id) {
    throw new Error("Early-stop result does not match the STOPPED transition evidence.");
  }
  if (
    input.early_stop.observed_value === undefined ||
    !input.early_stop.evidence_ref ||
    !compare(condition.operator, input.early_stop.observed_value, condition.threshold)
  ) {
    throw new Error("Invalid early stop: the pre-registered threshold was not satisfied.");
  }
  if (condition.type === "TRACKING_FAILURE" && input.tracking_status !== "FAIL") {
    throw new Error("A tracking-failure stop requires a failed tracking status.");
  }
  if (condition.type === "GUARDRAIL_HARM") {
    const guardrail = input.guardrail_metrics.find(
      (metric) => metric.metric_key === condition.metric_key,
    );
    if (
      !guardrail ||
      guardrail.status !== "FAILED" ||
      guardrail.observed_value !== input.early_stop.observed_value
    ) {
      throw new Error("A guardrail-harm stop must match the failed guardrail result.");
    }
  }
  if (
    condition.type === "MAX_EXPOSURE" &&
    input.early_stop.observed_value !== input.sample.exposed
  ) {
    throw new Error("A maximum-exposure stop must match the exposed sample.");
  }
}

function validateMetricOutcomes(
  experiment: DeepReadonly<ExperimentRecord>,
  input: ExperimentResultInput,
): void {
  if (
    input.primary_metric.metric_key !== experiment.primary_metric.metric_key ||
    input.primary_metric.definition_version !== experiment.primary_metric.definition_version
  ) {
    throw new Error("Result primary metric does not match the pre-registration.");
  }
  if (input.primary_metric.status === "OBSERVED") {
    if (input.primary_metric.treatment_value === undefined) {
      throw new Error("An observed primary metric requires a treatment or observed value.");
    }
    if (experiment.design.comparison !== "NO_CONTROL") {
      if (
        input.primary_metric.control_value === undefined ||
        input.primary_metric.absolute_effect === undefined
      ) {
        throw new Error("A comparative result requires control, treatment, and effect values.");
      }
      const calculatedEffect =
        input.primary_metric.treatment_value - input.primary_metric.control_value;
      if (Math.abs(calculatedEffect - input.primary_metric.absolute_effect) > 1e-9) {
        throw new Error("Primary metric effect contradicts its control and treatment values.");
      }
    }
    if (
      (experiment.design.method === "RANDOMIZED_CONTROLLED" ||
        experiment.design.method === "QUASI_EXPERIMENTAL") &&
      !input.primary_metric.confidence_interval
    ) {
      throw new Error("Randomized and quasi-experimental results require uncertainty intervals.");
    }
  }

  const expectedGuardrails = new Map(
    experiment.guardrail_metrics.map((metric) => [metric.metric_key, metric.definition_version]),
  );
  const receivedKeys = input.guardrail_metrics.map((metric) => metric.metric_key);
  if (new Set(receivedKeys).size !== receivedKeys.length) {
    throw new Error("Result guardrail metrics must be unique.");
  }
  if (
    receivedKeys.some((metricKey) => !expectedGuardrails.has(metricKey)) ||
    [...expectedGuardrails.keys()].some((metricKey) => !receivedKeys.includes(metricKey))
  ) {
    throw new Error("Result must report every pre-registered guardrail exactly once.");
  }
  for (const metric of input.guardrail_metrics) {
    const expectedVersion = expectedGuardrails.get(metric.metric_key);
    if (expectedVersion !== metric.definition_version) {
      throw new Error(`Guardrail ${metric.metric_key} uses the wrong definition version.`);
    }
    const definition = experiment.guardrail_metrics.find(
      (candidate) => candidate.metric_key === metric.metric_key,
    );
    if (!definition) continue;
    if (metric.status === "MISSING" && metric.observed_value !== undefined) {
      throw new Error(`Missing guardrail ${metric.metric_key} cannot carry an observed value.`);
    }
    if (metric.observed_value !== undefined) {
      const harmObserved = compare(
        definition.harm_operator,
        metric.observed_value,
        definition.harm_threshold,
      );
      if (harmObserved !== (metric.status === "FAILED")) {
        throw new Error(`Guardrail ${metric.metric_key} status contradicts its harm threshold.`);
      }
    } else if (metric.status === "PASSED" || metric.status === "FAILED") {
      throw new Error(`Guardrail ${metric.metric_key} requires an observed value.`);
    }
  }

  const observedVersionsMatch = sameCanonicalValue(
    input.observed_metric_definition_versions,
    experiment.context_pins.metric_definition_versions,
  );
  if (observedVersionsMatch !== (input.metric_definition_comparability === "MATCHED")) {
    throw new Error("Metric comparability must truthfully describe observed definition versions.");
  }
  const compatibilityId = input.metric_definition_compatibility_assessment_id;
  const compatibilityRationale = input.metric_definition_compatibility_rationale;
  if (input.metric_definition_comparability === "MATCHED") {
    if (compatibilityId || compatibilityRationale) {
      throw new Error("Matched metric definitions cannot claim a drift assessment.");
    }
  } else if (
    !compatibilityId ||
    !compatibilityRationale ||
    !input.measurement_snapshot.quality_assessment_ids.includes(compatibilityId)
  ) {
    throw new Error(
      "Changed metric definitions require a pinned compatibility assessment and rationale.",
    );
  }
  if (
    experiment.context_pins.metric_definition_versions[input.commercial_effect.metric_key] !==
    input.commercial_effect.definition_version
  ) {
    throw new Error("Commercial effect must use a pinned metric definition version.");
  }
}

function validateSample(
  experiment: DeepReadonly<ExperimentRecord>,
  input: ExperimentResultInput,
): void {
  if (input.sample.analyzed > input.sample.exposed) {
    throw new Error("Analyzed sample cannot exceed exposed sample.");
  }
  if (input.sample.exposed > experiment.design.exposure.maximum_exposure) {
    throw new Error("Exposed sample exceeds the pre-registered maximum exposure.");
  }
  if (
    input.primary_metric.status === "OBSERVED" &&
    input.primary_metric.sample_size !== input.sample.analyzed
  ) {
    throw new Error("Primary metric sample size must match the analyzed sample.");
  }
  if (
    experiment.design.assignment.method !== "NONE" &&
    input.sample.exposed > input.sample.assigned
  ) {
    throw new Error("Exposed sample cannot exceed assigned sample.");
  }
}

export function validateExperimentResultInput(
  experiment: DeepReadonly<ExperimentRecord>,
  input: ExperimentResultInput,
): ExperimentResultInput {
  if (!Object.isFrozen(experiment)) {
    throw new Error("Experiment must be an immutable ledger record.");
  }
  if (!verifyExperimentRecord(experiment)) {
    throw new Error("Experiment record integrity verification failed.");
  }
  if (experiment.state !== "STOPPED" && experiment.state !== "COMPLETED") {
    throw new Error("Results may be submitted only after an experiment stops or completes.");
  }

  const resultInput = experimentResultInputSchema.parse(input);
  if (resultInput.experiment_id !== experiment.experiment_id) {
    throw new Error("Result belongs to the wrong experiment.");
  }
  if (
    resultInput.tenant_id !== experiment.tenant_id ||
    resultInput.business_id !== experiment.business_id
  ) {
    throw new Error("Result crosses the experiment tenant or business scope.");
  }
  assertContextPinsMatch(experiment.context_pins, resultInput.context_pins);
  if (
    resultInput.measurement_snapshot.snapshot_id !== experiment.measurement_snapshot.snapshot_id ||
    resultInput.measurement_snapshot.content_hash !==
      experiment.context_pins.measurement_snapshot_hash ||
    !sameCanonicalValue(
      resultInput.measurement_snapshot.metric_definition_versions,
      resultInput.context_pins.metric_definition_versions,
    ) ||
    !sameCanonicalValue(
      [...resultInput.measurement_snapshot.quality_assessment_ids].sort(),
      [...resultInput.context_pins.quality_assessment_ids].sort(),
    )
  ) {
    throw new Error("Result measurement snapshot does not match its context pins.");
  }
  if (resultInput.simulated !== (resultInput.evidence_source === "SIMULATION")) {
    throw new Error("Simulation status must match the evidence source.");
  }
  const finalTransitionAt = experiment.state_history.at(-1)?.occurred_at ?? experiment.created_at;
  if (Date.parse(resultInput.submitted_at) < Date.parse(finalTransitionAt)) {
    throw new Error("Result submission cannot precede the final lifecycle transition.");
  }

  validateEarlyStop(experiment, resultInput);
  validateMetricOutcomes(experiment, resultInput);
  validateSample(experiment, resultInput);
  return resultInput;
}

export function submitExperimentResult(
  experiment: DeepReadonly<ExperimentRecord>,
  input: ExperimentResultInput,
  existingResults: readonly DeepReadonly<ExperimentResult>[] = [],
): DeepReadonly<ExperimentResult> {
  const resultInput = validateExperimentResultInput(experiment, input);
  if (
    existingResults.some(
      (existing) =>
        existing.experiment_id === experiment.experiment_id ||
        existing.result_id === resultInput.result_id ||
        existing.submission_key === resultInput.submission_key,
    )
  ) {
    throw new Error("Duplicate result submission is not allowed in v0.");
  }

  const result: ExperimentResult = {
    ...resultInput,
    result_hash: sha256Canonical(resultInput),
  };
  return deepFreeze(result);
}
