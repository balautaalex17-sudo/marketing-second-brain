# Risks, Open Questions, and Assumptions

## Evidence status

The product has not been implemented or validated. Unless linked to accepted evidence, strategy, scope, timelines, pricing, margin, moat, and performance statements are hypotheses or planning estimates.

## Major risks

| Risk | Why it matters | First mitigation or test |
| --- | --- | --- |
| Trying to serve every industry too early | Context and measurement differ; breadth can produce generic advice. | Select one launch category and define an expansion gate. |
| Building too many agents before measurement works | More modules amplify ambiguity without proving outcomes. | Use one orchestrator and typed modules after event contracts. |
| Unreliable attribution | The system may learn from the wrong cause. | Reconcile raw events and grade attribution quality. |
| Learning from random outcomes | Noise becomes policy and repeats waste. | Pre-register, quantify uncertainty, and require replication. |
| Overfitting to one account | Local success may harm other contexts. | Preserve applicability and validate across consenting accounts. |
| Model-generated generic strategies | Plausible advice may ignore economics or context. | Use reviewed playbooks, Product Brain facts, and evaluations. |
| High compute costs | Generation and analysis may erase margin. | Estimate and cap cost; prefer reproducible lower-cost modes. |
| Weak video quality | A video-first position fails if output does not earn attention or trust. | Expert creative review and matched outcome tests. |
| Customer reluctance to connect analytics | The system cannot diagnose or prove impact. | Progressive onboarding, least privilege, clear value, and manual fallback. |
| Platform API restrictions | Execution or measurement may be incomplete or revoked. | Capability adapters, policy monitoring, and manual workflows. |
| Privacy leakage | A single incident can harm customers and trust. | RLS, scoped retrieval, isolation tests, consent, and audit. |
| Copyright and licensing problems | Unauthorized ingestion creates legal and product risk. | Rights registry, licensed sources, and original playbooks. |
| Automated-spending risk | Bad decisions can create immediate financial harm. | Approval tiers, spend caps, monitoring, kill switches, and rollback. |
| Optimizing views rather than valuable customers | Activity can rise while the business deteriorates. | Use activation, retention, revenue, and contribution-margin metrics. |
| Weak product demand mistaken for weak marketing | More acquisition wastes money and obscures the real problem. | Product-versus-marketing diagnosis and demand tests. |
| Competitors copying visible features | UI and simple agents are weak defenses. | Build trustworthy evidence, integrations, and learning history. |
| No evidence that AI automation outperforms human-assisted marketing | The core value claim may fail. | Run ablations and live baseline comparisons. |

## Additional systemic risks

- data or identity mismatches across devices and integrations;
- delayed retention and refunds reversing early campaign winners;
- model or prompt regressions changing behavior silently;
- customer support and integration maintenance exceeding revenue;
- incorrect regulated or comparative claims;
- cross-account aggregation enabling re-identification;
- founder distribution being insufficient to acquire customers economically;
- a broad self-improving claim being made before causal proof exists.

## Main open questions

1. What is the first launch category?
2. What is the first paid platform?
3. What is the first organic platform?
4. What cross-account learning consent model is understandable and defensible?
5. What is the initial expert budget?
6. What minimum data is required before personalization influences action?
7. What attribution design is credible at expected customer volumes?
8. What autonomy limits apply by action, confidence, risk, and spend?
9. What is the initial performance benchmark?
10. What is the customer acquisition strategy for the app itself?

Each answer should be recorded in `../experience/DECISIONS.md` with evidence, alternatives, consequences, and a revisit trigger.

## Current planning assumptions

| Assumption | State | Validation action |
| --- | --- | --- |
| SaaS, web applications, educational products, mobile applications, and digital subscriptions are suitable early categories. | `HYPOTHESIS` | Compare demand, data access, cycle length, economics, and founder reach. |
| One paid and one organic integration can demonstrate the first useful loop. | `HYPOTHESIS` | Select a category, map events, and run a manual pilot. |
| Structured knowledge plus private context will outperform a generic LLM. | `HYPOTHESIS` | Run the A–D ablation ladder on held-out cases. |
| Experiment history linked to customer quality and profit can become a moat. | `HYPOTHESIS` | Test repeated-mistake reduction and transfer value over time. |
| A modular monolith is sufficient for the first closed loop. | Accepted architecture decision | Revisit only when observed scaling or reliability limits appear. |
| PostgreSQL can serve as the initial warehouse and truth store. | Accepted architecture decision | Measure volume, latency, and analytical workload before adding a warehouse. |
| The proposed pricing and 65–75% gross-margin range are viable. | `HYPOTHESIS` | Run willingness-to-pay pilots and measure fully loaded variable cost. |
| A credible private beta may take 10–16 months solo or 5–8 months with a focused small team. | Planning estimate | Re-estimate after the 30-day foundation and first closed loop. |
| Nexas Work can be an initial laboratory without narrowing the architecture. | `HYPOTHESIS` | Validate data access and require universal contracts in review. |

## Decisions that must precede implementation breadth

- launch category and primary job;
- outcome hierarchy and event definitions;
- baseline comparator;
- consent and tenant-isolation threat model;
- first source licenses and expert reviewers;
- initial channel pair;
- spend and approval levels;
- minimum evaluation thresholds.

## Risk-review cadence

Review this file when a major architecture or market decision changes, before production data ingestion, before any external spending, before cross-account learning, and before public performance claims. Move resolved questions into the decision log and add newly discovered risks rather than deleting historical context.

