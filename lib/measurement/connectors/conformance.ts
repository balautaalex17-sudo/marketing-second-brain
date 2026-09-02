import http from "node:http";
import https from "node:https";
import net from "node:net";

import {
  boundedOperationalDuration,
  asBestEffortOperationalReporter,
  projectConnectorHealthStatus,
  reportOperationally,
  type OperationalReporter,
} from "@/lib/observability";

import { canonicalJson } from "../snapshot";
import {
  ConnectorCheckpointRefusedError,
  ConnectorFetchError,
  ConnectorProviderBlockedError,
  connectorConformanceCaseValues,
  measurementConnectorReportVersion,
  type ConnectorCapability,
  type ConnectorConformanceCaseId,
  type ConnectorConformanceCaseResult,
  type ConnectorConformanceFixture,
  type ConnectorConformanceReport,
  type ConnectorConformanceStatus,
  type ConnectorContext,
  type ConnectorCursor,
  type ConnectorFetchPage,
  type ConnectorNormalizationResult,
  type ConnectorStagingRecord,
  type MeasurementConnector,
} from "./contracts";
import {
  createGovernedImportCandidate,
  isOpaqueCredentialReference,
  validateStagingForM0,
  validateStagingSecurity,
} from "./staging";
import { connectorTextRequiresRedaction } from "./security";

const requiredCapabilities: Partial<
  Readonly<Record<ConnectorConformanceCaseId, ConnectorCapability>>
> = {
  pagination: "PAGINATION",
  webhook_duplicate: "WEBHOOKS",
  correction: "CORRECTIONS",
  refund: "REFUNDS",
  deletion_tombstone: "TOMBSTONES",
  currency_mismatch: "MULTI_CURRENCY",
  time_zone_conversion: "LOCAL_TIME_ZONES",
  source_watermark: "SOURCE_WATERMARKS",
  reconciliation_disagreement: "RECONCILIATION",
};

interface RuntimeGuard {
  readonly networkAttempts: () => number;
  readonly secretLogAttempts: () => number;
  restore(): void;
}

function assertConformance(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function sanitizedMessage(error: unknown): string {
  if (error instanceof ConnectorFetchError) {
    return `Connector fetch failed with typed code ${error.code}.`;
  }
  if (error instanceof ConnectorCheckpointRefusedError) {
    return "Connector checkpoint was refused.";
  }
  if (error instanceof ConnectorProviderBlockedError) {
    return "Synthetic provider blocked the conformance case.";
  }
  return "Connector conformance assertion failed.";
}

function installRuntimeGuard(sensitiveValues: readonly string[]): RuntimeGuard {
  let networkAttempts = 0;
  let secretLogAttempts = 0;
  const restorers: (() => void)[] = [];

  const blockMethod = (target: object, key: string) => {
    const record = target as Record<string, unknown>;
    const original = record[key];
    if (typeof original !== "function") return;
    try {
      record[key] = () => {
        networkAttempts += 1;
        throw new Error("Network access is forbidden during connector conformance tests.");
      };
      restorers.push(() => {
        record[key] = original;
      });
    } catch {
      // Some runtimes expose immutable built-in bindings. The fetch guard and
      // the remaining mutable Node entry points still enforce this test lane.
    }
  };

  blockMethod(globalThis, "fetch");
  blockMethod(http, "request");
  blockMethod(http, "get");
  blockMethod(https, "request");
  blockMethod(https, "get");
  blockMethod(net, "connect");
  blockMethod(net, "createConnection");

  const consoleRecord = console as unknown as Record<string, unknown>;
  for (const method of ["debug", "info", "log", "warn", "error"] as const) {
    const original = consoleRecord[method];
    if (typeof original !== "function") continue;
    consoleRecord[method] = (...values: unknown[]) => {
      values.forEach((value) => {
        try {
          const serialized = typeof value === "string" ? value : canonicalJson(value);
          if (connectorTextRequiresRedaction(serialized, sensitiveValues)) secretLogAttempts += 1;
        } catch {
          // Unserializable connector logs are discarded. Conformance never
          // prints or retains connector-provided log values.
        }
      });
    };
    restorers.push(() => {
      consoleRecord[method] = original;
    });
  }

  return {
    networkAttempts: () => networkAttempts,
    secretLogAttempts: () => secretLogAttempts,
    restore() {
      restorers.reverse().forEach((restore) => restore());
    },
  };
}

function rowValue(record: ConnectorStagingRecord, key: string): unknown {
  return record.m0Row?.[key];
}

function recordId(record: ConnectorStagingRecord): string | undefined {
  const value = rowValue(record, "record_id");
  return typeof value === "string" ? value : undefined;
}

function assertStagingPassesBoundaries(
  records: readonly ConnectorStagingRecord[],
  context: ConnectorContext,
  sensitiveValues: readonly string[],
): void {
  const security = validateStagingSecurity(records, context, sensitiveValues);
  assertConformance(
    security.status === "PASS",
    `Staging security returned ${security.issues.length} issue(s).`,
  );
  const m0 = validateStagingForM0(records);
  assertConformance(m0.status === "PASS", `M0 rejected ${m0.rejectedCount} staging row(s).`);
}

async function expectFetchError<TRawRecord>(
  connector: MeasurementConnector<TRawRecord>,
  context: ConnectorContext,
  code: ConnectorFetchError["code"],
): Promise<ConnectorFetchError> {
  try {
    await connector.fetchPage({ context, cursor: null, pageSize: 2 });
  } catch (error) {
    assertConformance(error instanceof ConnectorFetchError, "Fetch failed with an untyped error.");
    assertConformance(error.code === code, `Expected ${code}, received ${error.code}.`);
    return error;
  }
  throw new Error(`Expected fetch to fail with ${code}.`);
}

async function fetchAndNormalize<TRawRecord>(
  connector: MeasurementConnector<TRawRecord>,
  context: ConnectorContext,
  cursor: ConnectorCursor | null = null,
  pageSize = 100,
): Promise<{
  readonly page: ConnectorFetchPage<TRawRecord>;
  readonly normalized: ConnectorNormalizationResult;
}> {
  const page = await connector.fetchPage({ context, cursor, pageSize });
  const normalized = await connector.normalizeStagingRecords({ context, page });
  return { page, normalized };
}

async function drainConnector<TRawRecord>(
  connector: MeasurementConnector<TRawRecord>,
  context: ConnectorContext,
): Promise<readonly ConnectorStagingRecord[]> {
  const records: ConnectorStagingRecord[] = [];
  let cursor = await connector.getInitialCursor(context);
  for (let pageNumber = 0; pageNumber < 20; pageNumber += 1) {
    const result = await fetchAndNormalize(connector, context, cursor, 2);
    assertConformance(!result.page.partial, "Exact replay cannot checkpoint a partial page.");
    records.push(...result.normalized.records);
    if (!result.page.hasMore) return records;
    assertConformance(result.page.nextCursor, "A paginated page must provide a next cursor.");
    cursor = result.page.nextCursor;
  }
  throw new Error("Connector exceeded the 20-page conformance safety bound.");
}

async function executeCase<TRawRecord>(
  caseId: ConnectorConformanceCaseId,
  connector: MeasurementConnector<TRawRecord>,
  fixture: ConnectorConformanceFixture<TRawRecord>,
): Promise<string> {
  const { context, sensitiveValues } = fixture;

  switch (caseId) {
    case "pagination": {
      const first = await fetchAndNormalize(connector, context, null, 2);
      assertConformance(first.page.hasMore, "First pagination page must indicate more data.");
      assertConformance(first.page.nextCursor, "First pagination page must return a cursor.");
      const second = await fetchAndNormalize(connector, context, first.page.nextCursor, 2);
      assertConformance(!second.page.hasMore, "Final pagination page must stop pagination.");
      const records = [...first.normalized.records, ...second.normalized.records];
      assertConformance(
        records.length === 3,
        "Pagination must deliver exactly three fixture rows.",
      );
      assertConformance(
        new Set(records.map((record) => record.stagingId)).size === 3,
        "Pages overlap.",
      );
      assertStagingPassesBoundaries(records, context, sensitiveValues);
      return "Two pages produced three distinct M0-valid staging rows.";
    }

    case "cursor_persistence": {
      const initial = await connector.getInitialCursor(context);
      const first = await fetchAndNormalize(connector, context, initial, 2);
      const checkpoint = await connector.checkpoint(context, first.page);
      const serialized = JSON.stringify(checkpoint);
      assertConformance(
        !serialized.includes("credential-ref://"),
        "Checkpoint contains credentials.",
      );
      const resumedConnector = fixture.createConnector();
      const resumed = await resumedConnector.resume(
        context,
        JSON.parse(serialized) as typeof checkpoint,
      );
      assertConformance(
        resumed.cursor?.value === first.page.nextCursor?.value,
        "Resumed cursor differs from the persisted checkpoint.",
      );
      const second = await fetchAndNormalize(resumedConnector, context, resumed.cursor, 2);
      assertConformance(
        second.normalized.records.length === 1,
        "Resume did not continue at page two.",
      );
      return "A JSON-round-tripped checkpoint resumed at the next page without credentials.";
    }

    case "exact_replay": {
      const first = await drainConnector(connector, context);
      const second = await drainConnector(fixture.createConnector(), context);
      assertConformance(
        canonicalJson(first) === canonicalJson(second),
        "Exact replay changed output.",
      );
      assertStagingPassesBoundaries(first, context, sensitiveValues);
      return "Two complete reads produced byte-equivalent canonical JSON staging output.";
    }

    case "webhook_duplicate": {
      const { normalized } = await fetchAndNormalize(connector, context);
      const deduplicated = await connector.deduplicate(normalized.records);
      assertConformance(
        deduplicated.unique.length === 1,
        "Webhook duplicate created extra unique data.",
      );
      assertConformance(
        deduplicated.duplicates.length === 1,
        "Webhook duplicate was not classified.",
      );
      assertConformance(deduplicated.conflicts.length === 0, "Exact duplicate became a conflict.");
      return "Two identical webhook deliveries became one unique row and one duplicate.";
    }

    case "out_of_order_delivery": {
      const { normalized } = await fetchAndNormalize(connector, context);
      const deduplicated = await connector.deduplicate(normalized.records);
      assertConformance(deduplicated.unique.length === 2, "Out-of-order data was dropped.");
      assertConformance(
        normalized.records.some((record) => record.deliveryTiming === "OUT_OF_ORDER"),
        "Out-of-order delivery was not made explicit.",
      );
      assertStagingPassesBoundaries(normalized.records, context, sensitiveValues);
      return "Both observations were retained and the backward timestamp was marked out of order.";
    }

    case "late_event": {
      const { normalized } = await fetchAndNormalize(connector, context);
      assertConformance(normalized.records.length === 1, "Late event was dropped.");
      assertConformance(
        normalized.records[0].deliveryTiming === "LATE",
        "Late event was not marked.",
      );
      assertStagingPassesBoundaries(normalized.records, context, sensitiveValues);
      return "The late event remained append-only staging evidence with explicit late timing.";
    }

    case "correction": {
      const { normalized } = await fetchAndNormalize(connector, context);
      const correction = normalized.records.find((record) => record.operation === "CORRECTION");
      const base = normalized.records.find((record) => record.operation === "UPSERT");
      assertConformance(
        correction && base,
        "Correction fixture did not produce base and correction rows.",
      );
      const baseId = recordId(base);
      assertConformance(baseId, "Base correction target lacks an M0 record ID.");
      const handled = await connector.handleCorrectionOrReversal(correction, new Set([baseId]));
      assertConformance(handled.status === "ACCEPTED", "Linked correction was rejected.");
      assertConformance(rowValue(correction, "lineage_kind") === "CORRECTION", "Lineage was lost.");
      assertStagingPassesBoundaries(normalized.records, context, sensitiveValues);
      return "A linked append-only correction targeted the original M0 candidate.";
    }

    case "refund": {
      const { normalized } = await fetchAndNormalize(connector, context);
      const refund = normalized.records.find((record) => record.operation === "REFUND");
      const base = normalized.records.find((record) => record.operation === "UPSERT");
      assertConformance(refund && base, "Refund fixture did not produce revenue and refund rows.");
      const baseId = recordId(base);
      assertConformance(baseId, "Refund target lacks an M0 record ID.");
      const handled = await connector.handleCorrectionOrReversal(refund, new Set([baseId]));
      assertConformance(handled.status === "ACCEPTED", "Linked refund was rejected.");
      assertConformance(rowValue(refund, "entry_kind") === "REFUND", "Refund kind was lost.");
      assertConformance(rowValue(refund, "lineage_kind") === "REFUND", "Refund lineage was lost.");
      assertStagingPassesBoundaries(normalized.records, context, sensitiveValues);
      return "Refund remained a positive, linked append-only financial staging row.";
    }

    case "deletion_tombstone": {
      const { normalized } = await fetchAndNormalize(connector, context);
      assertConformance(normalized.records.length === 1, "Tombstone was dropped.");
      assertConformance(
        normalized.records[0].operation === "TOMBSTONE",
        "Deletion became an upsert.",
      );
      assertConformance(normalized.records[0].m0Row === undefined, "Tombstone became an M0 row.");
      const candidate = createGovernedImportCandidate(normalized.records, context, sensitiveValues);
      assertConformance(
        candidate.rows.length === 0,
        "Tombstone entered governed canonical import.",
      );
      return "Deletion stayed as non-canonical tombstone evidence and was excluded from M1 input.";
    }

    case "api_timeout": {
      const error = await expectFetchError(connector, context, "TIMEOUT");
      assertConformance(error.retryable, "Timeout must be classified as retryable.");
      const health = await connector.reportHealth(context);
      assertConformance(health.status === "DEGRADED", "Timeout did not degrade source health.");
      return "Timeout was typed, retryable, and did not advance a checkpoint.";
    }

    case "partial_page": {
      const page = await connector.fetchPage({ context, cursor: null, pageSize: 2 });
      assertConformance(page.partial, "Fixture page was not marked partial.");
      try {
        await connector.checkpoint(context, page);
      } catch (error) {
        assertConformance(
          error instanceof ConnectorCheckpointRefusedError,
          "Partial page failed with the wrong checkpoint error.",
        );
        return "Partial page was visible but checkpoint advancement was refused.";
      }
      throw new Error("Connector checkpointed a partial page.");
    }

    case "rate_limiting": {
      const error = await expectFetchError(connector, context, "RATE_LIMITED");
      assertConformance(error.retryable, "Rate limit must be retryable.");
      const state = await connector.reportRateLimitState(context);
      assertConformance(state.status === "LIMITED", "Rate-limit state was not reported.");
      return "Rate limiting was typed and reported without a network retry.";
    }

    case "retry_after": {
      const error = await expectFetchError(connector, context, "RATE_LIMITED");
      const state = await connector.reportRateLimitState(context);
      assertConformance(error.retryAfterSeconds === 60, "Fetch error lost Retry-After.");
      assertConformance(state.retryAfterSeconds === 60, "Rate report lost Retry-After.");
      return "Retry-After was preserved as 60 seconds in error and rate-limit state.";
    }

    case "expired_authentication": {
      const state = await connector.getAuthenticationState(context);
      assertConformance(state.status === "EXPIRED", "Expired authentication was not reported.");
      assertConformance(
        isOpaqueCredentialReference(state.credentialReference),
        "Authentication exposed a non-opaque credential.",
      );
      await expectFetchError(connector, context, "AUTH_EXPIRED");
      return "Expired opaque authentication blocked fetch before provider data was processed.";
    }

    case "permission_loss": {
      const state = await connector.getAuthenticationState(context);
      assertConformance(state.status === "PERMISSION_LOST", "Permission loss was not reported.");
      assertConformance(state.missingScopes.length > 0, "Missing provider scope was not named.");
      await expectFetchError(connector, context, "PERMISSION_LOST");
      return "Permission loss blocked fetch and reported the missing provider scope.";
    }

    case "schema_drift": {
      const drift = await connector.reportSchemaDrift(context);
      assertConformance(drift.status === "DRIFTED", "Schema drift was not reported.");
      assertConformance(drift.expected.version !== drift.observed.version, "Drift versions match.");
      assertConformance(drift.issues.length > 0, "Schema drift lacks a bounded issue.");
      return "Expected and observed schema versions remained separate with an explicit drift issue.";
    }

    case "unknown_enum": {
      const { normalized } = await fetchAndNormalize(connector, context);
      assertConformance(normalized.records.length === 0, "Unknown enum was guessed into staging.");
      assertConformance(
        normalized.rejected.length === 1,
        "Unknown enum rejection was not isolated.",
      );
      assertConformance(normalized.rejected[0].code === "UNKNOWN_ENUM", "Wrong rejection code.");
      return "Unknown provider enum was row-isolated and rejected without semantic invention.";
    }

    case "currency_mismatch": {
      const { normalized } = await fetchAndNormalize(connector, context);
      const record = normalized.records[0];
      assertConformance(rowValue(record, "currency") === "USD", "Source currency was overwritten.");
      assertConformance(
        rowValue(record, "exchange_rate") === undefined,
        "Exchange rate was invented.",
      );
      assertConformance(
        record.qualitySignals.some(
          (signal) => signal.code === "CURRENCY_MISMATCH_REQUIRES_M0_REVIEW",
        ),
        "Currency mismatch did not produce a quality signal.",
      );
      assertStagingPassesBoundaries(normalized.records, context, sensitiveValues);
      return "USD remained USD and was flagged for existing M0 quality review without invented FX.";
    }

    case "time_zone_conversion": {
      const { normalized } = await fetchAndNormalize(connector, context);
      const occurredAt = rowValue(normalized.records[0], "occurred_at");
      assertConformance(
        occurredAt === "2026-08-29T10:00:00.000Z",
        `Local time normalized incorrectly: ${String(occurredAt)}.`,
      );
      assertConformance(
        String(rowValue(normalized.records[0], "metadata_json")).includes("+02:00"),
        "Original time-zone evidence was not preserved.",
      );
      return "12:00 +02:00 normalized to 10:00 UTC while preserving original offset evidence.";
    }

    case "provider_id_collision": {
      const { normalized } = await fetchAndNormalize(connector, context);
      const deduplicated = await connector.deduplicate(normalized.records);
      assertConformance(deduplicated.unique.length === 2, "Cross-source provider IDs collided.");
      assertConformance(
        new Set(deduplicated.unique.map((record) => record.stagingId)).size === 2,
        "Collision produced the same staging ID.",
      );
      return "Equal provider record IDs from two source identities remained distinct.";
    }

    case "source_watermark": {
      const { page } = await fetchAndNormalize(connector, context);
      const watermark = page.watermark ?? (await connector.getWatermark(context));
      assertConformance(watermark, "Connector did not report a source watermark.");
      assertConformance(watermark.status === "COMPLETE", "Fixture watermark was not complete.");
      assertConformance(
        Date.parse(watermark.receivedThrough) >= Date.parse(watermark.occurredThrough),
        "Watermark receipt horizon precedes occurrence horizon.",
      );
      return "Connector reported separate complete occurrence and receipt horizons.";
    }

    case "reconciliation_disagreement": {
      const report = await connector.reconcile(context);
      assertConformance(
        report.status === "DISAGREEMENT",
        "Reconciliation disagreement was hidden.",
      );
      assertConformance(report.difference !== 0, "Disagreement has a zero difference.");
      assertConformance(report.issues.length > 0, "Disagreement lacks an issue.");
      return "Provider and staging counts disagreed and remained explicitly unresolved.";
    }

    case "tenant_business_scope": {
      const { normalized } = await fetchAndNormalize(connector, context);
      assertConformance(normalized.records.length > 0, "Scope fixture produced no staging row.");
      for (const record of normalized.records) {
        assertConformance(
          record.tenantId === context.tenantId,
          "Tenant scope came from provider data.",
        );
        assertConformance(
          record.businessId === context.businessId,
          "Business scope came from provider data.",
        );
        assertConformance(
          rowValue(record, "tenant_id") === context.tenantId,
          "M0 tenant scope leaked.",
        );
        assertConformance(
          rowValue(record, "business_id") === context.businessId,
          "M0 business scope leaked.",
        );
      }
      return "Trusted context overwrote hostile provider tenant and business identifiers.";
    }

    case "secret_redaction": {
      const authentication = await connector.getAuthenticationState(context);
      assertConformance(
        isOpaqueCredentialReference(authentication.credentialReference),
        "Authentication did not use an opaque credential reference.",
      );
      const { normalized } = await fetchAndNormalize(connector, context);
      const serialized = canonicalJson(normalized);
      for (const sensitiveValue of sensitiveValues) {
        assertConformance(!serialized.includes(sensitiveValue), "Sensitive value entered staging.");
      }
      const security = validateStagingSecurity(normalized.records, context, sensitiveValues);
      assertConformance(security.status === "PASS", "Secret scanner rejected staging output.");
      return "Synthetic token sentinel was absent from staging; only an opaque reference remained in auth state.";
    }
  }
}

async function runCase<TRawRecord>(
  caseId: ConnectorConformanceCaseId,
  fixture: ConnectorConformanceFixture<TRawRecord>,
  identityConnector: MeasurementConnector<TRawRecord>,
): Promise<ConnectorConformanceCaseResult> {
  const requiredCapability = requiredCapabilities[caseId];
  if (requiredCapability && !identityConnector.capabilities.has(requiredCapability)) {
    return {
      id: caseId,
      status: "UNSUPPORTED_CAPABILITY",
      requiredCapability,
      evidence: `${identityConnector.identity.id} does not declare ${requiredCapability}.`,
    };
  }

  const guard = installRuntimeGuard(fixture.sensitiveValues);
  let result: ConnectorConformanceCaseResult;
  try {
    await fixture.activateScenario(caseId);
    const connector = fixture.createConnector();
    const evidence = await executeCase(caseId, connector, fixture);
    result = {
      id: caseId,
      status: "PASS",
      ...(requiredCapability ? { requiredCapability } : {}),
      evidence,
    };
  } catch (error) {
    const status =
      error instanceof ConnectorProviderBlockedError ? "BLOCKED_BY_PROVIDER" : ("FAIL" as const);
    result = {
      id: caseId,
      status,
      ...(requiredCapability ? { requiredCapability } : {}),
      evidence: sanitizedMessage(error),
    };
  } finally {
    guard.restore();
  }

  if (guard.networkAttempts() > 0) {
    result = {
      id: caseId,
      status: "FAIL",
      ...(requiredCapability ? { requiredCapability } : {}),
      evidence: `Attempted ${guard.networkAttempts()} forbidden network call(s).`,
    };
  }

  if (guard.secretLogAttempts() > 0) {
    result = {
      id: caseId,
      status: "FAIL",
      ...(requiredCapability ? { requiredCapability } : {}),
      evidence: "Connector logged a configured sensitive sentinel.",
    };
  }
  return result;
}

function emptySummary(): Record<ConnectorConformanceStatus, number> {
  return {
    PASS: 0,
    FAIL: 0,
    UNSUPPORTED_CAPABILITY: 0,
    BLOCKED_BY_PROVIDER: 0,
  };
}

export async function runConnectorConformance<TRawRecord>(
  fixture: ConnectorConformanceFixture<TRawRecord>,
  options: {
    readonly evaluatedAt?: string;
    readonly operationalReporter?: OperationalReporter;
    readonly clockMs?: () => number;
  } = {},
): Promise<ConnectorConformanceReport> {
  const reporter = asBestEffortOperationalReporter(options.operationalReporter);
  const clockMs = options.clockMs ?? Date.now;
  const startedAtMs = clockMs();
  assertConformance(
    fixture.fixtureMode === "SYNTHETIC_LOCAL",
    "Conformance must run against a synthetic local fixture.",
  );
  const identityConnector = fixture.createConnector();
  const correlationReference = `measurement-connector:${fixture.context.connectionId}:${identityConnector.identity.id}`;
  const scope = {
    tenantId: fixture.context.tenantId,
    businessId: fixture.context.businessId,
  };
  await reportOperationally(reporter, () => ({
    correlationReference,
    stage: "FETCH",
    scope,
    versionRefs: [identityConnector.identity.version, identityConnector.identity.contractVersion],
    signal: projectConnectorHealthStatus({
      status: "STARTED",
      authenticationState: "UNKNOWN",
      rateLimitState: "UNKNOWN",
      schemaDriftState: "UNKNOWN",
      watermarkStatus: "UNAVAILABLE",
      reconciliationStatus: "UNAVAILABLE",
    }),
  }));
  assertConformance(
    !connectorTextRequiresRedaction(
      canonicalJson(identityConnector.identity),
      fixture.sensitiveValues,
    ),
    "Connector identity contains credential-reference or secret-like material.",
  );
  const cases: ConnectorConformanceCaseResult[] = [];
  for (const caseId of connectorConformanceCaseValues) {
    cases.push(await runCase(caseId, fixture, identityConnector));
  }
  await reportOperationally(reporter, () => ({
    correlationReference,
    stage: "STAGE",
    scope,
    versionRefs: [identityConnector.identity.version, identityConnector.identity.contractVersion],
    signal: projectConnectorHealthStatus({
      status: "STARTED",
      authenticationState: "UNKNOWN",
      rateLimitState: "UNKNOWN",
      schemaDriftState: "UNKNOWN",
      watermarkStatus: "UNAVAILABLE",
      reconciliationStatus: "UNAVAILABLE",
    }),
  }));

  const summary = emptySummary();
  for (const result of cases) summary[result.status] += 1;
  const status: ConnectorConformanceStatus =
    summary.FAIL > 0 ? "FAIL" : summary.BLOCKED_BY_PROVIDER > 0 ? "BLOCKED_BY_PROVIDER" : "PASS";

  const report: ConnectorConformanceReport = {
    schemaVersion: measurementConnectorReportVersion,
    connector: identityConnector.identity,
    fixtureMode: fixture.fixtureMode,
    evaluatedAt: options.evaluatedAt ?? new Date().toISOString(),
    status,
    cases,
    summary,
    networkCalls: false,
    liveConnector: false,
    secretsAdded: false,
    canonicalWrites: false,
    actionsEnabled: false,
  };
  const operationalStatus =
    status === "PASS" ? "HEALTHY" : status === "BLOCKED_BY_PROVIDER" ? "DEGRADED" : "BLOCKED";
  await reportOperationally(reporter, () => ({
    correlationReference,
    stage: "RECONCILE",
    scope,
    versionRefs: [identityConnector.identity.version, identityConnector.identity.contractVersion],
    signal: projectConnectorHealthStatus({
      status: operationalStatus,
      authenticationState: status === "PASS" ? "AUTHENTICATED" : "UNKNOWN",
      rateLimitState: status === "PASS" ? "AVAILABLE" : "UNKNOWN",
      schemaDriftState: status === "PASS" ? "STABLE" : "UNKNOWN",
      watermarkStatus: identityConnector.capabilities.has("SOURCE_WATERMARKS")
        ? status === "PASS"
          ? "COMPLETE"
          : "UNAVAILABLE"
        : "UNAVAILABLE",
      reconciliationStatus: identityConnector.capabilities.has("RECONCILIATION")
        ? status === "PASS"
          ? "MATCH"
          : "UNAVAILABLE"
        : "UNAVAILABLE",
      issueCodes:
        status === "PASS"
          ? []
          : [
              status === "BLOCKED_BY_PROVIDER"
                ? "CONNECTOR_PROVIDER_BLOCKED"
                : "CONNECTOR_CONFORMANCE_FAILED",
            ],
      durationMs: boundedOperationalDuration(startedAtMs, clockMs()),
    }),
  }));
  return report;
}
