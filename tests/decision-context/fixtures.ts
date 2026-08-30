import {
  type EvidenceRecord,
  type DecisionEvidenceInput,
  type LoadedMeasurementSnapshot,
  type MeasurementQualityAssessmentRow,
  type MeasurementSnapshotRecord,
  type MeasurementSnapshotRow,
  type ProductDecisionContext,
  type RequestedUse,
} from "../../lib/decision-context/v0/contract";
import type { DecisionEvidencePorts } from "../../lib/decision-context/v0/builder";
import { sha256Canonical, sha256PostgresJsonb } from "../../lib/decision-context/v0/canonical";
import { calculateMeasurementSnapshotHash } from "../../lib/decision-context/v0/integrity";

export const tenantId = "10000000-0000-4000-8000-000000000001";
export const businessId = "10000000-0000-4000-8000-000000000002";
export const otherBusinessId = "10000000-0000-4000-8000-000000000003";
export const otherTenantId = "20000000-0000-4000-8000-000000000001";
export const actorId = "10000000-0000-4000-8000-000000000004";
export const snapshotId = "10000000-0000-4000-8000-000000000010";
export const qualityId = "10000000-0000-4000-8000-000000000011";
export const metricDefinitionId = "10000000-0000-4000-8000-000000000012";
export const revenueRecordId = "10000000-0000-4000-8000-000000000013";
export const watermarkId = "10000000-0000-4000-8000-000000000014";
export const coverageId = "10000000-0000-4000-8000-000000000015";
export const factId = "10000000-0000-4000-8000-000000000016";
export const attributionClaimId = "10000000-0000-4000-8000-000000000017";
export const priorId = "MC-PRIOR-REVENUE";

const hash = (character: string) => character.repeat(64);

const useValues: readonly RequestedUse[] = [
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
];

export function makeProductContext(
  overrides: Partial<ProductDecisionContext> & {
    readonly facts?: readonly EvidenceRecord[];
    readonly priors?: readonly EvidenceRecord[];
    readonly productConflicts?: readonly EvidenceRecord[];
  } = {},
): ProductDecisionContext {
  const facts = overrides.facts ?? [
    {
      record_id: factId,
      key: "revenue",
      value: "5000",
      authority: "VERIFIED_FIRST_PARTY",
      importance: "CRITICAL",
    },
  ];
  const priors = overrides.priors ?? [
    {
      record_id: "MC-PRIOR-RETENTION",
      kind: "PROFESSIONAL_PRIOR",
      key: "retention_pattern",
      value: "Retention depends on repeat value.",
    },
  ];
  const productContextHash = overrides.product_context_hash ?? sha256Canonical({ facts, priors });
  const productMemoryHash =
    overrides.product_memory_snapshot_hash ?? sha256Canonical({ facts, memory: "snapshot" });
  return {
    tenant_id: overrides.tenant_id ?? tenantId,
    business_id: overrides.business_id ?? businessId,
    product_context_hash: productContextHash,
    product_memory_snapshot_hash: productMemoryHash,
    included_record_ids: overrides.included_record_ids ?? [factId, "DIR-1", "UNKNOWN-1"],
    omitted_record_ids: overrides.omitted_record_ids ?? ["OPTIONAL-2", "OPTIONAL-1"],
    omission_reasons: overrides.omission_reasons ?? {
      "OPTIONAL-1": "LOWER_PRIORITY_ENVELOPE_BUDGET",
      "OPTIONAL-2": "QUERY_MISMATCH",
    },
    partitions: {
      facts,
      hypotheses: [{ record_id: "HYP-1", key: "channel_fit", value: "search" }],
      unknowns: [
        {
          record_id: "UNKNOWN-1",
          key: "retention_baseline",
          blocking: true,
          importance: "HIGH",
        },
      ],
      directives: [
        {
          record_id: "DIR-1",
          key: "no_actions",
          value: "Do not execute actions.",
          blocking: true,
        },
      ],
      conflicts: overrides.productConflicts ?? [],
      professional: priors,
    },
    professional_release_id: overrides.professional_release_id ?? "MC-RELEASE-1",
    professional_release_hash: overrides.professional_release_hash ?? hash("9"),
    professional_evidence_hash: overrides.professional_evidence_hash ?? hash("6"),
    professional_qualifications: overrides.professional_qualifications ?? [],
    professional_conflicts: overrides.professional_conflicts ?? [
      {
        relationship_id: "MC-REL-CONTRADICTION-1",
        kind: "PROFESSIONAL_CONTRADICTION",
        related_record_id: "MC-PRIOR-OPPOSING",
      },
    ],
    professional_unresolved_relationships: overrides.professional_unresolved_relationships ?? [],
    route_plan_hash: overrides.route_plan_hash ?? hash("8"),
    consequential_actions_enabled: false,
  };
}

interface MeasurementOptions {
  readonly tenant?: string;
  readonly business?: string;
  readonly snapshot?: string;
  readonly revision?: number;
  readonly replacesSnapshotId?: string | null;
  readonly issues?: readonly Readonly<Record<string, unknown>>[];
  readonly useEligibility?: Readonly<Record<string, unknown>>;
  readonly sourceHealth?: string;
  readonly coverageStatus?: string;
  readonly missingCosts?: readonly string[];
  readonly metricValue?: string;
  readonly eventHash?: string;
  readonly attributionClaim?: boolean;
  readonly attributionOutcomeRecordId?: string;
  readonly predecessor?: LoadedMeasurementSnapshot["predecessors"][number];
}

function qualityAssessment(options: MeasurementOptions): MeasurementQualityAssessmentRow {
  return {
    id: qualityId,
    tenant_id: options.tenant ?? tenantId,
    business_id: options.business ?? businessId,
    window_from: "2026-08-01T00:00:00+00:00",
    window_to: "2026-08-30T00:00:00+00:00",
    policy_version: "measurement.m1.quality.v1",
    status: options.issues?.length ? "FAIL" : "PASS",
    comparability: options.issues?.length ? "NOT_COMPARABLE" : "COMPARABLE",
    use_eligibility:
      options.useEligibility ?? Object.fromEntries(useValues.map((use) => [use, "ELIGIBLE"])),
    issues: [...(options.issues ?? [])],
    input_hash: hash("7"),
    evaluated_at: "2026-08-30T10:00:00+00:00",
    created_by: actorId,
    created_at: "2026-08-30T10:00:00+00:00",
  };
}

function snapshotRecords(
  snapshot: MeasurementSnapshotRow,
  quality: MeasurementQualityAssessmentRow,
): readonly MeasurementSnapshotRecord[] {
  const base = {
    tenant_id: snapshot.tenant_id,
    business_id: snapshot.business_id,
    snapshot_id: snapshot.id,
    created_at: "2026-08-30T10:01:00+00:00",
  };
  const rows: MeasurementSnapshotRecord[] = [];
  let idCounter = 100;
  const add = (
    record_kind: MeasurementSnapshotRecord["record_kind"],
    references: readonly Readonly<{ id: string; hash: string; version?: number }>[],
  ) => {
    references.forEach((reference, index) => {
      idCounter += 1;
      rows.push({
        ...base,
        id: `10000000-0000-4000-8000-${String(idCounter).padStart(12, "0")}`,
        record_kind,
        record_id: reference.id,
        record_version: reference.version ?? null,
        record_hash: reference.hash,
        record_order: index + 1,
      });
    });
  };
  add("BEHAVIORAL_EVENT", snapshot.behavioral_events);
  add("FINANCIAL_ENTRY", snapshot.financial_entries);
  add("EVENT_DEFINITION", snapshot.event_definition_refs);
  add("METRIC_DEFINITION", snapshot.definition_refs);
  add("IDENTITY_DEFINITION", snapshot.identity_definition_refs);
  add("IDENTITY_LINK", snapshot.identity_refs);
  add("ATTRIBUTION_CLAIM", snapshot.attribution_refs);
  add("SOURCE_WATERMARK", snapshot.watermark_refs);
  add("FINANCIAL_COVERAGE", snapshot.coverage_refs);
  rows.push({
    ...base,
    id: "10000000-0000-4000-8000-000000000199",
    record_kind: "QUALITY_ASSESSMENT",
    record_id: quality.id,
    record_version: null,
    record_hash: sha256PostgresJsonb(quality),
    record_order: 1,
  });
  return rows;
}

export function makeMeasurement(options: MeasurementOptions = {}): LoadedMeasurementSnapshot {
  const quality = qualityAssessment(options);
  const snapshotWithoutHash: MeasurementSnapshotRow = {
    id: options.snapshot ?? snapshotId,
    tenant_id: options.tenant ?? tenantId,
    business_id: options.business ?? businessId,
    window_from: quality.window_from,
    window_to: quality.window_to,
    revision: options.revision ?? 1,
    effective_at: "2026-08-30T10:01:00+00:00",
    replaces_snapshot_id: options.replacesSnapshotId ?? null,
    behavioral_events: [],
    financial_entries: [{ id: revenueRecordId, hash: options.eventHash ?? hash("1") }],
    definition_refs: [{ id: metricDefinitionId, version: 1, hash: hash("2") }],
    identity_refs: [],
    attribution_refs: options.attributionClaim ? [{ id: attributionClaimId, hash: hash("5") }] : [],
    event_definition_refs: [],
    identity_definition_refs: [],
    watermark_refs: [{ id: watermarkId, hash: hash("3") }],
    coverage_refs: [{ id: coverageId, hash: hash("4") }],
    quality_assessment_id: quality.id,
    comparability: quality.comparability,
    content_hash_algorithm: "SHA-256",
    content_hash: hash("0"),
    created_by: actorId,
    created_at: "2026-08-30T10:01:00+00:00",
  };
  const snapshot = {
    ...snapshotWithoutHash,
    content_hash: calculateMeasurementSnapshotHash(snapshotWithoutHash, quality),
  };
  const records = snapshotRecords(snapshot, quality);
  return {
    snapshot,
    quality_assessment: quality,
    snapshot_records: records,
    database_record_hashes: records.map((record) => ({
      record_kind: record.record_kind,
      record_id: record.record_id,
      record_hash: record.record_hash,
      amount_minor:
        record.record_kind === "FINANCIAL_ENTRY" ? (options.metricValue ?? "5000") : null,
    })),
    predecessors: options.predecessor ? [options.predecessor] : [],
    definition_versions: [
      {
        record_kind: "METRIC_DEFINITION",
        id: metricDefinitionId,
        version: 1,
        hash: hash("2"),
        key: "revenue",
        kind: "REVENUE",
        status: "APPROVED",
        effective_from: "2026-08-01T00:00:00+00:00",
        effective_until: null,
        event_names: [],
        financial_entry_kinds: ["REVENUE"],
        included_cost_categories: [],
        reporting_currency: "EUR",
        cohort_window: null,
      },
    ],
    source_watermarks: [
      {
        id: watermarkId,
        source_provider: "MANUAL",
        source_identity: "fixture",
        occurred_through: "2026-08-30T00:00:00+00:00",
        received_through: "2026-08-30T00:00:00+00:00",
        captured_at: "2026-08-30T10:00:00+00:00",
        source_status: options.sourceHealth === "BROKEN" ? "PARTIAL" : "COMPLETE",
        source_health: options.sourceHealth ?? "HEALTHY",
        known_gaps: [],
        created_at: "2026-08-30T10:00:00+00:00",
      },
    ],
    financial_coverage: [
      {
        id: coverageId,
        metric_definition_id: metricDefinitionId,
        metric_definition_version: 1,
        reporting_currency: "EUR",
        status: options.coverageStatus ?? "COMPLETE",
        included_cost_categories: ["AD_SPEND"],
        missing_cost_categories: [...(options.missingCosts ?? [])],
        component_statuses: { AD_SPEND: options.coverageStatus ?? "COMPLETE" },
        evaluated_at: "2026-08-30T10:00:00+00:00",
        created_at: "2026-08-30T10:00:00+00:00",
      },
    ],
    metrics: [
      {
        metric_definition_id: metricDefinitionId,
        metric_key: "revenue",
        kind: "REVENUE",
        definition_version: 1,
        definition_hash: hash("2"),
        value_status: "OBSERVED_AGGREGATE",
        observed_value: { amount_minor: options.metricValue ?? "5000", currency: "EUR" },
        observation_record_ids: [revenueRecordId],
        observations: [
          {
            record_id: revenueRecordId,
            record_type: "FINANCIAL_ENTRY",
            occurred_at: "2026-08-15T00:00:00+00:00",
            entry_kind: "REVENUE",
            amount_minor: options.metricValue ?? "5000",
            currency: "EUR",
            cost_category: null,
            source_provider: "MANUAL",
            source_identity: "fixture",
          },
        ],
      },
    ],
    attribution_claims: options.attributionClaim
      ? [
          {
            id: attributionClaimId,
            outcome_record_id: options.attributionOutcomeRecordId ?? revenueRecordId,
            status: "ACTIVE",
            outcome_in_snapshot:
              (options.attributionOutcomeRecordId ?? revenueRecordId) === revenueRecordId,
          },
        ]
      : [],
    observed_outcome_record_ids: [revenueRecordId],
    omitted_records: [
      { record_id: "MEASUREMENT-OPTIONAL-2", reason: "MEASUREMENT_METRIC_NOT_REQUESTED" },
      { record_id: "MEASUREMENT-OPTIONAL-1", reason: "MEASUREMENT_OBSERVATION_COMPACTED" },
    ],
  };
}

export function makePorts(
  options: {
    readonly product?: ProductDecisionContext;
    readonly measurement?: LoadedMeasurementSnapshot | null;
    readonly allowed?: boolean;
    readonly calls?: string[];
  } = {},
): DecisionEvidencePorts {
  const calls = options.calls;
  return {
    resolveAuthenticatedActor: () => {
      calls?.push("authenticate");
      return { id: actorId, authenticated: true };
    },
    verifyBusinessAccess: () => {
      calls?.push("access");
      return {
        allowed: options.allowed ?? true,
        tenantId: options.allowed === false ? null : tenantId,
      };
    },
    loadProductDecisionContext: () => {
      calls?.push("product");
      return options.product ?? makeProductContext();
    },
    loadExactMeasurementSnapshot: () => {
      calls?.push("measurement");
      return options.measurement === undefined ? makeMeasurement() : options.measurement;
    },
    clock: () => "2026-08-30T12:00:00.000Z",
  };
}

export const baseInput: DecisionEvidenceInput = {
  businessId,
  task: "Describe decision evidence",
  query: "Compare revenue and retention evidence",
  requestedUses: ["REVENUE_ANALYSIS", "RETENTION_ANALYSIS"],
  measurementSnapshotId: snapshotId,
};
