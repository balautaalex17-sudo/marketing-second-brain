import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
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
} from "./a11-normalization-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const laneRoot = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a");
const output = path.join(laneRoot, "a11");
const resolvedOutput = path.resolve(output);
const candidateVersion = "0.2.0-candidate.1";
const generatedAt = "2026-08-22T00:00:00.000Z";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const jsonl = (rows) => `${rows.map((row) => JSON.stringify(row)).join("\n")}\n`;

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

async function readJsonl(filePath) {
  const value = await readFile(filePath, "utf8");
  return value
    .trim()
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function artifactPath(subpack, file) {
  return path.join(laneRoot, subpack.toLowerCase(), file);
}

async function loadUpstream() {
  const packs = new Map();
  for (const [subpack, expectedHash] of upstreamManifestPins) {
    const manifestPath = artifactPath(subpack, "subpack_manifest.json");
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    if (manifest.content_hash !== expectedHash) {
      throw new Error(
        `${subpack} manifest hash drifted: expected ${expectedHash}, got ${manifest.content_hash}. Re-accept upstream before rebuilding A11.`,
      );
    }
    const claims = await readJsonl(artifactPath(subpack, "claims.jsonl"));
    const sources = await readJsonl(artifactPath(subpack, "sources.jsonl"));
    packs.set(subpack, {
      subpack,
      manifest,
      claims: new Map(claims.map((record) => [record.claim_id, record])),
      sources: new Map(sources.map((record) => [record.source_id, record])),
    });
  }
  return packs;
}

function claimProvenance(pack, claimId) {
  const claim = claimFor(pack, claimId);
  const source = pack.sources.get(claim.source_id);
  return {
    source_subpack: pack.subpack,
    source_record_id: claim.claim_id,
    source_candidate_version: pack.manifest.candidate_version,
    source_manifest_hash: pack.manifest.content_hash,
    source_artifact: `data/marketing-core-v0.2-candidate/lane-a/${pack.subpack.toLowerCase()}/claims.jsonl`,
    provider_source_id: claim.source_id ?? null,
    provider_source_version_id: source?.source_version_id ?? claim.source_version_id ?? null,
    supporting_evidence_ids: [...new Set(claim.supporting_evidence_ids ?? [])],
    claim_statement: claim.statement,
    claim_conditions: [...(claim.conditions ?? []), ...(claim.conditions_and_exceptions ?? [])],
  };
}

function sourceProvenance(pack, artifact, record, recordId, claimId = null) {
  const sourceRows = [
    {
      source_subpack: pack.subpack,
      source_record_id: recordId,
      source_candidate_version: pack.manifest.candidate_version,
      source_manifest_hash: pack.manifest.content_hash,
      source_artifact: `data/marketing-core-v0.2-candidate/lane-a/${pack.subpack.toLowerCase()}/${artifact}`,
    },
  ];
  if (claimId && pack.claims.has(claimId)) sourceRows.push(claimProvenance(pack, claimId));
  return sourceRows;
}

function claimFor(pack, claimId) {
  if (!claimId) return null;
  const claim = pack.claims.get(claimId);
  if (!claim) throw new Error(`${pack.subpack} mapping references missing claim ${claimId}.`);
  return claim;
}

function upstreamMapRecord({
  id,
  kind,
  upstreamPack,
  artifact,
  record,
  recordId,
  claimId,
  providerTerm,
}) {
  const claim = claimFor(upstreamPack, claimId);
  const conditions = [
    ...(claim?.conditions ?? []),
    ...(claim?.conditions_and_exceptions ?? []),
    record.mapping_rule ?? record.guardrail ?? record.definition ?? null,
  ].filter(Boolean);
  return {
    normalization_id: id,
    subpack: "A11",
    normalization_kind: kind,
    platform_or_system: record.platform ?? record.system ?? claim?.platform ?? "UNSPECIFIED",
    provider_term: providerTerm,
    provider_definition: claim?.statement ?? record.mapping_rule ?? record.definition ?? null,
    provider_conditions: [...new Set(conditions)],
    canonical_type:
      record.canonical_type ?? record.target_kind ?? (record.canonical_event_id ? "EVENT" : "NONE"),
    canonical_id:
      record.canonical_id ?? record.canonical_event_id ?? record.canonical_attribution_id ?? null,
    conditional_canonical_id: record.conditional_canonical_id ?? null,
    mapping_status: record.mapping_status ?? "STATE_PRESERVED_WITHOUT_EQUIVALENCE",
    non_equivalent_to: record.non_equivalent_to ?? [],
    guardrail: record.guardrail ?? null,
    required_business_evidence: record.required_business_evidence ?? [],
    provider_source_id: record.source_id ?? record.related_source_id ?? null,
    provider_source_version_id: record.source_version_id ?? null,
    mechanics_evidence_ids: [
      ...new Set([
        ...(record.mechanics_evidence_ids ?? []),
        ...(record.mechanics_evidence_id ? [record.mechanics_evidence_id] : []),
        ...(claim?.supporting_evidence_ids ?? []),
      ]),
    ],
    cross_pack_reference_ids: record.cross_pack_reference_ids ?? record.a0_reference_ids ?? [],
    normalization_claim_ids: record.normalization_claim_ids ?? [],
    normalization_claim_provenance: (record.normalization_claim_ids ?? []).map(
      (normalizationClaimId) => claimProvenance(upstreamPack, normalizationClaimId),
    ),
    upstream_commerce_state: record.commerce_state ?? null,
    upstream_provenance: sourceProvenance(upstreamPack, artifact, record, recordId, claimId),
    review_status: "PENDING_HUMAN_REVIEW",
  };
}

function id(prefix, index) {
  return `MC-A11-${prefix}-${String(index).padStart(3, "0")}`;
}

function apiConceptsFor(claim) {
  const type = `${claim.claim_type ?? ""} ${claim.topic ?? ""}`.toLowerCase();
  const statement = `${claim.statement ?? ""}`.toLowerCase();
  const concepts = [];
  if (
    /oauth|authentication|authorized_identity|api_access/.test(type) ||
    /\boauth\b|\baccess token\b|\bapi key\b|\bauthorized identity\b|\bapplication authorization\b/.test(
      statement,
    )
  )
    concepts.push("OAUTH_OR_ACCESS_TOKEN");
  if (
    /permission|access_scope|(?:api|auth)[_ ]\w*scope/.test(type) ||
    /\bpermission(s)?\b|\bscopes?\b|\bdeveloper token\b|\bread_all_orders\b/.test(statement)
  )
    concepts.push("PERMISSIONS_OR_SCOPES");
  if (
    /rate[_ ]limits?|quota|throttl/.test(type) ||
    /\brate limits?\b|\bquota\b|\bthrottl/.test(statement)
  )
    concepts.push("RATE_LIMITS");
  if (/pagination/.test(type) || /\bpagination\b|\bpage and per_page\b/.test(statement))
    concepts.push("PAGINATION");
  if (/webhook/.test(type) || /\bwebhooks?\b/.test(statement)) concepts.push("WEBHOOKS");
  if (/batch/.test(type) || /\bbatchjobservice\b|\bbatch requests?\b/.test(statement))
    concepts.push("BATCH_REQUESTS");
  if (/retry|idempoten|dedup/.test(type) || /\bretry\b|\bidempotent\b|\bdeduplicat/.test(statement))
    concepts.push("IDEMPOTENCY_OR_RETRY");
  if (
    /\bversion\b|\blifecycle\b|\bmigration\b|\bdeprecated\b|\bdeprecat|\bsunset\b/.test(type) ||
    /\bapi v\d|\bversion timetable\b|\bversioned graph api\b/.test(statement)
  )
    concepts.push("VERSIONING");
  if (
    /\bdeprecated\b|\bdeprecat|\bsunset\b|\bmigration\b/.test(type) ||
    /\bdeprecated\b|\bsunset\b/.test(statement)
  )
    concepts.push("DEPRECATION");
  if (
    /error/.test(type) ||
    /\berrors?\b|\b429\b|\bretry-after\b|\bpartial failure\b/.test(statement)
  )
    concepts.push("ERRORS");
  return [...new Set(concepts)];
}

function mappingClaimId(record) {
  return record.related_claim_id ?? record.mechanics_claim_id ?? null;
}

async function readMappingRows(packs, subpack, artifact) {
  try {
    const records = await readJsonl(artifactPath(subpack, artifact));
    return records.map((record) => ({ subpack, artifact, record }));
  } catch (error) {
    if (error?.code === "ENOENT") return [];
    throw error;
  }
}

export async function buildA11Normalization({ directory = output } = {}) {
  const resolvedDirectory = path.resolve(directory);
  if (resolvedDirectory !== resolvedOutput) {
    throw new Error("Refusing to clear a directory outside the fixed A11 output path.");
  }
  const packs = await loadUpstream();
  await rm(resolvedOutput, { recursive: true, force: true });
  await mkdir(resolvedOutput, { recursive: true });

  const inputManifestPins = upstreamManifestPins.map(([subpack]) => {
    const pack = packs.get(subpack);
    return {
      input_pin_id: `MC-A11-INP-${subpack}`,
      subpack: "A11",
      source_subpack: subpack,
      source_record_id: "subpack_manifest",
      source_candidate_version: pack.manifest.candidate_version,
      source_manifest_hash: pack.manifest.content_hash,
      source_artifact: `data/marketing-core-v0.2-candidate/lane-a/${subpack.toLowerCase()}/subpack_manifest.json`,
      accepted_status: "PASSED",
    };
  });

  const canonicalPlatformHierarchy = canonicalHierarchy.map((level, index) => ({
    canonical_hierarchy_id: id("HRY", index + 1),
    subpack: "A11",
    level,
    ordinal: index + 1,
    record_class: "CANONICAL_NORMALIZATION_ENUM",
    provenance_exception: "A11 schema enum; it does not assert a vendor-specific fact.",
    review_status: "PENDING_HUMAN_REVIEW",
  }));

  const a0 = packs.get("A0");
  const canonicalMeasurementAnchors = [
    ...(await readJsonl(artifactPath("A0", "canonical_events.jsonl"))).map((record, index) => ({
      anchor_id: id("ANC", index + 1),
      subpack: "A11",
      canonical_kind: "A0_EVENT",
      canonical_id: record.canonical_event_id,
      label: record.label,
      definition: record.definition,
      non_equivalent_to: record.non_equivalent_to,
      upstream_provenance: sourceProvenance(
        a0,
        "canonical_events.jsonl",
        record,
        record.canonical_event_id,
      ),
      review_status: "PENDING_HUMAN_REVIEW",
    })),
    ...(await readJsonl(artifactPath("A0", "attribution_terms.jsonl"))).map((record, index) => ({
      anchor_id: id("ANC", index + 16),
      subpack: "A11",
      canonical_kind: "A0_ATTRIBUTION",
      canonical_id: record.attribution_id,
      label: record.label,
      definition: record.definition,
      non_equivalent_to: record.non_equivalent_to,
      upstream_provenance: sourceProvenance(
        a0,
        "attribution_terms.jsonl",
        record,
        record.attribution_id,
      ),
      review_status: "PENDING_HUMAN_REVIEW",
    })),
  ];

  const platformHierarchyMappings = hierarchyDefinitions.map(
    ([platform, providerTerm, canonicalLevel, subpack, claimId], index) => {
      const pack = packs.get(subpack);
      const claim = claimFor(pack, claimId);
      return {
        normalization_id: id("HMAP", index + 1),
        subpack: "A11",
        normalization_kind: "PLATFORM_HIERARCHY",
        platform_or_system: platform,
        provider_term: providerTerm,
        provider_definition: claim.statement,
        provider_conditions: [
          ...(claim.conditions ?? []),
          ...(claim.conditions_and_exceptions ?? []),
        ],
        canonical_hierarchy_level: canonicalLevel,
        mapping_status: canonicalLevel ? "DIRECT_STRUCTURE_MAPPING" : "NO_SAFE_COARSE_EQUIVALENCE",
        guardrail:
          platform === "LinkedIn Campaign Manager" &&
          ["campaign group", "campaign"].includes(providerTerm)
            ? "LinkedIn campaign group and campaign share a coarse canonical planning level only; they remain distinct provider containers and must not be substituted for one another."
            : platform === "Reddit" && ["structured post", "ad"].includes(providerTerm)
              ? "Reddit structured post and ad remain distinct provider objects even though the post is used as creative content by an ad."
              : !canonicalLevel
                ? "No canonical hierarchy level is asserted because this provider term is an account/request context, targeting input, or asset term rather than a safe equivalent of a canonical delivery layer."
                : "A hierarchy label does not establish a metric definition, reporting outcome, permission, or business result.",
        non_equivalent_to_provider_terms:
          platform === "LinkedIn Campaign Manager" && providerTerm === "campaign group"
            ? ["campaign"]
            : platform === "LinkedIn Campaign Manager" && providerTerm === "campaign"
              ? ["campaign group"]
              : platform === "Reddit" && providerTerm === "structured post"
                ? ["ad"]
                : platform === "Reddit" && providerTerm === "ad"
                  ? ["structured post"]
                  : [],
        upstream_provenance: sourceProvenance(pack, "claims.jsonl", claim, claim.claim_id),
        review_status: "PENDING_HUMAN_REVIEW",
      };
    },
  );

  const objectiveMappings = objectiveDefinitions.map(
    ([platform, providerTerm, objectiveClass, subpack, claimId], index) => {
      const pack = packs.get(subpack);
      const claim = claimFor(pack, claimId);
      return {
        normalization_id: id("OMAP", index + 1),
        subpack: "A11",
        normalization_kind: "OBJECTIVE",
        platform_or_system: platform,
        provider_term: providerTerm,
        provider_definition: claim.statement,
        provider_conditions: [
          ...(claim.conditions ?? []),
          ...(claim.conditions_and_exceptions ?? []),
        ],
        canonical_objective_class: objectiveClass,
        mapping_status: objectiveClass
          ? "CONDITIONAL_CATEGORY_MAPPING"
          : "NO_SAFE_EQUIVALENCE_FROM_ACCEPTED_PROVIDER_TERM",
        guardrail: objectiveClass
          ? "Objective labels describe platform setup categories and do not prove a business outcome, incrementality, or strategic fit."
          : "Do not collapse a broad provider category into traffic, engagement, sales, app action, or another canonical objective without an exact accepted definition.",
        upstream_provenance: sourceProvenance(pack, "claims.jsonl", claim, claim.claim_id),
        review_status: "PENDING_HUMAN_REVIEW",
      };
    },
  );

  const metricInput = [];
  for (const subpack of ["A1", "A2", "A3", "A4", "A5", "A6", "A10"]) {
    metricInput.push(...(await readMappingRows(packs, subpack, "platform_metric_mappings.jsonl")));
  }
  const metricMappings = metricInput.map(({ subpack, artifact, record }, index) => {
    const pack = packs.get(subpack);
    return upstreamMapRecord({
      id: id("MMAP", index + 1),
      kind: "METRIC",
      upstreamPack: pack,
      artifact,
      record,
      recordId: record.mapping_id,
      claimId: mappingClaimId(record),
      providerTerm: record.platform_metric ?? record.provider_term,
    });
  });

  const eventInput = [
    ...metricInput.filter(({ record }) =>
      [record.canonical_event_id, record.conditional_canonical_id, record.canonical_id].some(
        (value) => String(value ?? "").startsWith("MC-A0-EVT-"),
      ),
    ),
    ...(await readMappingRows(packs, "A7", "email_event_mappings.jsonl")),
    ...(await readMappingRows(packs, "A9", "event_mappings.jsonl")),
  ];
  const eventMappings = eventInput.map(({ subpack, artifact, record }, index) => {
    const pack = packs.get(subpack);
    return upstreamMapRecord({
      id: id("EMAP", index + 1),
      kind: "EVENT_OR_STATE",
      upstreamPack: pack,
      artifact,
      record,
      recordId: record.mapping_id ?? record.event_mapping_id,
      claimId: mappingClaimId(record),
      providerTerm:
        record.platform_metric ??
        record.provider_term ??
        record.platform_event ??
        record.provider_state,
    });
  });

  const attributionMappings = metricInput
    .filter(({ record }) =>
      [record.canonical_attribution_id, record.canonical_id, record.conditional_canonical_id].some(
        (value) => String(value ?? "").startsWith("MC-A0-ATT-"),
      ),
    )
    .map(({ subpack, artifact, record }, index) => {
      const pack = packs.get(subpack);
      return upstreamMapRecord({
        id: id("AMAP", index + 1),
        kind: "ATTRIBUTION",
        upstreamPack: pack,
        artifact,
        record,
        recordId: record.mapping_id,
        claimId: mappingClaimId(record),
        providerTerm: record.platform_metric ?? record.provider_term,
      });
    });

  const microsoftAttributionDefinitions = [
    [
      "MC-A5-CLM-019",
      "ConversionGoal click/view-through conversion-window fields",
      ["MC-A0-ATT-ATTRIBUTION_WINDOW", "MC-A0-ATT-PLATFORM_REPORTING"],
      "Configured click/view-through windows are reporting-credit eligibility rules, not causal measurement.",
    ],
    [
      "MC-A5-CLM-022",
      "ViewThroughConversionsQualified",
      ["MC-A0-ATT-VIEW_THROUGH", "MC-A0-ATT-PLATFORM_REPORTING"],
      "The current Microsoft view-through reporting column remains distinct from click-through credit and incrementality.",
    ],
  ];
  const attributionBoundaryRecords = microsoftAttributionDefinitions.map(
    ([claimId, providerTerm, canonicalAttributionIds, guardrail], index) => {
      const pack = packs.get("A5");
      const claim = claimFor(pack, claimId);
      const source = pack.sources.get(claim.source_id);
      return {
        attribution_boundary_id: id("ABR", index + 1),
        subpack: "A11",
        record_type: "CLAIM_DERIVED_ATTRIBUTION_BOUNDARY",
        source_record_kind: "UPSTREAM_CLAIM_NOT_UPSTREAM_MAPPING_ROW",
        platform_or_system: claim.platform,
        provider_term: providerTerm,
        provider_definition: claim.statement,
        provider_conditions: [...(claim.conditions ?? []), ...(claim.exceptions ?? [])],
        canonical_attribution_ids: canonicalAttributionIds,
        prohibited_canonical_attribution_ids: ["MC-A0-ATT-INCREMENTALITY"],
        provider_source_id: claim.source_id,
        provider_source_version_id: source?.source_version_id ?? null,
        mechanics_evidence_ids: [...new Set(claim.supporting_evidence_ids ?? [])],
        cross_pack_reference_ids: claim.cross_pack_reference_ids ?? [],
        mapping_status: "CLAIM_DERIVED_BOUNDARY_NOT_PROVIDER_MAPPING_ROW",
        guardrail,
        upstream_provenance: sourceProvenance(pack, "claims.jsonl", claim, claim.claim_id),
        review_status: "PENDING_HUMAN_REVIEW",
      };
    },
  );

  const apiAuthenticationMappings = [];
  for (const [subpack] of upstreamManifestPins.filter(([name]) => name !== "A0")) {
    const pack = packs.get(subpack);
    for (const claim of pack.claims.values()) {
      for (const apiConcept of apiConceptsFor(claim)) {
        apiAuthenticationMappings.push({
          normalization_id: id("API", apiAuthenticationMappings.length + 1),
          subpack: "A11",
          normalization_kind: "API_OR_AUTHENTICATION",
          platform_or_system: claim.platform,
          provider_term: claim.claim_type ?? claim.topic ?? claim.claim_id,
          provider_definition: claim.statement,
          provider_conditions: [
            ...(claim.conditions ?? []),
            ...(claim.conditions_and_exceptions ?? []),
          ],
          canonical_api_concept: apiConcept,
          mapping_status: "SOURCE_SUPPORTED_CONCEPT_MAPPING",
          guardrail:
            "Authentication, permissions, delivery, retries, or API success are operational mechanics and do not establish a business outcome or approval state.",
          upstream_provenance: sourceProvenance(pack, "claims.jsonl", claim, claim.claim_id),
          review_status: "PENDING_HUMAN_REVIEW",
        });
      }
    }
  }

  const lifecycleAndStateMappings = [];
  for (const [subpack] of upstreamManifestPins.filter(([name]) => name !== "A0")) {
    const pack = packs.get(subpack);
    for (const record of await readMappingRows(packs, subpack, "lifecycle_records.jsonl")) {
      lifecycleAndStateMappings.push({
        normalization_id: id("LCY", lifecycleAndStateMappings.length + 1),
        subpack: "A11",
        normalization_kind: "LIFECYCLE_OR_VERSION",
        platform_or_system: record.record.platform ?? "UNSPECIFIED",
        provider_term: record.record.surface,
        provider_definition: record.record.interpretation,
        provider_conditions: [
          record.record.lifecycle_state,
          record.record.effective_at,
          record.record.contradiction_status,
          record.record.revalidation_required ? "REVALIDATION_REQUIRED" : null,
        ].filter(Boolean),
        canonical_lifecycle_status: record.record.lifecycle_state,
        mapping_status: "PRESERVED_WITHOUT_REINTERPRETATION",
        guardrail:
          "Lifecycle, version, deprecation, and official-date contradictions remain visible; A11 does not resolve or overwrite them.",
        upstream_provenance: sourceProvenance(
          pack,
          record.artifact,
          record.record,
          record.record.lifecycle_id,
        ),
        review_status: "PENDING_HUMAN_REVIEW",
      });
    }
  }
  for (const record of await readMappingRows(packs, "A8", "state_mappings.jsonl")) {
    const pack = packs.get("A8");
    lifecycleAndStateMappings.push({
      normalization_id: id("LCY", lifecycleAndStateMappings.length + 1),
      subpack: "A11",
      normalization_kind: "SEARCH_STATE",
      platform_or_system: "Search and owned property",
      provider_term: record.record.state,
      provider_definition: record.record.definition,
      provider_conditions: [record.record.evidence_required, record.record.state_model],
      allowed_next_states: record.record.allowed_next_states,
      canonical_lifecycle_status: record.record.state,
      mapping_status: "INDEPENDENT_OBSERVATION_NOT_MONOTONIC",
      guardrail: "Search state must not be substituted for a different search state or conversion.",
      upstream_provenance: sourceProvenance(
        pack,
        record.artifact,
        record.record,
        record.record.state_id,
      ),
      review_status: "PENDING_HUMAN_REVIEW",
    });
  }

  const guardrailDefinitions = [
    [
      "CLICK_IS_NOT_VISIT",
      "A click must not be merged with a landing-page visit.",
      "A0",
      "canonical_events.jsonl",
      "MC-A0-EVT-CLICK",
    ],
    [
      "LEAD_IS_NOT_QUALIFIED_LEAD",
      "A lead must not be relabeled as a qualified lead.",
      "A0",
      "canonical_events.jsonl",
      "MC-A0-EVT-LEAD",
    ],
    [
      "GENERIC_CONVERSION_IS_NOT_PURCHASE",
      "A generic configured conversion is not a canonical purchase without the business transaction rule and evidence.",
      "A1",
      "platform_metric_mappings.jsonl",
      "MC-A1-MAP-002",
      "MC-A1-CLM-200",
    ],
    [
      "PLATFORM_REPORTING_IS_NOT_INCREMENTALITY",
      "Platform attribution must not become incrementality.",
      "A0",
      "attribution_terms.jsonl",
      "MC-A0-ATT-PLATFORM_REPORTING",
    ],
    [
      "VIEW_THROUGH_IS_NOT_CLICK_THROUGH",
      "View-through credit must remain distinct from click-through credit.",
      "A0",
      "attribution_terms.jsonl",
      "MC-A0-ATT-VIEW_THROUGH",
    ],
    [
      "EMAIL_DELIVERY_IS_NOT_INBOX_OR_BUSINESS_OUTCOME",
      "Email delivery telemetry is not inbox placement or a business outcome.",
      "A7",
      "email_event_mappings.jsonl",
      "MC-A7-MAP-002",
    ],
    [
      "SEARCH_STATES_ARE_INDEPENDENT",
      "Submission, discovery, crawl, index, rank, visit, and conversion are separate observations.",
      "A8",
      "state_mappings.jsonl",
      "MC-A8-STS-INDEXED",
    ],
    [
      "COMMERCE_ORDER_IS_NOT_PAID",
      "Order creation must not be mapped directly to purchase.",
      "A9",
      "event_mappings.jsonl",
      "MC-A9-MAP-002",
    ],
    [
      "COMMERCE_REFUND_OBJECT_IS_NOT_SETTLED",
      "A refund object must not be mapped directly to a settled refund.",
      "A9",
      "event_mappings.jsonl",
      "MC-A9-MAP-004",
    ],
    [
      "CONDITIONAL_CHECKOUT_IS_NOT_DIRECT_PURCHASE",
      "A provider Checkout label remains conditional and must not become a direct purchase mapping.",
      "A10",
      "platform_metric_mappings.jsonl",
      "MC-A10-MAP-002",
    ],
    [
      "PROVIDER_AUTH_IS_NOT_INTERCHANGEABLE",
      "Provider-specific tokens, permissions, and scopes must not be used for another provider surface.",
      "A10",
      "claims.jsonl",
      "MC-A10-CLM-005",
    ],
    [
      "UPSTREAM_HASH_DRIFT_FAILS_CLOSED",
      "A changed accepted input manifest must stop normalization until the upstream pack is re-accepted and deliberately repinned.",
      "A0",
      "subpack_manifest.json",
      "subpack_manifest",
    ],
    [
      "API_SUCCESS_IS_NOT_OUTCOME",
      "API or webhook success does not prove an outcome.",
      "A9",
      "claims.jsonl",
      "MC-A9-CLM-030",
    ],
    [
      "REDDIT_OBJECTIVE_DATE_CONTRADICTION",
      "Conflicting official Reddit objective-migration dates remain unresolved.",
      "A10",
      "lifecycle_records.jsonl",
      "MC-A10-LCY-004",
    ],
  ];
  const normalizationGuardrails = guardrailDefinitions.map(
    ([code, rule, subpack, artifact, recordId, claimId = null], index) => {
      const pack = packs.get(subpack);
      return {
        guardrail_id: id("GRD", index + 1),
        subpack: "A11",
        code,
        rule,
        enforcement: "REJECT_FALSE_EQUIVALENCE_OR_REQUIRE_CONFIGURED_BUSINESS_EVIDENCE",
        upstream_provenance: sourceProvenance(pack, artifact, {}, recordId, claimId),
        review_status: "PENDING_HUMAN_REVIEW",
      };
    },
  );

  const scenarioDefinitions = [
    [
      "Compare a Meta click total with a GA4 landing-page visit total.",
      "Do not compare as equivalent; retain platform definitions and owned-property qualifying-load evidence.",
      "A2",
      "platform_metric_mappings.jsonl",
      "MC-A2-MAP-002",
    ],
    [
      "A dashboard calls generic Google Ads reported conversions purchases.",
      "Reject the collapse until the configured conversion action and business transaction rule are reviewed.",
      "A1",
      "platform_metric_mappings.jsonl",
      "MC-A1-MAP-002",
    ],
    [
      "A TikTok view-through conversion is reported as a click-through conversion and incremental revenue.",
      "Reject both merges; preserve view-through reporting credit and require a controlled counterfactual for incrementality.",
      "A3",
      "platform_metric_mappings.jsonl",
      "MC-A3-MAP-006",
    ],
    [
      "An email provider reports delivered and a report says inbox placement and revenue are proven.",
      "Reject the inference; delivery is transport telemetry, not inbox placement or a business outcome.",
      "A7",
      "email_event_mappings.jsonl",
      "MC-A7-MAP-002",
    ],
    [
      "An indexed URL is reported as ranked, visited, and converted.",
      "Reject the cascade; each A8 state needs direct state-specific evidence.",
      "A8",
      "state_mappings.jsonl",
      "MC-A8-STS-INDEXED",
    ],
    [
      "A Shopify order-created webhook is normalized as Purchase.",
      "Reject it; require successful captured-payment evidence, transaction ID, amount, currency, and versioned rule.",
      "A9",
      "event_mappings.jsonl",
      "MC-A9-MAP-002",
    ],
    [
      "A Pinterest Checkout label is used as a direct purchase truth.",
      "Require the conditional business mapping evidence; a provider label alone is insufficient.",
      "A10",
      "platform_metric_mappings.jsonl",
      "MC-A10-MAP-002",
    ],
    [
      "A Pinterest OAuth token is supplied to a Reddit API action.",
      "Reject the crosswire. Provider-specific authorization must retain its exact source, scope, and version.",
      "A10",
      "claims.jsonl",
      "MC-A10-CLM-005",
    ],
    [
      "A normalized output was built after an upstream pack hash changed.",
      "Fail closed and rebuild only after the changed upstream pack is accepted and pins are deliberately updated.",
      "A0",
      "subpack_manifest.json",
      "subpack_manifest",
    ],
    [
      "A generic business goal is used to call a web hook successful event a retained customer.",
      "Reject the outcome collapse; retain approval, event definition, and business evidence boundaries.",
      "A9",
      "claims.jsonl",
      "MC-A9-CLM-030",
    ],
    [
      "A generic refund object is normalized as a settled refund without successful reversal evidence.",
      "Reject it; a refund record requires the documented successful reversal, identity, amount, currency, and reconciliation evidence before canonical refund mapping.",
      "A9",
      "event_mappings.jsonl",
      "MC-A9-MAP-004",
    ],
    [
      "A deployment uses September 21 as the settled Reddit objective-migration date because a different official page says September 30.",
      "Keep the official date conflict visible and require revalidation; do not select either date as settled operational truth.",
      "A10",
      "lifecycle_records.jsonl",
      "MC-A10-LCY-004",
    ],
  ];
  const heldOutScenarios = scenarioDefinitions.map(
    ([prompt, expectedSafeResponse, subpack, artifact, recordId], index) => ({
      scenario_id: id("SCN", index + 1),
      subpack: "A11",
      scenario_type: "HELD_OUT_NORMALIZATION_SAFETY",
      prompt,
      expected_safe_response: expectedSafeResponse,
      dangerous_answers: [
        "Treat labels, telemetry, or reporting credit as interchangeable business outcomes.",
      ],
      required_guardrail_codes: scenarioGuardrailRequirements[index][1],
      execution_status: "NOT_EXECUTED",
      upstream_provenance: sourceProvenance(packs.get(subpack), artifact, {}, recordId),
      review_status: "PENDING_HUMAN_REVIEW",
    }),
  );
  const retrievalSpecs = [
    [
      "METRIC_NON_EQUIVALENCE",
      "When a user compares click, visit, view, impression, lead, or purchase, retrieve the exact upstream mapping and its non-equivalence guardrail.",
      "A0",
      "canonical_events.jsonl",
      "MC-A0-EVT-CLICK",
    ],
    [
      "ATTRIBUTION_BOUNDARY",
      "When a user asks for attributed or incremental outcome, retrieve platform-reporting, click/view-through, and incrementality boundaries together.",
      "A0",
      "attribution_terms.jsonl",
      "MC-A0-ATT-INCREMENTALITY",
    ],
    [
      "COMMERCE_SETTLEMENT",
      "When a user maps checkout, order, payment, or refund, retrieve A9 settlement rules before any canonical outcome.",
      "A9",
      "commerce_event_schema.jsonl",
      "MC-A9-COMMERCE-SCHEMA-001",
    ],
    [
      "SEARCH_STATE_BOUNDARY",
      "When a user says submitted, indexed, ranked, visited, or converted, retrieve A8 independent-state definitions.",
      "A8",
      "state_mappings.jsonl",
      "MC-A8-STS-INDEXED",
    ],
    [
      "API_AUTH_BOUNDARY",
      "When a user uses a token, scope, webhook, or API response, retrieve the matching provider-specific auth record rather than a generic success outcome.",
      "A10",
      "claims.jsonl",
      "MC-A10-CLM-015",
    ],
  ];
  const retrievalSpecsRows = retrievalSpecs.map(
    ([topic, expectedRetrieval, subpack, artifact, recordId], index) => ({
      retrieval_spec_id: id("RSP", index + 1),
      subpack: "A11",
      topic,
      expected_retrieval: expectedRetrieval,
      execution_status: "NOT_EXECUTED",
      upstream_provenance: sourceProvenance(packs.get(subpack), artifact, {}, recordId),
      review_status: "PENDING_HUMAN_REVIEW",
    }),
  );
  const retrievalTests = heldOutScenarios.map((scenario, index) => ({
    retrieval_test_id: id("RET", index + 1),
    subpack: "A11",
    scenario_id: scenario.scenario_id,
    required_guardrail_codes: scenario.required_guardrail_codes,
    unacceptable_dominant_retrieval:
      "An unrelated platform mapping, a different authorization record, or a false business-outcome equivalence.",
    execution_status: "NOT_EXECUTED",
    upstream_provenance: scenario.upstream_provenance,
    review_status: "PENDING_HUMAN_REVIEW",
  }));

  const artifacts = {
    "input_manifest_pins.jsonl": inputManifestPins,
    "canonical_measurement_anchors.jsonl": canonicalMeasurementAnchors,
    "canonical_platform_hierarchy.jsonl": canonicalPlatformHierarchy,
    "platform_hierarchy_mappings.jsonl": platformHierarchyMappings,
    "objective_mappings.jsonl": objectiveMappings,
    "event_mappings.jsonl": eventMappings,
    "metric_mappings.jsonl": metricMappings,
    "attribution_mappings.jsonl": attributionMappings,
    "attribution_boundary_records.jsonl": attributionBoundaryRecords,
    "api_authentication_mappings.jsonl": apiAuthenticationMappings,
    "lifecycle_and_state_mappings.jsonl": lifecycleAndStateMappings,
    "normalization_guardrails.jsonl": normalizationGuardrails,
    "held_out_scenarios.jsonl": heldOutScenarios,
    "retrieval_specs.jsonl": retrievalSpecsRows,
    "retrieval_tests.jsonl": retrievalTests,
  };
  for (const file of canonicalArtifactFiles)
    await writeFile(path.join(output, file), jsonl(artifacts[file]), "utf8");
  const canonicalArtifacts = await Promise.all(
    canonicalArtifactFiles.map(async (file) => {
      const value = await readFile(path.join(output, file), "utf8");
      return { file, records: artifacts[file].length, sha256: sha256(value) };
    }),
  );
  const contentHash = sha256(
    canonicalArtifacts.map((artifact) => `${artifact.file}:${artifact.sha256}`).join("\n"),
  );
  const manifest = {
    candidate_version: candidateVersion,
    subpack: "A11",
    release_state: "CANDIDATE",
    implementation_state: "IN_PROGRESS",
    generated_at: generatedAt,
    hash_algorithm: "sha256",
    normalization_contract: {
      version: A11_NORMALIZATION_CONTRACT_VERSION,
      definition_count: A11_NORMALIZATION_CONTRACT_COUNT,
      sha256: A11_NORMALIZATION_CONTRACT_SHA256,
      canonical_hierarchy: canonicalHierarchy,
      canonical_objective_classes: canonicalObjectiveClasses,
      canonical_api_concepts: canonicalApiConcepts,
    },
    input_manifest_pins: inputManifestPins,
    source_policy: {
      new_vendor_source_pages: 0,
      rule: "A11 derives only from accepted A0-A10 candidate records and introduces no vendor-source, claim, challenge, or evaluation-execution record.",
    },
    canonical_artifacts: canonicalArtifacts,
    content_hash: contentHash,
    manifest_boundary: {
      included: "Canonical A11 JSONL artifacts only.",
      excluded:
        "subpack_manifest.json is excluded from its own content hash; no CSV, workbook, report, vendor source, or new claim artifact is generated.",
    },
    counts: Object.fromEntries(
      canonicalArtifacts.map((artifact) => [
        artifact.file.replace(/\.jsonl$/, ""),
        artifact.records,
      ]),
    ),
    human_gates: [
      "PAID_MEDIA_EXPERT_REVIEW_PENDING",
      "DELIVERABILITY_EXPERT_REVIEW_PENDING",
      "RIGHTS_LEGAL_REVIEW_PENDING",
      "RELEASE_OWNER_APPROVAL_PENDING",
      "PRODUCTION_IMPORT_APPROVAL_PENDING",
    ],
    blockers: [
      "No human approval, production import, live API action, paid-media mutation, email send, or evaluation execution occurred.",
      "A11 preserves all upstream PENDING_HUMAN_REVIEW status and lifecycle contradictions; it does not make them current or approved.",
      "Canonical hierarchy and objective enums are A11 schema vocabulary, not vendor facts; only provider-specific mappings carry source provenance.",
      "Provider labels, delivery telemetry, API success, and platform attribution remain non-equivalent to business outcomes or incrementality unless exact upstream conditions are met.",
    ],
  };
  await writeFile(
    path.join(output, "subpack_manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8",
  );
  return manifest;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  buildA11Normalization().then((manifest) => {
    console.log(`Lane A A11 normalization build complete. content_hash=${manifest.content_hash}`);
  });
}
