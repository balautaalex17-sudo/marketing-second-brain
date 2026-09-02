# Read-only production engineering cycle

**Date:** 2026-09-02

**Integration branch:** `integrate/read-only-production-v2-20260902`

**Remote main baseline:** `96cf51eb84b2e6df8268581c81895d236e5c300a`

**Final reviewed code commit:** `e7ccb836672b6e393e73d228283a7fe0e020bee0`

**Production deployment:** NO

**Consequential authority:** DISABLED

## Outcome

This cycle materially strengthens the source candidate, but it does not make the product
production-ready. The complete Decision Context to Diagnosis to Planner to Ledger `DRAFT` path is
now identity-checked, Product extraction and decision evaluation have larger controlled suites,
provider boundaries are closer to their real read-only APIs, and direct Ledger writes are denied by
source policy. Professional retrieval remains far below target, and live database, provider, human,
customer, production-observability, and real-outcome gates remain unexecuted.

Final independent hard judgment:

```yaml
engineering_completion_percent: 86
read_only_production_readiness_percent: 46
whole_original_autonomous_vision_percent: 38
verdict: NEEDS_MORE_ENGINEERING
ready_for_real_business_read_only_pilot: NO
ready_for_controlled_execution: NO
ready_for_autonomous_marketing: NO
```

No unresolved HIGH or CRITICAL source defect was reproduced after the review fixes. This is not a
production-security sign-off. Professional retrieval remains an internal engineering blocker, while
the database, provider, human, customer, and operational items below remain external evidence gates.

## Evidence by track

| Track | Executed evidence | Result | Boundary |
| --- | --- | --- | --- |
| Professional retrieval v4 | 98 frozen/corrected-rubric scenarios and 40 inherited query probes | Professional critical recall 49.50%; guardrailed critical 31.09%; qualification 40.04%; relationship 56.67%; contradiction 66.67%; 25/40 probes | Targets unmet; model comparisons `NOT_EXECUTED` |
| Product extraction realistic v2 | 120 template-derived controlled documents, 10 business types, 15 structures, 30 adversarial cases, 367 facts, 50 dynamic checks | All reported positive accuracy/recall metrics 1.0; unsupported inference and authority leakage 0 | Pages and labels share fixture templates; no independent held-out, customer, open-web, or browser-runtime proof |
| Provider adapters | Focused synthetic transport, credential, callback, pagination, and security tests | GA4, Stripe, and Meta sandbox source paths pass | No authorized credentials, OAuth callback, network call, live account, or reconciliation run |
| Ledger hardening | Static migration/policy contracts and focused service tests | Six Ledger tables gain deny-all direct-write RLS policies; pgTAP source plan expands to 142 | Current migration not applied; pgTAP, RLS runtime, and two-session concurrency `NOT_EXECUTED` |
| Growth Diagnostician v2 | 120 unseen/noisy synthetic cases across eight dimensions | Synthetic benchmark passes | No model, human labels, live provider, customer, or outcome proof |
| Experiment Planner v2 | 130 synthetic cases plus selected-identity regression | Advisory selection and exact Ledger draft projection pass | No human ranking, execution, spend, publishing, or campaign authority |
| Closed-loop v1 | Exact identity-chain and ten tamper classes | Context, Diagnosis, Planner, Ledger draft, audit trace, and observability event remain aligned; tampering blocks before write | DRAFT only; no approval, execution, result submission, or lesson promotion port |
| Observability v2 | Bounded persistent local JSONL transport and fixed dashboard/SLO projections | Focused retention, capacity, role, deletion, and projection tests pass | Not an approved production telemetry backend, dashboard, alert, or SLO |
| Security review | Static exposed-table, RLS-source, service-role, secret, and migration review | No HIGH or CRITICAL cycle-diff defect identified statically | Not a database, advisor, external penetration, or production security sign-off |

## Cross-layer defect repaired during integration

Planner v2 could select a different candidate from Planner v1 while reusing Planner v1's original
Ledger draft. The output therefore could name one selected candidate and persist another candidate's
draft. Integration now rebuilds the v1 plan for the v2-selected candidate and rejects any mismatch
among the selected candidate, review, v1 plan, and canonical Ledger draft.

## Verification

- Focused Product extraction v2: PASS.
- Focused Ledger service and policy contracts: 24/24 PASS.
- Focused provider suites: 78/78 PASS.
- Focused observability suites: 35/35 PASS.
- Focused closed-loop and decision-system suites: 9/9 PASS.
- Professional retrieval benchmark: PASS as a reproducibility gate; quality targets FAIL.
- Full repository gate: PASS; 76/76 Vitest files, 801/801 tests, all explicit Node suites,
  documentation, formatting, lint, strict TypeScript, validators, and the production build with 16
  generated pages pass.
- Current migration apply, generated types, pgTAP 142, RLS runtime, advisors, and concurrency:
  `NOT_EXECUTED_ENVIRONMENT_BLOCKED` because no usable Docker Desktop Linux engine, `psql`, or
  approved remote database was available.

## Production gates

- Real-business read-only pilot: **NO**.
- Controlled execution: **NO**.
- Autonomous marketing: **NO**.
- Human-assisted mode: `PENDING_HUMAN_LABELS`.
- Model answer/citation/calibration comparison: `NOT_EXECUTED`.
- Live GA4: `NOT_EXECUTED`.
- Live Stripe: `NOT_EXECUTED`.
- Live Meta: `NOT_EXECUTED`.
- Customer Product Brain extraction: `NOT_EXECUTED`.
- Production telemetry and on-call operation: `NOT_EXECUTED`.

## Required next gates

1. Improve Professional retrieval on frozen and newly blinded independent labels, then run authorized
   answer, citation, calibration, and ablation evaluation.
2. Apply the exact migration in an approved PostgreSQL environment; run pgTAP, RLS/runtime,
   concurrency, generated-type, and advisor gates.
3. Approve one nonproduction business, owners, event and financial definitions, privacy/rights
   constraints, and read-only provider connections.
4. Run human-assisted blinded evaluation and one consented read-only customer pilot with production
   telemetry, rollback, erasure, and incident ownership.
5. Design any consequential-action capability as a separate security and governance milestone. It is
   intentionally absent from this candidate.

## Independent architecture review corrections

The first Terra review reproduced one HIGH evidence-integrity defect: Product v2 pages and labels
were both emitted by the same fixture generator, contradicting the phrase "independently labeled."
All claims now classify them as template-derived controlled synthetic ground truth. The 1.0 scores
remain regression evidence only; independently authored held-out validation remains open.

The review also found one MEDIUM audit-lineage defect: Planner v2 stored a v0 plan hash in a field
named `v1_plan_hash`. The field is now truthfully named `v0_plan_hash` and a regression test ties it
to the nested v1 candidate evaluation.
