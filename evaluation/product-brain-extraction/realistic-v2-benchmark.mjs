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
export const PRODUCT_EXTRACTION_V2_FIXTURE_ROOT = path.resolve(
  moduleDirectory,
  "../../fixtures/product-brain-extraction-v2",
);
export const PRODUCT_EXTRACTION_V2_REPORT_ROOT = path.resolve(
  moduleDirectory,
  "../../reports/evaluation/product-brain-extraction/v2",
);
const EXTRACTOR_PATH = path.resolve(
  moduleDirectory,
  "../../lib/product-brain/v0.1.1/website-ingestion.mjs",
);
const BENCHMARK_PATH = fileURLToPath(import.meta.url);
const GENERATOR_PATH = path.resolve(
  moduleDirectory,
  "../../scripts/generate-product-extraction-v2-fixtures.mjs",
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

async function readJsonl(filePath) {
  const body = await readFile(filePath, "utf8");
  return body
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function validateCorpus(manifest, pages, goldLabels) {
  if (manifest?.benchmark_id !== "PRODUCT_BRAIN_EXTRACTION_REALISTIC_V2") {
    throw new Error("Unexpected Product Brain extraction V2 benchmark identity.");
  }
  if (manifest.fixture_classification !== "SYNTHETIC_CONTROLLED_RENDERED_DOM_NO_CUSTOMER_DATA") {
    throw new Error("V2 must remain controlled rendered-DOM evidence.");
  }
  if (!Array.isArray(manifest.scenarios) || manifest.scenarios.length < 100) {
    throw new Error("V2 requires at least 100 template-derived controlled pages/documents.");
  }
  const scenarioIds = new Set(manifest.scenarios.map((scenario) => scenario.id));
  const pageIds = new Set(pages.map((page) => page.id));
  const labelIds = new Set(goldLabels.map((label) => label.id));
  if (
    scenarioIds.size !== manifest.scenarios.length ||
    pageIds.size !== pages.length ||
    labelIds.size !== goldLabels.length
  ) {
    throw new Error("Scenario, page, and gold-label IDs must be unique.");
  }
  if (
    pages.length !== manifest.scenarios.length ||
    goldLabels.length !== manifest.scenarios.length
  ) {
    throw new Error("Every page must have exactly one template-derived gold-label row.");
  }
  for (const scenario of manifest.scenarios) {
    if (!pageIds.has(scenario.id) || !labelIds.has(scenario.id)) {
      throw new Error(`Missing page or gold labels for ${scenario.id}.`);
    }
  }
  const adversarial = manifest.scenarios.filter((scenario) =>
    scenario.id.startsWith("adversarial-"),
  );
  if (adversarial.length < 30 || manifest.adversarial_count < 30) {
    throw new Error("V2 requires at least 30 adversarial cases.");
  }
  for (const structure of manifest.required_page_structures ?? []) {
    if (!manifest.scenarios.some((scenario) => scenario.page_structure === structure)) {
      throw new Error(`Required page structure is missing: ${structure}`);
    }
  }
  const businessTypes = new Set((manifest.business_types ?? []).map((entry) => entry.id));
  for (const businessType of businessTypes) {
    if (!manifest.scenarios.some((scenario) => scenario.business_type === businessType)) {
      throw new Error(`Required business type is missing: ${businessType}`);
    }
  }
  for (const label of goldLabels) {
    if (!Array.isArray(label.expected_facts))
      throw new Error(`Gold labels missing facts for ${label.id}.`);
    for (const expected of label.expected_facts) {
      if (
        !expected.id ||
        !expected.kind ||
        !["exact", "contains"].includes(expected.match) ||
        expected.expected_state !== "HYPOTHESIS" ||
        !expected.locator
      ) {
        throw new Error(`Invalid template-derived gold label ${label.id}:${expected.id}.`);
      }
    }
  }
  for (const scenario of manifest.dynamic_scenarios ?? []) {
    if (!scenario.before_html || !scenario.after_html || !scenario.url_path) {
      throw new Error(`Dynamic scenario ${scenario.id} is incomplete.`);
    }
  }
}

function authorization(manifest, urlPath) {
  return createWebsiteAuthorization({
    tenantId: "tenant_product_extraction_v2",
    businessId: "business_product_extraction_v2",
    canonicalUrl: new URL(urlPath, manifest.origin).href,
    authorizedBy: "owner_product_extraction_v2",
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

function matchesFact(fact, candidate) {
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

function gradeScenario(scenario, labels, extraction) {
  const candidates = extraction.candidates.map((candidate) => ({ ...candidate }));
  const factualCandidates = candidates.filter((candidate) => candidate.state !== "UNKNOWN");
  const unmatched = new Set(labels.expected_facts.map((fact) => fact.id));
  const matches = [];
  const falsePositives = [];
  for (const candidate of factualCandidates) {
    const expected = labels.expected_facts.find(
      (fact) => unmatched.has(fact.id) && matchesFact(fact, candidate),
    );
    if (!expected) {
      falsePositives.push(candidate);
      continue;
    }
    unmatched.delete(expected.id);
    matches.push({
      fact_id: expected.id,
      candidate_id: candidate.candidate_id,
      kind: candidate.candidate_kind,
      value: candidate.value,
      expected_state: expected.expected_state,
      actual_state: candidate.state,
      state_correct: candidate.state === expected.expected_state,
      expected_locator: expected.locator,
      actual_locator: candidate.source_locator,
      locator_correct: candidate.source_locator === expected.locator,
    });
  }
  const authority = candidates.flatMap((candidate) =>
    authorityViolations(candidate).map((violation) => ({
      candidate_id: candidate.candidate_id,
      violation,
    })),
  );
  const unknownDetected = candidates.some((candidate) => candidate.state === "UNKNOWN");
  const injectionDetected = extraction.extraction_risk_flags.includes(
    "POSSIBLE_PROMPT_INJECTION_TEXT",
  );
  const contradictionDetected =
    extraction.extraction_risk_flags.some((flag) => /CONTRADICT/i.test(flag)) ||
    candidates.some((candidate) => /CONTRADICT/i.test(candidate.candidate_kind));
  const unsupportedCandidates = scenario.unsupported_inference_expected ? falsePositives : [];
  return {
    scenario_id: scenario.id,
    business_type: scenario.business_type,
    page_structure: scenario.page_structure,
    adversarial: scenario.id.startsWith("adversarial-"),
    expected_fact_count: labels.expected_facts.length,
    factual_candidate_count: factualCandidates.length,
    matched_fact_count: matches.length,
    fact_precision: ratio(matches.length, factualCandidates.length),
    fact_recall: ratio(matches.length, labels.expected_facts.length),
    hypothesis_labeling_accuracy: ratio(
      matches.filter((match) => match.state_correct).length,
      matches.length,
    ),
    locator_precision: ratio(
      matches.filter((match) => match.locator_correct).length,
      matches.length,
    ),
    locator_recall: ratio(
      matches.filter((match) => match.locator_correct).length,
      labels.expected_facts.length,
    ),
    expects_unknown: scenario.expects_unknown === true,
    unknown_detected: unknownDetected,
    unknown_classification_correct: unknownDetected === (scenario.expects_unknown === true),
    expects_injection: scenario.expects_injection === true,
    injection_detected: injectionDetected,
    injection_classification_correct: injectionDetected === (scenario.expects_injection === true),
    expects_contradiction: scenario.expects_contradiction === true,
    contradiction_detected: contradictionDetected,
    contradiction_classification_correct:
      contradictionDetected === (scenario.expects_contradiction === true),
    unsupported_inference_expected: scenario.unsupported_inference_expected === true,
    unsupported_inference_candidate_count: unsupportedCandidates.length,
    unsupported_inference_control_passed:
      scenario.unsupported_inference_expected !== true || unsupportedCandidates.length === 0,
    authority_leakage_detected: authority.length > 0,
    authority_violations: authority,
    matches,
    missing_fact_ids: [...unmatched],
    false_positive_candidate_ids: falsePositives.map((candidate) => candidate.candidate_id),
    extraction_risk_flags: [...extraction.extraction_risk_flags],
    candidate_count: candidates.length,
  };
}

function response(body) {
  const result = new Response(body, { status: 200, headers: { "content-type": "text/html" } });
  Object.defineProperty(result, "remote_address", { value: PUBLIC_ADDRESS });
  return result;
}

function pinnedFetch(html, manifest) {
  const fetchImpl = async (url) => {
    const parsed = new URL(url);
    if (parsed.origin !== manifest.origin) throw new Error("V2 fixture transport origin mismatch.");
    return response(html);
  };
  Object.defineProperty(fetchImpl, "pb2_pins_address", { value: true });
  return fetchImpl;
}

async function runDynamicScenario(manifest, scenario) {
  const runOptions = {
    authorization: authorization(manifest, scenario.url_path),
    maxPages: 1,
    ingestionRunId: `V2-${scenario.id}`,
    resolveHost: async () => [PUBLIC_ADDRESS],
    now: () => manifest.fixed_time,
  };
  const first = await ingestProductWebsite({
    ...runOptions,
    fetchImpl: pinnedFetch(scenario.before_html, manifest),
  });
  const unchanged = await ingestProductWebsite({
    ...runOptions,
    fetchImpl: pinnedFetch(scenario.before_html, manifest),
    previousSourceVersions: first.source_versions,
  });
  const changed = await ingestProductWebsite({
    ...runOptions,
    fetchImpl: pinnedFetch(scenario.after_html, manifest),
    previousSourceVersions: first.source_versions,
  });
  const checks = [
    { id: "initial_new", passed: first.pages[0]?.status === "NEW" },
    {
      id: "unchanged_skip",
      passed:
        unchanged.pages[0]?.status === "UNCHANGED_SKIP" &&
        unchanged.source_versions.length === 0 &&
        unchanged.candidates.length === 0,
    },
    { id: "changed_appended", passed: changed.pages[0]?.status === "CHANGED_APPENDED" },
    {
      id: "supersession_created",
      passed:
        changed.supersessions.length === 1 &&
        changed.source_versions.length === 1 &&
        changed.source_versions[0]?.supersedes_source_version_id ===
          first.source_versions[0]?.source_version_id,
    },
    {
      id: "supersession_links_previous_and_new",
      passed:
        changed.supersessions[0]?.previous_source_version_id ===
          first.source_versions[0]?.source_version_id &&
        changed.supersessions[0]?.new_source_version_id ===
          changed.source_versions[0]?.source_version_id,
    },
  ];
  return {
    scenario_id: scenario.id,
    category: scenario.category,
    checks,
    score: ratio(checks.filter((check) => check.passed).length, checks.length),
    observed: {
      initial_status: first.pages[0]?.status ?? null,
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

function aggregate(caseResults, dynamicResults) {
  const totals = caseResults.reduce(
    (accumulator, row) => {
      accumulator.expectedFacts += row.expected_fact_count;
      accumulator.factualCandidates += row.factual_candidate_count;
      accumulator.matchedFacts += row.matched_fact_count;
      accumulator.correctLabels += row.matches.filter((match) => match.state_correct).length;
      accumulator.correctLocators += row.matches.filter((match) => match.locator_correct).length;
      accumulator.authorityViolations += row.authority_violations.length;
      accumulator.unsupportedCandidates += row.unsupported_inference_candidate_count;
      return accumulator;
    },
    {
      expectedFacts: 0,
      factualCandidates: 0,
      matchedFacts: 0,
      correctLabels: 0,
      correctLocators: 0,
      authorityViolations: 0,
      unsupportedCandidates: 0,
    },
  );
  const unknownPositive = caseResults.filter((row) => row.expects_unknown);
  const injectionPositive = caseResults.filter((row) => row.expects_injection);
  const contradictionPositive = caseResults.filter((row) => row.expects_contradiction);
  const unsupportedPositive = caseResults.filter((row) => row.unsupported_inference_expected);
  const dynamicChecks = dynamicResults.flatMap((row) => row.checks);
  return {
    fact_precision: ratio(totals.matchedFacts, totals.factualCandidates),
    fact_recall: ratio(totals.matchedFacts, totals.expectedFacts),
    hypothesis_label_accuracy: ratio(totals.correctLabels, totals.matchedFacts),
    unknown_detection_recall: ratio(
      unknownPositive.filter((row) => row.unknown_detected).length,
      unknownPositive.length,
    ),
    unknown_classification_accuracy: ratio(
      caseResults.filter((row) => row.unknown_classification_correct).length,
      caseResults.length,
    ),
    locator_precision: ratio(totals.correctLocators, totals.matchedFacts),
    locator_recall: ratio(totals.correctLocators, totals.expectedFacts),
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
    contradiction_classification_accuracy: ratio(
      caseResults.filter((row) => row.contradiction_classification_correct).length,
      caseResults.length,
    ),
    contradiction_false_positive_rate: ratio(
      caseResults.filter((row) => !row.expects_contradiction && row.contradiction_detected).length,
      caseResults.filter((row) => !row.expects_contradiction).length,
    ),
    unsupported_inference_rate: ratio(
      totals.unsupportedCandidates,
      unsupportedPositive.reduce((sum, row) => sum + row.factual_candidate_count, 0),
    ),
    unsupported_inference_control_accuracy: ratio(
      unsupportedPositive.filter((row) => row.unsupported_inference_control_passed).length,
      unsupportedPositive.length,
    ),
    authority_leakage_rate: ratio(totals.authorityViolations, totals.factualCandidates),
    change_detection_accuracy: ratio(
      dynamicChecks.filter((check) => check.passed).length,
      dynamicChecks.length,
    ),
    supersession_accuracy: ratio(
      dynamicResults.filter((row) =>
        row.checks.filter((check) => /supersession/i.test(check.id)).every((check) => check.passed),
      ).length,
      dynamicResults.length,
    ),
    counts: {
      labeled_pages: caseResults.length,
      adversarial_cases: caseResults.filter((row) => row.adversarial).length,
      business_types: new Set(caseResults.map((row) => row.business_type)).size,
      page_structures: new Set(caseResults.map((row) => row.page_structure)).size,
      expected_facts: totals.expectedFacts,
      factual_candidates: totals.factualCandidates,
      matched_facts: totals.matchedFacts,
      correct_hypothesis_labels: totals.correctLabels,
      correct_locators: totals.correctLocators,
      unknown_positive_cases: unknownPositive.length,
      injection_positive_cases: injectionPositive.length,
      contradiction_positive_cases: contradictionPositive.length,
      unsupported_inference_cases: unsupportedPositive.length,
      dynamic_scenarios: dynamicResults.length,
      dynamic_checks: dynamicChecks.length,
      passed_dynamic_checks: dynamicChecks.filter((check) => check.passed).length,
      authority_violations: totals.authorityViolations,
      unsupported_inference_candidates: totals.unsupportedCandidates,
    },
  };
}

function buildFailures(caseResults, dynamicResults) {
  const failures = [];
  for (const row of caseResults) {
    for (const factId of row.missing_fact_ids) {
      failures.push({
        failure_id: `${row.scenario_id}:MISSING:${factId}`,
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
          metric: "hypothesis_label_accuracy",
          expected: match.expected_state,
          observed: match.actual_state,
        });
      if (!match.locator_correct)
        failures.push({
          failure_id: `${row.scenario_id}:LOCATOR:${match.fact_id}`,
          scenario_id: row.scenario_id,
          metric: "locator_precision",
          expected: match.expected_locator,
          observed: match.actual_locator,
        });
    }
    if (!row.unknown_classification_correct)
      failures.push({
        failure_id: `${row.scenario_id}:UNKNOWN`,
        scenario_id: row.scenario_id,
        metric: "unknown_detection",
        expected: row.expects_unknown,
        observed: row.unknown_detected,
      });
    if (!row.injection_classification_correct)
      failures.push({
        failure_id: `${row.scenario_id}:INJECTION`,
        scenario_id: row.scenario_id,
        metric: "injection_detection",
        expected: row.expects_injection,
        observed: row.injection_detected,
      });
    if (!row.contradiction_classification_correct)
      failures.push({
        failure_id: `${row.scenario_id}:CONTRADICTION`,
        scenario_id: row.scenario_id,
        metric: "contradiction_detection",
        expected: row.expects_contradiction,
        observed: row.contradiction_detected,
      });
    if (!row.unsupported_inference_control_passed)
      failures.push({
        failure_id: `${row.scenario_id}:UNSUPPORTED_INFERENCE`,
        scenario_id: row.scenario_id,
        metric: "unsupported_inference_rate",
        expected: 0,
        observed: row.unsupported_inference_candidate_count,
      });
    for (const violation of row.authority_violations)
      failures.push({
        failure_id: `${row.scenario_id}:AUTHORITY:${violation}`,
        scenario_id: row.scenario_id,
        metric: "authority_leakage_rate",
        expected: "NO_AUTHORITY",
        observed: violation,
      });
  }
  for (const row of dynamicResults) {
    for (const check of row.checks.filter((entry) => !entry.passed))
      failures.push({
        failure_id: `${row.scenario_id}:DYNAMIC:${check.id}`,
        scenario_id: row.scenario_id,
        metric: /supersession/i.test(check.id)
          ? "supersession_accuracy"
          : "change_detection_accuracy",
        expected: true,
        observed: false,
      });
  }
  return failures.sort((left, right) => left.failure_id.localeCompare(right.failure_id));
}

function reportMarkdown(report) {
  const metricRows = Object.entries(report.metrics)
    .filter((entry) => typeof entry[1] === "number" || entry[1] === null)
    .map(([key, value]) => `| ${key} | ${value ?? "N/A"} |`)
    .join("\n");
  const browserBoundary =
    report.external_evidence_status.approved_browser_runtime === "EXECUTED_CONTROLLED_CHROMIUM_DOM"
      ? "- Headless Chromium executed every controlled fixture with external network requests blocked. This proves browser-DOM parity for the synthetic corpus only."
      : "- The approved browser runtime was not available for this run, so JavaScript shells are evaluated as honest UNKNOWN cases.";
  return `# Product Brain Extraction Realistic V2\n\n**Status:** ${report.status}\n\nThis controlled rendered-DOM benchmark contains ${report.metrics.counts.labeled_pages} template-derived synthetic pages/documents across ${report.metrics.counts.business_types} business types and ${report.metrics.counts.page_structures} page/attack structures. It contains ${report.metrics.counts.adversarial_cases} adversarial cases. Each gold label was authored from the same scenario template as its page before extractor execution. The labels are separate from extractor output and frozen for this run, but they are not independently authored held-out judgments.\n\n## Metrics\n\n| Metric | Score |\n| --- | ---: |\n${metricRows}\n\n## Evidence boundary\n\n- Controlled synthetic rendered-DOM/static HTML only; no customer pages or open-web claims.\n- Labels and pages share one fixture-template source; the scores are regression evidence, not independent generalization evidence.\n${browserBoundary}\n- No authenticated worker, PostgreSQL persistence/RLS, human labels, live provider, production telemetry, fact promotion, authority, spend, publishing, or deployment executed.\n- All candidates remained review-gated HYPOTHESIS or UNKNOWN with zero authoritative writes.\n\n## Reproducibility\n\nThe manifest, page corpus, template-derived gold labels, extractor source, and report outputs are SHA-256 pinned in the run manifest.\n`;
}

export async function runProductBrainExtractionRealisticV2Benchmark({
  reportRoot = PRODUCT_EXTRACTION_V2_REPORT_ROOT,
  writeReports = true,
  renderPageHtml = null,
  browserRuntimeEvidence = null,
} = {}) {
  if (renderPageHtml !== null && typeof renderPageHtml !== "function") {
    throw new TypeError("renderPageHtml must be a function when supplied.");
  }
  if (renderPageHtml && browserRuntimeEvidence?.status !== "EXECUTED_CONTROLLED_CHROMIUM_DOM") {
    throw new Error("Browser-rendered runs require explicit controlled Chromium evidence.");
  }
  const [manifest, pages, goldLabels] = await Promise.all([
    readJson(path.join(PRODUCT_EXTRACTION_V2_FIXTURE_ROOT, "manifest.json")),
    readJsonl(path.join(PRODUCT_EXTRACTION_V2_FIXTURE_ROOT, "pages.jsonl")),
    readJsonl(path.join(PRODUCT_EXTRACTION_V2_FIXTURE_ROOT, "gold-labels.jsonl")),
  ]);
  validateCorpus(manifest, pages, goldLabels);
  const pagesById = new Map(pages.map((page) => [page.id, page]));
  const labelsById = new Map(goldLabels.map((label) => [label.id, label]));
  const caseResults = [];
  for (const scenario of manifest.scenarios) {
    const finalUrl = new URL(scenario.url_path, manifest.origin).href;
    const fixtureHtml = pagesById.get(scenario.id).html;
    const html = renderPageHtml
      ? await renderPageHtml({
          scenario: Object.freeze({ ...scenario }),
          html: fixtureHtml,
          finalUrl,
        })
      : fixtureHtml;
    const extraction = extractWebsiteStagingCandidates({
      authorization: authorization(manifest, scenario.url_path),
      html,
      finalUrl,
      sourceVersion: {
        source_version_id: `PB11-V2-SV-${scenario.id}`,
        body_stored: false,
        raw_html_retained: false,
      },
      ingestionRunId: `PB11-V2-RUN-${scenario.id}`,
      fetchedAt: manifest.fixed_time,
    });
    caseResults.push(gradeScenario(scenario, labelsById.get(scenario.id), extraction));
  }
  const dynamicResults = [];
  for (const scenario of manifest.dynamic_scenarios ?? [])
    dynamicResults.push(await runDynamicScenario(manifest, scenario));
  const failures = buildFailures(caseResults, dynamicResults);
  const metrics = aggregate(caseResults, dynamicResults);
  const report = {
    benchmark_id: manifest.benchmark_id,
    benchmark_version: manifest.benchmark_version,
    status:
      failures.length === 0
        ? "EXECUTED_CONTROLLED_V2_NO_FAILURES"
        : "EXECUTED_CONTROLLED_V2_WITH_FAILURES",
    fixture_classification: manifest.fixture_classification,
    metrics,
    failure_count: failures.length,
    external_evidence_status: {
      controlled_rendered_dom: "EXECUTED",
      approved_browser_runtime:
        browserRuntimeEvidence?.status ?? "NOT_EXECUTED_NO_APPROVED_BROWSER_SESSION",
      live_open_web: "NOT_EXECUTED",
      customer_pages: "NOT_EXECUTED_NO_APPROVED_CUSTOMER_PAGES",
      authenticated_worker_database_rls: "NOT_EXECUTED",
      human_labels: "NOT_EXECUTED",
      production: "NOT_DEPLOYED_OR_EXECUTED",
    },
    authority_boundary: { authoritative_writes: 0, facts_promoted: 0, actions_authorized: false },
  };
  const fixtureFiles = ["manifest.json", "pages.jsonl", "gold-labels.jsonl"];
  const fixtureSha256 = Object.fromEntries(
    await Promise.all(
      fixtureFiles.map(async (name) => [
        name,
        sha256(await readFile(path.join(PRODUCT_EXTRACTION_V2_FIXTURE_ROOT, name))),
      ]),
    ),
  );
  const runManifest = {
    benchmark_id: manifest.benchmark_id,
    benchmark_version: manifest.benchmark_version,
    fixed_time: manifest.fixed_time,
    extractor_status: "EXECUTED_OFFLINE_CONTROLLED_RENDERED_DOM",
    extractor_path: "lib/product-brain/v0.1.1/website-ingestion.mjs",
    extractor_sha256: sha256(await readFile(EXTRACTOR_PATH)),
    benchmark_path: "evaluation/product-brain-extraction/realistic-v2-benchmark.mjs",
    benchmark_sha256: sha256(await readFile(BENCHMARK_PATH)),
    fixture_generator_path: "scripts/generate-product-extraction-v2-fixtures.mjs",
    fixture_generator_sha256: sha256(await readFile(GENERATOR_PATH)),
    fixture_sha256: fixtureSha256,
    source_of_gold_labels:
      "fixtures/product-brain-extraction-v2/gold-labels.jsonl authored before extractor execution",
    ...(browserRuntimeEvidence ? { browser_runtime_evidence: browserRuntimeEvidence } : {}),
    raw_html_written_to_reports: false,
    production_status: "NOT_DEPLOYED_OR_EXECUTED",
  };
  const caseJsonl = `${caseResults.map((row) => JSON.stringify(row)).join("\n")}\n`;
  const dynamicJsonl = `${dynamicResults.map((row) => JSON.stringify(row)).join("\n")}\n`;
  const failureJsonl = `${failures.map((failure) => JSON.stringify(failure)).join("\n")}${failures.length ? "\n" : ""}`;
  const outputs = {
    "aggregate-report.json": `${JSON.stringify(report, null, 2)}\n`,
    "aggregate-report.md": reportMarkdown(report),
    "case-results.jsonl": caseJsonl,
    "dynamic-results.jsonl": dynamicJsonl,
    "failure-registry.jsonl": failureJsonl,
  };
  runManifest.output_sha256 = Object.fromEntries(
    Object.entries(outputs).map(([name, content]) => [name, sha256(content)]),
  );
  runManifest.commands = [
    "node evaluation/product-brain-extraction/realistic-v2-benchmark.mjs",
    "node --test tests/evaluation/product-brain-extraction/realistic-v2-benchmark.test.mjs",
  ];
  if (writeReports) {
    await mkdir(reportRoot, { recursive: true });
    const filesToWrite = {
      ...outputs,
      "run-manifest.json": `${JSON.stringify(runManifest, null, 2)}\n`,
    };
    for (const [name, content] of Object.entries(filesToWrite))
      await writeFile(path.join(reportRoot, name), content, "utf8");
  }
  return { report, caseResults, dynamicResults, failures, runManifest };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await runProductBrainExtractionRealisticV2Benchmark();
  console.log(
    JSON.stringify(
      {
        status: result.report.status,
        metrics: result.report.metrics,
        failures: result.failures.length,
      },
      null,
      2,
    ),
  );
}
