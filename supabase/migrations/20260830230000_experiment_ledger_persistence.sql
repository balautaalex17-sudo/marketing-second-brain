-- Experiment Ledger v0 persistence candidate.
--
-- This migration stores the existing offline contract without adding campaign,
-- messaging, spending, or cross-business lesson authority. Definitions, results,
-- analyses, observations, and history rows are immutable. Current state columns
-- are projections updated only by actor-bound, serialized RPCs.

create type public.experiment_ledger_state as enum (
  'DRAFT',
  'READY_FOR_REVIEW',
  'APPROVED',
  'SCHEDULED',
  'RUNNING',
  'PAUSED',
  'STOPPED',
  'COMPLETED',
  'ANALYZED',
  'LESSON_CANDIDATE',
  'REJECTED',
  'INVALIDATED'
);

create type public.experiment_ledger_causal_status as enum (
  'DESCRIPTIVE_ONLY',
  'OBSERVATIONAL_ASSOCIATION',
  'QUASI_EXPERIMENTAL',
  'RANDOMIZED_EXPERIMENT',
  'CAUSAL_NOT_ESTABLISHED',
  'INVALID_MEASUREMENT',
  'INSUFFICIENT_SAMPLE'
);

create type public.experiment_ledger_lesson_state as enum (
  'OBSERVATION',
  'LOCAL_LESSON_CANDIDATE',
  'REVIEWED_LOCAL_LESSON',
  'REPLICATED_LOCAL_LESSON'
);

create schema experiment_ledger_private;
revoke all on schema experiment_ledger_private from public, anon, authenticated, service_role;

create table experiment_ledger_private.mutation_authorizations (
  transaction_id bigint not null,
  experiment_id uuid not null,
  actor_user_id uuid not null,
  operation text not null,
  primary key (transaction_id, experiment_id, actor_user_id, operation),
  constraint experiment_ledger_mutation_operation check (
    operation in ('EXPERIMENT_STATE', 'LESSON_STATE')
  )
);

revoke all on table experiment_ledger_private.mutation_authorizations
  from public, anon, authenticated, service_role;

create or replace function public.experiment_ledger_string_array_is_safe(
  p_value jsonb,
  p_min_items integer,
  p_max_length integer,
  p_unique boolean default false,
  p_uuid_items boolean default false
)
returns boolean
language plpgsql
immutable
strict
set search_path = ''
as $$
declare
  v_item jsonb;
  v_text text;
  v_seen text[] := array[]::text[];
begin
  if jsonb_typeof(p_value) is distinct from 'array'
     or jsonb_array_length(p_value) < p_min_items then
    return false;
  end if;
  for v_item in select value from jsonb_array_elements(p_value)
  loop
    if jsonb_typeof(v_item) is distinct from 'string' then
      return false;
    end if;
    v_text := v_item #>> '{}';
    if char_length(btrim(v_text)) not between 1 and p_max_length
       or (p_unique and array_position(v_seen, v_text) is not null) then
      return false;
    end if;
    if p_uuid_items then
      perform v_text::uuid;
    end if;
    v_seen := array_append(v_seen, v_text);
  end loop;
  return true;
exception when others then
  return false;
end;
$$;

create or replace function public.experiment_ledger_version_map_is_safe(
  p_value jsonb
)
returns boolean
language plpgsql
immutable
strict
set search_path = ''
as $$
declare
  v_entry record;
  v_version numeric;
begin
  if jsonb_typeof(p_value) is distinct from 'object'
     or p_value = '{}'::jsonb then
    return false;
  end if;
  for v_entry in select key, value from jsonb_each(p_value)
  loop
    if char_length(btrim(v_entry.key)) not between 1 and 200
       or jsonb_typeof(v_entry.value) is distinct from 'number' then
      return false;
    end if;
    v_version := (v_entry.value #>> '{}')::numeric;
    if v_version <= 0
       or v_version > 9007199254740991
       or v_version <> trunc(v_version) then
      return false;
    end if;
  end loop;
  return true;
exception when others then
  return false;
end;
$$;

create or replace function public.experiment_ledger_context_pins_is_safe(
  p_value jsonb
)
returns boolean
language sql
immutable
strict
set search_path = ''
as $$
  select jsonb_typeof(p_value) = 'object'
    and p_value ?& array[
      'product_context_hash', 'product_memory_snapshot_hash', 'professional_release_hash',
      'route_plan_hash', 'measurement_snapshot_hash', 'diagnosis_hash',
      'metric_definition_versions', 'quality_assessment_ids'
    ]
    and p_value - array[
      'product_context_hash', 'product_memory_snapshot_hash', 'professional_release_hash',
      'route_plan_hash', 'measurement_snapshot_hash', 'diagnosis_hash',
      'metric_definition_versions', 'quality_assessment_ids'
    ] = '{}'::jsonb
    and p_value ->> 'product_context_hash' ~ '^[a-f0-9]{64}$'
    and p_value ->> 'product_memory_snapshot_hash' ~ '^[a-f0-9]{64}$'
    and p_value ->> 'professional_release_hash' ~ '^[a-f0-9]{64}$'
    and p_value ->> 'route_plan_hash' ~ '^[a-f0-9]{64}$'
    and p_value ->> 'measurement_snapshot_hash' ~ '^[a-f0-9]{64}$'
    and p_value ->> 'diagnosis_hash' ~ '^[a-f0-9]{64}$'
    and public.experiment_ledger_version_map_is_safe(p_value -> 'metric_definition_versions')
    and public.experiment_ledger_string_array_is_safe(
      p_value -> 'quality_assessment_ids', 1, 200, true, false
    );
$$;

create or replace function public.experiment_ledger_snapshot_is_safe(
  p_value jsonb
)
returns boolean
language sql
immutable
strict
set search_path = ''
as $$
  select jsonb_typeof(p_value) = 'object'
    and p_value ?& array[
      'snapshot_id', 'content_hash', 'metric_definition_versions', 'quality_assessment_ids'
    ]
    and p_value - array[
      'snapshot_id', 'content_hash', 'metric_definition_versions', 'quality_assessment_ids'
    ] = '{}'::jsonb
    and char_length(btrim(coalesce(p_value ->> 'snapshot_id', ''))) between 1 and 200
    and p_value ->> 'content_hash' ~ '^[a-f0-9]{64}$'
    and public.experiment_ledger_version_map_is_safe(p_value -> 'metric_definition_versions')
    and public.experiment_ledger_string_array_is_safe(
      p_value -> 'quality_assessment_ids', 1, 200, true, false
    );
$$;

create or replace function public.experiment_ledger_transition_evidence_is_safe(
  p_value jsonb
)
returns boolean
language plpgsql
immutable
strict
set search_path = ''
as $$
declare
  v_key text;
begin
  if jsonb_typeof(p_value) is distinct from 'object'
     or p_value - array[
       'approval_id', 'stop_condition_id', 'result_id', 'result_hash',
       'analysis_id', 'analysis_hash', 'lesson_candidate_id', 'lesson_candidate_hash'
     ] <> '{}'::jsonb then
    return false;
  end if;
  foreach v_key in array array['approval_id', 'stop_condition_id']
  loop
    if p_value ? v_key
       and (
         jsonb_typeof(p_value -> v_key) is distinct from 'string'
         or char_length(btrim(p_value ->> v_key)) not between 1 and 200
       ) then
      return false;
    end if;
  end loop;
  foreach v_key in array array['result_id', 'analysis_id', 'lesson_candidate_id']
  loop
    if p_value ? v_key then
      if jsonb_typeof(p_value -> v_key) is distinct from 'string' then
        return false;
      end if;
      perform (p_value ->> v_key)::uuid;
    end if;
  end loop;
  foreach v_key in array array['result_hash', 'analysis_hash', 'lesson_candidate_hash']
  loop
    if p_value ? v_key
       and (
         jsonb_typeof(p_value -> v_key) is distinct from 'string'
         or p_value ->> v_key !~ '^[a-f0-9]{64}$'
       ) then
      return false;
    end if;
  end loop;
  return true;
exception when others then
  return false;
end;
$$;

create or replace function public.experiment_ledger_initial_lesson_is_safe(
  p_value jsonb
)
returns boolean
language plpgsql
immutable
strict
set search_path = ''
as $$
declare
  v_created_at timestamptz;
  v_updated_at timestamptz;
begin
  if jsonb_typeof(p_value) is distinct from 'object'
     or not (p_value ?& array[
       'schema_version', 'lesson_candidate_id', 'state', 'tenant_id', 'business_id',
       'statement', 'applicable_conditions', 'excluded_conditions', 'experiment_ids',
       'analysis_ids', 'causal_status', 'created_at', 'updated_at'
     ])
     or p_value - array[
       'schema_version', 'lesson_candidate_id', 'state', 'tenant_id', 'business_id',
       'statement', 'applicable_conditions', 'excluded_conditions', 'experiment_ids',
       'analysis_ids', 'causal_status', 'created_at', 'updated_at'
     ] <> '{}'::jsonb
     or p_value ->> 'schema_version' is distinct from 'experiment-ledger.v0.1'
     or p_value ->> 'state' is distinct from 'OBSERVATION'
     or char_length(btrim(coalesce(p_value ->> 'statement', ''))) not between 1 and 2000
     or coalesce(p_value ->> 'causal_status', '') not in (
       'DESCRIPTIVE_ONLY', 'OBSERVATIONAL_ASSOCIATION', 'QUASI_EXPERIMENTAL',
       'RANDOMIZED_EXPERIMENT', 'CAUSAL_NOT_ESTABLISHED', 'INVALID_MEASUREMENT',
       'INSUFFICIENT_SAMPLE'
     )
     or public.experiment_ledger_string_array_is_safe(
       p_value -> 'applicable_conditions', 1, 2000, false, false
     ) is distinct from true
     or public.experiment_ledger_string_array_is_safe(
       p_value -> 'excluded_conditions', 0, 2000, false, false
     ) is distinct from true
     or public.experiment_ledger_string_array_is_safe(
       p_value -> 'experiment_ids', 1, 200, true, true
     ) is distinct from true
     or public.experiment_ledger_string_array_is_safe(
       p_value -> 'analysis_ids', 1, 200, true, true
     ) is distinct from true
     or coalesce(p_value ->> 'created_at', '')
        !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?Z$'
     or coalesce(p_value ->> 'updated_at', '')
        !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?Z$' then
    return false;
  end if;
  perform (p_value ->> 'lesson_candidate_id')::uuid;
  perform (p_value ->> 'tenant_id')::uuid;
  perform (p_value ->> 'business_id')::uuid;
  v_created_at := (p_value ->> 'created_at')::timestamptz;
  v_updated_at := (p_value ->> 'updated_at')::timestamptz;
  return v_created_at is not null and v_updated_at is not null;
exception when others then
  return false;
end;
$$;

create or replace function public.experiment_ledger_result_is_safe(
  p_value jsonb
)
returns boolean
language plpgsql
immutable
strict
set search_path = ''
as $$
declare
  v_sample jsonb;
  v_primary jsonb;
  v_guardrail jsonb;
  v_commercial jsonb;
  v_early_stop jsonb;
  v_interval jsonb;
  v_number numeric;
  v_key text;
begin
  if jsonb_typeof(p_value) is distinct from 'object'
     or not (p_value ?& array[
       'schema_version', 'result_id', 'submission_key', 'experiment_id', 'tenant_id',
       'business_id', 'submitted_at', 'context_pins', 'measurement_snapshot',
       'evidence_source', 'simulated', 'tracking_status', 'assignment_integrity',
       'exposure_integrity', 'metric_definition_comparability',
       'observed_metric_definition_versions', 'sample', 'primary_metric',
       'guardrail_metrics', 'commercial_effect', 'early_stop', 'protocol_deviations',
       'confounders', 'result_hash'
     ])
     or p_value - array[
       'schema_version', 'result_id', 'submission_key', 'experiment_id', 'tenant_id',
       'business_id', 'submitted_at', 'context_pins', 'measurement_snapshot',
       'evidence_source', 'simulated', 'tracking_status', 'assignment_integrity',
       'exposure_integrity', 'metric_definition_comparability',
       'metric_definition_compatibility_rationale',
       'metric_definition_compatibility_assessment_id',
       'observed_metric_definition_versions', 'sample', 'primary_metric',
       'guardrail_metrics', 'commercial_effect', 'early_stop', 'protocol_deviations',
       'confounders', 'result_hash'
     ] <> '{}'::jsonb
     or p_value ->> 'schema_version' is distinct from 'experiment-ledger.v0.1'
     or char_length(btrim(coalesce(p_value ->> 'submission_key', ''))) not between 1 and 200
     or coalesce(p_value ->> 'submitted_at', '')
        !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?Z$'
     or public.experiment_ledger_context_pins_is_safe(p_value -> 'context_pins') is distinct from true
     or public.experiment_ledger_snapshot_is_safe(p_value -> 'measurement_snapshot') is distinct from true
     or coalesce(p_value ->> 'evidence_source', '') not in (
       'FIRST_PARTY_MEASUREMENT', 'PLATFORM_ATTRIBUTION', 'SIMULATION', 'MANUAL_OBSERVATION'
     )
     or jsonb_typeof(p_value -> 'simulated') is distinct from 'boolean'
     or coalesce(p_value ->> 'tracking_status', '') not in ('PASS', 'FAIL')
     or coalesce(p_value ->> 'assignment_integrity', '') not in ('PASS', 'FAIL', 'NOT_APPLICABLE')
     or coalesce(p_value ->> 'exposure_integrity', '') not in ('PASS', 'FAIL')
     or coalesce(p_value ->> 'metric_definition_comparability', '') not in (
       'MATCHED', 'CHANGED_COMPATIBLE', 'CHANGED_INCOMPARABLE'
     )
     or public.experiment_ledger_version_map_is_safe(
       p_value -> 'observed_metric_definition_versions'
     ) is distinct from true
     or public.experiment_ledger_string_array_is_safe(
       p_value -> 'protocol_deviations', 0, 2000, false, false
     ) is distinct from true
     or public.experiment_ledger_string_array_is_safe(
       p_value -> 'confounders', 0, 2000, false, false
     ) is distinct from true
     or p_value ->> 'result_hash' !~ '^[a-f0-9]{64}$' then
    return false;
  end if;
  perform (p_value ->> 'result_id')::uuid;
  perform (p_value ->> 'experiment_id')::uuid;
  perform (p_value ->> 'tenant_id')::uuid;
  perform (p_value ->> 'business_id')::uuid;
  perform (p_value ->> 'submitted_at')::timestamptz;

  foreach v_key in array array[
    'metric_definition_compatibility_rationale',
    'metric_definition_compatibility_assessment_id'
  ]
  loop
    if p_value ? v_key
       and (
         jsonb_typeof(p_value -> v_key) is distinct from 'string'
         or char_length(btrim(p_value ->> v_key)) not between 1 and
           case when v_key = 'metric_definition_compatibility_rationale' then 2000 else 200 end
       ) then
      return false;
    end if;
  end loop;

  v_sample := p_value -> 'sample';
  if jsonb_typeof(v_sample) is distinct from 'object'
     or not (v_sample ?& array['assigned', 'exposed', 'analyzed'])
     or v_sample - array['assigned', 'exposed', 'analyzed'] <> '{}'::jsonb then
    return false;
  end if;
  foreach v_key in array array['assigned', 'exposed', 'analyzed']
  loop
    if jsonb_typeof(v_sample -> v_key) is distinct from 'number' then
      return false;
    end if;
    v_number := (v_sample ->> v_key)::numeric;
    if v_number < 0 or v_number > 9007199254740991 or v_number <> trunc(v_number) then
      return false;
    end if;
  end loop;

  v_primary := p_value -> 'primary_metric';
  if jsonb_typeof(v_primary) is distinct from 'object'
     or not (v_primary ?& array['metric_key', 'definition_version', 'status', 'sample_size'])
     or v_primary - array[
       'metric_key', 'definition_version', 'status', 'control_value', 'treatment_value',
       'absolute_effect', 'confidence_interval', 'sample_size'
     ] <> '{}'::jsonb
     or char_length(btrim(coalesce(v_primary ->> 'metric_key', ''))) not between 1 and 200
     or jsonb_typeof(v_primary -> 'definition_version') is distinct from 'number'
     or coalesce(v_primary ->> 'status', '') not in ('OBSERVED', 'MISSING', 'IMMATURE', 'INVALID')
     or jsonb_typeof(v_primary -> 'sample_size') is distinct from 'number' then
    return false;
  end if;
  foreach v_key in array array['definition_version', 'sample_size']
  loop
    v_number := (v_primary ->> v_key)::numeric;
    if v_number <> trunc(v_number)
       or v_number > 9007199254740991
       or (v_key = 'definition_version' and v_number <= 0)
       or (v_key = 'sample_size' and v_number < 0) then
      return false;
    end if;
  end loop;
  foreach v_key in array array['control_value', 'treatment_value', 'absolute_effect']
  loop
    if v_primary ? v_key and jsonb_typeof(v_primary -> v_key) is distinct from 'number' then
      return false;
    end if;
  end loop;
  if v_primary ? 'confidence_interval' then
    v_interval := v_primary -> 'confidence_interval';
    if jsonb_typeof(v_interval) is distinct from 'array'
       or jsonb_array_length(v_interval) <> 2
       or jsonb_typeof(v_interval -> 0) is distinct from 'number'
       or jsonb_typeof(v_interval -> 1) is distinct from 'number'
       or (v_interval ->> 0)::numeric > (v_interval ->> 1)::numeric then
      return false;
    end if;
  end if;

  if jsonb_typeof(p_value -> 'guardrail_metrics') is distinct from 'array' then
    return false;
  end if;
  for v_guardrail in select value from jsonb_array_elements(p_value -> 'guardrail_metrics')
  loop
    if jsonb_typeof(v_guardrail) is distinct from 'object'
       or not (v_guardrail ?& array['metric_key', 'definition_version', 'status', 'notes'])
       or v_guardrail - array[
         'metric_key', 'definition_version', 'status', 'observed_value', 'notes'
       ] <> '{}'::jsonb
       or char_length(btrim(coalesce(v_guardrail ->> 'metric_key', ''))) not between 1 and 200
       or jsonb_typeof(v_guardrail -> 'definition_version') is distinct from 'number'
       or (v_guardrail ->> 'definition_version')::numeric <= 0
       or (v_guardrail ->> 'definition_version')::numeric > 9007199254740991
       or (v_guardrail ->> 'definition_version')::numeric
          <> trunc((v_guardrail ->> 'definition_version')::numeric)
       or coalesce(v_guardrail ->> 'status', '') not in (
         'PASSED', 'FAILED', 'MISSING', 'IMMATURE', 'INVALID'
       )
       or (v_guardrail ? 'observed_value' and jsonb_typeof(v_guardrail -> 'observed_value') is distinct from 'number')
       or char_length(btrim(coalesce(v_guardrail ->> 'notes', ''))) not between 1 and 2000 then
      return false;
    end if;
  end loop;

  v_commercial := p_value -> 'commercial_effect';
  if jsonb_typeof(v_commercial) is distinct from 'object'
     or not (v_commercial ?& array[
       'metric_key', 'definition_version', 'reporting_currency', 'costs_complete'
     ])
     or v_commercial - array[
       'metric_key', 'definition_version', 'reporting_currency',
       'incremental_revenue_minor', 'contribution_margin_delta_minor', 'costs_complete'
     ] <> '{}'::jsonb
     or char_length(btrim(coalesce(v_commercial ->> 'metric_key', ''))) not between 1 and 200
     or jsonb_typeof(v_commercial -> 'definition_version') is distinct from 'number'
     or (v_commercial ->> 'definition_version')::numeric <= 0
     or (v_commercial ->> 'definition_version')::numeric > 9007199254740991
     or (v_commercial ->> 'definition_version')::numeric
        <> trunc((v_commercial ->> 'definition_version')::numeric)
     or coalesce(v_commercial ->> 'reporting_currency', '') !~ '^[A-Z]{3}$'
     or jsonb_typeof(v_commercial -> 'costs_complete') is distinct from 'boolean' then
    return false;
  end if;
  foreach v_key in array array['incremental_revenue_minor', 'contribution_margin_delta_minor']
  loop
    if v_commercial ? v_key then
      if jsonb_typeof(v_commercial -> v_key) is distinct from 'number' then
        return false;
      end if;
      v_number := (v_commercial ->> v_key)::numeric;
      if abs(v_number) > 9007199254740991 or v_number <> trunc(v_number) then
        return false;
      end if;
    end if;
  end loop;

  v_early_stop := p_value -> 'early_stop';
  if jsonb_typeof(v_early_stop) is distinct from 'object'
     or not (v_early_stop ? 'stopped_early')
     or v_early_stop - array[
       'stopped_early', 'stop_condition_id', 'observed_value', 'evidence_ref'
     ] <> '{}'::jsonb
     or jsonb_typeof(v_early_stop -> 'stopped_early') is distinct from 'boolean' then
    return false;
  end if;
  foreach v_key in array array['stop_condition_id', 'evidence_ref']
  loop
    if v_early_stop ? v_key
       and (
         jsonb_typeof(v_early_stop -> v_key) is distinct from 'string'
         or char_length(btrim(v_early_stop ->> v_key)) not between 1 and 200
       ) then
      return false;
    end if;
  end loop;
  if v_early_stop ? 'observed_value'
     and jsonb_typeof(v_early_stop -> 'observed_value') is distinct from 'number' then
    return false;
  end if;
  return true;
exception when others then
  return false;
end;
$$;

create or replace function public.experiment_ledger_analysis_is_safe(
  p_value jsonb
)
returns boolean
language plpgsql
immutable
strict
set search_path = ''
as $$
declare
  v_commercial jsonb;
  v_decision jsonb;
  v_number numeric;
  v_key text;
begin
  if jsonb_typeof(p_value) is distinct from 'object'
     or not (p_value ?& array[
       'schema_version', 'analysis_id', 'experiment_id', 'result_id', 'analyzed_at',
       'analysis_validity', 'causal_status', 'causal_effect_claimed',
       'causal_effect_claim_reason', 'limitations', 'guardrail_status',
       'commercial_effect', 'lesson_candidate', 'next_decision', 'analysis_hash'
     ])
     or p_value - array[
       'schema_version', 'analysis_id', 'experiment_id', 'result_id', 'analyzed_at',
       'analysis_validity', 'causal_status', 'causal_effect_claimed',
       'causal_effect_claim_reason', 'limitations', 'guardrail_status',
       'commercial_effect', 'lesson_candidate', 'next_decision', 'analysis_hash'
     ] <> '{}'::jsonb
     or p_value ->> 'schema_version' is distinct from 'experiment-ledger.v0.1'
     or coalesce(p_value ->> 'analyzed_at', '')
        !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?Z$'
     or coalesce(p_value ->> 'analysis_validity', '') not in ('VALID', 'INVALID')
     or coalesce(p_value ->> 'causal_status', '') not in (
       'DESCRIPTIVE_ONLY', 'OBSERVATIONAL_ASSOCIATION', 'QUASI_EXPERIMENTAL',
       'RANDOMIZED_EXPERIMENT', 'CAUSAL_NOT_ESTABLISHED', 'INVALID_MEASUREMENT',
       'INSUFFICIENT_SAMPLE'
     )
     or p_value -> 'causal_effect_claimed' is distinct from 'false'::jsonb
     or char_length(btrim(coalesce(p_value ->> 'causal_effect_claim_reason', ''))) not between 1 and 2000
     or public.experiment_ledger_string_array_is_safe(
       p_value -> 'limitations', 0, 2000, false, false
     ) is distinct from true
     or coalesce(p_value ->> 'guardrail_status', '') not in ('PASS', 'FAIL', 'MISSING_OR_IMMATURE')
     or p_value ->> 'analysis_hash' !~ '^[a-f0-9]{64}$' then
    return false;
  end if;
  perform (p_value ->> 'analysis_id')::uuid;
  perform (p_value ->> 'experiment_id')::uuid;
  perform (p_value ->> 'result_id')::uuid;
  perform (p_value ->> 'analyzed_at')::timestamptz;

  v_commercial := p_value -> 'commercial_effect';
  if jsonb_typeof(v_commercial) is distinct from 'object'
     or not (v_commercial ?& array[
       'status', 'metric_key', 'definition_version', 'reporting_currency',
       'costs_complete', 'causal_commercial_effect_claimed'
     ])
     or v_commercial - array[
       'status', 'metric_key', 'definition_version', 'reporting_currency',
       'incremental_revenue_minor', 'contribution_margin_delta_minor', 'costs_complete',
       'causal_commercial_effect_claimed'
     ] <> '{}'::jsonb
     or coalesce(v_commercial ->> 'status', '') not in (
       'POSITIVE', 'NEUTRAL', 'NEGATIVE', 'NOT_ESTABLISHED'
     )
     or char_length(btrim(coalesce(v_commercial ->> 'metric_key', ''))) not between 1 and 200
     or jsonb_typeof(v_commercial -> 'definition_version') is distinct from 'number'
     or (v_commercial ->> 'definition_version')::numeric <= 0
     or (v_commercial ->> 'definition_version')::numeric > 9007199254740991
     or (v_commercial ->> 'definition_version')::numeric
        <> trunc((v_commercial ->> 'definition_version')::numeric)
     or coalesce(v_commercial ->> 'reporting_currency', '') !~ '^[A-Z]{3}$'
     or jsonb_typeof(v_commercial -> 'costs_complete') is distinct from 'boolean'
     or v_commercial -> 'causal_commercial_effect_claimed' is distinct from 'false'::jsonb then
    return false;
  end if;
  foreach v_key in array array['incremental_revenue_minor', 'contribution_margin_delta_minor']
  loop
    if v_commercial ? v_key then
      if jsonb_typeof(v_commercial -> v_key) is distinct from 'number' then
        return false;
      end if;
      v_number := (v_commercial ->> v_key)::numeric;
      if abs(v_number) > 9007199254740991 or v_number <> trunc(v_number) then
        return false;
      end if;
    end if;
  end loop;

  if p_value -> 'lesson_candidate' <> 'null'::jsonb
     and public.experiment_ledger_initial_lesson_is_safe(
       p_value -> 'lesson_candidate'
     ) is distinct from true then
    return false;
  end if;

  v_decision := p_value -> 'next_decision';
  if jsonb_typeof(v_decision) is distinct from 'object'
     or not (v_decision ?& array[
       'decision', 'rationale_codes', 'advisory_only', 'action_authorized'
     ])
     or v_decision - array[
       'decision', 'rationale_codes', 'advisory_only', 'action_authorized'
     ] <> '{}'::jsonb
     or coalesce(v_decision ->> 'decision', '') not in (
       'FIX_MEASUREMENT', 'COLLECT_MORE_DATA', 'WAIT_FOR_GUARDRAIL_DATA',
       'WAIT_FOR_ECONOMICS_DATA', 'DO_NOT_SCALE', 'REPLICATE',
       'REVIEW_FOR_BOUNDED_SCALE'
     )
     or public.experiment_ledger_string_array_is_safe(
       v_decision -> 'rationale_codes', 1, 200, false, false
     ) is distinct from true
     or v_decision -> 'advisory_only' is distinct from 'true'::jsonb
     or v_decision -> 'action_authorized' is distinct from 'false'::jsonb then
    return false;
  end if;
  return true;
exception when others then
  return false;
end;
$$;

create or replace function public.experiment_ledger_definition_is_safe(
  p_definition jsonb
)
returns boolean
language plpgsql
immutable
strict
set search_path = ''
as $$
declare
  v_context jsonb;
  v_diagnosis jsonb;
  v_hypothesis jsonb;
  v_confidence jsonb;
  v_design jsonb;
  v_intervention jsonb;
  v_variants jsonb;
  v_assignment jsonb;
  v_allocations jsonb;
  v_exposure jsonb;
  v_budget jsonb;
  v_primary jsonb;
  v_guardrails jsonb;
  v_stop_conditions jsonb;
  v_analysis_plan jsonb;
  v_snapshot jsonb;
  v_metric_versions jsonb;
  v_method text;
  v_variant jsonb;
  v_variant_id text;
  v_variant_ids text[] := array[]::text[];
  v_guardrail jsonb;
  v_guardrail_key text;
  v_guardrail_keys text[] := array[]::text[];
  v_stop_condition jsonb;
  v_stop_id text;
  v_stop_ids text[] := array[]::text[];
  v_item jsonb;
  v_item_text text;
  v_quality_ids text[] := array[]::text[];
  v_snapshot_quality_ids text[] := array[]::text[];
  v_entry record;
  v_matching_guardrail jsonb;
  v_numeric numeric;
  v_allocation_total numeric := 0;
  v_control_count integer := 0;
  v_treatment_count integer := 0;
  v_planned_start timestamptz;
  v_planned_end timestamptz;
begin
  if jsonb_typeof(p_definition) is distinct from 'object' then
    return false;
  end if;

  v_context := p_definition -> 'context_pins';
  v_diagnosis := p_definition -> 'diagnosis_reference';
  v_hypothesis := p_definition -> 'hypothesis';
  v_design := p_definition -> 'design';
  v_budget := p_definition -> 'budget';
  v_primary := p_definition -> 'primary_metric';
  v_guardrails := p_definition -> 'guardrail_metrics';
  v_stop_conditions := p_definition -> 'stop_conditions';
  v_analysis_plan := p_definition -> 'analysis_plan';
  v_snapshot := p_definition -> 'measurement_snapshot';

  if p_definition ->> 'schema_version' is distinct from 'experiment-ledger.v0.1'
     or p_definition - array[
       'schema_version', 'experiment_id', 'tenant_id', 'business_id', 'created_at',
       'privacy_classification', 'diagnosis_reference', 'context_pins', 'hypothesis',
       'design', 'budget', 'primary_metric', 'guardrail_metrics', 'stop_conditions',
       'analysis_plan', 'measurement_snapshot'
     ] <> '{}'::jsonb
     or p_definition ->> 'privacy_classification' is distinct from 'TENANT_PRIVATE'
     or coalesce(p_definition ->> 'created_at', '')
        !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?Z$'
     or jsonb_typeof(v_context) is distinct from 'object'
     or jsonb_typeof(v_diagnosis) is distinct from 'object'
     or jsonb_typeof(v_hypothesis) is distinct from 'object'
     or jsonb_typeof(v_design) is distinct from 'object'
     or jsonb_typeof(v_budget) is distinct from 'object'
     or jsonb_typeof(v_primary) is distinct from 'object'
     or jsonb_typeof(v_guardrails) is distinct from 'array'
     or jsonb_array_length(v_guardrails) = 0
     or jsonb_typeof(v_stop_conditions) is distinct from 'array'
     or jsonb_array_length(v_stop_conditions) = 0
     or jsonb_typeof(v_analysis_plan) is distinct from 'object'
     or jsonb_typeof(v_snapshot) is distinct from 'object' then
    return false;
  end if;

  if char_length(btrim(coalesce(v_diagnosis ->> 'diagnosis_id', ''))) not between 1 and 200
     or v_diagnosis - array[
       'diagnosis_id', 'diagnosis_hash', 'contract_version', 'reconciliation_status',
       'tenant_id', 'business_id'
     ] <> '{}'::jsonb
     or coalesce(v_diagnosis ->> 'diagnosis_hash', '') !~ '^[a-f0-9]{64}$'
     or char_length(btrim(coalesce(v_diagnosis ->> 'contract_version', ''))) not between 1 and 200
     or coalesce(v_diagnosis ->> 'reconciliation_status', '') not in ('GENERIC_REFERENCE', 'RECONCILED')
     or v_diagnosis ->> 'tenant_id' is distinct from p_definition ->> 'tenant_id'
     or v_diagnosis ->> 'business_id' is distinct from p_definition ->> 'business_id'
     or v_diagnosis ->> 'diagnosis_hash' is distinct from v_context ->> 'diagnosis_hash' then
    return false;
  end if;

  if coalesce(v_context ->> 'product_context_hash', '') !~ '^[a-f0-9]{64}$'
     or v_context - array[
       'product_context_hash', 'product_memory_snapshot_hash', 'professional_release_hash',
       'route_plan_hash', 'measurement_snapshot_hash', 'diagnosis_hash',
       'metric_definition_versions', 'quality_assessment_ids'
     ] <> '{}'::jsonb
     or coalesce(v_context ->> 'product_memory_snapshot_hash', '') !~ '^[a-f0-9]{64}$'
     or coalesce(v_context ->> 'professional_release_hash', '') !~ '^[a-f0-9]{64}$'
     or coalesce(v_context ->> 'route_plan_hash', '') !~ '^[a-f0-9]{64}$'
     or coalesce(v_context ->> 'measurement_snapshot_hash', '') !~ '^[a-f0-9]{64}$'
     or coalesce(v_context ->> 'diagnosis_hash', '') !~ '^[a-f0-9]{64}$'
     or jsonb_typeof(v_context -> 'metric_definition_versions') is distinct from 'object'
     or (v_context -> 'metric_definition_versions') = '{}'::jsonb
     or jsonb_typeof(v_context -> 'quality_assessment_ids') is distinct from 'array'
     or jsonb_array_length(v_context -> 'quality_assessment_ids') = 0 then
    return false;
  end if;
  v_metric_versions := v_context -> 'metric_definition_versions';
  for v_entry in select key, value from jsonb_each(v_metric_versions)
  loop
    if char_length(btrim(v_entry.key)) not between 1 and 200
       or jsonb_typeof(v_entry.value) is distinct from 'number' then
      return false;
    end if;
    v_numeric := (v_entry.value #>> '{}')::numeric;
    if v_numeric <= 0
       or v_numeric > 9007199254740991
       or v_numeric <> trunc(v_numeric) then
      return false;
    end if;
  end loop;
  for v_item in select value from jsonb_array_elements(v_context -> 'quality_assessment_ids')
  loop
    if jsonb_typeof(v_item) is distinct from 'string' then
      return false;
    end if;
    v_item_text := v_item #>> '{}';
    if char_length(btrim(v_item_text)) not between 1 and 200
       or array_position(v_quality_ids, v_item_text) is not null then
      return false;
    end if;
    v_quality_ids := array_append(v_quality_ids, v_item_text);
  end loop;

  v_confidence := v_hypothesis -> 'pretest_confidence';
  if char_length(btrim(coalesce(v_hypothesis ->> 'hypothesis_id', ''))) not between 1 and 200
     or v_hypothesis - array[
       'hypothesis_id', 'statement', 'mechanism', 'predicted_direction',
       'falsification_condition', 'rationale_evidence_refs', 'pretest_confidence'
     ] <> '{}'::jsonb
     or char_length(btrim(coalesce(v_hypothesis ->> 'statement', ''))) not between 1 and 2000
     or char_length(btrim(coalesce(v_hypothesis ->> 'mechanism', ''))) not between 1 and 2000
     or coalesce(v_hypothesis ->> 'predicted_direction', '') not in ('INCREASE', 'DECREASE', 'NO_CHANGE')
     or char_length(btrim(coalesce(v_hypothesis ->> 'falsification_condition', ''))) not between 1 and 2000
     or jsonb_typeof(v_hypothesis -> 'rationale_evidence_refs') is distinct from 'array'
     or jsonb_array_length(v_hypothesis -> 'rationale_evidence_refs') = 0
     or jsonb_typeof(v_confidence) is distinct from 'object'
     or v_confidence - array['value', 'basis'] <> '{}'::jsonb
     or jsonb_typeof(v_confidence -> 'value') is distinct from 'number'
     or char_length(btrim(coalesce(v_confidence ->> 'basis', ''))) not between 1 and 2000 then
    return false;
  end if;
  v_numeric := (v_confidence ->> 'value')::numeric;
  if v_numeric < 0 or v_numeric > 1 then
    return false;
  end if;
  for v_item in select value from jsonb_array_elements(v_hypothesis -> 'rationale_evidence_refs')
  loop
    if jsonb_typeof(v_item) is distinct from 'string'
       or char_length(btrim(v_item #>> '{}')) not between 1 and 200 then
      return false;
    end if;
  end loop;

  v_method := v_design ->> 'method';
  v_intervention := v_design -> 'intervention';
  v_variants := v_design -> 'variants';
  v_assignment := v_design -> 'assignment';
  v_exposure := v_design -> 'exposure';
  if coalesce(v_method, '') not in (
       'RANDOMIZED_CONTROLLED', 'QUASI_EXPERIMENTAL', 'OBSERVATIONAL', 'BEFORE_AFTER', 'DESCRIPTIVE'
     )
     or v_design - array[
       'method', 'comparison', 'intervention', 'variants', 'assignment', 'exposure'
     ] <> '{}'::jsonb
     or coalesce(v_design ->> 'comparison', '') not in (
       'CONCURRENT_CONTROL', 'MATCHED_CONTROL', 'HISTORICAL_BASELINE', 'NO_CONTROL'
     )
     or jsonb_typeof(v_intervention) is distinct from 'object'
     or jsonb_typeof(v_variants) is distinct from 'array'
     or jsonb_array_length(v_variants) = 0
     or jsonb_typeof(v_assignment) is distinct from 'object'
     or jsonb_typeof(v_exposure) is distinct from 'object' then
    return false;
  end if;

  if char_length(btrim(coalesce(v_intervention ->> 'intervention_id', ''))) not between 1 and 200
     or v_intervention - array[
       'intervention_id', 'intervention_type', 'description', 'version',
       'changed_variables', 'execution_mode'
     ] <> '{}'::jsonb
     or char_length(btrim(coalesce(v_intervention ->> 'intervention_type', ''))) not between 1 and 200
     or char_length(btrim(coalesce(v_intervention ->> 'description', ''))) not between 1 and 2000
     or char_length(btrim(coalesce(v_intervention ->> 'version', ''))) not between 1 and 200
     or jsonb_typeof(v_intervention -> 'changed_variables') is distinct from 'array'
     or jsonb_array_length(v_intervention -> 'changed_variables') = 0
     or v_intervention ->> 'execution_mode' is distinct from 'OFFLINE_CONTRACT_ONLY' then
    return false;
  end if;
  for v_item in select value from jsonb_array_elements(v_intervention -> 'changed_variables')
  loop
    if jsonb_typeof(v_item) is distinct from 'string'
       or char_length(btrim(v_item #>> '{}')) not between 1 and 200 then
      return false;
    end if;
  end loop;

  for v_variant in select value from jsonb_array_elements(v_variants)
  loop
    v_variant_id := v_variant ->> 'variant_id';
    if jsonb_typeof(v_variant) is distinct from 'object'
       or v_variant - array[
         'variant_id', 'role', 'label', 'intervention_ids', 'allocation'
       ] <> '{}'::jsonb
       or char_length(btrim(coalesce(v_variant_id, ''))) not between 1 and 200
       or array_position(v_variant_ids, v_variant_id) is not null
       or coalesce(v_variant ->> 'role', '') not in ('CONTROL', 'TREATMENT', 'OBSERVED_BASELINE')
       or char_length(btrim(coalesce(v_variant ->> 'label', ''))) not between 1 and 200
       or jsonb_typeof(v_variant -> 'intervention_ids') is distinct from 'array'
       or jsonb_typeof(v_variant -> 'allocation') is distinct from 'number' then
      return false;
    end if;
    v_numeric := (v_variant ->> 'allocation')::numeric;
    if v_numeric <= 0 or v_numeric > 1 then
      return false;
    end if;
    for v_item in select value from jsonb_array_elements(v_variant -> 'intervention_ids')
    loop
      if jsonb_typeof(v_item) is distinct from 'string'
         or (v_item #>> '{}') is distinct from (v_intervention ->> 'intervention_id') then
        return false;
      end if;
    end loop;
    v_variant_ids := array_append(v_variant_ids, v_variant_id);
    if v_variant ->> 'role' = 'CONTROL' then
      v_control_count := v_control_count + 1;
    end if;
    if v_variant ->> 'role' = 'TREATMENT' then
      v_treatment_count := v_treatment_count + 1;
    end if;
  end loop;

  v_allocations := v_assignment -> 'allocation_by_variant';
  if coalesce(v_assignment ->> 'method', '') not in ('RANDOM', 'RULE_BASED', 'SELF_SELECTED', 'NONE')
     or v_assignment - array[
       'method', 'unit', 'randomization_salt_hash', 'allocation_by_variant',
       'stratification_keys'
     ] <> '{}'::jsonb
     or char_length(btrim(coalesce(v_assignment ->> 'unit', ''))) not between 1 and 200
     or jsonb_typeof(v_allocations) is distinct from 'object'
     or (select count(*) from jsonb_object_keys(v_allocations)) <> cardinality(v_variant_ids)
     or jsonb_typeof(v_assignment -> 'stratification_keys') is distinct from 'array'
     or (
       v_assignment ? 'randomization_salt_hash'
       and coalesce(v_assignment ->> 'randomization_salt_hash', '') !~ '^[a-f0-9]{64}$'
     ) then
    return false;
  end if;
  for v_item in select value from jsonb_array_elements(v_assignment -> 'stratification_keys')
  loop
    if jsonb_typeof(v_item) is distinct from 'string'
       or char_length(btrim(v_item #>> '{}')) not between 1 and 200 then
      return false;
    end if;
  end loop;
  foreach v_variant_id in array v_variant_ids
  loop
    if not (v_allocations ? v_variant_id)
       or jsonb_typeof(v_allocations -> v_variant_id) is distinct from 'number' then
      return false;
    end if;
    v_numeric := (v_allocations ->> v_variant_id)::numeric;
    if v_numeric <= 0 or v_numeric > 1 then
      return false;
    end if;
    v_allocation_total := v_allocation_total + v_numeric;
    select value into v_variant
    from jsonb_array_elements(v_variants)
    where value ->> 'variant_id' = v_variant_id;
    if abs((v_variant ->> 'allocation')::numeric - v_numeric) > 0.000000001 then
      return false;
    end if;
  end loop;
  if abs(v_allocation_total - 1) > 0.000000001 then
    return false;
  end if;

  if v_method = 'RANDOMIZED_CONTROLLED'
     and (
       v_design ->> 'comparison' is distinct from 'CONCURRENT_CONTROL'
       or v_assignment ->> 'method' is distinct from 'RANDOM'
       or coalesce(v_assignment ->> 'randomization_salt_hash', '') !~ '^[a-f0-9]{64}$'
       or v_control_count = 0
       or v_treatment_count = 0
     ) then
    return false;
  end if;
  if v_method = 'QUASI_EXPERIMENTAL'
     and (
       v_assignment ->> 'method' is distinct from 'RULE_BASED'
       or coalesce(v_design ->> 'comparison', '') not in ('MATCHED_CONTROL', 'CONCURRENT_CONTROL')
       or v_control_count = 0
       or v_treatment_count = 0
     ) then
    return false;
  end if;

  if char_length(btrim(coalesce(v_exposure ->> 'population', ''))) not between 1 and 2000
     or v_exposure - array[
       'population', 'exposure_unit', 'minimum_exposure', 'maximum_exposure',
       'planned_start_at', 'planned_end_at', 'eligibility_conditions',
       'exclusion_conditions', 'action_authorized'
     ] <> '{}'::jsonb
     or char_length(btrim(coalesce(v_exposure ->> 'exposure_unit', ''))) not between 1 and 200
     or jsonb_typeof(v_exposure -> 'minimum_exposure') is distinct from 'number'
     or jsonb_typeof(v_exposure -> 'maximum_exposure') is distinct from 'number'
     or coalesce(v_exposure ->> 'planned_start_at', '')
        !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?Z$'
     or coalesce(v_exposure ->> 'planned_end_at', '')
        !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?Z$'
     or jsonb_typeof(v_exposure -> 'eligibility_conditions') is distinct from 'array'
     or jsonb_array_length(v_exposure -> 'eligibility_conditions') = 0
     or jsonb_typeof(v_exposure -> 'exclusion_conditions') is distinct from 'array'
     or v_exposure -> 'action_authorized' is distinct from 'false'::jsonb then
    return false;
  end if;
  v_numeric := (v_exposure ->> 'minimum_exposure')::numeric;
  if v_numeric < 0
     or v_numeric > 9007199254740991
     or v_numeric <> trunc(v_numeric) then
    return false;
  end if;
  if (v_exposure ->> 'maximum_exposure')::numeric <= 0
     or (v_exposure ->> 'maximum_exposure')::numeric > 9007199254740991
     or (v_exposure ->> 'maximum_exposure')::numeric <> trunc((v_exposure ->> 'maximum_exposure')::numeric)
     or v_numeric > (v_exposure ->> 'maximum_exposure')::numeric then
    return false;
  end if;
  v_planned_start := (v_exposure ->> 'planned_start_at')::timestamptz;
  v_planned_end := (v_exposure ->> 'planned_end_at')::timestamptz;
  if v_planned_start >= v_planned_end then
    return false;
  end if;
  for v_item in
    select value from jsonb_array_elements(v_exposure -> 'eligibility_conditions')
    union all
    select value from jsonb_array_elements(v_exposure -> 'exclusion_conditions')
  loop
    if jsonb_typeof(v_item) is distinct from 'string'
       or char_length(btrim(v_item #>> '{}')) not between 1 and 2000 then
      return false;
    end if;
  end loop;

  if coalesce(v_budget ->> 'currency', '') !~ '^[A-Z]{3}$'
     or v_budget - array[
       'currency', 'total_cap_minor', 'daily_cap_minor', 'approval_reference_id',
       'spend_authorized'
     ] <> '{}'::jsonb
     or jsonb_typeof(v_budget -> 'total_cap_minor') is distinct from 'number'
     or jsonb_typeof(v_budget -> 'daily_cap_minor') is distinct from 'number'
     or char_length(btrim(coalesce(v_budget ->> 'approval_reference_id', ''))) not between 1 and 200
     or v_budget -> 'spend_authorized' is distinct from 'false'::jsonb then
    return false;
  end if;
  if (v_budget ->> 'total_cap_minor')::numeric < 0
     or (v_budget ->> 'total_cap_minor')::numeric > 9007199254740991
     or (v_budget ->> 'total_cap_minor')::numeric <> trunc((v_budget ->> 'total_cap_minor')::numeric)
     or (v_budget ->> 'daily_cap_minor')::numeric < 0
     or (v_budget ->> 'daily_cap_minor')::numeric > 9007199254740991
     or (v_budget ->> 'daily_cap_minor')::numeric <> trunc((v_budget ->> 'daily_cap_minor')::numeric)
     or (v_budget ->> 'daily_cap_minor')::numeric > (v_budget ->> 'total_cap_minor')::numeric then
    return false;
  end if;

  if char_length(btrim(coalesce(v_primary ->> 'metric_key', ''))) not between 1 and 200
     or v_primary - array[
       'metric_key', 'definition_version', 'unit', 'observation_window',
       'desired_direction', 'minimum_useful_effect'
     ] <> '{}'::jsonb
     or jsonb_typeof(v_primary -> 'definition_version') is distinct from 'number'
     or char_length(btrim(coalesce(v_primary ->> 'unit', ''))) not between 1 and 200
     or char_length(btrim(coalesce(v_primary ->> 'observation_window', ''))) not between 1 and 2000
     or coalesce(v_primary ->> 'desired_direction', '') not in ('INCREASE', 'DECREASE')
     or jsonb_typeof(v_primary -> 'minimum_useful_effect') is distinct from 'number' then
    return false;
  end if;
  if (v_primary ->> 'definition_version')::numeric <= 0
     or (v_primary ->> 'definition_version')::numeric > 9007199254740991
     or (v_primary ->> 'definition_version')::numeric <> trunc((v_primary ->> 'definition_version')::numeric)
     or (v_primary ->> 'minimum_useful_effect')::numeric < 0
     or (v_metric_versions ->> (v_primary ->> 'metric_key'))::numeric
        is distinct from (v_primary ->> 'definition_version')::numeric then
    return false;
  end if;

  for v_guardrail in select value from jsonb_array_elements(v_guardrails)
  loop
    v_guardrail_key := v_guardrail ->> 'metric_key';
    if jsonb_typeof(v_guardrail) is distinct from 'object'
       or v_guardrail - array[
         'metric_key', 'definition_version', 'unit', 'observation_window',
         'harm_operator', 'harm_threshold', 'required_for_scaling'
       ] <> '{}'::jsonb
       or char_length(btrim(coalesce(v_guardrail_key, ''))) not between 1 and 200
       or v_guardrail_key = v_primary ->> 'metric_key'
       or array_position(v_guardrail_keys, v_guardrail_key) is not null
       or jsonb_typeof(v_guardrail -> 'definition_version') is distinct from 'number'
       or char_length(btrim(coalesce(v_guardrail ->> 'unit', ''))) not between 1 and 200
       or char_length(btrim(coalesce(v_guardrail ->> 'observation_window', ''))) not between 1 and 2000
       or coalesce(v_guardrail ->> 'harm_operator', '') not in ('LT', 'LTE', 'GT', 'GTE')
       or jsonb_typeof(v_guardrail -> 'harm_threshold') is distinct from 'number'
       or v_guardrail -> 'required_for_scaling' is distinct from 'true'::jsonb then
      return false;
    end if;
    if (v_guardrail ->> 'definition_version')::numeric <= 0
       or (v_guardrail ->> 'definition_version')::numeric > 9007199254740991
       or (v_guardrail ->> 'definition_version')::numeric <> trunc((v_guardrail ->> 'definition_version')::numeric)
       or (v_metric_versions ->> v_guardrail_key)::numeric
          is distinct from (v_guardrail ->> 'definition_version')::numeric then
      return false;
    end if;
    v_guardrail_keys := array_append(v_guardrail_keys, v_guardrail_key);
  end loop;

  for v_stop_condition in select value from jsonb_array_elements(v_stop_conditions)
  loop
    v_stop_id := v_stop_condition ->> 'stop_condition_id';
    if jsonb_typeof(v_stop_condition) is distinct from 'object'
       or v_stop_condition - array[
         'stop_condition_id', 'type', 'metric_key', 'operator', 'threshold', 'description'
       ] <> '{}'::jsonb
       or char_length(btrim(coalesce(v_stop_id, ''))) not between 1 and 200
       or array_position(v_stop_ids, v_stop_id) is not null
       or coalesce(v_stop_condition ->> 'type', '') not in (
         'SUCCESS', 'FUTILITY', 'GUARDRAIL_HARM', 'TRACKING_FAILURE',
         'BUDGET_CAP', 'TIME_LIMIT', 'MAX_EXPOSURE'
       )
       or char_length(btrim(coalesce(v_stop_condition ->> 'metric_key', ''))) not between 1 and 200
       or coalesce(v_stop_condition ->> 'operator', '') not in ('LT', 'LTE', 'GT', 'GTE', 'EQ')
       or jsonb_typeof(v_stop_condition -> 'threshold') is distinct from 'number'
       or char_length(btrim(coalesce(v_stop_condition ->> 'description', ''))) not between 1 and 2000 then
      return false;
    end if;
    if v_stop_condition ->> 'type' = 'GUARDRAIL_HARM' then
      select value into v_matching_guardrail
      from jsonb_array_elements(v_guardrails)
      where value ->> 'metric_key' = v_stop_condition ->> 'metric_key';
      if v_matching_guardrail is null
         or v_matching_guardrail ->> 'harm_operator' is distinct from v_stop_condition ->> 'operator'
         or (v_matching_guardrail ->> 'harm_threshold')::numeric
            is distinct from (v_stop_condition ->> 'threshold')::numeric then
        return false;
      end if;
    end if;
    v_stop_ids := array_append(v_stop_ids, v_stop_id);
  end loop;

  if char_length(btrim(coalesce(v_analysis_plan ->> 'analysis_method', ''))) not between 1 and 200
     or v_analysis_plan - array[
       'analysis_method', 'estimand', 'minimum_sample_size', 'confidence_level',
       'exclusion_rules', 'missing_data_policy', 'multiple_comparison_policy',
       'decision_rule'
     ] <> '{}'::jsonb
     or char_length(btrim(coalesce(v_analysis_plan ->> 'estimand', ''))) not between 1 and 2000
     or jsonb_typeof(v_analysis_plan -> 'minimum_sample_size') is distinct from 'number'
     or jsonb_typeof(v_analysis_plan -> 'confidence_level') is distinct from 'number'
     or jsonb_typeof(v_analysis_plan -> 'exclusion_rules') is distinct from 'array'
     or char_length(btrim(coalesce(v_analysis_plan ->> 'missing_data_policy', ''))) not between 1 and 2000
     or char_length(btrim(coalesce(v_analysis_plan ->> 'multiple_comparison_policy', ''))) not between 1 and 2000
     or char_length(btrim(coalesce(v_analysis_plan ->> 'decision_rule', ''))) not between 1 and 2000 then
    return false;
  end if;
  if (v_analysis_plan ->> 'minimum_sample_size')::numeric <= 0
     or (v_analysis_plan ->> 'minimum_sample_size')::numeric > 9007199254740991
     or (v_analysis_plan ->> 'minimum_sample_size')::numeric
        <> trunc((v_analysis_plan ->> 'minimum_sample_size')::numeric)
     or (v_analysis_plan ->> 'confidence_level')::numeric <= 0
     or (v_analysis_plan ->> 'confidence_level')::numeric >= 1 then
    return false;
  end if;
  for v_item in select value from jsonb_array_elements(v_analysis_plan -> 'exclusion_rules')
  loop
    if jsonb_typeof(v_item) is distinct from 'string'
       or char_length(btrim(v_item #>> '{}')) not between 1 and 2000 then
      return false;
    end if;
  end loop;

  if char_length(btrim(coalesce(v_snapshot ->> 'snapshot_id', ''))) not between 1 and 200
     or v_snapshot - array[
       'snapshot_id', 'content_hash', 'metric_definition_versions', 'quality_assessment_ids'
     ] <> '{}'::jsonb
     or coalesce(v_snapshot ->> 'content_hash', '') !~ '^[a-f0-9]{64}$'
     or v_snapshot ->> 'content_hash' is distinct from v_context ->> 'measurement_snapshot_hash'
     or v_snapshot -> 'metric_definition_versions' is distinct from v_metric_versions
     or jsonb_typeof(v_snapshot -> 'quality_assessment_ids') is distinct from 'array'
     or jsonb_array_length(v_snapshot -> 'quality_assessment_ids') = 0 then
    return false;
  end if;
  for v_item in select value from jsonb_array_elements(v_snapshot -> 'quality_assessment_ids')
  loop
    if jsonb_typeof(v_item) is distinct from 'string' then
      return false;
    end if;
    v_item_text := v_item #>> '{}';
    if char_length(btrim(v_item_text)) not between 1 and 200
       or array_position(v_snapshot_quality_ids, v_item_text) is not null then
      return false;
    end if;
    v_snapshot_quality_ids := array_append(v_snapshot_quality_ids, v_item_text);
  end loop;
  if (
       select array_agg(item order by item)
       from unnest(v_snapshot_quality_ids) ids(item)
     ) is distinct from (
       select array_agg(item order by item)
       from unnest(v_quality_ids) ids(item)
     ) then
    return false;
  end if;

  return true;
exception when others then
  return false;
end;
$$;

create table public.experiment_ledger_experiments (
  id uuid primary key,
  tenant_id uuid not null,
  business_id uuid not null,
  schema_version text not null,
  privacy_classification text not null,
  current_state public.experiment_ledger_state not null default 'DRAFT',
  definition jsonb not null,
  definition_hash text not null,
  product_context_hash text not null,
  product_memory_snapshot_hash text not null,
  professional_release_hash text not null,
  route_plan_hash text not null,
  measurement_snapshot_hash text not null,
  diagnosis_hash text not null,
  metric_definition_versions jsonb not null,
  quality_assessment_ids jsonb not null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null,
  last_transition_at timestamptz not null,
  updated_at timestamptz not null default now(),
  unique (id, tenant_id, business_id),
  foreign key (business_id, tenant_id)
    references public.businesses (id, tenant_id) on delete cascade,
  constraint experiment_ledger_schema_version check (
    schema_version = 'experiment-ledger.v0.1'
  ),
  constraint experiment_ledger_privacy_classification check (
    privacy_classification = 'TENANT_PRIVATE'
  ),
  constraint experiment_ledger_definition_object check (jsonb_typeof(definition) = 'object'),
  constraint experiment_ledger_definition_safety check (
    public.experiment_ledger_definition_is_safe(definition)
  ),
  constraint experiment_ledger_metric_versions_object check (
    jsonb_typeof(metric_definition_versions) = 'object'
    and metric_definition_versions <> '{}'::jsonb
  ),
  constraint experiment_ledger_quality_ids_array check (
    jsonb_typeof(quality_assessment_ids) = 'array'
    and jsonb_array_length(quality_assessment_ids) > 0
  ),
  constraint experiment_ledger_definition_hash_format check (
    definition_hash ~ '^[a-f0-9]{64}$'
  ),
  constraint experiment_ledger_product_context_hash_format check (
    product_context_hash ~ '^[a-f0-9]{64}$'
  ),
  constraint experiment_ledger_product_memory_hash_format check (
    product_memory_snapshot_hash ~ '^[a-f0-9]{64}$'
  ),
  constraint experiment_ledger_professional_release_hash_format check (
    professional_release_hash ~ '^[a-f0-9]{64}$'
  ),
  constraint experiment_ledger_route_plan_hash_format check (
    route_plan_hash ~ '^[a-f0-9]{64}$'
  ),
  constraint experiment_ledger_measurement_snapshot_hash_format check (
    measurement_snapshot_hash ~ '^[a-f0-9]{64}$'
  ),
  constraint experiment_ledger_diagnosis_hash_format check (
    diagnosis_hash ~ '^[a-f0-9]{64}$'
  ),
  constraint experiment_ledger_definition_scope check (coalesce((
    definition ->> 'experiment_id' = id::text
    and definition ->> 'tenant_id' = tenant_id::text
    and definition ->> 'business_id' = business_id::text
    and definition ->> 'schema_version' = schema_version
    and definition ->> 'privacy_classification' = privacy_classification
  ), false)),
  constraint experiment_ledger_definition_pins check (coalesce((
    definition #>> '{context_pins,product_context_hash}' = product_context_hash
    and definition #>> '{context_pins,product_memory_snapshot_hash}' = product_memory_snapshot_hash
    and definition #>> '{context_pins,professional_release_hash}' = professional_release_hash
    and definition #>> '{context_pins,route_plan_hash}' = route_plan_hash
    and definition #>> '{context_pins,measurement_snapshot_hash}' = measurement_snapshot_hash
    and definition #>> '{context_pins,diagnosis_hash}' = diagnosis_hash
    and definition #> '{context_pins,metric_definition_versions}' = metric_definition_versions
    and definition #> '{context_pins,quality_assessment_ids}' = quality_assessment_ids
    and definition #>> '{diagnosis_reference,diagnosis_hash}' = diagnosis_hash
    and definition #>> '{measurement_snapshot,content_hash}' = measurement_snapshot_hash
    and definition #> '{measurement_snapshot,metric_definition_versions}' = metric_definition_versions
    and definition #> '{measurement_snapshot,quality_assessment_ids}' = quality_assessment_ids
  ), false)),
  constraint experiment_ledger_diagnosis_scope check (coalesce((
    definition #>> '{diagnosis_reference,tenant_id}' = tenant_id::text
    and definition #>> '{diagnosis_reference,business_id}' = business_id::text
  ), false)),
  constraint experiment_ledger_no_action_authority check (coalesce((
    definition #>> '{design,intervention,execution_mode}' = 'OFFLINE_CONTRACT_ONLY'
    and definition #> '{design,exposure,action_authorized}' = 'false'::jsonb
    and definition #> '{budget,spend_authorized}' = 'false'::jsonb
  ), false)),
  constraint experiment_ledger_created_at_matches check (
    definition ->> 'created_at' = created_at::text
      or (definition ->> 'created_at')::timestamptz = created_at
  ),
  constraint experiment_ledger_transition_clock check (last_transition_at >= created_at)
);

create table public.experiment_ledger_transitions (
  id uuid primary key,
  tenant_id uuid not null,
  business_id uuid not null,
  experiment_id uuid not null,
  from_state public.experiment_ledger_state not null,
  to_state public.experiment_ledger_state not null,
  occurred_at timestamptz not null,
  actor_user_id uuid references auth.users (id) on delete set null,
  reason text not null,
  evidence jsonb not null default '{}'::jsonb,
  policy_version text not null,
  request_hash text not null,
  created_at timestamptz not null default now(),
  unique (experiment_id, id),
  foreign key (experiment_id, tenant_id, business_id)
    references public.experiment_ledger_experiments (id, tenant_id, business_id)
    on delete cascade,
  constraint experiment_ledger_transition_reason check (
    char_length(btrim(reason)) between 1 and 2000
  ),
  constraint experiment_ledger_transition_evidence_object check (
    jsonb_typeof(evidence) = 'object'
  ),
  constraint experiment_ledger_transition_evidence_safety check (
    public.experiment_ledger_transition_evidence_is_safe(evidence)
  ),
  constraint experiment_ledger_transition_policy check (
    policy_version = 'experiment-ledger-policy.v0.1'
  ),
  constraint experiment_ledger_transition_request_hash check (
    request_hash ~ '^[a-f0-9]{64}$'
  )
);

create table public.experiment_ledger_results (
  id uuid primary key,
  tenant_id uuid not null,
  business_id uuid not null,
  experiment_id uuid not null,
  submission_key text not null,
  result jsonb not null,
  result_hash text not null,
  submitted_by uuid references auth.users (id) on delete set null,
  submitted_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (experiment_id),
  unique (tenant_id, business_id, submission_key),
  unique (id, tenant_id, business_id, experiment_id),
  foreign key (experiment_id, tenant_id, business_id)
    references public.experiment_ledger_experiments (id, tenant_id, business_id)
    on delete cascade,
  constraint experiment_ledger_result_object check (jsonb_typeof(result) = 'object'),
  constraint experiment_ledger_result_safety check (
    public.experiment_ledger_result_is_safe(result)
  ),
  constraint experiment_ledger_result_hash_format check (result_hash ~ '^[a-f0-9]{64}$'),
  constraint experiment_ledger_result_scope check (coalesce((
    result ->> 'result_id' = id::text
    and result ->> 'experiment_id' = experiment_id::text
    and result ->> 'tenant_id' = tenant_id::text
    and result ->> 'business_id' = business_id::text
    and result ->> 'submission_key' = submission_key
    and result ->> 'result_hash' = result_hash
  ), false)),
  constraint experiment_ledger_result_schema check (
    coalesce(result ->> 'schema_version' = 'experiment-ledger.v0.1', false)
  )
);

create table public.experiment_ledger_analyses (
  id uuid primary key,
  tenant_id uuid not null,
  business_id uuid not null,
  experiment_id uuid not null,
  result_id uuid not null,
  analysis jsonb not null,
  analysis_hash text not null,
  analysis_validity text not null,
  causal_status public.experiment_ledger_causal_status not null,
  causal_effect_claimed boolean not null default false,
  analyzed_by uuid references auth.users (id) on delete set null,
  analyzed_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (experiment_id),
  unique (result_id),
  unique (id, tenant_id, business_id, experiment_id),
  foreign key (result_id, tenant_id, business_id, experiment_id)
    references public.experiment_ledger_results (id, tenant_id, business_id, experiment_id)
    on delete cascade,
  constraint experiment_ledger_analysis_object check (jsonb_typeof(analysis) = 'object'),
  constraint experiment_ledger_analysis_safety check (
    public.experiment_ledger_analysis_is_safe(analysis)
  ),
  constraint experiment_ledger_analysis_hash_format check (analysis_hash ~ '^[a-f0-9]{64}$'),
  constraint experiment_ledger_analysis_validity check (
    analysis_validity in ('VALID', 'INVALID')
  ),
  constraint experiment_ledger_no_causal_overclaim check (coalesce((
    causal_effect_claimed = false
    and analysis ->> 'causal_effect_claimed' = 'false'
    and analysis #>> '{commercial_effect,causal_commercial_effect_claimed}' = 'false'
  ), false)),
  constraint experiment_ledger_analysis_advisory_only check (coalesce((
    analysis #>> '{next_decision,advisory_only}' = 'true'
    and analysis #> '{next_decision,action_authorized}' = 'false'::jsonb
  ), false)),
  constraint experiment_ledger_analysis_scope check (coalesce((
    analysis ->> 'analysis_id' = id::text
    and analysis ->> 'experiment_id' = experiment_id::text
    and analysis ->> 'result_id' = result_id::text
    and analysis ->> 'analysis_hash' = analysis_hash
    and analysis ->> 'analysis_validity' = analysis_validity
    and analysis ->> 'causal_status' = causal_status::text
    and analysis ->> 'schema_version' = 'experiment-ledger.v0.1'
  ), false))
);

create table public.experiment_ledger_lessons (
  id uuid primary key,
  tenant_id uuid not null,
  business_id uuid not null,
  source_experiment_id uuid not null,
  source_analysis_id uuid not null,
  current_state public.experiment_ledger_lesson_state not null default 'OBSERVATION',
  observation jsonb not null,
  observation_hash text not null,
  causal_status public.experiment_ledger_causal_status not null,
  statement text not null,
  applicable_conditions jsonb not null,
  excluded_conditions jsonb not null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null,
  last_transition_at timestamptz not null,
  updated_at timestamptz not null default now(),
  unique (source_experiment_id),
  unique (source_analysis_id),
  unique (id, tenant_id, business_id),
  foreign key (source_analysis_id, tenant_id, business_id, source_experiment_id)
    references public.experiment_ledger_analyses (id, tenant_id, business_id, experiment_id)
    on delete cascade,
  constraint experiment_ledger_observation_object check (jsonb_typeof(observation) = 'object'),
  constraint experiment_ledger_observation_safety check (
    public.experiment_ledger_initial_lesson_is_safe(observation)
  ),
  constraint experiment_ledger_observation_hash_format check (
    observation_hash ~ '^[a-f0-9]{64}$'
  ),
  constraint experiment_ledger_observation_scope check (coalesce((
    observation ->> 'lesson_candidate_id' = id::text
    and observation ->> 'tenant_id' = tenant_id::text
    and observation ->> 'business_id' = business_id::text
    and observation ->> 'state' = 'OBSERVATION'
    and observation ->> 'causal_status' = causal_status::text
    and observation ->> 'statement' = statement
    and observation ->> 'schema_version' = 'experiment-ledger.v0.1'
  ), false)),
  constraint experiment_ledger_lesson_conditions check (coalesce((
    jsonb_typeof(applicable_conditions) = 'array'
    and jsonb_array_length(applicable_conditions) > 0
    and jsonb_typeof(excluded_conditions) = 'array'
    and observation -> 'applicable_conditions' = applicable_conditions
    and observation -> 'excluded_conditions' = excluded_conditions
  ), false)),
  constraint experiment_ledger_lesson_clock check (last_transition_at >= created_at)
);

create table public.experiment_ledger_lesson_transitions (
  id uuid primary key,
  tenant_id uuid not null,
  business_id uuid not null,
  lesson_id uuid not null,
  from_state public.experiment_ledger_lesson_state not null,
  to_state public.experiment_ledger_lesson_state not null,
  occurred_at timestamptz not null,
  reviewer_user_id uuid references auth.users (id) on delete set null,
  reason text not null,
  evidence_experiment_ids uuid[] not null,
  evidence_analysis_ids uuid[] not null,
  projection jsonb not null,
  projection_hash text not null,
  request_hash text not null,
  created_at timestamptz not null default now(),
  unique (lesson_id, id),
  foreign key (lesson_id, tenant_id, business_id)
    references public.experiment_ledger_lessons (id, tenant_id, business_id)
    on delete cascade,
  constraint experiment_ledger_lesson_transition_reason check (
    char_length(btrim(reason)) between 1 and 2000
  ),
  constraint experiment_ledger_lesson_evidence_present check (
    cardinality(evidence_experiment_ids) > 0
    and cardinality(evidence_analysis_ids) > 0
  ),
  constraint experiment_ledger_lesson_projection_object check (
    jsonb_typeof(projection) = 'object'
  ),
  constraint experiment_ledger_lesson_projection_hash check (
    projection_hash ~ '^[a-f0-9]{64}$'
  ),
  constraint experiment_ledger_lesson_request_hash check (
    request_hash ~ '^[a-f0-9]{64}$'
  )
);

create index experiment_ledger_experiments_business_state_idx
  on public.experiment_ledger_experiments (tenant_id, business_id, current_state, created_at desc);
create index experiment_ledger_experiments_created_by_idx
  on public.experiment_ledger_experiments (created_by);
create index experiment_ledger_transitions_experiment_time_idx
  on public.experiment_ledger_transitions (experiment_id, occurred_at, id);
create index experiment_ledger_transitions_actor_user_idx
  on public.experiment_ledger_transitions (actor_user_id);
create index experiment_ledger_results_business_time_idx
  on public.experiment_ledger_results (tenant_id, business_id, submitted_at desc);
create index experiment_ledger_results_submitted_by_idx
  on public.experiment_ledger_results (submitted_by);
create index experiment_ledger_analyses_business_time_idx
  on public.experiment_ledger_analyses (tenant_id, business_id, analyzed_at desc);
create index experiment_ledger_analyses_result_scope_idx
  on public.experiment_ledger_analyses (result_id, tenant_id, business_id, experiment_id);
create index experiment_ledger_analyses_analyzed_by_idx
  on public.experiment_ledger_analyses (analyzed_by);
create index experiment_ledger_lessons_business_state_idx
  on public.experiment_ledger_lessons (tenant_id, business_id, current_state, created_at desc);
create index experiment_ledger_lessons_analysis_scope_idx
  on public.experiment_ledger_lessons (source_analysis_id, tenant_id, business_id, source_experiment_id);
create index experiment_ledger_lessons_created_by_idx
  on public.experiment_ledger_lessons (created_by);
create index experiment_ledger_lesson_transitions_lesson_time_idx
  on public.experiment_ledger_lesson_transitions (lesson_id, occurred_at, id);
create index experiment_ledger_lesson_transitions_reviewer_user_idx
  on public.experiment_ledger_lesson_transitions (reviewer_user_id);

create or replace function public.experiment_ledger_transition_allowed(
  p_from public.experiment_ledger_state,
  p_to public.experiment_ledger_state
)
returns boolean
language sql
immutable
strict
set search_path = ''
as $$
  select case p_from
    when 'DRAFT' then p_to in ('READY_FOR_REVIEW', 'REJECTED', 'INVALIDATED')
    when 'READY_FOR_REVIEW' then p_to in ('DRAFT', 'APPROVED', 'REJECTED', 'INVALIDATED')
    when 'APPROVED' then p_to in ('SCHEDULED', 'REJECTED', 'INVALIDATED')
    when 'SCHEDULED' then p_to in ('RUNNING', 'PAUSED', 'STOPPED', 'REJECTED', 'INVALIDATED')
    when 'RUNNING' then p_to in ('PAUSED', 'STOPPED', 'COMPLETED', 'INVALIDATED')
    when 'PAUSED' then p_to in ('RUNNING', 'STOPPED', 'INVALIDATED')
    when 'STOPPED' then p_to in ('ANALYZED', 'INVALIDATED')
    when 'COMPLETED' then p_to in ('ANALYZED', 'INVALIDATED')
    when 'ANALYZED' then p_to in ('LESSON_CANDIDATE', 'INVALIDATED')
    when 'LESSON_CANDIDATE' then p_to = 'INVALIDATED'
    else false
  end;
$$;

create or replace function public.experiment_ledger_lesson_transition_allowed(
  p_from public.experiment_ledger_lesson_state,
  p_to public.experiment_ledger_lesson_state
)
returns boolean
language sql
immutable
strict
set search_path = ''
as $$
  select case p_from
    when 'OBSERVATION' then p_to = 'LOCAL_LESSON_CANDIDATE'
    when 'LOCAL_LESSON_CANDIDATE' then p_to = 'REVIEWED_LOCAL_LESSON'
    when 'REVIEWED_LOCAL_LESSON' then p_to = 'REPLICATED_LOCAL_LESSON'
    else false
  end;
$$;

create or replace function public.experiment_ledger_compare(
  p_operator text,
  p_observed numeric,
  p_threshold numeric
)
returns boolean
language sql
immutable
strict
set search_path = ''
as $$
  select case p_operator
    when 'LT' then p_observed < p_threshold
    when 'LTE' then p_observed <= p_threshold
    when 'GT' then p_observed > p_threshold
    when 'GTE' then p_observed >= p_threshold
    when 'EQ' then p_observed = p_threshold
    else false
  end;
$$;

create or replace function public.experiment_ledger_expected_causal_status(
  p_definition jsonb,
  p_result jsonb
)
returns public.experiment_ledger_causal_status
language plpgsql
immutable
strict
set search_path = ''
as $$
declare
  v_method text;
  v_minimum_sample numeric;
  v_minimum_exposure numeric;
begin
  if not public.experiment_ledger_definition_is_safe(p_definition) then
    raise exception using errcode = '22023', message = 'Experiment definition is not safe to classify.';
  end if;
  v_method := p_definition #>> '{design,method}';
  v_minimum_sample := (p_definition #>> '{analysis_plan,minimum_sample_size}')::numeric;
  v_minimum_exposure := (p_definition #>> '{design,exposure,minimum_exposure}')::numeric;

  if p_result ->> 'tracking_status' = 'FAIL'
     or p_result #>> '{primary_metric,status}' in ('INVALID', 'MISSING')
     or p_result ->> 'metric_definition_comparability' = 'CHANGED_INCOMPARABLE' then
    return 'INVALID_MEASUREMENT';
  end if;
  if p_result ->> 'simulated' = 'true' then
    return 'CAUSAL_NOT_ESTABLISHED';
  end if;
  if p_result #>> '{primary_metric,status}' = 'IMMATURE'
     or (p_result #>> '{sample,analyzed}')::numeric < v_minimum_sample
     or (p_result #>> '{sample,exposed}')::numeric < v_minimum_exposure then
    return 'INSUFFICIENT_SAMPLE';
  end if;
  if p_result ->> 'evidence_source' in ('PLATFORM_ATTRIBUTION', 'MANUAL_OBSERVATION')
     or v_method = 'DESCRIPTIVE' then
    return 'DESCRIPTIVE_ONLY';
  end if;
  if v_method in ('BEFORE_AFTER', 'OBSERVATIONAL') then
    return 'OBSERVATIONAL_ASSOCIATION';
  end if;
  if p_result ->> 'assignment_integrity' is distinct from 'PASS'
     or p_result ->> 'exposure_integrity' is distinct from 'PASS' then
    return 'CAUSAL_NOT_ESTABLISHED';
  end if;
  if v_method = 'QUASI_EXPERIMENTAL' then
    return 'QUASI_EXPERIMENTAL';
  end if;
  if v_method = 'RANDOMIZED_CONTROLLED' then
    return 'RANDOMIZED_EXPERIMENT';
  end if;
  return 'CAUSAL_NOT_ESTABLISHED';
exception when others then
  raise exception using errcode = '22023', message = 'Experiment or result payload cannot be classified.';
end;
$$;

create or replace function public.experiment_ledger_guard_append_only()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_column text := case tg_table_name
    when 'experiment_ledger_transitions' then 'actor_user_id'
    when 'experiment_ledger_results' then 'submitted_by'
    when 'experiment_ledger_analyses' then 'analyzed_by'
    when 'experiment_ledger_lesson_transitions' then 'reviewer_user_id'
  end;
begin
  if tg_op = 'UPDATE'
     and v_actor_column is not null
     and to_jsonb(old) -> v_actor_column is distinct from 'null'::jsonb
     and to_jsonb(new) -> v_actor_column = 'null'::jsonb
     and (to_jsonb(new) - v_actor_column) = (to_jsonb(old) - v_actor_column) then
    return new;
  end if;

  if tg_op = 'DELETE'
     and exists (
       select 1
       from product_brain_private.business_erasure_authorizations erasure_auth
       where erasure_auth.transaction_id = txid_current()
         and erasure_auth.business_id = old.business_id
         and erasure_auth.actor_user_id = auth.uid()
     ) then
    return old;
  end if;

  raise exception using
    errcode = '42501',
    message = 'Experiment Ledger evidence and history are append-only.';
end;
$$;

create or replace function public.experiment_ledger_guard_projection()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_operation text := case
    when tg_table_name = 'experiment_ledger_experiments' then 'EXPERIMENT_STATE'
    else 'LESSON_STATE'
  end;
begin
  if tg_op = 'UPDATE'
     and to_jsonb(old) -> 'created_by' is distinct from 'null'::jsonb
     and to_jsonb(new) -> 'created_by' = 'null'::jsonb
     and (to_jsonb(new) - 'created_by') = (to_jsonb(old) - 'created_by') then
    return new;
  end if;

  if tg_op = 'DELETE'
     and exists (
       select 1
       from product_brain_private.business_erasure_authorizations erasure_auth
       where erasure_auth.transaction_id = txid_current()
         and erasure_auth.business_id = old.business_id
         and erasure_auth.actor_user_id = auth.uid()
     ) then
    return old;
  end if;

  if tg_op <> 'UPDATE'
     or not exists (
       select 1
       from experiment_ledger_private.mutation_authorizations mutation_auth
       where mutation_auth.transaction_id = txid_current()
         and mutation_auth.experiment_id = old.id
         and mutation_auth.actor_user_id = auth.uid()
         and mutation_auth.operation = v_operation
     ) then
    raise exception using
      errcode = '42501',
      message = 'Experiment Ledger projections can change only through an authorized RPC.';
  end if;

  if (to_jsonb(new) - array['current_state', 'last_transition_at', 'updated_at'])
     <> (to_jsonb(old) - array['current_state', 'last_transition_at', 'updated_at']) then
    raise exception using
      errcode = '42501',
      message = 'Experiment Ledger immutable fields cannot be changed.';
  end if;
  return new;
end;
$$;

create trigger experiment_ledger_experiment_projection_guard
before update or delete on public.experiment_ledger_experiments
for each row execute function public.experiment_ledger_guard_projection();

create trigger experiment_ledger_lesson_projection_guard
before update or delete on public.experiment_ledger_lessons
for each row execute function public.experiment_ledger_guard_projection();

create trigger experiment_ledger_transition_append_only
before update or delete on public.experiment_ledger_transitions
for each row execute function public.experiment_ledger_guard_append_only();

create trigger experiment_ledger_result_append_only
before update or delete on public.experiment_ledger_results
for each row execute function public.experiment_ledger_guard_append_only();

create trigger experiment_ledger_analysis_append_only
before update or delete on public.experiment_ledger_analyses
for each row execute function public.experiment_ledger_guard_append_only();

create trigger experiment_ledger_lesson_transition_append_only
before update or delete on public.experiment_ledger_lesson_transitions
for each row execute function public.experiment_ledger_guard_append_only();

create or replace function public.create_experiment_ledger_experiment(
  p_definition jsonb,
  p_definition_hash text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_experiment_id uuid;
  v_tenant_id uuid;
  v_business_id uuid;
  v_locked_business_id uuid;
  v_created_at timestamptz;
  v_existing_definition jsonb;
  v_existing_hash text;
  v_existing_tenant_id uuid;
  v_existing_business_id uuid;
  v_inserted integer;
begin
  if v_actor is null then
    raise exception using errcode = '42501', message = 'Authentication is required to create an experiment.';
  end if;
  if jsonb_typeof(p_definition) <> 'object' then
    raise exception using errcode = '22023', message = 'Experiment definition must be a JSON object.';
  end if;

  begin
    v_experiment_id := (p_definition ->> 'experiment_id')::uuid;
    v_tenant_id := (p_definition ->> 'tenant_id')::uuid;
    v_business_id := (p_definition ->> 'business_id')::uuid;
    v_created_at := (p_definition ->> 'created_at')::timestamptz;
  exception when others then
    raise exception using errcode = '22023', message = 'Experiment identity, scope, and created_at must be valid.';
  end;

  if v_created_at is null or v_created_at > now() + interval '5 minutes' then
    raise exception using errcode = '22023', message = 'Experiment created_at cannot be in the future beyond five minutes of clock skew.';
  end if;

  select business.id
  into v_locked_business_id
  from public.businesses business
  where business.id = v_business_id
    and business.tenant_id = v_tenant_id
    and business.archived_at is null
  for share;

  if not found or not public.has_business_role(
       v_tenant_id,
       v_business_id,
       array['owner', 'admin', 'editor']::public.tenant_role[]
     ) then
    raise exception using errcode = '42501', message = 'A current business owner, admin, or editor is required to create an experiment.';
  end if;

  if not public.experiment_ledger_definition_is_safe(p_definition) then
    raise exception using errcode = '22023', message = 'Experiment definition violates the fail-closed database safety contract.';
  end if;

  if p_definition_hash !~ '^[a-f0-9]{64}$'
     or p_definition ->> 'schema_version' is distinct from 'experiment-ledger.v0.1'
     or p_definition ->> 'privacy_classification' is distinct from 'TENANT_PRIVATE'
     or p_definition #>> '{design,intervention,execution_mode}' is distinct from 'OFFLINE_CONTRACT_ONLY'
     or p_definition #> '{design,exposure,action_authorized}' is distinct from 'false'::jsonb
     or p_definition #> '{budget,spend_authorized}' is distinct from 'false'::jsonb then
    raise exception using errcode = '22023', message = 'Experiment definition violates the v0 contract or no-action boundary.';
  end if;

  if coalesce(p_definition #>> '{context_pins,product_context_hash}', '') !~ '^[a-f0-9]{64}$'
     or coalesce(p_definition #>> '{context_pins,product_memory_snapshot_hash}', '') !~ '^[a-f0-9]{64}$'
     or coalesce(p_definition #>> '{context_pins,professional_release_hash}', '') !~ '^[a-f0-9]{64}$'
     or coalesce(p_definition #>> '{context_pins,route_plan_hash}', '') !~ '^[a-f0-9]{64}$'
     or coalesce(p_definition #>> '{context_pins,measurement_snapshot_hash}', '') !~ '^[a-f0-9]{64}$'
     or coalesce(p_definition #>> '{context_pins,diagnosis_hash}', '') !~ '^[a-f0-9]{64}$'
     or p_definition #>> '{diagnosis_reference,tenant_id}' is distinct from v_tenant_id::text
     or p_definition #>> '{diagnosis_reference,business_id}' is distinct from v_business_id::text
     or p_definition #>> '{diagnosis_reference,diagnosis_hash}'
        is distinct from p_definition #>> '{context_pins,diagnosis_hash}'
     or p_definition #>> '{measurement_snapshot,content_hash}'
        is distinct from p_definition #>> '{context_pins,measurement_snapshot_hash}'
     or p_definition #> '{measurement_snapshot,metric_definition_versions}'
        is distinct from p_definition #> '{context_pins,metric_definition_versions}'
     or p_definition #> '{measurement_snapshot,quality_assessment_ids}'
        is distinct from p_definition #> '{context_pins,quality_assessment_ids}'
     or jsonb_typeof(p_definition #> '{context_pins,metric_definition_versions}') is distinct from 'object'
     or p_definition #> '{context_pins,metric_definition_versions}' = '{}'::jsonb
     or jsonb_typeof(p_definition #> '{context_pins,quality_assessment_ids}') is distinct from 'array'
     or jsonb_array_length(p_definition #> '{context_pins,quality_assessment_ids}') = 0
     or jsonb_typeof(p_definition -> 'guardrail_metrics') is distinct from 'array'
     or jsonb_array_length(p_definition -> 'guardrail_metrics') = 0
     or jsonb_typeof(p_definition -> 'stop_conditions') is distinct from 'array'
     or jsonb_array_length(p_definition -> 'stop_conditions') = 0 then
    raise exception using errcode = '22023', message = 'Experiment definition pins, scope, guardrails, or stop conditions are invalid.';
  end if;

  select
    experiment.definition,
    experiment.definition_hash,
    experiment.tenant_id,
    experiment.business_id
  into
    v_existing_definition,
    v_existing_hash,
    v_existing_tenant_id,
    v_existing_business_id
  from public.experiment_ledger_experiments experiment
  where experiment.id = v_experiment_id
  for update;

  if found then
    if v_existing_tenant_id = v_tenant_id
       and v_existing_business_id = v_business_id
       and v_existing_hash = p_definition_hash
       and v_existing_definition = p_definition then
      return v_experiment_id;
    end if;
    raise exception using errcode = '23505', message = 'Experiment ID was already used with different immutable content.';
  end if;

  insert into public.experiment_ledger_experiments (
    id,
    tenant_id,
    business_id,
    schema_version,
    privacy_classification,
    current_state,
    definition,
    definition_hash,
    product_context_hash,
    product_memory_snapshot_hash,
    professional_release_hash,
    route_plan_hash,
    measurement_snapshot_hash,
    diagnosis_hash,
    metric_definition_versions,
    quality_assessment_ids,
    created_by,
    created_at,
    last_transition_at
  ) values (
    v_experiment_id,
    v_tenant_id,
    v_business_id,
    p_definition ->> 'schema_version',
    p_definition ->> 'privacy_classification',
    'DRAFT',
    p_definition,
    p_definition_hash,
    p_definition #>> '{context_pins,product_context_hash}',
    p_definition #>> '{context_pins,product_memory_snapshot_hash}',
    p_definition #>> '{context_pins,professional_release_hash}',
    p_definition #>> '{context_pins,route_plan_hash}',
    p_definition #>> '{context_pins,measurement_snapshot_hash}',
    p_definition #>> '{context_pins,diagnosis_hash}',
    p_definition #> '{context_pins,metric_definition_versions}',
    p_definition #> '{context_pins,quality_assessment_ids}',
    v_actor,
    v_created_at,
    v_created_at
  )
  on conflict (id) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted = 0 then
    select
      experiment.definition,
      experiment.definition_hash,
      experiment.tenant_id,
      experiment.business_id
    into
      v_existing_definition,
      v_existing_hash,
      v_existing_tenant_id,
      v_existing_business_id
    from public.experiment_ledger_experiments experiment
    where experiment.id = v_experiment_id;
    if v_existing_tenant_id = v_tenant_id
       and v_existing_business_id = v_business_id
       and v_existing_hash = p_definition_hash
       and v_existing_definition = p_definition then
      return v_experiment_id;
    end if;
    raise exception using errcode = '23505', message = 'Concurrent experiment creation used different immutable content.';
  end if;

  return v_experiment_id;
end;
$$;

create or replace function public.transition_experiment_ledger_experiment(
  p_transition_id uuid,
  p_experiment_id uuid,
  p_expected_from_state public.experiment_ledger_state,
  p_to_state public.experiment_ledger_state,
  p_occurred_at timestamptz,
  p_reason text,
  p_evidence jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_scope_tenant_id uuid;
  v_scope_business_id uuid;
  v_locked_business_id uuid;
  v_experiment public.experiment_ledger_experiments%rowtype;
  v_existing public.experiment_ledger_transitions%rowtype;
  v_request_hash text;
  v_stop_condition_id text;
  v_result public.experiment_ledger_results%rowtype;
  v_analysis public.experiment_ledger_analyses%rowtype;
  v_lesson public.experiment_ledger_lessons%rowtype;
begin
  if v_actor is null then
    raise exception using errcode = '42501', message = 'Authentication is required to transition an experiment.';
  end if;
  if jsonb_typeof(p_evidence) <> 'object'
     or public.experiment_ledger_transition_evidence_is_safe(p_evidence) is distinct from true
     or p_reason is null
     or char_length(btrim(p_reason)) not between 1 and 2000 then
    raise exception using errcode = '22023', message = 'Transition evidence and reason are invalid.';
  end if;
  if p_occurred_at is null or p_occurred_at > now() + interval '5 minutes' then
    raise exception using errcode = '22023', message = 'Experiment transition time cannot be in the future beyond five minutes of clock skew.';
  end if;

  select experiment.tenant_id, experiment.business_id
  into v_scope_tenant_id, v_scope_business_id
  from public.experiment_ledger_experiments experiment
  where experiment.id = p_experiment_id;

  if not found then
    raise exception using errcode = '42501', message = 'The experiment is not available to this actor.';
  end if;

  select business.id
  into v_locked_business_id
  from public.businesses business
  where business.id = v_scope_business_id
    and business.tenant_id = v_scope_tenant_id
    and business.archived_at is null
  for share;

  if not found or not public.has_business_role(
       v_scope_tenant_id,
       v_scope_business_id,
       array['owner', 'admin', 'editor']::public.tenant_role[]
     ) then
    raise exception using errcode = '42501', message = 'The experiment is not available to this actor.';
  end if;

  select experiment.*
  into v_experiment
  from public.experiment_ledger_experiments experiment
  where experiment.id = p_experiment_id
    and experiment.tenant_id = v_scope_tenant_id
    and experiment.business_id = v_scope_business_id
  for update;

  if not found then
    raise exception using errcode = '42501', message = 'The experiment is not available to this actor.';
  end if;

  v_request_hash := public.measurement_sha256(jsonb_build_object(
    'transition_id', p_transition_id,
    'experiment_id', p_experiment_id,
    'from_state', p_expected_from_state,
    'to_state', p_to_state,
    'occurred_at', p_occurred_at,
    'actor_user_id', v_actor,
    'reason', btrim(p_reason),
    'evidence', p_evidence,
    'policy_version', 'experiment-ledger-policy.v0.1'
  )::text);

  select transition.*
  into v_existing
  from public.experiment_ledger_transitions transition
  where transition.id = p_transition_id;

  if found then
    if v_existing.experiment_id = p_experiment_id
       and v_existing.from_state = p_expected_from_state
       and v_existing.to_state = p_to_state
       and v_existing.occurred_at = p_occurred_at
       and v_existing.actor_user_id = v_actor
       and v_existing.reason = btrim(p_reason)
       and v_existing.evidence = p_evidence then
      return p_transition_id;
    end if;
    raise exception using errcode = '23505', message = 'Transition ID was already used with different immutable content.';
  end if;

  if v_experiment.current_state is distinct from p_expected_from_state then
    raise exception using
      errcode = '40001',
      message = 'Experiment state changed after the caller read it.';
  end if;

  if not public.experiment_ledger_transition_allowed(v_experiment.current_state, p_to_state) then
    raise exception using errcode = '22023', message = format(
      'Invalid experiment transition: %s -> %s.',
      v_experiment.current_state,
      p_to_state
    );
  end if;
  if p_occurred_at < v_experiment.last_transition_at then
    raise exception using errcode = '22023', message = 'Experiment transitions must be chronological.';
  end if;

  if p_to_state in ('APPROVED', 'REJECTED', 'INVALIDATED')
     and not public.has_business_role(
       v_experiment.tenant_id,
       v_experiment.business_id,
       array['owner', 'admin']::public.tenant_role[]
     ) then
    raise exception using errcode = '42501', message = 'A business owner or admin is required for this governed transition.';
  end if;

  if p_to_state = 'APPROVED'
     and char_length(btrim(coalesce(p_evidence ->> 'approval_id', ''))) = 0 then
    raise exception using errcode = '22023', message = 'APPROVED requires an approval reference.';
  end if;

  if p_to_state = 'STOPPED' then
    v_stop_condition_id := p_evidence ->> 'stop_condition_id';
    if char_length(btrim(coalesce(v_stop_condition_id, ''))) = 0
       or not exists (
         select 1
         from jsonb_array_elements(v_experiment.definition -> 'stop_conditions') condition(value)
         where condition.value ->> 'stop_condition_id' = v_stop_condition_id
       ) then
      raise exception using errcode = '22023', message = 'STOPPED requires a pre-registered stop condition reference.';
    end if;
  end if;

  if p_to_state = 'ANALYZED' then
    begin
      select result.*
      into strict v_result
      from public.experiment_ledger_results result
      where result.id = (p_evidence ->> 'result_id')::uuid
        and result.experiment_id = p_experiment_id
        and result.result_hash = p_evidence ->> 'result_hash';
      select analysis.*
      into strict v_analysis
      from public.experiment_ledger_analyses analysis
      where analysis.id = (p_evidence ->> 'analysis_id')::uuid
        and analysis.experiment_id = p_experiment_id
        and analysis.result_id = v_result.id
        and analysis.analysis_hash = p_evidence ->> 'analysis_hash';
    exception when others then
      raise exception using errcode = '22023', message = 'ANALYZED requires matching immutable result and analysis pins.';
    end;
    if v_result.submitted_at > p_occurred_at or v_analysis.analyzed_at > p_occurred_at then
      raise exception using errcode = '22023', message = 'ANALYZED evidence cannot postdate the transition.';
    end if;
  end if;

  if p_to_state = 'LESSON_CANDIDATE' then
    begin
      select analysis.*
      into strict v_analysis
      from public.experiment_ledger_analyses analysis
      where analysis.id = (p_evidence ->> 'analysis_id')::uuid
        and analysis.experiment_id = p_experiment_id
        and analysis.analysis_hash = p_evidence ->> 'analysis_hash';
      select lesson.*
      into strict v_lesson
      from public.experiment_ledger_lessons lesson
      where lesson.id = (p_evidence ->> 'lesson_candidate_id')::uuid
        and lesson.source_analysis_id = v_analysis.id
        and lesson.observation_hash = p_evidence ->> 'lesson_candidate_hash';
    exception when others then
      raise exception using errcode = '22023', message = 'LESSON_CANDIDATE requires the exact analyzed local observation pins.';
    end;
    if v_analysis.analyzed_at > p_occurred_at or v_lesson.created_at > p_occurred_at then
      raise exception using errcode = '22023', message = 'LESSON_CANDIDATE evidence cannot postdate the transition.';
    end if;
  end if;

  insert into public.experiment_ledger_transitions (
    id,
    tenant_id,
    business_id,
    experiment_id,
    from_state,
    to_state,
    occurred_at,
    actor_user_id,
    reason,
    evidence,
    policy_version,
    request_hash
  ) values (
    p_transition_id,
    v_experiment.tenant_id,
    v_experiment.business_id,
    p_experiment_id,
    v_experiment.current_state,
    p_to_state,
    p_occurred_at,
    v_actor,
    btrim(p_reason),
    p_evidence,
    'experiment-ledger-policy.v0.1',
    v_request_hash
  );

  insert into experiment_ledger_private.mutation_authorizations (
    transaction_id, experiment_id, actor_user_id, operation
  ) values (
    txid_current(), p_experiment_id, v_actor, 'EXPERIMENT_STATE'
  );
  update public.experiment_ledger_experiments
  set current_state = p_to_state,
      last_transition_at = p_occurred_at,
      updated_at = now()
  where id = p_experiment_id;
  delete from experiment_ledger_private.mutation_authorizations
  where transaction_id = txid_current()
    and experiment_id = p_experiment_id
    and actor_user_id = v_actor
    and operation = 'EXPERIMENT_STATE';

  return p_transition_id;
end;
$$;

create or replace function public.record_experiment_ledger_result_and_analysis(
  p_result jsonb,
  p_result_hash text,
  p_analysis jsonb,
  p_analysis_hash text,
  p_lesson_candidate jsonb default null,
  p_lesson_candidate_hash text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_experiment_id uuid;
  v_scope_tenant_id uuid;
  v_scope_business_id uuid;
  v_locked_business_id uuid;
  v_result_id uuid;
  v_analysis_id uuid;
  v_lesson_id uuid;
  v_submitted_at timestamptz;
  v_analyzed_at timestamptz;
  v_lesson_created_at timestamptz;
  v_lesson_updated_at timestamptz;
  v_experiment public.experiment_ledger_experiments%rowtype;
  v_existing_result public.experiment_ledger_results%rowtype;
  v_existing_analysis public.experiment_ledger_analyses%rowtype;
  v_existing_lesson public.experiment_ledger_lessons%rowtype;
  v_expected_causal public.experiment_ledger_causal_status;
  v_early_stop jsonb;
  v_stop_condition jsonb;
  v_guardrail jsonb;
  v_definition_guardrail jsonb;
  v_expected_guardrails integer;
  v_received_guardrails integer;
  v_expected_guardrail_status text;
  v_expected_commercial_status text;
begin
  if v_actor is null then
    raise exception using errcode = '42501', message = 'Authentication is required to record experiment evidence.';
  end if;
  if jsonb_typeof(p_result) <> 'object'
     or jsonb_typeof(p_analysis) <> 'object'
     or public.experiment_ledger_result_is_safe(p_result) is distinct from true
     or public.experiment_ledger_analysis_is_safe(p_analysis) is distinct from true
     or (
       p_lesson_candidate is not null
       and public.experiment_ledger_initial_lesson_is_safe(
         p_lesson_candidate
       ) is distinct from true
     ) then
    raise exception using errcode = '22023', message = 'Result, analysis, or lesson violates the strict immutable JSON contract.';
  end if;

  begin
    v_experiment_id := (p_result ->> 'experiment_id')::uuid;
    v_result_id := (p_result ->> 'result_id')::uuid;
    v_analysis_id := (p_analysis ->> 'analysis_id')::uuid;
    v_submitted_at := (p_result ->> 'submitted_at')::timestamptz;
    v_analyzed_at := (p_analysis ->> 'analyzed_at')::timestamptz;
    if p_lesson_candidate is not null then
      v_lesson_id := (p_lesson_candidate ->> 'lesson_candidate_id')::uuid;
      v_lesson_created_at := (p_lesson_candidate ->> 'created_at')::timestamptz;
      v_lesson_updated_at := (p_lesson_candidate ->> 'updated_at')::timestamptz;
    end if;
  exception when others then
    raise exception using errcode = '22023', message = 'Result, analysis, or lesson identity and timestamps are invalid.';
  end;

  if v_submitted_at is null
     or v_analyzed_at is null
     or v_submitted_at > now() + interval '5 minutes'
     or v_analyzed_at > now() + interval '5 minutes'
     or (
       p_lesson_candidate is not null
       and (
         v_lesson_created_at is null
         or v_lesson_updated_at is null
         or v_lesson_created_at > now() + interval '5 minutes'
         or v_lesson_updated_at > now() + interval '5 minutes'
       )
     ) then
    raise exception using errcode = '22023', message = 'Result, analysis, and lesson timestamps cannot be in the future beyond five minutes of clock skew.';
  end if;

  select experiment.tenant_id, experiment.business_id
  into v_scope_tenant_id, v_scope_business_id
  from public.experiment_ledger_experiments experiment
  where experiment.id = v_experiment_id;

  if not found then
    raise exception using errcode = '42501', message = 'The experiment is not available to this actor.';
  end if;

  select business.id
  into v_locked_business_id
  from public.businesses business
  where business.id = v_scope_business_id
    and business.tenant_id = v_scope_tenant_id
    and business.archived_at is null
  for share;

  if not found or not public.has_business_role(
       v_scope_tenant_id,
       v_scope_business_id,
       array['owner', 'admin', 'editor']::public.tenant_role[]
     ) then
    raise exception using errcode = '42501', message = 'The experiment is not available to this actor.';
  end if;

  select experiment.*
  into v_experiment
  from public.experiment_ledger_experiments experiment
  where experiment.id = v_experiment_id
    and experiment.tenant_id = v_scope_tenant_id
    and experiment.business_id = v_scope_business_id
  for update;

  if not found then
    raise exception using errcode = '42501', message = 'The experiment is not available to this actor.';
  end if;

  select result.*
  into v_existing_result
  from public.experiment_ledger_results result
  where result.experiment_id = v_experiment_id;

  if found then
    select analysis.*
    into v_existing_analysis
    from public.experiment_ledger_analyses analysis
    where analysis.experiment_id = v_experiment_id;
    select lesson.*
    into v_existing_lesson
    from public.experiment_ledger_lessons lesson
    where lesson.source_experiment_id = v_experiment_id;

    if v_existing_result.id = v_result_id
       and v_existing_result.result_hash = p_result_hash
       and v_existing_result.submission_key = p_result ->> 'submission_key'
       and v_existing_result.result = p_result
       and v_existing_analysis.id = v_analysis_id
       and v_existing_analysis.analysis_hash = p_analysis_hash
       and v_existing_analysis.analysis = p_analysis
       and (
         (p_lesson_candidate is null and v_existing_lesson.id is null)
         or (
           p_lesson_candidate is not null
           and v_existing_lesson.id = v_lesson_id
           and v_existing_lesson.observation_hash = p_lesson_candidate_hash
           and v_existing_lesson.observation = p_lesson_candidate
         )
       ) then
      return jsonb_build_object(
        'result_id', v_existing_result.id,
        'analysis_id', v_existing_analysis.id,
        'lesson_candidate_id', v_existing_lesson.id,
        'idempotent_replay', true
      );
    end if;
    raise exception using errcode = '23505', message = 'Duplicate result submission is not allowed for different immutable content.';
  end if;

  if v_experiment.current_state not in ('STOPPED', 'COMPLETED') then
    raise exception using errcode = '22023', message = 'Results may be recorded only after an experiment stops or completes.';
  end if;
  if v_submitted_at < v_experiment.last_transition_at or v_analyzed_at < v_submitted_at then
    raise exception using errcode = '22023', message = 'Result and analysis timestamps must follow lifecycle history.';
  end if;

  if p_result_hash !~ '^[a-f0-9]{64}$'
     or p_analysis_hash !~ '^[a-f0-9]{64}$'
     or p_result ->> 'result_hash' is distinct from p_result_hash
     or p_analysis ->> 'analysis_hash' is distinct from p_analysis_hash
     or p_result ->> 'schema_version' is distinct from 'experiment-ledger.v0.1'
     or p_analysis ->> 'schema_version' is distinct from 'experiment-ledger.v0.1'
     or p_result ->> 'experiment_id' is distinct from v_experiment.id::text
     or p_result ->> 'tenant_id' is distinct from v_experiment.tenant_id::text
     or p_result ->> 'business_id' is distinct from v_experiment.business_id::text
     or p_analysis ->> 'experiment_id' is distinct from v_experiment.id::text
     or p_analysis ->> 'result_id' is distinct from v_result_id::text
     or char_length(btrim(coalesce(p_result ->> 'submission_key', ''))) = 0 then
    raise exception using errcode = '22023', message = 'Result or analysis identity, scope, schema, or hash is invalid.';
  end if;

  if coalesce(p_result ->> 'evidence_source', '') not in (
       'FIRST_PARTY_MEASUREMENT', 'PLATFORM_ATTRIBUTION', 'SIMULATION', 'MANUAL_OBSERVATION'
     )
     or coalesce(p_result ->> 'simulated', '') not in ('true', 'false')
     or coalesce(p_result ->> 'tracking_status', '') not in ('PASS', 'FAIL')
     or coalesce(p_result ->> 'assignment_integrity', '') not in ('PASS', 'FAIL', 'NOT_APPLICABLE')
     or coalesce(p_result ->> 'exposure_integrity', '') not in ('PASS', 'FAIL')
     or coalesce(p_result ->> 'metric_definition_comparability', '') not in (
       'MATCHED', 'CHANGED_COMPATIBLE', 'CHANGED_INCOMPARABLE'
     )
     or coalesce(p_result #>> '{primary_metric,status}', '') not in (
       'OBSERVED', 'MISSING', 'IMMATURE', 'INVALID'
     )
     or jsonb_typeof(p_result -> 'observed_metric_definition_versions') is distinct from 'object'
     or jsonb_typeof(p_result -> 'sample') is distinct from 'object'
     or jsonb_typeof(p_result -> 'primary_metric') is distinct from 'object'
     or jsonb_typeof(p_result -> 'guardrail_metrics') is distinct from 'array'
     or jsonb_typeof(p_result -> 'commercial_effect') is distinct from 'object'
     or jsonb_typeof(p_result -> 'early_stop') is distinct from 'object'
     or jsonb_typeof(p_result -> 'protocol_deviations') is distinct from 'array'
     or jsonb_typeof(p_result -> 'confounders') is distinct from 'array'
     or jsonb_typeof(p_result #> '{sample,assigned}') is distinct from 'number'
     or jsonb_typeof(p_result #> '{sample,exposed}') is distinct from 'number'
     or jsonb_typeof(p_result #> '{sample,analyzed}') is distinct from 'number'
     or jsonb_typeof(p_result #> '{primary_metric,sample_size}') is distinct from 'number'
     or p_result #>> '{commercial_effect,metric_key}' is null
     or jsonb_typeof(p_result #> '{commercial_effect,definition_version}') is distinct from 'number'
     or p_result #>> '{commercial_effect,reporting_currency}' is null
     or coalesce(p_result #>> '{commercial_effect,costs_complete}', '') not in ('true', 'false')
     or coalesce(p_result #>> '{early_stop,stopped_early}', '') not in ('true', 'false')
     then
    raise exception using errcode = '22023', message = 'Result evidence classifications are missing or invalid.';
  end if;

  if (p_result #>> '{sample,assigned}')::numeric < 0
     or (p_result #>> '{sample,assigned}')::numeric > 9007199254740991
     or (p_result #>> '{sample,assigned}')::numeric
        <> trunc((p_result #>> '{sample,assigned}')::numeric)
     or (p_result #>> '{sample,exposed}')::numeric < 0
     or (p_result #>> '{sample,exposed}')::numeric > 9007199254740991
     or (p_result #>> '{sample,exposed}')::numeric
        <> trunc((p_result #>> '{sample,exposed}')::numeric)
     or (p_result #>> '{sample,analyzed}')::numeric < 0
     or (p_result #>> '{sample,analyzed}')::numeric > 9007199254740991
     or (p_result #>> '{sample,analyzed}')::numeric
        <> trunc((p_result #>> '{sample,analyzed}')::numeric)
     or (p_result #>> '{primary_metric,sample_size}')::numeric < 0
     or (p_result #>> '{primary_metric,sample_size}')::numeric > 9007199254740991
     or (p_result #>> '{primary_metric,sample_size}')::numeric
        <> trunc((p_result #>> '{primary_metric,sample_size}')::numeric)
     or (p_result #>> '{commercial_effect,definition_version}')::numeric <= 0
     or (p_result #>> '{commercial_effect,definition_version}')::numeric
        <> trunc((p_result #>> '{commercial_effect,definition_version}')::numeric) then
    raise exception using errcode = '22023', message = 'Result sample counts must be non-negative and definition versions must be positive.';
  end if;

  if p_result #>> '{context_pins,product_context_hash}' is distinct from v_experiment.product_context_hash
     or p_result #>> '{context_pins,product_memory_snapshot_hash}' is distinct from v_experiment.product_memory_snapshot_hash
     or p_result #>> '{context_pins,professional_release_hash}' is distinct from v_experiment.professional_release_hash
     or p_result #>> '{context_pins,route_plan_hash}' is distinct from v_experiment.route_plan_hash
     or p_result #>> '{context_pins,measurement_snapshot_hash}' is distinct from v_experiment.measurement_snapshot_hash
     or p_result #>> '{context_pins,diagnosis_hash}' is distinct from v_experiment.diagnosis_hash
     or p_result #> '{context_pins,metric_definition_versions}' is distinct from v_experiment.metric_definition_versions
     or p_result #> '{context_pins,quality_assessment_ids}' is distinct from v_experiment.quality_assessment_ids
     or p_result #>> '{measurement_snapshot,snapshot_id}'
        is distinct from v_experiment.definition #>> '{measurement_snapshot,snapshot_id}'
     or p_result #>> '{measurement_snapshot,content_hash}' is distinct from v_experiment.measurement_snapshot_hash
     or p_result #> '{measurement_snapshot,metric_definition_versions}' is distinct from v_experiment.metric_definition_versions
     or p_result #> '{measurement_snapshot,quality_assessment_ids}' is distinct from v_experiment.quality_assessment_ids then
    raise exception using errcode = '22023', message = 'Result context or measurement snapshot pins do not match the immutable experiment.';
  end if;

  if (p_result ->> 'simulated')::boolean
     is distinct from (p_result ->> 'evidence_source' = 'SIMULATION') then
    raise exception using errcode = '22023', message = 'Simulation status must match the evidence source.';
  end if;

  if p_result #>> '{primary_metric,metric_key}'
       is distinct from v_experiment.definition #>> '{primary_metric,metric_key}'
     or p_result #>> '{primary_metric,definition_version}'
       is distinct from v_experiment.definition #>> '{primary_metric,definition_version}' then
    raise exception using errcode = '22023', message = 'Result primary metric does not match the pre-registration.';
  end if;

  if (p_result #>> '{sample,analyzed}')::numeric > (p_result #>> '{sample,exposed}')::numeric
     or (p_result #>> '{sample,exposed}')::numeric
        > (v_experiment.definition #>> '{design,exposure,maximum_exposure}')::numeric
     or (
       v_experiment.definition #>> '{design,assignment,method}' <> 'NONE'
       and (p_result #>> '{sample,exposed}')::numeric
          > (p_result #>> '{sample,assigned}')::numeric
     ) then
    raise exception using errcode = '22023', message = 'Result sample violates the pre-registered exposure limits.';
  end if;

  if p_result #>> '{primary_metric,status}' = 'OBSERVED'
     and (
       p_result #>> '{primary_metric,treatment_value}' is null
       or (
         v_experiment.definition #>> '{design,comparison}' <> 'NO_CONTROL'
         and (
           p_result #>> '{primary_metric,control_value}' is null
           or p_result #>> '{primary_metric,absolute_effect}' is null
         )
       )
       or (p_result #>> '{primary_metric,sample_size}')::numeric
          <> (p_result #>> '{sample,analyzed}')::numeric
     ) then
    raise exception using errcode = '22023', message = 'Observed primary metric is incomplete or inconsistent with the analyzed sample.';
  end if;

  if v_experiment.definition #>> '{design,method}' in ('RANDOMIZED_CONTROLLED', 'QUASI_EXPERIMENTAL')
     and p_result #>> '{primary_metric,status}' = 'OBSERVED'
     and jsonb_typeof(p_result #> '{primary_metric,confidence_interval}') is distinct from 'array' then
    raise exception using errcode = '22023', message = 'Randomized and quasi-experimental results require an uncertainty interval.';
  end if;

  if p_result #>> '{primary_metric,status}' = 'OBSERVED'
     and v_experiment.definition #>> '{design,comparison}' <> 'NO_CONTROL'
     and abs(
       ((p_result #>> '{primary_metric,treatment_value}')::numeric
        - (p_result #>> '{primary_metric,control_value}')::numeric)
       - (p_result #>> '{primary_metric,absolute_effect}')::numeric
     ) > 0.000000001 then
    raise exception using errcode = '22023', message = 'Primary metric effect contradicts its control and treatment values.';
  end if;

  if (
       p_result ->> 'metric_definition_comparability' = 'MATCHED'
     ) is distinct from (
       p_result -> 'observed_metric_definition_versions' = v_experiment.metric_definition_versions
     ) then
    raise exception using errcode = '22023', message = 'Metric comparability must truthfully describe observed definition versions.';
  end if;
  if p_result ->> 'metric_definition_comparability' <> 'MATCHED'
     and (
       char_length(btrim(coalesce(p_result ->> 'metric_definition_compatibility_rationale', ''))) = 0
       or char_length(btrim(coalesce(p_result ->> 'metric_definition_compatibility_assessment_id', ''))) = 0
       or not (
         v_experiment.quality_assessment_ids
         ? (p_result ->> 'metric_definition_compatibility_assessment_id')
       )
     ) then
    raise exception using errcode = '22023', message = 'Changed metric definitions require a pinned compatibility assessment and rationale.';
  end if;
  if p_result #>> '{commercial_effect,definition_version}'
     is distinct from (
       v_experiment.metric_definition_versions ->> (p_result #>> '{commercial_effect,metric_key}')
     ) then
    raise exception using errcode = '22023', message = 'Commercial effect must use a pinned metric definition version.';
  end if;

  if jsonb_typeof(p_result -> 'guardrail_metrics') is distinct from 'array' then
    raise exception using errcode = '22023', message = 'Result guardrails must be an array.';
  end if;
  v_expected_guardrails := jsonb_array_length(v_experiment.definition -> 'guardrail_metrics');
  v_received_guardrails := jsonb_array_length(p_result -> 'guardrail_metrics');
  if v_expected_guardrails <> v_received_guardrails
     or (
       select count(distinct outcome.value ->> 'metric_key')
       from jsonb_array_elements(p_result -> 'guardrail_metrics') outcome(value)
     ) <> v_received_guardrails
     or exists (
       select 1
       from jsonb_array_elements(v_experiment.definition -> 'guardrail_metrics') expected(value)
       where not exists (
         select 1
         from jsonb_array_elements(p_result -> 'guardrail_metrics') received(value)
         where received.value ->> 'metric_key' = expected.value ->> 'metric_key'
           and received.value ->> 'definition_version' = expected.value ->> 'definition_version'
       )
     ) then
    raise exception using errcode = '22023', message = 'Result must report every pre-registered guardrail exactly once.';
  end if;

  for v_guardrail in
    select outcome.value from jsonb_array_elements(p_result -> 'guardrail_metrics') outcome(value)
  loop
    select expected.value
    into v_definition_guardrail
    from jsonb_array_elements(v_experiment.definition -> 'guardrail_metrics') expected(value)
    where expected.value ->> 'metric_key' = v_guardrail ->> 'metric_key';

    if coalesce(v_guardrail ->> 'status', '') not in (
         'PASSED', 'FAILED', 'MISSING', 'IMMATURE', 'INVALID'
       ) then
      raise exception using errcode = '22023', message = 'Guardrail status is missing or invalid.';
    end if;
    if v_guardrail ->> 'status' in ('PASSED', 'FAILED')
       and v_guardrail ->> 'observed_value' is null then
      raise exception using errcode = '22023', message = 'Passed or failed guardrails require an observed value.';
    end if;
    if v_guardrail -> 'observed_value' is not null
       and public.experiment_ledger_compare(
         v_definition_guardrail ->> 'harm_operator',
         (v_guardrail ->> 'observed_value')::numeric,
         (v_definition_guardrail ->> 'harm_threshold')::numeric
       ) is distinct from (v_guardrail ->> 'status' = 'FAILED') then
      raise exception using errcode = '22023', message = 'Guardrail status contradicts its pre-registered harm threshold.';
    end if;
  end loop;

  select case
    when exists (
      select 1
      from jsonb_array_elements(p_result -> 'guardrail_metrics') outcome(value)
      where outcome.value ->> 'status' = 'FAILED'
    ) then 'FAIL'
    when exists (
      select 1
      from jsonb_array_elements(p_result -> 'guardrail_metrics') outcome(value)
      where outcome.value ->> 'status' in ('MISSING', 'IMMATURE', 'INVALID')
    ) then 'MISSING_OR_IMMATURE'
    else 'PASS'
  end
  into v_expected_guardrail_status;

  v_expected_commercial_status := case
    when coalesce((p_result #>> '{commercial_effect,costs_complete}')::boolean, false) = false
      or p_result #>> '{commercial_effect,contribution_margin_delta_minor}' is null
      then 'NOT_ESTABLISHED'
    when (p_result #>> '{commercial_effect,contribution_margin_delta_minor}')::bigint < 0
      then 'NEGATIVE'
    when (p_result #>> '{commercial_effect,contribution_margin_delta_minor}')::bigint > 0
      then 'POSITIVE'
    else 'NEUTRAL'
  end;

  v_early_stop := p_result -> 'early_stop';
  if v_experiment.current_state = 'STOPPED' and coalesce((v_early_stop ->> 'stopped_early')::boolean, false) = false then
    raise exception using errcode = '22023', message = 'A STOPPED experiment requires valid early-stop evidence.';
  end if;
  if v_experiment.current_state = 'COMPLETED' and coalesce((v_early_stop ->> 'stopped_early')::boolean, false) = true then
    raise exception using errcode = '22023', message = 'A COMPLETED experiment cannot claim an early stop.';
  end if;
  if coalesce((v_early_stop ->> 'stopped_early')::boolean, false) then
    select condition.value
    into v_stop_condition
    from jsonb_array_elements(v_experiment.definition -> 'stop_conditions') condition(value)
    where condition.value ->> 'stop_condition_id' = v_early_stop ->> 'stop_condition_id';

    if v_stop_condition is null
       or v_early_stop ->> 'observed_value' is null
       or char_length(btrim(coalesce(v_early_stop ->> 'evidence_ref', ''))) = 0
       or not public.experiment_ledger_compare(
         v_stop_condition ->> 'operator',
         (v_early_stop ->> 'observed_value')::numeric,
         (v_stop_condition ->> 'threshold')::numeric
       )
       or not exists (
         select 1
         from public.experiment_ledger_transitions transition
         where transition.experiment_id = v_experiment.id
           and transition.to_state = 'STOPPED'
           and transition.evidence ->> 'stop_condition_id' = v_early_stop ->> 'stop_condition_id'
       ) then
      raise exception using errcode = '22023', message = 'Early-stop evidence does not satisfy the pre-registered condition and transition.';
    end if;
    if v_stop_condition ->> 'type' = 'TRACKING_FAILURE'
       and p_result ->> 'tracking_status' <> 'FAIL' then
      raise exception using errcode = '22023', message = 'A tracking-failure stop requires a failed tracking status.';
    end if;
    if v_stop_condition ->> 'type' = 'GUARDRAIL_HARM'
       and not exists (
         select 1
         from jsonb_array_elements(p_result -> 'guardrail_metrics') outcome(value)
         where outcome.value ->> 'metric_key' = v_stop_condition ->> 'metric_key'
           and outcome.value ->> 'status' = 'FAILED'
           and (outcome.value ->> 'observed_value')::numeric
             = (v_early_stop ->> 'observed_value')::numeric
       ) then
      raise exception using errcode = '22023', message = 'A guardrail-harm stop must match the failed guardrail result.';
    end if;
    if v_stop_condition ->> 'type' = 'MAX_EXPOSURE'
       and (v_early_stop ->> 'observed_value')::numeric
         <> (p_result #>> '{sample,exposed}')::numeric then
      raise exception using errcode = '22023', message = 'A maximum-exposure stop must match the exposed sample.';
    end if;
  end if;

  v_expected_causal := public.experiment_ledger_expected_causal_status(
    v_experiment.definition,
    p_result
  );
  if p_analysis ->> 'causal_status' is distinct from v_expected_causal::text
     or p_analysis ->> 'causal_effect_claimed' is distinct from 'false'
     or p_analysis #>> '{commercial_effect,causal_commercial_effect_claimed}' is distinct from 'false'
     or p_analysis ->> 'guardrail_status' is distinct from v_expected_guardrail_status
     or p_analysis #>> '{commercial_effect,status}' is distinct from v_expected_commercial_status
     or (p_analysis -> 'commercial_effect')
          - array['status', 'causal_commercial_effect_claimed']
        is distinct from p_result -> 'commercial_effect'
     or p_analysis #>> '{next_decision,advisory_only}' is distinct from 'true'
     or p_analysis #> '{next_decision,action_authorized}' is distinct from 'false'::jsonb
     or p_analysis ->> 'analysis_validity'
        is distinct from (
          case when v_expected_causal = 'INVALID_MEASUREMENT' then 'INVALID' else 'VALID' end
        ) then
    raise exception using errcode = '22023', message = 'Analysis overclaims evidence strength, validity, causality, or action authority.';
  end if;

  if p_lesson_candidate is null then
    if p_analysis -> 'lesson_candidate' is distinct from 'null'::jsonb then
      raise exception using errcode = '22023', message = 'Analysis lesson candidate and persisted observation must agree.';
    end if;
  else
    if p_lesson_candidate_hash !~ '^[a-f0-9]{64}$'
       or p_analysis -> 'lesson_candidate' is distinct from p_lesson_candidate
       or p_lesson_candidate ->> 'schema_version' is distinct from 'experiment-ledger.v0.1'
       or p_lesson_candidate ->> 'state' is distinct from 'OBSERVATION'
       or p_lesson_candidate ->> 'tenant_id' is distinct from v_experiment.tenant_id::text
       or p_lesson_candidate ->> 'business_id' is distinct from v_experiment.business_id::text
       or p_lesson_candidate ->> 'causal_status' is distinct from v_expected_causal::text
       or p_lesson_candidate #> '{experiment_ids}' is distinct from jsonb_build_array(v_experiment.id)
       or p_lesson_candidate #> '{analysis_ids}' is distinct from jsonb_build_array(v_analysis_id)
       or p_lesson_candidate ? 'reviewed_by'
       or v_lesson_created_at is distinct from v_analyzed_at
       or v_lesson_updated_at is distinct from v_analyzed_at
       or jsonb_typeof(p_lesson_candidate -> 'applicable_conditions') is distinct from 'array'
       or jsonb_array_length(p_lesson_candidate -> 'applicable_conditions') = 0
       or v_expected_causal = 'INVALID_MEASUREMENT'
       or p_result ->> 'simulated' = 'true' then
      raise exception using errcode = '22023', message = 'Lesson observation is not a valid, business-scoped analysis output.';
    end if;
  end if;

  insert into public.experiment_ledger_results (
    id,
    tenant_id,
    business_id,
    experiment_id,
    submission_key,
    result,
    result_hash,
    submitted_by,
    submitted_at
  ) values (
    v_result_id,
    v_experiment.tenant_id,
    v_experiment.business_id,
    v_experiment.id,
    p_result ->> 'submission_key',
    p_result,
    p_result_hash,
    v_actor,
    v_submitted_at
  );

  insert into public.experiment_ledger_analyses (
    id,
    tenant_id,
    business_id,
    experiment_id,
    result_id,
    analysis,
    analysis_hash,
    analysis_validity,
    causal_status,
    causal_effect_claimed,
    analyzed_by,
    analyzed_at
  ) values (
    v_analysis_id,
    v_experiment.tenant_id,
    v_experiment.business_id,
    v_experiment.id,
    v_result_id,
    p_analysis,
    p_analysis_hash,
    p_analysis ->> 'analysis_validity',
    v_expected_causal,
    false,
    v_actor,
    v_analyzed_at
  );

  if p_lesson_candidate is not null then
    insert into public.experiment_ledger_lessons (
      id,
      tenant_id,
      business_id,
      source_experiment_id,
      source_analysis_id,
      current_state,
      observation,
      observation_hash,
      causal_status,
      statement,
      applicable_conditions,
      excluded_conditions,
      created_by,
      created_at,
      last_transition_at
    ) values (
      v_lesson_id,
      v_experiment.tenant_id,
      v_experiment.business_id,
      v_experiment.id,
      v_analysis_id,
      'OBSERVATION',
      p_lesson_candidate,
      p_lesson_candidate_hash,
      v_expected_causal,
      p_lesson_candidate ->> 'statement',
      p_lesson_candidate -> 'applicable_conditions',
      p_lesson_candidate -> 'excluded_conditions',
      v_actor,
      v_lesson_created_at,
      v_lesson_updated_at
    );
  end if;

  return jsonb_build_object(
    'result_id', v_result_id,
    'analysis_id', v_analysis_id,
    'lesson_candidate_id', v_lesson_id,
    'idempotent_replay', false
  );
end;
$$;

create or replace function public.promote_experiment_ledger_lesson(
  p_transition_id uuid,
  p_lesson_id uuid,
  p_expected_from_state public.experiment_ledger_lesson_state,
  p_to_state public.experiment_ledger_lesson_state,
  p_occurred_at timestamptz,
  p_reason text,
  p_evidence_experiment_ids uuid[],
  p_evidence_analysis_ids uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_scope_tenant_id uuid;
  v_scope_business_id uuid;
  v_locked_business_id uuid;
  v_lesson public.experiment_ledger_lessons%rowtype;
  v_existing public.experiment_ledger_lesson_transitions%rowtype;
  v_request_hash text;
  v_projection jsonb;
  v_projection_hash text;
  v_experiment_count integer;
  v_analysis_count integer;
  v_valid_evidence_count integer;
begin
  if v_actor is null then
    raise exception using errcode = '42501', message = 'Authentication is required to promote a lesson.';
  end if;
  if p_reason is null
     or char_length(btrim(p_reason)) not between 1 and 2000
     or coalesce(cardinality(p_evidence_experiment_ids), 0) = 0
     or coalesce(cardinality(p_evidence_analysis_ids), 0) = 0 then
    raise exception using errcode = '22023', message = 'Lesson promotion reason and evidence are required.';
  end if;
  if p_occurred_at is null or p_occurred_at > now() + interval '5 minutes' then
    raise exception using errcode = '22023', message = 'Lesson transition time cannot be in the future beyond five minutes of clock skew.';
  end if;

  select lesson.tenant_id, lesson.business_id
  into v_scope_tenant_id, v_scope_business_id
  from public.experiment_ledger_lessons lesson
  where lesson.id = p_lesson_id;

  if not found then
    raise exception using errcode = '42501', message = 'The lesson is not available to this actor.';
  end if;

  select business.id
  into v_locked_business_id
  from public.businesses business
  where business.id = v_scope_business_id
    and business.tenant_id = v_scope_tenant_id
    and business.archived_at is null
  for share;

  if not found or not public.has_business_role(
       v_scope_tenant_id,
       v_scope_business_id,
       array['owner', 'admin', 'editor']::public.tenant_role[]
     ) then
    raise exception using errcode = '42501', message = 'The lesson is not available to this actor.';
  end if;

  select lesson.*
  into v_lesson
  from public.experiment_ledger_lessons lesson
  where lesson.id = p_lesson_id
    and lesson.tenant_id = v_scope_tenant_id
    and lesson.business_id = v_scope_business_id
  for update;

  if not found then
    raise exception using errcode = '42501', message = 'The lesson is not available to this actor.';
  end if;

  select count(distinct value), count(*)
  into v_experiment_count, v_valid_evidence_count
  from unnest(p_evidence_experiment_ids) evidence(value);
  if v_experiment_count <> v_valid_evidence_count then
    raise exception using errcode = '22023', message = 'Lesson experiment evidence must be unique.';
  end if;
  select count(distinct value), count(*)
  into v_analysis_count, v_valid_evidence_count
  from unnest(p_evidence_analysis_ids) evidence(value);
  if v_analysis_count <> v_valid_evidence_count then
    raise exception using errcode = '22023', message = 'Lesson analysis evidence must be unique.';
  end if;

  v_request_hash := public.measurement_sha256(jsonb_build_object(
    'transition_id', p_transition_id,
    'lesson_id', p_lesson_id,
    'from_state', p_expected_from_state,
    'to_state', p_to_state,
    'occurred_at', p_occurred_at,
    'reason', btrim(p_reason),
    'evidence_experiment_ids', to_jsonb(p_evidence_experiment_ids),
    'evidence_analysis_ids', to_jsonb(p_evidence_analysis_ids)
  )::text);

  select transition.*
  into v_existing
  from public.experiment_ledger_lesson_transitions transition
  where transition.id = p_transition_id;

  if found then
    if v_existing.lesson_id = p_lesson_id
       and v_existing.from_state = p_expected_from_state
       and v_existing.to_state = p_to_state
       and v_existing.occurred_at = p_occurred_at
       and v_existing.reviewer_user_id = v_actor
       and v_existing.reason = btrim(p_reason)
       and v_existing.evidence_experiment_ids = p_evidence_experiment_ids
       and v_existing.evidence_analysis_ids = p_evidence_analysis_ids then
      return p_transition_id;
    end if;
    raise exception using errcode = '23505', message = 'Lesson transition ID was already used with different immutable content.';
  end if;

  if v_lesson.current_state is distinct from p_expected_from_state then
    raise exception using
      errcode = '40001',
      message = 'Lesson state changed after the caller read it.';
  end if;

  if not public.experiment_ledger_lesson_transition_allowed(v_lesson.current_state, p_to_state) then
    raise exception using errcode = '22023', message = format(
      'Invalid lesson transition: %s -> %s.',
      v_lesson.current_state,
      p_to_state
    );
  end if;
  if p_occurred_at < v_lesson.last_transition_at then
    raise exception using errcode = '22023', message = 'Lesson promotions must be chronological.';
  end if;
  if p_to_state in ('REVIEWED_LOCAL_LESSON', 'REPLICATED_LOCAL_LESSON')
     and not public.has_business_role(
       v_lesson.tenant_id,
       v_lesson.business_id,
       array['owner', 'admin']::public.tenant_role[]
     ) then
    raise exception using errcode = '42501', message = 'A business owner or admin is required to review a local lesson.';
  end if;
  if p_to_state = 'REVIEWED_LOCAL_LESSON'
     and v_lesson.causal_status in (
       'INVALID_MEASUREMENT', 'INSUFFICIENT_SAMPLE', 'CAUSAL_NOT_ESTABLISHED'
     ) then
    raise exception using errcode = '22023', message = 'The evidence status cannot support a reviewed local lesson.';
  end if;

  if not (v_lesson.source_experiment_id = any(p_evidence_experiment_ids))
     or not (v_lesson.source_analysis_id = any(p_evidence_analysis_ids)) then
    raise exception using errcode = '22023', message = 'Lesson promotion must preserve the original experiment and analysis evidence.';
  end if;
  if p_to_state = 'LOCAL_LESSON_CANDIDATE'
     and not exists (
       select 1
       from public.experiment_ledger_experiments experiment
       where experiment.id = v_lesson.source_experiment_id
         and experiment.current_state = 'LESSON_CANDIDATE'
     ) then
    raise exception using errcode = '22023', message = 'The source experiment must first reach LESSON_CANDIDATE.';
  end if;

  select count(*)
  into v_valid_evidence_count
  from public.experiment_ledger_analyses analysis
  join public.experiment_ledger_experiments experiment
    on experiment.id = analysis.experiment_id
   and experiment.tenant_id = analysis.tenant_id
   and experiment.business_id = analysis.business_id
  where analysis.id = any(p_evidence_analysis_ids)
    and experiment.id = any(p_evidence_experiment_ids)
    and analysis.tenant_id = v_lesson.tenant_id
    and analysis.business_id = v_lesson.business_id
    and analysis.analysis_validity = 'VALID'
    and analysis.causal_status = v_lesson.causal_status
    and analysis.analyzed_at <= p_occurred_at
    and analysis.analysis #>> '{lesson_candidate,statement}' = v_lesson.statement
    and analysis.analysis #>> '{lesson_candidate,causal_status}' = v_lesson.causal_status::text
    and analysis.analysis #> '{lesson_candidate,applicable_conditions}' = v_lesson.applicable_conditions
    and analysis.analysis #> '{lesson_candidate,excluded_conditions}' = v_lesson.excluded_conditions;

  if v_valid_evidence_count <> v_analysis_count
     or v_valid_evidence_count <> v_experiment_count then
    raise exception using errcode = '22023', message = 'Lesson promotion evidence is not a complete comparable local result set.';
  end if;
  if p_to_state = 'REPLICATED_LOCAL_LESSON'
     and (v_experiment_count < 2 or v_analysis_count < 2) then
    raise exception using errcode = '22023', message = 'A replicated local lesson requires at least two distinct local experiments and analyses.';
  end if;

  v_projection := (v_lesson.observation - 'reviewed_by') || jsonb_build_object(
    'state', p_to_state,
    'experiment_ids', to_jsonb(p_evidence_experiment_ids),
    'analysis_ids', to_jsonb(p_evidence_analysis_ids),
    'review_reason', btrim(p_reason),
    'updated_at', p_occurred_at
  );
  v_projection_hash := public.measurement_sha256(v_projection::text);

  insert into public.experiment_ledger_lesson_transitions (
    id,
    tenant_id,
    business_id,
    lesson_id,
    from_state,
    to_state,
    occurred_at,
    reviewer_user_id,
    reason,
    evidence_experiment_ids,
    evidence_analysis_ids,
    projection,
    projection_hash,
    request_hash
  ) values (
    p_transition_id,
    v_lesson.tenant_id,
    v_lesson.business_id,
    p_lesson_id,
    v_lesson.current_state,
    p_to_state,
    p_occurred_at,
    v_actor,
    btrim(p_reason),
    p_evidence_experiment_ids,
    p_evidence_analysis_ids,
    v_projection,
    v_projection_hash,
    v_request_hash
  );

  insert into experiment_ledger_private.mutation_authorizations (
    transaction_id, experiment_id, actor_user_id, operation
  ) values (
    txid_current(), p_lesson_id, v_actor, 'LESSON_STATE'
  );
  update public.experiment_ledger_lessons
  set current_state = p_to_state,
      last_transition_at = p_occurred_at,
      updated_at = now()
  where id = p_lesson_id;
  delete from experiment_ledger_private.mutation_authorizations
  where transaction_id = txid_current()
    and experiment_id = p_lesson_id
    and actor_user_id = v_actor
    and operation = 'LESSON_STATE';

  return p_transition_id;
end;
$$;

alter table public.experiment_ledger_experiments enable row level security;
alter table public.experiment_ledger_transitions enable row level security;
alter table public.experiment_ledger_results enable row level security;
alter table public.experiment_ledger_analyses enable row level security;
alter table public.experiment_ledger_lessons enable row level security;
alter table public.experiment_ledger_lesson_transitions enable row level security;

create policy "experiment_ledger_experiments_select_business_members"
on public.experiment_ledger_experiments for select to authenticated
using (public.is_business_member(tenant_id, business_id));

create policy "experiment_ledger_transitions_select_business_members"
on public.experiment_ledger_transitions for select to authenticated
using (public.is_business_member(tenant_id, business_id));

create policy "experiment_ledger_results_select_business_members"
on public.experiment_ledger_results for select to authenticated
using (public.is_business_member(tenant_id, business_id));

create policy "experiment_ledger_analyses_select_business_members"
on public.experiment_ledger_analyses for select to authenticated
using (public.is_business_member(tenant_id, business_id));

create policy "experiment_ledger_lessons_select_business_members"
on public.experiment_ledger_lessons for select to authenticated
using (public.is_business_member(tenant_id, business_id));

create policy "experiment_ledger_lesson_transitions_select_business_members"
on public.experiment_ledger_lesson_transitions for select to authenticated
using (public.is_business_member(tenant_id, business_id));

revoke all on table
  public.experiment_ledger_experiments,
  public.experiment_ledger_transitions,
  public.experiment_ledger_results,
  public.experiment_ledger_analyses,
  public.experiment_ledger_lessons,
  public.experiment_ledger_lesson_transitions
from public, anon, authenticated, service_role;

grant select on table
  public.experiment_ledger_experiments,
  public.experiment_ledger_transitions,
  public.experiment_ledger_results,
  public.experiment_ledger_analyses,
  public.experiment_ledger_lessons,
  public.experiment_ledger_lesson_transitions
to authenticated;

revoke all on function public.experiment_ledger_transition_allowed(
  public.experiment_ledger_state,
  public.experiment_ledger_state
) from public, anon, authenticated, service_role;
revoke all on function public.experiment_ledger_string_array_is_safe(
  jsonb, integer, integer, boolean, boolean
) from public, anon, authenticated, service_role;
revoke all on function public.experiment_ledger_version_map_is_safe(jsonb)
  from public, anon, authenticated, service_role;
revoke all on function public.experiment_ledger_context_pins_is_safe(jsonb)
  from public, anon, authenticated, service_role;
revoke all on function public.experiment_ledger_snapshot_is_safe(jsonb)
  from public, anon, authenticated, service_role;
revoke all on function public.experiment_ledger_transition_evidence_is_safe(jsonb)
  from public, anon, authenticated, service_role;
revoke all on function public.experiment_ledger_initial_lesson_is_safe(jsonb)
  from public, anon, authenticated, service_role;
revoke all on function public.experiment_ledger_result_is_safe(jsonb)
  from public, anon, authenticated, service_role;
revoke all on function public.experiment_ledger_analysis_is_safe(jsonb)
  from public, anon, authenticated, service_role;
revoke all on function public.experiment_ledger_definition_is_safe(jsonb)
  from public, anon, authenticated, service_role;
revoke all on function public.experiment_ledger_lesson_transition_allowed(
  public.experiment_ledger_lesson_state,
  public.experiment_ledger_lesson_state
) from public, anon, authenticated, service_role;
revoke all on function public.experiment_ledger_compare(text, numeric, numeric)
  from public, anon, authenticated, service_role;
revoke all on function public.experiment_ledger_expected_causal_status(jsonb, jsonb)
  from public, anon, authenticated, service_role;
revoke all on function public.experiment_ledger_guard_append_only()
  from public, anon, authenticated, service_role;
revoke all on function public.experiment_ledger_guard_projection()
  from public, anon, authenticated, service_role;
revoke all on function public.create_experiment_ledger_experiment(jsonb, text)
  from public, anon, authenticated, service_role;
revoke all on function public.transition_experiment_ledger_experiment(
  uuid,
  uuid,
  public.experiment_ledger_state,
  public.experiment_ledger_state,
  timestamptz,
  text,
  jsonb
) from public, anon, authenticated, service_role;
revoke all on function public.record_experiment_ledger_result_and_analysis(
  jsonb,
  text,
  jsonb,
  text,
  jsonb,
  text
) from public, anon, authenticated, service_role;
revoke all on function public.promote_experiment_ledger_lesson(
  uuid,
  uuid,
  public.experiment_ledger_lesson_state,
  public.experiment_ledger_lesson_state,
  timestamptz,
  text,
  uuid[],
  uuid[]
) from public, anon, authenticated, service_role;

grant execute on function public.create_experiment_ledger_experiment(jsonb, text)
  to authenticated;
grant execute on function public.transition_experiment_ledger_experiment(
  uuid,
  uuid,
  public.experiment_ledger_state,
  public.experiment_ledger_state,
  timestamptz,
  text,
  jsonb
) to authenticated;
grant execute on function public.record_experiment_ledger_result_and_analysis(
  jsonb,
  text,
  jsonb,
  text,
  jsonb,
  text
) to authenticated;
grant execute on function public.promote_experiment_ledger_lesson(
  uuid,
  uuid,
  public.experiment_ledger_lesson_state,
  public.experiment_ledger_lesson_state,
  timestamptz,
  text,
  uuid[],
  uuid[]
) to authenticated;

comment on function public.create_experiment_ledger_experiment(jsonb, text) is
  'Actor-bound immutable Experiment Ledger v0 definition creation. It never grants action or spend authority.';
comment on function public.transition_experiment_ledger_experiment(
  uuid,
  uuid,
  public.experiment_ledger_state,
  public.experiment_ledger_state,
  timestamptz,
  text,
  jsonb
) is
  'Serialized append-only Experiment Ledger lifecycle transition with owner/admin governance gates.';
comment on function public.record_experiment_ledger_result_and_analysis(
  jsonb,
  text,
  jsonb,
  text,
  jsonb,
  text
) is
  'Atomic immutable result, conservative analysis, and optional business-local observation recording.';
comment on function public.promote_experiment_ledger_lesson(
  uuid,
  uuid,
  public.experiment_ledger_lesson_state,
  public.experiment_ledger_lesson_state,
  timestamptz,
  text,
  uuid[],
  uuid[]
) is
  'Sequential local-only lesson promotion. Industry and global lesson states do not exist in v0.';
