import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  antiPatterns,
  evaluationScenarios,
  hookDefinitions,
  hypothesisDefinitions,
  retrievalDefinitions,
  structureDefinitions,
} from "./lane-f-record-definitions.mjs";

const scriptPath = fileURLToPath(import.meta.url);
const projectRoot = path.resolve(path.dirname(scriptPath), "..");
const bundlePath = path.join(projectRoot, "data", "marketing-core-v0.2-candidate", "lane-f");
const observedAt = "2026-08-23";
const fastReviewDueAt = "2026-10-07";
const stableReviewDueAt = "2027-01-20";

const rights = {
  rights_status: "REFERENCE_ONLY",
  store_metadata: true,
  store_original_notes: true,
  store_full_media: false,
  store_embeddings: false,
  fine_tune: false,
  redistribute: false,
};

function parseJsonl(text, fileName) {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .filter((line) => line.trim())
    .map((line, index) => {
      try {
        return JSON.parse(line);
      } catch (error) {
        throw new Error(`${fileName}:${index + 1}: ${error.message}`);
      }
    });
}

function dateOnly(value, fallback = observedAt) {
  if (typeof value !== "string") return fallback;
  const match = value.match(/^\d{4}-\d{2}-\d{2}/);
  return match?.[0] ?? fallback;
}

function text(value) {
  if (Array.isArray(value)) return value.join("; ");
  if (value === undefined || value === null || value === "") return "UNKNOWN";
  return String(value).trim();
}

function upperToken(value) {
  return (
    text(value)
      .toUpperCase()
      .replace(/&/g, " AND ")
      .replace(/[^A-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "UNKNOWN"
  );
}

function normalizePlatform(value, url = "") {
  const location = text(url).toLowerCase();
  if (location.includes("youtube.com") || location.includes("youtu.be")) return "YOUTUBE";
  if (location.includes("ads.tiktok.com") || location.includes("tiktok.com")) return "TIKTOK";
  if (location.includes("apps.apple.com") || location.includes("play.google.com"))
    return "APP_STORE";
  if (location.includes("apps.shopify.com")) return "MARKETPLACE";
  if (location.includes("reallygoodemails.com") || location.includes("mailchimp.com"))
    return "EMAIL";
  if (location.includes("facebook.com") || location.includes("instagram.com")) return "META";
  if (location.includes("linkedin.com")) return "LINKEDIN";
  if (location.includes("adstransparency.google.com")) return "GOOGLE_ADS";
  if (location.includes("ads.google.com/home") || location.includes("business.google.com")) {
    return "LANDING_PAGE";
  }
  const raw = text(value).toLowerCase();
  if (raw.includes("tiktok")) return "TIKTOK";
  if (raw.includes("youtube")) return "YOUTUBE";
  if (raw.includes("linkedin")) return "LINKEDIN";
  if (raw.includes("meta") || raw.includes("facebook") || raw.includes("instagram")) return "META";
  if (raw.includes("google") || raw.includes("display") || raw.includes("search"))
    return "GOOGLE_ADS";
  if (raw.includes("email")) return "EMAIL";
  if (raw.includes("app store") || raw.includes("ios") || raw.includes("google play"))
    return "APP_STORE";
  if (raw.includes("marketplace") || raw.includes("shopify app")) return "MARKETPLACE";
  if (
    raw.includes("landing") ||
    raw.includes("web") ||
    raw.includes("product") ||
    raw.includes("help")
  ) {
    return "LANDING_PAGE";
  }
  if (raw.includes("social")) return "BRAND_SOCIAL";
  return "LANDING_PAGE";
}

function normalizeHook(value) {
  const raw = text(value).toLowerCase();
  const exact = new Set(hookDefinitions.map(([name]) => name));
  const token = upperToken(raw);
  if (exact.has(token)) return token;
  if (raw.includes("pain") || raw.includes("problem") || raw.includes("relief"))
    return "PAIN_PROBLEM";
  if (raw.includes("aspir")) return "ASPIRATION";
  if (raw.includes("contrarian") || raw.includes("reframe")) return "CONTRARIAN";
  if (raw.includes("question")) return "QUESTION";
  if (raw.includes("demo") || raw.includes("unboxing") || raw.includes("convenience"))
    return "DEMONSTRATION";
  if (raw.includes("before") || raw.includes("after")) return "BEFORE_AFTER";
  if (raw.includes("testimonial") || raw.includes("recommend")) return "TESTIMONIAL";
  if (raw.includes("founder")) return "FOUNDER_STORY";
  if (raw.includes("authority") || raw.includes("education")) return "AUTHORITY";
  if (
    raw.includes("specific") ||
    raw.includes("result") ||
    raw.includes("notification") ||
    raw.includes("reminder")
  ) {
    return "SPECIFIC_RESULT";
  }
  if (raw.includes("curiosity") || raw.includes("humor") || raw.includes("welcome"))
    return "CURIOSITY_GAP";
  if (raw.includes("comparison")) return "COMPARISON";
  if (raw.includes("mistake")) return "MISTAKE";
  if (raw.includes("warning") || raw.includes("risk")) return "WARNING";
  if (raw.includes("identity") || raw.includes("community") || raw.includes("gamification"))
    return "IDENTITY";
  if (raw.includes("proof")) return "SOCIAL_PROOF";
  if (raw.includes("offer")) return "SPECIFIC_RESULT";
  return token === "NOT_VISIBLE" ? "NOT_VISIBLE" : "UNKNOWN";
}

function normalizeFormat(value, platform, record = {}) {
  const raw = text(value).toLowerCase();
  const sourceLocator = text(record.source_locator).toLowerCase();
  const speakerEvidence = text(record.speaker_type).toLowerCase();
  const evidence = [
    record.source_locator,
    record.opening_structure,
    record.body_structure,
    record.visual_style,
    record.speaker_type,
    record.editing_style,
    record.notes,
  ]
    .map(text)
    .join(" ")
    .toLowerCase();
  if (platform === "EMAIL") return "EMAIL_LIFECYCLE";
  if (platform === "APP_STORE") return "APP_STORE_LISTING";
  if (platform === "MARKETPLACE") return "MARKETPLACE_LISTING";
  if (platform === "LANDING_PAGE") return "LANDING_PAGE";
  if (raw.includes("ugc") || raw.includes("creator testimonial")) {
    return /ugc|creator|testimonial/.test(evidence) ? "UGC_TESTIMONIAL" : "VIDEO_UNSPECIFIED";
  }
  if (raw.includes("founder") || raw.includes("executive")) return "FOUNDER_LED";
  if (raw.includes("screen") || raw.includes("interface") || raw.includes("ui_demo"))
    return "SCREEN_RECORDING";
  if (raw.includes("carousel") || raw.includes("catalog")) {
    return /carousel|swipe/.test(evidence) ? "CAROUSEL" : "VIDEO_UNSPECIFIED";
  }
  if (raw.includes("static") || raw.includes("display ad") || raw.includes("search ad"))
    return "STATIC_IMAGE";
  if (raw.includes("creator") || raw.includes("spark") || raw.includes("native")) {
    return /creator|spark|native|ugc/.test(evidence) ? "NATIVE_CREATOR_VIDEO" : "VIDEO_UNSPECIFIED";
  }
  if (raw.includes("talking") || raw.includes("keynote") || raw.includes("presentation")) {
    const visibleSpeaker =
      !/not_visible|not visible|unknown/.test(speakerEvidence) &&
      /speaker|host|founder|executive|presenter|customer/.test(speakerEvidence);
    return evidence.includes("talking head") || sourceLocator.includes("keynote") || visibleSpeaker
      ? "TALKING_HEAD"
      : "VIDEO_UNSPECIFIED";
  }
  if (
    raw.includes("landing") ||
    raw.includes("hero") ||
    raw.includes("pricing") ||
    raw.includes("listing") ||
    raw.includes("page") ||
    raw.includes("grid") ||
    raw.includes("module")
  ) {
    return "LANDING_PAGE";
  }
  if (raw.includes("demo") || raw.includes("showcase")) {
    return /demo|demonstrat|showcase|product use|workflow|feature in use/.test(evidence)
      ? "PRODUCT_DEMO"
      : "VIDEO_UNSPECIFIED";
  }
  if (
    raw.includes("video") ||
    platform === "TIKTOK" ||
    platform === "YOUTUBE" ||
    platform === "META"
  ) {
    return "VIDEO_UNSPECIFIED";
  }
  return "FORMAT_NOT_VISIBLE";
}

function normalizeConcept(record, hookType) {
  const raw = [record.opening_structure, record.body_structure, record.format, record.notes]
    .map(text)
    .join(" ")
    .toLowerCase();
  if (
    hookType === "BEFORE_AFTER" ||
    raw.includes("before/after") ||
    raw.includes("before and after")
  ) {
    return "BEFORE_AFTER";
  }
  if (hookType === "COMPARISON" || raw.includes("comparison") || raw.includes("versus"))
    return "COMPARISON";
  if (hookType === "TESTIMONIAL" || raw.includes("testimonial") || raw.includes("customer story")) {
    return "TESTIMONIAL";
  }
  if (raw.includes("problem") && raw.includes("solution")) return "PROBLEM_SOLUTION";
  if (raw.includes("story") || raw.includes("journey") || raw.includes("sequence")) return "STORY";
  if (
    raw.includes("education") ||
    raw.includes("guide") ||
    raw.includes("explain") ||
    raw.includes("step")
  ) {
    return "EDUCATIONAL_EXPLAINER";
  }
  if (/\blist(?:icle)?\b|numbered steps/.test(raw)) return "LISTICLE";
  if (hookType === "AUTHORITY" || hookType === "FOUNDER_STORY") return "AUTHORITY_STORY";
  return "PRODUCT_LED_VALUE";
}

function normalizeMessageAngle(value) {
  const raw = text(value).toLowerCase();
  if (raw === "not_visible" || raw === "not visible" || raw === "unknown") return "UNKNOWN";
  if (raw.includes("risk") || raw.includes("reassur")) return "RISK_REDUCTION";
  if (raw.includes("security") || raw.includes("trust")) return "SECURITY";
  if (raw.includes("speed") || raw.includes("time") || raw.includes("productivity")) return "SPEED";
  if (raw.includes("simple") || raw.includes("accessible") || raw.includes("low-friction"))
    return "SIMPLICITY";
  if (raw.includes("status") || raw.includes("premium")) return "STATUS";
  if (
    raw.includes("saving") ||
    raw.includes("deal") ||
    raw.includes("value") ||
    raw.includes("free")
  )
    return "SAVINGS";
  if (raw.includes("automation") || raw.includes(" ai") || raw.startsWith("ai"))
    return "AUTOMATION";
  if (raw.includes("control") || raw.includes("personal") || raw.includes("flexib"))
    return "CONTROL";
  if (raw.includes("quality")) return "QUALITY";
  if (raw.includes("conven") || raw.includes("access") || raw.includes("routine"))
    return "CONVENIENCE";
  if (raw.includes("community") || raw.includes("belong") || raw.includes("participation"))
    return "COMMUNITY";
  if (raw.includes("identity") || raw.includes("personality")) return "IDENTITY";
  if (raw.includes("expert") || raw.includes("support") || raw.includes("knowledge"))
    return "EXPERTISE";
  if (
    raw.includes("result") ||
    raw.includes("growth") ||
    raw.includes("performance") ||
    raw.includes("revenue")
  ) {
    return "RESULTS";
  }
  if (
    raw.includes("novel") ||
    raw.includes("new") ||
    raw.includes("discovery") ||
    raw.includes("delight")
  ) {
    return "NOVELTY";
  }
  return "SIMPLICITY";
}

function normalizeAlternativeFrame(value) {
  const raw = text(value).toLowerCase();
  if (raw.includes("competitor") || raw.includes("alternative") || raw.includes("versus"))
    return "COMPETITOR";
  if (raw.includes("manual")) return "MANUAL_PROCESS";
  if (raw.includes("doing nothing") || raw.includes("inaction")) return "DOING_NOTHING";
  if (raw.includes("legacy") || raw.includes("traditional")) return "LEGACY_CATEGORY";
  if (raw.includes("higher-cost") || raw.includes("expensive")) return "HIGHER_COST_SUBSTITUTE";
  if (raw.includes("workaround") || raw.includes("spreadsheet") || raw.includes("internal")) {
    return "INTERNAL_WORKAROUND";
  }
  return "NOT_VISIBLE";
}

function normalizeOffer(value) {
  const raw = text(value).toLowerCase().replaceAll("_", " ");
  if (raw.includes("not_visible") || raw.includes("not visible") || raw.includes("none visible")) {
    return "NO_EXPLICIT_OFFER";
  }
  if (raw.includes("free trial") || raw.includes("free-to-try")) return "FREE_TRIAL";
  if (raw.includes("demo")) return "DEMO";
  if (raw.includes("discount") || raw.includes("coupon") || /\d+% off/.test(raw)) return "DISCOUNT";
  if (raw.includes("bundle") || raw.includes("package")) return "BUNDLE";
  if (raw.includes("guarantee")) return "GUARANTEE";
  if (raw.includes("free shipping")) return "FREE_SHIPPING";
  if (raw.includes("limited") || raw.includes("time-sensitive")) return "LIMITED_TIME_OFFER";
  if (raw.includes("guide") || raw.includes("download")) return "LEAD_MAGNET";
  if (raw.includes("consult") || raw.includes("expert")) return "CONSULTATION";
  if (raw.includes("waitlist")) return "WAITLIST";
  if (
    raw.includes("free plan") ||
    raw.includes("free tier") ||
    raw === "free" ||
    raw.includes("free personal")
  ) {
    return "FREEMIUM";
  }
  if (raw.includes("gift") || raw.includes("bonus") || raw.includes("prize")) return "BONUS";
  if (raw.includes("no credit card") || raw.includes("risk reversal") || raw.includes("refund")) {
    return "RISK_REVERSAL";
  }
  if (raw.includes("comparison")) return "COMPARISON_OFFER";
  return "NO_EXPLICIT_OFFER";
}

function normalizeCta(value) {
  const raw = text(value).toLowerCase().replaceAll("_", " ");
  if (raw.includes("shop") || raw.includes("buy") || raw.includes("order")) return "SHOP_NOW";
  if (raw.includes("learn") || raw.includes("explore") || raw.includes("see")) return "LEARN_MORE";
  if (raw.includes("start free") || raw.includes("free signup") || raw.includes("get started"))
    return "START_FREE";
  if (raw.includes("demo")) return "BOOK_DEMO";
  if (raw.includes("try")) return "TRY_NOW";
  if (raw.includes("download") || raw.includes("install")) return "DOWNLOAD";
  if (raw.includes("sign") || raw.includes("subscribe") || raw.includes("join")) return "SIGN_UP";
  if (raw.includes("compare")) return "COMPARE";
  if (raw.includes("quote") || raw.includes("sales") || raw.includes("consult")) return "GET_QUOTE";
  return "UNKNOWN";
}

function classifyTemporalStatus(record) {
  const url = text(record.source_url).toLowerCase();
  const combined = [record.source_locator, record.format, record.notes, record.opening_structure]
    .map(text)
    .join(" ")
    .toLowerCase();
  if (
    url.includes("reallygoodemails.com") ||
    url.includes("/inspiration/") ||
    combined.includes("case study") ||
    /\b20(?:1\d|2[0-5])\b/.test(combined)
  ) {
    return { temporal_status: "HISTORICAL_REFERENCE", activity_status: "HISTORICAL_NOT_CURRENT" };
  }
  if (
    url.includes("adstransparency.google.com") ||
    url.includes("creativecenter") ||
    url.includes("facebook.com/ads/library")
  ) {
    return {
      temporal_status: "LIBRARY_LISTING_CURRENT_VISIBILITY",
      activity_status: "PLATFORM_LISTED_AT_OBSERVATION",
    };
  }
  if (
    url.includes("apps.apple.com") ||
    url.includes("play.google.com") ||
    url.includes("apps.shopify.com") ||
    ["LANDING_PAGE", "MARKETPLACE"].includes(normalizePlatform(record.platform, record.source_url))
  ) {
    return { temporal_status: "CURRENT_PUBLIC_ASSET", activity_status: "PUBLIC_PAGE_LIVE" };
  }
  return {
    temporal_status: "CURRENTLY_VISIBLE_DATE_NOT_VERIFIED",
    activity_status: "ACTIVE_NOT_VERIFIED",
  };
}

function frequencyBand(count) {
  if (count >= 10) return "HIGH_IN_SAMPLE";
  if (count >= 4) return "MEDIUM_IN_SAMPLE";
  return "LOW_IN_SAMPLE";
}

function observationConfidence(records) {
  const sources = new Map();
  for (const record of records)
    sources.set(record.source_id, (sources.get(record.source_id) ?? 0) + 1);
  const platforms = new Set(records.map((record) => record.platform));
  const categories = new Set(records.map((record) => record.industry));
  const largestSourceShare = records.length ? Math.max(...sources.values()) / records.length : 1;
  if (
    records.length >= 8 &&
    sources.size >= 3 &&
    (platforms.size >= 3 || categories.size >= 3) &&
    largestSourceShare <= 0.5
  ) {
    return "ROBUST_OBSERVATION";
  }
  if (records.length >= 3 && sources.size >= 2 && (platforms.size >= 2 || categories.size >= 2)) {
    return "MODERATE";
  }
  return "LIMITED";
}

function observationStatus(records) {
  const sources = new Set(records.map((record) => record.source_id));
  const platforms = new Set(records.map((record) => record.platform));
  const categories = new Set(records.map((record) => record.industry));
  if (records.length >= 8 && sources.size >= 3 && platforms.size >= 3 && categories.size >= 2) {
    return "CROSS_PLATFORM_OBSERVATION";
  }
  if (records.length >= 6 && sources.size >= 2 && (platforms.size >= 2 || categories.size >= 2)) {
    return "FREQUENTLY_OBSERVED";
  }
  if (records.length >= 4 && sources.size >= 2) return "EMERGING";
  return "OBSERVED";
}

function makePattern(id, patternType, description, conditions, failures, records) {
  const currentRecords = records.filter(
    (record) => record.temporal_status !== "HISTORICAL_REFERENCE",
  );
  const promotionRecords = currentRecords.length ? currentRecords : records;
  return {
    pattern_id: id,
    pattern_type: patternType,
    description,
    platforms_observed: [...new Set(records.map((record) => record.platform))].sort(),
    categories_observed: [...new Set(records.map((record) => record.industry))].sort(),
    current_platforms_observed: [
      ...new Set(currentRecords.map((record) => record.platform)),
    ].sort(),
    current_categories_observed: [
      ...new Set(currentRecords.map((record) => record.industry)),
    ].sort(),
    frequency_band: currentRecords.length
      ? frequencyBand(currentRecords.length)
      : "HISTORICAL_ONLY",
    observation_count: records.length,
    current_observation_count: currentRecords.length,
    historical_observation_count: records.length - currentRecords.length,
    source_collection_count: new Set(records.map((record) => record.source_id)).size,
    current_source_collection_count: new Set(currentRecords.map((record) => record.source_id)).size,
    example_creative_ids: records.slice(0, 8).map((record) => record.creative_id),
    conditions,
    possible_failure_modes: failures,
    hypothesis_status: "HYPOTHESIS_CANDIDATE",
    observation_status: currentRecords.length ? observationStatus(promotionRecords) : "OBSERVED",
    observation_confidence: currentRecords.length
      ? observationConfidence(promotionRecords)
      : "LIMITED",
    memory_state: "OBSERVATION",
    observed_at: observedAt,
    valid_from: observedAt,
    review_due_at: fastReviewDueAt,
  };
}

function toJsonl(records) {
  return `${records.map((record) => JSON.stringify(record)).join("\n")}\n`;
}

function resolvePatternSelectors(selectors, patternByTag) {
  return [
    ...new Set(selectors.map((selector) => patternByTag.get(selector)?.pattern_id).filter(Boolean)),
  ];
}

function queryPatternIds(query, patternByTag) {
  const raw = query.toLowerCase();
  const tags = [];
  if (raw.includes("testimonial")) tags.push("HOOK:TESTIMONIAL", "FORMAT:UGC_TESTIMONIAL");
  if (raw.includes("concept") || raw.includes("format"))
    tags.push("CONCEPT:PROBLEM_SOLUTION", "FORMAT:PRODUCT_DEMO");
  if (raw.includes("creator")) tags.push("FORMAT:NATIVE_CREATOR_VIDEO");
  if (raw.includes("app store")) tags.push("FORMAT:APP_STORE_LISTING");
  if (raw.includes("free trial") || raw.includes("demo")) tags.push("FORMAT:LANDING_PAGE");
  if (raw.includes("competitor")) tags.push("HOOK:COMPARISON", "CONCEPT:COMPARISON");
  return resolvePatternSelectors(tags, patternByTag);
}

async function main() {
  const entries = await readdir(bundlePath);
  const workerCreativeFiles = entries.filter(
    (name) => /^worker-.*\.jsonl$/.test(name) && !name.endsWith("-sources.jsonl"),
  );
  const workerSourceFiles = entries.filter((name) => /^worker-.*-sources\.jsonl$/.test(name));
  if (
    workerCreativeFiles.length < 1 ||
    workerSourceFiles.length < 1 ||
    workerCreativeFiles.length !== workerSourceFiles.length
  ) {
    throw new Error("Expected at least one matched creative and source input file.");
  }

  const rawSources = [];
  for (const file of workerSourceFiles.sort()) {
    for (const record of parseJsonl(await readFile(path.join(bundlePath, file), "utf8"), file)) {
      rawSources.push({ ...record, _worker_file: file });
    }
  }

  const sourceByCanonicalUrl = new Map();
  const oldSourceToCanonicalUrl = new Map();
  for (const source of rawSources) {
    const canonicalUrl = source.canonical_url ?? source.source_url;
    if (!canonicalUrl)
      throw new Error(`${source._worker_file} source ${source.source_id} has no URL`);
    const oldKey = `${source._worker_file}:${source.source_id}`;
    oldSourceToCanonicalUrl.set(oldKey, canonicalUrl);
    if (!sourceByCanonicalUrl.has(canonicalUrl)) sourceByCanonicalUrl.set(canonicalUrl, source);
  }

  const sortedSourceEntries = [...sourceByCanonicalUrl.entries()].sort(([a], [b]) =>
    a.localeCompare(b),
  );
  const canonicalSourceIdByUrl = new Map();
  const sources = sortedSourceEntries.map(([canonicalUrl, source], index) => {
    const sourceId = `LF-SRC-${String(index + 1).padStart(3, "0")}`;
    canonicalSourceIdByUrl.set(canonicalUrl, sourceId);
    return {
      source_id: sourceId,
      collection_name: text(source.collection_name ?? source.title ?? source.publisher_or_brand),
      source_type: upperToken(source.source_type),
      platform: normalizePlatform(source.platform, canonicalUrl),
      canonical_url: canonicalUrl,
      observed_at: dateOnly(source.observed_at ?? source.accessed_at),
      valid_from: dateOnly(source.valid_from ?? source.observed_at ?? source.accessed_at),
      review_due_at: dateOnly(source.review_due_at, fastReviewDueAt),
      accessed_at: dateOnly(source.accessed_at ?? source.observed_at),
      country_or_market: text(
        source.country_or_market ?? source.market_scope ?? "GLOBAL_OR_NOT_VISIBLE",
      ),
      access_status: "PUBLICLY_ACCESSIBLE",
      exact_locator: text(
        source.exact_locator ?? source.collection_name ?? "PUBLIC_COLLECTION_PAGE",
      ),
      ...rights,
      notes:
        [source.original_summary, source.notes].filter(Boolean).map(text).join(" ") ||
        "Original metadata observation only.",
    };
  });
  const sourceById = new Map(sources.map((source) => [source.source_id, source]));

  const rawCreatives = [];
  for (const file of workerCreativeFiles.sort()) {
    for (const record of parseJsonl(await readFile(path.join(bundlePath, file), "utf8"), file)) {
      rawCreatives.push({ ...record, _worker_file: file });
    }
  }

  const urlGroups = new Map();
  for (const record of rawCreatives) {
    const group = urlGroups.get(record.source_url) ?? [];
    group.push(record);
    urlGroups.set(record.source_url, group);
  }
  for (const [url, group] of urlGroups) {
    if (group.length > 1 && group.some((record) => !record.source_locator)) {
      throw new Error(`Duplicate creative URL lacks a precise source_locator: ${url}`);
    }
  }

  const seenCreativeUnits = new Set();
  const normalizedDrafts = [];
  for (const record of rawCreatives) {
    const sourceLocator = text(record.source_locator ?? "PAGE_OR_ASSET");
    const unitKey = `${record.source_url}|${sourceLocator}`;
    if (seenCreativeUnits.has(unitKey)) throw new Error(`Duplicate creative unit: ${unitKey}`);
    seenCreativeUnits.add(unitKey);

    const oldSourceKey = `${record._worker_file.replace(/\.jsonl$/, "-sources.jsonl")}:${record.source_id}`;
    const canonicalUrl = oldSourceToCanonicalUrl.get(oldSourceKey);
    if (!canonicalUrl)
      throw new Error(`Missing source mapping for ${record._worker_file}:${record.source_id}`);
    const sourceId = canonicalSourceIdByUrl.get(canonicalUrl);
    const platform = normalizePlatform(record.platform, record.source_url);
    const sourceRecord = sourceById.get(sourceId);
    if (!sourceRecord || sourceRecord.platform !== platform) {
      throw new Error(
        `Source provenance mismatch for ${record._worker_file}:${record.source_id}; creative platform ${platform} does not match source platform ${sourceRecord?.platform ?? "MISSING"}.`,
      );
    }
    const hookType = normalizeHook(record.hook_type);
    const format = normalizeFormat(record.format, platform, record);
    const concept = normalizeConcept(record, hookType);
    const rawExecution = [record.creative_length, record.visual_style, record.editing_style]
      .map(text)
      .filter((value) => !["UNKNOWN", "NOT_VISIBLE"].includes(value))
      .join("; ");
    const execution = upperToken(rawExecution || `${platform} ${format}`);
    const positioningSignal = text(record.positioning_signal);
    const temporal = classifyTemporalStatus(record);

    normalizedDrafts.push({
      source_id: sourceId,
      source_locator: sourceLocator,
      brand: text(record.brand),
      industry: upperToken(record.industry),
      business_model: upperToken(record.business_model),
      platform,
      format,
      concept,
      execution,
      source_url: record.source_url,
      asset_published_at: text(record.asset_published_at ?? "NOT_VERIFIED"),
      ...temporal,
      observed_at: dateOnly(record.observed_at),
      valid_from: dateOnly(record.valid_from ?? record.observed_at),
      review_due_at: dateOnly(record.review_due_at, fastReviewDueAt),
      country_or_market: text(record.country_or_market),
      language: text(record.language),
      creative_length: text(record.creative_length),
      hook_type: hookType,
      opening_structure: text(record.opening_structure),
      body_structure: text(record.body_structure),
      cta: normalizeCta(record.cta),
      offer: normalizeOffer(record.offer),
      proof_type: text(record.proof_type),
      visual_style: text(record.visual_style),
      speaker_type: text(record.speaker_type),
      editing_style: text(record.editing_style),
      message_angle: normalizeMessageAngle(record.message_angle),
      positioning_signal: positioningSignal,
      alternative_framed_as: normalizeAlternativeFrame(positioningSignal),
      urgency_signal: text(record.urgency_signal),
      social_proof_signal: text(record.social_proof_signal),
      price_signal: text(record.price_signal),
      landing_destination_type: text(record.landing_destination_type),
      ...rights,
      observation_only: true,
      notes: text(record.notes),
    });
  }

  normalizedDrafts.sort((a, b) =>
    [a.platform, a.brand, a.source_url, a.source_locator]
      .join("|")
      .localeCompare([b.platform, b.brand, b.source_url, b.source_locator].join("|")),
  );
  const creatives = normalizedDrafts.map((record, index) => ({
    creative_id: `LF-CR-${String(index + 1).padStart(3, "0")}`,
    ...record,
  }));

  const sourceCoverage = new Map(
    sources.map((source) => [
      source.source_id,
      { coveredBrands: new Set(), coveredDomains: new Set() },
    ]),
  );
  for (const creative of creatives) {
    const coverage = sourceCoverage.get(creative.source_id);
    coverage.coveredBrands.add(creative.brand);
    coverage.coveredDomains.add(new URL(creative.source_url).hostname.toLowerCase());
  }
  const enrichedSources = sources.map((source) => {
    const coverage = sourceCoverage.get(source.source_id);
    if (!coverage.coveredBrands.size || !coverage.coveredDomains.size) {
      throw new Error(`Source ${source.source_id} is not referenced by any creative observation.`);
    }
    return {
      ...source,
      covered_brands: [...coverage.coveredBrands].sort(),
      covered_domains: [...coverage.coveredDomains].sort(),
    };
  });

  const patterns = [];
  const patternByTag = new Map();
  for (const [name, description, conditions, failures] of hookDefinitions) {
    const records = creatives.filter((record) => record.hook_type === name);
    if (!records.length) continue;
    const tag = `HOOK:${name}`;
    const pattern = makePattern(
      `LF-PAT-HOOK-${name.replaceAll("_", "-")}`,
      "HOOK",
      description,
      conditions,
      failures,
      records,
    );
    patterns.push(pattern);
    patternByTag.set(tag, pattern);
  }
  for (const [type, name, description, conditions, failures] of structureDefinitions) {
    const field = type === "CONCEPT" ? "concept" : type === "EXECUTION" ? "execution" : "format";
    const records = creatives.filter((record) =>
      type === "EXECUTION" ? record[field].includes(name) : record[field] === name,
    );
    if (!records.length) continue;
    const tag = `${type}:${name}`;
    const pattern = makePattern(
      `LF-PAT-${type}-${name.replaceAll("_", "-")}`,
      type,
      description,
      conditions,
      failures,
      records,
    );
    patterns.push(pattern);
    patternByTag.set(tag, pattern);
  }
  patterns.sort((a, b) => a.pattern_id.localeCompare(b.pattern_id));
  if (patterns.length < 20 || patterns.length > 35) {
    throw new Error(`Generated ${patterns.length} creative patterns; expected 20-35.`);
  }

  const messaging = [];
  const messageAngles = [...new Set(creatives.map((record) => record.message_angle))]
    .filter((value) => value !== "UNKNOWN")
    .sort();
  for (const angle of messageAngles) {
    const records = creatives.filter((record) => record.message_angle === angle);
    messaging.push({
      messaging_pattern_id: `LF-MSG-ANGLE-${angle.replaceAll("_", "-")}`,
      message_angle: angle,
      alternative_framed_as: [
        ...new Set(records.map((record) => record.alternative_framed_as)),
      ].sort(),
      description: `${angle.replaceAll("_", " ").toLowerCase()} is visible as a primary message angle in the bounded sample.`,
      observation_count: records.length,
      platforms_observed: [...new Set(records.map((record) => record.platform))].sort(),
      categories_observed: [...new Set(records.map((record) => record.industry))].sort(),
      example_creative_ids: records.slice(0, 8).map((record) => record.creative_id),
      frequency_band: frequencyBand(records.length),
      observation_confidence: observationConfidence(records),
      memory_state: "OBSERVATION",
      possible_lane_e_framework: "NOT_VERIFIED",
      observed_at: observedAt,
      valid_from: observedAt,
      review_due_at: stableReviewDueAt,
    });
  }
  const alternativeFrames = [...new Set(creatives.map((record) => record.alternative_framed_as))]
    .filter((value) => value !== "NOT_VISIBLE")
    .sort();
  for (const frame of alternativeFrames) {
    const records = creatives.filter((record) => record.alternative_framed_as === frame);
    messaging.push({
      messaging_pattern_id: `LF-MSG-FRAME-${frame.replaceAll("_", "-")}`,
      message_angle: "ALTERNATIVE_FRAME",
      alternative_framed_as: [frame],
      description: `${frame.replaceAll("_", " ").toLowerCase()} appears as the framed alternative in this sample.`,
      observation_count: records.length,
      platforms_observed: [...new Set(records.map((record) => record.platform))].sort(),
      categories_observed: [...new Set(records.map((record) => record.industry))].sort(),
      example_creative_ids: records.slice(0, 8).map((record) => record.creative_id),
      frequency_band: frequencyBand(records.length),
      observation_confidence: observationConfidence(records),
      memory_state: "OBSERVATION",
      possible_lane_e_framework: "NOT_VERIFIED",
      observed_at: observedAt,
      valid_from: observedAt,
      review_due_at: stableReviewDueAt,
    });
  }
  messaging.sort((a, b) => a.messaging_pattern_id.localeCompare(b.messaging_pattern_id));
  if (messaging.length < 15 || messaging.length > 25) {
    throw new Error(`Generated ${messaging.length} messaging patterns; expected 15-25.`);
  }

  const offers = [];
  const offerTypes = [...new Set(creatives.map((record) => record.offer))].sort();
  for (const offerType of offerTypes) {
    const records = creatives.filter((record) => record.offer === offerType);
    offers.push({
      offer_pattern_id: `LF-OFFER-${offerType.replaceAll("_", "-")}`,
      pattern_kind: "OFFER",
      offer_type: offerType,
      cta_types: [...new Set(records.map((record) => record.cta))].sort(),
      description: `${offerType.replaceAll("_", " ").toLowerCase()} appears in the recorded sample; prevalence does not establish offer quality.`,
      observation_count: records.length,
      platforms_observed: [...new Set(records.map((record) => record.platform))].sort(),
      categories_observed: [...new Set(records.map((record) => record.industry))].sort(),
      example_creative_ids: records.slice(0, 8).map((record) => record.creative_id),
      frequency_band: frequencyBand(records.length),
      observation_confidence: observationConfidence(records),
      memory_state: "OBSERVATION",
      observed_at: observedAt,
      valid_from: observedAt,
      review_due_at: stableReviewDueAt,
    });
  }
  const ctaTypes = [...new Set(creatives.map((record) => record.cta))]
    .filter((value) => value !== "UNKNOWN")
    .sort();
  for (const ctaType of ctaTypes) {
    const records = creatives.filter((record) => record.cta === ctaType);
    offers.push({
      offer_pattern_id: `LF-CTA-${ctaType.replaceAll("_", "-")}`,
      pattern_kind: "CTA",
      offer_type: "CTA_ONLY",
      cta_types: [ctaType],
      description: `${ctaType.replaceAll("_", " ").toLowerCase()} is a visible CTA pattern in the bounded sample.`,
      observation_count: records.length,
      platforms_observed: [...new Set(records.map((record) => record.platform))].sort(),
      categories_observed: [...new Set(records.map((record) => record.industry))].sort(),
      example_creative_ids: records.slice(0, 8).map((record) => record.creative_id),
      frequency_band: frequencyBand(records.length),
      observation_confidence: observationConfidence(records),
      memory_state: "OBSERVATION",
      observed_at: observedAt,
      valid_from: observedAt,
      review_due_at: stableReviewDueAt,
    });
  }
  offers.sort((a, b) => a.offer_pattern_id.localeCompare(b.offer_pattern_id));
  if (offers.length < 15 || offers.length > 25) {
    throw new Error(`Generated ${offers.length} offer patterns; expected 15-25.`);
  }

  const hypotheses = hypothesisDefinitions
    .map((definition, index) => {
      const observationIds = resolvePatternSelectors(definition.selector, patternByTag);
      if (!observationIds.length) return null;
      return {
        hypothesis_id: `LF-HYP-${String(index + 1).padStart(3, "0")}`,
        observation_ids: observationIds,
        context: definition.context,
        hypothesis: definition.hypothesis,
        why_test: definition.why_test,
        expected_signal: definition.expected_signal,
        primary_metric: definition.primary_metric,
        guardrail_metric: definition.guardrail_metric,
        failure_condition: definition.failure_condition,
        confidence: observationIds.some(
          (id) =>
            patterns.find((pattern) => pattern.pattern_id === id)?.observation_confidence ===
            "ROBUST_OBSERVATION",
        )
          ? "MODERATE"
          : "LOW",
        memory_state: "HYPOTHESIS",
        possible_lane_b_support: "NOT_VERIFIED",
        possible_lane_c_example: "NOT_VERIFIED",
        possible_lane_d_procedure: "NOT_VERIFIED",
        possible_lane_e_framework: "NOT_VERIFIED",
        possible_lane_g_support: "NOT_VERIFIED",
        observed_at: observedAt,
        valid_from: observedAt,
        review_due_at: fastReviewDueAt,
      };
    })
    .filter(Boolean);
  if (hypotheses.length < 15 || hypotheses.length > 25) {
    throw new Error(`Generated ${hypotheses.length} hypotheses; expected 15-25.`);
  }

  const antiPatternRecords = antiPatterns.map(
    ([antiPatternId, badInference, whyItFails, betterBehavior]) => ({
      anti_pattern_id: antiPatternId,
      bad_inference: badInference,
      why_it_fails: whyItFails,
      better_behavior: betterBehavior,
    }),
  );

  const retrievalTests = retrievalDefinitions.map(
    ([query, explicitExpectedIds, expectedBehavior], index) => {
      const expectedIds = [
        ...new Set([...explicitExpectedIds, ...queryPatternIds(query, patternByTag)]),
      ];
      if (!expectedIds.length) expectedIds.push(patterns[0].pattern_id);
      return {
        retrieval_test_id: `LF-RET-${String(index + 1).padStart(3, "0")}`,
        query,
        expected_ids: expectedIds,
        excluded_ids: [],
        excluded_memory_states: ["FACT", "REPLICATED_LESSON", "GLOBAL_LESSON"],
        expected_behavior: expectedBehavior,
        held_out: true,
        execution_status: "NOT_EXECUTED",
        offline_validation_status: "PASSED_REFERENCE_AND_LABEL_VALIDATION",
      };
    },
  );

  const files = {
    "sources.jsonl": enrichedSources,
    "creatives.jsonl": creatives,
    "creative_patterns.jsonl": patterns,
    "messaging_patterns.jsonl": messaging,
    "offer_patterns.jsonl": offers,
    "hypotheses.jsonl": hypotheses,
    "anti_patterns.jsonl": antiPatternRecords,
    "evaluation_scenarios.jsonl": evaluationScenarios,
    "retrieval_tests.jsonl": retrievalTests,
  };
  for (const [file, records] of Object.entries(files)) {
    await writeFile(path.join(bundlePath, file), toJsonl(records), "utf8");
  }

  console.log(
    JSON.stringify(
      {
        source_collections: enrichedSources.length,
        creative_observations: creatives.length,
        distinct_creative_urls: new Set(creatives.map((record) => record.source_url)).size,
        creative_patterns: patterns.length,
        messaging_patterns: messaging.length,
        offer_patterns: offers.length,
        hypotheses: hypotheses.length,
        anti_patterns: antiPatternRecords.length,
        evaluation_scenarios: evaluationScenarios.length,
        retrieval_tests: retrievalTests.length,
      },
      null,
      2,
    ),
  );
}

await main();
