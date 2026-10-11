-- One atomic owner-authorized import into the existing memory and decision tables.
-- Business content is supplied as a reviewed profile, never seeded globally.
-- Manual statements use an internal source identity, never a fabricated fetched URL.
-- Existing website RPCs still enforce HTTPS independently.
alter table public.ingestion_items drop constraint ingestion_items_https_only;
alter table public.ingestion_items add constraint ingestion_items_https_only check (
  source_url is null or source_url ~ '^https://' or
  (page_kind = 'OWNER_PROFILE' and source_url ~ '^urn:second-brain:source:[0-9a-f-]{36}$')
);
alter table public.ingestion_run_pages drop constraint ingestion_run_pages_https;
alter table public.ingestion_run_pages add constraint ingestion_run_pages_https check (
  source_url ~ '^https://' or
  (page_kind = 'OWNER_PROFILE' and source_url ~ '^urn:second-brain:source:[0-9a-f-]{36}$')
);
alter table public.ingestion_run_pages drop constraint ingestion_run_pages_planned_url_https;
alter table public.ingestion_run_pages add constraint ingestion_run_pages_planned_url_https check (
  planned_url ~ '^https://' or
  (page_kind = 'OWNER_PROFILE' and planned_url ~ '^urn:second-brain:source:[0-9a-f-]{36}$')
);

-- Canonical staging writes remain unavailable to ordinary table callers. This
-- private owner-only writer constructs their full lineage before invoking the
-- unchanged fact-promotion authority check. It has no arbitrary update path.
create schema business_setup_private;
revoke all on schema business_setup_private from public, anon;
grant usage on schema business_setup_private to authenticated;
create function business_setup_private.import_owner_profile(p_tenant_id uuid, p_profile jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
set lock_timeout = '5s'
as $$
declare
  actor_id uuid := auth.uid();
  business_id uuid := gen_random_uuid();
  session_id uuid := gen_random_uuid();
  source_id uuid;
  version_id uuid;
  source_map jsonb := '{}'::jsonb;
  item_map jsonb := '{}'::jsonb;
  candidate_map jsonb := '{}'::jsonb;
  ingestion_id uuid := gen_random_uuid();
  ingestion_item_id uuid;
  candidate_id uuid;
  evidence_id uuid;
  fact_id uuid;
  canonical_locator text;
  source_hash text;
  item jsonb;
  field_name text;
  profile_key text := p_profile->>'id';
  content_hash text := encode(extensions.digest(p_profile::text, 'sha256'), 'hex');
  prior public.sources%rowtype;
begin
  if actor_id is null or not public.has_tenant_role(p_tenant_id, array['owner','admin']::public.tenant_role[]) then
    raise exception using errcode = '42501', message = 'Workspace owner or admin access is required.';
  end if;
  if jsonb_typeof(p_profile) is distinct from 'object' or octet_length(p_profile::text) > 262144
     or (p_profile->>'schemaVersion') is distinct from '1'
     or coalesce(profile_key, '') !~ '^[a-z0-9]+([-_][a-z0-9]+)*$'
     or length(profile_key) > 100
     or jsonb_typeof(p_profile->'business') is distinct from 'object'
     or jsonb_typeof(p_profile->'session') is distinct from 'object' then
    raise exception using errcode = '22023', message = 'A bounded versioned business profile is required.';
  end if;
  foreach field_name in array array['sources','facts','hypotheses','unknowns','directives'] loop
    if jsonb_typeof(p_profile->field_name) is distinct from 'array'
       or jsonb_array_length(p_profile->field_name) > 60 then
      raise exception using errcode = '22023', message = 'Profile collections must be bounded arrays.';
    end if;
  end loop;
  if jsonb_array_length(p_profile->'sources') = 0
     or (p_profile->>'asOf')::date > current_date
     or char_length(btrim(coalesce(p_profile#>>'{session,question}', ''))) not between 5 and 2000 then
    raise exception using errcode = '22023', message = 'Dated sources and a session question are required.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_tenant_id::text || ':profile:' || profile_key, 0));
  select row.* into prior from public.sources row
    where row.tenant_id = p_tenant_id and row.external_reference = 'profile-import:' || profile_key
    and row.archived_at is null limit 1;
  if found then
    if not public.can_manage_business_context(p_tenant_id, prior.business_id)
       or not exists (select 1 from public.businesses b where b.id = prior.business_id and b.archived_at is null) then
      raise exception using errcode = '42501', message = 'Current business manager access is required.';
    end if;
    if prior.metadata->>'profileHash' is distinct from content_hash then
      raise exception using errcode = '23505', message = 'This profile version already exists with different content.';
    end if;
    return jsonb_build_object('businessId', prior.business_id, 'sessionId', prior.metadata->>'sessionId', 'replayed', true);
  end if;
  -- Slug uniqueness rejects replacing an existing business or another import version.
  insert into public.businesses (id, tenant_id, name, slug, description, industry, website_url, created_by, updated_by)
    values (business_id, p_tenant_id, p_profile#>>'{business,name}', p_profile#>>'{business,slug}',
      p_profile#>>'{business,description}', p_profile#>>'{business,industry}', p_profile#>>'{business,websiteUrl}', actor_id, actor_id);
  insert into public.ingestion_runs (id, tenant_id, business_id, source_kind, status, requested_by, started_at, metadata)
    values (ingestion_id, p_tenant_id, business_id, 'OWNER_PROFILE', 'RUNNING', actor_id, now(),
      jsonb_build_object('profileId', profile_key, 'profileHash', content_hash, 'method', 'OWNER_REVIEWED_IMPORT', 'network_fetch_performed', false));
  for item in select value from jsonb_array_elements(p_profile->'sources') loop
    if source_map ? (item->>'id') or (item->>'recordedAt')::date > (p_profile->>'asOf')::date then
      raise exception using errcode = '22023', message = 'Source IDs must be unique and dates must precede the profile date.';
    end if;
    source_id := gen_random_uuid();
    version_id := gen_random_uuid();
    ingestion_item_id := gen_random_uuid();
    canonical_locator := 'urn:second-brain:source:' || source_id::text;
    source_hash := encode(extensions.digest(item::text, 'sha256'), 'hex');
    insert into public.sources (id, tenant_id, business_id, scope, source_type, rights_status, title,
      external_reference, summary, accessed_at, permitted_use, review_status, created_by, updated_by, metadata)
    values (source_id, p_tenant_id, business_id, 'BUSINESS', 'INTERNAL', 'AUTHORIZED_INTERNAL', item->>'title',
      'profile-source:' || profile_key || ':' || (item->>'id'), item->>'summary', (item->>'recordedAt')::date,
      item->>'permittedUse', 'APPROVED', actor_id, actor_id,
      jsonb_build_object('profileId', profile_key, 'locator', item->>'locator'));
    insert into public.source_versions (id, source_id, version_label, content_hash, retrieved_at, locator, notes, provenance, effective_until, created_by)
    values (version_id, source_id, item->>'version', source_hash, (item->>'recordedAt')::date, canonical_locator, item->>'summary',
      jsonb_build_object('profileId', profile_key, 'sourceId', item->>'id', 'originalLocator', item->>'locator', 'verification', 'Operator-imported source summary'),
      (p_profile->>'asOf')::date + interval '30 days', actor_id);
    insert into public.ingestion_items (id, tenant_id, business_id, ingestion_run_id, source_url, source_version_id, content_hash, page_kind, page_state, fetched_at, metadata)
    values (ingestion_item_id, p_tenant_id, business_id, ingestion_id, canonical_locator, version_id, source_hash, 'OWNER_PROFILE', 'STAGED', null,
      jsonb_build_object('method', 'OWNER_REVIEWED_IMPORT', 'originalLocator', item->>'locator', 'network_fetch_performed', false));
    insert into public.ingestion_run_pages (tenant_id, business_id, ingestion_run_id, source_url, planned_url, source_version_id, ingestion_item_id, content_hash, page_kind, state, processed_at)
    values (p_tenant_id, business_id, ingestion_id, canonical_locator, canonical_locator, version_id, ingestion_item_id, source_hash, 'OWNER_PROFILE', 'STAGED', now());
    source_map := source_map || jsonb_build_object(item->>'id', version_id);
    item_map := item_map || jsonb_build_object(item->>'id', ingestion_item_id);
  end loop;
  for item in select value from jsonb_array_elements(p_profile->'facts') loop
    if not source_map ? (item->>'sourceId') then
      raise exception using errcode = '22023', message = 'Every fact requires a source in this import.';
    end if;
    candidate_id := public.stage_product_brain_extraction_candidate(
      (item_map->>(item->>'sourceId'))::uuid, item->>'category',
      jsonb_build_object('statement', item->>'statement', 'value', item->>'statement', 'limitation', item->>'limitation', 'claim_category', item->>'category'),
      1, '[]'::jsonb, (item->>'sourceId') || '#' || (item->>'key'));
    candidate_map := candidate_map || jsonb_build_object(item->>'key', candidate_id);
  end loop;
  perform public.finish_product_brain_ingestion(ingestion_id, 'SUCCEEDED', null);
  for item in select value from jsonb_array_elements(p_profile->'facts') loop
    candidate_id := (candidate_map->>(item->>'key'))::uuid;
    evidence_id := gen_random_uuid();
    insert into public.business_evidence (id, tenant_id, business_id, evidence_kind, claim_category, source_kind,
      verification_method, source_version_id, asserted_value, asserted_statement, target_record_table, target_record_id,
      reviewer_id, reviewed_at, observed_at, expires_at, metadata, created_by)
    values (evidence_id, p_tenant_id, business_id, 'USER_CONFIRMATION', item->>'category', 'OWNER_PROFILE',
      item->>'verification', (source_map->>(item->>'sourceId'))::uuid,
      jsonb_build_object('statement', item->>'statement', 'limitation', item->>'limitation'), item->>'statement',
      'extraction_candidates', candidate_id, actor_id, now(), (p_profile->>'asOf')::date,
      (p_profile->>'asOf')::date + interval '30 days',
      jsonb_build_object('profileId', profile_key, 'profileHash', content_hash, 'method', 'OWNER_REVIEWED_IMPORT'), actor_id);
    update public.extraction_candidates set status = 'CONFIRMED', confirmation_evidence_id = evidence_id,
      reviewed_by = actor_id, reviewed_at = now() where id = candidate_id;
    fact_id := public.confirm_product_fact_from_evidence(evidence_id, item->>'key', item->>'label', null);
    update public.business_facts fact set source_version_id = (source_map->>(item->>'sourceId'))::uuid,
      review_due_at = (p_profile->>'asOf')::date + interval '30 days'
      where fact.id = fact_id;
  end loop;
  for item in select value from jsonb_array_elements(p_profile->'hypotheses') loop
    if not source_map ? (item->>'sourceId') then
      raise exception using errcode = '22023', message = 'Every hypothesis requires a source in this import.';
    end if;
    insert into public.business_hypotheses (tenant_id, business_id, label, statement, hypothesis_type,
      rationale, verification_plan, confidence_basis, source_version_id, applicability, created_by, updated_by)
    values (p_tenant_id, business_id, item->>'label', item->>'statement', item->>'category', item->>'rationale',
      item->>'verificationPlan', 'Unmeasured hypothesis; schema default confidence is not a measured probability.',
      (source_map->>(item->>'sourceId'))::uuid, jsonb_build_object('profileKey', item->>'key'), actor_id, actor_id);
  end loop;
  for item in select value from jsonb_array_elements(p_profile->'unknowns') loop
    insert into public.business_unknowns (tenant_id, business_id, category, question, why_it_matters,
      evidence_needed, blocks_decisions, created_by, updated_by)
    values (p_tenant_id, business_id, item->>'category', item->>'question', item->>'whyItMatters',
      item->>'evidenceNeeded', (item->>'blocking')::boolean, actor_id, actor_id);
  end loop;
  for item in select value from jsonb_array_elements(p_profile->'directives') loop
    perform public.set_business_directive(business_id, (item->>'type')::public.product_directive_type,
      item->>'statement', jsonb_build_object('profileId', profile_key), 3::smallint);
  end loop;
  insert into public.decision_records (id, tenant_id, business_id, title, question, summary, decision_type,
    rationale, selected_action, decision_status, review_status, applicability, created_by, updated_by)
  values (session_id, p_tenant_id, business_id, p_profile#>>'{session,title}', p_profile#>>'{session,question}',
    p_profile#>>'{session,successCriteria}', 'FIRST_MARKETING_SESSION',
    'Owner-requested first marketing session. Evidence intake is saved; no AI analysis or execution has run.',
    '{}'::jsonb, 'DRAFT', 'DRAFT', jsonb_build_object('profileId', profile_key), actor_id, actor_id);
  insert into public.sources (tenant_id, business_id, scope, source_type, rights_status, title,
    external_reference, summary, permitted_use, review_status, created_by, updated_by, metadata)
  values (p_tenant_id, business_id, 'BUSINESS', 'INTERNAL', 'AUTHORIZED_INTERNAL', 'Business setup record',
    'profile-import:' || profile_key, 'Business evidence and the first session brief were saved atomically.',
    'Private business setup and replay protection.', 'APPROVED', actor_id, actor_id,
    jsonb_build_object('profileId', profile_key, 'profileHash', content_hash, 'sessionId', session_id));
  return jsonb_build_object('businessId', business_id, 'sessionId', session_id, 'replayed', false);
end;
$$;
revoke all on function business_setup_private.import_owner_profile(uuid, jsonb) from public, anon;
grant execute on function business_setup_private.import_owner_profile(uuid, jsonb) to authenticated;

create function public.import_business_profile(p_tenant_id uuid, p_profile jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select business_setup_private.import_owner_profile(p_tenant_id, p_profile);
$$;
revoke all on function public.import_business_profile(uuid, jsonb) from public, anon;
grant execute on function public.import_business_profile(uuid, jsonb) to authenticated;
comment on function public.import_business_profile(uuid, jsonb) is
  'Atomic owner-confirmed import through canonical evidence lineage and unchanged fact promotion. No provider consent, spend authority, AI result, or production action is created.';
