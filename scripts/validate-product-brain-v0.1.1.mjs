import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  PRODUCT_BRAIN_V011_AUTHORITY_POLICY,
  PRODUCT_BRAIN_V011_CONTEXT_PRIORITY,
  PRODUCT_BRAIN_V011_CONTRACT_ID,
  PRODUCT_BRAIN_V011_CONTRACT_SHA256,
  PRODUCT_BRAIN_V011_CONTRACT_VERSION,
  PRODUCT_BRAIN_V011_PB4_BOUNDARY,
  PRODUCT_BRAIN_V011_SCOPE_POLICY,
  PRODUCT_BRAIN_V011_TEST_FILES,
  PROFESSIONAL_BRAIN_AUDIT_BASELINE,
} from "../lib/product-brain/v0.1.1/contract.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, "..");
const defaultDirectory = path.join(projectRoot, "data", "product-brain-v0.1.1-candidate");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const errorsFor = (errors, condition, message) => {
  if (condition) errors.push(message);
};
const required = (errors, row, fields, label) =>
  fields.forEach((field) =>
    errorsFor(errors, row?.[field] === undefined, `${label} lacks ${field}.`),
  );

async function readJson(filePath, errors) {
  try {
    return JSON.parse(await readFile(filePath, "utf8"));
  } catch (error) {
    errors.push(`${path.basename(filePath)} is not valid JSON: ${error.message}`);
    return null;
  }
}

async function readJsonl(filePath, errors) {
  try {
    const content = await readFile(filePath, "utf8");
    return content.trim()
      ? content
          .trim()
          .split(/\r?\n/)
          .map((line, index) => {
            try {
              return JSON.parse(line);
            } catch (error) {
              errors.push(
                `${path.basename(filePath)} line ${index + 1} is not valid JSON: ${error.message}`,
              );
              return null;
            }
          })
          .filter(Boolean)
      : [];
  } catch (error) {
    errors.push(`${path.basename(filePath)} is missing: ${error.message}`);
    return [];
  }
}

async function historicalSnapshot(root) {
  const directory = path.join(root, "data", "product-brain-v0.1-candidate");
  const names = [
    "product_brain_v0.1_manifest.json",
    "ingestion_runs.jsonl",
    "sources.jsonl",
    "source_versions.jsonl",
    "evidence_items.jsonl",
    "review_actions.jsonl",
    "knowledge_records.jsonl",
    "product_projections.jsonl",
    "brain_revisions.jsonl",
    "context_envelopes.jsonl",
    "experiments.jsonl",
    "experiment_outcomes.jsonl",
    "lesson_candidates.jsonl",
    "release_tests.jsonl",
  ];
  const pieces = [];
  for (const name of names) {
    try {
      pieces.push(`${name}:${sha256(await readFile(path.join(directory, name)))}`);
    } catch {
      pieces.push(`${name}:MISSING`);
    }
  }
  return sha256(pieces.join("\n"));
}

async function testHash(root) {
  try {
    const pieces = [];
    for (const name of PRODUCT_BRAIN_V011_TEST_FILES)
      pieces.push(`${name}:${sha256(await readFile(path.join(root, name)))}`);
    return sha256(pieces.join("\n"));
  } catch {
    return null;
  }
}

export async function validateProductBrainV011(
  directory = defaultDirectory,
  { root = projectRoot } = {},
) {
  const errors = [];
  const manifest = await readJson(
    path.join(directory, "product_brain_v0.1.1_manifest.json"),
    errors,
  );
  const contract = await readJson(path.join(directory, "contract.json"), errors);
  const policy = await readJson(path.join(directory, "context_priority_policy.json"), errors);
  const lifecycle = await readJson(path.join(directory, "unknown_lifecycle.json"), errors);
  const releaseTests = await readJsonl(path.join(directory, "release_tests.jsonl"), errors);
  if (!manifest || !contract || !policy || !lifecycle)
    return {
      errors,
      manifestHash: manifest?.content_hash ?? null,
      counts: { release_tests: releaseTests.length },
    };
  required(
    errors,
    manifest,
    [
      "contract_id",
      "contract_version",
      "contract_sha256",
      "test_sha256",
      "test_files",
      "professional_audit_baseline",
      "historical_v0_1_sha256",
      "context_priority_policy",
      "authority_policy",
      "scope_policy",
      "content_hash",
    ],
    "manifest",
  );
  errorsFor(
    errors,
    manifest.contract_id !== PRODUCT_BRAIN_V011_CONTRACT_ID,
    "Manifest contract ID drifted.",
  );
  errorsFor(
    errors,
    JSON.stringify(manifest.test_files) !== JSON.stringify(PRODUCT_BRAIN_V011_TEST_FILES),
    "Frozen Product Brain test-file set drifted.",
  );
  errorsFor(
    errors,
    manifest.contract_version !== PRODUCT_BRAIN_V011_CONTRACT_VERSION,
    "Manifest contract version drifted.",
  );
  errorsFor(
    errors,
    manifest.contract_sha256 !== PRODUCT_BRAIN_V011_CONTRACT_SHA256,
    "Manifest contract hash drifted.",
  );
  errorsFor(
    errors,
    contract.contract_id !== PRODUCT_BRAIN_V011_CONTRACT_ID ||
      contract.contract_version !== PRODUCT_BRAIN_V011_CONTRACT_VERSION,
    "Frozen contract metadata drifted.",
  );
  errorsFor(
    errors,
    sha256(JSON.stringify(contract.definition ?? contract)) !==
      PRODUCT_BRAIN_V011_CONTRACT_SHA256 && contract.definition,
    "Frozen contract definition hash drifted.",
  );
  errorsFor(
    errors,
    manifest.professional_audit_baseline !== PROFESSIONAL_BRAIN_AUDIT_BASELINE,
    "Professional audit baseline is not pinned.",
  );
  errorsFor(
    errors,
    JSON.stringify(manifest.context_priority_policy) !==
      JSON.stringify(PRODUCT_BRAIN_V011_CONTEXT_PRIORITY),
    "Context priority policy drifted.",
  );
  errorsFor(
    errors,
    JSON.stringify(policy.priority) !== JSON.stringify(PRODUCT_BRAIN_V011_CONTEXT_PRIORITY),
    "Priority policy artifact drifted.",
  );
  errorsFor(
    errors,
    JSON.stringify(manifest.authority_policy) !==
      JSON.stringify(PRODUCT_BRAIN_V011_AUTHORITY_POLICY),
    "Authority policy drifted.",
  );
  errorsFor(
    errors,
    JSON.stringify(manifest.scope_policy) !== JSON.stringify(PRODUCT_BRAIN_V011_SCOPE_POLICY),
    "Scope policy drifted.",
  );
  errorsFor(
    errors,
    JSON.stringify(lifecycle.statuses) !==
      JSON.stringify(["OPEN", "IN_RESEARCH", "RESOLVED", "DEFERRED", "REJECTED"]),
    "Unknown lifecycle statuses drifted.",
  );
  errorsFor(
    errors,
    JSON.stringify(lifecycle.in_context) !== JSON.stringify(["OPEN", "IN_RESEARCH", "DEFERRED"]),
    "Unknown context lifecycle policy drifted.",
  );
  errorsFor(
    errors,
    manifest.pb4_boundary &&
      JSON.stringify(manifest.pb4_boundary) !== JSON.stringify(PRODUCT_BRAIN_V011_PB4_BOUNDARY),
    "PB4 compatibility boundary drifted.",
  );
  const actualHistorical = await historicalSnapshot(root);
  const actualTest = await testHash(root);
  errorsFor(
    errors,
    manifest.historical_v0_1_sha256 !== actualHistorical,
    "Historical Product Brain v0.1 candidate changed after v0.1.1 freeze.",
  );
  errorsFor(errors, actualTest && manifest.test_sha256 !== actualTest, "v0.1.1 test hash drifted.");
  for (const row of releaseTests) {
    required(errors, row, ["release_test_id", "test_kind", "pass"], "release test");
    errorsFor(
      errors,
      row.pass !== true,
      `${row.release_test_id ?? "release test"} is not passing.`,
    );
    errorsFor(errors, !row.stable_id, `${row.release_test_id ?? "release test"} lacks stable_id.`);
  }
  const ids = new Set();
  for (const row of releaseTests) {
    if (ids.has(row.stable_id)) errors.push(`Duplicate candidate stable_id ${row.stable_id}.`);
    ids.add(row.stable_id);
  }
  const contentPayload = { ...manifest };
  delete contentPayload.content_hash;
  errorsFor(
    errors,
    manifest.content_hash !== sha256(JSON.stringify(contentPayload)),
    "Manifest content hash drifted.",
  );
  return {
    errors,
    manifestHash: manifest.content_hash ?? null,
    counts: { release_tests: releaseTests.length },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await validateProductBrainV011(process.argv[2] ?? defaultDirectory);
  if (result.errors.length) {
    for (const error of result.errors) console.error(error);
    process.exitCode = 1;
  } else
    console.log(
      `Product Brain v0.1.1 validation passed. release_tests=${result.counts.release_tests} manifest_hash=${result.manifestHash}`,
    );
}
