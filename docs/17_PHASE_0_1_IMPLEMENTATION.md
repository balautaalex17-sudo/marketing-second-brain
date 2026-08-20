# Phase 0 and 1 Implementation Runbook

## What exists

Phase 0 verified the permanent documentation workspace, added `scripts/check-docs.mjs`, initialized Git, and recorded the baseline commit.

Phase 1 adds a Next.js App Router modular monolith with strict TypeScript, email/password Supabase Auth routes, tenant onboarding, server-side authorization, PostgreSQL migration source, RLS policy source, browser-safe structured logging, audit infrastructure, and one typed idempotent Inngest health-check function.

The implemented routes are:

| Route | Behavior |
| --- | --- |
| `/` | public home |
| `/login`, `/signup` | email/password authentication screens |
| `/auth/callback` | confirmation or OAuth-compatible exchange with safe local redirects |
| `/onboarding` | authenticated users without a tenant create one atomically |
| `/dashboard` | protected workspace status |
| `/app` | server-authorized compatibility redirect to `/dashboard` |
| `/api/health` | public configuration-safe health response |
| `/api/inngest` | Inngest function registration endpoint |

## Security decisions in this slice

- Supabase browser configuration reads explicit `NEXT_PUBLIC_*` environment references so Next.js can inline them safely. The service-role key stays in a `server-only` module.
- Every protected route validates the session and membership on the server. `proxy.ts` only refreshes sessions and is not the authorization boundary.
- Redirects accept only normalized same-origin relative application paths. Backslashes, protocol-relative forms, absolute URLs, control characters, and whitespace ambiguity fall back safely.
- Tenant onboarding calls `create_tenant_with_owner`, which creates the tenant, owner membership, and safe audit record in one transaction.
- Audit records are append-only for browser/authenticated clients through RLS and explicit database grants. A trusted service-role client can technically mutate the table, but the current server-only helper exposes insert-only behavior.

## Verification status

The non-Docker checks cover formatting, linting, strict TypeScript, unit/route contracts, production build, public-route smoke, docs integrity, production dependency audit, and a secret scan.

The pgTAP file contains 21 static assertions for tenant isolation, role restrictions, anonymous denial, onboarding atomicity, and audit controls. It is present but unexecuted: Docker or Podman is unavailable, so local Supabase/PostgreSQL cannot start. Do not describe database/RLS verification as passed until the commands below complete.

## Run after Docker is available

```powershell
npm run db:start
npm run db:reset
npm run db:test
```

Then copy local configuration into `.env.local` and run:

```powershell
npm run dev
npm run inngest:dev
```

## Deferred work

Phase 2 may add the authoritative sources, claims, evidence, business facts, hypotheses, memory states, prompt versions, model versions, and audit-safe retrieval boundaries only after the local RLS suite passes. Marketing intelligence, content, competitor, recommendation, and execution features remain deliberately out of scope.
