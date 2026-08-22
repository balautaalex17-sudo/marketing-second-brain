import { createHash } from "node:crypto";

export const A10_SECONDARY_PLATFORMS_CONTRACT_VERSION = "A10_SECONDARY_PLATFORMS_V1";

// Each entry is one narrow candidate claim. `source_refs` names either an A10
// first-party page or a versioned A0 normalization record. Multiple references
// are used only when a platform mechanic and its canonical boundary are both
// required by the statement.
export const atomicCoverageDefinitions = [
  {
    suffix: "001",
    topic: "PINTEREST_HIERARCHY_BUDGET_SCHEDULE",
    platform: "Pinterest",
    requirement: "Campaign, ad-group, and ad hierarchy with budgets and schedules",
    source_refs: ["A10-001"],
    statement:
      "Pinterest API campaigns contain ad groups and ads; campaign or ad-group settings govern documented budgets, bids, targeting, and schedules, with campaign schedules constraining child schedules.",
  },
  {
    suffix: "002",
    topic: "PINTEREST_OBJECTIVES_BIDDING",
    platform: "Pinterest",
    requirement: "Objectives, bidding, and eligible creative sources by objective",
    source_refs: ["A10-002"],
    statement:
      "Pinterest documents Brand awareness, Video completion, Consideration, Leads, and Sales objectives with objective-specific Performance+ or custom bidding options and Pins or Product Catalog creative sources where supported.",
  },
  {
    suffix: "003",
    topic: "PINTEREST_CONVERSIONS_API_DEDUPLICATION",
    platform: "Pinterest",
    requirement: "Server event transport, authentication, and deduplication",
    source_refs: ["A10-003"],
    statement:
      "Pinterest's v5 Send conversions endpoint accepts web, app, and offline events and requires an event_id that is also used to deduplicate events sent through the Conversions API and Pinterest tracking.",
  },
  {
    suffix: "004",
    topic: "PINTEREST_REPORTING",
    platform: "Pinterest",
    requirement: "API reporting levels and metric definitions",
    source_refs: ["A10-004"],
    statement:
      "Pinterest API v5 provides analytics endpoints for ad accounts, campaigns, ad groups, ads, targeting, and product groups, and exposes metric definitions that identify API names, categories, and Ads Manager display names.",
  },
  {
    suffix: "005",
    topic: "PINTEREST_OAUTH_SCOPES",
    platform: "Pinterest",
    requirement: "OAuth, tokens, and least-privilege scopes",
    source_refs: ["A10-005"],
    statement:
      "Pinterest API v5 uses OAuth access tokens and entity scopes such as ads:read and ads:write; integrations should request the minimum scopes needed and keep tokens out of code and repositories.",
  },
  {
    suffix: "006",
    topic: "PINTEREST_RATE_LIMITS",
    platform: "Pinterest",
    requirement: "Access-tier and endpoint-category rate limits",
    source_refs: ["A10-006"],
    statement:
      "Pinterest applies universal and endpoint-category rate limits that differ by Trial versus Standard access, publishes separate ads analytics, conversion, read, and write categories, and warns that limits can change without notice.",
  },
  {
    suffix: "007",
    topic: "PINTEREST_AD_DATA_POLICY",
    platform: "Pinterest",
    requirement: "Targeting, consent, opt-out, and sensitive-data policy",
    source_refs: ["A10-007"],
    statement:
      "Pinterest's advertising guidelines prohibit sensitive-category targeting and require legally required disclosure and consent for ad data, designated identifier fields, and honoring behavioral-advertising opt-outs.",
  },
  {
    suffix: "008",
    topic: "PINTEREST_REPORTING_ATTRIBUTION_BOUNDARY",
    platform: "Pinterest",
    requirement: "Pinterest reporting versus causal incrementality",
    source_refs: ["A10-004", "A0:MC-A0-ATT-PLATFORM_REPORTING", "A0:MC-A0-ATT-INCREMENTALITY"],
    statement:
      "Pinterest API analytics are platform reporting under A0 and must not be interpreted as causal incrementality without a controlled counterfactual design.",
  },
  {
    suffix: "009",
    topic: "PINTEREST_CHECKOUT_PURCHASE_MAPPING",
    platform: "Pinterest",
    requirement: "Checkout event normalization after business transaction validation",
    source_refs: ["A10-003", "A0:MC-A0-EVT-PURCHASE"],
    statement:
      "Pinterest defines the checkout conversion event as tracking people who complete transactions; it maps conditionally to the A0 Purchase event only after the business validates its completed-transaction rule, immutable transaction identity, amount, currency, and event-definition version.",
  },
  {
    suffix: "010",
    topic: "REDDIT_HIERARCHY",
    platform: "Reddit",
    requirement: "Ad account, campaign, ad group, post, and ad hierarchy",
    source_refs: ["A10-008"],
    statement:
      "Reddit Ads API v3 creates campaigns under an ad account, ad groups under campaigns, structured posts for creative content, and ads that reference an ad group and post.",
  },
  {
    suffix: "011",
    topic: "REDDIT_OBJECTIVES_BUDGET_BID_FORMATS",
    platform: "Reddit",
    requirement: "Objectives, campaign budget optimization, bids, and formats",
    source_refs: ["A10-008"],
    statement:
      "Reddit's campaign setup guide documents objective-specific campaign examples, campaign-budget optimization or ad-group budgets, bid inheritance, and image, video, carousel, free-form, promoted-post, and catalog-ad construction paths.",
  },
  {
    suffix: "012",
    topic: "REDDIT_TARGETING",
    platform: "Reddit",
    requirement: "Saved, custom, community, keyword, interest, demographic, and device audiences",
    source_refs: ["A10-009"],
    statement:
      "Reddit Audience Manager supports saved and custom audiences with keyword, community, interest, inclusion or exclusion, location, gender, and device controls, while Housing, Employment, and Credit ads have documented targeting restrictions.",
  },
  {
    suffix: "013",
    topic: "REDDIT_PIXEL_CAPI_DEDUPLICATION",
    platform: "Reddit",
    requirement: "Pixel and server conversion transport with deduplication",
    source_refs: ["A10-010"],
    statement:
      "Reddit CAPI accepts server-side desktop, mobile, app, and offline events, and Reddit requires event deduplication when the Reddit Pixel and CAPI send the same channel's event together.",
  },
  {
    suffix: "014",
    topic: "REDDIT_ATTRIBUTION",
    platform: "Reddit",
    requirement: "Click-through and view-through attribution types and windows",
    source_refs: [
      "A10-011",
      "A0:MC-A0-ATT-CLICK_THROUGH",
      "A0:MC-A0-ATT-VIEW_THROUGH",
      "A0:MC-A0-ATT-PLATFORM_REPORTING",
    ],
    statement:
      "Reddit offers click-through or combined view-through and click-through attribution with configurable 1-, 7-, or 28-day windows and a rule that the view window cannot exceed the click window; these are platform reporting-credit rules.",
  },
  {
    suffix: "015",
    topic: "REDDIT_API_AUTH_VERSION",
    platform: "Reddit",
    requirement: "Ads API version, OAuth, and scopes",
    source_refs: ["A10-012"],
    statement:
      "Reddit Ads API v3 requires an OAuth access token and separates adsread, adsedit, adsconversions, and adsdatadeletion scopes; a refresh token is used only for a refreshable permanent authorization, while temporary authorization cannot be refreshed.",
  },
  {
    suffix: "016",
    topic: "REDDIT_RATE_LIMITS",
    platform: "Reddit",
    requirement: "Endpoint-group quotas, headers, and CAPI exception",
    source_refs: ["A10-013"],
    statement:
      "Reddit Ads API v3 pools quotas by endpoint group and authorized application instance, exposes standard rate-limit state for most groups, and documents separate CAPI limits without the standard rate-limit headers.",
  },
  {
    suffix: "017",
    topic: "REDDIT_STANDARD_CONVERSION_EVENTS",
    platform: "Reddit",
    requirement: "Standard event names and semantic boundaries",
    source_refs: ["A10-014"],
    statement:
      "Reddit documents PageVisit, ViewContent, Search, AddToCart, AddToWishlist, Purchase, Lead, and Sign Up standard conversion events, while the event label alone does not establish the business's canonical outcome rule.",
  },
  {
    suffix: "018",
    topic: "REDDIT_AD_POLICY_BOUNDARY",
    platform: "Reddit",
    requirement: "Ads API terms and advertising-policy review",
    source_refs: ["A10-008"],
    statement:
      "Reddit states that ads created through the Ads API are subject to the Ads API Terms and Ads Policy and undergo review before delivery.",
  },
  {
    suffix: "019",
    topic: "REDDIT_OBJECTIVE_ENUM_MIGRATION",
    platform: "Reddit",
    requirement: "Scheduled campaign-objective enum change",
    source_refs: ["A10-021", "A10-008"],
    statement:
      "Reddit's campaign-objective migration page says the new objective values roll out on September 30, while current global notices on other Reddit Ads API pages say September 21, 2026; the unresolved official contradiction requires revalidation before either date is used operationally.",
  },
  {
    suffix: "020",
    topic: "REDDIT_HOURLY_REPORTING_LIMIT",
    platform: "Reddit",
    requirement: "Scheduled HOUR-breakdown range limit",
    source_refs: ["A10-019"],
    statement:
      "Reddit announces that, starting October 30, 2026, reports using the HOUR breakdown are limited to date ranges of seven days or less.",
  },
  {
    suffix: "021",
    topic: "REDDIT_PURCHASE_LABEL_BOUNDARY",
    platform: "Reddit",
    requirement: "Reddit Purchase event label versus canonical purchase",
    source_refs: ["A10-014", "A0:MC-A0-EVT-PURCHASE"],
    statement:
      "Reddit's Purchase event maps conditionally to the A0 Purchase event only after the business verifies the configured completed-transaction rule, immutable transaction identity, amount, currency, and event-definition version.",
  },
  {
    suffix: "022",
    topic: "SECONDARY_PLATFORM_ATTRIBUTION_BOUNDARY",
    platform: "Cross-platform",
    requirement: "Platform attribution versus incrementality",
    source_refs: [
      "A0:MC-A0-ATT-PLATFORM_REPORTING",
      "A0:MC-A0-ATT-INCREMENTALITY",
      "A10-004",
      "A10-011",
    ],
    statement:
      "Pinterest or Reddit attributed conversions remain platform reporting and cannot be relabeled as incremental conversions or incremental revenue without a controlled counterfactual estimate.",
  },
  {
    suffix: "023",
    topic: "PINTEREST_OUTBOUND_CLICK_BOUNDARY",
    platform: "Pinterest",
    requirement: "Outbound-click normalization without visit merging",
    source_refs: ["A10-002", "A0:MC-A0-EVT-CLICK", "A0:MC-A0-EVT-LANDING_PAGE_VISIT"],
    statement:
      "A documented Pinterest outbound click maps narrowly to the A0 Click event and must not be merged with an A0 Landing Page Visit, which requires the separate qualifying-load rule.",
  },
  {
    suffix: "024",
    topic: "PINTEREST_TARGETING_AUDIENCES",
    platform: "Pinterest",
    requirement: "Ad-group targeting and audience controls",
    source_refs: ["A10-015"],
    statement:
      "Pinterest ad-group targeting uses targeting_spec and documents interest, keyword, demographic, placement, and Performance+ controls, with documented filters combined according to the API's AND conditions.",
  },
  {
    suffix: "025",
    topic: "PINTEREST_FORMAT_SPECIFICATIONS",
    platform: "Pinterest",
    requirement: "Current Pinterest paid-ad formats and specifications",
    source_refs: ["A10-016"],
    statement:
      "Pinterest's current ad specifications cover standard image, standard-width and max-width video, shopping, and collections ads, including format-specific media and placement constraints.",
  },
  {
    suffix: "026",
    topic: "PINTEREST_ATTRIBUTION_MECHANICS",
    platform: "Pinterest",
    requirement: "Pinterest conversion attribution windows and reporting-time controls",
    source_refs: ["A10-004"],
    statement:
      "Pinterest reporting accepts separate click, engagement, and view attribution-window parameters, a conversion_report_time choice between interaction or conversion-event time, and INDIVIDUAL or HOUSEHOLD attribution types.",
  },
  {
    suffix: "027",
    topic: "PINTEREST_EXPERIMENTS",
    platform: "Pinterest",
    requirement: "Native A/B test setup mechanics",
    source_refs: ["A10-017"],
    statement:
      "Pinterest Ads Manager A/B tests compare versions that differ by one strategy variable, support up to four versions, and link each version to one campaign with one primary strategy type.",
  },
  {
    suffix: "028",
    topic: "PINTEREST_ORGANIC_PAID_RELATIONSHIP",
    platform: "Pinterest",
    requirement: "Paid-ad versus organic-Pin relationship boundary",
    source_refs: ["A10-018"],
    statement:
      "Pinterest states that ads are Pins people see; that shared Pin object does not make paid delivery, attributed results, or ad spend an organic outcome.",
  },
  {
    suffix: "029",
    topic: "REDDIT_REPORTING_MECHANICS",
    platform: "Reddit",
    requirement: "Ads API report endpoint, breakdown, field, and time-zone mechanics",
    source_refs: ["A10-019"],
    statement:
      "Reddit Ads API v3 generates reports with POST /ad_accounts/{ad_account_id}/reports from requested fields and up to three breakdowns, or four when country and region are used, with UTC as the default time zone unless time_zone_id is set.",
  },
  {
    suffix: "030",
    topic: "REDDIT_EXPERIMENTS",
    platform: "Reddit",
    requirement: "Native split-test creation mechanics without vendor performance claims",
    source_refs: ["A10-020"],
    statement:
      "Reddit's Experiments dashboard creates a split test from a control campaign or ad group and auto-generates a treatment version except for documented templates; this records mechanics only and no vendor performance claim.",
  },
  {
    suffix: "031",
    topic: "REDDIT_ORGANIC_PAID_RELATIONSHIP",
    platform: "Reddit",
    requirement: "Organic community-post and promoted-post boundary",
    source_refs: ["A10-022"],
    statement:
      "Reddit distinguishes organic community participation from paid promotion: communities may ban self-promotional organic posts, while an eligible organic post can be selected from the Ads Manager Post Library and amplified as a promoted post.",
  },
];

Object.freeze(atomicCoverageDefinitions);

export const A10_SECONDARY_PLATFORMS_CONTRACT_COUNT = atomicCoverageDefinitions.length;
export const A10_SECONDARY_PLATFORMS_CONTRACT_SHA256 = createHash("sha256")
  .update(JSON.stringify(atomicCoverageDefinitions))
  .digest("hex");
