import {
  connectorHealthSignalSchema,
  contextBuildSignalSchema,
  dataErasureSignalSchema,
  diagnosticianSignalSchema,
  experimentDraftSignalSchema,
  ledgerTransitionSignalSchema,
  measurementImportSignalSchema,
  qualityBlockerSignalSchema,
  queueWorkerSignalSchema,
  routePlanMismatchSignalSchema,
  snapshotSignalSchema,
  tenantAccessDenialSignalSchema,
  websiteIngestionSignalSchema,
  type AffectedUse,
  type ConnectorHealthSignal,
  type ContextBuildSignal,
  type DataErasureSignal,
  type DiagnosisStatus,
  type DiagnosticianSignal,
  type ExperimentDraftSignal,
  type ExperimentState,
  type LedgerTransitionSignal,
  type MeasurementImportSignal,
  type MeasurementImportStatus,
  type QualityBlockerSignal,
  type QueueWorkerSignal,
  type RoutePlanMismatchSignal,
  type SnapshotSignal,
  type TenantAccessDenialSignal,
  type WebsiteIngestionSignal,
  type WebsiteIngestionStatus,
} from "./contracts";

function sortedCodes(codes: readonly string[]): readonly string[] {
  return [...new Set(codes)].sort((left, right) => left.localeCompare(right));
}

export interface WebsiteIngestionProjectionInput {
  readonly status: WebsiteIngestionStatus;
  readonly pagesPlanned: number;
  readonly pagesProcessed: number;
  readonly candidatesStaged: number;
  readonly retryCount: number;
  readonly queueLagMs?: number;
  readonly durationMs?: number;
  readonly errorCode?: string;
}

export function projectWebsiteIngestionStatus(
  input: WebsiteIngestionProjectionInput,
): WebsiteIngestionSignal {
  return websiteIngestionSignalSchema.parse({
    event_kind: "WEBSITE_INGESTION",
    status: input.status,
    pages_planned: input.pagesPlanned,
    pages_processed: input.pagesProcessed,
    candidates_staged: input.candidatesStaged,
    retry_count: input.retryCount,
    ...(input.queueLagMs === undefined ? {} : { queue_lag_ms: input.queueLagMs }),
    ...(input.durationMs === undefined ? {} : { duration_ms: input.durationMs }),
    ...(input.errorCode === undefined ? {} : { error_code: input.errorCode }),
  });
}

export interface MeasurementImportProjectionInput {
  readonly status: MeasurementImportStatus;
  readonly rowCount: number;
  readonly acceptedCount: number;
  readonly rejectedCount: number;
  readonly committedCount: number;
  readonly duplicateCount: number;
  readonly durationMs?: number;
  readonly errorCode?: string;
}

export function projectMeasurementImportStatus(
  input: MeasurementImportProjectionInput,
): MeasurementImportSignal {
  return measurementImportSignalSchema.parse({
    event_kind: "MEASUREMENT_IMPORT",
    status: input.status,
    row_count: input.rowCount,
    accepted_count: input.acceptedCount,
    rejected_count: input.rejectedCount,
    committed_count: input.committedCount,
    duplicate_count: input.duplicateCount,
    ...(input.durationMs === undefined ? {} : { duration_ms: input.durationMs }),
    ...(input.errorCode === undefined ? {} : { error_code: input.errorCode }),
  });
}

export interface ContextBuildProjectionInput {
  readonly status: ContextBuildSignal["status"];
  readonly durationMs: number;
  readonly includedRecordCount: number;
  readonly omittedRecordCount: number;
  readonly routePlanState: ContextBuildSignal["route_plan_state"];
  readonly reasonCode?: string;
}

export function projectContextBuildStatus(input: ContextBuildProjectionInput): ContextBuildSignal {
  return contextBuildSignalSchema.parse({
    event_kind: "CONTEXT_BUILD",
    status: input.status,
    duration_ms: input.durationMs,
    included_record_count: input.includedRecordCount,
    omitted_record_count: input.omittedRecordCount,
    route_plan_state: input.routePlanState,
    ...(input.reasonCode === undefined ? {} : { reason_code: input.reasonCode }),
  });
}

export interface RoutePlanMismatchProjectionInput {
  readonly mismatchDimensions: RoutePlanMismatchSignal["mismatch_dimensions"];
  readonly expectedRoutePlanHash: string;
  readonly presentedRoutePlanHash: string;
}

export function projectRoutePlanMismatchStatus(
  input: RoutePlanMismatchProjectionInput,
): RoutePlanMismatchSignal {
  return routePlanMismatchSignalSchema.parse({
    event_kind: "ROUTE_PLAN_MISMATCH",
    status: "MISMATCH_REJECTED",
    mismatch_dimensions: [...new Set(input.mismatchDimensions)].sort(),
    expected_route_plan_hash: input.expectedRoutePlanHash,
    presented_route_plan_hash: input.presentedRoutePlanHash,
  });
}

export interface QualityBlockerProjectionInput {
  readonly affectedUse: AffectedUse;
  readonly status: QualityBlockerSignal["status"];
  readonly reasonCodes: readonly string[];
}

export function projectQualityBlockerStatus(
  input: QualityBlockerProjectionInput,
): QualityBlockerSignal {
  const reasonCodes = sortedCodes(input.reasonCodes);
  return qualityBlockerSignalSchema.parse({
    event_kind: "QUALITY_BLOCKER",
    status: input.status,
    affected_use: input.affectedUse,
    blocker_count: reasonCodes.length,
    reason_codes: reasonCodes,
  });
}

export interface SnapshotProjectionInput {
  readonly status: SnapshotSignal["status"];
  readonly revision: number;
  readonly recordCount: number;
  readonly durationMs?: number;
  readonly reasonCode?: string;
}

export function projectSnapshotStatus(input: SnapshotProjectionInput): SnapshotSignal {
  return snapshotSignalSchema.parse({
    event_kind: "SNAPSHOT",
    status: input.status,
    revision: input.revision,
    record_count: input.recordCount,
    hash_algorithm: "SHA-256",
    ...(input.durationMs === undefined ? {} : { duration_ms: input.durationMs }),
    ...(input.reasonCode === undefined ? {} : { reason_code: input.reasonCode }),
  });
}

export const badDataDiagnosisStatusValues = [
  "NEEDS_TRACKING_FIX",
  "NEEDS_DEFINITION",
  "BUSINESS_EVIDENCE_CONFLICT",
  "MEASUREMENT_WINDOW_INCOMPLETE",
  "ECONOMICS_UNAVAILABLE",
] as const satisfies readonly DiagnosisStatus[];

const badDataDiagnosisStatuses = new Set<DiagnosisStatus>(badDataDiagnosisStatusValues);

export interface DiagnosticianProjectionInput {
  readonly status: DiagnosisStatus;
  readonly reasonCodes?: readonly string[];
  readonly durationMs?: number;
}

export function projectDiagnosticianStatus(
  input: DiagnosticianProjectionInput,
): DiagnosticianSignal {
  return diagnosticianSignalSchema.parse({
    event_kind: "DIAGNOSTICIAN",
    status: input.status,
    bad_data_blocked: badDataDiagnosisStatuses.has(input.status),
    reason_codes: sortedCodes(input.reasonCodes ?? []),
    ...(input.durationMs === undefined ? {} : { duration_ms: input.durationMs }),
  });
}

export interface ExperimentDraftProjectionInput {
  readonly status: ExperimentDraftSignal["status"];
  readonly candidateCount: number;
  readonly blockedReasonCodes?: readonly string[];
  readonly durationMs?: number;
}

export function projectExperimentDraftStatus(
  input: ExperimentDraftProjectionInput,
): ExperimentDraftSignal {
  return experimentDraftSignalSchema.parse({
    event_kind: "EXPERIMENT_DRAFT",
    status: input.status,
    candidate_count: input.candidateCount,
    blocked_reason_codes: sortedCodes(input.blockedReasonCodes ?? []),
    ...(input.durationMs === undefined ? {} : { duration_ms: input.durationMs }),
  });
}

export interface LedgerTransitionProjectionInput {
  readonly fromState: ExperimentState;
  readonly toState: ExperimentState;
  readonly applied: boolean;
  readonly durationMs?: number;
  readonly rejectionCode?: string;
}

export interface LedgerTransitionStartedProjectionInput {
  readonly fromState: ExperimentState;
  readonly toState: ExperimentState;
}

export function projectLedgerTransitionStarted(
  input: LedgerTransitionStartedProjectionInput,
): LedgerTransitionSignal {
  return ledgerTransitionSignalSchema.parse({
    event_kind: "LEDGER_TRANSITION",
    status: "STARTED",
    from_state: input.fromState,
    to_state: input.toState,
  });
}

export function projectLedgerTransitionStatus(
  input: LedgerTransitionProjectionInput,
): LedgerTransitionSignal {
  return ledgerTransitionSignalSchema.parse({
    event_kind: "LEDGER_TRANSITION",
    status: input.applied ? "APPLIED" : "REJECTED",
    from_state: input.fromState,
    to_state: input.toState,
    ...(input.durationMs === undefined ? {} : { duration_ms: input.durationMs }),
    ...(input.rejectionCode === undefined ? {} : { reason_code: input.rejectionCode }),
  });
}

export interface ConnectorHealthProjectionInput {
  readonly status: ConnectorHealthSignal["status"];
  readonly authenticationState: ConnectorHealthSignal["authentication_state"];
  readonly rateLimitState: ConnectorHealthSignal["rate_limit_state"];
  readonly schemaDriftState: ConnectorHealthSignal["schema_drift_state"];
  readonly watermarkStatus: ConnectorHealthSignal["watermark_status"];
  readonly reconciliationStatus: ConnectorHealthSignal["reconciliation_status"];
  readonly issueCodes?: readonly string[];
  readonly durationMs?: number;
}

export function projectConnectorHealthStatus(
  input: ConnectorHealthProjectionInput,
): ConnectorHealthSignal {
  return connectorHealthSignalSchema.parse({
    event_kind: "CONNECTOR_HEALTH",
    status: input.status,
    authentication_state: input.authenticationState,
    rate_limit_state: input.rateLimitState,
    schema_drift_state: input.schemaDriftState,
    watermark_status: input.watermarkStatus,
    reconciliation_status: input.reconciliationStatus,
    issue_codes: sortedCodes(input.issueCodes ?? []),
    ...(input.durationMs === undefined ? {} : { duration_ms: input.durationMs }),
  });
}

export interface QueueWorkerProjectionInput {
  readonly outcome: "PENDING" | "COMPLETED" | "EXHAUSTED" | "BLOCKED";
  readonly queueLagMs: number;
  readonly lagThresholdMs: number;
  readonly retryCount: number;
  readonly maxRetries: number;
  readonly retryAfterMs?: number;
  readonly reasonCode?: string;
}

export function projectQueueWorkerStatus(input: QueueWorkerProjectionInput): QueueWorkerSignal {
  const status: QueueWorkerSignal["status"] =
    input.outcome === "COMPLETED"
      ? "COMPLETED"
      : input.outcome === "EXHAUSTED"
        ? "EXHAUSTED"
        : input.outcome === "BLOCKED"
          ? "BLOCKED"
          : input.retryCount > 0
            ? "RETRYING"
            : input.queueLagMs > input.lagThresholdMs
              ? "LAGGING"
              : "ON_TIME";

  return queueWorkerSignalSchema.parse({
    event_kind: "QUEUE_WORKER",
    status,
    queue_lag_ms: input.queueLagMs,
    lag_threshold_ms: input.lagThresholdMs,
    retry_count: input.retryCount,
    max_retries: input.maxRetries,
    ...(input.retryAfterMs === undefined ? {} : { retry_after_ms: input.retryAfterMs }),
    ...(input.reasonCode === undefined ? {} : { reason_code: input.reasonCode }),
  });
}

export interface TenantAccessDenialProjectionInput {
  readonly boundary: TenantAccessDenialSignal["boundary"];
  readonly attemptedOperation: TenantAccessDenialSignal["attempted_operation"];
  readonly reasonCode: string;
}

export function projectTenantAccessDenialStatus(
  input: TenantAccessDenialProjectionInput,
): TenantAccessDenialSignal {
  return tenantAccessDenialSignalSchema.parse({
    event_kind: "TENANT_ACCESS_DENIAL",
    status: "DENIED",
    boundary: input.boundary,
    attempted_operation: input.attemptedOperation,
    reason_code: input.reasonCode,
  });
}

export interface DataErasureProjectionInput {
  readonly status: DataErasureSignal["status"];
  readonly deletedRecordCount: number;
  readonly auditReceiptRetained: boolean;
  readonly durationMs?: number;
  readonly reasonCode?: string;
}

export function projectDataErasureStatus(input: DataErasureProjectionInput): DataErasureSignal {
  return dataErasureSignalSchema.parse({
    event_kind: "DATA_ERASURE",
    status: input.status,
    deleted_record_count: input.deletedRecordCount,
    audit_receipt_retained: input.auditReceiptRetained,
    ...(input.durationMs === undefined ? {} : { duration_ms: input.durationMs }),
    ...(input.reasonCode === undefined ? {} : { reason_code: input.reasonCode }),
  });
}
