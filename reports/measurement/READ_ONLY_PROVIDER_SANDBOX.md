# Read-only Provider Sandbox Candidate

**Date:** 2026-08-31

**Status:** `SOURCE_CANDIDATE / SYNTHETIC_LOCAL_ONLY / LIVE_UNVERIFIED`

## Delivered adapters

| Measurement family | Provider adapter   | Read boundary                                                                          | Canonical authority |
| ------------------ | ------------------ | -------------------------------------------------------------------------------------- | ------------------- |
| Product analytics  | GA4 Data API       | one bounded, property-scoped `runReport` query                                         | none                |
| Billing            | Stripe             | bounded GET lists for charges, intents, invoices, refunds, disputes, and subscriptions | none                |
| Paid-media cost    | Meta Marketing API | bounded GET reads for account, campaign hierarchy, and daily ad-level spend            | none                |

Every adapter implements `measurement.connector.v1`, accepts an opaque credential reference, and
receives its provider transport as an injected dependency. The repository contains no access token,
refresh token, provider cookie, real account response, live network client, canonical write, retry
loop, campaign mutation, spend authority, or publishing authority.

## Synthetic verification

`npm run measurement:connectors:conformance` passed 4 files and 64 tests on 2026-08-31.

- The stable provider-neutral harness passed all 72 product-analytics, billing, and ad-cost case
  executions with zero failures or provider blocks.
- The GA4 fixture also ran the standard 24-case catalog: 17 applicable cases passed and 7 optional
  capabilities were explicitly unsupported.
- Stripe and Meta focused suites verified their production-shaped parsers and injected transports.
- The command's network guard reported no network calls. All evidence is deterministic and local.

| Boundary                          | Candidate evidence                                                                                                                      | Honest limitation                                                        |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| pagination and cursor persistence | all three adapters bind bounded cursors and checkpoints to connector and source identity                                                | no provider cursor was observed live                                     |
| exact replay and deduplication    | deterministic IDs and hashes; changed payloads become conflicts instead of overwrites                                                   | provider replay behavior is simulated                                    |
| time and timezone                 | GA4 preserves property timezone on date buckets; Stripe uses provider UTC epochs; Meta preserves account timezone and a reviewed offset | DST and late-data behavior need real sandbox windows                     |
| currency and refunds              | Stripe preserves source currency and append-only refund/dispute lineage; Meta converts decimal spend to exact minor units               | FX, fees, tax, and complete cost coverage remain unavailable             |
| tombstones and corrections        | provider-neutral harness proves the append-only boundary; unsupported provider surfaces do not declare these capabilities               | the selected polling APIs do not provide a complete deletion stream      |
| rate limits and `Retry-After`     | typed, externally visible failures; checkpoints do not advance and adapters never retry internally                                      | provider headers and quota behavior are not live-verified                |
| auth expiry and permission loss   | opaque-reference auth inspection blocks fetch before transport                                                                          | OAuth rotation, revocation, and re-consent are untested                  |
| schema drift and unknown enums    | pinned schemas fail closed; unknown values are isolated or rejected                                                                     | current provider schemas still require sandbox review                    |
| provider ID collisions            | connector and source identities participate in staging and dedupe keys; the neutral collision case passes                               | real multi-account collision evidence is absent                          |
| watermarks and reconciliation     | occurrence/receipt horizons remain distinct; disagreements stay unresolved and block governed use                                       | provider completeness totals need live validation                        |
| tenant and business scope         | trusted connector context replaces provider-supplied scope                                                                              | database RLS and connection ownership are outside this source-only track |
| secret redaction                  | unsafe fields, raw errors, credential-shaped values, and secret sentinels are rejected or discarded                                     | a real vault integration and incident drill are pending                  |

## Live blockers

### Shared

1. Approve a nonproduction account, data owner, retention policy, and tenant-bound connection record.
2. Resolve credentials through an approved vault while exposing only the opaque reference.
3. Verify access loss, expiry, rotation, rate limits, schema drift, pagination, watermarks, erasure,
   and reconciliation against live sandboxes.
4. Wire monitored orchestration outside the adapters. Any retry must remain bounded and preserve the
   original typed error and `Retry-After` evidence.
5. Run M0/M1 quality, RLS, privacy, security, finance, and release-owner gates before governed
   import. Canonical writes and external actions remain separately unauthorized.

### Provider-specific

- GA4: create or approve a Google Cloud project and OAuth consent screen, configure the callback,
  grant exact `analytics.readonly`, bind an approved property, and validate reporting caveats.
- Stripe: approve a test account and restricted read-only key or Connect OAuth flow, callback if
  OAuth is selected, pinned API version, balance-transaction/tax/fee coverage, and refund linkage.
- Meta: complete app review for `ads_read`, configure the OAuth callback, approve a test ad account,
  pin a currently supported API version and fields, and validate account currency/timezone windows.

These blockers are not passing evidence. No provider sandbox, callback, app review, credential,
database import, production deployment, or live customer flow was exercised by this candidate.
