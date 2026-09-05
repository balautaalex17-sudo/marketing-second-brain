import { describe, expect, it } from "vitest";

import {
  assessMeasurementQuality,
  canonicalBehavioralEventSchema,
  createMeasurementSnapshot,
  crossTenantLeakFixture,
  duplicateRevenueFixture,
  identityConflictFixture,
  isUseEligible,
  lateCorrectionFixture,
  manualCsvAdapter,
  manualJsonAdapter,
  measurementBundleSchema,
  metricDefinitionSchema,
  metricDriftFixture,
  partialMarginFixture,
  previousWatermarkFixture,
  sha256Canonical,
  sourceConflictFixture,
  unlinkedRefundFixture,
  validMeasurementBundleFixture,
  verifyMeasurementSnapshot,
} from "@/lib/measurement";

const evaluatedAt = "2026-08-29T04:00:00.000Z";
const assessmentOptions = { policyVersion: "measurement-quality-m0.1", evaluatedAt };

describe("Measurement M0 contracts", () => {
  it("accepts the trustworthy fixture and leaves every downstream use eligible", () => {
    const bundle = measurementBundleSchema.parse(validMeasurementBundleFixture);
    const assessment = assessMeasurementQuality(bundle, assessmentOptions);

    expect(assessment.status).toBe("PASS");
    expect(assessment.comparability).toBe("COMPARABLE");
    expect(assessment.issues).toEqual([]);
    expect(assessment.useEligibility.every((entry) => entry.status === "ELIGIBLE")).toBe(true);
  });

  it("binds each watermark to provider plus source identity and rejects duplicate claims", () => {
    const wrongProvider = structuredClone(validMeasurementBundleFixture);
    wrongProvider.sourceWatermarks[0] = {
      ...wrongProvider.sourceWatermarks[0],
      provider: "META",
    };
    const wrongProviderAssessment = assessMeasurementQuality(
      measurementBundleSchema.parse(wrongProvider),
      assessmentOptions,
    );
    expect(wrongProviderAssessment.issues.map((issue) => issue.code)).toContain(
      "SOURCE_WATERMARK_INCOMPLETE",
    );

    const duplicate = structuredClone(validMeasurementBundleFixture);
    duplicate.sourceWatermarks.push({ ...duplicate.sourceWatermarks[0] });
    const duplicateAssessment = assessMeasurementQuality(
      measurementBundleSchema.parse(duplicate),
      assessmentOptions,
    );
    expect(duplicateAssessment.issues.map((issue) => issue.code)).toContain(
      "SOURCE_WATERMARK_CONFLICT",
    );
  });

  it("requires count metrics to choose one source grain", () => {
    const activation = validMeasurementBundleFixture.metricDefinitions.find(
      (definition) => definition.kind === "ACTIVATION",
    );
    expect(activation).toBeDefined();
    expect(() =>
      metricDefinitionSchema.parse({
        ...activation,
        eventNames: ["activation", "qualified_activation"],
      }),
    ).toThrow("exactly one event name or exactly one financial entry kind");
    expect(() =>
      metricDefinitionSchema.parse({
        ...activation,
        eventNames: ["activation"],
        financialEntryKinds: ["REVENUE"],
      }),
    ).toThrow("exactly one event name or exactly one financial entry kind");
  });

  it("keeps contribution margin derived instead of accepting it as a behavioral event", () => {
    const bundle = structuredClone(validMeasurementBundleFixture);
    bundle.events.push(
      canonicalBehavioralEventSchema.parse({
        ...bundle.events[0],
        recordId: "10000000-0000-4000-8000-000000001112",
        source: {
          ...bundle.events[0].source,
          sourceRecordId: "invalid-margin-event",
        },
        idempotencyKey: "invalid-margin-event",
        eventName: "MC-A0-EVT-CONTRIBUTION_MARGIN",
      }),
    );

    const assessment = assessMeasurementQuality(bundle, assessmentOptions);
    expect(assessment.issues.map((issue) => issue.code)).toContain("MARGIN_STORED_AS_EVENT");
    expect(isUseEligible(assessment, "CONTRIBUTION_MARGIN_ANALYSIS")).toBe(false);
  });

  it("blocks duplicate revenue rather than inflating economics", () => {
    const assessment = assessMeasurementQuality(duplicateRevenueFixture(), assessmentOptions);

    expect(assessment.status).toBe("FAIL");
    expect(assessment.issues.map((issue) => issue.code)).toContain("UNRESOLVED_DUPLICATE");
    expect(isUseEligible(assessment, "REVENUE_ANALYSIS")).toBe(false);
    expect(isUseEligible(assessment, "CONTRIBUTION_MARGIN_ANALYSIS")).toBe(false);
  });

  it("allows revenue analysis while incomplete costs fail contribution-margin use closed", () => {
    const assessment = assessMeasurementQuality(partialMarginFixture(), assessmentOptions);

    expect(assessment.issues.map((issue) => issue.code)).toContain("FINANCIAL_COVERAGE_INCOMPLETE");
    expect(isUseEligible(assessment, "REVENUE_ANALYSIS")).toBe(true);
    expect(isUseEligible(assessment, "CONTRIBUTION_MARGIN_ANALYSIS")).toBe(false);
  });

  it("blocks identity-dependent analysis without blocking independently verified revenue", () => {
    const assessment = assessMeasurementQuality(identityConflictFixture(), assessmentOptions);

    expect(assessment.issues.map((issue) => issue.code)).toContain("IDENTITY_RESOLUTION_CONFLICT");
    expect(isUseEligible(assessment, "RETENTION_ANALYSIS")).toBe(false);
    expect(isUseEligible(assessment, "REVENUE_ANALYSIS")).toBe(true);
  });

  it("rejects cross-tenant records, source conflicts, unlinked refunds, and metric drift", () => {
    const cases = [
      [crossTenantLeakFixture(), "OWNERSHIP_MISMATCH"],
      [sourceConflictFixture(), "DUPLICATE_STATUS_UNRELIABLE"],
      [unlinkedRefundFixture(), "INVALID_CORRECTION_LINEAGE"],
      [metricDriftFixture(), "METRIC_DEFINITION_VERSION_CONFLICT"],
    ] as const;

    for (const [bundle, expectedCode] of cases) {
      const assessment = assessMeasurementQuality(bundle, assessmentOptions);
      expect(assessment.status).toBe("FAIL");
      expect(assessment.issues.map((issue) => issue.code)).toContain(expectedCode);
    }
  });

  it("accepts late corrections only with explicit partial comparability", () => {
    const assessment = assessMeasurementQuality(lateCorrectionFixture(), {
      ...assessmentOptions,
      previousWatermarks: [previousWatermarkFixture],
    });

    expect(assessment.status).toBe("PARTIAL");
    expect(assessment.comparability).toBe("PARTIAL");
    expect(assessment.issues).toMatchObject([
      { code: "LATE_RECORD_INCLUDED", severity: "WARNING" },
    ]);
  });

  it("blocks foreign-currency economics when exchange-rate provenance is missing", () => {
    const bundle = structuredClone(validMeasurementBundleFixture);
    bundle.financialEntries[0] = {
      ...bundle.financialEntries[0],
      currency: "USD",
      exchangeRate: undefined,
    };
    const assessment = assessMeasurementQuality(
      measurementBundleSchema.parse(bundle),
      assessmentOptions,
    );

    expect(assessment.issues.map((issue) => issue.code)).toContain("EXCHANGE_RATE_MISSING");
    expect(isUseEligible(assessment, "REVENUE_ANALYSIS")).toBe(false);
  });
});

describe("Measurement M0 manual adapters", () => {
  it("parses quoted CSV-shaped event data without provider-specific core fields", () => {
    const csv = [
      "record_type,record_id,tenant_id,business_id,provider,source_identity,source_record_id,payload_version,idempotency_key,occurred_at,received_at,duplicate_status,lineage_kind,event_name,customer_id,properties_json,metadata_json",
      'BEHAVIORAL_EVENT,10000000-0000-4000-8000-000000009001,10000000-0000-4000-8000-000000000001,10000000-0000-4000-8000-000000000002,MANUAL,manual-csv,event-1,1,event-1,2026-08-29T01:00:00.000Z,2026-08-29T01:00:01.000Z,UNIQUE,ORIGINAL,MC-A0-EVT-SIGNUP,customer-1,"{""plan"":""pro""}","{""fixture"":true}"',
    ].join("\n");

    const result = manualCsvAdapter.adapt(csv);
    expect(result.rejected).toEqual([]);
    expect(result.events).toMatchObject([
      {
        eventName: "MC-A0-EVT-SIGNUP",
        properties: { plan: "pro" },
        source: { provider: "MANUAL", sourceIdentity: "manual-csv" },
      },
    ]);
  });

  it("keeps malformed manual rows in staging rejection instead of canonical output", () => {
    const input = [
      {
        record_type: "BEHAVIORAL_EVENT",
        record_id: "10000000-0000-4000-8000-000000009003",
        tenant_id: "10000000-0000-4000-8000-000000000001",
        business_id: "10000000-0000-4000-8000-000000000002",
        provider: "MANUAL",
        source_identity: "manual-json",
        source_record_id: "event-3",
        idempotency_key: "event-3",
        occurred_at: "2026-08-29T01:00:00.000Z",
        received_at: "2026-08-29T01:00:01.000Z",
        duplicate_status: "UNIQUE",
        lineage_kind: "ORIGINAL",
        event_name: "MC-A0-EVT-SIGNUP",
      },
      null,
      {
        record_type: "FINANCIAL_ENTRY",
        record_id: "10000000-0000-4000-8000-000000009002",
        tenant_id: "10000000-0000-4000-8000-000000000001",
        business_id: "10000000-0000-4000-8000-000000000002",
        provider: "MANUAL",
        source_identity: "manual-json",
        source_record_id: "cost-1",
        idempotency_key: "cost-1",
        occurred_at: "2026-08-29T01:00:00.000Z",
        received_at: "2026-08-29T01:00:01.000Z",
        duplicate_status: "UNIQUE",
        lineage_kind: "ORIGINAL",
        entry_kind: "COST",
        amount_minor: 500,
        currency: "EUR",
      },
    ];

    const result = manualJsonAdapter.adapt(input);
    expect(result.events).toHaveLength(1);
    expect(result.financialEntries).toEqual([]);
    expect(result.rejected).toHaveLength(2);
    expect(result.rejected.map((entry) => entry.rowNumber)).toEqual([2, 3]);
    expect(result.rejected[1].issues.join(" ")).toContain("cost category");
  });
});

describe("Measurement M0 immutable snapshots", () => {
  it("hashes object keys deterministically", () => {
    expect(sha256Canonical({ b: 2, a: 1 })).toBe(sha256Canonical({ a: 1, b: 2 }));
  });

  it("pins records and verifies the snapshot without depending on input array order", () => {
    const quality = assessMeasurementQuality(validMeasurementBundleFixture, assessmentOptions);
    const input = {
      snapshotId: "10000000-0000-4000-8000-000000009101",
      revision: 1,
      effectiveAt: "2026-08-29T00:05:00.000Z",
      createdAt: evaluatedAt,
      qualityAssessment: quality,
    } as const;
    const first = createMeasurementSnapshot({ ...input, bundle: validMeasurementBundleFixture });
    const reorderedBundle = structuredClone(validMeasurementBundleFixture);
    reorderedBundle.events.reverse();
    reorderedBundle.financialEntries.reverse();
    reorderedBundle.metricDefinitions.reverse();
    const second = createMeasurementSnapshot({ ...input, bundle: reorderedBundle });

    expect(first.contentHash).toMatch(/^[a-f0-9]{64}$/);
    expect(second.contentHash).toBe(first.contentHash);
    expect(verifyMeasurementSnapshot(first)).toBe(true);
    expect(verifyMeasurementSnapshot({ ...first, revision: 2 })).toBe(false);
  });

  it("requires replacement lineage for every snapshot revision after the first", () => {
    const quality = assessMeasurementQuality(validMeasurementBundleFixture, assessmentOptions);
    expect(() =>
      createMeasurementSnapshot({
        snapshotId: "10000000-0000-4000-8000-000000009102",
        revision: 2,
        effectiveAt: "2026-08-29T02:05:00.000Z",
        createdAt: evaluatedAt,
        bundle: validMeasurementBundleFixture,
        qualityAssessment: quality,
      }),
    ).toThrow("must identify the snapshot it replaces");
  });
});
