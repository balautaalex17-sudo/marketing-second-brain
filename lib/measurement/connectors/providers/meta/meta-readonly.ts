import { createHash } from "node:crypto";

import { z } from "zod";

import {
  ConnectorCheckpointRefusedError,
  ConnectorFetchError,
  measurementConnectorContractVersion,
  measurementConnectorStagingVersion,
  type ConnectorAuthenticationState,
  type ConnectorCheckpoint,
  type ConnectorContext,
  type ConnectorCursor,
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

const resourceValues = ["ACCOUNT", "CAMPAIGNS", "AD_SETS", "ADS", "INSIGHTS"] as const;
export type MetaReadonlyResource = (typeof resourceValues)[number];

const resourceFields: Readonly<Record<MetaReadonlyResource, readonly string[]>> = {
  ACCOUNT: ["account_id", "business", "currency", "timezone_name"],
  CAMPAIGNS: [
    "account_id",
    "created_time",
    "effective_status",
    "id",
    "name",
    "objective",
    "status",
    "updated_time",
  ],
  AD_SETS: [
    "account_id",
    "campaign_id",
    "created_time",
    "effective_status",
    "end_time",
    "id",
    "name",
    "start_time",
    "status",
    "updated_time",
  ],
  ADS: [
    "account_id",
    "adset_id",
    "campaign_id",
    "created_time",
    "effective_status",
    "id",
    "name",
    "status",
    "updated_time",
  ],
  INSIGHTS: [
    "account_currency",
    "account_id",
    "ad_id",
    "ad_name",
    "adset_id",
    "adset_name",
    "campaign_id",
    "campaign_name",
    "clicks",
    "date_start",
    "date_stop",
    "frequency",
    "impressions",
    "reach",
    "spend",
  ],
};

export const metaReadonlyScopePolicy = Object.freeze({
  requiredScopes: ["ads_read"],
  allowedScopes: ["ads_read"],
  forbiddenScopes: ["ads_management", "business_management"],
  requireExpiry: true,
});

export interface MetaReadonlyTransportRequest {
  readonly method: "GET";
  readonly apiVersion: string;
  readonly resource: MetaReadonlyResource;
  readonly adAccountId: string;
  readonly metaBusinessId: string;
  readonly fields: readonly string[];
  readonly limit: number;
  readonly after?: string;
  readonly level?: "ad";
  readonly timeRange?: { readonly since: string; readonly until: string };
  readonly timeIncrement?: 1;
}

/** The host resolves the opaque reference and performs the GET outside this adapter. */
export interface MetaReadonlyTransport {
  executeRead(
    request: MetaReadonlyTransportRequest,
    context: ConnectorContext & { readonly credentialReference: OpaqueCredentialReference },
  ): Promise<unknown>;
}

export type MetaReadonlyTransportErrorCode =
  | "TOKEN_EXPIRED"
  | "TOKEN_REVOKED"
  | "PERMISSION_DENIED"
  | "RATE_LIMITED"
  | "TIMEOUT"
  | "VERSION_UNSUPPORTED"
  | "SCHEMA_INVALID"
  | "PROVIDER_UNAVAILABLE";

/** Typed transport errors prevent raw provider text from entering diagnostics. */
export class MetaReadonlyTransportError extends Error {
  readonly code: MetaReadonlyTransportErrorCode;
  readonly retryAfterSeconds?: number;

  constructor(code: MetaReadonlyTransportErrorCode, retryAfterSeconds?: number) {
    super("Meta read transport returned a typed failure.");
    this.name = "MetaReadonlyTransportError";
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface MetaReadonlyConnectorConfig {
  readonly context: ConnectorContext;
  readonly adAccountId: string;
  readonly metaBusinessId: string;
  readonly apiVersion: string;
  readonly currency: string;
  readonly currencyMinorUnit: 0 | 1 | 2 | 3;
  readonly accountTimezone: string;
  readonly accountUtcOffset: string;
  readonly window: { readonly since: string; readonly until: string };
  readonly authentication: {
    readonly status: ConnectorAuthenticationState["status"];
    readonly checkedAt: string;
    readonly grantedScopes: readonly string[];
    readonly expiresAt?: string;
    readonly revokedAt?: string;
  };
  readonly maxPageSize?: number;
  readonly maxPagesPerResource?: number;
  readonly now: () => string;
  readonly transport: MetaReadonlyTransport;
}

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const isoTimestamp = z.iso.datetime({ offset: true });
const id = z.string().regex(/^\d{1,32}$/);
const safeText = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine((value) => !connectorTextRequiresRedaction(value), {
    message: "Provider text contains credential-like material.",
  });
const count = z.string().regex(/^\d+$/);
const decimal = z.string().regex(/^\d+(?:\.\d+)?$/);
const status = z.enum([
  "ACTIVE",
  "PAUSED",
  "DELETED",
  "ARCHIVED",
  "IN_PROCESS",
  "WITH_ISSUES",
  "DISAPPROVED",
  "PENDING_REVIEW",
  "PENDING_BILLING_INFO",
  "CAMPAIGN_PAUSED",
  "ADSET_PAUSED",
]);

const accountSchema = z
  .object({
    account_id: id,
    business: z.object({ id }).strict(),
    currency: z.string().regex(/^[A-Z]{3}$/),
    timezone_name: safeText,
  })
  .strict();
const campaignSchema = z
  .object({
    id,
    account_id: id,
    name: safeText,
    status,
    effective_status: status,
    objective: safeText,
    created_time: isoTimestamp,
    updated_time: isoTimestamp,
  })
  .strict();
const adSetSchema = z
  .object({
    id,
    account_id: id,
    campaign_id: id,
    name: safeText,
    status,
    effective_status: status,
    start_time: isoTimestamp.nullable(),
    end_time: isoTimestamp.nullable(),
    created_time: isoTimestamp,
    updated_time: isoTimestamp,
  })
  .strict();
const adSchema = z
  .object({
    id,
    account_id: id,
    campaign_id: id,
    adset_id: id,
    name: safeText,
    status,
    effective_status: status,
    created_time: isoTimestamp,
    updated_time: isoTimestamp,
  })
  .strict();
const insightSchema = z
  .object({
    account_id: id,
    account_currency: z.string().regex(/^[A-Z]{3}$/),
    campaign_id: id,
    campaign_name: safeText,
    adset_id: id,
    adset_name: safeText,
    ad_id: id,
    ad_name: safeText,
    date_start: isoDate,
    date_stop: isoDate,
    spend: decimal,
    impressions: count,
    clicks: count,
    reach: count,
    frequency: decimal,
  })
  .strict();

export type MetaRawRecord =
  | z.infer<typeof accountSchema>
  | z.infer<typeof campaignSchema>
  | z.infer<typeof adSetSchema>
  | z.infer<typeof adSchema>
  | z.infer<typeof insightSchema>;

const envelopeSchema = z
  .object({
    apiVersion: z.string(),
    schemaFingerprint: z.string().regex(/^[a-f0-9]{64}$/),
    requestId: z.string().regex(/^[A-Za-z0-9._:-]{1,128}$/),
    observedAt: isoTimestamp,
    data: z.array(z.unknown()),
    paging: z
      .object({ cursors: z.object({ after: z.string().optional() }).strict() })
      .strict()
      .optional(),
    partial: z.boolean().optional(),
    rateLimit: z
      .object({
        remaining: z.number().int().nonnegative().optional(),
        retryAfterSeconds: z.number().int().positive().max(86_400).optional(),
      })
      .strict()
      .optional(),
    summary: z.object({ total_count: z.number().int().nonnegative() }).strict().optional(),
  })
  .strict();

interface ParsedCursor {
  readonly resourceIndex: number;
  readonly page: number;
  readonly after?: string;
}

const connectorIdentity = Object.freeze({
  id: "meta.marketing-api-readonly",
  displayName: "Meta Marketing API Read Only",
  version: "1.0.0",
  contractVersion: measurementConnectorContractVersion,
});

function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function deterministicUuid(value: string): string {
  const hash = sha256(value);
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

function sourceSchema(apiVersion: string): ConnectorSourceSchema {
  const fingerprint = sha256(
    JSON.stringify({ apiVersion, resources: resourceValues, fields: resourceFields }),
  );
  return { name: "meta-marketing-api-readonly", version: apiVersion, fingerprint };
}

export function metaReadonlySourceSchema(apiVersion: string): ConnectorSourceSchema {
  if (!/^v\d{1,3}\.\d{1,2}$/.test(apiVersion)) {
    throw new Error("Meta API version must be explicitly pinned as v<major>.<minor>.");
  }
  return sourceSchema(apiVersion);
}

function assertPlainData(value: unknown, seen = new WeakSet<object>()): void {
  if (value === null || typeof value === "string" || typeof value === "boolean") return;
  if (typeof value === "number" && Number.isFinite(value)) return;
  if (value === undefined) throw new Error("Provider data cannot contain undefined values.");
  if (typeof value !== "object") throw new Error("Provider data is not JSON-compatible.");
  if (seen.has(value)) throw new Error("Provider data contains a cycle.");
  if (Array.isArray(value)) {
    if (Object.getOwnPropertySymbols(value).length > 0) {
      throw new Error("Provider data contains symbol fields.");
    }
    const descriptors = Object.getOwnPropertyDescriptors(value);
    const expectedKeys = new Set([...value.keys()].map(String));
    expectedKeys.add("length");
    if (
      Object.keys(descriptors).length !== value.length + 1 ||
      Object.keys(descriptors).some((key) => !expectedKeys.has(key)) ||
      Object.entries(descriptors).some(
        ([key, descriptor]) =>
          key !== "length" &&
          (!Object.hasOwn(descriptor, "value") || descriptor.enumerable !== true),
      )
    ) {
      throw new Error("Provider arrays must contain only enumerable indexed values.");
    }
    seen.add(value);
    for (const entry of value) assertPlainData(entry, seen);
    seen.delete(value);
    return;
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new Error("Provider data must contain plain objects and arrays only.");
  }
  if (Object.getOwnPropertySymbols(value).length > 0) {
    throw new Error("Provider data contains symbol fields.");
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  if (
    Object.values(descriptors).some(
      (descriptor) => !Object.hasOwn(descriptor, "value") || descriptor.enumerable !== true,
    )
  ) {
    throw new Error("Provider data contains accessors or hidden fields.");
  }
  seen.add(value);
  for (const descriptor of Object.values(descriptors)) assertPlainData(descriptor.value, seen);
  seen.delete(value);
}

function copyPlainData<T>(value: T): T {
  assertPlainData(value);
  return JSON.parse(JSON.stringify(value)) as T;
}

function cursorFor(parsed: ParsedCursor): ConnectorCursor {
  const resource = resourceValues[parsed.resourceIndex];
  if (!resource) throw new Error("Meta cursor resource is outside the bounded sequence.");
  return {
    schemaVersion: "measurement.connector-cursor.v1",
    value: `meta-ro-v1:${resource}:${parsed.page}:${parsed.after ?? "-"}`,
  };
}

function parseCursor(cursor: ConnectorCursor | null): ParsedCursor {
  if (!cursor) return { resourceIndex: 0, page: 0 };
  if (cursor.schemaVersion !== "measurement.connector-cursor.v1") {
    throw new ConnectorFetchError({
      code: "PROVIDER_ERROR",
      message: "Meta pagination cursor schema is invalid.",
      retryable: false,
    });
  }
  const match =
    /^meta-ro-v1:(ACCOUNT|CAMPAIGNS|AD_SETS|ADS|INSIGHTS):(\d{1,4}):(-|[A-Za-z0-9_-]{1,256})$/.exec(
      cursor.value,
    );
  if (!match) {
    throw new ConnectorFetchError({
      code: "PROVIDER_ERROR",
      message: "Meta pagination cursor is invalid.",
      retryable: false,
    });
  }
  const resourceIndex = resourceValues.indexOf(match[1] as MetaReadonlyResource);
  return {
    resourceIndex,
    page: Number(match[2]),
    ...(match[3] === "-" ? {} : { after: match[3] }),
  };
}

function endOfDayUtc(date: string, offset: string): string {
  const parsed = new Date(`${date}T23:59:59.999${offset}`);
  if (!Number.isFinite(parsed.valueOf())) throw new Error("Meta reporting date is invalid.");
  return parsed.toISOString();
}

function amountMinor(spend: string, minorUnit: number): number {
  const [whole, fraction = ""] = spend.split(".");
  if (fraction.length > minorUnit && /[^0]/.test(fraction.slice(minorUnit))) {
    throw new Error("Meta spend precision exceeds the configured currency minor unit.");
  }
  const padded = fraction.padEnd(minorUnit, "0").slice(0, minorUnit);
  const amount = Number(`${whole}${padded}`);
  if (!Number.isSafeInteger(amount)) throw new Error("Meta spend exceeds a safe integer amount.");
  return amount;
}

function mappedFetchError(error: unknown): ConnectorFetchError {
  if (!(error instanceof MetaReadonlyTransportError)) {
    return new ConnectorFetchError({
      code: "PROVIDER_ERROR",
      message: "Meta read transport failed without an accepted typed error.",
      retryable: false,
    });
  }
  switch (error.code) {
    case "TOKEN_EXPIRED":
      return new ConnectorFetchError({
        code: "AUTH_EXPIRED",
        message: "Meta read authentication expired.",
        retryable: false,
      });
    case "TOKEN_REVOKED":
      return new ConnectorFetchError({
        code: "AUTH_REVOKED",
        message: "Meta read authentication was revoked.",
        retryable: false,
      });
    case "PERMISSION_DENIED":
      return new ConnectorFetchError({
        code: "PERMISSION_LOST",
        message: "Meta ads_read permission is unavailable.",
        retryable: false,
      });
    case "RATE_LIMITED":
      return new ConnectorFetchError({
        code: "RATE_LIMITED",
        message: "Meta read rate limit was reached.",
        retryable: true,
        retryAfterSeconds: error.retryAfterSeconds,
      });
    case "TIMEOUT":
      return new ConnectorFetchError({
        code: "TIMEOUT",
        message: "Meta read transport timed out.",
        retryable: true,
      });
    default:
      return new ConnectorFetchError({
        code: "PROVIDER_ERROR",
        message: "Meta provider version or response contract was rejected.",
        retryable: false,
      });
  }
}

function validateConfig(config: MetaReadonlyConnectorConfig): void {
  if (!isStrictOpaqueCredentialReference(config.context.credentialReference)) {
    throw new Error("Meta connector requires a strict Measurement credential reference.");
  }
  z.uuid().parse(config.context.tenantId);
  z.uuid().parse(config.context.businessId);
  z.string().trim().min(1).max(200).parse(config.context.connectionId);
  id.parse(config.adAccountId);
  id.parse(config.metaBusinessId);
  metaReadonlySourceSchema(config.apiVersion);
  z.string()
    .regex(/^[A-Z]{3}$/)
    .parse(config.currency);
  safeText.parse(config.accountTimezone);
  z.string()
    .regex(/^[+-](?:0\d|1\d|2[0-3]):[0-5]\d$/)
    .parse(config.accountUtcOffset);
  isoDate.parse(config.window.since);
  isoDate.parse(config.window.until);
  const since = Date.parse(`${config.window.since}T00:00:00.000Z`);
  const until = Date.parse(`${config.window.until}T00:00:00.000Z`);
  if (until < since || until - since > 89 * 86_400_000) {
    throw new Error("Meta reporting window must be ordered and contain at most 90 calendar days.");
  }
  isoTimestamp.parse(config.authentication.checkedAt);
  if (config.authentication.expiresAt) isoTimestamp.parse(config.authentication.expiresAt);
  if (config.authentication.revokedAt) isoTimestamp.parse(config.authentication.revokedAt);
  if ((config.maxPageSize ?? 100) < 1 || (config.maxPageSize ?? 100) > 100) {
    throw new Error("Meta maximum page size must be between 1 and 100.");
  }
  if ((config.maxPagesPerResource ?? 100) < 1 || (config.maxPagesPerResource ?? 100) > 1000) {
    throw new Error("Meta maximum pages per resource must be between 1 and 1000.");
  }
}

export class MetaReadonlyConnector implements MeasurementConnector<MetaRawRecord> {
  readonly identity = connectorIdentity;
  readonly capabilities = new Set([
    "FINANCIAL_ENTRIES",
    "PAGINATION",
    "SOURCE_WATERMARKS",
    "RECONCILIATION",
    "LOCAL_TIME_ZONES",
  ] as const);

  private readonly expectedSchema: ConnectorSourceSchema;
  private observedSchema: ConnectorSourceSchema;
  private lastIssue?: string;
  private rateLimit: ConnectorRateLimitState;
  private watermark?: ConnectorWatermark;
  private expectedInsightCount?: number;
  private observedInsightCount = 0;
  private reconciliationComplete = false;
  private readonly trustedPages = new ConnectorTrustedPageRegistry<MetaRawRecord>();

  constructor(private readonly config: MetaReadonlyConnectorConfig) {
    validateConfig(config);
    this.expectedSchema = metaReadonlySourceSchema(config.apiVersion);
    this.observedSchema = this.expectedSchema;
    this.rateLimit = { status: "UNKNOWN", checkedAt: config.now() };
  }

  private assertContext(context: ConnectorContext): asserts context is ConnectorContext & {
    readonly credentialReference: OpaqueCredentialReference;
  } {
    const expectedReference = this.config.context.credentialReference;
    if (
      context.tenantId !== this.config.context.tenantId ||
      context.businessId !== this.config.context.businessId ||
      context.connectionId !== this.config.context.connectionId ||
      !isStrictOpaqueCredentialReference(context.credentialReference) ||
      !isStrictOpaqueCredentialReference(expectedReference) ||
      context.credentialReference.referenceId !== expectedReference.referenceId
    ) {
      throw new ConnectorFetchError({
        code: "PERMISSION_LOST",
        message: "Meta connector trusted scope does not match the configured connection.",
        retryable: false,
      });
    }
  }

  private assertAuthentication(): void {
    const auth = this.config.authentication;
    const now = Date.parse(this.config.now());
    const expiresAt = auth.expiresAt ? Date.parse(auth.expiresAt) : null;
    const revokedAt = auth.revokedAt ? Date.parse(auth.revokedAt) : null;
    if (
      !Number.isFinite(now) ||
      (auth.expiresAt && !Number.isFinite(expiresAt)) ||
      (auth.revokedAt && !Number.isFinite(revokedAt))
    ) {
      throw new ConnectorFetchError({
        code: "PERMISSION_LOST",
        message: "Meta authentication evidence is invalid.",
        retryable: false,
      });
    }
    if (auth.status === "EXPIRED" || (expiresAt !== null && expiresAt <= now)) {
      throw new ConnectorFetchError({
        code: "AUTH_EXPIRED",
        message: "Meta read authentication expired.",
        retryable: false,
      });
    }
    if (auth.status === "REVOKED" || (revokedAt !== null && revokedAt <= now)) {
      throw new ConnectorFetchError({
        code: "AUTH_REVOKED",
        message: "Meta read authentication was revoked.",
        retryable: false,
      });
    }
    if (
      auth.status !== "AUTHENTICATED" ||
      auth.grantedScopes.length !== 1 ||
      auth.grantedScopes[0] !== "ads_read"
    ) {
      throw new ConnectorFetchError({
        code: "PERMISSION_LOST",
        message: "Meta connector requires exactly the ads_read scope.",
        retryable: false,
      });
    }
  }

  async getAuthenticationState(context: ConnectorContext): Promise<ConnectorAuthenticationState> {
    try {
      this.assertContext(context);
    } catch {
      return {
        status: "PERMISSION_LOST",
        checkedAt: this.config.now(),
        grantedScopes: [],
        missingScopes: ["ads_read"],
      };
    }
    const granted = [...this.config.authentication.grantedScopes];
    return {
      status: this.config.authentication.status,
      checkedAt: this.config.authentication.checkedAt,
      grantedScopes: granted,
      missingScopes: granted.includes("ads_read") ? [] : ["ads_read"],
      ...(this.config.authentication.expiresAt
        ? { expiresAt: this.config.authentication.expiresAt }
        : {}),
      ...(this.config.authentication.revokedAt
        ? { revokedAt: this.config.authentication.revokedAt }
        : {}),
      credentialReference: context.credentialReference,
    };
  }

  async getSourceSchema(context: ConnectorContext): Promise<ConnectorSourceSchema> {
    this.assertContext(context);
    return this.expectedSchema;
  }

  async getInitialCursor(context: ConnectorContext): Promise<ConnectorCursor | null> {
    this.assertContext(context);
    return null;
  }

  async getWatermark(context: ConnectorContext): Promise<ConnectorWatermark | undefined> {
    this.assertContext(context);
    return this.watermark;
  }

  async fetchPage(request: ConnectorFetchRequest): Promise<ConnectorFetchPage<MetaRawRecord>> {
    this.assertContext(request.context);
    this.assertAuthentication();
    const maxPageSize = this.config.maxPageSize ?? 100;
    const maxPages = this.config.maxPagesPerResource ?? 100;
    if (
      !Number.isInteger(request.pageSize) ||
      request.pageSize < 1 ||
      request.pageSize > maxPageSize
    ) {
      throw new ConnectorFetchError({
        code: "PROVIDER_ERROR",
        message: "Meta page size is outside the configured bound.",
        retryable: false,
      });
    }
    const parsedCursor = parseCursor(request.cursor);
    if (parsedCursor.page >= maxPages) {
      throw new ConnectorFetchError({
        code: "PROVIDER_ERROR",
        message: "Meta page count exceeded the configured bound.",
        retryable: false,
      });
    }
    const resource = resourceValues[parsedCursor.resourceIndex];
    if (!resource) {
      throw new ConnectorFetchError({
        code: "PROVIDER_ERROR",
        message: "Meta pagination resource is invalid.",
        retryable: false,
      });
    }
    if (resource === "ACCOUNT" && parsedCursor.page === 0) {
      this.trustedPages.reset();
      this.expectedInsightCount = undefined;
      this.observedInsightCount = 0;
      this.reconciliationComplete = false;
      this.watermark = undefined;
    }

    const transportRequest: MetaReadonlyTransportRequest = {
      method: "GET",
      apiVersion: this.config.apiVersion,
      resource,
      adAccountId: this.config.adAccountId,
      metaBusinessId: this.config.metaBusinessId,
      fields: resourceFields[resource],
      limit: request.pageSize,
      ...(parsedCursor.after ? { after: parsedCursor.after } : {}),
      ...(resource === "INSIGHTS"
        ? {
            level: "ad" as const,
            timeRange: this.config.window,
            timeIncrement: 1 as const,
          }
        : {}),
    };

    let rawEnvelope: unknown;
    try {
      rawEnvelope = await this.config.transport.executeRead(transportRequest, request.context);
    } catch (error) {
      const mapped = mappedFetchError(error);
      this.lastIssue = mapped.code;
      if (mapped.code === "RATE_LIMITED") {
        this.rateLimit = {
          status: "LIMITED",
          checkedAt: this.config.now(),
          remaining: 0,
          ...(mapped.retryAfterSeconds ? { retryAfterSeconds: mapped.retryAfterSeconds } : {}),
        };
      }
      throw mapped;
    }

    try {
      const envelope = envelopeSchema.parse(copyPlainData(rawEnvelope));
      this.observedSchema = {
        name: this.expectedSchema.name,
        version: envelope.apiVersion,
        fingerprint: envelope.schemaFingerprint,
      };
      if (
        envelope.apiVersion !== this.expectedSchema.version ||
        envelope.schemaFingerprint !== this.expectedSchema.fingerprint
      ) {
        throw new Error("Pinned Meta API schema did not match the observed response.");
      }
      const after = envelope.paging?.cursors.after;
      if (after !== undefined && !/^[A-Za-z0-9_-]{1,256}$/.test(after)) {
        throw new Error("Meta pagination cursor was not an accepted opaque cursor.");
      }
      if (after !== undefined && parsedCursor.page + 1 >= maxPages) {
        throw new Error("Meta response requires more pages than the configured bound.");
      }
      if (envelope.rateLimit?.remaining === 0) {
        throw new MetaReadonlyTransportError("RATE_LIMITED", envelope.rateLimit.retryAfterSeconds);
      }

      const schema =
        resource === "ACCOUNT"
          ? accountSchema
          : resource === "CAMPAIGNS"
            ? campaignSchema
            : resource === "AD_SETS"
              ? adSetSchema
              : resource === "ADS"
                ? adSchema
                : insightSchema;
      const records = envelope.data.map((record) => schema.parse(record)) as MetaRawRecord[];
      if (resource === "ACCOUNT" && records.length !== 1) {
        throw new Error("Meta account validation must return exactly one account.");
      }
      for (const record of records) {
        if (record.account_id !== this.config.adAccountId) {
          throw new Error("Meta response account is outside the trusted account scope.");
        }
        if ("business" in record && record.business.id !== this.config.metaBusinessId) {
          throw new Error("Meta response business is outside the trusted business scope.");
        }
        if ("currency" in record && record.currency !== this.config.currency) {
          throw new Error("Meta account currency differs from the pinned connection currency.");
        }
        if ("timezone_name" in record && record.timezone_name !== this.config.accountTimezone) {
          throw new Error("Meta account timezone differs from the pinned connection timezone.");
        }
        if ("account_currency" in record && record.account_currency !== this.config.currency) {
          throw new Error("Meta insight currency differs from the pinned connection currency.");
        }
        if (
          "date_start" in record &&
          (record.date_start < this.config.window.since ||
            record.date_stop > this.config.window.until ||
            record.date_stop < record.date_start)
        ) {
          throw new Error("Meta insight date is outside the requested reporting window.");
        }
      }

      let nextCursor: ConnectorCursor | null;
      if (after) {
        nextCursor = cursorFor({
          resourceIndex: parsedCursor.resourceIndex,
          page: parsedCursor.page + 1,
          after,
        });
      } else if (parsedCursor.resourceIndex < resourceValues.length - 1) {
        nextCursor = cursorFor({ resourceIndex: parsedCursor.resourceIndex + 1, page: 0 });
      } else {
        nextCursor = null;
      }

      if (resource === "INSIGHTS") {
        this.observedInsightCount += records.length;
        if (envelope.summary) {
          if (
            this.expectedInsightCount !== undefined &&
            this.expectedInsightCount !== envelope.summary.total_count
          ) {
            throw new Error("Meta insight total changed during pagination.");
          }
          this.expectedInsightCount = envelope.summary.total_count;
        }
        if (!after && !envelope.partial) {
          this.reconciliationComplete = true;
          this.watermark = {
            provider: "META",
            sourceIdentity: `meta:ad-account:${this.config.adAccountId}`,
            occurredThrough: endOfDayUtc(this.config.window.until, this.config.accountUtcOffset),
            receivedThrough: envelope.observedAt,
            capturedAt: envelope.observedAt,
            status: "COMPLETE",
          };
        }
      }

      this.rateLimit = envelope.rateLimit
        ? {
            status: "AVAILABLE",
            checkedAt: envelope.observedAt,
            ...(envelope.rateLimit.remaining === undefined
              ? {}
              : { remaining: envelope.rateLimit.remaining }),
          }
        : { status: "UNKNOWN", checkedAt: envelope.observedAt };
      this.lastIssue = undefined;
      return this.trustedPages.trust({
        responseId: envelope.requestId,
        records,
        nextCursor,
        hasMore: nextCursor !== null,
        partial: envelope.partial ?? false,
        fetchedAt: envelope.observedAt,
        sourceSchema: this.expectedSchema,
        ...(resource === "INSIGHTS" && !after && !envelope.partial && this.watermark
          ? { watermark: this.watermark }
          : {}),
      });
    } catch (error) {
      if (error instanceof MetaReadonlyTransportError) {
        const mapped = mappedFetchError(error);
        this.lastIssue = mapped.code;
        this.rateLimit = {
          status: "LIMITED",
          checkedAt: this.config.now(),
          remaining: 0,
          ...(mapped.retryAfterSeconds ? { retryAfterSeconds: mapped.retryAfterSeconds } : {}),
        };
        throw mapped;
      }
      this.lastIssue = "SCHEMA_OR_SCOPE_REJECTED";
      throw new ConnectorFetchError({
        code: "PROVIDER_ERROR",
        message: "Meta provider response failed schema, version, scope, or pagination validation.",
        retryable: false,
      });
    }
  }

  async normalizeStagingRecords(
    input: ConnectorNormalizationInput<MetaRawRecord>,
  ): Promise<ConnectorNormalizationResult> {
    this.assertContext(input.context);
    this.trustedPages.assertTrusted(input.page);
    if (
      input.page.sourceSchema.version !== this.expectedSchema.version ||
      input.page.sourceSchema.fingerprint !== this.expectedSchema.fingerprint
    ) {
      throw new ConnectorFetchError({
        code: "PROVIDER_ERROR",
        message: "Meta staging page does not match the pinned source schema.",
        retryable: false,
      });
    }
    if (input.page.partial) {
      return {
        records: [],
        rejected: [
          {
            code: "PARTIAL_PAGE_NOT_STAGED",
            message: "A partial Meta page cannot produce Measurement staging records.",
          },
        ],
      };
    }

    const records: ConnectorStagingRecord[] = [];
    const rejected: ConnectorNormalizationResult["rejected"][number][] = [];
    for (const raw of input.page.records) {
      const parsed = insightSchema.safeParse(raw);
      if (!parsed.success) continue;
      const insight = parsed.data;
      if (
        insight.account_id !== this.config.adAccountId ||
        insight.account_currency !== this.config.currency ||
        insight.date_start < this.config.window.since ||
        insight.date_stop > this.config.window.until ||
        insight.date_stop < insight.date_start
      ) {
        throw new ConnectorFetchError({
          code: "PROVIDER_ERROR",
          message: "Meta staging input is outside the trusted account, currency, or date scope.",
          retryable: false,
        });
      }
      let minor: number;
      try {
        minor = amountMinor(insight.spend, this.config.currencyMinorUnit);
      } catch {
        rejected.push({
          sourceRecordId: insight.ad_id,
          code: "SPEND_PRECISION_INVALID",
          message: "Meta spend could not be represented in the pinned currency minor unit.",
        });
        continue;
      }
      if (minor <= 0) {
        rejected.push({
          sourceRecordId: insight.ad_id,
          code: "ZERO_SPEND_NOT_STAGED",
          message: "A Meta delivery row without positive spend is not a financial entry.",
        });
        continue;
      }

      const sourceIdentity = `meta:ad-account:${this.config.adAccountId}`;
      const sourceRecordId = `${insight.ad_id}:${insight.date_start}:${insight.date_stop}`;
      const occurredAt = endOfDayUtc(insight.date_stop, this.config.accountUtcOffset);
      const recordId = deterministicUuid(
        `${input.context.tenantId}|${input.context.businessId}|${this.identity.id}|${sourceIdentity}|${sourceRecordId}|${this.config.apiVersion}`,
      );
      const metadata = {
        provider: "META_MARKETING_API",
        apiVersion: this.config.apiVersion,
        sourceSchemaFingerprint: this.expectedSchema.fingerprint,
        reportingAccount: {
          accountId: this.config.adAccountId,
          businessId: this.config.metaBusinessId,
          currency: this.config.currency,
          timezone: this.config.accountTimezone,
          utcOffsetForWindow: this.config.accountUtcOffset,
        },
        reportingWindow: {
          requestedSince: this.config.window.since,
          requestedUntil: this.config.window.until,
          rowStart: insight.date_start,
          rowStop: insight.date_stop,
          timeIncrementDays: 1,
        },
        hierarchy: {
          campaignId: insight.campaign_id,
          campaignName: insight.campaign_name,
          adSetId: insight.adset_id,
          adSetName: insight.adset_name,
          adId: insight.ad_id,
          adName: insight.ad_name,
        },
        delivery: {
          impressions: insight.impressions,
          clicks: insight.clicks,
          reach: insight.reach,
          frequency: insight.frequency,
          semantics: "PLATFORM_REPORTED_NON_CAUSAL_DELIVERY",
        },
        provenance: {
          sourceIds: ["MC-A2-SRC-009", "MC-A2-SRC-026", "MC-A2-SRC-027"],
          sourceSnapshotManifestSha256:
            "717caa70c3f1449351bcd0884a32c5e136413abfa49dc79fdaa9cbe4fe35f077",
          transportMode: "INJECTED_READ_ONLY",
        },
      };
      const m0Row = {
        record_type: "FINANCIAL_ENTRY",
        record_id: recordId,
        tenant_id: input.context.tenantId,
        business_id: input.context.businessId,
        provider: this.identity.id,
        source_identity: sourceIdentity,
        source_record_id: sourceRecordId,
        payload_version: this.config.apiVersion,
        idempotency_key: `${sourceIdentity}:${sourceRecordId}:${this.config.apiVersion}`,
        occurred_at: occurredAt,
        received_at: input.page.fetchedAt,
        duplicate_status: "UNASSESSED",
        lineage_kind: "ORIGINAL",
        metadata_json: JSON.stringify(metadata),
        entry_kind: "COST",
        amount_minor: minor,
        currency: this.config.currency,
        campaign_id: insight.campaign_id,
        channel_id: "meta-paid-media",
        cost_category: "META_AD_SPEND",
      };
      const payloadHash = sha256StagingPayload(m0Row);
      records.push({
        stagingSchemaVersion: measurementConnectorStagingVersion,
        stagingId: sha256(
          `${this.identity.id}|${sourceIdentity}|${sourceRecordId}|${this.config.apiVersion}|${payloadHash}`,
        ),
        connector: this.identity,
        tenantId: input.context.tenantId,
        businessId: input.context.businessId,
        sourceIdentity,
        sourceRecordId,
        sourceSchemaVersion: this.expectedSchema.version,
        payloadVersion: this.config.apiVersion,
        operation: "UPSERT",
        occurredAt,
        receivedAt: input.page.fetchedAt,
        deliveryTiming: "IN_ORDER",
        payloadHash,
        m0Row,
        qualitySignals: [
          {
            code: "META_PLATFORM_SPEND_REQUIRES_RECONCILIATION",
            message:
              "Platform-reported spend requires Measurement reconciliation and owner review.",
            requiresQualityReview: true,
          },
          {
            code: "META_DELIVERY_IS_NON_CAUSAL",
            message: "Delivery counters are provider reports, not outcomes or incremental effects.",
            requiresQualityReview: true,
          },
        ],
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
      const key = `${record.connector.id}|${record.sourceIdentity}|${record.sourceRecordId}|${record.payloadVersion}|${record.operation}`;
      const previous = state.get(key);
      if (previous === undefined) {
        unique.push(record);
        state.set(key, record.payloadHash);
      } else if (previous === record.payloadHash) {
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

  async handleCorrectionOrReversal(): Promise<{
    readonly status: "NOT_APPLICABLE";
    readonly reason: string;
  }> {
    return {
      status: "NOT_APPLICABLE",
      reason: "Meta read-only v1 stages daily spend upserts and has no correction authority.",
    };
  }

  async reportHealth(context: ConnectorContext): Promise<ConnectorHealthReport> {
    try {
      this.assertContext(context);
      this.assertAuthentication();
    } catch (error) {
      return {
        status: "BLOCKED",
        checkedAt: this.config.now(),
        issues: [error instanceof ConnectorFetchError ? error.code : "ACCESS_BLOCKED"],
      };
    }
    return this.lastIssue
      ? { status: "DEGRADED", checkedAt: this.config.now(), issues: [this.lastIssue] }
      : { status: "HEALTHY", checkedAt: this.config.now(), issues: [] };
  }

  async reportRateLimitState(context: ConnectorContext): Promise<ConnectorRateLimitState> {
    this.assertContext(context);
    return this.rateLimit;
  }

  async reportSchemaDrift(context: ConnectorContext): Promise<ConnectorSchemaDriftReport> {
    this.assertContext(context);
    const stable =
      this.expectedSchema.version === this.observedSchema.version &&
      this.expectedSchema.fingerprint === this.observedSchema.fingerprint;
    return {
      status: stable ? "STABLE" : "DRIFTED",
      expected: this.expectedSchema,
      observed: this.observedSchema,
      issues: stable ? [] : ["Observed Meta schema differs from the pinned connection schema."],
    };
  }

  async checkpoint(
    context: ConnectorContext,
    page: ConnectorFetchPage<MetaRawRecord>,
  ): Promise<ConnectorCheckpoint> {
    this.assertContext(context);
    if (
      page.partial ||
      page.sourceSchema.version !== this.expectedSchema.version ||
      page.sourceSchema.fingerprint !== this.expectedSchema.fingerprint
    ) {
      throw new ConnectorCheckpointRefusedError(
        "Meta checkpoint requires a complete page on the pinned source schema.",
      );
    }
    try {
      this.trustedPages.assertTrusted(page);
    } catch {
      throw new ConnectorCheckpointRefusedError(
        "Meta checkpoint requires a transport-bound page from this connector run.",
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
    this.assertContext(context);
    if (
      checkpoint.schemaVersion !== "measurement.connector-checkpoint.v1" ||
      checkpoint.connectorId !== this.identity.id ||
      checkpoint.connectorVersion !== this.identity.version ||
      checkpoint.tenantId !== context.tenantId ||
      checkpoint.businessId !== context.businessId ||
      checkpoint.sourceSchemaVersion !== this.expectedSchema.version
    ) {
      throw new ConnectorCheckpointRefusedError(
        "Meta checkpoint identity, scope, version, or schema does not match.",
      );
    }
    if (checkpoint.cursor) parseCursor(checkpoint.cursor);
    return {
      cursor: checkpoint.cursor,
      ...(checkpoint.watermark ? { watermark: checkpoint.watermark } : {}),
    };
  }

  async reconcile(context: ConnectorContext): Promise<ConnectorReconciliationReport> {
    this.assertContext(context);
    if (!this.reconciliationComplete || this.expectedInsightCount === undefined) {
      return {
        status: "UNAVAILABLE",
        checkedAt: this.config.now(),
        issues: ["Complete Meta insight pagination with a provider total is required."],
      };
    }
    const difference = this.observedInsightCount - this.expectedInsightCount;
    return {
      status: difference === 0 ? "MATCH" : "DISAGREEMENT",
      expectedCount: this.expectedInsightCount,
      observedCount: this.observedInsightCount,
      difference,
      checkedAt: this.config.now(),
      issues: difference === 0 ? [] : ["Meta insight row total differs from the observed rows."],
    };
  }
}
