# Project State

**Last updated:** 2026-08-20  
**Project stage:** Phase 1 secure application foundation
**Implementation status:** Implemented; local database/RLS verification blocked by missing Docker
**Current source of truth:** This documentation workspace

## Current position

The product vision, governed second-brain architecture, memory states, experiment model, initial technical direction, evaluation approach, privacy rules, and development sequence are documented. On 2026-08-20, the required documentation set, non-empty-file checks, and local Markdown links were verified by `scripts/check-docs.mjs`; Git was initialized with a Phase 0 baseline. Phase 1 now adds a Next.js modular monolith, strict TypeScript, lazy Supabase configuration, session-aware email/password auth with duplicate-submit protection, server-validated tenant onboarding, role checks, PostgreSQL migrations with RLS, audit infrastructure, structured logging, and an idempotent Inngest health check.

The local Supabase CLI is project-local, but Docker and Podman are absent on this machine. Unit, public-route smoke, and application-build checks can run without credentials; the pgTAP database/RLS suite remains unexecuted until Docker or Podman starts the local Supabase stack. The checked-in Supabase database types are temporary and must be regenerated from the local schema after that stack runs.

## First engineering milestone

Deliver a reviewable foundation containing:

1. a multi-tenant data model and row-level security design;
2. a licensed source registry with claims and provenance;
3. a private Product Brain that separates facts from hypotheses;
4. an immutable Experiment Ledger with manual outcome entry;
5. versioned prompts, models, policies, and evaluation cases.

## Current major risks

- The first launch category and channel pair are not selected.
- Attribution requirements are not yet specified at event level.
- There is no evidence yet that this automation outperforms a human-assisted baseline.
- Cross-account consent, anonymization, and minimum sample rules remain design questions.
- Licensed professional knowledge and expert-review budgets are not defined.
- Scope could expand into channel breadth before the learning loop works.

## Immediate next actions

1. Install and start Docker or Podman, then run `npm run db:start`, `npm run db:reset`, `npm run db:test`, and the documented project-local type-generation command.
2. Write the product and measurement specification for the first launch category.
3. Define activation, retention, revenue, cost, and contribution-margin events.
4. Create the first evaluation set before building strategy generation.
5. Begin the authoritative memory and knowledge data foundation only after the RLS suite passes.

## Known decisions

- Use a modular monolith initially, implemented with Next.js App Router.
- Use one Growth Orchestrator with typed specialist modules.
- Treat PostgreSQL as the authoritative operational store; Phase 1 migration source is present.
- Keep private business evidence tenant-isolated through `tenant_id`, RLS, and server-side authorization.
- Use roles `owner`, `admin`, `editor`, and `viewer`; membership writes are default-deny.
- Use Inngest for the initial durable-job foundation.
- Treat prices, timelines, margins, and competitor descriptions as planning hypotheses until verified.
- Validate measurement and memory before dashboard breadth.

## Next review trigger

Update this file when local database verification passes, the first launch category is chosen, the Phase 2 schema is accepted, or any major assumption is replaced by evidence.
