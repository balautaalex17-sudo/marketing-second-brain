# Current Release State

**Verified:** 2026-09-03
**Remote `main` baseline:** `952495b918d425c3363db937e42a7e02fb8ef0af`
**Latest local candidate:** `integrate/read-only-production-v3-20260903`
**Production deployment:** No
**Consequential actions:** Disabled

The newest read-only engineering cycle exists only on the local integration branch. It has not been
pushed, merged, tagged, or deployed. Remote `main` retains the preceding engineering candidate.
Historical staging and CI evidence below remains evidence only for the exact commits and migration
boundaries that produced it; it does not verify this cycle's new Ledger policy migration.

## Latest local candidate

| Area | Current result | Evidence boundary |
| --- | --- | --- |
| Professional retrieval cycle v4 / runtime control v5 | 22/40 probes; 51.99% Professional critical, 35.57% guardrailed critical, 34.76% qualification, 36.67% relationship, and 66.67% contradiction recall | Far below targets; unresolved overlays fail closed; model comparison not executed |
| Product extraction realistic v2 | Chromium rendered 120 controlled documents with 367 labeled facts and 50 dynamic checks; three expected malformed-shell page errors and zero unexpected errors; reported positive metrics 1.0, contradiction false-positive rate, unsupported inference, and authority leakage 0 | Template-coupled synthetic labels; no customer/open-web proof |
| Provider verification v3 | Exact vault/tenant/business/connection/account binding, scoped record UUIDs, cursor and refresh hardening, and quality-signal handoff; 88/88 focused tests pass | No credential, network, or live account used |
| Ledger policy hardening | Direct writes denied in source across six Ledger tables; focused tests pass and pgTAP source plan is 142 | Migration apply, live RLS, pgTAP, generated types, advisors, and concurrency not executed |
| Diagnosis and Planner v2 | Existing 120 Diagnosis and 130 Planner synthetic cases pass; reviews now bind semantically to the selected hypothesis, evidence, metrics, and blockers | Human labels and real outcomes not executed |
| Closed-loop v1 | Exact identity chain, fixed freshness ceilings, and required atomic evidence/diagnosis precondition receipt | Production atomic persistence adapter not implemented; no action authority exists |
| Observability v2 | Bounded persistent local transport and fixed dashboard/SLO projections pass focused tests | Not an approved production telemetry service or operational process |
| Security | Static cycle-diff review found no HIGH or CRITICAL source defect | Not a live database, external, or production security sign-off |

Real-business read-only pilot remains **NO**. Controlled execution and autonomous marketing remain
**NO**. The integrated gate passes 76/76 Vitest files, 817/817 tests, all explicit Node suites,
validators, typecheck, lint, documentation, and the 16-page production build. Final Terra verdict is
`NEEDS_MORE_ENGINEERING`: 78% engineering completion, 18% read-only production readiness, and 8%
of the whole original autonomous vision. Professional retrieval is still an internal engineering blocker. Database,
provider, customer, human, and production-operation proof remain external gates.
See the [current cycle report](../../reports/release/READ_ONLY_PRODUCTION_CYCLE_2026-09-03.md).

## Historical remote integration

The preceding eight-track candidate was merged through pull request #2. Its final workflow run
`33381353961` passed both required jobs at integration head
`ec213b2aaecf93a4fb81038400c8aaf7ef7ecbb9`. It was source promotion, not production deployment.
GitHub reported that classic protection would not be enforced on the current private personal
repository plan, so `main` remains unprotected.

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
| Product extraction realistic v2          | 120 template-derived controlled documents executed in Chromium; 367 facts; 50 dynamic checks; reported metrics pass | Not independent held-out, open-web, customer, or production proof |
| Read-only provider verification v3       | Exact vault/connection/account/cursor/refresh boundaries; scoped UUIDs; 88 focused tests pass | No network, credential, live account, canonical write, or mutation   |
| Professional retrieval cycle v4 / runtime control v5 | 22/40 probes; 51.99% Professional critical and 35.57% guardrailed critical recall | Qualification 34.76%; relationship 36.67%; targets unmet; models `NOT_EXECUTED` |
| Diagnosis and Experiment Planner v2      | 120 Diagnosis and 130 Planner synthetic cases; selected-draft and semantic-review regressions pass          | Advisory only; human labels, outcomes, and execution not run         |
| Experiment Ledger current source         | Earlier 136/136 staging evidence retained; new direct-write denial source and 142-assertion plan added       | Current migration, pgTAP, generated types, advisors, concurrency open |
| Operational observability v2             | Bounded persistent local transport and fixed dashboard/SLO projections                                      | No approved production backend, dashboard, alerting, or SLO owner    |

No tag should be created until the relevant human, rights/legal, release-owner, branch-protection,
advisor, and live-evidence gates are truthfully resolved. Source-control integration and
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

This CI source sequence is configured and remotely verified. Candidate.4 is bounded immediately
before the Candidate.5 enum/migration pair, and the current Candidate.5 migration blob matches its
frozen final implementation commit. SHA-256-verified compatibility materializers create ignored
Candidate.5 and Candidate.6 test copies with only transaction-scoped inspection grants. The frozen
tests and migrations remain unchanged, and each grant disappears when pgTAP rolls back.

The eight-track integration repairs both source defects and preserves the workflow boundaries. Its
complete local `npm run check` gate passes 70 Vitest files and 761 tests, all explicit Node suites,
candidate validators, and the production build. The focused connector command passes 4 files and
64 tests without network calls or writes. Final-boundary nonproduction pgTAP passes 179/179.

GitHub run `33381353961` passes both required jobs:

- `offline`: 70/70 Vitest files, 761/761 tests, and the production build pass;
- `database`: Candidate.4 passes 93/93, Candidate.5 passes 74/74, Candidate.6 through Measurement M1
  passes 299/299, and the final M2/advisor/Decision/Ledger boundary passes 179/179.

Historical run `33334499302` failed because:

- `offline` stopped after 693 of 705 tests passed and 12 were skipped because the A8 builder tried
  to read uppercase `A1`/`A5` directory names on Linux while Git tracks lowercase `a1`/`a5` paths;
- `database` reached the final reset, then failed while applying the Experiment Ledger migration at
  the SQL alias `authorization`, before the final pgTAP suites could pass.

Those source defects were fixed by lowercasing only the Lane A filesystem segment while preserving
semantic identifiers, renaming the Ledger SQL aliases, and parenthesizing the ambiguous
`IS DISTINCT FROM CASE` expression. Three later pull-request runs exposed missing direct table
privileges in frozen Candidate.5 and Candidate.6 role-switching assertions. The hash-pinned,
rollback-only compatibility materializers fixed that CI-only inspection boundary without changing
the frozen artifacts. Read-only repository inspection found no classic `main` branch protection.
The required contexts passed, but GitHub will not enforce classic protection on this private
personal repository until it moves to a Team or Enterprise organization. No ineffective rule was
saved. See the [CI governance report](../../reports/repository/CI_GOVERNANCE_2026-08-30.md).

## Evidence boundaries

The staging and browser evidence is recorded in the
[Candidate.6 staging verification](../../reports/product-brain/CANDIDATE_6_STAGING_VERIFICATION.md)
and the
[Track A and parallel-track review](../../reports/repository/TRACK_A_AND_PARALLEL_TRACK_REVIEW_2026-08-30.md).
Those reports do not claim production deployment, human approval, or live customer/provider proof.

The next-phase evidence remains bounded:

- Product extraction reaches 1.0 across a 120-document template-derived controlled v2 suite executed
  in Chromium, with 30 adversarial cases and 50 dynamic checks. Pages and labels share fixture
  templates; no independent held-out, open-web, customer, or production claim is supported.
- GA4, Stripe, and Meta adapters are read-only and transport-injected, with a server-only credential
  and callback boundary. Exact connection/account/cursor/refresh checks are source-tested, but all
  provider evidence remains synthetic and no credential, network call, canonical write, or mutation
  was added.
- The staging advisor rerun reports 56 authenticated-definer warnings, one no-policy information
  finding, 41 unindexed foreign keys, and 80 unused indexes. The private Ledger authorization table
  has direct API privileges revoked but still needs a reviewed RLS defense-in-depth decision.
- The first-launch pack remains `DRAFT_OPEN_DECISIONS`; the review pack remains `OPEN_UNSIGNED` with
  `HOLD_NO_PRODUCTION_RELEASE`.
- M2, advisor remediation, Decision Context 009, and the earlier Ledger boundary are applied only to
  authorized nonproduction staging. Their historical 179 assertions pass. This cycle's Ledger policy
  migration, 142-assertion pgTAP plan, generated types, advisors, and concurrency remain unexecuted.
- Professional retrieval improves some aggregate recalls but regresses query-probe matches to 22/40
  under stricter actual-route reporting. It remains far below all requested targets; model comparison
  remains `NOT_EXECUTED`.
- Diagnosis and Planner v2 remain synthetic and advisory-only. Observability can persist bounded
  local test evidence but has no approved production operational backend.

Final Terra review found no HIGH or CRITICAL source escape and returned `NEEDS_MORE_ENGINEERING`.
Its estimates are 78% engineering completion, 18% read-only production readiness, and 8% of the
whole original autonomous vision. The candidate is not ready for a real-business read-only pilot,
controlled execution, or autonomous marketing. See the
[current cycle report](../../reports/release/READ_ONLY_PRODUCTION_CYCLE_2026-09-03.md).
