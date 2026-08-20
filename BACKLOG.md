# Backlog

Items are ordered within each section. Moving an item requires updating `STATE.md` when it changes the project’s actual stage or milestone.

## VERIFIED PHASE STATUS

Repository state verified against `main` on 2026-08-21.

- [x] **Phase 0 — Documentation workspace:** required project documentation, documentation checker, Git initialization, and baseline commit are present.
- [x] **Phase 1 — Secure application foundation implementation:** Next.js modular monolith, strict TypeScript, Supabase auth foundation, tenancy/roles, RLS policy source, audit/logging infrastructure, Inngest wiring, tests, and runbooks are present.
- [ ] **Phase 1 — Local database/RLS execution:** still pending because the documented environment did not have Docker or Podman available. Do not mark this complete until `db:start`, `db:reset`, and `db:test` execute successfully.
- [ ] **Phase 2 — Empty Second-Brain memory and knowledge infrastructure:** not implemented on `main`. No Phase 2 migration or Phase 2 implementation document is present.

Phase 2 is **structure-only**. It must not browse for marketing sources, scrape content, ingest courses or YouTube transcripts, call research APIs, generate professional claims with an LLM, or populate production knowledge tables with invented marketing knowledge.

## NOW

### Completed workspace checkpoint

- [x] Verify all required documentation, non-empty files, and local Markdown links with `scripts/check-docs.mjs`.
- [x] Initialize Git and record the Phase 0 documentation baseline.

### Phase 1: secure application foundation

- [x] Scaffold the Next.js modular monolith with strict TypeScript.
- [x] Add Supabase Auth routes, tenancy, roles, RLS policy source, and a 21-assertion isolation-test suite pending Docker execution.
- [x] Add safe audit logging for browser/authenticated clients, structured application logging, and an idempotent Inngest health-job wire-up with terminal failure logging.
- [x] Document local Supabase setup and execute every check available without Docker.
- [ ] Run `npm run db:start`, `npm run db:reset`, and `npm run db:test` after Docker or Podman is available.
- [ ] Regenerate Supabase TypeScript types from the verified local schema after the database tests run.

### Phase 2: empty memory and knowledge foundation

- [ ] Create enums/constraints for memory state, scope, memory type, review status, evidence relationship, evidence quality, source type, and rights status.
- [ ] Create source and source-version tables without ingesting source content automatically.
- [ ] Create claims, claim evidence, and claim relationship/contradiction tables.
- [ ] Create structured playbook and playbook-step tables; leave production playbooks empty.
- [ ] Create the minimal private business-memory foundation: businesses, facts, hypotheses, decision records, and lessons.
- [ ] Implement the normalized `memory_records` retrieval projection using PostgreSQL full-text search only.
- [ ] Implement audited memory-state transitions and prevent arbitrary promotion.
- [ ] Extend tenant isolation and RLS across all new private knowledge and business-memory tables.
- [ ] Implement typed server-side CRUD/review services with provenance and audit integration.
- [ ] Build the deterministic Context Builder using only records already stored in the database.
- [ ] Add minimal manual management interfaces and explicit empty states.
- [ ] Add unit, integration, RLS, transition, retrieval, and production-emptiness tests.
- [ ] Create `docs/18_PHASE_2_MEMORY_FOUNDATION.md` and `docs/19_CONTEXT_BUILDER.md` and update `docs/INDEX.md`.
- [ ] Verify a clean migration leaves production sources, claims, playbooks, and lessons empty.
- [ ] Verify Phase 2 contains no source research, external marketing ingestion, or AI-generated knowledge population.

## NEXT

### Phase 3: controlled Professional Marketing Core ingestion

Begin only after Phase 2 passes its security, state-transition, retrieval, and emptiness tests.

- [ ] Define the authorized-source ingestion workflow separately from Phase 2 infrastructure.
- [ ] Define rights/licensing review before content enters the knowledge system.
- [ ] Define claim extraction and human/expert review workflows.
- [ ] Define evidence-quality and confidence rubrics.
- [ ] Author/review the first professional playbooks only from authorized material.
- [ ] Create Marketing License Exam scenarios and a generic-LLM baseline.

### Private Product Brain after the knowledge foundation

- [ ] Add authorized website ingestion.
- [ ] Build fact, user-confirmed fact, hypothesis, unknown, and preference review flows.
- [ ] Create persistent private business memory.
- [ ] Require user review for consequential inferred facts.
- [ ] Test cross-tenant isolation and deletion behavior.

### Experiment and learning loop

- [ ] Build the immutable Experiment Ledger.
- [ ] Support manual cost and outcome entry.
- [ ] Generate contextual lesson candidates without automatic promotion.
- [ ] Recommend the next falsifiable experiment.
- [ ] Replay the complete belief-to-outcome-to-memory flow on held-out cases.

## LATER

- [ ] Define canonical activation, retention, revenue, cost, and contribution-margin events for the first validated launch category.
- [ ] Build the strategy and bottleneck-diagnosis engine.
- [ ] Add the creative and campaign engine.
- [ ] Integrate one paid channel and one organic channel.
- [ ] Add account-specific performance policies and contextual bandits.
- [ ] Pilot permissioned cross-account intelligence.
- [ ] Add controlled autonomy, canaries, and automatic rollback.
- [ ] Expand channel and industry breadth only after closed-loop validation.

## RESEARCH

These are future product-research tasks, not Phase 2 implementation tasks.

- [ ] Compare candidate launch categories by measurable demand, cycle length, data access, and founder distribution advantage.
- [ ] Select the first paid platform and first organic platform.
- [ ] Design attribution and incrementality standards for low-volume businesses.
- [ ] Define minimum data thresholds for personalization and lesson promotion.
- [ ] Validate professional source licenses and estimate expert-review cost.
- [ ] Benchmark AI-only, human-assisted, and fixed-playbook performance.
- [ ] Verify current competitor capabilities before using comparisons externally.
- [ ] Design customer acquisition for Marketing Second Brain itself.

## BLOCKED

- Phase 1 local database/RLS execution: blocked until Docker or Podman is available.
- Cross-account learning policy: blocked until the consent model, privacy review, and minimum aggregation threshold are approved.
- Autonomous ad-spend increases: blocked until spend governors, approval levels, audit logs, and rollback behavior are implemented and tested.
- Public self-improving claim: blocked until a complete documented cycle improves a subsequent decision against a fixed baseline.
