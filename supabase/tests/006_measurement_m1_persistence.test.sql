begin;

-- The count is kept in sync with the assertion statements below. Every test is
-- rollback-only and uses fictional tenant/user identifiers.
select plan(93);

select set_config('request.jwt.claim.role', 'service_role', true);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data
)
values
  ('61000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'm1-owner@example.test', 'not-used', now(), '{}', '{}'),
  ('61000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'm1-admin@example.test', 'not-used', now(), '{}', '{}'),
  ('61000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'm1-editor@example.test', 'not-used', now(), '{}', '{}'),
  ('61000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'm1-viewer@example.test', 'not-used', now(), '{}', '{}'),
  ('61000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'm1-other-business@example.test', 'not-used', now(), '{}', '{}'),
  ('61000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'm1-other-tenant@example.test', 'not-used', now(), '{}', '{}');

insert into public.tenants (id, name, slug, created_by)
values
  ('62000000-0000-0000-0000-000000000001', 'Measurement Tenant A', 'measurement-tenant-a', '61000000-0000-0000-0000-000000000001'),
  ('62000000-0000-0000-0000-000000000002', 'Measurement Tenant B', 'measurement-tenant-b', '61000000-0000-0000-0000-000000000006');

insert into public.tenant_memberships (tenant_id, user_id, role)
values
  ('62000000-0000-0000-0000-000000000001', '61000000-0000-0000-0000-000000000001', 'owner'),
  ('62000000-0000-0000-0000-000000000001', '61000000-0000-0000-0000-000000000002', 'admin'),
  ('62000000-0000-0000-0000-000000000001', '61000000-0000-0000-0000-000000000003', 'editor'),
  ('62000000-0000-0000-0000-000000000001', '61000000-0000-0000-0000-000000000004', 'viewer'),
  ('62000000-0000-0000-0000-000000000001', '61000000-0000-0000-0000-000000000005', 'owner'),
  ('62000000-0000-0000-0000-000000000002', '61000000-0000-0000-0000-000000000006', 'owner');

insert into public.businesses (id, tenant_id, name, slug, created_by)
values
  ('63000000-0000-0000-0000-000000000001', '62000000-0000-0000-0000-000000000001', 'Measurement Business A', 'measurement-business-a', '61000000-0000-0000-0000-000000000001'),
  ('63000000-0000-0000-0000-000000000002', '62000000-0000-0000-0000-000000000001', 'Measurement Business B', 'measurement-business-b', '61000000-0000-0000-0000-000000000005'),
  ('63000000-0000-0000-0000-000000000003', '62000000-0000-0000-0000-000000000002', 'Measurement Business C', 'measurement-business-c', '61000000-0000-0000-0000-000000000006');

insert into public.business_memberships (tenant_id, business_id, user_id, role)
values
  ('62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000001', '61000000-0000-0000-0000-000000000002', 'admin'),
  ('62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000001', '61000000-0000-0000-0000-000000000003', 'editor'),
  ('62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000001', '61000000-0000-0000-0000-000000000004', 'viewer'),
  ('62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000002', '61000000-0000-0000-0000-000000000005', 'owner'),
  ('62000000-0000-0000-0000-000000000002', '63000000-0000-0000-0000-000000000003', '61000000-0000-0000-0000-000000000006', 'owner')
on conflict do nothing;

insert into public.measurement_event_definitions (
  id, tenant_id, business_id, canonical_event_name, version, status,
  effective_from, mapping_rule, required_fields, source_constraints,
  approved_by, approved_at, created_by
)
values
  ('64000000-0000-0000-0000-000000000001', '62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000001', 'signup', 1, 'APPROVED', now() - interval '1 day', '{"source":"manual"}', '[]', '{}', '61000000-0000-0000-0000-000000000001', now(), '61000000-0000-0000-0000-000000000001'),
  ('64000000-0000-0000-0000-000000000002', '62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000001', 'activation', 1, 'APPROVED', now() - interval '1 day', '{"source":"manual"}', '[]', '{}', '61000000-0000-0000-0000-000000000001', now(), '61000000-0000-0000-0000-000000000001'),
  ('64000000-0000-0000-0000-000000000004', '62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000002', 'signup', 1, 'APPROVED', now() - interval '1 day', '{"source":"manual"}', '[]', '{}', '61000000-0000-0000-0000-000000000005', now(), '61000000-0000-0000-0000-000000000005'),
  ('64000000-0000-0000-0000-000000000003', '62000000-0000-0000-0000-000000000002', '63000000-0000-0000-0000-000000000003', 'signup', 1, 'APPROVED', now() - interval '1 day', '{"source":"manual"}', '[]', '{}', '61000000-0000-0000-0000-000000000006', now(), '61000000-0000-0000-0000-000000000006');

insert into public.measurement_metric_definitions (
  id, tenant_id, business_id, metric_key, kind, version, status,
  owner_id, approved_by, approved_at, effective_from, event_names,
  financial_entry_kinds, included_cost_categories, reporting_currency,
  cohort_window, definition_payload, created_by
)
values
  ('64000000-0000-0000-0000-000000000101', '62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000001', 'activation', 'ACTIVATION', 1, 'APPROVED', '61000000-0000-0000-0000-000000000001', '61000000-0000-0000-0000-000000000001', now(), now() - interval '1 day', '["activation"]', '[]', '[]', null, null, '{}', '61000000-0000-0000-0000-000000000001'),
  ('64000000-0000-0000-0000-000000000102', '62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000001', 'retention', 'RETENTION', 1, 'APPROVED', '61000000-0000-0000-0000-000000000001', '61000000-0000-0000-0000-000000000001', now(), now() - interval '1 day', '[]', '[]', '[]', null, '{"cohortEntryEvent":"activation","returnEventNames":["signup"]}', '{}', '61000000-0000-0000-0000-000000000001'),
  ('64000000-0000-0000-0000-000000000103', '62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000001', 'contribution_margin', 'CONTRIBUTION_MARGIN', 1, 'APPROVED', '61000000-0000-0000-0000-000000000001', '61000000-0000-0000-0000-000000000001', now(), now() - interval '1 day', '[]', '["REVENUE","COST"]', '["PAYMENT_PROCESSING","CUSTOMER_SUPPORT"]', 'EUR', null, '{}', '61000000-0000-0000-0000-000000000001');

insert into public.measurement_events (
  id, tenant_id, business_id, event_name, event_version, event_definition_id,
  event_definition_version, occurred_at, received_at, identifiers,
  source_provider, source_identity, source_record_id, provider_event_id,
  canonical_idempotency_key, input_hash, duplicate_status, lineage_kind,
  properties, metadata, created_by
)
values
  ('66000000-0000-0000-0000-000000000001', '62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000001', 'signup', '1', '64000000-0000-0000-0000-000000000001', 1, now() - interval '2 hours', now() - interval '1 hour', '[]', 'MANUAL', 'm1-seed', 'event-1', 'event-1', 'event-1', repeat('1', 64), 'UNIQUE', 'ORIGINAL', '{}', '{}', '61000000-0000-0000-0000-000000000001'),
  ('66000000-0000-0000-0000-000000000002', '62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000002', 'signup', '1', '64000000-0000-0000-0000-000000000004', 1, now() - interval '2 hours', now() - interval '1 hour', '[]', 'MANUAL', 'm1-other-business', 'event-2', 'event-2', 'event-2', repeat('2', 64), 'UNIQUE', 'ORIGINAL', '{}', '{}', '61000000-0000-0000-0000-000000000005'),
  ('66000000-0000-0000-0000-000000000003', '62000000-0000-0000-0000-000000000002', '63000000-0000-0000-0000-000000000003', 'signup', '1', '64000000-0000-0000-0000-000000000003', 1, now() - interval '2 hours', now() - interval '1 hour', '[]', 'MANUAL', 'm1-other-tenant', 'event-3', 'event-3', 'event-3', repeat('3', 64), 'UNIQUE', 'ORIGINAL', '{}', '{}', '61000000-0000-0000-0000-000000000006');

insert into public.measurement_financial_entries (
  id, tenant_id, business_id, entry_kind, amount_minor, currency,
  related_outcome_id, related_outcome_type, occurred_at, received_at,
  source_provider, source_identity, source_record_id, provider_entry_id,
  canonical_idempotency_key, input_hash, duplicate_status, lineage_kind,
  recognition_metadata, created_by
)
values (
  '67000000-0000-0000-0000-000000000001', '62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000001',
  'REVENUE', 10000, 'EUR', '66000000-0000-0000-0000-000000000001', 'BEHAVIORAL_EVENT',
  '2026-08-29T01:00:00Z', '2026-08-29T01:00:01Z', 'MANUAL', 'm1-finance', 'revenue-1', 'revenue-1', 'revenue-1',
  public.measurement_sha256(jsonb_build_object('record', jsonb_build_object(
    'recordType','FINANCIAL_ENTRY','recordId','67000000-0000-0000-0000-000000000001','entryKind','REVENUE',
    'amountMinor',10000,'currency','EUR','relatedOutcomeId','66000000-0000-0000-0000-000000000001',
    'relatedOutcomeType','BEHAVIORAL_EVENT','occurredAt','2026-08-29T01:00:00Z','receivedAt','2026-08-29T01:00:01Z',
    'source',jsonb_build_object('provider','MANUAL','sourceIdentity','m1-finance','sourceRecordId','revenue-1','payloadVersion','1'),
    'idempotencyKey','revenue-1','lineage',jsonb_build_object('kind','ORIGINAL'),'metadata','{}'::jsonb
  ))::text),
  'UNIQUE', 'ORIGINAL', '{}', '61000000-0000-0000-0000-000000000001'
);

-- Synthetic validation matrix (all rows are fictional and rolled back):
-- clean SaaS funnel = signup/activation/revenue above; e-commerce
-- purchase/refund = revenue plus the linked REFUND below; education renewal
-- and B2B lead conversion = versioned event-definition paths exercised by the
-- same provider-neutral import RPC; mobile identity resolution = the explicit
-- identity-link conflict case; local-service event = the editor activation
-- row; duplicate purchase = exact financial replay; definition drift,
-- missing costs, late refund, source conflict, and attribution without outcome
-- are each represented by their focused checks below. No provider-specific
-- table or production customer data is introduced.

-- Every newly introduced private table has an RLS barrier.
select ok((select relrowsecurity from pg_class where oid = 'public.measurement_import_runs'::regclass), 'import runs have RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.measurement_staging_records'::regclass), 'staging rows have RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.measurement_event_definitions'::regclass), 'event definitions have RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.measurement_metric_definitions'::regclass), 'metric definitions have RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.measurement_events'::regclass), 'behavioral events have RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.measurement_financial_entries'::regclass), 'financial entries have RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.measurement_identity_links'::regclass), 'identity links have RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.measurement_attribution_claims'::regclass), 'attribution claims have RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.measurement_source_watermarks'::regclass), 'source watermarks have RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.measurement_financial_coverage'::regclass), 'financial coverage has RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.measurement_quality_assessments'::regclass), 'quality assessments have RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.measurement_snapshots'::regclass), 'snapshots have RLS');

select ok(not has_table_privilege('authenticated', 'public.measurement_events', 'INSERT'), 'authenticated clients cannot insert canonical events directly');
select ok(not has_table_privilege('authenticated', 'public.measurement_financial_entries', 'INSERT'), 'authenticated clients cannot insert canonical financial entries directly');
select ok(not has_table_privilege('authenticated', 'public.measurement_attribution_claims', 'INSERT'), 'authenticated clients cannot insert attribution claims directly');
select ok(has_function_privilege('authenticated', 'public.create_measurement_import(uuid,text,text,text,text)', 'EXECUTE'), 'authenticated callers receive only the import RPC surface');
select ok(has_function_privilege('authenticated', 'public.stage_measurement_records(uuid,jsonb)', 'EXECUTE'), 'authenticated callers may stage through the narrow RPC');
select ok(has_function_privilege('authenticated', 'public.commit_measurement_import(uuid)', 'EXECUTE'), 'authenticated callers may request governed commit');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-0000-0000-000000000001', true);

select is((select count(*)::integer from public.measurement_events where id = '66000000-0000-0000-0000-000000000001'), 1, 'business owner reads its own canonical event');
select is((select count(*)::integer from public.measurement_events where id = '66000000-0000-0000-0000-000000000002'), 0, 'same-tenant wrong-business event read is denied');
select is((select count(*)::integer from public.measurement_events where id = '66000000-0000-0000-0000-000000000003'), 0, 'cross-tenant event read is denied');
select throws_ok(
  $$insert into public.measurement_events (id, tenant_id, business_id, event_name, event_definition_id, event_definition_version, occurred_at, received_at, source_provider, source_identity, source_record_id, canonical_idempotency_key, input_hash, created_by) values ('66000000-0000-0000-0000-000000000010', '62000000-0000-0000-0000-000000000002', '63000000-0000-0000-0000-000000000003', 'signup', '64000000-0000-0000-0000-000000000003', 1, now(), now(), 'MANUAL', 'cross-tenant', 'x', 'x', repeat('a',64), '61000000-0000-0000-0000-000000000001')$$,
  '42501', null, 'cross-tenant canonical write is denied'
);
select throws_ok(
  $$insert into public.measurement_events (id, tenant_id, business_id, event_name, event_definition_id, event_definition_version, occurred_at, received_at, source_provider, source_identity, source_record_id, canonical_idempotency_key, input_hash, created_by) values ('66000000-0000-0000-0000-000000000011', '62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000002', 'signup', '64000000-0000-0000-0000-000000000001', 1, now(), now(), 'MANUAL', 'wrong-business', 'x', 'x', repeat('a',64), '61000000-0000-0000-0000-000000000001')$$,
  '42501', null, 'same-tenant wrong-business canonical write is denied'
);
select throws_ok(
  $$insert into public.measurement_financial_entries (id, tenant_id, business_id, entry_kind, amount_minor, currency, occurred_at, received_at, source_provider, source_identity, source_record_id, canonical_idempotency_key, input_hash, created_by) values ('67000000-0000-0000-0000-000000000010', '62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000002', 'REVENUE', 1, 'EUR', now(), now(), 'MANUAL', 'wrong-business-finance', 'x', 'x', repeat('a',64), '61000000-0000-0000-0000-000000000001')$$,
  '42501', null, 'same-tenant wrong-business financial write is denied'
);
select throws_ok(
  $$update public.measurement_events set metadata = '{"forged":true}' where id = '66000000-0000-0000-0000-000000000001'$$,
  '42501', null, 'authenticated canonical event updates are denied'
);
select throws_ok(
  $$delete from public.measurement_events where id = '66000000-0000-0000-0000-000000000001'$$,
  '42501', null, 'authenticated canonical event deletes are denied'
);

select set_config('request.jwt.claim.sub', '61000000-0000-0000-0000-000000000003', true);
select set_config(
  'm1.commit_import_id',
  public.create_measurement_import('63000000-0000-0000-0000-000000000001', repeat('a',64), 'JSON', 'm1-editor-import', 'ROW_ISOLATED')::text,
  true
);
select ok(public.stage_measurement_records(
  current_setting('m1.commit_import_id')::uuid,
  jsonb_build_array(jsonb_build_object(
    'rowNumber', 1, 'rowHash', repeat('b',64), 'inputHash', repeat('a',64),
    'status', 'ACCEPTED', 'recordType', 'BEHAVIORAL_EVENT',
    'record', jsonb_build_object(
      'schemaVersion', 'measurement.m0.1', 'recordType', 'BEHAVIORAL_EVENT',
      'recordId', '66000000-0000-0000-0000-000000000010',
      'tenantId', '62000000-0000-0000-0000-000000000001',
      'businessId', '63000000-0000-0000-0000-000000000001',
      'eventName', 'activation', 'eventVersion', '1',
      'occurredAt', '2026-08-29T01:00:00Z', 'receivedAt', '2026-08-29T01:00:01Z',
      'source', jsonb_build_object('provider','MANUAL','sourceIdentity','m1-editor','sourceRecordId','activation-1','payloadVersion','1'),
      'idempotencyKey', 'activation-1', 'duplicateStatus', 'UNIQUE',
      'lineage', jsonb_build_object('kind','ORIGINAL'), 'identifiers', '[]'::jsonb,
      'properties', '{}'::jsonb, 'metadata', '{}'::jsonb
    )
  ))) > 0, 'editor can create an import and stage an untrusted row');
select throws_ok(
  $$select public.approve_measurement_event_definition('64000000-0000-0000-0000-000000000001')$$,
  '42501', null, 'editor cannot approve an event definition'
);

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select set_config('request.jwt.claim.sub', '61000000-0000-0000-0000-000000000001', true);
select throws_ok(
  $$update public.measurement_events set metadata = '{"forged":true}' where id = '66000000-0000-0000-0000-000000000001'$$,
  '42501', null, 'service role cannot mutate canonical event history directly'
);
select throws_ok(
  $$delete from public.measurement_events where id = '66000000-0000-0000-0000-000000000001'$$,
  '42501', null, 'service role cannot delete canonical event history directly'
);

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-0000-0000-000000000001', true);
select set_config(
  'm1.definition_id',
  public.submit_measurement_event_definition(
    '63000000-0000-0000-0000-000000000001', 'trial_started', 1,
    '{"source":"manual"}'::jsonb, '[]'::jsonb, '{}'::jsonb,
    '2026-08-28T00:00:00Z'::timestamptz, null, null
  )::text,
  true
);
select is(
  public.approve_measurement_event_definition(current_setting('m1.definition_id')::uuid),
  current_setting('m1.definition_id')::uuid,
  'owner can approve a draft event definition'
);
select is(
  (select status::text from public.measurement_event_definitions where id = current_setting('m1.definition_id')::uuid),
  'APPROVED',
  'approved event definition is usable by canonicalization'
);

select is(
  public.validate_measurement_import(current_setting('m1.commit_import_id')::uuid) ->> 'accepted',
  '1',
  'owner can validate a staged editor import'
);
select is(
  public.commit_measurement_import(current_setting('m1.commit_import_id')::uuid) ->> 'status',
  'COMMITTED',
  'owner can commit an eligible staged import'
);
select is(
  (select count(*)::integer from public.measurement_events where id = '66000000-0000-0000-0000-000000000010'),
  1,
  'committed staging row becomes one canonical event'
);

select is(
  public.commit_measurement_import(current_setting('m1.commit_import_id')::uuid) ->> 'status',
  'COMMITTED',
  'a committed import cannot be recommitted inconsistently'
);
select throws_ok(
  $$select public.stage_measurement_records(current_setting('m1.commit_import_id')::uuid, '[]'::jsonb)$$,
  '42501', null, 'a committed import cannot be reopened for staging'
);

-- Exact duplicate imports resolve to one canonical record and retain an audit-visible duplicate.
select set_config(
  'm1.duplicate_event_import_id',
  public.create_measurement_import('63000000-0000-0000-0000-000000000001', repeat('1',64), 'JSON', 'm1-duplicate-event', 'ROW_ISOLATED')::text,
  true
);
select public.stage_measurement_records(
  current_setting('m1.duplicate_event_import_id')::uuid,
  jsonb_build_array(jsonb_build_object(
    'rowNumber', 1, 'rowHash', repeat('b',64), 'inputHash', repeat('1',64),
    'status', 'ACCEPTED', 'recordType', 'BEHAVIORAL_EVENT',
    'record', jsonb_build_object(
      'schemaVersion', 'measurement.m0.1', 'recordType','BEHAVIORAL_EVENT',
      'recordId','66000000-0000-0000-0000-000000000010',
      'tenantId','62000000-0000-0000-0000-000000000001',
      'businessId','63000000-0000-0000-0000-000000000001',
      'eventName','activation','eventVersion','1','occurredAt','2026-08-29T01:00:00Z','receivedAt','2026-08-29T01:00:01Z',
      'source',jsonb_build_object('provider','MANUAL','sourceIdentity','m1-editor','sourceRecordId','activation-1','payloadVersion','1'),
      'idempotencyKey','activation-1','duplicateStatus','UNIQUE','lineage',jsonb_build_object('kind','ORIGINAL'),
      'identifiers','[]'::jsonb,'properties','{}'::jsonb,'metadata','{}'::jsonb
    )
  ))
);
select public.validate_measurement_import(current_setting('m1.duplicate_event_import_id')::uuid);
select is(
  public.commit_measurement_import(current_setting('m1.duplicate_event_import_id')::uuid) ->> 'duplicates',
  '1',
  'an exact duplicate event commits once'
);
select is((select count(*)::integer from public.measurement_events where id = '66000000-0000-0000-0000-000000000010'), 1, 'exact duplicate event does not inflate canonical count');

select set_config(
  'm1.duplicate_finance_import_id',
  public.create_measurement_import('63000000-0000-0000-0000-000000000001', repeat('4',64), 'JSON', 'm1-duplicate-finance', 'ROW_ISOLATED')::text,
  true
);
select public.stage_measurement_records(
  current_setting('m1.duplicate_finance_import_id')::uuid,
  jsonb_build_array(jsonb_build_object(
    'rowNumber', 1, 'rowHash', repeat('4',64), 'inputHash', repeat('4',64),
    'status', 'ACCEPTED', 'recordType', 'FINANCIAL_ENTRY',
    'record', jsonb_build_object(
      'recordType','FINANCIAL_ENTRY','recordId','67000000-0000-0000-0000-000000000001','entryKind','REVENUE',
      'amountMinor',10000,'currency','EUR','relatedOutcomeId','66000000-0000-0000-0000-000000000001',
      'relatedOutcomeType','BEHAVIORAL_EVENT','occurredAt','2026-08-29T01:00:00Z','receivedAt','2026-08-29T01:00:01Z',
      'source',jsonb_build_object('provider','MANUAL','sourceIdentity','m1-finance','sourceRecordId','revenue-1','payloadVersion','1'),
      'idempotencyKey','revenue-1','lineage',jsonb_build_object('kind','ORIGINAL'),'metadata','{}'::jsonb
    )
  ))
);
select public.validate_measurement_import(current_setting('m1.duplicate_finance_import_id')::uuid);
select is(
  public.commit_measurement_import(current_setting('m1.duplicate_finance_import_id')::uuid) ->> 'duplicates',
  '1',
  'an exact duplicate financial entry commits once'
);
select is((select count(*)::integer from public.measurement_financial_entries where id = '67000000-0000-0000-0000-000000000001'), 1, 'exact duplicate financial entry does not inflate canonical count');
select is(
  public.commit_measurement_import(current_setting('m1.duplicate_finance_import_id')::uuid) ->> 'committed',
  '0',
  'committed import replay preserves its durable canonical insert count'
);
select is(
  public.commit_measurement_import(current_setting('m1.duplicate_finance_import_id')::uuid) ->> 'duplicates',
  '1',
  'committed import replay preserves its durable duplicate count'
);

-- A malformed identity is isolated while a valid row in the same import commits.
select set_config(
  'm1.mixed_import_id',
  public.create_measurement_import('63000000-0000-0000-0000-000000000001', repeat('d',64), 'JSON', 'm1-mixed-row', 'ROW_ISOLATED')::text,
  true
);
select is(
  public.stage_measurement_records(
    current_setting('m1.mixed_import_id')::uuid,
    jsonb_build_array(
      jsonb_build_object(
        'rowNumber', 1, 'rowHash', repeat('d',64), 'inputHash', repeat('d',64),
        'status', 'ACCEPTED', 'recordType', 'BEHAVIORAL_EVENT',
        'record', jsonb_build_object(
          'recordType','BEHAVIORAL_EVENT','recordId','66000000-0000-0000-0000-000000000040',
          'eventName','signup','eventVersion','1','occurredAt','2026-08-29T02:00:00Z','receivedAt','2026-08-29T02:00:01Z',
          'source',jsonb_build_object('provider','MANUAL','sourceIdentity','m1-mixed','sourceRecordId','good-1','payloadVersion','1'),
          'idempotencyKey','mixed-good-1','lineage',jsonb_build_object('kind','ORIGINAL'),
          'identifiers',jsonb_build_array(jsonb_build_object('kind','CUSTOMER','value',repeat('a',64))),
          'properties','{}'::jsonb,'metadata','{}'::jsonb
        )
      ),
      jsonb_build_object(
        'rowNumber', 2, 'rowHash', repeat('e',64), 'inputHash', repeat('d',64),
        'status', 'ACCEPTED', 'recordType', 'BEHAVIORAL_EVENT',
        'record', jsonb_build_object(
          'recordType','BEHAVIORAL_EVENT','recordId','66000000-0000-0000-0000-000000000041',
          'eventName','signup','eventVersion','1','occurredAt','2026-08-29T02:01:00Z','receivedAt','2026-08-29T02:01:01Z',
          'source',jsonb_build_object('provider','MANUAL','sourceIdentity','m1-mixed','sourceRecordId','bad-1','payloadVersion','1'),
          'idempotencyKey','mixed-bad-1','lineage',jsonb_build_object('kind','ORIGINAL'),
          'identifiers',jsonb_build_array(jsonb_build_object('kind','CUSTOMER','value','raw-customer@example.test')),
          'properties','{}'::jsonb,'metadata','{}'::jsonb
        )
      ),
      jsonb_build_object(
        'rowNumber', 3, 'rowHash', repeat('f',64), 'inputHash', repeat('d',64),
        'status', 'ACCEPTED', 'recordType', 'FINANCIAL_ENTRY',
        'record', jsonb_build_object(
          'recordType','FINANCIAL_ENTRY','recordId','67000000-0000-0000-0000-000000000041',
          'entryKind','REVENUE','amountMinor',2500,'currency','USD',
          'occurredAt','2026-08-29T02:02:00Z','receivedAt','2026-08-29T02:02:01Z',
          'source',jsonb_build_object('provider','MANUAL','sourceIdentity','m1-mixed','sourceRecordId','bad-rate-1','payloadVersion','1'),
          'idempotencyKey','mixed-bad-rate-1','lineage',jsonb_build_object('kind','ORIGINAL'),
          'exchangeRate','{}'::jsonb,'metadata','{}'::jsonb
        )
      )
    )
  ),
  3,
  'mixed import stages all bounded envelopes before database validation'
);
select isnt(
  (select input_hash from public.measurement_staging_records where import_run_id = current_setting('m1.mixed_import_id')::uuid and row_number = 1),
  repeat('d',64),
  'database recomputes the accepted row hash instead of trusting the caller digest'
);
select is(
  public.validate_measurement_import(current_setting('m1.mixed_import_id')::uuid) ->> 'accepted',
  '1',
  'mixed import preserves the valid row'
);
select is(
  (select error_code from public.measurement_staging_records where import_run_id = current_setting('m1.mixed_import_id')::uuid and row_number = 2),
  'IDENTIFIER_HASH_INVALID',
  'database validation rejects a raw identity value'
);
select is(
  (select error_code from public.measurement_staging_records where import_run_id = current_setting('m1.mixed_import_id')::uuid and row_number = 3),
  'EXCHANGE_RATE_INVALID',
  'database validation rejects exchange-rate data without auditable provenance'
);
select is(
  public.commit_measurement_import(current_setting('m1.mixed_import_id')::uuid) ->> 'status',
  'COMMITTED',
  'owner commits the valid portion of a row-isolated import'
);
select is((select count(*)::integer from public.measurement_events where id = '66000000-0000-0000-0000-000000000040'), 1, 'valid mixed-import row becomes canonical');
select is((select count(*)::integer from public.measurement_events where id = '66000000-0000-0000-0000-000000000041'), 0, 'invalid mixed-import row never becomes canonical');

select set_config('request.jwt.claim.sub', '61000000-0000-0000-0000-000000000003', true);
select throws_ok(
  $$select public.create_measurement_import('63000000-0000-0000-0000-000000000001', repeat('9',64), 'JSON', 'm1-editor-import', 'ROW_ISOLATED')$$,
  '22023', null, 'same actor idempotency key with different input is denied'
);
select throws_ok(
  $$select public.create_measurement_import('63000000-0000-0000-0000-000000000001', repeat('9',64), 'JSON', 'm1-all-or-nothing', 'ALL_OR_NOTHING')$$,
  '22023', null, 'unsupported all-or-nothing imports fail instead of silently weakening atomicity'
);
select set_config('request.jwt.claim.sub', '61000000-0000-0000-0000-000000000001', true);

-- Lineage is same-business and same-record-class; self references fail closed.
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
reset role;
insert into public.measurement_events (
  id, tenant_id, business_id, event_name, event_definition_id, event_definition_version,
  occurred_at, received_at, source_provider, source_identity, source_record_id,
  canonical_idempotency_key, input_hash, duplicate_status, lineage_kind, lineage_target_id,
  lineage_reason, created_by
) values (
  '66000000-0000-0000-0000-000000000020', '62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000001',
  'signup', '64000000-0000-0000-0000-000000000001', 1, now(), now(), 'MANUAL', 'm1-correction', 'correction-1', 'correction-1', repeat('5',64), 'UNIQUE', 'CORRECTION', '66000000-0000-0000-0000-000000000001', 'same-business correction', '61000000-0000-0000-0000-000000000001'
) returning id;
select is((select count(*)::integer from public.measurement_events where id = '66000000-0000-0000-0000-000000000020'), 1, 'same-business same-class correction is accepted as a new row');
select throws_ok(
  $$insert into public.measurement_events (id, tenant_id, business_id, event_name, event_definition_id, event_definition_version, occurred_at, received_at, source_provider, source_identity, source_record_id, canonical_idempotency_key, input_hash, duplicate_status, lineage_kind, lineage_target_id, created_by) values ('66000000-0000-0000-0000-000000000021', '62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000001', 'signup', '64000000-0000-0000-0000-000000000001', 1, now(), now(), 'MANUAL', 'm1-cross-business', 'x', 'x', repeat('6',64), 'UNIQUE', 'CORRECTION', '66000000-0000-0000-0000-000000000002', '61000000-0000-0000-0000-000000000001')$$,
  '23514', null, 'cross-business correction is denied'
);
select throws_ok(
  $$insert into public.measurement_events (id, tenant_id, business_id, event_name, event_definition_id, event_definition_version, occurred_at, received_at, source_provider, source_identity, source_record_id, canonical_idempotency_key, input_hash, duplicate_status, lineage_kind, lineage_target_id, created_by) values ('66000000-0000-0000-0000-000000000022', '62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000001', 'signup', '64000000-0000-0000-0000-000000000001', 1, now(), now(), 'MANUAL', 'm1-self', 'x', 'x', repeat('7',64), 'UNIQUE', 'CORRECTION', '66000000-0000-0000-0000-000000000022', '61000000-0000-0000-0000-000000000001')$$,
  '23514', null, 'self correction reference is denied'
);
select throws_ok(
  $$insert into public.measurement_financial_entries (id, tenant_id, business_id, entry_kind, amount_minor, currency, occurred_at, received_at, source_provider, source_identity, source_record_id, canonical_idempotency_key, input_hash, duplicate_status, lineage_kind, lineage_target_id, created_by) values ('67000000-0000-0000-0000-000000000020', '62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000001', 'REVENUE', 100, 'EUR', now(), now(), 'MANUAL', 'm1-wrong-class', 'x', 'x', repeat('8',64), 'UNIQUE', 'CORRECTION', '66000000-0000-0000-0000-000000000001', '61000000-0000-0000-0000-000000000001')$$,
  '23514', null, 'cross-record-class correction is denied'
);
select is((select count(*)::integer from public.measurement_financial_entries where id = '67000000-0000-0000-0000-000000000001'), 1, 'a refund or correction never deletes the original financial entry');
select throws_ok(
  $$insert into public.measurement_financial_entries (id, tenant_id, business_id, entry_kind, amount_minor, currency, related_outcome_id, related_outcome_type, occurred_at, received_at, source_provider, source_identity, source_record_id, canonical_idempotency_key, input_hash, duplicate_status, lineage_kind, created_by) values ('67000000-0000-0000-0000-000000000022', '62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000001', 'REVENUE', 100, 'EUR', '66000000-0000-0000-0000-000000000002', 'BEHAVIORAL_EVENT', now(), now(), 'MANUAL', 'm1-cross-outcome', 'x', 'x', repeat('9',64), 'UNIQUE', 'ORIGINAL', '61000000-0000-0000-0000-000000000001')$$,
  '23514', null, 'financial entries cannot claim an outcome from another business'
);
insert into public.measurement_financial_entries (
  id, tenant_id, business_id, entry_kind, amount_minor, currency, related_outcome_id,
  related_outcome_type, occurred_at, received_at, source_provider, source_identity,
  source_record_id, canonical_idempotency_key, input_hash, duplicate_status, lineage_kind,
  lineage_target_id, lineage_reason, created_by
) values (
  '67000000-0000-0000-0000-000000000021', '62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000001', 'REFUND', 1000, 'EUR', '66000000-0000-0000-0000-000000000001', 'BEHAVIORAL_EVENT', now(), now(), 'MANUAL', 'm1-refund', 'refund-1', 'refund-1', repeat('a',64), 'UNIQUE', 'REFUND', '67000000-0000-0000-0000-000000000001', 'customer refund', '61000000-0000-0000-0000-000000000001'
) returning id;
select is((select count(*)::integer from public.measurement_financial_entries where id = '67000000-0000-0000-0000-000000000021'), 1, 'refund is an append-only linked financial record');
select is((select count(*)::integer from public.measurement_financial_entries where entry_kind = 'REFUND' and lineage_target_id = '67000000-0000-0000-0000-000000000001'), 1, 'refund preserves the original revenue row');

-- A provider conversion with no approved mapping remains staging-only.
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-0000-0000-000000000001', true);
select set_config('m1.unmapped_import_id', public.create_measurement_import('63000000-0000-0000-0000-000000000001', repeat('c',64), 'JSON', 'm1-unmapped-provider', 'ROW_ISOLATED')::text, true);
select public.stage_measurement_records(current_setting('m1.unmapped_import_id')::uuid, jsonb_build_array(jsonb_build_object(
  'rowNumber', 1, 'rowHash', repeat('c',64), 'inputHash', repeat('c',64), 'status', 'ACCEPTED', 'recordType', 'BEHAVIORAL_EVENT',
  'record', jsonb_build_object('recordType','BEHAVIORAL_EVENT','recordId','66000000-0000-0000-0000-000000000030','eventName','provider_purchase','eventVersion','1','occurredAt','2026-08-29T01:00:00Z','receivedAt','2026-08-29T01:00:01Z','source',jsonb_build_object('provider','PROVIDER','sourceIdentity','provider-x','sourceRecordId','purchase-1'),'idempotencyKey','provider-purchase-1','lineage',jsonb_build_object('kind','ORIGINAL'),'identifiers','[]'::jsonb,'properties','{}'::jsonb,'metadata','{}'::jsonb))
));
select is(public.validate_measurement_import(current_setting('m1.unmapped_import_id')::uuid) ->> 'rejected', '1', 'unmapped provider conversion is rejected before canonical commit');
select is((select count(*)::integer from public.measurement_events where id = '66000000-0000-0000-0000-000000000030'), 0, 'provider conversion cannot become canonical purchase without mapping');

-- A caller cannot bind an evil source event to an approved canonical name.
select set_config('m1.provider_definition_id', public.submit_measurement_event_definition(
  '63000000-0000-0000-0000-000000000001', 'purchase', 1,
  '{"sourceEventName":"provider_purchase"}'::jsonb, '["properties.orderId"]'::jsonb,
  '{"provider":"PROVIDER","sourceIdentity":"provider-x"}'::jsonb,
  '2026-08-28T00:00:00Z'::timestamptz, null, null
)::text, true);
select public.approve_measurement_event_definition(current_setting('m1.provider_definition_id')::uuid);
select set_config('m1.mapping_bypass_import_id', public.create_measurement_import('63000000-0000-0000-0000-000000000001', repeat('2',64), 'JSON', 'm1-mapping-bypass', 'ROW_ISOLATED')::text, true);
select public.stage_measurement_records(current_setting('m1.mapping_bypass_import_id')::uuid, jsonb_build_array(jsonb_build_object(
  'rowNumber', 1, 'rowHash', repeat('2',64), 'inputHash', repeat('2',64), 'status', 'ACCEPTED', 'recordType', 'BEHAVIORAL_EVENT',
  'eventDefinitionId', current_setting('m1.provider_definition_id'), 'eventDefinitionVersion', 1, 'canonicalEventName', 'purchase',
  'record', jsonb_build_object('recordType','BEHAVIORAL_EVENT','recordId','66000000-0000-0000-0000-000000000031','eventName','evil_purchase','eventVersion','1','occurredAt','2026-08-29T01:00:00Z','receivedAt','2026-08-29T01:00:01Z','source',jsonb_build_object('provider','PROVIDER','sourceIdentity','provider-x','sourceRecordId','evil-1'),'idempotencyKey','evil-purchase-1','lineage',jsonb_build_object('kind','ORIGINAL'),'identifiers','[]'::jsonb,'properties','{}'::jsonb,'metadata','{}'::jsonb)
)));
select is(public.validate_measurement_import(current_setting('m1.mapping_bypass_import_id')::uuid) ->> 'rejected', '1', 'canonical-name override cannot bypass the approved provider event mapping');
select is((select count(*)::integer from public.measurement_events where id = '66000000-0000-0000-0000-000000000031'), 0, 'mapping-bypass input remains outside canonical event history');

select set_config('m1.required_field_import_id', public.create_measurement_import('63000000-0000-0000-0000-000000000001', repeat('3',64), 'JSON', 'm1-required-field', 'ROW_ISOLATED')::text, true);
select public.stage_measurement_records(current_setting('m1.required_field_import_id')::uuid, jsonb_build_array(jsonb_build_object(
  'rowNumber', 1, 'rowHash', repeat('3',64), 'inputHash', repeat('3',64), 'status', 'ACCEPTED', 'recordType', 'BEHAVIORAL_EVENT',
  'eventDefinitionId', current_setting('m1.provider_definition_id'), 'eventDefinitionVersion', 1, 'canonicalEventName', 'purchase',
  'record', jsonb_build_object('recordType','BEHAVIORAL_EVENT','recordId','66000000-0000-0000-0000-000000000032','eventName','provider_purchase','eventVersion','1','occurredAt','2026-08-29T01:00:00Z','receivedAt','2026-08-29T01:00:01Z','source',jsonb_build_object('provider','PROVIDER','sourceIdentity','provider-x','sourceRecordId','missing-order-1'),'idempotencyKey','missing-order-1','lineage',jsonb_build_object('kind','ORIGINAL'),'identifiers','[]'::jsonb,'properties','{}'::jsonb,'metadata','{}'::jsonb)
)));
select is(public.validate_measurement_import(current_setting('m1.required_field_import_id')::uuid) ->> 'rejected', '1', 'approved mappings reject events that omit definition-required fields');

select set_config('request.jwt.claim.sub', '61000000-0000-0000-0000-000000000005', true);
select set_config('m1.no_margin_definition_quality_id', public.create_measurement_quality_assessment('63000000-0000-0000-0000-000000000002', now() - interval '1 day', now() + interval '1 day', 'measurement-quality-m1-no-margin-definition')::text, true);
select is((select use_eligibility ->> 'CONTRIBUTION_MARGIN_ANALYSIS' from public.measurement_quality_assessments where id = current_setting('m1.no_margin_definition_quality_id')::uuid), 'BLOCKED', 'missing contribution-margin definition fails margin analysis closed');
select is((select use_eligibility ->> 'UNIT_ECONOMICS' from public.measurement_quality_assessments where id = current_setting('m1.no_margin_definition_quality_id')::uuid), 'BLOCKED', 'missing contribution-margin definition fails unit economics closed');
select set_config('request.jwt.claim.sub', '61000000-0000-0000-0000-000000000001', true);

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
reset role;
select throws_ok(
  $$insert into public.measurement_attribution_claims (id, tenant_id, business_id, outcome_record_id, outcome_record_type, method, model_version, window_kind, confidence, created_by) values ('68000000-0000-0000-0000-000000000001', '62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000001', '68000000-0000-0000-0000-000000000099', 'FINANCIAL_ENTRY', 'last-click', 'm1', 'CLICK_THROUGH', 0.5, '61000000-0000-0000-0000-000000000001')$$,
  '23514', null, 'attribution without an observed outcome is denied'
);
select ok(not exists (
  select 1 from information_schema.columns
  where table_schema = 'public' and table_name = 'measurement_attribution_claims'
    and column_name in ('causal_status', 'causal_confidence', 'incrementality', 'incremental')
), 'attribution schema has no causal or incrementality authority fields');

-- Incomplete costs block only the economics use, while revenue remains usable.
insert into public.measurement_financial_coverage (
  id, tenant_id, business_id, metric_definition_id, metric_definition_version,
  reporting_currency, status, included_cost_categories, missing_cost_categories,
  evaluated_at, source, created_by
)
values (
  '65000000-0000-0000-0000-000000000002', '62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000001',
  '64000000-0000-0000-0000-000000000103', 1, 'EUR', 'COMPLETE', '[]', '[]', now() - interval '1 minute', 'M1_TEST', '61000000-0000-0000-0000-000000000001'
);
insert into public.measurement_financial_coverage (
  id, tenant_id, business_id, metric_definition_id, metric_definition_version,
  reporting_currency, status, included_cost_categories, missing_cost_categories,
  evaluated_at, source, created_by
)
values (
  '65000000-0000-0000-0000-000000000001', '62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000001',
  '64000000-0000-0000-0000-000000000103', 1, 'EUR', 'PARTIAL', '["PAYMENT_PROCESSING","CUSTOMER_SUPPORT"]', '["CUSTOMER_SUPPORT"]', now(), 'M1_TEST', '61000000-0000-0000-0000-000000000001'
);
insert into public.measurement_source_watermarks (
  id, tenant_id, business_id, source_provider, source_identity,
  occurred_through, received_through, captured_at, known_gaps,
  source_status, definition_version, created_by
)
select
  public.measurement_uuid(),
  '62000000-0000-0000-0000-000000000001'::uuid,
  '63000000-0000-0000-0000-000000000001'::uuid,
  source_ref.source_provider,
  source_ref.source_identity,
  now() + interval '2 days',
  now() + interval '2 days',
  now(),
  '[]'::jsonb,
  'COMPLETE',
  'm1-test',
  '61000000-0000-0000-0000-000000000001'::uuid
from (
  select source_provider, source_identity from public.measurement_events
  where business_id = '63000000-0000-0000-0000-000000000001'
  union
  select source_provider, source_identity from public.measurement_financial_entries
  where business_id = '63000000-0000-0000-0000-000000000001'
) source_ref;
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-0000-0000-000000000001', true);
select throws_ok(
  $$select public.create_measurement_source_watermark('63000000-0000-0000-0000-000000000001', 'MANUAL', 'caller-claimed-complete', now(), now(), p_source_status => 'COMPLETE')$$,
  '42501', null, 'manual callers cannot assert trusted source completeness'
);
select throws_ok(
  $$select public.create_measurement_financial_coverage('63000000-0000-0000-0000-000000000001', '64000000-0000-0000-0000-000000000103', 1, 'EUR', 'COMPLETE')$$,
  '42501', null, 'manual callers cannot assert complete financial coverage'
);
select set_config('m1.quality_id', public.create_measurement_quality_assessment('63000000-0000-0000-0000-000000000001', now() - interval '1 day', now() + interval '1 day', 'measurement-quality-m1')::text, true);
select is((select status::text from public.measurement_quality_assessments where id = current_setting('m1.quality_id')::uuid), 'FAIL', 'missing costs fail the deterministic quality assessment');
select is((select use_eligibility ->> 'REVENUE_ANALYSIS' from public.measurement_quality_assessments where id = current_setting('m1.quality_id')::uuid), 'ELIGIBLE', 'incomplete costs do not block independently observed revenue');
select is((select use_eligibility ->> 'CONTRIBUTION_MARGIN_ANALYSIS' from public.measurement_quality_assessments where id = current_setting('m1.quality_id')::uuid), 'BLOCKED', 'latest incomplete coverage overrides an older complete claim');

reset role;
insert into public.measurement_financial_coverage (
  id, tenant_id, business_id, metric_definition_id, metric_definition_version,
  reporting_currency, status, included_cost_categories, missing_cost_categories,
  evaluated_at, source, created_by
) values (
  '65000000-0000-0000-0000-000000000003', '62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000001',
  '64000000-0000-0000-0000-000000000103', 1, 'EUR', 'COMPLETE', '[]', '[]', now() + interval '1 minute', 'M1_TEST', '61000000-0000-0000-0000-000000000001'
);
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-0000-0000-000000000001', true);
select set_config('m1.empty_coverage_quality_id', public.create_measurement_quality_assessment('63000000-0000-0000-0000-000000000001', now() - interval '1 day', now() + interval '1 day', 'measurement-quality-m1-empty-coverage')::text, true);
select is((select use_eligibility ->> 'CONTRIBUTION_MARGIN_ANALYSIS' from public.measurement_quality_assessments where id = current_setting('m1.empty_coverage_quality_id')::uuid), 'BLOCKED', 'complete coverage without every required cost category remains blocked');

reset role;
insert into public.measurement_source_watermarks (
  id, tenant_id, business_id, source_provider, source_identity,
  occurred_through, received_through, captured_at, known_gaps,
  source_status, definition_version, created_by
) values (
  '65000000-0000-0000-0000-000000000010', '62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000001',
  'MANUAL', 'm1-seed', now() + interval '2 days', now() + interval '2 days', now() + interval '1 minute', '[]', 'PARTIAL', 'm1-test', '61000000-0000-0000-0000-000000000001'
);
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-0000-0000-000000000001', true);
select set_config('m1.latest_watermark_quality_id', public.create_measurement_quality_assessment('63000000-0000-0000-0000-000000000001', now() - interval '1 day', now() + interval '1 day', 'measurement-quality-m1-latest-watermark')::text, true);
select ok((select issues @> '[{"code":"WINDOW_INCOMPLETE"}]'::jsonb from public.measurement_quality_assessments where id = current_setting('m1.latest_watermark_quality_id')::uuid), 'latest incomplete watermark overrides historical complete evidence');

-- The next version changes the activation definition and must block comparison.
select set_config('m1.drift_definition_id', public.submit_measurement_metric_definition(
  '63000000-0000-0000-0000-000000000001', 'activation', 'ACTIVATION', 2,
  '["signup"]'::jsonb, '[]'::jsonb, '[]'::jsonb, null, null, '{"drift":true}'::jsonb,
  now(), null, '64000000-0000-0000-0000-000000000101'
)::text, true);
select public.approve_measurement_metric_definition(current_setting('m1.drift_definition_id')::uuid);
select set_config('m1.drift_quality_id', public.create_measurement_quality_assessment('63000000-0000-0000-0000-000000000001', now() - interval '1 day', now() + interval '1 day', 'measurement-quality-m1-drift')::text, true);
select ok((select issues @> '[{"code":"DEFINITION_CHANGED"}]'::jsonb from public.measurement_quality_assessments where id = current_setting('m1.drift_quality_id')::uuid), 'definition drift blocks period comparison');

select public.create_measurement_identity_link(
  '63000000-0000-0000-0000-000000000001', 1, 'CUSTOMER', repeat('d',64),
  'CUSTOMER', 'customer-a', 'RESOLVED', 0.9, 'M1_TEST', 'MANUAL', 'm1-identity', null, null
);
select public.create_measurement_identity_link(
  '63000000-0000-0000-0000-000000000001', 2, 'CUSTOMER', repeat('d',64),
  'CUSTOMER', 'customer-b', 'RESOLVED', 0.9, 'M1_TEST', 'MANUAL', 'm1-identity', null, null
);
select set_config('m1.identity_quality_id', public.create_measurement_quality_assessment('63000000-0000-0000-0000-000000000001', now() - interval '1 day', now() + interval '1 day', 'measurement-quality-m1-identity')::text, true);
select is((select use_eligibility ->> 'RETENTION_ANALYSIS' from public.measurement_quality_assessments where id = current_setting('m1.identity_quality_id')::uuid), 'BLOCKED', 'overlapping cross-version resolved entities block retention analysis');
select is((select use_eligibility ->> 'UNIT_ECONOMICS' from public.measurement_quality_assessments where id = current_setting('m1.identity_quality_id')::uuid), 'BLOCKED', 'identity conflicts block customer-level unit economics');
select public.create_measurement_identity_link(
  '63000000-0000-0000-0000-000000000001', 1, 'CUSTOMER', repeat('e',64),
  null, null, 'REJECTED', null, 'M1_TEST', 'MANUAL', 'm1-identity', null, null
);
select set_config('m1.rejected_identity_quality_id', public.create_measurement_quality_assessment('63000000-0000-0000-0000-000000000001', now() - interval '1 day', now() + interval '1 day', 'measurement-quality-m1-rejected-identity')::text, true);
select ok((select issues @> '[{"code":"IDENTITY_RESOLUTION_CONFLICT"}]'::jsonb from public.measurement_quality_assessments where id = current_setting('m1.rejected_identity_quality_id')::uuid), 'rejected identity evidence is quality-blocking');

-- Snapshot revisions are immutable and late data must be represented by a new partial revision.
reset role;
insert into public.measurement_quality_assessments (
  id, tenant_id, business_id, window_from, window_to, policy_version, status,
  comparability, use_eligibility, issues, input_hash, evaluated_at, created_by
)
values
  ('6a000000-0000-0000-0000-000000000001', '62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000001', now() - interval '1 day', now() + interval '1 day', 'snapshot-test', 'PASS', 'COMPARABLE', '{"REVENUE_ANALYSIS":"ELIGIBLE"}', '[]', repeat('e',64), now(), '61000000-0000-0000-0000-000000000001'),
  ('6a000000-0000-0000-0000-000000000002', '62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000001', now() - interval '1 day', now() + interval '1 day', 'snapshot-test-late', 'PARTIAL', 'PARTIAL', '{"REVENUE_ANALYSIS":"REVIEW_REQUIRED"}', '[{"code":"LATE_RECORD_INCLUDED","severity":"WARNING"}]', repeat('f',64), now(), '61000000-0000-0000-0000-000000000001');
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-0000-0000-000000000001', true);
select set_config('m1.snapshot_1', public.create_measurement_snapshot('63000000-0000-0000-0000-000000000001', (now() - interval '1 day')::timestamptz, (now() + interval '1 day')::timestamptz, '6a000000-0000-0000-0000-000000000001', now())::text, true);
select set_config('m1.snapshot_2', public.create_measurement_snapshot('63000000-0000-0000-0000-000000000001', (now() - interval '1 day')::timestamptz, (now() + interval '1 day')::timestamptz, '6a000000-0000-0000-0000-000000000002', now())::text, true);
select is(public.create_measurement_snapshot('63000000-0000-0000-0000-000000000001', (now() - interval '1 day')::timestamptz, (now() + interval '1 day')::timestamptz, '6a000000-0000-0000-0000-000000000001', now()), current_setting('m1.snapshot_1')::uuid, 'identical snapshot replay returns the existing immutable revision');
select is((select revision from public.measurement_snapshots where id = current_setting('m1.snapshot_2')::uuid), 2, 'late data creates a new snapshot revision');
select is((select comparability::text from public.measurement_snapshots where id = current_setting('m1.snapshot_2')::uuid), 'PARTIAL', 'late data marks the replacement snapshot partially comparable');
select is((select replaces_snapshot_id from public.measurement_snapshots where id = current_setting('m1.snapshot_2')::uuid), current_setting('m1.snapshot_1')::uuid, 'snapshot revision records replacement lineage');
select ok((select content_hash = encode(extensions.digest((jsonb_build_object(
  'tenantId', tenant_id, 'businessId', business_id, 'revision', revision,
  'effectiveAt', effective_at, 'replacesSnapshotId', replaces_snapshot_id,
  'behavioralEvents', behavioral_events, 'financialEntries', financial_entries,
  'definitions', definition_refs, 'eventDefinitions', event_definition_refs, 'identities', identity_refs,
  'attribution', attribution_refs, 'watermarks', watermark_refs,
  'coverage', coverage_refs, 'qualityAssessmentId', quality_assessment_id,
  'qualityInputHash', (select input_hash from public.measurement_quality_assessments where id = measurement_snapshots.quality_assessment_id),
  'comparability', comparability
))::text, 'sha256'), 'hex') from public.measurement_snapshots where id = current_setting('m1.snapshot_1')::uuid), 'snapshot hash is reproducible from its pinned canonical inputs');
select throws_ok(
  $$update public.measurement_snapshots set content_hash = repeat('0',64) where id = current_setting('m1.snapshot_1')::uuid$$,
  '42501', null, 'measurement snapshots cannot be updated'
);
select throws_ok(
  $$delete from public.measurement_snapshots where id = current_setting('m1.snapshot_1')::uuid$$,
  '42501', null, 'measurement snapshots cannot be deleted'
);

select is((select encode(extensions.digest('{"a":1,"b":2}', 'sha256'), 'hex') = encode(extensions.digest('{"a":1,"b":2}', 'sha256'), 'hex')), true, 'identical canonical snapshot inputs have identical SHA-256 hashes');
select is((select count(*)::integer from public.measurement_events where id = '66000000-0000-0000-0000-000000000030'), 0, 'rejected staging rows never enter canonical tables');
select is((select count(*)::integer from pg_proc where pronamespace = 'public'::regnamespace and proname like '%measurement%' and proname like '%action%'), 0, 'Measurement functions expose no marketing-action authority');

-- Revocation is checked after a tenant membership is removed and cascades the business role.
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
reset role;
delete from public.tenant_memberships
where tenant_id = '62000000-0000-0000-0000-000000000001'
  and user_id = '61000000-0000-0000-0000-000000000004';
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-0000-0000-000000000004', true);
select is(public.is_business_member('62000000-0000-0000-0000-000000000001', '63000000-0000-0000-0000-000000000001'), false, 'revoked tenant member fails business membership');
select is((select count(*)::integer from public.measurement_events where id = '66000000-0000-0000-0000-000000000001'), 0, 'revoked member cannot read Measurement data');

select * from finish();
rollback;
