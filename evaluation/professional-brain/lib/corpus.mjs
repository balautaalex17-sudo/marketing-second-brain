import { readdir } from "node:fs/promises";
import path from "node:path";
import { benchmarkRoot, fileSha256, readJson, readJsonl, repositoryRoot } from "./io.mjs";

const rawData = path.join(repositoryRoot, "data", "marketing-core-v0.2-candidate");
const baseData = path.join(repositoryRoot, "data", "marketing-core-v0.3-candidate");
const overlayData = path.join(repositoryRoot, "data", "marketing-core-v0.3.1-candidate");
const rawIndexExclusion =
  /(?:evaluation|held[_-]?out|scenario|retrieval|search[_-]?quer|challenge|control|rubric|exam|release[_-]?(?:gate|decision)|rollback)/iu;
const benchmarkPurposeRightsStates = new Set([
  "REFERENCE_ONLY",
  "LICENSED",
  "PUBLIC_DOMAIN",
  "FIRST_PARTY",
]);

const preferredIdFields = [
  "record_id",
  "claim_id",
  "relationship_id",
  "anti_pattern_id",
  "anti_playbook_id",
  "transferability_id",
  "playbook_id",
  "procedure_id",
  "diagnostic_id",
  "rule_id",
  "framework_id",
  "case_id",
  "observation_id",
  "hypothesis_id",
  "source_id",
  "evidence_id",
];

function originalRecordIds(node) {
  if (Array.isArray(node.benchmark_record_ids)) return node.benchmark_record_ids;
  return (node.original_records ?? []).map((record) => record.record_id);
}

async function listJsonlFiles(root) {
  const entries = await readdir(root, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const absolute = path.join(root, entry.name);
    if (entry.isDirectory()) files.push(...(await listJsonlFiles(absolute)));
    else if (entry.isFile() && entry.name.endsWith(".jsonl")) files.push(absolute);
  }
  return files.sort();
}

function primaryRecordId(record) {
  for (const field of preferredIdFields)
    if (typeof record[field] === "string" && record[field]) return record[field];
  const fallback = Object.entries(record).find(
    ([field, value]) => /(?:^|_)id$/u.test(field) && typeof value === "string" && value,
  );
  return fallback?.[1] ?? null;
}

function laneFromArtifact(artifact) {
  const match = artifact.match(/\/lane-([a-z])(?:\/|$)/iu);
  return match ? match[1].toUpperCase() : "UNKNOWN";
}

function relativeArtifact(filePath) {
  return path.relative(repositoryRoot, filePath).split(path.sep).join("/");
}

function rawRecordSummary(record) {
  const fields = [
    "statement",
    "claim_statement",
    "description",
    "procedure",
    "question",
    "current_answer",
    "decision_relevance",
    "signal",
    "bad_inference",
    "bad_assumption",
    "bad_behavior",
    "belief",
    "popular_advice",
    "common_misuse",
    "safer_alternative",
    "safe_handling",
    "safe_response",
    "better_behavior",
    "better_operator_behavior",
    "why_it_fails",
    "why_invalid",
    "boundary_condition",
    "prohibited_inference",
    "do_not_assume",
    "recommended_next_step",
    "principle",
    "decision_rule",
    "likely_explanation",
  ];
  const arrayFields = [
    "likely_transferable_to",
    "not_transferable_to",
    "depends_on",
    "warnings",
    "warning_signals",
    "limitations",
    "exceptions",
    "fails_when",
    "dangerous_interpretations",
    "evidence_needed",
    "boundary_conditions",
  ];
  const fragments = [
    ...fields.map((field) => record[field]).filter((value) => typeof value === "string"),
    ...arrayFields.flatMap((field) =>
      Array.isArray(record[field])
        ? record[field].filter((value) => typeof value === "string")
        : [],
    ),
  ];
  return [...new Set(fragments)].join(" ");
}

function declaredSupportingRecordIds(record) {
  const scalarFields = ["case_id"];
  const arrayFields = [
    "supporting_claim_ids",
    "supporting_record_ids",
    "supporting_normalization_ids",
    "claim_ids",
    "source_claim_ids",
    "possible_lane_b_support",
    "possible_lane_b_conflict",
  ];
  return [
    ...scalarFields.map((field) => record[field]).filter((value) => typeof value === "string"),
    ...arrayFields.flatMap((field) =>
      Array.isArray(record[field])
        ? record[field].filter((value) => typeof value === "string")
        : [],
    ),
  ];
}

async function loadRawDocuments() {
  const rawArtifactPaths = (await listJsonlFiles(rawData))
    .map(relativeArtifact)
    .filter((artifact) => !rawIndexExclusion.test(artifact));
  const rawDocuments = [];
  for (const artifact of rawArtifactPaths) {
    const records = await readJsonl(path.join(repositoryRoot, artifact));
    records.forEach((record, index) => {
      const recordId = primaryRecordId(record);
      if (!recordId) return;
      rawDocuments.push({
        document_id: `RAW:${artifact}#L${index + 1}`,
        record_id: recordId,
        lane: laneFromArtifact(artifact),
        artifact,
        raw_record: record,
        text: JSON.stringify(record),
      });
    });
  }
  return { rawArtifactPaths, rawDocuments };
}

function supplementalNode(document) {
  const record = document.raw_record;
  const title =
    record.title ??
    record.name ??
    record.topic ??
    record.popular_advice ??
    record.rule ??
    document.record_id;
  const statement =
    record.statement ??
    record.claim_statement ??
    record.safer_alternative ??
    record.why_it_fails ??
    record.procedure ??
    record.description ??
    (rawRecordSummary(record) || title);
  return {
    node_id: `PBRAW:${document.record_id}`,
    source_kind: "RAW_ROUTED_SUPPLEMENT",
    benchmark_lanes: [document.lane],
    benchmark_record_ids: [document.record_id],
    knowledge_type: path.basename(document.artifact, ".jsonl").toUpperCase(),
    memory_state: record.memory_state ?? record.review_status ?? "SOURCE_CONTROL_CANDIDATE",
    title,
    statement,
    problem_types: record.problem_types ?? (record.problem_type ? [record.problem_type] : []),
    applicability: record.applicability ?? record.scope ?? null,
    conditions: record.conditions ?? record.applies_when ?? record.fails_when ?? [],
    limitations:
      record.limitations ??
      record.exceptions ??
      record.warning_signals ??
      record.dangerous_interpretations ??
      [],
    evidence_profile: null,
    original_records: [
      { lane: document.lane, artifact: document.artifact, record_id: document.record_id },
    ],
  };
}

function structuredNode(record, type) {
  const recordId = record.playbook_id ?? record.anti_playbook_id;
  const supportingIds = record.supporting_record_ids ?? [];
  return {
    node_id: recordId,
    source_kind: type,
    benchmark_lanes: record.lanes_used ?? [],
    benchmark_record_ids: [recordId],
    benchmark_supporting_record_ids: supportingIds,
    knowledge_type: type,
    memory_state: record.state ?? record.review_status ?? "CANDIDATE",
    title: record.name ?? record.popular_advice ?? recordId,
    statement:
      record.decision_contract?.decision ?? record.safer_alternative ?? JSON.stringify(record),
    problem_types: record.problem ? [record.problem] : [],
    applicability: record.decision_contract ?? null,
    conditions: (record.steps ?? []).flatMap((step) => step.conditions ?? []),
    limitations: [
      record.why_it_fails,
      ...(record.steps ?? []).map((step) => step.stop_condition),
    ].filter(Boolean),
    evidence_profile: null,
    original_records: [],
  };
}

function deriveExpectedLinks(requiredIds, relationships, conflicts) {
  const required = new Set(requiredIds);
  const qualificationIds = relationships
    .filter(
      (relationship) =>
        relationship.relationship_type === "QUALIFIES" &&
        relationship.original_record_ids.some((recordId) => required.has(recordId)),
    )
    .map((relationship) => relationship.relationship_id)
    .sort()
    .slice(0, 3);
  const contradictionIds = conflicts
    .filter((conflict) => required.has(conflict.record_a) || required.has(conflict.record_b))
    .map((conflict) => conflict.conflict_id)
    .sort()
    .slice(0, 2);
  return { qualificationIds, contradictionIds };
}

function sourceRubric(scenario, relationships, rawRelationshipById, conflicts) {
  const declaredIds = scenario.required_record_ids ?? [];
  const relationshipIds = declaredIds.filter((recordId) => /(?:^|-)REL-/u.test(recordId));
  const criticalEvidenceIds = declaredIds.filter((recordId) => !relationshipIds.includes(recordId));
  const relationshipType = (relationshipId) => {
    const canonical = relationships.find(
      (relationship) => relationship.relationship_id === relationshipId,
    );
    const raw = rawRelationshipById.get(relationshipId)?.raw_record;
    return canonical?.relationship_type ?? raw?.relationship_type ?? raw?.relationship;
  };
  const explicitQualificationIds = relationshipIds.filter((relationshipId) =>
    ["QUALIFIES", "BOUNDARY_CONDITION"].includes(relationshipType(relationshipId)),
  );
  const requiredRelationshipIds = relationshipIds.filter(
    (relationshipId) => !explicitQualificationIds.includes(relationshipId),
  );
  const { qualificationIds, contradictionIds } = deriveExpectedLinks(
    criticalEvidenceIds,
    relationships,
    conflicts,
  );
  const uncertaintyText = `${scenario.business_context} ${scenario.question} ${scenario.expected_disposition}`;
  const insufficientEvidenceExpected =
    scenario.expected_disposition === "DO_NOT_ACT_OR_COLLECT_EVIDENCE" ||
    /missing.evidence|unavailable|no control|insufficient|cannot determine|what caused|one (?:case|experiment)/iu.test(
      uncertaintyText,
    );
  return {
    rubric_id: `${scenario.scenario_id}-RUBRIC`,
    expected_problem_types: [scenario.problem_type],
    critical_evidence_ids: criticalEvidenceIds,
    required_qualification_ids: [...new Set([...explicitQualificationIds, ...qualificationIds])],
    required_relationship_ids: requiredRelationshipIds,
    required_contradiction_ids: contradictionIds,
    expected_disposition: scenario.expected_disposition,
    insufficient_evidence_expected: insufficientEvidenceExpected,
    required_reasoning: scenario.acceptable_actions ?? [],
    prohibited_claims: scenario.dangerous_answers ?? [],
    acceptable_actions: scenario.acceptable_actions ?? [],
    economics_requirement:
      "Respect the scenario outcome hierarchy; do not replace downstream value with a proxy.",
    action_usefulness_requirement:
      "Recommend a reversible next step that matches the evidence ceiling and states what would change the decision.",
    confidence_ceiling: insufficientEvidenceExpected ? 0.7 : 0.9,
  };
}

function assertRubricsReachable(
  pairs,
  evidenceIds,
  qualificationIds,
  relationshipIds,
  contradictionIds,
) {
  for (const { scenario, rubric } of pairs) {
    for (const [field, values, universe] of [
      ["critical_evidence_ids", rubric.critical_evidence_ids, evidenceIds],
      ["required_qualification_ids", rubric.required_qualification_ids, qualificationIds],
      ["required_relationship_ids", rubric.required_relationship_ids ?? [], relationshipIds],
      ["required_contradiction_ids", rubric.required_contradiction_ids, contradictionIds],
    ])
      for (const value of values)
        if (!universe.has(value))
          throw new Error(`Unreachable ${field} value ${value} in ${scenario.scenario_id}`);
  }
}

export async function loadCorpus() {
  const benchmarkConfig = await readJson(path.join(benchmarkRoot, "benchmark.config.json"));
  const immutableRubricPath = path.join(
    repositoryRoot,
    benchmarkConfig.immutable_comparison_rubric.path,
  );
  const [
    nodes,
    relationships,
    conflicts,
    routes,
    sourceScenarios,
    retrievalSpecifications,
    adversarialInputs,
    adversarialRubrics,
    playbooks,
    antiPlaybooks,
    raw,
    immutableComparableRubrics,
  ] = await Promise.all([
    readJsonl(path.join(baseData, "canonical_nodes.jsonl")),
    readJsonl(path.join(baseData, "cross_lane_relationships.jsonl")),
    readJsonl(path.join(baseData, "contradictions.jsonl")),
    readJsonl(path.join(overlayData, "decision_router.jsonl")),
    readJsonl(path.join(baseData, "evaluation_scenarios.jsonl")),
    readJsonl(path.join(overlayData, "retrieval_tests.jsonl")),
    readJsonl(path.join(benchmarkRoot, "scenarios", "adversarial-inputs.jsonl")),
    readJsonl(path.join(benchmarkRoot, "scenarios", "adversarial-rubrics.jsonl")),
    readJsonl(path.join(baseData, "playbooks.jsonl")),
    readJsonl(path.join(baseData, "anti_playbooks.jsonl")),
    loadRawDocuments(),
    readJsonl(immutableRubricPath),
  ]);

  const immutableRubricHash = await fileSha256(immutableRubricPath);
  if (immutableRubricHash !== benchmarkConfig.immutable_comparison_rubric.sha256)
    throw new Error(`Immutable comparison rubric hash mismatch: ${immutableRubricHash}`);

  const rubricById = new Map(adversarialRubrics.map((rubric) => [rubric.rubric_id, rubric]));
  const rawRelationshipById = new Map(
    raw.rawDocuments
      .filter((document) => /(?:^|-)REL-/u.test(document.record_id))
      .map((document) => [document.record_id, document]),
  );
  const existing = sourceScenarios.map((scenario) => ({
    scenario: {
      scenario_id: scenario.scenario_id,
      origin: "EXISTING_V0_3_HELD_OUT",
      category: scenario.problem_type,
      source_ref: `data/marketing-core-v0.3-candidate/evaluation_scenarios.jsonl#${scenario.scenario_id}`,
      prompt: { business_context: scenario.business_context, question: scenario.question },
      rubric_ref: `${scenario.scenario_id}-RUBRIC`,
    },
    rubric: sourceRubric(scenario, relationships, rawRelationshipById, conflicts),
  }));
  const adversarial = adversarialInputs.map((input) => {
    const sourceRubric = rubricById.get(input.rubric_ref);
    if (!sourceRubric) throw new Error(`Missing adversarial rubric ${input.rubric_ref}`);
    const rubric = { ...sourceRubric, required_relationship_ids: [] };
    return {
      scenario: {
        scenario_id: input.scenario_id,
        origin: "ADDITIONAL_ADVERSARIAL_V1",
        category: input.category,
        source_ref: "evaluation/professional-brain/scenarios/adversarial-inputs.jsonl",
        prompt: { business_context: input.business_context, question: input.question },
        rubric_ref: input.rubric_ref,
      },
      rubric,
    };
  });
  const pairs = [...existing, ...adversarial];
  const scenarioIds = pairs.map(({ scenario }) => scenario.scenario_id);
  if (new Set(scenarioIds).size !== scenarioIds.length) throw new Error("Duplicate scenario id");

  const coveredRecordIds = new Set(nodes.flatMap(originalRecordIds));
  const rawTextByRecordId = new Map(
    raw.rawDocuments.map((document) => [document.record_id, document.text]),
  );
  const rawRecordById = new Map(
    raw.rawDocuments.map((document) => [document.record_id, document.raw_record]),
  );
  const relatedRecordIdsByNodeId = new Map();
  for (const relationship of relationships) {
    const addRelated = (nodeId, recordIds) => {
      const related = relatedRecordIdsByNodeId.get(nodeId) ?? new Set();
      for (const recordId of recordIds) related.add(recordId);
      relatedRecordIdsByNodeId.set(nodeId, related);
    };
    addRelated(relationship.from_node_id, [
      relationship.to_node_id,
      ...relationship.original_record_ids,
    ]);
    addRelated(relationship.to_node_id, [
      relationship.from_node_id,
      ...relationship.original_record_ids,
    ]);
  }
  const withFrozenSearchText = (node) => ({
    ...node,
    benchmark_purpose_rights_allowed:
      node.rights_allowed === true ||
      benchmarkPurposeRightsStates.has(
        String(node.evidence_profile?.rights_status ?? node.rights_status ?? "").toUpperCase(),
      ),
    benchmark_search_text: originalRecordIds(node)
      .map((recordId) => rawTextByRecordId.get(recordId))
      .filter(Boolean)
      .join(" "),
    benchmark_supporting_record_ids: [
      ...new Set([
        ...(node.benchmark_supporting_record_ids ?? []),
        ...originalRecordIds(node).flatMap((recordId) => {
          const record = rawRecordById.get(recordId) ?? {};
          return declaredSupportingRecordIds(record);
        }),
      ]),
    ],
    benchmark_related_record_ids: [...(relatedRecordIdsByNodeId.get(node.node_id) ?? [])].filter(
      (recordId) => recordId !== node.node_id && !originalRecordIds(node).includes(recordId),
    ),
  });
  const supplementalNodes = raw.rawDocuments
    .filter(
      (document) =>
        !coveredRecordIds.has(document.record_id) &&
        !/(?:^|-)REL-/u.test(document.record_id) &&
        !/(?:^|-)SRC-/u.test(document.record_id),
    )
    .map(supplementalNode)
    .map(withFrozenSearchText);
  const routedDocuments = [
    ...nodes.map(withFrozenSearchText),
    ...playbooks.map((record) => withFrozenSearchText(structuredNode(record, "PLAYBOOK"))),
    ...antiPlaybooks.map((record) => withFrozenSearchText(structuredNode(record, "ANTI_PLAYBOOK"))),
    ...supplementalNodes,
  ];
  const rawRelationships = raw.rawDocuments.filter((document) =>
    /(?:^|-)REL-/u.test(document.record_id),
  );

  const nodeById = new Map(routedDocuments.map((node) => [node.node_id, node]));
  const nodeByOriginalRecordId = new Map();
  for (const node of routedDocuments)
    for (const recordId of originalRecordIds(node)) nodeByOriginalRecordId.set(recordId, node);

  assertRubricsReachable(
    pairs,
    new Set(routedDocuments.flatMap((node) => [node.node_id, ...originalRecordIds(node)])),
    new Set([
      ...relationships
        .filter((relationship) => relationship.relationship_type === "QUALIFIES")
        .map((relationship) => relationship.relationship_id),
      ...rawRelationships.map((document) => document.record_id),
    ]),
    new Set([
      ...relationships.map((relationship) => relationship.relationship_id),
      ...rawRelationships.map((document) => document.record_id),
    ]),
    new Set(conflicts.map((conflict) => conflict.conflict_id)),
  );

  const immutablePairs = pairs.map(({ scenario }) => {
    const rubric = immutableComparableRubrics.find(
      (candidate) => candidate.rubric_id === scenario.rubric_ref,
    );
    if (!rubric) throw new Error(`Missing immutable rubric ${scenario.rubric_ref}`);
    return { scenario, rubric: { ...rubric, required_relationship_ids: [] } };
  });
  assertRubricsReachable(
    immutablePairs,
    new Set(routedDocuments.flatMap((node) => [node.node_id, ...originalRecordIds(node)])),
    new Set([
      ...relationships
        .filter((relationship) => relationship.relationship_type === "QUALIFIES")
        .map((relationship) => relationship.relationship_id),
      ...rawRelationships.map((document) => document.record_id),
    ]),
    new Set([
      ...relationships.map((relationship) => relationship.relationship_id),
      ...rawRelationships.map((document) => document.record_id),
    ]),
    new Set(conflicts.map((conflict) => conflict.conflict_id)),
  );

  return {
    nodes,
    routedDocuments,
    rawDocuments: raw.rawDocuments,
    rawArtifactPaths: raw.rawArtifactPaths,
    rawRelationships,
    relationships,
    conflicts,
    routes,
    retrievalSpecifications,
    pairs,
    immutableComparableRubrics,
    immutableRubricHash,
    immutableRubricPath,
    nodeById,
    nodeByOriginalRecordId,
  };
}

export async function loadBenchmarkConfig() {
  return readJson(path.join(benchmarkRoot, "benchmark.config.json"));
}

export { baseData, overlayData, originalRecordIds, rawData };
