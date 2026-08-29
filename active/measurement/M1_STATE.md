# Measurement M1 State

## Candidate

- label: `MEASUREMENT_M1_PERSISTENCE_CANDIDATE_1`
- source status: `DATABASE_SOURCE_CANDIDATE_NOT_DEPLOYED`
- branch: `feat/measurement-m1-persistence`
- baseline: `fca95475a35730b0e64fa260819a845b950aa2f5`
- source freeze: post-Track-A rebase and complete rerun passed

## Scope status

- `MANUAL_IMPORT_FOUNDATION_COMPLETE`
- `LIVE_CONNECTORS_NOT_IMPLEMENTED`
- `PRODUCT_BRAIN_BRIDGE_NOT_IMPLEMENTED`
- `DIAGNOSIS_NOT_IMPLEMENTED`
- `EXPERIMENT_LEDGER_NOT_IMPLEMENTED`
- `CONSEQUENTIAL_ACTIONS_DISABLED`

## Standalone evidence

- Measurement M0 plus M1 application tests: 26/26 passed.
- Measurement M1 pgTAP: 123/123 passed against the hosted development database inside one
  rollback-only transaction.
- Full configured TypeScript runtime suite after Candidate.6 rebase: 45 files and 455 tests passed.
- TypeScript, lint, formatting, documentation validation, and production build passed.
- Fourteen private tables have RLS and business/tenant scope, including governed identity
  definitions and normalized immutable snapshot records.
- Canonical events, finance, definitions after approval, quality evidence, and snapshots are
  append-only or versioned through governed operations.
- The continuation review closed missing identity-definition authority, snapshot normalization,
  financial subject/campaign linkage, definition immutability, completeness granularity, and
  affected-use quality regressions. Every confirmed gap has a database or TypeScript regression.

## Post-Track-A gate

Track A is present in `origin/main`. Track B rebased onto verification commit `0e26218`, moved the
Measurement migration after Candidate.6's final lifecycle migration, and passed the post-rebase
repository, Product Brain, Measurement, database, and production-build checks. Candidate.6 owner
erasure is proven to cascade through Measurement without weakening ordinary append-only behavior.
No database migration has been deployed.
