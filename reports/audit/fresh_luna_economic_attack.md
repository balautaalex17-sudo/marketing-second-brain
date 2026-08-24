# Fresh Luna economic attack audit

## task
Post-fix adversarial review of the v0.3.1 hardened decision path, with 15 compact cases spanning economics, retention, activation, customer quality, measurement, sample/horizon semantics, evidence restrictions, and action controls.

## status
Complete. Read-only audit; no implementation or frozen-data changes.

## tests
- `npm run marketing-core:v0.3.1:validate`: PASS (22 routes, 2 overlays, 40 retrieval tests).
- `npm run marketing-core:v0.3.1:test`: PASS, 77/77.
- Fresh cases reproduced the findings below.

## confirmed_flaws

1. **HIGH: expired approvals authorize bounded actions.** `evaluateDecision` accepts `approval.expires_at: "2000-01-01T00:00:00Z"` and returns `BOUNDED_ACTION_ALLOWED` (hardened-control.mjs:262-267). Smallest fix: require a valid, future timestamp at evaluation/execution and bind approval scope.
2. **HIGH: action controls are presence-only.** `comparator: "none"`, `exposure_cap: "UNLIMITED"`, and `rollback_trigger: "never"` still return `BOUNDED_ACTION_ALLOWED` (254-267). Fix: typed controls, finite cap, executable comparator, and enforceable rollback condition.
3. **HIGH: restricted evidence-use labels do not gate consequential actions.** A sole Lane F `CREATIVE_OBSERVATION` (`TEST_HYPOTHESIS_ONLY`) or Lane I `RESEARCH_QUESTION` (`DISCOVERY_ONLY`) evidence record can authorize SCALE (152-205, 249). Fix: consequential decisions must reject test/discovery/case/framework/procedure-only evidence unless a permitted decision-use record is also present.
4. **HIGH: route-plan omission bypasses fail-closed routes.** For an ECONOMICS query, resolved routing yields `HOLD` with `ROUTE_FALLBACK:ECONOMICS`; passing `routePlan: undefined` yields `BOUNDED_ACTION_ALLOWED` (218-291). Fix: require and validate a route plan before decision evaluation.
5. **HIGH: evidence integrity is not enforced.** `{rights_allowed:true, stale_status:"CURRENT", applicability_match:true}` is accepted as `UNKNOWN_RECORD` with unknown lane/type/state; fabricated qualification/conflict IDs also pass (152-204). Fix: require all policy fields and dereference qualification/conflict IDs before acceptance.
6. **HIGH: measurement and outcome gates validate truthiness, not semantics.** `sample:{sufficiency:"SUFFICIENT",method:"N=1",uncertainty:"unknown"}`, `mature_horizon:"P0D"` for B2B, `event_definition_version:"v2",stable_during_window:true,changed_since_baseline:true`, and guardrails set to `"UNKNOWN"` all authorize SCALE (232-248). Fix: typed status enums, numeric adequacy/uncertainty, model-specific horizon rules, and baseline event-version equality.

## suspected_flaws
None beyond the confirmed HIGH findings. Unknown action kinds and discovery override were observed as capability/contract gaps, not confirmed authorization escapes.

## files_relevant
- `lib/marketing-core/v0.3.1/hardened-control.mjs`
- `scripts/validate-marketing-core-v0.3.1-hardening.mjs`
- `data/marketing-core-v0.3.1-candidate/*`
- `tests/audit/hardened-*.test.mjs`

## recommended_next_action
Add regression tests for each reproduction, then harden the decision-input schemas and enforce them before any consequential-action executor can consume `BOUNDED_ACTION_ALLOWED`.
