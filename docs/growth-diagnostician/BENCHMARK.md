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
- No live Product Brain, Measurement persistence, connector, model, customer, or Experiment Ledger
  integration was tested.
- The finalized Product–Measurement bridge adapter does not exist on this branch.
- The candidate must remain action-disabled and must not merge before bridge finalization and
  rebase adaptation.
