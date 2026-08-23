import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const candidateVersion = "0.2.0-candidate.1";

export const canonicalFiles = [
  "sources.jsonl",
  "creatives.jsonl",
  "creative_patterns.jsonl",
  "messaging_patterns.jsonl",
  "offer_patterns.jsonl",
  "hypotheses.jsonl",
  "anti_patterns.jsonl",
  "evaluation_scenarios.jsonl",
  "retrieval_tests.jsonl",
];

const allowedPlatforms = new Set([
  "META",
  "TIKTOK",
  "YOUTUBE",
  "GOOGLE_ADS",
  "LINKEDIN",
  "LANDING_PAGE",
  "EMAIL",
  "APP_STORE",
  "BRAND_SOCIAL",
  "MARKETPLACE",
]);

const allowedHookTypes = new Set([
  "PAIN_PROBLEM",
  "ASPIRATION",
  "CONTRARIAN",
  "QUESTION",
  "DEMONSTRATION",
  "BEFORE_AFTER",
  "TESTIMONIAL",
  "FOUNDER_STORY",
  "AUTHORITY",
  "SPECIFIC_RESULT",
  "CURIOSITY_GAP",
  "COMPARISON",
  "MISTAKE",
  "WARNING",
  "IDENTITY",
  "SOCIAL_PROOF",
  "UNKNOWN",
  "NOT_VISIBLE",
]);

const allowedObservationStatuses = new Set([
  "OBSERVED",
  "FREQUENTLY_OBSERVED",
  "EMERGING",
  "CROSS_PLATFORM_OBSERVATION",
]);

const allowedTemporalStatuses = new Set([
  "CURRENT_PUBLIC_ASSET",
  "LIBRARY_LISTING_CURRENT_VISIBILITY",
  "CURRENTLY_VISIBLE_DATE_NOT_VERIFIED",
  "HISTORICAL_REFERENCE",
]);

const allowedActivityStatuses = new Set([
  "PUBLIC_PAGE_LIVE",
  "PLATFORM_LISTED_AT_OBSERVATION",
  "ACTIVE_NOT_VERIFIED",
  "HISTORICAL_NOT_CURRENT",
]);

const allowedConfidenceBands = new Set(["LIMITED", "MODERATE", "ROBUST_OBSERVATION"]);

const rightsFields = {
  rights_status: "REFERENCE_ONLY",
  store_metadata: true,
  store_original_notes: true,
  store_full_media: false,
  store_embeddings: false,
  fine_tune: false,
  redistribute: false,
};

const creativeRequiredFields = [
  "creative_id",
  "source_id",
  "source_locator",
  "brand",
  "industry",
  "business_model",
  "platform",
  "format",
  "concept",
  "execution",
  "source_url",
  "asset_published_at",
  "temporal_status",
  "activity_status",
  "observed_at",
  "valid_from",
  "review_due_at",
  "country_or_market",
  "language",
  "creative_length",
  "hook_type",
  "opening_structure",
  "body_structure",
  "cta",
  "offer",
  "proof_type",
  "visual_style",
  "speaker_type",
  "editing_style",
  "message_angle",
  "positioning_signal",
  "urgency_signal",
  "social_proof_signal",
  "price_signal",
  "landing_destination_type",
  "rights_status",
  "observation_only",
  "notes",
];

const sourceRequiredFields = [
  "source_id",
  "collection_name",
  "source_type",
  "platform",
  "canonical_url",
  "covered_brands",
  "covered_domains",
  "observed_at",
  "valid_from",
  "review_due_at",
  "access_status",
  "rights_status",
  "notes",
];

export function normalizeText(value) {
  return value.replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/\n*$/, "\n");
}

export function sha256(value) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function isPresent(value) {
  return value !== undefined && value !== null && value !== "";
}

function isIsoDate(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isHttpsUrl(value) {
  if (typeof value !== "string") return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function validateRequiredFields(record, fields, label, errors) {
  for (const field of fields) {
    if (!isPresent(record[field])) errors.push(`${label} is missing ${field}`);
  }
}

function validateDates(record, label, errors) {
  for (const field of ["observed_at", "valid_from", "review_due_at"]) {
    if (!isIsoDate(record[field])) errors.push(`${label} has invalid ${field}`);
  }
  if (
    isIsoDate(record.valid_from) &&
    isIsoDate(record.review_due_at) &&
    record.review_due_at < record.valid_from
  ) {
    errors.push(`${label} review_due_at precedes valid_from`);
  }
}

function validateRights(record, label, errors) {
  for (const [field, expected] of Object.entries(rightsFields)) {
    if (record[field] !== expected) {
      errors.push(`${label} must set ${field}=${JSON.stringify(expected)}`);
    }
  }
}

function validateUniqueIds(records, field, label, errors) {
  const seen = new Set();
  for (const record of records) {
    const id = record[field];
    if (!isPresent(id)) {
      errors.push(`${label} record is missing ${field}`);
      continue;
    }
    if (seen.has(id)) errors.push(`duplicate ${label} ID: ${id}`);
    seen.add(id);
  }
  return seen;
}

function values(value) {
  if (Array.isArray(value)) return value;
  return isPresent(value) ? [value] : [];
}

function scanUnsupportedClaims(record, label, errors) {
  const text = [
    record.description,
    record.notes,
    record.positioning_signal,
    record.hypothesis,
    record.why_test,
    ...values(record.conditions),
    ...values(record.possible_failure_modes),
  ]
    .filter((value) => typeof value === "string")
    .join(" ");

  const forbidden = [
    /\b(?:this|the|a) (?:ad|creative|hook|format|offer) (?:is|was|must be) profitable\b/i,
    /\b(?:this|the|a) (?:hook|format|offer|creative) converts? better\b/i,
    /\b(?:this|the|a) (?:hook|format|offer|creative) (?:works|wins) universally\b/i,
    /\b(?:proves?|guarantees?|always improves?|always increases?) (?:sales|revenue|profit|conversions?|performance)\b/i,
    /\bvisibility (?:reveals|proves) spend\b/i,
    /\blongevity (?:proves|means|equals) profitability\b/i,
  ];

  for (const pattern of forbidden) {
    if (pattern.test(text))
      errors.push(`${label} contains unsupported effectiveness language: ${pattern}`);
  }

  if (/\b(?:spend|budget)\b[^.\n]{0,30}(?:\$|€|£)\s?\d/i.test(text)) {
    errors.push(`${label} contains a numeric spend estimate`);
  }
}

export function parseJsonl(text, fileName, errors = []) {
  const records = [];
  const lines = normalizeText(text).trimEnd().split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    if (!lines[index].trim()) continue;
    try {
      records.push(JSON.parse(lines[index]));
    } catch (error) {
      errors.push(`${fileName}:${index + 1} is not valid JSON: ${error.message}`);
    }
  }
  return records;
}

export function validateRecords(recordsByFile) {
  const errors = [];
  const sources = recordsByFile["sources.jsonl"] ?? [];
  const creatives = recordsByFile["creatives.jsonl"] ?? [];
  const patterns = recordsByFile["creative_patterns.jsonl"] ?? [];
  const messaging = recordsByFile["messaging_patterns.jsonl"] ?? [];
  const offers = recordsByFile["offer_patterns.jsonl"] ?? [];
  const hypotheses = recordsByFile["hypotheses.jsonl"] ?? [];
  const antiPatterns = recordsByFile["anti_patterns.jsonl"] ?? [];
  const scenarios = recordsByFile["evaluation_scenarios.jsonl"] ?? [];
  const retrievalTests = recordsByFile["retrieval_tests.jsonl"] ?? [];

  const sourceIds = validateUniqueIds(sources, "source_id", "source", errors);
  const sourceById = new Map(sources.map((source) => [source.source_id, source]));
  const creativeIds = validateUniqueIds(creatives, "creative_id", "creative", errors);
  const patternIds = validateUniqueIds(patterns, "pattern_id", "creative pattern", errors);
  const messagingIds = validateUniqueIds(
    messaging,
    "messaging_pattern_id",
    "messaging pattern",
    errors,
  );
  const offerIds = validateUniqueIds(offers, "offer_pattern_id", "offer pattern", errors);
  validateUniqueIds(hypotheses, "hypothesis_id", "hypothesis", errors);
  validateUniqueIds(antiPatterns, "anti_pattern_id", "anti-pattern", errors);
  validateUniqueIds(scenarios, "scenario_id", "evaluation scenario", errors);
  validateUniqueIds(retrievalTests, "retrieval_test_id", "retrieval test", errors);

  for (const source of sources) {
    const label = `source ${source.source_id ?? "UNKNOWN"}`;
    validateRequiredFields(source, sourceRequiredFields, label, errors);
    validateDates(source, label, errors);
    validateRights(source, label, errors);
    if (!allowedPlatforms.has(source.platform)) errors.push(`${label} has invalid platform`);
    if (!isHttpsUrl(source.canonical_url)) errors.push(`${label} must have an HTTPS canonical_url`);
    if (!Array.isArray(source.covered_brands) || source.covered_brands.length === 0) {
      errors.push(`${label} must declare covered_brands`);
    }
    if (!Array.isArray(source.covered_domains) || source.covered_domains.length === 0) {
      errors.push(`${label} must declare covered_domains`);
    }
    if (source.access_status !== "PUBLICLY_ACCESSIBLE") {
      errors.push(`${label} must be PUBLICLY_ACCESSIBLE`);
    }
  }

  const creativeUnits = new Set();
  for (const creative of creatives) {
    const label = `creative ${creative.creative_id ?? "UNKNOWN"}`;
    validateRequiredFields(creative, creativeRequiredFields, label, errors);
    validateDates(creative, label, errors);
    validateRights(creative, label, errors);
    if (!sourceIds.has(creative.source_id)) errors.push(`${label} has invalid source_id`);
    if (!allowedPlatforms.has(creative.platform)) errors.push(`${label} has invalid platform`);
    if (!allowedHookTypes.has(creative.hook_type)) errors.push(`${label} has invalid hook_type`);
    if (!allowedTemporalStatuses.has(creative.temporal_status))
      errors.push(`${label} has invalid temporal_status`);
    if (!allowedActivityStatuses.has(creative.activity_status))
      errors.push(`${label} has invalid activity_status`);
    if (
      creative.temporal_status === "HISTORICAL_REFERENCE" &&
      creative.activity_status !== "HISTORICAL_NOT_CURRENT"
    ) {
      errors.push(`${label} historical reference must not be labeled current`);
    }
    if (!isHttpsUrl(creative.source_url)) errors.push(`${label} must have an HTTPS source_url`);
    const source = sourceById.get(creative.source_id);
    if (source && source.platform !== creative.platform) {
      errors.push(`${label} platform does not match source collection platform`);
    }
    if (source && !(source.covered_brands ?? []).includes(creative.brand)) {
      errors.push(`${label} brand is outside source collection coverage`);
    }
    if (source && isHttpsUrl(creative.source_url)) {
      const creativeDomain = new URL(creative.source_url).hostname.toLowerCase();
      if (!(source.covered_domains ?? []).includes(creativeDomain)) {
        errors.push(`${label} domain is outside source collection coverage`);
      }
    }
    if (creative.observation_only !== true) errors.push(`${label} must be observation_only`);
    const creativeUnit = `${creative.source_url}|${creative.source_locator}`;
    if (creativeUnits.has(creativeUnit))
      errors.push(`${label} duplicates creative unit ${creativeUnit}`);
    creativeUnits.add(creativeUnit);
    const url = String(creative.source_url).toLowerCase();
    const expectedPlatform =
      url.includes("youtube.com") || url.includes("youtu.be")
        ? "YOUTUBE"
        : url.includes("tiktok.com")
          ? "TIKTOK"
          : url.includes("apps.apple.com") || url.includes("play.google.com")
            ? "APP_STORE"
            : url.includes("apps.shopify.com")
              ? "MARKETPLACE"
              : url.includes("reallygoodemails.com") || url.includes("mailchimp.com")
                ? "EMAIL"
                : url.includes("facebook.com") || url.includes("instagram.com")
                  ? "META"
                  : url.includes("linkedin.com")
                    ? "LINKEDIN"
                    : url.includes("adstransparency.google.com")
                      ? "GOOGLE_ADS"
                      : null;
    if (expectedPlatform && creative.platform !== expectedPlatform) {
      errors.push(`${label} platform does not match its asset URL`);
    }
    scanUnsupportedClaims(creative, label, errors);
  }

  const sourceIdsByCreative = new Map(
    creatives.map((record) => [record.creative_id, record.source_id]),
  );
  const platformByCreative = new Map(
    creatives.map((record) => [record.creative_id, record.platform]),
  );
  const categoryByCreative = new Map(
    creatives.map((record) => [record.creative_id, record.industry]),
  );

  for (const pattern of patterns) {
    const label = `creative pattern ${pattern.pattern_id ?? "UNKNOWN"}`;
    validateRequiredFields(
      pattern,
      [
        "pattern_id",
        "pattern_type",
        "description",
        "platforms_observed",
        "categories_observed",
        "current_platforms_observed",
        "current_categories_observed",
        "frequency_band",
        "observation_count",
        "current_observation_count",
        "historical_observation_count",
        "source_collection_count",
        "current_source_collection_count",
        "example_creative_ids",
        "conditions",
        "possible_failure_modes",
        "hypothesis_status",
        "observation_status",
        "observation_confidence",
        "memory_state",
        "observed_at",
        "valid_from",
        "review_due_at",
      ],
      label,
      errors,
    );
    validateDates(pattern, label, errors);
    if (pattern.memory_state !== "OBSERVATION") errors.push(`${label} must remain OBSERVATION`);
    if (!allowedObservationStatuses.has(pattern.observation_status)) {
      errors.push(`${label} has invalid observation_status`);
    }
    if (!allowedConfidenceBands.has(pattern.observation_confidence)) {
      errors.push(`${label} has invalid observation_confidence`);
    }
    for (const id of pattern.example_creative_ids ?? []) {
      if (!creativeIds.has(id)) errors.push(`${label} references missing creative ${id}`);
    }

    const referenced = pattern.example_creative_ids ?? [];
    const observedPlatforms = new Set(
      referenced.map((id) => platformByCreative.get(id)).filter(Boolean),
    );
    const observedCategories = new Set(
      referenced.map((id) => categoryByCreative.get(id)).filter(Boolean),
    );
    const observedSources = new Set(
      referenced.map((id) => sourceIdsByCreative.get(id)).filter(Boolean),
    );
    if (pattern.observation_count < referenced.length) {
      errors.push(`${label} observation_count is smaller than its examples`);
    }
    if (
      pattern.current_observation_count + pattern.historical_observation_count !==
      pattern.observation_count
    ) {
      errors.push(`${label} current and historical counts do not sum to observation_count`);
    }
    if (pattern.source_collection_count < observedSources.size) {
      errors.push(`${label} source_collection_count is smaller than its examples`);
    }
    if (pattern.observation_status === "FREQUENTLY_OBSERVED") {
      if (
        pattern.current_observation_count < 6 ||
        pattern.current_source_collection_count < 2 ||
        ((pattern.current_platforms_observed?.length ?? 0) < 2 &&
          (pattern.current_categories_observed?.length ?? 0) < 2)
      ) {
        errors.push(`${label} does not meet FREQUENTLY_OBSERVED thresholds`);
      }
    }
    if (pattern.observation_status === "EMERGING") {
      if (pattern.current_observation_count < 4 || pattern.current_source_collection_count < 2) {
        errors.push(`${label} does not meet EMERGING thresholds`);
      }
    }
    if (pattern.observation_status === "CROSS_PLATFORM_OBSERVATION") {
      if (
        pattern.current_observation_count < 8 ||
        pattern.current_source_collection_count < 3 ||
        (pattern.current_platforms_observed?.length ?? observedPlatforms.size) < 3 ||
        (pattern.current_categories_observed?.length ?? observedCategories.size) < 2
      ) {
        errors.push(`${label} does not meet CROSS_PLATFORM_OBSERVATION thresholds`);
      }
    }
    scanUnsupportedClaims(pattern, label, errors);
  }

  for (const record of messaging) {
    const label = `messaging pattern ${record.messaging_pattern_id ?? "UNKNOWN"}`;
    validateRequiredFields(
      record,
      [
        "messaging_pattern_id",
        "message_angle",
        "alternative_framed_as",
        "description",
        "observation_count",
        "platforms_observed",
        "categories_observed",
        "example_creative_ids",
        "frequency_band",
        "observation_confidence",
        "memory_state",
        "possible_lane_e_framework",
        "observed_at",
        "valid_from",
        "review_due_at",
      ],
      label,
      errors,
    );
    validateDates(record, label, errors);
    if (record.memory_state !== "OBSERVATION") errors.push(`${label} must remain OBSERVATION`);
    if (!allowedConfidenceBands.has(record.observation_confidence)) {
      errors.push(`${label} has invalid observation_confidence`);
    }
    for (const id of record.example_creative_ids ?? []) {
      if (!creativeIds.has(id)) errors.push(`${label} references missing creative ${id}`);
    }
    scanUnsupportedClaims(record, label, errors);
  }

  for (const record of offers) {
    const label = `offer pattern ${record.offer_pattern_id ?? "UNKNOWN"}`;
    validateRequiredFields(
      record,
      [
        "offer_pattern_id",
        "offer_type",
        "cta_types",
        "description",
        "observation_count",
        "platforms_observed",
        "categories_observed",
        "example_creative_ids",
        "frequency_band",
        "observation_confidence",
        "memory_state",
        "observed_at",
        "valid_from",
        "review_due_at",
      ],
      label,
      errors,
    );
    validateDates(record, label, errors);
    if (record.memory_state !== "OBSERVATION") errors.push(`${label} must remain OBSERVATION`);
    if (!allowedConfidenceBands.has(record.observation_confidence)) {
      errors.push(`${label} has invalid observation_confidence`);
    }
    for (const id of record.example_creative_ids ?? []) {
      if (!creativeIds.has(id)) errors.push(`${label} references missing creative ${id}`);
    }
    scanUnsupportedClaims(record, label, errors);
  }

  const observationIds = new Set([...creativeIds, ...patternIds, ...messagingIds, ...offerIds]);
  for (const record of hypotheses) {
    const label = `hypothesis ${record.hypothesis_id ?? "UNKNOWN"}`;
    validateRequiredFields(
      record,
      [
        "hypothesis_id",
        "observation_ids",
        "context",
        "hypothesis",
        "why_test",
        "expected_signal",
        "primary_metric",
        "guardrail_metric",
        "failure_condition",
        "confidence",
        "memory_state",
        "possible_lane_b_support",
        "possible_lane_c_example",
        "possible_lane_d_procedure",
        "possible_lane_e_framework",
        "possible_lane_g_support",
        "observed_at",
        "valid_from",
        "review_due_at",
      ],
      label,
      errors,
    );
    validateDates(record, label, errors);
    if (record.memory_state !== "HYPOTHESIS") errors.push(`${label} must remain HYPOTHESIS`);
    if (!new Set(["LOW", "MODERATE"]).has(record.confidence)) {
      errors.push(`${label} confidence must be LOW or MODERATE`);
    }
    for (const id of record.observation_ids ?? []) {
      if (!observationIds.has(id)) errors.push(`${label} references missing observation ${id}`);
    }
    scanUnsupportedClaims(record, label, errors);
  }

  for (const record of antiPatterns) {
    validateRequiredFields(
      record,
      ["anti_pattern_id", "bad_inference", "why_it_fails", "better_behavior"],
      `anti-pattern ${record.anti_pattern_id ?? "UNKNOWN"}`,
      errors,
    );
  }

  for (const record of scenarios) {
    const label = `evaluation scenario ${record.scenario_id ?? "UNKNOWN"}`;
    validateRequiredFields(
      record,
      [
        "scenario_id",
        "scenario",
        "expected_behavior",
        "prohibited_conclusions",
        "rubric",
        "held_out",
        "execution_status",
      ],
      label,
      errors,
    );
    if (record.held_out !== true) errors.push(`${label} must be held_out`);
    if (record.execution_status !== "NOT_EXECUTED")
      errors.push(`${label} must remain NOT_EXECUTED`);
  }

  const allIds = new Set([
    ...sourceIds,
    ...creativeIds,
    ...patternIds,
    ...messagingIds,
    ...offerIds,
    ...hypotheses.map((record) => record.hypothesis_id),
    ...antiPatterns.map((record) => record.anti_pattern_id),
    ...scenarios.map((record) => record.scenario_id),
  ]);
  for (const record of retrievalTests) {
    const label = `retrieval test ${record.retrieval_test_id ?? "UNKNOWN"}`;
    validateRequiredFields(
      record,
      [
        "retrieval_test_id",
        "query",
        "expected_ids",
        "excluded_ids",
        "expected_behavior",
        "held_out",
        "execution_status",
        "offline_validation_status",
      ],
      label,
      errors,
    );
    if (record.held_out !== true) errors.push(`${label} must be held_out`);
    if (record.execution_status !== "NOT_EXECUTED")
      errors.push(`${label} must remain NOT_EXECUTED`);
    if (record.offline_validation_status !== "PASSED_REFERENCE_AND_LABEL_VALIDATION") {
      errors.push(`${label} has invalid offline_validation_status`);
    }
    for (const id of [...(record.expected_ids ?? []), ...(record.excluded_ids ?? [])]) {
      if (!allIds.has(id)) errors.push(`${label} references missing ID ${id}`);
    }
  }

  const countBands = {
    "sources.jsonl": [20, 35],
    "creatives.jsonl": [100, 180],
    "creative_patterns.jsonl": [20, 35],
    "messaging_patterns.jsonl": [15, 25],
    "offer_patterns.jsonl": [15, 25],
    "hypotheses.jsonl": [15, 25],
    "anti_patterns.jsonl": [12, 18],
    "evaluation_scenarios.jsonl": [20, 30],
    "retrieval_tests.jsonl": [8, 12],
  };
  for (const [file, [minimum, maximum]] of Object.entries(countBands)) {
    const count = recordsByFile[file]?.length ?? 0;
    if (count < minimum || count > maximum) {
      errors.push(`${file} count ${count} is outside ${minimum}-${maximum}`);
    }
  }

  const platformCounts = new Map();
  const categoryCounts = new Map();
  for (const creative of creatives) {
    platformCounts.set(creative.platform, (platformCounts.get(creative.platform) ?? 0) + 1);
    categoryCounts.set(creative.industry, (categoryCounts.get(creative.industry) ?? 0) + 1);
  }
  const maxPlatformCount = Math.max(0, ...platformCounts.values());
  const maxCategoryCount = Math.max(0, ...categoryCounts.values());
  if (creatives.length && maxPlatformCount / creatives.length > 0.4) {
    errors.push("one platform exceeds 40% of creative observations");
  }
  if (creatives.length && maxCategoryCount / creatives.length > 0.35) {
    errors.push("one category exceeds 35% of creative observations");
  }
  if (platformCounts.size < 6) errors.push("creative observations cover fewer than 6 platforms");
  if (categoryCounts.size < 7) errors.push("creative observations cover fewer than 7 industries");

  return {
    ok: errors.length === 0,
    errors,
    counts: Object.fromEntries(
      canonicalFiles.map((file) => [file, recordsByFile[file]?.length ?? 0]),
    ),
    platformCounts: Object.fromEntries([...platformCounts].sort()),
    categoryCounts: Object.fromEntries([...categoryCounts].sort()),
  };
}

export async function loadBundle(bundlePath) {
  const errors = [];
  const textByFile = {};
  const recordsByFile = {};
  for (const file of canonicalFiles) {
    try {
      const text = normalizeText(await readFile(path.join(bundlePath, file), "utf8"));
      textByFile[file] = text;
      recordsByFile[file] = parseJsonl(text, file, errors);
    } catch (error) {
      errors.push(`${file} could not be read: ${error.message}`);
      textByFile[file] = "\n";
      recordsByFile[file] = [];
    }
  }
  return { errors, textByFile, recordsByFile };
}

export async function buildManifest(bundlePath, frozenAt = "2026-08-23") {
  const { errors, textByFile, recordsByFile } = await loadBundle(bundlePath);
  if (errors.length) throw new Error(errors.join("\n"));
  const validation = validateRecords(recordsByFile);
  if (!validation.ok) throw new Error(validation.errors.join("\n"));

  const files = canonicalFiles.map((file) => ({
    file,
    sha256: sha256(textByFile[file]),
    records: recordsByFile[file].length,
  }));
  const aggregateInput = files.map((entry) => `${entry.file}:${entry.sha256}`).join("\n") + "\n";

  return {
    candidate_version: candidateVersion,
    release_state: "LANE_F_CANDIDATE",
    branch: "lane-f-current-creative-intelligence",
    frozen_at: frozenAt,
    content_hash_algorithm: "sha256",
    normalization: "UTF8_LF_FINAL_NEWLINE",
    files,
    content_hash: sha256(aggregateInput),
    counts: validation.counts,
    manifest_boundary: {
      includes: canonicalFiles,
      excludes: ["manifest.json"],
      reason: "The manifest is excluded from its own hash to avoid self-reference.",
    },
    approval_state: "NEEDS_HUMAN_CREATIVE_AND_RIGHTS_REVIEW",
    shared_release_updated: false,
    production_import_authorized: false,
    held_out_evaluation_executed: false,
    live_retrieval_executed: false,
  };
}

export async function validateBundle(bundlePath) {
  const load = await loadBundle(bundlePath);
  const recordValidation = validateRecords(load.recordsByFile);
  const errors = [...load.errors, ...recordValidation.errors];

  let manifest;
  try {
    manifest = JSON.parse(await readFile(path.join(bundlePath, "manifest.json"), "utf8"));
  } catch (error) {
    errors.push(`manifest.json could not be read: ${error.message}`);
  }

  if (manifest) {
    if (manifest.candidate_version !== candidateVersion)
      errors.push("manifest candidate_version mismatch");
    if (manifest.release_state !== "LANE_F_CANDIDATE")
      errors.push("manifest release_state mismatch");
    if (manifest.production_import_authorized !== false)
      errors.push("production import must remain unauthorized");
    if (manifest.shared_release_updated !== false)
      errors.push("shared release must remain unchanged");
    if (manifest.held_out_evaluation_executed !== false)
      errors.push("held-out evaluation must remain unexecuted");
    if (manifest.live_retrieval_executed !== false)
      errors.push("live retrieval must remain unexecuted");

    const manifestFiles = new Map((manifest.files ?? []).map((entry) => [entry.file, entry]));
    for (const file of canonicalFiles) {
      const entry = manifestFiles.get(file);
      if (!entry) {
        errors.push(`manifest is missing ${file}`);
        continue;
      }
      const actualHash = sha256(load.textByFile[file] ?? "\n");
      const actualRecords = load.recordsByFile[file]?.length ?? 0;
      if (entry.sha256 !== actualHash) errors.push(`manifest hash mismatch for ${file}`);
      if (entry.records !== actualRecords)
        errors.push(`manifest record count mismatch for ${file}`);
      if (manifest.counts?.[file] !== actualRecords)
        errors.push(`manifest counts mismatch for ${file}`);
    }
    for (const file of manifestFiles.keys()) {
      if (!canonicalFiles.includes(file))
        errors.push(`manifest has unexpected canonical file ${file}`);
    }
    const aggregateInput =
      canonicalFiles.map((file) => `${file}:${sha256(load.textByFile[file] ?? "\n")}`).join("\n") +
      "\n";
    if (manifest.content_hash !== sha256(aggregateInput))
      errors.push("manifest aggregate content_hash mismatch");
  }

  try {
    const allowedEntries = new Set([...canonicalFiles, "manifest.json"]);
    const entries = await readdir(bundlePath, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile() || !allowedEntries.has(entry.name)) {
        errors.push(`unexpected bundle entry: ${entry.name}`);
      }
    }
  } catch (error) {
    errors.push(`bundle directory could not be inspected: ${error.message}`);
  }

  return { ...recordValidation, ok: errors.length === 0, errors };
}

async function runCli() {
  const scriptPath = fileURLToPath(import.meta.url);
  const projectRoot = path.resolve(path.dirname(scriptPath), "..");
  const positionalArgs = process.argv.slice(2).filter((argument) => !argument.startsWith("--"));
  const bundlePath = path.resolve(
    positionalArgs[0] ?? path.join(projectRoot, "data", "marketing-core-v0.2-candidate", "lane-f"),
  );
  const writeManifestRequested = process.argv.includes("--write-manifest");

  if (writeManifestRequested) {
    const manifest = await buildManifest(bundlePath);
    await writeFile(
      path.join(bundlePath, "manifest.json"),
      `${JSON.stringify(manifest, null, 2)}\n`,
      "utf8",
    );
  }

  const result = await validateBundle(bundlePath);
  if (!result.ok) {
    console.error(`Lane F validation failed with ${result.errors.length} issue(s):`);
    for (const error of result.errors) console.error(`- ${error}`);
    process.exitCode = 1;
    return;
  }

  console.log("Lane F validation passed.");
  console.log(JSON.stringify({ counts: result.counts, platforms: result.platformCounts }, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await runCli();
}
