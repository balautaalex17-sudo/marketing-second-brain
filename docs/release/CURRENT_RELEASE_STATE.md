# Current Release State

**Verified:** 2026-08-31
**Remote `main`:** `6c3717480b5af3c137e296cc70d9da3197839838`, confirmed with a read-only
`git ls-remote` query
**Production deployment:** No
**Consequential actions:** Disabled

The previously local integration candidate is now on remote `main`. This release-truth pass made no
push, pull request, merge, workflow dispatch, tag, production deployment, branch-protection change,
or signed human approval. Corrected workflow run
[`33334499302`](https://github.com/balautaalex17-sudo/marketing-second-brain/actions/runs/33334499302)
executed on `main`; both required jobs failed. Current branch-protection state remains unverified.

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

The workflow committed on remote `main` reconstructs history at four boundaries:

1. Candidate.4 through migration `20260825181500`;
2. Candidate.5 through migration `20260828211632`, after the separate committed enum migration
   `20260828211631`;
3. the verified nonproduction staging boundary through Measurement M1 migration `20260829200000`;
4. the final local source boundary through Ledger migration `20260830230000`, with M2, advisor,
   Decision Context, and Ledger tests 007, 008, 009, and 010 after the final reset.

This CI source sequence is configured and statically checked. Candidate.4 is bounded immediately
before the Candidate.5 enum/migration pair, and the current Candidate.5 migration blob matches its
frozen final implementation commit. Run `33334499302` reached the final source reset, confirming that
the historical boundary steps ran before the final Ledger migration failed; this is not a database
pass.

The recorded complete local `npm run check` gate at direct parent `520480b` passed 63 Vitest files
and 705 tests, all explicit Node suites, candidate validators, and the production build. Commit
`6c371748` changed only this release document's whitespace.

A verified successful GitHub run of both corrected jobs remains an open release gate:

- `offline` stopped after 693 of 705 tests passed and 12 were skipped because the A8 builder tried
  to read uppercase `A1`/`A5` directory names on Linux while Git tracks lowercase `a1`/`a5` paths;
- `database` reached the final reset, then failed while applying the Experiment Ledger migration at
  the SQL alias `authorization`, before the final pgTAP suites could pass.

These are source defects outside the workflow orchestration; no `.github/workflows/ci.yml` change is
supported by the failure evidence. Branch protection is still unverified because the private
repository's protection endpoint requires authenticated administration access. See the
[CI governance report](../../reports/repository/CI_GOVERNANCE_2026-08-30.md).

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
