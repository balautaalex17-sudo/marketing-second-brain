begin;

-- Rollback-only end-to-end database proof. Provider receipts are synthetic
-- evidence records; this test performs no network call and carries no spend.
select plan(45);

select set_config('request.jwt.claim.role', 'service_role', true);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data
) values (
  'd1000000-0000-4000-8000-000000000001',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'canary-lifecycle-owner@example.test',
  'not-used', now(), '{}', '{}'
);

insert into public.tenants (id, name, slug, created_by) values (
  'd2000000-0000-4000-8000-000000000001',
  'Canary Lifecycle Tenant',
  'canary-lifecycle-tenant',
  'd1000000-0000-4000-8000-000000000001'
);
insert into public.tenant_memberships (tenant_id, user_id, role) values (
  'd2000000-0000-4000-8000-000000000001',
  'd1000000-0000-4000-8000-000000000001',
  'owner'
) on conflict do nothing;

insert into public.businesses (id, tenant_id, name, slug, created_by) values
  (
    'd3000000-0000-4000-8000-000000000001',
    'd2000000-0000-4000-8000-000000000001',
    'Canary Lifecycle Business',
    'canary-lifecycle-business',
    'd1000000-0000-4000-8000-000000000001'
  ),
  (
    'd3000000-0000-4000-8000-000000000002',
    'd2000000-0000-4000-8000-000000000001',
    'Canary Account Collision Business',
    'canary-account-collision-business',
    'd1000000-0000-4000-8000-000000000001'
  );
insert into public.business_memberships (tenant_id, business_id, user_id, role) values
  (
    'd2000000-0000-4000-8000-000000000001',
    'd3000000-0000-4000-8000-000000000001',
    'd1000000-0000-4000-8000-000000000001',
    'owner'
  ),
  (
    'd2000000-0000-4000-8000-000000000001',
    'd3000000-0000-4000-8000-000000000002',
    'd1000000-0000-4000-8000-000000000001',
    'owner'
  )
on conflict do nothing;

create function pg_temp.utc_milliseconds(p_value timestamptz)
returns text
language sql
immutable
strict
as $$
  select to_char(
    p_value at time zone 'UTC',
    'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
  );
$$;

create function pg_temp.jsonb_sha256(p_value jsonb)
returns text
language sql
immutable
strict
security definer
set search_path = ''
as $$
  select pg_catalog.encode(
    extensions.digest(pg_catalog.convert_to(p_value::text, 'UTF8'), 'sha256'),
    'hex'
  );
$$;

create function pg_temp.ledger_definition(
  p_experiment_id uuid,
  p_tenant_id uuid,
  p_business_id uuid,
  p_quality_id uuid,
  p_measurement_snapshot_id uuid
)
returns jsonb
language sql
stable
as $$
  select jsonb_build_object(
    'schema_version', 'experiment-ledger.v0.1',
    'experiment_id', p_experiment_id,
    'tenant_id', p_tenant_id,
    'business_id', p_business_id,
    'created_at', pg_temp.utc_milliseconds(date_trunc('milliseconds', now() - interval '1 hour')),
    'privacy_classification', 'TENANT_PRIVATE',
    'diagnosis_reference', jsonb_build_object(
      'diagnosis_id', 'diagnosis:paid-canary-lifecycle',
      'diagnosis_hash', repeat('6', 64),
      'contract_version', 'growth-diagnosis:generic-reference:v0',
      'reconciliation_status', 'GENERIC_REFERENCE',
      'tenant_id', p_tenant_id,
      'business_id', p_business_id
    ),
    'context_pins', jsonb_build_object(
      'product_context_hash', repeat('1', 64),
      'product_memory_snapshot_hash', repeat('2', 64),
      'professional_release_hash', repeat('3', 64),
      'route_plan_hash', repeat('4', 64),
      'measurement_snapshot_hash', repeat('5', 64),
      'diagnosis_hash', repeat('6', 64),
      'metric_definition_versions', jsonb_build_object(
        'conversion_rate', 1,
        'retention_28d', 1,
        'contribution_margin', 1
      ),
      'quality_assessment_ids', jsonb_build_array(p_quality_id::text)
    ),
    'hypothesis', jsonb_build_object(
      'hypothesis_id', 'hypothesis:paid-canary-lifecycle',
      'statement', 'A bounded paid creative may improve qualified landing-page visits.',
      'mechanism', 'The reviewed message may better match the intended audience.',
      'predicted_direction', 'INCREASE',
      'falsification_condition', 'Qualified landing-page visits do not improve.',
      'rationale_evidence_refs', jsonb_build_array('diagnosis:paid-canary-lifecycle'),
      'pretest_confidence', jsonb_build_object('value', 0.5, 'basis', 'Synthetic rollback-only fixture.')
    ),
    'design', jsonb_build_object(
      'method', 'RANDOMIZED_CONTROLLED',
      'comparison', 'CONCURRENT_CONTROL',
      'intervention', jsonb_build_object(
        'intervention_id', 'intervention:paid-canary-lifecycle',
        'intervention_type', 'PAID_CREATIVE_VARIATION',
        'description', 'Use only the reviewed bounded creative variants.',
        'version', 'fixture-v1',
        'changed_variables', jsonb_build_array('creative_message'),
        'execution_mode', 'OFFLINE_CONTRACT_ONLY'
      ),
      'variants', jsonb_build_array(
        jsonb_build_object(
          'variant_id', 'control', 'role', 'CONTROL', 'label', 'Control',
          'intervention_ids', '[]'::jsonb, 'allocation', 0.5
        ),
        jsonb_build_object(
          'variant_id', 'treatment', 'role', 'TREATMENT', 'label', 'Treatment',
          'intervention_ids', jsonb_build_array('intervention:paid-canary-lifecycle'),
          'allocation', 0.5
        )
      ),
      'assignment', jsonb_build_object(
        'method', 'RANDOM',
        'unit', 'ad_impression',
        'randomization_salt_hash', repeat('7', 64),
        'allocation_by_variant', jsonb_build_object('control', 0.5, 'treatment', 0.5),
        'stratification_keys', '[]'::jsonb
      ),
      'exposure', jsonb_build_object(
        'population', 'Synthetic Meta audience for rollback-only database proof.',
        'exposure_unit', 'ad_impression',
        'minimum_exposure', 10,
        'maximum_exposure', 1000,
        'planned_start_at', pg_temp.utc_milliseconds(date_trunc('milliseconds', now() + interval '15 minutes')),
        'planned_end_at', pg_temp.utc_milliseconds(date_trunc('milliseconds', now() + interval '75 minutes')),
        'eligibility_conditions', jsonb_build_array('Synthetic eligibility only'),
        'exclusion_conditions', '[]'::jsonb,
        'action_authorized', false
      )
    ),
    'budget', jsonb_build_object(
      'currency', 'RON',
      'total_cap_minor', 1000,
      'daily_cap_minor', 1000,
      'approval_reference_id', 'approval:paid-canary-lifecycle',
      'spend_authorized', false
    ),
    'primary_metric', jsonb_build_object(
      'metric_key', 'conversion_rate',
      'definition_version', 1,
      'unit', 'ratio',
      'observation_window', 'One hour.',
      'desired_direction', 'INCREASE',
      'minimum_useful_effect', 0.02
    ),
    'guardrail_metrics', jsonb_build_array(jsonb_build_object(
      'metric_key', 'retention_28d',
      'definition_version', 1,
      'unit', 'ratio',
      'observation_window', 'Twenty-eight days.',
      'harm_operator', 'LT',
      'harm_threshold', 0.2,
      'required_for_scaling', true
    )),
    'stop_conditions', jsonb_build_array(jsonb_build_object(
      'stop_condition_id', 'stop:tracking-failure',
      'type', 'TRACKING_FAILURE',
      'metric_key', 'tracking_failure',
      'operator', 'EQ',
      'threshold', 1,
      'description', 'Stop immediately when tracking fails.'
    )),
    'analysis_plan', jsonb_build_object(
      'analysis_method', 'difference_in_proportions',
      'estimand', 'Intent-to-treat difference.',
      'minimum_sample_size', 10,
      'confidence_level', 0.95,
      'exclusion_rules', '[]'::jsonb,
      'missing_data_policy', 'Do not impute an automatic winner.',
      'multiple_comparison_policy', 'One primary metric.',
      'decision_rule', 'Never scale automatically.'
    ),
    'measurement_snapshot', jsonb_build_object(
      'snapshot_id', p_measurement_snapshot_id::text,
      'content_hash', repeat('5', 64),
      'metric_definition_versions', jsonb_build_object(
        'conversion_rate', 1,
        'retention_28d', 1,
        'contribution_margin', 1
      ),
      'quality_assessment_ids', jsonb_build_array(p_quality_id::text)
    )
  );
$$;

insert into public.professional_brain_releases (
  id, release_key, contract_version, contract_hash, review_status, rights_status,
  released_at, expires_at, approved_by, approved_at
) values (
  'd6000000-0000-4000-8000-000000000001',
  'paid-canary-lifecycle-release',
  'professional-release.v1',
  repeat('3', 64),
  'APPROVED',
  'AUTHORIZED_INTERNAL',
  now() - interval '1 hour',
  now() + interval '3 days',
  'd1000000-0000-4000-8000-000000000001',
  now() - interval '1 hour'
);

insert into public.measurement_event_definitions (
  id, tenant_id, business_id, canonical_event_name, version, status,
  effective_from, mapping_rule, required_fields, source_constraints,
  approved_by, approved_at, created_by, created_at, updated_at
) values (
  'd4100000-0000-4000-8000-000000000001',
  'd2000000-0000-4000-8000-000000000001',
  'd3000000-0000-4000-8000-000000000001',
  'landing_page_view', 1, 'APPROVED', now() - interval '4 days',
  '{"source":"ga4"}', '[]', '{}',
  'd1000000-0000-4000-8000-000000000001', now() - interval '40 minutes',
  'd1000000-0000-4000-8000-000000000001',
  now() - interval '40 minutes', now() - interval '40 minutes'
);

insert into public.measurement_metric_definitions (
  id, tenant_id, business_id, metric_key, kind, version, status,
  owner_id, approved_by, approved_at, effective_from, event_names,
  financial_entry_kinds, included_cost_categories, reporting_currency,
  cohort_window, definition_payload, created_by, created_at, updated_at
) values
  (
    'd4200000-0000-4000-8000-000000000001',
    'd2000000-0000-4000-8000-000000000001',
    'd3000000-0000-4000-8000-000000000001',
    'conversion_rate', 'ACTIVATION', 1, 'APPROVED',
    'd1000000-0000-4000-8000-000000000001',
    'd1000000-0000-4000-8000-000000000001', now() - interval '40 minutes',
    now() - interval '4 days', '["landing_page_view"]', '[]', '[]',
    null, null, '{}', 'd1000000-0000-4000-8000-000000000001',
    now() - interval '40 minutes', now() - interval '40 minutes'
  ),
  (
    'd4200000-0000-4000-8000-000000000002',
    'd2000000-0000-4000-8000-000000000001',
    'd3000000-0000-4000-8000-000000000001',
    'retention_28d', 'RETENTION', 1, 'APPROVED',
    'd1000000-0000-4000-8000-000000000001',
    'd1000000-0000-4000-8000-000000000001', now() - interval '40 minutes',
    now() - interval '4 days', '["landing_page_view"]', '[]', '[]',
    null, '{"days":28}', '{}', 'd1000000-0000-4000-8000-000000000001',
    now() - interval '40 minutes', now() - interval '40 minutes'
  ),
  (
    'd4200000-0000-4000-8000-000000000003',
    'd2000000-0000-4000-8000-000000000001',
    'd3000000-0000-4000-8000-000000000001',
    'contribution_margin', 'CONTRIBUTION_MARGIN', 1, 'APPROVED',
    'd1000000-0000-4000-8000-000000000001',
    'd1000000-0000-4000-8000-000000000001', now() - interval '40 minutes',
    now() - interval '4 days', '[]', '["REVENUE"]', '["PROCESSING_FEE"]',
    'RON', null, '{"refund_observation_horizon_days":1}', 'd1000000-0000-4000-8000-000000000001',
    now() - interval '40 minutes', now() - interval '40 minutes'
  );

insert into public.measurement_events (
  id, tenant_id, business_id, event_name, event_definition_id,
  event_definition_version, occurred_at, received_at, source_provider,
  source_identity, source_record_id, canonical_idempotency_key, input_hash,
  created_by, created_at
) values (
  'd4300000-0000-4000-8000-000000000001',
  'd2000000-0000-4000-8000-000000000001',
  'd3000000-0000-4000-8000-000000000001',
  'landing_page_view', 'd4100000-0000-4000-8000-000000000001', 1,
  now() - interval '40 hours', now() - interval '39 hours',
  'GA4', 'properties/123456', 'landing-view-1', 'landing-view-1', repeat('a', 64),
  'd1000000-0000-4000-8000-000000000001', now() - interval '38 hours'
);

select throws_ok(
  $$insert into public.measurement_events (
    id, tenant_id, business_id, event_name, event_definition_id,
    event_definition_version, occurred_at, received_at, source_provider,
    source_identity, source_record_id, canonical_idempotency_key, input_hash,
    properties, metadata, created_by, created_at
  ) values (
    'd4300000-0000-4000-8000-000000000099',
    'd2000000-0000-4000-8000-000000000001',
    'd3000000-0000-4000-8000-000000000001',
    'landing_page_view', 'd4100000-0000-4000-8000-000000000001', 1,
    now() - interval '40 hours', now() - interval '39 hours',
    'GA4', 'properties/123456', 'aggregate-1', 'aggregate-1', repeat('9', 64),
    '{"aggregate":true}',
    '{"connectorQualityEvidence":{"signals":[{"code":"GA4_AGGREGATED_REPORT_NOT_EVENT_LEVEL"}]}}',
    'd1000000-0000-4000-8000-000000000001', now() - interval '38 hours'
  )$$,
  '23514',
  'Provider aggregate reports cannot become canonical behavioral events.',
  'a renamed GA4 aggregate cannot become one canonical conversion event'
);

insert into public.measurement_financial_entries (
  id, tenant_id, business_id, entry_kind, amount_minor, currency,
  occurred_at, received_at, source_provider, source_identity,
  source_record_id, canonical_idempotency_key, input_hash, created_by, created_at
) values (
  'd4400000-0000-4000-8000-000000000001',
  'd2000000-0000-4000-8000-000000000001',
  'd3000000-0000-4000-8000-000000000001',
  'REVENUE', 10000, 'RON',
  now() - interval '40 hours', now() - interval '39 hours',
  'STRIPE', 'canary-stripe', 'revenue-1', 'revenue-1', repeat('b', 64),
  'd1000000-0000-4000-8000-000000000001', now() - interval '38 hours'
);

insert into public.measurement_source_watermarks (
  id, tenant_id, business_id, source_provider, source_identity,
  occurred_through, received_through, captured_at, last_successful_import,
  expected_delay_seconds, late_data_threshold_seconds, known_gaps,
  source_status, source_health, definition_version, created_by, created_at
) values
  (
    'd4500000-0000-4000-8000-000000000001',
    'd2000000-0000-4000-8000-000000000001',
    'd3000000-0000-4000-8000-000000000001',
    'GA4', 'properties/123456', now() - interval '10 minutes', now() - interval '10 minutes',
    now() - interval '10 minutes', now() - interval '10 minutes', 0, 0, '[]',
    'COMPLETE', 'HEALTHY', 'ga4-canary-v1',
    'd1000000-0000-4000-8000-000000000001', now() - interval '10 minutes'
  ),
  (
    'd4500000-0000-4000-8000-000000000002',
    'd2000000-0000-4000-8000-000000000001',
    'd3000000-0000-4000-8000-000000000001',
    'STRIPE', 'canary-stripe', now() - interval '10 minutes', now() - interval '10 minutes',
    now() - interval '10 minutes', now() - interval '10 minutes', 0, 0, '[]',
    'COMPLETE', 'HEALTHY', 'stripe-canary-v1',
    'd1000000-0000-4000-8000-000000000001', now() - interval '10 minutes'
  );

insert into public.measurement_financial_coverage (
  id, tenant_id, business_id, metric_definition_id, metric_definition_version,
  reporting_currency, status, included_cost_categories, missing_cost_categories,
  component_statuses, evaluated_at, source, created_by, created_at
) values (
  'd4600000-0000-4000-8000-000000000001',
  'd2000000-0000-4000-8000-000000000001',
  'd3000000-0000-4000-8000-000000000001',
  'd4200000-0000-4000-8000-000000000003', 1, 'RON', 'COMPLETE',
  '["PROCESSING_FEE"]', '[]', '{"PROCESSING_FEES":"COMPLETE"}',
  now() - interval '10 minutes', 'CANARY_TEST',
  'd1000000-0000-4000-8000-000000000001', now() - interval '10 minutes'
);

insert into public.measurement_quality_assessments (
  id, tenant_id, business_id, window_from, window_to, policy_version, status,
  comparability, use_eligibility, issues, input_hash, evaluated_at, created_by,
  created_at
) values (
  'd4000000-0000-4000-8000-000000000001',
  'd2000000-0000-4000-8000-000000000001',
  'd3000000-0000-4000-8000-000000000001',
  now() - interval '3 days', now() - interval '30 hours',
  'measurement-quality.v1', 'PASS', 'COMPARABLE',
  '{"EXPERIMENT_ANALYSIS":"ELIGIBLE","GROWTH_DIAGNOSIS":"ELIGIBLE"}'::jsonb,
  '[]'::jsonb, repeat('8', 64), now() - interval '5 minutes',
  'd1000000-0000-4000-8000-000000000001', now() - interval '5 minutes'
);
select ok(
  (select status = 'PASS'
      and comparability = 'COMPARABLE'
      and refund_observation_horizon_days = 1
      and refund_observed_through >= window_to + interval '1 day'
      and refund_lineage_complete
      and not (issues @> '[{"code":"REFUND_INCOMPLETE"}]'::jsonb)
   from public.measurement_quality_assessments
   where id = 'd4000000-0000-4000-8000-000000000001'),
  'quality evidence proves the approved refund horizon is mature and lineage-complete'
);

insert into public.measurement_snapshots (
  id, tenant_id, business_id, window_from, window_to, revision, effective_at,
  behavioral_events, financial_entries, definition_refs, identity_refs,
  attribution_refs, event_definition_refs, identity_definition_refs,
  watermark_refs, coverage_refs, quality_assessment_id, comparability,
  content_hash, created_by
)
select
  'd5000000-0000-4000-8000-000000000001',
  'd2000000-0000-4000-8000-000000000001',
  'd3000000-0000-4000-8000-000000000001',
  now() - interval '3 days', now() - interval '30 hours', 1,
  now() - interval '1 minute',
  jsonb_build_array(jsonb_build_object(
    'id', event.id, 'hash', public.measurement_sha256(to_jsonb(event)::text)
  )),
  jsonb_build_array(jsonb_build_object(
    'id', financial.id, 'hash', public.measurement_sha256(to_jsonb(financial)::text)
  )),
  jsonb_build_array(
    jsonb_build_object(
      'id', activation.id, 'version', activation.version,
      'hash', public.measurement_sha256(to_jsonb(activation)::text)
    ),
    jsonb_build_object(
      'id', retention.id, 'version', retention.version,
      'hash', public.measurement_sha256(to_jsonb(retention)::text)
    ),
    jsonb_build_object(
      'id', contribution.id, 'version', contribution.version,
      'hash', public.measurement_sha256(to_jsonb(contribution)::text)
    )
  ),
  '[]'::jsonb,
  '[]'::jsonb,
  jsonb_build_array(jsonb_build_object(
    'id', event_definition.id,
    'version', event_definition.version,
    'hash', public.measurement_sha256(to_jsonb(event_definition)::text)
  )),
  '[]'::jsonb,
  jsonb_build_array(
    jsonb_build_object(
      'id', ga4_watermark.id,
      'hash', public.measurement_sha256(to_jsonb(ga4_watermark)::text)
    ),
    jsonb_build_object(
      'id', stripe_watermark.id,
      'hash', public.measurement_sha256(to_jsonb(stripe_watermark)::text)
    )
  ),
  jsonb_build_array(jsonb_build_object(
    'id', coverage.id, 'hash', public.measurement_sha256(to_jsonb(coverage)::text)
  )),
  'd4000000-0000-4000-8000-000000000001', 'COMPARABLE', repeat('5', 64),
  'd1000000-0000-4000-8000-000000000001'
from public.measurement_metric_definitions activation
cross join public.measurement_metric_definitions retention
cross join public.measurement_metric_definitions contribution
cross join public.measurement_event_definitions event_definition
cross join public.measurement_events event
cross join public.measurement_financial_entries financial
cross join public.measurement_source_watermarks ga4_watermark
cross join public.measurement_source_watermarks stripe_watermark
cross join public.measurement_financial_coverage coverage
where activation.id = 'd4200000-0000-4000-8000-000000000001'
  and retention.id = 'd4200000-0000-4000-8000-000000000002'
  and contribution.id = 'd4200000-0000-4000-8000-000000000003'
  and event_definition.id = 'd4100000-0000-4000-8000-000000000001'
  and event.id = 'd4300000-0000-4000-8000-000000000001'
  and financial.id = 'd4400000-0000-4000-8000-000000000001'
  and ga4_watermark.id = 'd4500000-0000-4000-8000-000000000001'
  and stripe_watermark.id = 'd4500000-0000-4000-8000-000000000002'
  and coverage.id = 'd4600000-0000-4000-8000-000000000001';

insert into public.measurement_snapshot_records (
  tenant_id, business_id, snapshot_id, record_kind, record_id,
  record_version, record_hash, record_order
)
select
  'd2000000-0000-4000-8000-000000000001',
  'd3000000-0000-4000-8000-000000000001',
  'd5000000-0000-4000-8000-000000000001',
  fixture.record_kind,
  fixture.record_id,
  fixture.record_version,
  fixture.record_hash,
  fixture.record_order
from (
  select 'BEHAVIORAL_EVENT'::public.measurement_snapshot_record_kind as record_kind,
    event.id as record_id, null::integer as record_version,
    public.measurement_sha256(to_jsonb(event)::text) as record_hash, 1 as record_order
  from public.measurement_events event
  where event.id = 'd4300000-0000-4000-8000-000000000001'
  union all
  select 'FINANCIAL_ENTRY', entry.id, null,
    public.measurement_sha256(to_jsonb(entry)::text), 2
  from public.measurement_financial_entries entry
  where entry.id = 'd4400000-0000-4000-8000-000000000001'
  union all
  select 'METRIC_DEFINITION', definition.id, definition.version,
    public.measurement_sha256(to_jsonb(definition)::text),
    case definition.id
      when 'd4200000-0000-4000-8000-000000000001'::uuid then 3
      when 'd4200000-0000-4000-8000-000000000002'::uuid then 4
      else 5
    end
  from public.measurement_metric_definitions definition
  where definition.id in (
    'd4200000-0000-4000-8000-000000000001',
    'd4200000-0000-4000-8000-000000000002',
    'd4200000-0000-4000-8000-000000000003'
  )
  union all
  select 'EVENT_DEFINITION', definition.id, definition.version,
    public.measurement_sha256(to_jsonb(definition)::text), 6
  from public.measurement_event_definitions definition
  where definition.id = 'd4100000-0000-4000-8000-000000000001'
  union all
  select 'SOURCE_WATERMARK', watermark.id, null,
    public.measurement_sha256(to_jsonb(watermark)::text),
    case when watermark.id = 'd4500000-0000-4000-8000-000000000001' then 7 else 8 end
  from public.measurement_source_watermarks watermark
  where watermark.id in (
    'd4500000-0000-4000-8000-000000000001',
    'd4500000-0000-4000-8000-000000000002'
  )
  union all
  select 'FINANCIAL_COVERAGE', coverage.id, null,
    public.measurement_sha256(to_jsonb(coverage)::text), 9
  from public.measurement_financial_coverage coverage
  where coverage.id = 'd4600000-0000-4000-8000-000000000001'
  union all
  select 'QUALITY_ASSESSMENT', quality.id, null,
    public.measurement_sha256(to_jsonb(quality)::text), 10
  from public.measurement_quality_assessments quality
  where quality.id = 'd4000000-0000-4000-8000-000000000001'
) fixture;

insert into public.product_brain_route_plan_tickets (
  id, tenant_id, business_id, actor_user_id, problem_types, route_ids,
  route_plan_hash, expires_at, task_hash, query_hash
) values (
  'd7000000-0000-4000-8000-000000000001',
  'd2000000-0000-4000-8000-000000000001',
  'd3000000-0000-4000-8000-000000000001',
  'd1000000-0000-4000-8000-000000000001',
  array['PAID_ACQUISITION'],
  array['professional-retrieval'],
  repeat('4', 64),
  now() + interval '3 days',
  repeat('a', 64),
  repeat('b', 64)
);

with fixture as (
  select pg_temp.ledger_definition(
    'd8000000-0000-4000-8000-000000000001',
    'd2000000-0000-4000-8000-000000000001',
    'd3000000-0000-4000-8000-000000000001',
    'd4000000-0000-4000-8000-000000000001',
    'd5000000-0000-4000-8000-000000000001'
  ) as definition
)
insert into public.experiment_ledger_experiments (
  id, tenant_id, business_id, schema_version, privacy_classification,
  current_state, definition, definition_hash, product_context_hash,
  product_memory_snapshot_hash, professional_release_hash, route_plan_hash,
  measurement_snapshot_hash, diagnosis_hash, metric_definition_versions,
  quality_assessment_ids, created_by, created_at, last_transition_at
)
select
  'd8000000-0000-4000-8000-000000000001',
  'd2000000-0000-4000-8000-000000000001',
  'd3000000-0000-4000-8000-000000000001',
  'experiment-ledger.v0.1',
  'TENANT_PRIVATE',
  'DRAFT',
  definition,
  repeat('a', 64), repeat('1', 64), repeat('2', 64), repeat('3', 64),
  repeat('4', 64), repeat('5', 64), repeat('6', 64),
  definition #> '{context_pins,metric_definition_versions}',
  definition #> '{context_pins,quality_assessment_ids}',
  'd1000000-0000-4000-8000-000000000001',
  (definition ->> 'created_at')::timestamptz,
  (definition ->> 'created_at')::timestamptz
from fixture;

select is(
  (select count(*)::integer from public.experiment_ledger_experiments where id = 'd8000000-0000-4000-8000-000000000001'),
  1,
  'rollback fixture has one immutable advisory Ledger experiment'
);

insert into experiment_ledger_private.closed_loop_decision_authorities (
  id, actor_user_id, tenant_id, business_id, route_ticket_id,
  professional_release_id, measurement_snapshot_id, product_revision,
  professional_revision, precondition, precondition_hash, ledger_definition_hash,
  decision_evidence_bundle_hash, product_context_hash,
  product_memory_snapshot_hash, measurement_snapshot_hash,
  metric_definition_versions, quality_assessment_ids, professional_release_hash,
  route_plan_hash, diagnosis_hash, planner_proposal_hash, expires_at,
  consumed_at, consumed_experiment_id
)
select
  'd9000000-0000-4000-8000-000000000001',
  'd1000000-0000-4000-8000-000000000001',
  'd2000000-0000-4000-8000-000000000001',
  'd3000000-0000-4000-8000-000000000001',
  'd7000000-0000-4000-8000-000000000001',
  'd6000000-0000-4000-8000-000000000001',
  'd5000000-0000-4000-8000-000000000001',
  product.revision,
  professional.revision,
  '{"fixture":true}'::jsonb,
  repeat('0', 64), repeat('a', 64), repeat('b', 64), repeat('1', 64),
  repeat('2', 64), repeat('5', 64),
  '{"conversion_rate":1,"retention_28d":1,"contribution_margin":1}'::jsonb,
  jsonb_build_array('d4000000-0000-4000-8000-000000000001'),
  repeat('3', 64), repeat('4', 64), repeat('6', 64), repeat('9', 64),
  now() + interval '3 days',
  now(),
  'd8000000-0000-4000-8000-000000000001'
from experiment_ledger_private.product_decision_revisions product
cross join experiment_ledger_private.professional_decision_revision professional
where product.business_id = 'd3000000-0000-4000-8000-000000000001'
  and professional.singleton;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', 'd1000000-0000-4000-8000-000000000001', true);

create temporary table canary_review_results as
select 'variant-a'::text as variant_id,
  public.register_paid_ads_canary_creative_review(
    'd3000000-0000-4000-8000-000000000001',
    'da100000-0000-4000-8000-000000000001',
    'da200000-0000-4000-8000-000000000001',
    'da300000-0000-4000-8000-000000000001',
    'variant-a', '71001', repeat('4', 64),
    'Variant A canary_da0000000000',
    'https://example.test/canary?utm_source=meta&utm_medium=paid_social&utm_campaign=paid-canary-lifecycle&utm_content=variant-a',
    date_trunc('milliseconds', now() + interval '2 days'),
    'APPROVE META CREATIVE 71001 ' || left(repeat('4', 64), 12),
    'Owner reviewed exact creative, destination, rights, and policy evidence.',
    'da400000-0000-4000-8000-000000000001',
    'da500000-0000-4000-8000-000000000001'
  ) as evidence
union all
select 'variant-b',
  public.register_paid_ads_canary_creative_review(
    'd3000000-0000-4000-8000-000000000001',
    'da100000-0000-4000-8000-000000000002',
    'da200000-0000-4000-8000-000000000002',
    'da300000-0000-4000-8000-000000000002',
    'variant-b', '71002', repeat('7', 64),
    'Variant B canary_da0000000000',
    'https://example.test/canary?utm_source=meta&utm_medium=paid_social&utm_campaign=paid-canary-lifecycle&utm_content=variant-b',
    date_trunc('milliseconds', now() + interval '2 days'),
    'APPROVE META CREATIVE 71002 ' || left(repeat('7', 64), 12),
    'Owner reviewed exact creative, destination, rights, and policy evidence.',
    'da400000-0000-4000-8000-000000000002',
    'da500000-0000-4000-8000-000000000002'
  );

select is(
  (select count(*)::integer from public.paid_ads_canary_creative_reviews where business_id = 'd3000000-0000-4000-8000-000000000001'),
  2,
  'two authoritative owner-reviewed creative records are durable'
);
select ok(
  not exists (
    select 1
    from canary_review_results fixture
    join public.paid_ads_canary_creative_reviews review
      on review.creative_review_id = (fixture.evidence ->> 'creative_review_id')::uuid
    where review.creative_review_hash is distinct from fixture.evidence ->> 'creative_review_hash'
      or review.state <> 'APPROVED'
  ),
  'creative review receipts match the database-computed evidence hashes'
);

reset role;

create function pg_temp.canary_package_body()
returns jsonb
language sql
stable
as $$
  select jsonb_build_object(
    'schema_version', 'paid-ads-canary.v0.1',
    'policy_version', 'paid-ads-canary-policy.v0.1',
    'canary_id', 'da000000-0000-4000-8000-000000000001',
    'canary_token', 'canary_da0000000000',
    'tenant_id', 'd2000000-0000-4000-8000-000000000001',
    'business_id', 'd3000000-0000-4000-8000-000000000001',
    'ledger_experiment_id', 'd8000000-0000-4000-8000-000000000001',
    'proposed_by', 'd1000000-0000-4000-8000-000000000001',
    'proposed_at', pg_temp.utc_milliseconds(date_trunc('milliseconds', now())),
    'evidence_pins', jsonb_build_object(
      'ledger_definition_hash', repeat('a', 64),
      'decision_evidence_bundle_hash', repeat('b', 64),
      'product_context_hash', repeat('1', 64),
      'product_memory_snapshot_hash', repeat('2', 64),
      'professional_release_hash', repeat('3', 64),
      'route_plan_hash', repeat('4', 64),
      'measurement_snapshot_id', 'd5000000-0000-4000-8000-000000000001',
      'measurement_snapshot_hash', repeat('5', 64),
      'diagnosis_hash', repeat('6', 64),
      'planner_proposal_hash', repeat('9', 64),
      'quality_assessment_ids', jsonb_build_array('d4000000-0000-4000-8000-000000000001'),
      'measurement_fresh_until', pg_temp.utc_milliseconds(date_trunc('milliseconds', now() + interval '10 minutes')),
      'experiment_analysis_eligible', true,
      'growth_diagnosis_eligible', true,
      'attribution_is_incrementality', false
    ),
    'provider_scope', jsonb_build_object(
      'platform', 'META',
      'connection_id', 'de000000-0000-4000-8000-000000000001',
      'meta_business_id', '72001',
      'ad_account_id', '73001',
      'account_currency', 'RON',
      'currency_minor_unit', 2,
      'account_timezone', 'Europe/Bucharest',
      'api_version', 'v26.0',
      'credential_revision', 1,
      'capability_evidence_hash', repeat('c', 64),
      'capability_checked_at', pg_temp.utc_milliseconds(date_trunc('milliseconds', now() - interval '5 minutes')),
      'account_binding_hash', paid_ads_canary_private.account_binding_hash(
        'd2000000-0000-4000-8000-000000000001'::uuid,
        'd3000000-0000-4000-8000-000000000001'::uuid,
        'de000000-0000-4000-8000-000000000001'::uuid,
        '72001'::text, '73001'::text, 'RON'::text, 2::smallint,
        'Europe/Bucharest'::text, 'v26.0'::text, 1::integer,
        repeat('c', 64)
      )
    ),
    'campaign', jsonb_build_object(
      'name', 'Paid canary canary_da0000000000',
      'tracking_code', 'paid-canary-lifecycle',
      'objective', 'OUTCOME_TRAFFIC',
      'buying_type', 'AUCTION',
      'initial_status', 'PAUSED',
      'special_ad_categories', '[]'::jsonb
    ),
    'ad_set', jsonb_build_object(
      'name', 'Romania canary_da0000000000',
      'billing_event', 'IMPRESSIONS',
      'optimization_goal', 'LANDING_PAGE_VIEWS',
      'destination_type', 'WEBSITE',
      'initial_status', 'PAUSED',
      'targeting', jsonb_build_object(
        'countries', jsonb_build_array('RO'),
        'age_min', 18,
        'age_max', 55,
        'gender', 'ALL',
        'publisher_platforms', jsonb_build_array('FACEBOOK', 'INSTAGRAM'),
        'placements', jsonb_build_array('FEED', 'STORIES'),
        'advantage_audience', false,
        'automatic_placements', false,
        'custom_audiences', false,
        'detailed_targeting', false
      )
    ),
    'creatives', (
      select jsonb_agg(jsonb_build_object(
        'variant_id', review.variant_id,
        'provider_creative_id', review.provider_creative_id,
        'provider_creative_hash', review.provider_creative_hash,
        'ad_name', review.ad_name,
        'destination_url', review.destination_url,
        'creative_review_id', review.creative_review_id,
        'creative_review_hash', review.creative_review_hash,
        'rights_review_id', review.rights_review_id,
        'policy_review_id', review.policy_review_id,
        'reviewed_at', pg_temp.utc_milliseconds(review.reviewed_at),
        'review_expires_at', pg_temp.utc_milliseconds(review.review_expires_at)
      ) order by review.variant_id)
      from public.paid_ads_canary_creative_reviews review
      where review.business_id = 'd3000000-0000-4000-8000-000000000001'
    ),
    'budget', jsonb_build_object(
      'mode', 'LIFETIME_FIXED',
      'total_cap_minor', '1000',
      'daily_cap_minor', '1000',
      'hard_stop_minor', '950',
      'automatic_scaling', false,
      'campaign_budget_optimization', false,
      'bid_strategy', 'LOWEST_COST_WITHOUT_CAP'
    ),
    'schedule', jsonb_build_object(
      'starts_at', pg_temp.utc_milliseconds(date_trunc('milliseconds', now())),
      'ends_at', pg_temp.utc_milliseconds(date_trunc('milliseconds', now() + interval '60 minutes'))
    ),
    'monitoring', jsonb_build_object(
      'poll_interval_minutes', 5,
      'maximum_heartbeat_age_minutes', 10,
      'maximum_consecutive_provider_failures', 1,
      'measurement_health_required', true,
      'durable_alerting_required', true,
      'alert_owner_user_id', 'd1000000-0000-4000-8000-000000000001'
    ),
    'stop_policy', jsonb_build_object(
      'budget_cap', true,
      'tracking_failure', true,
      'approval_revoked_or_expired', true,
      'credential_invalid', true,
      'provider_identity_drift', true,
      'schedule_expired', true,
      'manual_kill_switch', true,
      'guardrail_harm', true,
      'rollback_mode', 'PAUSE_EXACT_CAMPAIGN_ONLY',
      'deletion_authorized', false
    ),
    'authority', jsonb_build_object(
      'human_approval_required', true,
      'provider_creation_before_approval', false,
      'publish_before_approval', false,
      'budget_updates_authorized', false,
      'automatic_scaling_authorized', false,
      'unrelated_campaign_changes_authorized', false,
      'global_lesson_promotion_authorized', false
    )
  );
$$;

create temporary table canary_package_fixture as
select body || jsonb_build_object(
  'package_hash', paid_ads_canary_private.sha256(body::text)
) as package
from (select pg_temp.canary_package_body() as body) fixture;
grant select on table canary_package_fixture to authenticated, service_role;

select ok(
  paid_ads_canary_private.package_is_safe((select package from canary_package_fixture)),
  'database accepts only the exact bounded package assembled from authoritative reviews'
);
select ok(
  not paid_ads_canary_private.package_is_safe(
    jsonb_set(
      (select package from canary_package_fixture),
      '{provider_scope,capability_checked_at}',
      'null'::jsonb
    )
  ),
  'a null provider capability timestamp cannot bypass package freshness checks'
);

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);

select public.configure_paid_ads_canary_governor(
  'd3000000-0000-4000-8000-000000000001',
  'paid-ads-canary-policy.v0.1',
  (select package #>> '{provider_scope,account_binding_hash}' from canary_package_fixture),
  '73001', 'RON', 1000, 1000, 1000, 1000, 72,
  'CONFIGURE META CANARY 73001',
  'df000000-0000-4000-8000-000000000001'
);
select ok(
  (select kill_switch_enabled and not execution_enabled from public.paid_ads_canary_governors where business_id = 'd3000000-0000-4000-8000-000000000001'),
  'new governor starts stopped and cannot execute'
);
select throws_ok(
  $$select public.configure_paid_ads_canary_governor(
    'd3000000-0000-4000-8000-000000000002',
    'paid-ads-canary-policy.v0.1', repeat('f',64), '73001', 'RON',
    1000, 1000, 1000, 1000, 72,
    'CONFIGURE META CANARY 73001',
    'df000000-0000-4000-8000-000000000002'
  )$$,
  '23505', null,
  'one Meta ad account cannot be configured for a second business'
);

select is(
  public.create_paid_ads_canary_draft(
    (select package from canary_package_fixture),
    (select package ->> 'package_hash' from canary_package_fixture),
    'df000000-0000-4000-8000-000000000003'
  ),
  'da000000-0000-4000-8000-000000000001'::uuid,
  'authenticated proposer creates the exact immutable DRAFT'
);
reset role;
select ok(
  paid_ads_canary_private.creative_reviews_are_current('da000000-0000-4000-8000-000000000001'),
  'the DRAFT resolves every creative, rights, and policy review record'
);
set local role authenticated;
select is(
  public.request_paid_ads_canary_approval(
    'da000000-0000-4000-8000-000000000001',
    (select package ->> 'package_hash' from canary_package_fixture),
    'df000000-0000-4000-8000-000000000004'
  ),
  'da000000-0000-4000-8000-000000000001'::uuid,
  'DRAFT can request human approval only with the exact package hash'
);

select public.approve_paid_ads_canary(
  'da000000-0000-4000-8000-000000000001',
  'db000000-0000-4000-8000-000000000001',
  (select package ->> 'package_hash' from canary_package_fixture),
  date_trunc('milliseconds', now() + interval '2 days'),
  'APPROVE META CANARY ' || left((select package ->> 'package_hash' from canary_package_fixture), 12),
  'Owner approves this exact small rollback-only fixture package.',
  'db100000-0000-4000-8000-000000000001',
  'df000000-0000-4000-8000-000000000005'
);
select is(
  (select state::text from public.paid_ads_canaries where id = 'da000000-0000-4000-8000-000000000001'),
  'APPROVED',
  'exact owner approval advances only the matching package'
);

-- Prepare a distinct, still-unapproved canary for the same immutable Ledger
-- experiment. It will be approved only after the first campaign has a verified
-- stop, proving that historical spend remains charged to the experiment cap.
select public.register_paid_ads_canary_creative_review(
  'd3000000-0000-4000-8000-000000000001',
  'da110000-0000-4000-8000-000000000001',
  'da210000-0000-4000-8000-000000000001',
  'da310000-0000-4000-8000-000000000001',
  'variant-c', '71003', repeat('8', 64),
  'Variant C canary_da0100000000',
  'https://example.test/canary?utm_source=meta&utm_medium=paid_social&utm_campaign=paid-canary-lifecycle&utm_content=variant-c',
  date_trunc('milliseconds', now() + interval '2 days'),
  'APPROVE META CREATIVE 71003 ' || left(repeat('8', 64), 12),
  'Owner reviewed the second synthetic canary creative.',
  'da410000-0000-4000-8000-000000000001',
  'da510000-0000-4000-8000-000000000001'
);
select public.register_paid_ads_canary_creative_review(
  'd3000000-0000-4000-8000-000000000001',
  'da110000-0000-4000-8000-000000000002',
  'da210000-0000-4000-8000-000000000002',
  'da310000-0000-4000-8000-000000000002',
  'variant-d', '71004', repeat('9', 64),
  'Variant D canary_da0100000000',
  'https://example.test/canary?utm_source=meta&utm_medium=paid_social&utm_campaign=paid-canary-lifecycle&utm_content=variant-d',
  date_trunc('milliseconds', now() + interval '2 days'),
  'APPROVE META CREATIVE 71004 ' || left(repeat('9', 64), 12),
  'Owner reviewed the second synthetic canary creative.',
  'da410000-0000-4000-8000-000000000002',
  'da510000-0000-4000-8000-000000000002'
);

reset role;
create temporary table second_canary_package_fixture as
with second_creatives as (
  select jsonb_agg(jsonb_build_object(
    'variant_id', review.variant_id,
    'provider_creative_id', review.provider_creative_id,
    'provider_creative_hash', review.provider_creative_hash,
    'ad_name', review.ad_name,
    'destination_url', review.destination_url,
    'creative_review_id', review.creative_review_id,
    'creative_review_hash', review.creative_review_hash,
    'rights_review_id', review.rights_review_id,
    'policy_review_id', review.policy_review_id,
    'reviewed_at', pg_temp.utc_milliseconds(review.reviewed_at),
    'review_expires_at', pg_temp.utc_milliseconds(review.review_expires_at)
  ) order by review.variant_id) as creatives
  from public.paid_ads_canary_creative_reviews review
  where review.creative_review_id in (
    'da110000-0000-4000-8000-000000000001',
    'da110000-0000-4000-8000-000000000002'
  )
), second_body as (
  select
    (first_fixture.package - 'package_hash') || jsonb_build_object(
      'canary_id', 'da010000-0000-4000-8000-000000000001',
      'canary_token', 'canary_da0100000000',
      'proposed_at', pg_temp.utc_milliseconds(date_trunc('milliseconds', now())),
      'campaign', (first_fixture.package -> 'campaign') || jsonb_build_object(
        'name', 'Paid canary canary_da0100000000'
      ),
      'ad_set', (first_fixture.package -> 'ad_set') || jsonb_build_object(
        'name', 'Romania canary_da0100000000'
      ),
      'creatives', second_creatives.creatives
    ) as body
  from canary_package_fixture first_fixture
  cross join second_creatives
)
select body || jsonb_build_object(
  'package_hash', paid_ads_canary_private.sha256(body::text)
) as package
from second_body;
grant select on table second_canary_package_fixture to authenticated, service_role;

select ok(
  paid_ads_canary_private.package_is_safe((select package from second_canary_package_fixture)),
  'a second exact package can reuse only the remaining Ledger experiment authority'
);
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select is(
  public.create_paid_ads_canary_draft(
    (select package from second_canary_package_fixture),
    (select package ->> 'package_hash' from second_canary_package_fixture),
    'df010000-0000-4000-8000-000000000001'
  ),
  'da010000-0000-4000-8000-000000000001'::uuid,
  'the second package remains a non-consequential draft'
);
select is(
  public.request_paid_ads_canary_approval(
    'da010000-0000-4000-8000-000000000001',
    (select package ->> 'package_hash' from second_canary_package_fixture),
    'df010000-0000-4000-8000-000000000002'
  ),
  'da010000-0000-4000-8000-000000000001'::uuid,
  'the second package may wait for approval without gaining execution authority'
);

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select throws_ok(
  $$select public.prepare_paid_ads_canary_run(
    'da000000-0000-4000-8000-000000000001',
    'db000000-0000-4000-8000-000000000001',
    'dc000000-0000-4000-8000-000000000001',
    'df000000-0000-4000-8000-000000000006'
  )$$,
  '42501',
  'The canary is not armed with a current exact approval and governor.',
  'worker cannot prepare a run while the owner kill switch remains engaged'
);

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select public.set_paid_ads_canary_kill_switch(
  'd3000000-0000-4000-8000-000000000001',
  false,
  'ARM META CANARY 73001',
  'Owner arms only the exact approved Meta canary.',
  'df000000-0000-4000-8000-000000000007'
);
select ok(
  (select execution_enabled and not kill_switch_enabled from public.paid_ads_canary_governors where business_id = 'd3000000-0000-4000-8000-000000000001'),
  'explicit account-bound owner confirmation arms the governor'
);

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select is(
  (public.prepare_paid_ads_canary_run(
    'da000000-0000-4000-8000-000000000001',
    'db000000-0000-4000-8000-000000000001',
    'dc000000-0000-4000-8000-000000000001',
    'df000000-0000-4000-8000-000000000008'
  ) ->> 'id')::uuid,
  'dc000000-0000-4000-8000-000000000001'::uuid,
  'trusted worker atomically prepares the exact approved run'
);
reset role;
select ok(
  (select count(*) between 1 and 2
     and min(reserved_minor) = 1000
     and max(reserved_minor) = 1000
   from public.paid_ads_canary_spend_reservations
   where run_id = 'dc000000-0000-4000-8000-000000000001'
     and state = 'RESERVED'),
  'run preparation reserves the full fixed cap for every touched local day'
);
set local role service_role;
select throws_ok(
  $$select public.reserve_paid_ads_canary_spend_authority(
    'dc000000-0000-4000-8000-000000000001',
    (select package ->> 'package_hash' from canary_package_fixture),
    'db000000-0000-4000-8000-000000000001',
    '73001',
    'paid-ads-canary-policy.v0.1',
    null
  )$$,
  '42501',
  'The application spend decision is stale.',
  'a null application check timestamp cannot reserve spend authority'
);
select is(
  public.reserve_paid_ads_canary_spend_authority(
    'dc000000-0000-4000-8000-000000000001',
    (select package ->> 'package_hash' from canary_package_fixture),
    'db000000-0000-4000-8000-000000000001',
    '73001',
    'paid-ads-canary-policy.v0.1',
    now()
  ) ->> 'approval_id',
  'db000000-0000-4000-8000-000000000001',
  'spend authority is rechecked against approval, account, policy, and reservations'
);

create function pg_temp.claim_and_complete(
  p_kind public.paid_ads_canary_operation_kind,
  p_operation_key text,
  p_authority public.paid_ads_canary_operation_authority,
  p_fields jsonb,
  p_checked_at timestamptz default now()
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_loaded jsonb;
  v_canary jsonb;
  v_request_hash text;
  v_request_material jsonb;
  v_immutable_hash text;
  v_creative_id text;
  v_claim jsonb;
  v_body jsonb;
  v_receipt jsonb;
begin
  v_loaded := public.load_paid_ads_canary_run('dc000000-0000-4000-8000-000000000001');
  v_canary := v_loaded -> 'canary';
  v_creative_id := pg_catalog.split_part(p_operation_key, ':', 2);
  v_immutable_hash := case
    when p_kind in ('CREATE_PAUSED_CAMPAIGN', 'ACTIVATE_CAMPAIGN', 'PAUSE_CAMPAIGN')
      then pg_temp.jsonb_sha256(jsonb_build_object(
        'canary_token', v_canary ->> 'canary_token',
        'name', v_canary #>> '{campaign,name}',
        'objective', v_canary #>> '{campaign,objective}',
        'buying_type', v_canary #>> '{campaign,buying_type}',
        'special_ad_categories', v_canary #> '{campaign,special_ad_categories}'
      ))
    when p_kind in ('CREATE_PAUSED_AD_SET', 'ACTIVATE_AD_SET')
      then pg_temp.jsonb_sha256(jsonb_build_object(
        'canary_token', v_canary ->> 'canary_token',
        'campaign_id', v_loaded #>> '{known_objects,campaign_id}',
        'name', v_canary #>> '{ad_set,name}',
        'billing_event', v_canary #>> '{ad_set,billing_event}',
        'optimization_goal', v_canary #>> '{ad_set,optimization_goal}',
        'destination_type', v_canary #>> '{ad_set,destination_type}',
        'targeting', v_canary #> '{ad_set,targeting}',
        'lifetime_budget_minor', v_canary #>> '{budget,total_cap_minor}',
        'starts_at', v_canary #>> '{schedule,starts_at}',
        'ends_at', v_canary #>> '{schedule,ends_at}'
      ))
    when p_kind in ('CREATE_PAUSED_AD', 'ACTIVATE_AD')
      then (
        select pg_temp.jsonb_sha256(jsonb_build_object(
          'canary_token', v_canary ->> 'canary_token',
          'ad_set_id', v_loaded #>> '{known_objects,ad_set_id}',
          'name', creative.value ->> 'ad_name',
          'provider_creative_id', creative.value ->> 'provider_creative_id',
          'provider_creative_hash', creative.value ->> 'provider_creative_hash',
          'destination_url', creative.value ->> 'destination_url'
        ))
        from jsonb_array_elements(v_canary -> 'creatives') creative(value)
        where creative.value ->> 'provider_creative_id' = v_creative_id
      )
    else null
  end;
  v_request_material := case p_kind
    when 'PREFLIGHT_EXACT_SCOPE' then jsonb_build_object(
      'provider_scope', v_canary -> 'provider_scope'
    )
    when 'CREATE_PAUSED_CAMPAIGN' then jsonb_build_object(
      'immutable_fields_hash', v_immutable_hash
    )
    when 'VALIDATE_AD_SET' then jsonb_build_object(
      'campaign_id', v_loaded #>> '{known_objects,campaign_id}',
      'budget', v_canary -> 'budget',
      'schedule', v_canary -> 'schedule',
      'ad_set', v_canary -> 'ad_set'
    )
    when 'CREATE_PAUSED_AD_SET' then jsonb_build_object(
      'campaign_id', v_loaded #>> '{known_objects,campaign_id}',
      'immutable_fields_hash', v_immutable_hash
    )
    when 'CREATE_PAUSED_AD' then jsonb_build_object(
      'campaign_id', v_loaded #>> '{known_objects,campaign_id}',
      'ad_set_id', v_loaded #>> '{known_objects,ad_set_id}',
      'provider_creative_id', v_creative_id,
      'immutable_fields_hash', v_immutable_hash
    )
    when 'ACTIVATE_AD' then jsonb_build_object(
      'campaign_id', v_loaded #>> '{known_objects,campaign_id}',
      'ad_set_id', v_loaded #>> '{known_objects,ad_set_id}',
      'ad_id', v_loaded #>> array['known_objects', 'ad_ids_by_creative_id', v_creative_id],
      'immutable_fields_hash', v_immutable_hash
    )
    when 'ACTIVATE_AD_SET' then jsonb_build_object(
      'campaign_id', v_loaded #>> '{known_objects,campaign_id}',
      'ad_set_id', v_loaded #>> '{known_objects,ad_set_id}',
      'immutable_fields_hash', v_immutable_hash
    )
    when 'ACTIVATE_CAMPAIGN' then jsonb_build_object(
      'campaign_id', v_loaded #>> '{known_objects,campaign_id}',
      'ad_set_id', v_loaded #>> '{known_objects,ad_set_id}',
      'ad_ids_by_creative_id', v_loaded #> '{known_objects,ad_ids_by_creative_id}',
      'immutable_fields_hash', v_immutable_hash
    )
    when 'VERIFY_PAUSED_TREE' then jsonb_build_object(
      'campaign_id', v_loaded #>> '{known_objects,campaign_id}',
      'ad_set_id', v_loaded #>> '{known_objects,ad_set_id}',
      'ad_ids_by_creative_id', v_loaded #> '{known_objects,ad_ids_by_creative_id}'
    )
    when 'READ_EXACT_TREE' then jsonb_build_object(
      'campaign_id', v_loaded #>> '{known_objects,campaign_id}',
      'ad_set_id', v_loaded #>> '{known_objects,ad_set_id}',
      'ad_ids_by_creative_id', v_loaded #> '{known_objects,ad_ids_by_creative_id}'
    )
    when 'READ_STATUS_AND_SPEND' then jsonb_build_object(
      'campaign_id', v_loaded #>> '{known_objects,campaign_id}'
    )
    when 'VERIFY_CAMPAIGN_PAUSED' then jsonb_build_object(
      'campaign_id', v_loaded #>> '{known_objects,campaign_id}'
    )
    when 'PAUSE_CAMPAIGN' then jsonb_build_object(
      'campaign_id', v_loaded #>> '{known_objects,campaign_id}',
      'reason_codes', jsonb_build_array('CREATIVE_REVIEW_REVOKED')
    )
  end;
  v_request_hash := pg_temp.jsonb_sha256(jsonb_build_object(
    'schema_version', 'paid-ads-canary-operation-request.v0.1',
    'run_id', v_loaded ->> 'run_id',
    'package_hash', v_canary ->> 'package_hash',
    'kind', p_kind::text,
    'operation_key', p_operation_key,
    'authority', p_authority::text,
    'request', v_request_material
  ));
  v_claim := public.claim_paid_ads_canary_operation(
    'dc000000-0000-4000-8000-000000000001',
    p_kind,
    p_operation_key,
    v_request_hash,
    v_request_material,
    p_authority,
    v_canary ->> 'package_hash',
    (v_loaded ->> 'approval_id')::uuid,
    v_canary #>> '{provider_scope,account_binding_hash}',
    case when p_authority = 'GOVERNED_MUTATION'
      then (v_loaded ->> 'spend_authority_id')::uuid else null end,
    case when p_authority = 'GOVERNED_MUTATION'
      then v_loaded ->> 'spend_policy_version' else null end,
    p_checked_at
  );
  if v_claim ->> 'disposition' <> 'EXECUTE' then
    raise exception 'Synthetic lifecycle claim was not executable: %', v_claim;
  end if;

  v_body := jsonb_build_object(
    'schema_version', 'paid-ads-canary-provider-receipt.v0.1',
    'provider', 'META',
    'api_version', 'v26.0',
    'tenant_id', v_canary ->> 'tenant_id',
    'business_id', v_canary ->> 'business_id',
    'connection_id', v_canary #>> '{provider_scope,connection_id}',
    'meta_business_id', v_canary #>> '{provider_scope,meta_business_id}',
    'ad_account_id', v_canary #>> '{provider_scope,ad_account_id}',
    'canary_id', v_canary ->> 'canary_id',
    'ledger_experiment_id', v_canary ->> 'ledger_experiment_id',
    'diagnosis_hash', v_canary #>> '{evidence_pins,diagnosis_hash}',
    'planner_proposal_hash', v_canary #>> '{evidence_pins,planner_proposal_hash}',
    'execution_policy_version', v_canary ->> 'policy_version',
    'package_hash', v_canary ->> 'package_hash',
    'account_binding_hash', v_canary #>> '{provider_scope,account_binding_hash}',
    'approval_id', v_loaded ->> 'approval_id',
    'run_id', v_loaded ->> 'run_id',
    'operation_id', v_claim ->> 'operation_id',
    'request_hash', v_request_hash,
    'authority', p_authority::text,
    'spend_authority_id', case when p_authority = 'GOVERNED_MUTATION'
      then to_jsonb(v_loaded ->> 'spend_authority_id') else 'null'::jsonb end,
    'spend_policy_version', case when p_authority = 'GOVERNED_MUTATION'
      then to_jsonb(v_loaded ->> 'spend_policy_version') else 'null'::jsonb end,
    'provider_request_id', 'synthetic-' || replace(p_operation_key, ':', '-'),
    'observed_at', pg_temp.utc_milliseconds(date_trunc('milliseconds', now())),
    'receipt_kind', case p_kind
      when 'PREFLIGHT_EXACT_SCOPE' then 'PREFLIGHT_EXACT_SCOPE'
      when 'VALIDATE_AD_SET' then 'VALIDATE_AD_SET'
      when 'VERIFY_PAUSED_TREE' then 'EXACT_TREE'
      when 'READ_EXACT_TREE' then 'EXACT_TREE'
      when 'READ_STATUS_AND_SPEND' then 'STATUS_AND_SPEND'
      when 'VERIFY_CAMPAIGN_PAUSED' then 'STATUS_AND_SPEND'
      else 'MUTATION'
    end
  ) || case
    when p_kind in (
      'CREATE_PAUSED_CAMPAIGN', 'CREATE_PAUSED_AD_SET', 'CREATE_PAUSED_AD',
      'ACTIVATE_AD', 'ACTIVATE_AD_SET', 'ACTIVATE_CAMPAIGN', 'PAUSE_CAMPAIGN'
    ) then jsonb_build_object(
      'operation', p_kind::text,
      'canary_token', v_canary ->> 'canary_token',
      'immutable_fields_hash', v_immutable_hash
    )
    when p_kind = 'PREFLIGHT_EXACT_SCOPE' then jsonb_build_object(
      'account_currency', v_canary #>> '{provider_scope,account_currency}',
      'account_timezone', v_canary #>> '{provider_scope,account_timezone}',
      'account_active', true,
      'billing_ready', true,
      'credential_revision', (v_canary #>> '{provider_scope,credential_revision}')::integer,
      'capability_evidence_hash', v_canary #>> '{provider_scope,capability_evidence_hash}',
      'creative_projections', (
        select jsonb_agg(jsonb_build_object(
          'provider_creative_id', creative.value ->> 'provider_creative_id',
          'provider_creative_hash', creative.value ->> 'provider_creative_hash',
          'destination_url', creative.value ->> 'destination_url'
        ) order by creative.value ->> 'provider_creative_id')
        from jsonb_array_elements(v_canary -> 'creatives') creative(value)
      )
    )
    when p_kind = 'VALIDATE_AD_SET' then jsonb_build_object(
      'validation_status', 'VALID',
      'validation_only', true,
      'lifetime_budget_minor', v_canary #>> '{budget,total_cap_minor}',
      'ends_at', v_canary #>> '{schedule,ends_at}'
    )
    else '{}'::jsonb
  end || p_fields;
  v_receipt := v_body || jsonb_build_object('receipt_hash', pg_temp.jsonb_sha256(v_body));
  perform public.complete_paid_ads_canary_operation(
    'dc000000-0000-4000-8000-000000000001',
    (v_claim ->> 'operation_id')::uuid,
    (v_claim ->> 'lease_token')::uuid,
    v_request_hash,
    v_receipt
  );
  return v_receipt;
end;
$$;

select throws_ok(
  $$select pg_temp.claim_and_complete(
    'PREFLIGHT_EXACT_SCOPE', 'preflight-exact-scope', 'READ_ONLY', '{}'::jsonb, null
  )$$,
  '42501',
  'The provider claim is not bound to current spend authority.',
  'a null claim check timestamp cannot authorize a provider operation'
);
select throws_ok(
  $$select public.assert_paid_ads_canary_operation_execution_authorized(
    'dc000000-0000-4000-8000-000000000001',
    'd0000000-0000-4000-8000-000000000099',
    'd0000000-0000-4000-8000-000000000098',
    repeat('f', 64),
    'PREFLIGHT_EXACT_SCOPE',
    'preflight-exact-scope',
    (select package ->> 'package_hash' from canary_package_fixture),
    'db000000-0000-4000-8000-000000000001',
    (select package #>> '{provider_scope,account_binding_hash}' from canary_package_fixture),
    'READ_ONLY',
    null,
    null,
    null
  )$$,
  '42501',
  'The provider execution check is stale.',
  'a null final execution-check timestamp fails closed before provider I/O'
);

select pg_temp.claim_and_complete(
  'PREFLIGHT_EXACT_SCOPE', 'preflight-exact-scope', 'READ_ONLY', '{}'::jsonb
);
select is(
  public.transition_paid_ads_canary_run(
    'dc000000-0000-4000-8000-000000000001',
    'APPROVED', 'PREFLIGHTED', 'META_SCOPE_PREFLIGHTED', repeat('1', 64)
  )::text,
  'PREFLIGHTED',
  'exact account preflight receipt is required before PREFLIGHTED'
);
select is(
  public.transition_paid_ads_canary_run(
    'dc000000-0000-4000-8000-000000000001',
    'PREFLIGHTED', 'PROVISIONING_PAUSED', 'BEGIN_PAUSED_PROVISIONING', repeat('2', 64)
  )::text,
  'PROVISIONING_PAUSED',
  'provisioning begins only in the paused state'
);

select pg_temp.claim_and_complete(
  'CREATE_PAUSED_CAMPAIGN', 'create-paused-campaign', 'GOVERNED_MUTATION',
  jsonb_build_object(
    'object_type', 'CAMPAIGN', 'provider_object_id', '91001',
    'parent_object_id', null, 'configured_status', 'PAUSED', 'effective_status', 'PAUSED'
  )
);
select pg_temp.claim_and_complete(
  'VALIDATE_AD_SET', 'validate-ad-set', 'GOVERNED_MUTATION',
  jsonb_build_object('campaign_id', '91001')
);
select pg_temp.claim_and_complete(
  'CREATE_PAUSED_AD_SET', 'create-paused-ad-set', 'GOVERNED_MUTATION',
  jsonb_build_object(
    'object_type', 'AD_SET', 'provider_object_id', '92001',
    'parent_object_id', '91001', 'configured_status', 'PAUSED',
    'effective_status', 'CAMPAIGN_PAUSED'
  )
);
select pg_temp.claim_and_complete(
  'CREATE_PAUSED_AD', 'create-paused-ad:71001', 'GOVERNED_MUTATION',
  jsonb_build_object(
    'object_type', 'AD', 'provider_object_id', '93001',
    'parent_object_id', '92001', 'configured_status', 'PAUSED',
    'effective_status', 'ADSET_PAUSED'
  )
);
select pg_temp.claim_and_complete(
  'CREATE_PAUSED_AD', 'create-paused-ad:71002', 'GOVERNED_MUTATION',
  jsonb_build_object(
    'object_type', 'AD', 'provider_object_id', '93002',
    'parent_object_id', '92001', 'configured_status', 'PAUSED',
    'effective_status', 'ADSET_PAUSED'
  )
);
select pg_temp.claim_and_complete(
  'VERIFY_PAUSED_TREE', 'verify-paused-tree', 'READ_ONLY',
  jsonb_build_object(
    'campaign', jsonb_build_object(
      'provider_object_id', '91001', 'configured_status', 'PAUSED', 'effective_status', 'PAUSED'
    ),
    'ad_set', jsonb_build_object(
      'provider_object_id', '92001', 'configured_status', 'PAUSED', 'effective_status', 'CAMPAIGN_PAUSED'
    ),
    'ads', jsonb_build_array(
      jsonb_build_object('provider_object_id', '93001', 'configured_status', 'PAUSED', 'effective_status', 'ADSET_PAUSED'),
      jsonb_build_object('provider_object_id', '93002', 'configured_status', 'PAUSED', 'effective_status', 'ADSET_PAUSED')
    ),
    'hierarchy_verified', true,
    'immutable_fields_verified', true
  )
);
select is(
  public.transition_paid_ads_canary_run(
    'dc000000-0000-4000-8000-000000000001',
    'PROVISIONING_PAUSED', 'READY_TO_ACTIVATE', 'PAUSED_TREE_VERIFIED', repeat('3', 64)
  )::text,
  'READY_TO_ACTIVATE',
  'READY_TO_ACTIVATE requires the exact two-ad paused tree'
);
reset role;
select ok(
  (select provider_campaign_id = '91001'
      and provider_ad_set_id = '92001'
      and provider_ad_ids = '{"71001":"93001","71002":"93002"}'::jsonb
   from public.paid_ads_canary_runs
   where id = 'dc000000-0000-4000-8000-000000000001'),
  'provider creation receipts persist only the approved campaign hierarchy'
);
set local role service_role;
select is(
  public.transition_paid_ads_canary_run(
    'dc000000-0000-4000-8000-000000000001',
    'READY_TO_ACTIVATE', 'ACTIVATING', 'HUMAN_APPROVAL_RECHECKED', repeat('4', 64)
  )::text,
  'ACTIVATING',
  'activation rechecks current approval, review, governor, and spend authority'
);

select pg_temp.claim_and_complete(
  'ACTIVATE_AD', 'activate-ad:71001', 'GOVERNED_MUTATION',
  jsonb_build_object(
    'object_type', 'AD', 'provider_object_id', '93001',
    'parent_object_id', '92001', 'configured_status', 'ACTIVE',
    'effective_status', 'ADSET_PAUSED'
  )
);
select pg_temp.claim_and_complete(
  'ACTIVATE_AD', 'activate-ad:71002', 'GOVERNED_MUTATION',
  jsonb_build_object(
    'object_type', 'AD', 'provider_object_id', '93002',
    'parent_object_id', '92001', 'configured_status', 'ACTIVE',
    'effective_status', 'ADSET_PAUSED'
  )
);
select pg_temp.claim_and_complete(
  'ACTIVATE_AD_SET', 'activate-ad-set', 'GOVERNED_MUTATION',
  jsonb_build_object(
    'object_type', 'AD_SET', 'provider_object_id', '92001',
    'parent_object_id', '91001', 'configured_status', 'ACTIVE',
    'effective_status', 'CAMPAIGN_PAUSED'
  )
);
select pg_temp.claim_and_complete(
  'READ_EXACT_TREE', 'verify-launch-ready-tree', 'READ_ONLY',
  jsonb_build_object(
    'campaign', jsonb_build_object(
      'provider_object_id', '91001', 'configured_status', 'PAUSED', 'effective_status', 'PAUSED'
    ),
    'ad_set', jsonb_build_object(
      'provider_object_id', '92001', 'configured_status', 'ACTIVE', 'effective_status', 'CAMPAIGN_PAUSED'
    ),
    'ads', jsonb_build_array(
      jsonb_build_object('provider_object_id', '93001', 'configured_status', 'ACTIVE', 'effective_status', 'ADSET_PAUSED'),
      jsonb_build_object('provider_object_id', '93002', 'configured_status', 'ACTIVE', 'effective_status', 'ADSET_PAUSED')
    ),
    'hierarchy_verified', true,
    'immutable_fields_verified', true
  )
);
select pg_temp.claim_and_complete(
  'ACTIVATE_CAMPAIGN', 'activate-campaign', 'GOVERNED_MUTATION',
  jsonb_build_object(
    'object_type', 'CAMPAIGN', 'provider_object_id', '91001',
    'parent_object_id', null, 'configured_status', 'ACTIVE', 'effective_status', 'ACTIVE'
  )
);
select pg_temp.claim_and_complete(
  'READ_STATUS_AND_SPEND', 'initial-active-status-and-spend', 'READ_ONLY',
  jsonb_build_object(
    'campaign_id', '91001', 'account_currency', 'RON',
    'configured_status', 'ACTIVE', 'effective_status', 'ACTIVE',
    'spend_minor', '0', 'attribution_is_incrementality', false,
    'campaign_payload_hash', pg_temp.jsonb_sha256(
      (select package -> 'campaign' from canary_package_fixture)
    )
  )
);
select is(
  public.transition_paid_ads_canary_run(
    'dc000000-0000-4000-8000-000000000001',
    'ACTIVATING', 'RUNNING', 'META_CAMPAIGN_ACTIVE_VERIFIED', repeat('5', 64)
  )::text,
  'RUNNING',
  'RUNNING requires exact launch-ready tree, campaign activation, and active readback'
);

create temporary table monitor_tree_receipt as
select pg_temp.claim_and_complete(
  'READ_EXACT_TREE',
  'monitor-tree:dd000000-0000-4000-8000-000000000001',
  'READ_ONLY',
  jsonb_build_object(
    'campaign', jsonb_build_object(
      'provider_object_id', '91001', 'configured_status', 'ACTIVE', 'effective_status', 'ACTIVE'
    ),
    'ad_set', jsonb_build_object(
      'provider_object_id', '92001', 'configured_status', 'ACTIVE', 'effective_status', 'ACTIVE'
    ),
    'ads', jsonb_build_array(
      jsonb_build_object('provider_object_id', '93001', 'configured_status', 'ACTIVE', 'effective_status', 'ACTIVE'),
      jsonb_build_object('provider_object_id', '93002', 'configured_status', 'ACTIVE', 'effective_status', 'ACTIVE')
    ),
    'hierarchy_verified', true,
    'immutable_fields_verified', true
  )
) as receipt;
create temporary table monitor_spend_receipt as
select pg_temp.claim_and_complete(
  'READ_STATUS_AND_SPEND',
  'monitor:dd000000-0000-4000-8000-000000000001',
  'READ_ONLY',
  jsonb_build_object(
    'campaign_id', '91001', 'account_currency', 'RON',
    'configured_status', 'ACTIVE', 'effective_status', 'ACTIVE',
    'spend_minor', '100', 'attribution_is_incrementality', false,
    'campaign_payload_hash', pg_temp.jsonb_sha256(
      (select package -> 'campaign' from canary_package_fixture)
    )
  )
) as receipt;
create temporary table monitor_health as
select body || jsonb_build_object('assessment_hash', pg_temp.jsonb_sha256(body)) as evidence
from (
  select jsonb_build_object(
    'schema_version', 'paid-ads-canary-measurement-health.v0.1',
    'tenant_id', 'd2000000-0000-4000-8000-000000000001',
    'business_id', 'd3000000-0000-4000-8000-000000000001',
    'canary_id', 'da000000-0000-4000-8000-000000000001',
    'run_id', 'dc000000-0000-4000-8000-000000000001',
    'measurement_snapshot_id', 'd5000000-0000-4000-8000-000000000001',
    'measurement_snapshot_hash', repeat('5', 64),
    'quality_assessment_ids', jsonb_build_array('d4000000-0000-4000-8000-000000000001'),
    'observed_at', pg_temp.utc_milliseconds(date_trunc('milliseconds', now())),
    'measurement_healthy', true,
    'tracking_definition_unchanged', true,
    'guardrail_healthy', true,
    'evidence_source', 'FIRST_PARTY_MEASUREMENT',
    'simulated', false,
    'attribution_is_incrementality', false
  ) as body
) fixture;
select is(
  public.record_paid_ads_canary_monitoring_snapshot(
    'dc000000-0000-4000-8000-000000000001',
    'dd000000-0000-4000-8000-000000000001',
    (select receipt from monitor_spend_receipt),
    (select evidence from monitor_health)
  ) ->> 'stop_required',
  'false',
  'healthy first-party monitoring keeps the bounded canary running'
);

reset role;
insert into public.measurement_snapshots (
  id, tenant_id, business_id, window_from, window_to, revision, effective_at,
  replaces_snapshot_id,
  behavioral_events, financial_entries, definition_refs, identity_refs,
  attribution_refs, event_definition_refs, identity_definition_refs,
  watermark_refs, coverage_refs, quality_assessment_id, comparability,
  content_hash, created_by
) select
  'd5000000-0000-4000-8000-000000000002',
  original.tenant_id, original.business_id, original.window_from, original.window_to,
  2, date_trunc('milliseconds', now()), original.id,
  original.behavioral_events, original.financial_entries,
  original.definition_refs, original.identity_refs, original.attribution_refs,
  original.event_definition_refs, original.identity_definition_refs,
  original.watermark_refs, original.coverage_refs, original.quality_assessment_id,
  original.comparability, repeat('f', 64),
  'd1000000-0000-4000-8000-000000000001'
from public.measurement_snapshots original
where original.id = 'd5000000-0000-4000-8000-000000000001';

insert into public.measurement_snapshot_records (
  tenant_id, business_id, snapshot_id, record_kind, record_id,
  record_version, record_hash, record_order
)
select tenant_id, business_id, 'd5000000-0000-4000-8000-000000000002',
  record_kind, record_id, record_version, record_hash, record_order
from public.measurement_snapshot_records
where snapshot_id = 'd5000000-0000-4000-8000-000000000001';
set local role service_role;
create temporary table unpinned_monitor_tree_receipt as
select pg_temp.claim_and_complete(
  'READ_EXACT_TREE',
  'monitor-tree:dd000000-0000-4000-8000-000000000002',
  'READ_ONLY',
  jsonb_build_object(
    'campaign', jsonb_build_object(
      'provider_object_id', '91001', 'configured_status', 'ACTIVE', 'effective_status', 'ACTIVE'
    ),
    'ad_set', jsonb_build_object(
      'provider_object_id', '92001', 'configured_status', 'ACTIVE', 'effective_status', 'ACTIVE'
    ),
    'ads', jsonb_build_array(
      jsonb_build_object('provider_object_id', '93001', 'configured_status', 'ACTIVE', 'effective_status', 'ACTIVE'),
      jsonb_build_object('provider_object_id', '93002', 'configured_status', 'ACTIVE', 'effective_status', 'ACTIVE')
    ),
    'hierarchy_verified', true,
    'immutable_fields_verified', true
  )
) as receipt;
create temporary table unpinned_monitor_spend_receipt as
select pg_temp.claim_and_complete(
  'READ_STATUS_AND_SPEND',
  'monitor:dd000000-0000-4000-8000-000000000002',
  'READ_ONLY',
  jsonb_build_object(
    'campaign_id', '91001', 'account_currency', 'RON',
    'configured_status', 'ACTIVE', 'effective_status', 'ACTIVE',
    'spend_minor', '100', 'attribution_is_incrementality', false,
    'campaign_payload_hash', pg_temp.jsonb_sha256(
      (select package -> 'campaign' from canary_package_fixture)
    )
  )
) as receipt;
create temporary table unpinned_monitor_health as
select body || jsonb_build_object('assessment_hash', pg_temp.jsonb_sha256(body)) as evidence
from (
  select jsonb_build_object(
    'schema_version', 'paid-ads-canary-measurement-health.v0.1',
    'tenant_id', 'd2000000-0000-4000-8000-000000000001',
    'business_id', 'd3000000-0000-4000-8000-000000000001',
    'canary_id', 'da000000-0000-4000-8000-000000000001',
    'run_id', 'dc000000-0000-4000-8000-000000000001',
    'measurement_snapshot_id', 'd5000000-0000-4000-8000-000000000002',
    'measurement_snapshot_hash', repeat('f', 64),
    'quality_assessment_ids', jsonb_build_array('d4000000-0000-4000-8000-000000000001'),
    'observed_at', pg_temp.utc_milliseconds(date_trunc('milliseconds', now())),
    'measurement_healthy', true,
    'tracking_definition_unchanged', true,
    'guardrail_healthy', true,
    'evidence_source', 'FIRST_PARTY_MEASUREMENT',
    'simulated', false,
    'attribution_is_incrementality', false
  ) as body
) fixture;
select is(
  public.record_paid_ads_canary_monitoring_snapshot(
    'dc000000-0000-4000-8000-000000000001',
    'dd000000-0000-4000-8000-000000000002',
    (select receipt from unpinned_monitor_spend_receipt),
    (select evidence from unpinned_monitor_health)
  ) ->> 'stop_required',
  'false',
  'continuous monitoring accepts a fresh safe revision with unchanged definitions'
);
reset role;
select ok(
  (select count(*) = 2
      and bool_and(not attribution_is_incrementality)
      and bool_and(stop_reason_codes = array[]::text[])
   from public.paid_ads_canary_monitoring_snapshots
   where run_id = 'dc000000-0000-4000-8000-000000000001'),
  'monitoring persists one non-incrementality snapshot with no stop reason'
);
set local role service_role;
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select public.revoke_paid_ads_canary_creative_review(
  'da100000-0000-4000-8000-000000000001',
  (select creative_review_hash from public.paid_ads_canary_creative_reviews where creative_review_id = 'da100000-0000-4000-8000-000000000001'),
  'REVOKE META CREATIVE REVIEW ' || left((select creative_review_hash from public.paid_ads_canary_creative_reviews where creative_review_id = 'da100000-0000-4000-8000-000000000001'), 12),
  'Owner revokes the synthetic creative while the canary is running.',
  'df000000-0000-4000-8000-000000000009'
);
select is(
  (select state::text from public.paid_ads_canary_creative_reviews where creative_review_id = 'da100000-0000-4000-8000-000000000001'),
  'REVOKED',
  'active creative review revocation is durable and exact-hash confirmed'
);
select ok(
  (select state = 'STOP_REQUESTED'
      and stopped_at is null
      and stop_reason_codes = array['CREATIVE_REVIEW_REVOKED']::text[]
   from public.paid_ads_canaries
   where id = 'da000000-0000-4000-8000-000000000001'),
  'review revocation requests a stop without falsely claiming provider pause'
);
select is(
  public.request_paid_ads_canary_stop(
    'dc000000-0000-4000-8000-000000000001',
    array['CREATIVE_REVIEW_REVOKED'],
    'df000000-0000-4000-8000-000000000010'
  )::text,
  'STOP_REQUESTED',
  'an exact manual stop request is accepted while containment is pending'
);
select is(
  public.request_paid_ads_canary_stop(
    'dc000000-0000-4000-8000-000000000001',
    array['CREATIVE_REVIEW_REVOKED'],
    'df000000-0000-4000-8000-000000000010'
  )::text,
  'STOP_REQUESTED',
  'retrying the exact manual stop request returns the existing state'
);
select is(
  (
    select count(*)::integer
    from public.audit_logs audit
    where audit.action = 'paid_ads_canary.safety_stop_requested'
      and audit.entity_id = 'da000000-0000-4000-8000-000000000001'
      and audit.request_id = 'df000000-0000-4000-8000-000000000010'
  ),
  1,
  'an idempotent stop retry creates one durable audit and outbox event'
);
reset role;
select ok(
  not exists (
    select 1 from paid_ads_canary_private.provider_operations
    where run_id = 'dc000000-0000-4000-8000-000000000001'
      and kind = 'PAUSE_CAMPAIGN'
      and state = 'SUCCEEDED'
  ),
  'STOP_REQUESTED remains unverified until an exact provider pause succeeds'
);
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
create temporary table pause_receipt as
select pg_temp.claim_and_complete(
  'PAUSE_CAMPAIGN',
  'pause-campaign:df000000-0000-4000-8000-000000000009',
  'EMERGENCY_STOP',
  jsonb_build_object(
    'object_type', 'CAMPAIGN', 'provider_object_id', '91001',
    'parent_object_id', null, 'configured_status', 'PAUSED', 'effective_status', 'PAUSED'
  )
) as receipt;
create temporary table pause_verification_receipt as
select pg_temp.claim_and_complete(
  'VERIFY_CAMPAIGN_PAUSED',
  'verify-pause:df000000-0000-4000-8000-000000000009',
  'EMERGENCY_STOP',
  jsonb_build_object(
    'campaign_id', '91001', 'account_currency', 'RON',
    'configured_status', 'PAUSED', 'effective_status', 'PAUSED',
    'spend_minor', '100', 'attribution_is_incrementality', false,
    'campaign_payload_hash', pg_temp.jsonb_sha256(
      (select package -> 'campaign' from canary_package_fixture)
    )
  )
) as receipt;
select is(
  public.confirm_paid_ads_canary_stopped(
    'dc000000-0000-4000-8000-000000000001',
    '91001',
    (select receipt ->> 'receipt_hash' from pause_receipt),
    (select receipt ->> 'receipt_hash' from pause_verification_receipt)
  )::text,
  'STOPPED_VERIFIED',
  'STOPPED_VERIFIED requires exact campaign pause plus read-after-write evidence'
);
reset role;
select ok(
  not exists (
    select 1 from public.paid_ads_canary_spend_reservations
    where run_id = 'dc000000-0000-4000-8000-000000000001'
      and state <> 'RELEASED'
  ),
  'verified stop releases every reserved business-day spend slot'
);
select is(
  (
    select last_spend_minor
    from public.paid_ads_canary_runs
    where id = 'dc000000-0000-4000-8000-000000000001'
  ),
  100::bigint,
  'verified historical provider spend remains recorded after reservations release'
);

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select public.approve_paid_ads_canary(
  'da010000-0000-4000-8000-000000000001',
  'db010000-0000-4000-8000-000000000001',
  (select package ->> 'package_hash' from second_canary_package_fixture),
  date_trunc('milliseconds', now() + interval '2 days'),
  'APPROVE META CANARY ' || left(
    (select package ->> 'package_hash' from second_canary_package_fixture), 12
  ),
  'Owner approves the exact second synthetic package for ceiling verification.',
  'db110000-0000-4000-8000-000000000001',
  'df010000-0000-4000-8000-000000000003'
);
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select throws_ok(
  $$select public.prepare_paid_ads_canary_run(
    'da010000-0000-4000-8000-000000000001',
    'db010000-0000-4000-8000-000000000001',
    'dc010000-0000-4000-8000-000000000001',
    'df010000-0000-4000-8000-000000000004'
  )$$,
  '23514',
  'The atomic experiment budget reservation would exceed its ceiling.',
  'a stopped canary cannot reset the immutable Ledger experiment spend ceiling'
);
reset role;
select ok(
  (select count(*) >= 20 from public.paid_ads_canary_events where canary_id = 'da000000-0000-4000-8000-000000000001')
  and (select count(*) >= 20 from paid_ads_canary_private.outbox where canary_id = 'da000000-0000-4000-8000-000000000001'),
  'lifecycle transitions produce a matching durable audit and outbox trail'
);

insert into public.measurement_financial_entries (
  id, tenant_id, business_id, entry_kind, amount_minor, currency,
  occurred_at, received_at, source_provider, source_identity,
  source_record_id, canonical_idempotency_key, input_hash, lineage_kind,
  lineage_target_id, lineage_reason, created_by
) values (
  'd4400000-0000-4000-8000-000000000002',
  'd2000000-0000-4000-8000-000000000001',
  'd3000000-0000-4000-8000-000000000001',
  'REFUND', 1000, 'RON', now() - interval '1 hour', now(),
  'STRIPE', 'canary-stripe', 'refund-after-snapshot', 'refund-after-snapshot',
  repeat('c', 64), 'REFUND', 'd4400000-0000-4000-8000-000000000001',
  'Synthetic late refund invalidates the prior economic snapshot.',
  'd1000000-0000-4000-8000-000000000001'
);
select ok(
  not paid_ads_canary_private.measurement_snapshot_has_safe_canary_grain(
    'd5000000-0000-4000-8000-000000000002',
    'd2000000-0000-4000-8000-000000000001',
    'd3000000-0000-4000-8000-000000000001'
  ),
  'a linked refund arriving after a snapshot invalidates its net-economics authority'
);

reset role;
select * from finish();
rollback;
