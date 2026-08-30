# Experiment Ledger v0 State Machine

## States

```text
DRAFT
READY_FOR_REVIEW
APPROVED
SCHEDULED
RUNNING
PAUSED
STOPPED
COMPLETED
ANALYZED
LESSON_CANDIDATE
REJECTED
INVALIDATED
```

## Normal path

```text
DRAFT
→ READY_FOR_REVIEW
→ APPROVED
→ SCHEDULED
→ RUNNING
→ COMPLETED
→ ANALYZED
→ LESSON_CANDIDATE
```

A run may move from `RUNNING` to `PAUSED`, back to `RUNNING`, or to `STOPPED`. Both `STOPPED` and
`COMPLETED` may move to `ANALYZED` when result and analysis references exist.

## Allowed transitions

| From               | To                                                        |
| ------------------ | --------------------------------------------------------- |
| `DRAFT`            | `READY_FOR_REVIEW`, `REJECTED`, `INVALIDATED`             |
| `READY_FOR_REVIEW` | `DRAFT`, `APPROVED`, `REJECTED`, `INVALIDATED`            |
| `APPROVED`         | `SCHEDULED`, `REJECTED`, `INVALIDATED`                    |
| `SCHEDULED`        | `RUNNING`, `PAUSED`, `STOPPED`, `REJECTED`, `INVALIDATED` |
| `RUNNING`          | `PAUSED`, `STOPPED`, `COMPLETED`, `INVALIDATED`           |
| `PAUSED`           | `RUNNING`, `STOPPED`, `INVALIDATED`                       |
| `STOPPED`          | `ANALYZED`, `INVALIDATED`                                 |
| `COMPLETED`        | `ANALYZED`, `INVALIDATED`                                 |
| `ANALYZED`         | `LESSON_CANDIDATE`, `INVALIDATED`                         |
| `LESSON_CANDIDATE` | `INVALIDATED`                                             |
| `REJECTED`         | none                                                      |
| `INVALIDATED`      | none                                                      |

`INVALIDATED` remains reachable from every non-terminal evidence state because a later integrity
failure may invalidate an otherwise completed record. History remains preserved.

## Transition guards

- `APPROVED` requires an approval reference.
- `STOPPED` requires a pre-registered stop-condition reference.
- `ANALYZED` requires the referenced immutable, hash-valid result and analysis records, linked to the
  same experiment and to each other.
- `LESSON_CANDIDATE` requires the referenced immutable analysis and its exact scoped observation.
- Transitions must be chronological.
- `REJECTED` and `INVALIDATED` are terminal in v0.
- Every transition stores from/to state, actor, reason, evidence IDs and hashes, time, and policy
  version.

The state projection and its history are deeply frozen. Before transition, result submission, or
analysis, the complete history is replayed from `DRAFT`; every edge, timestamp, experiment ID, evidence
guard, and final projected state must reconcile. The previous projection is never mutated.

## PostgreSQL mapping

The persistence candidate stores the current experiment state only as a read projection. Every RPC
locks the experiment row, verifies the next edge and its evidence, appends one immutable transition,
then advances the projection in the same transaction. Direct projection updates and history changes
are denied, including for `service_role`; only the existing owner-authorized business-erasure
transaction may delete the history. Callers also send the state they read; a changed projection fails
with a retryable concurrency error instead of interpreting a stale command against a newer state.
Lifecycle timestamps more than five minutes ahead of the database clock are rejected.
