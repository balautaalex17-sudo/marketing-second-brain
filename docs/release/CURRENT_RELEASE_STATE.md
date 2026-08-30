# Current Release State

**Verified:** 2026-08-30  
**Remote `main`:** `eb834346d176525f21293aa03ca83c2e24ac0fef`; the current work exists only on a local integration branch
**Production deployment:** No  
**Consequential actions:** Disabled

No push, pull request, merge to `main`, GitHub run, tag, production deployment, branch-protection
change, or signed human approval occurred during this integration.

## Release identity

`git tag --sort=-creatordate` and `git ls-remote --tags origin` both returned no tag refs. The
repository therefore has no local or remote Git release tags. The following names are candidate
identifiers only:

| Candidate identifier                     | Verified state                                                                                             | Release state                                                        |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `Marketing Core v0.3.0-candidate.1`      | Frozen source bundle; deterministic remediation gates pass                                                 | Not imported, human/rights/live evaluation and release approval open |
| `Marketing Core v0.3.1-candidate.1`      | Frozen control overlay; 103/103 deterministic tests pass                                                   | Not action-capable or production-approved                            |
| `Product Brain v0.1.1-candidate.6`       | Authorized nonproduction staging, hosted pgTAP, generated types, browser/Inngest/export/erasure smoke pass | Not production-deployed or production-approved                       |
| `MEASUREMENT_M1_PERSISTENCE_CANDIDATE_1` | Authorized nonproduction staging; 123/123 hosted pgTAP pass                                                | Not production-deployed or production-approved                       |
| Measurement M2                           | Source migration and rollback verification only                                                            | Not deployed; no staging browser claim                               |
| Supabase advisor remediation             | Static source candidate: 22 function configurations and 16 indexes                                         | Live reset, pgTAP, and advisor rerun not executed                    |
| Decision Context v0                      | Concrete authenticated read-only source adapters and exact hash contract                                   | Migration 009/RLS/hash RPC/staging not executed                      |
| Growth Diagnostician v0                  | Integrated deterministic advisory source candidate                                                         | No live database, model, customer, or action evidence                |
| Product extraction Track H               | Offline benchmark executed reproducibly; weak extraction recorded                                          | Not production extraction proof                                      |
| Connector conformance                    | Credential grammar hardened; 72 synthetic provider/case executions                                         | No network or live-provider proof                                    |
| Professional Brain benchmark v1          | Deterministic retrieval: 23/40 probes; 13.43% guardrailed critical recall                                  | Model comparisons `NOT_EXECUTED`; no superiority claim               |
| Experiment Ledger persistence            | Accepted local source candidate; 58 focused tests and 136-assertion pgTAP source                           | Database, pgTAP, concurrency, and staging not executed               |

No tag should be created until the relevant human, rights/legal, release-owner, GitHub CI, branch
protection, advisor, and live-evidence gates are truthfully resolved. Source-control integration and
nonproduction staging do not grant production approval.

## CI release gate

The stable required-check contexts are:

- `Integration checks / offline`
- `Integration checks / database`

The local integration candidate's database check reconstructs history at four boundaries:

1. Candidate.4 through migration `20260825181500`;
2. Candidate.5 through migration `20260828211632`, after the separate committed enum migration
   `20260828211631`;
3. the verified nonproduction staging boundary through Measurement M1 migration `20260829200000`;
4. the final local source boundary through Ledger migration `20260830230000`, with M2, advisor,
   Decision Context, and Ledger tests 007, 008, 009, and 010 after the final reset.

This CI source sequence is configured and statically checked, but it is not evidence that the new
migrations or pgTAP suites executed.

The complete local `npm run check` gate passes 63 Vitest files and 705 tests, all explicit Node
suites, candidate validators, and the production build. The first real GitHub execution of the
offline and database jobs remains a separate open gate.

The first real GitHub run of this corrected sequence remains pending. Branch protection is not yet
confirmed or enforced; see the [CI governance report](../../reports/repository/CI_GOVERNANCE_2026-08-30.md).

## Evidence boundaries

The staging and browser evidence is recorded in the
[Candidate.6 staging verification](../../reports/product-brain/CANDIDATE_6_STAGING_VERIFICATION.md)
and the
[Track A and parallel-track review](../../reports/repository/TRACK_A_AND_PARALLEL_TRACK_REVIEW_2026-08-30.md).
Those reports do not claim production deployment, human approval, or live customer/provider proof.

New local evidence remains narrower:

- Track H executed offline and reported 0.3404 precision, 0.5161 recall, zero injection recall, and
  zero contradiction recall.
- Connector credential references are hardened, but all 72 provider/case executions are synthetic.
- The advisor candidate statically hardens 22 function configurations and adds 16 indexes; all 51
  generic definer warnings remain retained/deferred and 37 of 53 original foreign-key notices remain
  deferred. Live reset, pgTAP, and advisor reruns did not execute.
- The first-launch pack remains `DRAFT_OPEN_DECISIONS`; the review pack remains `OPEN_UNSIGNED` with
  `HOLD_NO_PRODUCTION_RELEASE`.
- Decision Context, Growth, and Ledger have offline source integration only. Ledger's 136 pgTAP
  assertions and two-session concurrency harness remain unexecuted. Actions and spend remain disabled
  throughout.
