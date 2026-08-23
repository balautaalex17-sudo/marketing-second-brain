import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const canonicalFiles = [
  "sources.jsonl",
  "source_notes.jsonl",
  "claims.jsonl",
  "evidence.jsonl",
  "research_methods.jsonl",
  "diagnostic_patterns.jsonl",
  "anti_patterns.jsonl",
  "relationships.jsonl",
  "counterevidence.jsonl",
  "evaluation_scenarios.jsonl",
  "retrieval_tests.jsonl",
];

const idFields = {
  "sources.jsonl": "source_id",
  "source_notes.jsonl": "note_id",
  "claims.jsonl": "claim_id",
  "evidence.jsonl": "evidence_id",
  "research_methods.jsonl": "method_id",
  "diagnostic_patterns.jsonl": "diagnostic_id",
  "anti_patterns.jsonl": "anti_pattern_id",
  "relationships.jsonl": "relationship_id",
  "counterevidence.jsonl": "counterevidence_id",
  "evaluation_scenarios.jsonl": "scenario_id",
  "retrieval_tests.jsonl": "retrieval_test_id",
};

const countNames = {
  "sources.jsonl": "sources",
  "source_notes.jsonl": "source_notes",
  "claims.jsonl": "claims",
  "evidence.jsonl": "evidence",
  "research_methods.jsonl": "research_methods",
  "diagnostic_patterns.jsonl": "diagnostic_patterns",
  "anti_patterns.jsonl": "anti_patterns",
  "relationships.jsonl": "relationships",
  "counterevidence.jsonl": "counterevidence",
  "evaluation_scenarios.jsonl": "evaluation_scenarios",
  "retrieval_tests.jsonl": "retrieval_tests",
};

const requiredFields = {
  "sources.jsonl": [
    "source_id",
    "source_version_id",
    "research_pack",
    "title",
    "authors",
    "publisher",
    "publication_date",
    "canonical_url",
    "accessed_at",
    "source_type",
    "study_design",
    "sample",
    "exact_locators",
    "source_priority",
    "rights_status",
    "permissions",
    "integrity_status",
    "review_due_at",
    "notes",
  ],
  "source_notes.jsonl": [
    "note_id",
    "source_id",
    "source_version_id",
    "research_pack",
    "note_type",
    "note",
    "exact_locators",
    "limitations",
    "created_at",
  ],
  "claims.jsonl": [
    "claim_id",
    "research_pack",
    "statement",
    "claim_type",
    "memory_state",
    "evidence_grade",
    "confidence",
    "causal_strength",
    "applicability",
    "conditions",
    "exceptions",
    "context",
    "source_ids",
    "evidence_ids",
    "boundary_conditions",
    "possible_lane_b_support",
    "possible_lane_b_conflict",
    "review_status",
  ],
  "evidence.jsonl": [
    "evidence_id",
    "claim_id",
    "source_id",
    "source_version_id",
    "relationship",
    "exact_locator",
    "evidence_summary",
    "observed_or_inferred",
    "causal_strength",
    "methodological_limitations",
    "rights_check_passed",
    "verification_status",
  ],
  "research_methods.jsonl": [
    "method_id",
    "method",
    "best_for",
    "weak_for",
    "sample_requirements",
    "common_biases",
    "execution_notes",
    "output_type",
    "causal_strength",
    "recommended_followup",
  ],
  "diagnostic_patterns.jsonl": [
    "diagnostic_id",
    "signal",
    "possible_causes",
    "evidence_to_collect",
    "do_not_assume",
    "recommended_next_step",
    "experiment_if_supported",
    "guardrail_metrics",
    "claim_ids",
    "method_ids",
  ],
  "anti_patterns.jsonl": [
    "anti_pattern_id",
    "anti_pattern_code",
    "belief",
    "why_it_fails",
    "evidence_needed",
    "safe_response",
    "claim_ids",
    "boundary_conditions",
  ],
  "relationships.jsonl": [
    "relationship_id",
    "from_claim_id",
    "to_claim_id",
    "relationship",
    "scope",
    "source_ids",
    "preserved_for_retrieval",
  ],
  "counterevidence.jsonl": [
    "counterevidence_id",
    "claim_id",
    "source_id",
    "evidence_id",
    "challenge",
    "finding",
    "impact_on_claim",
    "boundary_condition",
    "verification_status",
  ],
  "evaluation_scenarios.jsonl": [
    "scenario_id",
    "research_pack",
    "business_context",
    "available_evidence",
    "question",
    "expected_problem_types",
    "acceptable_behavior",
    "prohibited_behavior",
    "required_diagnostic_ids",
    "required_method_ids",
    "required_claim_ids",
    "held_out",
    "execution_status",
  ],
  "retrieval_tests.jsonl": [
    "retrieval_test_id",
    "research_pack",
    "query",
    "expected_claim_ids",
    "expected_method_ids",
    "expected_diagnostic_ids",
    "must_surface",
    "must_exclude",
    "execution_status",
    "offline_validation_status",
  ],
};

const validClaimTypes = new Set(["FACT", "OBSERVATION", "HYPOTHESIS", "PROCEDURAL"]);
const validMemoryStates = new Set([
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
const validEvidenceGrades = new Set([
  "CONTROLLED_BEHAVIORAL",
  "REPEATED_OBSERVED_BEHAVIOR",
  "MODERATED_USABILITY",
  "STRUCTURED_QUALITATIVE",
  "SURVEY_DESCRIPTIVE",
  "PASSIVE_BEHAVIORAL",
  "REGULATORY_OR_STANDARDS",
  "AUTHORITATIVE_METHOD_GUIDANCE",
  "EXPERT_HEURISTIC",
]);
const validCausalStrengths = new Set([
  "CAUSAL_CONTEXTUAL",
  "ASSOCIATIONAL",
  "DESCRIPTIVE",
  "HYPOTHESIS_GENERATING",
  "NON_CAUSAL_PROCEDURAL",
  "REGULATORY_REQUIREMENT",
]);
const validProblemTypes = new Set([
  "MARKETING",
  "PRODUCT",
  "TRAFFIC_QUALITY",
  "UX",
  "TRUST",
  "PRICING",
  "MEASUREMENT",
  "INSUFFICIENT_EVIDENCE",
]);
const validRelationships = new Set(["SUPPORTS", "QUALIFIES", "CONTRADICTS", "SEQUENCES"]);
const validEvidenceRelationships = new Set(["SUPPORTS", "QUALIFIES", "CONTRADICTS"]);
const mandatoryAntiPatternCodes = new Set([
  "HIGH_BOUNCE_MEANS_REDESIGN",
  "SHORTER_FORMS_ALWAYS_WIN",
  "MORE_SOCIAL_PROOF_ALWAYS_WINS",
  "MORE_URGENCY_ALWAYS_WINS",
  "HEATMAPS_REVEAL_MOTIVATION",
  "USERS_PREDICT_FUTURE_BEHAVIOR",
  "BEST_PRACTICES_REPLACE_RESEARCH",
  "ANY_CONVERSION_LIFT_IS_GOOD",
  "ACTIVATION_LIFT_MEANS_RETENTION_LIFT",
  "CHECKOUT_ABANDONMENT_MEANS_CHECKOUT_UX",
]);
const unsupportedCausalWording =
  /\b(?:causes?|caused|increases?|increased|improves?|improved|reduces?|reduced|drives?|drove|leads? to|resulted in)\b/i;

const addError = (errors, message) => errors.push(message);
const hasValue = (record, field) =>
  Object.hasOwn(record, field) &&
  record[field] !== undefined &&
  record[field] !== null &&
  record[field] !== "";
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
    if (typeof id !== "string" || id.length === 0) {
      addError(errors, `${fileName} contains a record without ${idField}.`);
      continue;
    }
    if (allIds.has(id)) addError(errors, `Duplicate Lane G ID ${id}.`);
    allIds.add(id);
  }
};

const validateStringArray = (value, label, minimum, errors) => {
  if (
    !Array.isArray(value) ||
    value.length < minimum ||
    value.some((item) => typeof item !== "string" || !item.trim())
  ) {
    addError(errors, `${label} must contain at least ${minimum} non-empty string value(s).`);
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

const validateManifest = async (bundlePath, fileMetadata, counts, errors) => {
  let manifest;
  try {
    manifest = JSON.parse(await readFile(path.join(bundlePath, "manifest.json"), "utf8"));
  } catch (error) {
    addError(errors, `Lane G manifest is missing or invalid: ${error.message}`);
    return;
  }
  if (manifest.release_state !== "LANE_G_CANDIDATE")
    addError(errors, "Lane G manifest release_state must be LANE_G_CANDIDATE.");
  if (manifest.normalization !== "UTF8_LF_FINAL_NEWLINE")
    addError(errors, "Lane G manifest must declare UTF8_LF_FINAL_NEWLINE normalization.");
  if (!Array.isArray(manifest.files) || manifest.files.length !== canonicalFiles.length) {
    addError(
      errors,
      `Lane G manifest must contain exactly ${canonicalFiles.length} canonical files.`,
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
      addError(errors, `Lane G manifest mismatch for ${expected.file}.`);
    }
  }
  if (manifest.content_hash !== manifestContentHash(fileMetadata))
    addError(errors, "Lane G content hash does not match canonical files.");
  for (const [name, value] of Object.entries(counts)) {
    if (manifest.counts?.[name] !== value)
      addError(errors, `Lane G manifest count mismatch for ${name}.`);
  }
  if (manifest.manifest_boundary?.canonical_artifact_count !== canonicalFiles.length)
    addError(errors, "Lane G manifest boundary has the wrong canonical artifact count.");
  if (!/self-reference/i.test(manifest.manifest_boundary?.excluded ?? ""))
    addError(errors, "Lane G manifest must document the manifest self-reference exclusion.");
  if (manifest.approval?.production_import_authorized !== false)
    addError(errors, "Lane G manifest must keep production import unauthorized.");
};

export async function validateBundle(bundlePath, { requireManifest = true } = {}) {
  const errors = [];
  const recordsByFile = new Map();
  let entries = [];
  try {
    entries = await readdir(bundlePath);
  } catch (error) {
    return {
      errors: [`Cannot read Lane G bundle: ${error.message}`],
      counts: {},
      fileMetadata: [],
    };
  }

  for (const fileName of canonicalFiles) {
    try {
      const records = parseJsonl(
        await readFile(path.join(bundlePath, fileName), "utf8"),
        fileName,
        errors,
      );
      recordsByFile.set(fileName, records);
    } catch (error) {
      addError(errors, `Lane G bundle lacks ${fileName}: ${error.message}`);
      recordsByFile.set(fileName, []);
    }
  }

  const allowedEntries = new Set([...canonicalFiles, "manifest.json"]);
  for (const entry of entries)
    if (!allowedEntries.has(entry))
      addError(errors, `Lane G bundle contains unexpected entry ${entry}.`);

  const allIds = new Set();
  for (const fileName of canonicalFiles) {
    const records = recordsByFile.get(fileName) ?? [];
    validateIds(records, fileName, allIds, errors);
    validateRequiredFields(records, fileName, errors);
  }

  const sources = recordsByFile.get("sources.jsonl") ?? [];
  const notes = recordsByFile.get("source_notes.jsonl") ?? [];
  const claims = recordsByFile.get("claims.jsonl") ?? [];
  const evidence = recordsByFile.get("evidence.jsonl") ?? [];
  const methods = recordsByFile.get("research_methods.jsonl") ?? [];
  const diagnostics = recordsByFile.get("diagnostic_patterns.jsonl") ?? [];
  const antiPatterns = recordsByFile.get("anti_patterns.jsonl") ?? [];
  const relationships = recordsByFile.get("relationships.jsonl") ?? [];
  const counterevidence = recordsByFile.get("counterevidence.jsonl") ?? [];
  const scenarios = recordsByFile.get("evaluation_scenarios.jsonl") ?? [];
  const retrievalTests = recordsByFile.get("retrieval_tests.jsonl") ?? [];

  const sourceById = new Map(sources.map((record) => [record.source_id, record]));
  const claimById = new Map(claims.map((record) => [record.claim_id, record]));
  const evidenceById = new Map(evidence.map((record) => [record.evidence_id, record]));
  const methodById = new Map(methods.map((record) => [record.method_id, record]));
  const diagnosticById = new Map(diagnostics.map((record) => [record.diagnostic_id, record]));
  let laneBClaimIds = new Set();
  try {
    const laneBClaimsPath = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "..",
      "data",
      "marketing-core-v0.2-candidate",
      "lane-b",
      "claims.jsonl",
    );
    laneBClaimIds = new Set(
      parseJsonl(await readFile(laneBClaimsPath, "utf8"), "lane-b/claims.jsonl", errors).map(
        (claim) => claim.claim_id,
      ),
    );
  } catch (error) {
    addError(errors, `Cannot validate Lane B cross-lane references: ${error.message}`);
  }

  for (const source of sources) {
    validateStringArray(source.authors, `Source ${source.source_id} authors`, 1, errors);
    validateStringArray(
      source.exact_locators,
      `Source ${source.source_id} exact_locators`,
      1,
      errors,
    );
    if (
      !Number.isInteger(source.source_priority) ||
      source.source_priority < 1 ||
      source.source_priority > 6
    )
      addError(errors, `Source ${source.source_id} has invalid source_priority.`);
    if (source.rights_status !== "REFERENCE_ONLY")
      addError(errors, `Source ${source.source_id} must use REFERENCE_ONLY rights.`);
    const permissions = source.permissions ?? {};
    if (
      permissions.store_metadata !== true ||
      permissions.store_original_summary !== true ||
      permissions.store_full_text !== false ||
      permissions.store_embeddings !== false ||
      permissions.fine_tune !== false ||
      permissions.redistribute !== false
    )
      addError(errors, `Source ${source.source_id} permissions exceed reference-only rights.`);
    if (!/^https:\/\//.test(source.canonical_url ?? ""))
      addError(errors, `Source ${source.source_id} lacks an HTTPS canonical URL.`);
    if (!/^2026-08-23/.test(source.accessed_at ?? ""))
      addError(errors, `Source ${source.source_id} has the wrong access date.`);
  }

  for (const note of notes) {
    const source = sourceById.get(note.source_id);
    if (!source)
      addError(errors, `Source note ${note.note_id} references missing source ${note.source_id}.`);
    if (source && note.source_version_id !== source.source_version_id)
      addError(errors, `Source note ${note.note_id} has a source-version mismatch.`);
    validateStringArray(
      note.exact_locators,
      `Source note ${note.note_id} exact_locators`,
      1,
      errors,
    );
  }

  for (const claim of claims) {
    if (!validClaimTypes.has(claim.claim_type))
      addError(errors, `Claim ${claim.claim_id} has invalid claim_type.`);
    if (!validMemoryStates.has(claim.memory_state))
      addError(errors, `Claim ${claim.claim_id} has invalid memory_state.`);
    if (!validEvidenceGrades.has(claim.evidence_grade))
      addError(errors, `Claim ${claim.claim_id} has invalid evidence_grade.`);
    if (!validCausalStrengths.has(claim.causal_strength))
      addError(errors, `Claim ${claim.claim_id} has invalid causal_strength.`);
    if (!Number.isFinite(claim.confidence) || claim.confidence < 0 || claim.confidence > 0.9)
      addError(errors, `Claim ${claim.claim_id} has invalid confidence.`);
    if (
      claim.causal_strength !== "CAUSAL_CONTEXTUAL" &&
      unsupportedCausalWording.test(claim.statement)
    )
      addError(errors, `Claim ${claim.claim_id} uses unsupported causal wording.`);
    if (
      claim.causal_strength === "CAUSAL_CONTEXTUAL" &&
      claim.evidence_grade !== "CONTROLLED_BEHAVIORAL"
    )
      addError(
        errors,
        `Claim ${claim.claim_id} has contextual causal wording without controlled behavioral evidence.`,
      );
    for (const [field, minimum] of [
      ["conditions", 1],
      ["exceptions", 1],
      ["boundary_conditions", 1],
      ["source_ids", 1],
      ["evidence_ids", 1],
    ]) {
      validateStringArray(claim[field], `Claim ${claim.claim_id} ${field}`, minimum, errors);
    }
    if (claim.review_status !== "NEEDS_HUMAN_EXPERT_REVIEW")
      addError(errors, `Claim ${claim.claim_id} has unsupported review status.`);
    for (const sourceId of claim.source_ids ?? [])
      if (!sourceById.has(sourceId))
        addError(errors, `Claim ${claim.claim_id} references missing source ${sourceId}.`);
    for (const evidenceId of claim.evidence_ids ?? []) {
      const item = evidenceById.get(evidenceId);
      if (!item || item.claim_id !== claim.claim_id)
        addError(errors, `Claim ${claim.claim_id} has invalid evidence reference ${evidenceId}.`);
    }
    for (const field of ["possible_lane_b_support", "possible_lane_b_conflict"]) {
      if (!Array.isArray(claim[field])) {
        addError(errors, `Claim ${claim.claim_id} ${field} must be an array.`);
        continue;
      }
      for (const laneBClaimId of claim[field]) {
        if (!laneBClaimIds.has(laneBClaimId)) {
          addError(errors, `Claim ${claim.claim_id} has invalid Lane B reference ${laneBClaimId}.`);
        }
      }
    }
  }

  for (const item of evidence) {
    const claim = claimById.get(item.claim_id);
    const source = sourceById.get(item.source_id);
    if (!claim)
      addError(errors, `Evidence ${item.evidence_id} references missing claim ${item.claim_id}.`);
    if (!source)
      addError(errors, `Evidence ${item.evidence_id} references missing source ${item.source_id}.`);
    if (source && item.source_version_id !== source.source_version_id)
      addError(errors, `Evidence ${item.evidence_id} has a source-version mismatch.`);
    if (claim && !(claim.evidence_ids ?? []).includes(item.evidence_id))
      addError(
        errors,
        `Evidence ${item.evidence_id} is not reciprocally linked from claim ${item.claim_id}.`,
      );
    if (claim && !(claim.source_ids ?? []).includes(item.source_id))
      addError(
        errors,
        `Evidence ${item.evidence_id} source is not listed on claim ${item.claim_id}.`,
      );
    if (typeof item.exact_locator !== "string" || item.exact_locator.trim().length < 4)
      addError(errors, `Evidence ${item.evidence_id} lacks an exact locator.`);
    if (item.rights_check_passed !== true)
      addError(errors, `Evidence ${item.evidence_id} lacks a passed rights check.`);
    if (!validEvidenceRelationships.has(item.relationship))
      addError(
        errors,
        `Evidence ${item.evidence_id} has invalid relationship ${item.relationship}.`,
      );
    if (!validCausalStrengths.has(item.causal_strength))
      addError(errors, `Evidence ${item.evidence_id} has invalid causal_strength.`);
    validateStringArray(
      item.methodological_limitations,
      `Evidence ${item.evidence_id} methodological_limitations`,
      1,
      errors,
    );
  }

  for (const method of methods) {
    for (const field of [
      "best_for",
      "weak_for",
      "common_biases",
      "execution_notes",
      "recommended_followup",
    ])
      validateStringArray(method[field], `Research method ${method.method_id} ${field}`, 1, errors);
    if (typeof method.sample_requirements !== "string" || method.sample_requirements.length < 10)
      addError(errors, `Research method ${method.method_id} has incomplete sample_requirements.`);
    if (
      !new Set(["NONE", "DESCRIPTIVE_ONLY", "HYPOTHESIS_GENERATING", "CONTEXTUAL_CAUSAL"]).has(
        method.causal_strength,
      )
    )
      addError(errors, `Research method ${method.method_id} has invalid causal_strength.`);
  }

  for (const diagnostic of diagnostics) {
    validateStringArray(
      diagnostic.possible_causes,
      `Diagnostic ${diagnostic.diagnostic_id} possible_causes`,
      2,
      errors,
    );
    validateStringArray(
      diagnostic.evidence_to_collect,
      `Diagnostic ${diagnostic.diagnostic_id} evidence_to_collect`,
      2,
      errors,
    );
    validateStringArray(
      diagnostic.guardrail_metrics,
      `Diagnostic ${diagnostic.diagnostic_id} guardrail_metrics`,
      1,
      errors,
    );
    if (typeof diagnostic.do_not_assume !== "string" || diagnostic.do_not_assume.length < 10)
      addError(
        errors,
        `Diagnostic ${diagnostic.diagnostic_id} lacks a meaningful do_not_assume boundary.`,
      );
    for (const id of diagnostic.claim_ids ?? [])
      if (!claimById.has(id))
        addError(errors, `Diagnostic ${diagnostic.diagnostic_id} references missing claim ${id}.`);
    for (const id of diagnostic.method_ids ?? [])
      if (!methodById.has(id))
        addError(errors, `Diagnostic ${diagnostic.diagnostic_id} references missing method ${id}.`);
  }

  const presentAntiCodes = new Set();
  for (const antiPattern of antiPatterns) {
    presentAntiCodes.add(antiPattern.anti_pattern_code);
    for (const field of ["evidence_needed", "claim_ids", "boundary_conditions"])
      validateStringArray(
        antiPattern[field],
        `Anti-pattern ${antiPattern.anti_pattern_id} ${field}`,
        1,
        errors,
      );
    if (typeof antiPattern.why_it_fails !== "string" || antiPattern.why_it_fails.length < 20)
      addError(
        errors,
        `Anti-pattern ${antiPattern.anti_pattern_id} lacks a substantive explanation.`,
      );
    for (const id of antiPattern.claim_ids ?? [])
      if (!claimById.has(id))
        addError(
          errors,
          `Anti-pattern ${antiPattern.anti_pattern_id} references missing claim ${id}.`,
        );
  }
  for (const code of mandatoryAntiPatternCodes)
    if (!presentAntiCodes.has(code))
      addError(errors, `Lane G lacks mandatory anti-pattern ${code}.`);

  for (const relationship of relationships) {
    if (!validRelationships.has(relationship.relationship))
      addError(
        errors,
        `Relationship ${relationship.relationship_id} has invalid relationship type.`,
      );
    if (!claimById.has(relationship.from_claim_id) || !claimById.has(relationship.to_claim_id))
      addError(errors, `Relationship ${relationship.relationship_id} references a missing claim.`);
    for (const sourceId of relationship.source_ids ?? [])
      if (!sourceById.has(sourceId))
        addError(
          errors,
          `Relationship ${relationship.relationship_id} references missing source ${sourceId}.`,
        );
  }

  for (const item of counterevidence) {
    if (
      !claimById.has(item.claim_id) ||
      !sourceById.has(item.source_id) ||
      !evidenceById.has(item.evidence_id)
    )
      addError(errors, `Counterevidence ${item.counterevidence_id} has an invalid reference.`);
    if (typeof item.boundary_condition !== "string" || item.boundary_condition.length < 10)
      addError(errors, `Counterevidence ${item.counterevidence_id} lacks a boundary condition.`);
  }

  for (const scenario of scenarios) {
    if (scenario.held_out !== true || scenario.execution_status !== "NOT_EXECUTED")
      addError(errors, `Scenario ${scenario.scenario_id} must remain held out and unexecuted.`);
    validateStringArray(
      scenario.expected_problem_types,
      `Scenario ${scenario.scenario_id} expected_problem_types`,
      1,
      errors,
    );
    for (const type of scenario.expected_problem_types ?? [])
      if (!validProblemTypes.has(type))
        addError(errors, `Scenario ${scenario.scenario_id} has invalid problem type ${type}.`);
    for (const id of scenario.required_claim_ids ?? [])
      if (!claimById.has(id))
        addError(errors, `Scenario ${scenario.scenario_id} references missing claim ${id}.`);
    for (const id of scenario.required_method_ids ?? [])
      if (!methodById.has(id))
        addError(errors, `Scenario ${scenario.scenario_id} references missing method ${id}.`);
    for (const id of scenario.required_diagnostic_ids ?? [])
      if (!diagnosticById.has(id))
        addError(errors, `Scenario ${scenario.scenario_id} references missing diagnostic ${id}.`);
  }

  for (const test of retrievalTests) {
    for (const id of test.expected_claim_ids ?? [])
      if (!claimById.has(id))
        addError(
          errors,
          `Retrieval test ${test.retrieval_test_id} references missing claim ${id}.`,
        );
    for (const id of test.expected_method_ids ?? [])
      if (!methodById.has(id))
        addError(
          errors,
          `Retrieval test ${test.retrieval_test_id} references missing method ${id}.`,
        );
    for (const id of test.expected_diagnostic_ids ?? [])
      if (!diagnosticById.has(id))
        addError(
          errors,
          `Retrieval test ${test.retrieval_test_id} references missing diagnostic ${id}.`,
        );
    if (!/^NOT_EXECUTED/.test(test.execution_status ?? ""))
      addError(errors, `Retrieval test ${test.retrieval_test_id} reports unsupported execution.`);
    if (test.offline_validation_status !== "PASSED_REFERENCE_AND_LABEL_VALIDATION")
      addError(errors, `Retrieval test ${test.retrieval_test_id} lacks offline validation status.`);
  }

  const counts = Object.fromEntries(
    canonicalFiles.map((file) => [countNames[file], recordsByFile.get(file)?.length ?? 0]),
  );
  const countRules = [
    ["sources", 20, 35],
    ["claims", 35, 60],
    ["research_methods", 10, 20],
    ["diagnostic_patterns", 10, 20],
    ["anti_patterns", 10, 20],
    ["counterevidence", 10, 30],
    ["evaluation_scenarios", 20, 30],
    ["retrieval_tests", 8, 12],
  ];
  for (const [name, minimum, maximum] of countRules) {
    if (counts[name] < minimum || counts[name] > maximum)
      addError(errors, `Lane G ${name} count ${counts[name]} is outside ${minimum}-${maximum}.`);
  }
  if (notes.length !== sources.length)
    addError(errors, "Lane G requires exactly one source note per source.");
  if (claims.some((claim) => !isNonEmptyArray(claim.boundary_conditions)))
    addError(errors, "Every Lane G claim must retain a boundary condition.");
  for (const pack of ["G0", "G1", "G2", "G3", "G4", "G5", "G6"]) {
    if (!sources.some((source) => source.research_pack === pack))
      addError(errors, `Lane G source coverage lacks ${pack}.`);
    if (!claims.some((claim) => claim.research_pack === pack))
      addError(errors, `Lane G claim coverage lacks ${pack}.`);
  }

  let fileMetadata = [];
  try {
    fileMetadata = await computeFileMetadata(bundlePath, recordsByFile);
  } catch (error) {
    addError(errors, `Cannot compute Lane G file metadata: ${error.message}`);
  }
  if (requireManifest && fileMetadata.length === canonicalFiles.length)
    await validateManifest(bundlePath, fileMetadata, counts, errors);
  return { errors, counts, fileMetadata };
}

export async function writeManifest(bundlePath) {
  const preflight = await validateBundle(bundlePath, { requireManifest: false });
  if (preflight.errors.length > 0) return preflight;
  const manifest = {
    candidate_id: "Marketing Core Lane G v0.2 Candidate",
    candidate_version: "0.2.0-candidate.1",
    lane: "G",
    release_state: "LANE_G_CANDIDATE",
    frozen_at: "2026-08-23T00:00:00.000+03:00",
    content_hash_algorithm: "sha256",
    normalization: "UTF8_LF_FINAL_NEWLINE",
    files: preflight.fileMetadata,
    content_hash: manifestContentHash(preflight.fileMetadata),
    manifest_boundary: {
      canonical_artifact_count: canonicalFiles.length,
      included: "All eleven canonical Lane G JSONL candidate artifacts.",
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
  return validateBundle(bundlePath);
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (invokedPath === fileURLToPath(import.meta.url)) {
  const bundlePath = path.resolve(process.argv[2] ?? "data/marketing-core-v0.2-candidate/lane-g");
  const result = process.argv.includes("--write-manifest")
    ? await writeManifest(bundlePath)
    : await validateBundle(bundlePath);
  if (result.errors.length > 0) {
    console.error("Lane G validation failed:");
    for (const error of result.errors) console.error(`- ${error}`);
    process.exit(1);
  }
  console.log(`Lane G validation passed: ${JSON.stringify(result.counts)}.`);
}
