# Current Release State

**Verified:** 2026-08-31
**Remote `main`:** `6c3717480b5af3c137e296cc70d9da3197839838`, confirmed with a read-only
`git ls-remote` query
**Production deployment:** No
**Consequential actions:** Disabled

The previously local 2026-08-30 candidate is now on remote `main`. The eight-track next-phase
candidate is integrated locally on `integrate/closed-loop-next-phase-20260831` at implementation
base `5357f581daafb148037f0c7163099d072aef1390`. It has not been merged to `main`, tagged, or
deployed. Corrected workflow run
[`33334499302`](https://github.com/balautaalex17-sudo/marketing-second-brain/actions/runs/33334499302)
executed on `main`; both required jobs failed on defects now fixed in the integration candidate. A
fresh pull-request run remains required. Read-only inspection found no configured classic `main`
protection; no branch-protection mutation has been made.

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
| Measurement M2                           | Authorized nonproduction staging; 15/15 final-boundary pgTAP pass                                          | No production import or real-business mapping approval               |
| Supabase advisor remediation             | Authorized nonproduction staging; 12/12 pgTAP pass; live advisors rerun                                    | Retained findings require production disposition                     |
| Decision Context v0                      | Migration 009 on nonproduction staging; exact hash/RLS suite passes 16/16                                  | No live customer/model or action evidence                            |
| Growth Diagnostician v0                  | Integrated deterministic advisory source candidate                                                         | No live model, customer, or action evidence                          |
| Product extraction Track C / Track H     | Frozen synthetic metrics reach 1.0 with six unseen perturbation groups                                     | Not open-web, browser-rendered, customer, or production proof        |
| Read-only provider sandbox               | GA4, Stripe, and Meta injected adapters; 4 files/64 tests and 72 neutral cases pass                        | No network, OAuth/vault, live account, canonical write, or mutation  |
| Professional retrieval v2                | 24/40 probes; 48.26% critical and 27.74% guardrailed critical recall                                       | Qualification regresses; targets unmet; models `NOT_EXECUTED`        |
| Experiment Planner v0                    | Deterministic governed-blueprint selection into a Ledger-compatible draft                                  | Advisory only; no free-form synthesis or execution port              |
| Experiment Ledger persistence            | Authorized nonproduction staging; 136/136 pgTAP, RLS, append-only, and erasure checks pass                 | Two-session concurrency remains unexecuted                           |
| Operational observability v1             | Privacy-safe source hooks and deterministic projections integrated                                         | No-op transport; no persistence, dashboard, alerts, or SLO approval  |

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

The eight-track integration repairs both source defects and preserves the workflow boundaries. Its
complete local `npm run check` gate passes 68 Vitest files and 759 tests, all explicit Node suites,
candidate validators, and the production build. The focused connector command passes 4 files and
64 tests without network calls or writes. Final-boundary nonproduction pgTAP passes 179/179.

A verified successful GitHub run of both corrected jobs remains an open release gate. Historical
run `33334499302` failed because:

- `offline` stopped after 693 of 705 tests passed and 12 were skipped because the A8 builder tried
  to read uppercase `A1`/`A5` directory names on Linux while Git tracks lowercase `a1`/`a5` paths;
- `database` reached the final reset, then failed while applying the Experiment Ledger migration at
  the SQL alias `authorization`, before the final pgTAP suites could pass.

These were source defects outside the workflow orchestration. The integration candidate lowercases
only the Lane A filesystem segment while preserving semantic identifiers, renames the Ledger SQL
aliases, and parenthesizes the ambiguous `IS DISTINCT FROM CASE` expression. The same Ledger
migration now parses and applies on PostgreSQL 17. Read-only repository inspection found no classic
`main` branch protection, but protection must not be configured until both required contexts have
passed and explicit mutation approval is present. See the
[CI governance report](../../reports/repository/CI_GOVERNANCE_2026-08-30.md).

## Evidence boundaries

The staging and browser evidence is recorded in the
[Candidate.6 staging verification](../../reports/product-brain/CANDIDATE_6_STAGING_VERIFICATION.md)
and the
[Track A and parallel-track review](../../reports/repository/TRACK_A_AND_PARALLEL_TRACK_REVIEW_2026-08-30.md).
Those reports do not claim production deployment, human approval, or live customer/provider proof.

The next-phase evidence remains bounded:

- Product extraction now reaches 1.0 across the unchanged frozen metrics and passes six unseen
  perturbation groups. The frozen injection and contradiction denominators are one each, and no
  live/browser/customer claim is supported.
- GA4, Stripe, and Meta adapters are read-only and transport-injected, but all provider evidence is
  synthetic and no credential, network call, canonical write, or mutation was added.
- The staging advisor rerun reports 56 authenticated-definer warnings, one no-policy information
  finding, 41 unindexed foreign keys, and 80 unused indexes. The private Ledger authorization table
  has direct API privileges revoked but still needs a reviewed RLS defense-in-depth decision.
- The first-launch pack remains `DRAFT_OPEN_DECISIONS`; the review pack remains `OPEN_UNSIGNED` with
  `HOLD_NO_PRODUCTION_RELEASE`.
- M2, advisor remediation, Decision Context 009, and Ledger are applied only to authorized
  nonproduction staging. Their 179 assertions pass, but Ledger's two-session concurrency harness
  remains unexecuted.
- Professional retrieval improves critical recall but remains below target and regresses on
  qualification; model comparison remains `NOT_EXECUTED`.
- Experiment Planner is advisory-only, and observability uses a no-op default without an approved
  operational backend.

The whole-project roadmap estimate is 72% with roughly a five-point uncertainty range. It is not
ready for a real-business read-only pilot and is not ready for autonomous execution. See the
[complete next-phase report](../../reports/release/CLOSED_LOOP_NEXT_PHASE_2026-08-31.md).
