-- Local-only candidate. No enabled business policy, credentials, account or budget is seeded.
-- Jobs reference existing Execution assets. Outputs are attached as a new unapproved version.
create table public.creative_policies (
 business_id uuid primary key references public.businesses(id) on delete cascade,
 tenant_id uuid not null references public.tenants(id), policy jsonb not null
);
create table public.creative_jobs (
 id uuid primary key, tenant_id uuid not null, business_id uuid not null,
 actor_id uuid not null references auth.users(id), record_id uuid not null, asset_id text not null,
 content_version integer not null, input_hash text not null, input jsonb not null,
 policy jsonb, settings jsonb, status text not null default 'queued'
   check(status in ('queued','running','completed','cancelled','unknown','blocked')),
 product_revision bigint, professional_revision bigint,
 lease_id uuid, lease_until timestamptz, held_microusd bigint not null default 0 check(held_microusd>=0),
 cost_microusd bigint check(cost_microusd>=0), receipt jsonb, note text not null default '',
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(record_id,asset_id,content_version),
 foreign key(record_id,tenant_id,business_id) references public.execution_workspace_records(id,tenant_id,business_id) on delete cascade
);
create index creative_jobs_queue on public.creative_jobs(status,updated_at);
create index creative_jobs_scope on public.creative_jobs(tenant_id,business_id);
create index creative_jobs_actor on public.creative_jobs(actor_id);
alter table public.creative_policies enable row level security;
alter table public.creative_jobs enable row level security;
revoke all on public.creative_policies,public.creative_jobs from public,anon,authenticated,service_role;
grant select on public.creative_policies,public.creative_jobs to authenticated;
grant select,insert,update on public.creative_policies,public.creative_jobs to service_role;
create policy creative_policy_read on public.creative_policies for select to authenticated using(public.has_business_role(tenant_id,business_id,array['owner','admin','editor','viewer']::public.tenant_role[]));
create policy creative_job_read on public.creative_jobs for select to authenticated using(public.has_business_role(tenant_id,business_id,array['owner','admin','editor','viewer']::public.tenant_role[]));
create function public.load_creative_jobs(p_business_id uuid,p_record_id uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(j) order by created_at desc),'[]'::jsonb) from public.creative_jobs j where business_id=p_business_id and record_id=p_record_id;
$$;
revoke all on function public.load_creative_jobs(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.load_creative_jobs(uuid,uuid) to authenticated;

create function public.queue_creative_job(p_actor_id uuid,p_business_id uuid,p_record_id uuid,p_asset_id text,p_version integer,p_input_hash text,p_cost bigint,p_settings jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare v_work public.execution_workspace_records%rowtype; v_job public.creative_jobs%rowtype; v_input jsonb; v_policy jsonb; v_engine text; v_total bigint; v_cap bigint; v_product bigint; v_professional bigint;
begin
 if current_user<>'service_role' then raise exception using errcode='42501',message='Trusted worker required.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_record_id::text,0));
 select w.* into v_work from public.execution_workspace_records w join public.businesses b on b.id=w.business_id and b.tenant_id=w.tenant_id
 join public.business_memberships bm on bm.business_id=b.id and bm.tenant_id=b.tenant_id and bm.user_id=p_actor_id
 join public.tenant_memberships tm on tm.tenant_id=b.tenant_id and tm.user_id=p_actor_id
 where w.id=p_record_id and w.business_id=p_business_id and b.archived_at is null and bm.role in ('owner','admin','editor') for share of b,bm,tm for update of w;
 if not found then raise exception using errcode='42501',message='Current business write access required.'; end if;
 if (v_work.record->'versions'->-1->>'number')::integer<>p_version or jsonb_array_length(v_work.record->'attempts')<>0 then raise exception using errcode='40001',message='Work content version changed or execution has started.'; end if;
 select a#>'{creative,input}' into v_input from jsonb_array_elements(v_work.record->'versions'->-1->'plan'->'assets') a where a->>'id'=p_asset_id;
 v_engine:=v_input#>>'{spec,engine}';
 if v_engine is null or v_engine not in ('svg','openai_image','remotion') or p_input_hash!~'^[a-f0-9]{64}$' or p_cost is null or p_cost<0 or p_cost>100000000 then raise exception using errcode='22023',message='Invalid creative job.'; end if;
 if v_engine='svg' and p_cost<>0 then raise exception using errcode='22023',message='SVG has no image-provider charge.'; end if;
 if exists(select 1 from jsonb_array_elements(v_input->'sources') s where s->>'tenantId' is distinct from v_work.tenant_id::text or s->>'businessId' is distinct from p_business_id::text or (s->>'validUntil')::timestamptz<=now()) then raise exception using errcode='42501',message='Asset scope or permission expired.'; end if;
 select * into v_job from public.creative_jobs where record_id=p_record_id and asset_id=p_asset_id and content_version=p_version for update;
 if found then
   if v_job.input is distinct from v_input or v_job.input_hash<>p_input_hash then raise exception using errcode='40001',message='Operation identity reused with changed input.'; end if;
   return to_jsonb(v_job);
 end if;
 perform pg_advisory_xact_lock(hashtextextended('creative-budget:'||v_work.tenant_id::text,0));
 select policy into v_policy from public.creative_policies where business_id=p_business_id and tenant_id=v_work.tenant_id for share;
 if v_engine<>'svg' then
   if v_policy is null or nullif(trim(v_policy->>'consent'),'') is null or nullif(trim(v_policy->>'version'),'') is null
      or v_policy->>'validUntil' is null or v_policy->>'maxJobMicrousd' is null or v_policy->>'lifetimeMicrousd' is null
      or coalesce(jsonb_typeof(v_policy->'allowedEngines'),'null')<>'array'
      or (v_policy->>'validUntil')::timestamptz<=now() or not coalesce(v_policy->'allowedEngines' ? v_engine,false)
      or p_cost>(v_policy->>'maxJobMicrousd')::bigint or (v_engine='openai_image' and p_cost<=0)
      or p_settings->>'version' is distinct from v_policy->>(case when v_engine='openai_image' then 'imageSettingsVersion' else 'renderSettingsVersion' end)
      then raise exception using errcode='42501',message='Recorded creative consent, settings and budget required.'; end if;
   select coalesce(sum(held_microusd),0) into v_total from public.creative_jobs where tenant_id=v_work.tenant_id;
   select min((policy->>'lifetimeMicrousd')::bigint) into v_cap from public.creative_policies where tenant_id=v_work.tenant_id;
   if v_cap is null or v_total+p_cost>v_cap then raise exception using errcode='22023',message='Creative lifetime reservation budget exhausted.'; end if;
 end if;
 select revision into v_product from experiment_ledger_private.product_decision_revisions where tenant_id=v_work.tenant_id and business_id=p_business_id for share;
 select revision into v_professional from experiment_ledger_private.professional_decision_revision where singleton for share;
 insert into public.creative_jobs(id,tenant_id,business_id,actor_id,record_id,asset_id,content_version,input_hash,input,policy,settings,held_microusd,product_revision,professional_revision)
 values(extensions.gen_random_uuid(),v_work.tenant_id,p_business_id,p_actor_id,p_record_id,p_asset_id,p_version,p_input_hash,v_input,v_policy,p_settings,p_cost,v_product,v_professional) returning * into v_job;
 return to_jsonb(v_job);
end; $$;
revoke all on function public.queue_creative_job(uuid,uuid,uuid,text,integer,text,bigint,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.queue_creative_job(uuid,uuid,uuid,text,integer,text,bigint,jsonb) to service_role;

create function public.worker_creative_job(p_job_id uuid,p_operation text,p_lease uuid default null,p_receipt jsonb default null,p_record jsonb default null,p_revision integer default 0,p_note text default '')
returns jsonb language plpgsql security invoker set search_path='' as $$
declare v_job public.creative_jobs%rowtype; v_work public.execution_workspace_records%rowtype; v_policy jsonb; v_role public.tenant_role; v_product bigint; v_professional bigint; v_valid boolean;
begin
 if current_user<>'service_role' then raise exception using errcode='42501',message='Trusted worker required.'; end if;
 -- Match Execution's lock order before locking the work/job rows.
 select * into v_job from public.creative_jobs where id=p_job_id;
 if not found then raise exception using errcode='42501',message='Job unavailable.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_job.record_id::text,0));
 select * into v_job from public.creative_jobs where id=p_job_id for update;
 if not found then raise exception using errcode='42501',message='Job unavailable.'; end if;
 if p_operation='cancel' then
   if v_job.status in ('queued','running') then
     update public.creative_jobs set status='cancelled',held_microusd=case when status='queued' then 0 else held_microusd end,note='Cancelled. In-flight reservations remain held.',updated_at=now() where id=p_job_id returning * into v_job;
   end if;
   return to_jsonb(v_job);
 end if;
 if v_job.status not in ('queued','running') then return to_jsonb(v_job); end if;
 if v_job.status='running' and v_job.lease_until<now() then
   update public.creative_jobs set status='unknown',note='Lease expired. No redispatch; reconcile output and possible charges.',updated_at=now() where id=p_job_id returning * into v_job;
   return to_jsonb(v_job);
 end if;
 select bm.role into v_role from public.businesses b join public.business_memberships bm on bm.business_id=b.id and bm.tenant_id=b.tenant_id
 join public.tenant_memberships tm on tm.tenant_id=b.tenant_id and tm.user_id=bm.user_id
 where b.id=v_job.business_id and b.tenant_id=v_job.tenant_id and bm.user_id=v_job.actor_id and b.archived_at is null for share of b,bm,tm;
 select * into v_work from public.execution_workspace_records where id=v_job.record_id and tenant_id=v_job.tenant_id and business_id=v_job.business_id for update;
 select policy into v_policy from public.creative_policies where business_id=v_job.business_id and tenant_id=v_job.tenant_id for share;
 select revision into v_product from experiment_ledger_private.product_decision_revisions where tenant_id=v_job.tenant_id and business_id=v_job.business_id for share;
 select revision into v_professional from experiment_ledger_private.professional_decision_revision where singleton for share;
 v_valid:=coalesce(v_role in ('owner','admin','editor'),false) and v_work.id is not null
   and (v_work.record->'versions'->-1->>'number')::integer=v_job.content_version and jsonb_array_length(v_work.record->'attempts')=0
   and v_product is not distinct from v_job.product_revision and v_professional is not distinct from v_job.professional_revision
   and (v_job.input#>>'{spec,engine}'='svg' or (v_policy is not distinct from v_job.policy and (v_policy->>'validUntil')::timestamptz>now()))
   and not exists(select 1 from jsonb_array_elements(v_job.input->'sources') s where (s->>'validUntil')::timestamptz<=now());
 if not coalesce(v_valid,false) then
   update public.creative_jobs set status=case when status='running' then 'unknown' else 'blocked' end,
     held_microusd=case when status='queued' then 0 else held_microusd end,note='Source, work or permission changed. No further execution.',updated_at=now() where id=p_job_id returning * into v_job;
   return to_jsonb(v_job);
 end if;
 if p_operation='read' then return to_jsonb(v_job)||jsonb_build_object('work',v_work.record,'role',v_role); end if;
 if p_operation='claim' then
   if v_job.status<>'queued' or p_lease is null then raise exception using errcode='40001',message='Job already claimed.'; end if;
   -- Global single render/generation slot, independent of scheduler delivery duplication.
   perform pg_advisory_xact_lock(hashtextextended('creative-worker-slot',0));
   if exists(select 1 from public.creative_jobs where lease_id is not null and lease_until>now() and status in ('running','cancelled','unknown')) then raise exception using errcode='40001',message='Creative worker busy.'; end if;
   update public.creative_jobs set status='running',lease_id=p_lease,lease_until=now()+interval '5 minutes',updated_at=now() where id=p_job_id returning * into v_job;
 elsif p_operation in ('unknown','blocked') then
   if v_job.status<>'running' or v_job.lease_id is distinct from p_lease then raise exception using errcode='40001',message='Lease mismatch.'; end if;
   update public.creative_jobs set status=p_operation,held_microusd=case when p_operation='blocked' then 0 else held_microusd end,note=left(p_note,2000),updated_at=now() where id=p_job_id returning * into v_job;
 elsif p_operation='finish' then
   if v_job.status<>'running' or v_job.lease_id is distinct from p_lease or p_receipt->>'jobId' is distinct from p_job_id::text
     or p_receipt->>'inputHash' is distinct from v_job.input_hash or p_receipt->>'quality' is distinct from 'needs_human_review'
     or p_receipt->>'engine' is distinct from v_job.input#>>'{spec,engine}' or (p_receipt->>'requestedVersion')::integer is distinct from v_job.content_version
     or p_record->>'state' is distinct from 'draft' or p_revision<>v_work.revision then raise exception using errcode='40001',message='Exact receipt, version and lease required.'; end if;
   if not exists(select 1 from jsonb_array_elements(p_record->'versions'->-1->'plan'->'assets') a where a->>'id'=v_job.asset_id and a#>'{creative,receipt}'=p_receipt and a#>'{creative,input}'=v_job.input) then raise exception using errcode='22023',message='Output must be linked to the same creative asset.'; end if;
   perform public.save_execution_workspace_record(v_job.tenant_id,v_job.business_id,v_job.actor_id,v_job.record_id,p_revision,p_job_id,p_record);
   update public.creative_jobs set status='completed',receipt=p_receipt,cost_microusd=(p_receipt->>'costMicrousd')::bigint,
     held_microusd=coalesce((p_receipt->>'costMicrousd')::bigint,held_microusd),note='Private output attached as a new version. Exact creative review required.',updated_at=now() where id=p_job_id returning * into v_job;
 else raise exception using errcode='22023',message='Unknown creative operation.'; end if;
 return to_jsonb(v_job);
end; $$;
revoke all on function public.worker_creative_job(uuid,text,uuid,jsonb,jsonb,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.worker_creative_job(uuid,text,uuid,jsonb,jsonb,integer,text) to service_role;

-- Worker identity comes from the persisted run, never event fields or browser cookies.
create function public.worker_ai_judgment(p_operation text,p_run_id uuid,p_revision integer default 0,p_lease uuid default null,p_run jsonb default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare v_row public.ai_judgment_runs%rowtype; v_policy jsonb; v_product bigint; v_professional bigint; v_execution bigint; v_valid boolean; v_next jsonb;
begin
 if current_user<>'service_role' then raise exception using errcode='42501',message='Trusted worker required.'; end if;
 select * into v_row from public.ai_judgment_runs where id=p_run_id;
 if not found then raise exception using errcode='42501',message='Run unavailable.'; end if;
 perform pg_advisory_xact_lock(hashtextextended('ai-budget:'||v_row.tenant_id::text,0));
 select * into v_row from public.ai_judgment_runs where id=p_run_id for update;
 if not found then raise exception using errcode='42501',message='Run unavailable.'; end if;
 if v_row.status<>'active' then return v_row.run; end if;
 select policy into v_policy from public.ai_judgment_policies where business_id=v_row.business_id and tenant_id=v_row.tenant_id for share;
 select revision into v_product from experiment_ledger_private.product_decision_revisions where tenant_id=v_row.tenant_id and business_id=v_row.business_id for share;
 select revision into v_professional from experiment_ledger_private.professional_decision_revision where singleton for share;
 select revision into v_execution from ai_judgment_private.execution_revisions where business_id=v_row.business_id for share;
 v_valid:=exists(select 1 from public.businesses b join public.business_memberships bm on bm.business_id=b.id and bm.tenant_id=b.tenant_id
   join public.tenant_memberships tm on tm.tenant_id=b.tenant_id and tm.user_id=bm.user_id
   where b.id=v_row.business_id and b.tenant_id=v_row.tenant_id and b.archived_at is null and bm.user_id=v_row.actor_id and bm.role in ('owner','admin','editor'))
   and v_policy is not distinct from v_row.run->'policy' and v_policy->>'enabled'='true'
   and v_row.run->>'promptVersion'='marketing-strategist.2026-09-14.1'
   and v_product::text is not distinct from v_row.run#>>'{context,sourceRevisions,product}'
   and v_professional::text is not distinct from v_row.run#>>'{context,sourceRevisions,professional}'
   and coalesce(v_execution,0)::text is not distinct from v_row.run#>>'{context,executionRevision}'
   and not exists(select 1 from jsonb_array_elements(v_row.run#>'{context,evidence}') e where e->>'validUntil' is not null and (e->>'validUntil')::timestamptz<=now());
 if not coalesce(v_valid,false) or (v_row.lease_id is not null and v_row.lease_until<now()) or (v_row.run->>'deadline')::timestamptz<now() then
   v_next:=v_row.run||jsonb_build_object('status',case when v_row.lease_id is not null then 'external_outcome_unknown' else 'stale_context' end,
     'revision',v_row.revision+1,'stopReason','Worker stopped: permission, source, deadline or lease changed. Unknown charges remain reserved.');
   update public.ai_judgment_runs set status=v_next->>'status',run=v_next,revision=revision+1,held_microusd=case when lease_id is null then spent_microusd else held_microusd end,lease_id=null,lease_until=null,updated_at=now() where id=p_run_id;
   insert into public.ai_judgment_history(run_id,tenant_id,business_id,revision,run) values(p_run_id,v_row.tenant_id,v_row.business_id,v_row.revision+1,v_next);
   return v_next;
 end if;
 if p_operation='read' then return v_row.run; end if;
 if p_operation not in ('claim','finish') then raise exception using errcode='22023',message='Unknown worker operation.'; end if;
 return public.mutate_ai_judgment(v_row.actor_id,v_row.business_id,v_row.id,p_operation,p_revision,p_lease,p_run);
end; $$;
revoke all on function public.worker_ai_judgment(text,uuid,integer,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.worker_ai_judgment(text,uuid,integer,uuid,jsonb) to service_role;

create function public.pending_creative_judgment_tasks() returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 if current_user<>'service_role' then raise exception using errcode='42501',message='Trusted scheduler required.'; end if;
 return jsonb_build_object(
   'judgments',coalesce((select jsonb_agg(id) from (select id from public.ai_judgment_runs where status='active' and (lease_id is null or lease_until<now()) order by updated_at limit 25) q),'[]'::jsonb),
   'creatives',coalesce((select jsonb_agg(id) from (select id from public.creative_jobs where status='queued' or (status='running' and lease_until<now()) order by updated_at limit 25) q),'[]'::jsonb));
end; $$;
revoke all on function public.pending_creative_judgment_tasks() from public,anon,authenticated,service_role;
grant execute on function public.pending_creative_judgment_tasks() to service_role;
