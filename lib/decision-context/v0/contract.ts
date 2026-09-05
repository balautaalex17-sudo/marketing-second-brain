import { z } from "zod";

import { sha256Canonical } from "./canonical";

export const DECISION_EVIDENCE_BUNDLE_VERSION = "decision-evidence-bundle.v0.1" as const;
export const DECISION_EVIDENCE_QUALITY_POLICY_VERSION = "decision-evidence-quality.v0.1" as const;

export const requestedUseValues = [
  "ACTIVATION_ANALYSIS",
  "ATTRIBUTION_REPORTING",
  "CONTRIBUTION_MARGIN_ANALYSIS",
  "EXPERIMENT_ANALYSIS",
  "FUNNEL_ANALYSIS",
  "GROWTH_DIAGNOSIS",
  "LTV_ANALYSIS",
  "PERIOD_COMPARISON",
  "RETENTION_ANALYSIS",
  "REVENUE_ANALYSIS",
  "UNIT_ECONOMICS",
] as const;

export const conflictTypeValues = [
  "BUSINESS_EVIDENCE_CONFLICT",
  "MEASUREMENT_SOURCE_CONFLICT",
  "DEFINITION_CONFLICT",
  "PRODUCT_MEASUREMENT_CONFLICT",
  "PROFESSIONAL_PRIOR_CONFLICT",
] as const;

export const snapshotRecordKindValues = [
  "BEHAVIORAL_EVENT",
  "FINANCIAL_ENTRY",
  "EVENT_DEFINITION",
  "METRIC_DEFINITION",
  "IDENTITY_DEFINITION",
  "IDENTITY_LINK",
  "ATTRIBUTION_CLAIM",
  "SOURCE_WATERMARK",
  "FINANCIAL_COVERAGE",
  "QUALITY_ASSESSMENT",
] as const;

export const decisionEvidenceInputSchema = z
  .object({
    businessId: z.string().uuid(),
    task: z.string().trim().min(1).max(500),
    query: z.string().trim().min(1).max(4000),
    requestedUses: z.array(z.enum(requestedUseValues)).min(1).max(requestedUseValues.length),
    measurementSnapshotId: z.string().uuid().nullable().optional(),
    structuredSignals: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

const hashSchema = z.string().regex(/^[a-f0-9]{64}$/u);
const referenceSchema = z
  .object({
    id: z.string().uuid(),
    hash: hashSchema,
    version: z.number().int().positive().optional(),
  })
  .strict();

export const measurementSnapshotRowSchema = z
  .object({
    id: z.string().uuid(),
    tenant_id: z.string().uuid(),
    business_id: z.string().uuid(),
    window_from: z.string().datetime({ offset: true }),
    window_to: z.string().datetime({ offset: true }),
    revision: z.number().int().positive(),
    effective_at: z.string().datetime({ offset: true }),
    replaces_snapshot_id: z.string().uuid().nullable(),
    behavioral_events: z.array(referenceSchema),
    financial_entries: z.array(referenceSchema),
    definition_refs: z.array(referenceSchema),
    identity_refs: z.array(referenceSchema),
    attribution_refs: z.array(referenceSchema),
    event_definition_refs: z.array(referenceSchema),
    identity_definition_refs: z.array(referenceSchema),
    watermark_refs: z.array(referenceSchema),
    coverage_refs: z.array(referenceSchema),
    quality_assessment_id: z.string().uuid(),
    comparability: z.enum(["COMPARABLE", "PARTIAL", "NOT_COMPARABLE"]),
    content_hash_algorithm: z.literal("SHA-256"),
    content_hash: hashSchema,
    created_by: z.string().uuid(),
    created_at: z.string().datetime({ offset: true }),
  })
  .strict();

export const measurementSnapshotRecordSchema = z
  .object({
    id: z.string().uuid(),
    tenant_id: z.string().uuid(),
    business_id: z.string().uuid(),
    snapshot_id: z.string().uuid(),
    record_kind: z.enum(snapshotRecordKindValues),
    record_id: z.string().uuid(),
    record_version: z.number().int().positive().nullable(),
    record_hash: hashSchema,
    record_order: z.number().int().positive(),
    created_at: z.string().datetime({ offset: true }),
  })
  .strict();

export const measurementQualityAssessmentRowSchema = z
  .object({
    id: z.string().uuid(),
    tenant_id: z.string().uuid(),
    business_id: z.string().uuid(),
    window_from: z.string().datetime({ offset: true }),
    window_to: z.string().datetime({ offset: true }),
    policy_version: z.string().trim().min(1),
    status: z.enum(["PASS", "PARTIAL", "FAIL"]),
    comparability: z.enum(["COMPARABLE", "PARTIAL", "NOT_COMPARABLE"]),
    use_eligibility: z.record(z.string(), z.unknown()),
    issues: z.array(z.record(z.string(), z.unknown())),
    input_hash: hashSchema,
    evaluated_at: z.string().datetime({ offset: true }),
    created_by: z.string().uuid(),
    created_at: z.string().datetime({ offset: true }),
  })
  .strict();

export const measurementVerifiedRecordHashSchema = z
  .object({
    record_kind: z.enum(snapshotRecordKindValues),
    record_id: z.string().uuid(),
    record_hash: hashSchema,
    amount_minor: z
      .string()
      .regex(/^[1-9][0-9]{0,37}$/u)
      .nullable(),
  })
  .strict()
  .superRefine((record, context) => {
    if (record.record_kind === "FINANCIAL_ENTRY" && record.amount_minor === null) {
      context.addIssue({
        code: "custom",
        path: ["amount_minor"],
        message: "FINANCIAL_ENTRY exact-hash rows require PostgreSQL amount_minor text.",
      });
    }
    if (record.record_kind !== "FINANCIAL_ENTRY" && record.amount_minor !== null) {
      context.addIssue({
        code: "custom",
        path: ["amount_minor"],
        message: "Only FINANCIAL_ENTRY exact-hash rows may contain amount_minor.",
      });
    }
  });

export type DecisionEvidenceInput = z.infer<typeof decisionEvidenceInputSchema>;
export type RequestedUse = (typeof requestedUseValues)[number];
export type ConflictType = (typeof conflictTypeValues)[number];
export type SnapshotRecordKind = (typeof snapshotRecordKindValues)[number];
export type MeasurementSnapshotRow = z.infer<typeof measurementSnapshotRowSchema>;
export type MeasurementSnapshotRecord = z.infer<typeof measurementSnapshotRecordSchema>;
export type MeasurementQualityAssessmentRow = z.infer<typeof measurementQualityAssessmentRowSchema>;
export type MeasurementVerifiedRecordHash = z.infer<typeof measurementVerifiedRecordHashSchema>;

export type EvidenceRecord = Readonly<Record<string, unknown>>;

export interface ProductDecisionContext {
  readonly tenant_id: string;
  readonly business_id: string;
  readonly product_context_hash: string;
  readonly product_memory_snapshot_hash: string;
  readonly included_record_ids: readonly string[];
  readonly omitted_record_ids: readonly string[];
  readonly omission_reasons: Readonly<Record<string, string>>;
  readonly partitions: Readonly<{
    facts?: readonly EvidenceRecord[];
    hypotheses?: readonly EvidenceRecord[];
    unknowns?: readonly EvidenceRecord[];
    directives?: readonly EvidenceRecord[];
    conflicts?: readonly EvidenceRecord[];
    professional?: readonly EvidenceRecord[];
    [partition: string]: readonly EvidenceRecord[] | undefined;
  }>;
  readonly professional_release_id: string | null;
  readonly professional_release_hash: string;
  /** Exact frozen Professional evidence/contract hash from the approved release row. */
  readonly professional_evidence_hash: string;
  readonly professional_qualifications: readonly EvidenceRecord[];
  readonly professional_conflicts: readonly EvidenceRecord[];
  readonly professional_unresolved_relationships?: readonly EvidenceRecord[];
  readonly route_plan_hash: string | null;
  readonly consequential_actions_enabled: false;
}

export interface MeasurementDefinitionVersion {
  readonly record_kind: "EVENT_DEFINITION" | "METRIC_DEFINITION" | "IDENTITY_DEFINITION";
  readonly id: string;
  readonly version: number;
  readonly hash: string;
  readonly key: string;
  readonly kind?: string;
  readonly status: string;
  readonly effective_from: string;
  readonly effective_until: string | null;
  readonly event_names?: readonly string[];
  readonly financial_entry_kinds?: readonly string[];
  readonly included_cost_categories?: readonly string[];
  readonly reporting_currency?: string | null;
  readonly cohort_window?: EvidenceRecord | null;
}

export interface MeasurementObservation {
  readonly record_id: string;
  readonly record_type: "BEHAVIORAL_EVENT" | "FINANCIAL_ENTRY";
  readonly occurred_at: string;
  readonly event_name?: string;
  readonly entry_kind?: string;
  readonly amount_minor?: string;
  readonly currency?: string;
  readonly cost_category?: string | null;
  readonly duplicate_status?: string;
  readonly lineage_kind?: string;
  readonly lineage_target_id?: string | null;
  readonly source_provider: string;
  readonly source_identity: string;
}

export interface MeasurementMetricEvidence {
  readonly metric_definition_id: string;
  readonly metric_key: string;
  readonly kind: string;
  readonly definition_version: number;
  readonly definition_hash: string;
  readonly value_status: "OBSERVED_AGGREGATE" | "OBSERVATIONS_ONLY" | "NOT_MATERIALIZED_IN_M1";
  readonly observed_value: unknown | null;
  readonly observation_record_ids: readonly string[];
  readonly observations: readonly MeasurementObservation[];
}

export interface MeasurementSourceWatermark {
  readonly id: string;
  readonly source_provider: string;
  readonly source_identity: string;
  readonly occurred_through: string;
  readonly received_through: string;
  readonly captured_at: string;
  readonly source_status: string;
  readonly source_health: string;
  readonly known_gaps: readonly unknown[];
  readonly created_at: string;
}

export interface MeasurementFinancialCoverage {
  readonly id: string;
  readonly metric_definition_id: string | null;
  readonly metric_definition_version: number | null;
  readonly reporting_currency: string;
  readonly status: string;
  readonly included_cost_categories: readonly string[];
  readonly missing_cost_categories: readonly string[];
  readonly component_statuses: Readonly<Record<string, unknown>>;
  readonly evaluated_at: string;
  readonly created_at: string;
}

export interface MeasurementAttributionClaim {
  readonly id: string;
  readonly outcome_record_id: string;
  readonly status: string;
  readonly outcome_in_snapshot: boolean;
}

export interface LoadedMeasurementSnapshot {
  readonly snapshot: MeasurementSnapshotRow;
  readonly quality_assessment: MeasurementQualityAssessmentRow;
  readonly snapshot_records: readonly MeasurementSnapshotRecord[];
  readonly database_record_hashes: readonly MeasurementVerifiedRecordHash[];
  readonly predecessors: readonly Readonly<{
    snapshot: MeasurementSnapshotRow;
    quality_assessment: MeasurementQualityAssessmentRow;
    snapshot_records: readonly MeasurementSnapshotRecord[];
    database_record_hashes: readonly MeasurementVerifiedRecordHash[];
  }>[];
  readonly definition_versions: readonly MeasurementDefinitionVersion[];
  readonly source_watermarks: readonly MeasurementSourceWatermark[];
  readonly financial_coverage: readonly MeasurementFinancialCoverage[];
  readonly metrics: readonly MeasurementMetricEvidence[];
  readonly attribution_claims: readonly MeasurementAttributionClaim[];
  readonly observed_outcome_record_ids: readonly string[];
  readonly omitted_records: readonly Readonly<{ record_id: string; reason: string }>[];
}

export interface DecisionEvidenceConflict {
  readonly conflict_id: string;
  readonly type: ConflictType;
  readonly record_ids: readonly string[];
  readonly summary: string;
  readonly governing_precedence: "VERIFIED_FIRST_PARTY_BUSINESS_EVIDENCE";
}

export interface BlockingReason {
  readonly use: RequestedUse;
  readonly code: string;
  readonly source: "MEASUREMENT_M1" | "BRIDGE_POLICY";
}

export interface DecisionEvidenceBundle {
  readonly decision_evidence_bundle_version: typeof DECISION_EVIDENCE_BUNDLE_VERSION;
  readonly business_id: string;
  readonly tenant_id: string;
  readonly product: Readonly<{
    product_context_hash: string;
    product_memory_snapshot_hash: string;
    verified_facts: readonly EvidenceRecord[];
    hypotheses: readonly EvidenceRecord[];
    unknowns: readonly EvidenceRecord[];
    directives: readonly EvidenceRecord[];
    conflicts: readonly DecisionEvidenceConflict[];
  }>;
  readonly measurement: Readonly<{
    snapshot_id: string | null;
    snapshot_hash: string | null;
    window: Readonly<{ from: string; to: string; revision: number; effective_at: string }> | null;
    metrics: readonly MeasurementMetricEvidence[];
    definition_versions: readonly MeasurementDefinitionVersion[];
    source_watermarks: readonly MeasurementSourceWatermark[];
    financial_coverage: readonly MeasurementFinancialCoverage[];
    attribution_claims: readonly MeasurementAttributionClaim[];
    quality_assessments: readonly MeasurementQualityAssessmentRow[];
    allowed_uses: readonly RequestedUse[];
    blocked_uses: readonly RequestedUse[];
    blocking_reasons: readonly BlockingReason[];
  }>;
  readonly professional: Readonly<{
    release_id: string | null;
    release_hash: string;
    evidence_hash: string;
    route_plan_hash: string | null;
    priors: readonly EvidenceRecord[];
    qualifications: readonly EvidenceRecord[];
    contradictions: readonly EvidenceRecord[];
  }>;
  readonly provenance: Readonly<{
    included_record_ids: readonly string[];
    omission_audit: readonly Readonly<{ record_id: string; reason: string }>[];
    constructed_at: string;
    authority_revision: Readonly<{
      tenant_id: string;
      business_id: string;
      product_revision: string;
      professional_revision: string;
      observed_at: string;
    }> | null;
    bundle_hash: string;
  }>;
  readonly precedence_policy: "VERIFIED_FIRST_PARTY_THEN_HYPOTHESIS_THEN_PROFESSIONAL_PRIOR";
  readonly token_policy: "MANDATORY_BLOCKERS_FIRST_OPTIONAL_OMITTED_FIRST";
  readonly read_only: true;
  readonly immutable: true;
  readonly diagnosis_added: false;
  readonly actions_enabled: false;
}

export const decisionEvidenceContractDescriptor = {
  version: DECISION_EVIDENCE_BUNDLE_VERSION,
  required_sections: ["product", "measurement", "professional", "provenance"],
  professional_identity: ["release_hash", "evidence_hash", "route_plan_hash"],
  conflict_types: conflictTypeValues,
  requested_uses: requestedUseValues,
  precedence: "VERIFIED_FIRST_PARTY_THEN_HYPOTHESIS_THEN_PROFESSIONAL_PRIOR",
  token_policy: "MANDATORY_BLOCKERS_FIRST_OPTIONAL_OMITTED_FIRST",
  attribution_policy: "CLAIMS_NEVER_REPLACE_OBSERVED_OUTCOMES",
  capabilities: { read_only: true, diagnosis_added: false, actions_enabled: false },
} as const;

export const DECISION_EVIDENCE_CONTRACT_HASH = sha256Canonical(decisionEvidenceContractDescriptor);

export class DecisionEvidenceAuthorityError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "DecisionEvidenceAuthorityError";
    this.code = code;
  }
}
