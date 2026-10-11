-- One versioned planning aggregate per business. Existing execution authority is unchanged.
create table public.strategy_workspaces (
  business_id uuid primary key references public.businesses(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id), revision integer not null check(revision > 0),
  state jsonb not null, updated_at timestamptz not null default now(),
  unique (business_id, tenant_id)
);
create table public.strategy_workspace_revisions (
  business_id uuid not null, tenant_id uuid not null, revision integer not null,
  request_id uuid not null, actor_id uuid not null references auth.users(id),
  state jsonb not null, created_at timestamptz not null default now(),
  primary key (business_id, revision), unique (tenant_id, business_id, request_id),
  foreign key (business_id, tenant_id) references public.strategy_workspaces(business_id, tenant_id) on delete cascade
);
create index strategy_workspace_tenant_idx on public.strategy_workspaces(tenant_id);
create index strategy_revision_scope_idx on public.strategy_workspace_revisions(tenant_id,business_id);
create index strategy_revision_actor_idx on public.strategy_workspace_revisions(actor_id);
alter table public.strategy_workspaces enable row level security;
alter table public.strategy_workspace_revisions enable row level security;
revoke all on public.strategy_workspaces, public.strategy_workspace_revisions from public,anon,authenticated,service_role;
grant select on public.strategy_workspaces, public.strategy_workspace_revisions to authenticated;
grant select,insert,update on public.strategy_workspaces to service_role;
grant select,insert on public.strategy_workspace_revisions to service_role;
create policy strategy_read on public.strategy_workspaces for select to authenticated using (
  public.has_business_role(tenant_id,business_id,array['owner','admin','editor','viewer']::public.tenant_role[])
);
create policy strategy_history_read on public.strategy_workspace_revisions for select to authenticated using (
  public.has_business_role(tenant_id,business_id,array['owner','admin','editor','viewer']::public.tenant_role[])
);
create function public.load_strategy_workspace(p_business_id uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
  select state from public.strategy_workspaces where business_id=p_business_id;
$$;
revoke all on function public.load_strategy_workspace(uuid) from public,anon,authenticated;
grant execute on function public.load_strategy_workspace(uuid) to authenticated;

create function public.save_strategy_workspace(p_business_id uuid,p_tenant_id uuid,p_actor_id uuid,p_expected_revision integer,p_request_id uuid,p_state jsonb,p_execution jsonb default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  v_role public.tenant_role; v_previous public.strategy_workspaces%rowtype; v_saved jsonb;
  v_cycle jsonb; v_old_cycle jsonb; v_event jsonb; v_events integer:=0; v_old_events integer:=0; v_new_events integer:=0;
begin
  if current_user <> 'service_role' then raise exception using errcode='42501',message='Trusted planning service required'; end if;
  select bm.role into v_role from public.business_memberships bm
  join public.tenant_memberships tm on tm.tenant_id=bm.tenant_id and tm.user_id=bm.user_id
  join public.businesses b on b.id=bm.business_id and b.tenant_id=bm.tenant_id
  where bm.business_id=p_business_id and bm.tenant_id=p_tenant_id and bm.user_id=p_actor_id and b.archived_at is null
  for share of bm,tm,b;
  if not found or v_role not in ('owner','admin','editor') then raise exception using errcode='42501',message='Business write access required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_business_id::text,17));
  select state into v_saved from public.strategy_workspace_revisions where business_id=p_business_id and tenant_id=p_tenant_id and request_id=p_request_id;
  if found then
    if v_saved<>p_state then raise exception using errcode='40001',message='Request reused with different data'; end if;
    return v_saved;
  end if;
  select * into v_previous from public.strategy_workspaces where business_id=p_business_id for update;
  if v_previous.business_id is not null and v_previous.tenant_id<>p_tenant_id then raise exception using errcode='42501',message='Scope mismatch'; end if;
  if coalesce(v_previous.revision,0)<>p_expected_revision then raise exception using errcode='40001',message='Planning revision changed'; end if;
  if p_state->>'businessId' is distinct from p_business_id::text or p_state->>'tenantId' is distinct from p_tenant_id::text
    or p_state->>'schemaVersion' is distinct from '1' or (p_state->>'revision')::integer is distinct from p_expected_revision+1
    or jsonb_typeof(p_state->'cycles') is distinct from 'array' or octet_length(p_state::text)>3000000
  then raise exception using errcode='22023',message='Invalid planning envelope'; end if;
  for v_old_cycle in select value from jsonb_array_elements(coalesce(v_previous.state->'cycles','[]')) loop
    select value into v_cycle from jsonb_array_elements(p_state->'cycles') where value->>'id'=v_old_cycle->>'id';
    if not found then raise exception using errcode='22023',message='Cycles cannot be deleted'; end if;
    if exists(select 1 from jsonb_array_elements(v_old_cycle->'events') with ordinality e(item,n) where item is distinct from v_cycle->'events'->(n::integer-1))
    then raise exception using errcode='22023',message='Decision history is immutable'; end if;
    v_old_events:=v_old_events+jsonb_array_length(v_old_cycle->'events');
  end loop;
  for v_cycle in select value from jsonb_array_elements(p_state->'cycles') loop
    v_events:=v_events+jsonb_array_length(v_cycle->'events');
    if exists(select 1 from jsonb_array_elements(v_cycle->'priorities') p where (p->'commitment'<>'null'::jsonb and p->>'state'<>'Approved'))
    then raise exception using errcode='22023',message='Only approvals can become commitments'; end if;
    for v_event in select value from jsonb_array_elements(v_cycle->'events') where value->>'id'=p_request_id::text loop
      v_new_events:=v_new_events+1;
      if v_event->>'actor' is distinct from p_actor_id::text then raise exception using errcode='42501',message='Actor mismatch'; end if;
      if v_event->>'action' in ('apply','decide','review_outcome') and v_role not in ('owner','admin') then raise exception using errcode='42501',message='Reviewer required'; end if;
    end loop;
  end loop;
  if v_events<>v_old_events+1 or v_new_events<>1 then raise exception using errcode='22023',message='One audit event required'; end if;
  if p_execution is not null then
    if p_execution->>'workType' not in ('research_study','operational_verification') or p_execution->>'state'<>'draft'
      then raise exception using errcode='42501',message='Only non-executing drafts may be prepared'; end if;
    perform public.save_execution_workspace_record(p_tenant_id,p_business_id,p_actor_id,(p_execution->>'id')::uuid,0,p_request_id,p_execution);
  end if;
  insert into public.strategy_workspaces(business_id,tenant_id,revision,state) values(p_business_id,p_tenant_id,p_expected_revision+1,p_state)
  on conflict(business_id) do update set revision=excluded.revision,state=excluded.state,updated_at=now();
  insert into public.strategy_workspace_revisions(business_id,tenant_id,revision,request_id,actor_id,state) values(p_business_id,p_tenant_id,p_expected_revision+1,p_request_id,p_actor_id,p_state);
  return p_state;
end;
$$;
revoke all on function public.save_strategy_workspace(uuid,uuid,uuid,integer,uuid,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.save_strategy_workspace(uuid,uuid,uuid,integer,uuid,jsonb,jsonb) to service_role;
