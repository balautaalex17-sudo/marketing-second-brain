-- Measurement M2 closes two reproduced M1 authority gaps without changing
-- canonical records, definitions, quality semantics, or snapshot contracts:
-- 1. viewers must not create or stage imports through the governed RPCs;
-- 2. active business members may read completed imports and their row results.

create or replace function public.measurement_m2_require_import_editor()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null
     or not public.has_business_role(
       new.tenant_id,
       new.business_id,
       array['owner','admin','editor']::public.tenant_role[]
     ) then
    raise exception using
      errcode = '42501',
      message = 'A business editor, owner, or admin is required to create or stage a Measurement import.';
  end if;
  return new;
end;
$$;

revoke all on function public.measurement_m2_require_import_editor()
from public, anon, authenticated, service_role;

create trigger measurement_import_runs_require_editor
before insert or update on public.measurement_import_runs
for each row execute function public.measurement_m2_require_import_editor();

create trigger measurement_staging_records_require_editor
before insert or update on public.measurement_staging_records
for each row execute function public.measurement_m2_require_import_editor();

drop policy "measurement_import_runs_select_scoped" on public.measurement_import_runs;
create policy "measurement_import_runs_select_scoped" on public.measurement_import_runs
for select to authenticated using (
  public.is_business_member(tenant_id, business_id)
  and (
    status = 'COMMITTED'
    or (
      requested_by = (select auth.uid())
      and public.has_business_role(
        tenant_id,
        business_id,
        array['editor']::public.tenant_role[]
      )
    )
    or public.has_business_role(
      tenant_id,
      business_id,
      array['owner','admin']::public.tenant_role[]
    )
  )
);

drop policy "measurement_staging_select_scoped" on public.measurement_staging_records;
create policy "measurement_staging_select_scoped" on public.measurement_staging_records
for select to authenticated using (
  public.is_business_member(tenant_id, business_id)
  and (
    exists (
      select 1
      from public.measurement_import_runs run
      where run.id = import_run_id
        and (
          run.status = 'COMMITTED'
          or (
            run.requested_by = (select auth.uid())
            and public.has_business_role(
              run.tenant_id,
              run.business_id,
              array['editor']::public.tenant_role[]
            )
          )
        )
    )
    or public.has_business_role(
      tenant_id,
      business_id,
      array['owner','admin']::public.tenant_role[]
    )
  )
);
