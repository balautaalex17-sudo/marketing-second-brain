# Measurement M1 State

## Candidate

- label: `MEASUREMENT_M1_PERSISTENCE_CANDIDATE_1`
- source status: `DATABASE_SOURCE_CANDIDATE_NOT_DEPLOYED`
- branch: `feat/measurement-m1-persistence`
- baseline: `fca95475a35730b0e64fa260819a845b950aa2f5`
- final freeze: pending the required post-Track-A rebase and complete rerun

## Scope status

- `MANUAL_IMPORT_FOUNDATION_COMPLETE`
- `LIVE_CONNECTORS_NOT_IMPLEMENTED`
- `PRODUCT_BRAIN_BRIDGE_NOT_IMPLEMENTED`
- `DIAGNOSIS_NOT_IMPLEMENTED`
- `EXPERIMENT_LEDGER_NOT_IMPLEMENTED`
- `CONSEQUENTIAL_ACTIONS_DISABLED`

## Standalone evidence

- Measurement M0 plus M1 application tests: 24/24 passed.
- Measurement M1 pgTAP: 93/93 passed against the hosted development database inside one
  rollback-only transaction.
- Full configured TypeScript runtime suite: 41 files and 429 tests passed.
- TypeScript, lint, formatting, documentation validation, and production build passed.
- Twelve private tables have RLS and business/tenant scope.
- Canonical events, finance, definitions after approval, quality evidence, and snapshots are
  append-only or versioned through governed operations.
- LUNA persistence and semantic audits completed. TERRA's initial `FIX_FIRST` findings were
  reproduced and corrected; every confirmed HIGH finding has a regression. Corrective TERRA
  verification returned `SHIP_M1_SOURCE_CANDIDATE` with integration/deployment blockers.

## Open exit gate

Track A exists locally but is not merged into `origin/main`. Track B therefore cannot yet perform
the required rebase, migration-order verification, post-rebase repository/Product Brain rerun, or
final source freeze. No database migration has been deployed.
