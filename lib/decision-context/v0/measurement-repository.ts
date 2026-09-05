import "server-only";

import {
  DecisionEvidenceAuthorityError,
  measurementQualityAssessmentRowSchema,
  measurementSnapshotRecordSchema,
  measurementSnapshotRowSchema,
  type LoadedMeasurementSnapshot,
  type MeasurementAttributionClaim,
  type MeasurementDefinitionVersion,
  type MeasurementFinancialCoverage,
  type MeasurementMetricEvidence,
  type MeasurementObservation,
  type MeasurementQualityAssessmentRow,
  type MeasurementSnapshotRecord,
  type MeasurementSnapshotRow,
  type MeasurementSourceWatermark,
  type MeasurementVerifiedRecordHash,
  type RequestedUse,
  type SnapshotRecordKind,
} from "./contract";

interface ReadError {
  readonly message: string;
  readonly code?: string;
}

interface ReadResult {
  readonly data: unknown;
  readonly error: ReadError | null;
}

interface MeasurementReadQuery extends PromiseLike<ReadResult> {
  eq(column: string, value: unknown): MeasurementReadQuery;
  in(column: string, values: readonly unknown[]): MeasurementReadQuery;
  order(column: string, options?: Readonly<{ ascending?: boolean }>): MeasurementReadQuery;
  range(from: number, to: number): MeasurementReadQuery;
  maybeSingle(): PromiseLike<ReadResult>;
}

interface MeasurementReadBuilder {
  select(columns: string): MeasurementReadQuery;
}

type MeasurementReadTable =
  | "measurement_snapshots"
  | "measurement_quality_assessments"
  | "measurement_snapshot_records"
  | "measurement_events"
  | "measurement_financial_entries"
  | "measurement_event_definitions"
  | "measurement_metric_definitions"
  | "measurement_identity_definitions"
  | "measurement_identity_links"
  | "measurement_attribution_claims"
  | "measurement_source_watermarks"
  | "measurement_financial_coverage";

export interface MeasurementReadClient {
  from(table: MeasurementReadTable): MeasurementReadBuilder;
}

/**
 * Read-only database boundary that must compute each hash inside PostgreSQL as
 * sha256(to_jsonb(row)::text). Decoded JavaScript rows are not exact enough.
 */
export interface MeasurementExactRecordHashReader {
  loadExactRecordHashes(input: {
    readonly tenantId: string;
    readonly businessId: string;
    readonly records: readonly Readonly<{
      recordKind: SnapshotRecordKind;
      recordId: string;
    }>[];
  }): Promise<readonly MeasurementVerifiedRecordHash[]>;
}

const sourceTableByKind: Readonly<
  Record<Exclude<SnapshotRecordKind, "QUALITY_ASSESSMENT">, MeasurementReadTable>
> = {
  BEHAVIORAL_EVENT: "measurement_events",
  FINANCIAL_ENTRY: "measurement_financial_entries",
  EVENT_DEFINITION: "measurement_event_definitions",
  METRIC_DEFINITION: "measurement_metric_definitions",
  IDENTITY_DEFINITION: "measurement_identity_definitions",
  IDENTITY_LINK: "measurement_identity_links",
  ATTRIBUTION_CLAIM: "measurement_attribution_claims",
  SOURCE_WATERMARK: "measurement_source_watermarks",
  FINANCIAL_COVERAGE: "measurement_financial_coverage",
};

const metricKindsByUse: Readonly<Partial<Record<RequestedUse, readonly string[]>>> = {
  ACTIVATION_ANALYSIS: ["ACTIVATION"],
  FUNNEL_ANALYSIS: ["ACTIVATION", "QUALIFIED_LEAD", "PURCHASE"],
  RETENTION_ANALYSIS: ["RETENTION"],
  LTV_ANALYSIS: ["LTV"],
  REVENUE_ANALYSIS: ["REVENUE"],
  CONTRIBUTION_MARGIN_ANALYSIS: ["CONTRIBUTION_MARGIN", "REVENUE", "COST"],
  UNIT_ECONOMICS: ["CAC", "LTV", "CONTRIBUTION_MARGIN", "REVENUE", "COST"],
};

const MAX_OBSERVATIONS_PER_METRIC = 16;
const countMetricKinds = new Set(["ACTIVATION", "QUALIFIED_LEAD", "PURCHASE"]);
const unsupportedAggregateEventNames = new Set(["GA4_DAILY_EVENT_AGGREGATE"]);

function readFailure(message: string, error: ReadError | null): never {
  throw new DecisionEvidenceAuthorityError(
    "MEASUREMENT_READ_FAILED",
    `${message}${error ? `: ${error.message}` : ""}`,
  );
}

function asRows(value: unknown, label: string): readonly Readonly<Record<string, unknown>>[] {
  if (
    !Array.isArray(value) ||
    value.some((row) => !row || typeof row !== "object" || Array.isArray(row))
  ) {
    throw new DecisionEvidenceAuthorityError(
      "MEASUREMENT_ROW_INVALID",
      `${label} did not return database rows.`,
    );
  }
  return value as readonly Readonly<Record<string, unknown>>[];
}

function stringArray(value: unknown): readonly string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function objectValue(value: unknown): Readonly<Record<string, unknown>> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Readonly<Record<string, unknown>>)
    : {};
}

function nullableString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

async function loadSnapshotRow(
  client: MeasurementReadClient,
  snapshotId: string,
): Promise<MeasurementSnapshotRow | null> {
  const result = await client
    .from("measurement_snapshots")
    .select("*")
    .eq("id", snapshotId)
    .maybeSingle();
  if (result.error) readFailure("Measurement snapshot read failed", result.error);
  return result.data === null ? null : measurementSnapshotRowSchema.parse(result.data);
}

async function loadQualityAssessment(
  client: MeasurementReadClient,
  assessmentId: string,
): Promise<MeasurementQualityAssessmentRow> {
  const result = await client
    .from("measurement_quality_assessments")
    .select("*")
    .eq("id", assessmentId)
    .maybeSingle();
  if (result.error || result.data === null) {
    readFailure("Pinned Measurement quality assessment is unavailable", result.error);
  }
  return measurementQualityAssessmentRowSchema.parse(result.data);
}

async function loadSnapshotRecords(
  client: MeasurementReadClient,
  snapshotId: string,
): Promise<readonly MeasurementSnapshotRecord[]> {
  const records: MeasurementSnapshotRecord[] = [];
  const pageSize = 1_000;
  for (let offset = 0; ; offset += pageSize) {
    const result = await client
      .from("measurement_snapshot_records")
      .select("*")
      .eq("snapshot_id", snapshotId)
      .order("record_kind", { ascending: true })
      .order("record_order", { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (result.error) readFailure("Measurement snapshot manifest read failed", result.error);
    const page = asRows(result.data, "Measurement snapshot manifest").map((row) =>
      measurementSnapshotRecordSchema.parse(row),
    );
    records.push(...page);
    if (page.length < pageSize) break;
  }
  return records;
}

async function loadSnapshotNode(
  client: MeasurementReadClient,
  exactHashReader: MeasurementExactRecordHashReader,
  snapshot: MeasurementSnapshotRow,
) {
  const [quality_assessment, snapshot_records] = await Promise.all([
    loadQualityAssessment(client, snapshot.quality_assessment_id),
    loadSnapshotRecords(client, snapshot.id),
  ]);
  let database_record_hashes: readonly MeasurementVerifiedRecordHash[];
  try {
    database_record_hashes = await exactHashReader.loadExactRecordHashes({
      tenantId: snapshot.tenant_id,
      businessId: snapshot.business_id,
      records: snapshot_records.map((record) => ({
        recordKind: record.record_kind,
        recordId: record.record_id,
      })),
    });
  } catch (error) {
    throw new DecisionEvidenceAuthorityError(
      "MEASUREMENT_EXACT_HASH_READ_FAILED",
      `Exact PostgreSQL source hashes could not be loaded${
        error instanceof Error ? `: ${error.message}` : "."
      }`,
    );
  }
  return { snapshot, quality_assessment, snapshot_records, database_record_hashes } as const;
}

async function loadPredecessors(
  client: MeasurementReadClient,
  exactHashReader: MeasurementExactRecordHashReader,
  snapshot: MeasurementSnapshotRow,
): Promise<LoadedMeasurementSnapshot["predecessors"]> {
  const predecessors: Array<Awaited<ReturnType<typeof loadSnapshotNode>>> = [];
  const seen = new Set([snapshot.id]);
  let predecessorId = snapshot.replaces_snapshot_id;
  while (predecessorId) {
    if (seen.has(predecessorId)) {
      throw new DecisionEvidenceAuthorityError(
        "SNAPSHOT_LINEAGE_CYCLE",
        "Measurement snapshot lineage contains a cycle.",
      );
    }
    seen.add(predecessorId);
    const predecessor = await loadSnapshotRow(client, predecessorId);
    if (!predecessor) {
      throw new DecisionEvidenceAuthorityError(
        "SNAPSHOT_LINEAGE_INCOMPLETE",
        "A Measurement snapshot predecessor is unavailable.",
      );
    }
    predecessors.push(await loadSnapshotNode(client, exactHashReader, predecessor));
    predecessorId = predecessor.replaces_snapshot_id;
  }
  return predecessors;
}

async function loadSourceRows(
  client: MeasurementReadClient,
  snapshotRecords: readonly MeasurementSnapshotRecord[],
  tenantId: string,
  businessId: string,
): Promise<ReadonlyMap<SnapshotRecordKind, readonly Readonly<Record<string, unknown>>[]>> {
  const rowsByKind = new Map<SnapshotRecordKind, readonly Readonly<Record<string, unknown>>[]>();
  for (const [kind, table] of Object.entries(sourceTableByKind) as readonly [
    Exclude<SnapshotRecordKind, "QUALITY_ASSESSMENT">,
    MeasurementReadTable,
  ][]) {
    const ids = snapshotRecords
      .filter((record) => record.record_kind === kind)
      .map((record) => record.record_id);
    if (ids.length === 0) {
      rowsByKind.set(kind, []);
      continue;
    }
    const rows: Readonly<Record<string, unknown>>[] = [];
    for (let index = 0; index < ids.length; index += 200) {
      const chunk = ids.slice(index, index + 200);
      const result = await client
        .from(table)
        .select("*")
        .eq("tenant_id", tenantId)
        .eq("business_id", businessId)
        .in("id", chunk);
      if (result.error) readFailure(`Pinned ${kind} records could not be read`, result.error);
      rows.push(...asRows(result.data, `Pinned ${kind}`));
    }
    const loadedIds = new Set(rows.map((row) => String(row.id ?? "")));
    if (ids.some((id) => !loadedIds.has(id))) {
      throw new DecisionEvidenceAuthorityError(
        "PINNED_MEASUREMENT_RECORD_MISSING",
        `At least one pinned ${kind} record is unavailable in the snapshot scope.`,
      );
    }
    const manifestById = new Map(
      snapshotRecords
        .filter((record) => record.record_kind === kind)
        .map((record) => [record.record_id, record]),
    );
    for (const row of rows) {
      const manifest = manifestById.get(String(row.id ?? ""));
      if (row.tenant_id !== tenantId || row.business_id !== businessId) {
        throw new DecisionEvidenceAuthorityError(
          "PINNED_MEASUREMENT_RECORD_SCOPE_MISMATCH",
          `A pinned ${kind} record crosses the snapshot scope.`,
        );
      }
      if (!manifest) {
        throw new DecisionEvidenceAuthorityError(
          "PINNED_MEASUREMENT_RECORD_MISSING",
          `A pinned ${kind} record has no immutable manifest entry.`,
        );
      }
      if (manifest.record_version !== null && Number(row.version) !== manifest.record_version) {
        throw new DecisionEvidenceAuthorityError(
          "PINNED_MEASUREMENT_RECORD_VERSION_MISMATCH",
          `A pinned ${kind} record does not match its immutable version.`,
        );
      }
    }
    rowsByKind.set(kind, rows);
  }
  return rowsByKind;
}

function definitionVersions(
  snapshotRecords: readonly MeasurementSnapshotRecord[],
  rowsByKind: ReadonlyMap<SnapshotRecordKind, readonly Readonly<Record<string, unknown>>[]>,
): readonly MeasurementDefinitionVersion[] {
  const output: MeasurementDefinitionVersion[] = [];
  for (const recordKind of [
    "EVENT_DEFINITION",
    "METRIC_DEFINITION",
    "IDENTITY_DEFINITION",
  ] as const) {
    const manifestById = new Map(
      snapshotRecords
        .filter((record) => record.record_kind === recordKind)
        .map((record) => [record.record_id, record]),
    );
    for (const row of rowsByKind.get(recordKind) ?? []) {
      const id = String(row.id ?? "");
      const manifest = manifestById.get(id);
      const version = Number(row.version);
      if (!manifest || manifest.record_version !== version) {
        throw new DecisionEvidenceAuthorityError(
          "PINNED_DEFINITION_VERSION_MISMATCH",
          "A loaded Measurement definition does not match its pinned version.",
        );
      }
      output.push({
        record_kind: recordKind,
        id,
        version,
        hash: manifest.record_hash,
        key: String(
          row.metric_key ?? row.canonical_event_name ?? row.identity_key ?? "UNKNOWN_DEFINITION",
        ),
        ...(typeof row.kind === "string" ? { kind: row.kind } : {}),
        status: String(row.status ?? "UNKNOWN"),
        effective_from: String(row.effective_from ?? ""),
        effective_until: nullableString(row.effective_until),
        ...(recordKind === "METRIC_DEFINITION"
          ? {
              event_names: stringArray(row.event_names),
              financial_entry_kinds: stringArray(row.financial_entry_kinds),
              included_cost_categories: stringArray(row.included_cost_categories),
              reporting_currency: nullableString(row.reporting_currency),
              cohort_window:
                row.cohort_window === null || row.cohort_window === undefined
                  ? null
                  : objectValue(row.cohort_window),
            }
          : {}),
      });
    }
  }
  return output.sort((left, right) => {
    const kindDifference = left.record_kind.localeCompare(right.record_kind);
    return kindDifference || left.id.localeCompare(right.id) || left.version - right.version;
  });
}

function sourceWatermarks(
  rowsByKind: ReadonlyMap<SnapshotRecordKind, readonly Readonly<Record<string, unknown>>[]>,
): readonly MeasurementSourceWatermark[] {
  return (rowsByKind.get("SOURCE_WATERMARK") ?? [])
    .map((row) => ({
      id: String(row.id),
      source_provider: String(row.source_provider),
      source_identity: String(row.source_identity),
      occurred_through: String(row.occurred_through),
      received_through: String(row.received_through),
      captured_at: String(row.captured_at),
      source_status: String(row.source_status),
      source_health: String(row.source_health),
      known_gaps: Array.isArray(row.known_gaps) ? row.known_gaps : [],
      created_at: String(row.created_at),
    }))
    .sort((left, right) => left.id.localeCompare(right.id));
}

function financialCoverage(
  rowsByKind: ReadonlyMap<SnapshotRecordKind, readonly Readonly<Record<string, unknown>>[]>,
): readonly MeasurementFinancialCoverage[] {
  return (rowsByKind.get("FINANCIAL_COVERAGE") ?? [])
    .map((row) => ({
      id: String(row.id),
      metric_definition_id: nullableString(row.metric_definition_id),
      metric_definition_version:
        row.metric_definition_version === null || row.metric_definition_version === undefined
          ? null
          : Number(row.metric_definition_version),
      reporting_currency: String(row.reporting_currency),
      status: String(row.status),
      included_cost_categories: stringArray(row.included_cost_categories),
      missing_cost_categories: stringArray(row.missing_cost_categories),
      component_statuses: objectValue(row.component_statuses),
      evaluated_at: String(row.evaluated_at),
      created_at: String(row.created_at),
    }))
    .sort((left, right) => left.id.localeCompare(right.id));
}

function observations(
  rowsByKind: ReadonlyMap<SnapshotRecordKind, readonly Readonly<Record<string, unknown>>[]>,
  databaseRecordHashes: readonly MeasurementVerifiedRecordHash[],
): readonly MeasurementObservation[] {
  const events: MeasurementObservation[] = (rowsByKind.get("BEHAVIORAL_EVENT") ?? []).map(
    (row) => ({
      record_id: String(row.id),
      record_type: "BEHAVIORAL_EVENT",
      occurred_at: String(row.occurred_at),
      event_name: String(row.event_name),
      duplicate_status: String(row.duplicate_status ?? "UNIQUE"),
      lineage_kind: String(row.lineage_kind ?? "ORIGINAL"),
      lineage_target_id: nullableString(row.lineage_target_id),
      source_provider: String(row.source_provider),
      source_identity: String(row.source_identity),
    }),
  );
  const exactAmountById = new Map(
    databaseRecordHashes
      .filter((record) => record.record_kind === "FINANCIAL_ENTRY")
      .map((record) => [record.record_id, record.amount_minor]),
  );
  const financial: MeasurementObservation[] = (rowsByKind.get("FINANCIAL_ENTRY") ?? []).map(
    (row) => {
      const recordId = String(row.id);
      const exactAmount = exactAmountById.get(recordId);
      if (exactAmount === undefined || exactAmount === null) {
        throw new DecisionEvidenceAuthorityError(
          "PINNED_FINANCIAL_AMOUNT_MISSING",
          "PostgreSQL did not return exact amount_minor text for a pinned financial row.",
        );
      }
      return {
        record_id: recordId,
        record_type: "FINANCIAL_ENTRY",
        occurred_at: String(row.occurred_at),
        entry_kind: String(row.entry_kind),
        amount_minor: exactAmount,
        currency: String(row.currency),
        cost_category: nullableString(row.cost_category),
        duplicate_status: String(row.duplicate_status ?? "UNIQUE"),
        lineage_kind: String(row.lineage_kind ?? "ORIGINAL"),
        lineage_target_id: nullableString(row.lineage_target_id),
        source_provider: String(row.source_provider),
        source_identity: String(row.source_identity),
      };
    },
  );
  return [...events, ...financial].sort((left, right) => {
    const timeDifference = left.occurred_at.localeCompare(right.occurred_at);
    return timeDifference || left.record_id.localeCompare(right.record_id);
  });
}

function metricIsRelevant(kind: string, requestedUses: readonly RequestedUse[]): boolean {
  if (
    requestedUses.some((use) =>
      [
        "ATTRIBUTION_REPORTING",
        "EXPERIMENT_ANALYSIS",
        "GROWTH_DIAGNOSIS",
        "PERIOD_COMPARISON",
      ].includes(use),
    )
  ) {
    return true;
  }
  return requestedUses.some((use) => metricKindsByUse[use]?.includes(kind));
}

function observedAggregate(
  definition: MeasurementDefinitionVersion,
  matched: readonly MeasurementObservation[],
): Readonly<{ status: MeasurementMetricEvidence["value_status"]; value: unknown | null }> {
  const matchedIds = new Set(matched.map((observation) => observation.record_id));
  const replacedTargets = new Set(
    matched
      .filter((observation) =>
        ["CORRECTION", "SUPERSESSION"].includes(observation.lineage_kind ?? ""),
      )
      .map((observation) => observation.lineage_target_id)
      .filter((value): value is string => value !== null && value !== undefined),
  );
  const lineageAdjusted = matched.filter(
    (observation) => !replacedTargets.has(observation.record_id),
  );
  for (const observation of lineageAdjusted) {
    if (
      observation.lineage_kind !== undefined &&
      observation.lineage_kind !== "ORIGINAL" &&
      (!observation.lineage_target_id || !matchedIds.has(observation.lineage_target_id))
    ) {
      throw new DecisionEvidenceAuthorityError(
        "MEASUREMENT_LINEAGE_UNRESOLVED",
        `Metric ${definition.key} contains a correction or reversal without its pinned target.`,
      );
    }
  }
  if (countMetricKinds.has(definition.kind ?? "")) {
    const count = lineageAdjusted.reduce(
      (total, observation) =>
        ["REVERSAL", "REFUND"].includes(observation.lineage_kind ?? "") ? total - 1 : total + 1,
      0,
    );
    if (count < 0) {
      throw new DecisionEvidenceAuthorityError(
        "MEASUREMENT_LINEAGE_INVALID",
        `Metric ${definition.key} resolved to a negative count.`,
      );
    }
    return { status: "OBSERVED_AGGREGATE", value: { count } };
  }
  if (["REVENUE", "COST"].includes(definition.kind ?? "")) {
    const entries = lineageAdjusted.filter(
      (observation) =>
        observation.record_type === "FINANCIAL_ENTRY" &&
        observation.amount_minor !== undefined &&
        observation.currency,
    );
    const currencies = new Set(entries.map((entry) => entry.currency));
    if (entries.length > 0 && currencies.size === 1) {
      const amount = entries.reduce((total, entry) => {
        const value = BigInt(entry.amount_minor ?? "0");
        return ["REFUND", "CREDIT", "CHARGEBACK"].includes(entry.entry_kind ?? "") ||
          ["REVERSAL", "REFUND"].includes(entry.lineage_kind ?? "")
          ? total - value
          : total + value;
      }, 0n);
      return {
        status: "OBSERVED_AGGREGATE",
        value: { amount_minor: amount.toString(), currency: entries[0].currency },
      };
    }
  }
  return {
    status: matched.length > 0 ? "OBSERVATIONS_ONLY" : "NOT_MATERIALIZED_IN_M1",
    value: null,
  };
}

function observationsForMetric(
  definition: MeasurementDefinitionVersion,
  allObservations: readonly MeasurementObservation[],
): readonly MeasurementObservation[] {
  const eventNames = definition.event_names ?? [];
  const financialKinds = definition.financial_entry_kinds ?? [];
  if (countMetricKinds.has(definition.kind ?? "")) {
    const selectsOneEvent = eventNames.length === 1 && financialKinds.length === 0;
    const selectsOneFinancialKind = eventNames.length === 0 && financialKinds.length === 1;
    if (!selectsOneEvent && !selectsOneFinancialKind) {
      throw new DecisionEvidenceAuthorityError(
        "MEASUREMENT_COUNT_GRAIN_UNSAFE",
        `Count metric ${definition.key} must select exactly one event name or one financial entry kind.`,
      );
    }
    if (eventNames.some((eventName) => unsupportedAggregateEventNames.has(eventName))) {
      throw new DecisionEvidenceAuthorityError(
        "MEASUREMENT_AGGREGATE_GRAIN_UNSUPPORTED",
        `Count metric ${definition.key} cannot count provider aggregate rows as individual events.`,
      );
    }
  }

  const eventNameSet = new Set(eventNames);
  const financialKindSet = new Set(financialKinds);
  const matched = allObservations.filter(
    (observation) =>
      ["UNIQUE", "CANONICAL"].includes(observation.duplicate_status ?? "UNIQUE") &&
      ((observation.event_name !== undefined && eventNameSet.has(observation.event_name)) ||
        (observation.entry_kind !== undefined && financialKindSet.has(observation.entry_kind))),
  );

  if (countMetricKinds.has(definition.kind ?? "")) {
    const sourceGrains = new Set(
      matched.map(
        (observation) =>
          `${observation.record_type}|${observation.source_provider}|${observation.source_identity}`,
      ),
    );
    if (sourceGrains.size > 1) {
      throw new DecisionEvidenceAuthorityError(
        "MEASUREMENT_COUNT_SOURCE_AMBIGUOUS",
        `Count metric ${definition.key} matched more than one authoritative source grain.`,
      );
    }
  }
  return matched;
}

function metricEvidence(
  definitions: readonly MeasurementDefinitionVersion[],
  allObservations: readonly MeasurementObservation[],
  requestedUses: readonly RequestedUse[],
): Readonly<{
  metrics: readonly MeasurementMetricEvidence[];
  omitted: readonly Readonly<{ record_id: string; reason: string }>[];
}> {
  const metrics: MeasurementMetricEvidence[] = [];
  const omitted: Array<{ record_id: string; reason: string }> = [];
  for (const definition of definitions.filter(
    (candidate) => candidate.record_kind === "METRIC_DEFINITION",
  )) {
    if (!metricIsRelevant(definition.kind ?? "OTHER", requestedUses)) {
      omitted.push({ record_id: definition.id, reason: "MEASUREMENT_METRIC_NOT_REQUESTED" });
      continue;
    }
    const matched = observationsForMetric(definition, allObservations);
    const compact = matched.slice(0, MAX_OBSERVATIONS_PER_METRIC);
    for (const observation of matched.slice(MAX_OBSERVATIONS_PER_METRIC)) {
      omitted.push({
        record_id: observation.record_id,
        reason: "MEASUREMENT_OBSERVATION_COMPACTED",
      });
    }
    const aggregate = observedAggregate(definition, matched);
    metrics.push({
      metric_definition_id: definition.id,
      metric_key: definition.key,
      kind: definition.kind ?? "OTHER",
      definition_version: definition.version,
      definition_hash: definition.hash,
      value_status: aggregate.status,
      observed_value: aggregate.value,
      observation_record_ids: compact.map((observation) => observation.record_id),
      observations: compact,
    });
  }
  return {
    metrics: metrics.sort((left, right) => left.metric_key.localeCompare(right.metric_key)),
    omitted: omitted.sort((left, right) => left.record_id.localeCompare(right.record_id)),
  };
}

function attributionClaims(
  rowsByKind: ReadonlyMap<SnapshotRecordKind, readonly Readonly<Record<string, unknown>>[]>,
  observedOutcomeIds: ReadonlySet<string>,
): readonly MeasurementAttributionClaim[] {
  return (rowsByKind.get("ATTRIBUTION_CLAIM") ?? [])
    .map((row) => ({
      id: String(row.id),
      outcome_record_id: String(row.outcome_record_id),
      status: String(row.status),
      outcome_in_snapshot: observedOutcomeIds.has(String(row.outcome_record_id)),
    }))
    .sort((left, right) => left.id.localeCompare(right.id));
}

export function createMeasurementSnapshotRepository(
  client: MeasurementReadClient,
  exactHashReader: MeasurementExactRecordHashReader,
): Readonly<{
  loadExactSnapshot(input: {
    readonly snapshotId: string;
    readonly businessId: string;
    readonly tenantId: string;
    readonly requestedUses: readonly RequestedUse[];
  }): Promise<LoadedMeasurementSnapshot | null>;
}> {
  return Object.freeze({
    async loadExactSnapshot(input): Promise<LoadedMeasurementSnapshot | null> {
      const snapshot = await loadSnapshotRow(client, input.snapshotId);
      if (!snapshot) return null;
      if (snapshot.tenant_id !== input.tenantId) {
        throw new DecisionEvidenceAuthorityError(
          "MEASUREMENT_TENANT_MISMATCH",
          "The requested Measurement snapshot belongs to another tenant.",
        );
      }
      if (snapshot.business_id !== input.businessId) {
        throw new DecisionEvidenceAuthorityError(
          "MEASUREMENT_BUSINESS_MISMATCH",
          "The requested Measurement snapshot belongs to another business.",
        );
      }
      const current = await loadSnapshotNode(client, exactHashReader, snapshot);
      const predecessors = await loadPredecessors(client, exactHashReader, snapshot);
      const rowsByKind = await loadSourceRows(
        client,
        current.snapshot_records,
        snapshot.tenant_id,
        snapshot.business_id,
      );
      const definitions = definitionVersions(current.snapshot_records, rowsByKind);
      const allObservations = observations(rowsByKind, current.database_record_hashes);
      const observedOutcomeIds = new Set(
        allObservations.map((observation) => observation.record_id),
      );
      const metricResult = metricEvidence(definitions, allObservations, input.requestedUses);
      return {
        ...current,
        predecessors,
        definition_versions: definitions,
        source_watermarks: sourceWatermarks(rowsByKind),
        financial_coverage: financialCoverage(rowsByKind),
        metrics: metricResult.metrics,
        attribution_claims: attributionClaims(rowsByKind, observedOutcomeIds),
        observed_outcome_record_ids: allObservations.map((observation) => observation.record_id),
        omitted_records: metricResult.omitted,
      };
    },
  });
}
