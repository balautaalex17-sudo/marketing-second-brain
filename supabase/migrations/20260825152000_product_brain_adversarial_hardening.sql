-- Product Brain does not use the legacy general-memory write paths to publish
-- business knowledge. A direct write may at most be an unverified draft or
-- review submission. Business rows additionally require explicit membership;
-- tenant membership alone is not sufficient.
drop policy if exists "playbooks_insert_authorized" on public.playbooks;
create policy "playbooks_insert_authorized" on public.playbooks for insert to authenticated
with check (
  scope <> 'GLOBAL'::public.knowledge_scope
  and created_by = (select auth.uid())
  and review_status in ('DRAFT'::public.review_status, 'IN_REVIEW'::public.review_status)
  and evidence_quality = 'UNVERIFIED'::public.evidence_quality
  and (
    (scope = 'BUSINESS'::public.knowledge_scope
      and public.has_business_role(tenant_id, business_id, array['owner', 'admin', 'editor']::public.tenant_role[]))
    or (scope = 'TENANT'::public.knowledge_scope
      and (
        public.can_manage_memory(tenant_id)
        or public.can_edit_own_memory_draft(tenant_id, scope, created_by, review_status)
      ))
  )
);
drop policy if exists "playbooks_update_authorized" on public.playbooks;
create policy "playbooks_update_authorized" on public.playbooks for update to authenticated
using (
  (scope = 'BUSINESS'::public.knowledge_scope and (
    public.can_manage_business_context(tenant_id, business_id)
    or public.can_edit_own_scoped_draft(scope, tenant_id, business_id, created_by, review_status)
  ))
  or (scope = 'TENANT'::public.knowledge_scope and (
    public.can_manage_memory(tenant_id)
    or public.can_edit_own_memory_draft(tenant_id, scope, created_by, review_status)
  ))
)
with check (
  scope <> 'GLOBAL'::public.knowledge_scope
  and review_status in ('DRAFT'::public.review_status, 'IN_REVIEW'::public.review_status)
  and evidence_quality = 'UNVERIFIED'::public.evidence_quality
  and (
    (scope = 'BUSINESS'::public.knowledge_scope and (
      public.can_manage_business_context(tenant_id, business_id)
      or (created_by = (select auth.uid()) and public.has_business_role(
        tenant_id, business_id, array['editor']::public.tenant_role[]
      ))
    ))
    or (scope = 'TENANT'::public.knowledge_scope and (
      public.can_manage_memory(tenant_id)
      or public.can_edit_own_memory_draft(tenant_id, scope, created_by, review_status)
    ))
  )
);

drop policy if exists "lessons_insert_authorized" on public.lessons;
create policy "lessons_insert_authorized" on public.lessons for insert to authenticated
with check (
  scope <> 'GLOBAL'::public.knowledge_scope
  and created_by = (select auth.uid())
  and review_status in ('DRAFT'::public.review_status, 'IN_REVIEW'::public.review_status)
  and evidence_quality = 'UNVERIFIED'::public.evidence_quality
  and (
    (scope = 'BUSINESS'::public.knowledge_scope
      and public.has_business_role(tenant_id, business_id, array['owner', 'admin', 'editor']::public.tenant_role[]))
    or (scope = 'TENANT'::public.knowledge_scope
      and (
        public.can_manage_memory(tenant_id)
        or public.can_edit_own_memory_draft(tenant_id, scope, created_by, review_status)
      ))
  )
);
drop policy if exists "lessons_update_authorized" on public.lessons;
create policy "lessons_update_authorized" on public.lessons for update to authenticated
using (
  (scope = 'BUSINESS'::public.knowledge_scope and (
    public.can_manage_business_context(tenant_id, business_id)
    or public.can_edit_own_scoped_draft(scope, tenant_id, business_id, created_by, review_status)
  ))
  or (scope = 'TENANT'::public.knowledge_scope and (
    public.can_manage_memory(tenant_id)
    or public.can_edit_own_memory_draft(tenant_id, scope, created_by, review_status)
  ))
)
with check (
  scope <> 'GLOBAL'::public.knowledge_scope
  and review_status in ('DRAFT'::public.review_status, 'IN_REVIEW'::public.review_status)
  and evidence_quality = 'UNVERIFIED'::public.evidence_quality
  and (
    (scope = 'BUSINESS'::public.knowledge_scope and (
      public.can_manage_business_context(tenant_id, business_id)
      or (created_by = (select auth.uid()) and public.has_business_role(
        tenant_id, business_id, array['editor']::public.tenant_role[]
      ))
    ))
    or (scope = 'TENANT'::public.knowledge_scope and (
      public.can_manage_memory(tenant_id)
      or public.can_edit_own_memory_draft(tenant_id, scope, created_by, review_status)
    ))
  )
);

drop policy if exists "decision_records_insert_managers" on public.decision_records;
create policy "decision_records_insert_authorized" on public.decision_records for insert to authenticated
with check (
  created_by = (select auth.uid())
  and review_status in ('DRAFT'::public.review_status, 'IN_REVIEW'::public.review_status)
  and evidence_quality = 'UNVERIFIED'::public.evidence_quality
  and case when business_id is null then
    public.can_manage_memory(tenant_id)
    or public.can_edit_own_memory_draft(tenant_id, 'TENANT'::public.knowledge_scope, created_by, review_status)
  else public.has_business_role(
    tenant_id, business_id, array['owner', 'admin', 'editor']::public.tenant_role[]
  ) end
);
drop policy if exists "decision_records_update_managers" on public.decision_records;
drop policy if exists "decision_records_update_authorized" on public.decision_records;
create policy "decision_records_update_authorized" on public.decision_records for update to authenticated
using (
  case when business_id is null then
    public.can_manage_memory(tenant_id)
    or public.can_edit_own_memory_draft(tenant_id, 'TENANT'::public.knowledge_scope, created_by, review_status)
  else public.can_manage_business_context(tenant_id, business_id)
    or public.can_edit_own_scoped_draft(
      'BUSINESS'::public.knowledge_scope, tenant_id, business_id, created_by, review_status
    ) end
)
with check (
  review_status in ('DRAFT'::public.review_status, 'IN_REVIEW'::public.review_status)
  and evidence_quality = 'UNVERIFIED'::public.evidence_quality
  and case when business_id is null then
    public.can_manage_memory(tenant_id)
    or public.can_edit_own_memory_draft(tenant_id, 'TENANT'::public.knowledge_scope, created_by, review_status)
  else public.can_manage_business_context(tenant_id, business_id)
    or (created_by = (select auth.uid()) and public.has_business_role(
      tenant_id, business_id, array['editor']::public.tenant_role[]
    )) end
);

-- Defense in depth for the frozen legacy transition function. Product Brain
-- callers cannot use that generic path to create Product facts or promote
-- global knowledge. The function remains available for frozen non-Product
-- memory flows, so this trigger keeps the Product-specific invariant intact.
create function public.enforce_product_memory_transition_boundary()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_id uuid := auth.uid();
begin
  if new.from_state = 'HYPOTHESIS'::public.memory_state
     and new.to_state = 'FACT'::public.memory_state then
    raise exception using errcode = '42501', message = 'HYPOTHESIS to FACT promotion requires the canonical evidence authority resolver.';
  end if;

  if new.scope = 'BUSINESS'::public.knowledge_scope then
    if actor_id is null
       or new.actor_user_id is distinct from actor_id
       or not public.has_business_role(
         new.tenant_id, new.business_id, array['owner', 'admin']::public.tenant_role[]
       ) then
      raise exception using errcode = '42501', message = 'Business memory transitions require canonical owner or admin membership.';
    end if;
  end if;

  if new.scope = 'GLOBAL'::public.knowledge_scope
     and new.to_state in ('INDUSTRY_CANDIDATE'::public.memory_state, 'GLOBAL_LESSON'::public.memory_state) then
    raise exception using errcode = '42501', message = 'Generic runtime transitions cannot promote global Professional knowledge.';
  end if;
  return new;
end;
$$;

drop trigger if exists memory_state_transitions_enforce_product_boundary on public.memory_state_transitions;
create trigger memory_state_transitions_enforce_product_boundary
before insert on public.memory_state_transitions
for each row execute function public.enforce_product_memory_transition_boundary();

-- Replace the initial retrieval implementation with the final adversarially
-- hardened form. Mandatory Product blockers are never limited here; only
-- discretionary query matches are bounded. Professional claims without an
-- explicit problem-type applicability declaration are withheld rather than
-- guessed into a route.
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
set search_path = public, pg_temp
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

  search_query := websearch_to_tsquery('simple', search_text);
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

-- Inspect every nested JSON object/array key. The initial migration rejected
-- only top-level raw-body and authority-shaped fields; nested payloads must be
-- equally unable to retain a page body or smuggle control-plane vocabulary.
create or replace function public.product_json_has_forbidden_keys(
  p_value jsonb,
  p_forbidden_keys text[]
)
returns boolean
language plpgsql
immutable
security definer
set search_path = public, pg_temp
as $$
declare
  object_entry record;
  array_entry jsonb;
begin
  if p_value is null or p_forbidden_keys is null or cardinality(p_forbidden_keys) = 0 then
    return false;
  end if;
  if jsonb_typeof(p_value) = 'object' then
    for object_entry in select key, value from jsonb_each(p_value)
    loop
      if lower(object_entry.key) = any(p_forbidden_keys)
         or public.product_json_has_forbidden_keys(object_entry.value, p_forbidden_keys) then
        return true;
      end if;
    end loop;
  elsif jsonb_typeof(p_value) = 'array' then
    for array_entry in select value from jsonb_array_elements(p_value)
    loop
      if public.product_json_has_forbidden_keys(array_entry, p_forbidden_keys) then
        return true;
      end if;
    end loop;
  end if;
  return false;
end;
$$;

alter table public.ingestion_runs
  add constraint ingestion_runs_no_nested_raw_body check (
    not public.product_json_has_forbidden_keys(metadata, array['raw_html', 'raw_body'])
  );
alter table public.ingestion_items
  add constraint ingestion_items_no_nested_raw_body check (
    not public.product_json_has_forbidden_keys(metadata, array['raw_html', 'raw_body'])
  );
alter table public.extraction_candidates
  add constraint extraction_candidates_no_nested_raw_body check (
    not public.product_json_has_forbidden_keys(payload, array['raw_html', 'raw_body'])
    and not public.product_json_has_forbidden_keys(prompt_injection_flags, array['raw_html', 'raw_body'])
  ),
  add constraint extraction_candidates_no_nested_authority_payload check (
    not public.product_json_has_forbidden_keys(payload, array[
      'authority', 'approved', 'approval', 'rights', 'rights_allowed',
      'directive', 'directive_type', 'confirmed', 'reviewer', 'reviewer_id',
      'reviewed_by', 'reviewed_at'
    ])
  ),
  add constraint extraction_candidates_source_locator_is_not_body check (
    source_locator is null or (
      char_length(source_locator) between 1 and 2048
      and strpos(source_locator, '<') = 0
      and strpos(source_locator, '>') = 0
    )
  );

create or replace function public.stage_product_brain_extraction_candidate(
  p_ingestion_item_id uuid,
  p_candidate_type text,
  p_payload jsonb,
  p_confidence numeric,
  p_prompt_injection_flags jsonb default '[]'::jsonb,
  p_source_locator text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_id uuid := auth.uid();
  item public.ingestion_items%rowtype;
  parent_status public.product_ingestion_status;
  result_id uuid;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to stage extraction output.';
  end if;
  select * into item from public.ingestion_items where id = p_ingestion_item_id;
  if not found or not public.has_business_role(
    item.tenant_id, item.business_id, array['owner', 'admin', 'editor']::public.tenant_role[]
  ) then
    raise exception using errcode = '42501', message = 'The ingestion item is not available to this actor.';
  end if;
  if upper(btrim(coalesce(p_candidate_type, ''))) in ('DIRECTIVE', 'APPROVAL', 'AUTHORITY', 'RIGHTS') then
    raise exception using errcode = '22023', message = 'Extraction cannot stage control-plane or authority candidates.';
  end if;
  select status into parent_status from public.ingestion_runs where id = item.ingestion_run_id;
  if item.superseded_at is not null
     or parent_status is distinct from 'RUNNING'::public.product_ingestion_status then
    raise exception using errcode = '22023', message = 'Extraction can stage candidates only for an active ingestion item.';
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object'
     or public.product_json_has_forbidden_keys(p_payload, array[
       'raw_html', 'raw_body', 'authority', 'approved', 'approval', 'rights', 'rights_allowed',
       'directive', 'directive_type', 'confirmed', 'reviewer', 'reviewer_id', 'reviewed_by', 'reviewed_at'
     ]) then
    raise exception using errcode = '22023', message = 'Extraction payload is invalid or contains forbidden authority/raw-content fields.';
  end if;
  if p_prompt_injection_flags is null or jsonb_typeof(p_prompt_injection_flags) <> 'array'
     or public.product_json_has_forbidden_keys(p_prompt_injection_flags, array['raw_html', 'raw_body']) then
    raise exception using errcode = '22023', message = 'Prompt-injection flags must be a raw-content-free array.';
  end if;

  insert into public.extraction_candidates (
    tenant_id, business_id, ingestion_item_id, candidate_type, payload, confidence,
    prompt_injection_flags, source_locator, content_hash
  ) values (
    item.tenant_id, item.business_id, item.id, btrim(p_candidate_type), p_payload,
    p_confidence, p_prompt_injection_flags, p_source_locator, item.content_hash
  ) returning id into result_id;
  return result_id;
end;
$$;

-- Supersession retires unreviewed candidates and expires only the facts whose
-- canonical evidence came from the changed page. It never overwrites a fact
-- with the new website text; a fresh candidate must pass review again.
create or replace function public.retire_superseded_product_ingestion_item()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_id uuid;
begin
  if old.superseded_at is null and new.superseded_at is not null then
    select coalesce(auth.uid(), ingestion_run.requested_by)
    into actor_id
    from public.ingestion_runs ingestion_run
    where ingestion_run.id = old.ingestion_run_id;
    if actor_id is null then
      raise exception using errcode = '42501', message = 'A canonical ingestion actor is required to retire changed-page memory.';
    end if;

    update public.extraction_candidates candidate
    set status = 'ARCHIVED'::public.extraction_candidate_status,
        reviewed_by = actor_id,
        reviewed_at = now()
    where candidate.ingestion_item_id = old.id
      and candidate.status = 'PENDING'::public.extraction_candidate_status;

    update public.business_facts fact
    set valid_until = now(),
        review_due_at = now(),
        updated_by = actor_id,
        updated_at = now()
    where fact.tenant_id = old.tenant_id
      and fact.business_id = old.business_id
      and fact.review_status = 'APPROVED'::public.review_status
      and fact.archived_at is null
      and (fact.valid_until is null or fact.valid_until > now())
      and (
        fact.source_version_id = old.source_version_id
        or exists (
          select 1
          from public.business_evidence evidence
          where evidence.tenant_id = fact.tenant_id
            and evidence.business_id = fact.business_id
            and (
              evidence.id = fact.primary_evidence_id
              or exists (
                select 1 from public.business_fact_evidence fact_evidence
                where fact_evidence.business_fact_id = fact.id
                  and fact_evidence.evidence_id = evidence.id
                  and fact_evidence.tenant_id = fact.tenant_id
                  and fact_evidence.business_id = fact.business_id
              )
            )
            and (
              evidence.source_version_id = old.source_version_id
              or (
                evidence.target_record_table = 'extraction_candidates'
                and exists (
                  select 1 from public.extraction_candidates candidate
                  where candidate.id = evidence.target_record_id
                    and candidate.ingestion_item_id = old.id
                )
              )
            )
        )
      );
  end if;
  return new;
end;
$$;

drop trigger if exists ingestion_items_retire_superseded_product_memory on public.ingestion_items;
create trigger ingestion_items_retire_superseded_product_memory
after update of superseded_at on public.ingestion_items
for each row execute function public.retire_superseded_product_ingestion_item();

-- A failed run must not become the canonical prior for an unchanged-content
-- decision. Retire its partial items/candidates and return website history only
-- from runs that completed successfully.
create or replace function public.finish_product_brain_ingestion(
  p_ingestion_run_id uuid,
  p_status public.product_ingestion_status,
  p_error_code text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_id uuid := auth.uid();
  run_record public.ingestion_runs%rowtype;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to finish ingestion.';
  end if;
  select * into run_record from public.ingestion_runs where id = p_ingestion_run_id for update;
  if not found or not public.has_business_role(
    run_record.tenant_id, run_record.business_id, array['owner', 'admin', 'editor']::public.tenant_role[]
  ) then
    raise exception using errcode = '42501', message = 'The ingestion run is not available to this actor.';
  end if;
  if run_record.status <> 'RUNNING'::public.product_ingestion_status then
    raise exception using errcode = '22023', message = 'Only a running ingestion can be finished.';
  end if;
  if p_status not in (
    'SUCCEEDED'::public.product_ingestion_status,
    'FAILED'::public.product_ingestion_status,
    'CANCELLED'::public.product_ingestion_status
  ) then
    raise exception using errcode = '22023', message = 'Ingestion can finish only as SUCCEEDED, FAILED, or CANCELLED.';
  end if;

  if p_status in (
    'FAILED'::public.product_ingestion_status,
    'CANCELLED'::public.product_ingestion_status
  ) then
    update public.extraction_candidates candidate
    set status = 'REJECTED'::public.extraction_candidate_status,
        reviewed_by = actor_id,
        reviewed_at = coalesce(candidate.reviewed_at, now())
    from public.ingestion_items item
    where item.ingestion_run_id = run_record.id
      and candidate.ingestion_item_id = item.id
      and candidate.status = 'PENDING'::public.extraction_candidate_status;
    update public.ingestion_items
    set superseded_at = coalesce(superseded_at, now())
    where ingestion_run_id = run_record.id;
  end if;

  update public.ingestion_runs
  set status = p_status,
      completed_at = now(),
      error_code = nullif(btrim(coalesce(p_error_code, '')), '')
  where id = run_record.id;
  return run_record.id;
end;
$$;

create or replace function public.load_product_website_versions(p_business_id uuid)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public, pg_temp
as $$
declare
  actor_id uuid := auth.uid();
  target_tenant_id uuid;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to load website versions.';
  end if;
  select tenant_id into target_tenant_id from public.businesses where id = p_business_id;
  if target_tenant_id is null or not public.is_business_member(target_tenant_id, p_business_id) then
    raise exception using errcode = '42501', message = 'The selected business is not available to this actor.';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'source_version_id', item.id,
      'canonical_locator', item.source_url,
      'content_hash', item.content_hash,
      'created_at', item.created_at,
      'superseded_at', item.superseded_at,
      'body_stored', false,
      'raw_html_retained', false
    ) order by item.created_at, item.id)
    from public.ingestion_items item
    join public.ingestion_runs ingestion_run
      on ingestion_run.id = item.ingestion_run_id
     and ingestion_run.tenant_id = item.tenant_id
     and ingestion_run.business_id = item.business_id
    where item.tenant_id = target_tenant_id
      and item.business_id = p_business_id
      and item.source_url is not null
      and item.content_hash is not null
      and ingestion_run.status = 'SUCCEEDED'::public.product_ingestion_status
  ), '[]'::jsonb);
end;
$$;

-- Legacy caller-approved fact replacement and generic state promotion are not
-- Product Brain capabilities. The evidence-backed confirmation function above
-- is the sole normal-role fact confirmation route. Product RPCs run under the
-- authenticated user session; a model never receives a database client.
revoke all on function public.supersede_business_fact(uuid, text, text, text, text, jsonb, numeric, text, text, uuid, text)
  from public, anon, authenticated, service_role;
revoke all on function public.enforce_product_memory_transition_boundary()
  from public, anon, authenticated, service_role;
revoke all on function public.product_json_has_forbidden_keys(jsonb, text[])
  from public, anon, authenticated, service_role;
revoke all on function public.retire_superseded_product_ingestion_item()
  from public, anon, authenticated, service_role;
revoke all on function public.is_business_member(uuid, uuid),
  public.has_business_role(uuid, uuid, public.tenant_role[]),
  public.can_read_business_context(uuid, uuid, public.review_status, timestamptz),
  public.can_manage_business_context(uuid, uuid),
  public.can_read_scoped_context(public.knowledge_scope, uuid, uuid, public.review_status, timestamptz),
  public.can_manage_scoped_context(public.knowledge_scope, uuid, uuid),
  public.can_edit_own_scoped_draft(public.knowledge_scope, uuid, uuid, uuid, public.review_status),
  public.can_read_own_scoped_draft(public.knowledge_scope, uuid, uuid, uuid, public.review_status),
  public.record_user_correction_evidence(uuid, text, uuid, text, jsonb),
  public.confirm_product_fact_from_evidence(uuid, text, text, uuid),
  public.review_product_brain_candidate(uuid, text, jsonb),
  public.set_business_directive(uuid, public.product_directive_type, text, jsonb, smallint),
  public.start_product_brain_ingestion(uuid, text, jsonb),
  public.record_product_brain_ingestion_item(uuid, text, text, text, timestamptz, uuid, jsonb),
  public.finish_product_brain_ingestion(uuid, public.product_ingestion_status, text),
  public.stage_product_brain_extraction_candidate(uuid, text, jsonb, numeric, jsonb, text),
  public.load_product_brain_context(uuid, text, text, text, integer),
  public.load_product_confirmation_records(uuid),
  public.load_product_website_versions(uuid)
  from service_role;
