import { describe, expect, it } from "vitest";

import type { OperationalEvent, OperationalSignal } from "@/lib/observability";
import {
  deriveOperationalSloCounters,
  evaluateOperationalSlos,
  operationalDataClassification,
  operationalObservabilitySchemaVersion,
  projectConnectorHealthStatus,
  projectContextBuildStatus,
  projectDiagnosticianStatus,
  projectMeasurementImportStatus,
  projectQueueWorkerStatus,
  projectSnapshotStatus,
  projectTenantAccessDenialStatus,
} from "@/lib/observability";

function event(signal: OperationalSignal, index: number): OperationalEvent {
  return {
    schema_version: operationalObservabilitySchemaVersion,
    event_id: `obs_evt_${String(index).padStart(16, "0")}`,
    occurred_at: "2026-08-30T10:00:00.000Z",
    data_classification: operationalDataClassification,
    signal,
  };
}

describe("deterministic operational SLOs", () => {
  it("evaluates exact integer thresholds without floating-point comparisons", () => {
    const evaluation = evaluateOperationalSlos({
      contextBuildAttempts: 100,
      contextBuildSuccesses: 99,
      measurementImportsEvaluated: 20,
      measurementImportFailures: 1,
      sourcesObserved: 20,
      staleSources: 2,
      workerRunsCompleted: 10,
      workerRunsRetried: 2,
      snapshotChecks: 10,
      snapshotReproducibilityFailures: 1,
      authorizationDecisionsObserved: 100,
      crossTenantDenials: 1,
      diagnosesAttempted: 10,
      diagnosesBlockedByBadData: 1,
    });

    expect(evaluation.results).toEqual([
      expect.objectContaining({ id: "CONTEXT_BUILD_SUCCESS", status: "MET", actualPpm: 990_000 }),
      expect.objectContaining({
        id: "MEASUREMENT_IMPORT_FAILURE",
        status: "MET",
        actualPpm: 50_000,
      }),
      expect.objectContaining({ id: "STALE_SOURCE", status: "BREACHED", actualPpm: 100_000 }),
      expect.objectContaining({ id: "WORKER_RETRY", status: "BREACHED", actualPpm: 200_000 }),
      expect.objectContaining({
        id: "SNAPSHOT_REPRODUCIBILITY_FAILURE",
        status: "BREACHED",
      }),
      expect.objectContaining({ id: "CROSS_TENANT_DENIAL", status: "BREACHED", actualCount: 1 }),
      expect.objectContaining({
        id: "DIAGNOSIS_BAD_DATA_BLOCK",
        status: "MET",
        actualPpm: 100_000,
      }),
    ]);
    expect(evaluation.summary).toEqual({ MET: 3, BREACHED: 4, NO_DATA: 0 });
  });

  it("reports NO_DATA instead of pretending missing observation coverage met an SLO", () => {
    const evaluation = evaluateOperationalSlos({
      contextBuildAttempts: 0,
      contextBuildSuccesses: 0,
      measurementImportsEvaluated: 0,
      measurementImportFailures: 0,
      sourcesObserved: 0,
      staleSources: 0,
      workerRunsCompleted: 0,
      workerRunsRetried: 0,
      snapshotChecks: 0,
      snapshotReproducibilityFailures: 0,
      authorizationDecisionsObserved: 0,
      crossTenantDenials: 0,
      diagnosesAttempted: 0,
      diagnosesBlockedByBadData: 0,
    });

    expect(evaluation.summary).toEqual({ MET: 0, BREACHED: 0, NO_DATA: 7 });
  });

  it("rejects internally impossible counters", () => {
    expect(() =>
      evaluateOperationalSlos({
        contextBuildAttempts: 1,
        contextBuildSuccesses: 2,
        measurementImportsEvaluated: 0,
        measurementImportFailures: 0,
        sourcesObserved: 0,
        staleSources: 0,
        workerRunsCompleted: 0,
        workerRunsRetried: 0,
        snapshotChecks: 0,
        snapshotReproducibilityFailures: 0,
        authorizationDecisionsObserved: 0,
        crossTenantDenials: 0,
        diagnosesAttempted: 0,
        diagnosesBlockedByBadData: 0,
      }),
    ).toThrow(/cannot exceed/u);
  });

  it("derives all required SLO counters from safe terminal events", () => {
    const events = [
      event(
        projectContextBuildStatus({
          status: "SUCCEEDED",
          durationMs: 10,
          includedRecordCount: 2,
          omittedRecordCount: 0,
          routePlanState: "MATCHED",
        }),
        1,
      ),
      event(
        projectContextBuildStatus({
          status: "BLOCKED",
          durationMs: 12,
          includedRecordCount: 0,
          omittedRecordCount: 2,
          routePlanState: "MISSING",
          reasonCode: "ROUTE_PLAN_MISSING",
        }),
        2,
      ),
      event(
        projectMeasurementImportStatus({
          status: "COMMITTED",
          rowCount: 1,
          acceptedCount: 1,
          rejectedCount: 0,
          committedCount: 1,
          duplicateCount: 0,
        }),
        3,
      ),
      event(
        projectMeasurementImportStatus({
          status: "FAILED",
          rowCount: 1,
          acceptedCount: 0,
          rejectedCount: 1,
          committedCount: 0,
          duplicateCount: 0,
          errorCode: "ALL_ROWS_REJECTED",
        }),
        4,
      ),
      event(
        projectConnectorHealthStatus({
          status: "HEALTHY",
          authenticationState: "AUTHENTICATED",
          rateLimitState: "AVAILABLE",
          schemaDriftState: "STABLE",
          watermarkStatus: "COMPLETE",
          reconciliationStatus: "MATCH",
        }),
        5,
      ),
      event(
        projectConnectorHealthStatus({
          status: "DEGRADED",
          authenticationState: "AUTHENTICATED",
          rateLimitState: "AVAILABLE",
          schemaDriftState: "STABLE",
          watermarkStatus: "STALE",
          reconciliationStatus: "MATCH",
          issueCodes: ["SOURCE_STALE"],
        }),
        6,
      ),
      event(
        projectQueueWorkerStatus({
          outcome: "COMPLETED",
          queueLagMs: 5,
          lagThresholdMs: 100,
          retryCount: 0,
          maxRetries: 2,
        }),
        7,
      ),
      event(
        projectQueueWorkerStatus({
          outcome: "COMPLETED",
          queueLagMs: 5,
          lagThresholdMs: 100,
          retryCount: 1,
          maxRetries: 2,
        }),
        8,
      ),
      event(projectSnapshotStatus({ status: "VERIFIED", revision: 1, recordCount: 2 }), 9),
      event(
        projectSnapshotStatus({
          status: "REPRODUCIBILITY_FAILED",
          revision: 2,
          recordCount: 2,
          reasonCode: "SNAPSHOT_HASH_MISMATCH",
        }),
        10,
      ),
      event(
        projectTenantAccessDenialStatus({
          boundary: "DATABASE_RLS",
          attemptedOperation: "READ",
          reasonCode: "CROSS_TENANT_SCOPE_DENIED",
        }),
        11,
      ),
      event(
        projectTenantAccessDenialStatus({
          boundary: "SERVER_AUTHORIZATION",
          attemptedOperation: "READ",
          reasonCode: "AUTHENTICATION_REQUIRED",
        }),
        16,
      ),
      event(projectDiagnosticianStatus({ status: "DIAGNOSIS_AVAILABLE" }), 12),
      event(
        projectDiagnosticianStatus({
          status: "NEEDS_TRACKING_FIX",
          reasonCodes: ["TRACKING_BROKEN"],
        }),
        13,
      ),
      event(
        projectContextBuildStatus({
          status: "STARTED",
          durationMs: 0,
          includedRecordCount: 0,
          omittedRecordCount: 0,
          routePlanState: "NOT_APPLICABLE",
        }),
        14,
      ),
      event(projectDiagnosticianStatus({ status: "STARTED" }), 15),
    ];

    expect(deriveOperationalSloCounters(events, { authorizationDecisionsObserved: 100 })).toEqual({
      contextBuildAttempts: 2,
      contextBuildSuccesses: 1,
      measurementImportsEvaluated: 2,
      measurementImportFailures: 1,
      sourcesObserved: 2,
      staleSources: 1,
      workerRunsCompleted: 2,
      workerRunsRetried: 1,
      snapshotChecks: 2,
      snapshotReproducibilityFailures: 1,
      authorizationDecisionsObserved: 100,
      crossTenantDenials: 1,
      diagnosesAttempted: 2,
      diagnosesBlockedByBadData: 1,
    });
  });
});
