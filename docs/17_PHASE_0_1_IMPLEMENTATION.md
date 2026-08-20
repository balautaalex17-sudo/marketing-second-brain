# Phase 0 and 1 Implementation Runbook

## Scope and contract

Phase 0 verified the permanent documentation workspace, added `scripts/check-docs.mjs`, initialized Git, and recorded the baseline checkpoint.

Phase 1 is a narrow, secure application foundation. It contains accounts, isolated workspaces, roles, audit infrastructure, safe logs, and an idempotent Inngest health-check job. It deliberately excludes Marketing Intelligence, Product Brain, competitor, content, recommendation, and campaign-execution features.

Read the detailed [security and access model](17_SECURITY_AND_ACCESS_MODEL.md) for policy rationale and [local development](LOCAL_DEVELOPMENT.md) for environment setup.

## Directory structure

```text
app/                       App Router pages, route handlers, and server actions
  (auth)/                  login, signup, sign-out actions
  (protected)/             server-authorized dashboard and /app compatibility route
  onboarding/              tenant creation page and action
  api/                     health and Inngest endpoints
components/                auth card, layout, tenant form, pending submit button
lib/auth/                  form handling, redirects, sessions, roles, sign-out checks
lib/supabase/              browser, server, proxy, admin clients, generated database types
lib/tenancy/               roles and normalized tenant-slug validation
lib/audit/                 server-only audit-write helper
lib/observability/         structured safe logger and error-reporter boundary
workers/inngest/           typed health-check function
supabase/migrations/       PostgreSQL schema, RLS, grants, and database comments
supabase/tests/            pgTAP tenancy and RLS suite
tests/unit/                pure behavior and source-contract tests
tests/smoke/               route-entry-point contracts
```

## Routes and authentication

| Route | Contract |
| --- | --- |
| `/` | public home |
| `/login`, `/signup` | email/password server actions with duplicate-submit protection |
| `/auth/callback` | exchanges an Auth code and uses a safe local redirect |
| `/onboarding` | authenticated tenantless user creates a workspace atomically |
| `/dashboard` | protected tenant workspace entry |
| `/app` | server-authorized compatibility redirect to `/dashboard` |
| `/api/health` | public configuration-safe health response |
| `/api/inngest` | typed Inngest registration endpoint |

Email and return paths are trimmed as identity/navigation values. Passwords are passed to Supabase unchanged, including intentional leading or trailing spaces. A successful signup with a Supabase session continues to `/onboarding`; confirmation-only signup shows the email-confirmation message. The shared client `SubmitButton` uses React `useFormStatus` to disable itself and announce a pending label while each server action runs.

`proxy.ts` refreshes configured Auth cookies only. Server layouts and actions are the authorization boundary.

## Database inventory

The source migration creates this PostgreSQL foundation:

| Object | Summary |
| --- | --- |
| `profiles` | one optional display name per `auth.users` account |
| `tenants` | workspace UUID, normalized unique slug, creator, timestamps |
| `tenant_memberships` | composite `(tenant_id, user_id)` membership and role |
| `audit_logs` | timestamped JSON-object metadata security/business events |
| enum `tenant_role` | `owner`, `admin`, `editor`, `viewer` |
| `set_updated_at` + 3 triggers | maintain update timestamps on mutable tables |
| `handle_new_user` trigger | provisions an empty profile after Auth creates a user |
| `is_tenant_member` | fixed-search-path security-definer member predicate using `auth.uid()` |
| `has_tenant_role` | fixed-search-path security-definer role predicate using `auth.uid()` |
| `create_tenant_with_owner` | atomic tenant, owner-membership, and `tenant.created` audit RPC |
| indexes | `tenant_memberships_user_tenant_idx`; tenant, actor, and action audit timeline indexes |
| constraints | bounded/nonblank profile, tenant, and action text; unique normalized slug; membership primary key; JSON-object audit metadata |

Constraints enforce UUID foreign keys, unique normalized slugs, nonblank bounded names/actions, membership uniqueness, and object-shaped audit metadata. Indexes support membership lookup and tenant, actor, and action audit timelines. The checked-in `lib/supabase/database.types.ts` is generated from the hosted development schema and does not grant any write capability.

## Roles, RLS, and grants

- `owner`: read/update/delete its tenant and read that tenant's audit records.
- `admin`: read/update its tenant and read that tenant's audit records.
- `editor`: non-administrative member with membership-based reads.
- `viewer`: read-only member with membership-based reads.

All four public tables enable RLS. Profiles are self-only; members can read their tenant and membership list; owner/admin can update a tenant; only owners can delete it; owner/admin can read tenant audit logs. The migration includes `COMMENT ON POLICY` text for every policy to preserve its intent next to the source.

| Policy | Intent |
| --- | --- |
| `profiles_select_own`, `profiles_update_own` | caller can read/update only its profile |
| `tenants_select_membership` | members can read their tenant |
| `tenants_update_administrators` | owner/admin may update their tenant |
| `tenants_delete_owner` | only owner may delete the tenant |
| `tenant_memberships_select_membership` | members may read their tenant's memberships |
| `audit_logs_select_administrators` | owner/admin may read their tenant's audit records |

`anon` receives no table access. `authenticated` receives only the necessary select/update/delete table grants. There are no direct membership writes or browser audit writes. Audit logs are append-only for browser/authenticated clients. The trusted, server-only service-role helper currently exposes insert-only audit behavior, though a service-role client can technically mutate data.

## Jobs, logs, and tests

`app/health-check.requested` is handled by a typed, idempotent Inngest function. It retries twice, logs safe completion metadata, and uses terminal failure logging without recording event payload secrets.

The structured logger redacts secrets and contact fields. Sign-out logs failures safely and writes `auth.sign_out` only after both a known identity and a successful Auth sign-out.

Vitest covers environment parsing, safe metadata redaction, roles, slug validation, redirect safety, sign-out truthfulness, session-aware signup routing, password integrity, pending-button wiring, route contracts, Inngest failure wiring, and pgTAP plan alignment. The pgTAP source contains 21 positive and negative RLS assertions, including anonymous denial, cross-tenant denial, own-tenant reads, administrator/editor restrictions, atomic onboarding, and append-only browser audit controls.

## Verification matrix

| Check | Status | Evidence |
| --- | --- | --- |
| Documentation, formatting, lint, strict TypeScript, unit/contract tests, production build | passed | `npm run check` |
| Production dependency audit | passed | `npm audit --omit=dev --audit-level=high` |
| Secret scan and whitespace diff | passed | repository scan and `git diff --check` |
| Public production smoke | passed | `/`, `/login`, `/signup`, `/api/health` return HTTP 200 |
| pgTAP plan/count | passed live | 21/21 assertions passed against the empty hosted development project |
| Local migration and pgTAP execution | blocked | Docker/Podman and local PostgreSQL are unavailable |
| Authenticated browser end-to-end smoke | pending | hosted Supabase public configuration is present; a test user and flow verification are still required |

The Phase 1 database/RLS suite is live-verified on hosted development. Keep local execution and authenticated browser flow status separate.

## Manual setup after Docker is available

```powershell
npm install
Copy-Item .env.example .env.local
npm run db:start
npm run db:reset
npm run db:test
npm exec -- supabase gen types typescript --local --schema public > lib/supabase/database.types.ts
npm run dev
npm run inngest:dev
```

Copy the local CLI values into `.env.local`, keep `SUPABASE_SERVICE_ROLE_KEY` server-only, and set `NEXT_PUBLIC_APP_URL=http://localhost:3000`. Review and commit regenerated types only after the local stack is running.

## Deferred work

Phase 2 now adds authoritative empty sources, claims, evidence, business facts, hypotheses, memory states, and audit-safe retrieval boundaries. Prompt, model, policy, and schema version records remain deferred.
