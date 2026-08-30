# Project State

**Last updated:** 2026-08-30
**Project stage:** Product Brain Candidate.6 and Measurement M1 retain authorized nonproduction staging verification; M2, Decision Context, Growth Diagnostician, Experiment Ledger persistence, Track H, connector hardening, launch/review packs, observability, advisor remediation, and the Professional benchmark are local source/offline candidates
**Implementation status:** Candidate.6, lifecycle, and M1 are committed only to nonproduction staging. Their hosted database suites, generated types, authenticated browser/Inngest/export/erasure smoke, and the earlier scoped repository gate passed. The final local combined source gate now passes 63 Vitest files and 705 tests, all explicit Node suites, candidate validators, and the production build. Production and consequential actions remain disabled
**Current source of truth:** Remote `main` at `eb834346d176525f21293aa03ca83c2e24ac0fef`, plus the explicitly identified local integration candidate described here

## Current position

The product vision, governed second-brain architecture, memory states, experiment model, technical direction, evaluation approach, privacy rules, and development sequence are documented. The required documentation workspace was verified and committed in Phase 0.

Phase 1 includes a Next.js modular monolith, strict TypeScript, lazy Supabase configuration, email/password authentication, tenant onboarding, role checks, PostgreSQL migration source with RLS, audit infrastructure, structured logging, Inngest wiring, unit/smoke tests, and implementation/local-development runbooks. Its hosted pgTAP suite passed 21/21 assertions.

Phase 2 adds an intentionally empty authoritative memory schema, provenance/rights registry, separate business facts and hypotheses, centralized state transitions, deterministic PostgreSQL full-text Context Builder retrieval, typed server services, protected management pages, and static/pgTAP contracts. The empty hosted `Marketing Second Brain` project has the five Phase 2-era migrations applied, all 18 public tables have RLS enabled, and its final Phase 2 suite passed 57/57 assertions using rolled-back fictional fixtures. A sixth current migration adds the Phase 3 source-rights controls.

The local Supabase CLI is project-local, but Docker and Podman remain unavailable on this machine. Therefore `npm run db:start`, `npm run db:reset`, and `npm run db:test` are still pending as local-parity checks even though the equivalent hosted security suites passed. Supabase-generated TypeScript types from the hosted schema replace the earlier handwritten snapshot.

Phase 2 is deliberately **structure-only**. It did not browse for marketing sources, scrape content, ingest courses or YouTube transcripts, call research APIs, generate professional knowledge with an LLM, or populate production knowledge tables with invented content.

Phase 3 adds a structurally validated public-source control candidate, not substantive professional marketing knowledge. Hosted rights migrations `20260821182816` and `20260821204125` are applied; parent-run compact safeguards passed 8/8, then the full 10-assertion Phase 3 pgTAP assertion body ran through a temporary result-capture wrapper in one rollback-only transaction with 10 `ok`, 0 `not ok`, and no failures. Post-apply checks confirmed all eight permission-column grants to `authenticated`, a non-client-callable trigger function, and 0 corpus rows. Post-DDL advisors found 0 Phase-3-specific security/performance findings; 10 pre-existing security warnings remain. Local Docker parity is still pending. The frozen bundle contains 63 sources, 63 narrow source-supported source-description claims, 63 `UNVERIFIED` model-derived procedural hypotheses, 126 locator-complete evidence rows, 22 unsourced model-derived candidate qualifications, ten `UNVERIFIED` candidate playbooks, ten anti-playbooks, ten incomplete public case records, and 50 held-out scenarios. Source-supported claim exact-locator coverage is 100%; all-claim source-support coverage is 50%. It has not been imported. No claim is approved, no external expert or rights/legal reviewer is recorded, no release owner has approved it, and generic-versus-structured or live Context Builder evaluation has not executed. High-impact challenge queue coverage is 100%, while completed traceable challenge-search coverage is 0%.

Lane A `v0.2.0-candidate.1` supplies accepted A0-A13 official-platform mechanics. Lane B supplies marketing science; C effectiveness cases; D practitioner and tacit knowledge; E durable frameworks; F current creative intelligence; G CRO and customer research; and I open-media discovery. Their exact frozen content hashes and source commits are pinned in `data/marketing-core-v0.3-candidate/input_registry.json` and reproduce without frozen-data changes.

`Marketing Core v0.3.0-candidate.1` is the first unified synthesis across those eight lanes. It contains 949 canonical nodes, seven stable semantic-duplicate clusters, 412 typed cross-lane relationships, 16 preserved contradictions, 20 problem routes, 12 diagnostic procedures, 15 operational candidate playbooks, 25 anti-playbooks, 89 cross-lane scenarios, 36 retrieval tests, and seven risk-based human review queues. The independent review returned `FIX_FIRST`; all four release blockers were corrected and 14 focused negative-fixture tests pass, producing `SHIP_AFTER_FIX_FIRST` with release-engineering disposition `SHIP`. No unsupported evidence promotions remain. Model and live Context Builder evaluation are truthfully `NOT_EXECUTED`, production import is not authorized, and Lane J is not started because it requires first-party business experiments. Lane H now exists as an offline Product extraction benchmark, but its weak results are evidence against production-readiness rather than proof of extraction quality.

Private Product Brain Candidate.4 remains immutable historical state. Candidate.5 connects the contract to authenticated PostgreSQL and UI boundaries with tenant-bound business membership, business-role authority, asynchronous 1-25 page website runs, truthful unverified/reference-only provenance, separate candidate review and fact promotion, one server-authorized multi-problem route plan, gated Professional relationships, and deterministic context hashes. Candidate.5 is now part of the committed nonproduction Candidate.6 staging chain. Its historical pgTAP must run at the Candidate.5 migration boundary because Candidate.6 intentionally removes and tightens legacy interfaces; CI records that boundary explicitly.

Candidate.6 is a forward-only hardening layer. It moves legacy retrieval into a non-exposed schema, minimizes route tickets to hashes, requires current successful page/source lineage for facts, serializes fact replays and final-owner changes, and retires changed canonical pages only after their replacement is saved. Website work uses expiring database leases and persisted page plans; related-only Professional claims carry independently gated evidence/rights without reversing stored edges or duplicating full relationship payloads. Candidate.6 and lifecycle are committed to authorized nonproduction staging. Hosted pgTAP passes 66/66 and 22/22; regenerated types, authenticated onboarding/business creation, Inngest ingestion, three staged candidates, raw-HTML-free export, governed erasure, and complete cleanup pass. The smoke fixed one `RETURNING`/RLS membership-order bug and one PostgreSQL timezone-offset parser bug.

No local or remote Git tag exists as of 2026-08-30. Candidate identifiers such as `v0.1.1-candidate.6`, `v0.3.0-candidate.1`, `v0.3.1-candidate.1`, and `MEASUREMENT_M1_PERSISTENCE_CANDIDATE_1` are source-candidate names, not Git releases or production approvals.

The Step 1 adversarial audit froze `Marketing Core v0.3.1-candidate.1` as a control overlay rather than rewriting any lane or v0.3 evidence. It pins frozen v0.3 hash `42c8c47d…8a142addd8` and its own executable control hash; adds authoritative multi-problem route plans, canonical evidence eligibility, typed measurement/economic gates, fail-closed action authority, and an untrusted-content boundary; and passes 103/103 hardened tests, including 89/89 existing scenario lane-reachability checks and a 12/12 hidden deterministic benchmark. Six HIGH and one MEDIUM architecture flaws were accepted and fixed. Generic-model, raw-RAG, live Context Builder, tenant/RLS, human, rights/legal, import, and release evaluations remain open.

Measurement M0 adds an isolated TypeScript contract foundation under `lib/measurement`. It keeps behavioral observations and financial entries separate; preserves append-only corrections, refunds, and supersessions; uses business-specific versioned definitions and identity resolution; represents attribution as separate non-causal claims; applies deterministic affected-use quality gates; and creates SHA-256-pinned immutable snapshots. It includes only manual offline adapters, synthetic fixtures, pure validators, and unit evaluation tests. It does not add persistence, RLS changes, live connectors, production ingestion, diagnosis, Experiment Ledger integration, or action authority.

Measurement M1 adds 14 tenant/business-scoped RLS tables, governed manual import, definitions,
quality evidence, attribution claims, and immutable normalized snapshots. Its exact migration is
committed only to nonproduction staging, 123/123 hosted pgTAP passes, generated types are current,
and all Measurement tables are empty after verification. M2 manual-import authority/read access
passes 15/15 only in a rollback overlay and is not deployed. Decision Context now owns concrete
authenticated read-only Product/Professional readers and an exact PostgreSQL Measurement hash-reader
contract; Growth Diagnostician consumes that evidence bundle as an advisory, action-disabled source
candidate. Their migration 009, live RLS/hash RPC, authenticated staging, and customer evidence have
not executed. Experiment Ledger PostgreSQL/RLS persistence is integrated as an accepted source
candidate after focused offline tests and repeated independent review. Its 136-assertion pgTAP source
and two-session concurrency harness have not executed. Connectors, launch/review packs,
observability, and both benchmarks remain source/offline evidence only.

## Verified phase status

- **Phase 0 — Documentation workspace:** COMPLETE.
- **Phase 1 — Secure application foundation:** COMPLETE; hosted database/RLS suite passed 21/21.
- **Phase 1 — Local database/RLS parity:** PENDING until Docker or Podman is available.
- **Phase 2 — Empty Second-Brain memory and knowledge infrastructure:** COMPLETE; hosted memory/RLS suite passed 57/57 and production knowledge remains empty.
- **Phase 3 — Marketing Core v0.1 Candidate:** PARTIAL/CANDIDATE; offline bundle/workbook validate, both hosted rights migrations are applied, and the parent-run hosted pgTAP assertion body passed 10/10 through a rollback-only result-capture wrapper. Corpus import, retrieval, qualified reviews, baseline evaluation, completed challenge searches, local Docker parity, and release-owner approval remain open.
- **Lane A — Official-platform v0.2 Candidate:** CANDIDATE; A0-A13 validation, 362-test integrated suite, and production build pass. Human, live-model, database retrieval, import, shadow, canary, and release-owner gates remain open.
- **Lane B — Marketing-science v0.2 Candidate:** CANDIDATE; deterministic validation and focused tests pass. Human review, scholarly correction/retraction confirmation, cross-lane evaluation, and authorized live retrieval remain open.
- **Lanes C, D, E, F, G, and I — v0.2 Candidates:** CANDIDATE; frozen manifests and deterministic validators reproduce after clean source-control integration.
- **Marketing Core v0.3 unified synthesis:** CANDIDATE; all frozen inputs and references validate, 14/14 synthesis negative fixtures pass, and the review disposition is `SHIP_AFTER_FIX_FIRST`. Human, rights/legal, model, live retrieval, import, and release-owner gates remain open.
- **Private Product Brain v0.1.1 Candidate.6:** NONPRODUCTION STAGING VERIFIED, NOT PRODUCTION APPROVED; hosted pgTAP, generated types, the final local combined source gate, authenticated browser/Inngest ingestion, export, erasure, and cleanup pass. GitHub CI execution, branch protection, human/legal/release gates, and live integration remain open.
- **Marketing Core v0.3.1 hardened control overlay:** CANDIDATE; 103/103 deterministic audit regressions pass and frozen inputs are unchanged. Consequential action authority is not configured, so it is not action-capable or approved for production.
- **Measurement M0/M1:** M0 CONTRACT COMPLETE; M1 NONPRODUCTION STAGING VERIFIED. The historical integrated gate at that boundary passed 55 files and 586 tests; the final local integration gate passes 63 Vitest files and 705 tests. M1 hosted pgTAP passes 123/123. M2 and all live connectors remain undeployed.
- **Decision Context and Growth Diagnostician:** SOURCE CANDIDATES ONLY; concrete authenticated read-only adapters, exact financial hash handling, and the shared evidence-bundle integration exist and pass offline tests. Migration 009, live RLS/hash RPC, authenticated staging, model/customer evidence, and action authority remain open.
- **Experiment Ledger:** PERSISTENCE SOURCE CANDIDATE ACCEPTED; a six-table PostgreSQL/RLS/RPC design, service adapter, 58 focused offline tests, exact-shape payload validation, typed JSON authorization booleans, business-first locking, 136-assertion pgTAP source, and a two-session concurrency harness are integrated locally. Database, pgTAP, concurrency, generated-type, browser, and staging execution are unexecuted. Actions and spend remain disabled.
- **Connector conformance:** SYNTHETIC HARNESS ONLY; the hardened credential-reference grammar and focused negative cases pass, alongside 72 provider/case executions. No network or live-provider claim is supported.
- **Product extraction Track H:** OFFLINE BENCHMARK EXECUTED; fact precision is 0.3404, recall is 0.5161, injection recall is 0, and contradiction recall is 0. These reproduced weaknesses are not production extraction proof.
- **Professional Brain benchmark:** DETERMINISTIC RETRIEVAL ONLY; 23/40 query probes match. Guardrailed critical recall is 13.43%, model comparisons are `NOT_EXECUTED`, and no superiority claim is supported.
- **Launch, human review, and observability:** the first-launch pack is `DRAFT_OPEN_DECISIONS`; the review pack is `OPEN_UNSIGNED` with `HOLD_NO_PRODUCTION_RELEASE`; observability is a source candidate that is not wired to a provider, persistence, dashboard, or alerts.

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
- GitHub `main` does not yet have the required offline and database checks enforced through branch protection. This environment has no `gh` executable and no `GH_TOKEN` or `GITHUB_TOKEN`, so current protection could not be re-inspected or strengthened here.
- The corrected historical-boundary database CI sequence has not yet completed its first real GitHub run.
- The advisor source candidate hardens 22 function configurations and adds 16 evidence-backed indexes. All 51 generic authenticated `SECURITY DEFINER` warnings are explicitly retained/deferred, and 37 of the original 53 foreign-key index notices remain deferred. Live reset, pgTAP, and advisor reruns are unexecuted, so predicted counts are not a live pass.
- Decision Context, Growth, and Ledger are integrated only as offline source candidates. Database execution, live providers/models/customers, and closed-loop outcome evidence remain open.
- Track H exposes weak static extraction, including zero prompt-injection and contradiction recall. It does not test authenticated Inngest, browser rendering, persistence/RLS, redirects, or live network behavior.
- Attribution requirements are not yet specified at event level.
- Measurement M0 does not prove database enforcement or real provider retry, drift, latency, reconciliation, and source-health behavior.
- There is no evidence yet that this automation outperforms a human-assisted baseline.
- The hardened overlay proves deterministic fail-closed controls, not model reasoning, live retrieval recall, citation correctness, or real economic performance.
- Cross-account consent, anonymization, and minimum sample rules remain design questions.
- Licensed professional knowledge and expert-review budgets are not defined.
- Qualified expert and rights/legal review remains incomplete across the unified candidate, and Lane B academic landing pages still need the recorded scholarly correction/retraction confirmation.
- The rights trigger blocks writes that already carry expired elevated permissions. The runtime helper can deny expired use but is not yet wired into future reuse pipelines; automatic post-expiry cleanup/revalidation is still an operational control to design.
- Scope could expand into channel breadth before the learning loop works.

## Immediate next actions

1. Run the corrected GitHub `offline` and `database` jobs on the next pull request without bypassing Candidate.4, Candidate.5/enum, M1, or final-source migration boundaries.
2. Have a repository administrator follow `reports/repository/CI_GOVERNANCE_2026-08-30.md` to preserve any stronger existing settings while requiring pull requests, current branches, and both GitHub checks and blocking force pushes and deletion.
3. Select the first launch category, name its data owner, and approve business-specific activation, retention, revenue, included-cost, and contribution-margin definitions against Measurement M0.
4. Review the Measurement M0 quality policy and decide which incompleteness or conflict conditions block each downstream use.
5. Run and record local Docker parity for the applied Phase 3 rights migrations before any authorized import.
6. Obtain rights/legal, domain-expert, and release-owner review of the frozen Phase 3 candidate before any authorized import.
7. Run and record traceable challenge searches before treating high-impact challenge work as complete.
8. Execute the generic-versus-structured evaluation and live Context Builder/database tests after import is authorized.
9. Execute the seven risk-based human review queues against the exact v0.3 manifest, then run authorized model and live Context Builder evaluation before any import decision.
10. Separately authorize and execute the advisor, M2, migration 009, Ledger migration `20260830230000`, live connector/model, and authenticated staging/database gates before promoting any source candidate.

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
- Treat the unified Marketing Core v0.3 synthesis as a frozen source-control candidate: typed evidence, cluster reconciliation, and passing validators do not replace human review, first-party proof, import authorization, or production release.
- Treat Candidate.4 and Candidate.5 as immutable historical state and Candidate.6 as an internal-beta source-control candidate only. PostgreSQL, active memberships, the server route authority, RLS, and authenticated services remain authoritative; source validation does not equal deployment.
- Treat v0.3.1 as a separately frozen control candidate pinned to both v0.3 evidence and executable enforcement code; caller assertions cannot substitute for authoritative route/evidence/link/recheck indexes.
- Keep Measurement M0 provider-neutral and contract-only: separate behavioral and financial records, append linked corrections, fail affected uses closed, and pin immutable snapshots.
- Represent attribution as versioned derived claims linked to verified outcomes, never as outcome truth or causal incrementality.
- Treat Measurement M1 as a nonproduction staging candidate, not a production release. M2, the advisor migration, Decision Context, Growth Diagnostician, Experiment Ledger persistence, live connectors/models, and actions require separately approved execution and release milestones.
- Build decision evidence through authenticated server/database readers. Caller-supplied hashes can identify an immutable payload but cannot grant tenant access, evidence eligibility, or action authority.

## Next review trigger

Update this file when any pending migration or pgTAP suite executes, a v0.3/v0.3.1 human or evaluation gate resolves, any candidate is authorized for import, a live connector/model/customer milestone is approved, local database parity passes, Lane J gains real first-party experiments, or a major architecture assumption is replaced by evidence.
