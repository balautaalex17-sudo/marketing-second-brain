# Lane G — CRO, Customer and User Research

## Status

`Marketing Core Lane G v0.2 Candidate` is a frozen, offline, source-control candidate. Its release state is `LANE_G_CANDIDATE`. It is not approved professional advice, an authorized database import, or production behavior.

Lane G answers:

> Why are users failing to progress, and what should we investigate or test next?

It does this by keeping acquisition, product, UX, trust, pricing, and measurement explanations alive until evidence distinguishes them.

## Evidence rule

The evidence hierarchy is purpose-aware:

```text
CONTROLLED BEHAVIORAL EVIDENCE
→ repeated observed behavior
→ moderated usability evidence
→ structured qualitative research
→ surveys
→ passive behavioral tools
→ anecdotal feedback
→ expert heuristic
```

The hierarchy does not make qualitative evidence inferior. It separates three questions:

| Question | Strong starting evidence | Main limit |
| --- | --- | --- |
| Why might users be failing? | Interviews, observed tasks, support/sales/review themes | Generates explanations; does not estimate prevalence or causality. |
| How many users or which segments are affected? | Valid funnel analytics, behavioral cohorts, defensible surveys | Estimates depend on denominators, sampling, event quality, and definitions. |
| Did a proposed change cause an outcome? | Valid controlled experiment or credible identification design | Applies to the tested population, treatment, outcome, and time window. |

## Research-method rules

Lane G contains 12 method records covering interviews, outcome-defined interviews, moderated and unmoderated task testing, surveys, session recordings, heatmaps, funnel analytics, support evidence, sales calls, language mining, and randomized experiments.

Every method declares:

- what it is best and weak for;
- sample requirements;
- common biases;
- execution notes;
- output type;
- causal strength;
- required follow-up.

Customer interviews prefer specific recent behavior over hypothetical predictions. Quotes remain contextual observations. Saturation records whether the team needs broad code coverage or deep meaning and never uses one universal interview count.

## Funnel-context rule

Do not transfer findings blindly across:

- ecommerce checkout, where payment, shipping, delivery, account, fraud, and total cost are central;
- lead-generation forms, where qualification and sales acceptance are downstream outcomes;
- SaaS signup, where time-to-value, activation quality, retention, consent, and retained revenue matter.

Shared mechanics such as labels, accessible errors, state preservation, and necessary fields may form hypotheses across contexts. Source-reported ecommerce abandonment percentages do not.

## Diagnostic sequence

```text
OBSERVE
→ VERIFY MEASUREMENT
→ SEGMENT AND LOCALIZE FRICTION
→ GATHER QUALITATIVE EVIDENCE
→ FORM COMPETING HYPOTHESES
→ PRIORITIZE
→ TEST WHEN SUPPORTED
→ MEASURE DOWNSTREAM EFFECT
→ RETAIN, QUALIFY, OR REJECT THE LESSON
```

Before recommending a test, ask:

1. Is there enough valid exposure for the intended effect?
2. Is tracking trustworthy?
3. Where exactly does progression change?
4. Did acquisition quality or population mix change?
5. Is the user confused, unconvinced, unable, or unwilling?
6. Is product value or pricing the bottleneck?
7. Which segment and product version are affected?
8. Which evidence supports and challenges the hypothesis?
9. Which primary metric should move?
10. Which guardrail and delayed outcomes must not worsen?

## Lane B reconciliation boundary

Lane G does not rewrite Lane B. Claims store possible links for later reconciliation, including:

- defaults and activation versus downstream value: `LB-CLM-B4-001` and `LB-CLM-B4-002`;
- registration timing and longer-run value: `LB-CLM-B4-003` through `LB-CLM-B4-005`;
- trial length and personalization limits: `LB-CLM-B4-006` through `LB-CLM-B4-008`;
- price presentation, comprehension, trust, and guardrails: `LB-CLM-B4-013` through `LB-CLM-B4-015`;
- sample sufficiency, causal validity, and significance: `LB-CLM-B1-001`, `LB-CLM-B1-003`, and `LB-CLM-B0-004`.

These are reconciliation pointers only. No Lane B record or hash was changed.

## Candidate inventory

| Artifact | Count |
| --- | ---: |
| Sources and original source notes | 32 / 32 |
| Claims and evidence records | 48 / 48 |
| Research methods | 12 |
| Diagnostic patterns | 14 |
| Anti-patterns | 12 |
| Relationships and counterevidence | 16 / 16 |
| Held-out scenarios | 24 |
| Retrieval tests | 10 |

All sources default to `REFERENCE_ONLY`: metadata and original summaries may be retained, while full text, embeddings, fine-tuning, and redistribution are disabled.

## Deterministic validation

Run:

```text
node scripts/validate-lane-g.mjs data/marketing-core-v0.2-candidate/lane-g
node --test tests/lane-g-validation.test.mjs
```

The validator checks unique IDs, references, exact locators, rights, memory states, evidence reciprocity, method completeness, diagnostic alternatives, mandatory anti-patterns, causal wording, held-out status, count gates, and manifest hashes. Negative fixtures deliberately break representative rules.

## Release boundary

The candidate still requires qualified customer-research/CRO review, scholarly integrity review of academic records, rights/legal review, legal-status freshness checks, authorized live retrieval evaluation, and release-owner approval. Production import remains false.
