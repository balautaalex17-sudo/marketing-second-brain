import { createHash } from "node:crypto";

// A5 is pinned to a compact, ordered taxonomy so each Microsoft Advertising
// or Bing Webmaster requirement has one auditable claim/evidence/source chain.
export const A5_MICROSOFT_BING_COVERAGE_CONTRACT_VERSION = "A5_MICROSOFT_BING_COVERAGE_V1";

export const atomicCoverageDefinitions = [
  [
    "001",
    "CAMPAIGN_HIERARCHY_TYPES",
    "Microsoft Advertising API",
    "MC-A5-SRC-013",
    "campaign, ad group, ad, and supported campaign type hierarchy",
    "Microsoft Advertising's Campaign Management API reference names the service operations and data-object hierarchy used to manage campaigns, ad groups, ads, and keywords.",
  ],
  [
    "002",
    "SEARCH_AUDIENCE_SHOPPING",
    "Microsoft Advertising",
    "MC-A5-SRC-001",
    "Search, Audience, Shopping, and Performance Max campaign availability",
    "Microsoft Advertising's Campaign data object documents current campaign-type eligibility for Search, Audience, Shopping, and Performance Max.",
  ],
  [
    "003",
    "BUDGETS_BIDDING_KEYWORDS",
    "Microsoft Advertising",
    "MC-A5-SRC-002",
    "daily budgets, bid strategies, and Search keyword match types",
    "Microsoft Advertising documents campaign budgets, campaign-level bid strategies, and Search keyword match-type bids.",
  ],
  [
    "004",
    "AUDIENCES_REMARKETING_CUSTOMER_MATCH",
    "Microsoft Advertising",
    "MC-A5-SRC-003",
    "remarketing, Customer List, and other audience types",
    "Microsoft Advertising documents UET-backed remarketing and audience types including Customer List and Remarketing List.",
  ],
  [
    "005",
    "UET_IMPLEMENTATION",
    "Microsoft Advertising",
    "MC-A5-SRC-003",
    "Universal Event Tracking tag implementation",
    "Microsoft Advertising documents creating a UET tag and placing its tracking code across the website.",
  ],
  [
    "006",
    "CONVERSION_GOALS",
    "Microsoft Advertising",
    "MC-A5-SRC-011",
    "conversion goal types and goal configuration",
    "Microsoft Advertising's ConversionGoal data object documents goal types, attribution model fields, conversion windows, count type, scope, and reporting inclusion controls.",
  ],
  [
    "007",
    "OFFLINE_CONVERSIONS",
    "Microsoft Advertising",
    "MC-A5-SRC-012",
    "OfflineConversionGoal and offline conversion goal API",
    "Microsoft Advertising's OfflineConversionGoal data object documents the offline lead-generation goal, API creation requirement, external-attribution field, and inherited conversion-window rules.",
  ],
  [
    "008",
    "EXPERIMENTS",
    "Microsoft Advertising",
    "MC-A5-SRC-004",
    "experiment base campaign, traffic split, date range, inclusive expiration, and limits",
    "Microsoft Advertising documents experiments that split campaign budget and traffic, with an inclusive EndDate that expires in the base-campaign time zone and cannot be extended after it passes.",
  ],
  [
    "009",
    "REPORTING_ATTRIBUTION",
    "Microsoft Advertising API",
    "MC-A5-SRC-006",
    "ReportRequest, completeness, and report-format controls",
    "Microsoft Advertising Reporting defines ReportRequest fields and the distinction between complete and currently processed data.",
  ],
  [
    "010",
    "CAMPAIGN_MANAGEMENT_API",
    "Microsoft Advertising",
    "MC-A5-SRC-001",
    "Campaign Management v13 API objects and service",
    "Microsoft Advertising documents Campaign data objects and CampaignManagementService v13 requirements.",
  ],
  [
    "011",
    "BULK_API",
    "Microsoft Advertising API",
    "MC-A5-SRC-005",
    "Bulk service download/upload and throttling",
    "Microsoft Advertising documents Bulk service request throttling and service limits that can change.",
  ],
  [
    "012",
    "REPORTING_API_LIMITS",
    "Microsoft Advertising API",
    "MC-A5-SRC-005",
    "API rate limits, sliding windows, and retry handling",
    "Microsoft Advertising documents service throttling, call-rate errors, and retry-after-window behavior.",
  ],
  [
    "013",
    "POLICIES",
    "Microsoft Advertising Policies",
    "MC-A5-SRC-007",
    "truthful advertising information, landing-page relevance, and policy compliance",
    "Microsoft Advertising's Information integrity and misleading content policy requires clear, truthful information and prohibits messaging or content unrelated to the landing-page topic.",
  ],
  [
    "014",
    "BING_VERIFICATION",
    "Bing Webmaster Tools",
    "MC-A5-SRC-008",
    "site ownership verification methods",
    "Bing Webmaster Tools' Getting Started checklist Step 2 documents adding a website and completing ownership verification with one of the supported methods.",
  ],
  [
    "015",
    "SITEMAPS_URL_SUBMISSION_INDEXNOW",
    "Bing Webmaster Tools",
    "MC-A5-SRC-009",
    "sitemaps, URL Submission, and IndexNow",
    "Bing Webmaster Tools documents IndexNow, sitemap discovery, manual/API URL submission, and submission quotas.",
  ],
  [
    "016",
    "CRAWL_DIAGNOSTICS_PERFORMANCE",
    "Bing Webmaster Tools",
    "MC-A5-SRC-014",
    "Webmaster Support, Site Explorer performance, and crawl diagnostics",
    "Bing Webmaster Tools documents Site Explorer, URL Inspection, and Site Scan as tools for site or URL crawl and error diagnostics; the source does not establish ranking performance.",
  ],
  [
    "017",
    "STRUCTURED_DATA",
    "Bing Webmaster Tools",
    "MC-A5-SRC-010",
    "JSON-LD, Microdata, Microformats, and Open Graph markup inspection",
    "Bing URL Inspection documents the markup languages its Markup card can read and report.",
  ],
  [
    "018",
    "SEO_RECOMMENDATIONS_LIMITS",
    "Bing Webmaster Tools",
    "MC-A5-SRC-010",
    "URL Inspection diagnostics and suggested actions",
    "Bing URL Inspection provides diagnostics and suggested actions for detected URL issues.",
  ],
];

Object.freeze(atomicCoverageDefinitions);
export const A5_MICROSOFT_BING_COVERAGE_CONTRACT_COUNT = atomicCoverageDefinitions.length;
export const A5_MICROSOFT_BING_COVERAGE_CONTRACT_SHA256 = createHash("sha256")
  .update(JSON.stringify(atomicCoverageDefinitions))
  .digest("hex");
