# Lessons

No validated project lessons have been recorded yet. Architecture choices and market beliefs remain decisions, hypotheses, or planning estimates until evidence supports a lesson.

## Lesson — 2026-08-20

**Context:** The Phase 1 application must compile before a local Supabase project is configured.
**Observation:** Lazy environment parsing allowed unit tests and production compilation to run without fabricated credentials.
**Lesson:** Validate integrations at the route or action that uses them, while retaining strict runtime validation there; this preserves truthful build verification without weakening secret handling.
**Evidence:** Environment-parser unit tests and the credential-free Phase 1 build command.
**Confidence:** LOCAL_LESSON.
**Applicability:** Optional local and hosted integrations in this project.
**Next action:** Keep server-only credentials out of module-level browser imports and test each new integration's missing-configuration error.

## Lesson — YYYY-MM-DD

**Context:**  
**Observation:**  
**Lesson:**  
**Evidence:**  
**Confidence:**  
**Applicability:**  
**Next action:**
