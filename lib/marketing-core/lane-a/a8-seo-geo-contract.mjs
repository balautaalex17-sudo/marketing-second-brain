import { createHash } from "node:crypto";

// A8 covers documented search crawling, indexing, publisher controls, and narrow AI-search
// visibility mechanics. Every tuple is [suffix, topic, platform, sourceRef, requirement, statement].
export const A8_SEO_GEO_CONTRACT_VERSION = "A8_SEO_GEO_V1";

export const atomicCoverageDefinitions = [
  [
    "001",
    "GOOGLEBOT_CRAWL_IDENTITY",
    "Google Search",
    "A8-001",
    "Googlebot crawler identity and verification",
    "Google documents Googlebot Smartphone and Googlebot Desktop as Google Search crawlers; a user-agent string can be spoofed and should be verified from published IP or reverse-DNS signals before acting on a request.",
  ],
  [
    "002",
    "ROBOTS_TXT_CRAWL_CONTROL",
    "Google Search",
    "A8-002",
    "robots.txt crawl control",
    "robots.txt expresses which URLs a crawler may access, but it is not a reliable method to keep a URL out of a search index; use an indexing directive or access control for that purpose.",
  ],
  [
    "003",
    "ROBOTS_META_AND_PREVIEW_CONTROLS",
    "Google Search",
    "A8-003",
    "robots meta, X-Robots-Tag, and snippet controls",
    "Google supports page- and text-level controls such as noindex, nosnippet, data-nosnippet, and X-Robots-Tag when the crawler can access the page; these controls do not guarantee a specific presentation or placement.",
  ],
  [
    "004",
    "CRAWL_DISCOVERY_AND_SITEMAP_SIGNALS",
    "Google Search",
    "A1:MC-A1-SRC-021",
    "sitemap discovery and URL properties",
    "A sitemap can help Google discover URLs and supplies URL metadata, but inclusion is a discovery or canonical preference signal rather than proof that a URL was crawled or indexed.",
  ],
  [
    "005",
    "CANONICAL_SELECTION",
    "Google Search",
    "A8-004",
    "duplicate URL canonical signals",
    "Google may use redirects, rel=canonical, and sitemap inclusion as canonicalization signals; these are preferences that do not force Google's selected canonical or guarantee indexing.",
  ],
  [
    "006",
    "REDIRECT_STATUS_SEMANTICS",
    "Google Search",
    "A8-005",
    "permanent versus temporary redirects",
    "Google treats permanent redirects such as HTTP 301 or 308 as signals that the target should become canonical, while temporary redirects such as 302 are handled differently; a redirect is not a business conversion.",
  ],
  [
    "007",
    "STRUCTURED_DATA_ELIGIBILITY",
    "Google Search",
    "A8-006",
    "structured-data eligibility and validation",
    "Structured data gives Google explicit clues and can make a page eligible for enhanced search features when required properties and policies are satisfied; valid markup does not guarantee a rich result or ranking.",
  ],
  [
    "008",
    "SEARCH_CONSOLE_REPORTING_BOUNDARY",
    "Google Search",
    "A1:MC-A1-SRC-086",
    "Search Console click definition and canonical URL assignment",
    "Search Console defines clicks using report-specific interaction rules and assigns click data to the selected canonical URL; a reported search click is not proof of an owned landing-page visit, lead, revenue, or incrementality.",
  ],
  [
    "009",
    "CORE_WEB_VITALS_FIELD_DATA",
    "Google Search",
    "A1:MC-A1-SRC-023",
    "Core Web Vitals and field data",
    "Core Web Vitals are field performance measurements used within Google's page-experience documentation; a passing or improving metric does not guarantee indexing, ranking, or conversion.",
  ],
  [
    "010",
    "MOBILE_FIRST_INDEXING",
    "Google Search",
    "A1:MC-A1-SRC-068",
    "mobile-first indexing and content parity",
    "Google primarily uses a smartphone crawler for mobile-first indexing and recommends parity of content, metadata, structured data, and robots directives between mobile and desktop representations.",
  ],
  [
    "011",
    "JAVASCRIPT_RENDERING_STATE",
    "Google Search",
    "A1:MC-A1-SRC-020",
    "JavaScript crawl and rendering pipeline",
    "Google documents crawling, rendering, and indexing as distinct stages; client-rendered content and status/canonical signals must remain accessible to the rendering pipeline, and rendering is not evidence of ranking.",
  ],
  [
    "012",
    "INTERNATIONAL_HREFLANG",
    "Google Search",
    "A1:MC-A1-SRC-025",
    "localized versions and hreflang",
    "Google supports hreflang annotations for localized versions when annotations are reciprocal and valid; language targeting does not merge separate pages into one business outcome.",
  ],
  [
    "013",
    "GOOGLE_SPAM_AND_MANUAL_ACTIONS",
    "Google Search",
    "A1:MC-A1-SRC-070",
    "spam policies and manual-action boundary",
    "Google Search spam policies can affect eligibility and visibility, and manual actions are policy enforcement records; policy compliance is not a promise of placement or traffic.",
  ],
  [
    "014",
    "PRODUCT_DATA_AND_FEEDS",
    "Google Shopping",
    "A1:MC-A1-SRC-069",
    "product structured data and Merchant Center data",
    "Google documents product structured data and Merchant Center data as separate ways to provide product information; eligibility or approval does not guarantee display, clicks, or sales.",
  ],
  [
    "015",
    "BING_INDEXNOW_SUBMISSION",
    "Bing Webmaster",
    "A5:MC-A5-SRC-009",
    "Bing URL submission and IndexNow",
    "Bing documents URL submission, IndexNow, and sitemaps as discovery mechanisms and states that submission is not evidence of an indexing outcome.",
  ],
  [
    "016",
    "BING_URL_INSPECTION_MARKUP",
    "Bing Webmaster",
    "A5:MC-A5-SRC-010",
    "Bing URL inspection and recognized markup",
    "Bing URL Inspection exposes crawl, SEO, and markup diagnostics for a URL, including recognized JSON-LD or other markup; inspection output is diagnostic evidence rather than an approval or ranking result.",
  ],
  [
    "017",
    "GOOGLE_AI_FEATURES_SEARCH_CONTROLS",
    "Google AI Search",
    "A8-008",
    "AI features and publisher controls",
    "Google's AI-features guidance says normal SEO and Search eligibility still apply; nosnippet, data-nosnippet, max-snippet, and noindex are documented preview controls, while indexing and serving are not guaranteed.",
  ],
  [
    "018",
    "GOOGLE_EXTENDED_CRAWLER_TOKEN",
    "Google AI",
    "A8-009",
    "Google-Extended publisher token",
    "Google documents Google-Extended as a robots.txt product token that publishers can use to manage use of crawled content for specified Gemini and Vertex AI grounding or training contexts; it is not a ranking or citation control.",
  ],
  [
    "019",
    "SEARCH_STATE_NON_EQUIVALENCE",
    "Cross-platform",
    "A8-SCHEMA",
    "search lifecycle states",
    "Submitted, discovered, crawled, rendered, indexed, ranked, visited, and conversion are separate states; one state must not be substituted for another without direct evidence and an explicit mapping.",
  ],
  [
    "020",
    "AI_CITATION_NON_EQUIVALENCE",
    "Cross-platform",
    "A8-SCHEMA",
    "AI citation and business outcome boundary",
    "Crawler access, structured data, Search Console metrics, or an AI citation observation cannot by themselves establish ranking, traffic quality, leads, revenue, or incrementality.",
  ],
];

Object.freeze(atomicCoverageDefinitions);
export const A8_SEO_GEO_CONTRACT_COUNT = atomicCoverageDefinitions.length;
export const A8_SEO_GEO_CONTRACT_SHA256 = createHash("sha256")
  .update(JSON.stringify(atomicCoverageDefinitions))
  .digest("hex");
