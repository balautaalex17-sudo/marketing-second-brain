import "server-only";

import {
  resolveAuthorizedProviderCredential,
  type ProviderSecretResolver,
} from "../../live-credential";
import type { ConnectorContext, OpaqueCredentialReference } from "../../contracts";
import {
  MetaReadonlyTransportError,
  metaReadonlySourceSchema,
  type MetaReadonlyTransport,
  type MetaReadonlyTransportRequest,
} from "./meta-readonly";

export interface MetaSandboxHttpTransportOptions {
  readonly credentials: ProviderSecretResolver;
  readonly fetch?: typeof fetch;
  readonly now?: () => Date;
  readonly timeoutMs?: number;
}

const maximumResponseBytes = 1024 * 1024;
const providerRequestIdPattern = /^[A-Za-z0-9._:-]{1,128}$/u;

function plainObject(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function normalizedProviderEnvelope(input: {
  readonly request: MetaReadonlyTransportRequest;
  readonly response: Response;
  readonly value: unknown;
  readonly observedAt: string;
}): unknown {
  const body = plainObject(input.value);
  const requestId =
    input.response.headers.get("x-fb-request-id") ?? input.response.headers.get("x-fb-trace-id");
  if (!body || !requestId || !providerRequestIdPattern.test(requestId)) {
    throw new MetaReadonlyTransportError("SCHEMA_INVALID");
  }
  const data = input.request.resource === "ACCOUNT" ? [body] : body.data;
  if (!Array.isArray(data)) throw new MetaReadonlyTransportError("SCHEMA_INVALID");

  const paging = plainObject(body.paging);
  const cursors = paging ? plainObject(paging.cursors) : null;
  const after = cursors?.after;
  if (after !== undefined && (typeof after !== "string" || after.length > 256)) {
    throw new MetaReadonlyTransportError("SCHEMA_INVALID");
  }
  const summary = plainObject(body.summary);
  const totalCount = summary?.total_count;
  if (
    totalCount !== undefined &&
    (typeof totalCount !== "number" || !Number.isSafeInteger(totalCount) || totalCount < 0)
  ) {
    throw new MetaReadonlyTransportError("SCHEMA_INVALID");
  }

  return {
    apiVersion: input.request.apiVersion,
    schemaFingerprint: metaReadonlySourceSchema(input.request.apiVersion).fingerprint,
    requestId,
    observedAt: input.observedAt,
    data,
    ...(after === undefined ? {} : { paging: { cursors: { after } } }),
    ...(totalCount === undefined ? {} : { summary: { total_count: totalCount } }),
  };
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
          requiredResourceAccountId: request.adAccountId,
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
        const contentLength = response.headers.get("content-length");
        if (contentLength && Number(contentLength) > maximumResponseBytes) {
          throw new MetaReadonlyTransportError("SCHEMA_INVALID");
        }
        try {
          const raw = await response.text();
          if (raw.length > maximumResponseBytes) {
            throw new MetaReadonlyTransportError("SCHEMA_INVALID");
          }
          return normalizedProviderEnvelope({
            request,
            response,
            value: JSON.parse(raw) as unknown,
            observedAt: now().toISOString(),
          });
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
