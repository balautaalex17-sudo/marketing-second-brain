import {
  measurementQualityAssessmentRowSchema,
  measurementSnapshotRecordSchema,
  measurementSnapshotRowSchema,
  measurementVerifiedRecordHashSchema,
  type LoadedMeasurementSnapshot,
  type MeasurementQualityAssessmentRow,
  type MeasurementSnapshotRecord,
  type MeasurementSnapshotRow,
  type SnapshotRecordKind,
  DecisionEvidenceAuthorityError,
} from "./contract";
import { sha256PostgresJsonb } from "./canonical";

export function measurementSnapshotHashPayload(
  snapshot: MeasurementSnapshotRow,
  qualityAssessment: MeasurementQualityAssessmentRow,
): Readonly<Record<string, unknown>> {
  return {
    tenantId: snapshot.tenant_id,
    businessId: snapshot.business_id,
    windowFrom: snapshot.window_from,
    windowTo: snapshot.window_to,
    revision: snapshot.revision,
    effectiveAt: snapshot.effective_at,
    replacesSnapshotId: snapshot.replaces_snapshot_id,
    behavioralEvents: snapshot.behavioral_events,
    financialEntries: snapshot.financial_entries,
    definitions: snapshot.definition_refs,
    eventDefinitions: snapshot.event_definition_refs,
    identityDefinitions: snapshot.identity_definition_refs,
    identities: snapshot.identity_refs,
    attribution: snapshot.attribution_refs,
    watermarks: snapshot.watermark_refs,
    coverage: snapshot.coverage_refs,
    qualityAssessmentId: qualityAssessment.id,
    qualityInputHash: qualityAssessment.input_hash,
    comparability: snapshot.comparability,
  };
}

export function calculateMeasurementSnapshotHash(
  snapshot: MeasurementSnapshotRow,
  qualityAssessment: MeasurementQualityAssessmentRow,
): string {
  return sha256PostgresJsonb(measurementSnapshotHashPayload(snapshot, qualityAssessment));
}

interface ExpectedManifestEntry {
  readonly record_kind: SnapshotRecordKind;
  readonly record_id: string;
  readonly record_version: number | null;
  readonly record_hash: string;
  readonly record_order: number;
}

function expectedManifest(
  snapshot: MeasurementSnapshotRow,
  qualityAssessment: MeasurementQualityAssessmentRow,
  qualityRecordHash: string,
): readonly ExpectedManifestEntry[] {
  const entries: ExpectedManifestEntry[] = [];
  const append = (
    kind: SnapshotRecordKind,
    references: readonly Readonly<{ id: string; hash: string; version?: number }>[],
  ) => {
    references.forEach((reference, index) =>
      entries.push({
        record_kind: kind,
        record_id: reference.id,
        record_version: reference.version ?? null,
        record_hash: reference.hash,
        record_order: index + 1,
      }),
    );
  };

  append("BEHAVIORAL_EVENT", snapshot.behavioral_events);
  append("FINANCIAL_ENTRY", snapshot.financial_entries);
  append("EVENT_DEFINITION", snapshot.event_definition_refs);
  append("METRIC_DEFINITION", snapshot.definition_refs);
  append("IDENTITY_DEFINITION", snapshot.identity_definition_refs);
  append("IDENTITY_LINK", snapshot.identity_refs);
  append("ATTRIBUTION_CLAIM", snapshot.attribution_refs);
  append("SOURCE_WATERMARK", snapshot.watermark_refs);
  append("FINANCIAL_COVERAGE", snapshot.coverage_refs);
  entries.push({
    record_kind: "QUALITY_ASSESSMENT",
    record_id: qualityAssessment.id,
    record_version: null,
    record_hash: qualityRecordHash,
    record_order: 1,
  });
  return entries;
}

function manifestKey(
  record: Pick<
    MeasurementSnapshotRecord | ExpectedManifestEntry,
    "record_kind" | "record_id" | "record_version" | "record_hash" | "record_order"
  >,
): string {
  return [
    record.record_kind,
    record.record_id,
    record.record_version ?? "",
    record.record_hash,
    record.record_order,
  ].join("|");
}

function assertSnapshotNode(input: {
  readonly snapshot: MeasurementSnapshotRow;
  readonly quality_assessment: MeasurementQualityAssessmentRow;
  readonly snapshot_records: readonly MeasurementSnapshotRecord[];
  readonly database_record_hashes: LoadedMeasurementSnapshot["database_record_hashes"];
}): void {
  let snapshot: MeasurementSnapshotRow;
  let quality: MeasurementQualityAssessmentRow;
  let records: readonly MeasurementSnapshotRecord[];
  let databaseHashes: LoadedMeasurementSnapshot["database_record_hashes"];
  try {
    snapshot = measurementSnapshotRowSchema.parse(input.snapshot);
    quality = measurementQualityAssessmentRowSchema.parse(input.quality_assessment);
    records = input.snapshot_records.map((record) => measurementSnapshotRecordSchema.parse(record));
    databaseHashes = input.database_record_hashes.map((record) =>
      measurementVerifiedRecordHashSchema.parse(record),
    );
  } catch {
    throw new DecisionEvidenceAuthorityError(
      "MEASUREMENT_RUNTIME_SCHEMA_INVALID",
      "Measurement snapshot data does not satisfy the M1 runtime contract.",
    );
  }
  if (
    quality.id !== snapshot.quality_assessment_id ||
    quality.tenant_id !== snapshot.tenant_id ||
    quality.business_id !== snapshot.business_id ||
    quality.window_from !== snapshot.window_from ||
    quality.window_to !== snapshot.window_to ||
    quality.comparability !== snapshot.comparability
  ) {
    throw new DecisionEvidenceAuthorityError(
      "QUALITY_ASSESSMENT_MISMATCH",
      "The pinned quality assessment does not match the Measurement snapshot.",
    );
  }

  if (calculateMeasurementSnapshotHash(snapshot, quality) !== snapshot.content_hash) {
    throw new DecisionEvidenceAuthorityError(
      "SNAPSHOT_HASH_MISMATCH",
      "The Measurement snapshot content hash does not match its immutable payload.",
    );
  }

  const manifestHashes = records
    .map((record) => `${record.record_kind}|${record.record_id}|${record.record_hash}`)
    .sort();
  const verifiedHashes = databaseHashes
    .map((record) => `${record.record_kind}|${record.record_id}|${record.record_hash}`)
    .sort();
  if (JSON.stringify(verifiedHashes) !== JSON.stringify(manifestHashes)) {
    throw new DecisionEvidenceAuthorityError(
      "PINNED_MEASUREMENT_RECORD_HASH_MISMATCH",
      "Database-computed M1 source hashes do not exactly match the immutable manifest.",
    );
  }
  const qualityRecordHash = databaseHashes.find(
    (record) => record.record_kind === "QUALITY_ASSESSMENT" && record.record_id === quality.id,
  )?.record_hash;
  if (!qualityRecordHash) {
    throw new DecisionEvidenceAuthorityError(
      "PINNED_MEASUREMENT_RECORD_HASH_MISSING",
      "The exact database hash for the pinned quality assessment is unavailable.",
    );
  }

  const expected = expectedManifest(snapshot, quality, qualityRecordHash).map(manifestKey).sort();
  const actual = records
    .map((record) => {
      if (
        record.snapshot_id !== snapshot.id ||
        record.tenant_id !== snapshot.tenant_id ||
        record.business_id !== snapshot.business_id
      ) {
        throw new DecisionEvidenceAuthorityError(
          "SNAPSHOT_MANIFEST_SCOPE_MISMATCH",
          "A normalized snapshot record crosses the snapshot scope.",
        );
      }
      return manifestKey(record);
    })
    .sort();
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new DecisionEvidenceAuthorityError(
      "SNAPSHOT_MANIFEST_MISMATCH",
      "The normalized Measurement manifest does not match the snapshot references.",
    );
  }
}

function sameStrings(left: readonly string[], right: readonly string[]): boolean {
  return JSON.stringify([...new Set(left)].sort()) === JSON.stringify([...new Set(right)].sort());
}

function assertCurrentEvidenceIsPinned(loaded: LoadedMeasurementSnapshot): void {
  type DefinitionPin = Readonly<{ id: string; hash: string; version?: number }>;
  const definitionPinEntries: Array<readonly [string, DefinitionPin]> = [];
  for (const reference of loaded.snapshot.event_definition_refs) {
    definitionPinEntries.push([`EVENT_DEFINITION|${reference.id}`, reference]);
  }
  for (const reference of loaded.snapshot.definition_refs) {
    definitionPinEntries.push([`METRIC_DEFINITION|${reference.id}`, reference]);
  }
  for (const reference of loaded.snapshot.identity_definition_refs) {
    definitionPinEntries.push([`IDENTITY_DEFINITION|${reference.id}`, reference]);
  }
  const definitionPins = new Map(definitionPinEntries);
  if (loaded.definition_versions.length !== definitionPins.size) {
    throw new DecisionEvidenceAuthorityError(
      "PINNED_DEFINITION_SET_MISMATCH",
      "Loaded Measurement definitions do not exactly match the snapshot definition set.",
    );
  }
  for (const definition of loaded.definition_versions) {
    const pin = definitionPins.get(`${definition.record_kind}|${definition.id}`);
    if (!pin || pin.version !== definition.version || pin.hash !== definition.hash) {
      throw new DecisionEvidenceAuthorityError(
        "PINNED_DEFINITION_SET_MISMATCH",
        "A loaded Measurement definition does not match its snapshot pin.",
      );
    }
  }

  if (
    !sameStrings(
      loaded.source_watermarks.map((record) => record.id),
      loaded.snapshot.watermark_refs.map((reference) => reference.id),
    ) ||
    !sameStrings(
      loaded.financial_coverage.map((record) => record.id),
      loaded.snapshot.coverage_refs.map((reference) => reference.id),
    ) ||
    !sameStrings(
      loaded.attribution_claims.map((record) => record.id),
      loaded.snapshot.attribution_refs.map((reference) => reference.id),
    )
  ) {
    throw new DecisionEvidenceAuthorityError(
      "PINNED_MEASUREMENT_SET_MISMATCH",
      "Loaded Measurement evidence does not exactly match the snapshot pins.",
    );
  }

  const observedPins = [
    ...loaded.snapshot.behavioral_events.map((reference) => reference.id),
    ...loaded.snapshot.financial_entries.map((reference) => reference.id),
  ];
  if (!sameStrings(loaded.observed_outcome_record_ids, observedPins)) {
    throw new DecisionEvidenceAuthorityError(
      "PINNED_OBSERVATION_SET_MISMATCH",
      "Loaded Measurement observations do not exactly match the snapshot pins.",
    );
  }
  const observed = new Set(observedPins);
  for (const claim of loaded.attribution_claims) {
    if (claim.outcome_in_snapshot !== observed.has(claim.outcome_record_id)) {
      throw new DecisionEvidenceAuthorityError(
        "PINNED_ATTRIBUTION_OUTCOME_MISMATCH",
        "Attribution evidence misstates whether its observed outcome is pinned.",
      );
    }
  }
  const metricDefinitions = new Map(
    loaded.definition_versions
      .filter((definition) => definition.record_kind === "METRIC_DEFINITION")
      .map((definition) => [definition.id, definition]),
  );
  for (const metric of loaded.metrics) {
    const definition = metricDefinitions.get(metric.metric_definition_id);
    if (
      !definition ||
      definition.version !== metric.definition_version ||
      definition.hash !== metric.definition_hash ||
      metric.observation_record_ids.some((recordId) => !observed.has(recordId)) ||
      !sameStrings(
        metric.observation_record_ids,
        metric.observations.map((observation) => observation.record_id),
      )
    ) {
      throw new DecisionEvidenceAuthorityError(
        "PINNED_METRIC_EVIDENCE_MISMATCH",
        "Compact metric evidence does not match its pinned definition and observations.",
      );
    }
  }
}

export function verifyMeasurementSnapshotIntegrity(loaded: LoadedMeasurementSnapshot): void {
  const nodes = [
    {
      snapshot: loaded.snapshot,
      quality_assessment: loaded.quality_assessment,
      snapshot_records: loaded.snapshot_records,
      database_record_hashes: loaded.database_record_hashes,
    },
    ...loaded.predecessors,
  ];
  const seen = new Set<string>();

  for (const node of nodes) {
    if (seen.has(node.snapshot.id)) {
      throw new DecisionEvidenceAuthorityError(
        "SNAPSHOT_LINEAGE_CYCLE",
        "Measurement snapshot lineage contains a cycle.",
      );
    }
    seen.add(node.snapshot.id);
    assertSnapshotNode(node);
  }

  for (let index = 0; index < nodes.length; index += 1) {
    const current = nodes[index].snapshot;
    const predecessor = nodes[index + 1]?.snapshot;
    if (current.revision === 1) {
      if (current.replaces_snapshot_id !== null || predecessor) {
        throw new DecisionEvidenceAuthorityError(
          "SNAPSHOT_LINEAGE_INVALID",
          "The first Measurement snapshot revision must terminate the lineage.",
        );
      }
      continue;
    }
    if (
      !predecessor ||
      current.replaces_snapshot_id !== predecessor.id ||
      current.revision !== predecessor.revision + 1 ||
      current.tenant_id !== predecessor.tenant_id ||
      current.business_id !== predecessor.business_id ||
      current.window_from !== predecessor.window_from ||
      current.window_to !== predecessor.window_to
    ) {
      throw new DecisionEvidenceAuthorityError(
        "SNAPSHOT_LINEAGE_INVALID",
        "Measurement snapshot lineage is incomplete or crosses its immutable scope.",
      );
    }
  }
  assertCurrentEvidenceIsPinned(loaded);
}
