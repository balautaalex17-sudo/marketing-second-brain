import type {
  ConnectorContext,
  StripeAuthenticationEvidence,
  StripeReadonlyTransport,
  StripeResource,
  StripeTransportRequest,
  StripeTransportResponse,
} from "../../lib/measurement/connectors";

export const stripeFixtureApiVersion = "2025-04-30.basil";
export const stripeFixtureNow = "2026-08-30T08:05:00.000Z";
export const stripeFixtureSecret = "sk_test_synthetic_never_retain_123456";

export const stripeFixtureContext: ConnectorContext = {
  tenantId: "31000000-0000-4000-8000-000000000001",
  businessId: "31000000-0000-4000-8000-000000000002",
  connectionId: "stripe-fixture-connection-1",
  credentialReference: {
    kind: "OPAQUE_REFERENCE",
    referenceId: "credential-ref://measurement/stripe-fixture-connection-1",
  },
};

export type StripeFixtureMode =
  "HEALTHY" | "PARTIAL" | "PERMISSION_LOST" | "RATE_LIMITED" | "VERSION_DRIFT";

const officialShapeRecords: Readonly<
  Record<StripeResource, readonly Readonly<Record<string, unknown>>[]>
> = {
  charges: [
    {
      id: "ch_001",
      object: "charge",
      created: 1_777_776_100,
      status: "succeeded",
      amount: 12_500,
      currency: "usd",
      customer: "cus_001",
      payment_intent: "pi_001",
      metadata: {
        tenant_id: "provider-controlled-tenant",
        business_id: "provider-controlled-business",
        api_key: stripeFixtureSecret,
      },
    },
    {
      id: "ch_002",
      object: "charge",
      created: 1_777_776_000,
      status: "failed",
      amount: 2_500,
      currency: "eur",
      customer: "cus_002",
      payment_intent: "pi_002",
    },
    {
      id: "ch_003",
      object: "charge",
      created: 1_777_775_900,
      status: "pending",
      amount: 3_500,
      currency: "gbp",
      customer: "cus_003",
      payment_intent: "pi_003",
    },
  ],
  payment_intents: [
    {
      id: "pi_001",
      object: "payment_intent",
      created: 1_777_776_050,
      status: "succeeded",
      amount: 12_500,
      currency: "usd",
      customer: "cus_001",
      latest_charge: "ch_001",
      client_secret: "pi_001_secret_synthetic_never_retain",
      metadata: { tenant_id: "provider-controlled-tenant" },
    },
  ],
  invoices: [
    {
      id: "in_001",
      object: "invoice",
      created: 1_777_776_040,
      status: "paid",
      amount_paid: 12_500,
      amount_due: 12_500,
      total: 12_500,
      currency: "usd",
      customer: "cus_001",
      payment_intent: "pi_001",
    },
  ],
  refunds: [
    {
      id: "re_001",
      object: "refund",
      created: 1_777_776_200,
      status: "succeeded",
      amount: 2_500,
      currency: "usd",
      charge: "ch_001",
      payment_intent: "pi_001",
    },
  ],
  disputes: [
    {
      id: "dp_001",
      object: "dispute",
      created: 1_777_776_300,
      status: "lost",
      amount: 1_500,
      currency: "usd",
      charge: "ch_001",
      payment_intent: "pi_001",
    },
  ],
  subscriptions: [
    {
      id: "sub_001",
      object: "subscription",
      created: 1_777_776_000,
      status: "active",
      currency: "usd",
      customer: "cus_001",
      latest_invoice: "in_001",
    },
  ],
};

export class StripeSyntheticTransport implements StripeReadonlyTransport {
  readonly calls: StripeTransportRequest[] = [];
  mode: StripeFixtureMode = "HEALTHY";
  readonly records: Record<StripeResource, Readonly<Record<string, unknown>>[]>;

  constructor(
    overrides: Partial<
      Readonly<Record<StripeResource, readonly Readonly<Record<string, unknown>>[]>>
    > = {},
  ) {
    this.records = Object.fromEntries(
      (Object.keys(officialShapeRecords) as StripeResource[]).map((resource) => [
        resource,
        [...(overrides[resource] ?? officialShapeRecords[resource])],
      ]),
    ) as Record<StripeResource, Readonly<Record<string, unknown>>[]>;
  }

  async inspectAuthentication(): Promise<StripeAuthenticationEvidence> {
    if (this.mode === "PERMISSION_LOST") {
      return {
        status: "PERMISSION_LOST",
        checkedAt: stripeFixtureNow,
        grantedScopes: [],
        missingScopes: ["stripe.read"],
      };
    }
    return {
      status: "AUTHENTICATED",
      checkedAt: stripeFixtureNow,
      grantedScopes: ["stripe.read"],
      missingScopes: [],
      expiresAt: "2026-08-31T08:05:00.000Z",
    };
  }

  async list(request: StripeTransportRequest): Promise<StripeTransportResponse> {
    this.calls.push(request);
    if (this.mode === "RATE_LIMITED") {
      return {
        status: 429,
        receivedAt: stripeFixtureNow,
        headers: {
          stripeVersion: stripeFixtureApiVersion,
          retryAfter: "60",
          stripeRateLimitedReason: "endpoint-rate",
        },
        body: { error: { message: stripeFixtureSecret } },
      };
    }
    const resource = request.path.slice("/v1/".length) as StripeResource;
    const allRecords = this.records[resource];
    const start = request.query.starting_after
      ? allRecords.findIndex((record) => record.id === request.query.starting_after) + 1
      : 0;
    const data = allRecords.slice(start, start + request.query.limit);
    return {
      status: 200,
      receivedAt: stripeFixtureNow,
      partial: this.mode === "PARTIAL",
      headers: {
        requestId: `req_${resource}_fixture_001`,
        stripeVersion: this.mode === "VERSION_DRIFT" ? "2025-05-28.basil" : stripeFixtureApiVersion,
      },
      body: {
        object: "list",
        data,
        has_more: start + data.length < allRecords.length,
        url: `/v1/${resource}`,
      },
    };
  }
}
