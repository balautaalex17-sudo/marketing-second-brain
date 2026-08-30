# Experiment Ledger v0 Synthetic Evaluation

`scenarios.json` is the frozen inventory for the required adversarial cases. The executable tests are
in `../../../tests/experiment-ledger/experiment-ledger-v0.test.ts`.

All scenarios are synthetic. They do not contain customer evidence and do not exercise a database,
external campaign, autonomous optimizer, or action adapter.

The separate rollback-only database candidate suite lives at
`../../../supabase/tests/010_experiment_ledger_persistence.test.sql`. Its SQL source covers RLS,
roles, immutability, transition guards, retries, uniqueness, pins, causal boundaries, local-only
lessons, foreign-key indexes, sample coherence, bounded future clocks, direct-RPC definition safety,
strict nested result/analysis/lesson/evidence shapes, business-first lock order, archived-business
write rejection, reviewer erasure, and complete evidence-graph business erasure. Its source contains
136 planned assertions. The separate two-session archive race harness is source-only and unexecuted. It remains
`NOT_EXECUTED` until run against a real migrated PostgreSQL database; the offline scenarios in this
directory remain database-free.

The evaluation covers randomized evidence, observational platform reporting, tracking failure, metric
drift, insufficient sample, guardrail harm, retention collapse, negative contribution margin, invalid
early stopping, duplicate result submission, context mismatch, wrong-experiment results, and lesson
overpromotion. Additional regression cases prove that before/after evidence is observational, simulation
is never causal, and missing guardrails block scaling review.
