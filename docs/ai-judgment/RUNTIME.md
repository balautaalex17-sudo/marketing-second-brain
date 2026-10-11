# AI marketing judgment, local candidate

Update, 2026-09-20: new application reasoning runs require the initiating user's ChatGPT or Claude account through the [personal account bridge](../operator-ui/AI_ACCOUNTS.md). The API provider remains for explicit historical evaluation tools only; the application worker no longer falls back to it. The notes below describe the older API-backed candidate unless superseded by the linked setup.

Update, 2026-09-15: the driver now runs through persisted Inngest worker tasks and queue recovery; the browser only starts/cancels/observes. Fixed creative adapters and read-only outcome import are documented in [creative runtime](../creative/RUNTIME.md). Older dated verification below is historical. Live provider capability and hosted registration/Auth remain unverified.

Status, 2026-09-14: implemented and connected in the current Operator Desk worktree.
Software tests and disposable PostgreSQL verification are separate from model
capability, hosted Supabase Auth, and release verification. No real inference,
publication, advertising spend, production migration or deployment was performed.

## Connected path

The existing Execution page adds a Marketing decision panel. An authenticated
operator asks a business question. The server derives tenant/business/actor,
reads the existing Decision Evidence bundle and execution history, and begins a
persisted, bounded judgment run. No client-supplied actor, permission or source
snapshot is trusted.

`lib/ai-judgment/provider.ts` has a real server-only OpenAI Responses API adapter,
behind a replaceable `JudgmentProvider` interface. Each call verifies the configured
model through `/v1/models/{id}` before `/v1/responses`. Requests use structured
JSON output, `store:false`, a deadline, an output limit, and no action tools.
The app does not select a model by an invented name, price, or presumed account
entitlement. Missing configuration produces an unavailable state, never an AI
label on the deterministic engine or fixture text.

The lead model constructs a business brief, competing mechanisms, distinct
candidate sketches, a comparative selection, uncertainty, research requests,
an optional unpublished draft and a stopping reason. The baseline remains the
unchanged Growth Diagnostician. Its failure is recorded as unavailable with its
reason rather than blocking the lead model or supplying fabricated confidence.
AI selection is not mapped back to a fixed bottleneck or weighted planner answer.

One worker invocation performs one persisted task. Targeted private retrieval and
source-bound numerical work can feed a revised diagnosis. A selective challenge
can precede revision. A separate semantic assessment checks all material claims,
missing assertions and objections. It is a separate call, not an independent
human or an infallible truth service. Code also checks scope, reference identity,
quote membership, evidence categories, memory coverage and experiment routing.

Selected guided work compiles into existing unapproved Execution records. The
existing exact-version study/creative/execution reviews remain necessary. Real
manual work records an operator-reported delivery receipt, never a provider
confirmation. AI result interpretation can prepare a learning candidate only
after review of the exact original result. Learning review produces the existing
`reviewed_local_candidate`, not a causal, transferable, or globally promoted fact.

Subsequent context retrieves eligible reviewed observations with their result,
mechanism, audience, offer, channel, objective, time, confounders and limitations.
The proposal must explain whether each retrieved observation changes the decision,
provides context, or is inapplicable. Rejected, superseded, expired, invalid and
foreign observations are excluded with reasons. The old fixed demo follow-up
logic is not used as proof of AI learning.

## Authority and persistence

Migration `20260913190355_ai_judgment.sql` adds scoped policies, current runs,
append-only history and private execution revision counters. Clients have only
RLS-filtered reads. A narrow trusted-service writer checks current membership,
business state and policy, then locks revisions and the tenant budget. Execution
reviews, delivery records and learning remain in the existing tables and workflow.

Each run has an operation UUID, one active lease, a source snapshot, policy and
prompt versions, call receipts, charges, proposal history and a supersedes link.
Duplicate begins and draft preparation replay without duplicating work or charges.
An active-run uniqueness constraint and database lease prevent concurrent callers
from dispatching the same task. An expired lease is reconciled to an unknown
external outcome; it is never blindly retried. Historical runs remain readable
by exact ID after they leave the most-recent-20 list.

Before dispatch and after every awaited model/retrieval call, the server rechecks
permission, policy and evidence. Final persistence rechecks source revisions.
Preparing work rechecks them atomically. Starting/scheduling AI-prepared guided
work also has a database trigger checking current consent, policy, original
decision link, source revisions, other-work versions and source expiration.
Removing the decision link from a later plan does not evade the original immutable
link. Legacy operator-authored decisions keep their previous behavior.

The service needs SELECT and UPDATE on only the `changed_at` column of the old
private source counters because PostgreSQL row locks require update privilege.
It does not receive permission to change those counters' `revision` columns.

Inference accounting uses integer microUSD, separate from advertising money.
Admission reserves the entire per-run ceiling. The tenant-wide rolling 24-hour
allowance includes held commitments across businesses; the minimum enabled
business policy cap is applied conservatively. Unresolved/cancelled in-flight
commitments remain held beyond 24 hours until administrator reconciliation.
No autonomous budget increase or charge-release mechanism is provided.

Before each call the configured maximum input/output cost must fit. UTF-8 bytes
plus a protocol allowance provide a conservative input admission bound, not a
claimed tokenizer or actual usage. A configured larger-capacity route can be
selected without an extra model call. Actual provider usage is retained. Each call
receipt pins the complete route, token ceilings, pricing and price reference so
later configuration changes cannot silently rewrite historical accounting.
Pre-dispatch model-availability failure has zero inference charge. Lost or
unusable post-dispatch receipts retain the reservation. A timeout is not proof
that the provider did no work. Cancellation stops further dispatch and preserves
possibly charged commitments.

The finite loop permits at most 8 model calls, 3 research requests, 2 proposal
revisions and 1 structural repair, with lower policy limits supported. Research
questions are deduplicated and independent reads can run together. There is no
recursive agent delegation. Deadline, cost, cancellation and unresolved evidence
produce explicit terminal statuses and a next owner/action. `cacheKey` records
scope/prompt/policy/source identity; no cross-run output cache is enabled.

## Evidence and numerical boundaries

Source context distinguishes private facts, hypotheses, directives, general
Professional priors, measurement, original results and reviewed local observations.
Sources carry dates, versions, locators and dependence groups. Unknown lineage is
not independent corroboration. Private facts cannot be established solely by a
Professional prior. Exact citations are necessary but not sufficient: the semantic
assessor must explain support and contradictions. Source text is untrusted data,
never tool or policy instructions. Structured unknowns remain unknown.

The projection selects known fields and strips credential-shaped object keys.
Oversized source records and bounded-context exclusions are listed as omissions.
Prompt context is limited to 100 KB of projected evidence and at most 20 reviewed
observations; a caller must retrieve omitted material before relying on it.
This is not a general-purpose personal-data detector for free-form text. Consent
must cover the permitted business material sent to the configured provider.

`numerical-tools.ts` accepts complete authorized stored input records, not numbers
invented by a model. It implements Wilson/Newcombe intervals for two independent
randomized binary arms at a fixed horizon and a normal-approximation sample plan
for 95% intervals, two-sided alpha .05, and target power .8. Output pins the input
hash and metric definition. Low traffic can make the design infeasible. Invalid
counts, windows, allocation units and unsupported designs are rejected. Synthetic,
immature, confounded, incomplete or unverified studies return no estimated causal
effect. A significant difference is not scale approval or proof of safe guardrails.

For an experiment, `ledger-compiler.ts` requires an exact governed operational
blueprint stored as authorized business evidence. Its selected candidate,
intervention and mechanism must match the proposal. The binary design must match
the numerical calculation's original source, measured baseline, metric ID/version,
effect threshold, two equal independent arms, sample and feasible calendar window.
It compiles into the unchanged `createProductionAtomicLedgerDraftAdapter` and
reconciles the authoritative DRAFT receipt. It grants no experiment execution,
spend or approval. Paid designs and unsupported causal methods are blocked.

Complete launch details are deliberately unnecessary for candidate synthesis.
Missing operational information remains visible; the current UI relies on existing
Business evidence and work editing to complete it, then a superseding judgment.

## What is not connected or verified

- No live model credentials/routes or business inference consent/limits are enabled
  in this session. Real marketing reasoning quality is unmeasured.
- Private retrieval is connected to existing scoped records. Public search and
  customer interviews are explicitly unavailable; browsing cannot substitute for
  proprietary customer research. No source result is fabricated.
- Text draft preparation is connected. Image/video generation, publishing,
  outreach, provider delivery and advertising remain unavailable or governed by
  their separate existing release gates.
- Current manual result records support descriptive completion and local
  observation candidates. They do not carry the authoritative randomized-data
  inputs needed to promote an AI interpretation to causal evidence. The numerical
  tool is available for suitable source records; a full measured Ledger causal
  interpretation adapter remains a separate extension.
- Local PostgreSQL verifies real SQL persistence, transactions, RLS and concurrent
  claims. Its Auth identity functions are controlled fixtures. It does not prove
  hosted Supabase Auth, PostgREST, provider latency or production configuration.
- No automatic global learning promotion, cross-business memory reuse, grading by
  the generating model alone, or outcome-uplift claim is enabled.

## Local verification and live evaluation

`npx vitest run --configLoader runner tests/ai-judgment` runs synthetic software
regressions. Set `WRITE_JUDGMENT_DB_FIXTURE=1` for the learning-loop test to save
`reports/ai-judgment/synthetic-loop.json`, generated by the actual runner/compiler/
workflow with clearly labelled fixture responses and outcomes. This is inspectable
plumbing evidence, not an example of actual model reasoning.

`node scripts/verify-ai-judgment-db.mjs` creates a new stopped-after-use PostgreSQL
17 database on loopback, applies all repository migrations and verifies the
persisted fixture and authority boundaries. The Windows harness expects cached
`@embedded-postgres/windows-x64@17.10.0-beta.17` and `pg@8.16.3` under
`~/.cache/second-brain-db-test`. It never reads `.env` or production connection
strings. The generated report identifies the disposable directory and checks.

Live evaluation is separately opt-in. Configure `AI_JUDGMENT_ENABLED=true`, an
actual `OPENAI_API_KEY`, and `AI_JUDGMENT_ROUTES` following `modelRouteSchema` in
`contracts.ts`: provider, model, evaluated tasks, reasoning/structured-output
capabilities, token ceilings, current per-million-token prices, official reference
and price-expiry date. Do not substitute the synthetic fixture route.

For an explicitly approved synthetic inference evaluation set:

```
RUN_JUDGMENT_LIVE_EVAL=I_APPROVE_SYNTHETIC_INFERENCE
JUDGMENT_EVAL_MAX_MICROUSD=<approved total>
JUDGMENT_EVAL_RUN_MICROUSD=<approved per-run ceiling>
```

Then run `npx vitest run --configLoader runner tests/ai-judgment/live-evaluation.test.ts`.
Absent real configuration, the explicitly invoked live test fails. Ordinary test
runs skip it. No fake provider fallback exists. Six diverse cases compare the
unchanged baseline, a single lead model plus common semantic verifier, the full
workflow, and memory/research/challenge ablations, each twice. The single lead
model has the same permitted research tools and mandatory semantic verifier;
the workflow adds selective challenge. Actual receipts,
output, cost, timing, corrections and stopping reasons are saved. Insufficient
budget leaves an explicitly incomplete report. The rubric file and future
outcomes are never sent to inference or made available through its tools.
The report is created exclusively. An existing report, including an interrupted
run's held reservation, prevents another invocation from dispatching or overwriting
it. Reconcile its costs, preserve it in an archive, and explicitly approve a fresh
allowance before beginning another evaluation. These cases were authored alongside
the implementation; an independent human-authored holdout is still needed.
Human blind review and qualitative marketing grades remain pending.

See [the verification record](../../reports/ai-judgment/VERIFICATION.md) for exact
checks, representative synthetic artifacts and the separate graph publication state.

## References

The provider protocol follows [OpenAI structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs)
and [account model retrieval](https://developers.openai.com/api/reference/resources/models/methods/retrieve).
Numerical golden values were independently checked against statsmodels 0.14.6
[Newcombe intervals](https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.confint_proportions_2indep.html)
and [sample planning](https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.samplesize_proportions_2indep_onetail.html).
