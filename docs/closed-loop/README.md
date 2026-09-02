# Read-only closed loop v0

## Boundary

The server-only orchestrator coordinates:

```text
authenticated Decision Context
→ hash-pinned Growth Diagnosis
→ governed Planner v1 proposal
→ immutable Experiment Ledger DRAFT persistence
```

It accepts a narrow Decision Context request, not a caller-supplied evidence bundle. Both
`EXPERIMENT_ANALYSIS` and `GROWTH_DIAGNOSIS` eligibility checks are mandatory. Before persistence it
rechecks tenant/business scope and the Product, Measurement, Professional, route, Decision Context,
and diagnosis hashes.

The only write is exact DRAFT persistence through the existing authenticated Ledger service. The
orchestrator has no transition, approval, execution, provider mutation, spending, publishing,
campaign-change, result-submission, or lesson-promotion port. A blocked plan performs no Ledger write.

Focused tests cover exact DRAFT persistence, metric-pin blocking, cross-bundle diagnosis rejection,
changed persistence receipts, and rejection of client-supplied Decision Context.

## Evaluation

The four-mode harness compares a fixed baseline, the v0 evidence system, the full v1 read-only
system, and a human-assisted mode. The full system outperforms the fixed baseline only on the current
synthetic deterministic fixtures. Human-assisted evaluation is `PENDING_HUMAN_LABELS`; real business
outcomes are `NOT_EXECUTED`.
