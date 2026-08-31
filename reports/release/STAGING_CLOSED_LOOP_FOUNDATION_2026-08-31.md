# Staging closed-loop foundation verification

Date: 2026-08-31

Target: `Marketing Second Brain` (`izrpnbtvucviexrnezco`)

Environment: authorized nonproduction Supabase staging only

Database at verification: PostgreSQL `17.6.1.155`, project status `ACTIVE_HEALTHY`

## Result

The four authorized candidates are applied in order and verified at the final schema boundary. The
remote rollback pgTAP suites passed all 179 assertions. No production project, deployment, spend,
publishing, campaign execution, or global lesson promotion was enabled.

| Order | Checked-in source                                                | Recorded staging migration                                   | Result                               |
| ----- | ---------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------ |
| 1     | `20260830082615_measurement_m2_completed_import_read_access.sql` | `20260830213137_measurement_m2_completed_import_read_access` | Applied                              |
| 2     | `20260830190000_supabase_advisor_remediation.sql`                | `20260830213146_supabase_advisor_remediation`                | Applied                              |
| 3     | `20260830210000_decision_context_exact_measurement_hashes.sql`   | `20260830213154_decision_context_exact_measurement_hashes`   | Applied                              |
| 4     | `20260830230000_experiment_ledger_persistence.sql`               | `20260830213558_experiment_ledger_persistence`               | Applied after the parser fixes below |

## Ledger parser defects and atomicity evidence

GitHub database run `33334499302` first exposed a PostgreSQL 17 parser error in
`experiment_ledger_guard_append_only`: `authorization` was used as a table alias for
`product_brain_private.business_erasure_authorizations`. The migration now uses `erasure_auth` at
both erasure checks and `mutation_auth` for the private mutation authorization check. A focused
source test rejects any return of the invalid alias construct.

The first corrected staging attempt then failed atomically while PostgreSQL compiled
`record_experiment_ledger_result_and_analysis`. The exact second parser location was PL/pgSQL
function line 456, at checked-in migration lines 2692-2693. The construct was an unparenthesized
searched `CASE` used as the right operand of `IS DISTINCT FROM`, immediately followed by the outer
`THEN`:

```sql
is distinct from case when ... then 'INVALID' else 'VALID' end then
```

The minimal fix parenthesizes the `CASE` expression. Before retrying the remote migration, the full
3,200-line migration parsed and executed inside an isolated `BEGIN` / `ROLLBACK` transaction. A
catalog and migration-history check after the failed attempt found no Ledger migration record,
table, enum, or RPC. Only then was the corrected migration applied successfully.

## Remote database tests

Each suite ran in its own transaction and rolled back its fixtures. Historical Candidate.4 and
Candidate.5 suites were not run against this later schema because their APIs are valid only at
their historical migration boundaries.

| Final-boundary suite                                     | Assertions | Result   |
| -------------------------------------------------------- | ---------: | -------- |
| `007_measurement_m2_manual_import_ui.test.sql`           |         15 | Pass     |
| `008_supabase_advisor_remediation.test.sql`              |         12 | Pass     |
| `009_decision_context_exact_measurement_hashes.test.sql` |         16 | Pass     |
| `010_experiment_ledger_persistence.test.sql`             |        136 | Pass     |
| **Total**                                                |    **179** | **Pass** |

The Decision Context fixture previously tried to create a business membership without its required
tenant membership. PostgreSQL correctly rejected that impossible fixture through the existing
foreign key. The suite now asserts that denial directly while retaining its same-tenant
wrong-business, cross-tenant, malformed request, and exact hash checks.

The Ledger suite verifies RLS on all six public tables, same-business and cross-tenant denial,
authenticated mutation denial, append-only history, user erasure anonymization, and governed
business erasure cascades. After all rollbacks, the six Ledger tables contained zero rows.

## Live schema and generated types

The final catalog check found:

- both M2 read policies and its authorization function;
- all 16 advisor-remediation indexes;
- the Decision Context exact-record hash RPC;
- three Ledger enums, six public Ledger tables, six RLS policies, six authenticated read grants,
  four authenticated write RPCs, fourteen Ledger indexes, and the private authorization table.

`lib/supabase/database.types.ts` was replaced with the live Supabase generator output. A fresh
generation and the checked-in file both contain 169,293 normalized characters across 5,088 lines
with FNV-1a fingerprint `ee1ba06e`. The file is explicitly excluded from Prettier because formatting
machine-generated output would destroy that exact match; lint and type checking remain active.

Supabase's generator reports the Decision Context `RETURNS TABLE` output `amount_minor` as
non-nullable even though the RPC intentionally emits SQL `NULL` for non-financial rows. The
generated file remains unchanged. The single adapter in
`lib/decision-context/v0/supabase-hash-reader.ts` narrowly widens only that field to
`string | null`, with a focused source and runtime test. TypeScript validation passes.

## Supabase advisors

| Advisor                | Before | After | Disposition                                                                      |
| ---------------------- | -----: | ----: | -------------------------------------------------------------------------------- |
| Security total         |     52 |    57 | 1 informational deny-all table plus 56 authenticated `SECURITY DEFINER` warnings |
| Unindexed foreign keys |     53 |    41 | 16 prior Measurement gaps removed; four new Ledger composite-FK notices remain   |
| Unused indexes         |     67 |    80 | Informational on this empty, newly migrated staging database                     |
| Performance total      |    120 |   121 | 41 unindexed-FK plus 80 unused-index informational notices                       |

The five new security warnings are the Decision Context read RPC and four Ledger command RPCs.
They are intentional authenticated `SECURITY DEFINER` boundaries: each derives the actor from
`auth.uid()`, performs membership and state checks, and exposes no direct table mutation grant.
Their denial paths pass remotely. The existing `product_brain_route_plan_tickets` table remains an
intentional RLS deny-all surface with no read policy. These findings are retained and documented,
not silenced. See the Supabase guidance for
[authenticated security-definer functions](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable)
and [RLS without policies](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy).

The four new performance notices cover the composite foreign keys on Ledger experiments,
experiment transitions, results, and lesson transitions. They are not a correctness or staging
release blocker, but should be evaluated as a focused follow-up before production data volume.
No fifth, unapproved staging migration was introduced. See the Supabase
[unindexed foreign-key guidance](https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys).

An independent compact table audit also emitted `rls_disabled` for
`experiment_ledger_private.mutation_authorizations`. The table is intentionally outside the public
API schema, but RLS is disabled. A live privilege query confirmed that `anon`, `authenticated`, and
`service_role` have neither `USAGE` on `experiment_ledger_private` nor `SELECT`/`INSERT` on the
table, matching the migration's explicit schema and table revocations. The current direct API path
is therefore contained, but enabling RLS remains an open defense-in-depth decision that needs its
own reviewed migration and regression run. It was not silently added as an unauthorized fifth
migration. See the Supabase [RLS guidance](https://supabase.com/docs/guides/database/postgres/row-level-security).

## Local parity and concurrency blocker

The Docker and Supabase CLI command surfaces were inspected through their help output before any
attempt. Docker CLI is installed, but the engine pipe was unavailable. The standard Docker Desktop
executable was absent, and the bounded `docker desktop start` attempt did not become ready. Work
stopped after these two failed engine-start paths as required.

The two-session archive/write harness requires `psql`, a database URL, and persistent concurrent
sessions. `psql` is not installed, the local database engine is unavailable, and the authenticated
Supabase tool exposes independent statements rather than two held sessions. Therefore the harness
was not executed and is the only verification blocker. The 136-assertion rollback suite verifies
stale-state conflict handling, archived-business denials, RLS, and erasure behavior in a single
session, but it does not prove the two-session lock timing.

## Local verification

- TypeScript: pass (`tsc --noEmit`)
- Focused M2, advisor, Decision Context, and Ledger source tests: 33/33 pass
- Generated types: exact fresh-output match
- Remote final-boundary pgTAP: 179/179 pass
