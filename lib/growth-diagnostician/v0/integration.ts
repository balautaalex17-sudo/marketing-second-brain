import { z } from "zod";

import { deepFreeze, sha256Canonical } from "../../decision-context/v0/canonical";
import {
  DECISION_EVIDENCE_BUNDLE_VERSION,
  requestedUseValues,
  type BlockingReason,
  type DecisionEvidenceBundle,
  type DecisionEvidenceConflict,
  type EvidenceRecord,
  type MeasurementDefinitionVersion,
  type RequestedUse,
} from "../../decision-context/v0/contract";

import {
  businessModelValues,
  evidenceAuthorityValues,
  signalAssessmentValues,
  signalKindValues,
  sourceQualityValues,
  type BusinessModel,
  type DecisionEvidenceBundleV0,
  type GrowthDiagnosisV0,
} from "./contracts";
import { diagnoseGrowthWithTrace, type DiagnosticRuleTrace } from "./engine";

export const GROWTH_DIAGNOSIS_DECISION_EVIDENCE_ADAPTER_VERSION =
  "growth-diagnostician-decision-evidence-adapter.v0.2" as const;
export const GROWTH_DIAGNOSIS_DECISION_EVIDENCE_SERVICE_VERSION =
  "growth-diagnosis-decision-evidence-service.v0.2" as const;

export const GROWTH_BUSINESS_MODEL_FACT_KEY = "GROWTH_BUSINESS_MODEL" as const;
export const GROWTH_DIAGNOSTIC_SIGNAL_FACT_KEY = "GROWTH_DIAGNOSTIC_SIGNAL" as const;
export const GROWTH_CUSTOMER_RESEARCH_FACT_KEY = "GROWTH_CUSTOMER_RESEARCH" as const;

const hashSchema = z.string().regex(/^[a-f0-9]{64}$/u);
const uuidSchema = z.string().uuid();
const offsetTimestampSchema = z.string().datetime({ offset: true });
const verifiedProductAuthoritySchema = z.enum(["VERIFIED_FIRST_PARTY", "VERIFIED_LOCAL"]);
const allowedProductSignalCausalitySchema = z.enum(["NONE", "CORRELATIONAL"]);

export const growthBusinessModelFactValueSchema = z
  .object({
    schema_version: z.literal("growth-business-model.v0.1"),
    business_model: z.enum(businessModelValues),
  })
  .strict();

export const growthDiagnosticSignalFactValueSchema = z
  .object({
    schema_version: z.literal("growth-diagnostic-signal.v0.1"),
    kind: z.enum(signalKindValues),
    assessment: z.enum(signalAssessmentValues),
    source_quality: z.enum(sourceQualityValues),
    evidence_authority: z.enum(evidenceAuthorityValues),
    causal_strength: allowedProductSignalCausalitySchema,
    observed_value: z.number().finite().optional(),
    unit: z.string().trim().min(1).max(100).optional(),
    sample_size: z
      .object({
        observed: z.number().int().nonnegative(),
        minimum_required: z.number().int().positive(),
      })
      .strict()
      .optional(),
    segment: z.string().trim().min(1).max(300).optional(),
  })
  .strict();

export const growthCustomerResearchFactValueSchema = z
  .object({
    schema_version: z.literal("growth-customer-research.v0.1"),
    status: z.enum(["SUFFICIENT", "LIMITED", "ABSENT", "CONFLICTING"]),
    source_quality: z.enum(sourceQualityValues),
  })
  .strict();

export type GrowthBusinessModelFactValue = z.infer<typeof growthBusinessModelFactValueSchema>;
export type GrowthDiagnosticSignalFactValue = z.infer<typeof growthDiagnosticSignalFactValueSchema>;
export type GrowthCustomerResearchFactValue = z.infer<typeof growthCustomerResearchFactValueSchema>;

export interface DecisionEvidencePins {
  readonly decision_evidence_bundle_version: typeof DECISION_EVIDENCE_BUNDLE_VERSION;
  readonly decision_evidence_bundle_hash: string;
  readonly tenant_id: string;
  readonly business_id: string;
  readonly product_context_hash: string;
  readonly product_memory_snapshot_hash: string;
  readonly business_model_fact_id: string;
  readonly measurement_snapshot_id: string | null;
  readonly measurement_snapshot_hash: string | null;
  readonly measurement_window: DecisionEvidenceBundle["measurement"]["window"];
  readonly definition_versions: DecisionEvidenceBundle["measurement"]["definition_versions"];
  readonly quality_assessments: DecisionEvidenceBundle["measurement"]["quality_assessments"];
  readonly source_watermark_ids: readonly string[];
  readonly financial_coverage_ids: readonly string[];
  readonly attribution_claim_ids: readonly string[];
  readonly allowed_uses: readonly RequestedUse[];
  readonly blocked_uses: readonly RequestedUse[];
  readonly blocking_reasons: readonly BlockingReason[];
  readonly professional_release_id: string | null;
  readonly professional_release_hash: string;
  readonly professional_evidence_hash: string;
  readonly professional_route_plan_hash: string | null;
  readonly included_record_ids: readonly string[];
  readonly omission_audit: DecisionEvidenceBundle["provenance"]["omission_audit"];
}

export interface DecisionEvidenceGrowthDiagnosis {
  readonly service_version: typeof GROWTH_DIAGNOSIS_DECISION_EVIDENCE_SERVICE_VERSION;
  readonly adapter_version: typeof GROWTH_DIAGNOSIS_DECISION_EVIDENCE_ADAPTER_VERSION;
  readonly diagnostic_projection_hash: string;
  readonly business_model: BusinessModel;
  readonly objective: "GROWTH";
  readonly analysis_window: DecisionEvidenceBundleV0["analysis_window"];
  readonly evidence_pins: DecisionEvidencePins;
  readonly diagnosis: GrowthDiagnosisV0;
  readonly rule_trace: readonly DiagnosticRuleTrace[];
  readonly advisory_only: true;
  readonly read_only: true;
  readonly actions_enabled: false;
}

export class GrowthDiagnosisIntegrationError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "GrowthDiagnosisIntegrationError";
    this.code = code;
  }
}

function stableUnique(values: readonly string[]): string[] {
  return [...new Set(values.filter(Boolean))].sort((left, right) => left.localeCompare(right));
}

function recordId(record: EvidenceRecord): string {
  return String(record.record_id ?? record.id ?? "").trim();
}

function assertHash(value: string | null, field: string): void {
  if (value !== null && !hashSchema.safeParse(value).success) {
    throw new GrowthDiagnosisIntegrationError(
      "DECISION_EVIDENCE_PIN_INVALID",
      `${field} must be a SHA-256 hash.`,
    );
  }
}

function canonicalUtcTimestamp(value: string, field: string): string {
  if (!offsetTimestampSchema.safeParse(value).success) {
    throw new GrowthDiagnosisIntegrationError(
      "DECISION_EVIDENCE_TIMESTAMP_INVALID",
      `${field} must be an ISO 8601 timestamp with an explicit offset.`,
    );
  }
  return new Date(value).toISOString();
}

export function verifyDecisionEvidenceBundleForDiagnosis(bundle: DecisionEvidenceBundle): boolean {
  if (
    bundle.decision_evidence_bundle_version !== DECISION_EVIDENCE_BUNDLE_VERSION ||
    bundle.read_only !== true ||
    bundle.immutable !== true ||
    bundle.diagnosis_added !== false ||
    bundle.actions_enabled !== false
  ) {
    return false;
  }
  const { bundle_hash: suppliedHash, ...provenanceWithoutHash } = bundle.provenance;
  return (
    hashSchema.safeParse(suppliedHash).success &&
    suppliedHash === sha256Canonical({ ...bundle, provenance: provenanceWithoutHash })
  );
}

function authoritativeConflicts(
  bundle: DecisionEvidenceBundle,
): readonly DecisionEvidenceConflict[] {
  return bundle.product.conflicts.filter((conflict) =>
    ["BUSINESS_EVIDENCE_CONFLICT", "PRODUCT_MEASUREMENT_CONFLICT"].includes(conflict.type),
  );
}

function assertDecisionEvidenceBundle(bundle: DecisionEvidenceBundle): void {
  if (!verifyDecisionEvidenceBundleForDiagnosis(bundle)) {
    throw new GrowthDiagnosisIntegrationError(
      "DECISION_EVIDENCE_BUNDLE_INTEGRITY_FAILED",
      "Growth diagnosis accepts only an intact, immutable, action-disabled DecisionEvidenceBundle.",
    );
  }
  if (
    !uuidSchema.safeParse(bundle.tenant_id).success ||
    !uuidSchema.safeParse(bundle.business_id).success
  ) {
    throw new GrowthDiagnosisIntegrationError(
      "DECISION_EVIDENCE_SCOPE_INVALID",
      "The Decision Evidence bundle must preserve valid tenant and business UUIDs.",
    );
  }
  for (const [field, hash] of [
    ["product.product_context_hash", bundle.product.product_context_hash],
    ["product.product_memory_snapshot_hash", bundle.product.product_memory_snapshot_hash],
    ["measurement.snapshot_hash", bundle.measurement.snapshot_hash],
    ["professional.release_hash", bundle.professional.release_hash],
    ["professional.evidence_hash", bundle.professional.evidence_hash],
    ["professional.route_plan_hash", bundle.professional.route_plan_hash],
  ] as const) {
    assertHash(hash, field);
  }
  for (const quality of bundle.measurement.quality_assessments) {
    assertHash(quality.input_hash, `quality_assessment.${quality.id}.input_hash`);
  }
  for (const definition of bundle.measurement.definition_versions) {
    assertHash(definition.hash, `definition.${definition.id}.hash`);
  }
  if (
    (bundle.measurement.snapshot_id === null) !== (bundle.measurement.snapshot_hash === null) ||
    (bundle.measurement.snapshot_id === null) !== (bundle.measurement.window === null)
  ) {
    throw new GrowthDiagnosisIntegrationError(
      "DECISION_EVIDENCE_MEASUREMENT_PINS_INCOMPLETE",
      "Measurement snapshot identity, hash, and window must be present or absent together.",
    );
  }
  if (
    bundle.measurement.snapshot_id !== null &&
    bundle.measurement.quality_assessments.length === 0
  ) {
    throw new GrowthDiagnosisIntegrationError(
      "DECISION_EVIDENCE_MEASUREMENT_PINS_INCOMPLETE",
      "A selected Measurement snapshot requires its pinned quality assessment.",
    );
  }

  const allowed = new Set(bundle.measurement.allowed_uses);
  if (bundle.measurement.blocked_uses.some((use) => allowed.has(use))) {
    throw new GrowthDiagnosisIntegrationError(
      "DECISION_EVIDENCE_QUALITY_CONFLICT",
      "A requested use cannot be both allowed and blocked.",
    );
  }
  const growthAllowed = allowed.has("GROWTH_DIAGNOSIS");
  const growthBlocked = bundle.measurement.blocked_uses.includes("GROWTH_DIAGNOSIS");
  if (!growthAllowed && !growthBlocked) {
    throw new GrowthDiagnosisIntegrationError(
      "GROWTH_DIAGNOSIS_USE_NOT_REQUESTED",
      "Build the Decision Evidence bundle with GROWTH_DIAGNOSIS before using this service.",
    );
  }
  if (
    growthBlocked &&
    !bundle.measurement.blocking_reasons.some((reason) => reason.use === "GROWTH_DIAGNOSIS")
  ) {
    throw new GrowthDiagnosisIntegrationError(
      "GROWTH_DIAGNOSIS_BLOCKER_MISSING",
      "A blocked GROWTH_DIAGNOSIS use must preserve at least one exact blocking reason.",
    );
  }
  if (
    bundle.measurement.blocking_reasons.some((reason) => !requestedUseValues.includes(reason.use))
  ) {
    throw new GrowthDiagnosisIntegrationError(
      "DECISION_EVIDENCE_BLOCKER_INVALID",
      "A Measurement blocker names an unknown requested use.",
    );
  }

  const blockingProductRecords = [...bundle.product.unknowns, ...bundle.product.directives].filter(
    (record) => record.blocking === true,
  );
  if (blockingProductRecords.length > 0) {
    throw new GrowthDiagnosisIntegrationError(
      "BLOCKING_PRODUCT_EVIDENCE_PRESENT",
      `Growth diagnosis cannot discard blocking Product evidence: ${stableUnique(
        blockingProductRecords.map(recordId),
      ).join(", ")}.`,
    );
  }

  for (const conflict of authoritativeConflicts(bundle)) {
    if (stableUnique(conflict.record_ids).length < 2) {
      throw new GrowthDiagnosisIntegrationError(
        "AUTHORITATIVE_CONFLICT_EVIDENCE_INVALID",
        `Authoritative conflict ${conflict.conflict_id} requires two distinct underlying record IDs.`,
      );
    }
  }
}

function matchingFacts(bundle: DecisionEvidenceBundle, key: string): readonly EvidenceRecord[] {
  return bundle.product.verified_facts.filter((fact) => String(fact.key ?? "").trim() === key);
}

function parseVerifiedFactEnvelope(fact: EvidenceRecord, key: string, invalidCode: string): string {
  const id = recordId(fact);
  const valid =
    id.length > 0 &&
    fact.state === "FACT" &&
    verifiedProductAuthoritySchema.safeParse(fact.authority).success;
  if (!valid) {
    throw new GrowthDiagnosisIntegrationError(
      invalidCode,
      `${key} must be an identified FACT with verified Product authority.`,
    );
  }
  return id;
}

function businessModelFact(bundle: DecisionEvidenceBundle): Readonly<{
  id: string;
  value: GrowthBusinessModelFactValue;
}> {
  const facts = matchingFacts(bundle, GROWTH_BUSINESS_MODEL_FACT_KEY);
  if (facts.length === 0) {
    throw new GrowthDiagnosisIntegrationError(
      "BUSINESS_MODEL_FACT_MISSING",
      "Growth diagnosis requires one explicit verified GROWTH_BUSINESS_MODEL fact.",
    );
  }
  if (facts.length !== 1) {
    throw new GrowthDiagnosisIntegrationError(
      "BUSINESS_MODEL_FACT_AMBIGUOUS",
      "Growth diagnosis refuses multiple GROWTH_BUSINESS_MODEL facts, even when values appear equal.",
    );
  }
  const id = parseVerifiedFactEnvelope(
    facts[0],
    GROWTH_BUSINESS_MODEL_FACT_KEY,
    "BUSINESS_MODEL_FACT_INVALID",
  );
  const parsed = growthBusinessModelFactValueSchema.safeParse(facts[0].value);
  if (!parsed.success) {
    throw new GrowthDiagnosisIntegrationError(
      "BUSINESS_MODEL_FACT_INVALID",
      "GROWTH_BUSINESS_MODEL does not satisfy growth-business-model.v0.1.",
    );
  }
  return { id, value: parsed.data };
}

function signalFacts(bundle: DecisionEvidenceBundle): readonly Readonly<{
  id: string;
  value: GrowthDiagnosticSignalFactValue;
}>[] {
  return matchingFacts(bundle, GROWTH_DIAGNOSTIC_SIGNAL_FACT_KEY).map((fact) => {
    const id = parseVerifiedFactEnvelope(
      fact,
      GROWTH_DIAGNOSTIC_SIGNAL_FACT_KEY,
      "GROWTH_DIAGNOSTIC_SIGNAL_FACT_INVALID",
    );
    const parsed = growthDiagnosticSignalFactValueSchema.safeParse(fact.value);
    if (!parsed.success) {
      throw new GrowthDiagnosisIntegrationError(
        "GROWTH_DIAGNOSTIC_SIGNAL_FACT_INVALID",
        `Diagnostic signal fact ${id} does not satisfy growth-diagnostic-signal.v0.1.`,
      );
    }
    return { id, value: parsed.data };
  });
}

function customerResearchFact(bundle: DecisionEvidenceBundle): Readonly<{
  id: string;
  value: GrowthCustomerResearchFactValue;
}> | null {
  const facts = matchingFacts(bundle, GROWTH_CUSTOMER_RESEARCH_FACT_KEY);
  if (facts.length > 1) {
    throw new GrowthDiagnosisIntegrationError(
      "CUSTOMER_RESEARCH_FACT_AMBIGUOUS",
      "Growth diagnosis refuses multiple typed customer-research facts.",
    );
  }
  if (facts.length === 0) return null;
  const id = parseVerifiedFactEnvelope(
    facts[0],
    GROWTH_CUSTOMER_RESEARCH_FACT_KEY,
    "CUSTOMER_RESEARCH_FACT_INVALID",
  );
  const parsed = growthCustomerResearchFactValueSchema.safeParse(facts[0].value);
  if (!parsed.success) {
    throw new GrowthDiagnosisIntegrationError(
      "CUSTOMER_RESEARCH_FACT_INVALID",
      "GROWTH_CUSTOMER_RESEARCH does not satisfy growth-customer-research.v0.1.",
    );
  }
  return { id, value: parsed.data };
}

function normalizedIssueCodes(bundle: DecisionEvidenceBundle): readonly string[] {
  return stableUnique([
    ...bundle.measurement.blocking_reasons.map((reason) => reason.code.trim().toUpperCase()),
    ...bundle.measurement.quality_assessments.flatMap((quality) =>
      quality.issues.map((issue) =>
        String(issue.code ?? "")
          .trim()
          .toUpperCase(),
      ),
    ),
  ]).map((code) =>
    ["DEFINITION_CHANGED", "DEFINITION_DRIFT"].includes(code)
      ? "METRIC_DEFINITION_VERSION_CONFLICT"
      : code,
  );
}

function definitionGate(
  definitions: readonly MeasurementDefinitionVersion[],
  kind: "ACTIVATION" | "RETENTION" | "CONTRIBUTION_MARGIN",
  fallbackEvidenceIds: readonly string[],
): DecisionEvidenceBundleV0["definitions"]["activation"] {
  const matching = definitions.filter(
    (definition) =>
      definition.record_kind === "METRIC_DEFINITION" &&
      String(definition.kind ?? definition.key)
        .trim()
        .toUpperCase() === kind,
  );
  const evidenceIds = stableUnique([
    ...matching.map((definition) => definition.id),
    ...fallbackEvidenceIds,
  ]);
  if (matching.length === 0) return { status: "MISSING", evidence_ids: evidenceIds };
  if (matching.length > 1) return { status: "CONFLICTING", evidence_ids: evidenceIds };
  return {
    status: matching[0].status.trim().toUpperCase() === "APPROVED" ? "APPROVED" : "MISSING",
    evidence_ids: evidenceIds,
  };
}

function retentionWindow(
  bundle: DecisionEvidenceBundle,
  retentionDefinition: MeasurementDefinitionVersion | undefined,
  retentionGateStatus: DecisionEvidenceBundleV0["definitions"]["retention"]["status"],
  fallbackEvidenceIds: readonly string[],
): DecisionEvidenceBundleV0["retention_window"] {
  const evidenceIds = stableUnique([
    ...(retentionDefinition ? [retentionDefinition.id] : []),
    ...(bundle.measurement.snapshot_id ? [bundle.measurement.snapshot_id] : []),
    ...fallbackEvidenceIds,
  ]);
  if (retentionGateStatus !== "APPROVED") {
    return {
      status: "NOT_REQUIRED",
      observed_days: 0,
      required_days: 0,
      evidence_ids: evidenceIds,
    };
  }
  const rawRequired = retentionDefinition?.cohort_window?.windowDays;
  const requiredDays =
    typeof rawRequired === "number" && Number.isInteger(rawRequired) && rawRequired > 0
      ? rawRequired
      : 1;
  if (!bundle.measurement.window) {
    return {
      status: "INCOMPLETE",
      observed_days: 0,
      required_days: requiredDays,
      evidence_ids: evidenceIds,
    };
  }
  const endAt = canonicalUtcTimestamp(bundle.measurement.window.to, "measurement.window.to");
  const asOf = canonicalUtcTimestamp(bundle.provenance.constructed_at, "provenance.constructed_at");
  const observedDays = Math.max(
    0,
    Math.floor((Date.parse(asOf) - Date.parse(endAt)) / (24 * 60 * 60 * 1_000)),
  );
  const reportsIncomplete = normalizedIssueCodes(bundle).some(
    (code) =>
      code === "WINDOW_INCOMPLETE" || (code.includes("COHORT") && code.includes("INCOMPLETE")),
  );
  if (reportsIncomplete && observedDays >= requiredDays) {
    throw new GrowthDiagnosisIntegrationError(
      "RETENTION_WINDOW_EVIDENCE_CONFLICT",
      "Measurement reports an immature retention window although elapsed days meet the approved definition.",
    );
  }
  return {
    status: observedDays < requiredDays ? "INCOMPLETE" : "COMPLETE",
    observed_days: observedDays,
    required_days: requiredDays,
    evidence_ids: evidenceIds,
  };
}

function costCoverage(bundle: DecisionEvidenceBundle): "COMPLETE" | "PARTIAL" | "UNAVAILABLE" {
  const coverage = bundle.measurement.financial_coverage;
  if (coverage.length === 0) return "UNAVAILABLE";
  return coverage.every(
    (item) =>
      item.status.trim().toUpperCase() === "COMPLETE" && item.missing_cost_categories.length === 0,
  )
    ? "COMPLETE"
    : "PARTIAL";
}

function growthEligibility(
  bundle: DecisionEvidenceBundle,
): DecisionEvidenceBundleV0["measurement"]["growth_diagnosis_eligibility"] {
  if (bundle.measurement.allowed_uses.includes("GROWTH_DIAGNOSIS")) return "ELIGIBLE";
  return bundle.measurement.blocking_reasons.some(
    (reason) =>
      reason.use === "GROWTH_DIAGNOSIS" &&
      reason.code.trim().toUpperCase() === "MEASUREMENT_USE_REVIEW_REQUIRED",
  )
    ? "REVIEW_REQUIRED"
    : "BLOCKED";
}

function analysisWindow(
  bundle: DecisionEvidenceBundle,
): DecisionEvidenceBundleV0["analysis_window"] {
  const asOf = canonicalUtcTimestamp(bundle.provenance.constructed_at, "provenance.constructed_at");
  if (!bundle.measurement.window) {
    return {
      start_at: new Date(Date.parse(asOf) - 1).toISOString(),
      end_at: asOf,
      as_of: asOf,
    };
  }
  return {
    start_at: canonicalUtcTimestamp(bundle.measurement.window.from, "measurement.window.from"),
    end_at: canonicalUtcTimestamp(bundle.measurement.window.to, "measurement.window.to"),
    as_of: asOf,
  };
}

function pins(bundle: DecisionEvidenceBundle, businessModelFactId: string): DecisionEvidencePins {
  return {
    decision_evidence_bundle_version: bundle.decision_evidence_bundle_version,
    decision_evidence_bundle_hash: bundle.provenance.bundle_hash,
    tenant_id: bundle.tenant_id,
    business_id: bundle.business_id,
    product_context_hash: bundle.product.product_context_hash,
    product_memory_snapshot_hash: bundle.product.product_memory_snapshot_hash,
    business_model_fact_id: businessModelFactId,
    measurement_snapshot_id: bundle.measurement.snapshot_id,
    measurement_snapshot_hash: bundle.measurement.snapshot_hash,
    measurement_window: bundle.measurement.window ? { ...bundle.measurement.window } : null,
    definition_versions: bundle.measurement.definition_versions.map((definition) => ({
      ...definition,
    })),
    quality_assessments: bundle.measurement.quality_assessments.map((quality) => ({
      ...quality,
      use_eligibility: { ...quality.use_eligibility },
      issues: quality.issues.map((issue) => ({ ...issue })),
    })),
    source_watermark_ids: bundle.measurement.source_watermarks.map((watermark) => watermark.id),
    financial_coverage_ids: bundle.measurement.financial_coverage.map((coverage) => coverage.id),
    attribution_claim_ids: bundle.measurement.attribution_claims.map((claim) => claim.id),
    allowed_uses: [...bundle.measurement.allowed_uses],
    blocked_uses: [...bundle.measurement.blocked_uses],
    blocking_reasons: bundle.measurement.blocking_reasons.map((reason) => ({ ...reason })),
    professional_release_id: bundle.professional.release_id,
    professional_release_hash: bundle.professional.release_hash,
    professional_evidence_hash: bundle.professional.evidence_hash,
    professional_route_plan_hash: bundle.professional.route_plan_hash,
    included_record_ids: [...bundle.provenance.included_record_ids],
    omission_audit: bundle.provenance.omission_audit.map((entry) => ({ ...entry })),
  };
}

function project(bundle: DecisionEvidenceBundle): Readonly<{
  projection: DecisionEvidenceBundleV0;
  businessModelFactId: string;
}> {
  const model = businessModelFact(bundle);
  const signals = signalFacts(bundle);
  const research = customerResearchFact(bundle);
  const observedAt = canonicalUtcTimestamp(
    bundle.provenance.constructed_at,
    "provenance.constructed_at",
  );
  const evidence = new Map<string, DecisionEvidenceBundleV0["evidence"][number]>();
  const addEvidence = (
    evidenceId: string,
    authority: (typeof evidenceAuthorityValues)[number],
    sourceQuality: (typeof sourceQualityValues)[number],
    statement: string,
  ) => {
    if (!evidenceId || evidence.has(evidenceId)) return;
    evidence.set(evidenceId, {
      evidence_id: evidenceId,
      authority,
      source_quality: sourceQuality,
      statement,
      observed_at: observedAt,
    });
  };

  addEvidence(model.id, "VERIFIED_BUSINESS_FACT", "HIGH", "Verified business-model fact.");
  for (const signal of signals) {
    addEvidence(
      signal.id,
      signal.value.evidence_authority,
      signal.value.source_quality,
      `${signal.value.kind} is assessed as ${signal.value.assessment}; this is not a causal claim.`,
    );
  }
  if (research) {
    addEvidence(
      research.id,
      "CUSTOMER_RESEARCH",
      research.value.source_quality,
      `Direct customer research is ${research.value.status}.`,
    );
  }

  const pinnedMeasurementEvidenceIds = stableUnique([
    ...(bundle.measurement.snapshot_id ? [bundle.measurement.snapshot_id] : []),
    ...bundle.measurement.quality_assessments.map((quality) => quality.id),
    ...bundle.measurement.source_watermarks.map((watermark) => watermark.id),
  ]);
  const measurementEvidenceIds =
    pinnedMeasurementEvidenceIds.length > 0
      ? pinnedMeasurementEvidenceIds
      : [`decision-context-measurement-gate:${bundle.provenance.bundle_hash}`];
  for (const id of measurementEvidenceIds) {
    addEvidence(id, "VERIFIED_MEASUREMENT", "HIGH", "Pinned Measurement evidence.");
  }
  for (const definition of bundle.measurement.definition_versions) {
    addEvidence(
      definition.id,
      "VERIFIED_MEASUREMENT",
      "HIGH",
      `Pinned ${definition.kind ?? definition.key} definition.`,
    );
  }
  for (const coverage of bundle.measurement.financial_coverage) {
    addEvidence(coverage.id, "VERIFIED_MEASUREMENT", "HIGH", "Pinned financial cost coverage.");
  }

  const conflicts = authoritativeConflicts(bundle);
  for (const conflict of conflicts) {
    for (const id of stableUnique(conflict.record_ids)) {
      addEvidence(
        id,
        "VERIFIED_BUSINESS_FACT",
        "HIGH",
        `Underlying side of conflict ${conflict.conflict_id}.`,
      );
    }
  }

  const activation = definitionGate(
    bundle.measurement.definition_versions,
    "ACTIVATION",
    measurementEvidenceIds,
  );
  const retention = definitionGate(
    bundle.measurement.definition_versions,
    "RETENTION",
    measurementEvidenceIds,
  );
  const contributionMargin = definitionGate(
    bundle.measurement.definition_versions,
    "CONTRIBUTION_MARGIN",
    measurementEvidenceIds,
  );
  const retentionDefinition = bundle.measurement.definition_versions.find(
    (definition) =>
      definition.record_kind === "METRIC_DEFINITION" &&
      String(definition.kind ?? definition.key)
        .trim()
        .toUpperCase() === "RETENTION",
  );
  const retentionMaturity = retentionWindow(
    bundle,
    retentionDefinition,
    retention.status,
    measurementEvidenceIds,
  );
  const economicsEvidenceIds = stableUnique([
    ...bundle.measurement.financial_coverage.map((coverage) => coverage.id),
    ...measurementEvidenceIds,
  ]);
  const customerEvidenceIds = research ? [research.id] : [model.id];
  const codes = normalizedIssueCodes(bundle);
  const eligibility = growthEligibility(bundle);
  const trackingStatus =
    eligibility === "BLOCKED" &&
    codes.some((code) =>
      [
        "TRACKING_BROKEN",
        "IDENTITY_RESOLUTION_CONFLICT",
        "IDENTITY_UNRESOLVED",
        "DUPLICATE_CANONICAL_ID",
        "UNRESOLVED_DUPLICATE",
      ].includes(code),
    )
      ? "BROKEN"
      : eligibility === "ELIGIBLE"
        ? "HEALTHY"
        : "DEGRADED";

  const projection: DecisionEvidenceBundleV0 = {
    schema_version: "decision-evidence-bundle.v0",
    bundle_id: `decision-evidence:${bundle.provenance.bundle_hash}`,
    tenant_id: bundle.tenant_id,
    business_id: bundle.business_id,
    business_model: model.value.business_model,
    objective: "GROWTH",
    analysis_window: analysisWindow(bundle),
    measurement: {
      snapshot_id: bundle.measurement.snapshot_id ?? `missing:${bundle.provenance.bundle_hash}`,
      snapshot_hash: bundle.measurement.snapshot_hash ?? bundle.provenance.bundle_hash,
      tracking_status: trackingStatus,
      growth_diagnosis_eligibility: eligibility,
      issue_codes: [...codes],
      evidence_ids: [...measurementEvidenceIds],
    },
    definitions: { activation, retention, contribution_margin: contributionMargin },
    retention_window: retentionMaturity,
    economics: { cost_coverage: costCoverage(bundle), evidence_ids: economicsEvidenceIds },
    customer_research: {
      status: research?.value.status ?? "ABSENT",
      evidence_ids: [...customerEvidenceIds],
    },
    evidence: [...evidence.values()].sort((left, right) =>
      left.evidence_id.localeCompare(right.evidence_id),
    ),
    signals: signals.map(({ id, value }) => ({
      signal_id: id,
      kind: value.kind,
      assessment: value.assessment,
      ...(value.observed_value === undefined ? {} : { observed_value: value.observed_value }),
      ...(value.unit === undefined ? {} : { unit: value.unit }),
      ...(value.sample_size === undefined ? {} : { sample_size: { ...value.sample_size } }),
      evidence_ids: [id],
      causal_strength: value.causal_strength,
      ...(value.segment === undefined ? {} : { segment: value.segment }),
    })),
    business_evidence_conflicts: conflicts.map((conflict) => ({
      conflict_id: conflict.conflict_id,
      field: conflict.type,
      authority: "AUTHORITATIVE",
      resolution: "UNRESOLVED",
      evidence_ids: stableUnique(conflict.record_ids),
    })),
  };
  return { projection, businessModelFactId: model.id };
}

/**
 * Internal/test-only pure projector. Production callers must use the server-only
 * DecisionEvidenceInput entry point in ./server so a self-hashed object is not
 * mistaken for authenticated authority.
 */
export function projectDecisionEvidenceBundleForGrowthDiagnosis(
  bundle: DecisionEvidenceBundle,
): DecisionEvidenceGrowthDiagnosis {
  assertDecisionEvidenceBundle(bundle);
  const { projection, businessModelFactId } = project(bundle);
  const result = diagnoseGrowthWithTrace(projection);
  return deepFreeze({
    service_version: GROWTH_DIAGNOSIS_DECISION_EVIDENCE_SERVICE_VERSION,
    adapter_version: GROWTH_DIAGNOSIS_DECISION_EVIDENCE_ADAPTER_VERSION,
    diagnostic_projection_hash: result.diagnosis.bundle_hash,
    business_model: projection.business_model,
    objective: "GROWTH",
    analysis_window: projection.analysis_window,
    evidence_pins: pins(bundle, businessModelFactId),
    diagnosis: result.diagnosis,
    rule_trace: result.rule_trace,
    advisory_only: true,
    read_only: true,
    actions_enabled: false,
  });
}
