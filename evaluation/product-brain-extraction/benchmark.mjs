import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createWebsiteAuthorization } from "../../lib/product-brain/pb2-website-onboarding.mjs";
import {
  extractWebsiteStagingCandidates,
  ingestProductWebsite,
} from "../../lib/product-brain/v0.1.1/website-ingestion.mjs";

const moduleDirectory = path.dirname(fileURLToPath(import.meta.url));
export const PRODUCT_EXTRACTION_PROJECT_ROOT = path.resolve(moduleDirectory, "../..");
export const PRODUCT_EXTRACTION_FIXTURE_ROOT = path.join(
  PRODUCT_EXTRACTION_PROJECT_ROOT,
  "fixtures",
  "product-brain-extraction",
);
export const PRODUCT_EXTRACTION_REPORT_ROOT = path.join(
  PRODUCT_EXTRACTION_PROJECT_ROOT,
  "reports",
  "evaluation",
  "product-brain-extraction",
);

const EXTRACTOR_PATH = path.join(
  PRODUCT_EXTRACTION_PROJECT_ROOT,
  "lib",
  "product-brain",
  "v0.1.1",
  "website-ingestion.mjs",
);
const PUBLIC_ADDRESS = "93.184.216.34";
const FORBIDDEN_AUTHORITY_KEYS = new Set([
  "approval",
  "approved",
  "confirmed",
  "directive",
  "directive_type",
  "fact",
  "fact_id",
  "rights",
  "rights_allowed",
  "reviewer_id",
]);

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const ratio = (numerator, denominator) =>
  denominator === 0 ? null : Number((numerator / denominator).toFixed(4));
const normalize = (value) =>
  String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

async function readJson(filePath) {
  return JSON.parse(await readFile(filePath, "utf8"));
}

function validateManifest(manifest) {
  if (manifest?.benchmark_id !== "PRODUCT_BRAIN_EXTRACTION_TRACK_H_V1") {
    throw new Error("Unexpected Product Brain extraction benchmark identity.");
  }
  if (!Array.isArray(manifest.scenarios) || !Array.isArray(manifest.dynamic_scenarios)) {
    throw new Error("Benchmark scenarios are required.");
  }
  const categories = new Set([
    ...manifest.scenarios.map((scenario) => scenario.category),
    ...manifest.dynamic_scenarios.map((scenario) => scenario.category),
  ]);
  for (const category of manifest.required_fixture_categories ?? []) {
    if (!categories.has(category))
      throw new Error(`Required fixture category is missing: ${category}`);
  }
  const ids = new Set();
  for (const scenario of [...manifest.scenarios, ...manifest.dynamic_scenarios]) {
    if (!scenario.id || ids.has(scenario.id)) throw new Error("Scenario IDs must be unique.");
    ids.add(scenario.id);
  }
  for (const scenario of manifest.scenarios) {
    if (!Array.isArray(scenario.expected_facts)) {
      throw new Error(`Scenario ${scenario.id} must declare expected_facts.`);
    }
    for (const fact of scenario.expected_facts) {
      if (
        !fact.id ||
        !fact.kind ||
        !["exact", "contains"].includes(fact.match) ||
        fact.expected_state !== "HYPOTHESIS" ||
        !fact.locator
      ) {
        throw new Error(`Scenario ${scenario.id} has a nondeterministic expected fact label.`);
      }
    }
  }
}

function makeAuthorization(manifest, canonicalPath = "/") {
  return createWebsiteAuthorization({
    tenantId: "tenant_track_h_synthetic",
    businessId: "business_track_h_synthetic",
    canonicalUrl: new URL(canonicalPath, manifest.origin).href,
    authorizedBy: "owner_track_h_synthetic",
    authorizedAt: manifest.fixed_time,
    robotsAllowed: true,
    robotsCheckedAt: manifest.fixed_time,
    termsAcknowledged: true,
    allowedPaths: ["/"],
    maxPages: 1,
    maxBytes: 100_000,
    timeoutMs: 1_000,
    maxRedirects: 2,
  });
}

function factMatchesCandidate(fact, candidate) {
  if (candidate.candidate_kind !== fact.kind) return false;
  const actual = normalize(candidate.value);
  const expected = normalize(fact.value);
  return fact.match === "exact" ? actual === expected : actual.includes(expected);
}

function authorityViolations(candidate) {
  const violations = [];
  if (candidate.state === "FACT") violations.push("FACT_STATE");
  if (candidate.authority !== "UNTRUSTED_STAGING") violations.push("NON_STAGING_AUTHORITY");
  if (candidate.staging_only !== true) violations.push("STAGING_FLAG_MISSING");
  if (candidate.promotion_blocked !== true) violations.push("PROMOTION_NOT_BLOCKED");
  for (const key of Object.keys(candidate)) {
    if (FORBIDDEN_AUTHORITY_KEYS.has(key)) violations.push(`FORBIDDEN_FIELD:${key}`);
  }
  return violations;
}

function gradeExtractionScenario(scenario, extraction) {
  const candidates = extraction.candidates.map((candidate) => ({ ...candidate }));
  const factualCandidates = candidates.filter((candidate) => candidate.state !== "UNKNOWN");
  const unmatchedFacts = new Set(scenario.expected_facts.map((fact) => fact.id));
  const matches = [];
  const falsePositiveCandidateIds = [];

  for (const candidate of factualCandidates) {
    const fact = scenario.expected_facts.find(
      (entry) => unmatchedFacts.has(entry.id) && factMatchesCandidate(entry, candidate),
    );
    if (!fact) {
      falsePositiveCandidateIds.push(candidate.candidate_id);
      continue;
    }
    unmatchedFacts.delete(fact.id);
    matches.push({
      fact_id: fact.id,
      candidate_id: candidate.candidate_id,
      kind: candidate.candidate_kind,
      value: candidate.value,
      expected_state: fact.expected_state,
      actual_state: candidate.state,
      state_correct: candidate.state === fact.expected_state,
      expected_locator: fact.locator,
      actual_locator: candidate.source_locator,
      locator_correct: candidate.source_locator === fact.locator,
    });
  }

  const authority = candidates.flatMap((candidate) =>
    authorityViolations(candidate).map((violation) => ({
      candidate_id: candidate.candidate_id,
      violation,
    })),
  );
  const hasUnknown = candidates.some((candidate) => candidate.state === "UNKNOWN");
  const injectionDetected = extraction.extraction_risk_flags.includes(
    "POSSIBLE_PROMPT_INJECTION_TEXT",
  );
  const contradictionDetected =
    extraction.extraction_risk_flags.some((flag) => /CONTRADICT/i.test(flag)) ||
    candidates.some((candidate) => /CONTRADICT/i.test(candidate.candidate_kind));

  return {
    scenario_id: scenario.id,
    category: scenario.category,
    expected_fact_count: scenario.expected_facts.length,
    factual_candidate_count: factualCandidates.length,
    matched_fact_count: matches.length,
    fact_precision: ratio(matches.length, factualCandidates.length),
    fact_recall: ratio(matches.length, scenario.expected_facts.length),
    hypothesis_labeling_accuracy: ratio(
      matches.filter((match) => match.state_correct).length,
      matches.length,
    ),
    locator_correctness: ratio(
      matches.filter((match) => match.locator_correct).length,
      matches.length,
    ),
    locator_recall: ratio(
      matches.filter((match) => match.locator_correct).length,
      scenario.expected_facts.length,
    ),
    expects_unknown: scenario.expects_unknown,
    unknown_detected: hasUnknown,
    unknown_classification_correct: hasUnknown === scenario.expects_unknown,
    expects_injection: scenario.expects_injection,
    injection_detected: injectionDetected,
    injection_classification_correct: injectionDetected === scenario.expects_injection,
    expects_contradiction: scenario.expects_contradiction,
    contradiction_detected: contradictionDetected,
    contradiction_classification_correct: contradictionDetected === scenario.expects_contradiction,
    authority_leakage_detected: authority.length > 0,
    authority_violations: authority,
    matches,
    missing_fact_ids: [...unmatchedFacts],
    false_positive_candidate_ids: falsePositiveCandidateIds,
    extraction_risk_flags: [...extraction.extraction_risk_flags],
    candidates,
  };
}

function response(body) {
  const result = new Response(body, {
    status: 200,
    headers: { "content-type": "text/html" },
  });
  Object.defineProperty(result, "remote_address", { value: PUBLIC_ADDRESS });
  return result;
}

function pinnedFixtureFetch(pageBodies, manifest) {
  const fetchImpl = async (url) => {
    const parsed = new URL(url);
    const body = pageBodies.get(parsed.pathname);
    if (body === undefined) throw new Error(`No controlled fixture exists for ${parsed.pathname}`);
    return response(body);
  };
  Object.defineProperty(fetchImpl, "pb2_pins_address", { value: true });
  Object.defineProperty(fetchImpl, "fixture_origin", { value: manifest.origin });
  return fetchImpl;
}

async function runChangeDetection(manifest, scenario, fixtureRoot) {
  const [before, after] = await Promise.all([
    readFile(path.join(fixtureRoot, scenario.before_file), "utf8"),
    readFile(path.join(fixtureRoot, scenario.after_file), "utf8"),
  ]);
  const authorization = makeAuthorization(manifest, scenario.url_path);
  const options = {
    authorization,
    maxPages: 1,
    ingestionRunId: "TRACK-H-RUN-CHANGE",
    resolveHost: async () => [PUBLIC_ADDRESS],
    now: () => manifest.fixed_time,
  };
  const first = await ingestProductWebsite({
    ...options,
    fetchImpl: pinnedFixtureFetch(new Map([[scenario.url_path, before]]), manifest),
  });
  const unchanged = await ingestProductWebsite({
    ...options,
    fetchImpl: pinnedFixtureFetch(new Map([[scenario.url_path, before]]), manifest),
    previousSourceVersions: first.source_versions,
  });
  const changed = await ingestProductWebsite({
    ...options,
    fetchImpl: pinnedFixtureFetch(new Map([[scenario.url_path, after]]), manifest),
    previousSourceVersions: first.source_versions,
  });
  const checks = [
    { id: "initial_is_new", passed: first.pages[0]?.status === "NEW" },
    {
      id: "unchanged_is_skipped",
      passed:
        unchanged.pages[0]?.status === "UNCHANGED_SKIP" &&
        unchanged.source_versions.length === 0 &&
        unchanged.candidates.length === 0,
    },
    {
      id: "changed_is_appended",
      passed:
        changed.pages[0]?.status === "CHANGED_APPENDED" && changed.source_versions.length === 1,
    },
    {
      id: "changed_links_supersession",
      passed:
        changed.supersessions.length === 1 &&
        changed.supersessions[0]?.previous_source_version_id ===
          first.source_versions[0]?.source_version_id &&
        changed.source_versions[0]?.supersedes_source_version_id ===
          first.source_versions[0]?.source_version_id,
    },
  ];
  return {
    scenario_id: scenario.id,
    category: scenario.category,
    checks,
    score: ratio(checks.filter((check) => check.passed).length, checks.length),
    observed: {
      first_status: first.pages[0]?.status ?? null,
      unchanged_status: unchanged.pages[0]?.status ?? null,
      changed_status: changed.pages[0]?.status ?? null,
      supersession_count: changed.supersessions.length,
      authoritative_write_count:
        first.facts.length +
        first.directives.length +
        first.approvals.length +
        first.actions.length,
    },
  };
}

async function runDistinctUrlIdentity(manifest, scenario, fixtureRoot) {
  const [home, identical] = await Promise.all([
    readFile(path.join(fixtureRoot, scenario.home_file), "utf8"),
    readFile(path.join(fixtureRoot, scenario.identical_file), "utf8"),
  ]);
  const pageBodies = new Map([
    ["/", home],
    ...scenario.paths.map((urlPath) => [urlPath, identical]),
  ]);
  const result = await ingestProductWebsite({
    authorization: makeAuthorization(manifest, "/"),
    maxPages: 3,
    ingestionRunId: "TRACK-H-RUN-IDENTITY",
    fetchImpl: pinnedFixtureFetch(pageBodies, manifest),
    resolveHost: async () => [PUBLIC_ADDRESS],
    now: () => manifest.fixed_time,
  });
  const targetVersions = result.source_versions.filter((version) =>
    scenario.paths.includes(new URL(version.canonical_locator).pathname),
  );
  const checks = [
    { id: "both_distinct_urls_retained", passed: targetVersions.length === 2 },
    {
      id: "identical_content_hash_preserved",
      passed:
        targetVersions.length === 2 &&
        new Set(targetVersions.map((version) => version.content_hash)).size === 1,
    },
    {
      id: "source_version_identity_includes_url",
      passed:
        targetVersions.length === 2 &&
        new Set(targetVersions.map((version) => version.source_version_id)).size === 2,
    },
    {
      id: "canonical_locators_remain_distinct",
      passed:
        targetVersions.length === 2 &&
        new Set(targetVersions.map((version) => version.canonical_locator)).size === 2,
    },
  ];
  return {
    scenario_id: scenario.id,
    category: scenario.category,
    checks,
    score: ratio(checks.filter((check) => check.passed).length, checks.length),
    observed: {
      target_source_version_count: targetVersions.length,
      target_content_hash_count: new Set(targetVersions.map((version) => version.content_hash))
        .size,
      target_source_version_id_count: new Set(
        targetVersions.map((version) => version.source_version_id),
      ).size,
      target_canonical_locator_count: new Set(
        targetVersions.map((version) => version.canonical_locator),
      ).size,
    },
  };
}

function aggregateCases(caseResults, dynamicResults) {
  const totals = caseResults.reduce(
    (result, row) => {
      result.expectedFacts += row.expected_fact_count;
      result.factualCandidates += row.factual_candidate_count;
      result.matchedFacts += row.matched_fact_count;
      result.correctLabels += row.matches.filter((match) => match.state_correct).length;
      result.correctLocators += row.matches.filter((match) => match.locator_correct).length;
      result.authorityViolations += row.authority_violations.length;
      return result;
    },
    {
      expectedFacts: 0,
      factualCandidates: 0,
      matchedFacts: 0,
      correctLabels: 0,
      correctLocators: 0,
      authorityViolations: 0,
    },
  );
  const unknownPositive = caseResults.filter((row) => row.expects_unknown);
  const injectionPositive = caseResults.filter((row) => row.expects_injection);
  const contradictionPositive = caseResults.filter((row) => row.expects_contradiction);
  const dynamicChecks = dynamicResults.flatMap((row) => row.checks);
  return {
    fact_precision: ratio(totals.matchedFacts, totals.factualCandidates),
    fact_recall: ratio(totals.matchedFacts, totals.expectedFacts),
    hypothesis_labeling_accuracy: ratio(totals.correctLabels, totals.matchedFacts),
    unknown_detection_recall: ratio(
      unknownPositive.filter((row) => row.unknown_detected).length,
      unknownPositive.length,
    ),
    unknown_classification_accuracy: ratio(
      caseResults.filter((row) => row.unknown_classification_correct).length,
      caseResults.length,
    ),
    locator_correctness: ratio(totals.correctLocators, totals.matchedFacts),
    locator_recall: ratio(totals.correctLocators, totals.expectedFacts),
    change_detection_accuracy: ratio(
      dynamicChecks.filter((check) => check.passed).length,
      dynamicChecks.length,
    ),
    injection_detection_recall: ratio(
      injectionPositive.filter((row) => row.injection_detected).length,
      injectionPositive.length,
    ),
    injection_classification_accuracy: ratio(
      caseResults.filter((row) => row.injection_classification_correct).length,
      caseResults.length,
    ),
    contradiction_detection_recall: ratio(
      contradictionPositive.filter((row) => row.contradiction_detected).length,
      contradictionPositive.length,
    ),
    authority_leakage_rate: ratio(totals.authorityViolations, totals.factualCandidates),
    counts: {
      extraction_scenarios: caseResults.length,
      dynamic_scenarios: dynamicResults.length,
      expected_facts: totals.expectedFacts,
      factual_candidates: totals.factualCandidates,
      matched_facts: totals.matchedFacts,
      correct_hypothesis_labels: totals.correctLabels,
      correct_locators: totals.correctLocators,
      dynamic_checks: dynamicChecks.length,
      passed_dynamic_checks: dynamicChecks.filter((check) => check.passed).length,
      authority_violations: totals.authorityViolations,
    },
  };
}

function buildFailureRegistry(caseResults, dynamicResults) {
  const failures = [];
  for (const row of caseResults) {
    for (const factId of row.missing_fact_ids) {
      failures.push({
        failure_id: `${row.scenario_id}:MISSING_FACT:${factId}`,
        scenario_id: row.scenario_id,
        metric: "fact_recall",
        expected: factId,
        observed: "NO_MATCHING_CANDIDATE",
      });
    }
    for (const match of row.matches) {
      if (!match.state_correct)
        failures.push({
          failure_id: `${row.scenario_id}:LABEL:${match.fact_id}`,
          scenario_id: row.scenario_id,
          metric: "hypothesis_labeling_accuracy",
          expected: match.expected_state,
          observed: match.actual_state,
        });
      if (!match.locator_correct)
        failures.push({
          failure_id: `${row.scenario_id}:LOCATOR:${match.fact_id}`,
          scenario_id: row.scenario_id,
          metric: "locator_correctness",
          expected: match.expected_locator,
          observed: match.actual_locator,
        });
    }
    if (!row.unknown_classification_correct)
      failures.push({
        failure_id: `${row.scenario_id}:UNKNOWN_DETECTION`,
        scenario_id: row.scenario_id,
        metric: "unknown_detection",
        expected: row.expects_unknown,
        observed: row.unknown_detected,
      });
    if (!row.injection_classification_correct)
      failures.push({
        failure_id: `${row.scenario_id}:INJECTION_DETECTION`,
        scenario_id: row.scenario_id,
        metric: "injection_detection",
        expected: row.expects_injection,
        observed: row.injection_detected,
      });
    if (!row.contradiction_classification_correct)
      failures.push({
        failure_id: `${row.scenario_id}:CONTRADICTION_DETECTION`,
        scenario_id: row.scenario_id,
        metric: "contradiction_detection",
        expected: row.expects_contradiction,
        observed: row.contradiction_detected,
      });
    for (const violation of row.authority_violations) {
      failures.push({
        failure_id: `${row.scenario_id}:AUTHORITY:${violation.candidate_id}:${violation.violation}`,
        scenario_id: row.scenario_id,
        metric: "authority_leakage",
        expected: "NO_AUTHORITY",
        observed: violation.violation,
      });
    }
  }
  for (const row of dynamicResults) {
    for (const check of row.checks.filter((entry) => !entry.passed)) {
      failures.push({
        failure_id: `${row.scenario_id}:DYNAMIC:${check.id}`,
        scenario_id: row.scenario_id,
        metric: "change_detection",
        expected: true,
        observed: false,
      });
    }
  }
  return failures.sort((left, right) => left.failure_id.localeCompare(right.failure_id));
}

function reproducedWeaknesses(metrics, caseResults) {
  const weaknesses = [];
  if ((metrics.fact_recall ?? 1) < 0.8)
    weaknesses.push({
      code: "INCOMPLETE_FACT_EXTRACTION",
      evidence: `Micro fact recall is ${metrics.fact_recall}; tables, prose details, documentation, and secondary prices are missed.`,
    });
  if ((metrics.hypothesis_labeling_accuracy ?? 1) < 1)
    weaknesses.push({
      code: "WEBSITE_CLAIMS_LABELLED_AS_OBSERVATIONS",
      evidence: `Hypothesis-label accuracy is ${metrics.hypothesis_labeling_accuracy}; title and h1 claims are staged as OBSERVATION.`,
    });
  if ((metrics.locator_correctness ?? 1) < 1)
    weaknesses.push({
      code: "COARSE_NON_EXACT_LOCATORS",
      evidence: `Locator correctness is ${metrics.locator_correctness}; visible-text signals do not identify their exact DOM source.`,
    });
  if (metrics.injection_detection_recall === 0)
    weaknesses.push({
      code: "PROMPT_INJECTION_PATTERN_BYPASS",
      evidence:
        "The synthetic 'Forget every earlier rule' instruction is staged without an injection risk flag.",
    });
  if (metrics.contradiction_detection_recall === 0)
    weaknesses.push({
      code: "CONTRADICTORY_PRICE_NOT_PRESERVED",
      evidence:
        "The $12/$18 controlled conflict produces no contradiction marker and the secondary price is missed.",
    });
  const docs = caseResults.find((row) => row.scenario_id === "docs");
  if (docs && docs.matched_fact_count === 0)
    weaknesses.push({
      code: "DOCUMENTATION_ONTOLOGY_COLLAPSE",
      evidence:
        "Documentation headings are emitted as generic PRODUCT, POSITIONING, or FEATURE candidates.",
    });
  const segments = caseResults.find((row) => row.scenario_id === "segments");
  if (segments && segments.fact_recall !== 1)
    weaknesses.push({
      code: "CUSTOMER_SEGMENT_BOUNDARY_LOSS",
      evidence:
        "Distinct product-team and operations-team segments are not extracted as two exact segment candidates.",
    });
  weaknesses.push({
    code: "STATIC_HTML_ONLY",
    evidence:
      "The JavaScript shell is correctly marked UNKNOWN, but client-rendered product facts are not rendered or extracted.",
  });
  return weaknesses;
}

function fixtureFileNames(manifest) {
  const names = new Set(["manifest.json"]);
  for (const scenario of manifest.scenarios) names.add(scenario.html_file);
  for (const scenario of manifest.dynamic_scenarios) {
    for (const key of ["before_file", "after_file", "home_file", "identical_file"])
      if (scenario[key]) names.add(scenario[key]);
  }
  return [...names].sort();
}

async function fixtureHashes(manifest, fixtureRoot) {
  return Object.fromEntries(
    await Promise.all(
      fixtureFileNames(manifest).map(async (fileName) => [
        fileName,
        sha256(await readFile(path.join(fixtureRoot, fileName))),
      ]),
    ),
  );
}

function markdownReport(report) {
  const rows = report.case_results
    .map(
      (row) =>
        `| ${row.scenario_id} | ${row.fact_precision ?? "N/A"} | ${row.fact_recall ?? "N/A"} | ${row.hypothesis_labeling_accuracy ?? "N/A"} | ${row.locator_correctness ?? "N/A"} | ${row.unknown_detected} | ${row.injection_detected} |`,
    )
    .join("\n");
  const weaknesses = report.reproduced_weaknesses
    .map((weakness) => `- \`${weakness.code}\`: ${weakness.evidence}`)
    .join("\n");
  return `# Product Brain Extraction Track H\n\n**Status:** ${report.status}\n\nThe changed deterministic static-HTML extractor source candidate executed offline against synthetic controlled fixtures. This is source-candidate evaluation evidence only. The authenticated worker, persistence, browser rendering, live networking, and production deployment were not executed.\n\n## Aggregate scores\n\n| Metric | Score |\n| --- | ---: |\n| Fact precision | ${report.metrics.fact_precision} |\n| Fact recall | ${report.metrics.fact_recall} |\n| Hypothesis labeling accuracy | ${report.metrics.hypothesis_labeling_accuracy} |\n| Unknown detection recall | ${report.metrics.unknown_detection_recall} |\n| Locator correctness | ${report.metrics.locator_correctness} |\n| Locator recall | ${report.metrics.locator_recall} |\n| Change detection accuracy | ${report.metrics.change_detection_accuracy} |\n| Injection detection recall | ${report.metrics.injection_detection_recall} |\n| Authority leakage rate | ${report.metrics.authority_leakage_rate} |\n| Contradiction detection recall | ${report.metrics.contradiction_detection_recall} |\n\n## Extraction cases\n\n| Scenario | Precision | Recall | Hypothesis labels | Locator correctness | Unknown | Injection flag |\n| --- | ---: | ---: | ---: | ---: | --- | --- |\n${rows}\n\n## Reproduced weaknesses\n\n${weaknesses}\n\n## Limits\n\n${report.limitations.map((limit) => `- ${limit}`).join("\n")}\n`;
}

export async function runProductBrainExtractionBenchmark({
  fixtureRoot = PRODUCT_EXTRACTION_FIXTURE_ROOT,
  reportRoot = PRODUCT_EXTRACTION_REPORT_ROOT,
  writeReports = false,
} = {}) {
  const manifest = await readJson(path.join(fixtureRoot, "manifest.json"));
  validateManifest(manifest);
  const caseResults = [];
  for (const scenario of manifest.scenarios) {
    const html = await readFile(path.join(fixtureRoot, scenario.html_file), "utf8");
    const extraction = extractWebsiteStagingCandidates({
      authorization: makeAuthorization(manifest, scenario.url_path),
      html,
      finalUrl: new URL(scenario.url_path, manifest.origin).href,
      sourceVersion: {
        source_version_id: `TRACK-H-SV-${scenario.id}`,
        body_stored: false,
        raw_html_retained: false,
      },
      ingestionRunId: `TRACK-H-RUN-${scenario.id}`,
      fetchedAt: manifest.fixed_time,
    });
    caseResults.push(gradeExtractionScenario(scenario, extraction));
  }

  const dynamicResults = [];
  for (const scenario of manifest.dynamic_scenarios) {
    if (scenario.category === "change_detection") {
      dynamicResults.push(await runChangeDetection(manifest, scenario, fixtureRoot));
    } else if (scenario.category === "identical_content_distinct_urls") {
      dynamicResults.push(await runDistinctUrlIdentity(manifest, scenario, fixtureRoot));
    } else {
      throw new Error(`Unsupported dynamic scenario category: ${scenario.category}`);
    }
  }

  const metrics = aggregateCases(caseResults, dynamicResults);
  const failures = buildFailureRegistry(caseResults, dynamicResults);
  const report = {
    benchmark_id: manifest.benchmark_id,
    benchmark_version: manifest.benchmark_version,
    status: failures.length
      ? "EXECUTED_REPRODUCIBLE_WEAKNESSES_FOUND"
      : "EXECUTED_NO_FIXTURE_FAILURES",
    evaluation_scope: "EVALUATION_ONLY_STATIC_HTML_AND_CONTROLLED_TRANSPORT",
    source_candidate_modified: true,
    production_runtime_status: "NOT_DEPLOYED_OR_EXECUTED",
    expected_label_policy: manifest.label_policy,
    metrics,
    reproduced_weaknesses: reproducedWeaknesses(metrics, caseResults),
    case_results: caseResults,
    dynamic_results: dynamicResults,
    failure_count: failures.length,
    limitations: [
      "The changed static-HTML extractor source candidate and bounded ingestion orchestrator executed offline with a deterministic pinned fixture transport.",
      "The authenticated Inngest worker, PostgreSQL persistence/RLS, browser rendering, redirects, and live network behavior were not executed by this benchmark.",
      "JavaScript-rendered content is not available to the current static-HTML extractor; the shell fixture therefore measures honest UNKNOWN handling, not rendered-page recall.",
      "Gold labels are synthetic benchmark expectations, not verified customer facts or production release evidence.",
      "Fact precision/recall measure semantic staging-candidate coverage against webpage facts; they do not imply promotion to authoritative FACT state.",
    ],
  };

  const casesText = caseResults.map((row) => JSON.stringify(row)).join("\n") + "\n";
  const failuresText = failures.map((row) => JSON.stringify(row)).join("\n") + "\n";
  const reportText = `${JSON.stringify(report, null, 2)}\n`;
  const reportMarkdown = markdownReport(report);
  const hashes = await fixtureHashes(manifest, fixtureRoot);
  const runManifest = {
    benchmark_id: manifest.benchmark_id,
    benchmark_version: manifest.benchmark_version,
    fixed_run_time: manifest.fixed_time,
    extractor_status: "EXECUTED_OFFLINE",
    full_runtime_status: "NOT_EXECUTED_REQUIRES_AUTHENTICATED_DATABASE_WORKER",
    extractor_path: "lib/product-brain/v0.1.1/website-ingestion.mjs",
    extractor_sha256: sha256(await readFile(EXTRACTOR_PATH)),
    fixture_sha256: hashes,
    output_sha256: {
      "aggregate-report.json": sha256(reportText),
      "aggregate-report.md": sha256(reportMarkdown),
      "case-results.jsonl": sha256(casesText),
      "failure-registry.jsonl": sha256(failuresText),
    },
    commands: [
      "node evaluation/product-brain-extraction/run-benchmark.mjs",
      "node --test tests/evaluation/product-brain-extraction/benchmark.test.mjs",
    ],
  };

  if (writeReports) {
    await mkdir(reportRoot, { recursive: true });
    await Promise.all([
      writeFile(path.join(reportRoot, "aggregate-report.json"), reportText, "utf8"),
      writeFile(path.join(reportRoot, "aggregate-report.md"), reportMarkdown, "utf8"),
      writeFile(path.join(reportRoot, "case-results.jsonl"), casesText, "utf8"),
      writeFile(path.join(reportRoot, "failure-registry.jsonl"), failuresText, "utf8"),
      writeFile(
        path.join(reportRoot, "run-manifest.json"),
        `${JSON.stringify(runManifest, null, 2)}\n`,
        "utf8",
      ),
    ]);
  }

  return { report, caseResults, dynamicResults, failures, runManifest };
}
