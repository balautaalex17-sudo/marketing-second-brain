# CI and Repository Governance Review

**Reverified:** 2026-08-31

**Integration merge on remote `main`:** `07cbf1b6e27c566de7d91e0451cd8e7977f622fc`

## Status

`CI_REQUIRED_CHECKS_PASS_MERGED_PROTECTION_PLAN_BLOCKED`

The workflow defines stable `Integration checks / offline` and `Integration checks / database`
contexts. Database CI rebuilds the committed migrations at the Candidate.4, Candidate.5/enum, M1
staging, and final Experiment Ledger source boundaries instead of running historical contracts only
on the latest schema. Pull request
[#2](https://github.com/balautaalex17-sudo/marketing-second-brain/pull/2) preserves those boundaries
and adds hash-verified compatibility copies for the immutable Candidate.5 and Candidate.6 tests.

Final workflow run
[`33381353961`](https://github.com/balautaalex17-sudo/marketing-second-brain/actions/runs/33381353961)
passes both required jobs at commit `ec213b2aaecf93a4fb81038400c8aaf7ef7ecbb9`. Pull request #2 is
merged to `main`, and the combined local gate passes 70 files and 761 tests. Settings inspection
found no classic protection or ruleset. GitHub stated that a saved rule would not be enforced on the
current private personal repository plan, so the user chose not to save an ineffective rule.

## Boundary matrix

| CI boundary                     | Last applied migration | Tests run there                                                     |
| ------------------------------- | ---------------------- | ------------------------------------------------------------------- |
| Candidate.4 historical contract | `20260825181500`       | `004_product_brain_persistence_rls.test.sql`                        |
| Candidate.5 historical contract | `20260828211632`       | `005_product_brain_candidate_5_hardening.test.sql`                  |
| Verified nonproduction staging  | `20260829200000`       | foundation, memory, Marketing Core, Candidate.6, export/erasure, M1 |
| Final committed source          | `20260830230000`       | M2, advisor remediation, Decision Context hashes, Experiment Ledger |

Migration `20260828211631_product_brain_user_confirmation_enum.sql` is committed immediately before
Candidate.5. A reset through `20260828211632` therefore commits `USER_CONFIRMATION` in one migration
before Candidate.5 consumes it in the next migration, matching PostgreSQL's enum rule.

The ordered migration list has no later Candidate.4 migration after `20260825181500`. Candidate.4's
test calls the public legacy context RPC that Candidate.6 moves to a private schema, so test 004 must
run at the Candidate.4 boundary. The Candidate.5 migration blob at `HEAD` is
`691bb230cdd110060afdd9da21b382a102f9e389`, identical to the blob at frozen implementation commit
`0bb0a0de5eccf684bc67fadb6f07d838623f1171`; the separate enum migration fixed clean replay without
rewriting Candidate.5.

## First remote execution

Run `33334499302` provides the first remote evidence for the corrected four-boundary workflow:

| Job        | Result | Verified failure boundary                                                                                                                                |
| ---------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `offline`  | Failed | 693 of 705 tests passed and 12 were skipped; A8 setup stopped at `Cannot pin A1 manifest hash for MC-A1-SRC-020`.                                        |
| `database` | Failed | Historical boundary work reached the final source reset; Ledger migration `20260830230000` then failed at SQL alias `authorization`, before final pgTAP. |

The offline failure was a cross-platform source-generation defect, not a workflow-order defect.
`build-a8-seo-geo.mjs` preserved semantic subpack identifiers as uppercase `A1` and `A5`, then used
that value directly as a directory name even though Git tracks lowercase `a1` and `a5` paths.
Windows' case-insensitive filesystem hid the mismatch. The integration candidate lowercases only the
filesystem segment and adds regression coverage while retaining uppercase semantic identifiers.

The database failure belonged to the Experiment Ledger migration rather than CI orchestration. The
integration candidate replaces the reserved `authorization` aliases and parenthesizes a second
ambiguous `IS DISTINCT FROM CASE` expression found by PostgreSQL 17 staging execution. The corrected
migration applied on nonproduction staging and its final suite passes 136/136. The workflow reached
the intended source boundaries, so these source-parser fixes did not require a workflow-order edit.

## Successful pull-request execution

Three predecessor pull-request runs reached progressively later frozen-boundary privilege failures:

- `33376386512`: Candidate.5 could not inspect `sources` as `service_role`;
- `33378287105`: Candidate.5 next reached `ingestion_runs` without direct table access;
- `33378960016`: Candidate.4 and Candidate.5 passed, then Candidate.6 reached the same historical
  inspection mismatch.

PostgreSQL checks table privileges before RLS. The frozen tests switch to `service_role` and directly
inspect state, while the clean historical schemas intentionally grant that role RPC execution rather
than general table reads. Editing the frozen SQL or migrations would invalidate their pinned history.
The integration therefore verifies each frozen test's exact SHA-256, writes an ignored generated
copy, and adds only the required `SELECT` grants inside its existing transaction. The grants roll
back with the test; production privileges do not change.

Run `33380293471` then passed every boundary:

| Boundary                              |  Result |
| ------------------------------------- | ------: |
| Candidate.4                           |   93/93 |
| Candidate.5 generated historical copy |   74/74 |
| Candidate.6 through Measurement M1    | 299/299 |
| Final M2, advisor, Decision, Ledger   | 179/179 |

The parallel `offline` job passed 70/70 Vitest files, 761/761 tests, and the production build.
Final run `33381353961` repeated the same passing jobs on the evidence-complete head, which was then
merged through pull request #2.

## GitHub governance blocker

No branch-protection mutation was made.

- `gh auth status` could not run because `gh` is not installed or on `PATH`.
- `where.exe gh` found no executable in the common GitHub CLI locations.
- Neither `GH_TOKEN` nor `GITHUB_TOKEN` is present in the environment.
- The private repository's unauthenticated Actions and branch-metadata endpoints returned `404`, the
  branch-protection endpoint returned `401`, and the rulesets endpoint returned `404`.
- Live job evidence confirms both contexts passed in final run `33381353961`.
- Settings inspection found no classic rule and no ruleset. The approved rule was prepared with
  pull requests, strict/up-to-date status, `offline`, `database`, blocked force pushes, and blocked
  deletions. GitHub warned that it would not be enforced until the private repository moves to a
  Team or Enterprise organization, and the user chose not to save it.
- A read-only remote query confirmed pull request #2 merge commit
  `07cbf1b6e27c566de7d91e0451cd8e7977f622fc` on `origin/main` and returned no remote tag refs.

## Non-weakening administrator procedure

Run this only after moving the private repository to a GitHub Team or Enterprise organization and
confirming that the two CI contexts have completed successfully at least once.

1. Install GitHub CLI, then authenticate with repository-administration access:

   ```powershell
   gh auth login --hostname github.com --web --scopes repo
   gh auth status
   gh api repos/balautaalex17-sudo/marketing-second-brain --jq '.permissions.admin'
   ```

   Stop unless the last command returns `true`.

2. Capture the current rule before changing it:

   ```powershell
   gh api repos/balautaalex17-sudo/marketing-second-brain/branches/main/protection | Out-File -Encoding utf8 main-protection-before.json
   ```

   A `404` means no classic branch-protection rule exists. Any other error is a blocker. Also inspect
   repository rulesets in GitHub Settings because a ruleset may protect `main` even when the classic
   endpoint returns `404`.

3. In GitHub **Settings → Branches** or **Settings → Rules → Rulesets**, edit the rule covering
   `main`. Preserve every existing requirement and strengthen only missing controls:

   - require a pull request before merging;
   - dismiss stale approvals when new commits are pushed;
   - require branches to be up to date before merging;
   - require `Integration checks / offline`;
   - require `Integration checks / database`;
   - keep any additional existing required checks;
   - block force pushes;
   - block branch deletion.

   Do not use a blind full-object `PUT`: the branch-protection API replaces omitted settings and can
   silently weaken a stronger existing rule.

4. Re-read and retain the result:

   ```powershell
   gh api repos/balautaalex17-sudo/marketing-second-brain/branches/main/protection | Out-File -Encoding utf8 main-protection-after.json
   ```

   Verify the two exact contexts, strict/up-to-date status, pull-request requirement, force-push
   denial, and deletion denial. Keep any stronger pre-existing approval, code-owner, conversation,
   signed-commit, linear-history, deployment, or administrator requirements.

## Local verification

- `npx prettier --check .github/workflows/ci.yml docs/release/CURRENT_RELEASE_STATE.md reports/repository/CI_GOVERNANCE_2026-08-30.md`: passed; the workflow parses as YAML and all current governance files match repository formatting.
- `npm run docs:check`: passed for all 40 required files and local links.
- Focused CI-boundary assertions: passed for the stable job names, all four migration/test
  boundaries, both historical materializers, the enum-before-Candidate.5 ordering, and frozen source
  identity.
- The eight-track integration's complete local `npm run check` gate passes 70 Vitest files and 761
  tests, every explicit Node suite, candidate validator, type check, lint check, documentation
  check, and production build.
- Candidate.5 remained byte-for-byte unchanged; the Product Brain runtime suites passed 13/13 files
  and 67/67 tests on both invocations reached by the gate. Candidate.6 frozen SQL and migration also
  remained unchanged.
- Final pull-request run `33381353961` passed both required jobs and all four database boundaries;
  pull request #2 was merged to `main` as `07cbf1b6e27c566de7d91e0451cd8e7977f622fc`.
- Local Docker engine access and `psql` remain unavailable, so the Ledger two-session concurrency
  harness did not execute. Equivalent final-boundary nonproduction rollback pgTAP passes 179/179.
- `git diff --check`: passed.

## Remaining release blockers

- a GitHub plan/ownership state that can enforce non-weakening branch protection;
- local database parity and Ledger two-session concurrency;
- Supabase advisor and private Ledger-table RLS disposition;
- required human, rights/legal, and release-owner decisions;
- authorized live model, provider, and customer evidence.

Production deployment and Git tag creation remain unauthorized.
