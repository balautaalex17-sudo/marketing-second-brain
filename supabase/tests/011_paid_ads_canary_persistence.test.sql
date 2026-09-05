begin;

-- These checks prove the paid-canary boundary itself. They do not create a
-- provider campaign and they roll back every database change at the end.
select plan(100);

select ok(
  to_regnamespace('paid_ads_canary_private') is not null,
  'private paid-canary schema exists'
);
select ok(
  not has_schema_privilege('authenticated', 'paid_ads_canary_private', 'USAGE'),
  'authenticated callers cannot enter the private canary schema'
);
select ok(
  not has_schema_privilege('service_role', 'paid_ads_canary_private', 'USAGE'),
  'service role reaches only the narrow public worker RPCs'
);

select has_table('public', 'paid_ads_canary_governors', 'governor table exists');
select has_table('public', 'paid_ads_canary_creative_reviews', 'authoritative creative-review table exists');
select has_table('public', 'paid_ads_canaries', 'immutable canary package table exists');
select has_table('public', 'paid_ads_canary_approvals', 'approval table exists');
select has_table('public', 'paid_ads_canary_runs', 'execution run table exists');
select has_table('public', 'paid_ads_canary_spend_reservations', 'spend reservation table exists');
select has_table('public', 'paid_ads_canary_monitoring_snapshots', 'monitoring table exists');
select has_table('public', 'paid_ads_canary_events', 'audit event table exists');

select is(
  (
    select count(*)::integer
    from pg_class relation
    join pg_namespace namespace on namespace.oid = relation.relnamespace
    where namespace.nspname = 'public'
      and relation.relname = any(array[
        'paid_ads_canary_governors',
        'paid_ads_canary_creative_reviews',
        'paid_ads_canaries',
        'paid_ads_canary_approvals',
        'paid_ads_canary_runs',
        'paid_ads_canary_spend_reservations',
        'paid_ads_canary_monitoring_snapshots',
        'paid_ads_canary_events'
      ])
      and relation.relrowsecurity
  ),
  8,
  'RLS is enabled on every public paid-canary table'
);

select ok(has_table_privilege('authenticated', 'public.paid_ads_canary_governors', 'SELECT'), 'members may read governors through RLS');
select ok(has_table_privilege('authenticated', 'public.paid_ads_canary_creative_reviews', 'SELECT'), 'members may read authoritative creative reviews through RLS');
select ok(has_table_privilege('authenticated', 'public.paid_ads_canaries', 'SELECT'), 'members may read canary packages through RLS');
select ok(has_table_privilege('authenticated', 'public.paid_ads_canary_approvals', 'SELECT'), 'members may read approvals through RLS');
select ok(has_table_privilege('authenticated', 'public.paid_ads_canary_runs', 'SELECT'), 'members may read runs through RLS');
select ok(has_table_privilege('authenticated', 'public.paid_ads_canary_spend_reservations', 'SELECT'), 'members may read reservations through RLS');
select ok(has_table_privilege('authenticated', 'public.paid_ads_canary_monitoring_snapshots', 'SELECT'), 'members may read monitoring through RLS');
select ok(has_table_privilege('authenticated', 'public.paid_ads_canary_events', 'SELECT'), 'members may read the audit trail through RLS');

select ok(not has_table_privilege('authenticated', 'public.paid_ads_canary_governors', 'INSERT'), 'clients cannot insert governors directly');
select ok(not has_table_privilege('authenticated', 'public.paid_ads_canary_creative_reviews', 'INSERT'), 'clients cannot fabricate creative reviews directly');
select ok(not has_table_privilege('authenticated', 'public.paid_ads_canaries', 'INSERT'), 'clients cannot insert canary packages directly');
select ok(not has_table_privilege('authenticated', 'public.paid_ads_canary_approvals', 'INSERT'), 'clients cannot insert approvals directly');
select ok(not has_table_privilege('authenticated', 'public.paid_ads_canary_runs', 'INSERT'), 'clients cannot insert execution runs directly');
select ok(not has_table_privilege('authenticated', 'public.paid_ads_canary_spend_reservations', 'INSERT'), 'clients cannot insert spend reservations directly');
select ok(not has_table_privilege('authenticated', 'public.paid_ads_canary_monitoring_snapshots', 'INSERT'), 'clients cannot insert monitoring directly');
select ok(not has_table_privilege('authenticated', 'public.paid_ads_canary_events', 'INSERT'), 'clients cannot forge audit events directly');
select ok(
  not has_table_privilege('service_role', 'public.paid_ads_canaries', 'INSERT')
  and not has_table_privilege('service_role', 'public.paid_ads_canary_creative_reviews', 'INSERT')
  and not has_table_privilege('service_role', 'public.paid_ads_canary_approvals', 'INSERT')
  and not has_table_privilege('service_role', 'public.paid_ads_canary_runs', 'INSERT'),
  'service role also cannot bypass the public worker RPCs with direct inserts'
);

select ok(has_function_privilege('authenticated', 'public.configure_paid_ads_canary_governor(uuid,text,text,text,text,bigint,bigint,bigint,bigint,integer,text,uuid)', 'EXECUTE'), 'authenticated owner/admin receives the narrow governor RPC');
select ok(has_function_privilege('authenticated', 'public.register_paid_ads_canary_creative_review(uuid,uuid,uuid,uuid,text,text,text,text,text,timestamptz,text,text,uuid,uuid)', 'EXECUTE'), 'authenticated owner/admin receives the exact creative-review RPC');
select ok(has_function_privilege('authenticated', 'public.revoke_paid_ads_canary_creative_review(uuid,text,text,text,uuid)', 'EXECUTE'), 'authenticated owner/admin receives the creative-review revocation RPC');
select ok(has_function_privilege('authenticated', 'public.set_paid_ads_canary_kill_switch(uuid,boolean,text,text,uuid)', 'EXECUTE'), 'authenticated owner/admin receives the kill-switch RPC');
select ok(has_function_privilege('authenticated', 'public.create_paid_ads_canary_draft(jsonb,text,uuid)', 'EXECUTE'), 'authenticated editor receives the narrow draft RPC');
select ok(has_function_privilege('authenticated', 'public.request_paid_ads_canary_approval(uuid,text,uuid)', 'EXECUTE'), 'authenticated editor receives the review-request RPC');
select ok(has_function_privilege('authenticated', 'public.approve_paid_ads_canary(uuid,uuid,text,timestamptz,text,text,uuid,uuid)', 'EXECUTE'), 'authenticated owner/admin receives the exact approval RPC');
select ok(has_function_privilege('authenticated', 'public.revoke_paid_ads_canary_approval(uuid,text,text,uuid)', 'EXECUTE'), 'authenticated owner/admin receives the approval-revocation RPC');
select ok(has_function_privilege('authenticated', 'public.request_paid_ads_canary_stop(uuid,text[],uuid)', 'EXECUTE'), 'authenticated members receive only the safe stop request RPC');

select ok(not has_function_privilege('authenticated', 'public.prepare_paid_ads_canary_run(uuid,uuid,uuid,uuid)', 'EXECUTE'), 'clients cannot prepare execution runs');
select ok(not has_function_privilege('authenticated', 'public.claim_paid_ads_canary_operation(uuid,public.paid_ads_canary_operation_kind,text,text,jsonb,public.paid_ads_canary_operation_authority,text,uuid,text,uuid,text,timestamptz)', 'EXECUTE'), 'clients cannot claim provider operations');
select ok(not has_function_privilege('authenticated', 'public.complete_paid_ads_canary_operation(uuid,uuid,uuid,text,jsonb)', 'EXECUTE'), 'clients cannot forge provider receipts');

select ok(has_function_privilege('service_role', 'public.prepare_paid_ads_canary_run(uuid,uuid,uuid,uuid)', 'EXECUTE'), 'worker may prepare a pinned run');
select ok(has_function_privilege('service_role', 'public.reserve_paid_ads_canary_spend_authority(uuid,text,uuid,text,text,timestamptz)', 'EXECUTE'), 'worker may request persistent spend authority');
select ok(has_function_privilege('service_role', 'public.claim_paid_ads_canary_operation(uuid,public.paid_ads_canary_operation_kind,text,text,jsonb,public.paid_ads_canary_operation_authority,text,uuid,text,uuid,text,timestamptz)', 'EXECUTE'), 'worker may claim an allowlisted provider operation');
select ok(has_function_privilege('service_role', 'public.complete_paid_ads_canary_operation(uuid,uuid,uuid,text,jsonb)', 'EXECUTE'), 'worker may persist an exact provider receipt');
select ok(has_function_privilege('service_role', 'public.record_paid_ads_canary_monitoring_snapshot(uuid,uuid,jsonb,jsonb)', 'EXECUTE'), 'worker may persist a validated monitoring snapshot');
select ok(
  has_function_privilege(
    'service_role',
    'public.evaluate_paid_ads_canary_heartbeat(uuid,uuid)',
    'EXECUTE'
  )
  and not has_function_privilege(
    'authenticated',
    'public.evaluate_paid_ads_canary_heartbeat(uuid,uuid)',
    'EXECUTE'
  ),
  'only the trusted worker may evaluate a missing monitoring heartbeat'
);
select ok(
  has_function_privilege(
    'service_role',
    'public.assert_paid_ads_canary_operation_execution_authorized(uuid,uuid,uuid,text,public.paid_ads_canary_operation_kind,text,text,uuid,text,public.paid_ads_canary_operation_authority,uuid,text,timestamptz)',
    'EXECUTE'
  )
  and not has_function_privilege(
    'authenticated',
    'public.assert_paid_ads_canary_operation_execution_authorized(uuid,uuid,uuid,text,public.paid_ads_canary_operation_kind,text,text,uuid,text,public.paid_ads_canary_operation_authority,uuid,text,timestamptz)',
    'EXECUTE'
  ),
  'only the trusted worker may perform the final provider execution assertion'
);

select ok(not has_function_privilege('anon', 'public.create_paid_ads_canary_draft(jsonb,text,uuid)', 'EXECUTE'), 'anonymous callers receive no canary draft authority');
select ok(not has_function_privilege('public', 'public.create_paid_ads_canary_draft(jsonb,text,uuid)', 'EXECUTE'), 'PUBLIC receives no canary draft authority');
select ok(not has_table_privilege('service_role', 'paid_ads_canary_private.provider_operations', 'SELECT'), 'service role cannot inspect or mutate provider intents directly');
select ok(not has_table_privilege('service_role', 'paid_ads_canary_private.outbox', 'SELECT'), 'service role cannot bypass durable outbox RPCs');
select has_column(
  'paid_ads_canary_private',
  'provider_operations',
  'request_material',
  'provider operations persist the exact typed request material'
);

select ok(
  exists (
    select 1 from pg_constraint
    where conname = 'paid_ads_canary_governor_limits'
      and pg_get_constraintdef(oid) like '%max_active_canary_campaigns = 1%'
  ),
  'database policy permits only one active canary campaign'
);
select ok(
  pg_get_functiondef('paid_ads_canary_private.package_is_safe(jsonb)'::regprocedure)
    like '%automatic_scaling_authorized%false%',
  'database package validation forbids automatic scaling authority'
);
select ok(
  pg_get_functiondef('paid_ads_canary_private.package_is_safe(jsonb)'::regprocedure)
    like '%v_daily <> v_total%',
  'the application daily cap cannot be lower than Meta''s fixed lifetime budget'
);
select ok(
  pg_get_functiondef('paid_ads_canary_private.package_is_safe(jsonb)'::regprocedure)
    like '%v_capability_checked_at is null%',
  'provider capability freshness rejects a null timestamp explicitly'
);
select ok(
  pg_get_functiondef('paid_ads_canary_private.receipt_matches_operation(uuid,jsonb)'::regprocedure)
    like '%ledger_experiment_id%'
  and pg_get_functiondef('paid_ads_canary_private.receipt_matches_operation(uuid,jsonb)'::regprocedure)
    like '%planner_proposal_hash%'
  and pg_get_functiondef('paid_ads_canary_private.receipt_matches_operation(uuid,jsonb)'::regprocedure)
    like '%execution_policy_version%',
  'provider receipts pin Ledger, Planner, and execution policy authority'
);
select ok(
  pg_get_functiondef('public.claim_paid_ads_canary_operation(uuid,public.paid_ads_canary_operation_kind,text,text,jsonb,public.paid_ads_canary_operation_authority,text,uuid,text,uuid,text,timestamp with time zone)'::regprocedure)
    like '%GOVERNED_MUTATION%'
  and pg_get_functiondef('public.claim_paid_ads_canary_operation(uuid,public.paid_ads_canary_operation_kind,text,text,jsonb,public.paid_ads_canary_operation_authority,text,uuid,text,uuid,text,timestamp with time zone)'::regprocedure)
    like '%EMERGENCY_STOP%',
  'operation claim maps each mutation to governed or emergency-pause authority'
);
select ok(
  pg_get_functiondef('public.reserve_paid_ads_canary_spend_authority(uuid,text,uuid,text,text,timestamp with time zone)'::regprocedure)
    like '%p_checked_at is null%'
  and pg_get_functiondef('public.claim_paid_ads_canary_operation(uuid,public.paid_ads_canary_operation_kind,text,text,jsonb,public.paid_ads_canary_operation_authority,text,uuid,text,uuid,text,timestamp with time zone)'::regprocedure)
    like '%p_checked_at is null%'
  and pg_get_functiondef('public.assert_paid_ads_canary_operation_execution_authorized(uuid,uuid,uuid,text,public.paid_ads_canary_operation_kind,text,text,uuid,text,public.paid_ads_canary_operation_authority,uuid,text,timestamp with time zone)'::regprocedure)
    like '%p_checked_at is null%',
  'every database authority timestamp rejects SQL null explicitly'
);
select ok(
  pg_get_functiondef('public.claim_paid_ads_canary_operation(uuid,public.paid_ads_canary_operation_kind,text,text,jsonb,public.paid_ads_canary_operation_authority,text,uuid,text,uuid,text,timestamp with time zone)'::regprocedure)
    like '%operation_request_material_is_current%'
  and pg_get_functiondef('public.claim_paid_ads_canary_operation(uuid,public.paid_ads_canary_operation_kind,text,text,jsonb,public.paid_ads_canary_operation_authority,text,uuid,text,uuid,text,timestamp with time zone)'::regprocedure)
    like '%paid-ads-canary-operation-request.v0.1%'
  and pg_get_functiondef('public.complete_paid_ads_canary_operation(uuid,uuid,uuid,text,jsonb)'::regprocedure)
    like '%v_operation.request_material%',
  'claim and completion bind the operation hash and receipt to exact request material'
);
select ok(
  pg_get_functiondef('public.approve_paid_ads_canary(uuid,uuid,text,timestamp with time zone,text,text,uuid,uuid)'::regprocedure)
    like '%array[''owner'', ''admin'']%',
  'approval role is derived in the database and limited to owner/admin'
);
select is(
  (
    select count(*)::integer from pg_policies
    where schemaname = 'public'
      and tablename = any(array[
        'paid_ads_canary_governors', 'paid_ads_canary_creative_reviews',
        'paid_ads_canaries', 'paid_ads_canary_approvals',
        'paid_ads_canary_runs', 'paid_ads_canary_spend_reservations',
        'paid_ads_canary_monitoring_snapshots', 'paid_ads_canary_events'
      ])
      and policyname like '%deny_direct_writes'
  ),
  8,
  'every public canary table has an explicit deny-direct-writes policy'
);
select is(
  (
    select count(*)::integer from pg_policies
    where schemaname = 'public'
      and tablename = any(array[
        'paid_ads_canary_governors', 'paid_ads_canary_creative_reviews',
        'paid_ads_canaries', 'paid_ads_canary_approvals',
        'paid_ads_canary_runs', 'paid_ads_canary_spend_reservations',
        'paid_ads_canary_monitoring_snapshots', 'paid_ads_canary_events'
      ])
      and cmd = 'SELECT'
  ),
  8,
  'every public canary table has a business-membership read policy'
);

select has_type('public', 'paid_ads_canary_state', 'canary lifecycle enum exists');
select has_type('public', 'paid_ads_canary_operation_kind', 'allowlisted operation enum exists');
select has_type('public', 'paid_ads_canary_operation_authority', 'operation authority enum exists');
select ok(
  exists (
    select 1 from pg_constraint
    where conname = 'paid_ads_canary_monitor_spend'
      and pg_get_constraintdef(oid) like '%attribution_is_incrementality = false%'
  ),
  'monitoring storage cannot label attribution as incrementality'
);

select ok(
  not exists (
    select 1
    from unnest(enum_range(null::public.paid_ads_canary_operation_kind)) operation(kind)
    where operation.kind::text like '%BUDGET%'
       or operation.kind::text like '%SCALE%'
  ),
  'provider operation allowlist contains no budget update or scaling capability'
);
select ok(
  pg_get_functiondef('public.complete_paid_ads_canary_operation(uuid,uuid,uuid,text,jsonb)'::regprocedure)
    like '%CAMPAIGN_PAUSED%'
  and pg_get_functiondef('public.complete_paid_ads_canary_operation(uuid,uuid,uuid,text,jsonb)'::regprocedure)
    like '%ADSET_PAUSED%'
  and pg_get_functiondef('public.complete_paid_ads_canary_operation(uuid,uuid,uuid,text,jsonb)'::regprocedure)
    not like '%PENDING_REVIEW%'
  and pg_get_functiondef('public.complete_paid_ads_canary_operation(uuid,uuid,uuid,text,jsonb)'::regprocedure)
    like '%persisted approved object graph%',
  'database receipt validation requires the exact parent-paused approved object graph'
);
select ok(
  pg_get_functiondef('public.transition_paid_ads_canary_run(uuid,public.paid_ads_canary_state,public.paid_ads_canary_state,text,text)'::regprocedure)
    like '%jsonb_array_elements%'
  and pg_get_functiondef('public.transition_paid_ads_canary_run(uuid,public.paid_ads_canary_state,public.paid_ads_canary_state,text,text)'::regprocedure)
    like '%configured_status%'
  and pg_get_functiondef('public.transition_paid_ads_canary_run(uuid,public.paid_ads_canary_state,public.paid_ads_canary_state,text,text)'::regprocedure)
    like '%ADSET_PAUSED%',
  'READY_TO_ACTIVATE validates every ad in the exact paused tree'
);
select ok(
  lower(pg_get_functiondef('public.reserve_paid_ads_canary_spend_authority(uuid,text,uuid,text,text,timestamp with time zone)'::regprocedure))
    like '%for update%'
  and pg_get_functiondef('public.reserve_paid_ads_canary_spend_authority(uuid,text,uuid,text,text,timestamp with time zone)'::regprocedure)
    like '%business_daily_ceiling_minor%',
  'spend authority serializes the governor row before rechecking business ceilings'
);
select ok(
  exists (
    select 1
    from pg_indexes
    where schemaname = 'public'
      and indexname = 'paid_ads_canaries_one_active_per_business_idx'
      and indexdef like '%UNIQUE%'
      and indexdef like '%RECONCILIATION_REQUIRED%'
  ),
  'a partial unique index prevents concurrent active or unresolved canaries per business'
);
select ok(
  exists (
    select 1
    from pg_indexes
    where schemaname = 'public'
      and indexname = 'paid_ads_canary_governors_one_business_per_meta_account_idx'
      and indexdef like '%UNIQUE%'
  ),
  'one Meta ad account can be configured for only one business'
);
select ok(
  exists (
    select 1
    from pg_indexes
    where schemaname = 'public'
      and indexname = 'paid_ads_canaries_one_active_per_meta_account_idx'
      and indexdef like '%UNIQUE%'
      and indexdef like '%RECONCILIATION_REQUIRED%'
  ),
  'one Meta ad account can have only one active or unresolved canary'
);
select ok(
  not paid_ads_canary_private.transition_allowed(
    'RECONCILIATION_REQUIRED',
    'BLOCKED'
  ),
  'an unknown provider outcome cannot leave containment without a verified stop path'
);
select ok(
  pg_get_functiondef('public.prepare_paid_ads_canary_run(uuid,uuid,uuid,uuid)'::regprocedure)
    like '%STOPPED_VERIFIED%last_spend_minor%'
  and pg_get_functiondef('public.reserve_paid_ads_canary_spend_authority(uuid,text,uuid,text,text,timestamp with time zone)'::regprocedure)
    like '%STOPPED_VERIFIED%last_spend_minor%',
  'database spend authorization counts verified historical spend for the Ledger experiment'
);
select ok(
  pg_get_functiondef('paid_ads_canary_private.creative_reviews_are_current(uuid)'::regprocedure)
    like '%review.state = ''APPROVED''%'
  and pg_get_functiondef('paid_ads_canary_private.creative_reviews_are_current(uuid)'::regprocedure)
    like '%membership.role in (''owner'', ''admin'')%'
  and pg_get_functiondef('paid_ads_canary_private.assert_current_evidence(uuid)'::regprocedure)
    like '%creative_reviews_are_current%'
  and pg_get_functiondef('public.record_paid_ads_canary_monitoring_snapshot(uuid,uuid,jsonb,jsonb)'::regprocedure)
    like '%CREATIVE_REVIEW_INVALID%',
  'draft, activation, and monitoring require current authoritative creative reviews'
);
select ok(
  exists (
    select 1 from pg_enum
    where enumtypid = 'public.paid_ads_canary_operation_kind'::regtype
      and enumlabel = 'READ_EXACT_TREE'
  )
  and pg_get_functiondef('paid_ads_canary_private.operation_allowed_in_state(public.paid_ads_canary_operation_kind,public.paid_ads_canary_operation_authority,public.paid_ads_canary_state)'::regprocedure)
    like '%READ_EXACT_TREE%ACTIVATING%RUNNING%READ_ONLY%',
  'exact-tree reads are allowlisted only for activation and running monitoring'
);
select ok(
  pg_get_functiondef('public.transition_paid_ads_canary_run(uuid,public.paid_ads_canary_state,public.paid_ads_canary_state,text,text)'::regprocedure)
    like '%verify-launch-ready-tree%',
  'RUNNING requires a durable launch-ready full-tree receipt'
);
select ok(
  pg_get_functiondef('paid_ads_canary_private.assert_current_execution_authority(uuid,text,uuid,public.paid_ads_canary_state[])'::regprocedure)
    like '%v_canary.starts_at > now()%',
  'provider execution authority is unavailable before the approved schedule starts'
);
select ok(
  pg_get_functiondef('public.record_paid_ads_canary_monitoring_snapshot(uuid,uuid,jsonb,jsonb)'::regprocedure)
    like '%monitor-tree:%'
  and pg_get_functiondef('public.record_paid_ads_canary_monitoring_snapshot(uuid,uuid,jsonb,jsonb)'::regprocedure)
    like '%monitor:%',
  'each monitoring snapshot binds exact-tree and spend receipts to one monitor id'
);
select ok(
  pg_get_functiondef('public.record_paid_ads_canary_monitoring_snapshot(uuid,uuid,jsonb,jsonb)'::regprocedure)
    like '%v_launch_snapshot%'
  and pg_get_functiondef('public.record_paid_ads_canary_monitoring_snapshot(uuid,uuid,jsonb,jsonb)'::regprocedure)
    like '%with recursive measurement_lineage%'
  and pg_get_functiondef('public.record_paid_ads_canary_monitoring_snapshot(uuid,uuid,jsonb,jsonb)'::regprocedure)
    like '%v_definition_drift%'
  and pg_get_functiondef('public.record_paid_ads_canary_monitoring_snapshot(uuid,uuid,jsonb,jsonb)'::regprocedure)
    like '%interval ''15 minutes''%',
  'continuous monitoring accepts only a fresh safe descendant with unchanged definitions'
);
select ok(
  pg_get_functiondef('public.evaluate_paid_ads_canary_heartbeat(uuid,uuid)'::regprocedure)
    like '%MONITOR_HEARTBEAT_STALE%'
  and pg_get_functiondef('public.evaluate_paid_ads_canary_heartbeat(uuid,uuid)'::regprocedure)
    like '%last_monitor_observed_at%'
  and pg_get_functiondef('public.evaluate_paid_ads_canary_heartbeat(uuid,uuid)'::regprocedure)
    like '%STOP_REQUESTED%',
  'a stale persisted heartbeat atomically requests containment'
);
select ok(
  pg_get_functiondef('paid_ads_canary_private.assert_current_evidence(uuid)'::regprocedure)
    like '%quality.status = ''PASS''%'
  and pg_get_functiondef('paid_ads_canary_private.assert_current_evidence(uuid)'::regprocedure)
    like '%quality.comparability = ''COMPARABLE''%'
  and pg_get_functiondef('paid_ads_canary_private.assert_current_evidence(uuid)'::regprocedure)
    like '%v_snapshot.comparability <> ''COMPARABLE''%',
  'canary authorization rejects globally failed or non-comparable Measurement evidence'
);
select ok(
  pg_get_functiondef('public.record_paid_ads_canary_monitoring_snapshot(uuid,uuid,jsonb,jsonb)'::regprocedure)
    like '%quality.status = ''PASS''%'
  and pg_get_functiondef('public.record_paid_ads_canary_monitoring_snapshot(uuid,uuid,jsonb,jsonb)'::regprocedure)
    like '%quality.comparability = ''COMPARABLE''%'
  and pg_get_functiondef('public.record_paid_ads_canary_monitoring_snapshot(uuid,uuid,jsonb,jsonb)'::regprocedure)
    like '%v_snapshot.comparability <> ''COMPARABLE''%',
  'continuous monitoring rejects globally failed or non-comparable Measurement evidence'
);
select has_trigger(
  'public',
  'measurement_metric_definitions',
  'measurement_metric_definition_count_grain',
  'approved conversion-count definitions have a persistent single-grain guard'
);
select has_trigger(
  'public',
  'measurement_financial_entries',
  'measurement_financial_adjustment_lineage',
  'refund-like financial entries have a persistent revenue-lineage guard'
);
select has_trigger(
  'public',
  'measurement_events',
  'measurement_event_lineage_semantics',
  'event corrections, reversals, and supersessions have persistent lineage semantics'
);
select has_trigger(
  'public',
  'measurement_financial_entries',
  'measurement_financial_lineage_semantics',
  'financial corrections, reversals, and refunds have persistent lineage semantics'
);
select has_trigger(
  'public',
  'measurement_quality_assessments',
  'measurement_quality_refund_maturity',
  'quality assessments derive refund maturity at the database boundary'
);
select ok(
  (select count(*) = 3
   from information_schema.columns
   where table_schema = 'public'
     and table_name = 'measurement_quality_assessments'
     and column_name = any(array[
       'refund_observation_horizon_days',
       'refund_observed_through',
       'refund_lineage_complete'
     ]))
  and pg_get_functiondef('paid_ads_canary_private.measurement_snapshot_has_safe_canary_grain(uuid,uuid,uuid)'::regprocedure)
    like '%refund_observation_horizon_days%'
  and pg_get_functiondef('paid_ads_canary_private.measurement_snapshot_has_safe_canary_grain(uuid,uuid,uuid)'::regprocedure)
    like '%occurred_through%'
  and pg_get_functiondef('paid_ads_canary_private.measurement_snapshot_has_safe_canary_grain(uuid,uuid,uuid)'::regprocedure)
    like '%received_through%'
  and pg_get_functiondef('paid_ads_canary_private.enforce_refund_maturity_quality()'::regprocedure)
    like '%occurred_through%'
  and pg_get_functiondef('paid_ads_canary_private.enforce_refund_maturity_quality()'::regprocedure)
    like '%received_through%'
  and pg_get_functiondef('paid_ads_canary_private.measurement_snapshot_has_safe_canary_grain(uuid,uuid,uuid)'::regprocedure)
    like '%adjustment_record%',
  'canary Measurement authority requires occurred and received refund maturity and invalidates omitted later adjustments'
);
select ok(
  pg_get_functiondef('paid_ads_canary_private.measurement_count_grain_is_safe(public.measurement_metric_kind,jsonb,jsonb)'::regprocedure)
    like '%GA4_DAILY_EVENT_AGGREGATE%'
  and pg_get_functiondef('paid_ads_canary_private.measurement_count_grain_is_safe(public.measurement_metric_kind,jsonb,jsonb)'::regprocedure)
    like '%jsonb_array_length%'
  and pg_get_functiondef('paid_ads_canary_private.measurement_event_is_provider_aggregate(text,jsonb,jsonb)'::regprocedure)
    like '%GA4_AGGREGATED_REPORT_NOT_EVENT_LEVEL%'
  and pg_get_functiondef('paid_ads_canary_private.reject_provider_aggregate_event()'::regprocedure)
    like '%Provider aggregate reports cannot become canonical behavioral events%'
  and pg_get_functiondef('paid_ads_canary_private.enforce_aggregate_event_quality()'::regprocedure)
    like '%AGGREGATED_EVENT_GRAIN_UNSAFE%'
  and pg_get_functiondef('paid_ads_canary_private.measurement_snapshot_has_safe_canary_grain(uuid,uuid,uuid)'::regprocedure)
    like '%measurement_event_is_provider_aggregate%'
  and pg_get_functiondef('paid_ads_canary_private.measurement_snapshot_has_safe_canary_grain(uuid,uuid,uuid)'::regprocedure)
    like '%jsonb_array_length(snapshot.attribution_refs) = 0%'
  and pg_get_functiondef('paid_ads_canary_private.measurement_snapshot_has_safe_canary_grain(uuid,uuid,uuid)'::regprocedure)
    like '%record.record_kind = ''ATTRIBUTION_CLAIM''%'
  and pg_get_functiondef('paid_ads_canary_private.reject_unauthoritative_paid_canary_result()'::regprocedure)
    like '%Paid-canary results require a canonical Measurement-derived outcome adapter%'
  and exists (
    select 1
    from pg_catalog.pg_trigger trigger_record
    where trigger_record.tgrelid = 'public.experiment_ledger_results'::regclass
      and trigger_record.tgname = 'experiment_ledger_paid_canary_result_guard'
      and not trigger_record.tgisinternal
  )
  and pg_get_functiondef('paid_ads_canary_private.enforce_financial_adjustment_lineage()'::regprocedure)
    like '%target.entry_kind%REVENUE%'
  and pg_get_functiondef('paid_ads_canary_private.enforce_financial_adjustment_lineage()'::regprocedure)
    like '%Cumulative refund-like adjustments%',
  'Measurement conversion counts, provider aggregates, descriptive attribution, unauthoritative canary outcomes, and negative adjustments fail closed'
);
select ok(
  pg_get_functiondef('paid_ads_canary_private.assert_current_evidence(uuid)'::regprocedure)
    like '%measurement_snapshot_has_safe_canary_grain%'
  and pg_get_functiondef('public.register_closed_loop_decision_authority(uuid,jsonb,text)'::regprocedure)
    like '%measurement_snapshot_has_safe_canary_grain%'
  and pg_get_functiondef('public.create_authoritative_experiment_ledger_draft(uuid,jsonb,text,text)'::regprocedure)
    like '%measurement_snapshot_has_safe_canary_grain%',
  'canary and atomic Ledger authority both reject unsafe Measurement count grains'
);
select ok(
  pg_get_functiondef('paid_ads_canary_private.measurement_snapshot_has_safe_canary_grain(uuid,uuid,uuid)'::regprocedure)
    like '%quality.evaluated_at%'
  and pg_get_functiondef('paid_ads_canary_private.measurement_snapshot_has_safe_canary_grain(uuid,uuid,uuid)'::regprocedure)
    like '%event.received_at%quality.evaluated_at%'
  and pg_get_functiondef('paid_ads_canary_private.measurement_snapshot_has_safe_canary_grain(uuid,uuid,uuid)'::regprocedure)
    like '%entry.received_at%quality.evaluated_at%'
  and pg_get_functiondef('paid_ads_canary_private.measurement_snapshot_has_safe_canary_grain(uuid,uuid,uuid)'::regprocedure)
    like '%latest_watermark%'
  and pg_get_functiondef('paid_ads_canary_private.measurement_snapshot_has_safe_canary_grain(uuid,uuid,uuid)'::regprocedure)
    like '%latest_coverage%',
  'a canary snapshot proves quality after every pinned input plus current watermarks and coverage'
);

select set_config('request.jwt.claim.role', 'service_role', true);
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data
) values (
  'ca000000-0000-4000-8000-000000000001',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'canary-erasure@example.test', 'not-used', now(), '{}', '{}'
);
insert into public.tenants (id, name, slug, created_by) values (
  'ca000000-0000-4000-8000-000000000002',
  'Canary Erasure Tenant',
  'canary-erasure-tenant',
  'ca000000-0000-4000-8000-000000000001'
);
insert into public.tenant_memberships (tenant_id, user_id, role) values (
  'ca000000-0000-4000-8000-000000000002',
  'ca000000-0000-4000-8000-000000000001',
  'owner'
);
insert into public.businesses (id, tenant_id, name, slug, created_by) values (
  'ca000000-0000-4000-8000-000000000003',
  'ca000000-0000-4000-8000-000000000002',
  'Canary Erasure Business',
  'canary-erasure-business',
  'ca000000-0000-4000-8000-000000000001'
);
insert into public.businesses (id, tenant_id, name, slug, created_by) values (
  'ca000000-0000-4000-8000-000000000008',
  'ca000000-0000-4000-8000-000000000002',
  'Canary Measurement Guard Business',
  'canary-measurement-guard-business',
  'ca000000-0000-4000-8000-000000000001'
);
select throws_ok(
  $$insert into public.measurement_metric_definitions (
      id, tenant_id, business_id, metric_key, kind, version, status, owner_id,
      approved_by, approved_at, effective_from, event_names, financial_entry_kinds,
      included_cost_categories, definition_payload, created_by
    ) values (
      'ca000000-0000-4000-8000-000000000005',
      'ca000000-0000-4000-8000-000000000002',
      'ca000000-0000-4000-8000-000000000008',
      'unsafe_aggregate_activation', 'ACTIVATION', 1, 'APPROVED',
      'ca000000-0000-4000-8000-000000000001',
      'ca000000-0000-4000-8000-000000000001', now(), now() - interval '1 hour',
      '["GA4_DAILY_EVENT_AGGREGATE"]'::jsonb, '[]'::jsonb, '[]'::jsonb,
      '{}'::jsonb, 'ca000000-0000-4000-8000-000000000001'
    )$$,
  '23514',
  'Approved count metrics require one non-aggregate event or one financial-entry grain.',
  'an approved count metric cannot treat a GA4 aggregate row as one conversion'
);
insert into public.measurement_financial_entries (
  id, tenant_id, business_id, entry_kind, amount_minor, currency, occurred_at,
  received_at, source_provider, source_identity, source_record_id,
  canonical_idempotency_key, input_hash, lineage_kind, created_by
) values (
  'ca000000-0000-4000-8000-000000000006',
  'ca000000-0000-4000-8000-000000000002',
  'ca000000-0000-4000-8000-000000000008',
  'REVENUE', 100, 'RON', now() - interval '2 hours', now() - interval '2 hours',
  'SYNTHETIC', 'canary-erasure-fixture', 'revenue-1', 'revenue-1', repeat('a', 64),
  'ORIGINAL', 'ca000000-0000-4000-8000-000000000001'
);
select throws_ok(
  $$insert into public.measurement_financial_entries (
      id, tenant_id, business_id, entry_kind, amount_minor, currency, occurred_at,
      received_at, source_provider, source_identity, source_record_id,
      canonical_idempotency_key, input_hash, lineage_kind, lineage_target_id,
      lineage_reason, created_by
    ) values (
      'ca000000-0000-4000-8000-000000000007',
      'ca000000-0000-4000-8000-000000000002',
      'ca000000-0000-4000-8000-000000000008',
      'REFUND', 101, 'RON', now() - interval '1 hour', now() - interval '1 hour',
      'SYNTHETIC', 'canary-erasure-fixture', 'refund-1', 'refund-1', repeat('b', 64),
      'REFUND', 'ca000000-0000-4000-8000-000000000006',
      'synthetic over-refund', 'ca000000-0000-4000-8000-000000000001'
    )$$,
  '23514',
  'Cumulative refund-like adjustments cannot exceed the target revenue.',
  'refund-like Measurement adjustments cannot exceed their revenue lineage'
);
insert into public.paid_ads_canary_events (
  id, tenant_id, business_id, event_type, payload
) values (
  'ca000000-0000-4000-8000-000000000004',
  'ca000000-0000-4000-8000-000000000002',
  'ca000000-0000-4000-8000-000000000003',
  'ERASURE_FIXTURE',
  '{"fictional":true}'::jsonb
);
select throws_ok(
  $$delete from public.paid_ads_canary_events where id = 'ca000000-0000-4000-8000-000000000004'$$,
  '55000',
  'Paid-ads canary events are append-only.',
  'direct audit-event deletion remains forbidden'
);
select lives_ok(
  $$delete from public.businesses where id = 'ca000000-0000-4000-8000-000000000003'$$,
  'business privacy erasure may cascade through paid-canary events'
);
select is(
  (
    select count(*)::integer
    from public.paid_ads_canary_events
    where business_id = 'ca000000-0000-4000-8000-000000000003'
  ),
  0,
  'business privacy erasure removes its paid-canary audit rows'
);

select * from finish();
rollback;
