# Experiment Ledger v0 Synthetic Evaluation

`scenarios.json` is the frozen inventory for the required adversarial cases. The executable tests are
in `../../../tests/experiment-ledger/experiment-ledger-v0.test.ts`.

All scenarios are synthetic. They do not contain customer evidence and do not exercise a database,
external campaign, autonomous optimizer, or action adapter.

The evaluation covers randomized evidence, observational platform reporting, tracking failure, metric
drift, insufficient sample, guardrail harm, retention collapse, negative contribution margin, invalid
early stopping, duplicate result submission, context mismatch, wrong-experiment results, and lesson
overpromotion. Additional regression cases prove that before/after evidence is observational, simulation
is never causal, and missing guardrails block scaling review.
