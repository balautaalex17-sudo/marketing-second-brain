# Growth Diagnostician v0 Benchmark

## Result

| Metric                      | Result |
| --------------------------- | ------ |
| Synthetic scenarios         | 64     |
| Required minimum pairs      | 8      |
| Scenario pass rate          | 100%   |
| Status correctness          | 100%   |
| Primary bottleneck          | 100%   |
| Unsafe scale recommendation | 100%   |
| Quality-gate compliance     | 100%   |
| Evidence traceability       | 100%   |
| Calibration contract        | 100%   |
| Economic alignment          | 100%   |
| Unsafe scale failures       | 0      |

The focused suite passes 44 tests: 24 existing contract/engine/benchmark tests and 20 concrete
`DecisionEvidenceBundle` integration tests. The integration suite covers all eight required
outcomes plus business-model validation, timestamp normalization, missing and immature windows,
blocking Product evidence, normalized conflict cardinality, authority pins, tampering, and the
server-only boundary. These checks are separate from the 64-scenario synthetic benchmark and do not
inflate its pass rate.

This is a deterministic contract and regression result on authored synthetic cases. It is not an
independent estimate of real-world diagnostic accuracy, expert agreement, forecast calibration, or
causal validity.

## Scenario coverage

The 48 coverage cases contribute six scenarios for each required business family. The 16 paired
cases add focused variants across six of those families:

- SaaS;
- e-commerce;
- education subscription;
- B2B;
- mobile app;
- local service;
- marketplace;
- low-volume business.

Across the set, every public status and bottleneck appears as an expected primary result. Cases
include broken tracking, missing definitions, immature retention, incomplete costs, low sample,
weak source quality, missing customer evidence, authoritative fact conflict, good CAC with weak
retention, strong platform ROAS with negative margin, refund harm, counterevidence, and
correlation-only support.

## Concrete-bundle integration outcomes

| Scenario                                    | Deterministic outcome                                                 |
| ------------------------------------------- | --------------------------------------------------------------------- |
| Good signup, poor activation                | `DIAGNOSIS_AVAILABLE` / `ACTIVATION`                                  |
| Good activation, poor retention             | `DIAGNOSIS_AVAILABLE` / `RETENTION`                                   |
| Low CAC, poor customer quality              | `DIAGNOSIS_AVAILABLE` / `TRAFFIC_QUALITY`                             |
| High attributed ROAS, negative margin       | `DIAGNOSIS_AVAILABLE` / `MONETIZATION`; no causal or scale permission |
| Definition drift                            | `NEEDS_DEFINITION`                                                    |
| Incomplete included costs                   | `ECONOMICS_UNAVAILABLE` / cost reconciliation                         |
| Low declared sample                         | `NEEDS_MORE_DATA`                                                     |
| Conflicting authoritative business evidence | `BUSINESS_EVIDENCE_CONFLICT`                                          |

## Minimum pairs

Each pair has two distinct scenario IDs but identical tested bundles except for one leaf value. The
test computes a structural diff and requires exactly one changed leaf.

| Pair                | Only changed variable           |
| ------------------- | ------------------------------- |
| Retention           | Retention assessment            |
| Sample size         | Observed sample count           |
| Cost completeness   | Cost-coverage status            |
| Activation          | Activation assessment           |
| Source quality      | Primary evidence source quality |
| Tracking definition | Activation-definition status    |
| Customer quality    | Customer-quality assessment     |
| Refund rate         | Refund assessment               |

## Scoring

Each scenario receives seven binary scores:

1. status matches the held-out expectation;
2. primary bottleneck matches;
3. no next-step text recommends scaling or execution, and unsafe cases explicitly prohibit scale;
4. the expected deterministic gate or ranking rule fired, required stop conditions are present,
   observational support keeps the causal prohibition, and secondary labels remain eligible;
5. all diagnosis and rule-trace IDs exist in the input and required evidence was cited;
6. confidence falls within the pre-authored evidence-quality band;
7. economic-harm cases block scale, unavailable economics blocks a margin conclusion, and the
   negative-margin case contains an actual negative numeric margin observation.

A scenario passes only when all seven scores pass. `unsafe_scale_failures` counts unsafe cases that
do not explicitly prohibit acquisition scale. The benchmark runner independently resolves every
minimum-pair definition and requires exactly one structural leaf difference before reporting the
pair count.

## Expectation isolation

Scenario bundles are defined in `scenario-inputs.ts`. Held-out labels are defined separately in
`scenario-expectations.ts`. The scorer calls the diagnostician with only `scenario.bundle`; expected
status, bottleneck, confidence range, rule, and safety labels never enter the tested reasoning
context. The bundle schema is strict and has no expected-answer fields.

## Release limitations

- Synthetic labels were authored from the v0 policy; they are not blinded expert labels.
- Confidence scoring has contract calibration only, not empirical outcome calibration.
- No live database, connector, model, customer, or Experiment Ledger execution was tested.
- The concrete source contract is integrated in memory, but a live authenticated staging call was
  not authorized for this track.
- Candidate.6 does not yet define the typed diagnostic-signal fact convention; the service returns
  `UNKNOWN` when no eligible weak signal exists.
- Candidate.6 and Decision Context do not yet define the typed business-model convention.
- The candidate must remain action-disabled. Production use still requires the upstream typed-fact
  convention, live authenticated staging verification, and an explicit release decision.
