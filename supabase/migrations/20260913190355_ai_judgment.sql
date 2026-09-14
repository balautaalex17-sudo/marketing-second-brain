-- Local candidate. No enabled policy or model credentials are seeded.
-- Reasoning artifacts are advisory; work/reviews remain in Execution and the Ledger.
create schema ai_judgment_private;
-- The invoker needs revision metadata and row-lock rights, not write access to revision values.
grant usage on schema experiment_ledger_private to service_role;
grant select on experiment_ledger_private.product_decision_revisions, experiment_ledger_private.professional_decision_revision to service_role;
grant update(changed_at) on experiment_ledger_private.product_decision_revisions, experiment_ledger_private.professional_decision_revision to service_role;
revoke all on schema ai_judgment_private from public,anon,authenticated;
grant usage on schema ai_judgment_private to service_role;
create table ai_judgment_private.execution_revisions (
 business_id uuid primary key references public.businesses(id) on delete cascade,
 revision bigint not null default 0
);
grant select,insert,update on ai_judgment_private.execution_revisions to service_role;
insert into ai_judgment_private.execution_revisions(business_id) select id from public.businesses;
create function ai_judgment_private.bump_execution_revision() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 insert into ai_judgment_private.execution_revisions(business_id,revision) values(coalesce(new.business_id,old.business_id),1)
 on conflict(business_id) do update set revision=ai_judgment_private.execution_revisions.revision+1;
 return coalesce(new,old);
end;
$$;
revoke all on function ai_judgment_private.bump_execution_revision() from public,anon,authenticated;
create trigger ai_judgment_execution_revision after insert or update on public.execution_workspace_records for each row execute function ai_judgment_private.bump_execution_revision();
create table public.ai_judgment_policies (
  business_id uuid primary key references public.businesses(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id),
  policy jsonb not null,
  updated_at timestamptz not null default now(),
  check (jsonb_typeof(policy) = 'object')
);
create table public.ai_judgment_runs (
  id uuid primary key,
  tenant_id uuid not null references public.tenants(id),
  business_id uuid not null references public.businesses(id) on delete cascade,
  actor_id uuid not null references auth.users(id),
  operation_id uuid not null,
  revision integer not null check (revision > 0),
  status text not null,
  run jsonb not null,
  held_microusd bigint not null check (held_microusd >= 0),
  spent_microusd bigint not null default 0 check (spent_microusd >= 0),
  lease_id uuid,
  lease_until timestamptz,
  cancelled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, business_id, operation_id),
  unique (id, tenant_id, business_id)
);
create index ai_judgment_runs_budget_idx on public.ai_judgment_runs (tenant_id, created_at);
create index ai_judgment_runs_business_idx on public.ai_judgment_runs (tenant_id, business_id, created_at desc);
create index ai_judgment_runs_actor_idx on public.ai_judgment_runs (actor_id);
create unique index ai_judgment_one_active_business on public.ai_judgment_runs(business_id) where status = 'active';
create table public.ai_judgment_history (
  run_id uuid not null,
  tenant_id uuid not null,
  business_id uuid not null,
  revision integer not null,
  run jsonb not null,
  created_at timestamptz not null default now(),
  primary key(run_id, revision),
  foreign key(run_id, tenant_id, business_id) references public.ai_judgment_runs(id, tenant_id, business_id) on delete cascade
);
alter table public.ai_judgment_policies enable row level security;
alter table public.ai_judgment_runs enable row level security;
alter table public.ai_judgment_history enable row level security;
revoke all on public.ai_judgment_policies, public.ai_judgment_runs, public.ai_judgment_history from public, anon, authenticated, service_role;
grant select on public.ai_judgment_policies, public.ai_judgment_runs, public.ai_judgment_history to authenticated;
grant select, insert, update on public.ai_judgment_policies, public.ai_judgment_runs to service_role;
grant select, insert on public.ai_judgment_history to service_role;
create policy ai_judgment_policy_read on public.ai_judgment_policies for select to authenticated using (public.has_business_role(tenant_id,business_id,array['owner','admin','editor','viewer']::public.tenant_role[]));
create policy ai_judgment_run_read on public.ai_judgment_runs for select to authenticated using (public.has_business_role(tenant_id,business_id,array['owner','admin','editor','viewer']::public.tenant_role[]));
create policy ai_judgment_history_read on public.ai_judgment_history for select to authenticated using (public.has_business_role(tenant_id,business_id,array['owner','admin','editor','viewer']::public.tenant_role[]));

create function public.load_ai_judgment_workspace(p_business_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
 select jsonb_build_object('policy', (select policy from public.ai_judgment_policies where business_id=p_business_id),
   'runs', coalesce((select jsonb_agg(r.run order by r.created_at desc) from
     (select run,created_at from public.ai_judgment_runs where business_id=p_business_id order by created_at desc limit 20) r),'[]'::jsonb));
$$;
revoke all on function public.load_ai_judgment_workspace(uuid) from public,anon,authenticated,service_role;
grant execute on function public.load_ai_judgment_workspace(uuid) to authenticated;

-- One narrow server writer, with leases and reservations across concurrent requests/processes.
create function public.mutate_ai_judgment(
 p_actor_id uuid, p_business_id uuid, p_run_id uuid, p_operation text,
 p_expected_revision integer default 0, p_lease_id uuid default null, p_run jsonb default null,
 p_execution_record jsonb default null
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
 v_tenant uuid; v_role public.tenant_role; v_policy jsonb;
 v_row public.ai_judgment_runs%rowtype; v_next jsonb; v_cost bigint; v_total bigint;
 v_product bigint; v_professional bigint; v_execution_revision bigint;
 v_record jsonb; v_record_id uuid; v_daily_cap bigint;
begin
 if current_user <> 'service_role' then raise exception using errcode='42501',message='Trusted reasoning service required.'; end if;
 select b.tenant_id,bm.role into v_tenant,v_role from public.businesses b
 join public.business_memberships bm on bm.business_id=b.id and bm.tenant_id=b.tenant_id and bm.user_id=p_actor_id
 join public.tenant_memberships tm on tm.tenant_id=b.tenant_id and tm.user_id=p_actor_id
 where b.id=p_business_id and b.archived_at is null for share of b,bm,tm;
 if not found or v_role not in ('owner','admin','editor') then raise exception using errcode='42501',message='Current business write access required.'; end if;
 -- Serialize aggregate budget reservations across all businesses of the same tenant.
 perform pg_advisory_xact_lock(hashtextextended('ai-budget:'||v_tenant::text,0));
 select policy into v_policy from public.ai_judgment_policies where business_id=p_business_id and tenant_id=v_tenant for share;
 select * into v_row from public.ai_judgment_runs where id=p_run_id for update;
 if found and (v_row.tenant_id<>v_tenant or v_row.business_id<>p_business_id) then raise exception using errcode='42501',message='Run scope mismatch.'; end if;
 if p_operation='cancel' then
   if v_row.id is null then raise exception using errcode='22023',message='Run not found.'; end if;
   if v_row.status<>'active' then return v_row.run; end if;
   -- A dispatched call can finish after cancellation. Hold the full reservation until reconciled.
   v_next := v_row.run || jsonb_build_object('status','cancelled','stopReason','The operator cancelled this reasoning run.','revision',v_row.revision+1,
     'nextStep',jsonb_build_object('owner','operator','action','Review any retained proposal; no work was approved','resolvesWhen','A new run is requested'));
   update public.ai_judgment_runs set cancelled=true,status='cancelled',run=v_next,revision=revision+1,
     held_microusd=case when lease_id is null then spent_microusd else held_microusd end,updated_at=now() where id=p_run_id;
   insert into public.ai_judgment_history(run_id,tenant_id,business_id,revision,run) values(p_run_id,v_tenant,p_business_id,v_row.revision+1,v_next);
   return v_next;
 end if;
 if p_operation='recover' then
   if v_row.id is null or v_row.status<>'active' then return v_row.run; end if;
   if (v_row.lease_id is not null and v_row.lease_until<now()) or (v_row.run->>'deadline')::timestamptz<now() then
     v_next:=v_row.run || jsonb_build_object('status',case when v_row.lease_id is not null then 'external_outcome_unknown' else 'budget_reached' end,
       'stopReason','The task lease or deadline expired. A possibly dispatched request will not be retried.','revision',v_row.revision+1);
     update public.ai_judgment_runs set status=v_next->>'status',run=v_next,revision=revision+1,lease_id=null,lease_until=null,
       held_microusd=case when v_row.lease_id is null then spent_microusd else held_microusd end,updated_at=now() where id=p_run_id;
     insert into public.ai_judgment_history(run_id,tenant_id,business_id,revision,run) values(p_run_id,v_tenant,p_business_id,v_row.revision+1,v_next);
     return v_next;
   end if;
   return v_row.run;
 end if;
 if v_policy is null or v_policy->>'enabled' is distinct from 'true' then raise exception using errcode='42501',message='Explicit business AI consent and limits required.'; end if;
 if p_operation='begin' then
   if v_row.id is not null then
     if v_row.run->>'question' is distinct from p_run->>'question' or v_row.operation_id::text is distinct from p_run->>'operationId' then raise exception using errcode='40001',message='Operation identity reused with different input.'; end if;
     return v_row.run;
   end if;
   if p_run->>'id' is distinct from p_run_id::text or p_run->>'operationId' is distinct from p_run_id::text
     or p_run->>'businessId' is distinct from p_business_id::text or p_run->>'tenantId' is distinct from v_tenant::text
     or p_run->>'actorId' is distinct from p_actor_id::text or p_run->'policy' is distinct from v_policy
     or p_run->>'version' is distinct from 'marketing-judgment.v1' or p_run->>'status' is distinct from 'active'
     or p_run->>'spentMicrousd' is distinct from '0' or p_run->'calls' is distinct from '[]'::jsonb
     or p_run->>'phase' is distinct from 'diagnose' or p_run->'proposal' is distinct from 'null'::jsonb
     or p_run->'preparedRecordId' is distinct from 'null'::jsonb or p_run->'ledgerExperimentId' is distinct from 'null'::jsonb then
     raise exception using errcode='22023',message='Invalid initial reasoning state.';
   end if;
   if p_run->>'supersedesRunId' is not null and not exists(select 1 from public.ai_judgment_runs where id=(p_run->>'supersedesRunId')::uuid and tenant_id=v_tenant and business_id=p_business_id and status<>'active') then raise exception using errcode='42501',message='Superseded run is unavailable.'; end if;
   v_cost:=(v_policy->>'maxRunMicrousd')::bigint;
   if v_cost<=0 or v_cost>100000000 or (v_policy->>'dailyMicrousd')::bigint<v_cost then raise exception using errcode='22023',message='Invalid inference budget.'; end if;
   select coalesce(sum(held_microusd),0) into v_total from public.ai_judgment_runs where tenant_id=v_tenant and (created_at>now()-interval '24 hours' or status in ('active','external_outcome_unknown') or (cancelled and held_microusd>spent_microusd));
   select min((policy->>'dailyMicrousd')::bigint) into v_daily_cap from public.ai_judgment_policies where tenant_id=v_tenant and policy->>'enabled'='true';
   if v_total+v_cost>v_daily_cap then raise exception using errcode='22023',message='Aggregate inference budget exhausted; reconcile unknown charges first.'; end if;
   v_next:=p_run || jsonb_build_object('revision',1);
   insert into public.ai_judgment_runs(id,tenant_id,business_id,actor_id,operation_id,revision,status,run,held_microusd)
   values(p_run_id,v_tenant,p_business_id,p_actor_id,p_run_id,1,'active',v_next,v_cost);
   insert into public.ai_judgment_history(run_id,tenant_id,business_id,revision,run) values(p_run_id,v_tenant,p_business_id,1,v_next);
   return v_next;
 end if;
 if v_row.id is null or v_row.revision<>p_expected_revision or v_row.run->'policy' is distinct from v_policy then raise exception using errcode='40001',message='Run revision or policy changed.'; end if;
 if p_operation='link_ledger' then
   if v_row.status<>'ready_for_review' or v_row.run->>'preparedRecordId' is not null then raise exception using errcode='22023',message='A reviewed experiment recommendation is required.'; end if;
   v_record_id:=(p_execution_record->>'experimentId')::uuid;
   if not exists(select 1 from public.experiment_ledger_experiments e where e.id=v_record_id and e.tenant_id=v_tenant and e.business_id=p_business_id and e.current_state='DRAFT'
       and e.definition_hash=p_execution_record->>'definitionHash' and e.definition#>>'{diagnosis_reference,diagnosis_id}'=p_run_id::text
       and e.definition#>>'{diagnosis_reference,contract_version}'='marketing-judgment.v1') then raise exception using errcode='42501',message='An exact authoritative Ledger DRAFT receipt is required.'; end if;
   if v_row.run->>'ledgerExperimentId' is not null and v_row.run->>'ledgerExperimentId'<>v_record_id::text then raise exception using errcode='40001',message='A different Ledger draft is already linked.'; end if;
   v_next:=v_row.run || jsonb_build_object('ledgerExperimentId',v_record_id,'revision',v_row.revision+1);
 elsif p_operation in ('claim','prepare') then
   if (p_operation='claim' and v_row.status<>'active') or (p_operation='prepare' and v_row.status<>'ready_for_review') then raise exception using errcode='22023',message='Run is not eligible for this transition.'; end if;
   if p_operation='prepare' and v_row.run->>'preparedRecordId' is not null then
     if v_row.run->>'preparedRecordId' is distinct from p_execution_record->>'id' then raise exception using errcode='40001',message='A different guided draft is already linked.'; end if;
     return v_row.run;
   end if;
   if v_row.lease_id is not null then raise exception using errcode='40001',message='Reasoning task already leased; reconcile an expired lease before continuing.'; end if;
   insert into ai_judgment_private.execution_revisions(business_id) values(p_business_id) on conflict do nothing;
   select revision into v_execution_revision from ai_judgment_private.execution_revisions where business_id=p_business_id for share;
   if v_execution_revision::text is distinct from v_row.run#>>'{context,executionRevision}' then raise exception using errcode='40001',message='Execution outcomes or work changed.'; end if;
   -- Hold authoritative source revision rows through the transaction.
   select revision into v_product from experiment_ledger_private.product_decision_revisions where tenant_id=v_tenant and business_id=p_business_id for share;
   select revision into v_professional from experiment_ledger_private.professional_decision_revision where singleton for share;
   if v_product::text is distinct from v_row.run#>>'{context,sourceRevisions,product}' or v_professional::text is distinct from v_row.run#>>'{context,sourceRevisions,professional}' then raise exception using errcode='40001',message='Decision source revisions changed.'; end if;
   if p_operation='claim' then
     if (v_row.run->>'deadline')::timestamptz<=now() or p_lease_id is null then raise exception using errcode='22023',message='Expired deadline or missing lease identity.'; end if;
     update public.ai_judgment_runs set lease_id=p_lease_id,lease_until=least(now()+interval '120 seconds',(run->>'deadline')::timestamptz),updated_at=now() where id=p_run_id;
     return v_row.run;
   end if;
   if v_row.run->>'preparedRecordId' is not null then return v_row.run; end if;
   if p_execution_record is null or p_execution_record->>'workType' in ('experiment','paid_media','campaign')
     or p_execution_record#>>'{versions,0,plan,methodology}'='controlled'
     or p_execution_record->>'state' is distinct from 'draft'
     or p_execution_record->'reviews' is distinct from '[]'::jsonb
     or p_execution_record#>>'{versions,0,plan,decisionId}' is distinct from 'ai-judgment:'||p_run_id::text then
     raise exception using errcode='42501',message='Only linked unapproved guided drafts can be prepared here; experiments require the Ledger.';
   end if;
   v_record_id:=(p_execution_record->>'id')::uuid;
   v_record:=public.save_execution_workspace_record(v_tenant,p_business_id,p_actor_id,v_record_id,0,v_record_id,p_execution_record);
   v_next:=v_row.run || jsonb_build_object('preparedRecordId',v_record_id,'revision',v_row.revision+1);
 elsif p_operation='finish' then
   if v_row.status<>'active' or v_row.cancelled or v_row.lease_id is distinct from p_lease_id or v_row.lease_until<now() then raise exception using errcode='40001',message='Task lease is no longer valid; reconcile instead of redispatching.'; end if;
   if p_run->>'id' is distinct from p_run_id::text or p_run->>'tenantId' is distinct from v_tenant::text
     or p_run->>'businessId' is distinct from p_business_id::text or p_run->'policy' is distinct from v_row.run->'policy'
     or p_run->>'question' is distinct from v_row.run->>'question' or p_run->>'createdAt' is distinct from v_row.run->>'createdAt'
     or p_run->>'deadline' is distinct from v_row.run->>'deadline' or p_run->'preparedRecordId' is distinct from v_row.run->'preparedRecordId'
     or p_run->'ledgerExperimentId' is distinct from v_row.run->'ledgerExperimentId'
     or p_run->>'version' is distinct from v_row.run->>'version' or p_run->>'actorId' is distinct from v_row.run->>'actorId'
     or p_run->>'operationId' is distinct from v_row.run->>'operationId' or p_run->>'promptVersion' is distinct from v_row.run->>'promptVersion'
     or p_run->>'policyVersion' is distinct from v_row.run->>'policyVersion' or p_run->>'cacheKey' is distinct from v_row.run->>'cacheKey'
     or p_run#>'{context,sourceRevisions}' is distinct from v_row.run#>'{context,sourceRevisions}'
     or p_run#>'{context,executionRevision}' is distinct from v_row.run#>'{context,executionRevision}'
     or p_run#>'{context,sourceKey}' is distinct from v_row.run#>'{context,sourceKey}'
     or p_run#>'{context,executionKey}' is distinct from v_row.run#>'{context,executionKey}'
     or p_run->>'status' not in ('active','ready_for_review','needs_revision','budget_reached','cancelled','unavailable','failed','external_outcome_unknown','stale_context')
     or (p_run->>'spentMicrousd')::bigint<v_row.spent_microusd
     or exists(select 1 from jsonb_array_elements(v_row.run->'calls') with ordinality c(item,n) where item is distinct from p_run->'calls'->(n::integer-1))
     then raise exception using errcode='22023',message='Invalid or non-append-only reasoning update.'; end if;
   v_next:=p_run || jsonb_build_object('revision',v_row.revision+1);
   if v_next->>'status'='ready_for_review' then
     select revision into v_product from experiment_ledger_private.product_decision_revisions where tenant_id=v_tenant and business_id=p_business_id for share;
     select revision into v_professional from experiment_ledger_private.professional_decision_revision where singleton for share;
     select revision into v_execution_revision from ai_judgment_private.execution_revisions where business_id=p_business_id for share;
     if v_product::text is distinct from v_next#>>'{context,sourceRevisions,product}' or v_professional::text is distinct from v_next#>>'{context,sourceRevisions,professional}' or v_execution_revision::text is distinct from v_next#>>'{context,executionRevision}' then
       v_next:=v_next||jsonb_build_object('status','stale_context','stopReason','Evidence changed before final persistence. Paid inference usage is retained; reassess current evidence.');
     end if;
   end if;
 else raise exception using errcode='22023',message='Unknown reasoning operation.';
 end if;
 update public.ai_judgment_runs set run=v_next,revision=revision+1,status=v_next->>'status',lease_id=null,lease_until=null,
   spent_microusd=(v_next->>'spentMicrousd')::bigint,
   held_microusd=case when v_next->>'status' in ('active','external_outcome_unknown') then greatest(held_microusd,(v_next->>'spentMicrousd')::bigint) else (v_next->>'spentMicrousd')::bigint end,
   updated_at=now() where id=p_run_id;
 insert into public.ai_judgment_history(run_id,tenant_id,business_id,revision,run) values(p_run_id,v_tenant,p_business_id,v_row.revision+1,v_next);
 return v_next;
end;
$$;
revoke all on function public.mutate_ai_judgment(uuid,uuid,uuid,text,integer,uuid,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.mutate_ai_judgment(uuid,uuid,uuid,text,integer,uuid,jsonb,jsonb) to service_role;

create function public.read_ai_execution_revision(p_actor_id uuid,p_business_id uuid) returns text language plpgsql stable security invoker set search_path='' as $$
begin
 if current_user<>'service_role' or not exists(select 1 from public.businesses b join public.business_memberships bm on bm.business_id=b.id and bm.tenant_id=b.tenant_id join public.tenant_memberships tm on tm.tenant_id=b.tenant_id and tm.user_id=bm.user_id where b.id=p_business_id and bm.user_id=p_actor_id and b.archived_at is null) then raise exception using errcode='42501',message='Current business access required.'; end if;
 return coalesce((select revision::text from ai_judgment_private.execution_revisions where business_id=p_business_id),'0');
end;
$$;
revoke all on function public.read_ai_execution_revision(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.read_ai_execution_revision(uuid,uuid) to service_role;

create function public.read_ai_judgment_run(p_business_id uuid,p_run_id uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 select run from public.ai_judgment_runs where business_id=p_business_id and id=p_run_id;
$$;
revoke all on function public.read_ai_judgment_run(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.read_ai_judgment_run(uuid,uuid) to authenticated;

-- The original immutable plan identifies AI-prepared work even if a later edit removes its link.
-- Lock the same source counters used by mutation triggers through execution persistence.
create function ai_judgment_private.check_execution_start() returns trigger language plpgsql security invoker set search_path='' as $$
declare v_link text; v_run public.ai_judgment_runs%rowtype; v_policy jsonb; v_product bigint; v_professional bigint; v_execution text;
begin
 if new.record->>'state' not in ('running','scheduled') or (tg_op='UPDATE' and old.record->>'state'=new.record->>'state') then return new; end if;
 v_link:=case when tg_op='UPDATE' then old.record#>>'{versions,0,plan,decisionId}' else new.record#>>'{versions,0,plan,decisionId}' end;
 if v_link not like 'ai-judgment:%' or v_link is null then return new; end if;
 select * into v_run from public.ai_judgment_runs where id=substring(v_link from 13)::uuid and tenant_id=new.tenant_id and business_id=new.business_id for share;
 select policy into v_policy from public.ai_judgment_policies where business_id=new.business_id and tenant_id=new.tenant_id for share;
 if v_run.id is null or v_run.status<>'ready_for_review' or v_run.run->>'preparedRecordId' is distinct from new.id::text or v_policy->>'enabled' is distinct from 'true' or v_policy is distinct from v_run.run->'policy' then raise exception using errcode='42501',message='Current exact judgment/work authority is required.'; end if;
 perform 1 from ai_judgment_private.execution_revisions where business_id=new.business_id for update;
 select revision into v_product from experiment_ledger_private.product_decision_revisions where tenant_id=new.tenant_id and business_id=new.business_id for share;
 select revision into v_professional from experiment_ledger_private.professional_decision_revision where singleton for share;
 select encode(extensions.digest('['||coalesce(string_agg('["'||id::text||'",'||revision::text||']',',' order by id::text),'')||']','sha256'),'hex') into v_execution from public.execution_workspace_records where tenant_id=new.tenant_id and business_id=new.business_id and id<>new.id;
 if v_product::text is distinct from v_run.run#>>'{context,sourceRevisions,product}' or v_professional::text is distinct from v_run.run#>>'{context,sourceRevisions,professional}' or v_execution is distinct from v_run.run#>>'{context,executionKey}' then raise exception using errcode='40001',message='Judgment evidence or other work changed before execution.'; end if;
 if exists(select 1 from jsonb_array_elements(v_run.run#>'{context,evidence}') e where e->>'validUntil' is not null and (e->>'validUntil')::timestamptz<=now()) then raise exception using errcode='40001',message='Judgment source validity expired before execution.'; end if;
 return new;
end;
$$;
revoke all on function ai_judgment_private.check_execution_start() from public,anon,authenticated;
grant execute on function ai_judgment_private.check_execution_start() to service_role;
create trigger ai_judgment_execution_start before insert or update on public.execution_workspace_records for each row execute function ai_judgment_private.check_execution_start();
