# Measurement M2 Manual Import

## Status

Measurement M2 is a hardened source candidate based on
`eb834346d176525f21293aa03ca83c2e24ac0fef`. It is not deployed, its M2 database overlay has not
run in this worktree, and its authenticated staging browser gate is not executed.

## Authenticated route

`/app/businesses/[businessId]/measurement` provides one business-scoped Measurement section with:

- recent role-visible imports, statuses, counts, row errors, and canonical result IDs;
- active and visible draft event/metric definitions;
- canonical behavioral-event and financial-entry counts;
- affected-use quality blockers;
- immutable snapshot history;
- a bounded JSON/CSV mapping and review flow.

The server derives the actor from Supabase Auth, resolves the business and tenant through RLS, and
loads the actual business role with `get_business_role`. No tenant ID, verified flag, canonical flag,
quality result, or snapshot authority is accepted from the browser.

## Manual flow

```text
bounded JSON or CSV file
→ source-column preview
→ behavioral or financial mapping
→ M0 adapter preparation with trusted scope and hashed identities
→ actor-bound M1 staging RPCs
→ independent database validation
→ accepted/rejected row review
→ explicit owner/admin commit
→ canonical IDs
→ owner/admin quality assessment
→ optional immutable snapshot
```

Editors can upload, map, stage, and validate. Viewers cannot upload and see only committed import
history plus canonical/quality/snapshot evidence. Owners and admins approve visible draft event or
metric definitions, commit accepted rows, assess quality, and optionally create snapshots.

## Hard limits

- formats: JSON arrays and header-based CSV only;
- file size: 1,048,576 bytes;
- complete server-action request: 2 MiB, including multipart form overhead;
- rows: 10,000;
- columns: 100;
- source header length: 120 characters;
- source field length: 10,000 characters;
- trusted mapped-record preparation: 16 MiB after scope, hashes, and canonical metadata are added;
- database staging calls: chunks of at most 1,000 rows;
- preview: first 5 rows;
- XLSX, provider credentials, live synchronization, and background connectors: unsupported.

Parsing is bounded before the full file text is read server-side. Formula-like CSV values remain
plain strings; no spreadsheet or expression engine is used. Rejected staging rows retain only
bounded error text, hashes, and row numbers. Accepted rows still pass M1 database validation during
validation and definition/idempotency/lineage checks again during canonical commit.

Chunk retries are resumable. Before each bounded batch, the server reads the already staged row
numbers for that batch, submits only missing rows, and confirms the full batch before validation.
An interrupted upload therefore cannot silently validate a partial import on replay.

The replay input hash binds the original format, mapped canonical rows, record kind, and selected
approved event-definition ID, immutable version, and canonical name. Reusing a custom key with a
different binding fails as an idempotency conflict before staging. When the browser leaves the
optional retry key blank, the server derives a stable `manual-<sha256>` key from that complete
workflow hash, so a navigation or transient failure does not make a partial import unrecoverable.

Quality and snapshot windows retain an explicit ISO-8601 timezone. The review form keeps the exact
`Z` timestamp or accepts an explicit offset; timezone-less values are rejected instead of being
reinterpreted in the browser or server's local timezone.

## Exceptional schema correction

M1 had two reproduced authority defects that prevented the required M2 role workflow:

1. `create_measurement_import` and `stage_measurement_records` accepted a viewer because they checked
   business membership but not the business role; an existing viewer-owned open import could also
   be revalidated.
2. M1 import/staging SELECT policies prevented viewers from reading committed import history and row
   errors.

Migration `20260830082615_measurement_m2_completed_import_read_access.sql` adds mutation-time
owner/admin/editor enforcement and changes only SELECT visibility for committed imports and their
rows. It does not change canonical records, definitions, commit authority, quality logic, snapshots,
or cross-business isolation. The rollback-only pgTAP source is
`007_measurement_m2_manual_import_ui.test.sql`.

## Verification boundary

Unit tests use pure mapping and mocked database services first. Integration tests pin route, role,
RPC, limit, replay-hash, timezone, and schema-source contracts. The focused M2 suite passes 32/32
tests at this source state. The Playwright suite covers accepted and rejected review, owner commit,
canonical IDs, quality, snapshot creation, and viewer denial. It requires an explicitly authorized
staging deployment and owner/viewer credentials, and intentionally skips without them.

This worktree has no `MEASUREMENT_E2E_*` values, Supabase application credentials, linked Supabase
project reference, Docker, or Podman. Therefore no migration, pgTAP, authenticated browser, or live
database smoke was executed here. Those checks remain blockers, not passing evidence.
