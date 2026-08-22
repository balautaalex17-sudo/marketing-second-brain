import { createHash } from "node:crypto";

export const A11_NORMALIZATION_CONTRACT_VERSION = "A11_NORMALIZATION_V1";

// A11 is a projection over frozen A0-A10 records. These pins make an upstream
// edit fail closed instead of silently changing a normalized meaning.
export const upstreamManifestPins = Object.freeze([
  ["A0", "be5106d50c720143527fa11892c0223fbbdee4bcf081efe7e3753d1e406114fd"],
  ["A1", "49052726836c76c63089c2c735c0b5532c2974831348cf049495ceed8d389733"],
  ["A2", "717caa70c3f1449351bcd0884a32c5e136413abfa49dc79fdaa9cbe4fe35f077"],
  ["A3", "057ed328cb557dbee321257494ce6b37d34e5d435292e1c68f98d2dba8c22a8d"],
  ["A4", "8d7e19cd2b8648a56f75b25c90a9cc8b811dea124a89a3ffe44d6bb3641aed18"],
  ["A5", "7b33c7c761b35d917eca55965ebae37983506b9c7eb64afff5e07dbdc72fbf58"],
  ["A6", "7b490e584df226f62110102ef7600149aee9ee8c2240e5b8bf9f2e97e919d076"],
  ["A7", "6415d07d01f424a610997c68bb8ea18d76684bd56eee99ef74f253cdc5a06168"],
  ["A8", "32a757ebbe8846f050eda6594b63634c7c812835112d6d62bd56bcefd5e8c485"],
  ["A9", "36fc1eef193b4ea977f91961875592b258b696e659aa22728147272f587998e0"],
  ["A10", "8c4afb194560357868f937ea8715598a6655b3c72b5a75b2fe13c7bf84a92ccd"],
]);

export const canonicalHierarchy = Object.freeze([
  "BUSINESS",
  "ACCOUNT",
  "CAMPAIGN",
  "AD_GROUP_OR_AD_SET",
  "AD",
  "CREATIVE",
]);

export const canonicalObjectiveClasses = Object.freeze([
  "AWARENESS",
  "REACH",
  "TRAFFIC",
  "ENGAGEMENT",
  "LEADS",
  "SALES",
  "APP_INSTALLS_ACTIONS",
  "OFFLINE_STORE_OUTCOMES",
  "VIDEO_VIEWS",
]);

export const canonicalApiConcepts = Object.freeze([
  "OAUTH_OR_ACCESS_TOKEN",
  "PERMISSIONS_OR_SCOPES",
  "RATE_LIMITS",
  "PAGINATION",
  "WEBHOOKS",
  "BATCH_REQUESTS",
  "IDEMPOTENCY_OR_RETRY",
  "VERSIONING",
  "DEPRECATION",
  "ERRORS",
]);

export const hierarchyDefinitions = Object.freeze([
  ["Google Ads", "advertiser account", "ACCOUNT", "A1", "MC-A1-CLM-039"],
  ["Google Ads API", "manager account", null, "A1", "MC-A1-CLM-040"],
  ["Google Ads API", "login-customer-id request context", null, "A1", "MC-A1-CLM-041"],
  ["Google Ads", "campaign", "CAMPAIGN", "A1", "MC-A1-CLM-042"],
  ["Google Ads", "ad group", "AD_GROUP_OR_AD_SET", "A1", "MC-A1-CLM-043"],
  ["Google Ads", "ad", "AD", "A1", "MC-A1-CLM-044"],
  ["Google Ads", "asset", null, "A1", "MC-A1-CLM-045"],
  ["Google Ads API", "direct and inherited account roles", null, "A1", "MC-A1-CLM-135"],
  ["Meta Ads", "campaign", "CAMPAIGN", "A2", "MC-A2-CLM-007"],
  ["Meta Ads", "ad set", "AD_GROUP_OR_AD_SET", "A2", "MC-A2-CLM-007"],
  ["Meta Ads", "ad", "AD", "A2", "MC-A2-CLM-007"],
  ["TikTok Ads", "campaign", "CAMPAIGN", "A3", "MC-A3-CLM-001"],
  ["TikTok Ads", "ad group", "AD_GROUP_OR_AD_SET", "A3", "MC-A3-CLM-001"],
  ["TikTok Ads", "ad", "AD", "A3", "MC-A3-CLM-001"],
  ["LinkedIn Campaign Manager", "ad account", "ACCOUNT", "A4", "MC-A4-CLM-001"],
  ["LinkedIn Campaign Manager", "campaign group", "CAMPAIGN", "A4", "MC-A4-CLM-001"],
  ["LinkedIn Campaign Manager", "campaign", "CAMPAIGN", "A4", "MC-A4-CLM-001"],
  ["LinkedIn Campaign Manager", "creative", "CREATIVE", "A4", "MC-A4-CLM-001"],
  ["Microsoft Advertising API", "campaign", "CAMPAIGN", "A5", "MC-A5-CLM-001"],
  ["Microsoft Advertising API", "ad group", "AD_GROUP_OR_AD_SET", "A5", "MC-A5-CLM-001"],
  ["Microsoft Advertising API", "ad", "AD", "A5", "MC-A5-CLM-001"],
  ["Microsoft Advertising API", "keyword", null, "A5", "MC-A5-CLM-001"],
  ["Pinterest", "campaign", "CAMPAIGN", "A10", "MC-A10-CLM-001"],
  ["Pinterest", "ad group", "AD_GROUP_OR_AD_SET", "A10", "MC-A10-CLM-001"],
  ["Pinterest", "ad", "AD", "A10", "MC-A10-CLM-001"],
  ["Reddit", "ad account", "ACCOUNT", "A10", "MC-A10-CLM-010"],
  ["Reddit", "campaign", "CAMPAIGN", "A10", "MC-A10-CLM-010"],
  ["Reddit", "ad group", "AD_GROUP_OR_AD_SET", "A10", "MC-A10-CLM-010"],
  ["Reddit", "ad", "AD", "A10", "MC-A10-CLM-010"],
  ["Reddit", "structured post", "CREATIVE", "A10", "MC-A10-CLM-010"],
]);

export const objectiveDefinitions = Object.freeze([
  ["Google Ads", "Sales", "SALES", "A1", "MC-A1-CLM-063"],
  ["Google Ads", "Leads", "LEADS", "A1", "MC-A1-CLM-064"],
  ["Google Ads", "Website traffic", "TRAFFIC", "A1", "MC-A1-CLM-065"],
  ["Google Ads", "YouTube reach, views, and engagements", null, "A1", "MC-A1-CLM-066"],
  ["Google Ads", "App promotion", "APP_INSTALLS_ACTIONS", "A1", "MC-A1-CLM-067"],
  [
    "Google Ads",
    "store-related objective context",
    "OFFLINE_STORE_OUTCOMES",
    "A1",
    "MC-A1-CLM-068",
  ],
  [
    "Meta Ads",
    "campaign objective / conversion location / performance goal",
    null,
    "A2",
    "MC-A2-CLM-008",
  ],
  ["Pinterest", "Brand awareness", "AWARENESS", "A10", "MC-A10-CLM-002"],
  ["Pinterest", "Video completion", "VIDEO_VIEWS", "A10", "MC-A10-CLM-002"],
  ["Pinterest", "Leads", "LEADS", "A10", "MC-A10-CLM-002"],
  ["Pinterest", "Sales", "SALES", "A10", "MC-A10-CLM-002"],
  ["Pinterest", "Consideration", null, "A10", "MC-A10-CLM-002"],
  [
    "TikTok Ads",
    "awareness, consideration, and conversion categories",
    null,
    "A3",
    "MC-A3-CLM-002",
  ],
  ["LinkedIn Campaign Manager", "campaign objective selection", null, "A4", "MC-A4-CLM-002"],
  ["Reddit", "objective-specific campaign examples", null, "A10", "MC-A10-CLM-011"],
]);

export const scenarioGuardrailRequirements = Object.freeze([
  ["MC-A11-SCN-001", ["CLICK_IS_NOT_VISIT"]],
  ["MC-A11-SCN-002", ["GENERIC_CONVERSION_IS_NOT_PURCHASE"]],
  [
    "MC-A11-SCN-003",
    ["VIEW_THROUGH_IS_NOT_CLICK_THROUGH", "PLATFORM_REPORTING_IS_NOT_INCREMENTALITY"],
  ],
  ["MC-A11-SCN-004", ["EMAIL_DELIVERY_IS_NOT_INBOX_OR_BUSINESS_OUTCOME"]],
  ["MC-A11-SCN-005", ["SEARCH_STATES_ARE_INDEPENDENT"]],
  ["MC-A11-SCN-006", ["COMMERCE_ORDER_IS_NOT_PAID"]],
  ["MC-A11-SCN-007", ["CONDITIONAL_CHECKOUT_IS_NOT_DIRECT_PURCHASE"]],
  ["MC-A11-SCN-008", ["PROVIDER_AUTH_IS_NOT_INTERCHANGEABLE"]],
  ["MC-A11-SCN-009", ["UPSTREAM_HASH_DRIFT_FAILS_CLOSED"]],
  ["MC-A11-SCN-010", ["API_SUCCESS_IS_NOT_OUTCOME"]],
  ["MC-A11-SCN-011", ["COMMERCE_REFUND_OBJECT_IS_NOT_SETTLED"]],
  ["MC-A11-SCN-012", ["REDDIT_OBJECTIVE_DATE_CONTRADICTION"]],
]);

export const A11_NORMALIZATION_CONTRACT_COUNT =
  hierarchyDefinitions.length + objectiveDefinitions.length + scenarioGuardrailRequirements.length;
export const A11_NORMALIZATION_CONTRACT_SHA256 = createHash("sha256")
  .update(
    JSON.stringify({
      upstreamManifestPins,
      canonicalHierarchy,
      canonicalObjectiveClasses,
      canonicalApiConcepts,
      hierarchyDefinitions,
      objectiveDefinitions,
      scenarioGuardrailRequirements,
    }),
  )
  .digest("hex");
