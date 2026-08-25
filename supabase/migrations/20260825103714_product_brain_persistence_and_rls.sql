-- Product Brain v0.1.1: authoritative private persistence and explicit business scope.
-- This migration stores no product knowledge. PostgreSQL remains the only canonical memory.

create type public.business_entity_type as enum (
  'PRODUCT', 'FEATURE', 'USE_CASE', 'CUSTOMER_SEGMENT', 'JOB', 'PAIN',
  'DESIRED_OUTCOME', 'OBJECTION', 'ALTERNATIVE', 'COMPETITOR', 'POSITIONING',
  'OFFER', 'PRICING_PLAN', 'FUNNEL_STAGE', 'CHANNEL', 'METRIC'
);

create type public.product_unknown_status as enum (
  'OPEN', 'IN_RESEARCH', 'RESOLVED', 'DEFERRED', 'REJECTED'
);

create type public.product_directive_type as enum (
  'OBJECTIVE', 'CONSTRAINT', 'PREFERENCE', 'PROHIBITION', 'BUDGET_POLICY', 'APPROVAL_POLICY'
);

create type public.product_evidence_kind as enum (
  'USER_CORRECTION', 'MANUAL_INPUT', 'WEBSITE_CLAIM', 'ANALYTICS_EVENT',
  'BILLING_RECORD', 'USER_DIRECTIVE', 'EXTERNAL_REFERENCE', 'SYSTEM_VERIFICATION'
);

create type public.product_ingestion_status as enum (
  'QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED'
);

create type public.extraction_candidate_status as enum (
  'PENDING', 'CONFIRMED', 'CORRECTED', 'REJECTED', 'DEFERRED', 'ARCHIVED'
);

create type public.product_claim_authority as enum (
  'UNTRUSTED', 'USER_CONFIRMED', 'VERIFIED'
);

-- A tenant can have several independent businesses. Tenant membership alone must
-- never authorize access to a private business record.
create table public.business_memberships (
  tenant_id uuid not null,
  business_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.tenant_role not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (business_id, user_id),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete cascade
);

create index business_memberships_user_business_idx
  on public.business_memberships (user_id, tenant_id, business_id);

-- Preserve only each existing business creator's access. Tenant-level status is
-- deliberately not a blanket grant across businesses.
insert into public.business_memberships (tenant_id, business_id, user_id, role)
select business.tenant_id, business.id, business.created_by, membership.role
from public.businesses business
join public.tenant_memberships membership
  on membership.tenant_id = business.tenant_id
 and membership.user_id = business.created_by
on conflict (business_id, user_id) do nothing;

create function public.seed_business_creator_membership()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.business_memberships (tenant_id, business_id, user_id, role)
  select new.tenant_id, new.id, new.created_by, membership.role
  from public.tenant_memberships membership
  where membership.tenant_id = new.tenant_id
    and membership.user_id = new.created_by
  on conflict (business_id, user_id) do nothing;
  return new;
end;
$$;

create trigger businesses_seed_creator_membership
after insert on public.businesses
for each row execute function public.seed_business_creator_membership();

create function public.is_business_member(target_tenant_id uuid, target_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.business_memberships membership
    where membership.tenant_id = target_tenant_id
      and membership.business_id = target_business_id
      and membership.user_id = auth.uid()
  );
$$;

create function public.has_business_role(
  target_tenant_id uuid,
  target_business_id uuid,
  allowed_roles public.tenant_role[]
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.business_memberships membership
    where membership.tenant_id = target_tenant_id
      and membership.business_id = target_business_id
      and membership.user_id = auth.uid()
      and membership.role = any (allowed_roles)
  );
$$;

create function public.can_read_business_context(
  target_tenant_id uuid,
  target_business_id uuid,
  row_review_status public.review_status,
  row_archived_at timestamptz
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select (
    public.has_business_role(
      target_tenant_id, target_business_id, array['owner', 'admin']::public.tenant_role[]
    )
    or (
      public.is_business_member(target_tenant_id, target_business_id)
      and row_review_status = 'APPROVED'::public.review_status
      and row_archived_at is null
    )
  );
$$;

create function public.can_manage_business_context(target_tenant_id uuid, target_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.has_business_role(
    target_tenant_id, target_business_id, array['owner', 'admin']::public.tenant_role[]
  );
$$;

create function public.can_read_scoped_context(
  row_scope public.knowledge_scope,
  row_tenant_id uuid,
  row_business_id uuid,
  row_review_status public.review_status,
  row_archived_at timestamptz
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case
    when row_scope = 'BUSINESS'::public.knowledge_scope then
      public.can_read_business_context(
        row_tenant_id, row_business_id, row_review_status, row_archived_at
      )
    else public.can_read_memory(row_scope, row_tenant_id, row_review_status, row_archived_at)
  end;
$$;

create function public.can_manage_scoped_context(
  row_scope public.knowledge_scope,
  row_tenant_id uuid,
  row_business_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case
    when row_scope = 'BUSINESS'::public.knowledge_scope then
      public.can_manage_business_context(row_tenant_id, row_business_id)
    when row_scope = 'GLOBAL'::public.knowledge_scope then false
    else public.can_manage_memory(row_tenant_id)
  end;
$$;

create function public.can_edit_own_scoped_draft(
  row_scope public.knowledge_scope,
  row_tenant_id uuid,
  row_business_id uuid,
  row_created_by uuid,
  row_review_status public.review_status
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case
    when row_scope = 'BUSINESS'::public.knowledge_scope then
      row_created_by = auth.uid()
      and row_review_status = 'DRAFT'::public.review_status
      and public.has_business_role(
        row_tenant_id, row_business_id, array['editor']::public.tenant_role[]
      )
    else public.can_edit_own_memory_draft(row_tenant_id, row_scope, row_created_by, row_review_status)
  end;
$$;

create function public.can_read_own_scoped_draft(
  row_scope public.knowledge_scope,
  row_tenant_id uuid,
  row_business_id uuid,
  row_created_by uuid,
  row_review_status public.review_status
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case
    when row_scope = 'BUSINESS'::public.knowledge_scope then
      row_created_by = auth.uid()
      and row_review_status in ('DRAFT'::public.review_status, 'IN_REVIEW'::public.review_status)
      and public.has_business_role(
        row_tenant_id, row_business_id, array['editor']::public.tenant_role[]
      )
    else public.can_read_own_memory_draft(row_tenant_id, row_created_by, row_review_status)
  end;
$$;

comment on function public.is_business_member(uuid, uuid) is
  'RLS helper: resolves identity only from auth.uid() and requires both tenant and business membership.';
comment on function public.has_business_role(uuid, uuid, public.tenant_role[]) is
  'RLS helper: business role check with a fixed search path; caller identity is never an argument.';

create table public.business_entities (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  business_id uuid not null,
  entity_type public.business_entity_type not null,
  canonical_key text not null,
  name text not null,
  aliases jsonb not null default '[]'::jsonb,
  identity_metadata jsonb not null default '{}'::jsonb,
  search_document tsvector not null default ''::tsvector,
  archived_at timestamptz,
  created_by uuid not null references auth.users (id) on delete restrict,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, tenant_id, business_id),
  unique (tenant_id, business_id, entity_type, canonical_key),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete restrict,
  constraint business_entities_key_normalized check (
    canonical_key = lower(canonical_key)
    and canonical_key ~ '^[a-z0-9]+(?:[-_:][a-z0-9]+)*$'
    and char_length(canonical_key) <= 160
  ),
  constraint business_entities_name_not_blank check (char_length(btrim(name)) between 1 and 300),
  constraint business_entities_aliases_array check (jsonb_typeof(aliases) = 'array'),
  constraint business_entities_identity_metadata_object check (jsonb_typeof(identity_metadata) = 'object')
);

create table public.business_unknowns (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  business_id uuid not null,
  subject_entity_id uuid,
  category text not null default 'GENERAL',
  question text not null,
  importance smallint not null default 2,
  why_it_matters text,
  evidence_needed text,
  resolution_method text,
  blocks_decisions boolean not null default false,
  status public.product_unknown_status not null default 'OPEN',
  resolved_by_fact_id uuid,
  review_due_at timestamptz,
  archived_at timestamptz,
  search_document tsvector not null default ''::tsvector,
  created_by uuid not null references auth.users (id) on delete restrict,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, tenant_id, business_id),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete restrict,
  foreign key (subject_entity_id, tenant_id, business_id)
    references public.business_entities (id, tenant_id, business_id) on delete restrict,
  constraint business_unknowns_question_not_blank check (char_length(btrim(question)) between 1 and 2000),
  constraint business_unknowns_category_not_blank check (char_length(btrim(category)) between 1 and 120),
  constraint business_unknowns_importance_range check (importance between 1 and 4),
  constraint business_unknowns_resolution_requires_fact check (
    (status = 'RESOLVED' and resolved_by_fact_id is not null)
    or (status <> 'RESOLVED' and resolved_by_fact_id is null)
  )
);

create table public.business_directives (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  business_id uuid not null,
  directive_type public.product_directive_type not null,
  statement text not null,
  value jsonb not null default '{}'::jsonb,
  priority smallint not null default 3,
  active boolean not null default true,
  review_due_at timestamptz,
  archived_at timestamptz,
  search_document tsvector not null default ''::tsvector,
  created_by uuid not null references auth.users (id) on delete restrict,
  reviewed_by uuid not null references auth.users (id) on delete restrict,
  reviewed_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, tenant_id, business_id),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete restrict,
  constraint business_directives_statement_not_blank check (char_length(btrim(statement)) between 1 and 4000),
  constraint business_directives_value_object check (jsonb_typeof(value) = 'object'),
  constraint business_directives_priority_range check (priority between 1 and 4)
);

create table public.ingestion_runs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  business_id uuid not null,
  source_kind text not null,
  status public.product_ingestion_status not null default 'QUEUED',
  requested_by uuid references auth.users (id) on delete set null,
  requested_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  error_code text,
  unique (id, tenant_id, business_id),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete restrict,
  constraint ingestion_runs_source_kind_not_blank check (char_length(btrim(source_kind)) between 1 and 120),
  constraint ingestion_runs_metadata_object check (jsonb_typeof(metadata) = 'object')
);

create table public.ingestion_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  business_id uuid not null,
  ingestion_run_id uuid not null,
  source_url text,
  source_version_id uuid references public.source_versions (id) on delete restrict,
  content_hash text,
  page_kind text,
  fetched_at timestamptz,
  superseded_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (id, tenant_id, business_id),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete restrict,
  foreign key (ingestion_run_id, tenant_id, business_id)
    references public.ingestion_runs (id, tenant_id, business_id) on delete cascade,
  constraint ingestion_items_metadata_object check (jsonb_typeof(metadata) = 'object'),
  constraint ingestion_items_no_raw_body check (not (metadata ? 'raw_html') and not (metadata ? 'raw_body')),
  constraint ingestion_items_https_only check (source_url is null or source_url ~ '^https://'),
  constraint ingestion_items_content_hash_valid check (
    content_hash is null or content_hash ~ '^[a-f0-9]{64}$'
  )
);

create table public.extraction_candidates (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  business_id uuid not null,
  ingestion_item_id uuid not null,
  candidate_type text not null,
  payload jsonb not null,
  confidence numeric(3,2) not null default 0.50,
  status public.extraction_candidate_status not null default 'PENDING',
  prompt_injection_flags jsonb not null default '[]'::jsonb,
  source_locator text,
  content_hash text,
  search_document tsvector not null default ''::tsvector,
  created_at timestamptz not null default now(),
  unique (id, tenant_id, business_id),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete restrict,
  foreign key (ingestion_item_id, tenant_id, business_id)
    references public.ingestion_items (id, tenant_id, business_id) on delete cascade,
  constraint extraction_candidates_type_not_blank check (char_length(btrim(candidate_type)) between 1 and 120),
  constraint extraction_candidates_payload_object check (jsonb_typeof(payload) = 'object'),
  constraint extraction_candidates_payload_limit check (octet_length(payload::text) <= 65536),
  constraint extraction_candidates_confidence_range check (confidence between 0 and 1),
  constraint extraction_candidates_injection_flags_array check (jsonb_typeof(prompt_injection_flags) = 'array'),
  constraint extraction_candidates_no_raw_body check (
    not (payload ? 'raw_html') and not (payload ? 'raw_body')
  ),
  constraint extraction_candidates_no_directive_payload check (
    candidate_type not in ('DIRECTIVE', 'APPROVAL', 'AUTHORITY', 'RIGHTS')
    and not (payload ?| array[
      'authority', 'approved', 'approval', 'rights', 'rights_allowed',
      'directive', 'directive_type', 'confirmed', 'reviewer', 'reviewer_id',
      'reviewed_by', 'reviewed_at'
    ])
  )
);

create table public.business_evidence (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  business_id uuid not null,
  evidence_kind public.product_evidence_kind not null,
  claim_category text not null,
  source_kind text not null,
  verification_method text not null,
  source_version_id uuid references public.source_versions (id) on delete restrict,
  asserted_value jsonb not null,
  asserted_statement text not null,
  original_value_hash text,
  corrected_value jsonb,
  target_record_table text,
  target_record_id uuid,
  reviewer_id uuid references auth.users (id) on delete restrict,
  reviewed_at timestamptz,
  observed_at timestamptz,
  expires_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (id, tenant_id, business_id),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete restrict,
  constraint business_evidence_claim_category_not_blank check (char_length(btrim(claim_category)) between 1 and 120),
  constraint business_evidence_source_kind_not_blank check (char_length(btrim(source_kind)) between 1 and 120),
  constraint business_evidence_verification_not_blank check (char_length(btrim(verification_method)) between 1 and 300),
  constraint business_evidence_asserted_value_object check (jsonb_typeof(asserted_value) = 'object'),
  constraint business_evidence_asserted_statement_not_blank check (char_length(btrim(asserted_statement)) between 1 and 4000),
  constraint business_evidence_metadata_object check (jsonb_typeof(metadata) = 'object'),
  constraint business_evidence_correction_provenance check (
    evidence_kind <> 'USER_CORRECTION'
    or (
      original_value_hash is not null
      and corrected_value is not null
      and reviewer_id is not null
      and reviewed_at is not null
      and target_record_table in ('business_facts', 'business_hypotheses', 'extraction_candidates')
      and target_record_id is not null
    )
  )
);

alter table public.extraction_candidates
  add column reviewed_by uuid references auth.users (id) on delete restrict,
  add column reviewed_at timestamptz,
  add column correction_evidence_id uuid,
  add constraint extraction_candidates_review_actor check (
    status = 'PENDING'::public.extraction_candidate_status
    or (reviewed_by is not null and reviewed_at is not null)
  ),
  add constraint extraction_candidates_correction_link check (
    (status = 'CORRECTED'::public.extraction_candidate_status) = (correction_evidence_id is not null)
  ),
  add constraint extraction_candidates_correction_evidence_fkey
    foreign key (correction_evidence_id, tenant_id, business_id)
    references public.business_evidence (id, tenant_id, business_id) on delete restrict;

alter table public.business_facts
  add constraint business_facts_id_tenant_business_key unique (id, tenant_id, business_id);

create table public.business_fact_evidence (
  business_fact_id uuid not null,
  evidence_id uuid not null,
  tenant_id uuid not null,
  business_id uuid not null,
  relationship public.evidence_relationship not null default 'SUPPORTS',
  created_at timestamptz not null default now(),
  primary key (business_fact_id, evidence_id),
  foreign key (business_fact_id, tenant_id, business_id)
    references public.business_facts (id, tenant_id, business_id) on delete restrict,
  foreign key (evidence_id, tenant_id, business_id)
    references public.business_evidence (id, tenant_id, business_id) on delete restrict
);

-- Professional records remain GLOBAL. A release is not tenant-owned and cannot
-- be simulated by a caller-supplied private record or rights flag.
create table public.professional_brain_releases (
  id uuid primary key default gen_random_uuid(),
  release_key text not null unique,
  contract_version text not null,
  contract_hash text not null,
  review_status public.review_status not null default 'DRAFT',
  rights_status public.rights_status not null default 'UNKNOWN',
  released_at timestamptz,
  expires_at timestamptz,
  approved_by uuid references auth.users (id) on delete restrict,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  constraint professional_releases_key_not_blank check (char_length(btrim(release_key)) between 1 and 160),
  constraint professional_releases_contract_not_blank check (char_length(btrim(contract_version)) between 1 and 120),
  constraint professional_releases_hash_not_blank check (char_length(btrim(contract_hash)) between 32 and 128),
  constraint professional_releases_approval_is_canonical check (
    review_status <> 'APPROVED'
    or (approved_by is not null and approved_at is not null and released_at is not null)
  )
);

alter table public.business_facts
  add column subject_entity_id uuid,
  add column primary_evidence_id uuid,
  add column importance text not null default 'NORMAL',
  add column search_document tsvector not null default ''::tsvector;

alter table public.business_hypotheses
  add column subject_entity_id uuid,
  add column importance text not null default 'NORMAL',
  add column search_document tsvector not null default ''::tsvector;

alter table public.business_facts
  add constraint business_facts_subject_entity_fkey
    foreign key (subject_entity_id, tenant_id, business_id)
    references public.business_entities (id, tenant_id, business_id) on delete restrict,
  add constraint business_facts_primary_evidence_fkey
    foreign key (primary_evidence_id, tenant_id, business_id)
    references public.business_evidence (id, tenant_id, business_id) on delete restrict,
  add constraint business_facts_importance_valid
    check (importance in ('LOW', 'NORMAL', 'HIGH', 'CRITICAL'));

alter table public.business_hypotheses
  add constraint business_hypotheses_subject_entity_fkey
    foreign key (subject_entity_id, tenant_id, business_id)
    references public.business_entities (id, tenant_id, business_id) on delete restrict,
  add constraint business_hypotheses_importance_valid
    check (importance in ('LOW', 'NORMAL', 'HIGH', 'CRITICAL')),
  add constraint business_hypotheses_id_tenant_business_key unique (id, tenant_id, business_id);

alter table public.business_unknowns
  add constraint business_unknowns_resolved_by_fact_fkey
    foreign key (resolved_by_fact_id, tenant_id, business_id)
    references public.business_facts (id, tenant_id, business_id) on delete restrict;

alter table public.claims
  add column professional_release_id uuid references public.professional_brain_releases (id) on delete restrict;

alter table public.playbooks
  add column professional_release_id uuid references public.professional_brain_releases (id) on delete restrict;

alter table public.lessons
  add column professional_release_id uuid references public.professional_brain_releases (id) on delete restrict;

create index business_entities_retrieval_idx on public.business_entities (tenant_id, business_id, entity_type, archived_at);
create index business_entities_search_idx on public.business_entities using gin (search_document);
create index business_unknowns_retrieval_idx on public.business_unknowns (tenant_id, business_id, status, blocks_decisions desc, importance desc) where archived_at is null;
create index business_unknowns_search_idx on public.business_unknowns using gin (search_document);
create index business_directives_retrieval_idx on public.business_directives (tenant_id, business_id, active, priority desc) where archived_at is null;
create index business_directives_search_idx on public.business_directives using gin (search_document);
create index ingestion_runs_business_status_idx on public.ingestion_runs (tenant_id, business_id, status, requested_at desc);
create index ingestion_items_business_hash_idx on public.ingestion_items (tenant_id, business_id, content_hash) where superseded_at is null;
create unique index ingestion_items_active_url_hash_idx
  on public.ingestion_items (tenant_id, business_id, source_url, content_hash)
  where superseded_at is null and source_url is not null and content_hash is not null;
create index extraction_candidates_queue_idx on public.extraction_candidates (tenant_id, business_id, status, created_at desc);
create index extraction_candidates_search_idx on public.extraction_candidates using gin (search_document);
create index business_evidence_business_kind_idx on public.business_evidence (tenant_id, business_id, evidence_kind, created_at desc);
create index business_evidence_source_version_idx on public.business_evidence (source_version_id) where source_version_id is not null;
create index business_fact_evidence_business_idx on public.business_fact_evidence (tenant_id, business_id, business_fact_id);
create index business_facts_importance_idx on public.business_facts (tenant_id, business_id, importance, updated_at desc) where archived_at is null;
create index business_facts_search_idx on public.business_facts using gin (search_document);
create index business_hypotheses_importance_idx on public.business_hypotheses (tenant_id, business_id, importance, updated_at desc) where archived_at is null;
create index business_hypotheses_search_idx on public.business_hypotheses using gin (search_document);
create index claims_professional_release_idx on public.claims (professional_release_id) where professional_release_id is not null;
create index playbooks_professional_release_idx on public.playbooks (professional_release_id) where professional_release_id is not null;
create index lessons_professional_release_idx on public.lessons (professional_release_id) where professional_release_id is not null;

create function public.refresh_product_brain_search_document()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if tg_table_name = 'business_entities' then
    new.search_document := to_tsvector('simple', concat_ws(' ', new.name, new.canonical_key, new.aliases::text));
  elsif tg_table_name = 'business_unknowns' then
    new.search_document := to_tsvector('simple', concat_ws(' ', new.category, new.question, new.why_it_matters, new.evidence_needed, new.resolution_method));
  elsif tg_table_name = 'business_directives' then
    new.search_document := to_tsvector('simple', concat_ws(' ', new.directive_type::text, new.statement, new.value::text));
  elsif tg_table_name = 'extraction_candidates' then
    new.search_document := to_tsvector('simple', concat_ws(' ', new.candidate_type, new.payload::text, new.source_locator));
  elsif tg_table_name = 'business_facts' then
    new.search_document := to_tsvector('simple', concat_ws(' ', new.category, new.fact_key, new.label, new.statement, new.value::text));
  elsif tg_table_name = 'business_hypotheses' then
    new.search_document := to_tsvector('simple', concat_ws(' ', new.hypothesis_type, new.label, new.statement, new.rationale, new.verification_plan));
  end if;
  return new;
end;
$$;

create trigger business_entities_refresh_search_document
before insert or update of entity_type, canonical_key, name, aliases on public.business_entities
for each row execute function public.refresh_product_brain_search_document();
create trigger business_unknowns_refresh_search_document
before insert or update of category, question, why_it_matters, evidence_needed, resolution_method on public.business_unknowns
for each row execute function public.refresh_product_brain_search_document();
create trigger business_directives_refresh_search_document
before insert or update of directive_type, statement, value on public.business_directives
for each row execute function public.refresh_product_brain_search_document();
create trigger extraction_candidates_refresh_search_document
before insert or update of candidate_type, payload, source_locator on public.extraction_candidates
for each row execute function public.refresh_product_brain_search_document();
create trigger business_facts_refresh_search_document
before insert or update of category, fact_key, label, statement, value on public.business_facts
for each row execute function public.refresh_product_brain_search_document();
create trigger business_hypotheses_refresh_search_document
before insert or update of hypothesis_type, label, statement, rationale, verification_plan on public.business_hypotheses
for each row execute function public.refresh_product_brain_search_document();

update public.business_facts
set search_document = to_tsvector('simple', concat_ws(' ', category, fact_key, label, statement, value::text));
update public.business_hypotheses
set search_document = to_tsvector('simple', concat_ws(' ', hypothesis_type, label, statement, rationale, verification_plan));

create trigger business_memberships_set_updated_at
before update on public.business_memberships
for each row execute function public.set_updated_at();
create trigger business_entities_set_updated_at
before update on public.business_entities
for each row execute function public.set_updated_at();
create trigger business_unknowns_set_updated_at
before update on public.business_unknowns
for each row execute function public.set_updated_at();
create trigger business_directives_set_updated_at
before update on public.business_directives
for each row execute function public.set_updated_at();

create function public.prevent_product_evidence_mutation()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  raise exception using errcode = '42501', message = 'Product evidence history is append-only.';
end;
$$;

create trigger business_evidence_block_update
before update on public.business_evidence
for each row execute function public.prevent_product_evidence_mutation();
create trigger business_evidence_block_delete
before delete on public.business_evidence
for each row execute function public.prevent_product_evidence_mutation();
create trigger business_fact_evidence_block_update
before update on public.business_fact_evidence
for each row execute function public.prevent_product_evidence_mutation();
create trigger business_fact_evidence_block_delete
before delete on public.business_fact_evidence
for each row execute function public.prevent_product_evidence_mutation();

create function public.validate_product_evidence_scope()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  source_tenant_id uuid;
  source_business_id uuid;
  source_scope public.knowledge_scope;
begin
  if new.source_version_id is null then
    return new;
  end if;

  select source.tenant_id, source.business_id, source.scope
  into source_tenant_id, source_business_id, source_scope
  from public.source_versions version
  join public.sources source on source.id = version.source_id
  where version.id = new.source_version_id;

  if source_scope is null then
    raise exception using errcode = '23514', message = 'Product evidence source version does not exist.';
  end if;
  if source_scope = 'BUSINESS'::public.knowledge_scope
     and (source_tenant_id is distinct from new.tenant_id or source_business_id is distinct from new.business_id) then
    raise exception using errcode = '23514', message = 'Product evidence source version must belong to the same business.';
  end if;
  if upper(btrim(new.source_kind)) in ('OWN_PRICING_PAGE', 'BILLING_SYSTEM', 'ANALYTICS')
     and (source_scope <> 'BUSINESS'::public.knowledge_scope
       or source_tenant_id is distinct from new.tenant_id
       or source_business_id is distinct from new.business_id) then
    raise exception using errcode = '23514', message = 'Claim-specific private authority requires a same-business source.';
  end if;
  return new;
end;
$$;

create trigger business_evidence_validate_scope
before insert on public.business_evidence
for each row execute function public.validate_product_evidence_scope();

-- The resolver has no caller-provided authority argument. It uses the canonical
-- evidence row and does not let a generic source trust score cross claim types.
create function public.resolve_product_claim_authority(
  p_claim_category text,
  p_evidence_id uuid
)
returns table (authority public.product_claim_authority, reason text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  evidence public.business_evidence%rowtype;
  category text := upper(btrim(coalesce(p_claim_category, '')));
  source_kind text;
begin
  select * into evidence from public.business_evidence where id = p_evidence_id;
  if not found or evidence.expires_at is not null and evidence.expires_at <= now() then
    return query select 'UNTRUSTED'::public.product_claim_authority, 'Evidence is absent or stale.';
    return;
  end if;
  if category <> upper(btrim(evidence.claim_category)) then
    return query select 'UNTRUSTED'::public.product_claim_authority, 'Claim category does not match canonical evidence.';
    return;
  end if;

  source_kind := upper(btrim(evidence.source_kind));
  if evidence.evidence_kind = 'USER_DIRECTIVE'::public.product_evidence_kind
     or source_kind = 'USER_DIRECTIVE' then
    return query select 'UNTRUSTED'::public.product_claim_authority,
      'Control-plane directives are never fact-confirmation evidence.';
    return;
  end if;
  if evidence.evidence_kind = 'USER_CORRECTION'::public.product_evidence_kind
     and evidence.reviewer_id is not null and evidence.reviewed_at is not null then
    return query select 'USER_CONFIRMED'::public.product_claim_authority,
      'Authenticated user correction is authoritative only as a user-confirmed business statement.';
    return;
  end if;

  if source_kind = 'OWN_PRICING_PAGE'
     and category in ('PUBLISHED_LIST_PRICE', 'PRICING_PLAN')
     and evidence.verification_method = 'REVIEWED_FIRST_PARTY_PAGE' then
    return query select 'VERIFIED'::public.product_claim_authority, 'Reviewed own pricing page supports published list price only.';
    return;
  end if;
  if source_kind = 'BILLING_SYSTEM'
     and category in ('ACTUAL_PAYMENT', 'REFUND', 'SUBSCRIPTION_STATUS')
     and evidence.verification_method = 'DIRECT_SYSTEM_SYNC' then
    return query select 'VERIFIED'::public.product_claim_authority, 'Billing evidence supports payment records, not motivation.';
    return;
  end if;
  if source_kind = 'ANALYTICS'
     and category in ('MEASURED_BEHAVIOR', 'FUNNEL_EVENT', 'CONVERSION_EVENT')
     and evidence.verification_method = 'DIRECT_SYSTEM_SYNC' then
    return query select 'VERIFIED'::public.product_claim_authority, 'Analytics supports measured behavior, not customer motivation.';
    return;
  end if;
  return query select 'UNTRUSTED'::public.product_claim_authority,
    'Source kind, claim category, verification method, freshness, or ownership is insufficient.';
end;
$$;

create function public.record_user_correction_evidence(
  p_business_id uuid,
  p_target_record_table text,
  p_target_record_id uuid,
  p_claim_category text,
  p_corrected_value jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_id uuid := auth.uid();
  target_tenant_id uuid;
  original_value jsonb;
  result_id uuid;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required for a correction.';
  end if;
  select tenant_id into target_tenant_id from public.businesses where id = p_business_id;
  if target_tenant_id is null or not public.has_business_role(
    target_tenant_id, p_business_id, array['owner', 'admin', 'editor']::public.tenant_role[]
  ) then
    raise exception using errcode = '42501', message = 'A business editor, admin, or owner is required for a correction.';
  end if;
  if p_target_record_table not in ('business_facts', 'business_hypotheses', 'extraction_candidates') then
    raise exception using errcode = '22023', message = 'Correction target is not supported.';
  end if;
  if p_corrected_value is null or jsonb_typeof(p_corrected_value) <> 'object' then
    raise exception using errcode = '22023', message = 'Correction provenance requires an object-shaped corrected value.';
  end if;

  if p_target_record_table = 'business_facts' and not exists (
    select 1 from public.business_facts
    where id = p_target_record_id and tenant_id = target_tenant_id and business_id = p_business_id
  ) then
    raise exception using errcode = '23514', message = 'Correction target does not belong to this business.';
  elsif p_target_record_table = 'business_facts' then
    select jsonb_build_object('value', value, 'statement', statement) into original_value
    from public.business_facts where id = p_target_record_id;
  elsif p_target_record_table = 'business_hypotheses' and not exists (
    select 1 from public.business_hypotheses
    where id = p_target_record_id and tenant_id = target_tenant_id and business_id = p_business_id
  ) then
    raise exception using errcode = '23514', message = 'Correction target does not belong to this business.';
  elsif p_target_record_table = 'business_hypotheses' then
    select jsonb_build_object('statement', statement, 'rationale', rationale) into original_value
    from public.business_hypotheses where id = p_target_record_id;
  elsif p_target_record_table = 'extraction_candidates' and not exists (
    select 1 from public.extraction_candidates
    where id = p_target_record_id and tenant_id = target_tenant_id and business_id = p_business_id
  ) then
    raise exception using errcode = '23514', message = 'Correction target does not belong to this business.';
  else
    select payload into original_value from public.extraction_candidates where id = p_target_record_id;
  end if;

  insert into public.business_evidence (
    tenant_id, business_id, evidence_kind, claim_category, source_kind, verification_method,
    asserted_value, asserted_statement, original_value_hash, corrected_value, target_record_table, target_record_id,
    reviewer_id, reviewed_at, created_by
  ) values (
    target_tenant_id, p_business_id, 'USER_CORRECTION', btrim(p_claim_category),
    'USER_CORRECTION', 'AUTHENTICATED_USER_CORRECTION', p_corrected_value,
    'Authenticated user correction: ' || p_corrected_value::text,
    encode(digest(original_value::text, 'sha256'), 'hex'), p_corrected_value,
    p_target_record_table, p_target_record_id, actor_id, now(), actor_id
  ) returning id into result_id;
  return result_id;
end;
$$;

create function public.confirm_product_fact_from_evidence(
  p_evidence_id uuid,
  p_fact_key text,
  p_label text,
  p_subject_entity_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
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
  select * into evidence from public.business_evidence where id = p_evidence_id for update;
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
    select 1 from public.business_entities
    where id = p_subject_entity_id and tenant_id = evidence.tenant_id and business_id = evidence.business_id
  ) then
    raise exception using errcode = '23514', message = 'Fact subject entity does not belong to this business.';
  end if;

  insert into public.business_facts (
    tenant_id, business_id, subject_entity_id, category, fact_key, label, statement, value,
    memory_state, review_status, evidence_quality, confidence, confidence_basis,
    verification_method, primary_evidence_id, confirmed_at, confirmed_by, origin, created_by, updated_by
  ) values (
    evidence.tenant_id, evidence.business_id, p_subject_entity_id, evidence.claim_category,
    lower(btrim(p_fact_key)), btrim(p_label), evidence.asserted_statement, evidence.asserted_value,
    'FACT', 'APPROVED', 'OBSERVATIONAL', 0.90,
    case when resolved_authority = 'VERIFIED' then 'Claim-specific verified evidence.' else 'Authenticated user-confirmed correction.' end,
    resolved_authority::text, p_evidence_id, now(), actor_id, 'PRODUCT_BRAIN_CONFIRMATION', actor_id, actor_id
  ) returning id into result_id;

  insert into public.business_fact_evidence (business_fact_id, evidence_id, tenant_id, business_id, relationship)
  values (result_id, p_evidence_id, evidence.tenant_id, evidence.business_id, 'SUPPORTS');
  return result_id;
end;
$$;

create function public.set_business_directive(
  p_business_id uuid,
  p_directive_type public.product_directive_type,
  p_statement text,
  p_value jsonb default '{}'::jsonb,
  p_priority smallint default 3
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_id uuid := auth.uid();
  target_tenant_id uuid;
  result_id uuid;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to set a directive.';
  end if;
  select tenant_id into target_tenant_id from public.businesses where id = p_business_id;
  if target_tenant_id is null or not public.can_manage_business_context(target_tenant_id, p_business_id) then
    raise exception using errcode = '42501', message = 'Only a business owner or admin may set a directive.';
  end if;
  insert into public.business_directives (
    tenant_id, business_id, directive_type, statement, value, priority, created_by, reviewed_by, reviewed_at
  ) values (
    target_tenant_id, p_business_id, p_directive_type, btrim(p_statement), coalesce(p_value, '{}'::jsonb),
    p_priority, actor_id, actor_id, now()
  ) returning id into result_id;
  return result_id;
end;
$$;

-- Extraction can stage untrusted candidates only. The function derives tenant
-- scope from the canonical ingestion item and has no path to facts or directives.
create function public.start_product_brain_ingestion(
  p_business_id uuid,
  p_source_kind text,
  p_metadata jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_id uuid := auth.uid();
  target_tenant_id uuid;
  result_id uuid;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to start ingestion.';
  end if;
  select tenant_id into target_tenant_id from public.businesses where id = p_business_id;
  if target_tenant_id is null or not public.has_business_role(
    target_tenant_id, p_business_id, array['owner', 'admin', 'editor']::public.tenant_role[]
  ) then
    raise exception using errcode = '42501', message = 'A business editor, admin, or owner is required to start ingestion.';
  end if;
  if char_length(btrim(coalesce(p_source_kind, ''))) not between 1 and 120 then
    raise exception using errcode = '22023', message = 'A bounded source kind is required.';
  end if;
  if p_metadata is null or jsonb_typeof(p_metadata) <> 'object'
     or p_metadata ? 'raw_html' or p_metadata ? 'raw_body' then
    raise exception using errcode = '22023', message = 'Ingestion metadata must be object-shaped and cannot retain raw content.';
  end if;

  insert into public.ingestion_runs (
    tenant_id, business_id, source_kind, status, requested_by, requested_at, started_at, metadata
  ) values (
    target_tenant_id, p_business_id, upper(btrim(p_source_kind)), 'RUNNING', actor_id, now(), now(), p_metadata
  ) returning id into result_id;
  return result_id;
end;
$$;

create function public.record_product_brain_ingestion_item(
  p_ingestion_run_id uuid,
  p_source_url text,
  p_content_hash text,
  p_page_kind text,
  p_fetched_at timestamptz,
  p_source_version_id uuid default null,
  p_metadata jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_id uuid := auth.uid();
  run_record public.ingestion_runs%rowtype;
  existing_id uuid;
  source_tenant_id uuid;
  source_business_id uuid;
  source_scope public.knowledge_scope;
  result_id uuid;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to record ingestion.';
  end if;
  select * into run_record from public.ingestion_runs where id = p_ingestion_run_id for update;
  if not found or not public.has_business_role(
    run_record.tenant_id, run_record.business_id, array['owner', 'admin', 'editor']::public.tenant_role[]
  ) then
    raise exception using errcode = '42501', message = 'The ingestion run is not available to this actor.';
  end if;
  if run_record.status <> 'RUNNING'::public.product_ingestion_status then
    raise exception using errcode = '22023', message = 'Only a running ingestion can receive items.';
  end if;
  if p_source_url is null or p_source_url !~ '^https://' then
    raise exception using errcode = '22023', message = 'Ingestion items require an HTTPS source URL.';
  end if;
  if p_content_hash is null or p_content_hash !~ '^[a-f0-9]{64}$' then
    raise exception using errcode = '22023', message = 'Ingestion items require a SHA-256 content hash.';
  end if;
  if p_metadata is null or jsonb_typeof(p_metadata) <> 'object'
     or p_metadata ? 'raw_html' or p_metadata ? 'raw_body' then
    raise exception using errcode = '22023', message = 'Ingestion metadata must be object-shaped and cannot retain raw content.';
  end if;

  if p_source_version_id is not null then
    select source.tenant_id, source.business_id, source.scope
    into source_tenant_id, source_business_id, source_scope
    from public.source_versions version
    join public.sources source on source.id = version.source_id
    where version.id = p_source_version_id;
    if source_scope is distinct from 'BUSINESS'::public.knowledge_scope
       or source_tenant_id is distinct from run_record.tenant_id
       or source_business_id is distinct from run_record.business_id then
      raise exception using errcode = '23514', message = 'Ingestion source version must belong to the same business.';
    end if;
  end if;

  select id into existing_id
  from public.ingestion_items
  where tenant_id = run_record.tenant_id
    and business_id = run_record.business_id
    and source_url = p_source_url
    and content_hash = p_content_hash
    and superseded_at is null
  order by created_at desc
  limit 1;
  if existing_id is not null then
    return existing_id;
  end if;

  update public.ingestion_items
  set superseded_at = now()
  where tenant_id = run_record.tenant_id
    and business_id = run_record.business_id
    and source_url = p_source_url
    and content_hash is distinct from p_content_hash
    and superseded_at is null;

  insert into public.ingestion_items (
    tenant_id, business_id, ingestion_run_id, source_url, source_version_id,
    content_hash, page_kind, fetched_at, metadata
  ) values (
    run_record.tenant_id, run_record.business_id, run_record.id, p_source_url,
    p_source_version_id, p_content_hash, nullif(upper(btrim(coalesce(p_page_kind, ''))), ''),
    coalesce(p_fetched_at, now()), p_metadata
  ) returning id into result_id;
  return result_id;
end;
$$;

create function public.finish_product_brain_ingestion(
  p_ingestion_run_id uuid,
  p_status public.product_ingestion_status,
  p_error_code text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_id uuid := auth.uid();
  run_record public.ingestion_runs%rowtype;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to finish ingestion.';
  end if;
  select * into run_record from public.ingestion_runs where id = p_ingestion_run_id for update;
  if not found or not public.has_business_role(
    run_record.tenant_id, run_record.business_id, array['owner', 'admin', 'editor']::public.tenant_role[]
  ) then
    raise exception using errcode = '42501', message = 'The ingestion run is not available to this actor.';
  end if;
  if p_status not in (
    'SUCCEEDED'::public.product_ingestion_status,
    'FAILED'::public.product_ingestion_status,
    'CANCELLED'::public.product_ingestion_status
  ) then
    raise exception using errcode = '22023', message = 'Ingestion can finish only as SUCCEEDED, FAILED, or CANCELLED.';
  end if;
  update public.ingestion_runs
  set status = p_status, completed_at = now(), error_code = nullif(btrim(coalesce(p_error_code, '')), '')
  where id = run_record.id;
  return run_record.id;
end;
$$;

create function public.stage_product_brain_extraction_candidate(
  p_ingestion_item_id uuid,
  p_candidate_type text,
  p_payload jsonb,
  p_confidence numeric,
  p_prompt_injection_flags jsonb default '[]'::jsonb,
  p_source_locator text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_id uuid := auth.uid();
  item public.ingestion_items%rowtype;
  result_id uuid;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to stage extraction output.';
  end if;
  select * into item from public.ingestion_items where id = p_ingestion_item_id;
  if not found or not public.has_business_role(
    item.tenant_id, item.business_id, array['owner', 'admin', 'editor']::public.tenant_role[]
  ) then
    raise exception using errcode = '42501', message = 'The ingestion item is not available to this actor.';
  end if;
  if upper(btrim(p_candidate_type)) in ('DIRECTIVE', 'APPROVAL', 'AUTHORITY', 'RIGHTS') then
    raise exception using errcode = '22023', message = 'Extraction cannot stage control-plane or authority candidates.';
  end if;
  insert into public.extraction_candidates (
    tenant_id, business_id, ingestion_item_id, candidate_type, payload, confidence,
    prompt_injection_flags, source_locator
  ) values (
    item.tenant_id, item.business_id, p_ingestion_item_id, btrim(p_candidate_type), p_payload,
    p_confidence, coalesce(p_prompt_injection_flags, '[]'::jsonb), p_source_locator
  ) returning id into result_id;
  return result_id;
end;
$$;

create function public.review_product_brain_candidate(
  p_candidate_id uuid,
  p_disposition text,
  p_corrected_value jsonb default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_id uuid := auth.uid();
  candidate public.extraction_candidates%rowtype;
  normalized_disposition text := upper(btrim(coalesce(p_disposition, '')));
  correction_id uuid;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to review a candidate.';
  end if;
  select * into candidate from public.extraction_candidates where id = p_candidate_id for update;
  if not found or not public.has_business_role(
    candidate.tenant_id, candidate.business_id, array['owner', 'admin', 'editor']::public.tenant_role[]
  ) then
    raise exception using errcode = '42501', message = 'A business editor, admin, or owner is required to review a candidate.';
  end if;

  if normalized_disposition = 'CONFIRM' then
    update public.extraction_candidates
    set status = 'CONFIRMED', reviewed_by = actor_id, reviewed_at = now(), correction_evidence_id = null
    where id = candidate.id;
  elsif normalized_disposition = 'CORRECT' then
    if p_corrected_value is null or jsonb_typeof(p_corrected_value) <> 'object' then
      raise exception using errcode = '22023', message = 'Correcting a candidate requires an object-shaped corrected value.';
    end if;
    correction_id := public.record_user_correction_evidence(
      candidate.business_id,
      'extraction_candidates',
      candidate.id,
      coalesce(nullif(btrim(candidate.payload ->> 'claim_category'), ''), candidate.candidate_type),
      p_corrected_value
    );
    update public.extraction_candidates
    set status = 'CORRECTED', reviewed_by = actor_id, reviewed_at = now(), correction_evidence_id = correction_id
    where id = candidate.id;
  elsif normalized_disposition = 'REJECT' then
    update public.extraction_candidates
    set status = 'REJECTED', reviewed_by = actor_id, reviewed_at = now(), correction_evidence_id = null
    where id = candidate.id;
  elsif normalized_disposition = 'LEAVE_UNKNOWN' then
    insert into public.business_unknowns (
      tenant_id, business_id, category, question, importance, blocks_decisions, status, created_by, updated_by
    ) values (
      candidate.tenant_id, candidate.business_id, candidate.candidate_type,
      coalesce(
        nullif(btrim(candidate.payload ->> 'unknown_question'), ''),
        'Verify or research candidate: ' || candidate.candidate_type
      ),
      2, false, 'OPEN', actor_id, actor_id
    );
    update public.extraction_candidates
    set status = 'DEFERRED', reviewed_by = actor_id, reviewed_at = now(), correction_evidence_id = null
    where id = candidate.id;
  else
    raise exception using errcode = '22023', message = 'Candidate disposition must be CONFIRM, CORRECT, REJECT, or LEAVE_UNKNOWN.';
  end if;
  return candidate.id;
end;
$$;

-- Canonical retrieval packet for the trusted server builder. The function is
-- SECURITY INVOKER: RLS still applies, and caller-supplied rows or release flags
-- are never accepted as arguments.
create function public.load_product_brain_context(
  p_business_id uuid,
  p_task text,
  p_query text,
  p_problem_type text default null,
  p_record_limit integer default 100
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public, pg_temp
as $$
declare
  actor_id uuid := auth.uid();
  target_tenant_id uuid;
  search_text text := btrim(concat_ws(' ', p_task, p_query, p_problem_type));
  search_query tsquery;
  bounded_limit integer := greatest(25, least(coalesce(p_record_limit, 100), 200));
  active_release public.professional_brain_releases%rowtype;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to build Product context.';
  end if;
  if char_length(btrim(coalesce(p_task, ''))) = 0 or char_length(btrim(coalesce(p_query, ''))) = 0 then
    raise exception using errcode = '22023', message = 'A task and query are required to build Product context.';
  end if;
  select tenant_id into target_tenant_id from public.businesses where id = p_business_id;
  if target_tenant_id is null or not public.is_business_member(target_tenant_id, p_business_id) then
    raise exception using errcode = '42501', message = 'The selected business is not available to this actor.';
  end if;

  search_query := websearch_to_tsquery('simple', search_text);
  select * into active_release
  from public.professional_brain_releases release
  where release.review_status = 'APPROVED'::public.review_status
    and release.rights_status not in ('UNKNOWN'::public.rights_status, 'RESTRICTED'::public.rights_status)
    and (release.expires_at is null or release.expires_at > now())
  order by release.released_at desc nulls last, release.created_at desc, release.id
  limit 1;

  return jsonb_build_object(
    'tenant_id', target_tenant_id,
    'business_id', p_business_id,
    'facts', coalesce((
      select jsonb_agg(to_jsonb(selected_fact) order by selected_fact.importance_rank desc, selected_fact.relevance_rank desc, selected_fact.record_id)
      from (
        select
          fact.id as record_id,
          fact.tenant_id,
          fact.business_id,
          fact.fact_key as key,
          fact.memory_state as state,
          fact.value,
          fact.statement as text,
          case fact.verification_method
            when 'VERIFIED' then 'VERIFIED_FIRST_PARTY'
            when 'USER_CONFIRMED' then 'VERIFIED_LOCAL'
            else 'UNQUALIFIED'
          end as authority,
          'CONFIRMED'::text as review_status,
          fact.importance,
          case
            when fact.expires_at is not null and fact.expires_at <= now() then 'STALE'
            when fact.valid_until is not null and fact.valid_until <= now() then 'STALE'
            else 'CURRENT'
          end as freshness,
          fact.subject_entity_id,
          case fact.importance when 'CRITICAL' then 4 when 'HIGH' then 3 when 'NORMAL' then 2 else 1 end as importance_rank,
          case when search_text <> '' and fact.search_document @@ search_query
            then ts_rank_cd(fact.search_document, search_query) else 0 end as relevance_rank,
          coalesce((
            select jsonb_agg(link.evidence_id order by link.evidence_id)
            from public.business_fact_evidence link
            where link.business_fact_id = fact.id
          ), case when fact.primary_evidence_id is null then '[]'::jsonb else jsonb_build_array(fact.primary_evidence_id) end) as evidence_item_ids
        from public.business_facts fact
        where fact.tenant_id = target_tenant_id
          and fact.business_id = p_business_id
          and fact.review_status = 'APPROVED'::public.review_status
          and fact.archived_at is null
          and (
            fact.importance = 'CRITICAL'
            or (search_text <> '' and fact.search_document @@ search_query)
            or exists (
              select 1 from public.business_facts conflicting
              where conflicting.tenant_id = fact.tenant_id
                and conflicting.business_id = fact.business_id
                and conflicting.fact_key = fact.fact_key
                and conflicting.id <> fact.id
                and conflicting.review_status = 'APPROVED'::public.review_status
                and conflicting.archived_at is null
                and conflicting.value is distinct from fact.value
            )
          )
        order by importance_rank desc, relevance_rank desc, fact.id
        limit bounded_limit
      ) selected_fact
    ), '[]'::jsonb),
    'hypotheses', coalesce((
      select jsonb_agg(to_jsonb(selected_hypothesis) order by selected_hypothesis.relevance_rank desc, selected_hypothesis.record_id)
      from (
        select
          hypothesis.id as record_id,
          hypothesis.tenant_id,
          hypothesis.business_id,
          hypothesis.label as key,
          'HYPOTHESIS'::text as state,
          jsonb_build_object('statement', hypothesis.statement, 'rationale', hypothesis.rationale) as value,
          hypothesis.statement as text,
          'LOCAL_OBSERVATION'::text as authority,
          hypothesis.review_status,
          hypothesis.importance,
          hypothesis.subject_entity_id,
          case when search_text <> '' and hypothesis.search_document @@ search_query
            then ts_rank_cd(hypothesis.search_document, search_query) else 0 end as relevance_rank,
          case when hypothesis.source_version_id is null then '[]'::jsonb else jsonb_build_array(hypothesis.source_version_id) end as evidence_item_ids
        from public.business_hypotheses hypothesis
        where hypothesis.tenant_id = target_tenant_id
          and hypothesis.business_id = p_business_id
          and hypothesis.archived_at is null
          and search_text <> ''
          and hypothesis.search_document @@ search_query
        order by relevance_rank desc, hypothesis.id
        limit bounded_limit
      ) selected_hypothesis
    ), '[]'::jsonb),
    'directives', coalesce((
      select jsonb_agg(jsonb_build_object(
        'record_id', directive.id,
        'tenant_id', directive.tenant_id,
        'business_id', directive.business_id,
        'key', directive.directive_type,
        'state', 'DIRECTIVE',
        'directive_type', directive.directive_type,
        'value', jsonb_build_object('statement', directive.statement, 'value', directive.value),
        'importance', case directive.priority when 4 then 'CRITICAL' when 3 then 'HIGH' when 2 then 'MEDIUM' else 'LOW' end,
        'blocking', directive.directive_type in ('CONSTRAINT', 'PROHIBITION', 'BUDGET_POLICY', 'APPROVAL_POLICY')
      ) order by directive.priority desc, directive.id)
      from public.business_directives directive
      where directive.tenant_id = target_tenant_id
        and directive.business_id = p_business_id
        and directive.active
        and directive.archived_at is null
    ), '[]'::jsonb),
    'unknowns', coalesce((
      select jsonb_agg(to_jsonb(selected_unknown) order by selected_unknown.blocking desc, selected_unknown.importance_rank desc, selected_unknown.relevance_rank desc, selected_unknown.record_id)
      from (
        select
          unknown_record.id as record_id,
          unknown_record.tenant_id,
          unknown_record.business_id,
          unknown_record.category as key,
          'UNKNOWN'::text as state,
          unknown_record.question as value,
          unknown_record.question,
          unknown_record.status,
          case unknown_record.importance when 4 then 'CRITICAL' when 3 then 'HIGH' when 2 then 'MEDIUM' else 'LOW' end as importance,
          unknown_record.importance as importance_rank,
          (unknown_record.blocks_decisions or unknown_record.importance >= 3) as blocking,
          unknown_record.blocks_decisions,
          unknown_record.archived_at,
          unknown_record.resolved_by_fact_id is not null as resolved,
          case when search_text <> '' and unknown_record.search_document @@ search_query
            then ts_rank_cd(unknown_record.search_document, search_query) else 0 end as relevance_rank
        from public.business_unknowns unknown_record
        where unknown_record.tenant_id = target_tenant_id
          and unknown_record.business_id = p_business_id
          and unknown_record.status in (
            'OPEN'::public.product_unknown_status,
            'IN_RESEARCH'::public.product_unknown_status,
            'DEFERRED'::public.product_unknown_status
          )
          and unknown_record.archived_at is null
          and (
            unknown_record.blocks_decisions
            or unknown_record.importance >= 3
            or (search_text <> '' and unknown_record.search_document @@ search_query)
          )
        order by blocking desc, importance_rank desc, relevance_rank desc, unknown_record.id
        limit bounded_limit
      ) selected_unknown
    ), '[]'::jsonb),
    'decisions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'record_id', memory.entity_id,
        'tenant_id', memory.tenant_id,
        'business_id', memory.business_id,
        'key', memory.title,
        'state', 'DECISION',
        'value', memory.body,
        'text', memory.body,
        'freshness', case when memory.expires_at is not null and memory.expires_at <= now() then 'STALE' else 'CURRENT' end
      ) order by memory.authoritative_updated_at desc, memory.entity_id)
      from public.memory_records memory
      where memory.entity_table = 'decision_records'
        and memory.scope = 'BUSINESS'::public.knowledge_scope
        and memory.tenant_id = target_tenant_id
        and memory.business_id = p_business_id
        and memory.review_status = 'APPROVED'::public.review_status
        and memory.archived_at is null
        and search_text <> ''
        and memory.search_document @@ search_query
      limit bounded_limit
    ), '[]'::jsonb),
    'conflicts', '[]'::jsonb,
    'optional', '[]'::jsonb,
    'evidenceItems', coalesce((
      select jsonb_agg(jsonb_build_object(
        'evidence_item_id', evidence.id,
        'tenant_id', evidence.tenant_id,
        'business_id', evidence.business_id,
        'evidence_kind', evidence.evidence_kind,
        'evidence_status', 'REVIEWED',
        'qualified', true,
        'rights_allowed', true,
        'stale', evidence.expires_at is not null and evidence.expires_at <= now(),
        'source_version_id', evidence.source_version_id,
        'reviewer_id', evidence.reviewer_id,
        'reviewed_at', evidence.reviewed_at
      ) order by evidence.id)
      from public.business_evidence evidence
      where evidence.tenant_id = target_tenant_id
        and evidence.business_id = p_business_id
      limit bounded_limit * 2
    ), '[]'::jsonb) || coalesce((
      select jsonb_agg(jsonb_build_object(
        'evidence_item_id', claim_evidence.id,
        'tenant_id', null,
        'business_id', null,
        'scope', 'GLOBAL',
        'evidence_status', 'QUALIFIED',
        'qualified', true,
        'rights_allowed', true,
        'stale', source.rights_expires_at is not null and source.rights_expires_at <= now(),
        'source_id', source.id,
        'source_version_id', claim_evidence.source_version_id,
        'rights_status', source.rights_status
      ) order by claim_evidence.id)
      from public.claim_evidence claim_evidence
      join public.claims claim on claim.id = claim_evidence.claim_id
      left join public.source_versions source_version on source_version.id = claim_evidence.source_version_id
      join public.sources source on source.id = coalesce(claim_evidence.source_id, source_version.source_id)
      join public.memory_records memory
        on memory.entity_table = 'claims' and memory.entity_id = claim.id
      where active_release.id is not null
        and claim.professional_release_id = active_release.id
        and claim.scope = 'GLOBAL'::public.knowledge_scope
        and claim.review_status = 'APPROVED'::public.review_status
        and memory.search_document @@ search_query
        and source.scope = 'GLOBAL'::public.knowledge_scope
        and source.review_status = 'APPROVED'::public.review_status
        and source.rights_status not in ('UNKNOWN'::public.rights_status, 'RESTRICTED'::public.rights_status)
        and (source.rights_expires_at is null or source.rights_expires_at > now())
    ), '[]'::jsonb),
    'professional', jsonb_build_object(
      'release', case when active_release.id is null then null else jsonb_build_object(
        'release_id', active_release.id,
        'status', 'APPROVED',
        'rights_allowed', true,
        'contract_version', active_release.contract_version,
        'contract_hash', active_release.contract_hash,
        'released_at', active_release.released_at,
        'expires_at', active_release.expires_at
      ) end,
      'rights', coalesce((
        select jsonb_agg(jsonb_build_object(
          'record_id', claim.id,
          'runtime_use', true,
          'status', 'APPROVED_RUNTIME_USE'
        ) order by claim.id)
        from public.claims claim
        join public.memory_records memory
          on memory.entity_table = 'claims' and memory.entity_id = claim.id
        where active_release.id is not null
          and claim.professional_release_id = active_release.id
          and claim.scope = 'GLOBAL'::public.knowledge_scope
          and claim.review_status = 'APPROVED'::public.review_status
          and memory.search_document @@ search_query
          and exists (
            select 1
            from public.claim_evidence claim_evidence
            left join public.source_versions source_version on source_version.id = claim_evidence.source_version_id
            join public.sources source on source.id = coalesce(claim_evidence.source_id, source_version.source_id)
            where claim_evidence.claim_id = claim.id
              and source.scope = 'GLOBAL'::public.knowledge_scope
              and source.review_status = 'APPROVED'::public.review_status
              and source.rights_status not in ('UNKNOWN'::public.rights_status, 'RESTRICTED'::public.rights_status)
              and (source.rights_expires_at is null or source.rights_expires_at > now())
          )
        limit bounded_limit
      ), '[]'::jsonb),
      'records', coalesce((
        select jsonb_agg(to_jsonb(selected_professional) order by selected_professional.relevance_rank desc, selected_professional.record_id)
        from (
          select
            claim.id as record_id,
            null::uuid as tenant_id,
            null::uuid as business_id,
            'GLOBAL'::text as scope,
            memory.title as key,
            claim.memory_state as state,
            claim.statement as value,
            claim.statement as text,
            'QUALIFIED'::text as qualification_status,
            case when exists (
              select 1 from public.claim_relationships relationship
              where relationship.relationship = 'CONTRADICTS'::public.evidence_relationship
                and (relationship.claim_id = claim.id or relationship.related_claim_id = claim.id)
            ) then 'CONTRADICTED' else 'CLEAR' end as contradiction_status,
            ts_rank_cd(memory.search_document, search_query) as relevance_rank,
            coalesce((
              select jsonb_agg(claim_evidence.id order by claim_evidence.id)
              from public.claim_evidence claim_evidence
              left join public.source_versions source_version on source_version.id = claim_evidence.source_version_id
              join public.sources source on source.id = coalesce(claim_evidence.source_id, source_version.source_id)
              where claim_evidence.claim_id = claim.id
                and source.scope = 'GLOBAL'::public.knowledge_scope
                and source.review_status = 'APPROVED'::public.review_status
                and source.rights_status not in ('UNKNOWN'::public.rights_status, 'RESTRICTED'::public.rights_status)
                and (source.rights_expires_at is null or source.rights_expires_at > now())
            ), '[]'::jsonb) as evidence_item_ids
          from public.claims claim
          join public.memory_records memory
            on memory.entity_table = 'claims' and memory.entity_id = claim.id
          where active_release.id is not null
            and claim.professional_release_id = active_release.id
            and claim.scope = 'GLOBAL'::public.knowledge_scope
            and claim.review_status = 'APPROVED'::public.review_status
            and claim.archived_at is null
            and memory.search_document @@ search_query
            and exists (
              select 1
              from public.claim_evidence claim_evidence
              left join public.source_versions source_version on source_version.id = claim_evidence.source_version_id
              join public.sources source on source.id = coalesce(claim_evidence.source_id, source_version.source_id)
              where claim_evidence.claim_id = claim.id
                and source.scope = 'GLOBAL'::public.knowledge_scope
                and source.review_status = 'APPROVED'::public.review_status
                and source.rights_status not in ('UNKNOWN'::public.rights_status, 'RESTRICTED'::public.rights_status)
                and (source.rights_expires_at is null or source.rights_expires_at > now())
            )
          order by relevance_rank desc, claim.id
          limit bounded_limit
        ) selected_professional
      ), '[]'::jsonb)
    )
  );
end;
$$;

create function public.load_product_confirmation_records(p_business_id uuid)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public, pg_temp
as $$
declare
  actor_id uuid := auth.uid();
  target_tenant_id uuid;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to load Product review.';
  end if;
  select tenant_id into target_tenant_id from public.businesses where id = p_business_id;
  if target_tenant_id is null or not public.is_business_member(target_tenant_id, p_business_id) then
    raise exception using errcode = '42501', message = 'The selected business is not available to this actor.';
  end if;

  return coalesce((
    select jsonb_agg(record order by record ->> 'id')
    from (
      select jsonb_build_object(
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
      order by fact.updated_at desc
      limit 50
    ) known
  ), '[]'::jsonb) || coalesce((
    select jsonb_agg(record order by record ->> 'id')
    from (
      select jsonb_build_object(
        'id', hypothesis.id,
        'kind', 'HYPOTHESIS',
        'title', hypothesis.label,
        'value', jsonb_build_object('statement', hypothesis.statement, 'rationale', hypothesis.rationale),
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
      ) as record
      from public.business_hypotheses hypothesis
      where hypothesis.tenant_id = target_tenant_id
        and hypothesis.business_id = p_business_id
        and hypothesis.archived_at is null
      order by hypothesis.updated_at desc
      limit 50
    ) inferred
  ), '[]'::jsonb) || coalesce((
    select jsonb_agg(record order by record ->> 'id')
    from (
      select jsonb_build_object(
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
      ) as record
      from public.business_unknowns unknown_record
      where unknown_record.tenant_id = target_tenant_id
        and unknown_record.business_id = p_business_id
        and unknown_record.status in (
          'OPEN'::public.product_unknown_status,
          'IN_RESEARCH'::public.product_unknown_status,
          'DEFERRED'::public.product_unknown_status
        )
        and unknown_record.archived_at is null
      order by unknown_record.blocks_decisions desc, unknown_record.importance desc, unknown_record.updated_at desc
      limit 50
    ) needed
  ), '[]'::jsonb) || coalesce((
    select jsonb_agg(record order by record ->> 'id')
    from (
      select jsonb_build_object(
        'id', candidate.id,
        'kind', 'EXTRACTION_CANDIDATE',
        'title', candidate.candidate_type || ': ' || left(coalesce(candidate.payload ->> 'value', candidate.payload::text), 180),
        'value', candidate.payload,
        'reviewStatus', case candidate.status
          when 'REJECTED'::public.extraction_candidate_status then 'REJECTED'
          when 'ARCHIVED'::public.extraction_candidate_status then 'ARCHIVED'
          else 'PENDING_REVIEW'
        end,
        'consequence', case when candidate.candidate_type in ('PRICING', 'OFFER', 'FUNNEL_CLAIM') then 0.9 else 0.5 end,
        'sourceWeakness', 1.0,
        'uncertainty', 1 - candidate.confidence,
        'conflict', false,
        'decisionRelevance', case when candidate.candidate_type in ('PRICING', 'OFFER', 'FUNNEL_CLAIM') then 0.8 else 0.5 end,
        'blocking', false,
        'archivedAt', null
      ) as record
      from public.extraction_candidates candidate
      where candidate.tenant_id = target_tenant_id
        and candidate.business_id = p_business_id
        and candidate.status = 'PENDING'::public.extraction_candidate_status
      order by candidate.created_at desc
      limit 50
    ) candidates
  ), '[]'::jsonb);
end;
$$;

create function public.load_product_website_versions(p_business_id uuid)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public, pg_temp
as $$
declare
  actor_id uuid := auth.uid();
  target_tenant_id uuid;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to load website versions.';
  end if;
  select tenant_id into target_tenant_id from public.businesses where id = p_business_id;
  if target_tenant_id is null or not public.is_business_member(target_tenant_id, p_business_id) then
    raise exception using errcode = '42501', message = 'The selected business is not available to this actor.';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'source_version_id', item.id,
      'canonical_locator', item.source_url,
      'content_hash', item.content_hash,
      'created_at', item.created_at,
      'superseded_at', item.superseded_at,
      'body_stored', false,
      'raw_html_retained', false
    ) order by item.created_at, item.id)
    from public.ingestion_items item
    where item.tenant_id = target_tenant_id
      and item.business_id = p_business_id
      and item.source_url is not null
      and item.content_hash is not null
  ), '[]'::jsonb);
end;
$$;

-- RLS: all private rows require the composite tenant/business membership.
alter table public.business_memberships enable row level security;
alter table public.business_entities enable row level security;
alter table public.business_unknowns enable row level security;
alter table public.business_directives enable row level security;
alter table public.ingestion_runs enable row level security;
alter table public.ingestion_items enable row level security;
alter table public.extraction_candidates enable row level security;
alter table public.business_evidence enable row level security;
alter table public.business_fact_evidence enable row level security;
alter table public.professional_brain_releases enable row level security;

create policy "business_memberships_select_scoped" on public.business_memberships for select to authenticated
using (
  user_id = (select auth.uid())
  or public.has_business_role(tenant_id, business_id, array['owner', 'admin']::public.tenant_role[])
);
create policy "business_entities_select_scoped" on public.business_entities for select to authenticated
using (public.is_business_member(tenant_id, business_id));
create policy "business_unknowns_select_scoped" on public.business_unknowns for select to authenticated
using (public.can_read_business_context(tenant_id, business_id, 'APPROVED', archived_at));
create policy "business_directives_select_scoped" on public.business_directives for select to authenticated
using (public.is_business_member(tenant_id, business_id) and archived_at is null);
create policy "ingestion_runs_select_scoped" on public.ingestion_runs for select to authenticated
using (public.is_business_member(tenant_id, business_id));
create policy "ingestion_items_select_scoped" on public.ingestion_items for select to authenticated
using (public.is_business_member(tenant_id, business_id));
create policy "extraction_candidates_select_scoped" on public.extraction_candidates for select to authenticated
using (public.is_business_member(tenant_id, business_id));
create policy "business_evidence_select_scoped" on public.business_evidence for select to authenticated
using (public.is_business_member(tenant_id, business_id));
create policy "business_fact_evidence_select_scoped" on public.business_fact_evidence for select to authenticated
using (public.is_business_member(tenant_id, business_id));
create policy "professional_releases_select_approved" on public.professional_brain_releases for select to authenticated
using (
  review_status = 'APPROVED'::public.review_status
  and rights_status not in ('UNKNOWN'::public.rights_status, 'RESTRICTED'::public.rights_status)
  and (expires_at is null or expires_at > now())
);

-- Existing Product Brain source tables become business-aware. Global Professional
-- records remain global but must bind a released global claim to a canonical release.
drop policy if exists "businesses_select_members" on public.businesses;
create policy "businesses_select_members" on public.businesses for select to authenticated
using (public.is_business_member(tenant_id, id));
drop policy if exists "businesses_update_managers" on public.businesses;
create policy "businesses_update_managers" on public.businesses for update to authenticated
using (public.can_manage_business_context(tenant_id, id))
with check (public.can_manage_business_context(tenant_id, id));

drop policy if exists "sources_select_authorized" on public.sources;
create policy "sources_select_authorized" on public.sources for select to authenticated
using (
  public.can_read_scoped_context(scope, tenant_id, business_id, review_status, archived_at)
  or public.can_read_own_scoped_draft(scope, tenant_id, business_id, created_by, review_status)
);
drop policy if exists "sources_insert_authorized" on public.sources;
create policy "sources_insert_authorized" on public.sources for insert to authenticated
with check (
  scope <> 'GLOBAL'::public.knowledge_scope
  and created_by = (select auth.uid())
  and (
    public.can_manage_scoped_context(scope, tenant_id, business_id)
    or public.can_edit_own_scoped_draft(scope, tenant_id, business_id, created_by, review_status)
  )
);
drop policy if exists "sources_update_authorized" on public.sources;
create policy "sources_update_authorized" on public.sources for update to authenticated
using (
  public.can_manage_scoped_context(scope, tenant_id, business_id)
  or public.can_edit_own_scoped_draft(scope, tenant_id, business_id, created_by, review_status)
)
with check (
  scope <> 'GLOBAL'::public.knowledge_scope
  and (
    public.can_manage_scoped_context(scope, tenant_id, business_id)
    or public.can_edit_own_scoped_draft(scope, tenant_id, business_id, created_by, review_status)
    or (
      scope <> 'BUSINESS'::public.knowledge_scope
      and public.can_submit_own_memory_draft(tenant_id, scope, created_by, review_status)
    )
  )
);
drop policy if exists "claims_select_authorized" on public.claims;
create policy "claims_select_authorized" on public.claims for select to authenticated
using (
  (
    scope <> 'GLOBAL'::public.knowledge_scope
    and public.can_read_scoped_context(scope, tenant_id, business_id, review_status, archived_at)
  )
  or (
    scope = 'GLOBAL'::public.knowledge_scope
    and review_status = 'APPROVED'::public.review_status
    and exists (
      select 1 from public.professional_brain_releases release
      where release.id = claims.professional_release_id
        and release.review_status = 'APPROVED'::public.review_status
        and release.rights_status not in ('UNKNOWN'::public.rights_status, 'RESTRICTED'::public.rights_status)
        and (release.expires_at is null or release.expires_at > now())
    )
  )
  or public.can_read_own_scoped_draft(scope, tenant_id, business_id, created_by, review_status)
);
drop policy if exists "claims_insert_authorized" on public.claims;
create policy "claims_insert_authorized" on public.claims for insert to authenticated
with check (
  scope <> 'GLOBAL'::public.knowledge_scope
  and created_by = (select auth.uid())
  and (
    public.can_manage_scoped_context(scope, tenant_id, business_id)
    or public.can_edit_own_scoped_draft(scope, tenant_id, business_id, created_by, review_status)
  )
);
drop policy if exists "claims_update_authorized" on public.claims;
create policy "claims_update_authorized" on public.claims for update to authenticated
using (
  public.can_manage_scoped_context(scope, tenant_id, business_id)
  or public.can_edit_own_scoped_draft(scope, tenant_id, business_id, created_by, review_status)
)
with check (
  scope <> 'GLOBAL'::public.knowledge_scope
  and (
    public.can_manage_scoped_context(scope, tenant_id, business_id)
    or public.can_edit_own_scoped_draft(scope, tenant_id, business_id, created_by, review_status)
    or (
      scope <> 'BUSINESS'::public.knowledge_scope
      and public.can_submit_own_memory_draft(tenant_id, scope, created_by, review_status)
    )
  )
);
drop policy if exists "playbooks_select_authorized" on public.playbooks;
create policy "playbooks_select_authorized" on public.playbooks for select to authenticated
using (
  (
    scope <> 'GLOBAL'::public.knowledge_scope
    and public.can_read_scoped_context(scope, tenant_id, business_id, review_status, archived_at)
  )
  or (
    scope = 'GLOBAL'::public.knowledge_scope
    and review_status = 'APPROVED'::public.review_status
    and archived_at is null
    and exists (
      select 1 from public.professional_brain_releases release
      where release.id = playbooks.professional_release_id
        and release.review_status = 'APPROVED'::public.review_status
        and release.rights_status not in ('UNKNOWN'::public.rights_status, 'RESTRICTED'::public.rights_status)
        and (release.expires_at is null or release.expires_at > now())
    )
  )
  or public.can_read_own_scoped_draft(scope, tenant_id, business_id, created_by, review_status)
);
drop policy if exists "lessons_select_authorized" on public.lessons;
create policy "lessons_select_authorized" on public.lessons for select to authenticated
using (
  (
    scope <> 'GLOBAL'::public.knowledge_scope
    and public.can_read_scoped_context(scope, tenant_id, business_id, review_status, archived_at)
  )
  or (
    scope = 'GLOBAL'::public.knowledge_scope
    and review_status = 'APPROVED'::public.review_status
    and archived_at is null
    and exists (
      select 1 from public.professional_brain_releases release
      where release.id = lessons.professional_release_id
        and release.review_status = 'APPROVED'::public.review_status
        and release.rights_status not in ('UNKNOWN'::public.rights_status, 'RESTRICTED'::public.rights_status)
        and (release.expires_at is null or release.expires_at > now())
    )
  )
  or public.can_read_own_scoped_draft(scope, tenant_id, business_id, created_by, review_status)
);
drop policy if exists "business_facts_select_authorized" on public.business_facts;
create policy "business_facts_select_authorized" on public.business_facts for select to authenticated
using (public.can_read_business_context(tenant_id, business_id, review_status, archived_at));
drop policy if exists "business_hypotheses_select_authorized" on public.business_hypotheses;
create policy "business_hypotheses_select_authorized" on public.business_hypotheses for select to authenticated
using (
  public.can_read_business_context(tenant_id, business_id, review_status, archived_at)
  or (
    created_by = (select auth.uid())
    and review_status in ('DRAFT'::public.review_status, 'IN_REVIEW'::public.review_status)
    and public.has_business_role(tenant_id, business_id, array['editor']::public.tenant_role[])
  )
);
drop policy if exists "business_hypotheses_insert_authorized" on public.business_hypotheses;
create policy "business_hypotheses_insert_authorized" on public.business_hypotheses for insert to authenticated
with check (
  created_by = (select auth.uid())
  and review_status = 'DRAFT'::public.review_status
  and evidence_quality = 'UNVERIFIED'::public.evidence_quality
  and public.has_business_role(tenant_id, business_id, array['owner', 'admin', 'editor']::public.tenant_role[])
);
drop policy if exists "business_hypotheses_update_authorized" on public.business_hypotheses;
create policy "business_hypotheses_update_authorized" on public.business_hypotheses for update to authenticated
using (
  public.can_manage_business_context(tenant_id, business_id)
  or (
    created_by = (select auth.uid())
    and review_status = 'DRAFT'::public.review_status
    and public.has_business_role(tenant_id, business_id, array['editor']::public.tenant_role[])
  )
)
with check (
  review_status in ('DRAFT'::public.review_status, 'IN_REVIEW'::public.review_status)
  and evidence_quality = 'UNVERIFIED'::public.evidence_quality
  and (
    public.can_manage_business_context(tenant_id, business_id)
    or (
      created_by = (select auth.uid())
      and public.has_business_role(tenant_id, business_id, array['editor']::public.tenant_role[])
    )
  )
);
drop policy if exists "decision_records_select_authorized" on public.decision_records;
create policy "decision_records_select_authorized" on public.decision_records for select to authenticated
using (
  case when business_id is null then
    public.can_read_memory('TENANT'::public.knowledge_scope, tenant_id, review_status, archived_at)
  else public.can_read_business_context(tenant_id, business_id, review_status, archived_at)
  end
);
drop policy if exists "source_versions_select_parent" on public.source_versions;
create policy "source_versions_select_parent" on public.source_versions for select to authenticated
using (exists (
  select 1 from public.sources source
  where source.id = source_versions.source_id and (
    public.can_read_scoped_context(source.scope, source.tenant_id, source.business_id, source.review_status, source.archived_at)
    or public.can_read_own_scoped_draft(
      source.scope, source.tenant_id, source.business_id, source.created_by, source.review_status
    )
 )
));
drop policy if exists "source_versions_insert_parent" on public.source_versions;
create policy "source_versions_insert_parent" on public.source_versions for insert to authenticated
with check (
  created_by = (select auth.uid())
  and exists (
    select 1 from public.sources source
    where source.id = source_versions.source_id
      and (
        public.can_manage_scoped_context(source.scope, source.tenant_id, source.business_id)
        or public.can_edit_own_scoped_draft(
          source.scope, source.tenant_id, source.business_id, source.created_by, source.review_status
        )
      )
  )
);
drop policy if exists "memory_records_select_authorized" on public.memory_records;
create policy "memory_records_select_authorized" on public.memory_records for select to authenticated
using (
  case
    when scope = 'BUSINESS'::public.knowledge_scope then
      public.can_read_business_context(tenant_id, business_id, review_status, archived_at)
    when scope = 'GLOBAL'::public.knowledge_scope then
      case entity_table
        when 'claims' then exists (
          select 1 from public.claims claim
          join public.professional_brain_releases release on release.id = claim.professional_release_id
          where claim.id = memory_records.entity_id
            and release.review_status = 'APPROVED'::public.review_status
            and release.rights_status not in ('UNKNOWN'::public.rights_status, 'RESTRICTED'::public.rights_status)
            and (release.expires_at is null or release.expires_at > now())
        )
        when 'playbooks' then exists (
          select 1 from public.playbooks playbook
          join public.professional_brain_releases release on release.id = playbook.professional_release_id
          where playbook.id = memory_records.entity_id
            and release.review_status = 'APPROVED'::public.review_status
            and release.rights_status not in ('UNKNOWN'::public.rights_status, 'RESTRICTED'::public.rights_status)
            and (release.expires_at is null or release.expires_at > now())
        )
        when 'lessons' then exists (
          select 1 from public.lessons lesson
          join public.professional_brain_releases release on release.id = lesson.professional_release_id
          where lesson.id = memory_records.entity_id
            and release.review_status = 'APPROVED'::public.review_status
            and release.rights_status not in ('UNKNOWN'::public.rights_status, 'RESTRICTED'::public.rights_status)
            and (release.expires_at is null or release.expires_at > now())
        )
        else false
      end
    else public.can_read_memory(scope, tenant_id, review_status, archived_at)
  end
  or public.can_read_own_scoped_draft(scope, tenant_id, business_id, created_by, review_status)
);

-- Direct fact/directive/evidence and staging mutation is denied. Trusted server
-- functions derive actor, scope, review, and authority from canonical storage.
revoke all on table public.business_memberships, public.business_entities, public.business_unknowns,
  public.business_directives, public.ingestion_runs, public.ingestion_items,
  public.extraction_candidates, public.business_evidence, public.business_fact_evidence,
  public.professional_brain_releases from anon, authenticated;
revoke insert, update, delete on table public.business_facts from authenticated;
revoke update (
  category, fact_key, label, statement, value, review_status, evidence_quality, confidence,
  confidence_basis, verification_method, source_version_id, applicability, confirmed_at,
  confirmed_by, valid_from, valid_until, origin, review_due_at, expires_at, archived_at, updated_by
) on table public.business_facts from authenticated;
revoke update on table public.business_hypotheses from authenticated;
revoke update (
  review_status, evidence_quality, confidence, confidence_basis, source_version_id,
  applicability, review_due_at, expires_at, archived_at, updated_by, subject_entity_id, importance
) on table public.business_hypotheses from authenticated;
grant select on table public.business_memberships, public.business_entities, public.business_unknowns,
  public.business_directives, public.ingestion_runs, public.ingestion_items,
  public.extraction_candidates, public.business_evidence, public.business_fact_evidence,
  public.professional_brain_releases to authenticated;
grant update (
  label, statement, hypothesis_type, rationale, evidence_refs, verification_plan,
  review_status, source_version_id, applicability, review_due_at, expires_at, archived_at, updated_by,
  subject_entity_id, importance
) on table public.business_hypotheses to authenticated;

revoke all on function public.seed_business_creator_membership() from public, anon, authenticated;
revoke all on function public.is_business_member(uuid, uuid) from public, anon;
revoke all on function public.has_business_role(uuid, uuid, public.tenant_role[]) from public, anon;
revoke all on function public.can_read_business_context(uuid, uuid, public.review_status, timestamptz) from public, anon;
revoke all on function public.can_manage_business_context(uuid, uuid) from public, anon;
revoke all on function public.can_read_scoped_context(public.knowledge_scope, uuid, uuid, public.review_status, timestamptz) from public, anon;
revoke all on function public.can_manage_scoped_context(public.knowledge_scope, uuid, uuid) from public, anon;
revoke all on function public.can_edit_own_scoped_draft(public.knowledge_scope, uuid, uuid, uuid, public.review_status) from public, anon;
revoke all on function public.can_read_own_scoped_draft(public.knowledge_scope, uuid, uuid, uuid, public.review_status) from public, anon;
revoke all on function public.refresh_product_brain_search_document() from public, anon, authenticated;
revoke all on function public.prevent_product_evidence_mutation() from public, anon, authenticated;
revoke all on function public.validate_product_evidence_scope() from public, anon, authenticated;
revoke all on function public.resolve_product_claim_authority(text, uuid) from public, anon, authenticated;
revoke all on function public.record_user_correction_evidence(uuid, text, uuid, text, jsonb) from public, anon;
revoke all on function public.confirm_product_fact_from_evidence(uuid, text, text, uuid) from public, anon;
revoke all on function public.set_business_directive(uuid, public.product_directive_type, text, jsonb, smallint) from public, anon;
revoke all on function public.start_product_brain_ingestion(uuid, text, jsonb) from public, anon;
revoke all on function public.record_product_brain_ingestion_item(uuid, text, text, text, timestamptz, uuid, jsonb) from public, anon;
revoke all on function public.finish_product_brain_ingestion(uuid, public.product_ingestion_status, text) from public, anon;
revoke all on function public.stage_product_brain_extraction_candidate(uuid, text, jsonb, numeric, jsonb, text) from public, anon;
revoke all on function public.review_product_brain_candidate(uuid, text, jsonb) from public, anon;
revoke all on function public.load_product_brain_context(uuid, text, text, text, integer) from public, anon;
revoke all on function public.load_product_confirmation_records(uuid) from public, anon;
revoke all on function public.load_product_website_versions(uuid) from public, anon;
grant execute on function public.is_business_member(uuid, uuid),
  public.has_business_role(uuid, uuid, public.tenant_role[]),
  public.can_read_business_context(uuid, uuid, public.review_status, timestamptz),
  public.can_manage_business_context(uuid, uuid),
  public.can_read_scoped_context(public.knowledge_scope, uuid, uuid, public.review_status, timestamptz),
  public.can_manage_scoped_context(public.knowledge_scope, uuid, uuid),
  public.can_edit_own_scoped_draft(public.knowledge_scope, uuid, uuid, uuid, public.review_status),
  public.can_read_own_scoped_draft(public.knowledge_scope, uuid, uuid, uuid, public.review_status)
  to authenticated, service_role;
grant execute on function public.record_user_correction_evidence(uuid, text, uuid, text, jsonb),
  public.confirm_product_fact_from_evidence(uuid, text, text, uuid),
  public.review_product_brain_candidate(uuid, text, jsonb),
  public.set_business_directive(uuid, public.product_directive_type, text, jsonb, smallint),
  public.start_product_brain_ingestion(uuid, text, jsonb),
  public.record_product_brain_ingestion_item(uuid, text, text, text, timestamptz, uuid, jsonb),
  public.finish_product_brain_ingestion(uuid, public.product_ingestion_status, text),
  public.stage_product_brain_extraction_candidate(uuid, text, jsonb, numeric, jsonb, text),
  public.load_product_brain_context(uuid, text, text, text, integer),
  public.load_product_confirmation_records(uuid),
  public.load_product_website_versions(uuid)
  to authenticated, service_role;

comment on table public.business_directives is
  'Private control plane. External extraction has no SQL grant or function path to create, approve, or change directives.';
comment on table public.extraction_candidates is
  'Untrusted staging only. Candidates never become facts, directives, approvals, rights, or release state by table write.';
comment on table public.business_evidence is
  'Append-only Product Brain evidence. USER_CORRECTION preserves corrected value, original hash, authenticated reviewer, review time, and target.';
