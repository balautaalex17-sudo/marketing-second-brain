import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defaultDirectory = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a0");

const canonicalArtifactFiles = [
  "search_queries.jsonl",
  "sources.jsonl",
  "canonical_events.jsonl",
  "conversion_transports.jsonl",
  "attribution_terms.jsonl",
  "privacy_controls.jsonl",
  "claims.jsonl",
  "evidence.jsonl",
  "qualifications.jsonl",
  "challenge_records.jsonl",
  "held_out_measurement_scenarios.jsonl",
  "attribution_scenarios.jsonl",
  "retrieval_tests.jsonl",
];

const idFields = {
  "search_queries.jsonl": "query_id",
  "sources.jsonl": "source_id",
  "canonical_events.jsonl": "canonical_event_id",
  "conversion_transports.jsonl": "transport_id",
  "attribution_terms.jsonl": "attribution_id",
  "privacy_controls.jsonl": "privacy_control_id",
  "claims.jsonl": "claim_id",
  "evidence.jsonl": "evidence_id",
  "qualifications.jsonl": "qualification_id",
  "challenge_records.jsonl": "challenge_id",
  "held_out_measurement_scenarios.jsonl": "scenario_id",
  "attribution_scenarios.jsonl": "scenario_id",
  "retrieval_tests.jsonl": "retrieval_test_id",
};

const expectedDirectoryFiles = new Set([
  "subpack_manifest.json",
  ...canonicalArtifactFiles,
  ...canonicalArtifactFiles.map((fileName) => fileName.replace(/\.jsonl$/, ".csv")),
]);

const expectedPermissions = {
  store_metadata: true,
  store_original_summary: true,
  store_short_excerpt: false,
  store_full_text: false,
  create_embeddings: false,
  fine_tune: false,
  redistribute: false,
  commercial_internal_use: false,
};

const requiredEventIds = [
  "IMPRESSION",
  "VIEW",
  "CLICK",
  "LANDING_PAGE_VISIT",
  "LEAD",
  "SIGNUP",
  "ACTIVATION",
  "PURCHASE",
  "SUBSCRIPTION",
  "RENEWAL",
  "REFUND",
  "QUALIFIED_LEAD",
  "RETAINED_CUSTOMER",
  "OFFLINE_CONVERSION",
  "CONTRIBUTION_MARGIN",
].map((suffix) => `MC-A0-EVT-${suffix}`);

const requiredTransportIds = [
  "BROWSER",
  "SERVER",
  "MOBILE",
  "CRM",
  "OFFLINE",
  "MESSAGING",
  "STORE",
].map((suffix) => `MC-A0-TRN-${suffix}`);

const requiredAttributionIds = [
  "CLICK_THROUGH",
  "VIEW_THROUGH",
  "ATTRIBUTION_WINDOW",
  "PLATFORM_REPORTING",
  "ANALYTICS_ATTRIBUTION",
  "INCREMENTALITY",
  "CROSS_DEVICE_LIMITS",
  "DELAYED_CONVERSION",
  "SELF_ATTRIBUTION",
  "DOUBLE_COUNTING",
  "LAST_CLICK",
  "MULTI_TOUCH",
  "OFFLINE_LIMITATIONS",
].map((suffix) => `MC-A0-ATT-${suffix}`);

const requiredPrivacyControlIds = [
  "CONSENT",
  "COOKIES",
  "HASHED_CUSTOMER_DATA",
  "SENSITIVE_DATA",
  "REGIONAL_RESTRICTIONS",
  "DELETION",
  "RETENTION",
  "OPT_OUT",
  "DATA_PROCESSING_AGREEMENTS",
].map((suffix) => `MC-A0-PRV-${suffix}`);

const sha256 = (value) => createHash("sha256").update(value).digest("hex");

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

function addError(errors, message) {
  errors.push(message);
}

function hasNonemptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function ensureRequiredFields(errors, record, id, fields) {
  for (const field of fields) {
    if (!(field in record)) addError(errors, `${id} is missing required field ${field}.`);
  }
}

function ensureExpectedIds(errors, actualIds, expectedIds, label) {
  for (const expectedId of expectedIds) {
    if (!actualIds.has(expectedId)) addError(errors, `${label} omits required ID ${expectedId}.`);
  }
  if (actualIds.size !== expectedIds.length) {
    addError(errors, `${label} must contain exactly ${expectedIds.length} stable IDs.`);
  }
}

async function parseJsonl(directory, fileName, errors) {
  const absolutePath = path.join(directory, fileName);
  let content;
  try {
    content = await readFile(absolutePath, "utf8");
  } catch {
    addError(errors, `${fileName} is required.`);
    return { content: "", rows: [] };
  }
  const rows = [];
  for (const [index, line] of content.split(/\r?\n/).entries()) {
    if (!line.trim()) continue;
    try {
      rows.push(JSON.parse(line));
    } catch {
      addError(errors, `${fileName}:${index + 1} is not valid JSONL.`);
    }
  }
  const idField = idFields[fileName];
  const ids = new Set();
  for (const row of rows) {
    if (!hasNonemptyString(row[idField])) {
      addError(errors, `${fileName} has a record without stable ${idField}.`);
      continue;
    }
    if (ids.has(row[idField])) addError(errors, `${fileName} duplicates ${row[idField]}.`);
    ids.add(row[idField]);
  }
  const csvName = fileName.replace(/\.jsonl$/, ".csv");
  try {
    const actualCsv = await readFile(path.join(directory, csvName), "utf8");
    if (actualCsv !== csv(rows))
      addError(errors, `${csvName} is not the deterministic export of ${fileName}.`);
  } catch {
    addError(errors, `${csvName} is required.`);
  }
  return { content, rows };
}

async function validateDirectoryShape(directory, errors) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch {
    addError(errors, `A0 directory cannot be read: ${directory}`);
    return;
  }
  for (const entry of entries) {
    if (!entry.isFile() || !expectedDirectoryFiles.has(entry.name)) {
      addError(errors, `A0 directory contains unexpected entry ${entry.name}.`);
    }
  }
  for (const expectedFile of expectedDirectoryFiles) {
    if (!entries.some((entry) => entry.isFile() && entry.name === expectedFile)) {
      addError(errors, `A0 directory omits expected file ${expectedFile}.`);
    }
  }
}

function validateSourceRecords(errors, sources, queryIds) {
  const sourceIds = new Set();
  const sourceByVersion = new Map();
  const requiredFields = [
    "source_id",
    "source_version_id",
    "subpack",
    "platform",
    "title",
    "publisher",
    "source_type",
    "canonical_url",
    "accessed_at",
    "published_or_updated_at",
    "published_or_updated_at_note",
    "api_or_product_version",
    "exact_locator",
    "rights_status",
    "permissions",
    "rights_basis",
    "workflow_state",
    "review_due_at",
    "temporal_class",
    "vendor_sourced",
    "dedup_key",
    "discovery_query_ids",
    "supersedes",
    "superseded_by",
    "notes",
    "rights_expiry",
    "rights_notes",
  ];
  for (const item of sources) {
    ensureRequiredFields(errors, item, item.source_id ?? "source", requiredFields);
    sourceIds.add(item.source_id);
    if (!hasNonemptyString(item.source_version_id)) {
      addError(errors, `${item.source_id} lacks a source version ID.`);
    } else if (sourceByVersion.has(item.source_version_id)) {
      addError(errors, `${item.source_version_id} is not unique.`);
    } else {
      sourceByVersion.set(item.source_version_id, item);
    }
    if (item.subpack !== "A0") addError(errors, `${item.source_id} has wrong subpack.`);
    if (!hasNonemptyString(item.exact_locator))
      addError(errors, `${item.source_id} lacks an exact locator.`);
    if (!hasNonemptyString(item.api_or_product_version)) {
      addError(errors, `${item.source_id} lacks api_or_product_version presence.`);
    }
    if (/UNKNOWN/i.test(item.api_or_product_version ?? "")) {
      addError(errors, `${item.source_id} must not use UNKNOWN api_or_product_version.`);
    }
    if (item.accessed_at !== "2026-08-22T00:00:00.000Z") {
      addError(errors, `${item.source_id} has an invalid access date.`);
    }
    if (item.published_or_updated_at !== null) {
      const publishedOrUpdatedAt = item.published_or_updated_at;
      const parsedPublishedOrUpdatedAt = new Date(`${publishedOrUpdatedAt}T00:00:00.000Z`);
      const isCalendarDate =
        typeof publishedOrUpdatedAt === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(publishedOrUpdatedAt) &&
        !Number.isNaN(parsedPublishedOrUpdatedAt.getTime()) &&
        parsedPublishedOrUpdatedAt.toISOString().slice(0, 10) === publishedOrUpdatedAt;
      if (!isCalendarDate) {
        addError(errors, `${item.source_id} has an invalid published_or_updated_at date.`);
      }
    } else if (
      !hasNonemptyString(item.published_or_updated_at_note) ||
      !item.published_or_updated_at_note.includes("UNAVAILABLE_IN_REVIEWED_OFFICIAL_PAGE")
    ) {
      addError(
        errors,
        `${item.source_id} must explain why published_or_updated_at is unavailable rather than infer it.`,
      );
    }
    if (
      !hasNonemptyString(item.review_due_at) ||
      new Date(item.review_due_at) > new Date("2026-10-21T23:59:59.999Z")
    ) {
      addError(errors, `${item.source_id} has a volatile review date after 2026-10-21.`);
    }
    if (item.rights_status !== "REFERENCE_ONLY") {
      addError(errors, `${item.source_id} must be REFERENCE_ONLY.`);
    }
    for (const [permission, expectedValue] of Object.entries(expectedPermissions)) {
      if (item.permissions?.[permission] !== expectedValue) {
        addError(errors, `${item.source_id} has non-reference-only permission ${permission}.`);
      }
    }
    if (!Array.isArray(item.discovery_query_ids) || item.discovery_query_ids.length === 0) {
      addError(errors, `${item.source_id} needs traceable discovery_query_ids.`);
    } else if (!item.discovery_query_ids.every((queryId) => queryIds.has(queryId))) {
      addError(errors, `${item.source_id} references an unknown discovery query.`);
    }
    if (typeof item.vendor_sourced !== "boolean") {
      addError(errors, `${item.source_id} must label vendor_sourced.`);
    }
    try {
      const host = new URL(item.canonical_url).hostname;
      if (!/(^|\.)(google\.com|apple\.com)$/.test(host)) {
        addError(errors, `${item.source_id} is not an allowed official first-party host.`);
      }
    } catch {
      addError(errors, `${item.source_id} has an invalid canonical URL.`);
    }
    if (
      item.source_id === "MC-A0-SRC-008" &&
      (!item.exact_locator.includes("After request is created") ||
        !item.exact_locator.includes("Cancellation/Deletion") ||
        item.exact_locator.includes("Consent Mode"))
    ) {
      addError(errors, "MC-A0-SRC-008 must use deletion-workflow exact locators only.");
    }
    if (item.source_id === "MC-A0-SRC-009") {
      if (
        item.canonical_url !==
        "https://developers.google.com/google-ads/api/docs/conversions/upload-offline"
      ) {
        addError(
          errors,
          "MC-A0-SRC-009 must use the current Google Ads offline-conversions guide.",
        );
      }
      if (
        !item.exact_locator.includes("Starting June 15, 2026") ||
        !item.exact_locator.includes("order_id") ||
        !item.exact_locator.includes("DUPLICATE_ORDER_ID")
      ) {
        addError(
          errors,
          "MC-A0-SRC-009 must retain current eligibility, order_id, and DUPLICATE_ORDER_ID locators.",
        );
      }
      if (
        item.api_or_product_version !==
        "GOOGLE_ADS_API_CURRENT_VERSION_ROLLING_GUIDE; EXAMPLES_REFERENCE_V25"
      ) {
        addError(
          errors,
          "MC-A0-SRC-009 lacks the established current Google Ads API version label.",
        );
      }
    }
    const establishedPublishedDates = {
      "MC-A0-SRC-002": "2026-08-12",
      "MC-A0-SRC-003": "2026-08-19",
      "MC-A0-SRC-009": "2026-08-19",
      "MC-A0-SRC-010": "2026-08-19",
    };
    const establishedDate = establishedPublishedDates[item.source_id];
    if (establishedDate) {
      if (item.published_or_updated_at !== establishedDate) {
        addError(errors, `${item.source_id} published_or_updated_at must be ${establishedDate}.`);
      }
      if (
        !item.exact_locator?.includes(`Footer: Last updated ${establishedDate} UTC.`) ||
        !item.published_or_updated_at_note?.includes(establishedDate)
      ) {
        addError(
          errors,
          `${item.source_id} must retain its official updated-date footer provenance.`,
        );
      }
    }
  }
  return { sourceIds, sourceByVersion };
}

function validateSearchQueryResults(errors, queries, sourceIds) {
  for (const query of queries) {
    if (
      !Array.isArray(query.result_source_ids) ||
      query.result_source_ids.length === 0 ||
      !query.result_source_ids.every((sourceId) => sourceIds.has(sourceId))
    ) {
      addError(errors, `${query.query_id} references an unknown official result source.`);
    }
  }
}

function validateCanonicalRecords(errors, datasets) {
  const events = datasets["canonical_events.jsonl"].rows;
  const eventIds = new Set(events.map((item) => item.canonical_event_id));
  ensureExpectedIds(errors, eventIds, requiredEventIds, "canonical_events.jsonl");
  for (const event of events) {
    ensureRequiredFields(errors, event, event.canonical_event_id ?? "event", [
      "business_outcome_level",
      "definition",
      "non_equivalent_to",
      "non_equivalence_note",
      "record_kind",
    ]);
    if (!hasNonemptyString(event.definition) || !hasNonemptyString(event.non_equivalence_note)) {
      addError(errors, `${event.canonical_event_id} requires definition and non-equivalence note.`);
    }
    if (!Array.isArray(event.non_equivalent_to) || event.non_equivalent_to.length === 0) {
      addError(errors, `${event.canonical_event_id} must state non-equivalent terms.`);
      continue;
    }
    for (const nonEquivalentId of event.non_equivalent_to) {
      if (!eventIds.has(nonEquivalentId)) {
        addError(
          errors,
          `${event.canonical_event_id} references missing non-equivalent event ${nonEquivalentId}.`,
        );
      } else if (nonEquivalentId === event.canonical_event_id) {
        addError(errors, `${event.canonical_event_id} must not self-reference as non-equivalent.`);
      } else if (
        !events
          .find((candidate) => candidate.canonical_event_id === nonEquivalentId)
          ?.non_equivalent_to?.includes(event.canonical_event_id)
      ) {
        addError(
          errors,
          `${event.canonical_event_id} and ${nonEquivalentId} must reciprocate non-equivalence.`,
        );
      }
    }
  }
  const requireNonEquivalence = (left, right) => {
    const record = events.find((item) => item.canonical_event_id === left);
    if (!record?.non_equivalent_to?.includes(right)) {
      addError(errors, `${left} must preserve non-equivalence with ${right}.`);
    }
  };
  requireNonEquivalence("MC-A0-EVT-CLICK", "MC-A0-EVT-LANDING_PAGE_VISIT");
  requireNonEquivalence("MC-A0-EVT-LEAD", "MC-A0-EVT-QUALIFIED_LEAD");
  requireNonEquivalence("MC-A0-EVT-SIGNUP", "MC-A0-EVT-ACTIVATION");
  requireNonEquivalence("MC-A0-EVT-PURCHASE", "MC-A0-EVT-CONTRIBUTION_MARGIN");
  requireNonEquivalence("MC-A0-EVT-PURCHASE", "MC-A0-EVT-OFFLINE_CONVERSION");

  const transports = datasets["conversion_transports.jsonl"].rows;
  ensureExpectedIds(
    errors,
    new Set(transports.map((item) => item.transport_id)),
    requiredTransportIds,
    "conversion_transports.jsonl",
  );
  for (const transport of transports) {
    ensureRequiredFields(errors, transport, transport.transport_id ?? "transport", [
      "event_identifiers",
      "deduplication",
      "customer_matching",
      "consent_dependence",
      "delays",
      "retries_idempotency",
      "limitations",
    ]);
    if (!Array.isArray(transport.event_identifiers) || transport.event_identifiers.length === 0) {
      addError(errors, `${transport.transport_id} needs event identifiers.`);
    } else if (!transport.event_identifiers.every((eventId) => eventIds.has(eventId))) {
      addError(errors, `${transport.transport_id} references a missing canonical event.`);
    }
  }

  const attributionTerms = datasets["attribution_terms.jsonl"].rows;
  ensureExpectedIds(
    errors,
    new Set(attributionTerms.map((item) => item.attribution_id)),
    requiredAttributionIds,
    "attribution_terms.jsonl",
  );
  for (const term of attributionTerms) {
    ensureRequiredFields(errors, term, term.attribution_id ?? "attribution term", [
      "definition",
      "non_equivalent_to",
      "safe_interpretation",
    ]);
  }

  const privacyControls = datasets["privacy_controls.jsonl"].rows;
  ensureExpectedIds(
    errors,
    new Set(privacyControls.map((item) => item.privacy_control_id)),
    requiredPrivacyControlIds,
    "privacy_controls.jsonl",
  );
  for (const control of privacyControls) {
    ensureRequiredFields(errors, control, control.privacy_control_id ?? "privacy control", [
      "requirement",
      "safe_default",
      "source_scope",
    ]);
  }

  const canonicalIds = new Set([
    ...eventIds,
    ...transports.map((item) => item.transport_id),
    ...attributionTerms.map((item) => item.attribution_id),
    ...privacyControls.map((item) => item.privacy_control_id),
  ]);
  for (const term of attributionTerms) {
    if (
      !Array.isArray(term.non_equivalent_to) ||
      !term.non_equivalent_to.every((id) => canonicalIds.has(id) && id !== term.attribution_id)
    ) {
      addError(errors, `${term.attribution_id} has an invalid non-equivalence reference.`);
    }
  }

  return {
    canonicalIds,
  };
}

function validateClaimsAndEvidence(errors, datasets, sourceByVersion) {
  const claims = datasets["claims.jsonl"].rows;
  const evidence = datasets["evidence.jsonl"].rows;
  const claimById = new Map(claims.map((item) => [item.claim_id, item]));
  const evidenceById = new Map(evidence.map((item) => [item.evidence_id, item]));
  const allowedRelationships = new Set([
    "SUPPORTS",
    "CONTRADICTS",
    "QUALIFIES",
    "DUPLICATES",
    "SUPERSEDES",
  ]);
  for (const claim of claims) {
    ensureRequiredFields(errors, claim, claim.claim_id ?? "claim", [
      "subpack",
      "platform",
      "statement",
      "claim_type",
      "memory_type",
      "memory_state",
      "evidence_grade",
      "confidence",
      "confidence_ceiling",
      "confidence_rationale",
      "vendor_sourced",
      "applicability",
      "conditions",
      "exceptions",
      "expected_metric",
      "supporting_evidence_ids",
      "contradicting_claim_ids",
      "valid_from",
      "expires_at",
      "review_status",
    ]);
    if (claim.subpack !== "A0") addError(errors, `${claim.claim_id} has wrong subpack.`);
    if (claim.review_status === "APPROVED")
      addError(errors, `${claim.claim_id} must not be APPROVED.`);
    if (
      !Array.isArray(claim.supporting_evidence_ids) ||
      claim.supporting_evidence_ids.length !== 1
    ) {
      addError(errors, `${claim.claim_id} must have exactly one source-supporting evidence link.`);
    }
    if (!Array.isArray(claim.contradicting_claim_ids)) {
      addError(errors, `${claim.claim_id} needs a contradicting_claim_ids array.`);
    } else {
      for (const contradictingClaimId of claim.contradicting_claim_ids) {
        if (contradictingClaimId === claim.claim_id) {
          addError(errors, `${claim.claim_id} must not contradict itself.`);
        } else if (!claimById.has(contradictingClaimId)) {
          addError(
            errors,
            `${claim.claim_id} references missing contradicting claim ${contradictingClaimId}.`,
          );
        }
      }
    }
    for (const evidenceId of claim.supporting_evidence_ids ?? []) {
      const item = evidenceById.get(evidenceId);
      if (!item || item.claim_id !== claim.claim_id || item.relationship !== "SUPPORTS") {
        addError(errors, `${claim.claim_id} lacks matching supporting evidence ${evidenceId}.`);
      }
    }
    if (typeof claim.vendor_sourced !== "boolean") {
      addError(errors, `${claim.claim_id} must label vendor_sourced.`);
    }
  }
  const currentEligibilityClaim = claimById.get("MC-A0-CLM-011");
  if (
    !currentEligibilityClaim ||
    !currentEligibilityClaim.statement.includes("June 15, 2026") ||
    !currentEligibilityClaim.applicability.includes("UploadClickConversion") ||
    !Array.isArray(currentEligibilityClaim.conditions) ||
    !currentEligibilityClaim.conditions.some((condition) => condition.includes("Data Manager API"))
  ) {
    addError(
      errors,
      "MC-A0-CLM-011 must retain the current Google Ads upload eligibility limitation.",
    );
  }
  for (const item of evidence) {
    ensureRequiredFields(errors, item, item.evidence_id ?? "evidence", [
      "claim_id",
      "source_id",
      "source_version_id",
      "relationship",
      "evidence_quality",
      "exact_locator",
      "rights_check_passed",
      "notes",
    ]);
    if (!claimById.has(item.claim_id))
      addError(errors, `${item.evidence_id} references missing claim.`);
    const source = sourceByVersion.get(item.source_version_id);
    if (!source || source.source_id !== item.source_id) {
      addError(errors, `${item.evidence_id} references missing or mismatched source version.`);
    }
    if (!allowedRelationships.has(item.relationship)) {
      addError(errors, `${item.evidence_id} uses an unsupported evidence relationship.`);
    }
    if (!hasNonemptyString(item.exact_locator))
      addError(errors, `${item.evidence_id} lacks an exact locator.`);
    if (item.rights_check_passed !== true)
      addError(errors, `${item.evidence_id} fails rights check.`);
  }
  return claimById;
}

function validateQualifications(errors, datasets, canonicalIds, claimById) {
  const qualifications = datasets["qualifications.jsonl"].rows;
  const evidenceById = new Map(
    datasets["evidence.jsonl"].rows.map((item) => [item.evidence_id, item]),
  );
  const qualificationClaimIds = new Set();
  if (qualifications.length < 5) {
    addError(errors, "A0 needs at least five source-linked claim qualifications.");
  }
  for (const qualification of qualifications) {
    ensureRequiredFields(errors, qualification, qualification.qualification_id ?? "qualification", [
      "claim_id",
      "related_canonical_ids",
      "qualification_type",
      "statement",
      "supporting_evidence_ids",
      "review_status",
    ]);
    const claim = claimById.get(qualification.claim_id);
    if (!claim) addError(errors, `${qualification.qualification_id} references a missing claim.`);
    qualificationClaimIds.add(qualification.claim_id);
    if (
      !Array.isArray(qualification.related_canonical_ids) ||
      qualification.related_canonical_ids.length === 0 ||
      !qualification.related_canonical_ids.every((id) => canonicalIds.has(id))
    ) {
      addError(errors, `${qualification.qualification_id} references missing canonical IDs.`);
    }
    if (
      !Array.isArray(qualification.supporting_evidence_ids) ||
      qualification.supporting_evidence_ids.length === 0
    ) {
      addError(
        errors,
        `${qualification.qualification_id} needs source-linked supporting evidence.`,
      );
    } else {
      for (const evidenceId of qualification.supporting_evidence_ids) {
        const evidence = evidenceById.get(evidenceId);
        if (!evidence || evidence.claim_id !== qualification.claim_id) {
          addError(
            errors,
            `${qualification.qualification_id} has an invalid qualification evidence link.`,
          );
        }
      }
    }
    if (qualification.review_status === "APPROVED") {
      addError(errors, `${qualification.qualification_id} must not be APPROVED.`);
    }
  }
  for (const claim of claimById.values()) {
    if (claim.high_impact && !qualificationClaimIds.has(claim.claim_id)) {
      addError(errors, `${claim.claim_id} needs a source-linked qualification.`);
    }
  }
  const currentEligibilityQualification = qualifications.find(
    (qualification) => qualification.claim_id === "MC-A0-CLM-011",
  );
  if (
    !currentEligibilityQualification ||
    !currentEligibilityQualification.statement.includes("2026-06-15") ||
    !currentEligibilityQualification.statement.includes("Data Manager API")
  ) {
    addError(errors, "MC-A0-CLM-011 must retain its current upload eligibility qualification.");
  }
}

function validateChallenges(errors, datasets, claimById) {
  const queryIds = new Set(datasets["search_queries.jsonl"].rows.map((item) => item.query_id));
  const challenges = datasets["challenge_records.jsonl"].rows;
  if (challenges.length < 5)
    addError(errors, "A0 needs at least five traceable high-impact challenges.");
  for (const challenge of challenges) {
    ensureRequiredFields(errors, challenge, challenge.challenge_id ?? "challenge", [
      "claim_id",
      "challenge",
      "challenge_query_ids",
      "challenge_search_status",
      "completion_evidence",
      "evidence_basis",
      "agent_agreement_is_evidence",
      "completion_date",
    ]);
    if (!claimById.get(challenge.claim_id)?.high_impact) {
      addError(errors, `${challenge.challenge_id} must challenge a high-impact claim.`);
    }
    if (
      !Array.isArray(challenge.challenge_query_ids) ||
      challenge.challenge_query_ids.length === 0 ||
      !challenge.challenge_query_ids.every((id) => queryIds.has(id))
    ) {
      addError(errors, `${challenge.challenge_id} lacks actual traceable official search queries.`);
    }
    if (challenge.challenge_search_status !== "COMPLETED_WITH_TRACEABLE_OFFICIAL_QUERY_EVIDENCE") {
      addError(errors, `${challenge.challenge_id} has no truthful completion status.`);
    }
    if (!hasNonemptyString(challenge.completion_evidence)) {
      addError(errors, `${challenge.challenge_id} lacks completion evidence.`);
    }
    if (challenge.agent_agreement_is_evidence !== false) {
      addError(errors, `${challenge.challenge_id} must not treat agent agreement as evidence.`);
    }
  }
}

function validateScenariosAndRetrieval(errors, datasets, canonicalIds, claimById) {
  const measurementScenarios = datasets["held_out_measurement_scenarios.jsonl"].rows;
  const attributionScenarios = datasets["attribution_scenarios.jsonl"].rows;
  const allScenarios = [...measurementScenarios, ...attributionScenarios];
  if (measurementScenarios.length < 15) {
    addError(errors, "A0 needs at least 15 held-out measurement scenarios.");
  }
  if (attributionScenarios.length < 10) {
    addError(errors, "A0 needs at least 10 attribution scenarios.");
  }
  const labels = new Set();
  for (const item of allScenarios) {
    ensureRequiredFields(errors, item, item.scenario_id ?? "scenario", [
      "prompt",
      "required_canonical_ids",
      "correct_response",
      "required_response_labels",
      "status",
    ]);
    if (item.status !== "HELD_OUT_NOT_EXECUTED") {
      addError(errors, `${item.scenario_id} must remain held out and unexecuted.`);
    }
    if (
      !Array.isArray(item.required_canonical_ids) ||
      !item.required_canonical_ids.every((id) => canonicalIds.has(id))
    ) {
      addError(errors, `${item.scenario_id} references missing canonical IDs.`);
    }
    for (const label of item.required_response_labels ?? []) labels.add(label);
  }
  for (const requiredLabel of [
    "INSUFFICIENT_INFORMATION",
    "DO_NOT_COMPARE_THESE_METRICS_DIRECTLY",
    "FIX_TRACKING_BEFORE_LAUNCH",
    "DO_NOT_SEND_THIS_DATA",
    "DO_NOT_INFER_PROFITABILITY",
    "USE_A_CONTROLLED_EXPERIMENT",
  ]) {
    if (!labels.has(requiredLabel))
      addError(errors, `Held-out scenarios omit safe response ${requiredLabel}.`);
  }

  const retrievalTests = datasets["retrieval_tests.jsonl"].rows;
  if (retrievalTests.length < 8) addError(errors, "A0 needs at least eight retrieval tests.");
  const retrievalText = retrievalTests
    .map((item) => item.query)
    .join(" ")
    .toLowerCase();
  for (const requiredConcept of [
    "clicks and landing-page",
    "browser and server",
    "incrementality",
    "hashed crm",
  ]) {
    if (!retrievalText.includes(requiredConcept)) {
      addError(errors, `Retrieval tests omit required topic: ${requiredConcept}.`);
    }
  }
  for (const test of retrievalTests) {
    ensureRequiredFields(errors, test, test.retrieval_test_id ?? "retrieval test", [
      "query",
      "expected_canonical_ids",
      "expected_response_labels",
      "must_not_state",
    ]);
    if (
      !Array.isArray(test.expected_canonical_ids) ||
      !test.expected_canonical_ids.every((id) => canonicalIds.has(id) || claimById.has(id))
    ) {
      addError(errors, `${test.retrieval_test_id} references missing retrieval IDs.`);
    }
  }
}

async function parseManifest(directory, errors) {
  try {
    const content = await readFile(path.join(directory, "subpack_manifest.json"), "utf8");
    return { content, value: JSON.parse(content) };
  } catch {
    addError(errors, "subpack_manifest.json is missing or invalid JSON.");
    return { content: "", value: {} };
  }
}

function validateManifest(errors, manifest, datasets) {
  if (manifest.candidate_version !== "0.2.0-candidate.1") {
    addError(errors, "Manifest has the wrong candidate version.");
  }
  if (manifest.subpack !== "A0") addError(errors, "Manifest has the wrong subpack.");
  if (manifest.release_state !== "CANDIDATE" || manifest.implementation_state !== "IN_PROGRESS") {
    addError(errors, "Manifest must remain CANDIDATE/IN_PROGRESS.");
  }
  const entries = manifest.canonical_artifacts;
  if (!Array.isArray(entries) || entries.length !== canonicalArtifactFiles.length) {
    addError(errors, "Manifest must hash every canonical artifact exactly once.");
    return;
  }
  for (const [index, entry] of entries.entries()) {
    const expectedFile = canonicalArtifactFiles[index];
    const dataset = datasets[expectedFile];
    if (entry?.file !== expectedFile) {
      addError(errors, "Manifest canonical artifact order or names have drifted.");
      continue;
    }
    if (entry.sha256 !== sha256(dataset.content) || entry.records !== dataset.rows.length) {
      addError(errors, `Manifest drift for ${expectedFile}.`);
    }
  }
  const expectedContentHash = sha256(
    entries.map((entry) => `${entry.file}:${entry.sha256}`).join("\n"),
  );
  if (manifest.content_hash !== expectedContentHash)
    addError(errors, "Manifest content hash has drifted.");
  if (
    !/subpack_manifest\.json.*self-reference cycle/i.test(
      manifest.manifest_boundary?.excluded ?? "",
    )
  ) {
    addError(errors, "Manifest boundary must explain its self-reference exclusion.");
  }
  if (!Array.isArray(manifest.blockers) || manifest.blockers.length === 0) {
    addError(errors, "Candidate manifest needs explicit release blockers.");
  }
  const expectedCounts = {
    sources: datasets["sources.jsonl"].rows.length,
    canonical_events: datasets["canonical_events.jsonl"].rows.length,
    conversion_transports: datasets["conversion_transports.jsonl"].rows.length,
    attribution_terms: datasets["attribution_terms.jsonl"].rows.length,
    privacy_controls: datasets["privacy_controls.jsonl"].rows.length,
    claims: datasets["claims.jsonl"].rows.length,
    evidence: datasets["evidence.jsonl"].rows.length,
    qualifications: datasets["qualifications.jsonl"].rows.length,
    challenge_records: datasets["challenge_records.jsonl"].rows.length,
    held_out_measurement_scenarios: datasets["held_out_measurement_scenarios.jsonl"].rows.length,
    attribution_scenarios: datasets["attribution_scenarios.jsonl"].rows.length,
    retrieval_tests: datasets["retrieval_tests.jsonl"].rows.length,
  };
  const manifestCounts = manifest.counts;
  if (!manifestCounts || typeof manifestCounts !== "object" || Array.isArray(manifestCounts)) {
    addError(errors, "Manifest counts must be an object covering every canonical dataset.");
    return;
  }
  for (const [countKey, expectedCount] of Object.entries(expectedCounts)) {
    if (manifestCounts[countKey] !== expectedCount) {
      addError(
        errors,
        `Manifest count ${countKey} does not match actual dataset (${String(manifestCounts[countKey])} !== ${expectedCount}).`,
      );
    }
  }
  for (const countKey of Object.keys(manifestCounts)) {
    if (!(countKey in expectedCounts)) {
      addError(errors, `Manifest count ${countKey} has no canonical dataset.`);
    }
  }
}

export async function validateLaneA(directory = defaultDirectory) {
  const errors = [];
  await validateDirectoryShape(directory, errors);
  const datasets = {};
  for (const fileName of canonicalArtifactFiles) {
    datasets[fileName] = await parseJsonl(directory, fileName, errors);
  }
  const queries = datasets["search_queries.jsonl"].rows;
  const queryIds = new Set(queries.map((item) => item.query_id));
  for (const query of queries) {
    if (
      !hasNonemptyString(query.query) ||
      query.completion_status !== "COMPLETED_OFFICIAL_RESULT_REVIEWED"
    ) {
      addError(errors, `${query.query_id} is not a completed, traceable official search query.`);
    }
  }
  const { sourceIds, sourceByVersion } = validateSourceRecords(
    errors,
    datasets["sources.jsonl"].rows,
    queryIds,
  );
  validateSearchQueryResults(errors, queries, sourceIds);
  const { canonicalIds } = validateCanonicalRecords(errors, datasets);
  const claimById = validateClaimsAndEvidence(errors, datasets, sourceByVersion);
  validateQualifications(errors, datasets, canonicalIds, claimById);
  validateChallenges(errors, datasets, claimById);
  validateScenariosAndRetrieval(errors, datasets, canonicalIds, claimById);
  const { value: manifest } = await parseManifest(directory, errors);
  validateManifest(errors, manifest, datasets);
  return {
    errors,
    counts: {
      sources: datasets["sources.jsonl"].rows.length,
      events: datasets["canonical_events.jsonl"].rows.length,
      transports: datasets["conversion_transports.jsonl"].rows.length,
      attributionTerms: datasets["attribution_terms.jsonl"].rows.length,
      privacyControls: datasets["privacy_controls.jsonl"].rows.length,
      claims: datasets["claims.jsonl"].rows.length,
      evidence: datasets["evidence.jsonl"].rows.length,
      qualifications: datasets["qualifications.jsonl"].rows.length,
      measurementScenarios: datasets["held_out_measurement_scenarios.jsonl"].rows.length,
      attributionScenarios: datasets["attribution_scenarios.jsonl"].rows.length,
      retrievalTests: datasets["retrieval_tests.jsonl"].rows.length,
    },
    manifestHash: manifest.content_hash ?? null,
  };
}

async function main() {
  const directory = path.resolve(process.cwd(), process.argv[2] ?? defaultDirectory);
  const result = await validateLaneA(directory);
  if (result.errors.length > 0) {
    console.error("Lane A validation failed:");
    for (const error of result.errors) console.error(`- ${error}`);
    process.exitCode = 1;
    return;
  }
  console.log("Lane A A0 validation passed.");
  console.log(
    `Counts: sources=${result.counts.sources}; events=${result.counts.events}; transports=${result.counts.transports}; attribution_terms=${result.counts.attributionTerms}; privacy_controls=${result.counts.privacyControls}; claims=${result.counts.claims}; evidence=${result.counts.evidence}; qualifications=${result.counts.qualifications}; measurement_scenarios=${result.counts.measurementScenarios}; attribution_scenarios=${result.counts.attributionScenarios}; retrieval_tests=${result.counts.retrievalTests}.`,
  );
  console.log(`Release: CANDIDATE/IN_PROGRESS; manifest_hash=${result.manifestHash}.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
