import {
  MetaReadonlyConnector,
  metaReadonlySourceSchema,
  type MetaReadonlyConnectorConfig,
  type MetaReadonlyTransport,
  type MetaReadonlyTransportRequest,
} from "@/lib/measurement/connectors/providers/meta";

export const metaReadonlyFixtureNow = "2026-08-30T08:00:00.000Z";

export const metaReadonlyFixtureContext = Object.freeze({
  tenantId: "00000000-0000-4000-8000-000000000311",
  businessId: "00000000-0000-4000-8000-000000000312",
  connectionId: "meta-readonly-fixture-connection",
  credentialReference: {
    kind: "OPAQUE_REFERENCE" as const,
    referenceId: "credential-ref://measurement/meta-readonly-fixture-1" as const,
  },
});

export type MetaFixtureResponseTransform = (
  request: MetaReadonlyTransportRequest,
  response: unknown,
) => unknown;

/** A deterministic provider-shaped fixture. It does not import or call a network client. */
export class SyntheticMetaReadonlyTransport implements MetaReadonlyTransport {
  readonly requests: MetaReadonlyTransportRequest[] = [];

  constructor(private readonly transform?: MetaFixtureResponseTransform) {}

  async executeRead(request: MetaReadonlyTransportRequest): Promise<unknown> {
    this.requests.push(structuredClone(request));
    const common = {
      apiVersion: request.apiVersion,
      schemaFingerprint: metaReadonlySourceSchema(request.apiVersion).fingerprint,
      requestId: `meta-fixture:${request.resource}:${this.requests.length}`,
      observedAt: metaReadonlyFixtureNow,
      rateLimit: { remaining: 75 },
    };
    let response: unknown;

    switch (request.resource) {
      case "ACCOUNT":
        response = {
          ...common,
          data: [
            {
              account_id: request.adAccountId,
              business: { id: request.metaBusinessId },
              currency: "EUR",
              timezone_name: "Europe/Bucharest",
            },
          ],
        };
        break;
      case "CAMPAIGNS":
        response = {
          ...common,
          data: [
            {
              id: request.after ? "120000000000002" : "120000000000001",
              account_id: request.adAccountId,
              name: request.after ? "Synthetic Retargeting" : "Synthetic Prospecting",
              status: "PAUSED",
              effective_status: "PAUSED",
              objective: "OUTCOME_TRAFFIC",
              created_time: "2026-08-01T10:00:00+00:00",
              updated_time: "2026-08-29T10:00:00+00:00",
            },
          ],
          ...(request.after ? {} : { paging: { cursors: { after: "campaign_page_2" } } }),
        };
        break;
      case "AD_SETS":
        response = {
          ...common,
          data: [
            {
              id: "120000000000011",
              account_id: request.adAccountId,
              campaign_id: "120000000000001",
              name: "Synthetic Broad Audience",
              status: "PAUSED",
              effective_status: "CAMPAIGN_PAUSED",
              start_time: "2026-08-20T00:00:00+00:00",
              end_time: null,
              created_time: "2026-08-01T10:00:00+00:00",
              updated_time: "2026-08-29T10:00:00+00:00",
            },
          ],
        };
        break;
      case "ADS":
        response = {
          ...common,
          data: [
            {
              id: "120000000000021",
              account_id: request.adAccountId,
              campaign_id: "120000000000001",
              adset_id: "120000000000011",
              name: "Synthetic Video Ad",
              status: "PAUSED",
              effective_status: "CAMPAIGN_PAUSED",
              created_time: "2026-08-01T10:00:00+00:00",
              updated_time: "2026-08-29T10:00:00+00:00",
            },
          ],
        };
        break;
      case "INSIGHTS": {
        const second = request.after !== undefined;
        response = {
          ...common,
          data: [
            {
              account_id: request.adAccountId,
              account_currency: "EUR",
              campaign_id: "120000000000001",
              campaign_name: "Synthetic Prospecting",
              adset_id: "120000000000011",
              adset_name: "Synthetic Broad Audience",
              ad_id: "120000000000021",
              ad_name: "Synthetic Video Ad",
              date_start: second ? "2026-08-29" : "2026-08-28",
              date_stop: second ? "2026-08-29" : "2026-08-28",
              spend: second ? "5.67" : "12.34",
              impressions: second ? "800" : "1200",
              clicks: second ? "16" : "24",
              reach: second ? "700" : "1000",
              frequency: second ? "1.142857" : "1.2",
            },
          ],
          summary: { total_count: 2 },
          ...(second ? {} : { paging: { cursors: { after: "insights_page_2" } } }),
        };
        break;
      }
    }

    return this.transform ? this.transform(request, structuredClone(response)) : response;
  }
}

export function createMetaReadonlyFixture(
  transport: MetaReadonlyTransport = new SyntheticMetaReadonlyTransport(),
  overrides: Partial<MetaReadonlyConnectorConfig> = {},
): {
  readonly connector: MetaReadonlyConnector;
  readonly config: MetaReadonlyConnectorConfig;
} {
  const config: MetaReadonlyConnectorConfig = {
    context: metaReadonlyFixtureContext,
    adAccountId: "123456789012345",
    metaBusinessId: "998877665544332",
    apiVersion: "v25.0",
    currency: "EUR",
    currencyMinorUnit: 2,
    accountTimezone: "Europe/Bucharest",
    accountUtcOffset: "+03:00",
    window: { since: "2026-08-28", until: "2026-08-29" },
    authentication: {
      status: "AUTHENTICATED",
      checkedAt: metaReadonlyFixtureNow,
      grantedScopes: ["ads_read"],
      expiresAt: "2026-09-30T00:00:00.000Z",
    },
    maxPageSize: 100,
    maxPagesPerResource: 10,
    now: () => metaReadonlyFixtureNow,
    transport,
    ...overrides,
  };
  return { connector: new MetaReadonlyConnector(config), config };
}
