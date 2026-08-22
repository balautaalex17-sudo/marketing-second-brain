import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const canonicalFiles = [
  "sources.jsonl",
  "source_notes.jsonl",
  "claims.jsonl",
  "evidence.jsonl",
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
  "relationships.jsonl": "relationship_id",
  "counterevidence.jsonl": "counterevidence_id",
  "evaluation_scenarios.jsonl": "scenario_id",
  "retrieval_tests.jsonl": "retrieval_test_id",
};

const requiredFields = {
  "sources.jsonl": [
    "source_id",
    "source_version_id",
    "research_pack",
    "title",
    "authors",
    "journal_or_publisher",
    "publication_date",
    "doi",
    "canonical_url",
    "accessed_at",
    "source_type",
    "peer_review_status",
    "study_design",
    "sample",
    "market_or_population",
    "correction_status",
    "retraction_status",
    "exact_locators",
    "rights_status",
    "permissions",
    "workflow_state",
    "review_due_at",
    "notes",
  ],
  "claims.jsonl": [
    "claim_id",
    "research_pack",
    "statement",
    "claim_type",
    "causal_strength",
    "memory_type",
    "memory_state",
    "evidence_grade",
    "confidence",
    "confidence_ceiling",
    "confidence_rationale",
    "applicability",
    "conditions",
    "exceptions",
    "effect_direction",
    "effect_size",
    "uncertainty",
    "supporting_evidence_ids",
    "contradicting_claim_ids",
    "boundary_condition_ids",
    "valid_from",
    "expires_at",
    "review_status",
  ],
  "evidence.jsonl": [
    "evidence_id",
    "claim_id",
    "source_id",
    "source_version_id",
    "relationship",
    "exact_locator",
    "study_design",
    "sample",
    "reported_result",
    "effect_size",
    "uncertainty",
    "methodological_limitations",
    "rights_check_passed",
    "verification_status",
  ],
};

const gradeCeilings = new Map([
  ["A1_SYNTHESIZED_CAUSAL", 0.9],
  ["A2_REPLICATED_FIELD", 0.88],
  ["A2_REPLICATED_FIELD_EXPERIMENT", 0.85],
  ["B1_STRONG_FIELD_EXPERIMENT", 0.8],
  ["B1_STRONG_CONTROLLED_EXPERIMENT", 0.8],
  ["B2_STRONG_QUASI_EXPERIMENT", 0.7],
  ["C1_LONGITUDINAL", 0.6],
  ["C1_LONGITUDINAL_OBSERVATIONAL", 0.6],
  ["C2_OBSERVATIONAL", 0.45],
  ["D1_SURVEY", 0.35],
  ["E1_CONCEPTUAL_OPINION", 0.25],
  ["U_INSUFFICIENT", 0.2],
]);

const evidenceRelationships = new Set([
  "SUPPORTS",
  "CONTRADICTS",
  "QUALIFIES",
  "REPLICATES",
  "FAILS_TO_REPLICATE",
  "SUPERSEDES",
]);

const relationshipTypes = new Set([
  "SUPPORTS",
  "CONTRADICTS",
  "QUALIFIES",
  "REPLICATES",
  "FAILS_TO_REPLICATE",
  "SUPERSEDES",
  "BOUNDARY_CONDITION",
]);

const causalStrengths = new Set([
  "NON_CAUSAL_METHODOLOGY",
  "CAUSAL_CONTEXTUAL",
  "CAUSAL_ESTIMATE_ASSUMPTION_BOUND",
  "CAUSAL_REPLICATED",
  "ASSOCIATIONAL",
  "DESCRIPTIVE",
  "INSUFFICIENT_EVIDENCE",
]);

const nonCausalOverstatement = /\b(?:causes?|caused|causing|led to|resulted in)\b/i;
const doiPattern = /^10\.\d{4,9}\/\S+$/i;

const hasValue = (record, field) =>
  Object.hasOwn(record, field) && record[field] !== undefined && record[field] !== "";

const addError = (errors, message) => {
  errors.push(message);
};

export const normalizeText = (text) => {
  const lf = text.replace(/\r\n?/g, "\n");
  return lf.endsWith("\n") ? lf : `${lf}\n`;
};

export const sha256 = (text) => createHash("sha256").update(text, "utf8").digest("hex");

const parseJsonl = (text, fileName, errors) => {
  const lines = normalizeText(text)
    .split("\n")
    .filter((line) => line.trim() !== "");
  return lines.flatMap((line, index) => {
    try {
      return [JSON.parse(line)];
    } catch (error) {
      addError(errors, `${fileName}:${index + 1} is not valid JSON: ${error.message}`);
      return [];
    }
  });
};

const validateRequiredFields = (records, fileName, errors) => {
  const fields = requiredFields[fileName] ?? [];
  for (const record of records) {
    const label = record[idFields[fileName]] ?? "record-without-id";
    for (const field of fields) {
      if (!hasValue(record, field)) {
        addError(errors, `${fileName} ${label} lacks required field ${field}.`);
      }
    }
  }
};

const validateIds = (records, fileName, allIds, errors) => {
  const idField = idFields[fileName];
  const local = new Set();
  for (const record of records) {
    const id = record[idField];
    if (typeof id !== "string" || id.length === 0) {
      addError(errors, `${fileName} contains a record without ${idField}.`);
      continue;
    }
    if (local.has(id) || allIds.has(id)) {
      addError(errors, `Duplicate Lane B ID ${id}.`);
    }
    local.add(id);
    allIds.add(id);
  }
};

const validateEffectSize = (effect, label, errors) => {
  if (effect === null) return;
  if (typeof effect !== "object" || Array.isArray(effect)) {
    addError(errors, `${label} effect_size must be an object or null.`);
    return;
  }
  const numericValue = Number.isFinite(effect.value);
  const numericValues =
    Array.isArray(effect.values) &&
    effect.values.length > 0 &&
    effect.values.every((value) => Number.isFinite(value));
  if (!numericValue && !numericValues) {
    addError(errors, `${label} effect_size lacks a finite value or values array.`);
  }
  if (typeof effect.unit !== "string" || effect.unit.length === 0) {
    addError(errors, `${label} effect_size lacks a unit.`);
  }
  if (typeof effect.metric !== "string" || effect.metric.length === 0) {
    addError(errors, `${label} effect_size lacks a metric.`);
  }
};

const effectNumbers = (effect) =>
  effect?.values ?? (Number.isFinite(effect?.value) ? [effect.value] : []);

const validateManifest = async (bundlePath, fileMetadata, counts, errors) => {
  const manifestPath = path.join(bundlePath, "manifest.json");
  let manifest;
  try {
    manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  } catch (error) {
    addError(errors, `Lane B manifest is missing or invalid: ${error.message}`);
    return;
  }

  if (manifest.release_state !== "LANE_B_CANDIDATE") {
    addError(errors, "Lane B manifest release_state must be LANE_B_CANDIDATE.");
  }
  if (manifest.normalization !== "UTF8_LF_FINAL_NEWLINE") {
    addError(errors, "Lane B manifest must declare UTF8_LF_FINAL_NEWLINE normalization.");
  }
  if (!Array.isArray(manifest.files) || manifest.files.length !== canonicalFiles.length) {
    addError(
      errors,
      `Lane B manifest must contain exactly ${canonicalFiles.length} canonical files.`,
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
      addError(errors, `Lane B manifest mismatch for ${expected.file}.`);
    }
  }

  const expectedHash = sha256(
    fileMetadata.map((entry) => `${entry.file}:${entry.sha256}`).join("\n") + "\n",
  );
  if (manifest.content_hash !== expectedHash) {
    addError(errors, "Lane B content hash does not match the canonical files.");
  }
  for (const [name, value] of Object.entries(counts)) {
    if (manifest.counts?.[name] !== value) {
      addError(errors, `Lane B manifest count mismatch for ${name}.`);
    }
  }
  if (manifest.manifest_boundary?.canonical_artifact_count !== canonicalFiles.length) {
    addError(errors, "Lane B manifest boundary has the wrong canonical artifact count.");
  }
  if (!/self-reference/i.test(manifest.manifest_boundary?.excluded ?? "")) {
    addError(
      errors,
      "Lane B manifest boundary must document the manifest self-reference exclusion.",
    );
  }
};

export async function validateBundle(bundlePath, { requireManifest = true } = {}) {
  const errors = [];
  const recordsByFile = new Map();
  const fileMetadata = [];

  let directoryEntries = [];
  try {
    directoryEntries = await readdir(bundlePath);
  } catch (error) {
    return { errors: [`Cannot read Lane B bundle: ${error.message}`] };
  }

  for (const fileName of canonicalFiles) {
    let text;
    try {
      text = await readFile(path.join(bundlePath, fileName), "utf8");
    } catch (error) {
      addError(errors, `Lane B bundle lacks ${fileName}: ${error.message}`);
      recordsByFile.set(fileName, []);
      continue;
    }
    const records = parseJsonl(text, fileName, errors);
    recordsByFile.set(fileName, records);
    fileMetadata.push({
      file: fileName,
      sha256: sha256(normalizeText(text)),
      records: records.length,
    });
  }

  const allowedEntries = new Set([...canonicalFiles, "manifest.json"]);
  for (const entry of directoryEntries) {
    if (!allowedEntries.has(entry)) {
      addError(errors, `Lane B bundle contains unexpected entry ${entry}.`);
    }
  }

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
  const relationships = recordsByFile.get("relationships.jsonl") ?? [];
  const counterevidence = recordsByFile.get("counterevidence.jsonl") ?? [];
  const scenarios = recordsByFile.get("evaluation_scenarios.jsonl") ?? [];
  const retrievalTests = recordsByFile.get("retrieval_tests.jsonl") ?? [];

  const sourceById = new Map(sources.map((source) => [source.source_id, source]));
  const claimById = new Map(claims.map((claim) => [claim.claim_id, claim]));
  const evidenceById = new Map(evidence.map((item) => [item.evidence_id, item]));
  const relationshipById = new Map(
    relationships.map((relationship) => [relationship.relationship_id, relationship]),
  );

  for (const source of sources) {
    if (source.doi !== null && !doiPattern.test(source.doi)) {
      addError(errors, `Source ${source.source_id} has invalid DOI formatting.`);
    }
    if (!Array.isArray(source.exact_locators) || source.exact_locators.length === 0) {
      addError(errors, `Source ${source.source_id} lacks an exact locator.`);
    }
    if (!source.correction_status || !source.retraction_status) {
      addError(errors, `Source ${source.source_id} lacks correction or retraction status.`);
    }
    if (
      !/2026-08-22/.test(
        `${source.correction_status} ${source.retraction_status} ${source.accessed_at} ${source.notes}`,
      )
    ) {
      addError(errors, `Source ${source.source_id} lacks the integrity-check date.`);
    }
    if (!["REFERENCE_ONLY", "OPEN_ACCESS_REFERENCE_ONLY"].includes(source.rights_status)) {
      addError(errors, `Source ${source.source_id} has unsupported rights status.`);
    }
    const permissions = source.permissions ?? {};
    if (
      permissions.store_metadata !== true ||
      permissions.store_original_summary !== true ||
      permissions.store_full_text !== false ||
      permissions.create_embeddings !== false ||
      permissions.fine_tune !== false ||
      permissions.redistribute !== false
    ) {
      addError(
        errors,
        `Source ${source.source_id} permissions exceed Lane B reference-only rights.`,
      );
    }
  }

  for (const note of notes) {
    const source = sourceById.get(note.source_id);
    if (!source)
      addError(errors, `Source note ${note.note_id} references missing source ${note.source_id}.`);
    if (source && note.source_version_id !== source.source_version_id) {
      addError(errors, `Source note ${note.note_id} has a source-version mismatch.`);
    }
    if (!Array.isArray(note.exact_locators) || note.exact_locators.length === 0) {
      addError(errors, `Source note ${note.note_id} lacks an exact locator.`);
    }
  }

  for (const claim of claims) {
    if (!causalStrengths.has(claim.causal_strength)) {
      addError(errors, `Claim ${claim.claim_id} has invalid causal_strength.`);
    }
    const gradeCeiling = gradeCeilings.get(claim.evidence_grade);
    if (gradeCeiling === undefined) {
      addError(errors, `Claim ${claim.claim_id} has unknown evidence grade.`);
    } else if (
      !Number.isFinite(claim.confidence) ||
      !Number.isFinite(claim.confidence_ceiling) ||
      claim.confidence < 0 ||
      claim.confidence > claim.confidence_ceiling ||
      claim.confidence_ceiling > gradeCeiling
    ) {
      addError(errors, `Claim ${claim.claim_id} exceeds its valid confidence ceiling.`);
    }
    if (
      ["ASSOCIATIONAL", "DESCRIPTIVE", "INSUFFICIENT_EVIDENCE"].includes(claim.causal_strength) &&
      nonCausalOverstatement.test(claim.statement) &&
      !/\b(?:cannot|does not|do not|not)\b.{0,80}\b(?:causes?|caused|causing)\b/i.test(
        claim.statement,
      )
    ) {
      addError(errors, `Claim ${claim.claim_id} overstates causality in its statement.`);
    }
    if (claim.causal_strength === "CAUSAL_REPLICATED" && !claim.evidence_grade.startsWith("A")) {
      addError(
        errors,
        `Claim ${claim.claim_id} labels causality as replicated without A-grade evidence.`,
      );
    }
    if (claim.causal_strength === "ASSOCIATIONAL" && !/^C|^D|^E|^U/.test(claim.evidence_grade)) {
      addError(
        errors,
        `Claim ${claim.claim_id} uses an associational label with a causal evidence grade.`,
      );
    }
    if (
      claim.review_status !== "NEEDS_HUMAN_EXPERT_REVIEW" ||
      ["APPROVED", "PRODUCTION", "RELEASED"].includes(claim.memory_state)
    ) {
      addError(errors, `Claim ${claim.claim_id} has unsupported approval state.`);
    }
    if (
      !Array.isArray(claim.supporting_evidence_ids) ||
      claim.supporting_evidence_ids.length === 0
    ) {
      addError(errors, `Claim ${claim.claim_id} lacks supporting evidence.`);
    }
    for (const id of claim.supporting_evidence_ids ?? []) {
      const item = evidenceById.get(id);
      if (!item || item.claim_id !== claim.claim_id) {
        addError(errors, `Claim ${claim.claim_id} has invalid evidence reference ${id}.`);
      }
    }
    for (const id of claim.contradicting_claim_ids ?? []) {
      if (!claimById.has(id))
        addError(errors, `Claim ${claim.claim_id} references missing claim ${id}.`);
    }
    for (const id of claim.boundary_condition_ids ?? []) {
      if (!relationshipById.has(id)) {
        addError(errors, `Claim ${claim.claim_id} references missing relationship ${id}.`);
      }
    }
    validateEffectSize(claim.effect_size, `Claim ${claim.claim_id}`, errors);
  }

  for (const item of evidence) {
    const claim = claimById.get(item.claim_id);
    const source = sourceById.get(item.source_id);
    if (!claim)
      addError(errors, `Evidence ${item.evidence_id} references missing claim ${item.claim_id}.`);
    if (!source)
      addError(errors, `Evidence ${item.evidence_id} references missing source ${item.source_id}.`);
    if (source && item.source_version_id !== source.source_version_id) {
      addError(errors, `Evidence ${item.evidence_id} has a source-version mismatch.`);
    }
    if (!evidenceRelationships.has(item.relationship)) {
      addError(
        errors,
        `Evidence ${item.evidence_id} has invalid relationship ${item.relationship}.`,
      );
    }
    if (typeof item.exact_locator !== "string" || item.exact_locator.length === 0) {
      addError(errors, `Evidence ${item.evidence_id} lacks an exact locator.`);
    }
    if (item.rights_check_passed !== true) {
      addError(errors, `Evidence ${item.evidence_id} lacks a passed rights check.`);
    }
    validateEffectSize(item.effect_size, `Evidence ${item.evidence_id}`, errors);
    if (claim?.effect_size && item.effect_size) {
      if (
        claim.effect_size.unit !== item.effect_size.unit ||
        JSON.stringify(effectNumbers(claim.effect_size)) !==
          JSON.stringify(effectNumbers(item.effect_size))
      ) {
        addError(
          errors,
          `Evidence ${item.evidence_id} has effect-size or unit mismatch with its claim.`,
        );
      }
    }
  }

  for (const relationship of relationships) {
    if (!relationshipTypes.has(relationship.relationship)) {
      addError(errors, `Relationship ${relationship.relationship_id} has an invalid type.`);
    }
    if (!claimById.has(relationship.from_claim_id) || !claimById.has(relationship.to_claim_id)) {
      addError(errors, `Relationship ${relationship.relationship_id} references a missing claim.`);
    }
    if (!Array.isArray(relationship.evidence_ids) || relationship.evidence_ids.length === 0) {
      addError(errors, `Relationship ${relationship.relationship_id} lacks evidence.`);
    }
    for (const id of relationship.evidence_ids ?? []) {
      if (!evidenceById.has(id)) {
        addError(
          errors,
          `Relationship ${relationship.relationship_id} references missing evidence ${id}.`,
        );
      }
    }
  }

  for (const item of counterevidence) {
    if (
      !claimById.has(item.claim_id) ||
      !sourceById.has(item.source_id) ||
      !evidenceById.has(item.evidence_id)
    ) {
      addError(errors, `Counterevidence ${item.counterevidence_id} has an invalid reference.`);
    }
    if (!Array.isArray(item.search_scope) || item.search_scope.length === 0) {
      addError(errors, `Counterevidence ${item.counterevidence_id} lacks search scope.`);
    }
    if (!Array.isArray(item.search_queries) || item.search_queries.length === 0) {
      addError(errors, `Counterevidence ${item.counterevidence_id} lacks a traceable query.`);
    }
  }

  const counterSources = new Set(counterevidence.map((item) => item.source_id));
  for (const claim of claims) {
    const highImpact =
      claim.confidence >= 0.7 &&
      claim.effect_size !== null &&
      ["CAUSAL_CONTEXTUAL", "CAUSAL_REPLICATED", "CAUSAL_ESTIMATE_ASSUMPTION_BOUND"].includes(
        claim.causal_strength,
      );
    if (!highImpact) continue;
    const sourcesForClaim = (claim.supporting_evidence_ids ?? [])
      .map((id) => evidenceById.get(id)?.source_id)
      .filter(Boolean);
    if (!sourcesForClaim.some((sourceId) => counterSources.has(sourceId))) {
      addError(errors, `High-impact claim ${claim.claim_id} lacks counterevidence coverage.`);
    }
  }

  for (const scenario of scenarios) {
    for (const id of scenario.required_claim_ids ?? []) {
      if (!claimById.has(id))
        addError(errors, `Scenario ${scenario.scenario_id} references missing claim ${id}.`);
    }
    for (const id of scenario.required_relationship_ids ?? []) {
      if (!relationshipById.has(id)) {
        addError(errors, `Scenario ${scenario.scenario_id} references missing relationship ${id}.`);
      }
    }
    if (scenario.held_out !== true || scenario.execution_status !== "NOT_EXECUTED") {
      addError(errors, `Scenario ${scenario.scenario_id} must remain held out and unexecuted.`);
    }
  }

  for (const test of retrievalTests) {
    for (const id of test.expected_claim_ids ?? []) {
      if (!claimById.has(id))
        addError(
          errors,
          `Retrieval test ${test.retrieval_test_id} references missing claim ${id}.`,
        );
    }
    for (const id of test.expected_relationship_ids ?? []) {
      if (!relationshipById.has(id)) {
        addError(
          errors,
          `Retrieval test ${test.retrieval_test_id} references missing relationship ${id}.`,
        );
      }
    }
    if (!/^NOT_EXECUTED/.test(test.execution_status ?? "")) {
      addError(errors, `Retrieval test ${test.retrieval_test_id} reports unsupported execution.`);
    }
  }

  const counts = {
    sources: sources.length,
    source_notes: notes.length,
    claims: claims.length,
    evidence: evidence.length,
    relationships: relationships.length,
    contradictions: relationships.filter((item) => item.relationship === "CONTRADICTS").length,
    counterevidence: counterevidence.length,
    evaluation_scenarios: scenarios.length,
    retrieval_tests: retrievalTests.length,
  };

  if (requireManifest) await validateManifest(bundlePath, fileMetadata, counts, errors);
  return { errors, counts, fileMetadata };
}

const isMain =
  process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (isMain) {
  const defaultBundle = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../data/marketing-core-v0.2-candidate/lane-b",
  );
  const args = process.argv.slice(2);
  const requireManifest = !args.includes("--skip-manifest");
  const positional = args.find((argument) => !argument.startsWith("--"));
  const bundlePath = path.resolve(positional ?? defaultBundle);
  const result = await validateBundle(bundlePath, { requireManifest });
  if (result.errors.length > 0) {
    console.error(`Lane B validation failed with ${result.errors.length} error(s):`);
    for (const error of result.errors) console.error(`- ${error}`);
    process.exitCode = 1;
  } else {
    console.log(
      `Lane B validation passed: ${result.counts.sources} sources, ${result.counts.claims} claims, ${result.counts.evidence} evidence records.`,
    );
  }
}
