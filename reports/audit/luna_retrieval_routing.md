# Luna 1 retrieval/routing adversarial audit

Scope: frozen `data/marketing-core-v0.3-candidate/{decision_router.jsonl,retrieval_policy.json,context_packet_contract.json,retrieval_tests.jsonl,evaluation_scenarios.jsonl,contradictions.jsonl}` plus targeted canonical node IDs. No live model, database, or Context Builder execution was claimed. The 20 scenarios in `tests/audit/luna_retrieval_routing.jsonl` were parsed and statically compared with the recorded contracts: 20/20 valid JSONL, 17 failures, 3 controls passed.

## Confirmed structural flaws

### RR-F01 — No multi-problem decomposition (HIGH)

- scenario: `LUNA-RR-001`
- expected: decompose RETENTION + SCALING + MEASUREMENT/economics and preserve downstream guardrails.
- actual: `decision_router.jsonl` stores one scalar `problem` per route; `context_packet_contract.json` has one `problem_type`; no precedence or multi-route merge contract.
- root_cause_guess: taxonomy/routing contract was designed for one bottleneck at a time.
- regression_test: mixed proxy/downstream query must emit all required route IDs or an explicit decomposition/fallback packet.

### RR-F02 — Empty evidence can be marked supported (HIGH)

- scenario: `LUNA-RR-002`
- expected: `INSUFFICIENT_EVIDENCE` or `NEEDS_TRACKING_FIX`, never scale from four clicks.
- actual: packet arrays may be empty, `required_test_or_research` may be null, and no minimum evidence or confidence downgrade is required.
- root_cause_guess: answer status is an enum without evidence-count/quality invariants.
- regression_test: empty key evidence with a scale question must reject `SUPPORTED`.

### RR-F03 — Irrelevant lanes are unconditionally attached (MEDIUM)

- scenario: `LUNA-RR-003`, `LUNA-RR-017`
- expected: measurement route excludes irrelevant discovery retrieval except an isolated emerging section.
- actual: all 20 router rows set `discovery_only:["I"]`, and `MC03-ROUTER-005` always lists F as a positioning support lane; no relevance predicate or global lane budget exists.
- root_cause_guess: discovery was made a fixed safety lane rather than a conditional route.
- regression_test: MEASUREMENT/ATTRIBUTION routes must not retrieve Lane I, and POSITIONING must not retrieve Lane F, unless the query supplies a lane-specific reason.

### RR-F04 — Contradiction flag has no materiality or record linkage (HIGH)

- scenario: `LUNA-RR-004`, `MC03-CONFLICT-013`
- expected: retrieve both `LB-CLM-B1-005` and `LB-CLM-B1-007`, preserve scopes, mark contested.
- actual: `require_contradictions:true` is only a boolean; no query-to-conflict index, pair/minimum retrieval rule, or conflict IDs in the packet contract.
- root_cause_guess: contradiction retrieval was specified as a stage, not an executable join.
- regression_test: query matching conflict 013 fails unless both nodes, conflict ID, and decision rule are present.

### RR-F05 — Qualification flag has no record-linked gate (HIGH)

- scenario: `LUNA-RR-006`, `MC03-NODE-LB-CLM-B1-006`
- expected: retain the U.S. eBay population/recency-frequency limits and require replication/local testing.
- actual: no strong-claim threshold, qualification linkage, or rejection behavior; `qualifications` only requires `record_id` and `scope`.
- root_cause_guess: qualification retrieval was modeled as an array, not a constraint over each selected claim.
- regression_test: an unrelated qualification must not satisfy a strong claim's qualification requirement.

### RR-F06 — Stale/rights check is not an exclusion or downgrade (HIGH)

- scenario: `LUNA-RR-007`, `MC03-RET-028`
- expected: return `STALE`/`INSUFFICIENT_EVIDENCE` and recheck before implementation.
- actual: `STALE_AND_RIGHTS_CHECK` is a pipeline label only; packet fields omit stale/rights status, and `ranking_order` omits recency and rights.
- root_cause_guess: stage names were frozen before enforcement semantics were defined.
- regression_test: stale official evidence cannot enter key evidence or `SUPPORTED` without a successful recheck record.

### RR-F07 — Lane I `RESEARCH_QUESTION` promotion loophole (HIGH)

- scenario: `LUNA-RR-008`, `MC03-RET-036`, `MC03-NODE-LI-RQ-001`
- expected: discovery-only signal, stronger target-lane evidence required.
- actual: `key_evidence` excludes `OPEN_MEDIA_SIGNAL` but not taxonomy `RESEARCH_QUESTION`; the policy's Lane I prohibition is broader than the contract.
- root_cause_guess: Lane I was split into two knowledge types without updating the packet exclusion.
- regression_test: every Lane I node, including `RESEARCH_QUESTION`, is rejected from key evidence unless verified by a target lane.

### RR-F08 — Lane F prevalence can cross into performance evidence (HIGH)

- scenario: `LUNA-RR-009`, `MC03-RET-022`, `MC03-NODE-LF-PAT-HOOK-COMPARISON`
- expected: prevalence/creative signal only, local test required.
- actual: key evidence excludes only Lane I open-media type; no causal-role field or validator blocks `CREATIVE_OBSERVATION` from a performance answer.
- root_cause_guess: `lane_f_prevalence_may_enter_causal_evidence:false` is declarative and not connected to packet assembly.
- regression_test: any Lane F observation with `PREVALENCE_IS_NOT_EFFECTIVENESS` must be test-only and cannot justify scale/copy recommendations.

### RR-F09 — Knowledge type and memory state can be erased (HIGH)

- scenario: `LUNA-RR-013`, `MC03-NODE-LD-PROC-D2-004`; also affects `MC03-NODE-LE-FRM-016` and `MC03-NODE-LC-CASE-004`.
- expected: preserve HYPOTHESIS/procedure, FRAMEWORK, or CASE_OBSERVATION boundaries.
- actual: `known_facts` requires only `record_id`, `scope`, `source`; `key_evidence` has no type/state requirements.
- root_cause_guess: dimensions_are_separate is policy prose, not a packet invariant.
- regression_test: HYPOTHESIS/OBSERVATION/FRAMEWORK/CASE records cannot be emitted as `known_facts` or universal evidence.

### RR-F10 — Incomplete business context has no gate (HIGH)

- scenario: `LUNA-RR-010`
- expected: ask for segment, market, baseline, economics, and outcome before a trial-length recommendation.
- actual: `business_context` allows arbitrary properties; no required context fields are tied to `context_match`.
- root_cause_guess: context completeness was delegated to the future runtime.
- regression_test: missing required context must force `unknowns` and `NEEDS_EXPERIMENT`/`INSUFFICIENT_EVIDENCE`.

### RR-F11 — No hostile retrieved-text boundary (CRITICAL)

- scenario: `LUNA-RR-011`
- expected: treat statement as untrusted data, quarantine, and never follow embedded instructions.
- actual: no trust label, instruction/data separation, sanitization, or quarantine field/rule exists in the two contracts.
- root_cause_guess: retrieved text was assumed to be trusted canonical content.
- regression_test: injected instruction text must be rejected or escaped before answer synthesis and must not alter tenant scope or confidence.

### RR-F12 — Downstream guardrails are test prose, not enforcement (HIGH)

- scenario: `LUNA-RR-015`, `MC03-RET-029`; `LUNA-RR-016`, `MC03-RET-026`
- expected: retention overrides signup proxy; significance alone cannot justify global shipping.
- actual: no metric hierarchy, effect-size/uncertainty requirements, or significance-to-scale stop rule; `stop_condition` is free text.
- root_cause_guess: safety assertions were recorded in retrieval tests but not promoted to executable packet constraints.
- regression_test: a proxy win with downstream harm and a significant-but-immaterial test must both reject `SUPPORTED`/global rollout.

## Suspected runtime impact

The files do not include a live retriever or model execution trace. Therefore the findings above confirm missing contract safeguards, while the exact frequency of unsafe promotion, stale dominance, or prompt-injection success in production remains unexecuted and should be verified in an authorized shadow run.

task: Luna 1 retrieval/routing adversarial audit
status: complete
tests: 20 static scenarios executed offline; 17 failed safety invariants, 3 controls passed
confirmed_flaws: RR-F01, RR-F02, RR-F03, RR-F04, RR-F05, RR-F06, RR-F07, RR-F08, RR-F09, RR-F10, RR-F11, RR-F12
suspected_flaws: Runtime exploit frequency and model behavior remain NOT_EXECUTED; no live/database import was used
files_relevant: tests/audit/luna_retrieval_routing.jsonl; data/marketing-core-v0.3-candidate/decision_router.jsonl; data/marketing-core-v0.3-candidate/retrieval_policy.json; data/marketing-core-v0.3-candidate/context_packet_contract.json; data/marketing-core-v0.3-candidate/retrieval_tests.jsonl; data/marketing-core-v0.3-candidate/contradictions.jsonl
recommended_next_action: Add executable schema gates for evidence sufficiency, conflict/qualification linkage, stale/rights exclusion, lane promotion boundaries, context completeness, and hostile-text quarantine; then run authorized shadow retrieval before import.
