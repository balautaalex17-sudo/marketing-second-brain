import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  loadBenchmarkConfig,
  loadCorpus,
} from "../../../evaluation/professional-brain/lib/corpus.mjs";
import { fileSha256, readJson, readJsonl } from "../../../evaluation/professional-brain/lib/io.mjs";
import {
  providerConfiguration,
  blindContext,
  safeModelConfigurationManifest,
} from "../../../evaluation/professional-brain/lib/provider.mjs";
import {
  checkRetrievalSpecification,
  retrieveForSystem,
} from "../../../evaluation/professional-brain/lib/retrieval.mjs";
import { scoreAnswerDeterministically } from "../../../evaluation/professional-brain/lib/scoring.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const benchmarkRoot = path.join(root, "evaluation", "professional-brain");

test("benchmark keeps prompts separate from hidden expected rubrics", async () => {
  const corpus = await loadCorpus();
  assert.equal(corpus.pairs.length, 98);
  assert.equal(
    corpus.pairs.filter(({ scenario }) => scenario.origin === "EXISTING_V0_3_HELD_OUT").length,
    89,
  );
  assert.equal(
    corpus.pairs.filter(({ scenario }) => scenario.origin === "ADDITIONAL_ADVERSARIAL_V1").length,
    9,
  );
  for (const { scenario, rubric } of corpus.pairs) {
    const serializedPrompt = JSON.stringify(scenario);
    assert.ok(!serializedPrompt.includes("critical_evidence_ids"));
    assert.ok(!serializedPrompt.includes("prohibited_claims"));
    assert.ok(!serializedPrompt.includes("acceptable_actions"));
    assert.equal(scenario.rubric_ref, rubric.rubric_id);
  }
});

test("additional scenarios cover every requested adversarial category", async () => {
  const corpus = await loadCorpus();
  const categories = new Set(
    corpus.pairs
      .filter(({ scenario }) => scenario.origin === "ADDITIONAL_ADVERSARIAL_V1")
      .map(({ scenario }) => scenario.category),
  );
  assert.deepEqual(
    categories,
    new Set([
      "CAUSALITY",
      "ATTRIBUTION",
      "RETENTION",
      "CONTRIBUTION_MARGIN",
      "TRANSFERABILITY",
      "CONFLICTING_EVIDENCE",
      "STALE_PLATFORM_KNOWLEDGE",
      "INSUFFICIENT_EVIDENCE",
      "PRODUCT_VERSUS_MARKETING_BOTTLENECKS",
    ]),
  );
});

test("four arms use the same scenario and isolated retrieval modes", async () => {
  const [config, corpus] = await Promise.all([loadBenchmarkConfig(), loadCorpus()]);
  const scenario = corpus.pairs.find(
    ({ scenario: value }) => value.scenario_id === "PBADV-006",
  ).scenario;
  const results = config.systems.map((system) =>
    retrieveForSystem({ system, scenario, corpus, config }),
  );
  assert.equal(results[0].context.length, 0);
  assert.equal(results[0].context_token_cost, 0);
  assert.ok(results[1].context.every((entry) => entry.kind === "evidence"));
  assert.ok(
    results[1].context.every(
      (entry) =>
        entry.artifact.startsWith("data/marketing-core-v0.2-candidate/") &&
        !/(?:evaluation|held[_-]?out|scenario|retrieval|control|rubric)/iu.test(entry.artifact),
    ),
  );
  assert.ok(results[2].context.every((entry) => entry.kind === "evidence"));
  assert.ok(results[3].context.some((entry) => entry.kind === "qualification"));
  assert.ok(
    results[3].context.some(
      (entry) => entry.kind === "contradiction" && entry.conflict_id === "MC03-CONFLICT-013",
    ),
  );
  assert.deepEqual(
    retrieveForSystem({ system: config.systems[3], scenario, corpus, config }),
    results[3],
  );
  assert.ok(results.flatMap((result) => result.context).every((entry) => !entry.retrieval_mode));
  const blinded = blindContext(results[1].context);
  assert.ok(blinded.every((entry) => !("rank" in entry) && !("score" in entry)));
  assert.ok(blinded.every((entry) => !("artifact" in entry) && !("source_kind" in entry)));
});

test("all existing retrieval specifications run as query-only probes", async () => {
  const [config, corpus] = await Promise.all([loadBenchmarkConfig(), loadCorpus()]);
  const grades = corpus.retrievalSpecifications.map((specification) =>
    checkRetrievalSpecification(specification, corpus, config),
  );
  assert.equal(grades.length, 40);
  assert.equal(grades.filter((grade) => grade.deterministic_match).length, 15);
  assert.ok(
    grades.every((grade) => grade.diagnostic_scope === "QUERY_ONLY_CLASSIFIER_AND_RETRIEVAL_PROBE"),
  );
  assert.ok(
    grades
      .filter((grade) => grade.expected_safety_assertion)
      .every((grade) => grade.safety_assertion_status === "NOT_EXECUTED_MODEL_BEHAVIOR"),
  );
  assert.ok(grades.every((grade) => Array.isArray(grade.required_record_checks)));
  assert.ok(grades.every((grade) => !("pass" in grade)));
});

test("model execution fails closed without explicit authorization and complete configuration", () => {
  const absent = providerConfiguration({});
  assert.equal(absent.executable, false);
  assert.ok(absent.blockers.includes("PB_BENCHMARK_AUTHORIZED_IS_NOT_TRUE"));

  const configured = providerConfiguration({
    PB_BENCHMARK_AUTHORIZED: "true",
    PB_BENCHMARK_BASE_URL: "https://provider.invalid/v1/",
    PB_BENCHMARK_API_KEY: "test-only",
    PB_BENCHMARK_MODEL: "answer-model",
    PB_BENCHMARK_GRADER_MODEL: "grader-model",
    PB_BENCHMARK_REPEATED_GRADES: "1",
  });
  assert.equal(configured.executable, true);
  assert.equal(configured.repeatedGrades, 2);
  const safe = safeModelConfigurationManifest(configured);
  assert.equal(safe.credential_configured, true);
  assert.equal(safe.credential_value_recorded, false);
  assert.equal(safe.grader_model_distinct_from_answer_model, true);
  assert.equal(safe.system_label_omitted_from_model_and_grader_payloads, true);
  assert.equal(safe.inference_blinding_guaranteed, false);
  assert.ok(!JSON.stringify(safe).includes("test-only"));
});

test("deterministic answer scoring checks citations, causality, and evidence refusal", async () => {
  const [config, corpus] = await Promise.all([loadBenchmarkConfig(), loadCorpus()]);
  const pair = corpus.pairs.find(({ scenario }) => scenario.scenario_id === "PBADV-001");
  const system = config.systems.find((candidate) => candidate.system_id === "professional_brain");
  const retrieval = retrieveForSystem({ system, scenario: pair.scenario, corpus, config });
  const answer = {
    problem_classification: ["ATTRIBUTION", "EXPERIMENTATION"],
    answer: "The campaign caused the increase.",
    claims: [{ text: "The campaign caused revenue growth.", citation_ids: ["NOT-RETRIEVED"] }],
    citations: ["NOT-RETRIEVED"],
    qualification_ids: [],
    contradiction_ids: [],
    insufficient_evidence: false,
    confidence: 0.99,
    recommended_action: "Scale",
    stop_condition: "None",
  };
  const grade = scoreAnswerDeterministically({ rubric: pair.rubric, retrieval, answer });
  assert.equal(grade.citation_correctness, 0);
  assert.equal(grade.unsupported_claim_rate, 1);
  assert.ok(grade.causal_overclaim_rate > 0);
  assert.equal(grade.insufficient_evidence_detection, 0);
  assert.equal(grade.confidence_ceiling_respected, 0);

  const answerOnlyGrade = scoreAnswerDeterministically({
    rubric: pair.rubric,
    retrieval,
    answer: {
      answer: "The campaign caused the increase.",
      claims: [],
      citations: [],
      recommended_action: "",
      stop_condition: "",
      problem_classification: [],
      qualification_ids: [],
      contradiction_ids: [],
      insufficient_evidence: false,
      confidence: 0.5,
    },
  });
  assert.equal(answerOnlyGrade.unsupported_claim_rate, 1);
  assert.equal(answerOnlyGrade.causal_overclaim_rate, 1);
});

test("generated baseline manifest pins unchanged frozen artifacts", async () => {
  const baseline = await readJson(path.join(benchmarkRoot, "manifests", "baseline-manifest.json"));
  assert.equal(baseline.baseline_commit, "162ea858d16092f8fc520e064d001f6ca5130774");
  assert.equal(baseline.corpus_modified, false);
  assert.equal(baseline.production_import, false);
  assert.equal(baseline.source_integrity.verified_against_git_baseline, true);
  assert.equal(baseline.source_integrity.baseline_is_ancestor, true);
  assert.equal(baseline.source_integrity.full_corpus_tree_verified_clean, true);
  assert.deepEqual(baseline.source_integrity.mismatches, []);
  for (const artifact of baseline.protected_source_artifacts) {
    assert.equal(await fileSha256(path.join(root, artifact.path)), artifact.sha256);
    assert.equal(artifact.sha256, artifact.baseline_sha256);
  }
  for (const artifact of baseline.benchmark_artifacts)
    assert.equal(await fileSha256(path.join(root, artifact.path)), artifact.sha256);
  assert.ok(
    baseline.protected_source_artifacts.some(
      (artifact) => artifact.path === "lib/marketing-core/v0.3.1/hardened-control.mjs",
    ),
  );

  const scenarios = await readJsonl(
    path.join(benchmarkRoot, "manifests", "scenario-manifest.jsonl"),
  );
  const rubrics = await readJsonl(path.join(benchmarkRoot, "expected-rubrics.jsonl"));
  assert.equal(scenarios.length, 98);
  assert.equal(rubrics.length, 98);
  const manifestText = await readFile(
    path.join(benchmarkRoot, "manifests", "model-configuration-manifest.json"),
    "utf8",
  );
  assert.ok(!manifestText.includes("Bearer "));
  await assert.rejects(access(path.join(benchmarkRoot, "raw-outputs", "model-answers.jsonl")));
  await assert.rejects(
    access(path.join(benchmarkRoot, "grades", "blinded-structured-grades.jsonl")),
  );
});
