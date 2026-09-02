# Read-only provider verification v2

Date: 2026-09-02

## Verdict

GA4, Stripe, and Meta now have server-only, sandbox-ready HTTP transports and a fail-closed
credential/OAuth boundary. The source and injected-network tests pass, but no live provider,
credential, tenant, or customer-data run was executed. This is an engineering candidate, not proof
of provider acceptance or production readiness.

## Implemented

- Opaque credential resolution with exact provider, scope, account, expiry, and revision checks.
- One-time OAuth callback state, HTTPS redirect binding, sandbox-only exchange, secret-vault writer,
  and a secret-free receipt.
- GA4 `runReport` POST with property binding, timeout, and typed 401/403/429/provider failures.
- Stripe GET list transport with account binding, pinned API version, `starting_after` pagination,
  and safe request/rate-limit headers.
- Meta GET transport with business binding, bounded fields/cursors/windows, and optional
  server-computed request proof.
- Explicit rejection of Stripe platform OAuth when exact read-only OAuth cannot be guaranteed.

## Verification executed

| Check                       | Result                     |
| --------------------------- | -------------------------- |
| Connector Vitest suite      | PASS, 6 files and 78 tests |
| TypeScript                  | PASS                       |
| Real provider network calls | NOT EXECUTED               |
| Real credentials            | NOT AVAILABLE              |
| Real customer data          | NOT USED                   |
| Provider writes             | DISABLED                   |
| Deployment                  | NOT EXECUTED               |

The HTTP tests use injected `fetch` implementations. They prove request construction, account and
scope enforcement, cursor handling, typed failures, and secret-free public receipts. They do not
prove external API availability, provider app review, token refresh, quota behavior, or schema
compatibility against a live sandbox.

## Residual blockers

1. Create approved provider sandbox apps and a reviewed production-grade secret store.
2. Run credential setup and read-only probes against non-customer sandbox accounts.
3. Capture provider receipts, pagination behavior, revocation, expiry, rate limiting, and schema
   drift without retaining secret or customer data.
4. Approve operational ownership, rotation, deletion, and incident procedures before production.

Authority remains read-only. No campaign, spend, billing, analytics, or account mutation path was
added.
