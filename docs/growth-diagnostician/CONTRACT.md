# Growth Diagnosis v0 Contract

## Service and nested diagnosis output

The full `DecisionEvidenceGrowthDiagnosis` service result contains service and adapter versions,
the projection hash, business model, fixed `GROWTH` objective, normalized analysis window, exact
evidence pins, the nested `diagnosis`, rule trace, and fixed advisory/read-only/action-disabled
capabilities. The nested `diagnosis` object, not the full service result, contains exactly these
fields:

| Field                         | Meaning                                                                                |
| ----------------------------- | -------------------------------------------------------------------------------------- |
| `diagnosis_id`                | Deterministic ID derived from the canonical bundle hash.                               |
| `bundle_hash`                 | SHA-256 of the normalized internal diagnostic projection.                              |
| `status`                      | Whether diagnosis is available or which fail-closed state governs.                     |
| `primary_bottleneck`          | Highest-ranked eligible bottleneck, `MEASUREMENT`, or `UNKNOWN`.                       |
| `secondary_bottlenecks`       | Up to three distinct lower-ranked eligible bottlenecks.                                |
| `confidence`                  | Calibrated hypothesis confidence from `0` to `1`; blocked and unknown outputs use `0`. |
| `supporting_evidence_ids`     | Input evidence IDs that directly support the status or primary bottleneck.             |
| `counterevidence_ids`         | Input evidence IDs that argue against or qualify the primary bottleneck.               |
| `alternative_explanations`    | Deterministic competing explanations, never causal conclusions.                        |
| `important_unknowns`          | Evidence gaps that materially limit interpretation.                                    |
| `recommended_next_step`       | Information-gathering or bounded experiment-design guidance, not execution.            |
| `recommended_experiment_type` | Typed experiment or information category for a future planner.                         |
| `prohibited_actions`          | Conclusions or actions that must not occur from this diagnosis.                        |
| `stop_conditions`             | Conditions that keep the diagnosis blocked or stop a future test.                      |
| `diagnosis_hash`              | SHA-256 of every preceding diagnosis field.                                            |

The nested `bundle_hash` and `diagnosis_hash` use the repository's canonical JSON SHA-256
implementation. Arrays with set semantics are sorted before hashing, so reordering evidence or
issue codes does not change the result. The authoritative source Decision Evidence bundle hash is
preserved separately in `evidence_pins.decision_evidence_bundle_hash`.

## Statuses

```text
DIAGNOSIS_AVAILABLE
NEEDS_TRACKING_FIX
NEEDS_DEFINITION
NEEDS_MORE_DATA
NEEDS_CUSTOMER_RESEARCH
BUSINESS_EVIDENCE_CONFLICT
MEASUREMENT_WINDOW_INCOMPLETE
ECONOMICS_UNAVAILABLE
UNKNOWN
```

An immature retention window returns `MEASUREMENT_WINDOW_INCOMPLETE`; incomplete included costs
return `ECONOMICS_UNAVAILABLE` when margin leads; and no eligible weak signal returns `UNKNOWN`.
Low sample remains `NEEDS_MORE_DATA`. These are the unchanged nine engine statuses.

## Live Decision Evidence service

`diagnoseGrowthFromDecisionEvidence(input, dependencies)` is server-only. It passes
`DecisionEvidenceInput` to the authenticated Decision Context server builder, including its RLS
business check and exact Measurement proof, before invoking the deterministic internal projector.
The raw-bundle projector is not exported from the package barrel and is internal/test-only. The
result includes the exact source bundle hash under `evidence_pins`, the normalized projection hash,
the deterministic rule trace, and fixed advisory/read-only/action-disabled flags. Authentication,
Zod validation, access, and other Decision Context failures propagate from the server boundary
without being relabeled. Projector-specific authority, pin, typed-fact, blocker, conflict, or
timestamp violations raise `GrowthDiagnosisIntegrationError` and produce no diagnosis.

The live adapter recognizes three narrow verified Product-fact values:

```text
key: GROWTH_BUSINESS_MODEL
value.schema_version: growth-business-model.v0.1

key: GROWTH_DIAGNOSTIC_SIGNAL
value.schema_version: growth-diagnostic-signal.v0.1

key: GROWTH_CUSTOMER_RESEARCH
value.schema_version: growth-customer-research.v0.1
```

Signal facts must declare kind, business-specific assessment, source quality, evidence authority,
non-causal strength (`NONE` or `CORRELATIONAL`), and any sample minimum. Platform ROAS remains a
platform report and counterevidence; it never becomes contribution margin or causal proof.
Exactly one valid business-model fact is required. The objective is `GROWTH` by construction for
this specialized entry point, not inferred from Product evidence.

## Bottlenecks

```text
DEMAND
POSITIONING
OFFER
PRICING
ACQUISITION
TRAFFIC_QUALITY
CREATIVE
LANDING_PAGE
SIGNUP
ONBOARDING
ACTIVATION
RETENTION
MONETIZATION
MEASUREMENT
UNKNOWN
```

## Signal mapping

| Normalized signal                        | Bottleneck        |
| ---------------------------------------- | ----------------- |
| Demand validation                        | `DEMAND`          |
| Message comprehension                    | `POSITIONING`     |
| Offer acceptance                         | `OFFER`           |
| Price acceptance                         | `PRICING`         |
| Qualified traffic volume or CAC          | `ACQUISITION`     |
| Customer quality                         | `TRAFFIC_QUALITY` |
| Creative response                        | `CREATIVE`        |
| Landing-page conversion                  | `LANDING_PAGE`    |
| Signup conversion                        | `SIGNUP`          |
| Onboarding completion                    | `ONBOARDING`      |
| Activation rate                          | `ACTIVATION`      |
| Retention or refund rate                 | `RETENTION`       |
| Monetization rate or contribution margin | `MONETIZATION`    |

`PLATFORM_ROAS` maps to acquisition performance but is never accepted as contribution margin.
Strong platform ROAS becomes counterevidence, not permission to scale, when margin is weak.

## Contract invariants

- Every evidence reference must resolve to one supplied evidence item.
- The live bundle hash must reproduce before any signal extraction or diagnosis.
- Product, Measurement, quality, and Professional pins are copied unchanged into the service result.
- A defined retention metric without a Measurement window is incomplete and cannot support a retention diagnosis.
- An authoritative conflict requires at least two distinct underlying `record_ids`; its
  `conflict_id` is only an envelope and never counts as one side.
- Evidence IDs and signal IDs are unique.
- Measurement, definitions, retention maturity, cost coverage, and customer-research gates require
  evidence with the matching authority class.
- The analysis window is ordered and `as_of` is not earlier than its end.
- A complete retention window meets a positive required duration; `NOT_REQUIRED` cannot accompany
  a retention diagnosis.
- Randomized or quasi-experimental strength requires linked controlled-experiment evidence.
- Observed negative contribution margin must be classified as weak or critical.
- No expected benchmark label exists in the input schema.
- No output field authorizes execution.
- Diagnosis verification reproduces the deterministic ID, canonical array order, and hash; changing
  or reordering any canonical field fails verification.
- Future model context is built only from a diagnosis reproduced by the deterministic engine.
- Every result prohibits marketing execution; the service has no action-authority field or port.

Decision Context exposes Professional release, combined evidence, and route-plan hashes. The
adapter validates and preserves all three without synthesis.
