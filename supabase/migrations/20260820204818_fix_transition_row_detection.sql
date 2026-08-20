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
    raise exception using errcode = 'P0002', message = 'Memory entity was not found.';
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
