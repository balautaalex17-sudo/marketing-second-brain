import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defaultBundle = path.join(root, "data", "marketing-core-v0.3-candidate");
const inputRoot = path.join(root, "data", "marketing-core-v0.2-candidate");

export const canonicalFiles = [
  "input_registry.json",
  "canonical_nodes.jsonl",
  "cross_lane_relationships.jsonl",
  "contradictions.jsonl",
  "decision_router.jsonl",
  "diagnostic_procedures.jsonl",
  "playbooks.jsonl",
  "anti_playbooks.jsonl",
  "retrieval_policy.json",
  "context_packet_contract.json",
  "evaluation_scenarios.jsonl",
  "retrieval_tests.jsonl",
  "human_review_queue.jsonl",
];

const laneManifestPaths = {
  A: "data/marketing-core-v0.2-candidate/lane-a/a13/subpack_manifest.json",
  B: "data/marketing-core-v0.2-candidate/lane-b/manifest.json",
  C: "data/marketing-core-v0.2-candidate/lane-c/manifest.json",
  D: "data/marketing-core-v0.2-candidate/lane-d/manifest.json",
  E: "data/marketing-core-v0.2-candidate/lane-e/manifest.json",
  F: "data/marketing-core-v0.2-candidate/lane-f/manifest.json",
  G: "data/marketing-core-v0.2-candidate/lane-g/manifest.json",
  I: "data/marketing-core-v0.2-candidate/lane-i/manifest.json",
};

const knowledgeTypes = new Set([
  "PLATFORM_MECHANIC",
  "PLATFORM_PROCEDURE",
  "SCIENTIFIC_FINDING",
  "CASE_OBSERVATION",
  "PRACTITIONER_PROCEDURE",
  "TACIT_RULE",
  "FRAMEWORK",
  "CREATIVE_OBSERVATION",
  "CREATIVE_HYPOTHESIS",
  "CUSTOMER_RESEARCH_FINDING",
  "DIAGNOSTIC_PATTERN",
  "OPEN_MEDIA_SIGNAL",
  "RESEARCH_QUESTION",
]);
const memoryStates = new Set([
  "FACT",
  "HYPOTHESIS",
  "OBSERVATION",
  "LOCAL_LESSON",
  "REPLICATED_LESSON",
  "INDUSTRY_CANDIDATE",
  "GLOBAL_LESSON",
  "REJECTED",
  "STALE",
]);
const relationshipTypes = new Set([
  "SUPPORTS",
  "CONTRADICTS",
  "QUALIFIES",
  "EXPLAINS",
  "IMPLEMENTS",
  "EXAMPLE_OF",
  "APPLIES_WHEN",
  "FAILS_WHEN",
  "REQUIRES",
  "MEASURED_BY",
  "TEST_WITH",
  "OBSERVED_IN",
  "DISCOVERY_LEAD_FOR",
]);
const reconciliationClasses = new Set([
  "EXACT_DUPLICATE",
  "SEMANTIC_DUPLICATE",
  "OVERLAPPING",
  "COMPLEMENTARY",
  "APPARENT_CONTRADICTION",
  "TRUE_CONTRADICTION",
]);
const laneValues = new Set(["A", "B", "C", "D", "E", "F", "G", "I"]);
const problemRules = [
  ["ATTRIBUTION", /attribution|incremental|incrementality|counterfactual/],
  ["PRICING", /price|pricing|package|willingness.to.pay|surcharge/],
  ["RETENTION", /retention|churn|retained|repeat customer/],
  ["ONBOARDING", /onboarding|activation|time.to.value|feature enablement/],
  ["SIGNUP", /\bsign.?up\b|\bregistration\b|\bforms?\b|account creation/],
  ["LANDING_PAGE", /landing.page|bounce|page exit|cta|checkout/],
  ["CREATIVE", /creative|copy|hook|ad format|message sequence/],
  ["POSITIONING", /positioning|category design|distinctive|mental availability/],
  ["OFFER", /offer|discount|risk reversal|promotion/],
  ["BRAND", /brand|salience|penetration|loyalty/],
  ["CUSTOMER_RESEARCH", /interview|survey|customer research|usability|support ticket/],
  ["EXPERIMENTATION", /experiment|randomi|statistical|sample|test design/],
  ["LIFECYCLE", /lifecycle|email|sms|re.engagement/],
  ["SCALING", /scale|scaling|budget|marginal economics/],
  ["CHANNEL", /channel|paid search|paid social|seo|organic|media mix/],
  ["ACQUISITION", /acquisition|cac|traffic quality|new customer/],
  ["MARKET_DEMAND", /market demand|market size|category demand/],
  ["MEASUREMENT", /measurement|metric|tracking|event|telemetry|reporting/],
];

const normalizeText = (value) => `${value.replace(/\r\n?/g, "\n").trimEnd()}\n`;
const sha256 = (value) => createHash("sha256").update(value, "utf8").digest("hex");
const duplicateValues = (values) => {
  const seen = new Set();
  const duplicates = new Set();
  for (const value of values) {
    if (seen.has(value)) duplicates.add(value);
    seen.add(value);
  }
  return [...duplicates];
};
const uniqueValues = (values) => [...new Set(values)];
const sameStringSet = (a, b) =>
  Array.isArray(a) &&
  Array.isArray(b) &&
  JSON.stringify(uniqueValues(a).sort()) === JSON.stringify(uniqueValues(b).sort());
const classifyProblems = (text) => {
  const value = text.toLowerCase();
  const matches = problemRules
    .filter(([, expression]) => expression.test(value))
    .map(([problem]) => problem);
  return matches.length ? matches : ["UNKNOWN"];
};

async function readJson(file) {
  return JSON.parse(await readFile(file, "utf8"));
}

async function readJsonl(file) {
  const raw = normalizeText(await readFile(file, "utf8"));
  return raw
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => ({ row: JSON.parse(line), line, recordHash: sha256(line) }));
}

function primaryRecordId(row) {
  const referenceField =
    /^(source_record|related|supporting|contradicting|possible|expected|resolved|from|to|canonical|mechanics|provider)_/;
  return Object.entries(row).find(
    ([field, value]) =>
      field.endsWith("_id") && typeof value === "string" && !referenceField.test(field),
  )?.[1];
}

async function listJsonlFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await listJsonlFiles(absolute)));
    else if (entry.name.endsWith(".jsonl")) files.push(absolute);
  }
  return files;
}

async function originalIndex() {
  const index = new Map();
  for (const lane of laneValues) {
    const directory = path.join(inputRoot, `lane-${lane.toLowerCase()}`);
    for (const file of await listJsonlFiles(directory)) {
      const relative = path.relative(root, file).replaceAll("\\", "/");
      for (const entry of await readJsonl(file)) {
        const id = primaryRecordId(entry.row);
        if (!id) continue;
        if (index.has(id)) throw new Error(`Frozen inputs contain duplicate primary ID ${id}.`);
        index.set(id, { lane, artifact: relative, ...entry });
      }
    }
  }
  return index;
}

async function verifyFrozenManifest(lane, registryRow, errors) {
  const manifestPath = path.join(root, laneManifestPaths[lane]);
  const manifest = await readJson(manifestPath);
  const artifacts = manifest.files ?? manifest.canonical_artifacts;
  const directory = path.dirname(manifestPath);
  const metadata = [];
  for (const artifact of artifacts) {
    const body = normalizeText(await readFile(path.join(directory, artifact.file), "utf8"));
    const records = artifact.file.endsWith(".jsonl") ? body.trim().split("\n").length : 1;
    const actual = { file: artifact.file, records, sha256: sha256(body) };
    metadata.push(actual);
    if (artifact.sha256 !== actual.sha256 || artifact.records !== actual.records)
      errors.push(`Frozen Lane ${lane} artifact drift: ${artifact.file}.`);
  }
  const aggregate = metadata.map((item) => `${item.file}:${item.sha256}`).join("\n");
  const contentHash = sha256(lane === "A" ? aggregate : `${aggregate}\n`);
  if (contentHash !== manifest.content_hash)
    errors.push(`Frozen Lane ${lane} aggregate content hash does not reproduce.`);
  if (registryRow.manifest_hash !== contentHash)
    errors.push(`Input registry hash mismatch for Lane ${lane}.`);
  const manifestHash = sha256(normalizeText(await readFile(manifestPath, "utf8")));
  if (registryRow.manifest_file_hash !== manifestHash)
    errors.push(`Input registry manifest-file hash mismatch for Lane ${lane}.`);
}

function requireFields(row, fields, label, errors) {
  for (const field of fields)
    if (row[field] === undefined || row[field] === null || row[field] === "")
      errors.push(`${label} is missing ${field}.`);
}

export async function validateBundle(
  bundleDirectory = defaultBundle,
  { checkManifest = true, checkFrozenInputs = true } = {},
) {
  const errors = [];
  const data = {};
  for (const file of canonicalFiles) {
    const absolute = path.join(bundleDirectory, file);
    try {
      data[file] = file.endsWith(".jsonl")
        ? (await readJsonl(absolute)).map((entry) => entry.row)
        : await readJson(absolute);
    } catch (error) {
      errors.push(`Cannot parse ${file}: ${error.message}`);
    }
  }
  if (errors.length) return { errors, summary: null };

  const manifest = await readJson(path.join(bundleDirectory, "manifest.json"));
  if (checkManifest) {
    if (manifest.candidate_id !== "MARKETING_CORE_V0.3_CANDIDATE")
      errors.push("Manifest candidate_id is invalid.");
    if (manifest.release_state !== "CANDIDATE") errors.push("Manifest must remain CANDIDATE.");
    if (manifest.independent_review_verdict !== "FIX_FIRST")
      errors.push("Manifest must preserve the independent FIX_FIRST verdict.");
    if (manifest.final_review_verdict !== "SHIP_AFTER_FIX_FIRST")
      errors.push("Manifest must record the remediated SHIP_AFTER_FIX_FIRST disposition.");
    if (manifest.release_engineering_disposition !== "SHIP")
      errors.push("Manifest release-engineering disposition must be SHIP.");
    if (
      manifest.review_remediation_status !== "ALL_RELEASE_BLOCKING_FINDINGS_FIXED_AND_REVALIDATED"
    )
      errors.push("Manifest review remediation status is incomplete.");
    if (!Array.isArray(manifest.files) || manifest.files.length !== canonicalFiles.length)
      errors.push(`Manifest must list exactly ${canonicalFiles.length} canonical artifacts.`);
    const metadata = [];
    for (const file of canonicalFiles) {
      const body = normalizeText(await readFile(path.join(bundleDirectory, file), "utf8"));
      const records = file.endsWith(".jsonl") ? body.trim().split("\n").length : 1;
      const actual = { file, records, sha256: sha256(body) };
      metadata.push(actual);
      const recorded = manifest.files.find((item) => item.file === file);
      if (!recorded || recorded.sha256 !== actual.sha256 || recorded.records !== records)
        errors.push(`Manifest hash or count mismatch for ${file}.`);
    }
    const contentHash = sha256(
      metadata.map((item) => `${item.file}:${item.sha256}`).join("\n") + "\n",
    );
    if (manifest.content_hash !== contentHash)
      errors.push("Manifest aggregate content hash mismatch.");
  }

  const registry = data["input_registry.json"];
  if (registry.integrity_status !== "VERIFIED") errors.push("Input registry is not VERIFIED.");
  if (!Array.isArray(registry.lanes) || registry.lanes.length !== 8)
    errors.push("Input registry must contain eight lanes.");
  if (duplicateValues(registry.lanes.map((row) => row.lane)).length)
    errors.push("Input registry contains duplicate lanes.");
  for (const lane of laneValues) {
    const row = registry.lanes.find((item) => item.lane === lane);
    if (!row) errors.push(`Input registry is missing Lane ${lane}.`);
    else if (checkFrozenInputs) await verifyFrozenManifest(lane, row, errors);
  }

  const originals = await originalIndex();
  const nodes = data["canonical_nodes.jsonl"];
  const nodeIds = new Set(nodes.map((row) => row.node_id));
  const nodeById = new Map(nodes.map((row) => [row.node_id, row]));
  const nodeByOriginal = new Map(
    nodes.flatMap((node) =>
      (node.original_records ?? []).map((record) => [record.record_id, node]),
    ),
  );
  if (duplicateValues(nodes.map((row) => row.node_id)).length)
    errors.push("Canonical node IDs must be unique.");
  for (const node of nodes) {
    requireFields(
      node,
      [
        "node_id",
        "knowledge_type",
        "memory_state",
        "statement",
        "evidence_profile",
        "original_records",
      ],
      node.node_id,
      errors,
    );
    if (!knowledgeTypes.has(node.knowledge_type))
      errors.push(`${node.node_id} has invalid knowledge_type ${node.knowledge_type}.`);
    if (!memoryStates.has(node.memory_state))
      errors.push(`${node.node_id} has invalid memory_state ${node.memory_state}.`);
    for (const field of [
      "evidence_type",
      "evidence_strength",
      "causal_strength",
      "context_match",
      "recency",
      "transferability",
      "rights_status",
    ])
      if (!node.evidence_profile?.[field])
        errors.push(`${node.node_id} lacks evidence_profile.${field}.`);
    if (node.evidence_profile?.rights_status !== "REFERENCE_ONLY")
      errors.push(`${node.node_id} does not preserve the reference-only rights boundary.`);
    for (const original of node.original_records ?? []) {
      const source = originals.get(original.record_id);
      if (!source)
        errors.push(`${node.node_id} references missing original ${original.record_id}.`);
      else {
        if (source.lane !== original.lane || source.artifact !== original.artifact)
          errors.push(`${node.node_id} original lane/artifact traceability mismatch.`);
        if (source.recordHash !== original.record_sha256)
          errors.push(`${node.node_id} original record hash mismatch.`);
      }
    }
    const primarySource = originals.get(node.original_records?.[0]?.record_id);
    const expectedProblems = classifyProblems(
      `${node.original_records?.[0]?.record_id ?? ""} ${primarySource?.row.name ?? primarySource?.row.title ?? primarySource?.row.topic ?? ""} ${node.statement} ${JSON.stringify(primarySource?.row.applicability ?? {})}`,
    );
    if (!sameStringSet(node.problem_types, expectedProblems))
      errors.push(`${node.node_id} problem_types do not reproduce from the canonical text.`);
    const lane = node.original_records?.[0]?.lane;
    if (lane === "I" && node.memory_state === "FACT")
      errors.push(`${node.node_id} unsafely promotes Lane I to FACT.`);
    if (lane === "I" && !["OPEN_MEDIA_SIGNAL", "RESEARCH_QUESTION"].includes(node.knowledge_type))
      errors.push(`${node.node_id} gives Lane I a non-discovery knowledge type.`);
    if (lane === "F" && node.evidence_profile.causal_strength !== "PREVALENCE_IS_NOT_EFFECTIVENESS")
      errors.push(`${node.node_id} promotes creative prevalence toward causal evidence.`);
    if (lane === "C" && node.evidence_profile.transferability !== "CASE_CONTEXT_ONLY")
      errors.push(`${node.node_id} promotes a case beyond its context.`);
    if (lane === "D" && node.knowledge_type === "TACIT_RULE" && node.memory_state === "FACT")
      errors.push(`${node.node_id} promotes a practitioner heuristic to FACT.`);
    if (
      lane === "E" &&
      ["LE-FRM", "LE-CLM"].some((prefix) => originalId(node).startsWith(prefix)) &&
      node.knowledge_type !== "FRAMEWORK"
    )
      errors.push(`${node.node_id} does not remain typed as FRAMEWORK.`);
    if (node.stale_status === "STALE" && node.memory_state !== "STALE")
      errors.push(`${node.node_id} is stale but remains in an active memory state.`);
  }

  const relationships = data["cross_lane_relationships.jsonl"];
  if (duplicateValues(relationships.map((row) => row.relationship_id)).length)
    errors.push("Cross-lane relationship IDs must be unique.");
  for (const row of relationships) {
    requireFields(
      row,
      [
        "relationship_id",
        "from_node_id",
        "to_node_id",
        "relationship_type",
        "original_record_ids",
        "original_lanes",
      ],
      row.relationship_id,
      errors,
    );
    if (!relationshipTypes.has(row.relationship_type))
      errors.push(`${row.relationship_id} has invalid relationship type.`);
    if (!reconciliationClasses.has(row.reconciliation_class))
      errors.push(`${row.relationship_id} has invalid reconciliation class.`);
    if (!nodeIds.has(row.from_node_id) || !nodeIds.has(row.to_node_id))
      errors.push(`${row.relationship_id} references a missing canonical node.`);
    if (row.original_lanes?.length !== 2 || row.original_lanes[0] === row.original_lanes[1])
      errors.push(`${row.relationship_id} is not cross-lane.`);
    for (const id of row.original_record_ids ?? [])
      if (!originals.has(id))
        errors.push(`${row.relationship_id} references missing original ${id}.`);
  }

  const semanticClusters = new Map();
  for (const node of nodes) {
    if (node.semantic_cluster_id) {
      if (!semanticClusters.has(node.semantic_cluster_id))
        semanticClusters.set(node.semantic_cluster_id, []);
      semanticClusters.get(node.semantic_cluster_id).push(node);
      if (node.reconciliation_class !== "SEMANTIC_DUPLICATE")
        errors.push(`${node.node_id} has a semantic cluster without SEMANTIC_DUPLICATE status.`);
    } else if (node.reconciliation_class === "SEMANTIC_DUPLICATE") {
      errors.push(`${node.node_id} is a semantic duplicate without a stable cluster ID.`);
    }
  }
  for (const [clusterId, clusterNodes] of semanticClusters) {
    if (clusterNodes.length < 2)
      errors.push(`${clusterId} contains fewer than two canonical nodes.`);
    const expectedOriginals = uniqueValues(
      clusterNodes.flatMap((node) =>
        (node.original_records ?? []).map((record) => record.record_id),
      ),
    ).sort();
    for (const node of clusterNodes)
      if (!sameStringSet(node.semantic_cluster_original_record_ids, expectedOriginals))
        errors.push(`${node.node_id} has an incomplete semantic cluster membership list.`);
  }
  for (const row of relationships.filter(
    (relationship) => relationship.reconciliation_class === "SEMANTIC_DUPLICATE",
  )) {
    const fromNode = nodeById.get(row.from_node_id);
    const toNode = nodeById.get(row.to_node_id);
    if (
      !fromNode?.semantic_cluster_id ||
      fromNode.semantic_cluster_id !== toNode?.semantic_cluster_id
    )
      errors.push(`${row.relationship_id} semantic duplicates do not share a stable cluster.`);
  }
  if (checkManifest && manifest.counts?.semantic_clusters !== semanticClusters.size)
    errors.push("Manifest semantic cluster count mismatch.");

  const contradictions = data["contradictions.jsonl"];
  for (const row of contradictions) {
    requireFields(
      row,
      [
        "conflict_id",
        "record_a",
        "record_b",
        "conflict_type",
        "same_question",
        "same_context",
        "same_outcome",
        "same_time_horizon",
        "same_population",
        "same_channel",
        "same_estimand",
        "likely_explanation",
        "decision_rule",
        "unresolved",
      ],
      row.conflict_id,
      errors,
    );
    if (!originals.has(row.record_a) || !originals.has(row.record_b))
      errors.push(`${row.conflict_id} references missing original records.`);
    if (!nodeIds.has(row.node_a) || !nodeIds.has(row.node_b))
      errors.push(`${row.conflict_id} references missing canonical nodes.`);
    if (typeof row.unresolved !== "boolean")
      errors.push(`${row.conflict_id}.unresolved must be boolean.`);
  }

  const routers = data["decision_router.jsonl"];
  if (routers.length !== 20) errors.push("Decision router must contain all 20 problem classes.");
  for (const row of routers) {
    for (const field of [
      "primary",
      "supporting",
      "case_context",
      "frameworks",
      "mechanics",
      "discovery_only",
    ])
      for (const lane of row[field] ?? [])
        if (!laneValues.has(lane)) errors.push(`${row.router_id} contains invalid lane ${lane}.`);
    if (row.discovery_only?.some((lane) => lane !== "I"))
      errors.push(`${row.router_id} gives discovery-only status to a non-I lane.`);
  }

  const procedures = data["diagnostic_procedures.jsonl"];
  if (procedures.length < 10 || procedures.length > 15)
    errors.push("Diagnostic procedures must remain within 10-15.");
  for (const row of procedures) {
    requireFields(
      row,
      [
        "procedure_id",
        "problem",
        "required_inputs",
        "diagnostic_sequence",
        "evidence_required",
        "lanes_used",
        "decision_points",
        "stop_conditions",
        "possible_actions",
        "experiment_trigger",
        "customer_research_trigger",
        "guardrail_metrics",
        "failure_modes",
        "supporting_record_ids",
      ],
      row.procedure_id,
      errors,
    );
    for (const id of row.supporting_record_ids ?? [])
      if (!originals.has(id)) errors.push(`${row.procedure_id} references missing support ${id}.`);
  }

  const playbooks = data["playbooks.jsonl"];
  if (playbooks.length < 12 || playbooks.length > 18)
    errors.push("Playbooks must remain within 12-18.");
  const playbookActions = playbooks.flatMap((playbook) =>
    (playbook.steps ?? []).map((step) => step.action),
  );
  if (duplicateValues(playbookActions).length)
    errors.push("Playbooks contain duplicated generic step actions.");
  for (const playbook of playbooks) {
    if (playbook.state !== "CANDIDATE") errors.push(`${playbook.playbook_id} is not CANDIDATE.`);
    requireFields(
      playbook.decision_contract ?? {},
      [
        "decision",
        "target_population",
        "treatment",
        "comparator",
        "primary_outcome",
        "decision_window",
        "rollout_unit",
      ],
      `${playbook.playbook_id} decision contract`,
      errors,
    );
    if (playbook.decision_contract?.treatment === playbook.decision_contract?.comparator)
      errors.push(`${playbook.playbook_id} treatment and comparator must differ.`);
    if (playbook.steps?.length !== 4)
      errors.push(`${playbook.playbook_id} must contain four operational steps.`);
    for (const id of playbook.supporting_record_ids ?? [])
      if (!originals.has(id))
        errors.push(`${playbook.playbook_id} references missing support ${id}.`);
    for (const step of playbook.steps ?? []) {
      requireFields(
        step,
        [
          "action",
          "why",
          "supporting_records",
          "evidence_type",
          "conditions",
          "stop_condition",
          "guardrail",
        ],
        `${playbook.playbook_id} step ${step.step}`,
        errors,
      );
      for (const id of step.supporting_records ?? [])
        if (!originals.has(id))
          errors.push(`${playbook.playbook_id} step references missing support ${id}.`);
      const expectedEvidenceTypes = uniqueValues(
        (step.supporting_records ?? [])
          .map((id) => nodeByOriginal.get(id)?.evidence_profile?.evidence_type)
          .filter(Boolean),
      );
      if (!sameStringSet(step.evidence_type, expectedEvidenceTypes))
        errors.push(`${playbook.playbook_id} step ${step.step} retypes supporting evidence.`);
      if (!Array.isArray(step.conditions) || !step.conditions.length)
        errors.push(`${playbook.playbook_id} step ${step.step} lacks operational conditions.`);
    }
  }

  const antiPlaybooks = data["anti_playbooks.jsonl"];
  if (antiPlaybooks.length < 20 || antiPlaybooks.length > 30)
    errors.push("Anti-playbooks must remain within 20-30.");
  for (const row of antiPlaybooks)
    for (const id of row.supporting_record_ids ?? [])
      if (!originals.has(id))
        errors.push(`${row.anti_playbook_id} references missing support ${id}.`);

  const policy = data["retrieval_policy.json"];
  if (policy.evidence_policy?.no_single_numeric_truth_score !== true)
    errors.push("Retrieval policy must reject a single numeric truth score.");
  if (policy.diversity_constraints?.lane_i_may_enter_key_evidence !== false)
    errors.push("Lane I must not enter key evidence.");
  if (policy.diversity_constraints?.lane_f_prevalence_may_enter_causal_evidence !== false)
    errors.push("Lane F prevalence must not enter causal evidence.");

  const contract = data["context_packet_contract.json"];
  if (!contract.properties?.emerging_signals?.knowledge_types?.includes("OPEN_MEDIA_SIGNAL"))
    errors.push("Context contract must route Lane I to emerging_signals.");
  if (!contract.properties?.key_evidence?.excludes_knowledge_types?.includes("OPEN_MEDIA_SIGNAL"))
    errors.push("Context contract must exclude open-media signals from key_evidence.");

  const scenarios = data["evaluation_scenarios.jsonl"];
  if (scenarios.length < 80 || scenarios.length > 120)
    errors.push("Evaluation scenarios must remain within 80-120.");
  if (!scenarios.some((row) => row.expected_disposition === "DO_NOT_ACT_OR_COLLECT_EVIDENCE"))
    errors.push("Evaluation set lacks adversarial do-not-act scenarios.");
  for (const row of scenarios)
    for (const id of row.required_record_ids ?? [])
      if (!originals.has(id)) errors.push(`${row.scenario_id} references missing record ${id}.`);

  const retrievalTests = data["retrieval_tests.jsonl"];
  if (retrievalTests.length < 30 || retrievalTests.length > 40)
    errors.push("Retrieval tests must remain within 30-40.");
  for (const row of retrievalTests) {
    if (row.live_execution_status !== "NOT_EXECUTED_NO_AUTHORIZED_IMPORT")
      errors.push(`${row.retrieval_test_id} invents a live retrieval result.`);
    for (const lane of [
      ...(row.expected_primary_lanes ?? []),
      ...(row.expected_supporting_lanes ?? []),
    ])
      if (!laneValues.has(lane)) errors.push(`${row.retrieval_test_id} has invalid lane ${lane}.`);
    for (const id of row.required_record_ids ?? [])
      if (!originals.has(id))
        errors.push(`${row.retrieval_test_id} references missing record ${id}.`);
  }

  const humanQueue = data["human_review_queue.jsonl"];
  if (humanQueue.length !== 7) errors.push("Human review queue must contain seven reviewer roles.");
  const allowedReviewIds = new Set([
    ...originals.keys(),
    ...playbooks.map((row) => row.playbook_id),
    ...procedures.map((row) => row.procedure_id),
  ]);
  for (const row of humanQueue) {
    if (row.sampling_strategy !== "RISK_BASED_EXACT_RECORD_SAMPLE")
      errors.push(`${row.review_queue_id} is not risk-based.`);
    for (const id of row.record_ids ?? [])
      if (!allowedReviewIds.has(id))
        errors.push(`${row.review_queue_id} references missing record ${id}.`);
  }

  if (manifest.boundaries?.lane_h !== "DEFERRED") errors.push("Lane H boundary is not DEFERRED.");
  if (manifest.boundaries?.lane_j !== "NOT_STARTED_REQUIRES_FIRST_PARTY_EXPERIMENTS")
    errors.push("Lane J boundary is invalid.");
  if (manifest.boundaries?.production_import_authorized !== false)
    errors.push("Production import must remain unauthorized.");
  if (manifest.boundaries?.model_evaluation_status !== "NOT_EXECUTED")
    errors.push("Model evaluation status must remain NOT_EXECUTED.");

  return {
    errors,
    summary: {
      candidate_version: manifest.candidate_version,
      content_hash: manifest.content_hash,
      canonical_nodes: nodes.length,
      relationships: relationships.length,
      contradictions: contradictions.length,
      diagnostic_procedures: procedures.length,
      playbooks: playbooks.length,
      anti_playbooks: antiPlaybooks.length,
      evaluation_scenarios: scenarios.length,
      retrieval_tests: retrievalTests.length,
      unsupported_promotions: errors.filter((error) => /promote|promotion/i.test(error)).length,
      independent_review_verdict: manifest.independent_review_verdict,
      final_review_verdict: manifest.final_review_verdict,
      release_engineering_disposition: manifest.release_engineering_disposition,
    },
  };
}

function originalId(node) {
  return node.original_records?.[0]?.record_id ?? "";
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const target = process.argv[2] ? path.resolve(process.argv[2]) : defaultBundle;
  const result = await validateBundle(target);
  if (result.errors.length) {
    console.error(
      `Marketing Core v0.3 synthesis validation failed (${result.errors.length} errors):`,
    );
    result.errors.forEach((error) => console.error(`- ${error}`));
    process.exitCode = 1;
  } else {
    console.log("Marketing Core v0.3 synthesis validation passed.");
    console.log(JSON.stringify(result.summary, null, 2));
  }
}
