# Operational Observability v1

## Status

This is a provider-neutral source candidate for the modular monolith. It defines privacy-safe
operational events, deterministic status projections, a no-op-by-default transport boundary, and
candidate SLO calculations. It does not select an external telemetry vendor, persist events, add a
dashboard, or wire feature modules to the emitter.

## Contract boundary

An operational event contains only:

- a generated event alias and timestamp;
- an optional opaque correlation alias;
- an optional keyed scope alias for within-tenant operational grouping;
- controlled enums, stable uppercase reason codes, nonnegative counts, durations, and SHA-256
  hashes;
- the fixed classification `INTERNAL_OPERATIONAL_METADATA`.

The contract has no generic metadata bag and no free-form error-message field. Every event is a
strict Zod object, so unknown fields fail before transport.

| Event                  | Safe projection                                                           |
| ---------------------- | ------------------------------------------------------------------------- |
| `WEBSITE_INGESTION`    | queue/run/lease/terminal status, page and candidate counts, lag, retries  |
| `MEASUREMENT_IMPORT`   | M1 lifecycle status and bounded row outcome counts                        |
| `CONTEXT_BUILD`        | success/block/failure, duration, included/omitted counts, route state     |
| `ROUTE_PLAN_MISMATCH`  | rejected mismatch dimensions and route-plan hashes only                   |
| `QUALITY_BLOCKER`      | affected use, eligibility state, stable issue codes                       |
| `SNAPSHOT`             | creation/verification/reproducibility status, revision, record count      |
| `DIAGNOSTICIAN`        | diagnosis status and explicit bad-data-blocked flag                       |
| `LEDGER_TRANSITION`    | from/to state and applied/rejected result                                 |
| `CONNECTOR_HEALTH`     | authentication, rate-limit, drift, watermark, and reconciliation states   |
| `QUEUE_WORKER`         | lag, retry, completion, exhaustion, and blocking states                   |
| `TENANT_ACCESS_DENIAL` | boundary, attempted operation, and stable denial code with no scope alias |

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

## Transport

`createOperationalEmitter()` uses an injectable `OperationalTransport`. Its default is a no-op, so
adding the library cannot cause a network call or disclose data. A future backend adapter must be
server-only, retain the exact validation boundary, apply retention and access controls, and pass the
same privacy tests before activation.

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
| Cross-tenant denial              | denial count while authorization decisions were observed  | count 0              |
| Diagnosis bad-data block         | explicit bad-data-blocked diagnoses / diagnoses attempted | at most 100,000 PPM  |

These thresholds are candidate alert settings, not empirically validated product facts. A release
owner and data owner must approve production targets. Integrations must emit one terminal event per
operation and one connector-health observation per source per evaluation window; otherwise lifecycle
duplicates would distort ratios.

The Diagnostician projection counts these statuses as bad-data blockers:
`NEEDS_TRACKING_FIX`, `NEEDS_DEFINITION`, `BUSINESS_EVIDENCE_CONFLICT`,
`MEASUREMENT_WINDOW_INCOMPLETE`, and `ECONOMICS_UNAVAILABLE`. `NEEDS_MORE_DATA` and
`NEEDS_CUSTOMER_RESEARCH` remain distinct evidence-gap states.

## Unwired integration points

- Product Brain website queueing, lease handling, page checkpoints, retries, and terminal worker
  outcomes.
- Measurement M1/M2 import creation, validation, commit, rejection summaries, quality assessments,
  and snapshot creation/verification.
- Product Context Builder success/failure and route-plan mismatch rejection.
- Growth Diagnostician output and explicit bad-data blockers.
- Experiment Ledger applied/rejected transitions.
- Connector health, watermark freshness, schema drift, reconciliation, and retry behavior. Current
  connectors are synthetic only.
- Database RLS, server authorization, background jobs, caches, exports, and connectors that detect
  cross-tenant attempts.
- Authorization decision coverage counters needed to distinguish zero denials from missing
  monitoring.
- A production telemetry transport, retention policy, access policy, dashboard, and alert routing.

No feature module was changed by this candidate. Wiring should happen in separately reviewed work
because those modules own their transaction and authority boundaries.
