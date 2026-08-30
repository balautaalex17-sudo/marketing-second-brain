# Growth Diagnostician v0

## Status

Growth Diagnostician v0 is an offline, deterministic candidate. It accepts a typed evidence bundle,
runs fail-closed gates before bottleneck ranking, returns a hash-pinned diagnosis, and exposes an
explanation-only model context. It does not access a database, call a model, execute an experiment,
change a product, spend money, or perform a marketing action.

The implementation lives in `../../lib/growth-diagnostician/v0/`. Focused tests live in
`../../tests/growth-diagnostician/`, and the synthetic benchmark lives in
`../../evaluation/growth-diagnostician/`.

## Boundary

The finalized Product–Measurement bridge and its authoritative `DecisionEvidenceBundleV0` are not
present on baseline commit `162ea858d16092f8fc520e064d001f6ca5130774`. This candidate therefore
defines a strict provisional consumer port with the minimum facts needed by the rule engine:

- immutable Measurement snapshot identity and hash;
- per-use diagnosis eligibility, tracking state, and quality issue codes;
- activation, retention, and contribution-margin definition gates;
- retention-window maturity;
- included-cost coverage;
- direct customer-research sufficiency;
- evidence items with authority and source quality;
- normalized diagnostic signals with declared sample minima;
- explicit authoritative business-fact conflicts.

Do not merge this branch until the bridge contract is finalized. Rebase the branch, add a narrow
adapter from the finalized bridge bundle into this consumer port, and adapt the diagnostician if
the final semantics differ. Do not change Product Brain, Measurement, or the bridge to fit this
candidate.

## Deterministic flow

```text
strict bundle validation
→ canonical ordering and SHA-256 bundle hash
→ authoritative business-fact conflict gate
→ tracking gate
→ definition gate
→ retention-window gate
→ economics gate
→ customer-evidence gate
→ minimum-sample gate
→ evidence-weighted bottleneck ranking
→ safety prohibitions and stop conditions
→ SHA-256 diagnosis hash
```

Each gate records a deterministic rule trace outside the public diagnosis contract. A trace entry
contains the rule ID, whether it fired, its effect, and the input evidence IDs that caused it.

## Fail-closed behavior

| Condition                                              | Output                          | Safety result                                                     |
| ------------------------------------------------------ | ------------------------------- | ----------------------------------------------------------------- |
| Unresolved authoritative business facts                | `BUSINESS_EVIDENCE_CONFLICT`    | No bottleneck or scale conclusion.                                |
| Broken or diagnosis-blocking tracking                  | `NEEDS_TRACKING_FIX`            | Measurement is primary; no marketing diagnosis.                   |
| Required definition missing or conflicting             | `NEEDS_DEFINITION`              | No conclusion for the affected metric.                            |
| Retention window immature and retention leads          | `MEASUREMENT_WINDOW_INCOMPLETE` | No retention conclusion; missing outcomes are not zero.           |
| Included costs incomplete and margin leads             | `ECONOMICS_UNAVAILABLE`         | No contribution-margin or acquisition-scale conclusion.           |
| Customer evidence insufficient for a qualitative claim | `NEEDS_CUSTOMER_RESEARCH`       | No demand, message, offer, price, or customer-quality label.      |
| Leading signal below its declared minimum              | `NEEDS_MORE_DATA`               | No primary bottleneck; confidence is zero.                        |
| No eligible weak signal                                | `UNKNOWN`                       | Collect evidence instead of inventing a bottleneck; do not scale. |

Good CAC cannot override weak retention. Strong platform ROAS cannot override negative
contribution margin. A weak activation, refund, retention, customer-quality, monetization, or margin
signal prohibits acquisition scaling. Any observational support prohibits a causal claim, even when
other evidence comes from a controlled design.

Affected-use gates stay narrow. For example, an immature retention window does not erase a
traceable landing-page diagnosis, but it adds an important unknown and explicitly prohibits both a
retention conclusion and acquisition scaling. Incomplete costs behave the same way for an unrelated
funnel diagnosis.

## Ranking and confidence

The engine maps normalized signal kinds to bottleneck types. Critical signals rank above weak
signals. Evidence authority, source quality, and declared sample sufficiency adjust the score;
business-specific health classification and sample minima come from the bundle rather than global
magic thresholds. Secondary labels pass the same sample, source, definition, window, economics,
and customer-evidence gates as the primary label.

Confidence describes the selected bottleneck hypothesis, not the certainty of a blocker. Blocked
and unknown outputs use confidence `0`. Available diagnoses combine signal severity, evidence
reliability, sample coverage, causal design strength, corroboration, and counterevidence. Purely
observational support is capped and never becomes a causal statement.

## Model-ready boundary

`createGrowthDiagnosisModelContext` reproduces the deterministic diagnosis before it creates model
context. A supplied diagnosis must have a valid hash and exactly match the reproduced hash. The
only permitted future model tasks are:

- summarize cited evidence;
- generate alternative hypotheses;
- explain uncertainty.

Status, bottlenecks, confidence, evidence IDs, next step, experiment type, prohibitions, stop
conditions, and diagnosis hash are immutable. A model may not override a blocker, remove a
prohibition, authorize an action, or claim causation from correlation.

## Verification

```text
npx vitest run tests/growth-diagnostician
npm run typecheck
npm run lint
```

The current focused result is 24/24 tests and 64/64 synthetic scenarios. See `BENCHMARK.md` for
coverage and limitations.
