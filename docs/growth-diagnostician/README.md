# Growth Diagnostician v0

## Status

Growth Diagnostician v0 is a deterministic, server-safe advisory service. Its production entry
point, `diagnoseGrowthFromDecisionEvidence`, accepts `DecisionEvidenceInput` only on the server and
uses the authenticated Decision Context builder before diagnosis. The internal projector verifies
the resulting concrete `DecisionEvidenceBundle`, preserves every available Product, Measurement,
quality, and Professional pin, and runs fail-closed gates before bottleneck ranking. It does not
write to a database, call a model, execute an experiment, change a product, spend money, or perform
a marketing action.

The implementation lives in `../../lib/growth-diagnostician/v0/`. Focused tests live in
`../../tests/growth-diagnostician/`, and the synthetic benchmark lives in
`../../evaluation/growth-diagnostician/`.

## Integration boundary

The Decision Context bridge remains the authority for bundle construction, exact snapshot
integrity, tenant/business scope, quality eligibility, omissions, and precedence. The diagnostician
imports that contract but does not modify or duplicate its readers. The integration result retains:

- the exact Decision Evidence bundle hash;
- Product context and memory snapshot hashes;
- Measurement snapshot identity and hash;
- every quality-assessment identity, input hash, policy version, status, and comparability value;
- allowed uses, blocked uses, and every blocking reason;
- Professional release, combined evidence, and route-plan hashes;
- `advisory_only: true`, `read_only: true`, and `actions_enabled: false`.

The older provisional consumer port remains the deterministic rule-engine input and benchmark
fixture format. The adapter maps the concrete bundle into that internal port with the following
minimum facts:

- immutable Measurement snapshot identity and hash;
- per-use diagnosis eligibility, tracking state, and quality issue codes;
- activation, retention, and contribution-margin definition gates;
- retention-window maturity;
- included-cost coverage;
- direct customer-research sufficiency;
- evidence items with authority and source quality;
- normalized diagnostic signals with declared sample minima;
- explicit authoritative business-fact conflicts.

Measurement M1 intentionally does not materialize retention, CAC, ROAS, contribution margin, or
diagnostic rates. The adapter therefore never derives those values from raw observations or treats
attribution as an outcome. Business model is accepted only from one verified
`GROWTH_BUSINESS_MODEL` / `growth-business-model.v0.1` Product fact; missing, invalid, or multiple
values fail closed. The objective is fixed to `GROWTH` because this entry point is specifically
Growth Diagnosis. Diagnostic signals use `GROWTH_DIAGNOSTIC_SIGNAL` /
`growth-diagnostic-signal.v0.1`, and direct customer evidence uses
`GROWTH_CUSTOMER_RESEARCH` / `growth-customer-research.v0.1`. If no weak eligible signal exists,
the unchanged engine returns `UNKNOWN`, not an invented diagnosis.

These typed Product-fact conventions are an upstream integration dependency. Candidate.6 can
already carry each object in a verified fact's `value`, but neither Candidate.6 nor Decision Context
defines the semantic keys. A later owning lane must approve the conventions or expose equivalent
typed fields. This branch does not change either module to fit the diagnostician. The accepted
Decision Context contract supplies a combined Professional evidence hash, which the adapter
validates and pins alongside the release and route-plan hashes.

## Deterministic flow

```text
Decision Evidence bundle hash and capability verification
→ preserve authority and quality pins
→ extract only typed, verified diagnostic facts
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

The current focused result is 44/44 tests, 64/64 synthetic benchmark scenarios, all eight required
concrete-bundle outcomes, and fail-closed authority regressions. See `BENCHMARK.md` for coverage and
limitations.
