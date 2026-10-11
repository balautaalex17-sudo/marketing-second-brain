# Lessons

## 2026-10-11: Embedded research needs a style boundary as well as a shared frame

The existing Market and Customer workflows could be composed inside Overview without replacing their state model. Functional checks passed while visual review still found broad Studio resets overriding embedded headings/tabs and a left-aligned Market flex child shrinking below the available width. Exclude the embedded subtree from the resets without increasing selector specificity, give the content an explicit full width and allow wrapped header text to determine its row height. Verify the mounted frame and browser history separately from desktop/tablet/phone layout. [Concrete implementation and evidence](../docs/operator-ui/OVERVIEW_RESEARCH_INTEGRATION.md).

## 2026-10-11: Shared action faces must follow the list's actual keyboard focus

**LOCAL_LESSON:** A React Aria research list can focus the row while its inner native action remains unfocused. Give the action face feedback for that row focus and verify Arrow/Enter navigation on the real row, preserving one action rather than nesting buttons. When measuring a transitioned state, wait for its settled computed style; keep the test pointer clear of hover-expanding navigation. Twenty-two local browser checks and correction notes (local evidence omitted from Cloud snapshot: `../reports/research-status-2026-10-11/button-affordance/README.md`). This finding concerns the checked local UI, without a hosted persistence or research execution claim.

## 2026-10-11: Modal confirmation must share the modal interaction region

**LOCAL_LESSON:** A toast can be visible above a modal while its Undo control remains unreachable because the modal restricts pointer and keyboard interaction outside its content. Render actionable confirmation inside the active modal and verify the actual Undo click, restored source/request and cleared reversal action. Increasing stacking order alone does not fix interaction. Disposable production-browser checks (local evidence omitted from Cloud snapshot: `../reports/research-status-2026-10-11/browser-verification.json`) verify saved source resolution, guarded Undo and restored readiness; [implementation notes](../docs/RESEARCH_STATUS_COMPONENTS.md). This is a local accessibility and behavior finding, without a claim about hosted persistence or research execution.

## 2026-10-11: Object navigation needs a real destination alongside in-place handling

**LOCAL_LESSON:** Use Next.js Link's `onNavigate` for an existing in-place navigation callback while keeping a complete object URL in `href`. Ctrl-click then preserves the native new-tab behavior and the exact investigation/source/branch context. Read branch selection from that URL without saving a preference on first load. Existing scroll-preference writes still trigger the store's cross-tab protection; verify link opening separately from those writes. Activity's React Aria grid remembers row focus, so keyboard checks should start on the intended row and use its arrow-key controls. [Local implementation and evidence](../docs/RESEARCH_OBJECT_LINKS.md).

## 2026-10-11: Nested native controls need a stable keyboard boundary

**LOCAL_LESSON:** GridList captures arrows before a descendant radio fieldset's bubbling handler can act, and filters a caller's capture handler on its own element. A native section outside the list can stop propagation without preventing the browser's default radio navigation. A separate tooltip-wrapper swap can unmount the trigger and break return focus; retain the wrapper and conditionally render its content. Browser verification covers native selection, ordinary row navigation, Escape/focus, custom input, draft recovery and guarded saving. Evidence (local evidence omitted from Cloud snapshot: `../reports/research-studio/attention-editor-2026-10-11/README.md`).

## 2026-10-11: Portaled feedback needs both scoped styling and clear action space

**LOCAL_LESSON:** A tooltip rendered outside the styled Research container can inherit incomplete theme tokens and crowd the object title when the close button receives initial modal focus. Give the portal explicit scoped styling and focus the actual resolution control. A normal bottom toast can cover pinned inspector actions even when a viewport assertion passes; verify their rectangles and use an inspector-specific offset at desktop/mobile and short heights. The final production browser run checks focus, hint styling and non-overlapping feedback; refreshed captures show the settled interface. Local evidence (local evidence omitted from Cloud snapshot: `../reports/research-studio/premium-activity-2026-10-11/REVIEW-PACKET.md`).

## 2026-10-11: Pre-change checkpoints and responsive controls must tell the truth

**LOCAL_LESSON:** A checkpoint recorded before a mutation must say Before, not imply it contains the completed change. Exact comparisons need the full structured snapshots because audit summaries can be truncated. Restoration should validate the saved schema and plan, check the revision captured at confirmation, and preserve current content through the existing change path; immediate Undo must be guarded against newer work. Five focused version cases and the final browser restoration/reload checks cover this local contract. Source and verification (local evidence omitted from Cloud snapshot: `../reports/research-studio/continuity-final-2026-10-11/REVIEW-PACKET.md`).

**LOCAL_LESSON:** A broad existing button reset can defeat a new component's fill or selected underline. Check the rendered enabled/disabled action and selected navigation, then give scoped styles the necessary precedence. Mobile mode labels must agree with the available layout: the full compound selector is needed to hide a split-view control that another display rule otherwise restores. Final captures must include complete before/after fields, not just selectors. Four resolved findings (local evidence omitted from Cloud snapshot: `../reports/research-studio/continuity-final-2026-10-11/FINISH-REVIEW-VERDICT.md`).

## 2026-10-11: Audit descriptions must agree with recorded values

**LOCAL_LESSON:** A display label can falsely imply confirmation even when the stored event is accurate. Derive specified/changed/cleared from the actual before/after population values; preserve the event title and changes. Share that description across display, audit search and accessible inspection names. Three real transitions verify the truth boundary. Tests and final evidence (local evidence omitted from Cloud snapshot: `../reports/research-studio/inbox-history-2026-10-11/REVIEW-PACKET.md`).

**LOCAL_LESSON:** Narrow audit tables need readable record layout, labelled object/revision/time fields and intact action words. Check expanded details as well as registry rows at 1280px and 390px; timestamp and revision references must remain legible beside the changes they explain. The fresh continuation (local evidence omitted from Cloud snapshot: `../reports/research-studio/inbox-history-2026-10-11/FINISH-REVIEW-VERDICT.md`) clears these local fixes without establishing whole-surface or external approval.

## 2026-10-11: Shared surfaces need cold-route and focus verification

**LOCAL_LESSON:** Scoped geometry should work when each Research route is loaded directly as well as after navigation. Verify page/panel dimensions and overflow at desktop and phone widths. A rounded composer already marks focus through its outer `:focus-within` ring; the nested textarea should not add a square duplicate. Local route and final focus checks (local evidence omitted from Cloud snapshot: `../reports/research-studio/rounded/verification.json`).

## 2026-10-11: Grouped dependencies need shared identity and one saved update

**LOCAL_LESSON:** Matching source titles do not establish a shared dependency. Group by stable source identity, retain every investigation/branch relationship and commit the confirmed access status for all affected records together. Derive the surrounding counts and filters from that saved condition. Nine focused continuity cases and the final disposable browser run cover grouping, resolution, persistence and audit behavior. Verification (local evidence omitted from Cloud snapshot: `../reports/research-studio/continuity/verification.json`).

**OBSERVATION:** A recovery test must follow the view actually opened by the successful action. Retry saved the retained plan and opened Research Plan; a locator expecting Brief after reload was wrong. Correcting that expectation and passing the complete 51-assertion run verifies the intended recovery without changing the product to satisfy a stale test. This is local engineering evidence, not a research outcome or external design approval.

## 2026-10-11: Moving an editor entry point must preserve creation and initialization

**LOCAL_LESSON:** Replacing a landing page with its editor can remove the only populated-workspace action for starting another record. Keep a contextual New investigation action, preserve old saved-ID/view URLs through redirects, and verify search, History and browser Back against the exact record. A persisted initialization flag protects edits and intentional removal across reloads. The six new unit cases and 38 browser checks are recorded in Overview verification (local evidence omitted from Cloud snapshot: `../reports/research-studio/overview/verification.json`).

## 2026-10-10: Brief editor equality, references and expanded audit metadata

**LOCAL_LESSON:** Serialized object/property order is not a reliable equality test for a Plate document. Schema-equivalent content triggered external resets and caret jumps. Normalize both documents before equality comparison, keep mention insertion and its saved reference-ID update atomic, and restore focus using the saved command caret rather than the toolbar's current focus. Disposable Brief browser checks (local evidence omitted from Cloud snapshot: `../reports/research-studio/activity/brief-browser-checks.json`) cover formatting, insertion, actual IDs, caret retention and reload behavior.

**LOCAL_LESSON:** Expanding audit details can hide essential metadata even when the event is stored correctly. Retain the summary row and actual timestamp above the detail row, and check the expanded state on both desktop and phone. The initial review (local evidence omitted from Cloud snapshot: `../reports/research-studio/activity/finish-review.md`) found the defect; the final verdict (local evidence omitted from Cloud snapshot: `../reports/research-studio/activity/finish-verdict.md`) resolved this fix with no material regressions observed. These are local engineering observations, not external design approval or research outcomes; recheck when editor synchronization, focus handling or audit layout changes.

## 2026-10-10: Plan previews must agree with Apply and source requirements

Generate proposal diffs from the same application rules as Apply. A split adds children while retaining its parent; previewing it must not imply a deletion or write to the store. Requirement coverage must check assigned source categories, access and defined validation rules, while preserving the separate Planned/Assigned/Retrieved/Evaluated lifecycle. Twenty-two focused tests and 25 disposable browser checks support these local observations. Inline callback refs that change every render can reset editor scrolling while typing; use a stable callback tied to the intended scroll key. See [component report](../docs/RESEARCH_STUDIO_COMPONENTS.md).

## 2026-10-04: A successful registry command does not prove usable source

The Efferd Dashboard 5 CLI completed but full TypeScript found a missing configured utility alias, an unsupported sidebar mode and an omitted indicator dependency. Scoped lint also flagged the raw flag image. Repair only the newly generated files and preserve customized existing primitives at overwrite prompts. The `sb` Tailwind transform also missed array-based indicator classes, so inspect helpers as well as ordinary `className` strings. Full TypeScript, scoped lint and original-file hashes now pass. Source: [Dashboard 5 installation](../docs/operator-ui/EFFERD_DASHBOARD_5.md).

## Research interface observation: 2026-10-04

Passing interactions and absence of document overflow do not prove a usable rendered layout. Independent review found Tabs beside a character-width body and enlarged labels clipped by automatic grid minimums. Use explicit Radix orientation/state selectors when importing registry components without their style shortcuts, and zero minimum grid tracks for wrapping navigation. Check element bounds against the containing rail, not only its own scroll width. Phone captures also exposed inherited overflow:visible beneath a fixed-height hidden shell; make the actual canvas scroll explicitly and verify user scrolling before capturing below-screen content. Opening workspace search exposed old global routes through Next.js prefetch before any click; reuse canonical area destinations and test the opened dialog. These are local engineering observations, not measured marketing outcomes. Source and captures: [Research design](../docs/operator-ui/RESEARCH_DESIGN.md).

## Evidence interface observation: 2026-09-30

Combining navigation does not require collapsing record types. Reviewed claims and raw observations can share one Knowledge section while exact links preserve their different meanings, original limitations and review history. In browser verification, wait for a newly created record's URL before capturing its ID; use screenshot `caret: "initial"` to avoid a temporary cursor-style mutation racing server-page activation.

## Engineering observation: 2026-09-26

Planning review flags must follow source provenance, not only the derived record's title or update label. A source-only change can invalidate the decision while those visible fields stay unchanged. Hash the referenced record together with its supporting source metadata, retain the original approval rationale, and ask for review. A focused service test verifies that source-only edits change the reference version. Likewise, missing linked execution data remains unavailable and cannot resolve a dependency through a manual fallback.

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

## 2026-09-29: Track changes through evidence dependencies

A proposal sourced from a learning becomes stale when the learning's underlying result changes, even if its claim text is untouched. Include supporting and opposing source versions in the learning reference, and remove old derived references before rebuilding that list. The regression test corrects a measurement, flags the indirect proposal and verifies that the result reference is not duplicated. Reuse this for later knowledge and planning consumers.

## 2026-09-29: Check the scrollable child, not only the page width

A phone page can have no document overflow while a register silently clips its content. A later mobile min-width rule overrode stacked rows in the delivery workspace. Browser verification now checks each table's width, and screenshots verify complete descriptions and next actions.

## 2026-10-04: Keep evidence age, expiry and credibility separate

Retrieval age only says when a record was obtained. Policy refresh uses the saved refresh interval, while expiry requires an explicit source review date. Missing or future dates stay unknown; an old retrieval does not automatically invalidate evidence. Research UI helper tests cover these boundaries, and the inspector states the distinction beside its recency distribution.

## 2026-10-04: Restore the original inspector opener across nested inspection

An evidence library can open a source and then an opportunity without closing the modal. Capture the original opener when inspection begins and preserve it through these nested views. Escape should return focus to that opener rather than an unmounted inner button. Eight repeated browser checks cover this behavior after screenshot capture and multiple source openings.

## 2026-10-04: Registry components can assume global styles that a scoped interface does not have

Efferd source-bar fills used border-style without clearing the other border widths, producing default heavy outlines inside Research's scoped stylesheet. Their clipped wrapper also hid an outside keyboard outline. Normalize the full border widths and inset focus locally rather than adding a global reset. The combined production-browser checks verify computed border widths, visible focus geometry and exact source drill-downs. Separately, desktop column selectors can still outrank a generic mobile cell rule even when a table reports `display: block`; validate the title cell's actual width and inspect its screenshot.

## 2026-10-04: Company names must not join saved records to illustrative analytics

**Context:** The Competitors reference supplies realistic-looking sample metrics, while the existing Research contract stores profiles and linked findings without traffic, market-share or revenue fields.

**Observation:** A saved competitor may have the same name as a sample company. Sharing its fixture by name would silently attach invented analytics to a real record.

**Lesson:** Use a separate saved-record presentation path. Derive only recorded fields and linked findings, preserve evidence identifiers, and render missing metrics as unknown. Sort moves by their recorded observation date, with a valid update-date fallback, rather than storage order.

**Evidence:** [Three focused presentation tests](../tests/unit/competitor-presentation.test.ts) verify the same-name boundary, chronology/evidence preservation and safe source-domain extraction. Local browser results (local evidence omitted from Cloud snapshot: `../reports/operator-ui/competitors-reference/verification.json`) verify saved Add/Edit and unknown analytics.

**Confidence:** LOCAL_LESSON. This proves local software behavior; no live competitor metric or hosted persistence is implied.

**Next action:** Reuse this boundary if authenticated metrics are added later, linking each metric to its source and period.

## 2026-10-09: Restoring an editor must not create a new user revision

**Observation:** Plate reports value changes for both typing and externally restored documents. Feeding an undo snapshot back into the editor without distinguishing that restore created another store revision and cleared redo.

**Lesson:** Mark external synchronization, clone the incoming document and skip its change callback. Keep user edits, undo and redo on the single versioned store. Tree keyboard navigation must also avoid intercepting a drag handle's arrow keys.

**Evidence:** Production-browser checks (local evidence omitted from Cloud snapshot: `../reports/research-studio/browser-checks.json`) verify document undo/redo, keyboard reorder, saved references, migration backups and view restoration. [Migration report](../docs/RESEARCH_STUDIO_MIGRATION.md).

**Confidence:** LOCAL_LESSON, proven against disposable browser-local fixtures. Hosted persistence and research execution remain separate.

**Next action:** Reuse the synchronization guard for other rich editors; require an exact typed execution contract before connecting a designed plan to the existing worker.

## 2026-10-10: Preserve calendar days and saved research windows

**Context:** Research Protocol date ranges in the browser-local Brief inspector; disposable local fixtures, no customer or production data.

**Lesson:** Treat `YYYY-MM-DD` as a local calendar day rather than serializing it through UTC. Clamp month offsets, validate both bounds and commit the range together. Opening a date picker must preserve explicit saved dates and unknown legacy labels rather than recomputing them from today's date.

**Evidence:** [Six date/compatibility tests](../tests/unit/research-protocol.test.ts), passing focused test run (local evidence omitted from Cloud snapshot: `../reports/protocol-redesign/unit-tests.log`) and 2026-10-10 production-browser checks (local evidence omitted from Cloud snapshot: `../reports/protocol-redesign/verification.json`), including custom range Apply, reversal rejection, cancel and legacy restoration in Europe/Bucharest.

**Confidence:** LOCAL_LESSON for this browser-local implementation. No known contradiction in the checked fixtures; cross-timezone browser coverage and hosted persistence are not established. Recheck when date representation or persistence changes.

## 2026-10-10: Relocated controls retain inherited responsive rules

**LOCAL_LESSON:** Moving Saved locally into the new investigation heading left it subject to an older tablet `display: none` rule. A `display: block` override scoped to the new action container restored visibility without changing the older surface. When relocating a control, inspect inherited rules at the target widths as well as its new layout. Final production checks (local evidence omitted from Cloud snapshot: `../reports/studio-navigation/verification.json`) verify tablet visibility and phone disclosure after the repair; [scoped styles](../components/operator/research/studio/workspace-heading.css). This is local layout evidence, without a broader usability claim.

- 2026-10-11: Verify rounded geometry on the visible section container itself. Rounded inner rows and controls do not give the parent an outline; compare all four container corners and border color with the intended sibling panels on desktop and mobile.

## 2026-10-11: Cloud chat connectors and runtime are separate

LOCAL_LESSON: setup-chat tool absence does not establish regular-chat connector absence. In this regular chat, four connector reads succeeded while the runtime had no secrets or outbound identities. Check callable tools and minimal reads in the actual chat; do not replace working connectors with CLI login or infer application credentials. Evidence: [Cloud access check](../docs/CODEX_CLOUD_ACCESS_CHECK.md). Scope: this session, not all environments.

## 2026-10-11: Check the selected Git author identity before a private Git release

LOCAL_LESSON: a normal main push can succeed while Vercel blocks the immutable Git-source deployment at its team-collaboration gate. In this environment the configured author email differed from the selected GitHub account's profile. Check that identity before freezing; use the user's selected author identity for new commits rather than copying tokens, changing permissions or rewriting published history. Evidence: [Cloud release record](../docs/CODEX_CLOUD_RELEASE.md).
