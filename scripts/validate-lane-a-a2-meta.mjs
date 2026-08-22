import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  A2_META_COVERAGE_CONTRACT_COUNT,
  A2_META_COVERAGE_CONTRACT_SHA256,
  A2_META_COVERAGE_CONTRACT_VERSION,
  A2_META_SOURCE_COUNT_EXCEPTION_REASON,
  A2_META_SOURCE_COUNT_TARGET,
  atomicCoverageDefinitions,
} from "../lib/marketing-core/lane-a/a2-meta-coverage-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defaultDirectory = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a2");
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
// URL/title/locator pins prevent a valid first-party URL from being reused for
// a different product claim. These snapshots are intentionally independent of
// the builder so semantic cross-wires fail validation instead of rebuilding.
const expectedSourceSemantics = new Map([
  [
    "MC-A2-SRC-001",
    [
      "Get Started",
      "https://developers.facebook.com/documentation/meta-pixel/get-started",
      "Get Started",
      "2026-06-30",
    ],
  ],
  [
    "MC-A2-SRC-002",
    [
      "Using the API",
      "https://developers.facebook.com/documentation/ads-commerce/conversions-api/using-the-api",
      "Using the API",
      "2026-07-17",
    ],
  ],
  [
    "MC-A2-SRC-003",
    [
      "Reference",
      "https://developers.facebook.com/documentation/meta-pixel/reference",
      "Reference",
      "2024-07-16",
    ],
  ],
  [
    "MC-A2-SRC-004",
    [
      "Create ad campaigns in Meta Ads Manager",
      "https://www.facebook.com/help/messenger-app/621956575422138/",
      "Create ad campaigns in Meta Ads Manager",
    ],
  ],
  [
    "MC-A2-SRC-005",
    [
      "Budgets, costs and schedules",
      "https://www.facebook.com/business/ads/pricing",
      "Budgets, costs and schedules",
    ],
  ],
  [
    "MC-A2-SRC-006",
    [
      "Meta Advantage+",
      "https://www.facebook.com/business/ads/meta-advantage-plus",
      "Meta Advantage+",
    ],
  ],
  [
    "MC-A2-SRC-007",
    [
      "Advantage+ audience",
      "https://www.facebook.com/business/ads/meta-advantage-plus/audience",
      "Advantage+ audience",
    ],
  ],
  [
    "MC-A2-SRC-008",
    [
      "About attribution models and attribution settings",
      "https://www.facebook.com/business/help/460276478298895",
      "About attribution models and attribution settings",
    ],
  ],
  [
    "MC-A2-SRC-009",
    [
      "Ads Insights API",
      "https://developers.facebook.com/documentation/ads-commerce/marketing-api/insights",
      "Ads Insights API",
    ],
  ],
  [
    "MC-A2-SRC-010",
    [
      "About A/B Testing",
      "https://www.facebook.com/business/help/1738164643098669",
      "About A/B Testing",
    ],
  ],
  [
    "MC-A2-SRC-011",
    [
      "About lift and holdouts in Facebook advertising tests",
      "https://www.facebook.com/business/help/552097218528551",
      "About lift and holdouts in Facebook advertising tests",
    ],
  ],
  [
    "MC-A2-SRC-012",
    [
      "Marketing API",
      "https://developers.facebook.com/documentation/ads-commerce/marketing-api",
      "Marketing API",
    ],
  ],
  [
    "MC-A2-SRC-013",
    [
      "Graph API overview and versions",
      "https://developers.facebook.com/docs/graph-api/overview",
      "Graph API overview",
    ],
  ],
  [
    "MC-A2-SRC-014",
    [
      "Introduction to the Advertising Standards",
      "https://transparency.meta.com/policies/ad-standards/",
      "Introduction to the Advertising Standards",
    ],
  ],
  [
    "MC-A2-SRC-015",
    [
      "Meta Business Tools Terms",
      "https://www.facebook.com/legal/terms/businesstools",
      "Meta Business Tools Terms",
    ],
  ],
  [
    "MC-A2-SRC-016",
    [
      "What is the Meta Ad Library and how do I search it?",
      "https://www.facebook.com/help/259468828226154/",
      "What is the Meta Ad Library and how do I search it?",
    ],
  ],
  [
    "MC-A2-SRC-017",
    [
      "Handling Duplicate Pixel and Conversions API Events",
      "https://developers.facebook.com/documentation/ads-commerce/conversions-api/deduplicate-pixel-and-server-events",
      "Handling Duplicate Pixel and Conversions API Events",
      "2026-06-28",
    ],
  ],
  [
    "MC-A2-SRC-018",
    [
      "Best Practices - Conversions API",
      "https://developers.facebook.com/documentation/ads-commerce/conversions-api/best-practices",
      "Best Practices - Conversions API",
      "2026-06-28",
    ],
  ],
  [
    "MC-A2-SRC-019",
    [
      "Conversion Tracking",
      "https://developers.facebook.com/documentation/meta-pixel/implementation/conversion-tracking",
      "Conversion Tracking",
    ],
  ],
  [
    "MC-A2-SRC-020",
    [
      "Advantage+ placements",
      "https://www.facebook.com/business/ads/meta-advantage-plus/placements",
      "Advantage+ placements",
    ],
  ],
  [
    "MC-A2-SRC-021",
    [
      "About custom audiences",
      "https://www.facebook.com/business/help/744354708981227",
      "About custom audiences",
    ],
  ],
  [
    "MC-A2-SRC-022",
    [
      "Advantage+ creative",
      "https://www.facebook.com/business/ads/meta-advantage-plus/creative",
      "Advantage+ creative",
    ],
  ],
  [
    "MC-A2-SRC-023",
    [
      "Privacy Violations and Personal Attributes",
      "https://transparency.meta.com/policies/ad-standards/objectionable-content/privacy-violations-personal-attributes/",
      "Privacy Violations and Personal Attributes",
    ],
  ],
  [
    "MC-A2-SRC-024",
    [
      "About performance goals",
      "https://www.facebook.com/business/help/355670007911605",
      "About performance goals",
    ],
  ],
  [
    "MC-A2-SRC-025",
    [
      "About bid strategies",
      "https://www.facebook.com/business/help/1619591734742116",
      "About bid strategies",
    ],
  ],
  [
    "MC-A2-SRC-026",
    [
      "Insights API Breakdowns",
      "https://developers.facebook.com/documentation/ads-commerce/marketing-api/insights/breakdowns",
      "Insights API Breakdowns",
    ],
  ],
  [
    "MC-A2-SRC-027",
    [
      "Limits and Best Practices",
      "https://developers.facebook.com/documentation/ads-commerce/marketing-api/insights/best-practices",
      "Limits and Best Practices",
    ],
  ],
]);
const a0Directory = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a0");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const hasString = (value) => typeof value === "string" && value.trim().length > 0;
const addError = (errors, message) => errors.push(message);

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
  const sources = await read("sources.jsonl");
  const events = await read("canonical_events.jsonl");
  const attributions = await read("attribution_terms.jsonl");
  return {
    sources: new Map(sources.map((row) => [row.source_id, row])),
    events: new Set(events.map((row) => row.canonical_event_id)),
    attributions: new Set(attributions.map((row) => row.attribution_id)),
  };
}

async function validateShape(directory, errors) {
  try {
    const entries = await readdir(directory, { withFileTypes: true });
    const expected = new Set(["subpack_manifest.json", ...canonicalArtifactFiles]);
    for (const entry of entries) {
      if (!entry.isFile() || !expected.has(entry.name))
        addError(errors, `A2 directory contains unexpected entry ${entry.name}.`);
    }
    for (const fileName of expected) {
      if (!entries.some((entry) => entry.isFile() && entry.name === fileName))
        addError(errors, `A2 directory omits expected file ${fileName}.`);
    }
  } catch {
    addError(errors, `A2 directory cannot be read: ${directory}`);
  }
}

function requiredFields(errors, row, id, fields) {
  for (const field of fields)
    if (!(field in row)) addError(errors, `${id} is missing required field ${field}.`);
}

function validateOwnership(errors, datasets) {
  for (const fileName of canonicalArtifactFiles) {
    const idField = idFields[fileName];
    for (const row of datasets[fileName].rows) {
      const id = row[idField] ?? fileName;
      if (hasString(row[idField]) && !row[idField].startsWith("MC-A2-"))
        addError(errors, `${id} has an ID outside the A2 namespace.`);
      if (fileName !== "evidence.jsonl" && row.subpack !== "A2")
        addError(errors, `${id} belongs to ${row.subpack ?? "no subpack"}, not A2.`);
    }
  }
}

function validateQueries(errors, rows) {
  const ids = new Set();
  for (const row of rows) {
    const id = row.query_id ?? "query";
    requiredFields(errors, row, id, [
      "query",
      "purpose",
      "source_constraint",
      "executed_at",
      "result_source_ids",
      "completion_status",
    ]);
    ids.add(row.query_id);
    if (row.subpack !== "A2") addError(errors, `${id} has wrong subpack.`);
    if (row.source_constraint !== "FIRST_PARTY_META_DOCUMENTATION_ONLY")
      addError(errors, `${id} has an unconstrained source query.`);
    if (
      !hasString(row.query) ||
      !hasString(row.purpose) ||
      !Array.isArray(row.result_source_ids) ||
      !row.result_source_ids.length
    )
      addError(errors, `${id} is not a traceable source-constrained query.`);
    if (
      row.executed_at !== "2026-08-22T00:00:00.000Z" ||
      row.completion_status !== "COMPLETED_OFFICIAL_RESULT_REVIEWED"
    )
      addError(errors, `${id} has an invalid completed-query snapshot.`);
  }
  return ids;
}

function validateSources(errors, rows, queryIds) {
  if (rows.length < 20 || rows.length > 28)
    addError(
      errors,
      `A2 needs 20 to 28 official sources for exact page-level coverage, found ${rows.length}.`,
    );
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
    if (row.subpack !== "A2") addError(errors, `${id} has wrong subpack.`);
    const semantic = expectedSourceSemantics.get(id);
    if (
      !semantic ||
      row.title !== semantic[0] ||
      row.canonical_url !== semantic[1] ||
      !row.exact_locator?.includes(semantic[2]) ||
      (semantic[3] && row.published_or_updated_at !== semantic[3])
    ) {
      addError(
        errors,
        `${id} has a semantic URL/title/locator mismatch; expected ${semantic?.[0] ?? "a pinned A2 source"}.`,
      );
    }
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
    if (row.accessed_at !== "2026-08-22T00:00:00.000Z")
      addError(errors, `${id} has an invalid access snapshot.`);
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
      if (
        ![
          "facebook.com",
          "www.facebook.com",
          "developers.facebook.com",
          "meta.com",
          "www.meta.com",
          "transparency.meta.com",
        ].includes(host)
      )
        addError(errors, `${id} is not on an allowed official Meta host.`);
    } catch {
      addError(errors, `${id} has an invalid official canonical URL.`);
    }
  }
  return sourceById;
}

function validateCrossPack(errors, rows, a0) {
  const seen = new Set();
  for (const row of rows) {
    const id = row.reference_id ?? "cross-pack reference";
    requiredFields(errors, row, id, [
      "referenced_subpack",
      "referenced_file",
      "referenced_id",
      "referenced_version_id",
      "reference_kind",
      "use",
    ]);
    if (row.subpack !== "A2" || row.referenced_subpack !== "A0")
      addError(errors, `${id} has an invalid cross-pack scope.`);
    if (row.reference_kind === "STABLE_CANONICAL_EVENT_ID") {
      if (
        row.referenced_file !== "canonical_events.jsonl" ||
        row.referenced_version_id !== null ||
        !a0.events.has(row.referenced_id)
      )
        addError(errors, `${id} references a missing or malformed A0 canonical event.`);
      seen.add(row.referenced_id);
    } else if (row.reference_kind === "STABLE_CANONICAL_ATTRIBUTION_ID") {
      if (
        row.referenced_file !== "attribution_terms.jsonl" ||
        row.referenced_version_id !== null ||
        !a0.attributions.has(row.referenced_id)
      )
        addError(errors, `${id} references a missing or malformed A0 attribution term.`);
      seen.add(row.referenced_id);
    } else addError(errors, `${id} has an unsupported cross-pack reference kind.`);
  }
  for (const required of [
    "MC-A0-EVT-CLICK",
    "MC-A0-EVT-PURCHASE",
    "MC-A0-EVT-LEAD",
    "MC-A0-EVT-QUALIFIED_LEAD",
    "MC-A0-ATT-PLATFORM_REPORTING",
    "MC-A0-ATT-INCREMENTALITY",
    "MC-A0-ATT-ATTRIBUTION_WINDOW",
  ])
    if (!seen.has(required))
      addError(errors, `A2 must reference accepted A0 canonical ID ${required}.`);
}

function validateClaimsEvidenceQualifications(errors, datasets, sourceById) {
  const claims = datasets["claims.jsonl"].rows;
  const evidence = datasets["evidence.jsonl"].rows;
  const qualifications = datasets["qualifications.jsonl"].rows;
  if (claims.length < 25 || claims.length > 40)
    addError(errors, `A2 needs 25 to 40 claims, found ${claims.length}.`);
  const claimById = new Map(claims.map((row) => [row.claim_id, row]));
  const evidenceById = new Map(evidence.map((row) => [row.evidence_id, row]));
  for (const claim of claims) {
    const id = claim.claim_id ?? "claim";
    requiredFields(errors, claim, id, [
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
    if (claim.subpack !== "A2") addError(errors, `${id} has wrong subpack.`);
    if (claim.review_status === "APPROVED") addError(errors, `${id} must not be APPROVED.`);
    if (claim.vendor_sourced !== true) addError(errors, `${id} must be labelled vendor_sourced.`);
    if (
      claim.evidence_grade !== "OFFICIAL_SOURCE_SUPPORTED" ||
      !Array.isArray(claim.supporting_evidence_ids) ||
      claim.supporting_evidence_ids.length !== 1
    )
      addError(errors, `${id} must have exactly one official source-supporting evidence link.`);
    if (!Array.isArray(claim.conditions) || !claim.conditions.length)
      addError(errors, `${id} lacks required conditions.`);
    if (!Array.isArray(claim.exceptions) || !claim.exceptions.length)
      addError(errors, `${id} lacks required exceptions.`);
    if (!Array.isArray(claim.limitations) || !claim.limitations.length)
      addError(errors, `${id} lacks a qualification or limitation.`);
    if (/guarantee|always works|profitable/i.test(claim.statement))
      addError(errors, `${id} exceeds a mechanics/policy truth boundary.`);
    if (
      /ATTRIBUTION|INCREMENTALITY/.test(claim.claim_type) &&
      !/incremental/i.test(claim.limitations.join(" "))
    )
      addError(errors, `${id} must preserve attribution versus incrementality.`);
  }
  const tupleIds = new Map();
  for (const item of evidence) {
    const id = item.evidence_id ?? "evidence";
    requiredFields(errors, item, id, [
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
    if (
      item.source_origin_subpack !== "A2" ||
      !source ||
      source.source_version_id !== item.source_version_id ||
      source.exact_locator !== item.exact_locator
    )
      addError(errors, `${id} has an invalid source/version/locator reference.`);
    if (source && claim && source.platform !== claim.platform)
      addError(
        errors,
        `${id} crosses source platform ${source.platform} with claim platform ${claim.platform}.`,
      );
    const tuple = `${claim?.statement ?? ""}\u0000${item.source_version_id ?? ""}\u0000${item.exact_locator ?? ""}`;
    if (tupleIds.has(tuple))
      addError(
        errors,
        `${id} duplicates ${tupleIds.get(tuple)}'s claim statement/source-version/exact-locator tuple.`,
      );
    else tupleIds.set(tuple, id);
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
      "claim_id",
      "qualification_type",
      "statement",
      "supporting_evidence_ids",
      "review_status",
    ]);
    const claim = claimById.get(qualification.claim_id);
    if (!claim) addError(errors, `${id} references a missing claim.`);
    else qCount.set(qualification.claim_id, (qCount.get(qualification.claim_id) ?? 0) + 1);
    if (qualification.subpack !== "A2")
      addError(errors, `${id} belongs to ${qualification.subpack ?? "no subpack"}, not A2.`);
    if (
      !Array.isArray(qualification.supporting_evidence_ids) ||
      qualification.supporting_evidence_ids.length !== 1 ||
      !qualification.supporting_evidence_ids.every((evidenceId) => evidenceById.has(evidenceId))
    )
      addError(errors, `${id} has no source-linked evidence.`);
    const adLibraryOutcomeBoundary =
      claim?.claim_type?.includes("AD_LIBRARY") &&
      /does not establish spend, conversions, profitability, or causal business impact/i.test(
        qualification.statement ?? "",
      );
    if (
      claim &&
      (qualification.supporting_evidence_ids?.some(
        (evidenceId) => evidenceById.get(evidenceId)?.claim_id !== claim.claim_id,
      ) ||
        (!claim.limitations.includes(qualification.statement) && !adLibraryOutcomeBoundary))
    )
      addError(errors, `${id} has evidence or limitation from a different claim.`);
    if (qualification.review_status === "APPROVED") addError(errors, `${id} must not be APPROVED.`);
  }
  const adLibraryClaims = claims.filter((claim) => claim.claim_type?.includes("AD_LIBRARY"));
  for (const claim of adLibraryClaims) {
    const qualification = qualifications.find((row) => row.claim_id === claim.claim_id);
    if (
      !qualification ||
      !/does not establish spend, conversions, profitability, or causal business impact/i.test(
        qualification.statement ?? "",
      )
    )
      addError(
        errors,
        `${claim.claim_id} must keep the Ad Library business-outcome limitation in its qualification.`,
      );
  }
  const standardLeadQualification = qualifications.find((row) => row.claim_id === "MC-A2-CLM-040");
  if (
    claimById.get("MC-A2-CLM-040")?.statement !==
      "Meta Pixel documents Lead as a standard event." ||
    standardLeadQualification?.statement !==
      "A Meta Pixel Lead standard event does not establish an organization-specific qualified-lead rule." ||
    JSON.stringify(standardLeadQualification?.supporting_evidence_ids) !==
      JSON.stringify(["MC-A2-EVD-040"])
  )
    addError(
      errors,
      "MC-A2-CLM-040 must retain its exact standard-Lead evidence and qualified-lead limitation.",
    );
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
      "A2 coverage matrix must enumerate every mandatory atomic topic exactly once.",
    );
  for (const [suffix, topic, platform, sourceId, atomicRequirement] of atomicCoverageDefinitions) {
    const id = `MC-A2-COV-${topic}`;
    const row = byId.get(id);
    if (!row) {
      addError(errors, `A2 mandatory atomic coverage topic ${id} is missing.`);
      continue;
    }
    if (row.status !== "COVERED")
      addError(errors, `A2 mandatory atomic coverage topic ${id} is not COVERED.`);
    if (
      row.claim_id !== `MC-A2-CLM-${suffix}` ||
      row.evidence_id !== `MC-A2-EVD-${suffix}` ||
      row.source_id !== sourceId ||
      row.area !== platform ||
      row.atomic_requirement !== atomicRequirement
    )
      addError(errors, `${id} must retain its fixed atomic claim/evidence/source taxonomy chain.`);
    if (!claimById.has(row.claim_id) || !sourceById.has(row.source_id))
      addError(errors, `${id} has an invalid atomic reference.`);
    if (row.review_status === "APPROVED") addError(errors, `${id} must not be APPROVED.`);
  }
}

function validateMappings(errors, rows, claimById, a0, evidenceById) {
  const expectedMappings = new Map([
    [
      "MC-A2-MAP-001",
      {
        related_claim_id: "MC-A2-CLM-037",
        platform: "Meta Insights API",
        platform_metric: "impressions",
        target_kind: "CANONICAL_EVENT",
        canonical_event_id: "MC-A0-EVT-IMPRESSION",
        canonical_attribution_id: null,
        claim_type: "INSIGHTS_IMPRESSIONS_METRIC",
        statement: "Meta Ads Insights API documents impressions as a reporting metric.",
        evidence_id: "MC-A2-EVD-037",
        source_id: "MC-A2-SRC-009",
        locator_phrase: "impressions",
      },
    ],
    [
      "MC-A2-MAP-002",
      {
        related_claim_id: "MC-A2-CLM-038",
        platform: "Meta Insights API",
        platform_metric: "clicks",
        target_kind: "CANONICAL_EVENT",
        canonical_event_id: "MC-A0-EVT-CLICK",
        canonical_attribution_id: null,
        claim_type: "INSIGHTS_CLICKS_METRIC",
        statement: "Meta Ads Insights API documents clicks as a reporting metric.",
        evidence_id: "MC-A2-EVD-038",
        source_id: "MC-A2-SRC-009",
        locator_phrase: "clicks",
      },
    ],
    [
      "MC-A2-MAP-003",
      {
        related_claim_id: "MC-A2-CLM-003",
        platform: "Meta Pixel",
        platform_metric: "PageView",
        target_kind: "NONE",
        canonical_event_id: null,
        canonical_attribution_id: null,
        claim_type: "STANDARD_EVENTS",
        statement: "Meta Pixel documents PageView as a standard event.",
        evidence_id: "MC-A2-EVD-003",
        source_id: "MC-A2-SRC-003",
        locator_phrase: "PageView",
      },
    ],
    [
      "MC-A2-MAP-004",
      {
        related_claim_id: "MC-A2-CLM-009",
        platform: "Meta Ads",
        platform_metric: "results/conversions",
        target_kind: "NONE",
        canonical_event_id: null,
        canonical_attribution_id: null,
        claim_type: "PERFORMANCE_GOAL_OPTIMIZATION",
        statement:
          "Meta documents performance-goal setup with an optimization-event choice whose availability depends on campaign setup.",
        evidence_id: "MC-A2-EVD-009",
        source_id: "MC-A2-SRC-024",
        locator_phrase: "optimization event",
      },
    ],
    [
      "MC-A2-MAP-005",
      {
        related_claim_id: "MC-A2-CLM-040",
        platform: "Meta Pixel",
        platform_metric: "Lead",
        target_kind: "NONE",
        canonical_event_id: null,
        canonical_attribution_id: null,
        claim_type: "STANDARD_LEAD_EVENT",
        statement: "Meta Pixel documents Lead as a standard event.",
        evidence_id: "MC-A2-EVD-040",
        source_id: "MC-A2-SRC-003",
        locator_phrase: "Lead",
      },
    ],
    [
      "MC-A2-MAP-006",
      {
        related_claim_id: "MC-A2-CLM-036",
        platform: "Meta Ads",
        platform_metric: "attributed conversions",
        target_kind: "CANONICAL_ATTRIBUTION",
        canonical_event_id: null,
        canonical_attribution_id: "MC-A0-ATT-PLATFORM_REPORTING",
        claim_type: "PLATFORM_ATTRIBUTION_NOT_INCREMENTALITY",
        statement:
          "Meta distinguishes standard attribution, which credits conversions under selected settings and windows, from incremental attribution, which estimates conversions caused by ads through a counterfactual model.",
        evidence_id: "MC-A2-EVD-036",
        source_id: "MC-A2-SRC-008",
        locator_phrase: "Incremental attribution",
      },
    ],
  ]);
  for (const row of rows) {
    const id = row.mapping_id ?? "mapping";
    requiredFields(errors, row, id, [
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
    if (!claimById.has(row.related_claim_id)) addError(errors, `${id} references a missing claim.`);
    const relatedClaim = claimById.get(row.related_claim_id);
    if (relatedClaim && relatedClaim.platform !== row.platform)
      addError(
        errors,
        `${id} crosses mapping platform ${row.platform} with claim platform ${relatedClaim.platform}.`,
      );
    const expected = expectedMappings.get(id);
    if (
      expected &&
      (row.related_claim_id !== expected.related_claim_id ||
        row.platform !== expected.platform ||
        row.platform_metric !== expected.platform_metric ||
        row.target_kind !== expected.target_kind ||
        row.canonical_event_id !== expected.canonical_event_id ||
        row.canonical_attribution_id !== expected.canonical_attribution_id ||
        relatedClaim?.claim_type !== expected.claim_type ||
        relatedClaim?.statement !== expected.statement ||
        relatedClaim?.supporting_evidence_ids?.length !== 1 ||
        relatedClaim?.supporting_evidence_ids?.[0] !== expected.evidence_id ||
        evidenceById.get(expected.evidence_id)?.claim_id !== expected.related_claim_id ||
        evidenceById.get(expected.evidence_id)?.source_id !== expected.source_id ||
        !evidenceById
          .get(expected.evidence_id)
          ?.exact_locator?.toLowerCase()
          .includes(expected.locator_phrase.toLowerCase()))
    )
      addError(errors, `${id} has a semantically incorrect metric/claim mapping.`);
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
      row.mapping_id === "MC-A2-MAP-004" &&
      (row.target_kind !== "NONE" || !row.non_equivalent_to.includes("MC-A0-EVT-PURCHASE"))
    )
      addError(errors, "A2 must not merge generic Meta results into purchase.");
    if (
      row.mapping_id === "MC-A2-MAP-005" &&
      (row.target_kind !== "NONE" ||
        !row.non_equivalent_to.includes("MC-A0-EVT-QUALIFIED_LEAD") ||
        !/standard Lead event/i.test(row.mapping_rule))
    )
      addError(errors, "A2 must not merge the Meta Pixel Lead standard event into qualified lead.");
    if (
      row.mapping_id === "MC-A2-MAP-006" &&
      (row.canonical_attribution_id !== "MC-A0-ATT-PLATFORM_REPORTING" ||
        row.non_equivalent_to.includes("MC-A0-ATT-INCREMENTALITY") === false)
    )
      addError(errors, "A2 must preserve platform attribution versus incrementality.");
    if (
      row.mapping_id === "MC-A2-MAP-003" &&
      (!/landing-page visit/i.test(row.mapping_rule) ||
        !row.non_equivalent_to.includes("MC-A0-EVT-LANDING_PAGE_VISIT"))
    )
      addError(
        errors,
        "A2 PageView mapping must remain unresolved pending landing-page validation.",
      );
    if (
      row.mapping_id === "MC-A2-MAP-004" &&
      (!/configured business event/i.test(row.mapping_rule) ||
        !row.non_equivalent_to.includes("MC-A0-EVT-PURCHASE"))
    )
      addError(errors, "A2 generic results/conversions must remain bounded by a configured event.");
  }
}

function validateEvaluation(errors, datasets, claimById) {
  const queryIds = new Set(datasets["search_queries.jsonl"].rows.map((row) => row.query_id));
  for (const challenge of datasets["challenge_records.jsonl"].rows) {
    requiredFields(errors, challenge, challenge.challenge_id ?? "challenge", [
      "claim_id",
      "challenge_query_ids",
      "challenge_search_status",
      "completion_evidence",
      "evidence_basis",
      "agent_agreement_is_evidence",
      "completion_date",
    ]);
    if (
      !claimById.has(challenge.claim_id) ||
      !challenge.challenge_query_ids?.every((id) => queryIds.has(id))
    )
      addError(errors, `${challenge.challenge_id} has invalid claim or query references.`);
    if (
      challenge.challenge_search_status !== "COMPLETED_WITH_TRACEABLE_OFFICIAL_QUERY_EVIDENCE" ||
      challenge.agent_agreement_is_evidence !== false
    )
      addError(errors, `${challenge.challenge_id} is not a completed traceable challenge record.`);
  }
  for (const claim of claimById.values())
    if (
      claim.high_impact &&
      !datasets["challenge_records.jsonl"].rows.some((row) => row.claim_id === claim.claim_id)
    )
      addError(errors, `${claim.claim_id} lacks a completed high-impact challenge record.`);
  const specialAdCategoryClaim = claimById.get("MC-A2-CLM-032");
  if (
    !specialAdCategoryClaim?.high_impact ||
    !datasets["challenge_records.jsonl"].rows.some((row) => row.claim_id === "MC-A2-CLM-032")
  )
    addError(errors, "MC-A2-CLM-032 must remain high-impact and challenge-covered.");
  const scenarios = datasets["held_out_scenarios.jsonl"].rows;
  if (scenarios.length < 5 || scenarios.length > 8)
    addError(errors, `A2 needs 5 to 8 held-out scenarios, found ${scenarios.length}.`);
  for (const scenario of scenarios)
    if (
      scenario.status !== "HELD_OUT_NOT_EXECUTED" ||
      !scenario.required_claim_ids?.every((id) => claimById.has(id)) ||
      !scenario.required_response_labels?.some((label) =>
        /DO_NOT|CHECK|REQUIRE|USE_|OBSERVATION/i.test(label),
      )
    )
      addError(errors, `${scenario.scenario_id} lacks held-out safe-response coverage.`);
  const genericLeadScenario = scenarios.find(
    (scenario) => scenario.scenario_id === "MC-A2-SCN-002",
  );
  if (
    !genericLeadScenario ||
    JSON.stringify(genericLeadScenario.required_claim_ids) !== JSON.stringify(["MC-A2-CLM-040"])
  )
    addError(
      errors,
      "MC-A2-SCN-002 must preserve the standard Lead versus qualified-lead boundary claim.",
    );
  const tests = datasets["retrieval_tests.jsonl"].rows;
  if (tests.length < 3 || tests.length > 4)
    addError(errors, `A2 needs 3 to 4 retrieval specifications, found ${tests.length}.`);
  for (const test of tests) {
    requiredFields(errors, test, test.retrieval_test_id ?? "retrieval test", [
      "query",
      "expected_record_ids",
      "expected_response_labels",
      "must_not_state",
      "offline_status",
      "live_execution_status",
    ]);
    if (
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
        /DO_NOT|CHECK|REQUIRE|USE_|OBSERVATION/i.test(label),
      )
    )
      addError(errors, `${test.retrieval_test_id} lacks a safe response label.`);
  }
  const genericLeadRetrieval = tests.find((test) => test.retrieval_test_id === "MC-A2-RET-003");
  if (
    !genericLeadRetrieval ||
    JSON.stringify(genericLeadRetrieval.expected_record_ids) !== JSON.stringify(["MC-A2-CLM-040"])
  )
    addError(
      errors,
      "MC-A2-RET-003 must retrieve the standard-Lead business-qualification boundary claim.",
    );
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
    manifest.subpack !== "A2" ||
    manifest.release_state !== "CANDIDATE" ||
    manifest.implementation_state !== "IN_PROGRESS"
  )
    addError(errors, "A2 manifest must remain 0.2.0-candidate.1 / A2 / CANDIDATE / IN_PROGRESS.");
  if (
    manifest.coverage_contract?.version !== A2_META_COVERAGE_CONTRACT_VERSION ||
    manifest.coverage_contract?.topic_count !== A2_META_COVERAGE_CONTRACT_COUNT ||
    manifest.coverage_contract?.sha256 !== A2_META_COVERAGE_CONTRACT_SHA256
  )
    addError(errors, "A2 manifest must retain the pinned coverage contract version/count/hash.");
  if (
    manifest.qualified_unique_official_source_count !== 27 ||
    manifest.source_count_target !== A2_META_SOURCE_COUNT_TARGET
  )
    addError(
      errors,
      "A2 manifest must report 27 qualified official sources and the pinned source-count target.",
    );
  if (
    manifest.source_count_exception?.applies !== true ||
    manifest.source_count_exception?.baseline_target !== "12_TO_20" ||
    manifest.source_count_exception?.actual_source_count !== 27 ||
    manifest.source_count_exception?.reason !== A2_META_SOURCE_COUNT_EXCEPTION_REASON ||
    manifest.source_count_exception?.evidence_quality_status !==
      "EXACT_PAGE_LEVEL_SUPPORT_REVIEWED" ||
    manifest.source_count_exception?.human_gate !== "PENDING_HUMAN_REVIEW"
  )
    addError(
      errors,
      "A2 manifest must record the explicit exact-page source-count exception and human gate.",
    );
  if (
    !Array.isArray(manifest.canonical_artifacts) ||
    manifest.canonical_artifacts.length !== canonicalArtifactFiles.length
  ) {
    addError(errors, "A2 manifest must hash every canonical JSONL artifact exactly once.");
    return manifest;
  }
  for (const [index, artifact] of manifest.canonical_artifacts.entries()) {
    const fileName = canonicalArtifactFiles[index];
    if (artifact?.file !== fileName)
      addError(errors, "A2 manifest canonical artifact order or names have drifted.");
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
    addError(errors, "A2 manifest content hash has drifted.");
  if (
    !/Canonical JSONL artifacts only/i.test(manifest.manifest_boundary?.included ?? "") ||
    !/self-reference cycle/i.test(manifest.manifest_boundary?.excluded ?? "")
  )
    addError(errors, "A2 manifest must explain its JSONL-only and self-reference boundary.");
  for (const fileName of canonicalArtifactFiles)
    if (manifest.counts?.[fileName.replace(/\.jsonl$/, "")] !== datasets[fileName].rows.length)
      addError(
        errors,
        `Manifest count ${fileName.replace(/\.jsonl$/, "")} does not match actual dataset.`,
      );
  return manifest;
}

export async function validateLaneAA2Meta(directory = defaultDirectory) {
  const errors = [];
  await validateShape(directory, errors);
  const datasets = {};
  for (const fileName of canonicalArtifactFiles)
    datasets[fileName] = await parseJsonl(directory, fileName, errors);
  validateOwnership(errors, datasets);
  const queryIds = validateQueries(errors, datasets["search_queries.jsonl"].rows);
  const sourceById = validateSources(errors, datasets["sources.jsonl"].rows, queryIds);
  for (const query of datasets["search_queries.jsonl"].rows) {
    for (const sourceId of query.result_source_ids ?? []) {
      if (!sourceById.has(sourceId))
        addError(errors, `${query.query_id} references an unknown A2 official result source.`);
      else if (!sourceById.get(sourceId).discovery_query_ids?.includes(query.query_id))
        addError(
          errors,
          `${query.query_id} and ${sourceId} do not have reciprocal discovery references.`,
        );
    }
  }
  const a0 = await readA0(errors);
  validateCrossPack(errors, datasets["cross_pack_references.jsonl"].rows, a0);
  const claimById = validateClaimsEvidenceQualifications(errors, datasets, sourceById);
  validateCoverage(errors, datasets, sourceById, claimById);
  validateMappings(
    errors,
    datasets["platform_metric_mappings.jsonl"].rows,
    claimById,
    a0,
    new Map(datasets["evidence.jsonl"].rows.map((row) => [row.evidence_id, row])),
  );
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
  const result = await validateLaneAA2Meta(directory);
  if (result.errors.length) {
    console.error("Lane A A2 Meta validation failed:");
    for (const error of result.errors) console.error(`- ${error}`);
    process.exitCode = 1;
  } else {
    console.log("Lane A A2 Meta validation passed.");
    console.log(
      `Counts: ${Object.entries(result.counts)
        .map(([key, value]) => `${key}=${value}`)
        .join("; ")}.`,
    );
    console.log(`Release: CANDIDATE/IN_PROGRESS; manifest_hash=${result.manifestHash}.`);
  }
}
