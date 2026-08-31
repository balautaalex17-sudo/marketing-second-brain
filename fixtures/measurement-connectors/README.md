# Synthetic Measurement Providers

These fixtures simulate three provider families without live accounts or network calls:

- `product-analytics.ts`: behavioral product events;
- `billing.ts`: revenue, corrections, refunds, and multi-currency financial entries;
- `ad-cost.ts`: paid-media cost entries and provider reconciliation.

The provider-specific fixtures use official-shaped response envelopes behind injected transports:

- `ga4.ts` covers a bounded GA4 Data API `runReport` read;
- `stripe.ts` covers bounded Stripe list reads for billing evidence;
- `providers/meta/` covers bounded Meta account, hierarchy, and daily-insights reads.

They never resolve a credential or call a provider.

`synthetic-provider.ts` supplies deterministic local responses for every conformance scenario. The
fake secret sentinel exists only to prove that normalization and captured logs redact sensitive
values; it is not a credential and grants no access.
