import "server-only";

import type { ConnectorContext, OpaqueCredentialReference } from "./contracts";
import { readOnlyProviderRequiredScopes, type ReadOnlyProvider } from "./credential-vault";
import { isStrictOpaqueCredentialReference } from "./security";

export interface ResolvedProviderAccessCredential {
  readonly provider: ReadOnlyProvider;
  readonly status: "ACTIVE";
  readonly accessToken: string;
  readonly grantedScopes: readonly string[];
  readonly expiresAt: string;
  readonly providerAccountId: string;
  /** Server-derived resource accounts this credential may access. */
  readonly authorizedResourceAccountIds?: readonly string[];
  readonly tenantId: string;
  readonly businessId: string;
  readonly connectionId: string;
  readonly revision: number;
  /** Optional provider-computed proof. The app secret itself never crosses this boundary. */
  readonly requestProof?: string;
}

export interface ProviderSecretResolver {
  resolve(input: {
    readonly provider: ReadOnlyProvider;
    readonly credentialReference: OpaqueCredentialReference;
    readonly tenantId: string;
    readonly businessId: string;
    readonly connectionId: string;
    readonly providerAccountId: string;
    readonly requiredResourceAccountId?: string;
  }): Promise<ResolvedProviderAccessCredential>;
}

function providerAccountMatches(provider: ReadOnlyProvider, value: string): boolean {
  if (provider === "GA4") return /^properties\/[0-9]{1,30}$/u.test(value);
  if (provider === "STRIPE") return /^acct_[A-Za-z0-9]{8,64}$/u.test(value);
  return /^[0-9]{1,32}$/u.test(value);
}

function exactScopes(provider: ReadOnlyProvider, values: readonly string[]): boolean {
  const supplied = [...new Set(values)].sort();
  return (
    JSON.stringify(supplied) ===
    JSON.stringify([...readOnlyProviderRequiredScopes[provider]].sort())
  );
}

function authorizedResourceAccountsAreSafe(
  provider: ReadOnlyProvider,
  values: readonly string[] | undefined,
): values is readonly string[] {
  return (
    Array.isArray(values) &&
    values.length > 0 &&
    values.length <= 100 &&
    new Set(values).size === values.length &&
    values.every((value) => providerAccountMatches(provider, value))
  );
}

export async function resolveAuthorizedProviderCredential(input: {
  readonly provider: ReadOnlyProvider;
  readonly credentialReference: OpaqueCredentialReference;
  readonly context: ConnectorContext;
  readonly providerAccountId: string;
  readonly requiredResourceAccountId?: string;
  readonly resolver: ProviderSecretResolver;
  readonly now: () => Date;
}): Promise<ResolvedProviderAccessCredential> {
  if (!isStrictOpaqueCredentialReference(input.credentialReference)) {
    throw new Error("Provider request requires a strict opaque credential reference.");
  }
  const credential = await input.resolver.resolve({
    provider: input.provider,
    credentialReference: input.credentialReference,
    tenantId: input.context.tenantId,
    businessId: input.context.businessId,
    connectionId: input.context.connectionId,
    providerAccountId: input.providerAccountId,
    ...(input.requiredResourceAccountId
      ? { requiredResourceAccountId: input.requiredResourceAccountId }
      : {}),
  });
  const expiresAt = Date.parse(credential.expiresAt);
  if (
    credential.provider !== input.provider ||
    credential.tenantId !== input.context.tenantId ||
    credential.businessId !== input.context.businessId ||
    credential.connectionId !== input.context.connectionId ||
    credential.providerAccountId !== input.providerAccountId ||
    (input.requiredResourceAccountId !== undefined &&
      (!providerAccountMatches(input.provider, input.requiredResourceAccountId) ||
        !authorizedResourceAccountsAreSafe(
          input.provider,
          credential.authorizedResourceAccountIds,
        ) ||
        !credential.authorizedResourceAccountIds.includes(input.requiredResourceAccountId))) ||
    credential.status !== "ACTIVE" ||
    typeof credential.accessToken !== "string" ||
    credential.accessToken.length < 8 ||
    credential.accessToken.length > 8_192 ||
    !exactScopes(input.provider, credential.grantedScopes) ||
    !providerAccountMatches(input.provider, credential.providerAccountId) ||
    !Number.isInteger(credential.revision) ||
    credential.revision < 1 ||
    !Number.isFinite(expiresAt) ||
    expiresAt <= input.now().getTime() ||
    (credential.requestProof !== undefined &&
      (credential.requestProof.length < 16 || credential.requestProof.length > 512))
  ) {
    throw new Error("Provider credential evidence failed the read-only identity boundary.");
  }
  return credential;
}
