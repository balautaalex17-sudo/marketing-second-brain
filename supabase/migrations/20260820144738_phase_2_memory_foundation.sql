-- Phase 2: empty, provenance-preserving memory and knowledge foundation.
-- No marketing knowledge is seeded in this migration.

create type public.memory_state as enum (
  'FACT', 'HYPOTHESIS', 'OBSERVATION', 'LOCAL_LESSON', 'REPLICATED_LESSON',
  'INDUSTRY_CANDIDATE', 'GLOBAL_LESSON', 'REJECTED', 'STALE'
);
create type public.knowledge_scope as enum ('GLOBAL', 'TENANT', 'BUSINESS');
create type public.memory_type as enum (
  'SEMANTIC', 'PROCEDURAL', 'EPISODIC', 'BUSINESS', 'CAUSAL', 'TEMPORAL', 'PREFERENCE'
);
create type public.review_status as enum ('DRAFT', 'IN_REVIEW', 'APPROVED', 'REJECTED', 'ARCHIVED');
create type public.evidence_relationship as enum ('SUPPORTS', 'CONTRADICTS', 'QUALIFIES', 'DUPLICATES', 'SUPERSEDES');
create type public.evidence_quality as enum (
  'UNVERIFIED', 'SOURCE_SUPPORTED', 'EXPERT_REVIEWED', 'OBSERVATIONAL',
  'EXPERIMENT_SUPPORTED', 'REPLICATED'
);
create type public.source_type as enum (
  'OFFICIAL_DOCUMENTATION', 'BOOK', 'COURSE', 'RESEARCH_PAPER', 'CASE_STUDY',
  'EXPERT', 'CUSTOMER_DATA', 'INTERNAL', 'OTHER'
);
create type public.rights_status as enum (
  'UNKNOWN', 'USER_OWNED', 'PUBLIC_DOMAIN', 'AUTHORIZED_INTERNAL', 'LICENSED_COMMERCIAL', 'RESTRICTED'
);

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  name text not null,
  slug text not null,
  description text,
  industry text,
  website_url text,
  archived_at timestamptz,
  created_by uuid not null references auth.users (id) on delete restrict,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, tenant_id),
  unique (tenant_id, slug),
  constraint businesses_name_not_blank check (char_length(btrim(name)) between 1 and 160),
  constraint businesses_slug_normalized check (
    slug = lower(slug)
    and slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
    and char_length(slug) <= 100
  )
);

create table public.sources (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.tenants (id) on delete restrict,
  business_id uuid,
  scope public.knowledge_scope not null default 'TENANT',
  source_type public.source_type not null,
  rights_status public.rights_status not null default 'UNKNOWN',
  title text not null,
  author_name text,
  publisher text,
  canonical_url text,
  external_reference text,
  attribution text,
  permitted_use text,
  rights_notes text,
  summary text,
  published_at timestamptz,
  accessed_at timestamptz,
  rights_expires_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  review_status public.review_status not null default 'DRAFT',
  archived_at timestamptz,
  created_by uuid not null references auth.users (id) on delete restrict,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (business_id, tenant_id) references public.businesses (id, tenant_id) on delete restrict,
  constraint sources_title_not_blank check (char_length(btrim(title)) between 1 and 500),
  constraint sources_metadata_object check (jsonb_typeof(metadata) = 'object'),
  constraint sources_scope_owner check (
    (scope = 'GLOBAL' and tenant_id is null and business_id is null)
    or (scope = 'TENANT' and tenant_id is not null and business_id is null)
    or (scope = 'BUSINESS' and tenant_id is not null and business_id is not null)
  )
);

create table public.source_versions (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.sources (id) on delete restrict,
  version_label text not null,
  content_hash text,
  source_published_at timestamptz,
  retrieved_at timestamptz,
  effective_from timestamptz,
  effective_until timestamptz,
  locator text,
  notes text,
  provenance jsonb not null default '{}'::jsonb,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (source_id, version_label),
  constraint source_versions_label_not_blank check (char_length(btrim(version_label)) between 1 and 120),
  constraint source_versions_provenance_object check (jsonb_typeof(provenance) = 'object')
);

create table public.claims (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.tenants (id) on delete restrict,
  business_id uuid,
  scope public.knowledge_scope not null default 'TENANT',
  statement text not null,
  memory_state public.memory_state not null default 'HYPOTHESIS',
  memory_type public.memory_type not null default 'SEMANTIC',
  review_status public.review_status not null default 'DRAFT',
  evidence_quality public.evidence_quality not null default 'UNVERIFIED',
  confidence numeric(3,2) not null default 0.50,
  confidence_basis text,
  applicability jsonb not null default '{}'::jsonb,
  conditions jsonb not null default '[]'::jsonb,
  exceptions jsonb not null default '[]'::jsonb,
  valid_from timestamptz,
  valid_until timestamptz,
  review_due_at timestamptz,
  expires_at timestamptz,
  archived_at timestamptz,
  created_by uuid not null references auth.users (id) on delete restrict,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (business_id, tenant_id) references public.businesses (id, tenant_id) on delete restrict,
  constraint claims_statement_not_blank check (char_length(btrim(statement)) between 1 and 4000),
  constraint claims_confidence_range check (confidence between 0 and 1),
  constraint claims_applicability_object check (jsonb_typeof(applicability) = 'object'),
  constraint claims_conditions_array check (jsonb_typeof(conditions) = 'array'),
  constraint claims_exceptions_array check (jsonb_typeof(exceptions) = 'array'),
  constraint claims_scope_owner check (
    (scope = 'GLOBAL' and tenant_id is null and business_id is null)
    or (scope = 'TENANT' and tenant_id is not null and business_id is null)
    or (scope = 'BUSINESS' and tenant_id is not null and business_id is not null)
  )
);

create table public.claim_evidence (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references public.claims (id) on delete restrict,
  source_id uuid references public.sources (id) on delete restrict,
  source_version_id uuid references public.source_versions (id) on delete restrict,
  relationship public.evidence_relationship not null,
  evidence_quality public.evidence_quality not null default 'UNVERIFIED',
  location_note text,
  notes text,
  confidence numeric(3,2) not null default 0.50,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique nulls not distinct (claim_id, source_id, source_version_id, relationship),
  constraint claim_evidence_source_reference check (source_id is not null or source_version_id is not null),
  constraint claim_evidence_confidence_range check (confidence between 0 and 1)
);

create table public.claim_relationships (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references public.claims (id) on delete restrict,
  related_claim_id uuid not null references public.claims (id) on delete restrict,
  relationship public.evidence_relationship not null,
  notes text,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (claim_id, related_claim_id, relationship),
  constraint claim_relationships_not_self check (claim_id <> related_claim_id)
);

create table public.playbooks (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.tenants (id) on delete restrict,
  business_id uuid,
  scope public.knowledge_scope not null default 'TENANT',
  title text not null,
  description text,
  version text not null default '1.0.0',
  business_types jsonb not null default '[]'::jsonb,
  channels jsonb not null default '[]'::jsonb,
  prerequisites jsonb not null default '[]'::jsonb,
  required_information jsonb not null default '[]'::jsonb,
  recommended_actions jsonb not null default '[]'::jsonb,
  prohibited_actions jsonb not null default '[]'::jsonb,
  success_metrics jsonb not null default '[]'::jsonb,
  scale_conditions jsonb not null default '[]'::jsonb,
  stop_conditions jsonb not null default '[]'::jsonb,
  exceptions jsonb not null default '[]'::jsonb,
  memory_state public.memory_state not null default 'HYPOTHESIS',
  memory_type public.memory_type not null default 'PROCEDURAL',
  review_status public.review_status not null default 'DRAFT',
  evidence_quality public.evidence_quality not null default 'UNVERIFIED',
  confidence numeric(3,2) not null default 0.50,
  applicability jsonb not null default '{}'::jsonb,
  review_due_at timestamptz,
  expires_at timestamptz,
  archived_at timestamptz,
  created_by uuid not null references auth.users (id) on delete restrict,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (business_id, tenant_id) references public.businesses (id, tenant_id) on delete restrict,
  constraint playbooks_title_not_blank check (char_length(btrim(title)) between 1 and 300),
  constraint playbooks_confidence_range check (confidence between 0 and 1),
  constraint playbooks_applicability_object check (jsonb_typeof(applicability) = 'object'),
  constraint playbooks_structure_arrays check (
    jsonb_typeof(business_types) = 'array' and jsonb_typeof(channels) = 'array'
    and jsonb_typeof(prerequisites) = 'array' and jsonb_typeof(required_information) = 'array'
    and jsonb_typeof(recommended_actions) = 'array' and jsonb_typeof(prohibited_actions) = 'array'
    and jsonb_typeof(success_metrics) = 'array' and jsonb_typeof(scale_conditions) = 'array'
    and jsonb_typeof(stop_conditions) = 'array' and jsonb_typeof(exceptions) = 'array'
  ),
  constraint playbooks_scope_owner check (
    (scope = 'GLOBAL' and tenant_id is null and business_id is null)
    or (scope = 'TENANT' and tenant_id is not null and business_id is null)
    or (scope = 'BUSINESS' and tenant_id is not null and business_id is not null)
  )
);

create table public.playbook_steps (
  id uuid primary key default gen_random_uuid(),
  playbook_id uuid not null references public.playbooks (id) on delete restrict,
  step_order integer not null,
  title text not null default 'Untitled step',
  instruction text not null,
  guardrails text,
  conditions jsonb not null default '[]'::jsonb,
  required_inputs jsonb not null default '[]'::jsonb,
  expected_outputs jsonb not null default '[]'::jsonb,
  failure_conditions jsonb not null default '[]'::jsonb,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (playbook_id, step_order),
  constraint playbook_steps_order_positive check (step_order > 0),
  constraint playbook_steps_instruction_not_blank check (char_length(btrim(instruction)) between 1 and 4000),
  constraint playbook_steps_title_not_blank check (char_length(btrim(title)) between 1 and 300),
  constraint playbook_steps_structure_arrays check (
    jsonb_typeof(conditions) = 'array' and jsonb_typeof(required_inputs) = 'array'
    and jsonb_typeof(expected_outputs) = 'array' and jsonb_typeof(failure_conditions) = 'array'
  )
);

create table public.business_facts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  business_id uuid not null,
  category text not null default 'GENERAL',
  fact_key text not null default 'unspecified',
  label text not null,
  statement text not null,
  value jsonb not null default '{}'::jsonb,
  memory_state public.memory_state not null default 'FACT',
  memory_type public.memory_type not null default 'BUSINESS',
  review_status public.review_status not null default 'APPROVED',
  evidence_quality public.evidence_quality not null default 'OBSERVATIONAL',
  confidence numeric(3,2) not null,
  confidence_basis text not null,
  verification_method text not null default 'MANUAL_CONFIRMATION',
  source_version_id uuid references public.source_versions (id) on delete restrict,
  applicability jsonb not null default '{}'::jsonb,
  confirmed_at timestamptz,
  confirmed_by uuid references auth.users (id) on delete set null,
  valid_from timestamptz,
  valid_until timestamptz,
  supersedes_id uuid,
  origin text not null default 'MANUAL_ENTRY',
  review_due_at timestamptz,
  expires_at timestamptz,
  superseded_by uuid,
  archived_at timestamptz,
  created_by uuid not null references auth.users (id) on delete restrict,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (business_id, tenant_id) references public.businesses (id, tenant_id) on delete restrict,
  constraint business_facts_label_not_blank check (char_length(btrim(label)) between 1 and 160),
  constraint business_facts_statement_not_blank check (char_length(btrim(statement)) between 1 and 4000),
  constraint business_facts_confidence_range check (confidence between 0 and 1),
  constraint business_facts_applicability_object check (jsonb_typeof(applicability) = 'object'),
  constraint business_facts_value_object check (jsonb_typeof(value) = 'object'),
  constraint business_facts_category_not_blank check (char_length(btrim(category)) between 1 and 120),
  constraint business_facts_key_not_blank check (char_length(btrim(fact_key)) between 1 and 160),
  constraint business_facts_verification_not_blank check (char_length(btrim(verification_method)) between 1 and 300)
);
alter table public.business_facts add constraint business_facts_superseded_by_fkey
  foreign key (superseded_by) references public.business_facts (id) on delete restrict;
alter table public.business_facts add constraint business_facts_supersedes_id_fkey
  foreign key (supersedes_id) references public.business_facts (id) on delete restrict;

create table public.business_hypotheses (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  business_id uuid not null,
  label text not null,
  statement text not null,
  hypothesis_type text not null default 'GENERAL',
  rationale text not null default 'Not yet recorded.',
  evidence_refs jsonb not null default '[]'::jsonb,
  verification_plan text not null,
  memory_state public.memory_state not null default 'HYPOTHESIS',
  memory_type public.memory_type not null default 'BUSINESS',
  review_status public.review_status not null default 'DRAFT',
  evidence_quality public.evidence_quality not null default 'UNVERIFIED',
  confidence numeric(3,2) not null default 0.50,
  confidence_basis text,
  source_version_id uuid references public.source_versions (id) on delete restrict,
  applicability jsonb not null default '{}'::jsonb,
  review_due_at timestamptz,
  expires_at timestamptz,
  archived_at timestamptz,
  created_by uuid not null references auth.users (id) on delete restrict,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (business_id, tenant_id) references public.businesses (id, tenant_id) on delete restrict,
  constraint business_hypotheses_label_not_blank check (char_length(btrim(label)) between 1 and 160),
  constraint business_hypotheses_statement_not_blank check (char_length(btrim(statement)) between 1 and 4000),
  constraint business_hypotheses_plan_not_blank check (char_length(btrim(verification_plan)) between 1 and 4000),
  constraint business_hypotheses_confidence_range check (confidence between 0 and 1),
  constraint business_hypotheses_applicability_object check (jsonb_typeof(applicability) = 'object'),
  constraint business_hypotheses_evidence_refs_array check (jsonb_typeof(evidence_refs) = 'array'),
  constraint business_hypotheses_type_not_blank check (char_length(btrim(hypothesis_type)) between 1 and 120),
  constraint business_hypotheses_rationale_not_blank check (char_length(btrim(rationale)) between 1 and 4000)
);

create table public.decision_records (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  business_id uuid,
  title text not null,
  summary text not null,
  decision_type text not null default 'UNSPECIFIED',
  question text not null default 'Not yet recorded.',
  selected_action jsonb not null default '{}'::jsonb,
  alternatives jsonb not null default '[]'::jsonb,
  rationale text not null default 'Not yet recorded.',
  evidence_refs jsonb not null default '[]'::jsonb,
  decision_status text not null default 'DRAFT',
  prompt_version_id uuid,
  model_version_id uuid,
  memory_state public.memory_state not null default 'OBSERVATION',
  memory_type public.memory_type not null default 'EPISODIC',
  review_status public.review_status not null default 'DRAFT',
  evidence_quality public.evidence_quality not null default 'UNVERIFIED',
  confidence numeric(3,2) not null default 0.50,
  applicability jsonb not null default '{}'::jsonb,
  review_due_at timestamptz,
  expires_at timestamptz,
  archived_at timestamptz,
  created_by uuid not null references auth.users (id) on delete restrict,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (business_id, tenant_id) references public.businesses (id, tenant_id) on delete restrict,
  constraint decision_records_title_not_blank check (char_length(btrim(title)) between 1 and 300),
  constraint decision_records_summary_not_blank check (char_length(btrim(summary)) between 1 and 4000),
  constraint decision_records_confidence_range check (confidence between 0 and 1),
  constraint decision_records_applicability_object check (jsonb_typeof(applicability) = 'object'),
  constraint decision_records_selected_action_object check (jsonb_typeof(selected_action) = 'object'),
  constraint decision_records_alternatives_array check (jsonb_typeof(alternatives) = 'array'),
  constraint decision_records_evidence_refs_array check (jsonb_typeof(evidence_refs) = 'array'),
  constraint decision_records_type_not_blank check (char_length(btrim(decision_type)) between 1 and 120),
  constraint decision_records_status_not_blank check (char_length(btrim(decision_status)) between 1 and 120)
);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.tenants (id) on delete restrict,
  business_id uuid,
  scope public.knowledge_scope not null default 'TENANT',
  title text not null,
  statement text not null,
  memory_state public.memory_state not null default 'OBSERVATION',
  memory_type public.memory_type not null default 'CAUSAL',
  review_status public.review_status not null default 'DRAFT',
  evidence_quality public.evidence_quality not null default 'UNVERIFIED',
  confidence numeric(3,2) not null default 0.50,
  applicability jsonb not null default '{}'::jsonb,
  context jsonb not null default '{}'::jsonb,
  evidence_refs jsonb not null default '[]'::jsonb,
  replication_count integer not null default 0,
  replication_metadata jsonb not null default '{}'::jsonb,
  review_due_at timestamptz,
  expires_at timestamptz,
  archived_at timestamptz,
  created_by uuid not null references auth.users (id) on delete restrict,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (business_id, tenant_id) references public.businesses (id, tenant_id) on delete restrict,
  constraint lessons_title_not_blank check (char_length(btrim(title)) between 1 and 300),
  constraint lessons_statement_not_blank check (char_length(btrim(statement)) between 1 and 4000),
  constraint lessons_confidence_range check (confidence between 0 and 1),
  constraint lessons_applicability_object check (jsonb_typeof(applicability) = 'object'),
  constraint lessons_context_object check (jsonb_typeof(context) = 'object'),
  constraint lessons_evidence_refs_array check (jsonb_typeof(evidence_refs) = 'array'),
  constraint lessons_replication_count_nonnegative check (replication_count >= 0),
  constraint lessons_replication_metadata_object check (jsonb_typeof(replication_metadata) = 'object'),
  constraint lessons_scope_owner check (
    (scope = 'GLOBAL' and tenant_id is null and business_id is null)
    or (scope = 'TENANT' and tenant_id is not null and business_id is null)
    or (scope = 'BUSINESS' and tenant_id is not null and business_id is not null)
  )
);

create table public.memory_records (
  id uuid primary key default gen_random_uuid(),
  entity_table text not null,
  entity_id uuid not null,
  tenant_id uuid,
  business_id uuid,
  scope public.knowledge_scope not null,
  memory_state public.memory_state not null,
  memory_type public.memory_type not null,
  review_status public.review_status not null,
  evidence_quality public.evidence_quality not null,
  confidence numeric(3,2) not null,
  title text not null,
  body text not null,
  source_refs jsonb not null default '[]'::jsonb,
  applicability jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users (id) on delete set null,
  review_due_at timestamptz,
  expires_at timestamptz,
  archived_at timestamptz,
  authoritative_created_at timestamptz not null,
  authoritative_updated_at timestamptz not null,
  search_document tsvector not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (entity_table, entity_id),
  constraint memory_records_entity_table check (entity_table in (
    'claims', 'playbooks', 'business_facts', 'business_hypotheses', 'decision_records', 'lessons'
  )),
  constraint memory_records_confidence_range check (confidence between 0 and 1),
  constraint memory_records_scope_owner check (
    (scope = 'GLOBAL' and tenant_id is null and business_id is null)
    or (scope = 'TENANT' and tenant_id is not null and business_id is null)
    or (scope = 'BUSINESS' and tenant_id is not null and business_id is not null)
  )
);

create table public.memory_state_transitions (
  id uuid primary key default gen_random_uuid(),
  entity_table text not null,
  entity_id uuid not null,
  tenant_id uuid,
  business_id uuid,
  scope public.knowledge_scope not null,
  from_state public.memory_state not null,
  to_state public.memory_state not null,
  reason text not null,
  evidence_refs jsonb not null default '[]'::jsonb,
  requirements_check jsonb not null default '{}'::jsonb,
  actor_user_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint memory_state_transitions_entity_table check (entity_table in (
    'claims', 'playbooks', 'business_facts', 'business_hypotheses', 'decision_records', 'lessons'
  )),
  constraint memory_state_transitions_reason_not_blank check (char_length(btrim(reason)) between 1 and 1000),
  constraint memory_state_transitions_evidence_array check (jsonb_typeof(evidence_refs) = 'array'),
  constraint memory_state_transitions_requirements_object check (jsonb_typeof(requirements_check) = 'object'),
  constraint memory_state_transitions_scope_owner check (
    (scope = 'GLOBAL' and tenant_id is null)
    or (scope in ('TENANT', 'BUSINESS') and tenant_id is not null)
  )
);

create index businesses_tenant_name_idx on public.businesses (tenant_id, name) where archived_at is null;
create index businesses_tenant_slug_idx on public.businesses (tenant_id, slug) where archived_at is null;
create index sources_tenant_scope_idx on public.sources (tenant_id, scope, review_status) where archived_at is null;
create index sources_business_tenant_idx on public.sources (business_id, tenant_id);
create index source_versions_source_idx on public.source_versions (source_id, created_at desc);
create index claims_scope_review_idx on public.claims (tenant_id, business_id, scope, review_status) where archived_at is null;
create index claim_evidence_claim_idx on public.claim_evidence (claim_id);
create index claim_evidence_source_idx on public.claim_evidence (source_id);
create index claim_evidence_source_version_idx on public.claim_evidence (source_version_id);
create index claim_relationships_claim_idx on public.claim_relationships (claim_id);
create index claim_relationships_related_claim_idx on public.claim_relationships (related_claim_id);
create index playbooks_scope_review_idx on public.playbooks (tenant_id, business_id, scope, review_status) where archived_at is null;
create index playbook_steps_playbook_order_idx on public.playbook_steps (playbook_id, step_order);
create index business_facts_business_active_idx on public.business_facts (tenant_id, business_id, updated_at desc) where archived_at is null;
create index business_facts_source_version_idx on public.business_facts (source_version_id);
create index business_facts_supersedes_idx on public.business_facts (supersedes_id);
create index business_facts_superseded_by_idx on public.business_facts (superseded_by);
create index business_hypotheses_business_active_idx on public.business_hypotheses (tenant_id, business_id, review_status) where archived_at is null;
create index business_hypotheses_source_version_idx on public.business_hypotheses (source_version_id);
create index decision_records_business_active_idx on public.decision_records (tenant_id, business_id, review_status) where archived_at is null;
create index lessons_scope_review_idx on public.lessons (tenant_id, business_id, scope, review_status) where archived_at is null;
create index memory_records_retrieval_idx on public.memory_records (tenant_id, business_id, scope, review_status, memory_state) where archived_at is null;
create index memory_records_search_idx on public.memory_records using gin (search_document);
create index memory_state_transitions_entity_idx on public.memory_state_transitions (entity_table, entity_id, created_at desc);
create index memory_state_transitions_business_idx on public.memory_state_transitions (tenant_id, business_id, created_at desc);

comment on table public.memory_records is 'Derived full-text retrieval projection. Authoritative rows remain in their source tables; direct normal-role writes are revoked.';
comment on table public.memory_state_transitions is 'Immutable centralized state-transition history. Rows are inserted only by transition_memory_state.';
comment on column public.sources.permitted_use is 'Human-readable rights and permitted-use note. Source content itself is not stored in Phase 2.';
comment on column public.lessons.replication_metadata is 'Reviewed replication count and rationale used only for centralized promotion checks.';

alter table public.business_facts add constraint business_facts_state_separation
  check (memory_state in ('FACT', 'REJECTED', 'STALE'));
alter table public.business_hypotheses add constraint business_hypotheses_state_separation
  check (memory_state in ('HYPOTHESIS', 'OBSERVATION', 'REJECTED', 'STALE'));

create function public.guard_initial_memory_state()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  request_role text := current_setting('request.jwt.claim.role', true);
begin
  if request_role = 'service_role' then
    return new;
  end if;
  if (tg_table_name = 'claims' and new.memory_state not in ('HYPOTHESIS', 'OBSERVATION'))
     or (tg_table_name = 'playbooks' and new.memory_state <> 'HYPOTHESIS')
     or (tg_table_name = 'business_facts' and new.memory_state <> 'FACT')
     or (tg_table_name = 'business_hypotheses' and new.memory_state not in ('HYPOTHESIS', 'OBSERVATION'))
     or (tg_table_name = 'decision_records' and new.memory_state <> 'OBSERVATION')
     or (tg_table_name = 'lessons' and new.memory_state <> 'OBSERVATION') then
    raise exception using errcode = '42501', message = 'Initial memory states must use the governed draft state for this entity.';
  end if;
  return new;
end;
$$;

create function public.prevent_memory_ownership_change()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if (to_jsonb(new) ->> 'tenant_id') is distinct from (to_jsonb(old) ->> 'tenant_id')
     or (to_jsonb(new) ->> 'business_id') is distinct from (to_jsonb(old) ->> 'business_id')
     or (to_jsonb(new) ->> 'created_by') is distinct from (to_jsonb(old) ->> 'created_by')
     or (tg_table_name in ('sources', 'claims', 'playbooks', 'lessons')
       and (to_jsonb(new) ->> 'scope') is distinct from (to_jsonb(old) ->> 'scope')) then
    raise exception using errcode = '42501', message = 'Memory ownership and scope are immutable.';
  end if;
  return new;
end;
$$;

create trigger claims_guard_initial_state before insert on public.claims
for each row execute function public.guard_initial_memory_state();
create trigger playbooks_guard_initial_state before insert on public.playbooks
for each row execute function public.guard_initial_memory_state();
create trigger business_facts_guard_initial_state before insert on public.business_facts
for each row execute function public.guard_initial_memory_state();
create trigger business_hypotheses_guard_initial_state before insert on public.business_hypotheses
for each row execute function public.guard_initial_memory_state();
create trigger decision_records_guard_initial_state before insert on public.decision_records
for each row execute function public.guard_initial_memory_state();
create trigger lessons_guard_initial_state before insert on public.lessons
for each row execute function public.guard_initial_memory_state();

create trigger businesses_prevent_ownership_change before update on public.businesses
for each row execute function public.prevent_memory_ownership_change();
create trigger sources_prevent_ownership_change before update on public.sources
for each row execute function public.prevent_memory_ownership_change();
create trigger claims_prevent_ownership_change before update on public.claims
for each row execute function public.prevent_memory_ownership_change();
create trigger playbooks_prevent_ownership_change before update on public.playbooks
for each row execute function public.prevent_memory_ownership_change();
create trigger business_facts_prevent_ownership_change before update on public.business_facts
for each row execute function public.prevent_memory_ownership_change();
create trigger business_hypotheses_prevent_ownership_change before update on public.business_hypotheses
for each row execute function public.prevent_memory_ownership_change();
create trigger decision_records_prevent_ownership_change before update on public.decision_records
for each row execute function public.prevent_memory_ownership_change();
create trigger lessons_prevent_ownership_change before update on public.lessons
for each row execute function public.prevent_memory_ownership_change();

create function public.validate_memory_link()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  record_tenant_id uuid;
  record_business_id uuid;
  record_scope public.knowledge_scope;
  source_tenant_id uuid;
  source_business_id uuid;
  source_scope public.knowledge_scope;
  source_rights_status public.rights_status;
  other_tenant_id uuid;
  other_business_id uuid;
  other_scope public.knowledge_scope;
begin
  if tg_table_name = 'business_facts' and new.source_version_id is null then
    new.evidence_quality := 'OBSERVATIONAL'::public.evidence_quality;
  end if;
  if tg_table_name = 'claim_evidence' then
    select tenant_id, business_id, scope
    into record_tenant_id, record_business_id, record_scope
    from public.claims where id = new.claim_id;
    if new.source_version_id is not null then
      select source.tenant_id, source.business_id, source.scope, source.rights_status
      into source_tenant_id, source_business_id, source_scope, source_rights_status
      from public.source_versions version join public.sources source on source.id = version.source_id
      where version.id = new.source_version_id;
      if new.source_id is not null and not exists (
        select 1 from public.source_versions version
        where version.id = new.source_version_id and version.source_id = new.source_id
      ) then
        raise exception using errcode = '23514', message = 'Evidence source and source version must match.';
      end if;
    else
      select tenant_id, business_id, scope, rights_status
      into source_tenant_id, source_business_id, source_scope, source_rights_status
      from public.sources where id = new.source_id;
    end if;
    if source_scope is null or (source_scope <> 'GLOBAL' and source_tenant_id is distinct from record_tenant_id) then
      raise exception using errcode = '23514', message = 'Evidence must be global or belong to the same tenant as its claim.';
    end if;
    if source_scope = 'BUSINESS' and (
      record_scope <> 'BUSINESS' or source_business_id is distinct from record_business_id
    ) then
      raise exception using errcode = '23514', message = 'Business-scoped evidence must support a claim for the same business.';
    end if;
    if source_rights_status in ('UNKNOWN', 'RESTRICTED') then
      raise exception using errcode = '23514', message = 'Source rights status does not permit knowledge support.';
    end if;
  elsif tg_table_name = 'claim_relationships' then
    select tenant_id, business_id, scope
    into record_tenant_id, record_business_id, record_scope
    from public.claims where id = new.claim_id;
    select tenant_id, business_id, scope
    into other_tenant_id, other_business_id, other_scope
    from public.claims where id = new.related_claim_id;
    if record_tenant_id is distinct from other_tenant_id or record_scope <> other_scope then
      raise exception using errcode = '23514', message = 'Claim relationships must remain inside one knowledge scope.';
    end if;
    if record_scope = 'BUSINESS' and record_business_id is distinct from other_business_id then
      raise exception using errcode = '23514', message = 'Business-scoped claim relationships must use the same business.';
    end if;
  elsif tg_table_name in ('business_facts', 'business_hypotheses') and new.source_version_id is not null then
    select source.tenant_id, source.business_id, source.scope, source.rights_status
    into source_tenant_id, source_business_id, source_scope, source_rights_status
    from public.source_versions version join public.sources source on source.id = version.source_id
    where version.id = new.source_version_id;
    if source_scope is null or (source_scope <> 'GLOBAL' and source_tenant_id is distinct from new.tenant_id) then
      raise exception using errcode = '23514', message = 'Business provenance must be global or belong to the same tenant.';
    end if;
    if source_scope = 'BUSINESS' and source_business_id is distinct from new.business_id then
      raise exception using errcode = '23514', message = 'Business provenance must use a source version for the same business.';
    end if;
    if tg_table_name = 'business_facts' and source_rights_status in ('UNKNOWN', 'RESTRICTED') then
      raise exception using errcode = '23514', message = 'Source rights status does not permit confirmed business provenance.';
    end if;
    if tg_table_name = 'business_facts' then
      new.evidence_quality := 'SOURCE_SUPPORTED'::public.evidence_quality;
    end if;
  end if;
  return new;
end;
$$;

create trigger claim_evidence_validate_tenant_link
before insert or update on public.claim_evidence
for each row execute function public.validate_memory_link();
create trigger claim_relationships_validate_tenant_link
before insert or update on public.claim_relationships
for each row execute function public.validate_memory_link();
create trigger business_facts_validate_tenant_link
before insert or update on public.business_facts
for each row execute function public.validate_memory_link();
create trigger business_hypotheses_validate_tenant_link
before insert or update on public.business_hypotheses
for each row execute function public.validate_memory_link();

create function public.refresh_memory_record()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  row_json jsonb;
  row_scope public.knowledge_scope;
  row_tenant_id uuid;
  row_business_id uuid;
  row_title text;
  row_body text;
  row_source_refs jsonb := '[]'::jsonb;
begin
  if tg_op = 'DELETE' then
    delete from public.memory_records where entity_table = tg_table_name and entity_id = old.id;
    return old;
  end if;

  row_json := to_jsonb(new);
  row_tenant_id := nullif(row_json ->> 'tenant_id', '')::uuid;
  row_business_id := nullif(row_json ->> 'business_id', '')::uuid;
  row_scope := case
    when tg_table_name in ('business_facts', 'business_hypotheses') then 'BUSINESS'::public.knowledge_scope
    when tg_table_name = 'decision_records' and row_business_id is not null then 'BUSINESS'::public.knowledge_scope
    when tg_table_name = 'decision_records' then 'TENANT'::public.knowledge_scope
    else (row_json ->> 'scope')::public.knowledge_scope
  end;
  row_title := coalesce(nullif(row_json ->> 'title', ''), nullif(row_json ->> 'label', ''), left(coalesce(row_json ->> 'statement', ''), 160), 'Untitled memory');
  row_body := case tg_table_name
    when 'claims' then concat_ws(' ', row_json ->> 'statement', (row_json -> 'conditions')::text, (row_json -> 'exceptions')::text)
    when 'playbooks' then concat_ws(' ', row_json ->> 'description', (row_json -> 'business_types')::text, (row_json -> 'channels')::text, (row_json -> 'prerequisites')::text, (row_json -> 'required_information')::text, (row_json -> 'recommended_actions')::text, (row_json -> 'prohibited_actions')::text, (row_json -> 'success_metrics')::text, (row_json -> 'scale_conditions')::text, (row_json -> 'stop_conditions')::text, (row_json -> 'exceptions')::text)
    when 'business_facts' then concat_ws(' ', row_json ->> 'statement', (row_json -> 'value')::text, row_json ->> 'verification_method', row_json ->> 'origin')
    when 'business_hypotheses' then concat_ws(' ', row_json ->> 'statement', row_json ->> 'rationale', row_json ->> 'verification_plan', (row_json -> 'evidence_refs')::text)
    when 'decision_records' then concat_ws(' ', row_json ->> 'summary', row_json ->> 'question', (row_json -> 'selected_action')::text, (row_json -> 'alternatives')::text, row_json ->> 'rationale', (row_json -> 'evidence_refs')::text)
    when 'lessons' then concat_ws(' ', row_json ->> 'statement', (row_json -> 'context')::text, (row_json -> 'evidence_refs')::text, (row_json -> 'replication_metadata')::text)
    else coalesce(row_json ->> 'statement', row_json ->> 'description', row_json ->> 'summary', '')
  end;

  if tg_table_name = 'playbooks' then
    select concat_ws(' ', row_body, string_agg(concat_ws(' ', step.title, step.instruction, step.guardrails, step.conditions::text, step.required_inputs::text, step.expected_outputs::text, step.failure_conditions::text), ' ' order by step.step_order, step.id))
    into row_body
    from public.playbook_steps step
    where step.playbook_id = new.id;
  end if;

  if tg_table_name = 'claims' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'sourceId', evidence.source_id,
      'sourceVersionId', evidence.source_version_id,
      'relationship', evidence.relationship,
      'quality', evidence.evidence_quality,
      'confidence', evidence.confidence
    ) order by evidence.created_at), '[]'::jsonb)
    into row_source_refs
    from public.claim_evidence evidence
    where evidence.claim_id = new.id;
  elsif row_json ? 'evidence_refs' and jsonb_typeof(row_json -> 'evidence_refs') = 'array' then
    row_source_refs := row_json -> 'evidence_refs';
  end if;

  if tg_table_name <> 'claims'
     and row_json ? 'source_version_id'
     and row_json ->> 'source_version_id' is not null
     and not exists (
       select 1
       from jsonb_array_elements(row_source_refs) reference
       where reference ->> 'sourceVersionId' = row_json ->> 'source_version_id'
     ) then
    row_source_refs := row_source_refs || jsonb_build_array(
      jsonb_build_object('sourceVersionId', row_json ->> 'source_version_id')
    );
  end if;

  insert into public.memory_records (
    entity_table, entity_id, tenant_id, business_id, scope, memory_state, memory_type,
    review_status, evidence_quality, confidence, title, body, source_refs, applicability, created_by,
    review_due_at, expires_at, archived_at, authoritative_created_at, authoritative_updated_at, search_document
  ) values (
    tg_table_name, new.id, row_tenant_id, row_business_id, row_scope,
    (row_json ->> 'memory_state')::public.memory_state,
    (row_json ->> 'memory_type')::public.memory_type,
    (row_json ->> 'review_status')::public.review_status,
    (row_json ->> 'evidence_quality')::public.evidence_quality,
    (row_json ->> 'confidence')::numeric,
    row_title, row_body, row_source_refs, coalesce(row_json -> 'applicability', '{}'::jsonb),
    nullif(row_json ->> 'created_by', '')::uuid,
    nullif(row_json ->> 'review_due_at', '')::timestamptz,
    nullif(row_json ->> 'expires_at', '')::timestamptz,
    nullif(row_json ->> 'archived_at', '')::timestamptz,
    (row_json ->> 'created_at')::timestamptz,
    (row_json ->> 'updated_at')::timestamptz,
    to_tsvector('simple', row_title || ' ' || row_body)
  ) on conflict (entity_table, entity_id) do update set
    tenant_id = excluded.tenant_id,
    business_id = excluded.business_id,
    scope = excluded.scope,
    memory_state = excluded.memory_state,
    memory_type = excluded.memory_type,
    review_status = excluded.review_status,
    evidence_quality = excluded.evidence_quality,
    confidence = excluded.confidence,
    title = excluded.title,
    body = excluded.body,
    source_refs = excluded.source_refs,
    applicability = excluded.applicability,
    created_by = excluded.created_by,
    review_due_at = excluded.review_due_at,
    expires_at = excluded.expires_at,
    archived_at = excluded.archived_at,
    authoritative_updated_at = excluded.authoritative_updated_at,
    search_document = excluded.search_document,
    updated_at = now();
  return new;
end;
$$;

create trigger claims_refresh_memory_record after insert or update or delete on public.claims
for each row execute function public.refresh_memory_record();
create trigger playbooks_refresh_memory_record after insert or update or delete on public.playbooks
for each row execute function public.refresh_memory_record();
create trigger business_facts_refresh_memory_record after insert or update or delete on public.business_facts
for each row execute function public.refresh_memory_record();
create trigger business_hypotheses_refresh_memory_record after insert or update or delete on public.business_hypotheses
for each row execute function public.refresh_memory_record();
create trigger decision_records_refresh_memory_record after insert or update or delete on public.decision_records
for each row execute function public.refresh_memory_record();
create trigger lessons_refresh_memory_record after insert or update or delete on public.lessons
for each row execute function public.refresh_memory_record();

create function public.prevent_direct_memory_state_change()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.memory_state is distinct from old.memory_state
     and current_setting('app.memory_transition', true) is distinct from 'enabled' then
    raise exception using errcode = '42501', message = 'Memory state changes must use transition_memory_state.';
  end if;
  return new;
end;
$$;

create function public.prevent_history_mutation()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  raise exception using errcode = '42501', message = 'Memory transition history is immutable.';
end;
$$;

create trigger claims_block_direct_state_change before update of memory_state on public.claims
for each row execute function public.prevent_direct_memory_state_change();
create trigger playbooks_block_direct_state_change before update of memory_state on public.playbooks
for each row execute function public.prevent_direct_memory_state_change();
create trigger business_facts_block_direct_state_change before update of memory_state on public.business_facts
for each row execute function public.prevent_direct_memory_state_change();
create trigger business_hypotheses_block_direct_state_change before update of memory_state on public.business_hypotheses
for each row execute function public.prevent_direct_memory_state_change();
create trigger decision_records_block_direct_state_change before update of memory_state on public.decision_records
for each row execute function public.prevent_direct_memory_state_change();
create trigger lessons_block_direct_state_change before update of memory_state on public.lessons
for each row execute function public.prevent_direct_memory_state_change();
create trigger memory_state_transitions_block_update before update on public.memory_state_transitions
for each row execute function public.prevent_history_mutation();
create trigger memory_state_transitions_block_delete before delete on public.memory_state_transitions
for each row execute function public.prevent_history_mutation();

create trigger businesses_set_updated_at before update on public.businesses
for each row execute function public.set_updated_at();
create trigger sources_set_updated_at before update on public.sources
for each row execute function public.set_updated_at();
create trigger claims_set_updated_at before update on public.claims
for each row execute function public.set_updated_at();
create trigger playbooks_set_updated_at before update on public.playbooks
for each row execute function public.set_updated_at();
create trigger playbook_steps_set_updated_at before update on public.playbook_steps
for each row execute function public.set_updated_at();
create trigger business_facts_set_updated_at before update on public.business_facts
for each row execute function public.set_updated_at();
create trigger business_hypotheses_set_updated_at before update on public.business_hypotheses
for each row execute function public.set_updated_at();
create trigger decision_records_set_updated_at before update on public.decision_records
for each row execute function public.set_updated_at();
create trigger lessons_set_updated_at before update on public.lessons
for each row execute function public.set_updated_at();

create function public.refresh_claim_projection_from_link()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  affected_claim_id uuid;
begin
  if tg_op = 'DELETE' then
    affected_claim_id := old.claim_id;
  else
    affected_claim_id := new.claim_id;
  end if;
  update public.claims
  set
    evidence_quality = coalesce((
      select evidence.evidence_quality
      from public.claim_evidence evidence
      where evidence.claim_id = affected_claim_id
      order by case evidence.evidence_quality
        when 'REPLICATED'::public.evidence_quality then 6
        when 'EXPERIMENT_SUPPORTED'::public.evidence_quality then 5
        when 'EXPERT_REVIEWED'::public.evidence_quality then 4
        when 'SOURCE_SUPPORTED'::public.evidence_quality then 3
        when 'OBSERVATIONAL'::public.evidence_quality then 2
        else 1
      end desc, evidence.created_at desc, evidence.id desc
      limit 1
    ), 'UNVERIFIED'::public.evidence_quality),
    updated_at = now()
  where id = affected_claim_id;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger claim_evidence_refresh_claim_projection
after insert or update or delete on public.claim_evidence
for each row execute function public.refresh_claim_projection_from_link();

create function public.refresh_playbook_projection_from_step()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  affected_playbook_id uuid;
begin
  if tg_op = 'DELETE' then
    affected_playbook_id := old.playbook_id;
  else
    affected_playbook_id := new.playbook_id;
  end if;
  update public.playbooks set updated_at = now() where id = affected_playbook_id;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger playbook_steps_refresh_playbook_projection
after insert or update or delete on public.playbook_steps
for each row execute function public.refresh_playbook_projection_from_step();

create function public.can_read_memory(
  row_scope public.knowledge_scope,
  row_tenant_id uuid,
  row_review_status public.review_status,
  row_archived_at timestamptz
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    (row_scope = 'GLOBAL' and row_review_status = 'APPROVED' and row_archived_at is null)
    or (
      row_tenant_id is not null and (
        public.has_tenant_role(row_tenant_id, array['owner', 'admin']::public.tenant_role[])
        or (
          public.is_tenant_member(row_tenant_id)
          and row_review_status = 'APPROVED'
          and row_archived_at is null
        )
      )
    );
$$;

create function public.can_manage_memory(row_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select row_tenant_id is not null
    and public.has_tenant_role(row_tenant_id, array['owner', 'admin']::public.tenant_role[]);
$$;

create function public.can_edit_own_memory_draft(
  row_tenant_id uuid,
  row_scope public.knowledge_scope,
  row_created_by uuid,
  row_review_status public.review_status
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select row_scope <> 'GLOBAL'
    and row_tenant_id is not null
    and row_created_by = auth.uid()
    and row_review_status = 'DRAFT'
    and public.has_tenant_role(row_tenant_id, array['editor']::public.tenant_role[]);
$$;

create function public.can_submit_own_memory_draft(
  row_tenant_id uuid,
  row_scope public.knowledge_scope,
  row_created_by uuid,
  row_review_status public.review_status
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select row_scope <> 'GLOBAL'
    and row_tenant_id is not null
    and row_created_by = auth.uid()
    and row_review_status = 'IN_REVIEW'
    and public.has_tenant_role(row_tenant_id, array['editor']::public.tenant_role[]);
$$;

create function public.can_read_own_memory_draft(
  row_tenant_id uuid,
  row_created_by uuid,
  row_review_status public.review_status
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select row_tenant_id is not null
    and row_created_by = auth.uid()
    and row_review_status in ('DRAFT', 'IN_REVIEW')
    and public.has_tenant_role(row_tenant_id, array['editor']::public.tenant_role[]);
$$;

comment on function public.can_read_memory(public.knowledge_scope, uuid, public.review_status, timestamptz) is
  'Security-definer RLS helper. It derives identity only from auth.uid() and exposes approved global records plus authorized tenant records.';
comment on function public.can_manage_memory(uuid) is
  'Security-definer RLS helper for owner/admin memory management only.';
comment on function public.can_edit_own_memory_draft(uuid, public.knowledge_scope, uuid, public.review_status) is
  'Security-definer RLS helper for an editor''s own non-global draft only.';
comment on function public.can_submit_own_memory_draft(uuid, public.knowledge_scope, uuid, public.review_status) is
  'Security-definer RLS helper for an editor to submit only their own non-global DRAFT row for review.';
comment on function public.can_read_own_memory_draft(uuid, uuid, public.review_status) is
  'Security-definer RLS helper that lets an editor read only their own DRAFT or IN_REVIEW record.';

alter table public.sources enable row level security;
alter table public.source_versions enable row level security;
alter table public.claims enable row level security;
alter table public.claim_evidence enable row level security;
alter table public.claim_relationships enable row level security;
alter table public.playbooks enable row level security;
alter table public.playbook_steps enable row level security;
alter table public.businesses enable row level security;
alter table public.business_facts enable row level security;
alter table public.business_hypotheses enable row level security;
alter table public.decision_records enable row level security;
alter table public.lessons enable row level security;
alter table public.memory_records enable row level security;
alter table public.memory_state_transitions enable row level security;

create policy "businesses_select_members" on public.businesses for select to authenticated
using (public.is_tenant_member(tenant_id));
create policy "businesses_insert_managers" on public.businesses for insert to authenticated
with check (public.can_manage_memory(tenant_id) and created_by = auth.uid());
create policy "businesses_update_managers" on public.businesses for update to authenticated
using (public.can_manage_memory(tenant_id))
with check (public.can_manage_memory(tenant_id));

create policy "sources_select_authorized" on public.sources for select to authenticated
using (
  public.can_read_memory(scope, tenant_id, review_status, archived_at)
  or public.can_read_own_memory_draft(tenant_id, created_by, review_status)
);
create policy "sources_insert_authorized" on public.sources for insert to authenticated
with check (
  scope <> 'GLOBAL' and created_by = auth.uid() and (
    public.can_manage_memory(tenant_id)
    or public.can_edit_own_memory_draft(tenant_id, scope, created_by, review_status)
  )
);
create policy "sources_update_authorized" on public.sources for update to authenticated
using (
  public.can_manage_memory(tenant_id)
  or public.can_edit_own_memory_draft(tenant_id, scope, created_by, review_status)
)
with check (
  scope <> 'GLOBAL' and (
    public.can_manage_memory(tenant_id)
    or public.can_edit_own_memory_draft(tenant_id, scope, created_by, review_status)
    or public.can_submit_own_memory_draft(tenant_id, scope, created_by, review_status)
  )
);

create policy "claims_select_authorized" on public.claims for select to authenticated
using (
  public.can_read_memory(scope, tenant_id, review_status, archived_at)
  or public.can_read_own_memory_draft(tenant_id, created_by, review_status)
);
create policy "claims_insert_authorized" on public.claims for insert to authenticated
with check (
  scope <> 'GLOBAL' and created_by = auth.uid() and (
    public.can_manage_memory(tenant_id)
    or public.can_edit_own_memory_draft(tenant_id, scope, created_by, review_status)
  )
);
create policy "claims_update_authorized" on public.claims for update to authenticated
using (
  public.can_manage_memory(tenant_id)
  or public.can_edit_own_memory_draft(tenant_id, scope, created_by, review_status)
)
with check (
  scope <> 'GLOBAL' and (
    public.can_manage_memory(tenant_id)
    or public.can_edit_own_memory_draft(tenant_id, scope, created_by, review_status)
    or public.can_submit_own_memory_draft(tenant_id, scope, created_by, review_status)
  )
);

create policy "playbooks_select_authorized" on public.playbooks for select to authenticated
using (
  public.can_read_memory(scope, tenant_id, review_status, archived_at)
  or public.can_read_own_memory_draft(tenant_id, created_by, review_status)
);
create policy "playbooks_insert_authorized" on public.playbooks for insert to authenticated
with check (
  scope <> 'GLOBAL' and created_by = auth.uid() and (
    public.can_manage_memory(tenant_id)
    or public.can_edit_own_memory_draft(tenant_id, scope, created_by, review_status)
  )
);
create policy "playbooks_update_authorized" on public.playbooks for update to authenticated
using (
  public.can_manage_memory(tenant_id)
  or public.can_edit_own_memory_draft(tenant_id, scope, created_by, review_status)
)
with check (
  scope <> 'GLOBAL' and (
    public.can_manage_memory(tenant_id)
    or public.can_edit_own_memory_draft(tenant_id, scope, created_by, review_status)
    or public.can_submit_own_memory_draft(tenant_id, scope, created_by, review_status)
  )
);

create policy "lessons_select_authorized" on public.lessons for select to authenticated
using (
  public.can_read_memory(scope, tenant_id, review_status, archived_at)
  or public.can_read_own_memory_draft(tenant_id, created_by, review_status)
);
create policy "lessons_insert_authorized" on public.lessons for insert to authenticated
with check (
  scope <> 'GLOBAL' and created_by = auth.uid() and (
    public.can_manage_memory(tenant_id)
    or public.can_edit_own_memory_draft(tenant_id, scope, created_by, review_status)
  )
);
create policy "lessons_update_authorized" on public.lessons for update to authenticated
using (
  public.can_manage_memory(tenant_id)
  or public.can_edit_own_memory_draft(tenant_id, scope, created_by, review_status)
)
with check (
  scope <> 'GLOBAL' and (
    public.can_manage_memory(tenant_id)
    or public.can_edit_own_memory_draft(tenant_id, scope, created_by, review_status)
  )
);

create policy "business_facts_select_authorized" on public.business_facts for select to authenticated
using (public.can_read_memory('BUSINESS', tenant_id, review_status, archived_at));
create policy "business_facts_insert_managers" on public.business_facts for insert to authenticated
with check (created_by = auth.uid() and public.can_manage_memory(tenant_id));
create policy "business_facts_update_managers" on public.business_facts for update to authenticated
using (public.can_manage_memory(tenant_id))
with check (public.can_manage_memory(tenant_id));

create policy "business_hypotheses_select_authorized" on public.business_hypotheses for select to authenticated
using (
  public.can_read_memory('BUSINESS', tenant_id, review_status, archived_at)
  or public.can_read_own_memory_draft(tenant_id, created_by, review_status)
);
create policy "business_hypotheses_insert_authorized" on public.business_hypotheses for insert to authenticated
with check (
  created_by = auth.uid() and (
    public.can_manage_memory(tenant_id)
    or (review_status = 'DRAFT' and public.has_tenant_role(tenant_id, array['editor']::public.tenant_role[]))
  )
);
create policy "business_hypotheses_update_authorized" on public.business_hypotheses for update to authenticated
using (
  public.can_manage_memory(tenant_id)
  or (created_by = auth.uid() and review_status = 'DRAFT' and public.has_tenant_role(tenant_id, array['editor']::public.tenant_role[]))
)
with check (
  public.can_manage_memory(tenant_id)
  or (created_by = auth.uid() and review_status = 'DRAFT' and public.has_tenant_role(tenant_id, array['editor']::public.tenant_role[]))
);

create policy "decision_records_select_authorized" on public.decision_records for select to authenticated
using (public.can_read_memory(
  case
    when business_id is null then 'TENANT'::public.knowledge_scope
    else 'BUSINESS'::public.knowledge_scope
  end,
  tenant_id,
  review_status,
  archived_at
));
create policy "decision_records_insert_managers" on public.decision_records for insert to authenticated
with check (created_by = auth.uid() and public.can_manage_memory(tenant_id));
create policy "decision_records_update_managers" on public.decision_records for update to authenticated
using (public.can_manage_memory(tenant_id))
with check (public.can_manage_memory(tenant_id));

create policy "source_versions_select_parent" on public.source_versions for select to authenticated
using (exists (
  select 1 from public.sources source
  where source.id = source_id and (
    public.can_read_memory(source.scope, source.tenant_id, source.review_status, source.archived_at)
    or public.can_read_own_memory_draft(source.tenant_id, source.created_by, source.review_status)
  )
));
create policy "source_versions_insert_parent" on public.source_versions for insert to authenticated
with check (created_by = auth.uid() and exists (
  select 1 from public.sources source
  where source.id = source_id and (
    public.can_manage_memory(source.tenant_id)
    or public.can_edit_own_memory_draft(source.tenant_id, source.scope, source.created_by, source.review_status)
  )
));

create policy "claim_evidence_select_parent" on public.claim_evidence for select to authenticated
using (exists (
  select 1 from public.claims claim
  where claim.id = claim_id and (
    public.can_read_memory(claim.scope, claim.tenant_id, claim.review_status, claim.archived_at)
    or public.can_read_own_memory_draft(claim.tenant_id, claim.created_by, claim.review_status)
  )
));
create policy "claim_evidence_insert_parent" on public.claim_evidence for insert to authenticated
with check (created_by = auth.uid() and exists (
  select 1 from public.claims claim
  where claim.id = claim_id and (
    public.can_manage_memory(claim.tenant_id)
    or public.can_edit_own_memory_draft(claim.tenant_id, claim.scope, claim.created_by, claim.review_status)
  )
));

create policy "claim_relationships_select_parent" on public.claim_relationships for select to authenticated
using (exists (
  select 1 from public.claims claim
  where claim.id = claim_id and (
    public.can_read_memory(claim.scope, claim.tenant_id, claim.review_status, claim.archived_at)
    or public.can_read_own_memory_draft(claim.tenant_id, claim.created_by, claim.review_status)
  )
));
create policy "claim_relationships_insert_parent" on public.claim_relationships for insert to authenticated
with check (created_by = auth.uid() and exists (
  select 1 from public.claims claim
  where claim.id = claim_id and (
    public.can_manage_memory(claim.tenant_id)
    or public.can_edit_own_memory_draft(claim.tenant_id, claim.scope, claim.created_by, claim.review_status)
  )
));

create policy "playbook_steps_select_parent" on public.playbook_steps for select to authenticated
using (exists (
  select 1 from public.playbooks playbook
  where playbook.id = playbook_id and (
    public.can_read_memory(playbook.scope, playbook.tenant_id, playbook.review_status, playbook.archived_at)
    or public.can_read_own_memory_draft(playbook.tenant_id, playbook.created_by, playbook.review_status)
  )
));
create policy "playbook_steps_insert_parent" on public.playbook_steps for insert to authenticated
with check (created_by = auth.uid() and exists (
  select 1 from public.playbooks playbook
  where playbook.id = playbook_id and (
    public.can_manage_memory(playbook.tenant_id)
    or public.can_edit_own_memory_draft(playbook.tenant_id, playbook.scope, playbook.created_by, playbook.review_status)
  )
));
create policy "playbook_steps_update_parent" on public.playbook_steps for update to authenticated
using (exists (
  select 1 from public.playbooks playbook
  where playbook.id = playbook_id and (
    public.can_manage_memory(playbook.tenant_id)
    or public.can_edit_own_memory_draft(playbook.tenant_id, playbook.scope, playbook.created_by, playbook.review_status)
  )
))
with check (exists (
  select 1 from public.playbooks playbook
  where playbook.id = playbook_id and (
    public.can_manage_memory(playbook.tenant_id)
    or public.can_edit_own_memory_draft(playbook.tenant_id, playbook.scope, playbook.created_by, playbook.review_status)
  )
));

create policy "memory_records_select_authorized" on public.memory_records for select to authenticated
using (
  public.can_read_memory(scope, tenant_id, review_status, archived_at)
  or public.can_read_own_memory_draft(tenant_id, created_by, review_status)
);
create policy "memory_state_transitions_select_parent" on public.memory_state_transitions for select to authenticated
using (exists (
  select 1 from public.memory_records record
  where record.entity_table = public.memory_state_transitions.entity_table
    and record.entity_id = public.memory_state_transitions.entity_id
    and (
      public.can_read_memory(record.scope, record.tenant_id, record.review_status, record.archived_at)
      or public.can_read_own_memory_draft(record.tenant_id, record.created_by, record.review_status)
    )
));

create function public.transition_memory_state(
  target_entity_table text,
  target_entity_id uuid,
  target_state public.memory_state,
  transition_reason text,
  evidence_refs jsonb default '[]'::jsonb,
  requirements_check jsonb default '{}'::jsonb,
  explicit_confirmation boolean default false,
  replication_count integer default 0
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_id uuid := auth.uid();
  current_state public.memory_state;
  record_tenant_id uuid;
  record_business_id uuid;
  record_scope public.knowledge_scope;
  record_replication_count integer := 0;
  record_replication_metadata jsonb := '{}'::jsonb;
  entity_row_count bigint := 0;
  transition_id uuid;
  is_trusted_service boolean := current_setting('request.jwt.claim.role', true) = 'service_role';
  evidence_count integer := 0;
  reviewed_replication boolean := false;
  evidence_reference jsonb;
  requested_source_id uuid;
  requested_source_version_id uuid;
  evidence_source_id uuid;
  evidence_source_tenant_id uuid;
  evidence_source_business_id uuid;
  evidence_source_scope public.knowledge_scope;
  evidence_source_rights_status public.rights_status;
begin
  if target_entity_table not in ('claims', 'playbooks', 'business_facts', 'business_hypotheses', 'decision_records', 'lessons') then
    raise exception using errcode = '22023', message = 'Unsupported memory entity table.';
  end if;
  if char_length(btrim(coalesce(transition_reason, ''))) not between 1 and 1000 then
    raise exception using errcode = '22023', message = 'A transition reason is required.';
  end if;
  if jsonb_typeof(evidence_refs) is distinct from 'array'
     or jsonb_typeof(requirements_check) is distinct from 'object' then
    raise exception using errcode = '22023', message = 'Transition evidence must be an array and requirements must be an object.';
  end if;
  if replication_count < 0 then
    raise exception using errcode = '22023', message = 'Replication count cannot be negative.';
  end if;
  evidence_count := jsonb_array_length(evidence_refs);

  if target_entity_table = 'lessons' then
    execute 'select tenant_id, business_id, memory_state, scope, replication_count, replication_metadata from public.lessons where id = $1 for update'
      into record_tenant_id, record_business_id, current_state, record_scope,
        record_replication_count, record_replication_metadata using target_entity_id;
  elsif target_entity_table in ('business_facts', 'business_hypotheses') then
    execute format('select tenant_id, business_id, memory_state, ''BUSINESS''::public.knowledge_scope from public.%I where id = $1 for update', target_entity_table)
      into record_tenant_id, record_business_id, current_state, record_scope using target_entity_id;
  elsif target_entity_table = 'decision_records' then
    execute format('select tenant_id, business_id, memory_state, case when business_id is null then ''TENANT''::public.knowledge_scope else ''BUSINESS''::public.knowledge_scope end from public.%I where id = $1 for update', target_entity_table)
      into record_tenant_id, record_business_id, current_state, record_scope using target_entity_id;
  else
    execute format('select tenant_id, business_id, memory_state, scope from public.%I where id = $1 for update', target_entity_table)
      into record_tenant_id, record_business_id, current_state, record_scope using target_entity_id;
  end if;
  get diagnostics entity_row_count = row_count;
  if entity_row_count = 0 then
    raise exception using errcode = 'P0002', message = 'Memory entity was not found.';
  end if;
  if current_state = target_state then
    raise exception using errcode = '22023', message = 'The target memory state matches the current state.';
  end if;

  for evidence_reference in select value from jsonb_array_elements(evidence_refs) loop
    if jsonb_typeof(evidence_reference) <> 'object'
       or not (evidence_reference ? 'sourceId' or evidence_reference ? 'sourceVersionId') then
      raise exception using errcode = '22023', message = 'Transition evidence references must name a source or source version.';
    end if;
    requested_source_id := null;
    requested_source_version_id := null;
    if evidence_reference ? 'sourceId' then
      if jsonb_typeof(evidence_reference -> 'sourceId') <> 'string'
         or evidence_reference ->> 'sourceId' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        raise exception using errcode = '22023', message = 'Transition evidence source IDs must be UUID strings.';
      end if;
      requested_source_id := (evidence_reference ->> 'sourceId')::uuid;
    end if;
    if evidence_reference ? 'sourceVersionId' then
      if jsonb_typeof(evidence_reference -> 'sourceVersionId') <> 'string'
         or evidence_reference ->> 'sourceVersionId' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        raise exception using errcode = '22023', message = 'Transition evidence source-version IDs must be UUID strings.';
      end if;
      requested_source_version_id := (evidence_reference ->> 'sourceVersionId')::uuid;
      select source.id, source.tenant_id, source.business_id, source.scope, source.rights_status
      into evidence_source_id, evidence_source_tenant_id, evidence_source_business_id,
        evidence_source_scope, evidence_source_rights_status
      from public.source_versions version
      join public.sources source on source.id = version.source_id
      where version.id = requested_source_version_id;
    else
      select source.id, source.tenant_id, source.business_id, source.scope, source.rights_status
      into evidence_source_id, evidence_source_tenant_id, evidence_source_business_id,
        evidence_source_scope, evidence_source_rights_status
      from public.sources source
      where source.id = requested_source_id;
    end if;
    if not found then
      raise exception using errcode = '22023', message = 'Transition evidence source reference was not found.';
    end if;
    if requested_source_id is not null and requested_source_id <> evidence_source_id then
      raise exception using errcode = '22023', message = 'Transition evidence source and source version must match.';
    end if;
    if evidence_source_rights_status in ('UNKNOWN', 'RESTRICTED') then
      raise exception using errcode = '22023', message = 'Transition evidence source rights do not permit knowledge support.';
    end if;
    if evidence_source_scope <> 'GLOBAL'
       and evidence_source_tenant_id is distinct from record_tenant_id then
      raise exception using errcode = '22023', message = 'Transition evidence must be global or belong to the same tenant.';
    end if;
    if evidence_source_scope = 'BUSINESS' and (
      record_scope <> 'BUSINESS' or evidence_source_business_id is distinct from record_business_id
    ) then
      raise exception using errcode = '22023', message = 'Business-scoped transition evidence must use the same business.';
    end if;
  end loop;

  reviewed_replication := coalesce(
    case when jsonb_typeof(record_replication_metadata -> 'reviewed_replication') = 'boolean'
      then (record_replication_metadata ->> 'reviewed_replication')::boolean end,
    case when jsonb_typeof(record_replication_metadata -> 'reviewedReplication') = 'boolean'
      then (record_replication_metadata ->> 'reviewedReplication')::boolean end,
    false
  );

  if not is_trusted_service then
    if actor_id is null or record_tenant_id is null
       or not public.has_tenant_role(record_tenant_id, array['owner', 'admin']::public.tenant_role[]) then
      raise exception using errcode = '42501', message = 'Only a tenant owner or admin can transition memory.';
    end if;
    if target_state in ('INDUSTRY_CANDIDATE', 'GLOBAL_LESSON') then
      raise exception using errcode = '42501', message = 'Industry and global promotion require trusted governance.';
    end if;
  end if;

  if target_state in ('REJECTED', 'STALE') and current_state not in ('REJECTED', 'STALE') then
    null;
  elsif current_state = 'HYPOTHESIS' and target_state = 'FACT'
        and target_entity_table = 'claims' and explicit_confirmation then
    null;
  elsif target_entity_table = 'lessons'
        and current_state in ('OBSERVATION', 'HYPOTHESIS')
        and target_state = 'LOCAL_LESSON' and evidence_count > 0 then
    null;
  elsif target_entity_table = 'lessons'
        and current_state = 'LOCAL_LESSON' and target_state = 'REPLICATED_LESSON'
        and evidence_count > 0 and record_replication_count >= 2 and reviewed_replication then
    null;
  elsif target_entity_table = 'lessons'
        and current_state = 'REPLICATED_LESSON' and target_state = 'INDUSTRY_CANDIDATE'
        and is_trusted_service then
    null;
  elsif target_entity_table = 'lessons'
        and current_state = 'INDUSTRY_CANDIDATE' and target_state = 'GLOBAL_LESSON'
        and is_trusted_service and record_scope = 'GLOBAL' then
    null;
  else
    raise exception using errcode = '22023', message = 'This memory transition is not legal or lacks required evidence.';
  end if;

  if target_entity_table = 'business_hypotheses' and target_state = 'FACT' then
    raise exception using errcode = '22023', message = 'A business hypothesis cannot become a business fact; create a separate confirmed fact.';
  end if;

  perform set_config('app.memory_transition', 'enabled', true);
  execute format('update public.%I set memory_state = $1, review_status = case
    when $1 = ''REJECTED''::public.memory_state then ''REJECTED''::public.review_status
    when $1 in (''FACT''::public.memory_state, ''LOCAL_LESSON''::public.memory_state,
      ''REPLICATED_LESSON''::public.memory_state, ''INDUSTRY_CANDIDATE''::public.memory_state,
      ''GLOBAL_LESSON''::public.memory_state) then ''APPROVED''::public.review_status
    else review_status end, updated_by = $2 where id = $3', target_entity_table)
    using target_state, actor_id, target_entity_id;
  perform set_config('app.memory_transition', 'false', true);

  insert into public.memory_state_transitions (
    entity_table, entity_id, tenant_id, business_id, scope, from_state, to_state, reason, evidence_refs,
    requirements_check, actor_user_id
  ) values (
    target_entity_table, target_entity_id, record_tenant_id, record_business_id, record_scope, current_state, target_state,
    btrim(transition_reason), evidence_refs, requirements_check, actor_id
  ) returning id into transition_id;

  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (
    record_tenant_id, actor_id, 'memory.transitioned', target_entity_table, target_entity_id,
    jsonb_build_object('fromState', current_state, 'toState', target_state, 'transitionId', transition_id)
  );

  return transition_id;
end;
$$;

create function public.supersede_business_fact(
  previous_fact_id uuid,
  replacement_category text,
  replacement_fact_key text,
  replacement_label text,
  replacement_statement text,
  replacement_value jsonb,
  replacement_confidence numeric,
  replacement_confidence_basis text,
  replacement_verification_method text,
  replacement_source_version_id uuid default null,
  supersession_reason text default 'Updated confirmed business fact.'
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_id uuid := auth.uid();
  record_tenant_id uuid;
  record_business_id uuid;
  new_fact_id uuid;
begin
  select tenant_id, business_id into record_tenant_id, record_business_id
  from public.business_facts where id = previous_fact_id and archived_at is null for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'The active business fact was not found.';
  end if;
  if actor_id is null or not public.has_tenant_role(record_tenant_id, array['owner', 'admin']::public.tenant_role[]) then
    raise exception using errcode = '42501', message = 'Only a tenant owner or admin can supersede a business fact.';
  end if;
  if char_length(btrim(coalesce(replacement_category, ''))) not between 1 and 120
     or char_length(btrim(coalesce(replacement_fact_key, ''))) not between 1 and 160
     or char_length(btrim(coalesce(replacement_label, ''))) not between 1 and 160
     or char_length(btrim(coalesce(replacement_statement, ''))) not between 1 and 4000
     or char_length(btrim(coalesce(replacement_confidence_basis, ''))) < 1
     or char_length(btrim(coalesce(replacement_verification_method, ''))) < 1
     or jsonb_typeof(replacement_value) <> 'object'
     or replacement_confidence not between 0 and 1 then
    raise exception using errcode = '22023', message = 'The replacement fact is incomplete or has invalid confidence.';
  end if;

  insert into public.business_facts (
    tenant_id, business_id, category, fact_key, label, statement, value, confidence, confidence_basis,
    verification_method, source_version_id, supersedes_id, origin, evidence_quality, review_status,
    created_by, updated_by, confirmed_at, confirmed_by
  ) values (
    record_tenant_id, record_business_id, btrim(replacement_category), btrim(replacement_fact_key),
    btrim(replacement_label), btrim(replacement_statement), replacement_value, replacement_confidence,
    btrim(replacement_confidence_basis), btrim(replacement_verification_method), replacement_source_version_id,
    previous_fact_id, 'SUPERSESSION', case when replacement_source_version_id is null
      then 'OBSERVATIONAL'::public.evidence_quality else 'SOURCE_SUPPORTED'::public.evidence_quality end,
    'APPROVED'::public.review_status, actor_id, actor_id, now(), actor_id
  ) returning id into new_fact_id;

  update public.business_facts
  set superseded_by = new_fact_id, archived_at = now(), updated_by = actor_id
  where id = previous_fact_id;

  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (
    record_tenant_id, actor_id, 'business_fact.superseded', 'business_fact', new_fact_id,
    jsonb_build_object('supersedesId', previous_fact_id, 'reasonProvided', char_length(btrim(supersession_reason)) > 0)
  );
  return new_fact_id;
end;
$$;

comment on function public.transition_memory_state(text, uuid, public.memory_state, text, jsonb, jsonb, boolean, integer) is
  'The only normal-role state transition entry point. It verifies tenant role and legal promotion evidence, writes immutable history, and safely audits atomically.';
comment on function public.supersede_business_fact(uuid, text, text, text, text, jsonb, numeric, text, text, uuid, text) is
  'Atomically archives a prior confirmed business fact and creates its replacement without deleting history.';

revoke all on function public.can_read_memory(public.knowledge_scope, uuid, public.review_status, timestamptz) from public;
revoke all on function public.can_manage_memory(uuid) from public;
revoke all on function public.can_edit_own_memory_draft(uuid, public.knowledge_scope, uuid, public.review_status) from public;
revoke all on function public.can_submit_own_memory_draft(uuid, public.knowledge_scope, uuid, public.review_status) from public;
revoke all on function public.can_read_own_memory_draft(uuid, uuid, public.review_status) from public;
revoke all on function public.validate_memory_link() from public;
revoke all on function public.refresh_memory_record() from public;
revoke all on function public.refresh_claim_projection_from_link() from public;
revoke all on function public.refresh_playbook_projection_from_step() from public;
revoke all on function public.prevent_direct_memory_state_change() from public;
revoke all on function public.prevent_history_mutation() from public;
revoke all on function public.guard_initial_memory_state() from public;
revoke all on function public.prevent_memory_ownership_change() from public;
revoke all on function public.transition_memory_state(text, uuid, public.memory_state, text, jsonb, jsonb, boolean, integer) from public;
revoke all on function public.supersede_business_fact(uuid, text, text, text, text, jsonb, numeric, text, text, uuid, text) from public;
grant execute on function public.can_read_memory(public.knowledge_scope, uuid, public.review_status, timestamptz) to authenticated, service_role;
grant execute on function public.can_manage_memory(uuid) to authenticated, service_role;
grant execute on function public.can_edit_own_memory_draft(uuid, public.knowledge_scope, uuid, public.review_status) to authenticated, service_role;
grant execute on function public.can_submit_own_memory_draft(uuid, public.knowledge_scope, uuid, public.review_status) to authenticated, service_role;
grant execute on function public.can_read_own_memory_draft(uuid, uuid, public.review_status) to authenticated, service_role;
grant execute on function public.transition_memory_state(text, uuid, public.memory_state, text, jsonb, jsonb, boolean, integer) to authenticated, service_role;
grant execute on function public.supersede_business_fact(uuid, text, text, text, text, jsonb, numeric, text, text, uuid, text) to authenticated, service_role;

revoke all on table public.sources, public.source_versions, public.claims, public.claim_evidence,
  public.claim_relationships, public.playbooks, public.playbook_steps, public.businesses,
  public.business_facts, public.business_hypotheses, public.decision_records, public.lessons,
  public.memory_records, public.memory_state_transitions from anon, authenticated;
grant select, insert on table public.businesses, public.sources, public.claims, public.playbooks,
  public.business_facts, public.business_hypotheses, public.decision_records, public.lessons to authenticated;
grant select, insert on table public.source_versions, public.claim_evidence, public.claim_relationships to authenticated;
grant select, insert on table public.playbook_steps to authenticated;
grant update (name, description, industry, website_url, archived_at, updated_by) on public.businesses to authenticated;
grant update (
  source_type, rights_status, title, author_name, publisher, canonical_url, external_reference,
  attribution, permitted_use, rights_notes, summary, published_at, accessed_at, rights_expires_at,
  metadata, review_status, archived_at, updated_by
) on public.sources to authenticated;
grant update (
  statement, memory_type, review_status, confidence, confidence_basis,
  applicability, conditions, exceptions, valid_from, valid_until, review_due_at, expires_at,
  archived_at, updated_by
) on public.claims to authenticated;
grant update (
  title, description, version, business_types, channels, prerequisites, required_information,
  recommended_actions, prohibited_actions, success_metrics, scale_conditions, stop_conditions,
  exceptions, memory_type, review_status, confidence, applicability, review_due_at,
  expires_at, archived_at, updated_by
) on public.playbooks to authenticated;
grant update (step_order, title, instruction, guardrails, conditions, required_inputs, expected_outputs, failure_conditions, updated_at) on public.playbook_steps to authenticated;
grant update (
  category, fact_key, label, statement, value, review_status, evidence_quality, confidence,
  confidence_basis, verification_method, source_version_id, applicability, confirmed_at, confirmed_by,
  valid_from, valid_until, origin, review_due_at, expires_at, archived_at, updated_by
) on public.business_facts to authenticated;
grant update (
  label, statement, hypothesis_type, rationale, evidence_refs, verification_plan, review_status,
  confidence, confidence_basis, source_version_id, applicability, review_due_at,
  expires_at, archived_at, updated_by
) on public.business_hypotheses to authenticated;
grant update (
  title, summary, decision_type, question, selected_action, alternatives, rationale, evidence_refs,
  decision_status, prompt_version_id, model_version_id, review_status, evidence_quality, confidence,
  applicability, review_due_at, expires_at, archived_at, updated_by
) on public.decision_records to authenticated;
grant update (
  title, statement, review_status, confidence, applicability, context, evidence_refs,
  replication_count, replication_metadata, review_due_at, expires_at, archived_at, updated_by
) on public.lessons to authenticated;
grant select on table public.memory_records, public.memory_state_transitions to authenticated;
