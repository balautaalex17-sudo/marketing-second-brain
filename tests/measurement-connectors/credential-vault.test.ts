import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  createReadOnlyCredentialBroker,
  type CredentialInspection,
  type ProviderCredentialVault,
} from "../../lib/measurement/connectors/credential-vault";
import type { OpaqueCredentialReference } from "../../lib/measurement/connectors/contracts";

const reference: OpaqueCredentialReference = {
  kind: "OPAQUE_REFERENCE",
  referenceId: "credential-ref://measurement/ga4-connection-1",
};

function vaultFixture(initial: CredentialInspection) {
  let inspection = initial;
  let refreshes = 0;
  let disconnected = false;
  let erased = false;
  const vault: ProviderCredentialVault = {
    async inspect() {
      return inspection;
    },
    async refresh() {
      refreshes += 1;
      inspection = {
        ...inspection,
        status: "ACTIVE",
        expiresAt: "2026-09-02T22:00:00.000Z",
        revision: inspection.revision + 1,
      };
      return inspection;
    },
    async disconnect() {
      if (erased) return "ALREADY_ERASED";
      if (disconnected) return "ALREADY_DISCONNECTED";
      disconnected = true;
      return "DISCONNECTED";
    },
    async erase() {
      if (erased) return "ALREADY_ERASED";
      erased = true;
      return "ERASED";
    },
  };
  return { vault, refreshes: () => refreshes };
}

describe("read-only credential vault boundary", () => {
  it("refreshes near-expiry credentials and returns metadata without token material", async () => {
    const fixture = vaultFixture({
      provider: "GA4",
      status: "ACTIVE",
      grantedScopes: ["https://www.googleapis.com/auth/analytics.readonly"],
      expiresAt: "2026-09-02T20:03:00.000Z",
      refreshable: true,
      revision: 1,
    });
    const broker = createReadOnlyCredentialBroker({
      vault: fixture.vault,
      now: () => new Date("2026-09-02T20:00:00.000Z"),
    });

    const result = await broker.authorize({
      provider: "GA4",
      credentialReference: reference,
    });

    expect(result.status).toBe("AUTHORIZED");
    expect(result.refreshed).toBe(true);
    expect(result.providerWritesAuthorized).toBe(false);
    expect(fixture.refreshes()).toBe(1);
    expect(JSON.stringify(result)).not.toMatch(/access[_-]?token|refresh[_-]?token|bearer/i);
  });

  it("fails closed for permission loss and lifecycle revocation", async () => {
    const fixture = vaultFixture({
      provider: "META",
      status: "REVOKED",
      grantedScopes: ["ads_read"],
      refreshable: false,
      revision: 4,
    });
    const broker = createReadOnlyCredentialBroker({
      vault: fixture.vault,
      now: () => new Date("2026-09-02T20:00:00.000Z"),
    });

    const result = await broker.authorize({
      provider: "META",
      credentialReference: reference,
    });

    expect(result.status).toBe("BLOCKED");
    expect(result.issues).toEqual(["CREDENTIAL_REVOKED"]);
  });

  it("blocks stale or revoked metadata even when a vault labels it active", async () => {
    const fixture = vaultFixture({
      provider: "GA4",
      status: "ACTIVE",
      grantedScopes: ["https://www.googleapis.com/auth/analytics.readonly"],
      expiresAt: "2026-09-02T19:59:00.000Z",
      revokedAt: "2026-09-02T19:58:00.000Z",
      refreshable: false,
      revision: 2,
    });
    const broker = createReadOnlyCredentialBroker({
      vault: fixture.vault,
      now: () => new Date("2026-09-02T20:00:00.000Z"),
    });

    const result = await broker.authorize({
      provider: "GA4",
      credentialReference: reference,
    });

    expect(result.status).toBe("BLOCKED");
    expect(result.issues).toEqual(["CREDENTIAL_EXPIRED", "CREDENTIAL_REVOKED"]);
  });

  it("collapses vault failures into a fixed fail-closed result", async () => {
    const fixture = vaultFixture({
      provider: "GA4",
      status: "ACTIVE",
      grantedScopes: ["https://www.googleapis.com/auth/analytics.readonly"],
      refreshable: false,
      revision: 1,
    });
    fixture.vault.inspect = async () => {
      throw new Error("synthetic secret-shaped provider outage");
    };
    const broker = createReadOnlyCredentialBroker({
      vault: fixture.vault,
      now: () => new Date("2026-09-02T20:00:00.000Z"),
    });

    const result = await broker.authorize({
      provider: "GA4",
      credentialReference: reference,
    });

    expect(result).toMatchObject({
      status: "BLOCKED",
      issues: ["CREDENTIAL_VAULT_UNAVAILABLE"],
    });
    expect(JSON.stringify(result)).not.toContain("synthetic secret-shaped provider outage");
  });

  it("rechecks provider identity after refresh", async () => {
    const fixture = vaultFixture({
      provider: "GA4",
      status: "ACTIVE",
      grantedScopes: ["https://www.googleapis.com/auth/analytics.readonly"],
      expiresAt: "2026-09-02T20:03:00.000Z",
      refreshable: true,
      revision: 1,
    });
    fixture.vault.refresh = async () => ({
      provider: "META",
      status: "ACTIVE",
      grantedScopes: ["https://www.googleapis.com/auth/analytics.readonly"],
      expiresAt: "2026-09-02T22:00:00.000Z",
      refreshable: true,
      revision: 2,
    });
    const broker = createReadOnlyCredentialBroker({
      vault: fixture.vault,
      now: () => new Date("2026-09-02T20:00:00.000Z"),
    });

    const result = await broker.authorize({ provider: "GA4", credentialReference: reference });

    expect(result.status).toBe("BLOCKED");
    expect(result.issues).toContain("CREDENTIAL_PROVIDER_MISMATCH");
  });

  it("blocks missing expiry and non-monotonic refresh revisions", async () => {
    const missingExpiry = vaultFixture({
      provider: "GA4",
      status: "ACTIVE",
      grantedScopes: ["https://www.googleapis.com/auth/analytics.readonly"],
      refreshable: false,
      revision: 1,
    });
    const broker = createReadOnlyCredentialBroker({
      vault: missingExpiry.vault,
      now: () => new Date("2026-09-02T20:00:00.000Z"),
    });
    await expect(
      broker.authorize({ provider: "GA4", credentialReference: reference }),
    ).resolves.toMatchObject({
      status: "BLOCKED",
      issues: ["CREDENTIAL_EVIDENCE_INVALID"],
    });

    const staleRefresh = vaultFixture({
      provider: "GA4",
      status: "ACTIVE",
      grantedScopes: ["https://www.googleapis.com/auth/analytics.readonly"],
      expiresAt: "2026-09-02T20:03:00.000Z",
      refreshable: true,
      revision: 5,
    });
    staleRefresh.vault.refresh = async () => ({
      provider: "GA4",
      status: "ACTIVE",
      grantedScopes: ["https://www.googleapis.com/auth/analytics.readonly"],
      expiresAt: "2026-09-02T22:00:00.000Z",
      refreshable: true,
      revision: 5,
    });
    const staleBroker = createReadOnlyCredentialBroker({
      vault: staleRefresh.vault,
      now: () => new Date("2026-09-02T20:00:00.000Z"),
    });
    await expect(
      staleBroker.authorize({ provider: "GA4", credentialReference: reference }),
    ).resolves.toMatchObject({
      status: "BLOCKED",
      refreshed: false,
      issues: ["CREDENTIAL_REFRESH_FAILED"],
    });
  });

  it("disconnects and erases idempotently without returning a credential reference", async () => {
    const fixture = vaultFixture({
      provider: "STRIPE",
      status: "ACTIVE",
      grantedScopes: ["charges.read", "refunds.read"],
      refreshable: false,
      revision: 1,
    });
    const broker = createReadOnlyCredentialBroker({
      vault: fixture.vault,
      now: () => new Date("2026-09-02T20:00:00.000Z"),
    });

    const first = await broker.disconnectAndErase({
      provider: "STRIPE",
      credentialReference: reference,
    });
    const replay = await broker.disconnectAndErase({
      provider: "STRIPE",
      credentialReference: reference,
    });

    expect(first.status).toBe("DISCONNECTED_AND_ERASED");
    expect(replay.status).toBe("ALREADY_ERASED");
    expect(JSON.stringify(first)).not.toContain(reference.referenceId);
    expect(first.secretMaterialReturned).toBe(false);
  });

  it("attempts erasure even when provider disconnect fails", async () => {
    const fixture = vaultFixture({
      provider: "STRIPE",
      status: "ACTIVE",
      grantedScopes: ["read_only"],
      refreshable: false,
      revision: 1,
    });
    const erase = vi.spyOn(fixture.vault, "erase");
    fixture.vault.disconnect = async () => {
      throw new Error("synthetic provider disconnect secret");
    };
    const broker = createReadOnlyCredentialBroker({
      vault: fixture.vault,
      now: () => new Date("2026-09-02T20:00:00.000Z"),
    });

    await expect(
      broker.disconnectAndErase({ provider: "STRIPE", credentialReference: reference }),
    ).rejects.toThrow("Credential lifecycle operation did not complete.");
    expect(erase).toHaveBeenCalledOnce();
  });
});
