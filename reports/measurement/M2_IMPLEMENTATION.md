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

## Schema correction

One narrow M2 migration fixes two reproduced M1 authorization defects: viewer RPC staging or
validation mutation and missing viewer visibility for committed import evidence. See
`active/measurement/M2_SCHEMA_DEFECTS.md`.

## Verification state

- focused M2 unit/integration tests: passed;
- TypeScript and focused lint: passed;
- Playwright staging tests: discovered and gated, not executed without authorized deployment and
  credentials;
- M2 pgTAP: source added, not executed locally because Docker/Podman remains unavailable;
- schema deployment: not performed.

## Remaining gate

Deploy M1 plus M2 to an authorized staging database, run pgTAP, then execute the owner/viewer
Playwright workflow before treating the feature as deployed internal-beta functionality.
