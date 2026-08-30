# Synthetic Measurement Providers

These fixtures simulate three provider families without live accounts or network calls:

- `product-analytics.ts`: behavioral product events;
- `billing.ts`: revenue, corrections, refunds, and multi-currency financial entries;
- `ad-cost.ts`: paid-media cost entries and provider reconciliation.

`synthetic-provider.ts` supplies deterministic local responses for every conformance scenario. The
fake secret sentinel exists only to prove that normalization and captured logs redact sensitive
values; it is not a credential and grants no access.
