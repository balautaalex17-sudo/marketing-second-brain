# Backlog

Items are ordered within each section. Moving an item requires updating `STATE.md` when it changes the project’s actual stage or milestone.

## NOW

### Completed workspace checkpoint

- [x] Verify all required documentation, non-empty files, and local Markdown links with `scripts/check-docs.mjs`.
- [x] Initialize Git and record the Phase 0 documentation baseline.

### Phase 1: secure application foundation

- [x] Scaffold the Next.js modular monolith with strict TypeScript.
- [x] Add Supabase Auth routes, tenancy, roles, RLS policy source, and a 21-assertion isolation-test suite; all 21 passed against the empty hosted development project.
- [x] Add safe audit logging for browser/authenticated clients, structured application logging, and an idempotent Inngest health-job wire-up with terminal failure logging.
- [x] Document local Supabase setup and execute every check available without Docker.
- [ ] Run `npm run db:start`, `npm run db:reset`, and `npm run db:test` after Docker is available as a local-parity check.

### Week 1: measurement, tenancy, and memory contracts

- [ ] Choose the first launch category and write its product and measurement specification.
- [ ] Define canonical activation, retention, revenue, cost, and contribution-margin events.
- [x] Extend the Phase 1 tenancy schema with the authoritative memory and knowledge model and apply it to the empty hosted development project.
- [x] Extend the Phase 1 RLS policies and isolation-test source to future tenant-owned knowledge data.
- [ ] Rerun the corrected 57-assertion Phase 2 pgTAP suite once; two diagnostic runs found defects that are now corrected, but the complete suite is not yet green.
- [x] Convert the Product Brain and memory-state boundaries into versioned typed Phase 2 contracts.
- [ ] Define prompt, model, policy, and schema version records.

### Week 2: professional knowledge foundation

- [x] Implement the empty source and license registry infrastructure only; do not ingest source bodies.
- [x] Define claim, evidence, contradiction, review, expiration, provenance, and citation records.
- [x] Define evidence-quality and confidence storage and retrieval guards.
- [ ] Author the first five expert-reviewed digital-product playbooks.
- [ ] Create Marketing License Exam scenarios and a generic-LLM baseline.

## NEXT

### Week 3: private Product Brain

- [ ] Add authorized website ingestion.
- [ ] Build fact, user-confirmed fact, hypothesis, unknown, and preference review flows.
- [ ] Create persistent private business memory.
- [ ] Require user review for consequential inferred facts.
- [ ] Test cross-tenant isolation and deletion behavior.

### Week 4: experiment and learning loop

- [ ] Build the immutable Experiment Ledger.
- [ ] Support manual cost and outcome entry.
- [ ] Generate contextual lesson candidates without automatic promotion.
- [ ] Recommend the next falsifiable experiment.
- [ ] Replay the complete belief-to-outcome-to-memory flow on held-out cases.

## LATER

- [ ] Build the strategy and bottleneck-diagnosis engine.
- [ ] Add the creative and campaign engine.
- [ ] Integrate one paid channel and one organic channel.
- [ ] Add account-specific performance policies and contextual bandits.
- [ ] Pilot permissioned cross-account intelligence.
- [ ] Add controlled autonomy, canaries, and automatic rollback.
- [ ] Expand channel and industry breadth only after closed-loop validation.

## RESEARCH

- [ ] Compare candidate launch categories by measurable demand, cycle length, data access, and founder distribution advantage.
- [ ] Select the first paid platform and first organic platform.
- [ ] Design attribution and incrementality standards for low-volume businesses.
- [ ] Define minimum data thresholds for personalization and lesson promotion.
- [ ] Validate professional source licenses and estimate expert-review cost.
- [ ] Benchmark AI-only, human-assisted, and fixed-playbook performance.
- [ ] Verify current competitor capabilities before using comparisons externally.
- [ ] Design customer acquisition for Marketing Second Brain itself.

## BLOCKED

- Cross-account learning policy: blocked until the consent model, privacy review, and minimum aggregation threshold are approved.
- Autonomous ad-spend increases: blocked until spend governors, approval levels, audit logs, and rollback behavior are implemented and tested.
- Public self-improving claim: blocked until a complete documented cycle improves a subsequent decision against a fixed baseline.
