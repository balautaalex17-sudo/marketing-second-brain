# Read-only production evidence-hardening cycle

**Date:** 2026-09-03

**Integration branch:** `integrate/read-only-production-v3-20260903`

**Verified remote main baseline:** `952495b918d425c3363db937e42a7e02fb8ef0af`

**Final independently reviewed implementation commit:** `dece10ac2385328de702357c35157ff4c83fcca8`

**Production deployment:** NO

**Consequential authority:** DISABLED

## Outcome

This cycle closes reproduced provider-identity, credential-freshness, browser-extraction, Planner
review, and pre-write context-race gaps. It also makes Professional retrieval routing and every
deterministic miss more auditable. It does not meet the retrieval targets and does not add the live
database, provider, customer, human, or production-operation evidence required for a pilot.

No frozen Professional evidence or rubric was changed. No provider account was contacted. No
campaign, spend, publication, production deployment, outcome, approval, or lesson promotion was
created.

## Evidence by track

| Track | Executed evidence | Result | Boundary |
| --- | --- | --- | --- |
| Professional retrieval cycle v4 / runtime control v5 | 98 scenarios, immutable and corrected rubrics, 40 inherited query probes, 1,131 machine-readable miss records | Professional critical 51.99%; guardrailed critical 35.57%; qualification 34.76%; relationship 36.67%; contradiction 66.67%; 22/40 probes | Unresolved overlays fail closed; targets fail; model answer/grader arms `NOT_EXECUTED` |
| Product extraction realistic v2 | Chromium 151 rendered all 120 controlled pages with networking disabled | Precision, recall, injection recall, contradiction recall, hypothesis/unknown/locator/change/supersession accuracy 1.0; contradiction false-positive, unsupported-inference, and authority-leakage rates 0; three expected malformed-shell errors and zero unexpected page errors | Template-derived pages and labels are coupled; no customer/open-web/generalization proof |
| Read-only providers v3 | 88 focused simulator tests across GA4, Stripe, Meta, credentials, and callback boundaries | Exact vault/tenant/business/connection/account binding, scoped record UUIDs, monotonic refresh, stale/cyclic cursor rejection, typed failure preservation, and quality-signal handoff pass | No live credential, account, request, quota, reconciliation, or revocation run |
| Experiment Ledger | Existing source migration and 142-assertion pgTAP plan | No new database code in this cycle | Current migration, pgTAP, RLS, generated types, advisors, and multi-session concurrency `NOT_EXECUTED_ENVIRONMENT_BLOCKED` |
| Growth Diagnostician | Existing 120 authored synthetic cases | No evidence change in this cycle | External validity, human labels, and real outcomes remain open |
| Experiment Planner v2 | Existing 130 synthetic cases plus new semantic tamper and ranking checks | Review hypothesis/evidence/guardrails/invalidation/stopping/economic claims must match the selected candidate and authoritative evidence | Authored heuristic policy, not learned prediction; no execution authority |
| Read-only closed loop | 36 focused Planner/loop tests | Missing/future Professional freshness, caller-widened freshness, review tampering, authoritative drift, and a mismatched atomic-precondition receipt fail closed | Production atomic persistence adapter not implemented; only an immutable Ledger `DRAFT` is permitted |
| Observability | Existing bounded local JSONL backend and deterministic projections | No evidence change in this cycle | Production transport, dashboards, alert delivery, SLO owner, and on-call process remain external |
| Human benchmark | Existing deterministic infrastructure | `PENDING_HUMAN_LABELS` | No fabricated human result or superiority claim |

## Important regressions and limitations

- Aggregate retrieval recall improves, but query-probe matches decrease from 25/40 to 22/40 under
  the actual query-only route audit. This remains an engineering failure, not a cosmetic metric win.
- The Product browser run proves that JavaScript-created DOM is exercised by the controlled harness.
  It does not prove open-web or customer-page extraction because generator and labels remain coupled.
- Provider implementations are sandbox-shaped but still simulator-only. Their production vault,
  real OAuth lifecycle, quota behavior, schema drift, and reconciliation are unproved.
- Historical nonproduction database evidence is valid only for its exact older commit/migration
  boundary. It does not verify the current Ledger hardening migration.

## Security/advisor disposition

The detailed current accounting is in
`reports/security/PRODUCTION_READINESS_2026-09-03.md`. Source inspection found no reproduced
HIGH/CRITICAL defect in the integrated cycle before independent final review. That is not a live
database, penetration, dependency, or production-security sign-off.

## Verification state before final release review

| Check | Result |
| --- | --- |
| Retrieval branch full check | PASS: 76 Vitest files, 801 tests, explicit Node suites, typecheck, lint, docs, validators, build |
| Product controlled browser | PASS: 120/120 pages; three expected malformed-shell errors; zero unexpected errors, external requests, or authority violations |
| Provider focused suite | PASS: 6 files, 88 tests |
| Planner/closed-loop focused suite | PASS: 36 tests |
| Combined post-review check | PASS: 76 Vitest files, 817 tests, explicit Node suites, docs, formatting, lint, strict TypeScript, validators, 16-page build |
| Current PostgreSQL reset/migrations/pgTAP/RLS/concurrency/advisors | NOT EXECUTED |
| Authorized model benchmark | NOT EXECUTED |
| Live provider sandboxes | NOT EXECUTED |
| Customer Product extraction and independent human labels | NOT EXECUTED |

## External gates

1. Provide an approved PostgreSQL/Supabase test runtime and pass reset, migrations, pgTAP, runtime
   RLS/erasure, generated-type comparison, advisors, and the real multi-session Ledger harness.
2. Approve GA4, Stripe, and Meta sandbox connections, the durable secret store, data owner, and
   business-specific Measurement definitions; retain secret-free verification receipts.
3. Freeze an independently authored Product corpus and run one consented customer-page extraction
   with human review.
4. Approve a model/grader configuration and materially improve Professional retrieval before the
   customer pilot.
5. Approve production telemetry transport, access/retention/deletion policy, alerts, SLO owner,
   incident response, and remote release protection.

## Independent architecture review #1

Terra reviewed `origin/main..644d244` and reproduced no HIGH or CRITICAL defect. It found four
MEDIUM source gaps: vault ownership was absent from the resolver contract, provider record UUIDs
could collide across businesses, Professional overlays bypassed referenced-evidence eligibility, and
the final closed-loop recheck was not an atomic persistence precondition. All four were fixed and
covered by focused regressions. The closed loop now fails closed unless an injected adapter returns
the exact atomic-precondition hash; a production adapter remains unimplemented and unclaimed.

## Final adversarial regression review

Luna reviewed tested commit `6519203` and reproduced no HIGH or CRITICAL defect. It found two
MEDIUM gaps: overlay references could be unresolved or miss stronger canonical conditions, and the
exported legacy v0 loop retained a default writer. Overlays now reject every unresolved reference,
apply route and purpose-rights eligibility, and require linked qualifications/conflicts when the
canonical node explicitly demands them. Legacy v0 persistence is retired; it cannot invoke a
default or injected writer. Meta record UUIDs also receive the same tenant/business scope as GA4
and Stripe. The stricter overlay gate lowers reported recall rather than weakening eligibility.

## Final Terra readiness review

Terra reviewed `origin/main..dece10a`, reproduced no HIGH or CRITICAL source escape, and returned
`NEEDS_MORE_ENGINEERING`. It classified the absent production atomic Ledger adapter, badly
under-target Professional retrieval, and unexecuted current database proof as the decisive readiness
blockers. Its two MEDIUM reporting findings were corrected afterward: controlled Chromium evidence
now separates three expected malformed-shell page errors from zero unexpected errors, and release
state distinguishes retrieval cycle v4 from runtime control v5. No authority or readiness claim was
expanded after review.

## Readiness

```yaml
engineering_completion_percent: 78
read_only_production_readiness_percent: 18
whole_original_autonomous_vision_percent: 8
verdict: NEEDS_MORE_ENGINEERING
ready_for_real_business_read_only_pilot: NO
ready_for_controlled_execution: NO
ready_for_autonomous_execution: NO
```
