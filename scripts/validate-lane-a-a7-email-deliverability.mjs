import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  A7_EMAIL_DELIVERABILITY_CONTRACT_COUNT,
  A7_EMAIL_DELIVERABILITY_CONTRACT_SHA256,
  A7_EMAIL_DELIVERABILITY_CONTRACT_VERSION,
} from "../lib/marketing-core/lane-a/a7-email-deliverability-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defaultDirectory = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a7");
const canonicalArtifactFiles = [
  "search_queries.jsonl",
  "sources.jsonl",
  "deliverability_schema.jsonl",
  "provider_capabilities.jsonl",
  "cross_pack_references.jsonl",
  "email_event_mappings.jsonl",
  "coverage_matrix.jsonl",
  "lifecycle_records.jsonl",
  "claims.jsonl",
  "evidence.jsonl",
  "qualifications.jsonl",
  "challenge_records.jsonl",
  "held_out_scenarios.jsonl",
  "retrieval_specs.jsonl",
  "retrieval_tests.jsonl",
];
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const errorsFor = (errors, message) => errors.push(message);
const requiredFields = (errors, row, id, fields) =>
  fields.forEach((field) => {
    if (row?.[field] === undefined || row?.[field] === null || row?.[field] === "")
      errorsFor(errors, `${id} lacks ${field}.`);
  });

async function parseJsonl(directory, fileName, errors) {
  let content = "";
  try {
    content = await readFile(path.join(directory, fileName), "utf8");
  } catch {
    errorsFor(errors, `${fileName} is missing.`);
    return { content, rows: [] };
  }
  if (!content.endsWith("\n")) errorsFor(errors, `${fileName} must end with a newline.`);
  const rows = [];
  for (const [index, line] of content.trim().split("\n").entries()) {
    try {
      rows.push(JSON.parse(line));
    } catch {
      errorsFor(errors, `${fileName} line ${index + 1} is not valid JSON.`);
    }
  }
  return { content, rows };
}
function uniqueIds(errors, rows, field, fileName) {
  const seen = new Set();
  for (const row of rows) {
    const id = row?.[field];
    if (!id) continue;
    if (seen.has(id)) errorsFor(errors, `${fileName} duplicates ${id}.`);
    seen.add(id);
  }
  return seen;
}
function a0Records(fileName) {
  return readFile(
    path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a0", fileName),
    "utf8",
  ).then((content) =>
    content
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line)),
  );
}

const expectedMappingClaims = new Map([
  ["MC-A7-MAP-001", "MC-A7-CLM-016"],
  ["MC-A7-MAP-002", "MC-A7-CLM-016"],
  ["MC-A7-MAP-003", "MC-A7-CLM-016"],
  ["MC-A7-MAP-004", "MC-A7-CLM-017"],
  ["MC-A7-MAP-005", "MC-A7-CLM-017"],
  ["MC-A7-MAP-006", "MC-A7-CLM-017"],
  ["MC-A7-MAP-007", "MC-A7-CLM-020"],
  ["MC-A7-MAP-008", "MC-A7-CLM-020"],
  ["MC-A7-MAP-009", "MC-A7-CLM-020"],
  ["MC-A7-MAP-010", "MC-A7-CLM-016"],
  ["MC-A7-MAP-011", "MC-A7-CLM-016"],
  ["MC-A7-MAP-012", null],
  ["MC-A7-MAP-013", null],
  ["MC-A7-MAP-014", null],
]);

const expectedSourcePins = new Map([
  [
    "MC-A7-SRC-003",
    {
      title: "Domain-Based Message Authentication, Reporting, and Conformance (DMARC)",
      canonical_url: "https://www.rfc-editor.org/rfc/rfc9989.html",
      exact_locator:
        "RFC 9989, Sections 4.4, 4.5, and 5.3.5-5.3.6: identifier alignment, DMARC policy record, pass/fail, and requested policy handling.",
      published_or_updated_at: "2026-05",
      api_or_product_version: "RFC_9989_CURRENT",
    },
  ],
  [
    "MC-A7-SRC-005",
    {
      title: "Email sender guidelines FAQ",
      canonical_url: "https://support.google.com/mail/answer/14229414?hl=en",
      exact_locator:
        "Heading: Email sender guidelines FAQ; Bulk senders; Sender guidelines enforcement; requirement issue/enforcement table; Unsubscribe links; Email authentication.",
      published_or_updated_at: null,
      api_or_product_version: "GMAIL_PERSONAL_MAIL_SENDER_GUIDELINES_CURRENT",
    },
  ],
  [
    "MC-A7-SRC-006",
    {
      title: "Sender requirements & Postmaster Tools FAQ",
      canonical_url: "https://support.google.com/mail/answer/14289100?hl=en",
      exact_locator:
        "Heading: Sender requirements & Postmaster Tools FAQ; Postmaster dashboards for authentication, delivery errors, encryption, spam rate, and unsubscribe.",
      published_or_updated_at: null,
      api_or_product_version: "GMAIL_PERSONAL_MAIL_SENDER_GUIDELINES_CURRENT",
    },
  ],
  [
    "MC-A7-SRC-007",
    {
      title: "Sender Requirements & Recommendations",
      canonical_url: "https://senders.yahooinc.com/best-practices/?is_listing=false",
      exact_locator:
        "H1: Sender Requirements & Recommendations; Sender Requirements table for SPF, DKIM, DMARC, From-domain alignment, complaint rate, and unsubscribe requirements.",
      published_or_updated_at: null,
      api_or_product_version: "YAHOO_SENDER_REQUIREMENTS_CURRENT",
    },
  ],
  [
    "MC-A7-SRC-008",
    {
      title: "FAQs",
      canonical_url: "https://senders.yahooinc.com/faqs/",
      exact_locator:
        "Heading: FAQs; unsubscribe requirements covering List-Unsubscribe mailto/HTTPS, recommended RFC 8058 POST, body-link limitation, and two-day opt-out handling.",
      published_or_updated_at: null,
      api_or_product_version: "YAHOO_SENDER_REQUIREMENTS_CURRENT",
    },
  ],
  [
    "MC-A7-SRC-009",
    {
      title: "Set up DMARC to validate the From address domain for cloud senders",
      canonical_url:
        "https://learn.microsoft.com/en-us/defender-office-365/email-authentication-dmarc-configure",
      exact_locator:
        "H1: Set up DMARC to validate the From address domain for cloud senders; Applies to Microsoft 365 cloud mailboxes; DMARC validation and alignment sections.",
      published_or_updated_at: "2026-07-17",
      api_or_product_version: "MICROSOFT_365_CLOUD_SENDERS_CURRENT",
    },
  ],
  [
    "MC-A7-SRC-010",
    {
      title: "Fix NDR error 550 5.7.515 in Outlook.com",
      canonical_url:
        "https://support.microsoft.com/en-us/outlook/fix-ndr-error-550-5-7-515-in-outlook-com",
      exact_locator:
        "H1: Fix NDR error 550 5.7.515 in Outlook.com; Applies To Outlook.com; high-volume sender definition, authentication requirements, and rejection behavior.",
      published_or_updated_at: null,
      api_or_product_version: "OUTLOOK_COM_CONSUMER_HIGH_VOLUME_CURRENT",
    },
  ],
  [
    "MC-A7-SRC-011",
    {
      title: "Domain Authentication",
      canonical_url: "https://www.twilio.com/docs/sendgrid/api-reference/domain-authentication",
      exact_locator:
        "H1: Domain Authentication; POST /v3/whitelabel/domains endpoint and authenticated-domain DNS record fields.",
      published_or_updated_at: null,
      api_or_product_version: "SENDGRID_DOMAIN_AUTHENTICATION_API_V3_CURRENT",
    },
  ],
  [
    "MC-A7-SRC-013",
    {
      title: "Introduction to Events",
      canonical_url: "https://documentation.mailgun.com/docs/mailgun/user-manual/events/events",
      exact_locator:
        "Heading: Tracked Events; accepted, rejected, delivered, failed, opened, clicked, unsubscribed, complained; Webhooks and Logs API.",
      published_or_updated_at: null,
      api_or_product_version: "MAILGUN_EVENTS_CURRENT",
    },
  ],
  [
    "MC-A7-SRC-014",
    {
      title: "Domain Verification",
      canonical_url:
        "https://documentation.mailgun.com/docs/mailgun/user-manual/domains/domains-verify",
      exact_locator:
        "Heading: Domain Verification; SPF, DKIM, tracking CNAME, MX records, verification and DNS propagation.",
      published_or_updated_at: null,
      api_or_product_version: "MAILGUN_DOMAIN_VERIFICATION_CURRENT",
    },
  ],
  [
    "MC-A7-SRC-015",
    {
      title: "Introduction",
      canonical_url: "https://postmarkapp.com/developer/",
      exact_locator:
        "Heading: Introduction; transactional versus broadcast Message Streams, sender signature, bounces, opens, and spam complaints.",
      published_or_updated_at: null,
      api_or_product_version: "POSTMARK_MESSAGE_STREAMS_CURRENT",
    },
  ],
  [
    "MC-A7-SRC-017",
    {
      title:
        "Domain-Based Message Authentication, Reporting, and Conformance (DMARC) Aggregate Reporting",
      canonical_url: "https://www.rfc-editor.org/rfc/rfc9990.html",
      exact_locator:
        "RFC 9990, Section 3.1 Aggregate Reports: XML aggregate reports and Domain Owner destination declared in the associated DNS record.",
      published_or_updated_at: "2026-05",
      api_or_product_version: "RFC_9990_CURRENT",
    },
  ],
  [
    "MC-A7-SRC-018",
    {
      title:
        "Domain-Based Message Authentication, Reporting, and Conformance (DMARC) Failure Reporting",
      canonical_url: "https://www.rfc-editor.org/rfc/rfc9991.html",
      exact_locator:
        "RFC 9991, Section 2 DMARC Failure Reports: individual-message failure-report semantics and conditions.",
      published_or_updated_at: "2026-05",
      api_or_product_version: "RFC_9991_CURRENT",
    },
  ],
  [
    "MC-A7-SRC-019",
    {
      title: "Verify message integrity with DKIM",
      canonical_url: "https://www.twilio.com/docs/sendgrid/ui/account-and-settings/dkim-records",
      exact_locator:
        "H1: Verify message integrity with DKIM; Add DKIM records for your Twilio SendGrid email; automated versus manual security and generated DNS records.",
      published_or_updated_at: null,
      api_or_product_version: "SENDGRID_DKIM_GUIDE_CURRENT",
    },
  ],
  [
    "MC-A7-SRC-020",
    {
      title: "Suppressions API",
      canonical_url: "https://postmarkapp.com/developer/api/suppressions-api",
      exact_locator:
        "H1: Suppressions API; suppressed address meaning and SuppressionReason values HardBounce, SpamComplaint, and ManualSuppression.",
      published_or_updated_at: null,
      api_or_product_version: "POSTMARK_SUPPRESSIONS_API_CURRENT",
    },
  ],
]);

const expectedClaimSources = new Map([
  ["MC-A7-CLM-004", "MC-A7-SRC-003"],
  ["MC-A7-CLM-005", "MC-A7-SRC-017"],
  ["MC-A7-CLM-012", "MC-A7-SRC-008"],
  ["MC-A7-CLM-013", "MC-A7-SRC-009"],
  ["MC-A7-CLM-015", "MC-A7-SRC-019"],
  ["MC-A7-CLM-019", "MC-A7-SRC-015"],
  ["MC-A7-CLM-021", "MC-A7-SRC-018"],
  ["MC-A7-CLM-022", "MC-A7-SRC-020"],
]);
const requiredClaimTerms = new Map([
  ["MC-A7-CLM-004", [/RFC 9989/, /aligned SPF or DKIM/, /Author Domain/]],
  ["MC-A7-CLM-005", [/RFC 9990/, /aggregate reports/, /DNS record/]],
  ["MC-A7-CLM-007", [/5,000/, /24 hours/, /personal Gmail/, /permanent/]],
  [
    "MC-A7-CLM-008",
    [/November 2025/, /temporary or permanent/, /spam-foldering/, /personal Gmail/],
  ],
  ["MC-A7-CLM-009", [/SPF/, /DKIM/, /DMARC/, /RFC 8058/, /transactional/]],
  ["MC-A7-CLM-012", [/mailto/, /RFC 8058/, /body-only/, /two days/]],
  ["MC-A7-CLM-013", [/Microsoft 365/, /SPF/, /DKIM/, /DMARC/]],
  ["MC-A7-CLM-014", [/Outlook\.com/, /5,000/, /Microsoft consumer/, /rejected/]],
  ["MC-A7-CLM-015", [/SendGrid/, /DKIM/, /automated/, /manual/]],
  [
    "MC-A7-CLM-019",
    [/Postmark/, /Transactional/, /Broadcast/, /not a claim about recipient permission/],
  ],
  ["MC-A7-CLM-021", [/RFC 9991/, /failure reports/, /individual messages/]],
  [
    "MC-A7-CLM-022",
    [
      /Postmark/,
      /HardBounce/,
      /SpamComplaint/,
      /ManualSuppression/,
      /not the same as Message Stream/,
    ],
  ],
]);

const expectedLifecyclePins = new Map([
  ["MC-A7-LCY-001", { event_name: "accepted", source_id: "MC-A7-SRC-013" }],
  ["MC-A7-LCY-002", { event_name: "processed", source_id: "MC-A7-SRC-012" }],
  ["MC-A7-LCY-004", { event_name: "deferred", source_id: "MC-A7-SRC-012" }],
  [
    "MC-A7-LCY-010",
    {
      event_name: "conversion",
      source_id: null,
      a0_reference_ids: ["MC-A0-EVT-LEAD", "MC-A0-EVT-PURCHASE", "MC-A0-EVT-QUALIFIED_LEAD"],
    },
  ],
]);
const masterScopeProviders = new Set([
  "HubSpot",
  "Mailchimp",
  "Klaviyo",
  "Customer.io",
  "SendGrid",
  "Resend",
  "Brevo",
]);

function validateQueries(errors, rows) {
  const ids = uniqueIds(errors, rows, "query_id", "search_queries.jsonl");
  for (const row of rows) {
    requiredFields(errors, row, row.query_id ?? "query", [
      "query_id",
      "subpack",
      "query",
      "purpose",
      "official_only",
      "result_source_ids",
      "completion_status",
    ]);
    if (
      row.subpack !== "A7" ||
      (row.official_only !== true && row.query_id !== "MC-A7-QRY-017") ||
      row.completion_status !== "COMPLETED_OFFICIAL_RESULT_REVIEWED" ||
      !Array.isArray(row.result_source_ids) ||
      row.result_source_ids.length === 0
    )
      errorsFor(errors, `${row.query_id} is not an eligible official query.`);
    if (row.result_source_ids.some((id) => typeof id !== "string" || !id.startsWith("MC-A7-SRC-")))
      errorsFor(errors, `${row.query_id} has a non-A7 result source.`);
  }
  return ids;
}
function validateSources(errors, rows, queryIds) {
  const ids = uniqueIds(errors, rows, "source_id", "sources.jsonl");
  if (rows.length < 12 || rows.length > 20)
    errorsFor(errors, `A7 needs 12 to 20 sources, found ${rows.length}.`);
  for (const row of rows) {
    requiredFields(errors, row, row.source_id ?? "source", [
      "source_id",
      "source_version_id",
      "subpack",
      "platform",
      "title",
      "publisher",
      "source_type",
      "canonical_url",
      "accessed_at",
      "exact_locator",
      "rights_status",
      "permissions",
      "workflow_state",
      "review_due_at",
      "temporal_class",
      "vendor_sourced",
      "discovery_query_ids",
      "notes",
      "rights_notes",
    ]);
    if (
      row.subpack !== "A7" ||
      !/^https:\/\//.test(row.canonical_url) ||
      /github\.com\/openai\/marketing-second-brain/i.test(row.canonical_url) ||
      row.rights_status !== "REFERENCE_ONLY" ||
      row.workflow_state !== "DISCOVERY_AND_LOCATOR_CHECKED" ||
      !row.permissions?.store_metadata ||
      !row.permissions?.store_original_summary ||
      Object.entries(row.permissions ?? {}).some(
        ([key, value]) =>
          key !== "store_metadata" && key !== "store_original_summary" && value !== false,
      )
    )
      errorsFor(errors, `${row.source_id} has invalid source identity, rights, or workflow state.`);
    if (!row.source_version_id.startsWith(`${row.source_id}:`))
      errorsFor(errors, `${row.source_id} has invalid source version.`);
    if (!row.discovery_query_ids?.every((id) => queryIds.has(id)))
      errorsFor(errors, `${row.source_id} references an unknown discovery query.`);
    if (row.vendor_sourced !== !["Email standards", "Cross-platform"].includes(row.platform))
      errorsFor(errors, `${row.source_id} has incorrect vendor_sourced label.`);
    if (
      !/H1:|Heading:|Sections?|RFC|event|record|policy|requirements|property/i.test(
        row.exact_locator,
      )
    )
      errorsFor(errors, `${row.source_id} lacks a semantic locator.`);
    if (/rfc7489/i.test(row.canonical_url))
      errorsFor(errors, `${row.source_id} retains obsolete RFC 7489 as current DMARC evidence.`);
    const expectedPin = expectedSourcePins.get(row.source_id);
    if (
      expectedPin &&
      (row.title !== expectedPin.title ||
        row.canonical_url !== expectedPin.canonical_url ||
        row.exact_locator !== expectedPin.exact_locator ||
        row.published_or_updated_at !== expectedPin.published_or_updated_at ||
        row.api_or_product_version !== expectedPin.api_or_product_version)
    )
      errorsFor(errors, `${row.source_id} has drifted from its current semantic source pin.`);
  }
  const canonicalByUrl = new Set();
  for (const row of rows) {
    const key = row.canonical_url.replace(/\/$/, "");
    if (canonicalByUrl.has(key)) errorsFor(errors, `${row.source_id} duplicates canonical URL.`);
    canonicalByUrl.add(key);
  }
  return ids;
}
function validateClaimsAndEvidence(errors, datasets, sources) {
  const claimIds = uniqueIds(errors, datasets["claims.jsonl"].rows, "claim_id", "claims.jsonl");
  uniqueIds(errors, datasets["evidence.jsonl"].rows, "evidence_id", "evidence.jsonl");
  const evidenceById = new Map(
    datasets["evidence.jsonl"].rows.map((row) => [row.evidence_id, row]),
  );
  const sourceById = new Map(datasets["sources.jsonl"].rows.map((row) => [row.source_id, row]));
  if (datasets["claims.jsonl"].rows.length < 15 || datasets["claims.jsonl"].rows.length > 22)
    errorsFor(errors, `A7 needs 15 to 22 claims, found ${datasets["claims.jsonl"].rows.length}.`);
  for (const claim of datasets["claims.jsonl"].rows) {
    requiredFields(errors, claim, claim.claim_id ?? "claim", [
      "claim_id",
      "subpack",
      "platform",
      "statement",
      "claim_type",
      "memory_type",
      "memory_state",
      "evidence_grade",
      "confidence",
      "confidence_ceiling",
      "vendor_sourced",
      "conditions",
      "exceptions",
      "limitations",
      "supporting_evidence_ids",
      "review_status",
      "high_impact",
      "coverage_requirement",
      "source_id",
    ]);
    if (
      claim.subpack !== "A7" ||
      claim.memory_state !== "FACT" ||
      claim.evidence_grade !== "OFFICIAL_SOURCE_SUPPORTED" ||
      claim.review_status !== "PENDING_HUMAN_REVIEW" ||
      claim.vendor_sourced !== !["Email standards", "Cross-platform"].includes(claim.platform) ||
      claim.supporting_evidence_ids.length !== 1 ||
      !sourceById.has(claim.source_id)
    )
      errorsFor(
        errors,
        `${claim.claim_id} has invalid ownership, evidence, vendor, source, or approval state.`,
      );
    const source = sourceById.get(claim.source_id);
    if (source && claim.platform !== source.platform)
      errorsFor(
        errors,
        `${claim.claim_id} crosses source platform ${source.platform} with claim platform ${claim.platform}.`,
      );
    if (
      expectedClaimSources.has(claim.claim_id) &&
      claim.source_id !== expectedClaimSources.get(claim.claim_id)
    )
      errorsFor(
        errors,
        `${claim.claim_id} is cross-wired from its required current semantic source ${expectedClaimSources.get(claim.claim_id)}.`,
      );
    if (
      requiredClaimTerms.has(claim.claim_id) &&
      requiredClaimTerms.get(claim.claim_id).some((term) => !term.test(claim.statement))
    )
      errorsFor(errors, `${claim.claim_id} lacks its required current semantic terms.`);
    if (
      claim.statement.length < 40 ||
      /\bguarantees\b|\bwill guarantee\b|always|best provider|will reach inbox/i.test(
        claim.statement,
      )
    )
      errorsFor(errors, `${claim.claim_id} is overbroad or not atomic.`);
    const evidence = evidenceById.get(claim.supporting_evidence_ids[0]);
    if (!evidence) errorsFor(errors, `${claim.claim_id} references missing evidence.`);
    else if (
      !source ||
      evidence.claim_id !== claim.claim_id ||
      evidence.source_id !== claim.source_id ||
      evidence.source_version_id !== source.source_version_id ||
      evidence.exact_locator !== source.exact_locator ||
      evidence.rights_check_passed !== true
    )
      errorsFor(errors, `${claim.claim_id} has cross-wired evidence or locator semantics.`);
    if (claim.platform === "Gmail" && !/Gmail|bulk|sender/i.test(claim.statement))
      errorsFor(errors, `${claim.claim_id} lacks Gmail semantic pin.`);
    if (
      claim.platform === "Yahoo" &&
      !/Yahoo|sender|unsubscribe|DMARC|SPF|DKIM/i.test(claim.statement)
    )
      errorsFor(errors, `${claim.claim_id} lacks Yahoo semantic pin.`);
    if (claim.platform === "Microsoft" && !/Microsoft|DMARC|SPF|DKIM|filter/i.test(claim.statement))
      errorsFor(errors, `${claim.claim_id} lacks Microsoft semantic pin.`);
  }
  for (const evidence of datasets["evidence.jsonl"].rows) {
    requiredFields(errors, evidence, evidence.evidence_id ?? "evidence", [
      "evidence_id",
      "claim_id",
      "source_id",
      "source_version_id",
      "source_origin_subpack",
      "relationship",
      "evidence_quality",
      "exact_locator",
      "rights_check_passed",
    ]);
    if (
      !claimIds.has(evidence.claim_id) ||
      !sources.has(evidence.source_id) ||
      evidence.source_origin_subpack !== "A7" ||
      evidence.relationship !== "SUPPORTS" ||
      evidence.rights_check_passed !== true
    )
      errorsFor(errors, `${evidence.evidence_id} has invalid claim/source/rights linkage.`);
    const claim = datasets["claims.jsonl"].rows.find((row) => row.claim_id === evidence.claim_id);
    const source = sourceById.get(evidence.source_id);
    if (
      claim &&
      (!source ||
        !claim.supporting_evidence_ids.includes(evidence.evidence_id) ||
        evidence.source_version_id !== source.source_version_id ||
        evidence.exact_locator !== source.exact_locator)
    )
      errorsFor(
        errors,
        `${evidence.evidence_id} is not reciprocally declared or semantically pinned.`,
      );
  }
  return claimIds;
}
function validateCrossPack(errors, rows, a0Events, a0Attribution, a0Transports) {
  const valid = new Map([
    ...a0Events.map((r) => [r.canonical_event_id, "canonical_events.jsonl"]),
    ...a0Attribution.map((r) => [r.attribution_id, "attribution_terms.jsonl"]),
    ...a0Transports.map((r) => [r.transport_id, "conversion_transports.jsonl"]),
  ]);
  uniqueIds(errors, rows, "reference_id", "cross_pack_references.jsonl");
  for (const row of rows) {
    requiredFields(errors, row, row.reference_id ?? "reference", [
      "reference_id",
      "subpack",
      "referenced_subpack",
      "referenced_file",
      "referenced_id",
      "reference_kind",
      "use",
    ]);
    if (
      row.subpack !== "A7" ||
      row.referenced_subpack !== "A0" ||
      !valid.has(row.referenced_id) ||
      valid.get(row.referenced_id) !== row.referenced_file ||
      row.referenced_version_id !== "A0:0.2.0-candidate.1" ||
      row.reference_kind !== "STABLE_CANONICAL_ID"
    )
      errorsFor(errors, `${row.reference_id} has invalid A0 cross-pack reference.`);
  }
}
function validateSchema(errors, rows) {
  if (rows.length !== 1) errorsFor(errors, "A7 must contain one canonical email-event schema.");
  for (const row of rows) {
    requiredFields(errors, row, row.schema_id ?? "schema", [
      "schema_id",
      "subpack",
      "schema_version",
      "record_kind",
      "fields",
      "non_equivalence_rules",
    ]);
    if (
      row.subpack !== "A7" ||
      row.record_kind !== "CANONICAL_EMAIL_EVENT" ||
      !row.fields.some((field) => field[0] === "message_id") ||
      !row.fields.some((field) => field[0] === "tenant_id") ||
      !row.non_equivalence_rules?.includes("delivered_is_not_inboxed") ||
      !row.non_equivalence_rules?.includes("open_or_click_is_not_business_outcome") ||
      !row.non_equivalence_rules?.includes("provider_attribution_is_not_incrementality") ||
      !row.non_equivalence_rules?.includes("generic_conversion_is_not_purchase_or_qualified_lead")
    )
      errorsFor(errors, `${row.schema_id} lacks email lifecycle or non-equivalence boundaries.`);
  }
}
function validateProviders(errors, rows, sourceIds) {
  const supportedDeep = rows.filter((row) => row.status === "SUPPORTED" && row.depth === "DEEP");
  if (supportedDeep.length < 3)
    errorsFor(
      errors,
      `A7 needs at least three deeply covered providers, found ${supportedDeep.length}.`,
    );
  const providers = new Set();
  for (const row of rows) {
    if (providers.has(row.provider))
      errorsFor(errors, `provider_capabilities.jsonl duplicates ${row.provider}.`);
    providers.add(row.provider);
    requiredFields(errors, row, row.provider ?? "provider", [
      "provider",
      "status",
      "depth",
      "source_ids",
      "capabilities",
      "scope_choice",
    ]);
    if (
      row.status === "SUPPORTED" &&
      (!row.source_ids?.length || !row.capabilities?.length || row.rationale !== null)
    )
      errorsFor(errors, `${row.provider} supported provider record is incomplete.`);
    if (row.status === "DEFERRED_WITH_RATIONALE" && (!row.rationale || row.source_ids.length !== 0))
      errorsFor(
        errors,
        `${row.provider} must be DEFERRED_WITH_RATIONALE with a rationale and no sources.`,
      );
    if (!row.source_ids.every((id) => sourceIds.has(id)))
      errorsFor(errors, `${row.provider} references an unknown source.`);
  }
  for (const provider of masterScopeProviders)
    if (!providers.has(provider))
      errorsFor(errors, `A7 lacks a capability record for master-scope provider ${provider}.`);
  const sendGrid = rows.find((row) => row.provider === "SendGrid");
  if (sendGrid?.status !== "SUPPORTED" || sendGrid?.depth !== "DEEP")
    errorsFor(errors, "SendGrid must remain a deeply supported launch provider.");
}
function validateMappings(errors, rows, claimIds, a0Events) {
  const eventIds = new Set(a0Events.map((row) => row.canonical_event_id));
  uniqueIds(errors, rows, "mapping_id", "email_event_mappings.jsonl");
  if (rows.length < 10) errorsFor(errors, "A7 needs at least ten canonical email-event mappings.");
  for (const row of rows) {
    requiredFields(errors, row, row.mapping_id ?? "mapping", [
      "mapping_id",
      "subpack",
      "platform",
      "platform_event",
      "metric_domain",
      "target_kind",
      "mapping_rule",
      "mapping_status",
      "non_equivalent_to",
      "review_status",
    ]);
    if (!("canonical_event_id" in row))
      errorsFor(errors, `${row.mapping_id} lacks canonical_event_id.`);
    if (!("related_claim_id" in row))
      errorsFor(errors, `${row.mapping_id} lacks related_claim_id.`);
    const firstPartyBusinessMapping = row.platform === "First-party business system";
    if (
      row.subpack !== "A7" ||
      (!firstPartyBusinessMapping && !claimIds.has(row.related_claim_id)) ||
      (firstPartyBusinessMapping && row.related_claim_id !== null) ||
      (row.canonical_event_id !== null && !eventIds.has(row.canonical_event_id)) ||
      row.review_status !== "PENDING_HUMAN_REVIEW"
    )
      errorsFor(errors, `${row.mapping_id} has invalid mapping references or review state.`);
    if (
      firstPartyBusinessMapping &&
      (!Array.isArray(row.a0_reference_ids) ||
        row.a0_reference_ids.length === 0 ||
        !row.a0_reference_ids.every((id) => eventIds.has(id)))
    )
      errorsFor(
        errors,
        `${row.mapping_id} must carry direct A0 canonical event references for downstream business ownership.`,
      );
    if (expectedMappingClaims.get(row.mapping_id) !== row.related_claim_id)
      errorsFor(
        errors,
        `${row.mapping_id} is cross-wired to ${row.related_claim_id}; expected the claim that directly defines its provider event.`,
      );
    const expectedPlatform =
      row.related_claim_id === "MC-A7-CLM-016"
        ? "SendGrid"
        : row.related_claim_id === "MC-A7-CLM-017"
          ? "Mailgun"
          : row.related_claim_id === "MC-A7-CLM-020"
            ? "Postmark"
            : null;
    if (expectedPlatform && row.platform !== expectedPlatform)
      errorsFor(
        errors,
        `${row.mapping_id} crosses provider ${row.platform} with claim-owned provider ${expectedPlatform}.`,
      );
    if (
      row.platform !== "SendGrid" &&
      row.platform !== "Mailgun" &&
      row.platform !== "Postmark" &&
      /sendgrid|mailgun|postmark/i.test(row.platform_event)
    )
      errorsFor(
        errors,
        `${row.mapping_id} invents a provider outcome event under non-provider ownership.`,
      );
    if (row.platform_event === "conversion" && row.canonical_event_id !== null)
      errorsFor(
        errors,
        `${row.mapping_id} must keep generic conversion separate from canonical purchase or qualified-lead events.`,
      );
    if (row.platform_event === "purchase" && row.canonical_event_id !== "MC-A0-EVT-PURCHASE")
      errorsFor(
        errors,
        `${row.mapping_id} must map purchase only after an independent transaction record.`,
      );
    if (
      row.platform_event === "qualified_lead" &&
      row.canonical_event_id !== "MC-A0-EVT-QUALIFIED_LEAD"
    )
      errorsFor(errors, `${row.mapping_id} must preserve the qualified-lead definition.`);
    if (
      [
        "processed",
        "delivered",
        "deferred",
        "opened",
        "complained",
        "unsubscribe",
        "Delivery",
        "Bounce",
        "SubscriptionChange",
      ].includes(row.platform_event) &&
      row.canonical_event_id !== null
    )
      errorsFor(
        errors,
        `${row.mapping_id} must keep provider transport/compliance events outside A0 business-event IDs.`,
      );
    if (row.non_equivalent_to.length < 4 || row.non_equivalent_to.includes(row.canonical_event_id))
      errorsFor(errors, `${row.mapping_id} lacks non-equivalence safeguards.`);
  }
}
function validateLifecycle(errors, rows, sources) {
  if (rows.length < 10) errorsFor(errors, "A7 needs at least ten lifecycle records.");
  uniqueIds(errors, rows, "lifecycle_id", "lifecycle_records.jsonl");
  for (const row of rows) {
    requiredFields(errors, row, row.lifecycle_id ?? "lifecycle", [
      "lifecycle_id",
      "subpack",
      "event_name",
      "stage",
      "status",
      "notes",
      "non_equivalent_to",
    ]);
    const directA0Lifecycle =
      row.source_id === null &&
      Array.isArray(row.a0_reference_ids) &&
      row.a0_reference_ids.length > 0;
    if (
      row.subpack !== "A7" ||
      row.status !== "CURRENT" ||
      (!directA0Lifecycle &&
        (!sources.has(row.source_id) ||
          sources.get(row.source_id).source_version_id !== row.source_version_id)) ||
      (directA0Lifecycle && row.source_version_id !== null) ||
      row.non_equivalent_to.length < 3
    )
      errorsFor(errors, `${row.lifecycle_id} has invalid lifecycle/source linkage or boundaries.`);
    const expectedPin = expectedLifecyclePins.get(row.lifecycle_id);
    if (
      expectedPin &&
      (row.event_name !== expectedPin.event_name ||
        row.source_id !== expectedPin.source_id ||
        (expectedPin.a0_reference_ids &&
          JSON.stringify(row.a0_reference_ids) !== JSON.stringify(expectedPin.a0_reference_ids)))
    )
      errorsFor(errors, `${row.lifecycle_id} has drifted from its event-to-source semantic pin.`);
  }
}
function validateEvaluation(errors, datasets, claimIds) {
  const queryIds = new Set(datasets["search_queries.jsonl"].rows.map((row) => row.query_id));
  const challenges = datasets["challenge_records.jsonl"].rows;
  for (const row of challenges) {
    requiredFields(errors, row, row.challenge_id ?? "challenge", [
      "challenge_id",
      "claim_id",
      "challenge_query_ids",
      "challenge_search_status",
      "completion_evidence",
      "evidence_basis",
      "agent_agreement_is_evidence",
      "completion_date",
    ]);
    if (
      !claimIds.has(row.claim_id) ||
      !row.challenge_query_ids.every((id) => queryIds.has(id)) ||
      row.challenge_search_status !== "COMPLETED_WITH_TRACEABLE_OFFICIAL_QUERY_EVIDENCE" ||
      row.agent_agreement_is_evidence !== false
    )
      errorsFor(errors, `${row.challenge_id} is not a completed traceable challenge record.`);
  }
  for (const claim of datasets["claims.jsonl"].rows)
    if (claim.high_impact && !challenges.some((challenge) => challenge.claim_id === claim.claim_id))
      errorsFor(errors, `${claim.claim_id} lacks a completed high-impact challenge record.`);
  if (datasets["held_out_scenarios.jsonl"].rows.length < 10)
    errorsFor(errors, "A7 needs at least ten held-out scenarios.");
  for (const row of datasets["held_out_scenarios.jsonl"].rows)
    if (
      row.status !== "HELD_OUT_NOT_EXECUTED" ||
      !row.required_claim_ids.every((id) => claimIds.has(id)) ||
      !row.required_response_labels.some((label) =>
        /CHECK|DO_NOT|REQUIRE|SEPARATE|HONOR|KEEP|USE_|SUPPRESS|DELIVERED/i.test(label),
      )
    )
      errorsFor(errors, `${row.scenario_id} lacks held-out safe-response coverage.`);
  if (
    datasets["retrieval_specs.jsonl"].rows.length < 3 ||
    datasets["retrieval_specs.jsonl"].rows.length > 4
  )
    errorsFor(errors, "A7 needs 3 to 4 retrieval specifications.");
  if (datasets["retrieval_tests.jsonl"].rows.length < 10)
    errorsFor(errors, "A7 needs at least ten retrieval tests.");
  for (const row of datasets["retrieval_tests.jsonl"].rows)
    if (
      !row.expected_record_ids.every((id) => claimIds.has(id)) ||
      row.offline_status !== "VALIDATED_BY_DETERMINISTIC_BUNDLE_VALIDATOR" ||
      row.live_execution_status !== "NOT_EXECUTED_EMPTY_DATABASE_AND_NO_AUTHORIZED_IMPORT" ||
      !row.expected_response_labels.some((label) =>
        /CHECK|DO_NOT|REQUIRE|SEPARATE|HONOR|KEEP|USE_|SUPPRESS|DELIVERED|LABEL_|CLICK_IS_NOT/i.test(
          label,
        ),
      )
    )
      errorsFor(
        errors,
        `${row.retrieval_test_id} has invalid retrieval references or safe labels.`,
      );
}
async function validateManifest(errors, directory, datasets) {
  let manifest;
  try {
    manifest = JSON.parse(await readFile(path.join(directory, "subpack_manifest.json"), "utf8"));
  } catch {
    errorsFor(errors, "subpack_manifest.json is missing or invalid JSON.");
    return null;
  }
  if (
    manifest.candidate_version !== "0.2.0-candidate.1" ||
    manifest.subpack !== "A7" ||
    manifest.release_state !== "CANDIDATE" ||
    manifest.implementation_state !== "IN_PROGRESS"
  )
    errorsFor(errors, "A7 manifest must remain 0.2.0-candidate.1 / A7 / CANDIDATE / IN_PROGRESS.");
  if (
    manifest.coverage_contract?.version !== A7_EMAIL_DELIVERABILITY_CONTRACT_VERSION ||
    manifest.coverage_contract?.topic_count !== A7_EMAIL_DELIVERABILITY_CONTRACT_COUNT ||
    manifest.coverage_contract?.sha256 !== A7_EMAIL_DELIVERABILITY_CONTRACT_SHA256
  )
    errorsFor(errors, "A7 manifest must retain the pinned coverage contract version/count/hash.");
  if (
    manifest.qualified_unique_official_source_count !== datasets["sources.jsonl"].rows.length ||
    manifest.source_count_target !== "12_TO_20" ||
    manifest.scenario_count_target !== "AT_LEAST_10" ||
    manifest.provider_depth_target !== "AT_LEAST_3_DEEP_PROVIDERS"
  )
    errorsFor(errors, "A7 manifest source/scenario/provider targets are inconsistent.");
  if (
    !Array.isArray(manifest.canonical_artifacts) ||
    manifest.canonical_artifacts.length !== canonicalArtifactFiles.length
  ) {
    errorsFor(errors, "A7 manifest must hash every canonical JSONL artifact exactly once.");
    return manifest;
  }
  for (const [index, artifact] of manifest.canonical_artifacts.entries()) {
    const fileName = canonicalArtifactFiles[index];
    const dataset = datasets[fileName];
    if (
      artifact?.file !== fileName ||
      artifact.records !== dataset.rows.length ||
      artifact.sha256 !== sha256(dataset.content)
    )
      errorsFor(errors, `Manifest drift for ${fileName}.`);
  }
  const expectedHash = sha256(
    manifest.canonical_artifacts
      .map((artifact) => `${artifact.file}:${artifact.sha256}`)
      .join("\n"),
  );
  if (manifest.content_hash !== expectedHash)
    errorsFor(errors, "A7 manifest content hash has drifted.");
  if (
    !/Canonical JSONL artifacts only/i.test(manifest.manifest_boundary?.included ?? "") ||
    !/self-reference cycle/i.test(manifest.manifest_boundary?.excluded ?? "")
  )
    errorsFor(errors, "A7 manifest must explain JSONL-only and self-reference boundary.");
  for (const fileName of canonicalArtifactFiles)
    if (manifest.counts?.[fileName.replace(/\.jsonl$/, "")] !== datasets[fileName].rows.length)
      errorsFor(errors, `Manifest count ${fileName} does not match actual dataset.`);
  return manifest;
}

export async function validateLaneAA7EmailDeliverability(directory = defaultDirectory) {
  const errors = [];
  const datasets = {};
  for (const fileName of canonicalArtifactFiles)
    datasets[fileName] = await parseJsonl(directory, fileName, errors);
  const queryIds = validateQueries(errors, datasets["search_queries.jsonl"].rows);
  const sourceIds = validateSources(errors, datasets["sources.jsonl"].rows, queryIds);
  const sources = new Map(datasets["sources.jsonl"].rows.map((row) => [row.source_id, row]));
  for (const query of datasets["search_queries.jsonl"].rows)
    for (const sourceId of query.result_source_ids ?? [])
      if (
        !sources.has(sourceId) ||
        !sources.get(sourceId).discovery_query_ids.includes(query.query_id)
      )
        errorsFor(
          errors,
          `${query.query_id} and ${sourceId} do not have reciprocal discovery references.`,
        );
  const a0Events = await a0Records("canonical_events.jsonl");
  const a0Attribution = await a0Records("attribution_terms.jsonl");
  const a0Transports = await a0Records("conversion_transports.jsonl");
  validateSchema(errors, datasets["deliverability_schema.jsonl"].rows);
  validateProviders(errors, datasets["provider_capabilities.jsonl"].rows, sourceIds);
  validateCrossPack(
    errors,
    datasets["cross_pack_references.jsonl"].rows,
    a0Events,
    a0Attribution,
    a0Transports,
  );
  const claimIds = validateClaimsAndEvidence(errors, datasets, sourceIds);
  validateMappings(errors, datasets["email_event_mappings.jsonl"].rows, claimIds, a0Events);
  validateLifecycle(errors, datasets["lifecycle_records.jsonl"].rows, sources);
  validateEvaluation(errors, datasets, claimIds);
  const manifest = await validateManifest(errors, directory, datasets);
  return {
    errors,
    counts: Object.fromEntries(
      canonicalArtifactFiles.map((fileName) => [
        fileName.replace(/\.jsonl$/, ""),
        datasets[fileName].rows.length,
      ]),
    ),
    manifestHash: manifest?.content_hash ?? null,
  };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const directory = path.resolve(process.cwd(), process.argv[2] ?? defaultDirectory);
  const result = await validateLaneAA7EmailDeliverability(directory);
  if (result.errors.length) {
    console.error("Lane A A7 email deliverability validation failed:");
    for (const error of result.errors) console.error(`- ${error}`);
    process.exitCode = 1;
  } else {
    console.log("Lane A A7 email deliverability validation passed.");
    console.log(
      `Counts: ${Object.entries(result.counts)
        .map(([key, value]) => `${key}=${value}`)
        .join("; ")}.`,
    );
    console.log(`Release: CANDIDATE/IN_PROGRESS; manifest_hash=${result.manifestHash}.`);
  }
}
