begin;

select plan(12);

with expected(signature) as (
  values
    ('public.handle_new_user()'),
    ('public.is_tenant_member(uuid)'),
    ('public.has_tenant_role(uuid,public.tenant_role[])'),
    ('public.create_tenant_with_owner(text,text)'),
    ('public.can_read_memory(public.knowledge_scope,uuid,public.review_status,timestamptz)'),
    ('public.can_manage_memory(uuid)'),
    ('public.can_edit_own_memory_draft(uuid,public.knowledge_scope,uuid,public.review_status)'),
    ('public.can_submit_own_memory_draft(uuid,public.knowledge_scope,uuid,public.review_status)'),
    ('public.can_read_own_memory_draft(uuid,uuid,public.review_status)'),
    ('public.transition_memory_state(text,uuid,public.memory_state,text,jsonb,jsonb,boolean,integer)'),
    ('public.can_read_business_context(uuid,uuid,public.review_status,timestamptz)'),
    ('public.can_manage_business_context(uuid,uuid)'),
    ('public.can_read_scoped_context(public.knowledge_scope,uuid,uuid,public.review_status,timestamptz)'),
    ('public.can_manage_scoped_context(public.knowledge_scope,uuid,uuid)'),
    ('public.can_edit_own_scoped_draft(public.knowledge_scope,uuid,uuid,uuid,public.review_status)'),
    ('public.can_read_own_scoped_draft(public.knowledge_scope,uuid,uuid,uuid,public.review_status)'),
    ('public.set_business_directive(uuid,public.product_directive_type,text,jsonb,smallint)'),
    ('public.start_product_brain_ingestion(uuid,text,jsonb)'),
    ('public.record_product_brain_ingestion_item(uuid,text,text,text,timestamptz,uuid,jsonb)'),
    ('public.finish_product_brain_ingestion(uuid,public.product_ingestion_status,text)'),
    ('public.stage_product_brain_extraction_candidate(uuid,text,jsonb,numeric,jsonb,text)')
)
select is(
  (
    select count(*)
    from expected
    left join pg_catalog.pg_proc procedure on procedure.oid = to_regprocedure(expected.signature)
    where procedure.oid is null
    or not exists (
      select 1 from unnest(coalesce(procedure.proconfig, '{}'::text[])) setting
      where setting like 'search_path=%'
    )
    or exists (
      select 1 from unnest(coalesce(procedure.proconfig, '{}'::text[])) setting
      where setting like 'search_path=%public%'
    )
  ),
  0::bigint,
  'older active definer functions have an explicit search path without public'
);

select ok(
  exists (
    select 1
    from pg_catalog.pg_proc procedure,
      unnest(coalesce(procedure.proconfig, '{}'::text[])) setting
    where procedure.oid = to_regprocedure(
      'public.record_user_correction_evidence(uuid,text,uuid,text,jsonb)'
    )
      and setting like 'search_path=%extensions%'
      and setting not like '%public%'
  ),
  'the correction helper resolves pgcrypto only through the protected extensions schema'
);

with internal_helper(signature) as (
  values
    ('public.can_read_memory(public.knowledge_scope,uuid,public.review_status,timestamptz)'),
    ('public.can_manage_memory(uuid)'),
    ('public.can_edit_own_memory_draft(uuid,public.knowledge_scope,uuid,public.review_status)'),
    ('public.can_submit_own_memory_draft(uuid,public.knowledge_scope,uuid,public.review_status)'),
    ('public.can_read_own_memory_draft(uuid,uuid,public.review_status)')
)
select is(
  (
    select count(*) from internal_helper
    where has_function_privilege('service_role', signature, 'execute')
  ),
  0::bigint,
  'service_role cannot call authenticated RLS predicates directly'
);

with rls_helper(signature) as (
  values
    ('public.can_read_memory(public.knowledge_scope,uuid,public.review_status,timestamptz)'),
    ('public.can_manage_memory(uuid)'),
    ('public.can_edit_own_memory_draft(uuid,public.knowledge_scope,uuid,public.review_status)'),
    ('public.can_submit_own_memory_draft(uuid,public.knowledge_scope,uuid,public.review_status)'),
    ('public.can_read_own_memory_draft(uuid,uuid,public.review_status)')
)
select is(
  (
    select count(*) from rls_helper
    where has_function_privilege('authenticated', signature, 'execute')
  ),
  5::bigint,
  'authenticated keeps EXECUTE on predicates required by RLS policies'
);

select ok(
  has_function_privilege(
    'service_role',
    'public.transition_memory_state(text,uuid,public.memory_state,text,jsonb,jsonb,boolean,integer)',
    'execute'
  ),
  'the explicit trusted-governance transition path remains available to service_role'
);

with supported_rpc(signature) as (
  values
    ('public.transition_memory_state(text,uuid,public.memory_state,text,jsonb,jsonb,boolean,integer)'),
    ('public.load_product_brain_context_v2(uuid,text,text,uuid,integer)'),
    ('public.create_measurement_import(uuid,text,text,text,text)'),
    ('public.create_measurement_snapshot(uuid,timestamptz,timestamptz,uuid,timestamptz)')
)
select is(
  (
    select count(*) from supported_rpc
    where has_function_privilege('authenticated', signature, 'execute')
  ),
  4::bigint,
  'supported authenticated RPCs keep their execution privileges'
);

select ok(
  not has_function_privilege(
    'authenticated', 'public.product_jsonb_dedupe_records(jsonb)', 'execute'
  ),
  'the internal JSON dedupe helper is not a standalone authenticated RPC'
);

with expected_index(name) as (
  values
    ('measurement_staging_import_scope_fk_idx'),
    ('measurement_staging_event_target_fk_idx'),
    ('measurement_staging_financial_target_fk_idx'),
    ('measurement_event_definition_supersedes_fk_idx'),
    ('measurement_metric_definition_supersedes_fk_idx'),
    ('measurement_identity_definition_supersedes_fk_idx'),
    ('measurement_events_definition_fk_idx'),
    ('measurement_identity_links_definition_fk_idx'),
    ('measurement_financial_coverage_definition_fk_idx'),
    ('measurement_events_lineage_fk_idx'),
    ('measurement_financial_lineage_fk_idx'),
    ('measurement_snapshots_replacement_fk_idx'),
    ('measurement_snapshots_quality_fk_idx'),
    ('measurement_snapshot_records_snapshot_fk_idx'),
    ('measurement_source_watermarks_business_fk_idx'),
    ('measurement_financial_coverage_business_fk_idx')
)
select is(
  (select count(*) from expected_index where to_regclass('public.' || name) is not null),
  16::bigint,
  'all selected high-value foreign-key indexes exist'
);

select ok(
  pg_get_indexdef(to_regclass('public.measurement_staging_import_scope_fk_idx'))
    like '%(import_run_id, tenant_id, business_id, row_number)%',
  'manual-import staging has a run-first composite index'
);

select ok(
  pg_get_indexdef(to_regclass('public.measurement_snapshot_records_snapshot_fk_idx'))
    like '%(snapshot_id, tenant_id, business_id, record_kind, record_order)%',
  'snapshot records have a snapshot-first composite index'
);

select ok(
  to_regclass('public.product_brain_route_plan_tickets_expiry_idx') is not null,
  'the existing route-ticket expiry cleanup index remains present'
);

select ok(
  not has_table_privilege(
    'authenticated', 'public.product_brain_route_plan_tickets', 'select'
  ),
  'authenticated callers still cannot read route-ticket rows directly'
);

select * from finish();

rollback;
