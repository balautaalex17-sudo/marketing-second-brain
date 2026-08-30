begin;

select plan(15);
select set_config('request.jwt.claim.role', 'service_role', true);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data
)
values
  ('71000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'm2-owner@example.test', 'not-used', now(), '{}', '{}'),
  ('71000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'm2-editor@example.test', 'not-used', now(), '{}', '{}'),
  ('71000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'm2-viewer@example.test', 'not-used', now(), '{}', '{}'),
  ('71000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'm2-other-business@example.test', 'not-used', now(), '{}', '{}'),
  ('71000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'm2-other-tenant@example.test', 'not-used', now(), '{}', '{}');

insert into public.tenants (id, name, slug, created_by)
values
  ('72000000-0000-0000-0000-000000000001', 'M2 Tenant A', 'm2-tenant-a', '71000000-0000-0000-0000-000000000001'),
  ('72000000-0000-0000-0000-000000000002', 'M2 Tenant B', 'm2-tenant-b', '71000000-0000-0000-0000-000000000005');

insert into public.tenant_memberships (tenant_id, user_id, role)
values
  ('72000000-0000-0000-0000-000000000001', '71000000-0000-0000-0000-000000000001', 'owner'),
  ('72000000-0000-0000-0000-000000000001', '71000000-0000-0000-0000-000000000002', 'editor'),
  ('72000000-0000-0000-0000-000000000001', '71000000-0000-0000-0000-000000000003', 'viewer'),
  ('72000000-0000-0000-0000-000000000001', '71000000-0000-0000-0000-000000000004', 'owner'),
  ('72000000-0000-0000-0000-000000000002', '71000000-0000-0000-0000-000000000005', 'owner');

insert into public.businesses (id, tenant_id, name, slug, created_by)
values
  ('73000000-0000-0000-0000-000000000001', '72000000-0000-0000-0000-000000000001', 'M2 Business A', 'm2-business-a', '71000000-0000-0000-0000-000000000001'),
  ('73000000-0000-0000-0000-000000000002', '72000000-0000-0000-0000-000000000001', 'M2 Business B', 'm2-business-b', '71000000-0000-0000-0000-000000000004'),
  ('73000000-0000-0000-0000-000000000003', '72000000-0000-0000-0000-000000000002', 'M2 Business C', 'm2-business-c', '71000000-0000-0000-0000-000000000005');

insert into public.business_memberships (tenant_id, business_id, user_id, role)
values
  ('72000000-0000-0000-0000-000000000001', '73000000-0000-0000-0000-000000000001', '71000000-0000-0000-0000-000000000001', 'owner'),
  ('72000000-0000-0000-0000-000000000001', '73000000-0000-0000-0000-000000000001', '71000000-0000-0000-0000-000000000002', 'editor'),
  ('72000000-0000-0000-0000-000000000001', '73000000-0000-0000-0000-000000000001', '71000000-0000-0000-0000-000000000003', 'viewer'),
  ('72000000-0000-0000-0000-000000000001', '73000000-0000-0000-0000-000000000002', '71000000-0000-0000-0000-000000000004', 'owner'),
  ('72000000-0000-0000-0000-000000000002', '73000000-0000-0000-0000-000000000003', '71000000-0000-0000-0000-000000000005', 'owner');

select set_config('request.jwt.claim.sub', '71000000-0000-0000-0000-000000000002', true);
insert into public.measurement_import_runs (
  id, tenant_id, business_id, requested_by, idempotency_key, input_hash,
  input_format, status, row_count, accepted_count, rejected_count
)
values
  ('74000000-0000-0000-0000-000000000001', '72000000-0000-0000-0000-000000000001', '73000000-0000-0000-0000-000000000001', '71000000-0000-0000-0000-000000000002', 'm2-committed', repeat('a', 64), 'JSON', 'COMMITTED', 1, 0, 1),
  ('74000000-0000-0000-0000-000000000002', '72000000-0000-0000-0000-000000000001', '73000000-0000-0000-0000-000000000001', '71000000-0000-0000-0000-000000000002', 'm2-ready', repeat('b', 64), 'CSV', 'READY', 1, 0, 1),
  ('74000000-0000-0000-0000-000000000003', '72000000-0000-0000-0000-000000000001', '73000000-0000-0000-0000-000000000001', '71000000-0000-0000-0000-000000000003', 'm2-viewer-open', repeat('c', 64), 'JSON', 'OPEN', 0, 0, 0);

insert into public.measurement_staging_records (
  id, tenant_id, business_id, import_run_id, row_number, input_hash,
  record_data, status, error_code, error_message, duplicate_status
)
values
  ('75000000-0000-0000-0000-000000000001', '72000000-0000-0000-0000-000000000001', '73000000-0000-0000-0000-000000000001', '74000000-0000-0000-0000-000000000001', 1, repeat('a', 64), '{}', 'REJECTED', 'M0_SCHEMA_INVALID', 'Safe row error.', 'CONFLICT'),
  ('75000000-0000-0000-0000-000000000002', '72000000-0000-0000-0000-000000000001', '73000000-0000-0000-0000-000000000001', '74000000-0000-0000-0000-000000000002', 1, repeat('b', 64), '{}', 'REJECTED', 'M0_SCHEMA_INVALID', 'Safe row error.', 'CONFLICT'),
  ('75000000-0000-0000-0000-000000000003', '72000000-0000-0000-0000-000000000001', '73000000-0000-0000-0000-000000000001', '74000000-0000-0000-0000-000000000003', 1, repeat('c', 64), '{}', 'REJECTED', 'M0_SCHEMA_INVALID', 'Safe row error.', 'CONFLICT');

select set_config('request.jwt.claim.sub', '71000000-0000-0000-0000-000000000004', true);
insert into public.measurement_import_runs (
  id, tenant_id, business_id, requested_by, idempotency_key, input_hash,
  input_format, status
)
values ('74000000-0000-0000-0000-000000000004', '72000000-0000-0000-0000-000000000001', '73000000-0000-0000-0000-000000000002', '71000000-0000-0000-0000-000000000004', 'm2-other-business', repeat('d', 64), 'JSON', 'COMMITTED');
insert into public.measurement_staging_records (
  id, tenant_id, business_id, import_run_id, row_number, input_hash,
  record_data, status, error_code, error_message, duplicate_status
)
values ('75000000-0000-0000-0000-000000000004', '72000000-0000-0000-0000-000000000001', '73000000-0000-0000-0000-000000000002', '74000000-0000-0000-0000-000000000004', 1, repeat('d', 64), '{}', 'REJECTED', 'M0_SCHEMA_INVALID', 'Other business row error.', 'CONFLICT');

select set_config('request.jwt.claim.sub', '71000000-0000-0000-0000-000000000005', true);
insert into public.measurement_import_runs (
  id, tenant_id, business_id, requested_by, idempotency_key, input_hash,
  input_format, status
)
values ('74000000-0000-0000-0000-000000000005', '72000000-0000-0000-0000-000000000002', '73000000-0000-0000-0000-000000000003', '71000000-0000-0000-0000-000000000005', 'm2-other-tenant', repeat('e', 64), 'JSON', 'COMMITTED');
insert into public.measurement_staging_records (
  id, tenant_id, business_id, import_run_id, row_number, input_hash,
  record_data, status, error_code, error_message, duplicate_status
)
values ('75000000-0000-0000-0000-000000000005', '72000000-0000-0000-0000-000000000002', '73000000-0000-0000-0000-000000000003', '74000000-0000-0000-0000-000000000005', 1, repeat('e', 64), '{}', 'REJECTED', 'M0_SCHEMA_INVALID', 'Other tenant row error.', 'CONFLICT');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '71000000-0000-0000-0000-000000000003', true);

select is(
  (select count(*)::integer from public.measurement_import_runs where id = '74000000-0000-0000-0000-000000000001'),
  1,
  'viewer can read a completed import for their business'
);
select is(
  (select count(*)::integer from public.measurement_import_runs where id = '74000000-0000-0000-0000-000000000002'),
  0,
  'viewer cannot read another actor open or ready import'
);
select is(
  (select count(*)::integer from public.measurement_staging_records where import_run_id = '74000000-0000-0000-0000-000000000001'),
  1,
  'viewer can read row results for a completed import'
);
select is(
  (select count(*)::integer from public.measurement_staging_records where import_run_id = '74000000-0000-0000-0000-000000000002'),
  0,
  'viewer cannot read row results for another actor unfinished import'
);
select is(
  (select count(*)::integer from public.measurement_import_runs where id = '74000000-0000-0000-0000-000000000003'),
  0,
  'viewer cannot read their own previously existing unfinished import'
);
select is(
  (select count(*)::integer from public.measurement_staging_records where import_run_id = '74000000-0000-0000-0000-000000000003'),
  0,
  'viewer cannot read rows from their own previously existing unfinished import'
);
select throws_ok(
  $$select public.create_measurement_import('73000000-0000-0000-0000-000000000001', repeat('f', 64), 'JSON', 'viewer-create-denied', 'ROW_ISOLATED')$$,
  '42501', null,
  'viewer cannot create a Measurement import through the RPC'
);
select throws_ok(
  $$select public.stage_measurement_records(
    '74000000-0000-0000-0000-000000000003',
    jsonb_build_array(jsonb_build_object(
      'rowNumber', 1, 'rowHash', repeat('c', 64), 'inputHash', repeat('c', 64),
      'status', 'REJECTED', 'errorCode', 'TEST', 'errorMessage', 'Safe test rejection.'
    ))
  )$$,
  '42501', null,
  'viewer cannot stage rows through the RPC'
);
select throws_ok(
  $$select public.validate_measurement_import('74000000-0000-0000-0000-000000000003')$$,
  '42501', null,
  'viewer cannot validate a previously existing open import through the RPC'
);

select set_config('request.jwt.claim.sub', '71000000-0000-0000-0000-000000000002', true);
select lives_ok(
  $$select public.create_measurement_import('73000000-0000-0000-0000-000000000001', repeat('f', 64), 'JSON', 'editor-create-allowed', 'ROW_ISOLATED')$$,
  'editor can create an import for their business'
);

select set_config('request.jwt.claim.sub', '71000000-0000-0000-0000-000000000003', true);
select is(
  (select count(*)::integer from public.measurement_import_runs where business_id = '73000000-0000-0000-0000-000000000002'),
  0,
  'viewer cannot read a completed import from another business'
);
select is(
  (select count(*)::integer from public.measurement_import_runs where business_id = '73000000-0000-0000-0000-000000000003'),
  0,
  'viewer cannot read a completed import from another tenant'
);
select is(
  (select count(*)::integer from public.measurement_staging_records where business_id = '73000000-0000-0000-0000-000000000002'),
  0,
  'viewer cannot read row errors from another business'
);
select is(
  (select count(*)::integer from public.measurement_staging_records where business_id = '73000000-0000-0000-0000-000000000003'),
  0,
  'viewer cannot read row errors from another tenant'
);
select is(
  (select count(*)::integer from public.measurement_import_runs where business_id = '73000000-0000-0000-0000-000000000001' and status = 'COMMITTED'),
  1,
  'completed-import visibility does not expose unfinished runs'
);

select * from finish();
rollback;
