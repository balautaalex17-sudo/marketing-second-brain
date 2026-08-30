# Track A and Parallel-Track Review

> **Historical integration snapshot.** The Track A staging evidence remains valid, but the
> parallel-track table and findings below describe the earlier baseline identified in this report.
> Several source tracks were repaired or added afterward. Do not use this file as the current
> release verdict; use the [current release state](../../docs/release/CURRENT_RELEASE_STATE.md).

## Review identity

```yaml
date: 2026-08-30
remote_main: 162ea858d16092f8fc520e064d001f6ca5130774
integration_baseline: ed15b4e5e6e6ea736325d555b108d50b0e22a723
track_a_branch: release/staging-verification-c6-m1
staging_project: izrpnbtvucviexrnezco
production_deployed: false
consequential_actions_enabled: false
```

The integration baseline contains the parallel source candidates locally. Remote `main` was not
updated during this review. Source-control integration is not deployment, release approval, or
evidence that an offline contract works with live customers or providers.

## Track A verdict

`PASS_WITH_EXTERNAL_RELEASE_BLOCKERS`

- Product Brain Candidate.6, lifecycle, and Measurement M1 are applied only to authorized
  nonproduction staging.
- Hosted pgTAP passed 21/21 foundation, 57/57 memory, 10/10 Marketing Core, 66/66 Candidate.6,
  22/22 export/erasure, and 123/123 Measurement M1 assertions.
- Measurement M2 passed 15/15 in a rollback-only overlay and is not deployed.
- The authenticated production-build browser journey passed sign-in, onboarding, business
  creation, one-page website ingestion through Inngest, three staged review candidates, JSON
  export, governed erasure, and fixture cleanup with zero browser errors.
- The repository gate passes 55 test files and 586 tests, all candidate validators, typecheck,
  lint, formatting, connector conformance, and the 17-route production build.
- Staging finishes with zero tenants, businesses, Track A users, Measurement rows, and M2 schema
  objects.

Track A fixed reproduced release blockers rather than redesigning the candidates: a time-dependent
M1 fixture, a business-insert `RETURNING`/RLS ordering bug, a PostgreSQL timezone-offset validation
bug, historical pgTAP suites running at the wrong migration boundary, and a Node/npm lockfile
toolchain mismatch.

Production promotion is still blocked by the first real GitHub database-job run, branch-protection
administration, explicit disposition of current Supabase advisories, human/rights/legal and release
approval, and all live-model/provider/customer evidence named below.

## Parallel-track disposition

| Track                        | Verified result                                                                                                             | Release disposition                                                                                                                                                          |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Measurement M2 manual import | Source UI/service contracts are integrated; 15/15 hosted rollback pgTAP and repository tests pass.                          | Not deployed. No staging M2 browser claim.                                                                                                                                   |
| Product–Measurement bridge   | Read-only `decision-evidence-bundle.v0.1` contract and deterministic tests pass without adding a migration.                 | Source-only. A concrete PostgreSQL exact-row-hash reader and Candidate.6-compatible read-only Product reader are still required.                                             |
| Growth Diagnostician         | 64/64 authored synthetic scenarios pass every deterministic contract score.                                                 | Offline candidate only. It uses its own diagnostic bundle, has no live bridge/persistence/customer evidence, and provides no empirical accuracy or causal-validity estimate. |
| Experiment Ledger            | Immutable state-machine, analysis, and lesson-candidate contracts pass deterministic tests.                                 | Offline contract only. PostgreSQL persistence, RLS, transactions, reviewer authority, and concurrent duplicate-result enforcement are explicitly absent.                     |
| Connector conformance        | Three synthetic providers execute 24 cases each, 72 provider/case executions total, with unsupported capabilities explicit. | Harness only. No network or live provider conformance is proven.                                                                                                             |
| Professional Brain benchmark | Deterministic retrieval ran across 98 scenarios. Query probes match 15/40 and mismatch 25/40.                               | Model comparisons and superiority gate are `NOT_EXECUTED`; no superiority claim is supported.                                                                                |
| Product extraction benchmark | No distinct Track H benchmark branch or artifact is present in the integrated baseline.                                     | Missing, not reviewed as complete.                                                                                                                                           |

Bridge, Diagnostician, and Ledger must not be described as release-ready. Their contracts are useful
inputs for later integration, but their required deployment adapters and authority boundaries do not
exist end to end.

## Review findings

### P2 — Credential references are syntactically opaque, not secret-safe

`lib/measurement/connectors/staging.ts` accepts any nonempty string beginning with
`credential-ref://`. A caller could therefore place secret material after that prefix and still pass
`isOpaqueCredentialReference`. No current synthetic fixture exposes a secret, but this predicate is
not a safe live-connector boundary. Before live connectors, require a bounded identifier grammar or
server-side credential-vault lookup and add negative fixtures for embedded tokens, query strings,
fragments, whitespace, and excessive length.

### P1 — Parallel contracts lack live authority integration

The bridge deliberately depends on injected readers; the Diagnostician does not consume the bridge's
final `DecisionEvidenceBundle`; and the Ledger has no database enforcement. Merging their source does
not prove tenant-safe runtime composition, concurrency behavior, reviewer authority, or action safety.

### P1 — Evaluation cannot support a performance claim

Professional model answers and blinded grades were not executed. The deterministic benchmark itself
records 25/40 query-probe mismatches and marks the superiority gate `NOT_EXECUTED`. The Growth
Diagnostician's 100% result is on authored synthetic labels and cannot be presented as real-world
accuracy.

## Supabase advisory disposition

- Security: 52 notices, consisting of one informational intentional deny-all RLS table and 51 generic
  authenticated `SECURITY DEFINER` warnings. Candidate and Measurement denial paths pass live pgTAP,
  but the warning set still requires an explicit production disposition. See the
  [security-definer advisor](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable)
  and [RLS-no-policy advisor](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy).
- Performance: 120 informational notices, 53 unindexed foreign keys and 67 unused indexes. Empty
  staging makes unused-index findings nonrepresentative, while covering-index needs should be reviewed
  before production volume. See the
  [foreign-key index advisor](https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys).

## Required next gates

1. Integrate the Track A commit into the preserved integration branch and run the real GitHub
   `offline` and `database` jobs.
2. Configure `main` branch protection to require pull requests, current branches, and both checks;
   block force pushes and deletion.
3. Review and disposition all authenticated security-definer functions and high-value missing indexes
   before production promotion.
4. Deploy and browser-test M2 separately if it is approved.
5. Implement the bridge's concrete read-only adapters, then adapt and re-evaluate the Diagnostician
   against the final bridge bundle.
6. Add Ledger persistence/RLS/transaction/concurrency enforcement before operational use.
7. Run explicitly authorized live connector and model benchmarks. Do not claim superiority or
   release readiness before those results exist.
