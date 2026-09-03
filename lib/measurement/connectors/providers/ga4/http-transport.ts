import "server-only";

import type { ConnectorSourceSchema } from "../../contracts";
import {
  resolveAuthorizedProviderCredential,
  type ProviderSecretResolver,
} from "../../live-credential";
import { ga4ExpectedSourceSchema } from "./connector";
import {
  Ga4TransportError,
  type Ga4AuthenticationInspection,
  type Ga4AuthenticationInspector,
  type Ga4ReadOnlyConnectorDependencies,
  type Ga4ReportTransport,
  type Ga4TransportRequest,
  type Ga4SourceSchemaInspector,
} from "./contracts";

export interface Ga4SandboxHttpDependenciesOptions {
  readonly credentials: ProviderSecretResolver;
  readonly fetch?: typeof fetch;
  readonly now?: () => Date;
  readonly timeoutMs?: number;
}

function retryAfterSeconds(response: Response): number | undefined {
  const value = response.headers.get("retry-after");
  if (!value || !/^\d{1,6}$/u.test(value)) return undefined;
  const seconds = Number(value);
  return seconds <= 86_400 ? seconds : undefined;
}

function failure(response: Response): Ga4TransportError {
  const retryAfter = retryAfterSeconds(response);
  return new Ga4TransportError({
    kind:
      response.status === 401
        ? "AUTH_EXPIRED"
        : response.status === 403
          ? "PERMISSION_LOST"
          : response.status === 429
            ? "RATE_LIMITED"
            : "PROVIDER_ERROR",
    ...(retryAfter === undefined ? {} : { retryAfterSeconds: retryAfter }),
  });
}

export function createGa4SandboxHttpDependencies(
  options: Ga4SandboxHttpDependenciesOptions,
): Ga4ReadOnlyConnectorDependencies {
  const fetchImpl = options.fetch ?? fetch;
  const now = options.now ?? (() => new Date());
  const timeoutMs = options.timeoutMs ?? 30_000;
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1_000 || timeoutMs > 120_000) {
    throw new Error("GA4 sandbox request timeout must be between one and 120 seconds.");
  }

  const authentication: Ga4AuthenticationInspector = {
    async inspect(input): Promise<Ga4AuthenticationInspection> {
      try {
        const credential = await resolveAuthorizedProviderCredential({
          provider: "GA4",
          credentialReference: input.credentialReference,
          context: input.context,
          providerAccountId: input.property,
          resolver: options.credentials,
          now,
        });
        return {
          status: "AUTHENTICATED",
          checkedAt: now().toISOString(),
          grantedScopes: credential.grantedScopes,
          ...(credential.expiresAt ? { expiresAt: credential.expiresAt } : {}),
        };
      } catch {
        return {
          status: "PERMISSION_LOST",
          checkedAt: now().toISOString(),
          grantedScopes: [],
        };
      }
    },
  };

  const sourceSchema: Ga4SourceSchemaInspector = {
    async inspect(input): Promise<ConnectorSourceSchema> {
      const { property, credentialReference } = input;
      const credential = await resolveAuthorizedProviderCredential({
        provider: "GA4",
        credentialReference,
        context: input.context,
        providerAccountId: property,
        resolver: options.credentials,
        now,
      });
      if (credential.providerAccountId !== property) {
        throw new Error("GA4 credential is bound to a different property.");
      }
      return ga4ExpectedSourceSchema();
    },
  };

  const transport: Ga4ReportTransport = {
    async runReport(input: Ga4TransportRequest): Promise<unknown> {
      let credential;
      try {
        credential = await resolveAuthorizedProviderCredential({
          provider: "GA4",
          credentialReference: input.credentialReference,
          context: input.context,
          providerAccountId: input.property,
          resolver: options.credentials,
          now,
        });
      } catch {
        throw new Ga4TransportError({ kind: "PERMISSION_LOST" });
      }
      if (credential.providerAccountId !== input.property) {
        throw new Ga4TransportError({ kind: "PERMISSION_LOST" });
      }
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchImpl(
          `https://analyticsdata.googleapis.com/v1beta/${input.property}:runReport`,
          {
            method: "POST",
            headers: {
              authorization: `Bearer ${credential.accessToken}`,
              "content-type": "application/json",
            },
            body: JSON.stringify(input.request),
            redirect: "error",
            signal: controller.signal,
          },
        );
        if (!response.ok) throw failure(response);
        try {
          return (await response.json()) as unknown;
        } catch {
          throw new Ga4TransportError({ kind: "PROVIDER_ERROR" });
        }
      } catch (error) {
        if (error instanceof Ga4TransportError) throw error;
        if (controller.signal.aborted) throw new Ga4TransportError({ kind: "TIMEOUT" });
        throw new Ga4TransportError({ kind: "PROVIDER_ERROR" });
      } finally {
        clearTimeout(timeout);
      }
    },
  };

  return Object.freeze({
    authentication: Object.freeze(authentication),
    sourceSchema: Object.freeze(sourceSchema),
    transport: Object.freeze(transport),
    clock: () => now().toISOString(),
  });
}
