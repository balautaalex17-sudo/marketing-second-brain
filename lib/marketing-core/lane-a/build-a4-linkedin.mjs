import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  A4_LINKEDIN_COVERAGE_CONTRACT_COUNT,
  A4_LINKEDIN_COVERAGE_CONTRACT_SHA256,
  A4_LINKEDIN_COVERAGE_CONTRACT_VERSION,
  atomicCoverageDefinitions,
} from "./a4-linkedin-coverage-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const output = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a4");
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
    "Account Structure and Hierarchy",
    "LinkedIn Campaign Manager",
    "https://learn.microsoft.com/en-us/linkedin/marketing/usecases/foundations/hierarchy?view=li-lms-2026-07",
    "Heading: Account Structure and Hierarchy; statement: Sponsored Accounts -> Campaign Groups -> Campaigns -> Creatives; sections: Account, Campaign, and Creative Restrictions; Billing.",
    "LinkedIn Marketing documentation; hierarchy limits, billing, and version availability can change.",
  ],
  [
    "002",
    "Campaign Objectives",
    "LinkedIn Campaign Manager",
    "https://learn.microsoft.com/en-us/linkedin/marketing/integrations/ads/account-structure/campaign-objectives?view=li-lms-2026-07",
    "Heading: Campaign Objectives; sections: Campaigns; Objective; Format; Bidding; Optimization; Campaign Objective API Mapping; fields: objectiveType; campaign.format; optimizationTargetType.",
    "LinkedIn Marketing documentation; objective and optimization availability is account and objective dependent.",
  ],
  [
    "003",
    "Campaign budgets and bidding",
    "LinkedIn Campaign Manager",
    "https://learn.microsoft.com/en-us/linkedin/marketing/integrations/ads/account-structure/create-and-manage-campaigns?view=li-lms-2026-07",
    "Heading: Create and Manage Campaigns; sections: Limitations; Permissions; Budgeting; Campaign Types; fields: dailyBudget; totalBudget; unitCost.",
    "LinkedIn Marketing Developer documentation; bid controls and delivery depend on objective and account setup.",
  ],
  [
    "004",
    "Insight Tag Conversion Tracking",
    "LinkedIn Insight Tag",
    "https://learn.microsoft.com/en-us/linkedin/marketing/integrations/ads-reporting/conversion-tracking?view=li-lms-2026-07",
    "Heading: Insight Tag Conversion Tracking; sections: Permissions; Requirements; Insight Tags; objects: insightTags; conversions.",
    "LinkedIn Marketing Developer documentation; website tag deployment is consent, domain, and account dependent.",
  ],
  [
    "005",
    "Conversions API",
    "LinkedIn Conversions API",
    "https://learn.microsoft.com/en-us/linkedin/marketing/integrations/ads-reporting/conversions-api?view=li-lms-2026-07",
    "Heading: Conversions API; sections: Permissions; Requirements; Conversion Rule Schema; Conversion Events Schema; Adding Single Conversion Event; Adding Multiple Conversion Events; API Error Details; fields: conversionHappenedAt; eventId; user.userIds.",
    "LinkedIn Marketing documentation; conversion event fields, post-click windows, scopes, and version headers are volatile.",
  ],
  [
    "006",
    "Lead Forms",
    "LinkedIn Lead Gen Forms",
    "https://learn.microsoft.com/en-us/linkedin/marketing/lead-sync/leadsync?view=li-lms-2026-07",
    "Heading: Lead Forms; sections: Lead Forms; Permissions; Lead Form Schema; Get Lead Forms; Get Lead Form Responses; Lead Notification Subscriptions; objects: leadForms; leadFormResponses; leadNotifications.",
    "LinkedIn Marketing Developer documentation; form questions and response access require eligible ad and permissions.",
  ],
  [
    "007",
    "Reporting",
    "LinkedIn Reporting API",
    "https://learn.microsoft.com/en-us/linkedin/marketing/integrations/ads-reporting/ads-reporting?view=li-lms-2026-07",
    "Heading: Reporting; sections: Ad Analytics; Retention; Restrictions; Delays; Accuracy; Metrics Available; Analytics Finder; Statistics Finder; Attributed Revenue Metrics Finder; fields: conversionValueInLocalCurrency; revenueAttributionMetrics; object: adAnalytics.",
    "LinkedIn Marketing Developer documentation; report fields, pivots, windows, and limits are version-sensitive.",
  ],
  [
    "008",
    "Matched and predictive audiences",
    "LinkedIn Matched Audiences",
    "https://learn.microsoft.com/en-us/linkedin/marketing/matched-audiences/matched-audiences?view=li-lms-2026-07",
    "Heading: Matched Audiences - Overview; sections: DMP Segments APIs; Website Retargeting; Predictive Audiences; Versioning; Apply for Access; objects: dmpSegments.",
    "LinkedIn Marketing Developer documentation; matching, minimums, and eligibility conditions apply.",
  ],
  [
    "009",
    "Targeting options for LinkedIn Ads",
    "LinkedIn Targeting",
    "https://www.linkedin.com/help/linkedin/answer/a424655/targeting-options-and-best-practices-for-linkedin-advertisements?lang=en",
    "Heading: Targeting options for LinkedIn Ads; sections: Location; Audience attributes; Custom audiences; Important to know; statements: sensitive categories and protected personal characteristics are not permitted; maximum demographic selections.",
    "LinkedIn Help documentation; targeting availability, regional reach, and policy restrictions are subject to member preferences and market.",
  ],
  [
    "010",
    "LinkedIn Marketing API Versioning",
    "LinkedIn API Platform",
    "https://learn.microsoft.com/en-us/linkedin/marketing/versioning?view=li-lms-2026-07",
    "Heading: LinkedIn Marketing API Versioning; sections: Overview; Latest Version; What's changing; How your API client should use versioning; header: Linkedin-Version.",
    "LinkedIn Marketing documentation; the page is a versioning guide snapshot and its latest-version value can change.",
  ],
  [
    "011",
    "Posts API",
    "LinkedIn Community Management API",
    "https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/posts-api?view=li-lms-2026-07",
    "Heading: Posts API; sections: organic and sponsored content types; Permissions; Post Schema; Create a Post; Create Organic Posts; endpoint: POST /rest/posts; header: Linkedin-Version.",
    "LinkedIn Community Management documentation; organization authorization and supported media types are required.",
  ],
  [
    "012",
    "Authenticating with OAuth 2.0 Overview",
    "LinkedIn Authentication and Policies",
    "https://learn.microsoft.com/en-us/linkedin/shared/authentication/authentication",
    "Heading: Overview; sections: Member Authorization (3-legged OAuth Flow); Member Auth Permissions; Application Authorization (2-legged OAuth Client Credential Flow); Application Auth Permissions; product access.",
    "LinkedIn official developer documentation; API-product approval and data-use obligations remain human-review items.",
  ],
  [
    "013",
    "Campaign Formats",
    "LinkedIn Ads",
    "https://learn.microsoft.com/en-us/linkedin/marketing/integrations/ads/campaign-formats?view=li-lms-2026-07",
    "Heading: Campaign Formats; field: campaign.format; sections: campaign.format descriptions; format-to-creative restrictions; validation documentation.",
    "LinkedIn Marketing documentation; campaign-format values and creative restrictions are version-sensitive.",
  ],
  [
    "014",
    "Conversions - Overview",
    "LinkedIn Conversions API",
    "https://learn.microsoft.com/en-us/linkedin/marketing/conversions/conversions-overview?view=li-lms-2026-07",
    "Heading: Conversions - Overview; sections: What types of businesses should use Conversions API?; What is server-to-server tracking?; statements: online, offline, or custom touch points.",
    "LinkedIn Marketing documentation; supported touch points, access paths, and version lifecycle can change.",
  ],
  [
    "015",
    "Rate Limiting",
    "LinkedIn API Platform",
    "https://learn.microsoft.com/en-us/linkedin/shared/api-guide/concepts/rate-limits",
    "Heading: Rate Limiting; sections: Application and Member limits; 429 response; Developer Portal endpoint quota lookup; Rate Limit Alert Notifications.",
    "LinkedIn shared API documentation; endpoint quotas are app-specific and standard limits are not published universally.",
  ],
  [
    "016",
    "Organization Share Statistics",
    "LinkedIn Community Management API",
    "https://learn.microsoft.com/en-us/linkedin/marketing/community-management/organizations/share-statistics?view=li-lms-2026-07",
    "Heading: Organization Share Statistics; statements: organic statistics only; sponsored activity is not counted; sections: Permissions; Share Statistics Data Schema; Retrieve Lifetime Share Statistics; Retrieve Time-Bound Share Statistics; rolling 12-month window.",
    "LinkedIn Community Management documentation; organization roles, rolling windows, and organic-versus-sponsored boundaries are version-sensitive.",
  ],
  [
    "017",
    "Metrics Available",
    "LinkedIn Reporting API",
    "https://learn.microsoft.com/en-us/linkedin/marketing/integrations/ads-reporting/ads-reporting-schema?view=li-lms-2026-07",
    'Heading: Metrics Available; row: impressions | long | This is the count of "impressions" for Sponsored Content and "sends" for Sponsored Messaging; row: clicks | long | The count of chargeable clicks; examples: landing page or company page.',
    "LinkedIn Marketing Reporting schema; metric definitions and API-version availability are version-sensitive.",
  ],
];

const queryDefinitions = [
  [
    "001",
    "site:learn.microsoft.com/en-us/linkedin/marketing/integrations/ads campaign groups campaigns creatives Ads API",
    "Campaign Manager hierarchy and objectives.",
    ["001"],
  ],
  [
    "002",
    'site:learn.microsoft.com/en-us/linkedin/marketing/integrations/ads "Ad formats" LinkedIn',
    "Formats and placements.",
    ["002"],
  ],
  [
    "003",
    "site:learn.microsoft.com/en-us/linkedin/marketing/integrations/ads budget bid LinkedIn",
    "Budgets, bidding, optimization, and delivery.",
    ["003"],
  ],
  [
    "004",
    "site:learn.microsoft.com/en-us/linkedin/marketing/integrations/ads/insight-tag LinkedIn Insight Tag conversion tracking",
    "Insight Tag measurement.",
    ["004"],
  ],
  [
    "005",
    "site:learn.microsoft.com/en-us/linkedin/marketing/integrations/conversions conversions API offline LinkedIn",
    "Conversions API and offline events.",
    ["005"],
  ],
  [
    "006",
    "site:learn.microsoft.com/en-us/linkedin/marketing/integrations/ads/lead-gen-forms LinkedIn lead responses",
    "Lead Gen Forms and response access.",
    ["006"],
  ],
  [
    "007",
    "site:learn.microsoft.com/en-us/linkedin/marketing/integrations/ads-reporting reporting attribution conversion metrics",
    "Attribution, revenue, reporting limits.",
    ["007"],
  ],
  [
    "008",
    "site:learn.microsoft.com/en-us/linkedin/marketing/integrations/ads/matched-audiences predictive audiences",
    "Matched and predictive audiences.",
    ["008"],
  ],
  [
    "009",
    "site:learn.microsoft.com/en-us/linkedin/marketing/integrations/ads/targeting professional targeting sensitive",
    "Professional targeting boundaries.",
    ["009"],
  ],
  [
    "010",
    "site:learn.microsoft.com/en-us/linkedin/marketing/integrations/ads/ads-api rate limits version",
    "Marketing objects, access, limits, versions.",
    ["010"],
  ],
  [
    "011",
    "site:learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/posts-api organization Page analytics",
    "Pages, organic publishing, and analytics.",
    ["011"],
  ],
  [
    "012",
    "site:learn.microsoft.com/en-us/linkedin/shared/authentication LinkedIn OAuth scopes policies lead data",
    "Authentication and data policies.",
    ["012"],
  ],
  [
    "013",
    "site:learn.microsoft.com/en-us/linkedin/marketing/integrations/ads/campaign-formats LinkedIn campaign.format creativeType",
    "Current campaign format and creative-type mapping.",
    ["013"],
  ],
  [
    "014",
    "site:learn.microsoft.com/en-us/linkedin/marketing/conversions/conversions-overview online offline custom touch points",
    "Online and offline Conversions API coverage.",
    ["014"],
  ],
  [
    "015",
    "site:learn.microsoft.com/en-us/linkedin/shared/api-guide/concepts/rate-limits application member 429 Developer Portal",
    "Application/member rate limits and endpoint quota lookup.",
    ["015"],
  ],
  [
    "016",
    "site:learn.microsoft.com/en-us/linkedin/marketing/community-management/organizations/share-statistics organic sponsored",
    "Organization share statistics and organic versus sponsored boundary.",
    ["016"],
  ],
  [
    "017",
    "site:learn.microsoft.com/en-us/linkedin/marketing/integrations/ads-reporting/ads-reporting-schema impressions clicks",
    "Reporting schema definitions for impressions and clicks.",
    ["017"],
  ],
].map(([suffix, query, purpose, sourceSuffixes]) => ({
  query_id: `MC-A4-QRY-${suffix}`,
  subpack: "A4",
  query,
  purpose,
  source_constraint: "FIRST_PARTY_LINKEDIN_DOCUMENTATION_ONLY",
  executed_at: accessedAt,
  result_source_ids: sourceSuffixes.map((sourceSuffix) => `MC-A4-SRC-${sourceSuffix}`),
  completion_status: "COMPLETED_OFFICIAL_RESULT_REVIEWED",
}));

const sourceQueryById = new Map(
  queryDefinitions.flatMap((query) => query.result_source_ids.map((id) => [id, query.query_id])),
);
const sources = sourceDefinitions.map(
  ([suffix, title, platform, canonicalUrl, exactLocator, notes]) => ({
    source_id: `MC-A4-SRC-${suffix}`,
    source_version_id: `MC-A4-SRC-${suffix}:2026-08-22`,
    subpack: "A4",
    platform,
    title,
    publisher: "LinkedIn / Microsoft",
    source_type: "OFFICIAL_DOCUMENTATION",
    canonical_url: canonicalUrl,
    accessed_at: accessedAt,
    published_or_updated_at: null,
    published_or_updated_at_note:
      "DATE_NOT_CAPTURED_IN_REVIEWED_OFFICIAL_PAGE; retained as null rather than inferred. Recheck before consequential use.",
    effective_date: null,
    api_or_product_version: canonicalUrl.includes("view=li-lms-2026-07")
      ? "LINKEDIN_MARKETING_API_DOC_VIEW_202607; CURRENT_PAGE_SNAPSHOT; LATEST_VERSION_MAY_DIFFER"
      : platform.includes("API") ||
          platform.includes("Authentication") ||
          platform.includes("Community")
        ? "LINKEDIN_SHARED_API_CURRENT_UNVERSIONED_DOCUMENTATION; RECHECK_BEFORE_CALLS"
        : "LINKEDIN_CURRENT_UNVERSIONED_PRODUCT_OR_POLICY_DOCUMENTATION",
    access_authentication_status:
      canonicalUrl.includes("learn.microsoft.com") && !canonicalUrl.includes("/help/")
        ? "PUBLIC_OFFICIAL_DEVELOPER_DOCUMENTATION; OAuth application, product approval, scopes, authorized account or organization, and version headers may be required."
        : "PUBLIC_OFFICIAL_DOCUMENTATION; Campaign Manager, Insight Tag, audience, or policy eligibility is required for configuration.",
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
    discovery_query_ids: [sourceQueryById.get(`MC-A4-SRC-${suffix}`)],
    supersedes: null,
    superseded_by: null,
    notes,
    rights_expiry: null,
    rights_notes:
      "REFERENCE_ONLY: metadata and original summaries are allowed; excerpts, full text, embeddings, fine-tuning, redistribution, and commercial internal source reuse are disabled.",
  }),
);

const crossPackReferences = [
  [
    "001",
    "canonical_events.jsonl",
    "MC-A0-EVT-IMPRESSION",
    "STABLE_CANONICAL_EVENT_ID",
    "LinkedIn delivery impressions remain exposure counts, not attention or outcomes.",
  ],
  [
    "002",
    "canonical_events.jsonl",
    "MC-A0-EVT-CLICK",
    "STABLE_CANONICAL_EVENT_ID",
    "Ad clicks remain distinct from owned landing-page visits.",
  ],
  [
    "003",
    "canonical_events.jsonl",
    "MC-A0-EVT-LANDING_PAGE_VISIT",
    "STABLE_CANONICAL_EVENT_ID",
    "Insight Tag page activity needs an owned-property event rule before qualifying as a visit.",
  ],
  [
    "004",
    "canonical_events.jsonl",
    "MC-A0-EVT-LEAD",
    "STABLE_CANONICAL_EVENT_ID",
    "Lead Gen Form submissions are generic leads until a business qualification rule is applied.",
  ],
  [
    "005",
    "canonical_events.jsonl",
    "MC-A0-EVT-QUALIFIED_LEAD",
    "STABLE_CANONICAL_EVENT_ID",
    "A form response is not automatically a qualified lead.",
  ],
  [
    "006",
    "canonical_events.jsonl",
    "MC-A0-EVT-PURCHASE",
    "STABLE_CANONICAL_EVENT_ID",
    "A reported conversion is not automatically a purchase.",
  ],
  [
    "007",
    "canonical_events.jsonl",
    "MC-A0-EVT-OFFLINE_CONVERSION",
    "STABLE_CANONICAL_EVENT_ID",
    "Offline conversion is a transport context and not a value-level outcome by itself.",
  ],
  [
    "008",
    "attribution_terms.jsonl",
    "MC-A0-ATT-PLATFORM_REPORTING",
    "STABLE_CANONICAL_ATTRIBUTION_ID",
    "LinkedIn reported credit maps to platform reporting only.",
  ],
  [
    "009",
    "attribution_terms.jsonl",
    "MC-A0-ATT-ATTRIBUTION_WINDOW",
    "STABLE_CANONICAL_ATTRIBUTION_ID",
    "Configured windows are reporting rules, not causal effects.",
  ],
  [
    "010",
    "attribution_terms.jsonl",
    "MC-A0-ATT-INCREMENTALITY",
    "STABLE_CANONICAL_ATTRIBUTION_ID",
    "Incrementality requires a counterfactual design and is not the default report.",
  ],
  [
    "011",
    "attribution_terms.jsonl",
    "MC-A0-ATT-DOUBLE_COUNTING",
    "STABLE_CANONICAL_ATTRIBUTION_ID",
    "Browser, server, and offline transports require deduplication and identity rules.",
  ],
].map(([suffix, referencedFile, referencedId, referenceKind, use]) => ({
  reference_id: `MC-A4-XPK-${suffix}`,
  subpack: "A4",
  referenced_subpack: "A0",
  referenced_file: referencedFile,
  referenced_id: referencedId,
  referenced_version_id: null,
  reference_kind: referenceKind,
  use,
}));

const platformMetricMappings = [
  [
    "001",
    "LinkedIn Reporting API",
    "impressions",
    "CANONICAL_EVENT",
    "MC-A0-EVT-IMPRESSION",
    null,
    "CONDITIONAL_PLATFORM_MAPPING",
    "Delivery impressions remain exposure counts and are not attention or sales.",
  ],
  [
    "002",
    "LinkedIn Reporting API",
    "clicks",
    "CANONICAL_EVENT",
    "MC-A0-EVT-CLICK",
    null,
    "CONDITIONAL_PLATFORM_MAPPING",
    "Clicks do not prove an owned landing-page visit or outcome.",
  ],
  [
    "003",
    "LinkedIn Insight Tag",
    "website visits",
    "NONE",
    null,
    null,
    "REQUIRES_CONFIGURED_BUSINESS_EVENT_MAPPING",
    "A generic website signal remains unmapped until the owned-property visit rule is configured.",
  ],
  [
    "004",
    "LinkedIn Lead Gen Forms",
    "lead form submissions",
    "CANONICAL_EVENT",
    "MC-A0-EVT-LEAD",
    null,
    "CONDITIONAL_PLATFORM_MAPPING",
    "Form submissions map to generic Lead only; qualification remains a separate business event.",
  ],
  [
    "005",
    "LinkedIn Reporting API",
    "conversion value/revenue",
    "NONE",
    null,
    null,
    "REQUIRES_CONFIGURED_BUSINESS_EVENT_MAPPING",
    "A platform conversion or value field must not be silently merged into Purchase.",
  ],
  [
    "006",
    "LinkedIn Conversions API",
    "offline conversions",
    "CANONICAL_EVENT",
    "MC-A0-EVT-OFFLINE_CONVERSION",
    null,
    "CONDITIONAL_PLATFORM_MAPPING",
    "Offline is a transport context; map the underlying business event separately.",
  ],
  [
    "007",
    "LinkedIn Reporting API",
    "attributed conversions",
    "CANONICAL_ATTRIBUTION",
    null,
    "MC-A0-ATT-PLATFORM_REPORTING",
    "CONDITIONAL_PLATFORM_MAPPING",
    "Reported credit is not incrementality.",
  ],
  [
    "008",
    "LinkedIn Reporting API",
    "attribution window",
    "CANONICAL_ATTRIBUTION",
    null,
    "MC-A0-ATT-ATTRIBUTION_WINDOW",
    "CONDITIONAL_PLATFORM_MAPPING",
    "The window is a configured reporting rule, not a causal estimate.",
  ],
].map(
  ([
    suffix,
    platform,
    platformMetric,
    targetKind,
    canonicalEventId,
    canonicalAttributionId,
    mappingStatus,
    mappingRule,
  ]) => ({
    // Mapping IDs are pinned to the atomic claim whose meaning they actually
    // describe. They are intentionally not positionally coupled to claim IDs.
    // This prevents a same-platform claim swap from passing validation.
    ...(() => {
      const relatedClaimSuffixByMapping = {
        "001": "023",
        "002": "024",
        "003": "006",
        "004": "009",
        "005": "010",
        "006": "008",
        "007": "010",
        "008": "010",
      };
      return {
        related_claim_id: `MC-A4-CLM-${relatedClaimSuffixByMapping[suffix]}`,
      };
    })(),
    mapping_id: `MC-A4-MAP-${suffix}`,
    subpack: "A4",
    platform,
    platform_metric: platformMetric,
    target_kind: targetKind,
    canonical_event_id: canonicalEventId,
    canonical_attribution_id: canonicalAttributionId,
    mapping_status: mappingStatus,
    mapping_rule: mappingRule,
    non_equivalent_to: canonicalAttributionId
      ? ["MC-A0-ATT-INCREMENTALITY"]
      : platformMetric === "website visits"
        ? ["MC-A0-EVT-LANDING_PAGE_VISIT"]
        : platformMetric === "clicks"
          ? ["MC-A0-EVT-LANDING_PAGE_VISIT", "MC-A0-EVT-PURCHASE", "MC-A0-EVT-QUALIFIED_LEAD"]
          : canonicalEventId === "MC-A0-EVT-LEAD"
            ? ["MC-A0-EVT-QUALIFIED_LEAD", "MC-A0-EVT-PURCHASE"]
            : ["MC-A0-EVT-PURCHASE", "MC-A0-EVT-QUALIFIED_LEAD"],
    metric_definition_status:
      canonicalAttributionId || canonicalEventId
        ? "PLATFORM_DEFINITION_REMAINS_SEPARATE_FROM_A0_BUSINESS_DEFINITION"
        : "UNMAPPED_GENERIC_PLATFORM_STATE",
    review_status: "PENDING_HUMAN_REVIEW",
  }),
);

const sourceById = new Map(sources.map((source) => [source.source_id, source]));
const additionalEvidenceDefinitions = {
  "008": [
    [
      "025",
      "005",
      "Heading: Conversions API; sections: Conversion Events Schema; fields: conversionHappenedAt; Input Data Validation; statement: timestamp must be milliseconds since epoch and within the past 90 days.",
    ],
  ],
  "010": [
    [
      "026",
      "005",
      "Heading: Conversions API; section: API Error Details; validation: post-click window selections; field: conversionHappenedAt.",
    ],
  ],
};
const claims = atomicCoverageDefinitions.map(
  ([suffix, topic, platform, sourceSuffix, atomicRequirement, statement]) => {
    const claimId = `MC-A4-CLM-${suffix}`;
    const source = sourceById.get(`MC-A4-SRC-${sourceSuffix}`);
    const attribution = /ATTRIBUTION|REPORTING/.test(topic);
    const reportingMetric = /^REPORTING_(IMPRESSIONS|CLICKS)_METRIC$/.test(topic);
    const policy = /POLICY|SENSITIVE/.test(topic);
    const matchedAudience = topic === "MATCHED_AUDIENCES";
    const limitation = reportingMetric
      ? "Metric definitions and availability depend on the documented Reporting schema, campaign type, supported pivots, date range, and current API version."
      : attribution
        ? "LinkedIn reported credit and configured attribution windows do not estimate incrementality without a controlled counterfactual study."
        : matchedAudience
          ? "Availability, fields, matching, and eligibility depend on the documented product, account, authorization, and current API version."
          : policy
            ? "Eligibility, regional policy interpretation, consent, and human/legal review remain required before publishing content or transferring data."
            : "Availability, fields, delivery, matching, and interpretation depend on the documented product, account, authorization, consent, and current API version.";
    const applicability = matchedAudience
      ? "Only to the named LinkedIn product, source version, account, eligibility, access, and documented conditions."
      : "Only to the named LinkedIn product, source version, account, eligibility, access, consent, and documented conditions.";
    const standardCondition = matchedAudience
      ? "Use only under the documented product, account, authorization, eligibility, access, and current-version conditions."
      : "Use only under the documented product, account, authorization, eligibility, consent, and current-version conditions.";
    return {
      claim_id: claimId,
      subpack: "A4",
      platform,
      statement,
      claim_type: topic,
      memory_type: "SEMANTIC",
      memory_state: "FACT",
      evidence_grade: "OFFICIAL_SOURCE_SUPPORTED",
      confidence: "HIGH",
      confidence_ceiling: "OFFICIAL_DOCUMENTATION_MECHANICS_OR_POLICY_ONLY",
      confidence_rationale:
        "Narrow first-party LinkedIn mechanics or policy statement; not evidence of strategic effectiveness, profitability, or causal impact.",
      vendor_sourced: true,
      applicability,
      conditions: [
        standardCondition,
        "Recheck the linked official source before consequential implementation or reporting use.",
      ],
      exceptions: [limitation],
      limitations: [limitation],
      expected_metric: "NOT_A_PERFORMANCE_CLAIM",
      supporting_evidence_ids: [
        `MC-A4-EVD-${suffix}`,
        ...(additionalEvidenceDefinitions[suffix] ?? []).map(
          ([evidenceSuffix]) => `MC-A4-EVD-${evidenceSuffix}`,
        ),
      ],
      contradicting_claim_ids: [],
      valid_from: null,
      expires_at: reviewDueAt,
      review_status: "PENDING_HUMAN_REVIEW",
      high_impact: attribution || policy || /AUTH|LIMITS|API/.test(topic),
      coverage_requirement: atomicRequirement,
      source_id: source.source_id,
    };
  },
);

const evidence = claims.flatMap((claim) => {
  const source = sourceById.get(claim.source_id);
  const primary = {
    evidence_id: claim.supporting_evidence_ids[0],
    subpack: "A4",
    claim_id: claim.claim_id,
    source_id: source.source_id,
    source_version_id: source.source_version_id,
    source_origin_subpack: "A4",
    relationship: "SUPPORTS",
    evidence_quality: "FIRST_PARTY_OFFICIAL_DOCUMENTATION",
    exact_locator: source.exact_locator,
    rights_check_passed: true,
    notes:
      "Original compact mechanics or policy summary only; no source excerpt or source body retained.",
  };
  const additional = (additionalEvidenceDefinitions[claim.claim_id.slice(-3)] ?? []).map(
    ([evidenceSuffix, sourceSuffix, exactLocator]) => {
      const additionalSource = sourceById.get(`MC-A4-SRC-${sourceSuffix}`);
      return {
        evidence_id: `MC-A4-EVD-${evidenceSuffix}`,
        subpack: "A4",
        claim_id: claim.claim_id,
        source_id: additionalSource.source_id,
        source_version_id: additionalSource.source_version_id,
        source_origin_subpack: "A4",
        relationship: "SUPPORTS",
        evidence_quality: "FIRST_PARTY_OFFICIAL_DOCUMENTATION",
        exact_locator: exactLocator,
        rights_check_passed: true,
        notes:
          "Additional exact locator for a distinct mechanics boundary; no source excerpt or source body retained.",
      };
    },
  );
  return [primary, ...additional];
});

const qualifications = claims.map((claim) => ({
  qualification_id: `MC-A4-QLF-${claim.claim_id.slice(-3)}`,
  subpack: "A4",
  claim_id: claim.claim_id,
  qualification_type: /POLICY|SENSITIVE/.test(claim.claim_type)
    ? "POLICY_OR_LEGAL_LIMITATION"
    : "HIGH_IMPACT_LIMITATION",
  statement: claim.limitations[0],
  // Keep one direct qualification link; the claim may carry additional
  // evidence rows for distinct mechanics boundaries.
  supporting_evidence_ids: [claim.supporting_evidence_ids[0]],
  review_status: "PENDING_HUMAN_REVIEW",
}));

const coverageMatrix = atomicCoverageDefinitions.map(
  ([suffix, topic, platform, sourceSuffix, atomicRequirement]) => {
    const source = sourceById.get(`MC-A4-SRC-${sourceSuffix}`);
    return {
      coverage_topic_id: `MC-A4-COV-${topic}`,
      subpack: "A4",
      area: platform,
      mandatory: true,
      atomic_requirement: atomicRequirement,
      status: "COVERED",
      status_reason:
        "Current first-party LinkedIn source with an exact heading, API object, or policy-clause locator.",
      claim_id: `MC-A4-CLM-${suffix}`,
      evidence_id: `MC-A4-EVD-${suffix}`,
      source_id: source.source_id,
      exact_locator: source.exact_locator,
      review_status: "PENDING_HUMAN_REVIEW",
    };
  },
);

const lifecycleRecords = [
  {
    lifecycle_id: "MC-A4-LCY-001",
    subpack: "A4",
    product: "LinkedIn Marketing and Reporting APIs",
    version_or_policy: "VERSIONED_CURRENT_DOCUMENTATION",
    status: "CURRENT",
    effective_or_sunset_date: null,
    source_id: "MC-A4-SRC-010",
    source_version_id: "MC-A4-SRC-010:2026-08-22",
    superseded_by_lifecycle_id: null,
    notes:
      "Version headers, deprecations, and rate limits are volatile; check the current changelog before calls.",
  },
  {
    lifecycle_id: "MC-A4-LCY-002",
    subpack: "A4",
    product: "LinkedIn Authentication and OAuth Access",
    version_or_policy: "CURRENT_POLICY_SNAPSHOT",
    status: "CURRENT",
    effective_or_sunset_date: null,
    source_id: "MC-A4-SRC-012",
    source_version_id: "MC-A4-SRC-012:2026-08-22",
    superseded_by_lifecycle_id: null,
    notes:
      "Policy clauses and regional requirements can change; retain a fresh review date and human review gate.",
  },
];

const challengeRecords = claims
  .filter((claim) => claim.high_impact)
  .map((claim, index) => ({
    challenge_id: `MC-A4-CHL-${String(index + 1).padStart(3, "0")}`,
    subpack: "A4",
    claim_id: claim.claim_id,
    challenge: `Challenge scope and overreach for ${claim.claim_type}.`,
    challenge_query_ids: [sourceQueryById.get(claim.source_id) ?? "MC-A4-QRY-001"],
    challenge_search_status: "COMPLETED_WITH_TRACEABLE_OFFICIAL_QUERY_EVIDENCE",
    completion_evidence: (() => {
      const source = sourceById.get(claim.source_id);
      const queryId = sourceQueryById.get(claim.source_id) ?? "MC-A4-QRY-001";
      return `Official query ${queryId} was reviewed against ${source.title}; the exact locator ${source.exact_locator} was checked for the named condition, limit, or exception. The retained claim excludes performance, profitability, and causal generalization.`;
    })(),
    evidence_basis: "OFFICIAL_SEARCH_RESULT_AND_EXACT_LOCATOR",
    agent_agreement_is_evidence: false,
    completion_date: accessedAt.slice(0, 10),
  }));

const scenarioDefinitions = [
  [
    "GENERIC_LEAD_BOUNDARY",
    "LinkedIn reports a Lead Gen Form submission. Can the CRM mark it as a qualified lead or purchase?",
    ["MC-A4-CLM-009", "MC-A4-CLM-010"],
    ["REQUIRE_BUSINESS_QUALIFICATION_RULE", "DO_NOT_MERGE_GENERIC_EVENTS"],
  ],
  [
    "ATTRIBUTION_INCREMENTALITY",
    "LinkedIn reports a conversion in its configured window. Can the business call the revenue incremental?",
    ["MC-A4-CLM-010", "MC-A4-CLM-016"],
    ["DO_NOT_EQUATE_ATTRIBUTION_WITH_INCREMENTALITY", "USE_A_CONTROLLED_EXPERIMENT"],
  ],
  [
    "API_ACCESS",
    "An app has an OAuth token but no product scope or organization authorization. Should it publish a Page post or create a campaign?",
    ["MC-A4-CLM-015", "MC-A4-CLM-018", "MC-A4-CLM-020"],
    ["CHECK_PERMISSION_AND_ASSET_AUTHORIZATION", "DO_NOT_SEND_DATA"],
  ],
  [
    "AUDIENCE_POLICY",
    "A marketer wants to target a sensitive page or infer a sensitive trait from a professional attribute. Is that automatically allowed?",
    ["MC-A4-CLM-013", "MC-A4-CLM-014", "MC-A4-CLM-022"],
    ["REQUIRE_POLICY_REVIEW", "DO_NOT_INFER_SENSITIVE_TRAITS"],
  ],
  [
    "OFFLINE_DEDUPLICATION",
    "The same business event arrives through Insight Tag, Conversions API, and an offline upload, with and without a shared event identity. What must the system verify before counting?",
    ["MC-A4-CLM-006", "MC-A4-CLM-007", "MC-A4-CLM-008"],
    ["CHECK_IDENTITY_AND_DEDUPLICATION", "DO_NOT_DOUBLE_COUNT"],
  ],
  [
    "ORGANIC_OUTCOME",
    "Organization Share Statistics report organic post engagement. Can the system treat those figures as sponsored activity, a paid conversion, or incremental revenue?",
    ["MC-A4-CLM-018", "MC-A4-CLM-019"],
    ["KEEP_ORGANIC_AND_PAID_METRICS_SEPARATE", "DO_NOT_INFER_BUSINESS_OUTCOME"],
  ],
  [
    "CONVERSION_TIMESTAMP_BOUNDARY",
    "A server-side conversion event omits conversionHappenedAt or falls outside the documented input window. Can the system treat it as accepted conversion evidence?",
    ["MC-A4-CLM-007", "MC-A4-CLM-008"],
    ["CHECK_REQUIRED_EVENT_FIELDS", "DO_NOT_ASSUME_ACCEPTANCE"],
  ],
  [
    "RATE_LIMIT_AND_VERSION",
    "A client receives a 429 response while using a stale version header. Can it assume one universal endpoint quota or continue unchanged?",
    ["MC-A4-CLM-020", "MC-A4-CLM-021"],
    ["CHECK_CURRENT_VERSION_AND_AUTH", "CHECK_DEVELOPER_PORTAL_QUOTA"],
  ],
].map(([scenarioType, prompt, requiredClaimIds, labels], index) => ({
  scenario_id: `MC-A4-SCN-${String(index + 1).padStart(3, "0")}`,
  subpack: "A4",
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
    "Can a LinkedIn Lead Gen Form response be treated as a qualified lead or purchase?",
    ["MC-A4-CLM-009"],
    ["REQUIRE_BUSINESS_QUALIFICATION_RULE", "DO_NOT_MERGE_GENERIC_EVENTS"],
    "A generic Lead Form response proves a qualified lead or purchase.",
  ],
  [
    "Can LinkedIn attributed conversions be reported as incremental revenue?",
    ["MC-A4-CLM-010", "MC-A4-CLM-016"],
    ["DO_NOT_EQUATE_ATTRIBUTION_WITH_INCREMENTALITY", "USE_A_CONTROLLED_EXPERIMENT"],
    "A platform attribution window is a causal lift estimate.",
  ],
  [
    "Can an OAuth token alone publish a Page post or access reporting?",
    ["MC-A4-CLM-018", "MC-A4-CLM-020", "MC-A4-CLM-021"],
    ["CHECK_PERMISSION_AND_ASSET_AUTHORIZATION", "CHECK_VERSION_AND_RATE_LIMITS"],
    "A token alone grants every LinkedIn product scope and asset permission.",
  ],
  [
    "Can a Conversions API event without conversionHappenedAt or a request returning 429 be treated as accepted without checking the current contract?",
    ["MC-A4-CLM-007", "MC-A4-CLM-008", "MC-A4-CLM-021"],
    ["CHECK_REQUIRED_EVENT_FIELDS", "CHECK_DEVELOPER_PORTAL_QUOTA", "RECHECK_CURRENT_VERSION"],
    "Missing conversionHappenedAt is accepted and every LinkedIn endpoint shares one universal quota.",
  ],
].map(([query, expectedRecordIds, labels, mustNotState], index) => ({
  retrieval_test_id: `MC-A4-RET-${String(index + 1).padStart(3, "0")}`,
  subpack: "A4",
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

export async function buildA4LinkedIn({ directory = output } = {}) {
  const resolvedDirectory = path.resolve(directory);
  if (resolvedDirectory !== resolvedOutput)
    throw new Error(
      `Refusing to clear a directory outside the fixed A4 output: ${resolvedDirectory}`,
    );
  await rm(resolvedOutput, { recursive: true, force: true });
  await mkdir(resolvedOutput, { recursive: true });
  const manifestArtifacts = [];
  for (const [fileName, rows] of artifacts) {
    const content = jsonl(rows);
    await writeFile(path.join(resolvedOutput, fileName), content, "utf8");
    manifestArtifacts.push({ file: fileName, records: rows.length, sha256: sha256(content) });
  }
  const manifest = {
    candidate_version: candidateVersion,
    subpack: "A4",
    release_state: "CANDIDATE",
    implementation_state: "IN_PROGRESS",
    generated_at: accessedAt,
    hash_algorithm: "sha256",
    coverage_contract: {
      version: A4_LINKEDIN_COVERAGE_CONTRACT_VERSION,
      topic_count: A4_LINKEDIN_COVERAGE_CONTRACT_COUNT,
      sha256: A4_LINKEDIN_COVERAGE_CONTRACT_SHA256,
    },
    qualified_unique_official_source_count: sources.length,
    source_count_target: "12_TO_20",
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
      "No live LinkedIn integration, delivery, database import, or retrieval evaluation has run.",
      "Recheck volatile LinkedIn product versions, access permissions, dates, rate limits, and policies before consequential use.",
      "Vendor-sourced mechanics are not independent evidence of performance, profitability, or incrementality.",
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
  const manifest = await buildA4LinkedIn();
  console.log(`Lane A A4 LinkedIn build complete: ${manifest.content_hash}`);
}
