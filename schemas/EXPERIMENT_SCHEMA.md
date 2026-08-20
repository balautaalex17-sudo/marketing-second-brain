# Experiment Schema

## Purpose

This contract pre-registers what will be tested and preserves what actually happened. It prevents hindsight from changing the original prediction and gives the Causal Analyst enough context to decide what can be learned.

## Required fields

| Field | Type | Meaning |
| --- | --- | --- |
| `schema_version` | string | Contract version. |
| `experiment_id` | UUID | Stable experiment identity. |
| `account` | object | Tenant, business, product, and owner identifiers. |
| `context` | object | Product, audience, market, channel, funnel, and time context. |
| `hypothesis` | string | Falsifiable predicted mechanism and effect. |
| `rationale` | object | Evidence references and reasoning. |
| `control` | object | Baseline condition and exact version. |
| `treatments` | array | One or more treatment definitions. |
| `changed_variables` | array | Variables intentionally changed from control. |
| `predicted_outcome` | object | Direction, magnitude or range, and time window. |
| `pre_test_confidence` | object | Calibrated value and basis recorded before launch. |
| `budget` | object | Currency, total cap, daily cap, and approved exposure. |
| `metric` | object | Primary metric, unit, event version, attribution, and guardrails. |
| `stopping_rule` | object | Success, futility, harm, time, and budget stops. |
| `disconfirmation_condition` | string | Result that would count against the hypothesis. |
| `approval` | object | Approver, limits, status, and expiration. |
| `result` | object or null | Actual effect and outcome window. |
| `sample_size` | object or null | Assigned, exposed, measured, and exclusions. |
| `uncertainty` | object or null | Interval, method, assumptions, and missing data. |
| `confounders` | array | Known concurrent influences and their likely direction. |
| `causal_confidence` | object or null | Quality rating, value, and reason after analysis. |
| `lesson_candidate` | object or null | Contextual statement and proposed memory state. |

## Lifecycle

```text
DRAFT
→ PRE_REGISTERED
→ APPROVED
→ RUNNING
→ STOPPED or COMPLETED
→ ANALYZED
→ ARCHIVED
```

The pre-registration becomes append-only when the experiment enters `RUNNING`. Protocol changes create timestamped amendments and reduce causal confidence when appropriate.

## Example JSON

This is an illustrative completed experiment, not real evidence or a benchmark.

```json
{
  "schema_version": "1.0.0",
  "experiment_id": "44444444-4444-4444-8444-444444444444",
  "status": "ANALYZED",
  "account": {
    "tenant_id": "11111111-1111-4111-8111-111111111111",
    "business_id": "33333333-3333-4333-8333-333333333333",
    "product_version": "web-2026-08",
    "owner": "user:owner"
  },
  "context": {
    "product_category": "EDUCATIONAL_SOFTWARE",
    "market": "RO",
    "channel": "MOBILE_WEB_ONBOARDING",
    "audience": "new mobile signups",
    "funnel_stage": "ACTIVATION",
    "start_at": "2026-08-21T00:00:00Z",
    "end_at": "2026-09-04T00:00:00Z"
  },
  "hypothesis": "Reducing onboarding from five required steps to three will increase three-day activation for new mobile signups without reducing 28-day retention.",
  "rationale": {
    "summary": "Session reviews show repeated exits at two nonessential profile steps.",
    "evidence_refs": ["observation:mobile-exits:v1", "source:session-review:v2"]
  },
  "control": {
    "variant_id": "variant:control",
    "description": "Five required onboarding steps",
    "version": "onboarding-5-step-v3"
  },
  "treatments": [
    {
      "variant_id": "variant:three-step",
      "description": "Three required steps; optional profile details deferred",
      "version": "onboarding-3-step-v1",
      "allocation": 0.5
    }
  ],
  "changed_variables": ["required_onboarding_steps", "profile_question_timing"],
  "predicted_outcome": {
    "metric": "three_day_activation_rate",
    "direction": "INCREASE",
    "absolute_effect_range": [0.03, 0.08],
    "window_days": 3
  },
  "pre_test_confidence": {
    "value": 0.64,
    "basis": "Repeated qualitative exits and a stable baseline, without prior randomization."
  },
  "budget": {
    "currency": "EUR",
    "total_cap": 800,
    "daily_cap": 80,
    "actual_cost": 612.4
  },
  "metric": {
    "primary": "three_day_activation_rate",
    "event_definition_version": "study_plan_completed:1.0.0",
    "attribution_method": "randomized_assignment",
    "guardrails": ["twenty_eight_day_retention_rate", "refund_rate", "support_contact_rate"]
  },
  "stopping_rule": {
    "maximum_exposed_users": 2400,
    "maximum_days": 14,
    "budget_cap": 800,
    "harm_condition": "Pause if refund or support-contact rate exceeds the approved guardrail threshold.",
    "tracking_condition": "Pause on assignment or event-reconciliation failure."
  },
  "disconfirmation_condition": "Activation does not improve or a meaningful downstream guardrail worsens.",
  "approval": {
    "status": "APPROVED",
    "approved_by": "user:owner",
    "approved_at": "2026-08-20T15:00:00Z",
    "expires_at": "2026-09-05T00:00:00Z",
    "maximum_cost": 800
  },
  "result": {
    "control_rate": 0.34,
    "treatment_rate": 0.39,
    "absolute_effect": 0.05,
    "relative_effect": 0.1471,
    "guardrail_status": "NO_OBSERVED_MATERIAL_HARM"
  },
  "sample_size": {
    "assigned": 2360,
    "exposed": 2298,
    "measured": 2241,
    "excluded": 57,
    "exclusion_reasons": ["duplicate account", "missing assignment receipt"]
  },
  "uncertainty": {
    "absolute_effect_interval_95": [0.011, 0.089],
    "method": "difference_in_proportions",
    "limitations": ["28-day retention is not mature for the latest cohort"]
  },
  "confounders": [
    {
      "description": "A public holiday changed total traffic volume.",
      "likely_impact": "LOW_DUE_TO_CONCURRENT_RANDOMIZATION"
    }
  ],
  "causal_confidence": {
    "quality": "MODERATE",
    "value": 0.74,
    "basis": "Randomized assignment and stable activation tracking; retention remains immature."
  },
  "lesson_candidate": {
    "statement": "For new mobile signups on product version web-2026-08, deferring optional profile fields likely improves three-day activation.",
    "proposed_state": "LOCAL_LESSON",
    "required_replication": "Repeat after the next onboarding release and wait for mature retention."
  }
}
```

## Validation rules

- The hypothesis, primary metric, budget, control, treatment, stopping rule, disconfirmation condition, and pre-test confidence are required before `RUNNING`.
- At least one treatment and one control or explicit baseline are required.
- Changed variables must list every intentional difference known at launch.
- Result fields cannot overwrite predictions.
- Sample size and uncertainty are required before a result supports lesson promotion.
- A causal confidence value requires attribution quality and confounder analysis.
- A completed result creates at most a contextual lesson candidate; it cannot become a global lesson directly.

