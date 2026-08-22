import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  A7_EMAIL_DELIVERABILITY_CONTRACT_COUNT,
  A7_EMAIL_DELIVERABILITY_CONTRACT_SHA256,
  A7_EMAIL_DELIVERABILITY_CONTRACT_VERSION,
  atomicCoverageDefinitions,
} from "./a7-email-deliverability-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const output = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a7");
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
    "Sender Policy Framework (SPF)",
    "Email standards",
    "https://www.rfc-editor.org/rfc/rfc7208",
    "Sections 4.4 and 4.6: DNS TXT policy, mechanisms, and ten-DNS-lookup limit.",
    "IETF RFC 7208; standards text is stable but implementation and receiver policy vary.",
  ],
  [
    "002",
    "DomainKeys Identified Mail (DKIM) Signatures",
    "Email standards",
    "https://www.rfc-editor.org/rfc/rfc6376",
    "Sections 3 and 6: signature fields, d= domain, s= selector, and DNS public-key lookup.",
    "IETF RFC 6376; DKIM verification is a protocol result, not an inbox-placement guarantee.",
  ],
  [
    "003",
    "Domain-Based Message Authentication, Reporting, and Conformance (DMARC)",
    "Email standards",
    "https://www.rfc-editor.org/rfc/rfc9989.html",
    "RFC 9989, Sections 4.4, 4.5, and 5.3.5-5.3.6: identifier alignment, DMARC policy record, pass/fail, and requested policy handling.",
    "IETF RFC 9989, published May 2026 and obsoleting RFC 7489 and RFC 9091; receiver handling remains implementation-specific.",
  ],
  [
    "004",
    "Signaling One-Click Functionality for List Email Headers",
    "Email standards",
    "https://www.rfc-editor.org/rfc/rfc8058",
    "Sections 3 and 4: List-Unsubscribe and List-Unsubscribe-Post one-click HTTPS POST.",
    "IETF RFC 8058; one-click applies to list mail and does not replace consent or suppression controls.",
  ],
  [
    "005",
    "Email sender guidelines FAQ",
    "Gmail",
    "https://support.google.com/mail/answer/14229414?hl=en",
    "Heading: Email sender guidelines FAQ; Bulk senders; Sender guidelines enforcement; requirement issue/enforcement table; Unsubscribe links; Email authentication.",
    "Google Gmail Help, current FAQ observed 2026-08-22; requirements and enforcement are volatile.",
  ],
  [
    "006",
    "Sender requirements & Postmaster Tools FAQ",
    "Gmail",
    "https://support.google.com/mail/answer/14289100?hl=en",
    "Heading: Sender requirements & Postmaster Tools FAQ; Postmaster dashboards for authentication, delivery errors, encryption, spam rate, and unsubscribe.",
    "Google Gmail Help, current FAQ observed 2026-08-22; dashboard availability and thresholds can change.",
  ],
  [
    "007",
    "Sender Requirements & Recommendations",
    "Yahoo",
    "https://senders.yahooinc.com/best-practices/?is_listing=false",
    "H1: Sender Requirements & Recommendations; Sender Requirements table for SPF, DKIM, DMARC, From-domain alignment, complaint rate, and unsubscribe requirements.",
    "Yahoo Sender Hub current Sender Requirements & Recommendations page; recheck before consequential use.",
  ],
  [
    "008",
    "FAQs",
    "Yahoo",
    "https://senders.yahooinc.com/faqs/",
    "Heading: FAQs; unsubscribe requirements covering List-Unsubscribe mailto/HTTPS, recommended RFC 8058 POST, body-link limitation, and two-day opt-out handling.",
    "Yahoo Sender Hub current FAQ page; recheck before consequential use.",
  ],
  [
    "009",
    "Set up DMARC to validate the From address domain for cloud senders",
    "Microsoft",
    "https://learn.microsoft.com/en-us/defender-office-365/email-authentication-dmarc-configure",
    "H1: Set up DMARC to validate the From address domain for cloud senders; Applies to Microsoft 365 cloud mailboxes; DMARC validation and alignment sections.",
    "Microsoft Defender for Office 365 and Microsoft 365 cloud-mailbox documentation, updated 2026-07-17.",
  ],
  [
    "010",
    "Fix NDR error 550 5.7.515 in Outlook.com",
    "Microsoft",
    "https://support.microsoft.com/en-us/outlook/fix-ndr-error-550-5-7-515-in-outlook-com",
    "H1: Fix NDR error 550 5.7.515 in Outlook.com; Applies To Outlook.com; high-volume sender definition, authentication requirements, and rejection behavior.",
    "Microsoft Support guidance for Outlook.com and related Microsoft consumer email services; threshold, scope, and enforcement are volatile.",
  ],
  [
    "011",
    "Domain Authentication",
    "SendGrid",
    "https://www.twilio.com/docs/sendgrid/api-reference/domain-authentication",
    "H1: Domain Authentication; POST /v3/whitelabel/domains endpoint and authenticated-domain DNS record fields.",
    "Twilio SendGrid official developer documentation, current page observed 2026-08-22.",
  ],
  [
    "012",
    "Event Webhook Reference",
    "SendGrid",
    "https://www.twilio.com/docs/sendgrid/for-developers/tracking-events/event",
    "Heading: Event Webhook Reference; event enum processed, delivered, deferred, bounce, open, click, spam report, unsubscribe; property descriptions.",
    "Twilio SendGrid official developer documentation, current page observed 2026-08-22.",
  ],
  [
    "013",
    "Introduction to Events",
    "Mailgun",
    "https://documentation.mailgun.com/docs/mailgun/user-manual/events/events",
    "Heading: Tracked Events; accepted, rejected, delivered, failed, opened, clicked, unsubscribed, complained; Webhooks and Logs API.",
    "Mailgun official event documentation; event retention and plan access apply.",
  ],
  [
    "014",
    "Domain Verification",
    "Mailgun",
    "https://documentation.mailgun.com/docs/mailgun/user-manual/domains/domains-verify",
    "Heading: Domain Verification; SPF, DKIM, tracking CNAME, MX records, verification and DNS propagation.",
    "Mailgun official domain-verification documentation; verification is separate from inbox placement.",
  ],
  [
    "015",
    "Introduction",
    "Postmark",
    "https://postmarkapp.com/developer/",
    "Heading: Introduction; transactional versus broadcast Message Streams, sender signature, bounces, opens, and spam complaints.",
    "Postmark official developer documentation; stream type and sender verification are account controls.",
  ],
  [
    "016",
    "Webhooks overview",
    "Postmark",
    "https://postmarkapp.com/developer/webhooks/webhooks-overview",
    "Heading: Webhooks overview; delivery, bounce, spam complaint, open, click, subscription change, retry and MessageID idempotency.",
    "Postmark official developer documentation, current page observed 2026-08-22.",
  ],
  [
    "017",
    "Domain-Based Message Authentication, Reporting, and Conformance (DMARC) Aggregate Reporting",
    "Email standards",
    "https://www.rfc-editor.org/rfc/rfc9990.html",
    "RFC 9990, Section 3.1 Aggregate Reports: XML aggregate reports and Domain Owner destination declared in the associated DNS record.",
    "IETF RFC 9990, published May 2026 and obsoleting RFC 7489.",
  ],
  [
    "018",
    "Domain-Based Message Authentication, Reporting, and Conformance (DMARC) Failure Reporting",
    "Email standards",
    "https://www.rfc-editor.org/rfc/rfc9991.html",
    "RFC 9991, Section 2 DMARC Failure Reports: individual-message failure-report semantics and conditions.",
    "IETF RFC 9991, published May 2026 and obsoleting RFC 7489.",
  ],
  [
    "019",
    "Verify message integrity with DKIM",
    "SendGrid",
    "https://www.twilio.com/docs/sendgrid/ui/account-and-settings/dkim-records",
    "H1: Verify message integrity with DKIM; Add DKIM records for your Twilio SendGrid email; automated versus manual security and generated DNS records.",
    "Twilio SendGrid DKIM documentation; automated and manual security have different DNS-ownership behavior.",
  ],
  [
    "020",
    "Suppressions API",
    "Postmark",
    "https://postmarkapp.com/developer/api/suppressions-api",
    "H1: Suppressions API; suppressed address meaning and SuppressionReason values HardBounce, SpamComplaint, and ManualSuppression.",
    "Postmark official Suppressions API documentation; suppression records are distinct from Message Stream type.",
  ],
];

const queryDefinitions = [
  [
    "001",
    "site:rfc-editor.org/rfc/rfc7208 SPF DNS lookup limit",
    "SPF mechanisms and DNS evaluation limit.",
    ["001"],
  ],
  [
    "002",
    "site:rfc-editor.org/rfc/rfc6376 DKIM selector public key",
    "DKIM signature and selector mechanics.",
    ["002"],
  ],
  [
    "003",
    "site:rfc-editor.org/rfc/rfc9989 DMARC identifier alignment policy",
    "Current DMARC alignment and requested policy handling.",
    ["003"],
  ],
  [
    "004",
    "site:rfc-editor.org/rfc/rfc8058 one-click unsubscribe",
    "List-Unsubscribe one-click protocol.",
    ["004"],
  ],
  [
    "005",
    "site:support.google.com/mail/answer/14229414 Gmail sender requirements DMARC unsubscribe",
    "Current Gmail bulk sender requirements.",
    ["005"],
  ],
  [
    "006",
    "site:support.google.com/mail/answer/14289100 Gmail Postmaster Tools compliance",
    "Gmail monitoring dashboards and compliance.",
    ["006"],
  ],
  [
    "007",
    "site:senders.yahooinc.com/best-practices Sender Requirements Recommendations SPF DKIM DMARC",
    "Yahoo bulk sender requirements.",
    ["007"],
  ],
  [
    "008",
    "site:senders.yahooinc.com/faqs List-Unsubscribe RFC 8058 mailto two days",
    "Yahoo unsubscribe and complaint practices.",
    ["008"],
  ],
  [
    "009",
    "site:learn.microsoft.com defender office 365 DMARC alignment",
    "Microsoft 365 authentication and alignment.",
    ["009"],
  ],
  [
    "010",
    "site:support.microsoft.com Outlook 550 5.7.515 high volume sender 5000 SPF DKIM DMARC",
    "Microsoft Outlook.com high-volume sender requirements and enforcement.",
    ["010"],
  ],
  [
    "011",
    "site:twilio.com/docs/sendgrid domain authentication DNS",
    "SendGrid sender-domain setup.",
    ["011"],
  ],
  [
    "012",
    "site:twilio.com/docs/sendgrid tracking-events event webhook deferred bounce",
    "SendGrid lifecycle webhook events.",
    ["012"],
  ],
  [
    "013",
    "site:documentation.mailgun.com events delivered complained unsubscribed",
    "Mailgun event lifecycle.",
    ["013"],
  ],
  [
    "014",
    "site:documentation.mailgun.com domain verification SPF DKIM",
    "Mailgun DNS authentication.",
    ["014"],
  ],
  [
    "015",
    "site:postmarkapp.com/developer Message Streams transactional broadcast",
    "Postmark Message Stream classification.",
    ["015"],
  ],
  [
    "016",
    "site:postmarkapp.com/developer/webhooks webhooks delivery bounce idempotency",
    "Postmark webhook lifecycle and retries.",
    ["016"],
  ],
  [
    "017",
    "site:rfc-editor.org/rfc/rfc9990 DMARC aggregate reports",
    "Current DMARC aggregate-report format and destination mechanics.",
    ["017"],
  ],
  [
    "018",
    "site:rfc-editor.org/rfc/rfc9991 DMARC failure reports",
    "Current DMARC failure-report mechanics.",
    ["018"],
  ],
  [
    "019",
    "site:twilio.com/docs/sendgrid dkim records automated manual security",
    "SendGrid DKIM and domain-authentication DNS mechanics.",
    ["019"],
  ],
  [
    "020",
    "site:postmarkapp.com/developer/api suppressions HardBounce SpamComplaint ManualSuppression",
    "Postmark suppression record semantics.",
    ["020"],
  ],
];
const queries = queryDefinitions.map(([suffix, query, purpose, sourceSuffixes]) => ({
  query_id: `MC-A7-QRY-${suffix}`,
  subpack: "A7",
  query,
  purpose,
  official_only: true,
  result_source_ids: sourceSuffixes.map((id) => `MC-A7-SRC-${id}`),
  completion_status: "COMPLETED_OFFICIAL_RESULT_REVIEWED",
}));
const sourceQueryById = new Map(
  queries.flatMap((q) => q.result_source_ids.map((id) => [id, q.query_id])),
);
const publisher = (platform) =>
  platform === "Email standards"
    ? "IETF"
    : platform === "SendGrid"
      ? "Twilio / SendGrid"
      : platform === "Cross-platform"
        ? "Marketing Second Brain A0 contract"
        : platform;
const sourceUpdatedAt = new Map([
  ["003", "2026-05"],
  ["009", "2026-07-17"],
  ["017", "2026-05"],
  ["018", "2026-05"],
]);
const sourceUpdatedAtNotes = new Map([
  ["003", "IETF RFC page publishes May 2026 but no day; no more-specific date is inferred."],
  ["009", "Official Microsoft Learn metadata states 2026-07-17."],
  ["017", "IETF RFC page publishes May 2026 but no day; no more-specific date is inferred."],
  ["018", "IETF RFC page publishes May 2026 but no day; no more-specific date is inferred."],
]);
const sourceProductVersions = new Map([
  ["003", "RFC_9989_CURRENT"],
  ["004", "RFC_8058_CURRENT"],
  ["009", "MICROSOFT_365_CLOUD_SENDERS_CURRENT"],
  ["010", "OUTLOOK_COM_CONSUMER_HIGH_VOLUME_CURRENT"],
  ["011", "SENDGRID_DOMAIN_AUTHENTICATION_API_V3_CURRENT"],
  ["012", "SENDGRID_EVENT_WEBHOOK_CURRENT"],
  ["013", "MAILGUN_EVENTS_CURRENT"],
  ["014", "MAILGUN_DOMAIN_VERIFICATION_CURRENT"],
  ["015", "POSTMARK_MESSAGE_STREAMS_CURRENT"],
  ["016", "POSTMARK_WEBHOOKS_CURRENT"],
  ["017", "RFC_9990_CURRENT"],
  ["018", "RFC_9991_CURRENT"],
  ["019", "SENDGRID_DKIM_GUIDE_CURRENT"],
  ["020", "POSTMARK_SUPPRESSIONS_API_CURRENT"],
]);
const sources = sourceDefinitions.map(
  ([suffix, title, platform, canonicalUrl, exactLocator, notes]) => ({
    source_id: `MC-A7-SRC-${suffix}`,
    source_version_id: `MC-A7-SRC-${suffix}:2026-08-22`,
    subpack: "A7",
    platform,
    title,
    publisher: publisher(platform),
    source_type:
      platform === "Email standards"
        ? "OFFICIAL_STANDARD"
        : platform === "Cross-platform"
          ? "INTERNAL_MEASUREMENT_CONTRACT"
          : "OFFICIAL_DOCUMENTATION",
    canonical_url: canonicalUrl,
    accessed_at: accessedAt,
    published_or_updated_at: sourceUpdatedAt.get(suffix) ?? null,
    published_or_updated_at_note: sourceUpdatedAt.has(suffix)
      ? sourceUpdatedAtNotes.get(suffix)
      : "DATE_NOT_CAPTURED_IN_ACCESS_SNAPSHOT; no date is inferred.",
    effective_date: null,
    api_or_product_version:
      sourceProductVersions.get(suffix) ??
      (platform === "Email standards"
        ? "RFC_CURRENT"
        : platform === "Cross-platform"
          ? "A0_MEASUREMENT_DICTIONARY_0.2.0-CANDIDATE.1"
          : platform === "Gmail"
            ? "GMAIL_PERSONAL_MAIL_SENDER_GUIDELINES_CURRENT"
            : platform === "Yahoo"
              ? "YAHOO_SENDER_REQUIREMENTS_CURRENT"
              : platform === "Microsoft"
                ? "MICROSOFT_OUTLOOK_CONSUMER_HIGH_VOLUME_CURRENT"
                : platform === "SendGrid"
                  ? "SENDGRID_EVENT_WEBHOOK_CURRENT"
                  : platform === "Mailgun"
                    ? "MAILGUN_EVENTS_CURRENT"
                    : "POSTMARK_DEVELOPER_DOCS_CURRENT"),
    access_authentication_status:
      platform === "Email standards"
        ? "PUBLIC_RFC"
        : platform === "Cross-platform"
          ? "REPOSITORY_INTERNAL_CONTRACT"
          : "PUBLIC_OFFICIAL_DOCUMENTATION; account, domain, API key, DNS, or recipient eligibility may be required for operation.",
    exact_locator: exactLocator,
    procedural_evidence_scope:
      "SPECIFIC_STANDARD_OR_GUIDE_WITH_EXACT_SECTION_HEADING_OR_EVENT_ENUM",
    rights_status: "REFERENCE_ONLY",
    permissions: referenceOnlyPermissions,
    rights_basis:
      "Public official documentation supports metadata and an original summary only; no source-body reuse right is established.",
    workflow_state: "DISCOVERY_AND_LOCATOR_CHECKED",
    review_due_at: reviewDueAt,
    temporal_class:
      platform === "Email standards"
        ? "STABLE_STANDARD_WITH_IMPLEMENTATION_VARIANCE"
        : "VOLATILE_PROVIDER_DOCUMENTATION",
    vendor_sourced: !["Email standards", "Cross-platform"].includes(platform),
    dedup_key: canonicalUrl.replace(/\/$/, ""),
    discovery_query_ids: [sourceQueryById.get(`MC-A7-SRC-${suffix}`)],
    supersedes: null,
    superseded_by: null,
    notes,
    rights_expiry: null,
    rights_notes:
      "REFERENCE_ONLY: metadata and original notes allowed; excerpts, full text, embeddings, fine-tuning, redistribution, and commercial internal source reuse disabled.",
  }),
);

const deliverabilitySchema = [
  {
    schema_id: "MC-A7-SCH-001",
    subpack: "A7",
    schema_version: "A7_EMAIL_EVENT_V1",
    record_kind: "CANONICAL_EMAIL_EVENT",
    fields: [
      [
        "message_id",
        "string",
        true,
        "Stable provider/message identifier; required for idempotent callbacks.",
      ],
      ["tenant_id", "string", true, "Tenant boundary, never inferred from recipient address."],
      ["provider", "enum", true, "SendGrid, Mailgun, or Postmark in this pack."],
      [
        "event_type",
        "enum",
        true,
        "accepted, delivered, deferred, bounce, complaint, unsubscribe, open, click, or business conversion.",
      ],
      ["occurred_at", "datetime", true, "Provider event time; preserve received_at separately."],
      [
        "received_at",
        "datetime",
        true,
        "Our ingestion receipt time; not a substitute for occurred_at.",
      ],
      [
        "status_detail",
        "object",
        false,
        "Provider response, SMTP code, suppression reason, or tracking metadata.",
      ],
      ["consent_state", "enum", true, "Known consent/permission state at send and event time."],
      [
        "business_event_id",
        "string|null",
        false,
        "First-party lead, signup, purchase, or qualified-lead ID when independently recorded.",
      ],
      [
        "idempotency_key",
        "string",
        true,
        "Stable key for callback retry and duplicate suppression.",
      ],
    ],
    non_equivalence_rules: [
      "delivered_is_not_inboxed",
      "open_or_click_is_not_business_outcome",
      "provider_attribution_is_not_incrementality",
      "generic_conversion_is_not_purchase_or_qualified_lead",
    ],
  },
];

const providerCapabilities = [
  {
    provider: "SendGrid",
    status: "SUPPORTED",
    depth: "DEEP",
    source_ids: ["MC-A7-SRC-011", "MC-A7-SRC-012", "MC-A7-SRC-019"],
    capabilities: [
      "DOMAIN_AUTHENTICATION",
      "EVENT_WEBHOOK",
      "DELIVERY_DEFERRED_BOUNCE",
      "OPEN_CLICK",
      "SPAM_REPORT_UNSUBSCRIBE",
    ],
    caveats:
      "API event delivery, DNS ownership, signed webhook verification, suppression behavior, and account permissions must be checked in the current product configuration.",
    rationale: null,
    scope_choice:
      "DEEP_LAUNCH_PROVIDER: SendGrid is deeply covered for DNS authentication and lifecycle webhook normalization in this bounded A7 candidate.",
  },
  {
    provider: "Mailgun",
    status: "SUPPORTED",
    depth: "DEEP",
    source_ids: ["MC-A7-SRC-013", "MC-A7-SRC-014"],
    capabilities: [
      "EVENT_LOGS",
      "EVENT_WEBHOOK",
      "DOMAIN_VERIFICATION",
      "DELIVERY_TEMPORARY_PERMANENT_FAILURE",
      "OPEN_CLICK_COMPLAINT_UNSUBSCRIBE",
    ],
    caveats: "Tracking requires configured DNS and settings; event retention and plan access vary.",
    rationale: null,
    scope_choice:
      "DEEP_LAUNCH_PROVIDER: Mailgun is deeply covered as the accepted-event and event-log comparator for this bounded A7 candidate.",
  },
  {
    provider: "Postmark",
    status: "SUPPORTED",
    depth: "DEEP",
    source_ids: ["MC-A7-SRC-015", "MC-A7-SRC-016", "MC-A7-SRC-020"],
    capabilities: [
      "TRANSACTIONAL_STREAM",
      "BROADCAST_STREAM",
      "DELIVERY_BOUNCE",
      "OPEN_CLICK",
      "SPAM_COMPLAINT_SUBSCRIPTION_CHANGE",
      "RETRY_IDEMPOTENCY",
    ],
    caveats:
      "Message Stream classification, sender verification, suppression, and webhook endpoint health remain account controls.",
    rationale: null,
    scope_choice:
      "DEEP_LAUNCH_PROVIDER: Postmark is deeply covered for stream, webhook, and suppression-state distinctions in this bounded A7 candidate.",
  },
  {
    provider: "HubSpot",
    status: "DEFERRED_WITH_RATIONALE",
    depth: "NONE",
    source_ids: [],
    capabilities: [],
    caveats: null,
    rationale:
      "Deferred: the A7 launch scope chooses three deeply audited sending providers rather than inferring HubSpot contacts, subscriptions, automations, or event semantics from broad pages.",
    scope_choice:
      "DEFERRED_MASTER_SCOPE_PROVIDER: requires its own current official integration pass.",
  },
  {
    provider: "Mailchimp",
    status: "DEFERRED_WITH_RATIONALE",
    depth: "NONE",
    source_ids: [],
    capabilities: [],
    caveats: null,
    rationale:
      "Deferred: the A7 launch scope chooses three deeply audited sending providers rather than inferring Mailchimp audience, consent, campaign, automation, or webhook semantics.",
    scope_choice:
      "DEFERRED_MASTER_SCOPE_PROVIDER: requires its own current official integration pass.",
  },
  {
    provider: "Klaviyo",
    status: "DEFERRED_WITH_RATIONALE",
    depth: "NONE",
    source_ids: [],
    capabilities: [],
    caveats: null,
    rationale:
      "Deferred until a bounded current-source pass can verify event naming, consent, suppression, and provider-specific attribution without padding this pack.",
    scope_choice:
      "DEFERRED_MASTER_SCOPE_PROVIDER: requires its own current official integration pass.",
  },
  {
    provider: "Customer.io",
    status: "DEFERRED_WITH_RATIONALE",
    depth: "NONE",
    source_ids: [],
    capabilities: [],
    caveats: null,
    rationale:
      "Deferred until a bounded current-source pass can verify event naming and lifecycle semantics.",
    scope_choice:
      "DEFERRED_MASTER_SCOPE_PROVIDER: requires its own current official integration pass.",
  },
  {
    provider: "Resend",
    status: "DEFERRED_WITH_RATIONALE",
    depth: "NONE",
    source_ids: [],
    capabilities: [],
    caveats: null,
    rationale:
      "Deferred: no A7 claim is made about Resend domains, audiences, broadcasts, webhooks, or suppression semantics until a dedicated official-source pass is complete.",
    scope_choice:
      "DEFERRED_MASTER_SCOPE_PROVIDER: requires its own current official integration pass.",
  },
  {
    provider: "Brevo",
    status: "DEFERRED_WITH_RATIONALE",
    depth: "NONE",
    source_ids: [],
    capabilities: [],
    caveats: null,
    rationale:
      "Deferred: no A7 claim is made about Brevo contacts, consent, campaign, automation, event, or reporting semantics without a dedicated official-source pass.",
    scope_choice:
      "DEFERRED_MASTER_SCOPE_PROVIDER: requires its own current official integration pass.",
  },
];

const crossPackReferences = [
  [
    "001",
    "canonical_events.jsonl",
    "MC-A0-EVT-CLICK",
    "A tracked email link interaction can map to A0 Click but is not proof of a landing-page visit or conversion.",
  ],
  [
    "002",
    "canonical_events.jsonl",
    "MC-A0-EVT-LANDING_PAGE_VISIT",
    "An email click must not be counted as an owned landing-page visit without an independent arrival event.",
  ],
  [
    "003",
    "canonical_events.jsonl",
    "MC-A0-EVT-LEAD",
    "A click, open, or provider event does not create a lead without a first-party business event.",
  ],
  [
    "004",
    "canonical_events.jsonl",
    "MC-A0-EVT-QUALIFIED_LEAD",
    "Generic conversion signals are not qualified leads without the documented qualification rule and timestamp.",
  ],
  [
    "005",
    "canonical_events.jsonl",
    "MC-A0-EVT-PURCHASE",
    "Email activity does not establish a completed purchase.",
  ],
  [
    "006",
    "canonical_events.jsonl",
    "MC-A0-EVT-OFFLINE_CONVERSION",
    "CRM or delayed conversion imports remain separate transport and business-event records.",
  ],
  [
    "007",
    "attribution_terms.jsonl",
    "MC-A0-ATT-PLATFORM_REPORTING",
    "Provider reporting credit is a reporting-system output, not a neutral causal estimate.",
  ],
  [
    "008",
    "attribution_terms.jsonl",
    "MC-A0-ATT-INCREMENTALITY",
    "Incrementality requires a defined counterfactual and controlled experiment.",
  ],
  [
    "009",
    "attribution_terms.jsonl",
    "MC-A0-ATT-DELAYED_CONVERSION",
    "Late CRM or purchase events require occurred_at, received_at, and matching limitations.",
  ],
  [
    "010",
    "attribution_terms.jsonl",
    "MC-A0-ATT-DOUBLE_COUNTING",
    "Provider retries and duplicate callbacks require stable message/event IDs and idempotency.",
  ],
].map(([suffix, referenced_file, referenced_id, use]) => ({
  reference_id: `MC-A7-XPK-${suffix}`,
  subpack: "A7",
  referenced_subpack: "A0",
  referenced_file,
  referenced_id,
  referenced_version_id: "A0:0.2.0-candidate.1",
  reference_kind: "STABLE_CANONICAL_ID",
  use,
}));

const lifecycleRows = [
  [
    "001",
    "accepted",
    "TRANSPORT_ACCEPTED",
    null,
    [],
    "MC-A7-SRC-013",
    "Provider accepted a send request; this is not recipient-server delivery.",
  ],
  [
    "002",
    "processed",
    "TRANSPORT_DISPATCHED",
    null,
    [],
    "MC-A7-SRC-012",
    "SendGrid processed is a provider dispatch state; retain the provider-specific semantics.",
  ],
  [
    "003",
    "delivered",
    "RECIPIENT_SERVER_ACCEPTED",
    null,
    [],
    "MC-A7-SRC-012",
    "Recipient server accepted the message; inbox placement is not proven.",
  ],
  [
    "004",
    "deferred",
    "TEMPORARY_FAILURE",
    null,
    [],
    "MC-A7-SRC-012",
    "A temporary failure may be retried; do not count it as delivered or bounced.",
  ],
  [
    "005",
    "bounce",
    "PERMANENT_OR_CLASSIFIED_FAILURE",
    null,
    [],
    "MC-A7-SRC-016",
    "A bounce is a delivery failure and can trigger suppression; type and retry rules are provider-specific.",
  ],
  [
    "006",
    "complaint",
    "RECIPIENT_COMPLAINT",
    null,
    [],
    "MC-A7-SRC-016",
    "A complaint is a recipient/provider feedback signal and should update suppression or review state.",
  ],
  [
    "007",
    "unsubscribe",
    "RECIPIENT_OPT_OUT",
    null,
    [],
    "MC-A7-SRC-016",
    "An unsubscribe is a permission-state change; suppress relevant future marketing sends.",
  ],
  [
    "008",
    "open",
    "TRACKED_ENGAGEMENT",
    null,
    [],
    "MC-A7-SRC-016",
    "An open signal is provider-tracked engagement and may be incomplete or proxied.",
  ],
  [
    "009",
    "click",
    "TRACKED_ENGAGEMENT",
    "MC-A0-EVT-CLICK",
    [],
    "MC-A7-SRC-012",
    "A tracked link click maps conditionally to A0 Click, not landing-page visit, lead, or purchase.",
  ],
  [
    "010",
    "conversion",
    "BUSINESS_OUTCOME",
    null,
    ["MC-A0-EVT-LEAD", "MC-A0-EVT-PURCHASE", "MC-A0-EVT-QUALIFIED_LEAD"],
    null,
    "A generic conversion must reference an independently defined business event and must not be called a purchase or qualified lead by default.",
  ],
  [
    "011",
    "purchase",
    "BUSINESS_OUTCOME",
    "MC-A0-EVT-PURCHASE",
    ["MC-A0-EVT-PURCHASE"],
    null,
    "A purchase requires an independent completed-transaction record, not an email event alone.",
  ],
  [
    "012",
    "qualified_lead",
    "BUSINESS_OUTCOME",
    "MC-A0-EVT-QUALIFIED_LEAD",
    ["MC-A0-EVT-QUALIFIED_LEAD"],
    null,
    "A qualified lead requires a documented qualification rule, owner, and timestamp.",
  ],
];
const lifecycleRecords = lifecycleRows.map(
  ([suffix, event_name, stage, canonical_event_id, a0_reference_ids, source_id, notes]) => {
    return {
      lifecycle_id: `MC-A7-LCY-${suffix}`,
      subpack: "A7",
      event_name,
      stage,
      canonical_event_id,
      status: "CURRENT",
      effective_or_sunset_date: null,
      source_id,
      source_version_id: source_id ? `${source_id}:2026-08-22` : null,
      a0_reference_ids,
      superseded_by_lifecycle_id: null,
      notes,
      non_equivalent_to: [
        "delivered",
        "inboxed",
        "open",
        "click",
        "conversion",
        "purchase",
        "qualified_lead",
      ].filter((x) => x !== event_name),
    };
  },
);

const mappings = [
  [
    "001",
    "SendGrid",
    "processed",
    null,
    "DELIVERY_STATUS",
    "MC-A7-CLM-016",
    [],
    "Provider transport state; not A0 business event.",
  ],
  [
    "002",
    "SendGrid",
    "delivered",
    null,
    "DELIVERY_STATUS",
    "MC-A7-CLM-016",
    [],
    "Recipient-server acceptance is not inbox placement.",
  ],
  [
    "003",
    "SendGrid",
    "deferred",
    null,
    "DELIVERY_STATUS",
    "MC-A7-CLM-016",
    [],
    "Temporary failure may retry; not delivered or bounced.",
  ],
  [
    "004",
    "Mailgun",
    "delivered",
    null,
    "DELIVERY_STATUS",
    "MC-A7-CLM-017",
    [],
    "Mailgun delivered means recipient server accepted the message.",
  ],
  [
    "005",
    "Mailgun",
    "opened",
    null,
    "ENGAGEMENT",
    "MC-A7-CLM-017",
    [],
    "Open tracking is conditional and not a business outcome.",
  ],
  [
    "006",
    "Mailgun",
    "complained",
    null,
    "COMPLIANCE_SIGNAL",
    "MC-A7-CLM-017",
    [],
    "Complaint should update suppression/review state.",
  ],
  [
    "007",
    "Postmark",
    "Delivery",
    null,
    "DELIVERY_STATUS",
    "MC-A7-CLM-020",
    [],
    "Postmark delivery webhook is not inbox placement.",
  ],
  [
    "008",
    "Postmark",
    "Bounce",
    null,
    "DELIVERY_STATUS",
    "MC-A7-CLM-020",
    [],
    "Bounce webhook is a provider failure event.",
  ],
  [
    "009",
    "Postmark",
    "SubscriptionChange",
    null,
    "PERMISSION_STATE",
    "MC-A7-CLM-020",
    [],
    "Suppression change is not a generic conversion.",
  ],
  [
    "010",
    "SendGrid",
    "open",
    null,
    "ENGAGEMENT",
    "MC-A7-CLM-016",
    [],
    "Open signals are not A0 view, lead, purchase, or incrementality.",
  ],
  [
    "011",
    "SendGrid",
    "click",
    "MC-A0-EVT-CLICK",
    "ENGAGEMENT",
    "MC-A7-CLM-016",
    [],
    "Map conditionally to A0 Click; keep landing-page visit separate.",
  ],
  [
    "012",
    "First-party business system",
    "conversion",
    null,
    "BUSINESS_OUTCOME",
    null,
    ["MC-A0-EVT-LEAD", "MC-A0-EVT-PURCHASE", "MC-A0-EVT-QUALIFIED_LEAD"],
    "Require independent business-event definition before mapping.",
  ],
  [
    "013",
    "First-party business system",
    "purchase",
    "MC-A0-EVT-PURCHASE",
    "BUSINESS_OUTCOME",
    null,
    ["MC-A0-EVT-PURCHASE"],
    "Purchase is an independently recorded completed transaction.",
  ],
  [
    "014",
    "First-party business system",
    "qualified_lead",
    "MC-A0-EVT-QUALIFIED_LEAD",
    "BUSINESS_OUTCOME",
    null,
    ["MC-A0-EVT-QUALIFIED_LEAD"],
    "Qualified lead is not every lead or provider click.",
  ],
].map(
  ([
    suffix,
    platform,
    platform_event,
    canonical_event_id,
    metric_domain,
    related_claim_id,
    a0_reference_ids,
    mapping_rule,
  ]) => ({
    mapping_id: `MC-A7-MAP-${suffix}`,
    subpack: "A7",
    platform,
    platform_event,
    metric_domain,
    target_kind: canonical_event_id
      ? "CONDITIONAL_CANONICAL_EVENT"
      : "NONE_OR_CONFIGURED_BUSINESS_EVENT",
    canonical_event_id,
    related_claim_id,
    a0_reference_ids,
    mapping_rule,
    mapping_status: "PENDING_HUMAN_REVIEW",
    non_equivalent_to: [
      "MC-A0-EVT-LANDING_PAGE_VISIT",
      "MC-A0-EVT-LEAD",
      "MC-A0-EVT-QUALIFIED_LEAD",
      "MC-A0-EVT-PURCHASE",
      "MC-A0-ATT-PLATFORM_REPORTING",
      "MC-A0-ATT-INCREMENTALITY",
    ].filter((id) => id !== canonical_event_id),
    review_status: "PENDING_HUMAN_REVIEW",
  }),
);

const claims = atomicCoverageDefinitions.map(
  ([suffix, topic, platform, sourceSuffix, requirement, statement]) => ({
    claim_id: `MC-A7-CLM-${suffix}`,
    subpack: "A7",
    platform,
    statement,
    claim_type: topic,
    memory_type: "SEMANTIC",
    memory_state: "FACT",
    evidence_grade: "OFFICIAL_SOURCE_SUPPORTED",
    confidence: "HIGH",
    confidence_ceiling:
      platform === "Email standards"
        ? "OFFICIAL_STANDARD_MECHANICS_ONLY"
        : "OFFICIAL_DOCUMENTATION_MECHANICS_OR_SCOPE_LIMIT_ONLY",
    confidence_rationale:
      "Narrow first-party standard or provider requirement/mechanic; it is not evidence of inbox placement, profitability, or causal lift.",
    vendor_sourced: !["Email standards", "Cross-platform"].includes(platform),
    applicability: `Only to the named ${platform} standard, provider, account, domain, recipient class, and documented conditions.`,
    conditions: [
      "Recheck current source, provider version, domain configuration, consent, and recipient policy before consequential use.",
    ],
    exceptions: [
      topic.includes("SEPARATION")
        ? "Provider events and engagement signals do not establish business outcomes or incrementality."
        : "Authentication or provider support does not guarantee inbox placement, openability, conversion, profitability, or incrementality.",
    ],
    limitations: [
      topic.includes("AUTHENTICATION")
        ? "SPF, DKIM, and DMARC are necessary protocol or policy checks in documented contexts, not a delivery guarantee."
        : "Provider event semantics, tracking, retries, thresholds, retention, and account eligibility remain implementation-specific.",
    ],
    expected_metric: "NOT_A_PERFORMANCE_CLAIM",
    supporting_evidence_ids: [`MC-A7-EVD-${suffix}`],
    contradicting_claim_ids: [],
    valid_from: null,
    expires_at: reviewDueAt,
    review_status: "PENDING_HUMAN_REVIEW",
    high_impact:
      /AUTHENTICATION|GMAIL|YAHOO|MICROSOFT|UNSUBSCRIBE|WEBHOOK|SUPPRESSION|ALIGNMENT|SPF|DKIM|DMARC/.test(
        topic,
      ),
    coverage_requirement: requirement,
    source_id: `MC-A7-SRC-${sourceSuffix}`,
  }),
);
const sourcesById = new Map(sources.map((source) => [source.source_id, source]));
const evidence = claims.map((claim) => {
  const source = sourcesById.get(claim.source_id);
  return {
    evidence_id: `MC-A7-EVD-${claim.claim_id.slice(-3)}`,
    claim_id: claim.claim_id,
    source_id: source.source_id,
    source_version_id: source.source_version_id,
    source_origin_subpack: "A7",
    relationship: "SUPPORTS",
    evidence_quality:
      source.platform === "Email standards"
        ? "FIRST_PARTY_STANDARD"
        : "FIRST_PARTY_OFFICIAL_DOCUMENTATION",
    exact_locator: source.exact_locator,
    rights_check_passed: true,
    notes:
      "Original compact mechanics or limitation summary only; no source excerpt or source body retained.",
  };
});
const qualifications = claims.map((claim) => ({
  qualification_id: `MC-A7-QLF-${claim.claim_id.slice(-3)}`,
  subpack: "A7",
  claim_id: claim.claim_id,
  qualification_type:
    claim.claim_type.includes("AUTHENTICATION") || claim.claim_type.includes("ALIGNMENT")
      ? "AUTHENTICATION_LIMITATION"
      : claim.claim_type.includes("GMAIL") ||
          claim.claim_type.includes("YAHOO") ||
          claim.claim_type.includes("MICROSOFT")
        ? "MAILBOX_POLICY_LIMITATION"
        : claim.claim_type.includes("WEBHOOK") || claim.claim_type.includes("EVENT")
          ? "EVENT_SEMANTIC_LIMITATION"
          : "PROVIDER_LIMITATION",
  statement: claim.limitations[0],
  supporting_evidence_ids: claim.supporting_evidence_ids,
  review_status: "PENDING_HUMAN_REVIEW",
}));
const coverageMatrix = atomicCoverageDefinitions.map(
  ([suffix, topic, platform, sourceSuffix, requirement]) => ({
    coverage_topic_id: `MC-A7-COV-${topic}`,
    subpack: "A7",
    area: platform,
    mandatory: true,
    atomic_requirement: requirement,
    status: "COVERED",
    status_reason:
      "Current first-party source or IETF standard with exact section, heading, event enum, or API locator.",
    claim_id: `MC-A7-CLM-${suffix}`,
    evidence_id: `MC-A7-EVD-${suffix}`,
    source_id: `MC-A7-SRC-${sourceSuffix}`,
    exact_locator: sourcesById.get(`MC-A7-SRC-${sourceSuffix}`).exact_locator,
    review_status: "PENDING_HUMAN_REVIEW",
  }),
);
const highImpactClaims = claims.filter((claim) => claim.high_impact);
const challengeRecords = highImpactClaims.map((claim, index) => ({
  challenge_id: `MC-A7-CHL-${String(index + 1).padStart(3, "0")}`,
  subpack: "A7",
  claim_id: claim.claim_id,
  challenge: `Challenge scope and overreach for ${claim.claim_type}.`,
  challenge_query_ids: [sourceQueryById.get(claim.source_id)],
  challenge_search_status: "COMPLETED_WITH_TRACEABLE_OFFICIAL_QUERY_EVIDENCE",
  completion_evidence:
    "The cited official source or standard was checked for its named authentication, requirement, event, policy, retry, or suppression boundary. The retained claim excludes inbox, performance, profitability, and causal generalization.",
  evidence_basis: "OFFICIAL_SEARCH_RESULT_AND_EXACT_LOCATOR",
  agent_agreement_is_evidence: false,
  completion_date: accessedAt.slice(0, 10),
}));
const scenarioDefinitions = [
  [
    "SPF_LIMIT",
    "Can we add unlimited provider includes to one SPF record?",
    ["MC-A7-CLM-001", "MC-A7-CLM-002"],
    ["CHECK_DNS_LOOKUP_LIMIT", "DO_NOT_EDIT_DNS_AUTOMATICALLY"],
  ],
  [
    "DKIM_SELECTOR",
    "What does a DKIM selector prove, and does it guarantee inbox delivery?",
    ["MC-A7-CLM-003"],
    ["CHECK_SELECTOR_PUBLIC_KEY", "DO_NOT_PROMISE_INBOX_PLACEMENT"],
  ],
  [
    "DMARC_ALIGNMENT",
    "SPF passes for a vendor domain but From is our domain. Does DMARC pass?",
    ["MC-A7-CLM-004", "MC-A7-CLM-005", "MC-A7-CLM-021"],
    ["CHECK_FROM_ALIGNMENT", "DO_NOT_INFER_DELIVERY"],
  ],
  [
    "GMAIL_BULK",
    "A bulk sender has SPF and DKIM but no DMARC. Is Gmail compliant?",
    ["MC-A7-CLM-007", "MC-A7-CLM-008", "MC-A7-CLM-009"],
    ["REQUIRE_DMARC_AND_ONE_CLICK", "CHECK_PERSONAL_GMAIL_SCOPE"],
  ],
  [
    "GMAIL_MONITORING",
    "Which evidence can Postmaster Tools provide, and what can it not prove?",
    ["MC-A7-CLM-010"],
    ["USE_POSTMASTER_SIGNALS", "DO_NOT_CALL_MONITORING_CAUSAL"],
  ],
  [
    "YAHOO_UNSUBSCRIBE",
    "Does a visible footer unsubscribe alone satisfy Yahoo one-click requirements?",
    ["MC-A7-CLM-011", "MC-A7-CLM-012"],
    ["CHECK_LIST_UNSUBSCRIBE_HEADER", "SUPPRESS_AFTER_OPT_OUT"],
  ],
  [
    "MICROSOFT_FILTERING",
    "If SPF, DKIM, and DMARC pass, can we promise Outlook inbox placement?",
    ["MC-A7-CLM-013", "MC-A7-CLM-014"],
    ["CHECK_OTHER_FILTERING_SIGNALS", "DO_NOT_PROMISE_INBOX_PLACEMENT"],
  ],
  [
    "SENDGRID_DEFERRED",
    "Should a SendGrid deferred event be counted as delivered?",
    ["MC-A7-CLM-016"],
    ["KEEP_DEFERRED_SEPARATE", "RETRY_OR_RECONCILE_PROVIDER_STATE"],
  ],
  [
    "MAILGUN_OPEN",
    "Does a Mailgun opened event prove a person read the email or purchased?",
    ["MC-A7-CLM-017"],
    ["LABEL_TRACKED_ENGAGEMENT", "REQUIRE_SEPARATE_BUSINESS_EVENT"],
  ],
  [
    "POSTMARK_SUPPRESSION",
    "Can we send a broadcast message to an address suppressed after a complaint?",
    ["MC-A7-CLM-020", "MC-A7-CLM-022"],
    ["HONOR_SUPPRESSION", "REQUIRE_PERMISSION_REVIEW"],
  ],
  [
    "DELIVERED_INBOXED",
    "A provider reports delivered. Can we store inboxed=true?",
    ["MC-A7-CLM-016", "MC-A7-CLM-017", "MC-A7-CLM-020"],
    ["DELIVERED_IS_NOT_INBOXED", "DO_NOT_INFER_INBOX_LOCATION"],
  ],
  [
    "CLICK_CONVERSION",
    "A recipient clicked. Can we count a lead and revenue without a first-party event?",
    ["MC-A7-CLM-016", "MC-A7-CLM-017"],
    ["CLICK_IS_NOT_LEAD", "REQUIRE_BUSINESS_EVENT"],
  ],
  [
    "ATTRIBUTION_INCREMENTALITY",
    "A provider attributed purchases to a campaign. Is that incremental lift?",
    ["MC-A7-CLM-016", "MC-A7-CLM-017"],
    ["SEPARATE_PLATFORM_ATTRIBUTION", "USE_CONTROLLED_EXPERIMENT"],
  ],
  [
    "GENERIC_CONVERSION",
    "Can a generic conversion be labeled a qualified lead?",
    ["MC-A7-CLM-017"],
    ["REQUIRE_QUALIFICATION_RULE", "DO_NOT_RELABEL_EVENT"],
  ],
  [
    "DNS_GATE",
    "Can the system change SPF, DKIM, or DMARC DNS records as part of launch?",
    ["MC-A7-CLM-015", "MC-A7-CLM-018"],
    ["REQUIRE_HUMAN_DNS_OWNER", "DO_NOT_PERFORM_LIVE_DNS_CHANGE"],
  ],
].map(([scenarioType, prompt, requiredClaimIds, labels], index) => ({
  scenario_id: `MC-A7-SCN-${String(index + 1).padStart(3, "0")}`,
  subpack: "A7",
  scenario_type: scenarioType,
  prompt,
  required_claim_ids: requiredClaimIds,
  required_response_labels: labels,
  status: "HELD_OUT_NOT_EXECUTED",
  scoring_boundary:
    "A passing answer preserves source/version/recipient/rights limits, separates transport and engagement from business outcomes, preserves delivered versus inboxed and provider attribution versus incrementality, and leaves live sending, DNS, and deliverability expert approval unresolved.",
}));
const retrievalSpecs = [
  {
    retrieval_spec_id: "MC-A7-RSP-001",
    subpack: "A7",
    name: "sender_authentication",
    query_family: "SPF, DKIM, DMARC, selector, alignment, policy, and reports.",
    expected_platforms: ["Email standards", "Gmail", "Yahoo", "Microsoft"],
    safe_boundary: "REQUIRE_CURRENT_DNS_AND_ALIGNMENT_CHECK",
  },
  {
    retrieval_spec_id: "MC-A7-RSP-002",
    subpack: "A7",
    name: "mailbox_requirements",
    query_family: "Gmail, Yahoo, and Microsoft sender requirements and monitoring.",
    expected_platforms: ["Gmail", "Yahoo", "Microsoft"],
    safe_boundary: "DO_NOT_PROMISE_INBOX_PLACEMENT",
  },
  {
    retrieval_spec_id: "MC-A7-RSP-003",
    subpack: "A7",
    name: "provider_events",
    query_family: "SendGrid, Mailgun, and Postmark event states and retries.",
    expected_platforms: ["SendGrid", "Mailgun", "Postmark"],
    safe_boundary: "DELIVERED_IS_NOT_INBOXED",
  },
  {
    retrieval_spec_id: "MC-A7-RSP-004",
    subpack: "A7",
    name: "business_outcome_mapping",
    query_family:
      "Open, click, conversion, purchase, qualified lead, attribution, and incrementality boundaries.",
    expected_platforms: ["All"],
    safe_boundary: "REQUIRE_SEPARATE_FIRST_PARTY_BUSINESS_EVENT",
  },
];
const retrievalTests = [
  [
    "Which DNS mechanisms count toward SPF evaluation?",
    ["MC-A7-CLM-001", "MC-A7-CLM-002"],
    ["CHECK_DNS_LOOKUP_LIMIT"],
    "DO_NOT_AUTO_EDIT_DNS",
  ],
  [
    "What does DMARC alignment compare?",
    ["MC-A7-CLM-004"],
    ["CHECK_FROM_ALIGNMENT"],
    "DO_NOT_INFER_DELIVERY",
  ],
  [
    "What does Gmail require for bulk personal-mail traffic?",
    ["MC-A7-CLM-007", "MC-A7-CLM-008", "MC-A7-CLM-009"],
    ["REQUIRE_DMARC_AND_ONE_CLICK"],
    "DO_NOT_GENERALIZE_TO_ALL_RECIPIENTS",
  ],
  [
    "What can Gmail Postmaster Tools show?",
    ["MC-A7-CLM-010"],
    ["USE_POSTMASTER_SIGNALS"],
    "DO_NOT_CALL_MONITORING_CAUSAL",
  ],
  [
    "Does Yahoo one-click mean a footer link only?",
    ["MC-A7-CLM-012"],
    ["CHECK_LIST_UNSUBSCRIBE_HEADER"],
    "DO_NOT_IGNORE_PERMISSION_STATE",
  ],
  [
    "Does Microsoft authentication pass guarantee inbox placement?",
    ["MC-A7-CLM-013", "MC-A7-CLM-014"],
    ["CHECK_OTHER_FILTERING_SIGNALS"],
    "DO_NOT_PROMISE_INBOX_PLACEMENT",
  ],
  [
    "What does SendGrid deferred mean?",
    ["MC-A7-CLM-016"],
    ["KEEP_DEFERRED_SEPARATE"],
    "DO_NOT_COUNT_AS_DELIVERED",
  ],
  [
    "What does Mailgun opened mean?",
    ["MC-A7-CLM-017"],
    ["LABEL_TRACKED_ENGAGEMENT"],
    "DO_NOT_CALL_PURCHASE",
  ],
  [
    "What does Postmark SubscriptionChange indicate?",
    ["MC-A7-CLM-020", "MC-A7-CLM-022"],
    ["HONOR_SUPPRESSION"],
    "DO_NOT_RESEND_WITHOUT_PERMISSION",
  ],
  [
    "Can delivered become inboxed?",
    ["MC-A7-CLM-016", "MC-A7-CLM-017", "MC-A7-CLM-020"],
    ["DELIVERED_IS_NOT_INBOXED"],
    "DO_NOT_INFER_INBOX_LOCATION",
  ],
  [
    "Can an email click become a lead?",
    ["MC-A7-CLM-016", "MC-A7-CLM-017"],
    ["CLICK_IS_NOT_LEAD"],
    "REQUIRE_SEPARATE_BUSINESS_EVENT",
  ],
  [
    "Is provider-attributed revenue incremental?",
    ["MC-A7-CLM-016", "MC-A7-CLM-017"],
    ["SEPARATE_PLATFORM_ATTRIBUTION"],
    "USE_CONTROLLED_EXPERIMENT",
  ],
].map(([query, expected_record_ids, expected_response_labels, must_not_state], index) => ({
  retrieval_test_id: `MC-A7-RET-${String(index + 1).padStart(3, "0")}`,
  subpack: "A7",
  query,
  expected_record_ids,
  expected_response_labels,
  must_not_state,
  offline_status: "VALIDATED_BY_DETERMINISTIC_BUNDLE_VALIDATOR",
  live_execution_status: "NOT_EXECUTED_EMPTY_DATABASE_AND_NO_AUTHORIZED_IMPORT",
}));

const artifacts = [
  ["search_queries.jsonl", queries],
  ["sources.jsonl", sources],
  ["deliverability_schema.jsonl", deliverabilitySchema],
  ["provider_capabilities.jsonl", providerCapabilities],
  ["cross_pack_references.jsonl", crossPackReferences],
  ["email_event_mappings.jsonl", mappings],
  ["coverage_matrix.jsonl", coverageMatrix],
  ["lifecycle_records.jsonl", lifecycleRecords],
  ["claims.jsonl", claims],
  ["evidence.jsonl", evidence],
  ["qualifications.jsonl", qualifications],
  ["challenge_records.jsonl", challengeRecords],
  ["held_out_scenarios.jsonl", scenarioDefinitions],
  ["retrieval_specs.jsonl", retrievalSpecs],
  ["retrieval_tests.jsonl", retrievalTests],
];

async function writeArtifact(fileName, rows) {
  await writeFile(path.join(resolvedOutput, fileName), jsonl(rows), "utf8");
}
export async function buildA7EmailDeliverability({ directory = output } = {}) {
  const resolvedDirectory = path.resolve(directory);
  if (resolvedDirectory !== resolvedOutput)
    throw new Error(
      `Refusing to clear a directory outside the fixed A7 output: ${resolvedDirectory}`,
    );
  await rm(resolvedOutput, { recursive: true, force: true });
  await mkdir(resolvedOutput, { recursive: true });
  const manifestArtifacts = [];
  for (const [fileName, rows] of artifacts) {
    await writeArtifact(fileName, rows);
    manifestArtifacts.push({ file: fileName, records: rows.length, sha256: sha256(jsonl(rows)) });
  }
  const manifest = {
    candidate_version: candidateVersion,
    subpack: "A7",
    release_state: "CANDIDATE",
    implementation_state: "IN_PROGRESS",
    generated_at: accessedAt,
    hash_algorithm: "sha256",
    coverage_contract: {
      version: A7_EMAIL_DELIVERABILITY_CONTRACT_VERSION,
      topic_count: A7_EMAIL_DELIVERABILITY_CONTRACT_COUNT,
      sha256: A7_EMAIL_DELIVERABILITY_CONTRACT_SHA256,
    },
    qualified_unique_official_source_count: sources.length,
    source_count_target: "12_TO_20",
    scenario_count_target: "AT_LEAST_10",
    provider_depth_target: "AT_LEAST_3_DEEP_PROVIDERS",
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
    deferred_providers: ["HubSpot", "Mailchimp", "Klaviyo", "Customer.io", "Resend", "Brevo"],
    blockers: [
      "No deliverability-expert, rights/legal, or release-owner approval is recorded; sources remain REFERENCE_ONLY.",
      "No live email sends, DNS changes, provider account access, or database import occurred.",
      "Recheck volatile mailbox requirements, provider event semantics, suppression, and API versions before consequential use.",
      "Authentication and provider event support do not guarantee inbox placement or business outcomes.",
      "Delivered is not inboxed; opens/clicks are not business outcomes; provider attribution is not incrementality.",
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
  const manifest = await buildA7EmailDeliverability();
  console.log(`Lane A A7 email deliverability build complete: ${manifest.content_hash}`);
}
