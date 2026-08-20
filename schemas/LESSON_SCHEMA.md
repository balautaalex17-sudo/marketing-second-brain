# Lesson Schema

## Purpose

A lesson is a contextual, evidence-backed decision pattern. It is not a slogan or a detached winning tactic. This schema preserves where the lesson applies, what contradicts it, how often it replicated, when it expires, and whether it may leave the tenant boundary.

## Required fields

| Field | Type | Meaning |
| --- | --- | --- |
| `schema_version` | string | Contract version. |
| `lesson_id` | UUID | Stable identity. |
| `tenant_id` | UUID or null | Owning tenant; null only for approved global records. |
| `lesson_statement` | string | Specific reusable claim without overstated causality. |
| `applicable_context` | object | Business maturity, audience, funnel, offer, product version, and conditions. |
| `product_category` | array | Categories supported by evidence. |
| `market` | array | Countries, languages, or market types. |
| `channel` | array | Channels and placements. |
| `evidence_references` | array | Experiments, outcomes, observations, sources, and reviews. |
| `replications` | object | Count, accounts, contexts, successes, failures, and independence. |
| `confidence` | object | Calibrated value, basis, and last calibration date. |
| `contradictions` | array | Evidence that limits or challenges the lesson. |
| `state` | enum | State from `MEMORY_STATES.md`. |
| `expiration` | object | Review date, decay policy, and stale reason. |
| `privacy_classification` | enum | Private, aggregate-eligible, anonymized aggregate, or public. |
| `transfer_permission` | object | Consent and aggregation proof for non-local use. |
| `created_from` | object | Curator, policy, prompt, and model versions. |

## Example JSON

This example is illustrative and intentionally remains local.

```json
{
  "schema_version": "1.0.0",
  "lesson_id": "55555555-5555-4555-8555-555555555555",
  "tenant_id": "11111111-1111-4111-8111-111111111111",
  "lesson_statement": "Deferring optional profile questions can improve three-day activation for new mobile signups when those questions are not required to produce the first study plan.",
  "applicable_context": {
    "business_maturity": ["EARLY_REVENUE"],
    "audience": ["new mobile signups"],
    "funnel_stage": "ACTIVATION",
    "product_versions": ["web-2026-08"],
    "required_conditions": [
      "Optional fields are not used to generate initial value.",
      "Assignment and activation events reconcile correctly."
    ],
    "excluded_conditions": ["regulated identity collection", "fields required for core output"]
  },
  "product_category": ["EDUCATIONAL_SOFTWARE"],
  "market": ["RO"],
  "channel": ["MOBILE_WEB_ONBOARDING"],
  "evidence_references": [
    {
      "type": "EXPERIMENT",
      "id": "44444444-4444-4444-8444-444444444444",
      "role": "SUPPORTS"
    }
  ],
  "replications": {
    "completed": 1,
    "independent_accounts": 1,
    "comparable_successes": 1,
    "comparable_failures": 0,
    "required_next": "Repeat after the next onboarding version and evaluate mature retention."
  },
  "confidence": {
    "value": 0.68,
    "basis": "One randomized local experiment with immature retention.",
    "calibrated_at": "2026-09-10T00:00:00Z"
  },
  "contradictions": [
    {
      "evidence_ref": "observation:profile-quality:v1",
      "summary": "Deferred fields may reduce later audience segmentation quality.",
      "status": "UNRESOLVED"
    }
  ],
  "state": "LOCAL_LESSON",
  "expiration": {
    "review_due_at": "2026-12-10T00:00:00Z",
    "decay_policy": "REVIEW_ON_PRODUCT_OR_EVENT_VERSION_CHANGE",
    "stale_reason": null
  },
  "privacy_classification": "TENANT_PRIVATE",
  "transfer_permission": {
    "eligible": false,
    "consent_record_id": null,
    "aggregation_proof_id": null
  },
  "created_from": {
    "curator": "MEMORY_CURATOR",
    "policy_version": "memory-promotion:1.0.0",
    "prompt_version": "memory-curator:1.0.0",
    "model_version": "provider-model-snapshot"
  }
}
```

## Validation rules

- The statement must name the action or mechanism, outcome, and key context.
- Every lesson requires at least one evidence reference and applicability boundary.
- `LOCAL_LESSON` and above require causal or repeated evidence appropriate to the claim.
- Replication counts must distinguish tests, accounts, industries, and independent conditions.
- Contradictory evidence remains visible and may reduce confidence or state.
- `GLOBAL_LESSON` requires approved cross-business validation and cannot carry a private tenant identifier.
- Privacy classification and transfer permission are enforced independently from evidence strength.
- Passing the review date makes the lesson stale for current action until reviewed; it does not delete history.

