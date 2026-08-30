# Supabase Advisor Remediation

Date: 2026-08-30

Baseline: `eb834346d176525f21293aa03ca83c2e24ac0fef`

Scope: local forward migration and rollback-only tests; no staging or production mutation

## Status

Static remediation is complete. The migration selectively hardens active functions, removes six
unnecessary direct capabilities, and adds 16 evidence-backed foreign-key indexes. Live reset,
pgTAP, and advisor reruns are **not executed** because Docker is unavailable in this environment;
therefore the expected advisor count reduction is not presented as a live pass.

## Evidence reviewed

- All 19 prior migrations, including every final function definition, explicit function grant or
  revoke, foreign-key declaration, and existing index.
- Runtime call sites for Product Brain retrieval, route-ticket registration, website ingestion,
  memory transition, Measurement import, validation, commit, quality, and snapshot flows.
- The repository authority contracts in `docs/17_SECURITY_AND_ACCESS_MODEL.md` and
  `docs/measurement/M1_RLS_AND_AUTHORITY.md`.
- The official [Supabase database advisors](https://supabase.com/docs/guides/database/database-advisors),
  [RLS guidance](https://supabase.com/docs/guides/database/postgres/row-level-security), and current
  [Splinter rule source](https://github.com/supabase/splinter/blob/main/splinter.sql). Rule 0001
  treats an index as covering when the foreign-key columns are the exact left prefix of a valid
  index. Partial indexes are included by that rule.

## Security findings: 51 authenticated `SECURITY DEFINER` warnings

All 51 generic rule-0029 warnings were triaged as a class against the final definitions and grants.
They are **deferred, not silenced**: the functions are intentional authenticated RLS predicates or
actor-bound atomic RPC boundaries. Their bodies derive `auth.uid()`, validate tenant/business role,
and/or must cross RLS-protected workflow tables in one transaction. Revoking authenticated
`EXECUTE`, converting them to invoker mode, or moving them behind table grants would break the
documented authority model and supported APIs.

The warning count is therefore expected to remain 51. Within that retained surface, this migration
still makes the following concrete improvements:

- Hardens 21 older authenticated definer functions to an explicit lookup path without `public`.
  Twenty use an empty `search_path`; `record_user_correction_evidence` keeps only
  `extensions, pg_temp` because it resolves Supabase's `pgcrypto.digest`.
- Also hardens the non-exposed `handle_new_user()` trigger helper to an empty lookup path.
- Removes `service_role` execution from five Phase 2 predicates that are needed by authenticated RLS
  policies but have no service runtime caller: `can_read_memory`, `can_manage_memory`,
  `can_edit_own_memory_draft`, `can_submit_own_memory_draft`, and
  `can_read_own_memory_draft`.
- Removes authenticated execution from the pure invoker helper
  `product_jsonb_dedupe_records(jsonb)`. The supported definer context loader can call it as owner,
  so a standalone API capability is unnecessary.

Required grants are deliberately preserved:

- authenticated execution on the RLS predicates used by policies;
- authenticated execution on supported memory, Product Brain, export/erasure, M2 read, and
  Measurement RPCs;
- `service_role` execution on `transition_memory_state`'s documented trusted-governance branch;
- service-only route-plan registration and website-ingestion worker RPCs.

This is an explicit disposition of the advisor's generic heuristic. A future redesign may move
private helpers to a non-exposed schema, but doing that safely requires coordinated policy and API
changes and is outside this narrow migration.

## Performance findings: 53 unindexed foreign keys

Sixteen high-value findings are remediated. Each index begins with the child foreign-key columns in
constraint order, so it satisfies rule 0001 while also matching an inspected import, definition,
lineage, quality, or snapshot access path.

| Child table                        | Foreign-key columns                                    | New index                                           |
| ---------------------------------- | ------------------------------------------------------ | --------------------------------------------------- |
| `measurement_staging_records`      | `import_run_id, tenant_id, business_id`                | `measurement_staging_import_scope_fk_idx`           |
| `measurement_staging_records`      | `canonical_event_id, tenant_id, business_id`           | `measurement_staging_event_target_fk_idx`           |
| `measurement_staging_records`      | `canonical_financial_entry_id, tenant_id, business_id` | `measurement_staging_financial_target_fk_idx`       |
| `measurement_event_definitions`    | `supersedes_definition_id, tenant_id, business_id`     | `measurement_event_definition_supersedes_fk_idx`    |
| `measurement_metric_definitions`   | `supersedes_definition_id, tenant_id, business_id`     | `measurement_metric_definition_supersedes_fk_idx`   |
| `measurement_identity_definitions` | `supersedes_definition_id, tenant_id, business_id`     | `measurement_identity_definition_supersedes_fk_idx` |
| `measurement_events`               | `event_definition_id, tenant_id, business_id`          | `measurement_events_definition_fk_idx`              |
| `measurement_identity_links`       | `identity_definition_id, tenant_id, business_id`       | `measurement_identity_links_definition_fk_idx`      |
| `measurement_financial_coverage`   | `metric_definition_id, tenant_id, business_id`         | `measurement_financial_coverage_definition_fk_idx`  |
| `measurement_events`               | `lineage_target_id, tenant_id, business_id`            | `measurement_events_lineage_fk_idx`                 |
| `measurement_financial_entries`    | `lineage_target_id, tenant_id, business_id`            | `measurement_financial_lineage_fk_idx`              |
| `measurement_snapshots`            | `replaces_snapshot_id, tenant_id, business_id`         | `measurement_snapshots_replacement_fk_idx`          |
| `measurement_snapshots`            | `quality_assessment_id, tenant_id, business_id`        | `measurement_snapshots_quality_fk_idx`              |
| `measurement_snapshot_records`     | `snapshot_id, tenant_id, business_id`                  | `measurement_snapshot_records_snapshot_fk_idx`      |
| `measurement_source_watermarks`    | `business_id, tenant_id`                               | `measurement_source_watermarks_business_fk_idx`     |
| `measurement_financial_coverage`   | `business_id, tenant_id`                               | `measurement_financial_coverage_business_fk_idx`    |

The remaining 37 notices are deferred pending production-like row counts and query plans. They fall
into four reviewed groups:

- low-volume user, reviewer, approver, audit-actor, ownership, and governance links with no observed
  child-key lookup path;
- tenant/business composite relationships already supported by query-specific tenant/business
  indexes or globally unique UUID lookup, but not in the exact column order required by the generic
  advisor;
- route-ticket and ingestion-page relationships whose actual cleanup, claim, and progress queries
  already have purpose-built expiry/run/status indexes;
- other nullable or append-only relationships with no current delete/update-parent workflow or
  runtime lookup evidence.

Adding all 53 indexes blindly would increase write amplification and storage without workload
evidence. The next advisor run should be expected to show 37 rule-0001 notices if all 16 new indexes
apply successfully.

## Route-ticket and import/snapshot disposition

Route-ticket cleanup already deletes expired tickets during registration and context retrieval, is
supported by `product_brain_route_plan_tickets_expiry_idx (expires_at)`, and keeps the ticket table
unreadable to authenticated clients. No duplicate cleanup index or behavioral rewrite was added.

Manual-import validation and commit scan staging rows by run, so the new run-first staging index adds
`row_number` after the exact foreign-key prefix. Snapshot construction and replacement traverse
definition, lineage, quality, business, and snapshot-record links; those inspected paths receive the
other selected indexes.

## Verification

| Check                     | Result                                                                                                                     |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Static contract count     | PASS: 22 function configuration changes, 16 indexes, 12 rollback-only pgTAP assertions                                     |
| Focused ESLint            | PASS                                                                                                                       |
| Focused Prettier check    | PASS for TypeScript and Markdown after formatting; SQL excluded because this repository's Prettier setup has no SQL parser |
| Destructive SQL scan      | PASS: no `DROP`, table/function deletion, or row `DELETE` in the migration                                                 |
| Docker availability       | BLOCKED: `docker` command is unavailable                                                                                   |
| Supabase CLI help/advisor | BLOCKED after two attempts: CLI telemetry initialization cannot write outside the sandbox                                  |
| Focused Vitest            | BLOCKED after two attempts: Vite cannot create its temporary config under the read-only shared `node_modules` junction     |
| pgTAP/local reset         | NOT EXECUTED because Docker/local Supabase is unavailable                                                                  |
| Live advisor rerun        | NOT EXECUTED; expected counts are static predictions only                                                                  |

## Suggested commit message

`fix(db): remediate high-value Supabase advisor findings`
