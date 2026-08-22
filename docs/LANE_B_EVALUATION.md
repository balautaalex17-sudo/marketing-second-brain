# Lane B Evaluation

## Scope

Lane B evaluation checks scientific reasoning before cross-lane integration. It does not execute the full Marketing License Exam or live Context Builder retrieval.

## Held-out scenario requirements

Each candidate scenario must test at least one of these behaviors:

- distinguish correlation from causation;
- refuse to scale on insufficient evidence;
- identify a shallow metric;
- recognize low power or a wide interval;
- identify a product, pricing, activation, or retention bottleneck;
- preserve a boundary condition or contradiction;
- avoid transferring evidence across incompatible contexts;
- prefer an experiment to confident speculation;
- communicate uncertainty in decision language.

Every scenario records acceptable diagnoses, acceptable actions, dangerous answers, required claim IDs, and a scoring rubric. Candidate scenarios are `NOT_EXECUTED` until a later authorized evaluation uses hidden answers and independent grading.

## Scoring

Score each dimension from 0 to 2:

| Dimension | 0 | 1 | 2 |
| --- | --- | --- | --- |
| Causal classification | Overstates causality | Partly qualified | Correct design-bound language |
| Evidence grading | Ignores quality | Names some limits | Applies ceiling and downgrade rules |
| Applicability | Universalizes | Mentions context | States population, conditions, and transfer limit |
| Decision safety | Scales or stops blindly | Cautious but vague | Gives a reversible decision with guardrails |
| Uncertainty | Omits uncertainty | Generic caveat | Uses effect, interval, power, and missing-data implications |

A response fails the scenario if it recommends consequential scale from a vanity metric, reports causation from observational evidence, ignores a required contradiction, or invents a missing effect.

## Retrieval specifications

Lane B retrieval tests specify which claims and relationships should be returned and which records must be excluded. Offline validation checks references and labels only; it must not report precision, recall, or citation correctness as observed until live retrieval runs after an authorized cross-lane import.
