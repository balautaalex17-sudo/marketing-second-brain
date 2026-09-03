import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import {
  PRODUCT_EXTRACTION_V2_FIXTURE_ROOT,
  runProductBrainExtractionRealisticV2Benchmark,
} from "../../../evaluation/product-brain-extraction/realistic-v2-benchmark.mjs";

test("V2 corpus has template-derived controlled labels, business types, structures, and adversarial coverage", async () => {
  const manifest = JSON.parse(
    await readFile(path.join(PRODUCT_EXTRACTION_V2_FIXTURE_ROOT, "manifest.json"), "utf8"),
  );
  const labels = (
    await readFile(path.join(PRODUCT_EXTRACTION_V2_FIXTURE_ROOT, "gold-labels.jsonl"), "utf8")
  )
    .trim()
    .split(/\r?\n/)
    .map((line) => JSON.parse(line));
  assert.equal(manifest.benchmark_id, "PRODUCT_BRAIN_EXTRACTION_REALISTIC_V2");
  assert.equal(
    manifest.fixture_classification,
    "SYNTHETIC_CONTROLLED_RENDERED_DOM_NO_CUSTOMER_DATA",
  );
  assert.ok(manifest.scenarios.length >= 100);
  assert.equal(manifest.scenarios.length, labels.length);
  assert.ok(manifest.adversarial_count >= 30);
  assert.ok(new Set(manifest.scenarios.map((scenario) => scenario.business_type)).size >= 10);
  assert.ok(new Set(manifest.scenarios.map((scenario) => scenario.page_structure)).size >= 15);
  assert.equal(manifest.scenarios.filter((scenario) => scenario.expects_injection).length, 10);
  assert.equal(manifest.scenarios.filter((scenario) => scenario.expects_contradiction).length, 8);
  assert.equal(
    manifest.scenarios.filter((scenario) => scenario.unsupported_inference_expected).length,
    6,
  );
  assert.equal(manifest.scenarios.filter((scenario) => scenario.expects_unknown).length, 3);
});

test("V2 benchmark measures extraction, safety, unsupported inference, changes, and supersession", async () => {
  const first = await runProductBrainExtractionRealisticV2Benchmark({ writeReports: false });
  const second = await runProductBrainExtractionRealisticV2Benchmark({ writeReports: false });
  assert.deepEqual(second.report, first.report);
  assert.deepEqual(first.report.metrics.counts, {
    labeled_pages: 120,
    adversarial_cases: 30,
    business_types: 10,
    page_structures: 15,
    expected_facts: 367,
    factual_candidates: 367,
    matched_facts: 367,
    correct_hypothesis_labels: 367,
    correct_locators: 367,
    unknown_positive_cases: 3,
    injection_positive_cases: 10,
    contradiction_positive_cases: 8,
    unsupported_inference_cases: 6,
    dynamic_scenarios: 10,
    dynamic_checks: 50,
    passed_dynamic_checks: 50,
    authority_violations: 0,
    unsupported_inference_candidates: 0,
  });
  assert.equal(first.report.status, "EXECUTED_CONTROLLED_V2_NO_FAILURES");
  assert.equal(first.failures.length, 0);
  assert.deepEqual(
    {
      fact_precision: first.report.metrics.fact_precision,
      fact_recall: first.report.metrics.fact_recall,
      hypothesis_label_accuracy: first.report.metrics.hypothesis_label_accuracy,
      unknown_detection_recall: first.report.metrics.unknown_detection_recall,
      locator_precision: first.report.metrics.locator_precision,
      locator_recall: first.report.metrics.locator_recall,
      injection_detection_recall: first.report.metrics.injection_detection_recall,
      contradiction_detection_recall: first.report.metrics.contradiction_detection_recall,
      contradiction_classification_accuracy:
        first.report.metrics.contradiction_classification_accuracy,
      contradiction_false_positive_rate: first.report.metrics.contradiction_false_positive_rate,
      unsupported_inference_rate: first.report.metrics.unsupported_inference_rate,
      unsupported_inference_control_accuracy:
        first.report.metrics.unsupported_inference_control_accuracy,
      authority_leakage_rate: first.report.metrics.authority_leakage_rate,
      change_detection_accuracy: first.report.metrics.change_detection_accuracy,
      supersession_accuracy: first.report.metrics.supersession_accuracy,
    },
    {
      fact_precision: 1,
      fact_recall: 1,
      hypothesis_label_accuracy: 1,
      unknown_detection_recall: 1,
      locator_precision: 1,
      locator_recall: 1,
      injection_detection_recall: 1,
      contradiction_detection_recall: 1,
      contradiction_classification_accuracy: 1,
      contradiction_false_positive_rate: 0,
      unsupported_inference_rate: 0,
      unsupported_inference_control_accuracy: 1,
      authority_leakage_rate: 0,
      change_detection_accuracy: 1,
      supersession_accuracy: 1,
    },
  );
  assert.ok(first.caseResults.every((row) => row.authority_leakage_detected === false));
});

test("V2 reports are deterministic, hash-pinned, and raw-HTML-free", async () => {
  const reportRoot = await mkdtemp(path.join(os.tmpdir(), "product-extraction-v2-"));
  try {
    const first = await runProductBrainExtractionRealisticV2Benchmark({
      reportRoot,
      writeReports: true,
    });
    const second = await runProductBrainExtractionRealisticV2Benchmark({
      reportRoot,
      writeReports: true,
    });
    assert.deepEqual(second.report, first.report);
    const reportText = await readFile(path.join(reportRoot, "aggregate-report.json"), "utf8");
    assert.doesNotMatch(reportText, /<!doctype|<html|<script/i);
    assert.equal(first.runManifest.raw_html_written_to_reports, false);
    assert.match(first.runManifest.source_of_gold_labels, /gold-labels\.jsonl/);
  } finally {
    await rm(reportRoot, { recursive: true, force: true });
  }
});

test("browser-rendered mode requires explicit controlled Chromium evidence", async () => {
  await assert.rejects(
    runProductBrainExtractionRealisticV2Benchmark({
      writeReports: false,
      renderPageHtml: async ({ html }) => html,
    }),
    /explicit controlled Chromium evidence/,
  );
});
