# Lessons

## Engineering observation: 2026-09-05

Monitoring must validate the live values behind stable provider IDs and prove that spend responses
are complete. A synthetic active tree with unchanged creative IDs previously hid destination drift;
an Insights page with `paging.next` previously produced a false total. Regression tests reproduced
both before implementation changes. Measurement-read failure must also enter the stop path, not
merely reject a monitor job. These are local source-test observations, not business outcomes or
promoted marketing lessons.

## Lesson — 2026-08-20

**Context:** The Phase 1 application must compile before a local Supabase project is configured.
**Observation:** Lazy environment parsing allowed unit tests and production compilation to run without fabricated credentials.
**Lesson:** Validate integrations at the route or action that uses them, while retaining strict runtime validation there; this preserves truthful build verification without weakening secret handling.
**Evidence:** Environment-parser unit tests and the credential-free Phase 1 build command.
**Confidence:** LOCAL_LESSON.
**Applicability:** Optional local and hosted integrations in this project.
**Next action:** Keep server-only credentials out of module-level browser imports and test each new integration's missing-configuration error.

## Lesson — 2026-08-20

**Context:** Phase 2 must support useful retrieval while its production knowledge tables remain intentionally empty and local PostgreSQL is unavailable.
**Observation:** The pure validation, transition, ranking, and citation boundaries can be checked deterministically without inventing records or bypassing the database authorization boundary.
**Lesson:** Keep retrieval policy separate from persistence and external integrations so deterministic contracts remain testable, while treating live RLS/trigger behavior as a separate required database check.
**Evidence:** Phase 2 unit/static contracts, two hosted diagnostic pgTAP runs, and the focused rolled-back trigger smoke.
**Confidence:** LOCAL_LESSON.
**Applicability:** Future server-side retrieval and policy modules in this project.
**Next action:** Run the complete corrected pgTAP suite once in a fresh session, CI database, or local Docker stack; revise this lesson if live results differ.

## Lesson — 2026-08-20

**Context:** One trigger function validates links for several tables with different row shapes.
**Observation:** PostgreSQL can resolve a `NEW.column` reference before a combined boolean's table-name condition short-circuits, causing a missing-record-field error on another trigger table.
**Lesson:** In a shared trigger, place every table-specific `NEW` field inside a nested `IF` branch for that exact `TG_TABLE_NAME`; do not rely on boolean short-circuiting to protect record-field access.
**Evidence:** The hosted Phase 2 diagnostic failure and the successful focused rolled-back smoke after `validate_memory_link` was corrected.
**Confidence:** LOCAL_LESSON.
**Applicability:** Any PostgreSQL trigger function shared across tables with different columns.
**Next action:** Preserve a live regression case for every table-specific branch in the corrected full pgTAP rerun.

## Lesson — 2026-08-20

**Context:** The centralized state-transition function finds and locks a record through dynamic SQL because it supports several allowed tables.
**Observation:** The row existed, but PL/pgSQL's `FOUND` flag still held an earlier value because dynamic `EXECUTE` does not update it.
**Lesson:** After dynamic SQL, inspect `ROW_COUNT` with `GET DIAGNOSTICS` instead of using `FOUND` to decide whether a record was returned.
**Evidence:** The hosted `P0002` failure, the corrective migration, and the local static regression contract.
**Confidence:** LOCAL_LESSON.
**Applicability:** PL/pgSQL functions that use dynamic `EXECUTE` for `SELECT`, `UPDATE`, or `DELETE` behavior checks.
**Next action:** Preserve the row-count regression contract as the transition function evolves.

## Lesson — 2026-08-20

**Context:** A tenant-isolation assertion counted retrieval projections for a second business in the same tenant.
**Observation:** The query correctly returned the business-scoped claim and fact, while the test still expected only one record.
**Lesson:** Before changing an RLS policy after a count mismatch, enumerate which authorized fixtures produced the rows and update only a demonstrably stale expectation.
**Evidence:** Focused test 18 passed with the two intentional Business A2 projections, followed by the complete 57/57 hosted suite.
**Confidence:** LOCAL_LESSON.
**Applicability:** Database authorization tests whose fixtures evolve over time.
**Next action:** Keep exact-count assertion labels synchronized with the fixtures they prove.

## Lesson — 2026-08-21

**Context:** Phase 3 needed real public sources while preserving a strict copyright boundary.
**Observation:** Canonical URL, access date, exact heading, original paraphrase, and atomic evidence link were enough to create a reviewable candidate without retaining a source body.
**Lesson:** Separate provenance and original analysis from the copyrighted expression. Public availability is not permission for embeddings, training, or redistribution.
**Evidence:** The 63-source reference-only bundle and deterministic rights-completeness validation.
**Confidence:** LOCAL_LESSON.
**Applicability:** Every future source intake, especially course, book, video, and research material.
**Next action:** Require a reviewed rights record before enabling any permission beyond metadata and original notes.

## Lesson — 2026-08-22

**Context:** A1 deterministic references were structurally reciprocal, but representative sampling found two semantically swapped experiment sources and review found placeholder platform labels on reused A0 sources.
**Observation:** ID existence, matching versions, and matching locators can all pass while the wrong source-to-claim meaning or platform label is retained.
**Lesson:** Combine reusable referential-integrity validators with representative high-risk chain sampling and independently pinned critical source mappings.
**Evidence:** The corrected A1 experiment-type/lift chains, reused-A0 platform validator, negative fixtures, and final `SHIP` confirmation.
**Confidence:** LOCAL_LESSON.
**Applicability:** Future platform packs and any generated claim/evidence bundle.
**Next action:** Apply the same generic validators and sampled semantic review to A2–A5 before their combined review gate.

## Lesson — 2026-08-22

**Context:** Two independently validated candidate branches were integrated into the default branch while their human and live-system gates remained open.
**Observation:** Git can prove the exact histories were combined and automated checks still pass, but it cannot prove source rights, domain correctness, live retrieval quality, or production safety.
**Lesson:** Treat branch integration, candidate approval, database import, and production release as four separate state changes with separate evidence.
**Evidence:** Lane A and Lane B merge commits, preserved candidate hashes, passing integrated quality checks, and unchanged `NOT_AUTHORIZED` import boundaries.
**Confidence:** LOCAL_LESSON.
**Applicability:** Every future knowledge-lane or release-candidate integration in this project.
**Next action:** Require an explicit cross-lane manifest and gate record before any import or release decision.

## Lesson — 2026-08-22

**Context:** Candidate hashes and SQL contract tests passed in one worktree but failed after a Windows checkout of the same Git blobs.
**Observation:** Global `core.autocrlf` converted `LF` to `CRLF` because the repository had no line-ending policy, changing raw bytes and multiline test strings without changing their meaning.
**Lesson:** Repositories with byte-level manifests must declare canonical line endings in `.gitattributes`; validator-side normalization is useful for external inputs but is not a substitute for deterministic tracked files.
**Evidence:** The initial v0.1 and Lane A failures, unchanged accepted hashes after `LF` normalization, and passing validators after adding `* text=auto eol=lf`.
**Confidence:** LOCAL_LESSON.
**Applicability:** Frozen manifests, generated CSV/JSONL pairs, SQL source contracts, and cross-platform worktrees.
**Next action:** Keep v0.1, Lane A, and Lane B validation in the standard project gate.

## Lesson — 2026-08-23

**Context:** Cross-lane validation initially passed even though creative hypotheses were retyped in playbooks, multi-topic procedures lost routing labels, and reviewed semantic duplicates had no enforceable cluster identity.
**Observation:** Valid references and counts can preserve file integrity while still losing evidence type, operational specificity, or retrieval behavior.
**Lesson:** A synthesis validator must compare derived use against canonical semantics: reproduce topic labels from stable record labels and text, derive playbook evidence types from canonical nodes, require operational decision contracts, and give semantic duplicates stable cluster membership.
**Evidence:** The independent `FIX_FIRST` findings, targeted remediation, seven semantic clusters, 15 revised playbooks, and 14/14 passing negative-fixture tests.
**Confidence:** LOCAL_LESSON.
**Applicability:** Future knowledge-lane synthesis, retrieval policy, playbook generation, and candidate release gates.
**Next action:** Preserve these generic negative tests and add live retrieval evaluation only after authorized import.

## Lesson — 2026-08-24

**Context:** Product onboarding may inspect a tenant-authorized website while preserving private-network and evidence boundaries.
**Observation:** The PB2 tests reject non-HTTPS, private or rebound addresses, cross-origin redirects, oversized or stalled bodies, unverified transports, and instruction-like page text; extracted metadata remains a pending hypothesis.
**Lesson:** Safe website onboarding is one end-to-end invariant: explicit narrow authorization, public-address validation, DNS-pinned HTTPS, bounded response handling, untrusted extraction, and human review must remain connected.
**Evidence:** The Product Brain v0.1 validator and focused PB2 negative tests.
**Confidence:** LOCAL_LESSON.
**Applicability:** Future authorized source connectors and Product Brain onboarding.
**Next action:** Preserve these checks when the offline module is mapped to a server action, job, or hosted database workflow.

## Lesson — 2026-08-24

**Context:** The first hardened overlay passed 77 tests, but blind adversaries still authorized actions with omitted routes, invented evidence metadata, expired approval, and presence-only values such as `UNLIMITED`.
**Observation:** A field can be present and truthy while its meaning is unsafe; a data manifest can also remain valid while enforcement code changes.
**Lesson:** Safety contracts must validate meaning against authoritative indexes and typed domains, then hash the executable enforcement together with its generated policy artifacts.
**Evidence:** Blind Luna reproductions, final Terra authority-provenance reproduction, parent fixes, the v0.3.1 implementation pin, and the final 103/103 hardened suite.
**Confidence:** LOCAL_LESSON.
**Applicability:** Future Context Builder packets, Product Brain evidence, approvals, action executors, and any versioned control overlay.
**Next action:** Keep live integration fail-closed until authorized model/RAG, tenant, human, and rights gates pass.

## Lesson — 2026-08-30

**Context:** Hosted rollback suites span several immutable Product Brain candidates and a Measurement fixture with date windows.
**Observation:** Final-schema execution broke a historical RPC contract by design, while wall-clock-relative fixture data drifted outside a fixed validity window.
**Lesson:** Determinism requires both fixed inputs and the correct historical schema boundary.
**Evidence:** Candidate.4's public RPC failure on Candidate.6, the corrected version-bounded CI resets, and M1's restored 123/123 fixed-timestamp pass.
**Confidence:** LOCAL_LESSON.
**Applicability:** Every migration chain with frozen candidates, enums, time windows, or rollback fixtures.
**Next action:** Keep version-bounded suites in CI and reject `now()` in fixtures unless the clock behavior itself is under test.

## Lesson — 2026-08-30

**Context:** A new business must be immediately private to its explicit business members.
**Observation:** The INSERT policy allowed a tenant owner, but an immediate returned-row SELECT needed a membership that an after-insert trigger had not made visible to that check yet.
**Lesson:** RLS, triggers, and `RETURNING` form one transaction-order contract; a policy can be correct while a combined insert-and-select API call is impossible.
**Evidence:** Live 403/Postgres RLS logs, the two-request UUID creation fix, and the passing authenticated browser journey.
**Confidence:** LOCAL_LESSON.
**Applicability:** Any PostgREST/Supabase insert whose SELECT authority is seeded by a trigger.
**Next action:** Add an authenticated regression path for every trigger-created authority edge rather than relying only on service-role pgTAP setup.

## Lesson — 2026-08-30

**Context:** Several parallel tracks passed deterministic tests and were integrated into one local branch.
**Observation:** Decision Context and Growth can have concrete integrated source readers while their live database evidence remains absent; Ledger persistence can exist in source while acceptance and execution remain open; connectors and diagnosis labels can remain synthetic; and Professional model grading can remain unexecuted.
**Lesson:** Source integration, deterministic contract completion, staging deployment, empirical validation, and production release are separate evidence states.
**Evidence:** The Track A/parallel review, current 23/40 Professional query-probe match, `NOT_EXECUTED` model gate, Track H weaknesses, and explicit Decision/Growth/Ledger release limitations.
**Confidence:** LOCAL_LESSON.
**Applicability:** All future parallel agent tracks and release summaries.
**Next action:** Require each track to name its deployment adapter, authority boundary, live evidence, and promotion gate before using the word ready.

## Lesson — 2026-08-30

**Context:** A deterministic Professional benchmark originally derived part of its scoring context from artifacts that the run could rewrite.

**Observation:** Reproducible execution and a stable run hash did not by themselves make the comparison independent; an evaluation can consistently grade its own transformed expectations.

**Lesson:** Freeze and hash the comparison rubric outside the system under test, and report corrected operational metrics separately from the immutable historical comparison.

**Evidence:** The repaired immutable rubric, independent run-identity checks, 23/40 query-probe result, and explicit `NOT_EXECUTED` model-comparison state.

**Confidence:** LOCAL_LESSON.

**Applicability:** Retrieval, extraction, diagnosis, experiment, and model benchmarks whose generators can write reports or derived expectations.

**Next action:** Reject any benchmark release whose tested code can rewrite the labels used to support its comparison claim.

## Lesson — 2026-08-31

**Context:** The bounded Product extractor improved every frozen Track H metric to 1.0.

**Observation:** The injection and contradiction metrics each contain one positive frozen document, while JavaScript rendering, customer pages, authenticated persistence, and open-web false positives remain untested.

**Lesson:** A perfect benchmark score means complete coverage of that labeled slice, not general product quality; always report denominators, unchanged fixtures, perturbation coverage, and missing live surfaces beside the score.

**Evidence:** Thirty-one fixed facts match 31 candidates, six unseen perturbation groups pass, authority leakage remains zero, and the Track C report retains the live/browser/customer limitations.

**Confidence:** LOCAL_LESSON.

**Applicability:** Extraction, retrieval, safety, model, connector, and diagnosis evaluations with small or synthetic test sets.

**Next action:** Add approved browser-rendered customer pages and human-reviewed open-web labels before using Track H to support pilot readiness.

## Lesson — 2026-09-02

**Context:** The credential broker verified provider identity before refresh, then accepted refreshed metadata without repeating that check.
**Observation:** Refresh is a new trust boundary because the returned credential metadata can change independently of the original reference.
**Lesson:** Revalidate provider identity, exact scope, expiry, and revocation after every credential refresh, not only before it.
**Evidence:** The independent integration review reproduced the gap; refresh-provider mismatch now fails closed and its regression test passes in the 781-test suite.
**Confidence:** LOCAL_LESSON.
**Applicability:** OAuth refresh, API-key rotation, secret migration, session renewal, and any credential broker that returns updated metadata.
**Next action:** Require post-mutation identity validation in every future credential lifecycle adapter.

## Lesson — 2026-09-02

**Context:** Planner v2 could reject Planner v1's favorite and select another candidate while still carrying Planner v1's original Ledger draft.
**Observation:** Every component passed its local contract, but the composed output could label one candidate and persist another candidate's draft.
**Lesson:** Cross-layer identity is an end-to-end invariant. Rebuild or rebind nested artifacts for the final selected identity, then compare the candidate, review, plan, and persisted draft canonically.
**Evidence:** The integration regression reproduced the mismatch; the repaired Planner rebuild and closed-loop identity checks pass.
**Confidence:** LOCAL_LESSON.
**Applicability:** Ranked plans, approvals, payments, jobs, model tool calls, and any pipeline that selects an item before persisting a nested artifact.
**Next action:** Add a composed identity assertion whenever a later layer can override an earlier selection.

## Lesson — 2026-09-02

**Context:** Product v2 stored page fixtures and gold labels in separate files and authored labels before extractor execution.
**Observation:** One generator still emitted both from the same scenario template, so separate files and pre-execution timing did not make the labels independent.
**Lesson:** Evaluation independence depends on separate authorship or derivation paths, not file separation. Call shared-template labels controlled synthetic ground truth.
**Evidence:** Terra traced `addScenario` through the page and label writes; all overclaims were downgraded while metrics remained unchanged.
**Confidence:** LOCAL_LESSON.
**Applicability:** Extraction, retrieval, model, recommendation, and classification benchmarks generated from paired templates.
**Next action:** Keep independently authored held-out labels outside the fixture generator and freeze them before evaluation.

## Observation - 2026-09-06: Actual images improve design calibration

Inspecting Signalry/Nexus dashboard images supplied concrete surface, separator, and navigation choices that titles and descriptions did not provide. Astra accepted the resulting screenshot direction; this is design judgment, not measured user impact. See docs/operator-ui/REFERENCE_REDESIGN.md.

## Observation - 2026-09-06: Generic restraint can miss an explicit visual target

The user rejected a pale dashboard despite its technically working controls. A named reference needs visible compositional agreement: navigation, panel proportions, strong contrast, and recognizable assets. The supplied folder image made the preferred visual language concrete. The current revision implements that direction, but no measured usability claim or user acceptance is inferred.

Browser checks also found that visually hidden absolute table labels could contribute to root overflow unless anchored in their scroll container. A separate keyboard check initially ran before the evidence panel hydrated; waiting for actual panel focus verifies the intended keyboard behavior.

**Evidence:** docs/operator-ui/REFERENCE_REDESIGN.md; reports/operator-ui/direct-reference-verification.json.
**Confidence:** Local observation.

## Lesson — YYYY-MM-DD

**Context:**  
**Observation:**  
**Lesson:**  
**Evidence:**  
**Confidence:**  
**Applicability:**  
**Next action:**

## 2026-09-07: Reviews must bind the interpreted result, not only the plan version

A corrected outcome can share its plan version with the previous outcome. Matching a pending review by plan version alone would let the old review appear actionable. Match both review type and exact result/candidate target; retain the old request as superseded history. Tests exercise rejection until a new review is requested. Reuse the same rule for creative versions, results and learning proposals. See lib/execution/workflow.ts and tests/unit/execution-workflow.test.ts.

## 2026-09-14: Comparison failure must not become hidden decision authority

The existing diagnosis integration refused a synthetic but correctly retained Product directive/unknown bundle. Treating this as failure of all AI preparation would make the old baseline a hidden veto. Preserve the baseline's unavailable result and exact reason, then let the model reason over the complete authorized evidence while existing hard constraints still govern action. A source cannot disappear just because a comparison engine cannot classify it. Evidence: lib/ai-judgment/evidence.ts, tests/ai-judgment/learning-loop.test.ts and reports/ai-judgment/synthetic-loop.json. Confidence: local software observation, not model capability.

## 2026-09-14: SQL row locks need narrowly scoped update privileges

Disposable PostgreSQL exposed that SELECT alone does not permit FOR SHARE row locks on source counters. Grant the trusted service UPDATE on changed_at for locking while retaining denial of revision edits; verify the actual transaction instead of inferring behavior from migration text. Twenty real SQL checks, including two concurrent sessions and the 16-version guided learning loop, passed after this correction. Hosted Auth and PostgREST are still separate checks. Evidence: reports/ai-judgment/database-verification.json.
