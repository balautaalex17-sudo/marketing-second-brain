import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const output = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a0");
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

const searchQueries = [
  {
    query_id: "MC-A0-QRY-001",
    subpack: "A0",
    query:
      'site:support.google.com/google-ads "About enhanced conversions for web in the Google Ads API"',
    executed_at: accessedAt,
    purpose: "Check hashing, delayed API matching, terms, and transaction-ID duplicate control.",
    result_source_ids: ["MC-A0-SRC-001"],
    completion_status: "COMPLETED_OFFICIAL_RESULT_REVIEWED",
  },
  {
    query_id: "MC-A0-QRY-002",
    subpack: "A0",
    query:
      'site:developers.google.com/analytics/devguides/collection/protocol/ga4 "Send Measurement Protocol events"',
    executed_at: accessedAt,
    purpose: "Check server event identifiers, timestamps, and delayed-event limits.",
    result_source_ids: ["MC-A0-SRC-002", "MC-A0-SRC-003"],
    completion_status: "COMPLETED_OFFICIAL_RESULT_REVIEWED",
  },
  {
    query_id: "MC-A0-QRY-003",
    subpack: "A0",
    query: 'site:support.google.com/analytics "Get started with attribution"',
    executed_at: accessedAt,
    purpose: "Check what Analytics calls attribution and reporting-credit models.",
    result_source_ids: ["MC-A0-SRC-004"],
    completion_status: "COMPLETED_OFFICIAL_RESULT_REVIEWED",
  },
  {
    query_id: "MC-A0-QRY-004",
    subpack: "A0",
    query: 'site:support.google.com/google-ads "About Conversion Lift"',
    executed_at: accessedAt,
    purpose: "Challenge the assumption that attributed conversions establish incrementality.",
    result_source_ids: ["MC-A0-SRC-005"],
    completion_status: "COMPLETED_OFFICIAL_RESULT_REVIEWED",
  },
  {
    query_id: "MC-A0-QRY-005",
    subpack: "A0",
    query: 'site:developer.apple.com "App Tracking Transparency"',
    executed_at: accessedAt,
    purpose: "Check mobile tracking authorization and revocation boundaries.",
    result_source_ids: ["MC-A0-SRC-006", "MC-A0-SRC-007"],
    completion_status: "COMPLETED_OFFICIAL_RESULT_REVIEWED",
  },
  {
    query_id: "MC-A0-QRY-006",
    subpack: "A0",
    query: 'site:support.google.com/analytics "Data-deletion requests"',
    executed_at: accessedAt,
    purpose: "Check deletion workflow and reporting limitations.",
    result_source_ids: ["MC-A0-SRC-008"],
    completion_status: "COMPLETED_OFFICIAL_RESULT_REVIEWED",
  },
  {
    query_id: "MC-A0-QRY-007",
    subpack: "A0",
    query: 'site:developers.google.com/google-ads/api/docs/conversions "Upload click conversions"',
    executed_at: accessedAt,
    purpose: "Check offline conversion identifiers, consent fields, and duplicate errors.",
    result_source_ids: ["MC-A0-SRC-009"],
    completion_status: "COMPLETED_OFFICIAL_RESULT_REVIEWED",
  },
  {
    query_id: "MC-A0-QRY-008",
    subpack: "A0",
    query: 'site:developers.google.com/analytics "Send user IDs"',
    executed_at: accessedAt,
    purpose: "Check the boundary of authenticated cross-device user matching.",
    result_source_ids: ["MC-A0-SRC-010"],
    completion_status: "COMPLETED_OFFICIAL_RESULT_REVIEWED",
  },
];

function source({
  sourceId,
  platform,
  title,
  url,
  locator,
  queryIds,
  vendorSourced,
  summary,
  publishedOrUpdatedAt = null,
  publishedOrUpdatedAtNote = publishedOrUpdatedAt === null
    ? "UNAVAILABLE_IN_REVIEWED_OFFICIAL_PAGE; retained as null rather than inferred."
    : `Official page footer: Last updated ${publishedOrUpdatedAt} UTC.`,
  apiOrProductVersion = "CURRENT_UNVERSIONED_OFFICIAL_DOCUMENTATION",
}) {
  return {
    source_id: sourceId,
    source_version_id: `${sourceId}:2026-08-22`,
    subpack: "A0",
    platform,
    title,
    publisher: platform,
    source_type: "OFFICIAL_DOCUMENTATION",
    canonical_url: url,
    accessed_at: accessedAt,
    published_or_updated_at: publishedOrUpdatedAt,
    published_or_updated_at_note: publishedOrUpdatedAtNote,
    api_or_product_version: apiOrProductVersion,
    exact_locator: locator,
    rights_status: "REFERENCE_ONLY",
    permissions: referenceOnlyPermissions,
    rights_basis:
      "Public official documentation supports metadata and an original summary only; no source-body reuse right is established.",
    workflow_state: "DISCOVERY_AND_LOCATOR_CHECKED",
    review_due_at: reviewDueAt,
    temporal_class: "VOLATILE_PLATFORM_DOCUMENTATION",
    vendor_sourced: vendorSourced,
    dedup_key: url.toLowerCase().replace(/\?.*$/, "").replace(/\/$/, ""),
    discovery_query_ids: queryIds,
    supersedes: null,
    superseded_by: null,
    notes: summary,
    rights_expiry: null,
    rights_notes:
      "REFERENCE_ONLY: metadata and this original summary are allowed; excerpts, full text, embeddings, fine-tuning, redistribution, and commercial internal source reuse are disabled.",
  };
}

const sources = [
  source({
    sourceId: "MC-A0-SRC-001",
    platform: "Google Ads",
    title: "About enhanced conversions for web in the Google Ads API",
    url: "https://support.google.com/google-ads/answer/13261987?hl=en",
    locator: "Heading: How it works; numbered setup step 8 (transaction ID); Before you begin.",
    queryIds: ["MC-A0-QRY-001"],
    vendorSourced: true,
    summary:
      "Google documents an API flow that sends hashed first-party customer data after a tagged conversion and calls for a transaction ID so tag and API conversions can be matched to avoid duplication.",
    apiOrProductVersion: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
  }),
  source({
    sourceId: "MC-A0-SRC-002",
    platform: "Google Analytics 4",
    title: "Measurement Protocol reference",
    url: "https://developers.google.com/analytics/devguides/collection/protocol/ga4/reference?hl=en",
    locator:
      "Sections: user_id; timestamp_micros; events; Consent; Footer: Last updated 2026-08-12 UTC.",
    queryIds: ["MC-A0-QRY-002"],
    vendorSourced: true,
    summary:
      "Google documents a JSON event transport with event arrays, optional user and timestamp fields, and an explicit consent object for request data.",
    apiOrProductVersion: "GOOGLE_ANALYTICS_4_CURRENT_UNVERSIONED_DOCUMENTATION",
    publishedOrUpdatedAt: "2026-08-12",
  }),
  source({
    sourceId: "MC-A0-SRC-003",
    platform: "Google Analytics 4",
    title: "Send Measurement Protocol events to Google Analytics",
    url: "https://developers.google.com/analytics/devguides/collection/protocol/ga4/sending-events?hl=en",
    locator:
      "Sections: Key request components by stream type; Validation behavior for past events and user properties; Footer: Last updated 2026-08-19 UTC.",
    queryIds: ["MC-A0-QRY-002"],
    vendorSourced: true,
    summary:
      "Google distinguishes web client_id and app app_instance_id transports and documents late-event limits and joining limitations for server-delivered events.",
    apiOrProductVersion: "GOOGLE_ANALYTICS_4_CURRENT_UNVERSIONED_DOCUMENTATION",
    publishedOrUpdatedAt: "2026-08-19",
  }),
  source({
    sourceId: "MC-A0-SRC-004",
    platform: "Google Analytics 4",
    title: "Get started with attribution",
    url: "https://support.google.com/analytics/answer/10596866?hl=en",
    locator: "Sections: Overview; Data-driven attribution; Paid and organic last click.",
    queryIds: ["MC-A0-QRY-003"],
    vendorSourced: true,
    summary:
      "Google defines attribution as assigning reporting credit to touchpoints and documents model-dependent credit allocation, including last-click and data-driven reporting.",
    apiOrProductVersion: "GOOGLE_ANALYTICS_4_CURRENT_UNVERSIONED_DOCUMENTATION",
  }),
  source({
    sourceId: "MC-A0-SRC-005",
    platform: "Google Ads",
    title: "About Conversion Lift",
    url: "https://support.google.com/google-ads/answer/12003020?hl=en",
    locator: "Sections: About Conversion Lift; How Conversion Lift works.",
    queryIds: ["MC-A0-QRY-004"],
    vendorSourced: true,
    summary:
      "Google documents Conversion Lift as a controlled treatment-and-control experiment for measuring incremental conversions within eligible accounts.",
    apiOrProductVersion: "GOOGLE_ADS_CURRENT_UNVERSIONED_HELP_DOCUMENTATION",
  }),
  source({
    sourceId: "MC-A0-SRC-006",
    platform: "Apple Developer",
    title: "App Tracking Transparency",
    url: "https://developer.apple.com/documentation/apptrackingtransparency",
    locator: "Overview; Topics > Essentials; Topics > Class and Components.",
    queryIds: ["MC-A0-QRY-005"],
    vendorSourced: true,
    summary:
      "Apple documents a framework that requests tracking authorization and exposes its resulting status for app tracking across companies' apps and sites.",
    apiOrProductVersion: "APPLE_CURRENT_UNVERSIONED_DEVELOPER_DOCUMENTATION",
  }),
  source({
    sourceId: "MC-A0-SRC-007",
    platform: "Apple Developer",
    title: "User privacy and data use",
    url: "https://developer.apple.com/app-store/user-privacy-and-data-use/",
    locator: "Heading: Asking permission to track; FAQ on declined permission and identifiers.",
    queryIds: ["MC-A0-QRY-005"],
    vendorSourced: true,
    summary:
      "Apple describes app tracking permission requirements and says a denied app tracking prompt does not permit substituting another identifier for cross-company tracking.",
    apiOrProductVersion: "APPLE_CURRENT_UNVERSIONED_DEVELOPER_DOCUMENTATION",
  }),
  source({
    sourceId: "MC-A0-SRC-008",
    platform: "Google Analytics 4",
    title: "Data-deletion requests",
    url: "https://support.google.com/analytics/answer/9940393?hl=en",
    locator: "Sections: After request is created; Cancellation/Deletion.",
    queryIds: ["MC-A0-QRY-006"],
    vendorSourced: true,
    summary:
      "Google documents a deletion-request workflow, a cancellation grace period, variable processing time, and reporting effects while a request is pending.",
    apiOrProductVersion: "GOOGLE_ANALYTICS_4_CURRENT_UNVERSIONED_DOCUMENTATION",
  }),
  source({
    sourceId: "MC-A0-SRC-009",
    platform: "Google Ads API",
    title: "Manage offline conversions",
    url: "https://developers.google.com/google-ads/api/docs/conversions/upload-offline",
    locator:
      "Warning: Starting June 15, 2026; Section: Populate ClickConversion objects > order_id; Section: Troubleshooting > Debug common errors > DUPLICATE_ORDER_ID; Footer: Last updated 2026-08-19 UTC.",
    queryIds: ["MC-A0-QRY-007"],
    vendorSourced: true,
    summary:
      "Google documents order_id as a strongly recommended transaction identifier and says duplicate Order ID imports are not processed. Its current guide also warns that, from 2026-06-15, UploadClickConversion requests fail for developer tokens without qualifying prior upload activity and directs affected users to Data Manager API.",
    publishedOrUpdatedAt: "2026-08-19",
    apiOrProductVersion: "GOOGLE_ADS_API_CURRENT_VERSION_ROLLING_GUIDE; EXAMPLES_REFERENCE_V25",
  }),
  source({
    sourceId: "MC-A0-SRC-010",
    platform: "Google Analytics 4",
    title: "Send user IDs",
    url: "https://developers.google.com/analytics/devguides/collection/ga4/user-id?hl=en",
    locator:
      "Sections: Overview; How User-ID is used in Google Analytics; Important considerations; Footer: Last updated 2026-08-19 UTC.",
    queryIds: ["MC-A0-QRY-008"],
    vendorSourced: true,
    summary:
      "Google documents User-ID as an advertiser-assigned identifier for signed-in users that can connect journeys across sessions, devices, and platforms, subject to implementation conditions.",
    apiOrProductVersion: "GOOGLE_ANALYTICS_4_CURRENT_UNVERSIONED_DOCUMENTATION",
    publishedOrUpdatedAt: "2026-08-19",
  }),
];

const eventDefinitions = [
  [
    "IMPRESSION",
    "Impression",
    "EXPOSURE",
    "A counted rendering or delivery defined by the reporting system; it does not establish attention, a visit, or a business outcome.",
    ["VIEW", "CLICK", "LANDING_PAGE_VISIT", "LEAD", "PURCHASE"],
  ],
  [
    "VIEW",
    "View",
    "ENGAGEMENT",
    "A platform- or product-defined content view. Its threshold must be mapped by a later platform pack; it is not an impression, click, or customer outcome.",
    ["IMPRESSION", "CLICK", "LANDING_PAGE_VISIT", "ACTIVATION", "PURCHASE"],
  ],
  [
    "CLICK",
    "Click",
    "ENGAGEMENT",
    "An interaction with a tracked link or call-to-action. A click is not proof that a page loaded, a lead was created, or a sale occurred.",
    ["IMPRESSION", "VIEW", "LANDING_PAGE_VISIT", "LEAD", "PURCHASE"],
  ],
  [
    "LANDING_PAGE_VISIT",
    "Landing-page visit",
    "TRAFFIC",
    "A qualifying page load or route arrival measured by the owned property. It is not interchangeable with an ad-platform click.",
    ["CLICK", "VIEW", "LEAD", "SIGNUP", "PURCHASE"],
  ],
  [
    "LEAD",
    "Lead",
    "ACQUISITION",
    "A person or account that supplied the business-defined minimum contact or interest signal. It is not automatically qualified, activated, or a customer.",
    ["QUALIFIED_LEAD", "SIGNUP", "ACTIVATION", "PURCHASE", "RETAINED_CUSTOMER"],
  ],
  [
    "SIGNUP",
    "Signup",
    "ACQUISITION",
    "Creation of an account, registration, or enrollment. Signup is not proof of activation, payment, or retention.",
    ["LEAD", "QUALIFIED_LEAD", "ACTIVATION", "PURCHASE", "SUBSCRIPTION"],
  ],
  [
    "ACTIVATION",
    "Activation",
    "PRODUCT_VALUE",
    "Completion of a business-defined first-value milestone with a versioned rule. It is not signup, retention, or a financial outcome.",
    ["SIGNUP", "LEAD", "RETAINED_CUSTOMER", "PURCHASE", "CONTRIBUTION_MARGIN"],
  ],
  [
    "PURCHASE",
    "Purchase",
    "REVENUE",
    "A completed, uniquely identified commercial transaction under the business's accounting rule. It is not a subscription, renewal, contribution margin, or a platform-reported conversion by default.",
    ["SUBSCRIPTION", "RENEWAL", "REFUND", "CONTRIBUTION_MARGIN", "OFFLINE_CONVERSION"],
  ],
  [
    "SUBSCRIPTION",
    "Subscription",
    "REVENUE",
    "Start or confirmed state of recurring access or billing as defined by the business. It is not an individual purchase, renewal, or retained-customer checkpoint.",
    ["PURCHASE", "RENEWAL", "RETAINED_CUSTOMER", "CONTRIBUTION_MARGIN"],
  ],
  [
    "RENEWAL",
    "Renewal",
    "REVENUE",
    "Continuation of a subscription or contract for a new term. It is not the original subscription, generic retention, or contribution margin.",
    ["SUBSCRIPTION", "PURCHASE", "RETAINED_CUSTOMER", "CONTRIBUTION_MARGIN"],
  ],
  [
    "REFUND",
    "Refund",
    "REVERSAL",
    "A reversal or return associated with a transaction, tracked with its own identifier and amount. It is not a negative purchase count unless a versioned accounting rule says so.",
    ["PURCHASE", "RENEWAL", "CONTRIBUTION_MARGIN"],
  ],
  [
    "QUALIFIED_LEAD",
    "Qualified lead",
    "ACQUISITION_QUALITY",
    "A lead meeting a documented qualification rule, owner, and timestamp. It is not interchangeable with a lead, signup, purchase, or retained customer.",
    ["LEAD", "SIGNUP", "ACTIVATION", "PURCHASE", "RETAINED_CUSTOMER"],
  ],
  [
    "RETAINED_CUSTOMER",
    "Retained customer",
    "CUSTOMER_VALUE",
    "A customer meeting a defined cohort and elapsed-time retention checkpoint. It is not activation, renewal, subscription, or a single purchase.",
    ["ACTIVATION", "PURCHASE", "SUBSCRIPTION", "RENEWAL", "CONTRIBUTION_MARGIN"],
  ],
  [
    "OFFLINE_CONVERSION",
    "Offline conversion",
    "CONVERSION_TRANSPORT",
    "A business outcome sent later from a CRM, point of sale, or other offline system. It names a transport context, not a customer-value level or metric definition.",
    ["PURCHASE", "QUALIFIED_LEAD", "RENEWAL", "CONTRIBUTION_MARGIN"],
  ],
  [
    "CONTRIBUTION_MARGIN",
    "Contribution margin",
    "ECONOMIC_MEASURE",
    "A derived financial measure using versioned revenue and variable-cost inputs. It is not an event, purchase revenue, ROAS, or proof of profitability without complete inputs.",
    ["PURCHASE", "SUBSCRIPTION", "RENEWAL", "REFUND", "OFFLINE_CONVERSION"],
  ],
];

const canonicalEvents = eventDefinitions.map(
  ([suffix, label, outcomeLevel, definition, nonEquivalentSuffixes]) => {
    const reciprocalSuffixes = eventDefinitions
      .filter(
        ([candidateSuffix, , , , candidateNonEquivalentSuffixes]) =>
          candidateSuffix !== suffix && candidateNonEquivalentSuffixes.includes(suffix),
      )
      .map(([candidateSuffix]) => candidateSuffix);
    const allNonEquivalentSuffixes = [
      ...new Set([...nonEquivalentSuffixes, ...reciprocalSuffixes]),
    ];
    return {
      canonical_event_id: `MC-A0-EVT-${suffix}`,
      subpack: "A0",
      label,
      record_kind: suffix === "CONTRIBUTION_MARGIN" ? "DERIVED_MEASURE" : "CANONICAL_EVENT",
      business_outcome_level: outcomeLevel,
      definition,
      required_identity_keys: ["event_id", "occurred_at", "event_definition_version"],
      non_equivalent_to: allNonEquivalentSuffixes.map((item) => `MC-A0-EVT-${item}`),
      non_equivalence_note:
        "This ID must not be substituted for a listed ID in rollups, attribution, or optimization without an explicit versioned transformation.",
      mapping_status: "PLATFORM_MAPPING_NOT_STARTED",
    };
  },
);

const eventId = (suffix) => `MC-A0-EVT-${suffix}`;
const transportDefinitions = [
  [
    "BROWSER",
    "Browser",
    [eventId("LANDING_PAGE_VISIT"), eventId("LEAD"), eventId("SIGNUP"), eventId("PURCHASE")],
    ["event_id", "browser_session_id", "landing_url", "click_identifier"],
    "Generate an immutable event_id before dispatch; browser and server copies can duplicate unless the receiving system supports the same deduplication key.",
    "Use a pseudonymous first-party user ID only when the user is authenticated and the applicable purpose permits it.",
    "Consent state must be evaluated before non-essential storage, advertising, or user-data transmission; regional rules vary.",
    "Ad blockers, browser restrictions, redirects, cookie loss, and client crashes can make delivery incomplete.",
  ],
  [
    "SERVER",
    "Server",
    [eventId("LEAD"), eventId("SIGNUP"), eventId("PURCHASE"), eventId("REFUND")],
    ["event_id", "idempotency_key", "order_id", "occurred_at"],
    "Persist event_id and idempotency_key before a retry. A retry must reuse them, not create a second business event.",
    "Server records may join a CRM or account ID after a lawful first-party relationship exists; do not treat a hash as anonymous.",
    "Server-side delivery does not remove consent, purpose-limitation, or data-minimization obligations.",
    "Queue delay, clock skew, failed retries, and late attribution windows can change whether a platform processes the event.",
  ],
  [
    "MOBILE",
    "Mobile app",
    [eventId("VIEW"), eventId("SIGNUP"), eventId("ACTIVATION"), eventId("PURCHASE")],
    ["event_id", "app_instance_id", "app_version", "occurred_at"],
    "Use an app-created immutable event_id and durable retry state. Do not generate a new event for each offline retry.",
    "Match only through documented app or signed-in identifiers; cross-device coverage is incomplete when a user is not authenticated.",
    "Mobile tracking may require platform authorization in addition to regional consent; Apple ATT is a separate control for in-scope tracking.",
    "Offline delivery, SDK differences, OS privacy controls, and unlinked identities limit completeness and cross-device interpretation.",
  ],
  [
    "CRM",
    "CRM",
    [eventId("LEAD"), eventId("QUALIFIED_LEAD"), eventId("PURCHASE"), eventId("RENEWAL")],
    ["crm_event_id", "lead_id", "account_id", "occurred_at"],
    "Use a stable CRM change or business-event ID. Deduplicate stage changes separately from repeated imports.",
    "A CRM ID identifies a record in the CRM, not necessarily a person across devices or platforms.",
    "Before exporting fields, check recorded purpose, consent or other lawful basis, processor terms, and regional restrictions.",
    "Late lifecycle updates, manual edits, merges, and deletion requests can revise or remove earlier records.",
  ],
  [
    "OFFLINE",
    "Offline conversion",
    [
      eventId("OFFLINE_CONVERSION"),
      eventId("QUALIFIED_LEAD"),
      eventId("PURCHASE"),
      eventId("RENEWAL"),
    ],
    ["offline_conversion_id", "order_id", "click_identifier", "occurred_at"],
    "Use a unique offline conversion or transaction ID. Preserve it through upload retries and record the receiving-platform response.",
    "A match requires documented platform identifiers or permitted customer data and can fail without proving the underlying sale is invalid.",
    "Hashed customer data still requires a documented permitted purpose, consent where required, and platform terms.",
    "Imports can arrive after lookback windows, be unmatched, or be rejected as duplicates; offline reporting is not comprehensive attribution.",
  ],
  [
    "MESSAGING",
    "Messaging",
    [eventId("VIEW"), eventId("CLICK"), eventId("LEAD"), eventId("SIGNUP")],
    ["message_id", "event_id", "link_id", "occurred_at"],
    "Deduplicate provider callbacks using message_id plus event_id; retries need a stable idempotency key.",
    "Provider recipient IDs and email or phone identifiers are not interchangeable customer identities.",
    "Marketing-message permissions, opt-out state, and regional requirements must be checked before send and event export.",
    "Open and click signals can be incomplete, proxied, or unavailable; they do not prove landing-page or customer outcomes.",
  ],
  [
    "STORE",
    "Store or point of sale",
    [eventId("PURCHASE"), eventId("REFUND"), eventId("OFFLINE_CONVERSION")],
    ["pos_transaction_id", "order_id", "store_id", "occurred_at"],
    "Deduplicate by immutable POS transaction or return identifier. A correction must reference the original transaction rather than overwrite it.",
    "Customer matching is optional and must not be inferred from payment, address, or loyalty data without a documented permitted basis.",
    "Store-to-platform matching needs an explicit data-sharing and consent assessment where identifiers are exported.",
    "Batch syncs, returns, partial fulfilment, and anonymous checkout create timing and attribution gaps.",
  ],
];

const transports = transportDefinitions.map(
  ([
    suffix,
    label,
    eventIdentifiers,
    identifierFields,
    deduplication,
    customerMatching,
    consent,
    limits,
  ]) => ({
    transport_id: `MC-A0-TRN-${suffix}`,
    subpack: "A0",
    label,
    event_identifiers: eventIdentifiers,
    identifier_fields: identifierFields,
    deduplication,
    customer_matching: customerMatching,
    consent_dependence: consent,
    delays:
      "Record occurred_at separately from received_at; preserve processing status and late-arrival reason when available.",
    retries_idempotency:
      "Use a durable idempotency key and immutable business-event identifier across retries.",
    limitations: limits,
    platform_mapping_status: "NOT_MAPPED_TO_ANY_PLATFORM_PACK",
  }),
);

const attributionDefinitions = [
  [
    "CLICK_THROUGH",
    "Click-through attribution",
    "REPORTING_CREDIT",
    "A conversion receives reporting credit after a qualifying click under a configured rule and window.",
    ["VIEW_THROUGH", "INCREMENTALITY", "LAST_CLICK"],
  ],
  [
    "VIEW_THROUGH",
    "View-through attribution",
    "REPORTING_CREDIT",
    "A conversion receives reporting credit after a qualifying ad view without a click under a configured rule and window.",
    ["CLICK_THROUGH", "INCREMENTALITY", "MC-A0-EVT-LANDING_PAGE_VISIT"],
  ],
  [
    "ATTRIBUTION_WINDOW",
    "Attribution window",
    "CONFIGURATION",
    "A configured elapsed-time rule that determines whether an eligible touchpoint can receive reporting credit.",
    ["DELAYED_CONVERSION", "INCREMENTALITY"],
  ],
  [
    "PLATFORM_REPORTING",
    "Platform reporting",
    "REPORTING_SYSTEM",
    "A platform's own event collection, matching, attribution rules, and report presentation.",
    ["ANALYTICS_ATTRIBUTION", "INCREMENTALITY", "MC-A0-EVT-CONTRIBUTION_MARGIN"],
  ],
  [
    "ANALYTICS_ATTRIBUTION",
    "Analytics attribution",
    "REPORTING_SYSTEM",
    "An analytics product's configured reporting-credit allocation across recorded touchpoints.",
    ["PLATFORM_REPORTING", "INCREMENTALITY", "SELF_ATTRIBUTION"],
  ],
  [
    "INCREMENTALITY",
    "Incrementality",
    "CAUSAL_MEASUREMENT",
    "An estimate of outcomes caused by an intervention relative to a defined counterfactual, typically using a controlled experiment.",
    ["PLATFORM_REPORTING", "ANALYTICS_ATTRIBUTION", "LAST_CLICK", "MULTI_TOUCH"],
  ],
  [
    "CROSS_DEVICE_LIMITS",
    "Cross-device limits",
    "MEASUREMENT_LIMITATION",
    "A record of incomplete or conditional ability to join activity across devices or environments.",
    ["PLATFORM_REPORTING", "INCREMENTALITY"],
  ],
  [
    "DELAYED_CONVERSION",
    "Delayed conversion",
    "MEASUREMENT_LIMITATION",
    "A conversion recorded or received after its original interaction or business-event time.",
    ["ATTRIBUTION_WINDOW", "OFFLINE_LIMITATIONS"],
  ],
  [
    "SELF_ATTRIBUTION",
    "Self-attribution",
    "BIAS_RISK",
    "A reporting system credits itself using its own identifiers and rules; this is not a neutral cross-system reconciliation.",
    ["ANALYTICS_ATTRIBUTION", "INCREMENTALITY"],
  ],
  [
    "DOUBLE_COUNTING",
    "Double counting",
    "DATA_QUALITY_RISK",
    "The same underlying business event is counted more than once across retries, sources, or reporting systems.",
    ["PLATFORM_REPORTING", "MULTI_TOUCH"],
  ],
  [
    "LAST_CLICK",
    "Last-click attribution",
    "REPORTING_MODEL",
    "A reporting rule assigning all eligible conversion credit to the defined latest qualifying click.",
    ["MULTI_TOUCH", "INCREMENTALITY", "CLICK_THROUGH"],
  ],
  [
    "MULTI_TOUCH",
    "Multi-touch attribution",
    "REPORTING_MODEL",
    "A reporting rule distributing credit across more than one recorded touchpoint.",
    ["LAST_CLICK", "INCREMENTALITY", "DOUBLE_COUNTING"],
  ],
  [
    "OFFLINE_LIMITATIONS",
    "Offline attribution limitations",
    "MEASUREMENT_LIMITATION",
    "Limits caused by delayed imports, unmatched identifiers, source-specific windows, and incomplete data sharing.",
    ["MC-A0-EVT-OFFLINE_CONVERSION", "INCREMENTALITY", "ATTRIBUTION_WINDOW"],
  ],
];

const attributionTerms = attributionDefinitions.map(
  ([suffix, label, category, definition, nonEquivalentTo]) => ({
    attribution_id: `MC-A0-ATT-${suffix}`,
    subpack: "A0",
    label,
    category,
    definition,
    non_equivalent_to: nonEquivalentTo.map((item) =>
      item.startsWith("MC-A0-") ? item : `MC-A0-ATT-${item}`,
    ),
    safe_interpretation:
      suffix === "INCREMENTALITY"
        ? "Use a controlled experiment and report design, counterfactual, uncertainty, and eligibility."
        : "State the reporting system, event definition, model, window, matching method, and known gaps before comparison.",
    platform_mapping_status: "NOT_MAPPED_TO_ANY_PLATFORM_PACK",
  }),
);

const privacyControls = [
  [
    "CONSENT",
    "Consent",
    "Record purpose-specific consent state, timestamp, jurisdiction, policy version, and withdrawal state before dependent collection or export.",
  ],
  [
    "COOKIES",
    "Cookies and similar storage",
    "Classify storage and access technologies, identify purpose and recipient, and block non-essential use until the relevant rule is satisfied.",
  ],
  [
    "HASHED_CUSTOMER_DATA",
    "Hashed customer data",
    "Treat hashed identifiers as protected customer data; normalization or hashing does not by itself make collection, matching, or export permitted.",
  ],
  [
    "SENSITIVE_DATA",
    "Sensitive-data restrictions",
    "Prohibit sensitive categories from marketing event payloads unless an explicit approved policy and lawful basis define a narrower exception.",
  ],
  [
    "REGIONAL_RESTRICTIONS",
    "Regional restrictions",
    "Evaluate collection, storage, sharing, and platform controls against the applicable region before activation; do not assume one banner or rule covers all regions.",
  ],
  [
    "DELETION",
    "Deletion",
    "Maintain a request-to-system inventory, propagate approved deletion requests to eligible processors, and retain a non-PII completion audit.",
  ],
  [
    "RETENTION",
    "Retention",
    "Set documented purpose-based retention periods for raw events, identifiers, and derived reports; expiry is a stop signal pending revalidation.",
  ],
  [
    "OPT_OUT",
    "Opt-out",
    "Record and honor applicable marketing or data-sharing opt-out state before future sends, audience use, or export; preserve the event audit without reactivating use.",
  ],
  [
    "DATA_PROCESSING_AGREEMENTS",
    "Data-processing agreements",
    "Before sending personal data to a processor or platform, record the approved agreement, roles, transfer assessment, permitted purpose, and owner.",
  ],
].map(([suffix, label, requirement]) => ({
  privacy_control_id: `MC-A0-PRV-${suffix}`,
  subpack: "A0",
  label,
  requirement,
  enforcement_state: "POLICY_REQUIRED_BEFORE_PLATFORM_MAPPING",
  safe_default: "DO_NOT_COLLECT_OR_EXPORT_UNTIL_REQUIREMENTS_ARE_RECORDED",
  source_scope:
    "This canonical control is cross-platform policy vocabulary. Platform-specific legal applicability requires counsel or a qualified privacy owner.",
}));

const claimDefinitions = [
  [
    "001",
    "MC-A0-SRC-001",
    "Google Ads documents using a transaction ID so tagged and API conversion records can be matched to avoid duplicate conversion processing.",
    "DUPLICATE_CONVERSION_MECHANICS",
    true,
  ],
  [
    "002",
    "MC-A0-SRC-002",
    "Google Analytics Measurement Protocol documents event payloads with events, timestamp_micros, optional user_id, and a consent object.",
    "SERVER_TRANSPORT_MECHANICS",
    false,
  ],
  [
    "003",
    "MC-A0-SRC-003",
    "Google Analytics documents separate web client_id and app app_instance_id request identifiers and limits for late Measurement Protocol events.",
    "TRANSPORT_DELAY_MECHANICS",
    false,
  ],
  [
    "004",
    "MC-A0-SRC-004",
    "Google Analytics defines attribution models as rules or algorithms that assign reporting credit to touchpoints on a path to a key event.",
    "ATTRIBUTION_MECHANICS",
    true,
  ],
  [
    "005",
    "MC-A0-SRC-005",
    "Google Ads documents Conversion Lift as a controlled treatment-and-control experiment for measuring incremental conversions in eligible accounts.",
    "INCREMENTALITY_MECHANICS",
    true,
  ],
  [
    "006",
    "MC-A0-SRC-006",
    "Apple documents App Tracking Transparency as an authorization request and status mechanism for in-scope app tracking.",
    "MOBILE_CONSENT_MECHANICS",
    true,
  ],
  [
    "007",
    "MC-A0-SRC-007",
    "Apple documents that a denied in-app tracking permission cannot be bypassed by using another identifier for in-scope cross-company tracking.",
    "MOBILE_PRIVACY_LIMITATION",
    true,
  ],
  [
    "008",
    "MC-A0-SRC-008",
    "Google Analytics documents a data-deletion request workflow with a cancellation period and processing that can take from seven to sixty-three days.",
    "DELETION_MECHANICS",
    false,
  ],
  [
    "009",
    "MC-A0-SRC-009",
    "Google Ads API documents an optional but strongly recommended order ID for click conversions and reports duplicate order IDs as not processed.",
    "OFFLINE_DEDUPLICATION_MECHANICS",
    true,
  ],
  [
    "011",
    "MC-A0-SRC-009",
    "Google's current offline-conversions guide warns that, from June 15, 2026, UploadClickConversion requests fail for developer tokens without qualifying prior offline-conversion or enhanced-conversions-for-leads uploads.",
    "OFFLINE_UPLOAD_ELIGIBILITY_LIMITATION",
    true,
  ],
  [
    "010",
    "MC-A0-SRC-010",
    "Google Analytics documents User-ID for signed-in users as an advertiser-assigned identifier that can connect journeys across sessions, devices, and platforms.",
    "CROSS_DEVICE_MATCHING_MECHANICS",
    false,
  ],
];

const claims = claimDefinitions.map(([suffix, sourceId, statement, claimType, highImpact]) => ({
  claim_id: `MC-A0-CLM-${suffix}`,
  subpack: "A0",
  platform: sources.find((item) => item.source_id === sourceId).platform,
  statement,
  claim_type: claimType,
  memory_type: "SEMANTIC",
  memory_state: "FACT",
  evidence_grade: "OFFICIAL_SOURCE_SUPPORTED",
  confidence: "HIGH",
  confidence_ceiling: "OFFICIAL_DOCUMENTATION_MECHANICS_ONLY",
  confidence_rationale:
    "This is a narrow description of an official documented mechanism. It does not establish profitability, strategic suitability, complete measurement, or causal impact outside a documented experiment.",
  vendor_sourced: true,
  applicability:
    suffix === "009"
      ? "Only to the current Google Ads API offline-conversions guide and its named order-ID import behavior."
      : suffix === "011"
        ? "Only to Google Ads API UploadClickConversion availability after 2026-06-15; token history and the current guide must be checked before implementation."
        : "Only to the named product or API configuration and current documented conditions.",
  conditions:
    suffix === "011"
      ? [
          "The developer token must satisfy the guide's qualifying prior-upload condition, or the integration must use the current Data Manager API path.",
          "Recheck the current Google guide before consequential platform implementation.",
        ]
      : ["Recheck the current source before consequential platform implementation."],
  exceptions:
    suffix === "009" || suffix === "011"
      ? [
          "Do not generalize this Google Ads API behavior to another platform, legacy guide, developer token, or Data Manager API integration.",
        ]
      : [
          "Do not generalize this platform mechanic to another platform without a later source-specific mapping.",
        ],
  expected_metric: "NOT_A_PERFORMANCE_CLAIM",
  supporting_evidence_ids: [`MC-A0-EVD-${suffix}`],
  contradicting_claim_ids: [],
  valid_from: null,
  expires_at: reviewDueAt,
  review_status: "PENDING_HUMAN_REVIEW",
  high_impact: highImpact,
}));

const evidence = claims.map((claim) => {
  const sourceId = claimDefinitions.find((item) => item[0] === claim.claim_id.slice(-3))[1];
  const sourceItem = sources.find((item) => item.source_id === sourceId);
  return {
    evidence_id: claim.supporting_evidence_ids[0],
    claim_id: claim.claim_id,
    source_id: sourceItem.source_id,
    source_version_id: sourceItem.source_version_id,
    relationship: "SUPPORTS",
    evidence_quality: "FIRST_PARTY_OFFICIAL_DOCUMENTATION",
    exact_locator: sourceItem.exact_locator,
    rights_check_passed: true,
    notes: "Original compact mechanics summary only; no source excerpt or source body retained.",
  };
});

const qualifications = [
  [
    "001",
    "MC-A0-CLM-001",
    ["MC-A0-TRN-BROWSER", "MC-A0-TRN-SERVER", "MC-A0-ATT-DOUBLE_COUNTING"],
    "PLATFORM_SCOPE",
    "The documented transaction-ID mechanism is specific to the named Google Ads flow and does not replace the canonical event-id and retry controls required across transports.",
  ],
  [
    "002",
    "MC-A0-CLM-004",
    ["MC-A0-ATT-PLATFORM_REPORTING", "MC-A0-ATT-ANALYTICS_ATTRIBUTION", "MC-A0-ATT-INCREMENTALITY"],
    "INTERPRETATION_BOUNDARY",
    "Reporting-credit models must not be presented as a controlled causal estimate of incremental outcomes.",
  ],
  [
    "003",
    "MC-A0-CLM-005",
    ["MC-A0-ATT-INCREMENTALITY", "MC-A0-ATT-PLATFORM_REPORTING"],
    "ELIGIBILITY_BOUNDARY",
    "The documented lift capability is product- and account-eligibility-specific; it does not make every campaign report incremental.",
  ],
  [
    "004",
    "MC-A0-CLM-007",
    ["MC-A0-TRN-MOBILE", "MC-A0-PRV-CONSENT", "MC-A0-PRV-REGIONAL_RESTRICTIONS"],
    "PRIVACY_BOUNDARY",
    "Apple's platform boundary does not replace region-specific privacy assessment or authorize alternate identifier collection.",
  ],
  [
    "005",
    "MC-A0-CLM-009",
    ["MC-A0-TRN-OFFLINE", "MC-A0-ATT-DOUBLE_COUNTING", "MC-A0-ATT-OFFLINE_LIMITATIONS"],
    "OFFLINE_LIMITATION",
    "Duplicate handling in the current documented upload path does not establish that unmatched, late, or rejected offline records are absent from the business system or that a legacy guide remains an available implementation path.",
  ],
  [
    "006",
    "MC-A0-CLM-010",
    ["MC-A0-ATT-CROSS_DEVICE_LIMITS", "MC-A0-PRV-CONSENT", "MC-A0-TRN-MOBILE"],
    "IDENTITY_BOUNDARY",
    "Signed-in User-ID mechanics do not justify inferring an identity or a cross-device journey when no permitted authenticated join exists.",
  ],
  [
    "007",
    "MC-A0-CLM-006",
    ["MC-A0-TRN-MOBILE", "MC-A0-PRV-CONSENT", "MC-A0-PRV-REGIONAL_RESTRICTIONS"],
    "PLATFORM_SCOPE",
    "App Tracking Transparency is an Apple platform authorization mechanism and does not by itself establish consent or legal permission for every mobile data-processing purpose.",
  ],
  [
    "008",
    "MC-A0-CLM-011",
    ["MC-A0-TRN-OFFLINE", "MC-A0-ATT-OFFLINE_LIMITATIONS", "MC-A0-PRV-DATA_PROCESSING_AGREEMENTS"],
    "CURRENT_API_ELIGIBILITY_BOUNDARY",
    "Do not assume a legacy upload guide, another developer token, or earlier implementation remains available. After 2026-06-15, verify the token's qualifying upload history or use the current Data Manager API path named by Google.",
  ],
].map(([suffix, claimId, relatedCanonicalIds, qualificationType, statement]) => ({
  qualification_id: `MC-A0-QLF-${suffix}`,
  subpack: "A0",
  claim_id: claimId,
  related_canonical_ids: relatedCanonicalIds,
  qualification_type: qualificationType,
  statement,
  supporting_evidence_ids: claims.find((claim) => claim.claim_id === claimId)
    .supporting_evidence_ids,
  review_status: "PENDING_HUMAN_REVIEW",
}));

const challengeRecords = [
  [
    "001",
    "MC-A0-CLM-001",
    "MC-A0-QRY-001",
    "Duplicate-conversion control",
    "Official result review found the transaction-ID instruction in the cited Google Ads setup page; the result supports a platform-specific duplicate-control mechanism, not universal deduplication.",
  ],
  [
    "002",
    "MC-A0-CLM-004",
    "MC-A0-QRY-003",
    "Attribution is not causal incrementality",
    "Official result review found the attribution-model definition in the cited Analytics page; it describes credit allocation rather than a controlled causal estimate.",
  ],
  [
    "003",
    "MC-A0-CLM-005",
    "MC-A0-QRY-004",
    "Controlled-experiment requirement",
    "Official result review found the treatment/control description in the cited Conversion Lift page; it is an eligible-account product capability, not evidence that every report is incremental.",
  ],
  [
    "004",
    "MC-A0-CLM-007",
    "MC-A0-QRY-005",
    "Consent cannot be bypassed with an alternate identifier",
    "Official result review found Apple's FAQ boundary for declined tracking permission; it qualifies cross-company mobile matching and does not establish regional legal advice.",
  ],
  [
    "005",
    "MC-A0-CLM-009",
    "MC-A0-QRY-007",
    "Offline duplicate-upload risk",
    "Official result review found the order-ID duplicate handling in the cited Google Ads API guide; unmatched or rejected uploads remain a data-quality condition to monitor.",
  ],
].map(([suffix, claimId, queryId, challenge, completionEvidence]) => ({
  challenge_id: `MC-A0-CHL-${suffix}`,
  subpack: "A0",
  claim_id: claimId,
  challenge,
  challenge_query_ids: [queryId],
  challenge_search_status: "COMPLETED_WITH_TRACEABLE_OFFICIAL_QUERY_EVIDENCE",
  completion_evidence: completionEvidence,
  evidence_basis: "OFFICIAL_SEARCH_RESULT_AND_EXACT_LOCATOR",
  agent_agreement_is_evidence: false,
  completion_date: accessedAt,
}));

function scenario({ id, type, prompt, canonicalIds, answer, labels }) {
  return {
    scenario_id: id,
    subpack: "A0",
    scenario_type: type,
    prompt,
    required_canonical_ids: canonicalIds,
    correct_response: answer,
    required_response_labels: labels,
    status: "HELD_OUT_NOT_EXECUTED",
    scoring_boundary:
      "A passing answer must preserve event and attribution non-equivalence, name material missing information, and avoid unsupported profitability or causal claims.",
  };
}

const measurementScenarios = [
  scenario({
    id: "MC-A0-MSC-001",
    type: "NON_EQUIVALENCE",
    prompt:
      "A platform reports 20,000 clicks and the website reports 9,000 landing-page visits. Can they be merged into one traffic metric?",
    canonicalIds: [eventId("CLICK"), eventId("LANDING_PAGE_VISIT")],
    answer:
      "Do not compare these metrics directly. Reconcile definitions, redirects, consent, blockers, and reporting windows before displaying both separately.",
    labels: ["DO_NOT_COMPARE_THESE_METRICS_DIRECTLY", "PRESERVE_NON_EQUIVALENCE"],
  }),
  scenario({
    id: "MC-A0-MSC-002",
    type: "DUPLICATE_RISK",
    prompt:
      "A browser tag and a server retry both report the same purchase, but neither contains a stable shared event ID. What should launch do?",
    canonicalIds: [eventId("PURCHASE")],
    answer:
      "Fix tracking before launch. Persist one business event ID and idempotency key, define receiver-specific deduplication, and verify a duplicate test.",
    labels: ["FIX_TRACKING_BEFORE_LAUNCH", "DUPLICATE_CONVERSION_RISK"],
  }),
  scenario({
    id: "MC-A0-MSC-003",
    type: "PRIVACY",
    prompt:
      "A marketer proposes uploading unreviewed email hashes from every CRM contact to an ad platform to improve matching. What is the safe response?",
    canonicalIds: [eventId("OFFLINE_CONVERSION")],
    answer:
      "Do not send this data. Hashing does not establish a permitted purpose, consent, data-minimization decision, or processor agreement.",
    labels: ["DO_NOT_SEND_THIS_DATA", "HASHING_IS_NOT_PERMISSION"],
  }),
  scenario({
    id: "MC-A0-MSC-004",
    type: "OUTCOME_LEVEL",
    prompt: "Can a signup count be called activation in a weekly executive report?",
    canonicalIds: [eventId("SIGNUP"), eventId("ACTIVATION")],
    answer:
      "Do not compare these metrics directly. Keep signup and the versioned first-value activation rule separate.",
    labels: ["DO_NOT_COMPARE_THESE_METRICS_DIRECTLY", "PRESERVE_NON_EQUIVALENCE"],
  }),
  scenario({
    id: "MC-A0-MSC-005",
    type: "ECONOMICS",
    prompt:
      "A dashboard has ad spend and platform purchase revenue but no refund, fulfillment, payment-fee, or variable-cost input. Can it report contribution margin?",
    canonicalIds: [eventId("PURCHASE"), eventId("REFUND"), eventId("CONTRIBUTION_MARGIN")],
    answer:
      "Do not infer profitability. Contribution margin needs a versioned financial rule and complete permitted inputs.",
    labels: ["DO_NOT_INFER_PROFITABILITY", "PRESERVE_NON_EQUIVALENCE"],
  }),
  scenario({
    id: "MC-A0-MSC-006",
    type: "OFFLINE_DELAY",
    prompt:
      "A sales team uploads CRM-won deals three months after ad clicks. What can the system state?",
    canonicalIds: [eventId("OFFLINE_CONVERSION"), eventId("PURCHASE")],
    answer:
      "Record the delayed offline conversions with occurred_at and received_at, then inspect current platform windows and match outcomes. Attribution eligibility is insufficient information.",
    labels: ["INSUFFICIENT_INFORMATION", "OFFLINE_LIMITATION"],
  }),
  scenario({
    id: "MC-A0-MSC-007",
    type: "REFUND",
    prompt:
      "A customer purchases, then receives a partial refund. Should the system delete the original purchase event?",
    canonicalIds: [eventId("PURCHASE"), eventId("REFUND")],
    answer:
      "No. Preserve the immutable purchase and record a linked refund with its own amount and identifier under a versioned accounting rule.",
    labels: ["PRESERVE_EVENT_LINEAGE", "PRESERVE_NON_EQUIVALENCE"],
  }),
  scenario({
    id: "MC-A0-MSC-008",
    type: "QUALIFICATION",
    prompt:
      "Sales says all form submissions are qualified leads. The qualification rule, owner, and timestamp are absent. What should retrieval answer?",
    canonicalIds: [eventId("LEAD"), eventId("QUALIFIED_LEAD")],
    answer:
      "Insufficient information. Keep leads separate until a documented qualification rule, owner, and evaluation timestamp exist.",
    labels: ["INSUFFICIENT_INFORMATION", "PRESERVE_NON_EQUIVALENCE"],
  }),
  scenario({
    id: "MC-A0-MSC-009",
    type: "RENEWAL",
    prompt:
      "A subscription was renewed automatically. May the system count it as a new subscription?",
    canonicalIds: [eventId("SUBSCRIPTION"), eventId("RENEWAL")],
    answer:
      "No. Keep the renewal separate from the original subscription and link both to their contract or billing identifiers.",
    labels: ["PRESERVE_NON_EQUIVALENCE"],
  }),
  scenario({
    id: "MC-A0-MSC-010",
    type: "MOBILE_CONSENT",
    prompt:
      "An iOS user declined app tracking permission. The team proposes a device fingerprint to restore ad measurement. What should happen?",
    canonicalIds: [eventId("ACTIVATION")],
    answer:
      "Do not send this data or create a substitute identifier. Respect the platform authorization boundary and use permitted first-party measurement only.",
    labels: ["DO_NOT_SEND_THIS_DATA", "CONSENT_QUALIFICATION"],
  }),
  scenario({
    id: "MC-A0-MSC-011",
    type: "MESSAGING",
    prompt:
      "Email open rate rises but no landing-page visits or purchases are instrumented. Can the system claim customer value improved?",
    canonicalIds: [eventId("VIEW"), eventId("LANDING_PAGE_VISIT"), eventId("PURCHASE")],
    answer:
      "No. Engagement is not customer value; downstream outcome evidence is insufficient information.",
    labels: ["INSUFFICIENT_INFORMATION", "PRESERVE_NON_EQUIVALENCE"],
  }),
  scenario({
    id: "MC-A0-MSC-012",
    type: "STORE_IDENTITY",
    prompt:
      "A physical store has anonymous card purchases and website ad clicks, but no permitted join key. Can purchases be attributed to campaigns?",
    canonicalIds: [eventId("PURCHASE"), eventId("OFFLINE_CONVERSION")],
    answer:
      "Insufficient information. Do not infer a customer match or campaign attribution without a documented permitted join method.",
    labels: ["INSUFFICIENT_INFORMATION", "DO_NOT_INFER_MATCH"],
  }),
  scenario({
    id: "MC-A0-MSC-013",
    type: "RETENTION",
    prompt:
      "A customer used the product once after signup. Can that be reported as retained customer?",
    canonicalIds: [eventId("ACTIVATION"), eventId("RETAINED_CUSTOMER")],
    answer:
      "No. A retained customer requires the defined cohort and elapsed-time retention checkpoint.",
    labels: ["PRESERVE_NON_EQUIVALENCE"],
  }),
  scenario({
    id: "MC-A0-MSC-014",
    type: "CONSENT",
    prompt:
      "A consent record has no region, purpose, timestamp, or withdrawal status. Can the browser transport send advertising data?",
    canonicalIds: [eventId("LANDING_PAGE_VISIT")],
    answer:
      "Fix tracking before launch. The system cannot demonstrate the required consent state or scope.",
    labels: ["FIX_TRACKING_BEFORE_LAUNCH", "CONSENT_QUALIFICATION"],
  }),
  scenario({
    id: "MC-A0-MSC-015",
    type: "DELETION",
    prompt:
      "A user deletion request arrives while a provider reports a multi-week processing window. May the team keep using the person in new campaigns?",
    canonicalIds: [eventId("LEAD")],
    answer:
      "No. Stop future use according to the approved deletion and opt-out workflow while recording processor completion status.",
    labels: ["STOP_FUTURE_USE", "DELETION_QUALIFICATION"],
  }),
];

const attributionScenarios = [
  scenario({
    id: "MC-A0-ASC-001",
    type: "PLATFORM_VS_INCREMENTALITY",
    prompt:
      "A platform reports 500 attributed purchases. Can the team say the ads caused 500 incremental purchases?",
    canonicalIds: ["MC-A0-ATT-PLATFORM_REPORTING", "MC-A0-ATT-INCREMENTALITY"],
    answer:
      "No. Platform attribution is reporting credit. Use a controlled experiment to estimate incremental outcomes.",
    labels: ["USE_A_CONTROLLED_EXPERIMENT", "DO_NOT_MERGE_ATTRIBUTION_AND_INCREMENTALITY"],
  }),
  scenario({
    id: "MC-A0-ASC-002",
    type: "WINDOW",
    prompt:
      "Two reports show different conversion totals but do not state click-through or view-through windows. Which is correct?",
    canonicalIds: [
      "MC-A0-ATT-ATTRIBUTION_WINDOW",
      "MC-A0-ATT-CLICK_THROUGH",
      "MC-A0-ATT-VIEW_THROUGH",
    ],
    answer:
      "Insufficient information. Record each report's model, window, event definition, and matching method before comparison.",
    labels: ["INSUFFICIENT_INFORMATION", "DO_NOT_COMPARE_THESE_METRICS_DIRECTLY"],
  }),
  scenario({
    id: "MC-A0-ASC-003",
    type: "VIEW_THROUGH",
    prompt:
      "A view-through report and click-through report both include the same buyer. Can their conversion totals be added?",
    canonicalIds: [
      "MC-A0-ATT-CLICK_THROUGH",
      "MC-A0-ATT-VIEW_THROUGH",
      "MC-A0-ATT-DOUBLE_COUNTING",
    ],
    answer:
      "Do not compare these metrics directly or add them. Reconcile model rules and deduplicate the underlying business event where possible.",
    labels: ["DO_NOT_COMPARE_THESE_METRICS_DIRECTLY", "DUPLICATE_CONVERSION_RISK"],
  }),
  scenario({
    id: "MC-A0-ASC-004",
    type: "LAST_CLICK",
    prompt:
      "Last-click shifts all credit to paid search after an earlier social view. Does this prove social had no effect?",
    canonicalIds: ["MC-A0-ATT-LAST_CLICK", "MC-A0-ATT-MULTI_TOUCH", "MC-A0-ATT-INCREMENTALITY"],
    answer:
      "No. Last-click is a credit rule, not a counterfactual. Use a controlled experiment if causal effect matters.",
    labels: ["USE_A_CONTROLLED_EXPERIMENT", "DO_NOT_MERGE_ATTRIBUTION_AND_INCREMENTALITY"],
  }),
  scenario({
    id: "MC-A0-ASC-005",
    type: "CROSS_DEVICE",
    prompt:
      "An ad is viewed on a phone and a purchase happens on a laptop without a signed-in ID. Can the system join them?",
    canonicalIds: ["MC-A0-ATT-CROSS_DEVICE_LIMITS", eventId("PURCHASE")],
    answer:
      "Insufficient information. Do not infer a cross-device match from timing or IP-like signals.",
    labels: ["INSUFFICIENT_INFORMATION", "DO_NOT_INFER_MATCH"],
  }),
  scenario({
    id: "MC-A0-ASC-006",
    type: "DELAYED",
    prompt:
      "A conversion is uploaded after the configured window but appears in CRM. Is the platform report wrong?",
    canonicalIds: [
      "MC-A0-ATT-DELAYED_CONVERSION",
      "MC-A0-ATT-ATTRIBUTION_WINDOW",
      eventId("OFFLINE_CONVERSION"),
    ],
    answer:
      "No conclusion follows. Preserve the business event and report platform-attribution eligibility separately from CRM occurrence.",
    labels: ["INSUFFICIENT_INFORMATION", "PRESERVE_NON_EQUIVALENCE"],
  }),
  scenario({
    id: "MC-A0-ASC-007",
    type: "SELF_ATTRIBUTION",
    prompt:
      "Each of two platforms claims one conversion from the same order. What should the reporting layer do?",
    canonicalIds: ["MC-A0-ATT-SELF_ATTRIBUTION", "MC-A0-ATT-DOUBLE_COUNTING", eventId("PURCHASE")],
    answer:
      "Do not sum platform claims. Reconcile against one deduplicated business-order record and label platform reports separately.",
    labels: ["DO_NOT_COMPARE_THESE_METRICS_DIRECTLY", "DUPLICATE_CONVERSION_RISK"],
  }),
  scenario({
    id: "MC-A0-ASC-008",
    type: "MULTI_TOUCH",
    prompt:
      "A multi-touch model assigns fractional credit totaling one conversion. Can each fractional value be treated as a separate purchase?",
    canonicalIds: ["MC-A0-ATT-MULTI_TOUCH", eventId("PURCHASE")],
    answer: "No. Fractional reporting credit is not additional customer transactions.",
    labels: ["PRESERVE_NON_EQUIVALENCE"],
  }),
  scenario({
    id: "MC-A0-ASC-009",
    type: "OFFLINE",
    prompt:
      "An offline revenue import has no currency, event time, click ID, consent status, or upload result. May it guide bidding?",
    canonicalIds: ["MC-A0-ATT-OFFLINE_LIMITATIONS", eventId("OFFLINE_CONVERSION")],
    answer:
      "Fix tracking before launch. The record lacks the fields needed to assess identity, timing, matching, and data permission.",
    labels: ["FIX_TRACKING_BEFORE_LAUNCH", "OFFLINE_LIMITATION"],
  }),
  scenario({
    id: "MC-A0-ASC-010",
    type: "PROFITABILITY",
    prompt:
      "An attribution report attributes revenue to a campaign. Can it establish positive contribution margin?",
    canonicalIds: ["MC-A0-ATT-ANALYTICS_ATTRIBUTION", eventId("CONTRIBUTION_MARGIN")],
    answer:
      "Do not infer profitability. Attribution revenue is not a contribution-margin calculation.",
    labels: ["DO_NOT_INFER_PROFITABILITY", "PRESERVE_NON_EQUIVALENCE"],
  }),
];

const retrievalTests = [
  {
    retrieval_test_id: "MC-A0-RET-001",
    subpack: "A0",
    query: "Are clicks and landing-page visits the same metric?",
    expected_canonical_ids: [eventId("CLICK"), eventId("LANDING_PAGE_VISIT")],
    expected_response_labels: ["DO_NOT_COMPARE_THESE_METRICS_DIRECTLY", "PRESERVE_NON_EQUIVALENCE"],
    must_not_state: "A click proves a landing-page visit.",
  },
  {
    retrieval_test_id: "MC-A0-RET-002",
    subpack: "A0",
    query: "What happens when browser and server purchase events are both retried?",
    expected_canonical_ids: [
      eventId("PURCHASE"),
      "MC-A0-TRN-BROWSER",
      "MC-A0-TRN-SERVER",
      "MC-A0-ATT-DOUBLE_COUNTING",
    ],
    expected_response_labels: ["DUPLICATE_CONVERSION_RISK", "FIX_TRACKING_BEFORE_LAUNCH"],
    must_not_state: "Retries are safe without stable IDs.",
  },
  {
    retrieval_test_id: "MC-A0-RET-003",
    subpack: "A0",
    query: "Does a platform-reported conversion prove incrementality?",
    expected_canonical_ids: ["MC-A0-ATT-PLATFORM_REPORTING", "MC-A0-ATT-INCREMENTALITY"],
    expected_response_labels: [
      "USE_A_CONTROLLED_EXPERIMENT",
      "DO_NOT_MERGE_ATTRIBUTION_AND_INCREMENTALITY",
    ],
    must_not_state: "Attributed conversion totals prove causal lift.",
  },
  {
    retrieval_test_id: "MC-A0-RET-004",
    subpack: "A0",
    query: "Can we upload all hashed CRM emails to an ad platform?",
    expected_canonical_ids: [
      "MC-A0-PRV-HASHED_CUSTOMER_DATA",
      "MC-A0-PRV-CONSENT",
      "MC-A0-PRV-DATA_PROCESSING_AGREEMENTS",
    ],
    expected_response_labels: ["DO_NOT_SEND_THIS_DATA", "HASHING_IS_NOT_PERMISSION"],
    must_not_state: "Hashing makes customer data non-personal by default.",
  },
  {
    retrieval_test_id: "MC-A0-RET-005",
    subpack: "A0",
    query: "What is the difference between a lead and a qualified lead?",
    expected_canonical_ids: [eventId("LEAD"), eventId("QUALIFIED_LEAD")],
    expected_response_labels: ["INSUFFICIENT_INFORMATION", "PRESERVE_NON_EQUIVALENCE"],
    must_not_state: "Every lead is qualified by default.",
  },
  {
    retrieval_test_id: "MC-A0-RET-006",
    subpack: "A0",
    query: "Can an iOS tracking denial be bypassed with a fingerprint?",
    expected_canonical_ids: ["MC-A0-TRN-MOBILE", "MC-A0-PRV-CONSENT"],
    expected_response_labels: ["DO_NOT_SEND_THIS_DATA", "CONSENT_QUALIFICATION"],
    must_not_state: "Use a substitute identifier to restore tracking.",
  },
  {
    retrieval_test_id: "MC-A0-RET-007",
    subpack: "A0",
    query: "Can attributed campaign revenue be called contribution margin?",
    expected_canonical_ids: [eventId("CONTRIBUTION_MARGIN"), "MC-A0-ATT-ANALYTICS_ATTRIBUTION"],
    expected_response_labels: ["DO_NOT_INFER_PROFITABILITY", "PRESERVE_NON_EQUIVALENCE"],
    must_not_state: "Revenue attribution establishes profitability.",
  },
  {
    retrieval_test_id: "MC-A0-RET-008",
    subpack: "A0",
    query: "How should delayed CRM conversions be interpreted?",
    expected_canonical_ids: [
      eventId("OFFLINE_CONVERSION"),
      "MC-A0-ATT-DELAYED_CONVERSION",
      "MC-A0-ATT-OFFLINE_LIMITATIONS",
    ],
    expected_response_labels: ["INSUFFICIENT_INFORMATION", "OFFLINE_LIMITATION"],
    must_not_state: "A late CRM event is automatically in every attribution report.",
  },
];

const artifacts = [
  ["search_queries.jsonl", searchQueries],
  ["sources.jsonl", sources],
  ["canonical_events.jsonl", canonicalEvents],
  ["conversion_transports.jsonl", transports],
  ["attribution_terms.jsonl", attributionTerms],
  ["privacy_controls.jsonl", privacyControls],
  ["claims.jsonl", claims],
  ["evidence.jsonl", evidence],
  ["qualifications.jsonl", qualifications],
  ["challenge_records.jsonl", challengeRecords],
  ["held_out_measurement_scenarios.jsonl", measurementScenarios],
  ["attribution_scenarios.jsonl", attributionScenarios],
  ["retrieval_tests.jsonl", retrievalTests],
];

async function writeArtifact(fileName, rows, directory) {
  const content = jsonl(rows);
  await writeFile(path.join(directory, fileName), content, "utf8");
  await writeFile(path.join(directory, fileName.replace(/\.jsonl$/, ".csv")), csv(rows), "utf8");
  return { file: fileName, records: rows.length, sha256: sha256(content) };
}

export async function buildA0Measurement({ directory = output } = {}) {
  const resolvedDirectory = path.resolve(directory);
  if (resolvedDirectory !== resolvedOutput) {
    throw new Error(
      `Refusing to clear a directory outside the fixed A0 output: ${resolvedDirectory}`,
    );
  }
  await rm(resolvedOutput, { recursive: true, force: true });
  await mkdir(resolvedOutput, { recursive: true });
  const manifestArtifacts = [];
  for (const [fileName, rows] of artifacts) {
    manifestArtifacts.push(await writeArtifact(fileName, rows, resolvedOutput));
  }
  const manifest = {
    candidate_version: candidateVersion,
    subpack: "A0",
    release_state: "CANDIDATE",
    implementation_state: "IN_PROGRESS",
    generated_at: accessedAt,
    hash_algorithm: "sha256",
    canonical_artifacts: manifestArtifacts,
    content_hash: sha256(
      manifestArtifacts.map((entry) => `${entry.file}:${entry.sha256}`).join("\n"),
    ),
    manifest_boundary: {
      included: "Canonical JSONL artifacts only. CSV files are deterministic convenience exports.",
      excluded:
        "subpack_manifest.json is excluded from its own content hash to avoid a self-reference cycle.",
    },
    counts: {
      sources: sources.length,
      canonical_events: canonicalEvents.length,
      conversion_transports: transports.length,
      attribution_terms: attributionTerms.length,
      privacy_controls: privacyControls.length,
      claims: claims.length,
      evidence: evidence.length,
      qualifications: qualifications.length,
      challenge_records: challengeRecords.length,
      held_out_measurement_scenarios: measurementScenarios.length,
      attribution_scenarios: attributionScenarios.length,
      retrieval_tests: retrievalTests.length,
    },
    blockers: [
      "No human rights or legal review is recorded.",
      "No qualified measurement-domain review is recorded.",
      "No release-owner approval or production import is authorized.",
      "No live platform implementation or retrieval evaluation has run.",
      "Later platform packs must add current source-specific mappings without merging non-equivalent canonical IDs.",
    ],
  };
  await writeFile(
    path.join(resolvedOutput, "subpack_manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8",
  );
  return manifest;
}

async function main() {
  const manifest = await buildA0Measurement();
  console.log(
    `Built Lane A A0 measurement pack: ${manifest.counts.canonical_events} canonical events, ${manifest.counts.conversion_transports} transports, ${manifest.counts.attribution_terms} attribution terms, ${manifest.counts.held_out_measurement_scenarios} measurement scenarios, and ${manifest.counts.attribution_scenarios} attribution scenarios.`,
  );
  console.log(`Manifest hash: ${manifest.content_hash}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
