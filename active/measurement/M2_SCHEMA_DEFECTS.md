# Measurement M2 Schema Defect Record

## M2-DEFECT-001 — Viewer could create, stage, and revalidate imports

- Reproduction: M1 `create_measurement_import` and `stage_measurement_records` checked
  `is_business_member` but did not require owner, admin, or editor business role. A viewer who was
  the requester of an existing open import could also call `validate_measurement_import`.
- Impact: an authenticated viewer could bypass the UI and create or mutate staging workflow state.
- Resolution: M2 adds a private insert/update trigger that requires the actual business role to be
  owner, admin, or editor on import-run and staging-row mutations.
- Regression: `007_measurement_m2_manual_import_ui.test.sql` asserts viewer denial and editor allow.

## M2-DEFECT-002 — Viewer could not read completed import review evidence

- Reproduction: M1 import and staging SELECT policies allowed only the requester or owner/admin.
- Impact: a viewer could read canonical events and snapshots but not the completed import counts,
  row errors, or canonical result links required by M2.
- Resolution: M2 permits active business members to read only `COMMITTED` imports and their rows.
  Unfinished imports remain requester or owner/admin-only.
- Isolation: same-tenant wrong-business and cross-tenant completed imports remain invisible.
- Regression: `007_measurement_m2_manual_import_ui.test.sql` covers completed visibility, unfinished
  denial, wrong-business denial, and cross-tenant denial.

## Schema boundary

No M1 table, enum, canonical constraint, definition contract, commit RPC, quality rule, or snapshot
payload changed. The correction is isolated to two mutation-role triggers and two SELECT policies.
