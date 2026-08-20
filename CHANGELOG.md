# Changelog

All meaningful changes to the permanent project workspace are recorded here. Dates use ISO 8601.

## 2026-08-20

### Phase 0 workspace verification

- Added `scripts/check-docs.mjs` to validate every required Markdown document is present, non-empty, and free of broken local links.
- Added a project `.gitignore` for dependencies, builds, local credentials, Supabase runtime state, test output, and operating-system files.
- Verified the existing documentation index already links the required major documents; no objective documentation repair was needed.
- Initialized Git and prepared the baseline documentation checkpoint.

### Phase 1 secure foundation

- Added a strict-TypeScript Next.js App Router modular monolith with public, auth, onboarding, dashboard, health, and Inngest routes.
- Added lazy public/server environment parsing, separate Supabase browser/server/proxy/admin clients, server-side authorization helpers, and safe redirect handling.
- Added the first Supabase migration: profiles, tenants, tenant memberships, audit logs, UUIDs, timestamps, constraints, indexes, profile provisioning, RLS, explicit privileges, and atomic `create_tenant_with_owner` onboarding.
- Added roles `owner`, `admin`, `editor`, and `viewer`; direct membership mutations and browser audit writes are default-deny.
- Added structured secret-redacting logging, a provider-neutral error-reporter interface, and a typed idempotent Inngest health-check function.
- Added Vitest unit and route-contract tests plus an 18-case pgTAP RLS suite.
- Added local setup and Phase 1 security/access documentation.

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
- Application implementation not started.
