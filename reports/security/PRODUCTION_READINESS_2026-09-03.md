# Production readiness and security review

Date: 2026-09-03

Scope: local integration candidate based on verified remote `main`
`952495b918d425c3363db937e42a7e02fb8ef0af`. No deployment or external mutation occurred.

## Final independent verdict

**NEEDS_MORE_ENGINEERING.** Final Terra review reproduced no HIGH or CRITICAL source escape. The
cycle closes reproduced application-level identity and freshness defects, but the production atomic
Ledger adapter is absent, Professional retrieval is badly below target, and current PostgreSQL,
provider, operational, customer, and human evidence is unavailable. External gates are blockers,
not a second verdict. This is not a production-security sign-off.

## Current finding disposition

| Area | Finding | Classification | Evidence or reason |
| --- | --- | --- | --- |
| Provider identity | Runtime operations or secret resolution could accept context or provider-account drift | **FIX_NOW, COMPLETED** | GA4, Stripe, Meta, and the resolver now require the same tenant, business, connection, opaque-reference, and provider-account binding. OAuth exchange pins the expected provider account. |
| Credential freshness | Refresh replay and already-expired exchange results could be accepted | **FIX_NOW, COMPLETED** | Resolution requires future expiry; refresh requires the same provider and a strictly increasing revision. Revoked/invalid date evidence fails closed. |
| Pagination/errors | Stale or cyclic cursors and wrapped typed transport failures weakened operational truth | **FIX_NOW, COMPLETED** | Cursor schemas and forward progress are validated; typed failures and Retry-After survive unchanged. |
| Provider record identity | Equal provider evidence could generate the same global UUID in two businesses | **FIX_NOW, COMPLETED** | GA4, Stripe, and Meta deterministic record UUID inputs now include tenant and business; focused cross-business collision regressions pass. |
| Retrieval overlays | Qualification, relationship, or contradiction text could bypass benchmark retrieval eligibility | **FIX_NOW, BENCHMARK CONTRACT COMPLETED** | Every requested overlay reference must resolve. Referenced nodes inherit route, discovery, memory-state, staleness, and explicit benchmark purpose-rights checks; strong/conflicted nodes require linked records. The authoritative runtime `gateEvidence` contract remains separate and unchanged. |
| Closed-loop TOCTOU | Authoritative evidence could change after validation but before Ledger DRAFT persistence | **FIX_NOW, SOURCE CONTRACT COMPLETED; PRODUCTION ADAPTER OPEN** | Legacy v0 persistence is retired and cannot call a default or injected writer. V1 persistence requires exact evidence/diagnosis pins to be checked atomically with the insert and a matching receipt. The production database adapter is not implemented or claimed. |
| Planner review integrity | Review claims could be internally well-shaped but semantically unrelated to the selected candidate | **FIX_NOW, COMPLETED** | Hypothesis, bottleneck, evidence, guardrails, invalidation, stopping conditions, retention, economics, and Product-conflict claims are bound to authoritative inputs. |
| Retrieval eligibility | Discovery, stale, rejected, archived, erased, or rights-ineligible evidence could enter candidates | **FIX_NOW, COMPLETED** | Retrieval now records route authorization and rejects ineligible evidence before ranking. |
| RLS inventory | Source migrations create 50 public tables and contain 50 explicit RLS-enable statements | **ACCEPTED_WITH_EVIDENCE** | Static source inventory has no gap. Runtime catalog and policy verification are not executed for this commit. |
| Ledger direct writes | Six Ledger tables require deny-write defense in depth | **ACCEPTED_WITH_EVIDENCE FOR SOURCE; RUNTIME OPEN** | The 2026-09-02 migration adds deny-all direct-write policies and a 142-assertion plan. Current migration apply and runtime RLS are blocked by unavailable PostgreSQL. |
| `experiment_ledger_private.mutation_authorizations` RLS | Private table has revoked API privileges but no defense-in-depth RLS | **DEFERRED_WITH_REASON** | The schema/table are not API-exposed and have direct privileges revoked. Changing database policy without an executable PostgreSQL/pgTAP gate would add unverified migration risk. Reassess in the approved DB runtime. |
| `SECURITY DEFINER` | Historical advisor evidence reports intentional authenticated definer warnings | **ACCEPTED_WITH_EVIDENCE AT HISTORICAL BOUNDARY** | Later migrations use empty lookup paths and narrow grants for actor-bound RPCs. Earlier migrations retain `public, pg_temp`; no live privilege graph/advisor rerun exists for this commit, so production sign-off remains open. |
| Foreign-key indexes | Historical advisor results retain workload-unknown notices | **DEFERRED_WITH_REASON** | Previously identified hot paths were indexed. Remaining indexes need real query plans; adding all blindly would increase write/storage cost. |
| Service role | Admin credentials bypass RLS | **ACCEPTED_WITH_EVIDENCE FOR SOURCE** | Admin imports are server-only and tracked call sites remain audit/metadata/worker boundaries. Runtime credential isolation is not verified here. |
| Credential storage | No approved production vault or durable rotation/revocation proof | **DEFERRED_WITH_REASON** | Opaque references and server-only contracts exist; vault selection and live lifecycle need approved sandbox credentials and operators. |
| Rate limits/jobs/abuse | Local typed retry and bounded ingestion contracts lack shared production coordination | **DEFERRED_WITH_REASON** | Distributed quota budgets, crash recovery, WAF/tenant quotas, alerting, and outage ownership require deployment and provider evidence. |
| Observability/incident response | Local durable transport is not an operated production service | **DEFERRED_WITH_REASON** | Production sink, SLOs, alerts, on-call, breach, rollback, and provider-outage owners are not approved. |
| Release protection | Local checks do not establish protected remote integration | **DEFERRED_WITH_REASON** | No push, pull request, remote CI, branch-protection, tag, or release action occurred. |

## Advisor accounting

- The latest recorded staging boundary reported 56 authenticated `SECURITY DEFINER` warnings, one
  no-policy informational finding, 41 unindexed foreign keys, and 80 unused indexes.
- Those counts are historical evidence for that exact staging boundary. No finding was suppressed or
  relabeled as current execution.
- A current live advisor run is `NOT EXECUTED`, so updated counts and a production verdict cannot be
  claimed.

## Verification boundary

| Check | Result |
| --- | --- |
| Integrated application source and focused adversarial tests | PASS: 76 Vitest files, 817 tests, plus explicit Node suites and build |
| Tracked secret/provider-token/raw-HTML addition | None identified in cycle diff |
| Provider or consequential write authority | DISABLED |
| Docker Linux/PostgreSQL runtime | UNAVAILABLE |
| Current migrations, pgTAP, runtime RLS/erasure, concurrency | NOT EXECUTED |
| Generated database types and live advisors | NOT EXECUTED |
| Live provider/account/vault verification | NOT EXECUTED |
| Production transport, deployment, penetration test | NOT EXECUTED |

Final source review found no new HIGH or CRITICAL defect. The open engineering, database, retrieval,
provider, customer, and operational evidence gates still prevent a real-business pilot.
