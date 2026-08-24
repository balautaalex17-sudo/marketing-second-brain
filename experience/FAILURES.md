# Failures

## Failure — 2026-08-21

**What was attempted:** Build the Phase 3 ingestion workbook from a temporary artifact-tool script.
**What failed:** The first build resolved the data directory relative to the temporary script; later retries exposed an empty-table and checklist matrix-shape issue.
**Root cause:** Artifact authoring was intentionally isolated in a temporary directory, but the script initially assumed its own folder was the project root and had two untested edge cases.
**Detection:** The artifact tool reported a missing temporary `data` path, then a mismatched `A2:C15` matrix range.
**Prevention:** Accept an explicit project-root environment value; give empty worksheets default headers; keep matrix dimensions aligned; scan formula errors after export.
**Reusable lesson:** A successful `.xlsx` write is not enough. Inspect formulas and render every sheet before reporting a workbook as usable.

## Failure — 2026-08-20

**What was attempted:** Start the local Supabase database test workflow.
**What failed:** Docker could not be invoked, so the local Supabase stack and pgTAP RLS suite could not start.
**Root cause:** Docker is not installed or available on this Windows environment.
**Detection:** `docker --version` returned a PowerShell command-not-found error.
**Prevention:** Install and start Docker before running `npm run db:start`, `npm run db:reset`, or `npm run db:test`.
**Reusable lesson:** A migration and SQL test file are not equivalent to executed database verification; report this state as blocked.

## Failure — 2026-08-20

**What was attempted:** Execute the Phase 2 pgTAP memory/RLS verification command.
**What failed:** The local PostgreSQL/Supabase stack remains unavailable, so the new migration and RLS suite cannot execute in this environment.
**Root cause:** Docker or Podman is still not installed or available on this Windows environment.
**Detection:** `npm run db:test` returned `ECONNREFUSED 127.0.0.1:54322` on 2026-08-20; no second retry was made while the local stack remained unavailable.
**Prevention:** Install and start Docker before treating schema/RLS behavior as verified, then run the documented migration reset and `npm run db:test` once.
**Reusable lesson:** Static SQL and TypeScript checks can validate contracts, but they cannot prove live database permissions or trigger behavior.

## Failure — 2026-08-20

**What was attempted:** Execute the complete 57-assertion Phase 2 suite against the new empty hosted development database.
**What failed:** The first run found unequal fixture `VALUES` lengths; the corrected second run reached a shared trigger that referenced `NEW.source_version_id` while processing a table without that field.
**Root cause:** The static assertion counter validated plan shape but could not execute SQL fixture arity or PostgreSQL's shared-record field resolution.
**Detection:** Live pgTAP execution reported the fixture error, then `record "new" has no field "source_version_id"` in `validate_memory_link`.
**Prevention:** Keep fixture column lists aligned explicitly and isolate table-specific `NEW` fields inside `TG_TABLE_NAME` branches. Maintain focused live smoke cases alongside the full suite.
**Reusable lesson:** Static SQL contracts are useful, but trigger polymorphism and fixture executability require a real PostgreSQL run. Stop after two failures, record both, and rerun the complete corrected suite in a fresh session.

## Failure — 2026-08-20

**What was attempted:** Transfer the existing hosted Supabase `sb_secret_` server credential directly from the protected dashboard into ignored `.env.local` through browser control.
**What failed:** The dashboard copy control did not populate either browser or Windows clipboard, and the briefly revealed key was removed before an automation snapshot could capture a complete value.
**Root cause:** The dashboard intentionally splits and masks the secret in transient UI fragments, while the connected browser surface does not expose a reliable complete clipboard value.
**Detection:** Clipboard checks remained empty, and every safe capture attempt failed format validation without writing a partial key.
**Prevention:** Leave `SUPABASE_SERVICE_ROLE_KEY` blank and require one manual dashboard copy into the ignored file; never reconstruct, log, or guess an administrative credential.
**Reusable lesson:** Secret automation must fail closed. An incomplete or transcript-exposed admin key is worse than a short manual handoff.

## Failure — 2026-08-20

**What was attempted:** Rerun the complete 57-assertion hosted Phase 2 pgTAP suite after the earlier trigger fixes.
**What failed:** The first fresh run found that the transition RPC treated an existing fixture record as missing. After that function was corrected and migrated, the second run found a data-modifying CTE nested inside a pgTAP expression, which PostgreSQL rejects.
**Root cause:** Dynamic PL/pgSQL `EXECUTE` does not update the `FOUND` flag, and a test-only `INSERT ... RETURNING` CTE was not placed at the statement's top level.
**Detection:** Hosted execution reported `P0002: Memory entity was not found`, then PostgreSQL error `0A000: WITH clause containing a data-modifying statement must be at the top level`.
**Prevention:** Use `GET DIAGNOSTICS ... ROW_COUNT` after dynamic SQL, keep data-modifying CTEs at statement top level, and retain static source assertions for the row-count contract.
**Reusable lesson:** PostgreSQL control-state and CTE placement rules need live execution coverage. Stop after two full-suite failures, correct the source, and verify in a fresh run.

## Failure — 2026-08-20

**What was attempted:** Execute the clean corrected 57-assertion Phase 2 acceptance suite.
**What failed:** One isolation assertion expected one Business A2 retrieval projection, while its fixtures intentionally produced two.
**Root cause:** The fixture later gained both a business-scoped claim and a business fact, but the older exact-count expectation was not updated.
**Detection:** pgTAP test 18 reported `have: 2` and `want: 1`; a focused 18-assertion rerun passed after correcting the expectation, followed by a 57/57 full pass.
**Prevention:** When adding fixtures, audit exact-count assertions that share their scope and prefer labels that name the expected record set.
**Reusable lesson:** A failing isolation count can be stale test data rather than leaked data; identify the actual rows before weakening or changing an authorization assertion.

## Failure — 2026-08-24

**What was attempted:** Begin Product Brain architecture and implementation work from the supplied `Second Brain` workspace.
**What failed:** That folder was a detached partial copy without Git metadata, the application, migrations, or the authoritative PostgreSQL Context Builder, so early repository assumptions were incomplete.
**Root cause:** The active workspace path was not verified against the real `marketing-second-brain` checkout before repository-wide architecture analysis began.
**Detection:** The requested push failed because the folder was not a Git repository; a nearby-checkout search then found the complete repository and its separate `main` worktree.
**Prevention:** Before repository-wide analysis or implementation, verify the Git root, remote, branch, required project rules, and authoritative state documents.
**Reusable lesson:** A clean local artifact can still be based on incomplete repository context. Verify source-control identity before treating workspace absence as architecture evidence.

## Failure — 2026-08-24

**What was attempted:** Run the complete `npm run check` gate from the dedicated `main` worktree.
**What failed:** The final default Next.js Turbopack build rejected the existing `node_modules` junction because it points outside the worktree filesystem root.
**Root cause:** Multiple Git worktrees share one dependency installation through a Windows junction, while Turbopack requires the dependency path to remain inside its project root.
**Detection:** All prior checks and 362 application tests passed, then Next.js reported `Symlink [project]/node_modules is invalid`; the supported Webpack production build subsequently passed all 16 routes.
**Prevention:** Give release or CI worktrees their own dependency installation when Turbopack is required; keep the Webpack build as a truthful local fallback rather than changing application code for an environment-only junction.
**Reusable lesson:** A worktree-shared dependency junction can satisfy Node, lint, tests, and Webpack while still violating a build tool's filesystem-root policy.

## Failure — YYYY-MM-DD

**What was attempted:**  
**What failed:**  
**Root cause:**  
**Detection:**  
**Prevention:**  
**Reusable lesson:**
