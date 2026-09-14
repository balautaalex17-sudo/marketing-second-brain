# AI marketing judgment: local verification, 2026-09-14

Source-publication follow-up: the user subsequently authorized pushing all pending
work to `main`. The complete graph source/exports are now also included in
`docs/algorithm-map`, with a repository-relative build path. Earlier no-push and
external-graph-only statements below describe the completed verification snapshot,
not the later publication instruction. See the atlas README and import verification.

The local implementation connects model-led diagnosis, research, strategic choice,
reviewable work, result interpretation and reviewed memory. Real SQL persistence
and authority checks passed in disposable PostgreSQL. **Live model capability and
better marketing decisions have not been demonstrated.** No model credentials,
approved account route or enabled business inference policy were available.

No commit, push, production migration, deployment, customer contact, advertising
spend or publication was performed. Existing uncommitted Execution UI work was
preserved. The source is the `operator-experience-v1` worktree at base `375125b`.
The initial findings are in [GAP_MAP.md](../../docs/ai-judgment/GAP_MAP.md);
configuration and contracts are in [RUNTIME.md](../../docs/ai-judgment/RUNTIME.md).

## What is connected

| Stage | Implemented behavior | Evidence and remaining limit |
|---|---|---|
| Business context | Server-derived tenant/business/actor; existing verified bundle; source dates, dependence, omissions, contradictions and reviewed outcomes | Contract tests and real SQL scope checks; hosted Auth/PostgREST not exercised |
| Diagnosis and selection | One configured capable lead model, broad brief and mechanisms, distinct candidate sketches, comparative choice, strongest alternative and disconfirmation | Real provider adapter is implemented; software tests use explicitly synthetic responses |
| Research | Bounded targeted private retrieval and source-bound numerical tools, deduplication, one research round, revised proposal history | Source adapters/contracts tested; public search and customer research unavailable |
| Evidence review | Separate semantic assessment plus code checks of every material claim, exact references/quotes, source category, omissions, memory use and causal limits | A model assessment is fallible semantic review, not empirical or human confirmation |
| Guided work | Selected research, operational, creative or measurement work becomes an existing unapproved versioned record; actual draft copy can be included | The actual compiler and all 16 subsequent workflow versions persisted in disposable SQL |
| Experiments | Exact governed business blueprint and source-bound design calculation compile to the existing atomic Ledger DRAFT adapter | Six compiler checks and existing adapter regressions pass; successful new AI-to-Ledger SQL insertion and hosted path remain pending |
| Result and memory | Exact reviewed original result -> descriptive AI interpretation -> learning candidate -> existing review -> eligible local observation in the next context | The complete synthetic manual loop passed; original results remain intact; no causal or global promotion |
| Operator UI | Marketing decision panel on existing Execution page, saved runs, alternatives, sources, uncertainty, drafts, status, next task and review preparation | Actual React static rendering checked at 390/1440 px; full hydrated authenticated flow pending |

The old Growth Diagnostician remains unchanged and visible as a comparison.
Its selected bottleneck and weights do not constrain the new model's recommendation.
When it rejects an unsupported bundle, its unavailability and exact reason remain
visible while applicable business constraints continue to govern preparation.

Code owns permissions, integer costs, deadlines, source versions, leases, numerical
calculations, exact-version reviews and receipts. An operation lease is a temporary
exclusive right to advance one saved task. The model receives no action tool or
permission-writing interface. Each call pins its actual route and pricing. Unknown
provider outcomes retain their cost reservation and cannot be blindly retried.
Source/consent changes are rechecked before execution, including inside SQL.

## Actual model and tool paths

1. Execution page -> `JudgmentWorkspace` -> same-origin
   `POST /api/businesses/[businessId]/judgment`.
2. `server.ts` resolves the existing authenticated business context and policy,
   begins/claims a persisted run, and calls `runner.ts` for one bounded task.
3. `provider.ts` verifies the configured account model through
   `GET https://api.openai.com/v1/models/{id}`, then sends structured JSON requests
   to `POST https://api.openai.com/v1/responses`, with `store:false`, no action tools
   and no automatic inference retry. This is the implemented path; no such live
   request was executed during this task.
4. The runner dispatches authorized private retrieval through the existing bundle
   service, or `runNumericalResearch` over an authorized stored input record.
   The model cannot provide arbitrary calculation inputs through this interface.
5. `compileGuidedWork` uses the existing Execution workflow and atomic preparation
   RPC. `compileJudgmentLedger` uses the existing production atomic Ledger adapter.
   Both prepare unapproved work; the latter requires an exact supported blueprint.
6. `compileLearningCandidate` uses the existing save/review path. A later authorized
   context retrieves only current eligible reviewed observations and their limits.

The shared upper bounds are 8 model calls, 3 research requests, 2 revisions and
1 structural repair, with lower business limits supported. Tenant-wide inference
reservations are separate from advertising budgets. No enabled policy was seeded.

## Representative outputs and provenance

[synthetic-loop.json](synthetic-loop.json) contains actual runner/compiler/workflow
outputs driven by **canned contract responses and synthetic outcomes**. Every model
receipt says `fixture-model` and `fixture-*`; the recorded token/cost numbers are
test arithmetic, not invoices or actual inference usage.

The first fixture considers customer fit and sales delay as competing explanations,
with lead-fit review, sales-delay review and follow-up repair as alternatives.
It prepares a lead-fit review. Exact study/creative/execution reviews and a manual
delivery step precede a synthetic CRM result over 20 synthetic entries.
The interpretation records follow-up omissions, unknown customer impact, no
controlled comparison and limited applicability. After result and learning review,
the next fixture selects follow-up repair and explicitly cites the local observation.
This change was scripted by the test author. It proves information can traverse the
connected path; it does not prove that a model learns or makes a better decision.

For this real-bundle fixture the unchanged deterministic baseline returns
`UNAVAILABLE`: `Growth diagnosis cannot discard blocking Product evidence:
DIR-1, UNKNOWN-1.` Its weight stays null. A separate isolated orchestration fixture
uses a labelled baseline of `MEASUREMENT` and a deliberately different model
response to test that the baseline cannot overwrite selection. That isolated
baseline value is a fixture, not a measured engine comparison.

The six frozen evaluation inputs cover mixed SaaS leads and delayed conversion,
a low-data repair service, a known price-disclosure problem where action is
reasonable, ecommerce refunds/margins, a healthy group's growth opportunity, and
stale/inapplicable memory with contradictory attribution and injected instructions.
They specify inputs, not a winning answer. They were authored alongside this
implementation and are not an independently authored human holdout.

The opt-in evaluation compares the actual unchanged baseline, a single strong
lead model with the same research access and common semantic verifier, the workflow,
and memory/research/challenge ablations, twice per case. Per-case responses,
variability, cost, latency and correction effort are retained. The rubric is frozen
outside the model's input/tools. Expert scores, independent holdout results,
live comparisons and business uplift are **pending**. No quality winner is claimed.
An existing evaluation report blocks another invocation until costs are reconciled,
the record is preserved and a new allowance is explicitly approved.

## Checks actually run

| Check | Result | What it proves |
|---|---|---|
| `npm test -- --reporter=default --reporter=json --outputFile=reports/ai-judgment/regression-results.json` | 97 files passed, 1 skipped; **1,049 tests passed, 1 skipped**, 65.15 seconds | Full regression suite, including frozen baseline and existing authority behavior; before the final same-research-access comparison correction |
| `npx vitest run --configLoader runner tests/ai-judgment --reporter=default --reporter=json --outputFile=reports/ai-judgment/targeted-results.json` | **65 passed, 1 skipped**, after the comparison correction | 29 runner/provider/evidence, 16 numerical, 6 Ledger compiler, 3 learning loop, 9 HTTP boundary, 2 interface checks |
| `node scripts/verify-ai-judgment-db.mjs` | **20 passed**, 26 exact migrations, 16 actual Execution versions; server stopped | Real SQL, transactions, RLS and competing sessions in a new loopback PostgreSQL 17 database |
| TypeScript, repository lint, formatting, documentation checks, production build, `git diff --check` | Passed; final check record alongside this report | Local source correctness and buildability; no production runtime claim |
| Explicit capability invocation with AI disabled and empty credentials/routes | Expected failure: `LIVE EVALUATION UNAVAILABLE`, exit 1 before dispatch | A disconnected AI cannot pass as a live capability result; this is a negative check, not a live evaluation |
| Independent statsmodels 0.14.6 calculations | Golden values matched | Binary interval/sample calculation agreement, not arbitrary design validity |
| Actual React static HTML through Chromium | **4 viewport/state checks passed**, no horizontal overflow | Disabled unavailable state, selected work/draft, disclosures and source/review labels at phone/desktop sizes |
| Local graph through Chromium | **2 checks passed** | Preserved numeric process 6, strategic selection details and implementation status in English/Romanian |
| `node build-deep-map.mjs` | 30 modules, 180 authored steps, 900 leaves, 180 recipes, 393 graphs, 2,192 nodes | Local graph source and generated artifacts agree; zero mandatory consensus steps |

Raw evidence: [full regression](regression-results.json), [final targeted checks](targeted-results.json),
[database checks](database-verification.json), [interface/graph checks](interface-verification.json),
[final source checks](final-checks.json), and [expected disconnected-capability failure](disconnected-capability-results.json).
The database report completed at `2026-09-14T10:34:13.980Z`, identifies its disposable
directory, and confirms shutdown. Local Auth identity functions are controlled
fixtures, not hosted Supabase Auth. The two-session lease check uses separate real
database sessions, not a mock concurrency result.

Database adversarial checks include foreign-business reads, revoked membership,
viewer writes, forged run/approval data, duplicate operation identities, aggregate
budget admission, competing claims, wrong leases, in-flight cancellation with held
costs, immutable history, forged Ledger confirmation, atomic/idempotent draft
preparation, and consent/source changes after review blocking actual execution.
HTTP checks mock the authenticated service; they separately prove origin rejection,
strict input authority, bounded bodies, safe errors and no-store responses.

Numerical golden example: treatment 120/1,000 vs control 100/1,000 gives a Newcombe
95% difference interval of approximately `[-0.00749217, 0.04755067]`. A .10 baseline
and .02 absolute minimum effect at .05 two-sided alpha/.80 power requires 3,841 per
arm under the supported approximation. Unsupported allocation/designs, invalid
counts and unsuitable source records are rejected. Synthetic, immature or confounded
results are not labelled causal; no result grants scaling permission.

## Failures, fixes and unfinished verification

- The original comparison baseline threw on retained Product blockers. The adapter
  now exposes its failure without losing those blockers or vetoing useful reasoning.
- Initial SQL verification exposed duplicate owner seeding and missing row-lock
  privileges. The disposable fixture accommodates the existing owner trigger;
  the migration grants only the narrow `changed_at` update privilege needed for
  locks, not permission to rewrite source revisions. All 20 checks then passed.
- Initial Ledger fixtures had stale rationale IDs, omitted metric definitions or
  mismatched baselines. They were corrected to provide the exact original inputs;
  operational/source gates were preserved.
- Static browser setup initially used the wrong dependency location and graph
  control name. Correcting the setup verified the real controls. A graph export
  initialization error and stale status/translation wording were also corrected.
- Final comparison review restored equal research access to the single-model
  variant, and prevented overwriting a previous live-evaluation cost journal.
- Docker Desktop and, later, starting the local app server were rejected by
  automatic approval review. The app-server rejection supplied only **"blocked by
  policy"**. No bypass or deployment was attempted. Disposable SQL and static
  rendering were verified separately; the full authenticated/hydrated browser
  flow and hosted Auth/PostgREST remain pending.
- The single live capability test was intentionally skipped. No enabled credentials,
  account-verified route/pricing or consented inference allowance was present.
  A separate negative invocation with AI explicitly disabled failed as unavailable
  before dispatch, as required. Its failure is retained separately from regression results.
  No model quality grade, independent expert review or actual uplift was obtained.
- Public/customer research, image/video production, actual publication, provider
  delivery and complete measured Ledger causal interpretation remain unconnected
  in this slice. Paid execution retains its separate NO_GO release gates.

## Changed files

All application paths below are relative to
`C:/Users/cycla/Documents/ChatGPT/Second Brain/operator-experience-v1/`.

- New `lib/ai-judgment/`: `contracts.ts`, `prompts.ts`, `evidence.ts`, `provider.ts`,
  `runner.ts`, `numerical-tools.ts`, `compiler.ts`, `ledger-compiler.ts`, `learning.ts`,
  `storage-validation.ts`, `server.ts`.
- New `app/api/businesses/[businessId]/judgment/route.ts` and
  `components/operator/judgment-workspace.tsx`; small integration edits in
  `app/(protected)/app/businesses/[businessId]/execution/page.tsx`,
  `lib/execution/service.ts` and `.env.example`.
- New `supabase/migrations/20260913190355_ai_judgment.sql` and
  `scripts/verify-ai-judgment-db.mjs`. No production migration applied.
- New `tests/ai-judgment/`: `fixtures.ts`, `runner.test.ts`, `numerical-tools.test.ts`,
  `ledger-compiler.test.ts`, `learning-loop.test.ts`, `route.test.ts`,
  `interface.test.ts`, `live-evaluation.test.ts`.
- New `evaluation/ai-judgment/cases.ts`, `review-rubric.json`,
  `docs/ai-judgment/GAP_MAP.md`, `RUNTIME.md`, and the records/screenshots in this folder.
- Updated `STATE.md`, `CHANGELOG.md`, `docs/INDEX.md`, and relevant
  `experience/{DECISIONS,LESSONS,FAILURES,EXPERIMENTS}.md` entries.
- Protected Measurement M0, `PHASE_3_MASTER_EXECUTION_PROMPT.md`, deterministic
  diagnosis/planner implementations and dependency manifests were not changed.
  Earlier dirty Execution styling, thread/filter components, tests, screenshots
  and deployment documentation belong to the preserved pre-existing work.

Graph files are a separate source tree at
`C:/Users/cycla/Documents/ChatGPT/Second Brain/outputs/algorithm-map/`:
new `judgment-update.mjs`; edited `deep-data.mjs`, `build-deep-map.mjs`,
`system-order.mjs`, `graph-view.mjs`, `deep-map.template.html`; regenerated map HTML,
English/Romanian SVGs, process documentation, manifest and local `site/` staging.
The overlay updates underlying responsibilities and per-module detail/status,
preserving module/authored-step IDs and numeric navigation. Eight obsolete
consensus-detail nodes were removed; it does not claim every future module is live.

At `2026-09-14T10:39:52.7755088Z`, the published graph returned HTTP 200 and the
same SHA-256 as before this task:
`cfe80cb94f208495b583c0b5a217c042598eefaea30051df65c015400e7bec36`.
Updated local `site/index.html` has SHA-256
`00562c93316d363895d1b7315aa85721d98e00aaa18ca4125a4f6556a4f391dd`.
The separate `judgment-publication-verification.json` records the comparison.
The published graph therefore still represents its earlier snapshot.

## Smallest next verification

Configure an explicitly approved account model, current pricing and a small
synthetic evaluation allowance using `RUNTIME.md`, then run the opt-in live
evaluation and preserve its receipts. Independent reviewers must assess the
recommendations before claiming improved judgment. Separately use an approved
isolated Supabase/app environment to test login, persisted advance/reload,
supersession, exact reviews, manual results and the next recommendation through
the hydrated UI. These remain verification dependencies, not claimed completion.
