# Execution workspace: implementation and requirement review

Reviewed 2026-09-07. This is a local implementation report, not a production-release approval.

## Outcome and scope

Operator Desk now has one Execution workspace with Queue, Campaigns, Experiments, Reviews and Results. The Fieldwork scenario supports the complete local loop: evidence-backed work, immutable plan versions, separate reviews, simulated delivery and stops, operator-entered outcomes, result review, a business-specific candidate learning, Brain traceability, Activity history and an updated next investigation. It generates no conversion lift, statistical confidence, real spend or live provider receipt.

Authenticated guided-work persistence is implemented behind existing authentication and business membership, using new PostgreSQL tables and a privileged command writer. Its application boundary is tested, but the migration and database isolation tests have NOT been executed or applied. Docker Desktop's engine was unavailable on this host after two attempts. The authenticated route displays an unavailable-storage blocker until the migration is applied and verified. Real experiment composition, live delivery and promotion to validated memory remain gated by existing authoritative systems.

## Repository and deployment reconciliation

- Worktree: `operator-experience-v1`, branch `feat/operator-experience-v1`.
- Starting HEAD and remote `main` both resolved to `0e86d996f05b7aa7cc6dbd1efe897a8655c5469e` on 2026-09-07.
- The sibling `marketing-second-brain` checkout was older (`8967a24`). It was not reset or used to overwrite the newer interface.
- Existing uncommitted Overview, Business cabinet/editor and Brain canvas work was retained. The substantial pre-existing diff is not all part of this implementation.
- Inspected the public beta and [deployment provenance](BETA_DEPLOYMENT.md). Its Brain/Overview additions came from the newer uncommitted worktree. The deployed top navigation still had Experiments and the campaign insight still used unsupported causal wording.
- No commit, push, merge, migration application or deployment was performed for this task. The hosted beta therefore still has the previous interface.

## Architecture and source map

| Reference | Implementation |
|---|---|
| Domain | [contracts](../../lib/execution/contracts.ts), [workflow](../../lib/execution/workflow.ts), [saved-record validation](../../lib/execution/validation.ts) |
| Workspace | [shared detail, editor, reviews, run and results](../../components/operator/execution/workspace.tsx), [styles](../../app/execution.css) |
| Demo | [scenario](../../lib/execution/demo.ts), [local storage](../../lib/execution/storage.ts) |
| Server | [authenticated command service](../../lib/execution/service.ts), [server action](../../app/%28protected%29/app/businesses/[businessId]/execution/actions.ts) |
| Database | [migration](../../supabase/migrations/20260907153724_execution_workspace.sql), [rollback-only isolation tests](../../supabase/tests/013_execution_workspace.test.sql) |
| Connections | [projections](../../lib/execution/projections.ts), [linked views](../../components/operator/execution/linked-views.tsx), [server views](../../components/operator/execution/server-views.tsx) |
| Domain evidence | [workflow tests](../../tests/unit/execution-workflow.test.ts), [service tests](../../tests/execution/service.test.ts) |
| Browser evidence | [scenario and responsive tests](../../tests/browser/execution.spec.ts), [local-only configuration](../../tests/execution/playwright.config.ts), screenshots in `reports/execution` |

A discriminated command union and one transition function govern changes. Versions and approved results are immutable; subsequent edits append versions or corrected, unreviewed results. Each event references the same record/version and relevant review, attempt, result, candidate and evidence. The graph and Activity derive their records from that source instead of saving competing copies.

Demo state uses a versioned browser key and Web Locks with expected-revision checks. Corrupt stored data is preserved and writes stop. Earlier experiment drafts can be imported without deleting their original browser key. Authenticated components never read this key: they issue narrow server commands, load current actor and business membership, and use a database compare-and-swap write. Row-level security protects reads; clients cannot submit arbitrary saved records, approvals or provider receipts directly. Current membership is checked again by the database writer. Business erasure cascades through the new records and revisions; ordinary application roles cannot delete audit history.

The existing Experiment Ledger remains the sole authority for governed experiments. Its atomic adapter and planner were inspected and retained. Authenticated experiment creation fails closed until authoritative candidate composition is available; guided operational/research work is explicitly separate. The existing paid-canary readiness, approval, spend-governor, monitoring and stop contracts remain intact, linked from Execution. No new provider executor is substituted for them.

## Routes and reused components

| Route | Behavior |
|---|---|
| `/demo/fieldwork/execution` | Local synthetic shared workspace; view, record, section and evidence are addressable query parameters. |
| `/app/businesses/[businessId]/execution` | Authenticated shared workspace; authoritative persistence required; archived/viewer access is read only. |
| `/app/businesses/[businessId]/execution/ledger` | Existing authoritative read-only Ledger history. |
| `/execution` | Shortcut to the Fieldwork demo. |
| Old demo `/experiments` | Redirect into Execution; known old study IDs map to their existing unified record. |
| Old authenticated `/experiments` | Redirect into Execution's experiment view. |
| Demo `/canary` | Redirect to the campaign's creative/version record. |
| Authenticated `/canary` | Existing governed canary remains reachable through Execution's capability details. |
| Brain, Overview, Activity | Project execution state and link back to exact records. Authenticated Brain keeps existing canonical memory separate from observation candidates. |
| Authenticated `/settings` | Restored the missing destination for existing workspace navigation and integration settings. |

Reused `EvidenceInspector`, `EvidenceLink`, `ReviewDiff`, `StatusBadge`, `BlockerPanel`, Operator layout primitives, campaign SVGs/copy, scenario evidence, Business reviews, diagnosis services, Ledger history and canary infrastructure. Removed the former duplicate demo experiment editor and standalone simulated canary/activity state. Existing Business fact review remains authoritative in Business/Brain.

## Requirement matrix

Status: **Implemented** means local source behavior with verification listed below; **Gated** means an explicit unavailable external authority or live dependency; **Unverified** means prepared source without runtime database evidence. No Gated or Unverified row grants production readiness.

| Prompt requirement | Status | Implementation / evidence | Blocker or limit |
|---|---|---|---|
| 0: inspect repository, main, dirty tree, recent history and deployed UI | Implemented | Reconciliation above; README, STATE, OBJECTIVES, INDEX and relevant architecture, measurement, experimentation, execution, governance and experience docs inspected | Hosted beta remains unchanged |
| 0: preserve useful Brain, Overview and local changes; no unauthorized publication | Implemented | Updated the newer dirty worktree in place, no reset/push/deploy | Existing and task changes coexist |
| 1: connected operational product and complete first loop | Implemented | Shared workspace and full synthetic browser scenario | Real provider loop gated |
| 2: Overview, Business, Brain, Execution, Activity, Settings | Implemented | `workspace-shell.tsx`; browser navigation check | None |
| 2: Experiments inside Execution; no new top-level Campaign/Data/Results/Reviews | Implemented | Five internal views, compatible redirects, Brain owns demo data inspection | Existing auxiliary authenticated tools stay reachable |
| 3: one workspace, five interconnected views, operational density | Implemented | Same records filtered by work type/state/review/result; desktop rows and phone layout | None |
| 4: proposed/blocked/review/scheduled/active/awaiting-outcome/review-ready queue | Implemented | Typed lifecycle and queue excludes only final states | Seed records begin as drafts, no fabricated active work |
| 4: title/type/channel/status/owner/next action/due/mode/budget/blocker | Implemented | Queue rows and expanded detail; first actionable blocker shown | Live spend unknown |
| 4: associations/evidence/approval requirements | Implemented | Campaign links, linked work, EvidenceInspector and exact-version reviews | Source facts remain governed outside Execution |
| 4: ten distinct work types, including operations/research/true experiment | Implemented | Typed work types and enforced methodology distinctions on create/edit | True authenticated experiment composition gated |
| 5: persistent record identity and Brief → Assets → Review → Run → Results | Implemented / Unverified | Shared detail and demo persistence tested; server persistence prepared | Database runtime unavailable |
| 5: objective/hypothesis/rationale/evidence/counterevidence/unknowns/information value | Implemented | Versioned Plan schema and editor | Operator text is not automatic verified evidence |
| 5: primary/secondary metrics/guardrails/prerequisites/stops/channel/audience/destination | Implemented | Versioned Plan, evidence details and run blockers | Live measurement-health derivation gated |
| 5: budgets/schedule/versions/assets/approvals/attempts/confirmations/results/learnings | Implemented | Typed nested records and audit events | Real provider receipts gated |
| 6: campaign is distinct, contains linked studies/actions/production work | Implemented | Campaign identity plus `campaignId` on same-business work | Channels are planning labels, not connectors |
| 6: objective/brief/audience/positioning/offer/channel/account/destination/tracking | Implemented | Campaign Plan fields and review display | Exact provider identity must be externally verified before live execution |
| 6: schedule/budget/limits/reservations/spend/status/history/approvals/outcomes | Implemented / Gated | Plan, Budget, attempts, result and review views | Live reservations/spend use existing canary authority; workspace cannot spend |
| 7: hook/angle/claim/offer/format/CTA/audience/channel/concept/copy | Implemented | Structured creative editor and side-by-side comparison | None |
| 7: image/video references, landing/email version, immutable versions | Implemented | Asset format/reference/destinationVersion and version history; reused image previews | Asset upload/publishing is not claimed; external URLs are references |
| 8: preserve drafts, hypothesis/evidence/success/prerequisites/guardrails/stops/cost | Implemented | Versioned Plan, earlier-draft import, Ledger history link | None |
| 8: control/baseline/variants/primary/guardrails/window/sample/assignment/contamination/delay | Implemented | Controlled-method fields and complete-design gate | No generated sample sizes or MDE without justified methodology |
| 8: qualitative/exploratory/operational completion criteria and epistemic boundaries | Implemented | Type checks; causal verdicts cannot be supplied through operator commands | Authoritative causal analysis integration required |
| 9: edit → new version → exact review → approve/change/reject | Implemented | Immutable append, reviewer/time/notes/conditions and field comparison | Historical pending reviews cannot approve new targets |
| 9: approved version preserved and material edit requires fresh reviews | Implemented | Domain and browser version tests | None |
| 10: study/creative/landing/campaign/execution/budget/result/learning distinctions | Implemented | Eight review types with exact targets and reviewer roles | Learning review retains candidate status; no validated/global promotion |
| 10: action confirmation is separate from all approvals | Implemented | Attempt confirmation state machine | Authenticated operators cannot submit provider confirmations |
| 11: integrate canary package, accounts/destination/spend/schedule/audience/creatives/prerequisites/stops | Implemented | Reused creative assets and governance concepts; demo canary redirects; authenticated readiness link | Live canary release gates unchanged |
| 11: request/pending/acknowledged/confirmed/unknown preserved for actions and stops | Implemented | Synthetic transition tests and run UI | Simulation is explicitly local; actual receipt/stop dispatch gated |
| 12: typed proposed/draft/review/approved/blocked/ready/scheduled/running/outcome/result/final states | Implemented | Central reducer; known failure and cancellation paths; invalid-transition tests | Unknown delivery cannot be reported as failure to escape reconciliation |
| 13: intended objective/version/audience/action/metric | Implemented | Result view linked to immutable Plan and Assets | None |
| 13: actual delivered version/time/channel/account/confirmation/deviation/failure/interruption/stops | Implemented | Result schema, immutable attempt links and audit | Operator reports or simulation, not automatically measured provider data |
| 13: spend/reservation/production cost/missing costs | Implemented | Budget and result details; null means unknown | Live cost reconciliation absent |
| 13: observed primary/secondary/baseline/window/sample/delay/attribution/data quality | Implemented | Result form and readable summary | User reports do not create statistical evidence |
| 13: operational/mixed/inconclusive/insufficient/invalid/stopped conclusions | Implemented | Distinct conclusions and separate result review | Supported/not-supported causal verdicts gated pending authoritative analysis |
| 13: continue/stop/revise/replicate/expand/reduce/gather/new experiment/no action | Implemented | Recorded next-action disposition; linked follow-up creation | Proposed follow-up is unapproved |
| 14: result → review → candidate → Brain | Implemented | Separate result/learning commands; browser loop | No automatic validated lesson |
| 14: statement/source/evidence/counterevidence/context/business/audience/channel/conditions/limits/date/replication/reviewer/state | Implemented | LearningCandidate contract and Brain details | Confidence is observation_candidate, no fake numeric confidence |
| 14: backwards lesson/result/action/decision/evidence and forward future work | Implemented | Graph edges, exact links, sourceLearningId and linked follow-up research | Authenticated canonical memory promotion remains governed separately |
| 15: €72/€80 update is business knowledge, not experiment learning | Implemented | Existing Brain price record classified business; execution candidates have separate surface | None |
| 16: preserve Overview decision sections and link recommendation to Execution | Implemented | Existing growth surface retained, primary action uses stable record; after candidate recommends interviews | No new large dashboard/counts |
| 17: remove unsupported cause and confidence claims | Implemented | Campaign note is possible CPM driver with alternatives, missing time-series/window limitation | No numeric confidence invented |
| 18: Fieldwork/August/marketing reference/campaign/funnel/goals/provider scopes distinct | Implemented | Existing disclosures retained; new execution scope at point of use | Reference data remain samples |
| 18: dataset/period/currency/units/status/attribution/limitations and ambiguous targets | Implemented | Scope panel and CPC target labelled unit unspecified | Unknown source unit cannot truthfully be invented |
| 18: unavailable revenue/profit/retention stay unavailable | Implemented | Existing missing-data contracts retained | Requires authoritative cost/customer histories |
| 19: Activity who/when/record/version/review/action/outcome/evidence/stops | Implemented | Events derived from actual commands, filters and exact record links | Existing service audits remain alongside execution |
| 19: Results interpretation separate from audit; demo vs auth storage | Implemented / Unverified | Separate result records and server-projected Activity | Database application pending |
| 20: reuse diagnosis/Decision Evidence/Ledger/atomic adapter/snapshots/governance | Implemented | Existing backend inspected and preserved, Ledger history integrated | Candidate composition provider missing |
| 20: authoritative planning chain, no client fake production substitute | Gated | Authenticated experiment creation fails closed at server boundary; guided research explicitly separate | Authoritative candidate composition + live Measurement health + existing Ledger binding |
| 21: demo local synthetic, no authority/live claim | Implemented | Explicit labels, simulated outcomes and no-spend tests | Browser-local data are not a shared database |
| 21: authenticated tenancy, provenance, immutable versions/approvals/audit/Ledger | Implemented / Unverified | Server actor lookup, RLS migration, membership recheck, transactional revision history, 21 prepared SQL assertions | PostgreSQL runtime/hosted verification pending |
| 22: production Measurement health | Gated | Capability panel; manual completion readiness is not live source health | Authoritative Measurement derivation |
| 22: worker execution/dispatch/stop dispatch/provider confirmation | Gated | Existing paid-canary contracts retained; no new live transport enabled | Worker/runtime composition and authorized provider evidence |
| 22: credential resolution/secret vault/alerts | Gated | No credentials in client/state; capability blockers | Approved secret references and delivery adapters |
| 22: hosted concurrency/provider authorization/account/business/budget/live measurement/release | Gated | Existing NO_GO gates and scope checks preserved | Hosted evidence and authorized release environment |
| 23: campaign/experiment lifetime/daily/allocated/reserved/spent/remaining budgets | Implemented | Typed minor-currency amounts and Budget view, no fabricated actual spend | Live reservation and billing remain external |
| 23: pacing/projected overspend/authority cap/provider cap/local-vs-provider distinction | Implemented / Gated | Caps explicit; pacing/overspend visibly unknown; local governor disclaimer | Billing time series required for forecasts |
| 24: freshness/source identity/completeness/measurement/attribution/costs/conflicts/blockers | Implemented | EvidenceInspector, Scope, Budget, prerequisite and trust blockers | Live health not inferred from an operator checkbox |
| 25: preserve typography/palette/density/structured lists/controls/responsive accessibility | Implemented | Existing primitives and narrow CSS; four-width browser checks/screenshots | Device QA beyond Chromium remains a release follow-up |
| 26: reuse before rebuilding and remove duplicates | Implemented | Reuse list and routes above; old demo experiment/canary/activity implementations consolidated | Authoritative paid executor and manual workspace have different authority, intentionally |
| 27: typed record/work/campaign/study/variant/asset/version/review/approval/attempt/confirmation/reservation/result/learning/audit | Implemented | Explicit schemas, discriminated command/state unions and central reducer | Plan fields are text where operator narrative is appropriate |
| 28: no fake connections/publication/spend/stop/attribution/causality/statistics/profit/retention/freshness/learning/globality | Implemented | Visible scopes, unknowns, hard command gates and adversarial tests | Any live claim requires the blocked authority |
| 29: domain, service, regression, TypeScript, lint, formatting and build checks | Implemented / Unverified | Verification section and final logs | Database checks not executed |
| 30: navigation/tabs/queue/detail/review/history/creative/results/Brain/Overview/Activity | Implemented | Synthetic browser scenario plus four widths | Authenticated browser flow awaits disposable DB fixture |
| 30: keyboard/focus/dialogs/overflow/mobile tables | Implemented | Evidence/search focus tests, responsive queue and creative checks | See final browser result below |
| 31: coherent Fieldwork end-to-end scenario, no invented positive conversion result | Implemented | Steps below; browser test follows same IDs through all surfaces | Synthetic completion is operational only |
| 32: first credible closed loop before broad channel support | Implemented locally / Gated live | One complete reviewed synthetic loop and prepared guided-work backend | Real evidence ingestion and consequential execution remain blocked |
| 33: product definition of done | Implemented | Five views, identity/versioning/reviews/results/candidate/Brain/Overview/Activity/scopes | External items explicitly gated above |
| 33: engineering definition of done | Implemented / Unverified | Typed commands, approvals, authoritative server path, preservation of Ledger/governance, verification | No claim that prepared DB equals verified DB |
| 33: truthfulness definition of done | Implemented | Hard no-provider/no-spend/no-causal/no-auto-promotion boundaries | Production readiness not claimed |
| 34: phases audit/domain/queue/campaigns/studies/reviews/canary/results/Brain/links/backend/verification | Implemented / Gated | All local phases covered; independent work continued despite DB blocker | External gate list above |
| 35: reread requirements, matrix, stale concepts/claims/storage/state/authority audit | Implemented | This matrix plus final source audit and checks | No publication authorized |

## Minimum domain acceptance evidence

| Required check | Evidence |
|---|---|
| 1 Work-type distinctions | Workflow tests cover four seeded types and invalid methodology edits. |
| 2 New version after edits | Workflow append test and browser editor/history test. |
| 3 Approved version immutability | Original JSON unchanged; new version has no inherited authorization. |
| 4 Invalid transition rejection | Finish/review/start/fail/stop constraints tested. |
| 5 Separate approval types | Study cannot authorize execution; budget approval cannot authorize work. |
| 6 No approval, no consequential action | Start gate and authenticated provider/spend blockers. |
| 7 Request differs from confirmation | Pending and acknowledged attempts never imply running. |
| 8 Unknown preserved | Unknown action/stop cannot be retried or called failed; reconcile exact attempt. |
| 9 Result may be inconclusive | Review maps inconclusive to explicit final state. |
| 10 Completion does not validate learning | Finish creates no result/learning; approved result still requires explicit candidate command. |
| 11 Candidate retains sources | Record, version, result, decision, evidence IDs, audience/channel/business retained. |
| 12 Reporting scopes not merged | Demo execution dataset/period distinct from reference/August data; authenticated rejects demo mode. |
| 13 Demo cannot spend | Nonzero actual spend rejected; no provider transport used. |
| 14 Tenant/business isolation | Service/domain tests; prepared RLS tests, runtime database evidence still missing. |
| 15 Stop transitions | Request/ack/unknown/confirmed; no finish while stop unresolved. |
| 16 Reservation boundaries | Separate budget review, authority cap, zero authenticated reservation; existing canary suites retained. |
| 17 Stale/conflicting evidence | Run blockers and workflow tests; review conditions require a new version. |
| 18 Activity same identity/version | Derived events with record/version and outcome links. |
| 19 Overview links to Execution | Full browser loop opens linked record and changes next investigation after candidate. |
| 20 Brain links to result/action/evidence | Graph/service assertions and browser backlink round trip. |

## Reproducible Fieldwork walkthrough

1. Open `/demo/fieldwork/execution` and **Check five price surfaces**.
2. Inspect the current €80 founder evidence and older €72 website evidence. The original conflict remains traceable.
3. Edit as a new version. Record the five-surface prerequisite as resolved for this synthetic scope, evidence as current, and measurement readiness as a completion check. Save version 2.
4. Request and approve separate study and execution reviews, with notes. Other asset or budget reviews are required when applicable to the selected work.
5. In Run, request simulated execution. Pending dispatch is visible; optionally simulate unknown and then reconcile with a confirmed synthetic outcome.
6. Finish work and record outcomes. Use a five-surface checklist, no real spend, unknown customer/conversion/retention effects, and **Operationally completed** or **Inconclusive**.
7. Review the exact result separately. Create a candidate stating that consistency alone does not establish customer understanding.
8. Trace the candidate in Brain, return to its result, inspect Activity, and open Overview's next customer-comprehension investigation.
9. Optionally create linked follow-up research from the candidate. It starts unapproved with a persistent source-learning link.

## Migration and release follow-up

The prepared migration is `20260907153724_execution_workspace.sql`. It adds records, immutable revision envelopes, RLS policies and two RPCs; it does not change existing Ledger/canary schemas. The new rollback-only test is included in `npm run db:test`, which CI runs at the final migration boundary.

Before enabling authenticated storage: start the repository's disposable local Supabase stack, apply the complete migration chain only to that disposable environment, run `npm run db:test`, verify a successful owner/edit/review/result path and role revocation across independent sessions, and verify erasure plus migration privileges with the actual database. Then use the repository's approved staging migration process and hosted concurrency gates. Do not run a reset against production. Hosted credentials and provider releases are separate explicit approvals, not implied by running the demo.

No historical demo data is uploaded to a server. Existing draft import is explicit and preserves its original browser key. Authenticated rollout needs no fabricated seed records. Existing real-money readiness remains NO_GO.

## Verification record

Final command outcomes and exact counts are recorded in `reports/execution/VERIFICATION.md`; the full repository log is `reports/execution/full-check.log`. Screenshots cover queue and creative comparison at 1440, 1067, 768 and 390 pixels. The latest changed behavior is checked again after the final requirement audit. Database tests remain unexecuted, as stated above.
