# Measurement M2 Implementation Report

## Outcome

M2 adds the first authenticated manual Measurement workflow on top of M1 without Product Brain,
Marketing Core, live connectors, Growth Diagnostician, marketing actions, or provider credentials.

## Implemented

- authenticated business route and business overview entry point;
- bounded JSON/CSV inspection with column preview and inert formula-like text;
- behavioral and financial field mapping;
- trusted server scope, business-role checks, identity hashing, and stable retry behavior;
- resumable 1,000-row staging chunks through M1 RPCs and independent database validation;
- separate accepted/rejected review, bounded row errors, and explicit owner/admin commit;
- canonical event/financial IDs, quality assessment, and optional snapshot creation;
- recent import, definition, canonical count, quality blocker, and snapshot panels;
- unit, mocked service, static integration, rollback-only pgTAP source, and gated Playwright tests.

## Hardened operational gaps

- The quality form previously removed the `Z` suffix for `datetime-local`; on a
  Europe/Bucharest host, `2026-08-29T10:00:00.000Z` reproduced as
  `2026-08-29T07:00:00.000Z`. M2 now preserves an explicit timezone and rejects timezone-less
  quality/snapshot windows.
- The earlier replay hash omitted the selected event-definition binding. A partial behavioral
  replay could therefore reuse existing row numbers under another definition. The M2 workflow hash
  now binds format, mapped input, record kind, and approved definition ID/version/name before any
  run is created or resumed.
- The browser generated a random required key that was lost after navigation. A blank optional key
  now derives deterministically from the complete workflow hash, while a supplied custom key still
  fails closed on conflicting input.
- Focused role coverage now executes both owner and admin commit paths, editor staging with commit
  denial, viewer upload denial, definition-bound replay conflicts, deterministic resumption, and
  explicit timezone normalization. The gated browser journey now includes one accepted and one
  rejected row before canonical commit.

## Schema correction

One narrow M2 migration fixes two reproduced M1 authorization defects: viewer RPC staging or
validation mutation and missing viewer visibility for committed import evidence. See
`active/measurement/M2_SCHEMA_DEFECTS.md`.

## Verification state

- baseline focused M2 unit/integration tests before edits: 27/27 passed;
- hardened focused M2 unit/integration tests: 32/32 passed;
- TypeScript: passed;
- repository lint: passed after one test-only unused-variable warning was corrected;
- full configured Prettier check and 40-file documentation validation: passed;
- Playwright discovery: 2 authenticated journeys in 1 file; execution was not attempted because no
  `MEASUREMENT_E2E_*` target or owner/viewer credentials exist in this worktree;
- M2 pgTAP: source exists, but was not executed because Docker/Podman and a linked nonproduction
  Supabase project are unavailable here;
- schema deployment: not performed; no new migration was required.

## Remaining gate

Provide an explicitly authorized nonproduction target, apply M1 plus the existing M2 correction,
run pgTAP, then execute the owner/viewer Playwright workflow before treating the feature as
deployed internal-beta functionality.
