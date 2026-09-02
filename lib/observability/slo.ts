import { z } from "zod";

import type { OperationalEvent } from "./contracts";
import { parsePrivacySafeOperationalEvent } from "./privacy";

export const operationalSloPolicyVersion = "operational-slo.v1-candidate" as const;
export const partsPerMillion = 1_000_000 as const;

export const operationalSloIdValues = [
  "CONTEXT_BUILD_SUCCESS",
  "MEASUREMENT_IMPORT_FAILURE",
  "STALE_SOURCE",
  "WORKER_RETRY",
  "SNAPSHOT_REPRODUCIBILITY_FAILURE",
  "CROSS_TENANT_DENIAL",
  "DIAGNOSIS_BAD_DATA_BLOCK",
] as const;

export type OperationalSloId = (typeof operationalSloIdValues)[number];
export type OperationalSloStatus = "MET" | "BREACHED" | "NO_DATA";

export interface OperationalSloCounters {
  readonly contextBuildAttempts: number;
  readonly contextBuildSuccesses: number;
  readonly measurementImportsEvaluated: number;
  readonly measurementImportFailures: number;
  readonly sourcesObserved: number;
  readonly staleSources: number;
  readonly workerRunsCompleted: number;
  readonly workerRunsRetried: number;
  readonly snapshotChecks: number;
  readonly snapshotReproducibilityFailures: number;
  readonly authorizationDecisionsObserved: number;
  readonly crossTenantDenials: number;
  readonly diagnosesAttempted: number;
  readonly diagnosesBlockedByBadData: number;
}

export interface OperationalSloPolicy {
  readonly version: typeof operationalSloPolicyVersion;
  readonly targets: Readonly<{
    contextBuildSuccessPpm: number;
    measurementImportFailurePpm: number;
    staleSourcePpm: number;
    workerRetryPpm: number;
    snapshotReproducibilityFailurePpm: number;
    crossTenantDenialCount: number;
    diagnosisBadDataBlockPpm: number;
  }>;
}

/** Candidate alert thresholds. A release owner must approve production targets. */
export const operationalSloPolicyV1: OperationalSloPolicy = Object.freeze({
  version: operationalSloPolicyVersion,
  targets: Object.freeze({
    contextBuildSuccessPpm: 990_000,
    measurementImportFailurePpm: 50_000,
    staleSourcePpm: 50_000,
    workerRetryPpm: 100_000,
    snapshotReproducibilityFailurePpm: 0,
    crossTenantDenialCount: 0,
    diagnosisBadDataBlockPpm: 100_000,
  }),
});

export interface OperationalSloResult {
  readonly id: OperationalSloId;
  readonly status: OperationalSloStatus;
  readonly comparison: "AT_LEAST" | "AT_MOST";
  readonly numerator: number;
  readonly denominator: number;
  readonly actualPpm?: number;
  readonly actualCount?: number;
  readonly targetPpm?: number;
  readonly targetCount?: number;
}

export interface OperationalSloEvaluation {
  readonly policyVersion: typeof operationalSloPolicyVersion;
  readonly results: readonly OperationalSloResult[];
  readonly summary: Readonly<Record<OperationalSloStatus, number>>;
}

const countSchema = z.number().int().min(0).max(1_000_000_000);
const countersSchema = z
  .strictObject({
    contextBuildAttempts: countSchema,
    contextBuildSuccesses: countSchema,
    measurementImportsEvaluated: countSchema,
    measurementImportFailures: countSchema,
    sourcesObserved: countSchema,
    staleSources: countSchema,
    workerRunsCompleted: countSchema,
    workerRunsRetried: countSchema,
    snapshotChecks: countSchema,
    snapshotReproducibilityFailures: countSchema,
    authorizationDecisionsObserved: countSchema,
    crossTenantDenials: countSchema,
    diagnosesAttempted: countSchema,
    diagnosesBlockedByBadData: countSchema,
  })
  .superRefine((value, context) => {
    const pairs = [
      ["contextBuildSuccesses", value.contextBuildSuccesses, value.contextBuildAttempts],
      [
        "measurementImportFailures",
        value.measurementImportFailures,
        value.measurementImportsEvaluated,
      ],
      ["staleSources", value.staleSources, value.sourcesObserved],
      ["workerRunsRetried", value.workerRunsRetried, value.workerRunsCompleted],
      [
        "snapshotReproducibilityFailures",
        value.snapshotReproducibilityFailures,
        value.snapshotChecks,
      ],
      ["crossTenantDenials", value.crossTenantDenials, value.authorizationDecisionsObserved],
      ["diagnosesBlockedByBadData", value.diagnosesBlockedByBadData, value.diagnosesAttempted],
    ] as const;
    for (const [field, numerator, denominator] of pairs) {
      if (numerator > denominator) {
        context.addIssue({
          code: "custom",
          path: [field],
          message: `${field} cannot exceed its observed denominator.`,
        });
      }
    }
  });

const policySchema = z.strictObject({
  version: z.literal(operationalSloPolicyVersion),
  targets: z.strictObject({
    contextBuildSuccessPpm: z.number().int().min(0).max(partsPerMillion),
    measurementImportFailurePpm: z.number().int().min(0).max(partsPerMillion),
    staleSourcePpm: z.number().int().min(0).max(partsPerMillion),
    workerRetryPpm: z.number().int().min(0).max(partsPerMillion),
    snapshotReproducibilityFailurePpm: z.number().int().min(0).max(partsPerMillion),
    crossTenantDenialCount: countSchema,
    diagnosisBadDataBlockPpm: z.number().int().min(0).max(partsPerMillion),
  }),
});

function rateResult(input: {
  readonly id: OperationalSloId;
  readonly numerator: number;
  readonly denominator: number;
  readonly comparison: "AT_LEAST" | "AT_MOST";
  readonly targetPpm: number;
}): OperationalSloResult {
  if (input.denominator === 0) {
    return {
      id: input.id,
      status: "NO_DATA",
      comparison: input.comparison,
      numerator: input.numerator,
      denominator: input.denominator,
      targetPpm: input.targetPpm,
    };
  }
  const scaledNumerator = input.numerator * partsPerMillion;
  const scaledTarget = input.targetPpm * input.denominator;
  const met =
    input.comparison === "AT_LEAST"
      ? scaledNumerator >= scaledTarget
      : scaledNumerator <= scaledTarget;
  return {
    id: input.id,
    status: met ? "MET" : "BREACHED",
    comparison: input.comparison,
    numerator: input.numerator,
    denominator: input.denominator,
    actualPpm: Math.floor(scaledNumerator / input.denominator),
    targetPpm: input.targetPpm,
  };
}

function countResult(input: {
  readonly id: OperationalSloId;
  readonly count: number;
  readonly observations: number;
  readonly targetCount: number;
}): OperationalSloResult {
  if (input.observations === 0) {
    return {
      id: input.id,
      status: "NO_DATA",
      comparison: "AT_MOST",
      numerator: input.count,
      denominator: input.observations,
      targetCount: input.targetCount,
    };
  }
  return {
    id: input.id,
    status: input.count <= input.targetCount ? "MET" : "BREACHED",
    comparison: "AT_MOST",
    numerator: input.count,
    denominator: input.observations,
    actualCount: input.count,
    targetCount: input.targetCount,
  };
}

export function evaluateOperationalSlos(
  countersInput: OperationalSloCounters,
  policyInput: OperationalSloPolicy = operationalSloPolicyV1,
): OperationalSloEvaluation {
  const counters = countersSchema.parse(countersInput);
  const policy = policySchema.parse(policyInput);
  const results: readonly OperationalSloResult[] = [
    rateResult({
      id: "CONTEXT_BUILD_SUCCESS",
      numerator: counters.contextBuildSuccesses,
      denominator: counters.contextBuildAttempts,
      comparison: "AT_LEAST",
      targetPpm: policy.targets.contextBuildSuccessPpm,
    }),
    rateResult({
      id: "MEASUREMENT_IMPORT_FAILURE",
      numerator: counters.measurementImportFailures,
      denominator: counters.measurementImportsEvaluated,
      comparison: "AT_MOST",
      targetPpm: policy.targets.measurementImportFailurePpm,
    }),
    rateResult({
      id: "STALE_SOURCE",
      numerator: counters.staleSources,
      denominator: counters.sourcesObserved,
      comparison: "AT_MOST",
      targetPpm: policy.targets.staleSourcePpm,
    }),
    rateResult({
      id: "WORKER_RETRY",
      numerator: counters.workerRunsRetried,
      denominator: counters.workerRunsCompleted,
      comparison: "AT_MOST",
      targetPpm: policy.targets.workerRetryPpm,
    }),
    rateResult({
      id: "SNAPSHOT_REPRODUCIBILITY_FAILURE",
      numerator: counters.snapshotReproducibilityFailures,
      denominator: counters.snapshotChecks,
      comparison: "AT_MOST",
      targetPpm: policy.targets.snapshotReproducibilityFailurePpm,
    }),
    countResult({
      id: "CROSS_TENANT_DENIAL",
      count: counters.crossTenantDenials,
      observations: counters.authorizationDecisionsObserved,
      targetCount: policy.targets.crossTenantDenialCount,
    }),
    rateResult({
      id: "DIAGNOSIS_BAD_DATA_BLOCK",
      numerator: counters.diagnosesBlockedByBadData,
      denominator: counters.diagnosesAttempted,
      comparison: "AT_MOST",
      targetPpm: policy.targets.diagnosisBadDataBlockPpm,
    }),
  ];

  return {
    policyVersion: policy.version,
    results,
    summary: {
      MET: results.filter((result) => result.status === "MET").length,
      BREACHED: results.filter((result) => result.status === "BREACHED").length,
      NO_DATA: results.filter((result) => result.status === "NO_DATA").length,
    },
  };
}

export function deriveOperationalSloCounters(
  eventInputs: readonly OperationalEvent[],
  input: { readonly authorizationDecisionsObserved: number },
): OperationalSloCounters {
  const events = eventInputs.map(parsePrivacySafeOperationalEvent);
  const terminalContextBuilds = events.filter(
    (event) => event.signal.event_kind === "CONTEXT_BUILD" && event.signal.status !== "STARTED",
  );
  const evaluatedImports = events.filter(
    (event) =>
      event.signal.event_kind === "MEASUREMENT_IMPORT" &&
      (event.signal.status === "COMMITTED" || event.signal.status === "FAILED"),
  );
  const sourceObservations = events.filter(
    (event) =>
      event.signal.event_kind === "CONNECTOR_HEALTH" &&
      event.signal.watermark_status !== "UNAVAILABLE",
  );
  const terminalWorkerRuns = events.filter(
    (event) =>
      event.signal.event_kind === "QUEUE_WORKER" &&
      (event.signal.status === "COMPLETED" || event.signal.status === "EXHAUSTED"),
  );
  const snapshotChecks = events.filter(
    (event) =>
      event.signal.event_kind === "SNAPSHOT" &&
      (event.signal.status === "VERIFIED" || event.signal.status === "REPRODUCIBILITY_FAILED"),
  );
  const tenantDenials = events.filter(
    (event) =>
      event.signal.event_kind === "TENANT_ACCESS_DENIAL" &&
      /^(?:CROSS_TENANT_|TENANT_SCOPE_MISMATCH$|BUSINESS_SCOPE_MISMATCH$)/u.test(
        event.signal.reason_code,
      ),
  );
  const diagnoses = events.filter(
    (event) => event.signal.event_kind === "DIAGNOSTICIAN" && event.signal.status !== "STARTED",
  );

  return countersSchema.parse({
    contextBuildAttempts: terminalContextBuilds.length,
    contextBuildSuccesses: terminalContextBuilds.filter(
      (event) => event.signal.event_kind === "CONTEXT_BUILD" && event.signal.status === "SUCCEEDED",
    ).length,
    measurementImportsEvaluated: evaluatedImports.length,
    measurementImportFailures: evaluatedImports.filter(
      (event) =>
        event.signal.event_kind === "MEASUREMENT_IMPORT" && event.signal.status === "FAILED",
    ).length,
    sourcesObserved: sourceObservations.length,
    staleSources: sourceObservations.filter(
      (event) =>
        event.signal.event_kind === "CONNECTOR_HEALTH" && event.signal.watermark_status === "STALE",
    ).length,
    workerRunsCompleted: terminalWorkerRuns.length,
    workerRunsRetried: terminalWorkerRuns.filter(
      (event) => event.signal.event_kind === "QUEUE_WORKER" && event.signal.retry_count > 0,
    ).length,
    snapshotChecks: snapshotChecks.length,
    snapshotReproducibilityFailures: snapshotChecks.filter(
      (event) =>
        event.signal.event_kind === "SNAPSHOT" && event.signal.status === "REPRODUCIBILITY_FAILED",
    ).length,
    authorizationDecisionsObserved: input.authorizationDecisionsObserved,
    crossTenantDenials: tenantDenials.length,
    diagnosesAttempted: diagnoses.length,
    diagnosesBlockedByBadData: diagnoses.filter(
      (event) => event.signal.event_kind === "DIAGNOSTICIAN" && event.signal.bad_data_blocked,
    ).length,
  });
}
