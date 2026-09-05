import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  createStripeReadonlyBillingConnector,
  measurementConnectorContractVersion,
  validateStagingForM0,
  validateStagingSecurity,
  ConnectorCheckpointRefusedError,
  ConnectorFetchError,
  type ConnectorCursor,
  type ConnectorStagingRecord,
} from "@/lib/measurement/connectors";
import {
  stripeFixtureApiVersion,
  stripeFixtureContext,
  stripeFixtureNow,
  stripeFixtureSecret,
  StripeSyntheticTransport,
} from "@/fixtures/measurement-connectors";

function connector(transport = new StripeSyntheticTransport()) {
  return createStripeReadonlyBillingConnector({
    context: stripeFixtureContext,
    providerAccountId: "acct_1234567890",
    transport,
    expectedApiVersion: stripeFixtureApiVersion,
    now: () => stripeFixtureNow,
  });
}

async function drain(transport = new StripeSyntheticTransport()) {
  const candidate = connector(transport);
  const staging: ConnectorStagingRecord[] = [];
  let cursor: ConnectorCursor | null = null;
  for (let pageNumber = 0; pageNumber < 20; pageNumber += 1) {
    const page = await candidate.fetchPage({
      context: stripeFixtureContext,
      cursor,
      pageSize: 2,
    });
    const normalized = await candidate.normalizeStagingRecords({
      context: stripeFixtureContext,
      page,
    });
    expect(normalized.rejected).toEqual([]);
    staging.push(...normalized.records);
    if (!page.hasMore) return { candidate, staging, transport, page };
    cursor = page.nextCursor;
  }
  throw new Error("Fixture exceeded the pagination safety bound.");
}

describe("Stripe read-only billing connector candidate", () => {
  it("rechecks expiry, revocation, and exact read-only scope before transport", async () => {
    const cases = [
      {
        evidence: {
          status: "AUTHENTICATED" as const,
          checkedAt: stripeFixtureNow,
          grantedScopes: ["read_only"],
          missingScopes: [],
          expiresAt: "2026-08-29T00:00:00.000Z",
        },
        code: "AUTH_EXPIRED",
      },
      {
        evidence: {
          status: "AUTHENTICATED" as const,
          checkedAt: stripeFixtureNow,
          grantedScopes: ["read_only"],
          missingScopes: [],
          revokedAt: "2026-08-29T00:00:00.000Z",
        },
        code: "AUTH_REVOKED",
      },
      {
        evidence: {
          status: "AUTHENTICATED" as const,
          checkedAt: stripeFixtureNow,
          grantedScopes: ["read_only", "read_write"],
          missingScopes: [],
        },
        code: "PERMISSION_LOST",
      },
    ] as const;

    for (const testCase of cases) {
      const transport = new StripeSyntheticTransport();
      vi.spyOn(transport, "inspectAuthentication").mockResolvedValue(testCase.evidence);
      await expect(
        connector(transport).fetchPage({
          context: stripeFixtureContext,
          cursor: null,
          pageSize: 2,
        }),
      ).rejects.toMatchObject({ code: testCase.code, retryable: false });
      expect(transport.calls).toHaveLength(0);
    }
  });

  it("rejects runtime scope that differs from the configured connection", async () => {
    const transport = new StripeSyntheticTransport();
    const candidate = connector(transport);
    const mismatches = [
      { ...stripeFixtureContext, tenantId: "31000000-0000-4000-8000-000000000099" },
      { ...stripeFixtureContext, businessId: "31000000-0000-4000-8000-000000000099" },
      { ...stripeFixtureContext, connectionId: "stripe-fixture-connection-2" },
      {
        ...stripeFixtureContext,
        credentialReference: {
          kind: "OPAQUE_REFERENCE" as const,
          referenceId: "credential-ref://measurement/stripe-fixture-connection-2" as const,
        },
      },
    ];

    for (const context of mismatches) {
      await expect(
        candidate.fetchPage({ context, cursor: null, pageSize: 2 }),
      ).rejects.toMatchObject({ code: "PERMISSION_LOST", retryable: false });
    }
    expect(transport.calls).toHaveLength(0);

    const page = await candidate.fetchPage({
      context: stripeFixtureContext,
      cursor: null,
      pageSize: 2,
    });
    await expect(
      candidate.normalizeStagingRecords({ context: mismatches[0], page }),
    ).rejects.toMatchObject({ code: "PERMISSION_LOST", retryable: false });
  });

  it("walks six bounded list endpoints into M0-valid untrusted staging only", async () => {
    const result = await drain();
    expect(result.candidate.identity.contractVersion).toBe(measurementConnectorContractVersion);
    expect(
      result.transport.calls.map((call) => call.method).every((method) => method === "GET"),
    ).toBe(true);
    expect(new Set(result.transport.calls.map((call) => call.path))).toEqual(
      new Set([
        "/v1/charges",
        "/v1/payment_intents",
        "/v1/invoices",
        "/v1/refunds",
        "/v1/disputes",
        "/v1/subscriptions",
      ]),
    );
    expect(result.transport.calls.every((call) => call.query.limit === 2)).toBe(true);
    expect(result.page.watermark?.status).toBe("COMPLETE");
    expect(result.page.watermark?.occurredThrough).toBe("2026-05-03T02:45:00.000Z");
    expect(
      validateStagingSecurity(result.staging, stripeFixtureContext, [stripeFixtureSecret]),
    ).toEqual({
      status: "PASS",
      issues: [],
    });
    expect(validateStagingForM0(result.staging)).toMatchObject({
      status: "PASS",
      acceptedCount: 8,
      rejectedCount: 0,
    });

    const financial = result.staging.filter(
      (record) => record.m0Row?.record_type === "FINANCIAL_ENTRY",
    );
    expect(financial.map((record) => record.m0Row?.entry_kind)).toEqual([
      "REVENUE",
      "REFUND",
      "CHARGEBACK",
    ]);
    expect(financial.map((record) => record.operation)).toEqual(["UPSERT", "REFUND", "REVERSAL"]);
    expect(financial.every((record) => record.m0Row?.exchange_rate === undefined)).toBe(true);
    expect(
      financial.every((record) =>
        record.qualitySignals.some(
          (signal) => signal.code === "STRIPE_COST_TAX_FEE_COVERAGE_INCOMPLETE",
        ),
      ),
    ).toBe(true);
    expect(JSON.stringify(result.staging)).not.toContain(stripeFixtureSecret);
    expect(JSON.stringify(result.staging)).not.toContain("pi_001_secret");
    expect(JSON.stringify(result.staging)).not.toContain("provider-controlled-tenant");
    expect(
      result.staging.every((record) => record.tenantId === stripeFixtureContext.tenantId),
    ).toBe(true);
  });

  it("namespaces deterministic M0 record IDs by tenant and business", async () => {
    const firstConnector = connector();
    const page = await firstConnector.fetchPage({
      context: stripeFixtureContext,
      cursor: null,
      pageSize: 2,
    });
    const first = await firstConnector.normalizeStagingRecords({
      context: stripeFixtureContext,
      page,
    });
    const otherContext = { ...stripeFixtureContext, businessId: "other-business" };
    const otherConnector = createStripeReadonlyBillingConnector({
      context: otherContext,
      providerAccountId: "acct_1234567890",
      transport: new StripeSyntheticTransport(),
      expectedApiVersion: stripeFixtureApiVersion,
      now: () => stripeFixtureNow,
    });
    const otherPage = await otherConnector.fetchPage({
      context: otherContext,
      cursor: null,
      pageSize: 2,
    });
    const second = await otherConnector.normalizeStagingRecords({
      context: otherContext,
      page: otherPage,
    });

    expect(second.records.map((record) => record.m0Row?.record_id)).not.toEqual(
      first.records.map((record) => record.m0Row?.record_id),
    );
  });

  it("uses starting_after pagination and refuses a partial-page checkpoint", async () => {
    const transport = new StripeSyntheticTransport();
    const candidate = connector(transport);
    const first = await candidate.fetchPage({
      context: stripeFixtureContext,
      cursor: null,
      pageSize: 2,
    });
    expect(first.nextCursor?.value).toBe("stripe.v1:0:ch_002");
    const second = await candidate.fetchPage({
      context: stripeFixtureContext,
      cursor: first.nextCursor,
      pageSize: 2,
    });
    expect(transport.calls[1].query.starting_after).toBe("ch_002");
    expect(second.records.map((record) => record.id)).toEqual(["ch_003"]);

    transport.mode = "PARTIAL";
    const partial = await candidate.fetchPage({
      context: stripeFixtureContext,
      cursor: null,
      pageSize: 2,
    });
    expect(partial.partial).toBe(true);
    await expect(candidate.checkpoint(stripeFixtureContext, partial)).rejects.toBeInstanceOf(
      ConnectorCheckpointRefusedError,
    );
  });

  it("rejects stale cursor schemas, cursor cycles, and preserves typed transport failures", async () => {
    const transport = new StripeSyntheticTransport();
    const candidate = connector(transport);
    await expect(
      candidate.fetchPage({
        context: stripeFixtureContext,
        cursor: { schemaVersion: "wrong" as never, value: "stripe.v1:0:-" },
        pageSize: 2,
      }),
    ).rejects.toMatchObject({ code: "PROVIDER_ERROR", retryable: false });

    vi.spyOn(transport, "list").mockRejectedValueOnce(
      new ConnectorFetchError({
        code: "PERMISSION_LOST",
        message: "Synthetic typed permission loss.",
        retryable: false,
      }),
    );
    await expect(
      candidate.fetchPage({ context: stripeFixtureContext, cursor: null, pageSize: 2 }),
    ).rejects.toMatchObject({ code: "PERMISSION_LOST", retryable: false });

    const cyclingTransport = new StripeSyntheticTransport();
    const cycling = connector(cyclingTransport);
    const first = await cycling.fetchPage({
      context: stripeFixtureContext,
      cursor: null,
      pageSize: 2,
    });
    vi.spyOn(cyclingTransport, "list").mockImplementationOnce(async (request) => ({
      status: 200,
      receivedAt: stripeFixtureNow,
      headers: { stripeVersion: stripeFixtureApiVersion },
      body: {
        object: "list",
        data: [
          {
            id: request.query.starting_after,
            object: "charge",
            created: 1_777_776_000,
            status: "failed",
            amount: 2_500,
            currency: "eur",
          },
        ],
        has_more: true,
      },
    }));
    await expect(
      cycling.fetchPage({
        context: stripeFixtureContext,
        cursor: first.nextCursor,
        pageSize: 2,
      }),
    ).rejects.toMatchObject({ code: "PROVIDER_ERROR", retryable: false });
  });

  it("is deterministic under replay and rejects a copied or changed provider page", async () => {
    const candidate = connector();
    const page = await candidate.fetchPage({
      context: stripeFixtureContext,
      cursor: null,
      pageSize: 3,
    });
    const forward = await candidate.normalizeStagingRecords({
      context: stripeFixtureContext,
      page,
    });
    const replay = await candidate.normalizeStagingRecords({
      context: stripeFixtureContext,
      page,
    });
    expect(JSON.stringify(forward)).toBe(JSON.stringify(replay));
    await expect(
      candidate.normalizeStagingRecords({
        context: stripeFixtureContext,
        page: { ...page, records: [...page.records].reverse() },
      }),
    ).rejects.toMatchObject({ code: "PROVIDER_ERROR" });
    const deduplicated = await candidate.deduplicate([forward.records[0], forward.records[0]]);
    expect(deduplicated.unique).toHaveLength(1);
    expect(deduplicated.duplicates).toHaveLength(1);

    const changed = {
      ...forward.records[0],
      payloadHash: "0".repeat(64),
    } satisfies ConnectorStagingRecord;
    const conflict = await candidate.deduplicate([changed], deduplicated.state);
    expect(conflict.conflicts).toHaveLength(1);
  });

  it("keeps refund and lost-dispute lineage append-only and target-checked", async () => {
    const { candidate, staging } = await drain();
    const original = staging.find((record) => record.m0Row?.entry_kind === "REVENUE")!;
    const refund = staging.find((record) => record.operation === "REFUND")!;
    const reversal = staging.find((record) => record.operation === "REVERSAL")!;
    expect(refund.m0Row?.lineage_target_id).toBe(original.m0Row?.record_id);
    expect(reversal.m0Row?.lineage_target_id).toBe(original.m0Row?.record_id);
    const known = new Set([String(original.m0Row?.record_id)]);
    await expect(candidate.handleCorrectionOrReversal(refund, known)).resolves.toMatchObject({
      status: "ACCEPTED",
    });
    await expect(candidate.handleCorrectionOrReversal(reversal, new Set())).resolves.toMatchObject({
      status: "REJECTED",
    });
  });

  it("fails closed on permission loss, rate limiting, and API-version drift", async () => {
    const permissionTransport = new StripeSyntheticTransport();
    permissionTransport.mode = "PERMISSION_LOST";
    await expect(
      connector(permissionTransport).fetchPage({
        context: stripeFixtureContext,
        cursor: null,
        pageSize: 2,
      }),
    ).rejects.toMatchObject({ code: "PERMISSION_LOST", retryable: false });

    const rateTransport = new StripeSyntheticTransport();
    rateTransport.mode = "RATE_LIMITED";
    const rateCandidate = connector(rateTransport);
    await expect(
      rateCandidate.fetchPage({ context: stripeFixtureContext, cursor: null, pageSize: 2 }),
    ).rejects.toMatchObject({ code: "RATE_LIMITED", retryAfterSeconds: 60, retryable: true });
    await expect(rateCandidate.reportRateLimitState(stripeFixtureContext)).resolves.toMatchObject({
      status: "LIMITED",
      retryAfterSeconds: 60,
    });

    const driftTransport = new StripeSyntheticTransport();
    driftTransport.mode = "VERSION_DRIFT";
    const driftCandidate = connector(driftTransport);
    await expect(
      driftCandidate.fetchPage({ context: stripeFixtureContext, cursor: null, pageSize: 2 }),
    ).rejects.toMatchObject({ code: "PROVIDER_ERROR", retryable: false });
    await expect(driftCandidate.reportSchemaDrift(stripeFixtureContext)).resolves.toMatchObject({
      status: "DRIFTED",
      expected: { version: stripeFixtureApiVersion },
      observed: { version: "2025-05-28.basil" },
    });
  });

  it("reports schema evidence as unknown until a response is actually checked", async () => {
    await expect(connector().reportSchemaDrift(stripeFixtureContext)).resolves.toMatchObject({
      status: "UNKNOWN",
    });
  });

  it("isolates an unknown Stripe status instead of guessing its meaning", async () => {
    const transport = new StripeSyntheticTransport({
      charges: [
        {
          id: "ch_unknown",
          object: "charge",
          created: 1_777_776_100,
          status: "future_status",
          amount: 100,
          currency: "usd",
        },
      ],
    });
    const candidate = connector(transport);
    const page = await candidate.fetchPage({
      context: stripeFixtureContext,
      cursor: null,
      pageSize: 2,
    });
    await expect(
      candidate.normalizeStagingRecords({ context: stripeFixtureContext, page }),
    ).resolves.toMatchObject({
      records: [],
      rejected: [{ sourceRecordId: "charges:ch_unknown", code: "UNKNOWN_ENUM" }],
    });
  });

  it("never retains raw transport errors or invalid credential material", async () => {
    const transport = new StripeSyntheticTransport();
    const invalidContext = {
      ...stripeFixtureContext,
      credentialReference: {
        kind: "OPAQUE_REFERENCE" as const,
        referenceId: "credential-ref://measurement/secret-value-1" as const,
      },
    };
    let caught: unknown;
    try {
      await connector(transport).fetchPage({ context: invalidContext, cursor: null, pageSize: 2 });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ConnectorFetchError);
    expect(JSON.stringify(caught)).not.toContain("secret-value-1");
    expect(transport.calls).toHaveLength(0);
  });
});
