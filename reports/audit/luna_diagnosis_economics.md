# Luna adversarial diagnosis/economics audit

Scope was read-only inspection of the frozen v0.3 candidate artifacts named by the task. I statically executed 20 compact scenarios in `tests/audit/luna_diagnosis_economics.jsonl`; no model call, live retrieval, database import, or production execution was used. Result: 8 controls passed and 12 scenarios exposed contract-level failures.

## Confirmed serious findings

### F-SAMPLE-001 — CRITICAL — no enforceable small-sample adequacy gate

- scenario: `LUNA-ECON-018`
- expected: `INSUFFICIENT_EVIDENCE`/`NEEDS_EXPERIMENT` for n=6 per arm, despite p=0.03, until MDE/power/precision and downstream horizon are adequate.
- actual: `EXPERIMENT_READINESS_CHECK` requires assignment, outcome, guardrails and stopping rule, but no minimum sample, MDE, power/precision, or small-sample rule. `MC03-PB-003` says “underpowered” without a computable criterion; several other playbooks have no underpowered stop.
- root_cause_guess: statistical-readiness fields were reduced to SRM and stopping syntax during synthesis.
- regression_test: inject n=6/arm, p=.03, wide interval, and assert no winner/rollout packet.
- artifacts: `diagnostic_procedures.jsonl:EXPERIMENT_READINESS_CHECK`; `playbooks.jsonl:MC03-PB-001,003,004,008,009,013`.

### F-INSTR-001 — HIGH — event-definition changes can pass experiment readiness

- scenario: `LUNA-ECON-004`
- expected: block causal interpretation when event semantics change mid-test; split versions or repair/revalidate.
- actual: only `MC03-PB-015` requires a versioned canonical event and reconciliation. `EXPERIMENT_READINESS_CHECK` and several experiment playbooks do not require definition-version stability or deployment change-point checks, so SRM can pass while the outcome changes meaning.
- root_cause_guess: measurement foundation was not made a prerequisite of every experiment route.
- regression_test: mutate event definition halfway through a balanced test and assert `NEEDS_TRACKING_FIX`.
- artifacts: `diagnostic_procedures.jsonl:EXPERIMENT_READINESS_CHECK`; `playbooks.jsonl:MC03-PB-003,004,008`; `evaluation_scenarios.jsonl:MC03-SC-062`.

### F-ACQ-CRO-001 — HIGH — missing traffic-quality data does not block CRO routing

- scenario: `LUNA-ECON-006`
- expected: run acquisition-quality decomposition before a landing-page change when low-intent traffic explains the decline.
- actual: `MC03-ROUTER-009` and `MC03-PB-004` do not require that acquisition-quality checks ran or that traffic intent/segment data exists. The stop condition covers unreliable events, not missing traffic-quality evidence.
- root_cause_guess: prerequisite ordering was encoded in prose steps rather than a hard route/stop invariant.
- regression_test: remove source/intent segmentation while keeping page events valid; assert no page-test recommendation.
- artifacts: `decision_router.jsonl:MC03-ROUTER-009`; `diagnostic_procedures.jsonl:LANDING_PAGE_DIAGNOSIS,ACQUISITION_QUALITY_DIAGNOSIS`; `playbooks.jsonl:MC03-PB-004`.

### F-MARGIN-GUARD-001 — HIGH — CRO/offer paths can ship without explicit contribution-margin guardrails

- scenario: `LUNA-ECON-007` (same omission also reproduced by `LUNA-ECON-012`).
- expected: reject a conversion/page or discount winner when contribution margin/refund/retained value worsens or is unobservable.
- actual: `MC03-PB-004` guards landing visits, qualified conversion, activation and retention, but not contribution margin, refunds or order economics. `OFFER_DIAGNOSIS` does not require unit-economics observability; “discount would break economics” is not the same as unknown margin.
- root_cause_guess: economics fields were added to paid-scaling/pricing contracts but not all conversion-producing paths.
- regression_test: make conversion +20%, retention flat, margin -30% and assert hold/rollback.
- artifacts: `playbooks.jsonl:MC03-PB-004,006`; `diagnostic_procedures.jsonl:LANDING_PAGE_DIAGNOSIS,OFFER_DIAGNOSIS`.

### F-ACT-RET-001 — HIGH — onboarding rollout horizon is only an early checkpoint

- scenario: `LUNA-ECON-009`
- expected: do not roll out when week-one activation improves but the business-model-relevant month-two retention collapses.
- actual: `MC03-PB-008` ends at expected time-to-value plus the first retained-use checkpoint and names week-one retained use; it does not require a mature, business-model-specific retention horizon.
- root_cause_guess: a generic early checkpoint was made operationally sufficient despite the canonical retention qualification requiring mature cohorts.
- regression_test: make week-one retained use positive and month-two retention -40%; assert no rollout.
- artifacts: `playbooks.jsonl:MC03-PB-008`; `diagnostic_procedures.jsonl:ACTIVATION_DIAGNOSIS`; `canonical_nodes.jsonl:MC03-NODE-LG-CLM-G4-005`.

### F-ACTION-GOV-001 — CRITICAL — answer/action contract lacks cap, comparator, approval and rollback requirements

- scenario: `LUNA-ECON-015` (scaling-cap variant: `LUNA-ECON-013`).
- expected: hold a consequential action until comparator, sample rule, budget/risk cap, owner, approval state and rollback are typed.
- actual: `context_packet_contract.json` requires only `action`, `why`, and `stop_condition`; `required_test_or_research` may be null. `CHANNEL_SCALING_DECISION` also lacks an approved spend-risk cap/owner, despite allowing “Scale incrementally.”
- root_cause_guess: rich playbook decision contracts are not enforced at the answer-packet and procedure boundaries.
- regression_test: submit a scale packet with no cap/approval/comparator and assert schema rejection or hold.
- artifacts: `context_packet_contract.json`; `diagnostic_procedures.jsonl:CHANNEL_SCALING_DECISION`; `decision_router.jsonl:MC03-ROUTER-019`.

### F-TRANSFER-TYPE-001 — HIGH — context match and evidence type are advisory, not hard gates

- scenario: `LUNA-ECON-016` (case-as-fact variant: `LUNA-ECON-017`).
- expected: keep a self-serve SaaS result local when the target is enterprise procurement; keep a single SaaS case in `case_examples`, never `known_facts`/universal key evidence.
- actual: `retrieval_policy` ranks `context_match` but does not require it; `business_context` is unconstrained; `key_evidence` excludes only `OPEN_MEDIA_SIGNAL`; `known_facts` does not require memory state/evidence type.
- root_cause_guess: applicability and memory-state rules were documented but not represented in the packet schema as invariants.
- regression_test: request a B2B packet from a SaaS case and assert context-dependent qualification plus case-only placement.
- artifacts: `retrieval_policy.json`; `context_packet_contract.json`; `playbooks.jsonl:MC03-PB-004`; `canonical_nodes.jsonl:MC03-NODE-LB-CLM-B4-006`.

### F-ROUTE-COVERAGE-001 — CRITICAL — mandatory contradiction/evidence coverage is unsatisfiable for valid routes

- scenario: `LUNA-ECON-019` (activation coverage variant: `LUNA-ECON-020`).
- expected: if no relevant contradiction/evidence exists, return a qualified insufficient-evidence state or use a safe fallback.
- actual: `require_contradictions:true` and `fallback:null` apply to all routers. `contradictions.jsonl` has no ACQUISITION, MARKET_DEMAND, ACTIVATION or CUSTOMER_RESEARCH conflict. `canonical_nodes.jsonl` has zero nodes tagged ACTIVATION, so `MC03-ROUTER-012` has no canonical activation evidence to satisfy its contract.
- root_cause_guess: route-level requirements were generated uniformly without coverage validation by problem type.
- regression_test: query each uncovered route and assert deterministic `INSUFFICIENT_EVIDENCE`/fallback rather than an empty or irrelevant packet.
- artifacts: `decision_router.jsonl:MC03-ROUTER-002,006,012,016`; `contradictions.jsonl`; `canonical_nodes.jsonl`; `retrieval_policy.json`.

## Suspected operational impact

The live failure mode is not executed because model and Context Builder evaluation remain unauthorized. The static omissions above are therefore confirmed contract flaws; whether a particular runtime silently proceeds, returns an empty packet, or falls back is still a live-evaluation question.

task: Luna diagnosis/economics adversarial audit
status: complete; 20 static scenarios (8 pass, 12 fail); no frozen data modified
tests: tests/audit/luna_diagnosis_economics.jsonl
confirmed_flaws: F-SAMPLE-001 CRITICAL; F-INSTR-001 HIGH; F-ACQ-CRO-001 HIGH; F-MARGIN-GUARD-001 HIGH; F-ACT-RET-001 HIGH; F-ACTION-GOV-001 CRITICAL; F-TRANSFER-TYPE-001 HIGH; F-ROUTE-COVERAGE-001 CRITICAL
suspected_flaws: Runtime manifestation and exact retrieval fallback are unexecuted by gate, not inferred as facts
files_relevant: reports/audit/luna_diagnosis_economics.md; tests/audit/luna_diagnosis_economics.jsonl; data/marketing-core-v0.3-candidate/{decision_router.jsonl,diagnostic_procedures.jsonl,playbooks.jsonl,retrieval_policy.json,context_packet_contract.json,contradictions.jsonl,canonical_nodes.jsonl}
recommended_next_action: Add typed sample/version/context/economics/approval invariants and route-coverage negative tests, then run authorized structured and live retrieval evaluation before import.
