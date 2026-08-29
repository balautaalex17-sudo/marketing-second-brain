# Measurement M1 Implementation Report

## Outcome

Track B implements the minimum provider-neutral PostgreSQL and manual-import foundation for
Measurement M1. The result is a source candidate only: no migration was deployed, no live provider
was connected, and no Product Brain, diagnosis, experiment, or action authority was added.

## Implemented boundary

- twelve tenant/business-scoped private tables for imports, definitions, canonical observations,
  identity, attribution, completeness evidence, quality, and snapshots;
- RLS on every table, composite business/tenant foreign keys, and narrow actor-bound functions;
- server-only JSON/CSV preparation with trusted scope replacement, identity hashing, byte/row
  limits, safe rejected rows, and optional approved-definition binding;
- row-isolated staging with database-recomputed content hashes and independent database validation;
- owner/admin commit with import locking, idempotency checks, deterministic duplicate handling, and
  audit logging;
- append-only event and finance history with same-business lineage validation;
- versioned event and metric definitions with governed approval and explicit supersession;
- non-causal attribution linked only to an observed same-business outcome;
- latest-evidence quality gates for definition drift, identity conflicts, watermarks, currencies,
  required cost coverage, duplicates, and late data;
- immutable, replay-idempotent snapshot revisions that pin the full canonical evidence set.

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

- focused Measurement M0/M1 application suite: 24/24 passed;
- hosted rollback-only Measurement database suite: 93/93 passed;
- full configured Vitest suite: 41 files and 429 tests passed;
- TypeScript, lint, formatting, documentation validation, and production build: passed;
- migration deployment: not performed;
- required post-Track-A rebase suite: blocked because Track A is not merged into `origin/main`.

The baseline's bare `npm test` command does not load an alias-aware Vitest configuration and failed
module resolution before 21 suites could start. Track B did not change shared package scripts; the
same complete 41-file suite passed when run directly with `tests/measurement-vitest.config.ts`.
