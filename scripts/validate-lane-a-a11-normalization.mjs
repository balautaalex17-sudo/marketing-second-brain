import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  A11_NORMALIZATION_CONTRACT_COUNT,
  A11_NORMALIZATION_CONTRACT_SHA256,
  A11_NORMALIZATION_CONTRACT_VERSION,
  canonicalApiConcepts,
  canonicalHierarchy,
  canonicalObjectiveClasses,
  hierarchyDefinitions,
  objectiveDefinitions,
  scenarioGuardrailRequirements,
  upstreamManifestPins,
} from "../lib/marketing-core/lane-a/a11-normalization-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const laneRoot = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a");
const defaultDirectory = path.join(laneRoot, "a11");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const canonicalArtifactFiles = [
  "input_manifest_pins.jsonl",
  "canonical_measurement_anchors.jsonl",
  "canonical_platform_hierarchy.jsonl",
  "platform_hierarchy_mappings.jsonl",
  "objective_mappings.jsonl",
  "event_mappings.jsonl",
  "metric_mappings.jsonl",
  "attribution_mappings.jsonl",
  "attribution_boundary_records.jsonl",
  "api_authentication_mappings.jsonl",
  "lifecycle_and_state_mappings.jsonl",
  "normalization_guardrails.jsonl",
  "held_out_scenarios.jsonl",
  "retrieval_specs.jsonl",
  "retrieval_tests.jsonl",
];
const mappingFiles = canonicalArtifactFiles.filter(
  (file) => !["input_manifest_pins.jsonl", "canonical_platform_hierarchy.jsonl"].includes(file),
);
const expectedPins = new Map(upstreamManifestPins);

function fail(message) {
  throw new Error(`Lane A A11 validation failed: ${message}`);
}
async function readJsonl(filePath) {
  const value = await readFile(filePath, "utf8");
  if (!value.endsWith("\n")) fail(`${path.basename(filePath)} must end with one newline`);
  return value
    .trim()
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}
function artifactPath(subpack, file) {
  return path.join(laneRoot, subpack.toLowerCase(), file);
}
function recordIdMatches(record, recordId) {
  return Object.values(record).some((value) => value === recordId);
}
async function loadUpstream() {
  const packs = new Map();
  for (const [subpack, expectedHash] of upstreamManifestPins) {
    const manifest = JSON.parse(
      await readFile(artifactPath(subpack, "subpack_manifest.json"), "utf8"),
    );
    if (manifest.content_hash !== expectedHash) fail(`${subpack} upstream manifest pin is stale`);
    packs.set(subpack, { manifest, artifactCache: new Map() });
  }
  return packs;
}
async function upstreamArtifactRows(packs, subpack, relativeArtifact) {
  const pack = packs.get(subpack);
  if (!pack) fail(`unknown upstream subpack ${subpack}`);
  if (!pack.artifactCache.has(relativeArtifact)) {
    const absolute = path.join(root, relativeArtifact);
    let rows;
    if (relativeArtifact.endsWith(".json")) rows = [JSON.parse(await readFile(absolute, "utf8"))];
    else rows = await readJsonl(absolute);
    pack.artifactCache.set(relativeArtifact, rows);
  }
  return pack.artifactCache.get(relativeArtifact);
}
async function validateProvenance(packs, record, file) {
  if (!Array.isArray(record.upstream_provenance) || record.upstream_provenance.length === 0) {
    fail(`${file} record is missing exact upstream provenance`);
  }
  for (const provenance of record.upstream_provenance) {
    const expectedHash = expectedPins.get(provenance.source_subpack);
    if (!expectedHash) fail(`${file} has an unknown source subpack`);
    if (provenance.source_manifest_hash !== expectedHash)
      fail(`${file} has a stale upstream hash pin`);
    if (provenance.source_candidate_version !== "0.2.0-candidate.1")
      fail(`${file} is missing the exact source candidate-version pin`);
    if (
      typeof provenance.source_artifact !== "string" ||
      !provenance.source_artifact.startsWith("data/marketing-core-v0.2-candidate/lane-a/")
    )
      fail(`${file} has an invalid upstream artifact path`);
    const rows = await upstreamArtifactRows(
      packs,
      provenance.source_subpack,
      provenance.source_artifact,
    );
    const manifestReference =
      provenance.source_artifact.endsWith("/subpack_manifest.json") &&
      provenance.source_record_id === "subpack_manifest";
    if (
      !manifestReference &&
      !rows.some((row) => recordIdMatches(row, provenance.source_record_id))
    ) {
      fail(`${file} references a missing or cross-wired upstream source record`);
    }
  }
}
function unique(values) {
  return new Set(values).size === values.length;
}
async function loadExpectedMappingIds(subpack, artifact) {
  return (await readJsonl(artifactPath(subpack, artifact))).map(
    (record) => record.mapping_id ?? record.event_mapping_id,
  );
}
function sameArray(left, right) {
  return JSON.stringify(left ?? []) === JSON.stringify(right ?? []);
}
function assertPreservedMapping(normalized, upstream, label) {
  const expectedTerm =
    upstream.platform_metric ??
    upstream.provider_term ??
    upstream.platform_event ??
    upstream.provider_state;
  const expectedPlatform = upstream.platform ?? upstream.system ?? "UNSPECIFIED";
  const expectedType =
    upstream.canonical_type ??
    upstream.target_kind ??
    (upstream.canonical_event_id ? "EVENT" : "NONE");
  const expectedCanonical =
    upstream.canonical_id ??
    upstream.canonical_event_id ??
    upstream.canonical_attribution_id ??
    null;
  if (
    normalized.platform_or_system !== expectedPlatform ||
    normalized.provider_term !== expectedTerm ||
    normalized.canonical_type !== expectedType ||
    normalized.canonical_id !== expectedCanonical ||
    normalized.conditional_canonical_id !== (upstream.conditional_canonical_id ?? null) ||
    normalized.mapping_status !== (upstream.mapping_status ?? "STATE_PRESERVED_WITHOUT_EQUIVALENCE")
  )
    fail(`${label} changes a provider term, platform, canonical target, or mapping status`);
  if (!sameArray(normalized.non_equivalent_to, upstream.non_equivalent_to))
    fail(`${label} changes non-equivalence conditions`);
  if (!sameArray(normalized.required_business_evidence, upstream.required_business_evidence ?? []))
    fail(`${label} loses required business evidence`);
  if (
    normalized.provider_source_id !== (upstream.source_id ?? upstream.related_source_id ?? null) ||
    normalized.provider_source_version_id !== (upstream.source_version_id ?? null)
  )
    fail(`${label} loses provider source/version identity`);
  const expectedCrossPack = upstream.cross_pack_reference_ids ?? upstream.a0_reference_ids ?? [];
  if (!sameArray(normalized.cross_pack_reference_ids, expectedCrossPack))
    fail(`${label} loses cross-pack references`);
  if (!sameArray(normalized.normalization_claim_ids, upstream.normalization_claim_ids ?? []))
    fail(`${label} loses normalization claim references`);
  if ((normalized.upstream_commerce_state ?? null) !== (upstream.commerce_state ?? null))
    fail(`${label} changes the upstream commerce-state boundary`);
  const inputEvidence = [
    ...(upstream.mechanics_evidence_ids ?? []),
    ...(upstream.mechanics_evidence_id ? [upstream.mechanics_evidence_id] : []),
  ];
  if (!inputEvidence.every((evidenceId) => normalized.mechanics_evidence_ids.includes(evidenceId)))
    fail(`${label} loses mechanics evidence provenance`);
  if (!unique(normalized.mechanics_evidence_ids))
    fail(`${label} duplicates mechanics evidence IDs`);
}
async function validateNormalizationClaimProvenance(packs, normalized, upstream, label) {
  const expectedClaimIds = upstream.normalization_claim_ids ?? [];
  const nested = normalized.normalization_claim_provenance;
  if (
    !Array.isArray(nested) ||
    !sameArray(
      nested.map((item) => item.source_record_id),
      expectedClaimIds,
    )
  )
    fail(`${label} is missing or cross-wires nested normalization-claim provenance`);
  if (!expectedClaimIds.length) return;
  const mappingPointer = normalized.upstream_provenance?.[0];
  const subpack = mappingPointer?.source_subpack;
  if (!subpack || !expectedPins.has(subpack))
    fail(`${label} has no source subpack for normalization-claim provenance`);
  const claimsPath = `data/marketing-core-v0.2-candidate/lane-a/${subpack.toLowerCase()}/claims.jsonl`;
  const sourcesPath = `data/marketing-core-v0.2-candidate/lane-a/${subpack.toLowerCase()}/sources.jsonl`;
  const claims = await upstreamArtifactRows(packs, subpack, claimsPath);
  const sources = await upstreamArtifactRows(packs, subpack, sourcesPath);
  for (const claimId of expectedClaimIds) {
    const claim = claims.find((item) => item.claim_id === claimId);
    const source = sources.find((item) => item.source_id === claim?.source_id);
    const provenance = nested.find((item) => item.source_record_id === claimId);
    const expectedConditions = [
      ...(claim?.conditions ?? []),
      ...(claim?.conditions_and_exceptions ?? []),
    ];
    if (
      !claim ||
      provenance.source_subpack !== subpack ||
      provenance.source_candidate_version !== packs.get(subpack).manifest.candidate_version ||
      provenance.source_manifest_hash !== expectedPins.get(subpack) ||
      provenance.source_artifact !== claimsPath ||
      provenance.provider_source_id !== (claim.source_id ?? null) ||
      provenance.provider_source_version_id !==
        (source?.source_version_id ?? claim.source_version_id ?? null) ||
      !sameArray(provenance.supporting_evidence_ids, [
        ...new Set(claim.supporting_evidence_ids ?? []),
      ]) ||
      !unique(provenance.supporting_evidence_ids ?? []) ||
      provenance.claim_statement !== claim.statement ||
      !sameArray(provenance.claim_conditions, expectedConditions)
    )
      fail(`${label} has missing or wrong nested normalization-claim provenance for ${claimId}`);
  }
}

function assertExactClaimPin(record, mappingId, claimId, label) {
  if (record.upstream_provenance?.[0]?.source_record_id !== mappingId) return;
  const claimPointers = record.upstream_provenance.filter((item) =>
    item.source_artifact?.endsWith("/claims.jsonl"),
  );
  if (
    claimPointers.length !== 1 ||
    claimPointers[0].source_subpack !== "A1" ||
    claimPointers[0].source_record_id !== claimId
  )
    fail(`${label} uses an obsolete or cross-wired A1 claim pin for ${mappingId}`);
}

export async function validateA11Normalization(directory = defaultDirectory) {
  const manifest = JSON.parse(
    await readFile(path.join(directory, "subpack_manifest.json"), "utf8"),
  );
  if (manifest.subpack !== "A11" || manifest.candidate_version !== "0.2.0-candidate.1")
    fail("candidate identity changed");
  if (manifest.release_state !== "CANDIDATE" || manifest.implementation_state !== "IN_PROGRESS")
    fail("candidate boundary changed");
  if (manifest.source_policy?.new_vendor_source_pages !== 0)
    fail("A11 must not add vendor sources");
  if (manifest.normalization_contract?.version !== A11_NORMALIZATION_CONTRACT_VERSION)
    fail("normalization contract version changed");
  if (manifest.normalization_contract?.definition_count !== A11_NORMALIZATION_CONTRACT_COUNT)
    fail("normalization contract count changed");
  if (manifest.normalization_contract?.sha256 !== A11_NORMALIZATION_CONTRACT_SHA256)
    fail("normalization contract hash changed");
  if (
    JSON.stringify(manifest.normalization_contract.canonical_hierarchy) !==
    JSON.stringify(canonicalHierarchy)
  )
    fail("canonical hierarchy changed");
  if (
    JSON.stringify(manifest.normalization_contract.canonical_objective_classes) !==
    JSON.stringify(canonicalObjectiveClasses)
  )
    fail("canonical objective classes changed");
  if (
    JSON.stringify(manifest.normalization_contract.canonical_api_concepts) !==
    JSON.stringify(canonicalApiConcepts)
  )
    fail("canonical API concepts changed");

  const actualFiles = (await readdir(directory)).sort();
  const expectedFiles = ["subpack_manifest.json", ...canonicalArtifactFiles].sort();
  if (JSON.stringify(actualFiles) !== JSON.stringify(expectedFiles))
    fail("unexpected, missing, or non-JSONL artifacts");
  if (manifest.canonical_artifacts.length !== canonicalArtifactFiles.length)
    fail("manifest artifact list changed");
  const loaded = new Map();
  for (const file of canonicalArtifactFiles) {
    const content = await readFile(path.join(directory, file), "utf8");
    const rows = await readJsonl(path.join(directory, file));
    loaded.set(file, rows);
    const artifact = manifest.canonical_artifacts.find((candidate) => candidate.file === file);
    if (!artifact || artifact.records !== rows.length || artifact.sha256 !== sha256(content))
      fail(`manifest hash or count drift for ${file}`);
    if (manifest.counts[file.replace(/\.jsonl$/, "")] !== rows.length)
      fail(`manifest count drift for ${file}`);
  }
  const expectedContentHash = sha256(
    manifest.canonical_artifacts
      .map((artifact) => `${artifact.file}:${artifact.sha256}`)
      .join("\n"),
  );
  if (manifest.content_hash !== expectedContentHash) fail("content hash is not reproducible");

  const packs = await loadUpstream();
  const inputPins = loaded.get("input_manifest_pins.jsonl");
  if (inputPins.length !== upstreamManifestPins.length)
    fail("must pin every accepted A0-A10 manifest");
  for (const [subpack, hash] of upstreamManifestPins) {
    const pin = inputPins.find((record) => record.source_subpack === subpack);
    if (!pin || pin.source_manifest_hash !== hash || pin.source_record_id !== "subpack_manifest")
      fail(`missing exact ${subpack} manifest pin`);
  }

  const canonicalRows = loaded.get("canonical_platform_hierarchy.jsonl");
  if (
    canonicalRows.length !== canonicalHierarchy.length ||
    !unique(canonicalRows.map((record) => record.level))
  )
    fail("canonical platform hierarchy is incomplete or duplicated");
  for (const [index, level] of canonicalHierarchy.entries()) {
    const record = canonicalRows[index];
    if (
      record.level !== level ||
      record.ordinal !== index + 1 ||
      record.record_class !== "CANONICAL_NORMALIZATION_ENUM" ||
      record.provenance_exception !== "A11 schema enum; it does not assert a vendor-specific fact."
    )
      fail("canonical hierarchy enum must stay explicitly non-vendor-derived");
  }
  const anchors = loaded.get("canonical_measurement_anchors.jsonl");
  const a0Events = await readJsonl(artifactPath("A0", "canonical_events.jsonl"));
  const a0Attribution = await readJsonl(artifactPath("A0", "attribution_terms.jsonl"));
  if (anchors.length !== a0Events.length + a0Attribution.length)
    fail("A0 measurement anchors are incomplete");
  for (const upstream of [...a0Events, ...a0Attribution]) {
    const canonicalId = upstream.canonical_event_id ?? upstream.attribution_id;
    const anchor = anchors.find((record) => record.canonical_id === canonicalId);
    if (
      !anchor ||
      !anchor.upstream_provenance.some((item) => item.source_record_id === canonicalId)
    )
      fail(`A0 canonical record ${canonicalId} is not addressable and pinned`);
  }

  for (const file of mappingFiles) {
    for (const record of loaded.get(file)) {
      await validateProvenance(packs, record, file);
      if (record.review_status !== "PENDING_HUMAN_REVIEW")
        fail(`${file} cannot fabricate approval`);
      if (record.execution_status && record.execution_status !== "NOT_EXECUTED")
        fail(`${file} fabricates challenge or evaluation execution`);
    }
  }

  const hierarchy = loaded.get("platform_hierarchy_mappings.jsonl");
  if (hierarchy.length !== hierarchyDefinitions.length)
    fail("platform hierarchy map is incomplete");
  for (const [platform, term, level, subpack, claimId] of hierarchyDefinitions) {
    const record = hierarchy.find(
      (candidate) => candidate.platform_or_system === platform && candidate.provider_term === term,
    );
    if (!record || record.canonical_hierarchy_level !== level)
      fail(`missing hierarchy mapping for ${platform}:${term}`);
    if (
      (level && record.mapping_status !== "DIRECT_STRUCTURE_MAPPING") ||
      (!level && record.mapping_status !== "NO_SAFE_COARSE_EQUIVALENCE")
    )
      fail(`hierarchy mapping status changed for ${platform}:${term}`);
    if (
      !record.upstream_provenance.some(
        (item) => item.source_subpack === subpack && item.source_record_id === claimId,
      )
    )
      fail(`hierarchy mapping lost exact ${subpack}:${claimId} provenance`);
  }
  const linkedInGroup = hierarchy.find(
    (record) =>
      record.platform_or_system === "LinkedIn Campaign Manager" &&
      record.provider_term === "campaign group",
  );
  const linkedInCampaign = hierarchy.find(
    (record) =>
      record.platform_or_system === "LinkedIn Campaign Manager" &&
      record.provider_term === "campaign",
  );
  if (
    !linkedInGroup?.non_equivalent_to_provider_terms?.includes("campaign") ||
    !linkedInCampaign?.non_equivalent_to_provider_terms?.includes("campaign group")
  )
    fail("LinkedIn campaign group and campaign must not become interchangeable");
  const redditPost = hierarchy.find(
    (record) =>
      record.platform_or_system === "Reddit" && record.provider_term === "structured post",
  );
  const redditAd = hierarchy.find(
    (record) => record.platform_or_system === "Reddit" && record.provider_term === "ad",
  );
  if (
    !redditPost?.non_equivalent_to_provider_terms?.includes("ad") ||
    !redditAd?.non_equivalent_to_provider_terms?.includes("structured post")
  )
    fail("Reddit post and ad must not become interchangeable");

  const objectives = loaded.get("objective_mappings.jsonl");
  if (objectives.length !== objectiveDefinitions.length) fail("objective mappings are incomplete");
  for (const [platform, term, objective, subpack, claimId] of objectiveDefinitions) {
    const record = objectives.find(
      (candidate) => candidate.platform_or_system === platform && candidate.provider_term === term,
    );
    if (!record || record.canonical_objective_class !== objective)
      fail(`objective mapping changed for ${platform}:${term}`);
    if (
      !record.upstream_provenance.some(
        (item) => item.source_subpack === subpack && item.source_record_id === claimId,
      )
    )
      fail(`objective mapping lost exact ${subpack}:${claimId} provenance`);
    if (!objective && record.mapping_status !== "NO_SAFE_EQUIVALENCE_FROM_ACCEPTED_PROVIDER_TERM")
      fail(`broad objective ${platform}:${term} must remain unmapped`);
  }

  const metrics = loaded.get("metric_mappings.jsonl");
  const expectedMetricIds = [];
  const expectedMetricRecords = new Map();
  for (const subpack of ["A1", "A2", "A3", "A4", "A5", "A6", "A10"])
    for (const upstream of await readJsonl(
      artifactPath(subpack, "platform_metric_mappings.jsonl"),
    )) {
      const mappingId = upstream.mapping_id;
      expectedMetricIds.push(mappingId);
      expectedMetricRecords.set(mappingId, upstream);
    }
  const metricSourceIds = metrics.map((record) => record.upstream_provenance[0].source_record_id);
  if (
    !unique(metricSourceIds) ||
    JSON.stringify([...metricSourceIds].sort()) !== JSON.stringify([...expectedMetricIds].sort())
  )
    fail("metric map drops, duplicates, or cross-wires an accepted upstream mapping");
  if (metrics.some((record) => record.canonical_id === "MC-A0-ATT-INCREMENTALITY"))
    fail("metric map relabels platform reporting as incrementality");
  for (const record of metrics) {
    if (
      !Array.isArray(record.required_business_evidence) ||
      !Array.isArray(record.mechanics_evidence_ids)
    )
      fail("metric map loses required business evidence or mechanics evidence IDs");
    if (
      !Array.isArray(record.cross_pack_reference_ids) ||
      !Array.isArray(record.normalization_claim_ids)
    )
      fail("metric map loses cross-pack or normalization claim provenance");
    assertPreservedMapping(
      record,
      expectedMetricRecords.get(record.upstream_provenance[0].source_record_id),
      `metric ${record.upstream_provenance[0].source_record_id}`,
    );
    await validateNormalizationClaimProvenance(
      packs,
      record,
      expectedMetricRecords.get(record.upstream_provenance[0].source_record_id),
      `metric ${record.upstream_provenance[0].source_record_id}`,
    );
  }
  const repairedA1ClaimPins = new Map([
    ["MC-A1-MAP-001", "MC-A1-CLM-199"],
    ["MC-A1-MAP-002", "MC-A1-CLM-200"],
    ["MC-A1-MAP-005", "MC-A1-CLM-201"],
    ["MC-A1-MAP-006", "MC-A1-CLM-202"],
  ]);
  for (const [mappingId, claimId] of repairedA1ClaimPins)
    for (const record of metrics) assertExactClaimPin(record, mappingId, claimId, "metric");
  const pinterestCheckout = metrics.find(
    (record) => record.provider_term === "Checkout" && record.platform_or_system === "Pinterest",
  );
  if (
    pinterestCheckout?.canonical_id ||
    pinterestCheckout?.conditional_canonical_id !== "MC-A0-EVT-PURCHASE" ||
    pinterestCheckout.required_business_evidence.length < 5
  )
    fail("Pinterest Checkout must stay conditionally mapped with its exact business evidence");

  const eventMappings = loaded.get("event_mappings.jsonl");
  const expectedEventIds = [
    ...expectedMetricIds.filter((mappingId) => {
      const record = metrics.find(
        (item) => item.upstream_provenance[0].source_record_id === mappingId,
      );
      return [record.canonical_id, record.conditional_canonical_id].some((value) =>
        String(value ?? "").startsWith("MC-A0-EVT-"),
      );
    }),
    ...(await loadExpectedMappingIds("A7", "email_event_mappings.jsonl")),
    ...(await loadExpectedMappingIds("A9", "event_mappings.jsonl")),
  ];
  const eventSourceIds = eventMappings.map(
    (record) => record.upstream_provenance[0].source_record_id,
  );
  if (
    !unique(eventSourceIds) ||
    JSON.stringify([...eventSourceIds].sort()) !== JSON.stringify([...expectedEventIds].sort())
  )
    fail("event map drops or cross-wires accepted event/state mappings");
  const expectedEventRecords = new Map();
  for (const upstream of expectedMetricRecords.values()) {
    if (
      [upstream.canonical_event_id, upstream.conditional_canonical_id, upstream.canonical_id].some(
        (value) => String(value ?? "").startsWith("MC-A0-EVT-"),
      )
    )
      expectedEventRecords.set(upstream.mapping_id, upstream);
  }
  for (const [subpack, artifact] of [
    ["A7", "email_event_mappings.jsonl"],
    ["A9", "event_mappings.jsonl"],
  ]) {
    for (const upstream of await readJsonl(artifactPath(subpack, artifact))) {
      expectedEventRecords.set(upstream.mapping_id ?? upstream.event_mapping_id, upstream);
    }
  }
  for (const record of eventMappings) {
    const upstream = expectedEventRecords.get(record.upstream_provenance[0].source_record_id);
    assertPreservedMapping(
      record,
      upstream,
      `event ${record.upstream_provenance[0].source_record_id}`,
    );
    await validateNormalizationClaimProvenance(
      packs,
      record,
      upstream,
      `event ${record.upstream_provenance[0].source_record_id}`,
    );
  }
  for (const [mappingId, claimId] of repairedA1ClaimPins)
    for (const record of eventMappings) assertExactClaimPin(record, mappingId, claimId, "event");
  if (
    new Set([
      ...metricSourceIds,
      ...eventSourceIds.filter((value) => !metricSourceIds.includes(value)),
    ]).size !== 85
  )
    fail("A1-A10 metric/event output does not retain all 85 accepted mapping rows");
  const orderCreated = eventMappings.find((record) => record.provider_term === "Order");
  const refundObject = eventMappings.find((record) => record.provider_term === "Refund object");
  if (orderCreated?.canonical_id || refundObject?.canonical_id)
    fail("commerce object states must not become settled events");
  const sendGridDelivered = eventMappings.find(
    (record) => record.platform_or_system === "SendGrid" && record.provider_term === "delivered",
  );
  if (sendGridDelivered?.canonical_id) fail("email delivery cannot become a business event");
  const checkoutStage = eventMappings.find(
    (record) => record.upstream_provenance?.[0]?.source_record_id === "MC-A9-MAP-001",
  );
  if (
    !checkoutStage ||
    checkoutStage.provider_term !== "checkout lifecycle stage before Order" ||
    checkoutStage.canonical_type !== "NONE" ||
    checkoutStage.canonical_id !== null ||
    checkoutStage.mapping_status !== "NO_CANONICAL_BUSINESS_EVENT_MAPPING" ||
    checkoutStage.upstream_commerce_state !== "CHECKOUT_STARTED" ||
    !checkoutStage.upstream_provenance.some(
      (item) => item.source_subpack === "A9" && item.source_record_id === "MC-A9-CLM-002",
    )
  )
    fail(
      "A9 checkout lifecycle stage must retain CLM-002 and remain outside direct vendor-event mapping",
    );

  const attribution = loaded.get("attribution_mappings.jsonl");
  if (
    attribution.length === 0 ||
    attribution.some((record) => record.canonical_id === "MC-A0-ATT-INCREMENTALITY")
  )
    fail("attribution map is missing or falsely maps incrementality");
  const viewThrough = attribution.find((record) => /view-through/i.test(record.provider_term));
  const clickThrough = attribution.find((record) => /click-through/i.test(record.provider_term));
  if (!viewThrough || !clickThrough || viewThrough.canonical_id === clickThrough.canonical_id)
    fail("view-through and click-through attribution must remain distinct");
  const attributionBoundaries = loaded.get("attribution_boundary_records.jsonl");
  if (attributionBoundaries.length !== 2)
    fail("Microsoft claim-derived attribution boundaries are incomplete");
  const expectedMicrosoftBoundaries = new Map([
    ["MC-A5-CLM-019", ["MC-A0-ATT-ATTRIBUTION_WINDOW", "MC-A0-ATT-PLATFORM_REPORTING"]],
    ["MC-A5-CLM-022", ["MC-A0-ATT-VIEW_THROUGH", "MC-A0-ATT-PLATFORM_REPORTING"]],
  ]);
  const a5Claims = await upstreamArtifactRows(
    packs,
    "A5",
    "data/marketing-core-v0.2-candidate/lane-a/a5/claims.jsonl",
  );
  const a5Sources = await upstreamArtifactRows(
    packs,
    "A5",
    "data/marketing-core-v0.2-candidate/lane-a/a5/sources.jsonl",
  );
  for (const [claimId, canonicalIds] of expectedMicrosoftBoundaries) {
    const record = attributionBoundaries.find((candidate) =>
      candidate.upstream_provenance.some(
        (item) => item.source_subpack === "A5" && item.source_record_id === claimId,
      ),
    );
    if (
      !record ||
      record.record_type !== "CLAIM_DERIVED_ATTRIBUTION_BOUNDARY" ||
      record.source_record_kind !== "UPSTREAM_CLAIM_NOT_UPSTREAM_MAPPING_ROW" ||
      !sameArray(record.canonical_attribution_ids, canonicalIds) ||
      record.prohibited_canonical_attribution_ids?.includes("MC-A0-ATT-INCREMENTALITY") !== true ||
      record.canonical_attribution_ids?.includes("MC-A0-ATT-INCREMENTALITY") ||
      !unique(record.mechanics_evidence_ids)
    )
      fail(`Microsoft attribution boundary changed or maps incrementality for ${claimId}`);
    const claim = a5Claims.find((candidate) => candidate.claim_id === claimId);
    const source = a5Sources.find((candidate) => candidate.source_id === claim.source_id);
    if (
      record.provider_definition !== claim.statement ||
      record.provider_source_id !== claim.source_id ||
      record.provider_source_version_id !== source?.source_version_id ||
      !sameArray(record.mechanics_evidence_ids, claim.supporting_evidence_ids) ||
      !sameArray(record.cross_pack_reference_ids, claim.cross_pack_reference_ids ?? [])
    )
      fail(
        `Microsoft attribution boundary loses exact claim/evidence/source provenance for ${claimId}`,
      );
  }

  const api = loaded.get("api_authentication_mappings.jsonl");
  if (
    api.length === 0 ||
    api.some((record) => !canonicalApiConcepts.includes(record.canonical_api_concept))
  )
    fail("API/auth map is missing or has an invalid canonical concept");
  for (const concept of [
    "OAUTH_OR_ACCESS_TOKEN",
    "PERMISSIONS_OR_SCOPES",
    "RATE_LIMITS",
    "WEBHOOKS",
    "VERSIONING",
    "ERRORS",
  ]) {
    if (!api.some((record) => record.canonical_api_concept === concept))
      fail(`API/auth map omits ${concept}`);
  }
  for (const record of api) {
    const claimPointer = record.upstream_provenance.find((item) =>
      item.source_artifact.endsWith("/claims.jsonl"),
    );
    const claimRows = await upstreamArtifactRows(
      packs,
      claimPointer.source_subpack,
      claimPointer.source_artifact,
    );
    const claim = claimRows.find(
      (candidate) => candidate.claim_id === claimPointer.source_record_id,
    );
    if (
      !claim ||
      record.platform_or_system !== claim.platform ||
      record.provider_definition !== claim.statement
    )
      fail("API/auth map cross-wires provider tokens, quotas, or source semantics");
  }
  const apiConceptsForClaim = (subpack, claimId) =>
    api
      .filter((record) =>
        record.upstream_provenance.some(
          (item) => item.source_subpack === subpack && item.source_record_id === claimId,
        ),
      )
      .map((record) => record.canonical_api_concept);
  const pinterestToken = apiConceptsForClaim("A10", "MC-A10-CLM-005");
  const pinterestQuota = apiConceptsForClaim("A10", "MC-A10-CLM-006");
  const redditToken = apiConceptsForClaim("A10", "MC-A10-CLM-015");
  const redditQuota = apiConceptsForClaim("A10", "MC-A10-CLM-016");
  if (
    !pinterestToken.includes("OAUTH_OR_ACCESS_TOKEN") ||
    pinterestToken.includes("RATE_LIMITS") ||
    !pinterestQuota.includes("RATE_LIMITS") ||
    pinterestQuota.includes("OAUTH_OR_ACCESS_TOKEN") ||
    !redditToken.includes("OAUTH_OR_ACCESS_TOKEN") ||
    redditToken.includes("RATE_LIMITS") ||
    !redditQuota.includes("RATE_LIMITS") ||
    redditQuota.includes("OAUTH_OR_ACCESS_TOKEN")
  )
    fail("provider token and quota semantics were merged or cross-wired");

  const lifecycle = loaded.get("lifecycle_and_state_mappings.jsonl");
  for (const state of [
    "SUBMITTED",
    "DISCOVERED",
    "CRAWLED",
    "RENDERED",
    "INDEXED",
    "RANKED",
    "VISITED",
    "CONVERSION",
  ]) {
    if (
      !lifecycle.some(
        (record) => record.normalization_kind === "SEARCH_STATE" && record.provider_term === state,
      )
    )
      fail(`A8 independent search state ${state} is missing`);
  }
  if (
    lifecycle.some(
      (record) =>
        record.normalization_kind === "SEARCH_STATE" && record.allowed_next_states !== null,
    )
  )
    fail("A8 search observations must not gain allowed-next-state transitions");
  const redditConflict = lifecycle.find(
    (record) =>
      record.provider_term === "Campaign objective enums" && record.platform_or_system === "Reddit",
  );
  if (!redditConflict?.provider_conditions?.includes("UNRESOLVED_OFFICIAL_DATE_CONTRADICTION"))
    fail("Reddit official objective-date contradiction was erased");

  const guardrails = loaded.get("normalization_guardrails.jsonl");
  const guardrailCodes = guardrails.map((record) => record.code);
  for (const code of [
    "CLICK_IS_NOT_VISIT",
    "LEAD_IS_NOT_QUALIFIED_LEAD",
    "GENERIC_CONVERSION_IS_NOT_PURCHASE",
    "PLATFORM_REPORTING_IS_NOT_INCREMENTALITY",
    "VIEW_THROUGH_IS_NOT_CLICK_THROUGH",
    "EMAIL_DELIVERY_IS_NOT_INBOX_OR_BUSINESS_OUTCOME",
    "SEARCH_STATES_ARE_INDEPENDENT",
    "COMMERCE_ORDER_IS_NOT_PAID",
    "COMMERCE_REFUND_OBJECT_IS_NOT_SETTLED",
    "CONDITIONAL_CHECKOUT_IS_NOT_DIRECT_PURCHASE",
    "PROVIDER_AUTH_IS_NOT_INTERCHANGEABLE",
    "UPSTREAM_HASH_DRIFT_FAILS_CLOSED",
    "API_SUCCESS_IS_NOT_OUTCOME",
    "REDDIT_OBJECTIVE_DATE_CONTRADICTION",
  ]) {
    if (!guardrailCodes.includes(code)) fail(`missing normalization guardrail ${code}`);
  }
  const genericConversionGuardrail = guardrails.find(
    (record) => record.code === "GENERIC_CONVERSION_IS_NOT_PURCHASE",
  );
  if (
    !genericConversionGuardrail?.upstream_provenance.some(
      (item) => item.source_subpack === "A1" && item.source_record_id === "MC-A1-CLM-200",
    )
  )
    fail("GENERIC_CONVERSION_IS_NOT_PURCHASE must retain repaired A1 CLM-200 provenance");
  const scenarios = loaded.get("held_out_scenarios.jsonl");
  const retrievalSpecs = loaded.get("retrieval_specs.jsonl");
  const retrievalTests = loaded.get("retrieval_tests.jsonl");
  if (scenarios.length !== 12 || retrievalSpecs.length < 5 || retrievalTests.length !== 12)
    fail("held-out safety coverage is incomplete");
  if (
    retrievalTests.some(
      (record) => !scenarios.some((scenario) => scenario.scenario_id === record.scenario_id),
    )
  )
    fail("retrieval test references a missing held-out scenario");
  for (const [scenarioId, expectedGuardrails] of scenarioGuardrailRequirements) {
    const scenario = scenarios.find((record) => record.scenario_id === scenarioId);
    const retrievalTest = retrievalTests.find((record) => record.scenario_id === scenarioId);
    if (
      !scenario ||
      !retrievalTest ||
      !sameArray(scenario.required_guardrail_codes, expectedGuardrails) ||
      !sameArray(retrievalTest.required_guardrail_codes, expectedGuardrails)
    )
      fail(`retrieval guardrails are semantically cross-wired for ${scenarioId}`);
  }
  if (manifest.human_gates?.some((gate) => !String(gate).endsWith("_PENDING")))
    fail("human gates cannot be marked complete by A11");
  console.log(
    `Lane A A11 normalization validation passed. pins=${inputPins.length} hierarchy=${hierarchy.length} objectives=${objectives.length} events=${eventMappings.length} metrics=${metrics.length} attribution=${attribution.length} attribution_boundaries=${attributionBoundaries.length} api_auth=${api.length} lifecycle_state=${lifecycle.length} scenarios=${scenarios.length} retrieval_tests=${retrievalTests.length}`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  validateA11Normalization(
    process.argv[2] ? path.resolve(process.argv[2]) : defaultDirectory,
  ).catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
