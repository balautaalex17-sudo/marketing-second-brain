-- Decision Evidence Bundle v0: authenticated exact hashes for immutable M1 pins.
--
-- JavaScript JSON decoding can change numeric and timestamp representations, so
-- the bridge must compare snapshot pins with hashes computed from PostgreSQL's
-- authoritative row representation. This function is read-only, derives the
-- actor from auth.uid(), and requires both tenant and business membership.

create or replace function public.load_measurement_snapshot_record_hashes(
  p_tenant_id uuid,
  p_business_id uuid,
  p_records jsonb
)
returns table (
  record_kind public.measurement_snapshot_record_kind,
  record_id uuid,
  record_hash text,
  amount_minor text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  requested record;
  exact_hash text;
  exact_amount_minor text;
begin
  if actor_id is null or not exists (
    select 1
    from public.businesses business
    join public.business_memberships business_membership
      on business_membership.tenant_id = business.tenant_id
     and business_membership.business_id = business.id
     and business_membership.user_id = actor_id
    join public.tenant_memberships tenant_membership
      on tenant_membership.tenant_id = business_membership.tenant_id
     and tenant_membership.user_id = business_membership.user_id
    where business.id = p_business_id
      and business.tenant_id = p_tenant_id
      and business.archived_at is null
  ) then
    raise exception using
      errcode = '42501',
      message = 'Active tenant and business membership are required to hash Measurement records.';
  end if;

  if p_records is null
     or jsonb_typeof(p_records) <> 'array'
     or jsonb_array_length(p_records) < 1
     or jsonb_array_length(p_records) > 200 then
    raise exception using
      errcode = '22023',
      message = 'Measurement hash requests must contain between 1 and 200 records.';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_records) item(value)
    where jsonb_typeof(item.value) <> 'object'
  ) then
    raise exception using
      errcode = '22023',
      message = 'Each Measurement hash request must be a JSON object.';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_records) item(value)
    where not (item.value ? 'record_kind')
      or not (item.value ? 'record_id')
      or jsonb_typeof(item.value -> 'record_kind') <> 'string'
      or jsonb_typeof(item.value -> 'record_id') <> 'string'
      or item.value - array['record_kind', 'record_id']::text[] <> '{}'::jsonb
  ) then
    raise exception using
      errcode = '22023',
      message = 'Each Measurement hash request must contain only record_kind and record_id strings.';
  end if;

  if (
    select count(*)
    from jsonb_array_elements(p_records) item(value)
  ) <> (
    select count(*)
    from (
      select distinct item.value ->> 'record_kind', item.value ->> 'record_id'
      from jsonb_array_elements(p_records) item(value)
    ) unique_request
  ) then
    raise exception using
      errcode = '22023',
      message = 'Measurement hash requests cannot contain duplicate records.';
  end if;

  for requested in
    select
      (item.value ->> 'record_kind')::public.measurement_snapshot_record_kind as record_kind,
      (item.value ->> 'record_id')::uuid as record_id
    from jsonb_array_elements(p_records) with ordinality item(value, record_order)
    order by item.record_order
  loop
    exact_hash := null;
    exact_amount_minor := null;

    case requested.record_kind
      when 'BEHAVIORAL_EVENT' then
        select public.measurement_sha256(to_jsonb(source_row)::text)
        into exact_hash
        from public.measurement_events source_row
        where source_row.id = requested.record_id
          and source_row.tenant_id = p_tenant_id
          and source_row.business_id = p_business_id;
      when 'FINANCIAL_ENTRY' then
        select
          public.measurement_sha256(to_jsonb(source_row)::text),
          source_row.amount_minor::text
        into exact_hash, exact_amount_minor
        from public.measurement_financial_entries source_row
        where source_row.id = requested.record_id
          and source_row.tenant_id = p_tenant_id
          and source_row.business_id = p_business_id;
      when 'EVENT_DEFINITION' then
        select public.measurement_sha256(to_jsonb(source_row)::text)
        into exact_hash
        from public.measurement_event_definitions source_row
        where source_row.id = requested.record_id
          and source_row.tenant_id = p_tenant_id
          and source_row.business_id = p_business_id;
      when 'METRIC_DEFINITION' then
        select public.measurement_sha256(to_jsonb(source_row)::text)
        into exact_hash
        from public.measurement_metric_definitions source_row
        where source_row.id = requested.record_id
          and source_row.tenant_id = p_tenant_id
          and source_row.business_id = p_business_id;
      when 'IDENTITY_DEFINITION' then
        select public.measurement_sha256(to_jsonb(source_row)::text)
        into exact_hash
        from public.measurement_identity_definitions source_row
        where source_row.id = requested.record_id
          and source_row.tenant_id = p_tenant_id
          and source_row.business_id = p_business_id;
      when 'IDENTITY_LINK' then
        select public.measurement_sha256(to_jsonb(source_row)::text)
        into exact_hash
        from public.measurement_identity_links source_row
        where source_row.id = requested.record_id
          and source_row.tenant_id = p_tenant_id
          and source_row.business_id = p_business_id;
      when 'ATTRIBUTION_CLAIM' then
        select public.measurement_sha256(to_jsonb(source_row)::text)
        into exact_hash
        from public.measurement_attribution_claims source_row
        where source_row.id = requested.record_id
          and source_row.tenant_id = p_tenant_id
          and source_row.business_id = p_business_id;
      when 'SOURCE_WATERMARK' then
        select public.measurement_sha256(to_jsonb(source_row)::text)
        into exact_hash
        from public.measurement_source_watermarks source_row
        where source_row.id = requested.record_id
          and source_row.tenant_id = p_tenant_id
          and source_row.business_id = p_business_id;
      when 'FINANCIAL_COVERAGE' then
        select public.measurement_sha256(to_jsonb(source_row)::text)
        into exact_hash
        from public.measurement_financial_coverage source_row
        where source_row.id = requested.record_id
          and source_row.tenant_id = p_tenant_id
          and source_row.business_id = p_business_id;
      when 'QUALITY_ASSESSMENT' then
        select public.measurement_sha256(to_jsonb(source_row)::text)
        into exact_hash
        from public.measurement_quality_assessments source_row
        where source_row.id = requested.record_id
          and source_row.tenant_id = p_tenant_id
          and source_row.business_id = p_business_id;
    end case;

    if exact_hash is null then
      raise exception using
        errcode = 'P0002',
        message = format(
          'Requested %s Measurement record is unavailable in the authorized business scope.',
          requested.record_kind
        );
    end if;

    record_kind := requested.record_kind;
    record_id := requested.record_id;
    record_hash := exact_hash;
    amount_minor := exact_amount_minor;
    return next;
  end loop;
end;
$$;

revoke all on function public.load_measurement_snapshot_record_hashes(uuid, uuid, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.load_measurement_snapshot_record_hashes(uuid, uuid, jsonb)
  to authenticated;

comment on function public.load_measurement_snapshot_record_hashes(uuid, uuid, jsonb) is
  'Read-only Decision Context boundary. Derives auth.uid(), requires matching tenant and business membership, and returns sha256(to_jsonb(row)::text) plus exact financial amount_minor text for bounded same-scope M1 records.';
