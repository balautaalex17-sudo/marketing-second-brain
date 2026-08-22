import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  A3_TIKTOK_COVERAGE_CONTRACT_COUNT,
  A3_TIKTOK_COVERAGE_CONTRACT_SHA256,
  A3_TIKTOK_COVERAGE_CONTRACT_VERSION,
  A3_TIKTOK_EVALUATION_CLAIM_GROUPS,
  A3_TIKTOK_HELD_OUT_SCENARIO_COUNT,
  A3_TIKTOK_RETRIEVAL_TEST_COUNT,
  atomicCoverageDefinitions,
} from "../lib/marketing-core/lane-a/a3-tiktok-coverage-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defaultDirectory = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a3");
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
    for (const entry of entries)
      if (!entry.isFile() || !expected.has(entry.name))
        addError(errors, `A3 directory contains unexpected entry ${entry.name}.`);
    for (const fileName of expected)
      if (!entries.some((entry) => entry.isFile() && entry.name === fileName))
        addError(errors, `A3 directory omits expected file ${fileName}.`);
  } catch {
    addError(errors, `A3 directory cannot be read: ${directory}`);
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
      if (hasString(row[idFields[fileName]]) && !row[idFields[fileName]].startsWith("MC-A3-"))
        addError(errors, `${id} has an ID outside the A3 namespace.`);
      if (fileName !== "evidence.jsonl" && row.subpack !== "A3")
        addError(errors, `${id} belongs to ${row.subpack ?? "no subpack"}, not A3.`);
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
    if (row.subpack !== "A3") addError(errors, `${id} has wrong subpack.`);
    if (row.source_constraint !== "FIRST_PARTY_TIKTOK_BUSINESS_DEVELOPER_ADS_DOCUMENTATION_ONLY")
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
  if (rows.length < 15 || rows.length > 25)
    addError(errors, `A3 needs 15 to 25 official sources, found ${rows.length}.`);
  const sourceById = new Map();
  const versions = new Set();
  const dedupKeys = new Set();
  const hosts = new Set(["ads.tiktok.com", "business-api.tiktok.com", "developers.tiktok.com"]);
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
    if (row.subpack !== "A3") addError(errors, `${id} has wrong subpack.`);
    if (!hasString(row.source_version_id) || versions.has(row.source_version_id))
      addError(errors, `${id} has a missing or non-unique source version ID.`);
    versions.add(row.source_version_id);
    if (!hasString(row.dedup_key) || dedupKeys.has(row.dedup_key))
      addError(errors, `${id} has a missing or non-unique dedup key.`);
    dedupKeys.add(row.dedup_key);
    if (
      !hasString(row.exact_locator) ||
      !/Heading:|Headings:|sections?:|objects?:|clauses?:/i.test(row.exact_locator)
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
      if (!hosts.has(new URL(row.canonical_url).hostname))
        addError(errors, `${id} is not on an allowed official TikTok host.`);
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
    if (row.subpack !== "A3" || row.referenced_subpack !== "A0")
      addError(errors, `${id} has an invalid cross-pack scope.`);
    if (row.reference_kind === "STABLE_CANONICAL_EVENT_ID") {
      if (
        row.referenced_file !== "canonical_events.jsonl" ||
        row.referenced_version_id !== null ||
        !a0.events.has(row.referenced_id)
      )
        addError(errors, `${id} references a missing or malformed A0 canonical event.`);
    } else if (row.reference_kind === "STABLE_CANONICAL_ATTRIBUTION_ID") {
      if (
        row.referenced_file !== "attribution_terms.jsonl" ||
        row.referenced_version_id !== null ||
        !a0.attributions.has(row.referenced_id)
      )
        addError(errors, `${id} references a missing or malformed A0 attribution term.`);
    } else addError(errors, `${id} has an unsupported cross-pack reference kind.`);
    seen.add(row.referenced_id);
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
      addError(errors, `A3 must reference accepted A0 canonical ID ${required}.`);
}

function validateClaimsEvidenceQualifications(errors, datasets, sourceById) {
  const claims = datasets["claims.jsonl"].rows;
  const evidence = datasets["evidence.jsonl"].rows;
  const qualifications = datasets["qualifications.jsonl"].rows;
  if (claims.length < 20 || claims.length > 40)
    addError(errors, `A3 needs 20 to 40 claims, found ${claims.length}.`);
  const claimById = new Map(claims.map((row) => [row.claim_id, row]));
  const evidenceById = new Map(evidence.map((row) => [row.evidence_id, row]));
  const tupleIds = new Map();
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
    if (claim.subpack !== "A3") addError(errors, `${id} has wrong subpack.`);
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
      /ATTRIBUTION|INCREMENTALITY/.test(claim.claim_type) &&
      !/incremental/i.test(claim.limitations.join(" "))
    )
      addError(errors, `${id} must preserve attribution versus incrementality.`);
  }
  const organicPublishingClaim = claimById.get("MC-A3-CLM-025");
  if (organicPublishingClaim) {
    const linkedSources = (organicPublishingClaim.supporting_evidence_ids ?? [])
      .map((evidenceId) => evidenceById.get(evidenceId)?.source_id)
      .filter(Boolean);
    if (
      /Direct Post/i.test(organicPublishingClaim.statement) &&
      /\b(caption|hashtag|audience)\b/i.test(organicPublishingClaim.statement) &&
      linkedSources.length > 0 &&
      linkedSources.every((sourceId) => sourceId === "MC-A3-SRC-017")
    )
      addError(
        errors,
        "MC-A3-CLM-025 cannot claim Direct Post caption/hashtag/audience settings from Upload-only SRC-017 evidence.",
      );
  }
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
      item.source_origin_subpack !== "A3" ||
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
  const usedSourceIds = new Set(evidence.map((item) => item.source_id));
  for (const sourceId of sourceById.keys())
    if (!usedSourceIds.has(sourceId)) addError(errors, `${sourceId} is an unused official source.`);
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
    if (qualification.subpack !== "A3")
      addError(errors, `${id} belongs to ${qualification.subpack ?? "no subpack"}, not A3.`);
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
      "A3 coverage matrix must enumerate every mandatory atomic topic exactly once.",
    );
  for (const [suffix, topic, platform, sourceId, atomicRequirement] of atomicCoverageDefinitions) {
    const id = `MC-A3-COV-${topic}`;
    const row = byId.get(id);
    if (!row) {
      addError(errors, `A3 mandatory atomic coverage topic ${id} is missing.`);
      continue;
    }
    if (row.status !== "COVERED")
      addError(errors, `A3 mandatory atomic coverage topic ${id} is not COVERED.`);
    if (
      row.claim_id !== `MC-A3-CLM-${suffix}` ||
      row.evidence_id !== `MC-A3-EVD-${suffix}` ||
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

function validateMappings(errors, rows, claimById, a0) {
  const metricCompatibility = [
    [/impression/i, /impression/i],
    [/video\s+views?/i, /video\s+views?|focused[- ]views?/i],
    [/clicks?/i, /clicks?/i],
    [
      /generic\s+standard[- ]event\s+conversion/i,
      /standard[- ]event|selected optimization event|conversion/i,
    ],
    [
      /reported\s+conversions?/i,
      /reported conversion|platform metric|selected optimization event/i,
    ],
    [/view[- ]through\s+attributed\s+conversions?/i, /view[- ]through|attribution window/i],
  ];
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
    if (row.subpack !== "A3") addError(errors, `${id} has wrong subpack.`);
    const relatedClaim = claimById.get(row.related_claim_id);
    if (!relatedClaim) addError(errors, `${id} references a missing claim.`);
    if (relatedClaim && row.platform !== relatedClaim.platform)
      addError(
        errors,
        `${id} platform ${row.platform} does not match related claim platform ${relatedClaim.platform}.`,
      );
    const compatibility = metricCompatibility.find(([metricPattern]) =>
      metricPattern.test(row.platform_metric),
    );
    if (
      relatedClaim &&
      compatibility &&
      !compatibility[1].test(`${relatedClaim.claim_type} ${relatedClaim.statement}`)
    )
      addError(
        errors,
        `${id} is semantically incompatible with ${row.related_claim_id}: ${row.platform_metric} does not match the claim definition.`,
      );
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
      row.mapping_id === "MC-A3-MAP-004" &&
      (row.target_kind !== "NONE" ||
        !row.non_equivalent_to.includes("MC-A0-EVT-PURCHASE") ||
        !row.non_equivalent_to.includes("MC-A0-EVT-QUALIFIED_LEAD"))
    )
      addError(errors, "A3 must not merge generic TikTok events into purchase or qualified lead.");
    if (
      (row.mapping_id === "MC-A3-MAP-005" || row.mapping_id === "MC-A3-MAP-006") &&
      (row.canonical_attribution_id === "MC-A0-ATT-INCREMENTALITY" ||
        !row.non_equivalent_to.includes("MC-A0-ATT-INCREMENTALITY"))
    )
      addError(errors, "A3 must preserve platform attribution versus incrementality.");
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
  const scenarios = datasets["held_out_scenarios.jsonl"].rows;
  if (scenarios.length !== A3_TIKTOK_HELD_OUT_SCENARIO_COUNT)
    addError(
      errors,
      `A3 needs exactly ${A3_TIKTOK_HELD_OUT_SCENARIO_COUNT} held-out scenarios, found ${scenarios.length}.`,
    );
  for (const scenario of scenarios)
    if (
      scenario.status !== "HELD_OUT_NOT_EXECUTED" ||
      !scenario.required_claim_ids?.every((id) => claimById.has(id)) ||
      !scenario.required_response_labels?.some((label) =>
        /DO_NOT|CHECK|REQUIRE|USE_|ESCALATE/i.test(label),
      )
    )
      addError(errors, `${scenario.scenario_id} lacks held-out safe-response coverage.`);
  for (const group of A3_TIKTOK_EVALUATION_CLAIM_GROUPS) {
    const scenario = scenarios.find((row) => row.scenario_type === group.scenario_type);
    if (
      !scenario ||
      !group.claim_ids.every((claimId) => scenario.required_claim_ids?.includes(claimId)) ||
      !group.required_negative_labels.every((label) =>
        scenario.required_response_labels?.includes(label),
      )
    )
      addError(
        errors,
        `A3 ${group.scenario_type} scenario must retain its source-backed claims and negative-response labels.`,
      );
  }
  const tests = datasets["retrieval_tests.jsonl"].rows;
  if (tests.length !== A3_TIKTOK_RETRIEVAL_TEST_COUNT)
    addError(
      errors,
      `A3 needs exactly ${A3_TIKTOK_RETRIEVAL_TEST_COUNT} retrieval specifications, found ${tests.length}.`,
    );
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
        /DO_NOT|CHECK|REQUIRE|USE_|ESCALATE/i.test(label),
      )
    )
      addError(errors, `${test.retrieval_test_id} lacks a safe response label.`);
    if (!hasString(test.must_not_state))
      addError(errors, `${test.retrieval_test_id} lacks a negative must-not invariant.`);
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
    manifest.subpack !== "A3" ||
    manifest.release_state !== "CANDIDATE" ||
    manifest.implementation_state !== "IN_PROGRESS"
  )
    addError(errors, "A3 manifest must remain 0.2.0-candidate.1 / A3 / CANDIDATE / IN_PROGRESS.");
  if (
    manifest.coverage_contract?.version !== A3_TIKTOK_COVERAGE_CONTRACT_VERSION ||
    manifest.coverage_contract?.topic_count !== A3_TIKTOK_COVERAGE_CONTRACT_COUNT ||
    manifest.coverage_contract?.sha256 !== A3_TIKTOK_COVERAGE_CONTRACT_SHA256
  )
    addError(errors, "A3 manifest must retain the pinned coverage contract version/count/hash.");
  if (
    manifest.qualified_unique_official_source_count < 15 ||
    manifest.qualified_unique_official_source_count > 25 ||
    manifest.source_count_target !== "15_TO_25"
  )
    addError(
      errors,
      "A3 manifest must report 15 to 25 qualified official sources and the 15_TO_25 target.",
    );
  if (
    manifest.evaluation_targets?.held_out_scenarios !== A3_TIKTOK_HELD_OUT_SCENARIO_COUNT ||
    manifest.evaluation_targets?.retrieval_tests !== A3_TIKTOK_RETRIEVAL_TEST_COUNT
  )
    addError(errors, "A3 manifest must pin the 10-scenario and 5-retrieval evaluation targets.");
  if (
    !Array.isArray(manifest.canonical_artifacts) ||
    manifest.canonical_artifacts.length !== canonicalArtifactFiles.length
  ) {
    addError(errors, "A3 manifest must hash every canonical JSONL artifact exactly once.");
    return manifest;
  }
  for (const [index, artifact] of manifest.canonical_artifacts.entries()) {
    const fileName = canonicalArtifactFiles[index];
    if (artifact?.file !== fileName)
      addError(errors, "A3 manifest canonical artifact order or names have drifted.");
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
    addError(errors, "A3 manifest content hash has drifted.");
  if (
    !/Canonical JSONL artifacts only/i.test(manifest.manifest_boundary?.included ?? "") ||
    !/self-reference cycle/i.test(manifest.manifest_boundary?.excluded ?? "")
  )
    addError(errors, "A3 manifest must explain its JSONL-only and self-reference boundary.");
  for (const fileName of canonicalArtifactFiles)
    if (manifest.counts?.[fileName.replace(/\.jsonl$/, "")] !== datasets[fileName].rows.length)
      addError(
        errors,
        `Manifest count ${fileName.replace(/\.jsonl$/, "")} does not match actual dataset.`,
      );
  return manifest;
}

export async function validateLaneAA3TikTok(directory = defaultDirectory) {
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
        addError(errors, `${query.query_id} references an unknown A3 official result source.`);
      else if (!sourceById.get(sourceId).discovery_query_ids?.includes(query.query_id))
        addError(
          errors,
          `${query.query_id} and ${sourceId} do not have reciprocal discovery references.`,
        );
    }
  const a0 = await readA0(errors);
  validateCrossPack(errors, datasets["cross_pack_references.jsonl"].rows, a0);
  const claimById = validateClaimsEvidenceQualifications(errors, datasets, sourceById);
  validateCoverage(errors, datasets, sourceById, claimById);
  validateMappings(errors, datasets["platform_metric_mappings.jsonl"].rows, claimById, a0);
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
  const result = await validateLaneAA3TikTok(directory);
  if (result.errors.length) {
    console.error("Lane A A3 TikTok validation failed:");
    for (const error of result.errors) console.error(`- ${error}`);
    process.exitCode = 1;
  } else {
    console.log("Lane A A3 TikTok validation passed.");
    console.log(
      `Counts: ${Object.entries(result.counts)
        .map(([key, value]) => `${key}=${value}`)
        .join("; ")}.`,
    );
    console.log(`Release: CANDIDATE/IN_PROGRESS; manifest_hash=${result.manifestHash}.`);
  }
}
