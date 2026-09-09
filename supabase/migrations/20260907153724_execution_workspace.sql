-- Guided execution is separate from the governed Experiment Ledger and paid-canary authority.
-- The application validates commands; this boundary independently enforces scope, roles,
-- optimistic concurrency, immutable history and absence of provider/spend authority.
create table public.execution_workspace_records (
  id uuid primary key,
  tenant_id uuid not null references public.tenants(id),
  business_id uuid not null references public.businesses(id) on delete cascade,
  revision integer not null check (revision > 0),
  record jsonb not null,
  updated_at timestamptz not null default now(),
  unique (id, tenant_id, business_id)
);
create index execution_workspace_business_idx on public.execution_workspace_records (tenant_id, business_id, updated_at desc);
create table public.execution_workspace_revisions (
  record_id uuid not null,
  tenant_id uuid not null,
  business_id uuid not null,
  revision integer not null,
  request_id uuid not null,
  actor_id uuid not null references auth.users(id),
  record jsonb not null,
  created_at timestamptz not null default now(),
  primary key (record_id, revision),
  unique (tenant_id, business_id, request_id),
  foreign key (record_id, tenant_id, business_id) references public.execution_workspace_records(id, tenant_id, business_id) on delete cascade
);
create index execution_workspace_revisions_business_idx on public.execution_workspace_revisions (tenant_id, business_id);
create index execution_workspace_revisions_actor_idx on public.execution_workspace_revisions (actor_id);
alter table public.execution_workspace_records enable row level security;
alter table public.execution_workspace_revisions enable row level security;
revoke all on public.execution_workspace_records, public.execution_workspace_revisions from public, anon, authenticated, service_role;
grant select on public.execution_workspace_records, public.execution_workspace_revisions to authenticated;
grant select, insert, update on public.execution_workspace_records to service_role;
grant select, insert on public.execution_workspace_revisions to service_role;
create policy execution_workspace_read on public.execution_workspace_records for select to authenticated using (
  public.has_business_role(tenant_id, business_id, array['owner','admin','editor','viewer']::public.tenant_role[])
);
create policy execution_workspace_history_read on public.execution_workspace_revisions for select to authenticated using (
  public.has_business_role(tenant_id, business_id, array['owner','admin','editor','viewer']::public.tenant_role[])
);

create function public.load_execution_workspace(p_business_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(record order by updated_at desc), '[]'::jsonb)
  from public.execution_workspace_records where business_id = p_business_id;
$$;
revoke all on function public.load_execution_workspace(uuid) from public, anon, authenticated;
grant execute on function public.load_execution_workspace(uuid) to authenticated;

create function public.save_execution_workspace_record(
  p_tenant_id uuid, p_business_id uuid, p_actor_id uuid, p_record_id uuid,
  p_expected_revision integer, p_request_id uuid, p_record jsonb
)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_previous public.execution_workspace_records%rowtype;
  v_role public.tenant_role;
  v_event jsonb;
  v_saved jsonb;
begin
  if current_user <> 'service_role' then
    raise exception using errcode = '42501', message = 'Trusted execution service required.';
  end if;
  -- Lock current membership rows so revocation and a write cannot race.
  select bm.role into v_role from public.business_memberships bm
  join public.tenant_memberships tm on tm.tenant_id = bm.tenant_id and tm.user_id = bm.user_id
  join public.businesses b on b.id = bm.business_id and b.tenant_id = bm.tenant_id
  where bm.business_id = p_business_id and bm.tenant_id = p_tenant_id and bm.user_id = p_actor_id
    and b.archived_at is null
  for share of bm, tm, b;
  if not found or v_role not in ('owner','admin','editor') then
    raise exception using errcode = '42501', message = 'Current business write access required.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_record_id::text, 0));
  select record into v_saved from public.execution_workspace_revisions
  where tenant_id = p_tenant_id and business_id = p_business_id and request_id = p_request_id;
  if found then
    if v_saved <> p_record then raise exception using errcode = '40001', message = 'Request identity was reused with different data.'; end if;
    return v_saved;
  end if;
  select * into v_previous from public.execution_workspace_records where id = p_record_id for update;
  if found and (v_previous.tenant_id <> p_tenant_id or v_previous.business_id <> p_business_id) then
    raise exception using errcode = '42501', message = 'Execution scope mismatch.';
  end if;
  if coalesce(v_previous.revision, 0) <> p_expected_revision then
    raise exception using errcode = '40001', message = 'Execution record changed; reload before saving.';
  end if;
  v_event := p_record->'events'->-1;
  if p_record->>'id' is distinct from p_record_id::text
     or p_record->>'tenantId' is distinct from p_tenant_id::text
     or p_record->>'businessId' is distinct from p_business_id::text
     or p_record->>'mode' is distinct from 'authenticated'
     or p_record->>'schemaVersion' is distinct from '1'
     or (p_record->>'revision')::integer is distinct from p_expected_revision + 1
     or jsonb_array_length(p_record->'events') is distinct from p_expected_revision + 1
     or v_event->>'id' is distinct from p_request_id::text
     or v_event->>'actor' is distinct from p_actor_id::text
     or v_event->>'recordId' is distinct from p_record_id::text
     or octet_length(p_record::text) > 1000000
  then raise exception using errcode = '22023', message = 'Invalid execution record envelope.'; end if;
  if v_event->>'action' = 'review' and v_role not in ('owner','admin') then
    raise exception using errcode = '42501', message = 'Business reviewer role required.';
  end if;
  if v_event->>'action' = 'provider_update' or exists (
    select 1 from jsonb_array_elements(p_record->'attempts') a
    where a->>'confirmation' is distinct from 'operator_reported'
      or a->>'simulation' is distinct from 'false'
      or a->>'reservationMinor' is distinct from '0'
  ) then raise exception using errcode = '42501', message = 'Provider confirmation and spending are outside guided execution authority.'; end if;
  if exists (select 1 from jsonb_array_elements(p_record->'learnings') l
    where l->>'evidenceState' is distinct from 'observation_candidate'
      or l->>'promotionState' not in ('candidate','reviewed_local_candidate','changes_requested','rejected')) then
    raise exception using errcode = '42501', message = 'Validated or global learning promotion is outside this authority.';
  end if;
  if v_previous.id is not null then
    if p_record->>'workType' is distinct from v_previous.record->>'workType'
      or p_record->>'createdAt' is distinct from v_previous.record->>'createdAt'
      or exists (select 1 from jsonb_array_elements(v_previous.record->'versions') with ordinality v(item, n)
        where item is distinct from p_record->'versions'->(n::integer - 1))
      or exists (select 1 from jsonb_array_elements(v_previous.record->'events') with ordinality e(item, n)
        where item is distinct from p_record->'events'->(n::integer - 1))
      or exists (select 1 from jsonb_array_elements(v_previous.record->'results') with ordinality r(item, n)
        where item is distinct from p_record->'results'->(n::integer - 1))
      or exists (select 1 from jsonb_array_elements(v_previous.record->'reviews') with ordinality r(item, n)
        where item->>'decision' <> 'pending' and item is distinct from p_record->'reviews'->(n::integer - 1))
    then raise exception using errcode = '22023', message = 'Historical versions, events, results and decided reviews are immutable.'; end if;
  end if;
  insert into public.execution_workspace_records(id, tenant_id, business_id, revision, record)
  values(p_record_id, p_tenant_id, p_business_id, p_expected_revision + 1, p_record)
  on conflict(id) do update set revision = excluded.revision, record = excluded.record, updated_at = now();
  insert into public.execution_workspace_revisions(record_id, tenant_id, business_id, revision, request_id, actor_id, record)
  values(p_record_id, p_tenant_id, p_business_id, p_expected_revision + 1, p_request_id, p_actor_id, p_record);
  return p_record;
end;
$$;
revoke all on function public.save_execution_workspace_record(uuid,uuid,uuid,uuid,integer,uuid,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.save_execution_workspace_record(uuid,uuid,uuid,uuid,integer,uuid,jsonb) to service_role;
