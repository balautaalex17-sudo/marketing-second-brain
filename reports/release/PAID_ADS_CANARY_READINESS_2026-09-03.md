# Paid Ads Canary readiness cycle

**Date:** 2026-09-03

**Continuation:** 2026-09-05; remote main reverified unchanged.

**Branch:** `feat/paid-ads-canary-readiness`

**Verified remote `main`:** `630b1f0ffba7c5ffdc27f33f27138e6e0a131740`

**Starting read-only candidate:** `630b1f0ffba7c5ffdc27f33f27138e6e0a131740`

**Production deployment:** NO

**Provider account contacted:** NO

**Live provider credentials or provider network use:** NO; Git remote verification executed.

**Campaign, approval, publication, or spend:** NONE

**Consequential runtime:** DISABLED BY DEFAULT

**Source integration, 2026-09-05:** User authorized committing and pushing this candidate to
`main`. Earlier statements about uncommitted local work describe the verification snapshot.
Git history and the remote ref establish publication; this authorization does not permit
deployment, provider access, ad publication, or spend.

## Outcome

### Latest verification continuation, 2026-09-05

This subsection supersedes the older test counts and lint status below. Remote main remains
`630b1f0ffba7c5ffdc27f33f27138e6e0a131740`. The current-schema `npm run db:test`
passes 14 files and 796 assertions on local PostgreSQL. Original historical Product pgTAP
files are unchanged; current-schema compatibility copies live in `tests/database-current`.
CI retains the historical migration boundaries and now invokes the complete current suite.

The preceding clean reset applied all 24 migrations. Generated types matched the current
schema. Database lint had zero errors after removing an already-retired tokenless worker RPC;
historical warnings remain. Local advisors reported zero security ERROR/WARN findings,
two informational private-table policy findings, and retained performance warnings.
These are local results, not hosted or production sign-off.

The new local-only `tests/experiment-ledger/current-concurrency.mjs` harness is incomplete.
Its schema-only disposable database restore was denied permission to set `log_min_messages`.
It cleaned up its random database without elevating privileges. No concurrent race ran;
all seven requested races remain unverified. Provision an explicitly approved test runtime
whose schema restoration permissions support this harness, then finish the race matrix.

Terra architecture review returned `ARCHITECTURE_ACCEPTABLE_FOR_SANDBOX`, with no confirmed
HIGH/CRITICAL finding in the inspected source. Its independent focused checks passed
13 files / 145 tests and TypeScript. This permits fake-provider rehearsal only.

The deterministic Professional report was regenerated because the database command changed
its pinned `package.json` input. Run ID is `7af3dbe90da4e256`; frozen corpus and labels remain
unchanged. Corrected operational recalls meet the requested numerical minima, but the
immutable-rubric qualification comparison is only 52.24% and independent human judgment
remains absent. This is not a blanket Professional evidence release approval.

The uninterrupted full `npm run check` now passes: documentation, formatting, lint,
TypeScript, candidate validators, all explicit Node suites, Professional and Product
benchmarks, Measurement launch pack, 87 Vitest files / 945 tests, and the production build
with 16 generated pages. `git diff --check` and a subsequent documentation check pass.
Actual GitHub CI has not run for this working tree; the GitHub CLI is unavailable.

Terra's final verdict is `NEEDS_MORE_ENGINEERING`. Its conservative estimates are 68%
engineering completion, 15% read-only production readiness, 2% controlled paid-canary
readiness, and 5% of the original autonomous vision. These are judgment estimates, not
test coverage. No independently reproducible HIGH/CRITICAL source escape was confirmed
in the bounded Terra reviews; this does not constitute a completed security audit.
The resumed Luna consequential-authority review has not returned a final result.

No real provider access, budget, approval, or production authority has been enabled.
Paid-result recording remains deliberately blocked until an authoritative canonical
Measurement-derived result adapter exists. No final commit, push, or deployment was made.

This cycle implements and locally tests the core policy, persistence, approval, provider-action,
spend-governor, monitoring, and exact-stop machinery for a single bounded Meta canary. It closes
reproduced fail-open conditions around unknown provider outcomes, lifetime spend accounting,
validate-only authority, provider scope drift, stale Measurement lineage, missed heartbeats, and
duplicate stop requests.

The candidate is still `NO_GO` for real money. It has no approved Meta account or credential, no
production secret resolver, no authoritative numeric Measurement health builder, no five-minute
production worker/dispatcher, and no verified durable alert transport or incident process. Local
synthetic and database evidence cannot substitute for those controls.

## Implemented boundary

| Area | Current source behavior | Evidence boundary |
| --- | --- | --- |
| Package | One Meta account, one campaign/ad set, two or three reviewed creatives, maximum 72 hours, fixed lifetime budget, no scaling | Deterministic local contracts only |
| Evidence | Exact Product, Professional, Decision Context, Diagnosis, Planner, Ledger, Measurement, quality, and attribution bindings | Professional scores remain below target; Product labels remain template-coupled |
| Approval | Exact package-hash approval phrase, expiry, revocation, and any material-change invalidation | No real human approval was created |
| Spend | Account allowlist, one active canary per business/account, fixed ceilings, historical experiment accounting, atomic reservation | Local PostgreSQL only; live concurrency/advisors unverified |
| Meta action | Narrow action port, exact credential/account scope, validate-only preflight, paused creation, activation last, exact receipts | No live API or credential used |
| Unknown outcomes | Definitely-not-applied failures may fail safely; unknown mutation outcomes require reconciliation | Simulator and deterministic failure tests only |
| Measurement | Canonical launch snapshot plus fresh canonical descendants, definition equality, safe grain, input/quality/financial lineage | No production health builder or live business thresholds |
| Stop | Spend, tracking, identity, payload, schedule, guardrail, approval, kill-switch, provider-failure, and heartbeat conditions stop the exact campaign | No production scheduler or on-call drill |
| Persistence | Governed RPCs, RLS, immutable events, leases, idempotency, outbox, erasure blocks, exact stop confirmation | Clean local reset and focused pgTAP pass; production transport absent |
| Runtime | Server-only ID payloads; health must be loaded behind the boundary; environment flag defaults false | No production composition exists, so it must remain disabled |

## Reproduced findings closed in this cycle

| Severity | Reproduced defect | Disposition |
| --- | --- | --- |
| CRITICAL | An unknown provider write outcome could be retried as though it were definitely not applied | Unknown mutation outcomes enter reconciliation and cannot be replayed as a fresh write |
| HIGH | Prior spend for the same Ledger experiment could be omitted from the lifetime ceiling | Atomic reservation includes historical stopped-canary spend and other active reservations |
| HIGH | A validate-only Meta call could cross a consequential authority boundary | Validation has a dedicated operation, request hash, lease, and validation-only receipt |
| HIGH | Provider getter or account drift could reach a wrong account or leak credential material | Strict credential resolver results, exact business/account revalidation, and secret-free schemas fail closed |
| HIGH | A stale heartbeat or caller-authored monitor scope could appear healthy | Heartbeat evaluation is durable; runtime events carry IDs only; DB validates Measurement lineage and scope |
| HIGH | Repeating a stop request ID could duplicate audit/outbox work | Exact retries are idempotent; conflicting reuse of the same ID is rejected |
| HIGH | UTC calendar slicing could miss account-local spend | Insights dates use the pinned account timezone and returned dates must fall in the requested window |
| HIGH | An unchanged creative ID could hide changed live content or destination | Every exact-tree monitor rereads approved creative projections and verifies their hashes |
| HIGH | Funding sentinels or arbitrary detail objects could imply billing readiness | Billing requires an explicit nonzero funding identifier; this is still not live payment proof |
| HIGH | A paginated first response could be accepted as total spend | Responses advertising another page are rejected and monitoring requests a stop |
| HIGH | Measurement loading could throw before a stop was requested | Runtime invokes the exact-run stop with a stable monitor request ID |

## Verification

| Check | Result |
| --- | --- |
| Historical full `npm run check`, 2026-09-03 | Previously reported PASS: 87 Vitest files, 939 tests, and 16-page build; not evidence for subsequent edits |
| Focused Paid Ads Canary Vitest, 2026-09-05 | PASS: 10 files, 115 tests; strict TypeScript also passes |
| Application Vitest, 2026-09-05 | PASS: 87 files, 945 tests |
| Production build, 2026-09-05 | PASS: 16 generated pages |
| Product extraction and Measurement launch-pack Node suites, 2026-09-05 | PASS: 11 + 4 + 7 tests |
| Professional benchmark Node suite, 2026-09-05 | PASS: 18 tests after deterministic regeneration; frozen labels unchanged; model execution disabled |
| Final Terra review, 2026-09-05 | NO_GO; five remediations confirmed, 41 focused tests pass, no independently reproducible remaining HIGH/CRITICAL source escape in reviewed files |
| Clean local database reset | PASS |
| Paid Ads Canary pgTAP 011 | PASS: 100 assertions |
| Paid Ads Canary lifecycle pgTAP 012 | PASS: 45 assertions |
| Focused paid-canary database total | PASS: 145 tests |
| Compatible final-boundary pgTAP 007-012 | PASS: 7 files, 352 tests |
| Local generated types | PASS: regenerated from the reset schema and match after line-ending and terminal-whitespace normalization |
| Local database lint | Latest local run: zero errors after removing the retired tokenless worker RPC; historical warnings retained |
| Live PostgreSQL/Supabase, advisors, and concurrency | NOT EXECUTED |
| Live Meta read-only rehearsal | NOT EXECUTED |
| Live Meta mutation/canary | NOT EXECUTED |

Earlier 2026-09-05 full-command attempts stopped first on Product test hash drift during shared
workspace edits, then on the Professional report's stale `package.json` input hash. Product
validation subsequently passed with restored frozen test bytes. The deterministic Professional
runner regenerated its derived artifacts against the changed package script, and all 18 benchmark
tests passed. Application tests, build, and remaining Node suites were then verified separately;
those partial runs were not an uninterrupted `npm run check` pass. The latest continuation
above records the subsequent uninterrupted pass and the rerun 796-assertion database suite.

## Remaining blockers

The final review distinguishes source containment while disabled from production readiness.
It also notes that CI pgTAP success does not prove database lint/advisor gates: the current CI
does not execute those checks and local lint retains findings. No clean database-security or
operational sign-off is implied.

1. Install an approved production secret resolver/vault integration with exact revision and account
   binding. No raw credential may enter client code, event payloads, logs, packages, or approvals.
2. Implement an authoritative Measurement health builder that derives booleans and numeric
   guardrails from first-party rows. The present interface intentionally cannot treat a scheduler's
   assertion as evidence.
3. Wire a durable five-minute worker, ten-minute heartbeat enforcement, stop dispatcher, bounded
   retry policy, and reconciliation path around database operation claims.
4. Wire and exercise durable alert delivery with retry, dead-lettering, escalation, a named incident
   owner, and proof that a stop or unknown outcome reaches that owner.
5. Apply the current migration to an approved Supabase/PostgreSQL environment and pass current
   pgTAP, runtime RLS, generated types, advisors, and real concurrent-session tests.
6. Run an explicitly authorized, read-only Meta rehearsal against the exact account. Then run a
   zero-money/provider-supported paused-tree rehearsal before considering any spend.
7. Improve Professional retrieval using frozen, independent relevance judgments. Current metrics
   are 78.73% Professional critical recall; the guardrailed route has 65.30% critical, 71.14%
   corrected-rubric qualification, 70.00% relationship, and 91.67% contradiction recall. The
   immutable-rubric qualification comparison is 52.24%, and 25/40 query probes match. Requested
   targets remain unmet.
8. Replace template-coupled Product evidence with independently authored labels and a consented
   customer extraction. Obtain human labels, real-business metric definitions, guardrails, and
   operational ownership.
9. Configure remote release protection and retain evidence for the exact deployable commit. This
   working tree has not been committed, pushed, merged, tagged, or deployed.

The earlier frozen pgTAP suites target historical schema boundaries and are executed by the
boundary-aware CI workflow. A single newest-schema invocation of every historical test is invalid
and was not counted as release evidence.

## Operator decision

```yaml
preferred_first_platform: META
runtime_default_enabled: false
ready_for_real_business_paid_canary: NO
ready_for_controlled_execution: NO
ready_for_autonomous_execution: NO
live_provider_evidence: NOT_EXECUTED
real_money_spend: NONE
verdict: NO_GO_MISSING_PRODUCTION_COMPOSITION_AND_EXTERNAL_AUTHORIZATION
```

The complete gate and emergency procedure is in the
[Paid Ads Canary operator runbook](../../docs/paid-ads-canary/README.md).
