# Candidate.6 Staging Verification

## Identity

```yaml
repository: balautaalex17-sudo/marketing-second-brain
remote_main: 162ea858d16092f8fc520e064d001f6ca5130774
integration_baseline: ed15b4e5e6e6ea736325d555b108d50b0e22a723
verification_branch: release/staging-verification-c6-m1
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
7. The exact Measurement M1 source migration committed successfully as hosted migration
   `20260830140231 measurement_m1_persistence`.
8. Measurement M2 was applied with its pgTAP body inside one outer transaction and rolled back. It
   is not present in the migration list or staging schema.

The manual staging cycle exposed a source-control defect: PostgreSQL requires the new enum value to commit before Candidate.5 uses it, but the repository originally added and used the value in one migration. `20260828211631_product_brain_user_confirmation_enum.sql` now records that required boundary immediately before the unchanged frozen Candidate.5 migration, making a clean reset reproducible.

Final inspection confirms no public legacy context RPC, authenticated ticket-bound v2 context,
service-only worker claim, RLS on all 14 Measurement M1 tables, no M2 helper function, and an empty
staging data set after browser and pgTAP cleanup.

## pgTAP

- Candidate.6: 66 of 66 assertions pass on the committed schema.
- Export/erasure: 22 of 22 assertions pass on the committed schema.
- Foundation: 21 of 21 assertions pass on the committed schema.
- Memory foundation: 57 of 57 assertions pass on the committed schema.
- Marketing Core rights: 10 of 10 assertions pass on the committed schema.
- Measurement M1: 123 of 123 assertions pass on the committed schema.
- Measurement M2: 15 of 15 assertions pass in a rollback-only overlay; M2 remains undeployed.
- Historical Product suites must run at their own schema boundaries. Candidate.6 intentionally
  removes the public legacy context RPC used by Candidate.4, so test 004 is not a valid final-schema
  test. CI now runs Candidate.4 through `20260825181500`, Candidate.5 through `20260828211632`, and
  then rebuilds the final schema for Candidate.6, lifecycle, M1, and M2. Docker is unavailable
  locally, so the corrected GitHub database job's first real execution remains pending evidence.

The Candidate.6 pgTAP corrections were test defects only: two data-modifying CTEs were moved to PostgreSQL's required top level; SQLSTATE `57014` is caught by a helper because generic pgTAP exception handling does not catch `query_canceled`; and route-ticket cleanup is verified at the durable cleanup point before the next ticket mint because a delete followed by a denial exception rolls back together.

## Generated types and repository

Types were regenerated from committed staging and include Candidate.6 lifecycle objects plus all 14
Measurement M1 tables and RPCs. The repository now standardizes on Node 22, matching current
Supabase client support. `npm run check` passes:

```yaml
vitest_files: 55
vitest_tests: 586
candidate_5_bytes_unchanged: true
candidate_6_release_tests: 18
connector_provider_case_executions: 72
production_build_routes: 17
```

## Browser evidence

```yaml
status: PASS
passed:
  - confirmed user sign-in and tenant onboarding
  - business creation under Candidate.6 RLS
  - one-page authorized website request
  - Inngest event publication, function execution, and SUCCEEDED run
  - three review-gated extraction candidates
  - authenticated product-brain-business-export-v1 download
  - no raw_html/raw_body key and no HTML markup in the export
  - governed owner erasure and redirect
  - zero browser console, request, or 5xx errors
  - fixture business, tenant, and user cleanup
not_claimed:
  - candidate/fact review through browser
  - decision-context UI
  - revocation UI
  - Measurement M2 browser flow
```

The smoke exposed and fixed two real blockers: business creation requested an immediate returned row
before the after-insert membership trigger made the Candidate.6 SELECT policy true, and the business
membership parser rejected PostgreSQL's valid `+00:00` timestamp spelling. The final governed
erasure removed business-owned ingestion and source rows. Final staging counts are zero tenants,
businesses, Track A auth users, all 14 Measurement table rows, and M2 schema objects.

## Supabase advisors

The final security advisor reports 52 notices: one informational intentional deny-all RLS table and
51 warnings in the generic authenticated `SECURITY DEFINER` category. Candidate.6 and Measurement
denial paths pass live pgTAP, but every warning still needs an explicit production disposition. See
the [security-definer advisor](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable)
and [RLS-no-policy advisor](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy).
The performance advisor reports 120 informational notices: 53 unindexed foreign keys and 67 unused
indexes. Empty staging makes unused-index evidence nonrepresentative; review covering indexes before
production volume. See the
[foreign-key index advisor](https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys).

## Branch protection

CI defines `offline` and `database` jobs and now uses Node 22. The database job tests Candidate.4 and
Candidate.5 at their own migration boundaries before rebuilding and testing the final Candidate.6,
lifecycle, M1, and M2 schema. GitHub's branch-protection endpoint returned `403 Forbidden`, so Track A
could not inspect or configure repository administration. Required `main` settings remain: require
pull requests, require the `offline` and `database` checks, require current branches, dismiss stale
approvals, and block force pushes and deletion.

## Final verdict

Track A's technical staging gate is `PASS_WITH_EXTERNAL_RELEASE_BLOCKERS`. This is not a production
release verdict. The corrected GitHub jobs must run, branch protection must be configured by a
repository administrator, Supabase advisories must be explicitly dispositioned, and human,
rights/legal, release-owner, live-model, live-provider, and customer-evidence gates remain open.
Consequential actions remain disabled.
