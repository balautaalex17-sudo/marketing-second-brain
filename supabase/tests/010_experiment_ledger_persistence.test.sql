begin;

-- Fictional rollback-only fixtures. The plan is checked by a deterministic
-- Vitest contract so source drift fails before any hosted execution.
select plan(142);

select set_config('request.jwt.claim.role', 'service_role', true);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data
)
values
  ('81000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ledger-owner@example.test', 'not-used', now(), '{}', '{}'),
  ('81000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ledger-admin@example.test', 'not-used', now(), '{}', '{}'),
  ('81000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ledger-editor@example.test', 'not-used', now(), '{}', '{}'),
  ('81000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ledger-viewer@example.test', 'not-used', now(), '{}', '{}'),
  ('81000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ledger-other-business@example.test', 'not-used', now(), '{}', '{}'),
  ('81000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ledger-other-tenant@example.test', 'not-used', now(), '{}', '{}');

insert into public.tenants (id, name, slug, created_by)
values
  ('82000000-0000-0000-0000-000000000001', 'Ledger Tenant A', 'ledger-tenant-a', '81000000-0000-0000-0000-000000000001'),
  ('82000000-0000-0000-0000-000000000002', 'Ledger Tenant B', 'ledger-tenant-b', '81000000-0000-0000-0000-000000000006');

insert into public.tenant_memberships (tenant_id, user_id, role)
values
  ('82000000-0000-0000-0000-000000000001', '81000000-0000-0000-0000-000000000001', 'owner'),
  ('82000000-0000-0000-0000-000000000001', '81000000-0000-0000-0000-000000000002', 'admin'),
  ('82000000-0000-0000-0000-000000000001', '81000000-0000-0000-0000-000000000003', 'editor'),
  ('82000000-0000-0000-0000-000000000001', '81000000-0000-0000-0000-000000000004', 'viewer'),
  ('82000000-0000-0000-0000-000000000001', '81000000-0000-0000-0000-000000000005', 'owner'),
  ('82000000-0000-0000-0000-000000000002', '81000000-0000-0000-0000-000000000006', 'owner');

insert into public.businesses (id, tenant_id, name, slug, created_by)
values
  ('83000000-0000-0000-0000-000000000001', '82000000-0000-0000-0000-000000000001', 'Ledger Business A', 'ledger-business-a', '81000000-0000-0000-0000-000000000001'),
  ('83000000-0000-0000-0000-000000000002', '82000000-0000-0000-0000-000000000001', 'Ledger Business B', 'ledger-business-b', '81000000-0000-0000-0000-000000000005'),
  ('83000000-0000-0000-0000-000000000003', '82000000-0000-0000-0000-000000000002', 'Ledger Business C', 'ledger-business-c', '81000000-0000-0000-0000-000000000006'),
  ('83000000-0000-0000-0000-000000000004', '82000000-0000-0000-0000-000000000001', 'Ledger Erasure Business', 'ledger-erasure-business', '81000000-0000-0000-0000-000000000001');

insert into public.business_memberships (tenant_id, business_id, user_id, role)
values
  ('82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000001', '81000000-0000-0000-0000-000000000002', 'admin'),
  ('82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000001', '81000000-0000-0000-0000-000000000003', 'editor'),
  ('82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000001', '81000000-0000-0000-0000-000000000004', 'viewer'),
  ('82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000004', '81000000-0000-0000-0000-000000000001', 'owner')
on conflict do nothing;

create function pg_temp.ledger_definition(
  p_experiment_id uuid,
  p_tenant_id uuid,
  p_business_id uuid
)
returns jsonb
language sql
as $$
  select jsonb_build_object(
    'schema_version', 'experiment-ledger.v0.1',
    'experiment_id', p_experiment_id,
    'tenant_id', p_tenant_id,
    'business_id', p_business_id,
    'created_at', '2026-08-20T08:00:00.000Z',
    'privacy_classification', 'TENANT_PRIVATE',
    'diagnosis_reference', jsonb_build_object(
      'diagnosis_id', 'diagnosis:fixture',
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
      'quality_assessment_ids', jsonb_build_array('quality:ledger:v1')
    ),
    'hypothesis', jsonb_build_object(
      'hypothesis_id', 'hypothesis:fixture',
      'statement', 'A smaller change may improve conversion.',
      'mechanism', 'The change may reduce friction.',
      'predicted_direction', 'INCREASE',
      'falsification_condition', 'Conversion does not improve.',
      'rationale_evidence_refs', jsonb_build_array('diagnosis:fixture'),
      'pretest_confidence', jsonb_build_object('value', 0.6, 'basis', 'Synthetic fixture.')
    ),
    'design', jsonb_build_object(
      'method', 'RANDOMIZED_CONTROLLED',
      'comparison', 'CONCURRENT_CONTROL',
      'intervention', jsonb_build_object(
        'intervention_id', 'intervention:fixture',
        'intervention_type', 'PRODUCT_FLOW_VARIATION',
        'description', 'Use the synthetic bounded treatment.',
        'version', 'fixture-v1',
        'changed_variables', jsonb_build_array('fixture_variable'),
        'execution_mode', 'OFFLINE_CONTRACT_ONLY'
      ),
      'variants', jsonb_build_array(
        jsonb_build_object('variant_id', 'control', 'role', 'CONTROL', 'label', 'Control', 'intervention_ids', '[]'::jsonb, 'allocation', 0.5),
        jsonb_build_object('variant_id', 'treatment', 'role', 'TREATMENT', 'label', 'Treatment', 'intervention_ids', jsonb_build_array('intervention:fixture'), 'allocation', 0.5)
      ),
      'assignment', jsonb_build_object(
        'method', 'RANDOM',
        'unit', 'customer_id',
        'randomization_salt_hash', repeat('7', 64),
        'allocation_by_variant', jsonb_build_object('control', 0.5, 'treatment', 0.5),
        'stratification_keys', '[]'::jsonb
      ),
      'exposure', jsonb_build_object(
        'population', 'Synthetic customers in this business only.',
        'exposure_unit', 'customer',
        'minimum_exposure', 10,
        'maximum_exposure', 1000,
        'planned_start_at', '2026-09-01T00:00:00.000Z',
        'planned_end_at', '2026-09-15T00:00:00.000Z',
        'eligibility_conditions', jsonb_build_array('Synthetic eligibility'),
        'exclusion_conditions', '[]'::jsonb,
        'action_authorized', false
      )
    ),
    'budget', jsonb_build_object(
      'currency', 'EUR',
      'total_cap_minor', 10000,
      'daily_cap_minor', 1000,
      'approval_reference_id', 'approval:budget:fixture',
      'spend_authorized', false
    ),
    'primary_metric', jsonb_build_object(
      'metric_key', 'conversion_rate',
      'definition_version', 1,
      'unit', 'ratio',
      'observation_window', 'Seven days.',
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
      'description', 'Stop when tracking fails.'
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
      'snapshot_id', 'measurement:snapshot:fixture:v1',
      'content_hash', repeat('5', 64),
      'metric_definition_versions', jsonb_build_object(
        'conversion_rate', 1,
        'retention_28d', 1,
        'contribution_margin', 1
      ),
      'quality_assessment_ids', jsonb_build_array('quality:ledger:v1')
    )
  );
$$;

create function pg_temp.ledger_lesson(
  p_experiment_id uuid,
  p_analysis_id uuid,
  p_lesson_id uuid,
  p_business_id uuid default '83000000-0000-0000-0000-000000000001'
)
returns jsonb
language sql
as $$
  select jsonb_build_object(
    'schema_version', 'experiment-ledger.v0.1',
    'lesson_candidate_id', p_lesson_id,
    'state', 'OBSERVATION',
    'tenant_id', '82000000-0000-0000-0000-000000000001',
    'business_id', p_business_id,
    'statement', 'Within this business and the recorded conditions, the bounded treatment was associated with the observed conversion outcome; no causal effect is automatically asserted.',
    'applicable_conditions', jsonb_build_array('This business', 'Pinned fixture versions'),
    'excluded_conditions', jsonb_build_array('Other businesses'),
    'experiment_ids', jsonb_build_array(p_experiment_id),
    'analysis_ids', jsonb_build_array(p_analysis_id),
    'causal_status', 'RANDOMIZED_EXPERIMENT',
    'created_at', '2026-08-27T00:00:00.000Z',
    'updated_at', '2026-08-27T00:00:00.000Z'
  );
$$;

create function pg_temp.ledger_future_lesson(
  p_experiment_id uuid,
  p_analysis_id uuid,
  p_lesson_id uuid
)
returns jsonb
language sql
as $$
  select jsonb_set(
    jsonb_set(
      pg_temp.ledger_lesson(p_experiment_id, p_analysis_id, p_lesson_id),
      '{created_at}',
      to_jsonb((now() + interval '1 day')::text)
    ),
    '{updated_at}',
    to_jsonb((now() + interval '1 day')::text)
  );
$$;

create function pg_temp.ledger_result(
  p_experiment_id uuid,
  p_result_id uuid,
  p_submission_key text,
  p_business_id uuid default '83000000-0000-0000-0000-000000000001'
)
returns jsonb
language sql
as $$
  select jsonb_build_object(
    'schema_version', 'experiment-ledger.v0.1',
    'result_id', p_result_id,
    'submission_key', p_submission_key,
    'experiment_id', p_experiment_id,
    'tenant_id', '82000000-0000-0000-0000-000000000001',
    'business_id', p_business_id,
    'submitted_at', '2026-08-26T00:00:00.000Z',
    'context_pins', jsonb_build_object(
      'product_context_hash', repeat('1', 64),
      'product_memory_snapshot_hash', repeat('2', 64),
      'professional_release_hash', repeat('3', 64),
      'route_plan_hash', repeat('4', 64),
      'measurement_snapshot_hash', repeat('5', 64),
      'diagnosis_hash', repeat('6', 64),
      'metric_definition_versions', jsonb_build_object('conversion_rate', 1, 'retention_28d', 1, 'contribution_margin', 1),
      'quality_assessment_ids', jsonb_build_array('quality:ledger:v1')
    ),
    'measurement_snapshot', jsonb_build_object(
      'snapshot_id', 'measurement:snapshot:fixture:v1',
      'content_hash', repeat('5', 64),
      'metric_definition_versions', jsonb_build_object('conversion_rate', 1, 'retention_28d', 1, 'contribution_margin', 1),
      'quality_assessment_ids', jsonb_build_array('quality:ledger:v1')
    ),
    'evidence_source', 'FIRST_PARTY_MEASUREMENT',
    'simulated', false,
    'tracking_status', 'PASS',
    'assignment_integrity', 'PASS',
    'exposure_integrity', 'PASS',
    'metric_definition_comparability', 'MATCHED',
    'observed_metric_definition_versions', jsonb_build_object('conversion_rate', 1, 'retention_28d', 1, 'contribution_margin', 1),
    'sample', jsonb_build_object('assigned', 100, 'exposed', 100, 'analyzed', 100),
    'primary_metric', jsonb_build_object(
      'metric_key', 'conversion_rate', 'definition_version', 1, 'status', 'OBSERVED',
      'control_value', 0.3, 'treatment_value', 0.4, 'absolute_effect', 0.1,
      'confidence_interval', jsonb_build_array(0.05, 0.15), 'sample_size', 100
    ),
    'guardrail_metrics', jsonb_build_array(jsonb_build_object(
      'metric_key', 'retention_28d', 'definition_version', 1, 'status', 'PASSED',
      'observed_value', 0.5, 'notes', 'Synthetic guardrail passed.'
    )),
    'commercial_effect', jsonb_build_object(
      'metric_key', 'contribution_margin', 'definition_version', 1,
      'reporting_currency', 'EUR', 'incremental_revenue_minor', 1000,
      'contribution_margin_delta_minor', 500, 'costs_complete', true
    ),
    'early_stop', jsonb_build_object('stopped_early', false),
    'protocol_deviations', '[]'::jsonb,
    'confounders', '[]'::jsonb,
    'result_hash', repeat('8', 64)
  );
$$;

create function pg_temp.ledger_analysis(
  p_experiment_id uuid,
  p_result_id uuid,
  p_analysis_id uuid,
  p_lesson jsonb
)
returns jsonb
language sql
as $$
  select jsonb_build_object(
    'schema_version', 'experiment-ledger.v0.1',
    'analysis_id', p_analysis_id,
    'experiment_id', p_experiment_id,
    'result_id', p_result_id,
    'analyzed_at', '2026-08-27T00:00:00.000Z',
    'analysis_validity', 'VALID',
    'causal_status', 'RANDOMIZED_EXPERIMENT',
    'causal_effect_claimed', false,
    'causal_effect_claim_reason', 'Evidence classification is not an automatic causal claim.',
    'limitations', jsonb_build_array('Business-local synthetic evidence only.'),
    'guardrail_status', 'PASS',
    'commercial_effect', jsonb_build_object(
      'status', 'POSITIVE', 'metric_key', 'contribution_margin', 'definition_version', 1,
      'reporting_currency', 'EUR', 'incremental_revenue_minor', 1000,
      'contribution_margin_delta_minor', 500, 'costs_complete', true,
      'causal_commercial_effect_claimed', false
    ),
    'lesson_candidate', p_lesson,
    'next_decision', jsonb_build_object(
      'decision', 'REVIEW_FOR_BOUNDED_SCALE',
      'rationale_codes', jsonb_build_array('VALID_DESIGN_REQUIRES_HUMAN_REVIEW'),
      'advisory_only', true,
      'action_authorized', false
    ),
    'analysis_hash', repeat('9', 64)
  );
$$;

create function pg_temp.record_ledger_fixture(
  p_result jsonb,
  p_analysis jsonb,
  p_lesson jsonb
)
returns jsonb
language sql
as $$
  select public.record_experiment_ledger_result_and_analysis(
    p_result,
    repeat('8', 64),
    p_analysis,
    repeat('9', 64),
    p_lesson,
    repeat('a', 64)
  );
$$;

-- RLS and least-privilege shape.
select ok((select relrowsecurity from pg_class where oid = 'public.experiment_ledger_experiments'::regclass), 'experiments have RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.experiment_ledger_transitions'::regclass), 'transitions have RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.experiment_ledger_results'::regclass), 'results have RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.experiment_ledger_analyses'::regclass), 'analyses have RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.experiment_ledger_lessons'::regclass), 'lessons have RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.experiment_ledger_lesson_transitions'::regclass), 'lesson transitions have RLS');
select ok(not has_table_privilege('authenticated', 'public.experiment_ledger_experiments', 'INSERT'), 'authenticated clients cannot insert definitions directly');
select ok(not has_table_privilege('service_role', 'public.experiment_ledger_results', 'INSERT'), 'service role cannot insert results directly');
select ok(
  (
    select count(*)::integer
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'experiment_ledger_experiments',
        'experiment_ledger_transitions',
        'experiment_ledger_results',
        'experiment_ledger_analyses',
        'experiment_ledger_lessons',
        'experiment_ledger_lesson_transitions'
      )
      and policyname like 'experiment_ledger_%_deny_direct_writes'
      and cmd = 'ALL'
      and qual ~ 'false'
      and with_check ~ 'false'
  ) = 6,
  'every Ledger table has an explicit deny-all direct-write RLS policy'
);
select ok(
  (
    select count(*)::integer
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'experiment_ledger_experiments',
        'experiment_ledger_transitions',
        'experiment_ledger_results',
        'experiment_ledger_analyses',
        'experiment_ledger_lessons',
        'experiment_ledger_lesson_transitions'
      )
      and policyname like 'experiment_ledger_%_deny_direct_writes'
      and roles = array['public']::name[]
  ) = 6,
  'deny-write Ledger policies apply to every database role with a table grant'
);
select ok(
  (select count(*)::integer from pg_policies where schemaname = 'public' and tablename = 'experiment_ledger_experiments' and policyname = 'experiment_ledger_experiments_deny_direct_writes') = 1,
  'experiment definitions have a deny-write RLS policy'
);
select ok(
  (select count(*)::integer from pg_policies where schemaname = 'public' and tablename = 'experiment_ledger_results' and policyname = 'experiment_ledger_results_deny_direct_writes') = 1,
  'experiment results have a deny-write RLS policy'
);
select ok(
  (select count(*)::integer from pg_policies where schemaname = 'public' and tablename = 'experiment_ledger_lessons' and policyname = 'experiment_ledger_lessons_deny_direct_writes') = 1,
  'experiment lessons have a deny-write RLS policy'
);
select ok(
  (select count(*)::integer from pg_policies where schemaname = 'public' and tablename = 'experiment_ledger_lesson_transitions' and policyname = 'experiment_ledger_lesson_transitions_deny_direct_writes') = 1,
  'lesson transitions have a deny-write RLS policy'
);
select ok(has_function_privilege('authenticated', 'public.create_experiment_ledger_experiment(jsonb,text)', 'EXECUTE'), 'authenticated callers receive the narrow create RPC');
select ok(not has_function_privilege('authenticated', 'public.experiment_ledger_guard_projection()', 'EXECUTE'), 'projection guard is not client callable');
select is(
  (
    select count(*)::integer
    from pg_indexes
    where schemaname = 'public'
      and indexname in (
        'experiment_ledger_experiments_created_by_idx',
        'experiment_ledger_transitions_actor_user_idx',
        'experiment_ledger_results_submitted_by_idx',
        'experiment_ledger_analyses_analyzed_by_idx',
        'experiment_ledger_lessons_created_by_idx',
        'experiment_ledger_lesson_transitions_reviewer_user_idx'
      )
  ),
  6,
  'every Experiment Ledger auth.users foreign key has a supporting index'
);
select ok(
  position('for share;' in lower(pg_get_functiondef('public.create_experiment_ledger_experiment(jsonb,text)'::regprocedure)))
    < position('for update;' in lower(pg_get_functiondef('public.create_experiment_ledger_experiment(jsonb,text)'::regprocedure))),
  'create locks the business before the experiment projection'
);
select ok(
  position('for share;' in lower(pg_get_functiondef('public.transition_experiment_ledger_experiment(uuid,uuid,public.experiment_ledger_state,public.experiment_ledger_state,timestamptz,text,jsonb)'::regprocedure)))
    < position('for update;' in lower(pg_get_functiondef('public.transition_experiment_ledger_experiment(uuid,uuid,public.experiment_ledger_state,public.experiment_ledger_state,timestamptz,text,jsonb)'::regprocedure))),
  'transition locks the business before the experiment projection'
);
select ok(
  position('for share;' in lower(pg_get_functiondef('public.record_experiment_ledger_result_and_analysis(jsonb,text,jsonb,text,jsonb,text)'::regprocedure)))
    < position('for update;' in lower(pg_get_functiondef('public.record_experiment_ledger_result_and_analysis(jsonb,text,jsonb,text,jsonb,text)'::regprocedure))),
  'result recording locks the business before the experiment projection'
);
select ok(
  position('for share;' in lower(pg_get_functiondef('public.promote_experiment_ledger_lesson(uuid,uuid,public.experiment_ledger_lesson_state,public.experiment_ledger_lesson_state,timestamptz,text,uuid[],uuid[])'::regprocedure)))
    < position('for update;' in lower(pg_get_functiondef('public.promote_experiment_ledger_lesson(uuid,uuid,public.experiment_ledger_lesson_state,public.experiment_ledger_lesson_state,timestamptz,text,uuid[],uuid[])'::regprocedure))),
  'lesson promotion locks the business before the lesson projection'
);
select ok(
  public.experiment_ledger_transition_evidence_is_safe('{}'::jsonb),
  'transition evidence accepts the empty strict object because every contract key is optional'
);
select ok(
  public.experiment_ledger_transition_evidence_is_safe('{"approval_id":"approval:fixture"}'::jsonb),
  'transition evidence accepts a valid optional subset'
);
select ok(
  not public.experiment_ledger_transition_evidence_is_safe('{"unexpected":"field"}'::jsonb),
  'transition evidence rejects unexpected fields directly in the helper'
);
select ok(
  not public.experiment_ledger_transition_evidence_is_safe('{"result_id":"not-a-uuid"}'::jsonb),
  'transition evidence rejects malformed UUIDs directly in the helper'
);
select ok(
  not public.experiment_ledger_transition_evidence_is_safe('{"result_hash":"not-a-hash"}'::jsonb),
  'transition evidence rejects malformed hashes directly in the helper'
);
select ok(
  not public.experiment_ledger_transition_evidence_is_safe(
    jsonb_build_object('approval_id', repeat('a', 201))
  ),
  'transition evidence rejects identifiers beyond the stable-ID bound'
);
select ok(
  not public.experiment_ledger_initial_lesson_is_safe(
    pg_temp.ledger_lesson(
      '84000000-0000-0000-0000-000000000001',
      '87000000-0000-0000-0000-000000000001',
      '88000000-0000-0000-0000-000000000001'
    ) - 'lesson_candidate_id'
  ),
  'initial lesson helper rejects a missing lesson_candidate_id'
);
select ok(
  not public.experiment_ledger_initial_lesson_is_safe(
    pg_temp.ledger_lesson(
      '84000000-0000-0000-0000-000000000001',
      '87000000-0000-0000-0000-000000000001',
      '88000000-0000-0000-0000-000000000001'
    ) - 'tenant_id'
  ),
  'initial lesson helper rejects a missing tenant_id'
);
select ok(
  not public.experiment_ledger_initial_lesson_is_safe(
    pg_temp.ledger_lesson(
      '84000000-0000-0000-0000-000000000001',
      '87000000-0000-0000-0000-000000000001',
      '88000000-0000-0000-0000-000000000001'
    ) - 'business_id'
  ),
  'initial lesson helper rejects a missing business_id'
);

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '81000000-0000-0000-0000-000000000003', true);

select is(
  public.create_experiment_ledger_experiment(
    pg_temp.ledger_definition('84000000-0000-0000-0000-000000000001', '82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000001'),
    repeat('a', 64)
  ),
  '84000000-0000-0000-0000-000000000001'::uuid,
  'editor can create a business-scoped immutable experiment'
);
select is(
  public.create_experiment_ledger_experiment(
    pg_temp.ledger_definition('84000000-0000-0000-0000-000000000001', '82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000001'),
    repeat('a', 64)
  ),
  '84000000-0000-0000-0000-000000000001'::uuid,
  'exact experiment retry is idempotent'
);
select throws_ok(
  $$select public.create_experiment_ledger_experiment(jsonb_set(pg_temp.ledger_definition('84100000-0000-0000-0000-000000000001', '82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000001'), '{design,method}', '"UNSAFE_RANDOMIZED"'::jsonb), repeat('1',64))$$,
  '22023', null, 'direct create rejects an unknown design method'
);
select throws_ok(
  $$select public.create_experiment_ledger_experiment(jsonb_set(pg_temp.ledger_definition('84100000-0000-0000-0000-000000000002', '82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000001'), '{design,assignment,method}', '"RULE_BASED"'::jsonb), repeat('2',64))$$,
  '22023', null, 'direct create rejects an RCT without random assignment'
);
select throws_ok(
  $$select public.create_experiment_ledger_experiment(jsonb_set(pg_temp.ledger_definition('84100000-0000-0000-0000-000000000003', '82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000001'), '{design,variants,1,role}', '"CONTROL"'::jsonb), repeat('3',64))$$,
  '22023', null, 'direct create rejects an RCT without control and treatment roles'
);
select throws_ok(
  $$select public.create_experiment_ledger_experiment(jsonb_set(pg_temp.ledger_definition('84100000-0000-0000-0000-000000000004', '82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000001'), '{design,exposure,exposure_unit}', '""'::jsonb), repeat('4',64))$$,
  '22023', null, 'direct create rejects an invalid exposure unit'
);
select throws_ok(
  $$select public.create_experiment_ledger_experiment(jsonb_set(pg_temp.ledger_definition('84100000-0000-0000-0000-000000000005', '82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000001'), '{budget,total_cap_minor}', '-1'::jsonb), repeat('5',64))$$,
  '22023', null, 'direct create rejects a negative budget cap'
);
select throws_ok(
  $$select public.create_experiment_ledger_experiment(jsonb_set(jsonb_set(pg_temp.ledger_definition('84100000-0000-0000-0000-000000000006', '82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000001'), '{budget,currency}', '"EURO"'::jsonb), '{budget,daily_cap_minor}', '20000'::jsonb), repeat('6',64))$$,
  '22023', null, 'direct create rejects invalid currency and incoherent budget caps'
);
select throws_ok(
  $$select public.create_experiment_ledger_experiment(jsonb_set(pg_temp.ledger_definition('84100000-0000-0000-0000-000000000007', '82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000001'), '{primary_metric,definition_version}', '2'::jsonb), repeat('7',64))$$,
  '22023', null, 'direct create rejects a primary metric version that is not pinned'
);
select throws_ok(
  $$with definition as (select pg_temp.ledger_definition('84100000-0000-0000-0000-000000000008', '82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000001') payload) select public.create_experiment_ledger_experiment(jsonb_set(payload, '{guardrail_metrics}', (payload -> 'guardrail_metrics') || (payload -> 'guardrail_metrics')), repeat('8',64)) from definition$$,
  '22023', null, 'direct create rejects duplicate guardrail metrics'
);
select throws_ok(
  $$select public.create_experiment_ledger_experiment(jsonb_set(pg_temp.ledger_definition('84100000-0000-0000-0000-000000000009', '82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000001'), '{guardrail_metrics,0,definition_version}', '2'::jsonb), repeat('9',64))$$,
  '22023', null, 'direct create rejects a guardrail metric version that is not pinned'
);
select throws_ok(
  $$with definition as (select pg_temp.ledger_definition('84100000-0000-0000-0000-000000000010', '82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000001') payload) select public.create_experiment_ledger_experiment(jsonb_set(payload, '{stop_conditions}', (payload -> 'stop_conditions') || (payload -> 'stop_conditions')), repeat('a',64)) from definition$$,
  '22023', null, 'direct create rejects duplicate stop condition IDs'
);
select throws_ok(
  $$select public.create_experiment_ledger_experiment(jsonb_set(pg_temp.ledger_definition('84100000-0000-0000-0000-000000000011', '82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000001'), '{analysis_plan,confidence_level}', '1'::jsonb), repeat('b',64))$$,
  '22023', null, 'direct create rejects an invalid analysis plan'
);
select throws_ok(
  $$select public.create_experiment_ledger_experiment(jsonb_set(jsonb_set(pg_temp.ledger_definition('84100000-0000-0000-0000-000000000012', '82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000001'), '{design,exposure,action_authorized}', 'true'::jsonb), '{budget,spend_authorized}', 'true'::jsonb), repeat('c',64))$$,
  '22023', null, 'direct create rejects action and spend authority'
);
select throws_ok(
  $$select public.create_experiment_ledger_experiment(jsonb_set(pg_temp.ledger_definition('84100000-0000-0000-0000-000000000016', '82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000001'), '{design,exposure,action_authorized}', '"false"'::jsonb), repeat('1',64))$$,
  '22023', null, 'direct create rejects string false for action_authorized'
);
select throws_ok(
  $$select public.create_experiment_ledger_experiment(jsonb_set(pg_temp.ledger_definition('84100000-0000-0000-0000-000000000017', '82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000001'), '{budget,spend_authorized}', '"false"'::jsonb), repeat('2',64))$$,
  '22023', null, 'direct create rejects string false for spend_authorized'
);
select throws_ok(
  $$select public.create_experiment_ledger_experiment(jsonb_set(pg_temp.ledger_definition('84100000-0000-0000-0000-000000000018', '82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000001'), '{guardrail_metrics,0,required_for_scaling}', '"true"'::jsonb), repeat('3',64))$$,
  '22023', null, 'direct create rejects string true for required_for_scaling'
);
select throws_ok(
  $$select public.create_experiment_ledger_experiment(jsonb_set(pg_temp.ledger_definition('84100000-0000-0000-0000-000000000013', '82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000001'), '{design,assignment,allocation_by_variant,control}', '0.4'::jsonb), repeat('d',64))$$,
  '22023', null, 'direct create rejects incomplete or incoherent assignment allocation'
);
select throws_ok(
  $$select public.create_experiment_ledger_experiment(jsonb_set(jsonb_set(pg_temp.ledger_definition('84100000-0000-0000-0000-000000000014', '82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000001'), '{stop_conditions,0,type}', '"GUARDRAIL_HARM"'::jsonb), '{stop_conditions,0,metric_key}', '"retention_28d"'::jsonb), repeat('e',64))$$,
  '22023', null, 'direct create rejects a guardrail-harm stop that does not match its guardrail'
);
select throws_ok(
  $$select public.create_experiment_ledger_experiment(jsonb_set(pg_temp.ledger_definition('84100000-0000-0000-0000-000000000015', '82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000001'), '{design,execute_authorized}', 'true'::jsonb), repeat('f',64))$$,
  '22023', null, 'direct create rejects unexpected action-bearing definition fields'
);
select throws_ok(
  $$select public.create_experiment_ledger_experiment(jsonb_set(pg_temp.ledger_definition('84000000-0000-0000-0000-000000000011', '82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000001'), '{created_at}', to_jsonb((now() + interval '1 day')::text)), repeat('a', 64))$$,
  '22023', null, 'definition creation rejects a timestamp beyond the bounded clock-skew allowance'
);
select throws_ok(
  $$select public.create_experiment_ledger_experiment(jsonb_set(pg_temp.ledger_definition('84000000-0000-0000-0000-000000000001', '82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000001'), '{hypothesis,statement}', '"A different valid hypothesis must not overwrite the immutable experiment."'::jsonb), repeat('a', 64))$$,
  '23505', null, 'changed definition retry is rejected even when its supplied hash is reused'
);
select throws_ok(
  $$select public.create_experiment_ledger_experiment(pg_temp.ledger_definition('84000000-0000-0000-0000-000000000002', '82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000002'), repeat('b', 64))$$,
  '42501', null, 'same-tenant wrong-business definition write is denied'
);
select throws_ok(
  $$select public.create_experiment_ledger_experiment(pg_temp.ledger_definition('84000000-0000-0000-0000-000000000003', '82000000-0000-0000-0000-000000000002', '83000000-0000-0000-0000-000000000003'), repeat('c', 64))$$,
  '42501', null, 'cross-tenant definition write is denied'
);

select set_config('request.jwt.claim.sub', '81000000-0000-0000-0000-000000000004', true);
select is((select count(*)::integer from public.experiment_ledger_experiments), 1, 'viewer reads its business experiment');
select throws_ok(
  $$select public.create_experiment_ledger_experiment(pg_temp.ledger_definition('84000000-0000-0000-0000-000000000004', '82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000001'), repeat('d', 64))$$,
  '42501', null, 'viewer cannot create an experiment'
);
select throws_ok(
  $$select public.transition_experiment_ledger_experiment('85000000-0000-0000-0000-000000000099', '84000000-0000-0000-0000-000000000001', 'DRAFT', 'READY_FOR_REVIEW', '2026-08-21T09:00:00Z', 'Viewer write.', '{}'::jsonb)$$,
  '42501', null, 'viewer cannot transition an experiment'
);

select set_config('request.jwt.claim.sub', '81000000-0000-0000-0000-000000000005', true);
select is((select count(*)::integer from public.experiment_ledger_experiments), 0, 'same-tenant wrong-business read is denied');
select set_config('request.jwt.claim.sub', '81000000-0000-0000-0000-000000000006', true);
select is((select count(*)::integer from public.experiment_ledger_experiments), 0, 'cross-tenant read is denied');

select set_config('request.jwt.claim.sub', '81000000-0000-0000-0000-000000000003', true);
select throws_ok(
  $$select public.transition_experiment_ledger_experiment('85000000-0000-0000-0000-000000000081', '84000000-0000-0000-0000-000000000001', 'DRAFT', 'READY_FOR_REVIEW', '2026-08-21T08:00:00Z', 'Reject actor identity in evidence.', '{"actor_id":"81000000-0000-0000-0000-000000000003"}'::jsonb)$$,
  '22023', null, 'transition evidence rejects caller-supplied actor_id'
);
select throws_ok(
  $$select public.transition_experiment_ledger_experiment('85000000-0000-0000-0000-000000000082', '84000000-0000-0000-0000-000000000001', 'DRAFT', 'READY_FOR_REVIEW', '2026-08-21T08:00:00Z', 'Reject reviewer identity in evidence.', '{"reviewer_user_id":"81000000-0000-0000-0000-000000000003"}'::jsonb)$$,
  '22023', null, 'transition evidence rejects caller-supplied reviewer_user_id'
);
select throws_ok(
  $$select public.transition_experiment_ledger_experiment('85000000-0000-0000-0000-000000000083', '84000000-0000-0000-0000-000000000001', 'DRAFT', 'READY_FOR_REVIEW', '2026-08-21T08:00:00Z', 'Reject reviewed identity in evidence.', '{"reviewed_by":"81000000-0000-0000-0000-000000000003"}'::jsonb)$$,
  '22023', null, 'transition evidence rejects caller-supplied reviewed_by'
);
select throws_ok(
  $$select public.transition_experiment_ledger_experiment('85000000-0000-0000-0000-000000000084', '84000000-0000-0000-0000-000000000001', 'DRAFT', 'READY_FOR_REVIEW', '2026-08-21T08:00:00Z', 'Reject action authority in evidence.', '{"action_authorized":true}'::jsonb)$$,
  '22023', null, 'transition evidence rejects injected action authority'
);
select throws_ok(
  $$select public.transition_experiment_ledger_experiment('85000000-0000-0000-0000-000000000085', '84000000-0000-0000-0000-000000000001', 'DRAFT', 'READY_FOR_REVIEW', '2026-08-21T08:00:00Z', 'Reject spend authority in evidence.', '{"spend_authorized":true}'::jsonb)$$,
  '22023', null, 'transition evidence rejects injected spend authority'
);
select throws_ok(
  $$select public.transition_experiment_ledger_experiment('85000000-0000-0000-0000-000000000097', '84000000-0000-0000-0000-000000000001', 'DRAFT', 'READY_FOR_REVIEW', now() + interval '1 day', 'Future lifecycle write.', '{}'::jsonb)$$,
  '22023', null, 'experiment transition rejects a future lifecycle clock'
);
select is(
  public.transition_experiment_ledger_experiment(
    '85000000-0000-0000-0000-000000000001',
    '84000000-0000-0000-0000-000000000001',
    'DRAFT',
    'READY_FOR_REVIEW',
    '2026-08-21T09:00:00Z',
    'Ready for governed review.',
    '{}'::jsonb
  ),
  '85000000-0000-0000-0000-000000000001'::uuid,
  'editor can submit a draft for review'
);
select is(
  public.transition_experiment_ledger_experiment(
    '85000000-0000-0000-0000-000000000001',
    '84000000-0000-0000-0000-000000000001',
    'DRAFT',
    'READY_FOR_REVIEW',
    '2026-08-21T09:00:00Z',
    'Ready for governed review.',
    '{}'::jsonb
  ),
  '85000000-0000-0000-0000-000000000001'::uuid,
  'exact transition retry is idempotent after state advances'
);
select throws_ok(
  $$select public.transition_experiment_ledger_experiment('85000000-0000-0000-0000-000000000098', '84000000-0000-0000-0000-000000000001', 'DRAFT', 'REJECTED', '2026-08-21T09:30:00Z', 'Stale caller.', '{}'::jsonb)$$,
  '40001', null, 'stale experiment state is rejected after a concurrent transition'
);
select throws_ok(
  $$select public.transition_experiment_ledger_experiment('85000000-0000-0000-0000-000000000001', '84000000-0000-0000-0000-000000000001', 'DRAFT', 'READY_FOR_REVIEW', '2026-08-21T09:00:00Z', 'Changed retry.', '{}'::jsonb)$$,
  '23505', null, 'changed transition retry is rejected'
);
select throws_ok(
  $$select public.transition_experiment_ledger_experiment('85000000-0000-0000-0000-000000000002', '84000000-0000-0000-0000-000000000001', 'READY_FOR_REVIEW', 'APPROVED', '2026-08-22T10:00:00Z', 'Editor cannot approve.', '{"approval_id":"approval:fixture"}'::jsonb)$$,
  '42501', null, 'editor cannot approve an experiment'
);

select set_config('request.jwt.claim.sub', '81000000-0000-0000-0000-000000000002', true);
select is(
  public.transition_experiment_ledger_experiment(
    '85000000-0000-0000-0000-000000000003',
    '84000000-0000-0000-0000-000000000001',
    'READY_FOR_REVIEW',
    'APPROVED',
    '2026-08-22T10:00:00Z',
    'Admin approval.',
    '{"approval_id":"approval:fixture"}'::jsonb
  ),
  '85000000-0000-0000-0000-000000000003'::uuid,
  'admin can approve with an approval reference'
);
select throws_ok(
  $$select public.transition_experiment_ledger_experiment('85000000-0000-0000-0000-000000000004', '84000000-0000-0000-0000-000000000001', 'APPROVED', 'RUNNING', '2026-08-23T11:00:00Z', 'Illegal jump.', '{}'::jsonb)$$,
  '22023', null, 'illegal lifecycle transition is rejected'
);

select set_config('request.jwt.claim.sub', '81000000-0000-0000-0000-000000000003', true);
select is(public.transition_experiment_ledger_experiment('85000000-0000-0000-0000-000000000005', '84000000-0000-0000-0000-000000000001', 'APPROVED', 'SCHEDULED', '2026-08-23T11:00:00Z', 'Schedule fixture.', '{}'::jsonb), '85000000-0000-0000-0000-000000000005'::uuid, 'editor can schedule an approved experiment');
select is(public.transition_experiment_ledger_experiment('85000000-0000-0000-0000-000000000006', '84000000-0000-0000-0000-000000000001', 'SCHEDULED', 'RUNNING', '2026-08-24T00:00:00Z', 'Run fixture.', '{}'::jsonb), '85000000-0000-0000-0000-000000000006'::uuid, 'editor can record the running projection');
select is(public.transition_experiment_ledger_experiment('85000000-0000-0000-0000-000000000007', '84000000-0000-0000-0000-000000000001', 'RUNNING', 'COMPLETED', '2026-08-25T00:00:00Z', 'Complete fixture.', '{}'::jsonb), '85000000-0000-0000-0000-000000000007'::uuid, 'editor can complete a running experiment');
select throws_ok(
  $$select public.transition_experiment_ledger_experiment('85000000-0000-0000-0000-000000000008', '84000000-0000-0000-0000-000000000001', 'COMPLETED', 'ANALYZED', '2026-08-24T12:00:00Z', 'Backdated analysis.', '{}'::jsonb)$$,
  '22023', null, 'backdated transition is rejected'
);

select throws_ok(
  $$select pg_temp.record_ledger_fixture(jsonb_set(pg_temp.ledger_result('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', 'result:strict:reviewer'), '{reviewer_user_id}', to_jsonb('81000000-0000-0000-0000-000000000003'::text)), pg_temp.ledger_analysis('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001')), pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001'))$$,
  '22023', null, 'result JSON rejects top-level reviewer_user_id'
);
select throws_ok(
  $$select pg_temp.record_ledger_fixture(jsonb_set(pg_temp.ledger_result('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', 'result:strict:actor'), '{context_pins,actor_id}', to_jsonb('81000000-0000-0000-0000-000000000003'::text)), pg_temp.ledger_analysis('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001')), pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001'))$$,
  '22023', null, 'result context pins reject actor_id'
);
select throws_ok(
  $$select pg_temp.record_ledger_fixture(jsonb_set(pg_temp.ledger_result('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', 'result:strict:reviewed'), '{primary_metric,reviewed_by}', to_jsonb('81000000-0000-0000-0000-000000000003'::text)), pg_temp.ledger_analysis('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001')), pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001'))$$,
  '22023', null, 'result primary metric rejects reviewed_by'
);
select throws_ok(
  $$select pg_temp.record_ledger_fixture(jsonb_set(pg_temp.ledger_result('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', 'result:strict:action'), '{commercial_effect,action_authorized}', 'true'::jsonb), pg_temp.ledger_analysis('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001')), pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001'))$$,
  '22023', null, 'result commercial effect rejects injected action authority'
);
select throws_ok(
  $$select pg_temp.record_ledger_fixture(jsonb_set(pg_temp.ledger_result('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', 'result:strict:spend'), '{early_stop,spend_authorized}', 'true'::jsonb), pg_temp.ledger_analysis('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001')), pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001'))$$,
  '22023', null, 'result early-stop evidence rejects injected spend authority'
);

select throws_ok(
  $$select pg_temp.record_ledger_fixture(pg_temp.ledger_result('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', 'analysis:strict:actor'), jsonb_set(pg_temp.ledger_analysis('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001')), '{actor_id}', to_jsonb('81000000-0000-0000-0000-000000000003'::text)), pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001'))$$,
  '22023', null, 'analysis JSON rejects top-level actor_id'
);
select throws_ok(
  $$select pg_temp.record_ledger_fixture(pg_temp.ledger_result('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', 'analysis:strict:reviewer'), jsonb_set(pg_temp.ledger_analysis('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001')), '{commercial_effect,reviewer_user_id}', to_jsonb('81000000-0000-0000-0000-000000000003'::text)), pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001'))$$,
  '22023', null, 'analysis commercial effect rejects reviewer_user_id'
);
select throws_ok(
  $$select pg_temp.record_ledger_fixture(pg_temp.ledger_result('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', 'analysis:strict:reviewed'), jsonb_set(pg_temp.ledger_analysis('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001')), '{reviewed_by}', to_jsonb('81000000-0000-0000-0000-000000000003'::text)), pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001'))$$,
  '22023', null, 'analysis JSON rejects top-level reviewed_by'
);
select throws_ok(
  $$select pg_temp.record_ledger_fixture(pg_temp.ledger_result('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', 'analysis:strict:action'), jsonb_set(pg_temp.ledger_analysis('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001')), '{next_decision,action_authorized}', 'true'::jsonb), pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001'))$$,
  '22023', null, 'analysis next decision requires action_authorized false'
);
select throws_ok(
  $$select pg_temp.record_ledger_fixture(pg_temp.ledger_result('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', 'analysis:strict:spend'), jsonb_set(pg_temp.ledger_analysis('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001')), '{next_decision,spend_authorized}', 'true'::jsonb), pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001'))$$,
  '22023', null, 'analysis next decision rejects injected spend authority'
);

select throws_ok(
  $$with payload as (select jsonb_set(pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001'), '{reviewer_user_id}', to_jsonb('81000000-0000-0000-0000-000000000003'::text)) lesson) select pg_temp.record_ledger_fixture(pg_temp.ledger_result('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', 'lesson:strict:reviewer'), pg_temp.ledger_analysis('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', lesson), lesson) from payload$$,
  '22023', null, 'initial lesson rejects caller-supplied reviewer_user_id'
);
select throws_ok(
  $$with payload as (select jsonb_set(pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001'), '{actor_id}', to_jsonb('81000000-0000-0000-0000-000000000003'::text)) lesson) select pg_temp.record_ledger_fixture(pg_temp.ledger_result('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', 'lesson:strict:actor'), pg_temp.ledger_analysis('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', lesson), lesson) from payload$$,
  '22023', null, 'initial lesson rejects caller-supplied actor_id'
);
select throws_ok(
  $$with payload as (select jsonb_set(pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001'), '{action_authorized}', 'true'::jsonb) lesson) select pg_temp.record_ledger_fixture(pg_temp.ledger_result('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', 'lesson:strict:action'), pg_temp.ledger_analysis('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', lesson), lesson) from payload$$,
  '22023', null, 'initial lesson rejects injected action authority'
);
select throws_ok(
  $$with payload as (select jsonb_set(pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001'), '{spend_authorized}', 'true'::jsonb) lesson) select pg_temp.record_ledger_fixture(pg_temp.ledger_result('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', 'lesson:strict:spend'), pg_temp.ledger_analysis('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', lesson), lesson) from payload$$,
  '22023', null, 'initial lesson rejects injected spend authority'
);

select throws_ok(
  $$select public.record_experiment_ledger_result_and_analysis(jsonb_set(pg_temp.ledger_result('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', 'result:fixture:negative-sample'), '{sample,assigned}', '-1'::jsonb), repeat('8',64), pg_temp.ledger_analysis('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001')), repeat('9',64), pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001'), repeat('a',64))$$,
  '22023', null, 'negative sample counts are rejected before evidence arithmetic'
);
select throws_ok(
  $$select public.record_experiment_ledger_result_and_analysis(jsonb_set(pg_temp.ledger_result('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', 'result:fixture:incoherent-sample'), '{sample,exposed}', '101'::jsonb), repeat('8',64), pg_temp.ledger_analysis('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001')), repeat('9',64), pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001'), repeat('a',64))$$,
  '22023', null, 'exposed sample cannot exceed the assigned sample'
);
select throws_ok(
  $$select public.record_experiment_ledger_result_and_analysis(jsonb_set(pg_temp.ledger_result('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', 'result:fixture:future'), '{submitted_at}', to_jsonb((now() + interval '1 day')::text)), repeat('8',64), pg_temp.ledger_analysis('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001')), repeat('9',64), pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001'), repeat('a',64))$$,
  '22023', null, 'result submission rejects a future evidence clock'
);
select throws_ok(
  $$select public.record_experiment_ledger_result_and_analysis(pg_temp.ledger_result('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', 'result:fixture:future-lesson'), repeat('8',64), pg_temp.ledger_analysis('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', pg_temp.ledger_future_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001')), repeat('9',64), pg_temp.ledger_future_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001'), repeat('a',64))$$,
  '22023', null, 'lesson observation rejects a future evidence clock'
);
select throws_ok(
  $$select public.record_experiment_ledger_result_and_analysis(pg_temp.ledger_result('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', 'result:fixture:reviewer-injection'), repeat('8',64), pg_temp.ledger_analysis('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', jsonb_set(pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001'), '{reviewed_by}', to_jsonb('81000000-0000-0000-0000-000000000003'::text))), repeat('9',64), jsonb_set(pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001'), '{reviewed_by}', to_jsonb('81000000-0000-0000-0000-000000000003'::text)), repeat('a',64))$$,
  '22023', null, 'initial lesson observation rejects caller-supplied reviewed_by identity'
);

select throws_ok(
  $$select public.record_experiment_ledger_result_and_analysis(jsonb_set(pg_temp.ledger_result('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', 'result:fixture:wrong-pin'), '{context_pins,product_context_hash}', to_jsonb(repeat('f',64))), repeat('8',64), pg_temp.ledger_analysis('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001')), repeat('9',64), pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001'), repeat('a',64))$$,
  '22023', null, 'result pin mismatch is rejected'
);
select throws_ok(
  $$select public.record_experiment_ledger_result_and_analysis(pg_temp.ledger_result('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', 'result:fixture:causal-overclaim'), repeat('8',64), jsonb_set(pg_temp.ledger_analysis('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001')), '{causal_effect_claimed}', 'true'::jsonb), repeat('9',64), pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001'), repeat('a',64))$$,
  '22023', null, 'causal overclaim is rejected'
);
select is(
  (public.record_experiment_ledger_result_and_analysis(
    pg_temp.ledger_result('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', 'result:fixture:1'),
    repeat('8',64),
    pg_temp.ledger_analysis('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001')),
    repeat('9',64),
    pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001'),
    repeat('a',64)
  ) ->> 'idempotent_replay')::boolean,
  false,
  'result, analysis, and observation are recorded atomically'
);
select is((select count(*)::integer from public.experiment_ledger_results where experiment_id = '84000000-0000-0000-0000-000000000001'), 1, 'exactly one final result exists per experiment');
select is((select count(*)::integer from public.experiment_ledger_analyses where experiment_id = '84000000-0000-0000-0000-000000000001'), 1, 'analysis is linked to the one immutable result');
select is((select count(*)::integer from public.experiment_ledger_lessons where source_experiment_id = '84000000-0000-0000-0000-000000000001'), 1, 'analysis creates one business-local observation');
select is(
  (public.record_experiment_ledger_result_and_analysis(
    pg_temp.ledger_result('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', 'result:fixture:1'), repeat('8',64),
    pg_temp.ledger_analysis('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001')), repeat('9',64),
    pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001'), repeat('a',64)
  ) ->> 'idempotent_replay')::boolean,
  true,
  'exact result and analysis retry is idempotent'
);
select throws_ok(
  $$select public.record_experiment_ledger_result_and_analysis(jsonb_set(pg_temp.ledger_result('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', 'result:fixture:1'), '{protocol_deviations}', '["A different valid immutable deviation."]'::jsonb), repeat('8',64), pg_temp.ledger_analysis('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001')), repeat('9',64), pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001'), repeat('a',64))$$,
  '23505', null, 'changed result retry is rejected even when all supplied hashes are reused'
);
select ok((select count(*) from pg_indexes where schemaname = 'public' and tablename = 'experiment_ledger_results' and indexdef like '%UNIQUE%') >= 4, 'concurrency-relevant result uniqueness is database enforced');

select is(
  public.transition_experiment_ledger_experiment(
    '85000000-0000-0000-0000-000000000009', '84000000-0000-0000-0000-000000000001', 'COMPLETED', 'ANALYZED', '2026-08-28T00:00:00Z', 'Link immutable evidence.',
    jsonb_build_object('result_id', '86000000-0000-0000-0000-000000000001', 'result_hash', repeat('8',64), 'analysis_id', '87000000-0000-0000-0000-000000000001', 'analysis_hash', repeat('9',64))
  ),
  '85000000-0000-0000-0000-000000000009'::uuid,
  'ANALYZED accepts only exact result and analysis pins'
);
select is(
  public.transition_experiment_ledger_experiment(
    '85000000-0000-0000-0000-000000000010', '84000000-0000-0000-0000-000000000001', 'ANALYZED', 'LESSON_CANDIDATE', '2026-08-28T01:00:00Z', 'Link exact local observation.',
    jsonb_build_object('analysis_id', '87000000-0000-0000-0000-000000000001', 'analysis_hash', repeat('9',64), 'lesson_candidate_id', '88000000-0000-0000-0000-000000000001', 'lesson_candidate_hash', repeat('a',64))
  ),
  '85000000-0000-0000-0000-000000000010'::uuid,
  'LESSON_CANDIDATE accepts only the analyzed observation pin'
);
select is(
  public.promote_experiment_ledger_lesson(
    '89000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001', 'OBSERVATION', 'LOCAL_LESSON_CANDIDATE', '2026-08-28T02:00:00Z', 'Create a local candidate.',
    array['84000000-0000-0000-0000-000000000001']::uuid[], array['87000000-0000-0000-0000-000000000001']::uuid[]
  ),
  '89000000-0000-0000-0000-000000000001'::uuid,
  'editor can create only a business-local lesson candidate'
);
select throws_ok(
  $$select public.promote_experiment_ledger_lesson('89000000-0000-0000-0000-000000000098', '88000000-0000-0000-0000-000000000001', 'LOCAL_LESSON_CANDIDATE', 'REVIEWED_LOCAL_LESSON', now() + interval '1 day', 'Future lesson review.', array['84000000-0000-0000-0000-000000000001']::uuid[], array['87000000-0000-0000-0000-000000000001']::uuid[])$$,
  '22023', null, 'lesson promotion rejects a future lifecycle clock'
);
select throws_ok(
  $$select public.promote_experiment_ledger_lesson('89000000-0000-0000-0000-000000000099', '88000000-0000-0000-0000-000000000001', 'OBSERVATION', 'REVIEWED_LOCAL_LESSON', '2026-08-29T00:00:00Z', 'Stale lesson caller.', array['84000000-0000-0000-0000-000000000001']::uuid[], array['87000000-0000-0000-0000-000000000001']::uuid[])$$,
  '40001', null, 'stale lesson state is rejected after a concurrent promotion'
);
select throws_ok(
  $$select public.promote_experiment_ledger_lesson('89000000-0000-0000-0000-000000000002', '88000000-0000-0000-0000-000000000001', 'LOCAL_LESSON_CANDIDATE', 'REVIEWED_LOCAL_LESSON', '2026-08-29T00:00:00Z', 'Editor review.', array['84000000-0000-0000-0000-000000000001']::uuid[], array['87000000-0000-0000-0000-000000000001']::uuid[])$$,
  '42501', null, 'editor cannot finalize a reviewed lesson'
);

select set_config('request.jwt.claim.sub', '81000000-0000-0000-0000-000000000002', true);
select is(
  public.promote_experiment_ledger_lesson(
    '89000000-0000-0000-0000-000000000003', '88000000-0000-0000-0000-000000000001', 'LOCAL_LESSON_CANDIDATE', 'REVIEWED_LOCAL_LESSON', '2026-08-29T00:00:00Z', 'Admin reviewed local evidence.',
    array['84000000-0000-0000-0000-000000000001']::uuid[], array['87000000-0000-0000-0000-000000000001']::uuid[]
  ),
  '89000000-0000-0000-0000-000000000003'::uuid,
  'admin can review a scoped local lesson'
);
select throws_ok(
  $$select public.promote_experiment_ledger_lesson('89000000-0000-0000-0000-000000000004', '88000000-0000-0000-0000-000000000001', 'REVIEWED_LOCAL_LESSON', 'REPLICATED_LOCAL_LESSON', '2026-08-29T01:00:00Z', 'One result is not replication.', array['84000000-0000-0000-0000-000000000001']::uuid[], array['87000000-0000-0000-0000-000000000001']::uuid[])$$,
  '22023', null, 'one experiment cannot become a replicated local lesson'
);
select throws_ok(
  $$select 'GLOBAL_LESSON'::public.experiment_ledger_lesson_state$$,
  '22P02', null, 'industry and global lesson states do not exist'
);

reset role;
update public.businesses
set archived_at = now()
where id = '83000000-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '81000000-0000-0000-0000-000000000002', true);
select throws_ok(
  $$select public.transition_experiment_ledger_experiment('85000000-0000-0000-0000-000000000090', '84000000-0000-0000-0000-000000000001', 'LESSON_CANDIDATE', 'INVALIDATED', '2026-08-29T02:00:00Z', 'Archived business cannot change lifecycle state.', '{}'::jsonb)$$,
  '42501', null, 'archived business rejects experiment transitions'
);
select throws_ok(
  $$select public.record_experiment_ledger_result_and_analysis(pg_temp.ledger_result('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', 'result:fixture:1'), repeat('8',64), pg_temp.ledger_analysis('84000000-0000-0000-0000-000000000001', '86000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001')), repeat('9',64), pg_temp.ledger_lesson('84000000-0000-0000-0000-000000000001', '87000000-0000-0000-0000-000000000001', '88000000-0000-0000-0000-000000000001'), repeat('a',64))$$,
  '42501', null, 'archived business rejects result and analysis retries'
);
select throws_ok(
  $$select public.promote_experiment_ledger_lesson('89000000-0000-0000-0000-000000000090', '88000000-0000-0000-0000-000000000001', 'REVIEWED_LOCAL_LESSON', 'REPLICATED_LOCAL_LESSON', '2026-08-29T02:00:00Z', 'Archived business cannot promote lessons.', array['84000000-0000-0000-0000-000000000001']::uuid[], array['87000000-0000-0000-0000-000000000001']::uuid[])$$,
  '42501', null, 'archived business rejects lesson promotions'
);

reset role;
delete from auth.users where id = '81000000-0000-0000-0000-000000000002';
select ok(
  (select reviewer_user_id is null from public.experiment_ledger_lesson_transitions where id = '89000000-0000-0000-0000-000000000003')
  and not exists (
    select 1
    from public.experiment_ledger_experiments experiment
    where experiment.business_id = '83000000-0000-0000-0000-000000000001'
      and position('81000000-0000-0000-0000-000000000002' in experiment.definition::text) > 0
  )
  and not exists (
    select 1
    from public.experiment_ledger_transitions transition
    where transition.business_id = '83000000-0000-0000-0000-000000000001'
      and position('81000000-0000-0000-0000-000000000002' in transition.evidence::text) > 0
  )
  and not exists (
    select 1
    from public.experiment_ledger_results result
    where result.business_id = '83000000-0000-0000-0000-000000000001'
      and position('81000000-0000-0000-0000-000000000002' in result.result::text) > 0
  )
  and not exists (
    select 1
    from public.experiment_ledger_lessons lesson
    where lesson.business_id = '83000000-0000-0000-0000-000000000001'
      and (
        lesson.observation ? 'reviewed_by'
        or position('81000000-0000-0000-0000-000000000002' in lesson.observation::text) > 0
      )
  )
  and not exists (
    select 1
    from public.experiment_ledger_lesson_transitions transition
    where transition.business_id = '83000000-0000-0000-0000-000000000001'
      and (
        transition.projection ? 'reviewed_by'
        or position('81000000-0000-0000-0000-000000000002' in transition.projection::text) > 0
      )
  )
  and not exists (
    select 1
    from public.experiment_ledger_analyses analysis
    where analysis.business_id = '83000000-0000-0000-0000-000000000001'
      and position('81000000-0000-0000-0000-000000000002' in analysis.analysis::text) > 0
  ),
  'reviewer deletion nulls the FK identity and leaves no UUID in any immutable JSON column'
);

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '81000000-0000-0000-0000-000000000003', true);

select throws_ok(
  $$update public.experiment_ledger_results set result_hash = repeat('f',64) where id = '86000000-0000-0000-0000-000000000001'$$,
  '42501', null, 'authenticated result mutation is denied'
);
select throws_ok(
  $$delete from public.experiment_ledger_transitions where id = '85000000-0000-0000-0000-000000000001'$$,
  '42501', null, 'authenticated transition deletion is denied'
);

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select set_config('request.jwt.claim.sub', '81000000-0000-0000-0000-000000000001', true);
select throws_ok(
  $$update public.experiment_ledger_experiments set definition_hash = repeat('f',64) where id = '84000000-0000-0000-0000-000000000001'$$,
  '42501', null, 'service role cannot rewrite an immutable experiment definition'
);
select throws_ok(
  $$delete from public.experiment_ledger_lessons where id = '88000000-0000-0000-0000-000000000001'$$,
  '42501', null, 'service role cannot delete lesson evidence directly'
);

reset role;
delete from auth.users where id = '81000000-0000-0000-0000-000000000003';
select ok(
  (select created_by is null from public.experiment_ledger_experiments where id = '84000000-0000-0000-0000-000000000001')
  and (select actor_user_id is null from public.experiment_ledger_transitions where id = '85000000-0000-0000-0000-000000000001')
  and (select submitted_by is null from public.experiment_ledger_results where id = '86000000-0000-0000-0000-000000000001')
  and (select analyzed_by is null from public.experiment_ledger_analyses where id = '87000000-0000-0000-0000-000000000001')
  and (select created_by is null from public.experiment_ledger_lessons where id = '88000000-0000-0000-0000-000000000001')
  and (select reviewer_user_id is null from public.experiment_ledger_lesson_transitions where id = '89000000-0000-0000-0000-000000000001'),
  'user erasure anonymizes actor references without mutating immutable evidence'
);

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '81000000-0000-0000-0000-000000000001', true);
select is(
  public.create_experiment_ledger_experiment(
    pg_temp.ledger_definition('84000000-0000-0000-0000-000000000010', '82000000-0000-0000-0000-000000000001', '83000000-0000-0000-0000-000000000004'),
    repeat('e',64)
  ),
  '84000000-0000-0000-0000-000000000010'::uuid,
  'owner can create an experiment for the erasure fixture'
);
select is(
  public.transition_experiment_ledger_experiment(
    '85000000-0000-0000-0000-000000000020', '84000000-0000-0000-0000-000000000010',
    'DRAFT', 'READY_FOR_REVIEW', '2026-08-21T09:00:00Z', 'Erasure fixture review.', '{}'::jsonb
  ),
  '85000000-0000-0000-0000-000000000020'::uuid,
  'erasure fixture records review history'
);
select is(
  public.transition_experiment_ledger_experiment(
    '85000000-0000-0000-0000-000000000021', '84000000-0000-0000-0000-000000000010',
    'READY_FOR_REVIEW', 'APPROVED', '2026-08-22T10:00:00Z', 'Erasure fixture approval.',
    '{"approval_id":"approval:erasure-fixture"}'::jsonb
  ),
  '85000000-0000-0000-0000-000000000021'::uuid,
  'erasure fixture records approval history'
);
select is(
  public.transition_experiment_ledger_experiment(
    '85000000-0000-0000-0000-000000000022', '84000000-0000-0000-0000-000000000010',
    'APPROVED', 'SCHEDULED', '2026-08-23T11:00:00Z', 'Erasure fixture schedule.', '{}'::jsonb
  ),
  '85000000-0000-0000-0000-000000000022'::uuid,
  'erasure fixture records schedule history'
);
select is(
  public.transition_experiment_ledger_experiment(
    '85000000-0000-0000-0000-000000000023', '84000000-0000-0000-0000-000000000010',
    'SCHEDULED', 'RUNNING', '2026-08-24T00:00:00Z', 'Erasure fixture running.', '{}'::jsonb
  ),
  '85000000-0000-0000-0000-000000000023'::uuid,
  'erasure fixture records running history'
);
select is(
  public.transition_experiment_ledger_experiment(
    '85000000-0000-0000-0000-000000000024', '84000000-0000-0000-0000-000000000010',
    'RUNNING', 'COMPLETED', '2026-08-25T00:00:00Z', 'Erasure fixture completion.', '{}'::jsonb
  ),
  '85000000-0000-0000-0000-000000000024'::uuid,
  'erasure fixture records completion history'
);
select is(
  (public.record_experiment_ledger_result_and_analysis(
    pg_temp.ledger_result(
      '84000000-0000-0000-0000-000000000010',
      '86000000-0000-0000-0000-000000000010',
      'result:fixture:erasure',
      '83000000-0000-0000-0000-000000000004'
    ),
    repeat('8',64),
    pg_temp.ledger_analysis(
      '84000000-0000-0000-0000-000000000010',
      '86000000-0000-0000-0000-000000000010',
      '87000000-0000-0000-0000-000000000010',
      pg_temp.ledger_lesson(
        '84000000-0000-0000-0000-000000000010',
        '87000000-0000-0000-0000-000000000010',
        '88000000-0000-0000-0000-000000000010',
        '83000000-0000-0000-0000-000000000004'
      )
    ),
    repeat('9',64),
    pg_temp.ledger_lesson(
      '84000000-0000-0000-0000-000000000010',
      '87000000-0000-0000-0000-000000000010',
      '88000000-0000-0000-0000-000000000010',
      '83000000-0000-0000-0000-000000000004'
    ),
    repeat('a',64)
  ) ->> 'idempotent_replay')::boolean,
  false,
  'erasure fixture records result analysis and observation atomically'
);
select is(
  public.transition_experiment_ledger_experiment(
    '85000000-0000-0000-0000-000000000025', '84000000-0000-0000-0000-000000000010',
    'COMPLETED', 'ANALYZED', '2026-08-28T00:00:00Z', 'Erasure fixture evidence.',
    jsonb_build_object(
      'result_id', '86000000-0000-0000-0000-000000000010', 'result_hash', repeat('8',64),
      'analysis_id', '87000000-0000-0000-0000-000000000010', 'analysis_hash', repeat('9',64)
    )
  ),
  '85000000-0000-0000-0000-000000000025'::uuid,
  'erasure fixture records analyzed history'
);
select is(
  public.transition_experiment_ledger_experiment(
    '85000000-0000-0000-0000-000000000026', '84000000-0000-0000-0000-000000000010',
    'ANALYZED', 'LESSON_CANDIDATE', '2026-08-28T01:00:00Z', 'Erasure fixture lesson.',
    jsonb_build_object(
      'analysis_id', '87000000-0000-0000-0000-000000000010', 'analysis_hash', repeat('9',64),
      'lesson_candidate_id', '88000000-0000-0000-0000-000000000010',
      'lesson_candidate_hash', repeat('a',64)
    )
  ),
  '85000000-0000-0000-0000-000000000026'::uuid,
  'erasure fixture records lesson candidate history'
);
select is(
  public.promote_experiment_ledger_lesson(
    '89000000-0000-0000-0000-000000000010', '88000000-0000-0000-0000-000000000010',
    'OBSERVATION', 'LOCAL_LESSON_CANDIDATE', '2026-08-28T02:00:00Z',
    'Erasure fixture local candidate.',
    array['84000000-0000-0000-0000-000000000010']::uuid[],
    array['87000000-0000-0000-0000-000000000010']::uuid[]
  ),
  '89000000-0000-0000-0000-000000000010'::uuid,
  'erasure fixture records lesson transition history'
);
select is(
  public.erase_product_brain_business('83000000-0000-0000-0000-000000000004', 'DELETE 83000000-0000-0000-0000-000000000004') ->> 'status',
  'ERASED',
  'governed business erasure can remove append-only Ledger records'
);

reset role;
select set_config('request.jwt.claim.role', 'service_role', true);
select is((select count(*)::integer from public.experiment_ledger_experiments where id = '84000000-0000-0000-0000-000000000010'), 0, 'business erasure cascades through Ledger definitions');
select is((select count(*)::integer from public.experiment_ledger_transitions where experiment_id = '84000000-0000-0000-0000-000000000010'), 0, 'business erasure cascades through Ledger transition history');
select is((select count(*)::integer from public.experiment_ledger_results where experiment_id = '84000000-0000-0000-0000-000000000010'), 0, 'business erasure cascades through Ledger results');
select is((select count(*)::integer from public.experiment_ledger_analyses where experiment_id = '84000000-0000-0000-0000-000000000010'), 0, 'business erasure cascades through Ledger analyses');
select is((select count(*)::integer from public.experiment_ledger_lessons where source_experiment_id = '84000000-0000-0000-0000-000000000010'), 0, 'business erasure cascades through Ledger lessons');
select is((select count(*)::integer from public.experiment_ledger_lesson_transitions where lesson_id = '88000000-0000-0000-0000-000000000010'), 0, 'business erasure cascades through Ledger lesson transition history');
select is((select count(*)::integer from public.tenants where id = '82000000-0000-0000-0000-000000000001'), 1, 'business erasure retains the tenant');
select is((select count(*)::integer from public.experiment_ledger_transitions where experiment_id = '84000000-0000-0000-0000-000000000001'), 7, 'lifecycle history remains append-only and replayable');
select is((select count(*)::integer from public.experiment_ledger_lesson_transitions where lesson_id = '88000000-0000-0000-0000-000000000001'), 2, 'lesson promotion history remains append-only and local');

select * from finish();
rollback;
