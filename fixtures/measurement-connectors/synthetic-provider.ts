import { createHash } from "node:crypto";

import {
  ConnectorCheckpointRefusedError,
  ConnectorFetchError,
  measurementConnectorContractVersion,
  measurementConnectorStagingVersion,
  sha256StagingPayload,
  type ConnectorAuthenticationState,
  type ConnectorCapability,
  type ConnectorCheckpoint,
  type ConnectorConformanceCaseId,
  type ConnectorConformanceFixture,
  type ConnectorContext,
  type ConnectorCorrectionResult,
  type ConnectorDedupeFingerprint,
  type ConnectorDeduplicationResult,
  type ConnectorFetchPage,
  type ConnectorFetchRequest,
  type ConnectorHealthReport,
  type ConnectorNormalizationInput,
  type ConnectorNormalizationResult,
  type ConnectorRateLimitState,
  type ConnectorReconciliationReport,
  type ConnectorResumeResult,
  type ConnectorSchemaDriftReport,
  type ConnectorSourceSchema,
  type ConnectorStagingOperation,
  type ConnectorStagingRecord,
  type ConnectorWatermark,
  type MeasurementConnector,
} from "../../lib/measurement/connectors";

const FIXTURE_NOW = "2026-08-30T00:05:00.000Z";
const SYNTHETIC_SECRET = "synthetic-secret-sentinel-never-serialize";

type SyntheticRecordFamily = "PRODUCT_EVENT" | "BILLING_ENTRY" | "AD_COST_ENTRY";

export interface SyntheticProviderDescriptor {
  readonly id: string;
  readonly displayName: string;
  readonly version: string;
  readonly sourceSchemaName: string;
  readonly sourceSchemaVersion: string;
  readonly sourceIdentity: string;
  readonly recordFamily: SyntheticRecordFamily;
  readonly capabilities: readonly ConnectorCapability[];
}

export interface SyntheticRawRecord {
  readonly id: string;
  readonly revision: number;
  readonly sourceIdentity: string;
  readonly occurredAt: string;
  readonly receivedAt: string;
  readonly eventName?: string;
  readonly entryKind?: "REVENUE" | "COST" | "REFUND";
  readonly amountMinor?: number;
  readonly currency?: string;
  readonly costCategory?: string;
  readonly operation?: ConnectorStagingOperation;
  readonly targetId?: string;
  readonly targetRevision?: number;
  readonly tombstone?: boolean;
  readonly enumValue?: string;
  readonly reportedTenantId?: string;
  readonly reportedBusinessId?: string;
  readonly secretEcho?: string;
}

function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function deterministicUuid(value: string): string {
  const hash = sha256(value).slice(0, 32).split("");
  hash[12] = "4";
  hash[16] = ((Number.parseInt(hash[16], 16) & 0x3) | 0x8).toString(16);
  const normalized = hash.join("");
  return `${normalized.slice(0, 8)}-${normalized.slice(8, 12)}-${normalized.slice(12, 16)}-${normalized.slice(16, 20)}-${normalized.slice(20)}`;
}

function cursorFor(offset: number) {
  return {
    schemaVersion: "measurement.connector-cursor.v1" as const,
    value: `offset:${offset}`,
  };
}

function cursorOffset(value: string): number {
  const match = /^offset:(\d+)$/.exec(value);
  if (!match)
    throw new ConnectorFetchError({
      code: "PROVIDER_ERROR",
      message: "Invalid fixture cursor.",
      retryable: false,
    });
  return Number(match[1]);
}

export class SyntheticProviderFixture implements ConnectorConformanceFixture<SyntheticRawRecord> {
  readonly fixtureMode = "SYNTHETIC_LOCAL" as const;
  readonly context: ConnectorContext = {
    tenantId: "10000000-0000-4000-8000-000000000001",
    businessId: "10000000-0000-4000-8000-000000000002",
    connectionId: "synthetic-connection-1",
    credentialReference: {
      kind: "OPAQUE_REFERENCE",
      referenceId: "credential-ref://measurement/synthetic-connection-1",
    },
  };
  readonly sensitiveValues = [SYNTHETIC_SECRET] as const;
  readonly descriptor: SyntheticProviderDescriptor;
  private scenario: ConnectorConformanceCaseId = "exact_replay";

  constructor(descriptor: SyntheticProviderDescriptor) {
    this.descriptor = descriptor;
  }

  async activateScenario(caseId: ConnectorConformanceCaseId): Promise<void> {
    this.scenario = caseId;
  }

  createConnector(): MeasurementConnector<SyntheticRawRecord> {
    return new SyntheticMeasurementConnector(this);
  }

  get activeScenario(): ConnectorConformanceCaseId {
    return this.scenario;
  }

  sourceSchema(observed = true): ConnectorSourceSchema {
    const drifted = observed && this.scenario === "schema_drift";
    const version = drifted
      ? `${this.descriptor.sourceSchemaVersion}.drifted`
      : this.descriptor.sourceSchemaVersion;
    return {
      name: this.descriptor.sourceSchemaName,
      version,
      fingerprint: sha256(`${this.descriptor.sourceSchemaName}|${version}`),
    };
  }

  watermark(): ConnectorWatermark {
    return {
      provider: this.descriptor.id,
      sourceIdentity: this.descriptor.sourceIdentity,
      occurredThrough: "2026-08-29T23:59:59.000Z",
      receivedThrough: "2026-08-30T00:05:00.000Z",
      capturedAt: FIXTURE_NOW,
      status: "COMPLETE",
    };
  }

  rawRecords(): readonly SyntheticRawRecord[] {
    const make = (
      index: number,
      overrides: Partial<SyntheticRawRecord> = {},
    ): SyntheticRawRecord => ({
      id: `record-${index}`,
      revision: 1,
      sourceIdentity: this.descriptor.sourceIdentity,
      occurredAt: `2026-08-29T1${index}:00:00.000Z`,
      receivedAt: `2026-08-29T1${index}:00:05.000Z`,
      ...(this.descriptor.recordFamily === "PRODUCT_EVENT"
        ? { eventName: "MC-A0-EVT-ACTIVATION" }
        : this.descriptor.recordFamily === "BILLING_ENTRY"
          ? { entryKind: "REVENUE" as const, amountMinor: 10_000, currency: "EUR" }
          : {
              entryKind: "COST" as const,
              amountMinor: 2_500,
              currency: "EUR",
              costCategory: "AD_SPEND",
            }),
      ...overrides,
    });

    switch (this.scenario) {
      case "pagination":
      case "cursor_persistence":
      case "exact_replay":
        return [make(0), make(1), make(2)];
      case "webhook_duplicate": {
        const record = make(0);
        return [record, { ...record }];
      }
      case "out_of_order_delivery":
        return [
          make(0, {
            occurredAt: "2026-08-29T12:00:00.000Z",
            receivedAt: "2026-08-29T12:00:05.000Z",
          }),
          make(1, {
            occurredAt: "2026-08-29T10:00:00.000Z",
            receivedAt: "2026-08-29T12:00:06.000Z",
          }),
        ];
      case "late_event":
        return [
          make(0, {
            occurredAt: "2026-08-28T10:00:00.000Z",
            receivedAt: "2026-08-30T01:00:00.000Z",
          }),
        ];
      case "correction":
        return [
          make(0, { id: "correction-target" }),
          make(1, {
            id: "correction-row",
            revision: 2,
            operation: "CORRECTION",
            targetId: "correction-target",
            targetRevision: 1,
            amountMinor: this.descriptor.recordFamily === "PRODUCT_EVENT" ? undefined : 9_500,
          }),
        ];
      case "refund":
        return [
          make(0, { id: "refund-target", entryKind: "REVENUE", amountMinor: 10_000 }),
          make(1, {
            id: "refund-row",
            revision: 2,
            entryKind: "REFUND",
            amountMinor: 2_000,
            operation: "REFUND",
            targetId: "refund-target",
            targetRevision: 1,
          }),
        ];
      case "deletion_tombstone":
        return [make(0, { tombstone: true, operation: "TOMBSTONE" })];
      case "partial_page":
        return [make(0), make(1), make(2)];
      case "unknown_enum":
        return [make(0, { enumValue: "SYNTHETIC_UNKNOWN_ENUM" })];
      case "currency_mismatch":
        return [make(0, { currency: "USD" })];
      case "time_zone_conversion":
        return [
          make(0, {
            occurredAt: "2026-08-29T12:00:00.000+02:00",
            receivedAt: "2026-08-29T12:00:05.000+02:00",
          }),
        ];
      case "provider_id_collision":
        return [
          make(0, { id: "shared-provider-id", sourceIdentity: "synthetic-source-a" }),
          make(1, { id: "shared-provider-id", sourceIdentity: "synthetic-source-b" }),
        ];
      case "tenant_business_scope":
        return [
          make(0, {
            reportedTenantId: "20000000-0000-4000-8000-000000000001",
            reportedBusinessId: "20000000-0000-4000-8000-000000000002",
          }),
        ];
      case "secret_redaction":
        return [make(0, { secretEcho: SYNTHETIC_SECRET })];
      default:
        return [make(0)];
    }
  }
}

class SyntheticMeasurementConnector implements MeasurementConnector<SyntheticRawRecord> {
  readonly identity;
  readonly capabilities: ReadonlySet<ConnectorCapability>;
  private readonly fixture: SyntheticProviderFixture;

  constructor(fixture: SyntheticProviderFixture) {
    this.fixture = fixture;
    this.identity = {
      id: fixture.descriptor.id,
      displayName: fixture.descriptor.displayName,
      version: fixture.descriptor.version,
      contractVersion: measurementConnectorContractVersion,
    };
    this.capabilities = new Set(fixture.descriptor.capabilities);
  }

  async getAuthenticationState(context: ConnectorContext): Promise<ConnectorAuthenticationState> {
    const common = {
      checkedAt: FIXTURE_NOW,
      credentialReference: context.credentialReference,
    };
    if (this.fixture.activeScenario === "expired_authentication") {
      return {
        ...common,
        status: "EXPIRED",
        grantedScopes: [],
        missingScopes: ["measurement.read"],
      };
    }
    if (this.fixture.activeScenario === "permission_loss") {
      return {
        ...common,
        status: "PERMISSION_LOST",
        grantedScopes: ["profile.read"],
        missingScopes: ["measurement.read"],
      };
    }
    return {
      ...common,
      status: "AUTHENTICATED",
      grantedScopes: ["measurement.read"],
      missingScopes: [],
    };
  }

  async getSourceSchema(): Promise<ConnectorSourceSchema> {
    return this.fixture.sourceSchema(true);
  }

  async getInitialCursor(): Promise<null> {
    return null;
  }

  async getWatermark(): Promise<ConnectorWatermark | undefined> {
    return this.capabilities.has("SOURCE_WATERMARKS") ? this.fixture.watermark() : undefined;
  }

  async fetchPage(request: ConnectorFetchRequest): Promise<ConnectorFetchPage<SyntheticRawRecord>> {
    const authentication = await this.getAuthenticationState(request.context);
    if (authentication.status === "EXPIRED") {
      throw new ConnectorFetchError({
        code: "AUTH_EXPIRED",
        message: "Synthetic provider authentication expired.",
        retryable: false,
      });
    }
    if (authentication.status === "PERMISSION_LOST") {
      throw new ConnectorFetchError({
        code: "PERMISSION_LOST",
        message: "Synthetic provider read permission was removed.",
        retryable: false,
      });
    }
    if (this.fixture.activeScenario === "api_timeout") {
      throw new ConnectorFetchError({
        code: "TIMEOUT",
        message: "Synthetic provider timed out.",
        retryable: true,
      });
    }
    if (
      this.fixture.activeScenario === "rate_limiting" ||
      this.fixture.activeScenario === "retry_after"
    ) {
      throw new ConnectorFetchError({
        code: "RATE_LIMITED",
        message: "Synthetic provider rate limit reached.",
        retryable: true,
        retryAfterSeconds: this.fixture.activeScenario === "retry_after" ? 60 : undefined,
      });
    }

    const records = this.fixture.rawRecords();
    const offset = request.cursor ? cursorOffset(request.cursor.value) : 0;
    const pageSize = Math.max(1, Math.min(request.pageSize, 2));
    const pageRecords = records.slice(offset, offset + pageSize);
    const nextOffset = offset + pageRecords.length;
    const hasMore = nextOffset < records.length;
    const partial = this.fixture.activeScenario === "partial_page";
    return {
      responseId: `${this.identity.id}:${this.fixture.activeScenario}:${offset}`,
      records: partial ? pageRecords.slice(0, 1) : pageRecords,
      nextCursor: hasMore || partial ? cursorFor(nextOffset) : null,
      hasMore: hasMore || partial,
      partial,
      fetchedAt: FIXTURE_NOW,
      sourceSchema: this.fixture.sourceSchema(true),
      watermark: this.capabilities.has("SOURCE_WATERMARKS") ? this.fixture.watermark() : undefined,
    };
  }

  async normalizeStagingRecords(
    input: ConnectorNormalizationInput<SyntheticRawRecord>,
  ): Promise<ConnectorNormalizationResult> {
    const records: ConnectorStagingRecord[] = [];
    const rejected: ConnectorNormalizationResult["rejected"][number][] = [];
    let previousOccurredAt: number | undefined;

    input.page.records.forEach((raw) => {
      if (raw.enumValue && raw.enumValue !== "KNOWN") {
        rejected.push({
          sourceRecordId: raw.id,
          code: "UNKNOWN_ENUM",
          message: "Synthetic provider returned an unmapped enum value.",
        });
        return;
      }

      const occurredAt = new Date(raw.occurredAt).toISOString();
      const receivedAt = new Date(raw.receivedAt).toISOString();
      const occurredTimestamp = Date.parse(occurredAt);
      const deliveryTiming =
        this.fixture.activeScenario === "late_event"
          ? "LATE"
          : previousOccurredAt !== undefined && occurredTimestamp < previousOccurredAt
            ? "OUT_OF_ORDER"
            : "IN_ORDER";
      previousOccurredAt = occurredTimestamp;

      const operation: ConnectorStagingOperation = raw.tombstone
        ? "TOMBSTONE"
        : (raw.operation ?? "UPSERT");
      const recordId = deterministicUuid(
        `${this.identity.id}|${raw.sourceIdentity}|${raw.id}|${raw.revision}`,
      );
      const targetRecordId = raw.targetId
        ? deterministicUuid(
            `${this.identity.id}|${raw.sourceIdentity}|${raw.targetId}|${raw.targetRevision ?? 1}`,
          )
        : undefined;
      const originalOffset = /([+-]\d{2}:\d{2})$/.exec(raw.occurredAt)?.[1];
      const metadata = {
        sourceSchemaVersion: input.page.sourceSchema.version,
        ...(originalOffset ? { originalOccurredAt: raw.occurredAt, originalOffset } : {}),
      };
      const commonRow = {
        record_id: recordId,
        tenant_id: input.context.tenantId,
        business_id: input.context.businessId,
        provider: this.identity.id,
        source_identity: raw.sourceIdentity,
        source_record_id: raw.id,
        payload_version: String(raw.revision),
        idempotency_key: `${raw.sourceIdentity}:${raw.id}:${raw.revision}:${operation}`,
        occurred_at: occurredAt,
        received_at: receivedAt,
        duplicate_status: "UNASSESSED",
        lineage_kind:
          operation === "UPSERT" ? "ORIGINAL" : operation === "TOMBSTONE" ? undefined : operation,
        lineage_target_id: targetRecordId,
        lineage_reason:
          operation === "UPSERT" || operation === "TOMBSTONE"
            ? undefined
            : "Synthetic provider lineage fixture.",
        metadata_json: JSON.stringify(metadata),
      };
      const m0Row = raw.tombstone
        ? undefined
        : this.fixture.descriptor.recordFamily === "PRODUCT_EVENT"
          ? {
              ...commonRow,
              record_type: "BEHAVIORAL_EVENT",
              event_name: raw.eventName,
              properties_json: JSON.stringify({ fixture: true }),
            }
          : {
              ...commonRow,
              record_type: "FINANCIAL_ENTRY",
              entry_kind: raw.entryKind,
              amount_minor: raw.amountMinor,
              currency: raw.currency,
              cost_category: raw.costCategory,
            };
      const qualitySignals =
        raw.currency && raw.currency !== "EUR"
          ? [
              {
                code: "CURRENCY_MISMATCH_REQUIRES_M0_REVIEW",
                message: "Source currency differs from the fixture reporting currency.",
                requiresQualityReview: true as const,
              },
            ]
          : raw.tombstone
            ? [
                {
                  code: "TOMBSTONE_REQUIRES_GOVERNED_RECONCILIATION",
                  message: "Deletion evidence cannot delete canonical history.",
                  requiresQualityReview: true as const,
                },
              ]
            : [];
      const payloadHash = sha256StagingPayload(
        m0Row ?? {
          tombstone: true,
          sourceIdentity: raw.sourceIdentity,
          sourceRecordId: raw.id,
        },
      );

      records.push({
        stagingSchemaVersion: measurementConnectorStagingVersion,
        stagingId: sha256(
          `${this.identity.id}|${raw.sourceIdentity}|${raw.id}|${raw.revision}|${operation}|${payloadHash}`,
        ),
        connector: this.identity,
        tenantId: input.context.tenantId,
        businessId: input.context.businessId,
        sourceIdentity: raw.sourceIdentity,
        sourceRecordId: raw.id,
        sourceSchemaVersion: input.page.sourceSchema.version,
        payloadVersion: String(raw.revision),
        operation,
        occurredAt,
        receivedAt,
        deliveryTiming,
        payloadHash,
        ...(m0Row ? { m0Row } : {}),
        qualitySignals,
      });
    });

    return { records, rejected };
  }

  async deduplicate(
    records: readonly ConnectorStagingRecord[],
    previousState: readonly ConnectorDedupeFingerprint[] = [],
  ): Promise<ConnectorDeduplicationResult> {
    const state = new Map(previousState.map((entry) => [entry.key, entry.payloadHash]));
    const unique: ConnectorStagingRecord[] = [];
    const duplicates: ConnectorStagingRecord[] = [];
    const conflicts: ConnectorStagingRecord[] = [];

    for (const record of records) {
      const key = `${record.connector.id}|${record.sourceIdentity}|${record.sourceRecordId}|${record.payloadVersion}|${record.operation}`;
      const previousHash = state.get(key);
      if (previousHash === undefined) {
        unique.push(record);
        state.set(key, record.payloadHash);
      } else if (previousHash === record.payloadHash) {
        duplicates.push(record);
      } else {
        conflicts.push(record);
      }
    }

    return {
      unique,
      duplicates,
      conflicts,
      state: [...state.entries()]
        .map(([key, payloadHash]) => ({ key, payloadHash }))
        .sort((left, right) => left.key.localeCompare(right.key)),
    };
  }

  async handleCorrectionOrReversal(
    record: ConnectorStagingRecord,
    knownTargetRecordIds: ReadonlySet<string>,
  ): Promise<ConnectorCorrectionResult> {
    if (!["CORRECTION", "REVERSAL", "REFUND"].includes(record.operation)) {
      return { status: "NOT_APPLICABLE", reason: "Record is not correction lineage." };
    }
    const target = record.m0Row?.lineage_target_id;
    if (typeof target !== "string" || !knownTargetRecordIds.has(target)) {
      return { status: "REJECTED", reason: "Correction target is not present in known staging." };
    }
    return { status: "ACCEPTED", record };
  }

  async reportHealth(context: ConnectorContext): Promise<ConnectorHealthReport> {
    const authentication = await this.getAuthenticationState(context);
    if (authentication.status !== "AUTHENTICATED") {
      return { status: "BLOCKED", checkedAt: FIXTURE_NOW, issues: [authentication.status] };
    }
    if (
      ["api_timeout", "rate_limiting", "retry_after", "schema_drift"].includes(
        this.fixture.activeScenario,
      )
    ) {
      return { status: "DEGRADED", checkedAt: FIXTURE_NOW, issues: [this.fixture.activeScenario] };
    }
    return { status: "HEALTHY", checkedAt: FIXTURE_NOW, issues: [] };
  }

  async reportRateLimitState(): Promise<ConnectorRateLimitState> {
    if (
      this.fixture.activeScenario === "rate_limiting" ||
      this.fixture.activeScenario === "retry_after"
    ) {
      return {
        status: "LIMITED",
        checkedAt: FIXTURE_NOW,
        remaining: 0,
        retryAfterSeconds: this.fixture.activeScenario === "retry_after" ? 60 : undefined,
      };
    }
    return { status: "AVAILABLE", checkedAt: FIXTURE_NOW, remaining: 100 };
  }

  async reportSchemaDrift(): Promise<ConnectorSchemaDriftReport> {
    const expected = this.fixture.sourceSchema(false);
    const observed = this.fixture.sourceSchema(true);
    const drifted = expected.fingerprint !== observed.fingerprint;
    return {
      status: drifted ? "DRIFTED" : "STABLE",
      expected,
      observed,
      issues: drifted ? ["Observed synthetic source schema differs from the pinned schema."] : [],
    };
  }

  async checkpoint(
    context: ConnectorContext,
    page: ConnectorFetchPage<SyntheticRawRecord>,
  ): Promise<ConnectorCheckpoint> {
    if (page.partial) {
      throw new ConnectorCheckpointRefusedError(
        "A partial page cannot advance the durable connector checkpoint.",
      );
    }
    return {
      schemaVersion: "measurement.connector-checkpoint.v1",
      connectorId: this.identity.id,
      connectorVersion: this.identity.version,
      tenantId: context.tenantId,
      businessId: context.businessId,
      cursor: page.nextCursor,
      ...(page.watermark ? { watermark: page.watermark } : {}),
      sourceSchemaVersion: page.sourceSchema.version,
      checkpointedAt: page.fetchedAt,
    };
  }

  async resume(
    context: ConnectorContext,
    checkpoint: ConnectorCheckpoint,
  ): Promise<ConnectorResumeResult> {
    if (
      checkpoint.connectorId !== this.identity.id ||
      checkpoint.connectorVersion !== this.identity.version ||
      checkpoint.tenantId !== context.tenantId ||
      checkpoint.businessId !== context.businessId
    ) {
      throw new ConnectorCheckpointRefusedError(
        "Checkpoint identity, version, tenant, or business scope does not match.",
      );
    }
    return {
      cursor: checkpoint.cursor,
      ...(checkpoint.watermark ? { watermark: checkpoint.watermark } : {}),
    };
  }

  async reconcile(): Promise<ConnectorReconciliationReport> {
    if (this.fixture.activeScenario === "reconciliation_disagreement") {
      return {
        status: "DISAGREEMENT",
        expectedCount: 2,
        observedCount: 1,
        difference: -1,
        checkedAt: FIXTURE_NOW,
        issues: ["Synthetic provider summary exceeds normalized staging count by one."],
      };
    }
    return {
      status: "MATCH",
      expectedCount: 1,
      observedCount: 1,
      difference: 0,
      checkedAt: FIXTURE_NOW,
      issues: [],
    };
  }
}
