-- Private Product Brain v0.1.1 Candidate.6 hardening.
-- Candidate.5 and Measurement M0 remain immutable. This forward migration
-- closes authority, freshness, relationship, idempotency, and worker-durability
-- gaps without enabling consequential actions.

-- ---------------------------------------------------------------------------
-- Private legacy retrieval boundary and minimized route tickets
-- ---------------------------------------------------------------------------

create schema if not exists product_brain_private;
revoke all on schema product_brain_private from public, anon, authenticated, service_role;

do $$
begin
  if to_regprocedure('public.load_product_brain_context(uuid,text,text,text,integer)') is not null
     and to_regprocedure('product_brain_private.load_product_brain_context(uuid,text,text,text,integer)') is null then
    alter function public.load_product_brain_context(uuid, text, text, text, integer)
      set schema product_brain_private;
  end if;
end;
$$;

revoke all on function product_brain_private.load_product_brain_context(uuid, text, text, text, integer)
  from public, anon, authenticated, service_role;
alter function product_brain_private.load_product_brain_context(uuid, text, text, text, integer)
  set search_path = public, extensions, pg_temp;

drop policy if exists product_brain_route_plan_tickets_select_own_active
  on public.product_brain_route_plan_tickets;
revoke all on table public.product_brain_route_plan_tickets
  from public, anon, authenticated, service_role;

-- Existing tickets are deliberately discarded. They are short-lived runtime
-- capabilities, not durable business history, and contain the plaintext that
-- Candidate.6 no longer retains.
delete from public.product_brain_route_plan_tickets;

alter table public.product_brain_route_plan_tickets
  add column if not exists task_hash text,
  add column if not exists query_hash text;
alter table public.product_brain_route_plan_tickets
  drop column if exists task,
  drop column if exists query;
alter table public.product_brain_route_plan_tickets
  alter column task_hash set not null,
  alter column query_hash set not null;
alter table public.product_brain_route_plan_tickets
  drop constraint if exists product_brain_route_plan_tickets_task_bound,
  drop constraint if exists product_brain_route_plan_tickets_query_bound,
  drop constraint if exists product_brain_route_plan_tickets_task_hash_valid,
  drop constraint if exists product_brain_route_plan_tickets_query_hash_valid,
  add constraint product_brain_route_plan_tickets_task_hash_valid
    check (task_hash ~ '^[a-f0-9]{64}$'),
  add constraint product_brain_route_plan_tickets_query_hash_valid
    check (query_hash ~ '^[a-f0-9]{64}$');

create or replace function public.register_product_brain_route_plan(
  p_actor_user_id uuid,
  p_business_id uuid,
  p_task text,
  p_query text,
  p_problem_types text[],
  p_route_ids text[],
  p_route_plan_hash text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_role text := current_setting('request.jwt.claim.role', true);
  target_tenant_id uuid;
  normalized_problem_types text[];
  normalized_route_ids text[];
  result_id uuid;
begin
  if request_role <> 'service_role' then
    raise exception using errcode = '42501', message = 'Only the server route authority may register a route plan.';
  end if;

  select business.tenant_id
  into target_tenant_id
  from public.businesses business
  where business.id = p_business_id
    and business.archived_at is null
    and exists (
      select 1
      from public.business_memberships membership
      join public.tenant_memberships tenant_membership
        on tenant_membership.tenant_id = membership.tenant_id
       and tenant_membership.user_id = membership.user_id
      where membership.tenant_id = business.tenant_id
        and membership.business_id = business.id
        and membership.user_id = p_actor_user_id
    );

  if target_tenant_id is null then
    raise exception using errcode = '42501', message = 'An active business member is required for a route plan.';
  end if;
  if char_length(btrim(coalesce(p_task, ''))) not between 1 and 500
     or char_length(btrim(coalesce(p_query, ''))) not between 1 and 4000 then
    raise exception using errcode = '22023', message = 'A bounded task and query are required for a route plan.';
  end if;
  if p_problem_types is null
     or cardinality(p_problem_types) not between 1 and 12
     or exists (
       select 1 from unnest(p_problem_types) value
       where char_length(btrim(coalesce(value, ''))) not between 1 and 120
     ) then
    raise exception using errcode = '22023', message = 'A bounded canonical problem-type array is required.';
  end if;
  if p_route_ids is null
     or cardinality(p_route_ids) not between 1 and 40
     or exists (
       select 1 from unnest(p_route_ids) value
       where char_length(btrim(coalesce(value, ''))) not between 1 and 160
     ) then
    raise exception using errcode = '22023', message = 'A bounded canonical route-ID array is required.';
  end if;
  if p_route_plan_hash is null or p_route_plan_hash !~ '^[a-f0-9]{64}$' then
    raise exception using errcode = '22023', message = 'A SHA-256 canonical route-plan hash is required.';
  end if;

  select array_agg(value order by first_ordinal)
  into normalized_problem_types
  from (
    select upper(btrim(input.value)) as value, min(input.ordinality) as first_ordinal
    from unnest(p_problem_types) with ordinality as input(value, ordinality)
    group by upper(btrim(input.value))
  ) normalized;

  select array_agg(value order by first_ordinal)
  into normalized_route_ids
  from (
    select btrim(input.value) as value, min(input.ordinality) as first_ordinal
    from unnest(p_route_ids) with ordinality as input(value, ordinality)
    group by btrim(input.value)
  ) normalized;

  -- Every registration performs bounded deterministic cleanup. Tickets live
  -- for at most five minutes and store only task/query digests.
  delete from public.product_brain_route_plan_tickets where expires_at <= now();

  insert into public.product_brain_route_plan_tickets (
    tenant_id,
    business_id,
    actor_user_id,
    task_hash,
    query_hash,
    problem_types,
    route_ids,
    route_plan_hash
  ) values (
    target_tenant_id,
    p_business_id,
    p_actor_user_id,
    encode(extensions.digest(btrim(p_task), 'sha256'), 'hex'),
    encode(extensions.digest(btrim(p_query), 'sha256'), 'hex'),
    normalized_problem_types,
    normalized_route_ids,
    p_route_plan_hash
  ) returning id into result_id;

  return result_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Transaction-safe active-owner invariant
-- ---------------------------------------------------------------------------

create or replace function public.enforce_active_business_owner_invariant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_archived_at timestamptz;
begin
  if old.role <> 'owner'::public.tenant_role
     or (
       tg_op = 'UPDATE'
       and new.role = 'owner'::public.tenant_role
       and new.business_id = old.business_id
       and new.tenant_id = old.tenant_id
       and (
         new.user_id = old.user_id
         or exists (
           select 1
           from public.tenant_memberships tenant_membership
           where tenant_membership.tenant_id = new.tenant_id
             and tenant_membership.user_id = new.user_id
         )
       )
     ) then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  -- The business row is the serialization point for every owner-changing
  -- transaction, including foreign-key cascades from tenant membership.
  select business.archived_at
  into target_archived_at
  from public.businesses business
  where business.id = old.business_id
  for update;

  if found and target_archived_at is null and not exists (
    select 1
    from public.business_memberships membership
    join public.tenant_memberships tenant_membership
      on tenant_membership.tenant_id = membership.tenant_id
     and tenant_membership.user_id = membership.user_id
    where membership.business_id = old.business_id
      and membership.role = 'owner'::public.tenant_role
      and membership.user_id <> old.user_id
  ) then
    raise exception using
      errcode = '23514',
      message = 'An active business must retain at least one active owner.';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists business_memberships_preserve_active_owner
  on public.business_memberships;
create trigger business_memberships_preserve_active_owner
before delete or update of role, user_id, business_id, tenant_id on public.business_memberships
for each row execute function public.enforce_active_business_owner_invariant();

revoke all on function public.enforce_active_business_owner_invariant()
  from public, anon, authenticated, service_role;

comment on function public.enforce_active_business_owner_invariant() is
  'Serializes active-business owner demotions/deletions on the business row. Archived businesses may have zero active owners as part of their separate governed archive lifecycle.';

create or replace function public.require_active_business_for_website_ingestion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.source_kind = 'WEBSITE_USER_ATTESTED'
     and not exists (
       select 1
       from public.businesses business
       where business.id = new.business_id
         and business.tenant_id = new.tenant_id
         and business.archived_at is null
     ) then
    raise exception using errcode = '23514', message = 'Website ingestion requires an active business.';
  end if;
  return new;
end;
$$;

drop trigger if exists ingestion_runs_require_active_website_business
  on public.ingestion_runs;
create trigger ingestion_runs_require_active_website_business
before insert or update of tenant_id, business_id, source_kind on public.ingestion_runs
for each row execute function public.require_active_business_for_website_ingestion();

revoke all on function public.require_active_business_for_website_ingestion()
  from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Durable worker leases and persisted page plans
-- ---------------------------------------------------------------------------

alter table public.ingestion_runs
  add column if not exists lease_token uuid,
  add column if not exists lease_owner text,
  add column if not exists lease_expires_at timestamptz,
  add column if not exists plan_initialized_at timestamptz;

alter table public.ingestion_runs
  drop constraint if exists ingestion_runs_lease_complete,
  add constraint ingestion_runs_lease_complete check (
    (lease_token is null and lease_owner is null and lease_expires_at is null)
    or (
      lease_token is not null
      and char_length(btrim(lease_owner)) between 1 and 160
      and lease_expires_at is not null
    )
  );

alter table public.ingestion_run_pages
  add column if not exists planned_url text;
update public.ingestion_run_pages
set planned_url = source_url
where planned_url is null;
alter table public.ingestion_run_pages
  alter column planned_url set not null,
  drop constraint if exists ingestion_run_pages_ingestion_run_id_source_url_key,
  drop constraint if exists ingestion_run_pages_state,
  add constraint ingestion_run_pages_state check (
    state in ('PENDING', 'FETCHED', 'STAGED', 'UNCHANGED', 'FAILED', 'CANCELLED')
  ),
  add constraint ingestion_run_pages_planned_url_https check (planned_url ~ '^https://'),
  add constraint ingestion_run_pages_run_planned_url_key unique (ingestion_run_id, planned_url);

create index if not exists ingestion_runs_lease_reclaim_idx
  on public.ingestion_runs (status, lease_expires_at)
  where status = 'RUNNING'::public.product_ingestion_status;

create or replace function product_brain_private.assert_worker_lease(
  p_ingestion_run_id uuid,
  p_lease_token uuid
)
returns public.ingestion_runs
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_role text := current_setting('request.jwt.claim.role', true);
  run_record public.ingestion_runs%rowtype;
  business_archived_at timestamptz;
begin
  if request_role <> 'service_role' then
    raise exception using errcode = '42501', message = 'Only the narrow website worker may use an ingestion lease.';
  end if;
  -- Discover the immutable business key, then serialize business before run.
  -- This makes first-source creation and every lease mutation share the same
  -- lock order as finish and fact promotion.
  select run.* into run_record
  from public.ingestion_runs run
  where run.id = p_ingestion_run_id;
  if not found then
    raise exception using errcode = '55000', message = 'A current run-owned worker lease is required.';
  end if;
  select business.archived_at
  into business_archived_at
  from public.businesses business
  where business.id = run_record.business_id
    and business.tenant_id = run_record.tenant_id
  for update;
  if not found then
    raise exception using errcode = '55000', message = 'A current run-owned worker lease is required.';
  end if;
  select run.* into run_record
  from public.ingestion_runs run
  where run.id = p_ingestion_run_id
  for update;
  if not found
     or run_record.status <> 'RUNNING'::public.product_ingestion_status
     or run_record.lease_token is distinct from p_lease_token
     or run_record.lease_expires_at is null
     or run_record.lease_expires_at <= now() then
    raise exception using errcode = '55000', message = 'A current run-owned worker lease is required.';
  end if;
  if run_record.cancellation_requested_at is not null then
    raise exception using errcode = '57014', message = 'Cancelled website ingestion cannot continue.';
  end if;
  if run_record.timeout_at is not null and run_record.timeout_at <= now() then
    raise exception using errcode = '57014', message = 'Timed-out website ingestion cannot continue.';
  end if;
  if business_archived_at is not null then
    raise exception using errcode = '57014', message = 'Archived business ingestion cannot continue.';
  end if;
  return run_record;
end;
$$;

revoke all on function product_brain_private.assert_worker_lease(uuid, uuid)
  from public, anon, authenticated, service_role;

create function public.claim_product_brain_website_ingestion_run_v2(
  p_ingestion_run_id uuid,
  p_lease_owner text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_role text := current_setting('request.jwt.claim.role', true);
  run_record public.ingestion_runs%rowtype;
  business_name text;
  new_lease_token uuid;
begin
  if request_role <> 'service_role' then
    raise exception using errcode = '42501', message = 'Only the narrow website worker may claim an ingestion run.';
  end if;
  if char_length(btrim(coalesce(p_lease_owner, ''))) not between 1 and 160 then
    raise exception using errcode = '22023', message = 'A bounded worker lease owner is required.';
  end if;

  select run.* into run_record
  from public.ingestion_runs run
  where run.id = p_ingestion_run_id
  for update;

  if not found or run_record.source_kind <> 'WEBSITE_USER_ATTESTED' then
    raise exception using errcode = '23514', message = 'The canonical website ingestion run does not exist.';
  end if;
  if run_record.status in (
    'SUCCEEDED'::public.product_ingestion_status,
    'FAILED'::public.product_ingestion_status,
    'CANCELLED'::public.product_ingestion_status
  ) then
    return jsonb_build_object('run_id', run_record.id, 'status', run_record.status);
  end if;
  if not exists (
    select 1
    from public.tenant_memberships tenant_membership
    join public.business_memberships business_membership
      on business_membership.tenant_id = tenant_membership.tenant_id
     and business_membership.user_id = tenant_membership.user_id
    where tenant_membership.tenant_id = run_record.tenant_id
      and tenant_membership.user_id = run_record.requested_by
      and business_membership.business_id = run_record.business_id
      and business_membership.role in (
        'owner'::public.tenant_role,
        'admin'::public.tenant_role,
        'editor'::public.tenant_role
      )
  ) then
    update public.ingestion_runs
    set status = 'CANCELLED',
        completed_at = now(),
        last_error = 'REQUESTER_ACCESS_REVOKED',
        error_code = 'REQUESTER_ACCESS_REVOKED',
        lease_token = null,
        lease_owner = null,
        lease_expires_at = null
    where id = run_record.id;
    return jsonb_build_object('run_id', run_record.id, 'status', 'CANCELLED');
  end if;
  if not exists (
    select 1
    from public.businesses business
    where business.id = run_record.business_id
      and business.tenant_id = run_record.tenant_id
      and business.archived_at is null
  ) then
    update public.ingestion_runs
    set status = 'CANCELLED',
        completed_at = now(),
        last_error = 'BUSINESS_ARCHIVED',
        error_code = 'BUSINESS_ARCHIVED',
        lease_token = null,
        lease_owner = null,
        lease_expires_at = null
    where id = run_record.id;
    return jsonb_build_object('run_id', run_record.id, 'status', 'CANCELLED');
  end if;
  if run_record.cancellation_requested_at is not null then
    update public.ingestion_runs
    set status = 'CANCELLED',
        completed_at = now(),
        error_code = 'CANCELLED_BY_USER',
        lease_token = null,
        lease_owner = null,
        lease_expires_at = null
    where id = run_record.id;
    return jsonb_build_object('run_id', run_record.id, 'status', 'CANCELLED');
  end if;
  if run_record.timeout_at is not null and run_record.timeout_at <= now() then
    update public.ingestion_runs
    set status = 'FAILED',
        completed_at = now(),
        error_code = 'INGESTION_TIMEOUT',
        lease_token = null,
        lease_owner = null,
        lease_expires_at = null
    where id = run_record.id;
    return jsonb_build_object('run_id', run_record.id, 'status', 'FAILED');
  end if;
  if run_record.status = 'RUNNING'::public.product_ingestion_status
     and run_record.lease_token is not null
     and run_record.lease_expires_at > now() then
    return jsonb_build_object(
      'run_id', run_record.id,
      'status', 'LEASE_HELD',
      'lease_expires_at', run_record.lease_expires_at
    );
  end if;

  new_lease_token := gen_random_uuid();
  update public.ingestion_runs
  set status = 'RUNNING',
      started_at = coalesce(started_at, now()),
      claimed_at = now(),
      heartbeat_at = now(),
      lease_token = new_lease_token,
      lease_owner = btrim(p_lease_owner),
      lease_expires_at = now() + interval '2 minutes',
      last_error = null
  where id = run_record.id
  returning * into run_record;

  select business.name into business_name
  from public.businesses business
  where business.id = run_record.business_id;

  return jsonb_build_object(
    'run_id', run_record.id,
    'status', run_record.status,
    'tenant_id', run_record.tenant_id,
    'business_id', run_record.business_id,
    'business_name', business_name,
    'canonical_url', run_record.metadata ->> 'canonical_url',
    'max_pages', run_record.requested_page_count,
    'processing_authorization', run_record.metadata -> 'processing_authorization',
    'domain_ownership', run_record.metadata -> 'domain_ownership',
    'robots', run_record.metadata -> 'robots',
    'lease_token', run_record.lease_token,
    'lease_owner', run_record.lease_owner,
    'lease_expires_at', run_record.lease_expires_at,
    'plan_initialized', run_record.plan_initialized_at is not null,
    'planned_pages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'source_url', page.source_url,
        'planned_url', page.planned_url,
        'page_kind', page.page_kind,
        'state', page.state,
        'content_hash', page.content_hash,
        'source_version_id', page.source_version_id,
        'ingestion_item_id', page.ingestion_item_id,
        'retry_count', page.retry_count
      ) order by page.created_at, page.id)
      from public.ingestion_run_pages page
      where page.ingestion_run_id = run_record.id
    ), '[]'::jsonb),
    'previous_source_versions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'source_version_id', page.source_version_id,
        'canonical_locator', page.source_url,
        'content_hash', page.content_hash,
        'created_at', page.processed_at,
        'parser_version', version.provenance ->> 'parser_version',
        'superseded_at', item.superseded_at,
        'body_stored', false,
        'raw_html_retained', false
      ) order by page.processed_at, page.id)
      from public.ingestion_run_pages page
      join public.ingestion_runs successful_run
        on successful_run.id = page.ingestion_run_id
       and successful_run.status = 'SUCCEEDED'::public.product_ingestion_status
      join public.ingestion_items item
        on item.id = page.ingestion_item_id
       and item.superseded_at is null
      left join public.source_versions version on version.id = page.source_version_id
      where page.tenant_id = run_record.tenant_id
        and page.business_id = run_record.business_id
        and page.state in ('STAGED', 'UNCHANGED')
        and page.content_hash is not null
    ), '[]'::jsonb)
  );
end;
$$;

create function public.plan_product_brain_website_ingestion_pages(
  p_ingestion_run_id uuid,
  p_lease_token uuid,
  p_pages jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run_record public.ingestion_runs%rowtype;
  page jsonb;
  canonical_origin text;
  source_url text;
begin
  select * into run_record
  from product_brain_private.assert_worker_lease(p_ingestion_run_id, p_lease_token);
  if jsonb_typeof(p_pages) <> 'array'
     or jsonb_array_length(p_pages) not between 1 and run_record.requested_page_count then
    raise exception using errcode = '22023', message = 'A bounded non-empty website page plan is required.';
  end if;

  -- Once initialized, the database plan is immutable. Retries receive the
  -- persisted plan instead of rediscovering or broadening URL scope.
  if run_record.plan_initialized_at is null then
    canonical_origin := run_record.metadata ->> 'canonical_origin';
    for page in select value from jsonb_array_elements(p_pages)
    loop
      source_url := nullif(btrim(page ->> 'source_url'), '');
      if jsonb_typeof(page) <> 'object'
         or source_url is null
         or char_length(source_url) > 2048
         or not (source_url = canonical_origin or source_url like canonical_origin || '/%') then
        raise exception using errcode = '22023', message = 'Planned page escaped the run-owned HTTPS origin.';
      end if;
      insert into public.ingestion_run_pages (
        tenant_id,
        business_id,
        ingestion_run_id,
        planned_url,
        source_url,
        page_kind,
        state
      ) values (
        run_record.tenant_id,
        run_record.business_id,
        run_record.id,
        source_url,
        source_url,
        nullif(upper(btrim(page ->> 'page_kind')), ''),
        'PENDING'
      ) on conflict (ingestion_run_id, planned_url) do nothing;
    end loop;

    if (select count(*) from public.ingestion_run_pages p where p.ingestion_run_id = run_record.id)
       > run_record.requested_page_count then
      raise exception using errcode = '23514', message = 'Persisted page plan exceeded the run limit.';
    end if;

    update public.ingestion_runs
    set plan_initialized_at = now(),
        heartbeat_at = now(),
        lease_expires_at = now() + interval '2 minutes'
    where id = run_record.id;
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'source_url', persisted.source_url,
      'planned_url', persisted.planned_url,
      'page_kind', persisted.page_kind,
      'state', persisted.state,
      'content_hash', persisted.content_hash,
      'source_version_id', persisted.source_version_id,
      'ingestion_item_id', persisted.ingestion_item_id,
      'retry_count', persisted.retry_count
    ) order by persisted.created_at, persisted.id)
    from public.ingestion_run_pages persisted
    where persisted.ingestion_run_id = run_record.id
  ), '[]'::jsonb);
end;
$$;

create function public.heartbeat_product_brain_website_ingestion_run(
  p_ingestion_run_id uuid,
  p_lease_token uuid
)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  run_record public.ingestion_runs%rowtype;
  new_expiry timestamptz;
begin
  select * into run_record
  from product_brain_private.assert_worker_lease(p_ingestion_run_id, p_lease_token);
  update public.ingestion_runs
  set heartbeat_at = now(),
      lease_expires_at = now() + interval '2 minutes'
  where id = run_record.id
  returning lease_expires_at into new_expiry;
  return new_expiry;
end;
$$;

create function public.record_product_brain_website_ingestion_retry_v2(
  p_ingestion_run_id uuid,
  p_lease_token uuid,
  p_error text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  run_record public.ingestion_runs%rowtype;
begin
  select * into run_record
  from product_brain_private.assert_worker_lease(p_ingestion_run_id, p_lease_token);
  update public.ingestion_runs
  set retry_count = retry_count + 1,
      last_error = left(nullif(btrim(coalesce(p_error, '')), ''), 1000),
      heartbeat_at = now(),
      -- Release immediately so an Inngest retry can reclaim without waiting
      -- for the crash-recovery expiry window.
      lease_token = null,
      lease_owner = null,
      lease_expires_at = null
  where id = run_record.id;
  return run_record.id;
end;
$$;

alter table public.extraction_candidates
  add column if not exists stale_at timestamptz;

create or replace function public.retire_superseded_product_ingestion_item()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid;
begin
  if old.superseded_at is null and new.superseded_at is not null then
    select coalesce(auth.uid(), ingestion_run.requested_by)
    into actor_id
    from public.ingestion_runs ingestion_run
    where ingestion_run.id = old.ingestion_run_id;
    if actor_id is null then
      raise exception using errcode = '42501', message = 'A canonical ingestion actor is required to retire changed-page memory.';
    end if;

    update public.extraction_candidates candidate
    set stale_at = coalesce(candidate.stale_at, now()),
        status = case
          when candidate.status = 'PENDING'::public.extraction_candidate_status
            then 'ARCHIVED'::public.extraction_candidate_status
          else candidate.status
        end,
        reviewed_by = case
          when candidate.status = 'PENDING'::public.extraction_candidate_status
            then actor_id
          else candidate.reviewed_by
        end,
        reviewed_at = case
          when candidate.status = 'PENDING'::public.extraction_candidate_status
            then coalesce(candidate.reviewed_at, now())
          else candidate.reviewed_at
        end
    where candidate.ingestion_item_id = old.id;

    -- business_evidence is append-only. Its immutable provenance remains stored;
    -- the stale candidate and superseded item make it ineligible in the resolver.
    update public.business_facts fact
    set valid_until = now(),
        review_due_at = now(),
        updated_by = actor_id,
        updated_at = now()
    where fact.tenant_id = old.tenant_id
      and fact.business_id = old.business_id
      and fact.review_status = 'APPROVED'::public.review_status
      and fact.archived_at is null
      and (fact.valid_until is null or fact.valid_until > now())
      and (
        fact.source_version_id = old.source_version_id
        or exists (
          select 1
          from public.business_evidence evidence
          where evidence.tenant_id = fact.tenant_id
            and evidence.business_id = fact.business_id
            and (
              evidence.id = fact.primary_evidence_id
              or exists (
                select 1 from public.business_fact_evidence fact_evidence
                where fact_evidence.business_fact_id = fact.id
                  and fact_evidence.evidence_id = evidence.id
                  and fact_evidence.tenant_id = fact.tenant_id
                  and fact_evidence.business_id = fact.business_id
              )
            )
            and (
              evidence.source_version_id = old.source_version_id
              or (
                evidence.target_record_table = 'extraction_candidates'
                and exists (
                  select 1 from public.extraction_candidates candidate
                  where candidate.id = evidence.target_record_id
                    and candidate.ingestion_item_id = old.id
                )
              )
            )
        )
      );
  end if;
  return new;
end;
$$;

create function public.checkpoint_product_brain_website_page_v2(
  p_ingestion_run_id uuid,
  p_lease_token uuid,
  p_planned_url text,
  p_source_url text,
  p_content_hash text,
  p_page_kind text,
  p_fetched_at timestamptz,
  p_candidates jsonb,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run_record public.ingestion_runs%rowtype;
  source_record public.sources%rowtype;
  source_version_record public.source_versions%rowtype;
  prior_processing_version public.source_versions%rowtype;
  item_record public.ingestion_items%rowtype;
  page_record public.ingestion_run_pages%rowtype;
  current_item public.ingestion_items%rowtype;
  candidate jsonb;
  inserted_candidates integer := 0;
  inserted_now integer;
  parser_version text;
  version_identity text;
begin
  select * into run_record
  from product_brain_private.assert_worker_lease(p_ingestion_run_id, p_lease_token);

  select page.* into page_record
  from public.ingestion_run_pages page
  where page.ingestion_run_id = run_record.id
    and page.planned_url = p_planned_url
  for update;
  if not found then
    raise exception using errcode = '22023', message = 'Page is outside the persisted run-owned plan.';
  end if;
  if p_source_url is null
     or char_length(p_source_url) > 2048
     or not (
       p_source_url = run_record.metadata ->> 'canonical_origin'
       or p_source_url like (run_record.metadata ->> 'canonical_origin') || '/%'
     ) then
    raise exception using errcode = '22023', message = 'Final page URL escaped the run-owned HTTPS origin.';
  end if;
  if page_record.state in ('STAGED', 'UNCHANGED') then
    update public.ingestion_runs
    set heartbeat_at = now(), lease_expires_at = now() + interval '2 minutes'
    where id = run_record.id;
    return jsonb_build_object(
      'run_id', run_record.id,
      'page_id', page_record.id,
      'source_version_id', page_record.source_version_id,
      'ingestion_item_id', page_record.ingestion_item_id,
      'inserted_candidates', 0,
      'page_state', page_record.state,
      'replayed', true
    );
  end if;
  if page_record.state <> 'PENDING' then
    raise exception using errcode = '22023', message = 'Only an unfinished planned page may be checkpointed.';
  end if;
  if p_content_hash is null or p_content_hash !~ '^[a-f0-9]{64}$' then
    raise exception using errcode = '22023', message = 'A SHA-256 page content hash is required.';
  end if;
  if jsonb_typeof(p_candidates) <> 'array' or jsonb_array_length(p_candidates) > 20 then
    raise exception using errcode = '22023', message = 'A page may stage at most 20 candidates.';
  end if;
  if jsonb_typeof(p_metadata) <> 'object'
     or public.product_json_has_forbidden_keys(p_metadata, array['raw_html', 'raw_body']) then
    raise exception using errcode = '22023', message = 'Page metadata must be raw-content-free.';
  end if;

  parser_version := coalesce(
    nullif(btrim(p_metadata ->> 'parser_version'), ''),
    'PB11_BOUNDED_WEBSITE_V1'
  );
  if char_length(parser_version) not between 1 and 120 then
    raise exception using errcode = '22023', message = 'A bounded parser version is required.';
  end if;

  -- Same URL, content, and parser means no new canonical version or item.
  select item.* into current_item
  from public.ingestion_items item
  join public.ingestion_runs successful_run
    on successful_run.id = item.ingestion_run_id
   and successful_run.status = 'SUCCEEDED'::public.product_ingestion_status
  join public.source_versions version on version.id = item.source_version_id
  where item.tenant_id = run_record.tenant_id
    and item.business_id = run_record.business_id
    and item.source_url = p_source_url
    and item.content_hash = p_content_hash
    and item.superseded_at is null
    and item.page_state = 'STAGED'
    and coalesce(version.provenance ->> 'parser_version', 'PB11_BOUNDED_WEBSITE_V1') = parser_version
  order by item.created_at desc, item.id desc
  limit 1
  for share of item, version;

  if found then
    update public.ingestion_run_pages
    set state = 'UNCHANGED',
        source_url = p_source_url,
        page_kind = nullif(upper(btrim(coalesce(p_page_kind, ''))), ''),
        content_hash = current_item.content_hash,
        source_version_id = current_item.source_version_id,
        ingestion_item_id = current_item.id,
        last_error = null,
        processed_at = now(),
        updated_at = now()
    where id = page_record.id
    returning * into page_record;

    update public.ingestion_runs run
    set processed_page_count = (
          select count(*) from public.ingestion_run_pages page
          where page.ingestion_run_id = run.id and page.state in ('STAGED', 'UNCHANGED')
        ),
        heartbeat_at = now(),
        lease_expires_at = now() + interval '2 minutes',
        last_error = null
    where run.id = run_record.id
    returning * into run_record;

    return jsonb_build_object(
      'run_id', run_record.id,
      'page_id', page_record.id,
      'source_version_id', current_item.source_version_id,
      'ingestion_item_id', current_item.id,
      'inserted_candidates', 0,
      'processed_page_count', run_record.processed_page_count,
      'page_state', 'UNCHANGED',
      'raw_html_retained', false
    );
  end if;

  select source.* into source_record
  from public.sources source
  where source.scope = 'BUSINESS'::public.knowledge_scope
    and source.tenant_id = run_record.tenant_id
    and source.business_id = run_record.business_id
    and source.canonical_url = run_record.metadata ->> 'canonical_url'
    and source.archived_at is null
    and (source.rights_expires_at is null or source.rights_expires_at > now())
    and source.rights_status not in (
      'UNKNOWN'::public.rights_status,
      'RESTRICTED'::public.rights_status
    )
    and source.metadata ->> 'product_brain_ingestion' = 'true'
    and coalesce(source.metadata ->> 'domain_ownership_status', 'UNVERIFIED') = 'UNVERIFIED'
  order by source.created_at
  limit 1
  for update;

  if not found then
    insert into public.sources (
      tenant_id, business_id, scope, source_type, rights_status, title,
      canonical_url, attribution, permitted_use, rights_notes, accessed_at,
      store_metadata, store_original_summary, store_short_excerpt,
      store_full_text, create_embeddings, fine_tune, redistribute,
      commercial_internal_use, metadata, review_status, created_by, updated_by
    )
    select
      run_record.tenant_id,
      run_record.business_id,
      'BUSINESS',
      'OTHER',
      'REFERENCE_ONLY',
      business.name || ' user-attested website',
      run_record.metadata ->> 'canonical_url',
      null,
      'Metadata analysis and review-gated candidate extraction only.',
      'Processing was user-attested. Domain ownership remains unverified.',
      now(), true, true, false, false, false, false, false, false,
      jsonb_build_object(
        'product_brain_ingestion', true,
        'processing_authorization_method', 'USER_ATTESTED',
        'processing_authorization_actor_id', run_record.requested_by,
        'domain_ownership_status', 'UNVERIFIED',
        'domain_ownership_method', 'NONE',
        'robots_method', 'USER_ATTESTED',
        'first_party_authority', false
      ),
      'DRAFT',
      run_record.requested_by,
      run_record.requested_by
    from public.businesses business
    where business.id = run_record.business_id
    returning * into source_record;
  end if;

  version_identity := encode(extensions.digest(
    p_source_url || E'\n' || p_content_hash || E'\n' || parser_version,
    'sha256'
  ), 'hex');

  select version.* into source_version_record
  from public.source_versions version
  where version.source_id = source_record.id
    and version.version_label = 'pb-c6-' || left(version_identity, 32)
  limit 1;

  if not found then
    select version.* into prior_processing_version
    from public.source_versions version
    where version.source_id = source_record.id
      and version.locator = p_source_url
      and version.content_hash = p_content_hash
    order by version.created_at desc, version.id desc
    limit 1;

    insert into public.source_versions (
      source_id,
      version_label,
      content_hash,
      retrieved_at,
      locator,
      notes,
      provenance,
      created_by
    ) values (
      source_record.id,
      'pb-c6-' || left(version_identity, 32),
      p_content_hash,
      coalesce(p_fetched_at, now()),
      p_source_url,
      'Candidate.6 page/hash/parser identity; raw website body not retained.',
      jsonb_build_object(
        'canonical_page_url', p_source_url,
        'parser_version', parser_version,
        'parser_sha256', p_metadata ->> 'parser_sha256',
        'version_identity_sha256', version_identity,
        'reprocesses_source_version_id', prior_processing_version.id,
        'body_stored', false,
        'raw_html_retained', false,
        'processing_authorization_method', 'USER_ATTESTED',
        'domain_ownership_status', 'UNVERIFIED',
        'robots_method', 'USER_ATTESTED'
      ),
      run_record.requested_by
    ) returning * into source_version_record;
  end if;

  insert into public.ingestion_items (
    tenant_id, business_id, ingestion_run_id, source_url, source_version_id,
    content_hash, page_kind, fetched_at, metadata, page_state, created_at, updated_at
  ) values (
    run_record.tenant_id,
    run_record.business_id,
    run_record.id,
    p_source_url,
    source_version_record.id,
    p_content_hash,
    nullif(upper(btrim(coalesce(p_page_kind, ''))), ''),
    coalesce(p_fetched_at, now()),
    p_metadata || jsonb_build_object(
      'parser_version', parser_version,
      'version_identity_sha256', version_identity,
      'raw_html_retained', false
    ),
    'STAGED',
    clock_timestamp(),
    now()
  ) on conflict do nothing
  returning * into item_record;

  if item_record.id is null then
    select item.* into item_record
    from public.ingestion_items item
    where item.ingestion_run_id = run_record.id
      and item.source_url = p_source_url
      and item.content_hash = p_content_hash
      and item.source_version_id = source_version_record.id
      and item.superseded_at is null
    order by item.created_at
    limit 1;
  end if;

  for candidate in select value from jsonb_array_elements(p_candidates)
  loop
    if jsonb_typeof(candidate) <> 'object'
       or char_length(btrim(coalesce(candidate ->> 'candidate_type', ''))) not between 1 and 120
       or jsonb_typeof(candidate -> 'payload') <> 'object'
       or public.product_json_has_forbidden_keys(candidate -> 'payload', array[
         'raw_html', 'raw_body', 'authority', 'approved', 'approval', 'rights', 'rights_allowed',
         'directive', 'directive_type', 'confirmed', 'reviewer', 'reviewer_id', 'reviewed_by', 'reviewed_at'
       ]) then
      raise exception using errcode = '22023', message = 'Worker candidate payload is invalid or carries authority/raw content.';
    end if;

    insert into public.extraction_candidates (
      tenant_id, business_id, ingestion_item_id, candidate_type, payload,
      confidence, prompt_injection_flags, source_locator, content_hash
    ) values (
      run_record.tenant_id,
      run_record.business_id,
      item_record.id,
      btrim(candidate ->> 'candidate_type'),
      candidate -> 'payload',
      greatest(0, least(coalesce((candidate ->> 'confidence')::numeric, 0.50), 1)),
      coalesce(candidate -> 'prompt_injection_flags', '[]'::jsonb),
      nullif(candidate ->> 'source_locator', ''),
      p_content_hash
    ) on conflict do nothing;
    get diagnostics inserted_now = row_count;
    inserted_candidates := inserted_candidates + inserted_now;
  end loop;

  update public.ingestion_run_pages
  set state = 'STAGED',
      source_url = p_source_url,
      page_kind = nullif(upper(btrim(coalesce(p_page_kind, ''))), ''),
      content_hash = p_content_hash,
      source_version_id = source_version_record.id,
      ingestion_item_id = item_record.id,
      last_error = null,
      processed_at = now(),
      updated_at = now()
  where id = page_record.id
  returning * into page_record;

  update public.ingestion_runs run
  set processed_page_count = (
        select count(*) from public.ingestion_run_pages page
        where page.ingestion_run_id = run.id and page.state in ('STAGED', 'UNCHANGED')
      ),
      staged_candidate_count = (
        select count(distinct staged.id)
        from public.ingestion_run_pages page
        join public.extraction_candidates staged
          on staged.ingestion_item_id = page.ingestion_item_id
        where page.ingestion_run_id = run.id
      ),
      heartbeat_at = now(),
      lease_expires_at = now() + interval '2 minutes',
      last_error = null
  where run.id = run_record.id
  returning * into run_record;

  return jsonb_build_object(
    'run_id', run_record.id,
    'page_id', page_record.id,
    'source_version_id', source_version_record.id,
    'ingestion_item_id', item_record.id,
    'inserted_candidates', inserted_candidates,
    'processed_page_count', run_record.processed_page_count,
    'staged_candidate_count', run_record.staged_candidate_count,
    'page_state', 'STAGED',
    'raw_html_retained', false
  );
end;
$$;

create function public.finish_product_brain_website_ingestion_v2(
  p_ingestion_run_id uuid,
  p_lease_token uuid,
  p_status public.product_ingestion_status,
  p_error_code text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_role text := current_setting('request.jwt.claim.role', true);
  run_record public.ingestion_runs%rowtype;
  final_status public.product_ingestion_status := p_status;
  planned_count integer;
  completed_count integer;
  review_actor uuid;
  business_archived_at timestamptz;
begin
  if request_role <> 'service_role' then
    raise exception using errcode = '42501', message = 'Only the narrow website worker may finish an ingestion run.';
  end if;
  if final_status not in (
    'SUCCEEDED'::public.product_ingestion_status,
    'FAILED'::public.product_ingestion_status,
    'CANCELLED'::public.product_ingestion_status
  ) then
    raise exception using errcode = '22023', message = 'Website ingestion may finish only as SUCCEEDED, FAILED, or CANCELLED.';
  end if;

  -- Discover the immutable business key without holding the run row. Every
  -- finish then locks business before run, matching fact promotion and avoiding
  -- a run/business/evidence lock inversion on still-running confirmed data.
  select run.* into run_record
  from public.ingestion_runs run
  where run.id = p_ingestion_run_id;
  if not found or run_record.source_kind <> 'WEBSITE_USER_ATTESTED' then
    raise exception using errcode = '23514', message = 'The canonical website ingestion run does not exist.';
  end if;
  select business.archived_at
  into business_archived_at
  from public.businesses business
  where business.id = run_record.business_id
    and business.tenant_id = run_record.tenant_id
  for update;
  if not found then
    raise exception using errcode = '23514', message = 'The canonical ingestion business does not exist.';
  end if;
  select run.* into run_record
  from public.ingestion_runs run
  where run.id = p_ingestion_run_id
  for update;
  if not found or run_record.source_kind <> 'WEBSITE_USER_ATTESTED' then
    raise exception using errcode = '23514', message = 'The canonical website ingestion run does not exist.';
  end if;
  if run_record.status in (
    'SUCCEEDED'::public.product_ingestion_status,
    'FAILED'::public.product_ingestion_status,
    'CANCELLED'::public.product_ingestion_status
  ) then
    return run_record.id;
  end if;
  if run_record.lease_token is distinct from p_lease_token
     or run_record.lease_expires_at is null
     or run_record.lease_expires_at <= now() then
    raise exception using errcode = '55000', message = 'A current run-owned worker lease is required.';
  end if;
  if run_record.cancellation_requested_at is not null then
    final_status := 'CANCELLED'::public.product_ingestion_status;
  end if;

  select count(*), count(*) filter (where state in ('STAGED', 'UNCHANGED'))
  into planned_count, completed_count
  from public.ingestion_run_pages
  where ingestion_run_id = run_record.id;
  if final_status = 'SUCCEEDED'::public.product_ingestion_status
     and (
       run_record.plan_initialized_at is null
       or planned_count < 1
       or planned_count > run_record.requested_page_count
       or completed_count <> planned_count
     ) then
    raise exception using errcode = '23514', message = 'A successful run requires every persisted bounded page checkpoint.';
  end if;

  -- Successful finishes choose canonical lineages only for an active business.
  -- The business lock above closes the overlapping-run window where two RUNNING
  -- checkpoints could otherwise later become independently current.
  if final_status = 'SUCCEEDED'::public.product_ingestion_status
     and business_archived_at is not null then
    raise exception using errcode = '57014', message = 'Archived business ingestion cannot finish successfully.';
  end if;

  if final_status in ('FAILED'::public.product_ingestion_status, 'CANCELLED'::public.product_ingestion_status) then
    select coalesce(
      run_record.requested_by,
      (
        select membership.user_id
        from public.business_memberships membership
        join public.tenant_memberships tenant_membership
          on tenant_membership.tenant_id = membership.tenant_id
         and tenant_membership.user_id = membership.user_id
        where membership.business_id = run_record.business_id
          and membership.role = 'owner'::public.tenant_role
        order by membership.created_at, membership.user_id
        limit 1
      )
    ) into review_actor;

    update public.ingestion_run_pages
    set state = case
          when final_status = 'CANCELLED'::public.product_ingestion_status then 'CANCELLED'
          else 'FAILED'
        end,
        last_error = nullif(btrim(coalesce(p_error_code, '')), ''),
        updated_at = now()
    where ingestion_run_id = run_record.id
      and state not in ('STAGED', 'UNCHANGED');

    update public.extraction_candidates candidate
    set status = 'REJECTED'::public.extraction_candidate_status,
        stale_at = coalesce(candidate.stale_at, now()),
        reviewed_by = review_actor,
        reviewed_at = coalesce(candidate.reviewed_at, now())
    from public.ingestion_items item
    where item.ingestion_run_id = run_record.id
      and candidate.ingestion_item_id = item.id
      and candidate.status = 'PENDING'::public.extraction_candidate_status
      and review_actor is not null;

    update public.ingestion_items
    set superseded_at = coalesce(superseded_at, now()),
        page_state = case
          when final_status = 'CANCELLED'::public.product_ingestion_status then 'CANCELLED'
          else 'FAILED'
        end,
        last_error = nullif(btrim(coalesce(p_error_code, '')), ''),
        updated_at = now()
    where ingestion_run_id = run_record.id;
  end if;

  update public.ingestion_runs
  set status = final_status,
      completed_at = now(),
      heartbeat_at = now(),
      error_code = nullif(btrim(coalesce(p_error_code, '')), ''),
      last_error = nullif(btrim(coalesce(p_error_code, '')), ''),
      lease_token = null,
      lease_owner = null,
      lease_expires_at = null
  where id = run_record.id;

  if final_status = 'SUCCEEDED'::public.product_ingestion_status then
    -- Fact confirmation locks evidence before its item. Use the same order here
    -- before retiring every older successful same-URL lineage. created_at plus
    -- UUID is a deterministic tiebreaker for overlapping checkpoints.
    perform evidence.id
    from public.business_evidence evidence
    join public.extraction_candidates candidate
      on evidence.target_record_table = 'extraction_candidates'
     and evidence.target_record_id = candidate.id
    join public.ingestion_items older_item
      on older_item.id = candidate.ingestion_item_id
    join public.ingestion_runs older_run
      on older_run.id = older_item.ingestion_run_id
     and older_run.status = 'SUCCEEDED'::public.product_ingestion_status
    where older_item.tenant_id = run_record.tenant_id
      and older_item.business_id = run_record.business_id
      and older_item.superseded_at is null
      and older_item.page_state = 'STAGED'
      and exists (
        select 1
        from public.ingestion_items newer_item
        join public.ingestion_runs newer_run
          on newer_run.id = newer_item.ingestion_run_id
         and newer_run.status = 'SUCCEEDED'::public.product_ingestion_status
        where newer_item.tenant_id = older_item.tenant_id
          and newer_item.business_id = older_item.business_id
          and newer_item.source_url = older_item.source_url
          and newer_item.content_hash <> older_item.content_hash
          and newer_item.superseded_at is null
          and newer_item.page_state = 'STAGED'
          and (newer_item.created_at, newer_item.id) > (older_item.created_at, older_item.id)
      )
    order by evidence.id
    for update of evidence;

    update public.ingestion_items older_item
    set superseded_at = now(),
        updated_at = now()
    from public.ingestion_runs older_run
    where older_item.ingestion_run_id = older_run.id
      and older_run.status = 'SUCCEEDED'::public.product_ingestion_status
      and older_item.tenant_id = run_record.tenant_id
      and older_item.business_id = run_record.business_id
      and older_item.superseded_at is null
      and older_item.page_state = 'STAGED'
      and exists (
        select 1
        from public.ingestion_items newer_item
        join public.ingestion_runs newer_run
          on newer_run.id = newer_item.ingestion_run_id
         and newer_run.status = 'SUCCEEDED'::public.product_ingestion_status
        where newer_item.tenant_id = older_item.tenant_id
          and newer_item.business_id = older_item.business_id
          and newer_item.source_url = older_item.source_url
          and newer_item.content_hash <> older_item.content_hash
          and newer_item.superseded_at is null
          and newer_item.page_state = 'STAGED'
          and (newer_item.created_at, newer_item.id) > (older_item.created_at, older_item.id)
      );
  end if;

  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (
    run_record.tenant_id,
    run_record.requested_by,
    'product_ingestion.finished',
    'ingestion_run',
    run_record.id,
    jsonb_build_object('status', final_status, 'error_code', p_error_code)
  );
  return run_record.id;
end;
$$;

create or replace function public.cancel_product_brain_website_ingestion(
  p_ingestion_run_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  run_record public.ingestion_runs%rowtype;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to cancel website ingestion.';
  end if;
  select run.* into run_record
  from public.ingestion_runs run
  where run.id = p_ingestion_run_id
  for update;
  if not found
     or run_record.source_kind <> 'WEBSITE_USER_ATTESTED'
     or not public.has_business_role(
       run_record.tenant_id,
       run_record.business_id,
       array['owner', 'admin', 'editor']::public.tenant_role[]
     ) then
    raise exception using errcode = '42501', message = 'The website ingestion run is not available to this actor.';
  end if;
  if run_record.status = 'QUEUED'::public.product_ingestion_status then
    update public.ingestion_runs
    set status = 'CANCELLED',
        cancellation_requested_at = now(),
        completed_at = now(),
        error_code = 'CANCELLED_BY_USER',
        lease_token = null,
        lease_owner = null,
        lease_expires_at = null
    where id = run_record.id;
  elsif run_record.status = 'RUNNING'::public.product_ingestion_status then
    update public.ingestion_runs
    set cancellation_requested_at = coalesce(cancellation_requested_at, now()),
        last_error = 'CANCELLATION_REQUESTED'
    where id = run_record.id;
  end if;

  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (
    run_record.tenant_id,
    actor_id,
    'product_ingestion.cancellation_requested',
    'ingestion_run',
    run_record.id,
    jsonb_build_object('business_id', run_record.business_id)
  );
  return run_record.id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Fail-closed fact-promotion freshness and idempotency
-- ---------------------------------------------------------------------------

create or replace function product_brain_private.resolve_current_fact_evidence(
  p_claim_category text,
  p_evidence_id uuid
)
returns table (authority public.product_claim_authority, reason text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  evidence public.business_evidence%rowtype;
  candidate public.extraction_candidates%rowtype;
  item public.ingestion_items%rowtype;
  parent_run public.ingestion_runs%rowtype;
  page public.ingestion_run_pages%rowtype;
  version public.source_versions%rowtype;
  source public.sources%rowtype;
  category text := upper(btrim(coalesce(p_claim_category, '')));
begin
  select row.* into evidence
  from public.business_evidence row
  where row.id = p_evidence_id;
  if not found then
    return query select 'UNTRUSTED'::public.product_claim_authority, 'Evidence is absent.';
    return;
  end if;

  -- Business state is the shared authorization boundary. Membership removal,
  -- owner changes, successful supersession, and fact promotion all serialize
  -- here before reading membership or locking immutable evidence.
  perform business.id
  from public.businesses business
  where business.id = evidence.business_id
    and business.tenant_id = evidence.tenant_id
    and business.archived_at is null
  for share;
  if not found then
    return query select 'UNTRUSTED'::public.product_claim_authority, 'The evidence business is absent or archived.';
    return;
  end if;

  perform row.id
  from public.business_evidence row
  where row.id = evidence.id
  for share;
  if actor_id is null or not public.has_business_role(
    evidence.tenant_id,
    evidence.business_id,
    array['owner', 'admin']::public.tenant_role[]
  ) then
    return query select 'UNTRUSTED'::public.product_claim_authority, 'A current business owner or admin is required.';
    return;
  end if;
  if evidence.expires_at is not null and evidence.expires_at <= now() then
    return query select 'UNTRUSTED'::public.product_claim_authority, 'Evidence is stale.';
    return;
  end if;
  if category <> upper(btrim(evidence.claim_category)) then
    return query select 'UNTRUSTED'::public.product_claim_authority, 'Claim category does not match canonical evidence.';
    return;
  end if;
  if evidence.target_record_table <> 'extraction_candidates'
     or evidence.target_record_id is null then
    return query select 'UNTRUSTED'::public.product_claim_authority, 'Fact promotion requires candidate-bound evidence.';
    return;
  end if;

  select row.* into candidate
  from public.extraction_candidates row
  where row.id = evidence.target_record_id
    and row.tenant_id = evidence.tenant_id
    and row.business_id = evidence.business_id
  for share;
  if not found
     or candidate.status not in (
       'CONFIRMED'::public.extraction_candidate_status,
       'CORRECTED'::public.extraction_candidate_status
     )
     or candidate.stale_at is not null then
    return query select 'UNTRUSTED'::public.product_claim_authority, 'Candidate is absent, stale, archived, rejected, or unconfirmed.';
    return;
  end if;
  if (candidate.status = 'CONFIRMED'::public.extraction_candidate_status
      and candidate.confirmation_evidence_id is distinct from evidence.id)
     or (candidate.status = 'CORRECTED'::public.extraction_candidate_status
      and candidate.correction_evidence_id is distinct from evidence.id) then
    return query select 'UNTRUSTED'::public.product_claim_authority, 'Candidate and evidence links do not match.';
    return;
  end if;

  select row.* into item
  from public.ingestion_items row
  where row.id = candidate.ingestion_item_id
    and row.tenant_id = evidence.tenant_id
    and row.business_id = evidence.business_id
  for share;
  if not found
     or item.superseded_at is not null
     or item.page_state <> 'STAGED' then
    return query select 'UNTRUSTED'::public.product_claim_authority, 'Ingestion item is absent, terminal, or superseded.';
    return;
  end if;
  if evidence.source_version_id is not null
     and evidence.source_version_id is distinct from item.source_version_id then
    return query select 'UNTRUSTED'::public.product_claim_authority, 'Evidence source version does not match the candidate item.';
    return;
  end if;

  select row.* into parent_run
  from public.ingestion_runs row
  where row.id = item.ingestion_run_id
    and row.tenant_id = item.tenant_id
    and row.business_id = item.business_id
  for share;
  if not found or parent_run.status <> 'SUCCEEDED'::public.product_ingestion_status then
    return query select 'UNTRUSTED'::public.product_claim_authority, 'Parent ingestion run is not successful.';
    return;
  end if;

  select row.* into page
  from public.ingestion_run_pages row
  where row.ingestion_run_id = parent_run.id
    and row.ingestion_item_id = item.id
    and row.source_url = item.source_url
    and row.content_hash = item.content_hash
    and row.source_version_id = item.source_version_id
  for share;
  if not found or page.state <> 'STAGED' then
    return query select 'UNTRUSTED'::public.product_claim_authority, 'Canonical page checkpoint is absent or no longer current.';
    return;
  end if;

  select row.* into version
  from public.source_versions row
  where row.id = item.source_version_id
  for share;
  if not found
     or version.archived_at is not null
     or (version.effective_from is not null and version.effective_from > now())
     or (version.effective_until is not null and version.effective_until <= now())
     or version.locator is distinct from item.source_url
     or version.content_hash is distinct from item.content_hash then
    return query select 'UNTRUSTED'::public.product_claim_authority, 'Source version is absent, stale, or mismatched.';
    return;
  end if;

  select row.* into source
  from public.sources row
  where row.id = version.source_id
    and row.tenant_id = evidence.tenant_id
    and row.business_id = evidence.business_id
    and row.scope = 'BUSINESS'::public.knowledge_scope
  for share;
  if not found
     or source.archived_at is not null
     or (source.rights_expires_at is not null and source.rights_expires_at <= now())
     or source.rights_status in ('UNKNOWN'::public.rights_status, 'RESTRICTED'::public.rights_status) then
    return query select 'UNTRUSTED'::public.product_claim_authority, 'Source is absent, archived, or rights-ineligible.';
    return;
  end if;

  if evidence.evidence_kind::text = 'USER_CONFIRMATION'
     and evidence.reviewer_id is not null
     and evidence.reviewed_at is not null then
    return query select 'USER_CONFIRMED'::public.product_claim_authority,
      'Current successful candidate evidence was explicitly confirmed by an authenticated user.';
    return;
  end if;
  if evidence.evidence_kind = 'USER_CORRECTION'::public.product_evidence_kind
     and evidence.reviewer_id is not null
     and evidence.reviewed_at is not null then
    return query select 'USER_CONFIRMED'::public.product_claim_authority,
      'Current successful candidate evidence carries an authenticated user correction.';
    return;
  end if;

  return query select 'UNTRUSTED'::public.product_claim_authority,
    'Evidence kind or review provenance is insufficient for fact promotion.';
end;
$$;

revoke all on function product_brain_private.resolve_current_fact_evidence(text, uuid)
  from public, anon, authenticated, service_role;

create or replace function public.resolve_product_claim_authority(
  p_claim_category text,
  p_evidence_id uuid
)
returns table (authority public.product_claim_authority, reason text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  select resolved.authority, resolved.reason
  from product_brain_private.resolve_current_fact_evidence(p_claim_category, p_evidence_id) resolved;
end;
$$;

revoke all on function public.resolve_product_claim_authority(text, uuid)
  from public, anon, authenticated, service_role;

create unique index if not exists product_brain_fact_confirmation_idempotency_idx
  on public.business_facts (
    business_id,
    primary_evidence_id,
    lower(regexp_replace(btrim(fact_key), '\s+', ' ', 'g'))
  )
  where primary_evidence_id is not null
    and origin = 'PRODUCT_BRAIN_CONFIRMATION'
    and archived_at is null;

create or replace function public.confirm_product_fact_from_evidence(
  p_evidence_id uuid,
  p_fact_key text,
  p_label text,
  p_subject_entity_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  evidence public.business_evidence%rowtype;
  resolved_authority public.product_claim_authority;
  normalized_fact_key text;
  result_id uuid;
  created_now boolean := false;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to confirm a fact.';
  end if;
  normalized_fact_key := lower(regexp_replace(btrim(coalesce(p_fact_key, '')), '\s+', ' ', 'g'));
  if char_length(normalized_fact_key) not between 1 and 160
     or char_length(btrim(coalesce(p_label, ''))) not between 1 and 300 then
    raise exception using errcode = '22023', message = 'A bounded fact key and label are required.';
  end if;

  -- Read immutable evidence only to discover the business serialization key.
  -- Lock the active business before membership and lineage so membership
  -- removal, supersession, and fact insertion share one authorization boundary.
  select row.* into evidence
  from public.business_evidence row
  where row.id = p_evidence_id;
  if not found then
    raise exception using errcode = '42501', message = 'Only a current business owner or admin may confirm a fact.';
  end if;
  perform business.id
  from public.businesses business
  where business.id = evidence.business_id
    and business.tenant_id = evidence.tenant_id
    and business.archived_at is null
  for share;
  if not found then
    raise exception using errcode = '42501', message = 'Only a current business owner or admin may confirm a fact.';
  end if;
  select row.* into evidence
  from public.business_evidence row
  where row.id = p_evidence_id
  for update;
  if not public.has_business_role(
    evidence.tenant_id,
    evidence.business_id,
    array['owner', 'admin']::public.tenant_role[]
  ) then
    raise exception using errcode = '42501', message = 'Only a current business owner or admin may confirm a fact.';
  end if;

  select resolved.authority into resolved_authority
  from product_brain_private.resolve_current_fact_evidence(evidence.claim_category, p_evidence_id) resolved;
  if resolved_authority is null
     or resolved_authority = 'UNTRUSTED'::public.product_claim_authority then
    raise exception using errcode = '42501', message = 'Evidence is not current authoritative fact-promotion evidence.';
  end if;
  if p_subject_entity_id is not null and not exists (
    select 1
    from public.business_entities entity
    where entity.id = p_subject_entity_id
      and entity.tenant_id = evidence.tenant_id
      and entity.business_id = evidence.business_id
      and entity.archived_at is null
  ) then
    raise exception using errcode = '23514', message = 'Fact subject entity does not belong to this business.';
  end if;

  insert into public.business_facts (
    tenant_id, business_id, subject_entity_id, category, fact_key, label,
    statement, value, memory_state, review_status, evidence_quality,
    confidence, confidence_basis, verification_method, primary_evidence_id,
    confirmed_at, confirmed_by, origin, created_by, updated_by
  ) values (
    evidence.tenant_id,
    evidence.business_id,
    p_subject_entity_id,
    evidence.claim_category,
    normalized_fact_key,
    btrim(p_label),
    evidence.asserted_statement,
    evidence.asserted_value,
    'FACT',
    'APPROVED',
    'OBSERVATIONAL',
    case when resolved_authority = 'VERIFIED' then 0.95 else 0.90 end,
    case
      when resolved_authority = 'VERIFIED' then 'Claim-specific verified evidence.'
      else 'Authenticated user-confirmed current evidence.'
    end,
    resolved_authority::text,
    p_evidence_id,
    now(),
    actor_id,
    'PRODUCT_BRAIN_CONFIRMATION',
    actor_id,
    actor_id
  ) on conflict do nothing
  returning id into result_id;

  if result_id is not null then
    created_now := true;
    insert into public.business_fact_evidence (
      business_fact_id, evidence_id, tenant_id, business_id, relationship
    ) values (
      result_id, p_evidence_id, evidence.tenant_id, evidence.business_id, 'SUPPORTS'
    ) on conflict do nothing;
  else
    select fact.id into result_id
    from public.business_facts fact
    where fact.business_id = evidence.business_id
      and fact.primary_evidence_id = p_evidence_id
      and lower(regexp_replace(btrim(fact.fact_key), '\s+', ' ', 'g')) = normalized_fact_key
      and fact.origin = 'PRODUCT_BRAIN_CONFIRMATION'
      and fact.archived_at is null
    order by fact.created_at, fact.id
    limit 1
    for share;
    if result_id is null then
      raise exception using errcode = '40001', message = 'Fact confirmation conflict could not be resolved idempotently.';
    end if;
  end if;

  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (
    evidence.tenant_id,
    actor_id,
    case when created_now then 'product_fact.confirmed' else 'product_fact.confirmation_replayed' end,
    'business_fact',
    result_id,
    jsonb_build_object(
      'business_id', evidence.business_id,
      'evidence_id', p_evidence_id,
      'normalized_fact_key', normalized_fact_key,
      'authority', resolved_authority,
      'created', created_now
    )
  );
  return result_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Ticket-only multi-route retrieval with complete relationship provenance
-- ---------------------------------------------------------------------------

create or replace function public.load_product_brain_context_v2(
  p_business_id uuid,
  p_task text,
  p_query text,
  p_route_plan_id uuid,
  p_record_limit integer default 100
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  route_ticket public.product_brain_route_plan_tickets%rowtype;
  normalized_problem_types text[];
  normalized_route_ids text[];
  problem_type text;
  packet jsonb;
  base_packet jsonb;
  facts jsonb := '[]'::jsonb;
  hypotheses jsonb := '[]'::jsonb;
  directives jsonb := '[]'::jsonb;
  unknowns jsonb := '[]'::jsonb;
  decisions jsonb := '[]'::jsonb;
  business_conflicts jsonb := '[]'::jsonb;
  optional_records jsonb := '[]'::jsonb;
  evidence_items jsonb := '[]'::jsonb;
  related_evidence_items jsonb := '[]'::jsonb;
  professional_records jsonb := '[]'::jsonb;
  professional_rights jsonb := '[]'::jsonb;
  related_rights jsonb := '[]'::jsonb;
  professional_qualifications jsonb := '[]'::jsonb;
  professional_conflicts jsonb := '[]'::jsonb;
  professional_unresolved_relationships jsonb := '[]'::jsonb;
  active_release_id uuid;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to build Product context.';
  end if;
  if char_length(btrim(coalesce(p_task, ''))) not between 1 and 500
     or char_length(btrim(coalesce(p_query, ''))) not between 1 and 4000 then
    raise exception using errcode = '22023', message = 'A bounded task and query are required to build Product context.';
  end if;

  delete from public.product_brain_route_plan_tickets where expires_at <= now();
  select ticket.* into route_ticket
  from public.product_brain_route_plan_tickets ticket
  where ticket.id = p_route_plan_id
    and ticket.actor_user_id = actor_id
    and ticket.business_id = p_business_id
    and ticket.task_hash = encode(extensions.digest(btrim(p_task), 'sha256'), 'hex')
    and ticket.query_hash = encode(extensions.digest(btrim(p_query), 'sha256'), 'hex')
    and ticket.expires_at > now()
    and exists (
      select 1
      from public.business_memberships membership
      join public.tenant_memberships tenant_membership
        on tenant_membership.tenant_id = membership.tenant_id
       and tenant_membership.user_id = membership.user_id
      join public.businesses business
        on business.id = membership.business_id
       and business.tenant_id = membership.tenant_id
      where membership.tenant_id = ticket.tenant_id
        and membership.business_id = ticket.business_id
        and membership.user_id = actor_id
        and business.archived_at is null
    )
  for share;
  if not found then
    raise exception using errcode = '42501', message = 'A valid server-owned route-plan ticket is required.';
  end if;

  normalized_problem_types := route_ticket.problem_types;
  normalized_route_ids := route_ticket.route_ids;
  foreach problem_type in array normalized_problem_types
  loop
    packet := product_brain_private.load_product_brain_context(
      p_business_id,
      p_task,
      p_query,
      problem_type,
      p_record_limit
    );
    base_packet := coalesce(base_packet, packet);
    facts := facts || coalesce(packet -> 'facts', '[]'::jsonb);
    hypotheses := hypotheses || coalesce(packet -> 'hypotheses', '[]'::jsonb);
    directives := directives || coalesce(packet -> 'directives', '[]'::jsonb);
    unknowns := unknowns || coalesce(packet -> 'unknowns', '[]'::jsonb);
    decisions := decisions || coalesce(packet -> 'decisions', '[]'::jsonb);
    business_conflicts := business_conflicts || coalesce(packet -> 'conflicts', '[]'::jsonb);
    optional_records := optional_records || coalesce(packet -> 'optional', '[]'::jsonb);
    evidence_items := evidence_items || coalesce(packet -> 'evidenceItems', '[]'::jsonb);
    professional_records := professional_records || coalesce(packet #> '{professional,records}', '[]'::jsonb);
    professional_rights := professional_rights || coalesce(packet #> '{professional,rights}', '[]'::jsonb);
  end loop;

  facts := public.product_jsonb_dedupe_records(facts);
  hypotheses := public.product_jsonb_dedupe_records(hypotheses);
  directives := public.product_jsonb_dedupe_records(directives);
  unknowns := public.product_jsonb_dedupe_records(unknowns);
  decisions := public.product_jsonb_dedupe_records(decisions);
  business_conflicts := public.product_jsonb_dedupe_records(business_conflicts);
  optional_records := public.product_jsonb_dedupe_records(optional_records);
  evidence_items := public.product_jsonb_dedupe_records(evidence_items);

  select coalesce(jsonb_agg(
    record || jsonb_build_object(
      'problem_types', coalesce(claim.applicability -> 'problem_types', '[]'::jsonb),
      'lane_ids', coalesce(claim.applicability -> 'lane_ids', '[]'::jsonb),
      'route_ids', coalesce(claim.applicability -> 'route_ids', '[]'::jsonb)
    ) order by record ->> 'record_id'
  ), '[]'::jsonb)
  into professional_records
  from jsonb_array_elements(public.product_jsonb_dedupe_records(professional_records)) record
  join public.claims claim on claim.id = (record ->> 'record_id')::uuid
  where jsonb_typeof(claim.applicability -> 'route_ids') = 'array'
    and exists (
      select 1 from jsonb_array_elements_text(claim.applicability -> 'route_ids') route_id
      where route_id = any (normalized_route_ids)
    )
    and jsonb_typeof(claim.applicability -> 'problem_types') = 'array'
    and exists (
      select 1 from jsonb_array_elements_text(claim.applicability -> 'problem_types') applicable_problem
      where upper(btrim(applicable_problem)) = any (normalized_problem_types)
    );

  professional_rights := public.product_jsonb_dedupe_records(professional_rights);
  active_release_id := nullif(base_packet #>> '{professional,release,release_id}', '')::uuid;

  with selected as (
    select (record ->> 'record_id')::uuid as selected_record_id
    from jsonb_array_elements(professional_records) record
  ),
  relationship_candidates as (
    select
      selected.selected_record_id,
      relationship.claim_id as stored_source_record_id,
      relationship.related_claim_id as stored_target_record_id,
      case
        when relationship.claim_id = selected.selected_record_id then relationship.related_claim_id
        else relationship.claim_id
      end as related_record_id,
      case
        when relationship.claim_id = selected.selected_record_id then 'SOURCE'
        else 'TARGET'
      end as selected_endpoint,
      relationship.relationship,
      relationship.id as relationship_id,
      relationship.created_at as relationship_created_at
    from selected
    join public.claim_relationships relationship
      on relationship.claim_id = selected.selected_record_id
      or relationship.related_claim_id = selected.selected_record_id
    where relationship.relationship in (
      'CONTRADICTS'::public.evidence_relationship,
      'QUALIFIES'::public.evidence_relationship,
      'SUPERSEDES'::public.evidence_relationship
    )
  ),
  gated_relationships as (
    select
      relationship.selected_record_id,
      relationship.related_record_id,
      relationship.stored_source_record_id,
      relationship.stored_target_record_id,
      relationship.selected_endpoint,
      relationship.relationship,
      relationship.relationship_id,
      relationship.relationship_created_at,
      related_claim.statement,
      related_claim.memory_state,
      related_claim.applicability,
      related_claim.conditions,
      related_claim.exceptions,
      coalesce(related_claim.applicability -> 'problem_types', '[]'::jsonb) as related_problem_types,
      coalesce(related_claim.applicability -> 'lane_ids', '[]'::jsonb) as related_lane_ids,
      coalesce(related_claim.applicability -> 'route_ids', '[]'::jsonb) as related_route_ids,
      qualified_evidence.evidence_item_ids,
      qualified_evidence.evidence_items,
      related_claim.id is not null
        and related_claim.professional_release_id = active_release_id
        and related_claim.scope = 'GLOBAL'::public.knowledge_scope
        and related_claim.review_status = 'APPROVED'::public.review_status
        and related_claim.evidence_quality <> 'UNVERIFIED'::public.evidence_quality
        and related_claim.memory_state not in ('REJECTED'::public.memory_state, 'STALE'::public.memory_state)
        and related_claim.archived_at is null
        and (related_claim.expires_at is null or related_claim.expires_at > now())
        and (related_claim.valid_until is null or related_claim.valid_until > now())
        and related_memory.review_status = 'APPROVED'::public.review_status
        and related_memory.memory_state not in ('REJECTED'::public.memory_state, 'STALE'::public.memory_state)
        and related_memory.archived_at is null
        and (related_memory.expires_at is null or related_memory.expires_at > now())
        and jsonb_typeof(related_claim.applicability -> 'problem_types') = 'array'
        and exists (
          select 1 from jsonb_array_elements_text(related_claim.applicability -> 'problem_types') applicable_problem
          where upper(btrim(applicable_problem)) = any (normalized_problem_types)
        )
        and jsonb_typeof(related_claim.applicability -> 'route_ids') = 'array'
        and exists (
          select 1 from jsonb_array_elements_text(related_claim.applicability -> 'route_ids') applicable_route
          where applicable_route = any (normalized_route_ids)
        )
        and jsonb_array_length(coalesce(qualified_evidence.evidence_item_ids, '[]'::jsonb)) > 0
        as eligible
    from relationship_candidates relationship
    left join public.claims related_claim on related_claim.id = relationship.related_record_id
    left join public.memory_records related_memory
      on related_memory.entity_table = 'claims'
     and related_memory.entity_id = related_claim.id
    left join lateral (
      select
        jsonb_agg(claim_evidence.id order by claim_evidence.id) as evidence_item_ids,
        jsonb_agg(jsonb_build_object(
          'evidence_item_id', claim_evidence.id,
          'tenant_id', null,
          'business_id', null,
          'scope', 'GLOBAL',
          'evidence_status', 'QUALIFIED',
          'qualified', true,
          'rights_allowed', true,
          'stale', false,
          'source_id', source.id,
          'source_version_id', claim_evidence.source_version_id,
          'rights_status', source.rights_status
        ) order by claim_evidence.id) as evidence_items
      from public.claim_evidence claim_evidence
      left join public.source_versions source_version
        on source_version.id = claim_evidence.source_version_id
      join public.sources source
        on source.id = coalesce(claim_evidence.source_id, source_version.source_id)
      where claim_evidence.claim_id = related_claim.id
        and claim_evidence.relationship = 'SUPPORTS'::public.evidence_relationship
        and claim_evidence.evidence_quality <> 'UNVERIFIED'::public.evidence_quality
        and source.scope = 'GLOBAL'::public.knowledge_scope
        and source.review_status = 'APPROVED'::public.review_status
        and source.archived_at is null
        and source.rights_status not in ('UNKNOWN'::public.rights_status, 'RESTRICTED'::public.rights_status)
        and (source.rights_expires_at is null or source.rights_expires_at > now())
        and (
          source_version.id is null
          or (
            source_version.archived_at is null
            and (source_version.effective_from is null or source_version.effective_from <= now())
            and (source_version.effective_until is null or source_version.effective_until > now())
          )
        )
    ) qualified_evidence on true
  ),
  eligible_relationships as (
    select * from (
      select
        relationship.*,
        row_number() over (
          partition by relationship.selected_record_id
          order by relationship.relationship, relationship.relationship_created_at, relationship.relationship_id
        ) as bounded_rank
      from gated_relationships relationship
      where relationship.eligible
    ) ranked
    where ranked.bounded_rank <= 3
  ),
  unresolved_relationships as (
    select * from (
      select
        relationship.*,
        row_number() over (
          partition by relationship.selected_record_id
          order by relationship.relationship, relationship.relationship_created_at, relationship.relationship_id
        ) as bounded_rank
      from gated_relationships relationship
      where not relationship.eligible
    ) ranked
    where ranked.bounded_rank <= 3
  )
  select
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'relationship_id', relationship.relationship_id,
        'stored_source_record_id', relationship.stored_source_record_id,
        'stored_target_record_id', relationship.stored_target_record_id,
        'selected_record_id', relationship.selected_record_id,
        'related_record_id', relationship.related_record_id,
        'selected_endpoint', relationship.selected_endpoint,
        'relationship', relationship.relationship,
        'related_record_evidence_ids', relationship.evidence_item_ids,
        'related_record', jsonb_build_object(
          'record_id', relationship.related_record_id,
          'scope', 'GLOBAL',
          'state', relationship.memory_state,
          'value', relationship.statement,
          'text', relationship.statement,
          'problem_types', relationship.related_problem_types,
          'lane_ids', relationship.related_lane_ids,
          'route_ids', relationship.related_route_ids,
          'evidence_item_ids', relationship.evidence_item_ids,
          'qualification_status', 'QUALIFIED',
          'rights', jsonb_build_object('runtime_use', true, 'status', 'APPROVED_RUNTIME_USE')
        ),
        'conditions', relationship.conditions,
        'exceptions', relationship.exceptions,
        'population', relationship.applicability -> 'population',
        'time_horizon', relationship.applicability -> 'time_horizon',
        'estimand', relationship.applicability -> 'estimand'
      ) order by relationship.selected_record_id, relationship.relationship, relationship.related_record_id)
      from eligible_relationships relationship
      where relationship.relationship in (
        'QUALIFIES'::public.evidence_relationship,
        'SUPERSEDES'::public.evidence_relationship
      )
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'relationship_id', relationship.relationship_id,
        'stored_source_record_id', relationship.stored_source_record_id,
        'stored_target_record_id', relationship.stored_target_record_id,
        'selected_record_id', relationship.selected_record_id,
        'related_record_id', relationship.related_record_id,
        'selected_endpoint', relationship.selected_endpoint,
        'relationship', relationship.relationship,
        'related_record_evidence_ids', relationship.evidence_item_ids,
        'related_record', jsonb_build_object(
          'record_id', relationship.related_record_id,
          'scope', 'GLOBAL',
          'state', relationship.memory_state,
          'value', relationship.statement,
          'text', relationship.statement,
          'problem_types', relationship.related_problem_types,
          'lane_ids', relationship.related_lane_ids,
          'route_ids', relationship.related_route_ids,
          'evidence_item_ids', relationship.evidence_item_ids,
          'qualification_status', 'QUALIFIED',
          'rights', jsonb_build_object('runtime_use', true, 'status', 'APPROVED_RUNTIME_USE')
        ),
        'conditions', relationship.conditions,
        'exceptions', relationship.exceptions,
        'population', relationship.applicability -> 'population',
        'time_horizon', relationship.applicability -> 'time_horizon',
        'estimand', relationship.applicability -> 'estimand'
      ) order by relationship.selected_record_id, relationship.related_record_id)
      from eligible_relationships relationship
      where relationship.relationship = 'CONTRADICTS'::public.evidence_relationship
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'relationship_id', relationship.relationship_id,
        'stored_source_record_id', relationship.stored_source_record_id,
        'stored_target_record_id', relationship.stored_target_record_id,
        'selected_record_id', relationship.selected_record_id,
        'related_record_id', relationship.related_record_id,
        'selected_endpoint', relationship.selected_endpoint,
        'relationship', relationship.relationship,
        'status', 'UNRESOLVED_RELATED_RECORD',
        'reason', 'RELATED_RECORD_FAILED_RELEASE_RIGHTS_FRESHNESS_EVIDENCE_OR_APPLICABILITY_GATE'
      ) order by relationship.selected_record_id, relationship.relationship, relationship.related_record_id)
      from unresolved_relationships relationship
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(evidence order by evidence ->> 'evidence_item_id')
      from eligible_relationships relationship
      cross join lateral jsonb_array_elements(coalesce(relationship.evidence_items, '[]'::jsonb)) evidence
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(distinct jsonb_build_object(
        'record_id', relationship.related_record_id,
        'runtime_use', true,
        'status', 'APPROVED_RUNTIME_USE'
      ))
      from eligible_relationships relationship
    ), '[]'::jsonb)
  into
    professional_qualifications,
    professional_conflicts,
    professional_unresolved_relationships,
    related_evidence_items,
    related_rights;

  evidence_items := public.product_jsonb_dedupe_records(evidence_items || related_evidence_items);
  professional_rights := public.product_jsonb_dedupe_records(professional_rights || related_rights);

  select coalesce(jsonb_agg(
    record || jsonb_build_object(
      'contradiction_status', case when exists (
        select 1
        from jsonb_array_elements(professional_conflicts) conflict
        where conflict ->> 'selected_record_id' = record ->> 'record_id'
      ) then 'CONTRADICTED' else 'CLEAR' end
    ) order by record ->> 'record_id'
  ), '[]'::jsonb)
  into professional_records
  from jsonb_array_elements(professional_records) record;

  return base_packet || jsonb_build_object(
    'facts', facts,
    'hypotheses', hypotheses,
    'directives', directives,
    'unknowns', unknowns,
    'decisions', decisions,
    'conflicts', business_conflicts,
    'optional', optional_records,
    'evidenceItems', evidence_items,
    'problem_types', to_jsonb(normalized_problem_types),
    'route_ids', to_jsonb(normalized_route_ids),
    'route_plan_hash', route_ticket.route_plan_hash,
    'professional_qualifications', professional_qualifications,
    'professional_conflicts', professional_conflicts,
    'professional_unresolved_relationships', professional_unresolved_relationships,
    'professional', (base_packet -> 'professional') || jsonb_build_object(
      'records', professional_records,
      'rights', professional_rights,
      'route_filter', jsonb_build_object(
        'mode', 'CANONICAL_MULTI_PROBLEM_ROUTE_PLAN',
        'problem_types', to_jsonb(normalized_problem_types),
        'route_ids', to_jsonb(normalized_route_ids),
        'route_plan_hash', route_ticket.route_plan_hash,
        'route_compatible', true,
        'omission_reason', null
      )
    ),
    'retrieval', coalesce(base_packet -> 'retrieval', '{}'::jsonb) || jsonb_build_object(
      'problem_types', to_jsonb(normalized_problem_types),
      'route_ids', to_jsonb(normalized_route_ids),
      'route_plan_hash', route_ticket.route_plan_hash,
      'one_hop_relationship_limit_per_selected_claim', 3,
      'route_ticket_retention', 'HASH_ONLY_MAXIMUM_FIVE_MINUTES_WITH_BOUNDED_CLEANUP'
    )
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Explicit least-privilege surface
-- ---------------------------------------------------------------------------

revoke all on function public.claim_product_brain_website_ingestion_run(uuid),
  public.checkpoint_product_brain_website_page(uuid, text, text, text, timestamptz, jsonb, jsonb),
  public.record_product_brain_website_ingestion_retry(uuid, text),
  public.finish_product_brain_website_ingestion(uuid, public.product_ingestion_status, text)
  from public, anon, authenticated, service_role;

revoke all on function public.claim_product_brain_website_ingestion_run_v2(uuid, text),
  public.plan_product_brain_website_ingestion_pages(uuid, uuid, jsonb),
  public.heartbeat_product_brain_website_ingestion_run(uuid, uuid),
  public.checkpoint_product_brain_website_page_v2(uuid, uuid, text, text, text, text, timestamptz, jsonb, jsonb),
  public.record_product_brain_website_ingestion_retry_v2(uuid, uuid, text),
  public.finish_product_brain_website_ingestion_v2(uuid, uuid, public.product_ingestion_status, text)
  from public, anon, authenticated, service_role;
grant execute on function public.claim_product_brain_website_ingestion_run_v2(uuid, text),
  public.plan_product_brain_website_ingestion_pages(uuid, uuid, jsonb),
  public.heartbeat_product_brain_website_ingestion_run(uuid, uuid),
  public.checkpoint_product_brain_website_page_v2(uuid, uuid, text, text, text, text, timestamptz, jsonb, jsonb),
  public.record_product_brain_website_ingestion_retry_v2(uuid, uuid, text),
  public.finish_product_brain_website_ingestion_v2(uuid, uuid, public.product_ingestion_status, text)
  to service_role;

revoke all on function public.register_product_brain_route_plan(uuid, uuid, text, text, text[], text[], text)
  from public, anon, authenticated, service_role;
grant execute on function public.register_product_brain_route_plan(uuid, uuid, text, text, text[], text[], text)
  to service_role;

revoke all on function public.load_product_brain_context_v2(uuid, text, text, uuid, integer)
  from public, anon, authenticated, service_role;
grant execute on function public.load_product_brain_context_v2(uuid, text, text, uuid, integer)
  to authenticated;

revoke all on function public.confirm_product_fact_from_evidence(uuid, text, text, uuid)
  from public, anon, service_role;
grant execute on function public.confirm_product_fact_from_evidence(uuid, text, text, uuid)
  to authenticated;

revoke all on function public.cancel_product_brain_website_ingestion(uuid)
  from public, anon, service_role;
grant execute on function public.cancel_product_brain_website_ingestion(uuid)
  to authenticated;

comment on table public.product_brain_route_plan_tickets is
  'Ephemeral server-minted capabilities. Stores SHA-256 task/query hashes, never raw task/query text; expires within five minutes and expired rows are deleted on registration/retrieval.';
comment on function public.load_product_brain_context_v2(uuid, text, text, uuid, integer) is
  'The sole supported Product Brain runtime retrieval entry point. Requires an actor/business/task/query-bound server ticket and calls a non-exposed internal legacy helper.';
comment on function public.claim_product_brain_website_ingestion_run_v2(uuid, text) is
  'Atomically acquires a two-minute durable worker lease; active leases block duplicate workers and expired leases are reclaimable.';
comment on function public.plan_product_brain_website_ingestion_pages(uuid, uuid, jsonb) is
  'Persists one immutable bounded run-owned URL plan so retries resume unfinished pages without rediscovery.';
