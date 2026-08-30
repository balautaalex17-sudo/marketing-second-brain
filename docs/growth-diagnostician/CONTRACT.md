# Growth Diagnosis v0 Contract

## Output

The public result contains exactly these fields:

| Field                         | Meaning                                                                                |
| ----------------------------- | -------------------------------------------------------------------------------------- |
| `diagnosis_id`                | Deterministic ID derived from the canonical bundle hash.                               |
| `bundle_hash`                 | SHA-256 of the validated, canonically ordered provisional input bundle.                |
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

Both hashes use the repository's canonical JSON SHA-256 implementation. Arrays with set semantics
are sorted before hashing, so reordering evidence or issue codes does not change the result.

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
