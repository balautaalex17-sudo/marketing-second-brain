import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  A10_SECONDARY_PLATFORMS_CONTRACT_COUNT,
  A10_SECONDARY_PLATFORMS_CONTRACT_SHA256,
  A10_SECONDARY_PLATFORMS_CONTRACT_VERSION,
  atomicCoverageDefinitions,
} from "../lib/marketing-core/lane-a/a10-secondary-platforms-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defaultBundle = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a10");
const bundle = path.resolve(process.argv[2] ?? defaultBundle);
const sha256 = (value) => createHash("sha256").update(value).digest("hex");

const artifactFiles = [
  "search_queries.jsonl",
  "sources.jsonl",
  "platform_profiles.jsonl",
  "capability_matrix.jsonl",
  "cross_pack_references.jsonl",
  "platform_metric_mappings.jsonl",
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

const expectedSourcePins = [
  [
    "MC-A10-SRC-001",
    "Pinterest",
    "Create campaigns and ad groups",
    "https://developers.pinterest.com/docs/work-with-ads/create-campaigns-and-ad-groups/",
    "PINTEREST_API_V5_CURRENT_2026-08-22",
  ],
  [
    "MC-A10-SRC-002",
    "Pinterest",
    "Campaign objective",
    "https://help.pinterest.com/en/business/article/campaign-objective",
    "PINTEREST_BUSINESS_HELP_CURRENT_2026-08-22",
  ],
  [
    "MC-A10-SRC-003",
    "Pinterest",
    "Track conversion events in the API",
    "https://developers.pinterest.com/docs/track-conversions/track-conversions-in-the-api/",
    "PINTEREST_API_V5_CONVERSIONS_CURRENT_2026-08-22",
  ],
  [
    "MC-A10-SRC-004",
    "Pinterest",
    "Ads reporting",
    "https://developers.pinterest.com/docs/analytics-and-reports/ads-reporting/",
    "PINTEREST_API_V5_REPORTING_CURRENT_2026-08-22",
  ],
  [
    "MC-A10-SRC-005",
    "Pinterest",
    "Set up authentication and authorization",
    "https://developers.pinterest.com/docs/getting-started/set-up-authentication-and-authorization/",
    "PINTEREST_API_V5_OAUTH_CURRENT_2026-08-22",
  ],
  [
    "MC-A10-SRC-006",
    "Pinterest",
    "Rate limits",
    "https://developers.pinterest.com/docs/reference/rate-limits/",
    "PINTEREST_API_V5_RATE_LIMITS_CURRENT_2026-08-22",
  ],
  [
    "MC-A10-SRC-007",
    "Pinterest",
    "Advertising guidelines",
    "https://policy.pinterest.com/en/advertising-guidelines",
    "PINTEREST_ADVERTISING_GUIDELINES_CURRENT_2026-08-22",
  ],
  [
    "MC-A10-SRC-008",
    "Reddit",
    "Set Up a Campaign",
    "https://ads-api.reddit.com/docs/v3/guides/programs/campaign/campaign-setup",
    "REDDIT_ADS_API_V3_CURRENT_2026-08-22",
  ],
  [
    "MC-A10-SRC-009",
    "Reddit",
    "Audience Manager",
    "https://business.reddithelp.com/articles/Knowledge/Audience-Manager",
    "REDDIT_ADS_HELP_CURRENT_2026-08-22",
  ],
  [
    "MC-A10-SRC-010",
    "Reddit",
    "About the Conversions API",
    "https://business.reddithelp.com/articles/Knowledge/Conversions-API",
    "REDDIT_CAPI_V3_CURRENT_2026-08-22",
  ],
  [
    "MC-A10-SRC-011",
    "Reddit",
    "Attribution",
    "https://business.reddithelp.com/articles/Knowledge/Web-Attribution-Overview",
    "REDDIT_WEB_ATTRIBUTION_CURRENT_2026-08-22",
  ],
  [
    "MC-A10-SRC-012",
    "Reddit",
    "Authenticate Your Developer Application",
    "https://ads-api.reddit.com/docs/v3/authenticate-your-developer-application",
    "REDDIT_ADS_API_V3_CURRENT_2026-08-22",
  ],
  [
    "MC-A10-SRC-013",
    "Reddit",
    "Rate Limiting",
    "https://ads-api.reddit.com/docs/v3/guides/quick-start/rate-limiting",
    "REDDIT_ADS_API_V3_RATE_LIMITS_2026-08-22",
  ],
  [
    "MC-A10-SRC-014",
    "Reddit",
    "Conversion Events",
    "https://business.reddithelp.com/articles/Knowledge/supported-conversion-events",
    "REDDIT_CONVERSION_EVENTS_CURRENT_2026-08-22",
  ],
  [
    "MC-A10-SRC-015",
    "Pinterest",
    "Set up targets for your ads",
    "https://developers.pinterest.com/docs/work-with-targets-and-audiences/set-up-targets-for-your-ads/",
    "PINTEREST_API_V5_TARGETING_CURRENT_2026-08-22",
  ],
  [
    "MC-A10-SRC-016",
    "Pinterest",
    "Review ad specs",
    "https://help.pinterest.com/en/business/article/pinterest-product-specs",
    "PINTEREST_BUSINESS_AD_SPECS_CURRENT_2026-08-22",
  ],
  [
    "MC-A10-SRC-017",
    "Pinterest",
    "Create and manage A/B tests",
    "https://help.pinterest.com/en/business/article/create-and-manage-ab-tests",
    "PINTEREST_BUSINESS_AB_TESTS_CURRENT_2026-08-22",
  ],
  [
    "MC-A10-SRC-018",
    "Pinterest",
    "Campaign structure",
    "https://help.pinterest.com/en/business/article/campaign-structure",
    "PINTEREST_BUSINESS_CAMPAIGN_STRUCTURE_CURRENT_2026-08-22",
  ],
  [
    "MC-A10-SRC-019",
    "Reddit",
    "Get A Report",
    "https://ads-api.reddit.com/docs/v3/api/get-a-report",
    "REDDIT_ADS_API_V3_REPORTING_CURRENT_2026-08-22",
  ],
  [
    "MC-A10-SRC-020",
    "Reddit",
    "Reddit Split Testing | Self-serve A/B testing for all advertisers",
    "https://www.business.reddit.com/blog/split-testing",
    "REDDIT_SPLIT_TESTING_CURRENT_2026-08-22",
  ],
  [
    "MC-A10-SRC-021",
    "Reddit",
    "Campaign Objective Migration",
    "https://ads-api.reddit.com/docs/v3/guides/programs/campaign/campaign-objective-migration",
    "REDDIT_ADS_API_V3_OBJECTIVE_MIGRATION_CURRENT_2026-08-22",
  ],
  [
    "MC-A10-SRC-022",
    "Reddit",
    "How to Amplify Organic Wins on Reddit with Paid Promotion",
    "https://www.business.reddit.com/learning-hub/articles/promote-organic-reddit-posts",
    "REDDIT_ORGANIC_PROMOTION_CURRENT_2026-08-22",
  ],
];

const expectedA0Records = new Set([
  "MC-A0-EVT-CLICK",
  "MC-A0-EVT-LANDING_PAGE_VISIT",
  "MC-A0-EVT-LEAD",
  "MC-A0-EVT-SIGNUP",
  "MC-A0-EVT-PURCHASE",
  "MC-A0-ATT-CLICK_THROUGH",
  "MC-A0-ATT-VIEW_THROUGH",
  "MC-A0-ATT-PLATFORM_REPORTING",
  "MC-A0-ATT-INCREMENTALITY",
]);

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function exactCanonicalUrlKey(value) {
  assert(
    typeof value === "string" && value.length > 0 && value.trim() === value,
    "Invalid exact canonical URL",
  );
  const parsed = new URL(value);
  assert(
    parsed.protocol === "https:" || parsed.protocol === "http:",
    "Unsupported canonical URL protocol",
  );
  return value;
}

async function readJsonl(filePath) {
  const body = await readFile(filePath, "utf8");
  assert(body.endsWith("\n"), `${path.basename(filePath)} must end with a newline`);
  return body
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .map((line, index) => {
      try {
        return JSON.parse(line);
      } catch (error) {
        throw new Error(
          `${path.basename(filePath)} line ${index + 1} is not valid JSON: ${error.message}`,
        );
      }
    });
}

async function readJsonlIfPresent(filePath) {
  try {
    return await readJsonl(filePath);
  } catch (error) {
    if (error && error.code === "ENOENT") return [];
    throw error;
  }
}

function assertUnique(records, field, label) {
  const values = records.map((record) => record[field]);
  assert(
    values.every((value) => typeof value === "string" && value.length > 0),
    `${label} has a missing ${field}`,
  );
  assert(new Set(values).size === values.length, `${label} has duplicate ${field}`);
}

const data = Object.fromEntries(
  await Promise.all(
    artifactFiles.map(async (fileName) => [fileName, await readJsonl(path.join(bundle, fileName))]),
  ),
);
const manifestBody = await readFile(path.join(bundle, "subpack_manifest.json"), "utf8");
const manifest = JSON.parse(manifestBody);

const searchQueries = data["search_queries.jsonl"];
const sources = data["sources.jsonl"];
const profiles = data["platform_profiles.jsonl"];
const capabilities = data["capability_matrix.jsonl"];
const crossPackReferences = data["cross_pack_references.jsonl"];
const mappings = data["platform_metric_mappings.jsonl"];
const coverage = data["coverage_matrix.jsonl"];
const lifecycle = data["lifecycle_records.jsonl"];
const claims = data["claims.jsonl"];
const evidence = data["evidence.jsonl"];
const qualifications = data["qualifications.jsonl"];
const challenges = data["challenge_records.jsonl"];
const scenarios = data["held_out_scenarios.jsonl"];
const retrievalSpecs = data["retrieval_specs.jsonl"];
const retrievalTests = data["retrieval_tests.jsonl"];

assert(manifest.subpack === "A10", "Manifest subpack must be A10");
assert(manifest.release_state === "CANDIDATE", "A10 must remain a candidate");
assert(
  manifest.implementation_state === "IN_PROGRESS",
  "A10 implementation state must remain IN_PROGRESS",
);
assert(
  manifest.coverage_contract.version === A10_SECONDARY_PLATFORMS_CONTRACT_VERSION,
  "Coverage contract version mismatch",
);
assert(
  manifest.coverage_contract.topic_count === A10_SECONDARY_PLATFORMS_CONTRACT_COUNT,
  "Coverage contract topic count mismatch",
);
assert(
  manifest.coverage_contract.sha256 === A10_SECONDARY_PLATFORMS_CONTRACT_SHA256,
  "Coverage contract hash mismatch",
);

const directoryFiles = (await readdir(bundle)).sort();
const expectedDirectoryFiles = [...artifactFiles, "subpack_manifest.json"].sort();
assert(
  JSON.stringify(directoryFiles) === JSON.stringify(expectedDirectoryFiles),
  "A10 output contains unexpected, missing, or non-JSONL artifacts",
);
assert(
  directoryFiles.every(
    (fileName) => fileName.endsWith(".jsonl") || fileName === "subpack_manifest.json",
  ),
  "A10 output must be JSONL-only plus its JSON manifest",
);

assert(sources.length === 22, "A10 must contain exactly 22 qualified first-party sources");
assert(claims.length === 31, "A10 must contain exactly 31 atomic claims");
assert(profiles.length === 6, "A10 must record two included and four deferred platforms");
assert(capabilities.length === 26, "A10 capability matrix count changed unexpectedly");
assert(mappings.length === 10, "A10 mapping count changed unexpectedly");
assert(lifecycle.length === 5, "A10 lifecycle count changed unexpectedly");
assert(evidence.length === 44, "A10 evidence chain count changed unexpectedly");
assert(
  qualifications.length === claims.length,
  "Every claim needs one claim-specific qualification",
);
assert(challenges.length === claims.length, "Every claim needs a truthful challenge record");
assert(
  scenarios.length === 10 && retrievalTests.length === 10,
  "A10 held-out and retrieval-test counts changed unexpectedly",
);
assert(retrievalSpecs.length === 4, "A10 retrieval specification count changed unexpectedly");

for (const [records, field, label] of [
  [searchQueries, "query_id", "search queries"],
  [sources, "source_id", "sources"],
  [profiles, "platform_profile_id", "platform profiles"],
  [capabilities, "capability_id", "capabilities"],
  [crossPackReferences, "cross_pack_reference_id", "cross-pack references"],
  [mappings, "mapping_id", "mappings"],
  [coverage, "coverage_topic_id", "coverage"],
  [lifecycle, "lifecycle_id", "lifecycle"],
  [claims, "claim_id", "claims"],
  [evidence, "evidence_id", "evidence"],
  [qualifications, "qualification_id", "qualifications"],
  [challenges, "challenge_id", "challenges"],
  [scenarios, "scenario_id", "scenarios"],
  [retrievalSpecs, "retrieval_spec_id", "retrieval specs"],
  [retrievalTests, "retrieval_test_id", "retrieval tests"],
]) {
  assertUnique(records, field, label);
}

const sourceById = new Map(sources.map((source) => [source.source_id, source]));
const queryById = new Map(searchQueries.map((query) => [query.query_id, query]));
const expectedSourceByRef = new Map(
  expectedSourcePins.map(([sourceId], index) => [
    `A10-${String(index + 1).padStart(3, "0")}`,
    sourceId,
  ]),
);
for (const [sourceId, platform, title, canonicalUrl, version] of expectedSourcePins) {
  const source = sourceById.get(sourceId);
  assert(source, `Missing pinned source ${sourceId}`);
  assert(
    source.platform === platform &&
      source.publisher === platform &&
      source.title === title &&
      source.canonical_url === canonicalUrl &&
      source.api_or_product_version === version,
    `${sourceId} has a stale, fabricated, or semantically incomplete source pin`,
  );
  assert(
    exactCanonicalUrlKey(source.canonical_url) === source.canonical_url,
    `${sourceId} canonical URL identity changed`,
  );
  assert(
    !new URL(source.canonical_url).hash,
    `${sourceId} canonical URL must not contain a fragment`,
  );
  assert(
    typeof source.exact_locator === "string" && source.exact_locator.length >= 80,
    `${sourceId} lacks an exact operational locator`,
  );
  assert(source.rights_status === "REFERENCE_ONLY", `${sourceId} must remain REFERENCE_ONLY`);
  assert(
    source.workflow_state === "DISCOVERY_AND_LOCATOR_CHECKED",
    `${sourceId} workflow state is unsafe`,
  );
  assert(
    source.access_authentication_status === "PUBLIC_OFFICIAL_DOCUMENTATION",
    `${sourceId} access status changed`,
  );
  if (sourceId === "MC-A10-SRC-022") {
    assert(
      source.published_or_updated_at === "2025-07-24" &&
        source.published_or_updated_at_note === "EXACT_DATE_STATED_BY_PUBLISHER",
      `${sourceId} must preserve its exact stated publication date`,
    );
  } else {
    assert(source.published_or_updated_at === null, `${sourceId} invents an unsupported page date`);
    assert(
      source.published_or_updated_at_note.includes("no date is inferred"),
      `${sourceId} must explain its null date`,
    );
  }
  const permissions = source.permissions;
  assert(
    permissions.store_metadata === true &&
      permissions.store_original_summary === true &&
      permissions.store_short_excerpt === false &&
      permissions.store_full_text === false &&
      permissions.create_embeddings === false &&
      permissions.fine_tune === false &&
      permissions.redistribute === false &&
      permissions.commercial_internal_use === false,
    `${sourceId} violates the REFERENCE_ONLY rights boundary`,
  );
  assert(source.discovery_query_ids.length === 1, `${sourceId} must have one discovery query`);
  const query = queryById.get(source.discovery_query_ids[0]);
  assert(
    query?.query_kind === "SOURCE_DISCOVERY",
    `${sourceId} query must remain source discovery`,
  );
  assert(
    query?.challenge_execution_status === "NOT_APPLICABLE_SOURCE_DISCOVERY_ONLY",
    `${sourceId} discovery query fabricates challenge execution`,
  );
}
assert(
  new Set(sources.map((source) => exactCanonicalUrlKey(source.canonical_url))).size === 22,
  "A10 exact canonical source URLs must be unique",
);

const included = profiles.filter(
  (profile) => profile.coverage_status === "MINIMUM_VIABLE_OFFICIAL_PACK",
);
const deferred = profiles.filter(
  (profile) => profile.coverage_status === "DEFERRED_WITH_RATIONALE",
);
assert(
  JSON.stringify(included.map((profile) => profile.platform).sort()) ===
    JSON.stringify(["Pinterest", "Reddit"]),
  "A10 must include exactly Pinterest and Reddit",
);
assert(
  JSON.stringify(deferred.map((profile) => profile.platform).sort()) ===
    JSON.stringify(["Amazon Ads", "Apple Search Ads", "Snapchat", "X"]),
  "A10 deferred platform set changed",
);
for (const profile of deferred) {
  assert(
    profile.source_ids.length === 0,
    `${profile.platform} deferred profile must not cite mechanics sources`,
  );
  assert(
    profile.mechanics_claim_status === "NO_MECHANICS_CLAIM_CREATED",
    `${profile.platform} deferred profile fabricates mechanics coverage`,
  );
  assert(
    profile.launch_relevance.length >= 80,
    `${profile.platform} deferred profile lacks rationale`,
  );
}
const deferredNames = new Set(deferred.map((profile) => profile.platform));
assert(
  !claims.some((claim) => deferredNames.has(claim.platform)),
  "Deferred platforms must have no mechanics claims",
);
assert(
  !capabilities.some((capability) => deferredNames.has(capability.platform)),
  "Deferred platforms must have no capability mechanics",
);

const requiredCapabilities = new Set([
  "HIERARCHY",
  "OBJECTIVES",
  "FORMATS",
  "TARGETING",
  "BUDGET_BID",
  "PIXEL_OR_CONVERSIONS_API_DEDUP",
  "REPORTING",
  "ATTRIBUTION",
  "EXPERIMENTS",
  "API_AUTH_VERSION",
  "RATE_LIMITS",
  "POLICY",
  "ORGANIC_RELATIONSHIP",
]);
for (const platform of ["Pinterest", "Reddit"]) {
  const platformCapabilities = capabilities.filter(
    (capability) => capability.platform === platform,
  );
  assert(
    requiredCapabilities.size === platformCapabilities.length &&
      platformCapabilities.every((capability) => requiredCapabilities.has(capability.capability)),
    `${platform} minimum viable capability pack is incomplete`,
  );
  for (const capability of platformCapabilities) {
    assert(
      sourceById.get(capability.source_id)?.platform === platform,
      `${platform} capability cross-wires another platform's source`,
    );
  }
}
const capabilityByKey = new Map(
  capabilities.map((capability) => [`${capability.platform}:${capability.capability}`, capability]),
);
for (const [key, sourceId] of [
  ["Pinterest:FORMATS", "MC-A10-SRC-016"],
  ["Pinterest:TARGETING", "MC-A10-SRC-015"],
  ["Pinterest:REPORTING", "MC-A10-SRC-004"],
  ["Pinterest:ATTRIBUTION", "MC-A10-SRC-004"],
  ["Pinterest:EXPERIMENTS", "MC-A10-SRC-017"],
  ["Pinterest:ORGANIC_RELATIONSHIP", "MC-A10-SRC-018"],
  ["Reddit:REPORTING", "MC-A10-SRC-019"],
  ["Reddit:ATTRIBUTION", "MC-A10-SRC-011"],
  ["Reddit:EXPERIMENTS", "MC-A10-SRC-020"],
  ["Reddit:POLICY", "MC-A10-SRC-008"],
  ["Reddit:ORGANIC_RELATIONSHIP", "MC-A10-SRC-022"],
]) {
  assert(
    capabilityByKey.get(key)?.source_id === sourceId,
    `${key} is missing its required exact first-party capability source`,
  );
}
const redditPolicyCapability = capabilityByKey.get("Reddit:POLICY");
assert(
  redditPolicyCapability?.status === "LIMITED_TO_POLICY_APPLICABILITY_AND_REVIEW" &&
    redditPolicyCapability.boundary?.includes("does not supply policy-clause coverage"),
  "Reddit policy capability must remain limited to applicability and review",
);

assert(crossPackReferences.length === expectedA0Records.size, "A10 A0 reference count changed");
assert(
  crossPackReferences.every(
    (reference) =>
      reference.source_subpack === "A0" &&
      expectedA0Records.has(reference.source_record_id) &&
      reference.relationship === "USES_VERSIONED_CANONICAL_BOUNDARY",
  ),
  "A10 cross-pack references contain an unknown or unsafe A0 record",
);

const evidenceById = new Map(evidence.map((record) => [record.evidence_id, record]));
const claimById = new Map(claims.map((claim) => [claim.claim_id, claim]));
const qualificationByClaim = new Map(qualifications.map((record) => [record.claim_id, record]));
const challengeByClaim = new Map(challenges.map((record) => [record.claim_id, record]));
const coverageByClaim = new Map(coverage.map((record) => [record.claim_id, record]));

for (const definition of atomicCoverageDefinitions) {
  const claimId = `MC-A10-CLM-${definition.suffix}`;
  const claim = claimById.get(claimId);
  assert(claim, `Missing claim ${claimId}`);
  assert(
    claim.topic === definition.topic &&
      claim.platform === definition.platform &&
      claim.statement === definition.statement,
    `${claimId} no longer matches the frozen atomic coverage contract`,
  );
  const expectedEvidenceIds = definition.source_refs.map(
    (_, index) => `MC-A10-EVD-${definition.suffix}-${String(index + 1).padStart(2, "0")}`,
  );
  assert(
    JSON.stringify(claim.supporting_evidence_ids) === JSON.stringify(expectedEvidenceIds),
    `${claimId} evidence sequence changed`,
  );
  assert(
    claim.review_status === "PENDING_HUMAN_REVIEW" && claim.memory_state === "UNVERIFIED",
    `${claimId} was promoted without human review`,
  );
  assert(claim.confidence <= 0.95, `${claimId} exceeds the official-mechanics confidence ceiling`);
  assert(
    claim.source_id === evidenceById.get(expectedEvidenceIds[0])?.source_id,
    `${claimId} primary source and evidence disagree`,
  );

  definition.source_refs.forEach((sourceRef, index) => {
    const evidenceRecord = evidenceById.get(expectedEvidenceIds[index]);
    const expectedSourceId = sourceRef.startsWith("A10-")
      ? expectedSourceByRef.get(sourceRef)
      : sourceRef.slice("A0:".length);
    assert(evidenceRecord?.claim_id === claimId, `${claimId} has evidence linked to another claim`);
    assert(
      evidenceRecord?.source_id === expectedSourceId,
      `${claimId} has a claim-source swap or platform cross-wire`,
    );
    assert(
      evidenceRecord?.rights_check_passed === true &&
        evidenceRecord?.original_paraphrase_only === true,
      `${claimId} evidence violates rights controls`,
    );
    if (sourceRef.startsWith("A10-")) {
      const source = sourceById.get(expectedSourceId);
      assert(
        evidenceRecord.source_version_id === source.source_version_id,
        `${claimId} evidence source version drifted`,
      );
      assert(
        evidenceRecord.exact_locator === source.exact_locator,
        `${claimId} evidence locator drifted from its source`,
      );
      assert(
        definition.platform === "Cross-platform" || source.platform === definition.platform,
        `${claimId} cross-wires ${source.platform} evidence`,
      );
    } else {
      assert(
        expectedA0Records.has(expectedSourceId),
        `${claimId} references an unapproved A0 record`,
      );
    }
  });

  const qualification = qualificationByClaim.get(claimId);
  assert(
    qualification && qualification.qualification.length >= 80,
    `${claimId} lacks a claim-specific qualification`,
  );
  assert(
    JSON.stringify(qualification.supporting_evidence_ids) === JSON.stringify(expectedEvidenceIds),
    `${claimId} qualification evidence drifted`,
  );

  const challenge = challengeByClaim.get(claimId);
  assert(challenge, `${claimId} lacks a challenge record`);
  assert(
    challenge.challenge_query_ids.length === 0,
    `${claimId} fabricates traceable challenge query evidence`,
  );
  assert(
    challenge.discovery_queries_are_not_challenge_evidence === true,
    `${claimId} conflates discovery with challenge execution`,
  );
  assert(
    challenge.counterevidence_search_done === false &&
      challenge.null_result_search_done === false &&
      challenge.failed_replication_search_done === false &&
      challenge.boundary_conditions_search_done === false &&
      challenge.challenge_search_status === "NOT_EXECUTED_WITHOUT_TRACEABLE_CHALLENGE_SEARCH" &&
      challenge.result === "PENDING_TRACEABLE_CHALLENGE_SEARCH",
    `${claimId} fabricates completed challenge execution`,
  );
  const expectedDiscoveryQueries = definition.source_refs
    .filter((sourceRef) => sourceRef.startsWith("A10-"))
    .map((sourceRef) => `MC-A10-QRY-${sourceRef.slice(-3)}`);
  assert(
    JSON.stringify(challenge.discovery_query_ids) === JSON.stringify(expectedDiscoveryQueries),
    `${claimId} discovery-query provenance changed`,
  );

  const coverageRecord = coverageByClaim.get(claimId);
  assert(
    coverageRecord?.area === definition.topic &&
      coverageRecord?.platform === definition.platform &&
      coverageRecord?.atomic_requirement === definition.requirement &&
      JSON.stringify(coverageRecord?.evidence_ids) === JSON.stringify(expectedEvidenceIds),
    `${claimId} coverage record is incomplete or cross-wired`,
  );
}

const internalAttributionBoundary = claimById.get("MC-A10-CLM-022");
assert(
  internalAttributionBoundary?.source_id === "MC-A0-ATT-PLATFORM_REPORTING" &&
    evidenceById.get(internalAttributionBoundary.supporting_evidence_ids[0])?.source_id ===
      "MC-A0-ATT-PLATFORM_REPORTING",
  "MC-A10-CLM-022 internal attribution boundary must be owned primarily by A0",
);
assert(
  internalAttributionBoundary.supporting_evidence_ids
    .map((evidenceId) => evidenceById.get(evidenceId)?.source_id)
    .includes("MC-A10-SRC-004") &&
    internalAttributionBoundary.supporting_evidence_ids
      .map((evidenceId) => evidenceById.get(evidenceId)?.source_id)
      .includes("MC-A10-SRC-011"),
  "MC-A10-CLM-022 must retain Pinterest and Reddit official supporting mechanics",
);
const serializedCandidateText = JSON.stringify({ claims, scenarios, retrievalTests });
assert(
  !/Pinterest[^"\n]{0,120}\bPixel\b/i.test(serializedCandidateText),
  "Pinterest measurement terminology must use Pinterest Tag, not Pinterest Pixel",
);
assert(
  !/(4 out of 5|25% increase|higher ROAS|performance lift)/i.test(
    JSON.stringify(claims.filter((claim) => claim.topic === "REDDIT_EXPERIMENTS")),
  ),
  "Reddit experiment claim must exclude vendor performance claims",
);

for (const mapping of mappings) {
  const source = sourceById.get(mapping.source_id);
  const claim = claimById.get(mapping.mechanics_claim_id);
  assert(source && claim, `${mapping.mapping_id} lacks its direct source or claim`);
  assert(
    source.platform === mapping.platform,
    `${mapping.mapping_id} cross-wires another platform's source`,
  );
  assert(
    mapping.mechanics_evidence_ids.length > 0,
    `${mapping.mapping_id} lacks direct mechanics evidence`,
  );
  for (const evidenceId of mapping.mechanics_evidence_ids) {
    const evidenceRecord = evidenceById.get(evidenceId);
    assert(
      evidenceRecord?.claim_id === mapping.mechanics_claim_id &&
        evidenceRecord?.source_id === mapping.source_id,
      `${mapping.mapping_id} direct evidence does not match its claim and source`,
    );
  }
  assert(
    mapping.canonical_id !== "MC-A0-ATT-INCREMENTALITY",
    `${mapping.mapping_id} maps platform reporting to incrementality`,
  );
}

const mappingByTerm = new Map(
  mappings.map((mapping) => [`${mapping.platform}:${mapping.provider_term}`, mapping]),
);
const outboundClick = mappingByTerm.get("Pinterest:Outbound click");
assert(
  outboundClick?.canonical_id === "MC-A0-EVT-CLICK",
  "Pinterest outbound click must map narrowly to canonical click",
);
assert(
  outboundClick?.canonical_id !== "MC-A0-EVT-LANDING_PAGE_VISIT",
  "Click must not map to landing-page visit",
);
const checkout = mappingByTerm.get("Pinterest:Checkout");
assert(
  checkout?.canonical_id === null &&
    checkout?.conditional_canonical_id === "MC-A0-EVT-PURCHASE" &&
    checkout?.mapping_status === "CONDITIONAL_BUSINESS_MAPPING" &&
    checkout?.source_id === "MC-A10-SRC-003" &&
    checkout?.mechanics_claim_id === "MC-A10-CLM-009",
  "Pinterest Checkout must map conditionally to canonical Purchase from its exact event source",
);
for (const field of [
  "completed transaction rule",
  "immutable transaction identity",
  "amount",
  "currency",
  "event-definition version",
]) {
  assert(checkout.required_business_evidence.includes(field), `Pinterest Checkout lacks ${field}`);
}
const pageVisit = mappingByTerm.get("Reddit:PageVisit");
assert(
  pageVisit?.canonical_id === null &&
    pageVisit?.conditional_canonical_id === "MC-A0-EVT-LANDING_PAGE_VISIT",
  "Reddit PageVisit must remain conditional on an owned-property visit rule",
);
const lead = mappingByTerm.get("Reddit:Lead");
assert(
  lead?.canonical_id === null && lead?.conditional_canonical_id === "MC-A0-EVT-LEAD",
  "Reddit Lead must not map to qualified lead",
);
assert(
  lead?.conditional_canonical_id !== "MC-A0-EVT-QUALIFIED_LEAD",
  "Reddit Lead must not become qualified lead",
);
const signup = mappingByTerm.get("Reddit:Sign Up");
assert(
  signup?.canonical_id === null && signup?.conditional_canonical_id === "MC-A0-EVT-SIGNUP",
  "Reddit Sign Up must remain conditional and distinct from activation",
);
const purchase = mappingByTerm.get("Reddit:Purchase");
assert(
  purchase?.canonical_id === null && purchase?.conditional_canonical_id === "MC-A0-EVT-PURCHASE",
  "Provider Purchase must not map directly to canonical purchase",
);
for (const field of [
  "completed transaction rule",
  "immutable transaction identity",
  "amount",
  "currency",
  "event-definition version",
]) {
  assert(
    purchase.required_business_evidence.includes(field),
    `Provider Purchase mapping lacks ${field}`,
  );
}
for (const term of ["Pinterest:Pinterest API analytics", "Reddit:Attributed conversion"]) {
  assert(
    mappingByTerm.get(term)?.canonical_id === "MC-A0-ATT-PLATFORM_REPORTING",
    `${term} must remain platform reporting`,
  );
}

const scheduledObjectives = lifecycle.find(
  (record) => record.surface === "Campaign objective enums",
);
assert(
  scheduledObjectives?.lifecycle_state === "SCHEDULED_CHANGE" &&
    scheduledObjectives?.effective_at === null &&
    scheduledObjectives?.source_id === "MC-A10-SRC-021" &&
    scheduledObjectives?.supporting_source_ids?.includes("MC-A10-SRC-008") &&
    scheduledObjectives?.contradiction_status === "UNRESOLVED_OFFICIAL_DATE_CONTRADICTION" &&
    JSON.stringify(scheduledObjectives?.candidate_dates) ===
      JSON.stringify(["2026-09-21", "2026-09-30"]) &&
    scheduledObjectives?.revalidation_required === true,
  "Reddit objective lifecycle pin changed",
);
const scheduledHour = lifecycle.find((record) => record.surface === "HOUR reporting breakdown");
assert(
  scheduledHour?.lifecycle_state === "SCHEDULED_RANGE_LIMIT" &&
    scheduledHour?.effective_at === "2026-10-30" &&
    scheduledHour?.source_id === "MC-A10-SRC-019",
  "Reddit HOUR lifecycle pin changed",
);

for (const scenario of scenarios) {
  assert(
    scenario.status === "HELD_OUT_NOT_EXECUTED",
    `${scenario.scenario_id} fabricates held-out execution`,
  );
  assert(
    scenario.required_claim_ids.every((claimId) => claimById.has(claimId)),
    `${scenario.scenario_id} references an unknown claim`,
  );
}
for (const test of retrievalTests) {
  assert(
    test.offline_status === "VALIDATED_BY_DETERMINISTIC_BUNDLE_VALIDATOR",
    `${test.retrieval_test_id} offline status changed`,
  );
  assert(
    test.live_execution_status === "NOT_EXECUTED_EMPTY_DATABASE_AND_NO_AUTHORIZED_IMPORT",
    `${test.retrieval_test_id} fabricates live execution`,
  );
  assert(
    test.expected_record_ids.every((claimId) => claimById.has(claimId)),
    `${test.retrieval_test_id} references an unknown claim`,
  );
}

const canonicalArtifacts = manifest.canonical_artifacts;
assert(
  canonicalArtifacts.length === artifactFiles.length,
  "Manifest canonical artifact count mismatch",
);
for (const fileName of artifactFiles) {
  const artifact = canonicalArtifacts.find((record) => record.file === fileName);
  assert(artifact, `Manifest omits ${fileName}`);
  const body = await readFile(path.join(bundle, fileName), "utf8");
  assert(artifact.records === data[fileName].length, `${fileName} manifest record count mismatch`);
  assert(artifact.sha256 === sha256(body), `${fileName} manifest hash mismatch`);
  assert(
    manifest.counts[fileName.replace(/\.jsonl$/, "")] === data[fileName].length,
    `${fileName} manifest counts map mismatch`,
  );
}
const expectedContentHash = sha256(
  canonicalArtifacts.map((artifact) => `${artifact.file}:${artifact.sha256}`).join("\n"),
);
assert(manifest.content_hash === expectedContentHash, "A10 manifest content hash mismatch");

const laneRoot = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a");
const supportingPacks = ["a6", "a7", "a8", "a9"];
const priorSupportingSources = (
  await Promise.all(
    supportingPacks.map((pack) => readJsonlIfPresent(path.join(laneRoot, pack, "sources.jsonl"))),
  )
).flat();
const priorSupportingClaims = (
  await Promise.all(
    supportingPacks.map((pack) => readJsonlIfPresent(path.join(laneRoot, pack, "claims.jsonl"))),
  )
).flat();
const priorLaneSources = (
  await Promise.all(
    Array.from({ length: 10 }, (_, index) =>
      readJsonlIfPresent(path.join(laneRoot, `a${index}`, "sources.jsonl")),
    ),
  )
).flat();
const expectedSupportingSources = [...priorSupportingSources, ...sources];
const expectedSupportingClaims = priorSupportingClaims.length + claims.length;
const expectedSupportingUnique = new Set(
  expectedSupportingSources.map((source) => exactCanonicalUrlKey(source.canonical_url)),
).size;
const expectedLaneUnique = new Set(
  [...priorLaneSources, ...sources].map((source) => exactCanonicalUrlKey(source.canonical_url)),
).size;
const supportingSnapshot = manifest.source_target_snapshot.supporting_batch;
assert(
  supportingSnapshot.prior_source_rows === priorSupportingSources.length &&
    supportingSnapshot.prior_claim_rows === priorSupportingClaims.length &&
    supportingSnapshot.a10_source_rows === sources.length &&
    supportingSnapshot.a10_claim_rows === claims.length &&
    supportingSnapshot.post_a10_source_rows === expectedSupportingSources.length &&
    supportingSnapshot.post_a10_unique_exact_canonical_urls === expectedSupportingUnique &&
    supportingSnapshot.post_a10_claim_rows === expectedSupportingClaims &&
    supportingSnapshot.source_upper_bound_overage ===
      Math.max(0, expectedSupportingSources.length - 55) &&
    supportingSnapshot.claim_upper_bound_overage === Math.max(0, expectedSupportingClaims - 100),
  "A10 supporting-batch source/claim totals are not dynamically reproducible",
);
const laneSnapshot = manifest.source_target_snapshot.total_lane;
assert(
  laneSnapshot.prior_source_rows === priorLaneSources.length &&
    laneSnapshot.prior_unique_exact_canonical_urls ===
      new Set(priorLaneSources.map((source) => exactCanonicalUrlKey(source.canonical_url))).size &&
    laneSnapshot.a10_source_rows === sources.length &&
    laneSnapshot.post_a10_unique_exact_canonical_urls === expectedLaneUnique &&
    laneSnapshot.upper_bound_overage === Math.max(0, expectedLaneUnique - 220),
  "A10 total-lane source totals are not dynamically reproducible",
);
assert(
  supportingSnapshot.canonical_url_identity_rule.includes(
    "without removing or sorting query strings",
  ) &&
    laneSnapshot.canonical_url_identity_rule.includes("without removing or sorting query strings"),
  "A10 source totals must preserve exact canonical URLs including query strings",
);
assert(
  manifest.supporting_batch_target_exception.includes("not release approval"),
  "Supporting-batch overage must remain a candidate evidence-quality exception",
);
assert(
  manifest.total_lane_target_exception.includes("does not authorize release or import"),
  "Lane source overage must not authorize release or import",
);

assert(
  manifest.qualified_unique_official_source_count === 22,
  "Manifest qualified source count mismatch",
);
assert(manifest.reused_internal_schema_record_count === 9, "Manifest A0 reference count mismatch");
assert(
  manifest.challenge_execution.source_discovery_queries_completed === 22 &&
    manifest.challenge_execution.traceable_challenge_searches_completed === 0 &&
    manifest.challenge_execution.challenge_records_pending === 31,
  "Manifest fabricates challenge execution or loses discovery provenance",
);
assert(
  JSON.stringify(manifest.included_platforms) === JSON.stringify(["Pinterest", "Reddit"]) &&
    JSON.stringify(manifest.deferred_platforms) ===
      JSON.stringify(["X", "Snapchat", "Apple Search Ads", "Amazon Ads"]),
  "Manifest platform scope changed",
);
for (const gate of [
  "PAID_MEDIA_EXPERT_REVIEW_PENDING",
  "RIGHTS_LEGAL_REVIEW_PENDING",
  "REDDIT_OBJECTIVE_DATE_REVALIDATION_PENDING",
  "RELEASE_OWNER_APPROVAL_PENDING",
  "PRODUCTION_IMPORT_APPROVAL_PENDING",
]) {
  assert(manifest.human_gates.includes(gate), `Manifest incorrectly clears ${gate}`);
}

console.log("Lane A A10 secondary-platform validation passed.");
console.log(`sources=${sources.length}`);
console.log(`platform_profiles=${profiles.length}`);
console.log(`claims=${claims.length}`);
console.log(`evidence=${evidence.length}`);
console.log(`mappings=${mappings.length}`);
console.log(`retrieval_tests=${retrievalTests.length}`);
console.log(`supporting_batch_sources=${supportingSnapshot.post_a10_source_rows}`);
console.log(`supporting_batch_claims=${supportingSnapshot.post_a10_claim_rows}`);
console.log(`content_hash=${manifest.content_hash}`);
