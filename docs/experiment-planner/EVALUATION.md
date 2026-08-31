# Experiment Planner v0 Synthetic Evaluation

## Result

| Check | Result |
| --- | --- |
| Focused authored tests | 10/10 pass |
| Ready-plan Ledger parse | Pass |
| Repeated-input determinism | Pass |
| Candidate-order invariance | Pass |
| Sparse candidate block | Pass |
| Stale Context block | Pass |
| Stale or expired knowledge block | Pass |
| Contradictory evidence block | Pass |
| Unsupported evidence block | Pass |
| Blocked diagnosis propagation | Pass |
| Ambiguous top-candidate block | Pass |
| Unknown planner field rejection | Pass |
| Action, spend, publish, campaign, and lesson authority | All fixed false |

## Interpretation

These tests show contract consistency and deterministic fail-closed behavior on authored synthetic
cases. They do not show that the selected blueprint is the best real-world test, that declared
knowledge semantically supports its prose, that sample-size thresholds are statistically
appropriate, or that the policy improves business outcomes.

The planner deliberately accepts only candidate blueprints whose complete field-level support has
already been declared by an upstream governed process. It verifies the referenced records and
hashes, but it does not synthesize a free-form experiment or use a model to judge semantic
entailment. Human review remains required. Autonomous candidate synthesis is an open capability and
must not be inferred from this v0 result.

## Unexecuted evidence

- expert grading of plans against blinded alternatives;
- live authenticated Decision Context and Growth Diagnosis calls;
- Experiment Ledger database persistence;
- statistical power or sample-size estimation;
- provider, campaign, publication, or spend execution;
- customer evidence and outcome calibration;
- shadow or canary evaluation;
- any local, industry, or global lesson promotion.

The source candidate must remain advisory-only until those separate gates are explicitly designed,
authorized, and verified.
