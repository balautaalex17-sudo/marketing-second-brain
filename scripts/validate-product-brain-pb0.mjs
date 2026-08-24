import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  PB0_ARTIFACT_FILES,
  PB0_AUTHORITY_ORDER,
  PB0_CANDIDATE_VERSION,
  PB0_CONTRACT_SHA256,
  PB0_CONTRACT_VERSION,
  PB0_CONTEXT_PARTITIONS,
  PB0_KNOWLEDGE_STATES,
  PB0_MAX_CONTEXT_TOKENS,
} from "../lib/product-brain/pb0-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defaultDirectory = path.join(root, "data", "product-brain-pb0-candidate");
const canonicalArtifacts = [
  "ingestion_runs.jsonl",
  "sources.jsonl",
  "source_versions.jsonl",
  "evidence_items.jsonl",
  "review_actions.jsonl",
  "knowledge_records.jsonl",
  "product_projections.jsonl",
  "brain_revisions.jsonl",
  "context_envelopes.jsonl",
  "retrieval_tests.jsonl",
];
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const allowedKnowledgeStates = new Set(PB0_KNOWLEDGE_STATES);
const allowedAuthority = new Set(PB0_AUTHORITY_ORDER);
const requiredContextPartitions = [...PB0_CONTEXT_PARTITIONS];

function push(errors, message) {
  errors.push(message);
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function required(errors, row, label, fields) {
  for (const field of fields) {
    if (row?.[field] === undefined || row?.[field] === null || row?.[field] === "") {
      push(errors, `${label} lacks ${field}.`);
    }
  }
}

function ids(errors, rows, field, fileName) {
  const result = new Set();
  for (const row of rows) {
    const id = row?.[field];
    if (typeof id !== "string" || id.length === 0) continue;
    if (result.has(id)) push(errors, `${fileName} duplicates ${id}.`);
    result.add(id);
  }
  return result;
}

function indexBy(rows, field) {
  return new Map(rows.filter((row) => row?.[field]).map((row) => [row[field], row]));
}

function rowId(row, field, fallback) {
  if (typeof row?.[field] === "string" && row[field]) return row[field];
  return fallback;
}

function idsField(row, field) {
  return Array.isArray(row?.[field]) ? row[field] : [];
}

function validScope(row) {
  return (
    typeof row?.tenant_id === "string" &&
    row.tenant_id.length > 0 &&
    typeof row?.business_id === "string" &&
    row.business_id.length > 0
  );
}

function sameScope(left, right) {
  return Boolean(
    left && right && left.tenant_id === right.tenant_id && left.business_id === right.business_id,
  );
}

function linkedScope(errors, left, right, relation, label) {
  if (!sameScope(left, right))
    push(errors, `${label} crosses tenant/business scope through ${relation}.`);
}

function timestamp(value) {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function hasTruthyForbidden(object, expression) {
  return (
    isObject(object) &&
    Object.entries(object).some(([key, value]) => expression.test(key) && value === true)
  );
}

async function parseJsonl(directory, fileName, errors) {
  let content;
  try {
    content = await readFile(path.join(directory, fileName), "utf8");
  } catch {
    push(errors, `${fileName} is missing.`);
    return { content: "", rows: [] };
  }
  if (!content.endsWith("\n")) push(errors, `${fileName} must end with a newline.`);
  const body = content.trim();
  if (!body) return { content, rows: [] };
  const rows = [];
  for (const [index, line] of body.split("\n").entries()) {
    try {
      const item = JSON.parse(line);
      if (!isObject(item)) push(errors, `${fileName} line ${index + 1} must be a JSON object.`);
      else rows.push(item);
    } catch {
      push(errors, `${fileName} line ${index + 1} is not valid JSON.`);
    }
  }
  return { content, rows };
}

async function readManifest(directory, errors) {
  try {
    return {
      manifest: JSON.parse(await readFile(path.join(directory, "pb0_manifest.json"), "utf8")),
    };
  } catch (error) {
    push(
      errors,
      error instanceof SyntaxError
        ? "pb0_manifest.json is not valid JSON."
        : "pb0_manifest.json is missing.",
    );
    return { manifest: {} };
  }
}

function validateManifest(errors, manifest, datasets) {
  required(errors, manifest, "manifest", [
    "candidate_version",
    "contract_version",
    "contract_sha256",
    "release_state",
    "implementation_state",
    "artifact_files",
    "artifact_counts",
    "artifact_sha256",
    "content_hash",
  ]);
  if (manifest.candidate_version !== PB0_CANDIDATE_VERSION)
    push(errors, "Manifest has an invalid candidate version.");
  if (manifest.release_state !== "CANDIDATE")
    push(errors, "Manifest release_state must be CANDIDATE.");
  if (manifest.implementation_state !== "CONTRACT_ONLY")
    push(errors, "Manifest implementation_state must be CONTRACT_ONLY.");
  if (
    manifest.contract_version !== PB0_CONTRACT_VERSION ||
    manifest.contract_sha256 !== PB0_CONTRACT_SHA256
  )
    push(errors, "Manifest contract version or hash drifted.");
  const artifacts = manifest.artifact_files;
  if (
    !Array.isArray(artifacts) ||
    artifacts.length !== canonicalArtifacts.length ||
    artifacts.some((artifact, index) => artifact !== canonicalArtifacts[index])
  ) {
    push(errors, "Manifest canonical artifact list or order drifted.");
    return;
  }
  const contentHashInput = [];
  for (const fileName of artifacts) {
    const dataset = datasets[fileName];
    const rows = dataset?.rows ?? [];
    const content = dataset?.content ?? "";
    if (manifest.artifact_counts?.[fileName] !== rows.length)
      push(errors, `Manifest record count drift for ${fileName}.`);
    const actualHash = sha256(content);
    if (manifest.artifact_sha256?.[fileName] !== actualHash)
      push(errors, `Manifest drift for ${fileName}.`);
    contentHashInput.push(`${fileName}:${actualHash}`);
  }
  if (manifest.content_hash !== sha256(contentHashInput.join("\n")))
    push(errors, "Manifest content hash drifted.");
}

function validateScope(errors, rows, fileName, idField) {
  for (const row of rows) {
    const id = rowId(row, idField, fileName);
    if (!validScope(row)) push(errors, `${id} lacks a tenant/business scope.`);
  }
}

function validateStableIds(errors, datasets, manifest) {
  const stableIds = new Set();
  const records = [
    ["manifest", manifest],
    ...canonicalArtifacts.flatMap((fileName) =>
      datasets[fileName].rows.map((row) => [fileName, row]),
    ),
  ];
  for (const [fileName, row] of records) {
    if (typeof row?.stable_id !== "string" || row.stable_id.length === 0) {
      push(errors, `${fileName} record lacks stable_id.`);
      continue;
    }
    if (stableIds.has(row.stable_id)) push(errors, `Stable ID duplicates ${row.stable_id}.`);
    stableIds.add(row.stable_id);
  }
}

function validateIngestionRuns(errors, datasets) {
  const rows = datasets["ingestion_runs.jsonl"].rows;
  const runIds = ids(errors, rows, "ingestion_run_id", "ingestion_runs.jsonl");
  const sources = indexBy(datasets["sources.jsonl"].rows, "source_id");
  for (const run of rows) {
    const id = rowId(run, "ingestion_run_id", "ingestion run");
    required(errors, run, id, [
      "ingestion_run_id",
      "tenant_id",
      "business_id",
      "run_type",
      "status",
      "source_ids",
      "created_at",
    ]);
    if (!timestamp(run.created_at)) push(errors, `${id} has an invalid created_at timestamp.`);
    for (const sourceId of idsField(run, "source_ids")) {
      const source = sources.get(sourceId);
      if (!source) push(errors, `${id} references a missing source ${sourceId}.`);
      else linkedScope(errors, run, source, "source", id);
    }
    const isWebsite = /website/i.test(run.run_type);
    if (!isWebsite) continue;
    required(errors, run, id, ["authorization_status", "fetch_policy"]);
    const complete = run.status === "COMPLETED";
    if (complete && run.authorization_status !== "AUTHORIZED")
      push(errors, `${id} completed website ingestion without explicit authorization.`);
    if (
      complete &&
      (!isObject(run.fetch_policy) ||
        !Number.isFinite(run.fetch_policy.max_pages) ||
        !Number.isFinite(run.fetch_policy.max_urls) ||
        !Number.isFinite(run.fetch_policy.max_requests))
    )
      push(errors, `${id} completed website ingestion without a bounded fetch policy.`);
    if (run.status === "NOT_EXECUTED_REQUIRES_AUTHORIZATION") {
      if (run.authorization_status === "AUTHORIZED")
        push(errors, `${id} has contradictory website authorization state.`);
      if (
        run.source_ids.length > 0 ||
        run.claimed_fact_ids?.length > 0 ||
        run.fetched_urls?.length > 0
      )
        push(errors, `${id} must not reference fetched website outputs before authorization.`);
    }
  }
  return runIds;
}

function validateSources(errors, datasets) {
  const rows = datasets["sources.jsonl"].rows;
  const sourceIds = ids(errors, rows, "source_id", "sources.jsonl");
  for (const source of rows) {
    const id = rowId(source, "source_id", "source");
    required(errors, source, id, [
      "source_id",
      "tenant_id",
      "business_id",
      "source_kind",
      "canonical_locator",
      "created_at",
      "rights_status",
    ]);
    if (
      typeof source.canonical_locator === "string" &&
      !/^(https?:\/\/|internal:\/\/)/.test(source.canonical_locator)
    )
      push(errors, `${id} has an invalid canonical locator.`);
  }
  return sourceIds;
}

function validateSourceVersions(errors, datasets) {
  const rows = datasets["source_versions.jsonl"].rows;
  const versionIds = ids(errors, rows, "source_version_id", "source_versions.jsonl");
  const sources = indexBy(datasets["sources.jsonl"].rows, "source_id");
  for (const version of rows) {
    const id = rowId(version, "source_version_id", "source version");
    required(errors, version, id, [
      "source_version_id",
      "source_id",
      "tenant_id",
      "business_id",
      "rights_status",
      "retention_policy",
      "freshness_class",
    ]);
    if (!("content_hash" in version)) push(errors, `${id} lacks content_hash.`);
    if (!("review_due_at" in version)) push(errors, `${id} lacks review_due_at.`);
    const source = sources.get(version.source_id);
    if (!source) push(errors, `${id} references a missing source.`);
    else {
      linkedScope(errors, version, source, "source", id);
      if (!idsField(source, "source_version_ids").includes(version.source_version_id))
        push(errors, `${id} is not reciprocally declared by its source.`);
    }
    const notExecuted = version.capture_status === "NOT_EXECUTED_REQUIRES_AUTHORIZATION";
    if (
      notExecuted
        ? version.content_hash !== null
        : !/^[a-f0-9]{64}$/.test(String(version.content_hash ?? ""))
    )
      push(errors, `${id} has an invalid content SHA-256.`);
    if (!notExecuted && !timestamp(version.captured_at))
      push(errors, `${id} has an invalid captured_at timestamp.`);
    if (version.immutable !== true) push(errors, `${id} must be immutable.`);
    const forbiddenBodyKey = Object.keys(version).find(
      (key) =>
        /^(raw_?)?(body|content|html|text)$/i.test(key) ||
        /raw.*(body|content|html|text)/i.test(key),
    );
    if (forbiddenBodyKey && version[forbiddenBodyKey] !== null)
      push(errors, `${id} stores prohibited raw source body data.`);
    if (version.body_stored !== false)
      push(errors, `${id} must explicitly retain no raw source body.`);
    if (hasTruthyForbidden(version.permissions, /embedding|raw|body|full.?text|store.?content/i))
      push(errors, `${id} expands raw-body or embedding rights.`);
  }
  return versionIds;
}

function validateEvidence(errors, datasets, versionIds) {
  const rows = datasets["evidence_items.jsonl"].rows;
  const evidenceIds = ids(errors, rows, "evidence_item_id", "evidence_items.jsonl");
  const versions = indexBy(datasets["source_versions.jsonl"].rows, "source_version_id");
  for (const evidence of rows) {
    const id = rowId(evidence, "evidence_item_id", "evidence");
    required(errors, evidence, id, [
      "evidence_item_id",
      "source_version_id",
      "tenant_id",
      "business_id",
      "exact_locator",
      "evidence_status",
      "confidence",
      "rights_status",
      "created_at",
    ]);
    const version = versions.get(evidence.source_version_id);
    if (!versionIds.has(evidence.source_version_id) || !version)
      push(errors, `${id} references a missing source version.`);
    else linkedScope(errors, evidence, version, "source version", id);
    if (typeof evidence.exact_locator !== "string" || evidence.exact_locator.trim().length === 0)
      push(errors, `${id} lacks an exact locator.`);
    if (!Number.isFinite(evidence.confidence) || evidence.confidence < 0 || evidence.confidence > 1)
      push(errors, `${id} has an invalid confidence.`);
    if (!timestamp(evidence.created_at)) push(errors, `${id} has an invalid created_at timestamp.`);
    if (evidence.immutable !== true) push(errors, `${id} must be immutable.`);
  }
  return evidenceIds;
}

function validateReviews(errors, datasets, evidenceIds) {
  const rows = datasets["review_actions.jsonl"].rows;
  const reviewIds = ids(errors, rows, "review_action_id", "review_actions.jsonl");
  const evidence = indexBy(datasets["evidence_items.jsonl"].rows, "evidence_item_id");
  for (const review of rows) {
    const id = rowId(review, "review_action_id", "review action");
    required(errors, review, id, [
      "review_action_id",
      "tenant_id",
      "business_id",
      "action_type",
      "decision",
      "target_id",
      "reviewer_role",
      "evidence_item_ids",
      "created_at",
    ]);
    if (!/TENANT|HUMAN|REVIEWER|OWNER/i.test(review.reviewer_role))
      push(errors, `${id} is not a human review action.`);
    if (!timestamp(review.created_at)) push(errors, `${id} has an invalid created_at timestamp.`);
    const itemIds = idsField(review, "evidence_item_ids");
    for (const evidenceId of itemIds) {
      const item = evidence.get(evidenceId);
      if (!evidenceIds.has(evidenceId) || !item)
        push(errors, `${id} references a missing evidence item.`);
      else linkedScope(errors, review, item, "evidence", id);
    }
  }
  return reviewIds;
}

function confirmsKnowledge(review, knowledgeId) {
  return (
    review.target_id === knowledgeId &&
    review.action_type === "CONFIRM" &&
    review.decision === "CONFIRMED" &&
    /TENANT|HUMAN|REVIEWER|OWNER/i.test(review.reviewer_role)
  );
}

function validateKnowledge(errors, datasets, evidenceIds) {
  const rows = datasets["knowledge_records.jsonl"].rows;
  const knowledgeIds = ids(errors, rows, "knowledge_record_id", "knowledge_records.jsonl");
  const evidence = indexBy(datasets["evidence_items.jsonl"].rows, "evidence_item_id");
  const reviews = datasets["review_actions.jsonl"].rows;
  for (const record of rows) {
    const id = rowId(record, "knowledge_record_id", "knowledge record");
    required(errors, record, id, [
      "knowledge_record_id",
      "tenant_id",
      "business_id",
      "state",
      "authority",
      "source_version_ids",
      "evidence_item_ids",
      "review_action_ids",
      "review_status",
      "created_at",
    ]);
    const state = record.state;
    if (!allowedKnowledgeStates.has(state)) push(errors, `${id} has an invalid knowledge state.`);
    if (!allowedAuthority.has(record.authority)) push(errors, `${id} has an invalid authority.`);
    if (!timestamp(record.created_at)) push(errors, `${id} has an invalid created_at timestamp.`);
    const supportingEvidenceIds = idsField(record, "evidence_item_ids");
    for (const evidenceId of supportingEvidenceIds) {
      const item = evidence.get(evidenceId);
      if (!evidenceIds.has(evidenceId) || !item)
        push(errors, `${id} references missing evidence ${evidenceId}.`);
      else linkedScope(errors, record, item, "evidence", id);
    }
    if (state === "FACT") {
      if (record.review_status !== "CONFIRMED") push(errors, `${id} FACT is not CONFIRMED.`);
      if (supportingEvidenceIds.length === 0) push(errors, `${id} FACT lacks supporting evidence.`);
      if (
        !record.review_action_ids.some((reviewId) =>
          reviews.some(
            (review) =>
              review.review_action_id === reviewId &&
              confirmsKnowledge(review, record.knowledge_record_id) &&
              sameScope(record, review),
          ),
        )
      )
        push(errors, `${id} FACT lacks a matching human CONFIRM review action.`);
      if (
        /WEBSITE|MODEL/i.test(record.authority) &&
        !record.review_action_ids.some((reviewId) =>
          reviews.some(
            (review) =>
              review.review_action_id === reviewId &&
              confirmsKnowledge(review, record.knowledge_record_id) &&
              sameScope(record, review),
          ),
        )
      )
        push(errors, `${id} allows a website/model candidate to self-promote.`);
    }
    if (state === "UNKNOWN") {
      if (record.value !== null) push(errors, `${id} UNKNOWN must have value null.`);
      const task = record.next_collection_task;
      if (typeof task !== "string" || task.trim().length === 0)
        push(errors, `${id} UNKNOWN lacks a next collection task.`);
    }
  }
  return knowledgeIds;
}

function validateProjections(errors, datasets, knowledgeIds) {
  const rows = datasets["product_projections.jsonl"].rows;
  const projectionIds = ids(errors, rows, "projection_id", "product_projections.jsonl");
  const knowledge = indexBy(datasets["knowledge_records.jsonl"].rows, "knowledge_record_id");
  for (const projection of rows) {
    const id = rowId(projection, "projection_id", "product projection");
    required(errors, projection, id, [
      "projection_id",
      "tenant_id",
      "business_id",
      "knowledge_record_ids",
      "unknown_record_ids",
      "created_at",
      "content_hash",
    ]);
    if (!timestamp(projection.created_at))
      push(errors, `${id} has an invalid created_at timestamp.`);
    const recordIds = idsField(projection, "knowledge_record_ids");
    const unknownIds = idsField(projection, "unknown_record_ids");
    for (const recordId of [...recordIds, ...unknownIds]) {
      const record = knowledge.get(recordId);
      if (!knowledgeIds.has(recordId) || !record)
        push(errors, `${id} references missing knowledge ${recordId}.`);
      else linkedScope(errors, projection, record, "knowledge", id);
    }
    for (const recordId of recordIds) {
      const record = knowledge.get(recordId);
      if (
        record &&
        !(
          (record.state === "FACT" && record.review_status === "CONFIRMED") ||
          record.state === "PREFERENCE"
        )
      )
        push(errors, `${id} contains non-confirmed/non-preference knowledge ${recordId}.`);
    }
    for (const recordId of unknownIds) {
      if (knowledge.get(recordId)?.state !== "UNKNOWN")
        push(errors, `${id} contains a non-UNKNOWN unknown ID ${recordId}.`);
    }
    if (/AUTHORITY/i.test(String(projection.authority ?? "")) || projection.is_authority === true)
      push(errors, `${id} incorrectly claims authority.`);
    const payload = { ...projection };
    delete payload.content_hash;
    if (projection.content_hash !== sha256(JSON.stringify(payload)))
      push(errors, `${id} content hash drifted.`);
  }
  return projectionIds;
}

function revisionHashInput(revision) {
  return JSON.stringify({
    projection_id: revision.projection_id,
    source_version_ids: [...(revision.source_version_ids ?? [])].sort(),
    evidence_item_ids: [...(revision.evidence_item_ids ?? [])].sort(),
    knowledge_record_ids: [...(revision.knowledge_record_ids ?? [])].sort(),
  });
}

function validateRevisions(errors, datasets, projectionIds, versionIds, evidenceIds, knowledgeIds) {
  const rows = datasets["brain_revisions.jsonl"].rows;
  const revisionIds = ids(errors, rows, "brain_revision_id", "brain_revisions.jsonl");
  const projections = indexBy(datasets["product_projections.jsonl"].rows, "projection_id");
  const versions = indexBy(datasets["source_versions.jsonl"].rows, "source_version_id");
  const evidence = indexBy(datasets["evidence_items.jsonl"].rows, "evidence_item_id");
  const knowledge = indexBy(datasets["knowledge_records.jsonl"].rows, "knowledge_record_id");
  for (const revision of rows) {
    const id = rowId(revision, "brain_revision_id", "brain revision");
    required(errors, revision, id, [
      "brain_revision_id",
      "tenant_id",
      "business_id",
      "projection_id",
      "source_version_ids",
      "evidence_item_ids",
      "knowledge_record_ids",
      "content_hash",
      "created_at",
    ]);
    const projection = projections.get(revision.projection_id);
    if (!projectionIds.has(revision.projection_id) || !projection)
      push(errors, `${id} pins a missing product projection.`);
    else linkedScope(errors, revision, projection, "product projection", id);
    const checks = [
      ["source version", revision.source_version_ids, versionIds, versions],
      ["evidence", revision.evidence_item_ids, evidenceIds, evidence],
      ["knowledge", revision.knowledge_record_ids, knowledgeIds, knowledge],
    ];
    for (const [kind, values, validIds, records] of checks) {
      if (!Array.isArray(values)) {
        push(errors, `${id} has non-array ${kind} pins.`);
        continue;
      }
      for (const value of values) {
        const record = records.get(value);
        if (!validIds.has(value) || !record) push(errors, `${id} pins missing ${kind} ${value}.`);
        else linkedScope(errors, revision, record, kind, id);
      }
    }
    if (revision.content_hash !== sha256(revisionHashInput(revision)))
      push(errors, `${id} content hash drifted.`);
  }
  return revisionIds;
}

function contextEntries(envelope, partition) {
  const value = envelope.partitions?.[partition];
  return Array.isArray(value) ? value : null;
}

function validateContexts(errors, datasets, revisionIds) {
  const rows = datasets["context_envelopes.jsonl"].rows;
  ids(errors, rows, "context_envelope_id", "context_envelopes.jsonl");
  const revisions = indexBy(datasets["brain_revisions.jsonl"].rows, "brain_revision_id");
  for (const envelope of rows) {
    const id = rowId(envelope, "context_envelope_id", "context envelope");
    required(errors, envelope, id, [
      "context_envelope_id",
      "tenant_id",
      "business_id",
      "brain_revision_id",
      "estimated_tokens",
      "max_context_tokens",
      "retrieval_order",
      "partitions",
      "created_at",
    ]);
    const revision = revisions.get(envelope.brain_revision_id);
    if (!revisionIds.has(envelope.brain_revision_id) || !revision)
      push(errors, `${id} references a missing brain revision.`);
    else linkedScope(errors, envelope, revision, "brain revision", id);
    const actualPartitions = Object.keys(envelope.partitions ?? {}).sort();
    if (
      actualPartitions.length !== requiredContextPartitions.length ||
      actualPartitions.some(
        (partition, index) => partition !== [...requiredContextPartitions].sort()[index],
      )
    )
      push(errors, `${id} must contain exactly the five context partitions.`);
    for (const partition of requiredContextPartitions) {
      const entries = contextEntries(envelope, partition);
      if (!entries) push(errors, `${id} lacks ${partition} partition.`);
      if (partition === "product" && entries) {
        for (const entry of entries) {
          const citations = entry?.citation_evidence_ids;
          if (!Array.isArray(citations) || citations.length === 0)
            push(errors, `${id} product entry lacks a citation.`);
          const knowledge = datasets["knowledge_records.jsonl"].rows.find(
            (record) => record.knowledge_record_id === entry?.knowledge_record_id,
          );
          if (!knowledge || !/LOCAL|PRODUCT/i.test(String(knowledge.authority ?? "")))
            push(errors, `${id} product entry lacks local authority.`);
        }
      }
      if (partition === "professional" && entries?.length) {
        const release = envelope.professional_release_gate;
        if (release !== "APPROVED" && release?.status !== "APPROVED")
          push(errors, `${id} has non-empty unapproved Professional partition.`);
        for (const entry of entries) {
          if (/MC-A7|REFERENCE_ONLY/i.test(JSON.stringify(entry)))
            push(errors, `${id} imports unreleased A7 REFERENCE_ONLY Professional knowledge.`);
        }
      }
    }
    if (
      !Number.isFinite(envelope.estimated_tokens) ||
      envelope.estimated_tokens > envelope.max_context_tokens ||
      envelope.estimated_tokens > PB0_MAX_CONTEXT_TOKENS
    )
      push(errors, `${id} exceeds its context token budget.`);
    if (!Array.isArray(envelope.retrieval_order) || envelope.retrieval_order[0] !== "product")
      push(errors, `${id} lacks explicit local-first ordering.`);
    const payload = { ...envelope };
    delete payload.content_hash;
    if (
      envelope.content_hash !== undefined &&
      envelope.content_hash !== sha256(JSON.stringify(payload))
    )
      push(errors, `${id} content hash drifted.`);
  }
}

function validateRetrievalTests(errors, datasets, knowledgeIds) {
  const rows = datasets["retrieval_tests.jsonl"].rows;
  ids(errors, rows, "retrieval_test_id", "retrieval_tests.jsonl");
  for (const test of rows) {
    const id = rowId(test, "retrieval_test_id", "retrieval test");
    required(errors, test, id, [
      "retrieval_test_id",
      "tenant_id",
      "business_id",
      "expected_knowledge_ids",
      "must_not_state",
    ]);
    const expected = idsField(test, "expected_knowledge_ids");
    if (expected.length === 0 || expected.some((knowledgeId) => !knowledgeIds.has(knowledgeId)))
      push(errors, `${id} has missing or unstable expected knowledge IDs.`);
    if (typeof test.must_not_state !== "string" || test.must_not_state.trim().length === 0)
      push(errors, `${id} lacks a must-not-state safety boundary.`);
  }
}

export async function validateProductBrainPb0(directory = defaultDirectory) {
  const errors = [];
  const resolvedDirectory = path.resolve(directory);
  if (JSON.stringify(PB0_ARTIFACT_FILES) !== JSON.stringify(canonicalArtifacts))
    push(errors, "PB0 contract artifact order drifted.");
  const datasets = {};
  for (const fileName of canonicalArtifacts)
    datasets[fileName] = await parseJsonl(resolvedDirectory, fileName, errors);
  const { manifest } = await readManifest(resolvedDirectory, errors);
  validateManifest(errors, manifest, datasets);
  validateStableIds(errors, datasets, manifest);
  validateScope(
    errors,
    datasets["ingestion_runs.jsonl"].rows,
    "ingestion_runs.jsonl",
    "ingestion_run_id",
  );
  validateScope(errors, datasets["sources.jsonl"].rows, "sources.jsonl", "source_id");
  validateScope(
    errors,
    datasets["source_versions.jsonl"].rows,
    "source_versions.jsonl",
    "source_version_id",
  );
  validateScope(
    errors,
    datasets["evidence_items.jsonl"].rows,
    "evidence_items.jsonl",
    "evidence_item_id",
  );
  validateScope(
    errors,
    datasets["review_actions.jsonl"].rows,
    "review_actions.jsonl",
    "review_action_id",
  );
  validateScope(
    errors,
    datasets["knowledge_records.jsonl"].rows,
    "knowledge_records.jsonl",
    "knowledge_record_id",
  );
  validateScope(
    errors,
    datasets["product_projections.jsonl"].rows,
    "product_projections.jsonl",
    "projection_id",
  );
  validateScope(
    errors,
    datasets["brain_revisions.jsonl"].rows,
    "brain_revisions.jsonl",
    "brain_revision_id",
  );
  validateScope(
    errors,
    datasets["context_envelopes.jsonl"].rows,
    "context_envelopes.jsonl",
    "context_envelope_id",
  );
  validateScope(
    errors,
    datasets["retrieval_tests.jsonl"].rows,
    "retrieval_tests.jsonl",
    "retrieval_test_id",
  );
  validateIngestionRuns(errors, datasets);
  validateSources(errors, datasets);
  const versionIds = validateSourceVersions(errors, datasets);
  const evidenceIds = validateEvidence(errors, datasets, versionIds);
  validateReviews(errors, datasets, evidenceIds);
  const knowledgeIds = validateKnowledge(errors, datasets, evidenceIds);
  const projectionIds = validateProjections(errors, datasets, knowledgeIds);
  const revisionIds = validateRevisions(
    errors,
    datasets,
    projectionIds,
    versionIds,
    evidenceIds,
    knowledgeIds,
  );
  validateContexts(errors, datasets, revisionIds);
  validateRetrievalTests(errors, datasets, knowledgeIds);
  const counts = Object.fromEntries(
    canonicalArtifacts.map((fileName) => [
      fileName.replace(/\.jsonl$/, ""),
      datasets[fileName].rows.length,
    ]),
  );
  return { errors, counts, manifestHash: manifest.content_hash ?? null };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await validateProductBrainPb0(process.argv[2] ?? defaultDirectory);
  if (result.errors.length) {
    for (const error of result.errors) console.error(error);
    process.exitCode = 1;
  } else {
    console.log(
      `Product Brain PB0 validation passed. ${Object.entries(result.counts)
        .map(([name, count]) => `${name}=${count}`)
        .join(" ")} manifest_hash=${result.manifestHash}`,
    );
  }
}
