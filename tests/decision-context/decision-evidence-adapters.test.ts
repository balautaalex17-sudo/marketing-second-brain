import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/require-user", () => ({
  requireUser: vi.fn(async () => ({ id: "10000000-0000-4000-8000-000000000004" })),
}));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));

import { buildCanonicalRoutePlan } from "../../lib/product-brain/professional-routing";
import { createDecisionEvidenceBuilder } from "../../lib/decision-context/v0/builder";
import {
  createProductProfessionalRepository,
  type DecisionContextReadClient,
  type DecisionContextReadQuery,
} from "../../lib/decision-context/v0/product-professional-repository";
import {
  createSupabaseMeasurementExactRecordHashReader,
  type DecisionContextHashRpcClient,
} from "../../lib/decision-context/v0/supabase-hash-reader";
import { createMeasurementSnapshotRepository } from "../../lib/decision-context/v0/measurement-repository";
import {
  createDecisionEvidenceServer,
  type DecisionContextSupabaseClient,
} from "../../lib/decision-context/v0/server";

import {
  actorId,
  baseInput,
  businessId,
  factId,
  makeMeasurement,
  makePorts,
  metricDefinitionId,
  revenueRecordId,
  tenantId,
} from "./fixtures";

type Row = Readonly<Record<string, unknown>>;

class FakeQuery implements DecisionContextReadQuery {
  private readonly equals = new Map<string, unknown>();
  private readonly contained = new Map<string, readonly unknown[]>();
  private readonly orderings: Array<{ column: string; ascending: boolean }> = [];
  private from = 0;
  private to = Number.MAX_SAFE_INTEGER;

  constructor(
    private readonly table: string,
    private readonly database: Readonly<Record<string, readonly Row[]>>,
    private readonly operations: string[],
  ) {}

  select(): this {
    this.operations.push(`select:${this.table}`);
    return this;
  }

  eq(column: string, value: unknown): this {
    this.equals.set(column, value);
    return this;
  }

  in(column: string, values: readonly unknown[]): this {
    this.contained.set(column, values);
    return this;
  }

  order(column: string, options?: Readonly<{ ascending?: boolean }>): this {
    this.orderings.push({ column, ascending: options?.ascending !== false });
    this.operations.push(`order:${this.table}:${column}`);
    return this;
  }

  range(from: number, to: number): this {
    this.from = from;
    this.to = to;
    this.operations.push(`range:${this.table}:${from}-${to}`);
    return this;
  }

  private result(): readonly Row[] {
    const filtered = (this.database[this.table] ?? [])
      .filter((row) => [...this.equals].every(([column, value]) => row[column] === value))
      .filter((row) =>
        [...this.contained].every(([column, values]) => values.includes(row[column])),
      );
    return [...filtered]
      .sort((left, right) => {
        for (const { column, ascending } of this.orderings) {
          const difference = String(left[column] ?? "").localeCompare(String(right[column] ?? ""));
          if (difference !== 0) return ascending ? difference : -difference;
        }
        return 0;
      })
      .slice(this.from, this.to + 1);
  }

  then<TResult1 = { data: unknown; error: null }, TResult2 = never>(
    onfulfilled?:
      ((value: { data: unknown; error: null }) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): PromiseLike<TResult1 | TResult2> {
    return Promise.resolve({ data: this.result(), error: null }).then(onfulfilled, onrejected);
  }

  maybeSingle(): PromiseLike<{ data: unknown; error: null }> {
    const result = this.result();
    return Promise.resolve({ data: result[0] ?? null, error: null });
  }
}

function fakeClient(database: Readonly<Record<string, readonly Row[]>>, operations: string[]) {
  return {
    from(table: string) {
      return new FakeQuery(table, database, operations);
    },
  } satisfies DecisionContextReadClient;
}

function activationMeasurementRepository(input: {
  readonly eventNames: readonly string[];
  readonly financialEntryKinds?: readonly string[];
  readonly events: readonly Readonly<{
    id: string;
    sourceProvider: string;
    sourceIdentity: string;
    duplicateStatus?: string;
    lineageKind?: string;
    lineageTargetId?: string | null;
  }>[];
}) {
  const measurement = makeMeasurement();
  const eventReferences = input.events.map((event, index) => ({
    id: event.id,
    hash: String(index + 1).repeat(64),
  }));
  const snapshot = {
    ...measurement.snapshot,
    behavioral_events: eventReferences,
    financial_entries: [],
  };
  const templateObservation = measurement.snapshot_records.find(
    (record) => record.record_kind === "FINANCIAL_ENTRY",
  );
  if (!templateObservation) throw new Error("Missing Measurement observation fixture.");
  const snapshotRecords = [
    ...measurement.snapshot_records.filter((record) => record.record_kind !== "FINANCIAL_ENTRY"),
    ...eventReferences.map((reference, index) => ({
      ...templateObservation,
      id: `10000000-0000-4000-8000-${String(300 + index).padStart(12, "0")}`,
      record_kind: "BEHAVIORAL_EVENT" as const,
      record_id: reference.id,
      record_hash: reference.hash,
      record_order: index + 1,
    })),
  ];
  const database = {
    measurement_snapshots: [snapshot],
    measurement_snapshot_records: snapshotRecords,
    measurement_quality_assessments: [measurement.quality_assessment],
    measurement_events: input.events.map((event) => ({
      id: event.id,
      tenant_id: tenantId,
      business_id: businessId,
      occurred_at: "2026-08-29T01:00:00+00:00",
      event_name: input.eventNames[0],
      source_provider: event.sourceProvider,
      source_identity: event.sourceIdentity,
      duplicate_status: event.duplicateStatus ?? "UNIQUE",
      lineage_kind: event.lineageKind ?? "ORIGINAL",
      lineage_target_id: event.lineageTargetId ?? null,
    })),
    measurement_metric_definitions: [
      {
        id: metricDefinitionId,
        tenant_id: tenantId,
        business_id: businessId,
        version: 1,
        metric_key: "activation",
        kind: "ACTIVATION",
        status: "APPROVED",
        effective_from: "2026-08-01T00:00:00+00:00",
        effective_until: null,
        event_names: input.eventNames,
        financial_entry_kinds: input.financialEntryKinds ?? [],
        included_cost_categories: [],
        reporting_currency: null,
        cohort_window: null,
      },
    ],
    measurement_source_watermarks: measurement.source_watermarks.map((row) => ({
      ...row,
      tenant_id: tenantId,
      business_id: businessId,
    })),
    measurement_financial_coverage: measurement.financial_coverage.map((row) => ({
      ...row,
      tenant_id: tenantId,
      business_id: businessId,
    })),
  };
  const manifestByKey = new Map(
    snapshotRecords.map((record) => [`${record.record_kind}|${record.record_id}`, record]),
  );
  return createMeasurementSnapshotRepository(fakeClient(database, []), {
    async loadExactRecordHashes({ records }) {
      return records.map((record) => {
        const manifest = manifestByKey.get(`${record.recordKind}|${record.recordId}`);
        if (!manifest) throw new Error("Missing exact record fixture.");
        return {
          record_kind: record.recordKind,
          record_id: record.recordId,
          record_hash: manifest.record_hash,
          amount_minor: null,
        };
      });
    },
  });
}

function financialMeasurementRepository(
  entries: readonly Readonly<{
    id: string;
    amountMinor: string;
    lineageKind?: string;
    lineageTargetId?: string | null;
  }>[],
) {
  const measurement = makeMeasurement();
  const references = entries.map((entry, index) => ({
    id: entry.id,
    hash: String(index + 4).repeat(64),
  }));
  const snapshot = { ...measurement.snapshot, financial_entries: references };
  const template = measurement.snapshot_records.find(
    (record) => record.record_kind === "FINANCIAL_ENTRY",
  );
  if (!template) throw new Error("Missing financial fixture record.");
  const snapshotRecords = [
    ...measurement.snapshot_records.filter((record) => record.record_kind !== "FINANCIAL_ENTRY"),
    ...references.map((reference, index) => ({
      ...template,
      id: `10000000-0000-4000-8000-${String(400 + index).padStart(12, "0")}`,
      record_id: reference.id,
      record_hash: reference.hash,
      record_order: index + 1,
    })),
  ];
  const database = {
    measurement_snapshots: [snapshot],
    measurement_snapshot_records: snapshotRecords,
    measurement_quality_assessments: [measurement.quality_assessment],
    measurement_financial_entries: entries.map((entry) => ({
      id: entry.id,
      tenant_id: tenantId,
      business_id: businessId,
      occurred_at: "2026-08-29T01:00:00+00:00",
      entry_kind: "REVENUE",
      amount_minor: entry.amountMinor,
      currency: "EUR",
      cost_category: null,
      source_provider: "STRIPE",
      source_identity: "account-1",
      duplicate_status: "UNIQUE",
      lineage_kind: entry.lineageKind ?? "ORIGINAL",
      lineage_target_id: entry.lineageTargetId ?? null,
    })),
    measurement_metric_definitions: [
      {
        id: metricDefinitionId,
        tenant_id: tenantId,
        business_id: businessId,
        version: 1,
        metric_key: "revenue",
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
    measurement_source_watermarks: measurement.source_watermarks.map((row) => ({
      ...row,
      tenant_id: tenantId,
      business_id: businessId,
    })),
    measurement_financial_coverage: measurement.financial_coverage.map((row) => ({
      ...row,
      tenant_id: tenantId,
      business_id: businessId,
    })),
  };
  const manifestByKey = new Map(
    snapshotRecords.map((record) => [`${record.record_kind}|${record.record_id}`, record]),
  );
  const amountById = new Map(entries.map((entry) => [entry.id, entry.amountMinor]));
  return createMeasurementSnapshotRepository(fakeClient(database, []), {
    async loadExactRecordHashes({ records }) {
      return records.map((record) => {
        const manifest = manifestByKey.get(`${record.recordKind}|${record.recordId}`);
        if (!manifest) throw new Error("Missing exact record fixture.");
        return {
          record_kind: record.recordKind,
          record_id: record.recordId,
          record_hash: manifest.record_hash,
          amount_minor:
            record.recordKind === "FINANCIAL_ENTRY"
              ? (amountById.get(record.recordId) ?? null)
              : null,
        };
      });
    },
  });
}

function productDatabase(overrides: Readonly<Record<string, readonly Row[]>> = {}) {
  const routePlan = buildCanonicalRoutePlan({
    task: "Inspect revenue evidence",
    query: "revenue",
  });
  const evidenceId = "10000000-0000-4000-8000-000000000030";
  const claimId = "10000000-0000-4000-8000-000000000031";
  const claimEvidenceId = "10000000-0000-4000-8000-000000000032";
  const sourceId = "10000000-0000-4000-8000-000000000033";
  const releaseId = "10000000-0000-4000-8000-000000000034";
  const contractHash = "a".repeat(64);
  return {
    routePlan,
    contractHash,
    rows: {
      businesses: [{ id: businessId, tenant_id: tenantId, archived_at: null }],
      business_memberships: [
        { business_id: businessId, tenant_id: tenantId, user_id: actorId, role: "viewer" },
      ],
      tenant_memberships: [{ tenant_id: tenantId, user_id: actorId, role: "viewer" }],
      business_facts: [
        {
          id: factId,
          tenant_id: tenantId,
          business_id: businessId,
          fact_key: "revenue",
          memory_state: "FACT",
          value: "5000",
          statement: "Observed revenue is 5000.",
          verification_method: "VERIFIED",
          review_status: "APPROVED",
          evidence_quality: "PRIMARY",
          importance: "CRITICAL",
          subject_entity_id: null,
          primary_evidence_id: evidenceId,
          expires_at: null,
          valid_until: null,
          archived_at: null,
        },
      ],
      business_hypotheses: [],
      business_directives: [],
      business_unknowns: [],
      decision_records: [],
      business_evidence: [
        {
          id: evidenceId,
          tenant_id: tenantId,
          business_id: businessId,
          evidence_kind: "ANALYTICS",
          reviewed_at: "2026-08-29T00:00:00.000Z",
          reviewer_id: actorId,
          expires_at: null,
          source_version_id: null,
        },
      ],
      business_fact_evidence: [],
      professional_brain_releases: [
        {
          id: releaseId,
          review_status: "APPROVED",
          rights_status: "LICENSED_COMMERCIAL",
          contract_version: "0.3.1-candidate.1",
          contract_hash: contractHash,
          released_at: "2026-08-29T00:00:00.000Z",
          created_at: "2026-08-29T00:00:00.000Z",
          expires_at: null,
        },
      ],
      claims: [
        {
          id: claimId,
          professional_release_id: releaseId,
          scope: "GLOBAL",
          review_status: "APPROVED",
          evidence_quality: "SOURCE_SUPPORTED",
          archived_at: null,
          expires_at: null,
          valid_until: null,
          memory_state: "FACT",
          statement: "Revenue evidence should be interpreted with cost coverage.",
          applicability: {
            problem_types: [...routePlan.problem_types],
            route_ids: [...routePlan.route_ids],
            lane_ids: [Object.values(routePlan.roles).flat()[0]],
          },
        },
      ],
      claim_evidence: [
        {
          id: claimEvidenceId,
          claim_id: claimId,
          relationship: "SUPPORTS",
          evidence_quality: "SOURCE_SUPPORTED",
          source_id: sourceId,
          source_version_id: null,
        },
      ],
      claim_relationships: [],
      memory_records: [
        {
          entity_id: claimId,
          entity_table: "claims",
          title: "Revenue evidence",
          review_status: "APPROVED",
          memory_state: "FACT",
          archived_at: null,
          expires_at: null,
          valid_until: null,
        },
      ],
      source_versions: [],
      sources: [
        {
          id: sourceId,
          scope: "GLOBAL",
          review_status: "APPROVED",
          archived_at: null,
          rights_status: "LICENSED_COMMERCIAL",
          rights_expires_at: null,
        },
      ],
      ...overrides,
    },
  };
}

const selectedProfessionalClaimId = "10000000-0000-4000-8000-000000000031";
const opposingProfessionalClaimId = "10000000-0000-4000-8000-000000000041";

function productDatabaseWithContradiction(
  opponentGate:
    | "ELIGIBLE"
    | "STALE"
    | "CROSS_RELEASE"
    | "REVIEW_BLOCKED"
    | "EVIDENCE_BLOCKED"
    | "RIGHTS_BLOCKED"
    | "ROUTE_BLOCKED",
) {
  const baseline = productDatabase();
  const selectedClaim = baseline.rows.claims[0];
  const selectedMemory = baseline.rows.memory_records[0];
  const selectedEvidence = baseline.rows.claim_evidence[0];
  const opposingEvidenceId = "10000000-0000-4000-8000-000000000042";
  const opposingSourceId = "10000000-0000-4000-8000-000000000044";
  const opponent = {
    ...selectedClaim,
    id: opposingProfessionalClaimId,
    statement: "Revenue evidence can support an opposing interpretation.",
    ...(opponentGate === "STALE" ? { expires_at: "2026-08-29T00:00:00.000Z" } : {}),
    ...(opponentGate === "CROSS_RELEASE"
      ? { professional_release_id: "10000000-0000-4000-8000-000000000099" }
      : {}),
    ...(opponentGate === "REVIEW_BLOCKED" ? { review_status: "DRAFT" } : {}),
    ...(opponentGate === "ROUTE_BLOCKED"
      ? {
          applicability: {
            ...((selectedClaim.applicability as Row) ?? {}),
            lane_ids: ["OUTSIDE_CANONICAL_ROUTE"],
          },
        }
      : {}),
  };
  return productDatabase({
    claims: [selectedClaim, opponent],
    claim_evidence: [
      selectedEvidence,
      ...(opponentGate === "EVIDENCE_BLOCKED" || opponentGate === "CROSS_RELEASE"
        ? []
        : [
            {
              ...selectedEvidence,
              id: opposingEvidenceId,
              claim_id: opposingProfessionalClaimId,
              source_id: opposingSourceId,
            },
          ]),
    ],
    claim_relationships: [
      {
        id: "10000000-0000-4000-8000-000000000043",
        claim_id: selectedProfessionalClaimId,
        related_claim_id: opposingProfessionalClaimId,
        relationship: "CONTRADICTS",
      },
    ],
    memory_records: [
      selectedMemory,
      {
        ...selectedMemory,
        entity_id: opposingProfessionalClaimId,
        title: "Opposing revenue evidence",
      },
    ],
    sources: [
      baseline.rows.sources[0],
      {
        ...baseline.rows.sources[0],
        id: opposingSourceId,
        rights_status:
          opponentGate === "RIGHTS_BLOCKED" ? "RESTRICTED" : baseline.rows.sources[0].rights_status,
      },
    ],
  });
}

describe("concrete Decision Context adapters", () => {
  it("rejects mixed and provider-aggregate count grains instead of inflating conversions", async () => {
    const event = {
      id: "10000000-0000-4000-8000-000000000313",
      sourceProvider: "MANUAL",
      sourceIdentity: "events",
    };
    for (const repository of [
      activationMeasurementRepository({
        eventNames: ["activation"],
        financialEntryKinds: ["REVENUE"],
        events: [event],
      }),
      activationMeasurementRepository({
        eventNames: ["GA4_DAILY_EVENT_AGGREGATE"],
        events: [event],
      }),
    ]) {
      await expect(
        repository.loadExactSnapshot({
          snapshotId: makeMeasurement().snapshot.id,
          businessId,
          tenantId,
          requestedUses: ["EXPERIMENT_ANALYSIS"],
        }),
      ).rejects.toMatchObject({
        code: expect.stringMatching(
          /^MEASUREMENT_(?:COUNT_GRAIN_UNSAFE|AGGREGATE_GRAIN_UNSUPPORTED)$/u,
        ),
      });
    }
  });

  it("rejects a count metric that matches more than one provider source grain", async () => {
    const repository = activationMeasurementRepository({
      eventNames: ["activation"],
      events: [
        {
          id: "10000000-0000-4000-8000-000000000313",
          sourceProvider: "MANUAL",
          sourceIdentity: "events-a",
        },
        {
          id: "10000000-0000-4000-8000-000000000314",
          sourceProvider: "MANUAL",
          sourceIdentity: "events-b",
        },
      ],
    });
    await expect(
      repository.loadExactSnapshot({
        snapshotId: makeMeasurement().snapshot.id,
        businessId,
        tenantId,
        requestedUses: ["EXPERIMENT_ANALYSIS"],
      }),
    ).rejects.toMatchObject({ code: "MEASUREMENT_COUNT_SOURCE_AMBIGUOUS" });
  });

  it("does not inflate a conversion count with duplicates or reversals", async () => {
    const originalId = "10000000-0000-4000-8000-000000000315";
    const reversalId = "10000000-0000-4000-8000-000000000316";
    const duplicateId = "10000000-0000-4000-8000-000000000317";
    const repository = activationMeasurementRepository({
      eventNames: ["activation"],
      events: [
        { id: originalId, sourceProvider: "GA4", sourceIdentity: "property-1" },
        {
          id: reversalId,
          sourceProvider: "GA4",
          sourceIdentity: "property-1",
          lineageKind: "REVERSAL",
          lineageTargetId: originalId,
        },
        {
          id: duplicateId,
          sourceProvider: "GA4",
          sourceIdentity: "property-1",
          duplicateStatus: "DUPLICATE",
        },
      ],
    });

    const loaded = await repository.loadExactSnapshot({
      snapshotId: makeMeasurement().snapshot.id,
      businessId,
      tenantId,
      requestedUses: ["EXPERIMENT_ANALYSIS"],
    });
    if (!loaded) throw new Error("Expected a pinned Measurement snapshot.");

    expect(loaded.metrics[0]?.observed_value).toEqual({ count: 0 });
    expect(loaded.metrics[0]?.observation_record_ids).toEqual([originalId, reversalId]);
  });

  it("subtracts a linked financial reversal instead of recording new revenue", async () => {
    const originalId = "10000000-0000-4000-8000-000000000318";
    const reversalId = "10000000-0000-4000-8000-000000000319";
    const repository = financialMeasurementRepository([
      { id: originalId, amountMinor: "100" },
      {
        id: reversalId,
        amountMinor: "100",
        lineageKind: "REVERSAL",
        lineageTargetId: originalId,
      },
    ]);

    const loaded = await repository.loadExactSnapshot({
      snapshotId: makeMeasurement().snapshot.id,
      businessId,
      tenantId,
      requestedUses: ["REVENUE_ANALYSIS"],
    });
    if (!loaded) throw new Error("Expected a pinned Measurement snapshot.");

    expect(loaded.metrics[0]?.observed_value).toEqual({ amount_minor: "0", currency: "EUR" });
  });

  it("loads Product and Professional evidence through authenticated selects only", async () => {
    const operations: string[] = [];
    const fixture = productDatabase();
    const context = await createProductProfessionalRepository(
      fakeClient(fixture.rows, operations),
      { clock: () => "2026-08-30T12:00:00.000Z" },
    ).loadProductDecisionContext({
      actorId,
      businessId,
      task: "Inspect revenue evidence",
      query: "revenue",
      requestedUses: ["REVENUE_ANALYSIS"],
      structuredSignals: {},
    });

    expect(context.tenant_id).toBe(tenantId);
    expect(context.business_id).toBe(businessId);
    expect(context.partitions.facts?.map((row) => row.record_id)).toContain(factId);
    expect(context.partitions.professional).toHaveLength(1);
    expect(context.professional_evidence_hash).toBe(fixture.contractHash);
    expect(context.route_plan_hash).toBe(fixture.routePlan.route_plan_hash);
    expect(context.consequential_actions_enabled).toBe(false);
    expect(operations.length).toBeGreaterThan(0);
    expect(operations.every((operation) => /^(?:select|order|range):/u.test(operation))).toBe(true);
  });

  it.each(["CREATIVE_COMMONS", "REFERENCE_ONLY"])(
    "accepts Candidate.6 %s Professional rights",
    async (rightsStatus) => {
      const baseline = productDatabase();
      const fixture = productDatabase({
        professional_brain_releases: [
          { ...baseline.rows.professional_brain_releases[0], rights_status: rightsStatus },
        ],
        sources: [{ ...baseline.rows.sources[0], rights_status: rightsStatus }],
      });
      const context = await createProductProfessionalRepository(fakeClient(fixture.rows, []), {
        clock: () => "2026-08-30T12:00:00.000Z",
      }).loadProductDecisionContext({
        actorId,
        businessId,
        task: "Inspect revenue evidence",
        query: "revenue",
        requestedUses: ["REVENUE_ANALYSIS"],
        structuredSignals: {},
      });

      expect(context.partitions.professional?.map((row) => row.record_id)).toContain(
        selectedProfessionalClaimId,
      );
    },
  );

  it("marks a claim contradicted only when its opponent passes every Professional gate", async () => {
    const fixture = productDatabaseWithContradiction("ELIGIBLE");
    const context = await createProductProfessionalRepository(fakeClient(fixture.rows, []), {
      clock: () => "2026-08-30T12:00:00.000Z",
    }).loadProductDecisionContext({
      actorId,
      businessId,
      task: "Inspect revenue evidence",
      query: "revenue",
      requestedUses: ["REVENUE_ANALYSIS"],
      structuredSignals: {},
    });

    expect(
      context.partitions.professional?.find((row) => row.record_id === selectedProfessionalClaimId)
        ?.kind,
    ).toBe("PROFESSIONAL_CONTRADICTION");
    expect(context.professional_conflicts).toHaveLength(1);
  });

  it.each([
    "STALE",
    "CROSS_RELEASE",
    "REVIEW_BLOCKED",
    "EVIDENCE_BLOCKED",
    "RIGHTS_BLOCKED",
    "ROUTE_BLOCKED",
  ] as const)(
    "does not label a claim contradicted when the opponent is %s",
    async (opponentGate) => {
      const fixture = productDatabaseWithContradiction(opponentGate);
      const context = await createProductProfessionalRepository(fakeClient(fixture.rows, []), {
        clock: () => "2026-08-30T12:00:00.000Z",
      }).loadProductDecisionContext({
        actorId,
        businessId,
        task: "Inspect revenue evidence",
        query: "revenue",
        requestedUses: ["REVENUE_ANALYSIS"],
        structuredSignals: {},
      });

      expect(
        context.partitions.professional?.find(
          (row) => row.record_id === selectedProfessionalClaimId,
        )?.kind,
      ).toBe("PROFESSIONAL_PRIOR");
      expect(context.professional_conflicts).toEqual([]);
      expect(context.professional_unresolved_relationships).toHaveLength(1);

      const bundle = await createDecisionEvidenceBuilder(makePorts({ product: context })).build(
        baseInput,
      );
      expect(bundle.professional.contradictions).toEqual([]);
    },
  );

  it("orders every paged Product read and retrieves records after the first page", async () => {
    const operations: string[] = [];
    const baseline = productDatabase();
    const extraEvidence = Array.from({ length: 1_000 }, (_, index) => ({
      ...baseline.rows.business_evidence[0],
      id: `20000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    })).reverse();
    const fixture = productDatabase({
      business_evidence: [...extraEvidence, baseline.rows.business_evidence[0]],
    });
    await createProductProfessionalRepository(fakeClient(fixture.rows, operations), {
      clock: () => "2026-08-30T12:00:00.000Z",
    }).loadProductDecisionContext({
      actorId,
      businessId,
      task: "Inspect revenue evidence",
      query: "revenue",
      requestedUses: ["REVENUE_ANALYSIS"],
      structuredSignals: {},
    });

    expect(operations).toContain("order:business_evidence:id");
    expect(operations).toContain("range:business_evidence:0-999");
    expect(operations).toContain("range:business_evidence:1000-1999");
  });

  it("fails closed when either membership edge is absent", async () => {
    const fixture = productDatabase({ business_memberships: [] });

    await expect(
      createProductProfessionalRepository(fakeClient(fixture.rows, []), {
        clock: () => "2026-08-30T12:00:00.000Z",
      }).loadProductDecisionContext({
        actorId,
        businessId,
        task: "Inspect revenue evidence",
        query: "revenue",
        requestedUses: ["REVENUE_ANALYSIS"],
        structuredSignals: {},
      }),
    ).rejects.toMatchObject({ code: "BUSINESS_MEMBERSHIP_MISSING" });
  });

  it("fails closed when a Professional evidence source is inaccessible", async () => {
    const fixture = productDatabase({ sources: [] });

    await expect(
      createProductProfessionalRepository(fakeClient(fixture.rows, []), {
        clock: () => "2026-08-30T12:00:00.000Z",
      }).loadProductDecisionContext({
        actorId,
        businessId,
        task: "Inspect revenue evidence",
        query: "revenue",
        requestedUses: ["REVENUE_ANALYSIS"],
        structuredSignals: {},
      }),
    ).rejects.toMatchObject({ code: "PROFESSIONAL_EVIDENCE_INACCESSIBLE" });
  });

  it("omits stale Product facts instead of presenting them as current evidence", async () => {
    const baseline = productDatabase();
    const fixture = productDatabase({
      business_facts: [
        {
          ...baseline.rows.business_facts[0],
          expires_at: "2026-08-29T00:00:00.000Z",
        },
      ],
    });
    const context = await createProductProfessionalRepository(fakeClient(fixture.rows, []), {
      clock: () => "2026-08-30T12:00:00.000Z",
    }).loadProductDecisionContext({
      actorId,
      businessId,
      task: "Inspect revenue evidence",
      query: "revenue",
      requestedUses: ["REVENUE_ANALYSIS"],
      structuredSignals: {},
    });

    expect(context.partitions.facts?.map((row) => row.record_id)).not.toContain(factId);
    expect(context.omission_reasons[factId]).toBe("UNQUALIFIED_OR_STALE_FACT");
  });

  it("rejects Professional claims whose lane is outside the canonical route plan", async () => {
    const baseline = productDatabase();
    const claimId = String(baseline.rows.claims[0].id);
    const fixture = productDatabase({
      claims: [
        {
          ...baseline.rows.claims[0],
          applicability: {
            ...((baseline.rows.claims[0].applicability as Row) ?? {}),
            lane_ids: ["OUTSIDE_CANONICAL_ROUTE"],
          },
        },
      ],
    });
    const context = await createProductProfessionalRepository(fakeClient(fixture.rows, []), {
      clock: () => "2026-08-30T12:00:00.000Z",
    }).loadProductDecisionContext({
      actorId,
      businessId,
      task: "Inspect revenue evidence",
      query: "revenue",
      requestedUses: ["REVENUE_ANALYSIS"],
      structuredSignals: {},
    });

    expect(context.partitions.professional).toHaveLength(0);
    expect(context.omission_reasons[claimId]).toBe("PROFESSIONAL_GATE_REJECTED");
  });

  it("rejects a Professional claim with mixed authorized and unauthorized lanes", async () => {
    const baseline = productDatabase();
    const claimId = String(baseline.rows.claims[0].id);
    const allowedLane = String(Object.values(baseline.routePlan.roles).flat()[0]);
    const fixture = productDatabase({
      claims: [
        {
          ...baseline.rows.claims[0],
          applicability: {
            ...((baseline.rows.claims[0].applicability as Row) ?? {}),
            lane_ids: [allowedLane, "OUTSIDE_CANONICAL_ROUTE"],
          },
        },
      ],
    });
    const context = await createProductProfessionalRepository(fakeClient(fixture.rows, []), {
      clock: () => "2026-08-30T12:00:00.000Z",
    }).loadProductDecisionContext({
      actorId,
      businessId,
      task: "Inspect revenue evidence",
      query: "revenue",
      requestedUses: ["REVENUE_ANALYSIS"],
      structuredSignals: {},
    });

    expect(context.partitions.professional).toHaveLength(0);
    expect(context.omission_reasons[claimId]).toBe("PROFESSIONAL_GATE_REJECTED");
  });

  it("calls the read-only PostgreSQL exact-hash RPC and preserves returned hashes", async () => {
    const calls: Array<Readonly<Record<string, unknown>>> = [];
    const rpcClient: DecisionContextHashRpcClient = {
      rpc(functionName, args) {
        calls.push({ functionName, ...args });
        return Promise.resolve({
          data: args.p_records.map((record) => ({
            ...record,
            record_hash: "f".repeat(64),
            amount_minor: null,
          })),
          error: null,
        });
      },
    };
    const hashes = await createSupabaseMeasurementExactRecordHashReader(
      rpcClient,
    ).loadExactRecordHashes({
      tenantId,
      businessId,
      records: [
        {
          recordKind: "QUALITY_ASSESSMENT",
          recordId: "10000000-0000-4000-8000-000000000040",
        },
      ],
    });

    expect(calls).toHaveLength(1);
    expect(calls[0].functionName).toBe("load_measurement_snapshot_record_hashes");
    expect(hashes[0].record_hash).toBe("f".repeat(64));
  });

  it("does not mask an unavailable PostgreSQL exact-hash boundary", async () => {
    const rpcClient: DecisionContextHashRpcClient = {
      rpc() {
        return Promise.resolve({
          data: null,
          error: { message: "function is not deployed", code: "PGRST202" },
        });
      },
    };

    await expect(
      createSupabaseMeasurementExactRecordHashReader(rpcClient).loadExactRecordHashes({
        tenantId,
        businessId,
        records: [
          {
            recordKind: "QUALITY_ASSESSMENT",
            recordId: "10000000-0000-4000-8000-000000000040",
          },
        ],
      }),
    ).rejects.toThrow("function is not deployed");
  });

  it("uses PostgreSQL text for financial amounts above Number.MAX_SAFE_INTEGER", async () => {
    const operations: string[] = [];
    const product = productDatabase();
    const exactAmountMinor = "900719925474099312345";
    const measurement = makeMeasurement({ metricValue: exactAmountMinor });
    const database = {
      ...product.rows,
      measurement_snapshots: [measurement.snapshot],
      measurement_snapshot_records: measurement.snapshot_records,
      measurement_quality_assessments: [measurement.quality_assessment],
      measurement_financial_entries: [
        {
          id: revenueRecordId,
          tenant_id: tenantId,
          business_id: businessId,
          occurred_at: "2026-08-29T01:00:00+00:00",
          entry_kind: "REVENUE",
          amount_minor: Number(exactAmountMinor),
          currency: "EUR",
          cost_category: null,
          source_provider: "MANUAL",
          source_identity: "decision-context-test",
        },
      ],
      measurement_metric_definitions: [
        {
          id: metricDefinitionId,
          tenant_id: tenantId,
          business_id: businessId,
          version: 1,
          metric_key: "revenue",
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
      measurement_source_watermarks: measurement.source_watermarks.map((row) => ({
        ...row,
        tenant_id: tenantId,
        business_id: businessId,
      })),
      measurement_financial_coverage: measurement.financial_coverage.map((row) => ({
        ...row,
        tenant_id: tenantId,
        business_id: businessId,
      })),
    };
    const hashByRecord = new Map(
      measurement.database_record_hashes.map((row) => [`${row.record_kind}|${row.record_id}`, row]),
    );
    const readClient = fakeClient(database, operations);
    const client: DecisionContextSupabaseClient = {
      from: readClient.from.bind(readClient),
      rpc(functionName, args) {
        operations.push(`rpc:${functionName}`);
        return Promise.resolve({
          data: args.p_records.map((row) => {
            const exact = hashByRecord.get(`${row.record_kind}|${row.record_id}`);
            if (!exact) throw new Error("Missing exact test hash row.");
            return exact;
          }),
          error: null,
        });
      },
    };

    const report = vi.fn().mockResolvedValue(null);
    let revisionReads = 0;
    const bundle = await createDecisionEvidenceServer({
      readClientFactory: async () => client,
      readAuthorityRevision: async () => ({
        tenant_id: tenantId,
        business_id: businessId,
        product_revision: "7",
        professional_revision: "11",
        observed_at: `2026-08-30T12:00:0${revisionReads++}.000Z`,
      }),
      clock: () => "2026-08-30T12:00:00.000Z",
      clockMs: () => 100,
      operationalReporter: { report },
    }).buildDecisionEvidenceBundle({
      businessId,
      task: "Inspect revenue evidence",
      query: "revenue",
      requestedUses: ["REVENUE_ANALYSIS"],
      measurementSnapshotId: measurement.snapshot.id,
    });

    expect(bundle.business_id).toBe(businessId);
    expect(bundle.product.verified_facts.map((row) => row.record_id)).toContain(factId);
    expect(bundle.measurement.snapshot_id).toBe(measurement.snapshot.id);
    expect(bundle.measurement.allowed_uses).toContain("REVENUE_ANALYSIS");
    expect(bundle.measurement.metrics[0].observed_value).toEqual({
      amount_minor: exactAmountMinor,
      currency: "EUR",
    });
    expect(bundle.professional.evidence_hash).toBe(product.contractHash);
    expect(bundle.read_only).toBe(true);
    expect(bundle.actions_enabled).toBe(false);
    expect(bundle.provenance.authority_revision).toMatchObject({
      product_revision: "7",
      professional_revision: "11",
    });
    expect(revisionReads).toBe(2);
    expect(operations).toContain("rpc:load_measurement_snapshot_record_hashes");
    expect(operations.every((operation) => /^(?:select|order|range|rpc):/u.test(operation))).toBe(
      true,
    );
    expect(report.mock.calls.map(([event]) => event.signal.event_kind)).toEqual([
      "CONTEXT_BUILD",
      "QUALITY_BLOCKER",
      "CONTEXT_BUILD",
    ]);
    expect(report.mock.calls.map(([event]) => event.signal.status)).toEqual([
      "STARTED",
      "ELIGIBLE",
      "SUCCEEDED",
    ]);
  });
});
