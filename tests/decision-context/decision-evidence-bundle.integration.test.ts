import { describe, expect, it } from "vitest";

import { createDecisionEvidenceBuilder } from "../../lib/decision-context/v0/builder";
import { DecisionEvidenceAuthorityError } from "../../lib/decision-context/v0/contract";

import {
  baseInput,
  businessId,
  makeMeasurement,
  makePorts,
  otherBusinessId,
  otherTenantId,
  snapshotId,
  tenantId,
} from "./fixtures";

async function authorityCode(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
    return undefined;
  } catch (error) {
    return error instanceof DecisionEvidenceAuthorityError ? error.code : undefined;
  }
}

describe("decision evidence server-flow integration", () => {
  it("constructs a same-business bundle in the required authority order", async () => {
    const calls: string[] = [];
    const bundle = await createDecisionEvidenceBuilder(makePorts({ calls })).build(baseInput);

    expect(calls).toEqual(["authenticate", "access", "product", "measurement"]);
    expect(bundle.tenant_id).toBe(tenantId);
    expect(bundle.business_id).toBe(businessId);
    expect(bundle.measurement.snapshot_id).toBe(snapshotId);
    expect(bundle.measurement.snapshot_hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("denies a snapshot from the wrong business in the same tenant", async () => {
    const measurement = makeMeasurement({ business: otherBusinessId });

    await expect(
      authorityCode(createDecisionEvidenceBuilder(makePorts({ measurement })).build(baseInput)),
    ).resolves.toBe("MEASUREMENT_BUSINESS_MISMATCH");
  });

  it("denies a cross-tenant snapshot", async () => {
    const measurement = makeMeasurement({ tenant: otherTenantId });

    await expect(
      authorityCode(createDecisionEvidenceBuilder(makePorts({ measurement })).build(baseInput)),
    ).resolves.toBe("MEASUREMENT_TENANT_MISMATCH");
  });

  it("denies a tampered snapshot hash", async () => {
    const valid = makeMeasurement();
    const measurement = {
      ...valid,
      snapshot: { ...valid.snapshot, content_hash: "f".repeat(64) },
    };

    await expect(
      authorityCode(createDecisionEvidenceBuilder(makePorts({ measurement })).build(baseInput)),
    ).resolves.toBe("SNAPSHOT_HASH_MISMATCH");
  });

  it("denies an invalid snapshot hash algorithm returned by a runtime port", async () => {
    const valid = makeMeasurement();
    const measurement = {
      ...valid,
      snapshot: { ...valid.snapshot, content_hash_algorithm: "MD5" as never },
    };

    await expect(
      authorityCode(createDecisionEvidenceBuilder(makePorts({ measurement })).build(baseInput)),
    ).resolves.toBe("MEASUREMENT_RUNTIME_SCHEMA_INVALID");
  });

  it("denies a source row whose exact database hash differs from its immutable pin", async () => {
    const valid = makeMeasurement();
    const measurement = {
      ...valid,
      database_record_hashes: valid.database_record_hashes.map((record, index) =>
        index === 0 ? { ...record, record_hash: "f".repeat(64) } : record,
      ),
    };

    await expect(
      authorityCode(createDecisionEvidenceBuilder(makePorts({ measurement })).build(baseInput)),
    ).resolves.toBe("PINNED_MEASUREMENT_RECORD_HASH_MISMATCH");
  });

  it("fails closed when an exact requested snapshot is absent or hidden by RLS", async () => {
    await expect(
      authorityCode(
        createDecisionEvidenceBuilder(makePorts({ measurement: null })).build(baseInput),
      ),
    ).resolves.toBe("MEASUREMENT_SNAPSHOT_NOT_FOUND_OR_DENIED");
  });

  it("fails closed when a loader returns a different snapshot ID", async () => {
    const measurement = makeMeasurement({
      snapshot: "10000000-0000-4000-8000-000000000099",
    });

    await expect(
      authorityCode(createDecisionEvidenceBuilder(makePorts({ measurement })).build(baseInput)),
    ).resolves.toBe("MEASUREMENT_SNAPSHOT_ID_MISMATCH");
  });

  it("accepts a complete immutable snapshot revision chain", async () => {
    const predecessor = makeMeasurement();
    const current = makeMeasurement({
      snapshot: "10000000-0000-4000-8000-000000000020",
      revision: 2,
      replacesSnapshotId: predecessor.snapshot.id,
      eventHash: "6".repeat(64),
      predecessor: {
        snapshot: predecessor.snapshot,
        quality_assessment: predecessor.quality_assessment,
        snapshot_records: predecessor.snapshot_records,
        database_record_hashes: predecessor.database_record_hashes,
      },
    });
    const bundle = await createDecisionEvidenceBuilder(makePorts({ measurement: current })).build({
      ...baseInput,
      measurementSnapshotId: current.snapshot.id,
    });

    expect(bundle.measurement.window?.revision).toBe(2);
  });

  it("denies an incomplete immutable snapshot revision chain", async () => {
    const current = makeMeasurement({
      snapshot: "10000000-0000-4000-8000-000000000020",
      revision: 2,
      replacesSnapshotId: snapshotId,
    });

    await expect(
      authorityCode(
        createDecisionEvidenceBuilder(makePorts({ measurement: current })).build({
          ...baseInput,
          measurementSnapshotId: current.snapshot.id,
        }),
      ),
    ).resolves.toBe("SNAPSHOT_LINEAGE_INVALID");
  });

  it("stops before private reads when business access is denied", async () => {
    const calls: string[] = [];

    await expect(
      authorityCode(
        createDecisionEvidenceBuilder(makePorts({ allowed: false, calls })).build(baseInput),
      ),
    ).resolves.toBe("BUSINESS_ACCESS_DENIED");
    expect(calls).toEqual(["authenticate", "access"]);
  });
});
