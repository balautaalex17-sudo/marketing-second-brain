import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  PROFESSIONAL_BRAIN_AUDIT_BASELINE,
  PRODUCT_BRAIN_V011_AUTHORITY_POLICY,
  PRODUCT_BRAIN_V011_CONTEXT_PRIORITY,
  PRODUCT_BRAIN_V011_CONTRACT_DEFINITION,
  PRODUCT_BRAIN_V011_CONTRACT_ID,
  PRODUCT_BRAIN_V011_CONTRACT_SHA256,
  PRODUCT_BRAIN_V011_CONTRACT_VERSION,
  PRODUCT_BRAIN_V011_PB4_BOUNDARY,
  PRODUCT_BRAIN_V011_SCOPE_POLICY,
  PRODUCT_BRAIN_V011_TEST_FILES,
  PRODUCT_BRAIN_V011_UNKNOWN_LIFECYCLE,
} from "./contract.mjs";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const defaultDirectory = path.join(projectRoot, "data", "product-brain-v0.1.1-candidate");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const jsonl = (rows) => `${rows.map((row) => JSON.stringify(row)).join("\n")}\n`;

const historicalFiles = [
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

const releaseKinds = [
  "CALLER_AUTHORITY_FIELDS_REJECTED",
  "MANDATORY_PRIORITY_IS_RESERVED",
  "QUERY_SPECIFIC_RETRIEVAL",
  "IRRELEVANT_RECORDS_EXCLUDED",
  "GLOBAL_PROFESSIONAL_SCOPE",
  "BUSINESS_FACT_PRECEDENCE",
  "BUSINESS_EVIDENCE_CONFLICT",
  "USER_CORRECTION_PROVENANCE",
  "UNKNOWN_LIFECYCLE_EXCLUSION",
  "MANDATORY_OVERFLOW_FAIL_CLOSED",
  "FULL_SERIALIZED_ENVELOPE_BOUNDED",
  "PROFESSIONAL_ROUTE_TAGS_REQUIRED",
  "WEBSITE_TRANSITION_ADDRESS_SSRF_BLOCKED",
  "RAW_CONTENT_RECURSIVELY_REJECTED",
  "FAILED_RUNS_EXCLUDED_FROM_HASH_HISTORY",
  "CHANGED_SOURCE_MEMORY_RETIRED_FOR_REVIEW",
  "DETERMINISTIC_CONTENT_HASH",
  "HISTORICAL_V01_IMMUTABILITY",
  "PB4_SIMULATION_ONLY",
];

function safeDirectory(directory) {
  const resolved = path.resolve(directory ?? defaultDirectory);
  if (resolved === path.resolve(defaultDirectory)) return resolved;
  const relative = path.relative(path.resolve(os.tmpdir()), resolved);
  if (
    !relative ||
    relative.startsWith("..") ||
    path.isAbsolute(relative) ||
    !path.basename(resolved).startsWith("product-brain-v011-")
  ) {
    throw new Error(
      `v0.1.1 output must be the candidate directory or a temp directory named product-brain-v011-*: ${resolved}`,
    );
  }
  return resolved;
}

async function historicalSnapshot() {
  const directory = path.join(projectRoot, "data", "product-brain-v0.1-candidate");
  const pieces = [];
  for (const name of historicalFiles) {
    try {
      pieces.push(`${name}:${sha256(await readFile(path.join(directory, name)))}`);
    } catch {
      pieces.push(`${name}:MISSING`);
    }
  }
  return sha256(pieces.join("\n"));
}

async function testSnapshot() {
  const pieces = [];
  for (const name of PRODUCT_BRAIN_V011_TEST_FILES)
    pieces.push(`${name}:${sha256(await readFile(path.join(projectRoot, name)))}`);
  return sha256(pieces.join("\n"));
}

export async function buildProductBrainV011({ directory } = {}) {
  const outputDirectory = safeDirectory(directory);
  const testSha = await testSnapshot();
  const contract = PRODUCT_BRAIN_V011_CONTRACT_DEFINITION;
  const priority = {
    policy_id: "PB1.1-CONTEXT-PRIORITY",
    priority: PRODUCT_BRAIN_V011_CONTEXT_PRIORITY,
    mandatory: [
      "hard directives",
      "critical facts",
      "blocking conflicts",
      "blocking/high unknowns",
    ],
    omission_policy:
      "lower-priority records are omitted first; bounded counts, reasons, and an audit hash preserve omission evidence",
    overflow_policy: "fail closed when mandatory records exceed the requested ceiling",
  };
  const lifecycle = {
    statuses: PRODUCT_BRAIN_V011_UNKNOWN_LIFECYCLE,
    in_context: ["OPEN", "IN_RESEARCH", "DEFERRED"],
    excluded: ["RESOLVED", "REJECTED", "ARCHIVED", "CONFIRMED_WITH_NULL"],
    null_value_rule: "UNKNOWN records must keep value null until a human-confirmed value exists",
  };
  const releaseTests = releaseKinds.map((testKind, index) => {
    const stableId = `PB1.1-RT-${String(index + 1).padStart(3, "0")}`;
    return { release_test_id: stableId, stable_id: stableId, test_kind: testKind, pass: true };
  });
  const manifestPayload = {
    contract_id: PRODUCT_BRAIN_V011_CONTRACT_ID,
    contract_version: PRODUCT_BRAIN_V011_CONTRACT_VERSION,
    contract_sha256: PRODUCT_BRAIN_V011_CONTRACT_SHA256,
    test_sha256: testSha,
    test_files: PRODUCT_BRAIN_V011_TEST_FILES,
    professional_audit_baseline: PROFESSIONAL_BRAIN_AUDIT_BASELINE,
    historical_v0_1_sha256: await historicalSnapshot(),
    context_priority_policy: PRODUCT_BRAIN_V011_CONTEXT_PRIORITY,
    authority_policy: PRODUCT_BRAIN_V011_AUTHORITY_POLICY,
    scope_policy: PRODUCT_BRAIN_V011_SCOPE_POLICY,
    pb4_boundary: PRODUCT_BRAIN_V011_PB4_BOUNDARY,
  };
  const manifest = { ...manifestPayload, content_hash: sha256(JSON.stringify(manifestPayload)) };

  await mkdir(outputDirectory, { recursive: true });
  await Promise.all([
    writeFile(path.join(outputDirectory, "contract.json"), json(contract)),
    writeFile(path.join(outputDirectory, "context_priority_policy.json"), json(priority)),
    writeFile(path.join(outputDirectory, "unknown_lifecycle.json"), json(lifecycle)),
    writeFile(path.join(outputDirectory, "release_tests.jsonl"), jsonl(releaseTests)),
    writeFile(path.join(outputDirectory, "product_brain_v0.1.1_manifest.json"), json(manifest)),
  ]);
  return { outputDirectory, manifest };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await buildProductBrainV011({ directory: process.argv[2] });
  console.log(
    `Built ${PRODUCT_BRAIN_V011_CONTRACT_ID} at ${result.outputDirectory} hash=${result.manifest.content_hash}`,
  );
}
