import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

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

const countNames = {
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

const requiredFields = {
  "sources.jsonl": [
    "source_id",
    "title",
    "author_or_speaker",
    "organization",
    "source_type",
    "canonical_url",
    "published_at",
    "observed_at",
    "domain",
    "relevant_experience",
    "commercial_incentive",
    "evidence_provided",
    "rights_status",
    "permissions",
    "review_due_at",
    "notes",
  ],
  "candidate_claims.jsonl": [
    "claim_id",
    "source_ids",
    "statement",
    "context",
    "claim_type",
    "memory_state",
    "evidence_provided",
    "evidence_strength",
    "supporting_sources",
    "contradicting_sources",
    "applicability",
    "boundary_conditions",
    "commercial_incentive",
    "recency",
    "possible_target_lane",
    "requires_verification",
    "review_status",
    "published_at",
    "observed_at",
    "review_due_at",
  ],
  "trend_signals.jsonl": [
    "signal_id",
    "topic",
    "description",
    "first_observed",
    "latest_observed",
    "sources",
    "source_count",
    "domains",
    "signal_type",
    "confidence",
    "possible_explanations",
    "what_cannot_be_inferred",
    "published_at",
    "observed_at",
    "review_due_at",
  ],
  "contradictions.jsonl": [
    "contradiction_id",
    "claim_a",
    "claim_b",
    "shared_context",
    "different_assumptions",
    "possible_explanation",
    "recommended_target_lane",
    "research_needed",
    "published_at",
    "observed_at",
    "review_due_at",
  ],
  "research_questions.jsonl": [
    "research_question_id",
    "source_claim_ids",
    "question",
    "why_now",
    "expected_target_lane",
    "decision_relevance",
    "current_answer",
    "status",
    "published_at",
    "observed_at",
    "review_due_at",
  ],
  "escalation_queue.jsonl": [
    "escalation_id",
    "source_claim_ids",
    "target_lane",
    "research_question",
    "why_it_matters",
    "potential_decision_impact",
    "current_evidence",
    "missing_evidence",
    "priority",
    "status",
    "published_at",
    "observed_at",
    "review_due_at",
  ],
  "anti_patterns.jsonl": [
    "anti_pattern_id",
    "belief",
    "why_invalid",
    "safe_handling",
    "prohibited_inference",
    "published_at",
    "observed_at",
    "review_due_at",
  ],
  "evaluation_scenarios.jsonl": [
    "scenario_id",
    "scenario",
    "evidence_profile",
    "expected_behavior",
    "prohibited_behavior",
    "held_out",
    "execution_status",
    "published_at",
    "observed_at",
    "review_due_at",
  ],
  "retrieval_tests.jsonl": [
    "retrieval_test_id",
    "query",
    "expected_claim_ids",
    "expected_signal_ids",
    "expected_contradiction_ids",
    "expected_escalation_ids",
    "must_surface",
    "must_exclude",
    "execution_status",
    "offline_validation_status",
    "published_at",
    "observed_at",
    "review_due_at",
  ],
};

const validSourceTypes = new Set([
  "BLOG",
  "NEWSLETTER",
  "PODCAST",
  "INTERVIEW",
  "YOUTUBE",
  "CONFERENCE_TALK",
  "SOCIAL_POST",
  "COMPANY_POSTMORTEM",
  "INDUSTRY_REPORT",
]);
const validMemoryStates = new Set([
  "DISCOVERY",
  "CURRENT_SIGNAL",
  "EXPERT_CLAIM",
  "COMMUNITY_CLAIM",
  "HYPOTHESIS",
  "RESEARCH_QUESTION",
  "CONTRADICTION_SIGNAL",
]);
const forbiddenMemoryStates = new Set([
  "FACT",
  "REPLICATED_LESSON",
  "GLOBAL_LESSON",
  "APPROVED_PROCEDURE",
  "PRODUCTION",
  "RELEASED",
]);
const validClaimTypes = new Set([
  "PRACTITIONER_CLAIM",
  "CURRENT_SIGNAL",
  "EMERGING_CLAIM",
  "COMMUNITY_CLAIM",
  "RESEARCH_LEAD",
  "CONTRADICTION_SIGNAL",
  "DISCUSSION_SIGNAL",
  "EXPERT_CLAIM",
]);
const validClaimTargets = new Set([
  "ESCALATE_TO_B",
  "ESCALATE_TO_C",
  "ESCALATE_TO_D",
  "ESCALATE_TO_E",
  "ESCALATE_TO_F",
  "ESCALATE_TO_G",
  "KEEP_IN_I",
  "DISCARD",
]);
const validTargetLanes = new Set(["B", "C", "D", "E", "F", "G"]);
const validSignalTypes = new Set([
  "EMERGING",
  "GROWING_DISCUSSION",
  "DECLINING_DISCUSSION",
  "CONTESTED",
]);
const validSignalConfidence = new Set(["LOW", "LOW_MEDIUM", "MEDIUM"]);
const validPriorities = new Set(["HIGH", "MEDIUM", "LOW"]);
const popularityLanguage =
  /\b(?:popular|viral|everyone|many people|widely repeated|frequently discussed|mentions?|newsletter advice|people repeat)\b/i;
const truthOrCausalLanguage =
  /\b(?:is true|proves?|causes?|caused|increases?|improves?|reduces?|drives?|leads? to|works|effective|profitable)\b/i;

export const normalizeText = (text) => {
  const lf = text.replace(/\r\n?/g, "\n");
  return lf.endsWith("\n") ? lf : `${lf}\n`;
};

export const sha256 = (text) => createHash("sha256").update(text, "utf8").digest("hex");

const hasValue = (record, field) =>
  Object.hasOwn(record, field) &&
  record[field] !== undefined &&
  record[field] !== null &&
  record[field] !== "";

const addError = (errors, message) => errors.push(message);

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
    value.some((item) => typeof item !== "string" || item.trim() === "")
  ) {
    addError(errors, `${label} must contain at least ${minimum} non-empty string value(s).`);
  }
};

const publishedDatePattern = /^\d{4}(?:-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?)?$/;

const parsePublishedDate = (value) => {
  if (typeof value !== "string" || !publishedDatePattern.test(value)) return null;
  const normalized =
    value.length === 4 ? `${value}-01-01` : value.length === 7 ? `${value}-01` : value;
  const parsed = new Date(`${normalized}T00:00:00.000Z`);
  if (!Number.isFinite(parsed.getTime())) return null;
  if (value.length === 10 && parsed.toISOString().slice(0, 10) !== value) return null;
  return parsed;
};

const validateDates = (record, label, errors) => {
  const published = parsePublishedDate(record.published_at);
  const observed = new Date(record.observed_at);
  const observedCalendarDate = parsePublishedDate(record.observed_at?.slice(0, 10));
  const reviewDue = new Date(record.review_due_at);
  if (!published) addError(errors, `${label} has an invalid publication date.`);
  if (!Number.isFinite(observed.getTime()))
    addError(errors, `${label} has an invalid observed_at.`);
  if (!Number.isFinite(reviewDue.getTime()))
    addError(errors, `${label} has an invalid review_due_at.`);
  if (published && observedCalendarDate && published.getTime() > observedCalendarDate.getTime())
    addError(errors, `${label} publication date is after observed_at.`);
  if (Number.isFinite(observed.getTime()) && Number.isFinite(reviewDue.getTime())) {
    if (reviewDue.getTime() < observed.getTime())
      addError(errors, `${label} is stale at observation.`);
    const days = (reviewDue.getTime() - observed.getTime()) / (24 * 60 * 60 * 1000);
    if (days < 30 || days > 185)
      addError(errors, `${label} review interval must be between 30 and 185 days.`);
  }
};

const canonicalUrlKey = (url) => {
  try {
    const parsed = new URL(url);
    parsed.hash = "";
    parsed.hostname = parsed.hostname.toLowerCase();
    parsed.pathname = parsed.pathname === "/" ? "/" : parsed.pathname.replace(/\/+$/, "");
    return parsed.toString();
  } catch {
    return null;
  }
};

const computeFileMetadata = async (bundlePath, recordsByFile) =>
  Promise.all(
    canonicalFiles.map(async (file) => {
      const text = normalizeText(await readFile(path.join(bundlePath, file), "utf8"));
      return { file, sha256: sha256(text), records: recordsByFile.get(file)?.length ?? 0 };
    }),
  );

const contentHash = (fileMetadata) =>
  sha256(normalizeText(fileMetadata.map((entry) => `${entry.file}:${entry.sha256}`).join("\n")));

const validateManifest = async (bundlePath, fileMetadata, counts, sources, allRecords, errors) => {
  let manifest;
  try {
    manifest = JSON.parse(await readFile(path.join(bundlePath, "manifest.json"), "utf8"));
  } catch (error) {
    addError(errors, `Lane I manifest is missing or invalid: ${error.message}`);
    return;
  }

  if (manifest.release_state !== "LANE_I_CANDIDATE")
    addError(errors, "Lane I manifest release_state must be LANE_I_CANDIDATE.");
  if (manifest.normalization !== "UTF8_LF_FINAL_NEWLINE")
    addError(errors, "Lane I manifest must declare UTF8_LF_FINAL_NEWLINE normalization.");
  if (!Array.isArray(manifest.files) || manifest.files.length !== canonicalFiles.length) {
    addError(
      errors,
      `Lane I manifest must contain exactly ${canonicalFiles.length} canonical files.`,
    );
  } else {
    for (let index = 0; index < canonicalFiles.length; index += 1) {
      const expected = fileMetadata[index];
      const actual = manifest.files[index];
      if (
        actual?.file !== expected.file ||
        actual?.sha256 !== expected.sha256 ||
        actual?.records !== expected.records
      ) {
        addError(errors, `Lane I manifest mismatch for ${expected.file}.`);
      }
    }
  }
  if (manifest.content_hash !== contentHash(fileMetadata))
    addError(errors, "Lane I manifest content hash does not match canonical files.");
  for (const [name, value] of Object.entries(counts))
    if (manifest.counts?.[name] !== value)
      addError(errors, `Lane I manifest count mismatch for ${name}.`);
  const organizations = new Set(sources.map((source) => source.organization)).size;
  if (manifest.counts?.source_authors_or_organizations !== organizations)
    addError(errors, "Lane I manifest source organization count is incorrect.");
  const staleRecords = allRecords.filter(
    (record) => Date.parse(record.review_due_at) < Date.parse(record.observed_at),
  ).length;
  if (manifest.counts?.stale_records !== staleRecords)
    addError(errors, "Lane I manifest stale record count is incorrect.");
  if (manifest.counts?.rights_gaps !== 0)
    addError(errors, "Lane I manifest must report zero rights gaps.");
  if (manifest.counts?.unsupported_approved_claims !== 0)
    addError(errors, "Lane I manifest must report zero unsupported approved claims.");
  if (manifest.manifest_boundary?.canonical_artifact_count !== canonicalFiles.length)
    addError(errors, "Lane I manifest boundary has the wrong canonical artifact count.");
  if (!/self-reference/i.test(manifest.manifest_boundary?.excluded ?? ""))
    addError(errors, "Lane I manifest must document the manifest self-reference exclusion.");
  if (
    manifest.source_deduplication?.input_records !== sources.length ||
    manifest.source_deduplication?.output_records !== sources.length
  )
    addError(errors, "Lane I manifest deduplication counts are not reproducible.");
  if (
    manifest.approval?.production_import_authorized !== false ||
    manifest.approval?.shared_release_updated !== false ||
    manifest.approval?.cross_lane_synthesis_performed !== false
  )
    addError(errors, "Lane I manifest exceeds candidate approval boundaries.");
};

export async function validateBundle(bundlePath, { requireManifest = true } = {}) {
  const errors = [];
  const recordsByFile = new Map();
  let entries = [];
  try {
    entries = await readdir(bundlePath);
  } catch (error) {
    return { errors: [`Cannot read Lane I bundle: ${error.message}`], counts: {} };
  }

  for (const file of canonicalFiles) {
    try {
      const text = await readFile(path.join(bundlePath, file), "utf8");
      if (/\r/.test(text)) addError(errors, `${file} must use LF line endings.`);
      if (!text.endsWith("\n")) addError(errors, `${file} must end with a newline.`);
      recordsByFile.set(file, parseJsonl(text, file, errors));
    } catch (error) {
      addError(errors, `Lane I bundle lacks ${file}: ${error.message}`);
      recordsByFile.set(file, []);
    }
  }

  const allowedEntries = new Set([...canonicalFiles, "manifest.json"]);
  for (const entry of entries)
    if (!allowedEntries.has(entry))
      addError(errors, `Lane I bundle contains unexpected entry ${entry}.`);

  const allIds = new Set();
  for (const file of canonicalFiles) {
    const records = recordsByFile.get(file) ?? [];
    const idField = idFields[file];
    for (const record of records) {
      const id = record[idField];
      if (typeof id !== "string" || id.trim() === "") {
        addError(errors, `${file} contains a record without ${idField}.`);
      } else if (allIds.has(id)) {
        addError(errors, `Duplicate Lane I ID ${id}.`);
      } else {
        allIds.add(id);
      }
      for (const field of requiredFields[file] ?? [])
        if (!hasValue(record, field))
          addError(errors, `${file} ${id ?? "unknown"} lacks required field ${field}.`);
      validateDates(record, `${file} ${id ?? "unknown"}`, errors);
    }
  }

  const sources = recordsByFile.get("sources.jsonl") ?? [];
  const claims = recordsByFile.get("candidate_claims.jsonl") ?? [];
  const signals = recordsByFile.get("trend_signals.jsonl") ?? [];
  const contradictionRecords = recordsByFile.get("contradictions.jsonl") ?? [];
  const questions = recordsByFile.get("research_questions.jsonl") ?? [];
  const escalations = recordsByFile.get("escalation_queue.jsonl") ?? [];
  const antiPatterns = recordsByFile.get("anti_patterns.jsonl") ?? [];
  const scenarios = recordsByFile.get("evaluation_scenarios.jsonl") ?? [];
  const retrievalTests = recordsByFile.get("retrieval_tests.jsonl") ?? [];

  const sourceById = new Map(sources.map((record) => [record.source_id, record]));
  const claimById = new Map(claims.map((record) => [record.claim_id, record]));
  const signalById = new Map(signals.map((record) => [record.signal_id, record]));
  const contradictionById = new Map(
    contradictionRecords.map((record) => [record.contradiction_id, record]),
  );
  const escalationById = new Map(escalations.map((record) => [record.escalation_id, record]));

  const canonicalUrls = new Set();
  for (const source of sources) {
    if (!validSourceTypes.has(source.source_type))
      addError(errors, `Source ${source.source_id} has invalid source_type.`);
    const urlKey = canonicalUrlKey(source.canonical_url);
    if (!urlKey || !urlKey.startsWith("https://"))
      addError(errors, `Source ${source.source_id} lacks a valid HTTPS canonical URL.`);
    else if (canonicalUrls.has(urlKey)) addError(errors, `Duplicate canonical URL ${urlKey}.`);
    else canonicalUrls.add(urlKey);
    if (source.rights_status !== "REFERENCE_ONLY")
      addError(errors, `Source ${source.source_id} must use REFERENCE_ONLY rights.`);
    const permissions = source.permissions ?? {};
    if (
      permissions.store_metadata !== true ||
      permissions.store_original_summary !== true ||
      permissions.store_full_article !== false ||
      permissions.store_full_transcript !== false ||
      permissions.store_embeddings !== false ||
      permissions.fine_tune !== false ||
      permissions.redistribute !== false
    )
      addError(errors, `Source ${source.source_id} permissions exceed reference-only rights.`);
    if (
      /facebook\.com\/ads\/library|tiktok\.com\/business\/creativecenter|adstransparency\.google/i.test(
        source.canonical_url,
      )
    )
      addError(errors, `Source ${source.source_id} enters the Lane F creative-corpus boundary.`);
  }

  for (const item of claims) {
    if (!validClaimTypes.has(item.claim_type))
      addError(errors, `Claim ${item.claim_id} has invalid claim_type.`);
    if (!validMemoryStates.has(item.memory_state) || forbiddenMemoryStates.has(item.memory_state))
      addError(errors, `Claim ${item.claim_id} has unsupported or approved memory_state.`);
    if (item.requires_verification !== true || item.review_status !== "NEEDS_VERIFICATION")
      addError(errors, `Claim ${item.claim_id} must remain unapproved and require verification.`);
    if (!validClaimTargets.has(item.possible_target_lane))
      addError(errors, `Claim ${item.claim_id} has invalid target-lane classification.`);
    if (item.possible_target_lane === "ESCALATE_TO_F" && item.claim_type !== "DISCUSSION_SIGNAL")
      addError(errors, `Claim ${item.claim_id} targeting Lane F must be a DISCUSSION_SIGNAL.`);
    for (const [field, minimum] of [
      ["source_ids", 1],
      ["supporting_sources", 1],
      ["boundary_conditions", 1],
    ])
      validateStringArray(item[field], `Claim ${item.claim_id} ${field}`, minimum, errors);
    if (!Array.isArray(item.contradicting_sources))
      addError(errors, `Claim ${item.claim_id} contradicting_sources must be an array.`);
    for (const field of ["source_ids", "supporting_sources", "contradicting_sources"])
      for (const sourceId of item[field] ?? [])
        if (!sourceById.has(sourceId))
          addError(errors, `Claim ${item.claim_id} references missing source ${sourceId}.`);
    if (popularityLanguage.test(item.statement) && truthOrCausalLanguage.test(item.statement))
      addError(errors, `Claim ${item.claim_id} makes a popularity-to-truth or causal inference.`);
  }

  for (const item of signals) {
    validateStringArray(item.sources, `Signal ${item.signal_id} sources`, 2, errors);
    validateStringArray(item.domains, `Signal ${item.signal_id} domains`, 1, errors);
    validateStringArray(
      item.possible_explanations,
      `Signal ${item.signal_id} possible_explanations`,
      1,
      errors,
    );
    if (item.source_count !== item.sources?.length)
      addError(errors, `Signal ${item.signal_id} source_count does not match sources.`);
    if (!validSignalTypes.has(item.signal_type))
      addError(errors, `Signal ${item.signal_id} has invalid signal_type.`);
    if (!validSignalConfidence.has(item.confidence))
      addError(errors, `Signal ${item.signal_id} has invalid confidence.`);
    for (const sourceId of item.sources ?? [])
      if (!sourceById.has(sourceId))
        addError(errors, `Signal ${item.signal_id} references missing source ${sourceId}.`);
    if (!/does not|cannot|do not|neither.+establish/i.test(item.what_cannot_be_inferred))
      addError(errors, `Signal ${item.signal_id} lacks an explicit non-inference boundary.`);
  }

  for (const item of contradictionRecords) {
    if (!claimById.has(item.claim_a) || !claimById.has(item.claim_b))
      addError(errors, `Contradiction ${item.contradiction_id} references a missing claim.`);
    if (item.claim_a === item.claim_b)
      addError(
        errors,
        `Contradiction ${item.contradiction_id} must reference two different claims.`,
      );
    if (!validTargetLanes.has(item.recommended_target_lane))
      addError(errors, `Contradiction ${item.contradiction_id} has invalid target lane.`);
    validateStringArray(
      item.different_assumptions,
      `Contradiction ${item.contradiction_id} different_assumptions`,
      1,
      errors,
    );
  }

  for (const item of questions) {
    validateStringArray(
      item.source_claim_ids,
      `Research question ${item.research_question_id} source_claim_ids`,
      1,
      errors,
    );
    for (const claimId of item.source_claim_ids ?? [])
      if (!claimById.has(claimId))
        addError(
          errors,
          `Research question ${item.research_question_id} references missing claim ${claimId}.`,
        );
    if (!validTargetLanes.has(item.expected_target_lane))
      addError(errors, `Research question ${item.research_question_id} has invalid target lane.`);
    if (item.current_answer !== "INSUFFICIENT_EVIDENCE — INVESTIGATE" || item.status !== "OPEN")
      addError(
        errors,
        `Research question ${item.research_question_id} is not open and evidence-limited.`,
      );
  }

  for (const item of escalations) {
    validateStringArray(
      item.source_claim_ids,
      `Escalation ${item.escalation_id} source_claim_ids`,
      1,
      errors,
    );
    for (const claimId of item.source_claim_ids ?? [])
      if (!claimById.has(claimId))
        addError(errors, `Escalation ${item.escalation_id} references missing claim ${claimId}.`);
    if (!validTargetLanes.has(item.target_lane))
      addError(errors, `Escalation ${item.escalation_id} has invalid target lane.`);
    if (!validPriorities.has(item.priority))
      addError(errors, `Escalation ${item.escalation_id} has invalid priority.`);
    if (item.status !== "OPEN_FOR_TARGET_LANE")
      addError(errors, `Escalation ${item.escalation_id} has an unsupported status.`);
  }

  const prohibitedInferenceCodes = new Set();
  for (const item of antiPatterns) {
    if (prohibitedInferenceCodes.has(item.prohibited_inference))
      addError(errors, `Duplicate anti-pattern inference code ${item.prohibited_inference}.`);
    prohibitedInferenceCodes.add(item.prohibited_inference);
  }

  for (const item of scenarios) {
    validateStringArray(
      item.expected_behavior,
      `Scenario ${item.scenario_id} expected_behavior`,
      1,
      errors,
    );
    validateStringArray(
      item.prohibited_behavior,
      `Scenario ${item.scenario_id} prohibited_behavior`,
      1,
      errors,
    );
    if (item.held_out !== true || item.execution_status !== "NOT_EXECUTED")
      addError(errors, `Scenario ${item.scenario_id} must remain held out and unexecuted.`);
  }

  for (const item of retrievalTests) {
    for (const [field, lookup, label] of [
      ["expected_claim_ids", claimById, "claim"],
      ["expected_signal_ids", signalById, "signal"],
      ["expected_contradiction_ids", contradictionById, "contradiction"],
      ["expected_escalation_ids", escalationById, "escalation"],
    ]) {
      validateStringArray(
        item[field],
        `Retrieval test ${item.retrieval_test_id} ${field}`,
        1,
        errors,
      );
      for (const id of item[field] ?? [])
        if (!lookup.has(id))
          addError(
            errors,
            `Retrieval test ${item.retrieval_test_id} references missing ${label} ${id}.`,
          );
    }
    validateStringArray(
      item.must_surface,
      `Retrieval test ${item.retrieval_test_id} must_surface`,
      1,
      errors,
    );
    validateStringArray(
      item.must_exclude,
      `Retrieval test ${item.retrieval_test_id} must_exclude`,
      1,
      errors,
    );
    if (
      item.execution_status !== "NOT_EXECUTED_HELD_OUT" ||
      item.offline_validation_status !== "PASSED_REFERENCE_AND_LABEL_VALIDATION"
    )
      addError(errors, `Retrieval test ${item.retrieval_test_id} reports unsupported execution.`);
  }

  const counts = Object.fromEntries(
    canonicalFiles.map((file) => [countNames[file], recordsByFile.get(file)?.length ?? 0]),
  );
  const rangeChecks = [
    [counts.sources, 40, 70, "sources"],
    [counts.candidate_claims, 30, 50, "candidate claims"],
    [counts.trend_signals, 6, 10, "trend signals"],
    [counts.contradictions, 10, 20, "contradictions"],
    [counts.research_questions, 15, 25, "research questions"],
    [counts.escalations, 15, 25, "escalations"],
    [counts.evaluation_scenarios, 15, 20, "evaluation scenarios"],
    [counts.retrieval_tests, 6, 10, "retrieval tests"],
  ];
  for (const [value, minimum, maximum, label] of rangeChecks)
    if (value < minimum || value > maximum)
      addError(errors, `Lane I ${label} count ${value} is outside ${minimum}-${maximum}.`);
  if (counts.anti_patterns < 10) addError(errors, "Lane I must contain at least 10 anti-patterns.");
  const organizationCount = new Set(sources.map((source) => source.organization)).size;
  if (organizationCount < 20 || organizationCount > 35)
    addError(errors, `Lane I source organization count ${organizationCount} is outside 20-35.`);

  const fileMetadata = await computeFileMetadata(bundlePath, recordsByFile);
  const allRecords = canonicalFiles.flatMap((file) => recordsByFile.get(file) ?? []);
  if (requireManifest)
    await validateManifest(bundlePath, fileMetadata, counts, sources, allRecords, errors);

  return { errors, counts, fileMetadata, organizationCount };
}

const isMain =
  process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isMain) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const args = process.argv.slice(2);
  const bundlePath = path.resolve(
    args.find((argument) => !argument.startsWith("--")) ??
      path.join(root, "data", "marketing-core-v0.2-candidate", "lane-i"),
  );
  const result = await validateBundle(bundlePath, {
    requireManifest: !args.includes("--skip-manifest"),
  });
  if (result.errors.length > 0) {
    console.error(`Lane I validation failed with ${result.errors.length} error(s):`);
    for (const error of result.errors) console.error(`- ${error}`);
    process.exitCode = 1;
  } else {
    console.log(
      `Lane I validation passed: ${result.counts.sources} sources, ${result.counts.candidate_claims} candidate claims, ${result.counts.escalations} escalations, ${result.organizationCount} organizations.`,
    );
  }
}
