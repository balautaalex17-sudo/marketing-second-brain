import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  A4_LINKEDIN_COVERAGE_CONTRACT_COUNT,
  A4_LINKEDIN_COVERAGE_CONTRACT_SHA256,
  A4_LINKEDIN_COVERAGE_CONTRACT_VERSION,
  atomicCoverageDefinitions,
} from "../lib/marketing-core/lane-a/a4-linkedin-coverage-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defaultDirectory = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a4");
const canonicalArtifactFiles = [
  "search_queries.jsonl",
  "sources.jsonl",
  "cross_pack_references.jsonl",
  "platform_metric_mappings.jsonl",
  "coverage_matrix.jsonl",
  "lifecycle_records.jsonl",
  "claims.jsonl",
  "evidence.jsonl",
  "qualifications.jsonl",
  "challenge_records.jsonl",
  "held_out_scenarios.jsonl",
  "retrieval_tests.jsonl",
];
const idFields = {
  "search_queries.jsonl": "query_id",
  "sources.jsonl": "source_id",
  "cross_pack_references.jsonl": "reference_id",
  "platform_metric_mappings.jsonl": "mapping_id",
  "coverage_matrix.jsonl": "coverage_topic_id",
  "lifecycle_records.jsonl": "lifecycle_id",
  "claims.jsonl": "claim_id",
  "evidence.jsonl": "evidence_id",
  "qualifications.jsonl": "qualification_id",
  "challenge_records.jsonl": "challenge_id",
  "held_out_scenarios.jsonl": "scenario_id",
  "retrieval_tests.jsonl": "retrieval_test_id",
};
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
const a0Directory = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a0");
const accessedAt = "2026-08-22T00:00:00.000Z";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const hasString = (value) => typeof value === "string" && value.trim().length > 0;
const addError = (errors, message) => errors.push(message);

// These are semantic pins, not a generic URL allow-list. A same-platform
// source swap (for example, hierarchy -> budgets) must fail even when the
// host, rights flags, and platform label still look valid.
const expectedSourceSemantics = {
  "MC-A4-SRC-001": {
    title: "Account Structure and Hierarchy",
    canonicalUrl:
      "https://learn.microsoft.com/en-us/linkedin/marketing/usecases/foundations/hierarchy?view=li-lms-2026-07",
    locator: "Account Structure and Hierarchy",
  },
  "MC-A4-SRC-002": {
    title: "Campaign Objectives",
    canonicalUrl:
      "https://learn.microsoft.com/en-us/linkedin/marketing/integrations/ads/account-structure/campaign-objectives?view=li-lms-2026-07",
    locator: "Campaign Objectives",
  },
  "MC-A4-SRC-005": {
    title: "Conversions API",
    canonicalUrl:
      "https://learn.microsoft.com/en-us/linkedin/marketing/integrations/ads-reporting/conversions-api?view=li-lms-2026-07",
    locator: "conversionHappenedAt",
  },
  "MC-A4-SRC-007": {
    title: "Reporting",
    canonicalUrl:
      "https://learn.microsoft.com/en-us/linkedin/marketing/integrations/ads-reporting/ads-reporting?view=li-lms-2026-07",
    locator: "Attributed Revenue Metrics Finder",
  },
  "MC-A4-SRC-009": {
    title: "Targeting options for LinkedIn Ads",
    canonicalUrl:
      "https://www.linkedin.com/help/linkedin/answer/a424655/targeting-options-and-best-practices-for-linkedin-advertisements?lang=en",
    locator: "Targeting options for LinkedIn Ads",
  },
  "MC-A4-SRC-010": {
    title: "LinkedIn Marketing API Versioning",
    canonicalUrl:
      "https://learn.microsoft.com/en-us/linkedin/marketing/versioning?view=li-lms-2026-07",
    locator: "How your API client should use versioning",
  },
  "MC-A4-SRC-012": {
    title: "Authenticating with OAuth 2.0 Overview",
    canonicalUrl: "https://learn.microsoft.com/en-us/linkedin/shared/authentication/authentication",
    locator: "Member Authorization (3-legged OAuth Flow)",
  },
  "MC-A4-SRC-013": {
    title: "Campaign Formats",
    canonicalUrl:
      "https://learn.microsoft.com/en-us/linkedin/marketing/integrations/ads/campaign-formats?view=li-lms-2026-07",
    locator: "campaign.format",
  },
  "MC-A4-SRC-014": {
    title: "Conversions - Overview",
    canonicalUrl:
      "https://learn.microsoft.com/en-us/linkedin/marketing/conversions/conversions-overview?view=li-lms-2026-07",
    locator: "online, offline, or custom touch points",
  },
  "MC-A4-SRC-015": {
    title: "Rate Limiting",
    canonicalUrl:
      "https://learn.microsoft.com/en-us/linkedin/shared/api-guide/concepts/rate-limits",
    locator: "Developer Portal endpoint quota lookup",
  },
  "MC-A4-SRC-016": {
    title: "Organization Share Statistics",
    canonicalUrl:
      "https://learn.microsoft.com/en-us/linkedin/marketing/community-management/organizations/share-statistics?view=li-lms-2026-07",
    locator: "organic statistics only",
  },
  "MC-A4-SRC-017": {
    title: "Metrics Available",
    canonicalUrl:
      "https://learn.microsoft.com/en-us/linkedin/marketing/integrations/ads-reporting/ads-reporting-schema?view=li-lms-2026-07",
    locator: "row: impressions | long",
  },
};

async function parseJsonl(directory, fileName, errors) {
  let content = "";
  try {
    content = await readFile(path.join(directory, fileName), "utf8");
  } catch {
    addError(errors, `${fileName} is required.`);
    return { content, rows: [] };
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
    if (!hasString(row[idField]))
      addError(errors, `${fileName} has a record without stable ${idField}.`);
    else if (ids.has(row[idField])) addError(errors, `${fileName} duplicates ${row[idField]}.`);
    else ids.add(row[idField]);
  }
  return { content, rows };
}

async function readA0(errors) {
  const read = async (fileName) => {
    try {
      return (await readFile(path.join(a0Directory, fileName), "utf8"))
        .split(/\r?\n/)
        .filter(Boolean)
        .map((line) => JSON.parse(line));
    } catch {
      addError(errors, `A0 ${fileName} cannot be read for cross-pack validation.`);
      return [];
    }
  };
  return {
    events: new Set((await read("canonical_events.jsonl")).map((row) => row.canonical_event_id)),
    attributions: new Set((await read("attribution_terms.jsonl")).map((row) => row.attribution_id)),
  };
}

async function validateShape(directory, errors) {
  try {
    const entries = await readdir(directory, { withFileTypes: true });
    const expected = new Set(["subpack_manifest.json", ...canonicalArtifactFiles]);
    for (const entry of entries)
      if (!entry.isFile() || !expected.has(entry.name))
        addError(errors, `A4 directory contains unexpected entry ${entry.name}.`);
    for (const fileName of expected)
      if (!entries.some((entry) => entry.isFile() && entry.name === fileName))
        addError(errors, `A4 directory omits expected file ${fileName}.`);
  } catch {
    addError(errors, `A4 directory cannot be read: ${directory}`);
  }
}

function requiredFields(errors, row, id, fields) {
  for (const field of fields)
    if (!(field in row)) addError(errors, `${id} is missing required field ${field}.`);
}

function validateOwnership(errors, datasets) {
  for (const fileName of canonicalArtifactFiles)
    for (const row of datasets[fileName].rows) {
      const id = row[idFields[fileName]] ?? fileName;
      if (hasString(row[idFields[fileName]]) && !row[idFields[fileName]].startsWith("MC-A4-"))
        addError(errors, `${id} has an ID outside the A4 namespace.`);
      if (row.subpack !== "A4")
        addError(errors, `${id} belongs to ${row.subpack ?? "no subpack"}, not A4.`);
    }
}

function validateQueries(errors, rows) {
  const queryIds = new Set();
  for (const row of rows) {
    const id = row.query_id ?? "query";
    requiredFields(errors, row, id, [
      "subpack",
      "query",
      "purpose",
      "source_constraint",
      "executed_at",
      "result_source_ids",
      "completion_status",
    ]);
    queryIds.add(row.query_id);
    if (row.subpack !== "A4") addError(errors, `${id} has wrong subpack.`);
    if (row.source_constraint !== "FIRST_PARTY_LINKEDIN_DOCUMENTATION_ONLY")
      addError(errors, `${id} has an unconstrained source query.`);
    if (
      !hasString(row.query) ||
      !hasString(row.purpose) ||
      !Array.isArray(row.result_source_ids) ||
      !row.result_source_ids.length
    )
      addError(errors, `${id} is not a traceable source-constrained query.`);
    if (
      row.executed_at !== accessedAt ||
      row.completion_status !== "COMPLETED_OFFICIAL_RESULT_REVIEWED"
    )
      addError(errors, `${id} has an invalid completed-query snapshot.`);
  }
  return queryIds;
}

function validateSources(errors, rows, queryIds) {
  if (rows.length < 12 || rows.length > 20)
    addError(errors, `A4 needs 12 to 20 official sources, found ${rows.length}.`);
  const sourceById = new Map();
  const versions = new Set();
  for (const row of rows) {
    const id = row.source_id ?? "source";
    requiredFields(errors, row, id, [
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
      "effective_date",
      "api_or_product_version",
      "access_authentication_status",
      "exact_locator",
      "procedural_evidence_scope",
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
    ]);
    sourceById.set(row.source_id, row);
    if (row.subpack !== "A4") addError(errors, `${id} has wrong subpack.`);
    if (!hasString(row.source_version_id) || versions.has(row.source_version_id))
      addError(errors, `${id} has a missing or non-unique source version ID.`);
    versions.add(row.source_version_id);
    if (
      !hasString(row.exact_locator) ||
      !/Heading:|sections?:|objects?:|clauses?:/i.test(row.exact_locator)
    )
      addError(errors, `${id} lacks an exact heading, API object, or policy-clause locator.`);
    if (
      row.procedural_evidence_scope !==
      "SPECIFIC_GUIDE_OR_REFERENCE_WITH_EXACT_HEADING_API_OBJECT_OR_POLICY_CLAUSE"
    )
      addError(errors, `${id} uses an insufficient evidence scope.`);
    if (!hasString(row.api_or_product_version) || /UNKNOWN/i.test(row.api_or_product_version))
      addError(errors, `${id} lacks a specific product/API version status.`);
    if (
      !hasString(row.access_authentication_status) ||
      /UNKNOWN/i.test(row.access_authentication_status)
    )
      addError(errors, `${id} lacks an access/authentication status.`);
    if (row.accessed_at !== accessedAt) addError(errors, `${id} has an invalid access snapshot.`);
    if (row.rights_status !== "REFERENCE_ONLY") addError(errors, `${id} must be REFERENCE_ONLY.`);
    for (const [permission, expected] of Object.entries(expectedPermissions))
      if (row.permissions?.[permission] !== expected)
        addError(errors, `${id} has non-reference-only permission ${permission}.`);
    if (row.vendor_sourced !== true) addError(errors, `${id} must be labelled vendor_sourced.`);
    if (
      !Array.isArray(row.discovery_query_ids) ||
      row.discovery_query_ids.length < 1 ||
      !row.discovery_query_ids.every((queryId) => queryIds.has(queryId))
    )
      addError(errors, `${id} lacks a valid discovery-query reference.`);
    try {
      const host = new URL(row.canonical_url).hostname;
      if (!["learn.microsoft.com", "www.linkedin.com", "linkedin.com"].includes(host))
        addError(errors, `${id} is not on an allowed official LinkedIn host.`);
    } catch {
      addError(errors, `${id} has an invalid official canonical URL.`);
    }
    const semantic = expectedSourceSemantics[id];
    if (semantic) {
      if (row.title !== semantic.title || row.canonical_url !== semantic.canonicalUrl)
        addError(errors, `${id} violates semantic source pin (title or canonical URL).`);
      if (!hasString(row.exact_locator) || !row.exact_locator.includes(semantic.locator))
        addError(errors, `${id} violates semantic source pin (stale title/locator).`);
      if (semantic.canonicalUrl.includes("view=li-lms-2026-07")) {
        if (!row.canonical_url.includes("view=li-lms-2026-07"))
          addError(
            errors,
            `${id} has API version drift from the pinned 202607 documentation view.`,
          );
        if (!String(row.api_or_product_version).includes("DOC_VIEW_202607"))
          addError(errors, `${id} lacks the pinned 202607 documentation-view classification.`);
      }
    }
  }
  return sourceById;
}

function validateCrossPack(errors, rows, a0) {
  const seen = new Set();
  for (const row of rows) {
    const id = row.reference_id ?? "cross-pack reference";
    requiredFields(errors, row, id, [
      "subpack",
      "referenced_subpack",
      "referenced_file",
      "referenced_id",
      "referenced_version_id",
      "reference_kind",
      "use",
    ]);
    if (row.subpack !== "A4" || row.referenced_subpack !== "A0")
      addError(errors, `${id} has an invalid cross-pack scope.`);
    const isEvent = row.reference_kind === "STABLE_CANONICAL_EVENT_ID";
    const isAttribution = row.reference_kind === "STABLE_CANONICAL_ATTRIBUTION_ID";
    const valid = isEvent
      ? row.referenced_file === "canonical_events.jsonl" &&
        row.referenced_version_id === null &&
        a0.events.has(row.referenced_id)
      : isAttribution
        ? row.referenced_file === "attribution_terms.jsonl" &&
          row.referenced_version_id === null &&
          a0.attributions.has(row.referenced_id)
        : false;
    if (!valid) addError(errors, `${id} references a missing or malformed A0 canonical record.`);
    seen.add(row.referenced_id);
  }
  for (const required of [
    "MC-A0-EVT-CLICK",
    "MC-A0-EVT-LANDING_PAGE_VISIT",
    "MC-A0-EVT-LEAD",
    "MC-A0-EVT-QUALIFIED_LEAD",
    "MC-A0-EVT-PURCHASE",
    "MC-A0-EVT-OFFLINE_CONVERSION",
    "MC-A0-ATT-PLATFORM_REPORTING",
    "MC-A0-ATT-ATTRIBUTION_WINDOW",
    "MC-A0-ATT-INCREMENTALITY",
    "MC-A0-ATT-DOUBLE_COUNTING",
  ])
    if (!seen.has(required))
      addError(errors, `A4 must reference accepted A0 canonical ID ${required}.`);
}

function validateClaimsEvidenceQualifications(errors, datasets, sourceById) {
  const claims = datasets["claims.jsonl"].rows;
  const evidence = datasets["evidence.jsonl"].rows;
  const qualifications = datasets["qualifications.jsonl"].rows;
  if (claims.length < 15 || claims.length > 25)
    addError(errors, `A4 needs 15 to 25 claims, found ${claims.length}.`);
  const claimById = new Map(claims.map((row) => [row.claim_id, row]));
  const evidenceById = new Map(evidence.map((row) => [row.evidence_id, row]));
  const additionalEvidencePins = {
    "MC-A4-EVD-025": {
      claimId: "MC-A4-CLM-008",
      sourceId: "MC-A4-SRC-005",
      locator: "conversionHappenedAt",
    },
    "MC-A4-EVD-026": {
      claimId: "MC-A4-CLM-010",
      sourceId: "MC-A4-SRC-005",
      locator: "post-click window",
    },
  };
  // EVD-026 is deliberately a narrowly scoped cross-platform evidence link:
  // Reporting owns the claim, while CAPI owns the exact post-click validation
  // rule. All other evidence remains platform-equal by default.
  const crossPlatformEvidence = new Set(["MC-A4-EVD-026"]);
  for (const claim of claims) {
    const id = claim.claim_id ?? "claim";
    requiredFields(errors, claim, id, [
      "subpack",
      "platform",
      "statement",
      "claim_type",
      "memory_state",
      "evidence_grade",
      "vendor_sourced",
      "conditions",
      "exceptions",
      "limitations",
      "supporting_evidence_ids",
      "review_status",
      "high_impact",
    ]);
    if (claim.subpack !== "A4") addError(errors, `${id} has wrong subpack.`);
    if (claim.review_status === "APPROVED") addError(errors, `${id} must not be APPROVED.`);
    if (claim.vendor_sourced !== true) addError(errors, `${id} must be labelled vendor_sourced.`);
    if (
      claim.evidence_grade !== "OFFICIAL_SOURCE_SUPPORTED" ||
      !Array.isArray(claim.supporting_evidence_ids) ||
      claim.supporting_evidence_ids.length < 1
    )
      addError(errors, `${id} must have at least one official source-supporting evidence link.`);
    if (!Array.isArray(claim.conditions) || !claim.conditions.length)
      addError(errors, `${id} lacks required conditions.`);
    if (!Array.isArray(claim.exceptions) || !claim.exceptions.length)
      addError(errors, `${id} lacks required exceptions.`);
    if (!Array.isArray(claim.limitations) || !claim.limitations.length)
      addError(errors, `${id} lacks a qualification or limitation.`);
    if (/guarantee|always works|profitable/i.test(claim.statement))
      addError(errors, `${id} exceeds a mechanics/policy truth boundary.`);
    if (
      /^(ATTRIBUTION_REPORTING|REPORTING_API_LIMITS)$/.test(claim.claim_type) &&
      !/incremental/i.test(claim.limitations.join(" "))
    )
      addError(errors, `${id} must preserve attribution versus incrementality.`);
  }
  const tupleOwners = new Map();
  for (const item of evidence) {
    const id = item.evidence_id ?? "evidence";
    requiredFields(errors, item, id, [
      "subpack",
      "claim_id",
      "source_id",
      "source_version_id",
      "source_origin_subpack",
      "relationship",
      "exact_locator",
      "rights_check_passed",
    ]);
    const claim = claimById.get(item.claim_id);
    const source = sourceById.get(item.source_id);
    if (!claim) addError(errors, `${id} references a missing claim.`);
    if (claim && !claim.supporting_evidence_ids?.includes(id))
      addError(errors, `${id} is not reciprocally declared by ${item.claim_id}.`);
    if (!hasString(item.exact_locator)) addError(errors, `${id} lacks an exact locator.`);
    if (item.relationship !== "SUPPORTS" || item.rights_check_passed !== true)
      addError(errors, `${id} fails its source-support or rights boundary.`);
    const additionalPin = additionalEvidencePins[id];
    const locatorMatches =
      source?.exact_locator === item.exact_locator ||
      (additionalPin &&
        source?.source_id === additionalPin.sourceId &&
        String(item.exact_locator).includes(additionalPin.locator));
    if (
      item.subpack !== "A4" ||
      item.source_origin_subpack !== "A4" ||
      !source ||
      source.source_version_id !== item.source_version_id ||
      !locatorMatches
    )
      addError(errors, `${id} has an invalid source/version/locator reference.`);
    if (source && claim && source.platform !== claim.platform && !crossPlatformEvidence.has(id))
      addError(
        errors,
        `${id} crosses source platform ${source.platform} with claim platform ${claim.platform}.`,
      );
    if (additionalPin) {
      if (
        item.claim_id !== additionalPin.claimId ||
        item.source_id !== additionalPin.sourceId ||
        !String(item.exact_locator).includes(additionalPin.locator)
      )
        addError(errors, `${id} violates its exact additional-evidence semantic pin.`);
    }
    const tuple = `${claim?.statement ?? ""}\u0000${item.source_version_id ?? ""}\u0000${item.exact_locator ?? ""}`;
    if (tupleOwners.has(tuple))
      addError(
        errors,
        `${id} duplicates ${tupleOwners.get(tuple)}'s claim statement/source-version/exact-locator tuple.`,
      );
    else tupleOwners.set(tuple, id);
  }
  for (const claim of claims)
    for (const evidenceId of claim.supporting_evidence_ids ?? [])
      if (evidenceById.get(evidenceId)?.claim_id !== claim.claim_id)
        addError(
          errors,
          `${claim.claim_id} has a cross-wired supporting evidence link ${evidenceId}.`,
        );
  const qCount = new Map();
  for (const qualification of qualifications) {
    const id = qualification.qualification_id ?? "qualification";
    requiredFields(errors, qualification, id, [
      "subpack",
      "claim_id",
      "qualification_type",
      "statement",
      "supporting_evidence_ids",
      "review_status",
    ]);
    const claim = claimById.get(qualification.claim_id);
    if (!claim) addError(errors, `${id} references a missing claim.`);
    else qCount.set(qualification.claim_id, (qCount.get(qualification.claim_id) ?? 0) + 1);
    if (qualification.subpack !== "A4")
      addError(errors, `${id} belongs to ${qualification.subpack ?? "no subpack"}, not A4.`);
    if (
      !Array.isArray(qualification.supporting_evidence_ids) ||
      qualification.supporting_evidence_ids.length !== 1 ||
      !qualification.supporting_evidence_ids.every((evidenceId) => evidenceById.has(evidenceId))
    )
      addError(errors, `${id} has no source-linked evidence.`);
    if (
      claim &&
      (qualification.supporting_evidence_ids?.some(
        (evidenceId) => evidenceById.get(evidenceId)?.claim_id !== claim.claim_id,
      ) ||
        !claim.limitations.includes(qualification.statement))
    )
      addError(errors, `${id} has evidence or limitation from a different claim.`);
    if (qualification.review_status === "APPROVED") addError(errors, `${id} must not be APPROVED.`);
  }
  for (const claim of claims)
    if (qCount.get(claim.claim_id) !== 1)
      addError(errors, `${claim.claim_id} must have exactly one linked qualification.`);
  return claimById;
}

function validateCoverage(errors, datasets, sourceById, claimById) {
  const rows = datasets["coverage_matrix.jsonl"].rows;
  const byId = new Map(rows.map((row) => [row.coverage_topic_id, row]));
  if (rows.length !== atomicCoverageDefinitions.length)
    addError(
      errors,
      "A4 coverage matrix must enumerate every mandatory atomic topic exactly once.",
    );
  for (const [
    suffix,
    topic,
    platform,
    sourceSuffix,
    atomicRequirement,
  ] of atomicCoverageDefinitions) {
    const id = `MC-A4-COV-${topic}`;
    const row = byId.get(id);
    if (!row) {
      addError(errors, `A4 mandatory atomic coverage topic ${id} is missing.`);
      continue;
    }
    if (row.status !== "COVERED") addError(errors, `${id} is not COVERED.`);
    if (
      row.subpack !== "A4" ||
      row.claim_id !== `MC-A4-CLM-${suffix}` ||
      row.evidence_id !== `MC-A4-EVD-${suffix}` ||
      row.source_id !== `MC-A4-SRC-${sourceSuffix}` ||
      row.area !== platform ||
      row.atomic_requirement !== atomicRequirement
    )
      addError(errors, `${id} must retain its fixed atomic claim/evidence/source taxonomy chain.`);
    if (!claimById.has(row.claim_id) || !sourceById.has(row.source_id))
      addError(errors, `${id} has an invalid atomic reference.`);
    if (row.review_status === "APPROVED") addError(errors, `${id} must not be APPROVED.`);
  }
}

function validateMappings(errors, rows, claimById, evidenceById, a0) {
  const semanticPins = {
    "MC-A4-MAP-001": {
      claimId: "MC-A4-CLM-023",
      platform: "LinkedIn Reporting API",
      claimType: "REPORTING_IMPRESSIONS_METRIC",
      sourceId: "MC-A4-SRC-017",
      evidenceId: "MC-A4-EVD-023",
      statement: /Metrics Available schema defines impressions/i,
      locator: "impressions | long",
    },
    "MC-A4-MAP-002": {
      claimId: "MC-A4-CLM-024",
      platform: "LinkedIn Reporting API",
      claimType: "REPORTING_CLICKS_METRIC",
      sourceId: "MC-A4-SRC-017",
      evidenceId: "MC-A4-EVD-024",
      statement: /Metrics Available schema defines clicks/i,
      locator: "clicks | long",
    },
    "MC-A4-MAP-003": { claimId: "MC-A4-CLM-006", platform: "LinkedIn Insight Tag" },
    "MC-A4-MAP-004": { claimId: "MC-A4-CLM-009", platform: "LinkedIn Lead Gen Forms" },
    "MC-A4-MAP-005": { claimId: "MC-A4-CLM-010", platform: "LinkedIn Reporting API" },
    "MC-A4-MAP-006": { claimId: "MC-A4-CLM-008", platform: "LinkedIn Conversions API" },
    "MC-A4-MAP-007": { claimId: "MC-A4-CLM-010", platform: "LinkedIn Reporting API" },
    "MC-A4-MAP-008": { claimId: "MC-A4-CLM-010", platform: "LinkedIn Reporting API" },
  };
  for (const row of rows) {
    const id = row.mapping_id ?? "mapping";
    requiredFields(errors, row, id, [
      "subpack",
      "platform",
      "platform_metric",
      "target_kind",
      "canonical_event_id",
      "canonical_attribution_id",
      "related_claim_id",
      "mapping_status",
      "mapping_rule",
      "non_equivalent_to",
      "metric_definition_status",
      "review_status",
    ]);
    if (row.subpack !== "A4") addError(errors, `${id} has wrong subpack.`);
    if (!claimById.has(row.related_claim_id)) addError(errors, `${id} references a missing claim.`);
    const relatedClaim = claimById.get(row.related_claim_id);
    if (relatedClaim && relatedClaim.platform !== row.platform)
      addError(errors, `${id} violates platform equality with its related claim.`);
    const semanticPin = semanticPins[id];
    if (
      semanticPin &&
      (row.related_claim_id !== semanticPin.claimId || row.platform !== semanticPin.platform)
    )
      addError(errors, `${id} violates semantic mapping pin or platform equality.`);
    if (semanticPin && relatedClaim && semanticPin.claimType) {
      const linkedEvidence = evidenceById.get(semanticPin.evidenceId);
      if (
        relatedClaim.claim_type !== semanticPin.claimType ||
        relatedClaim.source_id !== semanticPin.sourceId ||
        !semanticPin.statement.test(relatedClaim.statement ?? "") ||
        !linkedEvidence ||
        linkedEvidence.claim_id !== semanticPin.claimId ||
        linkedEvidence.source_id !== semanticPin.sourceId ||
        !String(linkedEvidence.exact_locator).includes(semanticPin.locator)
      )
        addError(errors, `${id} violates claim type/statement/source/locator semantic pin.`);
    }
    if (
      !Array.isArray(row.non_equivalent_to) ||
      !row.non_equivalent_to.every((value) => a0.events.has(value) || a0.attributions.has(value))
    )
      addError(errors, `${id} has invalid A0 non-equivalence references.`);
    if (
      row.target_kind === "NONE" &&
      (row.canonical_event_id !== null || row.canonical_attribution_id !== null)
    )
      addError(errors, `${id} must not assign a target while mapping is unresolved.`);
    if (
      row.target_kind === "CANONICAL_EVENT" &&
      (!a0.events.has(row.canonical_event_id) || row.canonical_attribution_id !== null)
    )
      addError(errors, `${id} has an invalid canonical-event target.`);
    if (
      row.target_kind === "CANONICAL_ATTRIBUTION" &&
      (row.canonical_event_id !== null || !a0.attributions.has(row.canonical_attribution_id))
    )
      addError(errors, `${id} has an invalid canonical-attribution target.`);
    if (
      row.mapping_status === "REQUIRES_CONFIGURED_BUSINESS_EVENT_MAPPING" &&
      row.target_kind !== "NONE"
    )
      addError(errors, `${id} must preserve unresolved configured-event status.`);
    if (
      row.mapping_id === "MC-A4-MAP-003" &&
      (row.target_kind !== "NONE" ||
        !row.non_equivalent_to.includes("MC-A0-EVT-LANDING_PAGE_VISIT"))
    )
      addError(errors, "A4 must not merge a generic website signal into a visit.");
    if (
      row.mapping_id === "MC-A4-MAP-004" &&
      !row.non_equivalent_to.includes("MC-A0-EVT-QUALIFIED_LEAD")
    )
      addError(errors, "A4 must preserve generic lead versus qualified lead.");
    if (
      row.mapping_id === "MC-A4-MAP-005" &&
      (row.target_kind !== "NONE" || !row.non_equivalent_to.includes("MC-A0-EVT-PURCHASE"))
    )
      addError(errors, "A4 must not merge generic conversion value into purchase.");
    if (
      (row.mapping_id === "MC-A4-MAP-007" || row.mapping_id === "MC-A4-MAP-008") &&
      (row.canonical_attribution_id === null ||
        row.non_equivalent_to.includes("MC-A0-ATT-INCREMENTALITY") === false)
    )
      addError(errors, "A4 must preserve platform attribution versus incrementality.");
  }
}

function validateLifecycle(errors, rows, sourceById) {
  const semanticPins = {
    "MC-A4-LCY-001": {
      sourceId: "MC-A4-SRC-010",
      product: "LinkedIn Marketing and Reporting APIs",
    },
    "MC-A4-LCY-002": {
      sourceId: "MC-A4-SRC-012",
      product: "LinkedIn Authentication and OAuth Access",
    },
  };
  for (const row of rows) {
    const id = row.lifecycle_id ?? "lifecycle";
    requiredFields(errors, row, id, [
      "subpack",
      "product",
      "version_or_policy",
      "status",
      "effective_or_sunset_date",
      "source_id",
      "source_version_id",
      "superseded_by_lifecycle_id",
      "notes",
    ]);
    const source = sourceById.get(row.source_id);
    if (row.subpack !== "A4" || !source || source.source_version_id !== row.source_version_id)
      addError(errors, `${id} has an invalid source/version reference.`);
    if (row.status === "SUPERSEDED" && !row.superseded_by_lifecycle_id)
      addError(errors, `${id} superseded record lacks successor.`);
    const semanticPin = semanticPins[id];
    if (
      semanticPin &&
      (row.source_id !== semanticPin.sourceId || row.product !== semanticPin.product)
    )
      addError(errors, `${id} violates lifecycle source/product semantic pin.`);
  }
}

function validateEvaluation(errors, datasets, claimById) {
  const queryIds = new Set(datasets["search_queries.jsonl"].rows.map((row) => row.query_id));
  for (const challenge of datasets["challenge_records.jsonl"].rows) {
    requiredFields(errors, challenge, challenge.challenge_id ?? "challenge", [
      "subpack",
      "claim_id",
      "challenge_query_ids",
      "challenge_search_status",
      "completion_evidence",
      "evidence_basis",
      "agent_agreement_is_evidence",
      "completion_date",
    ]);
    if (
      challenge.subpack !== "A4" ||
      !claimById.has(challenge.claim_id) ||
      !challenge.challenge_query_ids?.every((id) => queryIds.has(id))
    )
      addError(errors, `${challenge.challenge_id} has invalid claim or query references.`);
    if (
      challenge.challenge_search_status !== "COMPLETED_WITH_TRACEABLE_OFFICIAL_QUERY_EVIDENCE" ||
      challenge.agent_agreement_is_evidence !== false
    )
      addError(errors, `${challenge.challenge_id} is not a completed traceable challenge record.`);
    if (
      !/Official query .* reviewed against .* exact locator /i.test(
        challenge.completion_evidence ?? "",
      )
    )
      addError(errors, `${challenge.challenge_id} lacks source-specific completion evidence.`);
  }
  for (const claim of claimById.values())
    if (
      claim.high_impact &&
      !datasets["challenge_records.jsonl"].rows.some((row) => row.claim_id === claim.claim_id)
    )
      addError(errors, `${claim.claim_id} lacks a completed high-impact challenge record.`);
  const scenarios = datasets["held_out_scenarios.jsonl"].rows;
  if (scenarios.length !== 8)
    addError(errors, `A4 needs exactly 8 held-out scenarios, found ${scenarios.length}.`);
  for (const scenario of scenarios)
    if (
      scenario.subpack !== "A4" ||
      scenario.status !== "HELD_OUT_NOT_EXECUTED" ||
      !scenario.required_claim_ids?.every((id) => claimById.has(id)) ||
      !scenario.required_response_labels?.some((label) =>
        /DO_NOT|CHECK|REQUIRE|USE_|KEEP_/i.test(label),
      )
    )
      addError(errors, `${scenario.scenario_id} lacks held-out safe-response coverage.`);
  const tests = datasets["retrieval_tests.jsonl"].rows;
  if (tests.length !== 4)
    addError(errors, `A4 needs exactly 4 retrieval specifications, found ${tests.length}.`);
  for (const test of tests) {
    requiredFields(errors, test, test.retrieval_test_id ?? "retrieval test", [
      "subpack",
      "query",
      "expected_record_ids",
      "expected_response_labels",
      "must_not_state",
      "offline_status",
      "live_execution_status",
    ]);
    if (
      test.subpack !== "A4" ||
      !test.expected_record_ids?.every((id) => claimById.has(id)) ||
      test.offline_status !== "VALIDATED_BY_DETERMINISTIC_BUNDLE_VALIDATOR" ||
      test.live_execution_status !== "NOT_EXECUTED_EMPTY_DATABASE_AND_NO_AUTHORIZED_IMPORT"
    )
      addError(
        errors,
        `${test.retrieval_test_id} has invalid retrieval references or execution state.`,
      );
    if (
      !test.expected_response_labels?.some((label) =>
        /DO_NOT|CHECK|REQUIRE|USE_|KEEP_/i.test(label),
      )
    )
      addError(errors, `${test.retrieval_test_id} lacks a safe response label.`);
  }
}

async function validateManifest(errors, directory, datasets) {
  let manifest;
  try {
    manifest = JSON.parse(await readFile(path.join(directory, "subpack_manifest.json"), "utf8"));
  } catch {
    addError(errors, "subpack_manifest.json is missing or invalid JSON.");
    return null;
  }
  if (
    manifest.candidate_version !== "0.2.0-candidate.1" ||
    manifest.subpack !== "A4" ||
    manifest.release_state !== "CANDIDATE" ||
    manifest.implementation_state !== "IN_PROGRESS"
  )
    addError(errors, "A4 manifest must remain 0.2.0-candidate.1 / A4 / CANDIDATE / IN_PROGRESS.");
  if (manifest.generated_at !== accessedAt)
    addError(errors, "A4 manifest generated_at must remain the deterministic access snapshot.");
  if (
    manifest.coverage_contract?.version !== A4_LINKEDIN_COVERAGE_CONTRACT_VERSION ||
    manifest.coverage_contract?.topic_count !== A4_LINKEDIN_COVERAGE_CONTRACT_COUNT ||
    manifest.coverage_contract?.sha256 !== A4_LINKEDIN_COVERAGE_CONTRACT_SHA256
  )
    addError(errors, "A4 manifest must retain the pinned coverage contract version/count/hash.");
  if (
    manifest.qualified_unique_official_source_count !== 17 ||
    manifest.source_count_target !== "12_TO_20"
  )
    addError(
      errors,
      "A4 manifest must report 17 qualified official sources and the 12_TO_20 target.",
    );
  if (
    !Array.isArray(manifest.canonical_artifacts) ||
    manifest.canonical_artifacts.length !== canonicalArtifactFiles.length
  ) {
    addError(errors, "A4 manifest must hash every canonical JSONL artifact exactly once.");
    return manifest;
  }
  for (const [index, artifact] of manifest.canonical_artifacts.entries()) {
    const fileName = canonicalArtifactFiles[index];
    if (artifact?.file !== fileName)
      addError(errors, "A4 manifest canonical artifact order or names have drifted.");
    const dataset = datasets[fileName];
    if (artifact?.records !== dataset.rows.length || artifact?.sha256 !== sha256(dataset.content))
      addError(errors, `Manifest drift for ${fileName}.`);
  }
  const expectedHash = sha256(
    manifest.canonical_artifacts
      .map((artifact) => `${artifact.file}:${artifact.sha256}`)
      .join("\n"),
  );
  if (manifest.content_hash !== expectedHash)
    addError(errors, "A4 manifest content hash has drifted.");
  if (
    !/Canonical JSONL artifacts only/i.test(manifest.manifest_boundary?.included ?? "") ||
    !/self-reference cycle/i.test(manifest.manifest_boundary?.excluded ?? "")
  )
    addError(errors, "A4 manifest must explain its JSONL-only and self-reference boundary.");
  for (const fileName of canonicalArtifactFiles)
    if (manifest.counts?.[fileName.replace(/\.jsonl$/, "")] !== datasets[fileName].rows.length)
      addError(
        errors,
        `Manifest count ${fileName.replace(/\.jsonl$/, "")} does not match actual dataset.`,
      );
  return manifest;
}

export async function validateLaneAA4LinkedIn(directory = defaultDirectory) {
  const errors = [];
  await validateShape(directory, errors);
  const datasets = {};
  for (const fileName of canonicalArtifactFiles)
    datasets[fileName] = await parseJsonl(directory, fileName, errors);
  validateOwnership(errors, datasets);
  const queryIds = validateQueries(errors, datasets["search_queries.jsonl"].rows);
  const sourceById = validateSources(errors, datasets["sources.jsonl"].rows, queryIds);
  for (const query of datasets["search_queries.jsonl"].rows)
    for (const sourceId of query.result_source_ids ?? []) {
      if (!sourceById.has(sourceId))
        addError(errors, `${query.query_id} references an unknown A4 official result source.`);
      else if (!sourceById.get(sourceId).discovery_query_ids?.includes(query.query_id))
        addError(
          errors,
          `${query.query_id} and ${sourceId} do not have reciprocal discovery references.`,
        );
    }
  const a0 = await readA0(errors);
  validateCrossPack(errors, datasets["cross_pack_references.jsonl"].rows, a0);
  const claimById = validateClaimsEvidenceQualifications(errors, datasets, sourceById);
  const evidenceById = new Map(
    datasets["evidence.jsonl"].rows.map((row) => [row.evidence_id, row]),
  );
  validateCoverage(errors, datasets, sourceById, claimById);
  validateMappings(
    errors,
    datasets["platform_metric_mappings.jsonl"].rows,
    claimById,
    evidenceById,
    a0,
  );
  validateLifecycle(errors, datasets["lifecycle_records.jsonl"].rows, sourceById);
  validateEvaluation(errors, datasets, claimById);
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
  const result = await validateLaneAA4LinkedIn(directory);
  if (result.errors.length) {
    console.error("Lane A A4 LinkedIn validation failed:");
    for (const error of result.errors) console.error(`- ${error}`);
    process.exitCode = 1;
  } else {
    console.log("Lane A A4 LinkedIn validation passed.");
    console.log(
      `Counts: ${Object.entries(result.counts)
        .map(([key, value]) => `${key}=${value}`)
        .join("; ")}.`,
    );
    console.log(`Release: CANDIDATE/IN_PROGRESS; manifest_hash=${result.manifestHash}.`);
  }
}
