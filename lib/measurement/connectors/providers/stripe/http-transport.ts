import "server-only";

import {
  resolveAuthorizedProviderCredential,
  type ProviderSecretResolver,
} from "../../live-credential";
import { ConnectorFetchError } from "../../contracts";
import type {
  StripeAuthenticationEvidence,
  StripeReadonlyTransport,
  StripeTransportRequest,
  StripeTransportResponse,
} from "./contracts";

export interface StripeSandboxHttpTransportOptions {
  readonly credentials: ProviderSecretResolver;
  readonly fetch?: typeof fetch;
  readonly now?: () => Date;
  readonly timeoutMs?: number;
}

export function createStripeSandboxHttpTransport(
  options: StripeSandboxHttpTransportOptions,
): StripeReadonlyTransport {
  const fetchImpl = options.fetch ?? fetch;
  const now = options.now ?? (() => new Date());
  const timeoutMs = options.timeoutMs ?? 30_000;
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1_000 || timeoutMs > 120_000) {
    throw new Error("Stripe sandbox request timeout must be between one and 120 seconds.");
  }

  const transport: StripeReadonlyTransport = {
    async inspectAuthentication(input): Promise<StripeAuthenticationEvidence> {
      const { credentialReference } = input;
      try {
        const credential = await resolveAuthorizedProviderCredential({
          provider: "STRIPE",
          credentialReference,
          context: input.context,
          providerAccountId: input.providerAccountId,
          resolver: options.credentials,
          now,
        });
        return {
          status: "AUTHENTICATED",
          checkedAt: now().toISOString(),
          grantedScopes: credential.grantedScopes,
          missingScopes: [],
          ...(credential.expiresAt ? { expiresAt: credential.expiresAt } : {}),
        };
      } catch {
        return {
          status: "PERMISSION_LOST",
          checkedAt: now().toISOString(),
          grantedScopes: [],
          missingScopes: ["read_only"],
        };
      }
    },

    async list(request: StripeTransportRequest): Promise<StripeTransportResponse> {
      let credential;
      try {
        credential = await resolveAuthorizedProviderCredential({
          provider: "STRIPE",
          credentialReference: request.credentialReference,
          context: request.context,
          providerAccountId: request.providerAccountId,
          resolver: options.credentials,
          now,
        });
      } catch {
        throw new ConnectorFetchError({
          code: "PERMISSION_LOST",
          message: "Stripe credential ownership could not be verified.",
          retryable: false,
        });
      }
      if (credential.providerAccountId !== request.providerAccountId) {
        throw new ConnectorFetchError({
          code: "PERMISSION_LOST",
          message: "Stripe credential is bound to a different provider account.",
          retryable: false,
        });
      }
      const url = new URL(`https://api.stripe.com${request.path}`);
      url.searchParams.set("limit", String(request.query.limit));
      if (request.query.starting_after) {
        url.searchParams.set("starting_after", request.query.starting_after);
      }
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchImpl(url, {
          method: "GET",
          headers: {
            authorization: `Bearer ${credential.accessToken}`,
            "stripe-account": request.providerAccountId,
            "stripe-version": request.apiVersion,
          },
          redirect: "error",
          signal: controller.signal,
        });
        let body: unknown = {};
        if (response.ok) {
          try {
            body = (await response.json()) as unknown;
          } catch {
            body = {};
          }
        }
        return {
          status: response.status,
          receivedAt: now().toISOString(),
          headers: {
            ...(response.headers.get("request-id")
              ? { requestId: response.headers.get("request-id")! }
              : {}),
            ...(response.headers.get("stripe-version")
              ? { stripeVersion: response.headers.get("stripe-version")! }
              : {}),
            ...(response.headers.get("retry-after")
              ? { retryAfter: response.headers.get("retry-after")! }
              : {}),
            ...(response.headers.get("stripe-rate-limited-reason")
              ? {
                  stripeRateLimitedReason: response.headers.get("stripe-rate-limited-reason")!,
                }
              : {}),
          },
          body,
        };
      } finally {
        clearTimeout(timeout);
      }
    },
  };
  return Object.freeze(transport);
}
