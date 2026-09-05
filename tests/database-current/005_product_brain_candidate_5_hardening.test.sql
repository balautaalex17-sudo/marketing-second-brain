begin;
-- Current-schema compatibility coverage; historical pgTAP remains frozen.

select plan(74);

select ok(exists(
  select 1
  from pg_constraint
  where conname = 'business_memberships_tenant_membership_fkey'
    and convalidated
), 'business membership is backed by a validated active-tenant foreign key');
select ok(
  (select relrowsecurity from pg_class where oid = 'public.ingestion_run_pages'::regclass),
  'durable website page checkpoints have RLS enabled'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.product_brain_route_plan_tickets'::regclass),
  'server route-plan tickets have RLS enabled'
);
select ok(exists(
  select 1
  from pg_enum
  where enumtypid = 'public.product_evidence_kind'::regtype
    and enumlabel = 'USER_CONFIRMATION'
), 'candidate confirmation has a distinct evidence kind');
select ok(has_function_privilege(
  'authenticated',
  'public.create_product_brain_website_ingestion_run(uuid,text,integer,text,jsonb,jsonb,jsonb)',
  'execute'
), 'authenticated actors can queue website ingestion');
select ok(not has_function_privilege(
  'authenticated',
  'public.claim_product_brain_website_ingestion_run_v2(uuid,text)',
  'execute'
), 'authenticated actors cannot invoke the website worker claim');
select ok(has_function_privilege(
  'service_role',
  'public.claim_product_brain_website_ingestion_run_v2(uuid,text)',
  'execute'
), 'service role can invoke the narrow website worker claim');
select ok(not has_function_privilege(
  'authenticated',
  'public.register_product_brain_route_plan(uuid,uuid,text,text,text[],text[],text)',
  'execute'
), 'authenticated actors cannot mint canonical route-plan tickets');
select ok(has_function_privilege(
  'service_role',
  'public.register_product_brain_route_plan(uuid,uuid,text,text,text[],text[],text)',
  'execute'
), 'service role can invoke only the narrow route-plan registration boundary');
select ok(not has_table_privilege(
  'authenticated',
  'public.product_brain_route_plan_tickets',
  'insert'
), 'authenticated actors cannot insert route-plan tickets directly');
select ok(
  to_regprocedure('public.load_product_brain_context_v2(uuid,text,text,text[],text[],text,integer)') is null,
  'the caller-forgeable route-array RPC signature does not exist'
);
select ok(not has_function_privilege(
  'service_role',
  'public.review_product_brain_candidate(uuid,text,jsonb)',
  'execute'
), 'service role cannot impersonate a candidate reviewer');

select set_config('request.jwt.claim.role', 'service_role', true);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data
)
values
  ('51000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c5-owner@example.test', 'not-used', now(), '{}', '{}'),
  ('51000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c5-admin@example.test', 'not-used', now(), '{}', '{}'),
  ('51000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c5-editor@example.test', 'not-used', now(), '{}', '{}'),
  ('51000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c5-viewer@example.test', 'not-used', now(), '{}', '{}'),
  ('51000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c5-new-member@example.test', 'not-used', now(), '{}', '{}');

insert into public.tenants (id, name, slug, created_by)
values (
  '52000000-0000-0000-0000-000000000001',
  'Product Brain Candidate 5 Tenant',
  'product-brain-candidate-5-tenant',
  '51000000-0000-0000-0000-000000000001'
);

insert into public.tenant_memberships (tenant_id, user_id, role)
values
  ('52000000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-000000000001', 'owner'),
  ('52000000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-000000000002', 'admin'),
  ('52000000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-000000000003', 'editor'),
  ('52000000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-000000000004', 'viewer'),
  ('52000000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-000000000005', 'viewer');

insert into public.businesses (id, tenant_id, name, slug, website_url, created_by)
values (
  '53000000-0000-0000-0000-000000000001',
  '52000000-0000-0000-0000-000000000001',
  'Candidate 5 Business',
  'candidate-5-business',
  'https://candidate5.example',
  '51000000-0000-0000-0000-000000000001'
);

insert into public.business_memberships (tenant_id, business_id, user_id, role)
values
  ('52000000-0000-0000-0000-000000000001', '53000000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-000000000002', 'admin'),
  ('52000000-0000-0000-0000-000000000001', '53000000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-000000000003', 'editor'),
  ('52000000-0000-0000-0000-000000000001', '53000000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-000000000004', 'viewer');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '51000000-0000-0000-0000-000000000001', true);

select is(
  public.get_business_role('53000000-0000-0000-0000-000000000001')::text,
  'owner',
  'business creator has authoritative owner role'
);
select is(
  (select count(*)::integer from public.load_business_members('53000000-0000-0000-0000-000000000001')),
  4,
  'owner sees active business members only'
);
select is(
  public.add_business_member(
    '53000000-0000-0000-0000-000000000001',
    '51000000-0000-0000-0000-000000000005',
    'editor'
  ),
  '51000000-0000-0000-0000-000000000005'::uuid,
  'owner adds an active tenant member through an actor-bound operation'
);
select is(
  (select role::text from public.business_memberships
    where business_id = '53000000-0000-0000-0000-000000000001'
      and user_id = '51000000-0000-0000-0000-000000000005'),
  'editor',
  'actor-bound add stores the requested business role'
);
select is(
  public.change_business_member_role(
    '53000000-0000-0000-0000-000000000001',
    '51000000-0000-0000-0000-000000000005',
    'admin'
  ),
  '51000000-0000-0000-0000-000000000005'::uuid,
  'owner changes a business role through the governed operation'
);
select is(
  (select role::text from public.business_memberships
    where business_id = '53000000-0000-0000-0000-000000000001'
      and user_id = '51000000-0000-0000-0000-000000000005'),
  'admin',
  'governed role change becomes authoritative'
);
select is(
  public.remove_business_member(
    '53000000-0000-0000-0000-000000000001',
    '51000000-0000-0000-0000-000000000005'
  ),
  '51000000-0000-0000-0000-000000000005'::uuid,
  'owner removes a business member through the governed operation'
);
select is(
  (select count(*)::integer from public.business_memberships
    where business_id = '53000000-0000-0000-0000-000000000001'
      and user_id = '51000000-0000-0000-0000-000000000005'),
  0,
  'governed removal deletes the business membership'
);

select set_config(
  'product_brain.c5_run_id',
  public.create_product_brain_website_ingestion_run(
    '53000000-0000-0000-0000-000000000001',
    'https://candidate5.example',
    15,
    'candidate-5-idempotency-key-0001',
    jsonb_build_object(
      'method', 'USER_ATTESTED', 'actor_id', auth.uid(),
      'attested_at', now(), 'terms_acknowledged', true
    ),
    '{"status":"UNVERIFIED","method":"NONE"}'::jsonb,
    jsonb_build_object('method', 'USER_ATTESTED', 'allowed', true, 'attested_at', now())
  )::text,
  true
);
select ok(current_setting('product_brain.c5_run_id')::uuid is not null,
  'a default 15-page website batch queues successfully');
select is(
  public.create_product_brain_website_ingestion_run(
    '53000000-0000-0000-0000-000000000001',
    'https://candidate5.example',
    15,
    'candidate-5-idempotency-key-0001',
    jsonb_build_object(
      'method', 'USER_ATTESTED', 'actor_id', auth.uid(),
      'attested_at', now(), 'terms_acknowledged', true
    ),
    '{"status":"UNVERIFIED","method":"NONE"}'::jsonb,
    jsonb_build_object('method', 'USER_ATTESTED', 'allowed', true, 'attested_at', now())
  ),
  current_setting('product_brain.c5_run_id')::uuid,
  'the same idempotency key returns the canonical run'
);
select throws_ok(
  $$select public.create_product_brain_website_ingestion_run(
    '53000000-0000-0000-0000-000000000001',
    'https://candidate5.example/different-request',
    15,
    'candidate-5-idempotency-key-0001',
    jsonb_build_object(
      'method', 'USER_ATTESTED', 'actor_id', auth.uid(),
      'attested_at', now(), 'terms_acknowledged', true
    ),
    '{"status":"UNVERIFIED","method":"NONE"}'::jsonb,
    jsonb_build_object('method', 'USER_ATTESTED', 'allowed', true, 'attested_at', now())
  )$$,
  '22023',
  'Idempotency key belongs to a different website ingestion request.',
  'an idempotency key cannot alias a different website request'
);
select is(
  (select requested_page_count from public.ingestion_runs
    where id = current_setting('product_brain.c5_run_id')::uuid),
  15,
  'batch page budget is stored independently'
);
select is(
  (select (metadata ->> 'transport_max_pages')::integer from public.ingestion_runs
    where id = current_setting('product_brain.c5_run_id')::uuid),
  1,
  'PB2 transport remains exactly one page per call'
);
select is(
  (select metadata #>> '{domain_ownership,status}' from public.ingestion_runs
    where id = current_setting('product_brain.c5_run_id')::uuid),
  'UNVERIFIED',
  'user authorization never fabricates domain ownership'
);
select throws_ok(
  $$select public.create_product_brain_website_ingestion_run(
    '53000000-0000-0000-0000-000000000001',
    'https://candidate5.example', 26, 'candidate-5-idempotency-key-0026',
    jsonb_build_object(
      'method', 'USER_ATTESTED', 'actor_id', auth.uid(),
      'attested_at', now(), 'terms_acknowledged', true
    ),
    '{"status":"UNVERIFIED","method":"NONE"}'::jsonb,
    jsonb_build_object('method', 'USER_ATTESTED', 'allowed', true, 'attested_at', now())
  )$$,
  '22023',
  'Website ingestion accepts between 1 and 25 pages.',
  'a 26-page batch is rejected at the database boundary'
);
select set_config(
  'product_brain.c5_overlap_run_id',
  public.create_product_brain_website_ingestion_run(
    '53000000-0000-0000-0000-000000000001',
    'https://candidate5.example',
    1,
    'candidate-5-overlap-run',
    jsonb_build_object(
      'method', 'USER_ATTESTED',
      'actor_id', auth.uid(),
      'attested_at', now(),
      'terms_acknowledged', true
    ),
    '{"status":"UNVERIFIED","method":"NONE"}'::jsonb,
    jsonb_build_object('method', 'USER_ATTESTED', 'allowed', true, 'attested_at', now())
  )::text,
  true
);
reset role;

insert into public.sources (
  id, tenant_id, business_id, scope, source_type, rights_status, title,
  canonical_url, metadata, review_status, created_by
) values (
  '53500000-0000-0000-0000-000000000001',
  '52000000-0000-0000-0000-000000000001',
  '53000000-0000-0000-0000-000000000001',
  'BUSINESS', 'INTERNAL', 'USER_OWNED', 'Pre-existing permissive source',
  'https://candidate5.example', '{}'::jsonb, 'DRAFT',
  '51000000-0000-0000-0000-000000000001'
);

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);

select set_config(
  'product_brain.c5_claim',
  public.claim_product_brain_website_ingestion_run_v2(
    current_setting('product_brain.c5_run_id')::uuid,
    'candidate-5-main-worker'
  )::text,
  true
);
select set_config(
  'product_brain.c5_lease',
  current_setting('product_brain.c5_claim')::jsonb ->> 'lease_token',
  true
);
select is(
  current_setting('product_brain.c5_claim')::jsonb ->> 'status',
  'RUNNING',
  'worker claims the queued canonical run'
);
select public.plan_product_brain_website_ingestion_pages(
  current_setting('product_brain.c5_run_id')::uuid,
  current_setting('product_brain.c5_lease')::uuid,
  '[{"source_url":"https://candidate5.example/pricing","page_kind":"PRICING"},{"source_url":"https://candidate5.example/raw","page_kind":"OTHER"}]'::jsonb
);
select is(
  public.checkpoint_product_brain_website_page_v2(
    current_setting('product_brain.c5_run_id')::uuid,
    current_setting('product_brain.c5_lease')::uuid,
    'https://candidate5.example/pricing',
    'https://candidate5.example/pricing',
    repeat('5', 64),
    'PRICING',
    now(),
    '[{"candidate_type":"PRICING","payload":{"claim_category":"PUBLISHED_LIST_PRICE","value":"49 USD"},"confidence":0.8,"source_locator":"pricing"}]'::jsonb,
    '{"parser":"candidate-5"}'::jsonb
  ) ->> 'run_id',
  current_setting('product_brain.c5_run_id'),
  'worker checkpoints one bounded page'
);
reset role;
select is(
  (select processed_page_count from public.ingestion_runs
    where id = current_setting('product_brain.c5_run_id')::uuid),
  1,
  'durable run progress counts the checkpoint once'
);
select is(
  (select count(*)::integer
    from public.extraction_candidates candidate
    join public.ingestion_items item on item.id = candidate.ingestion_item_id
    where item.ingestion_run_id = current_setting('product_brain.c5_run_id')::uuid),
  1,
  'one review-gated candidate is staged'
);
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select is(
  (public.checkpoint_product_brain_website_page_v2(
    current_setting('product_brain.c5_run_id')::uuid,
    current_setting('product_brain.c5_lease')::uuid,
    'https://candidate5.example/pricing',
    'https://candidate5.example/pricing',
    repeat('5', 64),
    'PRICING',
    now(),
    '[{"candidate_type":"PRICING","payload":{"claim_category":"PUBLISHED_LIST_PRICE","value":"49 USD"},"confidence":0.8,"source_locator":"pricing"}]'::jsonb,
    '{"parser":"candidate-5"}'::jsonb
  ) ->> 'inserted_candidates')::integer,
  0,
  'retrying the same page and candidate is idempotent'
);
reset role;
select is(
  (select source.source_type::text
    from public.sources source
    where source.canonical_url = 'https://candidate5.example'
      and source.metadata ->> 'product_brain_ingestion' = 'true'),
  'OTHER',
  'user-attested website source is not labeled INTERNAL'
);
select is(
  (select source.rights_status::text
    from public.sources source
    where source.canonical_url = 'https://candidate5.example'
      and source.metadata ->> 'product_brain_ingestion' = 'true'),
  'REFERENCE_ONLY',
  'user-attested processing does not claim ownership rights'
);
select is(
  (select source.rights_status::text
    from public.ingestion_items item
    join public.source_versions version on version.id = item.source_version_id
    join public.sources source on source.id = version.source_id
    where item.ingestion_run_id = current_setting('product_brain.c5_run_id')::uuid
    limit 1),
  'REFERENCE_ONLY',
  'Candidate.5 checkpoint cannot inherit USER_OWNED rights from a same-URL source'
);
select is(
  (select source.metadata ->> 'domain_ownership_status'
    from public.ingestion_items item
    join public.source_versions version on version.id = item.source_version_id
    join public.sources source on source.id = version.source_id
    where item.ingestion_run_id = current_setting('product_brain.c5_run_id')::uuid
    limit 1),
  'UNVERIFIED',
  'Candidate.5 checkpoint retains unverified domain ownership'
);

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select set_config(
  'product_brain.c5_overlap_claim',
  public.claim_product_brain_website_ingestion_run_v2(
    current_setting('product_brain.c5_overlap_run_id')::uuid,
    'candidate-5-overlap-worker'
  )::text,
  true
);
select set_config(
  'product_brain.c5_overlap_lease',
  current_setting('product_brain.c5_overlap_claim')::jsonb ->> 'lease_token',
  true
);
select public.plan_product_brain_website_ingestion_pages(
  current_setting('product_brain.c5_overlap_run_id')::uuid,
  current_setting('product_brain.c5_overlap_lease')::uuid,
  '[{"source_url":"https://candidate5.example/pricing","page_kind":"PRICING"}]'::jsonb
);
select public.checkpoint_product_brain_website_page_v2(
  current_setting('product_brain.c5_overlap_run_id')::uuid,
  current_setting('product_brain.c5_overlap_lease')::uuid,
  'https://candidate5.example/pricing',
  'https://candidate5.example/pricing',
  repeat('5', 64),
  'PRICING',
  now(),
  '[{"candidate_type":"PRICING","payload":{"claim_category":"PUBLISHED_LIST_PRICE","value":"49 USD"},"confidence":0.8,"source_locator":"pricing"}]'::jsonb,
  '{"parser":"candidate-5-overlap"}'::jsonb
);
reset role;
select isnt(
  (select ingestion_item_id from public.ingestion_run_pages
    where ingestion_run_id = current_setting('product_brain.c5_overlap_run_id')::uuid
      and planned_url = 'https://candidate5.example/pricing'),
  (select ingestion_item_id from public.ingestion_run_pages
    where ingestion_run_id = current_setting('product_brain.c5_run_id')::uuid
      and planned_url = 'https://candidate5.example/pricing'),
  'overlapping runs own separate mutable ingestion items'
);
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.finish_product_brain_website_ingestion_v2(
  current_setting('product_brain.c5_overlap_run_id')::uuid,
  current_setting('product_brain.c5_overlap_lease')::uuid,
  'FAILED',
  'OVERLAP_REGRESSION'
);
reset role;
select is(
  (select page_state from public.ingestion_items
    where ingestion_run_id = current_setting('product_brain.c5_run_id')::uuid
      and source_url = 'https://candidate5.example/pricing'),
  'STAGED',
  'failing an overlapping run cannot terminalize another run checkpoint'
);
select is(
  (select status::text from public.extraction_candidates candidate
    join public.ingestion_items item on item.id = candidate.ingestion_item_id
    where item.ingestion_run_id = current_setting('product_brain.c5_run_id')::uuid
    limit 1),
  'PENDING',
  'failing an overlapping run cannot reject another run candidate'
);
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select throws_ok(
  $$select public.checkpoint_product_brain_website_page_v2(
    current_setting('product_brain.c5_run_id')::uuid,
    current_setting('product_brain.c5_lease')::uuid,
    'https://candidate5.example/raw', 'https://candidate5.example/raw',
    repeat('6', 64), 'OTHER', now(), '[]'::jsonb,
    '{"raw_body":"forbidden"}'::jsonb
  )$$,
  '22023',
  'Page metadata must be raw-content-free.',
  'raw website bodies are rejected at the durable checkpoint'
);
select public.checkpoint_product_brain_website_page_v2(
  current_setting('product_brain.c5_run_id')::uuid,
  current_setting('product_brain.c5_lease')::uuid,
  'https://candidate5.example/raw',
  'https://candidate5.example/raw',
  repeat('6', 64),
  'OTHER',
  now(),
  '[]'::jsonb,
  '{}'::jsonb
);
select is(
  public.finish_product_brain_website_ingestion_v2(
    current_setting('product_brain.c5_run_id')::uuid,
    current_setting('product_brain.c5_lease')::uuid,
    'SUCCEEDED',
    null
  ),
  current_setting('product_brain.c5_run_id')::uuid,
  'worker finishes a bounded checkpointed run'
);
reset role;
select is(
  (select status::text from public.ingestion_runs
    where id = current_setting('product_brain.c5_run_id')::uuid),
  'SUCCEEDED',
  'durable run reaches SUCCEEDED only after every planned checkpoint'
);
select is(
  (select retry_count from public.ingestion_runs
    where id = current_setting('product_brain.c5_run_id')::uuid),
  0,
  'successful first-attempt run preserves zero retry count'
);
select set_config(
  'product_brain.c5_candidate_id',
  (select candidate.id::text
    from public.extraction_candidates candidate
    join public.ingestion_items item on item.id = candidate.ingestion_item_id
    where item.ingestion_run_id = current_setting('product_brain.c5_run_id')::uuid
    limit 1),
  true
);

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '51000000-0000-0000-0000-000000000003', true);
select is(
  public.review_product_brain_candidate(
    current_setting('product_brain.c5_candidate_id')::uuid,
    'CONFIRM',
    null
  ),
  current_setting('product_brain.c5_candidate_id')::uuid,
  'an authenticated editor confirms the candidate as a separate review action'
);
select is(
  (select status::text from public.extraction_candidates
    where id = current_setting('product_brain.c5_candidate_id')::uuid),
  'CONFIRMED',
  'candidate review state becomes CONFIRMED'
);
select is(
  (select evidence.evidence_kind::text
    from public.extraction_candidates candidate
    join public.business_evidence evidence on evidence.id = candidate.confirmation_evidence_id
    where candidate.id = current_setting('product_brain.c5_candidate_id')::uuid),
  'USER_CONFIRMATION',
  'unchanged confirmation creates USER_CONFIRMATION evidence'
);
select is(
  (select evidence.source_kind
    from public.extraction_candidates candidate
    join public.business_evidence evidence on evidence.id = candidate.confirmation_evidence_id
    where candidate.id = current_setting('product_brain.c5_candidate_id')::uuid),
  'USER_ATTESTED_WEBSITE',
  'confirmation evidence preserves truthful website provenance'
);
select is(
  (select evidence.metadata ->> 'authority_ceiling'
    from public.extraction_candidates candidate
    join public.business_evidence evidence on evidence.id = candidate.confirmation_evidence_id
    where candidate.id = current_setting('product_brain.c5_candidate_id')::uuid),
  'USER_CONFIRMED',
  'user confirmation has a USER_CONFIRMED authority ceiling'
);
select ok(
  public.load_product_confirmation_records(
    '53000000-0000-0000-0000-000000000001'
  ) @> jsonb_build_array(jsonb_build_object(
    'id', current_setting('product_brain.c5_candidate_id')::uuid,
    'reviewStatus', 'APPROVED',
    'promotionEvidenceId', (
      select confirmation_evidence_id
      from public.extraction_candidates
      where id = current_setting('product_brain.c5_candidate_id')::uuid
    )
  )),
  'reviewed evidence appears in the separate fact-confirmation data flow'
);
select throws_ok(
  $$select public.confirm_product_fact_from_evidence(
    (select confirmation_evidence_id from public.extraction_candidates
      where id = current_setting('product_brain.c5_candidate_id')::uuid),
    'candidate-5-listed-price',
    'Candidate 5 listed price'
  )$$,
  '42501',
  'Only a current business owner or admin may confirm a fact.',
  'an editor cannot promote reviewed evidence into a fact'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '51000000-0000-0000-0000-000000000001', true);
select set_config(
  'product_brain.c5_fact_id',
  public.confirm_product_fact_from_evidence(
    (select confirmation_evidence_id from public.extraction_candidates
      where id = current_setting('product_brain.c5_candidate_id')::uuid),
    'candidate-5-listed-price',
    'Candidate 5 listed price'
  )::text,
  true
);
select ok(current_setting('product_brain.c5_fact_id')::uuid is not null,
  'owner separately promotes canonical confirmation evidence into a fact');
select is(
  (select count(*)::integer from public.business_fact_evidence
    where business_fact_id = current_setting('product_brain.c5_fact_id')::uuid),
  1,
  'promoted fact retains its evidence link'
);

reset role;
select set_config('request.jwt.claim.role', 'service_role', true);

insert into public.professional_brain_releases (
  id, release_key, contract_version, contract_hash, review_status,
  rights_status, released_at, approved_by, approved_at
)
values
  (
    '5c000000-0000-0000-0000-000000000001',
    'candidate-5-active-professional',
    '0.3.1-candidate.1',
    repeat('c', 64),
    'APPROVED',
    'AUTHORIZED_INTERNAL',
    now(),
    '51000000-0000-0000-0000-000000000001',
    now()
  ),
  (
    '5c000000-0000-0000-0000-000000000002',
    'candidate-5-older-professional',
    '0.3.1-candidate.0',
    repeat('d', 64),
    'APPROVED',
    'AUTHORIZED_INTERNAL',
    now() - interval '1 day',
    '51000000-0000-0000-0000-000000000001',
    now() - interval '1 day'
  );

insert into public.sources (
  id, scope, source_type, rights_status, title, review_status, created_by
)
values (
  '5f000000-0000-0000-0000-000000000001',
  'GLOBAL',
  'INTERNAL',
  'AUTHORIZED_INTERNAL',
  'Candidate 5 qualified Professional source',
  'APPROVED',
  '51000000-0000-0000-0000-000000000001'
);

insert into public.claims (
  id, scope, statement, memory_state, review_status, evidence_quality,
  applicability, professional_release_id, created_by
)
values
  (
    '5d000000-0000-0000-0000-000000000001',
    'GLOBAL',
    'Pricing retention primary claim.',
    'HYPOTHESIS',
    'APPROVED',
    'SOURCE_SUPPORTED',
    '{"problem_types":["PRICING","RETENTION"],"lane_ids":["E"],"route_ids":["MC03-ROUTER-008","MC03-ROUTER-013"]}'::jsonb,
    '5c000000-0000-0000-0000-000000000001',
    '51000000-0000-0000-0000-000000000001'
  ),
  (
    '5d000000-0000-0000-0000-000000000002',
    'GLOBAL',
    'Pricing retention eligible opposing claim.',
    'HYPOTHESIS',
    'APPROVED',
    'SOURCE_SUPPORTED',
    '{"problem_types":["PRICING","RETENTION"],"lane_ids":["E"],"route_ids":["MC03-ROUTER-008","MC03-ROUTER-013"]}'::jsonb,
    '5c000000-0000-0000-0000-000000000001',
    '51000000-0000-0000-0000-000000000001'
  ),
  (
    '5d000000-0000-0000-0000-000000000003',
    'GLOBAL',
    'Wrong release secret qualification content.',
    'HYPOTHESIS',
    'APPROVED',
    'SOURCE_SUPPORTED',
    '{"problem_types":["PRICING","RETENTION"],"lane_ids":["E"],"route_ids":["MC03-ROUTER-008","MC03-ROUTER-013"]}'::jsonb,
    '5c000000-0000-0000-0000-000000000002',
    '51000000-0000-0000-0000-000000000001'
  ),
  (
    '5d000000-0000-0000-0000-000000000004',
    'GLOBAL',
    'Pricing retention eligible qualifying claim.',
    'HYPOTHESIS',
    'APPROVED',
    'SOURCE_SUPPORTED',
    '{"problem_types":["PRICING","RETENTION"],"lane_ids":["E"],"route_ids":["MC03-ROUTER-008","MC03-ROUTER-013"]}'::jsonb,
    '5c000000-0000-0000-0000-000000000001',
    '51000000-0000-0000-0000-000000000001'
  ),
  (
    '5d000000-0000-0000-0000-000000000005',
    'GLOBAL',
    'Evidence-less secret contradiction content.',
    'HYPOTHESIS',
    'APPROVED',
    'SOURCE_SUPPORTED',
    '{"problem_types":["PRICING","RETENTION"],"lane_ids":["E"],"route_ids":["MC03-ROUTER-008","MC03-ROUTER-013"]}'::jsonb,
    '5c000000-0000-0000-0000-000000000001',
    '51000000-0000-0000-0000-000000000001'
  );

insert into public.claim_evidence (
  claim_id, source_id, relationship, evidence_quality, created_by
)
values
  ('5d000000-0000-0000-0000-000000000001', '5f000000-0000-0000-0000-000000000001', 'SUPPORTS', 'SOURCE_SUPPORTED', '51000000-0000-0000-0000-000000000001'),
  ('5d000000-0000-0000-0000-000000000002', '5f000000-0000-0000-0000-000000000001', 'SUPPORTS', 'SOURCE_SUPPORTED', '51000000-0000-0000-0000-000000000001'),
  ('5d000000-0000-0000-0000-000000000003', '5f000000-0000-0000-0000-000000000001', 'SUPPORTS', 'SOURCE_SUPPORTED', '51000000-0000-0000-0000-000000000001'),
  ('5d000000-0000-0000-0000-000000000004', '5f000000-0000-0000-0000-000000000001', 'SUPPORTS', 'SOURCE_SUPPORTED', '51000000-0000-0000-0000-000000000001');

insert into public.claim_relationships (
  claim_id, related_claim_id, relationship, created_by
)
values
  ('5d000000-0000-0000-0000-000000000001', '5d000000-0000-0000-0000-000000000002', 'CONTRADICTS', '51000000-0000-0000-0000-000000000001'),
  ('5d000000-0000-0000-0000-000000000001', '5d000000-0000-0000-0000-000000000003', 'QUALIFIES', '51000000-0000-0000-0000-000000000001'),
  ('5d000000-0000-0000-0000-000000000001', '5d000000-0000-0000-0000-000000000004', 'QUALIFIES', '51000000-0000-0000-0000-000000000001'),
  ('5d000000-0000-0000-0000-000000000001', '5d000000-0000-0000-0000-000000000005', 'CONTRADICTS', '51000000-0000-0000-0000-000000000001');

select set_config(
  'product_brain.c5_route_plan_metadata_id',
  public.register_product_brain_route_plan(
    '51000000-0000-0000-0000-000000000001',
    '53000000-0000-0000-0000-000000000001',
    'Improve pricing and retention',
    'pricing retention',
    array['PRICING', 'ACQUISITION'],
    array['MC03-ROUTER-008', 'MC03-ROUTER-002'],
    repeat('a', 64)
  )::text,
  true
);
select set_config(
  'product_brain.c5_route_plan_retrieval_id',
  public.register_product_brain_route_plan(
    '51000000-0000-0000-0000-000000000001',
    '53000000-0000-0000-0000-000000000001',
    'pricing retention',
    'pricing retention',
    array['RETENTION', 'PRICING'],
    array['MC03-ROUTER-013', 'MC03-ROUTER-008'],
    repeat('a', 64)
  )::text,
  true
);

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '51000000-0000-0000-0000-000000000001', true);

select throws_ok(
  $$select public.load_product_brain_context_v2(
    '53000000-0000-0000-0000-000000000001',
    'pricing retention',
    'pricing retention',
    'ffffffff-ffff-4fff-8fff-ffffffffffff',
    20
  )$$,
  '42501',
  'A valid server-owned route-plan ticket is required.',
  'authenticated callers cannot forge route arrays or omit secondary problems'
);

select is(
  public.load_product_brain_context_v2(
    '53000000-0000-0000-0000-000000000001',
    'Improve pricing and retention',
    'pricing retention',
    current_setting('product_brain.c5_route_plan_metadata_id')::uuid,
    20
  ) -> 'problem_types',
  '["PRICING","ACQUISITION"]'::jsonb,
  'context preserves canonical problem priority instead of alphabetizing it'
);
select is(
  public.load_product_brain_context_v2(
    '53000000-0000-0000-0000-000000000001',
    'Improve pricing and retention',
    'pricing retention',
    current_setting('product_brain.c5_route_plan_metadata_id')::uuid,
    20
  ) -> 'route_ids',
  '["MC03-ROUTER-008","MC03-ROUTER-002"]'::jsonb,
  'context echoes the exact non-lexical route-ID plan sent by the server'
);
select is(
  public.load_product_brain_context_v2(
    '53000000-0000-0000-0000-000000000001',
    'Improve pricing and retention',
    'pricing retention',
    current_setting('product_brain.c5_route_plan_metadata_id')::uuid,
    20
  ) ->> 'route_plan_hash',
  repeat('a', 64),
  'database context echoes the canonical route-plan identity'
);
select ok(
  public.load_product_brain_context_v2(
    '53000000-0000-0000-0000-000000000001',
    'pricing retention',
    'pricing retention',
    current_setting('product_brain.c5_route_plan_retrieval_id')::uuid,
    20
  ) #> '{professional,records}' @> jsonb_build_array(jsonb_build_object(
    'record_id', '5d000000-0000-0000-0000-000000000002'::uuid
  )),
  'secondary routed Professional evidence is retained'
);
select ok(
  public.load_product_brain_context_v2(
    '53000000-0000-0000-0000-000000000001',
    'pricing retention',
    'pricing retention',
    current_setting('product_brain.c5_route_plan_retrieval_id')::uuid,
    20
  ) -> 'professional_conflicts' @> jsonb_build_array(jsonb_build_object(
    'selected_record_id', '5d000000-0000-0000-0000-000000000001'::uuid,
    'related_record_id', '5d000000-0000-0000-0000-000000000002'::uuid,
    'relationship', 'CONTRADICTS',
    'related_record', jsonb_build_object(
      'record_id', '5d000000-0000-0000-0000-000000000002'::uuid
    )
  )),
  'eligible contradiction returns its opposing claim'
);
select is(
  (
    select record ->> 'contradiction_status'
    from jsonb_array_elements(public.load_product_brain_context_v2(
      '53000000-0000-0000-0000-000000000001',
      'pricing retention',
      'pricing retention',
      current_setting('product_brain.c5_route_plan_retrieval_id')::uuid,
      20
    ) #> '{professional,records}') record
    where record ->> 'record_id' = '5d000000-0000-0000-0000-000000000001'
  ),
  'CONTRADICTED',
  'contradiction status appears only with an eligible opposing record'
);
select ok(
  public.load_product_brain_context_v2(
    '53000000-0000-0000-0000-000000000001',
    'pricing retention',
    'pricing retention',
    current_setting('product_brain.c5_route_plan_retrieval_id')::uuid,
    20
  ) -> 'professional_qualifications' @> jsonb_build_array(jsonb_build_object(
    'selected_record_id', '5d000000-0000-0000-0000-000000000001'::uuid,
    'related_record_id', '5d000000-0000-0000-0000-000000000004'::uuid,
    'relationship', 'QUALIFIES',
    'related_record', jsonb_build_object(
      'record_id', '5d000000-0000-0000-0000-000000000004'::uuid
    )
  )),
  'eligible qualification returns its related record'
);
select ok(
  public.load_product_brain_context_v2(
    '53000000-0000-0000-0000-000000000001',
    'pricing retention',
    'pricing retention',
    current_setting('product_brain.c5_route_plan_retrieval_id')::uuid,
    20
  ) -> 'professional_unresolved_relationships' @> jsonb_build_array(jsonb_build_object(
    'related_record_id', '5d000000-0000-0000-0000-000000000003'::uuid,
    'status', 'UNRESOLVED_RELATED_RECORD'
  )),
  'wrong-release related claim is reported only as unresolved metadata'
);
select ok(
  position('Wrong release secret qualification content.' in public.load_product_brain_context_v2(
    '53000000-0000-0000-0000-000000000001',
    'pricing retention',
    'pricing retention',
    current_setting('product_brain.c5_route_plan_retrieval_id')::uuid,
    20
  )::text) = 0,
  'wrong-release related content is withheld from the packet'
);
select ok(
  position('Evidence-less secret contradiction content.' in public.load_product_brain_context_v2(
    '53000000-0000-0000-0000-000000000001',
    'pricing retention',
    'pricing retention',
    current_setting('product_brain.c5_route_plan_retrieval_id')::uuid,
    20
  )::text) = 0,
  'related claim cannot bypass its independent evidence gate'
);
select is(
  public.remove_business_member(
    '53000000-0000-0000-0000-000000000001',
    '51000000-0000-0000-0000-000000000004'
  ),
  '51000000-0000-0000-0000-000000000004'::uuid,
  'owner removes an existing viewer immediately'
);
select set_config('request.jwt.claim.sub', '51000000-0000-0000-0000-000000000004', true);
select is(
  public.is_business_member(
    '52000000-0000-0000-0000-000000000001',
    '53000000-0000-0000-0000-000000000001'
  ),
  false,
  'business-member removal immediately fails membership checks'
);
select is(
  (select count(*)::integer from public.business_facts
    where id = current_setting('product_brain.c5_fact_id')::uuid),
  0,
  'business-member removal immediately revokes direct RLS reads'
);
select throws_ok(
  $$select public.create_product_brain_website_ingestion_run(
    '53000000-0000-0000-0000-000000000001',
    'https://candidate5.example',
    1,
    'candidate-5-removed-viewer-run',
    jsonb_build_object(
      'method', 'USER_ATTESTED', 'actor_id', auth.uid(),
      'attested_at', now(), 'terms_acknowledged', true
    ),
    '{"status":"UNVERIFIED","method":"NONE"}'::jsonb,
    jsonb_build_object('method', 'USER_ATTESTED', 'allowed', true, 'attested_at', now())
  )$$,
  '42501',
  'A business editor, admin, or owner is required to start ingestion.',
  'removed business member cannot call a Product ingestion RPC'
);
select set_config('request.jwt.claim.sub', '51000000-0000-0000-0000-000000000003', true);
select set_config(
  'product_brain.c5_revoked_run_id',
  public.create_product_brain_website_ingestion_run(
    '53000000-0000-0000-0000-000000000001',
    'https://candidate5.example',
    1,
    'candidate-5-idempotency-key-revoked',
    jsonb_build_object(
      'method', 'USER_ATTESTED', 'actor_id', auth.uid(),
      'attested_at', now(), 'terms_acknowledged', true
    ),
    '{"status":"UNVERIFIED","method":"NONE"}'::jsonb,
    jsonb_build_object('method', 'USER_ATTESTED', 'allowed', true, 'attested_at', now())
  )::text,
  true
);
reset role;

delete from public.tenant_memberships
where tenant_id = '52000000-0000-0000-0000-000000000001'
  and user_id = '51000000-0000-0000-0000-000000000003';

select is(
  (select count(*)::integer from public.business_memberships
    where business_id = '53000000-0000-0000-0000-000000000001'
      and user_id = '51000000-0000-0000-0000-000000000003'),
  0,
  'tenant revocation cascades away the business membership'
);

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '51000000-0000-0000-0000-000000000003', true);
select is(
  public.is_business_member(
    '52000000-0000-0000-0000-000000000001',
    '53000000-0000-0000-0000-000000000001'
  ),
  false,
  'revoked tenant member immediately fails business membership checks'
);
select is(
  (select count(*)::integer from public.business_facts
    where id = current_setting('product_brain.c5_fact_id')::uuid),
  0,
  'revoked tenant member immediately loses Product Brain RLS reads'
);
reset role;

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select is(
  public.claim_product_brain_website_ingestion_run_v2(
    current_setting('product_brain.c5_revoked_run_id')::uuid,
    'candidate-5-revoked-worker'
  ) ->> 'status',
  'CANCELLED',
  'worker cancels a queued run whose requester lost access'
);
reset role;
select is(
  (select last_error from public.ingestion_runs
    where id = current_setting('product_brain.c5_revoked_run_id')::uuid),
  'REQUESTER_ACCESS_REVOKED',
  'revocation cancellation records a durable reason'
);

select ok(not has_function_privilege(
  'anon',
  'public.load_product_brain_context_v2(uuid,text,text,uuid,integer)',
  'execute'
), 'anonymous callers cannot build Candidate.5 context');
select ok(not has_function_privilege(
  'public',
  'public.product_jsonb_dedupe_records(jsonb)',
  'execute'
), 'internal context helper is not exposed through PUBLIC');

select * from finish();
rollback;
