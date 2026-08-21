-- Phase 3 is schema and rights controls only. It intentionally inserts no research corpus rows.
-- Public access is not a license to copy, embed, fine-tune on, or redistribute source content.

alter type public.rights_status add value if not exists 'REFERENCE_ONLY';
alter type public.rights_status add value if not exists 'CREATIVE_COMMONS';

alter table public.sources
  add column if not exists store_metadata boolean not null default true,
  add column if not exists store_original_summary boolean not null default true,
  add column if not exists store_short_excerpt boolean not null default false,
  add column if not exists store_full_text boolean not null default false,
  add column if not exists create_embeddings boolean not null default false,
  add column if not exists fine_tune boolean not null default false,
  add column if not exists redistribute boolean not null default false,
  add column if not exists commercial_internal_use boolean not null default false;

alter table public.sources
  drop constraint if exists sources_rights_permissions_safe;

alter table public.sources
  add constraint sources_rights_permissions_safe check (
    -- Original notes are distinct from source-body copying. Reference-only material
    -- may retain metadata and original summaries, but no excerpts, bodies, or ML reuse.
    (rights_status::text not in ('UNKNOWN', 'REFERENCE_ONLY', 'RESTRICTED'))
    or (
      not store_short_excerpt
      and not store_full_text
      and not create_embeddings
      and not fine_tune
      and not redistribute
      and not commercial_internal_use
    )
  ),
  add constraint sources_fine_tune_requires_stored_authorized_material check (
    not fine_tune or store_full_text
  );

create or replace function public.enforce_source_rights_permissions()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.rights_expires_at is not null
    and new.rights_expires_at <= now()
    and (
      new.store_short_excerpt
      or new.store_full_text
      or new.create_embeddings
      or new.fine_tune
      or new.redistribute
      or new.commercial_internal_use
    ) then
    raise exception 'Expired source rights cannot authorize source copying or derived reuse.';
  end if;

  return new;
end;
$$;

drop trigger if exists sources_rights_permissions_guard on public.sources;
create trigger sources_rights_permissions_guard
before insert or update of rights_status, rights_expires_at, store_metadata,
  store_original_summary, store_short_excerpt, store_full_text, create_embeddings,
  fine_tune, redistribute, commercial_internal_use
on public.sources
for each row execute function public.enforce_source_rights_permissions();

-- Trigger functions are implementation details, never client-callable API endpoints.
revoke all on function public.enforce_source_rights_permissions() from public, anon, authenticated;
