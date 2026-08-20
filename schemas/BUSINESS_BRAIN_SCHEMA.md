# Business Brain Schema

## Purpose

This contract stores the current, tenant-isolated understanding of a business. It keeps facts, hypotheses, preferences, unknowns, and lessons separate so downstream modules can use local context without turning an inference into truth.

## Envelope

| Field | Type | Requirement |
| --- | --- | --- |
| `schema_version` | string | Required semantic or date-based contract version. |
| `brain_id` | UUID | Required stable Product Brain identifier. |
| `tenant_id` | UUID | Required isolation boundary. |
| `business_id` | UUID | Required business identity. |
| `version` | integer | Required immutable snapshot number. |
| `effective_at` | ISO 8601 datetime | Required snapshot time. |
| `privacy_classification` | enum | Defaults to `TENANT_PRIVATE`. |
| `identity` | object | Name, description, URLs, legal identity where authorized. |
| `business_model` | object | Revenue model, sales motion, billing cadence, and lifecycle. |
| `product` | object | Product, category, stage, capabilities, and version. |
| `pricing` | object | Offers, currencies, billing, trials, discounts, and source. |
| `margins` | object | Gross or contribution inputs with period and confidence. |
| `countries` | array | Served and target markets with language and restrictions. |
| `audiences` | array | Segments, jobs, awareness, evidence, and exclusions. |
| `competitors` | array | Timestamped direct, indirect, and alternative choices. |
| `value_propositions` | array | Audience-specific promises and evidence state. |
| `objections` | array | Customer concerns, frequency, source, and response status. |
| `funnel` | object | Stages, entry points, conversions, clocks, and versions. |
| `activation_event` | object | Canonical first-value event definition and owner. |
| `retention_event` | object | Canonical return-value event and measurement window. |
| `revenue_event` | object | Canonical paid-value event, refunds, currency, and recognition. |
| `channels` | array | Connected, active, tested, permitted, and candidate channels. |
| `brand` | object | Voice, visual rules, claims, prohibited content, and approvals. |
| `current_bottleneck` | object | Ranked hypothesis, evidence, alternatives, and next test. |
| `facts` | array | Verified or user-confirmed statements with provenance. |
| `hypotheses` | array | Falsifiable inferences with confidence and verification plan. |
| `unknowns` | array | Missing decisions or evidence with collection method. |
| `lessons` | array | Tenant-applicable lesson references and states. |
| `confidence` | object | Coverage and quality assessment by section. |

## Reusable evidence record

Facts, hypotheses, audiences, competitors, and other claims should use a common evidence shape:

| Field | Meaning |
| --- | --- |
| `id` | Stable identifier. |
| `state` | Valid knowledge state from `MEMORY_STATES.md`. |
| `statement` | Atomic statement scoped to context. |
| `source_refs` | Source and version identifiers. |
| `observed_at` | When the source event or claim applied. |
| `confidence` | Calibrated 0–1 value plus `confidence_basis`. |
| `contradiction_refs` | Known competing records. |
| `review_due_at` | Required review time. |
| `confirmed_by` | User or reviewer identifier when applicable. |

## Example JSON

All names, identifiers, prices, events, and confidence values below are illustrative.

```json
{
  "schema_version": "1.0.0",
  "brain_id": "22222222-2222-4222-8222-222222222222",
  "tenant_id": "11111111-1111-4111-8111-111111111111",
  "business_id": "33333333-3333-4333-8333-333333333333",
  "version": 1,
  "effective_at": "2026-08-20T09:00:00Z",
  "privacy_classification": "TENANT_PRIVATE",
  "identity": {
    "name": "Example Learning App",
    "description": "A study-planning subscription for exam candidates.",
    "website": "https://example.invalid"
  },
  "business_model": {
    "type": "B2C_SUBSCRIPTION",
    "sales_motion": "SELF_SERVE",
    "billing_cadence": ["MONTHLY", "ANNUAL"]
  },
  "product": {
    "name": "Example Learning App",
    "category": "EDUCATIONAL_SOFTWARE",
    "stage": "EARLY_REVENUE",
    "version": "web-2026-08"
  },
  "pricing": {
    "currency": "EUR",
    "offers": [
      {
        "name": "Monthly",
        "amount": 19,
        "interval": "MONTH"
      }
    ],
    "state": "USER_CONFIRMED",
    "source_refs": ["source:pricing-page:v1"]
  },
  "margins": {
    "contribution_margin_rate": 0.68,
    "period": "2026-Q2",
    "state": "HYPOTHESIS",
    "confidence": 0.55,
    "source_refs": ["source:founder-interview:v1"]
  },
  "countries": [
    {
      "code": "RO",
      "role": "CURRENT_MARKET",
      "languages": ["ro", "en"]
    }
  ],
  "audiences": [
    {
      "id": "audience:exam-candidates",
      "name": "Exam candidates without a clear study plan",
      "jobs": ["choose daily study priorities"],
      "state": "HYPOTHESIS",
      "confidence": 0.61,
      "source_refs": ["source:interviews:v1"]
    }
  ],
  "competitors": [
    {
      "id": "competitor:manual-spreadsheet",
      "name": "Manual spreadsheet planning",
      "type": "ALTERNATIVE",
      "state": "OBSERVATION",
      "verified_at": "2026-08-15T00:00:00Z",
      "review_due_at": "2026-11-15T00:00:00Z"
    }
  ],
  "value_propositions": [
    {
      "audience_id": "audience:exam-candidates",
      "statement": "Turn an exam syllabus into a prioritized daily plan.",
      "state": "HYPOTHESIS",
      "confidence": 0.58,
      "source_refs": ["source:landing-page:v3"]
    }
  ],
  "objections": [
    {
      "statement": "The plan may not match the candidate's exam board.",
      "state": "OBSERVATION",
      "frequency": 7,
      "source_refs": ["source:support-export:v2"]
    }
  ],
  "funnel": {
    "version": "funnel-1",
    "stages": ["VISIT", "SIGNUP", "ACTIVATED", "PAID", "RETAINED"]
  },
  "activation_event": {
    "name": "study_plan_completed",
    "definition_version": "1.0.0",
    "window_days": 3,
    "state": "USER_CONFIRMED"
  },
  "retention_event": {
    "name": "weekly_plan_reviewed",
    "definition_version": "1.0.0",
    "window_days": 28,
    "state": "HYPOTHESIS"
  },
  "revenue_event": {
    "name": "subscription_payment_settled",
    "definition_version": "1.0.0",
    "refund_event": "subscription_payment_refunded",
    "currency": "EUR",
    "state": "USER_CONFIRMED"
  },
  "channels": [
    {
      "name": "META_ADS",
      "status": "CANDIDATE",
      "permissions": ["READ_ONLY"]
    },
    {
      "name": "YOUTUBE_SHORTS",
      "status": "TESTED_MANUALLY",
      "permissions": []
    }
  ],
  "brand": {
    "voice": ["clear", "supportive", "evidence-aware"],
    "prohibited_claims": ["guaranteed exam success"],
    "sensitive_claim_review_required": true
  },
  "current_bottleneck": {
    "layer": "ACTIVATION",
    "hypothesis_id": "hypothesis:onboarding-delay",
    "confidence": 0.62,
    "alternative_hypothesis_ids": ["hypothesis:low-intent-traffic"],
    "next_experiment_id": null
  },
  "facts": [
    {
      "id": "fact:monthly-price",
      "state": "FACT",
      "statement": "The current monthly list price is EUR 19.",
      "source_refs": ["source:pricing-page:v1"],
      "observed_at": "2026-08-20T08:00:00Z",
      "confidence": 0.99,
      "confidence_basis": "Direct first-party page and user confirmation",
      "contradiction_refs": [],
      "review_due_at": "2026-09-20T00:00:00Z",
      "confirmed_by": "user:owner"
    }
  ],
  "hypotheses": [
    {
      "id": "hypothesis:onboarding-delay",
      "state": "HYPOTHESIS",
      "statement": "Mobile onboarding delays activation.",
      "source_refs": ["source:analytics-cohort:v4"],
      "confidence": 0.62,
      "confidence_basis": "Segment difference with unresolved tracking parity",
      "verification_plan": "Validate mobile event parity, then run a randomized onboarding test."
    }
  ],
  "unknowns": [
    {
      "question": "What predicts 90-day retention?",
      "collection_method": "Wait for mature cohorts and compare pre-registered segments.",
      "owner": "MEASUREMENT_ANALYST"
    }
  ],
  "lessons": [],
  "confidence": {
    "overall": 0.57,
    "coverage": 0.71,
    "data_quality": 0.52,
    "basis": "Pricing is confirmed; retention and margins remain incomplete."
  }
}
```

## Validation rules

- `tenant_id`, `business_id`, `schema_version`, and `version` are required.
- Facts require provenance; hypotheses require a verification plan.
- `FACT` cannot be assigned solely from model inference.
- Currency and time windows must be explicit.
- Event definitions are versioned and cannot be changed retroactively for historical outcomes.
- Confidence values require a written basis.
- Private records cannot be placed in global retrieval or learning without a separate approved transfer record.

