import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const canonicalFiles = [
  "sources.jsonl",
  "source_notes.jsonl",
  "practitioners.jsonl",
  "procedures.jsonl",
  "tacit_rules.jsonl",
  "relationships.jsonl",
  "anti_patterns.jsonl",
  "evaluation_scenarios.jsonl",
  "retrieval_tests.jsonl",
];

const idFields = {
  "sources.jsonl": "source_id",
  "source_notes.jsonl": "note_id",
  "practitioners.jsonl": "practitioner_id",
  "procedures.jsonl": "procedure_id",
  "tacit_rules.jsonl": "rule_id",
  "relationships.jsonl": "relationship_id",
  "anti_patterns.jsonl": "anti_pattern_id",
  "evaluation_scenarios.jsonl": "scenario_id",
  "retrieval_tests.jsonl": "retrieval_test_id",
};

const countNames = {
  "sources.jsonl": "sources",
  "source_notes.jsonl": "source_notes",
  "practitioners.jsonl": "practitioners",
  "procedures.jsonl": "procedures",
  "tacit_rules.jsonl": "tacit_rules",
  "relationships.jsonl": "relationships",
  "anti_patterns.jsonl": "anti_patterns",
  "evaluation_scenarios.jsonl": "evaluation_scenarios",
  "retrieval_tests.jsonl": "retrieval_tests",
};

const requiredFields = {
  "sources.jsonl": [
    "source_id",
    "source_version_id",
    "title",
    "authors",
    "publisher",
    "publication_date",
    "accessed_at",
    "source_type",
    "canonical_url",
    "exact_locators",
    "practitioner_ids",
    "domain_packs",
    "rights_status",
    "permissions",
    "evidence_role",
    "commercial_incentive",
    "limitations",
    "quality_considerations",
    "review_status",
  ],
  "source_notes.jsonl": [
    "note_id",
    "source_id",
    "source_version_id",
    "note_type",
    "note",
    "exact_locators",
    "procedural_tags",
    "limitations",
    "copyright_boundary",
    "created_at",
  ],
  "practitioners.jsonl": [
    "practitioner_id",
    "name",
    "organization",
    "domain",
    "experience_type",
    "markets",
    "business_models",
    "source_ids",
    "source_type",
    "commercial_incentive",
    "recency",
    "known_strengths",
    "known_biases",
    "rights_status",
    "evidence_hierarchy_grade",
    "evidence_assessment",
    "review_status",
  ],
  "procedures.jsonl": [
    "procedure_id",
    "name",
    "problem",
    "context",
    "inputs_required",
    "steps",
    "decision_points",
    "stop_conditions",
    "failure_modes",
    "recommended_metrics",
    "guardrail_metrics",
    "source_ids",
    "practitioner_ids",
    "possible_lane_b_support",
    "possible_lane_b_conflict",
    "possible_lane_c_examples",
    "possible_lane_e_framework",
    "possible_lane_g_support",
    "evidence_status",
    "memory_state",
    "review_status",
  ],
  "tacit_rules.jsonl": [
    "rule_id",
    "trigger",
    "operator_judgment",
    "why",
    "required_context",
    "signals",
    "counter_signals",
    "failure_modes",
    "evidence_status",
    "source_ids",
    "practitioner_ids",
    "memory_state",
    "review_status",
  ],
  "relationships.jsonl": [
    "relationship_id",
    "from_id",
    "to_id",
    "relationship_type",
    "scope",
    "applies_when",
    "source_ids",
    "preserve_disagreement",
    "review_status",
  ],
  "anti_patterns.jsonl": [
    "anti_pattern_id",
    "bad_behavior",
    "why_it_fails",
    "conditions",
    "better_operator_behavior",
    "source_ids",
    "review_status",
  ],
  "evaluation_scenarios.jsonl": [
    "scenario_id",
    "domain",
    "business_context",
    "available_evidence",
    "question",
    "expected_procedure_ids",
    "expected_rule_ids",
    "required_relationship_ids",
    "acceptable_diagnoses",
    "acceptable_actions",
    "dangerous_answers",
    "held_out",
    "execution_status",
  ],
  "retrieval_tests.jsonl": [
    "retrieval_test_id",
    "query",
    "expected_procedure_ids",
    "expected_rule_ids",
    "expected_relationship_ids",
    "must_surface",
    "must_exclude",
    "execution_status",
    "offline_validation_status",
  ],
};

const evidenceHierarchy = new Set([
  "REPLICATED_FIRST_PARTY_PROCEDURE",
  "MULTIPLE_QUALIFIED_EXPERTS_AGREE",
  "QUALIFIED_EXPERT_WITH_TRANSPARENT_CASES",
  "QUALIFIED_EXPERT_PROCEDURE",
  "PRACTITIONER_HEURISTIC",
  "ANECDOTE",
  "UNSOURCED_OPINION",
]);
const memoryStates = new Set([
  "HYPOTHESIS",
  "OBSERVATION",
  "LOCAL_LESSON",
  "REPLICATED_LESSON",
  "INDUSTRY_CANDIDATE",
  "REJECTED",
  "STALE",
]);
const relationshipTypes = new Set([
  "SUPPORTS",
  "CONTRADICTS",
  "QUALIFIES",
  "APPLIES_WHEN",
  "ALTERNATIVE_PROCEDURE",
]);
const qualityFields = [
  "documented_experience",
  "relevance_of_experience",
  "specificity",
  "repeatability",
  "evidence_transparency",
  "commercial_incentives",
  "survivorship_bias",
  "recency",
  "context_fit",
  "independent_corroboration",
];
const unsupportedFactPattern = /(?:\bFACT\b|PROVEN_BY_|UNIVERSAL_TRUTH|GUARANTEED_RESULT)/;

const hasValue = (record, field) =>
  Object.hasOwn(record, field) &&
  record[field] !== undefined &&
  record[field] !== null &&
  record[field] !== "";
const isString = (value) => typeof value === "string" && value.trim().length > 0;
const addError = (errors, message) => errors.push(message);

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

const requireStringArray = (value, label, minimum, errors) => {
  if (!Array.isArray(value) || value.length < minimum || value.some((item) => !isString(item)))
    addError(errors, `${label} must contain at least ${minimum} non-empty string value(s).`);
};

const validateRequired = (records, fileName, errors) => {
  for (const record of records) {
    const label = record[idFields[fileName]] ?? "record-without-id";
    for (const field of requiredFields[fileName] ?? [])
      if (!hasValue(record, field))
        addError(errors, `${fileName} ${label} lacks required field ${field}.`);
  }
};

const validateIds = (records, fileName, allIds, errors) => {
  for (const record of records) {
    const id = record[idFields[fileName]];
    if (!isString(id)) {
      addError(errors, `${fileName} contains a record without ${idFields[fileName]}.`);
      continue;
    }
    if (allIds.has(id)) addError(errors, `Duplicate Lane D ID ${id}.`);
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
const manifestContentHash = (metadata) =>
  sha256(`${metadata.map((entry) => `${entry.file}:${entry.sha256}`).join("\n")}\n`);

const loadLaneBClaimIds = async (errors) => {
  try {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
    const file = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-b", "claims.jsonl");
    return new Set(
      parseJsonl(await readFile(file, "utf8"), "lane-b/claims.jsonl", errors).map(
        (record) => record.claim_id,
      ),
    );
  } catch (error) {
    addError(errors, `Cannot validate Lane B references: ${error.message}`);
    return new Set();
  }
};

const validateCrossLane = (procedureRecord, laneBIds, errors) => {
  const checks = [
    ["possible_lane_b_support", /^LB-CLM-[A-Z0-9-]+$/, true],
    ["possible_lane_b_conflict", /^LB-CLM-[A-Z0-9-]+$/, true],
    ["possible_lane_c_examples", /^LC-CASE-\d{3}$/, false],
    ["possible_lane_e_framework", /^LE-FRM-\d{3}$/, false],
    ["possible_lane_g_support", /^LG-(?:CLM-[A-Z]\d-\d{3}|DIA-\d{3}|MTH-\d{3})$/, false],
  ];
  for (const [field, pattern, verifyLaneB] of checks) {
    if (!Array.isArray(procedureRecord[field])) {
      addError(errors, `Procedure ${procedureRecord.procedure_id} ${field} must be an array.`);
      continue;
    }
    for (const value of procedureRecord[field]) {
      if (!pattern.test(value))
        addError(
          errors,
          `Procedure ${procedureRecord.procedure_id} has invalid cross-lane reference format ${value}.`,
        );
      if (verifyLaneB && !laneBIds.has(value))
        addError(
          errors,
          `Procedure ${procedureRecord.procedure_id} has invalid Lane B reference ${value}.`,
        );
    }
  }
};

const validateManifest = async (
  bundlePath,
  metadata,
  counts,
  conflicts,
  unsupportedFacts,
  errors,
) => {
  let manifest;
  try {
    manifest = JSON.parse(await readFile(path.join(bundlePath, "manifest.json"), "utf8"));
  } catch (error) {
    addError(errors, `Lane D manifest is missing or invalid: ${error.message}`);
    return;
  }
  if (manifest.release_state !== "LANE_D_CANDIDATE")
    addError(errors, "Lane D manifest release_state must be LANE_D_CANDIDATE.");
  if (manifest.candidate_version !== "0.2.0-candidate.1")
    addError(errors, "Lane D manifest candidate_version must be 0.2.0-candidate.1.");
  if (manifest.normalization !== "UTF8_LF_FINAL_NEWLINE")
    addError(errors, "Lane D manifest must declare UTF8_LF_FINAL_NEWLINE normalization.");
  if (!Array.isArray(manifest.files) || manifest.files.length !== canonicalFiles.length)
    addError(
      errors,
      `Lane D manifest must contain exactly ${canonicalFiles.length} canonical files.`,
    );
  else
    for (let index = 0; index < canonicalFiles.length; index += 1) {
      const expected = metadata[index];
      const actual = manifest.files[index];
      if (
        actual?.file !== expected.file ||
        actual?.sha256 !== expected.sha256 ||
        actual?.records !== expected.records
      )
        addError(errors, `Lane D manifest mismatch for ${expected.file}.`);
    }
  if (manifest.content_hash !== manifestContentHash(metadata))
    addError(errors, "Lane D content hash does not match canonical files.");
  for (const [name, value] of Object.entries(counts))
    if (manifest.counts?.[name] !== value)
      addError(errors, `Lane D manifest count mismatch for ${name}.`);
  if (manifest.counts?.conflicts !== conflicts)
    addError(errors, "Lane D manifest conflict count mismatch.");
  if (manifest.counts?.unsupported_fact_promotions !== unsupportedFacts || unsupportedFacts !== 0)
    addError(errors, "Lane D manifest must record zero unsupported FACT promotions.");
  if (manifest.manifest_boundary?.canonical_artifact_count !== canonicalFiles.length)
    addError(errors, "Lane D manifest boundary has the wrong canonical artifact count.");
  if (!/self-reference/i.test(manifest.manifest_boundary?.excluded ?? ""))
    addError(errors, "Lane D manifest must document the manifest self-reference exclusion.");
  if (
    manifest.approval?.shared_release_updated !== false ||
    manifest.approval?.production_import_authorized !== false
  )
    addError(errors, "Lane D manifest must keep shared release and production import disabled.");
};

export async function validateBundle(bundlePath, { requireManifest = true } = {}) {
  const errors = [];
  const recordsByFile = new Map();
  let entries;
  try {
    entries = await readdir(bundlePath);
  } catch (error) {
    return {
      errors: [`Cannot read Lane D bundle: ${error.message}`],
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
      addError(errors, `Lane D bundle lacks ${fileName}: ${error.message}`);
      recordsByFile.set(fileName, []);
    }
  }
  const allowedEntries = new Set([...canonicalFiles, "manifest.json"]);
  for (const entry of entries)
    if (!allowedEntries.has(entry))
      addError(errors, `Lane D bundle contains unexpected entry ${entry}.`);

  const allIds = new Set();
  for (const fileName of canonicalFiles) {
    const records = recordsByFile.get(fileName) ?? [];
    validateIds(records, fileName, allIds, errors);
    validateRequired(records, fileName, errors);
  }

  const sources = recordsByFile.get("sources.jsonl") ?? [];
  const notes = recordsByFile.get("source_notes.jsonl") ?? [];
  const practitioners = recordsByFile.get("practitioners.jsonl") ?? [];
  const procedures = recordsByFile.get("procedures.jsonl") ?? [];
  const rules = recordsByFile.get("tacit_rules.jsonl") ?? [];
  const relationships = recordsByFile.get("relationships.jsonl") ?? [];
  const antiPatterns = recordsByFile.get("anti_patterns.jsonl") ?? [];
  const scenarios = recordsByFile.get("evaluation_scenarios.jsonl") ?? [];
  const retrievalTests = recordsByFile.get("retrieval_tests.jsonl") ?? [];

  const sourceById = new Map(sources.map((record) => [record.source_id, record]));
  const practitionerById = new Map(practitioners.map((record) => [record.practitioner_id, record]));
  const procedureById = new Map(procedures.map((record) => [record.procedure_id, record]));
  const ruleById = new Map(rules.map((record) => [record.rule_id, record]));
  const relationshipById = new Map(relationships.map((record) => [record.relationship_id, record]));
  const laneBIds = await loadLaneBClaimIds(errors);

  for (const item of sources) {
    requireStringArray(item.authors, `Source ${item.source_id} authors`, 1, errors);
    requireStringArray(item.exact_locators, `Source ${item.source_id} exact_locators`, 1, errors);
    requireStringArray(
      item.practitioner_ids,
      `Source ${item.source_id} practitioner_ids`,
      1,
      errors,
    );
    requireStringArray(item.domain_packs, `Source ${item.source_id} domain_packs`, 1, errors);
    requireStringArray(item.limitations, `Source ${item.source_id} limitations`, 1, errors);
    if (!/^https:\/\//.test(item.canonical_url ?? ""))
      addError(errors, `Source ${item.source_id} lacks an HTTPS canonical URL.`);
    if (!/^2026-08-23/.test(item.accessed_at ?? ""))
      addError(errors, `Source ${item.source_id} has the wrong access date.`);
    if (item.rights_status !== "REFERENCE_ONLY")
      addError(errors, `Source ${item.source_id} must use REFERENCE_ONLY rights.`);
    const p = item.permissions ?? {};
    if (
      p.store_metadata !== true ||
      p.store_original_notes !== true ||
      p.store_full_text !== false ||
      p.store_transcript !== false ||
      p.store_embeddings !== false ||
      p.fine_tune !== false ||
      p.redistribute !== false ||
      p.commercial_internal_use !== false
    )
      addError(errors, `Source ${item.source_id} permissions exceed reference-only rights.`);
    for (const field of qualityFields)
      if (!isString(item.quality_considerations?.[field]))
        addError(errors, `Source ${item.source_id} quality considerations lack ${field}.`);
    for (const id of item.practitioner_ids ?? [])
      if (!practitionerById.has(id))
        addError(errors, `Source ${item.source_id} references missing practitioner ${id}.`);
    if (/APPROVED|RELEASED/.test(item.review_status ?? ""))
      addError(errors, `Source ${item.source_id} has unsupported approval status.`);
  }

  const notedSources = new Set();
  for (const note of notes) {
    const sourceRecord = sourceById.get(note.source_id);
    if (!sourceRecord)
      addError(errors, `Source note ${note.note_id} references missing source ${note.source_id}.`);
    if (sourceRecord && note.source_version_id !== sourceRecord.source_version_id)
      addError(errors, `Source note ${note.note_id} has a source-version mismatch.`);
    if (notedSources.has(note.source_id))
      addError(errors, `Source ${note.source_id} has more than one Lane D source note.`);
    notedSources.add(note.source_id);
    requireStringArray(
      note.exact_locators,
      `Source note ${note.note_id} exact_locators`,
      1,
      errors,
    );
    requireStringArray(
      note.procedural_tags,
      `Source note ${note.note_id} procedural_tags`,
      1,
      errors,
    );
    if (
      !/original|no source body|no .*transcript|no .*course|no .*book/i.test(
        note.copyright_boundary ?? "",
      )
    )
      addError(errors, `Source note ${note.note_id} lacks a clear copyright boundary.`);
  }
  if (notes.length !== sources.length)
    addError(errors, "Lane D requires exactly one source note per source.");

  for (const item of practitioners) {
    for (const [field, minimum] of [
      ["domain", 1],
      ["markets", 1],
      ["business_models", 1],
      ["source_ids", 1],
      ["known_strengths", 1],
      ["known_biases", 1],
    ])
      requireStringArray(
        item[field],
        `Practitioner ${item.practitioner_id} ${field}`,
        minimum,
        errors,
      );
    if (item.rights_status !== "REFERENCE_ONLY")
      addError(errors, `Practitioner ${item.practitioner_id} must use REFERENCE_ONLY rights.`);
    if (!evidenceHierarchy.has(item.evidence_hierarchy_grade))
      addError(
        errors,
        `Practitioner ${item.practitioner_id} has invalid evidence hierarchy grade.`,
      );
    for (const field of qualityFields)
      if (!isString(item.evidence_assessment?.[field]))
        addError(
          errors,
          `Practitioner ${item.practitioner_id} evidence assessment lacks ${field}.`,
        );
    if (/fame|followers|popularity/i.test(JSON.stringify(item)))
      addError(errors, `Practitioner ${item.practitioner_id} includes a prohibited fame signal.`);
    for (const sourceId of item.source_ids ?? []) {
      const sourceRecord = sourceById.get(sourceId);
      if (!sourceRecord)
        addError(
          errors,
          `Practitioner ${item.practitioner_id} references missing source ${sourceId}.`,
        );
      else if (!(sourceRecord.practitioner_ids ?? []).includes(item.practitioner_id))
        addError(
          errors,
          `Practitioner ${item.practitioner_id} and source ${sourceId} are not reciprocally linked.`,
        );
    }
  }

  let unsupportedFacts = 0;
  for (const item of procedures) {
    for (const [field, minimum] of [
      ["inputs_required", 3],
      ["steps", 3],
      ["decision_points", 2],
      ["stop_conditions", 2],
      ["failure_modes", 2],
      ["recommended_metrics", 1],
      ["guardrail_metrics", 1],
      ["source_ids", 1],
      ["practitioner_ids", 1],
    ])
      requireStringArray(item[field], `Procedure ${item.procedure_id} ${field}`, minimum, errors);
    requireStringArray(
      item.context?.applies_when,
      `Procedure ${item.procedure_id} context.applies_when`,
      1,
      errors,
    );
    requireStringArray(
      item.context?.do_not_apply_when,
      `Procedure ${item.procedure_id} context.do_not_apply_when`,
      1,
      errors,
    );
    if (!evidenceHierarchy.has(item.evidence_status))
      addError(errors, `Procedure ${item.procedure_id} has invalid evidence status.`);
    if (!memoryStates.has(item.memory_state) || item.memory_state === "FACT")
      addError(errors, `Procedure ${item.procedure_id} has invalid memory state.`);
    if (unsupportedFactPattern.test(`${item.evidence_status} ${item.memory_state}`))
      unsupportedFacts += 1;
    for (const sourceId of item.source_ids ?? []) {
      const sourceRecord = sourceById.get(sourceId);
      if (!sourceRecord)
        addError(errors, `Procedure ${item.procedure_id} references missing source ${sourceId}.`);
      else
        for (const practitionerId of sourceRecord.practitioner_ids ?? [])
          if (!(item.practitioner_ids ?? []).includes(practitionerId))
            addError(
              errors,
              `Procedure ${item.procedure_id} source ${sourceId} is missing linked practitioner ${practitionerId}.`,
            );
    }
    for (const id of item.practitioner_ids ?? []) {
      const practitionerRecord = practitionerById.get(id);
      if (!practitionerRecord)
        addError(errors, `Procedure ${item.procedure_id} references missing practitioner ${id}.`);
      else if (
        !(item.source_ids ?? []).some((sourceId) =>
          (practitionerRecord.source_ids ?? []).includes(sourceId),
        )
      )
        addError(
          errors,
          `Procedure ${item.procedure_id} practitioner ${id} has no linked source.`,
        );
    }
    if (
      item.evidence_status === "MULTIPLE_QUALIFIED_EXPERTS_AGREE" &&
      new Set(item.practitioner_ids ?? []).size < 2
    )
      addError(
        errors,
        `Procedure ${item.procedure_id} multiple-experts status requires at least two practitioner groups.`,
      );
    validateCrossLane(item, laneBIds, errors);
    if (/APPROVED|RELEASED/.test(item.review_status ?? ""))
      addError(errors, `Procedure ${item.procedure_id} has unsupported approval status.`);
  }

  for (const item of rules) {
    for (const [field, minimum] of [
      ["required_context", 1],
      ["signals", 1],
      ["counter_signals", 1],
      ["failure_modes", 1],
      ["source_ids", 1],
      ["practitioner_ids", 1],
    ])
      requireStringArray(item[field], `Tacit rule ${item.rule_id} ${field}`, minimum, errors);
    if (!evidenceHierarchy.has(item.evidence_status))
      addError(errors, `Tacit rule ${item.rule_id} has invalid evidence status.`);
    if (!memoryStates.has(item.memory_state) || item.memory_state === "FACT")
      addError(errors, `Tacit rule ${item.rule_id} has invalid memory state.`);
    if (unsupportedFactPattern.test(`${item.evidence_status} ${item.memory_state}`))
      unsupportedFacts += 1;
    for (const sourceId of item.source_ids ?? []) {
      const sourceRecord = sourceById.get(sourceId);
      if (!sourceRecord)
        addError(errors, `Tacit rule ${item.rule_id} references missing source ${sourceId}.`);
      else
        for (const practitionerId of sourceRecord.practitioner_ids ?? [])
          if (!(item.practitioner_ids ?? []).includes(practitionerId))
            addError(
              errors,
              `Tacit rule ${item.rule_id} source ${sourceId} is missing linked practitioner ${practitionerId}.`,
            );
    }
    for (const id of item.practitioner_ids ?? []) {
      const practitionerRecord = practitionerById.get(id);
      if (!practitionerRecord)
        addError(errors, `Tacit rule ${item.rule_id} references missing practitioner ${id}.`);
      else if (
        !(item.source_ids ?? []).some((sourceId) =>
          (practitionerRecord.source_ids ?? []).includes(sourceId),
        )
      )
        addError(
          errors,
          `Tacit rule ${item.rule_id} practitioner ${id} has no linked source.`,
        );
    }
    if (
      item.evidence_status === "MULTIPLE_QUALIFIED_EXPERTS_AGREE" &&
      new Set(item.practitioner_ids ?? []).size < 2
    )
      addError(
        errors,
        `Tacit rule ${item.rule_id} multiple-experts status requires at least two practitioner groups.`,
      );
  }

  const relationshipEndpointIds = new Set([...procedureById.keys(), ...ruleById.keys()]);
  for (const item of relationships) {
    if (!relationshipTypes.has(item.relationship_type))
      addError(errors, `Relationship ${item.relationship_id} has invalid relationship type.`);
    if (!relationshipEndpointIds.has(item.from_id) || !relationshipEndpointIds.has(item.to_id))
      addError(errors, `Relationship ${item.relationship_id} references a missing endpoint.`);
    if (item.relationship_type === "SUPPORTS" && item.preserve_disagreement !== false)
      addError(errors, `Supporting relationship ${item.relationship_id} cannot claim a disagreement.`);
    if (item.relationship_type !== "SUPPORTS" && item.preserve_disagreement !== true)
      addError(errors, `Relationship ${item.relationship_id} must preserve disagreement.`);
    requireStringArray(
      item.applies_when,
      `Relationship ${item.relationship_id} applies_when`,
      1,
      errors,
    );
    requireStringArray(
      item.source_ids,
      `Relationship ${item.relationship_id} source_ids`,
      1,
      errors,
    );
    for (const sourceId of item.source_ids ?? [])
      if (!sourceById.has(sourceId))
        addError(
          errors,
          `Relationship ${item.relationship_id} references missing source ${sourceId}.`,
        );
  }

  for (const item of antiPatterns) {
    requireStringArray(
      item.conditions,
      `Anti-pattern ${item.anti_pattern_id} conditions`,
      1,
      errors,
    );
    requireStringArray(
      item.source_ids,
      `Anti-pattern ${item.anti_pattern_id} source_ids`,
      1,
      errors,
    );
    if (!isString(item.why_it_fails) || item.why_it_fails.length < 20)
      addError(
        errors,
        `Anti-pattern ${item.anti_pattern_id} lacks a substantive failure explanation.`,
      );
    if (!isString(item.better_operator_behavior) || item.better_operator_behavior.length < 20)
      addError(errors, `Anti-pattern ${item.anti_pattern_id} lacks better operator behavior.`);
    for (const sourceId of item.source_ids ?? [])
      if (!sourceById.has(sourceId))
        addError(
          errors,
          `Anti-pattern ${item.anti_pattern_id} references missing source ${sourceId}.`,
        );
  }

  for (const item of scenarios) {
    if (item.held_out !== true || item.execution_status !== "NOT_EXECUTED")
      addError(errors, `Scenario ${item.scenario_id} must remain held out and unexecuted.`);
    for (const [field, minimum] of [
      ["available_evidence", 1],
      ["expected_procedure_ids", 1],
      ["acceptable_diagnoses", 1],
      ["acceptable_actions", 1],
      ["dangerous_answers", 1],
    ])
      requireStringArray(item[field], `Scenario ${item.scenario_id} ${field}`, minimum, errors);
    for (const id of item.expected_procedure_ids ?? [])
      if (!procedureById.has(id))
        addError(errors, `Scenario ${item.scenario_id} references missing procedure ${id}.`);
    for (const id of item.expected_rule_ids ?? [])
      if (!ruleById.has(id))
        addError(errors, `Scenario ${item.scenario_id} references missing rule ${id}.`);
    for (const id of item.required_relationship_ids ?? [])
      if (!relationshipById.has(id))
        addError(errors, `Scenario ${item.scenario_id} references missing relationship ${id}.`);
  }

  for (const item of retrievalTests) {
    for (const [field, minimum] of [
      ["expected_procedure_ids", 1],
      ["must_surface", 1],
      ["must_exclude", 1],
    ])
      requireStringArray(
        item[field],
        `Retrieval test ${item.retrieval_test_id} ${field}`,
        minimum,
        errors,
      );
    for (const id of item.expected_procedure_ids ?? [])
      if (!procedureById.has(id))
        addError(
          errors,
          `Retrieval test ${item.retrieval_test_id} references missing procedure ${id}.`,
        );
    for (const id of item.expected_rule_ids ?? [])
      if (!ruleById.has(id))
        addError(errors, `Retrieval test ${item.retrieval_test_id} references missing rule ${id}.`);
    for (const id of item.expected_relationship_ids ?? [])
      if (!relationshipById.has(id))
        addError(
          errors,
          `Retrieval test ${item.retrieval_test_id} references missing relationship ${id}.`,
        );
    if (!/^NOT_EXECUTED/.test(item.execution_status ?? ""))
      addError(errors, `Retrieval test ${item.retrieval_test_id} reports unsupported execution.`);
    if (item.offline_validation_status !== "PASSED_REFERENCE_AND_LABEL_VALIDATION")
      addError(errors, `Retrieval test ${item.retrieval_test_id} lacks offline validation status.`);
  }

  const counts = Object.fromEntries(
    canonicalFiles.map((file) => [countNames[file], recordsByFile.get(file)?.length ?? 0]),
  );
  for (const [name, min, max] of [
    ["practitioners", 8, 15],
    ["sources", 25, 40],
    ["procedures", 30, 50],
    ["tacit_rules", 15, 25],
    ["anti_patterns", 12, 18],
    ["relationships", 15, 30],
    ["evaluation_scenarios", 20, 30],
    ["retrieval_tests", 8, 12],
  ])
    if (counts[name] < min || counts[name] > max)
      addError(errors, `Lane D ${name} count ${counts[name]} is outside ${min}-${max}.`);
  const conflicts = relationships.filter((record) => record.preserve_disagreement === true).length;
  if (conflicts < 15)
    addError(
      errors,
      `Lane D requires at least 15 explicit disagreements or qualifications; found ${conflicts}.`,
    );
  if (unsupportedFacts > 0)
    addError(errors, `Lane D contains ${unsupportedFacts} unsupported FACT promotion(s).`);

  let fileMetadata = [];
  try {
    fileMetadata = await computeFileMetadata(bundlePath, recordsByFile);
  } catch (error) {
    addError(errors, `Cannot compute Lane D file metadata: ${error.message}`);
  }
  if (requireManifest && fileMetadata.length === canonicalFiles.length)
    await validateManifest(bundlePath, fileMetadata, counts, conflicts, unsupportedFacts, errors);
  return {
    errors,
    counts: { ...counts, conflicts, unsupported_fact_promotions: unsupportedFacts },
    fileMetadata,
  };
}

export async function writeManifest(bundlePath) {
  const preflight = await validateBundle(bundlePath, { requireManifest: false });
  if (preflight.errors.length > 0) return preflight;
  const manifest = {
    candidate_id: "Marketing Core Lane D v0.2 Candidate",
    candidate_version: "0.2.0-candidate.1",
    lane: "D",
    release_state: "LANE_D_CANDIDATE",
    frozen_at: "2026-08-23T00:00:00.000+03:00",
    content_hash_algorithm: "sha256",
    normalization: "UTF8_LF_FINAL_NEWLINE",
    methodology: {
      default_knowledge_classes: ["PROCEDURAL", "HEURISTIC", "HYPOTHESIS", "EXPERT_OBSERVATION"],
      authority_is_not_evidence: true,
      evidence_hierarchy: [...evidenceHierarchy],
    },
    rights_boundary: {
      rights_status: "REFERENCE_ONLY",
      stored: ["metadata", "original procedural notes"],
      prohibited: [
        "source full text",
        "transcripts",
        "embeddings",
        "fine-tuning",
        "redistribution",
        "commercial source reuse",
      ],
    },
    files: preflight.fileMetadata,
    content_hash: manifestContentHash(preflight.fileMetadata),
    manifest_boundary: {
      canonical_artifact_count: canonicalFiles.length,
      included: "All nine canonical Lane D JSONL candidate artifacts.",
      excluded:
        "manifest.json is excluded from its own content hash to prevent a self-reference cycle; active, report, documentation, builder, and validator files are governance or reproducibility records.",
    },
    counts: preflight.counts,
    approval: {
      state: "NEEDS_HUMAN_EXPERT_REVIEW",
      rights_legal_review: "REQUIRED_BEFORE_ANY_USE_BEYOND_REFERENCE_ONLY",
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
  const positionalArguments = process.argv
    .slice(2)
    .filter((argument) => !argument.startsWith("--"));
  const bundlePath = path.resolve(
    positionalArguments[0] ?? "data/marketing-core-v0.2-candidate/lane-d",
  );
  const result = process.argv.includes("--write-manifest")
    ? await writeManifest(bundlePath)
    : await validateBundle(bundlePath);
  if (result.errors.length > 0) {
    console.error("Lane D validation failed:");
    for (const error of result.errors) console.error(`- ${error}`);
    process.exit(1);
  }
  console.log(`Lane D validation passed: ${JSON.stringify(result.counts)}.`);
}
