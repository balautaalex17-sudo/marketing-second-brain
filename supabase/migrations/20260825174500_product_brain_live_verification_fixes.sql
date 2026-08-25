-- Live hosted verification found two fail-closed ordering defects:
-- retrieval required every token across task/query/problem to match, and the
-- frozen transition RPC validated hidden business state before authorization.
-- Replace both functions without changing their externally frozen signatures.

create or replace function public.transition_memory_state(
  target_entity_table text,
  target_entity_id uuid,
  target_state public.memory_state,
  transition_reason text,
  evidence_refs jsonb default '[]'::jsonb,
  requirements_check jsonb default '{}'::jsonb,
  explicit_confirmation boolean default false,
  replication_count integer default 0
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_id uuid := auth.uid();
  current_state public.memory_state;
  record_tenant_id uuid;
  record_business_id uuid;
  record_scope public.knowledge_scope;
  record_replication_count integer := 0;
  record_replication_metadata jsonb := '{}'::jsonb;
  entity_row_count bigint := 0;
  transition_id uuid;
  is_trusted_service boolean := current_setting('request.jwt.claim.role', true) = 'service_role';
  evidence_count integer := 0;
  reviewed_replication boolean := false;
  evidence_reference jsonb;
  requested_source_id uuid;
  requested_source_version_id uuid;
  evidence_source_id uuid;
  evidence_source_tenant_id uuid;
  evidence_source_business_id uuid;
  evidence_source_scope public.knowledge_scope;
  evidence_source_rights_status public.rights_status;
begin
  if target_entity_table not in ('claims', 'playbooks', 'business_facts', 'business_hypotheses', 'decision_records', 'lessons') then
    raise exception using errcode = '22023', message = 'Unsupported memory entity table.';
  end if;
  if char_length(btrim(coalesce(transition_reason, ''))) not between 1 and 1000 then
    raise exception using errcode = '22023', message = 'A transition reason is required.';
  end if;
  if jsonb_typeof(evidence_refs) is distinct from 'array'
     or jsonb_typeof(requirements_check) is distinct from 'object' then
    raise exception using errcode = '22023', message = 'Transition evidence must be an array and requirements must be an object.';
  end if;
  if replication_count < 0 then
    raise exception using errcode = '22023', message = 'Replication count cannot be negative.';
  end if;
  evidence_count := jsonb_array_length(evidence_refs);

  if target_entity_table = 'lessons' then
    execute 'select tenant_id, business_id, memory_state, scope, replication_count, replication_metadata from public.lessons where id = $1 for update'
      into record_tenant_id, record_business_id, current_state, record_scope,
        record_replication_count, record_replication_metadata using target_entity_id;
  elsif target_entity_table in ('business_facts', 'business_hypotheses') then
    execute format('select tenant_id, business_id, memory_state, ''BUSINESS''::public.knowledge_scope from public.%I where id = $1 for update', target_entity_table)
      into record_tenant_id, record_business_id, current_state, record_scope using target_entity_id;
  elsif target_entity_table = 'decision_records' then
    execute format('select tenant_id, business_id, memory_state, case when business_id is null then ''TENANT''::public.knowledge_scope else ''BUSINESS''::public.knowledge_scope end from public.%I where id = $1 for update', target_entity_table)
      into record_tenant_id, record_business_id, current_state, record_scope using target_entity_id;
  else
    execute format('select tenant_id, business_id, memory_state, scope from public.%I where id = $1 for update', target_entity_table)
      into record_tenant_id, record_business_id, current_state, record_scope using target_entity_id;
  end if;
  get diagnostics entity_row_count = row_count;
  if entity_row_count = 0 then
    if is_trusted_service then
      raise exception using errcode = 'P0002', message = 'Memory entity was not found.';
    end if;
    raise exception using errcode = '42501', message = 'The selected memory entity is not available to this actor.';
  end if;
  if not is_trusted_service then
    if record_scope = 'BUSINESS'::public.knowledge_scope then
      if actor_id is null or record_tenant_id is null or record_business_id is null
         or not public.has_business_role(
           record_tenant_id,
           record_business_id,
           array['owner', 'admin']::public.tenant_role[]
         ) then
        raise exception using errcode = '42501', message = 'Only a business owner or admin can transition business memory.';
      end if;
    elsif actor_id is null or record_tenant_id is null
       or not public.has_tenant_role(record_tenant_id, array['owner', 'admin']::public.tenant_role[]) then
      raise exception using errcode = '42501', message = 'Only a tenant owner or admin can transition memory.';
    end if;
  end if;
  if current_state = target_state then
    raise exception using errcode = '22023', message = 'The target memory state matches the current state.';
  end if;

  for evidence_reference in select value from jsonb_array_elements(evidence_refs) loop
    if jsonb_typeof(evidence_reference) <> 'object'
       or not (evidence_reference ? 'sourceId' or evidence_reference ? 'sourceVersionId') then
      raise exception using errcode = '22023', message = 'Transition evidence references must name a source or source version.';
    end if;
    requested_source_id := null;
    requested_source_version_id := null;
    if evidence_reference ? 'sourceId' then
      if jsonb_typeof(evidence_reference -> 'sourceId') <> 'string'
         or evidence_reference ->> 'sourceId' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        raise exception using errcode = '22023', message = 'Transition evidence source IDs must be UUID strings.';
      end if;
      requested_source_id := (evidence_reference ->> 'sourceId')::uuid;
    end if;
    if evidence_reference ? 'sourceVersionId' then
      if jsonb_typeof(evidence_reference -> 'sourceVersionId') <> 'string'
         or evidence_reference ->> 'sourceVersionId' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        raise exception using errcode = '22023', message = 'Transition evidence source-version IDs must be UUID strings.';
      end if;
      requested_source_version_id := (evidence_reference ->> 'sourceVersionId')::uuid;
      select source.id, source.tenant_id, source.business_id, source.scope, source.rights_status
      into evidence_source_id, evidence_source_tenant_id, evidence_source_business_id,
        evidence_source_scope, evidence_source_rights_status
      from public.source_versions version
      join public.sources source on source.id = version.source_id
      where version.id = requested_source_version_id;
    else
      select source.id, source.tenant_id, source.business_id, source.scope, source.rights_status
      into evidence_source_id, evidence_source_tenant_id, evidence_source_business_id,
        evidence_source_scope, evidence_source_rights_status
      from public.sources source
      where source.id = requested_source_id;
    end if;
    if not found then
      raise exception using errcode = '22023', message = 'Transition evidence source reference was not found.';
    end if;
    if requested_source_id is not null and requested_source_id <> evidence_source_id then
      raise exception using errcode = '22023', message = 'Transition evidence source and source version must match.';
    end if;
    if evidence_source_rights_status in ('UNKNOWN', 'RESTRICTED') then
      raise exception using errcode = '22023', message = 'Transition evidence source rights do not permit knowledge support.';
    end if;
    if evidence_source_scope <> 'GLOBAL'
       and evidence_source_tenant_id is distinct from record_tenant_id then
      raise exception using errcode = '22023', message = 'Transition evidence must be global or belong to the same tenant.';
    end if;
    if evidence_source_scope = 'BUSINESS' and (
      record_scope <> 'BUSINESS' or evidence_source_business_id is distinct from record_business_id
    ) then
      raise exception using errcode = '22023', message = 'Business-scoped transition evidence must use the same business.';
    end if;
  end loop;

  reviewed_replication := coalesce(
    case when jsonb_typeof(record_replication_metadata -> 'reviewed_replication') = 'boolean'
      then (record_replication_metadata ->> 'reviewed_replication')::boolean end,
    case when jsonb_typeof(record_replication_metadata -> 'reviewedReplication') = 'boolean'
      then (record_replication_metadata ->> 'reviewedReplication')::boolean end,
    false
  );

  if not is_trusted_service then
    if actor_id is null or record_tenant_id is null
       or not public.has_tenant_role(record_tenant_id, array['owner', 'admin']::public.tenant_role[]) then
      raise exception using errcode = '42501', message = 'Only a tenant owner or admin can transition memory.';
    end if;
    if target_state in ('INDUSTRY_CANDIDATE', 'GLOBAL_LESSON') then
      raise exception using errcode = '42501', message = 'Industry and global promotion require trusted governance.';
    end if;
  end if;

  if target_state in ('REJECTED', 'STALE') and current_state not in ('REJECTED', 'STALE') then
    null;
  elsif current_state = 'HYPOTHESIS' and target_state = 'FACT'
        and target_entity_table = 'claims' and explicit_confirmation then
    null;
  elsif target_entity_table = 'lessons'
        and current_state in ('OBSERVATION', 'HYPOTHESIS')
        and target_state = 'LOCAL_LESSON' and evidence_count > 0 then
    null;
  elsif target_entity_table = 'lessons'
        and current_state = 'LOCAL_LESSON' and target_state = 'REPLICATED_LESSON'
        and evidence_count > 0 and record_replication_count >= 2 and reviewed_replication then
    null;
  elsif target_entity_table = 'lessons'
        and current_state = 'REPLICATED_LESSON' and target_state = 'INDUSTRY_CANDIDATE'
        and is_trusted_service then
    null;
  elsif target_entity_table = 'lessons'
        and current_state = 'INDUSTRY_CANDIDATE' and target_state = 'GLOBAL_LESSON'
        and is_trusted_service and record_scope = 'GLOBAL' then
    null;
  else
    raise exception using errcode = '22023', message = 'This memory transition is not legal or lacks required evidence.';
  end if;

  if target_entity_table = 'business_hypotheses' and target_state = 'FACT' then
    raise exception using errcode = '22023', message = 'A business hypothesis cannot become a business fact; create a separate confirmed fact.';
  end if;

  perform set_config('app.memory_transition', 'enabled', true);
  execute format('update public.%I set memory_state = $1, review_status = case
    when $1 = ''REJECTED''::public.memory_state then ''REJECTED''::public.review_status
    when $1 in (''FACT''::public.memory_state, ''LOCAL_LESSON''::public.memory_state,
      ''REPLICATED_LESSON''::public.memory_state, ''INDUSTRY_CANDIDATE''::public.memory_state,
      ''GLOBAL_LESSON''::public.memory_state) then ''APPROVED''::public.review_status
    else review_status end, updated_by = $2 where id = $3', target_entity_table)
    using target_state, actor_id, target_entity_id;
  perform set_config('app.memory_transition', 'false', true);

  insert into public.memory_state_transitions (
    entity_table, entity_id, tenant_id, business_id, scope, from_state, to_state, reason, evidence_refs,
    requirements_check, actor_user_id
  ) values (
    target_entity_table, target_entity_id, record_tenant_id, record_business_id, record_scope, current_state, target_state,
    btrim(transition_reason), evidence_refs, requirements_check, actor_id
  ) returning id into transition_id;

  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (
    record_tenant_id, actor_id, 'memory.transitioned', target_entity_table, target_entity_id,
    jsonb_build_object('fromState', current_state, 'toState', target_state, 'transitionId', transition_id)
  );

  return transition_id;
end;
$$;

create or replace function public.load_product_brain_context(
  p_business_id uuid,
  p_task text,
  p_query text,
  p_problem_type text default null,
  p_record_limit integer default 100
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public, extensions, pg_temp
as $$
declare
  actor_id uuid := auth.uid();
  target_tenant_id uuid;
  search_text text := btrim(concat_ws(' ', p_task, p_query, p_problem_type));
  search_query tsquery;
  bounded_limit integer := greatest(25, least(coalesce(p_record_limit, 100), 200));
  active_release public.professional_brain_releases%rowtype;
  normalized_problem_type text := nullif(lower(btrim(coalesce(p_problem_type, ''))), '');
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to build Product context.';
  end if;
  if char_length(btrim(coalesce(p_task, ''))) = 0 or char_length(btrim(coalesce(p_query, ''))) = 0 then
    raise exception using errcode = '22023', message = 'A task and query are required to build Product context.';
  end if;
  select tenant_id into target_tenant_id from public.businesses where id = p_business_id;
  if target_tenant_id is null or not public.is_business_member(target_tenant_id, p_business_id) then
    raise exception using errcode = '42501', message = 'The selected business is not available to this actor.';
  end if;

  search_query :=
    websearch_to_tsquery('simple', btrim(p_task))
    || websearch_to_tsquery('simple', btrim(p_query))
    || websearch_to_tsquery('simple', btrim(coalesce(p_problem_type, '')));
  select * into active_release
  from public.professional_brain_releases release
  where release.review_status = 'APPROVED'::public.review_status
    and release.rights_status not in ('UNKNOWN'::public.rights_status, 'RESTRICTED'::public.rights_status)
    and (release.expires_at is null or release.expires_at > now())
  order by release.released_at desc nulls last, release.created_at desc, release.id
  limit 1;

  return (
    with conflict_keys as (
      select
        fact.category,
        fact.fact_key,
        jsonb_agg(fact.id order by fact.id) as record_ids,
        count(distinct fact.value::text)::integer as value_count
      from public.business_facts fact
      where fact.tenant_id = target_tenant_id
        and fact.business_id = p_business_id
        and fact.memory_state = 'FACT'::public.memory_state
        and fact.review_status = 'APPROVED'::public.review_status
        and fact.archived_at is null
        and (fact.expires_at is null or fact.expires_at > now())
        and (fact.valid_until is null or fact.valid_until > now())
      group by fact.category, fact.fact_key
      having count(distinct fact.value::text) > 1
    ),
    fact_candidates as (
      select
        fact.id as record_id,
        fact.tenant_id,
        fact.business_id,
        fact.category,
        fact.fact_key as key,
        fact.value,
        fact.statement as text,
        fact.verification_method,
        fact.importance,
        fact.subject_entity_id,
        fact.primary_evidence_id,
        case fact.importance when 'CRITICAL' then 4 when 'HIGH' then 3 when 'NORMAL' then 2 else 1 end as importance_rank,
        case when search_text <> '' and fact.search_document @@ search_query
          then ts_rank_cd(fact.search_document, search_query) else 0 end as relevance_rank,
        exists (
          select 1 from conflict_keys conflict
          where conflict.category = fact.category and conflict.fact_key = fact.fact_key
        ) as is_conflicted,
        coalesce((
          select jsonb_agg(link.evidence_id order by link.evidence_id)
          from public.business_fact_evidence link
          join public.business_evidence evidence on evidence.id = link.evidence_id
            and evidence.tenant_id = fact.tenant_id and evidence.business_id = fact.business_id
          where link.business_fact_id = fact.id
            and link.relationship = 'SUPPORTS'::public.evidence_relationship
            and (evidence.expires_at is null or evidence.expires_at > now())
        ), case when fact.primary_evidence_id is null then '[]'::jsonb else jsonb_build_array(fact.primary_evidence_id) end) as evidence_item_ids
      from public.business_facts fact
      where fact.tenant_id = target_tenant_id
        and fact.business_id = p_business_id
        and fact.memory_state = 'FACT'::public.memory_state
        and fact.review_status = 'APPROVED'::public.review_status
        and fact.archived_at is null
        and (fact.expires_at is null or fact.expires_at > now())
        and (fact.valid_until is null or fact.valid_until > now())
    ),
    mandatory_facts as (
      select * from fact_candidates
      where importance = 'CRITICAL' or is_conflicted
    ),
    discretionary_facts as (
      select * from fact_candidates
      where importance <> 'CRITICAL'
        and not is_conflicted
        and relevance_rank > 0
      order by importance_rank desc, relevance_rank desc, record_id
      limit bounded_limit
    ),
    selected_facts as (
      select * from mandatory_facts
      union all
      select * from discretionary_facts
    ),
    selected_business_evidence as (
      select distinct evidence.*
      from selected_facts selected_fact
      join public.business_fact_evidence link
        on link.business_fact_id = selected_fact.record_id
       and link.relationship = 'SUPPORTS'::public.evidence_relationship
      join public.business_evidence evidence
        on evidence.id = link.evidence_id
       and evidence.tenant_id = selected_fact.tenant_id
       and evidence.business_id = selected_fact.business_id
      where selected_fact.verification_method in ('VERIFIED', 'USER_CONFIRMED')
        and (evidence.expires_at is null or evidence.expires_at > now())
    ),
    hypothesis_candidates as (
      select
        hypothesis.id as record_id,
        hypothesis.tenant_id,
        hypothesis.business_id,
        hypothesis.label as key,
        hypothesis.statement as text,
        hypothesis.rationale,
        hypothesis.review_status,
        hypothesis.importance,
        hypothesis.subject_entity_id,
        case when search_text <> '' and hypothesis.search_document @@ search_query
          then ts_rank_cd(hypothesis.search_document, search_query) else 0 end as relevance_rank,
        case when hypothesis.source_version_id is null then '[]'::jsonb else jsonb_build_array(hypothesis.source_version_id) end as evidence_item_ids
      from public.business_hypotheses hypothesis
      where hypothesis.tenant_id = target_tenant_id
        and hypothesis.business_id = p_business_id
        and hypothesis.memory_state = 'HYPOTHESIS'::public.memory_state
        and hypothesis.review_status in ('DRAFT'::public.review_status, 'IN_REVIEW'::public.review_status, 'APPROVED'::public.review_status)
        and hypothesis.archived_at is null
        and (hypothesis.expires_at is null or hypothesis.expires_at > now())
        and search_text <> ''
        and hypothesis.search_document @@ search_query
    ),
    selected_hypotheses as (
      select * from hypothesis_candidates
      order by relevance_rank desc, record_id
      limit bounded_limit
    ),
    unknown_candidates as (
      select
        unknown_record.id as record_id,
        unknown_record.tenant_id,
        unknown_record.business_id,
        unknown_record.category as key,
        unknown_record.question,
        unknown_record.status,
        unknown_record.importance,
        unknown_record.subject_entity_id,
        unknown_record.blocks_decisions,
        (unknown_record.blocks_decisions or unknown_record.importance >= 3) as blocking,
        case when search_text <> '' and unknown_record.search_document @@ search_query
          then ts_rank_cd(unknown_record.search_document, search_query) else 0 end as relevance_rank
      from public.business_unknowns unknown_record
      where unknown_record.tenant_id = target_tenant_id
        and unknown_record.business_id = p_business_id
        and unknown_record.status in (
          'OPEN'::public.product_unknown_status,
          'IN_RESEARCH'::public.product_unknown_status,
          'DEFERRED'::public.product_unknown_status
        )
        and unknown_record.archived_at is null
    ),
    mandatory_unknowns as (
      select * from unknown_candidates where blocking
    ),
    discretionary_unknowns as (
      select * from unknown_candidates
      where not blocking and relevance_rank > 0
      order by relevance_rank desc, record_id
      limit bounded_limit
    ),
    selected_unknowns as (
      select * from mandatory_unknowns
      union all
      select * from discretionary_unknowns
    ),
    selected_decisions as (
      select
        memory.entity_id as record_id,
        memory.tenant_id,
        memory.business_id,
        memory.title as key,
        memory.body as text,
        memory.authoritative_updated_at
      from public.memory_records memory
      join public.decision_records decision on decision.id = memory.entity_id
      where memory.entity_table = 'decision_records'
        and memory.scope = 'BUSINESS'::public.knowledge_scope
        and memory.tenant_id = target_tenant_id
        and memory.business_id = p_business_id
        and memory.review_status = 'APPROVED'::public.review_status
        and memory.memory_state not in ('REJECTED'::public.memory_state, 'STALE'::public.memory_state)
        and memory.archived_at is null
        and (memory.expires_at is null or memory.expires_at > now())
        and decision.review_status = 'APPROVED'::public.review_status
        and decision.memory_state not in ('REJECTED'::public.memory_state, 'STALE'::public.memory_state)
        and decision.archived_at is null
        and (decision.expires_at is null or decision.expires_at > now())
        and search_text <> ''
        and memory.search_document @@ search_query
      order by memory.authoritative_updated_at desc, memory.entity_id
      limit bounded_limit
    ),
    qualified_professional_evidence as (
      select
        claim_evidence.id as evidence_item_id,
        claim_evidence.claim_id,
        claim_evidence.source_version_id,
        source.id as source_id,
        source.rights_status
      from public.claim_evidence claim_evidence
      left join public.source_versions source_version on source_version.id = claim_evidence.source_version_id
      join public.sources source on source.id = coalesce(claim_evidence.source_id, source_version.source_id)
      where claim_evidence.relationship = 'SUPPORTS'::public.evidence_relationship
        and claim_evidence.evidence_quality <> 'UNVERIFIED'::public.evidence_quality
        and source.scope = 'GLOBAL'::public.knowledge_scope
        and source.review_status = 'APPROVED'::public.review_status
        and source.archived_at is null
        and source.rights_status not in ('UNKNOWN'::public.rights_status, 'RESTRICTED'::public.rights_status)
        and (source.rights_expires_at is null or source.rights_expires_at > now())
        and (source_version.id is null or (
          source_version.archived_at is null
          and (source_version.effective_from is null or source_version.effective_from <= now())
          and (source_version.effective_until is null or source_version.effective_until > now())
        ))
    ),
    professional_candidates as (
      select
        claim.id as record_id,
        memory.title as key,
        claim.memory_state as state,
        claim.statement as text,
        claim.applicability -> 'problem_types' as problem_types,
        coalesce(claim.applicability -> 'lane_ids', '[]'::jsonb) as lane_ids,
        coalesce(claim.applicability -> 'route_ids', '[]'::jsonb) as route_ids,
        ts_rank_cd(memory.search_document, search_query) as relevance_rank,
        coalesce((
          select jsonb_agg(evidence.evidence_item_id order by evidence.evidence_item_id)
          from qualified_professional_evidence evidence
          where evidence.claim_id = claim.id
        ), '[]'::jsonb) as evidence_item_ids
      from public.claims claim
      join public.memory_records memory
        on memory.entity_table = 'claims' and memory.entity_id = claim.id
      where active_release.id is not null
        and normalized_problem_type is not null
        and claim.professional_release_id = active_release.id
        and claim.scope = 'GLOBAL'::public.knowledge_scope
        and claim.review_status = 'APPROVED'::public.review_status
        and claim.evidence_quality <> 'UNVERIFIED'::public.evidence_quality
        and claim.memory_state not in ('REJECTED'::public.memory_state, 'STALE'::public.memory_state)
        and claim.archived_at is null
        and (claim.expires_at is null or claim.expires_at > now())
        and (claim.valid_until is null or claim.valid_until > now())
        and memory.review_status = 'APPROVED'::public.review_status
        and memory.memory_state not in ('REJECTED'::public.memory_state, 'STALE'::public.memory_state)
        and memory.archived_at is null
        and (memory.expires_at is null or memory.expires_at > now())
        and memory.search_document @@ search_query
        and jsonb_typeof(claim.applicability -> 'problem_types') = 'array'
        and jsonb_typeof(claim.applicability -> 'lane_ids') = 'array'
        and jsonb_array_length(claim.applicability -> 'lane_ids') > 0
        and jsonb_typeof(claim.applicability -> 'route_ids') = 'array'
        and jsonb_array_length(claim.applicability -> 'route_ids') > 0
        and exists (
          select 1
          from jsonb_array_elements_text(claim.applicability -> 'problem_types') routed_problem(problem_type)
          where lower(btrim(routed_problem.problem_type)) = normalized_problem_type
        )
        and exists (
          select 1 from qualified_professional_evidence evidence
          where evidence.claim_id = claim.id
        )
      order by relevance_rank desc, claim.id
      limit bounded_limit
    )
    select jsonb_build_object(
      'tenant_id', target_tenant_id,
      'business_id', p_business_id,
      'facts', coalesce((
        select jsonb_agg(jsonb_build_object(
          'record_id', fact.record_id,
          'tenant_id', fact.tenant_id,
          'business_id', fact.business_id,
          'key', fact.key,
          'state', 'FACT',
          'value', fact.value,
          'text', fact.text,
          'authority', case fact.verification_method
            when 'VERIFIED' then 'VERIFIED_FIRST_PARTY'
            when 'USER_CONFIRMED' then 'VERIFIED_LOCAL'
            else 'UNQUALIFIED'
          end,
          'review_status', 'CONFIRMED',
          'importance', fact.importance,
          'subject_entity_id', fact.subject_entity_id,
          'conflict', fact.is_conflicted,
          'freshness', 'CURRENT',
          'evidence_item_ids', fact.evidence_item_ids
        ) order by fact.importance_rank desc, fact.relevance_rank desc, fact.record_id)
        from selected_facts fact
      ), '[]'::jsonb),
      'hypotheses', coalesce((
        select jsonb_agg(jsonb_build_object(
          'record_id', hypothesis.record_id,
          'tenant_id', hypothesis.tenant_id,
          'business_id', hypothesis.business_id,
          'key', hypothesis.key,
          'state', 'HYPOTHESIS',
          'value', jsonb_build_object('statement', hypothesis.text, 'rationale', hypothesis.rationale),
          'text', hypothesis.text,
          'authority', 'LOCAL_OBSERVATION',
          'review_status', hypothesis.review_status,
          'importance', hypothesis.importance,
          'subject_entity_id', hypothesis.subject_entity_id,
          'evidence_item_ids', hypothesis.evidence_item_ids
        ) order by hypothesis.relevance_rank desc, hypothesis.record_id)
        from selected_hypotheses hypothesis
      ), '[]'::jsonb),
      'directives', coalesce((
        select jsonb_agg(jsonb_build_object(
          'record_id', directive.id,
          'tenant_id', directive.tenant_id,
          'business_id', directive.business_id,
          'key', directive.directive_type,
          'state', 'DIRECTIVE',
          'directive_type', directive.directive_type,
          'value', jsonb_build_object('statement', directive.statement, 'value', directive.value),
          'importance', case directive.priority when 4 then 'CRITICAL' when 3 then 'HIGH' when 2 then 'MEDIUM' else 'LOW' end,
          'blocking', directive.directive_type in ('CONSTRAINT', 'PROHIBITION', 'BUDGET_POLICY', 'APPROVAL_POLICY')
        ) order by directive.priority desc, directive.id)
        from public.business_directives directive
        where directive.tenant_id = target_tenant_id
          and directive.business_id = p_business_id
          and directive.active
          and directive.archived_at is null
      ), '[]'::jsonb),
      'unknowns', coalesce((
        select jsonb_agg(jsonb_build_object(
          'record_id', unknown_record.record_id,
          'tenant_id', unknown_record.tenant_id,
          'business_id', unknown_record.business_id,
          'key', unknown_record.key,
          'state', 'UNKNOWN',
          'value', unknown_record.question,
          'question', unknown_record.question,
          'status', unknown_record.status,
          'importance', case unknown_record.importance when 4 then 'CRITICAL' when 3 then 'HIGH' when 2 then 'MEDIUM' else 'LOW' end,
          'subject_entity_id', unknown_record.subject_entity_id,
          'blocking', unknown_record.blocking,
          'blocks_decisions', unknown_record.blocks_decisions
        ) order by unknown_record.blocking desc, unknown_record.importance desc, unknown_record.relevance_rank desc, unknown_record.record_id)
        from selected_unknowns unknown_record
      ), '[]'::jsonb),
      'decisions', coalesce((
        select jsonb_agg(jsonb_build_object(
          'record_id', decision.record_id,
          'tenant_id', decision.tenant_id,
          'business_id', decision.business_id,
          'key', decision.key,
          'state', 'DECISION',
          'value', decision.text,
          'text', decision.text,
          'freshness', 'CURRENT'
        ) order by decision.authoritative_updated_at desc, decision.record_id)
        from selected_decisions decision
      ), '[]'::jsonb),
      'conflicts', coalesce((
        select jsonb_agg(jsonb_build_object(
          'record_id', 'BUSINESS-EVIDENCE-CONFLICT-' || encode(digest(
            target_tenant_id::text || ':' || p_business_id::text || ':' || conflict.category || ':' || conflict.fact_key,
            'sha256'
          ), 'hex'),
          'kind', 'BUSINESS_EVIDENCE_CONFLICT',
          'tenant_id', target_tenant_id,
          'business_id', p_business_id,
          'category', conflict.category,
          'key', conflict.fact_key,
          'record_ids', conflict.record_ids,
          'value_count', conflict.value_count,
          'severity', 'CRITICAL',
          'blocking', true
        ) order by conflict.category, conflict.fact_key)
        from conflict_keys conflict
      ), '[]'::jsonb),
      'optional', '[]'::jsonb,
      'evidenceItems', coalesce((
        select jsonb_agg(jsonb_build_object(
          'evidence_item_id', evidence.id,
          'tenant_id', evidence.tenant_id,
          'business_id', evidence.business_id,
          'evidence_kind', evidence.evidence_kind,
          'evidence_status', 'QUALIFIED',
          'qualified', true,
          'rights_allowed', true,
          'claim_authority', case evidence.evidence_kind
            when 'USER_CORRECTION'::public.product_evidence_kind then 'USER_CONFIRMED'
            else 'VERIFIED'
          end,
          'stale', false,
          'source_version_id', evidence.source_version_id,
          'reviewer_id', evidence.reviewer_id,
          'reviewed_at', evidence.reviewed_at
        ) order by evidence.id)
        from selected_business_evidence evidence
        limit bounded_limit * 2
      ), '[]'::jsonb) || coalesce((
        select jsonb_agg(jsonb_build_object(
          'evidence_item_id', evidence.evidence_item_id,
          'tenant_id', null,
          'business_id', null,
          'scope', 'GLOBAL',
          'evidence_status', 'QUALIFIED',
          'qualified', true,
          'rights_allowed', true,
          'stale', false,
          'source_id', evidence.source_id,
          'source_version_id', evidence.source_version_id,
          'rights_status', evidence.rights_status
        ) order by evidence.evidence_item_id)
        from qualified_professional_evidence evidence
        join professional_candidates claim on claim.record_id = evidence.claim_id
      ), '[]'::jsonb),
      'professional', jsonb_build_object(
        'release', case when active_release.id is null then null else jsonb_build_object(
          'release_id', active_release.id,
          'status', 'APPROVED',
          'rights_allowed', true,
          'contract_version', active_release.contract_version,
          'contract_hash', active_release.contract_hash,
          'released_at', active_release.released_at,
          'expires_at', active_release.expires_at
        ) end,
        'route_filter', jsonb_build_object(
          'mode', 'PROBLEM_TYPE_APPLICABILITY_REQUIRED',
          'problem_type', normalized_problem_type,
          'route_compatible', normalized_problem_type is not null,
          'omission_reason', case when normalized_problem_type is null
            then 'PROFESSIONAL_ROUTE_UNSPECIFIED' else null end
        ),
        'rights', coalesce((
          select jsonb_agg(jsonb_build_object(
            'record_id', claim.record_id,
            'runtime_use', true,
            'status', 'APPROVED_RUNTIME_USE'
          ) order by claim.record_id)
          from professional_candidates claim
        ), '[]'::jsonb),
        'records', coalesce((
          select jsonb_agg(jsonb_build_object(
            'record_id', claim.record_id,
            'tenant_id', null,
            'business_id', null,
            'scope', 'GLOBAL',
            'key', claim.key,
            'state', claim.state,
            'value', claim.text,
            'text', claim.text,
            'problem_types', claim.problem_types,
            'lane_ids', claim.lane_ids,
            'route_ids', claim.route_ids,
            'qualification_status', 'QUALIFIED',
            'contradiction_status', case when exists (
              select 1 from public.claim_relationships relationship
              where relationship.relationship = 'CONTRADICTS'::public.evidence_relationship
                and (relationship.claim_id = claim.record_id or relationship.related_claim_id = claim.record_id)
            ) then 'CONTRADICTED' else 'CLEAR' end,
            'evidence_item_ids', claim.evidence_item_ids
          ) order by claim.relevance_rank desc, claim.record_id)
          from professional_candidates claim
        ), '[]'::jsonb)
      ),
      'retrieval', jsonb_build_object(
        'discretionary_record_limit', bounded_limit,
        'mandatory_truncated', false,
        'mandatory_policy', 'ALL_ACTIVE_DIRECTIVES_BLOCKING_UNKNOWNS_CRITICAL_FACTS_AND_CURRENT_BUSINESS_CONFLICTS_INCLUDED',
        'omission_policy', 'ONLY_NON_MANDATORY_QUERY_MATCHES_ARE_LIMITED'
      )
    )
  );
end;
$$;

