-- Additive, disabled until a business explicitly configures research authority.
create table public.research_engine_policies (
 business_id uuid primary key references public.businesses(id) on delete cascade,
 tenant_id uuid not null references public.tenants(id), actor_id uuid not null references auth.users(id),
 policy jsonb not null, updated_at timestamptz not null default now()
);
create table public.research_engine_runs (
 id uuid primary key, tenant_id uuid not null references public.tenants(id),
 business_id uuid not null references public.businesses(id) on delete cascade,
 actor_id uuid not null references auth.users(id), trigger_key text not null,
 revision integer not null, status text not null, run jsonb not null,
 held_microusd bigint not null check(held_microusd>=0), spent_microusd bigint not null default 0 check(spent_microusd>=0),
 lease_id uuid, lease_until timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(business_id,trigger_key), unique(id,tenant_id,business_id)
);
create unique index research_engine_one_active on public.research_engine_runs(business_id) where status='active';
create index research_engine_budget on public.research_engine_runs(tenant_id,created_at);
create index research_engine_actor on public.research_engine_runs(actor_id);
create index research_policy_scope on public.research_engine_policies(tenant_id,actor_id);
create table public.research_engine_history (
 run_id uuid not null, tenant_id uuid not null, business_id uuid not null, revision integer not null,
 run jsonb not null, created_at timestamptz not null default now(), primary key(run_id,revision),
 foreign key(run_id,tenant_id,business_id) references public.research_engine_runs(id,tenant_id,business_id) on delete cascade
);
create index research_history_scope on public.research_engine_history(tenant_id,business_id);
alter table public.research_engine_policies enable row level security;
alter table public.research_engine_runs enable row level security;
alter table public.research_engine_history enable row level security;
revoke all on public.research_engine_policies,public.research_engine_runs,public.research_engine_history from public,anon,authenticated,service_role;
grant select on public.research_engine_policies,public.research_engine_runs,public.research_engine_history to authenticated;
grant select,insert,update on public.research_engine_policies,public.research_engine_runs to service_role;
grant select,insert on public.research_engine_history to service_role;
create policy research_policy_read on public.research_engine_policies for select to authenticated using(public.has_business_role(tenant_id,business_id,array['owner','admin','editor','viewer']::public.tenant_role[]));
create policy research_run_read on public.research_engine_runs for select to authenticated using(public.has_business_role(tenant_id,business_id,array['owner','admin','editor','viewer']::public.tenant_role[]));
create policy research_history_read on public.research_engine_history for select to authenticated using(public.has_business_role(tenant_id,business_id,array['owner','admin','editor','viewer']::public.tenant_role[]));

create function public.research_engine_authority(p_actor_id uuid,p_business_id uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare v_policy public.research_engine_policies%rowtype; v_product bigint; v_professional bigint; v_execution bigint;
begin
 if current_user<>'service_role' then raise exception using errcode='42501',message='Trusted research service required'; end if;
 select p.* into v_policy from public.research_engine_policies p
 join public.businesses b on b.id=p.business_id and b.tenant_id=p.tenant_id
 join public.business_memberships bm on bm.business_id=b.id and bm.tenant_id=b.tenant_id and bm.user_id=p_actor_id
 join public.tenant_memberships tm on tm.tenant_id=b.tenant_id and tm.user_id=bm.user_id
 where b.id=p_business_id and b.archived_at is null and bm.role in ('owner','admin','editor') and p.actor_id=p_actor_id;
 if not found or v_policy.policy->>'enabled' is distinct from 'true' or v_policy.policy->>'ownerId' is distinct from p_actor_id::text
 or nullif(v_policy.policy->>'consentVersion','') is null then raise exception using errcode='42501',message='Active research consent and membership required'; end if;
 -- Account inference must still have its existing explicit business consent.
 if not exists(select 1 from public.ai_judgment_policies p where p.business_id=p_business_id and p.tenant_id=v_policy.tenant_id and p.policy->>'enabled'='true'
 and nullif(p.policy->>'consentVersion','') is not null and (p.policy->'approvedModels') @> (v_policy.policy->'approvedModels'))
 then raise exception using errcode='42501',message='Existing AI account consent is required'; end if;
 select revision into v_product from experiment_ledger_private.product_decision_revisions where tenant_id=v_policy.tenant_id and business_id=p_business_id;
 select revision into v_professional from experiment_ledger_private.professional_decision_revision where singleton;
 select revision into v_execution from ai_judgment_private.execution_revisions where business_id=p_business_id;
 return jsonb_build_object('tenantId',v_policy.tenant_id,'businessId',p_business_id,'actorId',p_actor_id,'policy',v_policy.policy,
 'product',v_product::text,'professional',v_professional::text,'execution',coalesce(v_execution,0)::text);
end; $$;

create function public.configure_research_engine(p_actor_id uuid,p_business_id uuid,p_policy jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare v_tenant uuid;
begin
 if current_user<>'service_role' then raise exception using errcode='42501',message='Trusted research service required'; end if;
 select b.tenant_id into v_tenant from public.businesses b
 join public.business_memberships bm on bm.business_id=b.id and bm.tenant_id=b.tenant_id and bm.user_id=p_actor_id
 join public.tenant_memberships tm on tm.tenant_id=b.tenant_id and tm.user_id=bm.user_id
 where b.id=p_business_id and b.archived_at is null and bm.role in ('owner','admin');
 if not found or p_policy->>'ownerId' is distinct from p_actor_id::text then raise exception using errcode='42501',message='Business owner or admin required'; end if;
 if (p_policy->>'maxRunMicrousd')::bigint not between 1 and 100000000 or (p_policy->>'dailyMicrousd')::bigint<(p_policy->>'maxRunMicrousd')::bigint
 or (p_policy->>'maxCalls')::int not between 8 and 80 or (p_policy->>'maxTasks')::int not between 2 and 20
 or (p_policy->>'concurrency')::int not between 1 and 4 or (p_policy->>'refreshHours')::int not between 1 and 720
 then raise exception using errcode='22023',message='Invalid research limits'; end if;
 insert into public.research_engine_policies(business_id,tenant_id,actor_id,policy) values(p_business_id,v_tenant,p_actor_id,p_policy)
 on conflict(business_id) do update set actor_id=excluded.actor_id,policy=excluded.policy,updated_at=now();
 return p_policy;
end; $$;

create function public.mutate_research_engine(p_operation text,p_actor_id uuid,p_business_id uuid,p_run_id uuid,
 p_revision integer default 0,p_lease uuid default null,p_run jsonb default null) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare v_row public.research_engine_runs%rowtype; v_authority jsonb; v_next jsonb; v_total bigint; v_cap bigint; v_tenant uuid; v_valid boolean;
begin
 if current_user<>'service_role' then raise exception using errcode='42501',message='Trusted research service required'; end if;
 select b.tenant_id into v_tenant from public.businesses b
 join public.business_memberships bm on bm.business_id=b.id and bm.tenant_id=b.tenant_id and bm.user_id=p_actor_id
 join public.tenant_memberships tm on tm.tenant_id=b.tenant_id and tm.user_id=bm.user_id
 where b.id=p_business_id and b.archived_at is null and bm.role in ('owner','admin','editor');
 -- Only the trusted worker read may reconcile a mission after its initiating actor loses access.
 -- User-facing readers still use RLS; this fallback grants no configuration or dispatch authority.
 if not found and p_operation='read' then
   select tenant_id into v_tenant from public.research_engine_runs
   where id=p_run_id and business_id=p_business_id and actor_id=p_actor_id;
 end if;
 if not found then raise exception using errcode='42501',message='Business write access required'; end if;
 perform pg_advisory_xact_lock(hashtextextended('research-budget:'||v_tenant::text,0));
 if p_operation='begin' then
   v_authority:=public.research_engine_authority(p_actor_id,p_business_id);
   select * into v_row from public.research_engine_runs where business_id=p_business_id and trigger_key=p_run->>'triggerKey';
   if found then return v_row.run; end if;
   select * into v_row from public.research_engine_runs where business_id=p_business_id and status='active';
   if found then return v_row.run; end if;
   if p_run->>'version' is distinct from 'research-intelligence.v1' or p_run->>'id' is distinct from p_run_id::text
   or p_run->>'actorId' is distinct from p_actor_id::text or p_run->>'tenantId' is distinct from v_tenant::text or p_run->>'businessId' is distinct from p_business_id::text
   or p_run->'policy' is distinct from v_authority->'policy' or p_run->>'status' is distinct from 'active'
   or p_run->>'phase' is distinct from 'plan' or p_run->>'spentMicrousd' is distinct from '0' or p_run->'candidates'<>'[]'::jsonb
   or p_run#>>'{context,sourceRevisions,product}' is distinct from v_authority->>'product'
   or p_run#>>'{context,sourceRevisions,professional}' is distinct from v_authority->>'professional'
   or p_run#>>'{context,executionRevision}' is distinct from v_authority->>'execution'
   then raise exception using errcode='40001',message='Mission scope, authority or initial state changed'; end if;
   select coalesce(sum(held_microusd),0) into v_total from public.research_engine_runs where tenant_id=v_tenant
     and (created_at>now()-interval '24 hours' or held_microusd>spent_microusd);
   select min((policy->>'dailyMicrousd')::bigint) into v_cap from public.research_engine_policies where tenant_id=v_tenant and policy->>'enabled'='true';
   if v_total+(p_run#>>'{policy,maxRunMicrousd}')::bigint>v_cap then raise exception using errcode='22023',message='Research daily budget exhausted'; end if;
   v_next:=p_run||jsonb_build_object('revision',1);
   insert into public.research_engine_runs(id,tenant_id,business_id,actor_id,trigger_key,revision,status,run,held_microusd)
   values(p_run_id,v_tenant,p_business_id,p_actor_id,p_run->>'triggerKey',1,'active',v_next,(p_run#>>'{policy,maxRunMicrousd}')::bigint);
 else
   select * into v_row from public.research_engine_runs where id=p_run_id and tenant_id=v_tenant and business_id=p_business_id for update;
   if not found then raise exception using errcode='42501',message='Mission unavailable'; end if;
   if p_operation='cancel' then
     if v_row.status='external_outcome_unknown' then return v_row.run; end if;
     v_next:=v_row.run||jsonb_build_object('status','cancelled','stopReason','Research was stopped by the operator.');
   elsif p_operation='handoff' then
     if v_row.status not in ('ready','needs_evidence') or v_row.revision<>p_revision or p_run-'handoffs' is distinct from v_row.run-'handoffs'
     then raise exception using errcode='40001',message='Mission changed before proposal handoff'; end if;
     v_next:=p_run;
   else
     begin v_authority:=public.research_engine_authority(v_row.actor_id,p_business_id);
     exception when insufficient_privilege then v_authority:=null; end;
     v_valid:=v_authority is not null and v_authority->'policy'=v_row.run->'policy'
       and v_authority->>'product' is not distinct from v_row.run#>>'{context,sourceRevisions,product}'
       and v_authority->>'professional' is not distinct from v_row.run#>>'{context,sourceRevisions,professional}'
       and v_authority->>'execution' is not distinct from v_row.run#>>'{context,executionRevision}';
     v_valid:=coalesce(v_valid,false) and not exists(select 1 from jsonb_array_elements(v_row.run#>'{context,evidence}') e where e->>'validUntil' is not null and (e->>'validUntil')::timestamptz<=now());
     if v_row.status='active' and (not coalesce(v_valid,false) or (v_row.run->>'deadline')::timestamptz<=now()
       or (v_row.lease_id is not null and v_row.lease_until<now())) then
       v_next:=v_row.run||jsonb_build_object('status',case when v_row.lease_id is not null then 'external_outcome_unknown' else 'stale_context' end,
         'stopReason','Research stopped because its permission, evidence, time allowance or worker lease changed.');
     elsif p_operation='read' then return v_row.run;
     elsif p_operation='claim' then
       if v_row.status<>'active' then return v_row.run; end if;
       if v_row.revision<>p_revision or v_row.lease_id is not null or p_lease is null then raise exception using errcode='40001',message='Mission already claimed'; end if;
       update public.research_engine_runs set lease_id=p_lease,lease_until=now()+interval '4 minutes' where id=p_run_id;
       return v_row.run;
     elsif p_operation in ('checkpoint','finish') then
       if v_row.lease_id is distinct from p_lease or p_lease is null
       or (v_row.revision<>p_revision and v_row.status<>'cancelled')
       or p_run->>'id' is distinct from v_row.run->>'id' or p_run->>'tenantId' is distinct from v_row.run->>'tenantId'
       or p_run->>'businessId' is distinct from v_row.run->>'businessId' or p_run->>'actorId' is distinct from v_row.run->>'actorId'
       or p_run->'policy' is distinct from v_row.run->'policy' or p_run->>'triggerKey' is distinct from v_row.run->>'triggerKey'
       or (p_run->>'spentMicrousd')::bigint<v_row.spent_microusd or (p_run->>'spentMicrousd')::bigint>v_row.held_microusd
       then raise exception using errcode='40001',message='Mission checkpoint or budget changed'; end if;
       v_next:=p_run;
       if v_row.status<>'active' then v_next:=v_next||jsonb_build_object('status',v_row.status,'stopReason',v_row.run->>'stopReason'); end if;
     else raise exception using errcode='22023',message='Unknown research operation'; end if;
   end if;
   v_next:=v_next||jsonb_build_object('revision',v_row.revision+1);
   update public.research_engine_runs set run=v_next,revision=revision+1,status=v_next->>'status',spent_microusd=(v_next->>'spentMicrousd')::bigint,
    held_microusd=case when v_next->>'status' in ('active','external_outcome_unknown') or (p_operation='cancel' and lease_id is not null)
      or exists(select 1 from jsonb_array_elements(v_next->'tasks') t where nullif(t->>'operationId','') is not null and t->'receipt'='null'::jsonb and t->>'status' in ('running','failed'))
      then held_microusd else (v_next->>'spentMicrousd')::bigint end,
    lease_id=case when p_operation in ('checkpoint','cancel') and v_next->>'status' in ('active','cancelled') then lease_id else null end,
    lease_until=case when p_operation='checkpoint' and v_next->>'status'='active' then now()+interval '4 minutes' else lease_until end,
    updated_at=now() where id=p_run_id;
 end if;
 insert into public.research_engine_history(run_id,tenant_id,business_id,revision,run) values(p_run_id,v_tenant,p_business_id,(v_next->>'revision')::int,v_next);
 return v_next;
end; $$;
revoke all on function public.research_engine_authority(uuid,uuid),public.configure_research_engine(uuid,uuid,jsonb),public.mutate_research_engine(text,uuid,uuid,uuid,integer,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.research_engine_authority(uuid,uuid),public.configure_research_engine(uuid,uuid,jsonb),public.mutate_research_engine(text,uuid,uuid,uuid,integer,uuid,jsonb) to service_role;
