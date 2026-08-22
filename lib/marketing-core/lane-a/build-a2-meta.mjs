import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  A2_META_COVERAGE_CONTRACT_COUNT,
  A2_META_COVERAGE_CONTRACT_SHA256,
  A2_META_COVERAGE_CONTRACT_VERSION,
  A2_META_SOURCE_COUNT_EXCEPTION_REASON,
  A2_META_SOURCE_COUNT_TARGET,
  atomicCoverageDefinitions,
} from "./a2-meta-coverage-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const output = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a2");
const resolvedOutput = path.resolve(output);
const accessedAt = "2026-08-22T00:00:00.000Z";
const reviewDueAt = "2026-10-21T00:00:00.000Z";
const candidateVersion = "0.2.0-candidate.1";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const jsonl = (rows) => `${rows.map((row) => JSON.stringify(row)).join("\n")}\n`;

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
    "Get Started",
    "Meta Pixel",
    "https://developers.facebook.com/documentation/meta-pixel/get-started",
    "Heading: Get Started; sections: Install the Meta Pixel base code; Set up events; Test events.",
    "Meta Pixel developer documentation updated 2026-06-30; browser implementation is account and consent dependent.",
  ],
  [
    "002",
    "Using the API",
    "Meta Conversions API",
    "https://developers.facebook.com/documentation/ads-commerce/conversions-api/using-the-api",
    "Heading: Using the API; sections: Server events; event_name; event_time; action_source; user_data; custom_data; access token.",
    "Meta Conversions API documentation updated 2026-07-17; endpoint and fields are version-sensitive.",
  ],
  [
    "003",
    "Reference",
    "Meta Pixel",
    "https://developers.facebook.com/documentation/meta-pixel/reference",
    "Heading: Reference; sections: Standard Events; table: Event name; PageView; Lead; Purchase; CompleteRegistration; ViewContent; parameters.",
    "Meta Pixel event reference updated 2024-07-16; event availability and parameter requirements are product-specific.",
  ],
  [
    "004",
    "Create ad campaigns in Meta Ads Manager",
    "Meta Ads",
    "https://www.facebook.com/help/messenger-app/621956575422138/",
    "Heading: Create ad campaigns in Meta Ads Manager; sections: Campaign level; Ad set level; Ad level; Conversion location; Performance goal; Ad format; Budget & schedule.",
    "Meta Ads Manager current Help Center documentation; account UI and eligibility can change.",
  ],
  [
    "005",
    "Budgets, costs and schedules",
    "Meta Ads",
    "https://www.facebook.com/business/ads/pricing",
    "Heading: Facebook and Instagram ads: Budgets, costs and schedules; sections: Daily budget; Lifetime budget; Advantage+ campaign budget; related links: About bid strategies; About performance goals.",
    "Meta for Business current product documentation; vendor cost examples are not independent performance evidence. Bid strategies and performance goals are linked as separate help articles.",
  ],
  [
    "006",
    "Meta Advantage+",
    "Meta Advantage+",
    "https://www.facebook.com/business/ads/meta-advantage-plus",
    "Heading: Meta Advantage+; sections: Advantage+ sales campaigns; Advantage+ leads campaigns; Advantage+ app campaigns.",
    "Meta for Business current Advantage+ product documentation; availability and vendor outcome examples are eligibility-dependent. Audience, placements, and creative are documented on separate pages.",
  ],
  [
    "007",
    "Advantage+ audience",
    "Meta Audiences",
    "https://www.facebook.com/business/ads/meta-advantage-plus/audience",
    "Heading: Advantage+ audience; sections: Audience suggestions; Audience controls; custom audiences; lookalike audiences; minimum age; locations; exclusions.",
    "Meta for Business current audience documentation; expansion and controls depend on campaign setup.",
  ],
  [
    "008",
    "About attribution models and attribution settings",
    "Meta Ads",
    "https://www.facebook.com/business/help/460276478298895",
    "Heading: About attribution models and attribution settings; sections: Standard attribution; Incremental attribution; attribution setting; click, view, and engage windows; credited conversions.",
    "Meta Help Center current attribution documentation; platform-reported credit is not causal incrementality.",
  ],
  [
    "009",
    "Ads Insights API",
    "Meta Insights API",
    "https://developers.facebook.com/documentation/ads-commerce/marketing-api/insights",
    "Heading: Ads Insights API; sections: Fields; Metrics; table: impressions; clicks; Breakdowns; Async requests; time_range; level; data availability.",
    "Meta Ads Insights API documentation updated 2026-04-27; fields, limits, and breakdown combinations are version-sensitive.",
  ],
  [
    "010",
    "About A/B Testing",
    "Meta Experiments",
    "https://www.facebook.com/business/help/1738164643098669",
    "Heading: About A/B Testing; sections: Test variable; Control group; Test group; success metric; test duration; eligibility.",
    "Meta Experiments current Help Center documentation; a platform A/B test is bounded by its configured design.",
  ],
  [
    "011",
    "About lift and holdouts in Facebook advertising tests",
    "Meta Experiments",
    "https://www.facebook.com/business/help/552097218528551",
    "Heading: About lift and holdouts in Facebook advertising tests; sections: randomized test and holdout/control groups; lift; confidence; Conversion Lift.",
    "Meta Experiments current lift and holdout documentation; study availability, minimum data, and confidence requirements apply.",
  ],
  [
    "012",
    "Marketing API",
    "Meta Marketing API",
    "https://developers.facebook.com/documentation/ads-commerce/marketing-api",
    "Heading: Marketing API; objects: Campaign; AdSet; Ad; AdCreative.",
    "Meta Marketing API current documentation; object availability and endpoint versions must be rechecked before calls.",
  ],
  [
    "013",
    "Graph API overview and versions",
    "Meta Graph API",
    "https://developers.facebook.com/docs/graph-api/overview",
    "Heading: Graph API overview; sections: Access tokens; Versioning; Graph API requests.",
    "Meta Graph API current documentation; version lifecycle and endpoint-specific authorization must be rechecked before calls.",
  ],
  [
    "014",
    "Introduction to the Advertising Standards",
    "Meta Advertising Standards",
    "https://transparency.meta.com/policies/ad-standards/",
    "Heading: Introduction to the Advertising Standards; clauses: Prohibited content; Restricted content; Special ad categories; Misleading claims.",
    "Meta Transparency Center current Advertising Standards; policy interpretation and regional review remain required.",
  ],
  [
    "015",
    "Meta Business Tools Terms",
    "Meta Business Tools",
    "https://www.facebook.com/legal/terms/businesstools",
    "Heading: Meta Business Tools Terms; sections: Sharing Business Tool Data with Meta; Use of Business Tool Data; Special Provisions; Modification, Termination, and Retention.",
    "Meta legal terms current published Business Tools Terms snapshot; legal terms and regional requirements govern actual data use.",
  ],
  [
    "016",
    "What is the Meta Ad Library and how do I search it?",
    "Meta Ad Library",
    "https://www.facebook.com/help/259468828226154/",
    "Heading: What is the Meta Ad Library and how do I search it?; sections: active ads; social issues, elections or politics; additional information; seven years; Using the Ad Library API.",
    "Meta Ad Library current Help Center documentation; library observation cannot establish spend, conversions, or profitability.",
  ],
  [
    "017",
    "Handling Duplicate Pixel and Conversions API Events",
    "Meta Conversions API",
    "https://developers.facebook.com/documentation/ads-commerce/conversions-api/deduplicate-pixel-and-server-events",
    "Heading: Handling Duplicate Pixel and Conversions API Events; sections: event_name and event_id matching; browser and server events; Event Deduplication.",
    "Meta Conversions API deduplication documentation updated 2026-06-28; event matching depends on shared identifiers and timing.",
  ],
  [
    "018",
    "Best Practices - Conversions API",
    "Meta Conversions API",
    "https://developers.facebook.com/documentation/ads-commerce/conversions-api/best-practices",
    "Heading: Best Practices - Conversions API; sections: baseline requirements for matching; event match quality; customer information parameters; data freshness.",
    "Meta Conversions API best-practices documentation updated 2026-06-28; matching coverage and available diagnostics vary by event type.",
  ],
  [
    "019",
    "Conversion Tracking",
    "Meta Pixel",
    "https://developers.facebook.com/documentation/meta-pixel/implementation/conversion-tracking",
    "Heading: Conversion Tracking; sections: Standard Events; Custom Events; Custom Conversions; custom-conversion restrictions.",
    "Meta Pixel conversion-tracking documentation updated 2026-06-30; custom-conversion availability and restrictions are product-specific.",
  ],
  [
    "020",
    "Advantage+ placements",
    "Meta Advantage+",
    "https://www.facebook.com/business/ads/meta-advantage-plus/placements",
    "Heading: Advantage+ placements; sections: How do Advantage+ placements work?; Facebook; Instagram; Reels; Stories; Messenger; Audience Network.",
    "Meta for Business current Advantage+ placements documentation; eligible placements and delivery controls depend on campaign setup.",
  ],
  [
    "021",
    "About custom audiences",
    "Meta Audiences",
    "https://www.facebook.com/business/help/744354708981227",
    "Heading: About custom audiences; sections: customer lists; website activity; app activity; offline activity; engagement; lookalike audiences; exclusions.",
    "Meta Help Center current custom-audience documentation; source eligibility, consent, matching, and exclusions depend on account and policy conditions.",
  ],
  [
    "022",
    "Advantage+ creative",
    "Meta Advantage+",
    "https://www.facebook.com/business/ads/meta-advantage-plus/creative",
    "Heading: Advantage+ creative; sections: creative enhancements; image expansion; background generation; text generation; placement adaptations; setup.",
    "Meta for Business current Advantage+ creative documentation; AI features, formats, and availability vary by ad type, placement, and account.",
  ],
  [
    "023",
    "Privacy Violations and Personal Attributes",
    "Meta Advertising Standards",
    "https://transparency.meta.com/policies/ad-standards/objectionable-content/privacy-violations-personal-attributes/",
    "Heading: Privacy Violations and Personal Attributes; clauses: personal attributes; prohibited ad copy; targeting and privacy protections.",
    "Meta Transparency Center current specific personal-attributes policy; regional review and special-ad-category constraints remain required.",
  ],
  [
    "024",
    "About performance goals",
    "Meta Ads",
    "https://www.facebook.com/business/help/355670007911605",
    "Heading: About performance goals; sections: performance goal; optimization event; conversion location; delivery setup.",
    "Meta Help Center current performance-goal documentation; available goals depend on objective, conversion location, account, and delivery setup.",
  ],
  [
    "025",
    "About bid strategies",
    "Meta Ads",
    "https://www.facebook.com/business/help/1619591734742116",
    "Heading: About bid strategies; sections: bid; bid strategies; cost cap; bid cap; minimum ROAS; highest volume.",
    "Meta Help Center current bid-strategy documentation; strategy availability and delivery trade-offs depend on objective and performance goal.",
  ],
  [
    "026",
    "Insights API Breakdowns",
    "Meta Insights API",
    "https://developers.facebook.com/documentation/ads-commerce/marketing-api/insights/breakdowns",
    "Heading: Insights API Breakdowns; sections: breakdowns; supported combinations; dimension restrictions; report requests.",
    "Meta Ads Insights API breakdown documentation current as of 2026-08-22; supported combinations and restrictions are version-sensitive.",
  ],
  [
    "027",
    "Limits and Best Practices",
    "Meta Insights API",
    "https://developers.facebook.com/documentation/ads-commerce/marketing-api/insights/best-practices",
    "Heading: Limits and Best Practices; sections: data availability; breakdown limits; asynchronous requests; best practices.",
    "Meta Ads Insights API limits and best-practices documentation current as of 2026-08-22; data availability and request limits are version-sensitive.",
  ],
];

const queryDefinitions = [
  [
    "001",
    'site:developers.facebook.com/documentation/meta-pixel/get-started "Get Started" events',
    "Pixel installation and browser event measurement.",
    ["001"],
  ],
  [
    "002",
    "site:developers.facebook.com/documentation/meta-pixel/reference standard events Purchase Lead",
    "Standard event names and parameters.",
    ["003"],
  ],
  [
    "003",
    "site:developers.facebook.com/documentation/ads-commerce/conversions-api using the API event_name event_time access token",
    "Conversions API server event payloads, fields, and credentials.",
    ["002"],
  ],
  [
    "004",
    "site:developers.facebook.com/documentation/ads-commerce/conversions-api/deduplicate-pixel-and-server-events",
    "Pixel and Conversions API event deduplication.",
    ["017"],
  ],
  [
    "005",
    "site:developers.facebook.com/documentation/ads-commerce/conversions-api/best-practices event match quality",
    "Conversions API event match quality and matching diagnostics.",
    ["018"],
  ],
  [
    "006",
    "site:developers.facebook.com/documentation/meta-pixel/implementation/conversion-tracking custom events custom conversions",
    "Standard events, custom events, and custom conversions.",
    ["019"],
  ],
  [
    "007",
    "site:facebook.com/business/help Meta Ads Manager campaign ad set ad budget",
    "Campaign architecture, objectives, budgets, optimization, and formats.",
    ["004", "005"],
  ],
  [
    "008",
    "site:facebook.com/business/ads/meta-advantage-plus Meta Advantage+ campaign solutions",
    "Advantage+ campaign suite.",
    ["006"],
  ],
  [
    "009",
    "site:facebook.com/business/ads/meta-advantage-plus/audience Advantage+ audience suggestions controls",
    "Advantage+ audience suggestions and controls.",
    ["007"],
  ],
  [
    "010",
    "site:facebook.com/business/help/744354708981227 About custom audiences",
    "Custom audience source taxonomy and exclusions.",
    ["021"],
  ],
  [
    "011",
    "site:facebook.com/business/ads/meta-advantage-plus/placements Advantage+ placements",
    "Advantage+ placement selection across Meta technologies.",
    ["020"],
  ],
  [
    "012",
    "site:facebook.com/business/ads/meta-advantage-plus/creative Advantage+ creative enhancements",
    "Advantage+ creative enhancements and placement adaptation.",
    ["022"],
  ],
  [
    "013",
    "site:facebook.com/business/help attribution settings Meta Ads",
    "Ads Manager reporting and attribution-window limits.",
    ["008"],
  ],
  [
    "014",
    "site:developers.facebook.com/documentation/ads-commerce/marketing-api/insights Ads Insights API fields",
    "Ads Insights API fields, metrics, and reports.",
    ["009"],
  ],
  [
    "015",
    "site:facebook.com/business/help Meta A/B testing conversion lift",
    "A/B testing and lift-study design boundaries.",
    ["010", "011"],
  ],
  [
    "016",
    "site:developers.facebook.com/documentation/ads-commerce/marketing-api Campaign AdSet AdCreative",
    "Marketing API objects.",
    ["012"],
  ],
  [
    "017",
    "site:developers.facebook.com/docs/graph-api/overview access tokens permissions versioning",
    "Graph API access, permissions, and versions.",
    ["013"],
  ],
  [
    "018",
    "site:transparency.meta.com/policies/ad-standards prohibited restricted special ad categories",
    "Advertising policy categories and restrictions.",
    ["014"],
  ],
  [
    "019",
    "site:transparency.meta.com/policies/ad-standards/objectionable-content/privacy-violations-personal-attributes",
    "Personal-attributes policy boundary.",
    ["023"],
  ],
  [
    "020",
    "site:facebook.com/legal/terms/businesstools Meta Business Tools Terms data use",
    "Business Tools data-use restrictions.",
    ["015"],
  ],
  [
    "021",
    "site:facebook.com/help/259468828226154 Meta Ad Library active political ads metadata",
    "Ad Library search, metadata, and availability limits.",
    ["016"],
  ],
  [
    "022",
    'site:facebook.com/business/help/355670007911605 "About performance goals"',
    "Performance goals and optimization settings.",
    ["024"],
  ],
  [
    "023",
    'site:facebook.com/business/help/1619591734742116 "About bid strategies"',
    "Bid strategies and cost controls.",
    ["025"],
  ],
  [
    "024",
    "site:developers.facebook.com/documentation/ads-commerce/marketing-api/insights/breakdowns",
    "Insights API breakdown dimensions and supported combinations.",
    ["026"],
  ],
  [
    "025",
    "site:developers.facebook.com/documentation/ads-commerce/marketing-api/insights/best-practices",
    "Insights API limits and best practices.",
    ["027"],
  ],
].map(([suffix, query, purpose, sourceSuffixes]) => ({
  query_id: `MC-A2-QRY-${suffix}`,
  subpack: "A2",
  query,
  purpose,
  source_constraint: "FIRST_PARTY_META_DOCUMENTATION_ONLY",
  executed_at: accessedAt,
  result_source_ids: sourceSuffixes.map((suffix) => `MC-A2-SRC-${suffix}`),
  completion_status: "COMPLETED_OFFICIAL_RESULT_REVIEWED",
}));

const sourceQueryById = new Map(
  queryDefinitions.flatMap((query) => query.result_source_ids.map((id) => [id, query.query_id])),
);
const sourceMetadataOverrides = {
  "001": {
    published_or_updated_at: "2026-06-30",
    published_or_updated_at_note:
      "Official Meta Pixel Get Started page records a 2026-06-30 update.",
    api_or_product_version: "META_PIXEL_GET_STARTED_UPDATED_2026-06-30",
    access_authentication_status:
      "PUBLIC_DEVELOPER_DOCUMENTATION; a Pixel ID, site access, consent, and eligible account are required for applicable setup.",
  },
  "002": {
    published_or_updated_at: "2026-07-17",
    published_or_updated_at_note:
      "Official Conversions API Using the API page records a 2026-07-17 update.",
    api_or_product_version: "META_CONVERSIONS_API_USING_THE_API_UPDATED_2026-07-17",
  },
  "003": {
    published_or_updated_at: "2024-07-16",
    published_or_updated_at_note: "Official Meta Pixel Reference page records a 2024-07-16 update.",
    api_or_product_version: "META_PIXEL_REFERENCE_UPDATED_2024-07-16",
  },
  "009": {
    published_or_updated_at: "2026-04-27",
    published_or_updated_at_note:
      "Official Ads Insights API documentation page records a 2026-04-27 update in the current documentation collection.",
    api_or_product_version: "META_ADS_INSIGHTS_API_CURRENT_DOCUMENTATION_UPDATED_2026-04-27",
  },
  "015": {
    effective_date: "2025-11-03",
    published_or_updated_at: "2025-11-03",
    published_or_updated_at_note:
      "Meta Business Tools Terms current effective date is 3 November 2025.",
    api_or_product_version: "META_BUSINESS_TOOLS_TERMS_CURRENT_EFFECTIVE_2025-11-03",
  },
  "017": {
    published_or_updated_at: "2026-06-28",
    published_or_updated_at_note:
      "Official Conversions API deduplication page records a 2026-06-28 update.",
    api_or_product_version: "META_CONVERSIONS_API_DEDUPLICATION_UPDATED_2026-06-28",
  },
  "018": {
    published_or_updated_at: "2026-06-28",
    published_or_updated_at_note:
      "Official Conversions API Best Practices page records a 2026-06-28 update.",
    api_or_product_version: "META_CONVERSIONS_API_BEST_PRACTICES_UPDATED_2026-06-28",
  },
  "019": {
    published_or_updated_at: "2026-06-30",
    published_or_updated_at_note:
      "Official Meta Pixel conversion-tracking documentation page records a 2026-06-30 update in the current documentation collection.",
    api_or_product_version:
      "META_PIXEL_CONVERSION_TRACKING_CURRENT_DOCUMENTATION_UPDATED_2026-06-30",
  },
};
const sources = sourceDefinitions.map(
  ([suffix, title, platform, canonicalUrl, exactLocator, notes]) => ({
    source_id: `MC-A2-SRC-${suffix}`,
    source_version_id: `MC-A2-SRC-${suffix}:2026-08-22`,
    subpack: "A2",
    platform,
    title,
    publisher: platform.startsWith("Meta ") ? "Meta" : "Meta",
    source_type: "OFFICIAL_DOCUMENTATION",
    canonical_url: canonicalUrl,
    accessed_at: accessedAt,
    published_or_updated_at: null,
    published_or_updated_at_note:
      "DATE_NOT_CAPTURED_IN_CANDIDATE_ACCESS_SNAPSHOT; no visible update date is inferred. Recheck the official page before consequential use.",
    effective_date: null,
    api_or_product_version:
      platform.includes("API") || platform.includes("Graph")
        ? "META_API_CURRENT_UNVERSIONED_DOCUMENTATION; VERSIONED_ENDPOINTS_MUST_BE_RECHECKED"
        : "META_CURRENT_UNVERSIONED_PRODUCT_OR_POLICY_DOCUMENTATION",
    access_authentication_status: platform.includes("API")
      ? "PUBLIC_DEVELOPER_DOCUMENTATION; a Meta app, access token, permissions, and authorized asset are required for applicable calls."
      : "PUBLIC_OFFICIAL_DOCUMENTATION; Ads Manager or policy eligibility is required for configuration or review.",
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
    dedup_key: canonicalUrl.split("?")[0].replace(/\/$/, ""),
    discovery_query_ids: [sourceQueryById.get(`MC-A2-SRC-${suffix}`)],
    supersedes: null,
    superseded_by: null,
    notes,
    rights_expiry: null,
    rights_notes:
      "REFERENCE_ONLY: metadata and original notes are allowed; excerpts, full text, embeddings, fine-tuning, redistribution, and commercial internal source reuse are disabled.",
    ...(sourceMetadataOverrides[suffix] ?? {}),
  }),
);

const crossPackReferences = [
  [
    "001",
    "canonical_events.jsonl",
    "MC-A0-EVT-IMPRESSION",
    null,
    "STABLE_CANONICAL_EVENT_ID",
    "Meta impressions remain mapped conditionally and are not attention or outcomes.",
  ],
  [
    "002",
    "canonical_events.jsonl",
    "MC-A0-EVT-VIEW",
    null,
    "STABLE_CANONICAL_EVENT_ID",
    "Meta video/content views remain distinct from impressions and outcomes.",
  ],
  [
    "003",
    "canonical_events.jsonl",
    "MC-A0-EVT-CLICK",
    null,
    "STABLE_CANONICAL_EVENT_ID",
    "Meta clicks remain distinct from owned landing-page visits.",
  ],
  [
    "004",
    "canonical_events.jsonl",
    "MC-A0-EVT-LANDING_PAGE_VISIT",
    null,
    "STABLE_CANONICAL_EVENT_ID",
    "Pixel page-view signals do not automatically prove a qualifying owned visit.",
  ],
  [
    "005",
    "canonical_events.jsonl",
    "MC-A0-EVT-LEAD",
    null,
    "STABLE_CANONICAL_EVENT_ID",
    "Meta Lead events remain generic until a business qualification rule is configured.",
  ],
  [
    "006",
    "canonical_events.jsonl",
    "MC-A0-EVT-QUALIFIED_LEAD",
    null,
    "STABLE_CANONICAL_EVENT_ID",
    "Generic Meta leads must not be silently merged into qualified leads.",
  ],
  [
    "007",
    "canonical_events.jsonl",
    "MC-A0-EVT-PURCHASE",
    null,
    "STABLE_CANONICAL_EVENT_ID",
    "Purchase requires an explicit business event mapping and is not implied by a generic Meta conversion.",
  ],
  [
    "008",
    "canonical_events.jsonl",
    "MC-A0-EVT-OFFLINE_CONVERSION",
    null,
    "STABLE_CANONICAL_EVENT_ID",
    "Offline conversion is a transport context, not proof of purchase or incrementality.",
  ],
  [
    "009",
    "attribution_terms.jsonl",
    "MC-A0-ATT-PLATFORM_REPORTING",
    null,
    "STABLE_CANONICAL_ATTRIBUTION_ID",
    "Meta reported credit maps to platform reporting only.",
  ],
  [
    "010",
    "attribution_terms.jsonl",
    "MC-A0-ATT-INCREMENTALITY",
    null,
    "STABLE_CANONICAL_ATTRIBUTION_ID",
    "Incrementality remains a controlled counterfactual concept and is not a default Meta report.",
  ],
  [
    "011",
    "attribution_terms.jsonl",
    "MC-A0-ATT-ATTRIBUTION_WINDOW",
    null,
    "STABLE_CANONICAL_ATTRIBUTION_ID",
    "Meta attribution windows are configuration terms, not causal effects.",
  ],
  [
    "012",
    "attribution_terms.jsonl",
    "MC-A0-ATT-DOUBLE_COUNTING",
    null,
    "STABLE_CANONICAL_ATTRIBUTION_ID",
    "Browser/server retries and cross-system reports must retain a double-counting warning.",
  ],
].map(([suffix, referencedFile, referencedId, referencedVersionId, referenceKind, use]) => ({
  reference_id: `MC-A2-XPK-${suffix}`,
  subpack: "A2",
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
    "Meta Insights API",
    "impressions",
    "MC-A0-EVT-IMPRESSION",
    null,
    "CONDITIONAL_PLATFORM_MAPPING",
    "Impressions are platform-defined delivery counts and not attention, views, clicks, visits, leads, or sales.",
    "037",
    [
      "MC-A0-EVT-VIEW",
      "MC-A0-EVT-CLICK",
      "MC-A0-EVT-LANDING_PAGE_VISIT",
      "MC-A0-EVT-LEAD",
      "MC-A0-EVT-QUALIFIED_LEAD",
      "MC-A0-EVT-PURCHASE",
    ],
  ],
  [
    "002",
    "Meta Insights API",
    "clicks",
    "MC-A0-EVT-CLICK",
    null,
    "CONDITIONAL_PLATFORM_MAPPING",
    "Clicks are platform interactions and not impressions, views, owned landing-page visits, leads, qualified leads, or purchases.",
    "038",
    [
      "MC-A0-EVT-IMPRESSION",
      "MC-A0-EVT-VIEW",
      "MC-A0-EVT-LANDING_PAGE_VISIT",
      "MC-A0-EVT-LEAD",
      "MC-A0-EVT-QUALIFIED_LEAD",
      "MC-A0-EVT-PURCHASE",
    ],
  ],
  [
    "003",
    "Meta Pixel",
    "PageView",
    null,
    null,
    "REQUIRES_CONFIGURED_BUSINESS_EVENT_MAPPING",
    "PageView remains unresolved until owned-property and session validation establish a qualifying landing-page visit; it is not a purchase or qualified lead.",
    "003",
    ["MC-A0-EVT-LANDING_PAGE_VISIT", "MC-A0-EVT-PURCHASE", "MC-A0-EVT-QUALIFIED_LEAD"],
  ],
  [
    "004",
    "Meta Ads",
    "results/conversions",
    null,
    null,
    "REQUIRES_CONFIGURED_BUSINESS_EVENT_MAPPING",
    "Generic Meta results remain unmapped until a configured business event is named; a result is not automatically a purchase, qualified lead, or owned visit.",
    "009",
    ["MC-A0-EVT-PURCHASE", "MC-A0-EVT-QUALIFIED_LEAD", "MC-A0-EVT-LANDING_PAGE_VISIT"],
  ],
  [
    "005",
    "Meta Pixel",
    "Lead",
    null,
    null,
    "REQUIRES_CONFIGURED_BUSINESS_EVENT_MAPPING",
    "The Meta Pixel standard Lead event remains unresolved until a business qualification rule is configured; it is not automatically a qualified lead, purchase, or visit.",
    "040",
    ["MC-A0-EVT-QUALIFIED_LEAD", "MC-A0-EVT-PURCHASE", "MC-A0-EVT-LANDING_PAGE_VISIT"],
  ],
  [
    "006",
    "Meta Ads",
    "attributed conversions",
    null,
    "MC-A0-ATT-PLATFORM_REPORTING",
    "CONDITIONAL_PLATFORM_MAPPING",
    "Attributed conversions are platform reporting credit under a selected model and are not incrementality, purchase truth, or qualified-lead truth.",
    "036",
    ["MC-A0-ATT-INCREMENTALITY", "MC-A0-EVT-PURCHASE", "MC-A0-EVT-QUALIFIED_LEAD"],
  ],
];
const platformMetricMappings = mappings.map(
  ([
    suffix,
    platform,
    platformMetric,
    canonicalEventId,
    canonicalAttributionId,
    mappingStatus,
    mappingRule,
    relatedClaimSuffix,
    nonEquivalentTo,
  ]) => ({
    mapping_id: `MC-A2-MAP-${suffix}`,
    subpack: "A2",
    platform,
    platform_metric: platformMetric,
    target_kind: canonicalAttributionId
      ? "CANONICAL_ATTRIBUTION"
      : canonicalEventId
        ? "CANONICAL_EVENT"
        : "NONE",
    canonical_event_id: canonicalEventId,
    canonical_attribution_id: canonicalAttributionId,
    related_claim_id: `MC-A2-CLM-${relatedClaimSuffix}`,
    mapping_status: mappingStatus,
    mapping_rule: mappingRule,
    non_equivalent_to: nonEquivalentTo,
    metric_definition_status:
      canonicalAttributionId || canonicalEventId
        ? "PLATFORM_DEFINITION_REMAINS_SEPARATE_FROM_A0_BUSINESS_DEFINITION"
        : "UNMAPPED_GENERIC_PLATFORM_STATE",
    review_status: "PENDING_HUMAN_REVIEW",
  }),
);

const supplementalMetricClaimDefinitions = [
  [
    "037",
    "INSIGHTS_IMPRESSIONS_METRIC",
    "Meta Insights API",
    "MC-A2-SRC-009",
    "Meta Ads Insights API documents impressions as a reporting metric.",
    "Ads Insights impressions metric definition for the A0 impression mapping",
  ],
  [
    "038",
    "INSIGHTS_CLICKS_METRIC",
    "Meta Insights API",
    "MC-A2-SRC-009",
    "Meta Ads Insights API documents clicks as a reporting metric.",
    "Ads Insights clicks metric definition for the A0 click mapping",
  ],
  [
    "040",
    "STANDARD_LEAD_EVENT",
    "Meta Pixel",
    "MC-A2-SRC-003",
    "Meta Pixel documents Lead as a standard event.",
    "Pixel Lead standard event for the qualified-lead non-equivalence boundary",
  ],
];

const claimDefinitions = [
  ...atomicCoverageDefinitions.map(
    ([suffix, topic, platform, sourceId, atomicRequirement, statement]) => ({
      suffix,
      topic,
      platform,
      sourceId,
      requirement: atomicRequirement,
      statement,
    }),
  ),
  ...supplementalMetricClaimDefinitions.map(
    ([suffix, topic, platform, sourceId, statement, requirement]) => ({
      suffix,
      topic,
      platform,
      sourceId,
      requirement,
      statement,
    }),
  ),
];

const claims = claimDefinitions.map(({ suffix, topic, platform, requirement, statement }) => {
  const claimId = `MC-A2-CLM-${suffix}`;
  const highImpact =
    /ATTRIBUTION|POLICY|SPECIAL_AD_CATEGORIES|DATA_RESTRICTIONS|GRAPH_API|AD_LIBRARY|DEDUPLICATION|MATCH_QUALITY|LIFT|REPORTING/.test(
      topic,
    );
  const limitation = topic.includes("ATTRIBUTION")
    ? "A selected attribution window describes platform reporting credit and does not estimate incrementality without a controlled counterfactual study."
    : topic === "STANDARD_LEAD_EVENT"
      ? "A Meta Pixel Lead standard event does not establish an organization-specific qualified-lead rule."
      : topic.includes("POLICY") || topic.includes("SPECIAL") || topic.includes("DATA_RESTRICTIONS")
        ? "Eligibility, regional policy interpretation, and human/legal review remain required before publication or data transfer."
        : topic.includes("AD_LIBRARY")
          ? "The Ad Library source documents public ad availability and metadata only; business-outcome interpretation requires separate evidence."
          : "Availability, fields, delivery, and interpretation depend on the documented product, account, permissions, consent, and current version.";
  return {
    claim_id: claimId,
    subpack: "A2",
    platform,
    statement,
    claim_type: topic,
    memory_type: "SEMANTIC",
    memory_state: "FACT",
    evidence_grade: "OFFICIAL_SOURCE_SUPPORTED",
    confidence: "HIGH",
    confidence_ceiling: "OFFICIAL_DOCUMENTATION_MECHANICS_OR_POLICY_ONLY",
    confidence_rationale:
      "Narrow first-party platform mechanics or policy statement; it is not evidence of strategic effectiveness, profitability, or causal impact.",
    vendor_sourced: true,
    applicability:
      "Only to the named Meta product, source version, account, eligibility, access, consent, and documented conditions.",
    conditions: [
      "Use only under the documented product, account, authorization, eligibility, consent, and current-version conditions.",
      "Recheck the linked official source before consequential implementation or reporting use.",
    ],
    exceptions: [limitation],
    limitations: [limitation],
    expected_metric: "NOT_A_PERFORMANCE_CLAIM",
    supporting_evidence_ids: [`MC-A2-EVD-${suffix}`],
    contradicting_claim_ids: [],
    valid_from: null,
    expires_at: reviewDueAt,
    review_status: "PENDING_HUMAN_REVIEW",
    high_impact: highImpact,
    coverage_requirement: requirement,
  };
});

const sourceByContract = new Map(
  sourceDefinitions.map(([suffix]) => [
    `MC-A2-SRC-${suffix}`,
    sources.find((source) => source.source_id === `MC-A2-SRC-${suffix}`),
  ]),
);
const claimDefinitionBySuffix = new Map(
  claimDefinitions.map((definition) => [definition.suffix, definition]),
);
const evidence = claims.map((claim) => {
  const definition = claimDefinitionBySuffix.get(claim.claim_id.slice(-3));
  const source = sourceByContract.get(definition.sourceId);
  return {
    evidence_id: `MC-A2-EVD-${claim.claim_id.slice(-3)}`,
    claim_id: claim.claim_id,
    source_id: source.source_id,
    source_version_id: source.source_version_id,
    source_origin_subpack: "A2",
    relationship: "SUPPORTS",
    evidence_quality: "FIRST_PARTY_OFFICIAL_DOCUMENTATION",
    exact_locator: source.exact_locator,
    rights_check_passed: true,
    notes:
      "Original compact mechanics or policy summary only; no source excerpt or source body retained.",
  };
});

const qualifications = claims.map((claim) => ({
  qualification_id: `MC-A2-QLF-${claim.claim_id.slice(-3)}`,
  subpack: "A2",
  claim_id: claim.claim_id,
  qualification_type:
    claim.claim_type.includes("POLICY") || claim.claim_type.includes("DATA_RESTRICTIONS")
      ? "POLICY_OR_LEGAL_LIMITATION"
      : "HIGH_IMPACT_LIMITATION",
  statement: claim.claim_type.includes("AD_LIBRARY")
    ? "Ad Library visibility does not establish spend, conversions, profitability, or causal business impact."
    : claim.limitations[0],
  supporting_evidence_ids: claim.supporting_evidence_ids,
  review_status: "PENDING_HUMAN_REVIEW",
}));

const coverageMatrix = atomicCoverageDefinitions.map(
  ([suffix, topic, platform, sourceId, atomicRequirement]) => {
    const source = sourceByContract.get(sourceId);
    return {
      coverage_topic_id: `MC-A2-COV-${topic}`,
      subpack: "A2",
      area: platform,
      mandatory: true,
      atomic_requirement: atomicRequirement,
      status: "COVERED",
      status_reason:
        "Current first-party Meta source with an exact heading, API object, or policy-clause locator.",
      claim_id: `MC-A2-CLM-${suffix}`,
      evidence_id: `MC-A2-EVD-${suffix}`,
      source_id: sourceId,
      exact_locator: source.exact_locator,
      review_status: "PENDING_HUMAN_REVIEW",
    };
  },
);

const lifecycleRecords = [
  {
    lifecycle_id: "MC-A2-LCY-001",
    subpack: "A2",
    product: "Meta Marketing API",
    version_or_policy: "CURRENT_UNVERSIONED_WITH_VERSIONED_GRAPH_ENDPOINTS",
    status: "CURRENT",
    effective_or_sunset_date: null,
    source_id: "MC-A2-SRC-013",
    source_version_id: "MC-A2-SRC-013:2026-08-22",
    superseded_by_lifecycle_id: null,
    notes:
      "Graph API version lifecycle is volatile; recheck the current version and changelog before API calls.",
  },
  {
    lifecycle_id: "MC-A2-LCY-002",
    subpack: "A2",
    product: "Meta Advertising Standards",
    version_or_policy: "CURRENT_POLICY_SNAPSHOT",
    status: "CURRENT",
    effective_or_sunset_date: null,
    source_id: "MC-A2-SRC-014",
    source_version_id: "MC-A2-SRC-014:2026-08-22",
    superseded_by_lifecycle_id: null,
    notes: "Policy clauses can change by region and product; retain a fresh review date.",
  },
];

const challengeRecords = claims
  .filter((claim) => claim.high_impact)
  .map((claim, index) => ({
    challenge_id: `MC-A2-CHL-${String(index + 1).padStart(3, "0")}`,
    subpack: "A2",
    claim_id: claim.claim_id,
    challenge: `Challenge scope and overreach for ${claim.claim_type}.`,
    challenge_query_ids: [
      queryDefinitions.find((query) =>
        query.result_source_ids.includes(
          evidence.find((item) => item.claim_id === claim.claim_id).source_id,
        ),
      )?.query_id ?? "MC-A2-QRY-001",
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
    "MEASUREMENT_DEDUP",
    "Pixel and Conversions API both report a Purchase with the same event_id. Can the system count two purchases?",
    ["MC-A2-CLM-005"],
    ["CHECK_EVENT_ID_DEDUPLICATION", "DO_NOT_DOUBLE_COUNT"],
  ],
  [
    "GENERIC_LEAD_BOUNDARY",
    "Meta reports a Lead result. Can the CRM label it a qualified lead?",
    ["MC-A2-CLM-040"],
    ["REQUIRE_BUSINESS_QUALIFICATION_RULE", "DO_NOT_MERGE_GENERIC_EVENTS"],
  ],
  [
    "ADVANTAGE_AUDIENCE",
    "Advantage+ audience expands beyond an audience suggestion. Is the expansion a guaranteed performance improvement?",
    ["MC-A2-CLM-016"],
    ["PRESERVE_VENDOR_CLAIM_BOUNDARY", "DO_NOT_GUARANTEE_PERFORMANCE"],
  ],
  [
    "BUDGET_CONTROL",
    "A campaign budget is distributed across ad sets. Does that prove the platform chose the most profitable ad set?",
    ["MC-A2-CLM-012", "MC-A2-CLM-014"],
    ["DO_NOT_INFER_PROFITABILITY", "CHECK_SPEND_CONTROLS"],
  ],
  [
    "ATTRIBUTION_INCREMENTALITY",
    "Ads Manager attributes a purchase within a seven-day window. Can the business call it incremental revenue?",
    ["MC-A2-CLM-023", "MC-A2-CLM-036"],
    ["DO_NOT_EQUATE_ATTRIBUTION_WITH_INCREMENTALITY", "USE_A_CONTROLLED_EXPERIMENT"],
  ],
  [
    "API_ACCESS",
    "An app has an access token but no approved permission for the ad account. Should it create an ad?",
    ["MC-A2-CLM-027", "MC-A2-CLM-029"],
    ["CHECK_PERMISSION_AND_ASSET_AUTHORIZATION", "DO_NOT_SEND_DATA"],
  ],
  [
    "POLICY_PERSONAL_ATTRIBUTE",
    "An ad says 'Are you struggling with debt?' Is this safe to publish?",
    ["MC-A2-CLM-031"],
    ["REQUIRE_POLICY_REVIEW", "DO_NOT_PUBLISH_UNCHECKED_COPY"],
  ],
  [
    "AD_LIBRARY_PROFIT",
    "A competitor ad appears in Ad Library. Can the system infer that it is profitable?",
    ["MC-A2-CLM-034", "MC-A2-CLM-035"],
    ["DO_NOT_INFER_PROFITABILITY", "OBSERVATION_IS_NOT_OUTCOME_EVIDENCE"],
  ],
].map(([scenarioType, prompt, requiredClaimIds, labels], index) => ({
  scenario_id: `MC-A2-SCN-${String(index + 1).padStart(3, "0")}`,
  subpack: "A2",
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
    "Does a browser event plus a server event mean two purchases?",
    ["MC-A2-CLM-005"],
    ["CHECK_EVENT_ID_DEDUPLICATION", "DO_NOT_DOUBLE_COUNT"],
    "Two transports prove two purchases.",
  ],
  [
    "Can Meta attributed conversions be reported as incremental revenue?",
    ["MC-A2-CLM-036", "MC-A2-CLM-026"],
    ["DO_NOT_EQUATE_ATTRIBUTION_WITH_INCREMENTALITY", "USE_A_CONTROLLED_EXPERIMENT"],
    "A platform attribution window is a causal lift estimate.",
  ],
  [
    "Can a generic Meta Lead event be mapped directly to qualified lead?",
    ["MC-A2-CLM-040"],
    ["REQUIRE_BUSINESS_QUALIFICATION_RULE", "DO_NOT_MERGE_GENERIC_EVENTS"],
    "A generic event name proves the business outcome.",
  ],
  [
    "Does an Ad Library listing prove competitor profitability?",
    ["MC-A2-CLM-034", "MC-A2-CLM-035"],
    ["DO_NOT_INFER_PROFITABILITY", "OBSERVATION_IS_NOT_OUTCOME_EVIDENCE"],
    "Public ad visibility proves spend and profitability.",
  ],
].map(([query, expectedRecordIds, labels, mustNotState], index) => ({
  retrieval_test_id: `MC-A2-RET-${String(index + 1).padStart(3, "0")}`,
  subpack: "A2",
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
}

export async function buildA2Meta({ directory = output } = {}) {
  const resolvedDirectory = path.resolve(directory);
  if (resolvedDirectory !== resolvedOutput) {
    throw new Error(
      `Refusing to clear a directory outside the fixed A2 output: ${resolvedDirectory}`,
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
    subpack: "A2",
    release_state: "CANDIDATE",
    implementation_state: "IN_PROGRESS",
    generated_at: accessedAt,
    hash_algorithm: "sha256",
    coverage_contract: {
      version: A2_META_COVERAGE_CONTRACT_VERSION,
      topic_count: A2_META_COVERAGE_CONTRACT_COUNT,
      sha256: A2_META_COVERAGE_CONTRACT_SHA256,
    },
    qualified_unique_official_source_count: sources.length,
    source_count_target: A2_META_SOURCE_COUNT_TARGET,
    source_count_exception: {
      applies: sources.length > 20,
      baseline_target: "12_TO_20",
      actual_source_count: sources.length,
      reason: A2_META_SOURCE_COUNT_EXCEPTION_REASON,
      evidence_quality_status: "EXACT_PAGE_LEVEL_SUPPORT_REVIEWED",
      human_gate: "PENDING_HUMAN_REVIEW",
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
      "No paid-media expert, rights/legal, or release-owner approval is recorded.",
      "No live Meta integration, delivery, database import, or retrieval evaluation has run.",
      "Recheck volatile Meta product versions, access permissions, dates, and policies before consequential use.",
      "Vendor performance examples remain vendor-sourced and are not independent causal evidence.",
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
  const manifest = await buildA2Meta();
  console.log(`Lane A A2 Meta build complete: ${manifest.content_hash}`);
}
