# Experimentation and Causal Learning

## Closed loop

```text
Professional knowledge
→ product diagnosis
→ research
→ measurable hypothesis
→ creative or campaign
→ controlled execution
→ real-world result
→ causal analysis
→ contextual lesson
→ next experiment
```

Models propose hypotheses and explain analyses. Real evidence determines whether a hypothesis receives support, remains uncertain, or is rejected.

## Before testing

Pre-register the following before exposure begins:

- falsifiable hypothesis;
- rationale and supporting evidence;
- expected effect and direction;
- pre-test confidence;
- control or baseline;
- treatment;
- changed variables;
- intended population and context;
- cost and budget cap;
- primary metric and guardrails;
- minimum run conditions where meaningful;
- stopping rule;
- disconfirmation condition.

The pre-test record becomes immutable at launch. Corrections or protocol changes are appended with timestamps so hindsight cannot rewrite the original prediction.

## After testing

Store:

- actual result;
- sample size and exposure;
- uncertainty and interval estimates where appropriate;
- missing or invalid data;
- confounders and concurrent changes;
- delayed conversions;
- retention and revenue outcomes;
- channel and product costs;
- attribution quality;
- causal confidence;
- applicability limits;
- replication recommendation.

The result record links to raw events, campaign versions, creative variables, model and prompt versions, and the original pre-registration.

## Exploration policy

An initial planning policy is:

```text
70–80% exploitation
20–30% exploration
```

Exploitation applies supported actions in comparable contexts. Exploration tests uncertain but valuable alternatives. The exact split is a policy hypothesis and may change by account maturity, budget, risk tolerance, and information value. Low-data accounts may need more learning; constrained accounts may need safer exploitation.

## Causal standards

- Correlation must not be described as causation.
- Randomized or well-matched controls are preferred when practical and ethical.
- Organic experiments are noisier than paid controlled tests because distribution, timing, audience composition, and platform recommendation vary.
- One viral post is not sufficient evidence of a repeatable mechanism.
- Repeated matched tests are preferable to uncontrolled before-and-after comparisons.
- Attribution quality must be reported separately from outcome size.
- Delayed activation, retention, refunds, and revenue can reverse an early winner.
- Multiple changed variables reduce the precision of the lesson and must be disclosed.

## Attribution-quality ladder

| Level | Meaning | Permitted conclusion |
| --- | --- | --- |
| Low | Incomplete tracking or major uncontrolled differences. | Observation only; do not select a causal winner. |
| Moderate | Consistent event tracking with plausible comparison but known confounders. | Directional local lesson candidate. |
| High | Credible control or matched design, stable instrumentation, adequate exposure, and reconciled outcomes. | Causal local lesson with stated uncertainty. |

No level removes the need to state context and applicability.

## Selecting experiments

Rank candidates by:

- expected business value;
- information gain;
- confidence and evidence gap;
- cost and time to learn;
- reversibility;
- downside and reputational risk;
- downstream measurability;
- strategic importance;
- approval status.

Prefer the smallest test that can distinguish important alternatives. Do not scale activity when activation, retention, contribution margin, or measurement quality is failing.

## Learning output

An experiment normally creates an `OBSERVATION` and possibly a `LOCAL_LESSON` candidate. Promotion depends on replication and applicability evidence. The Causal Analyst may instead recommend more data, a redesigned test, or rejection. The Memory Curator records the result without exposing private tenant evidence or turning one account’s pattern into global behavior.

