import { createHash } from "node:crypto";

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
  type ConnectorStagingOperation,
  type ConnectorStagingRecord,
  type ConnectorWatermark,
  type MeasurementConnector,
} from "../../contracts";
import {
  connectorTextRequiresRedaction,
  isStrictOpaqueCredentialReference,
  validateOpaqueCredentialReference,
} from "../../security";
import { sha256StagingPayload } from "../../staging";
import { ConnectorTrustedPageRegistry } from "../../trusted-page";
import {
  stripeResourceValues,
  type StripeReadonlyConnectorOptions,
  type StripeResource,
  type StripeSafeRecord,
  type StripeTransportResponse,
} from "./contracts";

const connectorIdentity = Object.freeze({
  id: "stripe.readonly-billing",
  displayName: "Stripe Read-only Billing",
  version: "1.0.0-candidate.1",
  contractVersion: measurementConnectorContractVersion,
});

const capabilities: readonly ConnectorCapability[] = [
  "BEHAVIORAL_EVENTS",
  "FINANCIAL_ENTRIES",
  "PAGINATION",
  "REVERSALS",
  "REFUNDS",
  "SOURCE_WATERMARKS",
  "MULTI_CURRENCY",
];

const knownStatuses: Readonly<Record<StripeResource, ReadonlySet<string>>> = {
  charges: new Set(["succeeded", "pending", "failed"]),
  payment_intents: new Set([
    "requires_payment_method",
    "requires_confirmation",
    "requires_action",
    "processing",
    "requires_capture",
    "canceled",
    "succeeded",
  ]),
  invoices: new Set(["draft", "open", "paid", "uncollectible", "void"]),
  refunds: new Set(["pending", "requires_action", "succeeded", "failed", "canceled"]),
  disputes: new Set([
    "warning_needs_response",
    "warning_under_review",
    "warning_closed",
    "needs_response",
    "under_review",
    "won",
    "lost",
  ]),
  subscriptions: new Set([
    "incomplete",
    "incomplete_expired",
    "trialing",
    "active",
    "past_due",
    "canceled",
    "unpaid",
    "paused",
  ]),
};

const apiVersionPattern = /^\d{4}-\d{2}-\d{2}(?:\.[a-z][a-z0-9_-]{0,31})?$/;
const providerIdPattern = /^[A-Za-z0-9_]{3,128}$/;
const currencyPattern = /^[A-Za-z]{3}$/;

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

function schemaFor(apiVersion: string): ConnectorSourceSchema {
  const fields =
    "charges:id,object,created,status,amount,currency,customer,payment_intent|" +
    "payment_intents:id,object,created,status,amount,currency,customer,latest_charge|" +
    "invoices:id,object,created,status,amount_paid,amount_due,total,currency,customer,payment_intent|" +
    "refunds:id,object,created,status,amount,currency,charge,payment_intent|" +
    "disputes:id,object,created,status,amount,currency,charge,payment_intent|" +
    "subscriptions:id,object,created,status,currency,customer,latest_invoice";
  return {
    name: "stripe.readonly-billing.list-shapes",
    version: apiVersion,
    fingerprint: sha256(`${apiVersion}|${fields}`),
  };
}

function plainObject(value: unknown): Readonly<Record<string, unknown>> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  try {
    if (Object.getPrototypeOf(value) !== Object.prototype) return undefined;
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

function safeId(value: unknown): string | undefined {
  return typeof value === "string" && providerIdPattern.test(value) ? value : undefined;
}

function safeInteger(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
}

function requiredString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 && value.length <= 64 ? value : undefined;
}

function optionalReference(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined;
  return safeId(value);
}

function sanitizeStripeObject(
  resource: StripeResource,
  value: unknown,
  response: StripeTransportResponse,
  apiVersion: string,
): StripeSafeRecord | undefined {
  const object = plainObject(value);
  if (!object || object.object !== resource.slice(0, -1)) return undefined;
  const id = safeId(object.id);
  const created = safeInteger(object.created);
  const status = requiredString(object.status);
  if (!id || created === undefined || !status) return undefined;

  const base = {
    resource,
    id,
    created,
    status,
    apiVersion,
    receivedAt: response.receivedAt,
    ...(safeId(response.headers.requestId)
      ? { requestIdHash: sha256(response.headers.requestId as string) }
      : {}),
    ...(safeId(object.customer) ? { customerRefHash: sha256(object.customer as string) } : {}),
  };

  if (resource === "subscriptions") {
    const currency =
      typeof object.currency === "string" && currencyPattern.test(object.currency)
        ? object.currency.toUpperCase()
        : undefined;
    return { ...base, ...(currency ? { currency } : {}) };
  }

  const currency =
    typeof object.currency === "string" && currencyPattern.test(object.currency)
      ? object.currency.toUpperCase()
      : undefined;
  if (!currency) return undefined;

  if (resource === "invoices") {
    const amountPaidMinor = safeInteger(object.amount_paid);
    const amountDueMinor = safeInteger(object.amount_due);
    const totalMinor = safeInteger(object.total);
    if (amountPaidMinor === undefined || amountDueMinor === undefined || totalMinor === undefined) {
      return undefined;
    }
    return {
      ...base,
      currency,
      amountPaidMinor,
      amountDueMinor,
      totalMinor,
      ...(optionalReference(object.payment_intent)
        ? { paymentIntentId: optionalReference(object.payment_intent) }
        : {}),
    };
  }

  const amountMinor = safeInteger(object.amount);
  if (amountMinor === undefined) return undefined;
  return {
    ...base,
    amountMinor,
    currency,
    ...(optionalReference(object.charge) ? { chargeId: optionalReference(object.charge) } : {}),
    ...(optionalReference(object.payment_intent)
      ? { paymentIntentId: optionalReference(object.payment_intent) }
      : {}),
  };
}

function parseCursor(cursor: ConnectorFetchRequest["cursor"]): {
  readonly resourceIndex: number;
  readonly startingAfter?: string;
} {
  if (!cursor) return { resourceIndex: 0 };
  if (cursor.schemaVersion !== "measurement.connector-cursor.v1") {
    throw new ConnectorFetchError({
      code: "PROVIDER_ERROR",
      message: "Stripe checkpoint cursor schema version is invalid.",
      retryable: false,
    });
  }
  const match = /^stripe\.v1:(\d):(-|[A-Za-z0-9_]{3,128})$/.exec(cursor.value);
  if (!match) {
    throw new ConnectorFetchError({
      code: "PROVIDER_ERROR",
      message: "Stripe checkpoint cursor is invalid.",
      retryable: false,
    });
  }
  const resourceIndex = Number(match[1]);
  if (resourceIndex < 0 || resourceIndex >= stripeResourceValues.length) {
    throw new ConnectorFetchError({
      code: "PROVIDER_ERROR",
      message: "Stripe checkpoint cursor resource is invalid.",
      retryable: false,
    });
  }
  return { resourceIndex, ...(match[2] === "-" ? {} : { startingAfter: match[2] }) };
}

function cursorFor(resourceIndex: number, startingAfter?: string) {
  return {
    schemaVersion: "measurement.connector-cursor.v1" as const,
    value: `stripe.v1:${resourceIndex}:${startingAfter ?? "-"}`,
  };
}

function timestampFromUnix(value: number): string {
  return new Date(value * 1000).toISOString();
}

function sourceIdentity(context: ConnectorContext): string {
  return `stripe:connection-sha256:${sha256(context.connectionId)}`;
}

function originalChargeRecordId(context: ConnectorContext, chargeId: string): string {
  return deterministicUuid(
    `${connectorIdentity.id}|${context.tenantId}|${context.businessId}|${sourceIdentity(context)}|charges:${chargeId}|ORIGINAL`,
  );
}

function operationFor(record: StripeSafeRecord): ConnectorStagingOperation {
  if (record.resource === "refunds" && record.status === "succeeded") return "REFUND";
  if (record.resource === "disputes" && record.status === "lost") return "REVERSAL";
  return "UPSERT";
}

function isFinancial(record: StripeSafeRecord): boolean {
  return (
    (record.resource === "charges" && record.status === "succeeded") ||
    (record.resource === "refunds" && record.status === "succeeded") ||
    (record.resource === "disputes" && record.status === "lost")
  );
}

function eventName(record: StripeSafeRecord): string {
  return `STRIPE_${record.resource.slice(0, -1).toUpperCase()}_${record.status.toUpperCase()}`;
}

function entryKind(record: StripeSafeRecord): "REVENUE" | "REFUND" | "CHARGEBACK" {
  if (record.resource === "refunds") return "REFUND";
  if (record.resource === "disputes") return "CHARGEBACK";
  return "REVENUE";
}

export class StripeReadonlyBillingConnector implements MeasurementConnector<StripeSafeRecord> {
  readonly identity = connectorIdentity;
  readonly capabilities = new Set(capabilities);
  private readonly options: StripeReadonlyConnectorOptions;
  private readonly expectedSchema: ConnectorSourceSchema;
  private observedSchema: ConnectorSourceSchema;
  private driftIssues: readonly string[] = [];
  private schemaObserved = false;
  private lastWatermark?: ConnectorWatermark;
  private health: ConnectorHealthReport = {
    status: "DEGRADED",
    checkedAt: "1970-01-01T00:00:00.000Z",
    issues: ["No Stripe response has been checked in this connector instance."],
  };
  private rateLimit: ConnectorRateLimitState = {
    status: "UNKNOWN",
    checkedAt: "1970-01-01T00:00:00.000Z",
  };
  private readonly trustedPages = new ConnectorTrustedPageRegistry<StripeSafeRecord>();

  constructor(options: StripeReadonlyConnectorOptions) {
    if (!apiVersionPattern.test(options.expectedApiVersion)) {
      throw new Error("Stripe connector requires an explicitly pinned API version.");
    }
    if (!/^acct_[A-Za-z0-9]{8,64}$/u.test(options.providerAccountId)) {
      throw new Error("Stripe connector requires a configured provider account identity.");
    }
    if (
      [options.context.tenantId, options.context.businessId, options.context.connectionId].some(
        (entry) =>
          typeof entry !== "string" ||
          !/^[A-Za-z0-9._-]{1,128}$/.test(entry) ||
          connectorTextRequiresRedaction(entry),
      ) ||
      !isStrictOpaqueCredentialReference(options.context.credentialReference)
    ) {
      throw new Error("Stripe connector requires one valid configured connection context.");
    }
    this.options = options;
    this.expectedSchema = schemaFor(options.expectedApiVersion);
    this.observedSchema = this.expectedSchema;
  }

  private assertContext(context: ConnectorContext): asserts context is ConnectorContext & {
    readonly credentialReference: NonNullable<ConnectorContext["credentialReference"]>;
  } {
    const expected = this.options.context;
    if (
      context.tenantId !== expected.tenantId ||
      context.businessId !== expected.businessId ||
      context.connectionId !== expected.connectionId ||
      !isStrictOpaqueCredentialReference(context.credentialReference) ||
      !isStrictOpaqueCredentialReference(expected.credentialReference) ||
      context.credentialReference.referenceId !== expected.credentialReference.referenceId
    ) {
      throw new ConnectorFetchError({
        code: "PERMISSION_LOST",
        message: "Stripe connector trusted scope does not match the configured connection.",
        retryable: false,
      });
    }
  }

  async getAuthenticationState(context: ConnectorContext): Promise<ConnectorAuthenticationState> {
    this.assertContext(context);
    if (validateOpaqueCredentialReference(context.credentialReference).status !== "PASS") {
      return {
        status: "NOT_CONFIGURED",
        checkedAt: "1970-01-01T00:00:00.000Z",
        grantedScopes: [],
        missingScopes: ["read_only"],
      };
    }
    try {
      const evidence = await this.options.transport.inspectAuthentication({
        context,
        providerAccountId: this.options.providerAccountId,
        credentialReference: context.credentialReference!,
      });
      return { ...evidence, credentialReference: context.credentialReference };
    } catch {
      return {
        status: "PERMISSION_LOST",
        checkedAt: this.options.now(),
        grantedScopes: [],
        missingScopes: ["read_only"],
        credentialReference: context.credentialReference,
      };
    }
  }

  async getSourceSchema(context: ConnectorContext): Promise<ConnectorSourceSchema> {
    this.assertContext(context);
    return this.expectedSchema;
  }

  async getInitialCursor(context: ConnectorContext): Promise<null> {
    this.assertContext(context);
    this.trustedPages.reset();
    return null;
  }

  async getWatermark(context: ConnectorContext): Promise<ConnectorWatermark | undefined> {
    this.assertContext(context);
    return this.lastWatermark;
  }

  private failForAuthentication(state: ConnectorAuthenticationState): void {
    const now = Date.parse(this.options.now());
    const expiresAt = state.expiresAt ? Date.parse(state.expiresAt) : null;
    const revokedAt = state.revokedAt ? Date.parse(state.revokedAt) : null;
    if (
      !Number.isFinite(now) ||
      (state.expiresAt && !Number.isFinite(expiresAt)) ||
      (state.revokedAt && !Number.isFinite(revokedAt))
    ) {
      throw new ConnectorFetchError({
        code: "PERMISSION_LOST",
        message: "Stripe authentication evidence is invalid.",
        retryable: false,
      });
    }
    if (state.status === "REVOKED" || (revokedAt !== null && revokedAt <= now)) {
      throw new ConnectorFetchError({
        code: "AUTH_REVOKED",
        message: "Stripe read access was revoked.",
        retryable: false,
      });
    }
    if (state.status === "EXPIRED" || (expiresAt !== null && expiresAt <= now)) {
      throw new ConnectorFetchError({
        code: "AUTH_EXPIRED",
        message: "Stripe read access expired.",
        retryable: false,
      });
    }
    const exactReadOnlyScope =
      state.status === "AUTHENTICATED" &&
      state.grantedScopes.length === 1 &&
      state.grantedScopes[0] === "read_only" &&
      state.missingScopes.length === 0;
    if (exactReadOnlyScope) return;
    throw new ConnectorFetchError({
      code: "PERMISSION_LOST",
      message: "Stripe connector requires the exact read-only scope.",
      retryable: false,
    });
  }

  private handleFailure(response: StripeTransportResponse): never {
    this.health = {
      status: response.status === 401 || response.status === 403 ? "BLOCKED" : "DEGRADED",
      checkedAt: response.receivedAt,
      issues: ["Stripe list request did not succeed."],
    };
    if (response.status === 429) {
      const retryAfter = response.headers.retryAfter ?? "";
      const parsed = /^\d{1,6}$/.test(retryAfter) ? Number(retryAfter) : undefined;
      const retryAfterSeconds = parsed !== undefined && parsed <= 86_400 ? parsed : undefined;
      this.rateLimit = {
        status: "LIMITED",
        checkedAt: response.receivedAt,
        remaining: 0,
        ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
      };
      throw new ConnectorFetchError({
        code: "RATE_LIMITED",
        message: "Stripe rate limited the read request.",
        retryable: true,
        ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
      });
    }
    throw new ConnectorFetchError({
      code:
        response.status === 401
          ? "AUTH_EXPIRED"
          : response.status === 403
            ? "PERMISSION_LOST"
            : "PROVIDER_ERROR",
      message:
        response.status === 403
          ? "Stripe read permission is unavailable."
          : "Stripe list request failed.",
      retryable: response.status >= 500,
    });
  }

  async fetchPage(request: ConnectorFetchRequest): Promise<ConnectorFetchPage<StripeSafeRecord>> {
    if (!Number.isSafeInteger(request.pageSize) || request.pageSize < 1 || request.pageSize > 100) {
      throw new ConnectorFetchError({
        code: "PROVIDER_ERROR",
        message: "Stripe page size must be between 1 and 100.",
        retryable: false,
      });
    }
    const authentication = await this.getAuthenticationState(request.context);
    this.failForAuthentication(authentication);
    const credentialReference = request.context.credentialReference!;
    const cursor = parseCursor(request.cursor);
    const resource = stripeResourceValues[cursor.resourceIndex];
    let response: StripeTransportResponse;
    try {
      response = await this.options.transport.list({
        context: request.context,
        method: "GET",
        path: `/v1/${resource}`,
        query: {
          limit: request.pageSize,
          ...(cursor.startingAfter ? { starting_after: cursor.startingAfter } : {}),
        },
        apiVersion: this.options.expectedApiVersion,
        providerAccountId: this.options.providerAccountId,
        credentialReference,
      });
    } catch (error) {
      if (error instanceof ConnectorFetchError) throw error;
      this.health = {
        status: "DEGRADED",
        checkedAt: authentication.checkedAt,
        issues: ["Injected Stripe transport failed before a complete response."],
      };
      throw new ConnectorFetchError({
        code: "TIMEOUT",
        message: "Stripe transport did not return a complete response.",
        retryable: true,
      });
    }
    if (!Number.isFinite(Date.parse(response.receivedAt))) {
      this.health = {
        status: "DEGRADED",
        checkedAt: authentication.checkedAt,
        issues: ["Stripe transport returned an invalid receipt timestamp."],
      };
      throw new ConnectorFetchError({
        code: "PROVIDER_ERROR",
        message: "Stripe transport receipt timestamp is invalid.",
        retryable: false,
      });
    }
    if (response.status < 200 || response.status >= 300) this.handleFailure(response);
    if (response.headers.stripeVersion !== this.options.expectedApiVersion) {
      const observedVersion = response.headers.stripeVersion ?? "missing";
      this.schemaObserved = true;
      this.observedSchema = schemaFor(observedVersion);
      this.driftIssues = ["Observed Stripe API version differs from the pinned version."];
      this.health = {
        status: "DEGRADED",
        checkedAt: response.receivedAt,
        issues: ["Stripe API version drift blocks checkpoint advancement."],
      };
      throw new ConnectorFetchError({
        code: "PROVIDER_ERROR",
        message: "Stripe API version drift detected.",
        retryable: false,
      });
    }

    const body = plainObject(response.body);
    if (
      !body ||
      body.object !== "list" ||
      !Array.isArray(body.data) ||
      typeof body.has_more !== "boolean" ||
      body.data.length > request.pageSize
    ) {
      this.schemaObserved = true;
      this.observedSchema = {
        ...this.expectedSchema,
        fingerprint: sha256(`${this.expectedSchema.fingerprint}|invalid-list-shape`),
      };
      this.driftIssues = ["Stripe list response does not match the pinned safe shape."];
      throw new ConnectorFetchError({
        code: "PROVIDER_ERROR",
        message: "Stripe list response schema drift detected.",
        retryable: false,
      });
    }

    const records: StripeSafeRecord[] = [];
    for (const raw of body.data) {
      const record = sanitizeStripeObject(resource, raw, response, this.options.expectedApiVersion);
      if (!record) {
        this.schemaObserved = true;
        this.observedSchema = {
          ...this.expectedSchema,
          fingerprint: sha256(`${this.expectedSchema.fingerprint}|invalid-object-shape`),
        };
        this.driftIssues = ["A Stripe object does not match the pinned safe shape."];
        throw new ConnectorFetchError({
          code: "PROVIDER_ERROR",
          message: "Stripe object schema drift detected.",
          retryable: false,
        });
      }
      records.push(record);
    }

    const lastId = records.at(-1)?.id;
    if (body.has_more && !lastId) {
      throw new ConnectorFetchError({
        code: "PROVIDER_ERROR",
        message: "Stripe pagination cannot advance without a final object ID.",
        retryable: false,
      });
    }
    const nextCursor = body.has_more
      ? cursorFor(cursor.resourceIndex, lastId)
      : cursor.resourceIndex < stripeResourceValues.length - 1
        ? cursorFor(cursor.resourceIndex + 1)
        : null;
    if (request.cursor && nextCursor?.value === request.cursor.value) {
      throw new ConnectorFetchError({
        code: "PROVIDER_ERROR",
        message: "Stripe pagination did not advance.",
        retryable: false,
      });
    }
    const hasMore = body.has_more || nextCursor !== null;
    const pageOccurredThrough = records.length
      ? timestampFromUnix(Math.max(...records.map((record) => record.created)))
      : response.receivedAt;
    const occurredThrough =
      this.lastWatermark &&
      Date.parse(this.lastWatermark.occurredThrough) > Date.parse(pageOccurredThrough)
        ? this.lastWatermark.occurredThrough
        : pageOccurredThrough;
    const watermark: ConnectorWatermark = {
      provider: "STRIPE",
      sourceIdentity: sourceIdentity(request.context),
      occurredThrough,
      receivedThrough: response.receivedAt,
      capturedAt: response.receivedAt,
      status: hasMore || response.partial ? "PARTIAL" : "COMPLETE",
    };
    this.lastWatermark = watermark;
    this.schemaObserved = true;
    this.health = { status: "HEALTHY", checkedAt: response.receivedAt, issues: [] };
    this.rateLimit = { status: "AVAILABLE", checkedAt: response.receivedAt };
    return this.trustedPages.trust({
      responseId: `stripe-response:${sha256(`${response.headers.requestId ?? "none"}|${resource}|${response.receivedAt}`)}`,
      records,
      nextCursor,
      hasMore,
      partial: response.partial === true,
      fetchedAt: response.receivedAt,
      sourceSchema: this.expectedSchema,
      watermark,
    });
  }

  async normalizeStagingRecords(
    input: ConnectorNormalizationInput<StripeSafeRecord>,
  ): Promise<ConnectorNormalizationResult> {
    this.assertContext(input.context);
    this.trustedPages.assertTrusted(input.page);
    const records: ConnectorStagingRecord[] = [];
    const rejected: { sourceRecordId?: string; code: string; message: string }[] = [];
    const ordered = [...input.page.records].sort((left, right) =>
      `${left.resource}:${left.id}`.localeCompare(`${right.resource}:${right.id}`),
    );
    for (const raw of ordered) {
      const sourceRecordId = `${raw.resource}:${raw.id}`;
      if (!knownStatuses[raw.resource].has(raw.status)) {
        rejected.push({
          sourceRecordId,
          code: "UNKNOWN_ENUM",
          message: "Stripe status is not recognized by the pinned connector version.",
        });
        continue;
      }
      const financial = isFinancial(raw);
      if (financial && (raw.amountMinor === undefined || !raw.currency)) {
        rejected.push({
          sourceRecordId,
          code: "MISSING_FINANCIAL_FIELDS",
          message: "Stripe financial evidence lacks amount or currency.",
        });
        continue;
      }
      const operation = operationFor(raw);
      const occurredAt = timestampFromUnix(raw.created);
      const sourceId = sourceIdentity(input.context);
      const targetChargeId = raw.chargeId
        ? originalChargeRecordId(input.context, raw.chargeId)
        : undefined;
      if ((operation === "REFUND" || operation === "REVERSAL") && !targetChargeId) {
        rejected.push({
          sourceRecordId,
          code: "MISSING_LINEAGE_TARGET",
          message: "Stripe refund or dispute lacks a charge lineage target.",
        });
        continue;
      }
      const safeEvidence = {
        resource: raw.resource,
        id: raw.id,
        created: raw.created,
        status: raw.status,
        amountMinor: raw.amountMinor,
        currency: raw.currency,
        amountPaidMinor: raw.amountPaidMinor,
        amountDueMinor: raw.amountDueMinor,
        totalMinor: raw.totalMinor,
        chargeId: raw.chargeId,
        paymentIntentId: raw.paymentIntentId,
        customerRefHash: raw.customerRefHash,
        apiVersion: raw.apiVersion,
      };
      const payloadVersion = `sha256:${sha256(JSON.stringify(safeEvidence))}`;
      const recordId =
        raw.resource === "charges" && raw.status === "succeeded"
          ? originalChargeRecordId(input.context, raw.id)
          : deterministicUuid(
              `${connectorIdentity.id}|${input.context.tenantId}|${input.context.businessId}|${sourceId}|${sourceRecordId}|${operation}`,
            );
      const metadata = {
        evidenceClass: "UNTRUSTED_PROVIDER_STAGING",
        stripeResource: raw.resource,
        stripeStatus: raw.status,
        stripeApiVersion: raw.apiVersion,
        sourceCreatedUnix: raw.created,
        ...(raw.requestIdHash ? { requestIdHash: raw.requestIdHash } : {}),
      };
      const commonRow = {
        record_id: recordId,
        tenant_id: input.context.tenantId,
        business_id: input.context.businessId,
        provider: connectorIdentity.id,
        source_identity: sourceId,
        source_record_id: sourceRecordId,
        payload_version: payloadVersion,
        idempotency_key: `${sourceId}:${sourceRecordId}:${operation}:${payloadVersion}`,
        occurred_at: occurredAt,
        received_at: raw.receivedAt,
        duplicate_status: "UNASSESSED",
        lineage_kind: operation === "UPSERT" ? "ORIGINAL" : operation,
        ...(targetChargeId ? { lineage_target_id: targetChargeId } : {}),
        ...(targetChargeId
          ? {
              lineage_reason:
                "Stripe refund or lost-dispute evidence references the original charge.",
            }
          : {}),
        metadata_json: JSON.stringify(metadata),
      };
      const m0Row = financial
        ? {
            ...commonRow,
            record_type: "FINANCIAL_ENTRY",
            entry_kind: entryKind(raw),
            amount_minor: raw.amountMinor,
            currency: raw.currency,
            ...(raw.customerRefHash ? { customer_id: `sha256:${raw.customerRefHash}` } : {}),
          }
        : {
            ...commonRow,
            record_type: "BEHAVIORAL_EVENT",
            event_name: eventName(raw),
            ...(raw.customerRefHash ? { customer_id: `sha256:${raw.customerRefHash}` } : {}),
            properties_json: JSON.stringify({
              status: raw.status,
              currency: raw.currency,
              amountMinor: raw.amountMinor,
              amountPaidMinor: raw.amountPaidMinor,
              amountDueMinor: raw.amountDueMinor,
              totalMinor: raw.totalMinor,
            }),
          };
      const payloadHash = sha256StagingPayload(m0Row);
      records.push({
        stagingSchemaVersion: measurementConnectorStagingVersion,
        stagingId: sha256(
          `${connectorIdentity.id}|${sourceId}|${sourceRecordId}|${operation}|${payloadHash}`,
        ),
        connector: connectorIdentity,
        tenantId: input.context.tenantId,
        businessId: input.context.businessId,
        sourceIdentity: sourceId,
        sourceRecordId,
        sourceSchemaVersion: input.page.sourceSchema.version,
        payloadVersion,
        operation,
        occurredAt,
        receivedAt: raw.receivedAt,
        deliveryTiming: "IN_ORDER",
        payloadHash,
        m0Row,
        qualitySignals: [
          {
            code: "STRIPE_UNTRUSTED_READONLY_STAGING",
            message: "Stripe evidence requires existing Measurement quality gates before use.",
            requiresQualityReview: true,
          },
          ...(financial
            ? [
                {
                  code: "STRIPE_COST_TAX_FEE_COVERAGE_INCOMPLETE",
                  message:
                    "This connector does not provide processing fees, taxes, or included costs.",
                  requiresQualityReview: true as const,
                },
                {
                  code: "STRIPE_CAUSAL_ATTRIBUTION_UNAVAILABLE",
                  message: "Billing evidence cannot establish causal or incremental attribution.",
                  requiresQualityReview: true as const,
                },
              ]
            : []),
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
      const key = `${record.connector.id}|${record.sourceIdentity}|${record.sourceRecordId}|${record.operation}`;
      const previousHash = state.get(key);
      if (previousHash === undefined) {
        unique.push(record);
        state.set(key, record.payloadHash);
      } else if (previousHash === record.payloadHash) duplicates.push(record);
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

  async handleCorrectionOrReversal(
    record: ConnectorStagingRecord,
    knownTargetRecordIds: ReadonlySet<string>,
  ): Promise<ConnectorCorrectionResult> {
    if (record.operation !== "REFUND" && record.operation !== "REVERSAL") {
      return { status: "NOT_APPLICABLE", reason: "Record is not refund or reversal lineage." };
    }
    const target = record.m0Row?.lineage_target_id;
    if (typeof target !== "string" || !knownTargetRecordIds.has(target)) {
      return {
        status: "REJECTED",
        reason: "Stripe lineage target is not present in known staging.",
      };
    }
    return { status: "ACCEPTED", record };
  }

  async reportHealth(context: ConnectorContext): Promise<ConnectorHealthReport> {
    this.assertContext(context);
    return this.health;
  }

  async reportRateLimitState(context: ConnectorContext): Promise<ConnectorRateLimitState> {
    this.assertContext(context);
    return this.rateLimit;
  }

  async reportSchemaDrift(context: ConnectorContext): Promise<ConnectorSchemaDriftReport> {
    this.assertContext(context);
    if (!this.schemaObserved) {
      return {
        status: "UNKNOWN",
        expected: this.expectedSchema,
        observed: this.observedSchema,
        issues: ["No Stripe response has been validated in this connector instance."],
      };
    }
    return {
      status: this.driftIssues.length ? "DRIFTED" : "STABLE",
      expected: this.expectedSchema,
      observed: this.observedSchema,
      issues: this.driftIssues,
    };
  }

  async checkpoint(
    context: ConnectorContext,
    page: ConnectorFetchPage<StripeSafeRecord>,
  ): Promise<ConnectorCheckpoint> {
    this.assertContext(context);
    if (page.partial) {
      throw new ConnectorCheckpointRefusedError(
        "A partial Stripe page cannot advance the checkpoint.",
      );
    }
    if (this.driftIssues.length || page.sourceSchema.version !== this.expectedSchema.version) {
      throw new ConnectorCheckpointRefusedError(
        "Stripe schema drift blocks checkpoint advancement.",
      );
    }
    try {
      this.trustedPages.assertTrusted(page);
    } catch {
      throw new ConnectorCheckpointRefusedError(
        "A Stripe checkpoint requires a transport-bound page from this connector run.",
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
      checkpoint.connectorId !== this.identity.id ||
      checkpoint.connectorVersion !== this.identity.version ||
      checkpoint.tenantId !== context.tenantId ||
      checkpoint.businessId !== context.businessId ||
      checkpoint.sourceSchemaVersion !== this.expectedSchema.version
    ) {
      throw new ConnectorCheckpointRefusedError(
        "Stripe checkpoint identity, scope, or schema does not match.",
      );
    }
    parseCursor(checkpoint.cursor);
    if (checkpoint.watermark && checkpoint.watermark.sourceIdentity !== sourceIdentity(context)) {
      throw new ConnectorCheckpointRefusedError(
        "Stripe checkpoint watermark source does not match.",
      );
    }
    this.lastWatermark = checkpoint.watermark;
    return {
      cursor: checkpoint.cursor,
      ...(checkpoint.watermark ? { watermark: checkpoint.watermark } : {}),
    };
  }

  async reconcile(context: ConnectorContext): Promise<ConnectorReconciliationReport> {
    this.assertContext(context);
    return {
      status: "UNAVAILABLE",
      checkedAt: this.health.checkedAt,
      issues: ["Stripe aggregate reconciliation is outside this list-only candidate."],
    };
  }
}

export function createStripeReadonlyBillingConnector(
  options: StripeReadonlyConnectorOptions,
): StripeReadonlyBillingConnector {
  return new StripeReadonlyBillingConnector(options);
}
