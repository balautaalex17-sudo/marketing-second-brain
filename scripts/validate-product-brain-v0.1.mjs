import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  PRODUCT_BRAIN_V01_ARTIFACT_FILES,
  PRODUCT_BRAIN_V01_CANDIDATE_VERSION,
  PRODUCT_BRAIN_V01_CONTEXT_PARTITIONS,
  PRODUCT_BRAIN_V01_CONTRACT_SHA256,
  PRODUCT_BRAIN_V01_CONTRACT_VERSION,
  PRODUCT_BRAIN_V01_KNOWLEDGE_STATES,
  PRODUCT_BRAIN_V01_MAX_CONTEXT_TOKENS,
} from "../lib/product-brain/product-brain-v0.1-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defaultDirectory = path.join(root, "data", "product-brain-v0.1-candidate");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const states = new Set(PRODUCT_BRAIN_V01_KNOWLEDGE_STATES);
const authority = new Set([
  "VERIFIED_LOCAL",
  "REPLICATED_LOCAL_LESSON",
  "LOCAL_OBSERVATION",
  "PROFESSIONAL_PRIOR",
  "MODEL_OUTPUT",
]);
const designs = new Set(["CONTROLLED_RANDOMIZED", "CONTROLLED_NON_RANDOMIZED", "OBSERVATIONAL"]);

const push = (errors, message) => errors.push(message);
const object = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const sameScope = (left, right) =>
  left?.tenant_id === right?.tenant_id && left?.business_id === right?.business_id;
const timestamp = (value) => typeof value === "string" && !Number.isNaN(Date.parse(value));
const id = (row, field, fallback) =>
  typeof row?.[field] === "string" && row[field] ? row[field] : fallback;
const list = (row, field) => (Array.isArray(row?.[field]) ? row[field] : []);
const index = (rows, field) =>
  new Map(rows.filter((row) => row?.[field]).map((row) => [row[field], row]));

function required(errors, row, label, fields) {
  for (const field of fields)
    if (row?.[field] === undefined || row?.[field] === null || row?.[field] === "")
      push(errors, `${label} lacks ${field}.`);
}

function ids(errors, rows, field, fileName) {
  const values = new Set();
  for (const row of rows) {
    const value = row?.[field];
    if (typeof value !== "string" || !value) continue;
    if (values.has(value)) push(errors, `${fileName} duplicates ${value}.`);
    values.add(value);
  }
  return values;
}

function link(errors, from, to, relation, label) {
  if (!to) push(errors, `${label} references a missing ${relation}.`);
  else if (!sameScope(from, to))
    push(errors, `${label} crosses tenant/business scope through ${relation}.`);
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
  const rows = [];
  const lines = content.trim() ? content.trim().split("\n") : [];
  for (const [number, line] of lines.entries()) {
    try {
      const row = JSON.parse(line);
      if (!object(row)) push(errors, `${fileName} line ${number + 1} must be a JSON object.`);
      else rows.push(row);
    } catch {
      push(errors, `${fileName} line ${number + 1} is not valid JSON.`);
    }
  }
  return { content, rows };
}

async function readManifest(directory, errors) {
  try {
    return JSON.parse(
      await readFile(path.join(directory, "product_brain_v0.1_manifest.json"), "utf8"),
    );
  } catch (error) {
    push(
      errors,
      error instanceof SyntaxError
        ? "product_brain_v0.1_manifest.json is not valid JSON."
        : "product_brain_v0.1_manifest.json is missing.",
    );
    return {};
  }
}

function validateManifest(errors, manifest, datasets) {
  required(errors, manifest, "manifest", [
    "stable_id",
    "contract_version",
    "candidate_version",
    "contract_sha256",
    "artifact_files",
    "artifact_counts",
    "artifact_sha256",
    "content_hash",
    "release_state",
    "implementation_state",
  ]);
  if (
    manifest.contract_version !== PRODUCT_BRAIN_V01_CONTRACT_VERSION ||
    manifest.candidate_version !== PRODUCT_BRAIN_V01_CANDIDATE_VERSION ||
    manifest.contract_sha256 !== PRODUCT_BRAIN_V01_CONTRACT_SHA256
  )
    push(errors, "Manifest contract version or hash drifted.");
  if (manifest.release_state !== "CANDIDATE")
    push(errors, "Manifest release_state must be CANDIDATE.");
  if (manifest.implementation_state !== "LOCAL_MVP_COMPLETE")
    push(errors, "Manifest implementation_state must be LOCAL_MVP_COMPLETE.");
  if (
    JSON.stringify(manifest.artifact_files) !== JSON.stringify(PRODUCT_BRAIN_V01_ARTIFACT_FILES)
  ) {
    push(errors, "Manifest canonical artifact list or order drifted.");
    return;
  }
  const entries = [];
  for (const fileName of PRODUCT_BRAIN_V01_ARTIFACT_FILES) {
    const dataset = datasets[fileName];
    if (manifest.artifact_counts?.[fileName] !== dataset.rows.length)
      push(errors, `Manifest record count drift for ${fileName}.`);
    const hash = sha256(dataset.content);
    if (manifest.artifact_sha256?.[fileName] !== hash)
      push(errors, `Manifest drift for ${fileName}.`);
    entries.push(`${fileName}:${hash}`);
  }
  if (manifest.content_hash !== sha256(entries.join("\n")))
    push(errors, "Manifest content hash drifted.");
  if (
    manifest.a7_knowledge?.included !== false ||
    /^(?!UNRELEASED_REFERENCE_ONLY$)/.test(String(manifest.a7_knowledge?.release_state))
  )
    push(errors, "A7 REFERENCE_ONLY knowledge must remain excluded.");
}

function validateStableScope(errors, datasets, manifest) {
  const seen = new Set();
  const all = [
    ["manifest", manifest],
    ...PRODUCT_BRAIN_V01_ARTIFACT_FILES.flatMap((fileName) =>
      datasets[fileName].rows.map((row) => [fileName, row]),
    ),
  ];
  for (const [fileName, row] of all) {
    if (typeof row?.stable_id !== "string" || !row.stable_id)
      push(errors, `${fileName} record lacks stable_id.`);
    else if (seen.has(row.stable_id)) push(errors, `Stable ID duplicates ${row.stable_id}.`);
    else seen.add(row.stable_id);
    if (fileName !== "manifest" && (!row?.tenant_id || !row?.business_id))
      push(errors, `${fileName} record lacks tenant/business scope.`);
  }
}

function validateIngestion(errors, data) {
  const rows = data["ingestion_runs.jsonl"].rows;
  ids(errors, rows, "ingestion_run_id", "ingestion_runs.jsonl");
  const sources = index(data["sources.jsonl"].rows, "source_id");
  for (const run of rows) {
    const label = id(run, "ingestion_run_id", "ingestion run");
    required(errors, run, label, [
      "ingestion_run_id",
      "run_type",
      "status",
      "authorization_status",
      "source_ids",
      "created_at",
    ]);
    if (!timestamp(run.created_at)) push(errors, `${label} has invalid created_at.`);
    for (const sourceId of list(run, "source_ids"))
      link(errors, run, sources.get(sourceId), "source", label);
    if (run.run_type === "WEBSITE_ONBOARDING") {
      required(errors, run, label, ["fetch_policy", "candidate_knowledge_record_ids"]);
      const policy = run.fetch_policy;
      if (
        run.authorization_status !== "AUTHORIZED" ||
        !object(policy) ||
        policy.max_pages !== 1 ||
        policy.max_bytes > 524288 ||
        policy.timeout_ms > 10000 ||
        policy.max_redirects > 3
      )
        push(errors, `${label} has an unsafe website authorization or fetch policy.`);
      if (run.status !== "COMPLETED_CANDIDATES_ONLY")
        push(errors, `${label} website ingestion must remain candidates only.`);
    }
  }
}

function validateSourcesAndEvidence(errors, data) {
  const sourceRows = data["sources.jsonl"].rows;
  const versionRows = data["source_versions.jsonl"].rows;
  const evidenceRows = data["evidence_items.jsonl"].rows;
  const sourceIds = ids(errors, sourceRows, "source_id", "sources.jsonl");
  const versionIds = ids(errors, versionRows, "source_version_id", "source_versions.jsonl");
  const evidenceIds = ids(errors, evidenceRows, "evidence_item_id", "evidence_items.jsonl");
  const sources = index(sourceRows, "source_id");
  const versions = index(versionRows, "source_version_id");
  for (const source of sourceRows) {
    const label = id(source, "source_id", "source");
    required(errors, source, label, [
      "source_id",
      "source_kind",
      "canonical_locator",
      "source_version_ids",
      "rights_status",
      "created_at",
    ]);
    if (source.immutable !== true) push(errors, `${label} must be immutable.`);
    for (const versionId of list(source, "source_version_ids"))
      link(errors, source, versions.get(versionId), "source version", label);
  }
  for (const version of versionRows) {
    const label = id(version, "source_version_id", "source version");
    required(errors, version, label, [
      "source_version_id",
      "source_id",
      "content_hash",
      "retention_policy",
      "freshness_class",
      "created_at",
    ]);
    link(errors, version, sources.get(version.source_id), "source", label);
    if (!/^[a-f0-9]{64}$/.test(String(version.content_hash)))
      push(errors, `${label} has invalid content hash.`);
    if (version.body_stored !== false || version.raw_html_retained === true)
      push(errors, `${label} retains a prohibited raw body.`);
    if (version.immutable !== true) push(errors, `${label} must be immutable.`);
    if (
      object(version.permissions) &&
      Object.entries(version.permissions).some(
        ([key, value]) => value === true && /embedding|raw|body|content/i.test(key),
      )
    )
      push(errors, `${label} expands prohibited rights.`);
  }
  for (const evidence of evidenceRows) {
    const label = id(evidence, "evidence_item_id", "evidence");
    required(errors, evidence, label, [
      "evidence_item_id",
      "source_version_id",
      "exact_locator",
      "evidence_status",
      "confidence",
      "rights_status",
      "created_at",
    ]);
    link(errors, evidence, versions.get(evidence.source_version_id), "source version", label);
    if (!Number.isFinite(evidence.confidence) || evidence.confidence < 0 || evidence.confidence > 1)
      push(errors, `${label} has invalid confidence.`);
    if (evidence.immutable !== true) push(errors, `${label} must be immutable.`);
  }
  return {
    sourceIds,
    versionIds,
    evidenceIds,
    sources,
    versions,
    evidence: index(evidenceRows, "evidence_item_id"),
  };
}

function validateKnowledge(errors, data, refs) {
  const rows = data["knowledge_records.jsonl"].rows;
  const reviews = data["review_actions.jsonl"].rows;
  const reviewIds = ids(errors, reviews, "review_action_id", "review_actions.jsonl");
  const knowledgeIds = ids(errors, rows, "knowledge_record_id", "knowledge_records.jsonl");
  const reviewById = index(reviews, "review_action_id");
  const knowledgeById = index(rows, "knowledge_record_id");
  for (const review of reviews) {
    const label = id(review, "review_action_id", "review action");
    required(errors, review, label, [
      "review_action_id",
      "action_type",
      "decision",
      "target_id",
      "reviewer_role",
      "evidence_item_ids",
      "created_at",
    ]);
    if (!/HUMAN|TENANT|OWNER|REVIEWER/i.test(String(review.reviewer_role)))
      push(errors, `${label} is not a human review.`);
    link(errors, review, knowledgeById.get(review.target_id), "knowledge", label);
    for (const evidenceId of list(review, "evidence_item_ids"))
      link(errors, review, refs.evidence.get(evidenceId), "evidence", label);
  }
  for (const record of rows) {
    const label = id(record, "knowledge_record_id", "knowledge record");
    required(errors, record, label, [
      "knowledge_record_id",
      "key",
      "state",
      "authority",
      "source_version_ids",
      "evidence_item_ids",
      "review_action_ids",
      "review_status",
      "created_at",
    ]);
    if (!states.has(record.state) || !authority.has(record.authority))
      push(errors, `${label} has invalid state or authority.`);
    for (const versionId of list(record, "source_version_ids"))
      link(errors, record, refs.versions.get(versionId), "source version", label);
    for (const evidenceId of list(record, "evidence_item_ids"))
      link(errors, record, refs.evidence.get(evidenceId), "evidence", label);
    for (const reviewId of list(record, "review_action_ids"))
      link(errors, record, reviewById.get(reviewId), "review action", label);
    const confirms = list(record, "review_action_ids")
      .map((reviewId) => reviewById.get(reviewId))
      .some(
        (review) =>
          review &&
          sameScope(record, review) &&
          review.target_id === record.knowledge_record_id &&
          review.action_type === "CONFIRM" &&
          review.decision === "CONFIRMED" &&
          /HUMAN|TENANT|OWNER|REVIEWER/i.test(String(review.reviewer_role)),
      );
    if (
      record.state === "FACT" &&
      (record.review_status !== "CONFIRMED" ||
        !confirms ||
        list(record, "evidence_item_ids").length === 0 ||
        record.authority !== "VERIFIED_LOCAL")
    )
      push(errors, `${label} FACT lacks reviewed local evidence and human confirmation.`);
    if (
      ["HYPOTHESIS", "OBSERVATION"].includes(record.state) &&
      record.review_status === "CONFIRMED"
    )
      push(errors, `${label} candidate cannot be confirmed without promotion to a reviewed state.`);
    if (
      record.review_status === "REJECTED" &&
      ["VERIFIED_LOCAL", "REPLICATED_LOCAL_LESSON"].includes(record.authority)
    )
      push(errors, `${label} rejected candidate is authoritative.`);
    if (
      record.state === "UNKNOWN" &&
      (record.value !== null ||
        typeof record.next_collection_task !== "string" ||
        !record.next_collection_task.trim())
    )
      push(errors, `${label} UNKNOWN must remain null with a collection task.`);
    if (record.state === "UNKNOWN" && record.review_status === "CONFIRMED")
      push(errors, `${label} UNKNOWN cannot be confirmed without a value.`);
  }
  for (const run of data["ingestion_runs.jsonl"].rows)
    for (const knowledgeId of list(run, "candidate_knowledge_record_ids"))
      link(
        errors,
        run,
        knowledgeById.get(knowledgeId),
        "knowledge",
        id(run, "ingestion_run_id", "ingestion run"),
      );
  return { knowledgeIds, knowledge: knowledgeById, reviewIds };
}

function validateProjectionRevisionContext(errors, data, refs) {
  const projections = data["product_projections.jsonl"].rows;
  const revisions = data["brain_revisions.jsonl"].rows;
  const contexts = data["context_envelopes.jsonl"].rows;
  const projectionIds = ids(errors, projections, "projection_id", "product_projections.jsonl");
  const revisionIds = ids(errors, revisions, "brain_revision_id", "brain_revisions.jsonl");
  const projectionById = index(projections, "projection_id");
  const revisionById = index(revisions, "brain_revision_id");
  for (const projection of projections) {
    const label = id(projection, "projection_id", "projection");
    required(errors, projection, label, [
      "projection_id",
      "knowledge_record_ids",
      "unknown_record_ids",
      "content_hash",
      "created_at",
    ]);
    if (projection.is_authority !== false) push(errors, `${label} must not be an authority.`);
    for (const knowledgeId of list(projection, "knowledge_record_ids")) {
      const record = refs.knowledge.get(knowledgeId);
      link(errors, projection, record, "knowledge", label);
      if (
        record &&
        !(["FACT", "PREFERENCE"].includes(record.state) && record.review_status === "CONFIRMED")
      )
        push(errors, `${label} includes unreviewed knowledge ${knowledgeId}.`);
    }
    for (const knowledgeId of list(projection, "unknown_record_ids")) {
      const record = refs.knowledge.get(knowledgeId);
      link(errors, projection, record, "knowledge", label);
      if (record?.state !== "UNKNOWN")
        push(errors, `${label} contains non-UNKNOWN ID ${knowledgeId}.`);
    }
    const payload = { ...projection };
    delete payload.content_hash;
    if (projection.content_hash !== sha256(JSON.stringify(payload)))
      push(errors, `${label} content hash drifted.`);
  }
  for (const revision of revisions) {
    const label = id(revision, "brain_revision_id", "brain revision");
    required(errors, revision, label, [
      "brain_revision_id",
      "projection_id",
      "source_version_ids",
      "evidence_item_ids",
      "knowledge_record_ids",
      "content_hash",
      "created_at",
    ]);
    link(errors, revision, projectionById.get(revision.projection_id), "product projection", label);
    for (const [field, records, relation] of [
      ["source_version_ids", refs.versions, "source version"],
      ["evidence_item_ids", refs.evidence, "evidence"],
      ["knowledge_record_ids", refs.knowledge, "knowledge"],
    ])
      for (const value of list(revision, field))
        link(errors, revision, records.get(value), relation, label);
    const hashPayload = {
      projection_id: revision.projection_id,
      source_version_ids: [...list(revision, "source_version_ids")].sort(),
      evidence_item_ids: [...list(revision, "evidence_item_ids")].sort(),
      knowledge_record_ids: [...list(revision, "knowledge_record_ids")].sort(),
    };
    if (revision.content_hash !== sha256(JSON.stringify(hashPayload)))
      push(errors, `${label} content hash drifted.`);
  }
  for (const context of contexts) {
    const label = id(context, "context_envelope_id", "context envelope");
    required(errors, context, label, [
      "context_envelope_id",
      "brain_revision_id",
      "max_context_tokens",
      "estimated_tokens",
      "retrieval_order",
      "partitions",
      "content_hash",
      "created_at",
    ]);
    link(errors, context, revisionById.get(context.brain_revision_id), "brain revision", label);
    if (
      JSON.stringify(Object.keys(context.partitions ?? {}).sort()) !==
      JSON.stringify([...PRODUCT_BRAIN_V01_CONTEXT_PARTITIONS].sort())
    )
      push(errors, `${label} must contain exactly five context partitions.`);
    if (!Array.isArray(context.retrieval_order) || context.retrieval_order[0] !== "product")
      push(errors, `${label} lacks local-first retrieval order.`);
    if (
      !Number.isFinite(context.estimated_tokens) ||
      context.estimated_tokens > context.max_context_tokens ||
      context.estimated_tokens > PRODUCT_BRAIN_V01_MAX_CONTEXT_TOKENS
    )
      push(errors, `${label} exceeds its token cap.`);
    for (const entry of list(context.partitions, "product")) {
      const record = refs.knowledge.get(entry?.knowledge_record_id);
      if (
        !record ||
        !sameScope(context, record) ||
        !["FACT", "PREFERENCE"].includes(record.state) ||
        record.review_status !== "CONFIRMED" ||
        record.authority !== "VERIFIED_LOCAL" ||
        !Array.isArray(entry.citation_evidence_ids) ||
        entry.citation_evidence_ids.length === 0
      )
        push(errors, `${label} has unreviewed or uncited Product context.`);
      for (const evidenceId of entry?.citation_evidence_ids ?? []) {
        const evidence = refs.evidence.get(evidenceId);
        link(errors, context, evidence, "evidence", label);
        if (evidence?.evidence_status !== "REVIEWED")
          push(errors, `${label} cites unreviewed Product evidence.`);
      }
    }
    for (const entry of list(context.partitions, "unknowns"))
      if (
        entry?.value !== null ||
        typeof entry?.next_collection_task !== "string" ||
        !entry.next_collection_task
      )
        push(errors, `${label} loses an explicit UNKNOWN.`);
    for (const entry of list(context.partitions, "professional")) {
      if (
        context.professional_release?.status !== "APPROVED" ||
        /A7|REFERENCE_ONLY/i.test(JSON.stringify(entry)) ||
        !Array.isArray(entry?.citation_evidence_ids) ||
        entry.citation_evidence_ids.length === 0
      )
        push(errors, `${label} contains unapproved Professional knowledge.`);
      for (const evidenceId of entry?.citation_evidence_ids ?? [])
        link(errors, context, refs.evidence.get(evidenceId), "evidence", label);
    }
    for (const partition of ["decisions", "conflicts"])
      for (const entry of list(context.partitions, partition))
        if (!sameScope(context, entry))
          push(errors, `${label} contains unscoped ${partition} entry.`);
    const payload = { ...context };
    delete payload.content_hash;
    delete payload.immutable;
    if (context.content_hash !== sha256(JSON.stringify(payload)))
      push(errors, `${label} content hash drifted.`);
  }
  return {
    projectionIds,
    revisionIds,
    projectionById,
    revisionById,
    contexts: index(contexts, "context_envelope_id"),
  };
}

function validateLedger(errors, data, refs) {
  const experiments = data["experiments.jsonl"].rows;
  const outcomes = data["experiment_outcomes.jsonl"].rows;
  const lessons = data["lesson_candidates.jsonl"].rows;
  const experimentIds = ids(errors, experiments, "experiment_id", "experiments.jsonl");
  const outcomeIds = ids(errors, outcomes, "outcome_id", "experiment_outcomes.jsonl");
  const experimentsById = index(experiments, "experiment_id");
  const outcomesById = index(outcomes, "outcome_id");
  for (const experiment of experiments) {
    const label = id(experiment, "experiment_id", "experiment");
    required(errors, experiment, label, [
      "experiment_id",
      "brain_revision_id",
      "context_envelope_id",
      "event_definition_version_id",
      "hypothesis",
      "primary_metric",
      "design",
      "simulation_status",
      "created_at",
    ]);
    link(
      errors,
      experiment,
      refs.revisionById.get(experiment.brain_revision_id),
      "brain revision",
      label,
    );
    link(
      errors,
      experiment,
      refs.contexts.get(experiment.context_envelope_id),
      "context envelope",
      label,
    );
    if (!designs.has(experiment.design))
      push(errors, `${label} has unsupported experiment design.`);
    if (experiment.simulation_status !== "SIMULATED_NOT_OPERATIONAL")
      push(errors, `${label} must remain non-operational simulation.`);
  }
  for (const outcome of outcomes) {
    const label = id(outcome, "outcome_id", "experiment outcome");
    required(errors, outcome, label, [
      "outcome_id",
      "experiment_id",
      "brain_revision_id",
      "context_envelope_id",
      "event_definition_version_id",
      "recorded_at",
      "quality_notes",
      "causal_interpretation",
      "simulation_status",
    ]);
    const experiment = experimentsById.get(outcome.experiment_id);
    link(errors, outcome, experiment, "experiment", label);
    if (
      experiment &&
      (outcome.brain_revision_id !== experiment.brain_revision_id ||
        outcome.context_envelope_id !== experiment.context_envelope_id ||
        outcome.event_definition_version_id !== experiment.event_definition_version_id)
    )
      push(errors, `${label} does not retain experiment pins.`);
    if (!(
      (Number.isFinite(outcome.numerator) &&
        Number.isFinite(outcome.denominator) &&
        outcome.denominator > 0) ||
      Number.isFinite(outcome.effect_size)
    ))
      push(errors, `${label} lacks a measured outcome.`);
    if (
      experiment?.design !== "CONTROLLED_RANDOMIZED" &&
      outcome.causal_interpretation !== "NOT_CAUSAL"
    )
      push(errors, `${label} makes an invalid causal claim.`);
    if (outcome.simulation_status !== "SIMULATED_NOT_OPERATIONAL")
      push(errors, `${label} must remain non-operational simulation.`);
  }
  for (const lesson of lessons) {
    const label = id(lesson, "lesson_candidate_id", "lesson candidate");
    required(errors, lesson, label, [
      "lesson_candidate_id",
      "experiment_id",
      "outcome_id",
      "brain_revision_id",
      "context_envelope_id",
      "event_definition_version_id",
      "state",
      "authority",
      "review_status",
      "promotion_requirements",
      "simulation_status",
      "created_at",
    ]);
    const experiment = experimentsById.get(lesson.experiment_id);
    const outcome = outcomesById.get(lesson.outcome_id);
    link(errors, lesson, experiment, "experiment", label);
    link(errors, lesson, outcome, "experiment outcome", label);
    if (
      lesson.state !== "OBSERVATION" ||
      lesson.authority !== "LOCAL_OBSERVATION" ||
      lesson.review_status !== "PENDING_REVIEW" ||
      !list(lesson, "promotion_requirements").includes("HUMAN_REVIEW") ||
      !list(lesson, "promotion_requirements").includes("REPLICATION_OR_MINIMUM_EVIDENCE")
    )
      push(errors, `${label} is an unsafe lesson promotion.`);
    if (lesson.simulation_status !== "SIMULATED_NOT_OPERATIONAL")
      push(errors, `${label} must remain non-operational simulation.`);
  }
  return { experimentIds, outcomeIds };
}

function validateReleaseTests(errors, data) {
  const rows = data["release_tests.jsonl"].rows;
  ids(errors, rows, "release_test_id", "release_tests.jsonl");
  for (const row of rows) {
    const label = id(row, "release_test_id", "release test");
    required(errors, row, label, [
      "release_test_id",
      "test_kind",
      "expected",
      "pass",
      "created_at",
    ]);
    if (row.pass !== true) push(errors, `${label} is not a passing deterministic release test.`);
  }
}

export async function validateProductBrainV01(directory = defaultDirectory) {
  const errors = [];
  if (PRODUCT_BRAIN_V01_ARTIFACT_FILES.length !== 13)
    push(errors, "PB1-PB4 contract must have exactly 13 artifacts.");
  const datasets = {};
  for (const fileName of PRODUCT_BRAIN_V01_ARTIFACT_FILES)
    datasets[fileName] = await parseJsonl(path.resolve(directory), fileName, errors);
  const manifest = await readManifest(path.resolve(directory), errors);
  validateManifest(errors, manifest, datasets);
  validateStableScope(errors, datasets, manifest);
  validateIngestion(errors, datasets);
  const sourceRefs = validateSourcesAndEvidence(errors, datasets);
  const knowledgeRefs = validateKnowledge(errors, datasets, sourceRefs);
  const revisionRefs = validateProjectionRevisionContext(errors, datasets, {
    ...sourceRefs,
    ...knowledgeRefs,
  });
  validateLedger(errors, datasets, revisionRefs);
  validateReleaseTests(errors, datasets);
  const counts = Object.fromEntries(
    PRODUCT_BRAIN_V01_ARTIFACT_FILES.map((fileName) => [
      fileName.replace(/\.jsonl$/, ""),
      datasets[fileName].rows.length,
    ]),
  );
  return { errors, counts, manifestHash: manifest.content_hash ?? null };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await validateProductBrainV01(process.argv[2] ?? defaultDirectory);
  if (result.errors.length) {
    for (const error of result.errors) console.error(error);
    process.exitCode = 1;
  } else {
    console.log(
      `Product Brain v0.1 validation passed. ${Object.entries(result.counts)
        .map(([name, count]) => `${name}=${count}`)
        .join(" ")} manifest_hash=${result.manifestHash}`,
    );
  }
}
