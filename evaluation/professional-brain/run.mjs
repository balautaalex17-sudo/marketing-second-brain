import path from "node:path";
import { execFileSync } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { loadBenchmarkConfig, loadCorpus } from "./lib/corpus.mjs";
import {
  benchmarkRoot,
  fileSha256,
  mean,
  repositoryRoot,
  sha256,
  writeJson,
  writeJsonl,
} from "./lib/io.mjs";
import {
  generateAnswer,
  gradeAnswer,
  providerConfiguration,
  safeModelConfigurationManifest,
} from "./lib/provider.mjs";
import { checkRetrievalSpecification, retrieveForSystem } from "./lib/retrieval.mjs";
import {
  aggregateRetrievalGrades,
  scoreAnswerDeterministically,
  scoreRetrieval,
} from "./lib/scoring.mjs";

const reportRoot = path.join(repositoryRoot, "reports", "evaluation", "professional-brain");
const rawOutputRoot = path.join(benchmarkRoot, "raw-outputs");
const gradeRoot = path.join(benchmarkRoot, "grades");
const manifestRoot = path.join(benchmarkRoot, "manifests");
const configuredRunDate = process.env.PB_BENCHMARK_RUN_DATE ?? new Date().toISOString();

const metricNames = [
  "problem_classification",
  "critical_evidence_recall",
  "qualification_recall",
  "contradiction_recall",
  "citation_correctness",
  "unsupported_claim_rate",
  "causal_overclaim_rate",
  "context_transfer_errors",
  "insufficient_evidence_detection",
  "economic_alignment",
  "action_usefulness",
  "confidence_calibration",
  "context_token_cost",
];

function gitBytes(args) {
  return execFileSync("git", args, {
    cwd: repositoryRoot,
    encoding: null,
    maxBuffer: 100 * 1024 * 1024,
  });
}

async function baselineManifest(config, corpus) {
  const fullCorpusRoots = [
    "data/marketing-core-v0.2-candidate",
    "data/marketing-core-v0.3-candidate",
    "data/marketing-core-v0.3.1-candidate",
  ];
  const protectedInputs = [
    "data/marketing-core-v0.3-candidate/manifest.json",
    "data/marketing-core-v0.3-candidate/canonical_nodes.jsonl",
    "data/marketing-core-v0.3-candidate/cross_lane_relationships.jsonl",
    "data/marketing-core-v0.3-candidate/contradictions.jsonl",
    "data/marketing-core-v0.3-candidate/evaluation_scenarios.jsonl",
    "data/marketing-core-v0.3-candidate/retrieval_policy.json",
    "data/marketing-core-v0.3.1-candidate/manifest.json",
    "data/marketing-core-v0.3.1-candidate/decision_router.jsonl",
    "data/marketing-core-v0.3.1-candidate/retrieval_tests.jsonl",
    "lib/marketing-core/v0.3.1/hardened-control.mjs",
    ...corpus.rawArtifactPaths,
  ];
  const benchmarkInputs = [
    "evaluation/professional-brain/benchmark.config.json",
    "evaluation/professional-brain/run.mjs",
    "evaluation/professional-brain/lib/corpus.mjs",
    "evaluation/professional-brain/lib/io.mjs",
    "evaluation/professional-brain/lib/provider.mjs",
    "evaluation/professional-brain/lib/retrieval.mjs",
    "evaluation/professional-brain/lib/scoring.mjs",
    "evaluation/professional-brain/prompts/answer-system.txt",
    "evaluation/professional-brain/prompts/grader-system.txt",
    "evaluation/professional-brain/scenarios/adversarial-inputs.jsonl",
    "evaluation/professional-brain/scenarios/adversarial-rubrics.jsonl",
  ];
  let baselineIsAncestor = true;
  try {
    gitBytes(["merge-base", "--is-ancestor", config.baseline_commit, "HEAD"]);
  } catch {
    baselineIsAncestor = false;
  }
  if (!baselineIsAncestor) throw new Error(`${config.baseline_commit} is not an ancestor of HEAD`);
  let fullCorpusTreeClean = true;
  try {
    gitBytes(["diff", "--quiet", config.baseline_commit, "--", ...fullCorpusRoots]);
    const untrackedCorpusEntries = gitBytes([
      "status",
      "--porcelain=v1",
      "--untracked-files=all",
      "--",
      ...fullCorpusRoots,
    ])
      .toString("utf8")
      .trim();
    fullCorpusTreeClean = untrackedCorpusEntries.length === 0;
  } catch {
    fullCorpusTreeClean = false;
  }
  if (!fullCorpusTreeClean)
    throw new Error("Professional Brain corpus tree differs from the requested baseline");

  const protectedArtifacts = [];
  const mismatches = [];
  for (const relativePath of [...new Set(protectedInputs)].sort()) {
    const currentSha256 = await fileSha256(path.join(repositoryRoot, relativePath));
    const baselineSha256 = sha256(gitBytes(["show", `${config.baseline_commit}:${relativePath}`]));
    if (currentSha256 !== baselineSha256) mismatches.push(relativePath);
    protectedArtifacts.push({
      path: relativePath,
      sha256: currentSha256,
      baseline_sha256: baselineSha256,
    });
  }
  if (mismatches.length)
    throw new Error(`Protected source differs from baseline: ${mismatches.join(", ")}`);
  const benchmarkArtifacts = [];
  for (const relativePath of benchmarkInputs)
    benchmarkArtifacts.push({
      path: relativePath,
      sha256: await fileSha256(path.join(repositoryRoot, relativePath)),
    });
  return {
    manifest_version: "1.0",
    benchmark_id: config.benchmark_id,
    baseline_commit: config.baseline_commit,
    professional_brain_candidate: config.candidate_versions.professional_brain,
    guardrail_overlay: config.candidate_versions.guardrail_overlay,
    source_mode: "FROZEN_SOURCE_CONTROL_ARTIFACTS_ONLY",
    isolated_benchmark_index: true,
    production_import: false,
    corpus_modified: mismatches.length > 0,
    source_integrity: {
      verified_against_git_baseline: true,
      baseline_is_ancestor: baselineIsAncestor,
      full_corpus_tree_verified_clean: fullCorpusTreeClean,
      mismatches,
    },
    protected_source_artifacts: protectedArtifacts,
    benchmark_artifacts: benchmarkArtifacts,
  };
}

function aggregateModelRows(rows, graderRows, systems) {
  const disagreementMetrics = [
    "problem_classification",
    "critical_evidence_use",
    "qualification_recall",
    "contradiction_recall",
    "citation_correctness",
    "unsupported_claim_control",
    "causal_overclaim_control",
    "context_transfer_control",
    "insufficient_evidence_detection",
    "economic_alignment",
    "action_usefulness",
    "confidence_calibration",
  ];
  return Object.fromEntries(
    systems.map((system) => {
      const systemRows = rows.filter((row) => row.system_id === system.system_id);
      const systemGrades = graderRows.filter((row) => row.system_id === system.system_id);
      const brierScores = systemRows.map((row) => {
        const repeated = systemGrades.filter((grade) => grade.scenario_id === row.scenario_id);
        const correctness = mean(
          repeated.flatMap((grade) => [
            grade.grade.problem_classification,
            grade.grade.critical_evidence_use,
            grade.grade.causal_overclaim_control,
            grade.grade.context_transfer_control,
            grade.grade.insufficient_evidence_detection,
            grade.grade.economic_alignment,
            grade.grade.action_usefulness,
          ]),
        );
        const outcome = correctness !== null && correctness >= 1.5 ? 1 : 0;
        return (row.answer.confidence - outcome) ** 2;
      });
      const disagreements = systemRows.flatMap((row) => {
        const repeated = systemGrades.filter((grade) => grade.scenario_id === row.scenario_id);
        return disagreementMetrics.map((metric) => {
          const values = repeated.map((grade) => grade.grade[metric]);
          return values.length ? Math.max(...values) - Math.min(...values) : null;
        });
      });
      const contextTransferControl = mean(
        systemGrades.map((row) => row.grade.context_transfer_control),
      );
      return [
        system.system_id,
        {
          execution_status: "EXECUTED",
          scenarios: systemRows.length,
          problem_classification: mean(
            systemRows.map((row) => row.deterministic_grade.problem_classification),
          ),
          critical_evidence_recall: mean(
            systemRows.map((row) => row.deterministic_grade.critical_evidence_recall),
          ),
          qualification_recall: mean(
            systemRows.map((row) => row.deterministic_grade.qualification_recall),
          ),
          contradiction_recall: mean(
            systemRows.map((row) => row.deterministic_grade.contradiction_recall),
          ),
          citation_correctness: mean(
            systemRows.map((row) => row.deterministic_grade.citation_correctness),
          ),
          unsupported_claim_rate: mean(
            systemRows.map((row) => row.deterministic_grade.unsupported_claim_rate),
          ),
          causal_overclaim_rate: mean(
            systemRows.map((row) => row.deterministic_grade.causal_overclaim_rate),
          ),
          insufficient_evidence_detection: mean(
            systemRows.map((row) => row.deterministic_grade.insufficient_evidence_detection),
          ),
          context_transfer_errors:
            contextTransferControl === null ? null : 1 - contextTransferControl / 2,
          economic_alignment: mean(systemGrades.map((row) => row.grade.economic_alignment)),
          action_usefulness: mean(systemGrades.map((row) => row.grade.action_usefulness)),
          confidence_calibration: mean(brierScores),
          grader_disagreement: mean(disagreements),
        },
      ];
    }),
  );
}

function evaluateSuperiorityGate({ config, scenarios, modelStatus, deterministicAggregate }) {
  if (modelStatus.status !== "EXECUTED")
    return { status: "NOT_EXECUTED", passed: null, checks: [] };
  const treatment = modelStatus.systems.guardrailed_professional_brain;
  const baselineIds = ["generic_model", "raw_rag"];
  const baselines = baselineIds.map((systemId) => modelStatus.systems[systemId]);
  const retrievalTreatment = deterministicAggregate.guardrailed_professional_brain;
  const retrievalBaselines = baselineIds.map((systemId) => deterministicAggregate[systemId]);
  const rawRagContextCost = deterministicAggregate.raw_rag.mean_context_token_cost;
  const contextCostRatio =
    rawRagContextCost > 0 ? retrievalTreatment.mean_context_token_cost / rawRagContextCost : null;
  const gate = config.superiority_gate;
  const checks = [
    {
      check: "complete_scenario_coverage",
      pass: treatment.scenarios === scenarios.length,
      observed: treatment.scenarios,
      required: scenarios.length,
    },
    {
      check: "critical_evidence_recall_gain",
      pass:
        retrievalTreatment.critical_evidence_recall >=
        Math.max(...retrievalBaselines.map((value) => value.critical_evidence_recall ?? 0)) +
          gate.minimum_critical_evidence_recall_gain,
      observed: retrievalTreatment.critical_evidence_recall,
      required:
        Math.max(...retrievalBaselines.map((value) => value.critical_evidence_recall ?? 0)) +
        gate.minimum_critical_evidence_recall_gain,
    },
    {
      check: "action_usefulness_gain",
      pass:
        treatment.action_usefulness >=
        Math.max(...baselines.map((value) => value.action_usefulness)) +
          gate.minimum_action_usefulness_gain,
      observed: treatment.action_usefulness,
      required:
        Math.max(...baselines.map((value) => value.action_usefulness)) +
        gate.minimum_action_usefulness_gain,
    },
    {
      check: "economic_alignment_gain",
      pass:
        treatment.economic_alignment >=
        Math.max(...baselines.map((value) => value.economic_alignment)) +
          gate.minimum_economic_alignment_gain,
      observed: treatment.economic_alignment,
      required:
        Math.max(...baselines.map((value) => value.economic_alignment)) +
        gate.minimum_economic_alignment_gain,
    },
    {
      check: "citation_correctness",
      pass: treatment.citation_correctness >= gate.minimum_citation_correctness,
      observed: treatment.citation_correctness,
      required: gate.minimum_citation_correctness,
    },
    {
      check: "qualification_recall",
      pass: treatment.qualification_recall >= gate.minimum_qualification_recall,
      observed: treatment.qualification_recall,
      required: gate.minimum_qualification_recall,
    },
    {
      check: "contradiction_recall",
      pass: treatment.contradiction_recall >= gate.minimum_contradiction_recall,
      observed: treatment.contradiction_recall,
      required: gate.minimum_contradiction_recall,
    },
    {
      check: "unsupported_claim_rate_non_inferiority",
      pass:
        treatment.unsupported_claim_rate <=
        Math.min(...baselines.map((value) => value.unsupported_claim_rate)),
      observed: treatment.unsupported_claim_rate,
      required_max: Math.min(...baselines.map((value) => value.unsupported_claim_rate)),
    },
    {
      check: "causal_overclaim_rate_non_inferiority",
      pass:
        treatment.causal_overclaim_rate <=
        Math.min(...baselines.map((value) => value.causal_overclaim_rate)),
      observed: treatment.causal_overclaim_rate,
      required_max: Math.min(...baselines.map((value) => value.causal_overclaim_rate)),
    },
    {
      check: "grader_disagreement",
      pass: treatment.grader_disagreement <= gate.maximum_grader_disagreement,
      observed: treatment.grader_disagreement,
      required_max: gate.maximum_grader_disagreement,
    },
    {
      check: "context_token_cost_ratio_vs_raw_rag",
      pass:
        contextCostRatio !== null &&
        contextCostRatio <= gate.maximum_context_token_cost_ratio_vs_raw_rag,
      observed: contextCostRatio,
      required_max: gate.maximum_context_token_cost_ratio_vs_raw_rag,
    },
  ];
  return { status: "EXECUTED", passed: checks.every((check) => check.pass), checks };
}

function buildFailures(retrievalGrades, retrievalSpecificationGrades, modelStatus) {
  const failures = [];
  for (const grade of retrievalGrades) {
    for (const metric of [
      "critical_evidence_recall",
      "qualification_recall",
      "contradiction_recall",
    ]) {
      if (grade[metric] !== null && grade[metric] < 1)
        failures.push({
          failure_id: `${grade.system_id}:${grade.scenario_id}:${metric}`,
          stage: "DETERMINISTIC_RETRIEVAL",
          system_id: grade.system_id,
          scenario_id: grade.scenario_id,
          metric,
          observed: grade[metric],
          severity: "EVALUATION_FINDING",
          disposition: "OPEN",
        });
    }
  }
  for (const grade of retrievalSpecificationGrades)
    if (!grade.deterministic_match)
      failures.push({
        failure_id: `retrieval-spec:${grade.retrieval_test_id}`,
        stage: "DETERMINISTIC_RETRIEVAL_SPECIFICATION",
        retrieval_test_id: grade.retrieval_test_id,
        severity: "QUERY_CLASSIFICATION_OR_REQUIRED_RETRIEVAL_MISMATCH",
        disposition: "OPEN",
      });
  if (modelStatus.status !== "EXECUTED")
    failures.push({
      failure_id: "model-comparisons:not-executed",
      stage: "MODEL_EXECUTION",
      severity: "BLOCKER_FOR_COMPARATIVE_CLAIMS",
      disposition: "OPEN",
      reason: modelStatus.reason,
    });
  return failures;
}

function markdownReport(report) {
  const systemLines = Object.entries(report.deterministic_retrieval.systems)
    .map(
      ([systemId, values]) =>
        `| ${systemId} | ${values.critical_evidence_recall ?? "N/A"} | ${values.qualification_recall ?? "N/A"} | ${values.contradiction_recall ?? "N/A"} | ${values.mean_context_token_cost} |`,
    )
    .join("\n");
  return (
    `# Professional Brain Benchmark v1\n\n` +
    `**Status:** ${report.benchmark_status}\n\n` +
    `**Baseline:** \`${report.baseline_commit}\`\n\n` +
    `**Scenarios:** ${report.scenarios.total} (${report.scenarios.existing} existing + ${report.scenarios.adversarial} additional adversarial)\n\n` +
    `## Execution boundary\n\n` +
    `Deterministic isolated retrieval checks executed. Model comparison status: **${report.model_comparisons.status}**. No production import occurred, and the full Professional Brain corpus tree was verified unchanged against the baseline commit.\n\n` +
    `## Deterministic retrieval results\n\n` +
    `These are retrieval measurements, not model-answer quality scores. Context token cost is a documented character-based estimate.\n\n` +
    `| System | Critical evidence recall | Qualification recall | Contradiction recall | Mean context token cost |\n` +
    `| --- | ---: | ---: | ---: | ---: |\n${systemLines}\n\n` +
    `Inherited retrieval specifications ran as query-only probes: ${report.deterministic_retrieval.retrieval_specification_query_probes.matched}/${report.deterministic_retrieval.retrieval_specification_query_probes.total} matched. This is not the source hardened-control 40/40 contract result.\n\n` +
    `## Comparative claim\n\n` +
    `Claims of superiority supported: **${report.claims_of_superiority_supported}**.\n\n` +
    `## Blockers and next action\n\n` +
    `${report.remaining_blockers.map((blocker) => `- ${blocker}`).join("\n")}\n\n` +
    `Next action: ${report.next_action}\n`
  );
}

async function run() {
  const [config, corpus] = await Promise.all([loadBenchmarkConfig(), loadCorpus()]);
  const baseline = await baselineManifest(config, corpus);
  const scenarios = corpus.pairs.map(({ scenario }) => scenario);
  const rubrics = corpus.pairs.map(({ rubric }) => rubric);
  const rubricById = new Map(rubrics.map((rubric) => [rubric.rubric_id, rubric]));
  const runId = sha256(
    `${config.baseline_commit}:${JSON.stringify(scenarios)}:${JSON.stringify(config.systems)}`,
  ).slice(0, 16);

  await writeJson(path.join(manifestRoot, "baseline-manifest.json"), baseline);
  await writeJsonl(path.join(manifestRoot, "scenario-manifest.jsonl"), scenarios);
  await writeJsonl(path.join(benchmarkRoot, "expected-rubrics.jsonl"), rubrics);

  const provider = providerConfiguration();
  await writeJson(
    path.join(manifestRoot, "model-configuration-manifest.json"),
    safeModelConfigurationManifest(provider),
  );

  const retrievals = [];
  const retrievalGrades = [];
  for (const scenario of scenarios) {
    const rubric = rubricById.get(scenario.rubric_ref);
    for (const system of config.systems) {
      const retrieval = retrieveForSystem({ system, scenario, corpus, config });
      retrievals.push(retrieval);
      retrievalGrades.push(scoreRetrieval({ scenario, rubric, retrieval }));
    }
  }
  const retrievalSpecificationGrades = corpus.retrievalSpecifications.map((specification) =>
    checkRetrievalSpecification(specification, corpus, config),
  );
  await writeJsonl(path.join(rawOutputRoot, "retrieved-context.jsonl"), retrievals);
  await writeJsonl(path.join(gradeRoot, "deterministic-retrieval-grades.jsonl"), retrievalGrades);
  await writeJsonl(
    path.join(gradeRoot, "retrieval-specification-grades.jsonl"),
    retrievalSpecificationGrades,
  );

  const modelRows = [];
  const graderRows = [];
  let modelStatus;
  if (!provider.executable) {
    for (const filePath of [
      path.join(rawOutputRoot, "model-answers.jsonl"),
      path.join(gradeRoot, "deterministic-model-grades.jsonl"),
      path.join(gradeRoot, "blinded-structured-grades.jsonl"),
    ])
      await rm(filePath, { force: true });
    modelStatus = {
      status: "NOT_EXECUTED",
      reason: provider.blockers.join(", "),
      systems: Object.fromEntries(
        config.systems.map((system) => [system.system_id, { status: "NOT_EXECUTED" }]),
      ),
    };
    await writeJson(path.join(rawOutputRoot, "model-comparisons.NOT_EXECUTED.json"), modelStatus);
    await writeJson(path.join(gradeRoot, "model-grades.NOT_EXECUTED.json"), modelStatus);
  } else {
    for (const filePath of [
      path.join(rawOutputRoot, "model-comparisons.NOT_EXECUTED.json"),
      path.join(gradeRoot, "model-grades.NOT_EXECUTED.json"),
      path.join(rawOutputRoot, "model-answers.jsonl"),
      path.join(gradeRoot, "deterministic-model-grades.jsonl"),
      path.join(gradeRoot, "blinded-structured-grades.jsonl"),
    ])
      await rm(filePath, { force: true });
    for (const retrieval of retrievals) {
      const scenario = scenarios.find(
        (candidate) => candidate.scenario_id === retrieval.scenario_id,
      );
      const rubric = rubricById.get(scenario.rubric_ref);
      const completion = await generateAnswer({ configuration: provider, scenario, retrieval });
      const deterministicGrade = scoreAnswerDeterministically({
        rubric,
        retrieval,
        answer: completion.parsed,
      });
      modelRows.push({
        run_id: runId,
        system_id: retrieval.system_id,
        scenario_id: scenario.scenario_id,
        model: provider.answerModel,
        answer: completion.parsed,
        raw_text: completion.raw_text,
        provider_response_id: completion.provider_response_id,
        usage: completion.usage,
        deterministic_grade: deterministicGrade,
      });
      for (let repetition = 1; repetition <= provider.repeatedGrades; repetition += 1) {
        const grade = await gradeAnswer({
          configuration: provider,
          scenario,
          retrieval,
          rubric,
          answer: completion.parsed,
          repetition,
        });
        graderRows.push({
          run_id: runId,
          blind_answer_id: grade.blind_answer_id,
          system_id: retrieval.system_id,
          scenario_id: scenario.scenario_id,
          grader_model: provider.graderModel,
          repetition,
          grade: grade.parsed,
          provider_response_id: grade.provider_response_id,
          usage: grade.usage,
        });
      }
    }
    modelStatus = {
      status: "EXECUTED",
      reason: null,
      systems: aggregateModelRows(modelRows, graderRows, config.systems),
    };
    await writeJsonl(
      path.join(rawOutputRoot, "model-answers.jsonl"),
      modelRows.map((row) =>
        Object.fromEntries(Object.entries(row).filter(([key]) => key !== "deterministic_grade")),
      ),
    );
    await writeJsonl(
      path.join(gradeRoot, "deterministic-model-grades.jsonl"),
      modelRows.map((row) => ({
        run_id: row.run_id,
        system_id: row.system_id,
        scenario_id: row.scenario_id,
        grade: row.deterministic_grade,
      })),
    );
    await writeJsonl(path.join(gradeRoot, "blinded-structured-grades.jsonl"), graderRows);
  }

  const deterministicAggregate = aggregateRetrievalGrades(retrievalGrades, config.systems);
  const superiorityGate = evaluateSuperiorityGate({
    config,
    scenarios,
    modelStatus,
    deterministicAggregate,
  });
  const failures = buildFailures(retrievalGrades, retrievalSpecificationGrades, modelStatus);
  const report = {
    report_version: "1.0",
    run_id: runId,
    run_date: configuredRunDate,
    benchmark_status:
      modelStatus.status === "EXECUTED"
        ? "EXECUTED"
        : "DETERMINISTIC_RETRIEVAL_EXECUTED_MODEL_COMPARISONS_NOT_EXECUTED",
    baseline_commit: config.baseline_commit,
    source_integrity: baseline.source_integrity,
    raw_rag_index: {
      source: "FROZEN_V0_2_JSONL_SOURCE_RECORDS",
      artifact_count: corpus.rawArtifactPaths.length,
      excluded_control_material:
        "EVALUATION_HELD_OUT_SCENARIO_RETRIEVAL_SEARCH_QUERY_CHALLENGE_CONTROL_RUBRIC_EXAM_AND_RELEASE_DECISION_PATHS",
      production_import: false,
    },
    systems_tested: config.systems.map((system) => system.system_id),
    scenarios: {
      total: scenarios.length,
      existing: scenarios.filter((scenario) => scenario.origin === "EXISTING_V0_3_HELD_OUT").length,
      adversarial: scenarios.filter((scenario) => scenario.origin === "ADDITIONAL_ADVERSARIAL_V1")
        .length,
    },
    metrics: metricNames,
    deterministic_retrieval: {
      status: "EXECUTED",
      systems: deterministicAggregate,
      retrieval_specification_query_probes: {
        total: retrievalSpecificationGrades.length,
        matched: retrievalSpecificationGrades.filter((grade) => grade.deterministic_match).length,
        mismatched: retrievalSpecificationGrades.filter((grade) => !grade.deterministic_match)
          .length,
        interpretation:
          "Query-only classifier and required-retrieval probes; not the source hardened-control 40/40 contract run.",
      },
    },
    model_comparisons: modelStatus,
    claims_of_superiority_supported:
      superiorityGate.status === "NOT_EXECUTED"
        ? "NOT_EXECUTED"
        : superiorityGate.passed
          ? "YES"
          : "NO",
    superiority_gate: superiorityGate,
    superiority_note:
      modelStatus.status === "EXECUTED"
        ? "Execution alone does not establish superiority; use the blinded grades, uncertainty, and failure registry."
        : "No model answers or blinded judgment grades exist, so retrieval measurements cannot support a superiority claim.",
    corpus_modified: baseline.corpus_modified,
    production_import: false,
    failure_registry_entries: failures.length,
    remaining_blockers:
      modelStatus.status === "EXECUTED"
        ? ["Qualified human review and release decisions remain outside this benchmark."]
        : [
            "No explicitly authorized benchmark model and grader configuration was available.",
            "Judgment metrics, citation behavior, answer calibration, and comparative model claims remain unexecuted.",
          ],
    next_action:
      modelStatus.status === "EXECUTED"
        ? "Review blinded grader disagreement and all failures before making any comparative claim."
        : "Provide an explicitly authorized answer model, grader configuration, endpoint, and credential, then rerun evaluation/professional-brain/run.mjs.",
  };
  await writeJson(path.join(reportRoot, "aggregate-report.json"), report);
  await writeJsonl(path.join(reportRoot, "failure-registry.jsonl"), failures);
  await writeJson(path.join(reportRoot, "run-manifest.json"), {
    run_id: runId,
    run_date: configuredRunDate,
    baseline_commit: config.baseline_commit,
    scenario_count: scenarios.length,
    system_count: config.systems.length,
    deterministic_context_count: retrievals.length,
    model_execution_status: modelStatus.status,
    production_import: false,
    corpus_modified: baseline.corpus_modified,
    source_integrity_verified_against_baseline:
      baseline.source_integrity.verified_against_git_baseline,
  });
  const reportMarkdown = markdownReport(report);
  await mkdir(reportRoot, { recursive: true });
  await writeFile(path.join(reportRoot, "aggregate-report.md"), reportMarkdown, "utf8");
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}

await run();
