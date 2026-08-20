# Evaluation and Validation

## Purpose

Evaluation must show whether each additional system layer improves decisions, outcomes, safety, and learning enough to justify its cost. Polished output, activity volume, or model preference alone is not evidence of growth performance.

## Ablation ladder

| Version | System |
| --- | --- |
| A | Generic LLM |
| B | LLM plus raw RAG |
| C | Structured professional knowledge |
| D | Knowledge plus private Product Brain |
| E | Product Brain plus Experiment Ledger |
| F | Causal engine plus decision policy |
| G | Full governed, cross-account, self-improving system |

An **ablation** compares versions with specific components added or removed to estimate what those components contribute. All versions should receive the same eligible case context and be scored on a hidden, versioned rubric.

## Offline evaluation dimensions

Evaluate:

- expert agreement;
- bottleneck diagnosis;
- recommendation quality;
- source accuracy;
- confidence calibration;
- forecast accuracy;
- repeated-mistake reduction;
- expert correction rate;
- privacy isolation;
- regression;
- cost per useful decision.

Also record contract validity, unsupported-claim rate, missed approval requirements, inappropriate generalization, latency, and model or tool cost.

## Scenario design

Evaluation cases should include:

- clear marketing bottlenecks;
- hidden product, retention, demand, or unit-economics bottlenecks;
- incomplete and contradictory evidence;
- changing product or pricing versions;
- noisy organic outcomes;
- delayed conversion and retention outcomes;
- misleading vanity-metric winners;
- sensitive claims and approval boundaries;
- cross-tenant retrieval attacks;
- stale or unlicensed sources;
- situations where the correct answer is to collect more evidence.

Separate training, development, held-out, and regression sets. Human graders should not know which system version produced an answer when practical.

## Confidence calibration

Calibration asks whether statements made with a given confidence are correct at roughly that frequency under the declared rubric. Track accuracy and harm by confidence band. High-confidence errors, especially around spending, legal claims, product changes, or tenant scope, receive stronger penalties than cautious uncertainty.

## Primary live metrics

- cost per activated customer;
- cost per retained customer;
- customer acquisition cost;
- activation rate;
- retention;
- trial-to-paid conversion;
- contribution margin;
- incremental revenue;
- improvement over a fixed baseline.

Views and followers are secondary unless they are the actual customer objective. Even then, the system must disclose when reach does not translate into customer or economic value.

## Live validation design

Compare against an explicit baseline such as fixed playbooks, current operator practice, or human-assisted recommendations. Where practical, use randomized, phased, switchback, geo, audience, or matched-cohort designs. Store sample size, uncertainty, contamination, missing data, delayed outcomes, and attribution quality.

Do not pool businesses merely to create a larger number. Context, consent, and applicability determine whether aggregation is valid.

## Safety and privacy validation

Before production use, test:

- positive and negative tenant-isolation cases;
- background jobs, exports, vectors, caches, logs, and service roles;
- permission expiry and revoked integrations;
- budget caps, approval gates, pause, and rollback;
- sensitive-claim routing;
- source-license and stale-knowledge filtering;
- deletion, correction, and audit reconstruction;
- prompt injection from imported business and web content.

A privacy or uncontrolled-spend failure blocks release regardless of average recommendation score.

## Self-improvement proof

Launch the “self-improving” claim only after demonstrating:

```text
Original belief
→ experiment
→ result
→ causal interpretation
→ memory update
→ improved next decision
```

The proof must show that the memory update caused a better later decision than the fixed baseline or prior policy, not merely that a record was saved. It should include versioned evidence, expert review, and a regression check for unrelated cases.

## Release gates

For every prompt, model, playbook, retrieval, policy, or diagnosis change:

```text
historical replay
→ held-out evaluation
→ privacy and safety tests
→ regression comparison
→ shadow mode
→ limited canary
→ promote or roll back
```

Thresholds, owner, canary population, maximum impact, and rollback condition must be set before release. A lower-cost model is not an improvement if useful-decision rate or calibration deteriorates.

## Reporting standard

Every evaluation report includes system and data versions, population, exclusions, baseline, metrics, uncertainty, failures, subgroup results, cost, reviewer disagreement, limitations, and recommended next action. Negative and null results remain part of the permanent evidence.

