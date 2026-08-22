import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { canonicalFiles, normalizeText, sha256, validateBundle } from "./validate-lane-b.mjs";

const defaultBundle = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../data/marketing-core-v0.2-candidate/lane-b",
);
const bundlePath = path.resolve(process.argv[2] ?? defaultBundle);

const preflight = await validateBundle(bundlePath, { requireManifest: false });
if (preflight.errors.length > 0) {
  console.error("Cannot finalize an invalid Lane B bundle:");
  for (const error of preflight.errors) console.error(`- ${error}`);
  process.exit(1);
}

const files = [];
for (const file of canonicalFiles) {
  const text = await readFile(path.join(bundlePath, file), "utf8");
  const records = normalizeText(text)
    .split("\n")
    .filter((line) => line.trim() !== "").length;
  files.push({ file, sha256: sha256(normalizeText(text)), records });
}

const contentHash = sha256(files.map((entry) => `${entry.file}:${entry.sha256}`).join("\n") + "\n");

const manifest = {
  candidate_id: "Marketing Core Lane B v0.2 Candidate",
  candidate_version: "0.2.0-candidate.1",
  lane: "B",
  release_state: "LANE_B_CANDIDATE",
  frozen_at: "2026-08-22T00:00:00.000+03:00",
  content_hash_algorithm: "sha256",
  normalization: "UTF8_LF_FINAL_NEWLINE",
  files,
  content_hash: contentHash,
  manifest_boundary: {
    canonical_artifact_count: canonicalFiles.length,
    included: "All eight canonical Lane B JSONL candidate artifacts.",
    excluded:
      "manifest.json is excluded from its own content hash to prevent a self-reference cycle; active and report files are governance records, not canonical research data.",
  },
  counts: preflight.counts,
  approval: {
    state: "NEEDS_HUMAN_EXPERT_REVIEW",
    shared_release_updated: false,
    production_import_authorized: false,
  },
};

await writeFile(
  path.join(bundlePath, "manifest.json"),
  `${JSON.stringify(manifest, null, 2)}\n`,
  "utf8",
);

const final = await validateBundle(bundlePath);
if (final.errors.length > 0) {
  console.error("Finalized Lane B manifest failed verification:");
  for (const error of final.errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(`Lane B manifest finalized: ${contentHash}.`);
