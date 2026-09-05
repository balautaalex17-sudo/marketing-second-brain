import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  ConnectorCheckpointRefusedError,
  ConnectorFetchError,
  Ga4TransportError,
  connectorConformanceCaseValues,
  createGa4ReadOnlyConnector,
  createOperationallyVerifiedGovernedImportCandidate,
  ga4ExpectedSourceSchema,
  ga4ReadOnlyScope,
  ga4WriteCapableScope,
  runConnectorConformance,
  validateStagingForM0,
  validateStagingSecurity,
  type ConnectorContext,
  type Ga4AuthenticationInspection,
  type Ga4ReadOnlyConnectorDependencies,
} from "@/lib/measurement/connectors";
import {
  GA4_FIXTURE_SECRET,
  GA4_FIXTURE_NOW,
  Ga4ConformanceFixture,
  ga4OfficialRunReportResponse,
} from "@/fixtures/measurement-connectors";

const evaluatedAt = "2026-08-30T02:00:00.000Z";

function dependenciesWith(
  fixture: Ga4ConformanceFixture,
  overrides: Partial<Ga4ReadOnlyConnectorDependencies>,
): Ga4ReadOnlyConnectorDependencies {
  return { ...fixture.dependencies(), ...overrides };
}

function createWith(
  fixture: Ga4ConformanceFixture,
  dependencies: Ga4ReadOnlyConnectorDependencies,
) {
  return createGa4ReadOnlyConnector(
    {
      context: fixture.context,
      property: "properties/123456789",
      dateRange: { startDate: "2026-08-01", endDate: "2026-08-29" },
      maxRows: 10,
      maxPageSize: 2,
      lateAfterHours: 72,
    },
    dependencies,
  );
}

describe("GA4 read-only connector candidate", () => {
  it("passes every applicable connector case and declares live side effects absent", async () => {
    const fixture = new Ga4ConformanceFixture();
    const report = await runConnectorConformance(fixture, { evaluatedAt });

    expect(report.status).toBe("PASS");
    expect(report.cases.map((result) => result.id)).toEqual(connectorConformanceCaseValues);
    expect(report.summary).toMatchObject({ PASS: 17, FAIL: 0, UNSUPPORTED_CAPABILITY: 7 });
    expect(report).toMatchObject({
      networkCalls: false,
      liveConnector: false,
      secretsAdded: false,
      canonicalWrites: false,
      actionsEnabled: false,
    });
  });

  it("builds the documented deterministic runReport request using only an opaque reference", async () => {
    const fixture = new Ga4ConformanceFixture();
    const connector = fixture.createConnector();

    const first = await connector.fetchPage({
      context: fixture.context,
      cursor: null,
      pageSize: 99,
    });
    expect(fixture.requests).toHaveLength(1);
    expect(fixture.requests[0]).toEqual({
      context: fixture.context,
      property: "properties/123456789",
      credentialReference: fixture.context.credentialReference,
      request: {
        dateRanges: [{ startDate: "2026-08-01", endDate: "2026-08-29" }],
        dimensions: [{ name: "date" }, { name: "streamId" }, { name: "eventName" }],
        metrics: [{ name: "eventCount" }],
        orderBys: [
          { desc: false, dimension: { dimensionName: "date", orderType: "ALPHANUMERIC" } },
          { desc: false, dimension: { dimensionName: "streamId", orderType: "NUMERIC" } },
          {
            desc: false,
            dimension: { dimensionName: "eventName", orderType: "ALPHANUMERIC" },
          },
        ],
        keepEmptyRows: false,
        returnPropertyQuota: true,
        offset: "0",
        limit: "2",
      },
    });
    expect(JSON.stringify(fixture.requests[0])).not.toMatch(/access.?token|refresh.?token/i);

    const second = await connector.fetchPage({
      context: fixture.context,
      cursor: first.nextCursor,
      pageSize: 99,
    });
    expect(fixture.requests[1].request.offset).toBe("2");
    expect(second.hasMore).toBe(false);
  });

  it("binds checkpoints and cursors to the exact bounded query", async () => {
    const fixture = new Ga4ConformanceFixture();
    const connector = fixture.createConnector();
    const page = await connector.fetchPage({ context: fixture.context, cursor: null, pageSize: 2 });
    const checkpoint = await connector.checkpoint(fixture.context, page);
    const resumed = await fixture
      .createConnector()
      .resume(fixture.context, JSON.parse(JSON.stringify(checkpoint)));

    expect(resumed.cursor).toEqual(page.nextCursor);
    const differentQuery = createGa4ReadOnlyConnector(
      {
        context: fixture.context,
        property: "properties/123456789",
        dateRange: { startDate: "2026-08-02", endDate: "2026-08-29" },
      },
      fixture.dependencies(),
    );
    await expect(differentQuery.resume(fixture.context, checkpoint)).rejects.toBeInstanceOf(
      ConnectorCheckpointRefusedError,
    );
    await expect(
      connector.fetchPage({
        context: fixture.context,
        cursor: {
          schemaVersion: "wrong" as never,
          value: page.nextCursor?.value ?? "ga4:v1:invalid:0",
        },
        pageSize: 2,
      }),
    ).rejects.toMatchObject({ code: "INVALID_REQUEST", retryable: false });
  });

  it("maps aggregate rows only to scoped, untrusted M0 staging with non-causal warnings", async () => {
    const fixture = new Ga4ConformanceFixture();
    const connector = fixture.createConnector();
    const page = await connector.fetchPage({ context: fixture.context, cursor: null, pageSize: 2 });
    const normalized = await connector.normalizeStagingRecords({ context: fixture.context, page });

    expect(
      validateStagingSecurity(normalized.records, fixture.context, fixture.sensitiveValues),
    ).toMatchObject({ status: "PASS" });
    expect(validateStagingForM0(normalized.records)).toMatchObject({
      status: "PASS",
      acceptedCount: 2,
      rejectedCount: 0,
    });
    for (const record of normalized.records) {
      expect(record).toMatchObject({
        tenantId: fixture.context.tenantId,
        businessId: fixture.context.businessId,
        operation: "UPSERT",
      });
      expect(record.m0Row).toMatchObject({
        tenant_id: fixture.context.tenantId,
        business_id: fixture.context.businessId,
        record_type: "BEHAVIORAL_EVENT",
        event_name: "GA4_DAILY_EVENT_AGGREGATE",
      });
      expect(record.qualitySignals.map((signal) => signal.code)).toEqual(
        expect.arrayContaining([
          "GA4_AGGREGATED_REPORT_NOT_EVENT_LEVEL",
          "GA4_PROVIDER_REPORT_NOT_CAUSAL",
          "GA4_DATE_BUCKET_NOT_EVENT_TIMESTAMP",
        ]),
      );
      expect(JSON.stringify(record).toLowerCase()).not.toMatch(
        /canonical.?write|action.?enabled|causal.?effect|attribution.?claim/,
      );
    }
    await expect(
      createOperationallyVerifiedGovernedImportCandidate({
        connector,
        records: normalized.records,
        context: fixture.context,
        evaluatedAt: GA4_FIXTURE_NOW,
        sensitiveValues: fixture.sensitiveValues,
      }),
    ).rejects.toThrow("RECONCILIATION_UNAVAILABLE");
  });

  it("namespaces deterministic M0 record IDs by tenant and business", async () => {
    const fixture = new Ga4ConformanceFixture();
    const firstConnector = fixture.createConnector();
    const page = await firstConnector.fetchPage({
      context: fixture.context,
      cursor: null,
      pageSize: 2,
    });
    const first = await firstConnector.normalizeStagingRecords({ context: fixture.context, page });
    const otherContext = { ...fixture.context, businessId: "other-business" };
    const other = createGa4ReadOnlyConnector(
      {
        context: otherContext,
        property: "properties/123456789",
        dateRange: { startDate: "2026-08-01", endDate: "2026-08-29" },
        maxRows: 10,
        maxPageSize: 2,
        lateAfterHours: 72,
      },
      fixture.dependencies(),
    );
    const otherPage = await other.fetchPage({ context: otherContext, cursor: null, pageSize: 2 });
    const second = await other.normalizeStagingRecords({
      context: otherContext,
      page: otherPage,
    });

    expect(second.records.map((record) => record.m0Row?.record_id)).not.toEqual(
      first.records.map((record) => record.m0Row?.record_id),
    );
  });

  it("blocks expired, revoked, missing, and excessive scopes before transport", async () => {
    const fixture = new Ga4ConformanceFixture();
    const requests = fixture.requests;
    const statuses: readonly [Ga4AuthenticationInspection, ConnectorFetchError["code"]][] = [
      [
        {
          status: "EXPIRED",
          checkedAt: GA4_FIXTURE_NOW,
          expiresAt: "2026-08-29T00:00:00.000Z",
          grantedScopes: [ga4ReadOnlyScope],
        },
        "AUTH_EXPIRED",
      ],
      [
        {
          status: "REVOKED",
          checkedAt: GA4_FIXTURE_NOW,
          revokedAt: "2026-08-29T00:00:00.000Z",
          grantedScopes: [ga4ReadOnlyScope],
        },
        "AUTH_REVOKED",
      ],
      [
        {
          status: "AUTHENTICATED",
          checkedAt: GA4_FIXTURE_NOW,
          revokedAt: "2026-08-29T00:00:00.000Z",
          grantedScopes: [ga4ReadOnlyScope],
        },
        "AUTH_REVOKED",
      ],
      [
        { status: "PERMISSION_LOST", checkedAt: GA4_FIXTURE_NOW, grantedScopes: [] },
        "PERMISSION_LOST",
      ],
      [
        {
          status: "AUTHENTICATED",
          checkedAt: GA4_FIXTURE_NOW,
          expiresAt: "not-a-date",
          grantedScopes: [ga4ReadOnlyScope],
        },
        "PERMISSION_LOST",
      ],
      [
        {
          status: "AUTHENTICATED",
          checkedAt: GA4_FIXTURE_NOW,
          revokedAt: "not-a-date",
          grantedScopes: [ga4ReadOnlyScope],
        },
        "PERMISSION_LOST",
      ],
      [
        {
          status: "AUTHENTICATED",
          checkedAt: GA4_FIXTURE_NOW,
          grantedScopes: [ga4ReadOnlyScope, ga4WriteCapableScope],
        },
        "PERMISSION_LOST",
      ],
    ];

    for (const [authentication, code] of statuses) {
      const connector = createWith(
        fixture,
        dependenciesWith(fixture, {
          authentication: { inspect: async () => authentication },
        }),
      );
      await expect(
        connector.fetchPage({ context: fixture.context, cursor: null, pageSize: 2 }),
      ).rejects.toMatchObject({ code, retryable: false });
    }
    expect(requests).toHaveLength(0);
  });

  it("rejects runtime scope that differs from the configured connection", async () => {
    const fixture = new Ga4ConformanceFixture();
    const connector = fixture.createConnector();
    const mismatches: ConnectorContext[] = [
      { ...fixture.context, tenantId: "10000000-0000-4000-8000-000000000099" },
      { ...fixture.context, businessId: "10000000-0000-4000-8000-000000000099" },
      { ...fixture.context, connectionId: "ga4-connection-2" },
      {
        ...fixture.context,
        credentialReference: {
          kind: "OPAQUE_REFERENCE",
          referenceId: "credential-ref://measurement/ga4-connection-2",
        },
      },
    ];

    for (const context of mismatches) {
      await expect(
        connector.fetchPage({ context, cursor: null, pageSize: 2 }),
      ).rejects.toMatchObject({ code: "PERMISSION_LOST", retryable: false });
    }
    expect(fixture.requests).toHaveLength(0);

    const page = await connector.fetchPage({ context: fixture.context, cursor: null, pageSize: 2 });
    await expect(
      connector.normalizeStagingRecords({ context: mismatches[0], page }),
    ).rejects.toMatchObject({ code: "PERMISSION_LOST", retryable: false });
  });

  it("rejects inline credential material and unsafe configuration before any provider call", async () => {
    const fixture = new Ga4ConformanceFixture();
    const unsafeContext = {
      ...fixture.context,
      credentialReference: {
        ...fixture.context.credentialReference,
        accessToken: "not-accepted",
      },
    } as unknown as ConnectorContext;
    await expect(
      fixture.createConnector().fetchPage({ context: unsafeContext, cursor: null, pageSize: 2 }),
    ).rejects.toMatchObject({ code: "PERMISSION_LOST" });
    expect(fixture.requests).toHaveLength(0);

    for (const config of [
      {
        property: "123456789",
        dateRange: { startDate: "2026-08-01", endDate: "2026-08-29" },
      },
      {
        property: "properties/123456789",
        dateRange: { startDate: "2026-07-01", endDate: "2026-08-29" },
      },
      {
        property: "properties/123456789",
        dateRange: { startDate: "2026-08-01", endDate: "2026-08-29" },
        accessToken: "forbidden",
      },
    ]) {
      expect(() => createGa4ReadOnlyConnector(config as never, fixture.dependencies())).toThrow();
    }
  });

  it("fails closed on response drift and isolates an unknown metric enum", async () => {
    const fixture = new Ga4ConformanceFixture();
    const driftConnector = createWith(
      fixture,
      dependenciesWith(fixture, {
        transport: {
          runReport: async () =>
            ga4OfficialRunReportResponse({
              rows: [
                { date: "20260829", streamId: "1001", eventName: "page_view", eventCount: "1" },
              ],
              extraTopLevelField: true,
            }),
        },
      }),
    );
    await expect(
      driftConnector.fetchPage({ context: fixture.context, cursor: null, pageSize: 2 }),
    ).rejects.toMatchObject({ code: "SCHEMA_DRIFT", retryable: false });

    const oversizedConnector = createWith(
      fixture,
      dependenciesWith(fixture, {
        transport: {
          runReport: async () =>
            ga4OfficialRunReportResponse({
              rows: [
                { date: "20260827", streamId: "1001", eventName: "page_view", eventCount: "1" },
                { date: "20260828", streamId: "1001", eventName: "page_view", eventCount: "1" },
                { date: "20260829", streamId: "1001", eventName: "page_view", eventCount: "1" },
              ],
            }),
        },
      }),
    );
    await expect(
      oversizedConnector.fetchPage({ context: fixture.context, cursor: null, pageSize: 2 }),
    ).rejects.toMatchObject({ code: "SCHEMA_DRIFT", retryable: false });

    let transportCalls = 0;
    const sourceDriftConnector = createWith(
      fixture,
      dependenciesWith(fixture, {
        sourceSchema: {
          inspect: async () => ({
            name: "ga4-data-api-run-report",
            version: "v1beta:changed",
            fingerprint: "f".repeat(64),
          }),
        },
        transport: {
          runReport: async () => {
            transportCalls += 1;
            return ga4OfficialRunReportResponse({ rows: [] });
          },
        },
      }),
    );
    await expect(
      sourceDriftConnector.fetchPage({ context: fixture.context, cursor: null, pageSize: 2 }),
    ).rejects.toMatchObject({ code: "SCHEMA_DRIFT", retryable: false });
    expect(transportCalls).toBe(0);

    await fixture.activateScenario("unknown_enum");
    const enumConnector = fixture.createConnector();
    const page = await enumConnector.fetchPage({
      context: fixture.context,
      cursor: null,
      pageSize: 2,
    });
    const normalized = await enumConnector.normalizeStagingRecords({
      context: fixture.context,
      page,
    });
    expect(normalized.records).toEqual([]);
    expect(normalized.rejected).toEqual([
      { code: "UNKNOWN_ENUM", message: "GA4 returned an unsupported metric type." },
    ]);
  });

  it("makes sampling, thresholding, data loss, schema restriction, and row caps visible", async () => {
    const fixture = new Ga4ConformanceFixture();
    const connector = createWith(
      fixture,
      dependenciesWith(fixture, {
        transport: {
          runReport: async () =>
            ga4OfficialRunReportResponse({
              rows: [
                { date: "20260829", streamId: "1001", eventName: "page_view", eventCount: "1" },
              ],
              rowCount: 20,
              sampled: true,
              thresholded: true,
              dataLossFromOtherRow: true,
              schemaRestricted: true,
            }),
        },
      }),
    );
    const page = await connector.fetchPage({ context: fixture.context, cursor: null, pageSize: 2 });
    const normalized = await connector.normalizeStagingRecords({ context: fixture.context, page });
    const codes = normalized.records[0].qualitySignals.map((signal) => signal.code);

    expect(page.watermark?.status).toBe("PARTIAL");
    expect(codes).toEqual(
      expect.arrayContaining([
        "GA4_SAMPLED_REPORT",
        "GA4_THRESHOLDING_APPLIED",
        "GA4_HIGH_CARDINALITY_DATA_LOSS",
        "GA4_SCHEMA_RESTRICTION_APPLIED",
        "GA4_CONNECTOR_ROW_LIMIT_TRUNCATION",
      ]),
    );
    expect(normalized.records[0].m0Row?.metadata_json).toContain(
      '"samplingMetadatas":[{"samplesReadCount":"50","samplingSpaceSize":"100"}]',
    );
  });

  it("reports provider quota and typed quota/rate failures without retrying", async () => {
    const fixture = new Ga4ConformanceFixture();
    const available = createWith(
      fixture,
      dependenciesWith(fixture, {
        transport: {
          runReport: async () =>
            ga4OfficialRunReportResponse({
              rows: [
                { date: "20260829", streamId: "1001", eventName: "page_view", eventCount: "1" },
              ],
              quotaRemaining: 7,
            }),
        },
      }),
    );
    await available.fetchPage({ context: fixture.context, cursor: null, pageSize: 2 });
    await expect(available.reportRateLimitState(fixture.context)).resolves.toMatchObject({
      status: "AVAILABLE",
      remaining: 7,
    });

    for (const kind of ["QUOTA_EXHAUSTED", "RATE_LIMITED"] as const) {
      let attempts = 0;
      const blocked = createWith(
        fixture,
        dependenciesWith(fixture, {
          transport: {
            runReport: async () => {
              attempts += 1;
              throw new Ga4TransportError({ kind, retryAfterSeconds: 30 });
            },
          },
        }),
      );
      await expect(
        blocked.fetchPage({ context: fixture.context, cursor: null, pageSize: 2 }),
      ).rejects.toMatchObject({ code: kind, retryable: true, retryAfterSeconds: 30 });
      expect(attempts).toBe(1);
      await expect(blocked.reportRateLimitState(fixture.context)).resolves.toMatchObject({
        status: "LIMITED",
        remaining: 0,
        retryAfterSeconds: 30,
      });
    }
  });

  it("refuses partial-page checkpoints and redacts unsafe provider values", async () => {
    const fixture = new Ga4ConformanceFixture();
    await fixture.activateScenario("partial_page");
    const partialConnector = fixture.createConnector();
    const partial = await partialConnector.fetchPage({
      context: fixture.context,
      cursor: null,
      pageSize: 2,
    });
    expect(partial.partial).toBe(true);
    await expect(partialConnector.checkpoint(fixture.context, partial)).rejects.toBeInstanceOf(
      ConnectorCheckpointRefusedError,
    );

    await fixture.activateScenario("secret_redaction");
    const secretConnector = fixture.createConnector();
    const page = await secretConnector.fetchPage({
      context: fixture.context,
      cursor: null,
      pageSize: 2,
    });
    const normalized = await secretConnector.normalizeStagingRecords({
      context: fixture.context,
      page,
    });
    expect(normalized.records).toEqual([]);
    expect(normalized.rejected).toEqual([
      {
        code: "INVALID_PROVIDER_ROW",
        message: "GA4 row contains an invalid or unsafe report value.",
      },
    ]);
    expect(JSON.stringify(normalized)).not.toContain(GA4_FIXTURE_SECRET);
  });

  it("pins the provider schema fingerprint instead of trusting response labels", () => {
    expect(ga4ExpectedSourceSchema()).toMatchObject({
      name: "ga4-data-api-run-report",
      version: "v1beta:date-streamId-eventName:eventCount",
    });
    expect(ga4ExpectedSourceSchema().fingerprint).toMatch(/^[a-f0-9]{64}$/);
  });
});
