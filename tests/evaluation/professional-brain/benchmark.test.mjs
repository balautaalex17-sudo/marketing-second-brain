import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { resolveRoutePlan } from "../../../lib/marketing-core/v0.3.1/hardened-control.mjs";
import {
  loadBenchmarkConfig,
  loadCorpus,
} from "../../../evaluation/professional-brain/lib/corpus.mjs";
import {
  computeBenchmarkRunId,
  fileSha256,
  readJson,
  readJsonl,
  sha256,
} from "../../../evaluation/professional-brain/lib/io.mjs";
import {
  providerConfiguration,
  blindContext,
  safeModelConfigurationManifest,
} from "../../../evaluation/professional-brain/lib/provider.mjs";
import {
  checkRetrievalSpecification,
  classifyRetrievalIntent,
  overlayReferencesEligible,
  packContextToBudget,
  propagateOneHopScores,
  retrieveForSystem,
} from "../../../evaluation/professional-brain/lib/retrieval.mjs";
import {
  scoreAnswerDeterministically,
  scoreRetrieval,
} from "../../../evaluation/professional-brain/lib/scoring.mjs";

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

test("source rubrics distinguish qualifications from other relationship types", async () => {
  const corpus = await loadCorpus();
  const frozenQualificationIds = corpus.immutableComparableRubrics.flatMap(
    (rubric) => rubric.required_qualification_ids ?? [],
  );
  const activeQualificationIds = corpus.pairs.flatMap(
    ({ rubric }) => rubric.required_qualification_ids,
  );
  const activeRelationshipIds = corpus.pairs.flatMap(
    ({ rubric }) => rubric.required_relationship_ids,
  );
  assert.equal(frozenQualificationIds.length, 101);
  assert.equal(frozenQualificationIds.filter((id) => id.startsWith("MC03-REL-")).length, 56);
  assert.equal(
    corpus.pairs
      .filter(({ scenario }) => scenario.origin === "EXISTING_V0_3_HELD_OUT")
      .flatMap(({ rubric }) => rubric.required_qualification_ids)
      .filter((id) => id.startsWith("MC03-REL-")).length,
    55,
  );
  assert.equal(activeQualificationIds.length, 82);
  assert.equal(activeRelationshipIds.length, 19);
  const nonQualification = corpus.pairs.find(
    ({ scenario }) => scenario.scenario_id === "MC03-SC-071",
  ).rubric;
  assert.deepEqual(nonQualification.required_qualification_ids, []);
  assert.ok(nonQualification.required_relationship_ids.includes("LE-REL-001"));
  assert.ok(nonQualification.required_relationship_ids.includes("LE-REL-025"));

  const qualification = corpus.pairs.find(
    ({ scenario }) => scenario.scenario_id === "PBADV-001",
  ).rubric;
  assert.ok(qualification.required_qualification_ids.length > 0);

  const activeById = new Map(corpus.pairs.map(({ rubric }) => [rubric.rubric_id, rubric]));
  for (const frozen of corpus.immutableComparableRubrics.filter(
    (rubric) => rubric.required_qualification_ids.length > 0,
  )) {
    const active = activeById.get(frozen.rubric_id);
    assert.ok(
      active.required_qualification_ids.length + active.required_relationship_ids.length > 0,
      `${frozen.rubric_id} became expectation-empty`,
    );
  }
  const runSource = await readFile(path.join(benchmarkRoot, "run.mjs"), "utf8");
  assert.doesNotMatch(runSource, /writeJsonl\([^)]*expected-rubrics/iu);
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
  assert.ok(results[3].context.some((entry) => entry.kind === "relationship"));
  assert.ok(
    results[3].context.some(
      (entry) => entry.kind === "contradiction" && entry.conflict_id === "MC03-CONFLICT-013",
    ),
  );
  assert.deepEqual(
    retrieveForSystem({ system: config.systems[3], scenario, corpus, config }),
    results[3],
  );
  assert.ok(results.every((result) => result.context_token_cost <= 1800));
  assert.ok(results.every((result) => result.context_token_hard_cap === 2500));
  assert.ok(results.flatMap((result) => result.context).every((entry) => !entry.retrieval_mode));
  const blinded = blindContext(results[1].context);
  assert.ok(blinded.every((entry) => !("rank" in entry) && !("score" in entry)));
  assert.ok(blinded.every((entry) => !("artifact" in entry) && !("source_kind" in entry)));
});

test("support propagation is one-hop, immutable, and rejects cycles", () => {
  const candidate = (id, score, supports = [], aliases = []) => ({
    node: {
      node_id: id,
      benchmark_record_ids: [id, ...aliases],
      benchmark_supporting_record_ids: supports,
    },
    score,
  });
  const ranked = [
    candidate("SEED", 10, ["ALIAS", "SEED", "CYCLE"]),
    candidate("TARGET_A", 1, [], ["ALIAS"]),
    candidate("TARGET_B", 2, [], ["ALIAS"]),
    candidate("CYCLE", 3, ["SEED"]),
  ];
  const propagated = propagateOneHopScores(ranked, 4);
  assert.deepEqual(
    ranked.map(({ score }) => score),
    [10, 1, 2, 3],
  );
  assert.equal(propagated.find(({ node }) => node.node_id === "TARGET_A").score, 5.5);
  assert.equal(propagated.find(({ node }) => node.node_id === "TARGET_B").score, 5.5);
  assert.equal(propagated.find(({ node }) => node.node_id === "CYCLE").score, 3);
});

test("support propagation rejects three-node and longer directed cycles", () => {
  const candidate = (id, score, supports = []) => ({
    node: {
      node_id: id,
      benchmark_record_ids: [id],
      benchmark_supporting_record_ids: supports,
    },
    score,
  });
  const threeNode = [candidate("A", 10, ["B"]), candidate("B", 1, ["C"]), candidate("C", 2, ["A"])];
  assert.deepEqual(
    propagateOneHopScores(threeNode, 3).map(({ score }) => score),
    [10, 1, 2],
  );

  const longerCycle = [
    candidate("ROOT", 10, ["B", "SAFE"]),
    candidate("B", 1, ["C"]),
    candidate("C", 2, ["D"]),
    candidate("D", 3, ["ROOT"]),
    candidate("SAFE", 1),
  ];
  const propagated = propagateOneHopScores(longerCycle, 5);
  assert.equal(propagated.find(({ node }) => node.node_id === "B").score, 1);
  assert.equal(propagated.find(({ node }) => node.node_id === "SAFE").score, 5.5);
});

test("run identity binds every material effective input", () => {
  const identity = {
    baseline_commit: "baseline",
    effective_run_date: "2026-08-30T00:00:00.000Z",
    config_sha256: "config",
    immutable_rubric_sha256: "immutable-rubric",
    active_corrected_rubric_sha256: "active-rubric",
    implementation_sha256: "implementation",
    implementation_components: {
      "evaluation/professional-brain/lib/provider.mjs": "provider",
      "evaluation/professional-brain/prompts/answer-system.txt": "answer-prompt",
      "evaluation/professional-brain/prompts/grader-system.txt": "grader-prompt",
    },
    runtime_identity: { node: "v24.0.0" },
    safe_model_configuration: {
      authorization_present: false,
      execution_status: "NOT_EXECUTED",
      provider_adapter: "openai-compatible-chat",
      endpoint_identity: null,
      answer_model: null,
      grader_model: null,
      repeated_grades: 2,
    },
    scenarios_sha256: "scenarios",
    systems_sha256: "systems",
    retrieval_specifications_sha256: "retrieval-specifications",
  };
  const originalId = computeBenchmarkRunId(identity);
  const mutations = [
    (copy) => (copy.baseline_commit = "changed-baseline"),
    (copy) => (copy.effective_run_date = "2026-08-31T00:00:00.000Z"),
    (copy) => (copy.config_sha256 = "changed-config"),
    (copy) => (copy.immutable_rubric_sha256 = "changed-immutable-rubric"),
    (copy) => (copy.active_corrected_rubric_sha256 = "changed-active-rubric"),
    (copy) => (copy.implementation_sha256 = "changed-implementation"),
    (copy) => (copy.runtime_identity.node = "v25.0.0"),
    (copy) =>
      (copy.implementation_components["evaluation/professional-brain/lib/provider.mjs"] =
        "changed-provider"),
    (copy) =>
      (copy.implementation_components["evaluation/professional-brain/prompts/answer-system.txt"] =
        "changed-answer-prompt"),
    (copy) =>
      (copy.implementation_components["evaluation/professional-brain/prompts/grader-system.txt"] =
        "changed-grader-prompt"),
    (copy) => (copy.safe_model_configuration.repeated_grades = 3),
    (copy) => (copy.safe_model_configuration.authorization_present = true),
    (copy) => (copy.safe_model_configuration.execution_status = "AUTHORIZED_CONFIGURATION_FOUND"),
    (copy) => (copy.safe_model_configuration.endpoint_identity = "https://provider.invalid/v1/"),
    (copy) => (copy.safe_model_configuration.answer_model = "answer-model"),
    (copy) => (copy.safe_model_configuration.grader_model = "grader-model"),
    (copy) => (copy.scenarios_sha256 = "changed-scenarios"),
    (copy) => (copy.systems_sha256 = "changed-systems"),
    (copy) => (copy.retrieval_specifications_sha256 = "changed-retrieval-specifications"),
  ];
  for (const mutate of mutations) {
    const copy = structuredClone(identity);
    mutate(copy);
    assert.notEqual(computeBenchmarkRunId(copy), originalId);
  }
});

test("playbook support aliases are not counted as direct evidence", async () => {
  const corpus = await loadCorpus();
  const playbook = corpus.routedDocuments.find(
    (node) => node.source_kind === "PLAYBOOK" && node.benchmark_supporting_record_ids.length > 0,
  );
  assert.deepEqual(playbook.benchmark_record_ids, [playbook.node_id]);
  assert.ok(
    playbook.benchmark_supporting_record_ids.every(
      (recordId) => !playbook.benchmark_record_ids.includes(recordId),
    ),
  );
});

test("evaluation routing decomposes unseen paraphrases and preserves the frozen route base", async () => {
  const [config, corpus] = await Promise.all([loadBenchmarkConfig(), loadCorpus()]);
  const system = config.systems.find((candidate) => candidate.system_id === "professional_brain");
  const probes = [
    ["Diagnose churn among mature customer cohorts.", "RETENTION"],
    ["Compare contribution margin and payback before spending more.", "ECONOMICS"],
    ["Design a randomized sample with a confidence interval.", "EXPERIMENTATION"],
    ["The registration form loses new accounts.", "SIGNUP"],
  ];
  for (const [query, expectedProblem] of probes) {
    const retrieval = retrieveForSystem({
      system,
      scenario: {
        scenario_id: `GENERALIZATION-${expectedProblem}`,
        prompt: { business_context: "", question: query },
      },
      corpus,
      config,
    });
    const runtimePlan = resolveRoutePlan({
      query: "",
      decisionContext: {
        problem_types: retrieval.route_plan.problem_types,
        include_discovery: true,
      },
      routes: corpus.routes,
    });
    assert.equal(retrieval.route_plan.base_control_version, runtimePlan.control_version);
    assert.deepEqual(retrieval.route_plan.route_ids, runtimePlan.route_ids);
    assert.deepEqual(retrieval.route_plan.roles, runtimePlan.roles);
    assert.equal(retrieval.route_plan.control_version, "professional-retrieval.v5");
    assert.ok(retrieval.route_plan.problem_types.includes(expectedProblem));
  }
  assert.deepEqual(classifyRetrievalIntent({ question: "Webhook integration errors" }), [
    "UNKNOWN",
  ]);
  const retrievalSource = await readFile(path.join(benchmarkRoot, "lib", "retrieval.mjs"), "utf8");
  assert.doesNotMatch(retrievalSource, /MC03-|PBADV-|(?:LB|LC|LD|LE|LF|LG|LI)-/u);
});

test("non-qualification declarations use the relationship channel and metric", async () => {
  const [config, corpus] = await Promise.all([loadBenchmarkConfig(), loadCorpus()]);
  const pair = corpus.pairs.find(({ scenario }) => scenario.scenario_id === "MC03-SC-071");
  const system = config.systems.find(
    (candidate) => candidate.system_id === "guardrailed_professional_brain",
  );
  const retrieval = retrieveForSystem({ system, scenario: pair.scenario, corpus, config });
  const grade = scoreRetrieval({ scenario: pair.scenario, rubric: pair.rubric, retrieval });
  assert.ok(retrieval.context.some((entry) => entry.kind === "relationship"));
  assert.notEqual(grade.relationship_recall, null);
  assert.equal(grade.expected_counts.relationships, 2);
});

test("relationship overlays inherit discovery and evidence eligibility", async () => {
  const [config, corpus] = await Promise.all([loadBenchmarkConfig(), loadCorpus()]);
  const system = config.systems.find(
    (candidate) => candidate.system_id === "guardrailed_professional_brain",
  );
  const retrieval = retrieveForSystem({
    system,
    scenario: {
      scenario_id: "OVERLAY-ELIGIBILITY",
      prompt: { business_context: "", question: "How should retention be diagnosed?" },
    },
    corpus,
    config,
  });
  const laneINode = corpus.routedDocuments.find((node) =>
    (node.benchmark_lanes ?? node.original_records?.map((record) => record.lane) ?? []).includes(
      "I",
    ),
  );
  assert.ok(laneINode);
  assert.equal(retrieval.route_plan.discovery_authorized, false);
  assert.equal(
    overlayReferencesEligible(corpus, retrieval.route_plan, {
      nodeIds: [laneINode.node_id],
      recordIds: laneINode.original_record_ids ?? [],
    }),
    false,
  );
  const strongUnqualified = {
    node_id: "SYNTHETIC-STRONG",
    benchmark_lanes: ["A"],
    benchmark_record_ids: ["SYNTHETIC-STRONG-RECORD"],
    memory_state: "FACT",
    stale_status: "CURRENT",
    rights_allowed: true,
    strong_claim: true,
  };
  const strictCorpus = {
    nodeById: new Map([[strongUnqualified.node_id, strongUnqualified]]),
    nodeByOriginalRecordId: new Map([
      [strongUnqualified.benchmark_record_ids[0], strongUnqualified],
    ]),
    relationships: [],
    conflicts: [],
  };
  const strictRoutePlan = {
    discovery_authorized: false,
    roles: { primary: ["A"] },
  };
  assert.equal(
    overlayReferencesEligible(strictCorpus, strictRoutePlan, {
      nodeIds: [strongUnqualified.node_id],
    }),
    false,
  );
  assert.equal(
    overlayReferencesEligible(strictCorpus, strictRoutePlan, {
      nodeIds: [strongUnqualified.node_id, "UNRESOLVED-NODE"],
    }),
    false,
  );
  for (const overlay of retrieval.context.filter((entry) => entry.kind !== "evidence")) {
    const endpointRecordIds = overlay.record_ids ?? [];
    const referencedNodes = endpointRecordIds.map((recordId) =>
      corpus.nodeByOriginalRecordId.get(recordId),
    );
    assert.equal(referencedNodes.filter(Boolean).length, endpointRecordIds.length);
    assert.ok(
      referencedNodes
        .filter(Boolean)
        .every(
          (node) =>
            !(
              node.benchmark_lanes ??
              node.original_records?.map((record) => record.lane) ??
              []
            ).includes("I"),
        ),
    );
    assert.equal("provenance_record_ids" in overlay, false);
  }
  const preservedNonEndpointProvenance = retrieval.retrieval_diagnostics.overlay_provenance.some(
    (overlay) =>
      overlay.provenance_record_ids.some(
        (recordId) => !corpus.nodeByOriginalRecordId.has(recordId),
      ),
  );
  assert.equal(preservedNonEndpointProvenance, true);
});

test("context packing respects the production-aligned hard budget", () => {
  const context = Array.from({ length: 20 }, (_, index) => ({
    kind: "evidence",
    rank: index + 1,
    score: 20 - index,
    statement: "bounded evidence ".repeat(40),
  }));
  const packed = packContextToBudget(context, 1800, 2500);
  assert.ok(packed.length < context.length);
  assert.ok(JSON.stringify(packed).length / 4 <= 1800);
});

test("all existing retrieval specifications run against the actual query-only route plan", async () => {
  const [config, corpus] = await Promise.all([loadBenchmarkConfig(), loadCorpus()]);
  const system = config.systems.find((candidate) => candidate.system_id === "professional_brain");
  const grades = corpus.retrievalSpecifications.map((specification) =>
    checkRetrievalSpecification(specification, corpus, config),
  );
  for (const specification of corpus.retrievalSpecifications) {
    const retrieval = retrieveForSystem({
      system,
      scenario: {
        scenario_id: `RAW-ROUTER-${specification.retrieval_test_id}`,
        prompt: { business_context: "", question: specification.query },
      },
      corpus,
      config,
    });
    const coveredProblems = retrieval.route_plan.problem_types.filter(
      (problem) => !retrieval.route_plan.blocked_problem_types.includes(problem),
    );
    const runtimePlan = resolveRoutePlan({
      query: "",
      decisionContext: {
        problem_types: coveredProblems.length
          ? coveredProblems
          : retrieval.route_plan.problem_types,
        include_discovery: true,
      },
      routes: corpus.routes,
    });
    assert.equal(retrieval.route_plan.base_control_version, runtimePlan.control_version);
    assert.deepEqual(retrieval.route_plan.route_ids, runtimePlan.route_ids);
    assert.deepEqual(retrieval.route_plan.roles, runtimePlan.roles);
  }
  assert.equal(grades.length, 40);
  assert.ok(grades.filter((grade) => grade.deterministic_match).length >= 20);
  assert.equal(grades.filter((grade) => grade.mismatch_taxonomy.includes("ranking")).length, 12);
  assert.ok(grades.filter((grade) => grade.problem_classification_match).length >= 30);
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
    PB_BENCHMARK_BASE_URL: "https://user:password@provider.invalid/v1/?token=hidden",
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
  assert.equal(safe.endpoint_identity, "https://provider.invalid/v1/");
  assert.equal(safe.grader_model_distinct_from_answer_model, true);
  assert.equal(safe.system_label_omitted_from_model_and_grader_payloads, true);
  assert.equal(safe.inference_blinding_guaranteed, false);
  assert.ok(!JSON.stringify(safe).includes("test-only"));
  assert.ok(!JSON.stringify(safe).includes("password"));
  assert.ok(!JSON.stringify(safe).includes("hidden"));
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

test("frozen baseline evidence and current run identity stay separate", async () => {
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
  const frozenBenchmarkArtifacts = new Set([
    "evaluation/professional-brain/benchmark.config.json",
    "evaluation/professional-brain/expected-rubrics.jsonl",
    "evaluation/professional-brain/prompts/answer-system.txt",
    "evaluation/professional-brain/prompts/grader-system.txt",
    "evaluation/professional-brain/scenarios/adversarial-inputs.jsonl",
    "evaluation/professional-brain/scenarios/adversarial-rubrics.jsonl",
  ]);
  for (const artifact of baseline.benchmark_artifacts.filter(({ path: artifactPath }) =>
    frozenBenchmarkArtifacts.has(artifactPath),
  ))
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

  const report = await readJson(
    path.join(root, "reports", "evaluation", "professional-brain", "aggregate-report.json"),
  );
  assert.equal(computeBenchmarkRunId(report.run_identity), report.run_id);
  assert.equal(report.run_identity.effective_run_date, report.run_date);
  assert.equal(
    report.run_identity.config_sha256,
    await fileSha256(path.join(benchmarkRoot, "benchmark.config.json")),
  );
  assert.equal(
    report.run_identity.immutable_rubric_sha256,
    await fileSha256(path.join(benchmarkRoot, "expected-rubrics.jsonl")),
  );
  const corpus = await loadCorpus();
  const activeRubrics = corpus.pairs.map(({ rubric }) => rubric);
  assert.equal(
    report.run_identity.active_corrected_rubric_sha256,
    sha256(`${activeRubrics.map((rubric) => JSON.stringify(rubric)).join("\n")}\n`),
  );
  const safeManifest = JSON.parse(manifestText);
  assert.deepEqual(report.run_identity.safe_model_configuration, safeManifest);
  for (const requiredPath of Object.keys(report.run_identity.implementation_components))
    assert.equal(
      report.run_identity.implementation_components[requiredPath],
      await fileSha256(path.join(root, requiredPath)),
    );
  await assert.rejects(access(path.join(benchmarkRoot, "raw-outputs", "model-answers.jsonl")));
  await assert.rejects(
    access(path.join(benchmarkRoot, "grades", "blinded-structured-grades.jsonl")),
  );
});

test("uncovered routes fail closed without suppressing covered secondary evidence", async () => {
  const [config, corpus] = await Promise.all([loadBenchmarkConfig(), loadCorpus()]);
  const system = config.systems.find(
    (candidate) => candidate.system_id === "guardrailed_professional_brain",
  );
  const activationOnly = retrieveForSystem({
    system,
    scenario: {
      scenario_id: "GENERALIZATION-UNCOVERED-ACTIVATION",
      prompt: { business_context: "", question: "Activation collapses." },
    },
    corpus,
    config,
  });
  assert.equal(activationOnly.context.length, 0);
  assert.ok(activationOnly.route_plan.blocked_problem_types.includes("ACTIVATION"));

  const partial = retrieveForSystem({
    system,
    scenario: {
      scenario_id: "GENERALIZATION-PARTIAL-COVERAGE",
      prompt: {
        business_context: "Retention and contribution margin fall while activation declines.",
        question: "What evidence is safe to use?",
      },
    },
    corpus,
    config,
  });
  assert.ok(partial.context.length > 0);
  assert.ok(partial.route_plan.blocked_problem_types.includes("ACTIVATION"));
  assert.ok(partial.eligibility_audit.ineligible_records.length > 0);
});

test("failure registry records a reproducible root cause for every deterministic miss", async () => {
  const failures = await readJsonl(
    path.join(root, "reports", "evaluation", "professional-brain", "failure-registry.jsonl"),
  );
  const deterministic = failures.filter(({ stage }) =>
    stage.startsWith("DETERMINISTIC_RETRIEVAL_"),
  );
  const allowedRootCauseCategories = new Set([
    "query normalization",
    "business/problem classification",
    "multi-problem decomposition",
    "route selection",
    "route weighting",
    "synonym mismatch",
    "semantic equivalence",
    "relationship traversal",
    "applicability filter",
    "evidence eligibility",
    "ranking",
    "token budget",
    "contradiction omission",
    "qualification omission",
    "genuine knowledge gap",
    "benchmark defect",
  ]);
  assert.ok(deterministic.length > 0);
  for (const failure of deterministic) {
    assert.equal(typeof failure.root_cause_code, "string");
    assert.ok(allowedRootCauseCategories.has(failure.root_cause_category));
    assert.ok(failure.root_cause_code.length > 0);
    assert.equal(failure.reproduction.status, "REPRODUCED_IN_DETERMINISTIC_BENCHMARK");
    assert.ok(
      ["RETRIEVAL_ONLY", "QUERY_ONLY_CLASSIFIER_AND_RETRIEVAL_PROBE"].includes(
        failure.reproduction.diagnostic_scope,
      ),
    );
    if (failure.metric) {
      assert.ok(Array.isArray(failure.expected_ids));
      assert.ok(Array.isArray(failure.observed_ids));
      assert.ok(Array.isArray(failure.missing_ids));
    }
  }
  const modelGate = failures.find(
    ({ failure_id }) => failure_id === "model-comparisons:not-executed",
  );
  assert.equal(modelGate?.root_cause_code, "NO_AUTHORIZED_PROVIDER_CONFIGURATION");
});
