# Measurement M1 State

## Candidate

- label: `MEASUREMENT_M1_PERSISTENCE_CANDIDATE_1`
- source status: `NONPRODUCTION_STAGING_VERIFIED_NOT_PRODUCTION_DEPLOYED`
- verification branch: `release/staging-verification-c6-m1`
- integration baseline: `ed15b4e5e6e6ea736325d555b108d50b0e22a723`
- hosted migration: `20260830140231 measurement_m1_persistence`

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
- Full configured repository suite after integration: 55 files and 586 tests passed.
- TypeScript, lint, formatting, documentation validation, and production build passed.
- Fourteen private tables have RLS and business/tenant scope, including governed identity
  definitions and normalized immutable snapshot records.
- Canonical events, finance, definitions after approval, quality evidence, and snapshots are
  append-only or versioned through governed operations.
- The continuation review closed missing identity-definition authority, snapshot normalization,
  financial subject/campaign linkage, definition immutability, completeness granularity, and
  affected-use quality regressions. Every confirmed gap has a database or TypeScript regression.

## Post-Track-A gate

Track A applied the exact M1 migration after Candidate.6's lifecycle migration to authorized
nonproduction staging. M1 pgTAP passed 123/123 on the committed schema, generated types include all
14 RLS tables and RPCs, and every Measurement table is empty after rollback fixtures and browser
cleanup. Candidate.6 owner erasure remains proven to cascade through Measurement without weakening
ordinary append-only behavior.

Measurement M2 passed 15/15 pgTAP only inside a rollback overlay. M2 is absent from hosted migration
history and `measurement_m2_require_import_editor()` is absent from staging. Neither M1 nor M2 is a
production deployment; live connectors, diagnosis integration, Experiment Ledger persistence, and
consequential actions remain unapproved.
