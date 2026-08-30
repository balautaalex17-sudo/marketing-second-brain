import { describe, expect, it } from "vitest";

import {
  projectConnectorHealthStatus,
  projectDiagnosticianStatus,
  projectLedgerTransitionStatus,
  projectMeasurementImportStatus,
  projectQualityBlockerStatus,
  projectQueueWorkerStatus,
  projectRoutePlanMismatchStatus,
  projectSnapshotStatus,
  projectWebsiteIngestionStatus,
} from "@/lib/observability";

describe("operational status projections", () => {
  it("projects website ingestion and Measurement import counts without private rows", () => {
    expect(
      projectWebsiteIngestionStatus({
        status: "SUCCEEDED",
        pagesPlanned: 5,
        pagesProcessed: 5,
        candidatesStaged: 3,
        retryCount: 1,
        queueLagMs: 120,
        durationMs: 800,
      }),
    ).toMatchObject({ event_kind: "WEBSITE_INGESTION", status: "SUCCEEDED", retry_count: 1 });

    expect(
      projectMeasurementImportStatus({
        status: "COMMITTED",
        rowCount: 10,
        acceptedCount: 8,
        rejectedCount: 2,
        committedCount: 7,
        duplicateCount: 1,
      }),
    ).toMatchObject({ event_kind: "MEASUREMENT_IMPORT", status: "COMMITTED", row_count: 10 });
  });

  it("rejects invalid count and code combinations", () => {
    expect(() =>
      projectWebsiteIngestionStatus({
        status: "FAILED",
        pagesPlanned: 1,
        pagesProcessed: 2,
        candidatesStaged: 0,
        retryCount: 0,
      }),
    ).toThrow();
    expect(() =>
      projectMeasurementImportStatus({
        status: "FAILED",
        rowCount: 1,
        acceptedCount: 0,
        rejectedCount: 1,
        committedCount: 0,
        duplicateCount: 0,
        errorCode: "a raw error message",
      }),
    ).toThrow(/stable uppercase operational code/u);
  });

  it("projects route mismatches with hashes and controlled dimensions only", () => {
    expect(
      projectRoutePlanMismatchStatus({
        mismatchDimensions: ["ROUTE_PLAN_HASH", "ROUTE_IDS", "ROUTE_IDS"],
        expectedRoutePlanHash: "a".repeat(64),
        presentedRoutePlanHash: "b".repeat(64),
      }),
    ).toEqual({
      event_kind: "ROUTE_PLAN_MISMATCH",
      status: "MISMATCH_REJECTED",
      mismatch_dimensions: ["ROUTE_IDS", "ROUTE_PLAN_HASH"],
      expected_route_plan_hash: "a".repeat(64),
      presented_route_plan_hash: "b".repeat(64),
    });
  });

  it("projects quality blockers and snapshot reproducibility failures", () => {
    expect(
      projectQualityBlockerStatus({
        affectedUse: "GROWTH_DIAGNOSIS",
        status: "BLOCKED",
        reasonCodes: ["SOURCE_WATERMARK_INCOMPLETE", "METRIC_DEFINITION_MISSING"],
      }),
    ).toMatchObject({ blocker_count: 2, status: "BLOCKED" });

    expect(
      projectSnapshotStatus({
        status: "REPRODUCIBILITY_FAILED",
        revision: 2,
        recordCount: 12,
        reasonCode: "SNAPSHOT_HASH_MISMATCH",
      }),
    ).toMatchObject({ status: "REPRODUCIBILITY_FAILED", hash_algorithm: "SHA-256" });
  });

  it("derives the bad-data diagnosis flag only for explicit data blockers", () => {
    expect(
      projectDiagnosticianStatus({
        status: "NEEDS_TRACKING_FIX",
        reasonCodes: ["SOURCE_WATERMARK_INCOMPLETE"],
      }).bad_data_blocked,
    ).toBe(true);
    expect(projectDiagnosticianStatus({ status: "NEEDS_CUSTOMER_RESEARCH" }).bad_data_blocked).toBe(
      false,
    );
  });

  it("projects applied and rejected Experiment Ledger transitions", () => {
    expect(
      projectLedgerTransitionStatus({
        fromState: "DRAFT",
        toState: "READY_FOR_REVIEW",
        applied: true,
      }),
    ).toMatchObject({ status: "APPLIED" });
    expect(
      projectLedgerTransitionStatus({
        fromState: "RUNNING",
        toState: "ANALYZED",
        applied: false,
        rejectionCode: "INVALID_TRANSITION",
      }),
    ).toMatchObject({ status: "REJECTED", reason_code: "INVALID_TRANSITION" });
  });

  it("projects connector health from safe codes instead of provider messages", () => {
    expect(
      projectConnectorHealthStatus({
        status: "DEGRADED",
        authenticationState: "AUTHENTICATED",
        rateLimitState: "LIMITED",
        schemaDriftState: "STABLE",
        watermarkStatus: "STALE",
        reconciliationStatus: "MATCH",
        issueCodes: ["RATE_LIMITED", "SOURCE_STALE"],
      }),
    ).toMatchObject({ status: "DEGRADED", watermark_status: "STALE" });
  });

  it("derives queue lag, retry, completion, and exhaustion states deterministically", () => {
    expect(
      projectQueueWorkerStatus({
        outcome: "PENDING",
        queueLagMs: 101,
        lagThresholdMs: 100,
        retryCount: 0,
        maxRetries: 2,
      }).status,
    ).toBe("LAGGING");
    expect(
      projectQueueWorkerStatus({
        outcome: "PENDING",
        queueLagMs: 50,
        lagThresholdMs: 100,
        retryCount: 1,
        maxRetries: 2,
        retryAfterMs: 500,
      }).status,
    ).toBe("RETRYING");
    expect(
      projectQueueWorkerStatus({
        outcome: "EXHAUSTED",
        queueLagMs: 50,
        lagThresholdMs: 100,
        retryCount: 2,
        maxRetries: 2,
        reasonCode: "RETRY_LIMIT_REACHED",
      }).status,
    ).toBe("EXHAUSTED");
  });
});
