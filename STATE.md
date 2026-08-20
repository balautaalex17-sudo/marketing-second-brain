# Project State

**Last updated:** 2026-08-20  
**Project stage:** Phase 0 workspace verification complete  
**Implementation status:** Phase 1 foundation not started  
**Current source of truth:** This documentation workspace

## Current position

The product vision, governed second-brain architecture, memory states, experiment model, initial technical direction, evaluation approach, privacy rules, and development sequence are documented. On 2026-08-20, the required documentation set, non-empty-file checks, and local Markdown links were verified by `scripts/check-docs.mjs`. Git was initialized and the Phase 0 baseline is recorded in the repository history. No dependencies, application code, databases, integrations, or external services have been initialized yet.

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

1. Scaffold the secure modular-monolith foundation: Next.js, Supabase Auth, tenancy, RLS, audit logging, and background-job wiring.
2. Run the local PostgreSQL/RLS suite once Docker and the local Supabase stack are available.
3. Write the product and measurement specification for the first launch category.
4. Define activation, retention, revenue, cost, and contribution-margin events.
5. Create the first evaluation set before building strategy generation.

## Known decisions

- Use a modular monolith initially.
- Use one Growth Orchestrator with typed specialist modules.
- Treat PostgreSQL as the future authoritative operational store.
- Keep private business evidence tenant-isolated.
- Treat prices, timelines, margins, and competitor descriptions as planning hypotheses until verified.
- Validate measurement and memory before dashboard breadth.

## Next review trigger

Update this file when the foundation implementation is verified, the first launch category is chosen, the first schema is accepted, or any major assumption is replaced by evidence.
