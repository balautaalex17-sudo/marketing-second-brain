# Measurement M1 Persistence

## Status

`MEASUREMENT_M1_PERSISTENCE_CANDIDATE_1` passed authorized nonproduction staging verification. It is
not production-deployed, production-approved, or production-ready. See the
[current release state](../release/CURRENT_RELEASE_STATE.md) for the complete evidence boundary.

## Model

M1 persists fourteen business-scoped private objects:

- import runs and staging records;
- event, metric, and identity definitions;
- canonical behavioral events and separate financial entries;
- identity links and non-causal attribution claims;
- source watermarks and financial coverage declarations;
- per-use quality assessments, immutable snapshots, and normalized snapshot records.

Every table uses a UUID primary key, carries `tenant_id` and `business_id`, and references the
business through the composite `(business_id, tenant_id)` key. This prevents a valid tenant ID from
being paired with a business that belongs to another tenant.

## Canonical history

Events and financial entries are append-only. Corrections, reversals, refunds, and supersessions use
typed `lineage_kind` plus `lineage_target_id`. Database checks require an already existing target in
the same tenant, business, and record class and reject self-reference. Because targets must already
exist and old rows cannot be updated, a new canonical lineage link cannot create a cycle.

The financial table stores positive minor-unit amounts as PostgreSQL `numeric`, not floating point.
Meaning comes from the typed entry kind and lineage. Hashed customer/account identities and optional
campaign/channel links stay attached to the entry. A refund appends a linked refund entry; it never
deletes or overwrites revenue.

Append-only protection applies to normal product operations. Candidate.6's owner-only
whole-business erasure is the sole deletion exception: Measurement triggers allow cascade deletion
only when the current transaction contains its matching private business/actor authorization.

## JSONB boundary

Typed columns hold authority, ownership, time, source identity, approval, lineage, amount,
currency, version, and status. Bounded JSONB is used only for provider-neutral properties,
metric-specific rules, issue arrays, and ordered snapshot references whose shapes vary by approved
definition type. Governed functions and table constraints validate these objects before they become
authoritative, including exchange-rate provenance and provider mapping constraints.

Approved event, metric, and identity definitions receive database-generated hashes and cannot have
their semantics overwritten. A change requires a new version that references the version it
supersedes.

## Deferred scope

There are no provider-specific tables, live connectors, Product Brain bridge, diagnostic
conclusions, experiment records, recommendations, or marketing-action controls in M1.
