# Product and Growth Diagnosis

## Central promise

> The AI grows the product as far as marketing can realistically take it, then identifies what is preventing further growth and recommends what should be fixed.

Diagnosis is a ranked set of testable explanations, not a confident-sounding label. It must connect funnel evidence, customer quality, economics, and product behavior before recommending more acquisition.

## Bottleneck map

| Layer | Possible issue |
| --- | --- |
| Market | Weak demand or insufficient market size. |
| Product | Weak value or product-market fit. |
| Positioning | Customers do not understand why it matters. |
| Offer | Weak pricing, trial, package, or promise. |
| Acquisition | Wrong channel, audience, targeting, or creative. |
| Landing page | Traffic does not convert. |
| Onboarding | Users do not reach value. |
| Activation | Users do not complete the meaningful first action. |
| Retention | Users do not return. |
| Monetization | Users engage but do not pay. |
| Economics | CAC exceeds customer value. |

## Required diagnosis record

Every diagnosis must include:

- primary hypothesis;
- confidence;
- supporting evidence;
- alternative explanations;
- missing evidence;
- confirmation experiment;
- expected cost;
- success condition;
- stopping condition;
- what not to do yet.

The record also identifies the business and product version, time window, segment, channel, event definitions, source versions, analyst or model version, and review owner.

## Diagnostic method

1. **Confirm the objective.** A business seeking profit, learning, adoption, or awareness has different bottlenecks.
2. **Verify instrumentation.** Broken or changing events can imitate a funnel problem.
3. **Segment the funnel.** Aggregate averages can hide channel, audience, geography, device, cohort, or offer differences.
4. **Locate the largest economically meaningful loss.** Volume alone is not enough; consider value and ability to intervene.
5. **Generate competing explanations.** Include measurement error and external changes.
6. **Use prior experiments and customer evidence.** Prefer comparable local evidence over generic advice.
7. **Design the least expensive discriminating test.** The test should separate important explanations, not merely create activity.
8. **Escalate when the likely fix is consequential.** Pricing, product, regulated claims, or major spend need human approval.

## Product-versus-marketing decision

Marketing is more likely the immediate bottleneck when qualified traffic is scarce but activated, retained, and paying cohorts have sound economics. Product or funnel work is more likely the immediate bottleneck when acquisition succeeds but users do not understand value, activate, retain, pay, or create contribution margin.

These are hypotheses, not universal thresholds. Channel mix, sales cycle, market size, seasonality, cohort maturity, and measurement quality may change the interpretation.

## Example diagnosis shape

```json
{
  "primary_hypothesis": "The onboarding sequence delays the activation event for mobile visitors.",
  "confidence": 0.62,
  "supporting_evidence": ["cohort_2026_08_mobile", "session_review_42"],
  "alternative_explanations": ["low-intent paid audience", "mobile event undercount"],
  "confirmation_experiment": "Shorten onboarding for a randomized mobile cohort after validating event parity.",
  "expected_cost_eur": 600,
  "success_condition": "Higher activation with no material retention or refund decline.",
  "stopping_condition": "Tracking mismatch, guardrail harm, or approved exposure cap reached.",
  "what_not_to_do_yet": "Do not increase acquisition spend."
}
```

The numbers and evidence identifiers above are illustrative, not benchmarks or project facts.

## Preventing premature action

Do not recommend more content, spend, redesign, or features merely because those actions are available. If the attribution chain is unreliable, fix measurement first. If retention is weak, test the reason before scaling acquisition. If demand is uncertain, validate the audience and problem before optimizing small page details.

## Learning output

The diagnosis, chosen test, rejected alternatives, result, causal review, and updated bottleneck remain linked. This history lets the system reduce repeated mistakes and distinguish a persistent product limitation from a temporary marketing execution failure.

