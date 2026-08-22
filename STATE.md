# Project State

**Last updated:** 2026-08-22
**Project stage:** Phase 3 v0.1 plus Lane A and Lane B v0.2 candidates are integrated on `main`; controlled import and release remain pending
**Implementation status:** Phase 0 verified; Phase 1 passed 21/21 hosted database checks; Phase 2 passed 57/57 hosted database checks; Phase 3, Lane A, and Lane B offline validation passed; local Docker parity remains pending
**Current source of truth:** This documentation workspace and verified `main` repository state

## Current position

The product vision, governed second-brain architecture, memory states, experiment model, technical direction, evaluation approach, privacy rules, and development sequence are documented. The required documentation workspace was verified and committed in Phase 0.

Phase 1 includes a Next.js modular monolith, strict TypeScript, lazy Supabase configuration, email/password authentication, tenant onboarding, role checks, PostgreSQL migration source with RLS, audit infrastructure, structured logging, Inngest wiring, unit/smoke tests, and implementation/local-development runbooks. Its hosted pgTAP suite passed 21/21 assertions.

Phase 2 adds an intentionally empty authoritative memory schema, provenance/rights registry, separate business facts and hypotheses, centralized state transitions, deterministic PostgreSQL full-text Context Builder retrieval, typed server services, protected management pages, and static/pgTAP contracts. The empty hosted `Marketing Second Brain` project has the five Phase 2-era migrations applied, all 18 public tables have RLS enabled, and its final Phase 2 suite passed 57/57 assertions using rolled-back fictional fixtures. A sixth current migration adds the Phase 3 source-rights controls.

The local Supabase CLI is project-local, but Docker and Podman remain unavailable on this machine. Therefore `npm run db:start`, `npm run db:reset`, and `npm run db:test` are still pending as local-parity checks even though the equivalent hosted security suites passed. Supabase-generated TypeScript types from the hosted schema replace the earlier handwritten snapshot.

Phase 2 is deliberately **structure-only**. It did not browse for marketing sources, scrape content, ingest courses or YouTube transcripts, call research APIs, generate professional knowledge with an LLM, or populate production knowledge tables with invented content.

Phase 3 adds a structurally validated public-source control candidate, not substantive professional marketing knowledge. Hosted rights migrations `20260821182816` and `20260821204125` are applied; parent-run compact safeguards passed 8/8, then the full 10-assertion Phase 3 pgTAP assertion body ran through a temporary result-capture wrapper in one rollback-only transaction with 10 `ok`, 0 `not ok`, and no failures. Post-apply checks confirmed all eight permission-column grants to `authenticated`, a non-client-callable trigger function, and 0 corpus rows. Post-DDL advisors found 0 Phase-3-specific security/performance findings; 10 pre-existing security warnings remain. Local Docker parity is still pending. The frozen bundle contains 63 sources, 63 narrow source-supported source-description claims, 63 `UNVERIFIED` model-derived procedural hypotheses, 126 locator-complete evidence rows, 22 unsourced model-derived candidate qualifications, ten `UNVERIFIED` candidate playbooks, ten anti-playbooks, ten incomplete public case records, and 50 held-out scenarios. Source-supported claim exact-locator coverage is 100%; all-claim source-support coverage is 50%. It has not been imported. No claim is approved, no external expert or rights/legal reviewer is recorded, no release owner has approved it, and generic-versus-structured or live Context Builder evaluation has not executed. High-impact challenge queue coverage is 100%, while completed traceable challenge-search coverage is 0%.

Lane A `v0.2.0-candidate.1` adds the accepted A0-A13 official-platform packs, cross-platform normalization, procedural candidate playbooks, anti-playbooks, 104 held-out scenario variants, and 26 retrieval tests. Its aggregate candidate hash is `c288d48c...24c59`. Lane B `v0.2.0-candidate.1` adds 29 academic sources, 55 claims, 61 evidence records, 37 relationships, 28 counterevidence records, 27 scenarios, and 10 retrieval tests. Both lanes are merged into `main` and pass their deterministic offline gates. This structural integration does not authorize production import or release; cross-lane semantic reconciliation, scholarly correction/retraction confirmation where noted, qualified human review, model and live retrieval evaluation, and release-owner approval remain open.

## Verified phase status

- **Phase 0 — Documentation workspace:** COMPLETE.
- **Phase 1 — Secure application foundation:** COMPLETE; hosted database/RLS suite passed 21/21.
- **Phase 1 — Local database/RLS parity:** PENDING until Docker or Podman is available.
- **Phase 2 — Empty Second-Brain memory and knowledge infrastructure:** COMPLETE; hosted memory/RLS suite passed 57/57 and production knowledge remains empty.
- **Phase 3 — Marketing Core v0.1 Candidate:** PARTIAL/CANDIDATE; offline bundle/workbook validate, both hosted rights migrations are applied, and the parent-run hosted pgTAP assertion body passed 10/10 through a rollback-only result-capture wrapper. Corpus import, retrieval, qualified reviews, baseline evaluation, completed challenge searches, local Docker parity, and release-owner approval remain open.
- **Lane A — Official-platform v0.2 Candidate:** CANDIDATE; A0-A13 validation, 362-test integrated suite, and production build pass. Human, live-model, database retrieval, import, shadow, canary, and release-owner gates remain open.
- **Lane B — Marketing-science v0.2 Candidate:** CANDIDATE; deterministic validation and focused tests pass. Human review, scholarly correction/retraction confirmation, cross-lane evaluation, and authorized live retrieval remain open.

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
- Candidate lane coverage is still absent in C through F, and Lane B academic landing pages still need scholarly correction/retraction confirmation.
- The rights trigger blocks writes that already carry expired elevated permissions. The runtime helper can deny expired use but is not yet wired into future reuse pipelines; automatic post-expiry cleanup/revalidation is still an operational control to design.
- Scope could expand into channel breadth before the learning loop works.

## Immediate next actions

1. Complete an authenticated browser smoke test for signup, onboarding, tenant isolation, and the empty knowledge screens.
2. Run the local Supabase reset and pgTAP suites after Docker or Podman becomes available, then compare regenerated types with the hosted snapshot.
3. Write the product and measurement specification for the first launch category.
4. Define activation, retention, revenue, cost, and contribution-margin events, then create the first evaluation set.
5. Run and record local Docker parity for the applied Phase 3 rights migrations before any authorized import.
6. Obtain rights/legal, domain-expert, and release-owner review of the frozen Phase 3 candidate before any authorized import.
7. Run and record traceable challenge searches before treating high-impact challenge work as complete.
8. Execute the generic-versus-structured evaluation and live Context Builder/database tests after import is authorized.
9. Reconcile Lane A platform mechanics with Lane B causal and uncertainty guardrails, then freeze a separate cross-lane candidate manifest without changing either lane's accepted hash.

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
- Treat `Marketing Core v0.1 Candidate` as reference-only and unreleased until its recorded blockers are resolved against a frozen manifest.
- Treat merging Lane A and Lane B candidates into `main` as source-control integration only, not production import, approval, or release.

## Next review trigger

Update this file when cross-lane reconciliation produces a frozen candidate, any candidate is authorized for import, one of its review or evaluation blockers resolves, local database parity passes, or a major architecture assumption is replaced by evidence.
