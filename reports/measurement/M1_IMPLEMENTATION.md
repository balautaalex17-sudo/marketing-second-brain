# Measurement M1 Implementation Report

> **Historical pre-staging snapshot.** This report preserves the source-candidate evidence and
> wording recorded before M1's later authorized nonproduction staging verification. It is not the
> current release verdict. See the [current release state](../../docs/release/CURRENT_RELEASE_STATE.md).

## Outcome

Track B implements the minimum provider-neutral PostgreSQL and manual-import foundation for
Measurement M1. The result is a source candidate only: no migration was deployed, no live provider
was connected, and no Product Brain, diagnosis, experiment, or action authority was added.

## Implemented boundary

- fourteen tenant/business-scoped private tables for imports, event/metric/identity definitions,
  canonical observations, identity links, attribution, completeness evidence, quality, snapshots,
  and normalized snapshot records;
- RLS on every table, composite business/tenant foreign keys, and narrow actor-bound functions;
- server-only JSON/CSV preparation with trusted scope replacement, identity hashing, byte/row
  limits, safe rejected rows, and optional approved-definition binding;
- row-isolated staging with database-recomputed content hashes and independent database validation;
- owner/admin commit with import locking, idempotency checks, deterministic duplicate handling, and
  audit logging;
- append-only event and finance history with same-business lineage validation, numeric money, and
  hashed customer/account plus campaign/channel linkage;
- versioned event, metric, and identity definitions with governed approval, database-generated
  hashes, semantic immutability, and explicit supersession;
- non-causal attribution linked only to an observed same-business outcome;
- latest-evidence quality gates for definition drift, unresolved/conflicting identity, source
  health, out-of-order records, incomplete retention windows, currencies, required component-level
  cost coverage, duplicates, and late data;
- immutable, replay-idempotent, same-window snapshot revisions with normalized immutable records
  that pin the full canonical evidence set.
- compatibility with Candidate.6 owner-only business erasure through a private transaction-bound
  authorization check, while ordinary Measurement update/delete remains blocked.

## Audit hardening

Two LUNA attacks found defects in atomicity claims, caller-controlled hashes, provider mapping,
latest-evidence selection, identity conflicts, completeness authority, financial outcome scope,
exchange-rate provenance, cost-category coverage, and quality-hash inputs. The parent reproduced and
fixed each HIGH finding and added permanent rollback-only pgTAP regressions. The complete registry is
in `active/measurement/M1_FLAW_REGISTRY.jsonl`.

Fresh TERRA review then found two additional HIGH quality gaps and two concrete MEDIUM defects. M1
now fails economics closed when its contribution-margin definition is absent, detects overlapping
cross-version identity conflicts and blocks identity-dependent economics, enforces definition
`required_fields`, and persists accurate committed/duplicate counts for replayed imports.
Corrective review closed those findings and returned `SHIP_M1_SOURCE_CANDIDATE`.

## Verification evidence

- focused Measurement M0/M1 application suite: 26/26 passed;
- hosted rollback-only Measurement database suite: 123/123 passed;
- full configured Vitest suite after Candidate.6 rebase: 45 files and 455 tests passed;
- TypeScript, lint, formatting, documentation validation, and production build: passed;
- migration deployment: not performed;
- required post-Track-A rebase, migration-order check, Product Brain regressions, and repository
  validators: passed against `origin/main` commit `0e26218`.

The shared bare Vitest commands do not load an alias-aware configuration. The post-rebase
`product-brain:runtime:test` command therefore passed its three non-aliased suites but failed to
collect ten aliased suites. Track B did not change shared package scripts; the same complete
45-file, 455-test suite passed with `tests/measurement-vitest.config.ts`.
