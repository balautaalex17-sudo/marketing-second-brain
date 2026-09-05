import { createHash } from "node:crypto";

import { canonicalJson } from "../../../snapshot";
import {
  ConnectorCheckpointRefusedError,
  ConnectorFetchError,
  measurementConnectorContractVersion,
  measurementConnectorStagingVersion,
  type ConnectorAuthenticationState,
  type ConnectorCapability,
  type ConnectorCheckpoint,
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
  type ConnectorStagingRecord,
  type ConnectorWatermark,
  type MeasurementConnector,
  type OpaqueCredentialReference,
} from "../../contracts";
import { connectorTextRequiresRedaction, isStrictOpaqueCredentialReference } from "../../security";
import { sha256StagingPayload } from "../../staging";
import { ConnectorTrustedPageRegistry } from "../../trusted-page";
import {
  Ga4TransportError,
  ga4ConnectorId,
  ga4ConnectorVersion,
  ga4ReadOnlyScope,
  ga4WriteCapableScope,
  type Ga4AuthenticationInspection,
  type Ga4QuotaSnapshot,
  type Ga4ReadOnlyConnectorConfig,
  type Ga4ReadOnlyConnectorDependencies,
  type Ga4ReportCaveats,
  type Ga4ReportRecord,
  type Ga4RunReportRequest,
} from "./contracts";

const MAX_WINDOW_DAYS = 31;
const MAX_ROWS = 10_000;
const MAX_PAGE_SIZE = 1_000;
const GA4_AGGREGATE_EVENT_NAME = "GA4_DAILY_EVENT_AGGREGATE";
const EXPECTED_DIMENSIONS = ["date", "streamId", "eventName"] as const;
const EXPECTED_METRIC = "eventCount" as const;
const quotaFieldNames = [
  "tokensPerDay",
  "tokensPerHour",
  "concurrentRequests",
  "serverErrorsPerProjectPerHour",
  "potentiallyThresholdedRequestsPerHour",
  "tokensPerProjectPerHour",
] as const;

interface ValidatedGa4Config {
  readonly context: ConnectorContext & { readonly credentialReference: OpaqueCredentialReference };
  readonly property: string;
  readonly dateRange: { readonly startDate: string; readonly endDate: string };
  readonly maxRows: number;
  readonly maxPageSize: number;
  readonly maxWindowDays: number;
  readonly lateAfterHours: number;
}

interface ParsedGa4Response {
  readonly records: readonly Ga4ReportRecord[];
  readonly rowCount: number;
  readonly caveats: Ga4ReportCaveats;
  readonly quotaRemaining?: number;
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

function plainRecord(value: unknown): Readonly<Record<string, unknown>> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  try {
    const prototype = Object.getPrototypeOf(value) as unknown;
    if (prototype !== Object.prototype && prototype !== null) return undefined;
    if (Object.getOwnPropertySymbols(value).length > 0) return undefined;
    const descriptors = Object.getOwnPropertyDescriptors(value);
    if (
      Object.values(descriptors).some(
        (descriptor) => !("value" in descriptor) || descriptor.enumerable !== true,
      )
    ) {
      return undefined;
    }
    return Object.fromEntries(
      Object.entries(descriptors).map(([key, descriptor]) => [key, descriptor.value]),
    );
  } catch {
    return undefined;
  }
}

function hasOnlyKeys(
  value: Readonly<Record<string, unknown>>,
  allowed: readonly string[],
): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

function readPositiveInteger(value: unknown, fallback: number, maximum: number): number {
  const resolved = value === undefined ? fallback : value;
  if (!Number.isInteger(resolved) || Number(resolved) < 1 || Number(resolved) > maximum) {
    throw new Error(`GA4 connector bound must be an integer from 1 to ${maximum}.`);
  }
  return Number(resolved);
}

function parseDate(value: unknown): { readonly value: string; readonly timestamp: number } {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("GA4 report dates must use YYYY-MM-DD.");
  }
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== value) {
    throw new Error("GA4 report date is invalid.");
  }
  return { value, timestamp };
}

function validateConfig(input: unknown): ValidatedGa4Config {
  const value = plainRecord(input);
  if (
    !value ||
    !hasOnlyKeys(value, [
      "property",
      "context",
      "dateRange",
      "maxRows",
      "maxPageSize",
      "maxWindowDays",
      "lateAfterHours",
    ])
  ) {
    throw new Error("GA4 connector configuration contains unsupported fields.");
  }
  const context = plainRecord(value.context);
  if (
    !context ||
    !hasOnlyKeys(context, ["tenantId", "businessId", "connectionId", "credentialReference"]) ||
    [context.tenantId, context.businessId, context.connectionId].some(
      (entry) =>
        typeof entry !== "string" ||
        !/^[A-Za-z0-9._-]{1,128}$/.test(entry) ||
        connectorTextRequiresRedaction(entry),
    ) ||
    !isStrictOpaqueCredentialReference(context.credentialReference)
  ) {
    throw new Error("GA4 connector requires one valid configured connection context.");
  }
  if (typeof value.property !== "string" || !/^properties\/[1-9]\d{0,19}$/.test(value.property)) {
    throw new Error("GA4 property must use the form properties/<numeric-property-id>.");
  }
  const range = plainRecord(value.dateRange);
  if (!range || !hasOnlyKeys(range, ["startDate", "endDate"])) {
    throw new Error("GA4 dateRange must contain only startDate and endDate.");
  }
  const startDate = parseDate(range.startDate);
  const endDate = parseDate(range.endDate);
  if (endDate.timestamp < startDate.timestamp) {
    throw new Error("GA4 report endDate cannot precede startDate.");
  }
  const maxWindowDays = readPositiveInteger(value.maxWindowDays, MAX_WINDOW_DAYS, MAX_WINDOW_DAYS);
  const windowDays = Math.floor((endDate.timestamp - startDate.timestamp) / 86_400_000) + 1;
  if (windowDays > maxWindowDays) {
    throw new Error(`GA4 report window exceeds the ${maxWindowDays}-day bound.`);
  }
  return Object.freeze({
    context: Object.freeze({
      tenantId: context.tenantId as string,
      businessId: context.businessId as string,
      connectionId: context.connectionId as string,
      credentialReference: context.credentialReference,
    }),
    property: value.property,
    dateRange: Object.freeze({ startDate: startDate.value, endDate: endDate.value }),
    maxRows: readPositiveInteger(value.maxRows, MAX_ROWS, MAX_ROWS),
    maxPageSize: readPositiveInteger(value.maxPageSize, MAX_PAGE_SIZE, MAX_PAGE_SIZE),
    maxWindowDays,
    lateAfterHours: readPositiveInteger(value.lateAfterHours, 72, 24 * 30),
  });
}

export function ga4ExpectedSourceSchema(): ConnectorSourceSchema {
  const version = "v1beta:date-streamId-eventName:eventCount";
  return Object.freeze({
    name: "ga4-data-api-run-report",
    version,
    fingerprint: sha256(`ga4-data-api-run-report|${version}`),
  });
}

function schemaDrift(): ConnectorFetchError {
  return new ConnectorFetchError({
    code: "SCHEMA_DRIFT",
    message: "GA4 response does not match the pinned read-only report schema.",
    retryable: false,
  });
}

function readStringValue(value: unknown): string {
  const object = plainRecord(value);
  if (!object || !hasOnlyKeys(object, ["value"]) || typeof object.value !== "string") {
    throw schemaDrift();
  }
  return object.value;
}

function parseSampling(value: unknown): Ga4ReportCaveats["samplingMetadatas"] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw schemaDrift();
  return value.map((entry) => {
    const object = plainRecord(entry);
    if (
      !object ||
      !hasOnlyKeys(object, ["samplesReadCount", "samplingSpaceSize"]) ||
      typeof object.samplesReadCount !== "string" ||
      !/^\d+$/.test(object.samplesReadCount) ||
      typeof object.samplingSpaceSize !== "string" ||
      !/^[1-9]\d*$/.test(object.samplingSpaceSize)
    ) {
      throw schemaDrift();
    }
    return {
      samplesReadCount: object.samplesReadCount,
      samplingSpaceSize: object.samplingSpaceSize,
    };
  });
}

function hasSchemaRestrictions(value: unknown): boolean {
  if (value === undefined) return false;
  const object = plainRecord(value);
  if (!object || !hasOnlyKeys(object, ["activeMetricRestrictions"])) throw schemaDrift();
  if (!Array.isArray(object.activeMetricRestrictions)) throw schemaDrift();
  for (const restriction of object.activeMetricRestrictions) {
    const entry = plainRecord(restriction);
    if (
      !entry ||
      !hasOnlyKeys(entry, ["metricName", "restrictedMetricTypes"]) ||
      typeof entry.metricName !== "string" ||
      !Array.isArray(entry.restrictedMetricTypes) ||
      entry.restrictedMetricTypes.some((type) => typeof type !== "string")
    ) {
      throw schemaDrift();
    }
  }
  return object.activeMetricRestrictions.length > 0;
}

function readMetadata(value: unknown): {
  readonly timeZone: string;
  readonly sampled: Ga4ReportCaveats["samplingMetadatas"];
  readonly subjectToThresholding: boolean;
  readonly dataLossFromOtherRow: boolean;
  readonly schemaRestricted: boolean;
} {
  const object = plainRecord(value ?? {});
  if (
    !object ||
    !hasOnlyKeys(object, [
      "dataLossFromOtherRow",
      "samplingMetadatas",
      "schemaRestrictionResponse",
      "currencyCode",
      "timeZone",
      "emptyReason",
      "subjectToThresholding",
    ])
  ) {
    throw schemaDrift();
  }
  for (const booleanField of ["dataLossFromOtherRow", "subjectToThresholding"] as const) {
    if (object[booleanField] !== undefined && typeof object[booleanField] !== "boolean") {
      throw schemaDrift();
    }
  }
  for (const stringField of ["currencyCode", "timeZone", "emptyReason"] as const) {
    if (object[stringField] !== undefined && typeof object[stringField] !== "string") {
      throw schemaDrift();
    }
  }
  const timeZone = typeof object.timeZone === "string" ? object.timeZone : "UTC";
  if (
    timeZone.length > 100 ||
    !/^[A-Za-z0-9_+./-]+$/.test(timeZone) ||
    connectorTextRequiresRedaction(timeZone)
  ) {
    throw schemaDrift();
  }
  return {
    timeZone,
    sampled: parseSampling(object.samplingMetadatas),
    subjectToThresholding: object.subjectToThresholding === true,
    dataLossFromOtherRow: object.dataLossFromOtherRow === true,
    schemaRestricted: hasSchemaRestrictions(object.schemaRestrictionResponse),
  };
}

function readQuotaRemaining(value: unknown): number | undefined {
  if (value === undefined) return undefined;
  const object = plainRecord(value);
  if (!object || !hasOnlyKeys(object, quotaFieldNames)) throw schemaDrift();
  const remaining: number[] = [];
  for (const field of quotaFieldNames) {
    const status = object[field];
    if (status === undefined) continue;
    const entry = plainRecord(status);
    if (
      !entry ||
      !hasOnlyKeys(entry, ["consumed", "remaining"]) ||
      !Number.isInteger(entry.consumed) ||
      Number(entry.consumed) < 0 ||
      !Number.isInteger(entry.remaining) ||
      Number(entry.remaining) < 0
    ) {
      throw schemaDrift();
    }
    remaining.push(Number(entry.remaining));
  }
  return remaining.length ? Math.min(...remaining) : undefined;
}

function parseResponse(
  value: unknown,
  offset: number,
  limit: number,
  maxRows: number,
): ParsedGa4Response {
  const object = plainRecord(value);
  if (
    !object ||
    !hasOnlyKeys(object, [
      "dimensionHeaders",
      "metricHeaders",
      "rows",
      "rowCount",
      "metadata",
      "propertyQuota",
      "kind",
    ]) ||
    !Array.isArray(object.dimensionHeaders) ||
    !Array.isArray(object.metricHeaders) ||
    !Array.isArray(object.rows) ||
    !Number.isSafeInteger(object.rowCount) ||
    Number(object.rowCount) < 0 ||
    object.rows.length > limit ||
    offset + object.rows.length > maxRows ||
    Number(object.rowCount) < offset + object.rows.length ||
    (object.kind !== undefined && object.kind !== "analyticsData#runReport")
  ) {
    throw schemaDrift();
  }
  const dimensionNames = object.dimensionHeaders.map((header) => {
    const entry = plainRecord(header);
    if (!entry || !hasOnlyKeys(entry, ["name"]) || typeof entry.name !== "string") {
      throw schemaDrift();
    }
    return entry.name;
  });
  if (canonicalJson(dimensionNames) !== canonicalJson(EXPECTED_DIMENSIONS)) throw schemaDrift();
  if (object.metricHeaders.length !== 1) throw schemaDrift();
  const metricHeader = plainRecord(object.metricHeaders[0]);
  if (
    !metricHeader ||
    !hasOnlyKeys(metricHeader, ["name", "type"]) ||
    metricHeader.name !== EXPECTED_METRIC ||
    typeof metricHeader.type !== "string"
  ) {
    throw schemaDrift();
  }
  const metadata = readMetadata(object.metadata);
  const rowCount = Number(object.rowCount);
  const caveats: Ga4ReportCaveats = Object.freeze({
    sampled: metadata.sampled.length > 0,
    subjectToThresholding: metadata.subjectToThresholding,
    dataLossFromOtherRow: metadata.dataLossFromOtherRow,
    schemaRestricted: metadata.schemaRestricted,
    truncatedByConnectorRowLimit: rowCount > maxRows,
    samplingMetadatas: Object.freeze(metadata.sampled.map((entry) => Object.freeze({ ...entry }))),
  });
  const records = object.rows.map((row, index): Ga4ReportRecord => {
    const entry = plainRecord(row);
    if (
      !entry ||
      !hasOnlyKeys(entry, ["dimensionValues", "metricValues"]) ||
      !Array.isArray(entry.dimensionValues) ||
      entry.dimensionValues.length !== 3 ||
      !Array.isArray(entry.metricValues) ||
      entry.metricValues.length !== 1
    ) {
      throw schemaDrift();
    }
    return Object.freeze({
      sourceDate: readStringValue(entry.dimensionValues[0]),
      streamId: readStringValue(entry.dimensionValues[1]),
      eventName: readStringValue(entry.dimensionValues[2]),
      eventCount: readStringValue(entry.metricValues[0]),
      metricType: metricHeader.type as string,
      propertyTimeZone: metadata.timeZone,
      rowOffset: offset + index,
      caveats,
    });
  });
  return {
    records,
    rowCount,
    caveats,
    quotaRemaining: readQuotaRemaining(object.propertyQuota),
  };
}

function normalizeAuthentication(
  inspection: Ga4AuthenticationInspection,
  credentialReference: OpaqueCredentialReference,
): ConnectorAuthenticationState {
  const allowedStatuses: readonly ConnectorAuthenticationState["status"][] = [
    "AUTHENTICATED",
    "NOT_CONFIGURED",
    "EXPIRED",
    "REVOKED",
    "PERMISSION_LOST",
  ];
  const validCheckedAt = Number.isFinite(Date.parse(inspection.checkedAt));
  const validScopes = inspection.grantedScopes.filter(
    (scope): scope is string =>
      typeof scope === "string" && scope.length <= 200 && !connectorTextRequiresRedaction(scope),
  );
  const validTemporalEvidence =
    (!inspection.expiresAt || Number.isFinite(Date.parse(inspection.expiresAt))) &&
    (!inspection.revokedAt || Number.isFinite(Date.parse(inspection.revokedAt)));
  const status =
    allowedStatuses.includes(inspection.status) &&
    validCheckedAt &&
    validTemporalEvidence &&
    validScopes.length === inspection.grantedScopes.length
      ? inspection.status
      : "PERMISSION_LOST";
  const grantedScopes = [...new Set(validScopes)].sort();
  return Object.freeze({
    status,
    checkedAt: validCheckedAt ? inspection.checkedAt : "1970-01-01T00:00:00.000Z",
    grantedScopes: Object.freeze(grantedScopes),
    missingScopes: Object.freeze(
      grantedScopes.includes(ga4ReadOnlyScope) ? [] : [ga4ReadOnlyScope],
    ),
    ...(inspection.expiresAt && Number.isFinite(Date.parse(inspection.expiresAt))
      ? { expiresAt: inspection.expiresAt }
      : {}),
    ...(inspection.revokedAt && Number.isFinite(Date.parse(inspection.revokedAt))
      ? { revokedAt: inspection.revokedAt }
      : {}),
    credentialReference,
  });
}

function queryFingerprint(config: ValidatedGa4Config): string {
  return sha256(
    canonicalJson({
      property: config.property,
      dateRange: config.dateRange,
      dimensions: EXPECTED_DIMENSIONS,
      metric: EXPECTED_METRIC,
      maxRows: config.maxRows,
    }),
  ).slice(0, 24);
}

function cursorFor(config: ValidatedGa4Config, offset: number) {
  return {
    schemaVersion: "measurement.connector-cursor.v1" as const,
    value: `ga4:v1:${queryFingerprint(config)}:${offset}`,
  };
}

function cursorOffset(config: ValidatedGa4Config, value: string): number {
  const match = /^ga4:v1:([a-f0-9]{24}):(\d+)$/.exec(value);
  if (!match || match[1] !== queryFingerprint(config)) {
    throw new ConnectorFetchError({
      code: "INVALID_REQUEST",
      message: "GA4 cursor does not match the configured report.",
      retryable: false,
    });
  }
  const offset = Number(match[2]);
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > config.maxRows) {
    throw new ConnectorFetchError({
      code: "INVALID_REQUEST",
      message: "GA4 cursor offset is outside the connector row bound.",
      retryable: false,
    });
  }
  return offset;
}

function buildRequest(
  config: ValidatedGa4Config,
  offset: number,
  limit: number,
): Ga4RunReportRequest {
  const request: Ga4RunReportRequest = {
    dateRanges: [Object.freeze({ ...config.dateRange })],
    dimensions: [
      Object.freeze({ name: "date" as const }),
      Object.freeze({ name: "streamId" as const }),
      Object.freeze({ name: "eventName" as const }),
    ],
    metrics: [Object.freeze({ name: "eventCount" as const })],
    orderBys: [
      Object.freeze({
        desc: false as const,
        dimension: Object.freeze({
          dimensionName: "date" as const,
          orderType: "ALPHANUMERIC" as const,
        }),
      }),
      Object.freeze({
        desc: false as const,
        dimension: Object.freeze({
          dimensionName: "streamId" as const,
          orderType: "NUMERIC" as const,
        }),
      }),
      Object.freeze({
        desc: false as const,
        dimension: Object.freeze({
          dimensionName: "eventName" as const,
          orderType: "ALPHANUMERIC" as const,
        }),
      }),
    ],
    keepEmptyRows: false as const,
    returnPropertyQuota: true as const,
    offset: String(offset),
    limit: String(limit),
  };
  return Object.freeze(request);
}

function mapTransportError(error: unknown): ConnectorFetchError {
  if (!(error instanceof Ga4TransportError)) {
    return new ConnectorFetchError({
      code: "PROVIDER_ERROR",
      message: "GA4 provider request failed without a recognized transport classification.",
      retryable: false,
    });
  }
  const mapped = {
    TIMEOUT: { code: "TIMEOUT" as const, retryable: true },
    RATE_LIMITED: { code: "RATE_LIMITED" as const, retryable: true },
    QUOTA_EXHAUSTED: { code: "QUOTA_EXHAUSTED" as const, retryable: true },
    AUTH_EXPIRED: { code: "AUTH_EXPIRED" as const, retryable: false },
    AUTH_REVOKED: { code: "AUTH_REVOKED" as const, retryable: false },
    PERMISSION_LOST: { code: "PERMISSION_LOST" as const, retryable: false },
    PROVIDER_ERROR: { code: "PROVIDER_ERROR" as const, retryable: true },
  }[error.kind];
  return new ConnectorFetchError({
    ...mapped,
    message: `GA4 request failed with typed code ${mapped.code}.`,
    ...(error.retryAfterSeconds === undefined
      ? {}
      : { retryAfterSeconds: error.retryAfterSeconds }),
  });
}

function sourceDateToOccurredAt(value: string): string | undefined {
  if (!/^\d{8}$/.test(value)) return undefined;
  const formatted = `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;
  try {
    return parseDate(formatted).value + "T00:00:00.000Z";
  } catch {
    return undefined;
  }
}

function qualitySignals(record: Ga4ReportRecord) {
  const signals = [
    {
      code: "GA4_AGGREGATED_REPORT_NOT_EVENT_LEVEL",
      message: "GA4 runReport rows are aggregates, not individual behavioral events.",
      requiresQualityReview: true as const,
    },
    {
      code: "GA4_PROVIDER_REPORT_NOT_CAUSAL",
      message: "GA4 reporting output cannot establish incremental or causal attribution.",
      requiresQualityReview: true as const,
    },
    {
      code: "GA4_DATE_BUCKET_NOT_EVENT_TIMESTAMP",
      message: "The source date bucket is retained; its UTC timestamp is only a staging boundary.",
      requiresQualityReview: true as const,
    },
  ];
  if (record.caveats.sampled)
    signals.push({
      code: "GA4_SAMPLED_REPORT",
      message: "GA4 reported sampling metadata for this result.",
      requiresQualityReview: true as const,
    });
  if (record.caveats.subjectToThresholding)
    signals.push({
      code: "GA4_THRESHOLDING_APPLIED",
      message: "GA4 reported that privacy thresholding applies to this result.",
      requiresQualityReview: true as const,
    });
  if (record.caveats.dataLossFromOtherRow)
    signals.push({
      code: "GA4_HIGH_CARDINALITY_DATA_LOSS",
      message: "GA4 reported data loss into the high-cardinality other row.",
      requiresQualityReview: true as const,
    });
  if (record.caveats.schemaRestricted)
    signals.push({
      code: "GA4_SCHEMA_RESTRICTION_APPLIED",
      message: "GA4 reported an active metric-access restriction.",
      requiresQualityReview: true as const,
    });
  if (record.caveats.truncatedByConnectorRowLimit)
    signals.push({
      code: "GA4_CONNECTOR_ROW_LIMIT_TRUNCATION",
      message: "The provider row count exceeds the connector's bounded extraction limit.",
      requiresQualityReview: true as const,
    });
  return Object.freeze(signals);
}

function validateObservedSchema(value: ConnectorSourceSchema): ConnectorSourceSchema | undefined {
  const object = plainRecord(value);
  if (
    !object ||
    !hasOnlyKeys(object, ["name", "version", "fingerprint"]) ||
    typeof object.name !== "string" ||
    typeof object.version !== "string" ||
    typeof object.fingerprint !== "string" ||
    !/^[a-f0-9]{64}$/.test(object.fingerprint) ||
    [object.name, object.version, object.fingerprint].some((entry) =>
      connectorTextRequiresRedaction(String(entry)),
    )
  ) {
    return undefined;
  }
  return Object.freeze({
    name: object.name,
    version: object.version,
    fingerprint: object.fingerprint,
  });
}

export class Ga4ReadOnlyConnector implements MeasurementConnector<Ga4ReportRecord> {
  readonly identity = Object.freeze({
    id: ga4ConnectorId,
    displayName: "Google Analytics 4 Data API Read-only",
    version: ga4ConnectorVersion,
    contractVersion: measurementConnectorContractVersion,
  });
  readonly capabilities: ReadonlySet<ConnectorCapability> = new Set([
    "BEHAVIORAL_EVENTS",
    "PAGINATION",
    "SOURCE_WATERMARKS",
  ]);
  private readonly config: ValidatedGa4Config;
  private readonly dependencies: Ga4ReadOnlyConnectorDependencies;
  private quota?: Ga4QuotaSnapshot;
  private lastWatermark?: ConnectorWatermark;
  private lastFetchIssue?: ConnectorFetchError["code"];
  private lastRetryAfterSeconds?: number;
  private readonly trustedPages = new ConnectorTrustedPageRegistry<Ga4ReportRecord>();

  constructor(config: Ga4ReadOnlyConnectorConfig, dependencies: Ga4ReadOnlyConnectorDependencies) {
    this.config = validateConfig(config);
    if (
      !dependencies ||
      typeof dependencies.authentication?.inspect !== "function" ||
      typeof dependencies.transport?.runReport !== "function" ||
      typeof dependencies.sourceSchema?.inspect !== "function" ||
      typeof dependencies.clock !== "function"
    ) {
      throw new Error(
        "GA4 connector requires injected auth, transport, schema, and clock services.",
      );
    }
    this.dependencies = dependencies;
  }

  private credentialReference(context: ConnectorContext): OpaqueCredentialReference {
    const expected = this.config.context;
    if (
      context.tenantId !== expected.tenantId ||
      context.businessId !== expected.businessId ||
      context.connectionId !== expected.connectionId ||
      !isStrictOpaqueCredentialReference(context.credentialReference) ||
      context.credentialReference.referenceId !== expected.credentialReference.referenceId
    ) {
      throw new ConnectorFetchError({
        code: "PERMISSION_LOST",
        message: "GA4 connector trusted scope does not match the configured connection.",
        retryable: false,
      });
    }
    return context.credentialReference;
  }

  async getAuthenticationState(context: ConnectorContext): Promise<ConnectorAuthenticationState> {
    const credentialReference = this.credentialReference(context);
    try {
      const inspection = await this.dependencies.authentication.inspect({
        context,
        property: this.config.property,
        credentialReference,
      });
      return normalizeAuthentication(inspection, credentialReference);
    } catch {
      return {
        status: "PERMISSION_LOST",
        checkedAt: this.dependencies.clock(),
        grantedScopes: [],
        missingScopes: [ga4ReadOnlyScope],
        credentialReference,
      };
    }
  }

  private async assertFetchAuthority(
    context: ConnectorContext,
  ): Promise<OpaqueCredentialReference> {
    const credentialReference = this.credentialReference(context);
    const authentication = await this.getAuthenticationState(context);
    const now = Date.parse(this.dependencies.clock());
    if (!Number.isFinite(now)) {
      throw new ConnectorFetchError({
        code: "INVALID_REQUEST",
        message: "GA4 connector clock is invalid.",
        retryable: false,
      });
    }
    const expiresAt = authentication.expiresAt ? Date.parse(authentication.expiresAt) : null;
    const revokedAt = authentication.revokedAt ? Date.parse(authentication.revokedAt) : null;
    if (
      (authentication.expiresAt && !Number.isFinite(expiresAt)) ||
      (authentication.revokedAt && !Number.isFinite(revokedAt))
    ) {
      throw new ConnectorFetchError({
        code: "PERMISSION_LOST",
        message: "GA4 authentication evidence is invalid.",
        retryable: false,
      });
    }
    if (authentication.status === "EXPIRED" || (expiresAt !== null && expiresAt <= now)) {
      throw new ConnectorFetchError({
        code: "AUTH_EXPIRED",
        message: "GA4 authentication is expired.",
        retryable: false,
      });
    }
    if (authentication.status === "REVOKED" || (revokedAt !== null && revokedAt <= now)) {
      throw new ConnectorFetchError({
        code: "AUTH_REVOKED",
        message: "GA4 authentication is revoked.",
        retryable: false,
      });
    }
    const exactReadOnlyScope =
      authentication.status === "AUTHENTICATED" &&
      authentication.grantedScopes.length === 1 &&
      authentication.grantedScopes[0] === ga4ReadOnlyScope &&
      !authentication.grantedScopes.includes(ga4WriteCapableScope);
    if (!exactReadOnlyScope) {
      throw new ConnectorFetchError({
        code: "PERMISSION_LOST",
        message: "GA4 connection lacks the exact least-privilege read-only scope.",
        retryable: false,
      });
    }
    const endDate = Date.parse(`${this.config.dateRange.endDate}T00:00:00.000Z`);
    if (endDate > now) {
      throw new ConnectorFetchError({
        code: "INVALID_REQUEST",
        message: "GA4 report window cannot end in the future.",
        retryable: false,
      });
    }
    return credentialReference;
  }

  async getSourceSchema(context: ConnectorContext): Promise<ConnectorSourceSchema> {
    const credentialReference = this.credentialReference(context);
    const observed = await this.dependencies.sourceSchema.inspect({
      context,
      property: this.config.property,
      credentialReference,
    });
    const validated = validateObservedSchema(observed);
    if (!validated) throw schemaDrift();
    return validated;
  }

  async getInitialCursor(context: ConnectorContext): Promise<null> {
    this.credentialReference(context);
    this.trustedPages.reset();
    return null;
  }

  async getWatermark(context: ConnectorContext): Promise<ConnectorWatermark | undefined> {
    this.credentialReference(context);
    return this.lastWatermark;
  }

  async fetchPage(request: ConnectorFetchRequest): Promise<ConnectorFetchPage<Ga4ReportRecord>> {
    const credentialReference = await this.assertFetchAuthority(request.context);
    if (request.cursor && request.cursor.schemaVersion !== "measurement.connector-cursor.v1") {
      throw new ConnectorFetchError({
        code: "INVALID_REQUEST",
        message: "GA4 cursor schema version is invalid.",
        retryable: false,
      });
    }
    let sourceSchema: ConnectorSourceSchema;
    try {
      sourceSchema = await this.getSourceSchema(request.context);
    } catch {
      throw schemaDrift();
    }
    const expectedSchema = ga4ExpectedSourceSchema();
    if (
      sourceSchema.name !== expectedSchema.name ||
      sourceSchema.version !== expectedSchema.version ||
      sourceSchema.fingerprint !== expectedSchema.fingerprint
    ) {
      throw schemaDrift();
    }
    if (!Number.isInteger(request.pageSize) || request.pageSize < 1) {
      throw new ConnectorFetchError({
        code: "INVALID_REQUEST",
        message: "GA4 pageSize must be a positive integer.",
        retryable: false,
      });
    }
    const offset = request.cursor ? cursorOffset(this.config, request.cursor.value) : 0;
    const remaining = this.config.maxRows - offset;
    if (remaining <= 0) {
      throw new ConnectorFetchError({
        code: "INVALID_REQUEST",
        message: "GA4 cursor has reached the configured row limit.",
        retryable: false,
      });
    }
    const limit = Math.min(request.pageSize, this.config.maxPageSize, remaining);
    const providerRequest = buildRequest(this.config, offset, limit);
    const fetchedAt = this.dependencies.clock();
    let parsed: ParsedGa4Response;
    try {
      const response = await this.dependencies.transport.runReport({
        context: request.context,
        property: this.config.property,
        credentialReference,
        request: providerRequest,
      });
      parsed = parseResponse(response, offset, limit, this.config.maxRows);
    } catch (error) {
      const mapped = error instanceof ConnectorFetchError ? error : mapTransportError(error);
      this.lastFetchIssue = mapped.code;
      this.lastRetryAfterSeconds = mapped.retryAfterSeconds;
      throw mapped;
    }
    if (parsed.quotaRemaining !== undefined) {
      this.quota = { checkedAt: fetchedAt, minimumRemaining: parsed.quotaRemaining };
    }
    this.lastFetchIssue = undefined;
    this.lastRetryAfterSeconds = undefined;
    const effectiveTotal = Math.min(parsed.rowCount, this.config.maxRows);
    const nextOffset = offset + parsed.records.length;
    const hasMore = nextOffset < effectiveTotal;
    const partial =
      (parsed.records.length < limit && hasMore) ||
      parsed.caveats.sampled ||
      parsed.caveats.subjectToThresholding ||
      parsed.caveats.dataLossFromOtherRow ||
      parsed.caveats.schemaRestricted ||
      parsed.caveats.truncatedByConnectorRowLimit;
    const watermark: ConnectorWatermark = {
      provider: "GA4",
      sourceIdentity: `ga4-property:${sha256(this.config.property).slice(0, 24)}`,
      occurredThrough: `${this.config.dateRange.endDate}T23:59:59.999Z`,
      receivedThrough: fetchedAt,
      capturedAt: fetchedAt,
      status: partial ? "PARTIAL" : "COMPLETE",
    };
    this.lastWatermark = watermark;
    return this.trustedPages.trust({
      responseId: `ga4:${sha256(canonicalJson({ request: providerRequest, rowCount: parsed.rowCount, records: parsed.records })).slice(0, 32)}`,
      records: parsed.records,
      nextCursor: hasMore ? cursorFor(this.config, nextOffset) : null,
      hasMore,
      partial,
      fetchedAt,
      sourceSchema,
      watermark,
    });
  }

  async normalizeStagingRecords(
    input: ConnectorNormalizationInput<Ga4ReportRecord>,
  ): Promise<ConnectorNormalizationResult> {
    this.credentialReference(input.context);
    this.trustedPages.assertTrusted(input.page);
    const records: ConnectorStagingRecord[] = [];
    const rejected: ConnectorNormalizationResult["rejected"][number][] = [];
    let previousOccurredAt: number | undefined;
    for (const raw of input.page.records) {
      if (raw.metricType !== "TYPE_INTEGER") {
        rejected.push({
          code: "UNKNOWN_ENUM",
          message: "GA4 returned an unsupported metric type.",
        });
        continue;
      }
      const occurredAt = sourceDateToOccurredAt(raw.sourceDate);
      const compactStartDate = this.config.dateRange.startDate.replaceAll("-", "");
      const compactEndDate = this.config.dateRange.endDate.replaceAll("-", "");
      if (
        !occurredAt ||
        raw.sourceDate < compactStartDate ||
        raw.sourceDate > compactEndDate ||
        !/^[1-9]\d{0,19}$/.test(raw.streamId) ||
        !/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(raw.eventName) ||
        connectorTextRequiresRedaction(raw.eventName) ||
        !/^\d{1,40}$/.test(raw.eventCount)
      ) {
        rejected.push({
          code: "INVALID_PROVIDER_ROW",
          message: "GA4 row contains an invalid or unsafe report value.",
        });
        continue;
      }
      const occurredTimestamp = Date.parse(occurredAt);
      const receivedTimestamp = Date.parse(input.page.fetchedAt);
      const late =
        Number.isFinite(receivedTimestamp) &&
        receivedTimestamp - occurredTimestamp > this.config.lateAfterHours * 3_600_000;
      const deliveryTiming =
        previousOccurredAt !== undefined && occurredTimestamp < previousOccurredAt
          ? "OUT_OF_ORDER"
          : late
            ? "LATE"
            : "IN_ORDER";
      previousOccurredAt = occurredTimestamp;
      const propertyHash = sha256(this.config.property).slice(0, 24);
      const sourceIdentity = `ga4-property:${propertyHash}:stream:${raw.streamId}`;
      const sourceRecordId = `daily-event:${sha256(`${raw.sourceDate}|${raw.eventName}`).slice(0, 32)}`;
      const fingerprint = queryFingerprint(this.config);
      const recordId = deterministicUuid(
        `${ga4ConnectorId}|${input.context.tenantId}|${input.context.businessId}|${sourceIdentity}|${sourceRecordId}|${fingerprint}`,
      );
      const metadata = {
        sourceAggregation: "GA4_RUN_REPORT_DATE_STREAM_EVENT",
        sourceDate: raw.sourceDate,
        propertyTimeZone: raw.propertyTimeZone,
        requestFingerprint: fingerprint,
        dateRange: this.config.dateRange,
        caveats: raw.caveats,
      };
      const m0Row = {
        record_id: recordId,
        tenant_id: input.context.tenantId,
        business_id: input.context.businessId,
        provider: ga4ConnectorId,
        source_identity: sourceIdentity,
        source_record_id: sourceRecordId,
        payload_version: `ga4-data-api-v1beta:${fingerprint}`,
        idempotency_key: `${sourceIdentity}:${sourceRecordId}:${fingerprint}`,
        occurred_at: occurredAt,
        received_at: input.page.fetchedAt,
        duplicate_status: "UNASSESSED",
        lineage_kind: "ORIGINAL",
        metadata_json: JSON.stringify(metadata),
        record_type: "BEHAVIORAL_EVENT",
        event_name: GA4_AGGREGATE_EVENT_NAME,
        properties_json: JSON.stringify({
          aggregate: true,
          providerEventName: raw.eventName,
          eventCount: raw.eventCount,
          sourceDate: raw.sourceDate,
          streamId: raw.streamId,
        }),
      };
      const payloadHash = sha256StagingPayload(m0Row);
      records.push({
        stagingSchemaVersion: measurementConnectorStagingVersion,
        stagingId: sha256(
          `${ga4ConnectorId}|${sourceIdentity}|${sourceRecordId}|${fingerprint}|${payloadHash}`,
        ),
        connector: this.identity,
        tenantId: input.context.tenantId,
        businessId: input.context.businessId,
        sourceIdentity,
        sourceRecordId,
        sourceSchemaVersion: input.page.sourceSchema.version,
        payloadVersion: `ga4-data-api-v1beta:${fingerprint}`,
        operation: "UPSERT",
        occurredAt,
        receivedAt: input.page.fetchedAt,
        deliveryTiming,
        payloadHash,
        m0Row,
        qualitySignals: qualitySignals(raw),
      });
    }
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
      const key = `${record.connector.id}|${record.sourceIdentity}|${record.sourceRecordId}|${record.payloadVersion}`;
      const previous = state.get(key);
      if (previous === undefined) {
        unique.push(record);
        state.set(key, record.payloadHash);
      } else if (previous === record.payloadHash) duplicates.push(record);
      else conflicts.push(record);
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

  async handleCorrectionOrReversal(): Promise<ConnectorCorrectionResult> {
    return {
      status: "NOT_APPLICABLE",
      reason: "GA4 aggregate reports do not declare correction or reversal lineage.",
    };
  }

  async reportHealth(context: ConnectorContext): Promise<ConnectorHealthReport> {
    const checkedAt = this.dependencies.clock();
    const authentication = await this.getAuthenticationState(context);
    if (authentication.status !== "AUTHENTICATED") {
      return { status: "BLOCKED", checkedAt, issues: ["GA4_READ_AUTHORITY_UNAVAILABLE"] };
    }
    const drift = await this.reportSchemaDrift(context);
    if (drift.status !== "STABLE" || this.lastFetchIssue) {
      return {
        status: "DEGRADED",
        checkedAt,
        issues: [
          ...(drift.status === "STABLE" ? [] : ["GA4_SCHEMA_NOT_STABLE"]),
          ...(this.lastFetchIssue ? [`GA4_FETCH_${this.lastFetchIssue}`] : []),
        ],
      };
    }
    return { status: "HEALTHY", checkedAt, issues: [] };
  }

  async reportRateLimitState(context: ConnectorContext): Promise<ConnectorRateLimitState> {
    this.credentialReference(context);
    const checkedAt = this.dependencies.clock();
    if (this.lastFetchIssue === "RATE_LIMITED" || this.lastFetchIssue === "QUOTA_EXHAUSTED") {
      return {
        status: "LIMITED",
        checkedAt,
        remaining: 0,
        ...(this.lastRetryAfterSeconds === undefined
          ? {}
          : { retryAfterSeconds: this.lastRetryAfterSeconds }),
      };
    }
    if (!this.quota) return { status: "UNKNOWN", checkedAt };
    return {
      status: this.quota.minimumRemaining === 0 ? "LIMITED" : "AVAILABLE",
      checkedAt: this.quota.checkedAt,
      remaining: this.quota.minimumRemaining,
    };
  }

  async reportSchemaDrift(context: ConnectorContext): Promise<ConnectorSchemaDriftReport> {
    const expected = ga4ExpectedSourceSchema();
    try {
      const observed = await this.getSourceSchema(context);
      const stable =
        observed.name === expected.name &&
        observed.version === expected.version &&
        observed.fingerprint === expected.fingerprint;
      return {
        status: stable ? "STABLE" : "DRIFTED",
        expected,
        observed,
        issues: stable ? [] : ["Observed GA4 source schema differs from the pinned schema."],
      };
    } catch {
      return {
        status: "UNKNOWN",
        expected,
        observed: {
          name: "ga4-data-api-run-report",
          version: "unknown",
          fingerprint: sha256("unknown"),
        },
        issues: ["GA4 source schema could not be verified."],
      };
    }
  }

  async checkpoint(
    context: ConnectorContext,
    page: ConnectorFetchPage<Ga4ReportRecord>,
  ): Promise<ConnectorCheckpoint> {
    this.credentialReference(context);
    if (page.partial) {
      throw new ConnectorCheckpointRefusedError(
        "A partial GA4 page cannot advance the durable checkpoint.",
      );
    }
    if (page.sourceSchema.fingerprint !== ga4ExpectedSourceSchema().fingerprint) {
      throw new ConnectorCheckpointRefusedError(
        "A GA4 page with schema drift cannot advance the durable checkpoint.",
      );
    }
    try {
      this.trustedPages.assertTrusted(page);
    } catch {
      throw new ConnectorCheckpointRefusedError(
        "A GA4 checkpoint requires a transport-bound page from this connector run.",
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
    this.credentialReference(context);
    if (
      checkpoint.connectorId !== this.identity.id ||
      checkpoint.connectorVersion !== this.identity.version ||
      checkpoint.tenantId !== context.tenantId ||
      checkpoint.businessId !== context.businessId ||
      checkpoint.sourceSchemaVersion !== ga4ExpectedSourceSchema().version
    ) {
      throw new ConnectorCheckpointRefusedError(
        "GA4 checkpoint identity, scope, version, or schema does not match.",
      );
    }
    if (
      checkpoint.cursor &&
      checkpoint.cursor.schemaVersion !== "measurement.connector-cursor.v1"
    ) {
      throw new ConnectorCheckpointRefusedError("GA4 checkpoint cursor schema is invalid.");
    }
    if (checkpoint.cursor) {
      try {
        cursorOffset(this.config, checkpoint.cursor.value);
      } catch {
        throw new ConnectorCheckpointRefusedError(
          "GA4 checkpoint cursor does not match the configured bounded query.",
        );
      }
    }
    return {
      cursor: checkpoint.cursor,
      ...(checkpoint.watermark ? { watermark: checkpoint.watermark } : {}),
    };
  }

  async reconcile(context: ConnectorContext): Promise<ConnectorReconciliationReport> {
    this.credentialReference(context);
    return {
      status: "UNAVAILABLE",
      checkedAt: this.dependencies.clock(),
      issues: [
        "GA4 runReport rowCount describes aggregate dimension rows, not source event completeness.",
      ],
    };
  }
}

export function createGa4ReadOnlyConnector(
  config: Ga4ReadOnlyConnectorConfig,
  dependencies: Ga4ReadOnlyConnectorDependencies,
): Ga4ReadOnlyConnector {
  return new Ga4ReadOnlyConnector(config, dependencies);
}
