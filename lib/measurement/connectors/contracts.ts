export const measurementConnectorContractVersion = "measurement.connector.v1" as const;
export const measurementConnectorStagingVersion = "measurement.connector-staging.v1" as const;
export const measurementConnectorReportVersion = "measurement.connector-conformance.v1" as const;

export const connectorCapabilityValues = [
  "BEHAVIORAL_EVENTS",
  "FINANCIAL_ENTRIES",
  "PAGINATION",
  "WEBHOOKS",
  "CORRECTIONS",
  "REVERSALS",
  "REFUNDS",
  "TOMBSTONES",
  "SOURCE_WATERMARKS",
  "RECONCILIATION",
  "MULTI_CURRENCY",
  "LOCAL_TIME_ZONES",
] as const;

export type ConnectorCapability = (typeof connectorCapabilityValues)[number];

export const connectorConformanceCaseValues = [
  "pagination",
  "cursor_persistence",
  "exact_replay",
  "webhook_duplicate",
  "out_of_order_delivery",
  "late_event",
  "correction",
  "refund",
  "deletion_tombstone",
  "api_timeout",
  "partial_page",
  "rate_limiting",
  "retry_after",
  "expired_authentication",
  "permission_loss",
  "schema_drift",
  "unknown_enum",
  "currency_mismatch",
  "time_zone_conversion",
  "provider_id_collision",
  "source_watermark",
  "reconciliation_disagreement",
  "tenant_business_scope",
  "secret_redaction",
] as const;

export type ConnectorConformanceCaseId = (typeof connectorConformanceCaseValues)[number];
export type ConnectorConformanceStatus =
  "PASS" | "FAIL" | "UNSUPPORTED_CAPABILITY" | "BLOCKED_BY_PROVIDER";

export interface ConnectorIdentity {
  readonly id: string;
  readonly displayName: string;
  readonly version: string;
  readonly contractVersion: typeof measurementConnectorContractVersion;
}

/** A locator for credentials held elsewhere. It never contains credential material. */
export interface OpaqueCredentialReference {
  readonly kind: "OPAQUE_REFERENCE";
  readonly referenceId: `credential-ref://${string}`;
}

export interface ConnectorContext {
  readonly tenantId: string;
  readonly businessId: string;
  readonly connectionId: string;
  readonly credentialReference?: OpaqueCredentialReference;
}

export interface ConnectorAuthenticationState {
  readonly status: "AUTHENTICATED" | "NOT_CONFIGURED" | "EXPIRED" | "REVOKED" | "PERMISSION_LOST";
  readonly checkedAt: string;
  readonly grantedScopes: readonly string[];
  readonly missingScopes: readonly string[];
  readonly expiresAt?: string;
  readonly revokedAt?: string;
  readonly credentialReference?: OpaqueCredentialReference;
}

export interface ConnectorSourceSchema {
  readonly name: string;
  readonly version: string;
  readonly fingerprint: string;
}

export interface ConnectorCursor {
  readonly schemaVersion: "measurement.connector-cursor.v1";
  readonly value: string;
}

export interface ConnectorWatermark {
  readonly provider: string;
  readonly sourceIdentity: string;
  readonly occurredThrough: string;
  readonly receivedThrough: string;
  readonly capturedAt: string;
  readonly status: "COMPLETE" | "PARTIAL" | "STALE";
}

export interface ConnectorFetchRequest {
  readonly context: ConnectorContext;
  readonly cursor: ConnectorCursor | null;
  readonly pageSize: number;
}

export interface ConnectorFetchPage<TRawRecord> {
  readonly responseId: string;
  readonly records: readonly TRawRecord[];
  readonly nextCursor: ConnectorCursor | null;
  readonly hasMore: boolean;
  readonly partial: boolean;
  readonly fetchedAt: string;
  readonly sourceSchema: ConnectorSourceSchema;
  readonly watermark?: ConnectorWatermark;
}

export type ConnectorStagingOperation =
  "UPSERT" | "CORRECTION" | "REVERSAL" | "REFUND" | "TOMBSTONE";

export interface ConnectorQualitySignal {
  readonly code: string;
  readonly message: string;
  readonly requiresQualityReview: true;
}

/**
 * Connector output is deliberately a staging envelope. `m0Row` is untrusted
 * provider-neutral input for the existing M0 adapter, never a canonical row.
 */
export interface ConnectorStagingRecord {
  readonly stagingSchemaVersion: typeof measurementConnectorStagingVersion;
  readonly stagingId: string;
  readonly connector: ConnectorIdentity;
  readonly tenantId: string;
  readonly businessId: string;
  readonly sourceIdentity: string;
  readonly sourceRecordId: string;
  readonly sourceSchemaVersion: string;
  readonly payloadVersion: string;
  readonly operation: ConnectorStagingOperation;
  readonly occurredAt: string;
  readonly receivedAt: string;
  readonly deliveryTiming: "IN_ORDER" | "OUT_OF_ORDER" | "LATE";
  readonly payloadHash: string;
  readonly m0Row?: Readonly<Record<string, unknown>>;
  readonly qualitySignals: readonly ConnectorQualitySignal[];
}

export interface ConnectorStagingRejection {
  readonly sourceRecordId?: string;
  readonly code: string;
  readonly message: string;
}

export interface ConnectorNormalizationResult {
  readonly records: readonly ConnectorStagingRecord[];
  readonly rejected: readonly ConnectorStagingRejection[];
}

export interface ConnectorNormalizationInput<TRawRecord> {
  readonly context: ConnectorContext;
  readonly page: ConnectorFetchPage<TRawRecord>;
}

export interface ConnectorDedupeFingerprint {
  readonly key: string;
  readonly payloadHash: string;
}

export interface ConnectorDeduplicationResult {
  readonly unique: readonly ConnectorStagingRecord[];
  readonly duplicates: readonly ConnectorStagingRecord[];
  readonly conflicts: readonly ConnectorStagingRecord[];
  readonly state: readonly ConnectorDedupeFingerprint[];
}

export interface ConnectorCorrectionResult {
  readonly status: "ACCEPTED" | "REJECTED" | "NOT_APPLICABLE";
  readonly record?: ConnectorStagingRecord;
  readonly reason?: string;
}

export interface ConnectorHealthReport {
  readonly status: "HEALTHY" | "DEGRADED" | "BLOCKED";
  readonly checkedAt: string;
  readonly issues: readonly string[];
}

export interface ConnectorRateLimitState {
  readonly status: "AVAILABLE" | "LIMITED" | "UNKNOWN";
  readonly checkedAt: string;
  readonly remaining?: number;
  readonly retryAfterSeconds?: number;
}

export interface ConnectorSchemaDriftReport {
  readonly status: "STABLE" | "DRIFTED" | "UNKNOWN";
  readonly expected: ConnectorSourceSchema;
  readonly observed: ConnectorSourceSchema;
  readonly issues: readonly string[];
}

export interface ConnectorCheckpoint {
  readonly schemaVersion: "measurement.connector-checkpoint.v1";
  readonly connectorId: string;
  readonly connectorVersion: string;
  readonly tenantId: string;
  readonly businessId: string;
  readonly cursor: ConnectorCursor | null;
  readonly watermark?: ConnectorWatermark;
  readonly sourceSchemaVersion: string;
  readonly checkpointedAt: string;
}

export interface ConnectorResumeResult {
  readonly cursor: ConnectorCursor | null;
  readonly watermark?: ConnectorWatermark;
}

export interface ConnectorReconciliationReport {
  readonly status: "MATCH" | "DISAGREEMENT" | "UNAVAILABLE";
  readonly expectedCount?: number;
  readonly observedCount?: number;
  readonly difference?: number;
  readonly checkedAt: string;
  readonly issues: readonly string[];
}

export interface MeasurementConnector<TRawRecord> {
  readonly identity: ConnectorIdentity;
  readonly capabilities: ReadonlySet<ConnectorCapability>;
  getAuthenticationState(context: ConnectorContext): Promise<ConnectorAuthenticationState>;
  getSourceSchema(context: ConnectorContext): Promise<ConnectorSourceSchema>;
  getInitialCursor(context: ConnectorContext): Promise<ConnectorCursor | null>;
  getWatermark(context: ConnectorContext): Promise<ConnectorWatermark | undefined>;
  fetchPage(request: ConnectorFetchRequest): Promise<ConnectorFetchPage<TRawRecord>>;
  normalizeStagingRecords(
    input: ConnectorNormalizationInput<TRawRecord>,
  ): Promise<ConnectorNormalizationResult>;
  deduplicate(
    records: readonly ConnectorStagingRecord[],
    previousState?: readonly ConnectorDedupeFingerprint[],
  ): Promise<ConnectorDeduplicationResult>;
  handleCorrectionOrReversal(
    record: ConnectorStagingRecord,
    knownTargetRecordIds: ReadonlySet<string>,
  ): Promise<ConnectorCorrectionResult>;
  reportHealth(context: ConnectorContext): Promise<ConnectorHealthReport>;
  reportRateLimitState(context: ConnectorContext): Promise<ConnectorRateLimitState>;
  reportSchemaDrift(context: ConnectorContext): Promise<ConnectorSchemaDriftReport>;
  checkpoint(
    context: ConnectorContext,
    page: ConnectorFetchPage<TRawRecord>,
  ): Promise<ConnectorCheckpoint>;
  resume(
    context: ConnectorContext,
    checkpoint: ConnectorCheckpoint,
  ): Promise<ConnectorResumeResult>;
  reconcile(context: ConnectorContext): Promise<ConnectorReconciliationReport>;
}

export interface ConnectorConformanceFixture<TRawRecord> {
  readonly fixtureMode: "SYNTHETIC_LOCAL";
  readonly context: ConnectorContext;
  readonly sensitiveValues: readonly string[];
  activateScenario(caseId: ConnectorConformanceCaseId): Promise<void>;
  createConnector(): MeasurementConnector<TRawRecord>;
}

export interface ConnectorConformanceCaseResult {
  readonly id: ConnectorConformanceCaseId;
  readonly status: ConnectorConformanceStatus;
  readonly requiredCapability?: ConnectorCapability;
  readonly evidence: string;
}

export interface ConnectorConformanceReport {
  readonly schemaVersion: typeof measurementConnectorReportVersion;
  readonly connector: ConnectorIdentity;
  readonly fixtureMode: "SYNTHETIC_LOCAL";
  readonly evaluatedAt: string;
  readonly status: ConnectorConformanceStatus;
  readonly cases: readonly ConnectorConformanceCaseResult[];
  readonly summary: Readonly<Record<ConnectorConformanceStatus, number>>;
  readonly networkCalls: false;
  readonly liveConnector: false;
  readonly secretsAdded: false;
  readonly canonicalWrites: false;
  readonly actionsEnabled: false;
}

export class ConnectorFetchError extends Error {
  readonly code:
    | "TIMEOUT"
    | "RATE_LIMITED"
    | "AUTH_EXPIRED"
    | "AUTH_REVOKED"
    | "PERMISSION_LOST"
    | "QUOTA_EXHAUSTED"
    | "SCHEMA_DRIFT"
    | "INVALID_REQUEST"
    | "PROVIDER_ERROR";
  readonly retryable: boolean;
  readonly retryAfterSeconds?: number;

  constructor(input: {
    code: ConnectorFetchError["code"];
    message: string;
    retryable: boolean;
    retryAfterSeconds?: number;
  }) {
    super(input.message);
    this.name = "ConnectorFetchError";
    this.code = input.code;
    this.retryable = input.retryable;
    this.retryAfterSeconds = input.retryAfterSeconds;
  }
}

export class ConnectorCheckpointRefusedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConnectorCheckpointRefusedError";
  }
}

export class ConnectorProviderBlockedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConnectorProviderBlockedError";
  }
}
