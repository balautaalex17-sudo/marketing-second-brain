import { createHash } from "node:crypto";

import { z } from "zod";

import {
  boundedOperationalDuration,
  asBestEffortOperationalReporter,
  operationalErrorCode,
  projectSnapshotStatus,
  reportOperationally,
  type OperationalReporter,
} from "@/lib/observability";

import type { MeasurementBundle } from "./contracts";
import type { QualityAssessment } from "./quality";

export interface MeasurementSnapshotReference {
  readonly id: string;
  readonly version?: number;
  readonly contentHash: string;
}

export interface MeasurementSnapshot {
  readonly schemaVersion: "measurement.snapshot.m0.1";
  readonly snapshotId: string;
  readonly tenantId: string;
  readonly businessId: string;
  readonly revision: number;
  readonly effectiveAt: string;
  readonly createdAt: string;
  readonly replacesSnapshotId?: string;
  readonly behavioralEvents: readonly MeasurementSnapshotReference[];
  readonly financialEntries: readonly MeasurementSnapshotReference[];
  readonly metricDefinitions: readonly MeasurementSnapshotReference[];
  readonly identityResolutions: readonly MeasurementSnapshotReference[];
  readonly attributionClaims: readonly MeasurementSnapshotReference[];
  readonly sourceWatermarks: MeasurementBundle["sourceWatermarks"];
  readonly financialCoverage: MeasurementBundle["financialCoverage"];
  readonly qualityAssessment: QualityAssessment;
  readonly comparability: QualityAssessment["comparability"];
  readonly contentHashAlgorithm: "SHA-256";
  readonly contentHash: string;
}

export interface CreateMeasurementSnapshotInput {
  readonly snapshotId: string;
  readonly revision: number;
  readonly effectiveAt: string;
  readonly createdAt: string;
  readonly replacesSnapshotId?: string;
  readonly bundle: MeasurementBundle;
  readonly qualityAssessment: QualityAssessment;
}

export interface MeasurementSnapshotObservabilityDependencies {
  readonly operationalReporter?: OperationalReporter;
  readonly clockMs?: () => number;
}

function normalizeCanonicalValue(value: unknown, seen: WeakSet<object>): unknown {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value))
      throw new Error("Canonical JSON cannot contain non-finite numbers.");
    return value;
  }
  if (value === undefined) return undefined;
  if (Array.isArray(value)) {
    return value.map((item) => normalizeCanonicalValue(item, seen) ?? null);
  }
  if (typeof value !== "object") {
    throw new Error(`Canonical JSON cannot contain ${typeof value} values.`);
  }
  if (seen.has(value)) throw new Error("Canonical JSON cannot contain cycles.");
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new Error("Canonical JSON accepts plain objects only.");
  }

  seen.add(value);
  const record = value as Readonly<Record<string, unknown>>;
  const normalized: Record<string, unknown> = {};
  for (const key of Object.keys(record).sort((left, right) => left.localeCompare(right))) {
    const next = normalizeCanonicalValue(record[key], seen);
    if (next !== undefined) normalized[key] = next;
  }
  seen.delete(value);
  return normalized;
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(normalizeCanonicalValue(value, new WeakSet()));
}

export function sha256Canonical(value: unknown): string {
  return createHash("sha256").update(canonicalJson(value)).digest("hex");
}

function sortedReferences(
  records: readonly Readonly<Record<string, unknown>>[],
  idField: string,
  versionField?: string,
): readonly MeasurementSnapshotReference[] {
  return records
    .map((record) => ({
      id: String(record[idField]),
      ...(versionField && typeof record[versionField] === "number"
        ? { version: record[versionField] as number }
        : {}),
      contentHash: sha256Canonical(record),
    }))
    .sort((left, right) => left.id.localeCompare(right.id));
}

export function createMeasurementSnapshot(
  input: CreateMeasurementSnapshotInput,
): MeasurementSnapshot {
  z.uuid().parse(input.snapshotId);
  z.iso.datetime().parse(input.effectiveAt);
  z.iso.datetime().parse(input.createdAt);
  if (!Number.isInteger(input.revision) || input.revision < 1) {
    throw new Error("Snapshot revision must be a positive integer.");
  }
  if (input.revision === 1 && input.replacesSnapshotId) {
    throw new Error("The first snapshot revision cannot replace another snapshot.");
  }
  if (input.revision > 1 && !input.replacesSnapshotId) {
    throw new Error("A later snapshot revision must identify the snapshot it replaces.");
  }
  if (input.replacesSnapshotId) z.uuid().parse(input.replacesSnapshotId);
  if (
    input.qualityAssessment.tenantId !== input.bundle.tenantId ||
    input.qualityAssessment.businessId !== input.bundle.businessId
  ) {
    throw new Error("Quality assessment ownership must match the measurement bundle.");
  }

  const snapshotWithoutHash = {
    schemaVersion: "measurement.snapshot.m0.1" as const,
    snapshotId: input.snapshotId,
    tenantId: input.bundle.tenantId,
    businessId: input.bundle.businessId,
    revision: input.revision,
    effectiveAt: input.effectiveAt,
    createdAt: input.createdAt,
    ...(input.replacesSnapshotId ? { replacesSnapshotId: input.replacesSnapshotId } : {}),
    behavioralEvents: sortedReferences(input.bundle.events, "recordId"),
    financialEntries: sortedReferences(input.bundle.financialEntries, "recordId"),
    metricDefinitions: sortedReferences(input.bundle.metricDefinitions, "definitionId", "version"),
    identityResolutions: sortedReferences(
      input.bundle.identityResolutions,
      "resolutionId",
      "version",
    ),
    attributionClaims: sortedReferences(input.bundle.attributionClaims, "claimId"),
    sourceWatermarks: [...input.bundle.sourceWatermarks].sort(
      (left, right) =>
        left.provider.localeCompare(right.provider) ||
        left.sourceIdentity.localeCompare(right.sourceIdentity),
    ),
    financialCoverage: [...input.bundle.financialCoverage].sort((left, right) =>
      left.definitionId.localeCompare(right.definitionId),
    ),
    qualityAssessment: input.qualityAssessment,
    comparability: input.qualityAssessment.comparability,
    contentHashAlgorithm: "SHA-256" as const,
  };

  return {
    ...snapshotWithoutHash,
    contentHash: sha256Canonical(snapshotWithoutHash),
  };
}

export function verifyMeasurementSnapshot(snapshot: MeasurementSnapshot): boolean {
  const { contentHash, ...snapshotWithoutHash } = snapshot;
  return contentHash === sha256Canonical(snapshotWithoutHash);
}

function snapshotRecordCount(
  snapshot: Pick<
    MeasurementSnapshot,
    | "behavioralEvents"
    | "financialEntries"
    | "metricDefinitions"
    | "identityResolutions"
    | "attributionClaims"
  >,
): number {
  return (
    snapshot.behavioralEvents.length +
    snapshot.financialEntries.length +
    snapshot.metricDefinitions.length +
    snapshot.identityResolutions.length +
    snapshot.attributionClaims.length
  );
}

/** Async integration adapter; the pure snapshot constructor remains deterministic and reusable. */
export async function createObservedMeasurementSnapshot(
  input: CreateMeasurementSnapshotInput,
  dependencies: MeasurementSnapshotObservabilityDependencies = {},
): Promise<MeasurementSnapshot> {
  const reporter = asBestEffortOperationalReporter(dependencies.operationalReporter);
  const clockMs = dependencies.clockMs ?? Date.now;
  const startedAtMs = clockMs();
  const correlationReference = `measurement-snapshot:${input.bundle.businessId}:${input.snapshotId}`;
  const scope = { tenantId: input.bundle.tenantId, businessId: input.bundle.businessId };
  const qualityHash = sha256Canonical(input.qualityAssessment);
  const plannedRecordCount =
    input.bundle.events.length +
    input.bundle.financialEntries.length +
    input.bundle.metricDefinitions.length +
    input.bundle.identityResolutions.length +
    input.bundle.attributionClaims.length;
  await reportOperationally(reporter, () => ({
    correlationReference,
    stage: "CREATE_SNAPSHOT",
    scope,
    versionRefs: ["measurement.snapshot.m0.1", input.qualityAssessment.policyVersion],
    artifactHashes: [qualityHash],
    signal: projectSnapshotStatus({
      status: "CREATING",
      revision: input.revision,
      recordCount: plannedRecordCount,
    }),
  }));
  try {
    const snapshot = createMeasurementSnapshot(input);
    await reportOperationally(reporter, () => ({
      correlationReference,
      stage: "TERMINAL",
      scope,
      versionRefs: [snapshot.schemaVersion, input.qualityAssessment.policyVersion],
      artifactHashes: [qualityHash, snapshot.contentHash],
      signal: projectSnapshotStatus({
        status: "CREATED",
        revision: snapshot.revision,
        recordCount: snapshotRecordCount(snapshot),
        durationMs: boundedOperationalDuration(startedAtMs, clockMs()),
      }),
    }));
    return snapshot;
  } catch (error) {
    await reportOperationally(reporter, () => ({
      correlationReference,
      stage: "TERMINAL",
      scope,
      versionRefs: ["measurement.snapshot.m0.1", input.qualityAssessment.policyVersion],
      artifactHashes: [qualityHash],
      signal: projectSnapshotStatus({
        status: "BLOCKED",
        revision: input.revision,
        recordCount: plannedRecordCount,
        reasonCode: operationalErrorCode(error, "SNAPSHOT_CREATION_BLOCKED"),
      }),
    }));
    throw error;
  }
}

export async function verifyObservedMeasurementSnapshot(
  snapshot: MeasurementSnapshot,
  dependencies: MeasurementSnapshotObservabilityDependencies = {},
): Promise<boolean> {
  const reporter = asBestEffortOperationalReporter(dependencies.operationalReporter);
  const clockMs = dependencies.clockMs ?? Date.now;
  const startedAtMs = clockMs();
  const correlationReference = `measurement-snapshot:${snapshot.businessId}:${snapshot.snapshotId}`;
  const scope = { tenantId: snapshot.tenantId, businessId: snapshot.businessId };
  await reportOperationally(reporter, () => ({
    correlationReference,
    stage: "VERIFY_SNAPSHOT",
    scope,
    versionRefs: [snapshot.schemaVersion],
    artifactHashes: [snapshot.contentHash],
    signal: projectSnapshotStatus({
      status: "VERIFYING",
      revision: snapshot.revision,
      recordCount: snapshotRecordCount(snapshot),
    }),
  }));
  const valid = verifyMeasurementSnapshot(snapshot);
  await reportOperationally(reporter, () => ({
    correlationReference,
    stage: "TERMINAL",
    scope,
    versionRefs: [snapshot.schemaVersion],
    artifactHashes: [snapshot.contentHash],
    signal: projectSnapshotStatus({
      status: valid ? "VERIFIED" : "REPRODUCIBILITY_FAILED",
      revision: snapshot.revision,
      recordCount: snapshotRecordCount(snapshot),
      durationMs: boundedOperationalDuration(startedAtMs, clockMs()),
      ...(valid ? {} : { reasonCode: "SNAPSHOT_HASH_MISMATCH" }),
    }),
  }));
  return valid;
}
