# Lane E — Books, Frameworks, and Durable Marketing Models

## Status

`Marketing Core Lane E v0.2 Candidate` is frozen as `LANE_E_CANDIDATE`, version `0.2.0-candidate.1`. It is an offline framework and diagnostic layer, not a book-summary library, released playbook set, production import, or universal marketing doctrine.

Lane E answers:

> Which useful mental models apply to this marketing problem, and where do their limits begin?

## E0 — Knowledge-type methodology

| Type | Meaning | What it cannot imply |
| --- | --- | --- |
| `FACT` | A directly verified statement that is true in a declared scope and retains traceable verification. | An author claim, broad principle, or local result promoted by confidence. |
| `SCIENTIFIC_PRIOR` | An evidence-based starting expectation used before suitable local evidence arrives. | A guaranteed result or context-free intervention rule. |
| `FRAMEWORK` | A conceptual model that organizes variables, mechanisms, or choices. | Scientific validation of the complete model. |
| `HEURISTIC` | A fast, provisional decision shortcut useful under bounded uncertainty. | A law that should override contrary local evidence. |
| `PROCEDURAL_MODEL` | A sequence with inputs, branches, stop conditions, and a defined output. | Proof that following the sequence causes success. |
| `HYPOTHESIS` | A falsifiable but unverified explanation, prediction, or strategic option. | A fact, approved lesson, or production policy. |

Usefulness and scientific support are separate fields. Every framework records what it claims, assumptions, applicability, boundaries, do-not-use conditions, critiques, possible Lane B support and conflict, confidence, memory state, and review state. No source receives a stronger grade because its author is famous.

Scientific support uses only:

- `SUPPORTED`
- `PARTIALLY_SUPPORTED`
- `CONCEPTUAL`
- `CONTESTED`
- `INSUFFICIENT_EVIDENCE`

Lane E has no complete framework labeled `SUPPORTED`. Framework-level status is 6 partially supported, 7 conceptual, 3 contested, and 1 insufficient evidence. Atomic claims can be supported even when the full framework remains conceptual.

## Source and copyright boundary

The 23 sources are official author, publisher, institute, vendor-method, or academic metadata and explanation pages. Every source is `REFERENCE_ONLY`:

```text
store_metadata: true
store_original_summary: true
store_short_excerpt: false
store_full_text: false
store_embeddings: false
fine_tune: false
redistribute: false
```

Lane E stores one original, locator-backed note per source. It contains no book chapter, source body, transcript, excerpt, embedding input, or reconstructed chapter sequence.

## E1–E5 — Framework comparison matrix

| Framework | Best for | Weak for | Core assumptions | Scientific support | Conflicts with | Complements | Decision trigger |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `LE-FRM-001` Penetration-led brand growth | Established-category share and penetration diagnosis | Pre-demand startups or finite concentrated markets | Valid category denominator; product and retention are not binding | `PARTIALLY_SUPPORTED` | Narrow JTBD focus when generalized | Category Entry Points | Low penetration despite acceptable repeat and quality |
| `LE-FRM-002` Distinctive assets | Recognition, attribution, and identity continuity | Missing product value, demand, or availability | Stable cues can be measured and used consistently | `PARTIALLY_SUPPORTED` | Universal differentiation requirement | Category Entry Points | People notice communication but misattribute the brand |
| `LE-FRM-003` Category Entry Points | Buying-situation cue and mental-availability planning | Broken distribution, UX, onboarding, or retention | Category and recurring cues are measurable; the offer can deliver | `PARTIALLY_SUPPORTED` | One-word mental-slot doctrine | Distinctive assets and penetration diagnosis | The brand is recalled in too few relevant buying situations |
| `LE-FRM-004` Short/long balance | Portfolio design across immediate and durable effects | Unproven demand, very short runway, or missing long-run measures | Both horizons matter and can be measured separately | `CONTESTED` | Rapid short-window optimization | AARRR and strategy kernel | Last-click improves while future-demand signals weaken |
| `LE-FRM-005` Positioning decomposition | Buyer confusion about alternatives, value, and market context | Missing product value, reliability, retention, or economics | Real alternatives and value can be investigated | `CONCEPTUAL` | Distinctiveness-only and broad-penetration overreach | Mental position and strategy kernel | Buyers cannot explain why the product is preferable |
| `LE-FRM-006` Mental position ownership | Simple relative association in a crowded market | Multiple buying situations or complex choice | One credible association can aid retrieval | `CONCEPTUAL` | Category Entry Point portfolio | Positioning decomposition | A brand has no clear relative idea in buyer memory |
| `LE-FRM-007` Category design | Existing language repeatedly hides a consequential novel problem | Underfunded startups, understood categories, or unproven demand | Market education is affordable and the future state is deliverable | `INSUFFICIENT_EVIDENCE` | Existing-category positioning | Strategy kernel and Customer Development | Existing category context consistently blocks comprehension |
| `LE-FRM-008` Good Strategy kernel | Turning diagnosis into tradeoffs and coherent action | Generating domain evidence by itself | A material obstacle can be diagnosed and acted on | `CONCEPTUAL` | No direct doctrine conflict | Every diagnostic framework | Strategy is currently a list of goals or channels |
| `LE-FRM-009` JTBD forces of progress | Switching context, desired progress, and alternative discovery | Prevalence, market sizing, or causal estimation from interviews | Recent episodes are recallable and later validated | `CONCEPTUAL` | Broad penetration and behavior-only readings | Customer Development | Demographics or features do not explain switching |
| `LE-FRM-010` Customer Development | Search for a repeatable early business model | Stable operating-model execution | Assumptions are falsifiable and tests are safe and affordable | `PARTIALLY_SUPPORTED` | Premature broad brand doctrine | JTBD and Build-Measure-Learn | Customer, problem, channel, or revenue model is unverified |
| `LE-FRM-011` Build-Measure-Learn | Decision-linked learning under uncertainty | Unmeasured, unsafe, or long-latency outcomes forced into rapid cycles | Small tests can represent the mechanism and update belief | `PARTIALLY_SUPPORTED` | Long-horizon effects when reduced to short metrics | Customer Development | Work ships without stating what uncertainty it reduces |
| `LE-FRM-012` AARRR funnel | Lifecycle stage and leakage diagnosis | Output-to-input regeneration or multi-sided systems without adaptation | Valid product-specific events and cohorts exist | `CONCEPTUAL` | Growth loops as a system model | North Star inputs | The team cannot locate where progression degrades |
| `LE-FRM-013` Growth loops | Regenerative product, referral, content, sales, or paid systems | Purely linear acquisition | An output can measurably become a later input | `CONCEPTUAL` | Funnel-only representation | North Star and lifecycle metrics | One cohort appears to create or enable another |
| `LE-FRM-014` North Star metric | Aligning product strategy with value and controllable inputs | No repeat value, metric gaming, or diverse multi-sided systems | A stable recurring value event exists | `CONCEPTUAL` | Interview narrative when treated as sole truth | AARRR and growth loops | Teams optimize disconnected local metrics |
| `LE-FRM-015` Value-based pricing triad | Final synthesis of customer value, company economics, and alternatives | No demonstrated value or unapproved major change | Value and next-best alternatives can be estimated by segment | `PARTIALLY_SUPPORTED` | Stated acceptable range as final price | Van Westendorp and Gabor-Granger | Price is cost-plus or copied from competitors |
| `LE-FRM-016` Van Westendorp range | Early exploration of perceived price boundaries | Profit optimum, complex bundles, or causal demand | Clear offer, representative sample, useful stated thresholds | `CONTESTED` | Value-based final synthesis; Gabor-Granger as alternative | Pricing diagnosis | The plausible price range is unknown |
| `LE-FRM-017` Gabor-Granger curve | Comparing stated response across known price points | Multi-attribute tradeoffs or realized-demand proof | Clear offer, representative sample, suitable price grid | `CONTESTED` | Van Westendorp as alternative | Value-based pricing | A plausible range exists and specific points need comparison |

## E6 — Conflict synthesis

Lane E stores six `CONTRADICTS` relationships and three `ALTERNATIVE_MODEL` relationships. Retrieval should surface both sides when the decision touches:

- differentiation versus distinctiveness;
- narrow focus versus broad category penetration;
- rapid performance optimization versus durable demand building;
- customer-stated explanations versus observed behavior;
- one-way funnels versus regenerative loops;
- existing-category positioning versus new-category design;
- an open-ended price range versus a predefined price-response curve;
- stated price perception versus value, economics, and alternatives.

The resolution rule is contextual: compare objective, assumptions, boundaries, evidence strength, business maturity, and the result that would reverse the choice. When evidence cannot distinguish important alternatives, return `INSUFFICIENT_EVIDENCE` and request the smallest discriminating test.

## Procedural models

| Procedure | Main output |
| --- | --- |
| `POSITIONING_DIAGNOSIS` | Ranked positioning failure, market context, competing explanation, and bounded test. |
| `CATEGORY_DEMAND_DIAGNOSIS` | Penetration, loyalty, availability, product, and measurement bottleneck ranking. |
| `SEGMENT_SELECTION` | Narrow, broad, or staged segment choice with expansion trigger. |
| `MESSAGE_MARKET_FIT` | Comprehension, relevance, credibility, attribution, or behavior failure class. |
| `BRAND_VS_PERFORMANCE_BALANCE` | Context-specific portfolio across mechanisms and horizons. |
| `CUSTOMER_PROBLEM_DIAGNOSIS` | Problem and switching hypotheses plus the evidence type needed. |
| `ACQUISITION_BOTTLENECK_CLASSIFICATION` | Decision on acquisition, positioning, product, retention, monetization, economics, or measurement. |
| `GROWTH_MODEL_SELECTION` | Funnel, loop, linked, or hybrid model with required rates. |
| `EXPERIMENT_LEARNING_DIAGNOSIS` | Decision-linked experiment brief or evidence-based refusal. |
| `PRICING_DIAGNOSIS` | Price range and test with value, economics, alternatives, method limits, and approval state. |
| `STRATEGY_COHERENCE_CHECK` | Diagnosis, guiding policy, coherent actions, competing model, and review trigger. |

These are diagnostic procedures, not execution playbooks. Detailed customer interview, usability, survey, session, funnel, and CRO execution belongs to Lane G.

## E7 — Evaluation and validation

The candidate includes 18 held-out scenarios and 8 retrieval specifications. They test whether the system selects a context-fitting model instead of the most famous one, preserves disagreements, refuses premature acquisition or category creation, separates stated preference from behavior, and avoids treating survey prices as facts.

Run:

```text
node scripts/validate-lane-e.mjs data/marketing-core-v0.2-candidate/lane-e
node --test tests/lane-e-validation.test.mjs
```

The validator checks unique IDs, source and cross-record references, Lane B pointer validity, reference-only rights, framework types, assumptions, boundaries, do-not-use conditions, procedure traceability, held-out state, allowed scientific statuses, unsupported FACT promotion, conflict preservation, target count ranges, and manifest reproducibility.

Offline reference validation does not measure live retrieval precision, answer quality, or framework effectiveness. Those checks require later authorized cross-lane integration and independent grading.

## Release boundary

Lane E does not modify Lanes A, B, C, or G; Marketing Core v0.1; the shared release manifest; production data; global playbooks; or global project state. Possible Lane B links remain reconciliation pointers. Lane C cases remain contextual examples. Lane G remains the detailed customer and CRO evidence layer.

Human expert, scholarly integrity, rights/legal, live retrieval, cross-lane, and release-owner review remain required before import or production use.
