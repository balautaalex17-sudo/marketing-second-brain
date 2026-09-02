# Experiment Ledger v0 PostgreSQL Persistence Candidate

## Status

This PostgreSQL candidate is verified on authorized nonproduction staging, not production. The
migration applied, the rollback-only pgTAP suite passed 136/136, generated database types matched the
live schema, tenant/business denial and erasure checks passed, and rollback verification left the six
public Ledger tables empty. The two-session archive/write concurrency harness remains unexecuted
because this machine has no usable Docker engine or `psql` client. No production deployment or
external action has occurred.

## Stored records

| Table                                  | Responsibility                                                                                                              | Mutation rule                                                                                  |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `experiment_ledger_experiments`        | Immutable pre-registration, budget, guardrails, diagnosis, measurement, and context pins plus the current state projection. | Definition fields never change; the state projection advances only through the transition RPC. |
| `experiment_ledger_transitions`        | Actor, edge, reason, evidence pins, policy version, and deterministic retry hash.                                           | Append-only.                                                                                   |
| `experiment_ledger_results`            | One immutable final result per experiment and one submission key per business.                                              | Inserted only with its analysis; append-only.                                                  |
| `experiment_ledger_analyses`           | Conservative causal classification, commercial assessment, limitations, and advisory decision.                              | Inserted only with its result; append-only.                                                    |
| `experiment_ledger_lessons`            | Immutable business-local observation plus current local-ladder projection.                                                  | Observation never changes; projection advances only through the lesson RPC.                    |
| `experiment_ledger_lesson_transitions` | Append-only local lesson evidence and immutable promotion projections.                                                      | Append-only; enum has no industry or global state.                                             |

Every row carries `tenant_id` and `business_id`. Composite foreign keys bind child evidence to the
same experiment and business, and deletion cascades only when the existing owner-authorized Product
Brain erasure transaction deletes the business.

Deleting an authentication user may set only that user's actor reference to null; payloads, pins,
states, and history stay unchanged. This preserves account-erasure behavior without turning actor
anonymization into a general evidence-update path. A lesson observation cannot supply `reviewed_by`,
and lesson projections contain no reviewer UUID. The reviewer exists only in the transition table's
foreign-key-backed `reviewer_user_id`, so deleting that authentication user nulls the identity without
leaving a plaintext duplicate in immutable JSON.

## Authorization

- `viewer`: read all Ledger rows only for businesses where the user is a current member.
- `editor`: viewer access plus create definitions, record operational lifecycle edges, and atomically
  record result/analysis/observation evidence. Editors may create a local lesson candidate.
- `owner` and `admin`: editor access plus approve, reject, or invalidate experiments and finalize
  reviewed or replicated local lessons.
- `anon`, nonmembers, same-tenant users without business membership, and cross-tenant users: no read
  or write access.

Direct table writes are revoked. Public RPCs derive the actor only from `auth.uid()`, recheck the real
`business_memberships` role, and have fixed empty search paths. Internal trigger and mutation helpers
are not executable by client or service roles. Definition creation, lifecycle transition,
result/analysis recording, and lesson promotion also require the business to remain unarchived.

Every write acquires a `FOR SHARE` lock on the unarchived business before locking an experiment or
lesson projection `FOR UPDATE`. Archiving and governed erasure require a conflicting business-row
update lock, so a write either completes first or observes the archived business and fails. This
business-first order matches the existing erasure transaction and avoids projection-first deadlocks.

## Integrity and concurrency

Definitions, results, and analyses retain their caller-supplied offline contract hashes. PostgreSQL
checks lowercase SHA-256 format and exact equality on immutable retries, but it does not recompute the
TypeScript canonical JSON hash. Separately, it compares tenant/business ownership, every scalar context
pin, metric-definition versions, quality assessment IDs, diagnosis scope, and Measurement snapshot
identity. It also rejects causal-effect flags, commercial causal flags, action authority, spend
authority, and any analysis whose causal status contradicts deterministic result/design rules.

The create RPC independently applies a fail-closed definition validator before storage. It validates
the design and assignment relationship, RCT and quasi-experiment controls, variants and allocations,
exposure bounds, currency and budget caps, metric versions, unique guardrails and stop conditions,
analysis bounds, snapshot pins, and the no-action/no-spend literals. The causal classifier calls the
same validator, so malformed JSON cannot receive `RANDOMIZED_EXPERIMENT` merely by naming an RCT.
Unexpected fields in these safety-bearing objects are rejected rather than delegated to service-side
Zod validation.

Transition evidence, final results, analyses, and initial lesson observations have independent strict
database validators too. They enforce every allowed key and nested object/array shape from the offline
contract, including metric outcomes, guardrail outcomes, economics, early-stop evidence, context pins,
Measurement snapshots, lesson evidence, and advisory decisions. Caller-supplied `actor_id`,
`reviewer_user_id`, `reviewed_by`, or authority-bearing extras are rejected in every immutable JSON
location. The one contract authority field, `next_decision.action_authorized`, must be exactly `false`.

Each transition locks its experiment row before reading the current state. Result and analysis
recording uses the same lock and one transaction, while unique constraints enforce one result and one
analysis per experiment plus a business-scoped submission key. Exact retries return the original IDs;
changed retries fail. Lesson promotions lock the lesson projection, require chronological sequential
local states, and require comparable same-business evidence. These constraints protect concurrent
duplicate writes, but the separate two-session harness still has no live execution evidence.

All recorded lifecycle and evidence timestamps must be no more than five minutes ahead of the database
clock. That bounded allowance handles ordinary clock skew without letting an editor pin a projection in
the future. Result sample counts must be non-negative, analyzed cannot exceed exposed, exposed cannot
exceed assigned for assigned designs, and exposed cannot exceed the immutable maximum.

## Evidence boundary

Verified nonproduction evidence:

- migration application on PostgreSQL 17 nonproduction staging;
- 136/136 rollback-only pgTAP assertions;
- exact generated-type match to the live schema;
- same-tenant nonmember and cross-tenant denials, append-only history, erasure, and empty rollback
  state.

Source-complete evidence:

- migration source, RLS policies, grants, triggers, functions, constraints, and indexes;
- 136 rollback-only pgTAP assertions in the database test source, including direct helper regression
  cases and strict direct-RPC JSON,
  malformed definitions, lock order, archived-business writes, reviewer erasure, and complete
  evidence-graph erasure;
- deterministic Vitest checks for plan alignment, authorization shape, serialization, immutability,
  pin enforcement, no-action authority, local-only lessons, and erasure integration;
- existing offline Experiment Ledger unit/evaluation coverage.

Unexecuted evidence:

- local migration/pgTAP parity and concurrent-session behavior;
- the parameterized two-`psql`-session archive-vs-write harness in
  `../../tests/experiment-ledger/archive-write-concurrency.ps1`;
- authenticated API/browser integration;
- deployment, live Measurement lookup, customer evidence, and external action paths.

The candidate remains nonproduction until the separate concurrency, authenticated integration,
advisor-disposition, human-review, and release gates are explicitly authorized and run.
