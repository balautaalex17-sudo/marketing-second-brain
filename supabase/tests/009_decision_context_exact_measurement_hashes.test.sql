begin;

select plan(16);
select set_config('request.jwt.claim.role', 'service_role', true);

select has_function(
  'public',
  'load_measurement_snapshot_record_hashes',
  array['uuid', 'uuid', 'jsonb'],
  'Decision Context exact-hash function exists'
);
select ok(
  has_function_privilege(
    'authenticated',
    'public.load_measurement_snapshot_record_hashes(uuid,uuid,jsonb)',
    'EXECUTE'
  ),
  'authenticated actors may execute the exact-hash reader'
);
select ok(
  not has_function_privilege(
    'anon',
    'public.load_measurement_snapshot_record_hashes(uuid,uuid,jsonb)',
    'EXECUTE'
  ),
  'anonymous callers cannot execute the exact-hash reader'
);
select ok(
  not has_function_privilege(
    'service_role',
    'public.load_measurement_snapshot_record_hashes(uuid,uuid,jsonb)',
    'EXECUTE'
  ),
  'service role cannot bypass the authenticated actor boundary'
);
select is(
  (
    select routine.provolatile::text
    from pg_proc routine
    where routine.oid = 'public.load_measurement_snapshot_record_hashes(uuid,uuid,jsonb)'::regprocedure
  ),
  's',
  'the exact-hash reader is declared read-only stable'
);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data
)
values
  ('81000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bridge-owner@example.test', 'not-used', now(), '{}', '{}'),
  ('81000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bridge-viewer@example.test', 'not-used', now(), '{}', '{}'),
  ('81000000-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bridge-other-business@example.test', 'not-used', now(), '{}', '{}'),
  ('81000000-0000-4000-8000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bridge-other-tenant@example.test', 'not-used', now(), '{}', '{}'),
  ('81000000-0000-4000-8000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bridge-business-only@example.test', 'not-used', now(), '{}', '{}');

insert into public.tenants (id, name, slug, created_by)
values
  ('82000000-0000-4000-8000-000000000001', 'Decision Context Tenant A', 'decision-context-tenant-a', '81000000-0000-4000-8000-000000000001'),
  ('82000000-0000-4000-8000-000000000002', 'Decision Context Tenant B', 'decision-context-tenant-b', '81000000-0000-4000-8000-000000000004');

insert into public.tenant_memberships (tenant_id, user_id, role)
values
  ('82000000-0000-4000-8000-000000000001', '81000000-0000-4000-8000-000000000001', 'owner'),
  ('82000000-0000-4000-8000-000000000001', '81000000-0000-4000-8000-000000000002', 'viewer'),
  ('82000000-0000-4000-8000-000000000001', '81000000-0000-4000-8000-000000000003', 'owner'),
  ('82000000-0000-4000-8000-000000000002', '81000000-0000-4000-8000-000000000004', 'owner');

insert into public.businesses (id, tenant_id, name, slug, created_by)
values
  ('83000000-0000-4000-8000-000000000001', '82000000-0000-4000-8000-000000000001', 'Decision Context Business A', 'decision-context-business-a', '81000000-0000-4000-8000-000000000001'),
  ('83000000-0000-4000-8000-000000000002', '82000000-0000-4000-8000-000000000001', 'Decision Context Business B', 'decision-context-business-b', '81000000-0000-4000-8000-000000000003'),
  ('83000000-0000-4000-8000-000000000003', '82000000-0000-4000-8000-000000000002', 'Decision Context Business C', 'decision-context-business-c', '81000000-0000-4000-8000-000000000004');

insert into public.business_memberships (tenant_id, business_id, user_id, role)
values
  ('82000000-0000-4000-8000-000000000001', '83000000-0000-4000-8000-000000000001', '81000000-0000-4000-8000-000000000002', 'viewer'),
  ('82000000-0000-4000-8000-000000000001', '83000000-0000-4000-8000-000000000001', '81000000-0000-4000-8000-000000000005', 'viewer')
on conflict do nothing;

insert into public.measurement_quality_assessments (
  id, tenant_id, business_id, window_from, window_to, policy_version,
  status, comparability, use_eligibility, issues, input_hash,
  evaluated_at, created_by, created_at
)
values
  (
    '84000000-0000-4000-8000-000000000001',
    '82000000-0000-4000-8000-000000000001',
    '83000000-0000-4000-8000-000000000001',
    '2026-08-01T00:00:00Z', '2026-08-02T00:00:00Z', 'm1.test',
    'PASS', 'COMPARABLE', '{"REVENUE_ANALYSIS":"ELIGIBLE"}', '[]', repeat('a', 64),
    '2026-08-02T01:00:00Z', '81000000-0000-4000-8000-000000000001',
    '2026-08-02T01:00:00Z'
  ),
  (
    '84000000-0000-4000-8000-000000000002',
    '82000000-0000-4000-8000-000000000001',
    '83000000-0000-4000-8000-000000000002',
    '2026-08-01T00:00:00Z', '2026-08-02T00:00:00Z', 'm1.test',
    'PASS', 'COMPARABLE', '{"REVENUE_ANALYSIS":"ELIGIBLE"}', '[]', repeat('b', 64),
    '2026-08-02T01:00:00Z', '81000000-0000-4000-8000-000000000003',
    '2026-08-02T01:00:00Z'
  ),
  (
    '84000000-0000-4000-8000-000000000003',
    '82000000-0000-4000-8000-000000000002',
    '83000000-0000-4000-8000-000000000003',
    '2026-08-01T00:00:00Z', '2026-08-02T00:00:00Z', 'm1.test',
    'PASS', 'COMPARABLE', '{"REVENUE_ANALYSIS":"ELIGIBLE"}', '[]', repeat('c', 64),
    '2026-08-02T01:00:00Z', '81000000-0000-4000-8000-000000000004',
    '2026-08-02T01:00:00Z'
  );

insert into public.measurement_financial_entries (
  id, tenant_id, business_id, entry_kind, amount_minor, currency,
  occurred_at, received_at, source_provider, source_identity,
  source_record_id, canonical_idempotency_key, input_hash, created_by
)
values (
  '85000000-0000-4000-8000-000000000001',
  '82000000-0000-4000-8000-000000000001',
  '83000000-0000-4000-8000-000000000001',
  'REVENUE', 9007199254740993, 'EUR',
  '2026-08-01T12:00:00Z', '2026-08-01T12:01:00Z',
  'MANUAL', 'decision-context-exact-number', 'exact-number-1',
  'decision-context-exact-number-1', repeat('d', 64),
  '81000000-0000-4000-8000-000000000001'
);

select set_config(
  'decision_context.expected_hash',
  (
    select public.measurement_sha256(to_jsonb(assessment)::text)
    from public.measurement_quality_assessments assessment
    where assessment.id = '84000000-0000-4000-8000-000000000001'
  ),
  true
);

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '81000000-0000-4000-8000-000000000002', true);

select is(
  (
    select result.record_hash
    from public.load_measurement_snapshot_record_hashes(
      '82000000-0000-4000-8000-000000000001',
      '83000000-0000-4000-8000-000000000001',
      '[{"record_kind":"QUALITY_ASSESSMENT","record_id":"84000000-0000-4000-8000-000000000001"}]'
    ) result
  ),
  current_setting('decision_context.expected_hash'),
  'an authorized viewer receives the exact PostgreSQL row hash'
);
select is(
  (
    select result.amount_minor
    from public.load_measurement_snapshot_record_hashes(
      '82000000-0000-4000-8000-000000000001',
      '83000000-0000-4000-8000-000000000001',
      '[{"record_kind":"FINANCIAL_ENTRY","record_id":"85000000-0000-4000-8000-000000000001"}]'
    ) result
  ),
  '9007199254740993',
  'financial amount_minor is returned as exact PostgreSQL text beyond JavaScript safe integer range'
);
select is(
  (
    select result.amount_minor
    from public.load_measurement_snapshot_record_hashes(
      '82000000-0000-4000-8000-000000000001',
      '83000000-0000-4000-8000-000000000001',
      '[{"record_kind":"QUALITY_ASSESSMENT","record_id":"84000000-0000-4000-8000-000000000001"}]'
    ) result
  ),
  null::text,
  'non-financial exact-hash rows do not invent an amount_minor value'
);
select is(
  (
    select count(*)::integer
    from public.load_measurement_snapshot_record_hashes(
      '82000000-0000-4000-8000-000000000001',
      '83000000-0000-4000-8000-000000000001',
      '[{"record_kind":"QUALITY_ASSESSMENT","record_id":"84000000-0000-4000-8000-000000000001"}]'
    )
  ),
  1,
  'the exact-hash reader returns every requested same-scope row exactly once'
);
select throws_ok(
  $$select * from public.load_measurement_snapshot_record_hashes(
    '82000000-0000-4000-8000-000000000001',
    '83000000-0000-4000-8000-000000000002',
    '[{"record_kind":"QUALITY_ASSESSMENT","record_id":"84000000-0000-4000-8000-000000000002"}]'
  )$$,
  '42501', null, 'same-tenant wrong-business access is denied'
);
select throws_ok(
  $$select * from public.load_measurement_snapshot_record_hashes(
    '82000000-0000-4000-8000-000000000002',
    '83000000-0000-4000-8000-000000000003',
    '[{"record_kind":"QUALITY_ASSESSMENT","record_id":"84000000-0000-4000-8000-000000000003"}]'
  )$$,
  '42501', null, 'cross-tenant access is denied'
);

select set_config('request.jwt.claim.sub', '81000000-0000-4000-8000-000000000005', true);
select throws_ok(
  $$select * from public.load_measurement_snapshot_record_hashes(
    '82000000-0000-4000-8000-000000000001',
    '83000000-0000-4000-8000-000000000001',
    '[{"record_kind":"QUALITY_ASSESSMENT","record_id":"84000000-0000-4000-8000-000000000001"}]'
  )$$,
  '42501', null, 'business membership without tenant membership is denied'
);

select set_config('request.jwt.claim.sub', '81000000-0000-4000-8000-000000000002', true);
select throws_ok(
  $$select * from public.load_measurement_snapshot_record_hashes(
    '82000000-0000-4000-8000-000000000001',
    '83000000-0000-4000-8000-000000000001',
    '[{"record_kind":"QUALITY_ASSESSMENT","record_id":"84000000-0000-4000-8000-000000000002"}]'
  )$$,
  'P0002', null, 'a cross-business record cannot be hashed through an authorized scope'
);
select throws_ok(
  $$select * from public.load_measurement_snapshot_record_hashes(
    '82000000-0000-4000-8000-000000000001',
    '83000000-0000-4000-8000-000000000001',
    '[{"record_kind":"QUALITY_ASSESSMENT","record_id":"84000000-0000-4000-8000-000000000001","record_hash":"forged"}]'
  )$$,
  '22023', null, 'caller-supplied hash fields are rejected'
);
select throws_ok(
  $$select * from public.load_measurement_snapshot_record_hashes(
    '82000000-0000-4000-8000-000000000001',
    '83000000-0000-4000-8000-000000000001',
    '[{"record_kind":"QUALITY_ASSESSMENT","record_id":"84000000-0000-4000-8000-000000000001"},{"record_kind":"QUALITY_ASSESSMENT","record_id":"84000000-0000-4000-8000-000000000001"}]'
  )$$,
  '22023', null, 'duplicate record requests are rejected'
);
select throws_ok(
  $$select * from public.load_measurement_snapshot_record_hashes(
    '82000000-0000-4000-8000-000000000001',
    '83000000-0000-4000-8000-000000000001',
    '[]'
  )$$,
  '22023', null, 'empty hash requests are rejected'
);

select * from finish();
rollback;
