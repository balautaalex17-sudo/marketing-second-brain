# Read-only closed loop v1 candidate

## Boundary

The original v0 orchestrator remains available only for fail-closed planning compatibility; its
DRAFT persistence path is retired. The v1 server-only orchestrator coordinates:

```text
authenticated Decision Context
→ hash-pinned Growth Diagnosis
→ governed Planner v2 proposal
→ immutable Experiment Ledger DRAFT persistence
```

It accepts a narrow Decision Context request, not a caller-supplied evidence bundle. Both
`EXPERIMENT_ANALYSIS` and `GROWTH_DIAGNOSIS` eligibility checks are mandatory. The server owns the
48-hour Context and 96-hour Professional freshness ceilings; a request cannot widen them. Before
persistence it re-reads authoritative Context and Diagnosis, then rechecks the Context's own hash,
tenant/business scope, Product snapshot and context,
Measurement snapshot, metric-definition versions, quality assessments, Professional release, route,
and Diagnosis identities. Persistence then requires an adapter that applies those exact pins as an
atomic write precondition and returns the matching precondition hash. No default non-conditional
writer is accepted. Planner v2 also verifies that its selected review, selected Planner v1
artifact, and Ledger draft all describe the same candidate.

The only permitted write is exact DRAFT persistence through an authenticated atomic adapter. No
production adapter is implemented or verified in this cycle. The result always records
`PENDING_HUMAN_REVIEW`, while the orchestrator has no transition, approval,
execution, provider mutation, spending, publishing, campaign-change, result-submission, or
lesson-promotion port. Human review of the draft happens outside this pipeline. A blocked plan
performs no Ledger write.

Every v1 result contains an immutable audit trace with:

- exact upstream artifact identities;
- Diagnosis status, bottleneck, supporting/counter evidence, unknowns, and rule trace;
- the selected v2 experiment review and uncertainty;
- evidence actually used by Diagnosis or the selected experiment, plus both source omissions and
  included-but-unused evidence;
- per-candidate eligibility and blocker codes;
- a SHA-256 trace hash linked into the final result hash.

Focused tests cover exact DRAFT persistence, all required stale/tampered identity classes, invalid
Decision Context hashes, freshness-policy widening, a pre-persistence Context race, a mismatched
atomic-precondition receipt, blocked
proposals, observability, and replay behavior. The replay test
changes one Product context hash and proves that the Decision Context, Diagnosis, Planner, Ledger,
audit-trace, and result hashes all change downstream.

## Evaluation

The five-mode v2 harness compares a fixed baseline, Professional Brain only, the full read-only
system, a human marketer, and human plus system across 60 real-world-style synthetic cases. Human
modes remain `PENDING_HUMAN_LABELS`; real business outcomes are `NOT_EXECUTED`.
