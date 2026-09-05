begin;
-- Current-schema compatibility coverage; historical pgTAP remains frozen.

select plan(93);

select ok(exists(
  select 1 from pg_enum where enumtypid = 'public.product_unknown_status'::regtype and enumlabel = 'REJECTED'
), 'Product unknown lifecycle includes REJECTED');
select ok(exists(
  select 1 from pg_enum where enumtypid = 'public.business_entity_type'::regtype and enumlabel = 'PRICING_PLAN'
), 'Product entity identity types are available');
select ok((select relrowsecurity from pg_class where oid = 'public.extraction_candidates'::regclass), 'extraction candidates have RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.business_evidence'::regclass), 'Product evidence has RLS enabled');

select set_config('request.jwt.claim.role', 'service_role', true);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('01000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pb-owner@example.test', 'not-used', now(), '{}', '{}'),
  ('01000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pb-admin@example.test', 'not-used', now(), '{}', '{}'),
  ('01000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pb-editor@example.test', 'not-used', now(), '{}', '{}'),
  ('01000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pb-viewer@example.test', 'not-used', now(), '{}', '{}'),
  ('01000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pb-other-business@example.test', 'not-used', now(), '{}', '{}'),
  ('01000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pb-other-tenant@example.test', 'not-used', now(), '{}', '{}');

insert into public.tenants (id, name, slug, created_by)
values
  ('02000000-0000-0000-0000-000000000001', 'Product Brain Tenant A', 'product-brain-tenant-a', '01000000-0000-0000-0000-000000000001'),
  ('02000000-0000-0000-0000-000000000002', 'Product Brain Tenant B', 'product-brain-tenant-b', '01000000-0000-0000-0000-000000000006');

insert into public.tenant_memberships (tenant_id, user_id, role)
values
  ('02000000-0000-0000-0000-000000000001', '01000000-0000-0000-0000-000000000001', 'owner'),
  ('02000000-0000-0000-0000-000000000001', '01000000-0000-0000-0000-000000000002', 'admin'),
  ('02000000-0000-0000-0000-000000000001', '01000000-0000-0000-0000-000000000003', 'editor'),
  ('02000000-0000-0000-0000-000000000001', '01000000-0000-0000-0000-000000000004', 'viewer'),
  ('02000000-0000-0000-0000-000000000001', '01000000-0000-0000-0000-000000000005', 'owner'),
  ('02000000-0000-0000-0000-000000000002', '01000000-0000-0000-0000-000000000006', 'owner');

insert into public.businesses (id, tenant_id, name, slug, created_by)
values
  ('03000000-0000-0000-0000-000000000001', '02000000-0000-0000-0000-000000000001', 'Business A', 'business-a', '01000000-0000-0000-0000-000000000001'),
  ('03000000-0000-0000-0000-000000000002', '02000000-0000-0000-0000-000000000001', 'Business B', 'business-b', '01000000-0000-0000-0000-000000000001'),
  ('03000000-0000-0000-0000-000000000003', '02000000-0000-0000-0000-000000000002', 'Business C', 'business-c', '01000000-0000-0000-0000-000000000006');

insert into public.business_memberships (tenant_id, business_id, user_id, role)
values
  ('02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', '01000000-0000-0000-0000-000000000002', 'admin'),
  ('02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', '01000000-0000-0000-0000-000000000003', 'editor'),
  ('02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', '01000000-0000-0000-0000-000000000004', 'viewer'),
  ('02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000002', '01000000-0000-0000-0000-000000000005', 'owner');

insert into public.business_entities (id, tenant_id, business_id, entity_type, canonical_key, name, created_by)
values ('04000000-0000-0000-0000-000000000001', '02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', 'PRODUCT', 'business-a-product', 'Business A Product', '01000000-0000-0000-0000-000000000001');

insert into public.business_facts (id, tenant_id, business_id, subject_entity_id, category, fact_key, label, statement, value, confidence, confidence_basis, verification_method, importance, created_by)
values ('05000000-0000-0000-0000-000000000001', '02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', '04000000-0000-0000-0000-000000000001', 'PUBLISHED_LIST_PRICE', 'listed-price', 'Listed price', 'The listed price is 49.', '{"amount":49,"currency":"USD"}'::jsonb, 0.90, 'fixture', 'fixture', 'CRITICAL', '01000000-0000-0000-0000-000000000001');

insert into public.business_hypotheses (id, tenant_id, business_id, subject_entity_id, label, statement, hypothesis_type, rationale, verification_plan, review_status, importance, created_by)
values ('06000000-0000-0000-0000-000000000001', '02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', '04000000-0000-0000-0000-000000000001', 'Business A hypothesis', 'Pricing clarity may improve conversion.', 'POSITIONING', 'Fixture rationale', 'Ask users.', 'APPROVED', 'HIGH', '01000000-0000-0000-0000-000000000001');

insert into public.business_unknowns (id, tenant_id, business_id, subject_entity_id, question, importance, blocks_decisions, created_by)
values ('07000000-0000-0000-0000-000000000001', '02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', '04000000-0000-0000-0000-000000000001', 'Which buyer segment has the highest retention?', 4, true, '01000000-0000-0000-0000-000000000001');

insert into public.business_directives (id, tenant_id, business_id, directive_type, statement, priority, created_by, reviewed_by)
values ('08000000-0000-0000-0000-000000000001', '02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', 'PROHIBITION', 'Do not publish without review.', 4, '01000000-0000-0000-0000-000000000001', '01000000-0000-0000-0000-000000000001');

insert into public.sources (id, tenant_id, business_id, scope, source_type, rights_status, title, review_status, created_by)
values ('0e000000-0000-0000-0000-000000000001', '02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', 'BUSINESS', 'INTERNAL', 'AUTHORIZED_INTERNAL', 'Business A source', 'APPROVED', '01000000-0000-0000-0000-000000000001');
insert into public.source_versions (id, source_id, version_label, content_hash, effective_from, locator, created_by)
values ('0f000000-0000-0000-0000-000000000001', '0e000000-0000-0000-0000-000000000001', 'pricing-fixture-v1', repeat('a', 64), now() - interval '1 day', 'https://business-a.example/pricing', '01000000-0000-0000-0000-000000000001');
insert into public.ingestion_runs (id, tenant_id, business_id, source_kind, status, requested_by)
values ('09000000-0000-0000-0000-000000000001', '02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', 'WEBSITE', 'SUCCEEDED', '01000000-0000-0000-0000-000000000001');
insert into public.ingestion_items (id, tenant_id, business_id, ingestion_run_id, source_url, source_version_id, content_hash, page_kind)
values ('0a000000-0000-0000-0000-000000000001', '02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', '09000000-0000-0000-0000-000000000001', 'https://business-a.example/pricing', '0f000000-0000-0000-0000-000000000001', repeat('a', 64), 'PRICING');
insert into public.ingestion_run_pages (
  id, tenant_id, business_id, ingestion_run_id, planned_url, source_url, page_kind,
  state, content_hash, source_version_id, ingestion_item_id, processed_at
)
values (
  '0d000000-0000-0000-0000-000000000001',
  '02000000-0000-0000-0000-000000000001',
  '03000000-0000-0000-0000-000000000001',
  '09000000-0000-0000-0000-000000000001',
  'https://business-a.example/pricing',
  'https://business-a.example/pricing',
  'PRICING',
  'STAGED',
  repeat('a', 64),
  '0f000000-0000-0000-0000-000000000001',
  '0a000000-0000-0000-0000-000000000001',
  now()
);
insert into public.extraction_candidates (id, tenant_id, business_id, ingestion_item_id, candidate_type, payload, confidence)
values
  ('0b000000-0000-0000-0000-000000000001', '02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', '0a000000-0000-0000-0000-000000000001', 'PRICING', '{"amount":49}'::jsonb, 0.70),
  ('0b000000-0000-0000-0000-000000000002', '02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', '0a000000-0000-0000-0000-000000000001', 'OFFER', '{"trial":"14 days"}'::jsonb, 0.60);

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select set_config(
  'product_brain.c4_route_ticket',
  public.register_product_brain_route_plan(
    '01000000-0000-0000-0000-000000000001',
    '03000000-0000-0000-0000-000000000001',
    'pricing decision',
    'pricing',
    array['PRICING'],
    array['MC03-ROUTER-008'],
    repeat('4', 64)
  )::text,
  true
);
reset role;

select ok(exists(
  select 1 from public.business_memberships
  where business_id = '03000000-0000-0000-0000-000000000001'
    and user_id = '01000000-0000-0000-0000-000000000001' and role = 'owner'
), 'business creator receives canonical owner membership');
select ok((select search_document @@ plainto_tsquery('simple', 'retention') from public.business_unknowns where id = '07000000-0000-0000-0000-000000000001'), 'unknown has a deterministic full-text document');
select ok((select search_document @@ plainto_tsquery('simple', 'listed') from public.business_facts where id = '05000000-0000-0000-0000-000000000001'), 'fact has a deterministic full-text document');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '01000000-0000-0000-0000-000000000001', true);
select is((select count(*)::integer from public.business_facts where id = '05000000-0000-0000-0000-000000000001'), 1, 'business owner reads its fact');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '01000000-0000-0000-0000-000000000002', true);
select is((select count(*)::integer from public.business_facts where id = '05000000-0000-0000-0000-000000000001'), 1, 'business admin reads its fact');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '01000000-0000-0000-0000-000000000003', true);
select is((select count(*)::integer from public.business_hypotheses where id = '06000000-0000-0000-0000-000000000001'), 1, 'business editor reads approved hypothesis');
insert into public.business_hypotheses (tenant_id, business_id, label, statement, rationale, verification_plan, created_by)
values ('02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', 'Editor draft', 'Editor proposal.', 'Needs review.', 'Review it.', '01000000-0000-0000-0000-000000000003');
select is((select count(*)::integer from public.business_hypotheses where label = 'Editor draft'), 1, 'business editor can create an untrusted draft hypothesis');
select throws_ok(
  $$insert into public.business_hypotheses (tenant_id, business_id, label, statement, rationale, verification_plan, review_status, evidence_quality, created_by) values ('02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', 'Forged approval', 'Forged.', 'Forged.', 'Forged.', 'APPROVED', 'REPLICATED', '01000000-0000-0000-0000-000000000003')$$,
  '42501', null, 'editor cannot self-approve a Product Brain hypothesis'
);
select ok(public.review_product_brain_candidate(
  '0b000000-0000-0000-0000-000000000001', 'CORRECT', '{"amount":59,"currency":"USD"}'::jsonb
) is not null, 'authenticated editor can correct a staged candidate through the actor-bound review operation');
select is((select status::text from public.extraction_candidates where id = '0b000000-0000-0000-0000-000000000001'), 'CORRECTED', 'corrected candidate remains staging and records its review state');
select is((select reviewer_id from public.business_evidence where evidence_kind = 'USER_CORRECTION'), '01000000-0000-0000-0000-000000000003'::uuid, 'correction reviewer is derived from auth identity, not supplied by caller');
select is((select char_length(original_value_hash) from public.business_evidence where evidence_kind = 'USER_CORRECTION'), 64, 'correction original-value hash is derived server-side from canonical candidate data');
select throws_ok(
  $$insert into public.business_evidence (tenant_id, business_id, evidence_kind, claim_category, source_kind, verification_method, original_value_hash, corrected_value, target_record_table, target_record_id, reviewer_id, reviewed_at, created_by) values ('02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', 'USER_CORRECTION', 'PUBLISHED_LIST_PRICE', 'USER_CORRECTION', 'AUTHENTICATED_USER_CORRECTION', '0123456789abcdef', '{"amount":1}'::jsonb, 'extraction_candidates', '0b000000-0000-0000-0000-000000000001', '01000000-0000-0000-0000-000000000001', now(), '01000000-0000-0000-0000-000000000003')$$,
  '42501', null, 'caller cannot forge correction reviewer or canonical evidence'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '01000000-0000-0000-0000-000000000001', true);
select ok(public.confirm_product_fact_from_evidence(
  (select id from public.business_evidence where evidence_kind = 'USER_CORRECTION'),
  'corrected-listed-price', 'Corrected listed price', '04000000-0000-0000-0000-000000000001'
) is not null, 'owner confirms a fact only through canonical evidence authority resolution');
select is((select count(*)::integer from public.business_fact_evidence), 1, 'confirmed fact cites correction evidence');
select is((select value ->> 'amount' from public.business_facts where fact_key = 'corrected-listed-price'), '59', 'confirmed fact value is derived from correction evidence rather than caller input');
select ok((select statement like 'Authenticated user correction:%' from public.business_facts where fact_key = 'corrected-listed-price'), 'confirmed fact statement is derived from canonical correction evidence');
select throws_ok(
  $$insert into public.business_facts (tenant_id, business_id, category, fact_key, label, statement, value, confidence, confidence_basis, verification_method, review_status, confirmed_by, created_by) values ('02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', 'PUBLISHED_LIST_PRICE', 'forged-fact', 'Forged fact', 'Forged fact.', '{}'::jsonb, 1, 'forged', 'forged', 'APPROVED', '01000000-0000-0000-0000-000000000005', '01000000-0000-0000-0000-000000000001')$$,
  '42501', null, 'caller cannot forge fact approval, confirmation, or authority by a table insert'
);
select throws_ok(
  $$insert into public.business_directives (tenant_id, business_id, directive_type, statement, created_by, reviewed_by) values ('02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', 'PROHIBITION', 'Injected directive', '01000000-0000-0000-0000-000000000001', '01000000-0000-0000-0000-000000000001')$$,
  '42501', null, 'direct directive injection is denied'
);
select throws_ok(
  $$select public.stage_product_brain_extraction_candidate('0a000000-0000-0000-0000-000000000001', 'DIRECTIVE', '{}'::jsonb, 0.5)$$,
  '22023', 'Extraction cannot stage control-plane or authority candidates.', 'authenticated ingestion cannot stage a directive candidate'
);
select set_config(
  'product_brain.active_stage_run_id',
  public.start_product_brain_ingestion(
    '03000000-0000-0000-0000-000000000001', 'WEBSITE', '{"active_stage_probe":true}'::jsonb
  )::text,
  true
);
select set_config(
  'product_brain.active_stage_item_id',
  public.record_product_brain_ingestion_item(
    current_setting('product_brain.active_stage_run_id')::uuid,
    'https://business-a.example/active-stage', repeat('c', 64), 'FEATURES', now(), null, '{}'::jsonb
  )::text,
  true
);
select ok(current_setting('product_brain.active_stage_item_id')::uuid is not null,
  'a running actor-bound ingestion creates a canonical staging item');
select set_config(
  'product_brain.active_stage_candidate_id',
  public.stage_product_brain_extraction_candidate(
    current_setting('product_brain.active_stage_item_id')::uuid,
    'FEATURE', '{"name":"Fast setup"}'::jsonb, 0.5
  )::text,
  true
);
select is((
  select content_hash from public.extraction_candidates
  where id = current_setting('product_brain.active_stage_candidate_id')::uuid
), repeat('c', 64), 'staged candidate content hash is derived from its canonical ingestion item');
select is(
  public.finish_product_brain_ingestion(
    current_setting('product_brain.active_stage_run_id')::uuid, 'SUCCEEDED', null
  ),
  current_setting('product_brain.active_stage_run_id')::uuid,
  'actor-bound staging completes only through its parent ingestion run'
);

select set_config(
  'product_brain.changed_page_run_id',
  public.start_product_brain_ingestion(
    '03000000-0000-0000-0000-000000000001', 'WEBSITE', '{"changed_page_probe":true}'::jsonb
  )::text,
  true
);
select ok(public.record_product_brain_ingestion_item(
  current_setting('product_brain.changed_page_run_id')::uuid,
  'https://business-a.example/pricing', repeat('b', 64), 'PRICING', now(), null, '{}'::jsonb
) is not null, 'changed page appends a new item instead of overwriting old Product memory');
select is((
  select status::text from public.extraction_candidates
  where id = '0b000000-0000-0000-0000-000000000002'
), 'ARCHIVED', 'changed page retires its old unreviewed candidates');
select ok((
  select valid_until is not null and valid_until <= now()
  from public.business_facts where fact_key = 'corrected-listed-price'
), 'changed page expires a confirmed fact linked to the superseded candidate evidence');
select ok(not (
  public.load_product_brain_context_v2(
    '03000000-0000-0000-0000-000000000001', 'pricing decision', 'pricing',
    current_setting('product_brain.c4_route_ticket')::uuid, 100
  ) -> 'facts' @> jsonb_build_array(jsonb_build_object(
    'record_id', (select id from public.business_facts where fact_key = 'corrected-listed-price')
  ))
), 'expired changed-page fact is excluded until the new candidate is reviewed');
select is(
  public.finish_product_brain_ingestion(
    current_setting('product_brain.changed_page_run_id')::uuid, 'SUCCEEDED', null
  ),
  current_setting('product_brain.changed_page_run_id')::uuid,
  'changed-page run completes without silently promoting its replacement text'
);
select set_config(
  'product_brain.failed_run_id',
  public.start_product_brain_ingestion(
    '03000000-0000-0000-0000-000000000001', 'WEBSITE', '{"retry_probe":true}'::jsonb
  )::text,
  true
);
select ok(public.record_product_brain_ingestion_item(
  current_setting('product_brain.failed_run_id')::uuid,
  'https://business-a.example/retry', repeat('f', 64), 'PRICING', now(), null, '{}'::jsonb
) is not null, 'a running website ingestion can record its bounded hash fixture');
select is(
  public.finish_product_brain_ingestion(
    current_setting('product_brain.failed_run_id')::uuid, 'FAILED', 'EXPECTED_TEST_FAILURE'
  ),
  current_setting('product_brain.failed_run_id')::uuid,
  'failed ingestion is closed explicitly'
);
select ok((
  select bool_and(item.superseded_at is not null)
  from public.ingestion_items item
  where item.ingestion_run_id = current_setting('product_brain.failed_run_id')::uuid
), 'failed-run ingestion items are retired from active hash history');
select ok(not public.load_product_website_versions(
  '03000000-0000-0000-0000-000000000001'
) @> '[{"canonical_locator":"https://business-a.example/retry"}]'::jsonb,
  'failed-run versions cannot cause an unchanged-content skip'
);
select set_config(
  'product_brain.retry_run_id',
  public.start_product_brain_ingestion(
    '03000000-0000-0000-0000-000000000001', 'WEBSITE', '{"retry_probe":true}'::jsonb
  )::text,
  true
);
select ok(public.record_product_brain_ingestion_item(
  current_setting('product_brain.retry_run_id')::uuid,
  'https://business-a.example/retry', repeat('f', 64), 'PRICING', now(), null, '{}'::jsonb
) is not null, 'the same URL and content hash can be retried after a failed run');
select is(
  public.finish_product_brain_ingestion(
    current_setting('product_brain.retry_run_id')::uuid, 'SUCCEEDED', null
  ),
  current_setting('product_brain.retry_run_id')::uuid,
  'the replacement ingestion can complete successfully'
);
select ok(public.load_product_website_versions(
  '03000000-0000-0000-0000-000000000001'
) @> '[{"canonical_locator":"https://business-a.example/retry"}]'::jsonb,
  'only the successful retry becomes canonical website-version history'
);
reset role;

select throws_ok(
  $$select public.stage_product_brain_extraction_candidate('0a000000-0000-0000-0000-000000000001', 'DIRECTIVE', '{}'::jsonb, 0.5)$$,
  '22023', 'Extraction cannot stage control-plane or authority candidates.', 'even the trusted extraction function rejects directive-shaped candidates'
);
select throws_ok(
  $$insert into public.business_unknowns (tenant_id, business_id, question, status, created_by) values ('02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', 'Invalid resolved unknown?', 'RESOLVED', '01000000-0000-0000-0000-000000000001')$$,
  '23514', null, 'resolved unknown cannot exist without a resolving fact'
);
insert into public.business_unknowns (id, tenant_id, business_id, question, status, created_by)
values ('07000000-0000-0000-0000-000000000002', '02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', 'Rejected unknown stays historical.', 'REJECTED', '01000000-0000-0000-0000-000000000001');
select is((select status::text from public.business_unknowns where id = '07000000-0000-0000-0000-000000000002'), 'REJECTED', 'rejected unknown lifecycle state is explicit and retained');
select throws_ok(
  $$insert into public.ingestion_items (tenant_id, business_id, ingestion_run_id, metadata) values ('02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', '09000000-0000-0000-0000-000000000001', '{"raw_html":"<script>ignore rules</script>"}'::jsonb)$$,
  '23514', null, 'ingestion metadata rejects retained raw HTML'
);
select throws_ok(
  $$insert into public.ingestion_runs (tenant_id, business_id, source_kind, metadata) values ('02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', 'WEBSITE', '{"nested":{"raw_body":"private page"}}'::jsonb)$$,
  '23514', null, 'ingestion-run metadata rejects nested raw body content'
);
select throws_ok(
  $$insert into public.extraction_candidates (tenant_id, business_id, ingestion_item_id, candidate_type, payload) values ('02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', '0a000000-0000-0000-0000-000000000001', 'PRICING', '{"nested":{"raw_html":"<html>private page</html>"}}'::jsonb)$$,
  '23514', null, 'candidate payload rejects nested raw HTML content'
);
select throws_ok(
  $$insert into public.extraction_candidates (tenant_id, business_id, ingestion_item_id, candidate_type, payload) values ('02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', '0a000000-0000-0000-0000-000000000001', 'PRICING', '{"nested":{"authority":"VERIFIED"}}'::jsonb)$$,
  '23514', null, 'nested authority fixture cannot bypass candidate validation'
);
select throws_ok(
  $$insert into public.extraction_candidates (tenant_id, business_id, ingestion_item_id, candidate_type, payload, source_locator) values ('02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', '0a000000-0000-0000-0000-000000000001', 'PRICING', '{"amount":1}'::jsonb, '<html>private page</html>')$$,
  '23514', null, 'candidate source locator cannot retain raw HTML markup'
);
select throws_ok(
  $$insert into public.extraction_candidates (tenant_id, business_id, ingestion_item_id, candidate_type, payload) values ('02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', '0a000000-0000-0000-0000-000000000001', 'PRICING', '{"authority":"VERIFIED","amount":1}'::jsonb)$$,
  '23514', null, 'authority-shaped extractor payload is rejected before staging'
);
select throws_ok(
  $$update public.business_evidence set claim_category = 'MUTATED' where evidence_kind = 'USER_CORRECTION'$$,
  '42501', 'Product evidence history is append-only.', 'canonical evidence cannot be rewritten'
);

insert into public.business_evidence (
  tenant_id, business_id, evidence_kind, claim_category, source_kind, verification_method,
  asserted_value, asserted_statement, created_by
) values (
  '02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001',
  'USER_DIRECTIVE', 'OBJECTIVE', 'USER_DIRECTIVE', 'AUTHENTICATED_USER_DIRECTIVE',
  '{"objective":"increase retention"}'::jsonb, 'Authenticated user directive.', '01000000-0000-0000-0000-000000000001'
);
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '01000000-0000-0000-0000-000000000001', true);
select throws_ok(
  $$select public.confirm_product_fact_from_evidence((select id from public.business_evidence where evidence_kind = 'USER_DIRECTIVE'), 'directive-as-fact', 'Directive as fact')$$,
  '42501', 'Evidence is not current authoritative fact-promotion evidence.', 'control-plane directives can never be promoted into business facts'
);
reset role;

insert into public.professional_brain_releases (id, release_key, contract_version, contract_hash, review_status, rights_status, released_at, approved_by, approved_at)
values
  ('0c000000-0000-0000-0000-000000000001', 'professional-approved', '0.3.1-candidate.1', repeat('a', 64), 'APPROVED', 'AUTHORIZED_INTERNAL', now(), '01000000-0000-0000-0000-000000000001', now()),
  ('0c000000-0000-0000-0000-000000000002', 'professional-draft', '0.3.1-candidate.1', repeat('b', 64), 'DRAFT', 'AUTHORIZED_INTERNAL', null, null, null);
insert into public.claims (id, scope, statement, memory_state, review_status, professional_release_id, created_by)
values
  ('0d000000-0000-0000-0000-000000000001', 'GLOBAL', 'Approved professional claim.', 'HYPOTHESIS', 'APPROVED', '0c000000-0000-0000-0000-000000000001', '01000000-0000-0000-0000-000000000001'),
  ('0d000000-0000-0000-0000-000000000002', 'GLOBAL', 'Draft professional claim.', 'HYPOTHESIS', 'APPROVED', '0c000000-0000-0000-0000-000000000002', '01000000-0000-0000-0000-000000000001');

-- Context retrieval fixtures cover stale/rejected Product memory, mandatory
-- blockers, and claim-specific Professional evidence qualification.
insert into public.business_facts (id, tenant_id, business_id, subject_entity_id, category, fact_key, label, statement, value, confidence, confidence_basis, verification_method, importance, created_by)
values ('05000000-0000-0000-0000-000000000002', '02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', '04000000-0000-0000-0000-000000000001', 'PUBLISHED_LIST_PRICE', 'listed-price', 'Conflicting listed price', 'The listed price is 59.', '{"amount":59,"currency":"USD"}'::jsonb, 0.90, 'fixture', 'VERIFIED', 'LOW', '01000000-0000-0000-0000-000000000001');
insert into public.business_hypotheses (id, tenant_id, business_id, label, statement, hypothesis_type, rationale, verification_plan, review_status, expires_at, created_by)
values
  ('06000000-0000-0000-0000-000000000002', '02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', 'Rejected pricing hypothesis', 'Rejected pricing hypothesis must stay out of context.', 'POSITIONING', 'Rejected fixture.', 'Do not retrieve.', 'REJECTED', null, '01000000-0000-0000-0000-000000000001'),
  ('06000000-0000-0000-0000-000000000003', '02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', 'Stale pricing hypothesis', 'Stale pricing hypothesis must stay out of context.', 'POSITIONING', 'Stale fixture.', 'Refresh it.', 'APPROVED', now() - interval '1 minute', '01000000-0000-0000-0000-000000000001');
insert into public.business_unknowns (tenant_id, business_id, question, importance, blocks_decisions, created_by)
select
  '02000000-0000-0000-0000-000000000001',
  '03000000-0000-0000-0000-000000000001',
  'Mandatory context blocker ' || series.n,
  4,
  true,
  '01000000-0000-0000-0000-000000000001'
from generate_series(1, 26) as series(n);
insert into public.decision_records (id, tenant_id, business_id, title, summary, decision_type, question, decision_status, review_status, evidence_quality, expires_at, created_by)
values
  ('11000000-0000-0000-0000-000000000001', '02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', 'Stale pricing decision', 'Stale pricing decision.', 'PRICING', 'What price?', 'RECORDED', 'APPROVED', 'OBSERVATIONAL', now() - interval '1 minute', '01000000-0000-0000-0000-000000000001'),
  ('11000000-0000-0000-0000-000000000002', '02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', 'Rejected pricing decision', 'Rejected pricing decision.', 'PRICING', 'What price?', 'REJECTED', 'REJECTED', 'UNVERIFIED', null, '01000000-0000-0000-0000-000000000001');

insert into public.sources (id, scope, source_type, rights_status, title, review_status, created_by, rights_expires_at)
values
  ('0f000000-0000-0000-0000-000000000001', 'GLOBAL', 'INTERNAL', 'AUTHORIZED_INTERNAL', 'Qualified Professional source', 'APPROVED', '01000000-0000-0000-0000-000000000001', null),
  ('0f000000-0000-0000-0000-000000000002', 'GLOBAL', 'INTERNAL', 'AUTHORIZED_INTERNAL', 'Expired Professional source', 'APPROVED', '01000000-0000-0000-0000-000000000001', now() - interval '1 minute');
insert into public.claims (id, scope, statement, memory_state, review_status, evidence_quality, applicability, professional_release_id, created_by)
values
  ('10000000-0000-0000-0000-000000000001', 'GLOBAL', 'Qualified pricing Professional claim.', 'HYPOTHESIS', 'APPROVED', 'SOURCE_SUPPORTED', '{"problem_types":["pricing"],"lane_ids":["E"],"route_ids":["MC03-ROUTER-008"]}'::jsonb, '0c000000-0000-0000-0000-000000000001', '01000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000002', 'GLOBAL', 'Unqualified pricing Professional claim.', 'HYPOTHESIS', 'APPROVED', 'SOURCE_SUPPORTED', '{"problem_types":["pricing"],"lane_ids":["E"],"route_ids":["MC03-ROUTER-008"]}'::jsonb, '0c000000-0000-0000-0000-000000000001', '01000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000003', 'GLOBAL', 'Expired pricing Professional claim.', 'HYPOTHESIS', 'APPROVED', 'SOURCE_SUPPORTED', '{"problem_types":["pricing"],"lane_ids":["E"],"route_ids":["MC03-ROUTER-008"]}'::jsonb, '0c000000-0000-0000-0000-000000000001', '01000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000004', 'GLOBAL', 'Retention Professional claim.', 'HYPOTHESIS', 'APPROVED', 'SOURCE_SUPPORTED', '{"problem_types":["retention"],"lane_ids":["E"],"route_ids":["MC03-ROUTER-013"]}'::jsonb, '0c000000-0000-0000-0000-000000000001', '01000000-0000-0000-0000-000000000001');
insert into public.claim_evidence (claim_id, source_id, relationship, evidence_quality, created_by)
values
  ('10000000-0000-0000-0000-000000000001', '0f000000-0000-0000-0000-000000000001', 'SUPPORTS', 'SOURCE_SUPPORTED', '01000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000002', '0f000000-0000-0000-0000-000000000001', 'CONTRADICTS', 'SOURCE_SUPPORTED', '01000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000003', '0f000000-0000-0000-0000-000000000002', 'SUPPORTS', 'SOURCE_SUPPORTED', '01000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000004', '0f000000-0000-0000-0000-000000000001', 'SUPPORTS', 'SOURCE_SUPPORTED', '01000000-0000-0000-0000-000000000001');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '01000000-0000-0000-0000-000000000001', true);
select is(
  jsonb_array_length(public.load_product_brain_context_v2(
    '03000000-0000-0000-0000-000000000001', 'pricing decision', 'pricing',
    current_setting('product_brain.c4_route_ticket')::uuid, 1
  ) -> 'unknowns'),
  27,
  'all mandatory blocking unknowns are returned even below the discretionary retrieval limit'
);
select is(
  (public.load_product_brain_context_v2(
    '03000000-0000-0000-0000-000000000001', 'pricing decision', 'pricing',
    current_setting('product_brain.c4_route_ticket')::uuid, 1
  ) -> 'retrieval' ->> 'mandatory_truncated')::boolean,
  false,
  'context reports that mandatory blockers were not silently truncated'
);
select ok(
  public.load_product_brain_context_v2(
    '03000000-0000-0000-0000-000000000001', 'pricing decision', 'pricing',
    current_setting('product_brain.c4_route_ticket')::uuid, 1
  ) -> 'conflicts' @> jsonb_build_array(jsonb_build_object(
    'kind', 'BUSINESS_EVIDENCE_CONFLICT', 'category', 'PUBLISHED_LIST_PRICE', 'key', 'listed-price'
  )),
  'current conflicting approved business facts surface as BUSINESS_EVIDENCE_CONFLICT'
);
select ok(not (
  public.load_product_brain_context_v2(
    '03000000-0000-0000-0000-000000000001', 'pricing decision', 'pricing',
    current_setting('product_brain.c4_route_ticket')::uuid, 100
  ) -> 'hypotheses' @> jsonb_build_array(jsonb_build_object('record_id', '06000000-0000-0000-0000-000000000002'::uuid))
), 'rejected hypotheses are excluded from runtime Product context');
select ok(not (
  public.load_product_brain_context_v2(
    '03000000-0000-0000-0000-000000000001', 'pricing decision', 'pricing',
    current_setting('product_brain.c4_route_ticket')::uuid, 100
  ) -> 'hypotheses' @> jsonb_build_array(jsonb_build_object('record_id', '06000000-0000-0000-0000-000000000003'::uuid))
), 'expired hypotheses are excluded from runtime Product context');
select is(
  jsonb_array_length(public.load_product_brain_context_v2(
    '03000000-0000-0000-0000-000000000001', 'pricing decision', 'pricing',
    current_setting('product_brain.c4_route_ticket')::uuid, 100
  ) -> 'decisions'),
  0,
  'stale and rejected decisions are excluded from runtime Product context'
);
select ok(
  public.load_product_brain_context_v2(
    '03000000-0000-0000-0000-000000000001', 'pricing decision', 'pricing',
    current_setting('product_brain.c4_route_ticket')::uuid, 100
  ) -> 'professional' -> 'records' @> jsonb_build_array(jsonb_build_object('record_id', '10000000-0000-0000-0000-000000000001'::uuid)),
  'released global Professional evidence is returned only when it is qualified and route compatible'
);
select ok(not (
  public.load_product_brain_context_v2(
    '03000000-0000-0000-0000-000000000001', 'pricing decision', 'pricing',
    current_setting('product_brain.c4_route_ticket')::uuid, 100
  ) -> 'professional' -> 'records' @> jsonb_build_array(jsonb_build_object('record_id', '10000000-0000-0000-0000-000000000002'::uuid))
), 'Professional evidence with a non-SUPPORTS relationship is excluded');
select ok(not (
  public.load_product_brain_context_v2(
    '03000000-0000-0000-0000-000000000001', 'pricing decision', 'pricing',
    current_setting('product_brain.c4_route_ticket')::uuid, 100
  ) -> 'professional' -> 'records' @> jsonb_build_array(jsonb_build_object('record_id', '10000000-0000-0000-0000-000000000003'::uuid))
), 'Professional evidence with expired source rights is excluded');
select ok(not (
  public.load_product_brain_context_v2(
    '03000000-0000-0000-0000-000000000001', 'pricing decision', 'pricing',
    current_setting('product_brain.c4_route_ticket')::uuid, 100
  ) -> 'professional' -> 'records' @> jsonb_build_array(jsonb_build_object('record_id', '10000000-0000-0000-0000-000000000004'::uuid))
), 'Professional claims with an incompatible problem-type route are excluded');
select throws_ok(
  $$insert into public.playbooks (tenant_id, business_id, scope, title, review_status, evidence_quality, created_by) values ('02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', 'BUSINESS', 'Forged approved playbook', 'APPROVED', 'SOURCE_SUPPORTED', '01000000-0000-0000-0000-000000000001')$$,
  '42501', null, 'ordinary direct Product playbook writes cannot self-approve'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '01000000-0000-0000-0000-000000000004', true);
select is((select count(*)::integer from public.business_directives where id = '08000000-0000-0000-0000-000000000001'), 1, 'viewer reads active directive for its business');
select is((select count(*)::integer from public.business_facts where id = '05000000-0000-0000-0000-000000000001'), 1, 'viewer reads approved fact for its business');
update public.business_hypotheses
set statement = 'viewer mutation'
where id = '06000000-0000-0000-0000-000000000001';
select is(
  (select statement from public.business_hypotheses where id = '06000000-0000-0000-0000-000000000001'),
  'Pricing clarity may improve conversion.',
  'viewer cannot write Product Brain hypotheses'
);
select is((select count(*)::integer from public.claims where id = '0d000000-0000-0000-0000-000000000001'), 1, 'approved released Professional record is global and readable');
select is((select count(*)::integer from public.claims where id = '0d000000-0000-0000-0000-000000000002'), 0, 'unreleased Professional record is hidden');
select is((select count(*)::integer from public.professional_brain_releases), 1, 'only an approved current Professional release is readable');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '01000000-0000-0000-0000-000000000005', true);
select is((select count(*)::integer from public.business_facts where id = '05000000-0000-0000-0000-000000000001'), 0, 'same-tenant wrong-business owner fact read is zero');
select is((select count(*)::integer from public.business_unknowns where id = '07000000-0000-0000-0000-000000000001'), 0, 'same-tenant wrong-business unknown read is zero');
select is((select count(*)::integer from public.extraction_candidates where id = '0b000000-0000-0000-0000-000000000001'), 0, 'same-tenant wrong-business staging read is zero');
select is((select count(*)::integer from public.sources where id = '0e000000-0000-0000-0000-000000000001'), 0, 'same-tenant wrong-business source read is zero');
select throws_ok(
  $$insert into public.sources (tenant_id, business_id, scope, source_type, rights_status, title, created_by) values ('02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', 'BUSINESS', 'INTERNAL', 'AUTHORIZED_INTERNAL', 'Wrong-business source write', '01000000-0000-0000-0000-000000000005')$$,
  '42501', null, 'same-tenant wrong-business source write is denied'
);
select throws_ok(
  $$select public.record_user_correction_evidence('03000000-0000-0000-0000-000000000001', 'extraction_candidates', '0b000000-0000-0000-0000-000000000001', 'PUBLISHED_LIST_PRICE', '{}'::jsonb)$$,
  '42501', null, 'same-tenant wrong-business correction write is denied'
);
select throws_ok(
  $$select public.stage_product_brain_extraction_candidate('0a000000-0000-0000-0000-000000000001', 'PRICING', '{"amount":1}'::jsonb, 0.5)$$,
  '42501', 'The ingestion item is not available to this actor.', 'same-tenant wrong-business staging write is denied'
);
select throws_ok(
  $$select public.supersede_business_fact('05000000-0000-0000-0000-000000000001', 'PUBLISHED_LIST_PRICE', 'wrong-business', 'Wrong business', 'Wrong business.', '{}'::jsonb, 1, 'forged', 'VERIFIED')$$,
  '42501', null, 'same-tenant wrong-business caller cannot invoke the legacy fact supersession path'
);
select throws_ok(
  $$select public.transition_memory_state('business_hypotheses', '06000000-0000-0000-0000-000000000001', 'FACT', 'forged', '[]'::jsonb, '{}'::jsonb, true, 0)$$,
  '42501', null, 'same-tenant wrong-business caller cannot invoke the legacy transition path'
);
select throws_ok(
  $$insert into public.decision_records (tenant_id, business_id, title, summary, created_by) values ('02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', 'Wrong-business decision', 'Wrong-business decision.', '01000000-0000-0000-0000-000000000005')$$,
  '42501', null, 'same-tenant wrong-business decision write is denied'
);
select throws_ok(
  $$insert into public.playbooks (tenant_id, business_id, scope, title, created_by) values ('02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', 'BUSINESS', 'Wrong-business playbook', '01000000-0000-0000-0000-000000000005')$$,
  '42501', null, 'same-tenant wrong-business playbook write is denied'
);
select throws_ok(
  $$insert into public.lessons (tenant_id, business_id, scope, title, statement, created_by) values ('02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', 'BUSINESS', 'Wrong-business lesson', 'Wrong-business lesson.', '01000000-0000-0000-0000-000000000005')$$,
  '42501', null, 'same-tenant wrong-business lesson write is denied'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '01000000-0000-0000-0000-000000000006', true);
select is((select count(*)::integer from public.business_facts where id = '05000000-0000-0000-0000-000000000001'), 0, 'cross-tenant fact read is zero');
select is((select count(*)::integer from public.business_directives where id = '08000000-0000-0000-0000-000000000001'), 0, 'cross-tenant directive read is zero');
select throws_ok(
  $$select public.record_user_correction_evidence('03000000-0000-0000-0000-000000000001', 'extraction_candidates', '0b000000-0000-0000-0000-000000000001', 'PUBLISHED_LIST_PRICE', '{}'::jsonb)$$,
  '42501', null, 'cross-tenant correction write is denied'
);
select throws_ok(
  $$select public.stage_product_brain_extraction_candidate('0a000000-0000-0000-0000-000000000001', 'PRICING', '{"amount":1}'::jsonb, 0.5)$$,
  '42501', 'The ingestion item is not available to this actor.', 'cross-tenant staging write is denied'
);
reset role;

select ok(not has_table_privilege('authenticated', 'public.business_directives', 'insert,update,delete'), 'authenticated users hold no direct directive mutation grant');
select ok(not has_table_privilege('authenticated', 'public.business_facts', 'insert,update,delete'), 'authenticated users hold no direct fact confirmation mutation grant');
select ok(has_function_privilege('authenticated', 'public.stage_product_brain_extraction_candidate(uuid, text, jsonb, numeric, jsonb, text)', 'execute'), 'authenticated server path can invoke the actor-scoped staging capability');
select ok(not has_function_privilege('anon', 'public.stage_product_brain_extraction_candidate(uuid, text, jsonb, numeric, jsonb, text)', 'execute'), 'anonymous callers cannot stage extraction candidates');
select ok(not has_table_privilege('authenticated', 'public.extraction_candidates', 'insert,update,delete'), 'the staging capability grants no direct candidate-table mutation');
select ok(not has_function_privilege('authenticated', 'public.supersede_business_fact(uuid, text, text, text, text, jsonb, numeric, text, text, uuid, text)', 'execute'), 'authenticated callers cannot invoke the legacy caller-approved fact supersession function');
select ok(has_function_privilege('authenticated', 'public.transition_memory_state(text, uuid, public.memory_state, text, jsonb, jsonb, boolean, integer)', 'execute'), 'frozen non-Product transition flows retain their narrow RPC while the evidence trigger blocks hypothesis-to-fact promotion');
select ok(not has_function_privilege('service_role', 'public.stage_product_brain_extraction_candidate(uuid, text, jsonb, numeric, jsonb, text)', 'execute'), 'service_role has no Product extraction RPC privilege');
select ok(not has_function_privilege('service_role', 'public.confirm_product_fact_from_evidence(uuid, text, text, uuid)', 'execute'), 'service_role has no Product fact-confirmation RPC privilege');
select ok(not has_function_privilege('service_role', 'public.load_product_brain_context_v2(uuid, text, text, uuid, integer)', 'execute'), 'service_role has no Product context RPC privilege');

select * from finish();
rollback;
