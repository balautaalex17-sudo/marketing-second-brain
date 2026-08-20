begin;

select plan(21);

insert into auth.users (
  id,
  instance_id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data
)
values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'owner-a@example.test', 'not-used-in-test', now(), '{}', '{}'),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'owner-b@example.test', 'not-used-in-test', now(), '{}', '{}'),
  ('00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'viewer@example.test', 'not-used-in-test', now(), '{}', '{}'),
  ('00000000-0000-0000-0000-0000000000d4', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@example.test', 'not-used-in-test', now(), '{}', '{}'),
  ('00000000-0000-0000-0000-0000000000e5', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'onboarding@example.test', 'not-used-in-test', now(), '{}', '{}'),
  ('00000000-0000-0000-0000-0000000000f6', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'editor@example.test', 'not-used-in-test', now(), '{}', '{}');

select ok(
  exists (select 1 from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'),
  'auth user provisioning creates a profile'
);

insert into public.tenants (id, name, slug, created_by)
values
  ('10000000-0000-0000-0000-0000000000a1', 'Tenant A', 'tenant-a', '00000000-0000-0000-0000-0000000000a1'),
  ('10000000-0000-0000-0000-0000000000b2', 'Tenant B', 'tenant-b', '00000000-0000-0000-0000-0000000000b2');

insert into public.tenant_memberships (tenant_id, user_id, role)
values
  ('10000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a1', 'owner'),
  ('10000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000b2', 'owner'),
  ('10000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000c3', 'viewer'),
  ('10000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000d4', 'admin'),
  ('10000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000f6', 'editor');

insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type)
values ('10000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a1', 'tenant.created', 'tenant');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', true);
select is((select count(*)::integer from public.tenants where id = '10000000-0000-0000-0000-0000000000a1'), 1, 'owner reads their tenant');
select is((select count(*)::integer from public.tenants where id = '10000000-0000-0000-0000-0000000000b2'), 0, 'owner cannot read another tenant');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b2', true);
select is((select count(*)::integer from public.tenants where id = '10000000-0000-0000-0000-0000000000a1'), 0, 'User B cannot read Tenant A');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c3', true);
select is((select count(*)::integer from public.tenants where id = '10000000-0000-0000-0000-0000000000a1'), 1, 'viewer reads their own tenant');
update public.tenants set name = 'Viewer changed this' where id = '10000000-0000-0000-0000-0000000000a1';
reset role;
select is((select name from public.tenants where id = '10000000-0000-0000-0000-0000000000a1'), 'Tenant A', 'viewer cannot update a tenant');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f6', true);
select throws_ok(
  $$update public.tenant_memberships set role = 'viewer' where tenant_id = '10000000-0000-0000-0000-0000000000a1' and user_id = '00000000-0000-0000-0000-0000000000f6'$$,
  '42501',
  'permission denied for table tenant_memberships',
  'editor cannot mutate a membership role through direct membership mutation'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000d4', true);
update public.tenants set name = 'Tenant A updated by admin' where id = '10000000-0000-0000-0000-0000000000a1';
reset role;
select is((select name from public.tenants where id = '10000000-0000-0000-0000-0000000000a1'), 'Tenant A updated by admin', 'admin can update allowed tenant fields');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000d4', true);
select throws_ok(
  $$update public.tenant_memberships set role = 'owner' where tenant_id = '10000000-0000-0000-0000-0000000000a1' and user_id = '00000000-0000-0000-0000-0000000000d4'$$,
  '42501',
  'permission denied for table tenant_memberships',
  'admin cannot promote themselves to owner through direct membership mutation'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', true);
update public.tenants set name = 'Tenant A updated by owner' where id = '10000000-0000-0000-0000-0000000000a1';
reset role;
select is((select name from public.tenants where id = '10000000-0000-0000-0000-0000000000a1'), 'Tenant A updated by owner', 'owner can update a tenant');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e5', true);
select ok(public.create_tenant_with_owner('Atomic Tenant', 'atomic tenant') is not null, 'onboarding function returns a tenant id');
reset role;
select ok(exists (select 1 from public.tenants where slug = 'atomic-tenant'), 'onboarding creates a normalized tenant');
select ok(
  exists (
    select 1
    from public.tenant_memberships membership
    join public.tenants tenant on tenant.id = membership.tenant_id
    where tenant.slug = 'atomic-tenant'
      and membership.user_id = '00000000-0000-0000-0000-0000000000e5'
      and membership.role = 'owner'
  ),
  'onboarding atomically creates the owner membership'
);
select ok(
  exists (select 1 from public.audit_logs where action = 'tenant.created' and metadata ->> 'source' = 'onboarding'),
  'onboarding atomically records a safe audit event'
);

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000d4', true);
select is((select count(*)::integer from public.audit_logs where tenant_id = '10000000-0000-0000-0000-0000000000a1'), 1, 'admin can read tenant audit logs');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c3', true);
select is((select count(*)::integer from public.audit_logs where tenant_id = '10000000-0000-0000-0000-0000000000a1'), 0, 'viewer cannot read tenant audit logs');
select throws_ok(
  $$insert into public.audit_logs (action) values ('browser.fabricated')$$,
  '42501',
  'permission denied for table audit_logs',
  'browser role cannot fabricate an audit log'
);
select throws_ok(
  $$update public.audit_logs set action = 'changed'$$,
  '42501',
  'permission denied for table audit_logs',
  'audit logs are append-only because browser updates are denied'
);
select throws_ok(
  $$delete from public.audit_logs$$,
  '42501',
  'permission denied for table audit_logs',
  'audit logs are append-only because browser deletes are denied'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b2', true);
select is((select count(*)::integer from public.audit_logs where tenant_id = '10000000-0000-0000-0000-0000000000a1'), 0, 'another tenant cannot read Tenant A audit logs');
reset role;

set local role anon;
select throws_ok(
  $$select * from public.tenants$$,
  '42501',
  'permission denied for table tenants',
  'anonymous users are denied tenant reads'
);
reset role;

select * from finish();
rollback;
