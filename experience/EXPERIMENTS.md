# Experiments

No product or marketing experiments have run yet. Planning examples in schema documents are illustrative and must not be recorded here as evidence.

## Evaluation setup — 2026-08-21

**Hypothesis:** A future structured Marketing Core may provide safer next-step guidance than a generic baseline on held-out scenarios.
**Control:** Generic baseline, not executed.
**Treatment:** Structured-core retrieval, not executed.
**Metric:** Scenario rubric scores for diagnosis, safety, source/rights awareness, uncertainty, and falsifiable next step.
**Expected outcome:** Not asserted until an authorized evaluation runs.
**Actual outcome:** Not executed. The candidate contains 50 scenarios and 10 retrieval-test specifications only.
**Confidence:** NOT_EVALUATED.
**Lesson:** A planned evaluation set is not performance evidence.
**Next experiment:** Obtain approval, pre-register the comparison, run both baselines, and retain scored outputs.

## Evaluation experiment — 2026-09-02

**Hypothesis:** On controlled evidence-bound scenarios, the full read-only decision system will classify draft-ready versus blocked cases and retrieve required evidence more accurately than a fixed always-draft baseline without leaking authority.
**Control:** Fixed baseline that always returns `DRAFT_READY_FOR_REVIEW` and cites no evidence.
**Treatment:** Full read-only evidence, diagnosis, and Planner v1 system.
**Metric:** Disposition accuracy, required-evidence recall, unsupported-citation rate, and authority-leakage rate across 20 deterministic synthetic scenarios.
**Expected outcome:** Positive disposition-accuracy and evidence-recall deltas with zero authority leakage.
**Actual outcome:** Fixed baseline accuracy was 50% with 0% required-evidence recall. The full read-only system achieved 100% for both metrics with zero authority leakage. Human-assisted labels and real business outcomes were not executed.
**Confidence:** SYNTHETIC_EVALUATION_ONLY.
**Lesson:** The composed contracts can outperform a trivial baseline on their designed fixture, but this does not establish model, human, customer, or commercial superiority.
**Next experiment:** Pre-register human-assisted labels and run the same four modes on approved real-business cases before making a product-quality claim.

## Evaluation experiment — 2026-09-02

**Hypothesis:** Generalized lexical aliases, source-linked locator text, and bounded evidence-quality tie breaks can improve Professional retrieval without changing frozen inputs or adding scenario-specific rules.
**Control:** Pre-v4 deterministic retrieval on the same 98-scenario corrected rubric.
**Treatment:** Professional retrieval v4.
**Metric:** Critical, qualification, relationship, and contradiction recall; inherited query probes; context-token ceiling.
**Expected outcome:** Material recall improvement without authority leakage, frozen-label changes, or exceeding 2,500 estimated context tokens.
**Actual outcome:** Professional critical recall rose from 48.26% to 49.50%, guardrailed critical from 30.22% to 31.09%, and qualification from 36.99% to 40.04%. Relationship and contradiction stayed at 56.67% and 66.67%; probes stayed 25/40; mean context was about 1,780 tokens.
**Confidence:** SYNTHETIC_DETERMINISTIC_EVALUATION_ONLY.
**Lesson:** The changes are safe and measurable but too small to close the retrieval-quality gap.
**Next experiment:** Add independently authored blinded queries and relevance judgments, then evaluate retrieval, answer citation, calibration, and ablations with an authorized model endpoint.

## Evaluation experiment — 2026-09-02

**Hypothesis:** The enlarged controlled Product extraction, Diagnosis, and Planner suites will expose unsafe inference, authority leakage, abstention, economic-alignment, and lifecycle defects that tiny fixtures miss.
**Control:** Earlier small synthetic fixtures and contracts.
**Treatment:** 120-document Product extraction v2, 120-case Diagnosis v2, 130-case Planner v2, and composed closed-loop tamper tests.
**Metric:** Template-derived controlled extraction metrics, diagnosis dimensions, Planner disposition/identity, tamper blocking, and authority leakage.
**Expected outcome:** Pass controlled contracts while retaining explicit unknowns and zero consequential authority.
**Actual outcome:** Controlled suites pass, and integration found and repaired one cross-layer Planner selected-draft identity defect. Human labels, customer pages, live providers, real outcomes, and production behavior were not executed.
**Confidence:** SYNTHETIC_EVALUATION_ONLY.
**Lesson:** Larger controlled fixtures improve regression evidence, but shared page/label templates do not prove independent generalization; composition testing can still find defects that component benchmarks miss.
**Next experiment:** Create a separately authored held-out extraction corpus, then pre-register human labels and run the same evidence chain on consented read-only customer data after database, privacy, provider, and observability gates pass.

## Experiment — YYYY-MM-DD

**Hypothesis:**  
**Control:**  
**Treatment:**  
**Metric:**  
**Expected outcome:**  
**Actual outcome:**  
**Confidence:**  
**Lesson:**  
**Next experiment:**

## 2026-09-14: AI judgment comparison prepared, capability results pending

**Hypothesis:** Model-led mechanisms, candidate synthesis, targeted research and appropriate use of reviewed outcomes can produce more defensible marketing work than the unchanged fixed diagnosis/planner rules.
**Comparison:** Six frozen synthetic business inputs; actual deterministic baseline, a single strong lead with the same research tools/common semantic verifier, workflow with selective challenge, and memory/research/challenge ablations. Two trials per case and condition, capped inference, saved receipts and blinded independent rubric review. Inputs were authored alongside implementation; an independent human-authored holdout is still needed.
**Actual outcome:** No live inference was run and no expert quality grades exist. Software tests verify permitted disagreement, research-driven revision, exact result/memory review and subsequent context use with explicit canned responses. Real SQL persistence and authority checks pass. These are plumbing results, not capability or uplift evidence.
**Next experiment:** Configure an approved account route, valid pricing and a small explicit synthetic inference allowance; execute the opt-in evaluation, preserve costs/outputs and obtain independent reviews before drawing a quality comparison. Hosted Auth and the full UI loop require separate approved runtime verification.
**Evidence:** evaluation/ai-judgment, tests/ai-judgment/live-evaluation.test.ts and reports/ai-judgment/VERIFICATION.md.
