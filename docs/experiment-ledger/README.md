# Experiment Ledger v0

## Status

Experiment Ledger v0 began as an offline, deterministic contract package. It defines immutable
experiment records, legal lifecycle transitions, result integrity checks, conservative causal
classification, local lesson promotion, and advisory next decisions. A PostgreSQL persistence
candidate now maps that contract to tenant/business-scoped tables and narrow authenticated RPCs.

The persistence candidate is source-complete but has not been executed against a local or hosted
database in this track. It does not add UI, campaign execution, autonomous optimization,
cross-business learning, or action authority. Every recommended next decision remains
`advisory_only: true` and `action_authorized: false`.

The implementation lives in `../../lib/experiment-ledger/v0/`. Synthetic verification lives in
`../../tests/experiment-ledger/`, and the evaluation inventory lives in
`../../evaluation/experiment-ledger/v0/`.

## Documents

- [Contract](v0-contract.md)
- [State machine](state-machine.md)
- [Persistence candidate](persistence-candidate.md)

## Reconciliation boundary

Development uses a generic, hash-pinned diagnosis reference. The branch must not merge until Growth
Diagnostician v0 is reconciled and the generic reference can be mapped without weakening diagnosis
scope, ownership, or hash verification.
