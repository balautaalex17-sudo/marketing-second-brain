-- Paid Ads Canary v0: fail-closed persistence for one bounded Meta experiment.
--
-- This schema does not grant autonomous marketing authority. The existing
-- Experiment Ledger remains an immutable evidence source with spend disabled.
-- A separate exact-package approval, atomic reservation, durable operation
-- intent, and verified provider pause are required for this canary lifecycle.

-- Candidate.6 replaced this tokenless worker RPC with the lease-bound v2
-- operation. Its stale ON CONFLICT target no longer matches the current page
-- plan uniqueness constraint, so remove the already-unprivileged dead surface.
drop function if exists public.checkpoint_product_brain_website_page(
  uuid, text, text, text, timestamptz, jsonb, jsonb
);

create type public.paid_ads_canary_state as enum (
  'DRAFT',
  'APPROVAL_PENDING',
  'APPROVED',
  'PREFLIGHTED',
  'PROVISIONING_PAUSED',
  'READY_TO_ACTIVATE',
  'ACTIVATING',
  'RUNNING',
  'STOP_REQUESTED',
  'STOP_UNVERIFIED',
  'STOPPED_VERIFIED',
  'RECONCILIATION_REQUIRED',
  'BLOCKED',
  'EXPIRED',
  'CANCELLED'
);

create type public.paid_ads_canary_approval_state as enum ('APPROVED', 'REVOKED');

create type public.paid_ads_canary_operation_state as enum (
  'CLAIMED', 'SUCCEEDED', 'FAILED_SAFE', 'RECONCILIATION_REQUIRED'
);

create type public.paid_ads_canary_operation_kind as enum (
  'PREFLIGHT_EXACT_SCOPE',
  'VALIDATE_AD_SET',
  'CREATE_PAUSED_CAMPAIGN',
  'CREATE_PAUSED_AD_SET',
  'CREATE_PAUSED_AD',
  'VERIFY_PAUSED_TREE',
  'READ_EXACT_TREE',
  'ACTIVATE_AD',
  'ACTIVATE_AD_SET',
  'ACTIVATE_CAMPAIGN',
  'READ_STATUS_AND_SPEND',
  'PAUSE_CAMPAIGN',
  'VERIFY_CAMPAIGN_PAUSED'
);

create type public.paid_ads_canary_operation_authority as enum (
  'READ_ONLY', 'GOVERNED_MUTATION', 'EMERGENCY_STOP'
);

create type public.paid_ads_canary_reservation_state as enum (
  'RESERVED', 'RELEASED'
);

create schema paid_ads_canary_private;
revoke all on schema paid_ads_canary_private from public, anon, authenticated, service_role;

create function paid_ads_canary_private.sha256(p_value text)
returns text
language sql
immutable
strict
set search_path = ''
as $$
  select pg_catalog.encode(
    extensions.digest(pg_catalog.convert_to(p_value, 'UTF8'), 'sha256'),
    'hex'
  );
$$;

create function paid_ads_canary_private.creative_review_hash(
  p_tenant_id uuid,
  p_business_id uuid,
  p_creative_review_id uuid,
  p_rights_review_id uuid,
  p_policy_review_id uuid,
  p_variant_id text,
  p_provider_creative_id text,
  p_provider_creative_hash text,
  p_ad_name text,
  p_destination_url text,
  p_reviewed_at timestamptz,
  p_review_expires_at timestamptz
)
returns text
language sql
immutable
strict
set search_path = ''
as $$
  select paid_ads_canary_private.sha256(pg_catalog.jsonb_build_object(
    'schema_version', 'paid-ads-canary-creative-review.v0.1',
    'tenant_id', p_tenant_id,
    'business_id', p_business_id,
    'creative_review_id', p_creative_review_id,
    'rights_review_id', p_rights_review_id,
    'policy_review_id', p_policy_review_id,
    'variant_id', p_variant_id,
    'provider_creative_id', p_provider_creative_id,
    'provider_creative_hash', p_provider_creative_hash,
    'ad_name', p_ad_name,
    'destination_url', p_destination_url,
    'reviewed_at', pg_catalog.to_char(
      p_reviewed_at at time zone 'UTC',
      'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
    ),
    'review_expires_at', pg_catalog.to_char(
      p_review_expires_at at time zone 'UTC',
      'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
    )
  )::text);
$$;

create function paid_ads_canary_private.account_binding_hash(
  p_tenant_id uuid,
  p_business_id uuid,
  p_connection_id uuid,
  p_meta_business_id text,
  p_ad_account_id text,
  p_account_currency text,
  p_currency_minor_unit smallint,
  p_account_timezone text,
  p_api_version text,
  p_credential_revision integer,
  p_capability_evidence_hash text
)
returns text
language sql
immutable
strict
set search_path = ''
as $$
  select paid_ads_canary_private.sha256(pg_catalog.jsonb_build_object(
    'schema_version', 'paid-ads-canary-account-binding.v0.1',
    'tenant_id', p_tenant_id,
    'business_id', p_business_id,
    'connection_id', p_connection_id,
    'meta_business_id', p_meta_business_id,
    'ad_account_id', p_ad_account_id,
    'account_currency', p_account_currency,
    'currency_minor_unit', p_currency_minor_unit,
    'account_timezone', p_account_timezone,
    'api_version', p_api_version,
    'credential_revision', p_credential_revision,
    'capability_evidence_hash', p_capability_evidence_hash
  )::text);
$$;

create function paid_ads_canary_private.package_is_safe(p_package jsonb)
returns boolean
language plpgsql
stable
strict
set search_path = ''
as $$
declare
  v_provider jsonb;
  v_evidence jsonb;
  v_campaign jsonb;
  v_ad_set jsonb;
  v_targeting jsonb;
  v_budget jsonb;
  v_schedule jsonb;
  v_monitoring jsonb;
  v_stop jsonb;
  v_authority jsonb;
  v_creative jsonb;
  v_destination text;
  v_variant text;
  v_tracking_code text;
  v_token text;
  v_total bigint;
  v_daily bigint;
  v_hard_stop bigint;
  v_proposed_at timestamptz;
  v_starts_at timestamptz;
  v_ends_at timestamptz;
  v_capability_checked_at timestamptz;
  v_parameter_count integer;
  v_quality_id jsonb;
begin
  if pg_catalog.jsonb_typeof(p_package) is distinct from 'object'
     or pg_catalog.pg_column_size(p_package) > 262144
     or not (p_package ?& array[
       'schema_version', 'policy_version', 'canary_id', 'canary_token',
       'tenant_id', 'business_id', 'ledger_experiment_id', 'proposed_by',
       'proposed_at', 'evidence_pins', 'provider_scope', 'campaign', 'ad_set',
       'creatives', 'budget', 'schedule', 'monitoring', 'stop_policy',
       'authority', 'package_hash'
     ])
     or p_package - array[
       'schema_version', 'policy_version', 'canary_id', 'canary_token',
       'tenant_id', 'business_id', 'ledger_experiment_id', 'proposed_by',
       'proposed_at', 'evidence_pins', 'provider_scope', 'campaign', 'ad_set',
       'creatives', 'budget', 'schedule', 'monitoring', 'stop_policy',
       'authority', 'package_hash'
     ] <> '{}'::jsonb
     or p_package ->> 'schema_version' is distinct from 'paid-ads-canary.v0.1'
     or p_package ->> 'policy_version' is distinct from 'paid-ads-canary-policy.v0.1'
     or coalesce(p_package ->> 'package_hash', '') !~ '^[a-f0-9]{64}$' then
    return false;
  end if;

  perform (p_package ->> 'canary_id')::uuid;
  perform (p_package ->> 'tenant_id')::uuid;
  perform (p_package ->> 'business_id')::uuid;
  perform (p_package ->> 'ledger_experiment_id')::uuid;
  perform (p_package ->> 'proposed_by')::uuid;
  v_proposed_at := (p_package ->> 'proposed_at')::timestamptz;
  v_token := 'canary_' || left(replace((p_package ->> 'canary_id'), '-', ''), 12);
  if p_package ->> 'canary_token' is distinct from v_token then
    return false;
  end if;

  v_provider := p_package -> 'provider_scope';
  if pg_catalog.jsonb_typeof(v_provider) is distinct from 'object'
     or not (v_provider ?& array[
       'platform', 'connection_id', 'meta_business_id', 'ad_account_id',
       'account_currency', 'currency_minor_unit', 'account_timezone', 'api_version',
       'credential_revision', 'capability_evidence_hash', 'capability_checked_at',
       'account_binding_hash'
     ])
     or v_provider - array[
       'platform', 'connection_id', 'meta_business_id', 'ad_account_id',
       'account_currency', 'currency_minor_unit', 'account_timezone', 'api_version',
       'credential_revision', 'capability_evidence_hash', 'capability_checked_at',
       'account_binding_hash'
     ] <> '{}'::jsonb
     or v_provider ->> 'platform' is distinct from 'META'
     or v_provider ->> 'api_version' is distinct from 'v26.0'
     or coalesce(v_provider ->> 'meta_business_id', '') !~ '^\d{1,32}$'
     or coalesce(v_provider ->> 'ad_account_id', '') !~ '^\d{1,32}$'
     or coalesce(v_provider ->> 'account_currency', '') !~ '^[A-Z]{3}$'
     or (v_provider ->> 'currency_minor_unit')::smallint not between 0 and 3
     or char_length(btrim(coalesce(v_provider ->> 'account_timezone', ''))) not between 1 and 100
     or (v_provider ->> 'credential_revision')::integer not between 1 and 1000000
     or coalesce(v_provider ->> 'capability_evidence_hash', '') !~ '^[a-f0-9]{64}$'
     or coalesce(v_provider ->> 'account_binding_hash', '') !~ '^[a-f0-9]{64}$' then
    return false;
  end if;
  perform (v_provider ->> 'connection_id')::uuid;
  v_capability_checked_at := (v_provider ->> 'capability_checked_at')::timestamptz;
  if v_capability_checked_at is null
     or v_capability_checked_at > v_proposed_at
     or v_capability_checked_at < v_proposed_at - interval '1 hour'
     or v_provider ->> 'account_binding_hash' is distinct from
       paid_ads_canary_private.account_binding_hash(
         (p_package ->> 'tenant_id')::uuid,
         (p_package ->> 'business_id')::uuid,
         (v_provider ->> 'connection_id')::uuid,
         v_provider ->> 'meta_business_id',
         v_provider ->> 'ad_account_id',
         v_provider ->> 'account_currency',
         (v_provider ->> 'currency_minor_unit')::smallint,
         v_provider ->> 'account_timezone',
         v_provider ->> 'api_version',
         (v_provider ->> 'credential_revision')::integer,
         v_provider ->> 'capability_evidence_hash'
       ) then
    return false;
  end if;

  v_evidence := p_package -> 'evidence_pins';
  if pg_catalog.jsonb_typeof(v_evidence) is distinct from 'object'
     or not (v_evidence ?& array[
       'ledger_definition_hash', 'decision_evidence_bundle_hash',
       'product_context_hash', 'product_memory_snapshot_hash',
       'professional_release_hash', 'route_plan_hash', 'measurement_snapshot_id',
       'measurement_snapshot_hash', 'diagnosis_hash', 'planner_proposal_hash',
       'quality_assessment_ids',
       'measurement_fresh_until', 'experiment_analysis_eligible',
       'growth_diagnosis_eligible', 'attribution_is_incrementality'
     ])
     or v_evidence - array[
       'ledger_definition_hash', 'decision_evidence_bundle_hash',
       'product_context_hash', 'product_memory_snapshot_hash',
       'professional_release_hash', 'route_plan_hash', 'measurement_snapshot_id',
       'measurement_snapshot_hash', 'diagnosis_hash', 'planner_proposal_hash',
       'quality_assessment_ids',
       'measurement_fresh_until', 'experiment_analysis_eligible',
       'growth_diagnosis_eligible', 'attribution_is_incrementality'
     ] <> '{}'::jsonb
     or coalesce(v_evidence ->> 'ledger_definition_hash', '') !~ '^[a-f0-9]{64}$'
     or coalesce(v_evidence ->> 'decision_evidence_bundle_hash', '') !~ '^[a-f0-9]{64}$'
     or coalesce(v_evidence ->> 'product_context_hash', '') !~ '^[a-f0-9]{64}$'
     or coalesce(v_evidence ->> 'product_memory_snapshot_hash', '') !~ '^[a-f0-9]{64}$'
     or coalesce(v_evidence ->> 'professional_release_hash', '') !~ '^[a-f0-9]{64}$'
     or coalesce(v_evidence ->> 'route_plan_hash', '') !~ '^[a-f0-9]{64}$'
     or coalesce(v_evidence ->> 'measurement_snapshot_hash', '') !~ '^[a-f0-9]{64}$'
     or coalesce(v_evidence ->> 'diagnosis_hash', '') !~ '^[a-f0-9]{64}$'
     or coalesce(v_evidence ->> 'planner_proposal_hash', '') !~ '^[a-f0-9]{64}$'
     or v_evidence -> 'experiment_analysis_eligible' is distinct from 'true'::jsonb
     or v_evidence -> 'growth_diagnosis_eligible' is distinct from 'true'::jsonb
     or v_evidence -> 'attribution_is_incrementality' is distinct from 'false'::jsonb
     or pg_catalog.jsonb_typeof(v_evidence -> 'quality_assessment_ids') is distinct from 'array'
     or pg_catalog.jsonb_array_length(v_evidence -> 'quality_assessment_ids') not between 1 and 20
     or (select count(*) from pg_catalog.jsonb_array_elements_text(v_evidence -> 'quality_assessment_ids'))
        <> (select count(distinct value) from pg_catalog.jsonb_array_elements_text(v_evidence -> 'quality_assessment_ids')) then
    return false;
  end if;
  perform (v_evidence ->> 'measurement_snapshot_id')::uuid;
  perform (v_evidence ->> 'measurement_fresh_until')::timestamptz;
  for v_quality_id in select value from pg_catalog.jsonb_array_elements(v_evidence -> 'quality_assessment_ids')
  loop
    if pg_catalog.jsonb_typeof(v_quality_id) is distinct from 'string' then
      return false;
    end if;
    perform (v_quality_id #>> '{}')::uuid;
  end loop;

  v_campaign := p_package -> 'campaign';
  v_tracking_code := v_campaign ->> 'tracking_code';
  if pg_catalog.jsonb_typeof(v_campaign) is distinct from 'object'
     or v_campaign ->> 'objective' is distinct from 'OUTCOME_TRAFFIC'
     or v_campaign ->> 'buying_type' is distinct from 'AUCTION'
     or v_campaign ->> 'initial_status' is distinct from 'PAUSED'
     or pg_catalog.jsonb_typeof(v_campaign -> 'special_ad_categories') is distinct from 'array'
     or pg_catalog.jsonb_array_length(v_campaign -> 'special_ad_categories') <> 0
     or char_length(btrim(coalesce(v_campaign ->> 'name', ''))) not between 1 and 200
     or position(v_token in (v_campaign ->> 'name')) = 0
     or coalesce(v_tracking_code, '') !~ '^[a-z0-9][a-z0-9_-]{0,79}$' then
    return false;
  end if;

  v_ad_set := p_package -> 'ad_set';
  v_targeting := v_ad_set -> 'targeting';
  if pg_catalog.jsonb_typeof(v_ad_set) is distinct from 'object'
     or v_ad_set ->> 'billing_event' is distinct from 'IMPRESSIONS'
     or v_ad_set ->> 'optimization_goal' is distinct from 'LANDING_PAGE_VIEWS'
     or v_ad_set ->> 'destination_type' is distinct from 'WEBSITE'
     or v_ad_set ->> 'initial_status' is distinct from 'PAUSED'
     or char_length(btrim(coalesce(v_ad_set ->> 'name', ''))) not between 1 and 200
     or position(v_token in (v_ad_set ->> 'name')) = 0
     or pg_catalog.jsonb_typeof(v_targeting) is distinct from 'object'
     or v_targeting -> 'advantage_audience' is distinct from 'false'::jsonb
     or v_targeting -> 'automatic_placements' is distinct from 'false'::jsonb
     or v_targeting -> 'custom_audiences' is distinct from 'false'::jsonb
     or v_targeting -> 'detailed_targeting' is distinct from 'false'::jsonb
     or (v_targeting ->> 'age_min')::integer not between 18 and 65
     or (v_targeting ->> 'age_max')::integer not between 18 and 65
     or (v_targeting ->> 'age_min')::integer > (v_targeting ->> 'age_max')::integer
     or v_targeting ->> 'gender' not in ('ALL', 'MEN', 'WOMEN')
     or pg_catalog.jsonb_array_length(v_targeting -> 'countries') not between 1 and 5
     or pg_catalog.jsonb_array_length(v_targeting -> 'publisher_platforms') not between 1 and 2
     or pg_catalog.jsonb_array_length(v_targeting -> 'placements') not between 1 and 3
     or exists (
       select 1 from pg_catalog.jsonb_array_elements_text(v_targeting -> 'publisher_platforms') item
       where item not in ('FACEBOOK', 'INSTAGRAM')
     )
     or exists (
       select 1 from pg_catalog.jsonb_array_elements_text(v_targeting -> 'placements') item
       where item not in ('FEED', 'STORIES', 'REELS')
     ) then
    return false;
  end if;

  if pg_catalog.jsonb_typeof(p_package -> 'creatives') is distinct from 'array'
     or pg_catalog.jsonb_array_length(p_package -> 'creatives') not between 2 and 3
     or (select count(distinct value ->> 'variant_id') from pg_catalog.jsonb_array_elements(p_package -> 'creatives'))
        <> pg_catalog.jsonb_array_length(p_package -> 'creatives')
     or (select count(distinct value ->> 'provider_creative_id') from pg_catalog.jsonb_array_elements(p_package -> 'creatives'))
        <> pg_catalog.jsonb_array_length(p_package -> 'creatives') then
    return false;
  end if;

  v_schedule := p_package -> 'schedule';
  v_starts_at := (v_schedule ->> 'starts_at')::timestamptz;
  v_ends_at := (v_schedule ->> 'ends_at')::timestamptz;
  if v_starts_at < v_proposed_at
     or v_ends_at <= v_starts_at
     or v_ends_at > v_starts_at + interval '72 hours'
     or (v_evidence ->> 'measurement_fresh_until')::timestamptz < v_starts_at then
    return false;
  end if;

  for v_creative in select value from pg_catalog.jsonb_array_elements(p_package -> 'creatives')
  loop
    v_variant := v_creative ->> 'variant_id';
    v_destination := v_creative ->> 'destination_url';
    if pg_catalog.jsonb_typeof(v_creative) is distinct from 'object'
       or coalesce(v_creative ->> 'provider_creative_id', '') !~ '^\d{1,32}$'
       or coalesce(v_creative ->> 'provider_creative_hash', '') !~ '^[a-f0-9]{64}$'
       or coalesce(v_creative ->> 'creative_review_hash', '') !~ '^[a-f0-9]{64}$'
       or char_length(btrim(coalesce(v_variant, ''))) not between 1 and 200
       or char_length(btrim(coalesce(v_creative ->> 'ad_name', ''))) not between 1 and 200
       or position(v_token in (v_creative ->> 'ad_name')) = 0
       or coalesce(v_destination, '') !~ '^https://[^/?#@]+(?:[/?]|$)'
       or position('#' in v_destination) > 0
       or char_length(v_destination) > 2048
       or (v_creative ->> 'reviewed_at')::timestamptz > v_proposed_at
       or (v_creative ->> 'review_expires_at')::timestamptz < v_ends_at then
      return false;
    end if;
    perform (v_creative ->> 'creative_review_id')::uuid;
    perform (v_creative ->> 'rights_review_id')::uuid;
    perform (v_creative ->> 'policy_review_id')::uuid;
    if v_creative ->> 'creative_review_hash' is distinct from
      paid_ads_canary_private.creative_review_hash(
        (p_package ->> 'tenant_id')::uuid,
        (p_package ->> 'business_id')::uuid,
        (v_creative ->> 'creative_review_id')::uuid,
        (v_creative ->> 'rights_review_id')::uuid,
        (v_creative ->> 'policy_review_id')::uuid,
        v_variant,
        v_creative ->> 'provider_creative_id',
        v_creative ->> 'provider_creative_hash',
        v_creative ->> 'ad_name',
        v_destination,
        (v_creative ->> 'reviewed_at')::timestamptz,
        (v_creative ->> 'review_expires_at')::timestamptz
      ) then
      return false;
    end if;

    select count(*) into v_parameter_count
    from pg_catalog.unnest(pg_catalog.string_to_array(pg_catalog.split_part(v_destination, '?', 2), '&')) parameter
    where parameter = 'utm_source=meta';
    if v_parameter_count <> 1 then return false; end if;
    select count(*) into v_parameter_count
    from pg_catalog.unnest(pg_catalog.string_to_array(pg_catalog.split_part(v_destination, '?', 2), '&')) parameter
    where parameter = 'utm_medium=paid_social';
    if v_parameter_count <> 1 then return false; end if;
    select count(*) into v_parameter_count
    from pg_catalog.unnest(pg_catalog.string_to_array(pg_catalog.split_part(v_destination, '?', 2), '&')) parameter
    where parameter = 'utm_campaign=' || v_tracking_code;
    if v_parameter_count <> 1 then return false; end if;
    select count(*) into v_parameter_count
    from pg_catalog.unnest(pg_catalog.string_to_array(pg_catalog.split_part(v_destination, '?', 2), '&')) parameter
    where parameter = 'utm_content=' || v_variant;
    if v_parameter_count <> 1 then return false; end if;
  end loop;

  v_budget := p_package -> 'budget';
  if v_budget ->> 'mode' is distinct from 'LIFETIME_FIXED'
     or v_budget -> 'automatic_scaling' is distinct from 'false'::jsonb
     or v_budget -> 'campaign_budget_optimization' is distinct from 'false'::jsonb
     or v_budget ->> 'bid_strategy' is distinct from 'LOWEST_COST_WITHOUT_CAP'
     or coalesce(v_budget ->> 'total_cap_minor', '') !~ '^[1-9]\d{0,17}$'
     or coalesce(v_budget ->> 'daily_cap_minor', '') !~ '^[1-9]\d{0,17}$'
     or coalesce(v_budget ->> 'hard_stop_minor', '') !~ '^[1-9]\d{0,17}$' then
    return false;
  end if;
  v_total := (v_budget ->> 'total_cap_minor')::bigint;
  v_daily := (v_budget ->> 'daily_cap_minor')::bigint;
  v_hard_stop := (v_budget ->> 'hard_stop_minor')::bigint;
  if v_daily <> v_total or v_hard_stop > v_daily
     or v_hard_stop::numeric * 100 > v_total::numeric * 95 then
    return false;
  end if;

  v_monitoring := p_package -> 'monitoring';
  if v_monitoring ->> 'poll_interval_minutes' is distinct from '5'
     or v_monitoring ->> 'maximum_heartbeat_age_minutes' is distinct from '10'
     or v_monitoring ->> 'maximum_consecutive_provider_failures' is distinct from '1'
     or v_monitoring -> 'measurement_health_required' is distinct from 'true'::jsonb
     or v_monitoring -> 'durable_alerting_required' is distinct from 'true'::jsonb then
    return false;
  end if;
  perform (v_monitoring ->> 'alert_owner_user_id')::uuid;

  v_stop := p_package -> 'stop_policy';
  if v_stop -> 'budget_cap' is distinct from 'true'::jsonb
     or v_stop -> 'tracking_failure' is distinct from 'true'::jsonb
     or v_stop -> 'approval_revoked_or_expired' is distinct from 'true'::jsonb
     or v_stop -> 'credential_invalid' is distinct from 'true'::jsonb
     or v_stop -> 'provider_identity_drift' is distinct from 'true'::jsonb
     or v_stop -> 'schedule_expired' is distinct from 'true'::jsonb
     or v_stop -> 'manual_kill_switch' is distinct from 'true'::jsonb
     or v_stop -> 'guardrail_harm' is distinct from 'true'::jsonb
     or v_stop ->> 'rollback_mode' is distinct from 'PAUSE_EXACT_CAMPAIGN_ONLY'
     or v_stop -> 'deletion_authorized' is distinct from 'false'::jsonb then
    return false;
  end if;

  v_authority := p_package -> 'authority';
  if v_authority -> 'human_approval_required' is distinct from 'true'::jsonb
     or v_authority -> 'provider_creation_before_approval' is distinct from 'false'::jsonb
     or v_authority -> 'publish_before_approval' is distinct from 'false'::jsonb
     or v_authority -> 'budget_updates_authorized' is distinct from 'false'::jsonb
     or v_authority -> 'automatic_scaling_authorized' is distinct from 'false'::jsonb
     or v_authority -> 'unrelated_campaign_changes_authorized' is distinct from 'false'::jsonb
     or v_authority -> 'global_lesson_promotion_authorized' is distinct from 'false'::jsonb then
    return false;
  end if;
  return true;
exception when others then
  return false;
end;
$$;

create function paid_ads_canary_private.consequential_hash(p_package jsonb)
returns text
language sql
immutable
strict
set search_path = ''
as $$
  select paid_ads_canary_private.sha256(pg_catalog.jsonb_build_object(
    'canary_id', p_package -> 'canary_id',
    'tenant_id', p_package -> 'tenant_id',
    'business_id', p_package -> 'business_id',
    'ledger_experiment_id', p_package -> 'ledger_experiment_id',
    'provider_scope', p_package -> 'provider_scope',
    'campaign', p_package -> 'campaign',
    'ad_set', p_package -> 'ad_set',
    'creatives', p_package -> 'creatives',
    'budget', p_package -> 'budget',
    'schedule', p_package -> 'schedule',
    'stop_policy', p_package -> 'stop_policy'
  )::text);
$$;

create function paid_ads_canary_private.transition_allowed(
  p_from public.paid_ads_canary_state,
  p_to public.paid_ads_canary_state
)
returns boolean
language sql
immutable
strict
set search_path = ''
as $$
  select case p_from
    when 'DRAFT' then p_to in ('APPROVAL_PENDING', 'CANCELLED')
    when 'APPROVAL_PENDING' then p_to in ('APPROVED', 'CANCELLED', 'EXPIRED')
    when 'APPROVED' then p_to in ('PREFLIGHTED', 'CANCELLED', 'EXPIRED', 'BLOCKED')
    when 'PREFLIGHTED' then p_to in (
      'PROVISIONING_PAUSED', 'STOP_REQUESTED', 'RECONCILIATION_REQUIRED', 'BLOCKED', 'EXPIRED'
    )
    when 'PROVISIONING_PAUSED' then p_to in (
      'READY_TO_ACTIVATE', 'STOP_REQUESTED', 'RECONCILIATION_REQUIRED', 'BLOCKED'
    )
    when 'READY_TO_ACTIVATE' then p_to in (
      'ACTIVATING', 'STOP_REQUESTED', 'RECONCILIATION_REQUIRED', 'EXPIRED'
    )
    when 'ACTIVATING' then p_to in ('RUNNING', 'STOP_REQUESTED', 'RECONCILIATION_REQUIRED')
    when 'RUNNING' then p_to in ('STOP_REQUESTED', 'RECONCILIATION_REQUIRED')
    when 'STOP_REQUESTED' then p_to in ('STOPPED_VERIFIED', 'STOP_UNVERIFIED')
    when 'STOP_UNVERIFIED' then p_to in ('STOPPED_VERIFIED', 'RECONCILIATION_REQUIRED')
    -- An uncertain provider result may leave containment only through the
    -- exact-campaign pause and read-after-write stop-verification path.
    when 'RECONCILIATION_REQUIRED' then p_to = 'STOP_REQUESTED'
    else false
  end;
$$;

create table public.paid_ads_canary_governors (
  tenant_id uuid not null,
  business_id uuid not null,
  policy_version text not null,
  execution_enabled boolean not null default false,
  kill_switch_enabled boolean not null default true,
  account_binding_hash text not null,
  meta_ad_account_id text not null,
  account_currency text not null,
  experiment_total_ceiling_minor bigint not null,
  daily_ceiling_minor bigint not null,
  campaign_ceiling_minor bigint not null,
  business_daily_ceiling_minor bigint not null,
  max_active_canary_campaigns integer not null default 1,
  max_campaign_duration_hours integer not null default 72,
  configured_by uuid not null references auth.users (id) on delete restrict,
  updated_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (tenant_id, business_id),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete cascade,
  constraint paid_ads_canary_governor_policy check (
    char_length(btrim(policy_version)) between 1 and 120
  ),
  constraint paid_ads_canary_governor_binding check (
    account_binding_hash ~ '^[a-f0-9]{64}$'
    and meta_ad_account_id ~ '^\d{1,32}$'
    and account_currency ~ '^[A-Z]{3}$'
  ),
  constraint paid_ads_canary_governor_limits check (
    experiment_total_ceiling_minor > 0
    and daily_ceiling_minor > 0
    and campaign_ceiling_minor > 0
    and business_daily_ceiling_minor > 0
    and max_active_canary_campaigns = 1
    and max_campaign_duration_hours between 1 and 72
  )
);

create unique index paid_ads_canary_governors_one_business_per_meta_account_idx
  on public.paid_ads_canary_governors (meta_ad_account_id);

create table public.paid_ads_canary_creative_reviews (
  creative_review_id uuid primary key,
  tenant_id uuid not null,
  business_id uuid not null,
  rights_review_id uuid not null unique,
  policy_review_id uuid not null unique,
  variant_id text not null,
  provider_creative_id text not null,
  provider_creative_hash text not null,
  ad_name text not null,
  destination_url text not null,
  creative_review_hash text not null unique,
  reviewed_by uuid not null references auth.users (id) on delete restrict,
  reviewed_role public.tenant_role not null,
  reviewed_at timestamptz not null,
  review_expires_at timestamptz not null,
  reason text not null,
  idempotency_key uuid not null unique,
  state public.paid_ads_canary_approval_state not null default 'APPROVED',
  revoked_by uuid references auth.users (id) on delete restrict,
  revoked_at timestamptz,
  revocation_reason text,
  created_at timestamptz not null default now(),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete cascade,
  constraint paid_ads_canary_creative_review_ids check (
    creative_review_id <> rights_review_id
    and creative_review_id <> policy_review_id
    and rights_review_id <> policy_review_id
  ),
  constraint paid_ads_canary_creative_review_material check (
    char_length(btrim(variant_id)) between 1 and 200
    and provider_creative_id ~ '^\d{1,32}$'
    and provider_creative_hash ~ '^[a-f0-9]{64}$'
    and char_length(btrim(ad_name)) between 1 and 200
    and ad_name !~ '[[:cntrl:]]'
    and destination_url ~ '^https://[^/?#@]+(?:[/?]|$)'
    and position('#' in destination_url) = 0
    and char_length(destination_url) <= 2048
    and creative_review_hash ~ '^[a-f0-9]{64}$'
    and reviewed_role in ('owner', 'admin')
    and reviewed_at <= created_at
    and review_expires_at > reviewed_at
    and review_expires_at <= reviewed_at + interval '30 days'
    and char_length(btrim(reason)) between 1 and 2000
  ),
  constraint paid_ads_canary_creative_review_hash_exact check (
    creative_review_hash = paid_ads_canary_private.creative_review_hash(
      tenant_id,
      business_id,
      creative_review_id,
      rights_review_id,
      policy_review_id,
      variant_id,
      provider_creative_id,
      provider_creative_hash,
      ad_name,
      destination_url,
      reviewed_at,
      review_expires_at
    )
  ),
  constraint paid_ads_canary_creative_review_revocation check (
    (state = 'APPROVED' and revoked_by is null and revoked_at is null and revocation_reason is null)
    or (state = 'REVOKED' and revoked_by is not null and revoked_at is not null
        and char_length(btrim(revocation_reason)) between 1 and 2000)
  )
);

create table public.paid_ads_canaries (
  id uuid primary key,
  tenant_id uuid not null,
  business_id uuid not null,
  ledger_experiment_id uuid not null,
  package jsonb not null,
  package_hash text not null,
  canary_token text not null,
  state public.paid_ads_canary_state not null default 'DRAFT',
  provider_connection_id uuid not null,
  meta_business_id text not null,
  meta_ad_account_id text not null,
  account_binding_hash text not null,
  account_currency text not null,
  currency_minor_unit smallint not null,
  account_timezone text not null,
  credential_revision integer not null,
  capability_evidence_hash text not null,
  total_cap_minor bigint not null,
  daily_cap_minor bigint not null,
  hard_stop_minor bigint not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  measurement_snapshot_id uuid not null,
  measurement_snapshot_hash text not null,
  diagnosis_hash text not null,
  planner_proposal_hash text not null,
  measurement_fresh_until timestamptz not null,
  quality_assessment_ids uuid[] not null,
  proposed_by uuid not null references auth.users (id) on delete restrict,
  proposed_at timestamptz not null,
  last_state_evidence_hash text,
  stop_reason_codes text[] not null default array[]::text[],
  stopped_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, tenant_id, business_id),
  unique (business_id, package_hash),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete cascade,
  foreign key (ledger_experiment_id, tenant_id, business_id)
    references public.experiment_ledger_experiments (id, tenant_id, business_id) on delete restrict,
  foreign key (measurement_snapshot_id, tenant_id, business_id)
    references public.measurement_snapshots (id, tenant_id, business_id) on delete restrict,
  constraint paid_ads_canary_package_safety check (
    paid_ads_canary_private.package_is_safe(package)
  ),
  constraint paid_ads_canary_package_hash check (
    package_hash ~ '^[a-f0-9]{64}$'
    and package ->> 'package_hash' = package_hash
    and paid_ads_canary_private.sha256((package - 'package_hash')::text) = package_hash
  ),
  constraint paid_ads_canary_scope_matches check (
    package ->> 'canary_id' = id::text
    and package ->> 'tenant_id' = tenant_id::text
    and package ->> 'business_id' = business_id::text
    and package ->> 'ledger_experiment_id' = ledger_experiment_id::text
    and package ->> 'canary_token' = canary_token
    and package #>> '{provider_scope,connection_id}' = provider_connection_id::text
    and package #>> '{provider_scope,meta_business_id}' = meta_business_id
    and package #>> '{provider_scope,ad_account_id}' = meta_ad_account_id
    and package #>> '{provider_scope,account_binding_hash}' = account_binding_hash
    and package #>> '{provider_scope,account_currency}' = account_currency
    and (package #>> '{provider_scope,currency_minor_unit}')::smallint = currency_minor_unit
    and package #>> '{provider_scope,account_timezone}' = account_timezone
    and (package #>> '{provider_scope,credential_revision}')::integer = credential_revision
    and package #>> '{provider_scope,capability_evidence_hash}' = capability_evidence_hash
    and (package #>> '{budget,total_cap_minor}')::bigint = total_cap_minor
    and (package #>> '{budget,daily_cap_minor}')::bigint = daily_cap_minor
    and (package #>> '{budget,hard_stop_minor}')::bigint = hard_stop_minor
    and (package #>> '{schedule,starts_at}')::timestamptz = starts_at
    and (package #>> '{schedule,ends_at}')::timestamptz = ends_at
    and package #>> '{evidence_pins,measurement_snapshot_id}' = measurement_snapshot_id::text
    and package #>> '{evidence_pins,measurement_snapshot_hash}' = measurement_snapshot_hash
    and package #>> '{evidence_pins,diagnosis_hash}' = diagnosis_hash
    and package #>> '{evidence_pins,planner_proposal_hash}' = planner_proposal_hash
    and (package #>> '{evidence_pins,measurement_fresh_until}')::timestamptz = measurement_fresh_until
    and package ->> 'proposed_by' = proposed_by::text
    and (package ->> 'proposed_at')::timestamptz = proposed_at
  ),
  constraint paid_ads_canary_flattened_values check (
    canary_token ~ '^canary_[a-f0-9]{12}$'
    and meta_business_id ~ '^\d{1,32}$'
    and meta_ad_account_id ~ '^\d{1,32}$'
    and account_binding_hash ~ '^[a-f0-9]{64}$'
    and account_currency ~ '^[A-Z]{3}$'
    and currency_minor_unit between 0 and 3
    and credential_revision between 1 and 1000000
    and capability_evidence_hash ~ '^[a-f0-9]{64}$'
    and total_cap_minor > 0
    and daily_cap_minor = total_cap_minor
    and hard_stop_minor between 1 and daily_cap_minor
    and hard_stop_minor::numeric * 100 <= total_cap_minor::numeric * 95
    and ends_at > starts_at
    and ends_at <= starts_at + interval '72 hours'
    and cardinality(quality_assessment_ids) between 1 and 20
    and measurement_snapshot_hash ~ '^[a-f0-9]{64}$'
    and diagnosis_hash ~ '^[a-f0-9]{64}$'
    and planner_proposal_hash ~ '^[a-f0-9]{64}$'
    and (last_state_evidence_hash is null or last_state_evidence_hash ~ '^[a-f0-9]{64}$')
  )
);

create unique index paid_ads_canaries_one_active_per_business_idx
  on public.paid_ads_canaries (business_id)
  where state in (
    'APPROVED', 'PREFLIGHTED', 'PROVISIONING_PAUSED', 'READY_TO_ACTIVATE',
    'ACTIVATING', 'RUNNING', 'STOP_REQUESTED', 'STOP_UNVERIFIED',
    'RECONCILIATION_REQUIRED'
  );

create unique index paid_ads_canaries_one_active_per_meta_account_idx
  on public.paid_ads_canaries (meta_ad_account_id)
  where state in (
    'APPROVED', 'PREFLIGHTED', 'PROVISIONING_PAUSED', 'READY_TO_ACTIVATE',
    'ACTIVATING', 'RUNNING', 'STOP_REQUESTED', 'STOP_UNVERIFIED',
    'RECONCILIATION_REQUIRED'
  );

create table public.paid_ads_canary_approvals (
  id uuid primary key,
  tenant_id uuid not null,
  business_id uuid not null,
  canary_id uuid not null,
  ledger_experiment_id uuid not null,
  expected_package_hash text not null,
  consequential_hash text not null,
  account_binding_hash text not null,
  provider_account_id text not null,
  provider_business_id text not null,
  provider_connection_id uuid not null,
  total_budget_minor bigint not null,
  daily_budget_minor bigint not null,
  creative_ids jsonb not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  stop_policy_hash text not null,
  approved_by uuid not null references auth.users (id) on delete restrict,
  approved_role public.tenant_role not null,
  approved_at timestamptz not null,
  expires_at timestamptz not null,
  reason text not null,
  typed_confirmation text not null,
  idempotency_key uuid not null,
  state public.paid_ads_canary_approval_state not null default 'APPROVED',
  approval_hash text not null,
  revoked_by uuid references auth.users (id) on delete restrict,
  revoked_at timestamptz,
  revocation_reason text,
  created_at timestamptz not null default now(),
  unique (id, canary_id, tenant_id, business_id),
  unique (canary_id, idempotency_key),
  foreign key (canary_id, tenant_id, business_id)
    references public.paid_ads_canaries (id, tenant_id, business_id) on delete cascade,
  constraint paid_ads_canary_approval_hashes check (
    expected_package_hash ~ '^[a-f0-9]{64}$'
    and consequential_hash ~ '^[a-f0-9]{64}$'
    and account_binding_hash ~ '^[a-f0-9]{64}$'
    and stop_policy_hash ~ '^[a-f0-9]{64}$'
    and approval_hash ~ '^[a-f0-9]{64}$'
  ),
  constraint paid_ads_canary_approval_bounds check (
    approved_role in ('owner', 'admin')
    and expires_at > approved_at
    and expires_at >= ends_at
    and total_budget_minor > 0
    and daily_budget_minor between 1 and total_budget_minor
    and provider_account_id ~ '^\d{1,32}$'
    and provider_business_id ~ '^\d{1,32}$'
    and pg_catalog.jsonb_typeof(creative_ids) = 'array'
    and pg_catalog.jsonb_array_length(creative_ids) between 2 and 3
    and char_length(btrim(reason)) between 1 and 2000
  ),
  constraint paid_ads_canary_approval_revocation check (
    (state = 'APPROVED' and revoked_by is null and revoked_at is null and revocation_reason is null)
    or (state = 'REVOKED' and revoked_by is not null and revoked_at is not null
        and char_length(btrim(revocation_reason)) between 1 and 2000)
  )
);

create unique index paid_ads_canary_one_current_approval_idx
  on public.paid_ads_canary_approvals (canary_id)
  where state = 'APPROVED';

create table public.paid_ads_canary_runs (
  id uuid primary key,
  tenant_id uuid not null,
  business_id uuid not null,
  canary_id uuid not null,
  approval_id uuid not null,
  package_hash text not null,
  approval_hash text not null,
  spend_authority_id uuid not null default gen_random_uuid(),
  spend_policy_version text not null,
  provider_campaign_id text,
  provider_ad_set_id text,
  provider_ad_ids jsonb not null default '{}'::jsonb,
  last_spend_minor bigint not null default 0,
  monitoring_started_at timestamptz,
  last_monitor_observed_at timestamptz,
  prepared_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (canary_id),
  unique (id, tenant_id, business_id),
  foreign key (canary_id, tenant_id, business_id)
    references public.paid_ads_canaries (id, tenant_id, business_id) on delete cascade,
  foreign key (approval_id, canary_id, tenant_id, business_id)
    references public.paid_ads_canary_approvals (id, canary_id, tenant_id, business_id) on delete restrict,
  constraint paid_ads_canary_run_hashes check (
    package_hash ~ '^[a-f0-9]{64}$' and approval_hash ~ '^[a-f0-9]{64}$'
    and char_length(btrim(spend_policy_version)) between 1 and 120
  ),
  constraint paid_ads_canary_run_provider_ids check (
    (provider_campaign_id is null or provider_campaign_id ~ '^\d{1,32}$')
    and (provider_ad_set_id is null or provider_ad_set_id ~ '^\d{1,32}$')
    and pg_catalog.jsonb_typeof(provider_ad_ids) = 'object'
    and last_spend_minor >= 0
  ),
  constraint paid_ads_canary_run_heartbeat check (
    (monitoring_started_at is null and last_monitor_observed_at is null)
    or (
      monitoring_started_at is not null
      and last_monitor_observed_at is not null
      and last_monitor_observed_at >= monitoring_started_at
    )
  )
);

create table public.paid_ads_canary_spend_reservations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  business_id uuid not null,
  canary_id uuid not null,
  run_id uuid not null,
  ledger_experiment_id uuid not null,
  meta_ad_account_id text not null,
  local_day date not null,
  reserved_minor bigint not null,
  state public.paid_ads_canary_reservation_state not null default 'RESERVED',
  released_at timestamptz,
  created_at timestamptz not null default now(),
  unique (business_id, canary_id, local_day),
  foreign key (run_id, tenant_id, business_id)
    references public.paid_ads_canary_runs (id, tenant_id, business_id) on delete cascade,
  foreign key (canary_id, tenant_id, business_id)
    references public.paid_ads_canaries (id, tenant_id, business_id) on delete cascade,
  constraint paid_ads_canary_reservation_amount check (reserved_minor > 0),
  constraint paid_ads_canary_reservation_account check (meta_ad_account_id ~ '^\d{1,32}$'),
  constraint paid_ads_canary_reservation_release check (
    (state = 'RESERVED' and released_at is null)
    or (state = 'RELEASED' and released_at is not null)
  )
);

create table public.paid_ads_canary_monitoring_snapshots (
  id uuid primary key,
  tenant_id uuid not null,
  business_id uuid not null,
  canary_id uuid not null,
  run_id uuid not null,
  receipt_hash text not null,
  measurement_health_hash text not null,
  measurement_snapshot_id uuid not null,
  measurement_snapshot_hash text not null,
  spend_minor bigint not null,
  measurement_healthy boolean not null,
  provider_data_fresh boolean not null,
  tracking_definition_unchanged boolean not null,
  approval_valid boolean not null,
  provider_identity_matches boolean not null,
  campaign_payload_hash text not null,
  guardrail_healthy boolean not null,
  attribution_is_incrementality boolean not null default false,
  stop_reason_codes text[] not null default array[]::text[],
  observed_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (run_id, receipt_hash),
  foreign key (run_id, tenant_id, business_id)
    references public.paid_ads_canary_runs (id, tenant_id, business_id) on delete cascade,
  foreign key (canary_id, tenant_id, business_id)
    references public.paid_ads_canaries (id, tenant_id, business_id) on delete cascade,
  foreign key (measurement_snapshot_id, tenant_id, business_id)
    references public.measurement_snapshots (id, tenant_id, business_id) on delete restrict,
  constraint paid_ads_canary_monitor_hashes check (
    receipt_hash ~ '^[a-f0-9]{64}$'
    and measurement_health_hash ~ '^[a-f0-9]{64}$'
    and measurement_snapshot_hash ~ '^[a-f0-9]{64}$'
    and campaign_payload_hash ~ '^[a-f0-9]{64}$'
  ),
  constraint paid_ads_canary_monitor_spend check (
    spend_minor >= 0 and attribution_is_incrementality = false
  )
);

create table public.paid_ads_canary_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  business_id uuid not null,
  canary_id uuid,
  run_id uuid,
  event_type text not null,
  payload jsonb not null,
  occurred_at timestamptz not null default now(),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete cascade,
  foreign key (canary_id, tenant_id, business_id)
    references public.paid_ads_canaries (id, tenant_id, business_id) on delete cascade,
  foreign key (run_id, tenant_id, business_id)
    references public.paid_ads_canary_runs (id, tenant_id, business_id) on delete cascade,
  constraint paid_ads_canary_event_type check (
    char_length(btrim(event_type)) between 1 and 120
  ),
  constraint paid_ads_canary_event_payload check (
    pg_catalog.jsonb_typeof(payload) = 'object' and pg_catalog.pg_column_size(payload) <= 65536
  )
);

create table paid_ads_canary_private.provider_operations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  business_id uuid not null,
  canary_id uuid not null,
  run_id uuid not null,
  approval_id uuid not null,
  kind public.paid_ads_canary_operation_kind not null,
  operation_key text not null,
  request_hash text not null,
  request_material jsonb not null,
  authority public.paid_ads_canary_operation_authority not null,
  state public.paid_ads_canary_operation_state not null,
  lease_token uuid,
  lease_expires_at timestamptz,
  attempt_count integer not null default 1,
  receipt jsonb,
  receipt_hash text,
  error_code text,
  claimed_at timestamptz not null default now(),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (run_id, operation_key),
  foreign key (run_id, tenant_id, business_id)
    references public.paid_ads_canary_runs (id, tenant_id, business_id) on delete cascade,
  foreign key (canary_id, tenant_id, business_id)
    references public.paid_ads_canaries (id, tenant_id, business_id) on delete cascade,
  constraint paid_ads_canary_operation_key check (
    char_length(btrim(operation_key)) between 1 and 240
  ),
  constraint paid_ads_canary_operation_hashes check (
    request_hash ~ '^[a-f0-9]{64}$'
    and (receipt_hash is null or receipt_hash ~ '^[a-f0-9]{64}$')
  ),
  constraint paid_ads_canary_operation_request_material check (
    pg_catalog.jsonb_typeof(request_material) = 'object'
    and pg_catalog.pg_column_size(request_material) <= 65536
  ),
  constraint paid_ads_canary_operation_attempt check (attempt_count between 1 and 20)
);

create table paid_ads_canary_private.outbox (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null unique references public.paid_ads_canary_events (id) on delete cascade,
  tenant_id uuid not null,
  business_id uuid not null,
  canary_id uuid,
  topic text not null default 'paid_ads_canary.audit.v0',
  payload jsonb not null,
  delivery_state text not null default 'PENDING',
  attempt_count integer not null default 0,
  locked_until timestamptz,
  delivered_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint paid_ads_canary_outbox_state check (
    delivery_state in ('PENDING', 'CLAIMED', 'DELIVERED')
    and attempt_count between 0 and 100
  ),
  constraint paid_ads_canary_outbox_payload check (
    pg_catalog.jsonb_typeof(payload) = 'object' and pg_catalog.pg_column_size(payload) <= 65536
  )
);

create index paid_ads_canary_governors_business_idx
  on public.paid_ads_canary_governors (business_id);
create index paid_ads_canary_creative_reviews_scope_idx
  on public.paid_ads_canary_creative_reviews (
    tenant_id, business_id, provider_creative_id, reviewed_at desc
  );
create index paid_ads_canaries_ledger_idx
  on public.paid_ads_canaries (tenant_id, business_id, ledger_experiment_id);
create index paid_ads_canaries_measurement_idx
  on public.paid_ads_canaries (measurement_snapshot_id, tenant_id, business_id);
create index paid_ads_canary_approvals_canary_idx
  on public.paid_ads_canary_approvals (canary_id, approved_at desc);
create index paid_ads_canary_approvals_actor_idx
  on public.paid_ads_canary_approvals (approved_by);
create index paid_ads_canary_runs_approval_idx
  on public.paid_ads_canary_runs (approval_id, canary_id, tenant_id, business_id);
create index paid_ads_canary_reservations_daily_idx
  on public.paid_ads_canary_spend_reservations (business_id, local_day, state);
create index paid_ads_canary_reservations_experiment_idx
  on public.paid_ads_canary_spend_reservations (ledger_experiment_id, state);
create index paid_ads_canary_monitoring_run_idx
  on public.paid_ads_canary_monitoring_snapshots (run_id, observed_at desc);
create index paid_ads_canary_monitoring_measurement_idx
  on public.paid_ads_canary_monitoring_snapshots (
    measurement_snapshot_id, tenant_id, business_id
  );
create index paid_ads_canary_events_scope_idx
  on public.paid_ads_canary_events (tenant_id, business_id, occurred_at desc);
create index paid_ads_canary_operations_run_idx
  on paid_ads_canary_private.provider_operations (run_id, state);
create index paid_ads_canary_outbox_pending_idx
  on paid_ads_canary_private.outbox (delivery_state, created_at)
  where delivery_state <> 'DELIVERED';

create function paid_ads_canary_private.creative_reviews_are_current(p_canary_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select not exists (
      select 1
      from pg_catalog.jsonb_array_elements(canary.package -> 'creatives') creative(value)
      where not exists (
        select 1
        from public.paid_ads_canary_creative_reviews review
        join public.business_memberships membership
          on membership.tenant_id = review.tenant_id
         and membership.business_id = review.business_id
         and membership.user_id = review.reviewed_by
         and membership.role in ('owner', 'admin')
        join public.tenant_memberships tenant_membership
          on tenant_membership.tenant_id = membership.tenant_id
         and tenant_membership.user_id = membership.user_id
        where review.creative_review_id = (creative.value ->> 'creative_review_id')::uuid
          and review.tenant_id = canary.tenant_id
          and review.business_id = canary.business_id
          and review.rights_review_id = (creative.value ->> 'rights_review_id')::uuid
          and review.policy_review_id = (creative.value ->> 'policy_review_id')::uuid
          and review.variant_id = creative.value ->> 'variant_id'
          and review.provider_creative_id = creative.value ->> 'provider_creative_id'
          and review.provider_creative_hash = creative.value ->> 'provider_creative_hash'
          and review.ad_name = creative.value ->> 'ad_name'
          and review.destination_url = creative.value ->> 'destination_url'
          and review.creative_review_hash = creative.value ->> 'creative_review_hash'
          and review.reviewed_at = (creative.value ->> 'reviewed_at')::timestamptz
          and review.review_expires_at = (creative.value ->> 'review_expires_at')::timestamptz
          and review.reviewed_at <= canary.proposed_at
          and review.review_expires_at >= canary.ends_at
          and review.state = 'APPROVED'
      )
    )
    from public.paid_ads_canaries canary
    where canary.id = p_canary_id
  ), false);
$$;

revoke all on all tables in schema paid_ads_canary_private
  from public, anon, authenticated, service_role;
revoke all on all functions in schema paid_ads_canary_private
  from public, anon, authenticated, service_role;

create function public.configure_paid_ads_canary_governor(
  p_business_id uuid,
  p_policy_version text,
  p_account_binding_hash text,
  p_meta_ad_account_id text,
  p_account_currency text,
  p_experiment_total_ceiling_minor bigint,
  p_daily_ceiling_minor bigint,
  p_campaign_ceiling_minor bigint,
  p_business_daily_ceiling_minor bigint,
  p_max_campaign_duration_hours integer,
  p_confirmation text,
  p_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_tenant_id uuid;
  v_governor public.paid_ads_canary_governors%rowtype;
begin
  select business.tenant_id into v_tenant_id
  from public.businesses business
  where business.id = p_business_id and business.archived_at is null
  for update;
  if not found then
    raise exception using errcode = '23514', message = 'The canary business does not exist or is archived.';
  end if;
  perform paid_ads_canary_private.require_actor(
    v_tenant_id, p_business_id, array['owner']::public.tenant_role[]
  );

  if p_confirmation is distinct from 'CONFIGURE META CANARY ' || p_meta_ad_account_id
     or char_length(btrim(coalesce(p_policy_version, ''))) not between 1 and 120
     or coalesce(p_account_binding_hash, '') !~ '^[a-f0-9]{64}$'
     or coalesce(p_meta_ad_account_id, '') !~ '^\d{1,32}$'
     or coalesce(p_account_currency, '') !~ '^[A-Z]{3}$'
     or p_experiment_total_ceiling_minor <= 0
     or p_daily_ceiling_minor <= 0
     or p_campaign_ceiling_minor <= 0
     or p_business_daily_ceiling_minor <= 0
     or p_max_campaign_duration_hours not between 1 and 72 then
    raise exception using errcode = '22023', message = 'The bounded Meta canary governor configuration is invalid.';
  end if;
  if exists (
    select 1 from public.paid_ads_canaries canary
    where canary.business_id = p_business_id
      and canary.state in (
        'APPROVED', 'PREFLIGHTED', 'PROVISIONING_PAUSED', 'READY_TO_ACTIVATE',
        'ACTIVATING', 'RUNNING', 'STOP_REQUESTED', 'STOP_UNVERIFIED',
        'RECONCILIATION_REQUIRED'
      )
  ) then
    raise exception using errcode = '55000', message = 'A governor cannot change while a canary is active or unresolved.';
  end if;

  insert into public.paid_ads_canary_governors (
    tenant_id, business_id, policy_version, execution_enabled, kill_switch_enabled,
    account_binding_hash, meta_ad_account_id, account_currency,
    experiment_total_ceiling_minor, daily_ceiling_minor, campaign_ceiling_minor,
    business_daily_ceiling_minor, max_active_canary_campaigns,
    max_campaign_duration_hours, configured_by, updated_by
  ) values (
    v_tenant_id, p_business_id, btrim(p_policy_version), false, true,
    p_account_binding_hash, p_meta_ad_account_id, p_account_currency,
    p_experiment_total_ceiling_minor, p_daily_ceiling_minor, p_campaign_ceiling_minor,
    p_business_daily_ceiling_minor, 1, p_max_campaign_duration_hours, v_actor, v_actor
  )
  on conflict (tenant_id, business_id) do update set
    policy_version = excluded.policy_version,
    execution_enabled = false,
    kill_switch_enabled = true,
    account_binding_hash = excluded.account_binding_hash,
    meta_ad_account_id = excluded.meta_ad_account_id,
    account_currency = excluded.account_currency,
    experiment_total_ceiling_minor = excluded.experiment_total_ceiling_minor,
    daily_ceiling_minor = excluded.daily_ceiling_minor,
    campaign_ceiling_minor = excluded.campaign_ceiling_minor,
    business_daily_ceiling_minor = excluded.business_daily_ceiling_minor,
    max_active_canary_campaigns = 1,
    max_campaign_duration_hours = excluded.max_campaign_duration_hours,
    updated_by = v_actor
  returning * into v_governor;

  perform paid_ads_canary_private.append_event(
    v_tenant_id,
    p_business_id,
    null,
    null,
    'GOVERNOR_CONFIGURED',
    pg_catalog.jsonb_build_object(
      'policy_version', v_governor.policy_version,
      'account_binding_hash', v_governor.account_binding_hash,
      'meta_ad_account_id', v_governor.meta_ad_account_id,
      'account_currency', v_governor.account_currency,
      'execution_enabled', false,
      'kill_switch_enabled', true
    ),
    v_actor,
    p_request_id::text
  );
  return to_jsonb(v_governor);
end;
$$;

create function public.register_paid_ads_canary_creative_review(
  p_business_id uuid,
  p_creative_review_id uuid,
  p_rights_review_id uuid,
  p_policy_review_id uuid,
  p_variant_id text,
  p_provider_creative_id text,
  p_provider_creative_hash text,
  p_ad_name text,
  p_destination_url text,
  p_review_expires_at timestamptz,
  p_confirmation text,
  p_reason text,
  p_idempotency_key uuid,
  p_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_tenant_id uuid;
  v_role public.tenant_role;
  v_reviewed_at timestamptz := date_trunc('milliseconds', now());
  v_review_hash text;
  v_existing public.paid_ads_canary_creative_reviews%rowtype;
begin
  select business.tenant_id into v_tenant_id
  from public.businesses business
  where business.id = p_business_id and business.archived_at is null
  for share;
  if not found then
    raise exception using errcode = '23514', message = 'The creative-review business does not exist or is archived.';
  end if;
  v_role := paid_ads_canary_private.require_actor(
    v_tenant_id, p_business_id, array['owner', 'admin']::public.tenant_role[]
  );

  if p_creative_review_id = p_rights_review_id
     or p_creative_review_id = p_policy_review_id
     or p_rights_review_id = p_policy_review_id
     or char_length(btrim(coalesce(p_variant_id, ''))) not between 1 and 200
     or coalesce(p_provider_creative_id, '') !~ '^\d{1,32}$'
     or coalesce(p_provider_creative_hash, '') !~ '^[a-f0-9]{64}$'
     or char_length(btrim(coalesce(p_ad_name, ''))) not between 1 and 200
     or p_ad_name ~ '[[:cntrl:]]'
     or coalesce(p_destination_url, '') !~ '^https://[^/?#@]+(?:[/?]|$)'
     or position('#' in p_destination_url) > 0
     or char_length(p_destination_url) > 2048
     or p_review_expires_at <= v_reviewed_at
     or p_review_expires_at > v_reviewed_at + interval '30 days'
     or char_length(btrim(coalesce(p_reason, ''))) not between 1 and 2000
     or p_confirmation is distinct from
       'APPROVE META CREATIVE ' || p_provider_creative_id || ' ' || left(p_provider_creative_hash, 12) then
    raise exception using errcode = '22023', message = 'The exact bounded Meta creative, rights, and policy review is invalid.';
  end if;

  select review.* into v_existing
  from public.paid_ads_canary_creative_reviews review
  where review.idempotency_key = p_idempotency_key
  for update;
  if found then
    if v_existing.creative_review_id = p_creative_review_id
       and v_existing.rights_review_id = p_rights_review_id
       and v_existing.policy_review_id = p_policy_review_id
       and v_existing.tenant_id = v_tenant_id
       and v_existing.business_id = p_business_id
       and v_existing.variant_id = btrim(p_variant_id)
       and v_existing.provider_creative_id = p_provider_creative_id
       and v_existing.provider_creative_hash = p_provider_creative_hash
       and v_existing.ad_name = btrim(p_ad_name)
       and v_existing.destination_url = p_destination_url
       and v_existing.review_expires_at = p_review_expires_at then
      return pg_catalog.jsonb_build_object(
        'tenant_id', v_existing.tenant_id,
        'business_id', v_existing.business_id,
        'creative_review_id', v_existing.creative_review_id,
        'rights_review_id', v_existing.rights_review_id,
        'policy_review_id', v_existing.policy_review_id,
        'creative_review_hash', v_existing.creative_review_hash,
        'reviewed_at', pg_catalog.to_char(
          v_existing.reviewed_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
        ),
        'review_expires_at', pg_catalog.to_char(
          v_existing.review_expires_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
        ),
        'state', v_existing.state
      );
    end if;
    raise exception using errcode = '23505', message = 'Creative-review idempotency authority was reused with different evidence.';
  end if;

  v_review_hash := paid_ads_canary_private.creative_review_hash(
    v_tenant_id,
    p_business_id,
    p_creative_review_id,
    p_rights_review_id,
    p_policy_review_id,
    btrim(p_variant_id),
    p_provider_creative_id,
    p_provider_creative_hash,
    btrim(p_ad_name),
    p_destination_url,
    v_reviewed_at,
    p_review_expires_at
  );

  insert into public.paid_ads_canary_creative_reviews (
    creative_review_id, tenant_id, business_id, rights_review_id, policy_review_id,
    variant_id, provider_creative_id, provider_creative_hash, ad_name,
    destination_url, creative_review_hash, reviewed_by, reviewed_role,
    reviewed_at, review_expires_at, reason, idempotency_key
  ) values (
    p_creative_review_id, v_tenant_id, p_business_id, p_rights_review_id,
    p_policy_review_id, btrim(p_variant_id), p_provider_creative_id,
    p_provider_creative_hash, btrim(p_ad_name), p_destination_url, v_review_hash,
    v_actor, v_role, v_reviewed_at, p_review_expires_at, btrim(p_reason),
    p_idempotency_key
  );

  perform paid_ads_canary_private.append_event(
    v_tenant_id,
    p_business_id,
    null,
    null,
    'CREATIVE_REVIEW_APPROVED',
    pg_catalog.jsonb_build_object(
      'creative_review_id', p_creative_review_id,
      'rights_review_id', p_rights_review_id,
      'policy_review_id', p_policy_review_id,
      'provider_creative_id', p_provider_creative_id,
      'creative_review_hash', v_review_hash,
      'review_expires_at', p_review_expires_at
    ),
    v_actor,
    p_request_id::text
  );

  return pg_catalog.jsonb_build_object(
    'tenant_id', v_tenant_id,
    'business_id', p_business_id,
    'creative_review_id', p_creative_review_id,
    'rights_review_id', p_rights_review_id,
    'policy_review_id', p_policy_review_id,
    'creative_review_hash', v_review_hash,
    'reviewed_at', pg_catalog.to_char(
      v_reviewed_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
    ),
    'review_expires_at', pg_catalog.to_char(
      p_review_expires_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
    ),
    'state', 'APPROVED'
  );
end;
$$;

create function public.revoke_paid_ads_canary_creative_review(
  p_creative_review_id uuid,
  p_expected_review_hash text,
  p_confirmation text,
  p_reason text,
  p_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_review public.paid_ads_canary_creative_reviews%rowtype;
  v_canary record;
  v_next_state public.paid_ads_canary_state;
begin
  select review.* into v_review
  from public.paid_ads_canary_creative_reviews review
  where review.creative_review_id = p_creative_review_id
  for update;
  if not found then
    raise exception using errcode = '23514', message = 'The creative review does not exist.';
  end if;
  perform paid_ads_canary_private.require_actor(
    v_review.tenant_id,
    v_review.business_id,
    array['owner', 'admin']::public.tenant_role[]
  );
  if p_expected_review_hash is distinct from v_review.creative_review_hash
     or p_confirmation is distinct from
       'REVOKE META CREATIVE REVIEW ' || left(v_review.creative_review_hash, 12)
     or char_length(btrim(coalesce(p_reason, ''))) not between 1 and 2000 then
    raise exception using errcode = '22023', message = 'Creative-review revocation does not match the exact approved evidence.';
  end if;
  if v_review.state = 'REVOKED' then return to_jsonb(v_review); end if;

  update public.paid_ads_canary_creative_reviews
  set state = 'REVOKED',
      revoked_by = v_actor,
      revoked_at = now(),
      revocation_reason = btrim(p_reason)
  where creative_review_id = p_creative_review_id
  returning * into v_review;

  for v_canary in
    select canary.id, canary.state, run.id as run_id
    from public.paid_ads_canaries canary
    left join public.paid_ads_canary_runs run on run.canary_id = canary.id
    where canary.tenant_id = v_review.tenant_id
      and canary.business_id = v_review.business_id
      and canary.state not in ('STOP_REQUESTED', 'STOP_UNVERIFIED', 'STOPPED_VERIFIED', 'BLOCKED', 'EXPIRED', 'CANCELLED')
      and exists (
        select 1
        from pg_catalog.jsonb_array_elements(canary.package -> 'creatives') creative(value)
        where creative.value ->> 'creative_review_id' = p_creative_review_id::text
          and creative.value ->> 'creative_review_hash' = p_expected_review_hash
      )
    for update of canary
  loop
    v_next_state := case
      when v_canary.state in ('DRAFT', 'APPROVAL_PENDING', 'APPROVED') then 'CANCELLED'
      else 'STOP_REQUESTED'
    end;
    update public.paid_ads_canaries
    set state = v_next_state,
        stop_reason_codes = array['CREATIVE_REVIEW_REVOKED']::text[]
    where id = v_canary.id;
    perform paid_ads_canary_private.append_event(
      v_review.tenant_id,
      v_review.business_id,
      v_canary.id,
      v_canary.run_id,
      case when v_next_state = 'CANCELLED' then 'CANARY_CANCELLED' else 'SAFETY_STOP_REQUESTED' end,
      pg_catalog.jsonb_build_object(
        'reason_codes', array['CREATIVE_REVIEW_REVOKED']::text[],
        'creative_review_id', p_creative_review_id,
        'creative_review_hash', p_expected_review_hash
      ),
      v_actor,
      p_request_id::text
    );
  end loop;

  perform paid_ads_canary_private.append_event(
    v_review.tenant_id,
    v_review.business_id,
    null,
    null,
    'CREATIVE_REVIEW_REVOKED',
    pg_catalog.jsonb_build_object(
      'creative_review_id', p_creative_review_id,
      'creative_review_hash', p_expected_review_hash,
      'reason', btrim(p_reason)
    ),
    v_actor,
    p_request_id::text
  );
  return to_jsonb(v_review);
end;
$$;

create function public.set_paid_ads_canary_kill_switch(
  p_business_id uuid,
  p_kill_switch_enabled boolean,
  p_confirmation text,
  p_reason text,
  p_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_tenant_id uuid;
  v_governor public.paid_ads_canary_governors%rowtype;
  v_canary record;
  v_next_state public.paid_ads_canary_state;
begin
  select governor.* into v_governor
  from public.paid_ads_canary_governors governor
  where governor.business_id = p_business_id
  for update;
  if not found then
    raise exception using errcode = '23514', message = 'The Meta canary governor is not configured.';
  end if;
  v_tenant_id := v_governor.tenant_id;
  perform paid_ads_canary_private.require_actor(
    v_tenant_id, p_business_id, array['owner', 'admin']::public.tenant_role[]
  );
  if char_length(btrim(coalesce(p_reason, ''))) not between 1 and 2000 then
    raise exception using errcode = '22023', message = 'A bounded governor reason is required.';
  end if;
  if p_kill_switch_enabled then
    if p_confirmation is distinct from 'STOP META CANARY' then
      raise exception using errcode = '22023', message = 'The exact emergency-stop confirmation is required.';
    end if;
  elsif p_confirmation is distinct from 'ARM META CANARY ' || v_governor.meta_ad_account_id then
    raise exception using errcode = '22023', message = 'The exact Meta account arming confirmation is required.';
  end if;

  update public.paid_ads_canary_governors
  set kill_switch_enabled = p_kill_switch_enabled,
      execution_enabled = not p_kill_switch_enabled,
      updated_by = v_actor
  where tenant_id = v_tenant_id and business_id = p_business_id
  returning * into v_governor;

  perform paid_ads_canary_private.append_event(
    v_tenant_id,
    p_business_id,
    null,
    null,
    case when p_kill_switch_enabled then 'KILL_SWITCH_ENGAGED' else 'EXECUTION_ARMED' end,
    pg_catalog.jsonb_build_object(
      'policy_version', v_governor.policy_version,
      'meta_ad_account_id', v_governor.meta_ad_account_id,
      'reason', btrim(p_reason)
    ),
    v_actor,
    p_request_id::text
  );

  if p_kill_switch_enabled then
    for v_canary in
      select canary.id, canary.state, run.id as run_id
      from public.paid_ads_canaries canary
      left join public.paid_ads_canary_runs run on run.canary_id = canary.id
      where canary.business_id = p_business_id
        and canary.state in (
          'APPROVED', 'PREFLIGHTED', 'PROVISIONING_PAUSED', 'READY_TO_ACTIVATE',
          'ACTIVATING', 'RUNNING', 'RECONCILIATION_REQUIRED'
        )
      for update of canary
    loop
      v_next_state := (case
        when v_canary.state = 'APPROVED' and v_canary.run_id is null then 'CANCELLED'
        else 'STOP_REQUESTED'
      end)::public.paid_ads_canary_state;
      update public.paid_ads_canaries
      set state = v_next_state,
          stop_reason_codes = array['MANUAL_KILL_SWITCH']::text[]
      where id = v_canary.id;
      perform paid_ads_canary_private.append_event(
        v_tenant_id,
        p_business_id,
        v_canary.id,
        v_canary.run_id,
        case when v_next_state = 'CANCELLED' then 'CANARY_CANCELLED' else 'SAFETY_STOP_REQUESTED' end,
        pg_catalog.jsonb_build_object('reason_codes', array['MANUAL_KILL_SWITCH']::text[]),
        v_actor,
        p_request_id::text
      );
    end loop;
  end if;
  return to_jsonb(v_governor);
end;
$$;

create function public.create_paid_ads_canary_draft(
  p_package jsonb,
  p_expected_package_hash text,
  p_request_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_canary_id uuid;
  v_tenant_id uuid;
  v_business_id uuid;
  v_existing_hash text;
  v_governor public.paid_ads_canary_governors%rowtype;
  v_quality_ids uuid[];
begin
  if paid_ads_canary_private.package_is_safe(p_package) is distinct from true then
    raise exception using errcode = '22023', message = 'The paid-ads canary package is invalid or exceeds its safety envelope.';
  end if;
  v_canary_id := (p_package ->> 'canary_id')::uuid;
  v_tenant_id := (p_package ->> 'tenant_id')::uuid;
  v_business_id := (p_package ->> 'business_id')::uuid;
  perform paid_ads_canary_private.require_actor(
    v_tenant_id,
    v_business_id,
    array['owner', 'admin', 'editor']::public.tenant_role[]
  );
  if p_package ->> 'proposed_by' is distinct from v_actor::text then
    raise exception using errcode = '42501', message = 'The authenticated proposer must own the canary draft.';
  end if;
  if p_expected_package_hash is distinct from p_package ->> 'package_hash'
     or paid_ads_canary_private.sha256((p_package - 'package_hash')::text)
        is distinct from p_expected_package_hash then
    raise exception using errcode = '23514', message = 'The canary package hash is stale or invalid.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_canary_id::text, 0));
  select canary.package_hash into v_existing_hash
  from public.paid_ads_canaries canary
  where canary.id = v_canary_id
  for update;
  if found then
    if v_existing_hash = p_expected_package_hash then return v_canary_id; end if;
    raise exception using errcode = '23505', message = 'The canary ID is already bound to a different package.';
  end if;

  select governor.* into v_governor
  from public.paid_ads_canary_governors governor
  where governor.tenant_id = v_tenant_id and governor.business_id = v_business_id
  for update;
  if not found
     or v_governor.account_binding_hash is distinct from p_package #>> '{provider_scope,account_binding_hash}'
     or v_governor.meta_ad_account_id is distinct from p_package #>> '{provider_scope,ad_account_id}'
     or v_governor.account_currency is distinct from p_package #>> '{provider_scope,account_currency}' then
    raise exception using errcode = '23514', message = 'The package is outside the configured Meta account allowlist.';
  end if;
  if (p_package #>> '{budget,total_cap_minor}')::bigint > least(
       v_governor.experiment_total_ceiling_minor, v_governor.campaign_ceiling_minor
     )
     or (p_package #>> '{budget,daily_cap_minor}')::bigint > least(
       v_governor.daily_ceiling_minor, v_governor.business_daily_ceiling_minor
     )
     or extract(epoch from (
       (p_package #>> '{schedule,ends_at}')::timestamptz
       - (p_package #>> '{schedule,starts_at}')::timestamptz
     )) / 3600 > v_governor.max_campaign_duration_hours then
    raise exception using errcode = '23514', message = 'The package exceeds the configured canary spend or duration ceiling.';
  end if;

  select array_agg(value::uuid order by value)
  into v_quality_ids
  from pg_catalog.jsonb_array_elements_text(
    p_package #> '{evidence_pins,quality_assessment_ids}'
  ) as quality_id(value);

  insert into public.paid_ads_canaries (
    id, tenant_id, business_id, ledger_experiment_id, package, package_hash,
    canary_token, state, provider_connection_id, meta_business_id,
    meta_ad_account_id, account_binding_hash, account_currency, currency_minor_unit,
    account_timezone, credential_revision, capability_evidence_hash,
    total_cap_minor, daily_cap_minor, hard_stop_minor, starts_at, ends_at,
    measurement_snapshot_id, measurement_snapshot_hash, diagnosis_hash,
    planner_proposal_hash, measurement_fresh_until,
    quality_assessment_ids, proposed_by, proposed_at
  ) values (
    v_canary_id,
    v_tenant_id,
    v_business_id,
    (p_package ->> 'ledger_experiment_id')::uuid,
    p_package,
    p_expected_package_hash,
    p_package ->> 'canary_token',
    'DRAFT',
    (p_package #>> '{provider_scope,connection_id}')::uuid,
    p_package #>> '{provider_scope,meta_business_id}',
    p_package #>> '{provider_scope,ad_account_id}',
    p_package #>> '{provider_scope,account_binding_hash}',
    p_package #>> '{provider_scope,account_currency}',
    (p_package #>> '{provider_scope,currency_minor_unit}')::smallint,
    p_package #>> '{provider_scope,account_timezone}',
    (p_package #>> '{provider_scope,credential_revision}')::integer,
    p_package #>> '{provider_scope,capability_evidence_hash}',
    (p_package #>> '{budget,total_cap_minor}')::bigint,
    (p_package #>> '{budget,daily_cap_minor}')::bigint,
    (p_package #>> '{budget,hard_stop_minor}')::bigint,
    (p_package #>> '{schedule,starts_at}')::timestamptz,
    (p_package #>> '{schedule,ends_at}')::timestamptz,
    (p_package #>> '{evidence_pins,measurement_snapshot_id}')::uuid,
    p_package #>> '{evidence_pins,measurement_snapshot_hash}',
    p_package #>> '{evidence_pins,diagnosis_hash}',
    p_package #>> '{evidence_pins,planner_proposal_hash}',
    (p_package #>> '{evidence_pins,measurement_fresh_until}')::timestamptz,
    v_quality_ids,
    v_actor,
    (p_package ->> 'proposed_at')::timestamptz
  );

  perform paid_ads_canary_private.assert_current_evidence(v_canary_id);
  perform paid_ads_canary_private.append_event(
    v_tenant_id,
    v_business_id,
    v_canary_id,
    null,
    'DRAFT_CREATED',
    pg_catalog.jsonb_build_object(
      'package_hash', p_expected_package_hash,
      'ledger_experiment_id', p_package ->> 'ledger_experiment_id',
      'meta_ad_account_id', p_package #>> '{provider_scope,ad_account_id}',
      'total_cap_minor', p_package #>> '{budget,total_cap_minor}'
    ),
    v_actor,
    p_request_id::text
  );
  return v_canary_id;
end;
$$;

create function public.request_paid_ads_canary_approval(
  p_canary_id uuid,
  p_expected_package_hash text,
  p_request_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_canary public.paid_ads_canaries%rowtype;
begin
  select * into v_canary
  from public.paid_ads_canaries canary
  where canary.id = p_canary_id
  for update;
  if not found then
    raise exception using errcode = '23514', message = 'The canary draft does not exist.';
  end if;
  perform paid_ads_canary_private.require_actor(
    v_canary.tenant_id,
    v_canary.business_id,
    array['owner', 'admin', 'editor']::public.tenant_role[]
  );
  if v_canary.package_hash is distinct from p_expected_package_hash then
    raise exception using errcode = '23514', message = 'Approval request package hash is stale.';
  end if;
  if v_canary.state = 'APPROVAL_PENDING' then return p_canary_id; end if;
  if v_canary.state <> 'DRAFT' then
    raise exception using errcode = '55000', message = 'Only a draft can request human approval.';
  end if;
  perform paid_ads_canary_private.assert_current_evidence(p_canary_id);
  update public.paid_ads_canaries
  set state = 'APPROVAL_PENDING',
      last_state_evidence_hash = paid_ads_canary_private.sha256(
        pg_catalog.jsonb_build_object('request_id', p_request_id, 'package_hash', p_expected_package_hash)::text
      )
  where id = p_canary_id;
  perform paid_ads_canary_private.append_event(
    v_canary.tenant_id,
    v_canary.business_id,
    p_canary_id,
    null,
    'APPROVAL_REQUESTED',
    pg_catalog.jsonb_build_object('package_hash', p_expected_package_hash),
    v_actor,
    p_request_id::text
  );
  return p_canary_id;
end;
$$;

create function public.approve_paid_ads_canary(
  p_canary_id uuid,
  p_approval_id uuid,
  p_expected_package_hash text,
  p_expires_at timestamptz,
  p_confirmation text,
  p_reason text,
  p_idempotency_key uuid,
  p_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_role public.tenant_role;
  v_canary public.paid_ads_canaries%rowtype;
  v_existing public.paid_ads_canary_approvals%rowtype;
  v_approved_at timestamptz := now();
  v_consequential_hash text;
  v_stop_policy_hash text;
  v_creative_ids jsonb;
  v_approval_body jsonb;
  v_approval_hash text;
begin
  select * into v_canary
  from public.paid_ads_canaries canary
  where canary.id = p_canary_id
  for update;
  if not found then
    raise exception using errcode = '23514', message = 'The canary awaiting approval does not exist.';
  end if;
  v_role := paid_ads_canary_private.require_actor(
    v_canary.tenant_id,
    v_canary.business_id,
    array['owner', 'admin']::public.tenant_role[]
  );

  select * into v_existing
  from public.paid_ads_canary_approvals approval
  where approval.canary_id = p_canary_id
    and approval.idempotency_key = p_idempotency_key
  for update;
  if found then
    if v_existing.id = p_approval_id
       and v_existing.expected_package_hash = p_expected_package_hash then
      return to_jsonb(v_existing);
    end if;
    raise exception using errcode = '23505', message = 'Approval idempotency key was reused with different authority.';
  end if;

  if v_canary.state <> 'APPROVAL_PENDING'
     or v_canary.package_hash is distinct from p_expected_package_hash
     or p_confirmation is distinct from 'APPROVE META CANARY ' || left(p_expected_package_hash, 12)
     or p_expires_at <= v_approved_at
     or p_expires_at < v_canary.ends_at
     or char_length(btrim(coalesce(p_reason, ''))) not between 1 and 2000 then
    raise exception using errcode = '22023', message = 'Human approval does not match the exact current canary package.';
  end if;
  perform paid_ads_canary_private.assert_current_evidence(p_canary_id);

  v_consequential_hash := paid_ads_canary_private.consequential_hash(v_canary.package);
  v_stop_policy_hash := paid_ads_canary_private.sha256((v_canary.package -> 'stop_policy')::text);
  select pg_catalog.jsonb_agg(value -> 'provider_creative_id' order by value ->> 'variant_id')
  into v_creative_ids
  from pg_catalog.jsonb_array_elements(v_canary.package -> 'creatives') creative(value);

  v_approval_body := pg_catalog.jsonb_build_object(
    'approval_id', p_approval_id,
    'canary_id', v_canary.id,
    'tenant_id', v_canary.tenant_id,
    'business_id', v_canary.business_id,
    'ledger_experiment_id', v_canary.ledger_experiment_id,
    'approved_by', v_actor,
    'approved_role', v_role::text,
    'approved_at', v_approved_at,
    'expires_at', p_expires_at,
    'expected_package_hash', v_canary.package_hash,
    'consequential_hash', v_consequential_hash,
    'provider_account_id', v_canary.meta_ad_account_id,
    'provider_business_id', v_canary.meta_business_id,
    'provider_connection_id', v_canary.provider_connection_id,
    'total_budget_minor', v_canary.total_cap_minor::text,
    'daily_budget_minor', v_canary.daily_cap_minor::text,
    'creative_ids', v_creative_ids,
    'starts_at', v_canary.starts_at,
    'ends_at', v_canary.ends_at,
    'stop_policy_hash', v_stop_policy_hash,
    'status', 'APPROVED'
  );
  v_approval_hash := paid_ads_canary_private.sha256(v_approval_body::text);

  insert into public.paid_ads_canary_approvals (
    id, tenant_id, business_id, canary_id, ledger_experiment_id,
    expected_package_hash, consequential_hash, account_binding_hash,
    provider_account_id, provider_business_id, provider_connection_id,
    total_budget_minor, daily_budget_minor, creative_ids, starts_at, ends_at,
    stop_policy_hash, approved_by, approved_role, approved_at, expires_at,
    reason, typed_confirmation, idempotency_key, state, approval_hash
  ) values (
    p_approval_id, v_canary.tenant_id, v_canary.business_id, v_canary.id,
    v_canary.ledger_experiment_id, v_canary.package_hash, v_consequential_hash,
    v_canary.account_binding_hash, v_canary.meta_ad_account_id, v_canary.meta_business_id,
    v_canary.provider_connection_id, v_canary.total_cap_minor, v_canary.daily_cap_minor,
    v_creative_ids, v_canary.starts_at, v_canary.ends_at, v_stop_policy_hash,
    v_actor, v_role, v_approved_at, p_expires_at, btrim(p_reason), p_confirmation,
    p_idempotency_key, 'APPROVED', v_approval_hash
  ) returning * into v_existing;

  update public.paid_ads_canaries
  set state = 'APPROVED', last_state_evidence_hash = v_approval_hash
  where id = p_canary_id;
  perform paid_ads_canary_private.append_event(
    v_canary.tenant_id,
    v_canary.business_id,
    p_canary_id,
    null,
    'HUMAN_APPROVAL_RECORDED',
    pg_catalog.jsonb_build_object(
      'approval_id', p_approval_id,
      'approval_hash', v_approval_hash,
      'package_hash', v_canary.package_hash,
      'approved_role', v_role::text,
      'expires_at', p_expires_at
    ),
    v_actor,
    p_request_id::text
  );
  return to_jsonb(v_existing);
end;
$$;

create function public.revoke_paid_ads_canary_approval(
  p_approval_id uuid,
  p_expected_approval_hash text,
  p_reason text,
  p_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_approval public.paid_ads_canary_approvals%rowtype;
  v_canary public.paid_ads_canaries%rowtype;
  v_run_id uuid;
  v_revoked_hash text;
begin
  select * into v_approval
  from public.paid_ads_canary_approvals approval
  where approval.id = p_approval_id
  for update;
  if not found then
    raise exception using errcode = '23514', message = 'The canary approval does not exist.';
  end if;
  perform paid_ads_canary_private.require_actor(
    v_approval.tenant_id,
    v_approval.business_id,
    array['owner', 'admin']::public.tenant_role[]
  );
  if char_length(btrim(coalesce(p_reason, ''))) not between 1 and 2000 then
    raise exception using errcode = '22023', message = 'A bounded approval-revocation reason is required.';
  end if;
  if v_approval.state = 'REVOKED' then
    if v_approval.approval_hash = p_expected_approval_hash then return to_jsonb(v_approval); end if;
    raise exception using errcode = '40001', message = 'The approval changed before revocation.';
  end if;
  if v_approval.approval_hash is distinct from p_expected_approval_hash then
    raise exception using errcode = '40001', message = 'The approval changed before revocation.';
  end if;

  select * into strict v_canary
  from public.paid_ads_canaries canary
  where canary.id = v_approval.canary_id
  for update;
  select run.id into v_run_id
  from public.paid_ads_canary_runs run
  where run.canary_id = v_canary.id;

  v_revoked_hash := paid_ads_canary_private.sha256(pg_catalog.jsonb_build_object(
    'approval_id', v_approval.id,
    'canary_id', v_approval.canary_id,
    'tenant_id', v_approval.tenant_id,
    'business_id', v_approval.business_id,
    'ledger_experiment_id', v_approval.ledger_experiment_id,
    'approved_by', v_approval.approved_by,
    'approved_role', v_approval.approved_role::text,
    'approved_at', v_approval.approved_at,
    'expires_at', v_approval.expires_at,
    'expected_package_hash', v_approval.expected_package_hash,
    'consequential_hash', v_approval.consequential_hash,
    'provider_account_id', v_approval.provider_account_id,
    'provider_business_id', v_approval.provider_business_id,
    'provider_connection_id', v_approval.provider_connection_id,
    'total_budget_minor', v_approval.total_budget_minor::text,
    'daily_budget_minor', v_approval.daily_budget_minor::text,
    'creative_ids', v_approval.creative_ids,
    'starts_at', v_approval.starts_at,
    'ends_at', v_approval.ends_at,
    'stop_policy_hash', v_approval.stop_policy_hash,
    'status', 'REVOKED'
  )::text);

  update public.paid_ads_canary_approvals
  set state = 'REVOKED', revoked_by = v_actor, revoked_at = now(),
      revocation_reason = btrim(p_reason), approval_hash = v_revoked_hash
  where id = p_approval_id
  returning * into v_approval;

  if v_canary.state not in ('STOPPED_VERIFIED', 'BLOCKED', 'EXPIRED', 'CANCELLED') then
    update public.paid_ads_canaries
    set state = (case when v_run_id is null then 'CANCELLED' else 'STOP_REQUESTED' end)::public.paid_ads_canary_state,
        stop_reason_codes = array['APPROVAL_INVALID']::text[]
    where id = v_canary.id;
    if v_run_id is null then
      update public.paid_ads_canary_spend_reservations
      set state = 'RELEASED', released_at = now()
      where canary_id = v_canary.id and state = 'RESERVED';
    end if;
  end if;

  perform paid_ads_canary_private.append_event(
    v_approval.tenant_id,
    v_approval.business_id,
    v_approval.canary_id,
    v_run_id,
    'APPROVAL_REVOKED',
    pg_catalog.jsonb_build_object(
      'approval_id', p_approval_id,
      'reason', btrim(p_reason),
      'stop_required', v_run_id is not null
    ),
    v_actor,
    p_request_id::text
  );
  return to_jsonb(v_approval);
end;
$$;

create function paid_ads_canary_private.require_actor(
  p_tenant_id uuid,
  p_business_id uuid,
  p_allowed_roles public.tenant_role[]
)
returns public.tenant_role
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_role public.tenant_role;
begin
  if v_actor is null then
    raise exception using errcode = '42501', message = 'Authenticated canary authority is required.';
  end if;

  select membership.role
  into v_role
  from public.business_memberships membership
  join public.tenant_memberships tenant_membership
    on tenant_membership.tenant_id = membership.tenant_id
   and tenant_membership.user_id = membership.user_id
  where membership.tenant_id = p_tenant_id
    and membership.business_id = p_business_id
    and membership.user_id = v_actor
  for update of membership, tenant_membership;

  if not found or v_role <> all(p_allowed_roles) then
    raise exception using errcode = '42501', message = 'Current business role does not permit this canary action.';
  end if;
  return v_role;
end;
$$;

create function paid_ads_canary_private.require_worker()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if coalesce(pg_catalog.current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception using errcode = '42501', message = 'The paid-ads canary worker role is required.';
  end if;
end;
$$;

create function paid_ads_canary_private.measurement_count_grain_is_safe(
  p_kind public.measurement_metric_kind,
  p_event_names jsonb,
  p_financial_entry_kinds jsonb
)
returns boolean
language sql
immutable
security definer
set search_path = ''
as $$
  select case
    when p_kind not in ('ACTIVATION', 'QUALIFIED_LEAD', 'PURCHASE') then true
    else (
      (
        pg_catalog.jsonb_array_length(p_event_names) = 1
        and pg_catalog.jsonb_typeof(p_event_names -> 0) = 'string'
        and btrim(p_event_names ->> 0) <> ''
        and p_event_names ->> 0 <> 'GA4_DAILY_EVENT_AGGREGATE'
        and pg_catalog.jsonb_array_length(p_financial_entry_kinds) = 0
      )
      or (
        pg_catalog.jsonb_array_length(p_event_names) = 0
        and pg_catalog.jsonb_array_length(p_financial_entry_kinds) = 1
        and pg_catalog.jsonb_typeof(p_financial_entry_kinds -> 0) = 'string'
        and p_financial_entry_kinds ->> 0 in (
          'REVENUE', 'REFUND', 'COST', 'FEE', 'TAX', 'CREDIT', 'CHARGEBACK',
          'AD_SPEND', 'PROCESSING_FEE', 'VARIABLE_COST', 'FULFILMENT_COST',
          'DISCOUNT', 'OTHER_COST'
        )
      )
    )
  end;
$$;

create function paid_ads_canary_private.enforce_measurement_metric_count_grain()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'APPROVED'
     and not paid_ads_canary_private.measurement_count_grain_is_safe(
       new.kind, new.event_names, new.financial_entry_kinds
     ) then
    raise exception using
      errcode = '23514',
      message = 'Approved count metrics require one non-aggregate event or one financial-entry grain.';
  end if;
  if new.status = 'APPROVED'
     and new.kind in ('ACTIVATION', 'QUALIFIED_LEAD', 'PURCHASE')
     and pg_catalog.jsonb_array_length(new.event_names) = 1
     and not exists (
       select 1
       from public.measurement_event_definitions definition
       where definition.tenant_id = new.tenant_id
         and definition.business_id = new.business_id
         and definition.canonical_event_name = new.event_names ->> 0
         and definition.status = 'APPROVED'
         and definition.effective_from <= new.effective_from
         and (definition.effective_until is null or definition.effective_until > new.effective_from)
     ) then
    raise exception using
      errcode = '23514',
      message = 'Approved count metrics must reference an approved canonical event definition.';
  end if;
  return new;
end;
$$;

create trigger measurement_metric_definition_count_grain
before insert or update on public.measurement_metric_definitions
for each row execute function paid_ads_canary_private.enforce_measurement_metric_count_grain();

create function paid_ads_canary_private.measurement_event_is_provider_aggregate(
  p_event_name text,
  p_properties jsonb,
  p_metadata jsonb
)
returns boolean
language sql
immutable
security definer
set search_path = ''
as $$
  select coalesce(p_event_name = 'GA4_DAILY_EVENT_AGGREGATE', false)
    or coalesce(p_properties ->> 'aggregate' = 'true', false)
    or exists (
      select 1
      from pg_catalog.jsonb_array_elements(
        case
          when pg_catalog.jsonb_typeof(
            coalesce(p_metadata, '{}'::jsonb) #> '{connectorQualityEvidence,signals}'
          ) = 'array'
          then coalesce(
            p_metadata #> '{connectorQualityEvidence,signals}',
            '[]'::jsonb
          )
          else '[]'::jsonb
        end
      ) signal(value)
      where signal.value ->> 'code' = 'GA4_AGGREGATED_REPORT_NOT_EVENT_LEVEL'
    );
$$;

create function paid_ads_canary_private.reject_provider_aggregate_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if paid_ads_canary_private.measurement_event_is_provider_aggregate(
    new.event_name,
    new.properties,
    new.metadata
  ) then
    raise exception using
      errcode = '23514',
      message = 'Provider aggregate reports cannot become canonical behavioral events.';
  end if;
  return new;
end;
$$;

create trigger measurement_event_provider_aggregate_guard
before insert on public.measurement_events
for each row execute function paid_ads_canary_private.reject_provider_aggregate_event();

create function paid_ads_canary_private.enforce_financial_adjustment_lineage()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target public.measurement_financial_entries%rowtype;
  v_existing_adjustments numeric(38,0);
begin
  if new.entry_kind not in ('REFUND', 'CREDIT', 'CHARGEBACK') then
    return new;
  end if;
  select target.* into v_target
  from public.measurement_financial_entries target
  where target.id = new.lineage_target_id
    and target.tenant_id = new.tenant_id
    and target.business_id = new.business_id
  for update;
  if not found
     or v_target.entry_kind <> 'REVENUE'
     or v_target.occurred_at > new.occurred_at
     or v_target.currency is distinct from new.currency
     or new.lineage_kind = 'ORIGINAL' then
    raise exception using
      errcode = '23514',
      message = 'Refund, credit, or chargeback must target an earlier same-currency revenue entry.';
  end if;
  select coalesce(sum(adjustment.amount_minor), 0)
  into v_existing_adjustments
  from public.measurement_financial_entries adjustment
  where adjustment.tenant_id = new.tenant_id
    and adjustment.business_id = new.business_id
    and adjustment.lineage_target_id = v_target.id
    and adjustment.entry_kind in ('REFUND', 'CREDIT', 'CHARGEBACK')
    and adjustment.id <> new.id;
  if v_existing_adjustments + new.amount_minor > v_target.amount_minor then
    raise exception using
      errcode = '23514',
      message = 'Cumulative refund-like adjustments cannot exceed the target revenue.';
  end if;
  return new;
end;
$$;

create trigger measurement_financial_adjustment_lineage
before insert on public.measurement_financial_entries
for each row execute function paid_ads_canary_private.enforce_financial_adjustment_lineage();

create function paid_ads_canary_private.enforce_event_lineage_semantics()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target public.measurement_events%rowtype;
begin
  if new.lineage_kind = 'ORIGINAL' then
    return new;
  end if;
  if new.lineage_kind = 'REFUND' then
    raise exception using errcode = '23514', message = 'Behavioral events cannot use financial refund lineage.';
  end if;
  select target.* into v_target
  from public.measurement_events target
  where target.id = new.lineage_target_id
    and target.tenant_id = new.tenant_id
    and target.business_id = new.business_id
  for update;
  if not found
     or v_target.lineage_kind <> 'ORIGINAL'
     or v_target.occurred_at > new.occurred_at
     or v_target.event_name is distinct from new.event_name
     or v_target.event_definition_id is distinct from new.event_definition_id
     or v_target.event_definition_version is distinct from new.event_definition_version then
    raise exception using
      errcode = '23514',
      message = 'Event correction, reversal, or supersession must target an earlier original event with the same approved definition.';
  end if;
  if exists (
    select 1
    from public.measurement_events existing
    where existing.tenant_id = new.tenant_id
      and existing.business_id = new.business_id
      and existing.lineage_target_id = v_target.id
      and existing.lineage_kind in ('CORRECTION', 'REVERSAL', 'SUPERSESSION')
      and existing.id <> new.id
  ) then
    raise exception using
      errcode = '23514',
      message = 'An original behavioral event can have only one terminal correction, reversal, or supersession.';
  end if;
  return new;
end;
$$;

create trigger measurement_event_lineage_semantics
before insert on public.measurement_events
for each row execute function paid_ads_canary_private.enforce_event_lineage_semantics();

create function paid_ads_canary_private.enforce_financial_lineage_semantics()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target public.measurement_financial_entries%rowtype;
begin
  if new.lineage_kind = 'ORIGINAL' then
    return new;
  end if;
  select target.* into v_target
  from public.measurement_financial_entries target
  where target.id = new.lineage_target_id
    and target.tenant_id = new.tenant_id
    and target.business_id = new.business_id
  for update;
  if not found
     or v_target.lineage_kind <> 'ORIGINAL'
     or v_target.occurred_at > new.occurred_at
     or v_target.currency is distinct from new.currency then
    raise exception using
      errcode = '23514',
      message = 'Financial lineage must target an earlier original entry in the same currency.';
  end if;
  if new.entry_kind in ('REFUND', 'CREDIT', 'CHARGEBACK') then
    if v_target.entry_kind <> 'REVENUE'
       or new.lineage_kind not in ('REFUND', 'REVERSAL', 'CORRECTION') then
      raise exception using
        errcode = '23514',
        message = 'Refund-like financial entries must adjust an original revenue entry with typed adjustment lineage.';
    end if;
    return new;
  end if;
  if new.lineage_kind = 'REFUND'
     or v_target.entry_kind is distinct from new.entry_kind
     or (new.lineage_kind = 'REVERSAL' and new.amount_minor is distinct from v_target.amount_minor) then
    raise exception using
      errcode = '23514',
      message = 'Financial corrections and reversals must preserve entry kind; full reversals must preserve amount.';
  end if;
  if exists (
    select 1
    from public.measurement_financial_entries existing
    where existing.tenant_id = new.tenant_id
      and existing.business_id = new.business_id
      and existing.lineage_target_id = v_target.id
      and existing.entry_kind not in ('REFUND', 'CREDIT', 'CHARGEBACK')
      and existing.lineage_kind in ('CORRECTION', 'REVERSAL', 'SUPERSESSION')
      and existing.id <> new.id
  ) then
    raise exception using
      errcode = '23514',
      message = 'An original financial entry can have only one terminal correction, reversal, or supersession.';
  end if;
  return new;
end;
$$;

create trigger measurement_financial_lineage_semantics
before insert on public.measurement_financial_entries
for each row execute function paid_ads_canary_private.enforce_financial_lineage_semantics();

alter table public.measurement_quality_assessments
  add column refund_observation_horizon_days integer,
  add column refund_observed_through timestamptz,
  add column refund_lineage_complete boolean;

alter table public.measurement_quality_assessments
  add constraint measurement_quality_refund_maturity check (
    (refund_observation_horizon_days is null
      or refund_observation_horizon_days between 1 and 730)
    and (refund_observed_through is null
      or refund_observed_through <= evaluated_at + interval '1 minute')
  );

create function paid_ads_canary_private.enforce_refund_maturity_quality()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_economic_definition_count integer;
  v_invalid_horizon_count integer;
  v_horizon_days integer;
  v_horizon_through timestamptz;
  v_observed_through timestamptz;
  v_lineage_complete boolean;
  v_watermarks_complete boolean;
  v_refund_incomplete boolean;
begin
  select
    count(*)::integer,
    count(*) filter (
      where not case
        when coalesce(definition.definition_payload ->> 'refund_observation_horizon_days', '')
          ~ '^[1-9][0-9]{0,2}$'
        then (definition.definition_payload ->> 'refund_observation_horizon_days')::integer <= 730
        else false
      end
    )::integer,
    max(
      case
        when coalesce(definition.definition_payload ->> 'refund_observation_horizon_days', '')
          ~ '^[1-9][0-9]{0,2}$'
        then case
          when (definition.definition_payload ->> 'refund_observation_horizon_days')::integer <= 730
          then (definition.definition_payload ->> 'refund_observation_horizon_days')::integer
        end
      end
    )
  into v_economic_definition_count, v_invalid_horizon_count, v_horizon_days
  from public.measurement_metric_definitions definition
  where definition.tenant_id = new.tenant_id
    and definition.business_id = new.business_id
    and definition.status = 'APPROVED'
    and definition.kind in ('REFUND_RATE', 'CONTRIBUTION_MARGIN', 'LTV', 'PAYBACK_PERIOD')
    and definition.effective_from < new.window_to
    and (definition.effective_until is null or definition.effective_until > new.window_from);

  v_horizon_through := case
    when v_horizon_days is null then null
    else new.window_to + pg_catalog.make_interval(days => v_horizon_days)
  end;

  select min(latest.received_through)
  into v_observed_through
  from (
    select distinct on (watermark.source_provider, watermark.source_identity)
      watermark.source_provider,
      watermark.source_identity,
      watermark.received_through
    from public.measurement_source_watermarks watermark
    join (
      select distinct entry.source_provider, entry.source_identity
      from public.measurement_financial_entries entry
      where entry.tenant_id = new.tenant_id
        and entry.business_id = new.business_id
        and entry.occurred_at >= new.window_from
        and entry.occurred_at < new.window_to
    ) source
      on source.source_provider = watermark.source_provider
     and source.source_identity = watermark.source_identity
    where watermark.tenant_id = new.tenant_id
      and watermark.business_id = new.business_id
    order by watermark.source_provider, watermark.source_identity,
      watermark.captured_at desc, watermark.created_at desc, watermark.id desc
  ) latest;

  -- A provider watermark may describe a future source window, but a quality
  -- assessment can only claim evidence observed by its own evaluation time.
  v_observed_through := least(v_observed_through, new.evaluated_at);

  select not exists (
    select 1
    from (
      select distinct entry.source_provider, entry.source_identity
      from public.measurement_financial_entries entry
      where entry.tenant_id = new.tenant_id
        and entry.business_id = new.business_id
        and entry.occurred_at >= new.window_from
        and entry.occurred_at < new.window_to
    ) source
    where not coalesce((
      select watermark.source_status = 'COMPLETE'
        and watermark.source_health = 'HEALTHY'
        and pg_catalog.jsonb_array_length(watermark.known_gaps) = 0
        and watermark.occurred_through >= v_horizon_through
        and watermark.received_through >= v_horizon_through
      from public.measurement_source_watermarks watermark
      where watermark.tenant_id = new.tenant_id
        and watermark.business_id = new.business_id
        and watermark.source_provider = source.source_provider
        and watermark.source_identity = source.source_identity
      order by watermark.captured_at desc, watermark.created_at desc, watermark.id desc
      limit 1
    ), false)
  ) into v_watermarks_complete;

  select not exists (
    select 1
    from public.measurement_financial_entries adjustment
    left join public.measurement_financial_entries target
      on target.id = adjustment.lineage_target_id
     and target.tenant_id = adjustment.tenant_id
     and target.business_id = adjustment.business_id
    where adjustment.tenant_id = new.tenant_id
      and adjustment.business_id = new.business_id
      and adjustment.entry_kind in ('REFUND', 'CREDIT', 'CHARGEBACK')
      and (
        adjustment.lineage_target_id is null
        or target.id is null
        or target.entry_kind <> 'REVENUE'
        or target.currency is distinct from adjustment.currency
      )
      and (
        adjustment.occurred_at >= new.window_from
        and adjustment.occurred_at < new.window_to
        or target.occurred_at >= new.window_from
        and target.occurred_at < new.window_to
      )
  ) into v_lineage_complete;

  v_refund_incomplete := v_economic_definition_count > 0 and (
    v_invalid_horizon_count > 0
    or v_horizon_days is null
    or v_horizon_through > new.evaluated_at
    or v_observed_through is null
    or v_observed_through < v_horizon_through
    or not v_watermarks_complete
    or not v_lineage_complete
  );

  new.refund_observation_horizon_days := v_horizon_days;
  new.refund_observed_through := v_observed_through;
  new.refund_lineage_complete := v_lineage_complete;
  if v_refund_incomplete then
    if not exists (
      select 1
      from pg_catalog.jsonb_array_elements(new.issues) issue(value)
      where issue.value ->> 'code' = 'REFUND_INCOMPLETE'
    ) then
      new.issues := new.issues || pg_catalog.jsonb_build_array(
        pg_catalog.jsonb_build_object(
          'code', 'REFUND_INCOMPLETE',
          'severity', 'ERROR',
          'horizonDays', v_horizon_days,
          'horizonThrough', v_horizon_through,
          'observedThrough', v_observed_through,
          'lineageComplete', v_lineage_complete,
          'watermarksComplete', v_watermarks_complete,
          'affectedUses', pg_catalog.jsonb_build_array(
            'CONTRIBUTION_MARGIN_ANALYSIS', 'UNIT_ECONOMICS',
            'EXPERIMENT_ANALYSIS', 'GROWTH_DIAGNOSIS', 'PERIOD_COMPARISON'
          )
        )
      );
    end if;
    new.use_eligibility := new.use_eligibility || pg_catalog.jsonb_build_object(
      'CONTRIBUTION_MARGIN_ANALYSIS', 'BLOCKED',
      'UNIT_ECONOMICS', 'BLOCKED',
      'EXPERIMENT_ANALYSIS', 'BLOCKED',
      'GROWTH_DIAGNOSIS', 'BLOCKED',
      'PERIOD_COMPARISON', 'BLOCKED'
    );
    if new.status = 'PASS' then new.status := 'PARTIAL'; end if;
    if new.comparability = 'COMPARABLE' then new.comparability := 'PARTIAL'; end if;
  end if;
  new.input_hash := public.measurement_sha256(pg_catalog.jsonb_build_object(
    'baseInputHash', new.input_hash,
    'refundMaturity', pg_catalog.jsonb_build_object(
      'horizonDays', v_horizon_days,
      'horizonThrough', v_horizon_through,
      'observedThrough', v_observed_through,
      'lineageComplete', v_lineage_complete,
      'watermarksComplete', v_watermarks_complete,
      'incomplete', v_refund_incomplete
    )
  )::text);
  return new;
end;
$$;

create trigger measurement_quality_refund_maturity
before insert on public.measurement_quality_assessments
for each row execute function paid_ads_canary_private.enforce_refund_maturity_quality();

create function paid_ads_canary_private.enforce_aggregate_event_quality()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_aggregate_event_present boolean;
begin
  select exists (
    select 1
    from public.measurement_events event
    where event.tenant_id = new.tenant_id
      and event.business_id = new.business_id
      and event.occurred_at >= new.window_from
      and event.occurred_at < new.window_to
      and paid_ads_canary_private.measurement_event_is_provider_aggregate(
        event.event_name,
        event.properties,
        event.metadata
      )
  ) into v_aggregate_event_present;

  if v_aggregate_event_present then
    if not exists (
      select 1
      from pg_catalog.jsonb_array_elements(new.issues) issue(value)
      where issue.value ->> 'code' = 'AGGREGATED_EVENT_GRAIN_UNSAFE'
    ) then
      new.issues := new.issues || pg_catalog.jsonb_build_array(
        pg_catalog.jsonb_build_object(
          'code', 'AGGREGATED_EVENT_GRAIN_UNSAFE',
          'severity', 'ERROR',
          'affectedUses', pg_catalog.jsonb_build_array(
            'ACTIVATION_ANALYSIS', 'FUNNEL_ANALYSIS', 'RETENTION_ANALYSIS',
            'EXPERIMENT_ANALYSIS', 'GROWTH_DIAGNOSIS'
          )
        )
      );
    end if;
    new.use_eligibility := new.use_eligibility || pg_catalog.jsonb_build_object(
      'ACTIVATION_ANALYSIS', 'BLOCKED',
      'FUNNEL_ANALYSIS', 'BLOCKED',
      'RETENTION_ANALYSIS', 'BLOCKED',
      'EXPERIMENT_ANALYSIS', 'BLOCKED',
      'GROWTH_DIAGNOSIS', 'BLOCKED'
    );
    if new.status = 'PASS' then new.status := 'PARTIAL'; end if;
    if new.comparability = 'COMPARABLE' then new.comparability := 'PARTIAL'; end if;
    new.input_hash := public.measurement_sha256(pg_catalog.jsonb_build_object(
      'baseInputHash', new.input_hash,
      'aggregateEventBlocked', true
    )::text);
  end if;
  return new;
end;
$$;

create trigger measurement_quality_aggregate_event_guard
before insert on public.measurement_quality_assessments
for each row execute function paid_ads_canary_private.enforce_aggregate_event_quality();

create function paid_ads_canary_private.reject_unauthoritative_paid_canary_result()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.paid_ads_canaries canary
    where canary.tenant_id = new.tenant_id
      and canary.business_id = new.business_id
      and canary.ledger_experiment_id = new.experiment_id
  ) then
    raise exception using
      errcode = '42501',
      message = 'Paid-canary results require a canonical Measurement-derived outcome adapter.';
  end if;
  return new;
end;
$$;

create trigger experiment_ledger_paid_canary_result_guard
before insert on public.experiment_ledger_results
for each row execute function paid_ads_canary_private.reject_unauthoritative_paid_canary_result();

do $$
begin
  if exists (
    select 1
    from public.measurement_metric_definitions definition
    where definition.status = 'APPROVED'
      and (
        not paid_ads_canary_private.measurement_count_grain_is_safe(
          definition.kind, definition.event_names, definition.financial_entry_kinds
        )
        or (
          definition.kind in ('ACTIVATION', 'QUALIFIED_LEAD', 'PURCHASE')
          and pg_catalog.jsonb_array_length(definition.event_names) = 1
          and not exists (
            select 1
            from public.measurement_event_definitions event_definition
            where event_definition.tenant_id = definition.tenant_id
              and event_definition.business_id = definition.business_id
              and event_definition.canonical_event_name = definition.event_names ->> 0
              and event_definition.status = 'APPROVED'
              and event_definition.effective_from <= definition.effective_from
              and (
                event_definition.effective_until is null
                or event_definition.effective_until > definition.effective_from
              )
          )
        )
      )
  ) then
    raise exception using errcode = '23514', message = 'Existing approved count metric has an unsafe source grain.';
  end if;
  if exists (
    select 1
    from public.measurement_financial_entries adjustment
    left join public.measurement_financial_entries target
      on target.id = adjustment.lineage_target_id
     and target.tenant_id = adjustment.tenant_id
     and target.business_id = adjustment.business_id
    where adjustment.entry_kind in ('REFUND', 'CREDIT', 'CHARGEBACK')
      and (
        target.id is null
        or target.entry_kind <> 'REVENUE'
        or target.occurred_at > adjustment.occurred_at
        or target.currency is distinct from adjustment.currency
      )
  ) then
    raise exception using errcode = '23514', message = 'Existing refund-like entry has unsafe lineage.';
  end if;
  if exists (
    select 1
    from public.measurement_financial_entries target
    join public.measurement_financial_entries adjustment
      on adjustment.lineage_target_id = target.id
     and adjustment.tenant_id = target.tenant_id
     and adjustment.business_id = target.business_id
     and adjustment.entry_kind in ('REFUND', 'CREDIT', 'CHARGEBACK')
    where target.entry_kind = 'REVENUE'
    group by target.id, target.amount_minor
    having sum(adjustment.amount_minor) > target.amount_minor
  ) then
    raise exception using errcode = '23514', message = 'Existing cumulative refund-like adjustments exceed their revenue.';
  end if;
  if exists (
    select 1
    from public.measurement_events adjustment
    left join public.measurement_events target
      on target.id = adjustment.lineage_target_id
     and target.tenant_id = adjustment.tenant_id
     and target.business_id = adjustment.business_id
    where adjustment.lineage_kind <> 'ORIGINAL'
      and (
        adjustment.lineage_kind = 'REFUND'
        or target.id is null
        or target.lineage_kind <> 'ORIGINAL'
        or target.occurred_at > adjustment.occurred_at
        or target.event_name is distinct from adjustment.event_name
        or target.event_definition_id is distinct from adjustment.event_definition_id
        or target.event_definition_version is distinct from adjustment.event_definition_version
      )
  ) then
    raise exception using errcode = '23514', message = 'Existing behavioral-event lineage is unsafe.';
  end if;
  if exists (
    select 1
    from public.measurement_financial_entries adjustment
    left join public.measurement_financial_entries target
      on target.id = adjustment.lineage_target_id
     and target.tenant_id = adjustment.tenant_id
     and target.business_id = adjustment.business_id
    where adjustment.lineage_kind <> 'ORIGINAL'
      and (
        target.id is null
        or target.lineage_kind <> 'ORIGINAL'
        or target.occurred_at > adjustment.occurred_at
        or target.currency is distinct from adjustment.currency
        or (
          adjustment.entry_kind not in ('REFUND', 'CREDIT', 'CHARGEBACK')
          and (
            adjustment.lineage_kind = 'REFUND'
            or adjustment.entry_kind is distinct from target.entry_kind
            or (
              adjustment.lineage_kind = 'REVERSAL'
              and adjustment.amount_minor is distinct from target.amount_minor
            )
          )
        )
      )
  ) then
    raise exception using errcode = '23514', message = 'Existing financial lineage is unsafe.';
  end if;
  if exists (
    select 1
    from public.measurement_events adjustment
    where adjustment.lineage_kind in ('CORRECTION', 'REVERSAL', 'SUPERSESSION')
    group by adjustment.tenant_id, adjustment.business_id, adjustment.lineage_target_id
    having count(*) > 1
  ) or exists (
    select 1
    from public.measurement_financial_entries adjustment
    where adjustment.entry_kind not in ('REFUND', 'CREDIT', 'CHARGEBACK')
      and adjustment.lineage_kind in ('CORRECTION', 'REVERSAL', 'SUPERSESSION')
    group by adjustment.tenant_id, adjustment.business_id, adjustment.lineage_target_id
    having count(*) > 1
  ) then
    raise exception using errcode = '23514', message = 'Existing measurement lineage has multiple terminal replacements.';
  end if;
end;
$$;

create function paid_ads_canary_private.measurement_snapshot_has_safe_canary_grain(
  p_snapshot_id uuid,
  p_tenant_id uuid,
  p_business_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.measurement_snapshots snapshot
    where snapshot.id = p_snapshot_id
      and snapshot.tenant_id = p_tenant_id
      and snapshot.business_id = p_business_id
      and snapshot.window_to <= snapshot.effective_at
      and snapshot.effective_at <= now() + interval '1 minute'
      and pg_catalog.jsonb_array_length(snapshot.behavioral_events) > 0
      and pg_catalog.jsonb_array_length(snapshot.financial_entries) > 0
      and pg_catalog.jsonb_array_length(snapshot.definition_refs) > 0
      and pg_catalog.jsonb_array_length(snapshot.event_definition_refs) > 0
      and pg_catalog.jsonb_array_length(snapshot.watermark_refs) > 0
      and pg_catalog.jsonb_array_length(snapshot.coverage_refs) > 0
      and (
        select count(*)
        from public.measurement_snapshot_records record
        where record.snapshot_id = snapshot.id and record.record_kind = 'BEHAVIORAL_EVENT'
      ) = pg_catalog.jsonb_array_length(snapshot.behavioral_events)
      and (
        select count(*)
        from public.measurement_snapshot_records record
        where record.snapshot_id = snapshot.id and record.record_kind = 'FINANCIAL_ENTRY'
      ) = pg_catalog.jsonb_array_length(snapshot.financial_entries)
      and (
        select count(*)
        from public.measurement_snapshot_records record
        where record.snapshot_id = snapshot.id and record.record_kind = 'METRIC_DEFINITION'
      ) = pg_catalog.jsonb_array_length(snapshot.definition_refs)
      and (
        select count(*)
        from public.measurement_snapshot_records record
        where record.snapshot_id = snapshot.id and record.record_kind = 'EVENT_DEFINITION'
      ) = pg_catalog.jsonb_array_length(snapshot.event_definition_refs)
      and (
        select count(*)
        from public.measurement_snapshot_records record
        where record.snapshot_id = snapshot.id and record.record_kind = 'SOURCE_WATERMARK'
      ) = pg_catalog.jsonb_array_length(snapshot.watermark_refs)
      and (
        select count(*)
        from public.measurement_snapshot_records record
        where record.snapshot_id = snapshot.id and record.record_kind = 'FINANCIAL_COVERAGE'
      ) = pg_catalog.jsonb_array_length(snapshot.coverage_refs)
      and (
        select count(*)
        from public.measurement_snapshot_records record
        where record.snapshot_id = snapshot.id and record.record_kind = 'QUALITY_ASSESSMENT'
      ) = 1
      and not exists (
        select 1
        from public.measurement_snapshot_records record
        where record.snapshot_id = snapshot.id
          and (
            record.record_kind = 'BEHAVIORAL_EVENT'
            and not exists (
              select 1 from pg_catalog.jsonb_array_elements(snapshot.behavioral_events) item(value)
              where item.value ->> 'id' = record.record_id::text
                and item.value ->> 'hash' = record.record_hash
            )
            or record.record_kind = 'FINANCIAL_ENTRY'
            and not exists (
              select 1 from pg_catalog.jsonb_array_elements(snapshot.financial_entries) item(value)
              where item.value ->> 'id' = record.record_id::text
                and item.value ->> 'hash' = record.record_hash
            )
            or record.record_kind = 'METRIC_DEFINITION'
            and not exists (
              select 1 from pg_catalog.jsonb_array_elements(snapshot.definition_refs) item(value)
              where item.value ->> 'id' = record.record_id::text
                and (item.value ->> 'version')::integer = record.record_version
                and item.value ->> 'hash' = record.record_hash
            )
            or record.record_kind = 'EVENT_DEFINITION'
            and not exists (
              select 1 from pg_catalog.jsonb_array_elements(snapshot.event_definition_refs) item(value)
              where item.value ->> 'id' = record.record_id::text
                and (item.value ->> 'version')::integer = record.record_version
                and item.value ->> 'hash' = record.record_hash
            )
            or record.record_kind = 'SOURCE_WATERMARK'
            and not exists (
              select 1 from pg_catalog.jsonb_array_elements(snapshot.watermark_refs) item(value)
              where item.value ->> 'id' = record.record_id::text
                and item.value ->> 'hash' = record.record_hash
            )
            or record.record_kind = 'FINANCIAL_COVERAGE'
            and not exists (
              select 1 from pg_catalog.jsonb_array_elements(snapshot.coverage_refs) item(value)
              where item.value ->> 'id' = record.record_id::text
                and item.value ->> 'hash' = record.record_hash
            )
          )
      )
      and not exists (
        select 1
        from public.measurement_snapshot_records record
        left join public.measurement_metric_definitions definition
          on definition.id = record.record_id
         and definition.tenant_id = snapshot.tenant_id
         and definition.business_id = snapshot.business_id
         and definition.version = record.record_version
         and definition.status = 'APPROVED'
        where record.snapshot_id = snapshot.id
          and record.record_kind = 'METRIC_DEFINITION'
          and (
            definition.id is null
            or record.record_hash is distinct from
              public.measurement_sha256(pg_catalog.to_jsonb(definition)::text)
            or not paid_ads_canary_private.measurement_count_grain_is_safe(
              definition.kind, definition.event_names, definition.financial_entry_kinds
            )
          )
      )
      and not exists (
        select 1
        from public.measurement_metric_definitions definition
        where definition.tenant_id = snapshot.tenant_id
          and definition.business_id = snapshot.business_id
          and definition.status = 'APPROVED'
          and definition.effective_from < snapshot.window_to
          and (definition.effective_until is null or definition.effective_until > snapshot.window_from)
          and not exists (
            select 1
            from public.measurement_snapshot_records record
            where record.snapshot_id = snapshot.id
              and record.record_kind = 'METRIC_DEFINITION'
              and record.record_id = definition.id
              and record.record_version = definition.version
          )
      )
      and not exists (
        select 1
        from public.measurement_snapshot_records record
        left join public.measurement_event_definitions definition
          on definition.id = record.record_id
         and definition.tenant_id = snapshot.tenant_id
         and definition.business_id = snapshot.business_id
         and definition.version = record.record_version
         and definition.status = 'APPROVED'
        where record.snapshot_id = snapshot.id
          and record.record_kind = 'EVENT_DEFINITION'
          and (
            definition.id is null
            or record.record_hash is distinct from
              public.measurement_sha256(pg_catalog.to_jsonb(definition)::text)
          )
      )
      and not exists (
        select 1
        from public.measurement_event_definitions definition
        where definition.tenant_id = snapshot.tenant_id
          and definition.business_id = snapshot.business_id
          and exists (
            select 1
            from public.measurement_events event
            where event.tenant_id = snapshot.tenant_id
              and event.business_id = snapshot.business_id
              and event.event_definition_id = definition.id
              and event.event_definition_version = definition.version
              and event.occurred_at >= snapshot.window_from
              and event.occurred_at < snapshot.window_to
          )
          and not exists (
            select 1
            from public.measurement_snapshot_records record
            where record.snapshot_id = snapshot.id
              and record.record_kind = 'EVENT_DEFINITION'
              and record.record_id = definition.id
              and record.record_version = definition.version
          )
      )
      and not exists (
        select 1
        from public.measurement_snapshot_records record
        left join public.measurement_events event
          on event.id = record.record_id
         and event.tenant_id = snapshot.tenant_id
         and event.business_id = snapshot.business_id
        left join public.measurement_event_definitions definition
          on definition.id = event.event_definition_id
         and definition.tenant_id = event.tenant_id
         and definition.business_id = event.business_id
         and definition.version = event.event_definition_version
         and definition.status = 'APPROVED'
        where record.snapshot_id = snapshot.id
          and record.record_kind = 'BEHAVIORAL_EVENT'
          and (
            event.id is null
            or definition.id is null
            or record.record_hash is distinct from
              public.measurement_sha256(pg_catalog.to_jsonb(event)::text)
            or event.occurred_at < snapshot.window_from
            or event.occurred_at >= snapshot.window_to
            or event.received_at > snapshot.effective_at
            or event.duplicate_status not in ('UNIQUE', 'CANONICAL')
            or (
              event.lineage_kind <> 'ORIGINAL'
              and not exists (
                select 1
                from public.measurement_snapshot_records target
                where target.snapshot_id = snapshot.id
                  and target.record_kind = 'BEHAVIORAL_EVENT'
                  and target.record_id = event.lineage_target_id
              )
            )
          )
      )
      and not exists (
        select 1
        from public.measurement_events event
        where event.tenant_id = snapshot.tenant_id
          and event.business_id = snapshot.business_id
          and event.occurred_at >= snapshot.window_from
          and event.occurred_at < snapshot.window_to
          and not exists (
            select 1
            from public.measurement_snapshot_records record
            where record.snapshot_id = snapshot.id
              and record.record_kind = 'BEHAVIORAL_EVENT'
              and record.record_id = event.id
          )
      )
      and not exists (
        select 1
        from public.measurement_snapshot_records record
        left join public.measurement_financial_entries entry
          on entry.id = record.record_id
         and entry.tenant_id = snapshot.tenant_id
         and entry.business_id = snapshot.business_id
        where record.snapshot_id = snapshot.id
          and record.record_kind = 'FINANCIAL_ENTRY'
          and (
            entry.id is null
            or record.record_hash is distinct from
              public.measurement_sha256(pg_catalog.to_jsonb(entry)::text)
            or entry.occurred_at < snapshot.window_from
            or entry.occurred_at >= snapshot.window_to
            or entry.received_at > snapshot.effective_at
            or entry.duplicate_status not in ('UNIQUE', 'CANONICAL')
            or (
              entry.lineage_kind <> 'ORIGINAL'
              and not exists (
                select 1
                from public.measurement_snapshot_records target
                where target.snapshot_id = snapshot.id
                  and target.record_kind = 'FINANCIAL_ENTRY'
                  and target.record_id = entry.lineage_target_id
              )
            )
          )
      )
      and not exists (
        select 1
        from public.measurement_financial_entries entry
        where entry.tenant_id = snapshot.tenant_id
          and entry.business_id = snapshot.business_id
          and entry.occurred_at >= snapshot.window_from
          and entry.occurred_at < snapshot.window_to
          and not exists (
            select 1
            from public.measurement_snapshot_records record
            where record.snapshot_id = snapshot.id
              and record.record_kind = 'FINANCIAL_ENTRY'
              and record.record_id = entry.id
          )
      )
      and not exists (
        select 1
        from public.measurement_snapshot_records target_record
        join public.measurement_financial_entries target
          on target.id = target_record.record_id
         and target.tenant_id = snapshot.tenant_id
         and target.business_id = snapshot.business_id
        join public.measurement_financial_entries adjustment
          on adjustment.lineage_target_id = target.id
         and adjustment.tenant_id = target.tenant_id
         and adjustment.business_id = target.business_id
        where target_record.snapshot_id = snapshot.id
          and target_record.record_kind = 'FINANCIAL_ENTRY'
          and target.entry_kind = 'REVENUE'
          and (
            adjustment.entry_kind in ('REFUND', 'CREDIT', 'CHARGEBACK')
            or adjustment.lineage_kind in ('CORRECTION', 'REVERSAL', 'SUPERSESSION')
          )
          and not exists (
            select 1
            from public.measurement_snapshot_records adjustment_record
            where adjustment_record.snapshot_id = snapshot.id
              and adjustment_record.record_kind = 'FINANCIAL_ENTRY'
              and adjustment_record.record_id = adjustment.id
          )
      )
      and not exists (
        select 1
        from public.measurement_snapshot_records record
        left join public.measurement_source_watermarks watermark
          on watermark.id = record.record_id
         and watermark.tenant_id = snapshot.tenant_id
         and watermark.business_id = snapshot.business_id
        where record.snapshot_id = snapshot.id
          and record.record_kind = 'SOURCE_WATERMARK'
          and (
            watermark.id is null
            or record.record_hash is distinct from
              public.measurement_sha256(pg_catalog.to_jsonb(watermark)::text)
            or watermark.captured_at > snapshot.effective_at
          )
      )
      and not exists (
        select 1
        from (
          select watermark.*,
            pg_catalog.row_number() over (
              partition by watermark.source_provider, watermark.source_identity
              order by watermark.captured_at desc, watermark.id desc
            ) as recency_rank
          from public.measurement_snapshot_records record
          join public.measurement_source_watermarks watermark
            on watermark.id = record.record_id
           and watermark.tenant_id = snapshot.tenant_id
           and watermark.business_id = snapshot.business_id
          where record.snapshot_id = snapshot.id
            and record.record_kind = 'SOURCE_WATERMARK'
        ) latest_watermark
        where latest_watermark.recency_rank = 1
          and (
            latest_watermark.source_status <> 'COMPLETE'
            or latest_watermark.source_health <> 'HEALTHY'
            or pg_catalog.jsonb_array_length(latest_watermark.known_gaps) <> 0
            or latest_watermark.occurred_through < snapshot.window_to
            or latest_watermark.received_through < snapshot.window_to
            or latest_watermark.captured_at < snapshot.window_to
            or latest_watermark.last_successful_import is null
            or latest_watermark.last_successful_import > latest_watermark.captured_at
            or exists (
              select 1
              from public.measurement_source_watermarks newer_watermark
              where newer_watermark.tenant_id = snapshot.tenant_id
                and newer_watermark.business_id = snapshot.business_id
                and newer_watermark.source_provider = latest_watermark.source_provider
                and newer_watermark.source_identity = latest_watermark.source_identity
                and newer_watermark.captured_at <= snapshot.effective_at
                and (
                  newer_watermark.captured_at > latest_watermark.captured_at
                  or (
                    newer_watermark.captured_at = latest_watermark.captured_at
                    and newer_watermark.id > latest_watermark.id
                  )
                )
            )
          )
      )
      and not exists (
        select 1
        from public.measurement_snapshot_records record
        left join public.measurement_financial_coverage coverage
          on coverage.id = record.record_id
         and coverage.tenant_id = snapshot.tenant_id
         and coverage.business_id = snapshot.business_id
        where record.snapshot_id = snapshot.id
          and record.record_kind = 'FINANCIAL_COVERAGE'
          and (
            coverage.id is null
            or record.record_hash is distinct from
              public.measurement_sha256(pg_catalog.to_jsonb(coverage)::text)
            or coverage.evaluated_at > snapshot.effective_at
          )
      )
      and not exists (
        select 1
        from (
          select coverage.*,
            pg_catalog.row_number() over (
              partition by coverage.reporting_currency,
                coverage.metric_definition_id,
                coverage.metric_definition_version
              order by coverage.evaluated_at desc, coverage.id desc
            ) as recency_rank
          from public.measurement_snapshot_records record
          join public.measurement_financial_coverage coverage
            on coverage.id = record.record_id
           and coverage.tenant_id = snapshot.tenant_id
           and coverage.business_id = snapshot.business_id
          where record.snapshot_id = snapshot.id
            and record.record_kind = 'FINANCIAL_COVERAGE'
        ) latest_coverage
        where latest_coverage.recency_rank = 1
          and (
            latest_coverage.status <> 'COMPLETE'
            or pg_catalog.jsonb_array_length(latest_coverage.missing_cost_categories) <> 0
            or exists (
              select 1
              from public.measurement_financial_coverage newer_coverage
              where newer_coverage.tenant_id = snapshot.tenant_id
                and newer_coverage.business_id = snapshot.business_id
                and newer_coverage.reporting_currency = latest_coverage.reporting_currency
                and newer_coverage.metric_definition_id =
                  latest_coverage.metric_definition_id
                and newer_coverage.metric_definition_version =
                  latest_coverage.metric_definition_version
                and newer_coverage.evaluated_at <= snapshot.effective_at
                and (
                  newer_coverage.evaluated_at > latest_coverage.evaluated_at
                  or (
                    newer_coverage.evaluated_at = latest_coverage.evaluated_at
                    and newer_coverage.id > latest_coverage.id
                  )
                )
            )
          )
      )
      and not exists (
        select 1
        from public.measurement_snapshot_records record
        join public.measurement_events event
          on event.id = record.record_id
         and event.tenant_id = snapshot.tenant_id
         and event.business_id = snapshot.business_id
        where record.snapshot_id = snapshot.id
          and record.record_kind = 'BEHAVIORAL_EVENT'
          and paid_ads_canary_private.measurement_event_is_provider_aggregate(
            event.event_name,
            event.properties,
            event.metadata
          )
      )
      and pg_catalog.jsonb_array_length(snapshot.attribution_refs) = 0
      and not exists (
        select 1
        from public.measurement_snapshot_records record
        where record.snapshot_id = snapshot.id
          and record.record_kind = 'ATTRIBUTION_CLAIM'
      )
      and exists (
        select 1
        from public.measurement_quality_assessments quality
        join public.measurement_snapshot_records quality_record
          on quality_record.snapshot_id = snapshot.id
         and quality_record.record_kind = 'QUALITY_ASSESSMENT'
         and quality_record.record_id = quality.id
        where quality.id = snapshot.quality_assessment_id
          and quality.tenant_id = snapshot.tenant_id
          and quality.business_id = snapshot.business_id
          and quality.status = 'PASS'
          and quality.comparability = 'COMPARABLE'
          and quality.refund_observation_horizon_days between 1 and 730
          and quality.refund_lineage_complete
          and quality.evaluated_at >= snapshot.window_to + pg_catalog.make_interval(
            days => quality.refund_observation_horizon_days
          )
          and quality.refund_observed_through >= snapshot.window_to + pg_catalog.make_interval(
            days => quality.refund_observation_horizon_days
          )
          and not exists (
            select 1
            from pg_catalog.jsonb_array_elements(quality.issues) issue(value)
            where issue.value ->> 'code' = 'REFUND_INCOMPLETE'
          )
          and quality.window_from <= snapshot.window_from
          and quality.window_to >= snapshot.window_to
          and quality.evaluated_at <= snapshot.effective_at
          and quality_record.record_hash =
            public.measurement_sha256(pg_catalog.to_jsonb(quality)::text)
          and not exists (
            select 1
            from public.measurement_snapshot_records record
            left join public.measurement_events event
              on record.record_kind = 'BEHAVIORAL_EVENT' and event.id = record.record_id
            left join public.measurement_financial_entries entry
              on record.record_kind = 'FINANCIAL_ENTRY' and entry.id = record.record_id
            left join public.measurement_event_definitions event_definition
              on record.record_kind = 'EVENT_DEFINITION'
             and event_definition.id = record.record_id
            left join public.measurement_metric_definitions metric_definition
              on record.record_kind = 'METRIC_DEFINITION'
             and metric_definition.id = record.record_id
            left join public.measurement_source_watermarks watermark
              on record.record_kind = 'SOURCE_WATERMARK' and watermark.id = record.record_id
            left join public.measurement_financial_coverage coverage
              on record.record_kind = 'FINANCIAL_COVERAGE' and coverage.id = record.record_id
            where record.snapshot_id = snapshot.id
              and (
                coalesce(event.received_at, '-infinity'::timestamptz) > quality.evaluated_at
                or coalesce(event.created_at, '-infinity'::timestamptz) > quality.evaluated_at
                or coalesce(entry.received_at, '-infinity'::timestamptz) > quality.evaluated_at
                or coalesce(entry.created_at, '-infinity'::timestamptz) > quality.evaluated_at
                or coalesce(event_definition.updated_at, '-infinity'::timestamptz) > quality.evaluated_at
                or coalesce(metric_definition.updated_at, '-infinity'::timestamptz) > quality.evaluated_at
                or coalesce(watermark.captured_at, '-infinity'::timestamptz) > quality.evaluated_at
                or coalesce(watermark.created_at, '-infinity'::timestamptz) > quality.evaluated_at
                or coalesce(coverage.evaluated_at, '-infinity'::timestamptz) > quality.evaluated_at
                or coalesce(coverage.created_at, '-infinity'::timestamptz) > quality.evaluated_at
              )
          )
      )
      and (
        select count(distinct source.source_provider)
        from (
          select event.source_provider
          from public.measurement_snapshot_records record
          join public.measurement_events event on event.id = record.record_id
          where record.snapshot_id = snapshot.id and record.record_kind = 'BEHAVIORAL_EVENT'
          union
          select entry.source_provider
          from public.measurement_snapshot_records record
          join public.measurement_financial_entries entry on entry.id = record.record_id
          where record.snapshot_id = snapshot.id and record.record_kind = 'FINANCIAL_ENTRY'
        ) source
      ) >= 2
      and not exists (
        select 1
        from (
          select event.source_provider, event.source_identity
          from public.measurement_snapshot_records record
          join public.measurement_events event on event.id = record.record_id
          where record.snapshot_id = snapshot.id and record.record_kind = 'BEHAVIORAL_EVENT'
          union
          select entry.source_provider, entry.source_identity
          from public.measurement_snapshot_records record
          join public.measurement_financial_entries entry on entry.id = record.record_id
          where record.snapshot_id = snapshot.id and record.record_kind = 'FINANCIAL_ENTRY'
        ) source
        where not exists (
          select 1
          from public.measurement_snapshot_records record
          join public.measurement_source_watermarks watermark on watermark.id = record.record_id
          where record.snapshot_id = snapshot.id
            and record.record_kind = 'SOURCE_WATERMARK'
            and watermark.source_provider = source.source_provider
            and watermark.source_identity = source.source_identity
        )
      )
      and not exists (
        select 1
        from (
          select distinct entry.source_provider, entry.source_identity
          from public.measurement_snapshot_records entry_record
          join public.measurement_financial_entries entry
            on entry.id = entry_record.record_id
           and entry.tenant_id = snapshot.tenant_id
           and entry.business_id = snapshot.business_id
          where entry_record.snapshot_id = snapshot.id
            and entry_record.record_kind = 'FINANCIAL_ENTRY'
        ) source
        where not exists (
          select 1
          from public.measurement_snapshot_records watermark_record
          join public.measurement_source_watermarks watermark
            on watermark.id = watermark_record.record_id
           and watermark.tenant_id = snapshot.tenant_id
           and watermark.business_id = snapshot.business_id
          join public.measurement_quality_assessments quality
            on quality.id = snapshot.quality_assessment_id
           and quality.tenant_id = snapshot.tenant_id
           and quality.business_id = snapshot.business_id
          where watermark_record.snapshot_id = snapshot.id
            and watermark_record.record_kind = 'SOURCE_WATERMARK'
            and watermark.source_provider = source.source_provider
            and watermark.source_identity = source.source_identity
            and watermark.source_status = 'COMPLETE'
            and watermark.source_health = 'HEALTHY'
            and pg_catalog.jsonb_array_length(watermark.known_gaps) = 0
            and watermark.occurred_through >= snapshot.window_to + pg_catalog.make_interval(
              days => quality.refund_observation_horizon_days
            )
            and watermark.received_through >= snapshot.window_to + pg_catalog.make_interval(
              days => quality.refund_observation_horizon_days
            )
        )
      )
      and exists (
        select 1
        from public.measurement_snapshot_records metric_record
        join public.measurement_metric_definitions metric
          on metric.id = metric_record.record_id
         and metric.version = metric_record.record_version
        where metric_record.snapshot_id = snapshot.id
          and metric_record.record_kind = 'METRIC_DEFINITION'
          and metric.status = 'APPROVED'
          and metric.kind in ('ACTIVATION', 'QUALIFIED_LEAD', 'PURCHASE')
          and (
            exists (
              select 1
              from public.measurement_snapshot_records event_record
              join public.measurement_events event on event.id = event_record.record_id
              where event_record.snapshot_id = snapshot.id
                and event_record.record_kind = 'BEHAVIORAL_EVENT'
                and metric.event_names ? event.event_name
            )
            or exists (
              select 1
              from public.measurement_snapshot_records entry_record
              join public.measurement_financial_entries entry on entry.id = entry_record.record_id
              where entry_record.snapshot_id = snapshot.id
                and entry_record.record_kind = 'FINANCIAL_ENTRY'
                and metric.financial_entry_kinds ? entry.entry_kind::text
            )
          )
      )
      and exists (
        select 1
        from public.measurement_snapshot_records metric_record
        join public.measurement_metric_definitions metric
          on metric.id = metric_record.record_id
         and metric.version = metric_record.record_version
        where metric_record.snapshot_id = snapshot.id
          and metric_record.record_kind = 'METRIC_DEFINITION'
          and metric.status = 'APPROVED'
          and metric.kind in ('REVENUE', 'COST', 'CONTRIBUTION_MARGIN')
          and exists (
            select 1
            from public.measurement_snapshot_records entry_record
            join public.measurement_financial_entries entry on entry.id = entry_record.record_id
            where entry_record.snapshot_id = snapshot.id
              and entry_record.record_kind = 'FINANCIAL_ENTRY'
              and metric.financial_entry_kinds ? entry.entry_kind::text
          )
      )
  );
$$;

create function paid_ads_canary_private.assert_current_evidence(p_canary_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_canary public.paid_ads_canaries%rowtype;
  v_ledger public.experiment_ledger_experiments%rowtype;
  -- The atomic Ledger authority table is created later in this migration;
  -- RECORD avoids an invalid creation-time rowtype dependency while the
  -- function still fails closed when it executes after the table exists.
  v_authority record;
  v_snapshot public.measurement_snapshots%rowtype;
  v_product_revision bigint;
  v_professional_revision bigint;
  v_quality_count integer;
  v_quality_valid boolean;
begin
  select * into strict v_canary
  from public.paid_ads_canaries canary
  where canary.id = p_canary_id;

  select * into strict v_ledger
  from public.experiment_ledger_experiments experiment
  where experiment.id = v_canary.ledger_experiment_id
    and experiment.tenant_id = v_canary.tenant_id
    and experiment.business_id = v_canary.business_id;

  if v_ledger.current_state not in ('DRAFT', 'READY_FOR_REVIEW', 'APPROVED', 'SCHEDULED', 'RUNNING')
     or v_ledger.definition_hash is distinct from v_canary.package #>> '{evidence_pins,ledger_definition_hash}'
     or v_ledger.product_context_hash is distinct from v_canary.package #>> '{evidence_pins,product_context_hash}'
     or v_ledger.product_memory_snapshot_hash is distinct from v_canary.package #>> '{evidence_pins,product_memory_snapshot_hash}'
     or v_ledger.professional_release_hash is distinct from v_canary.package #>> '{evidence_pins,professional_release_hash}'
     or v_ledger.route_plan_hash is distinct from v_canary.package #>> '{evidence_pins,route_plan_hash}'
     or v_ledger.measurement_snapshot_hash is distinct from v_canary.measurement_snapshot_hash
     or v_ledger.diagnosis_hash is distinct from v_canary.diagnosis_hash
     or not (
       v_ledger.quality_assessment_ids @> to_jsonb(v_canary.quality_assessment_ids)
       and to_jsonb(v_canary.quality_assessment_ids) @> v_ledger.quality_assessment_ids
     ) then
    raise exception using errcode = '23514', message = 'The canary no longer matches its immutable Experiment Ledger evidence.';
  end if;

  select authority.* into v_authority
    from experiment_ledger_private.closed_loop_decision_authorities authority
    where authority.consumed_experiment_id = v_ledger.id
      and authority.consumed_at is not null
      and authority.tenant_id = v_canary.tenant_id
      and authority.business_id = v_canary.business_id
      and authority.ledger_definition_hash = v_ledger.definition_hash
      and authority.decision_evidence_bundle_hash =
        v_canary.package #>> '{evidence_pins,decision_evidence_bundle_hash}'
      and authority.diagnosis_hash = v_canary.diagnosis_hash
      and authority.planner_proposal_hash = v_canary.planner_proposal_hash;
  if not found then
    raise exception using errcode = '23514', message = 'The canary lacks the exact consumed closed-loop decision authority.';
  end if;

  select revision into v_product_revision
  from experiment_ledger_private.product_decision_revisions
  where tenant_id = v_canary.tenant_id and business_id = v_canary.business_id;
  select revision into v_professional_revision
  from experiment_ledger_private.professional_decision_revision
  where singleton;
  if v_product_revision is distinct from v_authority.product_revision
     or v_professional_revision is distinct from v_authority.professional_revision then
    raise exception using errcode = '40001', message = 'STALE_DECISION_CONTEXT';
  end if;

  if not exists (
    select 1
    from public.professional_brain_releases release
    where release.contract_hash = v_ledger.professional_release_hash
      and release.review_status = 'APPROVED'
      and release.rights_status in ('USER_OWNED', 'PUBLIC_DOMAIN', 'AUTHORIZED_INTERNAL', 'LICENSED_COMMERCIAL')
      and release.released_at is not null
      and release.released_at <= now()
      and (release.expires_at is null or release.expires_at >= v_canary.ends_at)
  ) then
    raise exception using errcode = '23514', message = 'The approved Professional Brain release is missing, expired, or rights-ineligible.';
  end if;

  select * into strict v_snapshot
  from public.measurement_snapshots snapshot
  where snapshot.id = v_canary.measurement_snapshot_id
    and snapshot.tenant_id = v_canary.tenant_id
    and snapshot.business_id = v_canary.business_id;

  if v_snapshot.content_hash is distinct from v_canary.measurement_snapshot_hash
     or v_snapshot.window_to > v_snapshot.effective_at
     or v_canary.proposed_at > now() + interval '1 minute'
     or v_snapshot.effective_at > v_canary.proposed_at
     or v_snapshot.effective_at < v_canary.proposed_at - interval '30 minutes'
     or v_snapshot.comparability <> 'COMPARABLE'
     or not paid_ads_canary_private.measurement_snapshot_has_safe_canary_grain(
       v_snapshot.id, v_canary.tenant_id, v_canary.business_id
     )
     or not (v_snapshot.quality_assessment_id = any(v_canary.quality_assessment_ids)) then
    raise exception using errcode = '23514', message = 'The canary measurement snapshot is not the exact approved evidence revision.';
  end if;

  select
    count(*)::integer,
    coalesce(bool_and(
      quality.window_from <= v_snapshot.window_from
      and quality.window_to >= v_snapshot.window_to
      and quality.window_to <= quality.evaluated_at
      and quality.evaluated_at <= v_canary.proposed_at
      and quality.status = 'PASS'
      and quality.comparability = 'COMPARABLE'
      and quality.use_eligibility ->> 'EXPERIMENT_ANALYSIS' = 'ELIGIBLE'
      and quality.use_eligibility ->> 'GROWTH_DIAGNOSIS' = 'ELIGIBLE'
    ), false)
  into v_quality_count, v_quality_valid
  from pg_catalog.unnest(v_canary.quality_assessment_ids) quality_id
  join public.measurement_quality_assessments quality
    on quality.id = quality_id
   and quality.tenant_id = v_canary.tenant_id
   and quality.business_id = v_canary.business_id;

  if v_quality_count <> cardinality(v_canary.quality_assessment_ids)
     or not v_quality_valid
     or v_canary.measurement_fresh_until < v_canary.starts_at
     or v_canary.measurement_fresh_until > v_snapshot.effective_at + interval '15 minutes'
     or (
       v_canary.state not in ('RUNNING', 'STOP_REQUESTED', 'STOP_UNVERIFIED', 'STOPPED_VERIFIED')
       and v_canary.measurement_fresh_until <= now()
     ) then
    raise exception using errcode = '23514', message = 'Measurement quality is missing, stale, or ineligible for experiment diagnosis.';
  end if;

  if paid_ads_canary_private.creative_reviews_are_current(p_canary_id) is distinct from true then
    raise exception using errcode = '23514', message = 'Creative, rights, or policy review evidence is missing, expired, revoked, or no longer authorized.';
  end if;

  if not exists (
    select 1
    from public.business_memberships membership
    join public.tenant_memberships tenant_membership
      on tenant_membership.tenant_id = membership.tenant_id
     and tenant_membership.user_id = membership.user_id
    where membership.tenant_id = v_canary.tenant_id
      and membership.business_id = v_canary.business_id
      and membership.user_id = (v_canary.package #>> '{monitoring,alert_owner_user_id}')::uuid
  ) then
    raise exception using errcode = '23514', message = 'The durable alert owner is not a current business member.';
  end if;
exception
  when no_data_found then
    raise exception using errcode = '23514', message = 'Required canary evidence is missing.';
end;
$$;

create function paid_ads_canary_private.append_event(
  p_tenant_id uuid,
  p_business_id uuid,
  p_canary_id uuid,
  p_run_id uuid,
  p_event_type text,
  p_payload jsonb,
  p_actor_user_id uuid,
  p_request_id text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event_id uuid := extensions.gen_random_uuid();
  v_envelope jsonb;
begin
  if char_length(btrim(coalesce(p_event_type, ''))) not between 1 and 120
     or pg_catalog.jsonb_typeof(p_payload) is distinct from 'object'
     or pg_catalog.pg_column_size(p_payload) > 65536 then
    raise exception using errcode = '22023', message = 'A bounded canary audit event is required.';
  end if;

  v_envelope := pg_catalog.jsonb_build_object(
    'event_id', v_event_id,
    'tenant_id', p_tenant_id,
    'business_id', p_business_id,
    'canary_id', p_canary_id,
    'run_id', p_run_id,
    'event_type', p_event_type,
    'payload', p_payload
  );

  insert into public.paid_ads_canary_events (
    id, tenant_id, business_id, canary_id, run_id, event_type, payload
  ) values (
    v_event_id, p_tenant_id, p_business_id, p_canary_id, p_run_id, p_event_type, p_payload
  );

  insert into paid_ads_canary_private.outbox (
    event_id, tenant_id, business_id, canary_id, payload
  ) values (
    v_event_id, p_tenant_id, p_business_id, p_canary_id, v_envelope
  );

  insert into public.audit_logs (
    tenant_id, actor_user_id, action, entity_type, entity_id, request_id, metadata
  ) values (
    p_tenant_id,
    p_actor_user_id,
    'paid_ads_canary.' || lower(p_event_type),
    'paid_ads_canary',
    p_canary_id,
    p_request_id,
    pg_catalog.jsonb_build_object(
      'business_id', p_business_id,
      'run_id', p_run_id,
      'event_id', v_event_id,
      'payload_hash', paid_ads_canary_private.sha256(p_payload::text)
    )
  );
  return v_event_id;
end;
$$;

create function paid_ads_canary_private.receipt_matches_operation(
  p_operation_id uuid,
  p_receipt jsonb
)
returns boolean
language plpgsql
stable
strict
security definer
set search_path = ''
as $$
declare
  v_operation paid_ads_canary_private.provider_operations%rowtype;
  v_run public.paid_ads_canary_runs%rowtype;
  v_canary public.paid_ads_canaries%rowtype;
  v_expected_kind text;
begin
  select * into strict v_operation
  from paid_ads_canary_private.provider_operations operation
  where operation.id = p_operation_id;
  select * into strict v_run
  from public.paid_ads_canary_runs run
  where run.id = v_operation.run_id;
  select * into strict v_canary
  from public.paid_ads_canaries canary
  where canary.id = v_operation.canary_id;

  if pg_catalog.jsonb_typeof(p_receipt) is distinct from 'object'
     or pg_catalog.pg_column_size(p_receipt) > 131072
     or p_receipt::text ~* '"(access_token|client_secret|password|private_key|secret)"[[:space:]]*:'
     or p_receipt ->> 'schema_version' is distinct from 'paid-ads-canary-provider-receipt.v0.1'
     or p_receipt ->> 'provider' is distinct from 'META'
     or p_receipt ->> 'api_version' is distinct from 'v26.0'
     or coalesce(p_receipt ->> 'receipt_hash', '') !~ '^[a-f0-9]{64}$'
     or paid_ads_canary_private.sha256((p_receipt - 'receipt_hash')::text)
        is distinct from p_receipt ->> 'receipt_hash'
     or p_receipt ->> 'tenant_id' is distinct from v_canary.tenant_id::text
     or p_receipt ->> 'business_id' is distinct from v_canary.business_id::text
     or p_receipt ->> 'connection_id' is distinct from v_canary.provider_connection_id::text
     or p_receipt ->> 'meta_business_id' is distinct from v_canary.meta_business_id
     or p_receipt ->> 'ad_account_id' is distinct from v_canary.meta_ad_account_id
     or p_receipt ->> 'canary_id' is distinct from v_canary.id::text
     or p_receipt ->> 'ledger_experiment_id' is distinct from v_canary.ledger_experiment_id::text
     or p_receipt ->> 'diagnosis_hash' is distinct from v_canary.diagnosis_hash
     or p_receipt ->> 'planner_proposal_hash' is distinct from v_canary.planner_proposal_hash
     or p_receipt ->> 'execution_policy_version' is distinct from v_canary.package ->> 'policy_version'
     or p_receipt ->> 'package_hash' is distinct from v_canary.package_hash
     or p_receipt ->> 'account_binding_hash' is distinct from v_canary.account_binding_hash
     or p_receipt ->> 'approval_id' is distinct from v_run.approval_id::text
     or p_receipt ->> 'run_id' is distinct from v_run.id::text
     or p_receipt ->> 'operation_id' is distinct from v_operation.id::text
     or p_receipt ->> 'request_hash' is distinct from v_operation.request_hash
     or p_receipt ->> 'authority' is distinct from v_operation.authority::text
     or (
       v_operation.authority = 'GOVERNED_MUTATION'
       and (
         p_receipt ->> 'spend_authority_id' is distinct from v_run.spend_authority_id::text
         or p_receipt ->> 'spend_policy_version' is distinct from v_run.spend_policy_version
       )
     )
     or (
       v_operation.authority <> 'GOVERNED_MUTATION'
       and (
         p_receipt -> 'spend_authority_id' is distinct from 'null'::jsonb
         or p_receipt -> 'spend_policy_version' is distinct from 'null'::jsonb
       )
     ) then
    return false;
  end if;

  v_expected_kind := case v_operation.kind
    when 'PREFLIGHT_EXACT_SCOPE' then 'PREFLIGHT_EXACT_SCOPE'
    when 'VALIDATE_AD_SET' then 'VALIDATE_AD_SET'
    when 'VERIFY_PAUSED_TREE' then 'EXACT_TREE'
    when 'READ_EXACT_TREE' then 'EXACT_TREE'
    when 'READ_STATUS_AND_SPEND' then 'STATUS_AND_SPEND'
    when 'VERIFY_CAMPAIGN_PAUSED' then 'STATUS_AND_SPEND'
    else 'MUTATION'
  end;
  if p_receipt ->> 'receipt_kind' is distinct from v_expected_kind then
    return false;
  end if;
  if v_expected_kind = 'MUTATION'
     and p_receipt ->> 'operation' is distinct from v_operation.kind::text then
    return false;
  end if;
  return true;
exception when no_data_found then
  return false;
end;
$$;

create function paid_ads_canary_private.block_append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Direct edits remain forbidden. A delete reached through an owning
  -- business/canary foreign-key cascade runs at nested trigger depth and is
  -- the only deletion path allowed for privacy erasure.
  if tg_op = 'DELETE' and pg_catalog.pg_trigger_depth() > 1 then
    return old;
  end if;
  raise exception using errcode = '55000', message = 'Paid-ads canary events are append-only.';
end;
$$;

create trigger paid_ads_canary_events_append_only
before update or delete on public.paid_ads_canary_events
for each row execute function paid_ads_canary_private.block_append_only();

create trigger paid_ads_canary_governors_set_updated_at
before update on public.paid_ads_canary_governors
for each row execute function public.set_updated_at();
create trigger paid_ads_canaries_set_updated_at
before update on public.paid_ads_canaries
for each row execute function public.set_updated_at();
create trigger paid_ads_canary_runs_set_updated_at
before update on public.paid_ads_canary_runs
for each row execute function public.set_updated_at();

revoke all on all functions in schema paid_ads_canary_private
  from public, anon, authenticated, service_role;

create function public.prepare_paid_ads_canary_run(
  p_canary_id uuid,
  p_approval_id uuid,
  p_run_id uuid,
  p_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_scope record;
  v_governor public.paid_ads_canary_governors%rowtype;
  v_canary public.paid_ads_canaries%rowtype;
  v_approval public.paid_ads_canary_approvals%rowtype;
  v_existing public.paid_ads_canary_runs%rowtype;
  v_start_day date;
  v_end_day date;
  v_day date;
  v_reserved bigint;
  v_other_experiment_total bigint;
begin
  perform paid_ads_canary_private.require_worker();
  select canary.tenant_id, canary.business_id into v_scope
  from public.paid_ads_canaries canary
  where canary.id = p_canary_id;
  if not found then
    raise exception using errcode = '23514', message = 'The approved canary does not exist.';
  end if;

  select * into v_governor
  from public.paid_ads_canary_governors governor
  where governor.tenant_id = v_scope.tenant_id
    and governor.business_id = v_scope.business_id
  for update;
  select * into v_canary
  from public.paid_ads_canaries canary
  where canary.id = p_canary_id
  for update;
  select * into v_approval
  from public.paid_ads_canary_approvals approval
  where approval.id = p_approval_id and approval.canary_id = p_canary_id
  for update;

  if v_governor.business_id is null
     or v_canary.id is null
     or v_approval.id is null
     or not v_governor.execution_enabled
     or v_governor.kill_switch_enabled
     or v_canary.state <> 'APPROVED'
     or v_approval.state <> 'APPROVED'
     or v_approval.expected_package_hash is distinct from v_canary.package_hash
     or v_approval.account_binding_hash is distinct from v_canary.account_binding_hash
     or v_approval.approval_hash is null
     or v_approval.expires_at <= now()
     or v_approval.expires_at < v_canary.ends_at
     or v_canary.ends_at <= now()
     or v_governor.account_binding_hash is distinct from v_canary.account_binding_hash
     or v_governor.meta_ad_account_id is distinct from v_canary.meta_ad_account_id
     or v_governor.account_currency is distinct from v_canary.account_currency then
    raise exception using errcode = '42501', message = 'The canary is not armed with a current exact approval and governor.';
  end if;
  perform paid_ads_canary_private.assert_current_evidence(p_canary_id);

  select * into v_existing
  from public.paid_ads_canary_runs run
  where run.canary_id = p_canary_id
  for update;
  if found then
    if v_existing.id = p_run_id and v_existing.approval_id = p_approval_id then
      return to_jsonb(v_existing);
    end if;
    raise exception using errcode = '23505', message = 'This canary is already bound to another execution run.';
  end if;

  if v_canary.total_cap_minor > least(
       v_governor.experiment_total_ceiling_minor,
       v_governor.campaign_ceiling_minor
     )
     or v_canary.daily_cap_minor > least(
       v_governor.daily_ceiling_minor,
       v_governor.business_daily_ceiling_minor
     ) then
    raise exception using errcode = '23514', message = 'The exact approved budget exceeds the current governor.';
  end if;

  select coalesce(sum(
    case
      -- A terminal canary has no remaining spend authority. Preserve its
      -- observed spend in the Ledger experiment's lifetime ceiling.
      when other_canary.state in ('STOPPED_VERIFIED', 'BLOCKED', 'EXPIRED', 'CANCELLED')
        then other_run.last_spend_minor
      -- Active or unresolved provider authority consumes the entire approved
      -- cap because the final provider spend is not yet known.
      else other_canary.total_cap_minor
    end
  ), 0)
  into v_other_experiment_total
  from public.paid_ads_canary_runs other_run
  join public.paid_ads_canaries other_canary on other_canary.id = other_run.canary_id
  where other_canary.ledger_experiment_id = v_canary.ledger_experiment_id
    and other_canary.id <> v_canary.id;
  if v_other_experiment_total + v_canary.total_cap_minor
       > v_governor.experiment_total_ceiling_minor then
    raise exception using errcode = '23514', message = 'The atomic experiment budget reservation would exceed its ceiling.';
  end if;

  insert into public.paid_ads_canary_runs (
    id, tenant_id, business_id, canary_id, approval_id, package_hash, approval_hash,
    spend_policy_version
  ) values (
    p_run_id, v_canary.tenant_id, v_canary.business_id, v_canary.id,
    v_approval.id, v_canary.package_hash, v_approval.approval_hash,
    v_governor.policy_version
  ) returning * into v_existing;

  v_start_day := (v_canary.starts_at at time zone v_canary.account_timezone)::date;
  v_end_day := ((v_canary.ends_at - interval '1 microsecond')
    at time zone v_canary.account_timezone)::date;
  for v_day in
    select day_value::date
    from pg_catalog.generate_series(
      v_start_day::timestamp,
      v_end_day::timestamp,
      interval '1 day'
    ) day_value
  loop
    select coalesce(sum(reservation.reserved_minor), 0)
    into v_reserved
    from public.paid_ads_canary_spend_reservations reservation
    where reservation.business_id = v_canary.business_id
      and reservation.local_day = v_day
      and reservation.state = 'RESERVED';
    if v_reserved + v_canary.daily_cap_minor > v_governor.business_daily_ceiling_minor then
      raise exception using errcode = '23514', message = 'The atomic business-day reservation would exceed its ceiling.';
    end if;
    insert into public.paid_ads_canary_spend_reservations (
      tenant_id, business_id, canary_id, run_id, ledger_experiment_id,
      meta_ad_account_id, local_day, reserved_minor
    ) values (
      v_canary.tenant_id, v_canary.business_id, v_canary.id, p_run_id,
      v_canary.ledger_experiment_id, v_canary.meta_ad_account_id,
      v_day, v_canary.daily_cap_minor
    );
  end loop;

  perform paid_ads_canary_private.append_event(
    v_canary.tenant_id,
    v_canary.business_id,
    v_canary.id,
    p_run_id,
    'BUDGET_RESERVED',
    pg_catalog.jsonb_build_object(
      'approval_id', v_approval.id,
      'package_hash', v_canary.package_hash,
      'total_cap_minor', v_canary.total_cap_minor::text,
      'daily_cap_minor', v_canary.daily_cap_minor::text,
      'first_local_day', v_start_day,
      'last_local_day', v_end_day,
      'policy_version', v_governor.policy_version
    ),
    null,
    p_request_id::text
  );
  return to_jsonb(v_existing);
end;
$$;

create function public.load_paid_ads_canary_run(p_run_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  perform paid_ads_canary_private.require_worker();
  select pg_catalog.jsonb_build_object(
    'run_id', run.id,
    'approval_id', approval.id,
    'approval_expires_at', approval.expires_at,
    'spend_authority_id', run.spend_authority_id,
    'spend_policy_version', run.spend_policy_version,
    'state', canary.state,
    'canary', canary.package,
    'known_objects', pg_catalog.jsonb_build_object(
      'campaign_id', run.provider_campaign_id,
      'ad_set_id', run.provider_ad_set_id,
      'ad_ids_by_creative_id', run.provider_ad_ids
    )
  ) into v_result
  from public.paid_ads_canary_runs run
  join public.paid_ads_canaries canary on canary.id = run.canary_id
  join public.paid_ads_canary_approvals approval on approval.id = run.approval_id
  where run.id = p_run_id;
  if v_result is null then
    raise exception using errcode = '23514', message = 'The paid-ads canary run does not exist.';
  end if;
  return v_result;
end;
$$;

create function public.load_paid_ads_canary_spend_context(
  p_run_id uuid,
  p_expected_package_hash text,
  p_expected_approval_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_run public.paid_ads_canary_runs%rowtype;
  v_canary public.paid_ads_canaries%rowtype;
  v_governor public.paid_ads_canary_governors%rowtype;
  v_experiment_spent bigint;
  v_business_spent bigint;
  v_active integer;
begin
  perform paid_ads_canary_private.require_worker();
  select * into v_run
  from public.paid_ads_canary_runs run
  where run.id = p_run_id;
  if not found
     or v_run.package_hash is distinct from p_expected_package_hash
     or v_run.approval_id is distinct from p_expected_approval_id then
    raise exception using errcode = '42501', message = 'The spend-context request is not bound to the exact run and approval.';
  end if;

  select * into strict v_canary
  from public.paid_ads_canaries canary
  where canary.id = v_run.canary_id;
  select * into v_governor
  from public.paid_ads_canary_governors governor
  where governor.tenant_id = v_run.tenant_id
    and governor.business_id = v_run.business_id;
  if not found then
    raise exception using errcode = '42501', message = 'No persistent spend governor covers this run.';
  end if;

  select coalesce(sum(other_run.last_spend_minor), 0)
  into v_experiment_spent
  from public.paid_ads_canary_runs other_run
  join public.paid_ads_canaries other_canary on other_canary.id = other_run.canary_id
  where other_canary.ledger_experiment_id = v_canary.ledger_experiment_id
    and other_run.id <> v_run.id;

  select coalesce(sum(other_run.last_spend_minor), 0)
  into v_business_spent
  from public.paid_ads_canary_runs other_run
  where other_run.business_id = v_run.business_id
    and other_run.id <> v_run.id;

  select count(*)::integer
  into v_active
  from public.paid_ads_canaries other_canary
  where other_canary.business_id = v_run.business_id
    and other_canary.id <> v_canary.id
    and other_canary.state in ('ACTIVATING', 'RUNNING', 'STOP_REQUESTED', 'STOP_UNVERIFIED');

  return pg_catalog.jsonb_build_object(
    'policy', pg_catalog.jsonb_build_object(
      'provider_account_allowlist', pg_catalog.jsonb_build_array(v_governor.meta_ad_account_id),
      'experiment_total_ceiling_minor', v_governor.experiment_total_ceiling_minor::text,
      'daily_ceiling_minor', v_governor.daily_ceiling_minor::text,
      'campaign_ceiling_minor', v_governor.campaign_ceiling_minor::text,
      'business_daily_ceiling_minor', v_governor.business_daily_ceiling_minor::text,
      'max_active_canary_campaigns', v_governor.max_active_canary_campaigns,
      'max_campaign_duration_hours', v_governor.max_campaign_duration_hours
    ),
    'usage', pg_catalog.jsonb_build_object(
      'experiment_spent_minor', v_experiment_spent::text,
      'campaign_spent_minor', v_run.last_spend_minor::text,
      'business_spent_today_minor', v_business_spent::text,
      'active_canary_campaigns', v_active
    ),
    'policy_version', v_governor.policy_version
  );
end;
$$;

create function public.reserve_paid_ads_canary_spend_authority(
  p_run_id uuid,
  p_expected_package_hash text,
  p_expected_approval_id uuid,
  p_expected_account_id text,
  p_expected_policy_version text,
  p_checked_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_scope record;
  v_governor public.paid_ads_canary_governors%rowtype;
  v_run public.paid_ads_canary_runs%rowtype;
  v_canary public.paid_ads_canaries%rowtype;
  v_approval public.paid_ads_canary_approvals%rowtype;
  v_expected_days integer;
  v_reserved_days integer;
  v_other_experiment_total bigint;
begin
  perform paid_ads_canary_private.require_worker();
  if p_checked_at is null
     or p_checked_at < now() - interval '30 seconds'
     or p_checked_at > now() + interval '5 seconds' then
    raise exception using errcode = '42501', message = 'The application spend decision is stale.';
  end if;
  select run.tenant_id, run.business_id into v_scope
  from public.paid_ads_canary_runs run where run.id = p_run_id;
  if not found then
    raise exception using errcode = '23514', message = 'The paid-ads canary run does not exist.';
  end if;

  select * into v_governor
  from public.paid_ads_canary_governors governor
  where governor.tenant_id = v_scope.tenant_id
    and governor.business_id = v_scope.business_id
  for update;
  select * into strict v_run
  from public.paid_ads_canary_runs run where run.id = p_run_id for update;
  select * into strict v_canary
  from public.paid_ads_canaries canary where canary.id = v_run.canary_id for update;
  select * into strict v_approval
  from public.paid_ads_canary_approvals approval where approval.id = v_run.approval_id for update;

  if v_governor.business_id is null
     or not v_governor.execution_enabled
     or v_governor.kill_switch_enabled
     or v_governor.policy_version is distinct from p_expected_policy_version
     or v_run.spend_policy_version is distinct from p_expected_policy_version
     or v_run.package_hash is distinct from p_expected_package_hash
     or v_run.approval_id is distinct from p_expected_approval_id
     or v_canary.package_hash is distinct from p_expected_package_hash
     or v_canary.meta_ad_account_id is distinct from p_expected_account_id
     or v_governor.meta_ad_account_id is distinct from p_expected_account_id
     or v_governor.account_binding_hash is distinct from v_canary.account_binding_hash
     or v_approval.state <> 'APPROVED'
     or v_approval.expected_package_hash is distinct from v_canary.package_hash
     or v_approval.expires_at <= now()
     or v_canary.ends_at <= now()
     or v_canary.measurement_fresh_until <= now()
     or v_canary.total_cap_minor > least(
       v_governor.experiment_total_ceiling_minor,
       v_governor.campaign_ceiling_minor
     )
     or v_canary.daily_cap_minor > least(
       v_governor.daily_ceiling_minor,
       v_governor.business_daily_ceiling_minor
     ) then
    raise exception using errcode = '42501', message = 'SPEND_AUTHORITY_DENIED';
  end if;

  if v_canary.state not in (
       'APPROVED', 'PREFLIGHTED', 'PROVISIONING_PAUSED',
       'READY_TO_ACTIVATE', 'ACTIVATING'
     ) then
    raise exception using errcode = '42501', message = 'SPEND_AUTHORITY_DENIED';
  end if;

  v_expected_days := (
    ((v_canary.ends_at - interval '1 microsecond') at time zone v_canary.account_timezone)::date
    - (v_canary.starts_at at time zone v_canary.account_timezone)::date
  ) + 1;
  select count(*)::integer
  into v_reserved_days
  from public.paid_ads_canary_spend_reservations reservation
  where reservation.run_id = v_run.id
    and reservation.canary_id = v_canary.id
    and reservation.state = 'RESERVED'
    and reservation.meta_ad_account_id = v_canary.meta_ad_account_id
    and reservation.reserved_minor = v_canary.daily_cap_minor
    and reservation.local_day between
      (v_canary.starts_at at time zone v_canary.account_timezone)::date
      and ((v_canary.ends_at - interval '1 microsecond') at time zone v_canary.account_timezone)::date;
  if v_reserved_days <> v_expected_days then
    raise exception using errcode = '42501', message = 'SPEND_AUTHORITY_DENIED';
  end if;

  if exists (
    select 1
    from public.paid_ads_canary_spend_reservations reservation
    where reservation.business_id = v_canary.business_id
      and reservation.state = 'RESERVED'
    group by reservation.local_day
    having sum(reservation.reserved_minor) > v_governor.business_daily_ceiling_minor
  ) then
    raise exception using errcode = '42501', message = 'SPEND_AUTHORITY_DENIED';
  end if;

  select coalesce(sum(
    case
      when other_canary.state in ('STOPPED_VERIFIED', 'BLOCKED', 'EXPIRED', 'CANCELLED')
        then other_run.last_spend_minor
      else other_canary.total_cap_minor
    end
  ), 0)
  into v_other_experiment_total
  from public.paid_ads_canary_runs other_run
  join public.paid_ads_canaries other_canary on other_canary.id = other_run.canary_id
  where other_canary.ledger_experiment_id = v_canary.ledger_experiment_id
    and other_run.id <> v_run.id;
  if v_other_experiment_total + v_canary.total_cap_minor
       > v_governor.experiment_total_ceiling_minor
     or (
       select count(*)
       from public.paid_ads_canaries active_canary
       where active_canary.business_id = v_canary.business_id
         and active_canary.id <> v_canary.id
         and active_canary.state in ('ACTIVATING', 'RUNNING', 'STOP_REQUESTED', 'STOP_UNVERIFIED')
     ) >= v_governor.max_active_canary_campaigns then
    raise exception using errcode = '42501', message = 'SPEND_AUTHORITY_DENIED';
  end if;

  perform paid_ads_canary_private.assert_current_evidence(v_canary.id);
  perform public.assert_paid_ads_canary_activation_ready(
    v_run.id, v_canary.package_hash, v_approval.id
  );
  return pg_catalog.jsonb_build_object(
    'spend_authority_id', v_run.spend_authority_id,
    'policy_version', v_run.spend_policy_version,
    'package_hash', v_canary.package_hash,
    'approval_id', v_approval.id
  );
end;
$$;

create function paid_ads_canary_private.assert_current_execution_authority(
  p_run_id uuid,
  p_expected_package_hash text,
  p_expected_approval_id uuid,
  p_allowed_states public.paid_ads_canary_state[]
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_scope record;
  v_governor public.paid_ads_canary_governors%rowtype;
  v_canary public.paid_ads_canaries%rowtype;
  v_approval public.paid_ads_canary_approvals%rowtype;
  v_run public.paid_ads_canary_runs%rowtype;
  v_signer_role public.tenant_role;
begin
  perform paid_ads_canary_private.require_worker();
  select run.tenant_id, run.business_id into v_scope
  from public.paid_ads_canary_runs run where run.id = p_run_id;
  if not found then
    raise exception using errcode = '23514', message = 'The paid-ads canary run does not exist.';
  end if;
  select * into v_governor
  from public.paid_ads_canary_governors governor
  where governor.tenant_id = v_scope.tenant_id and governor.business_id = v_scope.business_id
  for update;
  select * into strict v_run
  from public.paid_ads_canary_runs run where run.id = p_run_id for update;
  select * into strict v_canary
  from public.paid_ads_canaries canary where canary.id = v_run.canary_id for update;
  select * into strict v_approval
  from public.paid_ads_canary_approvals approval where approval.id = v_run.approval_id for update;

  select membership.role into v_signer_role
  from public.business_memberships membership
  join public.tenant_memberships tenant_membership
    on tenant_membership.tenant_id = membership.tenant_id
   and tenant_membership.user_id = membership.user_id
  where membership.tenant_id = v_canary.tenant_id
    and membership.business_id = v_canary.business_id
    and membership.user_id = v_approval.approved_by
  for share of membership, tenant_membership;

  if v_governor.business_id is null
     or not v_governor.execution_enabled
     or v_governor.kill_switch_enabled
     or v_governor.account_binding_hash is distinct from v_canary.account_binding_hash
     or v_run.package_hash is distinct from p_expected_package_hash
     or v_run.approval_id is distinct from p_expected_approval_id
     or v_approval.expected_package_hash is distinct from v_canary.package_hash
     or v_approval.approval_hash is distinct from v_run.approval_hash
     or v_approval.state <> 'APPROVED'
     or v_approval.expires_at <= now()
     or v_canary.starts_at > now()
     or v_canary.ends_at <= now()
     or v_canary.measurement_fresh_until <= now()
     or v_signer_role is null
     or v_signer_role not in ('owner', 'admin')
     or v_signer_role is distinct from v_approval.approved_role
     or not (v_canary.state = any(p_allowed_states))
     or not exists (
       select 1 from public.paid_ads_canary_spend_reservations reservation
       where reservation.run_id = p_run_id and reservation.state = 'RESERVED'
     ) then
    raise exception using errcode = '42501', message = 'Canary activation authority is absent, stale, revoked, or stopped.';
  end if;
  perform paid_ads_canary_private.assert_current_evidence(v_canary.id);
  return true;
end;
$$;

create function public.assert_paid_ads_canary_activation_ready(
  p_run_id uuid,
  p_expected_package_hash text,
  p_expected_approval_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform paid_ads_canary_private.require_worker();
  return paid_ads_canary_private.assert_current_execution_authority(
    p_run_id,
    p_expected_package_hash,
    p_expected_approval_id,
    array['APPROVED', 'READY_TO_ACTIVATE']::public.paid_ads_canary_state[]
  );
end;
$$;

create function paid_ads_canary_private.operation_allowed_in_state(
  p_kind public.paid_ads_canary_operation_kind,
  p_authority public.paid_ads_canary_operation_authority,
  p_state public.paid_ads_canary_state
)
returns boolean
language sql
immutable
security definer
set search_path = ''
as $$
  select case
    when p_authority = 'EMERGENCY_STOP' then
      p_kind in ('PAUSE_CAMPAIGN', 'READ_STATUS_AND_SPEND', 'VERIFY_CAMPAIGN_PAUSED')
      and p_state in ('STOP_REQUESTED', 'STOP_UNVERIFIED', 'RECONCILIATION_REQUIRED')
    when p_kind = 'PREFLIGHT_EXACT_SCOPE' then
      p_state in ('APPROVED', 'PROVISIONING_PAUSED', 'READY_TO_ACTIVATE')
      and p_authority = 'READ_ONLY'
    when p_kind = 'VALIDATE_AD_SET' then
      p_state = 'PROVISIONING_PAUSED' and p_authority = 'GOVERNED_MUTATION'
    when p_kind in ('CREATE_PAUSED_CAMPAIGN', 'CREATE_PAUSED_AD_SET', 'CREATE_PAUSED_AD') then
      p_state = 'PROVISIONING_PAUSED' and p_authority = 'GOVERNED_MUTATION'
    when p_kind = 'VERIFY_PAUSED_TREE' then
      p_state = 'PROVISIONING_PAUSED' and p_authority = 'READ_ONLY'
    when p_kind = 'READ_EXACT_TREE' then
      p_state in ('ACTIVATING', 'RUNNING') and p_authority = 'READ_ONLY'
    when p_kind in ('ACTIVATE_AD', 'ACTIVATE_AD_SET', 'ACTIVATE_CAMPAIGN') then
      p_state = 'ACTIVATING' and p_authority = 'GOVERNED_MUTATION'
    when p_kind = 'READ_STATUS_AND_SPEND' then
      p_state in ('ACTIVATING', 'RUNNING') and p_authority = 'READ_ONLY'
    else false
  end;
$$;

create function paid_ads_canary_private.meta_campaign_immutable_hash(p_package jsonb)
returns text
language sql
immutable
strict
security definer
set search_path = ''
as $$
  select paid_ads_canary_private.sha256(pg_catalog.jsonb_build_object(
    'canary_token', p_package ->> 'canary_token',
    'name', p_package #>> '{campaign,name}',
    'objective', p_package #>> '{campaign,objective}',
    'buying_type', p_package #>> '{campaign,buying_type}',
    'special_ad_categories', p_package #> '{campaign,special_ad_categories}'
  )::text);
$$;

create function paid_ads_canary_private.meta_ad_set_immutable_hash(
  p_package jsonb,
  p_campaign_id text
)
returns text
language sql
immutable
strict
security definer
set search_path = ''
as $$
  select paid_ads_canary_private.sha256(pg_catalog.jsonb_build_object(
    'canary_token', p_package ->> 'canary_token',
    'campaign_id', p_campaign_id,
    'name', p_package #>> '{ad_set,name}',
    'billing_event', p_package #>> '{ad_set,billing_event}',
    'optimization_goal', p_package #>> '{ad_set,optimization_goal}',
    'destination_type', p_package #>> '{ad_set,destination_type}',
    'targeting', p_package #> '{ad_set,targeting}',
    'lifetime_budget_minor', p_package #>> '{budget,total_cap_minor}',
    'starts_at', p_package #>> '{schedule,starts_at}',
    'ends_at', p_package #>> '{schedule,ends_at}'
  )::text);
$$;

create function paid_ads_canary_private.meta_ad_immutable_hash(
  p_package jsonb,
  p_ad_set_id text,
  p_provider_creative_id text
)
returns text
language sql
immutable
strict
security definer
set search_path = ''
as $$
  select paid_ads_canary_private.sha256(pg_catalog.jsonb_build_object(
    'canary_token', p_package ->> 'canary_token',
    'ad_set_id', p_ad_set_id,
    'name', creative.value ->> 'ad_name',
    'provider_creative_id', creative.value ->> 'provider_creative_id',
    'provider_creative_hash', creative.value ->> 'provider_creative_hash',
    'destination_url', creative.value ->> 'destination_url'
  )::text)
  from pg_catalog.jsonb_array_elements(p_package -> 'creatives') creative(value)
  where creative.value ->> 'provider_creative_id' = p_provider_creative_id;
$$;

create function paid_ads_canary_private.operation_request_material_is_current(
  p_kind public.paid_ads_canary_operation_kind,
  p_operation_key text,
  p_request jsonb,
  p_package jsonb,
  p_campaign_id text,
  p_ad_set_id text,
  p_ad_ids_by_creative_id jsonb
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_creative_id text;
  v_ad_id text;
begin
  if pg_catalog.jsonb_typeof(p_request) is distinct from 'object' then
    return false;
  end if;
  if p_kind = 'PREFLIGHT_EXACT_SCOPE' then
    return p_request - array['provider_scope'] = '{}'::jsonb
      and p_request -> 'provider_scope' is not distinct from p_package -> 'provider_scope';
  elsif p_kind = 'CREATE_PAUSED_CAMPAIGN' then
    return p_request - array['immutable_fields_hash'] = '{}'::jsonb
      and p_request ->> 'immutable_fields_hash'
        is not distinct from paid_ads_canary_private.meta_campaign_immutable_hash(p_package);
  elsif p_kind = 'VALIDATE_AD_SET' then
    return p_request - array['campaign_id', 'budget', 'schedule', 'ad_set'] = '{}'::jsonb
      and p_campaign_id is not null
      and p_request ->> 'campaign_id' is not distinct from p_campaign_id
      and p_request -> 'budget' is not distinct from p_package -> 'budget'
      and p_request -> 'schedule' is not distinct from p_package -> 'schedule'
      and p_request -> 'ad_set' is not distinct from p_package -> 'ad_set';
  elsif p_kind = 'CREATE_PAUSED_AD_SET' then
    return p_request - array['campaign_id', 'immutable_fields_hash'] = '{}'::jsonb
      and p_campaign_id is not null
      and p_request ->> 'campaign_id' is not distinct from p_campaign_id
      and p_request ->> 'immutable_fields_hash' is not distinct from
        paid_ads_canary_private.meta_ad_set_immutable_hash(p_package, p_campaign_id);
  elsif p_kind in ('CREATE_PAUSED_AD', 'ACTIVATE_AD') then
    v_creative_id := pg_catalog.split_part(p_operation_key, ':', 2);
    if p_kind = 'CREATE_PAUSED_AD' then
      if p_request - array[
        'campaign_id', 'ad_set_id', 'provider_creative_id', 'immutable_fields_hash'
      ] <> '{}'::jsonb then
        return false;
      end if;
    else
      if p_request - array[
        'campaign_id', 'ad_set_id', 'ad_id', 'immutable_fields_hash'
      ] <> '{}'::jsonb then
        return false;
      end if;
      v_ad_id := p_ad_ids_by_creative_id ->> v_creative_id;
    end if;
    return p_campaign_id is not null
      and p_ad_set_id is not null
      and coalesce(v_creative_id, '') ~ '^\d{1,32}$'
      and p_request ->> 'campaign_id' is not distinct from p_campaign_id
      and p_request ->> 'ad_set_id' is not distinct from p_ad_set_id
      and (
        p_kind <> 'CREATE_PAUSED_AD'
        or p_request ->> 'provider_creative_id' is not distinct from v_creative_id
      )
      and (p_kind <> 'ACTIVATE_AD' or p_request ->> 'ad_id' is not distinct from v_ad_id)
      and exists (
        select 1
        from pg_catalog.jsonb_array_elements(p_package -> 'creatives') creative(value)
        where creative.value ->> 'provider_creative_id' = v_creative_id
      )
      and p_request ->> 'immutable_fields_hash' is not distinct from
        paid_ads_canary_private.meta_ad_immutable_hash(p_package, p_ad_set_id, v_creative_id);
  elsif p_kind = 'ACTIVATE_AD_SET' then
    return p_request - array['campaign_id', 'ad_set_id', 'immutable_fields_hash'] = '{}'::jsonb
      and p_campaign_id is not null and p_ad_set_id is not null
      and p_request ->> 'campaign_id' is not distinct from p_campaign_id
      and p_request ->> 'ad_set_id' is not distinct from p_ad_set_id
      and p_request ->> 'immutable_fields_hash' is not distinct from
        paid_ads_canary_private.meta_ad_set_immutable_hash(p_package, p_campaign_id);
  elsif p_kind = 'ACTIVATE_CAMPAIGN' then
    return p_request - array[
      'campaign_id', 'ad_set_id', 'ad_ids_by_creative_id', 'immutable_fields_hash'
    ] = '{}'::jsonb
      and p_campaign_id is not null and p_ad_set_id is not null
      and p_request ->> 'campaign_id' is not distinct from p_campaign_id
      and p_request ->> 'ad_set_id' is not distinct from p_ad_set_id
      and p_request -> 'ad_ids_by_creative_id'
        is not distinct from p_ad_ids_by_creative_id
      and p_request ->> 'immutable_fields_hash' is not distinct from
        paid_ads_canary_private.meta_campaign_immutable_hash(p_package);
  elsif p_kind in ('VERIFY_PAUSED_TREE', 'READ_EXACT_TREE') then
    return p_request - array[
      'campaign_id', 'ad_set_id', 'ad_ids_by_creative_id'
    ] = '{}'::jsonb
      and p_campaign_id is not null and p_ad_set_id is not null
      and p_request ->> 'campaign_id' is not distinct from p_campaign_id
      and p_request ->> 'ad_set_id' is not distinct from p_ad_set_id
      and p_request -> 'ad_ids_by_creative_id'
        is not distinct from p_ad_ids_by_creative_id;
  elsif p_kind in ('READ_STATUS_AND_SPEND', 'VERIFY_CAMPAIGN_PAUSED') then
    return p_request - array['campaign_id'] = '{}'::jsonb
      and p_campaign_id is not null
      and p_request ->> 'campaign_id' is not distinct from p_campaign_id;
  elsif p_kind = 'PAUSE_CAMPAIGN' then
    return p_request - array['campaign_id', 'reason_codes'] = '{}'::jsonb
      and p_campaign_id is not null
      and p_request ->> 'campaign_id' is not distinct from p_campaign_id
      and pg_catalog.jsonb_typeof(p_request -> 'reason_codes') = 'array'
      and pg_catalog.jsonb_array_length(p_request -> 'reason_codes') between 1 and 20
      and not exists (
        select 1 from pg_catalog.jsonb_array_elements(p_request -> 'reason_codes') reason(value)
        where pg_catalog.jsonb_typeof(reason.value) <> 'string'
          or char_length(btrim(reason.value #>> '{}')) not between 1 and 120
      );
  end if;
  return false;
end;
$$;

create function paid_ads_canary_private.operation_key_is_canonical(
  p_kind public.paid_ads_canary_operation_kind,
  p_operation_key text,
  p_package jsonb
)
returns boolean
language sql
immutable
security definer
set search_path = ''
as $$
  select case
    when p_kind = 'PREFLIGHT_EXACT_SCOPE' then
      p_operation_key in (
        'preflight-exact-scope',
        'preflight-before-provisioning',
        'preflight-before-activation'
      )
    when p_kind = 'VALIDATE_AD_SET' then p_operation_key = 'validate-ad-set'
    when p_kind = 'CREATE_PAUSED_CAMPAIGN' then p_operation_key = 'create-paused-campaign'
    when p_kind = 'CREATE_PAUSED_AD_SET' then p_operation_key = 'create-paused-ad-set'
    when p_kind = 'CREATE_PAUSED_AD' then exists (
      select 1
      from pg_catalog.jsonb_array_elements(p_package -> 'creatives') creative(value)
      where p_operation_key = 'create-paused-ad:' || (creative.value ->> 'provider_creative_id')
    )
    when p_kind = 'VERIFY_PAUSED_TREE' then p_operation_key = 'verify-paused-tree'
    when p_kind = 'READ_EXACT_TREE' then
      p_operation_key = 'verify-launch-ready-tree'
      or p_operation_key ~ '^monitor-tree:[A-Za-z0-9._:-]{1,128}$'
    when p_kind = 'ACTIVATE_AD' then exists (
      select 1
      from pg_catalog.jsonb_array_elements(p_package -> 'creatives') creative(value)
      where p_operation_key = 'activate-ad:' || (creative.value ->> 'provider_creative_id')
    )
    when p_kind = 'ACTIVATE_AD_SET' then p_operation_key = 'activate-ad-set'
    when p_kind = 'ACTIVATE_CAMPAIGN' then p_operation_key = 'activate-campaign'
    when p_kind = 'READ_STATUS_AND_SPEND' then
      p_operation_key = 'initial-active-status-and-spend'
      or p_operation_key ~ '^monitor:[A-Za-z0-9._:-]{1,128}$'
    when p_kind = 'PAUSE_CAMPAIGN' then
      p_operation_key ~ '^pause-campaign:[A-Za-z0-9._:-]{1,128}$'
    when p_kind = 'VERIFY_CAMPAIGN_PAUSED' then
      p_operation_key ~ '^verify-pause:[A-Za-z0-9._:-]{1,128}$'
    else false
  end;
$$;

create function public.claim_paid_ads_canary_operation(
  p_run_id uuid,
  p_kind public.paid_ads_canary_operation_kind,
  p_operation_key text,
  p_request_hash text,
  p_request_material jsonb,
  p_authority public.paid_ads_canary_operation_authority,
  p_expected_package_hash text,
  p_expected_approval_id uuid,
  p_expected_account_binding_hash text,
  p_spend_authority_id uuid,
  p_spend_policy_version text,
  p_checked_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_scope record;
  v_run public.paid_ads_canary_runs%rowtype;
  v_canary public.paid_ads_canaries%rowtype;
  v_approval public.paid_ads_canary_approvals%rowtype;
  v_operation paid_ads_canary_private.provider_operations%rowtype;
  v_lease_token uuid := extensions.gen_random_uuid();
  v_allowed boolean := false;
begin
  perform paid_ads_canary_private.require_worker();
  if char_length(btrim(coalesce(p_operation_key, ''))) not between 1 and 240
     or coalesce(p_request_hash, '') !~ '^[a-f0-9]{64}$'
     or pg_catalog.jsonb_typeof(p_request_material) is distinct from 'object'
     or pg_catalog.pg_column_size(p_request_material) > 65536 then
    raise exception using errcode = '22023', message = 'A canonical provider operation key and request hash are required.';
  end if;
  select run.tenant_id, run.business_id into v_scope
  from public.paid_ads_canary_runs run where run.id = p_run_id;
  if not found then
    raise exception using errcode = '23514', message = 'The paid-ads canary run does not exist.';
  end if;
  perform 1
  from public.paid_ads_canary_governors governor
  where governor.tenant_id = v_scope.tenant_id and governor.business_id = v_scope.business_id
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'The paid-ads canary governor is not configured.';
  end if;
  select * into strict v_run
  from public.paid_ads_canary_runs run where run.id = p_run_id for update;
  select * into strict v_canary
  from public.paid_ads_canaries canary where canary.id = v_run.canary_id for update;
  select * into strict v_approval
  from public.paid_ads_canary_approvals approval where approval.id = v_run.approval_id for update;

  if paid_ads_canary_private.operation_key_is_canonical(
    p_kind, p_operation_key, v_canary.package
  ) is distinct from true then
    raise exception using errcode = '42501', message = 'The provider operation key is outside the paid-canary allowlist.';
  end if;
  if paid_ads_canary_private.operation_request_material_is_current(
    p_kind,
    p_operation_key,
    p_request_material,
    v_canary.package,
    v_run.provider_campaign_id,
    v_run.provider_ad_set_id,
    v_run.provider_ad_ids
  ) is distinct from true then
    raise exception using errcode = '42501', message = 'The provider request material escaped the exact approved object graph.';
  end if;

  if p_request_hash is distinct from paid_ads_canary_private.sha256(
    pg_catalog.jsonb_build_object(
      'schema_version', 'paid-ads-canary-operation-request.v0.1',
      'run_id', p_run_id,
      'package_hash', v_canary.package_hash,
      'kind', p_kind,
      'operation_key', p_operation_key,
      'authority', p_authority,
      'request', p_request_material
    )::text
  ) then
    raise exception using errcode = '42501', message = 'The provider request hash does not match its exact request material.';
  end if;

  if p_checked_at is null
     or p_checked_at < now() - interval '30 seconds'
     or p_checked_at > now() + interval '5 seconds'
     or v_run.package_hash is distinct from p_expected_package_hash
     or v_run.approval_id is distinct from p_expected_approval_id
     or v_canary.account_binding_hash is distinct from p_expected_account_binding_hash
     or (
       p_authority = 'GOVERNED_MUTATION'
       and (
         p_spend_authority_id is distinct from v_run.spend_authority_id
         or p_spend_policy_version is distinct from v_run.spend_policy_version
       )
     )
     or (
       p_authority <> 'GOVERNED_MUTATION'
       and (p_spend_authority_id is not null or p_spend_policy_version is not null)
     ) then
    raise exception using errcode = '42501', message = 'The provider claim is not bound to current spend authority.';
  end if;

  v_allowed := paid_ads_canary_private.operation_allowed_in_state(
    p_kind, p_authority, v_canary.state
  );
  if p_authority <> 'EMERGENCY_STOP' then
    if not v_allowed then
      raise exception using errcode = '42501', message = 'The operation is outside this canary state and authority.';
    end if;
    perform paid_ads_canary_private.assert_current_execution_authority(
      p_run_id,
      v_canary.package_hash,
      v_approval.id,
      array[v_canary.state]::public.paid_ads_canary_state[]
    );
  end if;
  if not v_allowed then
    raise exception using errcode = '42501', message = 'The operation is outside this canary state and authority.';
  end if;

  select * into v_operation
  from paid_ads_canary_private.provider_operations operation
  where operation.run_id = p_run_id and operation.operation_key = p_operation_key
  for update;
  if found then
    if v_operation.kind is distinct from p_kind
       or v_operation.request_hash is distinct from p_request_hash
       or v_operation.request_material is distinct from p_request_material
       or v_operation.authority is distinct from p_authority then
      raise exception using errcode = '23505', message = 'Provider operation idempotency key was reused with different authority.';
    end if;
    if v_operation.state = 'SUCCEEDED' then
      return pg_catalog.jsonb_build_object(
        'disposition', 'REPLAY',
        'operation_id', v_operation.id,
        'receipt', v_operation.receipt
      );
    end if;
    if v_operation.state = 'CLAIMED' and p_authority <> 'READ_ONLY' then
      update paid_ads_canary_private.provider_operations
      set state = 'RECONCILIATION_REQUIRED', updated_at = now(),
          error_code = 'PRIOR_CONSEQUENTIAL_CLAIM_UNRESOLVED'
      where id = v_operation.id;
      update public.paid_ads_canaries
      set state = (case
        when p_authority = 'EMERGENCY_STOP' then 'STOP_UNVERIFIED'
        else 'RECONCILIATION_REQUIRED'
      end)::public.paid_ads_canary_state,
      last_state_evidence_hash = p_request_hash
      where id = v_canary.id;
      perform paid_ads_canary_private.append_event(
        v_canary.tenant_id, v_canary.business_id, v_canary.id, v_run.id,
        'RECONCILIATION_REQUIRED',
        pg_catalog.jsonb_build_object(
          'operation_id', v_operation.id,
          'kind', p_kind::text,
          'reason_code', 'PRIOR_CONSEQUENTIAL_CLAIM_UNRESOLVED'
        ),
        null,
        null
      );
      return pg_catalog.jsonb_build_object(
        'disposition', 'BLOCKED',
        'operation_id', v_operation.id,
        'reason_code', 'RECONCILIATION_REQUIRED'
      );
    end if;
    if v_operation.state = 'RECONCILIATION_REQUIRED' then
      return pg_catalog.jsonb_build_object(
        'disposition', 'BLOCKED',
        'operation_id', v_operation.id,
        'reason_code', 'RECONCILIATION_REQUIRED'
      );
    end if;
    update paid_ads_canary_private.provider_operations
    set state = 'CLAIMED', lease_token = v_lease_token,
        lease_expires_at = now() + interval '2 minutes',
        attempt_count = attempt_count + 1, error_code = null, updated_at = now()
    where id = v_operation.id
    returning * into v_operation;
  else
    insert into paid_ads_canary_private.provider_operations (
      tenant_id, business_id, canary_id, run_id, approval_id, kind,
      operation_key, request_hash, request_material, authority, state,
      lease_token, lease_expires_at
    ) values (
      v_canary.tenant_id, v_canary.business_id, v_canary.id, v_run.id,
      v_approval.id, p_kind, btrim(p_operation_key), p_request_hash,
      p_request_material, p_authority, 'CLAIMED', v_lease_token,
      now() + interval '2 minutes'
    ) returning * into v_operation;
  end if;

  perform paid_ads_canary_private.append_event(
    v_canary.tenant_id,
    v_canary.business_id,
    v_canary.id,
    v_run.id,
    'PROVIDER_OPERATION_INTENT',
    pg_catalog.jsonb_build_object(
      'operation_id', v_operation.id,
      'kind', p_kind::text,
      'operation_key', p_operation_key,
      'request_hash', p_request_hash,
      'authority', p_authority::text,
      'attempt_count', v_operation.attempt_count
    ),
    null,
    null
  );
  return pg_catalog.jsonb_build_object(
    'disposition', 'EXECUTE',
    'operation_id', v_operation.id,
    'lease_token', v_lease_token
  );
end;
$$;

create function public.assert_paid_ads_canary_operation_execution_authorized(
  p_run_id uuid,
  p_operation_id uuid,
  p_lease_token uuid,
  p_request_hash text,
  p_expected_kind public.paid_ads_canary_operation_kind,
  p_expected_operation_key text,
  p_expected_package_hash text,
  p_expected_approval_id uuid,
  p_expected_account_binding_hash text,
  p_authority public.paid_ads_canary_operation_authority,
  p_spend_authority_id uuid,
  p_spend_policy_version text,
  p_checked_at timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_run public.paid_ads_canary_runs%rowtype;
  v_canary public.paid_ads_canaries%rowtype;
  v_operation paid_ads_canary_private.provider_operations%rowtype;
  v_current_state public.paid_ads_canary_state;
begin
  perform paid_ads_canary_private.require_worker();
  if p_checked_at is null
     or p_checked_at < now() - interval '30 seconds'
     or p_checked_at > now() + interval '5 seconds'
     or char_length(btrim(coalesce(p_expected_operation_key, ''))) not between 1 and 240
     or p_expected_operation_key is distinct from btrim(p_expected_operation_key) then
    raise exception using errcode = '42501', message = 'The provider execution check is stale.';
  end if;

  if p_authority <> 'EMERGENCY_STOP' then
    select canary.state into v_current_state
    from public.paid_ads_canary_runs run
    join public.paid_ads_canaries canary on canary.id = run.canary_id
    where run.id = p_run_id;
    if not found then
      raise exception using errcode = '42501', message = 'The claimed operation no longer has current execution authority.';
    end if;
    perform paid_ads_canary_private.assert_current_execution_authority(
      p_run_id,
      p_expected_package_hash,
      p_expected_approval_id,
      array[v_current_state]::public.paid_ads_canary_state[]
    );
  else
    perform 1
    from public.paid_ads_canary_governors governor
    join public.paid_ads_canary_runs run
      on run.tenant_id = governor.tenant_id and run.business_id = governor.business_id
    where run.id = p_run_id
    for update of governor, run;
    if not found then
      raise exception using errcode = '42501', message = 'Emergency stop authority is unavailable.';
    end if;
  end if;

  select * into strict v_run
  from public.paid_ads_canary_runs run where run.id = p_run_id for update;
  select * into strict v_canary
  from public.paid_ads_canaries canary where canary.id = v_run.canary_id for update;
  select * into v_operation
  from paid_ads_canary_private.provider_operations operation
  where operation.id = p_operation_id and operation.run_id = p_run_id
  for update;

  if not found
     or v_operation.state <> 'CLAIMED'
     or v_operation.lease_token is distinct from p_lease_token
     or v_operation.lease_expires_at <= now()
     or v_operation.request_hash is distinct from p_request_hash
     or v_operation.request_hash is distinct from paid_ads_canary_private.sha256(
       pg_catalog.jsonb_build_object(
         'schema_version', 'paid-ads-canary-operation-request.v0.1',
         'run_id', v_operation.run_id,
         'package_hash', v_run.package_hash,
         'kind', v_operation.kind,
         'operation_key', v_operation.operation_key,
         'authority', v_operation.authority,
         'request', v_operation.request_material
       )::text
     )
     or v_operation.kind is distinct from p_expected_kind
     or v_operation.operation_key is distinct from p_expected_operation_key
     or paid_ads_canary_private.operation_key_is_canonical(
       v_operation.kind, v_operation.operation_key, v_canary.package
     ) is distinct from true
     or paid_ads_canary_private.operation_request_material_is_current(
       v_operation.kind,
       v_operation.operation_key,
       v_operation.request_material,
       v_canary.package,
       v_run.provider_campaign_id,
       v_run.provider_ad_set_id,
       v_run.provider_ad_ids
     ) is distinct from true
     or v_operation.approval_id is distinct from p_expected_approval_id
     or v_operation.authority is distinct from p_authority
     or v_run.package_hash is distinct from p_expected_package_hash
     or v_run.approval_id is distinct from p_expected_approval_id
     or v_canary.account_binding_hash is distinct from p_expected_account_binding_hash
     or not paid_ads_canary_private.operation_allowed_in_state(
       v_operation.kind, v_operation.authority, v_canary.state
     )
     or (
       p_authority = 'GOVERNED_MUTATION'
       and (
         p_spend_authority_id is distinct from v_run.spend_authority_id
         or p_spend_policy_version is distinct from v_run.spend_policy_version
       )
     )
     or (
       p_authority <> 'GOVERNED_MUTATION'
       and (p_spend_authority_id is not null or p_spend_policy_version is not null)
     ) then
    raise exception using errcode = '42501', message = 'The claimed operation no longer has current execution authority.';
  end if;
  return true;
exception
  when no_data_found then
    raise exception using errcode = '42501', message = 'The claimed operation no longer has current execution authority.';
end;
$$;

create function public.complete_paid_ads_canary_operation(
  p_run_id uuid,
  p_operation_id uuid,
  p_lease_token uuid,
  p_request_hash text,
  p_receipt jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_operation paid_ads_canary_private.provider_operations%rowtype;
  v_run public.paid_ads_canary_runs%rowtype;
  v_canary public.paid_ads_canaries%rowtype;
  v_provider_id text;
  v_creative_id text;
  v_spend bigint;
  v_expected_ads integer;
begin
  perform paid_ads_canary_private.require_worker();
  select * into v_operation
  from paid_ads_canary_private.provider_operations operation
  where operation.id = p_operation_id and operation.run_id = p_run_id
  for update;
  if not found then
    raise exception using errcode = '23514', message = 'The claimed provider operation does not exist.';
  end if;
  select * into strict v_run
  from public.paid_ads_canary_runs run where run.id = p_run_id for update;
  select * into strict v_canary
  from public.paid_ads_canaries canary where canary.id = v_run.canary_id for update;

  if v_operation.state = 'SUCCEEDED' then
    if v_operation.request_hash = p_request_hash
       and v_operation.receipt_hash = p_receipt ->> 'receipt_hash' then
      return p_operation_id;
    end if;
    raise exception using errcode = '23505', message = 'Completed provider operation replay differs from its receipt.';
  end if;
  perform public.assert_paid_ads_canary_operation_execution_authorized(
    p_run_id,
    p_operation_id,
    p_lease_token,
    p_request_hash,
    v_operation.kind,
    v_operation.operation_key,
    v_canary.package_hash,
    v_run.approval_id,
    v_canary.account_binding_hash,
    v_operation.authority,
    case when v_operation.authority = 'GOVERNED_MUTATION' then v_run.spend_authority_id else null end,
    case when v_operation.authority = 'GOVERNED_MUTATION' then v_run.spend_policy_version else null end,
    now()
  );
  if v_operation.state <> 'CLAIMED'
     or v_operation.lease_token is distinct from p_lease_token
     or v_operation.request_hash is distinct from p_request_hash
     or paid_ads_canary_private.receipt_matches_operation(p_operation_id, p_receipt)
        is distinct from true then
    raise exception using errcode = '23514', message = 'The provider receipt is not bound to the exact claimed operation.';
  end if;

  if p_receipt ->> 'receipt_kind' = 'MUTATION'
     and p_receipt ->> 'immutable_fields_hash' is distinct from
       coalesce(
         v_operation.request_material ->> 'immutable_fields_hash',
         paid_ads_canary_private.meta_campaign_immutable_hash(v_canary.package)
       ) then
    raise exception using errcode = '23514', message = 'The provider mutation receipt changed immutable request material.';
  end if;
  if v_operation.kind = 'PREFLIGHT_EXACT_SCOPE' and (
    p_receipt ->> 'account_currency' is distinct from v_canary.account_currency
    or p_receipt ->> 'account_timezone' is distinct from v_canary.account_timezone
    or (p_receipt ->> 'credential_revision')::integer is distinct from v_canary.credential_revision
    or p_receipt ->> 'capability_evidence_hash' is distinct from v_canary.capability_evidence_hash
    or p_receipt -> 'account_active' is distinct from 'true'::jsonb
    or p_receipt -> 'billing_ready' is distinct from 'true'::jsonb
    or pg_catalog.jsonb_typeof(p_receipt -> 'creative_projections') is distinct from 'array'
    or pg_catalog.jsonb_array_length(p_receipt -> 'creative_projections')
       <> pg_catalog.jsonb_array_length(v_canary.package -> 'creatives')
    or exists (
      select 1
      from pg_catalog.jsonb_array_elements(v_canary.package -> 'creatives') creative(value)
      where not exists (
        select 1
        from pg_catalog.jsonb_array_elements(p_receipt -> 'creative_projections') projection(value)
        where projection.value ->> 'provider_creative_id' = creative.value ->> 'provider_creative_id'
          and projection.value ->> 'provider_creative_hash' = creative.value ->> 'provider_creative_hash'
          and projection.value ->> 'destination_url' = creative.value ->> 'destination_url'
          and projection.value - array[
            'provider_creative_id', 'provider_creative_hash', 'destination_url'
          ] = '{}'::jsonb
      )
    )
  ) then
    raise exception using errcode = '23514', message = 'The provider preflight receipt does not prove the exact approved account and creatives.';
  end if;
  if v_operation.kind = 'VALIDATE_AD_SET' and (
    p_receipt ->> 'campaign_id' is distinct from v_operation.request_material ->> 'campaign_id'
    or p_receipt ->> 'validation_status' is distinct from 'VALID'
    or p_receipt -> 'validation_only' is distinct from 'true'::jsonb
    or p_receipt ->> 'lifetime_budget_minor' is distinct from
      v_operation.request_material #>> '{budget,total_cap_minor}'
    or (p_receipt ->> 'ends_at')::timestamptz is distinct from
      (v_operation.request_material #>> '{schedule,ends_at}')::timestamptz
  ) then
    raise exception using errcode = '23514', message = 'The provider validation receipt differs from the exact approved budget or schedule.';
  end if;
  if v_operation.kind in ('VERIFY_PAUSED_TREE', 'READ_EXACT_TREE') and (
    p_receipt #>> '{campaign,provider_object_id}' is distinct from
      v_operation.request_material ->> 'campaign_id'
    or p_receipt #>> '{ad_set,provider_object_id}' is distinct from
      v_operation.request_material ->> 'ad_set_id'
  ) then
    raise exception using errcode = '23514', message = 'The provider tree receipt differs from the exact requested hierarchy.';
  end if;
  if v_operation.kind in ('READ_STATUS_AND_SPEND', 'VERIFY_CAMPAIGN_PAUSED')
     and p_receipt ->> 'campaign_id' is distinct from
       v_operation.request_material ->> 'campaign_id' then
    raise exception using errcode = '23514', message = 'The provider status receipt differs from the exact requested campaign.';
  end if;

  if (p_receipt ->> 'observed_at')::timestamptz > now() + interval '5 minutes' then
    raise exception using errcode = '23514', message = 'The provider receipt observation time is invalid.';
  end if;

  if v_operation.kind = 'CREATE_PAUSED_CAMPAIGN' and (
    p_receipt ->> 'configured_status' is distinct from 'PAUSED'
    or p_receipt ->> 'effective_status' is distinct from 'PAUSED'
  ) then
    raise exception using errcode = '23514', message = 'Provider campaign creation must remain paused.';
  end if;
  if v_operation.kind = 'CREATE_PAUSED_AD_SET' and (
    p_receipt ->> 'configured_status' is distinct from 'PAUSED'
    or coalesce(p_receipt ->> 'effective_status', '') not in ('PAUSED', 'CAMPAIGN_PAUSED')
  ) then
    raise exception using errcode = '23514', message = 'Provider ad-set creation must remain parent-paused.';
  end if;
  if v_operation.kind = 'CREATE_PAUSED_AD' and (
    p_receipt ->> 'configured_status' is distinct from 'PAUSED'
    or coalesce(p_receipt ->> 'effective_status', '') not in (
      'PAUSED', 'CAMPAIGN_PAUSED', 'ADSET_PAUSED'
    )
  ) then
    raise exception using errcode = '23514', message = 'Provider ad creation must remain parent-paused.';
  end if;
  if v_operation.kind = 'ACTIVATE_AD' and (
    p_receipt ->> 'configured_status' is distinct from 'ACTIVE'
    or coalesce(p_receipt ->> 'effective_status', '') not in (
      'PAUSED', 'CAMPAIGN_PAUSED', 'ADSET_PAUSED'
    )
  ) then
    raise exception using errcode = '23514', message = 'Ad activation receipt has an unsafe state.';
  end if;
  if v_operation.kind = 'ACTIVATE_AD_SET' and (
    p_receipt ->> 'configured_status' is distinct from 'ACTIVE'
    or coalesce(p_receipt ->> 'effective_status', '') not in (
      'PAUSED', 'CAMPAIGN_PAUSED'
    )
  ) then
    raise exception using errcode = '23514', message = 'Ad-set activation receipt has an unsafe state.';
  end if;
  if v_operation.kind = 'ACTIVATE_CAMPAIGN' and (
    p_receipt ->> 'configured_status' is distinct from 'ACTIVE'
    or p_receipt ->> 'effective_status' not in ('ACTIVE', 'IN_PROCESS')
  ) then
    raise exception using errcode = '23514', message = 'Campaign activation receipt has an unsafe state.';
  end if;
  if v_operation.kind = 'PAUSE_CAMPAIGN' and (
    p_receipt ->> 'configured_status' is distinct from 'PAUSED'
    or p_receipt ->> 'effective_status' is distinct from 'PAUSED'
  ) then
    raise exception using errcode = '23514', message = 'Emergency pause was not effective.';
  end if;

  if v_operation.kind in ('ACTIVATE_CAMPAIGN', 'PAUSE_CAMPAIGN') and (
    p_receipt ->> 'provider_object_id' is distinct from v_run.provider_campaign_id
    or p_receipt ->> 'object_type' is distinct from 'CAMPAIGN'
    or p_receipt -> 'parent_object_id' is distinct from 'null'::jsonb
  ) then
    raise exception using errcode = '23514', message = 'Campaign mutation receipt escaped the persisted exact campaign.';
  end if;
  if v_operation.kind = 'ACTIVATE_AD_SET' and (
    p_receipt ->> 'provider_object_id' is distinct from v_run.provider_ad_set_id
    or p_receipt ->> 'object_type' is distinct from 'AD_SET'
    or p_receipt ->> 'parent_object_id' is distinct from v_run.provider_campaign_id
  ) then
    raise exception using errcode = '23514', message = 'Ad-set activation receipt escaped the persisted exact hierarchy.';
  end if;
  if v_operation.kind = 'ACTIVATE_AD' then
    v_creative_id := pg_catalog.split_part(v_operation.operation_key, ':', 2);
    if coalesce(v_creative_id, '') !~ '^\d{1,32}$'
       or p_receipt ->> 'provider_object_id'
          is distinct from v_run.provider_ad_ids ->> v_creative_id
       or p_receipt ->> 'object_type' is distinct from 'AD'
       or p_receipt ->> 'parent_object_id' is distinct from v_run.provider_ad_set_id then
      raise exception using errcode = '23514', message = 'Ad activation receipt escaped the persisted exact creative hierarchy.';
    end if;
  end if;

  if v_operation.kind in ('VERIFY_PAUSED_TREE', 'READ_EXACT_TREE') then
    if pg_catalog.jsonb_typeof(p_receipt -> 'ads') is distinct from 'array' then
      raise exception using errcode = '23514', message = 'Exact-tree receipt has no bounded ad array.';
    end if;
    v_expected_ads := pg_catalog.jsonb_array_length(v_canary.package -> 'creatives');
    if p_receipt #>> '{campaign,provider_object_id}' is distinct from v_run.provider_campaign_id
       or p_receipt #>> '{ad_set,provider_object_id}' is distinct from v_run.provider_ad_set_id
       or p_receipt -> 'hierarchy_verified' is distinct from 'true'::jsonb
       or p_receipt -> 'immutable_fields_verified' is distinct from 'true'::jsonb
       or pg_catalog.jsonb_array_length(p_receipt -> 'ads') <> v_expected_ads
       or (
         select count(distinct ad.value ->> 'provider_object_id')
         from pg_catalog.jsonb_array_elements(p_receipt -> 'ads') ad(value)
       ) <> v_expected_ads
       or exists (
         select 1
         from pg_catalog.jsonb_array_elements(p_receipt -> 'ads') ad(value)
         where coalesce(ad.value ->> 'provider_object_id', '') !~ '^\d{1,32}$'
            or not exists (
              select 1
              from pg_catalog.jsonb_each_text(v_run.provider_ad_ids) expected(creative_id, provider_id)
              where expected.provider_id = ad.value ->> 'provider_object_id'
            )
       ) then
      raise exception using errcode = '23514', message = 'Exact-tree receipt escaped the persisted approved object graph.';
    end if;
    if v_operation.kind = 'VERIFY_PAUSED_TREE' and (
      p_receipt #>> '{campaign,configured_status}' is distinct from 'PAUSED'
      or p_receipt #>> '{campaign,effective_status}' is distinct from 'PAUSED'
      or p_receipt #>> '{ad_set,configured_status}' is distinct from 'PAUSED'
      or coalesce(p_receipt #>> '{ad_set,effective_status}', '') not in ('PAUSED', 'CAMPAIGN_PAUSED')
      or exists (
        select 1 from pg_catalog.jsonb_array_elements(p_receipt -> 'ads') ad(value)
        where ad.value ->> 'configured_status' is distinct from 'PAUSED'
           or coalesce(ad.value ->> 'effective_status', '') not in (
             'PAUSED', 'CAMPAIGN_PAUSED', 'ADSET_PAUSED'
           )
      )
    ) then
      raise exception using errcode = '23514', message = 'Paused-tree receipt is not fully parent-paused.';
    end if;
    if v_operation.kind = 'READ_EXACT_TREE' and (
      (
        v_canary.state = 'ACTIVATING'
        and not (
          p_receipt #>> '{campaign,configured_status}' = 'PAUSED'
          and p_receipt #>> '{campaign,effective_status}' = 'PAUSED'
          and p_receipt #>> '{ad_set,configured_status}' = 'ACTIVE'
          and coalesce(p_receipt #>> '{ad_set,effective_status}', '') in ('PAUSED', 'CAMPAIGN_PAUSED')
          and not exists (
            select 1 from pg_catalog.jsonb_array_elements(p_receipt -> 'ads') ad(value)
            where ad.value ->> 'configured_status' is distinct from 'ACTIVE'
               or coalesce(ad.value ->> 'effective_status', '') not in (
                 'PAUSED', 'CAMPAIGN_PAUSED', 'ADSET_PAUSED'
               )
          )
        )
      )
      or (
        v_canary.state = 'RUNNING'
        and not (
          p_receipt #>> '{campaign,configured_status}' = 'ACTIVE'
          and p_receipt #>> '{campaign,effective_status}' = 'ACTIVE'
          and p_receipt #>> '{ad_set,configured_status}' = 'ACTIVE'
          and p_receipt #>> '{ad_set,effective_status}' = 'ACTIVE'
          and not exists (
            select 1 from pg_catalog.jsonb_array_elements(p_receipt -> 'ads') ad(value)
            where ad.value ->> 'configured_status' is distinct from 'ACTIVE'
               or ad.value ->> 'effective_status' is distinct from 'ACTIVE'
          )
        )
      )
    ) then
      raise exception using errcode = '23514', message = 'Exact-tree receipt is not safe for the current canary state.';
    end if;
  end if;

  v_provider_id := p_receipt ->> 'provider_object_id';
  if v_operation.kind = 'CREATE_PAUSED_CAMPAIGN' then
    if coalesce(v_provider_id, '') !~ '^\d{1,32}$'
       or (v_run.provider_campaign_id is not null and v_run.provider_campaign_id <> v_provider_id)
       or p_receipt ->> 'object_type' is distinct from 'CAMPAIGN'
       or p_receipt -> 'parent_object_id' is distinct from 'null'::jsonb then
      raise exception using errcode = '23514', message = 'Campaign receipt changed the exact canary tree.';
    end if;
    update public.paid_ads_canary_runs set provider_campaign_id = v_provider_id
    where id = p_run_id;
  elsif v_operation.kind = 'CREATE_PAUSED_AD_SET' then
    if coalesce(v_provider_id, '') !~ '^\d{1,32}$'
       or v_run.provider_campaign_id is null
       or p_receipt ->> 'parent_object_id' is distinct from v_run.provider_campaign_id
       or p_receipt ->> 'object_type' is distinct from 'AD_SET'
       or (v_run.provider_ad_set_id is not null and v_run.provider_ad_set_id <> v_provider_id) then
      raise exception using errcode = '23514', message = 'Ad-set receipt changed the exact canary tree.';
    end if;
    update public.paid_ads_canary_runs set provider_ad_set_id = v_provider_id
    where id = p_run_id;
  elsif v_operation.kind = 'CREATE_PAUSED_AD' then
    v_creative_id := pg_catalog.split_part(v_operation.operation_key, ':', 2);
    if coalesce(v_provider_id, '') !~ '^\d{1,32}$'
       or coalesce(v_creative_id, '') !~ '^\d{1,32}$'
       or v_run.provider_ad_set_id is null
       or p_receipt ->> 'parent_object_id' is distinct from v_run.provider_ad_set_id
       or p_receipt ->> 'object_type' is distinct from 'AD'
       or not exists (
         select 1 from pg_catalog.jsonb_array_elements(v_canary.package -> 'creatives') creative(value)
         where value ->> 'provider_creative_id' = v_creative_id
       )
       or (
         v_run.provider_ad_ids ? v_creative_id
         and v_run.provider_ad_ids ->> v_creative_id <> v_provider_id
       ) then
      raise exception using errcode = '23514', message = 'Ad receipt changed the exact approved creative tree.';
    end if;
    update public.paid_ads_canary_runs
    set provider_ad_ids = provider_ad_ids || pg_catalog.jsonb_build_object(v_creative_id, v_provider_id)
    where id = p_run_id;
  elsif v_operation.kind in ('READ_STATUS_AND_SPEND', 'VERIFY_CAMPAIGN_PAUSED') then
    if p_receipt ->> 'campaign_id' is distinct from v_run.provider_campaign_id
       or p_receipt ->> 'account_currency' is distinct from v_canary.account_currency
       or coalesce(p_receipt ->> 'spend_minor', '') !~ '^(0|[1-9]\d{0,17})$' then
      raise exception using errcode = '23514', message = 'Status and spend receipt escaped the exact campaign or currency.';
    end if;
    v_spend := (p_receipt ->> 'spend_minor')::bigint;
    if v_spend < v_run.last_spend_minor then
      raise exception using errcode = '23514', message = 'Provider spend cannot move backwards.';
    end if;
    update public.paid_ads_canary_runs set last_spend_minor = v_spend where id = p_run_id;
    if v_spend >= v_canary.hard_stop_minor
       and v_canary.state not in ('STOP_REQUESTED', 'STOP_UNVERIFIED', 'STOPPED_VERIFIED') then
      update public.paid_ads_canaries
      set state = 'STOP_REQUESTED', stop_reason_codes = array['SPEND_CEILING_REACHED']::text[]
      where id = v_canary.id;
    end if;
  end if;

  update paid_ads_canary_private.provider_operations
  set state = 'SUCCEEDED', receipt = p_receipt,
      receipt_hash = p_receipt ->> 'receipt_hash', completed_at = now(),
      lease_token = null, lease_expires_at = null, error_code = null, updated_at = now()
  where id = p_operation_id;

  perform paid_ads_canary_private.append_event(
    v_canary.tenant_id,
    v_canary.business_id,
    v_canary.id,
    p_run_id,
    'PROVIDER_OPERATION_SUCCEEDED',
    pg_catalog.jsonb_build_object(
      'operation_id', p_operation_id,
      'kind', v_operation.kind::text,
      'request_hash', p_request_hash,
      'receipt_hash', p_receipt ->> 'receipt_hash'
    ),
    null,
    null
  );
  return p_operation_id;
end;
$$;

create function public.fail_paid_ads_canary_operation(
  p_run_id uuid,
  p_operation_id uuid,
  p_lease_token uuid,
  p_request_hash text,
  p_error_code text,
  p_outcome text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_operation paid_ads_canary_private.provider_operations%rowtype;
  v_run public.paid_ads_canary_runs%rowtype;
  v_canary public.paid_ads_canaries%rowtype;
  v_next_operation_state public.paid_ads_canary_operation_state;
begin
  perform paid_ads_canary_private.require_worker();
  select * into v_operation
  from paid_ads_canary_private.provider_operations operation
  where operation.id = p_operation_id and operation.run_id = p_run_id
  for update;
  if not found then
    raise exception using errcode = '23514', message = 'The claimed provider operation does not exist.';
  end if;
  select * into strict v_run from public.paid_ads_canary_runs run
  where run.id = p_run_id for update;
  select * into strict v_canary from public.paid_ads_canaries canary
  where canary.id = v_run.canary_id for update;
  if v_operation.state <> 'CLAIMED'
     or v_operation.lease_token is distinct from p_lease_token
     or v_operation.request_hash is distinct from p_request_hash
     or p_outcome not in ('DEFINITELY_NOT_APPLIED', 'UNKNOWN')
     or char_length(btrim(coalesce(p_error_code, ''))) not between 1 and 120 then
    raise exception using errcode = '23514', message = 'Provider failure does not match the exact claimed operation.';
  end if;

  v_next_operation_state := (case
    when p_outcome = 'UNKNOWN' then 'RECONCILIATION_REQUIRED'
    else 'FAILED_SAFE'
  end)::public.paid_ads_canary_operation_state;
  update paid_ads_canary_private.provider_operations
  set state = v_next_operation_state, error_code = btrim(p_error_code),
      lease_token = null, lease_expires_at = null, completed_at = now(), updated_at = now()
  where id = p_operation_id;
  if p_outcome = 'UNKNOWN' then
    update public.paid_ads_canaries
    set state = (case
      when v_operation.authority = 'EMERGENCY_STOP' then 'STOP_UNVERIFIED'
      else 'RECONCILIATION_REQUIRED'
    end)::public.paid_ads_canary_state,
    last_state_evidence_hash = p_request_hash
    where id = v_canary.id;
  end if;
  perform paid_ads_canary_private.append_event(
    v_canary.tenant_id,
    v_canary.business_id,
    v_canary.id,
    p_run_id,
    case when p_outcome = 'UNKNOWN' then 'RECONCILIATION_REQUIRED' else 'PROVIDER_OPERATION_FAILED_SAFE' end,
    pg_catalog.jsonb_build_object(
      'operation_id', p_operation_id,
      'kind', v_operation.kind::text,
      'error_code', btrim(p_error_code),
      'outcome', p_outcome
    ),
    null,
    null
  );
  return p_operation_id;
end;
$$;

create function public.transition_paid_ads_canary_run(
  p_run_id uuid,
  p_expected_from_state public.paid_ads_canary_state,
  p_to_state public.paid_ads_canary_state,
  p_reason_code text,
  p_evidence_hash text
)
returns public.paid_ads_canary_state
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_run public.paid_ads_canary_runs%rowtype;
  v_canary public.paid_ads_canaries%rowtype;
  v_expected_ads integer;
begin
  perform paid_ads_canary_private.require_worker();
  select * into strict v_run from public.paid_ads_canary_runs run
  where run.id = p_run_id for update;
  select * into strict v_canary from public.paid_ads_canaries canary
  where canary.id = v_run.canary_id for update;
  if v_canary.state <> p_expected_from_state
     or paid_ads_canary_private.transition_allowed(v_canary.state, p_to_state) is distinct from true
     or p_to_state in ('STOPPED_VERIFIED', 'STOP_UNVERIFIED')
     or char_length(btrim(coalesce(p_reason_code, ''))) not between 1 and 120
     or coalesce(p_evidence_hash, '') !~ '^[a-f0-9]{64}$' then
    raise exception using errcode = '55000', message = 'The requested canary state transition is not allowed.';
  end if;

  if p_to_state = 'PREFLIGHTED' and not exists (
    select 1 from paid_ads_canary_private.provider_operations operation
    where operation.run_id = p_run_id and operation.kind = 'PREFLIGHT_EXACT_SCOPE'
      and operation.state = 'SUCCEEDED'
  ) then
    raise exception using errcode = '23514', message = 'Exact account preflight evidence is required.';
  end if;

  if p_to_state = 'READY_TO_ACTIVATE' then
    v_expected_ads := pg_catalog.jsonb_array_length(v_canary.package -> 'creatives');
    if v_run.provider_campaign_id is null
       or v_run.provider_ad_set_id is null
       or not exists (
         select 1 from paid_ads_canary_private.provider_operations operation
         where operation.run_id = p_run_id and operation.kind = 'VALIDATE_AD_SET'
           and operation.state = 'SUCCEEDED'
           and operation.receipt ->> 'campaign_id' = v_run.provider_campaign_id
       )
       or (
         select count(*) from pg_catalog.jsonb_object_keys(v_run.provider_ad_ids)
       ) <> v_expected_ads
       or not exists (
         select 1 from paid_ads_canary_private.provider_operations operation
         where operation.run_id = p_run_id and operation.kind = 'VERIFY_PAUSED_TREE'
           and operation.state = 'SUCCEEDED'
           and operation.receipt #>> '{campaign,configured_status}' = 'PAUSED'
           and operation.receipt #>> '{campaign,effective_status}' = 'PAUSED'
           and operation.receipt #>> '{ad_set,configured_status}' = 'PAUSED'
           and operation.receipt #>> '{ad_set,effective_status}' in ('PAUSED', 'CAMPAIGN_PAUSED')
           and pg_catalog.jsonb_array_length(operation.receipt -> 'ads') = v_expected_ads
           and not exists (
             select 1
             from pg_catalog.jsonb_array_elements(operation.receipt -> 'ads') as ad(value)
             where ad.value ->> 'configured_status' is distinct from 'PAUSED'
                or coalesce(ad.value ->> 'effective_status', '') not in (
                  'PAUSED', 'CAMPAIGN_PAUSED', 'ADSET_PAUSED'
                )
           )
       ) then
      raise exception using errcode = '23514', message = 'The exact two-or-three-ad paused tree has not been verified.';
    end if;
  end if;

  if p_to_state = 'ACTIVATING' then
    perform public.assert_paid_ads_canary_activation_ready(
      p_run_id, v_canary.package_hash, v_run.approval_id
    );
  end if;
  if p_to_state = 'RUNNING' and not (
    exists (
      select 1 from paid_ads_canary_private.provider_operations operation
      where operation.run_id = p_run_id and operation.kind = 'READ_EXACT_TREE'
        and operation.operation_key = 'verify-launch-ready-tree'
        and operation.state = 'SUCCEEDED'
    ) and exists (
      select 1 from paid_ads_canary_private.provider_operations operation
      where operation.run_id = p_run_id and operation.kind = 'ACTIVATE_CAMPAIGN'
        and operation.state = 'SUCCEEDED'
        and operation.receipt ->> 'provider_object_id' = v_run.provider_campaign_id
        and operation.receipt ->> 'configured_status' = 'ACTIVE'
    ) and exists (
      select 1 from paid_ads_canary_private.provider_operations operation
      where operation.run_id = p_run_id and operation.kind = 'READ_STATUS_AND_SPEND'
        and operation.state = 'SUCCEEDED'
        and operation.receipt ->> 'campaign_id' = v_run.provider_campaign_id
        and operation.receipt ->> 'configured_status' = 'ACTIVE'
        and operation.receipt ->> 'effective_status' = 'ACTIVE'
    )
  ) then
    raise exception using errcode = '23514', message = 'The exact campaign is not verified active.';
  end if;

  update public.paid_ads_canaries
  set state = p_to_state, last_state_evidence_hash = p_evidence_hash
  where id = v_canary.id;
  if p_to_state = 'RUNNING' then
    update public.paid_ads_canary_runs
    set monitoring_started_at = coalesce(monitoring_started_at, now()),
        last_monitor_observed_at = coalesce(last_monitor_observed_at, now()),
        updated_at = now()
    where id = p_run_id;
  end if;
  perform paid_ads_canary_private.append_event(
    v_canary.tenant_id,
    v_canary.business_id,
    v_canary.id,
    p_run_id,
    'STATE_TRANSITIONED',
    pg_catalog.jsonb_build_object(
      'from_state', p_expected_from_state::text,
      'to_state', p_to_state::text,
      'reason_code', btrim(p_reason_code),
      'evidence_hash', p_evidence_hash
    ),
    null,
    null
  );
  return p_to_state;
end;
$$;

create function public.request_paid_ads_canary_stop(
  p_run_id uuid,
  p_reason_codes text[],
  p_request_id uuid
)
returns public.paid_ads_canary_state
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_run public.paid_ads_canary_runs%rowtype;
  v_canary public.paid_ads_canaries%rowtype;
  v_reason text;
  v_normalized_reasons text[];
  v_existing_payload jsonb;
  v_is_worker boolean := coalesce(
    pg_catalog.current_setting('request.jwt.claim.role', true), ''
  ) = 'service_role';
begin
  select * into strict v_run from public.paid_ads_canary_runs run
  where run.id = p_run_id for update;
  select * into strict v_canary from public.paid_ads_canaries canary
  where canary.id = v_run.canary_id for update;
  if not v_is_worker then
    perform paid_ads_canary_private.require_actor(
      v_canary.tenant_id,
      v_canary.business_id,
      array['owner', 'admin']::public.tenant_role[]
    );
  end if;
  if p_request_id is null
     or coalesce(cardinality(p_reason_codes), 0) not between 1 and 20 then
    raise exception using errcode = '22023', message = 'One to twenty stop reason codes are required.';
  end if;
  foreach v_reason in array p_reason_codes loop
    if v_reason !~ '^[A-Z0-9_]{1,120}$' then
      raise exception using errcode = '22023', message = 'Stop reason codes must be bounded constants.';
    end if;
  end loop;
  select array_agg(distinct reason order by reason)
  into v_normalized_reasons
  from pg_catalog.unnest(p_reason_codes) reason;

  select event.payload into v_existing_payload
  from public.audit_logs audit
  join public.paid_ads_canary_events event
    on event.id::text = audit.metadata ->> 'event_id'
  where audit.tenant_id = v_canary.tenant_id
    and audit.action = 'paid_ads_canary.safety_stop_requested'
    and audit.entity_id = v_canary.id
    and audit.request_id = p_request_id::text
    and event.run_id = p_run_id
  limit 1;
  if found then
    if v_existing_payload -> 'reason_codes'
         is distinct from pg_catalog.to_jsonb(v_normalized_reasons) then
      raise exception using errcode = '23505', message = 'The stop request idempotency key was reused with different reasons.';
    end if;
    return v_canary.state;
  end if;
  if v_canary.state in ('STOPPED_VERIFIED', 'BLOCKED', 'EXPIRED', 'CANCELLED') then
    return v_canary.state;
  end if;
  update public.paid_ads_canaries
  set state = 'STOP_REQUESTED',
      stop_reason_codes = v_normalized_reasons
  where id = v_canary.id;
  perform paid_ads_canary_private.append_event(
    v_canary.tenant_id,
    v_canary.business_id,
    v_canary.id,
    p_run_id,
    'SAFETY_STOP_REQUESTED',
    pg_catalog.jsonb_build_object('reason_codes', v_normalized_reasons),
    case when v_is_worker then null else auth.uid() end,
    p_request_id::text
  );
  return 'STOP_REQUESTED'::public.paid_ads_canary_state;
end;
$$;

create function public.mark_paid_ads_canary_stop_unverified(
  p_run_id uuid,
  p_reason_code text,
  p_evidence_hash text
)
returns public.paid_ads_canary_state
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_run public.paid_ads_canary_runs%rowtype;
  v_canary public.paid_ads_canaries%rowtype;
begin
  perform paid_ads_canary_private.require_worker();
  select * into strict v_run from public.paid_ads_canary_runs run
  where run.id = p_run_id for update;
  select * into strict v_canary from public.paid_ads_canaries canary
  where canary.id = v_run.canary_id for update;
  if char_length(btrim(coalesce(p_reason_code, ''))) not between 1 and 120
     or coalesce(p_evidence_hash, '') !~ '^[a-f0-9]{64}$'
     or v_canary.state not in ('STOP_REQUESTED', 'STOP_UNVERIFIED', 'RECONCILIATION_REQUIRED') then
    raise exception using errcode = '55000', message = 'An unverified stop requires an unresolved stop attempt.';
  end if;
  update public.paid_ads_canaries
  set state = 'STOP_UNVERIFIED', last_state_evidence_hash = p_evidence_hash
  where id = v_canary.id;
  perform paid_ads_canary_private.append_event(
    v_canary.tenant_id, v_canary.business_id, v_canary.id, p_run_id,
    'STOP_UNVERIFIED',
    pg_catalog.jsonb_build_object('reason_code', btrim(p_reason_code), 'evidence_hash', p_evidence_hash),
    null,
    null
  );
  return 'STOP_UNVERIFIED'::public.paid_ads_canary_state;
end;
$$;

create function public.confirm_paid_ads_canary_stopped(
  p_run_id uuid,
  p_campaign_id text,
  p_pause_receipt_hash text,
  p_verification_receipt_hash text
)
returns public.paid_ads_canary_state
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_run public.paid_ads_canary_runs%rowtype;
  v_canary public.paid_ads_canaries%rowtype;
begin
  perform paid_ads_canary_private.require_worker();
  select * into strict v_run from public.paid_ads_canary_runs run
  where run.id = p_run_id for update;
  select * into strict v_canary from public.paid_ads_canaries canary
  where canary.id = v_run.canary_id for update;
  if v_canary.state not in ('STOP_REQUESTED', 'STOP_UNVERIFIED')
     or v_run.provider_campaign_id is distinct from p_campaign_id
     or coalesce(p_pause_receipt_hash, '') !~ '^[a-f0-9]{64}$'
     or coalesce(p_verification_receipt_hash, '') !~ '^[a-f0-9]{64}$'
     or not exists (
       select 1 from paid_ads_canary_private.provider_operations operation
       where operation.run_id = p_run_id
         and operation.kind = 'PAUSE_CAMPAIGN'
         and operation.state = 'SUCCEEDED'
         and operation.receipt_hash = p_pause_receipt_hash
         and operation.receipt ->> 'provider_object_id' = p_campaign_id
         and operation.receipt ->> 'configured_status' = 'PAUSED'
         and operation.receipt ->> 'effective_status' = 'PAUSED'
     )
     or not exists (
       select 1 from paid_ads_canary_private.provider_operations operation
       where operation.run_id = p_run_id
         and operation.kind in ('READ_STATUS_AND_SPEND', 'VERIFY_CAMPAIGN_PAUSED')
         and operation.state = 'SUCCEEDED'
         and operation.receipt_hash = p_verification_receipt_hash
         and operation.receipt ->> 'campaign_id' = p_campaign_id
         and operation.receipt ->> 'configured_status' = 'PAUSED'
         and operation.receipt ->> 'effective_status' = 'PAUSED'
     ) then
    raise exception using errcode = '23514', message = 'The exact Meta campaign pause has not been read back and verified.';
  end if;
  update public.paid_ads_canaries
  set state = 'STOPPED_VERIFIED', stopped_at = now(),
      last_state_evidence_hash = p_verification_receipt_hash
  where id = v_canary.id;
  update public.paid_ads_canary_spend_reservations
  set state = 'RELEASED', released_at = now()
  where run_id = p_run_id and state = 'RESERVED';
  perform paid_ads_canary_private.append_event(
    v_canary.tenant_id, v_canary.business_id, v_canary.id, p_run_id,
    'CAMPAIGN_PAUSE_VERIFIED',
    pg_catalog.jsonb_build_object(
      'campaign_id', p_campaign_id,
      'pause_receipt_hash', p_pause_receipt_hash,
      'verification_receipt_hash', p_verification_receipt_hash
    ),
    null,
    null
  );
  return 'STOPPED_VERIFIED'::public.paid_ads_canary_state;
end;
$$;

create function public.mark_paid_ads_canary_reconciliation_required(
  p_run_id uuid,
  p_operation_id uuid,
  p_reason_code text
)
returns public.paid_ads_canary_state
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_run public.paid_ads_canary_runs%rowtype;
  v_canary public.paid_ads_canaries%rowtype;
begin
  perform paid_ads_canary_private.require_worker();
  select * into strict v_run from public.paid_ads_canary_runs run
  where run.id = p_run_id for update;
  select * into strict v_canary from public.paid_ads_canaries canary
  where canary.id = v_run.canary_id for update;
  if char_length(btrim(coalesce(p_reason_code, ''))) not between 1 and 120
     or not exists (
       select 1 from paid_ads_canary_private.provider_operations operation
       where operation.id = p_operation_id and operation.run_id = p_run_id
     ) then
    raise exception using errcode = '23514', message = 'Reconciliation must identify a durable provider operation.';
  end if;
  update paid_ads_canary_private.provider_operations
  set state = 'RECONCILIATION_REQUIRED', error_code = btrim(p_reason_code), updated_at = now()
  where id = p_operation_id and state <> 'SUCCEEDED';
  update public.paid_ads_canaries
  set state = (case
    when v_canary.state in ('STOP_REQUESTED', 'STOP_UNVERIFIED') then 'STOP_UNVERIFIED'
    else 'RECONCILIATION_REQUIRED'
  end)::public.paid_ads_canary_state
  where id = v_canary.id;
  perform paid_ads_canary_private.append_event(
    v_canary.tenant_id, v_canary.business_id, v_canary.id, p_run_id,
    'RECONCILIATION_REQUIRED',
    pg_catalog.jsonb_build_object('operation_id', p_operation_id, 'reason_code', btrim(p_reason_code)),
    null,
    null
  );
  return (case
    when v_canary.state in ('STOP_REQUESTED', 'STOP_UNVERIFIED') then 'STOP_UNVERIFIED'
    else 'RECONCILIATION_REQUIRED'
  end)::public.paid_ads_canary_state;
end;
$$;

create function public.record_paid_ads_canary_monitoring_snapshot(
  p_run_id uuid,
  p_monitor_id uuid,
  p_receipt jsonb,
  p_measurement_health jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_scope record;
  v_governor public.paid_ads_canary_governors%rowtype;
  v_run public.paid_ads_canary_runs%rowtype;
  v_canary public.paid_ads_canaries%rowtype;
  v_approval public.paid_ads_canary_approvals%rowtype;
  v_existing public.paid_ads_canary_monitoring_snapshots%rowtype;
  v_snapshot public.measurement_snapshots%rowtype;
  v_launch_snapshot public.measurement_snapshots%rowtype;
  v_receipt_hash text;
  v_health_hash text;
  v_spend bigint;
  v_health_quality_ids uuid[];
  v_quality_count integer;
  v_quality_valid boolean;
  v_definition_drift boolean;
  v_snapshot_descends_from_launch boolean;
  v_reasons text[] := array[]::text[];
  v_provider_fresh boolean;
begin
  perform paid_ads_canary_private.require_worker();
  select run.tenant_id, run.business_id into v_scope
  from public.paid_ads_canary_runs run where run.id = p_run_id;
  if not found then
    raise exception using errcode = '23514', message = 'The paid-ads canary run does not exist.';
  end if;
  select * into v_governor
  from public.paid_ads_canary_governors governor
  where governor.tenant_id = v_scope.tenant_id and governor.business_id = v_scope.business_id
  for update;
  select * into strict v_run from public.paid_ads_canary_runs run
  where run.id = p_run_id for update;
  select * into strict v_canary from public.paid_ads_canaries canary
  where canary.id = v_run.canary_id for update;
  select * into strict v_approval from public.paid_ads_canary_approvals approval
  where approval.id = v_run.approval_id for update;

  select * into v_existing
  from public.paid_ads_canary_monitoring_snapshots snapshot
  where snapshot.id = p_monitor_id
  for update;
  if found then
    if v_existing.run_id = p_run_id
       and v_existing.receipt_hash = p_receipt ->> 'receipt_hash'
       and v_existing.measurement_health_hash = p_measurement_health ->> 'assessment_hash' then
      return pg_catalog.jsonb_build_object(
        'stop_required', cardinality(v_existing.stop_reason_codes) > 0,
        'reason_codes', v_existing.stop_reason_codes
      );
    end if;
    raise exception using errcode = '23505', message = 'Monitoring idempotency key was reused with different evidence.';
  end if;

  v_receipt_hash := p_receipt ->> 'receipt_hash';
  if coalesce(v_receipt_hash, '') !~ '^[a-f0-9]{64}$'
     or p_receipt ->> 'receipt_kind' is distinct from 'STATUS_AND_SPEND'
     or p_receipt ->> 'campaign_id' is distinct from v_run.provider_campaign_id
     or p_receipt ->> 'account_currency' is distinct from v_canary.account_currency
     or p_receipt -> 'attribution_is_incrementality' is distinct from 'false'::jsonb
     or p_receipt ->> 'campaign_payload_hash'
        is distinct from paid_ads_canary_private.sha256((v_canary.package -> 'campaign')::text)
     or not exists (
       select 1 from paid_ads_canary_private.provider_operations operation
       where operation.run_id = p_run_id
         and operation.kind = 'READ_STATUS_AND_SPEND'
         and operation.operation_key = 'monitor:' || p_monitor_id::text
         and operation.state = 'SUCCEEDED'
         and operation.receipt_hash = v_receipt_hash
         and operation.receipt = p_receipt
     )
     or not exists (
       select 1 from paid_ads_canary_private.provider_operations operation
       where operation.run_id = p_run_id
         and operation.kind = 'READ_EXACT_TREE'
         and operation.operation_key = 'monitor-tree:' || p_monitor_id::text
         and operation.state = 'SUCCEEDED'
         and operation.receipt #>> '{campaign,configured_status}' = 'ACTIVE'
         and operation.receipt #>> '{campaign,effective_status}' = 'ACTIVE'
         and operation.receipt #>> '{ad_set,configured_status}' = 'ACTIVE'
         and operation.receipt #>> '{ad_set,effective_status}' = 'ACTIVE'
         and not exists (
           select 1
           from pg_catalog.jsonb_array_elements(operation.receipt -> 'ads') ad(value)
           where ad.value ->> 'configured_status' is distinct from 'ACTIVE'
              or ad.value ->> 'effective_status' is distinct from 'ACTIVE'
         )
     ) then
    raise exception using errcode = '23514', message = 'Monitoring must use an exact persisted status-and-spend receipt.';
  end if;
  if coalesce(p_receipt ->> 'spend_minor', '') !~ '^(0|[1-9]\d{0,17})$' then
    raise exception using errcode = '23514', message = 'Monitoring spend is not a canonical minor-unit amount.';
  end if;
  v_spend := (p_receipt ->> 'spend_minor')::bigint;
  v_provider_fresh :=
    (p_receipt ->> 'observed_at')::timestamptz
      between now() - interval '10 minutes' and now() + interval '1 minute';

  if pg_catalog.jsonb_typeof(p_measurement_health) is distinct from 'object'
     or not (p_measurement_health ?& array[
       'schema_version', 'tenant_id', 'business_id', 'canary_id', 'run_id',
       'measurement_snapshot_id', 'measurement_snapshot_hash',
       'quality_assessment_ids', 'observed_at', 'measurement_healthy',
       'tracking_definition_unchanged', 'guardrail_healthy', 'evidence_source',
       'simulated', 'attribution_is_incrementality', 'assessment_hash'
     ])
     or p_measurement_health - array[
       'schema_version', 'tenant_id', 'business_id', 'canary_id', 'run_id',
       'measurement_snapshot_id', 'measurement_snapshot_hash',
       'quality_assessment_ids', 'observed_at', 'measurement_healthy',
       'tracking_definition_unchanged', 'guardrail_healthy', 'evidence_source',
       'simulated', 'attribution_is_incrementality', 'assessment_hash'
     ] <> '{}'::jsonb
     or p_measurement_health ->> 'schema_version'
        is distinct from 'paid-ads-canary-measurement-health.v0.1'
     or p_measurement_health ->> 'tenant_id' is distinct from v_canary.tenant_id::text
     or p_measurement_health ->> 'business_id' is distinct from v_canary.business_id::text
     or p_measurement_health ->> 'canary_id' is distinct from v_canary.id::text
     or p_measurement_health ->> 'run_id' is distinct from v_run.id::text
     or p_measurement_health ->> 'evidence_source' is distinct from 'FIRST_PARTY_MEASUREMENT'
     or p_measurement_health -> 'simulated' is distinct from 'false'::jsonb
     or p_measurement_health -> 'attribution_is_incrementality' is distinct from 'false'::jsonb
     or pg_catalog.jsonb_typeof(p_measurement_health -> 'quality_assessment_ids') is distinct from 'array'
     or pg_catalog.jsonb_array_length(p_measurement_health -> 'quality_assessment_ids') not between 1 and 20
     or coalesce(p_measurement_health ->> 'assessment_hash', '') !~ '^[a-f0-9]{64}$'
     or paid_ads_canary_private.sha256((p_measurement_health - 'assessment_hash')::text)
        is distinct from p_measurement_health ->> 'assessment_hash'
     or (p_measurement_health ->> 'observed_at')::timestamptz
        not between now() - interval '10 minutes' and now() + interval '1 minute' then
    raise exception using errcode = '23514', message = 'The first-party monitoring health evidence is invalid, simulated, or stale.';
  end if;
  v_health_hash := p_measurement_health ->> 'assessment_hash';
  select array_agg(value::uuid order by value)
  into v_health_quality_ids
  from pg_catalog.jsonb_array_elements_text(
    p_measurement_health -> 'quality_assessment_ids'
  ) quality_id(value);
  if v_health_quality_ids is null
     or cardinality(v_health_quality_ids) not between 1 and 20
     or cardinality(v_health_quality_ids) is distinct from (
       select count(distinct quality_id)::integer
       from pg_catalog.unnest(v_health_quality_ids) quality(quality_id)
     ) then
    raise exception using errcode = '23514', message = 'Monitoring quality evidence is missing.';
  end if;

  select * into v_snapshot
  from public.measurement_snapshots snapshot
  where snapshot.id = (p_measurement_health ->> 'measurement_snapshot_id')::uuid
    and snapshot.tenant_id = v_canary.tenant_id
    and snapshot.business_id = v_canary.business_id;
  if not found
     or v_snapshot.content_hash is distinct from p_measurement_health ->> 'measurement_snapshot_hash'
     or v_snapshot.window_to > v_snapshot.effective_at
     or v_snapshot.effective_at > (p_measurement_health ->> 'observed_at')::timestamptz
     or v_snapshot.effective_at <
       (p_measurement_health ->> 'observed_at')::timestamptz - interval '15 minutes'
     or v_snapshot.comparability <> 'COMPARABLE'
     or not paid_ads_canary_private.measurement_snapshot_has_safe_canary_grain(
       v_snapshot.id, v_canary.tenant_id, v_canary.business_id
     )
     or not (v_snapshot.quality_assessment_id = any(v_health_quality_ids)) then
    raise exception using errcode = '23514', message = 'Monitoring does not reference a canonical Measurement snapshot.';
  end if;

  select * into v_launch_snapshot
  from public.measurement_snapshots snapshot
  where snapshot.id = v_canary.measurement_snapshot_id
    and snapshot.tenant_id = v_canary.tenant_id
    and snapshot.business_id = v_canary.business_id;
  if not found
     or v_launch_snapshot.content_hash is distinct from v_canary.measurement_snapshot_hash then
    raise exception using errcode = '23514', message = 'The launch Measurement snapshot no longer exists.';
  end if;

  with recursive measurement_lineage as (
    select snapshot.id, snapshot.replaces_snapshot_id, 1 as depth
    from public.measurement_snapshots snapshot
    where snapshot.id = v_snapshot.id
      and snapshot.tenant_id = v_canary.tenant_id
      and snapshot.business_id = v_canary.business_id
    union all
    select parent.id, parent.replaces_snapshot_id, child.depth + 1
    from public.measurement_snapshots parent
    join measurement_lineage child on parent.id = child.replaces_snapshot_id
    where parent.tenant_id = v_canary.tenant_id
      and parent.business_id = v_canary.business_id
      and child.depth < 100
  )
  select coalesce(bool_or(lineage.id = v_launch_snapshot.id), false)
  into v_snapshot_descends_from_launch
  from measurement_lineage lineage;
  if not v_snapshot_descends_from_launch then
    raise exception using errcode = '23514', message = 'Monitoring Measurement evidence is not a descendant of the approved launch snapshot.';
  end if;

  select
    exists (
      (
        select record.record_kind, record.record_id, record.record_version, record.record_hash
        from public.measurement_snapshot_records record
        where record.snapshot_id = v_launch_snapshot.id
          and record.tenant_id = v_canary.tenant_id
          and record.business_id = v_canary.business_id
          and record.record_kind in ('METRIC_DEFINITION', 'EVENT_DEFINITION')
        except
        select record.record_kind, record.record_id, record.record_version, record.record_hash
        from public.measurement_snapshot_records record
        where record.snapshot_id = v_snapshot.id
          and record.tenant_id = v_canary.tenant_id
          and record.business_id = v_canary.business_id
          and record.record_kind in ('METRIC_DEFINITION', 'EVENT_DEFINITION')
      )
    )
    or exists (
      (
        select record.record_kind, record.record_id, record.record_version, record.record_hash
        from public.measurement_snapshot_records record
        where record.snapshot_id = v_snapshot.id
          and record.tenant_id = v_canary.tenant_id
          and record.business_id = v_canary.business_id
          and record.record_kind in ('METRIC_DEFINITION', 'EVENT_DEFINITION')
        except
        select record.record_kind, record.record_id, record.record_version, record.record_hash
        from public.measurement_snapshot_records record
        where record.snapshot_id = v_launch_snapshot.id
          and record.tenant_id = v_canary.tenant_id
          and record.business_id = v_canary.business_id
          and record.record_kind in ('METRIC_DEFINITION', 'EVENT_DEFINITION')
      )
    )
  into v_definition_drift;

  select count(*)::integer, coalesce(bool_and(
    quality.window_from <= v_snapshot.window_from
    and quality.window_to >= v_snapshot.window_to
    and quality.window_to <= quality.evaluated_at
    and quality.evaluated_at <= (p_measurement_health ->> 'observed_at')::timestamptz
    and quality.status = 'PASS'
    and quality.comparability = 'COMPARABLE'
    and quality.use_eligibility ->> 'EXPERIMENT_ANALYSIS' = 'ELIGIBLE'
    and quality.use_eligibility ->> 'GROWTH_DIAGNOSIS' = 'ELIGIBLE'
  ), false)
  into v_quality_count, v_quality_valid
  from pg_catalog.unnest(v_health_quality_ids) requested_quality(quality_id)
  join public.measurement_quality_assessments quality
    on quality.id = requested_quality.quality_id
   and quality.tenant_id = v_canary.tenant_id
   and quality.business_id = v_canary.business_id;
  if v_quality_count <> cardinality(v_health_quality_ids) or not v_quality_valid then
    raise exception using errcode = '23514', message = 'Monitoring Measurement quality gates are not eligible.';
  end if;

  if v_spend >= v_canary.hard_stop_minor then
    v_reasons := array_append(v_reasons, 'SPEND_CEILING_REACHED');
  end if;
  if p_measurement_health -> 'measurement_healthy' is distinct from 'true'::jsonb then
    v_reasons := array_append(v_reasons, 'MEASUREMENT_UNHEALTHY');
  end if;
  if not v_provider_fresh then
    v_reasons := array_append(v_reasons, 'PROVIDER_DATA_STALE');
  end if;
  if p_measurement_health -> 'tracking_definition_unchanged' is distinct from 'true'::jsonb
     or v_definition_drift then
    v_reasons := array_append(v_reasons, 'TRACKING_DEFINITION_CHANGED');
  end if;
  if v_approval.state <> 'APPROVED' or v_approval.expires_at <= now() then
    v_reasons := array_append(v_reasons, 'APPROVAL_INVALID');
  end if;
  if v_governor.business_id is null
     or v_governor.account_binding_hash is distinct from v_canary.account_binding_hash then
    v_reasons := array_append(v_reasons, 'PROVIDER_IDENTITY_DRIFT');
  end if;
  if p_receipt ->> 'configured_status' is distinct from 'ACTIVE'
     or p_receipt ->> 'effective_status' is distinct from 'ACTIVE' then
    v_reasons := array_append(v_reasons, 'CAMPAIGN_STATUS_DRIFT');
  end if;
  if now() >= v_canary.ends_at then
    v_reasons := array_append(v_reasons, 'SCHEDULE_EXPIRED');
  end if;
  if v_governor.kill_switch_enabled or not v_governor.execution_enabled then
    v_reasons := array_append(v_reasons, 'MANUAL_KILL_SWITCH');
  end if;
  if p_measurement_health -> 'guardrail_healthy' is distinct from 'true'::jsonb then
    v_reasons := array_append(v_reasons, 'GUARDRAIL_HARM');
  end if;
  if paid_ads_canary_private.creative_reviews_are_current(v_canary.id) is distinct from true then
    v_reasons := array_append(v_reasons, 'CREATIVE_REVIEW_INVALID');
  end if;
  v_reasons := array(
    select distinct reason_value
    from pg_catalog.unnest(v_reasons) reason(reason_value)
    order by reason_value
  );

  insert into public.paid_ads_canary_monitoring_snapshots (
    id, tenant_id, business_id, canary_id, run_id, receipt_hash,
    measurement_health_hash, measurement_snapshot_id, measurement_snapshot_hash,
    spend_minor, measurement_healthy, provider_data_fresh,
    tracking_definition_unchanged, approval_valid, provider_identity_matches,
    campaign_payload_hash, guardrail_healthy, attribution_is_incrementality,
    stop_reason_codes, observed_at
  ) values (
    p_monitor_id, v_canary.tenant_id, v_canary.business_id, v_canary.id, v_run.id,
    v_receipt_hash, v_health_hash, v_snapshot.id, v_snapshot.content_hash, v_spend,
    (p_measurement_health ->> 'measurement_healthy')::boolean,
    v_provider_fresh,
    (p_measurement_health ->> 'tracking_definition_unchanged')::boolean
      and not v_definition_drift,
    v_approval.state = 'APPROVED' and v_approval.expires_at > now(),
    v_governor.business_id is not null
      and v_governor.account_binding_hash = v_canary.account_binding_hash,
    p_receipt ->> 'campaign_payload_hash',
    (p_measurement_health ->> 'guardrail_healthy')::boolean,
    false,
    v_reasons,
    (p_measurement_health ->> 'observed_at')::timestamptz
  );

  update public.paid_ads_canary_runs
  set last_monitor_observed_at = greatest(
        coalesce(last_monitor_observed_at, monitoring_started_at),
        (p_measurement_health ->> 'observed_at')::timestamptz
      ),
      updated_at = now()
  where id = p_run_id;

  if cardinality(v_reasons) > 0
     and v_canary.state not in ('STOP_REQUESTED', 'STOP_UNVERIFIED', 'STOPPED_VERIFIED', 'BLOCKED', 'EXPIRED', 'CANCELLED') then
    update public.paid_ads_canaries
    set state = 'STOP_REQUESTED', stop_reason_codes = v_reasons,
        last_state_evidence_hash = v_health_hash
    where id = v_canary.id;
  end if;
  perform paid_ads_canary_private.append_event(
    v_canary.tenant_id,
    v_canary.business_id,
    v_canary.id,
    p_run_id,
    case when cardinality(v_reasons) > 0 then 'SAFETY_STOP_REQUESTED' else 'MONITORING_SNAPSHOT_RECORDED' end,
    pg_catalog.jsonb_build_object(
      'monitor_id', p_monitor_id,
      'receipt_hash', v_receipt_hash,
      'measurement_health_hash', v_health_hash,
      'spend_minor', v_spend::text,
      'reason_codes', v_reasons,
      'attribution_is_incrementality', false
    ),
    null,
    null
  );
  return pg_catalog.jsonb_build_object(
    'stop_required', cardinality(v_reasons) > 0,
    'reason_codes', v_reasons
  );
end;
$$;

create function public.evaluate_paid_ads_canary_heartbeat(
  p_run_id uuid,
  p_check_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_run public.paid_ads_canary_runs%rowtype;
  v_canary public.paid_ads_canaries%rowtype;
  v_maximum_age_minutes integer;
  v_reasons text[];
begin
  perform paid_ads_canary_private.require_worker();
  select * into strict v_run
  from public.paid_ads_canary_runs run
  where run.id = p_run_id
  for update;
  select * into strict v_canary
  from public.paid_ads_canaries canary
  where canary.id = v_run.canary_id
  for update;

  if v_canary.state in ('STOP_REQUESTED', 'STOP_UNVERIFIED')
     and 'MONITOR_HEARTBEAT_STALE' = any(v_canary.stop_reason_codes) then
    return pg_catalog.jsonb_build_object(
      'stop_required', true,
      'reason_codes', v_canary.stop_reason_codes
    );
  end if;
  if v_canary.state <> 'RUNNING' then
    return pg_catalog.jsonb_build_object(
      'stop_required', false,
      'reason_codes', '[]'::jsonb
    );
  end if;

  v_maximum_age_minutes :=
    (v_canary.package #>> '{monitoring,maximum_heartbeat_age_minutes}')::integer;
  if v_maximum_age_minutes <> 10
     or v_run.monitoring_started_at is null
     or v_run.last_monitor_observed_at is null
     or v_run.last_monitor_observed_at <=
       now() - pg_catalog.make_interval(mins => v_maximum_age_minutes) then
    v_reasons := array(
      select distinct reason
      from pg_catalog.unnest(
        v_canary.stop_reason_codes || array['MONITOR_HEARTBEAT_STALE']::text[]
      ) reason
      order by reason
    );
    update public.paid_ads_canaries
    set state = 'STOP_REQUESTED',
        stop_reason_codes = v_reasons,
        last_state_evidence_hash = paid_ads_canary_private.sha256(
          pg_catalog.jsonb_build_object(
            'run_id', p_run_id,
            'check_id', p_check_id,
            'last_monitor_observed_at', v_run.last_monitor_observed_at,
            'maximum_age_minutes', v_maximum_age_minutes
          )::text
        )
    where id = v_canary.id;
    perform paid_ads_canary_private.append_event(
      v_canary.tenant_id,
      v_canary.business_id,
      v_canary.id,
      p_run_id,
      'SAFETY_STOP_REQUESTED',
      pg_catalog.jsonb_build_object(
        'reason_codes', v_reasons,
        'last_monitor_observed_at', v_run.last_monitor_observed_at,
        'maximum_age_minutes', v_maximum_age_minutes
      ),
      null,
      p_check_id::text
    );
    return pg_catalog.jsonb_build_object(
      'stop_required', true,
      'reason_codes', v_reasons
    );
  end if;

  return pg_catalog.jsonb_build_object(
    'stop_required', false,
    'reason_codes', '[]'::jsonb
  );
end;
$$;

create function public.claim_paid_ads_canary_outbox(p_limit integer default 25)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  perform paid_ads_canary_private.require_worker();
  if p_limit not between 1 and 100 then
    raise exception using errcode = '22023', message = 'Outbox claim limit must be between 1 and 100.';
  end if;
  with candidates as (
    select outbox.id
    from paid_ads_canary_private.outbox outbox
    where outbox.delivery_state = 'PENDING'
       or (outbox.delivery_state = 'CLAIMED' and outbox.locked_until < now())
    order by outbox.created_at, outbox.id
    for update skip locked
    limit p_limit
  ), claimed as (
    update paid_ads_canary_private.outbox outbox
    set delivery_state = 'CLAIMED',
        attempt_count = outbox.attempt_count + 1,
        locked_until = now() + interval '2 minutes',
        updated_at = now()
    from candidates
    where outbox.id = candidates.id
    returning outbox.*
  )
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'outbox_id', claimed.id,
    'event_id', claimed.event_id,
    'topic', claimed.topic,
    'payload', claimed.payload,
    'attempt_count', claimed.attempt_count
  ) order by claimed.created_at, claimed.id), '[]'::jsonb)
  into v_result
  from claimed;
  return v_result;
end;
$$;

create function public.ack_paid_ads_canary_outbox(
  p_outbox_id uuid,
  p_event_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform paid_ads_canary_private.require_worker();
  update paid_ads_canary_private.outbox
  set delivery_state = 'DELIVERED', delivered_at = now(), locked_until = null,
      last_error = null, updated_at = now()
  where id = p_outbox_id and event_id = p_event_id
    and delivery_state in ('CLAIMED', 'DELIVERED');
  if not found then
    raise exception using errcode = '23514', message = 'The claimed canary outbox event does not match.';
  end if;
  return p_outbox_id;
end;
$$;

create function public.fail_paid_ads_canary_outbox(
  p_outbox_id uuid,
  p_event_id uuid,
  p_error_code text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_outbox paid_ads_canary_private.outbox%rowtype;
begin
  perform paid_ads_canary_private.require_worker();
  if char_length(btrim(coalesce(p_error_code, ''))) not between 1 and 120 then
    raise exception using errcode = '22023', message = 'A bounded outbox error code is required.';
  end if;
  select * into v_outbox
  from paid_ads_canary_private.outbox outbox
  where outbox.id = p_outbox_id and outbox.event_id = p_event_id
  for update;
  if not found or v_outbox.delivery_state <> 'CLAIMED' then
    raise exception using errcode = '23514', message = 'The claimed canary outbox event does not match.';
  end if;
  update paid_ads_canary_private.outbox
  set delivery_state = 'PENDING', locked_until = null,
      last_error = btrim(p_error_code), updated_at = now()
  where id = p_outbox_id;
  if v_outbox.canary_id is not null then
    update public.paid_ads_canaries
    set state = 'STOP_REQUESTED',
        stop_reason_codes = array['DURABLE_ALERT_DELIVERY_FAILED']::text[]
    where id = v_outbox.canary_id
      and state not in ('STOP_REQUESTED', 'STOP_UNVERIFIED', 'STOPPED_VERIFIED', 'BLOCKED', 'EXPIRED', 'CANCELLED');
    insert into public.audit_logs (
      tenant_id, actor_user_id, action, entity_type, entity_id, metadata
    ) values (
      v_outbox.tenant_id,
      null,
      'paid_ads_canary.durable_alert_delivery_failed',
      'paid_ads_canary',
      v_outbox.canary_id,
      pg_catalog.jsonb_build_object(
        'business_id', v_outbox.business_id,
        'outbox_id', p_outbox_id,
        'event_id', p_event_id,
        'error_code', btrim(p_error_code)
      )
    );
  end if;
  return p_outbox_id;
end;
$$;

alter table public.paid_ads_canary_governors enable row level security;
alter table public.paid_ads_canary_creative_reviews enable row level security;
alter table public.paid_ads_canaries enable row level security;
alter table public.paid_ads_canary_approvals enable row level security;
alter table public.paid_ads_canary_runs enable row level security;
alter table public.paid_ads_canary_spend_reservations enable row level security;
alter table public.paid_ads_canary_monitoring_snapshots enable row level security;
alter table public.paid_ads_canary_events enable row level security;

create policy "paid_ads_canary_governors_select_business_members"
on public.paid_ads_canary_governors for select to authenticated
using (public.is_business_member(tenant_id, business_id));
create policy "paid_ads_canary_creative_reviews_select_business_members"
on public.paid_ads_canary_creative_reviews for select to authenticated
using (public.is_business_member(tenant_id, business_id));
create policy "paid_ads_canaries_select_business_members"
on public.paid_ads_canaries for select to authenticated
using (public.is_business_member(tenant_id, business_id));
create policy "paid_ads_canary_approvals_select_business_members"
on public.paid_ads_canary_approvals for select to authenticated
using (public.is_business_member(tenant_id, business_id));
create policy "paid_ads_canary_runs_select_business_members"
on public.paid_ads_canary_runs for select to authenticated
using (public.is_business_member(tenant_id, business_id));
create policy "paid_ads_canary_reservations_select_business_members"
on public.paid_ads_canary_spend_reservations for select to authenticated
using (public.is_business_member(tenant_id, business_id));
create policy "paid_ads_canary_monitoring_select_business_members"
on public.paid_ads_canary_monitoring_snapshots for select to authenticated
using (public.is_business_member(tenant_id, business_id));
create policy "paid_ads_canary_events_select_business_members"
on public.paid_ads_canary_events for select to authenticated
using (public.is_business_member(tenant_id, business_id));

create policy "paid_ads_canary_governors_deny_direct_writes"
on public.paid_ads_canary_governors for all to public
using (false) with check (false);
create policy "paid_ads_canary_creative_reviews_deny_direct_writes"
on public.paid_ads_canary_creative_reviews for all to public
using (false) with check (false);
create policy "paid_ads_canaries_deny_direct_writes"
on public.paid_ads_canaries for all to public
using (false) with check (false);
create policy "paid_ads_canary_approvals_deny_direct_writes"
on public.paid_ads_canary_approvals for all to public
using (false) with check (false);
create policy "paid_ads_canary_runs_deny_direct_writes"
on public.paid_ads_canary_runs for all to public
using (false) with check (false);
create policy "paid_ads_canary_reservations_deny_direct_writes"
on public.paid_ads_canary_spend_reservations for all to public
using (false) with check (false);
create policy "paid_ads_canary_monitoring_deny_direct_writes"
on public.paid_ads_canary_monitoring_snapshots for all to public
using (false) with check (false);
create policy "paid_ads_canary_events_deny_direct_writes"
on public.paid_ads_canary_events for all to public
using (false) with check (false);

revoke all on table
  public.paid_ads_canary_governors,
  public.paid_ads_canary_creative_reviews,
  public.paid_ads_canaries,
  public.paid_ads_canary_approvals,
  public.paid_ads_canary_runs,
  public.paid_ads_canary_spend_reservations,
  public.paid_ads_canary_monitoring_snapshots,
  public.paid_ads_canary_events
from public, anon, authenticated, service_role;

grant select on table
  public.paid_ads_canary_governors,
  public.paid_ads_canary_creative_reviews,
  public.paid_ads_canaries,
  public.paid_ads_canary_approvals,
  public.paid_ads_canary_runs,
  public.paid_ads_canary_spend_reservations,
  public.paid_ads_canary_monitoring_snapshots,
  public.paid_ads_canary_events
to authenticated;

revoke all on function public.configure_paid_ads_canary_governor(
  uuid, text, text, text, text, bigint, bigint, bigint, bigint, integer, text, uuid
) from public, anon, authenticated, service_role;
revoke all on function public.register_paid_ads_canary_creative_review(
  uuid, uuid, uuid, uuid, text, text, text, text, text, timestamptz,
  text, text, uuid, uuid
) from public, anon, authenticated, service_role;
revoke all on function public.revoke_paid_ads_canary_creative_review(
  uuid, text, text, text, uuid
) from public, anon, authenticated, service_role;
revoke all on function public.set_paid_ads_canary_kill_switch(
  uuid, boolean, text, text, uuid
) from public, anon, authenticated, service_role;
revoke all on function public.create_paid_ads_canary_draft(jsonb, text, uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.request_paid_ads_canary_approval(uuid, text, uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.approve_paid_ads_canary(
  uuid, uuid, text, timestamptz, text, text, uuid, uuid
) from public, anon, authenticated, service_role;
revoke all on function public.revoke_paid_ads_canary_approval(uuid, text, text, uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.prepare_paid_ads_canary_run(uuid, uuid, uuid, uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.load_paid_ads_canary_run(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.load_paid_ads_canary_spend_context(uuid, text, uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.reserve_paid_ads_canary_spend_authority(
  uuid, text, uuid, text, text, timestamptz
) from public, anon, authenticated, service_role;
revoke all on function public.assert_paid_ads_canary_activation_ready(uuid, text, uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.claim_paid_ads_canary_operation(
  uuid, public.paid_ads_canary_operation_kind, text, text, jsonb,
  public.paid_ads_canary_operation_authority, text, uuid, text, uuid, text, timestamptz
) from public, anon, authenticated, service_role;
revoke all on function public.assert_paid_ads_canary_operation_execution_authorized(
  uuid, uuid, uuid, text, public.paid_ads_canary_operation_kind, text,
  text, uuid, text, public.paid_ads_canary_operation_authority, uuid, text, timestamptz
) from public, anon, authenticated, service_role;
revoke all on function public.complete_paid_ads_canary_operation(
  uuid, uuid, uuid, text, jsonb
) from public, anon, authenticated, service_role;
revoke all on function public.fail_paid_ads_canary_operation(
  uuid, uuid, uuid, text, text, text
) from public, anon, authenticated, service_role;
revoke all on function public.transition_paid_ads_canary_run(
  uuid, public.paid_ads_canary_state, public.paid_ads_canary_state, text, text
) from public, anon, authenticated, service_role;
revoke all on function public.request_paid_ads_canary_stop(uuid, text[], uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.mark_paid_ads_canary_stop_unverified(uuid, text, text)
  from public, anon, authenticated, service_role;
revoke all on function public.confirm_paid_ads_canary_stopped(uuid, text, text, text)
  from public, anon, authenticated, service_role;
revoke all on function public.mark_paid_ads_canary_reconciliation_required(
  uuid, uuid, text
) from public, anon, authenticated, service_role;
revoke all on function public.record_paid_ads_canary_monitoring_snapshot(
  uuid, uuid, jsonb, jsonb
) from public, anon, authenticated, service_role;
revoke all on function public.evaluate_paid_ads_canary_heartbeat(uuid, uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.claim_paid_ads_canary_outbox(integer)
  from public, anon, authenticated, service_role;
revoke all on function public.ack_paid_ads_canary_outbox(uuid, uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.fail_paid_ads_canary_outbox(uuid, uuid, text)
  from public, anon, authenticated, service_role;

grant execute on function public.configure_paid_ads_canary_governor(
  uuid, text, text, text, text, bigint, bigint, bigint, bigint, integer, text, uuid
) to authenticated;
grant execute on function public.register_paid_ads_canary_creative_review(
  uuid, uuid, uuid, uuid, text, text, text, text, text, timestamptz,
  text, text, uuid, uuid
) to authenticated;
grant execute on function public.revoke_paid_ads_canary_creative_review(
  uuid, text, text, text, uuid
) to authenticated;
grant execute on function public.set_paid_ads_canary_kill_switch(
  uuid, boolean, text, text, uuid
) to authenticated;
grant execute on function public.create_paid_ads_canary_draft(jsonb, text, uuid)
  to authenticated;
grant execute on function public.request_paid_ads_canary_approval(uuid, text, uuid)
  to authenticated;
grant execute on function public.approve_paid_ads_canary(
  uuid, uuid, text, timestamptz, text, text, uuid, uuid
) to authenticated;
grant execute on function public.revoke_paid_ads_canary_approval(uuid, text, text, uuid)
  to authenticated;
grant execute on function public.request_paid_ads_canary_stop(uuid, text[], uuid)
  to authenticated, service_role;

grant execute on function public.prepare_paid_ads_canary_run(uuid, uuid, uuid, uuid)
  to service_role;
grant execute on function public.load_paid_ads_canary_run(uuid)
  to service_role;
grant execute on function public.load_paid_ads_canary_spend_context(uuid, text, uuid)
  to service_role;
grant execute on function public.reserve_paid_ads_canary_spend_authority(
  uuid, text, uuid, text, text, timestamptz
) to service_role;
grant execute on function public.assert_paid_ads_canary_activation_ready(uuid, text, uuid)
  to service_role;
grant execute on function public.claim_paid_ads_canary_operation(
  uuid, public.paid_ads_canary_operation_kind, text, text, jsonb,
  public.paid_ads_canary_operation_authority, text, uuid, text, uuid, text, timestamptz
) to service_role;
grant execute on function public.assert_paid_ads_canary_operation_execution_authorized(
  uuid, uuid, uuid, text, public.paid_ads_canary_operation_kind, text,
  text, uuid, text, public.paid_ads_canary_operation_authority, uuid, text, timestamptz
) to service_role;
grant execute on function public.complete_paid_ads_canary_operation(
  uuid, uuid, uuid, text, jsonb
) to service_role;
grant execute on function public.fail_paid_ads_canary_operation(
  uuid, uuid, uuid, text, text, text
) to service_role;
grant execute on function public.transition_paid_ads_canary_run(
  uuid, public.paid_ads_canary_state, public.paid_ads_canary_state, text, text
) to service_role;
grant execute on function public.mark_paid_ads_canary_stop_unverified(uuid, text, text)
  to service_role;
grant execute on function public.confirm_paid_ads_canary_stopped(uuid, text, text, text)
  to service_role;
grant execute on function public.mark_paid_ads_canary_reconciliation_required(
  uuid, uuid, text
) to service_role;
grant execute on function public.record_paid_ads_canary_monitoring_snapshot(
  uuid, uuid, jsonb, jsonb
) to service_role;
grant execute on function public.evaluate_paid_ads_canary_heartbeat(uuid, uuid)
  to service_role;
grant execute on function public.claim_paid_ads_canary_outbox(integer)
  to service_role;
grant execute on function public.ack_paid_ads_canary_outbox(uuid, uuid)
  to service_role;
grant execute on function public.fail_paid_ads_canary_outbox(uuid, uuid, text)
  to service_role;

comment on table public.paid_ads_canaries is
  'One-business, one-Meta-account canary packages. Ledger evidence stays advisory; this lifecycle alone carries bounded execution state.';
comment on table public.paid_ads_canary_creative_reviews is
  'Owner/admin review records binding exact Meta creative bytes, destination, rights evidence, policy evidence, reviewer, and expiry.';
comment on table public.paid_ads_canary_approvals is
  'Human owner/admin approval bound to the exact package, account, budget, schedule, creative set, and stop policy.';
comment on table paid_ads_canary_private.provider_operations is
  'Durable provider saga intents and receipts. An unresolved consequential claim is never automatically retried.';
comment on table paid_ads_canary_private.outbox is
  'Mandatory durable canary telemetry awaiting production delivery. Delivery failure requests a safety stop.';
comment on function public.confirm_paid_ads_canary_stopped(uuid, text, text, text) is
  'Marks STOPPED_VERIFIED only after exact-campaign PAUSED mutation and read-after-write receipts both exist.';
comment on function public.set_paid_ads_canary_kill_switch(uuid, boolean, text, text, uuid) is
  'Arming requires an exact account confirmation. Engaging the switch requests a stop and never disables emergency pause RPCs.';
-- Paid-ad canary persistence and the authoritative closed-loop DRAFT boundary.
-- No function in this migration calls a provider or authorizes automatic scaling.

create table experiment_ledger_private.product_decision_revisions (
  tenant_id uuid not null,
  business_id uuid not null,
  revision bigint not null default 1 check (revision > 0),
  changed_at timestamptz not null default now(),
  primary key (business_id),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete cascade
);

create table experiment_ledger_private.professional_decision_revision (
  singleton boolean primary key default true check (singleton),
  revision bigint not null default 1 check (revision > 0),
  changed_at timestamptz not null default now()
);

insert into experiment_ledger_private.product_decision_revisions (tenant_id, business_id)
select tenant_id, id from public.businesses
on conflict (business_id) do nothing;

insert into experiment_ledger_private.professional_decision_revision (singleton)
values (true)
on conflict (singleton) do nothing;

revoke all on table experiment_ledger_private.product_decision_revisions
from public, anon, authenticated;
revoke all on table experiment_ledger_private.professional_decision_revision
from public, anon, authenticated;

create function experiment_ledger_private.bump_product_decision_revision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant_id uuid;
  v_business_id uuid;
begin
  if tg_op = 'DELETE' then
    v_tenant_id := old.tenant_id;
    v_business_id := old.business_id;
  else
    v_tenant_id := new.tenant_id;
    v_business_id := new.business_id;
  end if;

  insert into experiment_ledger_private.product_decision_revisions (
    tenant_id, business_id, revision, changed_at
  ) values (
    v_tenant_id, v_business_id, 1, now()
  )
  on conflict (business_id) do update
  set revision = experiment_ledger_private.product_decision_revisions.revision + 1,
      changed_at = excluded.changed_at;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create function experiment_ledger_private.seed_business_decision_revision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into experiment_ledger_private.product_decision_revisions (
    tenant_id, business_id, revision, changed_at
  ) values (
    new.tenant_id, new.id, 1, now()
  )
  on conflict (business_id) do update
  set revision = experiment_ledger_private.product_decision_revisions.revision + 1,
      changed_at = excluded.changed_at;
  return new;
end;
$$;

create function experiment_ledger_private.bump_professional_decision_revision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update experiment_ledger_private.professional_decision_revision
  set revision = revision + 1,
      changed_at = now()
  where singleton;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

revoke execute on function experiment_ledger_private.bump_product_decision_revision()
from public, anon, authenticated, service_role;
revoke execute on function experiment_ledger_private.seed_business_decision_revision()
from public, anon, authenticated, service_role;
revoke execute on function experiment_ledger_private.bump_professional_decision_revision()
from public, anon, authenticated, service_role;

create trigger businesses_seed_decision_revision
after insert or update of archived_at on public.businesses
for each row execute function experiment_ledger_private.seed_business_decision_revision();

create trigger business_entities_bump_decision_revision
after insert or update or delete on public.business_entities
for each row execute function experiment_ledger_private.bump_product_decision_revision();
create trigger business_facts_bump_decision_revision
after insert or update or delete on public.business_facts
for each row execute function experiment_ledger_private.bump_product_decision_revision();
create trigger business_hypotheses_bump_decision_revision
after insert or update or delete on public.business_hypotheses
for each row execute function experiment_ledger_private.bump_product_decision_revision();
create trigger business_unknowns_bump_decision_revision
after insert or update or delete on public.business_unknowns
for each row execute function experiment_ledger_private.bump_product_decision_revision();
create trigger business_directives_bump_decision_revision
after insert or update or delete on public.business_directives
for each row execute function experiment_ledger_private.bump_product_decision_revision();
create trigger decision_records_bump_decision_revision
after insert or update or delete on public.decision_records
for each row execute function experiment_ledger_private.bump_product_decision_revision();
create trigger business_evidence_bump_decision_revision
after insert or update or delete on public.business_evidence
for each row execute function experiment_ledger_private.bump_product_decision_revision();
create trigger business_fact_evidence_bump_decision_revision
after insert or update or delete on public.business_fact_evidence
for each row execute function experiment_ledger_private.bump_product_decision_revision();

create trigger professional_releases_bump_decision_revision
after insert or update or delete on public.professional_brain_releases
for each row execute function experiment_ledger_private.bump_professional_decision_revision();
create trigger claims_bump_professional_decision_revision
after insert or update or delete on public.claims
for each row execute function experiment_ledger_private.bump_professional_decision_revision();
create trigger claim_evidence_bump_professional_decision_revision
after insert or update or delete on public.claim_evidence
for each row execute function experiment_ledger_private.bump_professional_decision_revision();
create trigger claim_relationships_bump_professional_decision_revision
after insert or update or delete on public.claim_relationships
for each row execute function experiment_ledger_private.bump_professional_decision_revision();
create trigger sources_bump_professional_decision_revision
after insert or update or delete on public.sources
for each row execute function experiment_ledger_private.bump_professional_decision_revision();
create trigger source_versions_bump_professional_decision_revision
after insert or update or delete on public.source_versions
for each row execute function experiment_ledger_private.bump_professional_decision_revision();
create trigger memory_records_bump_professional_decision_revision
after insert or update or delete on public.memory_records
for each row execute function experiment_ledger_private.bump_professional_decision_revision();

create table experiment_ledger_private.closed_loop_decision_authorities (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid not null references auth.users (id) on delete cascade,
  tenant_id uuid not null,
  business_id uuid not null,
  route_ticket_id uuid not null references public.product_brain_route_plan_tickets (id) on delete cascade,
  professional_release_id uuid not null references public.professional_brain_releases (id) on delete restrict,
  measurement_snapshot_id uuid not null,
  product_revision bigint not null,
  professional_revision bigint not null,
  precondition jsonb not null,
  precondition_hash text not null,
  ledger_definition_hash text not null,
  decision_evidence_bundle_hash text not null,
  product_context_hash text not null,
  product_memory_snapshot_hash text not null,
  measurement_snapshot_hash text not null,
  metric_definition_versions jsonb not null,
  quality_assessment_ids jsonb not null,
  professional_release_hash text not null,
  route_plan_hash text not null,
  diagnosis_hash text not null,
  planner_proposal_hash text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  consumed_experiment_id uuid,
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete cascade,
  foreign key (measurement_snapshot_id, tenant_id, business_id)
    references public.measurement_snapshots (id, tenant_id, business_id) on delete restrict,
  constraint closed_loop_authority_precondition_object check (jsonb_typeof(precondition) = 'object'),
  constraint closed_loop_authority_metric_versions_object check (
    jsonb_typeof(metric_definition_versions) = 'object'
    and metric_definition_versions <> '{}'::jsonb
  ),
  constraint closed_loop_authority_quality_ids_array check (
    jsonb_typeof(quality_assessment_ids) = 'array'
    and jsonb_array_length(quality_assessment_ids) > 0
  ),
  constraint closed_loop_authority_hashes check (
    precondition_hash ~ '^[a-f0-9]{64}$'
    and ledger_definition_hash ~ '^[a-f0-9]{64}$'
    and decision_evidence_bundle_hash ~ '^[a-f0-9]{64}$'
    and product_context_hash ~ '^[a-f0-9]{64}$'
    and product_memory_snapshot_hash ~ '^[a-f0-9]{64}$'
    and measurement_snapshot_hash ~ '^[a-f0-9]{64}$'
    and professional_release_hash ~ '^[a-f0-9]{64}$'
    and route_plan_hash ~ '^[a-f0-9]{64}$'
    and diagnosis_hash ~ '^[a-f0-9]{64}$'
    and planner_proposal_hash ~ '^[a-f0-9]{64}$'
  ),
  constraint closed_loop_authority_expiry check (expires_at > created_at),
  constraint closed_loop_authority_consumption check (
    (consumed_at is null and consumed_experiment_id is null)
    or (consumed_at is not null and consumed_experiment_id is not null)
  )
);

create index closed_loop_authorities_actor_active_idx
on experiment_ledger_private.closed_loop_decision_authorities (
  actor_user_id, business_id, expires_at
)
where consumed_at is null;

alter table experiment_ledger_private.closed_loop_decision_authorities enable row level security;
revoke all on table experiment_ledger_private.closed_loop_decision_authorities
from public, anon, authenticated, service_role;

create function public.read_decision_source_revisions(p_business_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_tenant_id uuid;
  v_product_revision bigint;
  v_professional_revision bigint;
begin
  if v_actor is null then
    raise exception using errcode = '42501', message = 'Authentication is required.';
  end if;
  select business.tenant_id, revision.revision
  into v_tenant_id, v_product_revision
  from public.businesses business
  join public.business_memberships membership
    on membership.tenant_id = business.tenant_id
   and membership.business_id = business.id
   and membership.user_id = v_actor
  join experiment_ledger_private.product_decision_revisions revision
    on revision.tenant_id = business.tenant_id
   and revision.business_id = business.id
  where business.id = p_business_id
    and business.archived_at is null;
  if not found then
    raise exception using errcode = '42501', message = 'The business is unavailable.';
  end if;
  select revision into v_professional_revision
  from experiment_ledger_private.professional_decision_revision
  where singleton;
  if v_professional_revision is null then
    raise exception using errcode = '40001', message = 'STALE_DECISION_CONTEXT';
  end if;
  return jsonb_build_object(
    'tenant_id', v_tenant_id,
    'business_id', p_business_id,
    'product_revision', v_product_revision::text,
    'professional_revision', v_professional_revision::text,
    'observed_at', now()
  );
end;
$$;

revoke execute on function public.read_decision_source_revisions(uuid)
from public, anon, service_role;
grant execute on function public.read_decision_source_revisions(uuid)
to authenticated;

create function public.register_closed_loop_decision_authority(
  p_actor_user_id uuid,
  p_precondition jsonb,
  p_precondition_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant_id uuid;
  v_business_id uuid;
  v_measurement_snapshot_id uuid;
  v_professional_release_id uuid;
  v_product_revision bigint;
  v_professional_revision bigint;
  v_route_ticket public.product_brain_route_plan_tickets%rowtype;
  v_release public.professional_brain_releases%rowtype;
  v_snapshot public.measurement_snapshots%rowtype;
  v_quality public.measurement_quality_assessments%rowtype;
  v_metric_versions jsonb;
  v_authority_id uuid;
  v_expires_at timestamptz;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception using errcode = '42501', message = 'Only the trusted server may register decision authority.';
  end if;
  if jsonb_typeof(p_precondition) <> 'object'
     or p_precondition ->> 'schema_version' is distinct from 'closed-loop-draft-precondition.v1'
     or p_precondition_hash !~ '^[a-f0-9]{64}$'
     or p_precondition ->> 'precondition_hash' is distinct from p_precondition_hash
     or paid_ads_canary_private.sha256((p_precondition - 'precondition_hash')::text)
        is distinct from p_precondition_hash then
    raise exception using errcode = '22023', message = 'The closed-loop precondition is invalid.';
  end if;

  begin
    v_tenant_id := (p_precondition ->> 'tenant_id')::uuid;
    v_business_id := (p_precondition ->> 'business_id')::uuid;
    v_measurement_snapshot_id := (p_precondition ->> 'measurement_snapshot_id')::uuid;
    v_professional_release_id := (p_precondition ->> 'professional_release_id')::uuid;
  exception when others then
    raise exception using errcode = '22023', message = 'The authoritative precondition identifiers are invalid.';
  end;

  perform 1
  from public.businesses business
  join public.business_memberships membership
    on membership.tenant_id = business.tenant_id
   and membership.business_id = business.id
   and membership.user_id = p_actor_user_id
  join public.tenant_memberships tenant_membership
    on tenant_membership.tenant_id = business.tenant_id
   and tenant_membership.user_id = p_actor_user_id
  where business.id = v_business_id
    and business.tenant_id = v_tenant_id
    and business.archived_at is null
  for share of business, membership, tenant_membership;
  if not found then
    raise exception using errcode = '42501', message = 'An active business member is required.';
  end if;

  select revision into v_product_revision
  from experiment_ledger_private.product_decision_revisions
  where business_id = v_business_id and tenant_id = v_tenant_id
  for share;
  select revision into v_professional_revision
  from experiment_ledger_private.professional_decision_revision
  where singleton
  for share;
  if v_product_revision is null or v_professional_revision is null then
    raise exception using errcode = '40001', message = 'STALE_DECISION_CONTEXT';
  end if;
  if coalesce(p_precondition ->> 'product_source_revision', '') !~ '^[1-9][0-9]*$'
     or coalesce(p_precondition ->> 'professional_source_revision', '') !~ '^[1-9][0-9]*$'
     or (p_precondition ->> 'product_source_revision')::bigint is distinct from v_product_revision
     or (p_precondition ->> 'professional_source_revision')::bigint is distinct from v_professional_revision then
    raise exception using errcode = '40001', message = 'STALE_DECISION_CONTEXT';
  end if;

  select ticket.* into v_route_ticket
  from public.product_brain_route_plan_tickets ticket
  where ticket.tenant_id = v_tenant_id
    and ticket.business_id = v_business_id
    and ticket.actor_user_id = p_actor_user_id
    and ticket.route_plan_hash = p_precondition ->> 'route_plan_hash'
    and ticket.expires_at > now()
  order by ticket.created_at desc, ticket.id
  limit 1
  for share;
  if not found then
    raise exception using errcode = '40001', message = 'STALE_DECISION_CONTEXT';
  end if;

  select release.* into v_release
  from public.professional_brain_releases release
  where release.id = v_professional_release_id
    and release.review_status = 'APPROVED'
    and release.rights_status in ('USER_OWNED', 'PUBLIC_DOMAIN', 'AUTHORIZED_INTERNAL', 'LICENSED_COMMERCIAL')
    and release.released_at is not null
    and (release.expires_at is null or release.expires_at > now())
  for share;
  if not found then
    raise exception using errcode = '40001', message = 'STALE_DECISION_CONTEXT';
  end if;

  select snapshot.* into v_snapshot
  from public.measurement_snapshots snapshot
  where snapshot.id = v_measurement_snapshot_id
    and snapshot.tenant_id = v_tenant_id
    and snapshot.business_id = v_business_id
    and snapshot.content_hash = p_precondition ->> 'measurement_snapshot_hash'
    and snapshot.comparability = 'COMPARABLE'
    and paid_ads_canary_private.measurement_snapshot_has_safe_canary_grain(
      snapshot.id, snapshot.tenant_id, snapshot.business_id
    )
  for share;
  if not found then
    raise exception using errcode = '40001', message = 'STALE_DECISION_CONTEXT';
  end if;

  select quality.* into v_quality
  from public.measurement_quality_assessments quality
  where quality.id = v_snapshot.quality_assessment_id
    and quality.tenant_id = v_tenant_id
    and quality.business_id = v_business_id
    and quality.status = 'PASS'
    and quality.comparability = 'COMPARABLE'
    and quality.use_eligibility ->> 'EXPERIMENT_ANALYSIS' = 'ELIGIBLE'
    and quality.use_eligibility ->> 'GROWTH_DIAGNOSIS' = 'ELIGIBLE'
  for share;
  if not found
     or p_precondition -> 'quality_assessment_ids' is distinct from jsonb_build_array(v_quality.id::text) then
    raise exception using errcode = '40001', message = 'STALE_DECISION_CONTEXT';
  end if;

  select coalesce(jsonb_object_agg(definition.metric_key, definition.version order by definition.metric_key), '{}'::jsonb)
  into v_metric_versions
  from jsonb_array_elements(v_snapshot.definition_refs) reference(value)
  join public.measurement_metric_definitions definition
    on definition.id = (reference.value ->> 'id')::uuid
   and definition.tenant_id = v_tenant_id
   and definition.business_id = v_business_id
   and definition.version = (reference.value ->> 'version')::integer
   and definition.definition_hash = reference.value ->> 'hash'
   and definition.status = 'APPROVED';
  if v_metric_versions is distinct from p_precondition -> 'metric_definition_versions' then
    raise exception using errcode = '40001', message = 'STALE_DECISION_CONTEXT';
  end if;

  if coalesce(p_precondition ->> 'ledger_definition_hash', '') !~ '^[a-f0-9]{64}$'
     or coalesce(p_precondition ->> 'decision_evidence_bundle_hash', '') !~ '^[a-f0-9]{64}$'
     or coalesce(p_precondition ->> 'product_context_hash', '') !~ '^[a-f0-9]{64}$'
     or coalesce(p_precondition ->> 'product_memory_snapshot_hash', '') !~ '^[a-f0-9]{64}$'
     or coalesce(p_precondition ->> 'professional_release_hash', '') !~ '^[a-f0-9]{64}$'
     or coalesce(p_precondition ->> 'diagnosis_hash', '') !~ '^[a-f0-9]{64}$'
     or coalesce(p_precondition ->> 'planner_proposal_hash', '') !~ '^[a-f0-9]{64}$' then
    raise exception using errcode = '22023', message = 'The authoritative hashes are invalid.';
  end if;

  v_expires_at := least(
    now() + interval '2 minutes',
    v_route_ticket.expires_at,
    coalesce(v_release.expires_at, now() + interval '2 minutes')
  );
  if v_expires_at <= now() then
    raise exception using errcode = '40001', message = 'STALE_DECISION_CONTEXT';
  end if;

  insert into experiment_ledger_private.closed_loop_decision_authorities (
    actor_user_id, tenant_id, business_id, route_ticket_id,
    professional_release_id, measurement_snapshot_id,
    product_revision, professional_revision, precondition, precondition_hash,
    ledger_definition_hash, decision_evidence_bundle_hash,
    product_context_hash, product_memory_snapshot_hash,
    measurement_snapshot_hash, metric_definition_versions, quality_assessment_ids,
    professional_release_hash, route_plan_hash, diagnosis_hash,
    planner_proposal_hash, expires_at
  ) values (
    p_actor_user_id, v_tenant_id, v_business_id, v_route_ticket.id,
    v_professional_release_id, v_measurement_snapshot_id,
    v_product_revision, v_professional_revision, p_precondition, p_precondition_hash,
    p_precondition ->> 'ledger_definition_hash',
    p_precondition ->> 'decision_evidence_bundle_hash',
    p_precondition ->> 'product_context_hash',
    p_precondition ->> 'product_memory_snapshot_hash',
    p_precondition ->> 'measurement_snapshot_hash',
    p_precondition -> 'metric_definition_versions',
    p_precondition -> 'quality_assessment_ids',
    p_precondition ->> 'professional_release_hash',
    p_precondition ->> 'route_plan_hash',
    p_precondition ->> 'diagnosis_hash',
    p_precondition ->> 'planner_proposal_hash',
    v_expires_at
  ) returning id into v_authority_id;

  return jsonb_build_object('authority_id', v_authority_id, 'expires_at', v_expires_at);
end;
$$;

create function public.create_authoritative_experiment_ledger_draft(
  p_authority_id uuid,
  p_definition jsonb,
  p_definition_hash text,
  p_precondition_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_authority experiment_ledger_private.closed_loop_decision_authorities%rowtype;
  v_route_ticket public.product_brain_route_plan_tickets%rowtype;
  v_release public.professional_brain_releases%rowtype;
  v_snapshot public.measurement_snapshots%rowtype;
  v_quality public.measurement_quality_assessments%rowtype;
  v_product_revision bigint;
  v_professional_revision bigint;
  v_metric_versions jsonb;
  v_experiment_id uuid;
  v_existing boolean;
begin
  if v_actor is null then
    raise exception using errcode = '42501', message = 'Authentication is required.';
  end if;

  select authority.* into v_authority
  from experiment_ledger_private.closed_loop_decision_authorities authority
  where authority.id = p_authority_id
    and authority.actor_user_id = v_actor
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'Decision authority is unavailable.';
  end if;

  begin
    v_experiment_id := (p_definition ->> 'experiment_id')::uuid;
  exception when others then
    raise exception using errcode = '22023', message = 'The Ledger experiment identifier is invalid.';
  end;
  v_existing := exists (
    select 1 from public.experiment_ledger_experiments experiment
    where experiment.id = v_experiment_id
      and experiment.definition_hash = p_definition_hash
      and experiment.definition = p_definition
  );

  if v_authority.consumed_at is not null then
    if v_existing and v_authority.consumed_experiment_id = v_experiment_id then
      return jsonb_build_object(
        'experiment_id', v_experiment_id,
        'checked_precondition_hash', v_authority.precondition_hash,
        'idempotent_replay', true
      );
    end if;
    raise exception using errcode = '40001', message = 'STALE_DECISION_CONTEXT';
  end if;

  if v_authority.expires_at <= now()
     or v_authority.precondition_hash is distinct from p_precondition_hash
     or v_authority.ledger_definition_hash is distinct from p_definition_hash
     or p_definition ->> 'tenant_id' is distinct from v_authority.tenant_id::text
     or p_definition ->> 'business_id' is distinct from v_authority.business_id::text
     or p_definition #>> '{context_pins,product_context_hash}' is distinct from v_authority.product_context_hash
     or p_definition #>> '{context_pins,product_memory_snapshot_hash}' is distinct from v_authority.product_memory_snapshot_hash
     or p_definition #>> '{context_pins,professional_release_hash}' is distinct from v_authority.professional_release_hash
     or p_definition #>> '{context_pins,route_plan_hash}' is distinct from v_authority.route_plan_hash
     or p_definition #>> '{context_pins,measurement_snapshot_hash}' is distinct from v_authority.measurement_snapshot_hash
     or p_definition #>> '{context_pins,diagnosis_hash}' is distinct from v_authority.diagnosis_hash
     or p_definition #> '{context_pins,metric_definition_versions}' is distinct from v_authority.metric_definition_versions
     or p_definition #> '{context_pins,quality_assessment_ids}' is distinct from v_authority.quality_assessment_ids then
    raise exception using errcode = '40001', message = 'STALE_DECISION_CONTEXT';
  end if;

  perform 1
  from public.businesses business
  join public.business_memberships membership
    on membership.tenant_id = business.tenant_id
   and membership.business_id = business.id
   and membership.user_id = v_actor
  where business.id = v_authority.business_id
    and business.tenant_id = v_authority.tenant_id
    and business.archived_at is null
    and membership.role in ('owner', 'admin', 'editor')
  for share of business, membership;
  if not found then
    raise exception using errcode = '42501', message = 'A current editor, admin, or owner is required.';
  end if;

  select revision into v_product_revision
  from experiment_ledger_private.product_decision_revisions
  where business_id = v_authority.business_id and tenant_id = v_authority.tenant_id
  for share;
  select revision into v_professional_revision
  from experiment_ledger_private.professional_decision_revision
  where singleton
  for share;
  if v_product_revision is distinct from v_authority.product_revision
     or v_professional_revision is distinct from v_authority.professional_revision then
    raise exception using errcode = '40001', message = 'STALE_DECISION_CONTEXT';
  end if;

  select ticket.* into v_route_ticket
  from public.product_brain_route_plan_tickets ticket
  where ticket.id = v_authority.route_ticket_id
    and ticket.actor_user_id = v_actor
    and ticket.tenant_id = v_authority.tenant_id
    and ticket.business_id = v_authority.business_id
    and ticket.route_plan_hash = v_authority.route_plan_hash
    and ticket.expires_at > now()
  for share;
  if not found then
    raise exception using errcode = '40001', message = 'STALE_DECISION_CONTEXT';
  end if;

  select release.* into v_release
  from public.professional_brain_releases release
  where release.id = v_authority.professional_release_id
    and release.review_status = 'APPROVED'
    and release.rights_status in ('USER_OWNED', 'PUBLIC_DOMAIN', 'AUTHORIZED_INTERNAL', 'LICENSED_COMMERCIAL')
    and release.released_at is not null
    and (release.expires_at is null or release.expires_at > now())
  for share;
  if not found then
    raise exception using errcode = '40001', message = 'STALE_DECISION_CONTEXT';
  end if;

  select snapshot.* into v_snapshot
  from public.measurement_snapshots snapshot
  where snapshot.id = v_authority.measurement_snapshot_id
    and snapshot.tenant_id = v_authority.tenant_id
    and snapshot.business_id = v_authority.business_id
    and snapshot.content_hash = v_authority.measurement_snapshot_hash
    and snapshot.comparability = 'COMPARABLE'
    and paid_ads_canary_private.measurement_snapshot_has_safe_canary_grain(
      snapshot.id, snapshot.tenant_id, snapshot.business_id
    )
  for share;
  if not found then
    raise exception using errcode = '40001', message = 'STALE_DECISION_CONTEXT';
  end if;

  select quality.* into v_quality
  from public.measurement_quality_assessments quality
  where quality.id = v_snapshot.quality_assessment_id
    and quality.tenant_id = v_authority.tenant_id
    and quality.business_id = v_authority.business_id
    and quality.status = 'PASS'
    and quality.comparability = 'COMPARABLE'
    and quality.use_eligibility ->> 'EXPERIMENT_ANALYSIS' = 'ELIGIBLE'
    and quality.use_eligibility ->> 'GROWTH_DIAGNOSIS' = 'ELIGIBLE'
  for share;
  if not found
     or v_authority.quality_assessment_ids is distinct from jsonb_build_array(v_quality.id::text) then
    raise exception using errcode = '40001', message = 'STALE_DECISION_CONTEXT';
  end if;

  select coalesce(jsonb_object_agg(definition.metric_key, definition.version order by definition.metric_key), '{}'::jsonb)
  into v_metric_versions
  from jsonb_array_elements(v_snapshot.definition_refs) reference(value)
  join public.measurement_metric_definitions definition
    on definition.id = (reference.value ->> 'id')::uuid
   and definition.tenant_id = v_authority.tenant_id
   and definition.business_id = v_authority.business_id
   and definition.version = (reference.value ->> 'version')::integer
   and definition.definition_hash = reference.value ->> 'hash'
   and definition.status = 'APPROVED';
  if v_metric_versions is distinct from v_authority.metric_definition_versions then
    raise exception using errcode = '40001', message = 'STALE_DECISION_CONTEXT';
  end if;

  v_experiment_id := public.create_experiment_ledger_experiment(p_definition, p_definition_hash);
  if v_experiment_id is distinct from (p_definition ->> 'experiment_id')::uuid then
    raise exception using errcode = '40001', message = 'STALE_DECISION_CONTEXT';
  end if;

  update experiment_ledger_private.closed_loop_decision_authorities
  set consumed_at = now(), consumed_experiment_id = v_experiment_id
  where id = v_authority.id;

  return jsonb_build_object(
    'experiment_id', v_experiment_id,
    'checked_precondition_hash', v_authority.precondition_hash,
    'idempotent_replay', v_existing
  );
end;
$$;

revoke execute on function public.register_closed_loop_decision_authority(uuid, jsonb, text)
from public, anon, authenticated;
grant execute on function public.register_closed_loop_decision_authority(uuid, jsonb, text)
to service_role;

revoke execute on function public.create_authoritative_experiment_ledger_draft(uuid, jsonb, text, text)
from public, anon, service_role;
grant execute on function public.create_authoritative_experiment_ledger_draft(uuid, jsonb, text, text)
to authenticated;
