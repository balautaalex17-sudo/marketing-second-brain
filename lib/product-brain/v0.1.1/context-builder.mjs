import { createHash } from "node:crypto";
import {
  PRODUCT_BRAIN_V011_CONTEXT_PARTITIONS,
  PRODUCT_BRAIN_V011_CONTEXT_PRIORITY,
  PRODUCT_BRAIN_V011_FORBIDDEN_CALLER_FIELDS,
  PRODUCT_BRAIN_V011_SCOPE_POLICY,
  PRODUCT_BRAIN_V011_TOKEN_POLICY,
  PRODUCT_BRAIN_V011_UNKNOWN_LIFECYCLE,
} from "./contract.mjs";

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const clone = (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));
const text = (value) =>
  value === null || value === undefined
    ? ""
    : typeof value === "string"
      ? value
      : JSON.stringify(value);
const idOf = (row, fallback = "") =>
  row?.record_id ??
  row?.knowledge_record_id ??
  row?.business_fact_id ??
  row?.business_hypothesis_id ??
  row?.directive_id ??
  row?.unknown_id ??
  row?.decision_id ??
  row?.conflict_id ??
  row?.professional_record_id ??
  row?.evidence_item_id ??
  row?.source_version_id ??
  row?.source_id ??
  row?.relationship_id ??
  row?.claim_id ??
  row?.id ??
  fallback;
const scopeOf = (row) => ({
  tenantId: row?.tenant_id ?? row?.tenantId ?? null,
  businessId: row?.business_id ?? row?.businessId ?? null,
});
const sameBusiness = (row, tenantId, businessId) => {
  const scope = scopeOf(row);
  return scope.tenantId === tenantId && scope.businessId === businessId;
};
const isGlobal = (row) => {
  const scope = scopeOf(row);
  return (
    (scope.tenantId === null && scope.businessId === null) ||
    String(row?.scope ?? row?.visibility ?? "").toUpperCase() === "GLOBAL"
  );
};
const stableJson = (value) => {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`)
      .join(",")}}`;
  return JSON.stringify(value);
};
const stableSort = (rows) =>
  [...rows].sort((left, right) => String(idOf(left)).localeCompare(String(idOf(right))));

export class ProductContextAuthorityError extends Error {
  constructor(message, code = "PRODUCT_CONTEXT_AUTHORITY_ERROR") {
    super(message);
    this.name = "ProductContextAuthorityError";
    this.code = code;
  }
}

export class ContextBudgetOverflowError extends ProductContextAuthorityError {
  constructor(message, details = {}) {
    super(message, "MANDATORY_CONTEXT_OVERFLOW");
    Object.assign(this, details);
  }
}

/** Token estimate used by the deterministic offline contract. */
export function estimateContextTokens(value) {
  if (value === undefined || value === null || value === "") return 0;
  return Math.max(1, Math.ceil(text(value).length / 4));
}

function deepFreeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  for (const child of Object.values(value)) deepFreeze(child);
  return Object.freeze(value);
}

function requireIso(value, field) {
  if (typeof value !== "string" || Number.isNaN(Date.parse(value)))
    throw new TypeError(`${field} must be an ISO timestamp`);
  return value;
}

function normalizedTokens(...values) {
  return [
    ...new Set(
      values.flatMap(
        (value) =>
          text(value)
            .toLowerCase()
            .match(/[a-z0-9][a-z0-9_-]{1,}/g) ?? [],
      ),
    ),
  ];
}

function rowText(row) {
  return [
    row?.key,
    row?.name,
    row?.title,
    row?.claim_key,
    row?.category,
    row?.entity_type,
    row?.entity,
    row?.subject_entity_id,
    row?.tags,
    row?.text,
    row?.summary,
    row?.question,
    row?.value,
    row?.content,
  ]
    .map(text)
    .join(" ");
}

function relevanceScore(row, tokens, taskTokens, queryTokens, problemTokens) {
  const terms = normalizedTokens(rowText(row));
  const termSet = new Set(terms);
  let score = 0;
  for (const token of queryTokens) if (termSet.has(token)) score += 10;
  for (const token of taskTokens) if (termSet.has(token)) score += 6;
  for (const token of problemTokens) if (termSet.has(token)) score += 4;
  for (const token of tokens) if (termSet.has(token)) score += 1;
  if (row?.entity_relevance === "HIGH" || row?.entity_relevance_score >= 0.8) score += 5;
  if (row?.importance === "CRITICAL") score += 5;
  if (row?.importance === "HIGH" || row?.importance_score >= 0.8) score += 3;
  if (row?.authority === "VERIFIED_LOCAL" || row?.authority === "VERIFIED_FIRST_PARTY") score += 3;
  if (row?.freshness === "CURRENT" || row?.freshness_class === "CURRENT_AT_INTAKE") score += 2;
  if (row?.stale === true || String(row?.freshness ?? "").toUpperCase() === "STALE") score -= 10;
  return score;
}

function stateOf(row, fallback) {
  return String(row?.state ?? row?.knowledge_state ?? fallback ?? "").toUpperCase();
}

function importanceRank(row) {
  const value = String(row?.importance ?? row?.priority ?? "").toUpperCase();
  return value === "CRITICAL" ? 4 : value === "HIGH" ? 3 : value === "MEDIUM" ? 2 : 1;
}

function isBlockingConflict(row) {
  return (
    row?.blocking === true ||
    ["CRITICAL", "HIGH"].includes(String(row?.severity ?? row?.importance ?? "").toUpperCase())
  );
}

function isEligibleUnknown(row, tokens, taskTokens, queryTokens, problemTokens) {
  const lifecycle = String(
    row?.status ?? row?.lifecycle_status ?? row?.unknown_status ?? "OPEN",
  ).toUpperCase();
  if (!PRODUCT_BRAIN_V011_UNKNOWN_LIFECYCLE.includes(lifecycle)) return false;
  if (!["OPEN", "IN_RESEARCH", "DEFERRED"].includes(lifecycle)) return false;
  if (
    row?.archived_at ||
    row?.archived === true ||
    row?.resolved === true ||
    row?.unresolved === false
  )
    return false;
  if (stateOf(row, "UNKNOWN") !== "UNKNOWN") return false;
  if (row?.review_status === "REJECTED" || row?.review_status === "RESOLVED") return false;
  const blocking =
    row?.blocking === true || row?.blocks_decisions === true || importanceRank(row) >= 3;
  return blocking || relevanceScore(row, tokens, taskTokens, queryTokens, problemTokens) > 0;
}

function isCurrentReviewRecord(row, nowMs) {
  const reviewStatus = String(row?.review_status ?? row?.reviewStatus ?? "").toUpperCase();
  const lifecycle = String(row?.status ?? row?.lifecycle_status ?? "").toUpperCase();
  const freshness = String(row?.freshness ?? row?.freshness_class ?? "").toUpperCase();
  if (["REJECTED", "ARCHIVED", "RESOLVED", "REVOKED"].includes(reviewStatus)) return false;
  if (["REJECTED", "ARCHIVED", "RESOLVED", "REVOKED", "STALE", "EXPIRED"].includes(lifecycle))
    return false;
  if (["STALE", "EXPIRED", "REVOKED"].includes(freshness)) return false;
  if (row?.archived === true || row?.archived_at || row?.stale === true || row?.expired === true)
    return false;
  if (row?.expires_at && Date.parse(row.expires_at) <= nowMs) return false;
  return true;
}

function isHardDirective(row) {
  const type = String(row?.directive_type ?? row?.type ?? row?.kind ?? "").toUpperCase();
  return (
    row?.blocking === true ||
    row?.hard === true ||
    String(row?.importance ?? row?.priority ?? "").toUpperCase() === "CRITICAL" ||
    ["CONSTRAINT", "PROHIBITION", "BUDGET_POLICY", "APPROVAL_POLICY"].includes(type)
  );
}

function professionalRouteMatches(row, problemType) {
  const required = (Array.isArray(problemType) ? problemType : [problemType])
    .map((value) =>
      String(value ?? "")
        .trim()
        .toUpperCase(),
    )
    .filter(Boolean);
  if (!required.length) return false;
  const applicability =
    row?.applicability && typeof row.applicability === "object" ? row.applicability : {};
  const declared =
    row?.problem_types ??
    row?.route_problem_types ??
    row?.route?.problem_types ??
    applicability.problem_types ??
    applicability.problemTypes ??
    [];
  if (!Array.isArray(declared) || declared.length === 0) return false;
  return declared.some((value) => required.includes(String(value).trim().toUpperCase()));
}

function evidenceIsUsable(evidence, tenantId, businessId) {
  if (!evidence) return false;
  const scope = scopeOf(evidence);
  const privateScope = scope.tenantId === tenantId && scope.businessId === businessId;
  const globalScope = isGlobal(evidence);
  if (!privateScope && !globalScope) return false;
  if (
    evidence.evidence_status &&
    !["REVIEWED", "QUALIFIED", "APPROVED"].includes(String(evidence.evidence_status).toUpperCase())
  )
    return false;
  if (evidence.qualified === false || evidence.rights_allowed === false || evidence.stale === true)
    return false;
  return true;
}

function productEntry(row, evidenceMap, tenantId, businessId, score, type) {
  if (!sameBusiness(row, tenantId, businessId)) return null;
  const evidenceIds = [...(row?.evidence_item_ids ?? row?.evidence_ids ?? [])].filter((id) =>
    evidenceIsUsable(evidenceMap.get(id), tenantId, businessId),
  );
  const state = stateOf(row, type === "hypothesis" ? "HYPOTHESIS" : "FACT");
  if (
    type === "fact" &&
    (!["FACT", "PREFERENCE"].includes(state) ||
      row?.review_status !== "CONFIRMED" ||
      !["VERIFIED_LOCAL", "VERIFIED_FIRST_PARTY"].includes(String(row?.authority ?? "")) ||
      evidenceIds.length === 0)
  )
    return null;
  return {
    record_id: idOf(row),
    key: row?.key ?? row?.claim_key ?? row?.name ?? null,
    state,
    value: clone(row?.value ?? row?.text ?? null),
    authority: row?.authority ?? "LOCAL_OBSERVATION",
    importance: row?.importance ?? row?.priority ?? "NORMAL",
    freshness: row?.freshness ?? row?.freshness_class ?? null,
    entity_type: row?.entity_type ?? null,
    subject_entity_id: row?.subject_entity_id ?? row?.entity_id ?? null,
    citation_evidence_ids: evidenceIds,
    relevance_score: score,
  };
}

function genericEntry(row, kind, score = 0) {
  return {
    record_id: idOf(row),
    kind,
    key: row?.key ?? row?.claim_key ?? row?.name ?? row?.question ?? null,
    state: stateOf(row, kind),
    value: clone(row?.value ?? row?.text ?? row?.question ?? null),
    importance: row?.importance ?? row?.priority ?? null,
    blocking: row?.blocking === true,
    status: row?.status ?? row?.lifecycle_status ?? null,
    scope: scopeOf(row),
    relevance_score: score,
    citation_evidence_ids: [...(row?.evidence_item_ids ?? row?.evidence_ids ?? [])],
  };
}

function canonicalProfessionalEntry(row, score, evidenceMap) {
  const evidenceIds = [...(row?.evidence_item_ids ?? row?.evidence_ids ?? [])].filter((id) =>
    evidenceIsUsable(evidenceMap.get(id), null, null),
  );
  const applicability =
    row?.applicability && typeof row.applicability === "object" ? row.applicability : {};
  return {
    record_id: idOf(row),
    kind:
      String(row?.contradiction_status ?? "").toUpperCase() === "CONTRADICTED"
        ? "PROFESSIONAL_CONTRADICTION"
        : "PROFESSIONAL_PRIOR",
    scope: "GLOBAL",
    key: row?.key ?? row?.claim_key ?? row?.name ?? null,
    state: row?.state ?? "PROFESSIONAL_PRIOR",
    value: clone(row?.value ?? row?.text ?? null),
    authority: "PROFESSIONAL_PRIOR",
    qualification_status: row?.qualification_status ?? row?.qualification_gate ?? "QUALIFIED",
    contradiction_status: row?.contradiction_status ?? "CLEAR",
    problem_types: clone(
      row?.problem_types ?? row?.route_problem_types ?? applicability.problem_types ?? [],
    ),
    lane_ids: clone(row?.lane_ids ?? applicability.lane_ids ?? []),
    route_ids: clone(row?.route_ids ?? applicability.route_ids ?? []),
    citation_evidence_ids: evidenceIds,
    relevance_score: score,
  };
}

function relationshipTypeOf(row) {
  return String(row?.relationship ?? row?.relation ?? row?.kind ?? row?.type ?? "")
    .trim()
    .toUpperCase();
}

function relationshipIdOf(row, sourceId, targetId) {
  return (
    row?.relationship_id ??
    idOf(
      row,
      `REL-${sha256(stableJson({ relationship: relationshipTypeOf(row), sourceId, targetId })).slice(0, 16)}`,
    )
  );
}

function relationshipEndpoint(row, side) {
  const candidates =
    side === "source"
      ? [
          "stored_source_record_id",
          "source_record_id",
          "from_record_id",
          "source_claim_id",
          "claim_id",
          "record_id",
        ]
      : [
          "stored_target_record_id",
          "target_record_id",
          "to_record_id",
          "related_record_id",
          "related_claim_id",
          "opposing_record_id",
          "qualifying_record_id",
          "contradicting_record_id",
          "superseded_by_record_id",
        ];
  for (const field of candidates) {
    if (row?.[field] !== undefined && row?.[field] !== null && String(row[field]).trim())
      return String(row[field]);
  }
  const nested =
    side === "source" ? row?.source_record : (row?.target_record ?? row?.related_record);
  return nested && typeof nested === "object" ? String(idOf(nested) || "") : "";
}

function boundedRelatedRecord(row) {
  const value =
    row?.related_record ?? row?.target_record ?? row?.opposing_record ?? row?.related_claim ?? null;
  if (!value || typeof value !== "object") return null;
  // A one-hop packet must not recursively carry another relationship graph.
  const cloneValue = clone(value);
  for (const key of [
    "relationships",
    "related_records",
    "professional_qualifications",
    "professional_conflicts",
    "professional_unresolved_relationships",
  ])
    delete cloneValue[key];
  return cloneValue;
}

function professionalRelationshipEntry(
  row,
  storedSource,
  storedTarget,
  selected,
  relatedRecord,
  relationship,
  evidenceMap,
  rightsMap,
) {
  const sourceId = idOf(storedSource);
  const targetId = idOf(storedTarget);
  const selectedId = idOf(selected);
  const relatedId = idOf(relatedRecord);
  const related = canonicalProfessionalEntry(relatedRecord, 0, evidenceMap);
  const relatedEvidence = (relatedRecord?.evidence_item_ids ?? relatedRecord?.evidence_ids ?? [])
    .map((id) => evidenceMap.get(id))
    .filter(Boolean)
    .map(clone);
  return {
    relationship_id: relationshipIdOf(row, sourceId, targetId),
    relationship,
    stored_source_record_id: sourceId,
    stored_target_record_id: targetId,
    selected_record_id: selectedId,
    related_record_id: relatedId,
    selected_endpoint: selectedId === targetId && selectedId !== sourceId ? "TARGET" : "SOURCE",
    source_record_id: sourceId,
    target_record_id: targetId,
    record_id: relationshipIdOf(row, sourceId, targetId),
    kind:
      relationship === "QUALIFIES"
        ? "PROFESSIONAL_QUALIFICATION"
        : relationship === "CONTRADICTS"
          ? "PROFESSIONAL_CONTRADICTION"
          : "PROFESSIONAL_SUPERSESSION",
    related_record: related,
    related_evidence: relatedEvidence,
    related_rights: clone(rightsMap.get(relatedId) ?? relatedRecord?.rights ?? null),
  };
}

function compactRelationshipReference(entry) {
  return {
    relationship_id: entry.relationship_id,
    relationship: entry.relationship,
    stored_source_record_id: entry.stored_source_record_id,
    stored_target_record_id: entry.stored_target_record_id,
    selected_record_id: entry.selected_record_id,
    related_record_id: entry.related_record_id,
    selected_endpoint: entry.selected_endpoint,
    source_record_id: entry.source_record_id,
    target_record_id: entry.target_record_id,
    record_id: entry.record_id,
    kind: entry.kind,
  };
}

function professionalEligible(row, release, rightsMap, evidenceMap, nowMs, problemType) {
  if (!isGlobal(row)) return false;
  if (!professionalRouteMatches(row, problemType)) return false;
  if (
    !release ||
    !["APPROVED", "RELEASED"].includes(
      String(release.status ?? release.release_state ?? "").toUpperCase(),
    )
  )
    return false;
  if (release.approved === false || release.rights_allowed === false) return false;
  if (
    row?.stale === true ||
    row?.expired === true ||
    (row?.expires_at && Date.parse(row.expires_at) <= nowMs)
  )
    return false;
  if (
    ["STALE", "EXPIRED", "REVOKED"].includes(
      String(row?.freshness ?? row?.status ?? "").toUpperCase(),
    )
  )
    return false;
  if (
    !["APPROVED", "QUALIFIED"].includes(
      String(row?.qualification_status ?? row?.qualification_gate ?? "").toUpperCase(),
    )
  )
    return false;
  if (String(row?.contradiction_status ?? "").toUpperCase() === "UNRESOLVED") return false;
  const rights = rightsMap.get(idOf(row)) ?? row?.rights;
  if (
    !rights ||
    (rights.runtime_use !== true &&
      rights.allow_runtime_use !== true &&
      rights.rights_allowed !== true)
  )
    return false;
  const rightsStatus = String(rights.status ?? row?.rights_status ?? "").toUpperCase();
  if (rightsStatus && !["APPROVED", "APPROVED_RUNTIME_USE", "QUALIFIED"].includes(rightsStatus))
    return false;
  const evidenceIds = row?.evidence_item_ids ?? row?.evidence_ids ?? [];
  return (
    evidenceIds.length > 0 &&
    evidenceIds.every((id) => evidenceIsUsable(evidenceMap.get(id), null, null))
  );
}

function conflictEntries(facts, existing, tenantId, businessId) {
  const result = stableSort(
    existing
      .filter((row) => sameBusiness(row, tenantId, businessId))
      .map((row) => genericEntry(row, "BUSINESS_CONFLICT")),
  );
  const byClaim = new Map();
  for (const fact of facts) {
    const key = fact?.claim_key ?? fact?.key ?? fact?.subject_entity_id ?? idOf(fact);
    const value = stableJson(fact?.value);
    const previous = byClaim.get(key);
    if (previous && previous.value !== value && previous.record_id !== idOf(fact)) {
      const conflictId = `BUSINESS-EVIDENCE-CONFLICT-${sha256(`${tenantId}:${businessId}:${key}:${previous.record_id}:${idOf(fact)}`).slice(0, 16)}`;
      if (!result.some((row) => row.record_id === conflictId))
        result.push({
          record_id: conflictId,
          kind: "BUSINESS_EVIDENCE_CONFLICT",
          conflict_type: "BUSINESS_EVIDENCE_CONFLICT",
          severity: "CRITICAL",
          blocking: true,
          key,
          value: null,
          record_ids: [previous.record_id, idOf(fact)].sort(),
          scope: { tenantId, businessId },
        });
    } else if (!previous) byClaim.set(key, { record_id: idOf(fact), value });
  }
  return stableSort(result);
}

function requestedLimit(tokenBudget) {
  if (tokenBudget === undefined || tokenBudget === null)
    return PRODUCT_BRAIN_V011_TOKEN_POLICY.default_target;
  const value = Number(tokenBudget);
  if (!Number.isFinite(value) || value <= 0) return PRODUCT_BRAIN_V011_TOKEN_POLICY.default_target;
  return Math.floor(value);
}

function trustedRequestedLimit(tokenBudget) {
  return Math.min(
    PRODUCT_BRAIN_V011_TOKEN_POLICY.maximum_target,
    Math.max(PRODUCT_BRAIN_V011_TOKEN_POLICY.minimum_target, requestedLimit(tokenBudget)),
  );
}

function addEntry(partition, entry, budget, mandatory = false) {
  const cost = estimateContextTokens(entry);
  if (budget.used + cost <= budget.limit) {
    partition.push(entry);
    budget.used += cost;
    budget.included.push(idOf(entry));
    return true;
  }
  budget.omitted.push({
    record_id: idOf(entry),
    reason: mandatory ? "MANDATORY_OVERFLOW" : "LOWER_PRIORITY_TOKEN_BUDGET",
  });
  if (mandatory) budget.mandatoryOverflow.push(idOf(entry));
  return false;
}

function incrementReason(reasonCounts, reason) {
  reasonCounts[reason] = (reasonCounts[reason] ?? 0) + 1;
}

function finalizedTokenEstimate(payload) {
  return estimateContextTokens({
    ...payload,
    estimated_tokens: 9999,
    content_hash: "0".repeat(64),
    product_context_hash: "0".repeat(64),
    context_identity_hash: "0".repeat(64),
    omission_audit_hash: "0".repeat(64),
    immutable: true,
  });
}

function finalizeBoundedContextPayload(payload, mandatoryIds) {
  const working = clone(payload);
  const auditEntries = Object.entries(working.omission_reasons).map(([record_id, reason]) => ({
    record_id,
    reason,
  }));
  const refreshOmissionAudit = () => {
    const omissions = auditEntries;
    working.omitted_record_count = omissions.length;
    working.omission_reason_counts = {};
    for (const { reason } of omissions) incrementReason(working.omission_reason_counts, reason);
    const audit = sha256(
      stableJson({
        omitted_record_ids: working.omitted_record_ids,
        omission_reasons: omissions,
        omitted_record_count: working.omitted_record_count,
      }),
    );
    working.omission_audit_hash = audit;
    working.retrieval_audit_hash = audit;
  };
  working.omitted_details_truncated = false;
  refreshOmissionAudit();

  const removablePartitions = [
    "optional",
    "professional",
    "decisions",
    "hypotheses",
    "directives",
    "unknowns",
    "conflicts",
    "facts",
  ];
  while (finalizedTokenEstimate(working) > working.max_context_tokens) {
    if (working.omitted_record_ids.length > 1) {
      const omittedId = working.omitted_record_ids.pop();
      delete working.omission_reasons[omittedId];
      working.omitted_details_truncated = true;
      continue;
    }
    let removed = null;
    for (const partitionName of removablePartitions) {
      const partition = working.partitions[partitionName];
      const index = partition.findLastIndex((entry) => !mandatoryIds.has(idOf(entry)));
      if (index < 0) continue;
      [removed] = partition.splice(index, 1);
      break;
    }
    if (!removed)
      throw new ContextBudgetOverflowError(
        "Mandatory Product context and its envelope exceed the requested token ceiling.",
        {
          limit: working.max_context_tokens,
          mandatory_overflow_ids: [...mandatoryIds],
        },
      );
    const removedId = idOf(removed);
    if (removed?.relationship_id) {
      working.professional_qualifications = working.professional_qualifications.filter(
        (entry) => entry.relationship_id !== removed.relationship_id,
      );
      working.professional_conflicts = working.professional_conflicts.filter(
        (entry) => entry.relationship_id !== removed.relationship_id,
      );
    }
    working.included_record_ids = working.included_record_ids.filter((id) => id !== removedId);
    if (!auditEntries.some((entry) => entry.record_id === removedId))
      auditEntries.push({ record_id: removedId, reason: "LOWER_PRIORITY_ENVELOPE_BUDGET" });
    working.omission_reasons[removedId] = "LOWER_PRIORITY_ENVELOPE_BUDGET";
    working.omitted_details_truncated = true;
    refreshOmissionAudit();
  }

  working.estimated_tokens = finalizedTokenEstimate(working);
  const identityPayload = {
    ...working,
    // created_at is audit metadata, not canonical knowledge state. Excluding
    // it makes replay of the same state produce the same context identity.
    created_at: null,
    content_hash: null,
    product_context_hash: null,
    context_identity_hash: null,
    immutable: true,
  };
  const contentHash = sha256(stableJson(identityPayload));
  const result = {
    ...working,
    content_hash: contentHash,
    product_context_hash: contentHash,
    context_identity_hash: contentHash,
    immutable: true,
  };
  result.estimated_tokens = estimateContextTokens(result);
  if (result.estimated_tokens > result.max_context_tokens)
    throw new ContextBudgetOverflowError(
      "Final Product context exceeded the requested token ceiling.",
      { limit: result.max_context_tokens, estimated_tokens: result.estimated_tokens },
    );
  return result;
}

function assertNoCallerAuthorityFields(input) {
  const supplied = [
    ...PRODUCT_BRAIN_V011_FORBIDDEN_CALLER_FIELDS,
    "routePlan",
    "route_plan",
    "routePlanHash",
  ].filter((field) => Object.prototype.hasOwnProperty.call(input ?? {}, field));
  if (supplied.length)
    throw new ProductContextAuthorityError(
      `Caller-supplied canonical fields are forbidden: ${supplied.join(", ")}`,
      "CALLER_AUTHORITY_FORGED",
    );
}

function composeInput(input = {}) {
  const tenantId = input.tenantId ?? input.tenant_id;
  const businessId = input.businessId ?? input.business_id;
  if (typeof tenantId !== "string" || !tenantId || typeof businessId !== "string" || !businessId)
    throw new TypeError("tenantId and businessId are required for canonical composition");
  const task = String(input.task ?? "");
  const query = String(input.query ?? "");
  const problemType = String(input.problemType ?? input.problem_type ?? "");
  const createdAt = requireIso(input.createdAt ?? input.created_at, "createdAt");
  const nowMs = Date.parse(createdAt);
  const allTokens = normalizedTokens(task, query, problemType);
  const taskTokens = normalizedTokens(task);
  const queryTokens = normalizedTokens(query);
  const problemTokens = normalizedTokens(problemType);
  const tokenBudget = requestedLimit(input.tokenBudget);
  const records = input.records ?? input.canonical ?? {};
  const evidenceItems = input.evidenceItems ?? records.evidenceItems ?? records.evidence ?? [];
  const evidenceMap = new Map(evidenceItems.map((row) => [idOf(row), row]));
  const facts = (input.facts ?? records.facts ?? records.businessFacts ?? []).filter((row) =>
    sameBusiness(row, tenantId, businessId),
  );
  const hypotheses = (
    input.hypotheses ??
    records.hypotheses ??
    records.businessHypotheses ??
    []
  ).filter(
    (row) =>
      sameBusiness(row, tenantId, businessId) &&
      stateOf(row, "HYPOTHESIS") === "HYPOTHESIS" &&
      isCurrentReviewRecord(row, nowMs),
  );
  const directives = (input.directives ?? records.directives ?? []).filter((row) =>
    sameBusiness(row, tenantId, businessId),
  );
  const unknownRows = (input.unknowns ?? records.unknowns ?? []).filter((row) =>
    sameBusiness(row, tenantId, businessId),
  );
  const decisions = (input.decisions ?? records.decisions ?? []).filter(
    (row) => sameBusiness(row, tenantId, businessId) && isCurrentReviewRecord(row, nowMs),
  );
  const existingConflicts = (input.conflicts ?? records.conflicts ?? []).filter((row) =>
    sameBusiness(row, tenantId, businessId),
  );
  const release =
    input.professional?.release ?? records.professional?.release ?? records.professionalRelease;
  const professionalRecords =
    input.professional?.records ??
    records.professional?.records ??
    (Array.isArray(records.professional) ? records.professional : null) ??
    records.professionalRecords ??
    [];
  const professionalRights =
    input.professional?.rights ?? records.professional?.rights ?? records.professionalRights ?? [];
  const professionalQualifications =
    input.professional?.qualifications ??
    records.professional?.qualifications ??
    records.professionalQualifications ??
    [];
  const professionalConflicts =
    input.professional?.conflicts ??
    records.professional?.conflicts ??
    records.professionalConflicts ??
    [];
  const professionalUnresolvedRelationships =
    input.professional?.unresolved_relationships ??
    records.professional?.unresolved_relationships ??
    records.professionalUnresolvedRelationships ??
    [];
  const rightsMap = new Map(
    (Array.isArray(professionalRights) ? professionalRights : []).map((row) => [idOf(row), row]),
  );

  const rankedFacts = stableSort(facts)
    .map((row) => ({
      row,
      score: relevanceScore(row, allTokens, taskTokens, queryTokens, problemTokens),
    }))
    .sort((a, b) => b.score - a.score || String(idOf(a.row)).localeCompare(String(idOf(b.row))));
  const rankedHypotheses = stableSort(hypotheses)
    .map((row) => ({
      row,
      score: relevanceScore(row, allTokens, taskTokens, queryTokens, problemTokens),
    }))
    .sort((a, b) => b.score - a.score || String(idOf(a.row)).localeCompare(String(idOf(b.row))));
  const rankedUnknowns = stableSort(unknownRows)
    .filter((row) => isEligibleUnknown(row, allTokens, taskTokens, queryTokens, problemTokens))
    .map((row) => ({
      row,
      score: relevanceScore(row, allTokens, taskTokens, queryTokens, problemTokens),
    }))
    .sort(
      (a, b) =>
        (a.row.blocking === true ? -1 : 0) - (b.row.blocking === true ? -1 : 0) ||
        importanceRank(b.row) - importanceRank(a.row) ||
        b.score - a.score ||
        String(idOf(a.row)).localeCompare(String(idOf(b.row))),
    );
  const authoritativeFacts = facts.filter(
    (row) =>
      productEntry(row, evidenceMap, tenantId, businessId, 0, "fact") !== null &&
      row?.stale !== true &&
      String(row?.freshness ?? "").toUpperCase() !== "STALE",
  );
  const routeProblemTypes = input.routePlan?.problem_types ?? input.problemTypes ?? problemType;
  const rankedProfessional = stableSort(professionalRecords)
    .filter((row) =>
      professionalEligible(row, release, rightsMap, evidenceMap, nowMs, routeProblemTypes),
    )
    .map((row) => ({
      row,
      score: relevanceScore(row, allTokens, taskTokens, queryTokens, problemTokens),
    }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || String(idOf(a.row)).localeCompare(String(idOf(b.row))));
  const professionalById = new Map(professionalRecords.map((row) => [idOf(row), row]));
  const eligibleProfessionalIds = new Set(rankedProfessional.map(({ row }) => idOf(row)));
  const relationRows = [
    ...professionalQualifications.map((row) => ({
      ...row,
      relationship: row?.relationship ?? "QUALIFIES",
    })),
    ...professionalConflicts.map((row) => ({
      ...row,
      relationship: row?.relationship ?? "CONTRADICTS",
    })),
    ...professionalUnresolvedRelationships,
    ...professionalRecords.flatMap((row) =>
      Array.isArray(row?.relationships)
        ? row.relationships.map((relationship) => ({
            ...relationship,
            source_record_id: idOf(row),
          }))
        : [],
    ),
  ];
  const professionalRelationEntries = [];
  const professionalUnresolvedEntries = [];
  const seenRelationshipIds = new Set();
  for (const relation of relationRows) {
    const relationship = relationshipTypeOf(relation);
    if (!["QUALIFIES", "CONTRADICTS", "SUPERSEDES"].includes(relationship)) continue;
    const sourceId = relationshipEndpoint(relation, "source");
    const targetId = relationshipEndpoint(relation, "target");
    const selectedId = [sourceId, targetId].includes(String(relation?.selected_record_id ?? ""))
      ? String(relation.selected_record_id)
      : sourceId;
    const relatedId = [sourceId, targetId].includes(String(relation?.related_record_id ?? ""))
      ? String(relation.related_record_id)
      : selectedId === targetId
        ? sourceId
        : targetId;
    const selected = professionalById.get(selectedId);
    const embeddedRelated = boundedRelatedRecord(relation);
    const related = professionalById.get(relatedId) ?? embeddedRelated;
    const storedSource =
      professionalById.get(sourceId) ?? (relatedId === sourceId ? related : null);
    const storedTarget =
      professionalById.get(targetId) ?? (relatedId === targetId ? related : null);
    const relationshipId = relationshipIdOf(relation, sourceId, targetId);
    if (seenRelationshipIds.has(relationshipId)) continue;
    seenRelationshipIds.add(relationshipId);
    const relatedEligible =
      !!related &&
      professionalEligible(related, release, rightsMap, evidenceMap, nowMs, routeProblemTypes) &&
      relatedId !== selectedId;
    if (
      storedSource &&
      storedTarget &&
      selected &&
      eligibleProfessionalIds.has(selectedId) &&
      relatedEligible
    ) {
      professionalRelationEntries.push(
        professionalRelationshipEntry(
          relation,
          storedSource,
          storedTarget,
          selected,
          related,
          relationship,
          evidenceMap,
          rightsMap,
        ),
      );
    } else {
      professionalUnresolvedEntries.push({
        relationship_id: relationshipId,
        relationship,
        stored_source_record_id: sourceId || null,
        stored_target_record_id: targetId || null,
        selected_record_id: selectedId || null,
        related_record_id: relatedId || null,
        selected_endpoint: selectedId === targetId ? "TARGET" : "SOURCE",
        source_record_id: sourceId || null,
        target_record_id: targetId || null,
        kind: "PROFESSIONAL_UNRESOLVED_RELATIONSHIP",
        reason: related ? "RELATED_RECORD_GATE_REJECTED" : "RELATED_RECORD_NOT_RETURNED",
      });
    }
  }
  const conflictRows = conflictEntries(authoritativeFacts, existingConflicts, tenantId, businessId);
  const rankedDecisions = stableSort(decisions)
    .map((row) => ({
      row,
      score: relevanceScore(row, allTokens, taskTokens, queryTokens, problemTokens),
    }))
    .sort((a, b) => b.score - a.score || String(idOf(a.row)).localeCompare(String(idOf(b.row))));
  const partitions = Object.fromEntries(
    PRODUCT_BRAIN_V011_CONTEXT_PARTITIONS.map((name) => [name, []]),
  );
  const budget = { limit: tokenBudget, used: 0, included: [], omitted: [], mandatoryOverflow: [] };
  const markOmitted = (row, reason) => {
    const recordId = idOf(row);
    if (recordId && !budget.omitted.some((entry) => entry.record_id === recordId))
      budget.omitted.push({ record_id: recordId, reason });
  };
  for (const row of facts) {
    if (!authoritativeFacts.includes(row)) markOmitted(row, "UNQUALIFIED_OR_STALE_FACT");
  }
  for (const { row, score } of rankedFacts) {
    if (
      authoritativeFacts.includes(row) &&
      score <= 3 &&
      !row?.critical &&
      String(row?.importance ?? "").toUpperCase() !== "CRITICAL"
    )
      markOmitted(row, "QUERY_MISMATCH");
  }
  for (const { row, score } of rankedHypotheses) if (score <= 3) markOmitted(row, "QUERY_MISMATCH");
  for (const { row, score } of rankedDecisions) if (score <= 0) markOmitted(row, "QUERY_MISMATCH");
  for (const row of professionalRecords)
    if (!rankedProfessional.some(({ row: eligible }) => idOf(eligible) === idOf(row)))
      markOmitted(
        row,
        professionalEligible(row, release, rightsMap, evidenceMap, nowMs, routeProblemTypes)
          ? "QUERY_MISMATCH"
          : "PROFESSIONAL_GATE_REJECTED",
      );
  for (const row of unknownRows)
    if (!rankedUnknowns.some(({ row: eligible }) => idOf(eligible) === idOf(row)))
      markOmitted(row, "UNKNOWN_LIFECYCLE_OR_RELEVANCE");
  const mandatory = [];
  const mandatoryIds = new Set();
  for (const row of stableSort(directives).filter(isHardDirective))
    mandatory.push([
      "directives",
      genericEntry(
        row,
        "DIRECTIVE",
        relevanceScore(row, allTokens, taskTokens, queryTokens, problemTokens),
      ),
      true,
    ]);
  for (const { row, score } of rankedFacts.filter(
    ({ row }) =>
      authoritativeFacts.includes(row) &&
      (row?.critical === true || String(row?.importance ?? "").toUpperCase() === "CRITICAL"),
  ))
    mandatory.push([
      "facts",
      productEntry(row, evidenceMap, tenantId, businessId, score, "fact"),
      true,
    ]);
  for (const row of conflictRows.filter(isBlockingConflict))
    mandatory.push(["conflicts", row, true]);
  for (const { row, score } of rankedUnknowns.filter(
    ({ row }) =>
      row?.blocking === true || row?.blocks_decisions === true || importanceRank(row) >= 3,
  ))
    mandatory.push(["unknowns", genericEntry(row, "BUSINESS_UNKNOWN", score), true]);
  for (const [partition, entry] of mandatory)
    if (entry) {
      mandatoryIds.add(idOf(entry));
      addEntry(partitions[partition], entry, budget, true);
    }
  if (budget.mandatoryOverflow.length)
    throw new ContextBudgetOverflowError(
      "Mandatory Product context exceeds the requested token ceiling; blockers were not omitted.",
      { limit: tokenBudget, mandatory_overflow_ids: budget.mandatoryOverflow },
    );

  // Non-blocking conflicts still outrank hypotheses, Professional priors, and
  // optional support. They may be omitted only after higher-priority records.
  for (const row of conflictRows)
    if (!partitions.conflicts.some((entry) => entry.record_id === row.record_id))
      addEntry(partitions.conflicts, row, budget);

  for (const { row, score } of rankedFacts) {
    if (partitions.facts.some((entry) => entry.record_id === idOf(row))) continue;
    const entry = productEntry(row, evidenceMap, tenantId, businessId, score, "fact");
    if (entry && authoritativeFacts.includes(row) && score > 3)
      addEntry(partitions.facts, entry, budget);
  }
  for (const { row, score } of rankedUnknowns)
    if (!partitions.unknowns.some((entry) => entry.record_id === idOf(row)))
      addEntry(partitions.unknowns, genericEntry(row, "BUSINESS_UNKNOWN", score), budget);
  for (const row of stableSort(directives).filter((entry) => !isHardDirective(entry)))
    addEntry(
      partitions.directives,
      genericEntry(
        row,
        "DIRECTIVE",
        relevanceScore(row, allTokens, taskTokens, queryTokens, problemTokens),
      ),
      budget,
    );
  for (const { row, score } of rankedHypotheses) {
    const entry = productEntry(row, evidenceMap, tenantId, businessId, score, "hypothesis");
    if (entry && score > 3) addEntry(partitions.hypotheses, entry, budget);
  }
  for (const { row, score } of rankedDecisions)
    if (score > 0) addEntry(partitions.decisions, genericEntry(row, "DECISION", score), budget);
  for (const { row, score } of rankedProfessional)
    addEntry(partitions.professional, canonicalProfessionalEntry(row, score, evidenceMap), budget);
  for (const relation of professionalRelationEntries)
    addEntry(partitions.professional, relation, budget);
  for (const row of stableSort(records.optional ?? input.optional ?? []))
    addEntry(partitions.optional, genericEntry(row, "OPTIONAL"), budget);

  const productSnapshotRows = {
    facts: stableSort(facts),
    hypotheses: stableSort(hypotheses),
    directives: stableSort(directives),
    unknowns: stableSort(unknownRows),
    decisions: stableSort(decisions),
    conflicts: stableSort(existingConflicts),
    optional: stableSort(records.optional ?? input.optional ?? []),
    evidenceItems: stableSort(evidenceItems),
  };
  const productMemorySnapshotHash = sha256(
    stableJson({ tenant_id: tenantId, business_id: businessId, ...productSnapshotRows }),
  );
  const professionalReleaseHash = sha256(stableJson(release ?? null));
  const routePlan = input.routePlan && typeof input.routePlan === "object" ? input.routePlan : null;
  const routePlanHash =
    typeof routePlan?.route_plan_hash === "string"
      ? routePlan.route_plan_hash
      : routePlan
        ? sha256(stableJson(routePlan))
        : null;

  const omittedById = Object.fromEntries(
    budget.omitted.map(({ record_id, reason }) => [record_id, reason]),
  );
  const includedRelationshipIds = new Set(
    partitions.professional
      .map((entry) => entry.relationship_id)
      .filter((value) => typeof value === "string"),
  );
  const payload = {
    context_envelope_id: `PB3.1-CTX-${sha256(stableJson({ tenantId, businessId, task, query, problemType, ids: budget.included })).slice(0, 16)}`,
    product_context_contract_version: "0.1.1-candidate.6",
    tenant_id: tenantId,
    business_id: businessId,
    task,
    query,
    problem_type: problemType || routePlan?.primary_problem_type || null,
    created_at: createdAt,
    scope_policy: clone(PRODUCT_BRAIN_V011_SCOPE_POLICY),
    retrieval_order: [...PRODUCT_BRAIN_V011_CONTEXT_PRIORITY],
    partitions,
    included_record_ids: [...budget.included],
    omitted_record_ids: Object.keys(omittedById),
    omission_reasons: omittedById,
    max_context_tokens: tokenBudget,
    route_plan_id: routePlan?.route_plan_id ?? null,
    route_plan_version: routePlan?.route_plan_version ?? null,
    route_plan_hash: routePlanHash,
    product_memory_snapshot_hash: productMemorySnapshotHash,
    professional_release_hash: professionalReleaseHash,
    professional_release_id: release?.release_id ?? null,
    professional_contract_version: release?.contract_version ?? null,
    professional_contract_hash: release?.contract_hash ?? null,
    professional_qualifications: professionalRelationEntries
      .filter(
        (entry) =>
          ["QUALIFIES", "SUPERSEDES"].includes(entry.relationship) &&
          includedRelationshipIds.has(entry.relationship_id),
      )
      .map(compactRelationshipReference)
      .slice(0, 32),
    professional_conflicts: professionalRelationEntries
      .filter(
        (entry) =>
          entry.relationship === "CONTRADICTS" &&
          includedRelationshipIds.has(entry.relationship_id),
      )
      .map(compactRelationshipReference)
      .slice(0, 32),
    professional_unresolved_relationships: professionalUnresolvedEntries.slice(0, 32),
    professional_release_gate: release
      ? String(release.status ?? release.release_state ?? "UNRELEASED").toUpperCase()
      : "UNRELEASED",
    professional_records_are_global: true,
    business_evidence_precedence: "VERIFIED_FIRST_PARTY_BUSINESS_EVIDENCE",
    consequential_actions_enabled: false,
  };
  return deepFreeze(finalizeBoundedContextPayload(payload, mandatoryIds));
}

/**
 * Internal-only pure composer. It assumes every supplied record was already
 * authorized by the caller and must never be used as an HTTP/RPC authority
 * boundary. Runtime callers must use a builder returned by
 * createTrustedProductContextBuilder.
 */
export function composeProductContextFromCanonicalRecords(input = {}) {
  return composeInput(input);
}

async function storeRead(store, names, args, fallback = []) {
  for (const name of names) {
    const candidate = store?.[name];
    if (typeof candidate === "function") return await candidate(args);
    if (candidate !== undefined) return candidate;
  }
  return fallback;
}

function actorIdOf(actor) {
  return actor?.id ?? actor?.user_id ?? actor?.userId ?? null;
}

function authenticate(actor) {
  const id = actorIdOf(actor);
  if (!id || actor?.authenticated === false)
    throw new ProductContextAuthorityError(
      "Authenticated server identity is required",
      "AUTHENTICATION_REQUIRED",
    );
  return { id: String(id) };
}

async function canonicalBusiness(store, actor, businessId) {
  const business = await storeRead(
    store,
    ["getBusiness", "businessForId"],
    { actor, businessId },
    null,
  );
  if (business && business.tenant_id && business.business_id && business.business_id === businessId)
    return business;
  const businesses = await storeRead(store, ["businesses"], {}, []);
  const found = Array.isArray(businesses)
    ? businesses.find((row) => (row.business_id ?? row.id) === businessId)
    : null;
  if (found?.tenant_id) return found;
  throw new ProductContextAuthorityError(
    "Canonical business and tenant could not be loaded",
    "BUSINESS_NOT_FOUND",
  );
}

async function assertBusinessAccess(store, actor, business) {
  const result = await storeRead(
    store,
    ["getBusinessAccess", "assertBusinessAccess", "hasBusinessAccess"],
    { actor, businessId: business.business_id ?? business.id, tenantId: business.tenant_id },
    undefined,
  );
  if (result === false || (result && result.allowed === false))
    throw new ProductContextAuthorityError(
      "Actor is not a member of the selected business",
      "BUSINESS_ACCESS_DENIED",
    );
  if (result === undefined) {
    const memberships = await storeRead(store, ["businessMemberships", "memberships"], {}, []);
    const member =
      Array.isArray(memberships) &&
      memberships.some(
        (row) =>
          String(row.user_id ?? row.actor_id ?? row.member_id) === String(actor.id) &&
          String(row.business_id) === String(business.business_id ?? business.id) &&
          row.status !== "REVOKED",
      );
    const owner = String(business.owner_id ?? business.owner_user_id ?? "") === actor.id;
    if (!member && !owner)
      throw new ProductContextAuthorityError(
        "No canonical business membership was found",
        "BUSINESS_ACCESS_DENIED",
      );
  }
}

/**
 * Binds the runtime entry points to server-owned identity and database
 * dependencies. Neither dependency can be supplied through an ordinary
 * request object.
 */
export function createTrustedProductContextBuilder({
  canonicalStore,
  resolveAuthenticatedActor,
  clock = () => new Date().toISOString(),
  routePlan = null,
} = {}) {
  if (!canonicalStore || typeof canonicalStore !== "object")
    throw new ProductContextAuthorityError(
      "A server-owned canonicalStore dependency is required",
      "CANONICAL_STORE_REQUIRED",
    );
  if (typeof resolveAuthenticatedActor !== "function")
    throw new ProductContextAuthorityError(
      "A server-owned authenticated actor resolver is required",
      "AUTHENTICATION_RESOLVER_REQUIRED",
    );
  if (typeof clock !== "function") throw new TypeError("clock must be a function");
  if (routePlan !== null && (typeof routePlan !== "object" || Array.isArray(routePlan)))
    throw new TypeError("routePlan must be a server-owned object");

  const buildProductContext = async (input = {}) => {
    assertNoCallerAuthorityFields(input);
    if (typeof input.businessId !== "string" || !input.businessId.trim())
      throw new TypeError("businessId is required");
    const actor = authenticate(await resolveAuthenticatedActor());
    const business = await canonicalBusiness(canonicalStore, actor, input.businessId);
    await assertBusinessAccess(canonicalStore, actor, business);
    const tenantId = business.tenant_id;
    const args = {
      actor,
      tenantId,
      businessId: input.businessId,
      task: input.task ?? "",
      query: input.query ?? "",
      problemType: input.problemType ?? input.problem_type ?? null,
    };
    const [
      facts,
      hypotheses,
      evidenceItems,
      directives,
      unknowns,
      decisions,
      conflicts,
      optional,
      release,
      rights,
      professional,
      professionalQualifications,
      professionalConflicts,
      professionalUnresolvedRelationships,
    ] = await Promise.all([
      storeRead(
        canonicalStore,
        ["getBusinessFacts", "getFacts", "businessFacts", "facts"],
        args,
        [],
      ),
      storeRead(
        canonicalStore,
        ["getBusinessHypotheses", "getHypotheses", "businessHypotheses", "hypotheses"],
        args,
        [],
      ),
      storeRead(
        canonicalStore,
        ["getEvidenceItems", "getEvidence", "evidenceItems", "evidence"],
        args,
        [],
      ),
      storeRead(
        canonicalStore,
        ["getBusinessDirectives", "getDirectives", "businessDirectives", "directives"],
        args,
        [],
      ),
      storeRead(
        canonicalStore,
        ["getBusinessUnknowns", "getUnknowns", "businessUnknowns", "unknowns"],
        args,
        [],
      ),
      storeRead(
        canonicalStore,
        ["getBusinessDecisions", "getDecisions", "businessDecisions", "decisions"],
        args,
        [],
      ),
      storeRead(
        canonicalStore,
        ["getBusinessConflicts", "getConflicts", "businessConflicts", "conflicts"],
        args,
        [],
      ),
      storeRead(canonicalStore, ["getOptionalProductRecords", "optional"], args, []),
      storeRead(canonicalStore, ["getProfessionalRelease", "professionalRelease"], args, null),
      storeRead(canonicalStore, ["getProfessionalRights", "professionalRights"], args, []),
      storeRead(canonicalStore, ["getProfessionalRecords", "professionalRecords"], args, []),
      storeRead(
        canonicalStore,
        ["getProfessionalQualifications", "professionalQualifications"],
        args,
        [],
      ),
      storeRead(canonicalStore, ["getProfessionalConflicts", "professionalConflicts"], args, []),
      storeRead(
        canonicalStore,
        ["getProfessionalUnresolvedRelationships", "professionalUnresolvedRelationships"],
        args,
        [],
      ),
    ]);
    return composeProductContextFromCanonicalRecords({
      tenantId,
      businessId: input.businessId,
      task: input.task,
      query: input.query,
      problemType: input.problemType ?? input.problem_type,
      problemTypes: routePlan?.problem_types,
      routePlan,
      tokenBudget: trustedRequestedLimit(input.tokenBudget),
      createdAt: requireIso(clock(), "clock result"),
      records: {
        facts,
        hypotheses,
        evidenceItems,
        directives,
        unknowns,
        decisions,
        conflicts,
        optional,
        professional: {
          release,
          rights,
          records: professional,
          qualifications: professionalQualifications,
          conflicts: professionalConflicts,
          unresolved_relationships: professionalUnresolvedRelationships,
        },
      },
    });
  };

  const buildDecisionContext = async (input = {}) =>
    buildProductContext({ ...input, task: input.task ?? input.decisionTask ?? "decision" });
  return Object.freeze({ buildProductContext, buildDecisionContext });
}
