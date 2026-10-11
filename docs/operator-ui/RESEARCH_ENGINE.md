# Research intelligence engine

2026-10-03. Local implementation extending the existing Operator Desk. This is a working first slice with scripted-provider verification, not a claim of live autonomous research or validated commercial performance.

## Product flow

An owner sets a business objective, horizon, permitted public pages, refresh interval and research allowance. The system retrieves the private Product Brain, governed shared professional knowledge, available measurement evidence and reviewed execution history before allocating investigations. Missing economics remain unknown. The planner can identify idea, no-users, early-users, growing, established, declining or unknown situations and allocate 2–20 scoped investigations according to the available evidence and allowance.

The worker saves a mission, investigates, generates alternatives through two independent lenses, checks their sources, freezes the candidate/evidence packet, and requests independent assessments. Approved OpenAI and Anthropic routes are used when configured. Each available provider family evaluates current and conservative scenarios in both candidate orders. Close contenders in portfolios of more than two receive balanced pairwise calls. Aggregation gives each family equal weight; repeated samples are not market observations or probabilities of profit.

Material uncertainty can trigger a targeted follow-up investigation, a new candidate version, source verification and fresh judgments. Runs stop at a useful next decision, exhausted refinement, missing evidence, a limit, cancellation, changed context or uncertain provider outcome. Subscription accounts still have call, token, task, concurrency and deadline limits even when marginal dollar cost is zero.

Research overview, Market, Customers, Competitors and Opportunities show the same mission evidence through different views. The existing Gaps destination and manual planning records remain accessible. Opportunity detail exposes its profit mechanism, evidence, opposing evidence, assumptions, scenarios, failure conditions, requirements and cheapest informative test. Agent assignments, actual model configurations, receipts, rejected outputs and failures live in Run details.

Create experiment proposal saves an unapproved experiment design in the existing execution workflow with source references and assumptions. It reserves no campaign spend and does not launch work. The existing authoritative Experiment Ledger design/launch requirements continue to apply. Outcomes and reviewed local learning from the existing workflow can be retrieved by subsequent research; generated hypotheses never automatically become Knowledge or shared professional principles.

## Code and state

- `lib/research-engine/contracts.ts`, `validation.ts`: bounded model contracts and durable snapshot validation.
- `context.ts`: private/shared evidence retrieval, measurement snapshot, paginated execution history and revision checks.
- `engine.ts`, `evaluation.ts`: independent phases, reservations, versioned candidates, source checks, frozen ballots, equal family weighting, cost arithmetic and overlapping-portfolio warnings.
- `sources.ts`: exact authorized HTTPS pages through the existing DNS-pinned public website transport, with bounded responses and excerpts, scope, dates, hashes and source lineage.
- `storage.ts`, `server.ts`, `worker.ts`: authorized reads, configuration, idempotent starts, durable checkpoints, cancellation, draft handoff and background recovery.
- `handoff.ts`, `projection.ts`: existing experiment drafts and attributed private graph records. Re-projecting a run replaces its derived records; it does not duplicate them or promote knowledge.
- `workers/inngest/research-engine.ts`: one driver per run, up to four drivers globally, up to four tasks per mission wave, bounded retries and a five-minute refresh/recovery schedule.
- `app/api/businesses/[businessId]/research/route.ts`: authenticated server actions through a same-origin API. Browser-supplied actor or tenant identity is not accepted.
- `components/operator/research/engine-overview.tsx`: decision-first Research surface and owner settings.
- `supabase/migrations/20261003191204_research_intelligence_engine.sql`: additive policies, runs and append-only history, tenant/business RLS, service-only mutation functions, one active mission per business and budget holds.

The database holds the entire mission allowance before dispatch and saves each batch reservation before calling a model. A rejected batch dispatches none of its tasks. Lease loss, unknown provider results or invalid usage receipts retain the hold and stop automatic retries. Cancellation cannot reactivate a mission. Changed membership, inference consent, source revisions, expired evidence, policy or deadline stop subsequent work. Current research daily allowance is enforced across the tenant using the most restrictive enabled research policy.

Independent model calls read the same saved phase input. A generator does not see the other generator's proposal. Initial judges cannot see authoring model fields or earlier scores. Candidate packet hashes, old candidate versions and all ballots remain inspectable in saved history.

## Source reconciliation

The working checkout was already ahead of `main` and contained unrelated changes. `main` was `7847275188f5aa8df1bf33136438e557e0b202e4`; the working branch was `feat/fixed-creative-profitability-pilot` at `c6e76ed`. The published release record names snapshot `12e761fff293261e187ec21c90ffcf8d3c02b95f`, which is not a local tree object in this checkout. The protected beta Research sample was inspected directly and still displayed the previously published manual Research flow. Existing working Research, Strategy, Delivery, evidence and approval controls were extended in place. No reset, release snapshot, push, hosted migration or deployment was performed for this change.

## Activation dependencies and limits

The current local configuration has AI judgment disabled, no approved agent model routes and no Inngest event key. The UI reports unavailable setup; the sample is explicitly illustrative and cannot call a model. Live source retrieval and model quality have not been validated by this implementation's fixture tests.

Activation requires the additive migration and its prerequisite migrations, an authenticated business with existing AI consent, evaluated account model routes, a connected signed background worker, and an owner-saved research allowance. Preserve the existing account and release approval process. Do not enable flags or reuse another business's credentials merely to make the preview appear active.

This slice retrieves owner-authorized exact public pages. It does not implement an unrestricted search crawler, licensed market feeds, automated customer outreach or interview collection. Identical page contents and declared source origins share dependence identifiers; complete citation-chain reconstruction across unrelated syndication is not claimed. Failed or missing source access remains an explicit gap.

Economics are cited scenarios or unquantified hypotheses. Unique cost identities prevent duplicate costs inside a scenario; shared dependencies and overlapping audiences are flagged rather than summing their upside. This is not a portfolio optimizer, a calibrated profit forecast or causal validation. Duplicate proposals are not yet semantically clustered. A model's source assessment remains fallible.

Reviewed outcome retrieval reuses the existing learning rules. The new Research handoff is a draft, not a completed authoritative Ledger experiment or a measured business result. The complete live question-to-experiment-to-reviewed-learning demonstration remains pending real connections, supported experiment design and real outcomes. No self-modifying prompts, judge weights or shared-knowledge promotion were enabled.

Model quality comparisons against single-agent, retrieval-assisted and simple-ensemble baselines remain unperformed. Before promotion, freeze held-out business cases and available-at-the-time source packets, give each approach the same objective and hard allowance, record actual cost/time, and have independent reviewers assess source correctness, decision usefulness and dissent preservation. Separate factual mistakes from unsupported commercial predictions. Historical replay cannot reveal counterfactual outcomes of actions never taken.

## Verification

Focused tests exercise independence, swapped orders, equal-family aggregation, close-contender pairwise calls, targeted refinement, frozen versions, malformed references, rejected output retention, budget boundaries, ambiguous provider outcomes, cancellation, scope, draft handoffs and existing navigation/learning/provider behavior. Providers and outcomes in these checks are explicitly synthetic.

The disposable PostgreSQL harness applied all 31 repository migrations and passed 35 checks. It persists the actual research worker's scripted-provider trace through a complete investigated and judged mission, every checkpoint and an existing-workflow experiment draft. It also verifies RLS, leases, consent and owner-membership revocation, expired evidence, unknown charges, late cancellation and the pre-existing guided result/reviewed-learning loop. Trusted recovery can close a mission after its initiating actor loses access; ordinary reads and dispatch still require current permission. This proves local storage and control behavior, not hosted Auth behavior, real inference or business performance. Evidence: `reports/research-engine/database-verification.json` and `persisted-run-fixture.json`.

To reproduce locally in PowerShell without production credentials:

```powershell
$env:WRITE_RESEARCH_DB_FIXTURE='1'
npx --no-install vitest run --configLoader runner tests/unit/research-engine.test.ts
$env:VERIFY_RESEARCH_DB='1'
node scripts/verify-ai-judgment-db.mjs
```

The PostgreSQL harness uses a new disposable local directory and stops its own server. It does not load `.env` or a remote database URL. Browser evidence and remaining findings are recorded in `reports/research-engine/browser-verification.json` and the Research surface brief after visual verification.
