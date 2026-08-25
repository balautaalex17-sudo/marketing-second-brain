begin;

select plan(57);

-- The migration is infrastructure only. This runs before fictional rows and rolls back.
select is(
  (select coalesce(sum(row_count), 0)::bigint from (
    select count(*)::bigint as row_count from public.sources union all
    select count(*)::bigint from public.source_versions union all
    select count(*)::bigint from public.claims union all
    select count(*)::bigint from public.claim_evidence union all
    select count(*)::bigint from public.claim_relationships union all
    select count(*)::bigint from public.playbooks union all
    select count(*)::bigint from public.playbook_steps union all
    select count(*)::bigint from public.businesses union all
    select count(*)::bigint from public.business_facts union all
    select count(*)::bigint from public.business_hypotheses union all
    select count(*)::bigint from public.decision_records union all
    select count(*)::bigint from public.lessons union all
    select count(*)::bigint from public.memory_records union all
    select count(*)::bigint from public.memory_state_transitions
  ) counts), 0::bigint, 'Phase 2 production knowledge tables are empty before isolated fixtures'
);

-- Trusted fixture setup is explicitly scoped to this rolled-back transaction.
select set_config('request.jwt.claim.role', 'service_role', true);
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('00000000-0000-0000-0000-0000000002a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'fixture-owner-a@example.test', 'not-used', now(), '{}', '{}'),
  ('00000000-0000-0000-0000-0000000002b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'fixture-owner-b@example.test', 'not-used', now(), '{}', '{}'),
  ('00000000-0000-0000-0000-0000000002c3', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'fixture-viewer@example.test', 'not-used', now(), '{}', '{}'),
  ('00000000-0000-0000-0000-0000000002d4', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'fixture-editor@example.test', 'not-used', now(), '{}', '{}');
insert into public.tenants (id, name, slug, created_by) values
  ('20000000-0000-0000-0000-0000000000a1', 'Fixture Tenant A', 'fixture-tenant-a', '00000000-0000-0000-0000-0000000002a1'),
  ('20000000-0000-0000-0000-0000000000b2', 'Fixture Tenant B', 'fixture-tenant-b', '00000000-0000-0000-0000-0000000002b2');
insert into public.tenant_memberships (tenant_id, user_id, role) values
  ('20000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000002a1', 'owner'),
  ('20000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000002b2', 'owner'),
  ('20000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000002c3', 'viewer'),
  ('20000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000002d4', 'editor');
insert into public.businesses (id, tenant_id, name, slug, created_by) values
  ('30000000-0000-0000-0000-0000000000a1', '20000000-0000-0000-0000-0000000000a1', 'Fixture Business A', 'fixture-business-a', '00000000-0000-0000-0000-0000000002a1'),
  ('30000000-0000-0000-0000-0000000000a2', '20000000-0000-0000-0000-0000000000a1', 'Fixture Business A Two', 'fixture-business-a-two', '00000000-0000-0000-0000-0000000002a1'),
  ('30000000-0000-0000-0000-0000000000b2', '20000000-0000-0000-0000-0000000000b2', 'Fixture Business B', 'fixture-business-b', '00000000-0000-0000-0000-0000000002b2');
insert into public.sources (id, tenant_id, business_id, scope, source_type, rights_status, title, review_status, created_by) values
  ('40000000-0000-0000-0000-0000000000a1', '20000000-0000-0000-0000-0000000000a1', null, 'TENANT', 'INTERNAL', 'AUTHORIZED_INTERNAL', 'Fixture source A', 'APPROVED', '00000000-0000-0000-0000-0000000002a1'),
  ('40000000-0000-0000-0000-0000000000b2', '20000000-0000-0000-0000-0000000000b2', null, 'TENANT', 'INTERNAL', 'AUTHORIZED_INTERNAL', 'Fixture source B', 'APPROVED', '00000000-0000-0000-0000-0000000002b2'),
  ('40000000-0000-0000-0000-0000000000c3', null, null, 'GLOBAL', 'INTERNAL', 'AUTHORIZED_INTERNAL', 'Fixture global approved', 'APPROVED', '00000000-0000-0000-0000-0000000002a1'),
  ('40000000-0000-0000-0000-0000000000d4', null, null, 'GLOBAL', 'INTERNAL', 'AUTHORIZED_INTERNAL', 'Fixture global draft', 'DRAFT', '00000000-0000-0000-0000-0000000002a1'),
  ('40000000-0000-0000-0000-0000000000e5', '20000000-0000-0000-0000-0000000000a1', '30000000-0000-0000-0000-0000000000a2', 'BUSINESS', 'INTERNAL', 'AUTHORIZED_INTERNAL', 'Fixture business source A two', 'APPROVED', '00000000-0000-0000-0000-0000000002a1'),
  ('40000000-0000-0000-0000-0000000000f6', '20000000-0000-0000-0000-0000000000a1', null, 'TENANT', 'INTERNAL', 'RESTRICTED', 'Fixture restricted source', 'APPROVED', '00000000-0000-0000-0000-0000000002a1');
insert into public.source_versions (id, source_id, version_label, notes, created_by) values
  ('50000000-0000-0000-0000-0000000000a1', '40000000-0000-0000-0000-0000000000a1', 'fixture-a-v1', 'fictional metadata', '00000000-0000-0000-0000-0000000002a1'),
  ('50000000-0000-0000-0000-0000000000b2', '40000000-0000-0000-0000-0000000000b2', 'fixture-b-v1', 'fictional metadata', '00000000-0000-0000-0000-0000000002b2'),
  ('50000000-0000-0000-0000-0000000000e5', '40000000-0000-0000-0000-0000000000e5', 'fixture-business-a-two-v1', 'fictional metadata', '00000000-0000-0000-0000-0000000002a1'),
  ('50000000-0000-0000-0000-0000000000f6', '40000000-0000-0000-0000-0000000000f6', 'fixture-restricted-v1', 'fictional metadata', '00000000-0000-0000-0000-0000000002a1');
insert into public.claims (id, tenant_id, business_id, scope, statement, review_status, confidence, created_by) values
  ('60000000-0000-0000-0000-0000000000a1', '20000000-0000-0000-0000-0000000000a1', null, 'TENANT', 'Fixture claim A', 'APPROVED', 0.80, '00000000-0000-0000-0000-0000000002a1'),
  ('60000000-0000-0000-0000-0000000000a2', '20000000-0000-0000-0000-0000000000a1', null, 'TENANT', 'Fixture claim A contradiction', 'APPROVED', 0.80, '00000000-0000-0000-0000-0000000002a1'),
  ('60000000-0000-0000-0000-0000000000a3', '20000000-0000-0000-0000-0000000000a1', '30000000-0000-0000-0000-0000000000a1', 'BUSINESS', 'Fixture business claim A', 'APPROVED', 0.80, '00000000-0000-0000-0000-0000000002a1'),
  ('60000000-0000-0000-0000-0000000000a4', '20000000-0000-0000-0000-0000000000a1', '30000000-0000-0000-0000-0000000000a2', 'BUSINESS', 'Fixture business claim A two', 'APPROVED', 0.80, '00000000-0000-0000-0000-0000000002a1'),
  ('60000000-0000-0000-0000-0000000000b2', '20000000-0000-0000-0000-0000000000b2', null, 'TENANT', 'Fixture claim B', 'APPROVED', 0.80, '00000000-0000-0000-0000-0000000002b2');
insert into public.claim_evidence (claim_id, source_id, source_version_id, relationship, evidence_quality, confidence, notes, created_by) values
  ('60000000-0000-0000-0000-0000000000a1', '40000000-0000-0000-0000-0000000000a1', '50000000-0000-0000-0000-0000000000a1', 'SUPPORTS', 'SOURCE_SUPPORTED', 0.80, 'fictional support', '00000000-0000-0000-0000-0000000002a1');
insert into public.claim_relationships (claim_id, related_claim_id, relationship, notes, created_by) values
  ('60000000-0000-0000-0000-0000000000a1', '60000000-0000-0000-0000-0000000000a2', 'CONTRADICTS', 'fictional contradiction', '00000000-0000-0000-0000-0000000002a1');
insert into public.playbooks (id, tenant_id, scope, title, review_status, confidence, channels, created_by) values
  ('70000000-0000-0000-0000-0000000000a1', '20000000-0000-0000-0000-0000000000a1', 'TENANT', 'Fixture playbook A', 'APPROVED', 0.80, '["fixture"]', '00000000-0000-0000-0000-0000000002a1'),
  ('70000000-0000-0000-0000-0000000000b2', '20000000-0000-0000-0000-0000000000b2', 'TENANT', 'Fixture playbook B', 'APPROVED', 0.80, '["fixture"]', '00000000-0000-0000-0000-0000000002b2');
insert into public.playbook_steps (playbook_id, step_order, title, instruction, created_by) values
  ('70000000-0000-0000-0000-0000000000a1', 1, 'Fixture step one', 'Fictional structured instruction.', '00000000-0000-0000-0000-0000000002a1'),
  ('70000000-0000-0000-0000-0000000000a1', 2, 'Fixture step two', 'Fictional structured instruction.', '00000000-0000-0000-0000-0000000002a1');
insert into public.business_facts (id, tenant_id, business_id, category, fact_key, label, statement, value, confidence, confidence_basis, verification_method, created_by) values
  ('80000000-0000-0000-0000-0000000000a1', '20000000-0000-0000-0000-0000000000a1', '30000000-0000-0000-0000-0000000000a1', 'FIXTURE', 'fixture-a', 'Fixture fact A', 'Fixture fact A statement', '{}', 0.90, 'fixture', 'fixture-check', '00000000-0000-0000-0000-0000000002a1'),
  ('80000000-0000-0000-0000-0000000000a2', '20000000-0000-0000-0000-0000000000a1', '30000000-0000-0000-0000-0000000000a2', 'FIXTURE', 'fixture-a-two', 'Fixture fact A two', 'Fixture fact A two statement', '{}', 0.90, 'fixture', 'fixture-check', '00000000-0000-0000-0000-0000000002a1'),
  ('80000000-0000-0000-0000-0000000000b2', '20000000-0000-0000-0000-0000000000b2', '30000000-0000-0000-0000-0000000000b2', 'FIXTURE', 'fixture-b', 'Fixture fact B', 'Fixture fact B statement', '{}', 0.90, 'fixture', 'fixture-check', '00000000-0000-0000-0000-0000000002b2');
insert into public.business_hypotheses (id, tenant_id, business_id, label, statement, rationale, verification_plan, review_status, confidence, created_by) values
  ('90000000-0000-0000-0000-0000000000a1', '20000000-0000-0000-0000-0000000000a1', '30000000-0000-0000-0000-0000000000a1', 'Fixture hypothesis A', 'Fixture hypothesis A statement', 'fixture rationale', 'Fixture verification', 'APPROVED', 0.70, '00000000-0000-0000-0000-0000000002a1'),
  ('90000000-0000-0000-0000-0000000000b2', '20000000-0000-0000-0000-0000000000b2', '30000000-0000-0000-0000-0000000000b2', 'Fixture hypothesis B', 'Fixture hypothesis B statement', 'fixture rationale', 'Fixture verification', 'APPROVED', 0.70, '00000000-0000-0000-0000-0000000002b2');
insert into public.decision_records (id, tenant_id, business_id, title, summary, decision_type, question, selected_action, rationale, evidence_refs, review_status, confidence, created_by) values
  ('d0000000-0000-0000-0000-0000000000a1', '20000000-0000-0000-0000-0000000000a1', '30000000-0000-0000-0000-0000000000a1', 'Fixture decision A', 'Fixture decision summary', 'FIXTURE', 'Fixture question', '{"kind":"fixture"}'::jsonb, 'Fixture rationale', '[{"sourceVersionId":"50000000-0000-0000-0000-0000000000a1"}]'::jsonb, 'APPROVED', 0.70, '00000000-0000-0000-0000-0000000002a1'),
  ('d0000000-0000-0000-0000-0000000000b2', '20000000-0000-0000-0000-0000000000b2', '30000000-0000-0000-0000-0000000000b2', 'Fixture decision B', 'Fixture decision summary', 'FIXTURE', 'Fixture question', '{"kind":"fixture"}'::jsonb, 'Fixture rationale', '[]'::jsonb, 'APPROVED', 0.70, '00000000-0000-0000-0000-0000000002b2');
insert into public.lessons (id, tenant_id, scope, title, statement, memory_state, review_status, confidence, replication_count, replication_metadata, created_by) values
  ('a0000000-0000-0000-0000-0000000000a1', '20000000-0000-0000-0000-0000000000a1', 'TENANT', 'Fixture lesson A', 'Fixture lesson A statement', 'REPLICATED_LESSON', 'APPROVED', 0.80, 0, '{}'::jsonb, '00000000-0000-0000-0000-0000000002a1'),
  ('a0000000-0000-0000-0000-0000000000a2', '20000000-0000-0000-0000-0000000000a1', 'TENANT', 'Fixture lesson observation', 'Fixture observation', 'OBSERVATION', 'APPROVED', 0.80, 2, '{"reviewedReplication":true}'::jsonb, '00000000-0000-0000-0000-0000000002a1'),
  ('a0000000-0000-0000-0000-0000000000b2', '20000000-0000-0000-0000-0000000000b2', 'TENANT', 'Fixture lesson B', 'Fixture lesson B statement', 'REPLICATED_LESSON', 'APPROVED', 0.80, 0, '{}'::jsonb, '00000000-0000-0000-0000-0000000002b2');

select is((select count(*)::integer from public.source_versions where source_id = '40000000-0000-0000-0000-0000000000a1'), 1, 'tenant source retains version metadata');
select is((select count(*)::integer from public.claim_evidence where claim_id = '60000000-0000-0000-0000-0000000000a1'), 1, 'claim retains source evidence');
select is((select evidence_quality::text from public.claims where id = '60000000-0000-0000-0000-0000000000a1'), 'SOURCE_SUPPORTED', 'claim evidence deterministically refreshes authoritative evidence quality');
select is((select count(*)::integer from public.claim_relationships where relationship = 'CONTRADICTS'), 1, 'claim retains stored contradiction');
select throws_ok($$insert into public.playbook_steps (playbook_id, step_order, title, instruction, created_by) values ('70000000-0000-0000-0000-0000000000a1', 1, 'duplicate', 'duplicate', '00000000-0000-0000-0000-0000000002a1')$$, '23505', null, 'duplicate playbook step order is denied');
select ok(exists(select 1 from public.memory_records where entity_table = 'claims' and entity_id = '60000000-0000-0000-0000-0000000000a1'), 'authoritative claim has a synchronized retrieval projection');
select ok(exists(select 1 from public.memory_records where entity_table = 'playbooks' and entity_id = '70000000-0000-0000-0000-0000000000a1' and search_document @@ plainto_tsquery('simple', 'structured')), 'step changes refresh the parent playbook projection');
select ok(exists(select 1 from public.memory_records where entity_table = 'decision_records' and entity_id = 'd0000000-0000-0000-0000-0000000000a1' and source_refs @> '[{"sourceVersionId":"50000000-0000-0000-0000-0000000000a1"}]'::jsonb), 'decision evidence references are retained for Context Builder citations');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000002a1', true);
select is((select count(*)::integer from public.sources where id = '40000000-0000-0000-0000-0000000000b2'), 0, 'Tenant A cannot access Tenant B sources');
select is((select count(*)::integer from public.source_versions where id = '50000000-0000-0000-0000-0000000000b2'), 0, 'Tenant A cannot access Tenant B source versions');
select is((select count(*)::integer from public.claims where id = '60000000-0000-0000-0000-0000000000b2'), 0, 'Tenant A cannot access Tenant B claims');
select is((select count(*)::integer from public.playbooks where id = '70000000-0000-0000-0000-0000000000b2'), 0, 'Tenant A cannot access Tenant B playbooks');
select is((select count(*)::integer from public.business_facts where id = '80000000-0000-0000-0000-0000000000b2'), 0, 'Tenant A cannot access Tenant B facts');
select is((select count(*)::integer from public.business_hypotheses where id = '90000000-0000-0000-0000-0000000000b2'), 0, 'Tenant A cannot access Tenant B hypotheses');
select is((select count(*)::integer from public.lessons where id = 'a0000000-0000-0000-0000-0000000000b2'), 0, 'Tenant A cannot access Tenant B lessons');
select is((select count(*)::integer from public.decision_records where id = 'd0000000-0000-0000-0000-0000000000b2'), 0, 'Tenant A cannot access Tenant B decision history');
select is((select count(*)::integer from public.memory_records where business_id = '30000000-0000-0000-0000-0000000000a2'), 2, 'tenant owner can inspect both same-tenant Business A2 projections through its explicit business id');
select throws_ok($$select public.transition_memory_state('claims', '60000000-0000-0000-0000-0000000000a1', 'FACT', 'Fixture confirmation', '[]'::jsonb, '{}'::jsonb, true, 0)$$, '42501', 'HYPOTHESIS to FACT promotion requires the canonical evidence authority resolver.', 'caller confirmation cannot promote a hypothesis to fact');
select is((select count(*)::integer from public.memory_state_transitions where entity_id = '60000000-0000-0000-0000-0000000000a1'), 0, 'rejected caller promotion writes no transition history');
select is((select memory_state::text from public.memory_records where entity_id = '60000000-0000-0000-0000-0000000000a1'), 'HYPOTHESIS', 'rejected caller promotion leaves the retrieval projection untrusted');
select throws_ok($$update public.claims set memory_state = 'STALE' where id = '60000000-0000-0000-0000-0000000000a1'$$, '42501', null, 'direct invalid transition is blocked');
select throws_ok($$insert into public.claim_evidence (claim_id, source_version_id, relationship, created_by) values ('60000000-0000-0000-0000-0000000000a1', '50000000-0000-0000-0000-0000000000b2', 'SUPPORTS', '00000000-0000-0000-0000-0000000002a1')$$, '23514', 'Evidence must be global or belong to the same tenant as its claim.', 'cross-tenant evidence link is blocked');
select throws_ok($$insert into public.claim_relationships (claim_id, related_claim_id, relationship, created_by) values ('60000000-0000-0000-0000-0000000000a1', '60000000-0000-0000-0000-0000000000b2', 'CONTRADICTS', '00000000-0000-0000-0000-0000000002a1')$$, '23514', 'Claim relationships must remain inside one knowledge scope.', 'cross-tenant claim relation is blocked');
select throws_ok($$insert into public.claim_relationships (claim_id, related_claim_id, relationship, created_by) values ('60000000-0000-0000-0000-0000000000a3', '60000000-0000-0000-0000-0000000000a4', 'CONTRADICTS', '00000000-0000-0000-0000-0000000002a1')$$, '23514', 'Business-scoped claim relationships must use the same business.', 'cross-business claim relation is blocked');
select throws_ok($$insert into public.claim_evidence (claim_id, source_version_id, relationship, created_by) values ('60000000-0000-0000-0000-0000000000a3', '50000000-0000-0000-0000-0000000000e5', 'SUPPORTS', '00000000-0000-0000-0000-0000000002a1')$$, '23514', 'Business-scoped evidence must support a claim for the same business.', 'cross-business claim provenance is blocked');
select throws_ok($$insert into public.claim_evidence (claim_id, source_version_id, relationship, created_by) values ('60000000-0000-0000-0000-0000000000a1', '50000000-0000-0000-0000-0000000000e5', 'SUPPORTS', '00000000-0000-0000-0000-0000000002a1')$$, '23514', 'Business-scoped evidence must support a claim for the same business.', 'tenant claim cannot use a business-scoped source');
select throws_ok($$update public.business_facts set source_version_id = '50000000-0000-0000-0000-0000000000e5' where id = '80000000-0000-0000-0000-0000000000a1'$$, '23514', 'Business provenance must use a source version for the same business.', 'business fact provenance cannot cross businesses');
select throws_ok($$update public.business_hypotheses set source_version_id = '50000000-0000-0000-0000-0000000000e5' where id = '90000000-0000-0000-0000-0000000000a1'$$, '23514', 'Business provenance must use a source version for the same business.', 'business hypothesis provenance cannot cross businesses');
select throws_ok($$insert into public.claim_evidence (claim_id, source_version_id, relationship, created_by) values ('60000000-0000-0000-0000-0000000000a1', '50000000-0000-0000-0000-0000000000f6', 'SUPPORTS', '00000000-0000-0000-0000-0000000002a1')$$, '23514', 'Source rights status does not permit knowledge support.', 'restricted source cannot support claim evidence');
select throws_ok($$select public.supersede_business_fact('80000000-0000-0000-0000-0000000000a1', 'FIXTURE', 'fixture-a-replacement', 'Fixture replacement', 'Fixture replacement statement', '{}'::jsonb, 0.90, 'fixture', 'fixture-check', null, 'fixture supersession')$$, '42501', null, 'caller-provided fact supersession is revoked');
select ok(exists(select 1 from public.business_facts where id = '80000000-0000-0000-0000-0000000000a1' and archived_at is null and superseded_by is null), 'denied supersession leaves the original fact active');
select ok(not exists(select 1 from public.business_facts where supersedes_id = '80000000-0000-0000-0000-0000000000a1'), 'denied supersession creates no replacement lineage');
select is((select evidence_quality::text from public.business_facts where id = '80000000-0000-0000-0000-0000000000a1'), 'OBSERVATIONAL', 'source-less confirmed fact has observational rather than invented source quality');
select is((select review_status::text from public.business_facts where id = '80000000-0000-0000-0000-0000000000a1'), 'APPROVED', 'denied supersession cannot alter the original review state');
select ok(exists(select 1 from public.memory_records where entity_table = 'business_facts' and business_id = '30000000-0000-0000-0000-0000000000a1'), 'denied supersession keeps the original synchronized projection');
select ok(public.transition_memory_state('business_hypotheses', '90000000-0000-0000-0000-0000000000a1', 'REJECTED', 'Fixture rejection', '[]'::jsonb, '{}'::jsonb, false, 0) is not null, 'business hypothesis rejection uses the central transition');
select is((select memory_state::text from public.business_hypotheses where id = '90000000-0000-0000-0000-0000000000a1'), 'REJECTED', 'rejected hypothesis remains a hypothesis record rather than a fact');
select is((select review_status::text from public.business_hypotheses where id = '90000000-0000-0000-0000-0000000000a1'), 'REJECTED', 'rejection synchronizes review status');
select ok(public.transition_memory_state('lessons', 'a0000000-0000-0000-0000-0000000000a2', 'LOCAL_LESSON', 'Fixture evidence', '[{"sourceVersionId":"50000000-0000-0000-0000-0000000000a1"}]'::jsonb, '{}'::jsonb, false, 0) is not null, 'lesson observation can become local lesson with evidence');
select is((select review_status::text from public.lessons where id = 'a0000000-0000-0000-0000-0000000000a2'), 'APPROVED', 'positive lesson transition synchronizes approved review status');
select ok(public.transition_memory_state('lessons', 'a0000000-0000-0000-0000-0000000000a2', 'REPLICATED_LESSON', 'Fixture replication', '[{"sourceVersionId":"50000000-0000-0000-0000-0000000000a1"}]'::jsonb, '{"reviewedReplication":true}'::jsonb, false, 2) is not null, 'lesson promotion requires reviewed replication metadata');
select is((select count(*)::integer from public.memory_state_transitions where entity_id = 'a0000000-0000-0000-0000-0000000000a2'), 2, 'lesson transition history retains both legal transitions');
select throws_ok($$update public.memory_state_transitions set reason = 'mutate' where entity_id = '60000000-0000-0000-0000-0000000000a1'$$, '42501', null, 'transition history cannot be updated');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000002c3', true);
update public.claims set statement = 'viewer edit' where id = '60000000-0000-0000-0000-0000000000a1';
select is((select statement from public.claims where id = '60000000-0000-0000-0000-0000000000a1'), 'Fixture claim A', 'viewer cannot alter knowledge');
select is((select count(*)::integer from public.sources where id = '40000000-0000-0000-0000-0000000000c3'), 1, 'approved global records are readable');
select is((select count(*)::integer from public.sources where id = '40000000-0000-0000-0000-0000000000d4'), 0, 'global drafts are hidden');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000002d4', true);
select throws_ok($$insert into public.claims (tenant_id, scope, statement, memory_state, created_by) values ('20000000-0000-0000-0000-0000000000a1', 'TENANT', 'forbidden initial fact', 'FACT', '00000000-0000-0000-0000-0000000002d4')$$, '42501', 'Initial memory states must use the governed draft state for this entity.', 'normal tenant user cannot insert a claim as FACT');
insert into public.claims (id, tenant_id, scope, statement, memory_state, created_by) values ('60000000-0000-0000-0000-0000000000d4', '20000000-0000-0000-0000-0000000000a1', 'TENANT', 'Editor draft fixture', 'HYPOTHESIS', '00000000-0000-0000-0000-0000000002d4');
select is((select count(*)::integer from public.claims where id = '60000000-0000-0000-0000-0000000000d4' and review_status = 'DRAFT'), 1, 'editor can read their own draft');
select throws_ok($$update public.claims set evidence_quality = 'REPLICATED' where id = '60000000-0000-0000-0000-0000000000d4'$$, '42501', null, 'editor cannot self-assign claim evidence quality through the Data API');
with inserted as (
  insert into public.claim_evidence (claim_id, source_version_id, relationship, created_by)
  values ('60000000-0000-0000-0000-0000000000d4', '50000000-0000-0000-0000-0000000000a1', 'SUPPORTS', '00000000-0000-0000-0000-0000000002d4')
  returning id
)
select is((select count(*)::integer from inserted), 1, 'editor can attach permitted evidence to an own draft through the security-definer projection refresher');
insert into public.sources (id, tenant_id, scope, source_type, rights_status, title, created_by) values
  ('40000000-0000-0000-0000-0000000000a7', '20000000-0000-0000-0000-0000000000a1', 'TENANT', 'INTERNAL', 'AUTHORIZED_INTERNAL', 'Editor source draft', '00000000-0000-0000-0000-0000000002d4');
insert into public.playbooks (id, tenant_id, scope, title, created_by) values
  ('70000000-0000-0000-0000-0000000000a7', '20000000-0000-0000-0000-0000000000a1', 'TENANT', 'Editor playbook draft', '00000000-0000-0000-0000-0000000002d4');
update public.sources set review_status = 'IN_REVIEW' where id = '40000000-0000-0000-0000-0000000000a7';
select is((select review_status::text from public.sources where id = '40000000-0000-0000-0000-0000000000a7'), 'IN_REVIEW', 'editor can submit an own source draft for review');
update public.claims set review_status = 'IN_REVIEW' where id = '60000000-0000-0000-0000-0000000000d4';
select is((select review_status::text from public.claims where id = '60000000-0000-0000-0000-0000000000d4'), 'IN_REVIEW', 'editor can submit an own claim draft for review');
update public.playbooks set review_status = 'IN_REVIEW' where id = '70000000-0000-0000-0000-0000000000a7';
select is((select review_status::text from public.playbooks where id = '70000000-0000-0000-0000-0000000000a7'), 'IN_REVIEW', 'editor can submit an own playbook draft for review');
update public.claims set statement = 'editor mutation after submission' where id = '60000000-0000-0000-0000-0000000000d4';
select is((select statement from public.claims where id = '60000000-0000-0000-0000-0000000000d4'), 'Editor draft fixture', 'editor cannot edit a claim after submission');
select throws_ok($$insert into public.sources (scope, source_type, rights_status, title, created_by) values ('GLOBAL', 'INTERNAL', 'AUTHORIZED_INTERNAL', 'forbidden global fixture', '00000000-0000-0000-0000-0000000002d4')$$, '42501', null, 'normal tenant user cannot create GLOBAL rows');
select throws_ok($$select public.transition_memory_state('lessons', 'a0000000-0000-0000-0000-0000000000a1', 'INDUSTRY_CANDIDATE', 'fixture promotion', '[]'::jsonb, '{}'::jsonb, false, 2)$$, '42501', 'Only a tenant owner or admin can transition memory.', 'editor cannot promote globally');
reset role;

select * from finish();
rollback;
