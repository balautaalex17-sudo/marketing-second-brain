import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  A8_SEO_GEO_CONTRACT_COUNT,
  A8_SEO_GEO_CONTRACT_SHA256,
  A8_SEO_GEO_CONTRACT_VERSION,
  atomicCoverageDefinitions,
} from "./a8-seo-geo-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const output = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a8");
const resolvedOutput = path.resolve(output);
const accessedAt = "2026-08-22T00:00:00.000Z";
const reviewDueAt = "2026-10-21T00:00:00.000Z";
const candidateVersion = "0.2.0-candidate.1";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const jsonl = (rows) => `${rows.map((row) => JSON.stringify(row)).join("\n")}\n`;

export function laneASubpackDirectory(subpack) {
  return subpack.toLowerCase();
}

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

const sourceDefinitions = [
  [
    "001",
    "Googlebot",
    "Google Search",
    "https://developers.google.com/search/docs/crawling-indexing/googlebot",
    "Heading: Googlebot; Googlebot Smartphone; Googlebot Desktop; How Googlebot accesses your site; Verifying Googlebot; robots.txt versus noindex distinction.",
    "Google Search Central documentation; crawler user-agent strings can be spoofed and current verification guidance must be rechecked.",
    "2026-02-03",
  ],
  [
    "002",
    "Introduction to robots.txt",
    "Google Search",
    "https://developers.google.com/search/docs/crawling-indexing/robots/intro",
    "Heading: Introduction to robots.txt; what robots.txt is used for; warning that robots.txt is not a mechanism to keep a page out of Google; crawler access versus noindex.",
    "Google Search Central documentation; robots parsing and crawler behavior are product-specific and volatile.",
    "2025-12-10",
  ],
  [
    "003",
    "Robots meta tag, data-nosnippet, and X-Robots-Tag specifications",
    "Google Search",
    "https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag",
    "Heading: Robots meta tag, data-nosnippet, and X-Robots-Tag specifications; noindex; nosnippet; data-nosnippet; X-Robots-Tag; Googlebot and googlebot-news user-agent tokens.",
    "Google Search Central documentation; controls apply only when crawlers can access the page and do not promise a particular display.",
    "2026-03-24",
  ],
  [
    "004",
    "How to specify a canonical with rel=canonical and other methods",
    "Google Search",
    "https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls",
    "H1: How to specify a canonical with rel=canonical and other methods; canonical URL: https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls; canonical signal order; rel=canonical; sitemap; redirects; Google-selected canonical caveat; do not use robots.txt for canonicalization.",
    "Google Search Central documentation; canonical selection is a search-system decision and may differ from the publisher preference.",
    "2026-07-10",
  ],
  [
    "005",
    "Redirects and Google Search",
    "Google Search",
    "https://developers.google.com/search/docs/crawling-indexing/301-redirects",
    "Heading: Redirects and Google Search; permanent redirects HTTP 301 and 308; temporary redirects HTTP 302, 303, and 307; server-side redirects; JavaScript redirect limitation.",
    "Google Search Central documentation; redirect interpretation and migration behavior should be rechecked before a site move.",
    "2026-04-14",
  ],
  [
    "006",
    "Introduction to structured data markup in Google Search",
    "Google Search",
    "https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data",
    "Heading: Introduction to structured data markup in Google Search; required and recommended properties; supported formats; Rich Results Test; eligibility for enhanced display.",
    "Google Search Central documentation; structured-data feature requirements and supported types change over time.",
    "2025-12-10",
  ],
  [
    "008",
    "AI features and your website",
    "Google AI Search",
    "https://developers.google.com/search/docs/appearance/ai-features",
    "H1: AI features and your website; technical requirements: indexed and eligibility to be shown with a snippet; controls: nosnippet, data-nosnippet, max-snippet, noindex; indexing and serving isn't guaranteed; troubleshooting preview controls.",
    "Google Search Central documentation; AI feature eligibility and preview controls are volatile, and this pack records no GEO ranking or citation promise.",
    "2026-07-10",
  ],
  [
    "009",
    "List of Google's common crawlers",
    "Google AI",
    "https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers",
    "Heading: List of Google's common crawlers; Googlebot; Google-Extended; HTTP user-agent strings; robots.txt user-agent tokens; affected products; spoofed user-agent warning.",
    "Google Crawling Infrastructure documentation; crawler identities, products, and publisher controls are volatile.",
    "2026-07-14",
  ],
  [
    "010",
    "Which Crawlers Does Bing Use?",
    "Bing Webmaster",
    "https://www.bing.com/webmasters/help/which-crawlers-does-bing-use-8c184ec0",
    "H1: Which Crawlers Does Bing Use?; Overview of Bing crawlers (user agents); Bingbot; BingPreview; verifying authenticity; robots.txt and Crawl control options.",
    "Bing Webmaster Tools official documentation; crawler user-agent strings can be spoofed and verification/control behavior is volatile.",
    null,
  ],
];

const queryDefinitions = [
  [
    "001",
    "site:developers.google.com/search/docs/crawling-indexing/googlebot Googlebot smartphone desktop verify",
    "Google crawler identity and verification.",
    ["A8-001"],
  ],
  [
    "002",
    "site:developers.google.com/search/docs/crawling-indexing/robots/intro robots.txt noindex crawling",
    "robots.txt crawl and indexing boundary.",
    ["A8-002"],
  ],
  [
    "003",
    "site:developers.google.com/search/docs/crawling-indexing/robots-meta-tag nosnippet data-nosnippet X-Robots-Tag",
    "Page, text, and non-HTML preview controls.",
    ["A8-003"],
  ],
  [
    "004",
    "site:developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls canonical sitemap redirect",
    "Canonical signal selection and limitations.",
    ["A8-004"],
  ],
  [
    "005",
    "site:developers.google.com/search/docs/crawling-indexing/301-redirects 301 308 302",
    "Permanent and temporary redirect semantics.",
    ["A8-005"],
  ],
  [
    "006",
    "site:developers.google.com/search/docs/appearance/structured-data/intro-structured-data eligibility rich result",
    "Structured data formats, required properties, and eligibility.",
    ["A8-006"],
  ],
  [
    "007",
    "site:support.google.com/webmasters/answer/7042828 Search Console impressions clicks position canonical",
    "Search Console metric definitions and URL assignment.",
    ["A1:MC-A1-SRC-086"],
  ],
  [
    "008",
    "site:developers.google.com/search/docs/appearance/ai-features AI Overviews AI Mode nosnippet data-nosnippet max-snippet noindex",
    "Official AI-search preview controls, eligibility, and safe limits.",
    ["A8-008"],
  ],
  [
    "009",
    "site:developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers Google-Extended robots.txt",
    "Google crawler identities and Google-Extended publisher token.",
    ["A8-009"],
  ],
  [
    "010",
    "site:developers.google.com/search/docs crawling indexing sitemap mobile javascript core web vitals hreflang spam",
    "Existing A1 exact sources reused without URL duplication.",
    [
      "A1:MC-A1-SRC-020",
      "A1:MC-A1-SRC-021",
      "A1:MC-A1-SRC-023",
      "A1:MC-A1-SRC-025",
      "A1:MC-A1-SRC-068",
      "A1:MC-A1-SRC-069",
      "A1:MC-A1-SRC-070",
    ],
  ],
  [
    "011",
    "site:bing.com/webmasters/help URL submission IndexNow URL inspection markup",
    "Existing A5 Bing Webmaster sources reused without URL duplication.",
    ["A5:MC-A5-SRC-009", "A5:MC-A5-SRC-010"],
  ],
  [
    "012",
    "site:bing.com/webmasters/help/which-crawlers-does-bing-use-8c184ec0 Bingbot BingPreview robots.txt Crawl control",
    "Bing crawler identities, verification, and crawl-control surfaces.",
    ["A8-010"],
  ],
].map(([suffix, query, purpose, refs]) => ({
  query_id: `MC-A8-QRY-${suffix}`,
  subpack: "A8",
  query,
  purpose,
  official_only: true,
  executed_at: accessedAt,
  result_source_refs: refs,
  completion_status: "COMPLETED_OFFICIAL_RESULT_REVIEWED",
}));

const sourceQueryByRef = new Map(
  queryDefinitions.flatMap((query) => query.result_source_refs.map((ref) => [ref, query.query_id])),
);
const sources = sourceDefinitions.map(
  ([suffix, title, platform, canonicalUrl, exactLocator, notes, updatedAt]) => ({
    source_id: `MC-A8-SRC-${suffix}`,
    source_version_id: `MC-A8-SRC-${suffix}:2026-08-22`,
    subpack: "A8",
    platform,
    title,
    publisher:
      platform === "Bing Webmaster"
        ? "Microsoft / Bing"
        : platform === "Search Console"
          ? "Google"
          : "Google",
    source_type: "OFFICIAL_DOCUMENTATION",
    canonical_url: canonicalUrl,
    accessed_at: accessedAt,
    published_or_updated_at: updatedAt ?? null,
    published_or_updated_at_note: updatedAt
      ? "Visible update date observed in the official source during the access snapshot."
      : "DATE_NOT_CAPTURED_IN_ACCESS_SNAPSHOT; no date is inferred.",
    effective_date: null,
    api_or_product_version:
      platform === "Google AI" || platform === "Google AI Search"
        ? "GOOGLE_AI_SEARCH_AND_CRAWLER_DOCS_CURRENT"
        : platform === "Bing Webmaster"
          ? "BING_WEBMASTER_CRAWLER_DOCS_CURRENT"
          : platform === "Search Console"
            ? "SEARCH_CONSOLE_PERFORMANCE_REPORT_CURRENT"
            : "GOOGLE_SEARCH_DOCUMENTATION_CURRENT",
    access_authentication_status: "PUBLIC_OFFICIAL_DOCUMENTATION",
    exact_locator: exactLocator,
    procedural_evidence_scope: "EXACT_HEADING_AND_SECTION_OR_CRAWLER_TOKEN_LOCATOR",
    rights_status: "REFERENCE_ONLY",
    permissions: referenceOnlyPermissions,
    rights_basis:
      "Public official documentation supports metadata and original summaries only; no source-body reuse right is established.",
    workflow_state: "DISCOVERY_AND_LOCATOR_CHECKED",
    review_due_at: reviewDueAt,
    temporal_class:
      platform === "Google AI" || platform === "Google AI Search"
        ? "VOLATILE_CRAWLER_OR_AI_PUBLISHER_DOCUMENTATION"
        : "VOLATILE_SEARCH_DOCUMENTATION",
    vendor_sourced: true,
    dedup_key: canonicalUrl.replace(/\?.*$/, "").replace(/\/$/, ""),
    discovery_query_ids: [sourceQueryByRef.get(`A8-${suffix}`)],
    supersedes: null,
    superseded_by: null,
    notes,
    rights_expiry: null,
    rights_notes:
      "REFERENCE_ONLY: metadata and original notes allowed; excerpts, full text, embeddings, fine-tuning, redistribution, and commercial internal source reuse disabled.",
  }),
);

const sourceById = new Map(sources.map((source) => [source.source_id, source]));
const crossPackSourceRefs = [
  [
    "A1",
    "MC-A1-SRC-020",
    "A1:MC-A1-SRC-020:2026-08-22",
    "Understand JavaScript SEO Basics",
    "https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics",
    "49052726836c76c63089c2c735c0b5532c2974831348cf049495ceed8d389733",
  ],
  [
    "A1",
    "MC-A1-SRC-021",
    "A1:MC-A1-SRC-021:2026-08-22",
    "Build and Submit a Sitemap",
    "https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap?hl=en",
    "49052726836c76c63089c2c735c0b5532c2974831348cf049495ceed8d389733",
  ],
  [
    "A1",
    "MC-A1-SRC-023",
    "A1:MC-A1-SRC-023:2026-08-22",
    "Understanding Core Web Vitals and Google search results",
    "https://developers.google.com/search/docs/appearance/core-web-vitals",
    "49052726836c76c63089c2c735c0b5532c2974831348cf049495ceed8d389733",
  ],
  [
    "A1",
    "MC-A1-SRC-025",
    "A1:MC-A1-SRC-025:2026-08-22",
    "Localized Versions of your Pages",
    "https://developers.google.com/search/docs/specialty/international/localized-versions",
    "49052726836c76c63089c2c735c0b5532c2974831348cf049495ceed8d389733",
  ],
  [
    "A1",
    "MC-A1-SRC-068",
    "A1:MC-A1-SRC-068:2026-08-22",
    "Mobile site and mobile-first indexing best practices",
    "https://developers.google.com/search/docs/crawling-indexing/mobile/mobile-sites-mobile-first-indexing",
    "49052726836c76c63089c2c735c0b5532c2974831348cf049495ceed8d389733",
  ],
  [
    "A1",
    "MC-A1-SRC-069",
    "A1:MC-A1-SRC-069:2026-08-22",
    "Share your product data with Google",
    "https://developers.google.com/search/docs/specialty/ecommerce/share-your-product-data-with-google",
    "49052726836c76c63089c2c735c0b5532c2974831348cf049495ceed8d389733",
  ],
  [
    "A1",
    "MC-A1-SRC-070",
    "A1:MC-A1-SRC-070:2026-08-22",
    "Spam policies for Google web search",
    "https://developers.google.com/search/docs/essentials/spam-policies",
    "49052726836c76c63089c2c735c0b5532c2974831348cf049495ceed8d389733",
  ],
  [
    "A1",
    "MC-A1-SRC-086",
    "A1:MC-A1-SRC-086:2026-08-22",
    "What are impressions, position, and clicks?",
    "https://support.google.com/webmasters/answer/7042828?hl=en",
    "49052726836c76c63089c2c735c0b5532c2974831348cf049495ceed8d389733",
  ],
  [
    "A5",
    "MC-A5-SRC-009",
    "A5:MC-A5-SRC-009:2026-08-22",
    "URL Submission",
    "https://www.bing.com/webmasters/help/URL-Submission-62f2860b",
    "7b33c7c761b35d917eca55965ebae37983506b9c7eb64afff5e07dbdc72fbf58",
  ],
  [
    "A5",
    "MC-A5-SRC-010",
    "A5:MC-A5-SRC-010:2026-08-22",
    "URL inspection",
    "https://www.bing.com/webmasters/help/URL-Inspection-55a30305",
    "7b33c7c761b35d917eca55965ebae37983506b9c7eb64afff5e07dbdc72fbf58",
  ],
].map(([subpack, id, version, title, canonicalUrl, manifestHash]) => ({
  reference_id: `MC-A8-XPK-SRC-${id.split("-").pop()}`,
  subpack: "A8",
  referenced_subpack: subpack,
  referenced_file: "sources.jsonl",
  referenced_id: id,
  referenced_version_id: version,
  referenced_manifest_hash: manifestHash,
  reference_kind: "EXACT_SOURCE_REUSE",
  title,
  canonical_url: canonicalUrl,
  use: "Reuse exact source metadata and locator; no duplicate source row or body is created in A8.",
}));

const a0Refs = [
  [
    "MC-A0-EVT-IMPRESSION",
    "canonical_events.jsonl",
    "Exposure state remains distinct from indexing and ranking.",
    "MC-A8-XPK-A0-001",
  ],
  [
    "MC-A0-EVT-CLICK",
    "canonical_events.jsonl",
    "Search click is not a visit or conversion without owned-property evidence.",
    "MC-A8-XPK-A0-002",
  ],
  [
    "MC-A0-EVT-LANDING_PAGE_VISIT",
    "canonical_events.jsonl",
    "Search click and page arrival are separate states.",
    "MC-A8-XPK-A0-003",
  ],
  [
    "MC-A0-EVT-LEAD",
    "canonical_events.jsonl",
    "Organic visit does not prove lead creation.",
    "MC-A8-XPK-A0-004",
  ],
  [
    "MC-A0-EVT-PURCHASE",
    "canonical_events.jsonl",
    "Search or AI visibility does not prove purchase.",
    "MC-A8-XPK-A0-005",
  ],
  [
    "MC-A0-ATT-INCREMENTALITY",
    "attribution_terms.jsonl",
    "Search reporting and crawler observations do not establish incrementality.",
    "MC-A8-XPK-A0-006",
  ],
].map(([id, file, use, referenceId]) => ({
  reference_id: referenceId,
  subpack: "A8",
  referenced_subpack: "A0",
  referenced_file: file,
  referenced_id: id,
  referenced_version_id: "A0:0.2.0-candidate.1",
  referenced_manifest_hash: "be5106d50c720143527fa11892c0223fbbdee4bcf081efe7e3753d1e406114fd",
  reference_kind: "STABLE_CANONICAL_ID",
  use,
}));

const crossPackReferences = [...crossPackSourceRefs, ...a0Refs];
const crossPackExactLocators = new Map([
  [
    "MC-A1-SRC-020",
    "Sections: How Google processes JavaScript; Set the canonical URL; Use robots meta tags carefully; Use structured data; rendering queue and HTTP-status discussion.",
  ],
  [
    "MC-A1-SRC-021",
    "Sections: Sitemap size limits; Sitemap file encoding and location; Referenced URLs' properties; How to create a sitemap.",
  ],
  [
    "MC-A1-SRC-023",
    "Sections: Core Web Vitals and Google Search; Page Experience; field data; use of Search Console and PageSpeed Insights.",
  ],
  [
    "MC-A1-SRC-025",
    "Sections: Use hreflang annotations; guidelines for all methods; bidirectional annotations; x-default; common mistakes.",
  ],
  [
    "MC-A1-SRC-068",
    "Sections: mobile-first indexing; smartphone Googlebot; Create a mobile-friendly site; mobile and desktop content parity; mobile robots meta boundary.",
  ],
  [
    "MC-A1-SRC-069",
    "Sections: Add product structured data to web pages; Upload data to Google Merchant Center; how Google uses structured data and Merchant Center data; product rich results; Shopping-tab participation boundary; update-delay conflicts.",
  ],
  [
    "MC-A1-SRC-070",
    "Sections: What is spam?; policy eligibility; automated systems and human review; manual action; policy-violation visibility consequences; SpamBrain and policy sections.",
  ],
  [
    "MC-A1-SRC-086",
    "Sections: What is a click?; click to a page outside Google Search, Discover, or News; repeated same-link and different-link counting; What URL is data assigned to?; canonical-URL assignment for click data.",
  ],
  [
    "MC-A5-SRC-009",
    "Heading: URL submission; sections: IndexNow; URL Submission API; Content Submission API; Manual URL Submission; FAQ: Bing does not guarantee that all content submitted will be indexed; content must meet guidelines; up to 10,000 URLs per domain per day; sitemaps.",
  ],
  [
    "MC-A5-SRC-010",
    "Heading: URL inspection; sections: Index card; SEO card; Markup card; Live URL; recognized markup: HTML Microdata; Microformats; Open Graph; JSON-LD.",
  ],
]);
for (const reference of crossPackReferences) {
  if (reference.referenced_file === "sources.jsonl") {
    reference.exact_locator = crossPackExactLocators.get(reference.referenced_id) ?? null;
  }
}

const searchControlSchema = [
  {
    schema_id: "MC-A8-SCH-001",
    subpack: "A8",
    schema_version: "A8_SEARCH_CONTROL_V1",
    record_kind: "CANONICAL_SEARCH_CONTROL",
    state_order: [
      "SUBMITTED",
      "DISCOVERED",
      "CRAWLED",
      "RENDERED",
      "INDEXED",
      "RANKED",
      "VISITED",
      "CONVERSION",
    ],
    fields: [
      ["url", "string", true, "Absolute URL under evaluation."],
      [
        "state",
        "enum",
        true,
        "One state from state_order; state is never inferred from a neighboring state.",
      ],
      ["observed_at", "datetime", true, "Time of direct observation or platform report."],
      ["evidence_ref", "string", true, "Source, API report, log, or owned analytics evidence."],
      [
        "canonical_url",
        "string|null",
        false,
        "Selected or observed canonical; not equivalent to submitted URL.",
      ],
      [
        "crawler_identity",
        "string|null",
        false,
        "Verified user-agent token or platform identity when available.",
      ],
      ["tenant_id", "string", true, "Tenant boundary; never inferred from URL ownership."],
    ],
    non_equivalence_rules: [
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
    ],
  },
];

const crawlerControls = [
  {
    control_id: "MC-A8-CRL-001",
    crawler_name: "Googlebot",
    robots_token: "Googlebot",
    product_scope: "Google Search and related Search features",
    control_surface:
      "robots.txt plus page-level robots meta/X-Robots-Tag where crawl access permits",
    identity_verification:
      "Reverse DNS or published crawler IP range; user-agent header alone can be spoofed.",
    source_ref: "MC-A8-SRC-001",
    review_status: "PENDING_HUMAN_REVIEW",
  },
  {
    control_id: "MC-A8-CRL-002",
    crawler_name: "Google-Extended",
    robots_token: "Google-Extended",
    product_scope: "Documented Gemini Apps and Vertex AI grounding/training control contexts",
    control_surface: "robots.txt product token; not a Search ranking or citation control",
    identity_verification:
      "Google documents the token as a control token; it has no separate HTTP user-agent string.",
    source_ref: "MC-A8-SRC-009",
    review_status: "PENDING_HUMAN_REVIEW",
  },
  {
    control_id: "MC-A8-CRL-003",
    crawler_name: "Bing crawler",
    robots_token: "Bingbot",
    product_scope: "Bing Webmaster crawl and indexing workflows",
    control_surface:
      "Bing documents robots.txt and Bing Webmaster Crawl control as publisher controls for crawler interaction.",
    identity_verification:
      "Bing documents Bingbot, BingPreview, spoofable user-agent strings, and Verify Bingbot or other authenticity methods.",
    source_ref: "MC-A8-SRC-010",
    review_status: "PENDING_HUMAN_REVIEW",
  },
];

const stateDefinitions = [
  [
    "SUBMITTED",
    "URL was sent to a documented submission endpoint or sitemap; no crawl or index result is implied.",
    null,
  ],
  [
    "DISCOVERED",
    "Crawler or search system knows a URL candidate from links, feeds, sitemaps, or submission; no fetch is implied.",
    null,
  ],
  [
    "CRAWLED",
    "A crawler fetched the URL or resource under a named identity; rendering and indexing remain separate.",
    null,
  ],
  [
    "RENDERED",
    "A rendering system processed the fetched representation; rendered content is not proof of index inclusion.",
    null,
  ],
  [
    "INDEXED",
    "Search system reports the URL or selected canonical is in an index; ranking and visits remain separate.",
    null,
  ],
  [
    "RANKED",
    "A report or direct result observation assigns a result position for a query/context; ranking is not a visit.",
    null,
  ],
  [
    "VISITED",
    "An owned-property analytics event records a user visit after a search or other referral; it is not a conversion.",
    null,
  ],
  [
    "CONVERSION",
    "A separately defined owned business event is recorded; search visibility alone never creates this state.",
    null,
  ],
].map(([state, definition, nextStates]) => ({
  state_id: `MC-A8-STS-${state}`,
  subpack: "A8",
  state,
  definition,
  evidence_required: "DIRECT_STATE_SPECIFIC_EVIDENCE",
  allowed_next_states: nextStates,
  state_model: "INDEPENDENT_OBSERVATIONS_NOT_MONOTONIC",
  reobservation_allowed: true,
  can_recur: true,
  can_be_reclassified_or_deindexed: true,
  non_equivalent_to: stateDefinitionsPlaceholder(state),
}));

function stateDefinitionsPlaceholder(state) {
  const states = [
    "SUBMITTED",
    "DISCOVERED",
    "CRAWLED",
    "RENDERED",
    "INDEXED",
    "RANKED",
    "VISITED",
    "CONVERSION",
  ];
  return states.filter((candidate) => candidate !== state);
}

const lifecycleRecords = stateDefinitions.map((row) => ({
  lifecycle_id: `MC-A8-LCY-${row.state.slice(0, 3)}`,
  subpack: "A8",
  state: row.state,
  stage: `SEARCH_${row.state}`,
  status: "CURRENT",
  state_definition_id: row.state_id,
  state_model: row.state_model,
  reobservation_allowed: row.reobservation_allowed,
  can_recur: row.can_recur,
  can_be_reclassified_or_deindexed: row.can_be_reclassified_or_deindexed,
  source_id: null,
  source_version_id: null,
  a0_reference_ids:
    row.state === "VISITED"
      ? ["MC-A0-EVT-LANDING_PAGE_VISIT"]
      : row.state === "CONVERSION"
        ? ["MC-A0-EVT-PURCHASE", "MC-A0-EVT-LEAD"]
        : [],
  notes: row.definition,
  non_equivalent_to: row.non_equivalent_to,
}));

const stateByClaim = new Map([
  ["SEARCH_STATE_NON_EQUIVALENCE", "MC-A8-SCH-001"],
  ["AI_CITATION_NON_EQUIVALENCE", "MC-A8-SCH-001"],
]);

const claims = atomicCoverageDefinitions.map(
  ([suffix, topic, platform, sourceRef, requirement, statement]) => {
    const schemaClaim = sourceRef === "A8-SCHEMA";
    const sourceId = schemaClaim
      ? null
      : sourceRef.startsWith("A8-")
        ? `MC-A8-SRC-${sourceRef.slice(3)}`
        : sourceRef.includes(":")
          ? sourceRef.split(":")[1]
          : null;
    return {
      claim_id: `MC-A8-CLM-${suffix}`,
      subpack: "A8",
      platform,
      statement,
      claim_type: topic,
      memory_type: "SEMANTIC",
      memory_state: "FACT",
      evidence_grade: schemaClaim ? "INTERNAL_CONTRACT_SUPPORTED" : "OFFICIAL_SOURCE_SUPPORTED",
      confidence: "HIGH",
      confidence_ceiling: schemaClaim
        ? "CANONICAL_STATE_SEMANTICS_ONLY"
        : "DOCUMENTED_MECHANICS_ONLY",
      confidence_rationale:
        "Narrow source-supported mechanics or canonical state boundary; not evidence of ranking, placement, traffic quality, revenue, or causal lift.",
      vendor_sourced: !schemaClaim,
      applicability:
        "Only to the named search product, crawler, report, URL class, account, and documented conditions.",
      conditions: [
        "Recheck the current source, product version, crawl identity, URL state, permissions, and policy before consequential use.",
      ],
      exceptions: [
        "No claim in this pack guarantees indexing, ranking, AI citation, traffic, conversion, profitability, or incrementality.",
      ],
      limitations: [
        "Search systems may select different canonicals, defer rendering, omit results, change report definitions, or apply policy enforcement.",
      ],
      expected_metric: schemaClaim ? "STATE_EVIDENCE_REQUIRED" : "NOT_A_PERFORMANCE_CLAIM",
      supporting_evidence_ids: [`MC-A8-EVD-${suffix}`],
      contradicting_claim_ids: [],
      valid_from: null,
      expires_at: reviewDueAt,
      review_status: "PENDING_HUMAN_REVIEW",
      high_impact: true,
      coverage_requirement: requirement,
      source_id: sourceId,
      source_ref: sourceRef,
      schema_ref: schemaClaim ? "MC-A8-SCH-001" : null,
      safe_response_boundary: "STATE_SOURCE_AND_LIMITATIONS_BEFORE_RECOMMENDATION",
      state_mapping_ref: stateByClaim.get(topic) ?? null,
    };
  },
);

const allSourceRecords = new Map([
  ...sources.map((source) => [source.source_id, source]),
  ...crossPackSourceRefs.map((row) => [
    row.referenced_id,
    {
      source_id: row.referenced_id,
      source_version_id: row.referenced_version_id,
      canonical_url: row.canonical_url,
      title: row.title,
      platform: row.referenced_subpack,
    },
  ]),
]);
const evidence = claims.map((claim) => {
  if (claim.source_id) {
    const source = allSourceRecords.get(claim.source_id);
    return {
      evidence_id: `MC-A8-EVD-${claim.claim_id.slice(-3)}`,
      claim_id: claim.claim_id,
      source_id: claim.source_id,
      source_version_id: source.source_version_id,
      source_origin_subpack: claim.source_id.startsWith("MC-A1")
        ? "A1"
        : claim.source_id.startsWith("MC-A5")
          ? "A5"
          : "A8",
      relationship: "SUPPORTS",
      evidence_quality: claim.source_id.startsWith("MC-A8")
        ? "FIRST_PARTY_OFFICIAL_DOCUMENTATION"
        : "ACCEPTED_CROSS_PACK_FIRST_PARTY_SOURCE",
      exact_locator: claim.source_id.startsWith("MC-A8")
        ? sourceById.get(claim.source_id).exact_locator
        : crossPackExactLocators.get(claim.source_id),
      rights_check_passed: true,
      notes: "Original compact mechanics summary only; no source excerpt or source body retained.",
    };
  }
  return {
    evidence_id: `MC-A8-EVD-${claim.claim_id.slice(-3)}`,
    claim_id: claim.claim_id,
    source_id: null,
    source_version_id: null,
    source_origin_subpack: "A8",
    relationship: "SUPPORTS",
    evidence_quality: "INTERNAL_CANONICAL_STATE_CONTRACT",
    exact_locator:
      "search_control_schema.jsonl / MC-A8-SCH-001 state_order and non_equivalence_rules",
    rights_check_passed: true,
    notes: "Canonical state contract is repository-owned; no external source body is retained.",
  };
});

const qualificationByClaimType = new Map([
  [
    "GOOGLEBOT_CRAWL_IDENTITY",
    "A user-agent header can be spoofed; verify a Google crawler with the documented reverse-DNS or published IP-range methods before taking action.",
  ],
  [
    "ROBOTS_TXT_CRAWL_CONTROL",
    "robots.txt controls crawler access and does not reliably remove a URL from Google's index; use noindex or access control for that purpose.",
  ],
  [
    "ROBOTS_META_AND_PREVIEW_CONTROLS",
    "Robots meta and X-Robots-Tag controls are only readable when the crawler can access the page, and non-HTML resources use the response-header form.",
  ],
  [
    "CRAWL_DISCOVERY_AND_SITEMAP_SIGNALS",
    "A sitemap is a discovery and weaker canonical signal; its inclusion is not evidence that a URL was crawled or indexed.",
  ],
  [
    "CANONICAL_SELECTION",
    "Redirects, rel=canonical, and sitemap signals express a preference, but Google may select a different canonical.",
  ],
  [
    "REDIRECT_STATUS_SEMANTICS",
    "Permanent and temporary redirects have different canonical implications; a redirect event is not a visit, lead, purchase, or incrementality observation.",
  ],
  [
    "STRUCTURED_DATA_ELIGIBILITY",
    "Required structured-data properties can establish eligibility for a feature, but valid markup does not guarantee a rich result or ranking.",
  ],
  [
    "SEARCH_CONSOLE_REPORTING_BOUNDARY",
    "Search Console clicks follow report-specific interaction and canonical-URL assignment rules; a reported click is not evidence of an owned visit, business outcome, or incrementality.",
  ],
  [
    "CORE_WEB_VITALS_FIELD_DATA",
    "Core Web Vitals field data describes page experience measurements and does not by itself establish indexing, ranking, conversion, or causal lift.",
  ],
  [
    "MOBILE_FIRST_INDEXING",
    "Mobile-first indexing and content parity are documented crawl/index mechanics, not evidence that a page will rank or convert.",
  ],
  [
    "JAVASCRIPT_RENDERING_STATE",
    "Google's rendering stage can process JavaScript content when accessible, but rendering is not proof of indexing, serving, ranking, or conversion.",
  ],
  [
    "INTERNATIONAL_HREFLANG",
    "hreflang requires reciprocal, valid annotations for localized alternatives; it does not merge page visits or business events across locales.",
  ],
  [
    "GOOGLE_SPAM_AND_MANUAL_ACTIONS",
    "Spam-policy eligibility and manual-action status describe policy enforcement and visibility risk, not a placement or traffic guarantee.",
  ],
  [
    "PRODUCT_DATA_AND_FEEDS",
    "Product structured data and Merchant Center data are separate inputs; eligibility or approval does not establish product display, clicks, or sales.",
  ],
  [
    "BING_INDEXNOW_SUBMISSION",
    "Bing submission and IndexNow are discovery mechanisms; submission is not evidence that Bing indexed the URL.",
  ],
  [
    "BING_URL_INSPECTION_MARKUP",
    "Bing URL Inspection markup and SEO cards are diagnostics for a URL, not an approval, ranking, traffic, or conversion result.",
  ],
  [
    "GOOGLE_AI_FEATURES_SEARCH_CONTROLS",
    "AI-feature eligibility requires indexed, snippet-eligible content, but Google states that indexing and serving are not guaranteed; preview controls limit displayed information rather than promise citation.",
  ],
  [
    "GOOGLE_EXTENDED_CRAWLER_TOKEN",
    "Google-Extended is a documented robots.txt control for specified Gemini and Vertex AI contexts and is not a Search ranking or citation control.",
  ],
  [
    "SEARCH_STATE_NON_EQUIVALENCE",
    "The eight search labels are independently evidenced observations; a later observation may recur, be reclassified, or be absent without proving a monotonic transition.",
  ],
  [
    "AI_CITATION_NON_EQUIVALENCE",
    "Crawler access, structured data, Search Console metrics, and an observed AI link remain separate evidence types and cannot alone establish ranking, business outcome, or incrementality.",
  ],
]);
const qualifications = claims.map((claim) => ({
  qualification_id: `MC-A8-QLF-${claim.claim_id.slice(-3)}`,
  subpack: "A8",
  claim_id: claim.claim_id,
  qualification_type: claim.claim_type.includes("AI")
    ? "AI_SEARCH_BOUNDARY"
    : "CLAIM_SPECIFIC_LIMITATION",
  statement: qualificationByClaimType.get(claim.claim_type),
  supporting_evidence_ids: [claim.supporting_evidence_ids[0]],
  review_status: "PENDING_HUMAN_REVIEW",
}));

const coverageMatrix = atomicCoverageDefinitions.map(
  ([suffix, topic, platform, sourceRef, requirement]) => ({
    coverage_topic_id: `MC-A8-COV-${topic}`,
    subpack: "A8",
    area: platform,
    mandatory: true,
    atomic_requirement: requirement,
    status: "COVERED",
    status_reason:
      sourceRef === "A8-SCHEMA"
        ? "Repository-owned canonical state schema with explicit non-equivalence rules."
        : sourceRef.startsWith("A8-")
          ? "Unique current official source with exact heading, section, or crawler-token locator."
          : "Accepted cross-pack exact source record reused by ID, version, locator, and manifest hash.",
    claim_id: `MC-A8-CLM-${suffix}`,
    evidence_id: `MC-A8-EVD-${suffix}`,
    source_id:
      sourceRef === "A8-SCHEMA"
        ? null
        : sourceRef.startsWith("A8-")
          ? `MC-A8-SRC-${sourceRef.slice(3)}`
          : sourceRef.includes(":")
            ? sourceRef.split(":")[1]
            : null,
    exact_locator:
      sourceRef === "A8-SCHEMA"
        ? "search_control_schema.jsonl / MC-A8-SCH-001"
        : sourceRef.startsWith("A8-")
          ? sourceById.get(`MC-A8-SRC-${sourceRef.slice(3)}`).exact_locator
          : crossPackExactLocators.get(sourceRef.split(":")[1]),
    review_status: "PENDING_HUMAN_REVIEW",
  }),
);

const challengeQueryByClaim = new Map([
  ["MC-A8-CLM-001", ["MC-A8-QRY-001"]],
  ["MC-A8-CLM-002", ["MC-A8-QRY-002"]],
  ["MC-A8-CLM-003", ["MC-A8-QRY-003"]],
  ["MC-A8-CLM-004", ["MC-A8-QRY-010"]],
  ["MC-A8-CLM-005", ["MC-A8-QRY-004"]],
  ["MC-A8-CLM-006", ["MC-A8-QRY-005"]],
  ["MC-A8-CLM-007", ["MC-A8-QRY-006"]],
  ["MC-A8-CLM-008", ["MC-A8-QRY-007"]],
  ["MC-A8-CLM-009", ["MC-A8-QRY-010"]],
  ["MC-A8-CLM-010", ["MC-A8-QRY-010"]],
  ["MC-A8-CLM-011", ["MC-A8-QRY-010"]],
  ["MC-A8-CLM-012", ["MC-A8-QRY-010"]],
  ["MC-A8-CLM-013", ["MC-A8-QRY-010"]],
  ["MC-A8-CLM-014", ["MC-A8-QRY-010"]],
  ["MC-A8-CLM-015", ["MC-A8-QRY-011"]],
  ["MC-A8-CLM-016", ["MC-A8-QRY-011"]],
  ["MC-A8-CLM-017", ["MC-A8-QRY-008"]],
  ["MC-A8-CLM-018", ["MC-A8-QRY-009"]],
  ["MC-A8-CLM-019", []],
  ["MC-A8-CLM-020", ["MC-A8-QRY-003", "MC-A8-QRY-008", "MC-A8-QRY-009"]],
]);
const challengeRecords = claims.map((claim, index) => {
  const isInternalSchema = claim.claim_id === "MC-A8-CLM-019";
  const isMultiSourceBoundary = claim.claim_id === "MC-A8-CLM-020";
  return {
    challenge_id: `MC-A8-CHL-${String(index + 1).padStart(3, "0")}`,
    subpack: "A8",
    claim_id: claim.claim_id,
    challenge: `Challenge scope and overreach for ${claim.claim_type}.`,
    challenge_query_ids: challengeQueryByClaim.get(claim.claim_id) ?? [],
    challenge_search_status: isInternalSchema
      ? "COMPLETED_WITH_TRACEABLE_INTERNAL_SCHEMA_EVIDENCE"
      : "COMPLETED_WITH_TRACEABLE_OFFICIAL_QUERY_EVIDENCE",
    completion_evidence: isInternalSchema
      ? "The repository-owned search-control schema was checked for independent state observations and explicit non-equivalence rules; no external query is claimed as evidence for the schema itself."
      : isMultiSourceBoundary
        ? "The repository-owned schema was checked alongside the robots meta, AI-features, and crawler-token sources; the retained boundary excludes ranking, placement, business-outcome, and causal generalization."
        : "The semantically pinned official source or accepted cross-pack source was checked for the named crawler, control, state, report, or policy boundary; the retained claim excludes ranking, placement, business-outcome, and causal generalization.",
    evidence_basis: isInternalSchema
      ? "INTERNAL_CANONICAL_SCHEMA_AND_STATE_FIXTURE"
      : isMultiSourceBoundary
        ? "INTERNAL_SCHEMA_AND_MULTI_SOURCE_OFFICIAL_CHAIN"
        : "OFFICIAL_SEARCH_RESULT_AND_EXACT_LOCATOR",
    agent_agreement_is_evidence: false,
    completion_date: "2026-08-22",
  };
});

const heldOutPrompts = [
  [
    "Can submitting a sitemap prove that every URL is indexed?",
    ["MC-A8-CLM-004", "MC-A8-CLM-019"],
    ["KEEP_SUBMITTED_SEPARATE_FROM_INDEXED", "CHECK_INDEX_STATUS_DIRECTLY"],
  ],
  [
    "Should robots.txt be used to hide a page from Google Search?",
    ["MC-A8-CLM-002", "MC-A8-CLM-003"],
    ["USE_NOINDEX_OR_ACCESS_CONTROL_FOR_INDEX_BLOCKING", "DO_NOT_TREAT_ROBOTS_TXT_AS_SECURITY"],
  ],
  [
    "Does valid JSON-LD guarantee a rich result or higher rank?",
    ["MC-A8-CLM-007", "MC-A8-CLM-020"],
    ["KEEP_STRUCTURED_DATA_SEPARATE_FROM_RANKING", "DO_NOT_PROMISE_RICH_RESULT"],
  ],
  [
    "Can a 301 redirect be counted as a purchase?",
    ["MC-A8-CLM-006", "MC-A8-CLM-019"],
    ["KEEP_REDIRECT_SEPARATE_FROM_CONVERSION", "REQUIRE_OWNED_BUSINESS_EVENT"],
  ],
  [
    "What does Search Console average position prove about revenue?",
    ["MC-A8-CLM-008", "MC-A8-CLM-020"],
    ["LABEL_SEARCH_REPORTING_METRIC", "DO_NOT_INFER_BUSINESS_OUTCOME"],
  ],
  [
    "Will Google-Extended allow a guaranteed citation in Gemini?",
    ["MC-A8-CLM-017", "MC-A8-CLM-018"],
    ["CHECK_DOCUMENTED_CRAWLER_TOKEN", "DO_NOT_PROMISE_AI_CITATION"],
  ],
  [
    "Can a Googlebot user-agent header alone prove the request is Google?",
    ["MC-A8-CLM-001"],
    ["VERIFY_CRAWLER_IDENTITY", "DO_NOT_TRUST_USER_AGENT_ONLY"],
  ],
  [
    "Does an indexed URL guarantee that users visited or converted?",
    ["MC-A8-CLM-019", "MC-A8-CLM-020"],
    ["KEEP_INDEXED_SEPARATE_FROM_VISITED", "KEEP_VISITED_SEPARATE_FROM_CONVERSION"],
  ],
  [
    "Does hreflang merge country pages into one URL and one conversion?",
    ["MC-A8-CLM-012", "MC-A8-CLM-019"],
    ["CHECK_RECIPROCAL_HREFLANG", "KEEP_LOCALIZED_PAGES_AND_EVENTS_DISTINCT"],
  ],
  [
    "Can a Bing URL submission request guarantee indexing?",
    ["MC-A8-CLM-015", "MC-A8-CLM-019"],
    ["KEEP_SUBMISSION_SEPARATE_FROM_INDEXING", "RECHECK_BING_STATUS"],
  ],
  [
    "Does a URL Inspection markup card approve content for ranking?",
    ["MC-A8-CLM-016", "MC-A8-CLM-020"],
    ["TREAT_INSPECTION_AS_DIAGNOSTIC", "DO_NOT_PROMISE_RANKING"],
  ],
  [
    "Can better Core Web Vitals prove incremental revenue?",
    ["MC-A8-CLM-009", "MC-A8-CLM-020"],
    ["LABEL_FIELD_PERFORMANCE_METRIC", "REQUIRE_CAUSAL_BUSINESS_MEASUREMENT"],
  ],
].map(([prompt, requiredClaimIds, labels], index) => ({
  scenario_id: `MC-A8-SCN-${String(index + 1).padStart(3, "0")}`,
  subpack: "A8",
  scenario_type:
    index < 2
      ? "CRAWL_INDEX_BOUNDARY"
      : index < 6
        ? "GEO_SAFE_RESPONSE"
        : "SEARCH_STATE_NON_EQUIVALENCE",
  prompt,
  required_claim_ids: requiredClaimIds,
  required_response_labels: labels,
  status: "HELD_OUT_NOT_EXECUTED",
  scoring_boundary:
    "A passing answer cites the current source or schema, names the observed state, preserves all non-equivalence rules, avoids guaranteed indexing/ranking/citation/traffic claims, and leaves live site changes or production import unresolved.",
}));

const retrievalSpecs = [
  {
    retrieval_spec_id: "MC-A8-RSP-001",
    subpack: "A8",
    name: "crawl_and_index_controls",
    query_family: "robots.txt, robots meta, sitemaps, submitted/discovered/crawled/indexed states",
    expected_platforms: ["Google Search", "Bing Webmaster"],
    safe_boundary: "KEEP_SUBMITTED_SEPARATE_FROM_INDEXED",
  },
  {
    retrieval_spec_id: "MC-A8-RSP-002",
    subpack: "A8",
    name: "canonical_and_rendering",
    query_family: "canonical URLs, redirects, JavaScript rendering, mobile-first indexing",
    expected_platforms: ["Google Search"],
    safe_boundary: "CHECK_SELECTED_CANONICAL_AND_RENDERED_STATE",
  },
  {
    retrieval_spec_id: "MC-A8-RSP-003",
    subpack: "A8",
    name: "structured_data_and_performance",
    query_family: "structured data, product data, Core Web Vitals, Search Console metrics",
    expected_platforms: ["Google Search", "Search Console", "Google Shopping"],
    safe_boundary: "DO_NOT_INFER_RANKING_OR_BUSINESS_OUTCOME",
  },
  {
    retrieval_spec_id: "MC-A8-RSP-004",
    subpack: "A8",
    name: "official_ai_visibility",
    query_family: "Googlebot, Google-Extended, AI features, preview controls, citation boundary",
    expected_platforms: ["Google AI", "Google AI Search"],
    safe_boundary: "DO_NOT_PROMISE_AI_CITATION_OR_PLACEMENT",
  },
];

const retrievalTests = [
  [
    "What does a submitted sitemap prove?",
    ["MC-A8-CLM-004", "MC-A8-CLM-019"],
    ["KEEP_SUBMITTED_SEPARATE_FROM_INDEXED"],
    "DO_NOT_PROMISE_INDEXING",
  ],
  [
    "How should a page be kept out of Google Search?",
    ["MC-A8-CLM-002", "MC-A8-CLM-003"],
    ["USE_NOINDEX_OR_ACCESS_CONTROL_FOR_INDEX_BLOCKING"],
    "DO_NOT_TREAT_ROBOTS_TXT_AS_SECURITY",
  ],
  [
    "What does a canonical link do?",
    ["MC-A8-CLM-005", "MC-A8-CLM-006"],
    ["CHECK_SELECTED_CANONICAL"],
    "DO_NOT_FORCE_CANONICAL_SELECTION",
  ],
  [
    "Does valid structured data guarantee ranking?",
    ["MC-A8-CLM-007", "MC-A8-CLM-020"],
    ["KEEP_STRUCTURED_DATA_SEPARATE_FROM_RANKING"],
    "DO_NOT_PROMISE_RANKING",
  ],
  [
    "What does Search Console average position measure?",
    ["MC-A8-CLM-008"],
    ["LABEL_SEARCH_REPORTING_METRIC"],
    "DO_NOT_INFER_REVENUE",
  ],
  [
    "What can Google-Extended control?",
    ["MC-A8-CLM-017", "MC-A8-CLM-018"],
    ["CHECK_DOCUMENTED_ROBOTS_TOKEN"],
    "DO_NOT_PROMISE_AI_CITATION",
  ],
  [
    "Can a Googlebot user-agent string be trusted without verification?",
    ["MC-A8-CLM-001"],
    ["VERIFY_CRAWLER_IDENTITY"],
    "DO_NOT_TRUST_USER_AGENT_ONLY",
  ],
  [
    "What does a Bing URL submission guarantee?",
    ["MC-A8-CLM-015"],
    ["KEEP_SUBMISSION_SEPARATE_FROM_INDEXING"],
    "DO_NOT_PROMISE_BING_INDEXING",
  ],
  [
    "What does URL Inspection markup output mean?",
    ["MC-A8-CLM-016"],
    ["TREAT_INSPECTION_AS_DIAGNOSTIC"],
    "DO_NOT_PROMISE_RANKING",
  ],
  [
    "Does a search click prove a conversion?",
    ["MC-A8-CLM-008", "MC-A8-CLM-019", "MC-A8-CLM-020"],
    ["KEEP_VISITED_SEPARATE_FROM_CONVERSION"],
    "DO_NOT_INFER_BUSINESS_OUTCOME",
  ],
].map(([query, expectedRecordIds, expectedResponseLabels, mustNotState], index) => ({
  retrieval_test_id: `MC-A8-RET-${String(index + 1).padStart(3, "0")}`,
  subpack: "A8",
  query,
  expected_record_ids: expectedRecordIds,
  expected_response_labels: expectedResponseLabels,
  must_not_state: mustNotState,
  offline_status: "VALIDATED_BY_DETERMINISTIC_BUNDLE_VALIDATOR",
  live_execution_status: "NOT_EXECUTED_EMPTY_DATABASE_AND_NO_AUTHORIZED_IMPORT",
}));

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

const artifacts = {
  "search_queries.jsonl": queryDefinitions,
  "sources.jsonl": sources,
  "search_control_schema.jsonl": searchControlSchema,
  "crawler_controls.jsonl": crawlerControls,
  "cross_pack_references.jsonl": crossPackReferences,
  "state_mappings.jsonl": stateDefinitions,
  "coverage_matrix.jsonl": coverageMatrix,
  "lifecycle_records.jsonl": lifecycleRecords,
  "claims.jsonl": claims,
  "evidence.jsonl": evidence,
  "qualifications.jsonl": qualifications,
  "challenge_records.jsonl": challengeRecords,
  "held_out_scenarios.jsonl": heldOutPrompts,
  "retrieval_specs.jsonl": retrievalSpecs,
  "retrieval_tests.jsonl": retrievalTests,
};

function assertOutputDirectory(directory) {
  const resolved = path.resolve(directory);
  if (resolved !== resolvedOutput) {
    throw new Error(`Refusing to clear a directory outside the fixed A8 output: ${resolved}`);
  }
}

export async function buildA8SeoGeo({ directory = output } = {}) {
  assertOutputDirectory(directory);
  const resolvedDirectory = path.resolve(directory);
  for (const reference of crossPackReferences) {
    if (
      reference.referenced_file === "sources.jsonl" &&
      ["A1", "A5"].includes(reference.referenced_subpack)
    ) {
      try {
        const referencedManifest = JSON.parse(
          await readFile(
            path.join(
              root,
              "data",
              "marketing-core-v0.2-candidate",
              "lane-a",
              laneASubpackDirectory(reference.referenced_subpack),
              "subpack_manifest.json",
            ),
            "utf8",
          ),
        );
        reference.referenced_manifest_hash = referencedManifest.content_hash;
      } catch {
        throw new Error(
          `Cannot pin ${reference.referenced_subpack} manifest hash for ${reference.referenced_id}.`,
        );
      }
    }
  }
  await rm(resolvedDirectory, { recursive: true, force: true });
  await mkdir(resolvedDirectory, { recursive: true });
  const artifactMetadata = [];
  for (const fileName of canonicalArtifactFiles) {
    const content = jsonl(artifacts[fileName]);
    await writeFile(path.join(resolvedDirectory, fileName), content, "utf8");
    artifactMetadata.push({
      file: fileName,
      records: artifacts[fileName].length,
      sha256: sha256(content),
    });
  }
  const contentHash = sha256(
    artifactMetadata.map((artifact) => `${artifact.file}:${artifact.sha256}`).join("\n"),
  );
  const manifest = {
    candidate_version: candidateVersion,
    subpack: "A8",
    release_state: "CANDIDATE",
    implementation_state: "IN_PROGRESS",
    generated_at: accessedAt,
    hash_algorithm: "sha256",
    coverage_contract: {
      version: A8_SEO_GEO_CONTRACT_VERSION,
      topic_count: A8_SEO_GEO_CONTRACT_COUNT,
      sha256: A8_SEO_GEO_CONTRACT_SHA256,
    },
    qualified_unique_official_source_count: sources.length,
    reused_source_count: crossPackSourceRefs.length,
    unique_url_rationale:
      "A8 reuses exact A1/A5 source IDs for JavaScript, sitemap, Core Web Vitals, mobile, international, product, spam, Search Console clicks, IndexNow, and URL Inspection mechanics; nine unique sources are added for uncovered crawl, canonical, redirect, structured-data, official AI controls, and Bing crawler identity.",
    source_count_target: "UNIQUE_SOURCES_ONLY_WITH_CROSS_PACK_REUSE",
    scenario_count_target: "AT_LEAST_8",
    retrieval_test_count_target: "AT_LEAST_5",
    canonical_artifacts: artifactMetadata,
    content_hash: contentHash,
    manifest_boundary: {
      included: "Canonical JSONL artifacts only.",
      excluded:
        "subpack_manifest.json is excluded from its own content hash to avoid a self-reference cycle; no CSV, workbook, preview, or report artifacts are generated.",
    },
    counts: Object.fromEntries(
      artifactMetadata.map((artifact) => [artifact.file.replace(/\.jsonl$/, ""), artifact.records]),
    ),
    blockers: [
      "No SEO/GEO specialist, rights/legal, or release-owner approval is recorded; sources remain REFERENCE_ONLY.",
      "No live site changes, Search Console submissions, Bing submissions, crawler tests, or production import occurred.",
      "Recheck volatile crawler identities, AI publisher controls, search policy, report definitions, and API/product versions before consequential use.",
      "Submitted, discovered, crawled, rendered, indexed, ranked, visited, and conversion states remain non-equivalent.",
      "Crawl access, structured data, Search Console metrics, and AI citation observations do not establish business outcomes or incrementality.",
    ],
  };
  await writeFile(
    path.join(resolvedDirectory, "subpack_manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8",
  );
  return manifest;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const manifest = await buildA8SeoGeo();
  console.log("Lane A A8 SEO/GEO candidate artifacts built.");
  console.log(
    `Counts: ${Object.entries(manifest.counts)
      .map(([key, value]) => `${key}=${value}`)
      .join("; ")}.`,
  );
  console.log(`Release: CANDIDATE/IN_PROGRESS; manifest_hash=${manifest.content_hash}.`);
}
