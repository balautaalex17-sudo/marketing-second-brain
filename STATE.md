# Project State

**Last updated:** 2026-08-21  
**Project stage:** Phase 1 secure application foundation complete in code; Phase 2 not yet implemented  
**Implementation status:** Phase 0 verified; Phase 1 implemented with local database/RLS execution still blocked by missing Docker/Podman; Phase 2 pending  
**Current source of truth:** This documentation workspace and verified `main` repository state

## Current position

The product vision, governed second-brain architecture, memory states, experiment model, technical direction, evaluation approach, privacy rules, and development sequence are documented. The required documentation workspace was verified and committed in Phase 0.

Phase 1 is present on `main` and includes a Next.js modular monolith, strict TypeScript, lazy Supabase configuration, email/password authentication, tenant onboarding, role checks, PostgreSQL migration source with RLS, audit infrastructure, structured logging, Inngest wiring, unit/smoke tests, a 21-assertion pgTAP RLS test source, and implementation/local-development runbooks.

The repository documents that local Supabase execution was blocked because Docker and Podman were unavailable. Therefore `npm run db:start`, `npm run db:reset`, and `npm run db:test` must not be treated as passed until they are actually executed. The checked-in database TypeScript types remain temporary until they are regenerated from a verified local schema.

Phase 2 has **not** been implemented on `main`. The repository currently contains only the Phase 1 migration and does not contain `docs/18_PHASE_2_MEMORY_FOUNDATION.md` or a Phase 2 memory migration. The Phase 2 checklist is tracked in `BACKLOG.md`.

Phase 2 is deliberately **structure-only**: it will build the empty source/claim/playbook/business-memory/state-transition/retrieval infrastructure without browsing for marketing sources, scraping content, ingesting courses or YouTube transcripts, calling research APIs, generating professional knowledge with an LLM, or populating production knowledge tables with invented content.

## Verified phase status

- **Phase 0 — Documentation workspace:** COMPLETE.
- **Phase 1 — Secure application foundation implementation:** COMPLETE IN CODE.
- **Phase 1 — Local database/RLS execution:** BLOCKED until Docker or Podman is available.
- **Phase 2 — Empty Second-Brain memory and knowledge infrastructure:** NOT STARTED / NOT IMPLEMENTED on `main`.

## First engineering milestone

The next implementation milestone is to deliver the empty, authoritative memory and knowledge foundation containing:

1. source and rights metadata;
2. claims, evidence, contradictions, and structured playbooks;
3. private business facts and hypotheses kept structurally separate;
4. auditable memory-state transitions;
5. deterministic tenant-safe Context Builder retrieval;
6. tests proving isolation, legal transitions, provenance, and an empty production knowledge state.

No external marketing source ingestion belongs in this milestone.

## Current major risks

- Phase 1 database/RLS source has not yet been executed locally against Supabase because Docker/Podman was unavailable.
- Attribution requirements are not yet specified at event level.
- There is no evidence yet that this automation outperforms a human-assisted baseline.
- Cross-account consent, anonymization, and minimum sample rules remain design questions.
- Licensed professional knowledge and expert-review budgets are not defined.
- Scope could expand into channel breadth before the learning loop works.

## Immediate next actions

1. Install/start Docker or Podman, then run `npm run db:start`, `npm run db:reset`, and `npm run db:test`.
2. Regenerate Supabase TypeScript types from the verified local schema.
3. Implement Phase 2 exactly as the empty memory/knowledge infrastructure described in `BACKLOG.md`.
4. Keep production source, claim, playbook, and lesson tables empty after clean migration.
5. Add Phase 2 RLS, memory-transition, deterministic retrieval, provenance, and production-emptiness tests.
6. Only after Phase 2 passes should a separate controlled phase populate the Professional Marketing Core from authorized sources.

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

## Next review trigger

Update this file when local database verification passes, Phase 2 lands on `main`, or a major architecture assumption is replaced by evidence.
