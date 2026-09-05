import { sha256Canonical } from "../snapshot";

import { ConnectorFetchError, type ConnectorFetchPage } from "./contracts";

const MAX_TRUSTED_PAGES_PER_RUN = 5_000;

/**
 * Binds normalization to pages actually returned by this connector instance.
 * The digest also makes a copied or mutated provider page fail closed.
 */
export class ConnectorTrustedPageRegistry<TRawRecord> {
  private readonly digests = new Set<string>();

  trust(page: ConnectorFetchPage<TRawRecord>): ConnectorFetchPage<TRawRecord> {
    if (this.digests.size >= MAX_TRUSTED_PAGES_PER_RUN) {
      throw new ConnectorFetchError({
        code: "PROVIDER_ERROR",
        message: "Connector trusted-page capacity was exceeded.",
        retryable: false,
      });
    }
    this.digests.add(sha256Canonical(page));
    return page;
  }

  assertTrusted(page: ConnectorFetchPage<TRawRecord>): void {
    if (!this.digests.has(sha256Canonical(page))) {
      throw new ConnectorFetchError({
        code: "PROVIDER_ERROR",
        message: "Connector page lacks transport-bound runtime authority.",
        retryable: false,
      });
    }
  }

  reset(): void {
    this.digests.clear();
  }
}
