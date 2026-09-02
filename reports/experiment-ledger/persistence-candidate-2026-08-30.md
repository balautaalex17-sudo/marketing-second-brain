# Experiment Ledger v0 Persistence Candidate Report

**Date:** 2026-08-30
**Status:** SUPERSEDED BY NONPRODUCTION STAGING VERIFICATION; CONCURRENCY OPEN

This dated source-candidate report was superseded on 2026-08-31. The migration applied to authorized
nonproduction PostgreSQL 17 staging, pgTAP passed 136/136, generated types matched exactly, and RLS,
append-only, erasure, and rollback-empty checks passed. The two-session archive/write harness remains
unexecuted. See
[`STAGING_CLOSED_LOOP_FOUNDATION_2026-08-31.md`](../release/STAGING_CLOSED_LOOP_FOUNDATION_2026-08-31.md).

## Delivered source

- One forward PostgreSQL migration with six tenant/business-scoped RLS tables.
- Four narrow authenticated write RPCs for immutable definition creation, lifecycle transition,
  atomic result/analysis/observation recording, and local lesson promotion.
- A server-only repository/service adapter that runs the existing pure contract before calling those
  RPCs and derives the actor from the authenticated session.
- Immutable-row and protected-projection triggers compatible with the existing owner-only business
  erasure authorization.
- A rollback-only 136-assertion pgTAP suite and deterministic static integration coverage.
- Database-side fail-closed validation for direct definition RPCs, shared with causal classification.
- Strict database shape validation for transition evidence, results, analyses, and initial lessons.
- Reviewer identity stored only in an erasable transition foreign key, with no projected JSON copy.
- Business-first row locks that serialize Ledger writes against archive and erasure updates.

## Preserved boundaries

- No campaign, message, spend, publish, connector, optimizer, or deployment path.
- Exposure remains `action_authorized: false`; budget remains `spend_authorized: false`.
- Analysis remains advisory and cannot claim a causal or causal-commercial effect.
- Lessons remain in one business and stop at `REPLICATED_LOCAL_LESSON`.
- Same-tenant access without explicit business membership remains denied.
- Archived businesses cannot transition experiments, record result/analysis evidence, or promote lessons.

## Evidence state

| Evidence                              | State                                                            |
| ------------------------------------- | ---------------------------------------------------------------- |
| Migration/RLS/RPC/trigger source      | Complete                                                         |
| Static contract checks                | Passed: 15 tests in 1 Vitest file                                |
| Existing offline Ledger suite         | Passed: 35 tests in 1 Vitest file                                |
| Authenticated persistence service     | Passed: 8 tests in 1 Vitest file                                 |
| Combined focused Vitest run           | Passed: 58/58 tests in 3 files                                   |
| TypeScript typecheck                  | Passed                                                           |
| ESLint                                | Passed with zero warnings                                        |
| Prettier check                        | Passed                                                           |
| Documentation validation              | Passed for 40 required files                                     |
| Git whitespace/error check            | Passed                                                           |
| pgTAP on PostgreSQL                   | Passed 136/136 on authorized nonproduction staging               |
| Concurrent multi-session retry test   | Not executed; uniqueness and row-lock source only                |
| Archive-vs-write two-session harness  | Source complete; not executed because `psql` is unavailable      |
| Generated types                        | Exact live-schema match                                          |
| Authenticated API/browser flow        | Not implemented or executed                                      |
| Deployment or external actions        | Not authorized and not executed                                  |

## Residual risks

- PostgreSQL syntax, trigger behavior, grants, and erasure compatibility require a real migration and
  pgTAP run before staging acceptance.
- Business-first lock ordering has deterministic source coverage, but the two-session timing harness
  must run against a disposable migrated database before concurrency behavior is called verified.
- The database preserves caller-supplied TypeScript canonical hashes, checks their format, and compares
  immutable payloads and pins exactly. It does not recompute or cryptographically verify the TypeScript
  canonical hashing algorithm.
- The server-only adapter uses a narrow local RPC interface because generated database types were out
  of scope; no route, UI, or browser flow was added.
