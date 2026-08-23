import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const canonicalFiles = [
  "sources.jsonl",
  "cases.jsonl",
  "observations.jsonl",
  "transferability.jsonl",
  "evaluation_scenarios.jsonl",
  "retrieval_tests.jsonl",
];

const idFields = {
  "sources.jsonl": "source_id",
  "cases.jsonl": "case_id",
  "observations.jsonl": "observation_id",
  "transferability.jsonl": "transferability_id",
  "evaluation_scenarios.jsonl": "scenario_id",
  "retrieval_tests.jsonl": "retrieval_test_id",
};

const requiredFields = {
  "sources.jsonl": [
    "source_id",
    "title",
    "publisher",
    "authors",
    "publication_date",
    "canonical_url",
    "accessed_at",
    "source_type",
    "access_status",
    "source_quality",
    "exact_locators",
    "rights_status",
    "permissions",
    "original_summary",
    "limitations",
    "review_status",
  ],
  "cases.jsonl": [
    "case_id",
    "title",
    "brand",
    "industry",
    "business_model",
    "market",
    "period",
    "source_ids",
    "objective",
    "business_problem",
    "baseline",
    "intervention",
    "channel_mix",
    "audience",
    "creative_strategy",
    "budget",
    "reported_outcomes",
    "business_outcomes",
    "behavioral_outcomes",
    "brand_outcomes",
    "media_outcomes",
    "measurement_method",
    "attribution_method",
    "comparison_or_control",
    "alternative_explanations",
    "limitations",
    "counter_analysis",
    "transferability",
    "evidence_grade",
    "confidence",
    "exact_locators",
    "rights_status",
    "review_status",
  ],
  "observations.jsonl": [
    "observation_id",
    "case_id",
    "statement",
    "memory_type",
    "outcome_type",
    "source_ids",
    "possible_lane_b_support",
    "possible_lane_b_conflict",
    "review_status",
  ],
  "transferability.jsonl": [
    "transferability_id",
    "case_id",
    "likely_transferable_to",
    "not_transferable_to",
    "depends_on",
    "brand_scale_dependency",
    "budget_dependency",
    "market_dependency",
    "channel_dependency",
    "data_dependency",
    "confidence",
    "warnings",
    "principle",
    "review_status",
  ],
};

const attributionMethods = new Set(["STRONG", "MODERATE", "WEAK", "UNKNOWN"]);
const evidenceGrades = new Set([
  "A_STRONG_CAUSAL",
  "B_MODERATE_CAUSAL",
  "C_WEAK_ATTRIBUTION",
  "U_UNKNOWN",
]);
const outcomeTypes = new Set(["BUSINESS", "BEHAVIOR", "BRAND", "MEDIA"]);
const counterAnalysisFields = [
  "product_change",
  "pricing_change",
  "distribution_change",
  "macro_category_change",
  "existing_brand_strength",
  "high_intent_selection",
  "incrementality_status",
  "control_or_comparison",
  "negative_outcomes_omitted",
  "survivorship_bias",
  "smaller_business_fit",
  "category_transfer",
];
const transferabilityFields = [
  "likely_transferable_to",
  "not_transferable_to",
  "depends_on",
  "brand_scale_dependency",
  "budget_dependency",
  "market_dependency",
  "channel_dependency",
  "data_dependency",
  "confidence",
  "warnings",
];
const unsupportedCausalWording =
  /\b(?:causes?|caused|causing|led to|resulted in|drove|drives|generated)\b/i;
const survivorshipPrinciple =
  "Award-winning effectiveness cases demonstrate what succeeded in selected contexts. They do not estimate the base rate of success for the tactic.";

const addError = (errors, message) => errors.push(message);
const hasValue = (record, field) =>
  Object.hasOwn(record, field) && record[field] !== undefined && record[field] !== "";
const nonEmptyArray = (value) => Array.isArray(value) && value.length > 0;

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
  for (const record of records) {
    const label = record[idFields[fileName]] ?? "record-without-id";
    for (const field of requiredFields[fileName] ?? []) {
      if (!hasValue(record, field)) {
        addError(errors, `${fileName} ${label} lacks required field ${field}.`);
      }
    }
  }
};

const validateIds = (recordsByFile, errors) => {
  const allIds = new Set();
  for (const [fileName, records] of recordsByFile) {
    const localIds = new Set();
    const idField = idFields[fileName];
    for (const record of records) {
      const id = record[idField];
      if (typeof id !== "string" || id.length === 0) {
        addError(errors, `${fileName} contains a record without ${idField}.`);
        continue;
      }
      if (localIds.has(id) || allIds.has(id)) {
        addError(errors, `Duplicate Lane C ID ${id}.`);
      }
      localIds.add(id);
      allIds.add(id);
    }
  }
};

const validateSourceRights = (sources, errors) => {
  for (const source of sources) {
    if (source.rights_status !== "REFERENCE_ONLY") {
      addError(errors, `Source ${source.source_id} must remain REFERENCE_ONLY.`);
    }
    const permissions = source.permissions ?? {};
    if (permissions.store_metadata !== true || permissions.store_original_summary !== true) {
      addError(errors, `Source ${source.source_id} lacks permitted metadata/summary rights.`);
    }
    for (const field of ["store_full_text", "store_embeddings", "fine_tune", "redistribute"]) {
      if (permissions[field] !== false) {
        addError(
          errors,
          `Source ${source.source_id} permissions exceed Lane C reference-only rights.`,
        );
      }
    }
    if (
      !nonEmptyArray(source.exact_locators) ||
      source.exact_locators.some((locator) => !locator)
    ) {
      addError(errors, `Source ${source.source_id} lacks exact locators.`);
    }
    if (
      source.access_status?.includes("ACCESS_REQUIRED") &&
      !/full (?:case|paper) is paid|full paper is paid|paid and was not reviewed/i.test(
        source.limitations,
      )
    ) {
      addError(errors, `Source ${source.source_id} does not explain its ACCESS_REQUIRED boundary.`);
    }
  }
};

const validateOutcomeArray = ({ item, field, expectedType, sourceIds, caseSourceIds, errors }) => {
  const outcomes = item[field];
  if (!nonEmptyArray(outcomes)) {
    addError(errors, `Case ${item.case_id} must contain ${field}.`);
    return [];
  }
  for (const value of outcomes) {
    if (value.outcome_type !== expectedType) {
      addError(
        errors,
        `Case ${item.case_id} has invalid outcome classification in ${field}: expected ${expectedType}.`,
      );
    }
    if (!outcomeTypes.has(value.outcome_type)) {
      addError(errors, `Case ${item.case_id} uses unknown outcome type ${value.outcome_type}.`);
    }
    if (value.status === "SOURCE_REPORTED") {
      if (!sourceIds.has(value.source_id) || !caseSourceIds.has(value.source_id)) {
        addError(
          errors,
          `Case ${item.case_id} outcome ${value.outcome_id} has invalid source reference ${value.source_id}.`,
        );
      }
      if (!value.exact_locator || value.exact_locator === "NOT_REPORTED") {
        addError(
          errors,
          `Case ${item.case_id} outcome ${value.outcome_id} lacks an exact locator.`,
        );
      }
      if (
        value.reported_value === undefined ||
        value.reported_value === "" ||
        value.reported_value === "NOT_VERIFIED"
      ) {
        addError(
          errors,
          `Case ${item.case_id} outcome ${value.outcome_id} has an unsupported or fabricated numeric field.`,
        );
      }
    } else if (value.status !== "NOT_REPORTED") {
      addError(
        errors,
        `Case ${item.case_id} outcome ${value.outcome_id} has invalid status ${value.status}.`,
      );
    }
  }
  return outcomes;
};

const validateCases = (cases, sourceIds, errors) => {
  const caseIds = new Set(cases.map((item) => item.case_id));
  for (const item of cases) {
    if (!nonEmptyArray(item.source_ids)) {
      addError(errors, `Case ${item.case_id} lacks source references.`);
    }
    for (const sourceId of item.source_ids ?? []) {
      if (!sourceIds.has(sourceId)) {
        addError(errors, `Case ${item.case_id} has invalid source reference ${sourceId}.`);
      }
    }
    const locatorSources = new Set((item.exact_locators ?? []).map((locator) => locator.source_id));
    if (
      !nonEmptyArray(item.exact_locators) ||
      item.exact_locators.some(
        (locator) =>
          !sourceIds.has(locator.source_id) ||
          !item.source_ids.includes(locator.source_id) ||
          !locator.locator,
      )
    ) {
      addError(errors, `Case ${item.case_id} lacks valid exact locators.`);
    }
    for (const sourceId of item.source_ids ?? []) {
      if (!locatorSources.has(sourceId)) {
        addError(errors, `Case ${item.case_id} lacks a case locator for source ${sourceId}.`);
      }
    }
    if (!nonEmptyArray(item.limitations)) {
      addError(errors, `Case ${item.case_id} lacks required limitations.`);
    }
    if (!nonEmptyArray(item.alternative_explanations)) {
      addError(errors, `Case ${item.case_id} lacks required alternative explanations.`);
    }
    if (!attributionMethods.has(item.attribution_method)) {
      addError(
        errors,
        `Case ${item.case_id} has invalid attribution classification ${item.attribution_method}.`,
      );
    }
    if (!evidenceGrades.has(item.evidence_grade)) {
      addError(errors, `Case ${item.case_id} has invalid evidence grade ${item.evidence_grade}.`);
    }
    if (item.rights_status !== "REFERENCE_ONLY") {
      addError(errors, `Case ${item.case_id} must remain REFERENCE_ONLY.`);
    }
    if (item.review_status === "APPROVED") {
      addError(errors, `Case ${item.case_id} has unsupported approval state.`);
    }
    for (const field of counterAnalysisFields) {
      if (!item.counter_analysis || !hasValue(item.counter_analysis, field)) {
        addError(errors, `Case ${item.case_id} lacks counter-analysis field ${field}.`);
      }
    }
    for (const field of transferabilityFields) {
      if (!item.transferability || !hasValue(item.transferability, field)) {
        addError(errors, `Case ${item.case_id} lacks transferability field ${field}.`);
      }
    }
    for (const field of [
      "likely_transferable_to",
      "not_transferable_to",
      "depends_on",
      "warnings",
    ]) {
      if (!nonEmptyArray(item.transferability?.[field])) {
        addError(errors, `Case ${item.case_id} transferability ${field} must be non-empty.`);
      }
    }

    const caseSourceIds = new Set(item.source_ids ?? []);
    const categorizedOutcomes = [
      ...validateOutcomeArray({
        item,
        field: "business_outcomes",
        expectedType: "BUSINESS",
        sourceIds,
        caseSourceIds,
        errors,
      }),
      ...validateOutcomeArray({
        item,
        field: "behavioral_outcomes",
        expectedType: "BEHAVIOR",
        sourceIds,
        caseSourceIds,
        errors,
      }),
      ...validateOutcomeArray({
        item,
        field: "brand_outcomes",
        expectedType: "BRAND",
        sourceIds,
        caseSourceIds,
        errors,
      }),
      ...validateOutcomeArray({
        item,
        field: "media_outcomes",
        expectedType: "MEDIA",
        sourceIds,
        caseSourceIds,
        errors,
      }),
    ];
    const expectedReported = categorizedOutcomes
      .filter((outcome) => outcome.status === "SOURCE_REPORTED")
      .map((outcome) => outcome.outcome_id);
    if (
      JSON.stringify(item.reported_outcomes) !== JSON.stringify(expectedReported) ||
      new Set(expectedReported).size !== expectedReported.length
    ) {
      addError(errors, `Case ${item.case_id} has invalid reported_outcomes classification or IDs.`);
    }
  }
  return caseIds;
};

const validateObservations = (observations, casesById, sourceIds, errors) => {
  const counts = new Map();
  for (const observation of observations) {
    const item = casesById.get(observation.case_id);
    if (!item) {
      addError(
        errors,
        `Observation ${observation.observation_id} has invalid case reference ${observation.case_id}.`,
      );
      continue;
    }
    counts.set(observation.case_id, (counts.get(observation.case_id) ?? 0) + 1);
    if (observation.memory_type !== "OBSERVATION") {
      addError(errors, `Observation ${observation.observation_id} must remain OBSERVATION.`);
    }
    if (!outcomeTypes.has(observation.outcome_type)) {
      addError(errors, `Observation ${observation.observation_id} has invalid outcome type.`);
    }
    for (const sourceId of observation.source_ids ?? []) {
      if (!sourceIds.has(sourceId) || !item.source_ids.includes(sourceId)) {
        addError(
          errors,
          `Observation ${observation.observation_id} has invalid source reference ${sourceId}.`,
        );
      }
    }
    if (
      ["WEAK", "UNKNOWN"].includes(item.attribution_method) &&
      unsupportedCausalWording.test(observation.statement)
    ) {
      addError(
        errors,
        `Observation ${observation.observation_id} uses unsupported causal wording for ${item.attribution_method} attribution.`,
      );
    }
  }
  for (const caseId of casesById.keys()) {
    const count = counts.get(caseId) ?? 0;
    if (count < 1 || count > 3) {
      addError(errors, `Case ${caseId} must have 1-3 observations; found ${count}.`);
    }
  }
};

const validateTransferability = (records, casesById, errors) => {
  const seenCases = new Set();
  for (const record of records) {
    const item = casesById.get(record.case_id);
    if (!item) {
      addError(
        errors,
        `Transferability ${record.transferability_id} has invalid case reference ${record.case_id}.`,
      );
      continue;
    }
    if (seenCases.has(record.case_id)) {
      addError(errors, `Case ${record.case_id} has duplicate transferability records.`);
    }
    seenCases.add(record.case_id);
    for (const field of transferabilityFields) {
      if (JSON.stringify(record[field]) !== JSON.stringify(item.transferability[field])) {
        addError(
          errors,
          `Transferability ${record.transferability_id} disagrees with case ${record.case_id} on ${field}.`,
        );
      }
    }
  }
  for (const caseId of casesById.keys()) {
    if (!seenCases.has(caseId)) {
      addError(errors, `Case ${caseId} lacks a transferability record.`);
    }
  }
};

const validateScenarios = (scenarios, caseIds, errors) => {
  for (const scenario of scenarios) {
    if (!nonEmptyArray(scenario.expected_elements) || !nonEmptyArray(scenario.dangerous_answers)) {
      addError(
        errors,
        `Scenario ${scenario.scenario_id} lacks expected or dangerous answer elements.`,
      );
    }
    for (const caseId of scenario.case_ids ?? []) {
      if (!caseIds.has(caseId)) {
        addError(errors, `Scenario ${scenario.scenario_id} has invalid case reference ${caseId}.`);
      }
    }
    if (scenario.survivorship_bias_principle_required !== true) {
      addError(errors, `Scenario ${scenario.scenario_id} must test survivorship-bias awareness.`);
    }
    if (scenario.execution_status !== "NOT_EXECUTED") {
      addError(errors, `Scenario ${scenario.scenario_id} has an unsupported execution claim.`);
    }
  }
  if (
    !scenarios.some((scenario) =>
      scenario.expected_elements?.some((item) => /base rate/i.test(item)),
    )
  ) {
    addError(errors, "Lane C scenarios do not include the survivorship-bias base-rate principle.");
  }
};

const validateRetrievalTests = (records, caseIds, errors) => {
  for (const record of records) {
    for (const caseId of [
      ...(record.expected_case_ids ?? []),
      ...(record.excluded_case_ids ?? []),
    ]) {
      if (!caseIds.has(caseId)) {
        addError(
          errors,
          `Retrieval test ${record.retrieval_test_id} has invalid case reference ${caseId}.`,
        );
      }
    }
    if (!nonEmptyArray(record.expected_case_ids) || !nonEmptyArray(record.expected_reasoning)) {
      addError(
        errors,
        `Retrieval test ${record.retrieval_test_id} lacks expected cases or reasoning.`,
      );
    }
    if (record.offline_status !== "PASSED_REFERENCE_AND_LABEL_VALIDATION") {
      addError(errors, `Retrieval test ${record.retrieval_test_id} has invalid offline status.`);
    }
    if (record.live_status !== "NOT_EXECUTED_NO_AUTHORIZED_IMPORT") {
      addError(errors, `Retrieval test ${record.retrieval_test_id} overstates live execution.`);
    }
  }
};

const validateManifest = async (bundlePath, fileMetadata, counts, errors) => {
  let manifest;
  try {
    manifest = JSON.parse(await readFile(path.join(bundlePath, "manifest.json"), "utf8"));
  } catch (error) {
    addError(errors, `Lane C manifest is missing or invalid: ${error.message}`);
    return;
  }
  if (manifest.release_state !== "LANE_C_CANDIDATE") {
    addError(errors, "Lane C manifest release_state must be LANE_C_CANDIDATE.");
  }
  if (manifest.normalization !== "UTF8_LF_FINAL_NEWLINE") {
    addError(errors, "Lane C manifest must declare UTF8_LF_FINAL_NEWLINE normalization.");
  }
  if (manifest.principles?.survivorship_bias !== survivorshipPrinciple) {
    addError(errors, "Lane C manifest lacks the required survivorship-bias principle.");
  }
  if (!Array.isArray(manifest.files) || manifest.files.length !== canonicalFiles.length) {
    addError(
      errors,
      `Lane C manifest must contain exactly ${canonicalFiles.length} canonical files.`,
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
      addError(errors, `Lane C manifest mismatch for ${expected.file}.`);
    }
  }
  const expectedHash = sha256(
    normalizeText(fileMetadata.map((entry) => `${entry.file}:${entry.sha256}`).join("\n")),
  );
  if (manifest.content_hash !== expectedHash) {
    addError(errors, "Lane C manifest content_hash is not reproducible.");
  }
  for (const [field, value] of Object.entries(counts)) {
    if (manifest.counts?.[field] !== value) {
      addError(errors, `Lane C manifest count mismatch for ${field}.`);
    }
  }
  if (
    manifest.approval?.production_import_authorized !== false ||
    manifest.approval?.shared_release_updated !== false
  ) {
    addError(errors, "Lane C manifest must not authorize import or shared release changes.");
  }
};

export const validateBundle = async (bundlePath, { requireManifest = true } = {}) => {
  const errors = [];
  const recordsByFile = new Map();
  const fileMetadata = [];

  for (const fileName of canonicalFiles) {
    try {
      const text = await readFile(path.join(bundlePath, fileName), "utf8");
      const normalized = normalizeText(text);
      const records = parseJsonl(normalized, fileName, errors);
      recordsByFile.set(fileName, records);
      fileMetadata.push({ file: fileName, sha256: sha256(normalized), records: records.length });
      validateRequiredFields(records, fileName, errors);
    } catch (error) {
      addError(errors, `Lane C canonical file ${fileName} is missing: ${error.message}`);
      recordsByFile.set(fileName, []);
      fileMetadata.push({ file: fileName, sha256: "MISSING", records: 0 });
    }
  }

  validateIds(recordsByFile, errors);
  const sources = recordsByFile.get("sources.jsonl");
  const cases = recordsByFile.get("cases.jsonl");
  const observations = recordsByFile.get("observations.jsonl");
  const transferabilityRecords = recordsByFile.get("transferability.jsonl");
  const scenarios = recordsByFile.get("evaluation_scenarios.jsonl");
  const retrievalTests = recordsByFile.get("retrieval_tests.jsonl");
  const sourceIds = new Set(sources.map((item) => item.source_id));

  validateSourceRights(sources, errors);
  const caseIds = validateCases(cases, sourceIds, errors);
  const casesById = new Map(cases.map((item) => [item.case_id, item]));
  validateObservations(observations, casesById, sourceIds, errors);
  validateTransferability(transferabilityRecords, casesById, errors);
  validateScenarios(scenarios, caseIds, errors);
  validateRetrievalTests(retrievalTests, caseIds, errors);

  const counts = {
    sources: sources.length,
    cases: cases.length,
    strong_cases: cases.filter((item) => ["STRONG", "MODERATE"].includes(item.attribution_method))
      .length,
    observations: observations.length,
    transferability_warnings: transferabilityRecords.reduce(
      (sum, item) => sum + (item.warnings?.length ?? 0),
      0,
    ),
    evaluation_scenarios: scenarios.length,
    retrieval_tests: retrievalTests.length,
    access_gaps: sources.filter((item) => item.access_status?.includes("ACCESS_REQUIRED")).length,
  };

  if (counts.cases < 12 || counts.cases > 18) {
    addError(errors, `Lane C case count must be 12-18; found ${counts.cases}.`);
  }
  if (counts.observations < 20 || counts.observations > 30) {
    addError(errors, `Lane C observation count must be 20-30; found ${counts.observations}.`);
  }
  if (counts.transferability_warnings < 8) {
    addError(
      errors,
      `Lane C needs at least 8 transferability warnings; found ${counts.transferability_warnings}.`,
    );
  }
  if (counts.evaluation_scenarios < 8 || counts.evaluation_scenarios > 12) {
    addError(errors, `Lane C scenario count must be 8-12; found ${counts.evaluation_scenarios}.`);
  }
  if (counts.retrieval_tests < 5 || counts.retrieval_tests > 8) {
    addError(errors, `Lane C retrieval-test count must be 5-8; found ${counts.retrieval_tests}.`);
  }

  if (requireManifest) {
    await validateManifest(bundlePath, fileMetadata, counts, errors);
  }
  return { errors, counts, fileMetadata };
};

const defaultBundle = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../data/marketing-core-v0.2-candidate/lane-c",
);
const isMain =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMain) {
  const bundlePath = path.resolve(process.argv[2] ?? defaultBundle);
  const result = await validateBundle(bundlePath);
  if (result.errors.length > 0) {
    console.error(`Lane C validation failed with ${result.errors.length} error(s):`);
    for (const error of result.errors) console.error(`- ${error}`);
    process.exit(1);
  }
  console.log(
    `Lane C validation passed: ${result.counts.cases} cases, ${result.counts.sources} sources, ${result.counts.observations} observations, ${result.counts.transferability_warnings} transferability warnings, ${result.counts.evaluation_scenarios} scenarios, ${result.counts.retrieval_tests} retrieval tests.`,
  );
}
