import "server-only";

import type { OpaqueCredentialReference } from "./contracts";
import { isStrictOpaqueCredentialReference } from "./security";

export const readOnlyProviderValues = ["GA4", "STRIPE", "META"] as const;
export type ReadOnlyProvider = (typeof readOnlyProviderValues)[number];
export const readOnlyProviderRequiredScopes: Readonly<Record<ReadOnlyProvider, readonly string[]>> =
  Object.freeze({
    GA4: Object.freeze(["https://www.googleapis.com/auth/analytics.readonly"]),
    STRIPE: Object.freeze(["read_only"]),
    META: Object.freeze(["ads_read"]),
  });

export type CredentialLifecycleStatus =
  "ACTIVE" | "EXPIRED" | "REVOKED" | "DISCONNECTED" | "ERASED";

export interface CredentialInspection {
  readonly provider: ReadOnlyProvider;
  readonly status: CredentialLifecycleStatus;
  readonly grantedScopes: readonly string[];
  readonly expiresAt?: string;
  readonly revokedAt?: string;
  readonly refreshable: boolean;
  readonly revision: number;
}

export interface CredentialLifecycleReceipt {
  readonly provider: ReadOnlyProvider;
  readonly status: "DISCONNECTED_AND_ERASED" | "ALREADY_ERASED";
  readonly revokedAt: string;
  readonly secretMaterialReturned: false;
}

/**
 * Server-only secret boundary. Implementations may resolve and refresh real
 * tokens internally, but connectors and callers receive metadata only.
 */
export interface ProviderCredentialVault {
  inspect(input: {
    readonly provider: ReadOnlyProvider;
    readonly credentialReference: OpaqueCredentialReference;
  }): Promise<CredentialInspection>;
  refresh(input: {
    readonly provider: ReadOnlyProvider;
    readonly credentialReference: OpaqueCredentialReference;
  }): Promise<CredentialInspection>;
  disconnect(input: {
    readonly provider: ReadOnlyProvider;
    readonly credentialReference: OpaqueCredentialReference;
  }): Promise<"DISCONNECTED" | "ALREADY_DISCONNECTED" | "ALREADY_ERASED">;
  erase(input: {
    readonly provider: ReadOnlyProvider;
    readonly credentialReference: OpaqueCredentialReference;
  }): Promise<"ERASED" | "ALREADY_ERASED">;
}

export type CredentialAuthorizationIssue =
  | "CREDENTIAL_REFERENCE_INVALID"
  | "CREDENTIAL_PROVIDER_MISMATCH"
  | "CREDENTIAL_EXPIRED"
  | "CREDENTIAL_REVOKED"
  | "CREDENTIAL_DISCONNECTED"
  | "CREDENTIAL_ERASED"
  | "CREDENTIAL_EVIDENCE_INVALID"
  | "CREDENTIAL_REFRESH_FAILED"
  | "CREDENTIAL_VAULT_UNAVAILABLE"
  | "CREDENTIAL_SCOPE_POLICY_VIOLATION";

export interface CredentialAuthorizationResult {
  readonly status: "AUTHORIZED" | "BLOCKED";
  readonly provider: ReadOnlyProvider;
  readonly refreshed: boolean;
  readonly inspection?: CredentialInspection;
  readonly issues: readonly CredentialAuthorizationIssue[];
  readonly providerWritesAuthorized: false;
}

function uniqueSorted<T extends string>(values: readonly T[]): readonly T[] {
  return [...new Set(values)].sort((left, right) => left.localeCompare(right));
}

function parseTimestamp(value: string | undefined): number | null {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function lifecycleIssue(status: CredentialLifecycleStatus): CredentialAuthorizationIssue | null {
  if (status === "EXPIRED") return "CREDENTIAL_EXPIRED";
  if (status === "REVOKED") return "CREDENTIAL_REVOKED";
  if (status === "DISCONNECTED") return "CREDENTIAL_DISCONNECTED";
  if (status === "ERASED") return "CREDENTIAL_ERASED";
  return null;
}

function inspectionIsSafe(value: CredentialInspection): boolean {
  return (
    readOnlyProviderValues.includes(value.provider) &&
    ["ACTIVE", "EXPIRED", "REVOKED", "DISCONNECTED", "ERASED"].includes(value.status) &&
    Array.isArray(value.grantedScopes) &&
    value.grantedScopes.every(
      (scope) => typeof scope === "string" && /^[A-Za-z0-9.:/_-]{1,200}$/u.test(scope),
    ) &&
    typeof value.refreshable === "boolean" &&
    Number.isInteger(value.revision) &&
    value.revision >= 0
  );
}

export function createReadOnlyCredentialBroker(input: {
  readonly vault: ProviderCredentialVault;
  readonly now: () => Date;
  readonly refreshWindowMs?: number;
}) {
  const refreshWindowMs = input.refreshWindowMs ?? 5 * 60 * 1000;
  if (!Number.isInteger(refreshWindowMs) || refreshWindowMs < 0 || refreshWindowMs > 86_400_000) {
    throw new Error("Credential refresh window must be between zero and one day.");
  }

  async function authorize(request: {
    readonly provider: ReadOnlyProvider;
    readonly credentialReference: OpaqueCredentialReference;
  }): Promise<CredentialAuthorizationResult> {
    if (!isStrictOpaqueCredentialReference(request.credentialReference)) {
      return {
        status: "BLOCKED",
        provider: request.provider,
        refreshed: false,
        issues: ["CREDENTIAL_REFERENCE_INVALID"],
        providerWritesAuthorized: false,
      };
    }

    let inspection: CredentialInspection;
    try {
      inspection = await input.vault.inspect(request);
    } catch {
      return {
        status: "BLOCKED",
        provider: request.provider,
        refreshed: false,
        issues: ["CREDENTIAL_VAULT_UNAVAILABLE"],
        providerWritesAuthorized: false,
      };
    }
    if (!inspectionIsSafe(inspection)) {
      return {
        status: "BLOCKED",
        provider: request.provider,
        refreshed: false,
        issues: ["CREDENTIAL_EVIDENCE_INVALID"],
        providerWritesAuthorized: false,
      };
    }
    if (inspection.provider !== request.provider) {
      return {
        status: "BLOCKED",
        provider: request.provider,
        refreshed: false,
        issues: ["CREDENTIAL_PROVIDER_MISMATCH"],
        providerWritesAuthorized: false,
      };
    }

    const now = input.now().getTime();
    const expiresAt = parseTimestamp(inspection.expiresAt);
    const refreshDue =
      inspection.status === "ACTIVE" &&
      inspection.refreshable &&
      expiresAt !== null &&
      expiresAt <= now + refreshWindowMs;
    let refreshed = false;
    let refreshFailed = false;
    if (refreshDue) {
      try {
        const previousInspection = inspection;
        inspection = await input.vault.refresh(request);
        if (
          inspectionIsSafe(inspection) &&
          inspection.provider === previousInspection.provider &&
          inspection.revision > previousInspection.revision
        ) {
          refreshed = true;
        } else refreshFailed = true;
      } catch {
        refreshFailed = true;
      }
    }

    const issues: CredentialAuthorizationIssue[] = [];
    if (!Number.isFinite(now)) issues.push("CREDENTIAL_EVIDENCE_INVALID");
    const currentExpiresAt = parseTimestamp(inspection.expiresAt);
    const revokedAt = parseTimestamp(inspection.revokedAt);
    if (
      (inspection.expiresAt && currentExpiresAt === null) ||
      (inspection.revokedAt && revokedAt === null)
    ) {
      issues.push("CREDENTIAL_EVIDENCE_INVALID");
    }
    if (inspection.status === "ACTIVE" && inspection.expiresAt === undefined) {
      issues.push("CREDENTIAL_EVIDENCE_INVALID");
    }
    if (refreshFailed) issues.push("CREDENTIAL_REFRESH_FAILED");
    if (inspection.provider !== request.provider) issues.push("CREDENTIAL_PROVIDER_MISMATCH");
    const lifecycle = lifecycleIssue(inspection.status);
    if (lifecycle) issues.push(lifecycle);
    if (currentExpiresAt !== null && currentExpiresAt <= now) issues.push("CREDENTIAL_EXPIRED");
    if (revokedAt !== null && revokedAt <= now) issues.push("CREDENTIAL_REVOKED");
    if (
      JSON.stringify(uniqueSorted(inspection.grantedScopes)) !==
      JSON.stringify(readOnlyProviderRequiredScopes[request.provider])
    ) {
      issues.push("CREDENTIAL_SCOPE_POLICY_VIOLATION");
    }

    return {
      status: issues.length === 0 ? "AUTHORIZED" : "BLOCKED",
      provider: request.provider,
      refreshed,
      inspection: {
        ...inspection,
        grantedScopes: uniqueSorted(inspection.grantedScopes),
      },
      issues: uniqueSorted(issues),
      providerWritesAuthorized: false,
    };
  }

  async function disconnectAndErase(request: {
    readonly provider: ReadOnlyProvider;
    readonly credentialReference: OpaqueCredentialReference;
  }): Promise<CredentialLifecycleReceipt> {
    if (!isStrictOpaqueCredentialReference(request.credentialReference)) {
      throw new Error("Credential lifecycle requires a strict opaque reference.");
    }
    let disconnected: "DISCONNECTED" | "ALREADY_DISCONNECTED" | "ALREADY_ERASED" | null = null;
    let erased: "ERASED" | "ALREADY_ERASED" | null = null;
    let lifecycleFailed = false;
    try {
      disconnected = await input.vault.disconnect(request);
    } catch {
      lifecycleFailed = true;
    }
    try {
      erased = await input.vault.erase(request);
    } catch {
      lifecycleFailed = true;
    }
    if (lifecycleFailed || disconnected === null || erased === null) {
      throw new Error("Credential lifecycle operation did not complete.");
    }
    return {
      provider: request.provider,
      status:
        disconnected === "ALREADY_ERASED" && erased === "ALREADY_ERASED"
          ? "ALREADY_ERASED"
          : "DISCONNECTED_AND_ERASED",
      revokedAt: input.now().toISOString(),
      secretMaterialReturned: false,
    };
  }

  return Object.freeze({ authorize, disconnectAndErase });
}

export type ReadOnlyCredentialBroker = ReturnType<typeof createReadOnlyCredentialBroker>;
