import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  A5_MICROSOFT_BING_COVERAGE_CONTRACT_COUNT,
  A5_MICROSOFT_BING_COVERAGE_CONTRACT_SHA256,
  A5_MICROSOFT_BING_COVERAGE_CONTRACT_VERSION,
  atomicCoverageDefinitions,
} from "../lib/marketing-core/lane-a/a5-microsoft-bing-coverage-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defaultDirectory = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a5");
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
// Independent semantic pins prevent a valid Microsoft/Bing URL from being
// reused for a different claim while retaining a reciprocal ID chain.
const expectedSourceSemantics = new Map([
  [
    "MC-A5-SRC-001",
    [
      "Campaign Data Object",
      "https://learn.microsoft.com/en-us/advertising/campaign-management-service/campaign?tabs=xml&view=bingads-13",
      "Campaign Data Object",
    ],
  ],
  [
    "MC-A5-SRC-002",
    [
      "Budget and Bid Strategies",
      "https://learn.microsoft.com/en-us/advertising/guides/budget-bid-strategies?view=bingads-13",
      "Budget and Bid Strategies",
    ],
  ],
  [
    "MC-A5-SRC-003",
    [
      "Universal Event Tracking",
      "https://learn.microsoft.com/en-us/advertising/guides/universal-event-tracking?view=bingads-13",
      "Universal Event Tracking",
    ],
  ],
  [
    "MC-A5-SRC-004",
    [
      "Experiment Data Object",
      "https://learn.microsoft.com/en-us/advertising/campaign-management-service/experiment?view=bingads-13",
      "Experiment Data Object",
      "EndDate is inclusive",
    ],
  ],
  [
    "MC-A5-SRC-005",
    [
      "Bing Ads API Services Protocol",
      "https://learn.microsoft.com/en-us/advertising/guides/services-protocol?view=bingads-13",
      "Handle Throttling",
      "Campaign Management API",
    ],
  ],
  [
    "MC-A5-SRC-006",
    [
      "ReportRequest Data Object",
      "https://learn.microsoft.com/en-us/advertising/reporting-service/reportrequest?view=bingads-13",
      "ReportRequest Data Object",
    ],
  ],
  [
    "MC-A5-SRC-007",
    [
      "Information integrity and misleading content",
      "https://learn.microsoft.com/en-us/advertising/msa-help/hlp_ba_conc_policy_disallowedinformation",
      "Information integrity and misleading content",
      "Misleading Ads",
      "clear, truthful information",
    ],
  ],
  [
    "MC-A5-SRC-008",
    [
      "Getting Started Checklist",
      "https://www.bing.com/webmasters/help/getting-started-checklist-66a806de",
      "Step 2: Add & verify your website",
      "Ownership Verification methods",
    ],
  ],
  [
    "MC-A5-SRC-009",
    [
      "URL Submission",
      "https://www.bing.com/webmasters/help/URL-Submission-62f2860b",
      "URL submission",
      "does not guarantee",
    ],
  ],
  [
    "MC-A5-SRC-010",
    [
      "URL inspection",
      "https://www.bing.com/webmasters/help/URL-Inspection-55a30305",
      "URL inspection",
      "suggests appropriate actions to fix the issue",
    ],
  ],
  [
    "MC-A5-SRC-011",
    [
      "ConversionGoal Data Object",
      "https://learn.microsoft.com/en-us/advertising/campaign-management-service/conversiongoal?view=bingads-13",
      "ConversionGoal Data Object",
    ],
  ],
  [
    "MC-A5-SRC-012",
    [
      "OfflineConversionGoal Data Object",
      "https://learn.microsoft.com/en-us/advertising/campaign-management-service/offlineconversiongoal?view=bingads-13",
      "OfflineConversionGoal Data Object",
    ],
  ],
  [
    "MC-A5-SRC-013",
    [
      "Campaign Management API",
      "https://learn.microsoft.com/en-us/advertising/campaign-management-service/campaign-management-service-reference?view=bingads-13",
      "Campaign Management API",
    ],
  ],
  [
    "MC-A5-SRC-014",
    [
      "Webmaster Support",
      "https://www.bing.com/webmasters/help/webmaster-support-24ab5ebf",
      "Support for webmasters and site owners",
      "Site explorer",
    ],
  ],
  [
    "MC-A5-SRC-015",
    [
      "CampaignPerformanceReportColumn Value Set",
      "https://learn.microsoft.com/en-us/advertising/reporting-service/campaignperformancereportcolumn?view=bingads-13",
      "CampaignPerformanceReportColumn Value Set",
      "ViewThroughConversionsQualified",
      "deprecated as of 2022",
    ],
  ],
]);
const expectedSourceMetadata = new Map([
  [
    "MC-A5-SRC-007",
    [
      "2026-06-26T00:00:00.000Z",
      "MICROSOFT_ADVERTISING_POLICY_CURRENT_UNVERSIONED_DOCUMENTATION; RECHECK_BEFORE_PUBLICATION",
    ],
  ],
]);
const expectedClaimSemantics = new Map([
  [
    "MC-A5-CLM-001",
    [
      "MC-A5-SRC-013",
      /Campaign Management API reference names the service operations and data-object hierarchy/i,
    ],
  ],
  ["MC-A5-CLM-002", ["MC-A5-SRC-001", /campaign-type eligibility/i]],
  ["MC-A5-CLM-006", ["MC-A5-SRC-011", /ConversionGoal data object documents/i]],
  ["MC-A5-CLM-007", ["MC-A5-SRC-012", /OfflineConversionGoal data object documents/i]],
  ["MC-A5-CLM-008", ["MC-A5-SRC-004", /EndDate|limited date range/i]],
  [
    "MC-A5-CLM-013",
    ["MC-A5-SRC-007", /clear, truthful information.*unrelated to the landing-page topic/i],
  ],
  ["MC-A5-CLM-014", ["MC-A5-SRC-008", /Getting Started checklist Step 2/i]],
  ["MC-A5-CLM-015", ["MC-A5-SRC-009", /URL Submission|IndexNow/i]],
  ["MC-A5-CLM-016", ["MC-A5-SRC-014", /Site Explorer.*URL Inspection.*Site Scan/i]],
  ["MC-A5-CLM-019", ["MC-A5-SRC-011", /attribution-model.*conversion-window/i]],
  ["MC-A5-CLM-020", ["MC-A5-SRC-015", /Impressions performance column/i]],
  ["MC-A5-CLM-021", ["MC-A5-SRC-015", /Clicks performance column/i]],
  [
    "MC-A5-CLM-022",
    ["MC-A5-SRC-015", /ViewThroughConversionsQualified.*platform reporting statistic/i],
  ],
  ["MC-A5-CLM-023", ["MC-A5-SRC-012", /OfflineConversionGoal.*lead-generation/i]],
  ["MC-A5-CLM-024", ["MC-A5-SRC-009", /URL Submission.*IndexNow.*sitemap/i]],
  ["MC-A5-CLM-025", ["MC-A5-SRC-014", /Site Explorer.*URL Inspection.*Site Scan/i]],
]);
const expectedClaimCrossPackReferences = new Map([
  ["MC-A5-CLM-001", []],
  ["MC-A5-CLM-002", []],
  ["MC-A5-CLM-003", []],
  ["MC-A5-CLM-004", []],
  ["MC-A5-CLM-005", ["MC-A5-XPK-003"]],
  ["MC-A5-CLM-006", ["MC-A5-XPK-004", "MC-A5-XPK-005", "MC-A5-XPK-006"]],
  ["MC-A5-CLM-007", ["MC-A5-XPK-006", "MC-A5-XPK-007"]],
  ["MC-A5-CLM-008", ["MC-A5-XPK-009"]],
  ["MC-A5-CLM-009", ["MC-A5-XPK-008", "MC-A5-XPK-009"]],
  ["MC-A5-CLM-010", []],
  ["MC-A5-CLM-011", []],
  ["MC-A5-CLM-012", []],
  ["MC-A5-CLM-013", []],
  ["MC-A5-CLM-014", []],
  ["MC-A5-CLM-015", []],
  ["MC-A5-CLM-016", []],
  ["MC-A5-CLM-017", []],
  ["MC-A5-CLM-018", []],
  ["MC-A5-CLM-019", ["MC-A5-XPK-010"]],
  ["MC-A5-CLM-020", ["MC-A5-XPK-001"]],
  ["MC-A5-CLM-021", ["MC-A5-XPK-002"]],
  ["MC-A5-CLM-022", ["MC-A5-XPK-008", "MC-A5-XPK-009"]],
  ["MC-A5-CLM-023", ["MC-A5-XPK-004", "MC-A5-XPK-005"]],
  ["MC-A5-CLM-024", []],
  ["MC-A5-CLM-025", []],
]);
const expectedCrossPackSemantics = new Map([
  [
    "MC-A5-XPK-001",
    ["canonical_events.jsonl", "MC-A0-EVT-IMPRESSION", "STABLE_CANONICAL_EVENT_ID"],
  ],
  ["MC-A5-XPK-002", ["canonical_events.jsonl", "MC-A0-EVT-CLICK", "STABLE_CANONICAL_EVENT_ID"]],
  [
    "MC-A5-XPK-003",
    ["canonical_events.jsonl", "MC-A0-EVT-LANDING_PAGE_VISIT", "STABLE_CANONICAL_EVENT_ID"],
  ],
  ["MC-A5-XPK-004", ["canonical_events.jsonl", "MC-A0-EVT-LEAD", "STABLE_CANONICAL_EVENT_ID"]],
  [
    "MC-A5-XPK-005",
    ["canonical_events.jsonl", "MC-A0-EVT-QUALIFIED_LEAD", "STABLE_CANONICAL_EVENT_ID"],
  ],
  ["MC-A5-XPK-006", ["canonical_events.jsonl", "MC-A0-EVT-PURCHASE", "STABLE_CANONICAL_EVENT_ID"]],
  [
    "MC-A5-XPK-007",
    ["canonical_events.jsonl", "MC-A0-EVT-OFFLINE_CONVERSION", "STABLE_CANONICAL_EVENT_ID"],
  ],
  [
    "MC-A5-XPK-008",
    ["attribution_terms.jsonl", "MC-A0-ATT-PLATFORM_REPORTING", "STABLE_CANONICAL_ATTRIBUTION_ID"],
  ],
  [
    "MC-A5-XPK-009",
    ["attribution_terms.jsonl", "MC-A0-ATT-INCREMENTALITY", "STABLE_CANONICAL_ATTRIBUTION_ID"],
  ],
  [
    "MC-A5-XPK-010",
    ["attribution_terms.jsonl", "MC-A0-ATT-ATTRIBUTION_WINDOW", "STABLE_CANONICAL_ATTRIBUTION_ID"],
  ],
]);
const expectedMappingSemantics = new Map([
  [
    "MC-A5-MAP-001",
    [
      "Microsoft Advertising API",
      "impressions",
      "MC-A5-CLM-020",
      "CANONICAL_EVENT",
      "MC-A0-EVT-IMPRESSION",
      null,
    ],
  ],
  [
    "MC-A5-MAP-002",
    [
      "Microsoft Advertising API",
      "clicks",
      "MC-A5-CLM-021",
      "CANONICAL_EVENT",
      "MC-A0-EVT-CLICK",
      null,
    ],
  ],
  [
    "MC-A5-MAP-003",
    ["Microsoft Advertising UET", "page visits", "MC-A5-CLM-005", "NONE", null, null],
  ],
  [
    "MC-A5-MAP-004",
    ["Microsoft Advertising", "conversion goals", "MC-A5-CLM-006", "NONE", null, null],
  ],
  [
    "MC-A5-MAP-005",
    [
      "Microsoft Advertising",
      "offline conversions",
      "MC-A5-CLM-007",
      "CANONICAL_EVENT",
      "MC-A0-EVT-OFFLINE_CONVERSION",
      null,
    ],
  ],
  [
    "MC-A5-MAP-006",
    [
      "Microsoft Advertising API",
      "reported conversions",
      "MC-A5-CLM-022",
      "CANONICAL_ATTRIBUTION",
      null,
      "MC-A0-ATT-PLATFORM_REPORTING",
    ],
  ],
  ["MC-A5-MAP-007", ["Microsoft Advertising", "lead goals", "MC-A5-CLM-023", "NONE", null, null]],
  ["MC-A5-MAP-008", ["Bing Webmaster Tools", "indexed URLs", "MC-A5-CLM-024", "NONE", null, null]],
]);
const expectedMappingCrossPackReferences = new Map([
  ["MC-A5-MAP-001", ["MC-A5-XPK-001"]],
  ["MC-A5-MAP-002", ["MC-A5-XPK-002"]],
  ["MC-A5-MAP-003", ["MC-A5-XPK-003"]],
  ["MC-A5-MAP-004", ["MC-A5-XPK-004", "MC-A5-XPK-005", "MC-A5-XPK-006"]],
  ["MC-A5-MAP-005", ["MC-A5-XPK-006", "MC-A5-XPK-007"]],
  ["MC-A5-MAP-006", ["MC-A5-XPK-008", "MC-A5-XPK-009"]],
  ["MC-A5-MAP-007", ["MC-A5-XPK-004", "MC-A5-XPK-005"]],
  ["MC-A5-MAP-008", []],
]);
const a0Directory = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a0");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const hasString = (value) => typeof value === "string" && value.trim().length > 0;
const addError = (errors, message) => errors.push(message);

async function parseJsonl(directory, fileName, errors) {
  let content = "";
  try {
    content = await readFile(path.join(directory, fileName), "utf8");
  } catch {
    addError(errors, `${fileName} is required.`);
    return { content, rows: [] };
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
    if (!hasString(row[idField]))
      addError(errors, `${fileName} has a record without stable ${idField}.`);
    else if (ids.has(row[idField])) addError(errors, `${fileName} duplicates ${row[idField]}.`);
    else ids.add(row[idField]);
  }
  return { content, rows };
}

async function readA0(errors) {
  const read = async (fileName) => {
    try {
      return (await readFile(path.join(a0Directory, fileName), "utf8"))
        .split(/\r?\n/)
        .filter(Boolean)
        .map((line) => JSON.parse(line));
    } catch {
      addError(errors, `A0 ${fileName} cannot be read for cross-pack validation.`);
      return [];
    }
  };
  const events = await read("canonical_events.jsonl");
  const attributions = await read("attribution_terms.jsonl");
  return {
    events: new Set(events.map((row) => row.canonical_event_id)),
    attributions: new Set(attributions.map((row) => row.attribution_id)),
  };
}

async function validateShape(directory, errors) {
  try {
    const entries = await readdir(directory, { withFileTypes: true });
    const expected = new Set(["subpack_manifest.json", ...canonicalArtifactFiles]);
    for (const entry of entries)
      if (!entry.isFile() || !expected.has(entry.name))
        addError(errors, `A5 directory contains unexpected entry ${entry.name}.`);
    for (const fileName of expected)
      if (!entries.some((entry) => entry.isFile() && entry.name === fileName))
        addError(errors, `A5 directory omits expected file ${fileName}.`);
  } catch {
    addError(errors, `A5 directory cannot be read: ${directory}`);
  }
}

function requiredFields(errors, row, id, fields) {
  for (const field of fields)
    if (!(field in row)) addError(errors, `${id} is missing required field ${field}.`);
}

function validateOwnership(errors, datasets) {
  for (const fileName of canonicalArtifactFiles) {
    const idField = idFields[fileName];
    for (const row of datasets[fileName].rows) {
      const id = row[idField] ?? fileName;
      if (hasString(row[idField]) && !row[idField].startsWith("MC-A5-"))
        addError(errors, `${id} has an ID outside the A5 namespace.`);
      if (fileName !== "evidence.jsonl" && row.subpack !== "A5")
        addError(errors, `${id} belongs to ${row.subpack ?? "no subpack"}, not A5.`);
    }
  }
}

function validateQueries(errors, rows) {
  if (rows.length < 3 || rows.length > 15)
    addError(errors, `A5 needs 3 to 15 official retrieval queries, found ${rows.length}.`);
  const ids = new Set();
  for (const row of rows) {
    const id = row.query_id ?? "query";
    requiredFields(errors, row, id, [
      "query",
      "purpose",
      "source_constraint",
      "executed_at",
      "result_source_ids",
      "completion_status",
    ]);
    ids.add(row.query_id);
    if (row.subpack !== "A5") addError(errors, `${id} has wrong subpack.`);
    if (row.source_constraint !== "FIRST_PARTY_MICROSOFT_ADVERTISING_AND_BING_DOCUMENTATION_ONLY")
      addError(errors, `${id} has an unconstrained source query.`);
    if (
      !hasString(row.query) ||
      !hasString(row.purpose) ||
      !Array.isArray(row.result_source_ids) ||
      !row.result_source_ids.length
    )
      addError(errors, `${id} is not a traceable source-constrained query.`);
    if (
      row.executed_at !== "2026-08-22T00:00:00.000Z" ||
      row.completion_status !== "COMPLETED_OFFICIAL_RESULT_REVIEWED"
    )
      addError(errors, `${id} has an invalid completed-query snapshot.`);
  }
  return ids;
}

function validateSources(errors, rows, queryIds) {
  if (rows.length < 10 || rows.length > 15)
    addError(errors, `A5 needs 10 to 15 official sources, found ${rows.length}.`);
  const sourceById = new Map();
  const versions = new Set();
  for (const row of rows) {
    const id = row.source_id ?? "source";
    requiredFields(errors, row, id, [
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
    sourceById.set(row.source_id, row);
    const semantic = expectedSourceSemantics.get(id);
    if (
      !semantic ||
      row.title !== semantic[0] ||
      row.canonical_url !== semantic[1] ||
      !semantic.slice(2).every((locatorPin) => row.exact_locator?.includes(locatorPin))
    )
      addError(
        errors,
        `${id} has a semantic URL/title/locator mismatch; expected ${semantic?.[0] ?? "a pinned A5 source"}.`,
      );
    const metadata = expectedSourceMetadata.get(id);
    if (
      metadata &&
      (row.published_or_updated_at !== metadata[0] || row.api_or_product_version !== metadata[1])
    )
      addError(errors, `${id} has a drifted official policy date or product-version status.`);
    if (row.subpack !== "A5") addError(errors, `${id} has wrong subpack.`);
    if (!hasString(row.source_version_id) || versions.has(row.source_version_id))
      addError(errors, `${id} has a missing or non-unique source version ID.`);
    versions.add(row.source_version_id);
    if (
      !hasString(row.exact_locator) ||
      !/Heading:|sections?:|elements?:|objects?:|clauses?:|steps?:|recognized markup:/i.test(
        row.exact_locator,
      )
    )
      addError(errors, `${id} lacks an exact heading, API object, or policy-clause locator.`);
    if (
      row.procedural_evidence_scope !==
      "SPECIFIC_GUIDE_OR_REFERENCE_WITH_EXACT_HEADING_API_OBJECT_OR_POLICY_CLAUSE"
    )
      addError(errors, `${id} uses an insufficient evidence scope.`);
    if (!hasString(row.api_or_product_version) || /UNKNOWN/i.test(row.api_or_product_version))
      addError(errors, `${id} lacks a specific product/API version status.`);
    if (
      !hasString(row.access_authentication_status) ||
      /UNKNOWN/i.test(row.access_authentication_status)
    )
      addError(errors, `${id} lacks an access/authentication status.`);
    if (row.accessed_at !== "2026-08-22T00:00:00.000Z")
      addError(errors, `${id} has an invalid access snapshot.`);
    if (row.rights_status !== "REFERENCE_ONLY") addError(errors, `${id} must be REFERENCE_ONLY.`);
    for (const [permission, expected] of Object.entries(expectedPermissions))
      if (row.permissions?.[permission] !== expected)
        addError(errors, `${id} has non-reference-only permission ${permission}.`);
    if (row.vendor_sourced !== true) addError(errors, `${id} must be labelled vendor_sourced.`);
    if (
      !Array.isArray(row.discovery_query_ids) ||
      row.discovery_query_ids.length < 1 ||
      !row.discovery_query_ids.every((queryId) => queryIds.has(queryId))
    )
      addError(errors, `${id} lacks a valid discovery-query reference.`);
    try {
      const host = new URL(row.canonical_url).hostname;
      if (!["learn.microsoft.com", "bing.com", "www.bing.com", "www2.bing.com"].includes(host))
        addError(errors, `${id} is not on an allowed official Microsoft/Bing host.`);
    } catch {
      addError(errors, `${id} has an invalid official canonical URL.`);
    }
  }
  return sourceById;
}

function validateCrossPack(errors, rows, a0) {
  const seen = new Set();
  for (const row of rows) {
    const id = row.reference_id ?? "cross-pack reference";
    requiredFields(errors, row, id, [
      "referenced_subpack",
      "referenced_file",
      "referenced_id",
      "referenced_version_id",
      "reference_kind",
      "use",
    ]);
    if (row.subpack !== "A5" || row.referenced_subpack !== "A0")
      addError(errors, `${id} has an invalid cross-pack scope.`);
    const expected = expectedCrossPackSemantics.get(id);
    if (
      !expected ||
      row.referenced_file !== expected[0] ||
      row.referenced_id !== expected[1] ||
      row.reference_kind !== expected[2] ||
      row.referenced_version_id !== null
    )
      addError(errors, `${id} has a wrong A0 file, ID, version, or reference kind.`);
    if (row.reference_kind === "STABLE_CANONICAL_EVENT_ID") {
      if (
        row.referenced_file !== "canonical_events.jsonl" ||
        row.referenced_version_id !== null ||
        !a0.events.has(row.referenced_id)
      )
        addError(errors, `${id} references a missing or malformed A0 canonical event.`);
      seen.add(row.referenced_id);
    } else if (row.reference_kind === "STABLE_CANONICAL_ATTRIBUTION_ID") {
      if (
        row.referenced_file !== "attribution_terms.jsonl" ||
        row.referenced_version_id !== null ||
        !a0.attributions.has(row.referenced_id)
      )
        addError(errors, `${id} references a missing or malformed A0 attribution term.`);
      seen.add(row.referenced_id);
    } else addError(errors, `${id} has an unsupported cross-pack reference kind.`);
  }
  for (const required of [
    "MC-A0-EVT-CLICK",
    "MC-A0-EVT-PURCHASE",
    "MC-A0-EVT-LEAD",
    "MC-A0-EVT-QUALIFIED_LEAD",
    "MC-A0-EVT-OFFLINE_CONVERSION",
    "MC-A0-ATT-PLATFORM_REPORTING",
    "MC-A0-ATT-INCREMENTALITY",
    "MC-A0-ATT-ATTRIBUTION_WINDOW",
  ])
    if (!seen.has(required))
      addError(errors, `A5 must reference accepted A0 canonical ID ${required}.`);
}

function validateExternalCrossPackUse(errors, datasets) {
  const crossPackIds = new Set(
    datasets["cross_pack_references.jsonl"].rows.map((row) => row.reference_id),
  );
  const used = new Set();
  for (const row of datasets["claims.jsonl"].rows) {
    if (!Array.isArray(row.cross_pack_reference_ids)) continue;
    for (const referenceId of row.cross_pack_reference_ids) {
      if (!crossPackIds.has(referenceId))
        addError(errors, `${row.claim_id} references an unknown cross-pack record ${referenceId}.`);
      used.add(referenceId);
    }
  }
  for (const row of datasets["platform_metric_mappings.jsonl"].rows) {
    if (!Array.isArray(row.cross_pack_reference_ids)) continue;
    for (const referenceId of row.cross_pack_reference_ids) {
      if (!crossPackIds.has(referenceId))
        addError(
          errors,
          `${row.mapping_id} references an unknown cross-pack record ${referenceId}.`,
        );
      used.add(referenceId);
    }
  }
  for (const referenceId of crossPackIds)
    if (!used.has(referenceId))
      addError(
        errors,
        `${referenceId} is only declared inside cross_pack_references.jsonl and has no external A5 use.`,
      );
}

function validateClaimsEvidenceQualifications(errors, datasets, sourceById) {
  const claims = datasets["claims.jsonl"].rows;
  const evidence = datasets["evidence.jsonl"].rows;
  const qualifications = datasets["qualifications.jsonl"].rows;
  if (claims.length < 18 || claims.length > 25)
    addError(errors, `A5 needs 18 to 25 claims, found ${claims.length}.`);
  const claimById = new Map(claims.map((row) => [row.claim_id, row]));
  const evidenceById = new Map(evidence.map((row) => [row.evidence_id, row]));
  for (const claim of claims) {
    const id = claim.claim_id ?? "claim";
    requiredFields(errors, claim, id, [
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
      "source_id",
      "cross_pack_reference_ids",
    ]);
    if (claim.subpack !== "A5") addError(errors, `${id} has wrong subpack.`);
    if (claim.review_status === "APPROVED") addError(errors, `${id} must not be APPROVED.`);
    if (claim.vendor_sourced !== true) addError(errors, `${id} must be labelled vendor_sourced.`);
    if (
      claim.evidence_grade !== "OFFICIAL_SOURCE_SUPPORTED" ||
      !Array.isArray(claim.supporting_evidence_ids) ||
      claim.supporting_evidence_ids.length !== 1
    )
      addError(errors, `${id} must have exactly one official source-supporting evidence link.`);
    if (!Array.isArray(claim.conditions) || !claim.conditions.length)
      addError(errors, `${id} lacks required conditions.`);
    if (!Array.isArray(claim.exceptions) || !claim.exceptions.length)
      addError(errors, `${id} lacks required exceptions.`);
    if (!Array.isArray(claim.limitations) || !claim.limitations.length)
      addError(errors, `${id} lacks a qualification or limitation.`);
    if (/guarantee|always works|profitable|rank #1/i.test(claim.statement))
      addError(errors, `${id} exceeds a mechanics, indexing, or policy truth boundary.`);
    if (
      /(^|_)ATTRIBUTION(_|$)/.test(claim.claim_type) &&
      !/incremental/i.test(claim.limitations.join(" "))
    )
      addError(errors, `${id} must preserve attribution versus incrementality.`);
    const semantic = expectedClaimSemantics.get(id);
    if (semantic && (claim.source_id !== semantic[0] || !semantic[1].test(claim.statement)))
      addError(
        errors,
        `${id} has a semantic source/statement mismatch; expected source ${semantic[0]}.`,
      );
    if (!Array.isArray(claim.cross_pack_reference_ids))
      addError(errors, `${id} lacks explicit cross-pack reference IDs.`);
    const expectedCrossPack = expectedClaimCrossPackReferences.get(id);
    if (
      !expectedCrossPack ||
      JSON.stringify(claim.cross_pack_reference_ids) !== JSON.stringify(expectedCrossPack)
    )
      addError(errors, `${id} has a semantic A0 cross-pack reference mismatch.`);
  }
  const tupleIds = new Map();
  for (const item of evidence) {
    const id = item.evidence_id ?? "evidence";
    requiredFields(errors, item, id, [
      "claim_id",
      "source_id",
      "source_version_id",
      "source_origin_subpack",
      "relationship",
      "exact_locator",
      "rights_check_passed",
    ]);
    const claim = claimById.get(item.claim_id);
    const source = sourceById.get(item.source_id);
    if (!claim) addError(errors, `${id} references a missing claim.`);
    if (claim && !claim.supporting_evidence_ids?.includes(id))
      addError(errors, `${id} is not reciprocally declared by ${item.claim_id}.`);
    if (!hasString(item.exact_locator)) addError(errors, `${id} lacks an exact locator.`);
    if (item.relationship !== "SUPPORTS" || item.rights_check_passed !== true)
      addError(errors, `${id} fails its source-support or rights boundary.`);
    if (
      item.source_origin_subpack !== "A5" ||
      !source ||
      source.source_version_id !== item.source_version_id ||
      source.exact_locator !== item.exact_locator
    )
      addError(errors, `${id} has an invalid source/version/locator reference.`);
    if (source && claim && source.platform !== claim.platform)
      addError(
        errors,
        `${id} crosses source platform ${source.platform} with claim platform ${claim.platform}.`,
      );
    const tuple = `${claim?.statement ?? ""}\u0000${item.source_version_id ?? ""}\u0000${item.exact_locator ?? ""}`;
    if (tupleIds.has(tuple))
      addError(
        errors,
        `${id} duplicates ${tupleIds.get(tuple)}'s claim statement/source-version/exact-locator tuple.`,
      );
    else tupleIds.set(tuple, id);
  }
  for (const claim of claims)
    for (const evidenceId of claim.supporting_evidence_ids ?? [])
      if (evidenceById.get(evidenceId)?.claim_id !== claim.claim_id)
        addError(
          errors,
          `${claim.claim_id} has a cross-wired supporting evidence link ${evidenceId}.`,
        );
  const qCount = new Map();
  for (const qualification of qualifications) {
    const id = qualification.qualification_id ?? "qualification";
    requiredFields(errors, qualification, id, [
      "claim_id",
      "qualification_type",
      "statement",
      "supporting_evidence_ids",
      "review_status",
    ]);
    const claim = claimById.get(qualification.claim_id);
    if (!claim) addError(errors, `${id} references a missing claim.`);
    else qCount.set(qualification.claim_id, (qCount.get(qualification.claim_id) ?? 0) + 1);
    if (qualification.subpack !== "A5")
      addError(errors, `${id} belongs to ${qualification.subpack ?? "no subpack"}, not A5.`);
    if (
      !Array.isArray(qualification.supporting_evidence_ids) ||
      qualification.supporting_evidence_ids.length !== 1 ||
      !qualification.supporting_evidence_ids.every((evidenceId) => evidenceById.has(evidenceId))
    )
      addError(errors, `${id} has no source-linked evidence.`);
    if (
      claim &&
      (qualification.qualification_id !== `MC-A5-QLF-${claim.claim_id.slice(-3)}` ||
        qualification.supporting_evidence_ids?.length !== 1 ||
        qualification.supporting_evidence_ids[0] !== `MC-A5-EVD-${claim.claim_id.slice(-3)}` ||
        qualification.supporting_evidence_ids?.some(
          (evidenceId) => evidenceById.get(evidenceId)?.claim_id !== claim.claim_id,
        ) ||
        !claim.limitations.includes(qualification.statement))
    )
      addError(errors, `${id} has evidence, ID, or limitation from a different claim.`);
    if (qualification.review_status === "APPROVED") addError(errors, `${id} must not be APPROVED.`);
  }
  for (const claim of claims)
    if (qCount.get(claim.claim_id) !== 1)
      addError(errors, `${claim.claim_id} must have exactly one linked qualification.`);
  return claimById;
}

function validateCoverage(errors, datasets, sourceById, claimById) {
  const rows = datasets["coverage_matrix.jsonl"].rows;
  const byId = new Map(rows.map((row) => [row.coverage_topic_id, row]));
  if (rows.length !== atomicCoverageDefinitions.length)
    addError(
      errors,
      "A5 coverage matrix must enumerate every mandatory atomic topic exactly once.",
    );
  for (const [suffix, topic, platform, sourceId, atomicRequirement] of atomicCoverageDefinitions) {
    const id = `MC-A5-COV-${topic}`;
    const row = byId.get(id);
    const source = sourceById.get(sourceId);
    if (!row) {
      addError(errors, `A5 mandatory atomic coverage topic ${id} is missing.`);
      continue;
    }
    if (row.status !== "COVERED")
      addError(errors, `A5 mandatory atomic coverage topic ${id} is not COVERED.`);
    if (
      row.claim_id !== `MC-A5-CLM-${suffix}` ||
      row.evidence_id !== `MC-A5-EVD-${suffix}` ||
      row.source_id !== sourceId ||
      row.area !== platform ||
      row.atomic_requirement !== atomicRequirement
    )
      addError(errors, `${id} must retain its fixed atomic claim/evidence/source taxonomy chain.`);
    if (!claimById.has(row.claim_id) || !source)
      addError(errors, `${id} has an invalid atomic reference.`);
    if (source && row.exact_locator !== source.exact_locator)
      addError(errors, `${id} has a drifted exact locator.`);
    if (row.review_status === "APPROVED") addError(errors, `${id} must not be APPROVED.`);
  }
}

function validateMappings(errors, rows, claimById, a0) {
  for (const row of rows) {
    const id = row.mapping_id ?? "mapping";
    requiredFields(errors, row, id, [
      "platform",
      "platform_metric",
      "target_kind",
      "canonical_event_id",
      "canonical_attribution_id",
      "related_claim_id",
      "cross_pack_reference_ids",
      "mapping_status",
      "mapping_rule",
      "non_equivalent_to",
      "metric_definition_status",
      "review_status",
    ]);
    if (!claimById.has(row.related_claim_id)) addError(errors, `${id} references a missing claim.`);
    if (
      !Array.isArray(row.non_equivalent_to) ||
      !row.non_equivalent_to.every((value) => a0.events.has(value) || a0.attributions.has(value))
    )
      addError(errors, `${id} has invalid A0 non-equivalence references.`);
    if (
      row.target_kind === "NONE" &&
      (row.canonical_event_id !== null || row.canonical_attribution_id !== null)
    )
      addError(errors, `${id} must not assign a target while mapping is unresolved.`);
    if (
      row.target_kind === "CANONICAL_EVENT" &&
      (!a0.events.has(row.canonical_event_id) || row.canonical_attribution_id !== null)
    )
      addError(errors, `${id} has an invalid canonical-event target.`);
    if (
      row.target_kind === "CANONICAL_ATTRIBUTION" &&
      (row.canonical_event_id !== null || !a0.attributions.has(row.canonical_attribution_id))
    )
      addError(errors, `${id} has an invalid canonical-attribution target.`);
    if (
      row.mapping_status === "REQUIRES_CONFIGURED_BUSINESS_EVENT_MAPPING" &&
      row.target_kind !== "NONE"
    )
      addError(errors, `${id} must preserve unresolved configured-event status.`);
    const semantic = expectedMappingSemantics.get(id);
    if (
      !semantic ||
      row.platform !== semantic[0] ||
      row.platform_metric !== semantic[1] ||
      row.related_claim_id !== semantic[2] ||
      row.target_kind !== semantic[3] ||
      row.canonical_event_id !== semantic[4] ||
      row.canonical_attribution_id !== semantic[5]
    )
      addError(errors, `${id} has a semantic platform/metric/claim/target cross-wire.`);
    const expectedCrossPack = expectedMappingCrossPackReferences.get(id);
    if (
      expectedCrossPack &&
      JSON.stringify(row.cross_pack_reference_ids) !== JSON.stringify(expectedCrossPack)
    )
      addError(errors, `${id} has a semantic A0 cross-pack reference mismatch.`);
    if (
      id === "MC-A5-MAP-004" &&
      (row.target_kind !== "NONE" ||
        !row.non_equivalent_to.includes("MC-A0-EVT-PURCHASE") ||
        !row.non_equivalent_to.includes("MC-A0-EVT-QUALIFIED_LEAD"))
    )
      addError(
        errors,
        "A5 must not merge generic Microsoft conversion goals into purchase or qualified lead.",
      );
    if (
      id === "MC-A5-MAP-007" &&
      (row.target_kind !== "NONE" ||
        !row.non_equivalent_to.includes("MC-A0-EVT-QUALIFIED_LEAD") ||
        /qualified lead/i.test(row.mapping_rule) === false)
    )
      addError(errors, "A5 must not merge generic Microsoft leads into qualified lead.");
    if (
      id === "MC-A5-MAP-006" &&
      (row.canonical_attribution_id !== "MC-A0-ATT-PLATFORM_REPORTING" ||
        !row.non_equivalent_to.includes("MC-A0-ATT-INCREMENTALITY") ||
        /incrementality/i.test(row.mapping_rule) === false)
    )
      addError(errors, "A5 must preserve platform attribution versus incrementality.");
  }
}

const expectedLifecycleSemantics = new Map([
  [
    "MC-A5-LCY-001",
    [
      "Microsoft Advertising API",
      "CAMPAIGN_MANAGEMENT_BULK_REPORTING_V13_CURRENT_REFERENCE",
      "CURRENT",
      "MC-A5-SRC-005",
      /Service throttling and request limits are volatile/i,
    ],
  ],
  [
    "MC-A5-LCY-002",
    [
      "Bing Webmaster Tools",
      "CURRENT_UNVERSIONED_WEBMASTER_TOOLS_REFERENCE",
      "CURRENT",
      "MC-A5-SRC-009",
      /URL submission, IndexNow, quotas, crawl, and indexing behavior are volatile/i,
    ],
  ],
  [
    "MC-A5-LCY-003",
    [
      "Microsoft Advertising Reporting API",
      "VIEWTHROUGHCONVERSIONS_DEPRECATED_SINCE_2022_USE_VIEWTHROUGHCONVERSIONSQUALIFIED",
      "DEPRECATED",
      "MC-A5-SRC-015",
      /ViewThroughConversions has been deprecated since 2022.*ViewThroughConversionsQualified/i,
    ],
  ],
]);

function validateLifecycle(errors, rows, sourceById) {
  if (rows.length !== expectedLifecycleSemantics.size)
    addError(errors, "A5 lifecycle records must retain every pinned current or deprecated record.");
  for (const row of rows) {
    const id = row.lifecycle_id ?? "lifecycle";
    requiredFields(errors, row, id, [
      "product",
      "version_or_policy",
      "status",
      "effective_or_sunset_date",
      "source_id",
      "source_version_id",
      "notes",
    ]);
    const source = sourceById.get(row.source_id);
    if (!source || source.source_version_id !== row.source_version_id)
      addError(errors, `${id} has an invalid source/version lifecycle reference.`);
    const semantic = expectedLifecycleSemantics.get(id);
    if (
      !semantic ||
      row.product !== semantic[0] ||
      row.version_or_policy !== semantic[1] ||
      row.status !== semantic[2] ||
      row.source_id !== semantic[3] ||
      !semantic[4].test(row.notes ?? "")
    )
      addError(errors, `${id} has a semantic lifecycle source/status/version/note mismatch.`);
  }
}

function validateEvaluation(errors, datasets, claimById) {
  const queryIds = new Set(datasets["search_queries.jsonl"].rows.map((row) => row.query_id));
  for (const challenge of datasets["challenge_records.jsonl"].rows) {
    requiredFields(errors, challenge, challenge.challenge_id ?? "challenge", [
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
      !challenge.challenge_query_ids?.every((id) => queryIds.has(id))
    )
      addError(errors, `${challenge.challenge_id} has invalid claim or query references.`);
    if (
      challenge.challenge_search_status !== "COMPLETED_WITH_TRACEABLE_OFFICIAL_QUERY_EVIDENCE" ||
      challenge.agent_agreement_is_evidence !== false
    )
      addError(errors, `${challenge.challenge_id} is not a completed traceable challenge record.`);
  }
  for (const claim of claimById.values())
    if (
      claim.high_impact &&
      !datasets["challenge_records.jsonl"].rows.some((row) => row.claim_id === claim.claim_id)
    )
      addError(errors, `${claim.claim_id} lacks a completed high-impact challenge record.`);
  const scenarios = datasets["held_out_scenarios.jsonl"].rows;
  if (scenarios.length < 4 || scenarios.length > 5)
    addError(errors, `A5 needs 4 to 5 held-out scenarios, found ${scenarios.length}.`);
  for (const scenario of scenarios)
    if (
      scenario.status !== "HELD_OUT_NOT_EXECUTED" ||
      !scenario.required_claim_ids?.every((id) => claimById.has(id)) ||
      !scenario.required_response_labels?.some((label) =>
        /DO_NOT|CHECK|REQUIRE|USE_|OBSERVATION/i.test(label),
      )
    )
      addError(errors, `${scenario.scenario_id} lacks held-out safe-response coverage.`);
  const tests = datasets["retrieval_tests.jsonl"].rows;
  if (tests.length < 3 || tests.length > 3)
    addError(errors, `A5 needs 3 retrieval specifications, found ${tests.length}.`);
  for (const test of tests) {
    requiredFields(errors, test, test.retrieval_test_id ?? "retrieval test", [
      "query",
      "expected_record_ids",
      "expected_response_labels",
      "must_not_state",
      "offline_status",
      "live_execution_status",
    ]);
    if (
      !test.expected_record_ids?.every((id) => claimById.has(id)) ||
      test.offline_status !== "VALIDATED_BY_DETERMINISTIC_BUNDLE_VALIDATOR" ||
      test.live_execution_status !== "NOT_EXECUTED_EMPTY_DATABASE_AND_NO_AUTHORIZED_IMPORT"
    )
      addError(
        errors,
        `${test.retrieval_test_id} has invalid retrieval references or execution state.`,
      );
    if (
      !test.expected_response_labels?.some((label) =>
        /DO_NOT|CHECK|REQUIRE|USE_|OBSERVATION/i.test(label),
      )
    )
      addError(errors, `${test.retrieval_test_id} lacks a safe response label.`);
  }
}

async function validateManifest(errors, directory, datasets) {
  let manifest;
  try {
    manifest = JSON.parse(await readFile(path.join(directory, "subpack_manifest.json"), "utf8"));
  } catch {
    addError(errors, "subpack_manifest.json is missing or invalid JSON.");
    return null;
  }
  if (
    manifest.candidate_version !== "0.2.0-candidate.1" ||
    manifest.subpack !== "A5" ||
    manifest.release_state !== "CANDIDATE" ||
    manifest.implementation_state !== "IN_PROGRESS"
  )
    addError(errors, "A5 manifest must remain 0.2.0-candidate.1 / A5 / CANDIDATE / IN_PROGRESS.");
  if (
    manifest.coverage_contract?.version !== A5_MICROSOFT_BING_COVERAGE_CONTRACT_VERSION ||
    manifest.coverage_contract?.topic_count !== A5_MICROSOFT_BING_COVERAGE_CONTRACT_COUNT ||
    manifest.coverage_contract?.sha256 !== A5_MICROSOFT_BING_COVERAGE_CONTRACT_SHA256
  )
    addError(errors, "A5 manifest must retain the pinned coverage contract version/count/hash.");
  if (
    manifest.qualified_unique_official_source_count !== 15 ||
    manifest.source_count_target !== "10_TO_15"
  )
    addError(
      errors,
      "A5 manifest must report 15 qualified official sources and the 10_TO_15 target.",
    );
  if (
    !Array.isArray(manifest.canonical_artifacts) ||
    manifest.canonical_artifacts.length !== canonicalArtifactFiles.length
  ) {
    addError(errors, "A5 manifest must hash every canonical JSONL artifact exactly once.");
    return manifest;
  }
  for (const [index, artifact] of manifest.canonical_artifacts.entries()) {
    const fileName = canonicalArtifactFiles[index];
    if (artifact?.file !== fileName)
      addError(errors, "A5 manifest canonical artifact order or names have drifted.");
    const dataset = datasets[fileName];
    if (artifact?.records !== dataset.rows.length || artifact?.sha256 !== sha256(dataset.content))
      addError(errors, `Manifest drift for ${fileName}.`);
  }
  const expectedHash = sha256(
    manifest.canonical_artifacts
      .map((artifact) => `${artifact.file}:${artifact.sha256}`)
      .join("\n"),
  );
  if (manifest.content_hash !== expectedHash)
    addError(errors, "A5 manifest content hash has drifted.");
  if (
    !/Canonical JSONL artifacts only/i.test(manifest.manifest_boundary?.included ?? "") ||
    !/self-reference cycle/i.test(manifest.manifest_boundary?.excluded ?? "") ||
    !/no CSV/i.test(manifest.manifest_boundary?.excluded ?? "")
  )
    addError(
      errors,
      "A5 manifest must explain its JSONL-only, no-CSV, and self-reference boundary.",
    );
  for (const fileName of canonicalArtifactFiles)
    if (manifest.counts?.[fileName.replace(/\.jsonl$/, "")] !== datasets[fileName].rows.length)
      addError(
        errors,
        `Manifest count ${fileName.replace(/\.jsonl$/, "")} does not match actual dataset.`,
      );
  return manifest;
}

export async function validateLaneAA5MicrosoftBing(directory = defaultDirectory) {
  const errors = [];
  await validateShape(directory, errors);
  const datasets = {};
  for (const fileName of canonicalArtifactFiles)
    datasets[fileName] = await parseJsonl(directory, fileName, errors);
  validateOwnership(errors, datasets);
  const queryIds = validateQueries(errors, datasets["search_queries.jsonl"].rows);
  const sourceById = validateSources(errors, datasets["sources.jsonl"].rows, queryIds);
  for (const query of datasets["search_queries.jsonl"].rows)
    for (const sourceId of query.result_source_ids ?? []) {
      if (!sourceById.has(sourceId))
        addError(errors, `${query.query_id} references an unknown A5 official result source.`);
      else if (!sourceById.get(sourceId).discovery_query_ids?.includes(query.query_id))
        addError(
          errors,
          `${query.query_id} and ${sourceId} do not have reciprocal discovery references.`,
        );
    }
  const a0 = await readA0(errors);
  validateCrossPack(errors, datasets["cross_pack_references.jsonl"].rows, a0);
  validateExternalCrossPackUse(errors, datasets);
  const claimById = validateClaimsEvidenceQualifications(errors, datasets, sourceById);
  validateCoverage(errors, datasets, sourceById, claimById);
  validateMappings(errors, datasets["platform_metric_mappings.jsonl"].rows, claimById, a0);
  validateLifecycle(errors, datasets["lifecycle_records.jsonl"].rows, sourceById);
  validateEvaluation(errors, datasets, claimById);
  const manifest = await validateManifest(errors, directory, datasets);
  return {
    errors,
    counts: Object.fromEntries(
      canonicalArtifactFiles.map((fileName) => [
        fileName.replace(/\.jsonl$/, ""),
        datasets[fileName].rows.length,
      ]),
    ),
    manifestHash: manifest?.content_hash ?? null,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const directory = path.resolve(process.cwd(), process.argv[2] ?? defaultDirectory);
  const result = await validateLaneAA5MicrosoftBing(directory);
  if (result.errors.length) {
    console.error("Lane A A5 Microsoft/Bing validation failed:");
    for (const error of result.errors) console.error(`- ${error}`);
    process.exitCode = 1;
  } else {
    console.log("Lane A A5 Microsoft/Bing validation passed.");
    console.log(
      `Counts: ${Object.entries(result.counts)
        .map(([key, value]) => `${key}=${value}`)
        .join("; ")}.`,
    );
    console.log(`Release: CANDIDATE/IN_PROGRESS; manifest_hash=${result.manifestHash}.`);
  }
}
