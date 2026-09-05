begin;
-- Current-schema compatibility coverage; historical pgTAP remains frozen.

select no_plan();

select ok(
  to_regprocedure('public.load_product_brain_context(uuid,text,text,text,integer)') is null,
  'legacy caller-selectable context RPC is absent from public'
);
select ok(
  to_regprocedure('product_brain_private.load_product_brain_context(uuid,text,text,text,integer)') is not null,
  'legacy retrieval implementation exists only as a private helper'
);
select ok(not has_function_privilege(
  'authenticated',
  'product_brain_private.load_product_brain_context(uuid,text,text,text,integer)',
  'execute'
), 'authenticated cannot execute private legacy retrieval');
select ok(not has_function_privilege(
  'anon',
  'product_brain_private.load_product_brain_context(uuid,text,text,text,integer)',
  'execute'
), 'anonymous cannot execute private legacy retrieval');
select ok(not has_function_privilege(
  'service_role',
  'product_brain_private.load_product_brain_context(uuid,text,text,text,integer)',
  'execute'
), 'service role cannot use private legacy retrieval as an API');
select ok(has_function_privilege(
  'authenticated',
  'public.load_product_brain_context_v2(uuid,text,text,uuid,integer)',
  'execute'
), 'authenticated actors may use only ticket-bound v2 retrieval');
select ok(not has_function_privilege(
  'authenticated',
  'public.claim_product_brain_website_ingestion_run_v2(uuid,text)',
  'execute'
), 'authenticated actors cannot claim worker leases');
select ok(has_function_privilege(
  'service_role',
  'public.claim_product_brain_website_ingestion_run_v2(uuid,text)',
  'execute'
), 'service role can use the narrow lease-aware claim');
select ok(not has_function_privilege(
  'service_role',
  'public.claim_product_brain_website_ingestion_run(uuid)',
  'execute'
), 'tokenless Candidate.5 worker claim is retired');
select ok(not exists(
  select 1 from information_schema.columns
  where table_schema = 'public'
    and table_name = 'product_brain_route_plan_tickets'
    and column_name in ('task', 'query')
), 'route tickets retain no raw task or query columns');
select ok(exists(
  select 1 from information_schema.columns
  where table_schema = 'public'
    and table_name = 'product_brain_route_plan_tickets'
    and column_name = 'task_hash'
), 'route tickets store task hashes');
select ok(exists(
  select 1 from information_schema.columns
  where table_schema = 'public'
    and table_name = 'product_brain_route_plan_tickets'
    and column_name = 'query_hash'
), 'route tickets store query hashes');

select set_config('request.jwt.claim.role', 'service_role', true);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data
) values
  ('61000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c6-owner@example.test', 'not-used', now(), '{}', '{}'),
  ('61000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c6-admin@example.test', 'not-used', now(), '{}', '{}'),
  ('61000000-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c6-nonmember@example.test', 'not-used', now(), '{}', '{}');

insert into public.tenants (id, name, slug, created_by)
values (
  '62000000-0000-4000-8000-000000000001',
  'Product Brain Candidate 6 Tenant',
  'product-brain-candidate-6-tenant',
  '61000000-0000-4000-8000-000000000001'
);

insert into public.tenant_memberships (tenant_id, user_id, role)
values
  ('62000000-0000-4000-8000-000000000001', '61000000-0000-4000-8000-000000000001', 'owner'),
  ('62000000-0000-4000-8000-000000000001', '61000000-0000-4000-8000-000000000002', 'admin');

insert into public.businesses (id, tenant_id, name, slug, website_url, created_by)
values
  (
    '63000000-0000-4000-8000-000000000001',
    '62000000-0000-4000-8000-000000000001',
    'Candidate 6 Business',
    'candidate-6-business',
    'https://candidate6.example/',
    '61000000-0000-4000-8000-000000000001'
  ),
  (
    '63000000-0000-4000-8000-000000000002',
    '62000000-0000-4000-8000-000000000001',
    'Candidate 6 Other Business',
    'candidate-6-other-business',
    'https://other-candidate6.example/',
    '61000000-0000-4000-8000-000000000001'
  );

insert into public.business_memberships (tenant_id, business_id, user_id, role)
values
  ('62000000-0000-4000-8000-000000000001', '63000000-0000-4000-8000-000000000001', '61000000-0000-4000-8000-000000000002', 'admin'),
  ('62000000-0000-4000-8000-000000000001', '63000000-0000-4000-8000-000000000002', '61000000-0000-4000-8000-000000000002', 'admin');

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select set_config(
  'product_brain.c6_ticket',
  public.register_product_brain_route_plan(
    '61000000-0000-4000-8000-000000000001',
    '63000000-0000-4000-8000-000000000001',
    'Improve pricing',
    'pricing conversion',
    array['PRICING'],
    array['MC03-ROUTER-008'],
    repeat('a', 64)
  )::text,
  true
);
select ok(current_setting('product_brain.c6_ticket')::uuid is not null,
  'service route authority mints an actor-bound ticket');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000001', true);
select lives_ok(
  format(
    'select public.load_product_brain_context_v2(%L::uuid,%L,%L,%L::uuid,100)',
    '63000000-0000-4000-8000-000000000001',
    'Improve pricing',
    'pricing conversion',
    current_setting('product_brain.c6_ticket')
  ),
  'valid server-minted route ticket is accepted'
);
select throws_ok(
  $$select public.load_product_brain_context_v2(
    '63000000-0000-4000-8000-000000000001', 'Improve pricing', 'wrong query',
    current_setting('product_brain.c6_ticket')::uuid, 100
  )$$,
  '42501',
  'A valid server-owned route-plan ticket is required.',
  'wrong task or query hash is denied'
);
select throws_ok(
  $$select public.load_product_brain_context_v2(
    '63000000-0000-4000-8000-000000000002', 'Improve pricing', 'pricing conversion',
    current_setting('product_brain.c6_ticket')::uuid, 100
  )$$,
  '42501',
  'A valid server-owned route-plan ticket is required.',
  'ticket cannot cross business scope'
);
select throws_ok(
  $$select public.load_product_brain_context_v2(
    '63000000-0000-4000-8000-000000000001', 'Improve pricing', 'pricing conversion',
    '69999999-9999-4999-8999-999999999999', 100
  )$$,
  '42501',
  'A valid server-owned route-plan ticket is required.',
  'random route ticket is denied'
);
select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000002', true);
select throws_ok(
  $$select public.load_product_brain_context_v2(
    '63000000-0000-4000-8000-000000000001', 'Improve pricing', 'pricing conversion',
    current_setting('product_brain.c6_ticket')::uuid, 100
  )$$,
  '42501',
  'A valid server-owned route-plan ticket is required.',
  'ticket cannot cross actor scope'
);
reset role;

update public.product_brain_route_plan_tickets
set expires_at = now() - interval '1 second'
where id = current_setting('product_brain.c6_ticket')::uuid;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000001', true);
select throws_ok(
  $$select public.load_product_brain_context_v2(
    '63000000-0000-4000-8000-000000000001', 'Improve pricing', 'pricing conversion',
    current_setting('product_brain.c6_ticket')::uuid, 100
  )$$,
  '42501',
  'A valid server-owned route-plan ticket is required.',
  'expired route ticket is denied'
);
reset role;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.register_product_brain_route_plan(
  '61000000-0000-4000-8000-000000000001',
  '63000000-0000-4000-8000-000000000001',
  'Cleanup probe',
  'expired route ticket cleanup',
  array['PRICING'],
  array['MC03-ROUTER-008'],
  repeat('b', 64)
);
reset role;
select is(
  (select count(*)::integer from public.product_brain_route_plan_tickets
   where id = current_setting('product_brain.c6_ticket')::uuid),
  0,
  'expired route ticket is deterministically deleted before the next ticket is minted'
);

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000001', true);
select set_config(
  'product_brain.c6_run_a',
  public.create_product_brain_website_ingestion_run(
    '63000000-0000-4000-8000-000000000001',
    'https://candidate6.example/',
    2,
    '61000000-0000-4000-8000-000000000011',
    jsonb_build_object(
      'method', 'USER_ATTESTED', 'actor_id', auth.uid(),
      'attested_at', now(), 'terms_acknowledged', true
    ),
    '{"status":"UNVERIFIED","method":"NONE"}'::jsonb,
    jsonb_build_object('method', 'USER_ATTESTED', 'allowed', true, 'attested_at', now())
  )::text,
  true
);
select is(
  public.create_product_brain_website_ingestion_run(
    '63000000-0000-4000-8000-000000000001',
    'https://candidate6.example/',
    2,
    '61000000-0000-4000-8000-000000000011',
    jsonb_build_object(
      'method', 'USER_ATTESTED', 'actor_id', auth.uid(),
      'attested_at', now(), 'terms_acknowledged', true
    ),
    '{"status":"UNVERIFIED","method":"NONE"}'::jsonb,
    jsonb_build_object('method', 'USER_ATTESTED', 'allowed', true, 'attested_at', now())
  ),
  current_setting('product_brain.c6_run_a')::uuid,
  'one stable submission token returns the same run'
);
select throws_ok(
  $$select public.create_product_brain_website_ingestion_run(
    '63000000-0000-4000-8000-000000000001',
    'https://candidate6.example/different',
    2,
    '61000000-0000-4000-8000-000000000011',
    jsonb_build_object(
      'method', 'USER_ATTESTED', 'actor_id', auth.uid(),
      'attested_at', now(), 'terms_acknowledged', true
    ),
    '{"status":"UNVERIFIED","method":"NONE"}'::jsonb,
    jsonb_build_object('method', 'USER_ATTESTED', 'allowed', true, 'attested_at', now())
  )$$,
  '22023',
  'Idempotency key belongs to a different website ingestion request.',
  'one submission token cannot alias a different request'
);
reset role;

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select set_config(
  'product_brain.c6_claim_a',
  public.claim_product_brain_website_ingestion_run_v2(
    current_setting('product_brain.c6_run_a')::uuid,
    'c6-worker-a'
  )::text,
  true
);
select is(
  current_setting('product_brain.c6_claim_a')::jsonb ->> 'status',
  'RUNNING',
  'queued run acquires a durable lease'
);
select is(
  public.claim_product_brain_website_ingestion_run_v2(
    current_setting('product_brain.c6_run_a')::uuid,
    'c6-worker-b'
  ) ->> 'status',
  'LEASE_HELD',
  'second worker cannot hold an active lease'
);
select set_config(
  'product_brain.c6_expired_lease',
  current_setting('product_brain.c6_claim_a')::jsonb ->> 'lease_token',
  true
);
reset role;
update public.ingestion_runs
set lease_expires_at = now() - interval '1 second'
where id = current_setting('product_brain.c6_run_a')::uuid;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select set_config(
  'product_brain.c6_claim_a',
  public.claim_product_brain_website_ingestion_run_v2(
    current_setting('product_brain.c6_run_a')::uuid,
    'c6-worker-reclaimer'
  )::text,
  true
);
select isnt(
  current_setting('product_brain.c6_claim_a')::jsonb ->> 'lease_token',
  current_setting('product_brain.c6_expired_lease'),
  'expired lease is reclaimed with a new token'
);
select set_config(
  'product_brain.c6_lease_a',
  current_setting('product_brain.c6_claim_a')::jsonb ->> 'lease_token',
  true
);
select throws_ok(
  $$select public.plan_product_brain_website_ingestion_pages(
    current_setting('product_brain.c6_run_a')::uuid,
    current_setting('product_brain.c6_lease_a')::uuid,
    '[{"source_url":"https://outside.example/","page_kind":"HOMEPAGE"}]'::jsonb
  )$$,
  '22023',
  'Planned page escaped the run-owned HTTPS origin.',
  'worker cannot escape run-owned URL scope'
);
select is(
  jsonb_array_length(public.plan_product_brain_website_ingestion_pages(
    current_setting('product_brain.c6_run_a')::uuid,
    current_setting('product_brain.c6_lease_a')::uuid,
    '[{"source_url":"https://candidate6.example/","page_kind":"HOMEPAGE"},{"source_url":"https://candidate6.example/pricing","page_kind":"PRICING"}]'::jsonb
  )),
  2,
  'bounded page plan is persisted before extraction'
);
select cmp_ok(
  public.heartbeat_product_brain_website_ingestion_run(
    current_setting('product_brain.c6_run_a')::uuid,
    current_setting('product_brain.c6_lease_a')::uuid
  ),
  '>',
  now(),
  'heartbeat extends a current lease'
);
select is(
  public.checkpoint_product_brain_website_page_v2(
    current_setting('product_brain.c6_run_a')::uuid,
    current_setting('product_brain.c6_lease_a')::uuid,
    'https://candidate6.example/',
    'https://candidate6.example/',
    repeat('1', 64),
    'HOMEPAGE',
    now(),
    '[{"candidate_type":"PRODUCT","payload":{"claim_category":"PRODUCT","value":"Candidate 6 product"},"confidence":0.8,"source_locator":"HTML:title"}]'::jsonb,
    '{"parser_version":"PB11_BOUNDED_WEBSITE_V1","raw_html_retained":false}'::jsonb
  ) ->> 'page_state',
  'STAGED',
  'first page is checkpointed immediately'
);
select is(
  public.checkpoint_product_brain_website_page_v2(
    current_setting('product_brain.c6_run_a')::uuid,
    current_setting('product_brain.c6_lease_a')::uuid,
    'https://candidate6.example/pricing',
    'https://candidate6.example/pricing',
    repeat('2', 64),
    'PRICING',
    now(),
    '[{"candidate_type":"PRICING","payload":{"claim_category":"PUBLISHED_LIST_PRICE","value":"49 USD"},"confidence":0.8,"source_locator":"HTML:title"}]'::jsonb,
    '{"parser_version":"PB11_BOUNDED_WEBSITE_V1","raw_html_retained":false}'::jsonb
  ) ->> 'page_state',
  'STAGED',
  'second page is checkpointed independently'
);
select is(
  public.finish_product_brain_website_ingestion_v2(
    current_setting('product_brain.c6_run_a')::uuid,
    current_setting('product_brain.c6_lease_a')::uuid,
    'SUCCEEDED',
    null
  ),
  current_setting('product_brain.c6_run_a')::uuid,
  'run succeeds only after every persisted page is complete'
);
select is(
  public.claim_product_brain_website_ingestion_run_v2(
    current_setting('product_brain.c6_run_a')::uuid,
    'c6-terminal-replay'
  ) ->> 'status',
  'SUCCEEDED',
  'terminal worker replay is a no-op'
);
reset role;

-- Revoking the original requester after completion cannot rewrite terminal history.
update public.business_memberships
set role = 'owner'
where business_id = '63000000-0000-4000-8000-000000000001'
  and user_id = '61000000-0000-4000-8000-000000000002';
delete from public.business_memberships
where business_id = '63000000-0000-4000-8000-000000000001'
  and user_id = '61000000-0000-4000-8000-000000000001';
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select is(
  public.claim_product_brain_website_ingestion_run_v2(
    current_setting('product_brain.c6_run_a')::uuid,
    'c6-terminal-replay-after-access-revocation'
  ) ->> 'status',
  'SUCCEEDED',
  'access revocation cannot downgrade a terminal run'
);
reset role;
select is(
  (select status::text from public.ingestion_runs
   where id = current_setting('product_brain.c6_run_a')::uuid),
  'SUCCEEDED',
  'terminal run history remains immutable after access revocation'
);
insert into public.business_memberships (tenant_id, business_id, user_id, role)
values (
  '62000000-0000-4000-8000-000000000001',
  '63000000-0000-4000-8000-000000000001',
  '61000000-0000-4000-8000-000000000001',
  'owner'
);
update public.business_memberships
set role = 'admin'
where business_id = '63000000-0000-4000-8000-000000000001'
  and user_id = '61000000-0000-4000-8000-000000000002';

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000001', true);
select set_config(
  'product_brain.c6_candidate_a',
  (select candidate.id::text
   from public.extraction_candidates candidate
   join public.ingestion_items item on item.id = candidate.ingestion_item_id
   where item.ingestion_run_id = current_setting('product_brain.c6_run_a')::uuid
     and candidate.candidate_type = 'PRICING'
   limit 1),
  true
);
select is(
  public.review_product_brain_candidate(
    current_setting('product_brain.c6_candidate_a')::uuid,
    'CONFIRM',
    null
  ),
  current_setting('product_brain.c6_candidate_a')::uuid,
  'owner confirms a successful-run candidate'
);
select set_config(
  'product_brain.c6_evidence_a',
  (select confirmation_evidence_id::text from public.extraction_candidates
   where id = current_setting('product_brain.c6_candidate_a')::uuid),
  true
);
select set_config(
  'product_brain.c6_fact_a',
  public.confirm_product_fact_from_evidence(
    current_setting('product_brain.c6_evidence_a')::uuid,
    'candidate 6 listed price',
    'Candidate 6 listed price'
  )::text,
  true
);
select is(
  public.confirm_product_fact_from_evidence(
    current_setting('product_brain.c6_evidence_a')::uuid,
    '  CANDIDATE   6 LISTED PRICE ',
    'Candidate 6 listed price replay'
  ),
  current_setting('product_brain.c6_fact_a')::uuid,
  'fact confirmation replay returns the existing fact ID'
);
select is(
  (select count(*)::integer from public.business_facts
   where business_id = '63000000-0000-4000-8000-000000000001'
     and primary_evidence_id = current_setting('product_brain.c6_evidence_a')::uuid
     and fact_key = 'candidate 6 listed price'
     and archived_at is null),
  1,
  'fact confirmation replay creates one active fact'
);
select ok(exists(
  select 1 from public.audit_logs
  where action = 'product_fact.confirmation_replayed'
    and entity_id = current_setting('product_brain.c6_fact_a')::uuid
), 'fact replay is distinguished in the audit log');
reset role;

with inserted as (
  insert into public.ingestion_runs (
    tenant_id, business_id, source_kind, status, requested_by, metadata
  ) values (
    '62000000-0000-4000-8000-000000000001',
    '63000000-0000-4000-8000-000000000001',
    'MANUAL_IMPORT',
    'QUEUED',
    '61000000-0000-4000-8000-000000000001',
    '{}'::jsonb
  )
  returning id
)
select set_config('product_brain.c6_nonwebsite_run', id::text, true)
from inserted;
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000001', true);
select throws_ok(
  $$select public.cancel_product_brain_website_ingestion(
    current_setting('product_brain.c6_nonwebsite_run')::uuid
  )$$,
  '42501',
  'The website ingestion run is not available to this actor.',
  'website cancellation cannot mutate another ingestion pipeline'
);
reset role;
select is(
  (select status::text from public.ingestion_runs
   where id = current_setting('product_brain.c6_nonwebsite_run')::uuid),
  'QUEUED',
  'non-website ingestion remains untouched'
);

update public.sources source
set rights_expires_at = now() - interval '1 second'
where source.id = (
  select version.source_id
  from public.business_evidence evidence
  join public.source_versions version on version.id = evidence.source_version_id
  where evidence.id = current_setting('product_brain.c6_evidence_a')::uuid
);
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000001', true);
select throws_ok(
  $$select public.confirm_product_fact_from_evidence(
    current_setting('product_brain.c6_evidence_a')::uuid,
    'expired source rights fact',
    'Expired source rights fact'
  )$$,
  '42501',
  'Evidence is not current authoritative fact-promotion evidence.',
  'expired source rights cannot support a new fact'
);
reset role;
update public.sources source
set rights_expires_at = null
where source.id = (
  select version.source_id
  from public.business_evidence evidence
  join public.source_versions version on version.id = evidence.source_version_id
  where evidence.id = current_setting('product_brain.c6_evidence_a')::uuid
);

-- Same URL/hash/parser reuses the current item, while the same bytes at a
-- different URL receive distinct provenance. Neither case expires the fact.
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000001', true);
select set_config(
  'product_brain.c6_unchanged_run',
  public.create_product_brain_website_ingestion_run(
    '63000000-0000-4000-8000-000000000001', 'https://candidate6.example/', 2,
    '61000000-0000-4000-8000-000000000019',
    jsonb_build_object('method','USER_ATTESTED','actor_id',auth.uid(),'attested_at',now(),'terms_acknowledged',true),
    '{"status":"UNVERIFIED","method":"NONE"}'::jsonb,
    jsonb_build_object('method','USER_ATTESTED','allowed',true,'attested_at',now())
  )::text,
  true
);
reset role;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select set_config(
  'product_brain.c6_unchanged_claim',
  public.claim_product_brain_website_ingestion_run_v2(
    current_setting('product_brain.c6_unchanged_run')::uuid, 'c6-unchanged-worker'
  )::text,
  true
);
select public.plan_product_brain_website_ingestion_pages(
  current_setting('product_brain.c6_unchanged_run')::uuid,
  (current_setting('product_brain.c6_unchanged_claim')::jsonb ->> 'lease_token')::uuid,
  '[{"source_url":"https://candidate6.example/pricing","page_kind":"PRICING"},{"source_url":"https://candidate6.example/same-html","page_kind":"OTHER"}]'::jsonb
);
select is(
  public.checkpoint_product_brain_website_page_v2(
    current_setting('product_brain.c6_unchanged_run')::uuid,
    (current_setting('product_brain.c6_unchanged_claim')::jsonb ->> 'lease_token')::uuid,
    'https://candidate6.example/pricing', 'https://candidate6.example/pricing',
    repeat('2',64), 'PRICING', now(), '[]'::jsonb,
    '{"parser_version":"PB11_BOUNDED_WEBSITE_V1"}'::jsonb
  ) ->> 'page_state',
  'UNCHANGED',
  'same URL, hash, and parser reuse the current canonical item'
);
select is(
  public.checkpoint_product_brain_website_page_v2(
    current_setting('product_brain.c6_unchanged_run')::uuid,
    (current_setting('product_brain.c6_unchanged_claim')::jsonb ->> 'lease_token')::uuid,
    'https://candidate6.example/same-html', 'https://candidate6.example/same-html',
    repeat('2',64), 'OTHER', now(), '[]'::jsonb,
    '{"parser_version":"PB11_BOUNDED_WEBSITE_V1"}'::jsonb
  ) ->> 'page_state',
  'STAGED',
  'identical HTML at a different URL receives a separate canonical item'
);
select public.finish_product_brain_website_ingestion_v2(
  current_setting('product_brain.c6_unchanged_run')::uuid,
  (current_setting('product_brain.c6_unchanged_claim')::jsonb ->> 'lease_token')::uuid,
  'SUCCEEDED', null
);
reset role;
select isnt(
  (select source_version_id::text from public.ingestion_run_pages
   where ingestion_run_id = current_setting('product_brain.c6_unchanged_run')::uuid
     and planned_url = 'https://candidate6.example/pricing'),
  (select source_version_id::text from public.ingestion_run_pages
   where ingestion_run_id = current_setting('product_brain.c6_unchanged_run')::uuid
     and planned_url = 'https://candidate6.example/same-html'),
  'same bytes on distinct URLs preserve distinct source-version provenance'
);
select ok(
  (select valid_until is null from public.business_facts
   where id = current_setting('product_brain.c6_fact_a')::uuid),
  'unchanged content leaves the current fact current'
);

-- A changed successful page supersedes only prior successful canonical history.
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000001', true);
select set_config(
  'product_brain.c6_run_b',
  public.create_product_brain_website_ingestion_run(
    '63000000-0000-4000-8000-000000000001', 'https://candidate6.example/', 1,
    '61000000-0000-4000-8000-000000000012',
    jsonb_build_object('method','USER_ATTESTED','actor_id',auth.uid(),'attested_at',now(),'terms_acknowledged',true),
    '{"status":"UNVERIFIED","method":"NONE"}'::jsonb,
    jsonb_build_object('method','USER_ATTESTED','allowed',true,'attested_at',now())
  )::text,
  true
);
reset role;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select set_config('product_brain.c6_claim_b', public.claim_product_brain_website_ingestion_run_v2(
  current_setting('product_brain.c6_run_b')::uuid, 'c6-worker-b')::text, true);
select set_config('product_brain.c6_lease_b', current_setting('product_brain.c6_claim_b')::jsonb ->> 'lease_token', true);
select public.plan_product_brain_website_ingestion_pages(
  current_setting('product_brain.c6_run_b')::uuid,
  current_setting('product_brain.c6_lease_b')::uuid,
  '[{"source_url":"https://candidate6.example/pricing","page_kind":"PRICING"}]'::jsonb
);
select is(
  public.checkpoint_product_brain_website_page_v2(
    current_setting('product_brain.c6_run_b')::uuid,
    current_setting('product_brain.c6_lease_b')::uuid,
    'https://candidate6.example/pricing',
    'https://candidate6.example/pricing',
    repeat('3', 64),
    'PRICING', now(),
    '[{"candidate_type":"PRICING","payload":{"claim_category":"PUBLISHED_LIST_PRICE","value":"59 USD"},"confidence":0.8,"source_locator":"HTML:title"}]'::jsonb,
    '{"parser_version":"PB11_BOUNDED_WEBSITE_V1"}'::jsonb
  ) ->> 'page_state',
  'STAGED',
  'changed page is safely checkpointed before prior history is retired'
);
select public.finish_product_brain_website_ingestion_v2(
  current_setting('product_brain.c6_run_b')::uuid,
  current_setting('product_brain.c6_lease_b')::uuid,
  'SUCCEEDED', null
);
reset role;
select ok(exists(
  select 1 from public.ingestion_items
  where ingestion_run_id = current_setting('product_brain.c6_run_a')::uuid
    and source_url = 'https://candidate6.example/pricing'
    and superseded_at is not null
), 'older successful same-URL item is superseded');
select ok((
  select valid_until <= now() from public.business_facts
  where id = current_setting('product_brain.c6_fact_a')::uuid
), 'fact linked to changed prior evidence is expired');
select is(
  (select status::text from public.extraction_candidates candidate
   join public.ingestion_items item on item.id = candidate.ingestion_item_id
   where item.ingestion_run_id = current_setting('product_brain.c6_run_b')::uuid limit 1),
  'PENDING',
  'new changed-page candidate remains review-gated'
);

-- Archived ingestion sources are never reused. A fresh governed source carries
-- overlapping runs, and successful finish order leaves one canonical lineage.
select set_config(
  'product_brain.c6_archived_source',
  (select version.source_id::text
   from public.source_versions version
   join public.ingestion_items item on item.source_version_id = version.id
   where item.ingestion_run_id = current_setting('product_brain.c6_run_b')::uuid
   limit 1),
  true
);
update public.sources
set archived_at = now()
where id = current_setting('product_brain.c6_archived_source')::uuid;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000001', true);
select set_config('product_brain.c6_overlap_old', public.create_product_brain_website_ingestion_run(
  '63000000-0000-4000-8000-000000000001', 'https://candidate6.example/', 1,
  '61000000-0000-4000-8000-000000000014',
  jsonb_build_object('method','USER_ATTESTED','actor_id',auth.uid(),'attested_at',now(),'terms_acknowledged',true),
  '{"status":"UNVERIFIED","method":"NONE"}'::jsonb,
  jsonb_build_object('method','USER_ATTESTED','allowed',true,'attested_at',now())
)::text, true);
select set_config('product_brain.c6_overlap_new', public.create_product_brain_website_ingestion_run(
  '63000000-0000-4000-8000-000000000001', 'https://candidate6.example/', 1,
  '61000000-0000-4000-8000-000000000015',
  jsonb_build_object('method','USER_ATTESTED','actor_id',auth.uid(),'attested_at',now(),'terms_acknowledged',true),
  '{"status":"UNVERIFIED","method":"NONE"}'::jsonb,
  jsonb_build_object('method','USER_ATTESTED','allowed',true,'attested_at',now())
)::text, true);
reset role;

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select set_config('product_brain.c6_overlap_old_claim', public.claim_product_brain_website_ingestion_run_v2(
  current_setting('product_brain.c6_overlap_old')::uuid, 'c6-overlap-old')::text, true);
select set_config('product_brain.c6_overlap_new_claim', public.claim_product_brain_website_ingestion_run_v2(
  current_setting('product_brain.c6_overlap_new')::uuid, 'c6-overlap-new')::text, true);
select public.plan_product_brain_website_ingestion_pages(
  current_setting('product_brain.c6_overlap_old')::uuid,
  (current_setting('product_brain.c6_overlap_old_claim')::jsonb ->> 'lease_token')::uuid,
  '[{"source_url":"https://candidate6.example/overlap","page_kind":"OTHER"}]'::jsonb
);
select public.plan_product_brain_website_ingestion_pages(
  current_setting('product_brain.c6_overlap_new')::uuid,
  (current_setting('product_brain.c6_overlap_new_claim')::jsonb ->> 'lease_token')::uuid,
  '[{"source_url":"https://candidate6.example/overlap","page_kind":"OTHER"}]'::jsonb
);
select public.checkpoint_product_brain_website_page_v2(
  current_setting('product_brain.c6_overlap_old')::uuid,
  (current_setting('product_brain.c6_overlap_old_claim')::jsonb ->> 'lease_token')::uuid,
  'https://candidate6.example/overlap', 'https://candidate6.example/overlap',
  repeat('7',64), 'OTHER', now(),
  '[{"candidate_type":"PRODUCT","payload":{"claim_category":"PRODUCT","value":"old overlap"},"confidence":0.8}]'::jsonb,
  '{"parser_version":"PB11_BOUNDED_WEBSITE_V1"}'::jsonb
);
reset role;
update public.ingestion_items
set created_at = clock_timestamp() - interval '1 minute'
where ingestion_run_id = current_setting('product_brain.c6_overlap_old')::uuid;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.checkpoint_product_brain_website_page_v2(
  current_setting('product_brain.c6_overlap_new')::uuid,
  (current_setting('product_brain.c6_overlap_new_claim')::jsonb ->> 'lease_token')::uuid,
  'https://candidate6.example/overlap', 'https://candidate6.example/overlap',
  repeat('8',64), 'OTHER', now(),
  '[{"candidate_type":"PRODUCT","payload":{"claim_category":"PRODUCT","value":"new overlap"},"confidence":0.8}]'::jsonb,
  '{"parser_version":"PB11_BOUNDED_WEBSITE_V1"}'::jsonb
);
select public.finish_product_brain_website_ingestion_v2(
  current_setting('product_brain.c6_overlap_new')::uuid,
  (current_setting('product_brain.c6_overlap_new_claim')::jsonb ->> 'lease_token')::uuid,
  'SUCCEEDED', null
);
select public.finish_product_brain_website_ingestion_v2(
  current_setting('product_brain.c6_overlap_old')::uuid,
  (current_setting('product_brain.c6_overlap_old_claim')::jsonb ->> 'lease_token')::uuid,
  'SUCCEEDED', null
);
reset role;
select is(
  (select count(*)::integer from public.ingestion_items item
   join public.ingestion_runs run on run.id = item.ingestion_run_id
   where item.business_id = '63000000-0000-4000-8000-000000000001'
     and item.source_url = 'https://candidate6.example/overlap'
     and item.superseded_at is null
     and run.status = 'SUCCEEDED'),
  1,
  'overlapping successful changed-page runs leave one canonical lineage'
);
select ok(exists(
  select 1 from public.ingestion_items
  where ingestion_run_id = current_setting('product_brain.c6_overlap_old')::uuid
    and superseded_at is not null
), 'older overlapping lineage is retired even when it finishes last');
select isnt(
  (select version.source_id::text
   from public.ingestion_items item
   join public.source_versions version on version.id = item.source_version_id
   where item.ingestion_run_id = current_setting('product_brain.c6_overlap_new')::uuid
   limit 1),
  current_setting('product_brain.c6_archived_source'),
  'archived website source is not reused for new ingestion'
);

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000001', true);
select set_config('product_brain.c6_parser_run', public.create_product_brain_website_ingestion_run(
  '63000000-0000-4000-8000-000000000001', 'https://candidate6.example/', 1,
  '61000000-0000-4000-8000-000000000016',
  jsonb_build_object('method','USER_ATTESTED','actor_id',auth.uid(),'attested_at',now(),'terms_acknowledged',true),
  '{"status":"UNVERIFIED","method":"NONE"}'::jsonb,
  jsonb_build_object('method','USER_ATTESTED','allowed',true,'attested_at',now())
)::text, true);
reset role;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select set_config('product_brain.c6_parser_claim', public.claim_product_brain_website_ingestion_run_v2(
  current_setting('product_brain.c6_parser_run')::uuid, 'c6-parser-change')::text, true);
select public.plan_product_brain_website_ingestion_pages(
  current_setting('product_brain.c6_parser_run')::uuid,
  (current_setting('product_brain.c6_parser_claim')::jsonb ->> 'lease_token')::uuid,
  '[{"source_url":"https://candidate6.example/overlap","page_kind":"OTHER"}]'::jsonb
);
select public.checkpoint_product_brain_website_page_v2(
  current_setting('product_brain.c6_parser_run')::uuid,
  (current_setting('product_brain.c6_parser_claim')::jsonb ->> 'lease_token')::uuid,
  'https://candidate6.example/overlap', 'https://candidate6.example/overlap',
  repeat('8',64), 'OTHER', now(),
  '[{"candidate_type":"PRODUCT","payload":{"claim_category":"PRODUCT","value":"parser reprocess"},"confidence":0.8}]'::jsonb,
  '{"parser_version":"PB11_BOUNDED_WEBSITE_V2"}'::jsonb
);
select public.finish_product_brain_website_ingestion_v2(
  current_setting('product_brain.c6_parser_run')::uuid,
  (current_setting('product_brain.c6_parser_claim')::jsonb ->> 'lease_token')::uuid,
  'SUCCEEDED', null
);
reset role;
select is(
  (select count(*)::integer
   from public.ingestion_items item
   join public.ingestion_runs run on run.id = item.ingestion_run_id
   where item.business_id = '63000000-0000-4000-8000-000000000001'
     and item.source_url = 'https://candidate6.example/overlap'
     and item.content_hash = repeat('8',64)
     and item.superseded_at is null
     and run.status = 'SUCCEEDED'),
  2,
  'parser-only reprocessing keeps identical-content history current'
);

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000001', true);
select throws_ok(
  $$select public.confirm_product_fact_from_evidence(
    current_setting('product_brain.c6_evidence_a')::uuid,
    'obsolete evidence replay',
    'Obsolete evidence replay'
  )$$,
  '42501',
  'Evidence is not current authoritative fact-promotion evidence.',
  'superseded evidence cannot support a new fact'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000001', true);
select set_config(
  'product_brain.c6_candidate_b',
  (select candidate.id::text
   from public.extraction_candidates candidate
   join public.ingestion_items item on item.id = candidate.ingestion_item_id
   where item.ingestion_run_id = current_setting('product_brain.c6_run_b')::uuid
   limit 1),
  true
);
select public.review_product_brain_candidate(
  current_setting('product_brain.c6_candidate_b')::uuid,
  'CONFIRM', null
);
select set_config(
  'product_brain.c6_evidence_b',
  (select confirmation_evidence_id::text from public.extraction_candidates
   where id = current_setting('product_brain.c6_candidate_b')::uuid),
  true
);
reset role;

update public.ingestion_runs set status = 'RUNNING'
where id = current_setting('product_brain.c6_run_b')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000001', true);
select throws_ok(
  $$select public.confirm_product_fact_from_evidence(
    current_setting('product_brain.c6_evidence_b')::uuid, 'running run fact', 'Running run fact'
  )$$,
  '42501',
  'Evidence is not current authoritative fact-promotion evidence.',
  'RUNNING-run evidence cannot create a fact'
);
reset role;
update public.ingestion_runs set status = 'FAILED'
where id = current_setting('product_brain.c6_run_b')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000001', true);
select throws_ok(
  $$select public.confirm_product_fact_from_evidence(
    current_setting('product_brain.c6_evidence_b')::uuid, 'failed run fact', 'Failed run fact'
  )$$,
  '42501',
  'Evidence is not current authoritative fact-promotion evidence.',
  'failed-run evidence cannot create a fact'
);
reset role;
update public.ingestion_runs set status = 'CANCELLED'
where id = current_setting('product_brain.c6_run_b')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000001', true);
select throws_ok(
  $$select public.confirm_product_fact_from_evidence(
    current_setting('product_brain.c6_evidence_b')::uuid, 'cancelled run fact', 'Cancelled run fact'
  )$$,
  '42501',
  'Evidence is not current authoritative fact-promotion evidence.',
  'cancelled-run evidence cannot create a fact'
);
reset role;
update public.ingestion_runs set status = 'SUCCEEDED'
where id = current_setting('product_brain.c6_run_b')::uuid;
with inserted as (
  insert into public.business_evidence (
    tenant_id, business_id, evidence_kind, claim_category, source_kind,
    verification_method, source_version_id, asserted_value, asserted_statement,
    original_value_hash, corrected_value, target_record_table, target_record_id,
    reviewer_id, reviewed_at, observed_at, expires_at, metadata, created_by
  )
  select
    evidence.tenant_id, evidence.business_id, evidence.evidence_kind,
    evidence.claim_category, evidence.source_kind, evidence.verification_method,
    evidence.source_version_id, evidence.asserted_value, evidence.asserted_statement,
    evidence.original_value_hash, evidence.corrected_value,
    evidence.target_record_table,
    current_setting('product_brain.c6_candidate_b')::uuid,
    evidence.reviewer_id, evidence.reviewed_at, evidence.observed_at,
    evidence.expires_at, evidence.metadata, evidence.created_by
  from public.business_evidence evidence
  where evidence.id = current_setting('product_brain.c6_evidence_b')::uuid
  returning id
)
select set_config('product_brain.c6_mismatched_evidence', id::text, true)
from inserted;
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000001', true);
select throws_ok(
  $$select public.confirm_product_fact_from_evidence(
    current_setting('product_brain.c6_mismatched_evidence')::uuid,
    'mismatched evidence fact', 'Mismatched evidence fact'
  )$$,
  '42501',
  'Evidence is not current authoritative fact-promotion evidence.',
  'mismatched candidate and evidence links are denied'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000001', true);
select set_config(
  'product_brain.c6_cancel_run',
  public.create_product_brain_website_ingestion_run(
    '63000000-0000-4000-8000-000000000001', 'https://candidate6.example/', 1,
    '61000000-0000-4000-8000-000000000013',
    jsonb_build_object('method','USER_ATTESTED','actor_id',auth.uid(),'attested_at',now(),'terms_acknowledged',true),
    '{"status":"UNVERIFIED","method":"NONE"}'::jsonb,
    jsonb_build_object('method','USER_ATTESTED','allowed',true,'attested_at',now())
  )::text,
  true
);
reset role;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select set_config(
  'product_brain.c6_cancel_claim',
  public.claim_product_brain_website_ingestion_run_v2(
    current_setting('product_brain.c6_cancel_run')::uuid, 'c6-cancel-worker'
  )::text,
  true
);
select public.plan_product_brain_website_ingestion_pages(
  current_setting('product_brain.c6_cancel_run')::uuid,
  (current_setting('product_brain.c6_cancel_claim')::jsonb ->> 'lease_token')::uuid,
  '[{"source_url":"https://candidate6.example/cancelled","page_kind":"OTHER"}]'::jsonb
);
reset role;
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000001', true);
select public.cancel_product_brain_website_ingestion(
  current_setting('product_brain.c6_cancel_run')::uuid
);
reset role;
create function pg_temp.product_brain_cancelled_checkpoint_is_denied()
returns boolean
language plpgsql
as $$
begin
  perform public.checkpoint_product_brain_website_page_v2(
    current_setting('product_brain.c6_cancel_run')::uuid,
    (current_setting('product_brain.c6_cancel_claim')::jsonb ->> 'lease_token')::uuid,
    'https://candidate6.example/cancelled',
    'https://candidate6.example/cancelled',
    repeat('9',64), 'OTHER', now(), '[]'::jsonb,
    '{"parser_version":"PB11_BOUNDED_WEBSITE_V1"}'::jsonb
  );
  return false;
exception
  when sqlstate '57014' then
    return sqlerrm = 'Cancelled website ingestion cannot continue.';
end;
$$;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select ok(
  pg_temp.product_brain_cancelled_checkpoint_is_denied(),
  'cancelled run cannot checkpoint another page'
);
reset role;

-- Last-owner operations serialize on the business row and cannot reach zero.
update public.business_memberships
set role = 'owner'
where business_id = '63000000-0000-4000-8000-000000000001'
  and user_id = '61000000-0000-4000-8000-000000000002';
select lives_ok(
  $$delete from public.business_memberships
    where business_id = '63000000-0000-4000-8000-000000000001'
      and user_id = '61000000-0000-4000-8000-000000000001'$$,
  'one of two owners may be removed'
);
select throws_ok(
  $$update public.business_memberships set role = 'admin'
    where business_id = '63000000-0000-4000-8000-000000000001'
      and user_id = '61000000-0000-4000-8000-000000000002'$$,
  '23514',
  'An active business must retain at least one active owner.',
  'last owner cannot be demoted'
);
select throws_ok(
  $$delete from public.tenant_memberships
    where tenant_id = '62000000-0000-4000-8000-000000000001'
      and user_id = '61000000-0000-4000-8000-000000000002'$$,
  '23514',
  'An active business must retain at least one active owner.',
  'tenant-membership cascade cannot remove the final active business owner'
);
select throws_ok(
  $$update public.business_memberships
    set user_id = '61000000-0000-4000-8000-000000000003'
    where business_id = '63000000-0000-4000-8000-000000000001'
      and user_id = '61000000-0000-4000-8000-000000000002'$$,
  '23514',
  'An active business must retain at least one active owner.',
  'final owner cannot be replaced with a user lacking tenant membership'
);

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000002', true);
select set_config('product_brain.c6_archive_run', public.create_product_brain_website_ingestion_run(
  '63000000-0000-4000-8000-000000000001', 'https://candidate6.example/', 1,
  '61000000-0000-4000-8000-000000000017',
  jsonb_build_object('method','USER_ATTESTED','actor_id',auth.uid(),'attested_at',now(),'terms_acknowledged',true),
  '{"status":"UNVERIFIED","method":"NONE"}'::jsonb,
  jsonb_build_object('method','USER_ATTESTED','allowed',true,'attested_at',now())
)::text, true);
reset role;
update public.businesses
set archived_at = now()
where id = '63000000-0000-4000-8000-000000000001';
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select is(
  public.claim_product_brain_website_ingestion_run_v2(
    current_setting('product_brain.c6_archive_run')::uuid,
    'c6-archived-business-worker'
  ) ->> 'status',
  'CANCELLED',
  'queued work is cancelled when its business has been archived'
);
reset role;
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000002', true);
select throws_ok(
  $$select public.create_product_brain_website_ingestion_run(
    '63000000-0000-4000-8000-000000000001', 'https://candidate6.example/', 1,
    '61000000-0000-4000-8000-000000000018',
    jsonb_build_object('method','USER_ATTESTED','actor_id',auth.uid(),'attested_at',now(),'terms_acknowledged',true),
    '{"status":"UNVERIFIED","method":"NONE"}'::jsonb,
    jsonb_build_object('method','USER_ATTESTED','allowed',true,'attested_at',now())
  )$$,
  '23514',
  'Website ingestion requires an active business.',
  'archived business cannot queue new website ingestion'
);
reset role;
select lives_ok(
  $$delete from public.business_memberships
    where business_id = '63000000-0000-4000-8000-000000000001'
      and user_id = '61000000-0000-4000-8000-000000000002'$$,
  'archived business may have zero owners under its separate governed lifecycle'
);

select * from finish();
rollback;
