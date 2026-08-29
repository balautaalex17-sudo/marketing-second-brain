begin;

select plan(22);

select ok(
  to_regprocedure('public.export_product_brain_business(uuid)') is not null,
  'business export RPC exists'
);
select ok(
  to_regprocedure('public.erase_product_brain_business(uuid,text)') is not null,
  'business erasure RPC exists'
);
select ok(has_function_privilege(
  'authenticated', 'public.export_product_brain_business(uuid)', 'execute'
), 'authenticated actors may call the authority-checked export RPC');
select ok(not has_function_privilege(
  'anon', 'public.export_product_brain_business(uuid)', 'execute'
), 'anonymous actors cannot export a business');

select set_config('request.jwt.claim.role', 'service_role', true);
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data
) values
  ('71000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'export-owner@example.test', 'not-used', now(), '{}', '{}'),
  ('71000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'export-admin@example.test', 'not-used', now(), '{}', '{}'),
  ('71000000-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'export-outsider@example.test', 'not-used', now(), '{}', '{}');

insert into public.tenants (id, name, slug, created_by)
values (
  '72000000-0000-4000-8000-000000000001',
  'Product Brain Lifecycle Tenant',
  'product-brain-lifecycle-tenant',
  '71000000-0000-4000-8000-000000000001'
);
insert into public.tenant_memberships (tenant_id, user_id, role) values
  ('72000000-0000-4000-8000-000000000001', '71000000-0000-4000-8000-000000000001', 'owner'),
  ('72000000-0000-4000-8000-000000000001', '71000000-0000-4000-8000-000000000002', 'admin'),
  ('72000000-0000-4000-8000-000000000001', '71000000-0000-4000-8000-000000000003', 'viewer');
insert into public.businesses (id, tenant_id, name, slug, website_url, created_by)
values (
  '73000000-0000-4000-8000-000000000001',
  '72000000-0000-4000-8000-000000000001',
  'Lifecycle Business',
  'lifecycle-business',
  'https://lifecycle.example/',
  '71000000-0000-4000-8000-000000000001'
);
insert into public.business_memberships (tenant_id, business_id, user_id, role) values
  ('72000000-0000-4000-8000-000000000001', '73000000-0000-4000-8000-000000000001', '71000000-0000-4000-8000-000000000002', 'admin');

insert into public.sources (
  id, tenant_id, business_id, scope, source_type, rights_status, title, created_by
) values (
  '74000000-0000-4000-8000-000000000001',
  '72000000-0000-4000-8000-000000000001',
  '73000000-0000-4000-8000-000000000001',
  'BUSINESS', 'OTHER', 'USER_OWNED', 'Lifecycle source',
  '71000000-0000-4000-8000-000000000001'
);
insert into public.source_versions (id, source_id, version_label, content_hash, created_by)
values (
  '75000000-0000-4000-8000-000000000001',
  '74000000-0000-4000-8000-000000000001',
  'lifecycle-v1', repeat('a', 64),
  '71000000-0000-4000-8000-000000000001'
);
insert into public.business_hypotheses (
  id, tenant_id, business_id, label, statement, rationale, verification_plan,
  source_version_id, created_by
) values (
  '76000000-0000-4000-8000-000000000001',
  '72000000-0000-4000-8000-000000000001',
  '73000000-0000-4000-8000-000000000001',
  'Lifecycle hypothesis', 'A reviewable lifecycle hypothesis.',
  'Fixture rationale.', 'Review the source.',
  '75000000-0000-4000-8000-000000000001',
  '71000000-0000-4000-8000-000000000001'
);
insert into public.business_evidence (
  id, tenant_id, business_id, evidence_kind, claim_category, source_kind,
  verification_method, source_version_id, asserted_value, asserted_statement,
  created_by
) values (
  '77000000-0000-4000-8000-000000000001',
  '72000000-0000-4000-8000-000000000001',
  '73000000-0000-4000-8000-000000000001',
  'USER_CONFIRMATION', 'PRODUCT', 'USER', 'AUTHENTICATED_USER_CONFIRMATION',
  '75000000-0000-4000-8000-000000000001',
  '{"value":"fixture"}', 'Lifecycle evidence fixture.',
  '71000000-0000-4000-8000-000000000001'
);
insert into public.ingestion_runs (
  id, tenant_id, business_id, source_kind, status, requested_by, metadata
) values (
  '78000000-0000-4000-8000-000000000001',
  '72000000-0000-4000-8000-000000000001',
  '73000000-0000-4000-8000-000000000001',
  'WEBSITE_USER_ATTESTED', 'QUEUED',
  '71000000-0000-4000-8000-000000000001', '{}'
);
insert into public.ingestion_items (
  id, tenant_id, business_id, ingestion_run_id, source_url, source_version_id,
  content_hash, page_kind, metadata
) values (
  '79000000-0000-4000-8000-000000000001',
  '72000000-0000-4000-8000-000000000001',
  '73000000-0000-4000-8000-000000000001',
  '78000000-0000-4000-8000-000000000001',
  'https://lifecycle.example/', '75000000-0000-4000-8000-000000000001',
  repeat('a', 64), 'HOME', '{}'
);
insert into public.extraction_candidates (
  id, tenant_id, business_id, ingestion_item_id, candidate_type, payload
) values (
  '7a000000-0000-4000-8000-000000000001',
  '72000000-0000-4000-8000-000000000001',
  '73000000-0000-4000-8000-000000000001',
  '79000000-0000-4000-8000-000000000001',
  'PRODUCT', '{"value":"fixture"}'
);
insert into public.audit_logs (
  id, tenant_id, actor_user_id, action, entity_type, entity_id, request_id, metadata
) values (
  '7b000000-0000-4000-8000-000000000001',
  '72000000-0000-4000-8000-000000000001',
  '71000000-0000-4000-8000-000000000001',
  'product_brain.fixture', 'business',
  '73000000-0000-4000-8000-000000000001', 'fixture-request',
  '{"business_id":"73000000-0000-4000-8000-000000000001","sensitive":"remove"}'
);

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.register_product_brain_route_plan(
  '71000000-0000-4000-8000-000000000001',
  '73000000-0000-4000-8000-000000000001',
  'Export task', 'Export query', array['PRICING'], array['MC03-ROUTER-008'],
  repeat('c', 64)
);
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '71000000-0000-4000-8000-000000000002', true);
select set_config(
  'product_brain.lifecycle_export',
  public.export_product_brain_business('73000000-0000-4000-8000-000000000001')::text,
  true
);
select is(
  current_setting('product_brain.lifecycle_export')::jsonb ->> 'schema_version',
  'product-brain-business-export-v1', 'export is explicitly versioned'
);
select is(jsonb_array_length(current_setting('product_brain.lifecycle_export')::jsonb -> 'hypotheses'), 1,
  'export includes business hypotheses');
select is(jsonb_array_length(current_setting('product_brain.lifecycle_export')::jsonb -> 'evidence'), 1,
  'export includes evidence');
select is(jsonb_array_length(current_setting('product_brain.lifecycle_export')::jsonb -> 'candidates'), 1,
  'export includes candidates');
select is(jsonb_array_length(current_setting('product_brain.lifecycle_export')::jsonb -> 'source_versions'), 1,
  'export includes source versions');
select is(jsonb_array_length(current_setting('product_brain.lifecycle_export')::jsonb -> 'route_tickets'), 1,
  'export includes hash-only route tickets');
select is(jsonb_array_length(current_setting('product_brain.lifecycle_export')::jsonb -> 'audit_records'), 1,
  'export includes related audit records');

select set_config('request.jwt.claim.sub', '71000000-0000-4000-8000-000000000003', true);
select throws_ok(
  $$select public.export_product_brain_business('73000000-0000-4000-8000-000000000001')$$,
  '42501', 'Only a current business owner or admin may export Product Brain data.',
  'a nonmember cannot export business data'
);
select set_config('request.jwt.claim.sub', '71000000-0000-4000-8000-000000000002', true);
select throws_ok(
  $$select public.erase_product_brain_business(
    '73000000-0000-4000-8000-000000000001',
    'DELETE 73000000-0000-4000-8000-000000000001'
  )$$,
  '42501', 'Only a current business owner may erase Product Brain data.',
  'an admin cannot erase a business'
);
select set_config('request.jwt.claim.sub', '71000000-0000-4000-8000-000000000001', true);
select throws_ok(
  $$select public.erase_product_brain_business(
    '73000000-0000-4000-8000-000000000001', 'DELETE lifecycle-business'
  )$$,
  '22023', 'The exact business deletion confirmation is required.',
  'erasure requires the exact irreversible confirmation phrase'
);
select set_config(
  'product_brain.lifecycle_erasure',
  public.erase_product_brain_business(
    '73000000-0000-4000-8000-000000000001',
    'DELETE 73000000-0000-4000-8000-000000000001'
  )::text,
  true
);
select is(current_setting('product_brain.lifecycle_erasure')::jsonb ->> 'status', 'ERASED',
  'owner receives an explicit erasure receipt');
reset role;

select is((select count(*)::integer from public.businesses where id = '73000000-0000-4000-8000-000000000001'), 0,
  'business container is deleted');
select is((
  (select count(*) from public.business_hypotheses where business_id = '73000000-0000-4000-8000-000000000001')
  + (select count(*) from public.business_evidence where business_id = '73000000-0000-4000-8000-000000000001')
  + (select count(*) from public.extraction_candidates where business_id = '73000000-0000-4000-8000-000000000001')
  + (select count(*) from public.ingestion_runs where business_id = '73000000-0000-4000-8000-000000000001')
)::integer, 0, 'business Product Brain content is deleted');
select is((
  (select count(*) from public.sources where business_id = '73000000-0000-4000-8000-000000000001')
  + (select count(*) from public.source_versions where id = '75000000-0000-4000-8000-000000000001')
)::integer, 0, 'business sources and source versions are deleted');
select ok(exists(
  select 1 from public.audit_logs
  where id = '7b000000-0000-4000-8000-000000000001'
    and actor_user_id is null and entity_id is null and request_id is null
    and metadata = '{"erasure_status":"BUSINESS_CONTENT_REMOVED"}'::jsonb
), 'existing audit record is retained and anonymized');
select ok(exists(
  select 1 from public.audit_logs
  where action = 'product_brain.business_erased'
    and entity_type = 'business_erasure_receipt'
    and metadata ->> 'retention_reason' = 'SECURITY_ACCOUNTABILITY_AND_LEGAL_DEFENSE'
), 'a minimized erasure receipt is retained');
select is((select count(*)::integer from product_brain_private.business_erasure_authorizations), 0,
  'transaction authorization is consumed after erasure');
select ok(exists(
  select 1 from public.tenants where id = '72000000-0000-4000-8000-000000000001'
), 'tenant account survives a business-scoped erasure');

select * from finish();
rollback;
