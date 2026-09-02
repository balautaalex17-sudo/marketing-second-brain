import { resolveRoutePlan } from "../../../lib/marketing-core/v0.3.1/hardened-control.mjs";
import { estimateTokens, lexicalScore, tokenize } from "./io.mjs";
import { originalRecordIds } from "./corpus.mjs";

const problemVocabulary = {
  MEASUREMENT:
    "canonical business outcome event identity definition deduplication reconciliation telemetry",
  ATTRIBUTION: "incrementality counterfactual identification confounding reporting credit",
  EXPERIMENTATION: "uncertainty power practical significance multiple testing replication",
  ONBOARDING: "trial setup first value product progression",
  LANDING_PAGE: "conversion friction trust uncertainty diagnosis",
  CHANNEL: "media allocation reach traffic downstream outcome",
  POSITIONING: "category alternatives differentiation comprehension",
  PRODUCT: "product value activation retention bottleneck",
  ECONOMICS: "contribution margin marginal profit payback retained value",
  RETENTION: "cohort churn retained value downstream quality",
  ACTIVATION: "first value product progression milestone",
  PRICING: "price package willingness behavior fairness margin",
  SIGNUP: "registration conversion account creation",
  CUSTOMER_RESEARCH: "qualitative behavioral evidence sample method",
  CREATIVE: "message hook format attention business outcome",
  BRAND: "salience penetration reach category demand",
  OFFER: "promotion discount risk reversal economics",
  LIFECYCLE: "email message sequence completion event retention",
  SCALING: "marginal economics rollout guardrail stop condition",
  ACQUISITION: "customer acquisition traffic quality downstream value",
  MARKET_DEMAND: "category demand market size penetration",
  UNKNOWN: "diagnosis context evidence boundary",
};

function expandQuery(query, problemTypes) {
  return [query, ...problemTypes.map((problem) => problemVocabulary[problem] ?? "")]
    .filter(Boolean)
    .join(" ");
}

function nodeText(node) {
  return [nodeCoreText(node), node.benchmark_search_text].filter(Boolean).join(" ");
}

function nodeCoreText(node) {
  return [
    node.title,
    node.statement,
    ...(node.problem_types ?? []),
    typeof node.applicability === "string"
      ? node.applicability
      : JSON.stringify(node.applicability ?? ""),
    ...(node.conditions ?? []),
    ...(node.limitations ?? []),
    node.evidence_profile ? JSON.stringify(node.evidence_profile) : "",
    node.review_status,
    node.stale_status,
    node.reconciliation_class,
  ]
    .filter(Boolean)
    .join(" ");
}

const boilerplateTerms = new Set([
  "apply",
  "answer",
  "boundary",
  "candidate",
  "case",
  "do",
  "explicit",
  "frozen",
  "happen",
  "infer",
  "listed",
  "must",
  "next",
  "only",
  "operator",
  "problem",
  "record",
  "should",
  "supported",
  "system",
  "what",
]);
const irregularTerms = new Map([
  ["analytics", "analytic"],
  ["attributed", "attribution"],
  ["attributing", "attribution"],
  ["bestselling", "bestseller"],
  ["causal", "cause"],
  ["causality", "cause"],
  ["caused", "cause"],
  ["causes", "cause"],
  ["changed", "change"],
  ["clicks", "click"],
  ["conversions", "conversion"],
  ["customers", "customer"],
  ["declined", "decline"],
  ["declining", "decline"],
  ["improved", "improve"],
  ["improving", "improve"],
  ["increased", "increase"],
  ["increasing", "increase"],
  ["interviewees", "interview"],
  ["interviews", "interview"],
  ["purchases", "purchase"],
  ["randomised", "random"],
  ["randomized", "random"],
  ["randomization", "random"],
  ["reporting", "report"],
  ["scaling", "scale"],
  ["statistically", "statistic"],
  ["targeted", "target"],
  ["targeting", "target"],
  ["trials", "trial"],
]);

// Lightweight domain aliases make lexical matching robust to normal
// marketing language variation without introducing query-specific IDs. These
// terms are only a secondary signal; route classification still uses the
// frozen production router and its original query.
const semanticAliasTerms = new Map([
  ["roa", ["roas", "attribution", "incrementality", "spend", "efficiency"]],
  ["roas", ["attribution", "incrementality", "spend", "efficiency"]],
  ["retain", ["retention", "churn", "cohort", "downstream", "value"]],
  ["retention", ["churn", "cohort", "downstream", "value"]],
  ["contribution", ["margin", "profit", "economics"]],
  ["rise", ["increase", "improve", "gain", "lift"]],
  ["fall", ["decline", "decrease", "drop", "churn"]],
  ["decline", ["decrease", "drop", "churn"]],
  ["activation", ["onboarding", "first", "value", "usage"]],
  ["signup", ["registration", "conversion", "account"]],
  ["conversion", ["signup", "registration"]],
  ["click", ["visit", "landing", "page", "owned"]],
  ["landing", ["visit", "page", "owned", "load"]],
  ["brand", ["branded", "search", "salience", "awareness"]],
  ["campaign", ["channel", "treatment", "intervention"]],
  ["budget", ["spend", "scale", "marginal"]],
  ["scale", ["spend", "budget", "marginal"]],
  ["price", ["pricing", "offer", "package", "willingness"]],
  ["pricing", ["price", "offer", "package", "willingness"]],
  ["cause", ["causal", "counterfactual", "experiment", "incrementality"]],
  ["lift", ["effect", "incrementality", "impact"]],
  ["evidence", ["measure", "proof", "support"]],
]);

function semanticTerms(value) {
  return tokenize(value)
    .filter((term) => !boilerplateTerms.has(term))
    .map((term) => irregularTerms.get(term) ?? term.replace(/(?:ing|ed|ies|s)$/u, ""))
    .filter((term) => term.length > 1);
}

function semanticAliasText(value) {
  return semanticTerms(value)
    .flatMap((term) => semanticAliasTerms.get(term) ?? [])
    .join(" ");
}

const nodeTermCache = new WeakMap();

function nodeTermProfile(node) {
  let profile = nodeTermCache.get(node);
  if (profile) return profile;
  // Keep the authored node fields dominant, while allowing source-linked
  // metadata to contribute a smaller relevance signal.  The previous profile
  // ignored `benchmark_search_text` entirely, which made a canonical record
  // with useful locator/source wording invisible when its title was terse.
  const coreTerms = semanticTerms(nodeCoreText(node));
  const sourceTerms = semanticTerms(node.benchmark_search_text ?? "");
  const frequencies = new Map();
  for (const term of coreTerms) frequencies.set(term, (frequencies.get(term) ?? 0) + 1);
  // Source text is intentionally down-weighted.  It improves recall without
  // allowing repeated raw JSON metadata to overpower the node statement.
  for (const term of sourceTerms) frequencies.set(term, (frequencies.get(term) ?? 0) + 0.35);
  profile = {
    frequencies,
    length: Math.max(1, coreTerms.length + sourceTerms.length * 0.35),
  };
  nodeTermCache.set(node, profile);
  return profile;
}

function bm25Scores(nodes, query) {
  const rawTerms = semanticTerms(query.raw);
  const expandedTerms = semanticTerms(query.expanded);
  const aliasTerms = semanticTerms(semanticAliasText(query.raw));
  const queryWeights = new Map();
  for (const term of expandedTerms) queryWeights.set(term, 0.8);
  for (const term of aliasTerms)
    queryWeights.set(term, Math.max(queryWeights.get(term) ?? 0, 1.25));
  for (const term of rawTerms) queryWeights.set(term, 2.5);
  const profiles = nodes.map((node) => nodeTermProfile(node));
  const averageLength =
    profiles.reduce((sum, profile) => sum + profile.length, 0) / Math.max(1, profiles.length);
  const documentFrequencies = new Map();
  for (const term of queryWeights.keys())
    documentFrequencies.set(
      term,
      profiles.filter((profile) => profile.frequencies.has(term)).length,
    );
  const k1 = 1.2;
  const b = 0.75;
  return profiles.map((profile) => {
    let score = 0;
    for (const [term, queryWeight] of queryWeights) {
      const frequency = profile.frequencies.get(term) ?? 0;
      if (!frequency) continue;
      const documentFrequency = documentFrequencies.get(term) ?? 0;
      const inverseFrequency = Math.log(
        1 + (nodes.length - documentFrequency + 0.5) / (documentFrequency + 0.5),
      );
      const saturation =
        (frequency * (k1 + 1)) / (frequency + k1 * (1 - b + b * (profile.length / averageLength)));
      score += queryWeight * inverseFrequency * saturation;
    }
    return score;
  });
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

function compactEvidenceProfile(profile) {
  if (!profile) return null;
  return Object.fromEntries(
    ["evidence_strength", "causal_strength", "transferability", "rights_status"]
      .filter((field) => profile[field] != null)
      .map((field) => [field, profile[field]]),
  );
}

function formatEvidence(node, rank, score, routePlan) {
  const lanes = lanesFor(node);
  return {
    kind: "evidence",
    rank,
    record_id: node.node_id,
    source_record_ids: originalRecordIds(node),
    lane: laneFor(node, routePlan),
    ...(lanes.length > 1 ? { lanes } : {}),
    knowledge_type: node.knowledge_type,
    memory_state: node.memory_state,
    statement: node.statement || node.title,
    limitations: node.limitations ?? [],
    evidence_profile: compactEvidenceProfile(node.evidence_profile),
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

function evidenceQualityBoost(node) {
  const strength = String(node.evidence_profile?.evidence_strength ?? "").toUpperCase();
  const causalStrength = String(node.evidence_profile?.causal_strength ?? "").toUpperCase();
  const causalBoost = causalStrength.startsWith("CAUSAL_REPLICATED")
    ? 2.2
    : causalStrength.startsWith("CAUSAL_CONTEXTUAL")
      ? 1.1
      : causalStrength.startsWith("NON_CAUSAL")
        ? 0
        : causalStrength.startsWith("DIAGNOSTIC")
          ? 0.2
          : 0;
  if (strength.startsWith("A1")) return 2.4 + causalBoost;
  if (strength.startsWith("A2")) return 2.1 + causalBoost;
  if (strength.startsWith("B1")) return 1.8 + causalBoost;
  if (strength.startsWith("B2")) return 1.4 + causalBoost;
  if (strength.includes("OFFICIAL")) return 1.2 + causalBoost;
  if (strength.includes("CONTROLLED")) return 1.1 + causalBoost;
  if (strength.includes("METHOD_LIMITS")) return 0.4 + causalBoost;
  if (strength.includes("PARTIALLY_SUPPORTED")) return 0.3 + causalBoost;
  return causalBoost;
}

function routedRelevance(query, text) {
  return (
    lexicalScore(query.raw, text) * 30 +
    lexicalScore(query.expanded, text) * 12 +
    lexicalScore(semanticAliasText(query.raw), text) * 8
  );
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

function directIds(candidate) {
  return new Set([candidate.node.node_id, ...originalRecordIds(candidate.node)]);
}

/**
 * Immutable one-hop support propagation. An alias resolves to every matching
 * canonical candidate, while self-links and two-node cycles are rejected.
 */
export function propagateOneHopScores(ranked, limit, decay = 0.55) {
  const immutable = ranked.map((candidate) => ({
    ...candidate,
    baseScore: candidate.baseScore ?? candidate.score,
  }));
  const candidatesByRecordId = new Map();
  for (const candidate of immutable)
    for (const recordId of directIds(candidate)) {
      const matches = candidatesByRecordId.get(recordId) ?? [];
      matches.push(candidate);
      candidatesByRecordId.set(recordId, matches);
    }

  const supportGraph = new Map(immutable.map((candidate) => [candidate.node.node_id, new Set()]));
  for (const candidate of immutable)
    for (const supportingId of candidate.node.benchmark_supporting_record_ids ?? [])
      for (const target of candidatesByRecordId.get(supportingId) ?? [])
        if (target.node.node_id !== candidate.node.node_id)
          supportGraph.get(candidate.node.node_id).add(target.node.node_id);

  const hasDirectedPath = (fromNodeId, toNodeId) => {
    const pending = [fromNodeId];
    const visited = new Set();
    while (pending.length) {
      const current = pending.pop();
      if (current === toNodeId) return true;
      if (visited.has(current)) continue;
      visited.add(current);
      pending.push(...(supportGraph.get(current) ?? []));
    }
    return false;
  };

  const propagatedByNode = new Map();
  const seeds = [...immutable]
    .sort((a, b) => b.baseScore - a.baseScore || a.node.node_id.localeCompare(b.node.node_id))
    .slice(0, limit);
  for (const seed of seeds) {
    const seedIds = directIds(seed);
    for (const supportingId of seed.node.benchmark_supporting_record_ids ?? []) {
      if (seedIds.has(supportingId)) continue;
      for (const target of candidatesByRecordId.get(supportingId) ?? []) {
        if (target.node.node_id === seed.node.node_id) continue;
        if (hasDirectedPath(target.node.node_id, seed.node.node_id)) continue;
        propagatedByNode.set(
          target.node.node_id,
          Math.max(propagatedByNode.get(target.node.node_id) ?? 0, seed.baseScore * decay),
        );
      }
    }
  }
  return immutable.map((candidate) => ({
    ...candidate,
    score:
      Math.max(candidate.baseScore, propagatedByNode.get(candidate.node.node_id) ?? 0) +
      evidenceQualityBoost(candidate.node) * 0.1,
  }));
}

function propagateRelatedScores(ranked, limit, decay = 0.4) {
  const immutable = ranked.map((candidate) => ({
    ...candidate,
    baseScore: candidate.baseScore ?? candidate.score,
  }));
  const candidatesByRecordId = new Map();
  for (const candidate of immutable)
    for (const recordId of directIds(candidate)) {
      const matches = candidatesByRecordId.get(recordId) ?? [];
      matches.push(candidate);
      candidatesByRecordId.set(recordId, matches);
    }
  const propagatedByNode = new Map();
  const seeds = [...immutable]
    .sort((a, b) => b.score - a.score || a.node.node_id.localeCompare(b.node.node_id))
    .slice(0, limit);
  for (const seed of seeds)
    for (const relatedId of seed.node.benchmark_related_record_ids ?? [])
      for (const target of candidatesByRecordId.get(relatedId) ?? [])
        if (target.node.node_id !== seed.node.node_id)
          propagatedByNode.set(
            target.node.node_id,
            Math.max(propagatedByNode.get(target.node.node_id) ?? 0, seed.score * decay),
          );
  return immutable.map((candidate) => ({
    ...candidate,
    score:
      Math.max(candidate.score, propagatedByNode.get(candidate.node.node_id) ?? 0) +
      evidenceQualityBoost(candidate.node) * 0.1,
  }));
}

function selectDiversified(ranked, routePlan, limit) {
  const perLane = new Map();
  const selected = [];
  const selectedIds = new Set();
  const laneOrder = [
    ...routePlan.roles.primary,
    ...routePlan.roles.guardrail,
    ...routePlan.roles.supporting,
    ...routePlan.roles.mechanics,
    ...routePlan.roles.case_context,
    ...routePlan.roles.frameworks,
    ...routePlan.roles.discovery_only,
  ].filter((lane, index, lanes) => lanes.indexOf(lane) === index);
  for (const lane of laneOrder) {
    const candidate = ranked.find(({ node }) => lanesFor(node).includes(lane));
    if (!candidate || selectedIds.has(candidate.node.node_id)) continue;
    selected.push(candidate);
    selectedIds.add(candidate.node.node_id);
    perLane.set(laneFor(candidate.node, routePlan), 1);
    if (selected.length === limit) return selected;
  }
  for (const candidate of ranked) {
    if (selectedIds.has(candidate.node.node_id)) continue;
    const lane = laneFor(candidate.node, routePlan);
    const count = perLane.get(lane) ?? 0;
    if (count >= limit) continue;
    perLane.set(lane, count + 1);
    selected.push(candidate);
    selectedIds.add(candidate.node.node_id);
    if (selected.length === limit) break;
  }
  return selected;
}

function isRoutingTemplate(node) {
  return node.source_kind === "PLAYBOOK" || node.source_kind === "ANTI_PLAYBOOK";
}

function rankRouted(documents, query, routePlan, limit) {
  const allowedLanes = new Set(Object.values(routePlan.roles).flat());
  const routedProblems = new Set(routePlan.problem_types);
  const eligible = documents.filter((node) =>
    lanesFor(node).some((lane) => allowedLanes.has(lane)),
  );
  const bm25 = bm25Scores(eligible, query);
  const ranked = eligible
    .map((node, index) => {
      const lane = laneFor(node, routePlan);
      const problemMatches = (node.problem_types ?? []).filter((problem) =>
        routedProblems.has(problem),
      ).length;
      const sourceBoost = isRoutingTemplate(node) ? 2 : 0;
      const score =
        bm25[index] +
        routedRelevance(query, nodeText(node)) * 2 +
        problemMatches * 0.75 +
        routeRoleBoost(routePlan, lane) * 0.25 +
        evidenceQualityBoost(node) +
        sourceBoost * lexicalScore(query.raw, `${node.title} ${node.statement}`) * 4;
      return { node, score, baseScore: score };
    })
    .filter(({ score }) => score > 0);
  const supported = propagateOneHopScores(ranked, limit).sort(
    (a, b) =>
      b.score - a.score ||
      b.baseScore - a.baseScore ||
      a.node.node_id.localeCompare(b.node.node_id),
  );
  const propagated = propagateRelatedScores(supported, limit).sort(
    (a, b) =>
      b.score - a.score ||
      b.baseScore - a.baseScore ||
      a.node.node_id.localeCompare(b.node.node_id),
  );
  return {
    evidence: selectDiversified(
      propagated.filter(({ node }) => !isRoutingTemplate(node)),
      routePlan,
      limit,
    ),
    linkSeeds: selectDiversified(supported, routePlan, limit),
  };
}

function rawRelationshipRecordIds(document) {
  const record = document.raw_record;
  const scalarFields = [
    "from_claim_id",
    "to_claim_id",
    "from_record_id",
    "to_record_id",
    "claim_id",
    "from_id",
    "to_id",
    "from_framework_id",
    "to_framework_id",
  ];
  const arrayFields = [
    "record_ids",
    "original_record_ids",
    "evidence_ids",
    "supporting_claim_ids",
    "claim_ids",
    "source_ids",
  ];
  return [
    ...scalarFields.map((field) => record[field]).filter((value) => typeof value === "string"),
    ...arrayFields.flatMap((field) => (Array.isArray(record[field]) ? record[field] : [])),
  ];
}

function rawRelationshipType(document) {
  return document.raw_record.relationship_type ?? document.raw_record.relationship ?? "UNKNOWN";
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
        routedRelevance(
          query,
          `${relationship.scope} ${relationship.original_record_ids.join(" ")}`,
        );
      return {
        relationship_id: relationship.relationship_id,
        relationship_type: relationship.relationship_type,
        record_ids: relationship.original_record_ids,
        scope: relationship.scope,
        score,
      };
    });
  const raw = corpus.rawRelationships
    .filter((document) =>
      ["QUALIFIES", "BOUNDARY_CONDITION"].includes(
        document.raw_record.relationship_type ?? document.raw_record.relationship,
      ),
    )
    .map((document) => {
      const recordIds = rawRelationshipRecordIds(document);
      const touchesSelection = recordIds.some((recordId) => selectedSourceIds.has(recordId));
      return {
        relationship_id: document.record_id,
        relationship_type: rawRelationshipType(document),
        record_ids: recordIds,
        scope:
          document.raw_record.scope ??
          document.raw_record.relationship ??
          document.raw_record.description ??
          document.text,
        score: (touchesSelection ? 10 : 0) + routedRelevance(query, document.text),
      };
    });
  const byScore = (a, b) => b.score - a.score || a.relationship_id.localeCompare(b.relationship_id);
  const canonicalSlots = Math.min(canonical.length, Math.ceil((limit * 2) / 3));
  const selectedRelationships = [
    ...canonical
      .filter(({ score }) => score > 0)
      .sort(byScore)
      .slice(0, canonicalSlots),
    ...raw
      .filter(({ score }) => score > 0)
      .sort(byScore)
      .slice(0, limit - canonicalSlots),
  ].sort(byScore);
  return selectedRelationships.map(({ score, ...relationship }, index) => ({
    kind: "qualification",
    rank: index + 1,
    ...relationship,
    score: Number(score.toFixed(6)),
  }));
}

function selectRelationships(corpus, selected, query, limit) {
  const selectedNodeIds = new Set(selected.map(({ node }) => node.node_id));
  const selectedSourceIds = new Set(selected.flatMap(({ node }) => originalRecordIds(node)));
  const canonical = corpus.relationships
    .filter((relationship) => relationship.relationship_type !== "QUALIFIES")
    .map((relationship) => {
      const touchesSelection =
        selectedNodeIds.has(relationship.from_node_id) ||
        selectedNodeIds.has(relationship.to_node_id) ||
        relationship.original_record_ids.some((recordId) => selectedSourceIds.has(recordId));
      return {
        relationship_id: relationship.relationship_id,
        relationship_type: relationship.relationship_type,
        record_ids: relationship.original_record_ids,
        scope: relationship.scope,
        score:
          (touchesSelection ? 10 : 0) +
          routedRelevance(
            query,
            `${relationship.scope} ${relationship.original_record_ids.join(" ")}`,
          ),
      };
    });
  const raw = corpus.rawRelationships
    .filter(
      (document) => !["QUALIFIES", "BOUNDARY_CONDITION"].includes(rawRelationshipType(document)),
    )
    .map((document) => {
      const recordIds = rawRelationshipRecordIds(document);
      const touchesSelection = recordIds.some((recordId) => selectedSourceIds.has(recordId));
      return {
        relationship_id: document.record_id,
        relationship_type: rawRelationshipType(document),
        record_ids: recordIds,
        scope:
          document.raw_record.scope ??
          document.raw_record.description ??
          document.raw_record.relationship ??
          document.text,
        score: (touchesSelection ? 10 : 0) + routedRelevance(query, document.text),
      };
    });
  return [...canonical, ...raw]
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.relationship_id.localeCompare(b.relationship_id))
    .slice(0, limit)
    .map(({ score, ...relationship }, index) => ({
      kind: "relationship",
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
        routedRelevance(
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

const contextBudgetShares = {
  evidence: 0.6,
  qualification: 0.15,
  relationship: 0.1,
  contradiction: 0.15,
};

function inferenceContextEntry(entry) {
  return Object.fromEntries(
    Object.entries(entry).filter(([field, value]) => {
      if (["rank", "score"].includes(field)) return false;
      if (value == null) return false;
      if (Array.isArray(value) && value.length === 0) return false;
      return true;
    }),
  );
}

function inferenceContextCost(entries) {
  return estimateTokens(entries.map(inferenceContextEntry));
}

export function packContextToBudget(context, targetTokens, maximumTokens) {
  if (targetTokens > maximumTokens)
    throw new Error(`Context target ${targetTokens} exceeds hard cap ${maximumTokens}`);
  const kinds = Object.keys(contextBudgetShares).filter((kind) =>
    context.some((entry) => entry.kind === kind),
  );
  const shares = kinds.length === 1 ? { [kinds[0]]: 1 } : contextBudgetShares;
  const selected = [];
  const selectedEntries = new Set();

  for (const kind of kinds) {
    const bucket = context.filter((entry) => entry.kind === kind);
    const categoryBudget = Math.floor(targetTokens * shares[kind]);
    for (const entry of bucket) {
      const candidate = [...selected, entry];
      if (inferenceContextCost(candidate) > targetTokens) continue;
      const categoryCost = inferenceContextCost([
        ...selected.filter((item) => item.kind === kind),
        entry,
      ]);
      if (categoryCost > categoryBudget && selected.some((item) => item.kind === kind)) break;
      selected.push(entry);
      selectedEntries.add(entry);
    }
  }

  const remaining = context
    .filter((entry) => !selectedEntries.has(entry))
    .sort((a, b) => a.rank - b.rank || b.score - a.score);
  for (const entry of remaining) {
    const candidate = [...selected, entry];
    if (inferenceContextCost(candidate) <= targetTokens) selected.push(entry);
  }

  return selected
    .sort((a, b) => kinds.indexOf(a.kind) - kinds.indexOf(b.kind) || a.rank - b.rank)
    .map(inferenceContextEntry);
}

export function retrieveForSystem({ system, scenario, corpus, config }) {
  const rawQuery = `${scenario.prompt.business_context}\n${scenario.prompt.question}`;
  const routePlan = resolveRoutePlan({
    query: rawQuery,
    routes: corpus.routes,
  });
  const query = {
    raw: rawQuery,
    expanded: expandQuery(rawQuery, routePlan.problem_types),
  };
  const limits = config.retrieval.diagnostic_candidate_limits;
  let selected = [];
  let context = [];

  if (system.retrieval_mode === "ISOLATED_LEXICAL_INDEX") {
    const rawSelected = rankRaw(corpus.rawDocuments, rawQuery, limits.evidence);
    context = rawSelected.map(({ document, score }, index) =>
      formatRawEvidence(document, index + 1, score),
    );
  } else if (system.retrieval_mode === "V0_3_1_ROUTED") {
    const routed = rankRouted(corpus.routedDocuments, query, routePlan, limits.evidence);
    selected = routed.evidence;
    context = selected.map(({ node, score }, index) =>
      formatEvidence(node, index + 1, score, routePlan),
    );
    const linkSeeds = [...routed.linkSeeds, ...selected];
    if (system.include_qualifications)
      context.push(...selectQualifications(corpus, routed.linkSeeds, query, limits.qualification));
    if (system.include_relationships)
      context.push(...selectRelationships(corpus, linkSeeds, query, limits.relationship));
    if (system.include_contradictions)
      context.push(...selectContradictions(corpus, linkSeeds, query, limits.contradiction));
  }

  context = packContextToBudget(
    context,
    config.retrieval.default_context_tokens,
    config.retrieval.maximum_context_tokens,
  );

  return {
    system_id: system.system_id,
    scenario_id: scenario.scenario_id,
    route_plan:
      system.retrieval_mode === "V0_3_1_ROUTED"
        ? routePlan
        : { status: "NOT_APPLICABLE_TO_RETRIEVAL_ARM" },
    context,
    context_token_cost: inferenceContextCost(context),
    context_token_target: config.retrieval.default_context_tokens,
    context_token_hard_cap: config.retrieval.maximum_context_tokens,
    token_cost_method: config.retrieval.token_estimator,
  };
}

export function checkRetrievalSpecification(specification, corpus, config) {
  const probeSystem = {
    system_id: "retrieval_specification_probe",
    retrieval_mode: "V0_3_1_ROUTED",
    include_qualifications: true,
    include_relationships: true,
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
  const observedProblemSet = new Set(routePlan.problem_types);
  const exactExpectationRejectsAdditionalLabels =
    !problemMatch &&
    routePlan.problem_types.length > expectedProblems.length &&
    expectedProblems.every((problem) => observedProblemSet.has(problem));
  const mismatchTaxonomy = [];
  if (!problemMatch)
    mismatchTaxonomy.push(
      exactExpectationRejectsAdditionalLabels ? "overclassification" : "classification",
    );
  if (roleChecks.some((check) => !check.match)) mismatchTaxonomy.push("route");
  if (requiredLaneChecks.some((check) => !check.observed)) mismatchTaxonomy.push("route");
  if (requiredRecordChecks.some((check) => !check.observed)) mismatchTaxonomy.push("ranking");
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
    mismatch_taxonomy: [...new Set(mismatchTaxonomy)],
    model_execution_status: "NOT_EXECUTED_BY_QUERY_ONLY_PROBE",
  };
}

// These pure helpers are exported for benchmark diagnostics and focused
// regression tests. They do not expose any additional authority or storage
// path.
export {
  rankRouted,
  selectQualifications,
  selectRelationships,
  selectContradictions,
  bm25Scores,
  isRoutingTemplate,
  lanesFor,
  nodeText,
  routeRoleBoost,
  routedRelevance,
  semanticTerms,
  selectDiversified,
};
