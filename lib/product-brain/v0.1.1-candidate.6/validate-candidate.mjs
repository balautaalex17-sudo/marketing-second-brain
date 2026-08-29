import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  PRODUCT_BRAIN_CANDIDATE_6_BASELINE_COMMIT,
  PRODUCT_BRAIN_CANDIDATE_6_CONTRACT_DEFINITION,
  PRODUCT_BRAIN_CANDIDATE_6_CONTRACT_ID,
  PRODUCT_BRAIN_CANDIDATE_6_CONTRACT_SHA256,
  PRODUCT_BRAIN_CANDIDATE_6_CONTRACT_VERSION,
  PRODUCT_BRAIN_CANDIDATE_6_IMPLEMENTATION_COMMIT,
  PRODUCT_BRAIN_CANDIDATE_6_IMPLEMENTATION_FILES,
  PRODUCT_BRAIN_CANDIDATE_6_PREDECESSOR,
  PRODUCT_BRAIN_CANDIDATE_6_PROFESSIONAL_RELEASE,
  PRODUCT_BRAIN_CANDIDATE_6_RELEASE_KINDS,
  PRODUCT_BRAIN_CANDIDATE_6_TEST_FILES,
} from "./contract.mjs";
import { verifyCandidate5Freeze } from "./verify-candidate-5-freeze.mjs";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const defaultDirectory = path.join(projectRoot, "active", "product-brain", "candidate-6");
const expectedFiles = [
  "contract.json",
  "product_brain_v0.1.1_candidate_6_manifest.json",
  "release_tests.jsonl",
];
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const check = (errors, condition, message) => {
  if (!condition) errors.push(message);
};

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
    return (await readFile(filePath, "utf8"))
      .trim()
      .split(/\r?\n/u)
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  } catch (error) {
    errors.push(`${path.basename(filePath)} is not valid JSONL: ${error.message}`);
    return [];
  }
}

async function fileSetSnapshot(root, files) {
  try {
    const pieces = [];
    for (const name of files) {
      pieces.push(`${name}:${sha256(await readFile(path.join(root, name)))}`);
    }
    return sha256(pieces.join("\n"));
  } catch {
    return null;
  }
}

export async function validateProductBrainCandidate6(
  directory = defaultDirectory,
  { root = projectRoot } = {},
) {
  const errors = [...(await verifyCandidate5Freeze())];
  const names = await readdir(directory).catch(() => []);
  check(
    errors,
    JSON.stringify(names.sort()) === JSON.stringify([...expectedFiles].sort()),
    "Candidate.6 artifact file set drifted.",
  );
  const manifest = await readJson(
    path.join(directory, "product_brain_v0.1.1_candidate_6_manifest.json"),
    errors,
  );
  const contract = await readJson(path.join(directory, "contract.json"), errors);
  const releaseTests = await readJsonl(path.join(directory, "release_tests.jsonl"), errors);
  if (!manifest || !contract) return { errors, contractHash: null, testHash: null };

  check(
    errors,
    manifest.contract_id === PRODUCT_BRAIN_CANDIDATE_6_CONTRACT_ID,
    "Contract ID drifted.",
  );
  check(
    errors,
    manifest.contract_version === PRODUCT_BRAIN_CANDIDATE_6_CONTRACT_VERSION,
    "Contract version drifted.",
  );
  check(
    errors,
    manifest.contract_sha256 === PRODUCT_BRAIN_CANDIDATE_6_CONTRACT_SHA256,
    "Contract hash drifted.",
  );
  check(
    errors,
    JSON.stringify(contract) === JSON.stringify(PRODUCT_BRAIN_CANDIDATE_6_CONTRACT_DEFINITION),
    "Contract definition drifted.",
  );
  check(
    errors,
    manifest.baseline_commit === PRODUCT_BRAIN_CANDIDATE_6_BASELINE_COMMIT,
    "Baseline commit drifted.",
  );
  check(
    errors,
    manifest.implementation_commit === PRODUCT_BRAIN_CANDIDATE_6_IMPLEMENTATION_COMMIT,
    "Implementation commit drifted.",
  );
  check(
    errors,
    manifest.release_state === "INTERNAL_BETA_CANDIDATE_NOT_DEPLOYED",
    "Release state drifted.",
  );
  check(
    errors,
    JSON.stringify(manifest.predecessor) === JSON.stringify(PRODUCT_BRAIN_CANDIDATE_6_PREDECESSOR),
    "Candidate.5 predecessor pin drifted.",
  );
  check(
    errors,
    JSON.stringify(manifest.professional_release) ===
      JSON.stringify(PRODUCT_BRAIN_CANDIDATE_6_PROFESSIONAL_RELEASE),
    "Professional release pin drifted.",
  );
  const professionalManifest = await readJson(
    path.join(root, "data/marketing-core-v0.3.1-candidate/manifest.json"),
    errors,
  );
  check(
    errors,
    professionalManifest?.content_hash ===
      PRODUCT_BRAIN_CANDIDATE_6_PROFESSIONAL_RELEASE.content_hash,
    "Frozen Professional release changed.",
  );
  check(
    errors,
    JSON.stringify(manifest.test_files) === JSON.stringify(PRODUCT_BRAIN_CANDIDATE_6_TEST_FILES),
    "Candidate.6 test-file set drifted.",
  );
  check(
    errors,
    manifest.test_sha256 === (await fileSetSnapshot(root, PRODUCT_BRAIN_CANDIDATE_6_TEST_FILES)),
    "Candidate.6 test hash drifted.",
  );
  check(
    errors,
    JSON.stringify(manifest.implementation_files) ===
      JSON.stringify(PRODUCT_BRAIN_CANDIDATE_6_IMPLEMENTATION_FILES),
    "Candidate.6 implementation-file set drifted.",
  );
  check(
    errors,
    manifest.implementation_sha256 ===
      (await fileSetSnapshot(root, PRODUCT_BRAIN_CANDIDATE_6_IMPLEMENTATION_FILES)),
    "Candidate.6 implementation hash drifted.",
  );
  check(
    errors,
    manifest.status?.live === false &&
      manifest.status?.deployed === false &&
      manifest.status?.production_customer_ready === false &&
      manifest.status?.consequential_actions_enabled === false,
    "Candidate.6 status boundaries drifted.",
  );
  check(
    errors,
    manifest.validation_boundaries?.database_reset_executed === false &&
      manifest.validation_boundaries?.database_pgtap_executed === false &&
      manifest.validation_boundaries?.staged_migration_commit_cycle_executed === false,
    "Database validation boundaries are not truthful.",
  );
  check(
    errors,
    releaseTests.length === PRODUCT_BRAIN_CANDIDATE_6_RELEASE_KINDS.length,
    "Release-test count drifted.",
  );
  releaseTests.forEach((row, index) => {
    check(
      errors,
      row.stable_id === `PB-C6-RT-${String(index + 1).padStart(3, "0")}`,
      "Release-test stable ID drifted.",
    );
    check(
      errors,
      row.test_kind === PRODUCT_BRAIN_CANDIDATE_6_RELEASE_KINDS[index],
      "Release-test kind drifted.",
    );
    check(errors, row.pass === true, `${row.stable_id ?? "Release test"} is not passing.`);
  });
  const contentPayload = { ...manifest };
  delete contentPayload.content_hash;
  check(
    errors,
    manifest.content_hash === sha256(JSON.stringify(contentPayload)),
    "Manifest content hash drifted.",
  );

  return {
    errors,
    contractHash: manifest.contract_sha256 ?? null,
    testHash: manifest.test_sha256 ?? null,
    implementationHash: manifest.implementation_sha256 ?? null,
    manifestHash: manifest.content_hash ?? null,
    releaseTestCount: releaseTests.length,
  };
}

if (process.argv[1]?.endsWith("validate-candidate.mjs")) {
  const result = await validateProductBrainCandidate6(process.argv[2] ?? defaultDirectory);
  if (result.errors.length) {
    result.errors.forEach((error) => console.error(error));
    process.exitCode = 1;
  } else {
    console.log(
      `Product Brain Candidate.6 validation passed. release_tests=${result.releaseTestCount} contract_hash=${result.contractHash} test_hash=${result.testHash}`,
    );
  }
}
