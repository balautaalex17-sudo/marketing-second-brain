# Read-only provider verification v3

Date: 2026-09-03

## Verdict

The GA4, Stripe, and Meta packages remain synthetic, server-only engineering candidates. V3 closes
reproduced constructor and secret-resolver ownership, OAuth account-binding, refresh-replay, cursor, pagination-cycle,
typed-error, and quality-signal handoff gaps. No live provider, credential, tenant, customer-data,
canonical-write, or production run occurred.

## Deterministic fixes

- GA4 and Stripe are constructor-bound to one tenant, business, connection, and opaque credential
  reference; Stripe also pins the provider account ID. The secret resolver now receives and returns
  the same ownership tuple and provider account, and mismatches fail before network access.
- GA4, Stripe, and Meta deterministic M0 UUIDs include tenant and business scope, preventing equal provider
  records from colliding at the database's global primary key.
- GA4 malformed expiry/revocation evidence fails closed instead of being silently omitted.
- OAuth state pins the selected provider account and rejects a mismatched or already-expired
  exchange before credential storage.
- Server credential resolution requires future expiry evidence. Refresh results require a strictly
  increasing revision and unchanged provider identity.
- GA4 and Stripe reject stale cursor schema versions. Stripe rejects a non-advancing provider
  cursor and preserves already-typed transport failures.
- Governed import candidates preserve per-row provider quality signals beside staging IDs while
  keeping canonical write authority false.

## Verification executed

| Check                       | Result                     |
| --------------------------- | -------------------------- |
| Connector Vitest suite      | PASS, 6 files and 88 tests |
| TypeScript                  | PASS                       |
| Real provider network calls | NOT EXECUTED               |
| Real credentials            | NOT AVAILABLE              |
| Real customer data          | NOT USED                   |
| Provider writes             | DISABLED                   |
| Deployment                  | NOT EXECUTED               |

## Residual external gates

1. Create approved GA4, Stripe, and Meta sandbox apps/accounts and a reviewed durable secret store.
2. Run read-only identity, pagination, expiry, rotation, revocation, permission-loss, rate-limit,
   schema-drift, deletion, currency, time-zone, and late/corrected-event probes against those
   sandboxes.
3. Capture secret-free receipts and obtain human data-owner review.
4. Approve durable revocation retry/outbox handling and operational ownership before production.

Platform attribution remains non-causal evidence. Provider rows enter untrusted staging and the
Measurement quality boundary, never Product facts.
