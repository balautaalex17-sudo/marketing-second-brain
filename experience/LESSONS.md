# Lessons

## Lesson — 2026-08-20

**Context:** The Phase 1 application must compile before a local Supabase project is configured.
**Observation:** Lazy environment parsing allowed unit tests and production compilation to run without fabricated credentials.
**Lesson:** Validate integrations at the route or action that uses them, while retaining strict runtime validation there; this preserves truthful build verification without weakening secret handling.
**Evidence:** Environment-parser unit tests and the credential-free Phase 1 build command.
**Confidence:** LOCAL_LESSON.
**Applicability:** Optional local and hosted integrations in this project.
**Next action:** Keep server-only credentials out of module-level browser imports and test each new integration's missing-configuration error.

## Lesson — 2026-08-20

**Context:** Phase 2 must support useful retrieval while its production knowledge tables remain intentionally empty and local PostgreSQL is unavailable.
**Observation:** The pure validation, transition, ranking, and citation boundaries can be checked deterministically without inventing records or bypassing the database authorization boundary.
**Lesson:** Keep retrieval policy separate from persistence and external integrations so deterministic contracts remain testable, while treating live RLS/trigger behavior as a separate required database check.
**Evidence:** Phase 2 unit/static contracts, two hosted diagnostic pgTAP runs, and the focused rolled-back trigger smoke.
**Confidence:** LOCAL_LESSON.
**Applicability:** Future server-side retrieval and policy modules in this project.
**Next action:** Run the complete corrected pgTAP suite once in a fresh session, CI database, or local Docker stack; revise this lesson if live results differ.

## Lesson — 2026-08-20

**Context:** One trigger function validates links for several tables with different row shapes.
**Observation:** PostgreSQL can resolve a `NEW.column` reference before a combined boolean's table-name condition short-circuits, causing a missing-record-field error on another trigger table.
**Lesson:** In a shared trigger, place every table-specific `NEW` field inside a nested `IF` branch for that exact `TG_TABLE_NAME`; do not rely on boolean short-circuiting to protect record-field access.
**Evidence:** The hosted Phase 2 diagnostic failure and the successful focused rolled-back smoke after `validate_memory_link` was corrected.
**Confidence:** LOCAL_LESSON.
**Applicability:** Any PostgreSQL trigger function shared across tables with different columns.
**Next action:** Preserve a live regression case for every table-specific branch in the corrected full pgTAP rerun.

## Lesson — YYYY-MM-DD

**Context:**  
**Observation:**  
**Lesson:**  
**Evidence:**  
**Confidence:**  
**Applicability:**  
**Next action:**
