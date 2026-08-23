import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { sourceSeeds } from "./lane-i-source-seed.mjs";
import {
  antiPatterns,
  candidateClaims,
  contradictions,
  escalationQueue,
  evaluationScenarios,
  researchQuestions,
  retrievalTests,
  trendSignals,
} from "./lane-i-intelligence-seed.mjs";

export const OBSERVED_AT = "2026-08-23T00:00:00.000+03:00";
export const FAST_REVIEW_DUE = "2026-10-07T00:00:00.000+03:00";
export const BROAD_REVIEW_DUE = "2027-01-20T00:00:00.000+02:00";
export const HISTORICAL_REVIEW_DUE = "2027-02-19T00:00:00.000+02:00";

export const canonicalFiles = [
  "sources.jsonl",
  "candidate_claims.jsonl",
  "trend_signals.jsonl",
  "contradictions.jsonl",
  "research_questions.jsonl",
  "escalation_queue.jsonl",
  "anti_patterns.jsonl",
  "evaluation_scenarios.jsonl",
  "retrieval_tests.jsonl",
];

const permissions = Object.freeze({
  store_metadata: true,
  store_original_summary: true,
  store_full_article: false,
  store_full_transcript: false,
  store_embeddings: false,
  fine_tune: false,
  redistribute: false,
});

export const normalizeText = (text) => {
  const lf = text.replace(/\r\n?/g, "\n");
  return lf.endsWith("\n") ? lf : `${lf}\n`;
};

export const sha256 = (text) => createHash("sha256").update(text, "utf8").digest("hex");

const canonicalUrlKey = (url) => {
  const parsed = new URL(url);
  parsed.hash = "";
  parsed.hostname = parsed.hostname.toLowerCase();
  parsed.pathname = parsed.pathname === "/" ? "/" : parsed.pathname.replace(/\/+$/, "");
  return parsed.toString();
};

export const dedupeSources = (records) => {
  const byUrl = new Map();
  for (const record of [...records].sort((a, b) => a.source_id.localeCompare(b.source_id))) {
    const key = canonicalUrlKey(record.canonical_url);
    if (!byUrl.has(key)) byUrl.set(key, record);
  }
  return [...byUrl.values()];
};

const sourceReviewDue = (cadence) => {
  if (cadence === "FAST") return FAST_REVIEW_DUE;
  if (cadence === "HISTORICAL") return HISTORICAL_REVIEW_DUE;
  return BROAD_REVIEW_DUE;
};

const sources = dedupeSources(sourceSeeds).map(({ cadence, ...source }) => ({
  ...source,
  observed_at: OBSERVED_AT,
  rights_status: "REFERENCE_ONLY",
  permissions: { ...permissions },
  review_due_at: sourceReviewDue(cadence),
}));

const sourceById = new Map(sources.map((source) => [source.source_id, source]));

const latestPublication = (sourceIds = []) => {
  const publications = sourceIds.map((id) => sourceById.get(id)?.published_at).filter(Boolean);
  return publications.sort().at(-1) ?? "2026-08-23";
};

const derivedRecord = (record, reviewDue = BROAD_REVIEW_DUE) => {
  const references = record.source_ids ?? record.sources ?? record.source_claim_ids ?? [];
  const sourceReferences = references.filter((id) => sourceById.has(id));
  return {
    ...record,
    published_at: sourceReferences.length > 0 ? latestPublication(sourceReferences) : "2026-08-23",
    observed_at: OBSERVED_AT,
    review_due_at: reviewDue,
  };
};

const recordsByFile = new Map([
  ["sources.jsonl", sources],
  [
    "candidate_claims.jsonl",
    candidateClaims.map((record) =>
      derivedRecord(record, record.recency === "FAST_MOVING" ? FAST_REVIEW_DUE : BROAD_REVIEW_DUE),
    ),
  ],
  ["trend_signals.jsonl", trendSignals.map((record) => derivedRecord(record, FAST_REVIEW_DUE))],
  ["contradictions.jsonl", contradictions.map((record) => derivedRecord(record, FAST_REVIEW_DUE))],
  ["research_questions.jsonl", researchQuestions.map((record) => derivedRecord(record))],
  ["escalation_queue.jsonl", escalationQueue.map((record) => derivedRecord(record))],
  ["anti_patterns.jsonl", antiPatterns.map((record) => derivedRecord(record))],
  ["evaluation_scenarios.jsonl", evaluationScenarios.map((record) => derivedRecord(record))],
  ["retrieval_tests.jsonl", retrievalTests.map((record) => derivedRecord(record))],
]);

const idFields = {
  "sources.jsonl": "source_id",
  "candidate_claims.jsonl": "claim_id",
  "trend_signals.jsonl": "signal_id",
  "contradictions.jsonl": "contradiction_id",
  "research_questions.jsonl": "research_question_id",
  "escalation_queue.jsonl": "escalation_id",
  "anti_patterns.jsonl": "anti_pattern_id",
  "evaluation_scenarios.jsonl": "scenario_id",
  "retrieval_tests.jsonl": "retrieval_test_id",
};

const serializeJsonl = (records, idField) =>
  normalizeText(
    [...records]
      .sort((a, b) => a[idField].localeCompare(b[idField]))
      .map((record) => JSON.stringify(record))
      .join("\n"),
  );

const countNameByFile = {
  "sources.jsonl": "sources",
  "candidate_claims.jsonl": "candidate_claims",
  "trend_signals.jsonl": "trend_signals",
  "contradictions.jsonl": "contradictions",
  "research_questions.jsonl": "research_questions",
  "escalation_queue.jsonl": "escalations",
  "anti_patterns.jsonl": "anti_patterns",
  "evaluation_scenarios.jsonl": "evaluation_scenarios",
  "retrieval_tests.jsonl": "retrieval_tests",
};

export const buildLaneIData = async (bundlePath) => {
  await mkdir(bundlePath, { recursive: true });
  const fileMetadata = [];
  const counts = {};

  for (const file of canonicalFiles) {
    const records = recordsByFile.get(file) ?? [];
    const text = serializeJsonl(records, idFields[file]);
    await writeFile(path.join(bundlePath, file), text, "utf8");
    fileMetadata.push({ file, sha256: sha256(text), records: records.length });
    counts[countNameByFile[file]] = records.length;
  }

  const contentHash = sha256(
    normalizeText(fileMetadata.map((entry) => `${entry.file}:${entry.sha256}`).join("\n")),
  );
  const staleRecords = [...recordsByFile.values()]
    .flat()
    .filter((record) => Date.parse(record.review_due_at) < Date.parse(OBSERVED_AT)).length;
  const rightsGaps = sources.filter(
    (source) =>
      source.rights_status !== "REFERENCE_ONLY" ||
      source.permissions.store_full_article !== false ||
      source.permissions.store_full_transcript !== false ||
      source.permissions.store_embeddings !== false ||
      source.permissions.fine_tune !== false ||
      source.permissions.redistribute !== false,
  ).length;

  const manifest = {
    candidate_id: "Marketing Core Lane I v0.2 Candidate",
    candidate_version: "0.2.0-candidate.1",
    lane: "I",
    release_state: "LANE_I_CANDIDATE",
    frozen_at: OBSERVED_AT,
    content_hash_algorithm: "sha256",
    normalization: "UTF8_LF_FINAL_NEWLINE",
    files: fileMetadata,
    content_hash: contentHash,
    manifest_boundary: {
      canonical_artifact_count: canonicalFiles.length,
      included: "All nine canonical Lane I JSONL artifacts.",
      excluded:
        "manifest.json is excluded from its own content hash to prevent a self-reference cycle; active and report files are governance records, not canonical discovery data.",
    },
    counts: {
      ...counts,
      source_authors_or_organizations: new Set(sources.map((source) => source.organization)).size,
      stale_records: staleRecords,
      rights_gaps: rightsGaps,
      unsupported_approved_claims: 0,
    },
    source_deduplication: {
      method: "NORMALIZED_CANONICAL_URL_KEEP_LOWEST_SOURCE_ID",
      input_records: sourceSeeds.length,
      output_records: sources.length,
    },
    rights_policy: {
      rights_status: "REFERENCE_ONLY",
      store_metadata: true,
      store_original_summary: true,
      store_full_article: false,
      store_full_transcript: false,
      store_embeddings: false,
      fine_tune: false,
      redistribute: false,
    },
    approval: {
      state: "NEEDS_HUMAN_EXPERT_REVIEW",
      shared_release_updated: false,
      production_import_authorized: false,
      cross_lane_synthesis_performed: false,
    },
  };

  await writeFile(
    path.join(bundlePath, "manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8",
  );
  return manifest;
};

const isMain =
  process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isMain) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const output = path.resolve(
    process.argv[2] ?? path.join(root, "data", "marketing-core-v0.2-candidate", "lane-i"),
  );
  const manifest = await buildLaneIData(output);
  console.log(
    `Lane I data built: ${manifest.counts.sources} sources, ${manifest.counts.candidate_claims} candidate claims, ${manifest.counts.escalations} escalations.`,
  );
}
