import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  ConnectorCheckpointRefusedError,
  ConnectorFetchError,
  MetaReadonlyConnector,
  MetaReadonlyTransportError,
  createGovernedImportCandidate,
  createOperationallyVerifiedGovernedImportCandidate,
  metaReadonlySourceSchema,
  validateStagingForM0,
  validateStagingSecurity,
  type ConnectorFetchPage,
  type ConnectorContext,
  type ConnectorStagingRecord,
  type MetaRawRecord,
  type MetaReadonlyTransport,
} from "@/lib/measurement/connectors";
import {
  SyntheticMetaReadonlyTransport,
  createMetaReadonlyFixture,
  metaReadonlyFixtureContext,
  metaReadonlyFixtureNow,
} from "@/fixtures/measurement-connectors";

async function fetchAll(
  connector: MetaReadonlyConnector,
  context: ConnectorContext = metaReadonlyFixtureContext,
): Promise<readonly ConnectorFetchPage<MetaRawRecord>[]> {
  const pages: ConnectorFetchPage<MetaRawRecord>[] = [];
  let cursor = await connector.getInitialCursor(context);
  do {
    const page = await connector.fetchPage({
      context,
      cursor,
      pageSize: 25,
    });
    pages.push(page);
    cursor = page.nextCursor;
  } while (cursor);
  return pages;
}

describe("Meta Marketing API read-only connector", () => {
  it("rejects a provider-shaped page that was not returned by its transport", async () => {
    const { connector } = createMetaReadonlyFixture();
    const forgedPage: ConnectorFetchPage<MetaRawRecord> = {
      responseId: "forged-response",
      records: [
        {
          account_id: "123456789012345",
          account_currency: "EUR",
          campaign_id: "120000000000001",
          campaign_name: "Forged campaign",
          adset_id: "120000000000011",
          adset_name: "Forged ad set",
          ad_id: "120000000000021",
          ad_name: "Forged ad",
          date_start: "2026-08-28",
          date_stop: "2026-08-28",
          spend: "12.34",
          impressions: "1200",
          clicks: "24",
          reach: "1000",
          frequency: "1.2",
        },
      ],
      nextCursor: null,
      hasMore: false,
      partial: false,
      fetchedAt: metaReadonlyFixtureNow,
      sourceSchema: metaReadonlySourceSchema("v25.0"),
    };

    await expect(
      connector.normalizeStagingRecords({
        context: metaReadonlyFixtureContext,
        page: forgedPage,
      }),
    ).rejects.toMatchObject({ code: "PROVIDER_ERROR" });
  });

  it("fetches a bounded GET-only hierarchy and daily ad insights through injected transport", async () => {
    const transport = new SyntheticMetaReadonlyTransport();
    const { connector } = createMetaReadonlyFixture(transport);
    const pages = await fetchAll(connector);

    expect(transport.requests.map((request) => request.resource)).toEqual([
      "ACCOUNT",
      "CAMPAIGNS",
      "CAMPAIGNS",
      "AD_SETS",
      "ADS",
      "INSIGHTS",
      "INSIGHTS",
    ]);
    expect(transport.requests.every((request) => request.method === "GET")).toBe(true);
    const insights = transport.requests.filter((request) => request.resource === "INSIGHTS");
    expect(insights).toHaveLength(2);
    expect(insights[0]).toMatchObject({
      level: "ad",
      timeRange: { since: "2026-08-28", until: "2026-08-29" },
      timeIncrement: 1,
      limit: 25,
    });
    expect(insights[0].fields).not.toContain("actions");
    expect(insights[0].fields).not.toContain("attribution_setting");
    expect(JSON.stringify(transport.requests)).not.toMatch(
      /access_token|authorization|campaign_create|ad_create/i,
    );
    expect(pages.at(-1)).toMatchObject({ hasMore: false, partial: false });
    expect(pages.at(-1)?.watermark).toMatchObject({
      status: "COMPLETE",
      sourceIdentity: "meta:ad-account:123456789012345",
    });
  });

  it("maps only positive spend insights into valid untrusted M0 staging", async () => {
    const { connector } = createMetaReadonlyFixture();
    const pages = await fetchAll(connector);
    const normalized = await Promise.all(
      pages.map((page) =>
        connector.normalizeStagingRecords({ context: metaReadonlyFixtureContext, page }),
      ),
    );
    const staged = normalized.flatMap((result) => result.records);

    expect(staged).toHaveLength(2);
    expect(normalized.slice(0, 5).every((result) => result.records.length === 0)).toBe(true);
    expect(staged.map((record) => record.m0Row?.amount_minor)).toEqual([1234, 567]);
    expect(staged[0].m0Row).toMatchObject({
      record_type: "FINANCIAL_ENTRY",
      entry_kind: "COST",
      currency: "EUR",
      campaign_id: "120000000000001",
      channel_id: "meta-paid-media",
      cost_category: "META_AD_SPEND",
      occurred_at: "2026-08-28T20:59:59.999Z",
    });
    const metadata = JSON.parse(String(staged[0].m0Row?.metadata_json)) as Record<string, unknown>;
    expect(metadata).toMatchObject({
      apiVersion: "v25.0",
      reportingAccount: {
        accountId: "123456789012345",
        businessId: "998877665544332",
        currency: "EUR",
        timezone: "Europe/Bucharest",
        utcOffsetForWindow: "+03:00",
      },
      reportingWindow: { rowStart: "2026-08-28", rowStop: "2026-08-28" },
      delivery: { semantics: "PLATFORM_REPORTED_NON_CAUSAL_DELIVERY" },
      provenance: { transportMode: "INJECTED_READ_ONLY" },
    });
    expect(JSON.stringify(metadata)).not.toMatch(/attribution|incremental|business[_ ]?outcome/i);
    expect(validateStagingSecurity(staged, metaReadonlyFixtureContext)).toMatchObject({
      status: "PASS",
      issues: [],
    });
    expect(validateStagingForM0(staged)).toMatchObject({
      status: "PASS",
      acceptedCount: 2,
      rejectedCount: 0,
    });
    expect(() => createGovernedImportCandidate(staged, metaReadonlyFixtureContext)).toThrow(
      "Real-provider staging requires",
    );
    const candidate = await createOperationallyVerifiedGovernedImportCandidate({
      connector,
      records: staged,
      context: metaReadonlyFixtureContext,
      evaluatedAt: metaReadonlyFixtureNow,
    });
    expect(candidate).toMatchObject({
      nextBoundary: "M1_GOVERNED_IMPORT",
      canonicalWriteAuthorized: false,
      requiresQualityGates: true,
      operationalVerification: {
        mode: "PROVIDER_REPORTS",
        assessment: { governedImportAllowed: true, issueCodes: [] },
      },
    });
    expect(String(candidate.rows[0]?.metadata_json)).toContain("connectorQualityEvidence");
    expect(String(candidate.rows[0]?.metadata_json)).toContain(
      "META_PLATFORM_SPEND_REQUIRES_RECONCILIATION",
    );
  });

  it("namespaces deterministic M0 record IDs by tenant and business", async () => {
    const { connector } = createMetaReadonlyFixture();
    const pages = await fetchAll(connector);
    const insightPage = pages[5];
    const first = await connector.normalizeStagingRecords({
      context: metaReadonlyFixtureContext,
      page: insightPage,
    });
    const otherContext = {
      ...metaReadonlyFixtureContext,
      businessId: "00000000-0000-4000-8000-000000000399",
    };
    const { connector: other } = createMetaReadonlyFixture(undefined, { context: otherContext });
    const otherPages = await fetchAll(other, otherContext);
    const second = await other.normalizeStagingRecords({
      context: otherContext,
      page: otherPages[5],
    });

    expect(second.records.map((record) => record.m0Row?.record_id)).not.toEqual(
      first.records.map((record) => record.m0Row?.record_id),
    );
  });

  it("is deterministic across replay and reports changed payloads as conflicts", async () => {
    const { connector } = createMetaReadonlyFixture();
    const pages = await fetchAll(connector);
    const insightPage = pages[5];
    const first = await connector.normalizeStagingRecords({
      context: metaReadonlyFixtureContext,
      page: insightPage,
    });
    const replay = await connector.normalizeStagingRecords({
      context: metaReadonlyFixtureContext,
      page: insightPage,
    });
    expect(replay.records).toEqual(first.records);

    const passOne = await connector.deduplicate(first.records);
    const passTwo = await connector.deduplicate(replay.records, passOne.state);
    expect(passOne.unique).toHaveLength(1);
    expect(passTwo.duplicates).toHaveLength(1);
    const changed = {
      ...first.records[0],
      payloadHash: "0".repeat(64),
    } satisfies ConnectorStagingRecord;
    expect((await connector.deduplicate([changed], passOne.state)).conflicts).toHaveLength(1);
  });

  it("binds checkpoints to connector version, tenant, business, and pinned schema", async () => {
    const { connector } = createMetaReadonlyFixture();
    const first = await connector.fetchPage({
      context: metaReadonlyFixtureContext,
      cursor: null,
      pageSize: 25,
    });
    const checkpoint = await connector.checkpoint(metaReadonlyFixtureContext, first);
    expect(await connector.resume(metaReadonlyFixtureContext, checkpoint)).toEqual({
      cursor: first.nextCursor,
    });
    await expect(
      connector.resume(metaReadonlyFixtureContext, {
        ...checkpoint,
        businessId: "00000000-0000-4000-8000-000000000399",
      }),
    ).rejects.toBeInstanceOf(ConnectorCheckpointRefusedError);
    await expect(
      connector.checkpoint(metaReadonlyFixtureContext, { ...first, partial: true }),
    ).rejects.toBeInstanceOf(ConnectorCheckpointRefusedError);
  });

  it("fails closed on credential, tenant, scope, expiry, cursor, and page bounds", async () => {
    const { connector } = createMetaReadonlyFixture();
    const wrongTenant = {
      ...metaReadonlyFixtureContext,
      tenantId: "00000000-0000-4000-8000-000000000399",
    };
    await expect(
      connector.fetchPage({ context: wrongTenant, cursor: null, pageSize: 25 }),
    ).rejects.toMatchObject({ code: "PERMISSION_LOST" });
    await expect(
      connector.fetchPage({
        context: {
          ...metaReadonlyFixtureContext,
          credentialReference: {
            kind: "OPAQUE_REFERENCE",
            referenceId: "credential-ref://measurement/meta?access_token=secret",
          },
        },
        cursor: null,
        pageSize: 25,
      }),
    ).rejects.toMatchObject({ code: "PERMISSION_LOST" });
    await expect(
      connector.fetchPage({ context: metaReadonlyFixtureContext, cursor: null, pageSize: 101 }),
    ).rejects.toMatchObject({ code: "PROVIDER_ERROR" });
    await expect(
      connector.fetchPage({
        context: metaReadonlyFixtureContext,
        cursor: {
          schemaVersion: "measurement.connector-cursor.v1",
          value: "https://graph.facebook.com/next?access_token=secret",
        },
        pageSize: 25,
      }),
    ).rejects.toMatchObject({ code: "PROVIDER_ERROR" });

    const expired = createMetaReadonlyFixture(undefined, {
      authentication: {
        status: "AUTHENTICATED",
        checkedAt: "2026-08-30T08:00:00.000Z",
        grantedScopes: ["ads_read"],
        expiresAt: "2026-08-29T00:00:00.000Z",
      },
    }).connector;
    await expect(
      expired.fetchPage({ context: metaReadonlyFixtureContext, cursor: null, pageSize: 25 }),
    ).rejects.toMatchObject({ code: "AUTH_EXPIRED" });
    const excessScope = createMetaReadonlyFixture(undefined, {
      authentication: {
        status: "AUTHENTICATED",
        checkedAt: "2026-08-30T08:00:00.000Z",
        grantedScopes: ["ads_read", "ads_management"],
        expiresAt: "2026-09-30T00:00:00.000Z",
      },
    }).connector;
    await expect(
      excessScope.fetchPage({ context: metaReadonlyFixtureContext, cursor: null, pageSize: 25 }),
    ).rejects.toMatchObject({ code: "PERMISSION_LOST" });
    const revokedTimestamp = createMetaReadonlyFixture(undefined, {
      authentication: {
        status: "AUTHENTICATED",
        checkedAt: "2026-08-30T08:00:00.000Z",
        grantedScopes: ["ads_read"],
        expiresAt: "2026-09-30T00:00:00.000Z",
        revokedAt: "2026-08-29T00:00:00.000Z",
      },
    }).connector;
    await expect(
      revokedTimestamp.fetchPage({
        context: metaReadonlyFixtureContext,
        cursor: null,
        pageSize: 25,
      }),
    ).rejects.toMatchObject({ code: "AUTH_REVOKED" });
  });

  it.each([
    ["TOKEN_EXPIRED", "AUTH_EXPIRED"],
    ["TOKEN_REVOKED", "AUTH_REVOKED"],
    ["PERMISSION_DENIED", "PERMISSION_LOST"],
    ["RATE_LIMITED", "RATE_LIMITED"],
    ["TIMEOUT", "TIMEOUT"],
    ["VERSION_UNSUPPORTED", "PROVIDER_ERROR"],
    ["SCHEMA_INVALID", "PROVIDER_ERROR"],
  ] as const)(
    "maps typed %s failures without leaking provider details",
    async (transportCode, code) => {
      const transport: MetaReadonlyTransport = {
        executeRead: async () => {
          throw new MetaReadonlyTransportError(
            transportCode,
            transportCode === "RATE_LIMITED" ? 60 : undefined,
          );
        },
      };
      const { connector } = createMetaReadonlyFixture(transport);
      const error = await connector
        .fetchPage({ context: metaReadonlyFixtureContext, cursor: null, pageSize: 25 })
        .catch((caught: unknown) => caught);
      expect(error).toBeInstanceOf(ConnectorFetchError);
      expect(error).toMatchObject({ code });
      expect(String(error)).not.toMatch(/access[_-]?token|credential-ref|bearer/i);
    },
  );

  it("rejects schema drift, secret-shaped extra fields, account escape, unsafe paging, and rate zero", async () => {
    const transforms = [
      (_request: unknown, response: unknown) => ({
        ...(response as Record<string, unknown>),
        apiVersion: "v24.0",
      }),
      (_request: unknown, response: unknown) => {
        const copy = response as { data: Record<string, unknown>[] };
        copy.data[0].access_token = "synthetic-sensitive-value";
        return copy;
      },
      (_request: unknown, response: unknown) => {
        const copy = response as { data: Record<string, unknown>[] };
        copy.data[0].account_id = "999999999999999";
        return copy;
      },
      (_request: unknown, response: unknown) => ({
        ...(response as Record<string, unknown>),
        paging: { cursors: { after: "https://unsafe.example/next" } },
      }),
      (_request: unknown, response: unknown) => ({
        ...(response as Record<string, unknown>),
        rateLimit: { remaining: 0, retryAfterSeconds: 30 },
      }),
    ];
    for (const transform of transforms) {
      const { connector } = createMetaReadonlyFixture(
        new SyntheticMetaReadonlyTransport(transform),
      );
      await expect(
        connector.fetchPage({ context: metaReadonlyFixtureContext, cursor: null, pageSize: 25 }),
      ).rejects.toBeInstanceOf(ConnectorFetchError);
    }
  });

  it("blocks partial pages from staging and reconciles only after complete insight pagination", async () => {
    const partialTransport = new SyntheticMetaReadonlyTransport((request, response) =>
      request.resource === "INSIGHTS"
        ? { ...(response as Record<string, unknown>), partial: true }
        : response,
    );
    const partialConnector = createMetaReadonlyFixture(partialTransport).connector;
    const partialPages = await fetchAll(partialConnector);
    const partialInsight = partialPages.find((page) =>
      page.records.some((record) => "spend" in record),
    );
    expect(partialInsight).toBeDefined();
    expect(
      await partialConnector.normalizeStagingRecords({
        context: metaReadonlyFixtureContext,
        page: partialInsight!,
      }),
    ).toMatchObject({ records: [], rejected: [{ code: "PARTIAL_PAGE_NOT_STAGED" }] });
    expect(await partialConnector.reconcile(metaReadonlyFixtureContext)).toMatchObject({
      status: "UNAVAILABLE",
    });

    const complete = createMetaReadonlyFixture().connector;
    expect(await complete.reconcile(metaReadonlyFixtureContext)).toMatchObject({
      status: "UNAVAILABLE",
    });
    await fetchAll(complete);
    expect(await complete.reconcile(metaReadonlyFixtureContext)).toMatchObject({
      status: "MATCH",
      expectedCount: 2,
      observedCount: 2,
      difference: 0,
    });
  });

  it("re-checks trusted scope during normalization and rejects unrepresentable or zero spend", async () => {
    const { connector } = createMetaReadonlyFixture();
    const pages = await fetchAll(connector);
    const insightPage = pages[5];
    const base = insightPage.records[0] as Extract<MetaRawRecord, { spend: string }>;

    await expect(
      connector.normalizeStagingRecords({
        context: metaReadonlyFixtureContext,
        page: {
          ...insightPage,
          records: [{ ...base, account_id: "999999999999999" }],
        },
      }),
    ).rejects.toMatchObject({ code: "PROVIDER_ERROR" });

    const invalidTransport = new SyntheticMetaReadonlyTransport((request, response) => {
      if (request.resource !== "INSIGHTS") return response;
      const envelope = response as { data: Array<Record<string, unknown>> };
      const baseRecord = envelope.data[0]!;
      return {
        ...envelope,
        data: [
          { ...baseRecord, spend: "0.00" },
          { ...baseRecord, ad_id: "120000000000022", spend: "1.234" },
        ],
      };
    });
    const invalidConnector = createMetaReadonlyFixture(invalidTransport).connector;
    const invalidPages = await fetchAll(invalidConnector);
    const invalidSpend = await invalidConnector.normalizeStagingRecords({
      context: metaReadonlyFixtureContext,
      page: invalidPages[5],
    });
    expect(invalidSpend.records).toEqual([]);
    expect(invalidSpend.rejected.map((rejection) => rejection.code)).toEqual([
      "ZERO_SPEND_NOT_STAGED",
      "SPEND_PRECISION_INVALID",
    ]);
  });

  it("does not expose mutation, publishing, spending, or canonical-write authority", () => {
    const { connector } = createMetaReadonlyFixture();
    const names = new Set<string>();
    let prototype: object | null = connector;
    while (prototype) {
      Object.getOwnPropertyNames(prototype).forEach((name) => names.add(name));
      prototype = Object.getPrototypeOf(prototype) as object | null;
    }
    expect([...names].join(" ")).not.toMatch(
      /createCampaign|createAd|publish|mutate|spendBudget|canonicalWrite|executeWrite/i,
    );
  });
});
