import "server-only";

import { createHash } from "node:crypto";

import type { OpaqueCredentialReference } from "./contracts";
import { readOnlyProviderRequiredScopes, type ReadOnlyProvider } from "./credential-vault";
import { isStrictOpaqueCredentialReference } from "./security";

export interface ReadOnlyOAuthState {
  readonly provider: ReadOnlyProvider;
  readonly tenantId: string;
  readonly businessId: string;
  readonly connectionId: string;
  readonly expectedProviderAccountId: string;
  readonly redirectUri: string;
  readonly pkceVerifierReference?: string;
  readonly expiresAt: string;
  readonly stripeIntegrationType?: "EXTENSION" | "PLATFORM";
}

export interface OneTimeOAuthStateStore {
  consume(state: string): Promise<ReadOnlyOAuthState | null>;
}

export interface ReadOnlyOAuthExchangeResult {
  readonly provider: ReadOnlyProvider;
  readonly environment: "SANDBOX" | "LIVE";
  readonly accessToken: string;
  readonly refreshToken?: string;
  readonly expiresAt?: string;
  readonly grantedScopes: readonly string[];
  readonly providerAccountId: string;
}

export interface ReadOnlyOAuthCodeExchanger {
  exchange(input: {
    readonly provider: ReadOnlyProvider;
    readonly authorizationCode: string;
    readonly redirectUri: string;
    readonly pkceVerifierReference?: string;
  }): Promise<ReadOnlyOAuthExchangeResult>;
}

export interface OAuthCredentialWriter {
  store(input: {
    readonly provider: ReadOnlyProvider;
    readonly tenantId: string;
    readonly businessId: string;
    readonly connectionId: string;
    readonly environment: "SANDBOX";
    readonly accessToken: string;
    readonly refreshToken?: string;
    readonly expiresAt?: string;
    readonly grantedScopes: readonly string[];
    readonly providerAccountId: string;
  }): Promise<OpaqueCredentialReference>;
}

export interface ReadOnlyOAuthCallbackReceipt {
  readonly status: "SANDBOX_CREDENTIAL_STORED";
  readonly provider: ReadOnlyProvider;
  readonly credentialReference: OpaqueCredentialReference;
  readonly providerAccountBindingHash: string;
  readonly grantedScopes: readonly string[];
  readonly providerWritesAuthorized: false;
  readonly secretMaterialReturned: false;
}

function exactScopes(provider: ReadOnlyProvider, values: readonly string[]): readonly string[] {
  const supplied = [...new Set(values)].sort();
  const required = [...readOnlyProviderRequiredScopes[provider]].sort();
  if (JSON.stringify(supplied) !== JSON.stringify(required)) {
    throw new Error("OAuth callback did not grant the exact read-only provider scope.");
  }
  return Object.freeze(supplied);
}

function validateProviderAccountId(provider: ReadOnlyProvider, value: string): void {
  const valid =
    provider === "GA4"
      ? /^properties\/[0-9]{1,30}$/u.test(value)
      : provider === "STRIPE"
        ? /^acct_[A-Za-z0-9]{8,64}$/u.test(value)
        : /^[0-9]{1,32}$/u.test(value);
  if (!valid) throw new Error("OAuth callback returned an invalid provider account identity.");
}

export function createReadOnlyOAuthCallbackBoundary(input: {
  readonly states: OneTimeOAuthStateStore;
  readonly exchanger: ReadOnlyOAuthCodeExchanger;
  readonly credentials: OAuthCredentialWriter;
  readonly now: () => Date;
}) {
  return Object.freeze({
    async complete(request: {
      readonly provider: ReadOnlyProvider;
      readonly state: string;
      readonly authorizationCode: string;
    }): Promise<ReadOnlyOAuthCallbackReceipt> {
      if (!/^[A-Za-z0-9._~-]{32,512}$/u.test(request.state)) {
        throw new Error("OAuth callback state is invalid.");
      }
      if (request.authorizationCode.length < 8 || request.authorizationCode.length > 4_096) {
        throw new Error("OAuth callback authorization code is invalid.");
      }
      const state = await input.states.consume(request.state);
      if (!state || state.provider !== request.provider) {
        throw new Error("OAuth callback state was missing, reused, or bound to another provider.");
      }
      const expiresAt = Date.parse(state.expiresAt);
      if (!Number.isFinite(expiresAt) || expiresAt <= input.now().getTime()) {
        throw new Error("OAuth callback state expired.");
      }
      const redirect = new URL(state.redirectUri);
      if (
        redirect.protocol !== "https:" ||
        redirect.username ||
        redirect.password ||
        redirect.hash
      ) {
        throw new Error("OAuth callback redirect URI is not an approved HTTPS boundary.");
      }
      if (request.provider === "STRIPE" && state.stripeIntegrationType !== "EXTENSION") {
        throw new Error("Stripe read-only OAuth requires an approved Extension integration.");
      }
      validateProviderAccountId(request.provider, state.expectedProviderAccountId);

      const exchanged = await input.exchanger.exchange({
        provider: request.provider,
        authorizationCode: request.authorizationCode,
        redirectUri: state.redirectUri,
        ...(state.pkceVerifierReference
          ? { pkceVerifierReference: state.pkceVerifierReference }
          : {}),
      });
      if (exchanged.provider !== request.provider || exchanged.environment !== "SANDBOX") {
        throw new Error("OAuth callback is restricted to the requested provider sandbox.");
      }
      const grantedScopes = exactScopes(request.provider, exchanged.grantedScopes);
      validateProviderAccountId(request.provider, exchanged.providerAccountId);
      if (exchanged.providerAccountId !== state.expectedProviderAccountId) {
        throw new Error("OAuth callback provider account does not match the selected connection.");
      }
      const exchangedExpiresAt = exchanged.expiresAt ? Date.parse(exchanged.expiresAt) : undefined;
      if (
        exchanged.accessToken.length < 8 ||
        exchanged.accessToken.length > 8_192 ||
        (exchanged.refreshToken !== undefined &&
          (exchanged.refreshToken.length < 8 || exchanged.refreshToken.length > 8_192)) ||
        (exchangedExpiresAt !== undefined &&
          (!Number.isFinite(exchangedExpiresAt) || exchangedExpiresAt <= input.now().getTime()))
      ) {
        throw new Error("OAuth token exchange returned invalid credential material.");
      }

      const credentialReference = await input.credentials.store({
        provider: request.provider,
        tenantId: state.tenantId,
        businessId: state.businessId,
        connectionId: state.connectionId,
        environment: "SANDBOX",
        accessToken: exchanged.accessToken,
        ...(exchanged.refreshToken ? { refreshToken: exchanged.refreshToken } : {}),
        ...(exchanged.expiresAt ? { expiresAt: exchanged.expiresAt } : {}),
        grantedScopes,
        providerAccountId: exchanged.providerAccountId,
      });
      if (!isStrictOpaqueCredentialReference(credentialReference)) {
        throw new Error("Credential writer returned a non-opaque reference.");
      }
      return Object.freeze({
        status: "SANDBOX_CREDENTIAL_STORED",
        provider: request.provider,
        credentialReference,
        providerAccountBindingHash: createHash("sha256")
          .update(`${request.provider}\u0000${exchanged.providerAccountId}`)
          .digest("hex"),
        grantedScopes,
        providerWritesAuthorized: false,
        secretMaterialReturned: false,
      });
    },
  });
}
