import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  A1_GOOGLE_COVERAGE_CONTRACT_COUNT,
  A1_GOOGLE_COVERAGE_CONTRACT_SHA256,
  A1_GOOGLE_COVERAGE_CONTRACT_VERSION,
  atomicCoverageDefinitions,
} from "../lib/marketing-core/lane-a/a1-google-coverage-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defaultDirectory = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a1");
const a0Directory = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a0");
const canonicalArtifactFiles = [
  "search_queries.jsonl",
  "sources.jsonl",
  "cross_pack_references.jsonl",
  "platform_metric_mappings.jsonl",
  "coverage_matrix.jsonl",
  "lifecycle_records.jsonl",
  "claims.jsonl",
  "evidence.jsonl",
  "qualifications.jsonl",
  "challenge_records.jsonl",
  "held_out_scenarios.jsonl",
  "retrieval_tests.jsonl",
];
const idFields = {
  "search_queries.jsonl": "query_id",
  "sources.jsonl": "source_id",
  "cross_pack_references.jsonl": "reference_id",
  "platform_metric_mappings.jsonl": "mapping_id",
  "coverage_matrix.jsonl": "coverage_topic_id",
  "lifecycle_records.jsonl": "lifecycle_id",
  "claims.jsonl": "claim_id",
  "evidence.jsonl": "evidence_id",
  "qualifications.jsonl": "qualification_id",
  "challenge_records.jsonl": "challenge_id",
  "held_out_scenarios.jsonl": "scenario_id",
  "retrieval_tests.jsonl": "retrieval_test_id",
};
const filesWithoutSubpackField = new Set(["evidence.jsonl"]);
const referencedFileByKind = new Map([
  ["REUSED_OFFICIAL_SOURCE_VERSION", "sources.jsonl"],
  ["STABLE_CANONICAL_EVENT_ID", "canonical_events.jsonl"],
  ["STABLE_CANONICAL_ATTRIBUTION_ID", "attribution_terms.jsonl"],
]);
const expectedPermissions = {
  store_metadata: true,
  store_original_summary: true,
  store_short_excerpt: false,
  store_full_text: false,
  create_embeddings: false,
  fine_tune: false,
  redistribute: false,
  commercial_internal_use: false,
};
const expectedCoverageContract = {
  version: "A1_GOOGLE_COVERAGE_V3",
  topicCount: 164,
  sha256: "a2f111af3ae7a5ccbe39262688ea7ed3c2bd8b814fa36cf1629c4d83b77fd18f",
};
const requiredA0SourceReferences = new Map([
  ["MC-A0-SRC-001", "MC-A0-SRC-001:2026-08-22"],
  ["MC-A0-SRC-002", "MC-A0-SRC-002:2026-08-22"],
  ["MC-A0-SRC-004", "MC-A0-SRC-004:2026-08-22"],
  ["MC-A0-SRC-009", "MC-A0-SRC-009:2026-08-22"],
]);
const establishedDates = new Map([
  ["MC-A1-SRC-008", "2026-08-03"],
  ["MC-A1-SRC-023", "2025-12-10"],
  ["MC-A1-SRC-029", "2026-04-08"],
  ["MC-A1-SRC-032", "2026-06-01"],
  ["MC-A1-SRC-033", "2025-08-28"],
  ["MC-A1-SRC-064", "2026-08-19"],
  ["MC-A1-SRC-065", "2026-08-19"],
  ["MC-A1-SRC-069", "2025-12-10"],
  ["MC-A1-SRC-085", "2026-08-17"],
]);
const expectedSourceTitles = new Map([
  ["MC-A1-SRC-001", "Choose the right campaign type"],
  ["MC-A1-SRC-002", "About campaign objectives in Google Ads"],
  ["MC-A1-SRC-003", 'About the "Experiments" page (formerly drafts and experiments)'],
  ["MC-A1-SRC-004", "About consent mode modeling"],
  ["MC-A1-SRC-005", "Quick start"],
  ["MC-A1-SRC-006", "Understand the Google Ads Access Model"],
  ["MC-A1-SRC-007", "Google Ads Query Language"],
  ["MC-A1-SRC-008", "Batch Processing"],
  ["MC-A1-SRC-009", "API Limits and Quotas"],
  ["MC-A1-SRC-010", "Deprecation and sunset"],
  ["MC-A1-SRC-011", "Change Event"],
  ["MC-A1-SRC-012", "About events"],
  ["MC-A1-SRC-013", "Measure ecommerce"],
  ["MC-A1-SRC-014", "About key events"],
  ["MC-A1-SRC-015", "[GA4] About custom dimensions and metrics"],
  ["MC-A1-SRC-016", "[GA4] Set up cross-domain measurement"],
  ["MC-A1-SRC-017", "[GA4] Google Analytics 360 (Google Analytics 4 Properties)"],
  ["MC-A1-SRC-018", "[GA4] Filter out internal traffic"],
  ["MC-A1-SRC-019", "An introduction to server-side tagging"],
  ["MC-A1-SRC-020", "Understand JavaScript SEO Basics"],
  ["MC-A1-SRC-021", "Build and Submit a Sitemap"],
  ["MC-A1-SRC-022", "About Target CPA bidding"],
  ["MC-A1-SRC-023", "Understanding Core Web Vitals and Google search results"],
  ["MC-A1-SRC-024", "Manual actions report"],
  ["MC-A1-SRC-025", "Localized Versions of your Pages"],
  ["MC-A1-SRC-026", "Performance report (Search results): Dimensions and data groupings"],
  ["MC-A1-SRC-027", "Product data specification"],
  ["MC-A1-SRC-028", "Free listings for products"],
  ["MC-A1-SRC-029", "REST Resource: accounts.productInputs"],
  ["MC-A1-SRC-030", "Promotions data specification"],
  ["MC-A1-SRC-031", "About video ad formats"],
  ["MC-A1-SRC-032", "API Reference"],
  ["MC-A1-SRC-033", "API Reference"],
  ["MC-A1-SRC-034", "How Content ID works"],
  ["MC-A1-SRC-035", "About content suitability"],
  ["MC-A1-SRC-036", "Set up enhanced conversions for web using the Google tag"],
  ["MC-A1-SRC-037", "Configure Google Tag Manager for enhanced conversions for leads"],
  ["MC-A1-SRC-038", "About primary and secondary conversion actions"],
  ["MC-A1-SRC-039", "About Customer Match"],
  ["MC-A1-SRC-040", "Monitor events in DebugView"],
  ["MC-A1-SRC-041", "Check product visibility and status in Merchant Center"],
  ["MC-A1-SRC-042", "About ad formats available in different campaign types"],
  ["MC-A1-SRC-043", "Asset groups: Definition"],
  ["MC-A1-SRC-044", "About conversion adjustments"],
  ["MC-A1-SRC-045", "Add keywords"],
  ["MC-A1-SRC-046", "About Manual CPC bidding"],
  ["MC-A1-SRC-047", "About Target impression share bidding"],
  ["MC-A1-SRC-048", "About average daily budgets"],
  ["MC-A1-SRC-049", "Link shared budgets to portfolio bid strategies"],
  ["MC-A1-SRC-050", "Duration of the learning period for campaigns and what affects it"],
  ["MC-A1-SRC-051", "About phone call conversion tracking"],
  ["MC-A1-SRC-052", "About mobile app conversion tracking"],
  ["MC-A1-SRC-053", "About store visit conversions"],
  ["MC-A1-SRC-054", "About cross-account conversion tracking"],
  ["MC-A1-SRC-055", "About the search terms report"],
  ["MC-A1-SRC-056", "About optimized targeting"],
  ["MC-A1-SRC-057", "Target ads to geographic locations"],
  ["MC-A1-SRC-058", "About demographic targeting"],
  ["MC-A1-SRC-059", "About placement targeting"],
  ["MC-A1-SRC-060", "About assets"],
  ["MC-A1-SRC-061", "About asset-level metrics"],
  ["MC-A1-SRC-062", "About text customization in Search campaigns"],
  ["MC-A1-SRC-063", "Create A/B experiments for Demand Gen campaigns"],
  ["MC-A1-SRC-064", "Mutating Resources"],
  ["MC-A1-SRC-065", "Resource Service Mutates"],
  ["MC-A1-SRC-066", "[GA4] Get started with Explorations"],
  ["MC-A1-SRC-067", "[GA4] Identify unwanted referrals"],
  ["MC-A1-SRC-068", "Mobile site and mobile-first indexing best practices"],
  ["MC-A1-SRC-069", "Share your product data with Google"],
  ["MC-A1-SRC-070", "Spam policies for Google web search"],
  ["MC-A1-SRC-071", "Local inventory data specification"],
  ["MC-A1-SRC-072", "Pickup"],
  ["MC-A1-SRC-073", "Dimensions"],
  ["MC-A1-SRC-074", "Editorial"],
  ["MC-A1-SRC-075", "Google Display Ads campaigns have a new home in Demand Gen"],
  ["MC-A1-SRC-076", "About Target ROAS bidding"],
  ["MC-A1-SRC-077", "About Maximize conversions bidding"],
  ["MC-A1-SRC-078", "About Maximize conversion value bidding"],
  ["MC-A1-SRC-079", "About Maximize clicks bidding"],
  ["MC-A1-SRC-080", "About audience segments"],
  ["MC-A1-SRC-081", "Show local search ads on Google Maps"],
  ["MC-A1-SRC-082", "About account-default conversion goals"],
  ["MC-A1-SRC-083", "About campaign-specific conversion goals"],
  ["MC-A1-SRC-084", "About certainty of lift"],
  ["MC-A1-SRC-085", "Metrics"],
  ["MC-A1-SRC-086", "What are impressions, position, and clicks?"],
  ["MC-A1-SRC-087", "About YouTube ads and view metrics"],
]);
const expectedMutableHelpCenterUrls = new Map([
  ["MC-A1-SRC-014", "https://support.google.com/analytics/answer/9267568?hl=en"],
  ["MC-A1-SRC-015", "https://support.google.com/analytics/answer/14240153?hl=en"],
  ["MC-A1-SRC-035", "https://support.google.com/google-ads/answer/12764663?hl=en"],
]);
const requiredExperimentSourceChains = new Map([
  ["MC-A1-CLM-127", "MC-A1-SRC-003"],
  ["MC-A1-CLM-133", "MC-A1-SRC-084"],
]);
const requiredMetricMappingChains = new Map([
  [
    "MC-A1-MAP-001",
    {
      platform: "Google Ads",
      platformMetric: "clicks",
      targetKind: "CANONICAL_EVENT",
      canonicalEventId: "MC-A0-EVT-CLICK",
      canonicalAttributionId: null,
      claimId: "MC-A1-CLM-199",
      claimType: "GOOGLE_ADS_API_CLICKS_METRIC_DEFINITION",
      evidenceId: "MC-A1-EVD-199",
      sourceId: "MC-A1-SRC-085",
      locator:
        "Fields: `clicks` (The number of clicks); `all_conversions` (all conversions regardless of include_in_conversions_metric); `conversions` (only conversion actions with include_in_conversions_metric set to true); Footer: Last updated 2026-08-17 UTC.",
      mappingRuleTerms: ["metrics.clicks", "not an owned-site landing-page visit"],
      nonEquivalentTo: ["MC-A0-EVT-LANDING_PAGE_VISIT"],
    },
  ],
  [
    "MC-A1-MAP-002",
    {
      platform: "Google Ads",
      platformMetric: "reported conversions",
      targetKind: "NONE",
      canonicalEventId: null,
      canonicalAttributionId: null,
      claimId: "MC-A1-CLM-200",
      claimType: "GOOGLE_ADS_API_REPORTED_CONVERSIONS_METRIC_DEFINITION",
      evidenceId: "MC-A1-EVD-200",
      sourceId: "MC-A1-SRC-085",
      locator:
        "Fields: `clicks` (The number of clicks); `all_conversions` (all conversions regardless of include_in_conversions_metric); `conversions` (only conversion actions with include_in_conversions_metric set to true); Footer: Last updated 2026-08-17 UTC.",
      mappingRuleTerms: [
        "metrics.conversions and metrics.all_conversions",
        "included conversion actions",
        "business definition",
      ],
      nonEquivalentTo: [
        "MC-A0-EVT-PURCHASE",
        "MC-A0-EVT-CONTRIBUTION_MARGIN",
        "MC-A0-EVT-RETAINED_CUSTOMER",
      ],
    },
  ],
  [
    "MC-A1-MAP-003",
    {
      platform: "Google Analytics 4",
      platformMetric: "purchase event",
      targetKind: "CANONICAL_EVENT",
      canonicalEventId: "MC-A0-EVT-PURCHASE",
      canonicalAttributionId: null,
      claimId: "MC-A1-CLM-014",
      claimType: "GA4_ECOMMERCE_MECHANICS",
      evidenceId: "MC-A1-EVD-014",
      sourceId: "MC-A1-SRC-013",
      locator:
        "Sections: Make a purchase or refund; ecommerce event reference; purchase parameters; items array.",
      mappingRuleTerms: ["property-specific purchase definition", "accounting reconciliation"],
      nonEquivalentTo: ["MC-A0-EVT-CONTRIBUTION_MARGIN", "MC-A0-EVT-OFFLINE_CONVERSION"],
    },
  ],
  [
    "MC-A1-MAP-004",
    {
      platform: "Google Analytics 4",
      platformMetric: "key event",
      targetKind: "NONE",
      canonicalEventId: null,
      canonicalAttributionId: null,
      claimId: "MC-A1-CLM-015",
      claimType: "GA4_KEY_EVENT_MECHANICS",
      evidenceId: "MC-A1-EVD-015",
      sourceId: "MC-A1-SRC-014",
      locator:
        "Sections: What is a key event?; Event → Key Event; Report on key events; Attribute credit to touchpoints; Create conversions with Google Analytics key events.",
      mappingRuleTerms: ["configuration state", "versioned business definition"],
      nonEquivalentTo: ["MC-A0-EVT-QUALIFIED_LEAD", "MC-A0-EVT-PURCHASE", "MC-A0-EVT-ACTIVATION"],
    },
  ],
  [
    "MC-A1-MAP-005",
    {
      platform: "YouTube Ads",
      platformMetric: "TrueView views",
      targetKind: "CANONICAL_EVENT",
      canonicalEventId: "MC-A0-EVT-VIEW",
      canonicalAttributionId: null,
      claimId: "MC-A1-CLM-201",
      claimType: "YOUTUBE_TRUEVIEW_VIEW_METRIC_DEFINITION",
      evidenceId: "MC-A1-EVD-201",
      sourceId: "MC-A1-SRC-087",
      locator:
        "Heading: About YouTube ads and view metrics; notice: Views renamed TrueView views as of October 2025; section Understanding fundamental video metrics > TrueView views; format-specific counting bullets for skippable in-stream, in-feed, and YouTube Shorts; note that bumper and non-skippable in-stream do not count TrueView views.",
      mappingRuleTerms: ["format-specific counting threshold", "platform-defined view concept"],
      nonEquivalentTo: ["MC-A0-EVT-IMPRESSION", "MC-A0-EVT-PURCHASE"],
    },
  ],
  [
    "MC-A1-MAP-006",
    {
      platform: "Google Search Console",
      platformMetric: "Search result clicks",
      targetKind: "CANONICAL_EVENT",
      canonicalEventId: "MC-A0-EVT-CLICK",
      canonicalAttributionId: null,
      claimId: "MC-A1-CLM-202",
      claimType: "SEARCH_CONSOLE_CLICKS_METRIC_DEFINITION",
      evidenceId: "MC-A1-EVD-202",
      sourceId: "MC-A1-SRC-086",
      locator:
        "Sections: What is a click?; click to a page outside Google Search, Discover, or News; repeated same-link and different-link counting; What URL is data assigned to?; canonical-URL assignment for click data.",
      mappingRuleTerms: ["result-type-specific counting", "not Google Ads clicks"],
      nonEquivalentTo: ["MC-A0-EVT-LANDING_PAGE_VISIT"],
    },
  ],
  [
    "MC-A1-MAP-007",
    {
      platform: "Google Ads API",
      platformMetric: "offline conversion upload",
      targetKind: "CANONICAL_EVENT",
      canonicalEventId: "MC-A0-EVT-OFFLINE_CONVERSION",
      canonicalAttributionId: null,
      claimId: "MC-A1-CLM-012",
      claimType: "OFFLINE_CONVERSION_ACCESS_LIMIT",
      evidenceId: "MC-A1-EVD-012",
      sourceId: "MC-A0-SRC-009",
      locator:
        "Warning: Starting June 15, 2026; Section: Populate ClickConversion objects > order_id; Section: Troubleshooting > Debug common errors > DUPLICATE_ORDER_ID; Footer: Last updated 2026-08-19 UTC.",
      mappingRuleTerms: [
        "offline-conversion transport context",
        "not automatically a customer-value outcome",
      ],
      nonEquivalentTo: ["MC-A0-EVT-PURCHASE", "MC-A0-EVT-CONTRIBUTION_MARGIN"],
    },
  ],
  [
    "MC-A1-MAP-008",
    {
      platform: "Google Analytics 4",
      platformMetric: "attribution credit",
      targetKind: "CANONICAL_ATTRIBUTION",
      canonicalEventId: null,
      canonicalAttributionId: "MC-A0-ATT-ANALYTICS_ATTRIBUTION",
      claimId: "MC-A1-CLM-021",
      claimType: "ATTRIBUTION_NON_INCREMENTALITY",
      evidenceId: "MC-A1-EVD-021",
      sourceId: "MC-A0-SRC-004",
      locator: "Sections: Overview; Data-driven attribution; Paid and organic last click.",
      mappingRuleTerms: ["Analytics attribution reporting concept", "not an event target"],
      nonEquivalentTo: [
        "MC-A0-ATT-INCREMENTALITY",
        "MC-A0-EVT-PURCHASE",
        "MC-A0-EVT-CONTRIBUTION_MARGIN",
      ],
    },
  ],
]);
const requiredAtomicCoverage = new Map(
  atomicCoverageDefinitions.map(([claimSuffix, suffix, area, sourceId, atomicRequirement]) => [
    suffix,
    {
      claimId: "MC-A1-CLM-" + claimSuffix,
      evidenceId: "MC-A1-EVD-" + claimSuffix,
      sourceId,
      area,
      atomicRequirement,
    },
  ]),
);
const expectedDirectoryFiles = new Set([
  "subpack_manifest.json",
  ...canonicalArtifactFiles,
  ...canonicalArtifactFiles.map((fileName) => fileName.replace(/\.jsonl$/, ".csv")),
]);

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const hasString = (value) => typeof value === "string" && value.trim().length > 0;
const addError = (errors, message) => errors.push(message);
const isDate = (value) => {
  if (!hasString(value) || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

function csv(rows) {
  const headers = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const quote = (value) => {
    const text =
      value === null || value === undefined
        ? ""
        : typeof value === "string"
          ? value
          : JSON.stringify(value);
    return `"${text.replaceAll('"', '""')}"`;
  };
  return `${headers.join(",")}\n${rows
    .map((row) => headers.map((header) => quote(row[header])).join(","))
    .join("\n")}\n`;
}

function requireFields(errors, item, identifier, fields) {
  for (const field of fields) {
    if (!(field in item)) addError(errors, `${identifier} is missing required field ${field}.`);
  }
}

async function parseJsonl(directory, fileName, errors) {
  let content;
  try {
    content = await readFile(path.join(directory, fileName), "utf8");
  } catch {
    addError(errors, `${fileName} is required.`);
    return { content: "", rows: [] };
  }
  const rows = [];
  for (const [index, line] of content.split(/\r?\n/).entries()) {
    if (!line.trim()) continue;
    try {
      rows.push(JSON.parse(line));
    } catch {
      addError(errors, `${fileName}:${index + 1} is not valid JSONL.`);
    }
  }
  const idField = idFields[fileName];
  const ids = new Set();
  for (const row of rows) {
    if (!hasString(row[idField])) {
      addError(errors, `${fileName} has a record without stable ${idField}.`);
      continue;
    }
    if (ids.has(row[idField])) addError(errors, `${fileName} duplicates ${row[idField]}.`);
    ids.add(row[idField]);
  }
  const csvName = fileName.replace(/\.jsonl$/, ".csv");
  try {
    const actualCsv = await readFile(path.join(directory, csvName), "utf8");
    if (actualCsv !== csv(rows))
      addError(errors, `${csvName} is not the deterministic export of ${fileName}.`);
  } catch {
    addError(errors, `${csvName} is required.`);
  }
  return { content, rows };
}

async function validateDirectoryShape(directory, errors) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch {
    addError(errors, `A1 directory cannot be read: ${directory}`);
    return;
  }
  for (const entry of entries) {
    if (!entry.isFile() || !expectedDirectoryFiles.has(entry.name)) {
      addError(errors, `A1 directory contains unexpected entry ${entry.name}.`);
    }
  }
  for (const expectedFile of expectedDirectoryFiles) {
    if (!entries.some((entry) => entry.isFile() && entry.name === expectedFile)) {
      addError(errors, `A1 directory omits expected file ${expectedFile}.`);
    }
  }
}

function validateA1RecordOwnership(errors, datasets) {
  for (const fileName of canonicalArtifactFiles) {
    const idField = idFields[fileName];
    for (const row of datasets[fileName].rows) {
      const id = row[idField] ?? `${fileName} record`;
      if (hasString(row[idField]) && !row[idField].startsWith("MC-A1-")) {
        addError(errors, `${id} has an ID outside the A1 namespace.`);
      }
      if (!filesWithoutSubpackField.has(fileName)) {
        if (!Object.hasOwn(row, "subpack")) {
          addError(errors, `${id} is missing required field subpack.`);
        } else if (row.subpack !== "A1") {
          addError(errors, `${id} belongs to ${row.subpack ?? "no subpack"}, not A1.`);
        }
      }
    }
  }
}

async function readA0References(errors) {
  const parseA0Jsonl = async (fileName) => {
    try {
      return (await readFile(path.join(a0Directory, fileName), "utf8"))
        .split(/\r?\n/)
        .filter((line) => line.trim())
        .map((line) => JSON.parse(line));
    } catch {
      addError(errors, `A0 ${fileName} cannot be read for cross-pack validation.`);
      return [];
    }
  };
  const sourceRows = await parseA0Jsonl("sources.jsonl");
  const eventRows = await parseA0Jsonl("canonical_events.jsonl");
  const attributionRows = await parseA0Jsonl("attribution_terms.jsonl");
  return {
    sources: new Map(sourceRows.map((item) => [item.source_id, item])),
    events: new Set(eventRows.map((item) => item.canonical_event_id)),
    attributionTerms: new Set(attributionRows.map((item) => item.attribution_id)),
  };
}

function validateQueries(errors, queries) {
  const ids = new Set();
  for (const query of queries) {
    requireFields(errors, query, query.query_id ?? "query", [
      "query",
      "purpose",
      "source_constraint",
      "executed_at",
      "result_source_ids",
      "completion_status",
    ]);
    ids.add(query.query_id);
    if (query.subpack !== "A1") addError(errors, `${query.query_id} has wrong subpack.`);
    if (query.source_constraint !== "FIRST_PARTY_GOOGLE_OR_YOUTUBE_DOCUMENTATION_ONLY") {
      addError(errors, `${query.query_id} has an unconstrained source query.`);
    }
    if (
      !hasString(query.query) ||
      !hasString(query.purpose) ||
      !Array.isArray(query.result_source_ids) ||
      query.result_source_ids.length === 0
    ) {
      addError(errors, `${query.query_id} is not a traceable source-constrained query.`);
    }
    if (
      query.executed_at !== "2026-08-22T00:00:00.000Z" ||
      query.completion_status !== "COMPLETED_OFFICIAL_RESULT_REVIEWED"
    ) {
      addError(errors, `${query.query_id} has an invalid completed-query snapshot.`);
    }
  }
  return ids;
}

function validateSources(errors, sources, queryIds) {
  if (sources.length < 25 || sources.length > 90) {
    addError(
      errors,
      `A1 needs 25 to 35 official sources or a documented evidence-quality exception no greater than 90, found ${sources.length}.`,
    );
  }
  const sourceById = new Map();
  const versionIds = new Set();
  for (const source of sources) {
    const id = source.source_id ?? "source";
    requireFields(errors, source, id, [
      "source_id",
      "source_version_id",
      "subpack",
      "platform",
      "title",
      "publisher",
      "source_type",
      "canonical_url",
      "accessed_at",
      "published_or_updated_at",
      "published_or_updated_at_note",
      "effective_date",
      "api_or_product_version",
      "access_authentication_status",
      "exact_locator",
      "procedural_evidence_scope",
      "rights_status",
      "permissions",
      "rights_basis",
      "workflow_state",
      "review_due_at",
      "temporal_class",
      "vendor_sourced",
      "dedup_key",
      "discovery_query_ids",
      "supersedes",
      "superseded_by",
      "notes",
      "rights_expiry",
      "rights_notes",
    ]);
    sourceById.set(source.source_id, source);
    if (expectedSourceTitles.get(source.source_id) !== source.title) {
      addError(
        errors,
        `${id} has a URL/title snapshot mismatch or an unqualified mutable Help Center title.`,
      );
    }
    const expectedUrl = expectedMutableHelpCenterUrls.get(source.source_id);
    if (expectedUrl && source.canonical_url !== expectedUrl) {
      addError(
        errors,
        `${id} has a URL/title snapshot mismatch or an unqualified mutable Help Center URL.`,
      );
    }
    if (source.subpack !== "A1") addError(errors, `${id} has wrong subpack.`);
    if (!hasString(source.source_version_id) || versionIds.has(source.source_version_id)) {
      addError(errors, `${id} has a missing or non-unique source version ID.`);
    }
    versionIds.add(source.source_version_id);
    if (!hasString(source.exact_locator) || source.exact_locator.split(";").length < 2) {
      addError(errors, `${id} lacks a sufficiently exact locator.`);
    }
    if (
      source.procedural_evidence_scope !== "SPECIFIC_GUIDE_OR_REFERENCE_WITH_EXACT_SECTION_LOCATOR"
    ) {
      addError(errors, `${id} must not use a broad landing page as sole procedural evidence.`);
    }
    if (
      !hasString(source.api_or_product_version) ||
      /UNKNOWN/i.test(source.api_or_product_version)
    ) {
      addError(errors, `${id} lacks a specific product/API version status.`);
    }
    if (
      !hasString(source.access_authentication_status) ||
      /UNKNOWN/i.test(source.access_authentication_status)
    ) {
      addError(errors, `${id} lacks an access/authentication status.`);
    }
    if (source.accessed_at !== "2026-08-22T00:00:00.000Z")
      addError(errors, `${id} has an invalid access snapshot.`);
    if (source.published_or_updated_at !== null && !isDate(source.published_or_updated_at)) {
      addError(errors, `${id} has an invalid visible date snapshot.`);
    }
    if (
      source.published_or_updated_at === null &&
      !source.published_or_updated_at_note?.includes(
        "DATE_NOT_CAPTURED_IN_CANDIDATE_ACCESS_SNAPSHOT",
      )
    ) {
      addError(errors, `${id} must explicitly preserve an unavailable date snapshot.`);
    }
    const establishedDate = establishedDates.get(id);
    if (
      establishedDate &&
      (source.published_or_updated_at !== establishedDate ||
        !source.published_or_updated_at_note?.includes(establishedDate))
    ) {
      addError(
        errors,
        `${id} must retain its established official update-date snapshot ${establishedDate}.`,
      );
    }
    if (
      !hasString(source.review_due_at) ||
      new Date(source.review_due_at) > new Date("2026-10-21T23:59:59.999Z")
    ) {
      addError(errors, `${id} has a volatile review date after 2026-10-21.`);
    }
    if (source.rights_status !== "REFERENCE_ONLY")
      addError(errors, `${id} must be REFERENCE_ONLY.`);
    for (const [permission, expectedValue] of Object.entries(expectedPermissions)) {
      if (source.permissions?.[permission] !== expectedValue)
        addError(errors, `${id} has non-reference-only permission ${permission}.`);
    }
    if (
      !Array.isArray(source.discovery_query_ids) ||
      source.discovery_query_ids.length !== 1 ||
      !source.discovery_query_ids.every((queryId) => queryIds.has(queryId))
    ) {
      addError(errors, `${id} lacks a valid discovery-query reference.`);
    }
    if (source.vendor_sourced !== true) addError(errors, `${id} must be labelled vendor_sourced.`);
    try {
      const hostname = new URL(source.canonical_url).hostname;
      if (!["support.google.com", "developers.google.com"].includes(hostname)) {
        addError(errors, `${id} is not on an allowed official Google or YouTube host.`);
      }
    } catch {
      addError(errors, `${id} has an invalid official canonical URL.`);
    }
  }
  for (const query of queryIds) {
    if (![...sourceById.values()].some((source) => source.discovery_query_ids.includes(query))) {
      addError(errors, `${query} has no source result reference.`);
    }
  }
  return sourceById;
}

function validateCrossPackReferences(errors, references, a0) {
  const referencedA0Sources = new Set();
  const referencedA0Events = new Set();
  const referencedA0AttributionTerms = new Set();
  for (const reference of references) {
    requireFields(errors, reference, reference.reference_id ?? "cross-pack reference", [
      "referenced_subpack",
      "referenced_file",
      "referenced_id",
      "referenced_version_id",
      "reference_kind",
      "use",
    ]);
    if (reference.subpack !== "A1" || reference.referenced_subpack !== "A0")
      addError(errors, `${reference.reference_id} has an invalid cross-pack scope.`);
    if (referencedFileByKind.get(reference.reference_kind) !== reference.referenced_file) {
      addError(errors, `${reference.reference_id} has a reference kind/file mismatch.`);
    }
    if (reference.reference_kind === "REUSED_OFFICIAL_SOURCE_VERSION") {
      const source = a0.sources.get(reference.referenced_id);
      if (!source || source.source_version_id !== reference.referenced_version_id) {
        addError(
          errors,
          `${reference.reference_id} references a missing or changed A0 source version.`,
        );
      }
      referencedA0Sources.add(reference.referenced_id);
    } else if (reference.reference_kind === "STABLE_CANONICAL_EVENT_ID") {
      if (!a0.events.has(reference.referenced_id) || reference.referenced_version_id !== null) {
        addError(
          errors,
          `${reference.reference_id} references a missing or malformed A0 canonical event.`,
        );
      }
      referencedA0Events.add(reference.referenced_id);
    } else if (reference.reference_kind === "STABLE_CANONICAL_ATTRIBUTION_ID") {
      if (
        !a0.attributionTerms.has(reference.referenced_id) ||
        reference.referenced_version_id !== null
      ) {
        addError(
          errors,
          `${reference.reference_id} references a missing or malformed A0 attribution term.`,
        );
      }
      referencedA0AttributionTerms.add(reference.referenced_id);
    } else {
      addError(errors, `${reference.reference_id} has an unsupported cross-pack reference kind.`);
    }
  }
  for (const [sourceId, versionId] of requiredA0SourceReferences) {
    if (!referencedA0Sources.has(sourceId))
      addError(errors, `A1 must reuse A0 source ${sourceId} rather than duplicate it.`);
    const source = a0.sources.get(sourceId);
    if (!source || source.source_version_id !== versionId)
      addError(errors, `${sourceId} A0 version integrity failed.`);
  }
  if (!referencedA0Events.has("MC-A0-EVT-CLICK") || !referencedA0Events.has("MC-A0-EVT-PURCHASE")) {
    addError(errors, "A1 must reference A0 click and purchase canonical IDs.");
  }
  if (!referencedA0AttributionTerms.has("MC-A0-ATT-ANALYTICS_ATTRIBUTION")) {
    addError(errors, "A1 must reference the A0 Analytics attribution canonical ID.");
  }
}

function validateClaimsEvidenceQualifications(errors, datasets, sourceById, a0) {
  const claims = datasets["claims.jsonl"].rows;
  const evidence = datasets["evidence.jsonl"].rows;
  const qualifications = datasets["qualifications.jsonl"].rows;
  const claimById = new Map(claims.map((item) => [item.claim_id, item]));
  const evidenceById = new Map(evidence.map((item) => [item.evidence_id, item]));
  const declaredA0SourceVersions = new Map(
    datasets["cross_pack_references.jsonl"].rows
      .filter((item) => item.reference_kind === "REUSED_OFFICIAL_SOURCE_VERSION")
      .map((item) => [item.referenced_id, item.referenced_version_id]),
  );
  for (const claim of claims) {
    requireFields(errors, claim, claim.claim_id ?? "claim", [
      "platform",
      "statement",
      "claim_type",
      "memory_state",
      "evidence_grade",
      "vendor_sourced",
      "conditions",
      "exceptions",
      "limitations",
      "supporting_evidence_ids",
      "review_status",
      "high_impact",
    ]);
    if (claim.subpack !== "A1") addError(errors, `${claim.claim_id} has wrong subpack.`);
    if (!hasString(claim.platform)) addError(errors, `${claim.claim_id} lacks a platform.`);
    if (claim.review_status === "APPROVED")
      addError(errors, `${claim.claim_id} must not be APPROVED.`);
    if (claim.vendor_sourced !== true)
      addError(errors, `${claim.claim_id} must be labelled vendor_sourced.`);
    if (
      claim.evidence_grade !== "OFFICIAL_SOURCE_SUPPORTED" ||
      !Array.isArray(claim.supporting_evidence_ids) ||
      claim.supporting_evidence_ids.length !== 1
    ) {
      addError(
        errors,
        `${claim.claim_id} must have exactly one official source-supporting evidence link.`,
      );
    }
    if (!Array.isArray(claim.conditions) || claim.conditions.length === 0)
      addError(errors, `${claim.claim_id} lacks required conditions.`);
    if (!Array.isArray(claim.exceptions) || claim.exceptions.length === 0)
      addError(errors, `${claim.claim_id} lacks required exceptions.`);
    if (!Array.isArray(claim.limitations) || claim.limitations.length === 0)
      addError(errors, `${claim.claim_id} lacks a qualification or limitation.`);
    if (/profitability|always works/i.test(claim.statement))
      addError(errors, `${claim.claim_id} exceeds a mechanics/policy truth boundary.`);
    if (
      claim.claim_type.includes("ATTRIBUTION") &&
      !/incrementality/i.test(claim.limitations.join(" "))
    ) {
      addError(errors, `${claim.claim_id} must preserve attribution versus incrementality.`);
    }
  }
  const sourceSupportedClaimTuples = new Map();
  for (const item of evidence) {
    requireFields(errors, item, item.evidence_id ?? "evidence", [
      "claim_id",
      "source_id",
      "source_version_id",
      "source_origin_subpack",
      "relationship",
      "exact_locator",
      "rights_check_passed",
    ]);
    const claim = claimById.get(item.claim_id);
    if (!claim) addError(errors, `${item.evidence_id} references a missing claim.`);
    if (claim && !claim.supporting_evidence_ids?.includes(item.evidence_id)) {
      addError(errors, `${item.evidence_id} is not reciprocally declared by ${item.claim_id}.`);
    }
    if (!hasString(item.exact_locator))
      addError(errors, `${item.evidence_id} lacks an exact locator.`);
    if (item.relationship !== "SUPPORTS" || item.rights_check_passed !== true)
      addError(errors, `${item.evidence_id} fails its source-support or rights boundary.`);
    if (item.source_origin_subpack === "A1") {
      const source = sourceById.get(item.source_id);
      if (
        !source ||
        source.source_version_id !== item.source_version_id ||
        source.exact_locator !== item.exact_locator
      ) {
        addError(errors, `${item.evidence_id} has an invalid A1 source/version/locator reference.`);
      }
      if (source && claim && source.platform !== claim.platform) {
        addError(
          errors,
          `${item.evidence_id} crosses source platform ${source.platform} with claim platform ${claim.platform}.`,
        );
      }
    } else if (item.source_origin_subpack === "A0") {
      const source = a0.sources.get(item.source_id);
      if (
        declaredA0SourceVersions.get(item.source_id) !== item.source_version_id ||
        source?.source_version_id !== item.source_version_id ||
        source?.exact_locator !== item.exact_locator
      ) {
        addError(
          errors,
          `${item.evidence_id} has an invalid reused A0 source/version/locator reference.`,
        );
      }
      if (source && claim && source.platform !== claim.platform) {
        addError(
          errors,
          `${item.evidence_id} crosses A0 source platform ${source.platform} with claim platform ${claim.platform}.`,
        );
      }
    } else {
      addError(errors, `${item.evidence_id} has an invalid source origin.`);
    }
    const statement = claimById.get(item.claim_id)?.statement;
    if (
      hasString(statement) &&
      hasString(item.source_version_id) &&
      hasString(item.exact_locator)
    ) {
      const tuple = [statement, item.source_version_id, item.exact_locator].join("\u0000");
      const existingEvidenceId = sourceSupportedClaimTuples.get(tuple);
      if (existingEvidenceId) {
        addError(
          errors,
          `${item.evidence_id} duplicates ${existingEvidenceId}'s claim statement/source-version/exact-locator tuple.`,
        );
      } else {
        sourceSupportedClaimTuples.set(tuple, item.evidence_id);
      }
    }
  }
  for (const claim of claims) {
    for (const evidenceId of claim.supporting_evidence_ids ?? []) {
      const evidenceItem = evidenceById.get(evidenceId);
      if (!evidenceItem || evidenceItem.claim_id !== claim.claim_id) {
        addError(
          errors,
          `${claim.claim_id} has a cross-wired supporting evidence link ${evidenceId}.`,
        );
      }
    }
  }
  for (const [claimId, sourceId] of requiredExperimentSourceChains) {
    const claim = claimById.get(claimId);
    const linkedEvidence = claim?.supporting_evidence_ids?.map((id) => evidenceById.get(id)) ?? [];
    if (
      linkedEvidence.length !== 1 ||
      linkedEvidence[0]?.claim_id !== claimId ||
      linkedEvidence[0]?.source_id !== sourceId
    ) {
      addError(
        errors,
        `${claimId} must retain its reviewed experiment source chain to ${sourceId}.`,
      );
    }
  }
  const qualificationCountByClaim = new Map();
  for (const qualification of qualifications) {
    requireFields(errors, qualification, qualification.qualification_id ?? "qualification", [
      "claim_id",
      "qualification_type",
      "statement",
      "supporting_evidence_ids",
      "review_status",
    ]);
    const claim = claimById.get(qualification.claim_id);
    if (!claim) addError(errors, `${qualification.qualification_id} references a missing claim.`);
    else
      qualificationCountByClaim.set(
        qualification.claim_id,
        (qualificationCountByClaim.get(qualification.claim_id) ?? 0) + 1,
      );
    if (
      !Array.isArray(qualification.supporting_evidence_ids) ||
      qualification.supporting_evidence_ids.length !== 1 ||
      !qualification.supporting_evidence_ids.every((id) => evidenceById.has(id))
    ) {
      addError(errors, `${qualification.qualification_id} has no source-linked evidence.`);
    }
    if (
      claim &&
      qualification.supporting_evidence_ids?.some(
        (id) =>
          evidenceById.get(id)?.claim_id !== claim.claim_id ||
          !claim.supporting_evidence_ids.includes(id),
      )
    ) {
      addError(errors, `${qualification.qualification_id} has evidence from a different claim.`);
    }
    if (claim && !claim.limitations.includes(qualification.statement)) {
      addError(
        errors,
        `${qualification.qualification_id} is not a limitation of its linked claim.`,
      );
    }
    if (qualification.review_status === "APPROVED")
      addError(errors, `${qualification.qualification_id} must not be APPROVED.`);
  }
  for (const claim of claims) {
    if (qualificationCountByClaim.get(claim.claim_id) !== 1) {
      addError(errors, `${claim.claim_id} must have exactly one linked qualification.`);
    }
  }
  return { claimById, evidenceById };
}

function validateCoverageMatrix(errors, datasets, claimById, evidenceById, sourceById, a0) {
  const rows = datasets["coverage_matrix.jsonl"].rows;
  const declaredCrossPackSourceVersions = new Map(
    datasets["cross_pack_references.jsonl"].rows
      .filter((item) => item.reference_kind === "REUSED_OFFICIAL_SOURCE_VERSION")
      .map((item) => [item.referenced_id, item.referenced_version_id]),
  );
  const coverageById = new Map(rows.map((item) => [item.coverage_topic_id, item]));
  for (const [suffix, expected] of requiredAtomicCoverage) {
    const id = "MC-A1-COV-" + suffix;
    const topic = coverageById.get(id);
    if (!topic) {
      addError(errors, "A1 mandatory atomic coverage topic " + id + " is missing.");
      continue;
    }
    if (topic.status !== "COVERED") {
      addError(errors, "A1 mandatory atomic coverage topic " + id + " is not COVERED.");
    }
    if (
      topic.claim_id !== expected.claimId ||
      topic.evidence_id !== expected.evidenceId ||
      topic.source_id !== expected.sourceId ||
      topic.area !== expected.area ||
      topic.atomic_requirement !== expected.atomicRequirement
    ) {
      addError(errors, id + " must retain its fixed atomic claim/evidence/source taxonomy chain.");
    }
  }
  if (rows.length !== requiredAtomicCoverage.size) {
    addError(
      errors,
      "A1 coverage matrix must enumerate every mandatory atomic topic exactly once.",
    );
  }
  for (const topic of rows) {
    requireFields(errors, topic, topic.coverage_topic_id ?? "coverage topic", [
      "subpack",
      "area",
      "mandatory",
      "atomic_requirement",
      "status",
      "status_reason",
      "claim_id",
      "evidence_id",
      "source_id",
      "exact_locator",
      "review_status",
    ]);
    if (
      Object.hasOwn(topic, "topic") ||
      Object.hasOwn(topic, "claim_ids") ||
      Object.hasOwn(topic, "evidence_ids") ||
      Object.hasOwn(topic, "source_ids") ||
      Object.hasOwn(topic, "exact_locators")
    ) {
      addError(
        errors,
        (topic.coverage_topic_id ?? "coverage topic") + " must not use aggregate coverage fields.",
      );
    }
    if (
      topic.subpack !== "A1" ||
      topic.mandatory !== true ||
      topic.status !== "COVERED" ||
      topic.review_status === "APPROVED"
    ) {
      addError(
        errors,
        (topic.coverage_topic_id ?? "coverage topic") + " has invalid mandatory coverage status.",
      );
    }
    if (!claimById.has(topic.claim_id)) {
      addError(
        errors,
        (topic.coverage_topic_id ?? "coverage topic") + " has an invalid atomic claim reference.",
      );
      continue;
    }
    const evidenceItem = evidenceById.get(topic.evidence_id);
    if (!evidenceItem) {
      addError(
        errors,
        (topic.coverage_topic_id ?? "coverage topic") +
          " has an invalid atomic evidence reference.",
      );
      continue;
    }
    if (
      evidenceItem.claim_id !== topic.claim_id ||
      evidenceItem.source_id !== topic.source_id ||
      evidenceItem.exact_locator !== topic.exact_locator
    ) {
      addError(
        errors,
        (topic.coverage_topic_id ?? "coverage topic") +
          " has broken reciprocal atomic claim/evidence/source/locator references.",
      );
    }
    const a1Source = sourceById.get(topic.source_id);
    const a0Source = a0.sources.get(topic.source_id);
    const hasCurrentA1Chain =
      evidenceItem.source_origin_subpack === "A1" &&
      a1Source?.source_version_id === evidenceItem.source_version_id &&
      a1Source.exact_locator === evidenceItem.exact_locator;
    const hasDeclaredA0Chain =
      evidenceItem.source_origin_subpack === "A0" &&
      declaredCrossPackSourceVersions.get(topic.source_id) === evidenceItem.source_version_id &&
      a0Source?.source_version_id === evidenceItem.source_version_id &&
      a0Source.exact_locator === evidenceItem.exact_locator;
    if (!hasCurrentA1Chain && !hasDeclaredA0Chain) {
      addError(
        errors,
        (topic.coverage_topic_id ?? "coverage topic") +
          " requires a current A1 source or declared A0 cross-pack source/version/locator chain.",
      );
    }
  }
}

function validateLifecycleAndMappings(
  errors,
  datasets,
  sourceById,
  a0Events,
  a0AttributionTerms,
  claimById,
  evidenceById,
  a0,
) {
  const lifecycles = datasets["lifecycle_records.jsonl"].rows;
  const lifecycleIds = new Set(lifecycles.map((item) => item.lifecycle_id));
  for (const lifecycle of lifecycles) {
    requireFields(errors, lifecycle, lifecycle.lifecycle_id ?? "lifecycle", [
      "product",
      "version_or_policy",
      "status",
      "effective_or_sunset_date",
      "source_id",
      "source_version_id",
      "superseded_by_lifecycle_id",
      "notes",
    ]);
    const sourceVersion =
      sourceById.get(lifecycle.source_id)?.source_version_id ??
      requiredA0SourceReferences.get(lifecycle.source_id);
    if (!sourceVersion || sourceVersion !== lifecycle.source_version_id)
      addError(errors, `${lifecycle.lifecycle_id} has an invalid source version reference.`);
    if (!["CURRENT", "DEPRECATED", "SUPERSEDED", "EFFECTIVE_LIMITATION"].includes(lifecycle.status))
      addError(errors, `${lifecycle.lifecycle_id} has an invalid lifecycle status.`);
    if (
      lifecycle.superseded_by_lifecycle_id !== null &&
      !lifecycleIds.has(lifecycle.superseded_by_lifecycle_id)
    ) {
      addError(errors, `${lifecycle.lifecycle_id} has a missing supersession target.`);
    }
  }
  const v24 = lifecycles.find((item) => item.version_or_policy === "v24");
  const v25 = lifecycles.find((item) => item.version_or_policy === "v25");
  if (
    !v24 ||
    !v25 ||
    v24.status !== "DEPRECATED" ||
    v25.status !== "CURRENT" ||
    v24.superseded_by_lifecycle_id !== v25.lifecycle_id
  ) {
    addError(errors, "A1 must retain Google Ads API v24-to-v25 lifecycle and supersession links.");
  }
  for (const mapping of datasets["platform_metric_mappings.jsonl"].rows) {
    requireFields(errors, mapping, mapping.mapping_id ?? "mapping", [
      "platform",
      "platform_metric",
      "target_kind",
      "canonical_event_id",
      "canonical_attribution_id",
      "related_claim_id",
      "mapping_status",
      "mapping_rule",
      "non_equivalent_to",
      "metric_definition_status",
      "review_status",
    ]);
    if (!claimById.has(mapping.related_claim_id))
      addError(errors, `${mapping.mapping_id} references a missing claim.`);
    if (
      !Array.isArray(mapping.non_equivalent_to) ||
      !mapping.non_equivalent_to.every((id) => a0Events.has(id) || a0AttributionTerms.has(id))
    ) {
      addError(errors, `${mapping.mapping_id} has invalid A0 non-equivalence references.`);
    }
    if (mapping.target_kind === "CANONICAL_EVENT") {
      if (!a0Events.has(mapping.canonical_event_id) || mapping.canonical_attribution_id !== null) {
        addError(errors, `${mapping.mapping_id} has an invalid canonical-event target.`);
      }
      if (
        mapping.mapping_status !== "CONDITIONAL_PLATFORM_MAPPING" ||
        mapping.metric_definition_status !==
          "PLATFORM_DEFINITION_REMAINS_SEPARATE_FROM_A0_BUSINESS_DEFINITION"
      ) {
        addError(errors, `${mapping.mapping_id} must preserve conditional non-merging status.`);
      }
    } else if (mapping.target_kind === "CANONICAL_ATTRIBUTION") {
      if (
        mapping.canonical_event_id !== null ||
        !a0AttributionTerms.has(mapping.canonical_attribution_id)
      ) {
        addError(errors, `${mapping.mapping_id} has an invalid canonical-attribution target.`);
      }
      if (
        mapping.mapping_status !== "CONDITIONAL_PLATFORM_MAPPING" ||
        mapping.metric_definition_status !==
          "PLATFORM_DEFINITION_REMAINS_SEPARATE_FROM_A0_BUSINESS_DEFINITION"
      ) {
        addError(errors, `${mapping.mapping_id} must preserve conditional non-merging status.`);
      }
    } else if (mapping.target_kind === "NONE") {
      if (mapping.canonical_event_id !== null || mapping.canonical_attribution_id !== null) {
        addError(
          errors,
          `${mapping.mapping_id} must not assign a target while mapping is unresolved.`,
        );
      }
      if (
        mapping.mapping_status !== "REQUIRES_CONFIGURED_BUSINESS_EVENT_MAPPING" ||
        mapping.metric_definition_status !== "UNMAPPED_GENERIC_PLATFORM_STATE"
      ) {
        addError(errors, `${mapping.mapping_id} must preserve unresolved configured-event status.`);
      }
    } else {
      addError(errors, `${mapping.mapping_id} has an unsupported mapping target kind.`);
    }
  }
  const mappings = datasets["platform_metric_mappings.jsonl"].rows;
  if (mappings.length !== requiredMetricMappingChains.size) {
    addError(
      errors,
      `A1 must retain exactly ${requiredMetricMappingChains.size} reviewed platform metric mappings.`,
    );
  }
  for (const [mappingId, expected] of requiredMetricMappingChains) {
    const mapping = mappings.find((item) => item.mapping_id === mappingId);
    const claim = claimById.get(mapping?.related_claim_id);
    const evidence = evidenceById.get(expected.evidenceId);
    const source = sourceById.get(expected.sourceId) ?? a0.sources.get(expected.sourceId);
    const hasExactChain =
      mapping?.platform === expected.platform &&
      mapping?.platform_metric === expected.platformMetric &&
      mapping?.target_kind === expected.targetKind &&
      mapping?.canonical_event_id === expected.canonicalEventId &&
      mapping?.canonical_attribution_id === expected.canonicalAttributionId &&
      mapping?.related_claim_id === expected.claimId &&
      claim?.claim_type === expected.claimType &&
      claim?.supporting_evidence_ids?.length === 1 &&
      claim.supporting_evidence_ids[0] === expected.evidenceId &&
      evidence?.claim_id === expected.claimId &&
      evidence?.source_id === expected.sourceId &&
      evidence?.exact_locator === expected.locator &&
      source?.exact_locator === expected.locator &&
      Array.isArray(mapping?.non_equivalent_to) &&
      JSON.stringify(mapping.non_equivalent_to) === JSON.stringify(expected.nonEquivalentTo) &&
      expected.mappingRuleTerms.every((term) => mapping?.mapping_rule?.includes(term));
    if (!hasExactChain) {
      addError(
        errors,
        `${mappingId} must retain its exact reviewed metric definition claim, source, evidence locator, non-equivalence boundary, and mapping rule.`,
      );
    }
  }
  const adClick = datasets["platform_metric_mappings.jsonl"].rows.find(
    (item) => item.mapping_id === "MC-A1-MAP-001",
  );
  const searchClick = datasets["platform_metric_mappings.jsonl"].rows.find(
    (item) => item.mapping_id === "MC-A1-MAP-006",
  );
  if (
    !adClick?.non_equivalent_to.includes("MC-A0-EVT-LANDING_PAGE_VISIT") ||
    !searchClick?.mapping_rule.includes("not Google Ads clicks")
  ) {
    addError(
      errors,
      "A1 must preserve Google Ads/Search Console click non-equivalence and landing-page boundary.",
    );
  }
  const reportedConversions = datasets["platform_metric_mappings.jsonl"].rows.find(
    (item) => item.mapping_id === "MC-A1-MAP-002",
  );
  const keyEvent = datasets["platform_metric_mappings.jsonl"].rows.find(
    (item) => item.mapping_id === "MC-A1-MAP-004",
  );
  const attributionCredit = datasets["platform_metric_mappings.jsonl"].rows.find(
    (item) => item.mapping_id === "MC-A1-MAP-008",
  );
  if (
    reportedConversions?.target_kind !== "NONE" ||
    reportedConversions?.canonical_event_id !== null ||
    !reportedConversions?.non_equivalent_to.includes("MC-A0-EVT-PURCHASE")
  ) {
    addError(errors, "A1 must not merge generic Google Ads reported conversions into purchase.");
  }
  if (
    keyEvent?.target_kind !== "NONE" ||
    keyEvent?.canonical_event_id !== null ||
    !keyEvent?.non_equivalent_to.includes("MC-A0-EVT-QUALIFIED_LEAD")
  ) {
    addError(errors, "A1 must not merge a generic GA4 key event into qualified lead.");
  }
  if (
    attributionCredit?.target_kind !== "CANONICAL_ATTRIBUTION" ||
    attributionCredit?.canonical_event_id !== null ||
    attributionCredit?.canonical_attribution_id !== "MC-A0-ATT-ANALYTICS_ATTRIBUTION" ||
    !attributionCredit?.non_equivalent_to.includes("MC-A0-ATT-INCREMENTALITY")
  ) {
    addError(
      errors,
      "A1 must map GA4 attribution credit only to A0 analytics attribution, not purchase.",
    );
  }
}

function validateChallengesAndEvaluation(errors, datasets, claimById) {
  const challenges = datasets["challenge_records.jsonl"].rows;
  const queryIds = new Set(datasets["search_queries.jsonl"].rows.map((item) => item.query_id));
  for (const challenge of challenges) {
    requireFields(errors, challenge, challenge.challenge_id ?? "challenge", [
      "claim_id",
      "challenge_query_ids",
      "challenge_search_status",
      "completion_evidence",
      "evidence_basis",
      "agent_agreement_is_evidence",
      "completion_date",
    ]);
    if (
      !claimById.has(challenge.claim_id) ||
      !challenge.challenge_query_ids.every((id) => queryIds.has(id))
    )
      addError(errors, `${challenge.challenge_id} has invalid claim or query references.`);
    if (
      challenge.challenge_search_status !== "COMPLETED_WITH_TRACEABLE_OFFICIAL_QUERY_EVIDENCE" ||
      challenge.agent_agreement_is_evidence !== false
    ) {
      addError(errors, `${challenge.challenge_id} is not a completed traceable challenge record.`);
    }
  }
  for (const claim of claimById.values()) {
    if (
      claim.high_impact &&
      !challenges.some((challenge) => challenge.claim_id === claim.claim_id)
    ) {
      addError(errors, `${claim.claim_id} lacks a completed high-impact challenge record.`);
    }
  }
  const validRetrievalIds = new Set([
    ...claimById.keys(),
    ...datasets["platform_metric_mappings.jsonl"].rows.map((item) => item.mapping_id),
  ]);
  const scenarios = datasets["held_out_scenarios.jsonl"].rows;
  if (scenarios.length < 15) addError(errors, "A1 needs at least 15 held-out scenarios.");
  for (const scenario of scenarios) {
    if (
      scenario.status !== "HELD_OUT_NOT_EXECUTED" ||
      !scenario.required_claim_ids?.every((id) => claimById.has(id)) ||
      !scenario.required_response_labels?.some((label) =>
        /DO_NOT|CHECK|REQUIRE|FIX|TEST|USE_|INSPECT/i.test(label),
      )
    ) {
      addError(errors, `${scenario.scenario_id} lacks held-out safe-response coverage.`);
    }
  }
  const retrievalTests = datasets["retrieval_tests.jsonl"].rows;
  if (retrievalTests.length < 5) addError(errors, "A1 needs at least five retrieval tests.");
  for (const test of retrievalTests) {
    requireFields(errors, test, test.retrieval_test_id ?? "retrieval test", [
      "query",
      "expected_record_ids",
      "expected_response_labels",
      "must_not_state",
      "offline_status",
      "live_execution_status",
    ]);
    if (
      !test.expected_record_ids?.every((id) => validRetrievalIds.has(id)) ||
      test.offline_status !== "VALIDATED_BY_DETERMINISTIC_BUNDLE_VALIDATOR" ||
      test.live_execution_status !== "NOT_EXECUTED_EMPTY_DATABASE_AND_NO_AUTHORIZED_IMPORT"
    ) {
      addError(
        errors,
        `${test.retrieval_test_id} has invalid retrieval references or execution state.`,
      );
    }
    if (!test.expected_response_labels?.some((label) => /DO_NOT|CHECK|REQUIRE|USE_/i.test(label)))
      addError(errors, `${test.retrieval_test_id} lacks a safe response label.`);
  }
}

async function parseManifest(directory, errors) {
  try {
    return JSON.parse(await readFile(path.join(directory, "subpack_manifest.json"), "utf8"));
  } catch {
    addError(errors, "subpack_manifest.json is missing or invalid JSON.");
    return {};
  }
}

function validateManifest(errors, manifest, datasets) {
  if (
    manifest.candidate_version !== "0.2.0-candidate.1" ||
    manifest.subpack !== "A1" ||
    manifest.release_state !== "CANDIDATE" ||
    manifest.implementation_state !== "IN_PROGRESS"
  ) {
    addError(errors, "A1 manifest must remain 0.2.0-candidate.1 / A1 / CANDIDATE / IN_PROGRESS.");
  }
  if (
    A1_GOOGLE_COVERAGE_CONTRACT_VERSION !== expectedCoverageContract.version ||
    A1_GOOGLE_COVERAGE_CONTRACT_COUNT !== expectedCoverageContract.topicCount ||
    A1_GOOGLE_COVERAGE_CONTRACT_SHA256 !== expectedCoverageContract.sha256
  ) {
    addError(
      errors,
      "A1 coverage contract changed without an independently reviewed validator pin update.",
    );
  }
  if (
    manifest.coverage_contract?.version !== expectedCoverageContract.version ||
    manifest.coverage_contract?.topic_count !== expectedCoverageContract.topicCount ||
    manifest.coverage_contract?.sha256 !== expectedCoverageContract.sha256
  ) {
    addError(errors, "A1 manifest must retain the pinned coverage contract version/count/hash.");
  }
  if (manifest.qualified_unique_official_source_count !== 87)
    addError(
      errors,
      "A1 manifest must report 87 qualified direct official sources for the documented evidence-quality exception.",
    );
  if (
    manifest.source_count_target !== "25_TO_35" ||
    !hasString(manifest.source_count_exception) ||
    !manifest.source_count_exception.includes("DOCUMENTED_EVIDENCE_QUALITY_EXCEPTION")
  ) {
    addError(
      errors,
      "A1 manifest must retain the bounded source-count evidence-quality exception.",
    );
  }
  if (
    !Array.isArray(manifest.reused_a0_source_versions) ||
    manifest.reused_a0_source_versions.length !== 4 ||
    ![...requiredA0SourceReferences.values()].every((value) =>
      manifest.reused_a0_source_versions.includes(value),
    )
  ) {
    addError(errors, "A1 manifest must record all reused A0 source versions.");
  }
  if (
    !Array.isArray(manifest.canonical_artifacts) ||
    manifest.canonical_artifacts.length !== canonicalArtifactFiles.length
  ) {
    addError(errors, "A1 manifest must hash every canonical artifact exactly once.");
    return;
  }
  for (const [index, entry] of manifest.canonical_artifacts.entries()) {
    const fileName = canonicalArtifactFiles[index];
    const dataset = datasets[fileName];
    if (entry?.file !== fileName)
      addError(errors, "A1 manifest canonical artifact order or names have drifted.");
    if (entry?.records !== dataset.rows.length || entry?.sha256 !== sha256(dataset.content))
      addError(errors, `Manifest drift for ${fileName}.`);
  }
  const expectedHash = sha256(
    manifest.canonical_artifacts.map((entry) => `${entry.file}:${entry.sha256}`).join("\n"),
  );
  if (manifest.content_hash !== expectedHash)
    addError(errors, "A1 manifest content hash has drifted.");
  if (
    !/subpack_manifest\.json.*self-reference cycle/i.test(
      manifest.manifest_boundary?.excluded ?? "",
    )
  ) {
    addError(errors, "A1 manifest must explain its self-reference exclusion.");
  }
  for (const fileName of canonicalArtifactFiles) {
    const countKey = fileName.replace(/\.jsonl$/, "");
    if (manifest.counts?.[countKey] !== datasets[fileName].rows.length) {
      addError(errors, `Manifest count ${countKey} does not match actual dataset.`);
    }
  }
  if (Object.keys(manifest.counts ?? {}).length !== canonicalArtifactFiles.length)
    addError(errors, "A1 manifest counts must cover only canonical datasets.");
  if (!Array.isArray(manifest.blockers) || manifest.blockers.length < 4)
    addError(errors, "A1 manifest needs explicit human and external blockers.");
}

export async function validateLaneAA1Google(directory = defaultDirectory) {
  const errors = [];
  await validateDirectoryShape(directory, errors);
  const datasets = {};
  for (const fileName of canonicalArtifactFiles)
    datasets[fileName] = await parseJsonl(directory, fileName, errors);
  const a0 = await readA0References(errors);
  validateA1RecordOwnership(errors, datasets);
  const queryIds = validateQueries(errors, datasets["search_queries.jsonl"].rows);
  const sourceById = validateSources(errors, datasets["sources.jsonl"].rows, queryIds);
  for (const query of datasets["search_queries.jsonl"].rows) {
    if (!query.result_source_ids.every((sourceId) => sourceById.has(sourceId))) {
      addError(errors, `${query.query_id} references an unknown A1 official result source.`);
    }
    for (const sourceId of query.result_source_ids) {
      if (!sourceById.get(sourceId)?.discovery_query_ids?.includes(query.query_id)) {
        addError(
          errors,
          `${query.query_id} and ${sourceId} do not have reciprocal discovery references.`,
        );
      }
    }
  }
  validateCrossPackReferences(errors, datasets["cross_pack_references.jsonl"].rows, a0);
  const { claimById, evidenceById } = validateClaimsEvidenceQualifications(
    errors,
    datasets,
    sourceById,
    a0,
  );
  validateCoverageMatrix(errors, datasets, claimById, evidenceById, sourceById, a0);
  validateLifecycleAndMappings(
    errors,
    datasets,
    sourceById,
    a0.events,
    a0.attributionTerms,
    claimById,
    evidenceById,
    a0,
  );
  validateChallengesAndEvaluation(errors, datasets, claimById);
  const manifest = await parseManifest(directory, errors);
  validateManifest(errors, manifest, datasets);
  return {
    errors,
    counts: Object.fromEntries(
      canonicalArtifactFiles.map((fileName) => [
        fileName.replace(/\.jsonl$/, ""),
        datasets[fileName].rows.length,
      ]),
    ),
    manifestHash: manifest.content_hash ?? null,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const directory = path.resolve(process.cwd(), process.argv[2] ?? defaultDirectory);
  const result = await validateLaneAA1Google(directory);
  if (result.errors.length) {
    console.error("Lane A A1 Google validation failed:");
    for (const error of result.errors) console.error(`- ${error}`);
    process.exitCode = 1;
  } else {
    console.log("Lane A A1 Google validation passed.");
    console.log(
      `Counts: ${Object.entries(result.counts)
        .map(([key, value]) => `${key}=${value}`)
        .join("; ")}.`,
    );
    console.log(`Release: CANDIDATE/IN_PROGRESS; manifest_hash=${result.manifestHash}.`);
  }
}
