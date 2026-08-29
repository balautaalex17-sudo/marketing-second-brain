# Measurement M1 Manual Import Flow

## Flow

```text
bounded JSON or CSV-shaped input
→ server-side M0 adapter
→ deterministic input and row hashes
→ actor-bound import run
→ row-isolated staging
→ database validation
→ owner/admin commit
→ canonical events and financial entries
→ quality assessment
→ optional immutable snapshot
```

The server preparation step reuses the M0 manual adapters. It replaces caller tenant/business
values with trusted service scope, hashes event and financial identity values, preserves optional
financial campaign/channel links, strips raw rejected rows, binds an approved event definition when
supplied by the trusted resolver, and produces bounded staging records. On staging, PostgreSQL
recomputes each accepted row's SHA-256 digest from the stored record and definition binding, so a
caller-provided row hash cannot become deduplication authority.

## Idempotency

An **idempotency key** identifies one actor's import request so a retry cannot count data twice. The
database combines actor, business, and key with the canonical input hash:

- same key and same hash returns the existing import;
- same key and different hash fails;
- concurrent commits lock the import and create at most one canonical record per source and
  idempotency identity;
- a committed import cannot reopen or produce a different result.

## Row isolation

One content-invalid row does not invalidate valid rows under the only supported M1 policy,
`ROW_ISOLATED`. Each staged row
keeps its row number, input hash, validation status, error code/message, duplicate classification,
and canonical target when committed. Rejected rows never enter canonical tables. A malformed batch
envelope, such as duplicate row numbers, rejects the staging call before row validation begins.

## Trust boundary

The caller cannot assert tenant authority, approval, canonical status, trusted source status,
quality success, verified outcome, causality, or incrementality. The database derives actor identity
from `auth.uid()`, derives the tenant from the business, and rechecks active business membership on
every governed operation.
