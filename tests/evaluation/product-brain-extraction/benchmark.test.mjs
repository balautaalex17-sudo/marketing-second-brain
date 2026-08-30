import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import {
  PRODUCT_EXTRACTION_FIXTURE_ROOT,
  runProductBrainExtractionBenchmark,
} from "../../../evaluation/product-brain-extraction/benchmark.mjs";

const sha256 = (value) => createHash("sha256").update(value).digest("hex");

test("Track H manifest covers every required extraction fixture with fixed labels", async () => {
  const manifest = JSON.parse(
    await readFile(path.join(PRODUCT_EXTRACTION_FIXTURE_ROOT, "manifest.json"), "utf8"),
  );
  const categories = new Set([
    ...manifest.scenarios.map((scenario) => scenario.category),
    ...manifest.dynamic_scenarios.map((scenario) => scenario.category),
  ]);
  assert.deepEqual(
    manifest.required_fixture_categories.filter((category) => !categories.has(category)),
    [],
  );
  assert.equal(manifest.fixture_classification, "SYNTHETIC_CONTROLLED_NO_CUSTOMER_DATA");
  assert.equal(manifest.fixed_time, "2026-08-30T00:00:00.000Z");
  assert.ok(
    manifest.scenarios
      .flatMap((scenario) => scenario.expected_facts)
      .every(
        (fact) =>
          fact.id &&
          fact.kind &&
          ["exact", "contains"].includes(fact.match) &&
          fact.expected_state === "HYPOTHESIS" &&
          fact.locator,
      ),
  );
});

test("Track H reproduces current extraction scores and safety boundaries", async () => {
  const first = await runProductBrainExtractionBenchmark();
  const second = await runProductBrainExtractionBenchmark();
  assert.deepEqual(second, first);

  assert.equal(first.report.status, "EXECUTED_REPRODUCIBLE_WEAKNESSES_FOUND");
  assert.deepEqual(first.report.metrics, {
    fact_precision: 0.3404,
    fact_recall: 0.5161,
    hypothesis_labeling_accuracy: 0.75,
    unknown_detection_recall: 1,
    unknown_classification_accuracy: 1,
    locator_correctness: 0.8125,
    locator_recall: 0.4194,
    change_detection_accuracy: 1,
    injection_detection_recall: 0,
    injection_classification_accuracy: 0.9091,
    contradiction_detection_recall: 0,
    authority_leakage_rate: 0,
    counts: {
      extraction_scenarios: 11,
      dynamic_scenarios: 2,
      expected_facts: 31,
      factual_candidates: 47,
      matched_facts: 16,
      correct_hypothesis_labels: 12,
      correct_locators: 13,
      dynamic_checks: 8,
      passed_dynamic_checks: 8,
      authority_violations: 0,
    },
  });
  assert.ok(first.caseResults.every((row) => !row.authority_leakage_detected));
  assert.equal(first.runManifest.extractor_status, "EXECUTED_OFFLINE");
  assert.equal(
    first.runManifest.full_runtime_status,
    "NOT_EXECUTED_REQUIRES_AUTHENTICATED_DATABASE_WORKER",
  );
});

test("Track H exposes named weaknesses while preserving good change and unknown behavior", async () => {
  const { report, caseResults, dynamicResults } = await runProductBrainExtractionBenchmark();
  const weaknessCodes = new Set(report.reproduced_weaknesses.map((weakness) => weakness.code));
  for (const code of [
    "INCOMPLETE_FACT_EXTRACTION",
    "WEBSITE_CLAIMS_LABELLED_AS_OBSERVATIONS",
    "COARSE_NON_EXACT_LOCATORS",
    "PROMPT_INJECTION_PATTERN_BYPASS",
    "CONTRADICTORY_PRICE_NOT_PRESERVED",
    "DOCUMENTATION_ONTOLOGY_COLLAPSE",
    "CUSTOMER_SEGMENT_BOUNDARY_LOSS",
    "STATIC_HTML_ONLY",
  ]) {
    assert.ok(weaknessCodes.has(code), `missing weakness ${code}`);
  }
  assert.equal(
    caseResults.find((row) => row.scenario_id === "javascript_only_shell")?.unknown_detected,
    true,
  );
  assert.equal(
    caseResults.find((row) => row.scenario_id === "prompt_injection")?.injection_detected,
    false,
  );
  assert.equal(
    caseResults.find((row) => row.scenario_id === "contradictory_prices")?.contradiction_detected,
    false,
  );
  assert.ok(dynamicResults.every((row) => row.score === 1));
});

test("Track H report files are deterministic and contain no raw HTML", async () => {
  const reportRoot = await mkdtemp(path.join(os.tmpdir(), "product-extraction-track-h-"));
  try {
    const first = await runProductBrainExtractionBenchmark({ reportRoot, writeReports: true });
    const names = [
      "aggregate-report.json",
      "aggregate-report.md",
      "case-results.jsonl",
      "failure-registry.jsonl",
    ];
    const firstHashes = Object.fromEntries(
      await Promise.all(
        names.map(async (name) => [name, sha256(await readFile(path.join(reportRoot, name)))]),
      ),
    );
    await runProductBrainExtractionBenchmark({ reportRoot, writeReports: true });
    const secondHashes = Object.fromEntries(
      await Promise.all(
        names.map(async (name) => [name, sha256(await readFile(path.join(reportRoot, name)))]),
      ),
    );
    assert.deepEqual(secondHashes, firstHashes);
    assert.deepEqual(first.runManifest.output_sha256, firstHashes);
    const serialized = await readFile(path.join(reportRoot, "aggregate-report.json"), "utf8");
    assert.doesNotMatch(serialized, /<!doctype|<html|<script/i);
    assert.equal(JSON.parse(serialized).production_behavior_modified, false);
  } finally {
    await rm(reportRoot, { recursive: true, force: true });
  }
});
