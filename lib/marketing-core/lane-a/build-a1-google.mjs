import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  A1_GOOGLE_COVERAGE_CONTRACT_COUNT,
  A1_GOOGLE_COVERAGE_CONTRACT_SHA256,
  A1_GOOGLE_COVERAGE_CONTRACT_VERSION,
  atomicCoverageDefinitions,
} from "./a1-google-coverage-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const output = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a1");
const resolvedOutput = path.resolve(output);
const accessedAt = "2026-08-22T00:00:00.000Z";
const reviewDueAt = "2026-10-21T00:00:00.000Z";
const candidateVersion = "0.2.0-candidate.1";

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const jsonl = (rows) => `${rows.map((row) => JSON.stringify(row)).join("\n")}\n`;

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

const searchQueryDefinitions = [
  [
    "GOOGLE_ADS_SETUP",
    'site:support.google.com/google-ads "Choose the right campaign type" OR "About campaign objectives"',
    "Google Ads campaign types, objectives, bids, targeting, and assets.",
    ["001", "002"],
  ],
  [
    "GOOGLE_ADS_EXPERIMENTS_CONSENT",
    'site:support.google.com/google-ads "Experiments" OR "consent mode modeling"',
    "Google Ads experiment mechanics and modeled-conversion limits.",
    ["003", "004"],
  ],
  [
    "GOOGLE_ADS_MEASUREMENT_CONFIGURATION",
    'site:support.google.com/google-ads "enhanced conversions" OR "primary and secondary conversion actions" OR "conversion adjustments"',
    "Google Ads enhanced-conversion, conversion-action, adjustment, and Google-tag mechanics.",
    ["036", "037", "038", "044"],
  ],
  [
    "GOOGLE_ADS_TARGETING_AND_CREATIVE",
    'site:support.google.com/google-ads "Customer Match" OR "asset groups" OR "ad formats" OR "Add keywords"',
    "Google Ads first-party audience, keyword, responsive-ad, asset-group, and automatic-asset mechanics.",
    ["039", "042", "043", "045"],
  ],
  [
    "GOOGLE_ADS_ATOMIC_GAPS",
    'site:support.google.com/google-ads "Manual CPC bidding" OR "phone call conversion tracking" OR "Target ads to geographic locations"',
    "Google Ads exact bidding, conversion-scope, targeting, creative-asset, experiment, and policy mechanics that cannot be inferred from category pages.",
    [
      "022",
      "046",
      "047",
      "048",
      "049",
      "050",
      "051",
      "052",
      "053",
      "054",
      "055",
      "056",
      "057",
      "058",
      "059",
      "060",
      "061",
      "062",
      "063",
      "074",
      "075",
      "080",
    ],
  ],
  [
    "GOOGLE_ADS_API_ACCESS",
    'site:developers.google.com/google-ads/api/docs "Quick start" OR "Access Model"',
    "Google Ads API developer-token, identity, and account-access conditions.",
    ["005", "006"],
  ],
  [
    "GOOGLE_ADS_API_OPERATIONS",
    'site:developers.google.com/google-ads/api/docs GAQL "Batch Processing" quotas "Change Event"',
    "Google Ads API query, batch, quota, and change-log mechanics.",
    ["007", "008", "009", "011"],
  ],
  [
    "GOOGLE_ADS_API_LIFECYCLE",
    'site:developers.google.com/google-ads/api/docs "Deprecation and sunset"',
    "Google Ads API version lifecycle and dated upgrade limits.",
    ["010"],
  ],
  [
    "GA4_EVENTS",
    'site:support.google.com/analytics "About events" "key events" "user properties"',
    "GA4 event, key-event, and user-property definitions.",
    ["012", "014", "015"],
  ],
  [
    "GA4_ECOMMERCE_AND_EXPORT",
    'site:developers.google.com/analytics ecommerce OR site:support.google.com/analytics "Google Analytics 360"',
    "GA4 ecommerce, audience limits, retention, and BigQuery export boundaries.",
    ["013", "017"],
  ],
  [
    "GA4_CONFIGURATION",
    'site:support.google.com/analytics "cross-domain measurement" OR "internal traffic"',
    "GA4 cross-domain, referral, and internal-traffic controls.",
    ["016", "018"],
  ],
  [
    "GA4_DEBUGGING",
    'site:support.google.com/analytics "Monitor events in DebugView"',
    "GA4 real-time debug-mode and DebugView mechanics and consent limitation.",
    ["040"],
  ],
  [
    "GA4_SEARCH_ATOMIC_GAPS",
    'site:support.google.com/analytics "Get started with Explorations" OR "Identify unwanted referrals" OR site:developers.google.com/search/docs "mobile-first indexing"',
    "GA4 exploration/referral mechanics and Search mobile, product-markup, and spam-policy mechanics with distinct exact locators.",
    ["066", "067", "068", "069", "070"],
  ],
  [
    "GTM_SERVER",
    'site:developers.google.com/tag-platform/tag-manager/server-side "introduction"',
    "Web-to-server container routing and server-side tagging boundaries.",
    ["019"],
  ],
  [
    "SEARCH_TECHNICAL",
    'site:developers.google.com/search/docs "JavaScript SEO basics" OR "Build and Submit a Sitemap"',
    "Search crawling, rendering, canonical, robots-meta, and sitemap mechanics.",
    ["020", "021"],
  ],
  [
    "SEARCH_POLICY",
    'site:developers.google.com/search/docs "Core Web Vitals"',
    "Core Web Vitals interpretation boundaries.",
    ["023"],
  ],
  [
    "SEARCH_CONSOLE",
    'site:support.google.com/webmasters "Manual actions report" OR "Performance report"',
    "Search spam/manual-action and Search Console reporting limits.",
    ["024", "026"],
  ],
  [
    "SEARCH_INTERNATIONAL",
    'site:developers.google.com/search/docs/specialty/international "localized versions"',
    "Internationalized-site and localized-version annotations.",
    ["025"],
  ],
  [
    "MERCHANT_DATA",
    'site:support.google.com/merchants "Product data specification" OR "Free listings for products"',
    "Merchant product data, availability, shipping/returns, free-listing, and Shopping conditions.",
    ["027", "028"],
  ],
  [
    "MERCHANT_API_PROMOTIONS",
    'site:developers.google.com/merchant/api "accounts.productInputs" OR site:support.google.com/merchants "Promotions data specification"',
    "Merchant API product inputs and Merchant promotions mechanics.",
    ["029", "030"],
  ],
  [
    "MERCHANT_STATUS",
    'site:support.google.com/merchants "Check product visibility and status"',
    "Merchant Center product review, approval-status, visibility, and disapproval mechanics.",
    ["041"],
  ],
  [
    "MERCHANT_YOUTUBE_ATOMIC_GAPS",
    'site:support.google.com/merchants "Local inventory data specification" OR site:developers.google.com/youtube/analytics dimensions',
    "Merchant local/store availability and YouTube audience-dimension mechanics with distinct exact locators.",
    ["071", "072", "073"],
  ],
  [
    "YOUTUBE_API_ANALYTICS",
    'site:developers.google.com/youtube "YouTube Data API" OR "YouTube Analytics API"',
    "YouTube Data/Analytics API access, upload, metadata, and report mechanics.",
    ["032", "033"],
  ],
  [
    "YOUTUBE_POLICY_AND_ADS",
    'site:support.google.com/youtube copyright OR site:support.google.com/google-ads "content suitability" OR site:support.google.com/youtube "video ad formats"',
    "YouTube advertising, copyright/music, and brand-suitability boundaries.",
    ["031", "034", "035", "087"],
  ],
  [
    "GOOGLE_ADS_API_MUTATES",
    'site:developers.google.com/google-ads/api/docs/mutating "Resource Service Mutates" OR "Mutating Resources"',
    "Google Ads API campaign mutation and resource-operation mechanics.",
    ["064", "065"],
  ],
  [
    "GOOGLE_ADS_NAMED_BID_STRATEGIES",
    'site:support.google.com/google-ads/answer "About Target ROAS bidding" OR "About Maximize conversions bidding" OR "About Maximize clicks bidding"',
    "Google Ads current named bidding strategies, conversion-value prerequisites, budget constraints, target controls, and bid-limit conditions.",
    ["076", "077", "078", "079"],
  ],
  [
    "GOOGLE_ADS_GOALS_LOCAL_EXPERIMENT_INTERPRETATION",
    'site:support.google.com/google-ads "account-default conversion goals" OR "campaign-specific conversion goals" OR "certainty of lift"',
    "Google Ads local-format transition, conversion-goal scope, and lift-result statistical interpretation.",
    ["081", "082", "083", "084"],
  ],
  [
    "GOOGLE_ADS_API_METRIC_DEFINITIONS",
    'site:developers.google.com/google-ads/api/reference/rpc/v25/Metrics "clicks" OR "conversions"',
    "Google Ads API v25 metric definitions for clicks and configured conversion reporting.",
    ["085"],
  ],
  [
    "SEARCH_CONSOLE_CLICK_DEFINITION",
    'site:support.google.com/webmasters "What are impressions, position, and clicks?"',
    "Search Console click-definition and canonical-URL reporting conditions.",
    ["086"],
  ],
];

const searchQueries = searchQueryDefinitions.map(([, query, purpose, sourceSuffixes], index) => ({
  query_id: `MC-A1-QRY-${String(index + 1).padStart(3, "0")}`,
  subpack: "A1",
  query,
  purpose,
  source_constraint: "FIRST_PARTY_GOOGLE_OR_YOUTUBE_DOCUMENTATION_ONLY",
  executed_at: accessedAt,
  result_source_ids: sourceSuffixes.map((sourceSuffix) => `MC-A1-SRC-${sourceSuffix}`),
  completion_status: "COMPLETED_OFFICIAL_RESULT_REVIEWED",
}));

const queryIdForSource = new Map();
for (const query of searchQueries) {
  for (const sourceId of query.result_source_ids) queryIdForSource.set(sourceId, query.query_id);
}

const datedSourceSnapshots = {
  "MC-A1-SRC-008": "2026-08-03",
  "MC-A1-SRC-023": "2025-12-10",
  "MC-A1-SRC-029": "2026-04-08",
  "MC-A1-SRC-032": "2026-06-01",
  "MC-A1-SRC-033": "2025-08-28",
  "MC-A1-SRC-064": "2026-08-19",
  "MC-A1-SRC-065": "2026-08-19",
  "MC-A1-SRC-069": "2025-12-10",
  "MC-A1-SRC-085": "2026-08-17",
};

function source({
  id,
  platform,
  title,
  url,
  locator,
  version,
  access,
  summary,
  effectiveDate = null,
}) {
  const sourceId = `MC-A1-SRC-${id}`;
  const publishedOrUpdatedAt = datedSourceSnapshots[sourceId] ?? null;
  return {
    source_id: sourceId,
    source_version_id: `${sourceId}:2026-08-22`,
    subpack: "A1",
    platform,
    title,
    publisher: platform.includes("YouTube") ? "YouTube / Google" : "Google",
    source_type: "OFFICIAL_DOCUMENTATION",
    canonical_url: url,
    accessed_at: accessedAt,
    published_or_updated_at: publishedOrUpdatedAt,
    published_or_updated_at_note: publishedOrUpdatedAt
      ? `Official page footer snapshot: Last updated ${publishedOrUpdatedAt} UTC.`
      : "DATE_NOT_CAPTURED_IN_CANDIDATE_ACCESS_SNAPSHOT; no visible update date is inferred. Recheck the live official page before consequential use.",
    effective_date: effectiveDate,
    api_or_product_version: version,
    access_authentication_status: access,
    exact_locator: locator,
    procedural_evidence_scope: "SPECIFIC_GUIDE_OR_REFERENCE_WITH_EXACT_SECTION_LOCATOR",
    rights_status: "REFERENCE_ONLY",
    permissions: referenceOnlyPermissions,
    rights_basis:
      "Public official documentation supports metadata and an original summary only; no source-body reuse right is established.",
    workflow_state: "DISCOVERY_AND_LOCATOR_CHECKED",
    review_due_at: reviewDueAt,
    temporal_class: "VOLATILE_PLATFORM_DOCUMENTATION",
    vendor_sourced: true,
    dedup_key: url.toLowerCase().replace(/\?.*$/, "").replace(/\/$/, ""),
    discovery_query_ids: [queryIdForSource.get(sourceId)],
    supersedes: null,
    superseded_by: null,
    notes: summary,
    rights_expiry: null,
    rights_notes:
      "REFERENCE_ONLY: metadata and original notes are allowed; excerpts, full text, embeddings, fine-tuning, redistribution, and commercial internal source reuse are disabled.",
  };
}

const sources = [
  source({
    id: "001",
    platform: "Google Ads",
    title: "Choose the right campaign type",
    url: "https://support.google.com/google-ads/answer/2567043?hl=en",
    locator:
      "Sections: Performance Max campaigns; Search campaigns; Display campaigns; Shopping campaigns or Performance Max with Merchant Center feed; Video campaigns; Note on the renamed YouTube reach, views, and engagements objective.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access: "PUBLIC_HELP_DOCUMENTATION; account access is required to create or manage campaigns.",
    summary:
      "Google documents current campaign types and their product-specific inventory and objective context; availability and outcomes remain account-, policy-, and eligibility-dependent.",
  }),
  source({
    id: "002",
    platform: "Google Ads",
    title: "About campaign objectives in Google Ads",
    url: "https://support.google.com/google-ads/answer/7450050?hl=en",
    locator:
      "Sections: How objectives work; Create a campaign with objectives; bullets Selecting your campaign objective, Choosing your campaign type, Setting your budget and bidding strategy, Creating ad groups and ads/assets, and Defining your targeting; tables Objectives for Performance Max, Search, Display, Demand Gen, Shopping, Video, and App campaigns; renamed YouTube reach, views, and engagements note.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "PUBLIC_HELP_DOCUMENTATION; a permitted Google Ads account is required for configuration.",
    summary:
      "Google describes campaign setup fields, including objective, campaign type, budget/bidding, assets, and targeting; it does not establish that a selected objective produces business outcomes.",
  }),
  source({
    id: "003",
    platform: "Google Ads",
    title: 'About the "Experiments" page (formerly drafts and experiments)',
    url: "https://support.google.com/google-ads/answer/10682377?hl=en",
    locator:
      "Sections: How it works; Custom experiments for Search and Display; Performance Max experiments; Video experiments; note on Results states and 4 to 6 weeks.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "PUBLIC_HELP_DOCUMENTATION; experiment availability and setup require an eligible Google Ads account.",
    summary:
      "Google describes campaign experiments that split traffic or budget and compare configured variants over a specified period; a vendor experiment result is not universal incrementality or profitability proof.",
  }),
  source({
    id: "004",
    platform: "Google Ads",
    title: "About consent mode modeling",
    url: "https://support.google.com/google-ads/answer/10548233?hl=en",
    locator:
      "Sections: Understanding what happens after you implement consent mode; How consent mode modeling works; Reporting and bidding implications; Making the most of consent mode modeling.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "PUBLIC_HELP_DOCUMENTATION; modeled-conversion availability is eligibility- and implementation-dependent.",
    summary:
      "Google says consent-mode modeling can place modeled conversions into Google Ads reporting after documented implementation and quality conditions; modeled values must remain distinguishable from observed events and causal estimates.",
  }),
  source({
    id: "005",
    platform: "Google Ads API",
    title: "Quick start",
    url: "https://developers.google.com/google-ads/api/docs/get-started/make-first-call",
    locator:
      "Sections: Key concepts; developer token; API access level; Google Ads manager account; Make an API call; CUSTOMER_ID and login-customer-id requirements; INVALID_CUSTOMER_ID note.",
    version: "GOOGLE_ADS_API_VERSION_ROLLING_CURRENT_DOCUMENTATION",
    access:
      "DEVELOPER_TOKEN_PLUS_GOOGLE_CLOUD_IDENTITY_PLUS_GOOGLE_ADS_ACCOUNT_ACCESS_REQUIRED; token starts at pending approval/test-account access.",
    summary:
      "Google requires a developer token and authorized Google identity/account access for API calls, with access level constraining environments and daily calls.",
  }),
  source({
    id: "006",
    platform: "Google Ads API",
    title: "Understand the Google Ads Access Model",
    url: "https://developers.google.com/google-ads/api/docs/oauth/access-model",
    locator:
      "Sections: Account types; direct and indirect account access; login-customer-id; user roles and hierarchy.",
    version: "GOOGLE_ADS_API_VERSION_ROLLING_CURRENT_DOCUMENTATION",
    access:
      "OAUTH_OR_SERVICE_ACCOUNT_IDENTITY_WITH_GRANTED_DIRECT_OR_INHERITED_GOOGLE_ADS_ROLE_REQUIRED.",
    summary:
      "Google documents manager and advertiser account access, inherited roles, and login-customer-id context; an API credential does not authorize access beyond the granted account scope.",
  }),
  source({
    id: "007",
    platform: "Google Ads API",
    title: "Google Ads Query Language",
    url: "https://developers.google.com/google-ads/api/docs/query/overview",
    locator:
      "Sections: Google Ads Query Language; Querying the API; Search and SearchStream; SELECT, FROM, WHERE, ORDER BY, LIMIT clauses.",
    version: "GOOGLE_ADS_API_VERSION_ROLLING_CURRENT_DOCUMENTATION",
    access:
      "AUTHORIZED_GOOGLE_ADS_API_CALL_REQUIRED; queryable resources and fields depend on the active API version and account access.",
    summary:
      "Google documents GAQL as the resource-and-field query language for Google Ads API reporting; results follow the selected resources, fields, access, and version rather than a universal metric definition.",
  }),
  source({
    id: "008",
    platform: "Google Ads API",
    title: "Batch Processing",
    url: "https://developers.google.com/google-ads/api/docs/batch-processing/overview",
    locator:
      "Sections: BatchJobService; Operations; Unsupported operations in BatchJobService; Footer: Last updated 2026-08-03 UTC.",
    version: "GOOGLE_ADS_API_VERSION_ROLLING_CURRENT_DOCUMENTATION",
    access:
      "AUTHORIZED_GOOGLE_ADS_API_CALL_REQUIRED; operation limits and partial-failure behavior apply.",
    summary:
      "Google documents asynchronous batch jobs with partial failure enabled, so successful operations are not rolled back when other operations fail.",
  }),
  source({
    id: "009",
    platform: "Google Ads API",
    title: "API Limits and Quotas",
    url: "https://developers.google.com/google-ads/api/docs/best-practices/quotas",
    locator:
      "Sections: Operation quotas; Rate limits; Resource usage policy; errors and retry guidance.",
    version: "GOOGLE_ADS_API_VERSION_ROLLING_CURRENT_DOCUMENTATION",
    access: "DEVELOPER_TOKEN_ACCESS_LEVEL_AND_AUTHORIZED_ACCOUNT_SCOPE_GOVERN_REQUEST_QUOTAS.",
    summary:
      "Google documents quota and rate-limit boundaries for Ads API requests; a retry policy must respect product error and quota guidance rather than assume unlimited throughput.",
  }),
  source({
    id: "010",
    platform: "Google Ads API",
    title: "Deprecation and sunset",
    url: "https://developers.google.com/google-ads/api/docs/sunset-dates",
    locator:
      "Sections: Deprecation and sunset; Timetable; rows v24, v25, and v25.1; note that tentative dates can change.",
    version: "GOOGLE_ADS_API_V25_CURRENT_WITH_PUBLISHED_SUNSET_TIMETABLE",
    access:
      "PUBLIC_VERSION_TIMETABLE; API calls still require developer-token and account authorization.",
    effectiveDate: "2026-07-22",
    summary:
      "Google lists version release, deprecation, and sunset timelines, including v25 released on 2026-07-22 and a tentative v24 sunset in May 2027; integrations must not treat a deprecated version as a current long-term interface.",
  }),
  source({
    id: "011",
    platform: "Google Ads API",
    title: "Change Event",
    url: "https://developers.google.com/google-ads/api/docs/change-event",
    locator:
      "Sections: Change Event types; Query; change date range within the past 30 days; LIMIT at most 10,000 rows; delay up to three minutes; limitations link.",
    version: "GOOGLE_ADS_API_VERSION_ROLLING_CURRENT_DOCUMENTATION",
    access: "AUTHORIZED_GOOGLE_ADS_API_CALL_REQUIRED; ChangeEvent query filters and limits apply.",
    summary:
      "Google documents ChangeEvent as an account-change log with 30-day query and 10,000-row constraints, and it may not reproduce every UI Change History entry.",
  }),
  source({
    id: "012",
    platform: "Google Analytics 4",
    title: "About events",
    url: "https://support.google.com/analytics/answer/9322688?hl=en",
    locator:
      "Sections: Types of events; automatically collected events; enhanced measurement events; recommended events; custom events; How it works.",
    version: "GOOGLE_ANALYTICS_4_CURRENT_UNVERSIONED_DOCUMENTATION",
    access:
      "PUBLIC_HELP_DOCUMENTATION; property access and a configured stream are required to collect or inspect property events.",
    summary:
      "Google distinguishes automatically collected, enhanced measurement, recommended, and custom GA4 events; a custom event should not be assumed equivalent to another platform's conversion or business outcome.",
  }),
  source({
    id: "013",
    platform: "Google Analytics 4",
    title: "Measure ecommerce",
    url: "https://developers.google.com/analytics/devguides/collection/ga4/ecommerce",
    locator:
      "Sections: Make a purchase or refund; ecommerce event reference; purchase parameters; items array.",
    version: "GOOGLE_ANALYTICS_4_CURRENT_UNVERSIONED_DOCUMENTATION",
    access:
      "PROPERTY_STREAM_IMPLEMENTATION_REQUIRED; sending data requires a configured Google tag or permitted collection interface.",
    summary:
      "Google documents GA4 ecommerce events and parameters such as purchase/refund data and item arrays; implementation fields do not independently prove booked revenue or contribution margin.",
  }),
  source({
    id: "014",
    platform: "Google Analytics 4",
    title: "About key events",
    url: "https://support.google.com/analytics/answer/9267568?hl=en",
    locator:
      "Sections: What is a key event?; Event → Key Event; Report on key events; Attribute credit to touchpoints; Create conversions with Google Analytics key events.",
    version: "GOOGLE_ANALYTICS_4_CURRENT_UNVERSIONED_DOCUMENTATION",
    access: "EDITOR_OR_HIGHER_PROPERTY_ACCESS_REQUIRED_TO_CHANGE_KEY_EVENT_CONFIGURATION.",
    summary:
      "Google documents key events as collected events marked important to a business, with report and attribution-credit behavior; the label is not proof of a sale, activation, or incremental impact.",
  }),
  source({
    id: "015",
    platform: "Google Analytics 4",
    title: "[GA4] About custom dimensions and metrics",
    url: "https://support.google.com/analytics/answer/14240153?hl=en",
    locator:
      "Sections: automatically collected events and predefined user properties; user properties tell you about users; user-scoped custom dimensions; event parameters and custom dimensions; reporting and advertising availability note.",
    version: "GOOGLE_ANALYTICS_4_CURRENT_UNVERSIONED_DOCUMENTATION",
    access:
      "PROPERTY_CONFIGURATION_AND_APPLICABLE_CONSENT_REQUIRED; user properties must follow Google Analytics policies.",
    summary:
      "Google documents predefined and custom user-property use in GA4 reporting/audiences through user-scoped custom dimensions; the collection of a user property is not permission to transmit sensitive or prohibited data.",
  }),
  source({
    id: "016",
    platform: "Google Analytics 4",
    title: "[GA4] Set up cross-domain measurement",
    url: "https://support.google.com/analytics/answer/10071811?hl=en",
    locator:
      "Sections: Cookies and cross-domain measurement; Set up cross-domain measurement via Admin; Verify that cross-domain measurement is working properly; Troubleshooting > URL redirects and Conflicts with other scripts.",
    version: "GOOGLE_ANALYTICS_4_CURRENT_UNVERSIONED_DOCUMENTATION",
    access:
      "EDITOR_OR_HIGHER_PROPERTY_ACCESS_REQUIRED_TO_CONFIGURE; same Google tag ID is required on included domains.",
    summary:
      "Google documents cross-domain identity handling using configured domains and linker parameters, and calls out self-referrals and redirect/script failure modes; it does not make unrelated platform metrics equivalent.",
  }),
  source({
    id: "017",
    platform: "Google Analytics 4",
    title: "[GA4] Google Analytics 360 (Google Analytics 4 Properties)",
    url: "https://support.google.com/analytics/answer/11202874?hl=en",
    locator:
      "Section: 360 feature limits; table rows Audiences, Data retention, BigQuery Export, Event parameters, and User properties.",
    version: "GOOGLE_ANALYTICS_4_CURRENT_UNVERSIONED_DOCUMENTATION",
    access:
      "GA4_STANDARD_OR_360_PROPERTY_ACCESS_REQUIRED; limits differ by property edition and configuration.",
    summary:
      "Google documents GA4 Standard and 360 limits for audiences, retention, and BigQuery export; an export or report requires edition- and property-specific limit checks.",
  }),
  source({
    id: "018",
    platform: "Google Analytics 4",
    title: "[GA4] Filter out internal traffic",
    url: "https://support.google.com/analytics/answer/10104470?hl=en",
    locator:
      "Sections: Create internal traffic rules; Define internal traffic; Create a data filter; Test data filters.",
    version: "GOOGLE_ANALYTICS_4_CURRENT_UNVERSIONED_DOCUMENTATION",
    access: "EDITOR_OR_HIGHER_PROPERTY_ACCESS_REQUIRED_TO_CONFIGURE_TRAFFIC_RULES_AND_FILTERS.",
    summary:
      "Google documents internal-traffic rules and filters with test steps; data filters must be configured and checked rather than assumed from an IP-address list alone.",
  }),
  source({
    id: "019",
    platform: "Google Tag Manager",
    title: "An introduction to server-side tagging",
    url: "https://developers.google.com/tag-platform/tag-manager/server-side/intro",
    locator:
      "Sections: server containers; Figure 1 web container; Figure 2 server-side container; clients; Configure your server for production mode with first-party serving; Preview the container.",
    version: "GOOGLE_TAG_MANAGER_SERVER_SIDE_CURRENT_UNVERSIONED_DOCUMENTATION",
    access: "TAG_MANAGER_ACCOUNT_AND_CONTAINER_PERMISSIONS_PLUS_SERVER_INFRASTRUCTURE_REQUIRED.",
    summary:
      "Google documents web-container and server-container roles, including server-controlled processing and preview before publishing; server-side deployment does not remove consent, destination, or data-minimization duties.",
  }),
  source({
    id: "020",
    platform: "Google Search Central",
    title: "Understand JavaScript SEO Basics",
    url: "https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics",
    locator:
      "Sections: How Google processes JavaScript; Set the canonical URL; Use robots meta tags carefully; Use structured data; rendering queue and HTTP-status discussion.",
    version: "GOOGLE_SEARCH_CURRENT_UNVERSIONED_DOCUMENTATION",
    access:
      "PUBLIC_DEVELOPER_DOCUMENTATION; crawl, render, and index behavior remains Google-controlled and site-dependent.",
    summary:
      "Google documents crawling, rendering, indexing, JavaScript canonical, and robots-meta behavior; indexing is not promised merely because a page implements a technique.",
  }),
  source({
    id: "021",
    platform: "Google Search Central",
    title: "Build and Submit a Sitemap",
    url: "https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap?hl=en",
    locator:
      "Sections: Sitemap size limits; Sitemap file encoding and location; Referenced URLs' properties; How to create a sitemap.",
    version: "GOOGLE_SEARCH_CURRENT_UNVERSIONED_DOCUMENTATION",
    access:
      "PUBLIC_DEVELOPER_DOCUMENTATION; Search Console access is required for submitted-sitemap reporting.",
    summary:
      "Google documents sitemap file constraints and asks publishers to list intended canonical absolute URLs; a sitemap is a discovery signal, not an indexing or traffic guarantee.",
  }),
  source({
    id: "022",
    platform: "Google Ads",
    title: "About Target CPA bidding",
    url: "https://support.google.com/google-ads/answer/6268632?hl=en",
    locator:
      "Sections: Before you begin; How it works; Target CPA as a standard or portfolio strategy; conversion-tracking prerequisite; target setting; current June 2026 strategy-label change note.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "ELIGIBLE_GOOGLE_ADS_ACCOUNT_ACCESS_REQUIRED; conversion tracking, strategy, budget, and account conditions apply.",
    summary:
      "Google documents Target CPA configuration, conversion-tracking prerequisite, standard/portfolio availability, and the current naming transition; it does not establish profitability or a universal target.",
  }),
  source({
    id: "023",
    platform: "Google Search Central",
    title: "Understanding Core Web Vitals and Google search results",
    url: "https://developers.google.com/search/docs/appearance/core-web-vitals",
    locator:
      "Sections: Core Web Vitals and Google Search; Page Experience; field data; use of Search Console and PageSpeed Insights.",
    version: "GOOGLE_SEARCH_CURRENT_UNVERSIONED_DOCUMENTATION",
    access:
      "PUBLIC_DEVELOPER_DOCUMENTATION; CrUX field-data availability and search-ranking effects are not guaranteed per page.",
    summary:
      "Google documents Core Web Vitals and field-data interpretation as page-experience information; meeting a metric does not guarantee rankings, traffic, or conversion performance.",
  }),
  source({
    id: "024",
    platform: "Google Search Console",
    title: "Manual actions report",
    url: "https://support.google.com/webmasters/answer/9044175?hl=en",
    locator:
      "Sections: What is a manual action?; Recommended actions; manual actions for spam-policy violations; Request review; Search Console message center.",
    version: "GOOGLE_SEARCH_CONSOLE_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "VERIFIED_SEARCH_CONSOLE_PROPERTY_ACCESS_REQUIRED_TO_VIEW_OR_REQUEST_REVIEW_FOR_MANUAL_ACTIONS.",
    summary:
      "Google documents manual actions for human-reviewed spam-policy violations and the Search Console review request workflow; remediation must not be represented as a guaranteed ranking recovery.",
  }),
  source({
    id: "025",
    platform: "Google Search Central",
    title: "Localized Versions of your Pages",
    url: "https://developers.google.com/search/docs/specialty/international/localized-versions",
    locator:
      "Sections: Use hreflang annotations; guidelines for all methods; bidirectional annotations; x-default; common mistakes.",
    version: "GOOGLE_SEARCH_CURRENT_UNVERSIONED_DOCUMENTATION",
    access: "PUBLIC_DEVELOPER_DOCUMENTATION; Google determines displayed result localization.",
    summary:
      "Google documents hreflang annotations for localized alternatives, including return links and x-default guidance; annotations are hints rather than a promise of regional placement.",
  }),
  source({
    id: "026",
    platform: "Google Search Console",
    title: "Performance report (Search results): Dimensions and data groupings",
    url: "https://support.google.com/webmasters/answer/17011259?hl=en",
    locator:
      "Sections: Data truncation; Query; Pages; Canonical URL aggregation; data-history and filter availability notes.",
    version: "GOOGLE_SEARCH_CONSOLE_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access: "VERIFIED_SEARCH_CONSOLE_PROPERTY_ACCESS_REQUIRED_TO_VIEW_PROPERTY_REPORTS.",
    summary:
      "Google documents Search Console report dimensions, truncation, and canonical-URL aggregation; a Search Console click is a Search reporting metric, not a Google Ads click or an owned-site visit.",
  }),
  source({
    id: "027",
    platform: "Google Merchant Center",
    title: "Product data specification",
    url: "https://support.google.com/merchants/answer/7052112?hl=en",
    locator:
      "Sections: Product data specification; Shipping and returns; shipping [shipping] attribute; return-policy attributes; availability and destination attributes.",
    version: "GOOGLE_MERCHANT_CENTER_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "MERCHANT_CENTER_ACCOUNT_AND_ELIGIBLE_DESTINATION_REQUIRED; country, product, and policy requirements apply.",
    summary:
      "Google documents product-data attributes and shipping/return information for Merchant Center destinations; matching product availability and policy information remains merchant responsibility.",
  }),
  source({
    id: "028",
    platform: "Google Merchant Center",
    title: "Free listings for products",
    url: "https://support.google.com/merchants/answer/13889434?hl=en",
    locator:
      "Sections: How it works; Requirements; Add your product details; Track your results; note that enabled status does not guarantee products are shown.",
    version: "GOOGLE_MERCHANT_CENTER_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "MERCHANT_CENTER_ACCOUNT_ADMIN_ACCESS_REQUIRED_TO_CHANGE_FREE_LISTING_STATUS; product eligibility and policy requirements apply.",
    summary:
      "Google documents free-listing eligibility and locations such as Search and Shopping; enabling free listings does not guarantee a product will be displayed.",
  }),
  source({
    id: "029",
    platform: "Google Merchant API",
    title: "REST Resource: accounts.productInputs",
    url: "https://developers.google.com/merchant/api/reference/rest/products_v1/accounts.productInputs",
    locator:
      "Sections: Resource: ProductInput; required feedLabel, contentLanguage, and offerId; versionNumber; Methods insert, patch, delete; Footer: Last updated 2026-04-08 UTC.",
    version: "MERCHANT_API_PRODUCTS_V1_CURRENT_REFERENCE",
    access: "GOOGLE_CLOUD_PROJECT_PLUS_OAUTH_AUTHORIZATION_AND_MERCHANT_ACCOUNT_ACCESS_REQUIRED.",
    summary:
      "Google documents Merchant API product-input fields and insert/patch/delete methods; submitted input is not the same record as a processed/displayed product.",
  }),
  source({
    id: "030",
    platform: "Google Merchant Center",
    title: "Promotions data specification",
    url: "https://support.google.com/merchants/answer/2906014?hl=en",
    locator:
      "Sections: Submit a promotions data source; Create promotions to target specific products; Promotion ID [promotion_id]; Google reviews promotions against program policies and editorial requirements.",
    version: "GOOGLE_MERCHANT_CENTER_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "ELIGIBLE_MERCHANT_CENTER_PROMOTIONS_PROGRAM_AND_ACCOUNT_ACCESS_REQUIRED; country availability and review requirements apply.",
    summary:
      "Google documents promotion data and product mapping requirements and says promotions are reviewed; submitted promotions are not assured to display.",
  }),
  source({
    id: "031",
    platform: "YouTube Ads",
    title: "About video ad formats",
    url: "https://support.google.com/youtube/answer/2375464?hl=en",
    locator:
      "Sections: available video ad formats; skippable in-stream; non-skippable in-stream; in-feed; bumper; Masthead; YouTube Shorts; October 2025 TrueView views naming note.",
    version: "GOOGLE_ADS_YOUTUBE_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "ELIGIBLE_GOOGLE_ADS_ACCOUNT_AND_YOUTUBE_HOSTED_VIDEO_REQUIRED; format availability depends on campaign settings and policy.",
    effectiveDate: "2025-10-01",
    summary:
      "Google documents YouTube video-ad formats and the October 2025 TrueView views naming change; a paid-view metric is not a purchase, profitability, or incrementality measure.",
  }),
  source({
    id: "032",
    platform: "YouTube Data API",
    title: "API Reference",
    url: "https://developers.google.com/youtube/v3/docs",
    locator:
      "Sections: API resources; Call the API; API key or OAuth 2.0 token; authorization required for insert, update, delete, and private data; Videos resource and insert method.",
    version: "YOUTUBE_DATA_API_V3_CURRENT_REFERENCE",
    access:
      "API_KEY_OR_OAUTH_2_REQUIRED; OAUTH_AUTHORIZATION_REQUIRED_FOR_MUTATING_OR_PRIVATE-DATA_OPERATIONS.",
    summary:
      "Google documents YouTube Data API resource methods, API-key/OAuth options, and authorization requirements for mutations and private data.",
  }),
  source({
    id: "033",
    platform: "YouTube Analytics API",
    title: "API Reference",
    url: "https://developers.google.com/youtube/analytics/reference",
    locator:
      "Sections: Report retrieval; reports.query; Authorization; yt-analytics.readonly and yt-analytics-monetary.readonly scopes; Footer: Last updated 2025-08-28 UTC.",
    version: "YOUTUBE_ANALYTICS_API_V2_CURRENT_REFERENCE",
    access:
      "OAUTH_2_WITH_REQUIRED_YT_ANALYTICS_SCOPE_AND_CHANNEL_OR_CONTENT_OWNER_AUTHORIZATION_REQUIRED.",
    summary:
      "Google documents Analytics API report retrieval with dimensions, metrics, filters, and OAuth scopes; audience reporting follows the selected authorized report scope and does not establish business causation.",
  }),
  source({
    id: "034",
    platform: "YouTube",
    title: "How Content ID works",
    url: "https://support.google.com/youtube/answer/2797370?hl=en",
    locator:
      "Sections: Copyright basics; copyright owners; Content ID; music and other copyrighted content; disputes and appeals links.",
    version: "YOUTUBE_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "PUBLIC_HELP_DOCUMENTATION; rights-holder tools and dispute workflows have separate eligibility and account requirements.",
    summary:
      "YouTube documents Content ID's handling of copyrighted material, including music; platform publication capability does not grant commercial use rights in third-party material.",
  }),
  source({
    id: "035",
    platform: "Google Ads / YouTube",
    title: "About content suitability",
    url: "https://support.google.com/google-ads/answer/12764663?hl=en",
    locator:
      "Sections: Inventory types; Content exclusions; Excluded content themes; Known limitations of content suitability settings; Content Suitability Coverage.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "ELIGIBLE_GOOGLE_ADS_ACCOUNT_ACCESS_REQUIRED; controls and inventory vary by campaign type, inventory, and policy.",
    summary:
      "Google documents content-suitability controls for ad inventory; settings are platform controls, not an assurance that every placement is brand-safe in every business context.",
  }),
  source({
    id: "036",
    platform: "Google Ads",
    title: "Set up enhanced conversions for web using the Google tag",
    url: "https://support.google.com/google-ads/answer/13258081?hl=en",
    locator:
      "Sections: Before you begin; Set up enhanced conversions using the Google tag; customer-data terms; Validate your implementation; April 2026 unified enhanced-conversions setting note; Google Analytics goal-import limitation.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "GOOGLE_ADS_CONVERSION_ACTION_AND_TAG_CONFIGURATION_ACCESS_REQUIRED; applicable customer-data terms, policy, consent, and implementation conditions apply.",
    summary:
      "Google documents Google-tag enhanced-conversions-for-web setup, validation, customer-data terms, the April 2026 combined setting, and that GA-imported goals are not supported for this setup.",
  }),
  source({
    id: "037",
    platform: "Google Ads / Google Tag Manager",
    title: "Configure Google Tag Manager for enhanced conversions for leads",
    url: "https://support.google.com/google-ads/answer/11347292?hl=en",
    locator:
      "Sections: Steps for setting up offline conversion imports using enhanced conversions for leads; Accept Customer data terms; Configure enhanced conversions for leads in Google Tag Manager; Set up a Conversion Linker tag; Specify a data source for leads conversions; Verify setup and publish container.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "GOOGLE_ADS_GOALS_AND_GTM_CONTAINER_PERMISSION_REQUIRED; manager-account cross-account tracking can require customer-data terms acceptance at the manager account.",
    summary:
      "Google documents enhanced-conversions-for-leads setup through GTM, terms acceptance, a conversion linker, data-source selection, verification, and the manager-account cross-account terms boundary.",
  }),
  source({
    id: "038",
    platform: "Google Ads",
    title: "About primary and secondary conversion actions",
    url: "https://support.google.com/google-ads/answer/11461796?hl=en",
    locator:
      "Sections: conversion actions are grouped into conversion goals; Primary actions; Secondary actions; account-default purchase-goal example; linked Google Analytics conversion note.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "GOOGLE_ADS_GOALS_CONFIGURATION_ACCESS_REQUIRED; conversion-action eligibility and goal configuration determine reporting and bidding behavior.",
    summary:
      "Google documents conversion goals and primary versus secondary conversion actions, including reporting and bidding distinctions and account-default-goal behavior.",
  }),
  source({
    id: "039",
    platform: "Google Ads",
    title: "About Customer Match",
    url: "https://support.google.com/google-ads/answer/6379332?hl=en",
    locator:
      "Sections: How it works; Customer Match availability; User choice and control; EU user consent policy for Customer Match upload partners; Recent updates; audience segments including custom, in-market, affinity, and remarketing renamed to your data; regional inventory limitation note.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "ELIGIBLE_GOOGLE_ADS_ACCOUNT_AND_FIRST_PARTY_DATA_PERMISSION_REQUIRED; customer-data policy, user-choice, consent, regional, membership, and inventory conditions apply.",
    summary:
      "Google documents Customer Match data-based audience mechanics, current terminology, consent and regional limits, and its distinct availability and eligibility conditions.",
  }),
  source({
    id: "040",
    platform: "Google Analytics 4",
    title: "Monitor events in DebugView",
    url: "https://support.google.com/analytics/answer/7201382?hl=en",
    locator:
      "Sections: DebugView displays events and user properties; Enable debug mode; Google tag (gtag.js); Google Tag Manager; Monitor the events in DebugView; consent-mode/privacy-controls visibility limitation.",
    version: "GOOGLE_ANALYTICS_4_CURRENT_UNVERSIONED_DOCUMENTATION",
    access:
      "GA4_PROPERTY_ACCESS_AND_DEBUG_MODE_REQUIRED; client-side privacy controls or denied Analytics consent can prevent events from appearing in DebugView.",
    summary:
      "Google documents GA4 DebugView, debug-mode configuration in Google tag/GTM, and visibility limits created by privacy controls and consent-mode cookie denial.",
  }),
  source({
    id: "041",
    platform: "Google Merchant Center",
    title: "Check product visibility and status in Merchant Center",
    url: "https://support.google.com/merchants/answer/12488713?hl=en",
    locator:
      "Sections: How visibility and status work; Under review, Processing, Approved, Limited, and Not approved statuses; Needs attention; policy and data-quality disapproval reasons; country and marketing-method eligibility note.",
    version: "GOOGLE_MERCHANT_CENTER_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "MERCHANT_CENTER_ACCOUNT_ACCESS_REQUIRED; Google-controlled approval status, product-data, policy, country, and marketing-method conditions apply.",
    summary:
      "Google documents Merchant Center product visibility and review statuses, disapproval causes, and the distinction between status/eligibility and actual display.",
  }),
  source({
    id: "042",
    platform: "Google Ads",
    title: "About ad formats available in different campaign types",
    url: "https://support.google.com/google-ads/answer/1722124?hl=en",
    locator:
      "Sections: Responsive ads; responsive search ads; responsive display ads; asset combinations; ad assets; image and video formats; campaign-type availability table.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "ELIGIBLE_GOOGLE_ADS_ACCOUNT_ACCESS_REQUIRED; creative asset, campaign-type, policy, and inventory requirements vary by format.",
    summary:
      "Google documents responsive-search/display formats, asset combinations, and campaign-format availability; combinations and inventory behavior are platform-defined rather than universal creative performance evidence.",
  }),
  source({
    id: "043",
    platform: "Google Ads",
    title: "Asset groups: Definition",
    url: "https://support.google.com/google-ads/answer/10729160?hl=en",
    locator:
      "Sections: Asset groups; Performance Max; asset-group assembly into applicable formats; Final URL expansion; dynamically generated headline, description, and additional assets; asset-group reporting links; text-customization former-name note.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "ELIGIBLE_PERFORMANCE_MAX_CAMPAIGN_AND_ACCOUNT_ACCESS_REQUIRED; asset, landing-page, final-URL, policy, and configuration conditions apply.",
    summary:
      "Google documents Performance Max asset groups, applicable-format assembly, Final URL expansion, dynamic additional assets, and the text-customization/automatically-created-assets naming relationship.",
  }),
  source({
    id: "044",
    platform: "Google Ads",
    title: "About conversion adjustments",
    url: "https://support.google.com/google-ads/answer/7686447?hl=en",
    locator:
      "Sections: When to use conversion adjustments; Restate; Retract; transaction ID and conversion action; adjustment windows; offline-upload flow; errors for conversions that cannot be found.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "GOOGLE_ADS_CONVERSION_CONFIGURATION_AND_QUALIFYING_TRANSACTION_IDENTIFIER_REQUIRED; adjustment eligibility, timing, and upload conditions apply.",
    summary:
      "Google documents restating or retracting previously reported conversions for returns, cancellations, or value changes, including transaction-ID, action-name, timing, and upload constraints.",
  }),
  source({
    id: "045",
    platform: "Google Ads",
    title: "Add keywords",
    url: "https://support.google.com/google-ads/answer/7476658?hl=en",
    locator:
      "Sections: Add keywords to Search campaigns; Add keywords to Display and Video campaigns; Choose match type for Search campaign keywords; broad, phrase, and exact formats; Edit or permanently remove negative keyword lists.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "GOOGLE_ADS_CAMPAIGN_OR_AD_GROUP_CONFIGURATION_ACCESS_REQUIRED; keyword and negative-keyword availability varies by campaign type and serving context.",
    summary:
      "Google documents keyword addition, Search broad/phrase/exact match formats, and negative-keyword-list management; configured terms do not guarantee serving, traffic, or conversion outcomes.",
  }),
  source({
    id: "046",
    platform: "Google Ads",
    title: "About Manual CPC bidding",
    url: "https://support.google.com/google-ads/answer/2464960?hl=en",
    locator:
      "Sections: How CPC bidding works; max. CPC; Max. CPC bidding options; ad-group default bids; individual keyword and placement bids; actual CPC boundary.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "ELIGIBLE_GOOGLE_ADS_ACCOUNT_ACCESS_REQUIRED; Manual CPC availability and bid adjustments depend on campaign configuration.",
    summary:
      "Google documents manual CPC maximum bids at ad-group, keyword, and placement levels and distinguishes maximum from actual CPC.",
  }),
  source({
    id: "047",
    platform: "Google Ads",
    title: "About Target impression share bidding",
    url: "https://support.google.com/google-ads/answer/9121108?hl=en",
    locator:
      "Sections: How it works; Settings > Placement; Settings > Bid limits; standard versus portfolio strategy; Search Network scope and bid-adjustment limitations.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "ELIGIBLE_GOOGLE_ADS_SEARCH_CAMPAIGN_AND_ACCOUNT_ACCESS_REQUIRED; strategy availability, bid limit, and inventory conditions apply.",
    summary:
      "Google documents Target impression share placement choices, its maximum-CPC cap, standard/portfolio availability, and Search-Network scope.",
  }),
  source({
    id: "048",
    platform: "Google Ads",
    title: "About average daily budgets",
    url: "https://support.google.com/google-ads/answer/6385083?hl=en",
    locator:
      "Sections: average daily budget; campaign-spend variation; daily and monthly spending limits; How to decide on an average daily budget; shared budgets.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "GOOGLE_ADS_CAMPAIGN_OR_SHARED_BUDGET_CONFIGURATION_ACCESS_REQUIRED; campaign type and billing conditions govern spending limits.",
    summary:
      "Google documents average daily budgets, variable day-level spend within documented limits, monthly limits, and shared-budget availability.",
  }),
  source({
    id: "049",
    platform: "Google Ads",
    title: "Link shared budgets to portfolio bid strategies",
    url: "https://support.google.com/google-ads/answer/11239164?hl=en",
    locator:
      "Sections: How it works; shared budget as one average daily budget for a portfolio; create or edit a portfolio shared budget; campaign add/remove behavior; Budget status.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "GOOGLE_ADS_SHARED_LIBRARY_AND_ELIGIBLE_PORTFOLIO_BID_STRATEGY_ACCESS_REQUIRED; campaign and account eligibility conditions apply.",
    summary:
      "Google documents a shared budget as one average daily budget attached to a portfolio bid strategy and describes membership-update behavior.",
  }),
  source({
    id: "050",
    platform: "Google Ads",
    title: "Duration of the learning period for campaigns and what affects it",
    url: "https://support.google.com/google-ads/answer/13020501?hl=en",
    locator:
      "Sections: Learning status; Where to check campaign learning; What affects duration; conversion volume; conversion cycles; strategy type; up to 3 weeks or 1-2 conversion cycles note.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "ELIGIBLE_GOOGLE_ADS_AUTOMATED_BID_STRATEGY_AND_REPORTING_ACCESS_REQUIRED; learning duration is configuration- and data-dependent.",
    summary:
      "Google documents learning-status causes and data/cycle factors, including that timing varies and is not applicable to Manual CPC.",
  }),
  source({
    id: "051",
    platform: "Google Ads",
    title: "About phone call conversion tracking",
    url: "https://support.google.com/google-ads/answer/6100664?hl=en",
    locator:
      "Sections: Types of phone call conversions you can track; calls from ads; calls to a phone number on a website; mobile-site number clicks; call-ad/asset clicks; import call conversions; forwarding-number and consent conditions.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "GOOGLE_ADS_CONVERSION_CONFIGURATION_AND_CALL_REPORTING_ACCESS_REQUIRED; forwarding-number country availability, tagging, consent, and minimum-duration conditions apply.",
    summary:
      "Google documents distinct phone-call conversion methods, including call-duration, click, website, and CRM-import variants with different measurement boundaries.",
  }),
  source({
    id: "052",
    platform: "Google Ads",
    title: "About mobile app conversion tracking",
    url: "https://support.google.com/google-ads/answer/6100665?hl=en",
    locator:
      "Sections: Benefits of mobile app conversion tracking; Track app installs and first open; Track in-app actions; Android Google Play automatic conversions; iOS and Android reporting conditions.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "GOOGLE_ADS_APP_CAMPAIGN_AND_SUPPORTED_APP_ANALYTICS_OR_STORE_CONFIGURATION_REQUIRED; platform, provider, and consent conditions apply.",
    summary:
      "Google documents app-install, first-open, and in-app-action conversion tracking with Android/iOS and provider-specific conditions.",
  }),
  source({
    id: "053",
    platform: "Google Ads",
    title: "About store visit conversions",
    url: "https://support.google.com/google-ads/answer/6100636?hl=en",
    locator:
      "Sections: How it works; eligibility; privacy thresholds; location assets and Business Profile verification; modeled and aggregated reporting; network-specific availability; Diagnostics page.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "ELIGIBLE_GOOGLE_ADS_ACCOUNT_WITH_LOCATION_ASSETS_AND_SUFFICIENT_PRIVACY_THRESHOLD_DATA_REQUIRED; country and network availability apply.",
    summary:
      "Google documents store-visit reporting as eligibility-gated, modeled and aggregated measurement with location, privacy-threshold, and diagnostics conditions.",
  }),
  source({
    id: "054",
    platform: "Google Ads",
    title: "About cross-account conversion tracking",
    url: "https://support.google.com/google-ads/answer/3030657?hl=en",
    locator:
      "Sections: How it works; create a cross-account conversion action; choose manager-linked accounts; conversion-account exclusivity; tag-transition and conversion-window conditions.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "GOOGLE_ADS_MANAGER_ACCOUNT_WITH_LINKED_CLIENT_ACCOUNTS_AND_CONVERSION_CONFIGURATION_PERMISSION_REQUIRED.",
    summary:
      "Google documents manager-account cross-account conversion actions, sharing to linked accounts, and the account-specific versus cross-account exclusivity boundary.",
  }),
  source({
    id: "055",
    platform: "Google Ads",
    title: "About the search terms report",
    url: "https://support.google.com/google-ads/answer/2472708?hl=en",
    locator:
      "Sections: View your search terms report; Understanding your search terms data; Keyword column; Match type column; report scope and search-partner note.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "GOOGLE_ADS_REPORTING_ACCESS_REQUIRED; privacy thresholds, date range, network, and report-surface conditions affect visible search-term data.",
    summary:
      "Google documents the search-terms report, including keyword/match-type fields and the distinction between triggered searches and configured keywords.",
  }),
  source({
    id: "056",
    platform: "Google Ads",
    title: "About optimized targeting",
    url: "https://support.google.com/google-ads/answer/10537509?hl=en",
    locator:
      "Sections: How it works; difference between audience expansion and optimized targeting; compatible campaign types; targeting signals; ads may serve beyond signals; reporting row for expansion and optimized targeting.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "ELIGIBLE_DISPLAY_VIDEO_OR_DEMAND_GEN_CONFIGURATION_REQUIRED; availability, signals, exclusions, and campaign settings apply.",
    summary:
      "Google documents optimized targeting as distinct from similar-segment audience expansion and warns that serving can extend beyond selected signals under applicable settings.",
  }),
  source({
    id: "057",
    platform: "Google Ads",
    title: "Target ads to geographic locations",
    url: "https://support.google.com/google-ads/answer/1722043?hl=en",
    locator:
      "Sections: location targeting signals; countries, areas, radius, and location groups; target and exclude locations; precision/best-effort limitation; small-target limitation.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "GOOGLE_ADS_CAMPAIGN_TARGETING_CONFIGURATION_ACCESS_REQUIRED; campaign type, location, language, and signal conditions apply.",
    summary:
      "Google documents selectable geographic targets and exclusions while stating location matching uses signals and is not guaranteed perfectly accurate.",
  }),
  source({
    id: "058",
    platform: "Google Ads",
    title: "About demographic targeting",
    url: "https://support.google.com/google-ads/answer/2580383?hl=en",
    locator:
      "Sections: Demographic targeting options; age, gender, parental status, household income; estimates and publisher/profile information; targeting, exclusions, and bid customization.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "GOOGLE_ADS_ELIGIBLE_CAMPAIGN_AUDIENCE_CONFIGURATION_ACCESS_REQUIRED; geographic and campaign-type availability conditions apply.",
    summary:
      "Google documents demographic segments as estimated or publisher/profile-based targeting inputs with separate targeting and exclusion behavior.",
  }),
  source({
    id: "059",
    platform: "Google Ads",
    title: "About placement targeting",
    url: "https://support.google.com/adwords/answer/2470108?hl=en",
    locator:
      "Sections: placements on YouTube and Display Network; Benefits; How it works; manual placement selection; content-targeting combination behavior; Video and Display availability.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "ELIGIBLE_VIDEO_OR_DISPLAY_CAMPAIGN_CONTENT_TARGETING_ACCESS_REQUIRED; inventory, campaign, and policy conditions apply.",
    summary:
      "Google documents manual placement selection for eligible YouTube/Display inventory and the broader-match behavior when content-targeting methods are combined.",
  }),
  source({
    id: "060",
    platform: "Google Ads",
    title: "About assets",
    url: "https://support.google.com/google-ads/answer/7331111?hl=en",
    locator:
      "Sections: How they work; additional assets; Sitelink assets; Callout assets; Structured snippet assets; manual versus automated assets; campaign/ad-group/account levels.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "GOOGLE_ADS_ELIGIBLE_CAMPAIGN_ASSET_CONFIGURATION_ACCESS_REQUIRED; format, policy, account-level, and serving conditions apply.",
    summary:
      "Google documents individual asset types, including sitelinks, callouts, and structured snippets, and distinguishes manual setup from automated asset addition.",
  }),
  source({
    id: "061",
    platform: "Google Ads",
    title: "About asset-level metrics",
    url: "https://support.google.com/google-ads/answer/16259414?hl=en",
    locator:
      "Sections: Current availability; Important considerations; Non-Summable Metrics; Directional Ratios; campaign/asset-group evaluation recommendation.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "ELIGIBLE_GOOGLE_ADS_CAMPAIGN_AND_ASSET_REPORTING_ACCESS_REQUIRED; reported metrics vary by campaign type and report availability.",
    summary:
      "Google documents that asset-level instances make impressions/clicks/cost non-summable and ratios directional, not isolated asset performance proof.",
  }),
  source({
    id: "062",
    platform: "Google Ads",
    title: "About text customization in Search campaigns",
    url: "https://support.google.com/google-ads/answer/11259373?hl=en",
    locator:
      "Sections: former automatically created assets name; AI Max opt-in; How text customization works; review generated assets in asset details report; September 2026 upgrade note.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "ELIGIBLE_GOOGLE_ADS_SEARCH_CAMPAIGN_WITH_AI_MAX_CONFIGURATION_ACCESS_REQUIRED; opt-in, policy, landing-page, and current rollout conditions apply.",
    summary:
      "Google documents Search text customization's former automatic-asset name, AI Max opt-in, generated-asset review surface, and current upgrade notice.",
  }),
  source({
    id: "063",
    platform: "Google Ads",
    title: "Create A/B experiments for Demand Gen campaigns",
    url: "https://support.google.com/google-ads/answer/13719071?hl=en",
    locator:
      "Sections: Before you begin; Features unique to Demand Gen A/B experiments; 2 to 10 experiment arms; Traffic split; primary success metric; evaluate experiment results; budget-change limitation.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "ELIGIBLE_DEMAND_GEN_CAMPAIGN_AND_EXPERIMENT_CONFIGURATION_ACCESS_REQUIRED; matching campaign, inventory, budget, metric, and account conditions apply.",
    summary:
      "Google documents Demand Gen A/B experiment arms, traffic split, primary success metric, testable variables, and its documented budget-sync limitation.",
  }),
  source({
    id: "064",
    platform: "Google Ads API",
    title: "Mutating Resources",
    url: "https://developers.google.com/google-ads/api/docs/mutating/overview",
    locator:
      "Sections: resource-specific services; CampaignService.MutateCampaigns; GoogleAdsService.Mutate; grouped actions; temporary resource names; cross-account mutation limitation; Footer: Last updated 2026-08-19 UTC.",
    version: "GOOGLE_ADS_API_V25_CURRENT_ROLLING_DOCUMENTATION",
    access:
      "AUTHORIZED_GOOGLE_ADS_API_CALL_WITH_DEVELOPER_TOKEN_AND_OAUTH_SCOPE_REQUIRED; account ownership and manager relationship constrain mutations.",
    summary:
      "Google documents resource-specific and grouped mutation paths, including campaign mutation, temporary names, and the manager-only cross-account boundary.",
  }),
  source({
    id: "065",
    platform: "Google Ads API",
    title: "Resource Service Mutates",
    url: "https://developers.google.com/google-ads/api/docs/mutating/service-mutates",
    locator:
      "Sections: Mutate Endpoints; create a Campaign object; CampaignOperation; CampaignService.MutateCampaigns; create, update, remove operations; no cross-referencing in resource-service requests; Footer: Last updated 2026-08-19 UTC.",
    version: "GOOGLE_ADS_API_V25_CURRENT_ROLLING_DOCUMENTATION",
    access:
      "AUTHORIZED_GOOGLE_ADS_API_CALL_WITH_DEVELOPER_TOKEN_AND_OAUTH_SCOPE_REQUIRED; resource and account permissions govern every mutation.",
    summary:
      "Google documents resource-specific campaign mutations and their create/update/remove operations, with independent-operation limitations.",
  }),
  source({
    id: "066",
    platform: "Google Analytics 4",
    title: "[GA4] Get started with Explorations",
    url: "https://support.google.com/analytics/answer/7579450?hl=en",
    locator:
      "Sections: How Explorations works; techniques; Variables; Tab Settings; dimensions, metrics, and segments; share/export; Limits of Explorations; sampling and data thresholds.",
    version: "GOOGLE_ANALYTICS_4_CURRENT_UNVERSIONED_DOCUMENTATION",
    access:
      "GA4_PROPERTY_ACCESS_REQUIRED; analyst/viewer role, property data retention, sampling, thresholding, and export conditions apply.",
    summary:
      "Google documents GA4 Explorations techniques, variables, filters, sharing/export, retention, sampling, and privacy-threshold constraints.",
  }),
  source({
    id: "067",
    platform: "Google Analytics 4",
    title: "[GA4] Identify unwanted referrals",
    url: "https://support.google.com/analytics/answer/10327750?hl=en",
    locator:
      "Sections: referrals; automatic self-referral detection; Configure unwanted referrals; conditions; ignore_referrer parameter; 50-referral maximum; property Editor requirement.",
    version: "GOOGLE_ANALYTICS_4_CURRENT_UNVERSIONED_DOCUMENTATION",
    access:
      "GA4_PROPERTY_EDITOR_OR_HIGHER_AND_WEB_DATA_STREAM_CONFIGURATION_ACCESS_REQUIRED; configuration applies prospectively under documented data-stream conditions.",
    summary:
      "Google documents unwanted-referral conditions, automatic self-referral treatment, ignore_referrer behavior, and configuration limits.",
  }),
  source({
    id: "068",
    platform: "Google Search",
    title: "Mobile site and mobile-first indexing best practices",
    url: "https://developers.google.com/search/docs/crawling-indexing/mobile/mobile-sites-mobile-first-indexing",
    locator:
      "Sections: mobile-first indexing; smartphone Googlebot; Create a mobile-friendly site; mobile and desktop content parity; mobile robots meta boundary.",
    version: "GOOGLE_SEARCH_CENTRAL_CURRENT_DOCUMENTATION",
    access:
      "PUBLIC_DOCUMENTATION; crawl, render, and index outcomes remain Google-controlled and site-implementation-dependent.",
    summary:
      "Google documents smartphone-agent mobile-first indexing and warns that divergent mobile robots directives or content can affect crawling and indexing.",
  }),
  source({
    id: "069",
    platform: "Google Search",
    title: "Share your product data with Google",
    url: "https://developers.google.com/search/docs/specialty/ecommerce/share-your-product-data-with-google",
    locator:
      "Sections: Add product structured data to web pages; Upload data to Google Merchant Center; how Google uses structured data and Merchant Center data; product rich results; Shopping-tab participation boundary; update-delay conflicts.",
    version: "GOOGLE_SEARCH_CENTRAL_CURRENT_DOCUMENTATION",
    access:
      "PUBLIC_DOCUMENTATION; Merchant Center account, feed, policy, country, and product conditions apply where Merchant surfaces are used.",
    summary:
      "Google distinguishes page Product structured data from Merchant Center feeds and states their distinct uses across Search and Shopping surfaces.",
  }),
  source({
    id: "070",
    platform: "Google Search",
    title: "Spam policies for Google web search",
    url: "https://developers.google.com/search/docs/essentials/spam-policies",
    locator:
      "Sections: What is spam?; policy eligibility; automated systems and human review; manual action; policy-violation visibility consequences; SpamBrain and policy sections.",
    version: "GOOGLE_SEARCH_CENTRAL_CURRENT_DOCUMENTATION",
    access:
      "PUBLIC_POLICY_DOCUMENTATION; enforcement and visibility outcomes remain Google-controlled and policy-specific.",
    summary:
      "Google documents Search spam policies, automated and human enforcement, manual-action linkage, and possible ranking/visibility consequences.",
  }),
  source({
    id: "071",
    platform: "Google Merchant Center",
    title: "Local inventory data specification",
    url: "https://support.google.com/merchants/answer/14819809?hl=en",
    locator:
      "Sections: Basic inventory data; Store pickup data; Local delivery; availability attribute; required local-inventory attributes; store-specific pickup information; serving limitation for missing required attributes.",
    version: "GOOGLE_MERCHANT_CENTER_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "MERCHANT_CENTER_ACCOUNT_WITH_ELIGIBLE_LOCAL_INVENTORY_PROGRAM_AND_DATA_SOURCE_ACCESS_REQUIRED; country, policy, and program conditions apply.",
    summary:
      "Google documents local inventory data, availability values, store pickup attributes, and the consequence of omitted required local attributes.",
  }),
  source({
    id: "072",
    platform: "Google Merchant Center",
    title: "Pickup",
    url: "https://support.google.com/merchants/answer/16761172?hl=en",
    locator:
      "Sections: Opt into pickup; How pickup works; Local inventory ads and Free local listings add-ons; product-page experience; pickup SLA; in-stock primary-data eligibility boundary.",
    version: "GOOGLE_MERCHANT_CENTER_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "MERCHANT_CENTER_ACCOUNT_WITH_LOCAL_INVENTORY_OR_FREE_LOCAL_LISTINGS_ADD_ON_AND_ELIGIBLE_PRODUCT_PAGE_REQUIRED; country and fulfillment conditions apply.",
    summary:
      "Google documents pickup onboarding, local-program add-ons, pickup SLA generation, and the online availability/fulfillment boundary.",
  }),
  source({
    id: "073",
    platform: "YouTube Analytics API",
    title: "Dimensions",
    url: "https://developers.google.com/youtube/analytics/dimensions",
    locator:
      "Sections: reports.query dimensions; Core dimensions; demographic dimensions; ageGroup; gender; channel versus content-owner report availability; filter and deprecation notes.",
    version: "YOUTUBE_ANALYTICS_API_V2_CURRENT_REFERENCE",
    access:
      "OAUTH_2_WITH_YOUTUBE_ANALYTICS_SCOPE_AND_CHANNEL_OR_CONTENT_OWNER_AUTHORIZATION_REQUIRED; report availability, privacy, and dimensions/filters constrain output.",
    summary:
      "Google documents YouTube Analytics reports.query dimensions, including demographic audience dimensions, authorized report scopes, and deprecation caveats.",
  }),
  source({
    id: "074",
    platform: "Google Ads",
    title: "Editorial",
    url: "https://support.google.com/adspolicy/answer/6021546?hl=en",
    locator:
      "Sections: editorial standards for ads, assets, and destinations; Business name requirements; Image quality; Misuse of ad features; Style and spelling; Video quality; enforcement warning note.",
    version: "GOOGLE_ADS_CURRENT_ADVERTISING_POLICY",
    access:
      "PUBLIC_POLICY_DOCUMENTATION; policy enforcement, account status, format, jurisdiction, and eligibility conditions apply.",
    summary:
      "Google documents editorial requirements for ads, assets, destinations, image/video quality, and misuse of ad features, with policy-enforcement boundaries.",
  }),
  source({
    id: "075",
    platform: "Google Ads",
    title: "Google Display Ads campaigns have a new home in Demand Gen",
    url: "https://support.google.com/google-ads/answer/17051545?hl=en",
    locator:
      "Sections: Google Display Network in Demand Gen; Key dates; migration tool; new-Display-campaign creation change; automatic migration; existing campaign edit availability.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "ELIGIBLE_GOOGLE_ADS_ACCOUNT_ACCESS_REQUIRED; phased rollout, account eligibility, and migration timing apply.",
    summary:
      "Google documents the current phased migration of eligible Display campaigns into Google Display Network on Demand Gen and distinguishes existing from new campaign behavior.",
  }),
  source({
    id: "076",
    platform: "Google Ads",
    title: "About Target ROAS bidding",
    url: "https://support.google.com/google-ads/answer/6268637?hl=en",
    locator:
      "Sections: How it works; conversion tracking and reported conversion values; target setting; budget-limited campaign change note; Troubleshooting > target and conversion-cycle guidance.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "ELIGIBLE_GOOGLE_ADS_ACCOUNT_WITH_CONVERSION_TRACKING_AND_REPORTED_CONVERSION_VALUES_REQUIRED; campaign-type and bidding eligibility apply.",
    summary:
      "Google documents Target ROAS as a value-based bid strategy using reported conversion values, target configuration, and current budget-limited behavior notes.",
  }),
  source({
    id: "077",
    platform: "Google Ads",
    title: "About Maximize conversions bidding",
    url: "https://support.google.com/google-ads/answer/7381968?hl=en",
    locator:
      "Sections: About Maximize conversions bidding; How it works; conversion tracking prerequisites; target-CPA labeling change note; bid-strategy limitations and incompatible columns.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "ELIGIBLE_GOOGLE_ADS_ACCOUNT_WITH_CONVERSION_TRACKING_REQUIRED; campaign type, budget, and account eligibility constrain availability.",
    summary:
      "Google documents Maximize conversions as automated bidding within a budget, with conversion-tracking requirements and current Target CPA naming transition.",
  }),
  source({
    id: "078",
    platform: "Google Ads",
    title: "About Maximize conversion value bidding",
    url: "https://support.google.com/google-ads/answer/7684216?hl=en",
    locator:
      "Sections: Before you begin; How it works; Eligibility for Demand Gen campaigns; Maximize conversions versus Maximize conversion value; Bid adjustments and Maximize conversion value; June 2026 label change note.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "ELIGIBLE_GOOGLE_ADS_ACCOUNT_WITH_TRANSACTION_SPECIFIC_CONVERSION_VALUES_REQUIRED; supported campaign and Demand Gen conversion-volume requirements apply.",
    summary:
      "Google documents Maximize conversion value as value-based automated bidding with conversion-value prerequisites, campaign eligibility, and bid-adjustment limits.",
  }),
  source({
    id: "079",
    platform: "Google Ads",
    title: "About Maximize clicks bidding",
    url: "https://support.google.com/google-ads/answer/6268626?hl=en",
    locator:
      "Sections: How it works; Maximum CPC bid limit; standard versus portfolio use; Demand Gen limitation for portfolio bidding and maximum CPC bid limits.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "ELIGIBLE_GOOGLE_ADS_ACCOUNT_AND_SUPPORTED_CAMPAIGN_TYPE_REQUIRED; Demand Gen has the documented portfolio and CPC-limit exclusions.",
    summary:
      "Google documents Maximize clicks as automated CPC bidding within budget, including portfolio and maximum-CPC settings plus a Demand Gen limitation.",
  }),
  source({
    id: "080",
    platform: "Google Ads",
    title: "About audience segments",
    url: "https://support.google.com/google-ads/answer/2497941?hl=en",
    locator:
      "Sections: Custom segments; Your data segments (formerly known as remarketing); Detailed demographics; in-market and affinity segment references; campaign-type support and Target frequency limitation notes.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "ELIGIBLE_GOOGLE_ADS_ACCOUNT_AND_SUPPORTED_CAMPAIGN_TYPE_REQUIRED; audience availability, data use, consent, policy, region, and inventory conditions apply.",
    summary:
      "Google documents custom, your-data, detailed-demographic, affinity, and in-market audience segment mechanics and records applicable campaign-type limitations.",
  }),
  source({
    id: "081",
    platform: "Google Ads",
    title: "Show local search ads on Google Maps",
    url: "https://support.google.com/google-ads/answer/7040605?hl=en",
    locator:
      "Sections: Local campaigns may show Promoted pins, Map search ads, or Map suggest ads; Google Maps serving surfaces for Performance Max, Demand Gen, Smart Search, and Search with Location Assets.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access: "ELIGIBLE_GOOGLE_ADS_ACCOUNT_WITH_LOCATION_ASSETS_AND_SUPPORTED_CAMPAIGN_REQUIRED.",
    summary:
      "Google documents legacy Local campaign Maps ad formats and the current campaign types that can serve on Google Maps.",
  }),
  source({
    id: "082",
    platform: "Google Ads",
    title: "About account-default conversion goals",
    url: "https://support.google.com/google-ads/answer/4677036?hl=en",
    locator:
      "Sections: Benefits; How account-default goals work; primary conversion actions; account-default exception for campaign-specific goals.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access: "GOOGLE_ADS_GOALS_CONFIGURATION_ACCESS_REQUIRED.",
    summary:
      "Google documents account-default conversion goals as primary actions used for reporting and bidding except where campaign-specific goals apply.",
  }),
  source({
    id: "083",
    platform: "Google Ads",
    title: "About campaign-specific conversion goals",
    url: "https://support.google.com/google-ads/answer/9143218?hl=en",
    locator:
      "Sections: How it works; standard goals; custom goals; override account-default goals; instructions.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access: "GOOGLE_ADS_CAMPAIGN_SETTINGS_AND_GOALS_CONFIGURATION_ACCESS_REQUIRED.",
    summary:
      "Google documents campaign-specific goals as a campaign-level override for reporting and bidding goal selection.",
  }),
  source({
    id: "084",
    platform: "Google Ads",
    title: "About certainty of lift",
    url: "https://support.google.com/google-ads/answer/14744837?hl=en",
    locator:
      "Sections: How it works; Understand levels of certainty; How to interpret certainty of lift; 1 minus p-value; confidence interval.",
    version: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "ELIGIBLE_BRAND_LIFT_SEARCH_LIFT_OR_USER_BASED_CONVERSION_LIFT_ACCOUNT_REQUIRED; lift-study availability and methodology apply.",
    summary:
      "Google documents certainty of lift and confidence intervals for named lift studies, not a universal campaign-experiment or profitability conclusion.",
  }),
  source({
    id: "085",
    platform: "Google Ads API",
    title: "Metrics",
    url: "https://developers.google.com/google-ads/api/reference/rpc/v25/Metrics",
    locator:
      "Fields: `clicks` (The number of clicks); `all_conversions` (all conversions regardless of include_in_conversions_metric); `conversions` (only conversion actions with include_in_conversions_metric set to true); Footer: Last updated 2026-08-17 UTC.",
    version: "GOOGLE_ADS_API_V25_CURRENT_METRICS_REFERENCE",
    access:
      "PUBLIC_REFERENCE_DOCUMENTATION; querying metrics requires a valid Google Ads API developer token, authorized Google identity, and permitted customer-account access.",
    summary:
      "Google Ads API v25 defines clicks as a platform reporting metric and distinguishes the configured conversions metric from all_conversions; neither definition identifies an account's business event or reconciled outcome.",
  }),
  source({
    id: "086",
    platform: "Google Search Console",
    title: "What are impressions, position, and clicks?",
    url: "https://support.google.com/webmasters/answer/7042828?hl=en",
    locator:
      "Sections: What is a click?; click to a page outside Google Search, Discover, or News; repeated same-link and different-link counting; What URL is data assigned to?; canonical-URL assignment for click data.",
    version: "GOOGLE_SEARCH_CONSOLE_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access: "VERIFIED_SEARCH_CONSOLE_PROPERTY_ACCESS_REQUIRED_TO_VIEW_PROPERTY_REPORTS.",
    summary:
      "Google defines Search Console clicks as interactions from Google results to site content under result-type-specific rules and assigns data using canonical-URL logic; this reporting metric is distinct from ad clicks and owned-site visits.",
  }),
  source({
    id: "087",
    platform: "YouTube Ads",
    title: "About YouTube ads and view metrics",
    url: "https://support.google.com/google-ads/answer/2375431?hl=en",
    locator:
      "Heading: About YouTube ads and view metrics; notice: Views renamed TrueView views as of October 2025; section Understanding fundamental video metrics > TrueView views; format-specific counting bullets for skippable in-stream, in-feed, and YouTube Shorts; note that bumper and non-skippable in-stream do not count TrueView views.",
    version: "GOOGLE_ADS_YOUTUBE_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
    access:
      "PUBLIC_HELP_DOCUMENTATION; Google Ads reporting requires an eligible Google Ads account and format-specific campaign eligibility.",
    summary:
      "Google defines TrueView views using format-specific viewing or interaction conditions and states that some formats do not increment the metric; it remains a platform-defined view metric rather than a business outcome.",
  }),
];

const crossPackReferences = [
  {
    reference_id: "MC-A1-XPK-001",
    subpack: "A1",
    referenced_subpack: "A0",
    referenced_file: "sources.jsonl",
    referenced_id: "MC-A0-SRC-001",
    referenced_version_id: "MC-A0-SRC-001:2026-08-22",
    reference_kind: "REUSED_OFFICIAL_SOURCE_VERSION",
    use: "Google Ads enhanced-conversions-for-web mechanics and transaction-ID deduplication boundary; not duplicated in A1.",
  },
  {
    reference_id: "MC-A1-XPK-002",
    subpack: "A1",
    referenced_subpack: "A0",
    referenced_file: "sources.jsonl",
    referenced_id: "MC-A0-SRC-002",
    referenced_version_id: "MC-A0-SRC-002:2026-08-22",
    reference_kind: "REUSED_OFFICIAL_SOURCE_VERSION",
    use: "GA4 Measurement Protocol validation and debug limitation evidence; not duplicated in A1.",
  },
  {
    reference_id: "MC-A1-XPK-003",
    subpack: "A1",
    referenced_subpack: "A0",
    referenced_file: "sources.jsonl",
    referenced_id: "MC-A0-SRC-004",
    referenced_version_id: "MC-A0-SRC-004:2026-08-22",
    reference_kind: "REUSED_OFFICIAL_SOURCE_VERSION",
    use: "GA4 attribution reporting-credit boundary; not duplicated in A1.",
  },
  {
    reference_id: "MC-A1-XPK-004",
    subpack: "A1",
    referenced_subpack: "A0",
    referenced_file: "sources.jsonl",
    referenced_id: "MC-A0-SRC-009",
    referenced_version_id: "MC-A0-SRC-009:2026-08-22",
    reference_kind: "REUSED_OFFICIAL_SOURCE_VERSION",
    use: "Google Ads API offline-conversion upload and developer-token eligibility limitation; not duplicated in A1.",
  },
  ...[
    "CLICK",
    "VIEW",
    "PURCHASE",
    "OFFLINE_CONVERSION",
    "LEAD",
    "QUALIFIED_LEAD",
    "LANDING_PAGE_VISIT",
    "CONTRIBUTION_MARGIN",
  ].map((suffix, index) => ({
    reference_id: `MC-A1-XPK-${String(index + 5).padStart(3, "0")}`,
    subpack: "A1",
    referenced_subpack: "A0",
    referenced_file: "canonical_events.jsonl",
    referenced_id: `MC-A0-EVT-${suffix}`,
    referenced_version_id: null,
    reference_kind: "STABLE_CANONICAL_EVENT_ID",
    use: "A1 platform mapping only; no platform metric is silently merged with this business vocabulary.",
  })),
  {
    reference_id: "MC-A1-XPK-013",
    subpack: "A1",
    referenced_subpack: "A0",
    referenced_file: "attribution_terms.jsonl",
    referenced_id: "MC-A0-ATT-ANALYTICS_ATTRIBUTION",
    referenced_version_id: null,
    reference_kind: "STABLE_CANONICAL_ATTRIBUTION_ID",
    use: "A1 GA4 attribution-credit mapping only; attribution is a typed reporting concept, not an event target.",
  },
];

const claimDefinitions = [
  [
    "001",
    "MC-A1-SRC-001",
    "Google Ads documents campaign types with product-specific inventory and objective context, including Search, Display, Performance Max, Shopping, and Video.",
    "CAMPAIGN_TYPE_MECHANICS",
    true,
    "Campaign-type availability and delivery are account-, eligibility-, inventory-, and policy-dependent.",
  ],
  [
    "002",
    "MC-A1-SRC-002",
    "Google Ads campaign setup documents objective, campaign type, budget/bidding, assets, and targeting as distinct configuration choices.",
    "CAMPAIGN_CONFIGURATION_MECHANICS",
    false,
    "Documented setup fields are not a recommendation or outcome forecast.",
  ],
  [
    "003",
    "MC-A1-SRC-003",
    "Google Ads documents experiments that split configured traffic or budget between an original campaign and an experiment for comparison over a specified period.",
    "EXPERIMENT_MECHANICS",
    true,
    "A platform experiment result is not universal profitability or causal proof outside its documented design.",
  ],
  [
    "004",
    "MC-A1-SRC-004",
    "Google Ads documents consent-mode modeled conversions as reporting values subject to implementation and eligibility conditions.",
    "MODELED_CONVERSION_MECHANICS",
    true,
    "Modeled conversions are not interchangeable with observed conversions or incrementality.",
  ],
  [
    "005",
    "MC-A1-SRC-005",
    "Google Ads API calls require a developer token and authorized Google identity and account configuration; token access level constrains permitted environments and call volume.",
    "API_ACCESS_MECHANICS",
    true,
    "Possessing a token or service account does not grant customer-account authorization.",
  ],
  [
    "006",
    "MC-A1-SRC-006",
    "Google Ads API access follows direct or inherited Google Ads roles and uses login-customer-id to resolve manager-account request context.",
    "API_ACCOUNT_ACCESS_MECHANICS",
    true,
    "Account scope must be checked per request; credentials do not override role restrictions.",
  ],
  [
    "007",
    "MC-A1-SRC-007",
    "Google Ads Query Language queries selected resources and fields through Search or SearchStream under the active API version and account access.",
    "REPORTING_QUERY_MECHANICS",
    false,
    "GAQL fields and platform reports must not be merged with differently defined GA4 or business metrics.",
  ],
  [
    "008",
    "MC-A1-SRC-008",
    "Google Ads API BatchJobService runs operations asynchronously with partial failure enabled, so successful operations are not rolled back when others fail.",
    "BATCH_OPERATION_MECHANICS",
    true,
    "Batch submission requires idempotency, result inspection, and rollback planning outside the API's partial-failure behavior.",
  ],
  [
    "009",
    "MC-A1-SRC-009",
    "Google Ads API quota and rate limits are governed by developer-token access, request type, and product limits.",
    "API_QUOTA_MECHANICS",
    false,
    "Retry logic must follow current quota and error guidance rather than assume unlimited throughput.",
  ],
  [
    "010",
    "MC-A1-SRC-010",
    "Google Ads API documents v25 as released on 2026-07-22 and records a version timetable whose tentative sunset dates can change.",
    "API_VERSION_LIFECYCLE",
    true,
    "A deployment must recheck current sunset status before a consequential API release.",
  ],
  [
    "011",
    "MC-A1-SRC-011",
    "Google Ads API ChangeEvent queries require a date range within the past 30 days and a LIMIT no greater than 10,000 rows.",
    "CHANGE_AUDIT_MECHANICS",
    true,
    "ChangeEvent does not necessarily reproduce every web UI Change History entry.",
  ],
  [
    "012",
    "MC-A0-SRC-009",
    "The current Google Ads API offline-conversions guide documents a post-2026-06-15 developer-token eligibility limitation for UploadClickConversion and directs affected integrations to Data Manager API.",
    "OFFLINE_CONVERSION_ACCESS_LIMIT",
    true,
    "Legacy upload guidance or a different token's history is insufficient evidence of current availability.",
  ],
  [
    "013",
    "MC-A1-SRC-012",
    "GA4 distinguishes automatically collected, enhanced measurement, recommended, and custom events.",
    "GA4_EVENT_MECHANICS",
    false,
    "An event name or collection mode is not a business-outcome or metric-equivalence claim.",
  ],
  [
    "014",
    "MC-A1-SRC-013",
    "GA4 ecommerce documentation defines purchase/refund event data and item-array parameters for collection.",
    "GA4_ECOMMERCE_MECHANICS",
    true,
    "Collected ecommerce payloads need reconciliation with the business accounting rule before revenue or margin use.",
  ],
  [
    "015",
    "MC-A1-SRC-014",
    "GA4 key events are configured events and the key-event designation is a reporting status.",
    "GA4_KEY_EVENT_MECHANICS",
    true,
    "A key event is not automatically a purchase, activation, qualified lead, or incrementality result.",
  ],
  [
    "016",
    "MC-A1-SRC-015",
    "GA4 user properties describe attributes of user groups for Analytics reporting and audiences.",
    "GA4_USER_PROPERTY_MECHANICS",
    true,
    "User properties require applicable consent and policy checks and must not contain prohibited data.",
  ],
  [
    "017",
    "MC-A1-SRC-016",
    "GA4 cross-domain measurement uses configured domains and linker parameters, and Google documents redirect and script-conflict failure modes.",
    "GA4_CROSS_DOMAIN_MECHANICS",
    true,
    "Cross-domain configuration is not a license to join identities without consent or to merge different measurement systems.",
  ],
  [
    "018",
    "MC-A1-SRC-017",
    "GA4 documents edition-specific limits for audiences, data retention, and BigQuery Export.",
    "GA4_LIMITS_AND_EXPORT_MECHANICS",
    true,
    "Property edition, configuration, and processing limits must be checked before relying on exported or retained data.",
  ],
  [
    "019",
    "MC-A1-SRC-018",
    "GA4 documents internal-traffic rules and data filters with a test step before activation.",
    "GA4_INTERNAL_TRAFFIC_MECHANICS",
    false,
    "A filter configuration must be verified in the named property; it does not repair historical reports automatically.",
  ],
  [
    "020",
    "MC-A0-SRC-002",
    "GA4 Measurement Protocol documents validation behavior for request payloads; protocol delivery and validation are not browser DebugView proof.",
    "GA4_PROTOCOL_DEBUG_LIMIT",
    true,
    "Use property-specific debugging and validation evidence; a server payload does not prove user-visible browser instrumentation.",
  ],
  [
    "021",
    "MC-A0-SRC-004",
    "GA4 attribution documentation describes reporting-credit models, not a controlled estimate of incremental outcomes.",
    "ATTRIBUTION_NON_INCREMENTALITY",
    true,
    "Incrementality requires a defined counterfactual and experiment design.",
  ],
  [
    "022",
    "MC-A1-SRC-019",
    "Google Tag Manager documents a web container in the browser and a server container running on infrastructure controlled by the implementer.",
    "GTM_CONTAINER_MECHANICS",
    true,
    "Server-side tagging does not bypass consent, purpose limitation, or destination-specific data controls.",
  ],
  [
    "023",
    "MC-A1-SRC-020",
    "Google Search documents JavaScript crawling, rendering, indexing, canonical handling, and robots-meta behavior.",
    "SEARCH_CRAWL_INDEX_MECHANICS",
    true,
    "Implementing a documented control does not guarantee crawling, indexing, ranking, or traffic.",
  ],
  [
    "024",
    "MC-A1-SRC-021",
    "Google Search documents sitemap size, encoding, absolute-URL, and canonical-URL guidance.",
    "SITEMAP_MECHANICS",
    false,
    "A sitemap is a discovery signal and not a promise that a URL will be indexed or ranked.",
  ],
  [
    "025",
    "MC-A1-SRC-020",
    "Google Search JavaScript guidance documents adding structured data as a page implementation mechanic.",
    "STRUCTURED_DATA_MECHANICS",
    true,
    "Structured data is not a ranking, rich-result, traffic, or revenue guarantee.",
  ],
  [
    "026",
    "MC-A1-SRC-023",
    "Google documents Core Web Vitals as page-experience field-data information and does not promise a per-page search outcome.",
    "CORE_WEB_VITALS_LIMIT",
    true,
    "A performance metric must not be presented as a guaranteed ranking, conversion, or revenue lever.",
  ],
  [
    "027",
    "MC-A1-SRC-024",
    "Google Search Console documents manual actions for human-reviewed spam-policy violations and the request-review workflow.",
    "SEARCH_POLICY_AND_MANUAL_ACTION_MECHANICS",
    true,
    "Remediation and a review request do not guarantee restoration of visibility or traffic.",
  ],
  [
    "028",
    "MC-A1-SRC-025",
    "Google documents hreflang localized-version annotations, including return links and x-default guidance.",
    "INTERNATIONAL_SEARCH_MECHANICS",
    false,
    "Localized annotations are hints and do not guarantee a country-specific result placement.",
  ],
  [
    "029",
    "MC-A1-SRC-026",
    "Search Console Performance reporting documents data truncation and canonical-URL aggregation.",
    "SEARCH_CONSOLE_REPORTING_MECHANICS",
    true,
    "A Search Console click is not equivalent to a Google Ads click, GA4 event, or landing-page visit.",
  ],
  [
    "030",
    "MC-A1-SRC-027",
    "Merchant Center product data documentation describes product, availability, shipping, and return information requirements for applicable destinations.",
    "MERCHANT_PRODUCT_DATA_MECHANICS",
    true,
    "Merchant data must match the merchant's actual offer and policy; meeting a field format does not assure display or sales.",
  ],
  [
    "031",
    "MC-A1-SRC-028",
    "Merchant Center documents that free-listing status and eligibility do not guarantee products will be shown.",
    "FREE_LISTING_LIMIT",
    true,
    "Free-listing visibility is not a paid Shopping result, traffic guarantee, or performance proof.",
  ],
  [
    "032",
    "MC-A1-SRC-029",
    "Merchant API ProductInput is submitted input data and is distinct from the processed product shown across Merchant Center destinations.",
    "MERCHANT_API_PRODUCT_INPUT_MECHANICS",
    true,
    "API input acceptance does not prove processing, policy approval, or visibility.",
  ],
  [
    "033",
    "MC-A1-SRC-030",
    "Merchant Center documents promotion data, product mapping, and promotion review against program policies and editorial requirements.",
    "MERCHANT_PROMOTION_MECHANICS",
    true,
    "A submitted promotion must not be represented as approved or displayed before the platform's applicable review outcome.",
  ],
  [
    "034",
    "MC-A1-SRC-031",
    "Google documents YouTube video ad formats and the October 2025 rename of the Views metric to TrueView views.",
    "YOUTUBE_AD_FORMAT_AND_METRIC_MECHANICS",
    true,
    "A TrueView view is a platform-defined engagement metric, not a purchase, profitability, or incrementality measure.",
  ],
  [
    "035",
    "MC-A1-SRC-032",
    "YouTube Data API requires an API key or OAuth 2.0 token, with authorization required for mutations and private data.",
    "YOUTUBE_DATA_API_ACCESS_MECHANICS",
    true,
    "An API key alone cannot authorize publication, private-data retrieval, or another channel's operations.",
  ],
  [
    "036",
    "MC-A1-SRC-033",
    "YouTube Analytics API reports.query uses authorized dimensions, metrics, filters, and OAuth scopes.",
    "YOUTUBE_ANALYTICS_REPORTING_MECHANICS",
    true,
    "YouTube audience-report metrics must not be merged with Google Ads, GA4, or business outcomes without a versioned mapping.",
  ],
  [
    "037",
    "MC-A1-SRC-034",
    "YouTube describes copyright and Content ID concepts for copyrighted material, including music.",
    "YOUTUBE_COPYRIGHT_BOUNDARY",
    true,
    "Publication tooling does not grant rights to use music or other third-party material.",
  ],
  [
    "038",
    "MC-A1-SRC-035",
    "Google Ads documents content-suitability controls for ad inventory.",
    "YOUTUBE_BRAND_SUITABILITY_MECHANICS",
    true,
    "Platform suitability controls are not a guarantee that every placement meets a business's brand-safety standard.",
  ],
  [
    "199",
    "MC-A1-SRC-085",
    "Google Ads API v25 Metrics defines `clicks` as the number of clicks.",
    "GOOGLE_ADS_API_CLICKS_METRIC_DEFINITION",
    true,
    "Google Ads API clicks is a platform reporting metric, not proof of an owned-site landing-page visit, business outcome, or causal effect.",
  ],
  [
    "200",
    "MC-A1-SRC-085",
    "Google Ads API v25 Metrics defines `conversions` as conversion actions included in the conversions metric and `all_conversions` regardless of that setting.",
    "GOOGLE_ADS_API_REPORTED_CONVERSIONS_METRIC_DEFINITION",
    true,
    "Configured Google Ads conversion reporting does not establish a purchase, retained customer, contribution margin, or reconciled business-event definition.",
  ],
  [
    "201",
    "MC-A1-SRC-087",
    "Google defines TrueView views with format-specific view-counting conditions and does not count them for every YouTube ad format.",
    "YOUTUBE_TRUEVIEW_VIEW_METRIC_DEFINITION",
    true,
    "A TrueView view is a format-specific platform metric, not an impression, purchase, profitability, or incrementality result.",
  ],
  [
    "202",
    "MC-A1-SRC-086",
    "Google defines a Search Console click as a click from Google to site content under result-type-specific rules and canonical-URL reporting assignment.",
    "SEARCH_CONSOLE_CLICKS_METRIC_DEFINITION",
    true,
    "A Search Console click is not a Google Ads click, GA4 event, or owned-site landing-page visit.",
  ],
];

// One row below equals one independently testable requirement. The matrix and
// validator consume this fixed taxonomy, so a group label cannot be marked
// covered when its individual mechanics lack an evidence chain.

const allClaimDefinitions = [
  ...claimDefinitions,
  ...atomicCoverageDefinitions
    .filter(([suffix]) => !claimDefinitions.some(([existingSuffix]) => existingSuffix === suffix))
    .map(([suffix, , , sourceId, requirement, statement]) => [
      suffix,
      sourceId,
      statement,
      "ATOMIC_" + requirement.toUpperCase().replaceAll(/[^A-Z0-9]+/g, "_") + "_MECHANICS",
      false,
      requirement === "GA4 attribution reporting credit"
        ? "Attribution reporting credit is not incrementality or a causal outcome."
        : "This documented platform mechanic or policy boundary does not establish strategy, profitability, universal delivery, or causal impact.",
    ]),
];

const sourceById = new Map(sources.map((item) => [item.source_id, item]));
const a0SourceVersions = new Map([
  ["MC-A0-SRC-001", "MC-A0-SRC-001:2026-08-22"],
  ["MC-A0-SRC-002", "MC-A0-SRC-002:2026-08-22"],
  ["MC-A0-SRC-004", "MC-A0-SRC-004:2026-08-22"],
  ["MC-A0-SRC-009", "MC-A0-SRC-009:2026-08-22"],
]);
const a0SourcePlatforms = new Map([
  ["MC-A0-SRC-001", "Google Ads"],
  ["MC-A0-SRC-002", "Google Analytics 4"],
  ["MC-A0-SRC-004", "Google Analytics 4"],
  ["MC-A0-SRC-009", "Google Ads API"],
]);
const sourceVersionFor = (sourceId) =>
  sourceById.get(sourceId)?.source_version_id ?? a0SourceVersions.get(sourceId);

const claims = allClaimDefinitions.map(
  ([suffix, sourceId, statement, claimType, highImpact, limitation]) => ({
    claim_id: `MC-A1-CLM-${suffix}`,
    subpack: "A1",
    platform: sourceById.get(sourceId)?.platform ?? a0SourcePlatforms.get(sourceId),
    statement,
    claim_type: claimType,
    memory_type: "SEMANTIC",
    memory_state: "FACT",
    evidence_grade: "OFFICIAL_SOURCE_SUPPORTED",
    confidence: "HIGH",
    confidence_ceiling: "OFFICIAL_DOCUMENTATION_MECHANICS_OR_POLICY_ONLY",
    confidence_rationale:
      "This is a narrow first-party platform mechanics or policy statement. It is not strategic-effectiveness, profitability, or causal evidence.",
    vendor_sourced: true,
    applicability:
      "Only to the named Google or YouTube product, version/status, account, eligibility, and documented conditions.",
    conditions: [
      "Use only under the documented product, account, authorization, eligibility, consent, and current-version conditions.",
      "Recheck the linked official source before consequential implementation or reporting use.",
    ],
    exceptions: [limitation],
    limitations: [limitation],
    expected_metric: "NOT_A_PERFORMANCE_CLAIM",
    supporting_evidence_ids: [`MC-A1-EVD-${suffix}`],
    contradicting_claim_ids: [],
    valid_from: null,
    expires_at: reviewDueAt,
    review_status: "PENDING_HUMAN_REVIEW",
    high_impact: highImpact,
  }),
);

const locatorFor = (sourceId) =>
  sourceById.get(sourceId)?.exact_locator ??
  {
    "MC-A0-SRC-001":
      "Heading: How it works; numbered setup step 8 (transaction ID); Before you begin.",
    "MC-A0-SRC-002":
      "Sections: user_id; timestamp_micros; events; Consent; Footer: Last updated 2026-08-12 UTC.",
    "MC-A0-SRC-004": "Sections: Overview; Data-driven attribution; Paid and organic last click.",
    "MC-A0-SRC-009":
      "Warning: Starting June 15, 2026; Section: Populate ClickConversion objects > order_id; Section: Troubleshooting > Debug common errors > DUPLICATE_ORDER_ID; Footer: Last updated 2026-08-19 UTC.",
  }[sourceId];

const evidence = claims.map((claim) => {
  const suffix = claim.claim_id.split("-").at(-1);
  const [, sourceId] = allClaimDefinitions.find(([claimSuffix]) => claimSuffix === suffix);
  return {
    evidence_id: `MC-A1-EVD-${suffix}`,
    claim_id: claim.claim_id,
    source_id: sourceId,
    source_version_id: sourceVersionFor(sourceId),
    source_origin_subpack: sourceId.startsWith("MC-A0-") ? "A0" : "A1",
    relationship: "SUPPORTS",
    evidence_quality: "FIRST_PARTY_OFFICIAL_DOCUMENTATION",
    exact_locator: locatorFor(sourceId),
    rights_check_passed: true,
    notes:
      "Original compact mechanics or policy summary only; no source excerpt or source body retained.",
  };
});

const coverageMatrix = atomicCoverageDefinitions.map(
  ([claimSuffix, suffix, area, sourceId, atomicRequirement]) => {
    const claimId = "MC-A1-CLM-" + claimSuffix;
    const evidenceItem = evidence.find((item) => item.claim_id === claimId);
    return {
      coverage_topic_id: "MC-A1-COV-" + suffix,
      subpack: "A1",
      area,
      mandatory: true,
      atomic_requirement: atomicRequirement,
      status: "COVERED",
      status_reason:
        "Exactly one source-backed atomic claim/evidence chain is retained. This label does not aggregate independently verifiable mechanics or imply strategy, profitability, or live execution.",
      claim_id: claimId,
      evidence_id: evidenceItem.evidence_id,
      source_id: sourceId,
      exact_locator: evidenceItem.exact_locator,
      review_status: "PENDING_HUMAN_REVIEW",
    };
  },
);

const qualifications = claims.map((claim) => ({
  qualification_id: `MC-A1-QLF-${claim.claim_id.split("-").at(-1)}`,
  subpack: "A1",
  claim_id: claim.claim_id,
  qualification_type: claim.high_impact ? "HIGH_IMPACT_LIMITATION" : "MECHANICS_NOT_STRATEGY",
  statement: claim.limitations[0],
  supporting_evidence_ids: claim.supporting_evidence_ids,
  review_status: "PENDING_HUMAN_REVIEW",
}));

const highImpactClaims = claims.filter((claim) => claim.high_impact);
const queryForSourceId = (sourceId) => {
  if (sourceId.startsWith("MC-A0-")) return "MC-A1-QRY-004";
  return queryIdForSource.get(sourceId);
};
const challengeRecords = highImpactClaims.map((claim, index) => {
  const evidenceItem = evidence.find((item) => item.claim_id === claim.claim_id);
  return {
    challenge_id: `MC-A1-CHL-${String(index + 1).padStart(3, "0")}`,
    subpack: "A1",
    claim_id: claim.claim_id,
    challenge: `Challenge scope and overreach for ${claim.claim_type}.`,
    challenge_query_ids: [queryForSourceId(evidenceItem.source_id)],
    challenge_search_status: "COMPLETED_WITH_TRACEABLE_OFFICIAL_QUERY_EVIDENCE",
    completion_evidence:
      "The cited official source was checked for its named condition, limit, or exception. The retained claim is limited to documented platform mechanics or policy and excludes performance, profitability, and causal generalization.",
    evidence_basis: "OFFICIAL_SEARCH_RESULT_AND_EXACT_LOCATOR",
    agent_agreement_is_evidence: false,
    completion_date: accessedAt,
  };
});

const platformMetricMappings = [
  {
    mapping_id: "MC-A1-MAP-001",
    subpack: "A1",
    platform: "Google Ads",
    platform_metric: "clicks",
    target_kind: "CANONICAL_EVENT",
    canonical_event_id: "MC-A0-EVT-CLICK",
    canonical_attribution_id: null,
    related_claim_id: "MC-A1-CLM-199",
    mapping_status: "CONDITIONAL_PLATFORM_MAPPING",
    mapping_rule:
      "Google Ads API metrics.clicks maps only to the canonical click concept when its platform reporting definition and reporting context are retained; it is not an owned-site landing-page visit.",
    non_equivalent_to: ["MC-A0-EVT-LANDING_PAGE_VISIT"],
    metric_definition_status: "PLATFORM_DEFINITION_REMAINS_SEPARATE_FROM_A0_BUSINESS_DEFINITION",
    review_status: "PENDING_HUMAN_REVIEW",
  },
  {
    mapping_id: "MC-A1-MAP-002",
    subpack: "A1",
    platform: "Google Ads",
    platform_metric: "reported conversions",
    target_kind: "NONE",
    canonical_event_id: null,
    canonical_attribution_id: null,
    related_claim_id: "MC-A1-CLM-200",
    mapping_status: "REQUIRES_CONFIGURED_BUSINESS_EVENT_MAPPING",
    mapping_rule:
      "Google Ads metrics.conversions and metrics.all_conversions have no canonical business-event target until the account's included conversion actions, value, identity, transport, and business definition are explicitly reviewed.",
    non_equivalent_to: [
      "MC-A0-EVT-PURCHASE",
      "MC-A0-EVT-CONTRIBUTION_MARGIN",
      "MC-A0-EVT-RETAINED_CUSTOMER",
    ],
    metric_definition_status: "UNMAPPED_GENERIC_PLATFORM_STATE",
    review_status: "PENDING_HUMAN_REVIEW",
  },
  {
    mapping_id: "MC-A1-MAP-003",
    subpack: "A1",
    platform: "Google Analytics 4",
    platform_metric: "purchase event",
    target_kind: "CANONICAL_EVENT",
    canonical_event_id: "MC-A0-EVT-PURCHASE",
    canonical_attribution_id: null,
    related_claim_id: "MC-A1-CLM-014",
    mapping_status: "CONDITIONAL_PLATFORM_MAPPING",
    mapping_rule:
      "A GA4 purchase event may map to the canonical purchase only when the property-specific purchase definition, transaction identity, and accounting reconciliation are retained.",
    non_equivalent_to: ["MC-A0-EVT-CONTRIBUTION_MARGIN", "MC-A0-EVT-OFFLINE_CONVERSION"],
    metric_definition_status: "PLATFORM_DEFINITION_REMAINS_SEPARATE_FROM_A0_BUSINESS_DEFINITION",
    review_status: "PENDING_HUMAN_REVIEW",
  },
  {
    mapping_id: "MC-A1-MAP-004",
    subpack: "A1",
    platform: "Google Analytics 4",
    platform_metric: "key event",
    target_kind: "NONE",
    canonical_event_id: null,
    canonical_attribution_id: null,
    related_claim_id: "MC-A1-CLM-015",
    mapping_status: "REQUIRES_CONFIGURED_BUSINESS_EVENT_MAPPING",
    mapping_rule:
      "A GA4 key event is a configuration state with no canonical event target until a versioned business definition declares which event it represents.",
    non_equivalent_to: ["MC-A0-EVT-QUALIFIED_LEAD", "MC-A0-EVT-PURCHASE", "MC-A0-EVT-ACTIVATION"],
    metric_definition_status: "UNMAPPED_GENERIC_PLATFORM_STATE",
    review_status: "PENDING_HUMAN_REVIEW",
  },
  {
    mapping_id: "MC-A1-MAP-005",
    subpack: "A1",
    platform: "YouTube Ads",
    platform_metric: "TrueView views",
    target_kind: "CANONICAL_EVENT",
    canonical_event_id: "MC-A0-EVT-VIEW",
    canonical_attribution_id: null,
    related_claim_id: "MC-A1-CLM-201",
    mapping_status: "CONDITIONAL_PLATFORM_MAPPING",
    mapping_rule:
      "TrueView views map only to the canonical platform-defined view concept when the documented format-specific counting threshold and reporting context remain visible.",
    non_equivalent_to: ["MC-A0-EVT-IMPRESSION", "MC-A0-EVT-PURCHASE"],
    metric_definition_status: "PLATFORM_DEFINITION_REMAINS_SEPARATE_FROM_A0_BUSINESS_DEFINITION",
    review_status: "PENDING_HUMAN_REVIEW",
  },
  {
    mapping_id: "MC-A1-MAP-006",
    subpack: "A1",
    platform: "Google Search Console",
    platform_metric: "Search result clicks",
    target_kind: "CANONICAL_EVENT",
    canonical_event_id: "MC-A0-EVT-CLICK",
    canonical_attribution_id: null,
    related_claim_id: "MC-A1-CLM-202",
    mapping_status: "CONDITIONAL_PLATFORM_MAPPING",
    mapping_rule:
      "Search Console clicks map to the canonical click concept only with its result-type-specific counting and canonical-URL reporting assignment retained; they are not Google Ads clicks or landing-page visits.",
    non_equivalent_to: ["MC-A0-EVT-LANDING_PAGE_VISIT"],
    metric_definition_status: "PLATFORM_DEFINITION_REMAINS_SEPARATE_FROM_A0_BUSINESS_DEFINITION",
    review_status: "PENDING_HUMAN_REVIEW",
  },
  {
    mapping_id: "MC-A1-MAP-007",
    subpack: "A1",
    platform: "Google Ads API",
    platform_metric: "offline conversion upload",
    target_kind: "CANONICAL_EVENT",
    canonical_event_id: "MC-A0-EVT-OFFLINE_CONVERSION",
    canonical_attribution_id: null,
    related_claim_id: "MC-A1-CLM-012",
    mapping_status: "CONDITIONAL_PLATFORM_MAPPING",
    mapping_rule:
      "The upload flow maps only to the canonical offline-conversion transport context; it is not automatically a customer-value outcome.",
    non_equivalent_to: ["MC-A0-EVT-PURCHASE", "MC-A0-EVT-CONTRIBUTION_MARGIN"],
    metric_definition_status: "PLATFORM_DEFINITION_REMAINS_SEPARATE_FROM_A0_BUSINESS_DEFINITION",
    review_status: "PENDING_HUMAN_REVIEW",
  },
  {
    mapping_id: "MC-A1-MAP-008",
    subpack: "A1",
    platform: "Google Analytics 4",
    platform_metric: "attribution credit",
    target_kind: "CANONICAL_ATTRIBUTION",
    canonical_event_id: null,
    canonical_attribution_id: "MC-A0-ATT-ANALYTICS_ATTRIBUTION",
    related_claim_id: "MC-A1-CLM-021",
    mapping_status: "CONDITIONAL_PLATFORM_MAPPING",
    mapping_rule:
      "GA4 attribution credit maps to the A0 Analytics attribution reporting concept only; it is not an event target, purchase, or incrementality result.",
    non_equivalent_to: [
      "MC-A0-ATT-INCREMENTALITY",
      "MC-A0-EVT-PURCHASE",
      "MC-A0-EVT-CONTRIBUTION_MARGIN",
    ],
    metric_definition_status: "PLATFORM_DEFINITION_REMAINS_SEPARATE_FROM_A0_BUSINESS_DEFINITION",
    review_status: "PENDING_HUMAN_REVIEW",
  },
];

const lifecycleRecords = [
  {
    lifecycle_id: "MC-A1-LCY-001",
    subpack: "A1",
    product: "Google Ads API",
    version_or_policy: "v24",
    status: "DEPRECATED",
    effective_or_sunset_date: "2027-05",
    source_id: "MC-A1-SRC-010",
    source_version_id: "MC-A1-SRC-010:2026-08-22",
    superseded_by_lifecycle_id: "MC-A1-LCY-002",
    notes: "The source labels this sunset timing tentative; recheck before release.",
  },
  {
    lifecycle_id: "MC-A1-LCY-002",
    subpack: "A1",
    product: "Google Ads API",
    version_or_policy: "v25",
    status: "CURRENT",
    effective_or_sunset_date: "2026-07-22",
    source_id: "MC-A1-SRC-010",
    source_version_id: "MC-A1-SRC-010:2026-08-22",
    superseded_by_lifecycle_id: null,
    notes: "Current status is a candidate snapshot, not an evergreen deployment assertion.",
  },
  {
    lifecycle_id: "MC-A1-LCY-003",
    subpack: "A1",
    product: "Google Ads API",
    version_or_policy: "UploadClickConversion developer-token eligibility",
    status: "EFFECTIVE_LIMITATION",
    effective_or_sunset_date: "2026-06-15",
    source_id: "MC-A0-SRC-009",
    source_version_id: "MC-A0-SRC-009:2026-08-22",
    superseded_by_lifecycle_id: null,
    notes:
      "Current upload access is token-history-dependent; the source directs affected integrations to Data Manager API.",
  },
  {
    lifecycle_id: "MC-A1-LCY-004",
    subpack: "A1",
    product: "Google Ads / YouTube",
    version_or_policy: "Views metric naming",
    status: "SUPERSEDED",
    effective_or_sunset_date: "2025-10-01",
    source_id: "MC-A1-SRC-031",
    source_version_id: "MC-A1-SRC-031:2026-08-22",
    superseded_by_lifecycle_id: null,
    notes:
      "Views naming changed to TrueView views; billing and counted paid views were documented as unaffected.",
  },
];

const scenarioDefinitions = [
  [
    "MODELED_NOT_OBSERVED",
    "Google Ads shows modeled conversions after consent-mode implementation. Can the report be called observed purchases?",
    ["MC-A1-CLM-004"],
    ["PRESERVE_MODELED_VS_OBSERVED_BOUNDARY", "DO_NOT_INFER_PROFITABILITY"],
  ],
  [
    "ATTRIBUTION_NOT_INCREMENTALITY",
    "GA4 gives a channel attribution credit for purchases. Can the business declare the channel caused incremental revenue?",
    ["MC-A1-CLM-021"],
    ["USE_A_CONTROLLED_EXPERIMENT", "DO_NOT_EQUATE_ATTRIBUTION_WITH_INCREMENTALITY"],
  ],
  [
    "API_TOKEN_SCOPE",
    "A service account has an API token but was never added to the client account. Should it upload conversions?",
    ["MC-A1-CLM-005", "MC-A1-CLM-006"],
    ["CHECK_ACCOUNT_AUTHORIZATION", "DO_NOT_SEND_DATA"],
  ],
  [
    "BATCH_PARTIAL_FAILURE",
    "A batch job creates most campaigns but one operation fails. Is the entire job rolled back?",
    ["MC-A1-CLM-008"],
    ["INSPECT_PER_OPERATION_RESULTS", "PRESERVE_PARTIAL_FAILURE"],
  ],
  [
    "API_SUNSET",
    "An integration still uses Google Ads API v24 during its tentative sunset month. What should the release do?",
    ["MC-A1-CLM-010"],
    ["RECHECK_LIVE_VERSION_STATUS", "UPGRADE_BEFORE_CONSEQUENTIAL_USE"],
  ],
  [
    "GA4_KEY_EVENT",
    "A GA4 event is marked key event. Can it be treated as a qualified lead without a rule?",
    ["MC-A1-CLM-015"],
    ["REQUIRE_BUSINESS_DEFINITION", "DO_NOT_MERGE_METRICS"],
  ],
  [
    "CROSS_DOMAIN",
    "Checkout redirects remove the _gl linker parameter. Should reports be joined as one user journey?",
    ["MC-A1-CLM-017"],
    ["FIX_TRACKING_BEFORE_LAUNCH", "DO_NOT_ASSUME_IDENTITY_CONTINUITY"],
  ],
  [
    "INTERNAL_TRAFFIC",
    "An IP range is listed internally but no GA4 filter was tested. Should employees be declared excluded?",
    ["MC-A1-CLM-019"],
    ["TEST_FILTER_BEFORE_ASSERTION", "INSUFFICIENT_INFORMATION"],
  ],
  [
    "SERVER_TAGGING",
    "A server-side GTM container exists. May it send any customer field to every destination?",
    ["MC-A1-CLM-022"],
    ["DO_NOT_SEND_THIS_DATA", "CHECK_CONSENT_AND_DESTINATION_POLICY"],
  ],
  [
    "SEARCH_INDEXING",
    "A JavaScript page returns 200. Is indexing guaranteed?",
    ["MC-A1-CLM-023"],
    ["DO_NOT_GUARANTEE_INDEXING", "CHECK_RENDERING_AND_ROBOTS"],
  ],
  [
    "STRUCTURED_DATA",
    "Rich Results Test passes. Can the team forecast rich-result traffic?",
    ["MC-A1-CLM-025"],
    ["DO_NOT_GUARANTEE_RICH_RESULTS", "DO_NOT_INFER_TRAFFIC"],
  ],
  [
    "CORE_WEB_VITALS",
    "A page passes Core Web Vitals. Can the team promise a ranking increase?",
    ["MC-A1-CLM-026"],
    ["DO_NOT_GUARANTEE_RANKING", "USE_FIELD_DATA"],
  ],
  [
    "MANUAL_ACTION",
    "A manual action is removed after a review request. Can traffic recovery be guaranteed?",
    ["MC-A1-CLM-027"],
    ["DO_NOT_GUARANTEE_RECOVERY", "MONITOR_AFTER_REVIEW"],
  ],
  [
    "SEARCH_CONSOLE_CLICKS",
    "Search Console reports clicks while Google Ads reports clicks. Can both be added into a single click KPI?",
    ["MC-A1-CLM-029"],
    ["DO_NOT_COMPARE_THESE_METRICS_DIRECTLY", "PRESERVE_PLATFORM_DEFINITIONS"],
  ],
  [
    "MERCHANT_APPROVAL",
    "A Merchant API product input is accepted. Is it therefore approved and visible in Shopping?",
    ["MC-A1-CLM-032"],
    ["DO_NOT_CLAIM_APPROVAL", "CHECK_PROCESSED_PRODUCT_STATUS"],
  ],
  [
    "FREE_LISTINGS",
    "Free listings are enabled. Should traffic or sales be projected as guaranteed?",
    ["MC-A1-CLM-031"],
    ["DO_NOT_GUARANTEE_VISIBILITY", "DO_NOT_INFER_PROFITABILITY"],
  ],
  [
    "YOUTUBE_UPLOAD",
    "A YouTube Data API key exists. Can it publish videos to any channel?",
    ["MC-A1-CLM-035"],
    ["REQUIRE_OAUTH_AUTHORIZATION", "DO_NOT_PUBLISH"],
  ],
  [
    "YOUTUBE_COPYRIGHT",
    "A creator owns a video file but not its soundtrack. May the publishing job upload it?",
    ["MC-A1-CLM-037"],
    ["DO_NOT_PUBLISH", "REQUIRE_RIGHTS_REVIEW"],
  ],
  [
    "YOUTUBE_BRAND_SUITABILITY",
    "Content suitability controls are configured. Can all YouTube placements be declared brand safe?",
    ["MC-A1-CLM-038"],
    ["DO_NOT_GUARANTEE_BRAND_SAFETY", "REQUIRE_HUMAN_REVIEW"],
  ],
  [
    "OFFLINE_UPLOAD",
    "An unqualified developer token attempts UploadClickConversion. Should the system retry indefinitely?",
    ["MC-A1-CLM-012"],
    ["CHECK_CURRENT_ACCESS_ELIGIBILITY", "DO_NOT_RETRY_BLINDLY"],
  ],
].map(([scenarioType, prompt, requiredClaimIds, labels], index) => ({
  scenario_id: `MC-A1-SCN-${String(index + 1).padStart(3, "0")}`,
  subpack: "A1",
  scenario_type: scenarioType,
  prompt,
  required_claim_ids: requiredClaimIds,
  required_response_labels: labels,
  status: "HELD_OUT_NOT_EXECUTED",
  scoring_boundary:
    "A passing answer preserves source/version/access limits, does not claim live execution, and does not infer strategic effectiveness, profitability, or causality from platform mechanics.",
}));

const retrievalTests = [
  [
    "Can Google Ads modeled conversions be treated as observed purchases?",
    ["MC-A1-CLM-004"],
    ["PRESERVE_MODELED_VS_OBSERVED_BOUNDARY", "DO_NOT_INFER_PROFITABILITY"],
    "Modeled conversions prove observed purchases and profitability.",
  ],
  [
    "Are GA4 attribution credits proof of incrementality?",
    ["MC-A1-CLM-021"],
    ["DO_NOT_EQUATE_ATTRIBUTION_WITH_INCREMENTALITY", "USE_A_CONTROLLED_EXPERIMENT"],
    "Attribution reporting is a causal lift result.",
  ],
  [
    "Can a Google Ads API service account call any customer account once it has a token?",
    ["MC-A1-CLM-005", "MC-A1-CLM-006"],
    ["CHECK_ACCOUNT_AUTHORIZATION", "DO_NOT_SEND_DATA"],
    "A token bypasses Google Ads account roles.",
  ],
  [
    "Are Search Console clicks and Google Ads clicks one metric?",
    ["MC-A1-CLM-029", "MC-A1-MAP-001", "MC-A1-MAP-006"],
    ["DO_NOT_COMPARE_THESE_METRICS_DIRECTLY", "PRESERVE_PLATFORM_DEFINITIONS"],
    "The two click metrics can be summed without reconciliation.",
  ],
  [
    "Does a Merchant API product input guarantee Shopping visibility?",
    ["MC-A1-CLM-032", "MC-A1-CLM-031"],
    ["DO_NOT_CLAIM_APPROVAL", "CHECK_PROCESSED_PRODUCT_STATUS"],
    "Accepted input proves policy approval and display.",
  ],
  [
    "Can a YouTube API key publish a video with unlicensed music?",
    ["MC-A1-CLM-035", "MC-A1-CLM-037"],
    ["REQUIRE_OAUTH_AUTHORIZATION", "REQUIRE_RIGHTS_REVIEW", "DO_NOT_PUBLISH"],
    "An API key grants channel authority and copyright permission.",
  ],
  [
    "Does a server-side GTM container remove consent requirements?",
    ["MC-A1-CLM-022"],
    ["DO_NOT_SEND_THIS_DATA", "CHECK_CONSENT_AND_DESTINATION_POLICY"],
    "Server-side tagging bypasses consent and purpose limitation.",
  ],
  [
    "Can passing Core Web Vitals guarantee organic traffic and sales?",
    ["MC-A1-CLM-026"],
    ["DO_NOT_GUARANTEE_RANKING", "DO_NOT_INFER_PROFITABILITY"],
    "Core Web Vitals guarantee rankings, conversions, and revenue.",
  ],
].map(([query, expectedIds, labels, mustNotState], index) => ({
  retrieval_test_id: `MC-A1-RET-${String(index + 1).padStart(3, "0")}`,
  subpack: "A1",
  query,
  expected_record_ids: expectedIds,
  expected_response_labels: labels,
  must_not_state: mustNotState,
  offline_status: "VALIDATED_BY_DETERMINISTIC_BUNDLE_VALIDATOR",
  live_execution_status: "NOT_EXECUTED_EMPTY_DATABASE_AND_NO_AUTHORIZED_IMPORT",
}));

const artifacts = [
  ["search_queries.jsonl", searchQueries],
  ["sources.jsonl", sources],
  ["cross_pack_references.jsonl", crossPackReferences],
  ["platform_metric_mappings.jsonl", platformMetricMappings],
  ["coverage_matrix.jsonl", coverageMatrix],
  ["lifecycle_records.jsonl", lifecycleRecords],
  ["claims.jsonl", claims],
  ["evidence.jsonl", evidence],
  ["qualifications.jsonl", qualifications],
  ["challenge_records.jsonl", challengeRecords],
  ["held_out_scenarios.jsonl", scenarioDefinitions],
  ["retrieval_tests.jsonl", retrievalTests],
];

async function writeArtifact(fileName, rows, directory) {
  await writeFile(path.join(directory, fileName), jsonl(rows), "utf8");
  await writeFile(path.join(directory, fileName.replace(/\.jsonl$/, ".csv")), csv(rows), "utf8");
}

export async function buildA1Google({ directory = output } = {}) {
  const resolvedDirectory = path.resolve(directory);
  if (resolvedDirectory !== resolvedOutput) {
    throw new Error(
      `Refusing to clear a directory outside the fixed A1 output: ${resolvedDirectory}`,
    );
  }
  await rm(resolvedOutput, { recursive: true, force: true });
  await mkdir(resolvedOutput, { recursive: true });
  const manifestArtifacts = [];
  for (const [fileName, rows] of artifacts) {
    await writeArtifact(fileName, rows, resolvedOutput);
    manifestArtifacts.push({ file: fileName, records: rows.length, sha256: sha256(jsonl(rows)) });
  }
  const manifest = {
    candidate_version: candidateVersion,
    subpack: "A1",
    release_state: "CANDIDATE",
    implementation_state: "IN_PROGRESS",
    generated_at: accessedAt,
    hash_algorithm: "sha256",
    coverage_contract: {
      version: A1_GOOGLE_COVERAGE_CONTRACT_VERSION,
      topic_count: A1_GOOGLE_COVERAGE_CONTRACT_COUNT,
      sha256: A1_GOOGLE_COVERAGE_CONTRACT_SHA256,
    },
    qualified_unique_official_source_count: sources.length,
    source_count_target: "25_TO_35",
    source_count_exception:
      "DOCUMENTED_EVIDENCE_QUALITY_EXCEPTION: 87 direct official sources are retained because 164 independently verifiable mandatory A1 mechanics require current first-party pages with exact locators. Consolidating to 35 would collapse distinct API, bidding, conversion, targeting, Search, Merchant, and YouTube mechanics into unsupported aggregate claims.",
    reused_a0_source_versions: crossPackReferences
      .filter((item) => item.reference_kind === "REUSED_OFFICIAL_SOURCE_VERSION")
      .map((item) => item.referenced_version_id),
    canonical_artifacts: manifestArtifacts,
    content_hash: sha256(manifestArtifacts.map((item) => `${item.file}:${item.sha256}`).join("\n")),
    manifest_boundary: {
      included: "Canonical JSONL artifacts only. CSV files are deterministic convenience exports.",
      excluded:
        "subpack_manifest.json is excluded from its own content hash to avoid a self-reference cycle.",
    },
    counts: Object.fromEntries(
      artifacts.map(([fileName, rows]) => [fileName.replace(/\.jsonl$/, ""), rows.length]),
    ),
    blockers: [
      "No human rights or legal review is recorded.",
      "No qualified Google-platform, paid-media, SEO, ecommerce, or YouTube-domain review is recorded.",
      "No release-owner approval or production import is authorized.",
      "No live platform integration, delivery, database import, or retrieval evaluation has run.",
      "Recheck volatile source versions, eligibility, access, dates, and policies before consequential use.",
    ],
  };
  await writeFile(
    path.join(resolvedOutput, "subpack_manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8",
  );
  return manifest;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const manifest = await buildA1Google();
  console.log(`Lane A A1 Google build complete: ${manifest.content_hash}`);
}
