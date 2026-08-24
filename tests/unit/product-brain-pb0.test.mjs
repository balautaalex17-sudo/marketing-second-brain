import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test, { after, before } from "node:test";
import { buildProductBrainPb0 } from "../../lib/product-brain/build-pb0.mjs";
import { PB0_ARTIFACT_FILES } from "../../lib/product-brain/pb0-contract.mjs";
import { validateProductBrainPb0 } from "../../scripts/validate-product-brain-pb0.mjs";

const root = process.cwd();
const canonicalDirectory = path.join(root, "data", "product-brain-pb0-candidate");
const temporaryDirectories = [];
const sha256 = (value) => createHash("sha256").update(value).digest("hex");

async function fixtureDirectory() {
  const directory = await mkdtemp(path.join(os.tmpdir(), "product-brain-pb0-test-"));
  temporaryDirectories.push(directory);
  await cp(canonicalDirectory, directory, { recursive: true });
  return directory;
}

async function updateJsonl(directory, fileName, change) {
  const filePath = path.join(directory, fileName);
  const rows = (await readFile(filePath, "utf8"))
    .trim()
    .split("\n")
    .map((line, index) => change(JSON.parse(line), index));
  await writeFile(filePath, `${rows.map((row) => JSON.stringify(row)).join("\n")}\n`, "utf8");
}

async function rehashManifest(directory) {
  const manifestPath = path.join(directory, "pb0_manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  for (const fileName of PB0_ARTIFACT_FILES) {
    const content = await readFile(path.join(directory, fileName), "utf8");
    manifest.artifact_counts[fileName] = content.trim() ? content.trim().split("\n").length : 0;
    manifest.artifact_sha256[fileName] = sha256(content);
  }
  manifest.content_hash = sha256(
    PB0_ARTIFACT_FILES.map((fileName) => `${fileName}:${manifest.artifact_sha256[fileName]}`).join(
      "\n",
    ),
  );
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
}

async function errorsAfter(directory) {
  return (await validateProductBrainPb0(directory)).errors.join("\n");
}

async function snapshot(directory) {
  return Object.fromEntries(
    await Promise.all(
      ["pb0_manifest.json", ...PB0_ARTIFACT_FILES].map(async (fileName) => [
        fileName,
        sha256(await readFile(path.join(directory, fileName), "utf8")),
      ]),
    ),
  );
}

before(async () => {
  await buildProductBrainPb0();
});

after(async () => {
  await Promise.all(
    temporaryDirectories.map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

test("validates the canonical PB0 candidate", async () => {
  const result = await validateProductBrainPb0();
  assert.deepEqual(result.errors, []);
  assert.equal(result.counts.knowledge_records, 3);
  assert.match(result.manifestHash, /^[a-f0-9]{64}$/);
});

test("rebuilds the deterministic PB0 candidate reproducibly", async () => {
  const beforeBuild = await snapshot(canonicalDirectory);
  await buildProductBrainPb0();
  assert.deepEqual(await snapshot(canonicalDirectory), beforeBuild);
});

test("refuses an unsafe builder output target without deleting it", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "pb0-unsafe-builder-"));
  temporaryDirectories.push(directory);
  const sentinel = path.join(directory, "must-survive.txt");
  await writeFile(sentinel, "preserve me", "utf8");
  await assert.rejects(buildProductBrainPb0({ directory }), /PB0 output directory must be/);
  assert.equal(await readFile(sentinel, "utf8"), "preserve me");
});

test("rejects evidence that crosses tenant scope", async () => {
  const directory = await fixtureDirectory();
  await updateJsonl(directory, "evidence_items.jsonl", (row, index) =>
    index === 0 ? { ...row, tenant_id: "tenant_other" } : row,
  );
  await rehashManifest(directory);
  assert.match(
    await errorsAfter(directory),
    /crosses tenant\/business scope through source version/,
  );
});

test("rejects a FACT without a human confirmation", async () => {
  const directory = await fixtureDirectory();
  await updateJsonl(directory, "review_actions.jsonl", (row, index) =>
    index === 0 ? { ...row, target_id: "PB0-KR-OTHER" } : row,
  );
  await rehashManifest(directory);
  assert.match(
    await errorsAfter(directory),
    /PB0-KR-001 FACT lacks a matching human CONFIRM review action/,
  );
});

test("rejects UNKNOWN records with an asserted value or no collection task", async () => {
  const directory = await fixtureDirectory();
  await updateJsonl(directory, "knowledge_records.jsonl", (row) =>
    row.knowledge_record_id === "PB0-KR-003"
      ? { ...row, value: "guessed", next_collection_task: "" }
      : row,
  );
  await rehashManifest(directory);
  const errors = await errorsAfter(directory);
  assert.match(errors, /UNKNOWN must have value null/);
  assert.match(errors, /UNKNOWN lacks a next collection task/);
});

test("rejects completed unauthorized website onboarding", async () => {
  const directory = await fixtureDirectory();
  await updateJsonl(directory, "ingestion_runs.jsonl", (row) =>
    row.ingestion_run_id === "PB0-ING-002"
      ? { ...row, status: "COMPLETED", fetch_policy: null }
      : row,
  );
  await rehashManifest(directory);
  const errors = await errorsAfter(directory);
  assert.match(errors, /completed website ingestion without explicit authorization/);
  assert.match(errors, /completed website ingestion without a bounded fetch policy/);
});

test("rejects a Product context assertion without a FACT citation", async () => {
  const directory = await fixtureDirectory();
  await updateJsonl(directory, "context_envelopes.jsonl", (row) => ({
    ...row,
    partitions: {
      ...row.partitions,
      product: row.partitions.product.map((entry, index) =>
        index === 0 ? { ...entry, citation_evidence_ids: [] } : entry,
      ),
    },
  }));
  await rehashManifest(directory);
  assert.match(await errorsAfter(directory), /product entry lacks a citation/);
});

test("rejects unapproved Professional context", async () => {
  const directory = await fixtureDirectory();
  await updateJsonl(directory, "context_envelopes.jsonl", (row) => ({
    ...row,
    partitions: { ...row.partitions, professional: [{ text: "industry prior" }] },
  }));
  await rehashManifest(directory);
  assert.match(await errorsAfter(directory), /non-empty unapproved Professional partition/);
});

test("rejects a context token budget overflow", async () => {
  const directory = await fixtureDirectory();
  await updateJsonl(directory, "context_envelopes.jsonl", (row) => ({
    ...row,
    estimated_tokens: row.max_context_tokens + 1,
  }));
  await rehashManifest(directory);
  assert.match(await errorsAfter(directory), /exceeds its context token budget/);
});

test("rejects revision pin/hash drift", async () => {
  const directory = await fixtureDirectory();
  await updateJsonl(directory, "brain_revisions.jsonl", (row) => ({
    ...row,
    source_version_ids: ["PB0-SV-MANUAL-001"],
  }));
  await rehashManifest(directory);
  assert.match(await errorsAfter(directory), /content hash drifted/);
});

test("rejects expanded raw-body or embedding rights", async () => {
  const directory = await fixtureDirectory();
  await updateJsonl(directory, "source_versions.jsonl", (row, index) =>
    index === 0 ? { ...row, permissions: { create_embeddings: true } } : row,
  );
  await rehashManifest(directory);
  assert.match(await errorsAfter(directory), /expands raw-body or embedding rights/);
});

test("rejects manifest and release-state drift", async () => {
  const directory = await fixtureDirectory();
  await updateJsonl(directory, "knowledge_records.jsonl", (row, index) =>
    index === 0 ? { ...row, value: "manifest drift" } : row,
  );
  const manifestPath = path.join(directory, "pb0_manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  manifest.release_state = "RELEASED";
  manifest.implementation_state = "RUNTIME";
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  const errors = await errorsAfter(directory);
  assert.match(errors, /Manifest drift for knowledge_records.jsonl/);
  assert.match(errors, /Manifest release_state must be CANDIDATE/);
  assert.match(errors, /Manifest implementation_state must be CONTRACT_ONLY/);
});
