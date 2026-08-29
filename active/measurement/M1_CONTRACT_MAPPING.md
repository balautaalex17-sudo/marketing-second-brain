# Measurement M1 Contract Mapping

## Status and authority

This mapping freezes how the accepted Measurement M0 contract becomes the minimum PostgreSQL
persistence foundation. PostgreSQL is authoritative for persisted M1 state. The M0 TypeScript
schemas remain the semantic validator for provider-neutral manual input; database constraints and
governed functions independently enforce authority, tenancy, lineage, idempotency, and immutable
history.

M1 does not add live providers, Product Brain integration, diagnosis, experiments, or actions.

## Classification

| M0 concept | M1 classification | Authoritative or staging object | Mapping rule |
| --- | --- | --- | --- |
| Behavioral event | Authoritative database table | `measurement_events` | One accepted observation per UUID. Event and receipt time, source identity, approved event-definition version, hashed subject identifiers, provider identity, idempotency, properties, and append-only lineage stay explicit. |
| Financial entry | Authoritative database table | `measurement_financial_entries` | Stored separately from events. Amount is positive minor units and direction comes from the entry kind. Refunds and reversals are linked records; they never delete the original. Unknown costs are absent, never zero. |
| Event definition | Authoritative database table | `measurement_event_definitions` | Business-specific, versioned mappings from source/provider labels to canonical behavioral event names. Drafts may be submitted by editors; only owner/admin approval makes a version usable. |
| Metric definition | Authoritative database table | `measurement_metric_definitions` | Business-specific, versioned rules. Typed columns hold identity, version, status, effective period, currency, and approval; bounded JSONB holds metric-specific numerator, denominator, filters, cohort, window, and policy subsets. |
| Identity definition/link | Authoritative database table | `measurement_identity_links` | Each row records one hashed business-scoped identifier and its explicit resolution state, method, validity, source, confidence, version, and optional resolved subject/customer/account. Similar-looking values never auto-merge. |
| Attribution claim | Authoritative derived-claim table | `measurement_attribution_claims` | A versioned, non-causal claim that must reference an independently persisted event or financial outcome in the same tenant and business. Several models may coexist. Incrementality and causal authority are not fields. |
| Source watermark | Authoritative database table | `measurement_source_watermarks` | Append-only source/version completeness statements pin event-time, received-time, last successful import, known delay/gaps, and status. New late data creates a later watermark, never a mutation of a frozen snapshot. |
| Financial coverage | Authoritative database table | `measurement_financial_coverage` | Append-only declarations per definition/version/category. Coverage is `COMPLETE`, `PARTIAL`, `UNAVAILABLE`, or `UNKNOWN`; missing categories remain explicit. |
| Quality assessment | Authoritative derived result | `measurement_quality_assessments` | Created only by a deterministic governed operation from canonical records, definitions, identity state, watermarks, and coverage. Stores issues and per-use eligibility, not a general “good data” boolean. |
| Measurement snapshot | Authoritative immutable table | `measurement_snapshots` | Pins ordered IDs and SHA-256 hashes for events, finance, definitions, identity, watermarks, coverage, and quality. Revision 1 has no predecessor; later revisions replace a same-business snapshot. Update/delete are prohibited. |
| Manual import run | Authoritative workflow table | `measurement_import_runs` | Actor-bound, business-scoped workflow with input hash, format, row-isolated atomicity policy, status, counts, idempotency key, and commit audit metadata. A committed run cannot reopen. |
| Manual import row | Staging-only table | `measurement_staging_records` | Holds bounded normalized provider-neutral records, input hashes, row numbers, validation outcome, error code/message, duplicate classification, and optional canonical target. Raw secrets and unnecessary PII are not stored. |
| Correction | Authoritative linked record | `measurement_events` or `measurement_financial_entries` | A new same-class row uses `lineage_kind = CORRECTION` and `lineage_target_id`; the target must share tenant and business. The original remains immutable. |
| Reversal/refund | Authoritative linked financial record, or event reversal where semantically valid | `measurement_financial_entries` or `measurement_events` | A new row uses `lineage_kind = REVERSAL` or `REFUND` plus `lineage_target_id`. Refund entries target an existing same-business financial entry and preserve it. |
| Supersession | Authoritative linked record/version | Canonical record tables, definition tables, attribution claims, watermarks, coverage, or snapshots | Canonical records use `lineage_kind = SUPERSESSION`; definitions and claims use explicit predecessor IDs. Append-only existing-target links make canonical lineage cycles structurally impossible, while governed approval permits only one active definition version. |

## Derived and recomputable objects

The following are recomputable and are not separate sources of truth:

- current active definition selection from approved versions and effective periods;
- exact/potential duplicate classification from source identity, provider record ID, canonical
  idempotency key, input hash, and lineage;
- contribution margin, CAC, CPA, LTV, refund rate, and payback-period values from approved metric
  definitions plus canonical financial entries and adequate coverage;
- per-use quality eligibility from database rules aligned with the accepted M0 affected-use semantics;
- current identity projection from versioned identity-link states;
- latest snapshot projection from immutable snapshot revision lineage.

Persisted quality assessments and snapshots are immutable evidence of a particular evaluation. They
may be recomputed for verification, but recomputation creates a new assessment or snapshot rather
than changing history.

## Intentionally deferred objects

- provider-specific raw tables or one table per event name;
- live Meta, Google, GA4, Stripe, TikTok, CRM, billing, or other connector state;
- connector credentials, OAuth tokens, provider trust, or worker mutation authority;
- Product Brain measurement bridge;
- Growth Diagnostician conclusions or bottleneck claims;
- Experiment Ledger entities or causal experiment conclusions;
- cross-business identity or cross-account learning;
- marketing actions, recommendations, budgets, approvals for execution, or action enablement.

## M0 compatibility notes

M0 names broad financial kinds (`COST`, `FEE`, `CREDIT`, `CHARGEBACK`). M1 preserves those inputs
and also stores the more precise M1 kinds (`AD_SPEND`, `PROCESSING_FEE`, `VARIABLE_COST`,
`FULFILMENT_COST`, `DISCOUNT`, `OTHER_COST`) when a reviewed manual mapping supplies them. This is
an additive persistence vocabulary, not a reinterpretation of existing M0 records.

M0 defines activation, retention, qualified lead, purchase, revenue, cost, CAC, LTV, and
contribution margin. M1 additionally permits CPA, refund-rate, and payback-period definitions as
new governed definition kinds. Their values remain derived and cannot be imported as behavioral
truth.

M0 identity values may be raw in transient adapter output. M1 persistence hashes identifiers before
staging or canonical storage unless a raw value is explicitly necessary and separately authorized;
the M1 foundation provides no such raw-value authorization.

## Authority boundary

Authenticated clients receive no direct insert, update, or delete privilege on canonical events,
financial entries, attribution claims, quality assessments, coverage declarations, watermarks, or
snapshots. Narrow functions derive `auth.uid()`, derive `tenant_id` from `businesses`, verify active
business membership through `is_business_member(...)` / `has_business_role(...)`, validate bounded
inputs, lock workflow rows for concurrent idempotency, and write `audit_logs`.

Editors may create an actor-bound import, stage normalized untrusted rows, inspect their own row
errors, and submit definition drafts. Owner/admin actors approve definition versions and commit
eligible imports. No caller field can assert tenant authority, approval, canonical status, trusted
source status, quality success, verified outcome, causality, or incrementality.
