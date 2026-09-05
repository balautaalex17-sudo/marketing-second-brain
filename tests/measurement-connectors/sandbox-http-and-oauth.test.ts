import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type { OpaqueCredentialReference } from "@/lib/measurement/connectors/contracts";
import type {
  OAuthCredentialWriter,
  OneTimeOAuthStateStore,
  ProviderSecretResolver,
  ReadOnlyOAuthCodeExchanger,
  ReadOnlyProvider,
} from "@/lib/measurement/connectors";
import {
  createReadOnlyOAuthCallbackBoundary,
  readOnlyProviderRequiredScopes,
  resolveAuthorizedProviderCredential,
} from "@/lib/measurement/connectors";
import { createGa4SandboxHttpDependencies } from "@/lib/measurement/connectors/providers/ga4";
import {
  MetaReadonlyTransportError,
  createMetaSandboxHttpTransport,
} from "@/lib/measurement/connectors/providers/meta";
import { createStripeSandboxHttpTransport } from "@/lib/measurement/connectors/providers/stripe";
import { createMetaReadonlyFixture } from "@/fixtures/measurement-connectors";

const credentialReference: OpaqueCredentialReference = {
  kind: "OPAQUE_REFERENCE",
  referenceId: "credential-ref://measurement/sandbox-connection",
};
const connectorContext = {
  tenantId: "tenant-internal",
  businessId: "business-internal",
  connectionId: "connection-internal",
  credentialReference,
} as const;
const now = () => new Date("2026-09-02T20:00:00.000Z");

function providerAccountId(provider: ReadOnlyProvider): string {
  if (provider === "GA4") return "properties/123";
  if (provider === "STRIPE") return "acct_1234567890";
  return "99887766";
}

function resolver(options: { readonly requestProof?: string } = {}): ProviderSecretResolver {
  return {
    async resolve({ provider, tenantId, businessId, connectionId }) {
      return {
        provider,
        status: "ACTIVE",
        accessToken: `sandbox_access_token_${provider}`,
        grantedScopes: readOnlyProviderRequiredScopes[provider],
        expiresAt: "2026-09-02T21:00:00.000Z",
        providerAccountId: providerAccountId(provider),
        ...(provider === "META" ? { authorizedResourceAccountIds: ["11223344"] } : {}),
        tenantId,
        businessId,
        connectionId,
        revision: 1,
        ...(options.requestProof ? { requestProof: options.requestProof } : {}),
      };
    },
  };
}

describe("sandbox OAuth callback boundary", () => {
  it("consumes one state, enforces exact read-only scope, and returns no secret material", async () => {
    const states: OneTimeOAuthStateStore = {
      consume: vi.fn(async () => ({
        provider: "STRIPE" as const,
        tenantId: "tenant-internal",
        businessId: "business-internal",
        connectionId: "connection-internal",
        expectedProviderAccountId: "acct_1234567890",
        redirectUri: "https://app.example.test/oauth/stripe/callback",
        expiresAt: "2026-09-02T20:05:00.000Z",
        stripeIntegrationType: "EXTENSION" as const,
      })),
    };
    const exchanger: ReadOnlyOAuthCodeExchanger = {
      exchange: vi.fn(async () => ({
        provider: "STRIPE" as const,
        environment: "SANDBOX" as const,
        accessToken: "sandbox_stripe_access_secret",
        refreshToken: "sandbox_stripe_refresh_secret",
        grantedScopes: ["read_only"],
        providerAccountId: "acct_1234567890",
      })),
    };
    const credentials: OAuthCredentialWriter = {
      store: vi.fn(async () => credentialReference),
    };
    const callback = createReadOnlyOAuthCallbackBoundary({ states, exchanger, credentials, now });

    const receipt = await callback.complete({
      provider: "STRIPE",
      state: "state_12345678901234567890123456789012",
      authorizationCode: "authorization-code-once",
    });

    expect(receipt).toMatchObject({
      status: "SANDBOX_CREDENTIAL_STORED",
      provider: "STRIPE",
      credentialReference,
      grantedScopes: ["read_only"],
      providerWritesAuthorized: false,
      secretMaterialReturned: false,
    });
    expect(receipt.providerAccountBindingHash).toMatch(/^[a-f0-9]{64}$/u);
    expect(JSON.stringify(receipt)).not.toContain("sandbox_stripe_access_secret");
    expect(credentials.store).toHaveBeenCalledWith(
      expect.objectContaining({ environment: "SANDBOX", providerAccountId: "acct_1234567890" }),
    );
  });

  it("rejects Stripe platform OAuth before exchanging a code", async () => {
    const exchange = vi.fn<ReadOnlyOAuthCodeExchanger["exchange"]>();
    const callback = createReadOnlyOAuthCallbackBoundary({
      states: {
        consume: async () => ({
          provider: "STRIPE",
          tenantId: "tenant-internal",
          businessId: "business-internal",
          connectionId: "connection-internal",
          expectedProviderAccountId: "acct_1234567890",
          redirectUri: "https://app.example.test/oauth/stripe/callback",
          expiresAt: "2026-09-02T20:05:00.000Z",
          stripeIntegrationType: "PLATFORM",
        }),
      },
      exchanger: { exchange },
      credentials: { store: vi.fn() },
      now,
    });
    await expect(
      callback.complete({
        provider: "STRIPE",
        state: "state_12345678901234567890123456789012",
        authorizationCode: "authorization-code-once",
      }),
    ).rejects.toThrow(/Extension/u);
    expect(exchange).not.toHaveBeenCalled();
  });

  it("rejects a different provider account and an already-expired credential", async () => {
    for (const exchangeResult of [
      {
        provider: "STRIPE" as const,
        environment: "SANDBOX" as const,
        accessToken: "sandbox_stripe_access_secret",
        grantedScopes: ["read_only"],
        providerAccountId: "acct_9999999999",
      },
      {
        provider: "STRIPE" as const,
        environment: "SANDBOX" as const,
        accessToken: "sandbox_stripe_access_secret",
        expiresAt: "2026-09-02T19:59:00.000Z",
        grantedScopes: ["read_only"],
        providerAccountId: "acct_1234567890",
      },
    ]) {
      const store = vi.fn<OAuthCredentialWriter["store"]>();
      const callback = createReadOnlyOAuthCallbackBoundary({
        states: {
          consume: async () => ({
            provider: "STRIPE",
            tenantId: "tenant-internal",
            businessId: "business-internal",
            connectionId: "connection-internal",
            expectedProviderAccountId: "acct_1234567890",
            redirectUri: "https://app.example.test/oauth/stripe/callback",
            expiresAt: "2026-09-02T20:05:00.000Z",
            stripeIntegrationType: "EXTENSION",
          }),
        },
        exchanger: { exchange: async () => exchangeResult },
        credentials: { store },
        now,
      });

      await expect(
        callback.complete({
          provider: "STRIPE",
          state: "state_12345678901234567890123456789012",
          authorizationCode: "authorization-code-once",
        }),
      ).rejects.toThrow(/account|credential material/u);
      expect(store).not.toHaveBeenCalled();
    }
  });
});

describe("resolved live credential boundary", () => {
  it("fails closed on provider account, scope, and expiry mismatches", async () => {
    await expect(
      resolveAuthorizedProviderCredential({
        provider: "GA4",
        credentialReference,
        context: connectorContext,
        providerAccountId: "properties/123",
        resolver: {
          resolve: async () => ({
            provider: "GA4",
            status: "ACTIVE",
            accessToken: "sandbox_access_token",
            grantedScopes: ["https://www.googleapis.com/auth/analytics"],
            expiresAt: "2026-09-02T19:00:00.000Z",
            providerAccountId: "properties/not-a-number",
            tenantId: connectorContext.tenantId,
            businessId: connectorContext.businessId,
            connectionId: connectorContext.connectionId,
            revision: 1,
          }),
        },
        now,
      }),
    ).rejects.toThrow(/identity boundary/u);
  });

  it("requires credential expiry evidence", async () => {
    await expect(
      resolveAuthorizedProviderCredential({
        provider: "GA4",
        credentialReference,
        context: connectorContext,
        providerAccountId: "properties/123",
        resolver: {
          resolve: async () =>
            ({
              provider: "GA4",
              status: "ACTIVE",
              accessToken: "sandbox_access_token",
              grantedScopes: ["https://www.googleapis.com/auth/analytics.readonly"],
              providerAccountId: "properties/123",
              tenantId: connectorContext.tenantId,
              businessId: connectorContext.businessId,
              connectionId: connectorContext.connectionId,
              revision: 1,
            }) as never,
        },
        now,
      }),
    ).rejects.toThrow(/identity boundary/u);
  });

  it("binds secret resolution to tenant, business, connection, and provider account", async () => {
    const resolve = vi.fn<ProviderSecretResolver["resolve"]>(async () => ({
      provider: "GA4",
      status: "ACTIVE",
      accessToken: "sandbox_access_token",
      grantedScopes: ["https://www.googleapis.com/auth/analytics.readonly"],
      expiresAt: "2026-09-02T21:00:00.000Z",
      providerAccountId: "properties/123",
      tenantId: "different-tenant",
      businessId: connectorContext.businessId,
      connectionId: connectorContext.connectionId,
      revision: 1,
    }));

    await expect(
      resolveAuthorizedProviderCredential({
        provider: "GA4",
        credentialReference,
        context: connectorContext,
        providerAccountId: "properties/123",
        resolver: { resolve },
        now,
      }),
    ).rejects.toThrow(/identity boundary/u);
    expect(resolve).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: connectorContext.tenantId,
        businessId: connectorContext.businessId,
        connectionId: connectorContext.connectionId,
        providerAccountId: "properties/123",
      }),
    );
  });
});

describe("sandbox-ready provider HTTP transports", () => {
  it("executes a GA4 read with a bound property and maps Retry-After", async () => {
    const fetchOk = vi.fn<typeof fetch>(
      async () => new Response(JSON.stringify({ rowCount: 0, rows: [] }), { status: 200 }),
    );
    const dependencies = createGa4SandboxHttpDependencies({
      credentials: resolver(),
      fetch: fetchOk as typeof fetch,
      now,
    });
    const response = await dependencies.transport.runReport({
      context: connectorContext,
      property: "properties/123",
      credentialReference,
      request: {
        dateRanges: [{ startDate: "2026-09-01", endDate: "2026-09-02" }],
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
        limit: "100",
      },
    });
    expect(response).toEqual({ rowCount: 0, rows: [] });
    expect(String(fetchOk.mock.calls[0]?.[0])).toBe(
      "https://analyticsdata.googleapis.com/v1beta/properties/123:runReport",
    );
    expect((fetchOk.mock.calls[0]?.[1] as RequestInit).headers).toMatchObject({
      authorization: "Bearer sandbox_access_token_GA4",
    });

    const limited = createGa4SandboxHttpDependencies({
      credentials: resolver(),
      fetch: vi.fn<typeof fetch>(
        async () => new Response("{}", { status: 429, headers: { "retry-after": "30" } }),
      ),
      now,
    });
    await expect(
      limited.transport.runReport({
        context: connectorContext,
        property: "properties/123",
        credentialReference,
        request: {
          dateRanges: [{ startDate: "2026-09-01", endDate: "2026-09-02" }],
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
          limit: "100",
        },
      }),
    ).rejects.toMatchObject({ kind: "RATE_LIMITED", retryAfterSeconds: 30 });
  });

  it("executes Stripe list reads with pinned version, account binding, and cursor", async () => {
    const fetchImpl = vi.fn<typeof fetch>(
      async () =>
        new Response(JSON.stringify({ object: "list", data: [], has_more: false }), {
          status: 200,
          headers: { "request-id": "req_safe", "stripe-version": "2026-08-27.basil" },
        }),
    );
    const transport = createStripeSandboxHttpTransport({
      credentials: resolver(),
      fetch: fetchImpl as typeof fetch,
      now,
    });
    const response = await transport.list({
      context: connectorContext,
      method: "GET",
      path: "/v1/charges",
      query: { limit: 25, starting_after: "ch_cursor" },
      apiVersion: "2026-08-27.basil",
      providerAccountId: "acct_1234567890",
      credentialReference,
    });
    const url = new URL(String(fetchImpl.mock.calls[0]?.[0]));
    expect(url.searchParams.get("starting_after")).toBe("ch_cursor");
    expect((fetchImpl.mock.calls[0]?.[1] as RequestInit).headers).toMatchObject({
      authorization: "Bearer sandbox_access_token_STRIPE",
      "stripe-account": "acct_1234567890",
      "stripe-version": "2026-08-27.basil",
    });
    expect(response).toMatchObject({ status: 200, headers: { requestId: "req_safe" } });

    await expect(
      transport.list({
        context: connectorContext,
        method: "GET",
        path: "/v1/charges",
        query: { limit: 25 },
        apiVersion: "2026-08-27.basil",
        providerAccountId: "acct_9999999999",
        credentialReference,
      }),
    ).rejects.toMatchObject({ code: "PERMISSION_LOST", retryable: false });
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it("executes Meta reads with business binding and server-side request proof", async () => {
    const fetchImpl = vi.fn<typeof fetch>(
      async () =>
        new Response(JSON.stringify({ data: [], paging: { cursors: {} } }), {
          status: 200,
          headers: { "x-fb-request-id": "req_meta_safe" },
        }),
    );
    const transport = createMetaSandboxHttpTransport({
      credentials: resolver({ requestProof: "request_proof_1234567890" }),
      fetch: fetchImpl as typeof fetch,
      now,
    });
    const providerEnvelope = await transport.executeRead(
      {
        method: "GET",
        apiVersion: "v25.0",
        resource: "INSIGHTS",
        adAccountId: "11223344",
        metaBusinessId: "99887766",
        fields: ["account_id", "date_start", "spend"],
        limit: 100,
        level: "ad",
        timeRange: { since: "2026-09-01", until: "2026-09-02" },
        timeIncrement: 1,
      },
      {
        tenantId: "tenant-internal",
        businessId: "business-internal",
        connectionId: "connection-internal",
        credentialReference,
      },
    );
    const url = new URL(String(fetchImpl.mock.calls[0]?.[0]));
    expect(url.pathname).toBe("/v25.0/act_11223344/insights");
    expect(url.searchParams.get("appsecret_proof")).toBe("request_proof_1234567890");
    expect((fetchImpl.mock.calls[0]?.[1] as RequestInit).headers).toMatchObject({
      authorization: "Bearer sandbox_access_token_META",
    });
    expect(providerEnvelope).toMatchObject({
      apiVersion: "v25.0",
      requestId: "req_meta_safe",
      observedAt: "2026-09-02T20:00:00.000Z",
      data: [],
    });

    await expect(
      transport.executeRead(
        {
          method: "GET",
          apiVersion: "v25.0",
          resource: "ACCOUNT",
          adAccountId: "55667788",
          metaBusinessId: "99887766",
          fields: ["account_id"],
          limit: 10,
        },
        {
          tenantId: "tenant-internal",
          businessId: "business-internal",
          connectionId: "connection-internal",
          credentialReference,
        },
      ),
    ).rejects.toBeInstanceOf(MetaReadonlyTransportError);
    expect(fetchImpl).toHaveBeenCalledOnce();

    await expect(
      transport.executeRead(
        {
          method: "GET",
          apiVersion: "v25.0",
          resource: "ACCOUNT",
          adAccountId: "11223344",
          metaBusinessId: "11111111",
          fields: ["account_id"],
          limit: 10,
        },
        {
          tenantId: "tenant-internal",
          businessId: "business-internal",
          connectionId: "connection-internal",
          credentialReference,
        },
      ),
    ).rejects.toBeInstanceOf(MetaReadonlyTransportError);
  });

  it("feeds a raw Meta Graph account response through the production transport into the connector", async () => {
    const fetchImpl = vi.fn<typeof fetch>(
      async () =>
        new Response(
          JSON.stringify({
            account_id: "11223344",
            business: { id: "99887766" },
            currency: "EUR",
            timezone_name: "Europe/Bucharest",
          }),
          { status: 200, headers: { "x-fb-request-id": "req_meta_account" } },
        ),
    );
    const transport = createMetaSandboxHttpTransport({
      credentials: resolver(),
      fetch: fetchImpl as typeof fetch,
      now,
    });
    const { connector, config } = createMetaReadonlyFixture(transport, {
      adAccountId: "11223344",
      metaBusinessId: "99887766",
      now: () => now().toISOString(),
    });

    const page = await connector.fetchPage({
      context: config.context,
      cursor: await connector.getInitialCursor(config.context),
      pageSize: 25,
    });

    expect(page.records).toEqual([
      {
        account_id: "11223344",
        business: { id: "99887766" },
        currency: "EUR",
        timezone_name: "Europe/Bucharest",
      },
    ]);
    expect(page.responseId).toBe("req_meta_account");
  });
});
