# Current Release State

**Remote main reverified:** 2026-09-05
**Remote `main` baseline:** `630b1f0ffba7c5ffdc27f33f27138e6e0a131740`
**Latest local candidate:** `feat/paid-ads-canary-readiness`
**Production deployment:** No
**Consequential actions:** Disabled

The user authorized source integration into `main` on 2026-09-05. This commit records the Paid Ads
Canary engineering candidate, based on the read-only baseline
`630b1f0ffba7c5ffdc27f33f27138e6e0a131740`. Deployment and spend remain unauthorized.
Historical staging and CI evidence below remains
evidence only for the exact commits and migration boundaries that produced it.

## Latest local candidate

Latest continuation: current-schema local PostgreSQL passes 14 files / 796 assertions;
historical Product fixtures remain byte-for-byte unchanged with separate compatibility copies.
Local lint now has zero errors after retirement of the unreachable legacy worker RPC, with
warnings retained. Local security advisors reported no ERROR/WARN findings; this is not hosted
acceptance. Terra architecture accepts fake-provider sandbox rehearsal only. The disposable
concurrency harness hit a schema-restore permission restriction before racing, cleaned up,
and did not elevate privileges. All seven multi-session races remain unverified. See the
latest dated subsection of the linked report for evidence superseding historical rows below.

| Area | Current result | Evidence boundary |
| --- | --- | --- |
| Paid Ads Canary v0.1 | Meta-only package, exact human approval, atomic spend reservation, paused provisioning, activation-last ordering, five-minute monitoring contract, heartbeat stop, and exact-campaign rollback are implemented | Runtime defaults off; no account, credential, network call, campaign, approval, or spend used; production composition absent |
| Canary database | Clean local reset; pgTAP 011/012 pass 145 tests, compatible final-boundary 007-012 pass 352 tests, and locally generated types match; direct writes denied, operations leased/idempotent, stop retries idempotent, and Measurement descendants checked | Local lint retains one pre-existing Product Brain error plus warnings; approved remote database, runtime RLS, advisors, and real concurrency remain unverified |
| Canary provider | Narrow Meta action adapter binds credential revision, business/account identity, canonical operations, immutable payloads, and exact receipts; unknown writes require reconciliation | Simulator/source evidence only; no production vault resolver or authorized Meta rehearsal |
| Canary operations | Server-only boundary accepts identifiers and defaults false | No authoritative numeric Measurement health builder, durable five-minute worker, production stop dispatcher, or verified alert transport |
| Professional retrieval cycle v4 / runtime control v5 | 25/40 probes; 78.73% Professional critical; guardrailed critical 65.30%, corrected-rubric qualification 71.14%, relationship 70.00%, contradiction 91.67%; immutable-rubric qualification 52.24% | Targets remain unmet; unresolved overlays fail closed; model comparison not executed |
| Product extraction realistic v2 | Chromium rendered 120 controlled documents with 367 labeled facts and 50 dynamic checks; three expected malformed-shell page errors and zero unexpected errors; reported positive metrics 1.0, contradiction false-positive rate, unsupported inference, and authority leakage 0 | Template-coupled synthetic labels; no customer/open-web proof |
| Provider verification v3 | Exact vault/tenant/business/connection/account binding, scoped record UUIDs, cursor and refresh hardening, and quality-signal handoff; 88/88 focused tests pass | No credential, network, or live account used |
| Ledger policy hardening | Direct writes denied in source across six Ledger tables; focused tests pass and pgTAP source plan is 142 | Migration apply, live RLS, pgTAP, generated types, advisors, and concurrency not executed |
| Diagnosis and Planner v2 | Existing 120 Diagnosis and 130 Planner synthetic cases pass; reviews now bind semantically to the selected hypothesis, evidence, metrics, and blockers | Human labels and real outcomes not executed |
| Closed-loop v1 | Exact identity chain, fixed freshness ceilings, atomic Ledger DRAFT adapter and database evidence/diagnosis preconditions | Local proof only; production deployment and concurrency remain open |
| Observability v2 | Bounded persistent local transport and fixed dashboard/SLO projections pass focused tests | Not an approved production telemetry service or operational process |
| Security | Final Terra review confirmed all five fixes and found no independently reproducible remaining HIGH/CRITICAL source escape in reviewed files | NO_GO; no production security sign-off; CI does not satisfy lint/advisor gates |

Real-business paid-canary readiness remains **NO**. Controlled execution and autonomous marketing
remain **NO**. The 2026-09-05 focused canary suite passes 10 files and 115 tests, plus strict
TypeScript. Application tests pass 87 files/945 tests and the build passes with 16 generated pages.
Final Terra review returns NO_GO. Professional retrieval, production runtime
composition, provider authorization, live database proof, independent Product labels, human
approval, real outcomes, telemetry ownership, and release protection remain blockers.
See the [Paid Ads Canary report](../../reports/release/PAID_ADS_CANARY_READINESS_2026-09-03.md) and
[operator runbook](../paid-ads-canary/README.md).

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
| Professional retrieval cycle v4 / runtime control v5 | 25/40 probes; 78.73% Professional critical and 65.30% guardrailed critical recall | Corrected-rubric qualification 71.14%; relationship 70.00%; contradiction 91.67%; immutable-rubric qualification 52.24%; targets unmet; models `NOT_EXECUTED` |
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
- Professional retrieval improves to 25/40 query probes, 78.73% Professional critical recall, and
  65.30% guardrailed critical recall. Corrected-rubric qualification, relationship, and contradiction
  recall are 71.14%, 70.00%, and 91.67%; immutable-rubric qualification is 52.24%. Requested targets
  remain unmet and model comparison remains `NOT_EXECUTED`.
- Diagnosis and Planner v2 remain synthetic and advisory-only. Observability can persist bounded
  local test evidence but has no approved production operational backend.

Final Terra review found no HIGH or CRITICAL source escape and returned `NEEDS_MORE_ENGINEERING`.
Its estimates are 78% engineering completion, 18% read-only production readiness, and 8% of the
whole original autonomous vision. The candidate is not ready for a real-business read-only pilot,
controlled execution, or autonomous marketing. See the
[current cycle report](../../reports/release/READ_ONLY_PRODUCTION_CYCLE_2026-09-03.md).
