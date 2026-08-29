-- Measurement M1 persistence foundation.
--
-- M0 remains the provider-neutral semantic validator.  This migration adds the
-- smallest durable, tenant/business-scoped boundary around that contract:
-- mutable import staging, append-only canonical observations, versioned
-- definitions, deterministic quality evidence, and immutable snapshots.

create type public.measurement_import_status as enum (
  'OPEN', 'VALIDATING', 'READY', 'COMMITTED', 'FAILED', 'CANCELLED'
);
create type public.measurement_staging_status as enum (
  'PENDING', 'ACCEPTED', 'REJECTED', 'COMMITTED'
);
create type public.measurement_record_type as enum (
  'BEHAVIORAL_EVENT', 'FINANCIAL_ENTRY'
);
create type public.measurement_definition_status as enum (
  'DRAFT', 'APPROVED', 'REJECTED', 'SUPERSEDED', 'ARCHIVED'
);
create type public.measurement_financial_entry_kind as enum (
  'REVENUE', 'REFUND', 'COST', 'FEE', 'TAX', 'CREDIT', 'CHARGEBACK',
  'AD_SPEND', 'PROCESSING_FEE', 'VARIABLE_COST', 'FULFILMENT_COST',
  'DISCOUNT', 'OTHER_COST'
);
create type public.measurement_identity_kind as enum (
  'ANONYMOUS', 'DEVICE', 'SESSION', 'USER', 'CUSTOMER', 'ACCOUNT'
);
create type public.measurement_identity_status as enum (
  'UNRESOLVED', 'RESOLVED', 'CONFLICT', 'REJECTED'
);
create type public.measurement_duplicate_status as enum (
  'UNASSESSED', 'UNIQUE', 'DUPLICATE', 'CONFLICT',
  'EXACT_DUPLICATE', 'POTENTIAL_DUPLICATE', 'CANONICAL', 'SUPERSEDED'
);
create type public.measurement_lineage_kind as enum (
  'ORIGINAL', 'CORRECTION', 'REVERSAL', 'REFUND', 'SUPERSESSION'
);
create type public.measurement_metric_kind as enum (
  'ACTIVATION', 'RETENTION', 'QUALIFIED_LEAD', 'PURCHASE', 'REVENUE',
  'COST', 'CAC', 'CPA', 'LTV', 'REFUND_RATE', 'CONTRIBUTION_MARGIN',
  'PAYBACK_PERIOD', 'OTHER'
);
create type public.measurement_attribution_status as enum (
  'ACTIVE', 'SUPERSEDED', 'REJECTED'
);
create type public.measurement_outcome_type as enum (
  'BEHAVIORAL_EVENT', 'FINANCIAL_ENTRY'
);
create type public.measurement_watermark_status as enum (
  'COMPLETE', 'PARTIAL', 'STALE'
);
create type public.measurement_coverage_status as enum (
  'COMPLETE', 'PARTIAL', 'UNAVAILABLE', 'UNKNOWN', 'CONFLICTED'
);
create type public.measurement_quality_status as enum (
  'PASS', 'PARTIAL', 'FAIL'
);
create type public.measurement_comparability as enum (
  'COMPARABLE', 'PARTIAL', 'NOT_COMPARABLE'
);

-- M0's affected-use names are retained.  The extra names cover the database
-- quality statuses described by the M1 brief without changing M0 semantics.
create type public.measurement_affected_use as enum (
  'FUNNEL_ANALYSIS', 'RETENTION_ANALYSIS', 'REVENUE_ANALYSIS',
  'CONTRIBUTION_MARGIN_ANALYSIS', 'ATTRIBUTION_REPORTING',
  'EXPERIMENT_ANALYSIS', 'GROWTH_DIAGNOSIS', 'ACTIVATION_ANALYSIS',
  'UNIT_ECONOMICS', 'PERIOD_COMPARISON'
);
create type public.measurement_snapshot_record_kind as enum (
  'BEHAVIORAL_EVENT', 'FINANCIAL_ENTRY', 'EVENT_DEFINITION',
  'METRIC_DEFINITION', 'IDENTITY_DEFINITION', 'IDENTITY_LINK',
  'ATTRIBUTION_CLAIM', 'SOURCE_WATERMARK', 'FINANCIAL_COVERAGE',
  'QUALITY_ASSESSMENT'
);

create table public.measurement_import_runs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  business_id uuid not null,
  requested_by uuid not null references auth.users (id) on delete restrict,
  idempotency_key text not null,
  input_hash text not null,
  input_format text not null default 'JSON',
  atomicity_policy text not null default 'ROW_ISOLATED',
  status public.measurement_import_status not null default 'OPEN',
  row_count integer not null default 0,
  accepted_count integer not null default 0,
  rejected_count integer not null default 0,
  committed_count integer not null default 0,
  duplicate_count integer not null default 0,
  error_message text,
  committed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, tenant_id, business_id),
  unique (tenant_id, business_id, requested_by, idempotency_key),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete cascade,
  constraint measurement_import_key_length check (char_length(btrim(idempotency_key)) between 1 and 200),
  constraint measurement_import_hash check (input_hash ~ '^[a-f0-9]{64}$'),
  constraint measurement_import_format check (upper(input_format) in ('JSON', 'CSV')),
  constraint measurement_import_atomicity check (atomicity_policy = 'ROW_ISOLATED'),
  constraint measurement_import_counts check (
    row_count >= 0 and accepted_count >= 0 and rejected_count >= 0
    and committed_count >= 0 and duplicate_count >= 0
  )
);

create table public.measurement_staging_records (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  business_id uuid not null,
  import_run_id uuid not null,
  row_number integer not null,
  record_type public.measurement_record_type,
  event_definition_id uuid,
  event_definition_version integer,
  canonical_event_name text,
  input_hash text not null,
  record_data jsonb not null default '{}'::jsonb,
  status public.measurement_staging_status not null default 'PENDING',
  error_code text,
  error_message text,
  duplicate_status public.measurement_duplicate_status not null default 'UNASSESSED',
  canonical_event_id uuid,
  canonical_financial_entry_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, tenant_id, business_id),
  unique (import_run_id, row_number),
  foreign key (import_run_id, tenant_id, business_id)
    references public.measurement_import_runs (id, tenant_id, business_id) on delete cascade,
  constraint measurement_staging_row_positive check (row_number > 0),
  constraint measurement_staging_hash check (input_hash ~ '^[a-f0-9]{64}$'),
  constraint measurement_staging_definition_version check (event_definition_version is null or event_definition_version > 0),
  constraint measurement_staging_event_name check (canonical_event_name is null or char_length(btrim(canonical_event_name)) between 1 and 200),
  constraint measurement_staging_record_object check (jsonb_typeof(record_data) = 'object' and pg_column_size(record_data) <= 131072),
  constraint measurement_staging_error_bounds check (
    (error_code is null or char_length(error_code) between 1 and 80)
    and (error_message is null or char_length(error_message) between 1 and 1000)
  ),
  constraint measurement_staging_canonical_target check (
    (canonical_event_id is null or canonical_financial_entry_id is null)
    and (status <> 'COMMITTED' or canonical_event_id is not null or canonical_financial_entry_id is not null)
  )
  -- Canonical target FKs are added after the canonical tables are declared.
  -- Keeping staging before canonical tables makes the migration's dependency
  -- order explicit and avoids forward-reference DDL failures.
);

create table public.measurement_event_definitions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  business_id uuid not null,
  canonical_event_name text not null,
  version integer not null,
  status public.measurement_definition_status not null default 'DRAFT',
  effective_from timestamptz not null,
  effective_until timestamptz,
  mapping_rule jsonb not null default '{}'::jsonb,
  required_fields jsonb not null default '[]'::jsonb,
  source_constraints jsonb not null default '{}'::jsonb,
  definition_hash text not null default repeat('0', 64),
  approved_by uuid references auth.users (id) on delete restrict,
  approved_at timestamptz,
  supersedes_definition_id uuid,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, tenant_id, business_id),
  unique (business_id, canonical_event_name, version),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete cascade,
  foreign key (supersedes_definition_id, tenant_id, business_id)
    references public.measurement_event_definitions (id, tenant_id, business_id) on delete restrict,
  constraint measurement_event_definition_name check (char_length(btrim(canonical_event_name)) between 1 and 200),
  constraint measurement_event_definition_version check (version > 0),
  constraint measurement_event_definition_period check (effective_until is null or effective_until > effective_from),
  constraint measurement_event_definition_hash check (definition_hash ~ '^[a-f0-9]{64}$'),
  constraint measurement_event_definition_json check (
    jsonb_typeof(mapping_rule) = 'object'
    and jsonb_typeof(required_fields) = 'array'
    and jsonb_typeof(source_constraints) = 'object'
    and pg_column_size(mapping_rule) + pg_column_size(required_fields) + pg_column_size(source_constraints) <= 131072
  ),
  constraint measurement_event_definition_approval check (
    (status in ('APPROVED', 'SUPERSEDED', 'ARCHIVED')) = (approved_by is not null and approved_at is not null)
  )
);

create table public.measurement_metric_definitions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  business_id uuid not null,
  metric_key text not null,
  kind public.measurement_metric_kind not null,
  version integer not null,
  status public.measurement_definition_status not null default 'DRAFT',
  owner_id uuid not null references auth.users (id) on delete restrict,
  approved_by uuid references auth.users (id) on delete restrict,
  approved_at timestamptz,
  effective_from timestamptz not null,
  effective_until timestamptz,
  event_names jsonb not null default '[]'::jsonb,
  financial_entry_kinds jsonb not null default '[]'::jsonb,
  included_cost_categories jsonb not null default '[]'::jsonb,
  reporting_currency text,
  cohort_window jsonb,
  definition_payload jsonb not null default '{}'::jsonb,
  definition_hash text not null default repeat('0', 64),
  supersedes_definition_id uuid,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, tenant_id, business_id),
  unique (business_id, metric_key, version),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete cascade,
  foreign key (supersedes_definition_id, tenant_id, business_id)
    references public.measurement_metric_definitions (id, tenant_id, business_id) on delete restrict,
  constraint measurement_metric_definition_key check (char_length(btrim(metric_key)) between 1 and 200),
  constraint measurement_metric_definition_version check (version > 0),
  constraint measurement_metric_definition_period check (effective_until is null or effective_until > effective_from),
  constraint measurement_metric_definition_hash check (definition_hash ~ '^[a-f0-9]{64}$'),
  constraint measurement_metric_definition_json check (
    jsonb_typeof(event_names) = 'array'
    and jsonb_typeof(financial_entry_kinds) = 'array'
    and jsonb_typeof(included_cost_categories) = 'array'
    and jsonb_typeof(definition_payload) = 'object'
    and (cohort_window is null or jsonb_typeof(cohort_window) = 'object')
    and pg_column_size(event_names) + pg_column_size(financial_entry_kinds)
      + pg_column_size(included_cost_categories) + pg_column_size(definition_payload)
      + coalesce(pg_column_size(cohort_window), 0) <= 131072
  ),
  constraint measurement_metric_definition_currency check (
    reporting_currency is null or reporting_currency ~ '^[A-Z]{3}$'
  ),
  constraint measurement_metric_definition_approval check (
    (status in ('APPROVED', 'SUPERSEDED', 'ARCHIVED')) = (approved_by is not null and approved_at is not null)
  )
);

create table public.measurement_identity_definitions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  business_id uuid not null,
  identity_key text not null,
  version integer not null,
  status public.measurement_definition_status not null default 'DRAFT',
  effective_from timestamptz not null,
  effective_until timestamptz,
  identity_kinds jsonb not null default '[]'::jsonb,
  resolution_rules jsonb not null default '{}'::jsonb,
  definition_hash text not null default repeat('0', 64),
  supersedes_definition_id uuid,
  approved_by uuid references auth.users (id) on delete restrict,
  approved_at timestamptz,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, tenant_id, business_id),
  unique (business_id, identity_key, version),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete cascade,
  foreign key (supersedes_definition_id, tenant_id, business_id)
    references public.measurement_identity_definitions (id, tenant_id, business_id) on delete restrict,
  constraint measurement_identity_definition_key check (char_length(btrim(identity_key)) between 1 and 200),
  constraint measurement_identity_definition_version check (version > 0),
  constraint measurement_identity_definition_period check (effective_until is null or effective_until > effective_from),
  constraint measurement_identity_definition_hash check (definition_hash ~ '^[a-f0-9]{64}$'),
  constraint measurement_identity_definition_json check (
    jsonb_typeof(identity_kinds) = 'array'
    and jsonb_array_length(identity_kinds) > 0
    and jsonb_typeof(resolution_rules) = 'object'
    and pg_column_size(identity_kinds) + pg_column_size(resolution_rules) <= 131072
  ),
  constraint measurement_identity_definition_approval check (
    (status in ('APPROVED', 'SUPERSEDED', 'ARCHIVED')) = (approved_by is not null and approved_at is not null)
  )
);

create table public.measurement_events (
  id uuid primary key,
  tenant_id uuid not null,
  business_id uuid not null,
  event_name text not null,
  event_version text not null default '1',
  event_definition_id uuid not null,
  event_definition_version integer not null,
  occurred_at timestamptz not null,
  received_at timestamptz not null,
  identifiers jsonb not null default '[]'::jsonb,
  source_provider text not null,
  source_identity text not null,
  source_record_id text not null,
  provider_event_id text,
  canonical_idempotency_key text not null,
  input_hash text not null,
  duplicate_status public.measurement_duplicate_status not null default 'UNIQUE',
  lineage_kind public.measurement_lineage_kind not null default 'ORIGINAL',
  lineage_target_id uuid,
  lineage_reason text,
  properties jsonb not null default '{}'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (id, tenant_id, business_id),
  unique (business_id, source_provider, source_identity, canonical_idempotency_key),
  unique (business_id, source_provider, source_identity, source_record_id),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete cascade,
  foreign key (event_definition_id, tenant_id, business_id)
    references public.measurement_event_definitions (id, tenant_id, business_id) on delete restrict,
  foreign key (lineage_target_id, tenant_id, business_id)
    references public.measurement_events (id, tenant_id, business_id) on delete restrict,
  constraint measurement_event_name check (char_length(btrim(event_name)) between 1 and 200),
  constraint measurement_event_version check (char_length(btrim(event_version)) between 1 and 80),
  constraint measurement_event_definition_version check (event_definition_version > 0),
  constraint measurement_event_identifiers check (jsonb_typeof(identifiers) = 'array' and pg_column_size(identifiers) <= 65536),
  constraint measurement_event_hash check (input_hash ~ '^[a-f0-9]{64}$'),
  constraint measurement_event_source_bounds check (
    char_length(btrim(source_provider)) between 1 and 120
    and char_length(btrim(source_identity)) between 1 and 200
    and char_length(btrim(source_record_id)) between 1 and 240
    and char_length(btrim(canonical_idempotency_key)) between 1 and 240
  ),
  constraint measurement_event_lineage check (
    (lineage_kind = 'ORIGINAL' and lineage_target_id is null)
    or (lineage_kind <> 'ORIGINAL' and lineage_target_id is not null)
  ),
  constraint measurement_event_json check (
    jsonb_typeof(properties) = 'object' and jsonb_typeof(metadata) = 'object'
    and pg_column_size(properties) + pg_column_size(metadata) <= 131072
  )
);

create table public.measurement_financial_entries (
  id uuid primary key,
  tenant_id uuid not null,
  business_id uuid not null,
  entry_kind public.measurement_financial_entry_kind not null,
  amount_minor numeric(38,0) not null,
  currency text not null,
  identifiers jsonb not null default '[]'::jsonb,
  campaign_id text,
  channel_id text,
  cost_category text,
  related_outcome_id uuid,
  related_outcome_type public.measurement_outcome_type,
  occurred_at timestamptz not null,
  received_at timestamptz not null,
  source_provider text not null,
  source_identity text not null,
  source_record_id text not null,
  provider_entry_id text,
  canonical_idempotency_key text not null,
  input_hash text not null,
  duplicate_status public.measurement_duplicate_status not null default 'UNIQUE',
  lineage_kind public.measurement_lineage_kind not null default 'ORIGINAL',
  lineage_target_id uuid,
  lineage_reason text,
  exchange_rate jsonb,
  recognition_metadata jsonb not null default '{}'::jsonb,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (id, tenant_id, business_id),
  unique (business_id, source_provider, source_identity, canonical_idempotency_key),
  unique (business_id, source_provider, source_identity, source_record_id),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete cascade,
  foreign key (lineage_target_id, tenant_id, business_id)
    references public.measurement_financial_entries (id, tenant_id, business_id) on delete restrict,
  constraint measurement_financial_amount check (amount_minor > 0),
  constraint measurement_financial_currency check (currency ~ '^[A-Z]{3}$'),
  constraint measurement_financial_identifiers check (
    jsonb_typeof(identifiers) = 'array' and pg_column_size(identifiers) <= 65536
  ),
  constraint measurement_financial_marketing_linkage check (
    (campaign_id is null or char_length(btrim(campaign_id)) between 1 and 200)
    and (channel_id is null or char_length(btrim(channel_id)) between 1 and 200)
  ),
  constraint measurement_financial_cost_category check (
    entry_kind not in ('COST', 'FEE', 'TAX', 'AD_SPEND', 'PROCESSING_FEE', 'VARIABLE_COST', 'FULFILMENT_COST', 'OTHER_COST')
    or char_length(btrim(coalesce(cost_category, ''))) between 1 and 200
  ),
  constraint measurement_financial_refund_lineage check (
    (entry_kind = 'REFUND' and lineage_kind = 'REFUND' and lineage_target_id is not null)
    or (entry_kind <> 'REFUND' and (lineage_kind = 'ORIGINAL' or lineage_target_id is not null))
  ),
  constraint measurement_financial_lineage check (
    (lineage_kind = 'ORIGINAL' and lineage_target_id is null)
    or (lineage_kind <> 'ORIGINAL' and lineage_target_id is not null)
  ),
  constraint measurement_financial_related_outcome check (
    (related_outcome_id is null and related_outcome_type is null)
    or (related_outcome_id is not null and related_outcome_type is not null)
  ),
  constraint measurement_financial_hash check (input_hash ~ '^[a-f0-9]{64}$'),
  constraint measurement_financial_source_bounds check (
    char_length(btrim(source_provider)) between 1 and 120
    and char_length(btrim(source_identity)) between 1 and 200
    and char_length(btrim(source_record_id)) between 1 and 240
    and char_length(btrim(canonical_idempotency_key)) between 1 and 240
  ),
  constraint measurement_financial_json check (
    exchange_rate is null or jsonb_typeof(exchange_rate) = 'object'
  )
);

alter table public.measurement_staging_records
  add constraint measurement_staging_event_target_fkey
    foreign key (canonical_event_id, tenant_id, business_id)
    references public.measurement_events (id, tenant_id, business_id) on delete restrict,
  add constraint measurement_staging_financial_target_fkey
    foreign key (canonical_financial_entry_id, tenant_id, business_id)
    references public.measurement_financial_entries (id, tenant_id, business_id) on delete restrict;

create unique index measurement_event_definitions_one_active
  on public.measurement_event_definitions (business_id, canonical_event_name)
  where status = 'APPROVED';
create unique index measurement_metric_definitions_one_active
  on public.measurement_metric_definitions (business_id, metric_key)
  where status = 'APPROVED';
create unique index measurement_identity_definitions_one_active
  on public.measurement_identity_definitions (business_id, identity_key)
  where status = 'APPROVED';

create table public.measurement_identity_links (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  business_id uuid not null,
  identity_definition_id uuid not null,
  identity_definition_version integer not null,
  version integer not null,
  identity_kind public.measurement_identity_kind not null,
  identity_value_hash text not null,
  resolved_entity_kind text,
  resolved_entity_id text,
  status public.measurement_identity_status not null default 'UNRESOLVED',
  confidence numeric(5,4),
  resolution_method text not null,
  source_provider text,
  source_identity text,
  valid_from timestamptz,
  valid_until timestamptz,
  supersedes_link_id uuid,
  provenance_hash text not null,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (id, tenant_id, business_id),
  unique (business_id, identity_kind, identity_value_hash, version),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete cascade,
  foreign key (identity_definition_id, tenant_id, business_id)
    references public.measurement_identity_definitions (id, tenant_id, business_id) on delete restrict,
  foreign key (supersedes_link_id, tenant_id, business_id)
    references public.measurement_identity_links (id, tenant_id, business_id) on delete restrict,
  constraint measurement_identity_definition_version check (identity_definition_version > 0),
  constraint measurement_identity_version check (version > 0),
  constraint measurement_identity_hash check (identity_value_hash ~ '^[a-f0-9]{64}$'),
  constraint measurement_identity_confidence check (confidence is null or confidence between 0 and 1),
  constraint measurement_identity_provenance_hash check (provenance_hash ~ '^[a-f0-9]{64}$'),
  constraint measurement_identity_resolution check (
    (status = 'RESOLVED' and resolved_entity_kind in ('USER', 'CUSTOMER', 'ACCOUNT') and resolved_entity_id is not null and confidence is not null)
    or (status <> 'RESOLVED' and resolved_entity_kind is null and resolved_entity_id is null)
  ),
  constraint measurement_identity_period check (valid_until is null or valid_from is null or valid_until > valid_from)
);

create unique index measurement_identity_links_one_superseder
  on public.measurement_identity_links (supersedes_link_id)
  where supersedes_link_id is not null;

create table public.measurement_attribution_claims (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  business_id uuid not null,
  outcome_record_id uuid not null,
  outcome_record_type public.measurement_outcome_type not null,
  method text not null,
  model_version text not null,
  window_kind text not null,
  window_days integer not null default 0,
  touchpoint_ids jsonb not null default '[]'::jsonb,
  channel text,
  campaign_id text,
  weight numeric(8,6),
  confidence numeric(5,4) not null,
  status public.measurement_attribution_status not null default 'ACTIVE',
  supersedes_claim_id uuid,
  source_provider text,
  source_identity text,
  claim_hash text not null default repeat('0', 64),
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (id, tenant_id, business_id),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete cascade,
  foreign key (supersedes_claim_id, tenant_id, business_id)
    references public.measurement_attribution_claims (id, tenant_id, business_id) on delete restrict,
  constraint measurement_attribution_text check (
    char_length(btrim(method)) between 1 and 120 and char_length(btrim(model_version)) between 1 and 120
  ),
  constraint measurement_attribution_window check (window_kind in ('CLICK_THROUGH', 'VIEW_THROUGH', 'CUSTOM') and window_days >= 0),
  constraint measurement_attribution_json check (jsonb_typeof(touchpoint_ids) = 'array' and pg_column_size(touchpoint_ids) <= 65536),
  constraint measurement_attribution_scores check (confidence between 0 and 1 and (weight is null or weight between 0 and 1))
  ,constraint measurement_attribution_marketing_refs check (
    (channel is null or char_length(btrim(channel)) between 1 and 200)
    and (campaign_id is null or char_length(btrim(campaign_id)) between 1 and 200)
  )
  ,constraint measurement_attribution_claim_hash check (claim_hash ~ '^[a-f0-9]{64}$')
);

create unique index measurement_attribution_one_superseder
  on public.measurement_attribution_claims (supersedes_claim_id)
  where supersedes_claim_id is not null;
create unique index measurement_attribution_claim_hash_unique
  on public.measurement_attribution_claims (business_id, claim_hash);

create table public.measurement_source_watermarks (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  business_id uuid not null,
  source_provider text not null,
  source_identity text not null,
  occurred_through timestamptz not null,
  received_through timestamptz not null,
  captured_at timestamptz not null,
  last_successful_import timestamptz,
  expected_delay_seconds integer not null default 0,
  late_data_threshold_seconds integer not null default 0,
  known_gaps jsonb not null default '[]'::jsonb,
  source_status public.measurement_watermark_status not null,
  source_health text not null default 'UNKNOWN',
  definition_version text,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (id, tenant_id, business_id),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete cascade,
  constraint measurement_watermark_bounds check (
    char_length(btrim(source_provider)) between 1 and 120
    and char_length(btrim(source_identity)) between 1 and 200
    and expected_delay_seconds >= 0
    and late_data_threshold_seconds >= 0
    and source_health in ('HEALTHY', 'DEGRADED', 'BROKEN', 'UNKNOWN')
    and jsonb_typeof(known_gaps) = 'array'
    and pg_column_size(known_gaps) <= 65536
  )
);

create table public.measurement_financial_coverage (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  business_id uuid not null,
  metric_definition_id uuid,
  metric_definition_version integer,
  reporting_currency text not null,
  status public.measurement_coverage_status not null,
  included_cost_categories jsonb not null default '[]'::jsonb,
  missing_cost_categories jsonb not null default '[]'::jsonb,
  component_statuses jsonb not null default '{}'::jsonb,
  evaluated_at timestamptz not null,
  source text not null default 'MANUAL',
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (id, tenant_id, business_id),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete cascade,
  foreign key (metric_definition_id, tenant_id, business_id)
    references public.measurement_metric_definitions (id, tenant_id, business_id) on delete restrict,
  constraint measurement_coverage_currency check (reporting_currency ~ '^[A-Z]{3}$'),
  constraint measurement_coverage_definition check (
    (metric_definition_id is null and metric_definition_version is null)
    or (metric_definition_id is not null and metric_definition_version is not null and metric_definition_version > 0)
  ),
  constraint measurement_coverage_json check (
    jsonb_typeof(included_cost_categories) = 'array'
    and jsonb_typeof(missing_cost_categories) = 'array'
    and jsonb_typeof(component_statuses) = 'object'
    and (
      status = 'COMPLETE' and jsonb_array_length(missing_cost_categories) = 0
      or status in ('PARTIAL', 'UNAVAILABLE', 'CONFLICTED') and jsonb_array_length(missing_cost_categories) > 0
      or status = 'UNKNOWN'
    )
  )
);

create table public.measurement_quality_assessments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  business_id uuid not null,
  window_from timestamptz not null,
  window_to timestamptz not null,
  policy_version text not null,
  status public.measurement_quality_status not null,
  comparability public.measurement_comparability not null,
  use_eligibility jsonb not null,
  issues jsonb not null default '[]'::jsonb,
  input_hash text not null,
  evaluated_at timestamptz not null default now(),
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (id, tenant_id, business_id),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete cascade,
  constraint measurement_quality_window check (window_to > window_from),
  constraint measurement_quality_policy check (char_length(btrim(policy_version)) between 1 and 120),
  constraint measurement_quality_json check (
    jsonb_typeof(use_eligibility) = 'object'
    and jsonb_typeof(issues) = 'array'
    and pg_column_size(use_eligibility) + pg_column_size(issues) <= 262144
  ),
  constraint measurement_quality_hash check (input_hash ~ '^[a-f0-9]{64}$')
);

create table public.measurement_snapshots (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  business_id uuid not null,
  window_from timestamptz not null,
  window_to timestamptz not null,
  revision integer not null,
  effective_at timestamptz not null,
  replaces_snapshot_id uuid,
  behavioral_events jsonb not null default '[]'::jsonb,
  financial_entries jsonb not null default '[]'::jsonb,
  definition_refs jsonb not null default '[]'::jsonb,
  identity_refs jsonb not null default '[]'::jsonb,
  attribution_refs jsonb not null default '[]'::jsonb,
  event_definition_refs jsonb not null default '[]'::jsonb,
  identity_definition_refs jsonb not null default '[]'::jsonb,
  watermark_refs jsonb not null default '[]'::jsonb,
  coverage_refs jsonb not null default '[]'::jsonb,
  quality_assessment_id uuid not null,
  comparability public.measurement_comparability not null,
  content_hash_algorithm text not null default 'SHA-256',
  content_hash text not null,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (id, tenant_id, business_id),
  unique (business_id, window_from, window_to, revision),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete cascade,
  foreign key (replaces_snapshot_id, tenant_id, business_id)
    references public.measurement_snapshots (id, tenant_id, business_id) on delete restrict,
  foreign key (quality_assessment_id, tenant_id, business_id)
    references public.measurement_quality_assessments (id, tenant_id, business_id) on delete restrict,
  constraint measurement_snapshot_revision check (revision > 0),
  constraint measurement_snapshot_window check (window_to > window_from),
  constraint measurement_snapshot_replacement check ((revision = 1 and replaces_snapshot_id is null) or (revision > 1 and replaces_snapshot_id is not null)),
  constraint measurement_snapshot_hash_algorithm check (content_hash_algorithm = 'SHA-256'),
  constraint measurement_snapshot_hash check (content_hash ~ '^[a-f0-9]{64}$'),
  constraint measurement_snapshot_arrays check (
    jsonb_typeof(behavioral_events) = 'array'
    and jsonb_typeof(financial_entries) = 'array'
    and jsonb_typeof(definition_refs) = 'array'
    and jsonb_typeof(identity_refs) = 'array'
    and jsonb_typeof(attribution_refs) = 'array'
    and jsonb_typeof(event_definition_refs) = 'array'
    and jsonb_typeof(identity_definition_refs) = 'array'
    and jsonb_typeof(watermark_refs) = 'array'
    and jsonb_typeof(coverage_refs) = 'array'
  )
);

create table public.measurement_snapshot_records (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  business_id uuid not null,
  snapshot_id uuid not null,
  record_kind public.measurement_snapshot_record_kind not null,
  record_id uuid not null,
  record_version integer,
  record_hash text not null,
  record_order integer not null,
  created_at timestamptz not null default now(),
  unique (id, tenant_id, business_id),
  unique (snapshot_id, record_kind, record_id),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete cascade,
  foreign key (snapshot_id, tenant_id, business_id)
    references public.measurement_snapshots (id, tenant_id, business_id) on delete restrict,
  constraint measurement_snapshot_record_hash check (record_hash ~ '^[a-f0-9]{64}$'),
  constraint measurement_snapshot_record_version check (record_version is null or record_version > 0),
  constraint measurement_snapshot_record_order check (record_order > 0)
);

-- Composite lookups are part of the authorization boundary, not only query
-- performance.  Independent tenant_id/business_id FKs would permit mismatches.
create index measurement_import_runs_business_idx on public.measurement_import_runs (tenant_id, business_id, created_at desc);
create index measurement_staging_run_idx on public.measurement_staging_records (tenant_id, business_id, import_run_id, row_number);
create index measurement_events_window_idx on public.measurement_events (tenant_id, business_id, occurred_at);
create index measurement_financial_window_idx on public.measurement_financial_entries (tenant_id, business_id, occurred_at);
create index measurement_identity_business_idx on public.measurement_identity_links (tenant_id, business_id, identity_value_hash, version desc);
create index measurement_quality_window_idx on public.measurement_quality_assessments (tenant_id, business_id, window_from, window_to);
create index measurement_snapshot_business_idx on public.measurement_snapshots (tenant_id, business_id, window_from, window_to, revision desc);
create index measurement_snapshot_records_snapshot_idx on public.measurement_snapshot_records (tenant_id, business_id, snapshot_id, record_kind, record_order);

-- Supabase hosted projects place pgcrypto in `extensions`, while local
-- projects commonly expose it in `public`.  Keep that compatibility detail in
-- one fixed-path helper and call the helper with an explicit schema below.
create or replace function public.measurement_sha256(value text)
returns text
language sql
immutable
strict
set search_path = public, extensions, pg_temp
as $$
  select encode(extensions.digest(convert_to(value, 'UTF8'), 'sha256'), 'hex');
$$;

create or replace function public.measurement_uuid()
returns uuid
language sql
volatile
set search_path = public, extensions, pg_temp
as $$
  select extensions.gen_random_uuid();
$$;

create or replace function public.measurement_exchange_rate_valid(value jsonb)
returns boolean
language plpgsql
immutable
strict
set search_path = ''
as $$
declare
  parsed_rate numeric;
  parsed_observed_at timestamptz;
begin
  if jsonb_typeof(value) <> 'object'
     or coalesce(value ->> 'reportingCurrency', '') !~ '^[A-Z]{3}$'
     or char_length(btrim(coalesce(value ->> 'source', ''))) not between 1 and 200
     or nullif(value ->> 'rate', '') is null
     or nullif(value ->> 'observedAt', '') is null then
    return false;
  end if;
  parsed_rate := (value ->> 'rate')::numeric;
  parsed_observed_at := (value ->> 'observedAt')::timestamptz;
  return parsed_rate > 0 and parsed_observed_at is not null;
exception when others then
  return false;
end;
$$;

create or replace function public.measurement_has_required_fields(value jsonb, required_fields jsonb)
returns boolean
language sql
immutable
strict
set search_path = ''
as $$
  select jsonb_typeof(value) = 'object'
    and jsonb_typeof(required_fields) = 'array'
    and not exists (
      select 1
      from jsonb_array_elements_text(required_fields) required(field_path)
      where btrim(required.field_path) = ''
         or value #> string_to_array(required.field_path, '.') is null
         or value #> string_to_array(required.field_path, '.') = 'null'::jsonb
    );
$$;

create or replace function public.measurement_required_fields_valid(required_fields jsonb)
returns boolean
language sql
immutable
strict
set search_path = ''
as $$
  select jsonb_typeof(required_fields) = 'array'
    and not exists (
      select 1
      from jsonb_array_elements(required_fields) required(field_path)
      where jsonb_typeof(required.field_path) <> 'string'
         or char_length(btrim(required.field_path #>> '{}')) not between 1 and 200
         or required.field_path #>> '{}' !~ '^[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)*$'
    );
$$;

create or replace function public.measurement_identity_kinds_valid(identity_kinds jsonb)
returns boolean
language sql
immutable
strict
set search_path = ''
as $$
  select jsonb_typeof(identity_kinds) = 'array'
    and jsonb_array_length(identity_kinds) > 0
    and not exists (
      select 1
      from jsonb_array_elements(identity_kinds) item(value)
      where jsonb_typeof(item.value) <> 'string'
         or upper(item.value #>> '{}') not in ('ANONYMOUS', 'DEVICE', 'SESSION', 'USER', 'CUSTOMER', 'ACCOUNT')
    )
    and jsonb_array_length(identity_kinds) = (
      select count(distinct upper(item.value #>> '{}'))
      from jsonb_array_elements(identity_kinds) item(value)
    );
$$;

create or replace function public.measurement_identity_refs_valid(identity_refs jsonb)
returns boolean
language sql
immutable
strict
set search_path = ''
as $$
  select jsonb_typeof(identity_refs) = 'array'
    and not exists (
      select 1
      from jsonb_array_elements(identity_refs) item(value)
      where jsonb_typeof(item.value) <> 'object'
         or upper(coalesce(item.value ->> 'kind', '')) not in ('ANONYMOUS', 'DEVICE', 'SESSION', 'USER', 'CUSTOMER', 'ACCOUNT')
         or coalesce(item.value ->> 'value', '') !~ '^[a-f0-9]{64}$'
    );
$$;

create or replace function public.measurement_coverage_components_valid(component_statuses jsonb)
returns boolean
language sql
immutable
strict
set search_path = ''
as $$
  select jsonb_typeof(component_statuses) = 'object'
    and not exists (
      select 1
      from jsonb_each_text(component_statuses) component(name, status)
      where component.name not in (
        'REVENUE', 'REFUNDS', 'AD_SPEND', 'PROCESSING_FEES', 'VARIABLE_COSTS',
        'FULFILMENT', 'TAXES', 'OTHER_REQUIRED_COSTS', 'CURRENCY_CONVERSION'
      )
         or component.status not in ('COMPLETE', 'PARTIAL', 'UNAVAILABLE', 'UNKNOWN', 'CONFLICTED')
    );
$$;

alter table public.measurement_financial_entries
  add constraint measurement_financial_exchange_rate_shape check (
    exchange_rate is null or public.measurement_exchange_rate_valid(exchange_rate)
  );

alter table public.measurement_event_definitions
  add constraint measurement_event_definition_required_fields check (
    public.measurement_required_fields_valid(required_fields)
  );

alter table public.measurement_identity_definitions
  add constraint measurement_identity_definition_kinds check (
    public.measurement_identity_kinds_valid(identity_kinds)
  );

alter table public.measurement_events
  add constraint measurement_event_identifier_hashes check (
    public.measurement_identity_refs_valid(identifiers)
  );

alter table public.measurement_financial_entries
  add constraint measurement_financial_identifier_hashes check (
    public.measurement_identity_refs_valid(identifiers)
  );

alter table public.measurement_financial_coverage
  add constraint measurement_coverage_component_statuses check (
    public.measurement_coverage_components_valid(component_statuses)
  );

create or replace function public.measurement_set_definition_hash()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_table_name = 'measurement_event_definitions' then
    new.definition_hash := public.measurement_sha256(jsonb_build_object(
      'tenantId', new.tenant_id, 'businessId', new.business_id,
      'canonicalEventName', new.canonical_event_name, 'version', new.version,
      'effectiveFrom', new.effective_from, 'mappingRule', new.mapping_rule,
      'requiredFields', new.required_fields, 'sourceConstraints', new.source_constraints,
      'supersedesDefinitionId', new.supersedes_definition_id
    )::text);
  elsif tg_table_name = 'measurement_metric_definitions' then
    new.definition_hash := public.measurement_sha256(jsonb_build_object(
      'tenantId', new.tenant_id, 'businessId', new.business_id,
      'metricKey', new.metric_key, 'kind', new.kind, 'version', new.version,
      'effectiveFrom', new.effective_from, 'eventNames', new.event_names,
      'financialEntryKinds', new.financial_entry_kinds,
      'includedCostCategories', new.included_cost_categories,
      'reportingCurrency', new.reporting_currency, 'cohortWindow', new.cohort_window,
      'definitionPayload', new.definition_payload,
      'supersedesDefinitionId', new.supersedes_definition_id
    )::text);
  elsif tg_table_name = 'measurement_identity_definitions' then
    new.definition_hash := public.measurement_sha256(jsonb_build_object(
      'tenantId', new.tenant_id, 'businessId', new.business_id,
      'identityKey', new.identity_key, 'version', new.version,
      'effectiveFrom', new.effective_from, 'identityKinds', new.identity_kinds,
      'resolutionRules', new.resolution_rules,
      'supersedesDefinitionId', new.supersedes_definition_id
    )::text);
  end if;
  return new;
end;
$$;

create trigger measurement_event_definition_hash
before insert on public.measurement_event_definitions
for each row execute function public.measurement_set_definition_hash();
create trigger measurement_metric_definition_hash
before insert on public.measurement_metric_definitions
for each row execute function public.measurement_set_definition_hash();
create trigger measurement_identity_definition_hash
before insert on public.measurement_identity_definitions
for each row execute function public.measurement_set_definition_hash();

create or replace function public.measurement_business_erasure_authorized(
  p_business_id uuid
)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
    from product_brain_private.business_erasure_authorizations erasure
    where erasure.transaction_id = txid_current()
      and erasure.business_id = p_business_id
      and erasure.actor_user_id = auth.uid()
  );
$$;

create or replace function public.measurement_guard_definition_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  old_semantics jsonb;
  new_semantics jsonb;
begin
  if tg_op = 'DELETE'
     and public.measurement_business_erasure_authorized(old.business_id) then
    return old;
  end if;
  if tg_op = 'DELETE' then
    raise exception using errcode = '42501', message = 'Measurement definitions are versioned and cannot be deleted.';
  end if;
  old_semantics := to_jsonb(old) - array['status', 'approved_by', 'approved_at', 'effective_until', 'updated_at'];
  new_semantics := to_jsonb(new) - array['status', 'approved_by', 'approved_at', 'effective_until', 'updated_at'];
  if old_semantics is distinct from new_semantics then
    raise exception using errcode = '42501', message = 'Changing a Measurement definition requires a new version.';
  end if;
  if coalesce(current_setting('app.measurement_internal', true), '') <> '1' then
    raise exception using errcode = '42501', message = 'Measurement definition lifecycle changes require a governed operation.';
  end if;
  if old.status = 'DRAFT' and new.status = 'APPROVED'
     and new.approved_by is not null and new.approved_at is not null then
    return new;
  end if;
  if old.status = 'APPROVED' and new.status in ('SUPERSEDED', 'ARCHIVED')
     and new.approved_by = old.approved_by and new.approved_at = old.approved_at then
    return new;
  end if;
  raise exception using errcode = '42501', message = 'Invalid Measurement definition lifecycle transition.';
end;
$$;

create trigger measurement_event_definition_versioned
before update or delete on public.measurement_event_definitions
for each row execute function public.measurement_guard_definition_mutation();
create trigger measurement_metric_definition_versioned
before update or delete on public.measurement_metric_definitions
for each row execute function public.measurement_guard_definition_mutation();
create trigger measurement_identity_definition_versioned
before update or delete on public.measurement_identity_definitions
for each row execute function public.measurement_guard_definition_mutation();

create or replace function public.measurement_set_identity_provenance_hash()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.provenance_hash := public.measurement_sha256(jsonb_build_object(
    'tenantId', new.tenant_id, 'businessId', new.business_id,
    'identityDefinitionId', new.identity_definition_id,
    'identityDefinitionVersion', new.identity_definition_version,
    'version', new.version, 'identityKind', new.identity_kind,
    'identityValueHash', new.identity_value_hash,
    'resolvedEntityKind', new.resolved_entity_kind,
    'resolvedEntityId', new.resolved_entity_id, 'status', new.status,
    'confidence', new.confidence, 'resolutionMethod', new.resolution_method,
    'sourceProvider', new.source_provider, 'sourceIdentity', new.source_identity,
    'validFrom', new.valid_from, 'validUntil', new.valid_until,
    'supersedesLinkId', new.supersedes_link_id
  )::text);
  return new;
end;
$$;

create trigger measurement_identity_provenance_hash
before insert on public.measurement_identity_links
for each row execute function public.measurement_set_identity_provenance_hash();

create or replace function public.measurement_set_attribution_claim_hash()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.claim_hash := public.measurement_sha256(jsonb_build_object(
    'tenantId', new.tenant_id, 'businessId', new.business_id,
    'outcomeRecordId', new.outcome_record_id, 'outcomeRecordType', new.outcome_record_type,
    'method', new.method, 'modelVersion', new.model_version,
    'windowKind', new.window_kind, 'windowDays', new.window_days,
    'touchpointIds', new.touchpoint_ids, 'channel', new.channel,
    'campaignId', new.campaign_id, 'weight', new.weight, 'confidence', new.confidence,
    'supersedesClaimId', new.supersedes_claim_id,
    'sourceProvider', new.source_provider, 'sourceIdentity', new.source_identity
  )::text);
  return new;
end;
$$;

create trigger measurement_attribution_claim_hash
before insert on public.measurement_attribution_claims
for each row execute function public.measurement_set_attribution_claim_hash();

create or replace function public.measurement_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger measurement_import_runs_set_updated_at
before update on public.measurement_import_runs
for each row execute function public.measurement_set_updated_at();
create trigger measurement_staging_set_updated_at
before update on public.measurement_staging_records
for each row execute function public.measurement_set_updated_at();
create trigger measurement_event_definitions_set_updated_at
before update on public.measurement_event_definitions
for each row execute function public.measurement_set_updated_at();
create trigger measurement_metric_definitions_set_updated_at
before update on public.measurement_metric_definitions
for each row execute function public.measurement_set_updated_at();
create trigger measurement_identity_definitions_set_updated_at
before update on public.measurement_identity_definitions
for each row execute function public.measurement_set_updated_at();

create or replace function public.measurement_block_canonical_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE'
     and public.measurement_business_erasure_authorized(old.business_id) then
    return old;
  end if;
  raise exception using errcode = '42501', message = 'Canonical Measurement history is append-only.';
end;
$$;

create trigger measurement_events_append_only
before update or delete on public.measurement_events
for each row execute function public.measurement_block_canonical_mutation();
create trigger measurement_financial_append_only
before update or delete on public.measurement_financial_entries
for each row execute function public.measurement_block_canonical_mutation();
create trigger measurement_identity_append_only
before update or delete on public.measurement_identity_links
for each row execute function public.measurement_block_canonical_mutation();
create trigger measurement_attribution_append_only
before update or delete on public.measurement_attribution_claims
for each row execute function public.measurement_block_canonical_mutation();
create trigger measurement_watermark_append_only
before update or delete on public.measurement_source_watermarks
for each row execute function public.measurement_block_canonical_mutation();
create trigger measurement_coverage_append_only
before update or delete on public.measurement_financial_coverage
for each row execute function public.measurement_block_canonical_mutation();
create trigger measurement_quality_append_only
before update or delete on public.measurement_quality_assessments
for each row execute function public.measurement_block_canonical_mutation();
create trigger measurement_snapshot_append_only
before update or delete on public.measurement_snapshots
for each row execute function public.measurement_block_canonical_mutation();
create trigger measurement_snapshot_records_append_only
before update or delete on public.measurement_snapshot_records
for each row execute function public.measurement_block_canonical_mutation();

create or replace function public.measurement_guard_staging_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  run_status public.measurement_import_status;
begin
  if tg_op = 'DELETE'
     and public.measurement_business_erasure_authorized(old.business_id) then
    return old;
  end if;
  select status into run_status
  from public.measurement_import_runs
  where id = old.import_run_id and tenant_id = old.tenant_id and business_id = old.business_id;
  if run_status is null or run_status in ('COMMITTED', 'CANCELLED')
     or coalesce(current_setting('app.measurement_internal', true), '') <> '1' then
    raise exception using errcode = '42501', message = 'Measurement staging is mutable only while an import is open.';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger measurement_staging_guard_update
before update or delete on public.measurement_staging_records
for each row execute function public.measurement_guard_staging_mutation();

create or replace function public.measurement_validate_lineage()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  target_tenant uuid;
  target_business uuid;
begin
  if new.lineage_target_id is null then
    return new;
  end if;
  if new.lineage_target_id = new.id then
    raise exception using errcode = '23514', message = 'Measurement lineage cannot reference itself.';
  end if;
  if tg_table_name = 'measurement_events' then
    select tenant_id, business_id into target_tenant, target_business
    from public.measurement_events where id = new.lineage_target_id;
  else
    select tenant_id, business_id into target_tenant, target_business
    from public.measurement_financial_entries where id = new.lineage_target_id;
  end if;
  if target_tenant is null or target_tenant is distinct from new.tenant_id or target_business is distinct from new.business_id then
    raise exception using errcode = '23514', message = 'Measurement lineage must stay inside one tenant and business.';
  end if;
  return new;
end;
$$;

create trigger measurement_events_validate_lineage
before insert on public.measurement_events
for each row execute function public.measurement_validate_lineage();
create trigger measurement_financial_validate_lineage
before insert on public.measurement_financial_entries
for each row execute function public.measurement_validate_lineage();

create or replace function public.measurement_validate_financial_outcome()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  target_tenant uuid;
  target_business uuid;
begin
  if new.related_outcome_id is null then
    return new;
  end if;
  if new.related_outcome_type = 'BEHAVIORAL_EVENT' then
    select tenant_id, business_id into target_tenant, target_business
    from public.measurement_events where id = new.related_outcome_id;
  else
    select tenant_id, business_id into target_tenant, target_business
    from public.measurement_financial_entries where id = new.related_outcome_id;
  end if;
  if target_tenant is null
     or target_tenant is distinct from new.tenant_id
     or target_business is distinct from new.business_id then
    raise exception using errcode = '23514', message = 'A financial related outcome must exist in the same tenant and business.';
  end if;
  return new;
end;
$$;

create trigger measurement_financial_validate_outcome
before insert on public.measurement_financial_entries
for each row execute function public.measurement_validate_financial_outcome();

create or replace function public.measurement_validate_identity_link()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  definition public.measurement_identity_definitions%rowtype;
  superseded_link public.measurement_identity_links%rowtype;
begin
  select * into definition
  from public.measurement_identity_definitions candidate
  where candidate.id = new.identity_definition_id
    and candidate.tenant_id = new.tenant_id
    and candidate.business_id = new.business_id
    and candidate.version = new.identity_definition_version
    and candidate.status = 'APPROVED'
    and candidate.identity_kinds @> jsonb_build_array(new.identity_kind::text)
    and candidate.effective_from <= coalesce(new.valid_from, now())
    and (candidate.effective_until is null or candidate.effective_until > coalesce(new.valid_from, now()));
  if not found then
    raise exception using errcode = '23514', message = 'Identity links require an approved matching business identity definition.';
  end if;
  if new.supersedes_link_id is not null then
    if new.supersedes_link_id = new.id then
      raise exception using errcode = '23514', message = 'An identity link cannot supersede itself.';
    end if;
    select * into superseded_link
    from public.measurement_identity_links link
    where link.id = new.supersedes_link_id
    for share;
    if not found
       or superseded_link.tenant_id is distinct from new.tenant_id
       or superseded_link.business_id is distinct from new.business_id
       or superseded_link.identity_kind is distinct from new.identity_kind
       or superseded_link.identity_value_hash is distinct from new.identity_value_hash
       or new.version <= superseded_link.version then
      raise exception using errcode = '23514', message = 'Identity supersession must target an earlier link for the same business-scoped identity.';
    end if;
  end if;
  return new;
end;
$$;

create trigger measurement_identity_validate
before insert on public.measurement_identity_links
for each row execute function public.measurement_validate_identity_link();

create or replace function public.measurement_validate_attribution()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  target_tenant uuid;
  target_business uuid;
  existing_active boolean;
  superseded_claim public.measurement_attribution_claims%rowtype;
begin
  if new.outcome_record_type = 'BEHAVIORAL_EVENT' then
    select tenant_id, business_id into target_tenant, target_business
    from public.measurement_events where id = new.outcome_record_id;
  else
    select tenant_id, business_id into target_tenant, target_business
    from public.measurement_financial_entries where id = new.outcome_record_id;
  end if;
  if target_tenant is null or target_tenant is distinct from new.tenant_id or target_business is distinct from new.business_id then
    raise exception using errcode = '23514', message = 'Attribution must reference an observed outcome in the same business.';
  end if;
  if new.supersedes_claim_id is not null then
    if new.supersedes_claim_id = new.id then
      raise exception using errcode = '23514', message = 'An attribution claim cannot supersede itself.';
    end if;
    select * into superseded_claim
    from public.measurement_attribution_claims claim
    where claim.id = new.supersedes_claim_id
    for share;
    if not found or superseded_claim.tenant_id is distinct from new.tenant_id
       or superseded_claim.business_id is distinct from new.business_id
       or superseded_claim.outcome_record_id is distinct from new.outcome_record_id
       or superseded_claim.outcome_record_type is distinct from new.outcome_record_type
       or superseded_claim.status <> 'ACTIVE' then
      raise exception using errcode = '23514', message = 'Attribution supersession must target an active claim for the same observed outcome and business.';
    end if;
  end if;
  if new.status = 'ACTIVE' then
    select exists (
      select 1 from public.measurement_attribution_claims claim
      where claim.business_id = new.business_id
        and claim.outcome_record_id = new.outcome_record_id
        and claim.outcome_record_type = new.outcome_record_type
        and claim.method = new.method
        and claim.model_version = new.model_version
        and claim.window_kind = new.window_kind
        and claim.window_days = new.window_days
        and claim.status = 'ACTIVE'
        and claim.id is distinct from new.supersedes_claim_id
        and not exists (
          select 1 from public.measurement_attribution_claims replacement
          where replacement.supersedes_claim_id = claim.id
            and replacement.status = 'ACTIVE'
        )
    ) into existing_active;
    if existing_active then
      raise exception using errcode = '23505', message = 'Equivalent active attribution claim already exists.';
    end if;
  end if;
  return new;
end;
$$;

create trigger measurement_attribution_validate
before insert on public.measurement_attribution_claims
for each row execute function public.measurement_validate_attribution();

-- ---------------------------------------------------------------------------
-- Actor-bound import and definition operations
-- ---------------------------------------------------------------------------

create or replace function public.create_measurement_import(
  p_business_id uuid,
  p_input_hash text,
  p_input_format text default 'JSON',
  p_idempotency_key text default null,
  p_atomicity_policy text default 'ROW_ISOLATED'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  target_tenant uuid;
  existing_run public.measurement_import_runs%rowtype;
  result_id uuid;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to create a Measurement import.';
  end if;
  if p_input_hash is null or p_input_hash !~ '^[a-f0-9]{64}$' then
    raise exception using errcode = '22023', message = 'Measurement import input_hash must be a lowercase SHA-256 hex digest.';
  end if;
  if p_idempotency_key is null or char_length(btrim(p_idempotency_key)) not between 1 and 200 then
    raise exception using errcode = '22023', message = 'Measurement import idempotency key must contain 1 to 200 characters.';
  end if;
  if upper(coalesce(p_atomicity_policy, 'ROW_ISOLATED')) <> 'ROW_ISOLATED' then
    raise exception using errcode = '22023', message = 'Measurement M1 supports only row-isolated imports.';
  end if;
  select business.tenant_id into target_tenant
  from public.businesses business
  where business.id = p_business_id;
  if target_tenant is null or not public.is_business_member(target_tenant, p_business_id) then
    raise exception using errcode = '42501', message = 'The actor is not an active member of this business.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(
    target_tenant::text || ':' || p_business_id::text || ':' || actor_id::text || ':' || btrim(p_idempotency_key),
    0
  ));
  select * into existing_run
  from public.measurement_import_runs run
  where run.tenant_id = target_tenant and run.business_id = p_business_id
    and run.requested_by = actor_id and run.idempotency_key = btrim(p_idempotency_key)
  for update;
  if found then
    if existing_run.input_hash <> p_input_hash then
      raise exception using errcode = '22023', message = 'Idempotency key was already used with different input.';
    end if;
    return existing_run.id;
  end if;
  insert into public.measurement_import_runs (
    tenant_id, business_id, requested_by, idempotency_key, input_hash,
    input_format, atomicity_policy
  ) values (
    target_tenant, p_business_id, actor_id, btrim(p_idempotency_key), lower(p_input_hash),
    upper(coalesce(p_input_format, 'JSON')), upper(coalesce(p_atomicity_policy, 'ROW_ISOLATED'))
  ) returning id into result_id;
  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (
    target_tenant, actor_id, 'measurement.import.created', 'measurement_import_run', result_id,
    jsonb_build_object('business_id', p_business_id, 'input_hash', lower(p_input_hash), 'format', upper(coalesce(p_input_format, 'JSON')))
  );
  return result_id;
end;
$$;

create or replace function public.stage_measurement_records(
  p_import_run_id uuid,
  p_records jsonb
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  run_record public.measurement_import_runs%rowtype;
  item jsonb;
  row_no integer;
  staged_rows integer := 0;
  row_hash text;
  envelope_hash text;
  envelope_status text;
  envelope_type text;
  envelope_record jsonb;
  envelope_definition_id uuid;
  envelope_definition_version integer;
  envelope_event_name text;
  envelope_error_code text;
  envelope_error_message text;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to stage Measurement rows.';
  end if;
  if jsonb_typeof(p_records) is distinct from 'array' or jsonb_array_length(p_records) > 1000 then
    raise exception using errcode = '22023', message = 'Measurement staging requires an array of at most 1000 rows.';
  end if;
  select * into run_record from public.measurement_import_runs where id = p_import_run_id for update;
  if not found or run_record.requested_by <> actor_id
     or not public.is_business_member(run_record.tenant_id, run_record.business_id) then
    raise exception using errcode = '42501', message = 'The import run is not available to this actor.';
  end if;
  if run_record.status <> 'OPEN' then
    raise exception using errcode = '42501', message = 'Only an open Measurement import can receive staging rows.';
  end if;
  row_no := 0;
  perform set_config('app.measurement_internal', '1', true);
  for item in select value from jsonb_array_elements(p_records) loop
    if jsonb_typeof(item) is distinct from 'object' or pg_column_size(item) > 131072 then
      raise exception using errcode = '22023', message = 'Each staged Measurement row must be a bounded JSON object.';
    end if;
    envelope_hash := lower(btrim(coalesce(item ->> 'inputHash', '')));
    if envelope_hash <> run_record.input_hash then
      raise exception using errcode = '22023', message = 'Every staging envelope must carry the import input hash.';
    end if;
    if coalesce(item ->> 'rowNumber', '') !~ '^[1-9][0-9]{0,8}$' then
      raise exception using errcode = '22023', message = 'Staging rowNumber must be positive.';
    end if;
    row_no := (item ->> 'rowNumber')::integer;
    row_hash := lower(btrim(coalesce(item ->> 'rowHash', '')));
    if row_hash !~ '^[a-f0-9]{64}$' then
      raise exception using errcode = '22023', message = 'Staging rowHash must be a lowercase SHA-256 hex digest.';
    end if;
    envelope_status := upper(btrim(coalesce(item ->> 'status', '')));
    envelope_type := upper(btrim(coalesce(item ->> 'recordType', '')));
    envelope_record := case when envelope_status = 'ACCEPTED' then coalesce(item -> 'record', '{}'::jsonb) else '{}'::jsonb end;
    envelope_definition_id := null;
    if nullif(btrim(coalesce(item ->> 'eventDefinitionId', '')), '') is not null then
      if btrim(item ->> 'eventDefinitionId') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        raise exception using errcode = '22023', message = 'eventDefinitionId must be a UUID.';
      end if;
      envelope_definition_id := (item ->> 'eventDefinitionId')::uuid;
    end if;
    envelope_definition_version := null;
    if nullif(btrim(coalesce(item ->> 'eventDefinitionVersion', '')), '') is not null then
      if btrim(item ->> 'eventDefinitionVersion') !~ '^[1-9][0-9]{0,8}$' then
        raise exception using errcode = '22023', message = 'eventDefinitionVersion must be positive.';
      end if;
      envelope_definition_version := (item ->> 'eventDefinitionVersion')::integer;
    end if;
    envelope_event_name := nullif(btrim(coalesce(item ->> 'canonicalEventName', '')), '');
    envelope_error_code := nullif(left(btrim(coalesce(item ->> 'errorCode', '')), 80), '');
    envelope_error_message := nullif(left(btrim(coalesce(item ->> 'errorMessage', '')), 1000), '');
    if envelope_status not in ('ACCEPTED', 'REJECTED') then
      raise exception using errcode = '22023', message = 'Staging envelope status must be ACCEPTED or REJECTED.';
    end if;
    if envelope_status = 'ACCEPTED' and (jsonb_typeof(envelope_record) is distinct from 'object' or envelope_type not in ('BEHAVIORAL_EVENT', 'FINANCIAL_ENTRY')) then
      raise exception using errcode = '22023', message = 'Accepted staging envelopes require a typed record object.';
    end if;
    if envelope_status = 'ACCEPTED' and envelope_type = 'BEHAVIORAL_EVENT'
       and ((envelope_definition_id is null) <> (envelope_definition_version is null)
         or (envelope_definition_id is null) <> (envelope_event_name is null)) then
      raise exception using errcode = '22023', message = 'Event-definition bindings must provide id, version, and canonical name together.';
    end if;
    if envelope_status = 'ACCEPTED' then
      row_hash := public.measurement_sha256((
        case
          when envelope_type = 'BEHAVIORAL_EVENT' and envelope_definition_id is not null then
            jsonb_build_object(
              'record', envelope_record,
              'eventDefinition', jsonb_build_object(
                'definitionId', envelope_definition_id,
                'version', envelope_definition_version,
                'canonicalEventName', envelope_event_name
              )
            )
          else jsonb_build_object('record', envelope_record)
        end
      )::text);
    end if;
    insert into public.measurement_staging_records (
      tenant_id, business_id, import_run_id, row_number, record_type,
      event_definition_id, event_definition_version, canonical_event_name,
      input_hash, record_data, status, error_code, error_message, duplicate_status
    ) values (
      run_record.tenant_id, run_record.business_id, p_import_run_id, row_no,
      case when envelope_type in ('BEHAVIORAL_EVENT', 'FINANCIAL_ENTRY') then envelope_type::public.measurement_record_type else null end,
      case when envelope_type = 'BEHAVIORAL_EVENT' then envelope_definition_id else null end,
      case when envelope_type = 'BEHAVIORAL_EVENT' then envelope_definition_version else null end,
      case when envelope_type = 'BEHAVIORAL_EVENT' then envelope_event_name else null end,
      row_hash, envelope_record,
      case
        when envelope_status = 'ACCEPTED' then 'PENDING'::public.measurement_staging_status
        else 'REJECTED'::public.measurement_staging_status
      end,
      case when envelope_status = 'REJECTED' then envelope_error_code else null end,
      case when envelope_status = 'REJECTED' then coalesce(envelope_error_message, 'Manual adapter rejected this row.') else null end,
      case when envelope_status = 'REJECTED' then 'CONFLICT'::public.measurement_duplicate_status else 'UNASSESSED'::public.measurement_duplicate_status end
    );
    staged_rows := staged_rows + 1;
  end loop;
  update public.measurement_import_runs
  set row_count = public.measurement_import_runs.row_count + staged_rows, updated_at = now()
  where id = p_import_run_id;
  perform set_config('app.measurement_internal', '0', true);
  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (
    run_record.tenant_id, actor_id, 'measurement.import.staged', 'measurement_import_run', p_import_run_id,
    jsonb_build_object('business_id', run_record.business_id, 'rows', staged_rows)
  );
  return staged_rows;
exception when others then
  perform set_config('app.measurement_internal', '0', true);
  raise;
end;
$$;

create or replace function public.validate_measurement_import(p_import_run_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  run_record public.measurement_import_runs%rowtype;
  stage_row record;
  accepted_rows integer := 0;
  rejected_rows integer := 0;
  v_record_type text;
  source_obj jsonb;
  lineage_obj jsonb;
  event_definition public.measurement_event_definitions%rowtype;
  v_error_code text;
  v_error_message text;
  result jsonb;
begin
  select * into run_record from public.measurement_import_runs where id = p_import_run_id for update;
  if not found
     or not public.is_business_member(run_record.tenant_id, run_record.business_id)
     or (
       run_record.requested_by <> actor_id
       and not public.has_business_role(
         run_record.tenant_id,
         run_record.business_id,
         array['owner','admin']::public.tenant_role[]
       )
     ) then
    raise exception using errcode = '42501', message = 'The import run is not available to this actor.';
  end if;
  if run_record.status not in ('OPEN', 'READY', 'FAILED') then
    raise exception using errcode = '42501', message = 'Only an open Measurement import can be validated.';
  end if;
  perform set_config('app.measurement_internal', '1', true);
  update public.measurement_import_runs set status = 'VALIDATING', error_message = null where id = p_import_run_id;
  select count(*) filter (where status = 'ACCEPTED'), count(*) filter (where status = 'REJECTED')
  into accepted_rows, rejected_rows
  from public.measurement_staging_records where import_run_id = p_import_run_id;
  for stage_row in
    select * from public.measurement_staging_records
    where import_run_id = p_import_run_id and status = 'PENDING'
    order by row_number
  loop
    v_error_code := null;
    v_error_message := null;
    v_record_type := upper(btrim(coalesce(stage_row.record_data ->> 'recordType', stage_row.record_data ->> 'record_type', '')));
    source_obj := coalesce(stage_row.record_data -> 'source', '{}'::jsonb);
    if v_record_type not in ('BEHAVIORAL_EVENT', 'FINANCIAL_ENTRY') then
      v_error_code := 'RECORD_TYPE_INVALID'; v_error_message := 'recordType must be BEHAVIORAL_EVENT or FINANCIAL_ENTRY.';
    elsif jsonb_typeof(source_obj) is distinct from 'object'
      or char_length(btrim(coalesce(source_obj ->> 'provider', ''))) = 0
      or char_length(btrim(coalesce(source_obj ->> 'sourceIdentity', source_obj ->> 'source_identity', ''))) = 0
      or char_length(btrim(coalesce(source_obj ->> 'sourceRecordId', source_obj ->> 'source_record_id', ''))) = 0 then
      v_error_code := 'SOURCE_INVALID'; v_error_message := 'source.provider, sourceIdentity, and sourceRecordId are required.';
    elsif btrim(coalesce(stage_row.record_data ->> 'recordId', stage_row.record_data ->> 'record_id', '')) !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or char_length(btrim(coalesce(stage_row.record_data ->> 'idempotencyKey', stage_row.record_data ->> 'idempotency_key', ''))) not between 1 and 240 then
      v_error_code := 'IDENTITY_INVALID'; v_error_message := 'recordId must be a UUID and idempotencyKey must contain 1 to 240 characters.';
    elsif (
        jsonb_typeof(coalesce(stage_row.record_data -> 'identifiers', '[]'::jsonb)) is distinct from 'array'
        or exists (
          select 1
          from jsonb_array_elements(coalesce(stage_row.record_data -> 'identifiers', '[]'::jsonb)) identifier
          where jsonb_typeof(identifier) is distinct from 'object'
             or coalesce(identifier ->> 'value', '') !~ '^[a-f0-9]{64}$'
        )
      ) then
      v_error_code := 'IDENTIFIER_HASH_INVALID';
      v_error_message := 'Measurement identifiers must contain lowercase SHA-256 values.';
    elsif coalesce(stage_row.record_data ->> 'occurredAt', stage_row.record_data ->> 'occurred_at') is null
      or coalesce(stage_row.record_data ->> 'receivedAt', stage_row.record_data ->> 'received_at') is null then
      v_error_code := 'TIME_INVALID'; v_error_message := 'occurredAt and receivedAt are required.';
    elsif v_record_type = 'BEHAVIORAL_EVENT'
      and char_length(btrim(coalesce(stage_row.record_data ->> 'eventName', stage_row.record_data ->> 'event_name', ''))) = 0 then
      v_error_code := 'EVENT_NAME_INVALID'; v_error_message := 'eventName is required for a behavioral event.';
    elsif v_record_type = 'FINANCIAL_ENTRY'
      and (coalesce(stage_row.record_data ->> 'amountMinor', stage_row.record_data ->> 'amount_minor', '') !~ '^[1-9][0-9]*$'
        or (upper(coalesce(stage_row.record_data ->> 'currency', '')) !~ '^[A-Z]{3}$')
        or upper(coalesce(stage_row.record_data ->> 'entryKind', stage_row.record_data ->> 'entry_kind', '')) not in
          ('REVENUE', 'REFUND', 'COST', 'FEE', 'TAX', 'CREDIT', 'CHARGEBACK', 'AD_SPEND', 'PROCESSING_FEE', 'VARIABLE_COST', 'FULFILMENT_COST', 'DISCOUNT', 'OTHER_COST')) then
      v_error_code := 'FINANCIAL_SHAPE_INVALID'; v_error_message := 'Financial entries require positive amountMinor and uppercase ISO currency.';
    elsif v_record_type = 'FINANCIAL_ENTRY'
      and stage_row.record_data ? 'exchangeRate'
      and not public.measurement_exchange_rate_valid(stage_row.record_data -> 'exchangeRate') then
      v_error_code := 'EXCHANGE_RATE_INVALID'; v_error_message := 'Exchange-rate provenance is incomplete or malformed.';
    elsif v_record_type = 'FINANCIAL_ENTRY'
      and (
        char_length(btrim(coalesce(stage_row.record_data ->> 'campaignId', stage_row.record_data ->> 'campaign_id', ''))) > 200
        or char_length(btrim(coalesce(stage_row.record_data ->> 'channelId', stage_row.record_data ->> 'channel_id', ''))) > 200
      ) then
      v_error_code := 'FINANCIAL_LINKAGE_INVALID'; v_error_message := 'Campaign and channel references must contain at most 200 characters.';
    end if;
    if v_error_code is null then
      begin
        perform btrim(coalesce(stage_row.record_data ->> 'recordId', stage_row.record_data ->> 'record_id', ''))::uuid;
        perform (coalesce(stage_row.record_data ->> 'occurredAt', stage_row.record_data ->> 'occurred_at'))::timestamptz;
        perform (coalesce(stage_row.record_data ->> 'receivedAt', stage_row.record_data ->> 'received_at'))::timestamptz;
        if jsonb_typeof(stage_row.record_data -> 'lineage') is not null
           and jsonb_typeof(stage_row.record_data -> 'lineage') is distinct from 'object' then
          raise exception using errcode = '22023', message = 'lineage must be an object.';
        end if;
        lineage_obj := coalesce(stage_row.record_data -> 'lineage', '{}'::jsonb);
        if nullif(coalesce(lineage_obj ->> 'targetRecordId', lineage_obj ->> 'target_record_id', ''), '') is not null then
          perform coalesce(lineage_obj ->> 'targetRecordId', lineage_obj ->> 'target_record_id')::uuid;
        end if;
        if nullif(btrim(coalesce(lineage_obj ->> 'kind', '')), '') is not null then
          perform upper(btrim(lineage_obj ->> 'kind'))::public.measurement_lineage_kind;
        end if;
        if v_record_type = 'FINANCIAL_ENTRY' then
          perform coalesce(nullif(stage_row.record_data ->> 'amountMinor', ''), stage_row.record_data ->> 'amount_minor')::numeric(38,0);
          perform upper(coalesce(stage_row.record_data ->> 'entryKind', stage_row.record_data ->> 'entry_kind', ''))::public.measurement_financial_entry_kind;
          if nullif(coalesce(stage_row.record_data ->> 'relatedOutcomeId', stage_row.record_data ->> 'related_outcome_id', ''), '') is not null then
            perform coalesce(stage_row.record_data ->> 'relatedOutcomeId', stage_row.record_data ->> 'related_outcome_id')::uuid;
            perform upper(coalesce(stage_row.record_data ->> 'relatedOutcomeType', stage_row.record_data ->> 'related_outcome_type', ''))::public.measurement_outcome_type;
          elsif nullif(coalesce(stage_row.record_data ->> 'relatedOutcomeType', stage_row.record_data ->> 'related_outcome_type', ''), '') is not null then
            raise exception using errcode = '22023', message = 'relatedOutcomeType requires relatedOutcomeId.';
          end if;
        elsif v_record_type = 'BEHAVIORAL_EVENT' then
          select * into event_definition
          from public.measurement_event_definitions definition
          where definition.tenant_id = stage_row.tenant_id
            and definition.business_id = stage_row.business_id
            and definition.status = 'APPROVED'
            and (stage_row.event_definition_id is null or definition.id = stage_row.event_definition_id)
            and (stage_row.event_definition_version is null or definition.version = stage_row.event_definition_version)
            and definition.canonical_event_name = btrim(coalesce(stage_row.canonical_event_name, stage_row.record_data ->> 'eventName', stage_row.record_data ->> 'event_name', ''))
            and (
              btrim(coalesce(stage_row.record_data ->> 'eventName', stage_row.record_data ->> 'event_name', '')) = definition.canonical_event_name
              or definition.mapping_rule ->> 'sourceEventName' = btrim(coalesce(stage_row.record_data ->> 'eventName', stage_row.record_data ->> 'event_name', ''))
            )
            and (not (definition.source_constraints ? 'provider') or definition.source_constraints ->> 'provider' = source_obj ->> 'provider')
            and (not (definition.source_constraints ? 'sourceIdentity') or definition.source_constraints ->> 'sourceIdentity' = coalesce(source_obj ->> 'sourceIdentity', source_obj ->> 'source_identity'))
            and public.measurement_has_required_fields(stage_row.record_data, definition.required_fields)
            and definition.effective_from <= (coalesce(stage_row.record_data ->> 'occurredAt', stage_row.record_data ->> 'occurred_at'))::timestamptz
            and (definition.effective_until is null or definition.effective_until > (coalesce(stage_row.record_data ->> 'occurredAt', stage_row.record_data ->> 'occurred_at'))::timestamptz)
          order by definition.version desc limit 1;
          if not found then
            raise exception using errcode = '22023', message = 'No approved event definition matches the staged binding.';
          end if;
        end if;
      exception when others then
        if v_error_code is null then
          v_error_code := 'CAST_INVALID'; v_error_message := 'A UUID, timestamp, enum, lineage, or definition binding field could not be parsed.';
        end if;
      end;
    end if;
    if v_error_code is null then
      update public.measurement_staging_records
      set record_type = v_record_type::public.measurement_record_type,
          status = 'ACCEPTED', error_code = null, error_message = null,
          duplicate_status = 'UNASSESSED', updated_at = now()
      where id = stage_row.id;
      accepted_rows := accepted_rows + 1;
    else
      update public.measurement_staging_records
      set record_type = case when v_record_type in ('BEHAVIORAL_EVENT', 'FINANCIAL_ENTRY') then v_record_type::public.measurement_record_type else null end,
          status = 'REJECTED', error_code = v_error_code, error_message = v_error_message,
          duplicate_status = 'CONFLICT', updated_at = now()
      where id = stage_row.id;
      rejected_rows := rejected_rows + 1;
    end if;
  end loop;
  update public.measurement_import_runs
  set status = case
        when rejected_rows > 0 and accepted_rows = 0 then 'FAILED'::public.measurement_import_status
        else 'READY'::public.measurement_import_status
      end,
      accepted_count = accepted_rows, rejected_count = rejected_rows, updated_at = now()
  where id = p_import_run_id;
  perform set_config('app.measurement_internal', '0', true);
  result := jsonb_build_object('importRunId', p_import_run_id, 'accepted', accepted_rows, 'rejected', rejected_rows);
  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (run_record.tenant_id, actor_id, 'measurement.import.validated', 'measurement_import_run', p_import_run_id, result);
  return result;
exception when others then
  perform set_config('app.measurement_internal', '0', true);
  raise;
end;
$$;

create or replace function public.submit_measurement_event_definition(
  p_business_id uuid,
  p_canonical_event_name text,
  p_version integer,
  p_mapping_rule jsonb default '{}'::jsonb,
  p_required_fields jsonb default '[]'::jsonb,
  p_source_constraints jsonb default '{}'::jsonb,
  p_effective_from timestamptz default now(),
  p_effective_until timestamptz default null,
  p_supersedes_definition_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  target_tenant uuid;
  definition_id uuid;
begin
  select tenant_id into target_tenant from public.businesses where id = p_business_id;
  if actor_id is null or target_tenant is null or not public.has_business_role(target_tenant, p_business_id, array['owner','admin','editor']::public.tenant_role[]) then
    raise exception using errcode = '42501', message = 'An active business editor is required to submit an event definition.';
  end if;
  if p_version is null or p_version <= 0
     or jsonb_typeof(p_mapping_rule) <> 'object'
     or jsonb_typeof(p_required_fields) <> 'array'
     or jsonb_typeof(p_source_constraints) <> 'object'
     or not public.measurement_required_fields_valid(p_required_fields)
     or (p_mapping_rule ? 'sourceEventName' and jsonb_typeof(p_mapping_rule -> 'sourceEventName') <> 'string')
     or (p_source_constraints ? 'provider' and jsonb_typeof(p_source_constraints -> 'provider') <> 'string')
     or (p_source_constraints ? 'sourceIdentity' and jsonb_typeof(p_source_constraints -> 'sourceIdentity') <> 'string') then
    raise exception using errcode = '22023', message = 'Event definition fields are invalid.';
  end if;
  insert into public.measurement_event_definitions (
    tenant_id, business_id, canonical_event_name, version, effective_from, effective_until,
    mapping_rule, required_fields, source_constraints, supersedes_definition_id, created_by
  ) values (
    target_tenant, p_business_id, btrim(p_canonical_event_name), p_version, coalesce(p_effective_from, now()), p_effective_until,
    p_mapping_rule, p_required_fields, p_source_constraints, p_supersedes_definition_id, actor_id
  ) returning id into definition_id;
  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (target_tenant, actor_id, 'measurement.event_definition.submitted', 'measurement_event_definition', definition_id, jsonb_build_object('business_id', p_business_id, 'version', p_version));
  return definition_id;
end;
$$;

create or replace function public.approve_measurement_event_definition(p_definition_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  definition public.measurement_event_definitions%rowtype;
  previous public.measurement_event_definitions%rowtype;
  previous_id uuid;
begin
  select * into definition from public.measurement_event_definitions where id = p_definition_id for update;
  if not found or not public.has_business_role(definition.tenant_id, definition.business_id, array['owner','admin']::public.tenant_role[]) then
    raise exception using errcode = '42501', message = 'A business owner or admin is required to approve an event definition.';
  end if;
  if definition.status <> 'DRAFT' then
    raise exception using errcode = '22023', message = 'Only a draft event definition can be approved.';
  end if;
  perform set_config('app.measurement_internal', '1', true);
  select * into previous
  from public.measurement_event_definitions
  where business_id = definition.business_id
    and canonical_event_name = definition.canonical_event_name
    and status = 'APPROVED'
    and id <> definition.id
  for update;
  if found then
    if definition.supersedes_definition_id is distinct from previous.id
       or definition.version <= previous.version
       or definition.effective_from <= previous.effective_from then
      raise exception using errcode = '22023', message = 'A new event definition must explicitly supersede the active earlier version.';
    end if;
    update public.measurement_event_definitions
    set status = 'SUPERSEDED', effective_until = definition.effective_from
    where id = previous.id
    returning id into previous_id;
  elsif definition.supersedes_definition_id is not null then
    raise exception using errcode = '22023', message = 'The event definition cannot supersede a non-active version.';
  end if;
  update public.measurement_event_definitions
  set status = 'APPROVED', approved_by = actor_id, approved_at = now(), updated_at = now()
  where id = definition.id;
  perform set_config('app.measurement_internal', '0', true);
  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (definition.tenant_id, actor_id, 'measurement.event_definition.approved', 'measurement_event_definition', definition.id, jsonb_build_object('business_id', definition.business_id, 'version', definition.version, 'superseded_id', previous_id));
  return definition.id;
exception when others then
  perform set_config('app.measurement_internal', '0', true);
  raise;
end;
$$;

create or replace function public.submit_measurement_metric_definition(
  p_business_id uuid,
  p_metric_key text,
  p_kind text,
  p_version integer,
  p_event_names jsonb default '[]'::jsonb,
  p_financial_entry_kinds jsonb default '[]'::jsonb,
  p_included_cost_categories jsonb default '[]'::jsonb,
  p_reporting_currency text default null,
  p_cohort_window jsonb default null,
  p_definition_payload jsonb default '{}'::jsonb,
  p_effective_from timestamptz default now(),
  p_effective_until timestamptz default null,
  p_supersedes_definition_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  target_tenant uuid;
  definition_id uuid;
  metric_kind public.measurement_metric_kind;
begin
  select tenant_id into target_tenant from public.businesses where id = p_business_id;
  if actor_id is null or target_tenant is null or not public.has_business_role(target_tenant, p_business_id, array['owner','admin','editor']::public.tenant_role[]) then
    raise exception using errcode = '42501', message = 'An active business editor is required to submit a metric definition.';
  end if;
  metric_kind := upper(btrim(coalesce(p_kind, '')))::public.measurement_metric_kind;
  if p_version is null or p_version <= 0
    or jsonb_typeof(p_event_names) <> 'array' or jsonb_typeof(p_financial_entry_kinds) <> 'array'
    or jsonb_typeof(p_included_cost_categories) <> 'array' or jsonb_typeof(p_definition_payload) <> 'object'
    or (p_cohort_window is not null and jsonb_typeof(p_cohort_window) <> 'object') then
    raise exception using errcode = '22023', message = 'Metric definition fields are invalid.';
  end if;
  insert into public.measurement_metric_definitions (
    tenant_id, business_id, metric_key, kind, version, owner_id, effective_from, effective_until,
    event_names, financial_entry_kinds, included_cost_categories, reporting_currency,
    cohort_window, definition_payload, supersedes_definition_id, created_by
  ) values (
    target_tenant, p_business_id, btrim(p_metric_key), metric_kind, p_version, actor_id,
    coalesce(p_effective_from, now()), p_effective_until, p_event_names, p_financial_entry_kinds,
    p_included_cost_categories, upper(p_reporting_currency), p_cohort_window, p_definition_payload,
    p_supersedes_definition_id, actor_id
  ) returning id into definition_id;
  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (target_tenant, actor_id, 'measurement.metric_definition.submitted', 'measurement_metric_definition', definition_id, jsonb_build_object('business_id', p_business_id, 'version', p_version, 'kind', metric_kind));
  return definition_id;
end;
$$;

create or replace function public.approve_measurement_metric_definition(p_definition_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  definition public.measurement_metric_definitions%rowtype;
  previous public.measurement_metric_definitions%rowtype;
  previous_id uuid;
begin
  select * into definition from public.measurement_metric_definitions where id = p_definition_id for update;
  if not found or not public.has_business_role(definition.tenant_id, definition.business_id, array['owner','admin']::public.tenant_role[]) then
    raise exception using errcode = '42501', message = 'A business owner or admin is required to approve a metric definition.';
  end if;
  if definition.status <> 'DRAFT' then
    raise exception using errcode = '22023', message = 'Only a draft metric definition can be approved.';
  end if;
  perform set_config('app.measurement_internal', '1', true);
  if definition.kind = 'ACTIVATION' and jsonb_array_length(definition.event_names) = 0 then
    raise exception using errcode = '22023', message = 'Activation requires at least one business event.';
  end if;
  if definition.kind = 'RETENTION' and (definition.cohort_window is null or not (definition.cohort_window ? 'cohortEntryEvent') or not (definition.cohort_window ? 'returnEventNames')) then
    raise exception using errcode = '22023', message = 'Retention requires a cohort and return-event window.';
  end if;
  if definition.kind = 'RETENTION' and (
    jsonb_typeof(definition.cohort_window -> 'cohortEntryEvent') <> 'string'
    or jsonb_typeof(definition.cohort_window -> 'returnEventNames') <> 'array'
    or jsonb_array_length(definition.cohort_window -> 'returnEventNames') = 0
    or coalesce(definition.cohort_window ->> 'windowDays', '') !~ '^[1-9][0-9]*$'
  ) then
    raise exception using errcode = '22023', message = 'Retention requires typed cohortEntryEvent, returnEventNames, and positive windowDays fields.';
  end if;
  if definition.kind = 'CONTRIBUTION_MARGIN' and (not definition.financial_entry_kinds @> '["REVENUE"]'::jsonb or jsonb_array_length(definition.included_cost_categories) = 0 or definition.reporting_currency is null) then
    raise exception using errcode = '22023', message = 'Contribution margin requires revenue, included costs, and reporting currency.';
  end if;
  select * into previous
  from public.measurement_metric_definitions
  where business_id = definition.business_id
    and metric_key = definition.metric_key
    and status = 'APPROVED'
    and id <> definition.id
  for update;
  if found then
    if definition.supersedes_definition_id is distinct from previous.id
       or definition.version <= previous.version
       or definition.effective_from <= previous.effective_from then
      raise exception using errcode = '22023', message = 'A new metric definition must explicitly supersede the active earlier version.';
    end if;
    update public.measurement_metric_definitions
    set status = 'SUPERSEDED', effective_until = definition.effective_from
    where id = previous.id
    returning id into previous_id;
  elsif definition.supersedes_definition_id is not null then
    raise exception using errcode = '22023', message = 'The metric definition cannot supersede a non-active version.';
  end if;
  update public.measurement_metric_definitions
  set status = 'APPROVED', approved_by = actor_id, approved_at = now(), updated_at = now()
  where id = definition.id;
  perform set_config('app.measurement_internal', '0', true);
  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (definition.tenant_id, actor_id, 'measurement.metric_definition.approved', 'measurement_metric_definition', definition.id, jsonb_build_object('business_id', definition.business_id, 'version', definition.version, 'superseded_id', previous_id));
  return definition.id;
exception when others then
  perform set_config('app.measurement_internal', '0', true);
  raise;
end;
$$;

create or replace function public.submit_measurement_identity_definition(
  p_business_id uuid,
  p_identity_key text,
  p_version integer,
  p_identity_kinds jsonb,
  p_resolution_rules jsonb default '{}'::jsonb,
  p_effective_from timestamptz default now(),
  p_effective_until timestamptz default null,
  p_supersedes_definition_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  target_tenant uuid;
  definition_id uuid;
begin
  select tenant_id into target_tenant from public.businesses where id = p_business_id;
  if actor_id is null or target_tenant is null
     or not public.has_business_role(target_tenant, p_business_id, array['owner','admin','editor']::public.tenant_role[]) then
    raise exception using errcode = '42501', message = 'An active business editor is required to submit an identity definition.';
  end if;
  if p_version is null or p_version <= 0
     or char_length(btrim(coalesce(p_identity_key, ''))) not between 1 and 200
     or not public.measurement_identity_kinds_valid(p_identity_kinds)
     or jsonb_typeof(p_resolution_rules) <> 'object' then
    raise exception using errcode = '22023', message = 'Identity definition fields are invalid.';
  end if;
  insert into public.measurement_identity_definitions (
    tenant_id, business_id, identity_key, version, effective_from, effective_until,
    identity_kinds, resolution_rules, supersedes_definition_id, created_by
  ) values (
    target_tenant, p_business_id, btrim(p_identity_key), p_version,
    coalesce(p_effective_from, now()), p_effective_until, p_identity_kinds,
    p_resolution_rules, p_supersedes_definition_id, actor_id
  ) returning id into definition_id;
  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (target_tenant, actor_id, 'measurement.identity_definition.submitted', 'measurement_identity_definition', definition_id,
          jsonb_build_object('business_id', p_business_id, 'version', p_version));
  return definition_id;
end;
$$;

create or replace function public.approve_measurement_identity_definition(p_definition_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  definition public.measurement_identity_definitions%rowtype;
  previous public.measurement_identity_definitions%rowtype;
  previous_id uuid;
begin
  select * into definition from public.measurement_identity_definitions where id = p_definition_id for update;
  if not found
     or not public.has_business_role(definition.tenant_id, definition.business_id, array['owner','admin']::public.tenant_role[]) then
    raise exception using errcode = '42501', message = 'A business owner or admin is required to approve an identity definition.';
  end if;
  if definition.status <> 'DRAFT' then
    raise exception using errcode = '22023', message = 'Only a draft identity definition can be approved.';
  end if;
  perform set_config('app.measurement_internal', '1', true);
  select * into previous
  from public.measurement_identity_definitions
  where business_id = definition.business_id
    and identity_key = definition.identity_key
    and status = 'APPROVED'
    and id <> definition.id
  for update;
  if found then
    if definition.supersedes_definition_id is distinct from previous.id
       or definition.version <= previous.version
       or definition.effective_from <= previous.effective_from then
      raise exception using errcode = '22023', message = 'A new identity definition must explicitly supersede the active earlier version.';
    end if;
    update public.measurement_identity_definitions
    set status = 'SUPERSEDED', effective_until = definition.effective_from
    where id = previous.id
    returning id into previous_id;
  elsif definition.supersedes_definition_id is not null then
    raise exception using errcode = '22023', message = 'The identity definition cannot supersede a non-active version.';
  end if;
  update public.measurement_identity_definitions
  set status = 'APPROVED', approved_by = actor_id, approved_at = now(), updated_at = now()
  where id = definition.id;
  perform set_config('app.measurement_internal', '0', true);
  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (definition.tenant_id, actor_id, 'measurement.identity_definition.approved', 'measurement_identity_definition', definition.id,
          jsonb_build_object('business_id', definition.business_id, 'version', definition.version, 'superseded_id', previous_id));
  return definition.id;
exception when others then
  perform set_config('app.measurement_internal', '0', true);
  raise;
end;
$$;

-- These four narrow owner/admin boundaries keep operational evidence append-only
-- while avoiding a broad service-role table grant.  Tenant and actor values are
-- always derived here; callers provide only business-scoped evidence fields.
create or replace function public.create_measurement_identity_link(
  p_business_id uuid,
  p_version integer,
  p_identity_kind text,
  p_identity_value_hash text,
  p_resolved_entity_kind text default null,
  p_resolved_entity_id text default null,
  p_status text default 'UNRESOLVED',
  p_confidence numeric default null,
  p_resolution_method text default 'MANUAL_REVIEW',
  p_source_provider text default null,
  p_source_identity text default null,
  p_valid_from timestamptz default null,
  p_valid_until timestamptz default null,
  p_identity_definition_id uuid default null,
  p_supersedes_link_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  target_tenant uuid;
  identity_status public.measurement_identity_status;
  identity_kind public.measurement_identity_kind;
  identity_definition public.measurement_identity_definitions%rowtype;
  identity_id uuid := public.measurement_uuid();
begin
  select tenant_id into target_tenant from public.businesses where id = p_business_id;
  if actor_id is null or target_tenant is null
     or not public.has_business_role(target_tenant, p_business_id, array['owner','admin']::public.tenant_role[]) then
    raise exception using errcode = '42501', message = 'A business owner or admin is required to create an identity link.';
  end if;
  if p_version is null or p_version <= 0 or btrim(coalesce(p_identity_value_hash, '')) !~ '^[a-f0-9]{64}$' then
    raise exception using errcode = '22023', message = 'Identity link version or value hash is invalid.';
  end if;
  identity_kind := upper(btrim(coalesce(p_identity_kind, '')))::public.measurement_identity_kind;
  identity_status := upper(btrim(coalesce(p_status, 'UNRESOLVED')))::public.measurement_identity_status;
  select * into identity_definition
  from public.measurement_identity_definitions definition
  where definition.tenant_id = target_tenant
    and definition.business_id = p_business_id
    and definition.status = 'APPROVED'
    and (p_identity_definition_id is null or definition.id = p_identity_definition_id)
    and definition.identity_kinds @> jsonb_build_array(identity_kind::text)
    and definition.effective_from <= coalesce(p_valid_from, now())
    and (definition.effective_until is null or definition.effective_until > coalesce(p_valid_from, now()))
  order by definition.version desc
  limit 1;
  if not found then
    raise exception using errcode = '22023', message = 'An approved business identity definition is required for this identity kind and time.';
  end if;
  insert into public.measurement_identity_links (
    id, tenant_id, business_id, identity_definition_id, identity_definition_version,
    version, identity_kind, identity_value_hash,
    resolved_entity_kind, resolved_entity_id, status, confidence, resolution_method,
    source_provider, source_identity, valid_from, valid_until, supersedes_link_id,
    provenance_hash, created_by
  ) values (
    identity_id, target_tenant, p_business_id, identity_definition.id, identity_definition.version,
    p_version, identity_kind, lower(btrim(p_identity_value_hash)),
    nullif(upper(btrim(coalesce(p_resolved_entity_kind, ''))), ''),
    nullif(btrim(coalesce(p_resolved_entity_id, '')), ''), identity_status,
    p_confidence, btrim(coalesce(p_resolution_method, 'MANUAL_REVIEW')),
    nullif(btrim(coalesce(p_source_provider, '')), ''), nullif(btrim(coalesce(p_source_identity, '')), ''),
    p_valid_from, p_valid_until, p_supersedes_link_id, repeat('0', 64), actor_id
  );
  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (target_tenant, actor_id, 'measurement.identity_link.created', 'measurement_identity_link', identity_id,
          jsonb_build_object('business_id', p_business_id, 'version', p_version, 'status', identity_status));
  return identity_id;
end;
$$;

create or replace function public.create_measurement_attribution_claim(
  p_business_id uuid,
  p_outcome_record_id uuid,
  p_outcome_record_type text,
  p_method text,
  p_model_version text,
  p_window_kind text,
  p_window_days integer default 0,
  p_touchpoint_ids jsonb default '[]'::jsonb,
  p_weight numeric default null,
  p_confidence numeric default 1,
  p_source_provider text default null,
  p_source_identity text default null,
  p_supersedes_claim_id uuid default null,
  p_channel text default null,
  p_campaign_id text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  target_tenant uuid;
  outcome_type public.measurement_outcome_type;
  claim_id uuid := public.measurement_uuid();
  old_claim public.measurement_attribution_claims%rowtype;
begin
  select tenant_id into target_tenant from public.businesses where id = p_business_id;
  if actor_id is null or target_tenant is null
     or not public.has_business_role(target_tenant, p_business_id, array['owner','admin']::public.tenant_role[]) then
    raise exception using errcode = '42501', message = 'A business owner or admin is required to create an attribution claim.';
  end if;
  outcome_type := upper(btrim(coalesce(p_outcome_record_type, '')))::public.measurement_outcome_type;
  if jsonb_typeof(p_touchpoint_ids) is distinct from 'array' or pg_column_size(p_touchpoint_ids) > 65536 then
    raise exception using errcode = '22023', message = 'Attribution touchpoints must be a bounded JSON array.';
  end if;
  if p_supersedes_claim_id is not null then
    select * into old_claim from public.measurement_attribution_claims
    where id = p_supersedes_claim_id for update;
    if not found or old_claim.tenant_id is distinct from target_tenant or old_claim.business_id is distinct from p_business_id
       or old_claim.outcome_record_id is distinct from p_outcome_record_id
       or old_claim.outcome_record_type is distinct from outcome_type
       or old_claim.status <> 'ACTIVE' then
      raise exception using errcode = '22023', message = 'Only an active same-outcome claim may be superseded.';
    end if;
  end if;
  insert into public.measurement_attribution_claims (
    id, tenant_id, business_id, outcome_record_id, outcome_record_type, method,
    model_version, window_kind, window_days, touchpoint_ids, channel, campaign_id,
    weight, confidence, status, supersedes_claim_id, source_provider, source_identity,
    claim_hash, created_by
  ) values (
    claim_id, target_tenant, p_business_id, p_outcome_record_id, outcome_type, btrim(p_method),
    btrim(p_model_version), upper(btrim(p_window_kind)), coalesce(p_window_days, 0), p_touchpoint_ids,
    nullif(btrim(coalesce(p_channel, '')), ''), nullif(btrim(coalesce(p_campaign_id, '')), ''),
    p_weight, p_confidence, 'ACTIVE', p_supersedes_claim_id,
    nullif(btrim(coalesce(p_source_provider, '')), ''), nullif(btrim(coalesce(p_source_identity, '')), ''),
    repeat('0', 64), actor_id
  );
  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (target_tenant, actor_id, 'measurement.attribution.created', 'measurement_attribution_claim', claim_id,
          jsonb_build_object('business_id', p_business_id, 'outcome_record_id', p_outcome_record_id, 'supersedes_claim_id', p_supersedes_claim_id));
  return claim_id;
end;
$$;

create or replace function public.create_measurement_source_watermark(
  p_business_id uuid,
  p_source_provider text,
  p_source_identity text,
  p_occurred_through timestamptz,
  p_received_through timestamptz,
  p_captured_at timestamptz default now(),
  p_last_successful_import timestamptz default null,
  p_expected_delay_seconds integer default 0,
  p_known_gaps jsonb default '[]'::jsonb,
  p_source_status text default 'COMPLETE',
  p_definition_version text default null,
  p_late_data_threshold_seconds integer default 0,
  p_source_health text default 'UNKNOWN'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  target_tenant uuid;
  watermark_status public.measurement_watermark_status;
  watermark_id uuid := public.measurement_uuid();
begin
  select tenant_id into target_tenant from public.businesses where id = p_business_id;
  if actor_id is null or target_tenant is null
     or not public.has_business_role(target_tenant, p_business_id, array['owner','admin']::public.tenant_role[]) then
    raise exception using errcode = '42501', message = 'A business owner or admin is required to create a source watermark.';
  end if;
  watermark_status := upper(btrim(coalesce(p_source_status, '')))::public.measurement_watermark_status;
  if watermark_status = 'COMPLETE' then
    raise exception using errcode = '42501', message = 'Manual callers cannot assert trusted source completeness.';
  end if;
  if jsonb_typeof(p_known_gaps) is distinct from 'array' or pg_column_size(p_known_gaps) > 65536 then
    raise exception using errcode = '22023', message = 'Known source gaps must be a bounded JSON array.';
  end if;
  if coalesce(p_expected_delay_seconds, -1) < 0
     or coalesce(p_late_data_threshold_seconds, -1) < 0
     or upper(btrim(coalesce(p_source_health, ''))) not in ('HEALTHY', 'DEGRADED', 'BROKEN', 'UNKNOWN') then
    raise exception using errcode = '22023', message = 'Source delay, late-data threshold, or health is invalid.';
  end if;
  insert into public.measurement_source_watermarks (
    id, tenant_id, business_id, source_provider, source_identity, occurred_through,
    received_through, captured_at, last_successful_import, expected_delay_seconds,
    late_data_threshold_seconds, known_gaps, source_status, source_health,
    definition_version, created_by
  ) values (
    watermark_id, target_tenant, p_business_id, btrim(p_source_provider), btrim(p_source_identity),
    p_occurred_through, p_received_through, coalesce(p_captured_at, now()), p_last_successful_import,
    coalesce(p_expected_delay_seconds, 0), coalesce(p_late_data_threshold_seconds, 0),
    p_known_gaps, watermark_status, upper(btrim(p_source_health)),
    nullif(btrim(coalesce(p_definition_version, '')), ''), actor_id
  );
  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (target_tenant, actor_id, 'measurement.watermark.created', 'measurement_source_watermark', watermark_id,
          jsonb_build_object('business_id', p_business_id, 'source_provider', p_source_provider, 'source_identity', p_source_identity, 'status', watermark_status));
  return watermark_id;
end;
$$;

create or replace function public.create_measurement_financial_coverage(
  p_business_id uuid,
  p_metric_definition_id uuid default null,
  p_metric_definition_version integer default null,
  p_reporting_currency text default null,
  p_status text default 'UNKNOWN',
  p_included_cost_categories jsonb default '[]'::jsonb,
  p_missing_cost_categories jsonb default '[]'::jsonb,
  p_evaluated_at timestamptz default now(),
  p_source text default 'MANUAL',
  p_component_statuses jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  target_tenant uuid;
  coverage_status public.measurement_coverage_status;
  coverage_id uuid := public.measurement_uuid();
begin
  select tenant_id into target_tenant from public.businesses where id = p_business_id;
  if actor_id is null or target_tenant is null
     or not public.has_business_role(target_tenant, p_business_id, array['owner','admin']::public.tenant_role[]) then
    raise exception using errcode = '42501', message = 'A business owner or admin is required to create financial coverage.';
  end if;
  coverage_status := upper(btrim(coalesce(p_status, 'UNKNOWN')))::public.measurement_coverage_status;
  if coverage_status = 'COMPLETE' then
    raise exception using errcode = '42501', message = 'Manual callers cannot assert complete financial coverage.';
  end if;
  if upper(btrim(coalesce(p_reporting_currency, ''))) !~ '^[A-Z]{3}$'
     or char_length(btrim(coalesce(p_source, ''))) not between 1 and 200 then
    raise exception using errcode = '22023', message = 'Coverage currency or source is invalid.';
  end if;
  if jsonb_typeof(p_included_cost_categories) is distinct from 'array'
     or jsonb_typeof(p_missing_cost_categories) is distinct from 'array'
     or not public.measurement_coverage_components_valid(p_component_statuses)
     or pg_column_size(p_included_cost_categories) + pg_column_size(p_missing_cost_categories) > 131072 then
    raise exception using errcode = '22023', message = 'Coverage categories must be bounded JSON arrays.';
  end if;
  if p_metric_definition_id is not null and not exists (
    select 1 from public.measurement_metric_definitions definition
    where definition.id = p_metric_definition_id and definition.tenant_id = target_tenant and definition.business_id = p_business_id
      and (p_metric_definition_version is null or definition.version = p_metric_definition_version)
  ) then
    raise exception using errcode = '22023', message = 'Coverage metric definition is outside this business.';
  end if;
  insert into public.measurement_financial_coverage (
    id, tenant_id, business_id, metric_definition_id, metric_definition_version,
    reporting_currency, status, included_cost_categories, missing_cost_categories,
    component_statuses, evaluated_at, source, created_by
  ) values (
    coverage_id, target_tenant, p_business_id, p_metric_definition_id, p_metric_definition_version,
    nullif(upper(btrim(coalesce(p_reporting_currency, ''))), ''), coverage_status, p_included_cost_categories,
    p_missing_cost_categories, p_component_statuses, coalesce(p_evaluated_at, now()),
    btrim(coalesce(p_source, 'MANUAL')), actor_id
  );
  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (target_tenant, actor_id, 'measurement.coverage.created', 'measurement_financial_coverage', coverage_id,
          jsonb_build_object('business_id', p_business_id, 'metric_definition_id', p_metric_definition_id, 'status', coverage_status));
  return coverage_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Governed canonicalization, quality, and snapshot operations
-- ---------------------------------------------------------------------------

create or replace function public.commit_measurement_import(p_import_run_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  run_record public.measurement_import_runs%rowtype;
  stage_row record;
  data jsonb;
  source_obj jsonb;
  lineage_obj jsonb;
  v_source_provider text;
  v_source_identity text;
  v_source_record_id text;
  idem_key text;
  record_id uuid;
  target_id uuid;
  target_input_hash text;
  event_definition public.measurement_event_definitions%rowtype;
  duplicate boolean;
  committed integer := 0;
  duplicates integer := 0;
  rejected integer := 0;
begin
  select * into run_record from public.measurement_import_runs where id = p_import_run_id for update;
  if not found or not public.has_business_role(run_record.tenant_id, run_record.business_id, array['owner','admin']::public.tenant_role[]) then
    raise exception using errcode = '42501', message = 'A business owner or admin is required to commit a Measurement import.';
  end if;
  if run_record.status = 'COMMITTED' then
    return jsonb_build_object(
      'importRunId', p_import_run_id,
      'committed', run_record.committed_count,
      'duplicates', run_record.duplicate_count,
      'rejected', run_record.rejected_count,
      'status', 'COMMITTED'
    );
  end if;
  if run_record.status <> 'READY' then
    raise exception using errcode = '22023', message = 'Only a validated Measurement import can be committed.';
  end if;
  -- Serialize commits for a business so concurrent imports cannot both pass
  -- the pre-insert duplicate probe before either transaction inserts a row.
  perform pg_advisory_xact_lock(hashtextextended(run_record.tenant_id::text || ':' || run_record.business_id::text, 0));
  perform set_config('app.measurement_internal', '1', true);
  for stage_row in
    select * from public.measurement_staging_records
    where import_run_id = p_import_run_id and status = 'ACCEPTED'
    order by row_number
  loop
    begin
    data := stage_row.record_data;
    source_obj := data -> 'source';
    v_source_provider := btrim(coalesce(source_obj ->> 'provider', ''));
    v_source_identity := btrim(coalesce(source_obj ->> 'sourceIdentity', source_obj ->> 'source_identity', ''));
    v_source_record_id := btrim(coalesce(source_obj ->> 'sourceRecordId', source_obj ->> 'source_record_id', ''));
    idem_key := btrim(coalesce(data ->> 'idempotencyKey', data ->> 'idempotency_key', ''));
    record_id := btrim(coalesce(data ->> 'recordId', data ->> 'record_id', ''))::uuid;
    duplicate := false;
    if stage_row.record_type = 'BEHAVIORAL_EVENT' then
      select * into event_definition
      from public.measurement_event_definitions definition
      where definition.tenant_id = run_record.tenant_id and definition.business_id = run_record.business_id
        and definition.status = 'APPROVED'
        and (stage_row.event_definition_id is null or definition.id = stage_row.event_definition_id)
        and (stage_row.event_definition_version is null or definition.version = stage_row.event_definition_version)
        and definition.canonical_event_name = btrim(coalesce(stage_row.canonical_event_name, data ->> 'eventName', data ->> 'event_name', ''))
        and (
          btrim(coalesce(data ->> 'eventName', data ->> 'event_name', '')) = definition.canonical_event_name
          or definition.mapping_rule ->> 'sourceEventName' = btrim(coalesce(data ->> 'eventName', data ->> 'event_name', ''))
        )
        and (not (definition.source_constraints ? 'provider') or definition.source_constraints ->> 'provider' = source_obj ->> 'provider')
        and (not (definition.source_constraints ? 'sourceIdentity') or definition.source_constraints ->> 'sourceIdentity' = coalesce(source_obj ->> 'sourceIdentity', source_obj ->> 'source_identity'))
        and public.measurement_has_required_fields(data, definition.required_fields)
        and definition.effective_from <= (data ->> 'occurredAt')::timestamptz
        and (definition.effective_until is null or definition.effective_until > (data ->> 'occurredAt')::timestamptz)
      order by definition.version desc limit 1;
      if not found then
        update public.measurement_staging_records set status = 'REJECTED', error_code = 'DEFINITION_MISSING', error_message = 'No approved business event definition maps this event.', duplicate_status = 'CONFLICT' where id = stage_row.id;
        rejected := rejected + 1;
        continue;
      end if;
      if exists (select 1 from public.measurement_events event where event.business_id = run_record.business_id and ((event.source_provider = v_source_provider and event.source_identity = v_source_identity and event.canonical_idempotency_key = idem_key) or (event.source_provider = v_source_provider and event.source_identity = v_source_identity and event.source_record_id = v_source_record_id))) then
        duplicate := true;
      end if;
      if not duplicate then
        insert into public.measurement_events (
          id, tenant_id, business_id, event_name, event_version, event_definition_id, event_definition_version,
          occurred_at, received_at, identifiers, source_provider, source_identity, source_record_id,
          provider_event_id, canonical_idempotency_key, input_hash, duplicate_status, lineage_kind,
          lineage_target_id, lineage_reason, properties, metadata, created_by
        ) values (
          record_id, run_record.tenant_id, run_record.business_id,
          btrim(coalesce(stage_row.canonical_event_name, data ->> 'eventName', data ->> 'event_name', '')),
          btrim(coalesce(data ->> 'eventVersion', data ->> 'event_version', source_obj ->> 'payloadVersion', '1')),
          event_definition.id, event_definition.version, (data ->> 'occurredAt')::timestamptz, (data ->> 'receivedAt')::timestamptz,
          coalesce(data -> 'identifiers', '[]'::jsonb), v_source_provider, v_source_identity, v_source_record_id,
          coalesce(data ->> 'providerEventId', v_source_record_id), idem_key, stage_row.input_hash, 'UNIQUE',
          coalesce(upper(data -> 'lineage' ->> 'kind'), 'ORIGINAL')::public.measurement_lineage_kind,
          nullif(coalesce(data -> 'lineage' ->> 'targetRecordId', data -> 'lineage' ->> 'target_record_id', ''), '')::uuid,
          nullif(data -> 'lineage' ->> 'reason', ''), coalesce(data -> 'properties', '{}'::jsonb), coalesce(data -> 'metadata', '{}'::jsonb), actor_id
        );
        update public.measurement_staging_records set status = 'COMMITTED', canonical_event_id = record_id, duplicate_status = 'UNIQUE' where id = stage_row.id;
        committed := committed + 1;
      else
        select event.id, event.input_hash into target_id, target_input_hash from public.measurement_events event
        where event.business_id = run_record.business_id and ((event.source_provider = v_source_provider and event.source_identity = v_source_identity and event.canonical_idempotency_key = idem_key) or (event.source_provider = v_source_provider and event.source_identity = v_source_identity and event.source_record_id = v_source_record_id)) limit 1;
        if target_input_hash is distinct from stage_row.input_hash then
          update public.measurement_staging_records set status = 'REJECTED', error_code = 'POTENTIAL_DUPLICATE', error_message = 'A source identity already exists with different input.', duplicate_status = 'CONFLICT' where id = stage_row.id;
          rejected := rejected + 1;
        else
          update public.measurement_staging_records set status = 'COMMITTED', canonical_event_id = target_id, duplicate_status = 'DUPLICATE' where id = stage_row.id;
          duplicates := duplicates + 1;
        end if;
      end if;
    else
      if exists (select 1 from public.measurement_financial_entries entry where entry.business_id = run_record.business_id and ((entry.source_provider = v_source_provider and entry.source_identity = v_source_identity and entry.canonical_idempotency_key = idem_key) or (entry.source_provider = v_source_provider and entry.source_identity = v_source_identity and entry.source_record_id = v_source_record_id))) then
        duplicate := true;
      end if;
      if not duplicate then
        lineage_obj := coalesce(data -> 'lineage', '{}'::jsonb);
        insert into public.measurement_financial_entries (
          id, tenant_id, business_id, entry_kind, amount_minor, currency, identifiers,
          campaign_id, channel_id, cost_category,
          related_outcome_id, related_outcome_type, occurred_at, received_at, source_provider,
          source_identity, source_record_id, provider_entry_id, canonical_idempotency_key, input_hash,
          duplicate_status, lineage_kind, lineage_target_id, lineage_reason, exchange_rate,
          recognition_metadata, created_by
        ) values (
          record_id, run_record.tenant_id, run_record.business_id,
          upper(coalesce(data ->> 'entryKind', data ->> 'entry_kind', ''))::public.measurement_financial_entry_kind,
          coalesce(nullif(data ->> 'amountMinor', ''), data ->> 'amount_minor')::numeric(38,0),
          upper(coalesce(data ->> 'currency', '')),
          coalesce(data -> 'identifiers', '[]'::jsonb),
          nullif(btrim(coalesce(data ->> 'campaignId', data ->> 'campaign_id', '')), ''),
          nullif(btrim(coalesce(data ->> 'channelId', data ->> 'channel_id', '')), ''),
          nullif(coalesce(data ->> 'costCategory', data ->> 'cost_category', ''), ''),
          nullif(coalesce(data ->> 'relatedOutcomeId', data ->> 'related_outcome_id', ''), '')::uuid,
          upper(nullif(coalesce(data ->> 'relatedOutcomeType', data ->> 'related_outcome_type', ''), ''))::public.measurement_outcome_type,
          (data ->> 'occurredAt')::timestamptz, (data ->> 'receivedAt')::timestamptz, v_source_provider,
          v_source_identity, v_source_record_id, coalesce(data ->> 'providerEntryId', v_source_record_id), idem_key,
          stage_row.input_hash, 'UNIQUE', coalesce(upper(lineage_obj ->> 'kind'), 'ORIGINAL')::public.measurement_lineage_kind,
          nullif(coalesce(lineage_obj ->> 'targetRecordId', lineage_obj ->> 'target_record_id', ''), '')::uuid,
          nullif(lineage_obj ->> 'reason', ''), data -> 'exchangeRate', coalesce(data -> 'metadata', '{}'::jsonb), actor_id
        );
        update public.measurement_staging_records set status = 'COMMITTED', canonical_financial_entry_id = record_id, duplicate_status = 'UNIQUE' where id = stage_row.id;
        committed := committed + 1;
      else
        select entry.id, entry.input_hash into target_id, target_input_hash from public.measurement_financial_entries entry
        where entry.business_id = run_record.business_id and ((entry.source_provider = v_source_provider and entry.source_identity = v_source_identity and entry.canonical_idempotency_key = idem_key) or (entry.source_provider = v_source_provider and entry.source_identity = v_source_identity and entry.source_record_id = v_source_record_id)) limit 1;
        if target_input_hash is distinct from stage_row.input_hash then
          update public.measurement_staging_records set status = 'REJECTED', error_code = 'POTENTIAL_DUPLICATE', error_message = 'A source identity already exists with different input.', duplicate_status = 'CONFLICT' where id = stage_row.id;
          rejected := rejected + 1;
        else
          update public.measurement_staging_records set status = 'COMMITTED', canonical_financial_entry_id = target_id, duplicate_status = 'DUPLICATE' where id = stage_row.id;
          duplicates := duplicates + 1;
        end if;
      end if;
    end if;
    exception when others then
      update public.measurement_staging_records
      set status = 'REJECTED', error_code = left(SQLSTATE, 80),
          error_message = left(SQLERRM, 1000), duplicate_status = 'CONFLICT'
      where id = stage_row.id;
      rejected := rejected + 1;
    end;
  end loop;
  update public.measurement_import_runs
  set status = 'COMMITTED', committed_at = now(),
      accepted_count = committed + duplicates,
      rejected_count = run_record.rejected_count + rejected,
      committed_count = committed, duplicate_count = duplicates,
      updated_at = now()
  where id = p_import_run_id;
  perform set_config('app.measurement_internal', '0', true);
  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (run_record.tenant_id, actor_id, 'measurement.import.committed', 'measurement_import_run', p_import_run_id, jsonb_build_object('business_id', run_record.business_id, 'committed', committed, 'duplicates', duplicates, 'rejected', rejected));
  return jsonb_build_object('importRunId', p_import_run_id, 'committed', committed, 'duplicates', duplicates, 'rejected', rejected, 'status', 'COMMITTED');
exception when others then
  perform set_config('app.measurement_internal', '0', true);
  raise;
end;
$$;

create or replace function public.create_measurement_quality_assessment(
  p_business_id uuid,
  p_window_from timestamptz,
  p_window_to timestamptz,
  p_policy_version text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  target_tenant uuid;
  issue_list jsonb := '[]'::jsonb;
  use_statuses jsonb := jsonb_build_object(
    'FUNNEL_ANALYSIS', 'ELIGIBLE', 'RETENTION_ANALYSIS', 'ELIGIBLE',
    'REVENUE_ANALYSIS', 'ELIGIBLE', 'CONTRIBUTION_MARGIN_ANALYSIS', 'ELIGIBLE',
    'ATTRIBUTION_REPORTING', 'ELIGIBLE', 'EXPERIMENT_ANALYSIS', 'ELIGIBLE',
    'GROWTH_DIAGNOSIS', 'ELIGIBLE', 'ACTIVATION_ANALYSIS', 'ELIGIBLE',
    'UNIT_ECONOMICS', 'ELIGIBLE', 'PERIOD_COMPARISON', 'ELIGIBLE'
  );
  quality_status public.measurement_quality_status := 'PASS';
  comparability public.measurement_comparability := 'COMPARABLE';
  identity_conflicts integer;
  identity_unresolved integer;
  identity_definition_count integer;
  missing_margin_coverage integer;
  activation_definition_count integer;
  retention_definition_count integer;
  retention_window_incomplete integer;
  contribution_margin_definition_count integer;
  definition_drift_count integer;
  late_record_count integer;
  incomplete_watermark_count integer;
  currency_provenance_count integer;
  out_of_order_count integer;
  unhealthy_source_count integer;
  input_hash text;
  assessment_id uuid;
begin
  select tenant_id into target_tenant from public.businesses where id = p_business_id;
  if actor_id is null or target_tenant is null or not public.has_business_role(target_tenant, p_business_id, array['owner','admin']::public.tenant_role[]) then
    raise exception using errcode = '42501', message = 'A business owner or admin is required to create a quality assessment.';
  end if;
  if p_window_to <= p_window_from or char_length(btrim(coalesce(p_policy_version, ''))) = 0 then
    raise exception using errcode = '22023', message = 'Quality assessment window and policy version are invalid.';
  end if;
  select count(*) into activation_definition_count
  from public.measurement_metric_definitions definition
  where definition.tenant_id = target_tenant and definition.business_id = p_business_id
    and definition.status = 'APPROVED' and definition.kind = 'ACTIVATION';
  if activation_definition_count = 0 then
    issue_list := issue_list || jsonb_build_array(jsonb_build_object('code', 'DEFINITION_MISSING', 'severity', 'ERROR', 'affectedUses', jsonb_build_array('ACTIVATION_ANALYSIS', 'FUNNEL_ANALYSIS')));
    use_statuses := use_statuses || jsonb_build_object('ACTIVATION_ANALYSIS', 'BLOCKED', 'FUNNEL_ANALYSIS', 'BLOCKED');
    quality_status := 'FAIL'; comparability := 'NOT_COMPARABLE';
  end if;
  select count(*) into retention_definition_count
  from public.measurement_metric_definitions definition
  where definition.tenant_id = target_tenant and definition.business_id = p_business_id
    and definition.status = 'APPROVED' and definition.kind = 'RETENTION';
  if retention_definition_count = 0 then
    issue_list := issue_list || jsonb_build_array(jsonb_build_object('code', 'DEFINITION_MISSING', 'severity', 'ERROR', 'affectedUses', jsonb_build_array('RETENTION_ANALYSIS')));
    use_statuses := use_statuses || jsonb_build_object('RETENTION_ANALYSIS', 'BLOCKED');
    quality_status := 'FAIL'; comparability := 'NOT_COMPARABLE';
  end if;
  select count(*) into identity_definition_count
  from public.measurement_identity_definitions definition
  where definition.tenant_id = target_tenant and definition.business_id = p_business_id
    and definition.status = 'APPROVED';
  if identity_definition_count = 0 then
    issue_list := issue_list || jsonb_build_array(jsonb_build_object(
      'code', 'DEFINITION_MISSING', 'severity', 'ERROR', 'definitionType', 'IDENTITY',
      'affectedUses', jsonb_build_array('FUNNEL_ANALYSIS', 'ACTIVATION_ANALYSIS', 'RETENTION_ANALYSIS', 'ATTRIBUTION_REPORTING', 'UNIT_ECONOMICS')
    ));
    use_statuses := use_statuses || jsonb_build_object(
      'FUNNEL_ANALYSIS', 'BLOCKED', 'ACTIVATION_ANALYSIS', 'BLOCKED',
      'RETENTION_ANALYSIS', 'BLOCKED', 'ATTRIBUTION_REPORTING', 'BLOCKED',
      'UNIT_ECONOMICS', 'BLOCKED'
    );
    quality_status := 'FAIL'; comparability := 'NOT_COMPARABLE';
  end if;
  select count(*) into retention_window_incomplete
  from public.measurement_metric_definitions definition
  where definition.tenant_id = target_tenant and definition.business_id = p_business_id
    and definition.status = 'APPROVED' and definition.kind = 'RETENTION'
    and p_window_to + make_interval(days => (definition.cohort_window ->> 'windowDays')::integer) > now();
  if retention_window_incomplete > 0 then
    issue_list := issue_list || jsonb_build_array(jsonb_build_object(
      'code', 'WINDOW_INCOMPLETE', 'severity', 'ERROR', 'definitionType', 'RETENTION',
      'count', retention_window_incomplete, 'affectedUses', jsonb_build_array('RETENTION_ANALYSIS')
    ));
    use_statuses := use_statuses || jsonb_build_object('RETENTION_ANALYSIS', 'BLOCKED');
    if quality_status = 'PASS' then quality_status := 'PARTIAL'; end if;
    if comparability = 'COMPARABLE' then comparability := 'PARTIAL'; end if;
  end if;
  select count(*) into contribution_margin_definition_count
  from public.measurement_metric_definitions definition
  where definition.tenant_id = target_tenant and definition.business_id = p_business_id
    and definition.status = 'APPROVED' and definition.kind = 'CONTRIBUTION_MARGIN';
  if contribution_margin_definition_count = 0 then
    issue_list := issue_list || jsonb_build_array(jsonb_build_object(
      'code', 'DEFINITION_MISSING', 'severity', 'ERROR',
      'affectedUses', jsonb_build_array('CONTRIBUTION_MARGIN_ANALYSIS', 'UNIT_ECONOMICS', 'GROWTH_DIAGNOSIS')
    ));
    use_statuses := use_statuses || jsonb_build_object(
      'CONTRIBUTION_MARGIN_ANALYSIS', 'BLOCKED', 'UNIT_ECONOMICS', 'BLOCKED', 'GROWTH_DIAGNOSIS', 'BLOCKED'
    );
    quality_status := 'FAIL'; comparability := 'NOT_COMPARABLE';
  end if;
  select count(*) into identity_conflicts
  from public.measurement_identity_links link
  where link.tenant_id = target_tenant
    and link.business_id = p_business_id
    and link.status in ('CONFLICT', 'REJECTED');
  select identity_conflicts + count(*) into identity_conflicts
  from public.measurement_identity_links earlier
  join public.measurement_identity_links later
    on later.id > earlier.id
   and later.tenant_id = earlier.tenant_id
   and later.business_id = earlier.business_id
   and later.identity_kind = earlier.identity_kind
   and later.identity_value_hash = earlier.identity_value_hash
   and later.status = 'RESOLVED'
   and (later.resolved_entity_kind || ':' || later.resolved_entity_id)
       is distinct from (earlier.resolved_entity_kind || ':' || earlier.resolved_entity_id)
   and coalesce(earlier.valid_from, '-infinity'::timestamptz) < coalesce(later.valid_until, 'infinity'::timestamptz)
   and coalesce(later.valid_from, '-infinity'::timestamptz) < coalesce(earlier.valid_until, 'infinity'::timestamptz)
  where earlier.tenant_id = target_tenant
    and earlier.business_id = p_business_id
    and earlier.status = 'RESOLVED';
  if identity_conflicts > 0 then
    issue_list := issue_list || jsonb_build_array(jsonb_build_object(
      'code', 'IDENTITY_RESOLUTION_CONFLICT', 'severity', 'ERROR', 'count', identity_conflicts,
      'affectedUses', jsonb_build_array('FUNNEL_ANALYSIS', 'RETENTION_ANALYSIS', 'ATTRIBUTION_REPORTING', 'EXPERIMENT_ANALYSIS', 'GROWTH_DIAGNOSIS', 'UNIT_ECONOMICS')
    ));
    use_statuses := use_statuses || jsonb_build_object(
      'FUNNEL_ANALYSIS', 'BLOCKED', 'RETENTION_ANALYSIS', 'BLOCKED',
      'ATTRIBUTION_REPORTING', 'BLOCKED', 'EXPERIMENT_ANALYSIS', 'BLOCKED',
      'GROWTH_DIAGNOSIS', 'BLOCKED', 'UNIT_ECONOMICS', 'BLOCKED'
    );
    quality_status := 'FAIL'; comparability := 'NOT_COMPARABLE';
  end if;
  select count(*) into identity_unresolved
  from public.measurement_identity_links link
  where link.tenant_id = target_tenant
    and link.business_id = p_business_id
    and link.status = 'UNRESOLVED';
  if identity_unresolved > 0 then
    issue_list := issue_list || jsonb_build_array(jsonb_build_object(
      'code', 'IDENTITY_UNRESOLVED', 'severity', 'ERROR', 'count', identity_unresolved,
      'affectedUses', jsonb_build_array('FUNNEL_ANALYSIS', 'ACTIVATION_ANALYSIS', 'RETENTION_ANALYSIS', 'ATTRIBUTION_REPORTING', 'EXPERIMENT_ANALYSIS', 'UNIT_ECONOMICS')
    ));
    use_statuses := use_statuses || jsonb_build_object(
      'FUNNEL_ANALYSIS', 'BLOCKED', 'ACTIVATION_ANALYSIS', 'BLOCKED',
      'RETENTION_ANALYSIS', 'BLOCKED', 'ATTRIBUTION_REPORTING', 'BLOCKED',
      'EXPERIMENT_ANALYSIS', 'BLOCKED', 'UNIT_ECONOMICS', 'BLOCKED'
    );
    quality_status := 'FAIL'; comparability := 'NOT_COMPARABLE';
  end if;
  select count(*) into definition_drift_count
  from public.measurement_events event
  left join public.measurement_event_definitions definition on definition.id = event.event_definition_id
    and definition.tenant_id = event.tenant_id and definition.business_id = event.business_id
  where event.tenant_id = target_tenant and event.business_id = p_business_id
    and event.occurred_at >= p_window_from and event.occurred_at < p_window_to
    and (definition.id is null or definition.status <> 'APPROVED');
  select definition_drift_count + count(*) into definition_drift_count
  from public.measurement_metric_definitions definition
  where definition.tenant_id = target_tenant
    and definition.business_id = p_business_id
    and definition.status = 'SUPERSEDED'
    and definition.effective_from < p_window_to
    and definition.effective_until is not null
    and definition.effective_until > p_window_from;
  select definition_drift_count + count(*) into definition_drift_count
  from public.measurement_identity_definitions definition
  where definition.tenant_id = target_tenant
    and definition.business_id = p_business_id
    and definition.status = 'SUPERSEDED'
    and definition.effective_from < p_window_to
    and definition.effective_until is not null
    and definition.effective_until > p_window_from;
  if definition_drift_count > 0 then
    issue_list := issue_list || jsonb_build_array(jsonb_build_object('code', 'DEFINITION_CHANGED', 'severity', 'ERROR', 'count', definition_drift_count, 'affectedUses', jsonb_build_array('PERIOD_COMPARISON')));
    use_statuses := use_statuses || jsonb_build_object('PERIOD_COMPARISON', 'BLOCKED');
    quality_status := 'FAIL'; comparability := 'NOT_COMPARABLE';
  end if;
  select (
    (select count(*) from public.measurement_events event
      where event.tenant_id = target_tenant and event.business_id = p_business_id
        and event.occurred_at >= p_window_from and event.occurred_at < p_window_to
        and event.received_at >= p_window_to)
    + (select count(*) from public.measurement_financial_entries entry
      where entry.tenant_id = target_tenant and entry.business_id = p_business_id
        and entry.occurred_at >= p_window_from and entry.occurred_at < p_window_to
        and entry.received_at >= p_window_to)
  ) into late_record_count;
  if late_record_count > 0 then
    issue_list := issue_list || jsonb_build_array(jsonb_build_object('code', 'LATE_ARRIVING', 'severity', 'ERROR', 'count', late_record_count, 'affectedUses', jsonb_build_array('ACTIVATION_ANALYSIS', 'REVENUE_ANALYSIS', 'PERIOD_COMPARISON')));
    use_statuses := use_statuses || jsonb_build_object('ACTIVATION_ANALYSIS', 'BLOCKED', 'REVENUE_ANALYSIS', 'BLOCKED', 'PERIOD_COMPARISON', 'BLOCKED');
    if comparability = 'COMPARABLE' then comparability := 'PARTIAL'; end if;
    if quality_status = 'PASS' then quality_status := 'PARTIAL'; end if;
  end if;
  select (
    (select count(*) from public.measurement_events event
      where event.tenant_id = target_tenant and event.business_id = p_business_id
        and event.occurred_at >= p_window_from and event.occurred_at < p_window_to
        and event.received_at < event.occurred_at)
    + (select count(*) from public.measurement_financial_entries entry
      where entry.tenant_id = target_tenant and entry.business_id = p_business_id
        and entry.occurred_at >= p_window_from and entry.occurred_at < p_window_to
        and entry.received_at < entry.occurred_at)
  ) into out_of_order_count;
  if out_of_order_count > 0 then
    issue_list := issue_list || jsonb_build_array(jsonb_build_object(
      'code', 'OUT_OF_ORDER', 'severity', 'ERROR', 'count', out_of_order_count,
      'affectedUses', jsonb_build_array('FUNNEL_ANALYSIS', 'REVENUE_ANALYSIS', 'PERIOD_COMPARISON', 'EXPERIMENT_ANALYSIS')
    ));
    use_statuses := use_statuses || jsonb_build_object(
      'FUNNEL_ANALYSIS', 'BLOCKED', 'REVENUE_ANALYSIS', 'BLOCKED',
      'PERIOD_COMPARISON', 'BLOCKED', 'EXPERIMENT_ANALYSIS', 'BLOCKED'
    );
    quality_status := 'FAIL'; comparability := 'NOT_COMPARABLE';
  end if;
  select count(*) into incomplete_watermark_count
  from (
    select event.source_provider, event.source_identity
    from public.measurement_events event
    where event.tenant_id = target_tenant and event.business_id = p_business_id
      and event.occurred_at >= p_window_from and event.occurred_at < p_window_to
    union
    select entry.source_provider, entry.source_identity
    from public.measurement_financial_entries entry
    where entry.tenant_id = target_tenant and entry.business_id = p_business_id
      and entry.occurred_at >= p_window_from and entry.occurred_at < p_window_to
  ) source_ref
  where not coalesce((
    select watermark.source_status = 'COMPLETE'
      and watermark.occurred_through >= p_window_to
      and watermark.received_through >= p_window_to
      and jsonb_array_length(watermark.known_gaps) = 0
    from public.measurement_source_watermarks watermark
    where watermark.tenant_id = target_tenant
      and watermark.business_id = p_business_id
      and watermark.source_provider = source_ref.source_provider
      and watermark.source_identity = source_ref.source_identity
    order by watermark.captured_at desc, watermark.created_at desc, watermark.id desc
    limit 1
  ), false);
  if incomplete_watermark_count > 0 then
    issue_list := issue_list || jsonb_build_array(jsonb_build_object('code', 'WINDOW_INCOMPLETE', 'severity', 'ERROR', 'count', incomplete_watermark_count, 'affectedUses', jsonb_build_array('REVENUE_ANALYSIS', 'PERIOD_COMPARISON')));
    use_statuses := use_statuses || jsonb_build_object('REVENUE_ANALYSIS', 'BLOCKED', 'PERIOD_COMPARISON', 'BLOCKED');
    if comparability = 'COMPARABLE' then comparability := 'PARTIAL'; end if;
    if quality_status = 'PASS' then quality_status := 'PARTIAL'; end if;
  end if;
  select count(*) into unhealthy_source_count
  from (
    select distinct on (watermark.source_provider, watermark.source_identity)
      watermark.source_provider, watermark.source_identity,
      watermark.source_health, watermark.source_status
    from public.measurement_source_watermarks watermark
    where watermark.tenant_id = target_tenant and watermark.business_id = p_business_id
    order by watermark.source_provider, watermark.source_identity,
      watermark.captured_at desc, watermark.created_at desc, watermark.id desc
  ) latest
  where latest.source_health in ('BROKEN', 'DEGRADED') or latest.source_status = 'STALE';
  if unhealthy_source_count > 0 then
    issue_list := issue_list || jsonb_build_array(jsonb_build_object(
      'code', 'TRACKING_BROKEN', 'severity', 'ERROR', 'count', unhealthy_source_count,
      'affectedUses', jsonb_build_array('FUNNEL_ANALYSIS', 'REVENUE_ANALYSIS', 'PERIOD_COMPARISON', 'EXPERIMENT_ANALYSIS')
    ));
    use_statuses := use_statuses || jsonb_build_object(
      'FUNNEL_ANALYSIS', 'BLOCKED', 'REVENUE_ANALYSIS', 'BLOCKED',
      'PERIOD_COMPARISON', 'BLOCKED', 'EXPERIMENT_ANALYSIS', 'BLOCKED'
    );
    quality_status := 'FAIL'; comparability := 'NOT_COMPARABLE';
  end if;
  select count(*) into currency_provenance_count
  from public.measurement_financial_entries entry
  where entry.tenant_id = target_tenant and entry.business_id = p_business_id
    and entry.occurred_at >= p_window_from and entry.occurred_at < p_window_to
    and not (
      entry.exchange_rate is null and exists (
        select 1 from public.measurement_metric_definitions definition
        where definition.tenant_id = target_tenant
          and definition.business_id = p_business_id
          and definition.status = 'APPROVED'
          and definition.reporting_currency = entry.currency
      )
      or entry.exchange_rate is not null
        and public.measurement_exchange_rate_valid(entry.exchange_rate)
        and exists (
          select 1 from public.measurement_metric_definitions definition
          where definition.tenant_id = target_tenant
            and definition.business_id = p_business_id
            and definition.status = 'APPROVED'
            and definition.reporting_currency = entry.exchange_rate ->> 'reportingCurrency'
        )
    );
  if currency_provenance_count > 0 then
    issue_list := issue_list || jsonb_build_array(jsonb_build_object('code', 'CURRENCY_CONFLICT', 'severity', 'ERROR', 'count', currency_provenance_count, 'affectedUses', jsonb_build_array('REVENUE_ANALYSIS', 'UNIT_ECONOMICS', 'CONTRIBUTION_MARGIN_ANALYSIS')));
    use_statuses := use_statuses || jsonb_build_object('REVENUE_ANALYSIS', 'BLOCKED', 'UNIT_ECONOMICS', 'BLOCKED', 'CONTRIBUTION_MARGIN_ANALYSIS', 'BLOCKED');
    quality_status := 'FAIL'; comparability := 'NOT_COMPARABLE';
  end if;
  select count(*) into missing_margin_coverage
  from public.measurement_metric_definitions definition
  where definition.tenant_id = target_tenant and definition.business_id = p_business_id
    and definition.status = 'APPROVED' and definition.kind = 'CONTRIBUTION_MARGIN'
    and not coalesce((
      select coverage.status = 'COMPLETE'
        and jsonb_array_length(coverage.missing_cost_categories) = 0
        and coverage.included_cost_categories @> definition.included_cost_categories
        and not exists (
          select 1
          from jsonb_array_elements_text(definition.included_cost_categories) required(category)
          where coverage.component_statuses ->> required.category is distinct from 'COMPLETE'
        )
      from public.measurement_financial_coverage coverage
      where coverage.tenant_id = target_tenant and coverage.business_id = p_business_id
        and coverage.metric_definition_id = definition.id and coverage.metric_definition_version = definition.version
      order by coverage.evaluated_at desc, coverage.created_at desc, coverage.id desc
      limit 1
    ), false);
  if missing_margin_coverage > 0 then
    issue_list := issue_list || jsonb_build_array(jsonb_build_object('code', 'COST_INCOMPLETE', 'severity', 'ERROR', 'count', missing_margin_coverage, 'affectedUses', jsonb_build_array('CONTRIBUTION_MARGIN_ANALYSIS', 'UNIT_ECONOMICS', 'EXPERIMENT_ANALYSIS', 'GROWTH_DIAGNOSIS')));
    use_statuses := use_statuses || jsonb_build_object('CONTRIBUTION_MARGIN_ANALYSIS', 'BLOCKED', 'UNIT_ECONOMICS', 'BLOCKED', 'EXPERIMENT_ANALYSIS', 'BLOCKED', 'GROWTH_DIAGNOSIS', 'BLOCKED');
    quality_status := 'FAIL'; comparability := 'NOT_COMPARABLE';
  end if;
  if exists (
    select 1 from public.measurement_events event
    where event.tenant_id = target_tenant and event.business_id = p_business_id
      and event.occurred_at >= p_window_from and event.occurred_at < p_window_to and event.duplicate_status in ('UNASSESSED', 'CONFLICT', 'POTENTIAL_DUPLICATE')
  ) or exists (
    select 1 from public.measurement_financial_entries entry
    where entry.tenant_id = target_tenant and entry.business_id = p_business_id
      and entry.occurred_at >= p_window_from and entry.occurred_at < p_window_to and entry.duplicate_status in ('UNASSESSED', 'CONFLICT', 'POTENTIAL_DUPLICATE')
  ) then
    issue_list := issue_list || jsonb_build_array(jsonb_build_object('code', 'DUPLICATE_RISK', 'severity', 'ERROR', 'affectedUses', jsonb_build_array('FUNNEL_ANALYSIS', 'REVENUE_ANALYSIS', 'EXPERIMENT_ANALYSIS')));
    use_statuses := use_statuses || jsonb_build_object('FUNNEL_ANALYSIS', 'BLOCKED', 'REVENUE_ANALYSIS', 'BLOCKED', 'EXPERIMENT_ANALYSIS', 'BLOCKED');
    quality_status := 'FAIL'; comparability := 'NOT_COMPARABLE';
  end if;
  input_hash := public.measurement_sha256(jsonb_build_object(
    'businessId', p_business_id, 'windowFrom', p_window_from, 'windowTo', p_window_to,
    'policyVersion', p_policy_version,
    'events', (select coalesce(jsonb_agg(to_jsonb(event) order by event.id), '[]'::jsonb) from public.measurement_events event where event.tenant_id = target_tenant and event.business_id = p_business_id and event.occurred_at >= p_window_from and event.occurred_at < p_window_to),
    'financialEntries', (select coalesce(jsonb_agg(to_jsonb(entry) order by entry.id), '[]'::jsonb) from public.measurement_financial_entries entry where entry.tenant_id = target_tenant and entry.business_id = p_business_id and entry.occurred_at >= p_window_from and entry.occurred_at < p_window_to),
    'eventDefinitions', (select coalesce(jsonb_agg(to_jsonb(definition) order by definition.id, definition.version), '[]'::jsonb) from public.measurement_event_definitions definition where definition.tenant_id = target_tenant and definition.business_id = p_business_id),
    'metricDefinitions', (select coalesce(jsonb_agg(to_jsonb(definition) order by definition.id, definition.version), '[]'::jsonb) from public.measurement_metric_definitions definition where definition.tenant_id = target_tenant and definition.business_id = p_business_id),
    'identityDefinitions', (select coalesce(jsonb_agg(to_jsonb(definition) order by definition.id, definition.version), '[]'::jsonb) from public.measurement_identity_definitions definition where definition.tenant_id = target_tenant and definition.business_id = p_business_id),
    'identityLinks', (select coalesce(jsonb_agg(to_jsonb(link) order by link.id, link.version), '[]'::jsonb) from public.measurement_identity_links link where link.tenant_id = target_tenant and link.business_id = p_business_id),
    'attributionClaims', (select coalesce(jsonb_agg(to_jsonb(claim) order by claim.id), '[]'::jsonb) from public.measurement_attribution_claims claim where claim.tenant_id = target_tenant and claim.business_id = p_business_id),
    'sourceWatermarks', (select coalesce(jsonb_agg(to_jsonb(watermark) order by watermark.source_provider, watermark.source_identity, watermark.captured_at, watermark.id), '[]'::jsonb) from public.measurement_source_watermarks watermark where watermark.tenant_id = target_tenant and watermark.business_id = p_business_id),
    'financialCoverage', (select coalesce(jsonb_agg(to_jsonb(coverage) order by coverage.metric_definition_id, coverage.metric_definition_version, coverage.evaluated_at, coverage.id), '[]'::jsonb) from public.measurement_financial_coverage coverage where coverage.tenant_id = target_tenant and coverage.business_id = p_business_id),
    'activationDefinitions', activation_definition_count, 'retentionDefinitions', retention_definition_count,
    'identityDefinitionsCount', identity_definition_count,
    'contributionMarginDefinitions', contribution_margin_definition_count,
    'definitionDrift', definition_drift_count, 'lateRecords', late_record_count,
    'retentionWindowIncomplete', retention_window_incomplete,
    'identityUnresolved', identity_unresolved, 'identityConflicts', identity_conflicts,
    'outOfOrderRecords', out_of_order_count, 'unhealthySources', unhealthy_source_count,
    'incompleteWatermarks', incomplete_watermark_count, 'currencyProvenance', currency_provenance_count,
    'issues', issue_list
  )::text);
  insert into public.measurement_quality_assessments (
    tenant_id, business_id, window_from, window_to, policy_version, status, comparability,
    use_eligibility, issues, input_hash, created_by
  ) values (
    target_tenant, p_business_id, p_window_from, p_window_to, btrim(p_policy_version), quality_status,
    comparability, use_statuses, issue_list, input_hash, actor_id
  ) returning id into assessment_id;
  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (target_tenant, actor_id, 'measurement.quality_assessed', 'measurement_quality_assessment', assessment_id, jsonb_build_object('business_id', p_business_id, 'status', quality_status, 'comparability', comparability));
  return assessment_id;
end;
$$;

create or replace function public.create_measurement_snapshot(
  p_business_id uuid,
  p_window_from timestamptz,
  p_window_to timestamptz,
  p_quality_assessment_id uuid,
  p_effective_at timestamptz default now()
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  target_tenant uuid;
  assessment public.measurement_quality_assessments%rowtype;
  previous public.measurement_snapshots%rowtype;
  existing_snapshot_id uuid;
  has_previous boolean := false;
  snapshot_id uuid := public.measurement_uuid();
  next_revision integer := 1;
  event_refs jsonb;
  financial_refs jsonb;
  v_definition_refs jsonb;
  v_event_definition_refs jsonb;
  v_identity_definition_refs jsonb;
  v_identity_refs jsonb;
  v_attribution_refs jsonb;
  v_watermark_refs jsonb;
  v_coverage_refs jsonb;
  body jsonb;
  content_hash text;
begin
  select tenant_id into target_tenant from public.businesses where id = p_business_id;
  if actor_id is null or target_tenant is null or not public.has_business_role(target_tenant, p_business_id, array['owner','admin']::public.tenant_role[]) then
    raise exception using errcode = '42501', message = 'A business owner or admin is required to create a Measurement snapshot.';
  end if;
  select * into assessment from public.measurement_quality_assessments
  where id = p_quality_assessment_id and tenant_id = target_tenant and business_id = p_business_id;
  if not found or assessment.window_from <> p_window_from or assessment.window_to <> p_window_to then
    raise exception using errcode = '22023', message = 'The quality assessment does not match this snapshot window.';
  end if;
  -- Serialize revisions and idempotency probes for each business.
  perform pg_advisory_xact_lock(hashtextextended(target_tenant::text || ':' || p_business_id::text, 0));
  select * into previous from public.measurement_snapshots
  where tenant_id = target_tenant and business_id = p_business_id
    and window_from = p_window_from and window_to = p_window_to
  order by revision desc limit 1 for update;
  has_previous := found;
  if has_previous then next_revision := previous.revision + 1; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', event.id, 'hash', public.measurement_sha256(to_jsonb(event)::text)) order by event.id), '[]'::jsonb) into event_refs
  from public.measurement_events event where event.tenant_id = target_tenant and event.business_id = p_business_id and event.occurred_at >= p_window_from and event.occurred_at < p_window_to;
  select coalesce(jsonb_agg(jsonb_build_object('id', entry.id, 'hash', public.measurement_sha256(to_jsonb(entry)::text)) order by entry.id), '[]'::jsonb) into financial_refs
  from public.measurement_financial_entries entry where entry.tenant_id = target_tenant and entry.business_id = p_business_id and entry.occurred_at >= p_window_from and entry.occurred_at < p_window_to;
  select coalesce(jsonb_agg(jsonb_build_object('id', definition.id, 'version', definition.version, 'hash', public.measurement_sha256(to_jsonb(definition)::text)) order by definition.id, definition.version), '[]'::jsonb) into v_definition_refs
  from public.measurement_metric_definitions definition
  where definition.tenant_id = target_tenant and definition.business_id = p_business_id
    and definition.status in ('APPROVED', 'SUPERSEDED')
    and definition.effective_from < p_window_to
    and (definition.effective_until is null or definition.effective_until > p_window_from);
  select coalesce(jsonb_agg(jsonb_build_object('id', definition.id, 'version', definition.version, 'hash', public.measurement_sha256(to_jsonb(definition)::text)) order by definition.id, definition.version), '[]'::jsonb) into v_event_definition_refs
  from public.measurement_event_definitions definition
  where definition.tenant_id = target_tenant and definition.business_id = p_business_id
    and exists (
      select 1 from public.measurement_events event
      where event.tenant_id = target_tenant and event.business_id = p_business_id
        and event.event_definition_id = definition.id
        and event.occurred_at >= p_window_from and event.occurred_at < p_window_to
    );
  select coalesce(jsonb_agg(jsonb_build_object('id', definition.id, 'version', definition.version, 'hash', public.measurement_sha256(to_jsonb(definition)::text)) order by definition.id, definition.version), '[]'::jsonb) into v_identity_definition_refs
  from public.measurement_identity_definitions definition
  where definition.tenant_id = target_tenant and definition.business_id = p_business_id
    and definition.status in ('APPROVED', 'SUPERSEDED')
    and definition.effective_from < p_window_to
    and (definition.effective_until is null or definition.effective_until > p_window_from);
  select coalesce(jsonb_agg(jsonb_build_object('id', link.id, 'version', link.version, 'hash', public.measurement_sha256(to_jsonb(link)::text)) order by link.id, link.version), '[]'::jsonb) into v_identity_refs
  from public.measurement_identity_links link where link.tenant_id = target_tenant and link.business_id = p_business_id;
  select coalesce(jsonb_agg(jsonb_build_object('id', claim.id, 'hash', public.measurement_sha256(to_jsonb(claim)::text)) order by claim.id), '[]'::jsonb) into v_attribution_refs
  from public.measurement_attribution_claims claim
  where claim.tenant_id = target_tenant and claim.business_id = p_business_id
    and claim.status = 'ACTIVE'
    and not exists (
      select 1 from public.measurement_attribution_claims replacement
      where replacement.supersedes_claim_id = claim.id and replacement.status = 'ACTIVE'
    );
  select coalesce(jsonb_agg(jsonb_build_object('id', watermark.id, 'hash', public.measurement_sha256(to_jsonb(watermark)::text)) order by watermark.id), '[]'::jsonb) into v_watermark_refs
  from public.measurement_source_watermarks watermark where watermark.tenant_id = target_tenant and watermark.business_id = p_business_id;
  select coalesce(jsonb_agg(jsonb_build_object('id', coverage.id, 'hash', public.measurement_sha256(to_jsonb(coverage)::text)) order by coverage.id), '[]'::jsonb) into v_coverage_refs
  from public.measurement_financial_coverage coverage where coverage.tenant_id = target_tenant and coverage.business_id = p_business_id;
  select snapshot.id into existing_snapshot_id
  from public.measurement_snapshots snapshot
  where snapshot.tenant_id = target_tenant and snapshot.business_id = p_business_id
    and snapshot.window_from = p_window_from and snapshot.window_to = p_window_to
    and snapshot.effective_at = p_effective_at
    and snapshot.quality_assessment_id = assessment.id
    and snapshot.comparability = assessment.comparability
    and snapshot.behavioral_events = event_refs
    and snapshot.financial_entries = financial_refs
    and snapshot.definition_refs = v_definition_refs
    and snapshot.event_definition_refs = v_event_definition_refs
    and snapshot.identity_definition_refs = v_identity_definition_refs
    and snapshot.identity_refs = v_identity_refs
    and snapshot.attribution_refs = v_attribution_refs
    and snapshot.watermark_refs = v_watermark_refs
    and snapshot.coverage_refs = v_coverage_refs
  order by snapshot.revision desc, snapshot.id
  limit 1;
  if existing_snapshot_id is not null then
    return existing_snapshot_id;
  end if;
  body := jsonb_build_object(
    'tenantId', target_tenant, 'businessId', p_business_id,
    'windowFrom', p_window_from, 'windowTo', p_window_to, 'revision', next_revision,
    'effectiveAt', p_effective_at, 'replacesSnapshotId', case when has_previous then previous.id else null end,
    'behavioralEvents', event_refs, 'financialEntries', financial_refs, 'definitions', v_definition_refs,
    'eventDefinitions', v_event_definition_refs,
    'identityDefinitions', v_identity_definition_refs,
    'identities', v_identity_refs, 'attribution', v_attribution_refs, 'watermarks', v_watermark_refs,
    'coverage', v_coverage_refs, 'qualityAssessmentId', assessment.id, 'qualityInputHash', assessment.input_hash,
    'comparability', assessment.comparability
  );
  content_hash := public.measurement_sha256(body::text);
  insert into public.measurement_snapshots (
    id, tenant_id, business_id, window_from, window_to, revision, effective_at, replaces_snapshot_id,
    behavioral_events, financial_entries, definition_refs, identity_refs, attribution_refs,
    event_definition_refs, identity_definition_refs, watermark_refs, coverage_refs,
    quality_assessment_id, comparability, content_hash, created_by
  ) values (
    snapshot_id, target_tenant, p_business_id, p_window_from, p_window_to, next_revision, p_effective_at,
    case when has_previous then previous.id else null end, event_refs, financial_refs,
    v_definition_refs, v_identity_refs, v_attribution_refs, v_event_definition_refs,
    v_identity_definition_refs, v_watermark_refs, v_coverage_refs,
    assessment.id, assessment.comparability, content_hash, actor_id
  );
  insert into public.measurement_snapshot_records (
    tenant_id, business_id, snapshot_id, record_kind, record_id,
    record_version, record_hash, record_order
  )
  select target_tenant, p_business_id, snapshot_id, pinned.record_kind,
    pinned.record_id, pinned.record_version, pinned.record_hash, pinned.record_order
  from (
    select 'BEHAVIORAL_EVENT'::public.measurement_snapshot_record_kind as record_kind,
      (item.value ->> 'id')::uuid as record_id, null::integer as record_version,
      item.value ->> 'hash' as record_hash, item.ordinality::integer as record_order
    from jsonb_array_elements(event_refs) with ordinality item(value, ordinality)
    union all
    select 'FINANCIAL_ENTRY'::public.measurement_snapshot_record_kind,
      (item.value ->> 'id')::uuid, null::integer, item.value ->> 'hash', item.ordinality::integer
    from jsonb_array_elements(financial_refs) with ordinality item(value, ordinality)
    union all
    select 'EVENT_DEFINITION'::public.measurement_snapshot_record_kind,
      (item.value ->> 'id')::uuid, (item.value ->> 'version')::integer,
      item.value ->> 'hash', item.ordinality::integer
    from jsonb_array_elements(v_event_definition_refs) with ordinality item(value, ordinality)
    union all
    select 'METRIC_DEFINITION'::public.measurement_snapshot_record_kind,
      (item.value ->> 'id')::uuid, (item.value ->> 'version')::integer,
      item.value ->> 'hash', item.ordinality::integer
    from jsonb_array_elements(v_definition_refs) with ordinality item(value, ordinality)
    union all
    select 'IDENTITY_DEFINITION'::public.measurement_snapshot_record_kind,
      (item.value ->> 'id')::uuid, (item.value ->> 'version')::integer,
      item.value ->> 'hash', item.ordinality::integer
    from jsonb_array_elements(v_identity_definition_refs) with ordinality item(value, ordinality)
    union all
    select 'IDENTITY_LINK'::public.measurement_snapshot_record_kind,
      (item.value ->> 'id')::uuid, (item.value ->> 'version')::integer,
      item.value ->> 'hash', item.ordinality::integer
    from jsonb_array_elements(v_identity_refs) with ordinality item(value, ordinality)
    union all
    select 'ATTRIBUTION_CLAIM'::public.measurement_snapshot_record_kind,
      (item.value ->> 'id')::uuid, null::integer, item.value ->> 'hash', item.ordinality::integer
    from jsonb_array_elements(v_attribution_refs) with ordinality item(value, ordinality)
    union all
    select 'SOURCE_WATERMARK'::public.measurement_snapshot_record_kind,
      (item.value ->> 'id')::uuid, null::integer, item.value ->> 'hash', item.ordinality::integer
    from jsonb_array_elements(v_watermark_refs) with ordinality item(value, ordinality)
    union all
    select 'FINANCIAL_COVERAGE'::public.measurement_snapshot_record_kind,
      (item.value ->> 'id')::uuid, null::integer, item.value ->> 'hash', item.ordinality::integer
    from jsonb_array_elements(v_coverage_refs) with ordinality item(value, ordinality)
    union all
    select 'QUALITY_ASSESSMENT'::public.measurement_snapshot_record_kind,
      assessment.id, null::integer, public.measurement_sha256(to_jsonb(assessment)::text), 1
  ) pinned;
  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (target_tenant, actor_id, 'measurement.snapshot.created', 'measurement_snapshot', snapshot_id, jsonb_build_object('business_id', p_business_id, 'revision', next_revision, 'content_hash', content_hash));
  return snapshot_id;
end;
$$;

-- RLS is enabled before any client grant.  No policy below grants canonical
-- mutation; narrow SECURITY DEFINER functions are the only write boundary.
alter table public.measurement_import_runs enable row level security;
alter table public.measurement_staging_records enable row level security;
alter table public.measurement_event_definitions enable row level security;
alter table public.measurement_metric_definitions enable row level security;
alter table public.measurement_identity_definitions enable row level security;
alter table public.measurement_events enable row level security;
alter table public.measurement_financial_entries enable row level security;
alter table public.measurement_identity_links enable row level security;
alter table public.measurement_attribution_claims enable row level security;
alter table public.measurement_source_watermarks enable row level security;
alter table public.measurement_financial_coverage enable row level security;
alter table public.measurement_quality_assessments enable row level security;
alter table public.measurement_snapshots enable row level security;
alter table public.measurement_snapshot_records enable row level security;

create policy "measurement_import_runs_select_scoped" on public.measurement_import_runs
for select to authenticated using (
  public.is_business_member(tenant_id, business_id)
  and (requested_by = (select auth.uid()) or public.has_business_role(tenant_id, business_id, array['owner','admin']::public.tenant_role[]))
);
create policy "measurement_staging_select_scoped" on public.measurement_staging_records
for select to authenticated using (
  public.is_business_member(tenant_id, business_id)
  and (exists (select 1 from public.measurement_import_runs run where run.id = import_run_id and run.requested_by = (select auth.uid()))
    or public.has_business_role(tenant_id, business_id, array['owner','admin']::public.tenant_role[]))
);
create policy "measurement_event_definitions_select_scoped" on public.measurement_event_definitions
for select to authenticated using (
  public.is_business_member(tenant_id, business_id)
  and (status in ('APPROVED', 'SUPERSEDED', 'ARCHIVED') or created_by = (select auth.uid()) or public.has_business_role(tenant_id, business_id, array['owner','admin']::public.tenant_role[]))
);
create policy "measurement_metric_definitions_select_scoped" on public.measurement_metric_definitions
for select to authenticated using (
  public.is_business_member(tenant_id, business_id)
  and (status in ('APPROVED', 'SUPERSEDED', 'ARCHIVED') or created_by = (select auth.uid()) or public.has_business_role(tenant_id, business_id, array['owner','admin']::public.tenant_role[]))
);
create policy "measurement_identity_definitions_select_scoped" on public.measurement_identity_definitions
for select to authenticated using (
  public.is_business_member(tenant_id, business_id)
  and (status in ('APPROVED', 'SUPERSEDED', 'ARCHIVED') or created_by = (select auth.uid()) or public.has_business_role(tenant_id, business_id, array['owner','admin']::public.tenant_role[]))
);
create policy "measurement_events_select_scoped" on public.measurement_events for select to authenticated using (public.is_business_member(tenant_id, business_id));
create policy "measurement_financial_select_scoped" on public.measurement_financial_entries for select to authenticated using (public.is_business_member(tenant_id, business_id));
create policy "measurement_identity_select_scoped" on public.measurement_identity_links for select to authenticated using (public.is_business_member(tenant_id, business_id));
create policy "measurement_attribution_select_scoped" on public.measurement_attribution_claims for select to authenticated using (public.is_business_member(tenant_id, business_id));
create policy "measurement_watermark_select_scoped" on public.measurement_source_watermarks for select to authenticated using (public.is_business_member(tenant_id, business_id));
create policy "measurement_coverage_select_scoped" on public.measurement_financial_coverage for select to authenticated using (public.is_business_member(tenant_id, business_id));
create policy "measurement_quality_select_scoped" on public.measurement_quality_assessments for select to authenticated using (public.is_business_member(tenant_id, business_id));
create policy "measurement_snapshots_select_scoped" on public.measurement_snapshots for select to authenticated using (public.is_business_member(tenant_id, business_id));
create policy "measurement_snapshot_records_select_scoped" on public.measurement_snapshot_records for select to authenticated using (public.is_business_member(tenant_id, business_id));

revoke all on table public.measurement_import_runs, public.measurement_staging_records,
  public.measurement_event_definitions, public.measurement_metric_definitions,
  public.measurement_identity_definitions,
  public.measurement_events, public.measurement_financial_entries,
  public.measurement_identity_links, public.measurement_attribution_claims,
  public.measurement_source_watermarks, public.measurement_financial_coverage,
  public.measurement_quality_assessments, public.measurement_snapshots,
  public.measurement_snapshot_records
from public, anon, authenticated, service_role;
grant select on table public.measurement_import_runs, public.measurement_staging_records,
  public.measurement_event_definitions, public.measurement_metric_definitions,
  public.measurement_identity_definitions,
  public.measurement_events, public.measurement_financial_entries,
  public.measurement_identity_links, public.measurement_attribution_claims,
  public.measurement_source_watermarks, public.measurement_financial_coverage,
  public.measurement_quality_assessments, public.measurement_snapshots,
  public.measurement_snapshot_records to authenticated;

revoke all on function public.measurement_set_updated_at() from public, anon, authenticated, service_role;
revoke all on function public.measurement_business_erasure_authorized(uuid) from public, anon, authenticated, service_role;
revoke all on function public.measurement_block_canonical_mutation() from public, anon, authenticated, service_role;
revoke all on function public.measurement_guard_staging_mutation() from public, anon, authenticated, service_role;
revoke all on function public.measurement_validate_lineage() from public, anon, authenticated, service_role;
revoke all on function public.measurement_validate_financial_outcome() from public, anon, authenticated, service_role;
revoke all on function public.measurement_validate_attribution() from public, anon, authenticated, service_role;
revoke all on function public.measurement_validate_identity_link() from public, anon, authenticated, service_role;
revoke all on function public.measurement_sha256(text) from public, anon, authenticated, service_role;
revoke all on function public.measurement_uuid() from public, anon, authenticated, service_role;
revoke all on function public.measurement_exchange_rate_valid(jsonb) from public, anon, authenticated, service_role;
revoke all on function public.measurement_has_required_fields(jsonb,jsonb) from public, anon, authenticated, service_role;
revoke all on function public.measurement_required_fields_valid(jsonb) from public, anon, authenticated, service_role;
revoke all on function public.measurement_identity_kinds_valid(jsonb) from public, anon, authenticated, service_role;
revoke all on function public.measurement_identity_refs_valid(jsonb) from public, anon, authenticated, service_role;
revoke all on function public.measurement_coverage_components_valid(jsonb) from public, anon, authenticated, service_role;
revoke all on function public.measurement_set_definition_hash() from public, anon, authenticated, service_role;
revoke all on function public.measurement_guard_definition_mutation() from public, anon, authenticated, service_role;
revoke all on function public.measurement_set_identity_provenance_hash() from public, anon, authenticated, service_role;
revoke all on function public.measurement_set_attribution_claim_hash() from public, anon, authenticated, service_role;
revoke all on function public.create_measurement_import(uuid,text,text,text,text) from public, anon, service_role;
revoke all on function public.stage_measurement_records(uuid,jsonb) from public, anon, service_role;
revoke all on function public.validate_measurement_import(uuid) from public, anon, service_role;
revoke all on function public.commit_measurement_import(uuid) from public, anon, service_role;
revoke all on function public.submit_measurement_event_definition(uuid,text,integer,jsonb,jsonb,jsonb,timestamptz,timestamptz,uuid) from public, anon, service_role;
revoke all on function public.approve_measurement_event_definition(uuid) from public, anon, service_role;
revoke all on function public.submit_measurement_metric_definition(uuid,text,text,integer,jsonb,jsonb,jsonb,text,jsonb,jsonb,timestamptz,timestamptz,uuid) from public, anon, service_role;
revoke all on function public.approve_measurement_metric_definition(uuid) from public, anon, service_role;
revoke all on function public.submit_measurement_identity_definition(uuid,text,integer,jsonb,jsonb,timestamptz,timestamptz,uuid) from public, anon, service_role;
revoke all on function public.approve_measurement_identity_definition(uuid) from public, anon, service_role;
revoke all on function public.create_measurement_quality_assessment(uuid,timestamptz,timestamptz,text) from public, anon, service_role;
revoke all on function public.create_measurement_snapshot(uuid,timestamptz,timestamptz,uuid,timestamptz) from public, anon, service_role;
revoke all on function public.create_measurement_identity_link(uuid,integer,text,text,text,text,text,numeric,text,text,text,timestamptz,timestamptz,uuid,uuid) from public, anon, service_role;
revoke all on function public.create_measurement_attribution_claim(uuid,uuid,text,text,text,text,integer,jsonb,numeric,numeric,text,text,uuid,text,text) from public, anon, service_role;
revoke all on function public.create_measurement_source_watermark(uuid,text,text,timestamptz,timestamptz,timestamptz,timestamptz,integer,jsonb,text,text,integer,text) from public, anon, service_role;
revoke all on function public.create_measurement_financial_coverage(uuid,uuid,integer,text,text,jsonb,jsonb,timestamptz,text,jsonb) from public, anon, service_role;
grant execute on function public.create_measurement_import(uuid,text,text,text,text) to authenticated;
grant execute on function public.stage_measurement_records(uuid,jsonb) to authenticated;
grant execute on function public.validate_measurement_import(uuid) to authenticated;
grant execute on function public.commit_measurement_import(uuid) to authenticated;
grant execute on function public.submit_measurement_event_definition(uuid,text,integer,jsonb,jsonb,jsonb,timestamptz,timestamptz,uuid) to authenticated;
grant execute on function public.approve_measurement_event_definition(uuid) to authenticated;
grant execute on function public.submit_measurement_metric_definition(uuid,text,text,integer,jsonb,jsonb,jsonb,text,jsonb,jsonb,timestamptz,timestamptz,uuid) to authenticated;
grant execute on function public.approve_measurement_metric_definition(uuid) to authenticated;
grant execute on function public.submit_measurement_identity_definition(uuid,text,integer,jsonb,jsonb,timestamptz,timestamptz,uuid) to authenticated;
grant execute on function public.approve_measurement_identity_definition(uuid) to authenticated;
grant execute on function public.create_measurement_quality_assessment(uuid,timestamptz,timestamptz,text) to authenticated;
grant execute on function public.create_measurement_snapshot(uuid,timestamptz,timestamptz,uuid,timestamptz) to authenticated;
grant execute on function public.create_measurement_identity_link(uuid,integer,text,text,text,text,text,numeric,text,text,text,timestamptz,timestamptz,uuid,uuid) to authenticated;
grant execute on function public.create_measurement_attribution_claim(uuid,uuid,text,text,text,text,integer,jsonb,numeric,numeric,text,text,uuid,text,text) to authenticated;
grant execute on function public.create_measurement_source_watermark(uuid,text,text,timestamptz,timestamptz,timestamptz,timestamptz,integer,jsonb,text,text,integer,text) to authenticated;
grant execute on function public.create_measurement_financial_coverage(uuid,uuid,integer,text,text,jsonb,jsonb,timestamptz,text,jsonb) to authenticated;

comment on table public.measurement_events is 'Append-only canonical behavioral observations. Provider labels become canonical only through an approved business event definition.';
comment on table public.measurement_financial_entries is 'Append-only financial observations kept separate from behavioral events; missing costs are never represented as zero.';
comment on table public.measurement_staging_records is 'Untrusted, row-isolated manual import staging. Rows cannot be reopened after their import commits.';
comment on table public.measurement_attribution_claims is 'Derived, non-causal attribution claims. A claim must reference an independently observed outcome.';
comment on table public.measurement_snapshots is 'Immutable SHA-256-pinned measurement envelope. Late or corrected data creates a new revision.';
