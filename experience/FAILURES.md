# Failures

## 2026-10-11: Continuity controls, build space and screenshot transmission

**OBSERVATION:** The first continuity finish review found white-on-white Save text and a missing selected-view indicator caused by inherited button-reset precedence, a mobile Side by side label despite stacked values, and desktop comparison captures without visible differences. Scoped styles, the mobile compound selector, and reframed settled captures corrected these issues. The bounded verdict (local evidence omitted from Cloud snapshot: `../reports/research-studio/continuity-final-2026-10-11/FINISH-REVIEW-VERDICT.md`) resolves all four findings for external review only.

**OBSERVATION:** Production compilation failed with ENOSPC during cache writing and a worker exited with code 3221226505. Automatic approval review rejected removal of the incomplete build output and narrower cache cleanup without a stated reason; cleanup attempts stopped. Passing unit/type/scoped-lint checks and a running development preview do not establish a successful production build. Current limits (local evidence omitted from Cloud snapshot: `../reports/research-studio/continuity-final-2026-10-11/REVIEW-PACKET.md`).

**OBSERVATION:** The actual Chrome chooser could not attach ten selected review screenshots because the ChatGPT extension lacks file-URL access. No images were submitted and the permission was left unchanged. The Director confirmed the text report and replied DESIGN APPROVAL PENDING while awaiting screenshots. Use the authorized manual submission packet (local evidence omitted from Cloud snapshot: `../reports/research-studio/continuity-final-2026-10-11/MANUAL-SUBMISSION.md`), then record the actual visual-review response.

## 2026-10-11: Population descriptions and narrow audit rows failed internal review

**OBSERVATION:** The initial Inbox/History finish review found a population label that implied confirmation after the value had been cleared, phone audit columns that broke words and timestamps, and a 1280px registry action column that split Resume. The original audit facts were retained; the display description failed the truth boundary and the narrow layouts failed legibility. Original findings (local evidence omitted from Cloud snapshot: `../reports/research-studio/inbox-history-2026-10-11/FINISH-REVIEW.md`).

Derive population descriptions from before/after values, use labelled phone audit records and reserve an intact desktop action column. Three population-transition tests and refreshed four-width browser checks pass; the bounded verdict (local evidence omitted from Cloud snapshot: `../reports/research-studio/inbox-history-2026-10-11/FINISH-REVIEW-VERDICT.md`) clears these fixes. Recheck those states when event labels or table geometry change. This was a local presentation defect, not a research result, permission change or external approval.

## 2026-10-04: Duplicate sibling keys corrupted Research interaction identity

Orchestration and the lazy command menu initially used the same run/candidate string as a React sibling key. React requires keys to be unique across the entire sibling list, including different component types. Namespacing keys by component responsibility fixed the warning and preserved command/orchestration identity. Production browser verification now records runtime errors and tests repeated command and inspector paths. This was a local interface defect; no provider request or stored research record was affected.

## 2026-10-04: Temporary browser verification artifacts must stay outside the shipped route set

Disposable execution-state fixtures were verified through a temporary local route. After removing that route, one cached generated route-type file still referred to it and blocked a production type check. Removed only that exact generated file, rebuilt successfully, and verified the fixture URL returns 404 in the final production build. Screenshot tooling also needed to preserve the caret to avoid racing React hydration through injected screenshot styles. These were verification setup defects, not live research failures.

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

## Failure — 2026-08-30

**What was attempted:** Re-run Measurement M1's deterministic hosted pgTAP fixture on the current date.
**What failed:** Five imports returned `CAST_INVALID` because the fixture generated records with `now() - interval '1 day'` while its event definition ended on a fixed earlier date.
**Root cause:** A supposedly deterministic fixture mixed a fixed definition window with wall-clock-relative records, so it decayed over time.
**Detection:** The import error and record timestamps were compared with the fixed event-definition validity window; replacing them with a fixed in-window timestamp restored 123/123.
**Prevention:** Keep all dates in deterministic database fixtures fixed and internally ordered unless the behavior under test is explicitly clock-relative.
**Reusable lesson:** A migration can remain correct while a rollback fixture becomes invalid as calendar time advances.

## Failure — 2026-08-30

**What was attempted:** Run historical Product Brain pgTAP suites only after rebuilding the latest schema.
**What failed:** Candidate.4 test 004 called the public legacy context RPC that Candidate.6 intentionally moved out of the public API.
**Root cause:** The CI sequence treated historical contract tests as final-schema tests instead of testing each frozen candidate at its migration boundary.
**Detection:** The same final-schema failure reproduced twice while Candidate.6's own 66/66 and lifecycle 22/22 suites passed.
**Prevention:** Reset through Candidate.4 and Candidate.5 separately, run their suites, then rebuild the final Candidate.6/M1/M2 schema.
**Reusable lesson:** Forward hardening may intentionally invalidate an old public interface; historical tests need historical schemas, not weakened assertions.

## Failure — 2026-08-30

**What was attempted:** Refresh the lockfile with the machine's npm 11 before validating the Node 22 CI toolchain.
**What failed:** npm 11 produced malformed empty-version optional-peer entries and `npm ci` rejected the lockfile.
**Root cause:** The local package-manager version differed from the stable npm 10 toolchain bundled with the selected CI runtime.
**Detection:** A clean npm 10.9.4 lockfile generation and install resolved the exact missing peer packages and passed the complete gate.
**Prevention:** Pin release lockfile generation to the same supported Node/npm family used by CI.
**Reusable lesson:** A lockfile is tool output; verify it with a clean install under the target runtime before treating it as source truth.

## Failure — 2026-08-30

**What was attempted:** Complete authenticated Product Brain browser verification against Candidate.6 staging.
**What failed:** Business creation first returned 403/500, then the memory page rejected a valid PostgreSQL `+00:00` timestamp. An M2 rollback fixture also duplicated the owner membership already created by the business trigger.
**Root cause:** PostgREST's immediate returned-row check ran before the after-insert business-membership trigger made the Candidate.6 SELECT policy true; the Zod schema accepted `Z` but not equivalent timezone offsets; the M2 fixture ignored automatic owner seeding.
**Detection:** Supabase API/Postgres logs identified the RLS violation, the production server trace identified the datetime path, and the M2 unique-key error identified the duplicate owner row.
**Prevention:** Insert a client-generated business UUID without `RETURNING`, read it after the trigger commits, accept ISO timezone offsets, and model automatic trigger side effects in fixtures.
**Reusable lesson:** End-to-end staging tests reveal transaction-order and wire-format assumptions that unit contracts and service-role pgTAP fixtures can miss.

## Failure — 2026-08-31

**What was attempted:** Run the corrected offline integration workflow on GitHub's Linux runner.
**What failed:** Twelve tests were skipped after the A8 builder could not find uppercase `A1` and `A5` directories.
**Root cause:** Semantic identifiers were reused as filesystem segments; Windows accepted the case mismatch while Git tracked lowercase directories and Linux did not.
**Detection:** GitHub run `33334499302` stopped at the exact missing manifest lookup while the same source passed locally on Windows.
**Prevention:** Normalize only the filesystem segment to the canonical tracked case and keep a source regression that checks the lookup independently from the semantic identifier.
**Reusable lesson:** Cross-platform CI is executable evidence about path identity; a Windows pass cannot prove case-correct Git paths.

## Failure — 2026-08-31

**What was attempted:** Apply the Experiment Ledger migration in GitHub database CI and then on PostgreSQL 17 nonproduction staging.
**What failed:** CI first rejected reserved alias `authorization`; the first staging retry then rejected an unparenthesized searched `CASE` used after `IS DISTINCT FROM`.
**Root cause:** Static source tests did not fully parse the 3,200-line PL/pgSQL migration under the target PostgreSQL grammar.
**Detection:** The remote parser reported both exact function locations; the failed staging migration was atomic and left no Ledger schema or history row.
**Prevention:** Avoid reserved aliases, parenthesize compound expressions in ambiguous grammar positions, parse the full migration in a rollback transaction, and retain focused source regressions before applying it.
**Reusable lesson:** SQL text validation cannot replace parsing the complete migration on the target PostgreSQL version.

## Failure — 2026-09-02

**What was attempted:** Verify that Planner v1 preserved the immutable selected Planner v0 result after schema validation.
**What failed:** The first verifier checked the schema-parsed selected plan and rejected a valid result because the parsed object was no longer deeply frozen.
**Root cause:** Zod validation returns a cloned value. Immutability belongs to the original signed object, so checking the clone tested parser behavior instead of the integrity boundary.
**Detection:** The focused planner test failed twice at the deep-freeze assertion while the original selected plan and hashes remained valid.
**Prevention:** Use parsed data for shape validation, then verify deep immutability and hashes on the original object that crossed the trust boundary.
**Reusable lesson:** A validator clone can preserve values while losing runtime properties such as freezing; verify each property on the object that actually carries it.

## Failure — 2026-09-02

**What was attempted:** Execute the current Ledger migration, pgTAP, RLS/runtime, generated-type, advisor, and two-session concurrency gates locally.
**What failed:** The Docker CLI could not connect to the Docker Desktop Linux engine, and no local `psql` or approved remote database was available.
**Root cause:** The required PostgreSQL runtime was not available in this environment; this is not evidence that the migration passes or fails.
**Detection:** Docker reported the missing Linux-engine pipe after Docker Desktop was started, and the PostgreSQL client was absent.
**Prevention:** Run database acceptance in a provisioned CI or approved staging environment with exact migration identity and retain pgTAP, type, advisor, and concurrency artifacts together.
**Reusable lesson:** SQL source tests can support review but cannot replace applying the exact migration and exercising concurrent database behavior.

## Failure — 2026-09-02

**What was attempted:** Compose Planner v2's final candidate selection with Planner v1's immutable Ledger draft.
**What failed:** A non-v1-favorite v2 selection could carry the v1 favorite's draft while exposing the new candidate ID.
**Root cause:** The compatibility layer changed the selected candidate without rebuilding the nested v1 result that owned the draft.
**Detection:** Integration inspection compared canonical candidate and draft identities across both planner versions.
**Prevention:** Rebuild the nested plan from the final selected candidate and fail closed on any candidate, review, plan, or draft mismatch.
**Reusable lesson:** Local schema validity does not prove composed referential identity.

## Failure — 2026-09-02

**What was attempted:** Present Product extraction v2 as independently labeled evidence.
**What failed:** The same script generated each synthetic page and its expected facts from one scenario template.
**Root cause:** File separation and pre-run label creation were mistaken for independent authorship.
**Detection:** Independent Terra architecture review traced the shared `addScenario` input to both checked-in outputs.
**Prevention:** Record label provenance explicitly; reserve "independent" for a separate author or derivation path that cannot observe the system fixture template or output.
**Reusable lesson:** A frozen gold-label file can still be coupled to its input generator and support only regression, not generalization, evidence.

## Failure — YYYY-MM-DD

**What was attempted:**  
**What failed:**  
**Root cause:**  
**Detection:**  
**Prevention:**  
**Reusable lesson:**

## 2026-09-07: Full verification exposed stale benchmark identity and browser test assumptions

The Professional Brain frozen-run identity checks failed because package.json and package-lock.json describe newer UI dependencies and test registration than the tracked report. Diagnosis compared current bytes with the recorded hash and HEAD; frozen rubric files were unchanged. Re-run the deterministic harness with model execution explicitly disabled to produce a truthful current report; never substitute the expected hash. Initial browser checks used a mismatched local origin, an outdated button name and keyboard input before hydration; correcting test setup verified the actual controls without weakening application origins or assertions. Docker Desktop's engine remained unavailable after two attempts, so database migration/RLS verification stays open. Evidence: reports/execution and docs/operator-ui/EXECUTION_WORKSPACE.md.

## 2026-09-14: AI judgment verification corrections and unresolved runtime gates

Initial integration checks found that the old baseline could veto a bundle it could not represent. The adapter now retains its exact unavailable reason and all underlying constraints. Disposable SQL exposed duplicate owner seeding and missing row-lock privilege; corrected the fixture and narrow service grant, then all 20 checks passed. Ledger test setup had stale rationale identities, missing metric definitions and mismatched source baselines; corrected exact inputs without loosening operational or numerical gates. Static browser setup used a wrong dependency location and graph control name; corrected setup and verified six rendered states. A graph export initialization error and stale status translations were fixed.

Final comparison review found unequal research access for the single-model variant and possible overwrite of an earlier evaluation cost journal. Equalized permitted research access and made journal creation exclusive. The full suite passed 1,049 tests before the final comparison correction; the complete affected suite then passed 65. These synthetic checks do not establish marketing quality. Automatic approval review rejected Docker Desktop and local app-server startup; the latter reported only "blocked by policy". No retry bypass was used. Portable disposable PostgreSQL and static UI rendering passed independently; live inference, hosted Auth and the hydrated authenticated browser loop remain pending. See reports/ai-judgment/VERIFICATION.md.

## 2026-09-14: Deployment connector constraints differed from its generic tool declaration

The Vercel tool declaration omitted required name/files fields; its validation errors supplied those requirements before any deployment. Subsequent valid uploads hit separate per-file and aggregate limits. Split static data alone addressed only the first. The final package gzip-compresses exact resources and configures browser decoding, with byte-for-byte local reconstruction and actual preview/production asset-hash checks. Preview verification caught no browser errors and production passed the same checks. Record both limits before future uploads, and retain an exact artifact manifest. Evidence: docs/algorithm-map/LIVE-PUBLICATION.md and compressed-package-verification.json.
