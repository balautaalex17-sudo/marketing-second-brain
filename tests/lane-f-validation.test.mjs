import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  buildManifest,
  canonicalFiles,
  normalizeText,
  parseJsonl,
  sha256,
  validateBundle,
  validateRecords,
} from "../scripts/validate-lane-f-current-creative-intelligence.mjs";

const testPath = fileURLToPath(import.meta.url);
const projectRoot = path.resolve(path.dirname(testPath), "..");
const bundlePath = path.join(projectRoot, "data", "marketing-core-v0.2-candidate", "lane-f");

async function loadRecords() {
  const records = {};
  for (const file of canonicalFiles) {
    records[file] = parseJsonl(await readFile(path.join(bundlePath, file), "utf8"), file);
  }
  return records;
}

function clone(records) {
  return structuredClone(records);
}

function expectError(records, fragment) {
  const result = validateRecords(records);
  assert.equal(result.ok, false);
  assert.ok(
    result.errors.some((error) => error.includes(fragment)),
    `Expected an error containing ${JSON.stringify(fragment)}.\n${result.errors.join("\n")}`,
  );
}

test("canonical Lane F records and manifest pass deterministic validation", async () => {
  const records = await loadRecords();
  assert.deepEqual(validateRecords(records).errors, []);
  assert.deepEqual((await validateBundle(bundlePath)).errors, []);
  assert.deepEqual(
    await buildManifest(bundlePath),
    JSON.parse(await readFile(path.join(bundlePath, "manifest.json"), "utf8")),
  );
});

test("hash normalization treats CRLF and LF as the same canonical content", () => {
  const lf = '{"id":"LF"}\n';
  const crlf = '{"id":"LF"}\r\n';
  assert.equal(sha256(normalizeText(lf)), sha256(normalizeText(crlf)));
});

test("negative fixture rejects a duplicate creative ID", async () => {
  const records = clone(await loadRecords());
  records["creatives.jsonl"][1].creative_id = records["creatives.jsonl"][0].creative_id;
  expectError(records, "duplicate creative ID");
});

test("negative fixture rejects a broken source reference", async () => {
  const records = clone(await loadRecords());
  records["creatives.jsonl"][0].source_id = "LF-SRC-MISSING";
  expectError(records, "invalid source_id");
});

test("negative fixture rejects a cross-platform source assignment", async () => {
  const records = clone(await loadRecords());
  const creative = records["creatives.jsonl"][0];
  const incompatibleSource = records["sources.jsonl"].find(
    (source) => source.platform !== creative.platform,
  );
  creative.source_id = incompatibleSource.source_id;
  expectError(records, "platform does not match source collection platform");
});

test("negative fixture rejects a same-platform brand outside source scope", async () => {
  const records = clone(await loadRecords());
  const creative = records["creatives.jsonl"].find((candidate) =>
    records["sources.jsonl"].some(
      (source) =>
        source.platform === candidate.platform &&
        source.source_id !== candidate.source_id &&
        !source.covered_brands.includes(candidate.brand),
    ),
  );
  const incompatibleSource = records["sources.jsonl"].find(
    (source) =>
      source.platform === creative.platform &&
      source.source_id !== creative.source_id &&
      !source.covered_brands.includes(creative.brand),
  );
  creative.source_id = incompatibleSource.source_id;
  expectError(records, "brand is outside source collection coverage");
});

test("negative fixture rejects missing recency metadata", async () => {
  const records = clone(await loadRecords());
  delete records["creatives.jsonl"][0].review_due_at;
  expectError(records, "invalid review_due_at");
});

test("negative fixture rejects expanded creative rights", async () => {
  const records = clone(await loadRecords());
  records["creatives.jsonl"][0].store_full_media = true;
  expectError(records, "store_full_media=false");
});

test("negative fixture rejects an invalid platform classification", async () => {
  const records = clone(await loadRecords());
  records["creatives.jsonl"][0].platform = "UNCLASSIFIED_FEED";
  expectError(records, "invalid platform");
});

test("negative fixture rejects a missing pattern example", async () => {
  const records = clone(await loadRecords());
  records["creative_patterns.jsonl"][0].example_creative_ids = ["LF-CR-MISSING"];
  expectError(records, "references missing creative");
});

test("negative fixture rejects a missing hypothesis observation", async () => {
  const records = clone(await loadRecords());
  records["hypotheses.jsonl"][0].observation_ids = ["LF-PAT-MISSING"];
  expectError(records, "references missing observation");
});

test("negative fixture rejects unsupported profitability language", async () => {
  const records = clone(await loadRecords());
  records["creative_patterns.jsonl"][0].description = "This ad is profitable.";
  expectError(records, "unsupported effectiveness language");
});

test("negative fixture rejects unsupported universal effectiveness language", async () => {
  const records = clone(await loadRecords());
  records["creative_patterns.jsonl"][0].description = "This format works universally.";
  expectError(records, "unsupported effectiveness language");
});

test("negative fixture rejects a fake numeric spend estimate", async () => {
  const records = clone(await loadRecords());
  records["creatives.jsonl"][0].notes = "Estimated spend was $50000 based on visibility.";
  expectError(records, "numeric spend estimate");
});

test("negative fixture rejects a promoted Lane F memory state", async () => {
  const records = clone(await loadRecords());
  records["creative_patterns.jsonl"][0].memory_state = "GLOBAL_LESSON";
  expectError(records, "must remain OBSERVATION");
});

test("negative fixture rejects unsupported cross-platform promotion", async () => {
  const records = clone(await loadRecords());
  const pattern = records["creative_patterns.jsonl"][0];
  pattern.observation_status = "CROSS_PLATFORM_OBSERVATION";
  pattern.current_observation_count = 2;
  pattern.historical_observation_count = pattern.observation_count - 2;
  pattern.current_source_collection_count = 1;
  pattern.current_platforms_observed = ["META"];
  pattern.current_categories_observed = ["SAAS"];
  expectError(records, "does not meet CROSS_PLATFORM_OBSERVATION thresholds");
});

test("negative fixture rejects an executed held-out scenario", async () => {
  const records = clone(await loadRecords());
  records["evaluation_scenarios.jsonl"][0].execution_status = "PASSED";
  expectError(records, "must remain NOT_EXECUTED");
});
