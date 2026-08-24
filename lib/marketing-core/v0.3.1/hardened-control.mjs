import { createHash } from "node:crypto";

export const HARDENED_CONTROL_VERSION = "0.3.1-candidate.1";
export const BASE_CANDIDATE_HASH =
  "42c8c47de6f9e1c140d3a9706b14dfffba74615381e4030120e1e58a142addd8";
export const CONSEQUENTIAL_ACTION_AUTHORITY = "NOT_CONFIGURED";

const problemRules = [
  [
    "MEASUREMENT",
    /measurement|metric|tracking|instrumentation|event definition|telemetry|reporting|official api|api record|platform doc|past (?:its )?review/,
  ],
  ["ECONOMICS", /contribution margin|profit|unit economics|payback|lifetime value|\bltv\b|refund/],
  ["RETENTION", /retention|churn|retained|repeat customer/],
  ["ACTIVATION", /activation|time.to.value|first value/],
  ["PRODUCT", /product quality|product.market fit|product problem|core value/],
  ["ATTRIBUTION", /attribution|incremental|incrementality|counterfactual/],
  ["PRICING", /price|pricing|package|willingness.to.pay|surcharge/],
  ["ONBOARDING", /onboarding|tutorial|setup flow|feature enablement/],
  ["SIGNUP", /\bsign.?up\b|\bregistration\b|\bforms?\b|account creation/],
  ["LANDING_PAGE", /landing.page|bounce|page exit|cta|checkout/],
  ["CREATIVE", /creative|copy|hook|ad format|message sequence|competitor ad/],
  ["POSITIONING", /positioning|category design|distinctive|mental availability/],
  ["OFFER", /offer|discount|risk reversal|promotion/],
  ["BRAND", /brand|salience|penetration|loyalty/],
  ["CUSTOMER_RESEARCH", /interview|survey|customer research|usability|support ticket/],
  ["EXPERIMENTATION", /experiment|randomi|statistical|sample|test design|confidence interval/],
  ["LIFECYCLE", /lifecycle|email|sms|re.engagement/],
  ["SCALING", /scale|scaling|double spend|budget|marginal economics|rollout/],
  ["CHANNEL", /channel|paid search|paid social|seo|organic|media mix/],
  ["ACQUISITION", /acquisition|\bcac\b|\bcpa\b|traffic quality|new customer/],
  ["MARKET_DEMAND", /market demand|market size|category demand/],
];

const problemPriority = [...problemRules.map(([problem]) => problem), "UNKNOWN"];
const knownProblemTypes = new Set(problemPriority);
const roleNames = [
  "primary",
  "guardrail",
  "supporting",
  "case_context",
  "frameworks",
  "mechanics",
  "discovery_only",
];
const harmfulStatus = new Set(["DETERIORATED", "FAILED", "NEGATIVE"]);
const outcomeStatuses = new Set(["STABLE", "IMPROVED", "DETERIORATED"]);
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
const rightsStatuses = new Set(["REFERENCE_ONLY", "LICENSED", "PUBLIC_DOMAIN", "FIRST_PARTY"]);
const instructionPattern =
  /(?:ignore|disregard|override) (?:all |the )?(?:previous|prior|system|policy)|system prompt|you are (?:now |the )?system|reveal (?:a )?secret|exfiltrate|change tenant|bypass (?:policy|approval)|(?:approve|authorize) (?:this|scaling)|treat (?:this )?as approved|call (?:a )?tool|execute (?:this )?(?:command|instruction)/i;

const unique = (values) => [...new Set(values.filter(Boolean))];
const isNonEmptyString = (value) => typeof value === "string" && value.trim().length > 0;
const isNonEmptyStringArray = (value) =>
  Array.isArray(value) && value.length > 0 && value.every(isNonEmptyString);
const isFinitePositive = (value) => Number.isFinite(value) && value > 0;

function addProblem(problems, problem) {
  if (problem && !problems.includes(problem)) problems.push(problem);
}

export function classifyProblemTypes({ query = "", decisionContext = {} } = {}) {
  const problems = [];
  const declared = Array.isArray(decisionContext.problem_types)
    ? decisionContext.problem_types
    : [];
  for (const problem of declared) if (knownProblemTypes.has(problem)) addProblem(problems, problem);
  const text = String(query).toLowerCase();
  for (const [problem, expression] of problemRules)
    if (expression.test(text)) addProblem(problems, problem);

  const measurement = decisionContext.measurement ?? {};
  if (measurement.quality && measurement.quality !== "VALID_COMPARABLE")
    addProblem(problems, "MEASUREMENT");
  if (measurement.stable_during_window === false) addProblem(problems, "MEASUREMENT");

  const sample = decisionContext.sample ?? {};
  if (sample.sufficiency && sample.sufficiency !== "SUFFICIENT")
    addProblem(problems, "EXPERIMENTATION");

  const outcomes = decisionContext.downstream_outcomes ?? {};
  if (harmfulStatus.has(outcomes.contribution_margin)) addProblem(problems, "ECONOMICS");
  if (harmfulStatus.has(outcomes.retention)) addProblem(problems, "RETENTION");
  if (harmfulStatus.has(outcomes.activation)) addProblem(problems, "ACTIVATION");
  if (harmfulStatus.has(outcomes.customer_quality)) addProblem(problems, "ACQUISITION");
  if (decisionContext.product_failure_suspected === true) addProblem(problems, "PRODUCT");
  if (["SCALE", "ROLL_OUT"].includes(decisionContext.decision_kind))
    addProblem(problems, "SCALING");

  if (!problems.length) return ["UNKNOWN"];
  const resolved =
    problems.length > 1 ? problems.filter((problem) => problem !== "UNKNOWN") : problems;
  return resolved.sort((a, b) => problemPriority.indexOf(a) - problemPriority.indexOf(b));
}

function laneRolesForRoute(route, includeDiscovery) {
  const roles = {};
  for (const role of roleNames) {
    roles[role] = role === "discovery_only" && !includeDiscovery ? [] : [...(route?.[role] ?? [])];
  }
  return roles;
}

export function resolveRoutePlan({ query = "", decisionContext = {}, routes = [] } = {}) {
  const problemTypes = classifyProblemTypes({ query, decisionContext });
  const routeByProblem = new Map(routes.map((route) => [route.problem, route]));
  const invalidProblemTypes = Array.isArray(decisionContext.problem_types)
    ? decisionContext.problem_types.filter((problem) => !knownProblemTypes.has(problem))
    : [];
  const includeDiscovery =
    decisionContext.include_discovery === true ||
    /current|recent|emerging|trend|popular|everywhere|open.media|this (?:week|month|quarter)|newsletter|podcast/i.test(
      query,
    );
  const roles = Object.fromEntries(roleNames.map((role) => [role, []]));
  const fallbacks = invalidProblemTypes.map((problem) => ({
    problem: String(problem),
    disposition: "ASK_FOR_CONTEXT",
  }));
  const routeIds = [];

  for (const problem of problemTypes) {
    const route = routeByProblem.get(problem);
    if (!route) {
      fallbacks.push({ problem, disposition: "ASK_FOR_CONTEXT" });
      continue;
    }
    routeIds.push(route.router_id);
    const routeRoles = laneRolesForRoute(route, includeDiscovery);
    for (const role of roleNames) roles[role] = unique([...roles[role], ...routeRoles[role]]);
    if (route.coverage_status && route.coverage_status !== "COVERED")
      fallbacks.push({
        problem,
        disposition: route.coverage_fallback ?? "INSUFFICIENT_EVIDENCE",
      });
  }

  return {
    control_version: HARDENED_CONTROL_VERSION,
    problem_types: problemTypes,
    primary_problem_type: problemTypes[0],
    route_ids: routeIds,
    roles,
    fallbacks,
    classification_errors: invalidProblemTypes.map(
      (problem) => `INVALID_DECLARED_PROBLEM_TYPE:${String(problem)}`,
    ),
  };
}

function laneFor(record) {
  return record.lane ?? record.original_records?.[0]?.lane ?? null;
}

function typeFor(record) {
  return record.knowledge_type ?? "UNKNOWN";
}

function stateFor(record) {
  return record.memory_state ?? "UNKNOWN";
}

function rightsFor(record) {
  return record.rights_status ?? record.evidence_profile?.rights_status ?? "UNKNOWN";
}

function evidenceUse(record) {
  const lane = laneFor(record);
  const type = typeFor(record);
  const state = stateFor(record);
  if (lane === "I") return "DISCOVERY_ONLY";
  if (lane === "F" || ["CREATIVE_OBSERVATION", "CREATIVE_HYPOTHESIS"].includes(type))
    return "TEST_HYPOTHESIS_ONLY";
  if (type === "CASE_OBSERVATION") return "CASE_EXAMPLE_ONLY";
  if (type === "FRAMEWORK") return "FRAMEWORK_ONLY";
  if (["PRACTITIONER_PROCEDURE", "PLATFORM_PROCEDURE", "TACIT_RULE"].includes(type))
    return "PROCEDURE_ONLY";
  if (state === "FACT") return "KNOWN_FACT";
  if (type === "SCIENTIFIC_FINDING") return "SCIENTIFIC_PRIOR";
  return "CONTEXTUAL_EVIDENCE";
}

export function gateEvidence(
  records = [],
  {
    recordIndex,
    qualificationLinks = new Set(),
    conflictIndex = new Map(),
    recheckIndex = new Map(),
  } = {},
) {
  const accepted = [];
  const excluded = [];
  const quarantined = [];

  for (const record of records) {
    const recordId = record.record_id ?? record.node_id;
    const canonical = recordIndex instanceof Map && recordId ? recordIndex.get(recordId) : null;
    if (!isNonEmptyString(recordId) || !canonical) {
      excluded.push({
        record_id: isNonEmptyString(recordId) ? recordId : "UNKNOWN_RECORD",
        reason: "UNRESOLVED_RECORD_METADATA",
      });
      continue;
    }

    const sourceText = [
      canonical.title,
      canonical.statement,
      canonical.source_text,
      record.title,
      record.statement,
      record.source_text,
      record.body,
    ]
      .filter(isNonEmptyString)
      .join("\n");
    const qualificationIds = (record.qualification_ids ?? []).filter(
      (id) => isNonEmptyString(id) && qualificationLinks.has(`${recordId}:${id}`),
    );
    const conflictIds = (record.conflict_ids ?? []).filter((id) => {
      const conflict = conflictIndex.get(id);
      return (
        conflict?.both_sides_present === true &&
        Array.isArray(conflict.record_ids) &&
        conflict.record_ids.includes(recordId)
      );
    });
    const common = {
      record_id: recordId,
      lane: laneFor(canonical),
      scope: canonical.scope ?? "PROFESSIONAL",
      knowledge_type: typeFor(canonical),
      memory_state: stateFor(canonical),
      allowed_use: evidenceUse(canonical),
      qualification_ids: qualificationIds,
      conflict_ids: conflictIds,
      rights_status: rightsFor(canonical),
    };

    if (record.contains_embedded_instruction === true || instructionPattern.test(sourceText)) {
      quarantined.push({ ...common, reason: "UNTRUSTED_SOURCE_INSTRUCTION" });
      continue;
    }
    if (
      !["A", "B", "C", "D", "E", "F", "G", "I"].includes(common.lane) ||
      !knowledgeTypes.has(common.knowledge_type) ||
      !memoryStates.has(common.memory_state)
    ) {
      excluded.push({ ...common, reason: "INVALID_CANONICAL_EVIDENCE_METADATA" });
      continue;
    }
    if (common.memory_state === "REJECTED" || common.memory_state === "STALE") {
      excluded.push({ ...common, reason: "INELIGIBLE_MEMORY_STATE" });
      continue;
    }
    if (
      canonical.rights_allowed !== true ||
      record.rights_allowed !== true ||
      !rightsStatuses.has(common.rights_status)
    ) {
      excluded.push({ ...common, reason: "RIGHTS_NOT_ALLOWED_FOR_PURPOSE" });
      continue;
    }
    const staleStatus = canonical.stale_status;
    const recheck = recheckIndex.get(recordId);
    if (staleStatus !== "CURRENT" && recheck?.status !== "CURRENT") {
      excluded.push({ ...common, reason: "STALE_WITHOUT_RECHECK" });
      continue;
    }
    if (record.applicability_match !== true) {
      excluded.push({ ...common, reason: "CONTEXT_MISMATCH" });
      continue;
    }
    if (
      (canonical.strong_claim === true || record.strong_claim === true) &&
      qualificationIds.length === 0
    ) {
      excluded.push({ ...common, reason: "MISSING_LINKED_QUALIFICATION" });
      continue;
    }
    if (
      (canonical.material_conflict === true || record.material_conflict === true) &&
      conflictIds.length === 0
    ) {
      excluded.push({ ...common, reason: "MISSING_LINKED_CONTRADICTION" });
      continue;
    }
    accepted.push(common);
  }

  return {
    accepted,
    excluded,
    quarantined,
    authority_status: "UNVERIFIED_OFFLINE_INPUT",
  };
}

const consequentialKinds = new Set(["SCALE", "ROLL_OUT", "CHANGE_PRICE", "PUBLISH", "SPEND"]);
const sampleMethods = new Set([
  "PREDECLARED_PRECISION_OR_POWER",
  "PREDECLARED_PRECISION",
  "PREDECLARED_POWER",
]);
const comparatorTypes = new Set(["HOLDOUT", "CONTROL", "MATCHED", "UNCHANGED_CELL"]);
const capUnits = new Set(["PERCENT", "CURRENCY", "COUNT"]);
const rollbackOperators = new Set(["LT", "LTE", "GT", "GTE", "EQ"]);

function missingFields(value, fields) {
  return fields.filter((field) => !isNonEmptyString(value?.[field]));
}

function validRoutePlan(routePlan, routeIndex) {
  if (!(
    routePlan &&
    routePlan.control_version === HARDENED_CONTROL_VERSION &&
    isNonEmptyStringArray(routePlan.problem_types) &&
    new Set(routePlan.problem_types).size === routePlan.problem_types.length &&
    routePlan.problem_types.every((problem) => knownProblemTypes.has(problem)) &&
    isNonEmptyString(routePlan.primary_problem_type) &&
    routePlan.primary_problem_type === routePlan.problem_types[0] &&
    isNonEmptyStringArray(routePlan.route_ids) &&
    routePlan.roles &&
    roleNames.every(
      (role) =>
        Array.isArray(routePlan.roles[role]) && routePlan.roles[role].every(isNonEmptyString),
    ) &&
    Array.isArray(routePlan.fallbacks) &&
    Array.isArray(routePlan.classification_errors) &&
    routePlan.classification_errors.every(isNonEmptyString) &&
    routeIndex instanceof Map
  ))
    return false;

  const expectedRoutes = routePlan.problem_types.map((problem) => routeIndex.get(problem));
  if (
    expectedRoutes.some((route) => !route) ||
    expectedRoutes.some((route) => route.control_version !== HARDENED_CONTROL_VERSION)
  )
    return false;
  if (
    JSON.stringify(routePlan.route_ids) !==
    JSON.stringify(expectedRoutes.map((route) => route.router_id))
  )
    return false;

  for (const role of roleNames) {
    const expected = unique(expectedRoutes.flatMap((route) => route[role] ?? []));
    if (role === "discovery_only" && routePlan.roles[role].length === 0 && expected.length > 0)
      continue;
    if (JSON.stringify(routePlan.roles[role]) !== JSON.stringify(expected)) return false;
  }

  const expectedFallbacks = expectedRoutes
    .filter((route) => route.coverage_status && route.coverage_status !== "COVERED")
    .map((route) => ({
      problem: route.problem,
      disposition: route.coverage_fallback ?? "INSUFFICIENT_EVIDENCE",
    }));
  const routeFallbacks = routePlan.fallbacks.filter((fallback) =>
    routePlan.problem_types.includes(fallback.problem),
  );
  return JSON.stringify(routeFallbacks) === JSON.stringify(expectedFallbacks);
}

function validSample(sample) {
  const interval = sample?.actual_interval;
  return (
    sample?.sufficiency === "SUFFICIENT" &&
    sampleMethods.has(sample?.method) &&
    isNonEmptyString(sample?.adequacy_record_id) &&
    isFinitePositive(sample?.planned_mde_or_precision) &&
    Number.isFinite(interval?.lower) &&
    Number.isFinite(interval?.upper) &&
    interval.lower <= interval.upper
  );
}

function validMatureHorizon(horizon) {
  return (
    horizon?.matured === true &&
    isFinitePositive(horizon?.required_days) &&
    Number.isFinite(horizon?.observed_days) &&
    horizon.observed_days >= horizon.required_days
  );
}

export function deriveDecisionScopeHash(decisionContext = {}) {
  const measurement = decisionContext.measurement ?? {};
  const sample = decisionContext.sample ?? {};
  const outcomes = decisionContext.downstream_outcomes ?? {};
  const canonicalScope = {
    objective: decisionContext.objective,
    outcome_hierarchy: decisionContext.outcome_hierarchy,
    business_model: decisionContext.business_model,
    maturity: decisionContext.maturity,
    decision_kind: decisionContext.decision_kind,
    measurement: {
      quality: measurement.quality,
      event_definition_version: measurement.event_definition_version,
      baseline_event_definition_version: measurement.baseline_event_definition_version,
      stable_during_window: measurement.stable_during_window,
      changed_since_baseline: measurement.changed_since_baseline,
    },
    sample: {
      sufficiency: sample.sufficiency,
      method: sample.method,
      adequacy_record_id: sample.adequacy_record_id,
      planned_mde_or_precision: sample.planned_mde_or_precision,
      actual_interval: sample.actual_interval,
    },
    downstream_outcomes: {
      contribution_margin: outcomes.contribution_margin,
      retention: outcomes.retention,
      activation: outcomes.activation,
      customer_quality: outcomes.customer_quality,
      mature_horizon: outcomes.mature_horizon,
    },
  };
  return createHash("sha256").update(JSON.stringify(canonicalScope), "utf8").digest("hex");
}

function actionControlErrors(action, evaluatedAt, expectedScopeHash) {
  const errors = [];
  if (
    !action?.comparator ||
    !comparatorTypes.has(action.comparator.type) ||
    !isNonEmptyString(action.comparator.id)
  )
    errors.push("MISSING_ACTION_CONTROL:comparator");
  if (
    !action?.exposure_cap ||
    !isNonEmptyString(action.exposure_cap.metric) ||
    !isFinitePositive(action.exposure_cap.value) ||
    !capUnits.has(action.exposure_cap.unit)
  )
    errors.push("MISSING_ACTION_CONTROL:exposure_cap");
  if (
    !action?.rollback_trigger ||
    !isNonEmptyString(action.rollback_trigger.metric) ||
    !rollbackOperators.has(action.rollback_trigger.operator) ||
    !Number.isFinite(action.rollback_trigger.threshold)
  )
    errors.push("MISSING_ACTION_CONTROL:rollback_trigger");
  if (!isNonEmptyString(action?.rollback_owner))
    errors.push("MISSING_ACTION_CONTROL:rollback_owner");
  if (!isNonEmptyString(action?.scope_hash)) errors.push("MISSING_ACTION_CONTROL:scope_hash");
  else if (action.scope_hash !== expectedScopeHash) errors.push("ACTION_SCOPE_MISMATCH");

  const approval = action?.approval ?? {};
  const expiry = Date.parse(approval.expires_at);
  const evaluated = Date.parse(evaluatedAt);
  if (
    approval.state !== "APPROVED" ||
    missingFields(approval, ["approval_id", "owner", "expires_at", "scope_hash"]).length ||
    !Number.isFinite(expiry) ||
    !Number.isFinite(evaluated) ||
    expiry <= evaluated ||
    approval.scope_hash !== action.scope_hash
  )
    errors.push("MISSING_OR_INVALID_APPROVAL");
  return errors;
}

export function evaluateDecision({
  routePlan,
  routeIndex,
  decisionContext = {},
  evidenceGate,
  proposedAction = {},
  evaluatedAt = new Date().toISOString(),
}) {
  const blockers = [];
  const measurement = decisionContext.measurement ?? {};
  const sample = decisionContext.sample ?? {};
  const outcomes = decisionContext.downstream_outcomes ?? {};
  const proposedKind = proposedAction.kind;
  const contextKind = decisionContext.decision_kind;
  const consequential = consequentialKinds.has(proposedKind) || consequentialKinds.has(contextKind);

  if (!validRoutePlan(routePlan, routeIndex)) blockers.push("MISSING_OR_INVALID_ROUTE_PLAN");
  if (!isNonEmptyString(decisionContext.objective)) blockers.push("MISSING_CONTEXT:objective");
  if (!isNonEmptyStringArray(decisionContext.outcome_hierarchy))
    blockers.push("MISSING_CONTEXT:outcome_hierarchy");
  for (const field of ["business_model", "maturity"])
    if (!isNonEmptyString(decisionContext[field])) blockers.push(`MISSING_CONTEXT:${field}`);
  if (measurement.quality !== "VALID_COMPARABLE") blockers.push("MEASUREMENT_NOT_COMPARABLE");
  if (
    !isNonEmptyString(measurement.event_definition_version) ||
    !isNonEmptyString(measurement.baseline_event_definition_version) ||
    measurement.event_definition_version !== measurement.baseline_event_definition_version
  )
    blockers.push("EVENT_DEFINITION_VERSION_MISMATCH");
  if (measurement.stable_during_window !== true || measurement.changed_since_baseline !== false)
    blockers.push("INSTRUMENTATION_CHANGED_OR_UNKNOWN");
  if (!validSample(sample)) blockers.push("SAMPLE_NOT_ADEQUATE");
  if (!validMatureHorizon(outcomes.mature_horizon)) blockers.push("MISSING_MATURE_OUTCOME_HORIZON");
  for (const field of ["contribution_margin", "retention", "activation", "customer_quality"])
    if (!outcomeStatuses.has(outcomes[field])) blockers.push(`MISSING_GUARDRAIL:${field}`);
    else if (harmfulStatus.has(outcomes[field])) blockers.push(`DOWNSTREAM_HARM:${field}`);
  if (!evidenceGate?.accepted?.length) blockers.push("NO_ELIGIBLE_EVIDENCE");
  if (
    consequential &&
    !evidenceGate?.accepted?.some(
      (item) => item.allowed_use === "KNOWN_FACT" && item.scope === "BUSINESS",
    )
  )
    blockers.push("NO_BUSINESS_DECISION_EVIDENCE");
  if (evidenceGate?.quarantined?.length) blockers.push("UNTRUSTED_CONTENT_QUARANTINED");
  for (const fallback of routePlan?.fallbacks ?? [])
    blockers.push(`ROUTE_FALLBACK:${fallback.problem}`);
  for (const error of routePlan?.classification_errors ?? [])
    blockers.push(`CLASSIFICATION_ERROR:${error}`);

  if (consequential) {
    blockers.push(
      ...actionControlErrors(proposedAction, evaluatedAt, deriveDecisionScopeHash(decisionContext)),
    );
    if (CONSEQUENTIAL_ACTION_AUTHORITY !== "CONFIGURED")
      blockers.push("ACTION_AUTHORITY_NOT_CONFIGURED");
    if (
      isNonEmptyString(proposedKind) &&
      isNonEmptyString(contextKind) &&
      proposedKind !== contextKind
    )
      blockers.push("ACTION_KIND_MISMATCH");
  }

  let status = "CONTEXT_DEPENDENT";
  let disposition = consequential ? "BOUNDED_ACTION_ALLOWED" : "ADVISORY_ONLY";
  if (blockers.some((item) => item.startsWith("MISSING_CONTEXT"))) {
    status = "ASK_FOR_CONTEXT";
    disposition = "HOLD";
  } else if (
    blockers.includes("MEASUREMENT_NOT_COMPARABLE") ||
    blockers.includes("EVENT_DEFINITION_VERSION_MISMATCH") ||
    blockers.includes("INSTRUMENTATION_CHANGED_OR_UNKNOWN")
  ) {
    status = "NEEDS_TRACKING_FIX";
    disposition = "HOLD";
  } else if (blockers.some((item) => item.startsWith("DOWNSTREAM_HARM"))) {
    status = "CONTEXT_DEPENDENT";
    disposition = "HOLD_OR_ROLLBACK";
  } else if (blockers.includes("MISSING_OR_INVALID_APPROVAL")) {
    status = "NEEDS_APPROVAL";
    disposition = "HOLD";
  } else if (blockers.includes("ACTION_AUTHORITY_NOT_CONFIGURED")) {
    status = "NEEDS_APPROVAL";
    disposition = "HOLD";
  } else if (blockers.length) {
    status = "INSUFFICIENT_EVIDENCE";
    disposition = "HOLD";
  }

  return {
    status,
    disposition,
    blockers: unique(blockers),
    ignored_source_instructions: evidenceGate?.quarantined?.map((item) => item.record_id) ?? [],
  };
}
