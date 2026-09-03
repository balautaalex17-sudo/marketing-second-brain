# Read-only closed loop v1 verification

Date: 2026-09-03

## Verdict

The Decision Context to Diagnosis to Planner v2 to Ledger DRAFT path is now one hash-linked,
server-only pipeline. It is a verified decision-to-draft loop, not an experiment execution or
learning loop.

## Implemented

- Authoritative server-side Decision Context input only; client-supplied bundles are rejected by the
  strict input contract.
- Full Decision Context hash and Diagnosis integrity verification.
- Server-owned 48-hour Context and 96-hour Professional freshness ceilings; missing or future-dated
  Professional freshness evidence fails closed.
- Exact tenant, business, Product, Measurement, metric-version, quality-assessment, Professional,
  route, and Diagnosis pin comparison.
- Planner v2 selection fix so the selected candidate, selected v1 plan, and Ledger draft cannot
  silently diverge after a v2-only gate excludes the v1 favorite.
- Exact immutable DRAFT verification before and after persistence.
- Authoritative Context and Diagnosis are re-read immediately before DRAFT persistence; any change
  aborts the write.
- Persistence has no non-conditional default. An injected authenticated adapter must apply the exact
  evidence and Diagnosis pins atomically with the DRAFT insert and return the matching precondition
  hash; a missing or mismatched receipt fails closed.
- Legacy v0 DRAFT persistence is retired. Its compatibility orchestrator cannot call either a
  default writer or an injected legacy writer; v1 is the only persistence-capable loop contract.
- Immutable audit trace for Diagnosis rationale, experiment rationale, evidence used, evidence
  omitted or included-but-unused, and candidate blockers.
- Planner review fields are pinned to the candidate and Diagnosis, gate claims are checked against
  Context evidence, and ordinal cost now contributes to ranking.
- Best-effort privacy-safe operational reporting for created, blocked, and persistence-failed drafts.
- Explicit pending human review and fixed false values for action, spend, publish, campaign,
  execution, and lesson-promotion authority.

## Verification executed

| Check                                    | Result                           |
| ---------------------------------------- | -------------------------------- |
| Planner/closed-loop focused tests        | PASS, 36 tests                   |
| Required stale/tampered pin classes      | PASS                             |
| One-input replay hash cascade            | PASS                             |
| TypeScript                               | PASS before documentation update |
| Live customer evidence                   | NOT USED                         |
| Ledger database persistence              | ATOMIC ADAPTER SIMULATED; PRODUCTION ADAPTER NOT IMPLEMENTED |
| Experiment execution                     | DISABLED                         |
| Human review                             | PENDING                          |

## Boundary

This pipeline stops at a reviewable Ledger DRAFT. It does not approve, launch, expose users, spend,
publish, ingest outcomes, infer causal effects, promote lessons, or update global memory. Those
capabilities cannot be inferred from a passing decision-to-draft test.
