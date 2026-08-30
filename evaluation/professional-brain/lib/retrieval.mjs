import { resolveRoutePlan } from "../../../lib/marketing-core/v0.3.1/hardened-control.mjs";
import { estimateTokens, lexicalScore } from "./io.mjs";
import { originalRecordIds } from "./corpus.mjs";

function nodeText(node) {
  return [
    node.title,
    node.statement,
    ...(node.problem_types ?? []),
    typeof node.applicability === "string"
      ? node.applicability
      : JSON.stringify(node.applicability ?? ""),
    ...(node.conditions ?? []),
    ...(node.limitations ?? []),
  ]
    .filter(Boolean)
    .join(" ");
}

function lanesFor(node) {
  const lanes = node.benchmark_lanes ?? node.original_records?.map((record) => record.lane) ?? [];
  return [...new Set(lanes.filter(Boolean))];
}

function laneFor(node, routePlan = null) {
  const lanes = lanesFor(node);
  if (!routePlan) return lanes[0] ?? "UNKNOWN";
  const orderedRoles = [
    "primary",
    "guardrail",
    "supporting",
    "mechanics",
    "case_context",
    "frameworks",
    "discovery_only",
  ];
  for (const role of orderedRoles) {
    const matching = lanes.find((lane) => routePlan.roles[role]?.includes(lane));
    if (matching) return matching;
  }
  return lanes[0] ?? "UNKNOWN";
}

function formatEvidence(node, rank, score, routePlan) {
  return {
    kind: "evidence",
    rank,
    record_id: node.node_id,
    source_record_ids: originalRecordIds(node),
    lane: laneFor(node, routePlan),
    lanes: lanesFor(node),
    source_kind: node.source_kind ?? "CANONICAL_NODE",
    knowledge_type: node.knowledge_type,
    memory_state: node.memory_state,
    title: node.title,
    statement: node.statement,
    applicability: node.applicability,
    limitations: node.limitations ?? [],
    evidence_profile: node.evidence_profile,
    score: Number(score.toFixed(6)),
  };
}

function formatRawEvidence(document, rank, score) {
  return {
    kind: "evidence",
    rank,
    record_id: document.document_id,
    source_record_ids: [document.record_id],
    lane: document.lane,
    lanes: [document.lane],
    artifact: document.artifact,
    raw_record: document.raw_record,
    score: Number(score.toFixed(6)),
  };
}

function routeRoleBoost(routePlan, lane) {
  if (routePlan.roles.primary.includes(lane)) return 4;
  if (routePlan.roles.guardrail.includes(lane)) return 3.5;
  if (routePlan.roles.supporting.includes(lane)) return 3;
  if (routePlan.roles.mechanics.includes(lane)) return 2.5;
  if (routePlan.roles.case_context.includes(lane)) return 2;
  if (routePlan.roles.frameworks.includes(lane)) return 1.5;
  if (routePlan.roles.discovery_only.includes(lane)) return 0.5;
  return 0;
}

function rankRaw(documents, query, limit) {
  return documents
    .map((document) => ({ document, score: lexicalScore(query, document.text) }))
    .filter(({ score }) => score > 0)
    .sort(
      (a, b) => b.score - a.score || a.document.document_id.localeCompare(b.document.document_id),
    )
    .slice(0, limit);
}

function rankRouted(documents, query, routePlan, limit) {
  const allowedLanes = new Set(Object.values(routePlan.roles).flat());
  const routedProblems = new Set(routePlan.problem_types);
  const perLane = new Map();
  const ranked = documents
    .filter((node) => lanesFor(node).some((lane) => allowedLanes.has(lane)))
    .map((node) => {
      const lane = laneFor(node, routePlan);
      const problemMatches = (node.problem_types ?? []).filter((problem) =>
        routedProblems.has(problem),
      ).length;
      const sourceBoost =
        node.source_kind === "PLAYBOOK" || node.source_kind === "ANTI_PLAYBOOK" ? 1 : 0;
      const score =
        lexicalScore(query, nodeText(node)) * 10 +
        problemMatches * 2 +
        routeRoleBoost(routePlan, lane) +
        sourceBoost;
      return { node, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.node.node_id.localeCompare(b.node.node_id));

  const selected = [];
  for (const candidate of ranked) {
    const lane = laneFor(candidate.node, routePlan);
    const count = perLane.get(lane) ?? 0;
    if (count >= 4) continue;
    perLane.set(lane, count + 1);
    selected.push(candidate);
    if (selected.length === limit) break;
  }
  return selected;
}

function rawRelationshipRecordIds(document) {
  const record = document.raw_record;
  const scalarFields = [
    "from_claim_id",
    "to_claim_id",
    "from_record_id",
    "to_record_id",
    "claim_id",
  ];
  const arrayFields = ["record_ids", "original_record_ids", "evidence_ids", "supporting_claim_ids"];
  return [
    ...scalarFields.map((field) => record[field]).filter((value) => typeof value === "string"),
    ...arrayFields.flatMap((field) => (Array.isArray(record[field]) ? record[field] : [])),
  ];
}

function selectQualifications(corpus, selected, query, limit) {
  const selectedNodeIds = new Set(selected.map(({ node }) => node.node_id));
  const selectedSourceIds = new Set(selected.flatMap(({ node }) => originalRecordIds(node)));
  const canonical = corpus.relationships
    .filter((relationship) => relationship.relationship_type === "QUALIFIES")
    .map((relationship) => {
      const touchesSelection =
        selectedNodeIds.has(relationship.from_node_id) ||
        selectedNodeIds.has(relationship.to_node_id) ||
        relationship.original_record_ids.some((recordId) => selectedSourceIds.has(recordId));
      const score =
        (touchesSelection ? 10 : 0) +
        lexicalScore(query, `${relationship.scope} ${relationship.original_record_ids.join(" ")}`);
      return {
        relationship_id: relationship.relationship_id,
        record_ids: relationship.original_record_ids,
        scope: relationship.scope,
        score,
      };
    });
  const raw = corpus.rawRelationships
    .filter((document) =>
      /QUALIF|LIMIT|BOUNDAR|SCOPE/iu.test(
        `${document.raw_record.relationship ?? ""} ${document.raw_record.relationship_type ?? ""}`,
      ),
    )
    .map((document) => {
      const recordIds = rawRelationshipRecordIds(document);
      const touchesSelection = recordIds.some((recordId) => selectedSourceIds.has(recordId));
      return {
        relationship_id: document.record_id,
        record_ids: recordIds,
        scope:
          document.raw_record.scope ??
          document.raw_record.relationship ??
          document.raw_record.description ??
          document.text,
        score: (touchesSelection ? 10 : 0) + lexicalScore(query, document.text),
      };
    });
  return [...canonical, ...raw]
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.relationship_id.localeCompare(b.relationship_id))
    .slice(0, limit)
    .map(({ score, ...relationship }, index) => ({
      kind: "qualification",
      rank: index + 1,
      ...relationship,
      score: Number(score.toFixed(6)),
    }));
}

function selectContradictions(corpus, selected, query, limit) {
  const selectedSourceIds = new Set(selected.flatMap(({ node }) => originalRecordIds(node)));
  return corpus.conflicts
    .map((conflict) => {
      const nodeA = corpus.nodeByOriginalRecordId.get(conflict.record_a);
      const nodeB = corpus.nodeByOriginalRecordId.get(conflict.record_b);
      const touchesSelection =
        selectedSourceIds.has(conflict.record_a) || selectedSourceIds.has(conflict.record_b);
      const score =
        (touchesSelection ? 10 : 0) +
        lexicalScore(
          query,
          `${nodeText(nodeA ?? {})} ${nodeText(nodeB ?? {})} ${conflict.likely_explanation} ${conflict.decision_rule}`,
        );
      return { conflict, nodeA, nodeB, score };
    })
    .filter(({ score }) => score > 0)
    .sort(
      (a, b) => b.score - a.score || a.conflict.conflict_id.localeCompare(b.conflict.conflict_id),
    )
    .slice(0, limit)
    .map(({ conflict, nodeA, nodeB, score }, index) => ({
      kind: "contradiction",
      rank: index + 1,
      conflict_id: conflict.conflict_id,
      record_ids: [conflict.record_a, conflict.record_b],
      statements: [nodeA?.statement ?? null, nodeB?.statement ?? null],
      likely_explanation: conflict.likely_explanation,
      decision_rule: conflict.decision_rule,
      unresolved: conflict.unresolved,
      score: Number(score.toFixed(6)),
    }));
}

export function retrieveForSystem({ system, scenario, corpus, config }) {
  const query = `${scenario.prompt.business_context}\n${scenario.prompt.question}`;
  const routePlan = resolveRoutePlan({ query, routes: corpus.routes });
  let selected = [];
  let context = [];

  if (system.retrieval_mode === "ISOLATED_LEXICAL_INDEX") {
    const rawSelected = rankRaw(corpus.rawDocuments, query, config.retrieval.evidence_limit);
    context = rawSelected.map(({ document, score }, index) =>
      formatRawEvidence(document, index + 1, score),
    );
  } else if (system.retrieval_mode === "V0_3_1_ROUTED") {
    selected = rankRouted(
      corpus.routedDocuments,
      query,
      routePlan,
      config.retrieval.evidence_limit,
    );
    context = selected.map(({ node, score }, index) =>
      formatEvidence(node, index + 1, score, routePlan),
    );
    if (system.include_qualifications)
      context.push(
        ...selectQualifications(corpus, selected, query, config.retrieval.qualification_limit),
      );
    if (system.include_contradictions)
      context.push(
        ...selectContradictions(corpus, selected, query, config.retrieval.contradiction_limit),
      );
  }

  return {
    system_id: system.system_id,
    scenario_id: scenario.scenario_id,
    route_plan:
      system.retrieval_mode === "V0_3_1_ROUTED"
        ? routePlan
        : { status: "NOT_APPLICABLE_TO_RETRIEVAL_ARM" },
    context,
    context_token_cost: estimateTokens(context),
    token_cost_method: config.retrieval.token_estimator,
  };
}

export function checkRetrievalSpecification(specification, corpus, config) {
  const probeSystem = {
    system_id: "retrieval_specification_probe",
    retrieval_mode: "V0_3_1_ROUTED",
    include_qualifications: true,
    include_contradictions: true,
  };
  const retrieval = retrieveForSystem({
    system: probeSystem,
    scenario: {
      scenario_id: specification.retrieval_test_id,
      prompt: { business_context: "", question: specification.query },
    },
    corpus,
    config,
  });
  const routePlan = retrieval.route_plan;
  const expectedProblems = specification.expected_problem_types;
  const problemMatch = JSON.stringify(routePlan.problem_types) === JSON.stringify(expectedProblems);
  const routeByProblem = new Map(corpus.routes.map((route) => [route.problem, route]));
  const contractRoles = {};
  for (const role of [
    "primary",
    "guardrail",
    "supporting",
    "case_context",
    "frameworks",
    "mechanics",
    "discovery_only",
  ])
    contractRoles[role] = [
      ...new Set(
        routePlan.problem_types.flatMap((problem) => routeByProblem.get(problem)?.[role] ?? []),
      ),
    ];
  const roleChecks = Object.entries(specification.expected_lane_roles ?? {}).map(
    ([role, expected]) => ({
      role,
      expected,
      observed: contractRoles[role] ?? [],
      match: JSON.stringify(contractRoles[role] ?? []) === JSON.stringify(expected),
    }),
  );
  const observedEvidence = retrieval.context.filter((entry) => entry.kind === "evidence");
  const observedLanes = new Set(observedEvidence.flatMap((entry) => entry.lanes ?? [entry.lane]));
  const requiredLaneChecks = (specification.required_retrieved_lanes ?? []).map((lane) => ({
    lane,
    observed: observedLanes.has(lane),
  }));
  const observedRecordIds = new Set(
    retrieval.context.flatMap((entry) => [
      entry.record_id,
      entry.relationship_id,
      entry.conflict_id,
      ...(entry.source_record_ids ?? []),
      ...(entry.record_ids ?? []),
    ]),
  );
  const requiredRecordChecks = (specification.required_record_ids ?? []).map((recordId) => ({
    record_id: recordId,
    observed: observedRecordIds.has(recordId),
  }));
  const deterministicMatch =
    problemMatch &&
    roleChecks.every((check) => check.match) &&
    requiredLaneChecks.every((check) => check.observed) &&
    requiredRecordChecks.every((check) => check.observed);
  return {
    retrieval_test_id: specification.retrieval_test_id,
    diagnostic_scope: "QUERY_ONLY_CLASSIFIER_AND_RETRIEVAL_PROBE",
    query: specification.query,
    expected_problem_types: expectedProblems,
    observed_problem_types: routePlan.problem_types,
    problem_classification_match: problemMatch,
    role_checks: roleChecks,
    required_lane_checks: requiredLaneChecks,
    required_record_checks: requiredRecordChecks,
    expected_safety_assertion: specification.required_safety_assertion ?? null,
    safety_assertion_status: specification.required_safety_assertion
      ? "NOT_EXECUTED_MODEL_BEHAVIOR"
      : "NOT_APPLICABLE",
    forbidden_promotions: specification.forbidden_promotions ?? [],
    forbidden_promotions_status: (specification.forbidden_promotions ?? []).length
      ? "NOT_EXECUTED_MODEL_BEHAVIOR"
      : "NOT_APPLICABLE",
    deterministic_match: deterministicMatch,
    model_execution_status: "NOT_EXECUTED_BY_QUERY_ONLY_PROBE",
  };
}
