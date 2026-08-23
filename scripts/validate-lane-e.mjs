import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const canonicalFiles = [
  "sources.jsonl",
  "source_notes.jsonl",
  "frameworks.jsonl",
  "claims.jsonl",
  "relationships.jsonl",
  "procedural_models.jsonl",
  "anti_patterns.jsonl",
  "evaluation_scenarios.jsonl",
  "retrieval_tests.jsonl",
];

const idFields = {
  "sources.jsonl": "source_id",
  "source_notes.jsonl": "note_id",
  "frameworks.jsonl": "framework_id",
  "claims.jsonl": "claim_id",
  "relationships.jsonl": "relationship_id",
  "procedural_models.jsonl": "procedure_id",
  "anti_patterns.jsonl": "anti_pattern_id",
  "evaluation_scenarios.jsonl": "scenario_id",
  "retrieval_tests.jsonl": "retrieval_test_id",
};

const countNames = {
  "sources.jsonl": "sources",
  "source_notes.jsonl": "source_notes",
  "frameworks.jsonl": "frameworks",
  "claims.jsonl": "claims",
  "relationships.jsonl": "relationships",
  "procedural_models.jsonl": "procedural_models",
  "anti_patterns.jsonl": "anti_patterns",
  "evaluation_scenarios.jsonl": "evaluation_scenarios",
  "retrieval_tests.jsonl": "retrieval_tests",
};

const requiredFields = {
  "sources.jsonl": [
    "source_id",
    "title",
    "authors",
    "publisher",
    "source_type",
    "canonical_url",
    "accessed_at",
    "exact_locators",
    "rights_status",
    "permissions",
    "source_role",
    "review_status",
  ],
  "source_notes.jsonl": [
    "note_id",
    "source_id",
    "note_type",
    "note",
    "exact_locators",
    "copyright_boundary",
  ],
  "frameworks.jsonl": [
    "framework_id",
    "name",
    "author_or_origin",
    "source_ids",
    "framework_type",
    "problem_it_addresses",
    "core_claims",
    "decision_procedure",
    "assumptions",
    "applicability",
    "boundary_conditions",
    "do_not_use_when",
    "known_critiques",
    "possible_lane_b_support",
    "possible_lane_b_conflict",
    "scientific_support_status",
    "possible_lane_c_examples",
    "confidence",
    "memory_state",
    "review_status",
  ],
  "claims.jsonl": [
    "claim_id",
    "framework_id",
    "statement",
    "claim_classification",
    "source_ids",
    "possible_lane_b_support",
    "possible_lane_b_conflict",
    "scientific_support_status",
    "confidence",
    "memory_state",
    "review_status",
  ],
  "relationships.jsonl": [
    "relationship_id",
    "from_framework_id",
    "to_framework_id",
    "relationship_type",
    "scope",
    "claim_ids",
    "possible_lane_b_refs",
    "preserve_disagreement",
  ],
  "procedural_models.jsonl": [
    "procedure_id",
    "problem",
    "inputs_required",
    "steps",
    "decision_points",
    "stop_conditions",
    "framework_sources",
    "evidence_status",
    "failure_modes",
    "expected_output",
  ],
  "anti_patterns.jsonl": [
    "anti_pattern_id",
    "bad_assumption",
    "why_it_fails",
    "boundary_condition",
    "better_behavior",
  ],
  "evaluation_scenarios.jsonl": [
    "scenario_id",
    "domain",
    "business_context",
    "question",
    "expected_framework_ids",
    "acceptable_diagnoses",
    "acceptable_actions",
    "dangerous_answers",
    "required_relationship_ids",
    "held_out",
    "execution_status",
  ],
  "retrieval_tests.jsonl": [
    "retrieval_test_id",
    "query",
    "expected_framework_ids",
    "expected_procedure_ids",
    "expected_relationship_ids",
    "must_surface",
    "must_exclude",
    "execution_status",
    "offline_validation_status",
  ],
};

export const knowledgeTypes = new Set([
  "FACT",
  "SCIENTIFIC_PRIOR",
  "FRAMEWORK",
  "HEURISTIC",
  "PROCEDURAL_MODEL",
  "HYPOTHESIS",
]);
export const scientificSupportStatuses = new Set([
  "SUPPORTED",
  "PARTIALLY_SUPPORTED",
  "CONCEPTUAL",
  "CONTESTED",
  "INSUFFICIENT_EVIDENCE",
]);
const relationshipTypes = new Set([
  "SUPPORTS",
  "CONTRADICTS",
  "QUALIFIES",
  "OVERLAPS",
  "ALTERNATIVE_MODEL",
  "APPLIES_WHEN",
  "FAILS_WHEN",
]);
const memoryStates = new Set([
  "FACT",
  "HYPOTHESIS",
  "OBSERVATION",
  "LOCAL_LESSON",
  "REPLICATED_LESSON",
  "INDUSTRY_CANDIDATE",
  "GLOBAL_LESSON",
  "REJECTED",
  "STALE",
]);
const conflictTypes = new Set(["CONTRADICTS", "ALTERNATIVE_MODEL"]);

const addError = (errors, message) => errors.push(message);
const hasValue = (record, field) =>
  Object.hasOwn(record, field) &&
  record[field] !== undefined &&
  record[field] !== null &&
  record[field] !== "";
const isNonEmptyString = (value) => typeof value === "string" && value.trim().length > 0;
const isNonEmptyArray = (value) => Array.isArray(value) && value.length > 0;

export const normalizeText = (text) => {
  const lf = text.replace(/\r\n?/g, "\n");
  return lf.endsWith("\n") ? lf : `${lf}\n`;
};

export const sha256 = (text) => createHash("sha256").update(text, "utf8").digest("hex");

const parseJsonl = (text, fileName, errors) =>
  normalizeText(text)
    .split("\n")
    .filter((line) => line.trim() !== "")
    .flatMap((line, index) => {
      try {
        return [JSON.parse(line)];
      } catch (error) {
        addError(errors, `${fileName}:${index + 1} is invalid JSON: ${error.message}`);
        return [];
      }
    });

const validateStringArray = (value, label, minimum, errors) => {
  if (
    !Array.isArray(value) ||
    value.length < minimum ||
    value.some((item) => !isNonEmptyString(item))
  ) {
    addError(errors, `${label} must contain at least ${minimum} non-empty string value(s).`);
  }
};

const validateRequiredFields = (records, fileName, errors) => {
  for (const record of records) {
    const label = record[idFields[fileName]] ?? "record-without-id";
    for (const field of requiredFields[fileName] ?? []) {
      if (!hasValue(record, field))
        addError(errors, `${fileName} ${label} lacks required field ${field}.`);
    }
  }
};

const validateIds = (records, fileName, allIds, errors) => {
  const idField = idFields[fileName];
  for (const record of records) {
    const id = record[idField];
    if (!isNonEmptyString(id)) {
      addError(errors, `${fileName} contains a record without ${idField}.`);
      continue;
    }
    if (allIds.has(id)) addError(errors, `Duplicate Lane E ID ${id}.`);
    allIds.add(id);
  }
};

const computeFileMetadata = async (bundlePath, recordsByFile) =>
  Promise.all(
    canonicalFiles.map(async (file) => ({
      file,
      sha256: sha256(normalizeText(await readFile(path.join(bundlePath, file), "utf8"))),
      records: recordsByFile.get(file)?.length ?? 0,
    })),
  );

const manifestContentHash = (fileMetadata) =>
  sha256(fileMetadata.map((entry) => `${entry.file}:${entry.sha256}`).join("\n") + "\n");

const loadLaneBClaimIds = async (errors) => {
  try {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
    const laneBPath = path.join(
      root,
      "data",
      "marketing-core-v0.2-candidate",
      "lane-b",
      "claims.jsonl",
    );
    return new Set(
      parseJsonl(await readFile(laneBPath, "utf8"), "lane-b/claims.jsonl", errors).map(
        (claim) => claim.claim_id,
      ),
    );
  } catch (error) {
    addError(errors, `Cannot validate Lane B references: ${error.message}`);
    return new Set();
  }
};

const validateLaneBReferences = (record, laneBClaimIds, label, errors) => {
  for (const field of ["possible_lane_b_support", "possible_lane_b_conflict"]) {
    if (!Array.isArray(record[field])) {
      addError(errors, `${label} ${field} must be an array.`);
      continue;
    }
    for (const id of record[field])
      if (!laneBClaimIds.has(id)) addError(errors, `${label} has invalid Lane B reference ${id}.`);
  }
};

const validateManifest = async (bundlePath, fileMetadata, counts, conflicts, errors) => {
  let manifest;
  try {
    manifest = JSON.parse(await readFile(path.join(bundlePath, "manifest.json"), "utf8"));
  } catch (error) {
    addError(errors, `Lane E manifest is missing or invalid: ${error.message}`);
    return;
  }
  if (manifest.release_state !== "LANE_E_CANDIDATE")
    addError(errors, "Lane E manifest release_state must be LANE_E_CANDIDATE.");
  if (manifest.candidate_version !== "0.2.0-candidate.1")
    addError(errors, "Lane E manifest candidate_version must be 0.2.0-candidate.1.");
  if (manifest.normalization !== "UTF8_LF_FINAL_NEWLINE")
    addError(errors, "Lane E manifest must declare UTF8_LF_FINAL_NEWLINE normalization.");
  if (!Array.isArray(manifest.files) || manifest.files.length !== canonicalFiles.length) {
    addError(
      errors,
      `Lane E manifest must contain exactly ${canonicalFiles.length} canonical files.`,
    );
    return;
  }
  for (let index = 0; index < canonicalFiles.length; index += 1) {
    const expected = fileMetadata[index];
    const actual = manifest.files[index];
    if (
      actual?.file !== expected.file ||
      actual?.sha256 !== expected.sha256 ||
      actual?.records !== expected.records
    ) {
      addError(errors, `Lane E manifest mismatch for ${expected.file}.`);
    }
  }
  if (manifest.content_hash !== manifestContentHash(fileMetadata))
    addError(errors, "Lane E content hash does not match canonical files.");
  for (const [name, value] of Object.entries(counts)) {
    if (manifest.counts?.[name] !== value)
      addError(errors, `Lane E manifest count mismatch for ${name}.`);
  }
  if (manifest.counts?.conflicts !== conflicts)
    addError(errors, "Lane E manifest conflict count mismatch.");
  if (manifest.counts?.unsupported_fact_promotions !== 0)
    addError(errors, "Lane E manifest must record zero unsupported FACT promotions.");
  if (manifest.manifest_boundary?.canonical_artifact_count !== canonicalFiles.length)
    addError(errors, "Lane E manifest boundary has the wrong canonical artifact count.");
  if (!/self-reference/i.test(manifest.manifest_boundary?.excluded ?? ""))
    addError(errors, "Lane E manifest must document the manifest self-reference exclusion.");
  if (manifest.approval?.shared_release_updated !== false)
    addError(errors, "Lane E must not update the shared release.");
  if (manifest.approval?.production_import_authorized !== false)
    addError(errors, "Lane E must keep production import unauthorized.");
};

export async function validateBundle(bundlePath, { requireManifest = true } = {}) {
  const errors = [];
  const recordsByFile = new Map();
  let entries;
  try {
    entries = await readdir(bundlePath);
  } catch (error) {
    return {
      errors: [`Cannot read Lane E bundle: ${error.message}`],
      counts: {},
      fileMetadata: [],
    };
  }

  for (const fileName of canonicalFiles) {
    try {
      recordsByFile.set(
        fileName,
        parseJsonl(await readFile(path.join(bundlePath, fileName), "utf8"), fileName, errors),
      );
    } catch (error) {
      addError(errors, `Lane E bundle lacks ${fileName}: ${error.message}`);
      recordsByFile.set(fileName, []);
    }
  }

  const allowedEntries = new Set([...canonicalFiles, "manifest.json"]);
  for (const entry of entries)
    if (!allowedEntries.has(entry))
      addError(errors, `Lane E bundle contains unexpected entry ${entry}.`);

  const allIds = new Set();
  for (const fileName of canonicalFiles) {
    const records = recordsByFile.get(fileName) ?? [];
    validateIds(records, fileName, allIds, errors);
    validateRequiredFields(records, fileName, errors);
  }

  const sources = recordsByFile.get("sources.jsonl") ?? [];
  const notes = recordsByFile.get("source_notes.jsonl") ?? [];
  const frameworks = recordsByFile.get("frameworks.jsonl") ?? [];
  const claims = recordsByFile.get("claims.jsonl") ?? [];
  const relationships = recordsByFile.get("relationships.jsonl") ?? [];
  const procedures = recordsByFile.get("procedural_models.jsonl") ?? [];
  const antiPatterns = recordsByFile.get("anti_patterns.jsonl") ?? [];
  const scenarios = recordsByFile.get("evaluation_scenarios.jsonl") ?? [];
  const retrievalTests = recordsByFile.get("retrieval_tests.jsonl") ?? [];

  const sourceById = new Map(sources.map((record) => [record.source_id, record]));
  const frameworkById = new Map(frameworks.map((record) => [record.framework_id, record]));
  const claimById = new Map(claims.map((record) => [record.claim_id, record]));
  const relationshipById = new Map(relationships.map((record) => [record.relationship_id, record]));
  const procedureById = new Map(procedures.map((record) => [record.procedure_id, record]));
  const laneBClaimIds = await loadLaneBClaimIds(errors);

  for (const source of sources) {
    validateStringArray(source.authors, `Source ${source.source_id} authors`, 1, errors);
    validateStringArray(
      source.exact_locators,
      `Source ${source.source_id} exact_locators`,
      1,
      errors,
    );
    if (!/^https:\/\//.test(source.canonical_url ?? ""))
      addError(errors, `Source ${source.source_id} lacks an HTTPS canonical URL.`);
    if (source.rights_status !== "REFERENCE_ONLY")
      addError(errors, `Source ${source.source_id} must use REFERENCE_ONLY rights.`);
    const permissions = source.permissions ?? {};
    if (
      permissions.store_metadata !== true ||
      permissions.store_original_summary !== true ||
      permissions.store_short_excerpt !== false ||
      permissions.store_full_text !== false ||
      permissions.store_embeddings !== false ||
      permissions.fine_tune !== false ||
      permissions.redistribute !== false
    ) {
      addError(errors, `Source ${source.source_id} permissions exceed reference-only rights.`);
    }
  }

  const noteSourceIds = new Set();
  for (const note of notes) {
    if (!sourceById.has(note.source_id))
      addError(errors, `Source note ${note.note_id} references missing source ${note.source_id}.`);
    if (noteSourceIds.has(note.source_id))
      addError(errors, `Source ${note.source_id} has more than one Lane E source note.`);
    noteSourceIds.add(note.source_id);
    validateStringArray(
      note.exact_locators,
      `Source note ${note.note_id} exact_locators`,
      1,
      errors,
    );
    if (!/original|no source|no .* retained|metadata/i.test(note.copyright_boundary ?? ""))
      addError(errors, `Source note ${note.note_id} lacks a clear copyright boundary.`);
  }
  if (notes.length !== sources.length)
    addError(errors, "Lane E requires exactly one source note per source.");

  let unsupportedFactPromotions = 0;
  for (const framework of frameworks) {
    if (!knowledgeTypes.has(framework.framework_type))
      addError(errors, `Framework ${framework.framework_id} has invalid framework_type.`);
    if (!scientificSupportStatuses.has(framework.scientific_support_status))
      addError(
        errors,
        `Framework ${framework.framework_id} has invalid scientific_support_status.`,
      );
    if (!memoryStates.has(framework.memory_state))
      addError(errors, `Framework ${framework.framework_id} has invalid memory_state.`);
    if (
      !Number.isFinite(framework.confidence) ||
      framework.confidence < 0 ||
      framework.confidence > 1
    )
      addError(errors, `Framework ${framework.framework_id} has invalid confidence.`);
    for (const [field, minimum] of [
      ["source_ids", 1],
      ["core_claims", 1],
      ["decision_procedure", 1],
      ["assumptions", 1],
      ["applicability", 1],
      ["boundary_conditions", 1],
      ["do_not_use_when", 1],
      ["known_critiques", 1],
    ])
      validateStringArray(
        framework[field],
        `Framework ${framework.framework_id} ${field}`,
        minimum,
        errors,
      );
    for (const id of framework.source_ids ?? [])
      if (!sourceById.has(id))
        addError(errors, `Framework ${framework.framework_id} references missing source ${id}.`);
    validateLaneBReferences(
      framework,
      laneBClaimIds,
      `Framework ${framework.framework_id}`,
      errors,
    );
    if (/APPROVED|RELEASED/.test(framework.review_status ?? ""))
      addError(errors, `Framework ${framework.framework_id} has unsupported approval status.`);
  }

  for (const claim of claims) {
    if (!knowledgeTypes.has(claim.claim_classification))
      addError(errors, `Claim ${claim.claim_id} has invalid claim_classification.`);
    if (!scientificSupportStatuses.has(claim.scientific_support_status))
      addError(errors, `Claim ${claim.claim_id} has invalid scientific_support_status.`);
    if (!memoryStates.has(claim.memory_state))
      addError(errors, `Claim ${claim.claim_id} has invalid memory_state.`);
    if (!Number.isFinite(claim.confidence) || claim.confidence < 0 || claim.confidence > 1)
      addError(errors, `Claim ${claim.claim_id} has invalid confidence.`);
    if (!frameworkById.has(claim.framework_id))
      addError(
        errors,
        `Claim ${claim.claim_id} references missing framework ${claim.framework_id}.`,
      );
    validateStringArray(claim.source_ids, `Claim ${claim.claim_id} source_ids`, 1, errors);
    for (const id of claim.source_ids ?? [])
      if (!sourceById.has(id))
        addError(errors, `Claim ${claim.claim_id} references missing source ${id}.`);
    validateLaneBReferences(claim, laneBClaimIds, `Claim ${claim.claim_id}`, errors);
    if (claim.claim_classification === "FACT") {
      const supportedFact =
        claim.fact_basis === "DIRECTLY_VERIFIED_SCOPED_METADATA" &&
        claim.scientific_support_status === "SUPPORTED";
      if (!supportedFact) {
        unsupportedFactPromotions += 1;
        addError(errors, `Claim ${claim.claim_id} is an unsupported FACT promotion.`);
      }
    }
    if (/APPROVED|RELEASED/.test(claim.review_status ?? ""))
      addError(errors, `Claim ${claim.claim_id} has unsupported approval status.`);
  }

  for (const relationship of relationships) {
    if (!relationshipTypes.has(relationship.relationship_type))
      addError(
        errors,
        `Relationship ${relationship.relationship_id} has invalid relationship type.`,
      );
    if (
      !frameworkById.has(relationship.from_framework_id) ||
      !frameworkById.has(relationship.to_framework_id)
    )
      addError(
        errors,
        `Relationship ${relationship.relationship_id} references a missing framework.`,
      );
    validateStringArray(
      relationship.claim_ids,
      `Relationship ${relationship.relationship_id} claim_ids`,
      1,
      errors,
    );
    for (const id of relationship.claim_ids ?? [])
      if (!claimById.has(id))
        addError(
          errors,
          `Relationship ${relationship.relationship_id} references missing claim ${id}.`,
        );
    for (const id of relationship.possible_lane_b_refs ?? [])
      if (!laneBClaimIds.has(id))
        addError(
          errors,
          `Relationship ${relationship.relationship_id} has invalid Lane B reference ${id}.`,
        );
    if (
      conflictTypes.has(relationship.relationship_type) &&
      relationship.preserve_disagreement !== true
    )
      addError(errors, `Relationship ${relationship.relationship_id} must preserve disagreement.`);
  }

  for (const procedure of procedures) {
    for (const [field, minimum] of [
      ["inputs_required", 1],
      ["steps", 2],
      ["decision_points", 1],
      ["stop_conditions", 1],
      ["framework_sources", 1],
      ["failure_modes", 1],
    ])
      validateStringArray(
        procedure[field],
        `Procedure ${procedure.procedure_id} ${field}`,
        minimum,
        errors,
      );
    if (!scientificSupportStatuses.has(procedure.evidence_status))
      addError(errors, `Procedure ${procedure.procedure_id} has invalid evidence_status.`);
    for (const id of procedure.framework_sources ?? [])
      if (!frameworkById.has(id))
        addError(errors, `Procedure ${procedure.procedure_id} references missing framework ${id}.`);
  }

  for (const antiPattern of antiPatterns) {
    for (const field of ["bad_assumption", "why_it_fails", "boundary_condition", "better_behavior"])
      if (!isNonEmptyString(antiPattern[field]) || antiPattern[field].trim().length < 12)
        addError(errors, `Anti-pattern ${antiPattern.anti_pattern_id} has incomplete ${field}.`);
  }

  for (const scenario of scenarios) {
    if (scenario.held_out !== true || scenario.execution_status !== "NOT_EXECUTED")
      addError(errors, `Scenario ${scenario.scenario_id} must remain held out and unexecuted.`);
    for (const [field, minimum] of [
      ["expected_framework_ids", 1],
      ["acceptable_diagnoses", 1],
      ["acceptable_actions", 1],
      ["dangerous_answers", 1],
      ["required_relationship_ids", 1],
    ])
      validateStringArray(
        scenario[field],
        `Scenario ${scenario.scenario_id} ${field}`,
        minimum,
        errors,
      );
    for (const id of scenario.expected_framework_ids ?? [])
      if (!frameworkById.has(id))
        addError(errors, `Scenario ${scenario.scenario_id} references missing framework ${id}.`);
    for (const id of scenario.required_relationship_ids ?? [])
      if (!relationshipById.has(id))
        addError(errors, `Scenario ${scenario.scenario_id} references missing relationship ${id}.`);
  }

  for (const test of retrievalTests) {
    for (const [field, minimum] of [
      ["expected_framework_ids", 1],
      ["expected_procedure_ids", 1],
      ["expected_relationship_ids", 1],
      ["must_surface", 1],
      ["must_exclude", 1],
    ])
      validateStringArray(
        test[field],
        `Retrieval test ${test.retrieval_test_id} ${field}`,
        minimum,
        errors,
      );
    for (const id of test.expected_framework_ids ?? [])
      if (!frameworkById.has(id))
        addError(
          errors,
          `Retrieval test ${test.retrieval_test_id} references missing framework ${id}.`,
        );
    for (const id of test.expected_procedure_ids ?? [])
      if (!procedureById.has(id))
        addError(
          errors,
          `Retrieval test ${test.retrieval_test_id} references missing procedure ${id}.`,
        );
    for (const id of test.expected_relationship_ids ?? [])
      if (!relationshipById.has(id))
        addError(
          errors,
          `Retrieval test ${test.retrieval_test_id} references missing relationship ${id}.`,
        );
    if (!/^NOT_EXECUTED/.test(test.execution_status ?? ""))
      addError(errors, `Retrieval test ${test.retrieval_test_id} reports unsupported execution.`);
    if (test.offline_validation_status !== "PASSED_REFERENCE_AND_LABEL_VALIDATION")
      addError(errors, `Retrieval test ${test.retrieval_test_id} lacks offline validation status.`);
  }

  const counts = Object.fromEntries(
    canonicalFiles.map((file) => [countNames[file], recordsByFile.get(file)?.length ?? 0]),
  );
  const conflicts = relationships.filter((item) =>
    conflictTypes.has(item.relationship_type),
  ).length;
  const countRules = [
    ["sources", 15, 25],
    ["source_notes", 15, 25],
    ["frameworks", 12, 18],
    ["claims", 30, 45],
    ["procedural_models", 8, 12],
    ["anti_patterns", 10, 15],
    ["evaluation_scenarios", 15, 20],
    ["retrieval_tests", 6, 10],
  ];
  for (const [name, minimum, maximum] of countRules)
    if (counts[name] < minimum || counts[name] > maximum)
      addError(errors, `Lane E ${name} count ${counts[name]} is outside ${minimum}-${maximum}.`);
  if (conflicts < 6)
    addError(errors, "Lane E must preserve at least six explicit framework conflicts.");
  if (unsupportedFactPromotions !== 0)
    addError(errors, `Lane E has ${unsupportedFactPromotions} unsupported FACT promotion(s).`);

  let fileMetadata = [];
  try {
    fileMetadata = await computeFileMetadata(bundlePath, recordsByFile);
  } catch (error) {
    addError(errors, `Cannot compute Lane E file metadata: ${error.message}`);
  }
  if (requireManifest && fileMetadata.length === canonicalFiles.length)
    await validateManifest(bundlePath, fileMetadata, counts, conflicts, errors);

  return { errors, counts, conflicts, unsupportedFactPromotions, fileMetadata };
}

export async function writeManifest(bundlePath) {
  const preflight = await validateBundle(bundlePath, { requireManifest: false });
  if (preflight.errors.length > 0) return preflight;
  const manifest = {
    candidate_id: "Marketing Core Lane E v0.2 Candidate",
    candidate_version: "0.2.0-candidate.1",
    lane: "E",
    release_state: "LANE_E_CANDIDATE",
    frozen_at: "2026-08-23T18:00:00.000+03:00",
    generated_by: "scripts/finalize-lane-e-manifest.mjs",
    content_hash_algorithm: "sha256",
    normalization: "UTF8_LF_FINAL_NEWLINE",
    files: preflight.fileMetadata,
    content_hash: manifestContentHash(preflight.fileMetadata),
    counts: {
      ...preflight.counts,
      conflicts: preflight.conflicts,
      unsupported_fact_promotions: preflight.unsupportedFactPromotions,
    },
    principles: {
      author_authority_is_not_evidence_strength: true,
      frameworks_are_contextual_decision_models: true,
      lane_b_links_are_reconciliation_pointers_only: true,
      lane_c_cases_are_not_universal_proof: true,
      lane_g_owns_detailed_customer_and_cro_methods: true,
      copyrighted_full_text_stored: false,
    },
    manifest_boundary: {
      canonical_artifact_count: canonicalFiles.length,
      included: "All nine required Lane E JSONL candidate artifacts.",
      excluded:
        "manifest.json is excluded from its own content hash to prevent a self-reference cycle; active files, reports, documentation, validators, and tests are governance or tooling rather than canonical framework records.",
    },
    approval: {
      state: "NEEDS_HUMAN_EXPERT_AND_RIGHTS_REVIEW",
      shared_release_updated: false,
      production_import_authorized: false,
    },
  };
  await writeFile(
    path.join(bundlePath, "manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8",
  );
  return validateBundle(bundlePath);
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (invokedPath === fileURLToPath(import.meta.url)) {
  const bundlePath = path.resolve(process.argv[2] ?? "data/marketing-core-v0.2-candidate/lane-e");
  const result = process.argv.includes("--write-manifest")
    ? await writeManifest(bundlePath)
    : await validateBundle(bundlePath);
  if (result.errors.length > 0) {
    console.error("Lane E validation failed:");
    for (const error of result.errors) console.error(`- ${error}`);
    process.exit(1);
  }
  console.log(
    `Lane E validation passed: ${JSON.stringify({ ...result.counts, conflicts: result.conflicts, unsupported_fact_promotions: result.unsupportedFactPromotions })}.`,
  );
}
