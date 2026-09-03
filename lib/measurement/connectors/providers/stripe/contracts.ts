import type { ConnectorContext, OpaqueCredentialReference } from "../../contracts";

export const stripeResourceValues = [
  "charges",
  "payment_intents",
  "invoices",
  "refunds",
  "disputes",
  "subscriptions",
] as const;

export type StripeResource = (typeof stripeResourceValues)[number];

export interface StripeTransportRequest {
  readonly context: ConnectorContext;
  readonly method: "GET";
  readonly path: `/v1/${StripeResource}`;
  readonly query: {
    readonly limit: number;
    readonly starting_after?: string;
  };
  readonly apiVersion: string;
  readonly providerAccountId: string;
  readonly credentialReference: OpaqueCredentialReference;
}

export interface StripeTransportResponse {
  readonly status: number;
  readonly receivedAt: string;
  readonly partial?: boolean;
  readonly headers: {
    readonly requestId?: string;
    readonly stripeVersion?: string;
    readonly retryAfter?: string;
    readonly stripeRateLimitedReason?: string;
  };
  readonly body: unknown;
}

export interface StripeAuthenticationEvidence {
  readonly status: "AUTHENTICATED" | "NOT_CONFIGURED" | "EXPIRED" | "REVOKED" | "PERMISSION_LOST";
  readonly checkedAt: string;
  readonly grantedScopes: readonly string[];
  readonly missingScopes: readonly string[];
  readonly expiresAt?: string;
  readonly revokedAt?: string;
}

/** The transport is injected. This package never creates a network client. */
export interface StripeReadonlyTransport {
  inspectAuthentication(input: {
    readonly context: ConnectorContext;
    readonly providerAccountId: string;
    readonly credentialReference: OpaqueCredentialReference;
  }): Promise<StripeAuthenticationEvidence>;
  list(request: StripeTransportRequest): Promise<StripeTransportResponse>;
}

export interface StripeSafeRecord {
  readonly resource: StripeResource;
  readonly id: string;
  readonly created: number;
  readonly status: string;
  readonly amountMinor?: number;
  readonly currency?: string;
  readonly amountPaidMinor?: number;
  readonly amountDueMinor?: number;
  readonly totalMinor?: number;
  readonly chargeId?: string;
  readonly paymentIntentId?: string;
  readonly customerRefHash?: string;
  readonly apiVersion: string;
  readonly receivedAt: string;
  readonly requestIdHash?: string;
}

export interface StripeReadonlyConnectorOptions {
  readonly context: ConnectorContext;
  readonly providerAccountId: string;
  readonly transport: StripeReadonlyTransport;
  /** A deliberately pinned Stripe-Version value, never an inferred "latest" value. */
  readonly expectedApiVersion: string;
  /** Injected clock keeps expiry and revocation checks deterministic. */
  readonly now: () => string;
}
