import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const requiredJsonl = [
  "research_briefs.jsonl",
  "search_queries.jsonl",
  "sources.jsonl",
  "source_notes.jsonl",
  "screening.jsonl",
  "extraction_comparisons.jsonl",
  "claims.jsonl",
  "evidence.jsonl",
  "claim_relationships.jsonl",
  "cases.jsonl",
  "playbooks.jsonl",
  "anti_playbooks.jsonl",
  "expert_reviews.jsonl",
  "challenge_queue.jsonl",
  "evaluation_scenarios.jsonl",
  "retrieval_tests.jsonl",
];

const requiredJson = ["first_party_data_requirements.json", "evaluation_results.json"];
const canonicalArtifactFiles = [...requiredJsonl, ...requiredJson];
const expectedDirectoryFiles = new Set([
  "core_release.json",
  ...canonicalArtifactFiles,
  ...requiredJsonl.map((fileName) => fileName.replace(/\.jsonl$/, ".csv")),
]);

const idField = {
  "research_briefs.jsonl": "brief_id",
  "search_queries.jsonl": "query_id",
  "sources.jsonl": "source_id",
  "source_notes.jsonl": "note_id",
  "screening.jsonl": "screening_id",
  "extraction_comparisons.jsonl": "comparison_id",
  "claims.jsonl": "claim_id",
  "evidence.jsonl": "evidence_id",
  "claim_relationships.jsonl": "relationship_id",
  "cases.jsonl": "case_id",
  "playbooks.jsonl": "playbook_id",
  "anti_playbooks.jsonl": "anti_playbook_id",
  "expert_reviews.jsonl": "review_id",
  "challenge_queue.jsonl": "challenge_id",
  "evaluation_scenarios.jsonl": "scenario_id",
  "retrieval_tests.jsonl": "retrieval_test_id",
};

const sha256 = (value) => createHash("sha256").update(value).digest("hex");

function fail(errors, message) {
  errors.push(message);
}

async function parseJsonl(directory, fileName, errors) {
  const absolutePath = path.join(directory, fileName);
  let content;
  try {
    content = await readFile(absolutePath, "utf8");
  } catch {
    fail(errors, `${fileName} is required.`);
    return { content: "", rows: [] };
  }
  const rows = [];
  for (const [index, line] of content.split(/\r?\n/).entries()) {
    if (!line.trim()) continue;
    try {
      rows.push(JSON.parse(line));
    } catch {
      fail(errors, `${fileName}:${index + 1} is not valid JSONL.`);
    }
  }
  const key = idField[fileName];
  const seen = new Set();
  for (const row of rows) {
    if (!key || typeof row[key] !== "string" || !row[key].trim()) {
      fail(errors, `${fileName} has a record without stable ${key}.`);
      continue;
    }
    if (seen.has(row[key])) fail(errors, `${fileName} duplicates stable ID ${row[key]}.`);
    seen.add(row[key]);
  }
  return { content, rows };
}

async function parseJsonArtifact(directory, fileName, errors) {
  const absolutePath = path.join(directory, fileName);
  let content;
  try {
    content = await readFile(absolutePath, "utf8");
  } catch {
    fail(errors, `${fileName} is required.`);
    return { content: "", records: 0 };
  }
  try {
    const value = JSON.parse(content);
    if (!value || Array.isArray(value) || typeof value !== "object") {
      fail(errors, `${fileName} must contain one JSON object.`);
      return { content, records: 0 };
    }
  } catch {
    fail(errors, `${fileName} is not valid JSON.`);
    return { content, records: 0 };
  }
  return { content, records: 1 };
}

async function validateDirectoryShape(directory, errors) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch {
    fail(errors, "Candidate bundle directory cannot be read.");
    return;
  }
  const actualFiles = new Set(entries.filter((entry) => entry.isFile()).map((entry) => entry.name));
  for (const expected of expectedDirectoryFiles) {
    if (!actualFiles.has(expected))
      fail(errors, `Candidate bundle omits expected file ${expected}.`);
  }
  for (const entry of entries) {
    if (!entry.isFile() || !expectedDirectoryFiles.has(entry.name)) {
      fail(errors, `Candidate bundle contains unexpected entry ${entry.name}.`);
    }
  }
}

function asSet(rows, field) {
  return new Set(rows.map((row) => row[field]));
}

function countDuplicates(values) {
  return values.length - new Set(values).size;
}

function validateRequiredReferenceArray(errors, record, recordId, field, targetIds, targetName) {
  const references = record[field];
  if (!Array.isArray(references) || references.length === 0) {
    fail(errors, `${recordId} requires a nonempty ${field} array.`);
    return [];
  }
  for (const referenceId of references) {
    if (typeof referenceId !== "string" || !targetIds.has(referenceId)) {
      fail(
        errors,
        `${recordId} references missing ${targetName} ${String(referenceId)} in ${field}.`,
      );
    }
  }
  return references;
}

function validateUniqueRequiredReferenceArray(
  errors,
  record,
  recordId,
  field,
  targetIds,
  targetName,
) {
  const references = validateRequiredReferenceArray(
    errors,
    record,
    recordId,
    field,
    targetIds,
    targetName,
  );
  if (new Set(references).size !== references.length) {
    fail(errors, `${recordId} has duplicate ${field} references.`);
  }
  return references;
}

function relationshipLinksAnyClaim(relationship, claimIds) {
  return Boolean(
    relationship &&
    [relationship.claim_id, relationship.related_claim_id].some((claimId) =>
      claimIds.includes(claimId),
    ),
  );
}

function validateModelDerivedProcedure(
  errors,
  record,
  recordId,
  label,
  expectedProvenanceStatus,
  claimIds,
  claimById,
  relationshipById,
) {
  if (
    record.evidence_quality !== "UNVERIFIED" ||
    record.provenance_status !== expectedProvenanceStatus ||
    record.review_status !== "NEEDS_EXPERT_REVIEW"
  ) {
    fail(errors, `${recordId} must remain an unverified model-derived ${label}.`);
  }
  for (const sourceContextClaimId of validateUniqueRequiredReferenceArray(
    errors,
    record,
    recordId,
    "source_context_claim_ids",
    claimIds,
    "source-context claim",
  )) {
    if (claimById.get(sourceContextClaimId)?.evidence_grade !== "SOURCE_SUPPORTED") {
      fail(errors, `${recordId} source context ${sourceContextClaimId} is not source supported.`);
    }
  }
  const hypothesisInputClaimIds = validateUniqueRequiredReferenceArray(
    errors,
    record,
    recordId,
    "hypothesis_input_claim_ids",
    claimIds,
    "hypothesis input claim",
  );
  for (const hypothesisInputClaimId of hypothesisInputClaimIds) {
    const hypothesisInputClaim = claimById.get(hypothesisInputClaimId);
    if (
      hypothesisInputClaim?.evidence_grade !== "UNVERIFIED" ||
      hypothesisInputClaim?.provenance_status !== "MODEL_DERIVED_CANDIDATE_HYPOTHESIS"
    ) {
      fail(errors, `${recordId} hypothesis input ${hypothesisInputClaimId} is not model derived.`);
    }
  }
  for (const qualificationId of validateUniqueRequiredReferenceArray(
    errors,
    record,
    recordId,
    "candidate_qualification_ids",
    new Set(relationshipById.keys()),
    "candidate qualification",
  )) {
    const qualification = relationshipById.get(qualificationId);
    if (
      qualification?.relationship !== "QUALIFIES" ||
      qualification?.provenance_status !== "UNSOURCED_MODEL_DERIVED"
    ) {
      fail(
        errors,
        `${recordId} qualification ${qualificationId} is not an unsourced model-derived QUALIFIES relationship.`,
      );
    } else if (!relationshipLinksAnyClaim(qualification, hypothesisInputClaimIds)) {
      fail(
        errors,
        `${recordId} qualification ${qualificationId} does not link to a hypothesis_input_claim_id.`,
      );
    }
  }
}

export async function validateMarketingCore(directory) {
  const errors = [];
  await validateDirectoryShape(directory, errors);
  const datasets = {};
  for (const fileName of requiredJsonl)
    datasets[fileName] = await parseJsonl(directory, fileName, errors);
  const jsonArtifacts = {};
  for (const fileName of requiredJson)
    jsonArtifacts[fileName] = await parseJsonArtifact(directory, fileName, errors);

  let release;
  try {
    release = JSON.parse(await readFile(path.join(directory, "core_release.json"), "utf8"));
  } catch {
    fail(errors, "core_release.json is required and must be valid JSON.");
    release = {};
  }

  const sources = datasets["sources.jsonl"].rows;
  const claims = datasets["claims.jsonl"].rows;
  const evidence = datasets["evidence.jsonl"].rows;
  const relationships = datasets["claim_relationships.jsonl"].rows;
  const challenges = datasets["challenge_queue.jsonl"].rows;
  const sourceById = new Map(sources.map((source) => [source.source_id, source]));
  const sourceByVersionId = new Map(sources.map((source) => [source.source_version_id, source]));
  const claimById = new Map(claims.map((claim) => [claim.claim_id, claim]));
  const evidenceById = new Map(evidence.map((item) => [item.evidence_id, item]));
  const relationshipById = new Map(
    relationships.map((relationship) => [relationship.relationship_id, relationship]),
  );
  const claimIds = asSet(claims, "claim_id");
  const challengeClaimIds = asSet(challenges, "claim_id");
  const searchQueries = datasets["search_queries.jsonl"].rows;
  const searchQueryIds = asSet(searchQueries, "query_id");
  const playbooks = datasets["playbooks.jsonl"].rows;
  const playbookIds = asSet(playbooks, "playbook_id");
  const antiPlaybooks = datasets["anti_playbooks.jsonl"].rows;

  if (sources.length < 50) fail(errors, `Expected at least 50 sources, found ${sources.length}.`);
  if (claims.length < 100)
    fail(errors, `Expected at least 100 candidate claims, found ${claims.length}.`);
  if (relationships.length < 20)
    fail(errors, `Expected at least 20 relationships, found ${relationships.length}.`);
  for (const [fileName, minimum] of [
    ["playbooks.jsonl", 10],
    ["anti_playbooks.jsonl", 10],
    ["cases.jsonl", 10],
    ["evaluation_scenarios.jsonl", 50],
  ]) {
    if (datasets[fileName].rows.length < minimum) {
      fail(errors, `Expected at least ${minimum} records in ${fileName}.`);
    }
  }

  for (const source of sources) {
    const permissions = source.permissions ?? {};
    const restricted = ["UNKNOWN", "REFERENCE_ONLY", "RESTRICTED"].includes(source.rights_status);
    if (!source.canonical_url || !source.accessed_at?.startsWith("2026-08-21")) {
      fail(errors, `${source.source_id} lacks canonical URL or exact 2026-08-21 access date.`);
    }
    if (
      !source.lane ||
      !source.workflow_state ||
      !source.review_due_at ||
      !source.source_version_id
    ) {
      fail(
        errors,
        `${source.source_id} lacks lane, workflow state, review date, or source version.`,
      );
    }
    for (const field of [
      "store_metadata",
      "store_original_summary",
      "store_short_excerpt",
      "store_full_text",
      "create_embeddings",
      "fine_tune",
      "redistribute",
      "commercial_internal_use",
    ]) {
      if (typeof permissions[field] !== "boolean")
        fail(errors, `${source.source_id} lacks ${field}.`);
    }
    if (
      restricted &&
      (permissions.store_short_excerpt ||
        permissions.store_full_text ||
        permissions.create_embeddings ||
        permissions.fine_tune ||
        permissions.redistribute ||
        permissions.commercial_internal_use)
    ) {
      fail(
        errors,
        `${source.source_id} grants prohibited derived use for ${source.rights_status}.`,
      );
    }
    if (permissions.fine_tune && !permissions.store_full_text) {
      fail(errors, `${source.source_id} permits fine-tuning without full-text permission.`);
    }
  }

  const duplicateRate =
    sources.length === 0
      ? 1
      : countDuplicates(sources.map((source) => source.dedup_key)) / sources.length;
  if (duplicateRate >= 0.03)
    fail(errors, `Duplicate rate ${(duplicateRate * 100).toFixed(2)}% is not below 3%.`);

  const sourceSupportedClaimsWithCompleteEvidence = new Set();
  const claimsWithCompleteContext = new Set();
  const evidenceWithExactLocator = new Set();
  for (const claim of claims) {
    if (
      !Number.isFinite(claim.confidence) ||
      !Number.isFinite(claim.confidence_ceiling) ||
      claim.confidence > claim.confidence_ceiling
    ) {
      fail(errors, `${claim.claim_id} exceeds or lacks a confidence ceiling.`);
    }
    if (
      !claim.workflow_state ||
      !claim.review_status ||
      !Array.isArray(claim.supporting_evidence_ids) ||
      !Array.isArray(claim.context_evidence_ids)
    ) {
      fail(errors, `${claim.claim_id} lacks workflow or evidence metadata.`);
    }
    const evidenceIds =
      claim.evidence_grade === "SOURCE_SUPPORTED"
        ? claim.supporting_evidence_ids
        : claim.context_evidence_ids;
    const evidenceField =
      claim.evidence_grade === "SOURCE_SUPPORTED"
        ? "supporting_evidence_ids"
        : "context_evidence_ids";
    const expectedRole =
      claim.evidence_grade === "SOURCE_SUPPORTED" ? "SOURCE_SUPPORT" : "CONTEXT_ONLY";
    const expectedRelationship =
      claim.evidence_grade === "SOURCE_SUPPORTED" ? "SUPPORTS" : "QUALIFIES";
    const expectedQuality =
      claim.evidence_grade === "SOURCE_SUPPORTED" ? "SOURCE_SUPPORTED" : "UNVERIFIED";
    let hasCompleteEvidence = true;

    if (!evidenceIds?.length) {
      fail(errors, `${claim.claim_id} requires a nonempty ${evidenceField} array.`);
      hasCompleteEvidence = false;
    }
    if (claim.evidence_grade === "SOURCE_SUPPORTED") {
      if (claim.provenance_status !== "SOURCE_SUPPORTED") {
        fail(errors, `${claim.claim_id} must declare SOURCE_SUPPORTED provenance.`);
        hasCompleteEvidence = false;
      }
      if (claim.context_evidence_ids?.length) {
        fail(errors, `${claim.claim_id} must not use context evidence as source support.`);
        hasCompleteEvidence = false;
      }
    } else if (claim.evidence_grade === "UNVERIFIED") {
      if (claim.provenance_status !== "MODEL_DERIVED_CANDIDATE_HYPOTHESIS") {
        fail(errors, `${claim.claim_id} must declare model-derived candidate provenance.`);
        hasCompleteEvidence = false;
      }
      if (claim.supporting_evidence_ids?.length) {
        fail(
          errors,
          `${claim.claim_id} must not list supporting evidence for a model-derived hypothesis.`,
        );
        hasCompleteEvidence = false;
      }
    } else {
      fail(
        errors,
        `${claim.claim_id} uses unsupported evidence grade ${String(claim.evidence_grade)}.`,
      );
      hasCompleteEvidence = false;
    }
    for (const evidenceId of evidenceIds ?? []) {
      const item = evidenceById.get(evidenceId);
      if (!item) {
        fail(errors, `${claim.claim_id} references missing evidence ${evidenceId}.`);
        hasCompleteEvidence = false;
        continue;
      }
      if (item.claim_id !== claim.claim_id) {
        fail(errors, `${claim.claim_id} references evidence ${evidenceId} for ${item.claim_id}.`);
        hasCompleteEvidence = false;
      }
      if (
        item.relationship !== expectedRelationship ||
        item.evidence_quality !== expectedQuality ||
        item.evidence_role !== expectedRole
      ) {
        fail(
          errors,
          `${claim.claim_id} has evidence ${evidenceId} with invalid ${expectedRole} metadata.`,
        );
        hasCompleteEvidence = false;
      }
      const source = sourceById.get(item.source_id);
      const sourceVersion = sourceByVersionId.get(item.source_version_id);
      if (!source) {
        fail(errors, `${item.evidence_id} references missing source ${item.source_id}.`);
        hasCompleteEvidence = false;
      }
      if (!sourceVersion) {
        fail(
          errors,
          `${item.evidence_id} references missing source version ${item.source_version_id}.`,
        );
        hasCompleteEvidence = false;
      } else if (sourceVersion.source_id !== item.source_id) {
        fail(
          errors,
          `${item.evidence_id} source version ${item.source_version_id} does not belong to ${item.source_id}.`,
        );
        hasCompleteEvidence = false;
      }
      if (typeof item.location_reference !== "string" || !item.location_reference.trim()) {
        fail(errors, `${item.evidence_id} lacks an exact location reference.`);
        hasCompleteEvidence = false;
      }
    }
    if (hasCompleteEvidence) {
      if (claim.evidence_grade === "SOURCE_SUPPORTED") {
        sourceSupportedClaimsWithCompleteEvidence.add(claim.claim_id);
      } else {
        claimsWithCompleteContext.add(claim.claim_id);
      }
    }
    if (claim.high_impact && !challengeClaimIds.has(claim.claim_id)) {
      fail(errors, `${claim.claim_id} is high impact without a challenge record.`);
    }
  }

  for (const item of evidence) {
    const claim = claimById.get(item.claim_id);
    const source = sourceById.get(item.source_id);
    const sourceVersion = sourceByVersionId.get(item.source_version_id);
    if (!claim) fail(errors, `${item.evidence_id} references missing claim ${item.claim_id}.`);
    if (!source) fail(errors, `${item.evidence_id} references missing source ${item.source_id}.`);
    if (!sourceVersion)
      fail(
        errors,
        `${item.evidence_id} references missing source version ${item.source_version_id}.`,
      );
    if (sourceVersion && sourceVersion.source_id !== item.source_id) {
      fail(
        errors,
        `${item.evidence_id} source version ${item.source_version_id} does not belong to ${item.source_id}.`,
      );
    }
    if (typeof item.location_reference !== "string" || !item.location_reference.trim()) {
      fail(errors, `${item.evidence_id} lacks an exact location reference.`);
    }
    if (typeof item.location_reference === "string" && item.location_reference.trim()) {
      evidenceWithExactLocator.add(item.evidence_id);
    }
    if (claim) {
      const expectedIds =
        claim.evidence_grade === "SOURCE_SUPPORTED"
          ? claim.supporting_evidence_ids
          : claim.context_evidence_ids;
      const expectedField =
        claim.evidence_grade === "SOURCE_SUPPORTED" ? "supporting evidence" : "context evidence";
      if (!Array.isArray(expectedIds) || !expectedIds.includes(item.evidence_id)) {
        fail(errors, `${item.evidence_id} is orphaned from ${item.claim_id} ${expectedField}.`);
      }
      if (claim.evidence_grade === "SOURCE_SUPPORTED" && item.evidence_role === "CONTEXT_ONLY") {
        fail(errors, `${item.evidence_id} cannot count as source support for ${item.claim_id}.`);
      }
      if (claim.evidence_grade === "UNVERIFIED" && item.evidence_role !== "CONTEXT_ONLY") {
        fail(errors, `${item.evidence_id} must remain context-only for ${item.claim_id}.`);
      }
    }
    const approvedClaim = claim?.review_status === "APPROVED";
    if (approvedClaim && source && ["UNKNOWN", "RESTRICTED"].includes(source.rights_status)) {
      fail(errors, `${item.evidence_id} uses a prohibited source for an approved claim.`);
    }
  }

  for (const relation of relationships) {
    if (!claimIds.has(relation.claim_id) || !claimIds.has(relation.related_claim_id)) {
      fail(errors, `${relation.relationship_id} points to a missing claim.`);
    }
    if (relation.claim_id === relation.related_claim_id)
      fail(errors, `${relation.relationship_id} is self-referential.`);
    if (relation.relationship !== "QUALIFIES") {
      fail(errors, `${relation.relationship_id} must be a candidate QUALIFIES relationship.`);
    }
    if (relation.provenance_status !== "UNSOURCED_MODEL_DERIVED") {
      fail(errors, `${relation.relationship_id} must declare unsourced model-derived provenance.`);
    }
    const relationContextEvidenceIds = relation.context_evidence_ids;
    if (!Array.isArray(relationContextEvidenceIds) || relationContextEvidenceIds.length === 0) {
      fail(errors, `${relation.relationship_id} requires nonempty context_evidence_ids.`);
    } else {
      for (const evidenceId of relationContextEvidenceIds) {
        const item = evidenceById.get(evidenceId);
        if (!item) {
          fail(
            errors,
            `${relation.relationship_id} references missing context evidence ${evidenceId}.`,
          );
        } else if (
          item.evidence_role !== "CONTEXT_ONLY" ||
          ![relation.claim_id, relation.related_claim_id].includes(item.claim_id)
        ) {
          fail(
            errors,
            `${relation.relationship_id} context evidence ${evidenceId} must be context-only for a related claim.`,
          );
        }
      }
    }
  }

  for (const playbook of playbooks) {
    validateModelDerivedProcedure(
      errors,
      playbook,
      playbook.playbook_id,
      "playbook",
      "MODEL_DERIVED_CANDIDATE_PLAYBOOK",
      claimIds,
      claimById,
      relationshipById,
    );
  }

  for (const antiPlaybook of antiPlaybooks) {
    validateModelDerivedProcedure(
      errors,
      antiPlaybook,
      antiPlaybook.anti_playbook_id,
      "anti-playbook",
      "MODEL_DERIVED_CANDIDATE_ANTI_PLAYBOOK",
      claimIds,
      claimById,
      relationshipById,
    );
  }

  for (const challenge of challenges) {
    if (!claimIds.has(challenge.claim_id))
      fail(errors, `${challenge.challenge_id} points to a missing claim.`);
    const completedFields = [
      "counterevidence_search_done",
      "null_result_search_done",
      "failed_replication_search_done",
      "boundary_conditions_search_done",
      "vendor_bias_checked",
      "survivorship_bias_checked",
    ];
    const searchMarkedComplete = completedFields.some((field) => challenge[field] === true);
    const traceableQueryIds = challenge.challenge_query_ids ?? [];
    if (!Array.isArray(traceableQueryIds)) {
      fail(errors, `${challenge.challenge_id} has non-array challenge query IDs.`);
    }
    if (
      searchMarkedComplete &&
      (traceableQueryIds.length === 0 ||
        !traceableQueryIds.every((queryId) => searchQueryIds.has(queryId)))
    ) {
      fail(
        errors,
        `${challenge.challenge_id} marks a search complete without traceable query evidence.`,
      );
    }
    if (
      searchMarkedComplete &&
      challenge.challenge_search_status !== "COMPLETED_WITH_TRACEABLE_QUERY_EVIDENCE"
    ) {
      fail(errors, `${challenge.challenge_id} marks a search complete without completed status.`);
    }
    if (
      !searchMarkedComplete &&
      challenge.challenge_search_status !== "NOT_EXECUTED_NO_TRACEABLE_CHALLENGE_QUERY"
    ) {
      fail(
        errors,
        `${challenge.challenge_id} needs a truthful not-executed challenge search status.`,
      );
    }
  }

  const reviews = datasets["expert_reviews.jsonl"].rows;
  for (const review of reviews) {
    if (!review.expert_name || /terra|agent|model|automated/i.test(review.expert_name)) {
      fail(errors, `${review.review_id} is not a verifiable human expert review.`);
    }
  }

  const scenarios = datasets["evaluation_scenarios.jsonl"].rows;
  for (const scenario of scenarios) {
    const requiredClaimIds = validateRequiredReferenceArray(
      errors,
      scenario,
      scenario.scenario_id,
      "required_claim_ids",
      claimIds,
      "claim",
    );
    if (scenario.required_claim_provenance_status !== "MODEL_DERIVED_CANDIDATE_HYPOTHESIS") {
      fail(errors, `${scenario.scenario_id} must label required claims as candidate hypotheses.`);
    }
    for (const claimId of requiredClaimIds) {
      if (claimById.get(claimId)?.evidence_grade !== "UNVERIFIED") {
        fail(errors, `${scenario.scenario_id} must not present ${claimId} as source support.`);
      }
    }
  }

  const retrievalTests = datasets["retrieval_tests.jsonl"].rows;
  for (const test of retrievalTests) {
    const expectedClaimIds = validateRequiredReferenceArray(
      errors,
      test,
      test.retrieval_test_id,
      "expected_claim_ids",
      claimIds,
      "claim",
    );
    validateRequiredReferenceArray(
      errors,
      test,
      test.retrieval_test_id,
      "expected_playbook_ids",
      playbookIds,
      "playbook",
    );
    const qualificationIds = validateRequiredReferenceArray(
      errors,
      test,
      test.retrieval_test_id,
      "required_qualification_ids",
      new Set(relationshipById.keys()),
      "qualification",
    );
    for (const qualificationId of qualificationIds) {
      const relationship = relationshipById.get(qualificationId);
      if (relationship && relationship.relationship !== "QUALIFIES") {
        fail(
          errors,
          `${test.retrieval_test_id} requires a QUALIFIES relationship ${qualificationId}.`,
        );
      }
      if (relationship?.provenance_status !== "UNSOURCED_MODEL_DERIVED") {
        fail(
          errors,
          `${test.retrieval_test_id} must not report qualification ${qualificationId} as sourced.`,
        );
      } else if (!relationshipLinksAnyClaim(relationship, expectedClaimIds)) {
        fail(
          errors,
          `${test.retrieval_test_id} qualification ${qualificationId} does not link to an expected_claim_id.`,
        );
      }
    }
    if (test.expected_claim_provenance_status !== "MODEL_DERIVED_CANDIDATE_HYPOTHESIS") {
      fail(errors, `${test.retrieval_test_id} must label expected claims as candidate hypotheses.`);
    }
    if (test.required_qualification_provenance_status !== "UNSOURCED_MODEL_DERIVED") {
      fail(errors, `${test.retrieval_test_id} must label required qualifications as unsourced.`);
    }
    if (test.retrieval_expectation_status !== "CANDIDATE_HYPOTHESIS_AND_UNSOURCED_QUALIFICATION") {
      fail(errors, `${test.retrieval_test_id} must not imply source-supported retrieval.`);
    }
    for (const claimId of expectedClaimIds) {
      if (claimById.get(claimId)?.evidence_grade !== "UNVERIFIED") {
        fail(errors, `${test.retrieval_test_id} must not present ${claimId} as source support.`);
      }
    }
    if (test.live_context_builder_status === "PASSED") {
      fail(errors, `${test.retrieval_test_id} claims an unverified live Context Builder pass.`);
    }
  }

  if (release.release_state !== "CANDIDATE")
    fail(errors, `Release state must be CANDIDATE, found ${release.release_state}.`);
  if (!Array.isArray(release.blockers) || release.blockers.length === 0)
    fail(errors, "Candidate release lacks explicit blockers.");
  const manifest = release.imports;
  if (!Array.isArray(manifest) || manifest.length === 0) {
    fail(errors, "Release manifest lacks imports.");
  } else {
    const manifestFiles = manifest.map((entry) => entry?.file);
    const uniqueManifestFiles = new Set(manifestFiles);
    if (manifest.length !== canonicalArtifactFiles.length) {
      fail(
        errors,
        `Release manifest must contain exactly ${canonicalArtifactFiles.length} canonical artifacts.`,
      );
    }
    if (uniqueManifestFiles.size !== manifestFiles.length) {
      fail(errors, "Release manifest contains duplicate artifact entries.");
    }
    for (const [index, fileName] of canonicalArtifactFiles.entries()) {
      if (manifestFiles[index] !== fileName) {
        fail(errors, "Release manifest must contain the exact canonical artifact set in order.");
        break;
      }
    }
    for (const entry of manifest) {
      if (!entry || typeof entry.file !== "string") {
        fail(errors, "Release manifest contains an invalid artifact entry.");
        continue;
      }
      const dataset = datasets[entry.file];
      const jsonArtifact = jsonArtifacts[entry.file];
      const content = dataset?.content ?? jsonArtifact?.content;
      const records = dataset?.rows.length ?? jsonArtifact?.records;
      if (content === undefined || sha256(content) !== entry.sha256 || records !== entry.records) {
        fail(errors, `Release manifest mismatch for ${entry.file}.`);
      }
    }
    const expectedHash = sha256(
      canonicalArtifactFiles
        .map((fileName) => {
          const entry = manifest.find((candidate) => candidate?.file === fileName);
          return `${fileName}:${entry?.sha256 ?? ""}`;
        })
        .join("\n"),
    );
    if (release.content_hash !== expectedHash)
      fail(errors, "Release content hash does not match manifest.");
  }
  if (release.manifest_boundary?.canonical_artifact_count !== canonicalArtifactFiles.length) {
    fail(errors, "Release manifest boundary does not declare the exact canonical artifact count.");
  }
  if (
    !/core_release\.json.*self-reference cycle/i.test(release.manifest_boundary?.excluded ?? "")
  ) {
    fail(
      errors,
      "Release manifest boundary must document the excluded core_release.json self-reference cycle.",
    );
  }
  const counts = release.counts ?? {};
  for (const [key, actual] of Object.entries({
    sources: sources.length,
    candidate_claims: claims.length,
    source_supported_claims: claims.filter((claim) => claim.evidence_grade === "SOURCE_SUPPORTED")
      .length,
    model_derived_hypotheses: claims.filter((claim) => claim.evidence_grade === "UNVERIFIED")
      .length,
    evidence_links: evidence.length,
    relationships: relationships.length,
    candidate_qualifications: relationships.filter(
      (relationship) => relationship.provenance_status === "UNSOURCED_MODEL_DERIVED",
    ).length,
    sourced_qualifications: 0,
    playbooks: datasets["playbooks.jsonl"].rows.length,
    anti_playbooks: datasets["anti_playbooks.jsonl"].rows.length,
    cases: datasets["cases.jsonl"].rows.length,
    scenarios: scenarios.length,
    retrieval_tests: retrievalTests.length,
  })) {
    if (counts[key] !== actual)
      fail(errors, `Release count ${key} does not match bundle (${counts[key]} !== ${actual}).`);
  }

  const approvedClaims = claims.filter((claim) => claim.review_status === "APPROVED").length;
  const sourceSupportedClaims = claims.filter(
    (claim) => claim.evidence_grade === "SOURCE_SUPPORTED",
  );
  const modelDerivedHypotheses = claims.filter((claim) => claim.evidence_grade === "UNVERIFIED");
  const candidateQualifications = relationships.filter(
    (relationship) => relationship.provenance_status === "UNSOURCED_MODEL_DERIVED",
  );
  const highImpactClaims = claims.filter((claim) => claim.high_impact);
  const completedChallengeSearches = challenges.filter(
    (challenge) =>
      challenge.challenge_search_status === "COMPLETED_WITH_TRACEABLE_QUERY_EVIDENCE" &&
      Array.isArray(challenge.challenge_query_ids) &&
      challenge.challenge_query_ids.length > 0 &&
      challenge.challenge_query_ids.every((queryId) => searchQueryIds.has(queryId)),
  );
  return {
    errors,
    counts: {
      sources: sources.length,
      candidateClaims: claims.length,
      sourceSupportedClaims: sourceSupportedClaims.length,
      modelDerivedHypotheses: modelDerivedHypotheses.length,
      approvedClaims,
      evidenceLinks: evidence.length,
      relationships: relationships.length,
      candidateQualifications: candidateQualifications.length,
      sourcedQualifications: 0,
      playbooks: datasets["playbooks.jsonl"].rows.length,
      antiPlaybooks: datasets["anti_playbooks.jsonl"].rows.length,
      cases: datasets["cases.jsonl"].rows.length,
      scenarios: scenarios.length,
      retrievalTests: retrievalTests.length,
    },
    evidenceLocatorCompleteness:
      evidence.length === 0 ? 0 : evidenceWithExactLocator.size / evidence.length,
    sourceSupportedClaimExactLocatorCoverage:
      sourceSupportedClaims.length === 0
        ? 0
        : sourceSupportedClaimsWithCompleteEvidence.size / sourceSupportedClaims.length,
    allClaimSourceSupportCoverage:
      claims.length === 0 ? 0 : sourceSupportedClaimsWithCompleteEvidence.size / claims.length,
    modelDerivedContextCompleteness:
      modelDerivedHypotheses.length === 0
        ? 0
        : claimsWithCompleteContext.size / modelDerivedHypotheses.length,
    rightsCompleteness:
      sources.length === 0
        ? 0
        : sources.filter((source) => source.rights_status && source.permissions).length /
          sources.length,
    highImpactChallengeQueueCoverage:
      highImpactClaims.length === 0
        ? 1
        : highImpactClaims.filter((claim) => challengeClaimIds.has(claim.claim_id)).length /
          highImpactClaims.length,
    completedChallengeSearchCoverage:
      highImpactClaims.length === 0
        ? 1
        : completedChallengeSearches.length / highImpactClaims.length,
    duplicateRate,
    releaseState: release.release_state,
    contentHash: release.content_hash,
  };
}

async function main() {
  const directory = path.resolve(process.cwd(), process.argv[2] ?? "data/marketing-core-v0.1");
  const result = await validateMarketingCore(directory);
  if (result.errors.length) {
    console.error("Marketing Core validation failed:");
    for (const error of result.errors) console.error(`- ${error}`);
    process.exitCode = 1;
    return;
  }
  console.log("Marketing Core candidate validation passed.");
  console.log(
    `Counts: sources=${result.counts.sources}; candidate_claims=${result.counts.candidateClaims}; source_supported_claims=${result.counts.sourceSupportedClaims}; model_derived_hypotheses=${result.counts.modelDerivedHypotheses}; approved_claims=${result.counts.approvedClaims}; evidence=${result.counts.evidenceLinks}; candidate_qualifications=${result.counts.candidateQualifications}; sourced_qualifications=${result.counts.sourcedQualifications}; playbooks=${result.counts.playbooks}; anti_playbooks=${result.counts.antiPlaybooks}; cases=${result.counts.cases}; scenarios=${result.counts.scenarios}; retrieval_tests=${result.counts.retrievalTests}.`,
  );
  console.log(
    `Coverage: rights=${(result.rightsCompleteness * 100).toFixed(0)}%; evidence_locator_completeness=${(result.evidenceLocatorCompleteness * 100).toFixed(0)}%; source_supported_claim_exact_locator_coverage=${(result.sourceSupportedClaimExactLocatorCoverage * 100).toFixed(0)}%; all_claim_source_support_coverage=${(result.allClaimSourceSupportCoverage * 100).toFixed(0)}%; model_derived_context_completeness=${(result.modelDerivedContextCompleteness * 100).toFixed(0)}%; high_impact_challenge_queue=${(result.highImpactChallengeQueueCoverage * 100).toFixed(0)}%; completed_challenge_searches=${(result.completedChallengeSearchCoverage * 100).toFixed(0)}%; duplicate_rate=${(result.duplicateRate * 100).toFixed(2)}%.`,
  );
  console.log(`Release: ${result.releaseState}; manifest_hash=${result.contentHash}.`);
  console.log(
    "Live Context Builder/database execution: NOT EXECUTED (candidate bundle validation is offline only).",
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  await main();
