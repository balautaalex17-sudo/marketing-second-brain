# Project State

**Last updated:** 2026-08-20  
**Project stage:** Phase 2 memory and knowledge foundation
**Implementation status:** Hosted development schema is live; Phase 1 database checks passed and the corrected Phase 2 suite needs one clean rerun
**Current source of truth:** This documentation workspace

## Current position

The product vision, governed second-brain architecture, memory states, experiment model, initial technical direction, evaluation approach, privacy rules, and development sequence are documented. On 2026-08-20, the required documentation set, non-empty-file checks, and local Markdown links were verified by `scripts/check-docs.mjs`; Git was initialized with a Phase 0 baseline. Phase 1 now adds a Next.js modular monolith, strict TypeScript, lazy Supabase configuration, session-aware email/password auth with duplicate-submit protection, server-validated tenant onboarding, role checks, PostgreSQL migrations with RLS, audit infrastructure, structured logging, and an idempotent Inngest health check. Phase 2 adds an intentionally empty authoritative memory schema, provenance/rights registry, separate business facts and hypotheses, centralized state transitions, a full-text derived retrieval projection, typed server services, minimal protected management pages, and static/pgTAP contracts.

The local Supabase CLI is project-local, but Docker and Podman are absent on this machine. A new empty hosted development project named `Marketing Second Brain` now has the Phase 1, Phase 2, trigger-correction, and database-hardening migrations applied through the project-scoped Supabase MCP connection. All 18 public tables have RLS enabled and remain empty. The Phase 1 pgTAP suite passed all 21 live assertions. Two Phase 2 live runs exposed an invalid fixture shape and a shared-trigger record-field bug; both source defects are corrected, and a focused rolled-back smoke test passed the affected relationship and source-less-fact trigger paths. Under the project two-failure stop rule, the complete 57-assertion Phase 2 suite was not run a third time and still needs one clean rerun before it can be marked passed. Supabase-generated TypeScript types now replace the temporary handwritten snapshot. No marketing research, source ingestion, embeddings, external calls, AI calls, or production knowledge rows occurred during Phase 2.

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

1. Run the corrected 57-assertion Phase 2 pgTAP suite once in a fresh session, CI database, or local Docker stack.
2. Add the hosted project secret key directly to ignored `.env.local` only when server-side admin audit writes are needed; never paste it into chat or commit it.
3. Complete an authenticated browser smoke test for signup, onboarding, tenant isolation, and the empty knowledge screens.
4. Write the product and measurement specification for the first launch category.
5. Define activation, retention, revenue, cost, and contribution-margin events, then create the first evaluation set.

## Known decisions

- Use a modular monolith initially, implemented with Next.js App Router.
- Use one Growth Orchestrator with typed specialist modules.
- Treat PostgreSQL as the authoritative operational store; Phase 1 migration source is present.
- Keep private business evidence tenant-isolated through `tenant_id`, RLS, and server-side authorization.
- Use roles `owner`, `admin`, `editor`, and `viewer`; membership writes are default-deny.
- Use Inngest for the initial durable-job foundation.
- Treat prices, timelines, margins, and competitor descriptions as planning hypotheses until verified.
- Validate measurement and memory before dashboard breadth.
- Keep Phase 2 production knowledge tables empty until rights-aware manual source handling and database/RLS execution are verified.

## Next review trigger

Update this file when the corrected Phase 2 pgTAP suite passes cleanly, the first launch category is chosen, the Phase 2 schema is accepted, or any major assumption is replaced by evidence.
