# Failures

No project failures have been recorded yet. Record failed attempts even when they produce no reusable output, provided the root cause and evidence are known.

## Failure — 2026-08-20

**What was attempted:** Start the local Supabase database test workflow.
**What failed:** Docker could not be invoked, so the local Supabase stack and pgTAP RLS suite could not start.
**Root cause:** Docker is not installed or available on this Windows environment.
**Detection:** `docker --version` returned a PowerShell command-not-found error.
**Prevention:** Install and start Docker before running `npm run db:start`, `npm run db:reset`, or `npm run db:test`.
**Reusable lesson:** A migration and SQL test file are not equivalent to executed database verification; report this state as blocked.

## Failure — YYYY-MM-DD

**What was attempted:**  
**What failed:**  
**Root cause:**  
**Detection:**  
**Prevention:**  
**Reusable lesson:**
