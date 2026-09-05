import { resolveRoutePlan as resolveBaseRoutePlan } from "../../../lib/marketing-core/v0.3.1/hardened-control.mjs";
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

const problemPriority = Object.keys(problemVocabulary);
const intentPatterns = new Map([
  [
    "MEASUREMENT",
    /\b(?:measurement|metrics?|tracking|instrumentation|telemetry|analytics|reporting|dashboard|schema|data quality|event definitions?|official api|api (?:record|documentation|version|accepted)|provider (?:click|event|conversion) labels?|owned (?:analytics|event|visit)|platform (?:conversion|event|doc))\b/iu,
  ],
  [
    "ECONOMICS",
    /\b(?:contribution margin|marginal profit|profit|unit economics|payback|lifetime value|pipeline value|ltv|refunds?|costs?|economics)\b/iu,
  ],
  ["RETENTION", /\b(?:retention|churn(?:er|ers)?|retained|repeat customers?|renewal|cohort)\b/iu],
  ["ACTIVATION", /\b(?:activation|time[ -]to[ -]value|first value)\b/iu],
  [
    "PRODUCT",
    /\b(?:product quality|product[ -]market fit|product problem|core value|feature usage|reliability)\b/iu,
  ],
  [
    "ATTRIBUTION",
    /\b(?:attribution|incremental(?:ity|ly)?|counterfactual|caus(?:e|ed|al|ality)|reporting credit|channel credit|roas)\b/iu,
  ],
  [
    "PRICING",
    /\b(?:price|pricing|package|willingness[ -]to[ -]pay|surcharge|expensive|costly|afford(?:able|ability)?)\b/iu,
  ],
  [
    "ONBOARDING",
    /\b(?:onboarding|tutorial|setup flow|feature enablement|auto[ -]?enroll|trial experience|trial period|short trial)\b/iu,
  ],
  [
    "SIGNUP",
    /\b(?:sign[ -]?ups?|registration|registration forms?|account creation|signup conversion)\b/iu,
  ],
  [
    "LANDING_PAGE",
    /\b(?:landing[ -]pages?|bounce|page exit|cta|checkout|social proof|page conversion)\b/iu,
  ],
  ["CREATIVE", /\b(?:creative|copy|hooks?|ad formats?|message sequence|competitor ads?)\b/iu],
  [
    "POSITIONING",
    /\b(?:positioning|category design|distinctiveness|mental availability|famous framework|alternatives|preferable|manual process)\b/iu,
  ],
  ["OFFER", /\b(?:offer|discount|risk reversal|promotion)\b/iu],
  ["BRAND", /\b(?:brand|salience|penetration|loyalty|branded search)\b/iu],
  [
    "CUSTOMER_RESEARCH",
    /\b(?:interviews?|interviewees?|surveys?|customer research|usability|support tickets?|qualitative research)\b/iu,
  ],
  [
    "EXPERIMENTATION",
    /\b(?:experiments?|experimentation|split[ -]tests?|difference[ -]in[ -]differences|control (?:and|versus) treatment|control groups?|treatment recipients?|randomi[sz](?:e|ed|ation)|statistical(?:ly)?|sample size|sample ratio|test design|confidence interval|holdout|significan(?:ce|t))\b/iu,
  ],
  ["LIFECYCLE", /\b(?:lifecycle|emails?|sms|re[ -]?engagement|deliverability)\b/iu],
  [
    "SCALING",
    /\b(?:scale|scaled|scaling|double spend|shift (?:the )?budget|budget (?:is |be )?shifted|budget (?:increase|forecast)|marginal economics|roll[ -]?out)\b/iu,
  ],
  [
    "CHANNEL",
    /\b(?:channels?|paid search|paid social|seo|organic|creator post|media mix|traffic mix)\b/iu,
  ],
  [
    "ACQUISITION",
    /\b(?:acquisition|cac|cpa|paid traffic|traffic quality|new customers?|customer acquisition)\b/iu,
  ],
  ["MARKET_DEMAND", /\b(?:market demand|market size|category demand|demand generation)\b/iu],
]);

function classifyIntentText(value) {
  const text = String(value ?? "").normalize("NFKC");
  const matches = new Set();
  for (const [problem, pattern] of intentPatterns) if (pattern.test(text)) matches.add(problem);

  // Resolve a narrow set of metric-versus-decision ambiguities. A proxy named
  // in the evidence is not automatically a separate decision problem when the
  // question explicitly asks about the downstream action or guardrail.
  if (
    matches.has("SCALING") &&
    !/\b(?:caus(?:e|ed|al|ality)|incremental(?:ity|ly)?|counterfactual)\b/iu.test(text) &&
    /\b(?:double spend|shift (?:the )?budget|scale)\b/iu.test(text)
  )
    matches.delete("ATTRIBUTION");
  if (
    matches.has("PRICING") &&
    /\b(?:raise|lower|change|set|increase|decrease)\s+(?:the\s+)?price\b/iu.test(text)
  )
    matches.delete("CUSTOMER_RESEARCH");
  if (
    matches.has("RETENTION") &&
    matches.has("SIGNUP") &&
    /\b(?:keep|winner|winning)\b/iu.test(text)
  )
    matches.delete("SIGNUP");
  if (matches.has("BRAND") && matches.has("ACTIVATION") && /\b\d+\s*:\s*\d+\b/u.test(text))
    matches.delete("ACTIVATION");
  if (
    matches.has("ECONOMICS") &&
    matches.has("ATTRIBUTION") &&
    /\b(?:negative|below zero|loss-making)\b[\s\S]*\b(?:margin|profit|economics)\b|\b(?:margin|profit|economics)\b[\s\S]*\b(?:negative|below zero|loss-making)\b/iu.test(
      text,
    )
  )
    matches.delete("ATTRIBUTION");
  if (
    matches.has("ACQUISITION") &&
    matches.has("RETENTION") &&
    matches.has("ECONOMICS") &&
    /\b(?:after|following)\b[\s\S]*\btracking\b/iu.test(text)
  )
    matches.delete("ACQUISITION");
  if (/\bcausal\s+(?:estimate|effect|claim|scale)\b/iu.test(text)) {
    matches.add("EXPERIMENTATION");
    matches.delete("SCALING");
  }

  return [...matches].sort(
    (left, right) => problemPriority.indexOf(left) - problemPriority.indexOf(right),
  );
}

export function classifyRetrievalIntent({ question = "", businessContext = "" } = {}) {
  const questionTypes = classifyIntentText(question);
  const contextTypes = classifyIntentText(businessContext);
  // A decision question often names only the requested action while the
  // business context carries the measurement, economics, or validity issue.
  // Merge both sources so consequential guardrails cannot disappear merely
  // because the final sentence says only "should we scale?".
  const selected = questionTypes.length
    ? [...new Set([...questionTypes, ...contextTypes])].sort(
        (left, right) => problemPriority.indexOf(left) - problemPriority.indexOf(right),
      )
    : contextTypes;
  return selected.length ? selected : ["UNKNOWN"];
}

export function resolveRetrievalRoutePlan({ scenario, routes }) {
  const problemTypes = classifyRetrievalIntent({
    question: scenario.prompt.question,
    businessContext: scenario.prompt.business_context,
  });
  const discoveryText = `${scenario.prompt.question}\n${scenario.prompt.business_context}`;
  const includeDiscovery =
    /\b(?:current|recent|emerging|trend|popular|everywhere|this (?:week|month|quarter)|newsletter|podcast)\b/iu.test(
      discoveryText,
    );
  const fullPlan = resolveBaseRoutePlan({
    query: "",
    // Route plans keep discovery as a candidate lane. Actual Lane I evidence is
    // still gated below unless the question explicitly asks for current/open-media context.
    decisionContext: { problem_types: problemTypes, include_discovery: true },
    routes,
  });
  const blockedProblemTypes = new Set(fullPlan.fallbacks.map(({ problem }) => problem));
  const coveredProblemTypes = problemTypes.filter((problem) => !blockedProblemTypes.has(problem));
  const coveredPlan = coveredProblemTypes.length
    ? resolveBaseRoutePlan({
        query: "",
        decisionContext: { problem_types: coveredProblemTypes, include_discovery: true },
        routes,
      })
    : fullPlan;
  const plan = {
    ...coveredPlan,
    // Preserve every classification and blocker for audit, but do not let an
    // uncovered secondary route suppress evidence for covered primary routes.
    problem_types: fullPlan.problem_types,
    primary_problem_type: fullPlan.primary_problem_type,
    fallbacks: fullPlan.fallbacks,
    classification_errors: fullPlan.classification_errors,
  };
  return {
    ...plan,
    control_version: "professional-retrieval.v5",
    base_control_version: plan.control_version,
    discovery_authorized: includeDiscovery,
    blocked_problem_types: [...blockedProblemTypes],
    intent_source: classifyIntentText(scenario.prompt.question).length
      ? "QUESTION"
      : problemTypes[0] === "UNKNOWN"
        ? "UNKNOWN"
        : "BUSINESS_CONTEXT_FALLBACK",
  };
}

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
  ["ctr", ["click", "creative", "engagement", "mechanism"]],
  ["lead", ["customer", "conversion", "qualified", "downstream"]],
  ["qualified", ["quality", "downstream", "customer", "outcome"]],
  ["pipeline", ["revenue", "economics", "margin", "downstream", "value"]],
  ["risk", ["response", "treatment", "heterogeneity", "targeting"]],
  ["recipient", ["targeting", "treatment", "response"]],
  ["preferable", ["preference", "differentiation", "alternative", "competitive"]],
  ["manual", ["alternative", "incumbent", "competitive"]],
  ["tool", ["alternative", "competitor", "competitive"]],
  ["explain", ["comprehension", "positioning", "value"]],
  ["early", ["learning", "hypothesis", "discovery"]],
  ["startup", ["learning", "discovery", "business", "model"]],
  ["click", ["visit", "landing", "page", "owned"]],
  ["landing", ["visit", "page", "owned", "load"]],
  ["brand", ["branded", "search", "salience", "awareness"]],
  ["campaign", ["channel", "treatment", "intervention"]],
  ["budget", ["spend", "scale", "marginal"]],
  ["scale", ["spend", "budget", "marginal"]],
  ["price", ["pricing", "offer", "package", "willingness"]],
  ["pricing", ["price", "offer", "package", "willingness"]],
  ["expensive", ["price", "pricing", "affordability", "willingness"]],
  ["costly", ["price", "pricing", "cost", "affordability"]],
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
  const strength = new Map([
    ["OFFICIAL_SOURCE_SUPPORTED", "official source"],
    ["OFFICIAL_FIRST_PARTY", "official first-party"],
    ["MULTIPLE_QUALIFIED_EXPERTS_AGREE", "multiple qualified experts"],
    ["CONTEXTUAL_REAL_WORLD_OBSERVATION", "contextual observation"],
    ["METHOD_LIMITS_APPLY", "method limits apply"],
    ["QUALIFIED_EXPERT_PROCEDURE", "qualified expert procedure"],
  ]);
  const causal = new Map([
    ["NOT_EFFECTIVENESS_EVIDENCE", "not effectiveness evidence"],
    ["PREVALENCE_IS_NOT_EFFECTIVENESS", "prevalence is not effectiveness"],
    ["NOT_DECISION_GRADE", "not decision-grade"],
    ["CONCEPTUAL_MODEL_NOT_CAUSAL_LAW", "conceptual, not causal"],
    ["NOT_CAUSAL_UNLESS_SEPARATELY_TESTED", "not causal unless tested"],
    ["CASE_SPECIFIC_METHOD_REQUIRED", "case-specific method required"],
  ]);
  const transferability = new Map([
    ["PLATFORM_AND_VERSION_SPECIFIC", "platform/version-specific"],
    ["TEST_LOCALLY_BEFORE_USE", "test locally"],
    ["DISCOVERY_ONLY", "discovery only"],
    ["DIAGNOSTIC_WITHIN_METHOD_LIMITS", "diagnostic within method limits"],
    ["DIAGNOSTIC_MODEL_ONLY", "diagnostic model only"],
    ["PROCEDURAL_PRIOR_ONLY", "procedural prior only"],
    ["GENERAL_PRIOR_SUBJECT_TO_CONTEXT_AND_ESTIMAND", "general prior; check context/estimand"],
    ["CASE_CONTEXT_ONLY", "case context only"],
  ]);
  return Object.fromEntries(
    [
      ["strength", strength.get(profile.evidence_strength) ?? profile.evidence_strength],
      ["causal", causal.get(profile.causal_strength) ?? profile.causal_strength],
      ["transfer", transferability.get(profile.transferability) ?? profile.transferability],
    ].filter(([, value]) => value != null),
  );
}

function formatEvidence(node, rank, score, routePlan) {
  const lanes = lanesFor(node);
  const sourceRecordIds = originalRecordIds(node);
  const state = String(node.memory_state ?? "UNKNOWN").toUpperCase();
  const allowedUse =
    laneFor(node, routePlan) === "I"
      ? "discovery only"
      : state === "FACT"
        ? "bounded evidence"
        : "hypothesis/context only";
  return {
    kind: "evidence",
    rank,
    record_id: sourceRecordIds[0] ?? node.node_id,
    source_record_ids: sourceRecordIds.slice(1),
    canonical_node_id: node.node_id,
    lane: laneFor(node, routePlan),
    ...(lanes.length > 1 ? { lanes } : {}),
    knowledge_type: node.knowledge_type,
    memory_state: node.memory_state,
    allowed_use: allowedUse,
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

function selectDiversified(ranked, routePlan, limit, query) {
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
  const routeOverview = /\bclassify\s+and\s+route\b/iu.test(query.raw);
  const discoveryLane = routePlan.discovery_authorized
    ? ranked.find(({ node }) => lanesFor(node).includes("I"))
    : null;
  const scoreFirst = routeOverview
    ? []
    : (() => {
        const problemFocused = [...ranked].sort((left, right) => {
          const matchCount = ({ node }) =>
            (node.problem_types ?? []).filter((problem) =>
              routePlan.problem_types.includes(problem),
            ).length;
          const leftScore = left.score + matchCount(left) * 5;
          const rightScore = right.score + matchCount(right) * 5;
          return rightScore - leftScore || left.node.node_id.localeCompare(right.node.node_id);
        });
        const first = problemFocused.slice(0, Math.min(10, limit));
        const firstIds = new Set(first.map(({ node }) => node.node_id));
        return [
          ...(discoveryLane ? [discoveryLane] : []),
          ...first,
          ...ranked.filter(({ node }) => !firstIds.has(node.node_id)),
        ];
      })();

  for (const candidate of scoreFirst) {
    if (selectedIds.has(candidate.node.node_id)) continue;
    const lane = laneFor(candidate.node, routePlan);
    selected.push(candidate);
    selectedIds.add(candidate.node.node_id);
    perLane.set(lane, (perLane.get(lane) ?? 0) + 1);
    if (selected.length === limit) return selected;
  }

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

const ineligibleMemoryStates = new Set(["REJECTED", "STALE", "ERASED", "ARCHIVED"]);
const permittedRightsStates = new Set([
  "REFERENCE_ONLY",
  "LICENSED",
  "PUBLIC_DOMAIN",
  "FIRST_PARTY",
]);

function retrievalEligibility(node, routePlan) {
  if (lanesFor(node).includes("I") && routePlan.discovery_authorized !== true)
    return "DISCOVERY_NOT_AUTHORIZED_FOR_QUERY";
  const memoryState = String(node.memory_state ?? "UNKNOWN").toUpperCase();
  if (ineligibleMemoryStates.has(memoryState)) return "INELIGIBLE_MEMORY_STATE";
  const staleStatus = String(node.stale_status ?? "CURRENT_AT_FREEZE").toUpperCase();
  if (!["CURRENT", "CURRENT_AT_FREEZE"].includes(staleStatus)) return "STALE_EVIDENCE";
  const rightsStatus = node.evidence_profile?.rights_status ?? node.rights_status;
  if (rightsStatus !== undefined && !permittedRightsStates.has(String(rightsStatus).toUpperCase()))
    return "RIGHTS_NOT_ELIGIBLE";
  if (node.rights_allowed === false) return "RIGHTS_NOT_ALLOWED_FOR_PURPOSE";
  return null;
}

function rankRouted(documents, query, routePlan, limit) {
  const allowedLanes = new Set(Object.values(routePlan.roles).flat());
  const routedProblems = new Set(routePlan.problem_types);
  const eligibilityAudit = [];
  let routeNotApplicableCount = 0;
  const eligible = documents.filter((node) => {
    if (!lanesFor(node).some((lane) => allowedLanes.has(lane))) {
      routeNotApplicableCount += 1;
      return false;
    }
    const reason = retrievalEligibility(node, routePlan);
    if (reason) {
      eligibilityAudit.push({ record_id: node.node_id, reason });
      return false;
    }
    return true;
  });
  const bm25 = bm25Scores(eligible, query);
  const ranked = eligible
    .map((node, index) => {
      const lane = laneFor(node, routePlan);
      const nodeProblems = node.problem_types ?? [];
      const primaryProblemMatch = nodeProblems.includes(routePlan.primary_problem_type) ? 1 : 0;
      const secondaryProblemMatches = nodeProblems.filter(
        (problem) => problem !== routePlan.primary_problem_type && routedProblems.has(problem),
      ).length;
      const sourceBoost = isRoutingTemplate(node) ? 2 : 0;
      const score =
        bm25[index] +
        routedRelevance(query, nodeText(node)) * 2 +
        primaryProblemMatch * 7.5 +
        secondaryProblemMatches * 5.35 +
        routeRoleBoost(routePlan, lane) * 0.25 +
        evidenceQualityBoost(node) +
        sourceBoost * lexicalScore(query.raw, `${node.title} ${node.statement}`) * 4;
      return { node, score, baseScore: score };
    })
    .filter(({ score }) => score > 0);
  const byScore = (a, b) =>
    b.score - a.score || b.baseScore - a.baseScore || a.node.node_id.localeCompare(b.node.node_id);
  const supported = propagateOneHopScores(ranked, limit, 0.85).sort(byScore);
  const overlaySupported = propagateOneHopScores(ranked, limit, 0.55).sort(byScore);
  const contradictionSupported = propagateOneHopScores(ranked, limit, 0.7).sort(byScore);
  const contradictionPropagated = propagateRelatedScores(contradictionSupported, limit, 0.65).sort(
    byScore,
  );
  const propagated = propagateRelatedScores(supported, limit, 0.65).sort(byScore);
  return {
    rankedCandidates: propagated.filter(({ node }) => !isRoutingTemplate(node)),
    evidence: selectDiversified(
      propagated.filter(({ node }) => !isRoutingTemplate(node)),
      routePlan,
      limit,
      query,
    ),
    linkSeeds: selectDiversified(overlaySupported, routePlan, limit, query),
    contradictionSeeds: selectDiversified(contradictionPropagated, routePlan, limit, query),
    eligibilityAudit: {
      route_not_applicable_count: routeNotApplicableCount,
      ineligible_records: eligibilityAudit,
    },
  };
}

function rawRelationshipEndpointIds(document) {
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
  const endpoints = scalarFields
    .map((field) => record[field])
    .filter((value) => typeof value === "string");
  if (endpoints.length) return [...new Set(endpoints)];

  // Some older relationship records use a generic pair instead of typed
  // from/to fields. Provenance IDs are intentionally not endpoints: they do
  // not need to be canonical retrieval nodes for the relationship to remain
  // usable, and they never grant the relationship authority.
  return [
    ...new Set(
      ["record_ids", "original_record_ids"].flatMap((field) =>
        Array.isArray(record[field]) ? record[field] : [],
      ),
    ),
  ];
}

function rawRelationshipRecordIds(document) {
  const record = document.raw_record;
  const arrayFields = [
    "record_ids",
    "original_record_ids",
    "evidence_ids",
    "supporting_claim_ids",
    "claim_ids",
    "source_ids",
  ];
  return [
    ...new Set([
      ...rawRelationshipEndpointIds(document),
      ...arrayFields.flatMap((field) => (Array.isArray(record[field]) ? record[field] : [])),
    ]),
  ];
}

function rawRelationshipType(document) {
  return document.raw_record.relationship_type ?? document.raw_record.relationship ?? "UNKNOWN";
}

function relationshipScopeSpecificity(scope) {
  const value = String(scope ?? "");
  if (
    /\b(?:explicitly records (?:this )?(?:scientific )?support pointer|evidence supports the procedure|procedure operationalizes this framework)\b/iu.test(
      value,
    )
  )
    return -40;
  return Math.min(12, semanticTerms(value).length * 0.5);
}

export function overlayReferencesEligible(corpus, routePlan, { nodeIds = [], recordIds = [] }) {
  const requestedReferences = [
    ...nodeIds.map((nodeId) => corpus.nodeById.get(nodeId)),
    ...recordIds.map((recordId) => corpus.nodeByOriginalRecordId.get(recordId)),
  ];
  if (requestedReferences.length === 0 || requestedReferences.some((node) => !node)) return false;

  const allowedLanes = new Set(Object.values(routePlan.roles ?? {}).flat());
  const referenced = new Set(requestedReferences);
  return [...referenced].every((node) => {
    if (retrievalEligibility(node, routePlan)) return false;
    if (!lanesFor(node).some((lane) => allowedLanes.has(lane))) return false;
    if (node.benchmark_purpose_rights_allowed !== true && node.rights_allowed !== true)
      return false;
    if (node.applicability_match === false) return false;

    if (node.strong_claim === true) {
      const hasQualification = (corpus.relationships ?? []).some(
        (relationship) =>
          relationship.relationship_type === "QUALIFIES" &&
          [relationship.from_node_id, relationship.to_node_id].includes(node.node_id),
      );
      if (!hasQualification) return false;
    }
    if (node.material_conflict === true) {
      const hasBothConflictSides = (corpus.conflicts ?? []).some(
        (conflict) =>
          [conflict.node_a, conflict.node_b, conflict.record_a, conflict.record_b].some((id) =>
            [node.node_id, ...originalRecordIds(node)].includes(id),
          ) &&
          corpus.nodeById.has(conflict.node_a) &&
          corpus.nodeById.has(conflict.node_b),
      );
      if (!hasBothConflictSides) return false;
    }
    return true;
  });
}

function rawOverlayEligible(corpus, routePlan, document) {
  const intrinsic = {
    ...document,
    ...document.raw_record,
    evidence_profile: document.raw_record.evidence_profile,
  };
  return (
    !retrievalEligibility(intrinsic, routePlan) &&
    overlayReferencesEligible(corpus, routePlan, {
      recordIds: rawRelationshipEndpointIds(document),
    })
  );
}

function linkedNodes(corpus, { nodeIds = [], recordIds = [] }) {
  return [
    ...nodeIds.map((nodeId) => corpus.nodeById.get(nodeId)),
    ...recordIds.map((recordId) => corpus.nodeByOriginalRecordId.get(recordId)),
  ].filter(Boolean);
}

function linkedNodeText(corpus, references) {
  const nodes = linkedNodes(corpus, references);
  return [...new Set(nodes)].map(nodeText).join(" ");
}

function relationshipTraversalScore({
  corpus,
  query,
  scope,
  selectedNodeIds,
  selectedSourceIds,
  nodeIds = [],
  recordIds = [],
  endpointWeight = 1.5,
  touchWeight = 8,
}) {
  const touchesSelection =
    nodeIds.some((nodeId) => selectedNodeIds.has(nodeId)) ||
    recordIds.some((recordId) => selectedSourceIds.has(recordId));
  const endpointText = linkedNodeText(corpus, { nodeIds, recordIds });
  return (
    (touchesSelection ? touchWeight : 0) +
    routedRelevance(query, scope) +
    routedRelevance(query, endpointText) * endpointWeight
  );
}

function selectQualifications(corpus, selected, query, routePlan, limit) {
  const selectedNodeIds = new Set(selected.map(({ node }) => node.node_id));
  const selectedSourceIds = new Set(selected.flatMap(({ node }) => originalRecordIds(node)));
  const canonical = corpus.relationships
    .filter((relationship) => relationship.relationship_type === "QUALIFIES")
    .filter((relationship) =>
      overlayReferencesEligible(corpus, routePlan, {
        nodeIds: [relationship.from_node_id, relationship.to_node_id],
        recordIds: relationship.original_record_ids,
      }),
    )
    .map((relationship) => {
      const score = relationshipTraversalScore({
        corpus,
        query,
        scope: relationship.scope,
        selectedNodeIds,
        selectedSourceIds,
        nodeIds: [relationship.from_node_id, relationship.to_node_id],
        recordIds: relationship.original_record_ids,
      });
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
    .filter((document) => rawOverlayEligible(corpus, routePlan, document))
    .map((document) => {
      const recordIds = rawRelationshipRecordIds(document);
      const endpointIds = rawRelationshipEndpointIds(document);
      const scope =
        document.raw_record.scope ??
        document.raw_record.relationship ??
        document.raw_record.description ??
        document.text;
      return {
        relationship_id: document.record_id,
        relationship_type: rawRelationshipType(document),
        record_ids: endpointIds,
        provenance_record_ids: recordIds.filter((recordId) => !endpointIds.includes(recordId)),
        scope,
        score: relationshipTraversalScore({
          corpus,
          query,
          scope: `${scope} ${document.text}`,
          selectedNodeIds,
          selectedSourceIds,
          recordIds: endpointIds,
        }),
      };
    });
  const byScore = (a, b) => b.score - a.score || a.relationship_id.localeCompare(b.relationship_id);
  const selectedRelationships = [...canonical, ...raw]
    .filter(({ score }) => score > 0)
    .sort(byScore)
    .slice(0, limit);
  return selectedRelationships.map(({ score, ...relationship }, index) => ({
    kind: "qualification",
    rank: index + 1,
    ...relationship,
    score: Number(score.toFixed(6)),
  }));
}

function selectRelationships(corpus, selected, query, routePlan, limit) {
  const selectedNodeIds = new Set(selected.map(({ node }) => node.node_id));
  const selectedSourceIds = new Set(selected.flatMap(({ node }) => originalRecordIds(node)));
  const canonical = corpus.relationships
    .filter((relationship) => relationship.relationship_type !== "QUALIFIES")
    .filter((relationship) =>
      overlayReferencesEligible(corpus, routePlan, {
        nodeIds: [relationship.from_node_id, relationship.to_node_id],
        recordIds: relationship.original_record_ids,
      }),
    )
    .map((relationship) => {
      return {
        relationship_id: relationship.relationship_id,
        relationship_type: relationship.relationship_type,
        record_ids: relationship.original_record_ids,
        scope: relationship.scope,
        score:
          relationshipTraversalScore({
            corpus,
            query,
            scope: relationship.scope,
            selectedNodeIds,
            selectedSourceIds,
            nodeIds: [relationship.from_node_id, relationship.to_node_id],
            recordIds: relationship.original_record_ids,
          }) + relationshipScopeSpecificity(relationship.scope),
      };
    });
  const raw = corpus.rawRelationships
    .filter(
      (document) => !["QUALIFIES", "BOUNDARY_CONDITION"].includes(rawRelationshipType(document)),
    )
    .filter((document) => rawOverlayEligible(corpus, routePlan, document))
    .map((document) => {
      const recordIds = rawRelationshipRecordIds(document);
      const endpointIds = rawRelationshipEndpointIds(document);
      const scope =
        document.raw_record.scope ??
        document.raw_record.description ??
        document.raw_record.relationship ??
        document.text;
      return {
        relationship_id: document.record_id,
        relationship_type: rawRelationshipType(document),
        record_ids: endpointIds,
        provenance_record_ids: recordIds.filter((recordId) => !endpointIds.includes(recordId)),
        scope,
        score:
          relationshipTraversalScore({
            corpus,
            query,
            scope: `${scope} ${document.text}`,
            selectedNodeIds,
            selectedSourceIds,
            recordIds: endpointIds,
          }) + relationshipScopeSpecificity(scope),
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

function selectContradictions(corpus, selected, query, routePlan, limit) {
  const selectedSourceIds = new Set(selected.flatMap(({ node }) => originalRecordIds(node)));
  return corpus.conflicts
    .filter((conflict) =>
      overlayReferencesEligible(corpus, routePlan, {
        nodeIds: [conflict.node_a, conflict.node_b],
        recordIds: [conflict.record_a, conflict.record_b],
      }),
    )
    .map((conflict) => {
      const nodeA = corpus.nodeByOriginalRecordId.get(conflict.record_a);
      const nodeB = corpus.nodeByOriginalRecordId.get(conflict.record_b);
      const touchesSelection =
        selectedSourceIds.has(conflict.record_a) || selectedSourceIds.has(conflict.record_b);
      const coveredProblems = new Set(
        [...(nodeA?.problem_types ?? []), ...(nodeB?.problem_types ?? [])].filter((problem) =>
          routePlan.problem_types.includes(problem),
        ),
      ).size;
      const score =
        (touchesSelection ? 40 : 0) +
        coveredProblems * 12 +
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
  evidence: 0.54,
  qualification: 0.19,
  relationship: 0.14,
  contradiction: 0.13,
};

function inferenceContextEntry(entry) {
  const redundantFields = new Set(["rank", "score"]);
  if (entry.kind === "evidence") {
    // `allowed_use` is the fail-closed inference authority derived from these
    // two fields. Keep the decision-facing authority and spend the saved
    // tokens on additional evidence and explicit limitations.
    redundantFields.add("knowledge_type");
    redundantFields.add("memory_state");
    redundantFields.add("canonical_node_id");
  }
  if (entry.kind === "qualification") redundantFields.add("relationship_type");
  if (["qualification", "relationship"].includes(entry.kind))
    redundantFields.add("provenance_record_ids");
  if (entry.kind === "contradiction") redundantFields.add("statements");

  const compact = Object.fromEntries(
    Object.entries(entry).filter(([field, value]) => {
      if (redundantFields.has(field)) return false;
      if (value == null) return false;
      if (field === "unresolved" && value === false) return false;
      if (Array.isArray(value) && value.length === 0) return false;
      return true;
    }),
  );
  return compact;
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
  const routePlan = resolveRetrievalRoutePlan({
    scenario,
    routes: corpus.routes,
  });
  const query = {
    raw: rawQuery,
    expanded: expandQuery(rawQuery, routePlan.problem_types),
  };
  const limits = config.retrieval.diagnostic_candidate_limits;
  let selected = [];
  let context = [];
  let eligibilityAudit = { route_not_applicable_count: 0, ineligible_records: [] };
  let candidateEvidenceIds = [];

  if (system.retrieval_mode === "ISOLATED_LEXICAL_INDEX") {
    const rawSelected = rankRaw(corpus.rawDocuments, rawQuery, limits.evidence);
    context = rawSelected.map(({ document, score }, index) =>
      formatRawEvidence(document, index + 1, score),
    );
  } else if (system.retrieval_mode === "V0_3_1_ROUTED") {
    const failClosed =
      routePlan.problem_types.every((problem) =>
        routePlan.blocked_problem_types.includes(problem),
      ) &&
      routePlan.fallbacks.some(({ disposition }) => /^INSUFFICIENT_EVIDENCE/iu.test(disposition));
    if (failClosed) {
      eligibilityAudit = {
        route_not_applicable_count: corpus.routedDocuments.length,
        ineligible_records: routePlan.fallbacks.map(({ problem, disposition }) => ({
          record_id: `ROUTE:${problem}`,
          reason: disposition,
        })),
      };
    } else {
      const routed = rankRouted(corpus.routedDocuments, query, routePlan, limits.evidence);
      eligibilityAudit = routed.eligibilityAudit;
      candidateEvidenceIds = routed.rankedCandidates
        .slice(0, limits.evidence)
        .flatMap(({ node }) => [node.node_id, ...originalRecordIds(node)]);
      selected = routed.evidence;
      const overlaySeeds = routed.linkSeeds;
      context = selected.map(({ node, score }, index) =>
        formatEvidence(node, index + 1, score, routePlan),
      );
      if (system.include_qualifications)
        context.push(
          ...selectQualifications(corpus, overlaySeeds, query, routePlan, limits.qualification),
        );
      if (system.include_relationships)
        context.push(
          ...selectRelationships(corpus, overlaySeeds, query, routePlan, limits.relationship),
        );
      if (system.include_contradictions)
        context.push(
          ...selectContradictions(
            corpus,
            routed.contradictionSeeds,
            query,
            routePlan,
            limits.contradiction,
          ),
        );
    }
  }

  const prepackContext = context;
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
    eligibility_audit: eligibilityAudit,
    retrieval_diagnostics: {
      candidate_evidence_ids: [...new Set(candidateEvidenceIds)],
      selected_before_budget: {
        evidence: [
          ...new Set(
            prepackContext
              .filter((entry) => entry.kind === "evidence")
              .flatMap((entry) => [entry.record_id, ...(entry.source_record_ids ?? [])]),
          ),
        ],
        qualifications: prepackContext
          .filter((entry) => entry.kind === "qualification")
          .map((entry) => entry.relationship_id),
        relationships: prepackContext
          .filter((entry) => entry.kind === "relationship")
          .map((entry) => entry.relationship_id),
        contradictions: prepackContext
          .filter((entry) => entry.kind === "contradiction")
          .map((entry) => entry.conflict_id),
      },
      overlay_provenance: prepackContext
        .filter((entry) => (entry.provenance_record_ids ?? []).length > 0)
        .map((entry) => ({
          relationship_id: entry.relationship_id,
          provenance_record_ids: entry.provenance_record_ids,
        })),
    },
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
  const roleChecks = Object.entries(specification.expected_lane_roles ?? {}).map(
    ([role, expected]) => ({
      role,
      expected,
      observed: routePlan.roles[role] ?? [],
      match: JSON.stringify(routePlan.roles[role] ?? []) === JSON.stringify(expected),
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
  expandQuery,
  semanticTerms,
  selectDiversified,
};
