-- Private Product Brain internal-beta export and governed business erasure.
-- Export is owner/admin readable. Erasure is owner-only, requires an exact
-- confirmation phrase, removes business-owned content, and retains only a
-- minimized audit trail.

create table product_brain_private.business_erasure_authorizations (
  transaction_id bigint not null,
  business_id uuid not null,
  actor_user_id uuid not null,
  primary key (transaction_id, business_id)
);

revoke all on table product_brain_private.business_erasure_authorizations
  from public, anon, authenticated, service_role;

create or replace function public.prevent_product_evidence_mutation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE'
     and exists (
       select 1
       from product_brain_private.business_erasure_authorizations authz
       where authz.transaction_id = txid_current()
         and authz.business_id = old.business_id
         and authz.actor_user_id = auth.uid()
     ) then
    return old;
  end if;

  raise exception using
    errcode = '42501',
    message = 'Product evidence history is append-only.';
end;
$$;

revoke all on function public.prevent_product_evidence_mutation()
  from public, anon, authenticated, service_role;

create or replace function public.export_product_brain_business(
  p_business_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  business_record public.businesses%rowtype;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to export a business.';
  end if;

  select business.*
  into business_record
  from public.businesses business
  where business.id = p_business_id
    and business.archived_at is null;

  if not found
     or not public.has_business_role(
       business_record.tenant_id,
       business_record.id,
       array['owner', 'admin']::public.tenant_role[]
     ) then
    raise exception using errcode = '42501', message = 'Only a current business owner or admin may export Product Brain data.';
  end if;

  return jsonb_build_object(
    'schema_version', 'product-brain-business-export-v1',
    'exported_at', now(),
    'business', to_jsonb(business_record),
    'memberships', (
      select coalesce(jsonb_agg(to_jsonb(row_data) order by row_data.user_id), '[]'::jsonb)
      from public.business_memberships row_data
      where row_data.business_id = p_business_id
    ),
    'entities', (
      select coalesce(jsonb_agg(to_jsonb(row_data) order by row_data.id), '[]'::jsonb)
      from public.business_entities row_data where row_data.business_id = p_business_id
    ),
    'facts', (
      select coalesce(jsonb_agg(to_jsonb(row_data) order by row_data.id), '[]'::jsonb)
      from public.business_facts row_data where row_data.business_id = p_business_id
    ),
    'hypotheses', (
      select coalesce(jsonb_agg(to_jsonb(row_data) order by row_data.id), '[]'::jsonb)
      from public.business_hypotheses row_data where row_data.business_id = p_business_id
    ),
    'unknowns', (
      select coalesce(jsonb_agg(to_jsonb(row_data) order by row_data.id), '[]'::jsonb)
      from public.business_unknowns row_data where row_data.business_id = p_business_id
    ),
    'directives', (
      select coalesce(jsonb_agg(to_jsonb(row_data) order by row_data.id), '[]'::jsonb)
      from public.business_directives row_data where row_data.business_id = p_business_id
    ),
    'evidence', (
      select coalesce(jsonb_agg(to_jsonb(row_data) order by row_data.id), '[]'::jsonb)
      from public.business_evidence row_data where row_data.business_id = p_business_id
    ),
    'fact_evidence', (
      select coalesce(jsonb_agg(to_jsonb(row_data) order by row_data.business_fact_id, row_data.evidence_id), '[]'::jsonb)
      from public.business_fact_evidence row_data where row_data.business_id = p_business_id
    ),
    'candidates', (
      select coalesce(jsonb_agg(to_jsonb(row_data) order by row_data.id), '[]'::jsonb)
      from public.extraction_candidates row_data where row_data.business_id = p_business_id
    ),
    'ingestion_runs', (
      select coalesce(jsonb_agg(to_jsonb(row_data) order by row_data.id), '[]'::jsonb)
      from public.ingestion_runs row_data where row_data.business_id = p_business_id
    ),
    'ingestion_pages', (
      select coalesce(jsonb_agg(to_jsonb(row_data) order by row_data.id), '[]'::jsonb)
      from public.ingestion_run_pages row_data where row_data.business_id = p_business_id
    ),
    'ingestion_items', (
      select coalesce(jsonb_agg(to_jsonb(row_data) order by row_data.id), '[]'::jsonb)
      from public.ingestion_items row_data where row_data.business_id = p_business_id
    ),
    'sources', (
      select coalesce(jsonb_agg(to_jsonb(row_data) order by row_data.id), '[]'::jsonb)
      from public.sources row_data where row_data.business_id = p_business_id
    ),
    'source_versions', (
      select coalesce(jsonb_agg(to_jsonb(version) order by version.id), '[]'::jsonb)
      from public.source_versions version
      join public.sources source on source.id = version.source_id
      where source.business_id = p_business_id
    ),
    'route_tickets', (
      select coalesce(jsonb_agg(to_jsonb(row_data) order by row_data.id), '[]'::jsonb)
      from public.product_brain_route_plan_tickets row_data where row_data.business_id = p_business_id
    ),
    'claims', (
      select coalesce(jsonb_agg(to_jsonb(row_data) order by row_data.id), '[]'::jsonb)
      from public.claims row_data where row_data.business_id = p_business_id
    ),
    'playbooks', (
      select coalesce(jsonb_agg(to_jsonb(row_data) order by row_data.id), '[]'::jsonb)
      from public.playbooks row_data where row_data.business_id = p_business_id
    ),
    'decisions', (
      select coalesce(jsonb_agg(to_jsonb(row_data) order by row_data.id), '[]'::jsonb)
      from public.decision_records row_data where row_data.business_id = p_business_id
    ),
    'lessons', (
      select coalesce(jsonb_agg(to_jsonb(row_data) order by row_data.id), '[]'::jsonb)
      from public.lessons row_data where row_data.business_id = p_business_id
    ),
    'memory_records', (
      select coalesce(jsonb_agg(to_jsonb(row_data) order by row_data.id), '[]'::jsonb)
      from public.memory_records row_data where row_data.business_id = p_business_id
    ),
    'audit_records', (
      select coalesce(jsonb_agg(to_jsonb(row_data) order by row_data.created_at, row_data.id), '[]'::jsonb)
      from public.audit_logs row_data
      where row_data.metadata ->> 'business_id' = p_business_id::text
         or (row_data.entity_type = 'business' and row_data.entity_id = p_business_id)
    )
  );
end;
$$;

create or replace function public.erase_product_brain_business(
  p_business_id uuid,
  p_confirmation text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  target_tenant_id uuid;
  deletion_id uuid := gen_random_uuid();
  deleted_counts jsonb;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to erase a business.';
  end if;
  if p_confirmation <> 'DELETE ' || p_business_id::text then
    raise exception using errcode = '22023', message = 'The exact business deletion confirmation is required.';
  end if;

  select business.tenant_id
  into target_tenant_id
  from public.businesses business
  where business.id = p_business_id
    and business.archived_at is null
  for update;

  if not found
     or not public.has_business_role(
       target_tenant_id,
       p_business_id,
       array['owner']::public.tenant_role[]
     ) then
    raise exception using errcode = '42501', message = 'Only a current business owner may erase Product Brain data.';
  end if;

  -- Archiving first activates the existing governed zero-owner deletion path.
  update public.businesses
  set archived_at = now(), updated_by = actor_id, updated_at = now()
  where id = p_business_id;

  insert into product_brain_private.business_erasure_authorizations (
    transaction_id, business_id, actor_user_id
  ) values (
    txid_current(), p_business_id, actor_id
  );

  select jsonb_build_object(
    'facts', (select count(*) from public.business_facts where business_id = p_business_id),
    'hypotheses', (select count(*) from public.business_hypotheses where business_id = p_business_id),
    'unknowns', (select count(*) from public.business_unknowns where business_id = p_business_id),
    'directives', (select count(*) from public.business_directives where business_id = p_business_id),
    'evidence', (select count(*) from public.business_evidence where business_id = p_business_id),
    'candidates', (select count(*) from public.extraction_candidates where business_id = p_business_id),
    'ingestion_runs', (select count(*) from public.ingestion_runs where business_id = p_business_id),
    'ingestion_pages', (select count(*) from public.ingestion_run_pages where business_id = p_business_id),
    'ingestion_items', (select count(*) from public.ingestion_items where business_id = p_business_id),
    'sources', (select count(*) from public.sources where business_id = p_business_id),
    'route_tickets', (select count(*) from public.product_brain_route_plan_tickets where business_id = p_business_id),
    'claims', (select count(*) from public.claims where business_id = p_business_id),
    'playbooks', (select count(*) from public.playbooks where business_id = p_business_id),
    'decisions', (select count(*) from public.decision_records where business_id = p_business_id),
    'lessons', (select count(*) from public.lessons where business_id = p_business_id),
    'audit_records_anonymized', (
      select count(*) from public.audit_logs audit
      where audit.metadata ->> 'business_id' = p_business_id::text
         or (audit.entity_type = 'business' and audit.entity_id = p_business_id)
    )
  ) into deleted_counts;

  -- Audit rows are retained, not deleted. Business and actor linkages are
  -- minimized before the business-owned records disappear.
  update public.audit_logs audit
  set actor_user_id = null,
      entity_id = null,
      request_id = null,
      metadata = jsonb_build_object('erasure_status', 'BUSINESS_CONTENT_REMOVED')
  where audit.metadata ->> 'business_id' = p_business_id::text
     or (audit.entity_type = 'business' and audit.entity_id = p_business_id);

  delete from public.claim_relationships relationship
  where relationship.claim_id in (select id from public.claims where business_id = p_business_id)
     or relationship.related_claim_id in (select id from public.claims where business_id = p_business_id);
  delete from public.claim_evidence evidence
  where evidence.claim_id in (select id from public.claims where business_id = p_business_id)
     or evidence.source_id in (select id from public.sources where business_id = p_business_id);
  delete from public.playbook_steps step
  where step.playbook_id in (select id from public.playbooks where business_id = p_business_id);

  delete from public.memory_state_transitions where business_id = p_business_id;
  delete from public.memory_records where business_id = p_business_id;
  delete from public.business_fact_evidence where business_id = p_business_id;
  delete from public.extraction_candidates where business_id = p_business_id;
  delete from public.ingestion_run_pages where business_id = p_business_id;
  delete from public.ingestion_items where business_id = p_business_id;
  delete from public.ingestion_runs where business_id = p_business_id;
  delete from public.business_unknowns where business_id = p_business_id;
  delete from public.business_directives where business_id = p_business_id;
  delete from public.business_facts where business_id = p_business_id;
  delete from public.business_hypotheses where business_id = p_business_id;
  delete from public.business_evidence where business_id = p_business_id;
  delete from public.business_entities where business_id = p_business_id;
  delete from public.decision_records where business_id = p_business_id;
  delete from public.lessons where business_id = p_business_id;
  delete from public.claims where business_id = p_business_id;
  delete from public.playbooks where business_id = p_business_id;
  delete from public.product_brain_route_plan_tickets where business_id = p_business_id;

  delete from public.source_versions version
  where version.source_id in (select id from public.sources where business_id = p_business_id);
  delete from public.sources where business_id = p_business_id;
  delete from public.business_memberships where business_id = p_business_id;
  delete from public.businesses where id = p_business_id;

  delete from product_brain_private.business_erasure_authorizations
  where transaction_id = txid_current() and business_id = p_business_id;

  insert into public.audit_logs (
    tenant_id, actor_user_id, action, entity_type, entity_id, metadata
  ) values (
    target_tenant_id,
    actor_id,
    'product_brain.business_erased',
    'business_erasure_receipt',
    null,
    jsonb_build_object(
      'deletion_id', deletion_id,
      'retention_reason', 'SECURITY_ACCOUNTABILITY_AND_LEGAL_DEFENSE',
      'deleted_counts', deleted_counts
    )
  );

  return jsonb_build_object(
    'deletion_id', deletion_id,
    'status', 'ERASED',
    'deleted_counts', deleted_counts,
    'audit_receipt_retained', true
  );
end;
$$;

revoke all on function public.export_product_brain_business(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.erase_product_brain_business(uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function public.export_product_brain_business(uuid) to authenticated;
grant execute on function public.erase_product_brain_business(uuid, text) to authenticated;

comment on function public.export_product_brain_business(uuid) is
  'Owner/admin Product Brain export. Includes business-owned context, provenance, ingestion state, hash-only route tickets, and related audit rows.';
comment on function public.erase_product_brain_business(uuid, text) is
  'Owner-only irreversible Product Brain erasure. Deletes business-owned content and retains a minimized audit receipt.';
