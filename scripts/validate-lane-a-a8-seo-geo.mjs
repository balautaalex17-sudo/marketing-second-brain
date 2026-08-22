import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  A8_SEO_GEO_CONTRACT_COUNT,
  A8_SEO_GEO_CONTRACT_SHA256,
  A8_SEO_GEO_CONTRACT_VERSION,
  atomicCoverageDefinitions,
} from "../lib/marketing-core/lane-a/a8-seo-geo-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defaultDirectory = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a8");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const canonicalArtifactFiles = [
  "search_queries.jsonl",
  "sources.jsonl",
  "search_control_schema.jsonl",
  "crawler_controls.jsonl",
  "cross_pack_references.jsonl",
  "state_mappings.jsonl",
  "coverage_matrix.jsonl",
  "lifecycle_records.jsonl",
  "claims.jsonl",
  "evidence.jsonl",
  "qualifications.jsonl",
  "challenge_records.jsonl",
  "held_out_scenarios.jsonl",
  "retrieval_specs.jsonl",
  "retrieval_tests.jsonl",
];
const referenceOnlyPermissions = {
  store_metadata: true,
  store_original_summary: true,
  store_short_excerpt: false,
  store_full_text: false,
  create_embeddings: false,
  fine_tune: false,
  redistribute: false,
  commercial_internal_use: false,
};
const officialHosts = ["developers.google.com", "support.google.com", "www.bing.com"];
const expectedSourcePins = new Map([
  [
    "MC-A8-SRC-001",
    [
      "https://developers.google.com/search/docs/crawling-indexing/googlebot",
      ["Googlebot Smartphone", "Googlebot Desktop", "Verifying Googlebot"],
    ],
  ],
  [
    "MC-A8-SRC-002",
    [
      "https://developers.google.com/search/docs/crawling-indexing/robots/intro",
      ["Introduction to robots.txt", "not a mechanism", "noindex"],
    ],
  ],
  [
    "MC-A8-SRC-003",
    [
      "https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag",
      ["noindex", "data-nosnippet", "X-Robots-Tag"],
    ],
  ],
  [
    "MC-A8-SRC-004",
    [
      "https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls",
      ["canonical", "sitemap", "robots.txt"],
    ],
  ],
  [
    "MC-A8-SRC-005",
    [
      "https://developers.google.com/search/docs/crawling-indexing/301-redirects",
      ["301", "308", "302"],
    ],
  ],
  [
    "MC-A8-SRC-006",
    [
      "https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data",
      ["required", "Rich Results Test", "eligibility"],
    ],
  ],
  [
    "MC-A8-SRC-008",
    [
      "https://developers.google.com/search/docs/appearance/ai-features",
      [
        "nosnippet",
        "data-nosnippet",
        "max-snippet",
        "noindex",
        "eligibility",
        "isn't guaranteed",
        "preview controls",
      ],
    ],
  ],
  [
    "MC-A8-SRC-009",
    [
      "https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers",
      ["Google-Extended", "robots.txt", "user-agent"],
    ],
  ],
  [
    "MC-A8-SRC-010",
    [
      "https://www.bing.com/webmasters/help/which-crawlers-does-bing-use-8c184ec0",
      ["Which Crawlers Does Bing Use?", "Bingbot", "BingPreview", "robots.txt", "Crawl control"],
    ],
  ],
]);
const expectedSourceDates = new Map([
  ["MC-A8-SRC-002", "2025-12-10"],
  ["MC-A8-SRC-003", "2026-03-24"],
  ["MC-A8-SRC-004", "2026-07-10"],
  ["MC-A8-SRC-006", "2025-12-10"],
  ["MC-A8-SRC-008", "2026-07-10"],
  ["MC-A8-SRC-009", "2026-07-14"],
]);
const expectedCrossPacks = new Map([
  [
    "MC-A1-SRC-020",
    [
      "A1",
      "A1:MC-A1-SRC-020:2026-08-22",
      "https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics",
      "49052726836c76c63089c2c735c0b5532c2974831348cf049495ceed8d389733",
    ],
  ],
  [
    "MC-A1-SRC-021",
    [
      "A1",
      "A1:MC-A1-SRC-021:2026-08-22",
      "https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap?hl=en",
      "49052726836c76c63089c2c735c0b5532c2974831348cf049495ceed8d389733",
    ],
  ],
  [
    "MC-A1-SRC-023",
    [
      "A1",
      "A1:MC-A1-SRC-023:2026-08-22",
      "https://developers.google.com/search/docs/appearance/core-web-vitals",
      "49052726836c76c63089c2c735c0b5532c2974831348cf049495ceed8d389733",
    ],
  ],
  [
    "MC-A1-SRC-025",
    [
      "A1",
      "A1:MC-A1-SRC-025:2026-08-22",
      "https://developers.google.com/search/docs/specialty/international/localized-versions",
      "49052726836c76c63089c2c735c0b5532c2974831348cf049495ceed8d389733",
    ],
  ],
  [
    "MC-A1-SRC-068",
    [
      "A1",
      "A1:MC-A1-SRC-068:2026-08-22",
      "https://developers.google.com/search/docs/crawling-indexing/mobile/mobile-sites-mobile-first-indexing",
      "49052726836c76c63089c2c735c0b5532c2974831348cf049495ceed8d389733",
    ],
  ],
  [
    "MC-A1-SRC-069",
    [
      "A1",
      "A1:MC-A1-SRC-069:2026-08-22",
      "https://developers.google.com/search/docs/specialty/ecommerce/share-your-product-data-with-google",
      "49052726836c76c63089c2c735c0b5532c2974831348cf049495ceed8d389733",
    ],
  ],
  [
    "MC-A1-SRC-070",
    [
      "A1",
      "A1:MC-A1-SRC-070:2026-08-22",
      "https://developers.google.com/search/docs/essentials/spam-policies",
      "49052726836c76c63089c2c735c0b5532c2974831348cf049495ceed8d389733",
    ],
  ],
  [
    "MC-A1-SRC-086",
    [
      "A1",
      "A1:MC-A1-SRC-086:2026-08-22",
      "https://support.google.com/webmasters/answer/7042828?hl=en",
      "49052726836c76c63089c2c735c0b5532c2974831348cf049495ceed8d389733",
    ],
  ],
  [
    "MC-A5-SRC-009",
    [
      "A5",
      "A5:MC-A5-SRC-009:2026-08-22",
      "https://www.bing.com/webmasters/help/URL-Submission-62f2860b",
      "7b33c7c761b35d917eca55965ebae37983506b9c7eb64afff5e07dbdc72fbf58",
    ],
  ],
  [
    "MC-A5-SRC-010",
    [
      "A5",
      "A5:MC-A5-SRC-010:2026-08-22",
      "https://www.bing.com/webmasters/help/URL-Inspection-55a30305",
      "7b33c7c761b35d917eca55965ebae37983506b9c7eb64afff5e07dbdc72fbf58",
    ],
  ],
]);
const a0ManifestHash = "be5106d50c720143527fa11892c0223fbbdee4bcf081efe7e3753d1e406114fd";
const requiredStateNames = [
  "SUBMITTED",
  "DISCOVERED",
  "CRAWLED",
  "RENDERED",
  "INDEXED",
  "RANKED",
  "VISITED",
  "CONVERSION",
];
const qualificationTermsByClaimType = new Map([
  ["GOOGLEBOT_CRAWL_IDENTITY", ["spoofed", "reverse-DNS"]],
  ["ROBOTS_TXT_CRAWL_CONTROL", ["robots.txt", "index"]],
  ["ROBOTS_META_AND_PREVIEW_CONTROLS", ["crawler", "X-Robots-Tag"]],
  ["CRAWL_DISCOVERY_AND_SITEMAP_SIGNALS", ["sitemap", "crawled"]],
  ["CANONICAL_SELECTION", ["canonical", "preference"]],
  ["REDIRECT_STATUS_SEMANTICS", ["redirect", "incrementality"]],
  ["STRUCTURED_DATA_ELIGIBILITY", ["structured-data", "ranking"]],
  ["SEARCH_CONSOLE_REPORTING_BOUNDARY", ["Search Console", "incrementality"]],
  ["CORE_WEB_VITALS_FIELD_DATA", ["Core Web Vitals", "conversion"]],
  ["MOBILE_FIRST_INDEXING", ["Mobile-first", "rank"]],
  ["JAVASCRIPT_RENDERING_STATE", ["rendering", "indexing"]],
  ["INTERNATIONAL_HREFLANG", ["hreflang", "business events"]],
  ["GOOGLE_SPAM_AND_MANUAL_ACTIONS", ["Spam", "placement"]],
  ["PRODUCT_DATA_AND_FEEDS", ["Merchant Center", "sales"]],
  ["BING_INDEXNOW_SUBMISSION", ["submission", "indexed"]],
  ["BING_URL_INSPECTION_MARKUP", ["Inspection", "ranking"]],
  ["GOOGLE_AI_FEATURES_SEARCH_CONTROLS", ["AI-feature", "guaranteed"]],
  ["GOOGLE_EXTENDED_CRAWLER_TOKEN", ["Google-Extended", "citation"]],
  ["SEARCH_STATE_NON_EQUIVALENCE", ["independently evidenced", "monotonic"]],
  ["AI_CITATION_NON_EQUIVALENCE", ["Crawler access", "business outcome"]],
]);
const expectedChallengeQueries = new Map([
  ["MC-A8-CHL-001", ["MC-A8-QRY-001"]],
  ["MC-A8-CHL-002", ["MC-A8-QRY-002"]],
  ["MC-A8-CHL-003", ["MC-A8-QRY-003"]],
  ["MC-A8-CHL-004", ["MC-A8-QRY-010"]],
  ["MC-A8-CHL-005", ["MC-A8-QRY-004"]],
  ["MC-A8-CHL-006", ["MC-A8-QRY-005"]],
  ["MC-A8-CHL-007", ["MC-A8-QRY-006"]],
  ["MC-A8-CHL-008", ["MC-A8-QRY-007"]],
  ["MC-A8-CHL-009", ["MC-A8-QRY-010"]],
  ["MC-A8-CHL-010", ["MC-A8-QRY-010"]],
  ["MC-A8-CHL-011", ["MC-A8-QRY-010"]],
  ["MC-A8-CHL-012", ["MC-A8-QRY-010"]],
  ["MC-A8-CHL-013", ["MC-A8-QRY-010"]],
  ["MC-A8-CHL-014", ["MC-A8-QRY-010"]],
  ["MC-A8-CHL-015", ["MC-A8-QRY-011"]],
  ["MC-A8-CHL-016", ["MC-A8-QRY-011"]],
  ["MC-A8-CHL-017", ["MC-A8-QRY-008"]],
  ["MC-A8-CHL-018", ["MC-A8-QRY-009"]],
  ["MC-A8-CHL-019", []],
  ["MC-A8-CHL-020", ["MC-A8-QRY-003", "MC-A8-QRY-008", "MC-A8-QRY-009"]],
]);

function addError(errors, message) {
  errors.push(message);
}
function requiredFields(errors, row, label, fields) {
  for (const field of fields) {
    if (!(field in row)) addError(errors, `${label} is missing ${field}.`);
  }
}
async function parseJsonl(directory, fileName, errors) {
  let content;
  try {
    content = await readFile(path.join(directory, fileName), "utf8");
  } catch {
    addError(errors, `${fileName} is missing.`);
    return [];
  }
  if (!content.endsWith("\n")) addError(errors, `${fileName} must end with one newline.`);
  const lines = content.split("\n").filter((line) => line.length);
  const rows = [];
  for (const [index, line] of lines.entries()) {
    try {
      rows.push(JSON.parse(line));
    } catch {
      addError(errors, `${fileName} line ${index + 1} is not valid JSON.`);
    }
  }
  return rows;
}
function uniqueIds(errors, rows, key, fileName) {
  const seen = new Set();
  for (const row of rows) {
    if (!row[key]) addError(errors, `${fileName} has a row without ${key}.`);
    else if (seen.has(row[key])) addError(errors, `${fileName} duplicates ${row[key]}.`);
    seen.add(row[key]);
  }
}
async function sourceRows(subpack) {
  try {
    const content = await readFile(
      path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", subpack, "sources.jsonl"),
      "utf8",
    );
    return content
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  } catch {
    return [];
  }
}
async function manifestFor(subpack) {
  try {
    return JSON.parse(
      await readFile(
        path.join(
          root,
          "data",
          "marketing-core-v0.2-candidate",
          "lane-a",
          subpack,
          "subpack_manifest.json",
        ),
        "utf8",
      ),
    );
  } catch {
    return null;
  }
}
function validateQueries(errors, rows, sourceIds, crossIds) {
  uniqueIds(errors, rows, "query_id", "search_queries.jsonl");
  if (rows.length < 8) addError(errors, "A8 needs at least eight official retrieval queries.");
  for (const row of rows) {
    requiredFields(errors, row, row.query_id ?? "query", [
      "query_id",
      "subpack",
      "query",
      "purpose",
      "official_only",
      "result_source_refs",
      "completion_status",
    ]);
    if (
      row.subpack !== "A8" ||
      row.official_only !== true ||
      row.completion_status !== "COMPLETED_OFFICIAL_RESULT_REVIEWED" ||
      !Array.isArray(row.result_source_refs) ||
      !row.result_source_refs.length
    )
      addError(errors, `${row.query_id} has invalid query ownership or completion state.`);
    for (const ref of row.result_source_refs ?? []) {
      const id = ref.includes(":") ? ref.split(":")[1] : `MC-A8-SRC-${ref.slice(3)}`;
      if (!(sourceIds.has(id) || crossIds.has(id)))
        addError(errors, `${row.query_id} references unknown source ${ref}.`);
    }
  }
}
function validateSources(errors, rows, queries, a1Rows, a5Rows) {
  uniqueIds(errors, rows, "source_id", "sources.jsonl");
  if (rows.length < 1) addError(errors, "A8 must include unique sources for uncovered mechanics.");
  const sources = new Map();
  const urls = new Set();
  for (const row of rows) {
    const id = row.source_id ?? "source";
    requiredFields(errors, row, id, [
      "source_version_id",
      "subpack",
      "platform",
      "title",
      "publisher",
      "source_type",
      "canonical_url",
      "accessed_at",
      "api_or_product_version",
      "access_authentication_status",
      "exact_locator",
      "rights_status",
      "permissions",
      "review_due_at",
      "vendor_sourced",
      "discovery_query_ids",
    ]);
    if (
      row.subpack !== "A8" ||
      row.source_type !== "OFFICIAL_DOCUMENTATION" ||
      row.rights_status !== "REFERENCE_ONLY" ||
      row.vendor_sourced !== true
    )
      addError(errors, `${id} has invalid ownership, source type, rights, or vendor label.`);
    let parsed;
    try {
      parsed = new URL(row.canonical_url);
    } catch {
      parsed = null;
    }
    if (
      !parsed ||
      !officialHosts.some(
        (host) => parsed.hostname === host || parsed.hostname.endsWith(`.${host}`),
      )
    )
      addError(errors, `${id} must use an official Google documentation host.`);
    const pin = expectedSourcePins.get(id);
    if (
      !pin ||
      row.canonical_url !== pin[0] ||
      !pin[1].every((term) => row.exact_locator.includes(term))
    )
      addError(
        errors,
        `${id} has a stale, fabricated, or semantically incomplete current source pin.`,
      );
    if (expectedSourceDates.has(id) && row.published_or_updated_at !== expectedSourceDates.get(id))
      addError(errors, `${id} has an incorrect visible update date pin.`);
    if (!row.source_version_id?.startsWith(`${id}:`) || row.exact_locator.length < 20)
      addError(errors, `${id} has an invalid source version or locator.`);
    if (
      !Array.isArray(row.discovery_query_ids) ||
      !row.discovery_query_ids.length ||
      !row.discovery_query_ids.every((queryId) => queries.has(queryId))
    )
      addError(errors, `${id} has invalid discovery query references.`);
    if (JSON.stringify(row.permissions) !== JSON.stringify(referenceOnlyPermissions))
      addError(errors, `${id} has non-reference-only permissions.`);
    sources.set(id, row);
    const dedupKey = row.canonical_url.replace(/\?.*$/, "").replace(/\/$/, "");
    if (urls.has(dedupKey)) addError(errors, `${id} duplicates a canonical URL in A8.`);
    urls.add(dedupKey);
  }
  const priorUrls = new Set(
    [...a1Rows, ...a5Rows].map((row) => row.canonical_url.replace(/\?.*$/, "").replace(/\/$/, "")),
  );
  for (const row of rows)
    if (priorUrls.has(row.canonical_url.replace(/\?.*$/, "").replace(/\/$/, "")))
      addError(
        errors,
        `${row.source_id} duplicates a prior A1/A5 canonical URL instead of using a cross-pack reference.`,
      );
  return sources;
}
function validateCrossPack(
  errors,
  rows,
  sourceIds,
  a1Rows,
  a5Rows,
  a1Manifest,
  a5Manifest,
  a0Records,
) {
  uniqueIds(errors, rows, "reference_id", "cross_pack_references.jsonl");
  const existing = new Map([...a1Rows, ...a5Rows].map((row) => [row.source_id, row]));
  for (const row of rows) {
    requiredFields(errors, row, row.reference_id ?? "cross-reference", [
      "reference_id",
      "subpack",
      "referenced_subpack",
      "referenced_file",
      "referenced_id",
      "referenced_version_id",
      "referenced_manifest_hash",
      "reference_kind",
      "use",
    ]);
    if (row.subpack !== "A8") addError(errors, `${row.reference_id} has invalid owner.`);
    if (row.referenced_file === "sources.jsonl") {
      const expected = expectedCrossPacks.get(row.referenced_id);
      const source = existing.get(row.referenced_id);
      if (
        !expected ||
        !source ||
        row.referenced_subpack !== expected[0] ||
        row.referenced_version_id !== expected[1] ||
        row.canonical_url !== expected[2] ||
        row.exact_locator?.length < 20 ||
        source.canonical_url !== expected[2]
      )
        addError(
          errors,
          `${row.reference_id} has stale or mismatched source title/URL/locator/version/hash context.`,
        );
      const manifest = row.referenced_subpack === "A1" ? a1Manifest : a5Manifest;
      if (!manifest || manifest.content_hash !== row.referenced_manifest_hash)
        addError(errors, `${row.reference_id} does not pin the referenced sub-pack manifest hash.`);
    } else if (row.referenced_subpack === "A0") {
      if (
        row.referenced_manifest_hash !== a0ManifestHash ||
        row.referenced_version_id !== "A0:0.2.0-candidate.1" ||
        !a0Records.has(row.referenced_id)
      )
        addError(errors, `${row.reference_id} has invalid A0 file/id/version/hash context.`);
    } else addError(errors, `${row.reference_id} references an unsupported file or sub-pack.`);
  }
  for (const id of expectedCrossPacks.keys())
    if (!rows.some((row) => row.referenced_id === id))
      addError(errors, `Missing exact cross-pack source reference for ${id}.`);
}
function validateSchema(errors, schemaRows, crawlerRows, stateRows, lifecycleRows, crossRefs) {
  if (schemaRows.length !== 1) addError(errors, "A8 requires exactly one search control schema.");
  const schema = schemaRows[0];
  if (schema) {
    if (JSON.stringify(schema.state_order) !== JSON.stringify(requiredStateNames))
      addError(errors, "A8 search state order is not canonical.");
    const neededRules = [
      "submitted_is_not_discovered",
      "discovered_is_not_crawled",
      "crawled_is_not_rendered",
      "rendered_is_not_indexed",
      "indexed_is_not_ranked",
      "ranked_is_not_visited",
      "visited_is_not_conversion",
      "crawler_access_is_not_ai_citation",
      "structured_data_is_not_ranking",
      "search_console_metric_is_not_business_outcome",
    ];
    for (const rule of neededRules)
      if (!schema.non_equivalence_rules.includes(rule))
        addError(errors, `A8 search schema lacks ${rule}.`);
    if (!schema.fields.some((field) => field[0] === "tenant_id"))
      addError(errors, "A8 search schema lacks tenant isolation field.");
  }
  uniqueIds(errors, crawlerRows, "control_id", "crawler_controls.jsonl");
  for (const row of crawlerRows) {
    requiredFields(errors, row, row.control_id ?? "crawler", [
      "control_id",
      "crawler_name",
      "robots_token",
      "product_scope",
      "control_surface",
      "identity_verification",
      "source_ref",
      "review_status",
    ]);
    const validSource = row.source_ref.startsWith("MC-A8-SRC-")
      ? !row.source_ref.includes("A8-SRC-000")
      : crossRefs.some((ref) => ref.referenced_id === row.source_ref);
    const semanticPin = {
      "MC-A8-CRL-001": ["MC-A8-SRC-001", "Googlebot", "Reverse DNS"],
      "MC-A8-CRL-002": ["MC-A8-SRC-009", "Google-Extended", "robots.txt"],
      "MC-A8-CRL-003": ["MC-A8-SRC-010", "Bing", "Verify Bingbot"],
    }[row.control_id];
    if (
      !validSource ||
      row.review_status !== "PENDING_HUMAN_REVIEW" ||
      !semanticPin ||
      row.source_ref !== semanticPin[0] ||
      !row.crawler_name.includes(semanticPin[1]) ||
      !`${row.identity_verification} ${row.control_surface}`.includes(semanticPin[2])
    )
      addError(errors, `${row.control_id} has invalid source or review state.`);
  }
  uniqueIds(errors, stateRows, "state_id", "state_mappings.jsonl");
  if (
    stateRows.length !== requiredStateNames.length ||
    stateRows.map((row) => row.state).some((state) => !requiredStateNames.includes(state))
  )
    addError(errors, "A8 state mappings must preserve all eight distinct states.");
  for (const row of stateRows) {
    if (
      row.non_equivalent_to?.length !== requiredStateNames.length - 1 ||
      row.non_equivalent_to.includes(row.state) ||
      row.allowed_next_states !== null ||
      row.state_model !== "INDEPENDENT_OBSERVATIONS_NOT_MONOTONIC" ||
      row.reobservation_allowed !== true ||
      row.can_recur !== true ||
      row.can_be_reclassified_or_deindexed !== true
    )
      addError(errors, `${row.state_id} collapses or invents a search lifecycle state.`);
  }
  uniqueIds(errors, lifecycleRows, "lifecycle_id", "lifecycle_records.jsonl");
  if (
    lifecycleRows.length !== requiredStateNames.length ||
    lifecycleRows.some(
      (row) =>
        row.status !== "CURRENT" ||
        !requiredStateNames.includes(row.state) ||
        row.state_model !== "INDEPENDENT_OBSERVATIONS_NOT_MONOTONIC" ||
        row.reobservation_allowed !== true ||
        row.can_recur !== true ||
        row.can_be_reclassified_or_deindexed !== true,
    )
  )
    addError(errors, "A8 lifecycle records must cover the eight current search states.");
}
function validateClaimsEvidence(errors, claims, evidence, qualifications, sourceMap, crossRefs) {
  uniqueIds(errors, claims, "claim_id", "claims.jsonl");
  uniqueIds(errors, evidence, "evidence_id", "evidence.jsonl");
  uniqueIds(errors, qualifications, "qualification_id", "qualifications.jsonl");
  const expectedClaims = new Map(
    atomicCoverageDefinitions.map(
      ([suffix, topic, platform, sourceRef, requirement, statement]) => [
        `MC-A8-CLM-${suffix}`,
        { suffix, topic, platform, sourceRef, requirement, statement },
      ],
    ),
  );
  if (claims.length !== A8_SEO_GEO_CONTRACT_COUNT)
    addError(errors, `A8 requires ${A8_SEO_GEO_CONTRACT_COUNT} atomic claims.`);
  const claimIds = new Set(claims.map((claim) => claim.claim_id));
  for (const claim of claims) {
    const expected = expectedClaims.get(claim.claim_id);
    requiredFields(errors, claim, claim.claim_id ?? "claim", [
      "claim_id",
      "subpack",
      "platform",
      "statement",
      "claim_type",
      "memory_state",
      "evidence_grade",
      "confidence",
      "supporting_evidence_ids",
      "review_status",
      "high_impact",
      "coverage_requirement",
      "source_id",
      "source_ref",
      "safe_response_boundary",
    ]);
    if (
      !expected ||
      claim.subpack !== "A8" ||
      claim.claim_type !== expected.topic ||
      claim.platform !== expected.platform ||
      claim.statement !== expected.statement ||
      claim.coverage_requirement !== expected.requirement ||
      claim.source_ref !== expected.sourceRef ||
      claim.memory_state !== "FACT" ||
      claim.review_status !== "PENDING_HUMAN_REVIEW" ||
      claim.high_impact !== true ||
      claim.vendor_sourced !== (expected.sourceRef !== "A8-SCHEMA") ||
      claim.safe_response_boundary !== "STATE_SOURCE_AND_LIMITATIONS_BEFORE_RECOMMENDATION"
    )
      addError(errors, `${claim.claim_id} has an invalid or semantically drifted atomic contract.`);
    if (
      /(?:guarantees|will\s+(?:rank|cite|be indexed|appear)|always\s+appear)/i.test(claim.statement)
    )
      addError(errors, `${claim.claim_id} makes an unsupported guarantee.`);
    if (claim.supporting_evidence_ids.length !== 1)
      addError(errors, `${claim.claim_id} must have exactly one reciprocal evidence row.`);
    const ev = evidence.find((row) => row.evidence_id === claim.supporting_evidence_ids[0]);
    if (
      !ev ||
      ev.claim_id !== claim.claim_id ||
      !ev.rights_check_passed ||
      ev.relationship !== "SUPPORTS"
    )
      addError(errors, `${claim.claim_id} has missing or cross-wired evidence.`);
    if (
      claim.source_id &&
      !sourceMap.has(claim.source_id) &&
      !crossRefs.some((row) => row.referenced_id === claim.source_id)
    )
      addError(errors, `${claim.claim_id} references an unknown source.`);
  }
  for (const row of evidence) {
    if (
      !claimIds.has(row.claim_id) ||
      !row.exact_locator ||
      row.exact_locator.length < 20 ||
      row.rights_check_passed !== true
    )
      addError(errors, `${row.evidence_id} has invalid claim, locator, or rights reciprocity.`);
    const claim = claims.find((candidate) => candidate.claim_id === row.claim_id);
    if (claim && row.source_id !== claim.source_id)
      addError(
        errors,
        `${row.evidence_id} is cross-wired to a different source than ${row.claim_id}.`,
      );
    if (
      row.source_id &&
      row.source_version_id &&
      row.source_id.startsWith("MC-A8") &&
      sourceMap.get(row.source_id)?.source_version_id !== row.source_version_id
    )
      addError(errors, `${row.evidence_id} has a stale A8 source version pin.`);
  }
  for (const row of qualifications) {
    const claim = claims.find((candidate) => candidate.claim_id === row.claim_id);
    const expectedEvidenceId = row.claim_id ? `MC-A8-EVD-${row.claim_id.slice(-3)}` : null;
    const qualificationTerms = claim ? qualificationTermsByClaimType.get(claim.claim_type) : null;
    if (
      !claimIds.has(row.claim_id) ||
      row.review_status !== "PENDING_HUMAN_REVIEW" ||
      !Array.isArray(row.supporting_evidence_ids) ||
      row.supporting_evidence_ids.length !== 1 ||
      row.supporting_evidence_ids[0] !== expectedEvidenceId ||
      !evidence.some(
        (ev) => ev.evidence_id === row.supporting_evidence_ids[0] && ev.claim_id === row.claim_id,
      ) ||
      !qualificationTerms ||
      !qualificationTerms.every((term) => row.statement?.includes(term))
    )
      addError(
        errors,
        `${row.qualification_id} has a cross-wired or semantically unsupported qualification.`,
      );
  }
  return claimIds;
}
function validateCoverage(errors, rows, claimIds, evidenceIds, sourceMap, crossRefs) {
  uniqueIds(errors, rows, "coverage_topic_id", "coverage_matrix.jsonl");
  if (rows.length !== A8_SEO_GEO_CONTRACT_COUNT)
    addError(errors, "A8 coverage matrix must cover every atomic contract topic.");
  for (const row of rows) {
    requiredFields(errors, row, row.coverage_topic_id ?? "coverage", [
      "coverage_topic_id",
      "subpack",
      "area",
      "atomic_requirement",
      "status",
      "claim_id",
      "evidence_id",
      "source_id",
      "exact_locator",
      "review_status",
    ]);
    if (
      row.subpack !== "A8" ||
      row.status !== "COVERED" ||
      row.review_status !== "PENDING_HUMAN_REVIEW" ||
      !claimIds.has(row.claim_id) ||
      !evidenceIds.has(row.evidence_id) ||
      !row.exact_locator
    )
      addError(errors, `${row.coverage_topic_id} has invalid coverage reciprocity.`);
    if (
      row.source_id &&
      !sourceMap.has(row.source_id) &&
      !crossRefs.some((ref) => ref.referenced_id === row.source_id)
    )
      addError(errors, `${row.coverage_topic_id} references an unknown source.`);
  }
}
function validateEvaluation(errors, datasets, claimIds, queryIds) {
  const challenges = datasets.challenge_records;
  uniqueIds(errors, challenges, "challenge_id", "challenge_records.jsonl");
  if (challenges.length < claimIds.size)
    addError(errors, "Every high-impact A8 claim needs a completed challenge record.");
  for (const row of challenges) {
    const expectedQueries = expectedChallengeQueries.get(row.challenge_id);
    const isInternalSchema = row.challenge_id === "MC-A8-CHL-019";
    const isMultiSourceBoundary = row.challenge_id === "MC-A8-CHL-020";
    if (
      !claimIds.has(row.claim_id) ||
      !expectedQueries ||
      JSON.stringify(row.challenge_query_ids) !== JSON.stringify(expectedQueries) ||
      !row.challenge_query_ids.every((id) => queryIds.has(id)) ||
      (!isInternalSchema &&
        row.challenge_search_status !== "COMPLETED_WITH_TRACEABLE_OFFICIAL_QUERY_EVIDENCE") ||
      (isInternalSchema &&
        row.challenge_search_status !== "COMPLETED_WITH_TRACEABLE_INTERNAL_SCHEMA_EVIDENCE") ||
      row.agent_agreement_is_evidence !== false ||
      (isInternalSchema && row.evidence_basis !== "INTERNAL_CANONICAL_SCHEMA_AND_STATE_FIXTURE") ||
      (isMultiSourceBoundary &&
        row.evidence_basis !== "INTERNAL_SCHEMA_AND_MULTI_SOURCE_OFFICIAL_CHAIN") ||
      (!isInternalSchema &&
        !isMultiSourceBoundary &&
        row.evidence_basis !== "OFFICIAL_SEARCH_RESULT_AND_EXACT_LOCATOR")
    )
      addError(
        errors,
        `${row.challenge_id} has a semantic challenge query pin or evidence basis drift.`,
      );
  }
  if (datasets.held_out_scenarios.length < 8)
    addError(errors, "A8 needs at least eight held-out scenarios.");
  for (const row of datasets.held_out_scenarios)
    if (
      row.status !== "HELD_OUT_NOT_EXECUTED" ||
      !row.required_claim_ids.every((id) => claimIds.has(id)) ||
      !row.required_response_labels.some((label) =>
        /CHECK|KEEP|DO_NOT|REQUIRE|USE_|VERIFY|TREAT|LABEL_/i.test(label),
      )
    )
      addError(errors, `${row.scenario_id} lacks held-out safe-response coverage.`);
  if (datasets.retrieval_specs.length < 3 || datasets.retrieval_specs.length > 4)
    addError(errors, "A8 needs 3 to 4 retrieval specifications.");
  if (datasets.retrieval_tests.length < 5)
    addError(errors, "A8 needs at least five retrieval tests.");
  for (const row of datasets.retrieval_tests)
    if (
      !row.expected_record_ids.every((id) => claimIds.has(id)) ||
      row.offline_status !== "VALIDATED_BY_DETERMINISTIC_BUNDLE_VALIDATOR" ||
      row.live_execution_status !== "NOT_EXECUTED_EMPTY_DATABASE_AND_NO_AUTHORIZED_IMPORT" ||
      !row.expected_response_labels.length ||
      !/DO_NOT|KEEP_|CHECK_|VERIFY_|LABEL_|TREAT_|REQUIRE_/i.test(
        row.must_not_state + row.expected_response_labels.join(" "),
      )
    )
      addError(errors, `${row.retrieval_test_id} has invalid retrieval references or safe labels.`);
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
    manifest.subpack !== "A8" ||
    manifest.release_state !== "CANDIDATE" ||
    manifest.implementation_state !== "IN_PROGRESS"
  )
    addError(errors, "A8 manifest must remain 0.2.0-candidate.1 / A8 / CANDIDATE / IN_PROGRESS.");
  if (
    manifest.coverage_contract?.version !== A8_SEO_GEO_CONTRACT_VERSION ||
    manifest.coverage_contract?.topic_count !== A8_SEO_GEO_CONTRACT_COUNT ||
    manifest.coverage_contract?.sha256 !== A8_SEO_GEO_CONTRACT_SHA256
  )
    addError(errors, "A8 manifest must retain the pinned coverage contract version/count/hash.");
  if (
    !Array.isArray(manifest.canonical_artifacts) ||
    manifest.canonical_artifacts.length !== canonicalArtifactFiles.length
  ) {
    addError(errors, "A8 manifest must hash every canonical JSONL artifact exactly once.");
    return manifest;
  }
  for (const [index, artifact] of manifest.canonical_artifacts.entries()) {
    const fileName = canonicalArtifactFiles[index];
    const content = datasets[fileName].content;
    if (
      artifact.file !== fileName ||
      artifact.records !== datasets[fileName].rows.length ||
      artifact.sha256 !== sha256(content)
    )
      addError(errors, `Manifest drift for ${fileName}.`);
  }
  const expectedHash = sha256(
    manifest.canonical_artifacts
      .map((artifact) => `${artifact.file}:${artifact.sha256}`)
      .join("\n"),
  );
  if (manifest.content_hash !== expectedHash)
    addError(errors, "A8 manifest content hash has drifted.");
  if (
    !/Canonical JSONL artifacts only/i.test(manifest.manifest_boundary?.included ?? "") ||
    !/self-reference cycle/i.test(manifest.manifest_boundary?.excluded ?? "")
  )
    addError(errors, "A8 manifest must explain JSONL-only and self-reference boundary.");
  for (const fileName of canonicalArtifactFiles)
    if (manifest.counts?.[fileName.replace(/\.jsonl$/, "")] !== datasets[fileName].rows.length)
      addError(errors, `Manifest count ${fileName} does not match actual dataset.`);
  return manifest;
}

export async function validateLaneAA8SeoGeo(directory = defaultDirectory) {
  const errors = [];
  const datasets = {};
  for (const fileName of canonicalArtifactFiles) {
    const content = await readFile(path.join(directory, fileName), "utf8").catch(() => "");
    datasets[fileName] = { content, rows: await parseJsonl(directory, fileName, errors) };
  }
  const a1Rows = await sourceRows("a1");
  const a5Rows = await sourceRows("a5");
  const a1Manifest = await manifestFor("a1");
  const a5Manifest = await manifestFor("a5");
  const a0Records = new Set();
  for (const fileName of [
    "canonical_events.jsonl",
    "attribution_terms.jsonl",
    "conversion_transports.jsonl",
  ]) {
    try {
      const content = await readFile(
        path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a0", fileName),
        "utf8",
      );
      for (const line of content.trim().split("\n").filter(Boolean)) {
        const row = JSON.parse(line);
        a0Records.add(row.canonical_event_id ?? row.attribution_id ?? row.transport_id);
      }
    } catch {
      addError(errors, `A0 ${fileName} is required for A8 cross-pack validation.`);
    }
  }
  const sourceIds = new Set(datasets["sources.jsonl"].rows.map((row) => row.source_id));
  const crossRefs = datasets["cross_pack_references.jsonl"].rows;
  const crossIds = new Set(
    crossRefs
      .filter((row) => row.referenced_file === "sources.jsonl")
      .map((row) => row.referenced_id),
  );
  const queryIds = new Set(datasets["search_queries.jsonl"].rows.map((row) => row.query_id));
  validateQueries(errors, datasets["search_queries.jsonl"].rows, sourceIds, crossIds);
  const sourceMap = validateSources(
    errors,
    datasets["sources.jsonl"].rows,
    queryIds,
    a1Rows,
    a5Rows,
  );
  validateCrossPack(
    errors,
    crossRefs,
    sourceIds,
    a1Rows,
    a5Rows,
    a1Manifest,
    a5Manifest,
    a0Records,
  );
  validateSchema(
    errors,
    datasets["search_control_schema.jsonl"].rows,
    datasets["crawler_controls.jsonl"].rows,
    datasets["state_mappings.jsonl"].rows,
    datasets["lifecycle_records.jsonl"].rows,
    crossRefs,
  );
  const claimIds = validateClaimsEvidence(
    errors,
    datasets["claims.jsonl"].rows,
    datasets["evidence.jsonl"].rows,
    datasets["qualifications.jsonl"].rows,
    sourceMap,
    crossRefs,
  );
  validateCoverage(
    errors,
    datasets["coverage_matrix.jsonl"].rows,
    claimIds,
    new Set(datasets["evidence.jsonl"].rows.map((row) => row.evidence_id)),
    sourceMap,
    crossRefs,
  );
  validateEvaluation(
    errors,
    Object.fromEntries(
      Object.entries(datasets).map(([key, value]) => [key.replace(".jsonl", ""), value.rows]),
    ),
    claimIds,
    queryIds,
  );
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
  const result = await validateLaneAA8SeoGeo(directory);
  if (result.errors.length) {
    console.error("Lane A A8 SEO/GEO validation failed:");
    for (const error of result.errors) console.error(`- ${error}`);
    process.exitCode = 1;
  } else {
    console.log("Lane A A8 SEO/GEO validation passed.");
    console.log(
      `Counts: ${Object.entries(result.counts)
        .map(([key, value]) => `${key}=${value}`)
        .join("; ")}.`,
    );
    console.log(`Release: CANDIDATE/IN_PROGRESS; manifest_hash=${result.manifestHash}.`);
  }
}
