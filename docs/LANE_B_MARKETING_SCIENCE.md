# Lane B Marketing Science

## Purpose

Lane B supplies scientific priors for marketing diagnosis and experimentation. It distinguishes what was observed from what was caused, states where a result applies, preserves counterevidence, and returns `INSUFFICIENT_EVIDENCE` when a decision would outrun the evidence.

Lane B is a `LANE_B_CANDIDATE`. It does not approve a global playbook, import production records, or change Marketing Core v0.1.

## Evidence hierarchy

Use the strongest design that answers the exact decision question, then downgrade for flaws and transfer limits.

```text
meta-analysis or systematic review
→ replicated field evidence
→ strong field experiment
→ strong quasi-experiment
→ longitudinal evidence
→ observational evidence
→ survey
→ conceptual or expert opinion
```

A meta-analysis does not inherit high confidence from its label. Record the included-study quality, heterogeneity, publication-bias assessment, date range, populations, outcomes, and limitations. A meta-analysis of weak or incompatible studies may receive a lower grade than one strong field experiment that matches the decision context.

## Evidence-grade rubric

| Grade | Typical evidence | Maximum confidence | Required interpretation |
| --- | --- | ---: | --- |
| `A1_SYNTHESIZED_CAUSAL` | High-quality systematic review or meta-analysis of credible causal designs | 0.90 | Causal only for the synthesized populations, interventions, comparators, and outcomes. |
| `A2_REPLICATED_FIELD` | Consistent independent or multi-setting field experiments | 0.88 | Causal within tested settings; transfer still needs a context match. |
| `B1_STRONG_FIELD_EXPERIMENT` | Well-powered randomized field experiment with stable instrumentation | 0.80 | Contextual causal conclusion with uncertainty and outcome window. |
| `B1_STRONG_CONTROLLED_EXPERIMENT` | Randomized controlled consumer experiment outside a natural field setting | 0.80 | Contextual mechanism conclusion only; reduce actual confidence sharply for behavioral, market, channel, and time-period transfer. |
| `B2_STRONG_QUASI_EXPERIMENT` | Credible natural experiment, regression discontinuity, difference-in-differences, instrumental variable, or synthetic control | 0.70 | “Estimated causal effect” only when identification assumptions and diagnostics are recorded. |
| `C1_LONGITUDINAL` | Repeated measurements with temporal ordering but no credible intervention assignment | 0.60 | Directional or predictive; residual confounding remains. |
| `C2_OBSERVATIONAL` | Cross-sectional, cohort, panel, or large behavioral association | 0.45 | Associational language only. |
| `D1_SURVEY` | Stated preference, recall, awareness, or intention survey | 0.35 | Descriptive of answers; do not equate intention with behavior. |
| `E1_CONCEPTUAL_OPINION` | Framework, expert practice, or conceptual argument | 0.25 | Definition or hypothesis only. |
| `U_INSUFFICIENT` | Missing methods, unverifiable results, incompatible context, critical bias, or unresolved correction status | 0.20 | Refuse the stronger conclusion and specify the next evidence needed. |

The confidence value must never exceed the grade ceiling. It should be lower when any downgrade rule applies.

## Confidence-ceiling rules

Downgrade at least one grade level or lower the numeric ceiling when any of these materially affect the decision:

- high or serious risk of bias;
- confidence intervals include both no meaningful benefit and meaningful harm;
- low statistical power or small effective sample size;
- selective reporting, multiple testing, optional stopping, or unregistered outcomes;
- substantial unexplained heterogeneity;
- publication bias or missing null results;
- intervention, population, market, channel, product, or outcome mismatch;
- novelty effects or an outcome window too short for retention or margin;
- conflicts of interest that plausibly affect design or reporting;
- correction, expression-of-concern, or retraction status not resolved.

For a high-impact claim, unknown correction or retraction status sets the ceiling to `0.20` and prevents approval. A verified retraction normally moves the affected claim to `REJECTED`, unless the record is deliberately retained as historical negative knowledge.

## Causal-language rubric

| Label | Permitted language | Minimum evidence |
| --- | --- | --- |
| `CAUSAL_REPLICATED` | “causes,” “increases,” or “reduces,” with population and outcome stated | Replicated credible causal evidence with material conflicts resolved. |
| `CAUSAL_CONTEXTUAL` | “In this randomized field setting, the treatment increased…” | One credible randomized field experiment; no universal transfer. |
| `CAUSAL_ESTIMATE_ASSUMPTION_BOUND` | “Estimated to cause, if the stated identification assumptions hold…” | Strong quasi-experiment with diagnostics, placebo or robustness checks, and assumptions recorded. |
| `ASSOCIATIONAL` | “was associated with,” “predicted,” or “co-varied with” | Longitudinal or observational evidence. |
| `DESCRIPTIVE` | “respondents reported” or “the study observed” | Survey, descriptive study, or source description. |
| `INSUFFICIENT_EVIDENCE` | “The available evidence cannot determine whether…” | Evidence is missing, critically biased, imprecise, or incompatible. |

Never use statistical significance as a synonym for importance, probability that a hypothesis is true, effect size, or replication. A null result is not proof of no effect; interpret its interval and the smallest decision-relevant effect.

## Effect and uncertainty rules

- Record the estimand: population, treatment, comparator, outcome, and time window.
- Record the effect unit exactly, such as percentage points, percent lift, elasticity, odds ratio, hazard ratio, or currency per customer.
- Do not mix percentage points with percent change.
- Store the confidence interval, standard error, credible interval, or a clear `NOT_REPORTED` value.
- Distinguish statistical uncertainty from attribution quality and external validity.
- Treat subgroup effects as exploratory unless pre-specified or independently replicated.
- Do not average incompatible outcomes merely to obtain one number.

## Correction and retraction check

For every academic source:

1. Normalize and resolve the DOI.
2. Compare title, authors, venue, and publication date with Crossref metadata.
3. Inspect Crossref relationships and Crossmark or the publisher page for corrections, retractions, expressions of concern, or updates.
4. Search the exact DOI with `correction`, `retraction`, and `expression of concern`.
5. Check whether a newer review materially supersedes the finding.
6. Record status and check date. Use `UNKNOWN` instead of assuming no notice exists.
7. Recheck all high-impact sources before later release approval.

`NO_NOTICE_FOUND` means no notice was found in the recorded checks. It is not a guarantee that no undiscovered issue exists.

## Methodology checklist

Before approving a candidate claim, verify:

- one assertion only;
- research question and estimand are explicit;
- design and assignment mechanism are identifiable;
- sample, population, market, and exclusions are recorded;
- result has an exact locator;
- effect size and uncertainty use compatible units;
- confounding, selection, survivorship, and measurement bias are assessed;
- multiple testing and stopping behavior are assessed;
- applicability, conditions, exceptions, and outcome window are recorded;
- supporting and contradicting evidence both resolve;
- correction, retraction, rights, and verification status are present;
- confidence does not exceed its ceiling;
- language matches causal strength;
- a high-impact claim has a completed counterevidence search;
- `INSUFFICIENT_EVIDENCE` is used when any approval-critical input is missing.

## Operational decision rule

Research evidence supplies a prior, not a guaranteed result for a new business. Prefer a small, pre-registered local experiment when transfer is uncertain. Do not scale acquisition when activation, retention, contribution margin, attribution quality, or sample sufficiency remains unresolved.
