# Business Model and Profitability

## Planning status

All prices, usage mixes, cost assumptions, margins, conversion expectations, and packaging in this document are **planning hypotheses**. They require customer research, willingness-to-pay tests, cost measurement, and cohort economics before being treated as operating facts.

## Provisional pricing hypothesis

| Plan | Indicative price |
| --- | --- |
| Free audit | €0 |
| Launch | €79–149/month |
| Growth | €249–399/month |
| Scale | €599–999/month |
| Agency | €1,500+/month |
| Enterprise | Custom |

Advertising spend remains separate. Plans should make usage, channel access, render limits, approvals, and overage rules understandable before a customer incurs cost.

## Packaging hypothesis

- **Free audit:** limited diagnosis that demonstrates reasoning without requiring broad account access.
- **Launch:** Product Brain, planning, manual experiments, and constrained creative usage.
- **Growth:** recurring experimentation, a limited channel set, stronger measurement, and more creative variants.
- **Scale:** higher usage, paid and organic coordination, approval workflows, and advanced learning.
- **Agency:** multiple client workspaces, roles, review, reporting, and strict tenant separation.
- **Enterprise:** negotiated security, data, governance, support, and volume requirements.

These descriptions are hypotheses and do not commit the roadmap to all features at launch.

## Video-generation mix hypothesis

```text
65–75% code-generated motion graphics and asset composition
15–25% hybrid videos
5–10% fully generative premium videos
```

This mix is intended to control cost, increase brand consistency, and make variables reproducible. It must be measured against creative quality and campaign outcomes; a cheaper render is not valuable if it reduces useful performance.

## Gross-margin target hypothesis

```text
Approximately 65–75%, subject to usage and acquisition economics
```

Gross margin should include model inference, image and video generation, rendering, storage, bandwidth, workflow execution, data providers, customer-specific infrastructure, payment costs, and variable human review or support directly required to deliver the plan.

## Unit-economics model

At minimum, track by plan and cohort:

```text
recognized subscription revenue
− refunds and payment costs
− AI and media generation
− rendering, storage, and bandwidth
− workflow and integration usage
− variable support and review
= gross profit
```

Separately track customer acquisition cost, sales cost, onboarding effort, churn, expansion, retained gross profit, and payback period. Campaign spend belongs to the customer but can still create support, dispute, and liability costs for the product.

## Major profitability risks

- generative-video costs;
- wasted renders;
- customer acquisition cost;
- churn;
- support burden;
- integration maintenance;
- attribution disputes;
- campaign losses;
- platform-policy changes.

Additional risks include low utilization after onboarding, model-price changes, agency complexity, free-audit abuse, refund behavior, data-provider fees, and human-review requirements.

## Cost controls

- estimate cost before generation or external action;
- use template and asset reuse when rights and tenant scope allow;
- preview low-cost drafts before premium renders;
- cache only tenant-safe and version-correct outputs;
- detect duplicate jobs and retries through idempotency;
- cap plan usage and make overages explicit;
- route expensive modes by expected value, not novelty;
- measure cost per useful decision and cost per validated experiment;
- stop campaigns and renders when instrumentation or guardrails fail.

## Pricing validation plan

1. Interview target businesses about current marketing cost, team gaps, and risk tolerance.
2. Test the free audit as an acquisition and qualification mechanism.
3. Offer manually delivered pilot packages with explicit limits.
4. Measure delivery cost, time-to-value, activation, retention, and willingness to expand.
5. Compare pricing by value and usage without hiding model or ad spend.
6. Revise plan boundaries before automation makes unit economics harder to see.

## Profitability decision rule

Do not scale customer acquisition solely because subscription revenue grows. Scale when retained gross profit and support burden suggest a credible payback, customer outcomes remain sound, and attribution is good enough to distinguish value from novelty.

