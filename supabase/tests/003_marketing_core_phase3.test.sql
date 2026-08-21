begin;

select plan(10);

select ok(exists(select 1 from pg_enum where enumlabel = 'REFERENCE_ONLY' and enumtypid = 'public.rights_status'::regtype), 'REFERENCE_ONLY is available in rights status');
select ok(exists(select 1 from pg_enum where enumlabel = 'CREATIVE_COMMONS' and enumtypid = 'public.rights_status'::regtype), 'CREATIVE_COMMONS is available in rights status');
select is(
  (select coalesce(sum(row_count), 0)::bigint from (
    select count(*)::bigint as row_count from public.sources union all
    select count(*)::bigint from public.source_versions union all
    select count(*)::bigint from public.claims
  ) counts),
  0::bigint,
  'Phase 3 migration does not seed the production knowledge corpus'
);

select set_config('request.jwt.claim.role', 'service_role', true);
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values ('00000000-0000-0000-0000-0000000003a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'phase3-owner@example.test', 'not-used', now(), '{}', '{}');
insert into public.tenants (id, name, slug, created_by)
values ('30000000-0000-0000-0000-0000000003a1', 'Phase 3 Fixture Tenant', 'phase-3-fixture-tenant', '00000000-0000-0000-0000-0000000003a1');
insert into public.tenant_memberships (tenant_id, user_id, role)
values ('30000000-0000-0000-0000-0000000003a1', '00000000-0000-0000-0000-0000000003a1', 'owner');
insert into public.sources (id, tenant_id, scope, source_type, rights_status, title, created_by)
values ('40000000-0000-0000-0000-0000000003a1', '30000000-0000-0000-0000-0000000003a1', 'TENANT', 'OFFICIAL_DOCUMENTATION', 'REFERENCE_ONLY', 'Reference-only fixture', '00000000-0000-0000-0000-0000000003a1');
insert into public.sources (id, tenant_id, scope, source_type, rights_status, title, store_full_text, created_by)
values ('40000000-0000-0000-0000-0000000003a2', '30000000-0000-0000-0000-0000000003a1', 'TENANT', 'OFFICIAL_DOCUMENTATION', 'LICENSED_COMMERCIAL', 'Licensed fixture', true, '00000000-0000-0000-0000-0000000003a1');
select ok(
  (select store_metadata and store_original_summary and not store_short_excerpt and not store_full_text and not create_embeddings and not fine_tune and not redistribute and not commercial_internal_use from public.sources where id = '40000000-0000-0000-0000-0000000003a1'),
  'reference-only defaults retain metadata and original notes but no copied or derived use'
);
select ok(
  has_column_privilege('authenticated', 'public.sources', 'store_metadata', 'UPDATE'),
  'authenticated receives the narrow Phase 3 permission-column update grant'
);

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000003a1', true);
update public.sources set store_metadata = false where id = '40000000-0000-0000-0000-0000000003a1';
select is(
  (select store_metadata from public.sources where id = '40000000-0000-0000-0000-0000000003a1'),
  false,
  'authenticated tenant owner can update an allowed draft source permission'
);
select throws_ok(
  $$update public.sources set create_embeddings = true where id = '40000000-0000-0000-0000-0000000003a1'$$,
  '23514',
  null,
  'reference-only material cannot authorize embeddings'
);
select throws_ok(
  $$update public.sources set store_full_text = true where id = '40000000-0000-0000-0000-0000000003a1'$$,
  '23514',
  null,
  'reference-only material cannot authorize full-text storage'
);
select throws_ok(
  $$update public.sources set rights_expires_at = now() - interval '1 day' where id = '40000000-0000-0000-0000-0000000003a2'$$,
  'P0001',
  'Expired source rights cannot authorize source copying or derived reuse.',
  'expired rights block a new full-text authorization write'
);
reset role;
select ok(
  not has_function_privilege('authenticated', 'public.enforce_source_rights_permissions()', 'execute'),
  'rights trigger function is not callable by authenticated users'
);

select * from finish();
rollback;
