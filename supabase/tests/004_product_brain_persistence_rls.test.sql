begin;

select plan(54);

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

insert into public.ingestion_runs (id, tenant_id, business_id, source_kind, status, requested_by)
values ('09000000-0000-0000-0000-000000000001', '02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', 'WEBSITE', 'SUCCEEDED', '01000000-0000-0000-0000-000000000001');
insert into public.ingestion_items (id, tenant_id, business_id, ingestion_run_id, source_url, content_hash, page_kind)
values ('0a000000-0000-0000-0000-000000000001', '02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', '09000000-0000-0000-0000-000000000001', 'https://business-a.example/pricing', repeat('a', 64), 'PRICING');
insert into public.extraction_candidates (id, tenant_id, business_id, ingestion_item_id, candidate_type, payload, confidence)
values ('0b000000-0000-0000-0000-000000000001', '02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', '0a000000-0000-0000-0000-000000000001', 'PRICING', '{"amount":49}'::jsonb, 0.70);
insert into public.sources (id, tenant_id, business_id, scope, source_type, rights_status, title, review_status, created_by)
values ('0e000000-0000-0000-0000-000000000001', '02000000-0000-0000-0000-000000000001', '03000000-0000-0000-0000-000000000001', 'BUSINESS', 'INTERNAL', 'AUTHORIZED_INTERNAL', 'Business A source', 'APPROVED', '01000000-0000-0000-0000-000000000001');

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
select ok(public.stage_product_brain_extraction_candidate(
  '0a000000-0000-0000-0000-000000000001', 'PRICING', '{"amount":79}'::jsonb, 0.5
) is not null, 'actor-bound ingestion can stage only an untrusted candidate for its own business');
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
  '42501', 'Evidence cannot confirm this claim category.', 'control-plane directives can never be promoted into business facts'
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

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '01000000-0000-0000-0000-000000000004', true);
select is((select count(*)::integer from public.business_directives where id = '08000000-0000-0000-0000-000000000001'), 1, 'viewer reads active directive for its business');
select is((select count(*)::integer from public.business_facts where id = '05000000-0000-0000-0000-000000000001'), 1, 'viewer reads approved fact for its business');
select is((
  with attempted as (
    update public.business_hypotheses
    set statement = 'viewer mutation'
    where id = '06000000-0000-0000-0000-000000000001'
    returning id
  ) select count(*)::integer from attempted
), 0, 'viewer cannot write Product Brain hypotheses');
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

select * from finish();
rollback;
