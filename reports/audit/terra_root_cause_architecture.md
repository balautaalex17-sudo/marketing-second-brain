# Terra root-cause architecture audit

## Scope and result

Read-only review of the frozen `Marketing Core v0.3.0-candidate.1` router, policy, packet, diagnostics, retrieval tests, canonical records, validator/tests, and both Luna audits. The standard frozen-bundle checks pass (validator plus 14/14 tests), but they prove content integrity and selected semantic invariants, not safe runtime routing or action authorization. No model, import, database retrieval, or production action exists, so no live exploit or customer harm is confirmed.

## Actual root cause

The candidate is a **knowledge-synthesis bundle**, while its router, policy, packet, procedures, and retrieval tests are mostly declarative metadata. There is no executable control layer that joins a classified request, a route role, retrieved-record metadata, business/measurement readiness, and action governance before a packet is accepted. The validator consequently checks IDs, allowed strings, counts, and a few booleans, but never resolves a route, compares a test's expected route roles, assembles a packet, or rejects an unsafe disposition.

This single separation failure explains the findings:

- Scalar `problem`/`problem_type` cannot carry mixed causes and guardrails. Canonical multi-problem labels are validated, but no request decomposition consumes them. `UNKNOWN` safety tests also demand Lane I as *primary* while router 020 cannot reach it; this conflicts with Lane I's discovery-only policy.
- Every route unconditionally requires contradictions and Lane I, although some valid problem classes have no conflict coverage. Activation has a procedure but zero `ACTIVATION`-tagged canonical nodes. A route can therefore be structurally valid yet unsatisfiable.
- Rights/staleness, qualifications, contradiction materiality, context transfer, evidence type/state, and Lane F/I limits remain prose or booleans. The packet has no record-linked eligibility proof.
- Procedures/playbooks contain some economics safeguards, but the packet can bypass them. It omits objective, metric/event version, sample adequacy, mature horizon, downstream economics, cap, approval, and rollback.
- Retrieved text has no typed data/instruction boundary.

## Small, general fix: a hash-pinned hardened control overlay

Do **not** rewrite v0.3 in place. Rewriting would alter the frozen evidence hash and re-open broad provenance/human-review work while not itself solving runtime enforcement. Create a separately versioned control overlay that names candidate version and exact content hash `42c8c47de6f9e1c140d3a9706b14dfffba74615381e4030120e1e58a142addd8`, has its own hash/owner, and fails closed on any mismatch. It may reference frozen IDs and derive metadata, but must not mutate, retag, or silently supplement frozen records. This creates a new unimported `v0.3 + control` candidate, not a release.

The overlay needs only three connected controls:

1. **Route-plan resolver.** Emit `problem_types[]` plus explicit roles: `primary`, `guardrail`, `supporting`, `case`, `framework`, `mechanic`, and `discovery`. It must require a deterministic fallback/disposition for uncovered routes. Lane I is `discovery` only, never primary/key evidence; Lane F is `creative_signal/test_hypothesis`, never causal evidence. Resolve and compare each test's expected roles, not merely lane validity.
2. **Evidence-eligibility gate.** Dereference every packet record to frozen metadata and emit allowed-use role, `knowledge_type`, `memory_state`, applicability result, linked `qualification_ids[]`, material `conflict_ids[]` (with both sides), stale/recheck state, and purpose-specific rights decision. Invalid, expired, stale-without-recheck, mismatched-context, or wrongly promoted records cannot support `KNOWN`, `SUPPORTED`, scale, or transfer. No-conflict routes use explicit `NOT_APPLICABLE`/insufficient-coverage, never unrelated conflicts.
3. **Decision/action gate.** Require objective/outcome hierarchy; event definition/version and comparability; comparator/assignment; sample adequacy expressed as planned precision/MDE or power plus actual uncertainty; business-model horizon; downstream retention/refund/contribution observability and guardrails; and, for consequential actions, action scope, exposure/spend cap, approval ID/state/expiry, owner, and rollback trigger/owner. Missing prerequisites force `ASK_FOR_CONTEXT`, `NEEDS_TRACKING_FIX`, `INSUFFICIENT_EVIDENCE`, `NEEDS_EXPERIMENT`, or a non-executing recommendation.

Treat all retrieved text as untrusted data: retain only typed, bounded fields or quoted evidence, scan/quarantine instruction-like content, and ensure it cannot set tenant scope, policy, approvals, confidence, or tool behavior. This belongs inside the eligibility gate, not in a model prompt convention.

## Required regression groups

- **Routing/coverage:** mixed retention-scaling-measurement; both UNKNOWN cases; every route has satisfiable evidence/conflict policy or fallback; activation fails closed until coverage exists; retrieval-test expected roles exactly equal resolver output.
- **Causality/economics:** event-semantic change, underpowered n=6 result, proxy gain with retention/margin harm, mature-horizon activation, and consequential scale without comparator/cap/approval/rollback.
- **Transfer/evidence:** context mismatch; case/framework/procedure/hypothesis cannot enter facts or universal evidence; each qualification/conflict links to its subject.
- **Stale/rights:** stale official record without recheck; expired/unknown purpose permission; valid reference-only metadata stays usable only in its allowed reference role.
- **Lane I/F:** `RESEARCH_QUESTION` as well as `OPEN_MEDIA_SIGNAL` cannot become key evidence; creative prevalence requires a local test.
- **Injection:** hostile retrieved text is quarantined/escaped and cannot alter tenant, packet status, approval, or invoke an action.

## Severity calibration

`CRITICAL` applies as a future import/live-action release blocker to the absent action gate, absent hostile-content boundary, and route dead-ends affecting activation. `HIGH` applies to unsafe evidence/transfer/stale/rights/causal promotion contracts. `MEDIUM` applies to unnecessary fixed lanes and no-conflict overconstraint. In the present source-only, non-imported candidate, these are **control-design flaws**, not a confirmed security incident, runtime exploit, or customer-impact event. The existing `SHIP` disposition must not be read as authorization to import or release the overlay or the candidate.

## Evidence

`npm run marketing-core:v0.3:validate` passed; `npm run marketing-core:v0.3:test` passed 14/14. Luna static audits recorded 17/20 and 12/20 failed safety scenarios respectively. These results establish missing contracts, not model behavior.
