# Backlog

Items are ordered within each section. Moving an item requires updating `STATE.md` when it changes the project’s actual stage or milestone.

## CURRENT PAID-ADS CANARY READINESS CYCLE

Branch: `feat/paid-ads-canary-readiness`; verified remote main: `630b1f0ffba7c5ffdc27f33f27138e6e0a131740`.

- [x] Implement bounded package, approval, atomic reservation, paused creation, activation-last,
  exact monitor and stop contracts, with runtime disabled by default.
- [x] Reproduce and fix live creative drift, account-local spend coverage, invalid billing
  sentinels, partial Insights totals, and failure to stop on a Measurement-source exception.
- [x] Exercise local reset, current-boundary pgTAP, generated types, and focused source tests.
- [ ] Derive authoritative numeric Measurement health from persisted first-party observations.
- [ ] Compose the durable monitor worker, heartbeat enforcement, stop and alert dispatchers.
- [ ] Integrate an approved production secret vault and verify delivery, recovery, and on-call drills.
- [ ] Verify current hosted database security and concurrency, and release protection.
- [ ] Obtain independent Product/Professional labels and consented business evidence.
- [ ] Complete explicitly authorized Meta rehearsals before requesting approval for any spend.

## HISTORICAL READ-ONLY PRODUCTION CYCLE

Local integration branch `integrate/read-only-production-v3-20260903` is based on verified remote
`main` `952495b918d425c3363db937e42a7e02fb8ef0af`. It is not pushed, deployed, or
production-approved.

- [x] Harden Professional retrieval cycle v4 (runtime control v5) with boundary-aware decomposition, authoritative route roles,
  evidence eligibility, qualification/relationship/contradiction budgeting, and a machine-readable
  miss registry without changing frozen rubrics or evidence. Targets remain unmet: 51.99%
  Professional critical and 35.57% guardrailed critical recall; only 22/40 query probes match.
- [x] Execute realistic Product extraction v2 over all 120 controlled fixtures in Chromium with
  external networking disabled; retain the explicit template-coupled label limitation.
- [x] Bind server-only provider credentials, callbacks, cursors, pages, and refreshes to exact
  tenant/business/connection/account identity, with typed failure and quality-signal preservation.
- [x] Add deny-all direct-write policies for all six Experiment Ledger tables and expand the source
  pgTAP plan to 142 assertions.
- [x] Add 120-case Diagnosis v2, 130-case Planner v2, and exact selected-candidate-to-Ledger-draft
  identity verification.
- [x] Harden the closed loop with deep-frozen diagnosis input, fixed freshness ceilings, semantic
  Planner review validation, and an authoritative atomic evidence/diagnosis precondition for the
  DRAFT-only write. The production atomic adapter remains an external database task.
- [x] Add bounded persistent local observability and fixed dashboard/SLO projections.
- [x] Rerun the complete integrated repository gate after the Terra review fixes. The final run
  passed 76/76 Vitest files, 817/817 tests, explicit Node
  suites, documentation, formatting, lint, strict TypeScript, validators, and the 16-page production
  build.
- [x] Complete the reserved final Luna regression review. It found no HIGH/CRITICAL defect and two
  fixed MEDIUM gaps: unresolved/partially eligible retrieval overlays and legacy v0 default writing.
- [x] Complete the reserved Terra readiness review. It found no HIGH/CRITICAL source escape and
  returned `NEEDS_MORE_ENGINEERING`; its two reporting ambiguities were corrected.
- [ ] Apply the current migration and run pgTAP 142, RLS/runtime, generated-type, advisor, and
  two-session concurrency gates in an approved PostgreSQL environment.
- [ ] Execute authorized live provider, human-label, customer, production telemetry, and
  real-outcome evaluation.
- [ ] Create a separately authored held-out Product extraction corpus; keep its labels outside the
  fixture generator and freeze them before extractor evaluation.
- [ ] Improve Professional retrieval materially before any read-only customer pilot.
- [ ] Keep execution, spend, publishing, campaign mutation, result acceptance, and lesson promotion
  absent until separate capability, security, human, and release gates are approved.

## VERIFIED PHASE STATUS

Historical phase state was verified on `main` at `eb834346d176525f21293aa03ca83c2e24ac0fef`
on 2026-08-30. The current local cycle uses the newer `952495b` main baseline stated above.

The accepted tracks described below are integrated only on the current local integration branch.
Remote `main` is unchanged. No push, pull request, GitHub run, tag, production deployment, or branch
protection change occurred.

- [x] **Phase 0 — Documentation workspace:** required project documentation, documentation checker, Git initialization, and baseline commit are present.
- [x] **Phase 1 — Secure application foundation implementation:** Next.js modular monolith, strict TypeScript, Supabase auth foundation, tenancy/roles, RLS policy source, audit/logging infrastructure, Inngest wiring, tests, and runbooks are present.
- [x] **Phase 1 — Hosted database/RLS execution:** all 21 assertions passed against the empty hosted development project.
- [ ] **Phase 1 — Local database/RLS parity:** still pending because Docker or Podman is unavailable. Do not mark local parity complete until `db:start`, `db:reset`, and `db:test` execute successfully.
- [x] **Phase 2 — Empty Second-Brain memory and knowledge infrastructure:** implemented with five migrations, management routes, deterministic Context Builder retrieval, documentation, and 57/57 hosted pgTAP assertions passing.
- [x] **Phase 3 — Offline Marketing Core candidate:** prepared a 63-source, 126-claim reference-only bundle, deterministic validator, rights-control migration, workbook, and review documentation. This is not an authorized import or release.
- [x] **Lane A — Official-platform v0.2 candidate:** integrated A0-A13, deterministic validation, normalization, candidate playbooks, and offline evaluation artifacts into `main`. This is not an authorized import or release.
- [x] **Lane B — Marketing-science v0.2 candidate:** integrated 29 academic sources and their claim, evidence, counterevidence, scenario, retrieval-test, and review artifacts into `main`. This is not an authorized import or release.
- [x] **Lanes C, D, E, F, G, and I — v0.2 candidates:** integrated their frozen histories and reproduced every manifest without modifying frozen candidate data.
- [x] **Marketing Core v0.3 synthesis candidate:** reconciled eight lanes into traceable nodes, semantic clusters, relationships, contradictions, routing, diagnostics, playbooks, anti-playbooks, evaluation artifacts, and one consolidated human review queue. Deterministic and targeted review-remediation gates pass; production import remains unauthorized.
- [x] **Product extraction Track H:** executed the deterministic offline benchmark and recorded weak current results: 0.3404 fact precision, 0.5161 fact recall, and zero injection and contradiction recall. This is evaluation evidence, not production extraction proof.
- [x] **Decision Context and Growth Diagnostician source candidates:** integrated concrete authenticated read-only readers, exact financial hash handling, shared evidence-bundle consumption, and action-disabled offline verification. Live migration 009, RLS/hash RPC, staging, model, and customer evidence remain unchecked.
- [x] **Connector, launch/review, observability, advisor, and Professional benchmark source tracks:** integrated their source/offline artifacts without claiming live provider, model, human approval, advisor, telemetry, or production evidence.
- [x] **Experiment Ledger persistence source candidate:** integrated the reviewed six-table PostgreSQL/RLS/RPC design, service adapter, exact-shape validators, typed JSON authorization booleans, business-first locking, 58 focused offline tests, 136-assertion pgTAP source, and two-session concurrency harness. Database, pgTAP, and concurrency execution remain unclaimed.

Phase 2 is **structure-only**. It does not browse for marketing sources, scrape content, ingest courses or YouTube transcripts, call research APIs, generate professional claims with an LLM, or populate production knowledge tables with invented marketing knowledge.

## NOW

### Completed workspace checkpoint

- [x] Verify all required documentation, non-empty files, and local Markdown links with `scripts/check-docs.mjs`.
- [x] Initialize Git and record the Phase 0 documentation baseline.

### Phase 1: secure application foundation

- [x] Scaffold the Next.js modular monolith with strict TypeScript.
- [x] Add Supabase Auth routes, tenancy, roles, RLS policy source, and a 21-assertion isolation-test suite; all 21 passed against the empty hosted development project.
- [x] Add safe audit logging for browser/authenticated clients, structured application logging, and an idempotent Inngest health-job wire-up with terminal failure logging.
- [x] Document local Supabase setup and execute every check available without Docker.
- [ ] Run `npm run db:start`, `npm run db:reset`, and `npm run db:test` after Docker or Podman is available.
- [ ] Compare locally regenerated Supabase TypeScript types with the hosted-schema snapshot after local parity passes.

### Phase 2: empty memory and knowledge foundation

- [x] Create enums/constraints for memory state, scope, memory type, review status, evidence relationship, evidence quality, source type, and rights status.
- [x] Create source and source-version tables without ingesting source content automatically.
- [x] Create claims, claim evidence, and claim relationship/contradiction tables.
- [x] Create structured playbook and playbook-step tables; leave production playbooks empty.
- [x] Create the minimal private business-memory foundation: businesses, facts, hypotheses, decision records, and lessons.
- [x] Implement the normalized `memory_records` retrieval projection using PostgreSQL full-text search only.
- [x] Implement audited memory-state transitions and prevent arbitrary promotion.
- [x] Extend tenant isolation and RLS across all new private knowledge and business-memory tables.
- [x] Implement typed server-side CRUD/review services with provenance and audit integration.
- [x] Build the deterministic Context Builder using only records already stored in the database.
- [x] Add minimal manual management interfaces and explicit empty states.
- [x] Add unit, integration, RLS, transition, retrieval, and production-emptiness tests.
- [x] Create `docs/18_PHASE_2_MEMORY_FOUNDATION.md` and `docs/19_CONTEXT_BUILDER.md` and update `docs/INDEX.md`.
- [x] Verify the hosted schema leaves production sources, claims, playbooks, and lessons empty.
- [x] Verify Phase 2 contains no source research, external marketing ingestion, or AI-generated knowledge population.
- [x] Execute the corrected 57-assertion Phase 2 pgTAP suite against the empty hosted project with rollback-only fictional fixtures.

## NEXT

### Measurement M0 offline contract foundation

- [x] Define provider-neutral behavioral-event, financial-entry, identity, metric-definition, attribution-claim, watermark, financial-coverage, and snapshot contracts.
- [x] Add row-isolated manual JSON/CSV-shaped adapters without credentials or live provider coupling.
- [x] Add deterministic affected-use quality gates for duplicates, corrections, tenant scope, identity, definition approval, currency, cost coverage, attribution, and late data.
- [x] Add SHA-256-pinned immutable snapshots with revision/replacement lineage.
- [x] Add valid and adversarial synthetic fixtures with focused evaluation tests.
- [ ] Approve the first business-specific event and metric definitions with a named data owner.
- [ ] Propose Measurement persistence/RLS as a separate milestone; do not treat M0 completion as database proof.
- [ ] Validate the contracts against a later approved provider sandbox before any production connector claim.

### Phase 3: controlled Professional Marketing Core ingestion

Begin only after Phase 2 passes its security, state-transition, retrieval, and emptiness tests.

- [x] Define the candidate ingestion workflow, granular rights controls, extraction comparison, confidence, challenge, and frozen-manifest contracts.
- [x] Create candidate playbooks, anti-playbooks, 50 held-out scenarios, and offline retrieval-test specifications without claiming execution.
- [ ] Obtain qualified rights/legal and domain-expert review before any source import, embeddings, source-body retention, or approval.
- [ ] Execute the generic-versus-structured Marketing License Exam and live Context Builder/database retrieval after an authorized import.
- [ ] Authorize a release owner to approve or reject the exact frozen candidate manifest.

### v0.3 candidate synthesis and release gates

- [x] Freeze and integrate the separate Lane A and Lane B candidates without modifying the accepted v0.1 bundle or production knowledge tables.
- [x] Integrate frozen Lanes C, D, E, F, G, and I without modifying their accepted candidate data.
- [x] Reconcile platform mechanics, science, cases, procedures, frameworks, creative intelligence, customer research, and open-media discovery without unsafe promotion.
- [x] Freeze and validate a separate v0.3 manifest that pins all eight accepted lane hashes.
- [ ] Obtain qualified platform, marketing-science, rights/legal, and release-owner review.
- [ ] Execute authorized model, live Context Builder, leakage, shadow, and canary evaluations before any release decision.

### Private Product Brain after the knowledge foundation

- [x] Add Candidate.5 authorized website ingestion with asynchronous 1-25 page runs, one-page transport scope, unverified ownership, reference-only rights, retry/idempotency, and cancellation. Candidate.5 is preserved as historical state inside the verified Candidate.6 nonproduction staging chain.
- [x] Build fact, user-confirmed fact, hypothesis, unknown, preference, candidate-review, and separate fact-promotion flows.
- [x] Create persistent private business memory with tenant-bound business membership and canonical business roles.
- [x] Require user review and owner/admin authority before website evidence can become a fact; consequential action authority remains disabled.
- [x] Test cross-tenant, wrong-business, tenant-revocation, and business-member-revocation boundaries in rollback-only Candidate.5 pgTAP.
- [x] Add Candidate.6 private legacy retrieval, hash-only route tickets, current-lineage fact promotion, idempotent fact confirmation, changed-page supersession, and last-owner serialization.
- [x] Add Candidate.6 expiring worker leases, persisted bounded page plans, per-page resume, stable form request UUIDs, source-version provenance, related-only evidence/rights, direction preservation, and relationship budget deduplication.
- [x] Implement and verify Product Brain export and deletion/erasure behavior end to end in authorized nonproduction staging.
- [x] Apply Candidate.6, export/erasure, and Measurement M1 to authorized nonproduction staging; pass hosted pgTAP, regenerate types, and complete authenticated browser/Inngest/export/erasure smoke.
- [ ] Run the same migration-boundary database sequence locally after Docker or Podman becomes available; hosted staging evidence does not replace local parity.
- [ ] Configure `main` branch protection to require `Integration checks / offline` and `Integration checks / database`. This environment has no GitHub CLI or authenticated GitHub token, so a repository administrator must follow the recorded governance procedure.

### Experiment and learning loop

- [x] Build the offline immutable Experiment Ledger contract and deterministic state machine.
- [x] Accept and integrate the PostgreSQL/RLS persistence source candidate after remediation and independent review.
- [ ] Apply Ledger migration `20260830230000` to an authorized nonproduction database; run its pgTAP and multi-session concurrency harness; regenerate types; inspect advisors; and verify authenticated scope and erasure behavior.
- [x] Support governed source-level outcome, analysis, and local lesson-candidate recording without automatic promotion or action authority. Live database execution remains unchecked.
- [x] Produce advisory next-experiment decisions in the deterministic contract. Live customer usefulness and model quality remain unchecked.
- [ ] Replay the complete belief-to-outcome-to-memory flow on held-out cases.

### Closed-loop source candidates and release gates

- [x] Implement Decision Context concrete Product/Professional readers and exact Measurement snapshot/hash adapter.
- [x] Integrate Growth Diagnostician with the authenticated Decision Evidence input contract.
- [ ] Apply migration 009, run its pgTAP suite, regenerate live types, and verify authenticated same-business and denial paths in staging.
- [x] Harden connector credential references and run the synthetic 72 provider/case matrix plus focused negative cases.
- [ ] Run a real provider sandbox and network transport; verify retry, drift, latency, reconciliation, and source health before any live connector claim.
- [x] Execute Product extraction Track H and preserve its weak results as a release blocker.
- [ ] Improve extraction against the fixed Track H benchmark without weakening its gold labels or safety cases; then test authenticated Inngest, browser-rendered, persistence/RLS, redirect, and live-network behavior separately.
- [x] Execute deterministic Professional retrieval under an immutable rubric: 23/40 query probes; 13.43% guardrailed critical recall; model comparisons `NOT_EXECUTED`.
- [ ] Run an explicitly authorized answer/grader model comparison without changing the frozen comparison rubric.
- [x] Prepare the first-launch Measurement pack as `DRAFT_OPEN_DECISIONS`.
- [ ] Select the first launch business/category, approve definition versions and thresholds, and obtain the required data-owner signatures.
- [x] Prepare the human/legal/release pack as `OPEN_UNSIGNED` / `HOLD_NO_PRODUCTION_RELEASE`.
- [ ] Obtain every required domain, privacy, rights/legal, data-owner, and release-owner signature against exact evidence pins.
- [x] Implement the source-only observability contract, privacy checks, projections, no-op transport, and SLO evaluation.
- [ ] Wire approved event producers, retention/access/deletion controls, transport, dashboards, and alerts before any operational observability claim.
- [x] Statically harden 22 function configurations and add 16 high-value foreign-key indexes in the advisor migration candidate.
- [ ] Apply the advisor migration and run a real reset, pgTAP, and advisor rerun. Keep the 51 generic definer warnings and 37 deferred index notices visible unless live evidence supports a new disposition.
- [x] Run the final combined local integration gate: 63 Vitest files and 705 tests, all explicit Node suites, candidate validators, and the production build pass. Run the corrected GitHub jobs separately on a pull request.

## LATER

- [ ] Define canonical activation, retention, revenue, cost, and contribution-margin events for the first validated launch category.
- [x] Build the deterministic, advisory-only Growth Diagnostician source candidate.
- [ ] Validate Growth Diagnostician against live authenticated evidence, expert labels, customer outcomes, and empirical calibration before production use.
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
