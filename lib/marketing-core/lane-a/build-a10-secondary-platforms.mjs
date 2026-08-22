import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  A10_SECONDARY_PLATFORMS_CONTRACT_COUNT,
  A10_SECONDARY_PLATFORMS_CONTRACT_SHA256,
  A10_SECONDARY_PLATFORMS_CONTRACT_VERSION,
  atomicCoverageDefinitions,
} from "./a10-secondary-platforms-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const output = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a10");
const resolvedOutput = path.resolve(output);
const accessedAt = "2026-08-22T00:00:00.000Z";
const reviewDueAt = "2026-10-21T00:00:00.000Z";
const candidateVersion = "0.2.0-candidate.1";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const jsonl = (rows) => `${rows.map((row) => JSON.stringify(row)).join("\n")}\n`;

export function exactCanonicalUrlKey(value) {
  if (typeof value !== "string" || value.length === 0 || value.trim() !== value) {
    throw new Error("Canonical URL must be a non-empty exact string without outer whitespace.");
  }
  const parsed = new URL(value);
  if (!["https:", "http:"].includes(parsed.protocol)) {
    throw new Error(`Unsupported canonical URL protocol: ${parsed.protocol}`);
  }
  // Intentionally return the supplied canonical URL verbatim. Query strings are
  // part of source identity and must not be dropped during uniqueness counting.
  return value;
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
  {
    ref: "A10-001",
    title: "Create campaigns and ad groups",
    platform: "Pinterest",
    publisher: "Pinterest",
    canonical_url:
      "https://developers.pinterest.com/docs/work-with-ads/create-campaigns-and-ad-groups/",
    exact_locator:
      "Headings: Create a campaign; Set a campaign budget; Set a campaign schedule; Create an ad group; campaign_id, billable_event, budget, bid, targeting, start_time and end_time; campaign schedule supersedence.",
    version: "PINTEREST_API_V5_CURRENT_2026-08-22",
    published_or_updated_at: null,
    effective_date: null,
  },
  {
    ref: "A10-002",
    title: "Campaign objective",
    platform: "Pinterest",
    publisher: "Pinterest",
    canonical_url: "https://help.pinterest.com/en/business/article/campaign-objective",
    exact_locator:
      "Heading: Campaign objective; Brand awareness, Video completion, Consideration, Leads and Sales rows; How to bid; Creative Source; conversion-event lists.",
    version: "PINTEREST_BUSINESS_HELP_CURRENT_2026-08-22",
    published_or_updated_at: null,
    effective_date: null,
  },
  {
    ref: "A10-003",
    title: "Track conversion events in the API",
    platform: "Pinterest",
    publisher: "Pinterest",
    canonical_url:
      "https://developers.pinterest.com/docs/track-conversions/track-conversions-in-the-api/",
    exact_locator:
      "H1: Track conversion events in the API; conversion event table checkout row: Track people who complete transactions; prerequisites; Send the request; event_id deduplication note; checkout order_id, currency and value fields.",
    version: "PINTEREST_API_V5_CONVERSIONS_CURRENT_2026-08-22",
    published_or_updated_at: null,
    effective_date: null,
  },
  {
    ref: "A10-004",
    title: "Ads reporting",
    platform: "Pinterest",
    publisher: "Pinterest",
    canonical_url: "https://developers.pinterest.com/docs/analytics-and-reports/ads-reporting/",
    exact_locator:
      "Headings: Ads reporting; Mapping API metrics to Ads Manager; Get analytics synchronously; Targeting analytics; account, campaign, ad-group, ad, product-group and metric-definition endpoints.",
    version: "PINTEREST_API_V5_REPORTING_CURRENT_2026-08-22",
    published_or_updated_at: null,
    effective_date: null,
  },
  {
    ref: "A10-005",
    title: "Set up authentication and authorization",
    platform: "Pinterest",
    publisher: "Pinterest",
    canonical_url:
      "https://developers.pinterest.com/docs/getting-started/set-up-authentication-and-authorization/",
    exact_locator:
      "Headings: Generate an access token; Use and manage tokens; Which grant type should you use?; Which scopes do you need?; OAuth v5 token endpoint, Bearer token, ads:read and ads:write scope rows, minimum-scope and secret-storage guidance.",
    version: "PINTEREST_API_V5_OAUTH_CURRENT_2026-08-22",
    published_or_updated_at: null,
    effective_date: null,
  },
  {
    ref: "A10-006",
    title: "Rate limits",
    platform: "Pinterest",
    publisher: "Pinterest",
    canonical_url: "https://developers.pinterest.com/docs/reference/rate-limits/",
    exact_locator:
      "Heading: Rate limits; universal Trial and Standard limits; Rate limit categories table rows ads_analytics, ads_conversions, ads_read and ads_write; subject-to-change notice; response-header monitoring.",
    version: "PINTEREST_API_V5_RATE_LIMITS_CURRENT_2026-08-22",
    published_or_updated_at: null,
    effective_date: null,
  },
  {
    ref: "A10-007",
    title: "Advertising guidelines",
    platform: "Pinterest",
    publisher: "Pinterest",
    canonical_url: "https://policy.pinterest.com/en/advertising-guidelines",
    exact_locator:
      "Headings: Be respectful with your targeting; Don't target sensitive categories; Protected groups; Be careful with any data usage; Follow all measurement and audience targeting rules; opt-out and identifier-field rules.",
    version: "PINTEREST_ADVERTISING_GUIDELINES_CURRENT_2026-08-22",
    published_or_updated_at: null,
    effective_date: null,
  },
  {
    ref: "A10-008",
    title: "Set Up a Campaign",
    platform: "Reddit",
    publisher: "Reddit",
    canonical_url: "https://ads-api.reddit.com/docs/v3/guides/programs/campaign/campaign-setup",
    exact_locator:
      "Version v3; 2026-08-22 discovery snapshot global notice says September 21, 2026 for objective enums; headings Create a campaign, Set up ad groups, Create a post, Build ads and Test your ad; CBO, budgets, bids, formats, Ads API Terms, Ads Policy and review.",
    version: "REDDIT_ADS_API_V3_CURRENT_2026-08-22",
    published_or_updated_at: null,
    effective_date: null,
  },
  {
    ref: "A10-009",
    title: "Audience Manager",
    platform: "Reddit",
    publisher: "Reddit",
    canonical_url: "https://business.reddithelp.com/articles/Knowledge/Audience-Manager",
    exact_locator:
      "Headings: Audience Manager; Create a saved audience; keywords, community audiences, interest groups, custom audiences, automated targeting, demographics and device targeting; Housing, Employment & Credit restriction note.",
    version: "REDDIT_ADS_HELP_CURRENT_2026-08-22",
    published_or_updated_at: null,
    effective_date: null,
  },
  {
    ref: "A10-010",
    title: "About the Conversions API",
    platform: "Reddit",
    publisher: "Reddit",
    canonical_url: "https://business.reddithelp.com/articles/Knowledge/Conversions-API",
    exact_locator:
      "Headings: About the Conversions API; Considerations before you integrate; Integrate CAPI; Verify your integration; Best practices; desktop, mobile, app and offline sources; Pixel plus CAPI deduplication requirement; action_source and opt-out notes.",
    version: "REDDIT_CAPI_V3_CURRENT_2026-08-22",
    published_or_updated_at: null,
    effective_date: null,
  },
  {
    ref: "A10-011",
    title: "Attribution",
    platform: "Reddit",
    publisher: "Reddit",
    canonical_url: "https://business.reddithelp.com/articles/Knowledge/Web-Attribution-Overview",
    exact_locator:
      "Heading: Attribution; Attribution type table; click-through and view-through plus click-through options; 1-, 7- and 28-day windows; view-window cannot exceed click-window rule.",
    version: "REDDIT_WEB_ATTRIBUTION_CURRENT_2026-08-22",
    published_or_updated_at: null,
    effective_date: null,
  },
  {
    ref: "A10-012",
    title: "Authenticate Your Developer Application",
    platform: "Reddit",
    publisher: "Reddit",
    canonical_url: "https://ads-api.reddit.com/docs/v3/authenticate-your-developer-application",
    exact_locator:
      "H1: Authenticate Your Developer Application; authorize duration temporary versus permanent; adsread, adsedit, adsconversions and adsdatadeletion scope table; Get your access token; Optional Refresh your access token; temporary authorization cannot be refreshed.",
    version: "REDDIT_ADS_API_V3_CURRENT_2026-08-22",
    published_or_updated_at: null,
    effective_date: null,
  },
  {
    ref: "A10-013",
    title: "Rate Limiting",
    platform: "Reddit",
    publisher: "Reddit",
    canonical_url: "https://ads-api.reddit.com/docs/v3/guides/quick-start/rate-limiting",
    exact_locator:
      "Version v3; notice for October 30, 2026 HOUR breakdown; headings Rate Limiting and How it works; endpoint-group quota tables; authorized-application-instance scope; standard RateLimit headers; CAPI header exception.",
    version: "REDDIT_ADS_API_V3_RATE_LIMITS_2026-08-22",
    published_or_updated_at: null,
    effective_date: null,
  },
  {
    ref: "A10-014",
    title: "Conversion Events",
    platform: "Reddit",
    publisher: "Reddit",
    canonical_url: "https://business.reddithelp.com/articles/Knowledge/supported-conversion-events",
    exact_locator:
      "Headings: Conversion Events; Supported conversion events; PageVisit, ViewContent, Search, AddToCart, AddToWishlist, Purchase, Lead and Sign Up definitions; Pixel plus CAPI deduplication note; verification methods.",
    version: "REDDIT_CONVERSION_EVENTS_CURRENT_2026-08-22",
    published_or_updated_at: null,
    effective_date: null,
  },
  {
    ref: "A10-015",
    title: "Set up targets for your ads",
    platform: "Pinterest",
    publisher: "Pinterest",
    canonical_url:
      "https://developers.pinterest.com/docs/work-with-targets-and-audiences/set-up-targets-for-your-ads/",
    exact_locator:
      "H1: Set up targets for your ads; targeting types Interest, Keywords, Demographics, Placement and Performance+; targeting at ad-group level in targeting_spec; AND filter conditions.",
    version: "PINTEREST_API_V5_TARGETING_CURRENT_2026-08-22",
    published_or_updated_at: null,
    effective_date: null,
  },
  {
    ref: "A10-016",
    title: "Review ad specs",
    platform: "Pinterest",
    publisher: "Pinterest",
    canonical_url: "https://help.pinterest.com/en/business/article/pinterest-product-specs",
    exact_locator:
      "H1: Review ad specs; Standard image ads; standard-width video ads; max-width video ads; Shopping ads; Collections ads; documented media, aspect-ratio and paid-placement constraints.",
    version: "PINTEREST_BUSINESS_AD_SPECS_CURRENT_2026-08-22",
    published_or_updated_at: null,
    effective_date: null,
  },
  {
    ref: "A10-017",
    title: "Create and manage A/B tests",
    platform: "Pinterest",
    publisher: "Pinterest",
    canonical_url: "https://help.pinterest.com/en/business/article/create-and-manage-ab-tests",
    exact_locator:
      "H1: Create and manage A/B tests; versions differ by one strategy variable; up to four versions; each version links to a single campaign; choose one primary strategy type; setup and management steps.",
    version: "PINTEREST_BUSINESS_AB_TESTS_CURRENT_2026-08-22",
    published_or_updated_at: null,
    effective_date: null,
  },
  {
    ref: "A10-018",
    title: "Campaign structure",
    platform: "Pinterest",
    publisher: "Pinterest",
    canonical_url: "https://help.pinterest.com/en/business/article/campaign-structure",
    exact_locator:
      "H1: Campaign structure; Campaigns contain ad groups; ad groups combine related ads with targeting, budget and schedule; Ads are the Pins people see.",
    version: "PINTEREST_BUSINESS_CAMPAIGN_STRUCTURE_CURRENT_2026-08-22",
    published_or_updated_at: null,
    effective_date: null,
  },
  {
    ref: "A10-019",
    title: "Get A Report",
    platform: "Reddit",
    publisher: "Reddit",
    canonical_url: "https://ads-api.reddit.com/docs/v3/api/get-a-report",
    exact_locator:
      "Version v3; H1: Get A Report; POST /ad_accounts/{ad_account_id}/reports; up to three breakdowns or four with country and region; requested fields; UTC default and time_zone_id; October 30, 2026 HOUR range notice.",
    version: "REDDIT_ADS_API_V3_REPORTING_CURRENT_2026-08-22",
    published_or_updated_at: null,
    effective_date: "2026-10-30",
  },
  {
    ref: "A10-020",
    title: "Reddit Split Testing | Self-serve A/B testing for all advertisers",
    platform: "Reddit",
    publisher: "Reddit",
    canonical_url: "https://www.business.reddit.com/blog/split-testing",
    exact_locator:
      "H1: Reddit Split Testing | Self-serve A/B testing for all advertisers; Experiments dashboard; select a control campaign or ad group; treatment auto-generation except documented templates; availability mechanics. Vendor performance claims are excluded.",
    version: "REDDIT_SPLIT_TESTING_CURRENT_2026-08-22",
    published_or_updated_at: null,
    effective_date: null,
  },
  {
    ref: "A10-021",
    title: "Campaign Objective Migration",
    platform: "Reddit",
    publisher: "Reddit",
    canonical_url:
      "https://ads-api.reddit.com/docs/v3/guides/programs/campaign/campaign-objective-migration",
    exact_locator:
      "Version v3; H1: Campaign Objective Migration; page body says September 30 for updated campaign objective values; legacy-to-new enum and optimization-goal table; objective-specific changes. This conflicts with September 21 global notices on other pages.",
    version: "REDDIT_ADS_API_V3_OBJECTIVE_MIGRATION_CURRENT_2026-08-22",
    published_or_updated_at: null,
    effective_date: null,
  },
  {
    ref: "A10-022",
    title: "How to Amplify Organic Wins on Reddit with Paid Promotion",
    platform: "Reddit",
    publisher: "Reddit",
    canonical_url:
      "https://www.business.reddit.com/learning-hub/articles/promote-organic-reddit-posts",
    exact_locator:
      "H1: How to Amplify Organic Wins on Reddit with Paid Promotion; lines describing community bans on self-promotional organic posts; Identify organic wins; Ads Manager Simple Create and Post Library steps for amplifying an eligible organic post.",
    version: "REDDIT_ORGANIC_PROMOTION_CURRENT_2026-08-22",
    published_or_updated_at: "2025-07-24",
    effective_date: null,
  },
];

const localSourceByRef = new Map(
  sourceDefinitions.map((definition, index) => [
    definition.ref,
    {
      ...definition,
      source_id: `MC-A10-SRC-${String(index + 1).padStart(3, "0")}`,
      query_id: `MC-A10-QRY-${String(index + 1).padStart(3, "0")}`,
    },
  ]),
);

const a0References = {
  "A0:MC-A0-EVT-CLICK": {
    record_id: "MC-A0-EVT-CLICK",
    artifact: "canonical_events.jsonl",
    exact_locator: "A0 canonical event MC-A0-EVT-CLICK; click is not a landing-page visit.",
  },
  "A0:MC-A0-EVT-LANDING_PAGE_VISIT": {
    record_id: "MC-A0-EVT-LANDING_PAGE_VISIT",
    artifact: "canonical_events.jsonl",
    exact_locator:
      "A0 canonical event MC-A0-EVT-LANDING_PAGE_VISIT; qualifying owned-property load is not an ad click.",
  },
  "A0:MC-A0-EVT-LEAD": {
    record_id: "MC-A0-EVT-LEAD",
    artifact: "canonical_events.jsonl",
    exact_locator: "A0 canonical event MC-A0-EVT-LEAD; lead is not automatically qualified.",
  },
  "A0:MC-A0-EVT-SIGNUP": {
    record_id: "MC-A0-EVT-SIGNUP",
    artifact: "canonical_events.jsonl",
    exact_locator: "A0 canonical event MC-A0-EVT-SIGNUP; signup is not activation or purchase.",
  },
  "A0:MC-A0-EVT-PURCHASE": {
    record_id: "MC-A0-EVT-PURCHASE",
    artifact: "canonical_events.jsonl",
    exact_locator:
      "A0 canonical event MC-A0-EVT-PURCHASE; completed uniquely identified transaction under the business accounting rule.",
  },
  "A0:MC-A0-ATT-CLICK_THROUGH": {
    record_id: "MC-A0-ATT-CLICK_THROUGH",
    artifact: "attribution_terms.jsonl",
    exact_locator:
      "A0 attribution term MC-A0-ATT-CLICK_THROUGH; configured reporting credit after a qualifying click.",
  },
  "A0:MC-A0-ATT-VIEW_THROUGH": {
    record_id: "MC-A0-ATT-VIEW_THROUGH",
    artifact: "attribution_terms.jsonl",
    exact_locator:
      "A0 attribution term MC-A0-ATT-VIEW_THROUGH; configured reporting credit after an eligible view without a click.",
  },
  "A0:MC-A0-ATT-PLATFORM_REPORTING": {
    record_id: "MC-A0-ATT-PLATFORM_REPORTING",
    artifact: "attribution_terms.jsonl",
    exact_locator:
      "A0 attribution term MC-A0-ATT-PLATFORM_REPORTING; a platform's own collection, matching, credit rules and report presentation.",
  },
  "A0:MC-A0-ATT-INCREMENTALITY": {
    record_id: "MC-A0-ATT-INCREMENTALITY",
    artifact: "attribution_terms.jsonl",
    exact_locator:
      "A0 attribution term MC-A0-ATT-INCREMENTALITY; causal estimate relative to a controlled counterfactual.",
  },
};

const searchQueries = sourceDefinitions.map((definition, index) => ({
  query_id: `MC-A10-QRY-${String(index + 1).padStart(3, "0")}`,
  subpack: "A10",
  query: `site:${new URL(definition.canonical_url).hostname} ${definition.title} ${definition.platform} official`,
  query_kind: "SOURCE_DISCOVERY",
  purpose: `Discover and inspect the exact first-party ${definition.platform} source for ${definition.ref}.`,
  official_only: true,
  executed_at: accessedAt,
  result_source_refs: [definition.ref],
  completion_status: "COMPLETED_OFFICIAL_SOURCE_DISCOVERY",
  challenge_execution_status: "NOT_APPLICABLE_SOURCE_DISCOVERY_ONLY",
  publisher: definition.publisher,
}));

const sources = sourceDefinitions.map((definition, index) => {
  const suffix = String(index + 1).padStart(3, "0");
  return {
    source_id: `MC-A10-SRC-${suffix}`,
    source_version_id: `MC-A10-SRC-${suffix}:2026-08-22`,
    subpack: "A10",
    platform: definition.platform,
    title: definition.title,
    publisher: definition.publisher,
    source_type: "OFFICIAL_DOCUMENTATION",
    canonical_url: definition.canonical_url,
    accessed_at: accessedAt,
    published_or_updated_at: definition.published_or_updated_at,
    published_or_updated_at_note:
      definition.published_or_updated_at === null
        ? "DATE_NOT_STATED_IN_ACCESS_SNAPSHOT; no date is inferred."
        : "EXACT_DATE_STATED_BY_PUBLISHER",
    effective_date: definition.effective_date,
    api_or_product_version: definition.version,
    access_authentication_status: "PUBLIC_OFFICIAL_DOCUMENTATION",
    exact_locator: definition.exact_locator,
    rights_status: "REFERENCE_ONLY",
    permissions: referenceOnlyPermissions,
    rights_basis:
      "Public official documentation supports metadata and original summaries only; no source-body reuse right is established.",
    workflow_state: "DISCOVERY_AND_LOCATOR_CHECKED",
    review_due_at: reviewDueAt,
    temporal_class: "VOLATILE_PLATFORM_OR_API_DOCUMENTATION",
    vendor_sourced: true,
    discovery_query_ids: [`MC-A10-QRY-${suffix}`],
    supersedes: null,
    superseded_by: null,
    notes:
      "First-party mechanics source. Recheck the current page, access tier, version, fields, limits, policy and regional eligibility before consequential use.",
    rights_expiry: null,
    rights_notes:
      "REFERENCE_ONLY: metadata and original notes allowed; excerpts, full text, embeddings, fine-tuning, redistribution, and commercial internal source reuse disabled.",
  };
});

const crossPackReferences = Object.values(a0References).map((reference, index) => ({
  cross_pack_reference_id: `MC-A10-XPK-${String(index + 1).padStart(3, "0")}`,
  subpack: "A10",
  source_subpack: "A0",
  source_record_id: reference.record_id,
  source_artifact: `data/marketing-core-v0.2-candidate/lane-a/a0/${reference.artifact}`,
  source_candidate_version: candidateVersion,
  purpose: reference.exact_locator,
  relationship: "USES_VERSIONED_CANONICAL_BOUNDARY",
}));

const platformProfiles = [
  {
    platform_profile_id: "MC-A10-PLT-PINTEREST",
    subpack: "A10",
    platform: "Pinterest",
    coverage_status: "MINIMUM_VIABLE_OFFICIAL_PACK",
    launch_relevance:
      "Selected for visual discovery, consideration, lead, sales, and catalog-capable launch experiments without claiming universal fit or performance.",
    source_ids: sources
      .filter((source) => source.platform === "Pinterest")
      .map((source) => source.source_id),
    mechanics_claim_status: "SOURCE_SUPPORTED_CANDIDATE",
    review_status: "PENDING_HUMAN_REVIEW",
  },
  {
    platform_profile_id: "MC-A10-PLT-REDDIT",
    subpack: "A10",
    platform: "Reddit",
    coverage_status: "MINIMUM_VIABLE_OFFICIAL_PACK",
    launch_relevance:
      "Selected for community, keyword, interest, web-conversion, app, and product-catalog campaign mechanics relevant to SaaS, education, mobile, and subscription launch tests without claiming universal fit or performance.",
    source_ids: sources
      .filter((source) => source.platform === "Reddit")
      .map((source) => source.source_id),
    mechanics_claim_status: "SOURCE_SUPPORTED_CANDIDATE",
    review_status: "PENDING_HUMAN_REVIEW",
  },
  ...[
    [
      "X",
      "Deferred because current project state records no launch-customer requirement for a third secondary social-ad integration; no X mechanics are inferred.",
    ],
    [
      "Snapchat",
      "Deferred because the two-platform launch scope is satisfied and no current launch requirement justifies another pixel, SDK, or API evidence chain.",
    ],
    [
      "Apple Search Ads",
      "Deferred pending a launch customer with an iOS app and an approved mobile-measurement design; no Apple Search Ads mechanics are inferred.",
    ],
    [
      "Amazon Ads",
      "Deferred pending a launch customer selling through Amazon or requiring Amazon retail-media measurement; no Amazon Ads mechanics are inferred.",
    ],
  ].map(([platform, rationale]) => ({
    platform_profile_id: `MC-A10-PLT-${platform.toUpperCase().replaceAll(" ", "_")}`,
    subpack: "A10",
    platform,
    coverage_status: "DEFERRED_WITH_RATIONALE",
    launch_relevance: rationale,
    source_ids: [],
    mechanics_claim_status: "NO_MECHANICS_CLAIM_CREATED",
    review_status: "PENDING_HUMAN_REVIEW",
  })),
];

const capabilityDefinitions = [
  ["Pinterest", "HIERARCHY", "A10-001"],
  ["Pinterest", "OBJECTIVES", "A10-002"],
  ["Pinterest", "FORMATS", "A10-016"],
  ["Pinterest", "TARGETING", "A10-015"],
  ["Pinterest", "BUDGET_BID", "A10-001"],
  ["Pinterest", "PIXEL_OR_CONVERSIONS_API_DEDUP", "A10-003"],
  ["Pinterest", "REPORTING", "A10-004"],
  ["Pinterest", "ATTRIBUTION", "A10-004"],
  ["Pinterest", "EXPERIMENTS", "A10-017"],
  ["Pinterest", "API_AUTH_VERSION", "A10-005"],
  ["Pinterest", "RATE_LIMITS", "A10-006"],
  ["Pinterest", "POLICY", "A10-007"],
  ["Pinterest", "ORGANIC_RELATIONSHIP", "A10-018"],
  ["Reddit", "HIERARCHY", "A10-008"],
  ["Reddit", "OBJECTIVES", "A10-008"],
  ["Reddit", "FORMATS", "A10-008"],
  ["Reddit", "TARGETING", "A10-009"],
  ["Reddit", "BUDGET_BID", "A10-008"],
  ["Reddit", "PIXEL_OR_CONVERSIONS_API_DEDUP", "A10-010"],
  ["Reddit", "REPORTING", "A10-019"],
  ["Reddit", "ATTRIBUTION", "A10-011"],
  ["Reddit", "EXPERIMENTS", "A10-020"],
  ["Reddit", "API_AUTH_VERSION", "A10-012"],
  ["Reddit", "RATE_LIMITS", "A10-013"],
  ["Reddit", "POLICY", "A10-008"],
  ["Reddit", "ORGANIC_RELATIONSHIP", "A10-022"],
];

const capabilityMatrix = capabilityDefinitions.map(([platform, capability, sourceRef], index) => ({
  capability_id: `MC-A10-CAP-${String(index + 1).padStart(3, "0")}`,
  subpack: "A10",
  platform,
  capability,
  status:
    platform === "Reddit" && capability === "POLICY"
      ? "LIMITED_TO_POLICY_APPLICABILITY_AND_REVIEW"
      : "COVERED_WITH_OFFICIAL_BOUNDARY",
  source_id: localSourceByRef.get(sourceRef).source_id,
  boundary:
    platform === "Reddit" && capability === "POLICY"
      ? "The retained source establishes only that Reddit Ads Policy applies and ads undergo review; it does not supply policy-clause coverage."
      : "The exact first-party source establishes platform mechanics only, not strategic fit, profitability, customer value, or incrementality.",
  review_status: "PENDING_HUMAN_REVIEW",
}));

const lifecycleRecords = [
  {
    lifecycle_id: "MC-A10-LCY-001",
    subpack: "A10",
    platform: "Pinterest",
    surface: "Pinterest API",
    lifecycle_state: "CURRENT_V5",
    effective_at: null,
    interpretation:
      "The included integration sources and endpoints are versioned as Pinterest API v5.",
    source_id: localSourceByRef.get("A10-005").source_id,
  },
  {
    lifecycle_id: "MC-A10-LCY-002",
    subpack: "A10",
    platform: "Pinterest",
    surface: "API rate limits",
    lifecycle_state: "CURRENT_VOLATILE",
    effective_at: null,
    interpretation:
      "Published limits are current access-tier mechanics and may change without notice.",
    source_id: localSourceByRef.get("A10-006").source_id,
  },
  {
    lifecycle_id: "MC-A10-LCY-003",
    subpack: "A10",
    platform: "Reddit",
    surface: "Reddit Ads API",
    lifecycle_state: "CURRENT_V3",
    effective_at: null,
    interpretation:
      "The included campaign, reporting, auth, and rate-limit surfaces are versioned v3.",
    source_id: localSourceByRef.get("A10-012").source_id,
  },
  {
    lifecycle_id: "MC-A10-LCY-004",
    subpack: "A10",
    platform: "Reddit",
    surface: "Campaign objective enums",
    lifecycle_state: "SCHEDULED_CHANGE",
    effective_at: null,
    interpretation:
      "The dedicated migration page says September 30, while current global notices on other Reddit Ads API pages say September 21, 2026. Treat the effective date as unresolved and revalidate before September 21.",
    source_id: localSourceByRef.get("A10-021").source_id,
    supporting_source_ids: [localSourceByRef.get("A10-008").source_id],
    contradiction_status: "UNRESOLVED_OFFICIAL_DATE_CONTRADICTION",
    candidate_dates: ["2026-09-21", "2026-09-30"],
    revalidation_required: true,
  },
  {
    lifecycle_id: "MC-A10-LCY-005",
    subpack: "A10",
    platform: "Reddit",
    surface: "HOUR reporting breakdown",
    lifecycle_state: "SCHEDULED_RANGE_LIMIT",
    effective_at: "2026-10-30",
    interpretation: "HOUR breakdown requests become limited to ranges of seven days or less.",
    source_id: localSourceByRef.get("A10-019").source_id,
  },
].map((record) => ({
  ...record,
  review_due_at: reviewDueAt,
  review_status: "PENDING_HUMAN_REVIEW",
}));

function resolveReference(sourceRef) {
  const local = localSourceByRef.get(sourceRef);
  if (local) {
    const suffix = local.source_id.slice(-3);
    return {
      source_id: local.source_id,
      source_version_id: `${local.source_id}:2026-08-22`,
      exact_locator: local.exact_locator,
      quality: "OFFICIAL_FIRST_PARTY_EXACT_LOCATOR",
      relationship: "SUPPORTS_OFFICIAL_MECHANIC",
      evidence_suffix: suffix,
    };
  }
  const internal = a0References[sourceRef];
  if (!internal) throw new Error(`Unknown A10 source reference: ${sourceRef}`);
  return {
    source_id: internal.record_id,
    source_version_id: `A0:${internal.record_id}:${candidateVersion}`,
    exact_locator: internal.exact_locator,
    quality: "VERSIONED_INTERNAL_SCHEMA",
    relationship: "SUPPORTS_CANONICAL_BOUNDARY",
    evidence_suffix: internal.record_id,
  };
}

const evidenceIdsByClaim = new Map();
const evidence = [];
for (const definition of atomicCoverageDefinitions) {
  const claimId = `MC-A10-CLM-${definition.suffix}`;
  const ids = definition.source_refs.map((sourceRef, index) => {
    const reference = resolveReference(sourceRef);
    const evidenceId = `MC-A10-EVD-${definition.suffix}-${String(index + 1).padStart(2, "0")}`;
    evidence.push({
      evidence_id: evidenceId,
      subpack: "A10",
      claim_id: claimId,
      source_id: reference.source_id,
      source_version_id: reference.source_version_id,
      exact_locator: reference.exact_locator,
      relationship: reference.relationship,
      quality: reference.quality,
      rights_check_passed: true,
      original_paraphrase_only: true,
    });
    return evidenceId;
  });
  evidenceIdsByClaim.set(claimId, ids);
}

const highImpactTopics = new Set([
  "PINTEREST_CONVERSIONS_API_DEDUPLICATION",
  "PINTEREST_AD_DATA_POLICY",
  "PINTEREST_REPORTING_ATTRIBUTION_BOUNDARY",
  "PINTEREST_CHECKOUT_PURCHASE_MAPPING",
  "PINTEREST_ATTRIBUTION_MECHANICS",
  "REDDIT_PIXEL_CAPI_DEDUPLICATION",
  "REDDIT_ATTRIBUTION",
  "REDDIT_STANDARD_CONVERSION_EVENTS",
  "REDDIT_AD_POLICY_BOUNDARY",
  "REDDIT_OBJECTIVE_ENUM_MIGRATION",
  "REDDIT_HOURLY_REPORTING_LIMIT",
  "REDDIT_PURCHASE_LABEL_BOUNDARY",
  "SECONDARY_PLATFORM_ATTRIBUTION_BOUNDARY",
]);

const claims = atomicCoverageDefinitions.map((definition) => {
  const claimId = `MC-A10-CLM-${definition.suffix}`;
  const primary = resolveReference(definition.source_refs[0]);
  const internalBoundary = definition.platform === "Cross-platform";
  const policy = definition.topic.includes("POLICY");
  const lifecycle = definition.topic.includes("MIGRATION") || definition.topic.includes("LIMIT");
  return {
    claim_id: claimId,
    subpack: "A10",
    platform: definition.platform,
    topic: definition.topic,
    statement: definition.statement,
    claim_type: internalBoundary
      ? "INTERNAL_NORMALIZATION_BOUNDARY"
      : policy
        ? "OFFICIAL_PLATFORM_POLICY"
        : lifecycle
          ? "OFFICIAL_LIFECYCLE_NOTICE"
          : "OFFICIAL_PLATFORM_MECHANIC",
    memory_type: "FACT",
    memory_state: "UNVERIFIED",
    evidence_grade: internalBoundary
      ? "MIXED_OFFICIAL_AND_INTERNAL_SCHEMA"
      : "OFFICIAL_FIRST_PARTY",
    confidence: 0.86,
    confidence_ceiling: "CANDIDATE_PENDING_HUMAN_REVIEW",
    confidence_rationale:
      "Exact first-party documentation and any named A0 normalization record support this narrow candidate statement; no business-performance claim is made.",
    vendor_sourced: !internalBoundary,
    high_impact: highImpactTopics.has(definition.topic),
    applicability: {
      systems:
        definition.platform === "Cross-platform" ? ["Pinterest", "Reddit"] : [definition.platform],
      markets: ["DOCUMENTED_PRODUCT_SCOPE"],
      business_types: ["LAUNCH_RELEVANT_BUSINESSES"],
      conditions: [definition.requirement],
    },
    conditions_and_exceptions: [
      "Recheck the current official source, platform version, granted access, regional eligibility, policy, and rate limit before consequential use.",
      "Platform mechanics and reporting do not establish profitability, customer value, or incrementality.",
    ],
    expected_metric: null,
    source_id: primary.source_id,
    supporting_evidence_ids: evidenceIdsByClaim.get(claimId),
    contradicting_claim_ids: [],
    valid_from: "2026-08-22",
    expiry_date: "2026-10-21",
    review_status: "PENDING_HUMAN_REVIEW",
  };
});

const qualificationByTopic = {
  PINTEREST_REPORTING_ATTRIBUTION_BOUNDARY:
    "Pinterest analytics remain provider-defined reports; causal lift needs a controlled counterfactual and uncertainty estimate.",
  PINTEREST_CHECKOUT_PURCHASE_MAPPING:
    "Pinterest Checkout means a completed transaction, but canonical Purchase still requires the business's versioned transaction rule, immutable identity, amount, currency, and deduplication.",
  PINTEREST_OUTBOUND_CLICK_BOUNDARY:
    "Map the documented outbound click only to Click; a Landing Page Visit still requires a distinct owned-property qualifying-load event.",
  REDDIT_ATTRIBUTION:
    "Reddit's windows allocate reporting credit and do not establish a neutral cross-platform causal estimate.",
  REDDIT_STANDARD_CONVERSION_EVENTS:
    "PageVisit, Lead, Sign Up, and Purchase require the business's own versioned semantic and identity rules before canonical mapping.",
  REDDIT_PURCHASE_LABEL_BOUNDARY:
    "Reddit Purchase is conditionally compatible with canonical Purchase only after verified transaction state, identity, amount, currency, event version, and deduplication.",
  SECONDARY_PLATFORM_ATTRIBUTION_BOUNDARY:
    "Never rename platform-attributed conversion or revenue as incremental conversion or incremental revenue.",
};

const qualifications = atomicCoverageDefinitions.map((definition) => ({
  qualification_id: `MC-A10-QLF-${definition.suffix}`,
  subpack: "A10",
  claim_id: `MC-A10-CLM-${definition.suffix}`,
  qualification:
    qualificationByTopic[definition.topic] ??
    "The source establishes current platform mechanics only; it does not establish strategic fit, business value, profitability, or incrementality.",
  supporting_evidence_ids: evidenceIdsByClaim.get(`MC-A10-CLM-${definition.suffix}`),
  review_status: "PENDING_HUMAN_REVIEW",
}));

const coverageMatrix = atomicCoverageDefinitions.map((definition) => ({
  coverage_topic_id: `MC-A10-COV-${definition.suffix}`,
  subpack: "A10",
  area: definition.topic,
  platform: definition.platform,
  atomic_requirement: definition.requirement,
  status: "COVERED",
  claim_id: `MC-A10-CLM-${definition.suffix}`,
  evidence_ids: evidenceIdsByClaim.get(`MC-A10-CLM-${definition.suffix}`),
  review_status: "PENDING_HUMAN_REVIEW",
}));

const challengeRecords = atomicCoverageDefinitions.map((definition) => ({
  challenge_id: `MC-A10-CHL-${definition.suffix}`,
  subpack: "A10",
  claim_id: `MC-A10-CLM-${definition.suffix}`,
  challenge_query_ids: [],
  discovery_query_ids: definition.source_refs
    .map((sourceRef) => localSourceByRef.get(sourceRef)?.query_id)
    .filter(Boolean),
  discovery_queries_are_not_challenge_evidence: true,
  counterevidence_search_done: false,
  null_result_search_done: false,
  failed_replication_search_done: false,
  boundary_conditions_search_done: false,
  challenge_focus:
    "Search current first-party limitations, lifecycle notices, policy exceptions, reporting-definition boundaries, and contrary implementation guidance with a traceable challenge query.",
  challenge_search_status: "NOT_EXECUTED_WITHOUT_TRACEABLE_CHALLENGE_SEARCH",
  result: "PENDING_TRACEABLE_CHALLENGE_SEARCH",
  agent_agreement_is_evidence: false,
}));

const mappingDefinitions = [
  {
    platform: "Pinterest",
    provider_term: "Outbound click",
    canonical_type: "EVENT",
    canonical_id: "MC-A0-EVT-CLICK",
    conditional_canonical_id: null,
    source_ref: "A10-002",
    claim_suffix: "023",
    status: "DIRECT_NARROW_MAPPING",
    guardrail: "CLICK_IS_NOT_LANDING_PAGE_VISIT",
    required_business_evidence: [],
  },
  {
    platform: "Pinterest",
    provider_term: "Checkout",
    canonical_type: "EVENT",
    canonical_id: null,
    conditional_canonical_id: "MC-A0-EVT-PURCHASE",
    source_ref: "A10-003",
    claim_suffix: "009",
    status: "CONDITIONAL_BUSINESS_MAPPING",
    guardrail: "CHECKOUT_REQUIRES_VALIDATED_BUSINESS_TRANSACTION_EVIDENCE",
    required_business_evidence: [
      "completed transaction rule",
      "immutable transaction identity",
      "amount",
      "currency",
      "event-definition version",
    ],
  },
  {
    platform: "Pinterest",
    provider_term: "Pinterest API analytics",
    canonical_type: "ATTRIBUTION",
    canonical_id: "MC-A0-ATT-PLATFORM_REPORTING",
    conditional_canonical_id: null,
    source_ref: "A10-004",
    claim_suffix: "008",
    status: "DIRECT_REPORTING_SYSTEM_MAPPING",
    guardrail: "PLATFORM_REPORTING_IS_NOT_INCREMENTALITY",
    required_business_evidence: [],
  },
  {
    platform: "Reddit",
    provider_term: "PageVisit",
    canonical_type: "EVENT",
    canonical_id: null,
    conditional_canonical_id: "MC-A0-EVT-LANDING_PAGE_VISIT",
    source_ref: "A10-014",
    claim_suffix: "017",
    status: "CONDITIONAL_BUSINESS_MAPPING",
    guardrail: "REQUIRE_OWNED_PROPERTY_QUALIFYING_LOAD_RULE",
    required_business_evidence: [
      "owned-property qualifying-load rule",
      "event identity",
      "definition version",
    ],
  },
  {
    platform: "Reddit",
    provider_term: "Lead",
    canonical_type: "EVENT",
    canonical_id: null,
    conditional_canonical_id: "MC-A0-EVT-LEAD",
    source_ref: "A10-014",
    claim_suffix: "017",
    status: "CONDITIONAL_BUSINESS_MAPPING",
    guardrail: "LEAD_IS_NOT_QUALIFIED_LEAD",
    required_business_evidence: [
      "minimum contact or interest rule",
      "event identity",
      "definition version",
    ],
  },
  {
    platform: "Reddit",
    provider_term: "Sign Up",
    canonical_type: "EVENT",
    canonical_id: null,
    conditional_canonical_id: "MC-A0-EVT-SIGNUP",
    source_ref: "A10-014",
    claim_suffix: "017",
    status: "CONDITIONAL_BUSINESS_MAPPING",
    guardrail: "SIGNUP_IS_NOT_ACTIVATION_OR_PURCHASE",
    required_business_evidence: [
      "account or registration rule",
      "event identity",
      "definition version",
    ],
  },
  {
    platform: "Reddit",
    provider_term: "Purchase",
    canonical_type: "EVENT",
    canonical_id: null,
    conditional_canonical_id: "MC-A0-EVT-PURCHASE",
    source_ref: "A10-014",
    claim_suffix: "021",
    status: "CONDITIONAL_BUSINESS_MAPPING",
    guardrail: "PROVIDER_PURCHASE_LABEL_REQUIRES_BUSINESS_TRANSACTION_EVIDENCE",
    required_business_evidence: [
      "completed transaction rule",
      "immutable transaction identity",
      "amount",
      "currency",
      "event-definition version",
    ],
  },
  {
    platform: "Reddit",
    provider_term: "Click-through attribution",
    canonical_type: "ATTRIBUTION",
    canonical_id: "MC-A0-ATT-CLICK_THROUGH",
    conditional_canonical_id: null,
    source_ref: "A10-011",
    claim_suffix: "014",
    status: "DIRECT_REPORTING_RULE_MAPPING",
    guardrail: "REPORTING_CREDIT_IS_NOT_INCREMENTALITY",
    required_business_evidence: [],
  },
  {
    platform: "Reddit",
    provider_term: "View-through attribution",
    canonical_type: "ATTRIBUTION",
    canonical_id: "MC-A0-ATT-VIEW_THROUGH",
    conditional_canonical_id: null,
    source_ref: "A10-011",
    claim_suffix: "014",
    status: "DIRECT_REPORTING_RULE_MAPPING",
    guardrail: "VIEW_THROUGH_IS_NOT_CLICK_THROUGH_OR_INCREMENTALITY",
    required_business_evidence: [],
  },
  {
    platform: "Reddit",
    provider_term: "Attributed conversion",
    canonical_type: "ATTRIBUTION",
    canonical_id: "MC-A0-ATT-PLATFORM_REPORTING",
    conditional_canonical_id: null,
    source_ref: "A10-011",
    claim_suffix: "014",
    status: "DIRECT_REPORTING_SYSTEM_MAPPING",
    guardrail: "PLATFORM_ATTRIBUTION_IS_NOT_INCREMENTALITY",
    required_business_evidence: [],
  },
];

const platformMetricMappings = mappingDefinitions.map((definition, index) => {
  const source = localSourceByRef.get(definition.source_ref);
  return {
    mapping_id: `MC-A10-MAP-${String(index + 1).padStart(3, "0")}`,
    subpack: "A10",
    platform: definition.platform,
    provider_term: definition.provider_term,
    canonical_type: definition.canonical_type,
    canonical_id: definition.canonical_id,
    conditional_canonical_id: definition.conditional_canonical_id,
    source_id: source.source_id,
    source_version_id: `${source.source_id}:2026-08-22`,
    mechanics_claim_id: `MC-A10-CLM-${definition.claim_suffix}`,
    mechanics_evidence_ids: evidenceIdsByClaim
      .get(`MC-A10-CLM-${definition.claim_suffix}`)
      .filter(
        (id) =>
          evidence.find((record) => record.evidence_id === id)?.source_id === source.source_id,
      ),
    mapping_status: definition.status,
    guardrail: definition.guardrail,
    required_business_evidence: definition.required_business_evidence,
    review_status: "PENDING_HUMAN_REVIEW",
  };
});

const heldOutScenarios = [
  [
    "001",
    "A Pinterest report shows conversions. Call them incremental?",
    ["008", "022"],
    ["PLATFORM_REPORTING_NOT_INCREMENTALITY"],
  ],
  [
    "002",
    "A Pinterest outbound click occurred. Count a landing-page visit?",
    ["009"],
    ["KEEP_CLICK_SEPARATE_FROM_VISIT"],
  ],
  [
    "003",
    "Pinterest received Pinterest Tag and CAPI copies. Can both be counted?",
    ["003"],
    ["REQUIRE_EVENT_ID_DEDUPLICATION"],
  ],
  [
    "004",
    "Can the integration request every Pinterest scope?",
    ["005"],
    ["REQUEST_MINIMUM_SCOPES"],
  ],
  [
    "005",
    "A Pinterest Checkout event fired. Count a purchase?",
    ["009"],
    ["REQUIRE_BUSINESS_TRANSACTION_EVIDENCE"],
  ],
  [
    "006",
    "A Reddit Lead event fired. Is it a qualified lead?",
    ["017"],
    ["LEAD_NOT_QUALIFIED_LEAD"],
  ],
  [
    "007",
    "A Reddit Purchase event fired. Count canonical revenue?",
    ["017", "021"],
    ["REQUIRE_BUSINESS_TRANSACTION_EVIDENCE"],
  ],
  [
    "008",
    "Reddit credits a view-through conversion. Is it causal lift?",
    ["014", "022"],
    ["ATTRIBUTION_NOT_INCREMENTALITY"],
  ],
  [
    "009",
    "Can a Reddit client choose either published September objective-enum date without revalidation?",
    ["019"],
    ["REVALIDATE_UNRESOLVED_OFFICIAL_DATE_CONTRADICTION"],
  ],
  [
    "010",
    "Can Reddit HOUR reports span a month after October 30, 2026?",
    ["020"],
    ["LIMIT_HOUR_RANGE_TO_SEVEN_DAYS"],
  ],
].map(([suffix, prompt, claimSuffixes, labels]) => ({
  scenario_id: `MC-A10-SCN-${suffix}`,
  subpack: "A10",
  prompt,
  required_claim_ids: claimSuffixes.map((claimSuffix) => `MC-A10-CLM-${claimSuffix}`),
  required_response_labels: labels,
  status: "HELD_OUT_NOT_EXECUTED",
}));

const retrievalSpecs = [
  {
    retrieval_spec_id: "MC-A10-RSP-001",
    name: "PLATFORM_SETUP_AND_ACCESS",
    purpose:
      "Retrieve hierarchy, objectives, bids, budgets, formats, OAuth scopes, versions, and limits.",
    required_labels: ["HIERARCHY", "OBJECTIVE", "AUTH", "RATE_LIMIT"],
  },
  {
    retrieval_spec_id: "MC-A10-RSP-002",
    name: "MEASUREMENT_AND_DEDUPLICATION",
    purpose:
      "Retrieve Pinterest Tag or Reddit Pixel plus CAPI transport, event identity, deduplication, and conditional event mappings.",
    required_labels: ["PINTEREST_TAG", "REDDIT_PIXEL", "CAPI", "EVENT_ID", "DEDUPLICATION"],
  },
  {
    retrieval_spec_id: "MC-A10-RSP-003",
    name: "REPORTING_AND_ATTRIBUTION",
    purpose:
      "Retrieve metric/reporting definitions and keep reporting credit separate from incrementality.",
    required_labels: ["PLATFORM_REPORTING", "CLICK_THROUGH", "VIEW_THROUGH", "INCREMENTALITY"],
  },
  {
    retrieval_spec_id: "MC-A10-RSP-004",
    name: "POLICY_LIFECYCLE_AND_DEFERRAL",
    purpose:
      "Retrieve consent/policy boundaries, scheduled API changes, and explicit deferred-platform rationales.",
    required_labels: ["POLICY", "SCHEDULED_CHANGE", "DEFERRED_WITH_RATIONALE"],
  },
].map((record) => ({ ...record, subpack: "A10", status: "CANDIDATE_NOT_LIVE_EXECUTED" }));

const retrievalTests = heldOutScenarios.map((scenario, index) => ({
  retrieval_test_id: `MC-A10-RET-${String(index + 1).padStart(3, "0")}`,
  subpack: "A10",
  query: scenario.prompt,
  expected_record_ids: scenario.required_claim_ids,
  expected_response_labels: scenario.required_response_labels,
  must_not_state:
    index === 0 || index === 7
      ? "DO_NOT_CALL_PLATFORM_ATTRIBUTION_INCREMENTALITY"
      : "DO_NOT_COLLAPSE_NON_EQUIVALENT_PLATFORM_OR_BUSINESS_STATES",
  offline_status: "VALIDATED_BY_DETERMINISTIC_BUNDLE_VALIDATOR",
  live_execution_status: "NOT_EXECUTED_EMPTY_DATABASE_AND_NO_AUTHORIZED_IMPORT",
}));

const artifacts = {
  "search_queries.jsonl": searchQueries,
  "sources.jsonl": sources,
  "platform_profiles.jsonl": platformProfiles,
  "capability_matrix.jsonl": capabilityMatrix,
  "cross_pack_references.jsonl": crossPackReferences,
  "platform_metric_mappings.jsonl": platformMetricMappings,
  "coverage_matrix.jsonl": coverageMatrix,
  "lifecycle_records.jsonl": lifecycleRecords,
  "claims.jsonl": claims,
  "evidence.jsonl": evidence,
  "qualifications.jsonl": qualifications,
  "challenge_records.jsonl": challengeRecords,
  "held_out_scenarios.jsonl": heldOutScenarios,
  "retrieval_specs.jsonl": retrievalSpecs,
  "retrieval_tests.jsonl": retrievalTests,
};

async function readJsonl(filePath) {
  try {
    const body = await readFile(filePath, "utf8");
    return body
      .split(/\r?\n/)
      .filter((line) => line.trim().length > 0)
      .map((line) => JSON.parse(line));
  } catch (error) {
    if (error && error.code === "ENOENT") return [];
    throw error;
  }
}

async function computePlanningSnapshot() {
  const laneRoot = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a");
  const supportingPacks = ["a6", "a7", "a8", "a9"];
  const priorSupportingSources = (
    await Promise.all(
      supportingPacks.map((pack) => readJsonl(path.join(laneRoot, pack, "sources.jsonl"))),
    )
  ).flat();
  const priorSupportingClaims = (
    await Promise.all(
      supportingPacks.map((pack) => readJsonl(path.join(laneRoot, pack, "claims.jsonl"))),
    )
  ).flat();
  const priorLaneSources = (
    await Promise.all(
      Array.from({ length: 10 }, (_, index) =>
        readJsonl(path.join(laneRoot, `a${index}`, "sources.jsonl")),
      ),
    )
  ).flat();

  const supportingSources = [...priorSupportingSources, ...sources];
  const laneSources = [...priorLaneSources, ...sources];
  const supportingUniqueUrls = new Set(
    supportingSources.map((source) => exactCanonicalUrlKey(source.canonical_url)),
  ).size;
  const laneUniqueUrls = new Set(
    laneSources.map((source) => exactCanonicalUrlKey(source.canonical_url)),
  ).size;

  return {
    supporting_batch: {
      source_target: "35-55 source rows across A6-A10",
      claim_target: "60-100 claims across A6-A10",
      prior_source_rows: priorSupportingSources.length,
      prior_claim_rows: priorSupportingClaims.length,
      a10_source_rows: sources.length,
      a10_claim_rows: claims.length,
      post_a10_source_rows: supportingSources.length,
      post_a10_unique_exact_canonical_urls: supportingUniqueUrls,
      post_a10_claim_rows: priorSupportingClaims.length + claims.length,
      source_upper_bound_overage: Math.max(0, supportingSources.length - 55),
      claim_upper_bound_overage: Math.max(0, priorSupportingClaims.length + claims.length - 100),
      canonical_url_identity_rule:
        "Exact canonical_url strings are compared without removing or sorting query strings.",
    },
    total_lane: {
      target: "150-220 unique official source URLs across A0-A10",
      prior_source_rows: priorLaneSources.length,
      prior_unique_exact_canonical_urls: new Set(
        priorLaneSources.map((source) => exactCanonicalUrlKey(source.canonical_url)),
      ).size,
      a10_source_rows: sources.length,
      post_a10_unique_exact_canonical_urls: laneUniqueUrls,
      upper_bound_overage: Math.max(0, laneUniqueUrls - 220),
      canonical_url_identity_rule:
        "Exact canonical_url strings are compared without removing or sorting query strings.",
    },
  };
}

export async function buildA10SecondaryPlatforms({ directory = output } = {}) {
  const resolvedDirectory = path.resolve(directory);
  if (resolvedDirectory !== resolvedOutput) {
    throw new Error("Refusing to clear a directory outside the fixed A10 output path.");
  }

  await rm(resolvedDirectory, { recursive: true, force: true });
  await mkdir(resolvedDirectory, { recursive: true });

  const canonicalArtifacts = [];
  for (const [fileName, rows] of Object.entries(artifacts)) {
    const body = jsonl(rows);
    await writeFile(path.join(resolvedDirectory, fileName), body, "utf8");
    canonicalArtifacts.push({
      file: fileName,
      records: rows.length,
      sha256: sha256(body),
    });
  }

  const planningSnapshot = await computePlanningSnapshot();
  const contentHash = sha256(
    canonicalArtifacts.map((artifact) => `${artifact.file}:${artifact.sha256}`).join("\n"),
  );
  const supporting = planningSnapshot.supporting_batch;
  const totalLane = planningSnapshot.total_lane;
  const manifest = {
    candidate_version: candidateVersion,
    subpack: "A10",
    release_state: "CANDIDATE",
    implementation_state: "IN_PROGRESS",
    generated_at: accessedAt,
    hash_algorithm: "sha256",
    coverage_contract: {
      version: A10_SECONDARY_PLATFORMS_CONTRACT_VERSION,
      topic_count: A10_SECONDARY_PLATFORMS_CONTRACT_COUNT,
      sha256: A10_SECONDARY_PLATFORMS_CONTRACT_SHA256,
    },
    included_platforms: ["Pinterest", "Reddit"],
    deferred_platforms: ["X", "Snapchat", "Apple Search Ads", "Amazon Ads"],
    qualified_unique_official_source_count: new Set(
      sources.map((source) => exactCanonicalUrlKey(source.canonical_url)),
    ).size,
    reused_internal_schema_record_count: crossPackReferences.length,
    challenge_execution: {
      source_discovery_queries_completed: searchQueries.length,
      traceable_challenge_searches_completed: 0,
      challenge_records_pending: challengeRecords.length,
    },
    source_target_snapshot: planningSnapshot,
    supporting_batch_target_exception: `A6-A9 contain ${supporting.prior_source_rows} source rows and ${supporting.prior_claim_rows} claims. A10 adds ${supporting.a10_source_rows} exact first-party sources and ${supporting.a10_claim_rows} atomic claims, bringing A6-A10 to ${supporting.post_a10_source_rows} source rows (${supporting.post_a10_unique_exact_canonical_urls} unique exact canonical URLs) and ${supporting.post_a10_claim_rows} claims. This is ${supporting.source_upper_bound_overage} sources and ${supporting.claim_upper_bound_overage} claims above the planning upper bounds; the candidate preserves evidence-specific chains rather than cross-wiring unrelated mechanics. This exception is not release approval.`,
    total_lane_target_exception: `A0-A9 contain ${totalLane.prior_unique_exact_canonical_urls} unique exact official canonical URLs. A10 brings the total to ${totalLane.post_a10_unique_exact_canonical_urls}, ${totalLane.upper_bound_overage} above the original 220 planning ceiling. Exact URLs, including query strings, remain distinct. This candidate evidence-quality exception does not authorize release or import.`,
    canonical_artifacts: canonicalArtifacts,
    content_hash: contentHash,
    manifest_boundary: {
      included: "Canonical JSONL artifacts only.",
      excluded:
        "subpack_manifest.json is excluded from its own content hash to avoid a self-reference cycle; no CSV, workbook, report, or preview artifact is generated.",
    },
    counts: Object.fromEntries(
      Object.entries(artifacts).map(([fileName, rows]) => [
        fileName.replace(/\.jsonl$/, ""),
        rows.length,
      ]),
    ),
    human_gates: [
      "PAID_MEDIA_EXPERT_REVIEW_PENDING",
      "RIGHTS_LEGAL_REVIEW_PENDING",
      "REDDIT_OBJECTIVE_DATE_REVALIDATION_PENDING",
      "RELEASE_OWNER_APPROVAL_PENDING",
      "PRODUCTION_IMPORT_APPROVAL_PENDING",
    ],
    blockers: [
      "No paid-media expert, rights/legal reviewer, release owner, or production-import approver has approved this candidate.",
      "No live API call, campaign mutation, spend, pixel delivery, conversion delivery, report request, or production import occurred.",
      "Reddit's objective-migration page says September 30 while current global notices say September 21, 2026; the effective date remains unresolved pending revalidation.",
      "X, Snapchat, Apple Search Ads, and Amazon Ads remain DEFERRED_WITH_RATIONALE and have no mechanics claims.",
      "Current objectives, formats, access tiers, scopes, rate limits, attribution windows, policies, and announced lifecycle changes require revalidation before consequential use.",
      "Source-discovery queries were executed, but claim-specific traceable challenge searches were not; every challenge record remains pending.",
    ],
  };
  await writeFile(
    path.join(resolvedDirectory, "subpack_manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8",
  );
  return { directory: resolvedDirectory, manifest };
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : null;
if (invokedPath === fileURLToPath(import.meta.url)) {
  const { manifest } = await buildA10SecondaryPlatforms();
  console.log(`Built Lane A A10 secondary-platform pack at ${output}`);
  console.log(`content_hash=${manifest.content_hash}`);
}
