# CI and Repository Governance Review

## Status

`CI_READY_GOVERNANCE_BLOCKED`

The workflow defines stable `Integration checks / offline` and `Integration checks / database`
contexts. Database CI rebuilds the committed migrations at the Candidate.4, Candidate.5/enum, M1
staging, and final Experiment Ledger source boundaries instead of running historical contracts only
on the latest schema.

The first GitHub execution of the corrected workflow is still pending. No CI result, approval, or
protection state is fabricated in this report.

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

## GitHub governance blocker

No external mutation was made.

- `gh auth status` could not run because `gh` is not installed or on `PATH`.
- `where.exe gh` found no executable in the common GitHub CLI locations.
- Neither `GH_TOKEN` nor `GITHUB_TOKEN` is present in the environment.
- Without authenticated repository-administration access, current protection cannot be safely read,
  compared, or strengthened.
- A read-only remote query confirmed `origin/main` at
  `eb834346d176525f21293aa03ca83c2e24ac0fef` and returned no remote tag refs.

## Non-weakening administrator procedure

Run this only as a repository administrator after the two CI contexts have completed at least once.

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

- `npx prettier --check .github/workflows/ci.yml STATE.md BACKLOG.md CHANGELOG.md docs/release/CURRENT_RELEASE_STATE.md reports/repository/CI_GOVERNANCE_2026-08-30.md`: passed; the workflow parses as YAML and all changed governance files match repository formatting.
- `npm run docs:check`: passed for all 40 required files and local links.
- Focused CI-boundary assertions: passed for the stable job names and all four migration/test boundaries.
- The complete local `npm run check` gate passed 63 Vitest files and 705 tests, every explicit Node
  suite, candidate validator, type check, lint check, documentation check, and production build.
- Candidate.5 remained byte-for-byte unchanged; the Product Brain runtime suites passed 13/13 files
  and 65/65 tests on both invocations reached by the gate.
- This is local source evidence only. The GitHub jobs and the final database migration/pgTAP sequence
  have not executed.
- `docker --version` and `podman --version`: both commands are unavailable, so database resets and pgTAP could not execute locally.
- `git diff --check`: passed.

## Remaining release blockers

- first real GitHub `offline` and `database` pass;
- administrator-enforced non-weakening branch protection;
- local Docker/Podman database parity;
- Supabase advisor disposition;
- required human, rights/legal, and release-owner decisions;
- authorized live model, provider, and customer evidence.

Production deployment and Git tag creation remain unauthorized.
