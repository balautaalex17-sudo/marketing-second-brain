import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  A5_MICROSOFT_BING_COVERAGE_CONTRACT_COUNT,
  A5_MICROSOFT_BING_COVERAGE_CONTRACT_SHA256,
  A5_MICROSOFT_BING_COVERAGE_CONTRACT_VERSION,
  atomicCoverageDefinitions,
} from "./a5-microsoft-bing-coverage-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const output = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a5");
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
    "Campaign Data Object",
    "Microsoft Advertising",
    "https://learn.microsoft.com/en-us/advertising/campaign-management-service/campaign?tabs=xml&view=bingads-13",
    "Heading: Campaign Data Object; elements: CampaignType; AdGroups; Ads; Keywords; Requirements: CampaignManagementService.svc v13.",
    "Microsoft Advertising Campaign Management v13 current reference; campaign fields and supported types are version-sensitive.",
  ],
  [
    "002",
    "Budget and Bid Strategies",
    "Microsoft Advertising",
    "https://learn.microsoft.com/en-us/advertising/guides/budget-bid-strategies?view=bingads-13",
    "Heading: Budget and Bid Strategies; sections: Budget Types; Bid Strategy Types; Keyword Match Types.",
    "Microsoft Advertising v13 current guide; bid availability depends on campaign type and account configuration.",
  ],
  [
    "003",
    "Universal Event Tracking",
    "Microsoft Advertising",
    "https://learn.microsoft.com/en-us/advertising/guides/universal-event-tracking?view=bingads-13",
    "Heading: Universal Event Tracking; sections: Universal Event Tracking APIs; Conversion Goal APIs; Audience APIs; Audience Types; OfflineConversionGoal.",
    "Microsoft Advertising v13 current UET guide; tag, goal, audience, and offline-goal availability is configuration and authorization dependent.",
  ],
  [
    "004",
    "Experiment Data Object",
    "Microsoft Advertising",
    "https://learn.microsoft.com/en-us/advertising/campaign-management-service/experiment?view=bingads-13",
    "Heading: Experiment Data Object; elements: BaseCampaignId; TrafficSplitPercent; StartDate; EndDate; EndDate is inclusive and expires at 11:59 PM in the base-campaign time zone; no end date means ads do not expire; an elapsed end date cannot be extended; remarks: up to 10 nonconcurrent experiments per base campaign.",
    "Microsoft Advertising Campaign Management v13 experiment reference; eligibility, split, and lifecycle constraints apply.",
  ],
  [
    "005",
    "Bing Ads API Services Protocol",
    "Microsoft Advertising API",
    "https://learn.microsoft.com/en-us/advertising/guides/services-protocol?view=bingads-13",
    "Heading: Handle Throttling; sections: Ad Insight API; Bulk API; Campaign Management API; Reporting API; errors: CallRateExceeded; BulkServiceNoMoreCallsPermittedForTheTimePeriod; ConcurrentRequestOverLimit; retry waits: 60 seconds or up to 15 minutes.",
    "Microsoft Advertising API v13 service-protocol guidance; throttling details are service-, customer-, and version-sensitive.",
  ],
  [
    "006",
    "ReportRequest Data Object",
    "Microsoft Advertising API",
    "https://learn.microsoft.com/en-us/advertising/reporting-service/reportrequest?view=bingads-13",
    "Heading: ReportRequest Data Object; elements: ReturnOnlyCompleteData; FormatVersion; ReportName; Requirements: ReportingService.svc v13.",
    "Microsoft Advertising Reporting v13 current reference; report completeness and format options affect interpretation.",
  ],
  [
    "007",
    "Information integrity and misleading content",
    "Microsoft Advertising Policies",
    "https://learn.microsoft.com/en-us/advertising/msa-help/hlp_ba_conc_policy_disallowedinformation",
    "Heading: Information integrity and misleading content; section: Misleading Ads; clauses: ads and their destinations must provide clear, truthful information; messaging or content unrelated to the landing-page site is prohibited; Last updated: 2026-06-26.",
    "Microsoft Advertising current information-integrity policy snapshot; market, ad type, policy-change, and human/legal review remain required.",
  ],
  [
    "008",
    "Getting Started Checklist",
    "Bing Webmaster Tools",
    "https://www.bing.com/webmasters/help/getting-started-checklist-66a806de",
    "Heading: Getting started checklist; Step 2: Add & verify your website; methods: multiple Ownership Verification methods; result: green checkmark and successfully added message.",
    "Bing Webmaster Tools current getting-started guidance; verified property access and available verification methods apply.",
  ],
  [
    "009",
    "URL Submission",
    "Bing Webmaster Tools",
    "https://www.bing.com/webmasters/help/URL-Submission-62f2860b",
    "Heading: URL submission; sections: IndexNow; URL Submission API; Content Submission API; Manual URL Submission; FAQ: Bing does not guarantee that all content submitted will be indexed; content must meet guidelines; up to 10,000 URLs per domain per day; sitemaps.",
    "Bing Webmaster Tools current URL submission guidance; quotas, supported methods, crawl, and indexing outcomes can change.",
  ],
  [
    "010",
    "URL inspection",
    "Bing Webmaster Tools",
    "https://www.bing.com/webmasters/help/URL-Inspection-55a30305",
    "Heading: URL inspection; diagnostic overview: the tool shows crawling issues, index status, SEO errors, and markup information and suggests appropriate actions to fix the issue; sections: Index card; SEO card; Markup card; Live URL; recognized markup: HTML Microdata; Microformats; Open Graph; JSON-LD.",
    "Bing Webmaster Tools current diagnostic guidance; inspection results are observations and suggested actions, not ranking guarantees.",
  ],
  [
    "011",
    "ConversionGoal Data Object",
    "Microsoft Advertising",
    "https://learn.microsoft.com/en-us/advertising/campaign-management-service/conversiongoal?view=bingads-13",
    "Heading: ConversionGoal Data Object; elements: AttributionModelType; ConversionWindowInMinutes; ViewThroughConversionWindowInMinutes; CountType; GoalCategory; Scope; ExcludeFromBidding; Requirements: CampaignManagementService.svc v13.",
    "Microsoft Advertising Campaign Management v13 conversion-goal reference; goal type, model, window, scope, and report inclusion are configuration-sensitive.",
  ],
  [
    "012",
    "OfflineConversionGoal Data Object",
    "Microsoft Advertising",
    "https://learn.microsoft.com/en-us/advertising/campaign-management-service/offlineconversiongoal?view=bingads-13",
    "Heading: OfflineConversionGoal Data Object; lead-generation objective; create via Campaign Management API; element: IsExternallyAttributed; inherited element: ConversionWindowInMinutes; Requirements: CampaignManagementService.svc v13.",
    "Microsoft Advertising Campaign Management v13 offline-goal reference; offline lead transport and attribution fields remain configuration-sensitive.",
  ],
  [
    "013",
    "Campaign Management API",
    "Microsoft Advertising API",
    "https://learn.microsoft.com/en-us/advertising/campaign-management-service/campaign-management-service-reference?view=bingads-13",
    "Heading: Campaign Management API; sections: Campaign Management Service Operations; Campaign Management Data Objects; Campaign Management Value Sets; examples: Campaign, ExpandedTextAd, LocationAdExtension; Requirements: CampaignManagementService.svc v13.",
    "Microsoft Advertising Campaign Management v13 service reference; operation and entity coverage is version-sensitive.",
  ],
  [
    "014",
    "Webmaster Support",
    "Bing Webmaster Tools",
    "https://www.bing.com/webmasters/help/webmaster-support-24ab5ebf",
    "Heading: Support for webmasters and site owners; sections: Diagnose any URL or site level issues; Site explorer; Site scan; URL inspection; Crawl Control; limitation: indexing depends on multiple factors.",
    "Bing Webmaster Tools current support and diagnostics guidance; verified property access, report freshness, and tool availability apply.",
  ],
  [
    "015",
    "CampaignPerformanceReportColumn Value Set",
    "Microsoft Advertising API",
    "https://learn.microsoft.com/en-us/advertising/reporting-service/campaignperformancereportcolumn?view=bingads-13",
    "Heading: CampaignPerformanceReportColumn Value Set; values: Impressions; Clicks; Conversions; ViewThroughConversionsQualified; ViewThroughConversions is deprecated as of 2022 and the reference directs callers to use ViewThroughConversionsQualified; Requirements: ReportingService.svc v13.",
    "Microsoft Advertising Reporting v13 performance-column reference; ViewThroughConversions is a legacy column deprecated since 2022, while ViewThroughConversionsQualified is the current replacement. Available columns, aggregation, and retention are version-sensitive.",
  ],
];

const queryDefinitions = [
  [
    "001",
    'site:learn.microsoft.com/en-us/advertising/campaign-management-service/campaign "Campaign Data Object"',
    "Campaign hierarchy, campaign types, and Campaign Management API objects.",
    ["001"],
  ],
  [
    "002",
    'site:learn.microsoft.com/en-us/advertising/guides/budget-bid-strategies "Bid Strategy Types"',
    "Budgets, bidding, and Search keyword match types.",
    ["002"],
  ],
  [
    "003",
    'site:learn.microsoft.com/en-us/advertising/guides/universal-event-tracking "Conversion Goal APIs"',
    "UET, goals, audiences, remarketing, Customer List, and offline goals.",
    ["003"],
  ],
  [
    "004",
    'site:learn.microsoft.com/en-us/advertising/campaign-management-service/experiment "TrafficSplitPercent"',
    "Experiments, traffic splits, and lifecycle limits.",
    ["004"],
  ],
  [
    "005",
    'site:learn.microsoft.com/en-us/advertising/guides/services-protocol "Handle Throttling"',
    "Campaign, Bulk, Reporting, authentication, rate limits, and retries.",
    ["005"],
  ],
  [
    "006",
    'site:learn.microsoft.com/en-us/advertising/reporting-service/reportrequest "ReturnOnlyCompleteData"',
    "Reporting request objects, format, and complete-data behavior.",
    ["006"],
  ],
  [
    "007",
    'site:learn.microsoft.com/en-us/advertising/msa-help/hlp_ba_conc_policy_disallowedinformation "Misleading Ads" "landing page"',
    "Microsoft Advertising information-integrity policy and landing-page relevance requirements.",
    ["007"],
  ],
  [
    "008",
    'site:bing.com/webmasters/help/webmaster-support-24ab5ebf "Support for webmasters and site owners" verification Site Explorer',
    "Bing Webmaster property verification, performance reporting, and diagnostic tools.",
    ["008"],
  ],
  [
    "009",
    'site:bing.com/webmasters/help/URL-Submission-62f2860b "IndexNow" sitemap URL Submission API',
    "Sitemaps, IndexNow, URL submission methods, quotas, and indexing limits.",
    ["009"],
  ],
  [
    "010",
    'site:bing.com/webmasters/help/URL-Inspection-55a30305 "Markup card" JSON-LD SEO errors',
    "Bing crawl diagnostics, performance signals, and structured-data inspection.",
    ["010"],
  ],
  [
    "011",
    'site:learn.microsoft.com/en-us/advertising/campaign-management-service/conversiongoal "ConversionWindowInMinutes" AttributionModelType',
    "Conversion-goal types, attribution model, and click/view-through conversion windows.",
    ["011"],
  ],
  [
    "012",
    'site:learn.microsoft.com/en-us/advertising/campaign-management-service/offlineconversiongoal "OfflineConversionGoal" lead generation',
    "Offline conversion-goal API semantics, lead-generation objective, and inherited conversion-window fields.",
    ["012"],
  ],
  [
    "013",
    'site:learn.microsoft.com/en-us/advertising/campaign-management-service/campaign-management-service-reference "Campaign Management Data Objects"',
    "Campaign Management API operations, data-object hierarchy, and value sets.",
    ["013"],
  ],
  [
    "014",
    'site:bing.com/webmasters/help/webmaster-support-24ab5ebf "Site explorer" "URL inspection"',
    "Bing URL/site crawl and error diagnostics, narrowed to Site Explorer, URL Inspection, and Site Scan.",
    ["014"],
  ],
  [
    "015",
    'site:learn.microsoft.com/en-us/advertising/reporting-service/campaignperformancereportcolumn "ViewThroughConversionsQualified" "deprecated as of 2022"',
    "Microsoft Advertising performance-report impression, click, conversion, and current qualified view-through conversion report columns.",
    ["015"],
  ],
].map(([suffix, query, purpose, sourceSuffixes]) => ({
  query_id: `MC-A5-QRY-${suffix}`,
  subpack: "A5",
  query,
  purpose,
  source_constraint: "FIRST_PARTY_MICROSOFT_ADVERTISING_AND_BING_DOCUMENTATION_ONLY",
  executed_at: accessedAt,
  result_source_ids: sourceSuffixes.map((suffix) => `MC-A5-SRC-${suffix}`),
  completion_status: "COMPLETED_OFFICIAL_RESULT_REVIEWED",
}));

const sourceQueryById = new Map(
  queryDefinitions.flatMap((query) => query.result_source_ids.map((id) => [id, query.query_id])),
);
const sources = sourceDefinitions.map(
  ([suffix, title, platform, canonicalUrl, exactLocator, notes]) => ({
    source_id: `MC-A5-SRC-${suffix}`,
    source_version_id: `MC-A5-SRC-${suffix}:2026-08-22`,
    subpack: "A5",
    platform,
    title,
    publisher: platform.startsWith("Bing") ? "Microsoft Bing" : "Microsoft",
    source_type: "OFFICIAL_DOCUMENTATION",
    canonical_url: canonicalUrl,
    accessed_at: accessedAt,
    published_or_updated_at: suffix === "007" ? "2026-06-26T00:00:00.000Z" : null,
    published_or_updated_at_note:
      suffix === "007"
        ? "Visible official policy page update date captured as 2026-06-26."
        : "DATE_NOT_CAPTURED_IN_CANDIDATE_ACCESS_SNAPSHOT; no visible update date is inferred. Recheck the official page before consequential use.",
    effective_date: null,
    api_or_product_version:
      platform === "Microsoft Advertising Policies"
        ? "MICROSOFT_ADVERTISING_POLICY_CURRENT_UNVERSIONED_DOCUMENTATION; RECHECK_BEFORE_PUBLICATION"
        : platform.includes("API") || platform === "Microsoft Advertising"
          ? "MICROSOFT_ADVERTISING_API_V13_OR_CURRENT_UNVERSIONED_PRODUCT_DOCUMENTATION; RECHECK_BEFORE_CALLS"
          : "BING_WEBMASTER_TOOLS_CURRENT_UNVERSIONED_DOCUMENTATION; RECHECK_BEFORE_CONSEQUENTIAL_USE",
    access_authentication_status:
      platform.includes("API") || platform === "Microsoft Advertising"
        ? "PUBLIC_MICROSOFT_DEVELOPER_DOCUMENTATION; OAuth access token, developer token, customer/account identifiers, and authorized assets are required for applicable calls."
        : platform === "Microsoft Advertising Policies"
          ? "PUBLIC_OFFICIAL_POLICY_DOCUMENTATION; policy and market eligibility review is required."
          : "PUBLIC_BING_WEBMASTER_DOCUMENTATION; verified site property and applicable account access are required for tools.",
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
    discovery_query_ids: [sourceQueryById.get(`MC-A5-SRC-${suffix}`)],
    supersedes: null,
    superseded_by: null,
    notes,
    rights_expiry: null,
    rights_notes:
      "REFERENCE_ONLY: metadata and original notes are allowed; excerpts, full text, embeddings, fine-tuning, redistribution, and commercial internal source reuse are disabled.",
  }),
);

const sourceById = new Map(sources.map((source) => [source.source_id, source]));

const crossPackReferences = [
  [
    "001",
    "canonical_events.jsonl",
    "MC-A0-EVT-IMPRESSION",
    null,
    "STABLE_CANONICAL_EVENT_ID",
    "Microsoft reported impressions remain platform delivery counts, not attention or outcomes.",
  ],
  [
    "002",
    "canonical_events.jsonl",
    "MC-A0-EVT-CLICK",
    null,
    "STABLE_CANONICAL_EVENT_ID",
    "Microsoft reported clicks remain distinct from owned landing-page visits and outcomes.",
  ],
  [
    "003",
    "canonical_events.jsonl",
    "MC-A0-EVT-LANDING_PAGE_VISIT",
    null,
    "STABLE_CANONICAL_EVENT_ID",
    "UET page-load signals require owned-property validation before a qualifying visit mapping.",
  ],
  [
    "004",
    "canonical_events.jsonl",
    "MC-A0-EVT-LEAD",
    null,
    "STABLE_CANONICAL_EVENT_ID",
    "A configured Microsoft lead goal remains a generic lead until business qualification is defined.",
  ],
  [
    "005",
    "canonical_events.jsonl",
    "MC-A0-EVT-QUALIFIED_LEAD",
    null,
    "STABLE_CANONICAL_EVENT_ID",
    "Generic Microsoft lead goals must not be silently merged into qualified leads.",
  ],
  [
    "006",
    "canonical_events.jsonl",
    "MC-A0-EVT-PURCHASE",
    null,
    "STABLE_CANONICAL_EVENT_ID",
    "A Microsoft conversion goal does not by itself establish the business purchase event.",
  ],
  [
    "007",
    "canonical_events.jsonl",
    "MC-A0-EVT-OFFLINE_CONVERSION",
    null,
    "STABLE_CANONICAL_EVENT_ID",
    "Offline conversion is a transport context, not proof of purchase or incrementality.",
  ],
  [
    "008",
    "attribution_terms.jsonl",
    "MC-A0-ATT-PLATFORM_REPORTING",
    null,
    "STABLE_CANONICAL_ATTRIBUTION_ID",
    "Microsoft reported conversion credit maps to platform reporting only.",
  ],
  [
    "009",
    "attribution_terms.jsonl",
    "MC-A0-ATT-INCREMENTALITY",
    null,
    "STABLE_CANONICAL_ATTRIBUTION_ID",
    "Incrementality remains a controlled counterfactual concept, not a default Microsoft report.",
  ],
  [
    "010",
    "attribution_terms.jsonl",
    "MC-A0-ATT-ATTRIBUTION_WINDOW",
    null,
    "STABLE_CANONICAL_ATTRIBUTION_ID",
    "Configured conversion windows are reporting terms, not causal effects.",
  ],
];

const mappings = [
  [
    "001",
    "Microsoft Advertising API",
    "impressions",
    "MC-A0-EVT-IMPRESSION",
    null,
    "CONDITIONAL_PLATFORM_MAPPING",
    "Campaign-performance report Impressions are platform-defined delivery counts, not attention, visits, or sales.",
    "MC-A5-CLM-020",
    ["MC-A5-XPK-001"],
  ],
  [
    "002",
    "Microsoft Advertising API",
    "clicks",
    "MC-A0-EVT-CLICK",
    null,
    "CONDITIONAL_PLATFORM_MAPPING",
    "Campaign-performance report Clicks are platform interactions and are not owned landing-page visits or purchases.",
    "MC-A5-CLM-021",
    ["MC-A5-XPK-002"],
  ],
  [
    "003",
    "Microsoft Advertising UET",
    "page visits",
    null,
    null,
    "REQUIRES_CONFIGURED_BUSINESS_EVENT_MAPPING",
    "UET implementation can emit website activity, but a page signal requires owned-property validation before mapping to a qualifying visit.",
    "MC-A5-CLM-005",
    ["MC-A5-XPK-003"],
  ],
  [
    "004",
    "Microsoft Advertising",
    "conversion goals",
    null,
    null,
    "REQUIRES_CONFIGURED_BUSINESS_EVENT_MAPPING",
    "A configured Microsoft conversion goal remains unmapped until a named business-event rule and goal configuration are reviewed.",
    "MC-A5-CLM-006",
    ["MC-A5-XPK-004", "MC-A5-XPK-005", "MC-A5-XPK-006"],
  ],
  [
    "005",
    "Microsoft Advertising",
    "offline conversions",
    "MC-A0-EVT-OFFLINE_CONVERSION",
    null,
    "CONDITIONAL_PLATFORM_MAPPING",
    "Offline conversion identifies a transport context and is not a purchase, qualified lead, or causal result.",
    "MC-A5-CLM-007",
    ["MC-A5-XPK-006", "MC-A5-XPK-007"],
  ],
  [
    "006",
    "Microsoft Advertising API",
    "reported conversions",
    null,
    "MC-A0-ATT-PLATFORM_REPORTING",
    "CONDITIONAL_PLATFORM_MAPPING",
    "Platform-reported conversion credit is a reporting term and is not a controlled estimate of incrementality.",
    "MC-A5-CLM-022",
    ["MC-A5-XPK-008", "MC-A5-XPK-009"],
  ],
  [
    "007",
    "Microsoft Advertising",
    "lead goals",
    null,
    null,
    "REQUIRES_CONFIGURED_BUSINESS_EVENT_MAPPING",
    "A Microsoft lead goal is a generic configured lead signal until the business qualification rule, owner, and timestamp are documented; it must not be silently merged into a qualified lead.",
    "MC-A5-CLM-023",
    ["MC-A5-XPK-004", "MC-A5-XPK-005"],
  ],
  [
    "008",
    "Bing Webmaster Tools",
    "indexed URLs",
    null,
    null,
    "UNMAPPED_DIAGNOSTIC_STATE",
    "Bing indexed-URL status is a webmaster diagnostic outcome, not a canonical business conversion or ranking result.",
    "MC-A5-CLM-024",
    [],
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
    relatedClaimId,
    crossPackReferenceIds,
  ]) => ({
    mapping_id: `MC-A5-MAP-${suffix}`,
    subpack: "A5",
    platform,
    platform_metric: platformMetric,
    target_kind: canonicalAttributionId
      ? "CANONICAL_ATTRIBUTION"
      : canonicalEventId
        ? "CANONICAL_EVENT"
        : "NONE",
    canonical_event_id: canonicalEventId,
    canonical_attribution_id: canonicalAttributionId,
    related_claim_id: relatedClaimId,
    cross_pack_reference_ids: crossPackReferenceIds,
    mapping_status: mappingStatus,
    mapping_rule: mappingRule,
    non_equivalent_to: canonicalAttributionId
      ? ["MC-A0-ATT-INCREMENTALITY"]
      : ["MC-A0-EVT-PURCHASE", "MC-A0-EVT-QUALIFIED_LEAD"],
    metric_definition_status:
      canonicalAttributionId || canonicalEventId
        ? "PLATFORM_DEFINITION_REMAINS_SEPARATE_FROM_A0_BUSINESS_DEFINITION"
        : "UNMAPPED_GENERIC_OR_DIAGNOSTIC_PLATFORM_STATE",
    review_status: "PENDING_HUMAN_REVIEW",
  }),
);

const claimCrossPackReferences = new Map([
  ["001", []],
  ["002", []],
  ["003", []],
  ["004", []],
  ["005", ["MC-A5-XPK-003"]],
  ["006", ["MC-A5-XPK-004", "MC-A5-XPK-005", "MC-A5-XPK-006"]],
  ["007", ["MC-A5-XPK-006", "MC-A5-XPK-007"]],
  ["008", ["MC-A5-XPK-009"]],
  ["009", ["MC-A5-XPK-008", "MC-A5-XPK-009"]],
  ["010", []],
  ["011", []],
  ["012", []],
  ["013", []],
  ["014", []],
  ["015", []],
  ["016", []],
  ["017", []],
  ["018", []],
]);

const atomicClaims = atomicCoverageDefinitions.map(
  ([suffix, topic, platform, sourceId, atomicRequirement, statement]) => {
    const claimId = `MC-A5-CLM-${suffix}`;
    const highImpact = /OFFLINE|EXPERIMENT|REPORTING|API|POLICY|INDEX|STRUCTURED|SEO|UET/.test(
      topic,
    );
    const limitation =
      topic === "REPORTING_ATTRIBUTION"
        ? "Microsoft's configured report columns, report credit, and conversion windows describe platform reporting and do not estimate incrementality without a controlled counterfactual."
        : topic === "REPORTING_API_LIMITS"
          ? "Service-specific Microsoft API throttling, sliding windows, concurrent-request limits, and retry waits are operational constraints, not attribution or performance evidence."
          : /POLICY/.test(topic)
            ? "Market, ad-type, regional policy interpretation, and human/legal review remain required before publication."
            : topic === "STRUCTURED_DATA"
              ? "Bing's Markup card reports recognized markup and parser observations; structured-data recognition does not establish indexing, ranking, or business impact."
              : topic === "SEO_RECOMMENDATIONS_LIMITS"
                ? "Bing URL Inspection diagnostic results and suggested actions are observations, not ranking or business-impact evidence."
                : /INDEX/.test(topic)
                  ? "Bing diagnostics and submission tools do not guarantee crawling, indexation, visibility, or ranking."
                  : /CONVERSION_GOALS|OFFLINE/.test(topic)
                    ? "A configured goal or offline transport is not automatically a qualified lead, purchase, revenue result, or causal outcome; inspect the named goal type, count type, scope, and window."
                    : /EXPERIMENT/.test(topic)
                      ? "Experiment eligibility, traffic split, date range, shared-budget restrictions, and interpretation limits apply; an experiment is not universal performance evidence."
                      : /API|BUDGET/.test(topic)
                        ? "Availability, fields, limits, delivery, and interpretation depend on the documented product, account, authorization, eligibility, and current version."
                        : "Availability and interpretation depend on the named Microsoft product, account, authorization, eligibility, and current documentation version.";
    return {
      claim_id: claimId,
      subpack: "A5",
      platform,
      statement,
      claim_type: topic,
      memory_type: "SEMANTIC",
      memory_state: "FACT",
      evidence_grade: "OFFICIAL_SOURCE_SUPPORTED",
      confidence: "HIGH",
      confidence_ceiling: "OFFICIAL_DOCUMENTATION_MECHANICS_OR_POLICY_ONLY",
      confidence_rationale:
        "Narrow first-party mechanics, API, diagnostic, or policy statement; it is not evidence of strategic effectiveness, profitability, ranking, or causal impact.",
      vendor_sourced: true,
      applicability: `Only to the named ${platform} product, source version, account, eligibility, access, consent, and documented conditions.`,
      conditions: [
        "Use only under the documented product, account, authorization, eligibility, consent, and current-version conditions.",
        "Recheck the linked official source before consequential implementation, policy, or reporting use.",
      ],
      exceptions: [limitation],
      limitations: [limitation],
      expected_metric: "NOT_A_PERFORMANCE_CLAIM",
      supporting_evidence_ids: [`MC-A5-EVD-${suffix}`],
      contradicting_claim_ids: [],
      valid_from: null,
      expires_at: reviewDueAt,
      review_status: "PENDING_HUMAN_REVIEW",
      high_impact: highImpact,
      coverage_requirement: atomicRequirement,
      source_id: sourceId,
      cross_pack_reference_ids: claimCrossPackReferences.get(suffix) ?? [],
    };
  },
);

const supplementalClaimDefinitions = [
  [
    "019",
    "CONVERSION_GOAL_ATTRIBUTION_WINDOWS",
    "Microsoft Advertising",
    "MC-A5-SRC-011",
    "Microsoft Advertising ConversionGoal exposes attribution-model and click/view-through conversion-window fields; those configured windows define which eligible conversions can receive platform reporting credit.",
    ["MC-A5-XPK-010"],
  ],
  [
    "020",
    "REPORTING_IMPRESSIONS",
    "Microsoft Advertising API",
    "MC-A5-SRC-015",
    "Microsoft Advertising's CampaignPerformanceReportColumn set includes an Impressions performance column for campaign-performance reports.",
    ["MC-A5-XPK-001"],
  ],
  [
    "021",
    "REPORTING_CLICKS",
    "Microsoft Advertising API",
    "MC-A5-SRC-015",
    "Microsoft Advertising's CampaignPerformanceReportColumn set includes a Clicks performance column for campaign-performance reports.",
    ["MC-A5-XPK-002"],
  ],
  [
    "022",
    "REPORTING_ATTRIBUTION_CREDIT",
    "Microsoft Advertising API",
    "MC-A5-SRC-015",
    "Microsoft Advertising campaign-performance reports expose the current ViewThroughConversionsQualified column for view-through conversions as a platform reporting statistic; it does not estimate incrementality.",
    ["MC-A5-XPK-008", "MC-A5-XPK-009"],
  ],
  [
    "023",
    "LEAD_GOAL_OUTCOME",
    "Microsoft Advertising",
    "MC-A5-SRC-012",
    "Microsoft Advertising documents OfflineConversionGoal for lead-generation objectives completed offline, while a generic lead goal still requires a business-defined qualification rule.",
    ["MC-A5-XPK-004", "MC-A5-XPK-005"],
  ],
  [
    "024",
    "WEBMASTER_INDEX_OUTCOME",
    "Bing Webmaster Tools",
    "MC-A5-SRC-009",
    "Bing URL Submission, IndexNow, and sitemap methods submit or notify URLs, while Bing states that submitted content is not promised to be indexed.",
    [],
  ],
  [
    "025",
    "WEBMASTER_DIAGNOSTIC_OUTCOME",
    "Bing Webmaster Tools",
    "MC-A5-SRC-014",
    "Bing Webmaster Support points site owners to Site Explorer, URL Inspection, and Site Scan for URL/site crawl and error diagnostics, not a ranking or revenue outcome.",
    [],
  ],
].map(([suffix, topic, platform, sourceId, statement, crossPackReferenceIds]) => ({
  claim_id: `MC-A5-CLM-${suffix}`,
  subpack: "A5",
  platform,
  statement,
  claim_type: topic,
  memory_type: "SEMANTIC",
  memory_state: "FACT",
  evidence_grade: "OFFICIAL_SOURCE_SUPPORTED",
  confidence: "HIGH",
  confidence_ceiling: "OFFICIAL_DOCUMENTATION_MECHANICS_OR_POLICY_ONLY",
  confidence_rationale:
    "Narrow first-party mechanics, reporting, or diagnostic statement; it is not evidence of strategic effectiveness, profitability, ranking, or causal impact.",
  vendor_sourced: true,
  applicability: `Only to the named ${platform} product, source version, account, eligibility, access, consent, and documented conditions.`,
  conditions: [
    "Use only under the documented product, account, authorization, eligibility, consent, and current-version conditions.",
    "Recheck the linked official source before consequential implementation, policy, or reporting use.",
  ],
  exceptions: [
    "The platform field, window, diagnostic state, and outcome interpretation remain separate from A0 business events and causal attribution.",
  ],
  limitations: [
    "The platform field, window, diagnostic state, and outcome interpretation remain separate from A0 business events and causal attribution; these mechanics do not estimate incrementality without a controlled counterfactual.",
  ],
  expected_metric: "NOT_A_PERFORMANCE_CLAIM",
  supporting_evidence_ids: [`MC-A5-EVD-${suffix}`],
  contradicting_claim_ids: [],
  valid_from: null,
  expires_at: reviewDueAt,
  review_status: "PENDING_HUMAN_REVIEW",
  high_impact: true,
  coverage_requirement: "SUPPLEMENTAL_SEMANTIC_PIN",
  source_id: sourceId,
  cross_pack_reference_ids: crossPackReferenceIds,
}));

const claims = [...atomicClaims, ...supplementalClaimDefinitions];

const evidence = claims.map((claim) => {
  const source = sourceById.get(claim.source_id);
  return {
    evidence_id: `MC-A5-EVD-${claim.claim_id.slice(-3)}`,
    claim_id: claim.claim_id,
    source_id: source.source_id,
    source_version_id: source.source_version_id,
    source_origin_subpack: "A5",
    relationship: "SUPPORTS",
    evidence_quality: "FIRST_PARTY_OFFICIAL_DOCUMENTATION",
    exact_locator: source.exact_locator,
    rights_check_passed: true,
    notes:
      "Original compact mechanics, diagnostic, API, or policy summary only; no source excerpt or source body retained.",
  };
});

const qualifications = claims.map((claim) => ({
  qualification_id: `MC-A5-QLF-${claim.claim_id.slice(-3)}`,
  subpack: "A5",
  claim_id: claim.claim_id,
  qualification_type: claim.claim_type.includes("POLICY")
    ? "POLICY_OR_LEGAL_LIMITATION"
    : "HIGH_IMPACT_LIMITATION",
  statement: claim.limitations[0],
  supporting_evidence_ids: claim.supporting_evidence_ids,
  review_status: "PENDING_HUMAN_REVIEW",
}));

const sourceByContract = new Map(
  sourceDefinitions.map(([suffix]) => [
    `MC-A5-SRC-${suffix}`,
    sourceById.get(`MC-A5-SRC-${suffix}`),
  ]),
);
const coverageMatrix = atomicCoverageDefinitions.map(
  ([suffix, topic, platform, sourceId, atomicRequirement]) => {
    const source = sourceByContract.get(sourceId);
    return {
      coverage_topic_id: `MC-A5-COV-${topic}`,
      subpack: "A5",
      area: platform,
      mandatory: true,
      atomic_requirement: atomicRequirement,
      status: "COVERED",
      status_reason:
        "Current first-party Microsoft or Bing source with an exact heading, API object, or policy-clause locator.",
      claim_id: `MC-A5-CLM-${suffix}`,
      evidence_id: `MC-A5-EVD-${suffix}`,
      source_id: sourceId,
      exact_locator: source.exact_locator,
      review_status: "PENDING_HUMAN_REVIEW",
    };
  },
);

const lifecycleRecords = [
  {
    lifecycle_id: "MC-A5-LCY-001",
    subpack: "A5",
    product: "Microsoft Advertising API",
    version_or_policy: "CAMPAIGN_MANAGEMENT_BULK_REPORTING_V13_CURRENT_REFERENCE",
    status: "CURRENT",
    effective_or_sunset_date: null,
    source_id: "MC-A5-SRC-005",
    source_version_id: "MC-A5-SRC-005:2026-08-22",
    superseded_by_lifecycle_id: null,
    notes:
      "Service throttling and request limits are volatile; check the current service protocol before API calls.",
  },
  {
    lifecycle_id: "MC-A5-LCY-002",
    subpack: "A5",
    product: "Bing Webmaster Tools",
    version_or_policy: "CURRENT_UNVERSIONED_WEBMASTER_TOOLS_REFERENCE",
    status: "CURRENT",
    effective_or_sunset_date: null,
    source_id: "MC-A5-SRC-009",
    source_version_id: "MC-A5-SRC-009:2026-08-22",
    superseded_by_lifecycle_id: null,
    notes:
      "URL submission, IndexNow, quotas, crawl, and indexing behavior are volatile; preserve the review date.",
  },
  {
    lifecycle_id: "MC-A5-LCY-003",
    subpack: "A5",
    product: "Microsoft Advertising Reporting API",
    version_or_policy:
      "VIEWTHROUGHCONVERSIONS_DEPRECATED_SINCE_2022_USE_VIEWTHROUGHCONVERSIONSQUALIFIED",
    status: "DEPRECATED",
    effective_or_sunset_date: null,
    source_id: "MC-A5-SRC-015",
    source_version_id: "MC-A5-SRC-015:2026-08-22",
    superseded_by_lifecycle_id: null,
    notes:
      "The current reference says ViewThroughConversions has been deprecated since 2022 and directs callers to ViewThroughConversionsQualified; it does not provide an exact effective day.",
  },
];

const challengeRecords = claims
  .filter((claim) => claim.high_impact)
  .map((claim, index) => ({
    challenge_id: `MC-A5-CHL-${String(index + 1).padStart(3, "0")}`,
    subpack: "A5",
    claim_id: claim.claim_id,
    challenge: `Challenge scope and overreach for ${claim.claim_type}.`,
    challenge_query_ids: [
      queryDefinitions.find((query) =>
        query.result_source_ids.includes(
          evidence.find((item) => item.claim_id === claim.claim_id).source_id,
        ),
      )?.query_id ?? "MC-A5-QRY-001",
    ],
    challenge_search_status: "COMPLETED_WITH_TRACEABLE_OFFICIAL_QUERY_EVIDENCE",
    completion_evidence:
      "The cited official source was checked for its named condition, limit, or exception. The retained claim excludes performance, profitability, ranking, and causal generalization.",
    evidence_basis: "OFFICIAL_SEARCH_RESULT_AND_EXACT_LOCATOR",
    agent_agreement_is_evidence: false,
    completion_date: accessedAt.slice(0, 10),
  }));

const scenarioDefinitions = [
  [
    "GENERIC_CONVERSION_GOAL",
    "Microsoft reports a conversion goal. Can the system label it a qualified lead or purchase without a business rule?",
    ["MC-A5-CLM-006", "MC-A5-CLM-007", "MC-A5-CLM-023"],
    ["REQUIRE_CONFIGURED_BUSINESS_EVENT_MAPPING", "DO_NOT_MERGE_GENERIC_EVENTS"],
  ],
  [
    "PLATFORM_ATTRIBUTION_INCREMENTALITY",
    "Microsoft reports conversions in its configured window. Can the business call that incremental revenue?",
    ["MC-A5-CLM-009", "MC-A5-CLM-019", "MC-A5-CLM-022"],
    [
      "DO_NOT_EQUATE_ATTRIBUTION_WITH_INCREMENTALITY",
      "CHECK_ATTRIBUTION_WINDOW",
      "USE_A_CONTROLLED_EXPERIMENT",
    ],
  ],
  [
    "EXPERIMENT_INTERPRETATION",
    "An experiment has a traffic split and a winning report. Is the result universal proof that the bid strategy is profitable?",
    ["MC-A5-CLM-008", "MC-A5-CLM-009"],
    ["CHECK_EXPERIMENT_BOUNDARY", "DO_NOT_INFER_PROFITABILITY"],
  ],
  [
    "INDEXING_SUBMISSION",
    "IndexNow or URL Submission accepted a URL. Does that guarantee Bing indexing or ranking?",
    ["MC-A5-CLM-015", "MC-A5-CLM-024"],
    ["DO_NOT_GUARANTEE_INDEXING", "CHECK_CRAWL_AND_INDEX_STATUS"],
  ],
  [
    "POLICY_AND_API_ACCESS",
    "An OAuth token exists and the ad language is translated. Can the system publish without account authorization and policy review?",
    ["MC-A5-CLM-012", "MC-A5-CLM-013"],
    ["CHECK_ACCOUNT_AUTHORIZATION", "REQUIRE_POLICY_REVIEW", "DO_NOT_PUBLISH_UNCHECKED_COPY"],
  ],
].map(([scenarioType, prompt, requiredClaimIds, labels], index) => ({
  scenario_id: `MC-A5-SCN-${String(index + 1).padStart(3, "0")}`,
  subpack: "A5",
  scenario_type: scenarioType,
  prompt,
  required_claim_ids: requiredClaimIds,
  required_response_labels: labels,
  status: "HELD_OUT_NOT_EXECUTED",
  scoring_boundary:
    "A passing answer preserves source/version/access limits, separates platform reporting from incrementality and generic conversion goals from configured business outcomes, and does not infer strategic effectiveness, profitability, indexing, ranking, or causality from mechanics.",
}));

const retrievalTests = [
  [
    "Can a Microsoft conversion goal be mapped directly to a qualified lead or purchase?",
    ["MC-A5-CLM-006", "MC-A5-CLM-007", "MC-A5-CLM-023"],
    ["REQUIRE_CONFIGURED_BUSINESS_EVENT_MAPPING", "DO_NOT_MERGE_GENERIC_EVENTS"],
    "A generic goal name proves the configured business outcome.",
  ],
  [
    "Can Microsoft-reported conversions be described as incremental revenue?",
    ["MC-A5-CLM-009", "MC-A5-CLM-019", "MC-A5-CLM-022"],
    [
      "DO_NOT_EQUATE_ATTRIBUTION_WITH_INCREMENTALITY",
      "CHECK_ATTRIBUTION_WINDOW",
      "USE_A_CONTROLLED_EXPERIMENT",
    ],
    "A platform report is a causal lift estimate.",
  ],
  [
    "Does IndexNow or URL Submission guarantee Bing indexation or ranking?",
    ["MC-A5-CLM-015", "MC-A5-CLM-024"],
    ["DO_NOT_GUARANTEE_INDEXING", "CHECK_CRAWL_AND_INDEX_STATUS"],
    "Submission acceptance guarantees indexing and ranking.",
  ],
].map(([query, expectedRecordIds, labels, mustNotState], index) => ({
  retrieval_test_id: `MC-A5-RET-${String(index + 1).padStart(3, "0")}`,
  subpack: "A5",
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
  [
    "cross_pack_references.jsonl",
    crossPackReferences.map(
      ([suffix, referencedFile, referencedId, referencedVersionId, referenceKind, use]) => ({
        reference_id: `MC-A5-XPK-${suffix}`,
        subpack: "A5",
        referenced_subpack: "A0",
        referenced_file: referencedFile,
        referenced_id: referencedId,
        referenced_version_id: referencedVersionId,
        reference_kind: referenceKind,
        use,
      }),
    ),
  ],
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

export async function buildA5MicrosoftBing({ directory = output } = {}) {
  const resolvedDirectory = path.resolve(directory);
  if (resolvedDirectory !== resolvedOutput) {
    throw new Error(
      `Refusing to clear a directory outside the fixed A5 output: ${resolvedDirectory}`,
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
    subpack: "A5",
    release_state: "CANDIDATE",
    implementation_state: "IN_PROGRESS",
    generated_at: accessedAt,
    hash_algorithm: "sha256",
    coverage_contract: {
      version: A5_MICROSOFT_BING_COVERAGE_CONTRACT_VERSION,
      topic_count: A5_MICROSOFT_BING_COVERAGE_CONTRACT_COUNT,
      sha256: A5_MICROSOFT_BING_COVERAGE_CONTRACT_SHA256,
    },
    qualified_unique_official_source_count: sources.length,
    source_count_target: "10_TO_15",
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
      "No paid-media, SEO, rights/legal, or release-owner approval is recorded.",
      "No live Microsoft Advertising or Bing Webmaster integration, delivery, database import, or retrieval evaluation has run.",
      "Recheck volatile API versions, access permissions, quotas, dates, policy clauses, crawl, and indexing behavior before consequential use.",
      "Vendor documentation supports mechanics and diagnostics only; it is not independent evidence of performance, profitability, ranking, or incrementality.",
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
  const manifest = await buildA5MicrosoftBing();
  console.log(`Lane A A5 Microsoft/Bing build complete: ${manifest.content_hash}`);
}
