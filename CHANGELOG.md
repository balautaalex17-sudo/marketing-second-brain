# Changelog

All meaningful changes to the permanent project workspace are recorded here. Dates use ISO 8601.

## 2026-08-20

### Phase 0 workspace verification

- Added `scripts/check-docs.mjs` to validate every required Markdown document is present, non-empty, and free of broken local links.
- Added a project `.gitignore` for dependencies, builds, local credentials, Supabase runtime state, test output, and operating-system files.
- Verified the existing documentation index already links the required major documents; no objective documentation repair was needed.
- Initialized Git and prepared the baseline documentation checkpoint.

### Phase 1 secure foundation

- Added a strict-TypeScript Next.js App Router modular monolith with public, auth, onboarding, dashboard, protected `/app` compatibility, health, and Inngest routes.
- Added lazy public/server environment parsing with explicit browser-safe `NEXT_PUBLIC_*` references, separate Supabase browser/server/proxy/admin clients, server-side authorization helpers, and normalized safe redirect handling.
- Added the first Supabase migration: profiles, tenants, tenant memberships, audit logs, UUIDs, timestamps, constraints, indexes, profile provisioning, RLS, explicit privileges, and atomic `create_tenant_with_owner` onboarding.
- Added roles `owner`, `admin`, `editor`, and `viewer`; direct membership mutations and browser audit writes are default-deny.
- Added structured secret-redacting logging, truthful sign-out handling, a provider-neutral error-reporter interface, and a typed idempotent Inngest health-check function with terminal failure logging.
- Added Vitest unit and route-contract tests plus a 21-assertion pgTAP RLS suite with static plan validation.
- Added local setup, security/access documentation, and a Phase 0/1 implementation runbook.
- Corrected signup routing to continue immediately authenticated users to onboarding, preserved passwords exactly while trimming identity fields, and added accessible pending submit buttons to authentication and onboarding forms.
- Completed the Phase 0/1 runbook with database, RLS/grant, route, job/logging, test, verification, and manual-setup contracts; added RLS policy comments and full schema-shaped temporary `Update` types.

### Blocked

- Local Supabase migration and pgTAP execution require Docker, which is not installed in this environment.

### Added

- Created the complete Marketing Second Brain documentation workspace.
- Added the permanent agent operating manual, objectives, state, backlog, and project overview.
- Documented product vision, governed architecture, professional knowledge, memory, experimentation, Product Brain, execution, diagnosis, technical design, data model, roadmap, evaluation, privacy, business model, positioning, knowledge ingestion, and risks.
- Added practical Product Brain, Experiment, Lesson, and memory-state schemas with JSON examples.
- Added implementation-ready prompts for orchestration, research, knowledge, experiments, causal analysis, and memory curation.
- Initialized permanent decision, lesson, failure, and experiment logs.

### State

- Documentation foundation complete.
- Phase 1 implementation is committed and non-Docker checked; local database/RLS execution remains blocked by unavailable Docker or Podman.
