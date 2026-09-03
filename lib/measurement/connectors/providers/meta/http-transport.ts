import "server-only";

import {
  resolveAuthorizedProviderCredential,
  type ProviderSecretResolver,
} from "../../live-credential";
import type { ConnectorContext, OpaqueCredentialReference } from "../../contracts";
import {
  MetaReadonlyTransportError,
  type MetaReadonlyTransport,
  type MetaReadonlyTransportRequest,
} from "./meta-readonly";

export interface MetaSandboxHttpTransportOptions {
  readonly credentials: ProviderSecretResolver;
  readonly fetch?: typeof fetch;
  readonly now?: () => Date;
  readonly timeoutMs?: number;
}

function resourcePath(request: MetaReadonlyTransportRequest): string {
  const account = `act_${request.adAccountId}`;
  if (request.resource === "ACCOUNT") return account;
  if (request.resource === "CAMPAIGNS") return `${account}/campaigns`;
  if (request.resource === "AD_SETS") return `${account}/adsets`;
  if (request.resource === "ADS") return `${account}/ads`;
  return `${account}/insights`;
}

function typedFailure(response: Response): MetaReadonlyTransportError {
  const retryAfterValue = response.headers.get("retry-after");
  const retryAfter =
    retryAfterValue && /^\d{1,6}$/u.test(retryAfterValue)
      ? Math.min(Number(retryAfterValue), 86_400)
      : undefined;
  return new MetaReadonlyTransportError(
    response.status === 401
      ? "TOKEN_EXPIRED"
      : response.status === 403
        ? "PERMISSION_DENIED"
        : response.status === 429
          ? "RATE_LIMITED"
          : response.status === 400
            ? "SCHEMA_INVALID"
            : "PROVIDER_UNAVAILABLE",
    retryAfter,
  );
}

export function createMetaSandboxHttpTransport(
  options: MetaSandboxHttpTransportOptions,
): MetaReadonlyTransport {
  const fetchImpl = options.fetch ?? fetch;
  const now = options.now ?? (() => new Date());
  const timeoutMs = options.timeoutMs ?? 30_000;
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1_000 || timeoutMs > 120_000) {
    throw new Error("Meta sandbox request timeout must be between one and 120 seconds.");
  }

  const transport: MetaReadonlyTransport = {
    async executeRead(
      request: MetaReadonlyTransportRequest,
      context: ConnectorContext & {
        readonly credentialReference: OpaqueCredentialReference;
      },
    ): Promise<unknown> {
      let credential;
      try {
        credential = await resolveAuthorizedProviderCredential({
          provider: "META",
          credentialReference: context.credentialReference,
          context,
          providerAccountId: request.metaBusinessId,
          resolver: options.credentials,
          now,
        });
      } catch {
        throw new MetaReadonlyTransportError("PERMISSION_DENIED");
      }
      if (credential.providerAccountId !== request.metaBusinessId) {
        throw new MetaReadonlyTransportError("PERMISSION_DENIED");
      }
      const url = new URL(
        `https://graph.facebook.com/${request.apiVersion}/${resourcePath(request)}`,
      );
      url.searchParams.set("fields", request.fields.join(","));
      url.searchParams.set("limit", String(request.limit));
      if (request.after) url.searchParams.set("after", request.after);
      if (request.level) url.searchParams.set("level", request.level);
      if (request.timeRange) url.searchParams.set("time_range", JSON.stringify(request.timeRange));
      if (request.timeIncrement) {
        url.searchParams.set("time_increment", String(request.timeIncrement));
      }
      if (credential.requestProof) url.searchParams.set("appsecret_proof", credential.requestProof);

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchImpl(url, {
          method: "GET",
          headers: { authorization: `Bearer ${credential.accessToken}` },
          redirect: "error",
          signal: controller.signal,
        });
        if (!response.ok) throw typedFailure(response);
        try {
          return (await response.json()) as unknown;
        } catch {
          throw new MetaReadonlyTransportError("SCHEMA_INVALID");
        }
      } catch (error) {
        if (error instanceof MetaReadonlyTransportError) throw error;
        if (controller.signal.aborted) throw new MetaReadonlyTransportError("TIMEOUT");
        throw new MetaReadonlyTransportError("PROVIDER_UNAVAILABLE");
      } finally {
        clearTimeout(timeout);
      }
    },
  };
  return Object.freeze(transport);
}
