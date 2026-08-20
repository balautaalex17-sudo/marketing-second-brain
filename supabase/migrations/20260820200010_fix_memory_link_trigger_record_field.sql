-- Keep table-specific NEW record fields inside table-specific branches.
-- PostgreSQL validates record fields while planning a boolean expression, so
-- `tg_table_name = ... and new.column ...` is unsafe for a shared trigger.
create or replace function public.validate_memory_link()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  record_tenant_id uuid;
  record_business_id uuid;
  record_scope public.knowledge_scope;
  source_tenant_id uuid;
  source_business_id uuid;
  source_scope public.knowledge_scope;
  source_rights_status public.rights_status;
  other_tenant_id uuid;
  other_business_id uuid;
  other_scope public.knowledge_scope;
begin
  if tg_table_name = 'business_facts' then
    if new.source_version_id is null then
      new.evidence_quality := 'OBSERVATIONAL'::public.evidence_quality;
    end if;
  end if;

  if tg_table_name = 'claim_evidence' then
    select tenant_id, business_id, scope
    into record_tenant_id, record_business_id, record_scope
    from public.claims where id = new.claim_id;

    if new.source_version_id is not null then
      select source.tenant_id, source.business_id, source.scope, source.rights_status
      into source_tenant_id, source_business_id, source_scope, source_rights_status
      from public.source_versions version join public.sources source on source.id = version.source_id
      where version.id = new.source_version_id;

      if new.source_id is not null and not exists (
        select 1 from public.source_versions version
        where version.id = new.source_version_id and version.source_id = new.source_id
      ) then
        raise exception using errcode = '23514', message = 'Evidence source and source version must match.';
      end if;
    else
      select tenant_id, business_id, scope, rights_status
      into source_tenant_id, source_business_id, source_scope, source_rights_status
      from public.sources where id = new.source_id;
    end if;

    if source_scope is null or (source_scope <> 'GLOBAL' and source_tenant_id is distinct from record_tenant_id) then
      raise exception using errcode = '23514', message = 'Evidence must be global or belong to the same tenant as its claim.';
    end if;
    if source_scope = 'BUSINESS' and (
      record_scope <> 'BUSINESS' or source_business_id is distinct from record_business_id
    ) then
      raise exception using errcode = '23514', message = 'Business-scoped evidence must support a claim for the same business.';
    end if;
    if source_rights_status in ('UNKNOWN', 'RESTRICTED') then
      raise exception using errcode = '23514', message = 'Source rights status does not permit knowledge support.';
    end if;
  elsif tg_table_name = 'claim_relationships' then
    select tenant_id, business_id, scope
    into record_tenant_id, record_business_id, record_scope
    from public.claims where id = new.claim_id;

    select tenant_id, business_id, scope
    into other_tenant_id, other_business_id, other_scope
    from public.claims where id = new.related_claim_id;

    if record_tenant_id is distinct from other_tenant_id or record_scope <> other_scope then
      raise exception using errcode = '23514', message = 'Claim relationships must remain inside one knowledge scope.';
    end if;
    if record_scope = 'BUSINESS' and record_business_id is distinct from other_business_id then
      raise exception using errcode = '23514', message = 'Business-scoped claim relationships must use the same business.';
    end if;
  elsif tg_table_name in ('business_facts', 'business_hypotheses') then
    if new.source_version_id is not null then
      select source.tenant_id, source.business_id, source.scope, source.rights_status
      into source_tenant_id, source_business_id, source_scope, source_rights_status
      from public.source_versions version join public.sources source on source.id = version.source_id
      where version.id = new.source_version_id;

      if source_scope is null or (source_scope <> 'GLOBAL' and source_tenant_id is distinct from new.tenant_id) then
        raise exception using errcode = '23514', message = 'Business provenance must be global or belong to the same tenant.';
      end if;
      if source_scope = 'BUSINESS' and source_business_id is distinct from new.business_id then
        raise exception using errcode = '23514', message = 'Business provenance must use a source version for the same business.';
      end if;
      if tg_table_name = 'business_facts' and source_rights_status in ('UNKNOWN', 'RESTRICTED') then
        raise exception using errcode = '23514', message = 'Source rights status does not permit confirmed business provenance.';
      end if;
      if tg_table_name = 'business_facts' then
        new.evidence_quality := 'SOURCE_SUPPORTED'::public.evidence_quality;
      end if;
    end if;
  end if;

  return new;
end;
$$;
