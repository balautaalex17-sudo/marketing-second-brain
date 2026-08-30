-- Supabase advisor remediation.
--
-- This migration intentionally does not silence every advisor notice. The
-- remaining authenticated SECURITY DEFINER functions are narrow RLS helpers or
-- actor-bound RPCs that must cross RLS-protected workflow tables atomically.
-- The indexes below are limited to foreign keys used by import, lineage,
-- definition, and snapshot paths where table growth is expected.

-- Remove `public` from the lookup path of older active SECURITY DEFINER
-- functions. Every referenced application object in these bodies is already
-- schema-qualified. PostgreSQL implicitly searches pg_catalog for built-ins.
alter function public.handle_new_user() set search_path = '';
alter function public.is_tenant_member(uuid) set search_path = '';
alter function public.has_tenant_role(uuid, public.tenant_role[]) set search_path = '';
alter function public.create_tenant_with_owner(text, text) set search_path = '';

alter function public.can_read_memory(
  public.knowledge_scope, uuid, public.review_status, timestamptz
) set search_path = '';
alter function public.can_manage_memory(uuid) set search_path = '';
alter function public.can_edit_own_memory_draft(
  uuid, public.knowledge_scope, uuid, public.review_status
) set search_path = '';
alter function public.can_submit_own_memory_draft(
  uuid, public.knowledge_scope, uuid, public.review_status
) set search_path = '';
alter function public.can_read_own_memory_draft(
  uuid, uuid, public.review_status
) set search_path = '';
alter function public.transition_memory_state(
  text, uuid, public.memory_state, text, jsonb, jsonb, boolean, integer
) set search_path = '';

alter function public.can_read_business_context(
  uuid, uuid, public.review_status, timestamptz
) set search_path = '';
alter function public.can_manage_business_context(uuid, uuid) set search_path = '';
alter function public.can_read_scoped_context(
  public.knowledge_scope, uuid, uuid, public.review_status, timestamptz
) set search_path = '';
alter function public.can_manage_scoped_context(
  public.knowledge_scope, uuid, uuid
) set search_path = '';
alter function public.can_edit_own_scoped_draft(
  public.knowledge_scope, uuid, uuid, uuid, public.review_status
) set search_path = '';
alter function public.can_read_own_scoped_draft(
  public.knowledge_scope, uuid, uuid, uuid, public.review_status
) set search_path = '';

-- These Candidate.4 RPCs remain present for compatibility. Their bodies use
-- only schema-qualified application objects, so they no longer need `public`
-- in the lookup path. The correction helper still resolves pgcrypto.digest
-- from Supabase's protected extensions schema.
alter function public.record_user_correction_evidence(
  uuid, text, uuid, text, jsonb
) set search_path = extensions, pg_temp;
alter function public.set_business_directive(
  uuid, public.product_directive_type, text, jsonb, smallint
) set search_path = '';
alter function public.start_product_brain_ingestion(
  uuid, text, jsonb
) set search_path = '';
alter function public.record_product_brain_ingestion_item(
  uuid, text, text, text, timestamptz, uuid, jsonb
) set search_path = '';
alter function public.finish_product_brain_ingestion(
  uuid, public.product_ingestion_status, text
) set search_path = '';
alter function public.stage_product_brain_extraction_candidate(
  uuid, text, jsonb, numeric, jsonb, text
) set search_path = '';

-- service_role bypasses RLS and has no runtime call site for these policy
-- predicates. Retain authenticated EXECUTE because RLS policies invoke them as
-- the signed-in role. transition_memory_state deliberately keeps its separate
-- trusted-governance service path.
revoke execute on function public.can_read_memory(
  public.knowledge_scope, uuid, public.review_status, timestamptz
) from service_role;
revoke execute on function public.can_manage_memory(uuid) from service_role;
revoke execute on function public.can_edit_own_memory_draft(
  uuid, public.knowledge_scope, uuid, public.review_status
) from service_role;
revoke execute on function public.can_submit_own_memory_draft(
  uuid, public.knowledge_scope, uuid, public.review_status
) from service_role;
revoke execute on function public.can_read_own_memory_draft(
  uuid, uuid, public.review_status
) from service_role;

-- Candidate.6 made load_product_brain_context_v2 SECURITY DEFINER. Its owner
-- can call this pure helper without exposing the helper as a standalone RPC.
revoke execute on function public.product_jsonb_dedupe_records(jsonb)
from authenticated;

-- Manual-import validation and commit scan staging rows by run, and committed
-- rows retain composite references to their canonical targets.
create index if not exists measurement_staging_import_scope_fk_idx
  on public.measurement_staging_records (import_run_id, tenant_id, business_id, row_number);
create index if not exists measurement_staging_event_target_fk_idx
  on public.measurement_staging_records (canonical_event_id, tenant_id, business_id)
  where canonical_event_id is not null;
create index if not exists measurement_staging_financial_target_fk_idx
  on public.measurement_staging_records (canonical_financial_entry_id, tenant_id, business_id)
  where canonical_financial_entry_id is not null;

-- Definition approval, supersession, import mapping, and snapshot pinning all
-- traverse these relationships.
create index if not exists measurement_event_definition_supersedes_fk_idx
  on public.measurement_event_definitions (supersedes_definition_id, tenant_id, business_id)
  where supersedes_definition_id is not null;
create index if not exists measurement_metric_definition_supersedes_fk_idx
  on public.measurement_metric_definitions (supersedes_definition_id, tenant_id, business_id)
  where supersedes_definition_id is not null;
create index if not exists measurement_identity_definition_supersedes_fk_idx
  on public.measurement_identity_definitions (supersedes_definition_id, tenant_id, business_id)
  where supersedes_definition_id is not null;
create index if not exists measurement_events_definition_fk_idx
  on public.measurement_events (event_definition_id, tenant_id, business_id);
create index if not exists measurement_identity_links_definition_fk_idx
  on public.measurement_identity_links (identity_definition_id, tenant_id, business_id);
create index if not exists measurement_financial_coverage_definition_fk_idx
  on public.measurement_financial_coverage (metric_definition_id, tenant_id, business_id)
  where metric_definition_id is not null;

-- Corrections, refunds, and snapshot revisions are append-only chains. These
-- indexes support both lineage reads and parent-side referential checks.
create index if not exists measurement_events_lineage_fk_idx
  on public.measurement_events (lineage_target_id, tenant_id, business_id)
  where lineage_target_id is not null;
create index if not exists measurement_financial_lineage_fk_idx
  on public.measurement_financial_entries (lineage_target_id, tenant_id, business_id)
  where lineage_target_id is not null;
create index if not exists measurement_snapshots_replacement_fk_idx
  on public.measurement_snapshots (replaces_snapshot_id, tenant_id, business_id)
  where replaces_snapshot_id is not null;
create index if not exists measurement_snapshots_quality_fk_idx
  on public.measurement_snapshots (quality_assessment_id, tenant_id, business_id);
create index if not exists measurement_snapshot_records_snapshot_fk_idx
  on public.measurement_snapshot_records (
    snapshot_id, tenant_id, business_id, record_kind, record_order
  );

-- Snapshot and quality construction read these append-only evidence tables by
-- business. They previously had no business-scoped lookup index.
create index if not exists measurement_source_watermarks_business_fk_idx
  on public.measurement_source_watermarks (
    business_id, tenant_id, source_provider, source_identity, captured_at desc
  );
create index if not exists measurement_financial_coverage_business_fk_idx
  on public.measurement_financial_coverage (
    business_id, tenant_id, evaluated_at desc
  );
