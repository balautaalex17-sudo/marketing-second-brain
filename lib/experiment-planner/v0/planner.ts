import { sha256Canonical } from "../../decision-context/v0/canonical";
import type { EvidenceRecord } from "../../decision-context/v0/contract";
import {
  deepFreeze,
  experimentDefinitionSchema,
  isDeepFrozen,
  type DeepReadonly,
  type ExperimentDefinition,
} from "../../experiment-ledger/v0";
import { growthDiagnosisSchemaVersion, verifyGrowthDiagnosis } from "../../growth-diagnostician/v0";
import {
  verifyDecisionEvidenceBundleForDiagnosis,
  type DecisionEvidenceGrowthDiagnosis,
} from "../../growth-diagnostician/v0/integration";

import {
  EXPERIMENT_PLANNER_POLICY_VERSION,
  EXPERIMENT_PLANNER_SCHEMA_VERSION,
  candidateSupportFieldValues,
  experimentPlanSchema,
  experimentPlannerInputSchema,
  type BlockedReason,
  type BlockedExperimentPlan,
  type CandidateDecision,
  type CandidateSupportField,
  type ExperimentPlan,
  type ExperimentPlannerInput,
  type GovernedExperimentBlueprint,
  type KnowledgeProvenance,
  type PlannerBlockedReasonCode,
  type ReadyExperimentPlan,
} from "./contracts";

type EvidencePartition = KnowledgeProvenance["partition"];

interface IndexedEvidence {
  readonly partition: EvidencePartition;
  readonly record: EvidenceRecord;
}

interface CandidateEvaluation {
  readonly candidate: GovernedExperimentBlueprint;
  readonly reasons: readonly BlockedReason[];
  readonly score: number | null;
  readonly selectionTuple: readonly [number, number, number, number] | null;
  readonly definition: ExperimentDefinition | null;
  readonly provenance: KnowledgeProvenance[];
}

const hashPattern = /^[a-f0-9]{64}$/u;

function recordId(record: EvidenceRecord): string {
  return String(record.record_id ?? record.id ?? "").trim();
}

function stableUnique(values: readonly string[]): string[] {
  return [...new Set(values.filter(Boolean))].sort((left, right) => left.localeCompare(right));
}

function normalizeCandidate(candidate: GovernedExperimentBlueprint): GovernedExperimentBlueprint {
  const supportByRecord = new Map<string, Set<CandidateSupportField>>();
  for (const support of candidate.knowledge_support) {
    const supported = supportByRecord.get(support.record_id) ?? new Set<CandidateSupportField>();
    for (const field of support.supports) supported.add(field);
    supportByRecord.set(support.record_id, supported);
  }

  return {
    ...candidate,
    hypothesis: {
      ...candidate.hypothesis,
      rationale_evidence_refs: stableUnique(candidate.hypothesis.rationale_evidence_refs),
    },
    knowledge_support: [...supportByRecord.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([record_id, supported]) => ({
        record_id,
        supports: candidateSupportFieldValues.filter((field) => supported.has(field)),
      })),
    design: {
      ...candidate.design,
      intervention: {
        ...candidate.design.intervention,
        changed_variables: stableUnique(candidate.design.intervention.changed_variables),
      },
      variants: [...candidate.design.variants].sort((left, right) =>
        left.variant_id.localeCompare(right.variant_id),
      ),
      assignment: {
        ...candidate.design.assignment,
        stratification_keys: stableUnique(candidate.design.assignment.stratification_keys),
      },
      exposure: {
        ...candidate.design.exposure,
        eligibility_conditions: stableUnique(candidate.design.exposure.eligibility_conditions),
        exclusion_conditions: stableUnique(candidate.design.exposure.exclusion_conditions),
      },
    },
    guardrail_metrics: [...candidate.guardrail_metrics].sort((left, right) =>
      left.metric_key.localeCompare(right.metric_key),
    ),
    stop_conditions: [...candidate.stop_conditions].sort((left, right) =>
      left.stop_condition_id.localeCompare(right.stop_condition_id),
    ),
    analysis_plan: {
      ...candidate.analysis_plan,
      exclusion_rules: stableUnique(candidate.analysis_plan.exclusion_rules),
    },
    failure_criteria: [...candidate.failure_criteria]
      .sort((left, right) => left.criterion_id.localeCompare(right.criterion_id))
      .map((criterion) => ({
        ...criterion,
        stop_condition_ids: stableUnique(criterion.stop_condition_ids),
      })),
    rollback_criteria: [...candidate.rollback_criteria]
      .sort((left, right) => left.criterion_id.localeCompare(right.criterion_id))
      .map((criterion) => ({
        ...criterion,
        trigger_stop_condition_ids: stableUnique(criterion.trigger_stop_condition_ids),
      })),
    required_approvals: stableUnique(candidate.required_approvals),
  };
}

function evidenceIndex(input: ExperimentPlannerInput): Map<string, IndexedEvidence> {
  const bundle = input.decision_context;
  const included = new Set(bundle.provenance.included_record_ids);
  const index = new Map<string, IndexedEvidence>();
  const add = (partition: EvidencePartition, records: readonly EvidenceRecord[]) => {
    for (const record of records) {
      const id = recordId(record);
      if (!id || !included.has(id) || index.has(id)) continue;
      index.set(id, { partition, record });
    }
  };

  add("PRODUCT_FACT", bundle.product.verified_facts);
  add("PRODUCT_HYPOTHESIS", bundle.product.hypotheses);
  add("PRODUCT_DIRECTIVE", bundle.product.directives);
  add("PROFESSIONAL_PRIOR", bundle.professional.priors);
  add("PROFESSIONAL_QUALIFICATION", bundle.professional.qualifications);
  return index;
}

function stringIds(value: unknown, key = "", found = new Set<string>()): Set<string> {
  if (Array.isArray(value)) {
    if (key === "record_ids" || key.endsWith("_ids")) {
      for (const item of value) if (typeof item === "string" && item.trim()) found.add(item.trim());
    }
    for (const item of value) stringIds(item, key, found);
    return found;
  }
  if (value === null || typeof value !== "object") return found;
  for (const [nestedKey, nestedValue] of Object.entries(value as Record<string, unknown>)) {
    if (
      typeof nestedValue === "string" &&
      (nestedKey === "record_id" || nestedKey.endsWith("_record_id")) &&
      nestedValue.trim()
    ) {
      found.add(nestedValue.trim());
    }
    stringIds(nestedValue, nestedKey, found);
  }
  return found;
}

function contradictedRecordIds(input: ExperimentPlannerInput): Set<string> {
  const values: unknown[] = [
    ...input.decision_context.product.conflicts,
    ...input.decision_context.professional.contradictions,
  ];
  const found = new Set<string>();
  for (const value of values) stringIds(value, "", found);
  return found;
}

function timestampFromRecord(record: EvidenceRecord, keys: readonly string[]): number | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value !== "string") continue;
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function knowledgeIsStale(
  evidence: IndexedEvidence,
  plannedAt: number,
  maximumAgeHours: number,
): boolean {
  const expiry = timestampFromRecord(evidence.record, [
    "expires_at",
    "effective_until",
    "review_due_at",
    "review_by",
  ]);
  if (expiry !== null && expiry <= plannedAt) return true;

  if (!evidence.partition.startsWith("PROFESSIONAL_")) return false;
  const freshness = timestampFromRecord(evidence.record, [
    "reviewed_at",
    "verified_at",
    "retrieved_at",
    "updated_at",
    "created_at",
  ]);
  return (
    freshness === null ||
    freshness > plannedAt ||
    plannedAt - freshness > maximumAgeHours * 3_600_000
  );
}

function blockedReason(
  code: PlannerBlockedReasonCode,
  detail: string,
  candidateId: string | null = null,
  recordIds: readonly string[] = [],
): BlockedReason {
  return {
    code,
    candidate_id: candidateId,
    record_ids: stableUnique(recordIds),
    detail,
  };
}

function uniqueReasons(reasons: readonly BlockedReason[]): BlockedReason[] {
  const byKey = new Map<string, BlockedReason>();
  for (const reason of reasons) {
    const normalized = { ...reason, record_ids: stableUnique(reason.record_ids) };
    const key = `${normalized.code}|${normalized.candidate_id ?? ""}|${normalized.record_ids.join(",")}|${normalized.detail}`;
    byKey.set(key, normalized);
  }
  return [...byKey.values()].sort((left, right) => {
    const byCode = left.code.localeCompare(right.code);
    if (byCode !== 0) return byCode;
    return (left.candidate_id ?? "").localeCompare(right.candidate_id ?? "");
  });
}

function hashOrNull(value: unknown): string | null {
  return typeof value === "string" && hashPattern.test(value) ? value : null;
}

function globalReasons(input: ExperimentPlannerInput): BlockedReason[] {
  const bundle = input.decision_context;
  const diagnosis = input.diagnosis;
  const reasons: BlockedReason[] = [];

  if (!verifyDecisionEvidenceBundleForDiagnosis(bundle)) {
    reasons.push(
      blockedReason(
        "DECISION_CONTEXT_INTEGRITY_FAILED",
        "The Decision Context bundle hash or fixed read-only capabilities did not verify.",
      ),
    );
  }
  if (
    !verifyGrowthDiagnosis(diagnosis.diagnosis) ||
    diagnosis.diagnostic_projection_hash !== diagnosis.diagnosis.bundle_hash ||
    diagnosis.advisory_only !== true ||
    diagnosis.read_only !== true ||
    diagnosis.actions_enabled !== false
  ) {
    reasons.push(
      blockedReason(
        "DIAGNOSIS_INTEGRITY_FAILED",
        "The diagnosis hash, projection hash, or fixed advisory capabilities did not verify.",
      ),
    );
  }

  const pins = diagnosis.evidence_pins;
  if (
    diagnosis.evidence_pins.tenant_id !== bundle.tenant_id ||
    diagnosis.evidence_pins.business_id !== bundle.business_id ||
    pins.decision_evidence_bundle_hash !== bundle.provenance.bundle_hash ||
    pins.product_context_hash !== bundle.product.product_context_hash ||
    pins.product_memory_snapshot_hash !== bundle.product.product_memory_snapshot_hash ||
    pins.measurement_snapshot_id !== bundle.measurement.snapshot_id ||
    pins.measurement_snapshot_hash !== bundle.measurement.snapshot_hash ||
    pins.professional_release_hash !== bundle.professional.release_hash ||
    pins.professional_evidence_hash !== bundle.professional.evidence_hash ||
    pins.professional_route_plan_hash !== bundle.professional.route_plan_hash ||
    pins.professional_release_id !== bundle.professional.release_id ||
    sha256Canonical(pins.measurement_window) !== sha256Canonical(bundle.measurement.window) ||
    sha256Canonical(pins.definition_versions) !==
      sha256Canonical(bundle.measurement.definition_versions) ||
    sha256Canonical(pins.quality_assessments) !==
      sha256Canonical(bundle.measurement.quality_assessments) ||
    sha256Canonical(pins.allowed_uses) !== sha256Canonical(bundle.measurement.allowed_uses) ||
    sha256Canonical(pins.blocked_uses) !== sha256Canonical(bundle.measurement.blocked_uses) ||
    sha256Canonical(pins.blocking_reasons) !==
      sha256Canonical(bundle.measurement.blocking_reasons) ||
    sha256Canonical(pins.included_record_ids) !==
      sha256Canonical(bundle.provenance.included_record_ids) ||
    sha256Canonical(pins.omission_audit) !== sha256Canonical(bundle.provenance.omission_audit)
  ) {
    reasons.push(
      blockedReason(
        "SCOPE_OR_PIN_MISMATCH",
        "Diagnosis scope or evidence pins do not exactly match the Decision Context bundle.",
      ),
    );
  }

  if (diagnosis.diagnosis.status !== "DIAGNOSIS_AVAILABLE") {
    reasons.push(
      blockedReason(
        "DIAGNOSIS_BLOCKED",
        `Diagnosis status ${diagnosis.diagnosis.status} does not support an experiment draft.`,
        null,
        diagnosis.diagnosis.supporting_evidence_ids,
      ),
    );
  }
  const authoritativeConflictIds = bundle.product.conflicts
    .filter((conflict) =>
      ["BUSINESS_EVIDENCE_CONFLICT", "PRODUCT_MEASUREMENT_CONFLICT"].includes(conflict.type),
    )
    .flatMap((conflict) => conflict.record_ids);
  if (authoritativeConflictIds.length > 0) {
    reasons.push(
      blockedReason(
        "EVIDENCE_CONTRADICTION",
        "Authoritative Product or Product-versus-Measurement evidence remains contradictory.",
        null,
        authoritativeConflictIds,
      ),
    );
  }
  if (
    bundle.measurement.snapshot_id === null ||
    bundle.measurement.snapshot_hash === null ||
    bundle.measurement.window === null
  ) {
    reasons.push(
      blockedReason(
        "NEEDS_MEASUREMENT",
        "An exact immutable Measurement snapshot is required before experiment planning.",
      ),
    );
  }
  if (
    !bundle.measurement.allowed_uses.includes("EXPERIMENT_ANALYSIS") ||
    bundle.measurement.blocked_uses.includes("EXPERIMENT_ANALYSIS")
  ) {
    const records = bundle.measurement.blocking_reasons
      .filter((reason) => reason.use === "EXPERIMENT_ANALYSIS")
      .map((reason) => `${reason.source}:${reason.code}`);
    reasons.push(
      blockedReason(
        "EXPERIMENT_USE_BLOCKED",
        "Measurement quality does not allow experiment analysis for this snapshot.",
        null,
        records,
      ),
    );
  }
  if (bundle.measurement.quality_assessments.length === 0) {
    reasons.push(
      blockedReason(
        "QUALITY_ASSESSMENT_MISSING",
        "The selected Measurement snapshot must pin at least one quality assessment.",
      ),
    );
  }
  if (bundle.professional.route_plan_hash === null) {
    reasons.push(
      blockedReason(
        "PROFESSIONAL_ROUTE_UNPINNED",
        "The Professional route plan must be pinned before governed knowledge can shape a draft.",
      ),
    );
  }

  const plannedAt = Date.parse(input.planned_at);
  const constructedAt = Date.parse(bundle.provenance.constructed_at);
  if (
    !Number.isFinite(constructedAt) ||
    constructedAt > plannedAt ||
    plannedAt - constructedAt > input.freshness_policy.maximum_context_age_hours * 3_600_000
  ) {
    reasons.push(
      blockedReason(
        "CONTEXT_STALE",
        "Decision Context is future-dated, invalid, or older than the declared freshness policy.",
      ),
    );
  }
  const measurementEffectiveAt = bundle.measurement.window
    ? Date.parse(bundle.measurement.window.effective_at)
    : Number.NaN;
  if (Number.isFinite(measurementEffectiveAt) && measurementEffectiveAt > plannedAt) {
    reasons.push(
      blockedReason(
        "SCHEDULE_INVALID",
        "The selected Measurement snapshot becomes effective after the planning timestamp.",
      ),
    );
  }

  return uniqueReasons(reasons);
}

function metricVersions(input: ExperimentPlannerInput): Readonly<Record<string, number>> | null {
  const versions: Record<string, number> = {};
  for (const definition of input.decision_context.measurement.definition_versions) {
    if (versions[definition.key] !== undefined && versions[definition.key] !== definition.version) {
      return null;
    }
    versions[definition.key] = definition.version;
  }
  return Object.keys(versions).length > 0 ? versions : null;
}

function deterministicUuid(value: unknown): string {
  const hash = sha256Canonical(value);
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-5${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

function buildDefinition(
  input: ExperimentPlannerInput,
  candidate: GovernedExperimentBlueprint,
  versions: Readonly<Record<string, number>>,
): ExperimentDefinition | null {
  const bundle = input.decision_context;
  const diagnosis = input.diagnosis;
  if (
    bundle.measurement.snapshot_id === null ||
    bundle.measurement.snapshot_hash === null ||
    bundle.professional.route_plan_hash === null
  ) {
    return null;
  }
  const qualityIds = stableUnique(bundle.measurement.quality_assessments.map((item) => item.id));
  if (qualityIds.length === 0) return null;

  const experimentId = deterministicUuid({
    planner_version: EXPERIMENT_PLANNER_SCHEMA_VERSION,
    candidate,
    decision_evidence_bundle_hash: bundle.provenance.bundle_hash,
    diagnosis_hash: diagnosis.diagnosis.diagnosis_hash,
    planned_at: input.planned_at,
  });
  const definition = {
    schema_version: "experiment-ledger.v0.1" as const,
    experiment_id: experimentId,
    tenant_id: bundle.tenant_id,
    business_id: bundle.business_id,
    created_at: input.planned_at,
    privacy_classification: "TENANT_PRIVATE" as const,
    diagnosis_reference: {
      diagnosis_id: diagnosis.diagnosis.diagnosis_id,
      diagnosis_hash: diagnosis.diagnosis.diagnosis_hash,
      contract_version: growthDiagnosisSchemaVersion,
      reconciliation_status: "RECONCILED" as const,
      tenant_id: bundle.tenant_id,
      business_id: bundle.business_id,
    },
    context_pins: {
      product_context_hash: bundle.product.product_context_hash,
      product_memory_snapshot_hash: bundle.product.product_memory_snapshot_hash,
      professional_release_hash: bundle.professional.release_hash,
      route_plan_hash: bundle.professional.route_plan_hash,
      measurement_snapshot_hash: bundle.measurement.snapshot_hash,
      diagnosis_hash: diagnosis.diagnosis.diagnosis_hash,
      metric_definition_versions: versions,
      quality_assessment_ids: qualityIds,
    },
    hypothesis: candidate.hypothesis,
    design: candidate.design,
    budget: candidate.budget,
    primary_metric: candidate.primary_metric,
    guardrail_metrics: candidate.guardrail_metrics,
    stop_conditions: candidate.stop_conditions,
    analysis_plan: candidate.analysis_plan,
    measurement_snapshot: {
      snapshot_id: bundle.measurement.snapshot_id,
      content_hash: bundle.measurement.snapshot_hash,
      metric_definition_versions: versions,
      quality_assessment_ids: qualityIds,
    },
  };
  const parsed = experimentDefinitionSchema.safeParse(definition);
  return parsed.success ? parsed.data : null;
}

function candidateScore(candidate: GovernedExperimentBlueprint): number {
  const information = { HIGH: 30, MEDIUM: 20, LOW: 10 }[candidate.expected_information_gain];
  const reversibility = { HIGH: 25, MEDIUM: 15, LOW: 5 }[candidate.reversibility];
  const risk = { LOW: 25, MEDIUM: 15, HIGH: 5 }[candidate.risk_level];
  const effort = { LOW: 20, MEDIUM: 12, HIGH: 4 }[candidate.estimated_effort];
  return information + reversibility + risk + effort;
}

function evaluateCandidate(
  input: ExperimentPlannerInput,
  rawCandidate: GovernedExperimentBlueprint,
  global: readonly BlockedReason[],
  index: ReadonlyMap<string, IndexedEvidence>,
  contradicted: ReadonlySet<string>,
  versions: Readonly<Record<string, number>> | null,
): CandidateEvaluation {
  const candidate = normalizeCandidate(rawCandidate);
  const reasons: BlockedReason[] = global.map((reason) => ({
    ...reason,
    candidate_id: candidate.candidate_id,
  }));
  const diagnosis = input.diagnosis.diagnosis;

  if (candidate.recommended_experiment_type !== diagnosis.recommended_experiment_type) {
    reasons.push(
      blockedReason(
        "DIAGNOSIS_TYPE_MISMATCH",
        `Candidate type ${candidate.recommended_experiment_type} does not match diagnosis type ${diagnosis.recommended_experiment_type}.`,
        candidate.candidate_id,
      ),
    );
  }

  const supportFields = new Set(candidate.knowledge_support.flatMap((item) => item.supports));
  const missingSupportFields = candidateSupportFieldValues.filter(
    (field) => !supportFields.has(field),
  );
  const supportIds = new Set(candidate.knowledge_support.map((item) => item.record_id));
  const unresolvedIds = [...supportIds].filter((id) => !index.has(id));
  const allowedRationaleIds = new Set([...supportIds, diagnosis.diagnosis_id]);
  const unsupportedRationaleIds = candidate.hypothesis.rationale_evidence_refs.filter(
    (id) => !allowedRationaleIds.has(id),
  );
  if (
    missingSupportFields.length > 0 ||
    unresolvedIds.length > 0 ||
    unsupportedRationaleIds.length > 0 ||
    !candidate.hypothesis.rationale_evidence_refs.includes(diagnosis.diagnosis_id)
  ) {
    reasons.push(
      blockedReason(
        "UNSUPPORTED_CANDIDATE",
        `Candidate support is incomplete or unresolved${
          missingSupportFields.length > 0 ? ` for ${missingSupportFields.join(", ")}` : ""
        }.`,
        candidate.candidate_id,
        [...unresolvedIds, ...unsupportedRationaleIds],
      ),
    );
  }

  const staleIds = [...supportIds].filter((id) => {
    const evidence = index.get(id);
    return (
      evidence !== undefined &&
      knowledgeIsStale(
        evidence,
        Date.parse(input.planned_at),
        input.freshness_policy.maximum_knowledge_age_hours,
      )
    );
  });
  if (staleIds.length > 0) {
    reasons.push(
      blockedReason(
        "KNOWLEDGE_STALE",
        "One or more selected knowledge records are expired or older than the freshness policy.",
        candidate.candidate_id,
        staleIds,
      ),
    );
  }

  const conflictingIds = [...supportIds].filter((id) => contradicted.has(id));
  if (conflictingIds.length > 0) {
    reasons.push(
      blockedReason(
        "EVIDENCE_CONTRADICTION",
        "Selected knowledge participates in an unresolved contradiction.",
        candidate.candidate_id,
        conflictingIds,
      ),
    );
  }

  const plannedAt = Date.parse(input.planned_at);
  if (Date.parse(candidate.design.exposure.planned_start_at) < plannedAt) {
    reasons.push(
      blockedReason(
        "SCHEDULE_INVALID",
        "Candidate exposure begins before the deterministic planning timestamp.",
        candidate.candidate_id,
      ),
    );
  }

  const usedMetrics = [candidate.primary_metric, ...candidate.guardrail_metrics];
  const unpinnedMetrics =
    versions === null
      ? usedMetrics.map((metric) => metric.metric_key)
      : usedMetrics
          .filter((metric) => versions[metric.metric_key] !== metric.definition_version)
          .map((metric) => metric.metric_key);
  if (unpinnedMetrics.length > 0) {
    reasons.push(
      blockedReason(
        "METRIC_DEFINITION_UNPINNED",
        "Primary and guardrail metrics must exactly match pinned Measurement definitions.",
        candidate.candidate_id,
        unpinnedMetrics,
      ),
    );
  }

  let definition: ExperimentDefinition | null = null;
  if (reasons.length === 0 && versions !== null) {
    definition = buildDefinition(input, candidate, versions);
    if (definition === null) {
      reasons.push(
        blockedReason(
          "LEDGER_COMPATIBILITY_FAILED",
          "The candidate could not be parsed by the exact Experiment Ledger definition schema.",
          candidate.candidate_id,
        ),
      );
    }
  }

  const provenance: KnowledgeProvenance[] = candidate.knowledge_support.flatMap((support) => {
    const evidence = index.get(support.record_id);
    return evidence
      ? [
          {
            record_id: support.record_id,
            partition: evidence.partition,
            record_hash: sha256Canonical(evidence.record),
            supports: [...support.supports],
          },
        ]
      : [];
  });

  const normalizedReasons = uniqueReasons(reasons);
  if (normalizedReasons.length > 0 || definition === null) {
    return {
      candidate,
      reasons: normalizedReasons,
      score: null,
      selectionTuple: null,
      definition: null,
      provenance,
    };
  }

  const score = candidateScore(candidate);
  const runtimeHours = Math.round(
    (Date.parse(candidate.design.exposure.planned_end_at) -
      Date.parse(candidate.design.exposure.planned_start_at)) /
      3_600_000,
  );
  return {
    candidate,
    reasons: [],
    score,
    selectionTuple: [
      score,
      -candidate.budget.total_cap_minor,
      -candidate.design.exposure.maximum_exposure,
      -runtimeHours,
    ],
    definition,
    provenance,
  };
}

function compareSelection(
  left: readonly [number, number, number, number],
  right: readonly [number, number, number, number],
): number {
  for (let index = 0; index < left.length; index += 1) {
    const difference = left[index] - right[index];
    if (difference !== 0) return difference;
  }
  return 0;
}

function candidateDecisions(evaluations: readonly CandidateEvaluation[]): CandidateDecision[] {
  return evaluations.map((evaluation) => ({
    candidate_id: evaluation.candidate.candidate_id,
    status: evaluation.reasons.length === 0 ? "ELIGIBLE" : "INELIGIBLE",
    score: evaluation.score,
    blocked_reason_codes: stableUnique(
      evaluation.reasons.map((reason) => reason.code),
    ) as PlannerBlockedReasonCode[],
  }));
}

function provenanceHashes(input: ExperimentPlannerInput, knowledgeSetHash: string | null) {
  const bundle = input.decision_context;
  return {
    decision_evidence_bundle_hash: hashOrNull(bundle.provenance.bundle_hash),
    diagnosis_hash: hashOrNull(input.diagnosis.diagnosis.diagnosis_hash),
    product_context_hash: hashOrNull(bundle.product.product_context_hash),
    product_memory_snapshot_hash: hashOrNull(bundle.product.product_memory_snapshot_hash),
    measurement_snapshot_hash: hashOrNull(bundle.measurement.snapshot_hash),
    professional_release_hash: hashOrNull(bundle.professional.release_hash),
    professional_evidence_hash: hashOrNull(bundle.professional.evidence_hash),
    professional_route_plan_hash: hashOrNull(bundle.professional.route_plan_hash),
    knowledge_set_hash: knowledgeSetHash,
  };
}

type ExperimentPlanBody =
  Omit<ReadyExperimentPlan, "plan_hash"> | Omit<BlockedExperimentPlan, "plan_hash">;

function finalizePlan(body: ExperimentPlanBody): DeepReadonly<ExperimentPlan> {
  const parsed = experimentPlanSchema.parse({
    ...body,
    plan_hash: sha256Canonical(body),
  });
  return deepFreeze(parsed);
}

export function createExperimentPlan(rawInput: unknown): DeepReadonly<ExperimentPlan> {
  const parsed = experimentPlannerInputSchema.parse(rawInput);
  const input: ExperimentPlannerInput = {
    ...parsed,
    candidates: parsed.candidates
      .map(normalizeCandidate)
      .sort((left, right) => left.candidate_id.localeCompare(right.candidate_id)),
  };
  const identityHash = sha256Canonical({
    schema_version: EXPERIMENT_PLANNER_SCHEMA_VERSION,
    policy_version: EXPERIMENT_PLANNER_POLICY_VERSION,
    decision_evidence_bundle_hash: input.decision_context.provenance.bundle_hash,
    diagnosis_hash: input.diagnosis.diagnosis.diagnosis_hash,
    planned_at: input.planned_at,
    freshness_policy: input.freshness_policy,
    candidates: input.candidates,
  });
  const planId = `epv0_${identityHash.slice(0, 24)}`;
  const global = globalReasons(input);
  const index = evidenceIndex(input);
  const contradicted = contradictedRecordIds(input);
  const versions = metricVersions(input);
  const evaluations = input.candidates.map((candidate) =>
    evaluateCandidate(input, candidate, global, index, contradicted, versions),
  );
  const eligible = evaluations
    .filter(
      (
        evaluation,
      ): evaluation is CandidateEvaluation & {
        selectionTuple: readonly [number, number, number, number];
        definition: ExperimentDefinition;
      } => evaluation.selectionTuple !== null && evaluation.definition !== null,
    )
    .sort((left, right) => {
      const selection = compareSelection(right.selectionTuple, left.selectionTuple);
      return selection !== 0
        ? selection
        : left.candidate.candidate_id.localeCompare(right.candidate.candidate_id);
    });

  const common = {
    schema_version: EXPERIMENT_PLANNER_SCHEMA_VERSION,
    policy_version: EXPERIMENT_PLANNER_POLICY_VERSION,
    plan_id: planId,
    tenant_id: input.decision_context.tenant_id,
    business_id: input.decision_context.business_id,
    created_at: input.planned_at,
    candidates_considered: candidateDecisions(evaluations),
    advisory_only: true as const,
    action_authorized: false as const,
    spend_authorized: false as const,
    publish_authorized: false as const,
    campaign_changes_authorized: false as const,
    lesson_promotion_authorized: false as const,
  };

  if (eligible.length > 0) {
    const top = eligible[0];
    const tied = eligible.filter(
      (evaluation) => compareSelection(evaluation.selectionTuple, top.selectionTuple) === 0,
    );
    if (tied.length === 1) {
      const knowledgeSetHash = sha256Canonical(top.provenance);
      return finalizePlan({
        ...common,
        status: "DRAFT_READY_FOR_REVIEW",
        selected_candidate_id: top.candidate.candidate_id,
        hypothesis: top.candidate.hypothesis,
        primary_metric: top.candidate.primary_metric,
        guardrails: top.candidate.guardrail_metrics,
        variants: top.candidate.design.variants,
        audience: top.candidate.design.exposure.population,
        minimum_runtime_hours: top.candidate.minimum_runtime_hours,
        minimum_sample_size: top.candidate.analysis_plan.minimum_sample_size,
        failure_criteria: top.candidate.failure_criteria,
        rollback_criteria: top.candidate.rollback_criteria,
        knowledge_provenance: top.provenance,
        provenance_hashes: provenanceHashes(input, knowledgeSetHash),
        blocked_reasons: [],
        required_approvals: top.candidate.required_approvals,
        ledger_draft: top.definition,
      });
    }
  }

  const reasons = evaluations.flatMap((evaluation) => evaluation.reasons);
  if (eligible.length === 0) {
    reasons.push(
      blockedReason(
        "NO_ELIGIBLE_CANDIDATE",
        input.candidates.length === 0
          ? "No governed experiment candidate was supplied."
          : "Every supplied candidate failed at least one planning gate.",
      ),
    );
  } else {
    const best = eligible[0];
    const tiedIds = eligible
      .filter(
        (evaluation) => compareSelection(evaluation.selectionTuple, best.selectionTuple) === 0,
      )
      .map((evaluation) => evaluation.candidate.candidate_id);
    reasons.push(
      blockedReason(
        "AMBIGUOUS_CANDIDATES",
        "Two or more candidates have the same complete safety-and-efficiency selection tuple.",
        null,
        tiedIds,
      ),
    );
  }

  return finalizePlan({
    ...common,
    status: "BLOCKED",
    selected_candidate_id: null,
    hypothesis: null,
    primary_metric: null,
    guardrails: [],
    variants: [],
    audience: null,
    minimum_runtime_hours: null,
    minimum_sample_size: null,
    failure_criteria: [],
    rollback_criteria: [],
    knowledge_provenance: [],
    provenance_hashes: provenanceHashes(input, null),
    blocked_reasons: uniqueReasons(reasons),
    required_approvals: [],
    ledger_draft: null,
  });
}

export function verifyExperimentPlan(input: unknown): boolean {
  const parsed = experimentPlanSchema.safeParse(input);
  if (!parsed.success || !isDeepFrozen(input)) return false;
  const { plan_hash: suppliedHash, ...body } = parsed.data;
  if (suppliedHash !== sha256Canonical(body)) return false;
  return (
    parsed.data.status === "BLOCKED" ||
    experimentDefinitionSchema.safeParse(parsed.data.ledger_draft).success
  );
}

export type { DecisionEvidenceGrowthDiagnosis };
