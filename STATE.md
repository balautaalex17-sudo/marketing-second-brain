# Project State

**Last updated:** 2026-08-21
**Project stage:** Phase 2 empty memory and knowledge foundation complete; controlled Phase 3 ingestion is next
**Implementation status:** Phase 0 verified; Phase 1 passed 21/21 hosted database checks; Phase 2 passed 57/57 hosted database checks; local Docker parity remains pending
**Current source of truth:** This documentation workspace and verified `main` repository state

## Current position

The product vision, governed second-brain architecture, memory states, experiment model, technical direction, evaluation approach, privacy rules, and development sequence are documented. The required documentation workspace was verified and committed in Phase 0.

Phase 1 includes a Next.js modular monolith, strict TypeScript, lazy Supabase configuration, email/password authentication, tenant onboarding, role checks, PostgreSQL migration source with RLS, audit infrastructure, structured logging, Inngest wiring, unit/smoke tests, and implementation/local-development runbooks. Its hosted pgTAP suite passed 21/21 assertions.

Phase 2 adds an intentionally empty authoritative memory schema, provenance/rights registry, separate business facts and hypotheses, centralized state transitions, deterministic PostgreSQL full-text Context Builder retrieval, typed server services, protected management pages, and static/pgTAP contracts. The empty hosted `Marketing Second Brain` project has all five current migrations applied, all 18 public tables have RLS enabled, and its final Phase 2 suite passed 57/57 assertions using rolled-back fictional fixtures.

The local Supabase CLI is project-local, but Docker and Podman remain unavailable on this machine. Therefore `npm run db:start`, `npm run db:reset`, and `npm run db:test` are still pending as local-parity checks even though the equivalent hosted security suites passed. Supabase-generated TypeScript types from the hosted schema replace the earlier handwritten snapshot.

Phase 2 is deliberately **structure-only**. It did not browse for marketing sources, scrape content, ingest courses or YouTube transcripts, call research APIs, generate professional knowledge with an LLM, or populate production knowledge tables with invented content.

## Verified phase status

- **Phase 0 — Documentation workspace:** COMPLETE.
- **Phase 1 — Secure application foundation:** COMPLETE; hosted database/RLS suite passed 21/21.
- **Phase 1 — Local database/RLS parity:** PENDING until Docker or Podman is available.
- **Phase 2 — Empty Second-Brain memory and knowledge infrastructure:** COMPLETE; hosted memory/RLS suite passed 57/57 and production knowledge remains empty.

## First engineering milestone

The first engineering milestone is delivered and contains:

1. source and rights metadata;
2. claims, evidence, contradictions, and structured playbooks;
3. private business facts and hypotheses kept structurally separate;
4. auditable memory-state transitions;
5. deterministic tenant-safe Context Builder retrieval;
6. tests proving isolation, legal transitions, provenance, and an empty production knowledge state.

No external marketing source ingestion belongs in this milestone.

## Current major risks

- Local Supabase parity has not yet run because Docker/Podman is unavailable, although the hosted database suites passed.
- Attribution requirements are not yet specified at event level.
- There is no evidence yet that this automation outperforms a human-assisted baseline.
- Cross-account consent, anonymization, and minimum sample rules remain design questions.
- Licensed professional knowledge and expert-review budgets are not defined.
- Scope could expand into channel breadth before the learning loop works.

## Immediate next actions

1. Complete an authenticated browser smoke test for signup, onboarding, tenant isolation, and the empty knowledge screens.
2. Run the local Supabase reset and pgTAP suites after Docker or Podman becomes available, then compare regenerated types with the hosted snapshot.
3. Write the product and measurement specification for the first launch category.
4. Define activation, retention, revenue, cost, and contribution-margin events, then create the first evaluation set.
5. Plan controlled Phase 3 ingestion using only authorized sources and explicit rights review.

## Known decisions

- Use a modular monolith initially, implemented with Next.js App Router.
- Use one Growth Orchestrator with typed specialist modules later.
- Treat PostgreSQL as the authoritative operational store.
- Keep private business evidence tenant-isolated through `tenant_id`, RLS, and server-side authorization.
- Use roles `owner`, `admin`, `editor`, and `viewer`; membership writes are default-deny.
- Use Inngest for the initial durable-job foundation.
- Phase 2 must not search, browse, scrape, or ingest marketing knowledge.
- Separate building the knowledge infrastructure from populating the Professional Marketing Core.
- Treat prices, timelines, margins, and competitor descriptions as planning hypotheses until verified.
- Validate measurement and memory before dashboard breadth.
- Keep production knowledge tables empty until the authenticated review/source-handling flow is smoke-tested and a controlled Phase 3 ingestion plan is approved.

## Next review trigger

Update this file when local database parity passes, the first launch category is chosen, controlled Phase 3 ingestion begins, or a major architecture assumption is replaced by evidence.
