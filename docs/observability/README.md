# Operational Observability v2 candidate

## Status

This is a provider-neutral, source-wired candidate for the modular monolith. It defines privacy-safe
operational events, deterministic status projections, a no-op-by-default transport boundary,
bounded in-memory and durable local/test transports, dashboard-ready views, and candidate SLO and
alert calculations. Narrow injectable hooks cover Product, Measurement, Decision, Diagnosis,
experiment drafts, Ledger, connector, access-denial, retry, and erasure boundaries. It does not
select an external telemetry vendor, persist production events, add a hosted dashboard, dispatch
notifications, or activate a production transport.

## Contract boundary

An operational event contains only:

- a generated event alias and timestamp;
- an optional opaque correlation alias;
- an optional keyed scope alias for within-tenant operational grouping;
- controlled enums, stable uppercase reason codes, nonnegative counts, durations, and SHA-256
  hashes;
- one controlled lifecycle stage and positive attempt number;
- controlled version references, source artifact hashes, and HMAC-derived quality-reference hashes;
- the fixed classification `INTERNAL_OPERATIONAL_METADATA`.

The contract has no generic metadata bag and no free-form error-message field. Every event is a
strict Zod object, so unknown fields fail before transport.

| Event                  | Safe projection                                                            |
| ---------------------- | -------------------------------------------------------------------------- |
| `WEBSITE_INGESTION`    | queue/run/lease/terminal status, page and candidate counts, lag, retries   |
| `MEASUREMENT_IMPORT`   | M1 lifecycle status and bounded row outcome counts                         |
| `CONTEXT_BUILD`        | success/block/failure, duration, included/omitted counts, route state      |
| `ROUTE_PLAN_MISMATCH`  | rejected mismatch dimensions and route-plan hashes only                    |
| `QUALITY_BLOCKER`      | affected use, eligibility state, stable issue codes                        |
| `SNAPSHOT`             | creation/verification/reproducibility status, revision, record count       |
| `DIAGNOSTICIAN`        | diagnosis status and explicit bad-data-blocked flag                        |
| `EXPERIMENT_DRAFT`     | draft creation/block/persistence status and bounded candidate count        |
| `LEDGER_TRANSITION`    | from/to state and applied/rejected result                                  |
| `CONNECTOR_HEALTH`     | authentication, rate-limit, drift, watermark, and reconciliation states    |
| `QUEUE_WORKER`         | lag, retry, completion, exhaustion, and blocking states                    |
| `TENANT_ACCESS_DENIAL` | boundary, attempted operation, and stable denial code with no scope alias  |
| `DATA_ERASURE`         | start/success/denial/failure, bounded deleted count, and receipt retention |

## Privacy and classification rules

Raw website HTML, page bodies, URLs, queries, prompts, provider payloads, canonical Measurement
rows, customer records, identities, direct tenant/business/user/actor IDs, source identities,
credentials, secrets, cookies, authorization headers, contact data, IP addresses, and free-form
error messages are forbidden.

Privacy is enforced in three layers:

1. The recursive field classifier rejects forbidden key classes before schema parsing.
2. Strict event schemas admit only controlled fields and bound their formats and sizes.
3. The emitter validates before invoking its injected transport. A rejected event never reaches
   the transport.

`redactRejectedOperationalInput` exists only to make local validation diagnostics safer. Redaction
does not turn rejected input into a valid event. Callers should log only
`summarizeOperationalRejection`, which contains issue counts and stable validation codes.

The compatibility JSON logger now redacts its raw request, tenant, and user identifiers at write
time, redacts private-payload keys inside metadata, replaces non-code messages with a fixed label,
and records exception type instead of exception text. New operational integrations must use the v1
event contract rather than the compatibility metadata bag.

### Scope aliases

`createOperationalScopeAlias` derives `obs_scope_<32 hex>` with HMAC-SHA-256 from a caller-managed
key plus tenant and business IDs. The key must contain at least 32 characters and must remain in an
approved server-only secret path. Raw IDs and the key must never be added to events. Scope aliases
are forbidden on cross-tenant denial events so neither side of an attempted boundary crossing is
identified in telemetry.

`createOperationalReporter` uses the same server-only HMAC boundary to derive a stable correlation
alias from an in-process operation reference and to hash quality-assessment IDs. The raw operation,
tenant, business, and quality references never reach `OperationalEmitter`. Feature reporting is
best-effort: a rejected or unavailable telemetry transport cannot change the owning business
operation's result.

## Transport

`createOperationalEmitter()` uses an injectable `OperationalTransport`. Its default is a no-op, so
adding the library cannot cause a network call or disclose data. A future backend adapter must be
server-only, retain the exact validation boundary, apply retention and access controls, and pass the
same privacy tests before activation.

Feature services accept an optional `OperationalReporter`. Their normal production entry points use
the no-op reporter until a reviewed server-only alias key and approved transport are injected. This
means source wiring is present without claiming that runtime collection exists.

`createBoundedLocalOperationalTransport` is explicitly `LOCAL_DEV_ONLY`. It prunes events by both
age and count, stores only already-validated operational events, and reports
`productionPersistence: false`. It is evidence for retention mechanics, not a production sink.

`createDurableLocalOperationalStore` is a server-only JSONL backend for local and test evidence. It
serializes concurrent operations, validates every event again before persistence, reloads after a
process restart, caps retention at 30 days and 100,000 events, and requires one of four controlled
review roles for reads. Only `PRIVACY_REVIEWER` can delete a pseudonymous scope. It also reports
`productionPersistence: false`; file-backed local storage is not an approved production telemetry
system.

```ts
const emitter = createOperationalEmitter({ transport: approvedServerTransport });

await emitter.emit(
  projectContextBuildStatus({
    status: "SUCCEEDED",
    durationMs: 42,
    includedRecordCount: 8,
    omittedRecordCount: 2,
    routePlanState: "MATCHED",
  }),
);
```

## Deterministic SLO calculations

An SLO is a numeric reliability target. v1 uses integer parts per million (PPM), compares integer
cross-products, and never uses rounded floating-point values to decide pass/fail. Missing observation
coverage returns `NO_DATA`, not `MET`.

| SLO                              | Formula                                                   | Candidate target     |
| -------------------------------- | --------------------------------------------------------- | -------------------- |
| Context-build success            | successful terminal builds / terminal builds              | at least 990,000 PPM |
| Measurement import failure       | failed imports / committed or failed imports              | at most 50,000 PPM   |
| Stale source                     | stale watermarks / observed connector watermarks          | at most 50,000 PPM   |
| Worker retry                     | terminal worker runs with retries / terminal worker runs  | at most 100,000 PPM  |
| Snapshot reproducibility failure | failed hash checks / snapshot hash checks                 | 0 PPM                |
| Cross-tenant denial              | explicit cross-tenant codes with authorization coverage   | count 0              |
| Diagnosis bad-data block         | explicit bad-data-blocked diagnoses / diagnoses attempted | at most 100,000 PPM  |

These thresholds are candidate alert settings, not empirically validated product facts. A release
owner and data owner must approve production targets. Ordinary authentication or authorization
denials are not counted as cross-tenant attempts. Integrations must emit one terminal event per
operation and one connector-health observation per source per evaluation window; otherwise lifecycle
duplicates would distort ratios.

Lifecycle-start events are deliberately excluded from terminal SLO denominators.

## Dashboard-ready views and alerts

`buildOperationalDashboard` produces ten deterministic views: ingestion failures, provider health,
Measurement blockers, stale snapshots, context failures, diagnosis status, experiment drafts,
Ledger transition failures, database RLS denials, and erasure failures. It evaluates the candidate
SLOs from the same validated events and creates `ALERT_READY` records for breaches. Those records
always state `notificationDispatched: false`; alert delivery, escalation ownership, and a hosted
dashboard remain unimplemented.

The Diagnostician projection counts these statuses as bad-data blockers:
`NEEDS_TRACKING_FIX`, `NEEDS_DEFINITION`, `BUSINESS_EVIDENCE_CONFLICT`,
`MEASUREMENT_WINDOW_INCOMPLETE`, and `ECONOMICS_UNAVAILABLE`. `NEEDS_MORE_DATA` and
`NEEDS_CUSTOMER_RESEARCH` remain distinct evidence-gap states.

## Source-wired integration points

- Product Brain website queue, worker claim/process/terminal states, lease deferral, retry, and retry
  exhaustion.
- Measurement M2 validation and commit, plus M0 snapshot creation and reproducibility verification
  through async adapters that preserve the pure deterministic functions.
- Decision Context start/success/failure, included/omitted counts, exact evidence hashes, per-use
  quality blockers, and stable quality-reference aliases.
- Growth Diagnostician start/result/failure with the same correlation reference used by Decision
  Context, preserved evidence hashes, quality references, and explicit bad-data blockers.
- Experiment Ledger transition start/applied/rejected pairs at the authenticated persistence service.
- Synthetic connector fetch-to-staging conformance health, capability-aware watermark and
  reconciliation state, and typed provider/conformance blockers.
- Measurement and Decision server-authorization denials without a scope alias.
- Governed Product Brain erasure start/success/denial/failure, bounded deletion counts, and minimized
  audit-receipt retention.

## Remaining operational blockers

- No reporter is injected by the production composition root, because no approved server-only alias
  key or telemetry transport exists.
- Database-native RLS denials, cache boundaries, export denials, and authorization-decision coverage
  counters remain unwired where the application process cannot observe the database decision.
- Connector evidence remains synthetic; no live provider sandbox or customer data is claimed here.
- Local/test persistence now has bounded retention, role-gated reads, and scoped deletion, but no
  approved production backend, incident process, hosted dashboard, SLO approval, or alert routing
  exists.
