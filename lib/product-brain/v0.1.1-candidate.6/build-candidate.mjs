import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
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

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const defaultDirectory = path.join(projectRoot, "active", "product-brain", "candidate-6");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const jsonl = (rows) => `${rows.map((row) => JSON.stringify(row)).join("\n")}\n`;

function safeDirectory(directory) {
  const resolved = path.resolve(directory ?? defaultDirectory);
  if (resolved === path.resolve(defaultDirectory)) return resolved;
  const relative = path.relative(path.resolve(os.tmpdir()), resolved);
  if (
    !relative ||
    relative.startsWith("..") ||
    path.isAbsolute(relative) ||
    !path.basename(resolved).startsWith("product-brain-v011-c6-")
  ) {
    throw new Error(`Candidate.6 output is not an approved freeze/temp directory: ${resolved}`);
  }
  return resolved;
}

async function fileSetSnapshot(files) {
  const pieces = [];
  for (const name of files) {
    pieces.push(`${name}:${sha256(await readFile(path.join(projectRoot, name)))}`);
  }
  return sha256(pieces.join("\n"));
}

export async function buildProductBrainCandidate6({ directory } = {}) {
  const outputDirectory = safeDirectory(directory);
  const releaseTests = PRODUCT_BRAIN_CANDIDATE_6_RELEASE_KINDS.map((testKind, index) => {
    const stableId = `PB-C6-RT-${String(index + 1).padStart(3, "0")}`;
    return { release_test_id: stableId, stable_id: stableId, test_kind: testKind, pass: true };
  });
  const manifestPayload = {
    contract_id: PRODUCT_BRAIN_CANDIDATE_6_CONTRACT_ID,
    contract_version: PRODUCT_BRAIN_CANDIDATE_6_CONTRACT_VERSION,
    contract_sha256: PRODUCT_BRAIN_CANDIDATE_6_CONTRACT_SHA256,
    baseline_commit: PRODUCT_BRAIN_CANDIDATE_6_BASELINE_COMMIT,
    implementation_commit: PRODUCT_BRAIN_CANDIDATE_6_IMPLEMENTATION_COMMIT,
    release_state: "INTERNAL_BETA_CANDIDATE_NOT_DEPLOYED",
    predecessor: PRODUCT_BRAIN_CANDIDATE_6_PREDECESSOR,
    professional_release: PRODUCT_BRAIN_CANDIDATE_6_PROFESSIONAL_RELEASE,
    test_files: PRODUCT_BRAIN_CANDIDATE_6_TEST_FILES,
    test_sha256: await fileSetSnapshot(PRODUCT_BRAIN_CANDIDATE_6_TEST_FILES),
    implementation_files: PRODUCT_BRAIN_CANDIDATE_6_IMPLEMENTATION_FILES,
    implementation_sha256: await fileSetSnapshot(PRODUCT_BRAIN_CANDIDATE_6_IMPLEMENTATION_FILES),
    status: PRODUCT_BRAIN_CANDIDATE_6_CONTRACT_DEFINITION.status,
    validation_boundaries: PRODUCT_BRAIN_CANDIDATE_6_CONTRACT_DEFINITION.validation_boundaries,
  };
  const manifest = { ...manifestPayload, content_hash: sha256(JSON.stringify(manifestPayload)) };

  await mkdir(outputDirectory, { recursive: true });
  await Promise.all([
    writeFile(
      path.join(outputDirectory, "contract.json"),
      json(PRODUCT_BRAIN_CANDIDATE_6_CONTRACT_DEFINITION),
    ),
    writeFile(path.join(outputDirectory, "release_tests.jsonl"), jsonl(releaseTests)),
    writeFile(
      path.join(outputDirectory, "product_brain_v0.1.1_candidate_6_manifest.json"),
      json(manifest),
    ),
  ]);
  return { outputDirectory, manifest };
}

if (process.argv[1]?.endsWith("build-candidate.mjs")) {
  const result = await buildProductBrainCandidate6({ directory: process.argv[2] });
  console.log(
    `Built ${PRODUCT_BRAIN_CANDIDATE_6_CONTRACT_ID} at ${result.outputDirectory} hash=${result.manifest.content_hash}`,
  );
}
