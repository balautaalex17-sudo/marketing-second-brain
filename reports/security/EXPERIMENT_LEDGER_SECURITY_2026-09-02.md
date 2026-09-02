# Experiment Ledger database and security review

Date: 2026-09-02  
Scope: `20260830230000_experiment_ledger_persistence.sql`, the forward write-RLS hardening migration, Ledger pgTAP source, and the two-session archive/write harness. No production or staging state was changed.

## Disposition

| Finding                                                                                                                          | Classification             | Evidence and reason                                                                                                                                                                                                                                                                                                                             |
| -------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ledger tables had no explicit direct-write RLS policy                                                                            | **FIX_NOW**                | Added `20260902230000_experiment_ledger_write_rls_hardening.sql`. Each public Ledger table now has a `FOR ALL TO public USING (false) WITH CHECK (false)` policy. Existing RPCs remain the only authenticated write path.                                                                                                                       |
| Authenticated `SECURITY DEFINER` RPCs                                                                                            | **ACCEPTED_WITH_EVIDENCE** | The four public RPCs derive the actor from `auth.uid()`, recheck business membership and role, lock the active business first, lock the projection second, and have an empty lookup path. Table grants remain revoked.                                                                                                                          |
| Internal validator, trigger, and mutation-authorization helpers are `SECURITY DEFINER`                                           | **ACCEPTED_WITH_EVIDENCE** | Helpers are not executable by `public`, `anon`, `authenticated`, or `service_role`; they are called only by the owning RPC/trigger path. The private schema and table have no client grants.                                                                                                                                                    |
| Caller-supplied Product, diagnosis, Professional, route, and Measurement identity pins are not looked up by the Ledger migration | **DEFERRED_WITH_REASON**   | The persistence candidate explicitly stores offline, hash-pinned references. Product/diagnosis/Professional records are not represented by one authoritative Ledger-readable table, and the existing fixture contract uses offline identities. Live snapshot lookup belongs to the authenticated Decision Context/Measurement integration gate. |
| Generic Supabase Advisor rule-0029 warnings on intentional authenticated definer functions                                       | **ACCEPTED_WITH_EVIDENCE** | Existing advisor remediation reviewed this as an intentional RLS/RPC boundary and hardened lookup paths. Moving the functions or changing them to invoker mode would break the supported API contract.                                                                                                                                          |
| Remaining low-volume or workload-unknown foreign-key advisor notices                                                             | **DEFERRED_WITH_REASON**   | Existing advisor remediation records the workload-based rationale. No Ledger-specific index was added without a measured lookup path.                                                                                                                                                                                                           |

## Concurrency and integrity matrix

The source suite now contains 142 rollback-only assertions. The cases below are covered by strict
RPC checks, uniqueness constraints, business-first lock ordering, stale expected-state errors, and
erasure cascades. Live two-session execution remains pending because the Docker Linux engine and a
`psql` client were unavailable in this environment.

| Case                                           | Expected result                                                                                            | Source evidence                                                                                                               |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Archive vs transition                          | Exactly one legal outcome; a transition either commits before archive or fails after observing the archive | `FOR SHARE` business lock precedes `FOR UPDATE` experiment lock; archived-business transition denial; race harness            |
| Archive vs result                              | Exactly one legal outcome; no result/analysis half-write                                                   | Same business-first lock; one RPC inserts result, analysis, and optional lesson in one transaction                            |
| Erasure vs write                               | Erasure wins after its business update lock, or the write commits first; no partial Ledger graph remains   | Existing governed erasure authorization, cascading composite FKs, and six post-erasure assertions                             |
| Duplicate transitions                          | Exact retry returns the original transition ID; changed content or stale state fails                       | Immutable transition ID checks and `40001` expected-state guard                                                               |
| Simultaneous results                           | One result/analysis pair wins; the other gets idempotent replay or a duplicate error; no partial pair      | `UNIQUE (experiment_id)`, business submission key uniqueness, experiment row lock, atomic RPC                                 |
| Duplicate lesson promotion                     | One transition advances the projection; exact retry is idempotent; stale retry fails                       | Lesson row lock, immutable transition ID checks, `40001` expected-state guard                                                 |
| Stale diagnosis/Measurement/Product identities | Hash or scope mismatch fails closed; no caller can rewrite an existing immutable pin                       | Definition/result pin equality and tenant/business checks. Live authoritative identity lookup is deferred as described above. |
| Wrong business                                 | Read and write are denied                                                                                  | Membership-scoped RLS and business role checks                                                                                |
| Wrong tenant                                   | Read and write are denied                                                                                  | Composite `(id, tenant_id)` ownership links and tenant/business checks                                                        |

## Verification executed

- `npm test -- --run tests/integration/experiment-ledger-persistence.test.ts tests/experiment-ledger/experiment-ledger-persistence-service.test.ts`
  - **24/24 Vitest tests passed**.
- Source contract: **142/142** pgTAP assertion count aligned with `select plan(142)`.
- Docker CLI was present (`29.7.2`), but `supabase start` failed because the Docker Desktop Linux
  engine socket was unavailable. Therefore `db reset`, live pgTAP, the two-session harness, RLS
  runtime checks, generated-type comparison, and live advisor reruns are **NOT EXECUTED**.
