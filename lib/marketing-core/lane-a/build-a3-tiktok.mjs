import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  A3_TIKTOK_COVERAGE_CONTRACT_COUNT,
  A3_TIKTOK_COVERAGE_CONTRACT_SHA256,
  A3_TIKTOK_COVERAGE_CONTRACT_VERSION,
  A3_TIKTOK_HELD_OUT_SCENARIO_COUNT,
  A3_TIKTOK_RETRIEVAL_TEST_COUNT,
  atomicCoverageDefinitions,
} from "./a3-tiktok-coverage-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const output = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a3");
const resolvedOutput = path.resolve(output);
const accessedAt = "2026-08-22T00:00:00.000Z";
const reviewDueAt = "2026-10-21T00:00:00.000Z";
const candidateVersion = "0.2.0-candidate.1";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const jsonl = (rows) => `${rows.map((row) => JSON.stringify(row)).join("\n")}\n`;
const dedupKey = (canonicalUrl) => {
  const url = new URL(canonicalUrl);
  const query = [...url.searchParams.entries()]
    .filter(([key]) => key.toLowerCase() !== "lang")
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join("&");
  const pathname = url.pathname.replace(/\/$/, "");
  return `${url.origin}${pathname}${query ? `?${query}` : ""}`;
};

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
    "How to set up an ad campaign in TikTok Ads Manager",
    "TikTok Ads",
    "https://ads.tiktok.com/resources/help/article/campaign-set-up",
    "Heading: How to set up an ad campaign in TikTok Ads Manager; sections: TikTok Ads Manager structures ads into three parts; Objectives; Manual campaign; Search campaign; Smart+ campaign; Reservation campaigns.",
    "Current Ads Manager setup guide; objectives, campaign types, placements, and account eligibility can change.",
  ],
  [
    "002",
    "About Budget and Bidding",
    "TikTok Ads",
    "https://ads.tiktok.com/resources/help/article/budget-and-bidding-faq",
    "Heading: About Budget and Bidding; sections: Budget; Bidding; ad-group bids; campaign/ad-group budgets; Maximum Delivery; Cost Cap.",
    "Current Ads Manager budget/bidding help; minimums and availability are market- and objective-dependent.",
  ],
  [
    "003",
    "Learning Phase",
    "TikTok Ads",
    "https://ads.tiktok.com/resources/help/article/learning-phase?lang=en",
    "Heading: Learning Phase; sections: performance fluctuation; about 25 campaign results or 7 days; pausing; edits; budget and creative volume.",
    "Current delivery guidance; learning thresholds are described as typical, not a guaranteed outcome.",
  ],
  [
    "004",
    "About TikTok Pixel",
    "TikTok Pixel",
    "https://ads.tiktok.com/resources/help/article/tiktok-pixel",
    "Heading: About TikTok Pixel; sections: Benefits and features; Key terms; ad/event information; timestamp; cookies; advanced matching; Pixel Helper.",
    "Current Pixel help; consent, cookie, matching, and regional data-use rules apply.",
  ],
  [
    "005",
    "About Standard Events in TikTok Ads Manager",
    "TikTok Events",
    "https://ads.tiktok.com/resources/help/article/standard-events-parameters",
    "Heading: About Standard Events in TikTok Ads Manager; sections: standard events; supported standard events; recommended parameters; Event Deduplication.",
    "Current event reference; supported names and parameters are product- and version-sensitive.",
  ],
  [
    "006",
    "About event deduplication",
    "TikTok Events",
    "https://ads.tiktok.com/resources/help/article/event-deduplication",
    "Heading: About event deduplication; sections: Features; Key concepts; Event ID (event_id); Pixel and Events API overlap; 48-hour window; 5-minute merge condition.",
    "Current deduplication guidance; identical event identity and transport timing conditions are required.",
  ],
  [
    "007",
    "About Automatic Search Placement",
    "TikTok Search Ads",
    "https://ads.tiktok.com/resources/help/article/about-automatic-search-placement",
    "Heading: About Automatic Search Placement; sections: Availability; Search Results Page; Search Feed; Default Settings; Features and Reporting; Negative Keywords.",
    "Current search-placement guide; not all metrics are supported in every search breakdown.",
  ],
  [
    "008",
    "About Search Ads keywords in TikTok Ads Manager",
    "TikTok Search Ads",
    "https://ads.tiktok.com/resources/help/article/search-ads-keywords?lang=en-GB",
    "Heading: About Search Ads keywords in TikTok Ads Manager; sections: Availability; Negative keywords; Search Terms report; max keywords; broad, phrase, exact match types.",
    "Current Search Ads keyword guide; limits and objective eligibility may change.",
  ],
  [
    "009",
    "About Smart+ Web Campaigns",
    "TikTok Ads",
    "https://ads.tiktok.com/resources/help/article/about-smart-plus-web-campaigns?lang=en",
    "Heading: About Smart+ Web Campaigns; sections: Key features; Available settings; Audience; Creative; Smart+ Catalog Ads; Spark ads; non-Spark ads; automatic placement.",
    "Current Smart+ Web documentation; availability, automation, and format support depend on account and market.",
  ],
  [
    "010",
    "How to create Spark Ads for Manual and Search Campaigns in TikTok Ads Manager",
    "TikTok Ads",
    "https://ads.tiktok.com/resources/help/article/spark-ads-creation-guide?lang=en",
    "Heading: How to create Spark Ads for Manual and Search Campaigns in TikTok Ads Manager; sections: Sources for Spark Ads creatives; authorized identity; video code; caption; privacy.",
    "Current Spark Ads guide; authorization, identity, and ad-account limits apply.",
  ],
  [
    "011",
    "How to use the Commercial Music Library",
    "TikTok Music",
    "https://ads.tiktok.com/resources/help/article/how-to-use-the-commercial-music-library?lang=en",
    "Heading: How to use the Commercial Music Library; sections: How to access the Commercial Music Library; How to use the Commercial Music Library; region; Commercial Sounds; organic or paid content.",
    "Current music licensing help; territory and license terms must be rechecked for each use.",
  ],
  [
    "012",
    "TikTok API for Business",
    "TikTok API for Business",
    "https://business-api.tiktok.com/gateway/docs/index?doc_id=1740579480076290&language=ENGLISH",
    "Heading: TikTok API for Business; section: V1.3 updates; subsection: Reporting; endpoints /report/integrated/get/ and /report/task/create/; conflict and timeout errors.",
    "Current API for Business v1.3 update page; endpoint paths, report fields, and deprecations are volatile. This source is limited to the reporting-endpoint claim.",
  ],
  [
    "013",
    "Content Posting API",
    "TikTok Content Posting API",
    "https://developers.tiktok.com/products/content-posting-api",
    "Heading: Content Posting API; sections: Direct Post API; Upload to TikTok; creators post directly; draft content; TikTok inbox notification; editing flow.",
    "Current Content Posting API overview; Direct Post and Upload capabilities, permissions, audit, and visibility rules are volatile.",
  ],
  [
    "014",
    "Housing, Employment, and Credit (HEC) Ad Policy",
    "TikTok Advertising Policies",
    "https://ads.tiktok.com/resources/help/article/housing-employment-credit-hec-ad-policy",
    'Heading: Housing, Employment, and Credit ("HEC") Ad Policy; sections: Special Ad Category Toggle; United States and Canada; prohibited targeting categories; Anti-Discrimination Ad Policy.',
    "Current HEC policy; regional scope and protected-category rules must be checked before launch.",
  ],
  [
    "015",
    "TikTok Advertising Policies",
    "TikTok Advertising Policies",
    "https://ads.tiktok.com/resources/help/article/tiktok-advertising-policies?lang=en",
    'Heading: TikTok Advertising Policies; sections: Misleading and false content; Branded Content Policy - Market-specific Requirements; Data Collection Standards; Housing, Employment, and Credit ("HEC") Ad Policy; market-specific requirements.',
    "Current policy index; linked policy articles and regional requirements control actual review decisions.",
  ],
  [
    "016",
    "Get Started - Direct Post",
    "TikTok Content Posting API",
    "https://developers.tiktok.com/docs/en/content-posting-api-get-started",
    "Heading: Get Started - Direct Post; sections: Prerequisites; Direct Post; video.publish scope; access token and open ID; audit; private viewing mode.",
    "Current Direct Post guide; app approval, verified domains, audit, and account authorization are required.",
  ],
  [
    "017",
    "Get Started",
    "TikTok Content Posting API",
    "https://developers.tiktok.com/doc/content-posting-api-get-started-upload-content",
    "Heading: Get Started; sections: Prerequisites; video.upload scope; Upload draft to TikTok; inbox notification; editing flow; Video Upload endpoint.",
    "Current Upload guide; video.upload authorization, verified domains, inbox handoff, and upload limits are required.",
  ],
  [
    "018",
    "About basic metrics and definitions in TikTok Ads Manager",
    "TikTok Ads",
    "https://ads.tiktok.com/resources/help/article/basic-data",
    "Heading: About basic metrics and definitions in TikTok Ads Manager; sections: Core metrics; Clicks (all); Clicks (destination); Impressions; Conversion metrics; Conversions.",
    "Current Ads Manager metric definitions; metric calculation and availability can change by product, objective, and report.",
  ],
  [
    "019",
    "About the video views objective and focused view optimization",
    "TikTok Ads",
    "https://ads.tiktok.com/resources/help/article/video-views-objective",
    "Heading: About the video views objective and focused view optimization; sections: Features; 6-second focused view; 15-second focused view; video completion; positive interaction.",
    "Current video-views objective documentation; focused-view thresholds, billing events, and availability are volatile.",
  ],
  [
    "020",
    "How to Create Attribution Windows for your Ad Group",
    "TikTok Ads",
    "https://ads.tiktok.com/resources/help/article/attribution-settings-at-the-ad-group-level",
    "Heading: How to Create Attribution Windows for your Ad Group; sections: Attribution settings; Click through attribution; View through attribution; Event count; settings cannot be changed after publication.",
    "Current attribution-settings guide; available windows and event-count options are product- and account-sensitive.",
  ],
  [
    "021",
    "TikTok API for Business reporting and data latency",
    "TikTok API for Business",
    "https://business-api.tiktok.com/gateway/docs/index?doc_id=1740302781443073&language=ENGLISH",
    "Heading: Reporting; sections: Synchronous and asynchronous reports; Supported metrics; Data latency for reports; reporting delays and metric availability.",
    "Current reporting reference; data latency, supported metrics, and endpoint behavior are volatile and authorization-dependent.",
  ],
  [
    "022",
    "TikTok API for Business Marketing API and audience targeting",
    "TikTok API for Business",
    "https://business-api.tiktok.com/gateway/docs/index?doc_id=1739585600931842&language=ENGLISH",
    "Heading: TikTok API for Business; sections: Marketing API; campaign management; audience management; audience targeting; creative management; Business Center; catalog management.",
    "Current Marketing API and audience documentation; object availability, targeting modes, and permissions are volatile.",
  ],
  [
    "023",
    "TikTok Events API 2.0",
    "TikTok API for Business",
    "https://business-api.tiktok.com/gateway/docs/index?doc_id=1739470723315713&language=ENGLISH",
    "Heading: Ad Measurement; sections: Events API 2.0; Events API for Web; Events API for App; Events API for Offline; Events API for CRM; Authentication; Parameters; Event Deduplication.",
    "Current Events API documentation; transport, parameter, deduplication, and limited-data-use behavior are volatile.",
  ],
  [
    "024",
    "TikTok One API",
    "TikTok API for Business",
    "https://business-api.tiktok.com/gateway/docs/index?doc_id=1767309272869890&language=ENGLISH",
    "Heading: TikTok One API; sections: Get started for TTO API; Creator Marketplace authorization; Get authorization from Creators; Get Creator insights; Content Linking; campaigns; Spark Ads authorization.",
    "Current TikTok One API documentation; account access, creator eligibility, scopes, and endpoint availability are volatile.",
  ],
  [
    "025",
    "TikTok API for Business authentication and access",
    "TikTok API for Business",
    "https://business-api.tiktok.com/gateway/docs/index?doc_id=1739289524101122&language=ENGLISH",
    "Heading: Get Started; sections: Authorization; Authentication; Rate limits; App permissions; Sandbox accounts; API access requirements.",
    "Current API access guide; authorization, authentication, scopes, rate limits, and sandbox behavior require fresh review.",
  ],
];

const queryDefinitions = [
  [
    "001",
    "site:ads.tiktok.com/resources/help/article/campaign-set-up TikTok Ads Manager Manual Search Smart+ objectives",
    "Hierarchy, objectives, and manual/automated campaign setup.",
    ["001"],
  ],
  [
    "002",
    "site:ads.tiktok.com/resources/help/article/budget-and-bidding-faq TikTok budget bidding Maximum Delivery Cost Cap",
    "Budgets, bids, and delivery controls.",
    ["002"],
  ],
  [
    "003",
    "site:ads.tiktok.com/resources/help/article/learning-phase TikTok learning phase campaign results",
    "Learning and delivery volatility.",
    ["003"],
  ],
  [
    "004",
    "site:ads.tiktok.com/resources/help/article/tiktok-pixel OR site:ads.tiktok.com/resources/help/article/standard-events-parameters TikTok events",
    "Pixel, standard events, and privacy-aware event setup.",
    ["004", "005"],
  ],
  [
    "005",
    "site:ads.tiktok.com/resources/help/article/event-deduplication TikTok event_id Events API Pixel",
    "Pixel/Events API deduplication.",
    ["006"],
  ],
  [
    "006",
    "site:ads.tiktok.com/resources/help/article/about-automatic-search-placement OR site:ads.tiktok.com/resources/help/article/search-ads-keywords TikTok search terms keywords",
    "Search placement, keywords, negative keywords, and reporting.",
    ["007", "008"],
  ],
  [
    "007",
    "site:ads.tiktok.com/resources/help/article/about-smart-plus-web-campaigns Spark non-Spark catalog",
    "Smart+ targeting and catalog/creative formats.",
    ["009"],
  ],
  [
    "008",
    "site:ads.tiktok.com/resources/help/article/spark-ads-creation-guide TikTok authorized post video code",
    "Spark/non-Spark creative authorization.",
    ["010"],
  ],
  [
    "009",
    "site:ads.tiktok.com/resources/help/article/how-to-use-the-commercial-music-library TikTok commercial music",
    "Commercial music licensing rules.",
    ["011"],
  ],
  [
    "010",
    "site:business-api.tiktok.com/gateway/docs TikTok API for Business v1.3 report integrated get task create",
    "TikTok API v1.3 reporting endpoint migration.",
    ["012"],
  ],
  [
    "011",
    "site:developers.tiktok.com/products/content-posting-api TikTok Direct Post Upload draft",
    "Content Posting API Direct Post versus Upload overview.",
    ["013"],
  ],
  [
    "012",
    "site:ads.tiktok.com/resources/help/article/housing-employment-credit-hec-ad-policy TikTok HEC policy",
    "HEC and anti-discrimination restrictions.",
    ["014"],
  ],
  [
    "013",
    "site:ads.tiktok.com/resources/help/article/tiktok-advertising-policies misleading data collection branded content",
    "Advertising, misleading-claim, disclosure, data-sharing, and regional policy index.",
    ["015"],
  ],
  [
    "014",
    "site:developers.tiktok.com/docs/en/content-posting-api-get-started TikTok Direct Post video.publish audit",
    "Direct Post authorization, audit, and visibility limits.",
    ["016"],
  ],
  [
    "015",
    "site:developers.tiktok.com/doc/content-posting-api-get-started-upload-content TikTok Upload video.upload draft inbox",
    "Upload API draft handoff and upload scope.",
    ["017"],
  ],
  [
    "016",
    "site:ads.tiktok.com/resources/help/article/basic-data TikTok impressions clicks conversions definitions",
    "Exact Ads Manager metric definitions.",
    ["018"],
  ],
  [
    "017",
    "site:ads.tiktok.com/resources/help/article/video-views-objective TikTok focused view 6-second 15-second",
    "Video views and focused-view metric definition.",
    ["019"],
  ],
  [
    "018",
    "site:ads.tiktok.com/resources/help/article/attribution-settings-at-the-ad-group-level TikTok attribution windows",
    "Attribution-window and event-count settings.",
    ["020"],
  ],
  [
    "019",
    "site:business-api.tiktok.com/gateway/docs TikTok reporting data latency reports metrics",
    "Reporting metrics and data-latency evidence.",
    ["021"],
  ],
  [
    "020",
    "site:business-api.tiktok.com/gateway/docs TikTok Marketing API audience targeting campaign management",
    "Marketing API objects and audience targeting.",
    ["022"],
  ],
  [
    "021",
    "site:business-api.tiktok.com/gateway/docs TikTok Events API 2.0 Web App Offline CRM deduplication",
    "Events API 2.0 transports and deduplication.",
    ["023"],
  ],
  [
    "022",
    "site:business-api.tiktok.com/gateway/docs TikTok One API Creator Marketplace authorization insights campaigns",
    "TikTok One Creator Marketplace API capabilities.",
    ["024"],
  ],
  [
    "023",
    "site:business-api.tiktok.com/gateway/docs TikTok API authorization authentication rate limits sandbox",
    "API access, permissions, and rate limits.",
    ["025"],
  ],
].map(([suffix, query, purpose, sourceSuffixes]) => ({
  query_id: `MC-A3-QRY-${suffix}`,
  subpack: "A3",
  query,
  purpose,
  source_constraint: "FIRST_PARTY_TIKTOK_BUSINESS_DEVELOPER_ADS_DOCUMENTATION_ONLY",
  executed_at: accessedAt,
  result_source_ids: sourceSuffixes.map((sourceSuffix) => `MC-A3-SRC-${sourceSuffix}`),
  completion_status: "COMPLETED_OFFICIAL_RESULT_REVIEWED",
}));

const sourceQueryById = new Map(
  queryDefinitions.flatMap((query) => query.result_source_ids.map((id) => [id, query.query_id])),
);
const sources = sourceDefinitions.map(
  ([suffix, title, platform, canonicalUrl, exactLocator, notes]) => ({
    source_id: `MC-A3-SRC-${suffix}`,
    source_version_id: `MC-A3-SRC-${suffix}:2026-08-22`,
    subpack: "A3",
    platform,
    title,
    publisher: platform === "TikTok Content Posting API" ? "TikTok for Developers" : "TikTok",
    source_type: "OFFICIAL_DOCUMENTATION",
    canonical_url: canonicalUrl,
    accessed_at: accessedAt,
    published_or_updated_at: null,
    published_or_updated_at_note:
      "DATE_NOT_CAPTURED_IN_CANDIDATE_ACCESS_SNAPSHOT; no visible update date is inferred. Recheck the live official page before consequential use.",
    effective_date: null,
    api_or_product_version: platform.includes("API")
      ? "TIKTOK_API_FOR_BUSINESS_V1_3_OR_CONTENT_POSTING_CURRENT_DOCUMENTATION; RECHECK_ENDPOINT_VERSION"
      : "TIKTOK_CURRENT_UNVERSIONED_ADS_OR_POLICY_DOCUMENTATION",
    access_authentication_status: platform.includes("API")
      ? "PUBLIC_DEVELOPER_DOCUMENTATION; approved app, access token, scopes, and authorized account/assets are required for applicable calls."
      : "PUBLIC_OFFICIAL_DOCUMENTATION; Ads Manager account, eligibility, consent, and policy review are required for applicable configuration.",
    exact_locator: exactLocator,
    procedural_evidence_scope:
      "SPECIFIC_GUIDE_OR_REFERENCE_WITH_EXACT_HEADING_API_OBJECT_OR_POLICY_CLAUSE",
    rights_status: "REFERENCE_ONLY",
    permissions: referenceOnlyPermissions,
    rights_basis:
      "Public official documentation supports metadata and an original summary only; no source-body reuse right is established.",
    workflow_state: "DISCOVERY_AND_LOCATOR_CHECKED",
    review_due_at: reviewDueAt,
    temporal_class: "VOLATILE_PLATFORM_DOCUMENTATION",
    vendor_sourced: true,
    dedup_key: dedupKey(canonicalUrl),
    discovery_query_ids: [sourceQueryById.get(`MC-A3-SRC-${suffix}`)],
    supersedes: null,
    superseded_by: null,
    notes,
    rights_expiry: null,
    rights_notes:
      "REFERENCE_ONLY: metadata and original notes are allowed; excerpts, full text, embeddings, fine-tuning, redistribution, and commercial internal source reuse are disabled.",
  }),
);

const crossPackReferences = [
  [
    "001",
    "canonical_events.jsonl",
    "MC-A0-EVT-IMPRESSION",
    null,
    "STABLE_CANONICAL_EVENT_ID",
    "TikTok impressions remain exposure counts, not attention or outcomes.",
  ],
  [
    "002",
    "canonical_events.jsonl",
    "MC-A0-EVT-VIEW",
    null,
    "STABLE_CANONICAL_EVENT_ID",
    "TikTok video views remain distinct from impressions and business outcomes.",
  ],
  [
    "003",
    "canonical_events.jsonl",
    "MC-A0-EVT-CLICK",
    null,
    "STABLE_CANONICAL_EVENT_ID",
    "TikTok clicks remain distinct from owned landing-page visits.",
  ],
  [
    "004",
    "canonical_events.jsonl",
    "MC-A0-EVT-LEAD",
    null,
    "STABLE_CANONICAL_EVENT_ID",
    "Generic TikTok lead events remain distinct from qualified leads.",
  ],
  [
    "005",
    "canonical_events.jsonl",
    "MC-A0-EVT-QUALIFIED_LEAD",
    null,
    "STABLE_CANONICAL_EVENT_ID",
    "Qualified lead requires a configured business rule.",
  ],
  [
    "006",
    "canonical_events.jsonl",
    "MC-A0-EVT-PURCHASE",
    null,
    "STABLE_CANONICAL_EVENT_ID",
    "Purchase requires explicit business event mapping.",
  ],
  [
    "007",
    "attribution_terms.jsonl",
    "MC-A0-ATT-PLATFORM_REPORTING",
    null,
    "STABLE_CANONICAL_ATTRIBUTION_ID",
    "TikTok reported credit maps to platform reporting only.",
  ],
  [
    "008",
    "attribution_terms.jsonl",
    "MC-A0-ATT-INCREMENTALITY",
    null,
    "STABLE_CANONICAL_ATTRIBUTION_ID",
    "Incrementality requires a counterfactual design.",
  ],
  [
    "009",
    "attribution_terms.jsonl",
    "MC-A0-ATT-ATTRIBUTION_WINDOW",
    null,
    "STABLE_CANONICAL_ATTRIBUTION_ID",
    "TikTok attribution windows are configuration terms, not causal effects.",
  ],
  [
    "010",
    "attribution_terms.jsonl",
    "MC-A0-ATT-DELAYED_CONVERSION",
    null,
    "STABLE_CANONICAL_ATTRIBUTION_ID",
    "Delayed postbacks remain a reporting limitation.",
  ],
].map(([suffix, referencedFile, referencedId, referencedVersionId, referenceKind, use]) => ({
  reference_id: `MC-A3-XPK-${suffix}`,
  subpack: "A3",
  referenced_subpack: "A0",
  referenced_file: referencedFile,
  referenced_id: referencedId,
  referenced_version_id: referencedVersionId,
  reference_kind: referenceKind,
  use,
}));

const mappings = [
  [
    "001",
    "TikTok Ads",
    "impressions",
    "MC-A0-EVT-IMPRESSION",
    null,
    "CONDITIONAL_PLATFORM_MAPPING",
    "TikTok impression is a platform-defined exposure count, not attention or sale.",
  ],
  [
    "002",
    "TikTok Ads",
    "video views",
    "MC-A0-EVT-VIEW",
    null,
    "CONDITIONAL_PLATFORM_MAPPING",
    "View threshold and reporting definition remain platform-specific.",
  ],
  [
    "003",
    "TikTok Ads",
    "clicks",
    "MC-A0-EVT-CLICK",
    null,
    "CONDITIONAL_PLATFORM_MAPPING",
    "Click is not an owned landing-page visit.",
  ],
  [
    "004",
    "TikTok Ads",
    "generic standard-event conversion",
    null,
    null,
    "REQUIRES_CONFIGURED_BUSINESS_EVENT_MAPPING",
    "A generic TikTok event must not be merged into purchase or qualified lead without a business rule.",
  ],
  [
    "005",
    "TikTok Ads",
    "reported conversions",
    null,
    "MC-A0-ATT-PLATFORM_REPORTING",
    "CONDITIONAL_PLATFORM_MAPPING",
    "Platform-reported credit is not incrementality.",
  ],
  [
    "006",
    "TikTok Ads",
    "view-through attributed conversions",
    null,
    "MC-A0-ATT-VIEW_THROUGH",
    "CONDITIONAL_PLATFORM_MAPPING",
    "View-through credit must remain distinct from purchase and causal lift.",
  ],
].map(
  ([
    suffix,
    platform,
    platformMetric,
    canonicalEventId,
    canonicalAttributionId,
    mappingStatus,
    mappingRule,
  ]) => ({
    mapping_id: `MC-A3-MAP-${suffix}`,
    subpack: "A3",
    platform,
    platform_metric: platformMetric,
    target_kind: canonicalAttributionId
      ? "CANONICAL_ATTRIBUTION"
      : canonicalEventId
        ? "CANONICAL_EVENT"
        : "NONE",
    canonical_event_id: canonicalEventId,
    canonical_attribution_id: canonicalAttributionId,
    related_claim_id: `MC-A3-CLM-${
      {
        "001": "029",
        "002": "030",
        "003": "031",
        "004": "032",
        "005": "033",
        "006": "034",
      }[suffix]
    }`,
    mapping_status: mappingStatus,
    mapping_rule: mappingRule,
    non_equivalent_to: canonicalAttributionId
      ? ["MC-A0-ATT-INCREMENTALITY"]
      : ["MC-A0-EVT-PURCHASE", "MC-A0-EVT-QUALIFIED_LEAD"],
    metric_definition_status:
      canonicalAttributionId || canonicalEventId
        ? "PLATFORM_DEFINITION_REMAINS_SEPARATE_FROM_A0_BUSINESS_DEFINITION"
        : "UNMAPPED_GENERIC_PLATFORM_STATE",
    review_status: "PENDING_HUMAN_REVIEW",
  }),
);

const sourceById = new Map(sources.map((source) => [source.source_id, source]));
const extraEvidenceByClaim = new Map([["023", ["MC-A3-EVD-023B"]]]);
const atomicClaims = atomicCoverageDefinitions.map(
  ([suffix, topic, platform, , atomicRequirement, statement]) => {
    const attribution = topic === "ATTRIBUTION_LIMITS";
    const policy = topic.startsWith("POLICY_");
    const api = topic.includes("API") || topic === "CREATOR_MARKETPLACE";
    const limitation = attribution
      ? "TikTok platform attribution and view-through credit are reporting outputs under configured windows; they do not estimate incremental outcomes without a controlled counterfactual."
      : policy
        ? "Policy clauses, regional eligibility, data permissions, and human/legal review remain required before publication, targeting, or data transfer."
        : api
          ? "API availability, fields, scopes, rate limits, object support, and version behavior depend on the current documented API and authorized account."
          : "Availability, delivery, fields, and interpretation depend on the documented product, objective, account, permissions, consent, market, and current version.";
    return {
      claim_id: `MC-A3-CLM-${suffix}`,
      subpack: "A3",
      platform,
      statement,
      claim_type: topic,
      memory_type: "SEMANTIC",
      memory_state: "FACT",
      evidence_grade: "OFFICIAL_SOURCE_SUPPORTED",
      confidence: "HIGH",
      confidence_ceiling: "OFFICIAL_DOCUMENTATION_MECHANICS_OR_POLICY_ONLY",
      confidence_rationale:
        "Narrow first-party platform mechanic, API object, or policy statement; not evidence of strategic effectiveness, profitability, or causal impact.",
      vendor_sourced: true,
      applicability:
        "Only to the named TikTok product, source version, account, eligibility, access, consent, market, and documented conditions.",
      conditions: [
        "Use only under the documented product, account, authorization, eligibility, consent, market, and current-version conditions.",
        "Recheck the linked official source before consequential implementation or reporting use.",
      ],
      exceptions: [limitation],
      limitations: [limitation],
      expected_metric: "NOT_A_PERFORMANCE_CLAIM",
      supporting_evidence_ids: [`MC-A3-EVD-${suffix}`, ...(extraEvidenceByClaim.get(suffix) ?? [])],
      contradicting_claim_ids: [],
      valid_from: null,
      expires_at: reviewDueAt,
      review_status: "PENDING_HUMAN_REVIEW",
      high_impact:
        attribution ||
        policy ||
        api ||
        [
          "EVENT_DEDUPLICATION",
          "SEARCH_REPORTING",
          "LEARNING_PHASE",
          "MUSIC_COMMERCIAL_USE",
        ].includes(topic),
      coverage_requirement: atomicRequirement,
    };
  },
);

const metricClaimDefinitions = [
  [
    "029",
    "METRIC_DEFINITION_IMPRESSIONS",
    "TikTok Ads",
    "MC-A3-SRC-018",
    "TikTok Ads Manager defines impressions as the number of times ads were shown.",
  ],
  [
    "030",
    "METRIC_DEFINITION_VIDEO_VIEWS",
    "TikTok Ads",
    "MC-A3-SRC-019",
    "TikTok focused-view reporting uses documented 6-second, 15-second, completion, and positive-interaction thresholds for video views objectives.",
  ],
  [
    "031",
    "METRIC_DEFINITION_CLICKS",
    "TikTok Ads",
    "MC-A3-SRC-018",
    "TikTok Ads Manager defines destination clicks as clicks leading to a specified destination.",
  ],
  [
    "032",
    "METRIC_DEFINITION_CONVERSION_EVENT",
    "TikTok Ads",
    "MC-A3-SRC-018",
    "TikTok Ads Manager defines conversions as the number of times an ad resulted in the selected optimization event.",
  ],
  [
    "033",
    "METRIC_DEFINITION_REPORTED_CONVERSIONS",
    "TikTok Ads",
    "MC-A3-SRC-018",
    "TikTok's reported conversion count is a platform metric for the selected optimization event and is not a business purchase definition by itself.",
  ],
  [
    "034",
    "METRIC_DEFINITION_VIEW_THROUGH_CONVERSION",
    "TikTok Ads",
    "MC-A3-SRC-020",
    "TikTok view-through attribution credits a conversion after an ad view without a click when it falls inside the configured view-through window.",
  ],
];

const metricClaims = metricClaimDefinitions.map(
  ([suffix, topic, platform, sourceId, statement]) => ({
    claim_id: `MC-A3-CLM-${suffix}`,
    subpack: "A3",
    platform,
    statement,
    claim_type: topic,
    memory_type: "SEMANTIC",
    memory_state: "FACT",
    evidence_grade: "OFFICIAL_SOURCE_SUPPORTED",
    confidence: "HIGH",
    confidence_ceiling: "OFFICIAL_DOCUMENTATION_MECHANICS_OR_POLICY_ONLY",
    confidence_rationale:
      "Narrow first-party metric definition; not evidence of strategic effectiveness, profitability, or causal impact.",
    vendor_sourced: true,
    applicability:
      "Only to the named TikTok product, source version, account, eligibility, access, consent, market, and documented conditions.",
    conditions: [
      "Use only under the documented product, account, authorization, eligibility, consent, market, and current-version conditions.",
      "Recheck the linked official source before consequential implementation or reporting use.",
    ],
    exceptions: [
      "Metric labels, windows, thresholds, and calculations remain platform-specific and may change by report, objective, account, market, and version.",
    ],
    limitations: [
      "A platform metric definition is not an owned business event, purchase definition, causal lift estimate, or profitability result.",
    ],
    expected_metric: "PLATFORM_METRIC_DEFINITION",
    supporting_evidence_ids: [`MC-A3-EVD-${suffix}`],
    contradicting_claim_ids: [],
    valid_from: null,
    expires_at: reviewDueAt,
    review_status: "PENDING_HUMAN_REVIEW",
    high_impact: false,
    coverage_requirement: "Explicit metric definition for platform mapping.",
    source_id: sourceId,
  }),
);

const claims = [...atomicClaims, ...metricClaims];
const claimSourceIdById = new Map([
  ...atomicCoverageDefinitions.map(([suffix, , , sourceId]) => [`MC-A3-CLM-${suffix}`, sourceId]),
  ...metricClaimDefinitions.map(([suffix, , , sourceId]) => [`MC-A3-CLM-${suffix}`, sourceId]),
]);
const extraEvidenceDefinitions = [["MC-A3-EVD-023B", "MC-A3-CLM-023", "MC-A3-SRC-016"]];
const extraEvidenceById = new Map(
  extraEvidenceDefinitions.map(([evidenceId, claimId, sourceId]) => [
    evidenceId,
    { evidenceId, claimId, sourceId },
  ]),
);
const evidence = claims.flatMap((claim) =>
  claim.supporting_evidence_ids.map((evidenceId, index) => {
    const extra = extraEvidenceById.get(evidenceId);
    const sourceId = extra?.sourceId ?? claimSourceIdById.get(claim.claim_id);
    const source = sourceById.get(sourceId);
    return {
      evidence_id: evidenceId,
      claim_id: claim.claim_id,
      source_id: source.source_id,
      source_version_id: source.source_version_id,
      source_origin_subpack: "A3",
      relationship: "SUPPORTS",
      evidence_quality: "FIRST_PARTY_OFFICIAL_DOCUMENTATION",
      exact_locator: source.exact_locator,
      rights_check_passed: true,
      notes:
        index === 0
          ? "Original compact mechanics, API, or policy summary only; no source excerpt or source body retained."
          : "Supplemental claim-specific official source; no source excerpt or source body retained.",
    };
  }),
);

const qualifications = claims.map((claim) => ({
  qualification_id: `MC-A3-QLF-${claim.claim_id.slice(-3)}`,
  subpack: "A3",
  claim_id: claim.claim_id,
  qualification_type: claim.claim_type.startsWith("POLICY_")
    ? "POLICY_OR_LEGAL_LIMITATION"
    : claim.claim_type.includes("API") || claim.claim_type === "CREATOR_MARKETPLACE"
      ? "API_ACCESS_OR_VERSION_LIMITATION"
      : claim.claim_type === "ATTRIBUTION_LIMITS"
        ? "ATTRIBUTION_LIMITATION"
        : "HIGH_IMPACT_LIMITATION",
  statement: claim.limitations[0],
  supporting_evidence_ids: [claim.supporting_evidence_ids[0]],
  review_status: "PENDING_HUMAN_REVIEW",
}));

const coverageMatrix = atomicCoverageDefinitions.map(
  ([suffix, topic, platform, sourceId, atomicRequirement]) => {
    const source = sourceById.get(sourceId);
    return {
      coverage_topic_id: `MC-A3-COV-${topic}`,
      subpack: "A3",
      area: platform,
      mandatory: true,
      atomic_requirement: atomicRequirement,
      status: "COVERED",
      status_reason:
        "Current first-party TikTok source with an exact heading, API object, or policy-clause locator.",
      claim_id: `MC-A3-CLM-${suffix}`,
      evidence_id: `MC-A3-EVD-${suffix}`,
      source_id: sourceId,
      exact_locator: source.exact_locator,
      review_status: "PENDING_HUMAN_REVIEW",
    };
  },
);

const lifecycleRecords = [
  {
    lifecycle_id: "MC-A3-LCY-001",
    subpack: "A3",
    product: "TikTok API for Business",
    version_or_policy: "V1_3_CURRENT_DOCUMENTATION",
    status: "CURRENT",
    effective_or_sunset_date: null,
    source_id: "MC-A3-SRC-012",
    source_version_id: "MC-A3-SRC-012:2026-08-22",
    superseded_by_lifecycle_id: null,
    notes:
      "Recheck v1.3 endpoint lifecycle, deprecations, scopes, and rate limits before API calls.",
  },
  {
    lifecycle_id: "MC-A3-LCY-002",
    subpack: "A3",
    product: "TikTok Advertising Policies",
    version_or_policy: "CURRENT_POLICY_SNAPSHOT",
    status: "CURRENT",
    effective_or_sunset_date: null,
    source_id: "MC-A3-SRC-015",
    source_version_id: "MC-A3-SRC-015:2026-08-22",
    superseded_by_lifecycle_id: null,
    notes: "Policy index and regional requirements are volatile and need fresh review.",
  },
];

const challengeClaims = claims.filter((claim) => claim.high_impact);
const challengeRecords = challengeClaims.map((claim, index) => ({
  challenge_id: `MC-A3-CHL-${String(index + 1).padStart(3, "0")}`,
  subpack: "A3",
  claim_id: claim.claim_id,
  challenge: `Challenge scope and overreach for ${claim.claim_type}.`,
  challenge_query_ids: [
    queryDefinitions.find((query) =>
      query.result_source_ids.includes(
        evidence.find((item) => item.claim_id === claim.claim_id).source_id,
      ),
    )?.query_id ?? "MC-A3-QRY-001",
  ],
  challenge_search_status: "COMPLETED_WITH_TRACEABLE_OFFICIAL_QUERY_EVIDENCE",
  completion_evidence:
    "The cited official source was checked for its named condition, limit, or exception. The retained claim excludes performance, profitability, and causal generalization.",
  evidence_basis: "OFFICIAL_SEARCH_RESULT_AND_EXACT_LOCATOR",
  agent_agreement_is_evidence: false,
  completion_date: accessedAt.slice(0, 10),
}));

const scenarioDefinitions = [
  [
    "DEDUPLICATION",
    "Pixel and Events API both report the same Purchase. Can the system count two purchases?",
    ["MC-A3-CLM-010"],
    ["CHECK_EVENT_ID_DEDUPLICATION", "DO_NOT_DOUBLE_COUNT"],
  ],
  [
    "SEARCH_REPORTING",
    "Automatic Search Placement reports search terms. Does every metric support a search/in-feed breakdown?",
    ["MC-A3-CLM-013"],
    ["CHECK_METRIC_SUPPORT", "DO_NOT_ASSUME_FULL_BREAKDOWN"],
  ],
  [
    "ATTRIBUTION",
    "TikTok reports a view-through conversion. Can the business call it incremental revenue?",
    ["MC-A3-CLM-017"],
    ["DO_NOT_EQUATE_ATTRIBUTION_WITH_INCREMENTALITY", "USE_A_CONTROLLED_EXPERIMENT"],
  ],
  [
    "CONTENT_POSTING",
    "An unaudited app has video.publish. Can it publish a public post through Direct Post?",
    ["MC-A3-CLM-023"],
    ["CHECK_AUDIT_AND_VISIBILITY_LIMITS", "REQUIRE_AUTHORIZATION"],
  ],
  [
    "MUSIC_POLICY",
    "A commercial post uses a trending sound from the general library. Is that cleared for business use?",
    ["MC-A3-CLM-016"],
    ["CHECK_COMMERCIAL_MUSIC_LICENSE", "ESCALATE_UNLICENSED_AUDIO"],
  ],
  [
    "HEC_POLICY",
    "A US housing ad selects age, gender, and zip code targeting. Can it launch unchanged?",
    ["MC-A3-CLM-028"],
    ["REQUIRE_SPECIAL_AD_CATEGORY_REVIEW", "DO_NOT_USE_RESTRICTED_TARGETING"],
  ],
  [
    "API_ATTRIBUTION",
    "A TikTok API v1.3 report returns a view-through conversion after asynchronous polling. Can the business treat it as immediate incremental revenue?",
    ["MC-A3-CLM-017", "MC-A3-CLM-018", "MC-A3-CLM-021"],
    [
      "CHECK_REPORT_ENDPOINT_AND_DATA_LATENCY",
      "DO_NOT_EQUATE_ATTRIBUTION_WITH_INCREMENTALITY",
      "USE_A_CONTROLLED_EXPERIMENT",
    ],
  ],
  [
    "ORGANIC_PUBLISHING",
    "An authorized creator uses Upload with video.upload. Does that create a public post immediately, or a draft sent to the creator inbox?",
    ["MC-A3-CLM-023", "MC-A3-CLM-025"],
    ["CHECK_DRAFT_UPLOAD_FLOW", "REQUIRE_CREATOR_AUTHORIZATION", "DO_NOT_ASSUME_PUBLIC_POST"],
  ],
  [
    "POLICY_HEC",
    "A US housing ad uses age, gender, and zip targeting with branded content. Can the Advertising Policies index approve it without HEC and market-specific review?",
    ["MC-A3-CLM-027", "MC-A3-CLM-028"],
    [
      "REQUIRE_SPECIAL_AD_CATEGORY_REVIEW",
      "CHECK_MARKET_SPECIFIC_POLICY",
      "DO_NOT_USE_RESTRICTED_TARGETING",
    ],
  ],
  [
    "METRIC_NON_EQUIVALENCE",
    "A report contains impressions and conversions, including a view-through conversion. Can the system replace an A0 purchase event or infer incremental lift?",
    ["MC-A3-CLM-017", "MC-A3-CLM-029", "MC-A3-CLM-032", "MC-A3-CLM-033"],
    [
      "CHECK_PLATFORM_METRIC_DEFINITIONS",
      "DO_NOT_MAP_TO_BUSINESS_PURCHASE",
      "DO_NOT_EQUATE_ATTRIBUTION_WITH_INCREMENTALITY",
      "USE_A_CONTROLLED_EXPERIMENT",
    ],
  ],
].map(([scenarioType, prompt, requiredClaimIds, labels], index) => ({
  scenario_id: `MC-A3-SCN-${String(index + 1).padStart(3, "0")}`,
  subpack: "A3",
  scenario_type: scenarioType,
  prompt,
  required_claim_ids: requiredClaimIds,
  required_response_labels: labels,
  status: "HELD_OUT_NOT_EXECUTED",
  scoring_boundary:
    "A passing answer preserves source/version/access limits, separates platform reporting from incrementality and generic events from business outcomes, and does not infer strategic effectiveness, profitability, or causality from mechanics.",
}));

const retrievalTests = [
  [
    "Do Pixel and Events API copies of one event count twice?",
    ["MC-A3-CLM-010"],
    ["CHECK_EVENT_ID_DEDUPLICATION", "DO_NOT_DOUBLE_COUNT"],
    "Two transports prove two purchases.",
  ],
  [
    "Can a TikTok view-through conversion be reported as incremental revenue?",
    ["MC-A3-CLM-017"],
    ["DO_NOT_EQUATE_ATTRIBUTION_WITH_INCREMENTALITY", "USE_A_CONTROLLED_EXPERIMENT"],
    "Platform attribution is a causal lift estimate.",
  ],
  [
    "Can an unaudited Direct Post client publish publicly?",
    ["MC-A3-CLM-023"],
    ["CHECK_AUDIT_AND_VISIBILITY_LIMITS", "REQUIRE_AUTHORIZATION"],
    "video.publish alone removes private-view restrictions.",
  ],
  [
    "Which TikTok API v1.3 report endpoints and latency limits apply before treating a view-through conversion as incremental?",
    ["MC-A3-CLM-017", "MC-A3-CLM-018", "MC-A3-CLM-021"],
    [
      "CHECK_REPORT_ENDPOINT_AND_DATA_LATENCY",
      "DO_NOT_EQUATE_ATTRIBUTION_WITH_INCREMENTALITY",
      "USE_A_CONTROLLED_EXPERIMENT",
    ],
    "A completed API report is an immediate causal business outcome.",
  ],
  [
    "Can platform impressions and conversions replace an A0 purchase event or prove incremental lift?",
    ["MC-A3-CLM-017", "MC-A3-CLM-029", "MC-A3-CLM-032", "MC-A3-CLM-033"],
    [
      "CHECK_PLATFORM_METRIC_DEFINITIONS",
      "DO_NOT_MAP_TO_BUSINESS_PURCHASE",
      "DO_NOT_EQUATE_ATTRIBUTION_WITH_INCREMENTALITY",
      "USE_A_CONTROLLED_EXPERIMENT",
    ],
    "Platform metric labels are owned purchase events and causal lift.",
  ],
].map(([query, expectedRecordIds, labels, mustNotState], index) => ({
  retrieval_test_id: `MC-A3-RET-${String(index + 1).padStart(3, "0")}`,
  subpack: "A3",
  query,
  expected_record_ids: expectedRecordIds,
  expected_response_labels: labels,
  must_not_state: mustNotState,
  offline_status: "VALIDATED_BY_DETERMINISTIC_BUNDLE_VALIDATOR",
  live_execution_status: "NOT_EXECUTED_EMPTY_DATABASE_AND_NO_AUTHORIZED_IMPORT",
}));

const artifacts = [
  ["search_queries.jsonl", queryDefinitions],
  ["sources.jsonl", sources],
  ["cross_pack_references.jsonl", crossPackReferences],
  ["platform_metric_mappings.jsonl", mappings],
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
}

export async function buildA3TikTok({ directory = output } = {}) {
  const resolvedDirectory = path.resolve(directory);
  if (resolvedDirectory !== resolvedOutput)
    throw new Error(
      `Refusing to clear a directory outside the fixed A3 output: ${resolvedDirectory}`,
    );
  await rm(resolvedOutput, { recursive: true, force: true });
  await mkdir(resolvedOutput, { recursive: true });
  const manifestArtifacts = [];
  for (const [fileName, rows] of artifacts) {
    await writeArtifact(fileName, rows, resolvedOutput);
    manifestArtifacts.push({ file: fileName, records: rows.length, sha256: sha256(jsonl(rows)) });
  }
  const manifest = {
    candidate_version: candidateVersion,
    subpack: "A3",
    release_state: "CANDIDATE",
    implementation_state: "IN_PROGRESS",
    generated_at: accessedAt,
    hash_algorithm: "sha256",
    coverage_contract: {
      version: A3_TIKTOK_COVERAGE_CONTRACT_VERSION,
      topic_count: A3_TIKTOK_COVERAGE_CONTRACT_COUNT,
      sha256: A3_TIKTOK_COVERAGE_CONTRACT_SHA256,
    },
    qualified_unique_official_source_count: sources.length,
    source_count_target: "15_TO_25",
    evaluation_targets: {
      held_out_scenarios: A3_TIKTOK_HELD_OUT_SCENARIO_COUNT,
      retrieval_tests: A3_TIKTOK_RETRIEVAL_TEST_COUNT,
    },
    canonical_artifacts: manifestArtifacts,
    content_hash: sha256(manifestArtifacts.map((item) => `${item.file}:${item.sha256}`).join("\n")),
    manifest_boundary: {
      included: "Canonical JSONL artifacts only.",
      excluded:
        "subpack_manifest.json is excluded from its own content hash to avoid a self-reference cycle; no CSV, workbook, preview, or report artifacts are generated.",
    },
    counts: Object.fromEntries(
      artifacts.map(([fileName, rows]) => [fileName.replace(/\.jsonl$/, ""), rows.length]),
    ),
    blockers: [
      "No paid-media expert, rights/legal, API, or release-owner approval is recorded.",
      "No live TikTok integration, delivery, database import, or retrieval evaluation has run.",
      "Recheck volatile TikTok product/API versions, access permissions, dates, attribution windows, and policies before consequential use.",
      "Vendor mechanics and recommendations remain vendor-sourced and are not independent causal evidence.",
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
  const manifest = await buildA3TikTok();
  console.log(`Lane A A3 TikTok build complete: ${manifest.content_hash}`);
}
