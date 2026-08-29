-- Private Product Brain v0.1.1 candidate.5 hardening.
-- Candidate.4 migrations remain immutable. This forward migration repairs
-- revocation, routing, relationship retrieval, provenance, durable ingestion,
-- and candidate-to-fact authority without enabling consequential actions.

-- ---------------------------------------------------------------------------
-- Tenant-bound business membership and actor-bound administration
-- ---------------------------------------------------------------------------

insert into public.audit_logs (
  tenant_id, actor_user_id, action, entity_type, entity_id, metadata
)
select
  membership.tenant_id,
  null,
  'business_membership.revoked_by_tenant_integrity',
  'business_membership',
  membership.user_id,
  jsonb_build_object('business_id', membership.business_id, 'reason', 'TENANT_MEMBERSHIP_ABSENT')
from public.business_memberships membership
where not exists (
  select 1
  from public.tenant_memberships tenant_membership
  where tenant_membership.tenant_id = membership.tenant_id
    and tenant_membership.user_id = membership.user_id
);

delete from public.business_memberships membership
where not exists (
  select 1
  from public.tenant_memberships tenant_membership
  where tenant_membership.tenant_id = membership.tenant_id
    and tenant_membership.user_id = membership.user_id
);

alter table public.business_memberships
  add constraint business_memberships_tenant_membership_fkey
  foreign key (tenant_id, user_id)
  references public.tenant_memberships (tenant_id, user_id)
  on delete cascade
  not valid;

alter table public.business_memberships
  validate constraint business_memberships_tenant_membership_fkey;

create or replace function public.is_business_member(
  target_tenant_id uuid,
  target_business_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.business_memberships membership
    join public.tenant_memberships tenant_membership
      on tenant_membership.tenant_id = membership.tenant_id
     and tenant_membership.user_id = membership.user_id
    where membership.tenant_id = target_tenant_id
      and membership.business_id = target_business_id
      and membership.user_id = (select auth.uid())
  );
$$;

create or replace function public.has_business_role(
  target_tenant_id uuid,
  target_business_id uuid,
  allowed_roles public.tenant_role[]
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.business_memberships membership
    join public.tenant_memberships tenant_membership
      on tenant_membership.tenant_id = membership.tenant_id
     and tenant_membership.user_id = membership.user_id
    where membership.tenant_id = target_tenant_id
      and membership.business_id = target_business_id
      and membership.user_id = (select auth.uid())
      and membership.role = any (allowed_roles)
  );
$$;

create function public.get_business_role(p_business_id uuid)
returns public.tenant_role
language sql
stable
security definer
set search_path = ''
as $$
  select membership.role
  from public.business_memberships membership
  join public.tenant_memberships tenant_membership
    on tenant_membership.tenant_id = membership.tenant_id
   and tenant_membership.user_id = membership.user_id
  where membership.business_id = p_business_id
    and membership.user_id = (select auth.uid());
$$;

create function public.load_business_members(p_business_id uuid)
returns table (
  user_id uuid,
  role public.tenant_role,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  target_tenant_id uuid;
begin
  select business.tenant_id
  into target_tenant_id
  from public.businesses business
  where business.id = p_business_id;

  if target_tenant_id is null or not public.has_business_role(
    target_tenant_id,
    p_business_id,
    array['owner', 'admin']::public.tenant_role[]
  ) then
    raise exception using errcode = '42501', message = 'A business owner or admin is required to view business members.';
  end if;

  return query
  select membership.user_id, membership.role, membership.created_at
  from public.business_memberships membership
  join public.tenant_memberships tenant_membership
    on tenant_membership.tenant_id = membership.tenant_id
   and tenant_membership.user_id = membership.user_id
  where membership.tenant_id = target_tenant_id
    and membership.business_id = p_business_id
  order by
    case membership.role
      when 'owner'::public.tenant_role then 1
      when 'admin'::public.tenant_role then 2
      when 'editor'::public.tenant_role then 3
      else 4
    end,
    membership.created_at,
    membership.user_id;
end;
$$;

create function public.add_business_member(
  p_business_id uuid,
  p_user_id uuid,
  p_role public.tenant_role
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  target_tenant_id uuid;
  actor_role public.tenant_role;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to add a business member.';
  end if;

  select business.tenant_id, actor_membership.role
  into target_tenant_id, actor_role
  from public.businesses business
  join public.business_memberships actor_membership
    on actor_membership.tenant_id = business.tenant_id
   and actor_membership.business_id = business.id
   and actor_membership.user_id = actor_id
  join public.tenant_memberships actor_tenant_membership
    on actor_tenant_membership.tenant_id = actor_membership.tenant_id
   and actor_tenant_membership.user_id = actor_membership.user_id
  where business.id = p_business_id;

  if actor_role is null
     or actor_role not in ('owner'::public.tenant_role, 'admin'::public.tenant_role) then
    raise exception using errcode = '42501', message = 'A business owner or admin is required to add a member.';
  end if;
  if p_role = 'owner'::public.tenant_role and actor_role <> 'owner'::public.tenant_role then
    raise exception using errcode = '42501', message = 'Only a business owner may add another owner.';
  end if;
  if not exists (
    select 1 from public.tenant_memberships tenant_membership
    where tenant_membership.tenant_id = target_tenant_id
      and tenant_membership.user_id = p_user_id
  ) then
    raise exception using errcode = '23514', message = 'The target user must already be an active tenant member.';
  end if;

  insert into public.business_memberships (tenant_id, business_id, user_id, role)
  values (target_tenant_id, p_business_id, p_user_id, p_role)
  on conflict (business_id, user_id) do nothing;

  if not found then
    raise exception using errcode = '23505', message = 'The target user is already a business member.';
  end if;

  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (
    target_tenant_id,
    actor_id,
    'business_membership.created',
    'business_membership',
    p_user_id,
    jsonb_build_object('business_id', p_business_id, 'role', p_role)
  );
  return p_user_id;
end;
$$;

create function public.change_business_member_role(
  p_business_id uuid,
  p_user_id uuid,
  p_role public.tenant_role
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  target_tenant_id uuid;
  actor_role public.tenant_role;
  previous_role public.tenant_role;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to change a business role.';
  end if;

  select business.tenant_id, actor_membership.role, target_membership.role
  into target_tenant_id, actor_role, previous_role
  from public.businesses business
  join public.business_memberships actor_membership
    on actor_membership.tenant_id = business.tenant_id
   and actor_membership.business_id = business.id
   and actor_membership.user_id = actor_id
  join public.tenant_memberships actor_tenant_membership
    on actor_tenant_membership.tenant_id = actor_membership.tenant_id
   and actor_tenant_membership.user_id = actor_membership.user_id
  join public.business_memberships target_membership
    on target_membership.tenant_id = business.tenant_id
   and target_membership.business_id = business.id
   and target_membership.user_id = p_user_id
  join public.tenant_memberships target_tenant_membership
    on target_tenant_membership.tenant_id = target_membership.tenant_id
   and target_tenant_membership.user_id = target_membership.user_id
  where business.id = p_business_id
  for update of target_membership;

  if actor_role is null
     or actor_role not in ('owner'::public.tenant_role, 'admin'::public.tenant_role) then
    raise exception using errcode = '42501', message = 'A business owner or admin is required to change a member role.';
  end if;
  if previous_role is null then
    raise exception using errcode = '23514', message = 'The target is not an active business member.';
  end if;
  if (previous_role = 'owner'::public.tenant_role or p_role = 'owner'::public.tenant_role)
     and actor_role <> 'owner'::public.tenant_role then
    raise exception using errcode = '42501', message = 'Only a business owner may manage an owner role.';
  end if;
  if previous_role = 'owner'::public.tenant_role
     and p_role <> 'owner'::public.tenant_role
     and (
       select count(*) from public.business_memberships membership
       join public.tenant_memberships tenant_membership
         on tenant_membership.tenant_id = membership.tenant_id
        and tenant_membership.user_id = membership.user_id
       where membership.business_id = p_business_id
         and membership.role = 'owner'::public.tenant_role
     ) <= 1 then
    raise exception using errcode = '23514', message = 'The last active business owner cannot be demoted.';
  end if;

  update public.business_memberships
  set role = p_role, updated_at = now()
  where tenant_id = target_tenant_id
    and business_id = p_business_id
    and user_id = p_user_id;

  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (
    target_tenant_id,
    actor_id,
    'business_membership.role_changed',
    'business_membership',
    p_user_id,
    jsonb_build_object('business_id', p_business_id, 'from_role', previous_role, 'to_role', p_role)
  );
  return p_user_id;
end;
$$;

create function public.remove_business_member(
  p_business_id uuid,
  p_user_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  target_tenant_id uuid;
  actor_role public.tenant_role;
  target_role public.tenant_role;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to remove a business member.';
  end if;

  select business.tenant_id, actor_membership.role, target_membership.role
  into target_tenant_id, actor_role, target_role
  from public.businesses business
  join public.business_memberships actor_membership
    on actor_membership.tenant_id = business.tenant_id
   and actor_membership.business_id = business.id
   and actor_membership.user_id = actor_id
  join public.tenant_memberships actor_tenant_membership
    on actor_tenant_membership.tenant_id = actor_membership.tenant_id
   and actor_tenant_membership.user_id = actor_membership.user_id
  join public.business_memberships target_membership
    on target_membership.tenant_id = business.tenant_id
   and target_membership.business_id = business.id
   and target_membership.user_id = p_user_id
  join public.tenant_memberships target_tenant_membership
    on target_tenant_membership.tenant_id = target_membership.tenant_id
   and target_tenant_membership.user_id = target_membership.user_id
  where business.id = p_business_id
  for update of target_membership;

  if actor_role is null
     or actor_role not in ('owner'::public.tenant_role, 'admin'::public.tenant_role) then
    raise exception using errcode = '42501', message = 'A business owner or admin is required to remove a member.';
  end if;
  if target_role is null then
    raise exception using errcode = '23514', message = 'The target is not an active business member.';
  end if;
  if target_role = 'owner'::public.tenant_role and actor_role <> 'owner'::public.tenant_role then
    raise exception using errcode = '42501', message = 'Only a business owner may remove another owner.';
  end if;
  if target_role = 'owner'::public.tenant_role and (
    select count(*) from public.business_memberships membership
    join public.tenant_memberships tenant_membership
      on tenant_membership.tenant_id = membership.tenant_id
     and tenant_membership.user_id = membership.user_id
    where membership.business_id = p_business_id
      and membership.role = 'owner'::public.tenant_role
  ) <= 1 then
    raise exception using errcode = '23514', message = 'The last active business owner cannot be removed.';
  end if;

  delete from public.business_memberships
  where tenant_id = target_tenant_id
    and business_id = p_business_id
    and user_id = p_user_id;

  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (
    target_tenant_id,
    actor_id,
    'business_membership.removed',
    'business_membership',
    p_user_id,
    jsonb_build_object('business_id', p_business_id, 'previous_role', target_role)
  );
  return p_user_id;
end;
$$;

comment on table public.business_memberships is
  'Business role is authoritative inside a business only while the user remains an active tenant member. Tenant role does not cap business role; tenant membership gates existence and business membership determines business-specific authority.';

-- ---------------------------------------------------------------------------
-- Durable website-ingestion state and truthful candidate confirmation
-- ---------------------------------------------------------------------------

alter table public.ingestion_runs
  add column idempotency_key text,
  add column requested_page_count integer not null default 1,
  add column processed_page_count integer not null default 0,
  add column staged_candidate_count integer not null default 0,
  add column retry_count integer not null default 0,
  add column last_error text,
  add column timeout_at timestamptz,
  add column claimed_at timestamptz,
  add column heartbeat_at timestamptz,
  add column cancellation_requested_at timestamptz,
  add constraint ingestion_runs_idempotency_key_bounded check (
    idempotency_key is null or char_length(btrim(idempotency_key)) between 16 and 200
  ),
  add constraint ingestion_runs_requested_page_count check (requested_page_count between 1 and 25),
  add constraint ingestion_runs_processed_page_count check (processed_page_count between 0 and requested_page_count),
  add constraint ingestion_runs_staged_candidate_count check (staged_candidate_count >= 0),
  add constraint ingestion_runs_retry_count check (retry_count >= 0);

create unique index ingestion_runs_idempotency_idx
  on public.ingestion_runs (tenant_id, business_id, source_kind, idempotency_key)
  where idempotency_key is not null;

alter table public.ingestion_items
  add column page_state text not null default 'STAGED',
  add column retry_count integer not null default 0,
  add column last_error text,
  add column updated_at timestamptz not null default now(),
  add constraint ingestion_items_page_state_valid check (
    page_state in ('PENDING', 'FETCHED', 'STAGED', 'FAILED', 'CANCELLED')
  ),
  add constraint ingestion_items_retry_count check (retry_count >= 0);

-- Candidate.4 deduplicated active items across the whole business. Durable
-- Candidate.5 runs must instead own their mutable staging rows: one run may
-- fail or cancel without terminalizing another run's successful checkpoint.
drop index public.ingestion_items_active_url_hash_idx;
create unique index ingestion_items_active_url_hash_idx
  on public.ingestion_items (ingestion_run_id, source_url, content_hash)
  where superseded_at is null and source_url is not null and content_hash is not null;

alter type public.product_evidence_kind add value if not exists 'USER_CONFIRMATION';

alter table public.extraction_candidates
  add column confirmation_evidence_id uuid;

-- Candidate.4 confirmations did not create confirmation evidence. Reopen them
-- for explicit review instead of fabricating provenance during the migration.
update public.extraction_candidates
set status = 'PENDING'::public.extraction_candidate_status,
    reviewed_by = null,
    reviewed_at = null
where status = 'CONFIRMED'::public.extraction_candidate_status;

alter table public.extraction_candidates
  add constraint extraction_candidates_confirmation_evidence_fkey
    foreign key (confirmation_evidence_id, tenant_id, business_id)
    references public.business_evidence (id, tenant_id, business_id) on delete restrict,
  add constraint extraction_candidates_confirmation_link check (
    (status = 'CONFIRMED'::public.extraction_candidate_status) = (confirmation_evidence_id is not null)
  );

create unique index extraction_candidates_idempotency_idx
  on public.extraction_candidates (
    ingestion_item_id,
    candidate_type,
    content_hash,
    coalesce(source_locator, '')
  );

create table public.ingestion_run_pages (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  business_id uuid not null,
  ingestion_run_id uuid not null,
  source_url text not null,
  page_kind text,
  state text not null default 'PENDING',
  content_hash text,
  source_version_id uuid references public.source_versions (id) on delete restrict,
  ingestion_item_id uuid,
  retry_count integer not null default 0,
  last_error text,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (ingestion_run_id, source_url),
  foreign key (ingestion_run_id, tenant_id, business_id)
    references public.ingestion_runs (id, tenant_id, business_id) on delete cascade,
  foreign key (ingestion_item_id, tenant_id, business_id)
    references public.ingestion_items (id, tenant_id, business_id) on delete restrict,
  constraint ingestion_run_pages_https check (source_url ~ '^https://'),
  constraint ingestion_run_pages_state check (
    state in ('PENDING', 'FETCHED', 'STAGED', 'FAILED', 'CANCELLED')
  ),
  constraint ingestion_run_pages_hash check (
    content_hash is null or content_hash ~ '^[a-f0-9]{64}$'
  ),
  constraint ingestion_run_pages_retry_count check (retry_count >= 0)
);

create index ingestion_run_pages_progress_idx
  on public.ingestion_run_pages (ingestion_run_id, state, updated_at);

alter table public.ingestion_run_pages enable row level security;

create policy "ingestion_run_pages_select_scoped"
on public.ingestion_run_pages for select to authenticated
using (public.is_business_member(tenant_id, business_id));

revoke all on table public.ingestion_run_pages from public, anon, authenticated;
grant select on table public.ingestion_run_pages to authenticated;

create or replace function public.resolve_product_claim_authority(
  p_claim_category text,
  p_evidence_id uuid
)
returns table (authority public.product_claim_authority, reason text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  evidence public.business_evidence%rowtype;
  category text := upper(btrim(coalesce(p_claim_category, '')));
  canonical_source_kind text;
begin
  select * into evidence
  from public.business_evidence
  where id = p_evidence_id;

  if not found or evidence.expires_at is not null and evidence.expires_at <= now() then
    return query select 'UNTRUSTED'::public.product_claim_authority, 'Evidence is absent or stale.';
    return;
  end if;
  if category <> upper(btrim(evidence.claim_category)) then
    return query select 'UNTRUSTED'::public.product_claim_authority, 'Claim category does not match canonical evidence.';
    return;
  end if;

  canonical_source_kind := upper(btrim(evidence.source_kind));
  if evidence.evidence_kind = 'USER_DIRECTIVE'::public.product_evidence_kind
     or canonical_source_kind = 'USER_DIRECTIVE' then
    return query select 'UNTRUSTED'::public.product_claim_authority,
      'Control-plane directives are never fact-confirmation evidence.';
    return;
  end if;
  if evidence.evidence_kind::text in ('USER_CORRECTION', 'USER_CONFIRMATION')
     and evidence.reviewer_id is not null
     and evidence.reviewed_at is not null then
    return query select 'USER_CONFIRMED'::public.product_claim_authority,
      'Authenticated user review supports a user-confirmed business statement, not independently verified first-party authority.';
    return;
  end if;

  if canonical_source_kind = 'OWN_PRICING_PAGE'
     and category in ('PUBLISHED_LIST_PRICE', 'PRICING_PLAN')
     and evidence.verification_method = 'REVIEWED_FIRST_PARTY_PAGE' then
    return query select 'VERIFIED'::public.product_claim_authority,
      'Reviewed own pricing page supports published list price only.';
    return;
  end if;
  if canonical_source_kind = 'BILLING_SYSTEM'
     and category in ('ACTUAL_PAYMENT', 'REFUND', 'SUBSCRIPTION_STATUS')
     and evidence.verification_method = 'DIRECT_SYSTEM_SYNC' then
    return query select 'VERIFIED'::public.product_claim_authority,
      'Billing evidence supports payment records, not motivation.';
    return;
  end if;
  if canonical_source_kind = 'ANALYTICS'
     and category in ('MEASURED_BEHAVIOR', 'FUNNEL_EVENT', 'CONVERSION_EVENT')
     and evidence.verification_method = 'DIRECT_SYSTEM_SYNC' then
    return query select 'VERIFIED'::public.product_claim_authority,
      'Analytics supports measured behavior, not customer motivation.';
    return;
  end if;

  return query select 'UNTRUSTED'::public.product_claim_authority,
    'Source kind, claim category, verification method, freshness, or ownership is insufficient.';
end;
$$;

create or replace function public.review_product_brain_candidate(
  p_candidate_id uuid,
  p_disposition text,
  p_corrected_value jsonb default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  candidate public.extraction_candidates%rowtype;
  item public.ingestion_items%rowtype;
  normalized_disposition text := upper(btrim(coalesce(p_disposition, '')));
  evidence_id uuid;
  claim_category text;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to review a candidate.';
  end if;

  select * into candidate
  from public.extraction_candidates
  where id = p_candidate_id
  for update;

  if not found or not public.has_business_role(
    candidate.tenant_id,
    candidate.business_id,
    array['owner', 'admin', 'editor']::public.tenant_role[]
  ) then
    raise exception using errcode = '42501', message = 'A business editor, admin, or owner is required to review a candidate.';
  end if;
  if candidate.status <> 'PENDING'::public.extraction_candidate_status then
    raise exception using errcode = '22023', message = 'Only a pending candidate can be reviewed.';
  end if;

  select * into item
  from public.ingestion_items
  where id = candidate.ingestion_item_id;
  claim_category := coalesce(
    nullif(btrim(candidate.payload ->> 'claim_category'), ''),
    candidate.candidate_type
  );

  if normalized_disposition = 'CONFIRM' then
    insert into public.business_evidence (
      tenant_id,
      business_id,
      evidence_kind,
      claim_category,
      source_kind,
      verification_method,
      source_version_id,
      asserted_value,
      asserted_statement,
      target_record_table,
      target_record_id,
      reviewer_id,
      reviewed_at,
      metadata,
      created_by
    ) values (
      candidate.tenant_id,
      candidate.business_id,
      'USER_CONFIRMATION'::text::public.product_evidence_kind,
      claim_category,
      'USER_ATTESTED_WEBSITE',
      'AUTHENTICATED_USER_CONFIRMATION',
      item.source_version_id,
      candidate.payload,
      coalesce(nullif(btrim(candidate.payload ->> 'value'), ''), candidate.payload::text),
      'extraction_candidates',
      candidate.id,
      actor_id,
      now(),
      jsonb_build_object(
        'domain_ownership_status', 'UNVERIFIED',
        'authority_ceiling', 'USER_CONFIRMED',
        'automatic_verified_first_party', false
      ),
      actor_id
    ) returning id into evidence_id;

    update public.extraction_candidates
    set status = 'CONFIRMED',
        reviewed_by = actor_id,
        reviewed_at = now(),
        correction_evidence_id = null,
        confirmation_evidence_id = evidence_id
    where id = candidate.id;
  elsif normalized_disposition = 'CORRECT' then
    if p_corrected_value is null or jsonb_typeof(p_corrected_value) <> 'object' then
      raise exception using errcode = '22023', message = 'Correcting a candidate requires an object-shaped corrected value.';
    end if;
    evidence_id := public.record_user_correction_evidence(
      candidate.business_id,
      'extraction_candidates',
      candidate.id,
      claim_category,
      p_corrected_value
    );
    update public.extraction_candidates
    set status = 'CORRECTED',
        reviewed_by = actor_id,
        reviewed_at = now(),
        correction_evidence_id = evidence_id,
        confirmation_evidence_id = null
    where id = candidate.id;
  elsif normalized_disposition = 'REJECT' then
    update public.extraction_candidates
    set status = 'REJECTED',
        reviewed_by = actor_id,
        reviewed_at = now(),
        correction_evidence_id = null,
        confirmation_evidence_id = null
    where id = candidate.id;
  elsif normalized_disposition = 'LEAVE_UNKNOWN' then
    insert into public.business_unknowns (
      tenant_id,
      business_id,
      category,
      question,
      importance,
      blocks_decisions,
      status,
      created_by,
      updated_by
    ) values (
      candidate.tenant_id,
      candidate.business_id,
      candidate.candidate_type,
      coalesce(
        nullif(btrim(candidate.payload ->> 'unknown_question'), ''),
        'Verify or research candidate: ' || candidate.candidate_type
      ),
      2,
      false,
      'OPEN',
      actor_id,
      actor_id
    );
    update public.extraction_candidates
    set status = 'DEFERRED',
        reviewed_by = actor_id,
        reviewed_at = now(),
        correction_evidence_id = null,
        confirmation_evidence_id = null
    where id = candidate.id;
  else
    raise exception using errcode = '22023', message = 'Candidate disposition must be CONFIRM, CORRECT, REJECT, or LEAVE_UNKNOWN.';
  end if;

  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (
    candidate.tenant_id,
    actor_id,
    'product_candidate.reviewed',
    'extraction_candidate',
    candidate.id,
    jsonb_build_object('disposition', normalized_disposition, 'evidence_id', evidence_id)
  );
  return candidate.id;
end;
$$;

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
  result_id uuid;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to confirm a fact.';
  end if;

  select * into evidence
  from public.business_evidence
  where id = p_evidence_id
  for update;

  if not found or not public.can_manage_business_context(evidence.tenant_id, evidence.business_id) then
    raise exception using errcode = '42501', message = 'Only a business owner or admin may confirm a fact.';
  end if;

  select authority into resolved_authority
  from public.resolve_product_claim_authority(evidence.claim_category, p_evidence_id);

  if resolved_authority = 'UNTRUSTED'::public.product_claim_authority
     or evidence.evidence_kind = 'USER_DIRECTIVE'::public.product_evidence_kind then
    raise exception using errcode = '42501', message = 'Evidence cannot confirm this claim category.';
  end if;
  if p_subject_entity_id is not null and not exists (
    select 1
    from public.business_entities
    where id = p_subject_entity_id
      and tenant_id = evidence.tenant_id
      and business_id = evidence.business_id
  ) then
    raise exception using errcode = '23514', message = 'Fact subject entity does not belong to this business.';
  end if;

  insert into public.business_facts (
    tenant_id,
    business_id,
    subject_entity_id,
    category,
    fact_key,
    label,
    statement,
    value,
    memory_state,
    review_status,
    evidence_quality,
    confidence,
    confidence_basis,
    verification_method,
    primary_evidence_id,
    confirmed_at,
    confirmed_by,
    origin,
    created_by,
    updated_by
  ) values (
    evidence.tenant_id,
    evidence.business_id,
    p_subject_entity_id,
    evidence.claim_category,
    lower(btrim(p_fact_key)),
    btrim(p_label),
    evidence.asserted_statement,
    evidence.asserted_value,
    'FACT',
    'APPROVED',
    'OBSERVATIONAL',
    case when resolved_authority = 'VERIFIED' then 0.95 else 0.90 end,
    case
      when resolved_authority = 'VERIFIED' then 'Claim-specific verified evidence.'
      else 'Authenticated user-confirmed evidence.'
    end,
    resolved_authority::text,
    p_evidence_id,
    now(),
    actor_id,
    'PRODUCT_BRAIN_CONFIRMATION',
    actor_id,
    actor_id
  ) returning id into result_id;

  insert into public.business_fact_evidence (
    business_fact_id, evidence_id, tenant_id, business_id, relationship
  ) values (
    result_id,
    p_evidence_id,
    evidence.tenant_id,
    evidence.business_id,
    'SUPPORTS'
  );

  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (
    evidence.tenant_id,
    actor_id,
    'product_fact.confirmed',
    'business_fact',
    result_id,
    jsonb_build_object(
      'business_id', evidence.business_id,
      'evidence_id', p_evidence_id,
      'authority', resolved_authority
    )
  );
  return result_id;
end;
$$;

create function public.create_product_brain_website_ingestion_run(
  p_business_id uuid,
  p_canonical_url text,
  p_max_pages integer,
  p_idempotency_key text,
  p_processing_authorization jsonb,
  p_domain_ownership jsonb,
  p_robots jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  target_tenant_id uuid;
  result_id uuid;
  canonical_origin text;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to start website ingestion.';
  end if;
  select business.tenant_id
  into target_tenant_id
  from public.businesses business
  where business.id = p_business_id;

  if target_tenant_id is null or not public.has_business_role(
    target_tenant_id,
    p_business_id,
    array['owner', 'admin', 'editor']::public.tenant_role[]
  ) then
    raise exception using errcode = '42501', message = 'A business editor, admin, or owner is required to start ingestion.';
  end if;
  if p_canonical_url is null
     or char_length(p_canonical_url) > 2048
     or p_canonical_url !~ '^https://[^/]+(?:/|$)' then
    raise exception using errcode = '22023', message = 'A bounded HTTPS canonical URL is required.';
  end if;
  if p_max_pages not between 1 and 25 then
    raise exception using errcode = '22023', message = 'Website ingestion accepts between 1 and 25 pages.';
  end if;
  if char_length(btrim(coalesce(p_idempotency_key, ''))) not between 16 and 200 then
    raise exception using errcode = '22023', message = 'A bounded idempotency key is required.';
  end if;
  if jsonb_typeof(p_processing_authorization) <> 'object'
     or p_processing_authorization ->> 'method' <> 'USER_ATTESTED'
     or p_processing_authorization ->> 'actor_id' <> actor_id::text
     or coalesce((p_processing_authorization ->> 'terms_acknowledged')::boolean, false) is not true
     or nullif(p_processing_authorization ->> 'attested_at', '') is null then
    raise exception using errcode = '22023', message = 'Processing authorization must be a user attestation.';
  end if;
  if jsonb_typeof(p_domain_ownership) <> 'object'
     or p_domain_ownership ->> 'status' <> 'UNVERIFIED'
     or p_domain_ownership ->> 'method' <> 'NONE' then
    raise exception using errcode = '22023', message = 'Website ingestion cannot assert unverified domain ownership.';
  end if;
  if jsonb_typeof(p_robots) <> 'object'
     or p_robots ->> 'method' <> 'USER_ATTESTED'
     or coalesce((p_robots ->> 'allowed')::boolean, false) is not true
     or nullif(p_robots ->> 'attested_at', '') is null then
    raise exception using errcode = '22023', message = 'Robots permission must be truthfully recorded as user-attested.';
  end if;
  if public.product_json_has_forbidden_keys(
    jsonb_build_array(p_processing_authorization, p_domain_ownership, p_robots),
    array['raw_html', 'raw_body']
  ) then
    raise exception using errcode = '22023', message = 'Ingestion provenance cannot retain raw website content.';
  end if;

  canonical_origin := substring(p_canonical_url from '^(https://[^/]+)');

  insert into public.ingestion_runs (
    tenant_id,
    business_id,
    source_kind,
    status,
    requested_by,
    requested_at,
    metadata,
    idempotency_key,
    requested_page_count,
    timeout_at
  ) values (
    target_tenant_id,
    p_business_id,
    'WEBSITE_USER_ATTESTED',
    'QUEUED',
    actor_id,
    now(),
    jsonb_build_object(
      'canonical_url', p_canonical_url,
      'canonical_origin', canonical_origin,
      'batch_max_pages', p_max_pages,
      'transport_max_pages', 1,
      'processing_authorization', jsonb_build_object(
        'method', 'USER_ATTESTED',
        'actor_id', actor_id,
        'attested_at', (p_processing_authorization ->> 'attested_at')::timestamptz,
        'terms_acknowledged', true
      ),
      'domain_ownership', jsonb_build_object('status', 'UNVERIFIED', 'method', 'NONE'),
      'robots', jsonb_build_object(
        'method', 'USER_ATTESTED',
        'allowed', true,
        'attested_at', (p_robots ->> 'attested_at')::timestamptz
      ),
      'raw_html_retained', false,
      'first_party_authority', false
    ),
    btrim(p_idempotency_key),
    p_max_pages,
    now() + interval '15 minutes'
  )
  on conflict (tenant_id, business_id, source_kind, idempotency_key)
    where idempotency_key is not null
  do nothing
  returning id into result_id;

  if result_id is null then
    select run.id into result_id
    from public.ingestion_runs run
    where run.tenant_id = target_tenant_id
      and run.business_id = p_business_id
      and run.source_kind = 'WEBSITE_USER_ATTESTED'
      and run.idempotency_key = btrim(p_idempotency_key)
      and run.requested_by = actor_id
      and run.requested_page_count = p_max_pages
      and run.metadata ->> 'canonical_url' = p_canonical_url;

    if result_id is null then
      raise exception using
        errcode = '22023',
        message = 'Idempotency key belongs to a different website ingestion request.';
    end if;
  else
    insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
    values (
      target_tenant_id,
      actor_id,
      'product_ingestion.queued',
      'ingestion_run',
      result_id,
      jsonb_build_object('business_id', p_business_id, 'max_pages', p_max_pages)
    );
  end if;
  return result_id;
end;
$$;

create function public.claim_product_brain_website_ingestion_run(
  p_ingestion_run_id uuid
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
begin
  if request_role <> 'service_role' then
    raise exception using errcode = '42501', message = 'Only the narrow website worker may claim an ingestion run.';
  end if;

  select run.*
  into run_record
  from public.ingestion_runs run
  where run.id = p_ingestion_run_id
  for update;

  if not found or run_record.source_kind <> 'WEBSITE_USER_ATTESTED' then
    raise exception using errcode = '23514', message = 'The canonical website ingestion run does not exist.';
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
        error_code = 'REQUESTER_ACCESS_REVOKED'
    where id = run_record.id;
    return jsonb_build_object('run_id', run_record.id, 'status', 'CANCELLED');
  end if;
  if run_record.cancellation_requested_at is not null then
    update public.ingestion_runs
    set status = 'CANCELLED', completed_at = now(), error_code = 'CANCELLED_BY_USER'
    where id = run_record.id;
    return jsonb_build_object('run_id', run_record.id, 'status', 'CANCELLED');
  end if;
  if run_record.timeout_at is not null and run_record.timeout_at <= now() then
    update public.ingestion_runs
    set status = 'FAILED', completed_at = now(), error_code = 'INGESTION_TIMEOUT'
    where id = run_record.id;
    return jsonb_build_object('run_id', run_record.id, 'status', 'FAILED');
  end if;
  if run_record.status not in ('QUEUED'::public.product_ingestion_status, 'RUNNING'::public.product_ingestion_status) then
    return jsonb_build_object('run_id', run_record.id, 'status', run_record.status);
  end if;

  update public.ingestion_runs
  set status = 'RUNNING',
      started_at = coalesce(started_at, now()),
      claimed_at = coalesce(claimed_at, now()),
      heartbeat_at = now()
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
    'previous_source_versions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'source_version_id', run_page.source_version_id,
        'canonical_locator', run_page.source_url,
        'content_hash', run_page.content_hash,
        'created_at', run_page.processed_at,
        'superseded_at', item.superseded_at,
        'body_stored', false,
        'raw_html_retained', false
      ) order by run_page.processed_at, run_page.id)
      from public.ingestion_run_pages run_page
      join public.ingestion_runs successful_run
        on successful_run.id = run_page.ingestion_run_id
       and successful_run.status = 'SUCCEEDED'::public.product_ingestion_status
      left join public.ingestion_items item on item.id = run_page.ingestion_item_id
      where run_page.tenant_id = run_record.tenant_id
        and run_page.business_id = run_record.business_id
        and run_page.state = 'STAGED'
        and run_page.content_hash is not null
    ), '[]'::jsonb)
  );
end;
$$;

create function public.checkpoint_product_brain_website_page(
  p_ingestion_run_id uuid,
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
  request_role text := current_setting('request.jwt.claim.role', true);
  run_record public.ingestion_runs%rowtype;
  source_record public.sources%rowtype;
  source_version_record public.source_versions%rowtype;
  item_record public.ingestion_items%rowtype;
  page_record public.ingestion_run_pages%rowtype;
  candidate jsonb;
  inserted_candidates integer := 0;
  inserted_now integer;
  canonical_origin text;
begin
  if request_role <> 'service_role' then
    raise exception using errcode = '42501', message = 'Only the narrow website worker may checkpoint a page.';
  end if;

  select run.* into run_record
  from public.ingestion_runs run
  where run.id = p_ingestion_run_id
  for update;

  if not found
     or run_record.status <> 'RUNNING'::public.product_ingestion_status
     or run_record.cancellation_requested_at is not null
     or (run_record.timeout_at is not null and run_record.timeout_at <= now()) then
    raise exception using errcode = '22023', message = 'Only an active, non-cancelled website run may checkpoint pages.';
  end if;

  canonical_origin := run_record.metadata ->> 'canonical_origin';
  if p_source_url is null
     or char_length(p_source_url) > 2048
     or not (p_source_url = canonical_origin or p_source_url like canonical_origin || '/%') then
    raise exception using errcode = '22023', message = 'Page URL escaped the canonical authorized origin.';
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

  select source.* into source_record
  from public.sources source
  where source.scope = 'BUSINESS'::public.knowledge_scope
    and source.tenant_id = run_record.tenant_id
    and source.business_id = run_record.business_id
    and source.canonical_url = run_record.metadata ->> 'canonical_url'
    and source.metadata ->> 'product_brain_ingestion' = 'true'
    and coalesce(source.metadata ->> 'domain_ownership_status', 'UNVERIFIED') = 'UNVERIFIED'
  order by source.created_at
  limit 1
  for update;

  if not found then
    insert into public.sources (
      tenant_id,
      business_id,
      scope,
      source_type,
      rights_status,
      title,
      canonical_url,
      attribution,
      permitted_use,
      rights_notes,
      accessed_at,
      store_metadata,
      store_original_summary,
      store_short_excerpt,
      store_full_text,
      create_embeddings,
      fine_tune,
      redistribute,
      commercial_internal_use,
      metadata,
      review_status,
      created_by,
      updated_by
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
      now(),
      true,
      true,
      false,
      false,
      false,
      false,
      false,
      false,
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
  elsif source_record.metadata ->> 'product_brain_ingestion' = 'true'
        and coalesce(source_record.metadata ->> 'domain_ownership_status', 'UNVERIFIED') = 'UNVERIFIED' then
    update public.sources
    set source_type = 'OTHER',
        rights_status = 'REFERENCE_ONLY',
        permitted_use = 'Metadata analysis and review-gated candidate extraction only.',
        rights_notes = 'Processing was user-attested. Domain ownership remains unverified.',
        store_short_excerpt = false,
        store_full_text = false,
        create_embeddings = false,
        fine_tune = false,
        redistribute = false,
        commercial_internal_use = false,
        metadata = source_record.metadata || jsonb_build_object(
          'processing_authorization_method', 'USER_ATTESTED',
          'processing_authorization_actor_id', run_record.requested_by,
          'domain_ownership_status', 'UNVERIFIED',
          'domain_ownership_method', 'NONE',
          'robots_method', 'USER_ATTESTED',
          'first_party_authority', false
        ),
        updated_by = run_record.requested_by,
        updated_at = now()
    where id = source_record.id
    returning * into source_record;
  end if;

  select version.* into source_version_record
  from public.source_versions version
  where version.source_id = source_record.id
    and version.version_label = 'pb-c5-' || left(p_content_hash, 32)
  limit 1;

  if not found then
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
      'pb-c5-' || left(p_content_hash, 32),
      p_content_hash,
      coalesce(p_fetched_at, now()),
      p_source_url,
      'Candidate.5 parser; raw website body not retained.',
      jsonb_build_object(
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
    tenant_id,
    business_id,
    ingestion_run_id,
    source_url,
    source_version_id,
    content_hash,
    page_kind,
    fetched_at,
    metadata,
    page_state,
    updated_at
  ) values (
    run_record.tenant_id,
    run_record.business_id,
    run_record.id,
    p_source_url,
    source_version_record.id,
    p_content_hash,
    nullif(upper(btrim(coalesce(p_page_kind, ''))), ''),
    coalesce(p_fetched_at, now()),
    p_metadata || jsonb_build_object('raw_html_retained', false),
    'STAGED',
    now()
  )
  on conflict do nothing
  returning * into item_record;

  if item_record.id is null then
    select item.* into item_record
    from public.ingestion_items item
    where item.tenant_id = run_record.tenant_id
      and item.business_id = run_record.business_id
      and item.ingestion_run_id = run_record.id
      and item.source_url = p_source_url
      and item.content_hash = p_content_hash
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
      tenant_id,
      business_id,
      ingestion_item_id,
      candidate_type,
      payload,
      confidence,
      prompt_injection_flags,
      source_locator,
      content_hash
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
    )
    on conflict do nothing;
    get diagnostics inserted_now = row_count;
    inserted_candidates := inserted_candidates + inserted_now;
  end loop;

  insert into public.ingestion_run_pages (
    tenant_id,
    business_id,
    ingestion_run_id,
    source_url,
    page_kind,
    state,
    content_hash,
    source_version_id,
    ingestion_item_id,
    processed_at,
    updated_at
  ) values (
    run_record.tenant_id,
    run_record.business_id,
    run_record.id,
    p_source_url,
    nullif(upper(btrim(coalesce(p_page_kind, ''))), ''),
    'STAGED',
    p_content_hash,
    source_version_record.id,
    item_record.id,
    now(),
    now()
  )
  on conflict (ingestion_run_id, source_url) do update
  set state = 'STAGED',
      page_kind = excluded.page_kind,
      content_hash = excluded.content_hash,
      source_version_id = excluded.source_version_id,
      ingestion_item_id = excluded.ingestion_item_id,
      last_error = null,
      processed_at = coalesce(public.ingestion_run_pages.processed_at, excluded.processed_at),
      updated_at = now()
  returning * into page_record;

  update public.ingestion_runs run
  set processed_page_count = (
        select count(*) from public.ingestion_run_pages page
        where page.ingestion_run_id = run.id and page.state = 'STAGED'
      ),
      staged_candidate_count = (
        select count(distinct candidate.id)
        from public.ingestion_run_pages page
        join public.extraction_candidates candidate
          on candidate.ingestion_item_id = page.ingestion_item_id
        where page.ingestion_run_id = run.id
      ),
      heartbeat_at = now(),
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
    'raw_html_retained', false
  );
end;
$$;

create function public.record_product_brain_website_ingestion_retry(
  p_ingestion_run_id uuid,
  p_error text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_role text := current_setting('request.jwt.claim.role', true);
begin
  if request_role <> 'service_role' then
    raise exception using errcode = '42501', message = 'Only the narrow website worker may record a retry.';
  end if;
  update public.ingestion_runs
  set retry_count = retry_count + 1,
      last_error = left(nullif(btrim(coalesce(p_error, '')), ''), 1000),
      heartbeat_at = now()
  where id = p_ingestion_run_id
    and status = 'RUNNING'::public.product_ingestion_status;
  if not found then
    raise exception using errcode = '22023', message = 'Only a running website ingestion may record a retry.';
  end if;
  return p_ingestion_run_id;
end;
$$;

create function public.finish_product_brain_website_ingestion(
  p_ingestion_run_id uuid,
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
  review_actor uuid;
begin
  if request_role <> 'service_role' then
    raise exception using errcode = '42501', message = 'Only the narrow website worker may finish an ingestion run.';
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
  if final_status not in (
    'SUCCEEDED'::public.product_ingestion_status,
    'FAILED'::public.product_ingestion_status,
    'CANCELLED'::public.product_ingestion_status
  ) then
    raise exception using errcode = '22023', message = 'Website ingestion may finish only as SUCCEEDED, FAILED, or CANCELLED.';
  end if;
  if run_record.cancellation_requested_at is not null then
    final_status := 'CANCELLED'::public.product_ingestion_status;
  end if;
  if final_status = 'SUCCEEDED'::public.product_ingestion_status
     and (run_record.processed_page_count < 1
       or run_record.processed_page_count > run_record.requested_page_count) then
    raise exception using errcode = '23514', message = 'A successful run requires bounded completed page checkpoints.';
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
      and state <> 'STAGED';

    update public.extraction_candidates candidate
    set status = 'REJECTED'::public.extraction_candidate_status,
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
      last_error = nullif(btrim(coalesce(p_error_code, '')), '')
  where id = run_record.id;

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

create function public.cancel_product_brain_website_ingestion(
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

  if not found or not public.has_business_role(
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
        error_code = 'CANCELLED_BY_USER'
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

create or replace function public.load_product_confirmation_records(p_business_id uuid)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  target_tenant_id uuid;
  actor_can_promote boolean;
  result jsonb;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to load Product review.';
  end if;
  select business.tenant_id into target_tenant_id
  from public.businesses business
  where business.id = p_business_id;
  if target_tenant_id is null
     or not public.is_business_member(target_tenant_id, p_business_id) then
    raise exception using errcode = '42501', message = 'The selected business is not available to this actor.';
  end if;
  actor_can_promote := public.has_business_role(
    target_tenant_id,
    p_business_id,
    array['owner', 'admin']::public.tenant_role[]
  );

  select coalesce(jsonb_agg(rows.record order by rows.bucket, rows.record_id), '[]'::jsonb)
  into result
  from (
    select
      1 as bucket,
      fact.id as record_id,
      jsonb_build_object(
        'id', fact.id,
        'kind', 'FACT',
        'title', fact.label,
        'value', fact.value,
        'reviewStatus', 'APPROVED',
        'consequence', case fact.importance when 'CRITICAL' then 1.0 when 'HIGH' then 0.8 else 0.4 end,
        'sourceWeakness', case when fact.primary_evidence_id is null then 1.0 else 0.1 end,
        'uncertainty', 1 - fact.confidence,
        'decisionRelevance', case fact.importance when 'CRITICAL' then 1.0 when 'HIGH' then 0.8 else 0.4 end,
        'blocking', fact.importance = 'CRITICAL',
        'archivedAt', fact.archived_at
      ) as record
    from public.business_facts fact
    where fact.tenant_id = target_tenant_id
      and fact.business_id = p_business_id
      and fact.review_status = 'APPROVED'::public.review_status
      and fact.archived_at is null

    union all

    select
      2,
      hypothesis.id,
      jsonb_build_object(
        'id', hypothesis.id,
        'kind', 'HYPOTHESIS',
        'title', hypothesis.label,
        'value', jsonb_build_object(
          'statement', hypothesis.statement,
          'rationale', hypothesis.rationale
        ),
        'reviewStatus', case hypothesis.review_status
          when 'APPROVED'::public.review_status then 'APPROVED'
          when 'REJECTED'::public.review_status then 'REJECTED'
          when 'ARCHIVED'::public.review_status then 'ARCHIVED'
          else 'PENDING_REVIEW'
        end,
        'consequence', case hypothesis.importance when 'CRITICAL' then 1.0 when 'HIGH' then 0.8 else 0.4 end,
        'sourceWeakness', 0.7,
        'uncertainty', 1 - hypothesis.confidence,
        'decisionRelevance', case hypothesis.importance when 'CRITICAL' then 1.0 when 'HIGH' then 0.8 else 0.4 end,
        'blocking', false,
        'archivedAt', hypothesis.archived_at
      )
    from public.business_hypotheses hypothesis
    where hypothesis.tenant_id = target_tenant_id
      and hypothesis.business_id = p_business_id
      and hypothesis.archived_at is null

    union all

    select
      3,
      unknown_record.id,
      jsonb_build_object(
        'id', unknown_record.id,
        'kind', 'UNKNOWN',
        'title', unknown_record.question,
        'value', null,
        'reviewStatus', case unknown_record.status
          when 'REJECTED'::public.product_unknown_status then 'REJECTED'
          when 'RESOLVED'::public.product_unknown_status then 'APPROVED'
          else 'PENDING_REVIEW'
        end,
        'consequence', unknown_record.importance::numeric / 4,
        'sourceWeakness', 1.0,
        'uncertainty', 1.0,
        'decisionRelevance', unknown_record.importance::numeric / 4,
        'blocking', unknown_record.blocks_decisions,
        'archivedAt', unknown_record.archived_at
      )
    from public.business_unknowns unknown_record
    where unknown_record.tenant_id = target_tenant_id
      and unknown_record.business_id = p_business_id
      and unknown_record.status in (
        'OPEN'::public.product_unknown_status,
        'IN_RESEARCH'::public.product_unknown_status,
        'DEFERRED'::public.product_unknown_status
      )
      and unknown_record.archived_at is null

    union all

    select
      4,
      candidate.id,
      jsonb_build_object(
        'id', candidate.id,
        'kind', 'EXTRACTION_CANDIDATE',
        'title', candidate.candidate_type || ': ' || left(
          coalesce(candidate.payload ->> 'value', candidate.payload::text),
          180
        ),
        'value', candidate.payload,
        'reviewStatus', case candidate.status
          when 'CONFIRMED'::public.extraction_candidate_status then 'APPROVED'
          when 'CORRECTED'::public.extraction_candidate_status then 'APPROVED'
          when 'REJECTED'::public.extraction_candidate_status then 'REJECTED'
          when 'ARCHIVED'::public.extraction_candidate_status then 'ARCHIVED'
          else 'PENDING_REVIEW'
        end,
        'candidateStatus', candidate.status,
        'consequence', case when candidate.candidate_type in ('PRICING', 'OFFER', 'FUNNEL_CLAIM') then 0.9 else 0.5 end,
        'sourceWeakness', 1.0,
        'uncertainty', 1 - candidate.confidence,
        'conflict', false,
        'decisionRelevance', case when candidate.candidate_type in ('PRICING', 'OFFER', 'FUNNEL_CLAIM') then 0.8 else 0.5 end,
        'blocking', false,
        'archivedAt', null,
        'confirmationEvidenceId', candidate.confirmation_evidence_id,
        'correctionEvidenceId', candidate.correction_evidence_id,
        'promotionEvidenceId', coalesce(
          candidate.confirmation_evidence_id,
          candidate.correction_evidence_id
        ),
        'reviewerId', candidate.reviewed_by,
        'reviewedAt', candidate.reviewed_at,
        'authorityCeiling', case
          when candidate.status in (
            'CONFIRMED'::public.extraction_candidate_status,
            'CORRECTED'::public.extraction_candidate_status
          ) then 'USER_CONFIRMED'
          else 'UNTRUSTED'
        end,
        'promotionAllowed', actor_can_promote
          and candidate.status in (
            'CONFIRMED'::public.extraction_candidate_status,
            'CORRECTED'::public.extraction_candidate_status
          )
          and coalesce(candidate.confirmation_evidence_id, candidate.correction_evidence_id) is not null
          and item.superseded_at is null,
        'promotionReason', case
          when candidate.status not in (
            'CONFIRMED'::public.extraction_candidate_status,
            'CORRECTED'::public.extraction_candidate_status
          ) then 'CANDIDATE_REVIEW_REQUIRED'
          when coalesce(candidate.confirmation_evidence_id, candidate.correction_evidence_id) is null
            then 'CANONICAL_EVIDENCE_REQUIRED'
          when item.superseded_at is not null then 'SOURCE_VERSION_SUPERSEDED'
          when not actor_can_promote then 'OWNER_OR_ADMIN_REQUIRED'
          else 'SEPARATE_FACT_CONFIRMATION_REQUIRED'
        end,
        'freshness', case when item.superseded_at is null then 'CURRENT' else 'STALE' end,
        'source', jsonb_build_object(
          'sourceUrl', item.source_url,
          'sourceVersionId', item.source_version_id,
          'sourceType', source.source_type,
          'rightsStatus', source.rights_status,
          'domainOwnershipStatus', coalesce(
            source.metadata ->> 'domain_ownership_status',
            'UNVERIFIED'
          ),
          'processingAuthorizationMethod', source.metadata ->> 'processing_authorization_method',
          'robotsMethod', source.metadata ->> 'robots_method'
        )
      )
    from public.extraction_candidates candidate
    join public.ingestion_items item on item.id = candidate.ingestion_item_id
    left join public.source_versions source_version on source_version.id = item.source_version_id
    left join public.sources source on source.id = source_version.source_id
    where candidate.tenant_id = target_tenant_id
      and candidate.business_id = p_business_id
      and candidate.status <> 'ARCHIVED'::public.extraction_candidate_status
  ) rows;

  return result;
end;
$$;

-- ---------------------------------------------------------------------------
-- One canonical multi-problem route plan and bounded Professional relations
-- ---------------------------------------------------------------------------

create function public.product_jsonb_dedupe_records(p_records jsonb)
returns jsonb
language sql
immutable
security invoker
set search_path = ''
as $$
  select coalesce(jsonb_agg(deduped.record order by deduped.record_key), '[]'::jsonb)
  from (
    select distinct on (record_key) record_key, record
    from (
      select
        coalesce(
          record ->> 'record_id',
          record ->> 'evidence_item_id',
          record ->> 'source_version_id',
          record ->> 'id',
          record::text
        ) as record_key,
        record
      from jsonb_array_elements(coalesce(p_records, '[]'::jsonb)) record
    ) keyed
    order by record_key, record::text
  ) deduped;
$$;

create table public.product_brain_route_plan_tickets (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  business_id uuid not null,
  actor_user_id uuid not null references auth.users (id) on delete cascade,
  task text not null,
  query text not null,
  problem_types text[] not null,
  route_ids text[] not null,
  route_plan_hash text not null,
  expires_at timestamptz not null default (now() + interval '5 minutes'),
  created_at timestamptz not null default now(),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete cascade,
  constraint product_brain_route_plan_tickets_task_bound
    check (char_length(btrim(task)) between 1 and 500),
  constraint product_brain_route_plan_tickets_query_bound
    check (char_length(btrim(query)) between 1 and 4000),
  constraint product_brain_route_plan_tickets_problem_types_bound
    check (cardinality(problem_types) between 1 and 12),
  constraint product_brain_route_plan_tickets_route_ids_bound
    check (cardinality(route_ids) between 1 and 40),
  constraint product_brain_route_plan_tickets_hash_valid
    check (route_plan_hash ~ '^[a-f0-9]{64}$')
);

create index product_brain_route_plan_tickets_expiry_idx
  on public.product_brain_route_plan_tickets (expires_at);

alter table public.product_brain_route_plan_tickets enable row level security;

create policy product_brain_route_plan_tickets_select_own_active
on public.product_brain_route_plan_tickets
for select
to authenticated
using (
  actor_user_id = auth.uid()
  and expires_at > now()
  and public.is_business_member(tenant_id, business_id)
);

create function public.register_product_brain_route_plan(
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

  delete from public.product_brain_route_plan_tickets
  where expires_at <= now();

  insert into public.product_brain_route_plan_tickets (
    tenant_id,
    business_id,
    actor_user_id,
    task,
    query,
    problem_types,
    route_ids,
    route_plan_hash
  ) values (
    target_tenant_id,
    p_business_id,
    p_actor_user_id,
    btrim(p_task),
    btrim(p_query),
    normalized_problem_types,
    normalized_route_ids,
    p_route_plan_hash
  ) returning id into result_id;

  return result_id;
end;
$$;

create function public.load_product_brain_context_v2(
  p_business_id uuid,
  p_task text,
  p_query text,
  p_route_plan_id uuid,
  p_record_limit integer default 100
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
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
  professional_records jsonb := '[]'::jsonb;
  professional_rights jsonb := '[]'::jsonb;
  professional_qualifications jsonb := '[]'::jsonb;
  professional_conflicts jsonb := '[]'::jsonb;
  professional_unresolved_relationships jsonb := '[]'::jsonb;
  active_release_id uuid;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Authentication is required to build Product context.';
  end if;
  if char_length(btrim(coalesce(p_task, ''))) = 0
     or char_length(btrim(coalesce(p_query, ''))) = 0 then
    raise exception using errcode = '22023', message = 'A task and query are required to build Product context.';
  end if;

  select ticket.*
  into route_ticket
  from public.product_brain_route_plan_tickets ticket
  where ticket.id = p_route_plan_id
    and ticket.actor_user_id = auth.uid()
    and ticket.business_id = p_business_id
    and ticket.task = btrim(p_task)
    and ticket.query = btrim(p_query)
    and ticket.expires_at > now();

  if not found then
    raise exception using errcode = '42501', message = 'A valid server-owned route-plan ticket is required.';
  end if;

  normalized_problem_types := route_ticket.problem_types;
  normalized_route_ids := route_ticket.route_ids;

  foreach problem_type in array normalized_problem_types
  loop
    packet := public.load_product_brain_context(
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
    )
    order by record ->> 'record_id'
  ), '[]'::jsonb)
  into professional_records
  from jsonb_array_elements(public.product_jsonb_dedupe_records(professional_records)) record
  join public.claims claim on claim.id = (record ->> 'record_id')::uuid
  where jsonb_typeof(claim.applicability -> 'route_ids') = 'array'
    and exists (
      select 1
      from jsonb_array_elements_text(claim.applicability -> 'route_ids') route_id
      where route_id = any (normalized_route_ids)
    )
    and jsonb_typeof(claim.applicability -> 'problem_types') = 'array'
    and exists (
      select 1
      from jsonb_array_elements_text(claim.applicability -> 'problem_types') applicable_problem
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
      case
        when relationship.claim_id = selected.selected_record_id then relationship.related_claim_id
        else relationship.claim_id
      end as related_record_id,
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
          select 1
          from jsonb_array_elements_text(related_claim.applicability -> 'problem_types') applicable_problem
          where upper(btrim(applicable_problem)) = any (normalized_problem_types)
        )
        and jsonb_typeof(related_claim.applicability -> 'route_ids') = 'array'
        and exists (
          select 1
          from jsonb_array_elements_text(related_claim.applicability -> 'route_ids') applicable_route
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
      select jsonb_agg(claim_evidence.id order by claim_evidence.id) as evidence_item_ids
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
    select *
    from (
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
    select *
    from (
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
        'selected_record_id', relationship.selected_record_id,
        'related_record_id', relationship.related_record_id,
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
          'rights', jsonb_build_object(
            'runtime_use', true,
            'status', 'APPROVED_RUNTIME_USE'
          )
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
        'selected_record_id', relationship.selected_record_id,
        'related_record_id', relationship.related_record_id,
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
          'rights', jsonb_build_object(
            'runtime_use', true,
            'status', 'APPROVED_RUNTIME_USE'
          )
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
        'selected_record_id', relationship.selected_record_id,
        'related_record_id', relationship.related_record_id,
        'relationship', relationship.relationship,
        'status', 'UNRESOLVED_RELATED_RECORD',
        'reason', 'RELATED_RECORD_FAILED_RELEASE_RIGHTS_FRESHNESS_EVIDENCE_OR_APPLICABILITY_GATE'
      ) order by relationship.selected_record_id, relationship.relationship, relationship.related_record_id)
      from unresolved_relationships relationship
    ), '[]'::jsonb)
  into professional_qualifications, professional_conflicts, professional_unresolved_relationships;

  -- A CONTRADICTED label is allowed only when an independently gated opposing
  -- record is returned in this exact packet. Candidate.4's existence-only
  -- marker is cleared when the opposing side fails release/rights/freshness.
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
      'one_hop_relationship_limit_per_selected_claim', 3
    )
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Least-privilege RPC surface
-- ---------------------------------------------------------------------------

revoke all on function public.product_jsonb_dedupe_records(jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.product_jsonb_dedupe_records(jsonb)
  to authenticated;
revoke all on table public.product_brain_route_plan_tickets
  from public, anon, authenticated, service_role;
grant select on table public.product_brain_route_plan_tickets
  to authenticated;
revoke all on function public.register_product_brain_route_plan(uuid, uuid, text, text, text[], text[], text)
  from public, anon, authenticated;
grant execute on function public.register_product_brain_route_plan(uuid, uuid, text, text, text[], text[], text)
  to service_role;
revoke all on function public.resolve_product_claim_authority(text, uuid)
  from public, anon, authenticated, service_role;

revoke all on function public.get_business_role(uuid),
  public.load_business_members(uuid),
  public.add_business_member(uuid, uuid, public.tenant_role),
  public.change_business_member_role(uuid, uuid, public.tenant_role),
  public.remove_business_member(uuid, uuid),
  public.review_product_brain_candidate(uuid, text, jsonb),
  public.confirm_product_fact_from_evidence(uuid, text, text, uuid),
  public.load_product_confirmation_records(uuid),
  public.create_product_brain_website_ingestion_run(uuid, text, integer, text, jsonb, jsonb, jsonb),
  public.cancel_product_brain_website_ingestion(uuid),
  public.load_product_brain_context_v2(uuid, text, text, uuid, integer)
  from public, anon, service_role;
grant execute on function public.get_business_role(uuid),
  public.load_business_members(uuid),
  public.add_business_member(uuid, uuid, public.tenant_role),
  public.change_business_member_role(uuid, uuid, public.tenant_role),
  public.remove_business_member(uuid, uuid),
  public.review_product_brain_candidate(uuid, text, jsonb),
  public.confirm_product_fact_from_evidence(uuid, text, text, uuid),
  public.load_product_confirmation_records(uuid),
  public.create_product_brain_website_ingestion_run(uuid, text, integer, text, jsonb, jsonb, jsonb),
  public.cancel_product_brain_website_ingestion(uuid),
  public.load_product_brain_context_v2(uuid, text, text, uuid, integer)
  to authenticated;

revoke all on function public.claim_product_brain_website_ingestion_run(uuid),
  public.checkpoint_product_brain_website_page(uuid, text, text, text, timestamptz, jsonb, jsonb),
  public.record_product_brain_website_ingestion_retry(uuid, text),
  public.finish_product_brain_website_ingestion(uuid, public.product_ingestion_status, text)
  from public, anon, authenticated;
grant execute on function public.claim_product_brain_website_ingestion_run(uuid),
  public.checkpoint_product_brain_website_page(uuid, text, text, text, timestamptz, jsonb, jsonb),
  public.record_product_brain_website_ingestion_retry(uuid, text),
  public.finish_product_brain_website_ingestion(uuid, public.product_ingestion_status, text)
  to service_role;

comment on function public.create_product_brain_website_ingestion_run(uuid, text, integer, text, jsonb, jsonb, jsonb) is
  'Authenticated actor-bound queue creation. Records user attestation without claiming domain ownership or first-party authority.';
comment on function public.checkpoint_product_brain_website_page(uuid, text, text, text, timestamptz, jsonb, jsonb) is
  'Service-only, one-page transport checkpoint. Stores hashes, bounded metadata, and review-gated candidates; never raw website bodies.';
