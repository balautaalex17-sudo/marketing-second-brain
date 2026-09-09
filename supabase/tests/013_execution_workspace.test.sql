-- Rollback-only synthetic fixtures. Run after the complete migration chain, never against production.
begin;
select plan(21);
insert into auth.users(id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data) values
('e1000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','execution-owner-a@example.test','unused',now(),'{}','{}'),
('e1000000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','execution-owner-b@example.test','unused',now(),'{}','{}'),
('e1000000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','execution-viewer@example.test','unused',now(),'{}','{}');
insert into public.tenants(id,name,slug,created_by) values
('e2000000-0000-4000-8000-000000000001','Execution A','execution-a-fixture','e1000000-0000-4000-8000-000000000001'),
('e2000000-0000-4000-8000-000000000002','Execution B','execution-b-fixture','e1000000-0000-4000-8000-000000000002');
insert into public.tenant_memberships(tenant_id,user_id,role) values
('e2000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000001','owner'),
('e2000000-0000-4000-8000-000000000002','e1000000-0000-4000-8000-000000000002','owner'),
('e2000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000003','viewer');
insert into public.businesses(id,tenant_id,name,slug,created_by) values
('e3000000-0000-4000-8000-000000000001','e2000000-0000-4000-8000-000000000001','Execution A','execution-a','e1000000-0000-4000-8000-000000000001'),
('e3000000-0000-4000-8000-000000000002','e2000000-0000-4000-8000-000000000002','Execution B','execution-b','e1000000-0000-4000-8000-000000000002'),
('e3000000-0000-4000-8000-000000000003','e2000000-0000-4000-8000-000000000001','Execution A private','execution-a-private','e1000000-0000-4000-8000-000000000001');
insert into public.business_memberships(tenant_id,business_id,user_id,role) values
('e2000000-0000-4000-8000-000000000001','e3000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000001','owner'),
('e2000000-0000-4000-8000-000000000002','e3000000-0000-4000-8000-000000000002','e1000000-0000-4000-8000-000000000002','owner'),
('e2000000-0000-4000-8000-000000000001','e3000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000003','viewer');

select ok((select relrowsecurity from pg_class where oid='public.execution_workspace_records'::regclass), 'records enforce RLS');
select ok((select relrowsecurity from pg_class where oid='public.execution_workspace_revisions'::regclass), 'history enforces RLS');
select ok(not has_table_privilege('anon','public.execution_workspace_records','select'), 'anon cannot read records');
select ok(not has_table_privilege('authenticated','public.execution_workspace_records','insert'), 'clients cannot insert arbitrary state');
select ok(not has_table_privilege('authenticated','public.execution_workspace_records','update'), 'clients cannot overwrite reviews');
select ok(not has_table_privilege('authenticated','public.execution_workspace_revisions','delete'), 'clients cannot erase audit history');
select ok(not has_table_privilege('service_role','public.execution_workspace_revisions','update'), 'service cannot rewrite revision history');
select ok(not has_function_privilege('authenticated','public.save_execution_workspace_record(uuid,uuid,uuid,uuid,integer,uuid,jsonb)','execute'), 'client cannot call trusted writer');
select ok(not has_function_privilege('anon','public.load_execution_workspace(uuid)','execute'), 'anon cannot load workspace');

-- Direct fixture insert under the test owner; it grants no execution authority.
insert into public.execution_workspace_records(id,tenant_id,business_id,revision,record) values
('e4000000-0000-4000-8000-000000000001','e2000000-0000-4000-8000-000000000001','e3000000-0000-4000-8000-000000000001',1,'{"fixture":"A"}'),
('e4000000-0000-4000-8000-000000000002','e2000000-0000-4000-8000-000000000002','e3000000-0000-4000-8000-000000000002',1,'{"fixture":"B"}'),
('e4000000-0000-4000-8000-000000000003','e2000000-0000-4000-8000-000000000001','e3000000-0000-4000-8000-000000000003',1,'{"fixture":"A-private"}');
set local role authenticated;
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000003',true);
select is((select count(*)::integer from public.execution_workspace_records), 1, 'viewer sees only explicit business membership');
select is(jsonb_array_length(public.load_execution_workspace('e3000000-0000-4000-8000-000000000001')),1,'viewer reads current business through RPC');
select is(jsonb_array_length(public.load_execution_workspace('e3000000-0000-4000-8000-000000000002')),0,'different tenant denied');
select is(jsonb_array_length(public.load_execution_workspace('e3000000-0000-4000-8000-000000000003')),0,'same tenant different business denied');
select throws_ok($$update public.execution_workspace_records set revision=2$$,'42501',null,'direct mutation denied');
reset role;
set local role service_role;
select throws_ok($$select public.save_execution_workspace_record('e2000000-0000-4000-8000-000000000001','e3000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000003','e4000000-0000-4000-8000-000000000001',1,'e5000000-0000-4000-8000-000000000001','{}')$$,'42501',null,'viewer cannot write through service');
select throws_ok($$select public.save_execution_workspace_record('e2000000-0000-4000-8000-000000000002','e3000000-0000-4000-8000-000000000002','e1000000-0000-4000-8000-000000000001','e4000000-0000-4000-8000-000000000001',1,'e5000000-0000-4000-8000-000000000001','{}')$$,'42501',null,'forged business actor denied');
select throws_ok($$select public.save_execution_workspace_record('e2000000-0000-4000-8000-000000000001','e3000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000001','e4000000-0000-4000-8000-000000000001',0,'e5000000-0000-4000-8000-000000000001','{}')$$,'40001',null,'stale revision rejected');
select throws_ok($$select public.save_execution_workspace_record('e2000000-0000-4000-8000-000000000001','e3000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000001','e4000000-0000-4000-8000-000000000001',1,'e5000000-0000-4000-8000-000000000001','{}')$$,'22023',null,'invalid envelope rejected');
reset role;
delete from public.business_memberships where user_id='e1000000-0000-4000-8000-000000000003';
set local role authenticated;
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000003',true);
select is(jsonb_array_length(public.load_execution_workspace('e3000000-0000-4000-8000-000000000001')),0,'revocation removes read access');
reset role;
select is((select count(*)::integer from public.execution_workspace_revisions where tenant_id::text like 'e2000000%'),0,'denied writes create no audit revision');
select is((select revision from public.execution_workspace_records where id='e4000000-0000-4000-8000-000000000001'),1,'denied writes leave state unchanged');
select * from finish();
rollback;
