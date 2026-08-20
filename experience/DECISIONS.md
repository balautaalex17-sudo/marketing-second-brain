# Decisions

Accepted project decisions are append-only. If a decision changes, add a new entry that names the superseded decision and update `STATE.md`.

## Decision — 2026-08-20

**Context:** The project needed a durable source of truth before application implementation.  
**Decision:** Establish a measurement-first, governed documentation workspace; begin future engineering with a modular monolith, multi-tenant data model, source registry, Product Brain, and Experiment Ledger.  
**Alternatives considered:** Scaffold the dashboard first; build many autonomous agents first; initialize external services immediately; begin by cloning the visible breadth of another platform.  
**Rationale:** Measurement, provenance, tenant isolation, and replayable experiments are prerequisites for trustworthy learning and execution. The documentation task explicitly excludes application scaffolding and external-service initialization.  
**Consequences:** Implementation remains not started. The first engineering work must define outcomes and data contracts before channel or interface breadth.  
**Revisit when:** The first complete closed loop exposes a demonstrated architecture limit or an explicit user decision changes the scope.

## Decision — 2026-08-20

**Context:** The permanent workspace needed a repeatable objective integrity check before application code could rely on its documents.  
**Decision:** Use `scripts/check-docs.mjs` as the Phase 0 check for the required document inventory, non-empty files, and local Markdown-link targets; initialize this documentation-only repository in Git.  
**Alternatives considered:** Rely on a one-time manual directory review; add a heavy documentation-site generator; delay version control until application code exists.  
**Rationale:** A small Node script can run locally and in future automation without introducing a documentation platform or changing the accepted architecture.  
**Consequences:** Documentation additions must keep local links valid. The initial Git history has a clear pre-application checkpoint.  
**Revisit when:** Documentation needs anchor validation, generated API references, or another verified documentation requirement beyond local file links.

## Decision — 2026-08-20

**Context:** Phase 1 needs a secure, narrow tenancy foundation without implementing later intelligence modules.
**Decision:** Use a Next.js App Router modular monolith, Supabase Auth/PostgreSQL, roles `owner/admin/editor/viewer`, RLS on all Phase 1 tables, a default-deny membership model, audit logs append-only for browser/authenticated clients, and Inngest for a typed idempotent health-check job.
**Alternatives considered:** Client-side role checks; a broad membership-management API; a service-role browser client; early microservices; an untested application-only tenant filter.
**Rationale:** Server-side checks plus PostgreSQL RLS provide defense in depth while keeping the first deployable application small. The settled interface requires `editor`; it supersedes the earlier draft word `member` for the non-administrative role.
**Consequences:** Direct membership changes require a dedicated future secure function. The trusted service role can technically mutate audit rows, but the current server-only audit helper exposes insert-only behavior. Phase 2 tables must retain `tenant_id`, RLS, and the same database-authoritative access model.
**Revisit when:** Local pgTAP results expose a policy issue, a reviewed membership-management workflow is required, or measured workload supports a service boundary.

## Decision — 2026-08-20

**Context:** Supabase may be configured either to require email confirmation or to return a session at signup, and passwords are exact credentials rather than normalized identity data.
**Decision:** Route signup to tenant onboarding only when Supabase returns a session; otherwise show the confirmation message. Trim email and navigation fields, but preserve password input exactly. Use a shared pending button for server-action forms.
**Alternatives considered:** Always show the confirmation message; trim every field through one form helper; rely on a browser-only loading flag in each form.
**Rationale:** This reflects the actual Auth result, prevents accidental credential changes, and prevents duplicate submissions with one accessible, reusable implementation.
**Consequences:** Signup behavior stays correct for both confirmation settings, while test coverage protects the session branch and raw-password boundary.
**Revisit when:** Passwordless authentication or a different account-confirmation contract is introduced.

## Decision — YYYY-MM-DD

**Context:**  
**Decision:**  
**Alternatives considered:**  
**Rationale:**  
**Consequences:**  
**Revisit when:**
