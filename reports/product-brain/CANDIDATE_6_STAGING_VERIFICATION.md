# Candidate.6 Staging Verification

## Identity

```yaml
repository: balautaalex17-sudo/marketing-second-brain
origin_main: fca95475a35730b0e64fa260819a845b950aa2f5
verification_head: 6bc307baea099e2f1771bf38a8ecf50974f6830e
candidate_contract: 0.1.1-candidate.6
contract_hash: 71071bc960663b025e64f4bd66c96d05a203fbafd0521388f69d1190600d582b
test_hash_after_pgtap_corrections: 3b66ca3b4d33bb3ddff66c4f1c1ce9754a00664e83ec45e42da4563df0384bbc
implementation_commit: 2a758d6c495c08564d80c8efd788a40d6ab34376
staging_project: izrpnbtvucviexrnezco
production_deployed: false
```

## Committed database sequence

1. Read-only precheck proved `USER_CONFIRMATION` was absent.
2. `candidate_5_user_confirmation_enum_commit` added and committed the enum value separately.
3. A transaction applied the exact Candidate.5 and Candidate.6 migration SQL and rolled back. The enum remained committed while Candidate.5/6 tables and columns disappeared, proving the commit boundary.
4. `product_brain_candidate_5_hardening` committed successfully.
5. `product_brain_candidate_6_hardening` committed successfully.
6. `product_brain_export_and_erasure` committed successfully.

The manual staging cycle exposed a source-control defect: PostgreSQL requires the new enum value to commit before Candidate.5 uses it, but the repository originally added and used the value in one migration. `20260828211631_product_brain_user_confirmation_enum.sql` now records that required boundary immediately before the unchanged frozen Candidate.5 migration, making a clean reset reproducible.

Final inspection reports 286 validated constraints, zero unvalidated constraints, RLS enabled on all 17 relevant public tables, 25 relevant policies, no public legacy context RPC, authenticated access to ticket-bound v2 context, service-only worker claim, and an empty staging data set after test cleanup.

## pgTAP

- Candidate.6: 66 of 66 assertions pass on the committed schema.
- Export/erasure: 22 of 22 assertions pass on the committed schema.
- Candidate.5: the migration committed, but its 74-assertion intermediate-schema test was not run before Candidate.6. A later transactional reconstruction was stopped because Candidate.6 intentionally removed the tokenless claim RPC, changed the page uniqueness key, and made `planned_url` required. The database CI previously repeated this error by running test 005 only after the final reset. The source-controlled enum boundary is now present, and CI resets through migration `20260828211632`, runs test 005 at that boundary, resets to the final schema, then runs tests 001-004 and 006-007. The corrected CI sequence could not be executed locally because the Docker daemon is unavailable, so its first GitHub run remains pending evidence.

The Candidate.6 pgTAP corrections were test defects only: two data-modifying CTEs were moved to PostgreSQL's required top level; SQLSTATE `57014` is caught by a helper because generic pgTAP exception handling does not catch `query_canceled`; and route-ticket cleanup is verified at the durable cleanup point before the next ticket mint because a delete followed by a denial exception rolls back together.

## Generated types and repository

Types were regenerated from committed staging and include `USER_CONFIRMATION`, worker lease/page fields, and export/erasure RPCs. `npm run check` passes:

```yaml
vitest_files: 43
vitest_tests: 442
product_brain_runtime_tests: 65
candidate_5_bytes_unchanged: true
candidate_6_release_tests: 18
production_build_routes: 17
```

## Browser evidence

```yaml
status: BLOCKED_BY_ENVIRONMENT
passed:
  - confirmed staging identity login reached the authenticated dashboard
  - tenant creation committed and redirected to the dashboard
blocked:
  - signup confirmation: staging Auth email rate limit was exhausted after disposable test addresses were rejected
  - remaining authenticated Product Brain flow: browser harness stopped after two navigation-assumption failures
  - durable local worker: app endpoint ran in cloud mode without INNGEST_SIGNING_KEY; local execution requires INNGEST_DEV=1 before server startup
not_claimed:
  - business/member UI flow
  - website queue and duplicate UI submission
  - worker processing and page resume/retry through browser
  - candidate/fact review through browser
  - decision-context UI
  - revocation UI
```

Both failed browser runs cleaned their businesses and ingestion data. Two empty test tenants and owners left by foreign-key cleanup order were then deleted by exact fixture ID. Final staging counts are zero tenants, businesses, auth users, ingestion runs, and erasure authorizations.

## Supabase advisors

The final security advisor reports 36 notices: one informational route-ticket table notice and 35 warnings, mostly pre-existing authenticated security-definer RPC notices. The two new warnings identify the export and erasure RPCs; their exposure is intentional because both functions perform actor and business-role checks internally and their denial paths pass live pgTAP. The final performance advisor reports 87 notices, with none tied to the new lifecycle objects.

## Branch protection

CI defines `offline` and `database` jobs. The database job now tests Candidate.5 at its own migration boundary before rebuilding and testing the final Candidate.6 schema; Supabase CLI help confirms both version-bounded reset and explicit pgTAP paths are supported. Repository administration could not be inspected because GitHub CLI/admin tooling is unavailable. Required `main` settings remain: require pull requests, require the `offline` and `database` status checks, require branches to be current before merge, dismiss stale approvals, and block force pushes and deletion.

## Final independent review

Terra found no remaining HIGH or CRITICAL code defect after the enum-boundary and CI-order fixes. Its verdict is `BLOCKED_BY_ENVIRONMENT`: full Product Brain browser/Inngest smoke, the corrected database job's first GitHub execution, branch-protection configuration, and human/legal approvals remain required before live Measurement integration.
