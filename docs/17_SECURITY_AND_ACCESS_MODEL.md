# Phase 1 Security and Access Model

## Scope and status

Phase 1 creates the smallest secure application foundation. It implements accounts, isolated workspaces, roles, an audit foundation that is append-only for browser/authenticated clients, structured safe logging, and a harmless Inngest health-check job. It does not implement Marketing Intelligence, Product Brain, competitor analysis, content, recommendations, or external campaign actions.

The database migration and pgTAP suite are present. Their execution requires Docker because Supabase local runs its PostgreSQL stack in containers.

## Application shape

The project is a **modular monolith**, one Next.js application with small internal modules rather than separate deployed services. The important directories are:

```text
app/                 pages, route handlers, and server actions
components/          small presentation components
lib/auth/            server-side session and permission checks
lib/supabase/        browser, server, proxy, and server-only admin clients
lib/tenancy/         role and slug rules
lib/audit/           trusted audit write helper
lib/observability/   structured logging and error-reporting interface
workers/inngest/     typed durable-job definitions
supabase/migrations/ database schema and RLS policy source of truth
supabase/tests/      executable pgTAP tenancy and RLS checks
```

## Environment boundaries

`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are intentionally browser-visible Supabase connection values. `SUPABASE_SERVICE_ROLE_KEY` is server-only: `lib/supabase/admin.ts` imports `server-only`, so it cannot be imported into browser code.

Configuration is validated lazily. A production build can finish without local Supabase credentials, but an auth or database request fails at runtime with a clear configuration error until `.env.local` has the required values. No placeholder in `.env.example` is a credential.

## Authentication and routing

- `/` is public.
- `/login` and `/signup` use email/password Supabase Auth server actions. Email is trimmed, while passwords are intentionally passed unchanged; an immediately authenticated signup continues to onboarding and a confirmation-only signup receives the email-confirmation message.
- `/auth/callback` exchanges confirmation or OAuth-compatible codes and permits only safe relative return paths.
- `/dashboard` calls `requireTenantContext()` in its server layout. This is the actual authorization check, rather than relying on `proxy.ts` or a hidden button.
- `/app` also calls `requireTenantContext()` before redirecting to `/dashboard` for compatibility with the original route interface.
- A signed-in user with no membership is redirected to `/onboarding`.
- Onboarding validates the name and URL slug, then calls `create_tenant_with_owner`.
- Sign-out is a server action that clears the Supabase session.

The shared client submit button disables itself and announces a pending label while any of these server actions runs, preventing duplicate submissions without moving authorization into the browser.

`proxy.ts` follows the current Next.js convention and refreshes a configured session. It is a performance and cookie-refresh helper, not the security boundary.

## PostgreSQL access model

The migration creates four tables:

| Table | Purpose | Tenant boundary |
| --- | --- | --- |
| `profiles` | one optional display name per `auth.users` account | users can read/update only themselves |
| `tenants` | one business workspace | members can read; owner/admin can update; only owner can delete |
| `tenant_memberships` | user-to-workspace role relationship | members can read their workspace membership list; direct browser writes are denied |
| `audit_logs` | append-only security and business-event record for browser/authenticated clients | owner/admin can read their workspace; browser writes/updates/deletes are denied |

All IDs are UUIDs. All timestamps use `timestamptz`. The migration adds input constraints, useful lookup indexes, and an `updated_at` trigger.

Every tenant-owned table already has `tenant_id`; later Phase 2 tables must do the same and must enable RLS before their first production use. PostgreSQL is the authoritative authorization layer.

## Roles

The settled role set is `owner`, `admin`, `editor`, and `viewer`.

- `owner`: can update or delete the tenant and view audit logs.
- `admin`: can update the tenant and view audit logs, but cannot directly promote anyone to owner.
- `editor`: non-administrative workspace member.
- `viewer`: read-only workspace member.

The original Phase 1 brief mentioned `member`; this implementation uses `editor` instead because the settled public interface explicitly requires `owner/admin/editor/viewer`. The migration intentionally has no direct membership write privileges. A future membership-management action needs a dedicated, tested RPC rather than broad table permissions.

## RLS and atomic onboarding

**Row-level security (RLS)** means PostgreSQL filters rows by the authenticated caller. Policies use `auth.uid()` and two fixed-search-path security-definer helpers:

- `is_tenant_member(tenant_id)` answers whether the caller belongs to the tenant.
- `has_tenant_role(tenant_id, allowed_roles)` answers whether the caller has a permitted role.

`create_tenant_with_owner(name, slug)` is the only browser-authenticated tenant insertion route. It reads the owner only from `auth.uid()`, normalizes and validates the slug, creates the tenant, creates the owner membership, and inserts a safe `tenant.created` audit event in one database transaction. A failure rolls back all three writes.

Table privileges provide a second boundary: anonymous users have no table access, authenticated clients cannot insert tenants directly, cannot mutate memberships, and cannot write, update, or delete audit logs. The trusted server audit helper uses the service role only on the server and currently exposes insert-only behavior. A service-role database client can technically mutate rows, so append-only protection is accurately scoped to browser/authenticated clients rather than claimed as absolute immutability.

## Logging and jobs

`lib/observability/logger.ts` emits JSON logs with optional request, tenant, user, action, duration, and error-code fields. It recursively redacts password, token, secret, authorization, cookie, API-key, service-role, and direct contact-data keys before output.

`app/api/inngest` registers one typed `app/health-check.requested` event. Its function has a stable idempotency expression based on `requestId`, retries twice, logs safe completion metadata, and logs terminal failure metadata only after retries are exhausted. It has no marketing side effects.

## Tests and current limitation

Vitest checks slug normalization, role hierarchy, centralized permissions, lazy environment parsing, metadata redaction, redirect safety, sign-out truthfulness, Inngest failure wiring, pgTAP-plan alignment, and route-entry-point contracts. The pgTAP suite has 21 positive and negative checks for provisioning, anonymous denial, own/cross-tenant reads, role-sensitive updates, default-deny membership mutation by editors and admins, atomic onboarding, audit visibility, fabricated-audit denial, and append-only browser audit behavior.

Run `npm run db:start`, `npm run db:reset`, and `npm run db:test` after Docker is installed and running. Until then, database tests are intentionally reported as blocked, not passed.
