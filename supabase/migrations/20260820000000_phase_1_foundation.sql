-- Phase 1: secure tenancy, roles, profiles, and audit records append-only for browser/authenticated clients.
-- PostgreSQL is authoritative. Every future tenant-owned table must carry tenant_id and enable RLS.

create extension if not exists pgcrypto;

create type public.tenant_role as enum ('owner', 'admin', 'editor', 'viewer');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_display_name_length check (display_name is null or char_length(display_name) <= 120)
);

create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tenants_name_not_blank check (char_length(btrim(name)) between 1 and 120),
  constraint tenants_slug_normalized check (
    slug = lower(slug)
    and slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
    and char_length(slug) <= 80
  )
);

create table public.tenant_memberships (
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.tenant_role not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (tenant_id, user_id)
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.tenants (id) on delete set null,
  actor_user_id uuid references auth.users (id) on delete set null,
  action text not null,
  entity_type text,
  entity_id uuid,
  request_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint audit_logs_action_not_blank check (char_length(btrim(action)) between 1 and 120),
  constraint audit_logs_metadata_is_object check (jsonb_typeof(metadata) = 'object')
);

create index tenant_memberships_user_tenant_idx on public.tenant_memberships (user_id, tenant_id);
create index audit_logs_tenant_created_at_idx on public.audit_logs (tenant_id, created_at desc);
create index audit_logs_actor_created_at_idx on public.audit_logs (actor_user_id, created_at desc);
create index audit_logs_action_created_at_idx on public.audit_logs (action, created_at desc);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger tenants_set_updated_at
before update on public.tenants
for each row execute function public.set_updated_at();

create trigger tenant_memberships_set_updated_at
before update on public.tenant_memberships
for each row execute function public.set_updated_at();

-- A new authenticated account gets an empty profile. This does not grant tenant access.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, nullif(new.raw_user_meta_data ->> 'display_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- SECURITY DEFINER prevents RLS recursion while auth.uid() remains the only caller identity.
create function public.is_tenant_member(target_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.tenant_memberships membership
    where membership.tenant_id = target_tenant_id
      and membership.user_id = auth.uid()
  );
$$;

create function public.has_tenant_role(
  target_tenant_id uuid,
  allowed_roles public.tenant_role[]
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.tenant_memberships membership
    where membership.tenant_id = target_tenant_id
      and membership.user_id = auth.uid()
      and membership.role = any (allowed_roles)
  );
$$;

comment on function public.is_tenant_member(uuid) is
  'Security-definer helper for RLS. It checks only auth.uid() and has a fixed safe search path.';
comment on function public.has_tenant_role(uuid, public.tenant_role[]) is
  'Security-definer helper for RLS role checks. It must not accept a caller-supplied user identity.';

-- The only browser-authenticated tenant creation path. Owner identity always comes from auth.uid().
create function public.create_tenant_with_owner(tenant_name text, tenant_slug text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_id uuid := auth.uid();
  normalized_slug text;
  new_tenant_id uuid;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required to create a tenant.';
  end if;

  if tenant_name is null or char_length(btrim(tenant_name)) not between 1 and 120 then
    raise exception using errcode = '22023', message = 'Tenant name must contain 1 to 120 characters.';
  end if;

  normalized_slug := trim(both '-' from lower(regexp_replace(btrim(coalesce(tenant_slug, '')), '[^a-z0-9]+', '-', 'g')));
  if normalized_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' or char_length(normalized_slug) > 80 then
    raise exception using errcode = '22023', message = 'Tenant slug must use lowercase letters, numbers, and single hyphens.';
  end if;

  insert into public.tenants (name, slug, created_by)
  values (btrim(tenant_name), normalized_slug, actor_id)
  returning id into new_tenant_id;

  insert into public.tenant_memberships (tenant_id, user_id, role)
  values (new_tenant_id, actor_id, 'owner');

  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (
    new_tenant_id,
    actor_id,
    'tenant.created',
    'tenant',
    new_tenant_id,
    jsonb_build_object('source', 'onboarding')
  );

  return new_tenant_id;
end;
$$;

comment on function public.create_tenant_with_owner(text, text) is
  'Atomic tenant onboarding. SECURITY DEFINER is limited by a fixed search path and derives owner from auth.uid().';

alter table public.profiles enable row level security;
alter table public.tenants enable row level security;
alter table public.tenant_memberships enable row level security;
alter table public.audit_logs enable row level security;

create policy "profiles_select_own"
on public.profiles for select to authenticated
using (id = auth.uid());

create policy "profiles_update_own"
on public.profiles for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

create policy "tenants_select_membership"
on public.tenants for select to authenticated
using (public.is_tenant_member(id));

create policy "tenants_update_administrators"
on public.tenants for update to authenticated
using (public.has_tenant_role(id, array['owner', 'admin']::public.tenant_role[]))
with check (public.has_tenant_role(id, array['owner', 'admin']::public.tenant_role[]));

create policy "tenants_delete_owner"
on public.tenants for delete to authenticated
using (public.has_tenant_role(id, array['owner']::public.tenant_role[]));

create policy "tenant_memberships_select_membership"
on public.tenant_memberships for select to authenticated
using (public.is_tenant_member(tenant_id));

create policy "audit_logs_select_administrators"
on public.audit_logs for select to authenticated
using (public.has_tenant_role(tenant_id, array['owner', 'admin']::public.tenant_role[]));

comment on policy "profiles_select_own" on public.profiles is
  'Authenticated users may read only their own profile row.';
comment on policy "profiles_update_own" on public.profiles is
  'Authenticated users may update only their own profile row; grants further limit writable columns.';
comment on policy "tenants_select_membership" on public.tenants is
  'Authenticated users may read tenants only when their membership matches auth.uid().';
comment on policy "tenants_update_administrators" on public.tenants is
  'Only owner or admin members may update their tenant, including the post-update row check.';
comment on policy "tenants_delete_owner" on public.tenants is
  'Only an owner member may delete their tenant.';
comment on policy "tenant_memberships_select_membership" on public.tenant_memberships is
  'Authenticated members may read membership rows for their own tenant; no direct write policy exists.';
comment on policy "audit_logs_select_administrators" on public.audit_logs is
  'Only owner or admin members may read audit rows for their tenant; no browser write policy exists.';

-- Explicit grants form a second boundary. There are intentionally no direct membership or audit writes.
revoke all on table public.profiles, public.tenants, public.tenant_memberships, public.audit_logs from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant select on public.tenants to authenticated;
grant update (name, slug) on public.tenants to authenticated;
grant delete on public.tenants to authenticated;
grant select on public.tenant_memberships to authenticated;
grant select on public.audit_logs to authenticated;

revoke all on function public.set_updated_at() from public;
revoke all on function public.handle_new_user() from public;
revoke all on function public.is_tenant_member(uuid) from public, anon;
revoke all on function public.has_tenant_role(uuid, public.tenant_role[]) from public, anon;
revoke all on function public.create_tenant_with_owner(text, text) from public, anon;
grant execute on function public.is_tenant_member(uuid) to authenticated;
grant execute on function public.has_tenant_role(uuid, public.tenant_role[]) to authenticated;
grant execute on function public.create_tenant_with_owner(text, text) to authenticated;
