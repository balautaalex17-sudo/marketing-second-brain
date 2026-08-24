import { createHash } from "node:crypto";

const ANSWER_KEYS = Object.freeze([
  "product_name",
  "objective",
  "audience",
  "offer",
  "pricing",
  "primary_success_event",
]);
const FIXED_REVIEW_STATUS = "PENDING_REVIEW";
const hash = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const clone = (value) => JSON.parse(JSON.stringify(value));
const nonEmpty = (value) => {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object") return Object.keys(value).length > 0;
  return true;
};
const normalise = (value) => {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) return value.map(normalise);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, normalise(item)]),
    );
  return value ?? null;
};
const assertScope = (tenantId, businessId) => {
  if (
    typeof tenantId !== "string" ||
    !tenantId.trim() ||
    typeof businessId !== "string" ||
    !businessId.trim()
  ) {
    throw new TypeError("tenantId and businessId are required");
  }
};
const fieldLocator = (tenantId, businessId, runId, key) =>
  `manual_intake://${tenantId}/${businessId}/${runId}/${key}`;

function candidateRows({ tenantId, businessId, answers, createdAt, runId, sourceVersionId }) {
  const fields = ANSWER_KEYS.map((key) => [key, normalise(answers?.[key])]);
  const preferenceValue = normalise(answers?.preferences?.explanation_style);
  const values = [...fields, ["preferences.explanation_style", preferenceValue]];
  return values.map(([key, value], index) => {
    const knowledgeRecordId = `PB1-KR-${String(index + 1).padStart(3, "0")}-${hash({ tenantId, businessId, key }).slice(0, 10)}`;
    const evidenceItemId = `PB1-EVD-${String(index + 1).padStart(3, "0")}-${hash({ sourceVersionId, key }).slice(0, 10)}`;
    const missing = !nonEmpty(value);
    const state =
      key === "preferences.explanation_style" && !missing
        ? "PREFERENCE"
        : missing
          ? "UNKNOWN"
          : "HYPOTHESIS";
    const evidence = {
      evidence_item_id: evidenceItemId,
      stable_id: evidenceItemId,
      tenant_id: tenantId,
      business_id: businessId,
      created_at: createdAt,
      source_version_id: sourceVersionId,
      exact_locator: fieldLocator(tenantId, businessId, runId, key),
      evidence_kind: "MANUAL_FIELD_RESPONSE",
      evidence_status: "CANDIDATE",
      confidence: missing ? 0 : 0.8,
      summary: missing
        ? "No value was supplied for this field."
        : "A manual response was normalized into a reviewable candidate.",
      rights_status: "TENANT_PROVIDED",
      immutable: true,
    };
    const record = {
      knowledge_record_id: knowledgeRecordId,
      stable_id: knowledgeRecordId,
      tenant_id: tenantId,
      business_id: businessId,
      created_at: createdAt,
      key,
      state,
      value: missing ? null : value,
      authority: "LOCAL_OBSERVATION",
      source_version_ids: [sourceVersionId],
      evidence_item_ids: [evidenceItemId],
      review_action_ids: [],
      review_status: FIXED_REVIEW_STATUS,
      next_collection_task: missing ? `Collect a concrete value for ${key}.` : null,
      immutable: true,
    };
    return { record, evidence };
  });
}

export function createManualOnboardingBundle({
  tenantId,
  businessId,
  answers = {},
  createdAt,
} = {}) {
  assertScope(tenantId, businessId);
  if (typeof createdAt !== "string" || Number.isNaN(Date.parse(createdAt)))
    throw new TypeError("createdAt must be an ISO timestamp");
  const normalizedAnswers = Object.fromEntries(
    ANSWER_KEYS.map((key) => [key, normalise(answers?.[key])]),
  );
  normalizedAnswers.preferences = {
    explanation_style: normalise(answers?.preferences?.explanation_style),
  };
  const inputHash = hash({ tenantId, businessId, answers: normalizedAnswers, createdAt });
  const runId = `PB1-ING-MANUAL-${inputHash.slice(0, 12)}`;
  const sourceId = `PB1-SRC-MANUAL-${inputHash.slice(12, 24)}`;
  const sourceVersionId = `PB1-SV-MANUAL-${inputHash.slice(24, 36)}`;
  const rows = candidateRows({
    tenantId,
    businessId,
    answers: normalizedAnswers,
    createdAt,
    runId,
    sourceVersionId,
  });
  const sourceVersionPayload = {
    source_id: sourceId,
    run_id: runId,
    normalized_answers: normalizedAnswers,
    created_at: createdAt,
  };
  const sourceVersion = {
    source_version_id: sourceVersionId,
    stable_id: sourceVersionId,
    tenant_id: tenantId,
    business_id: businessId,
    created_at: createdAt,
    source_id: sourceId,
    captured_at: createdAt,
    capture_status: "CAPTURED_MANUAL_SUMMARY",
    content_hash: hash(sourceVersionPayload),
    retention_policy: "METADATA_AND_NORMALIZED_SUMMARY_ONLY",
    freshness_class: "CURRENT_AT_INTAKE",
    review_due_at: null,
    body_stored: false,
    immutable: true,
    rights_status: "TENANT_PROVIDED",
  };
  const source = {
    source_id: sourceId,
    stable_id: sourceId,
    tenant_id: tenantId,
    business_id: businessId,
    created_at: createdAt,
    source_kind: "USER_PROVIDED",
    canonical_locator: `internal://${tenantId}/${businessId}/manual-intake/${runId}`,
    source_version_ids: [sourceVersionId],
    rights_status: "TENANT_PROVIDED",
    immutable: true,
  };
  const ingestionRun = {
    ingestion_run_id: runId,
    stable_id: runId,
    tenant_id: tenantId,
    business_id: businessId,
    created_at: createdAt,
    run_type: "MANUAL_INTAKE",
    status: "COMPLETED",
    authorization_status: "AUTHORIZED",
    source_ids: [sourceId],
    candidate_knowledge_record_ids: rows.map(({ record }) => record.knowledge_record_id),
    raw_answer_body_stored: false,
  };
  return {
    tenant_id: tenantId,
    business_id: businessId,
    created_at: createdAt,
    input_hash: inputHash,
    ingestionRuns: [ingestionRun],
    sources: [source],
    sourceVersions: [sourceVersion],
    evidenceItems: rows.map(({ evidence }) => evidence),
    reviewActions: [],
    knowledgeRecords: rows.map(({ record }) => record),
  };
}

export function applyManualReviewDecisions(
  bundle,
  { decisions = [], reviewerId, reviewedAt } = {},
) {
  if (!bundle || !Array.isArray(bundle.knowledgeRecords))
    throw new TypeError("bundle must be a manual onboarding bundle");
  if (typeof reviewerId !== "string" || !reviewerId.trim())
    throw new TypeError("reviewerId is required");
  if (typeof reviewedAt !== "string" || Number.isNaN(Date.parse(reviewedAt)))
    throw new TypeError("reviewedAt must be an ISO timestamp");
  const next = clone(bundle);
  const byId = new Map(next.knowledgeRecords.map((record) => [record.knowledge_record_id, record]));
  const byKey = new Map(next.knowledgeRecords.map((record) => [record.key, record]));
  for (const decision of decisions) {
    const record =
      byId.get(decision?.knowledge_record_id ?? decision?.record_id) ?? byKey.get(decision?.key);
    if (!record) continue;
    const actionType = String(decision?.decision ?? decision?.action ?? "").toUpperCase();
    if (!new Set(["CONFIRM", "REJECT"]).has(actionType))
      throw new TypeError(`Unsupported review decision for ${record.key}`);
    if (actionType === "CONFIRM" && record.state === "UNKNOWN" && !nonEmpty(decision?.value)) {
      throw new TypeError(`Cannot CONFIRM UNKNOWN record ${record.key} without a value`);
    }
    const actionId = `PB1-REV-${hash({ record: record.knowledge_record_id, actionType, reviewerId, reviewedAt, value: decision?.value ?? null }).slice(0, 16)}`;
    const evidenceIds = [...(record.evidence_item_ids ?? [])];
    const evidenceById = new Map(
      next.evidenceItems.map((evidence) => [evidence.evidence_item_id, evidence]),
    );
    for (const evidenceId of evidenceIds) {
      const evidence = evidenceById.get(evidenceId);
      if (evidence) evidence.evidence_status = actionType === "CONFIRM" ? "REVIEWED" : "REJECTED";
    }
    next.reviewActions.push({
      review_action_id: actionId,
      stable_id: actionId,
      tenant_id: next.tenant_id,
      business_id: next.business_id,
      created_at: reviewedAt,
      action_type: actionType,
      decision: actionType === "CONFIRM" ? "CONFIRMED" : "REJECTED",
      target_id: record.knowledge_record_id,
      reviewer_role: "HUMAN_REVIEWER",
      reviewer_id: reviewerId,
      evidence_item_ids: evidenceIds,
    });
    record.review_action_ids = [...(record.review_action_ids ?? []), actionId];
    if (actionType === "CONFIRM") {
      if (nonEmpty(decision?.value)) record.value = normalise(decision.value);
      if (record.state !== "UNKNOWN" || nonEmpty(record.value))
        record.state = record.key === "preferences.explanation_style" ? "PREFERENCE" : "FACT";
      record.authority = "VERIFIED_LOCAL";
      record.review_status = "CONFIRMED";
      record.next_collection_task = null;
    } else {
      record.review_status = "REJECTED";
      record.authority = "LOCAL_OBSERVATION";
    }
  }
  next.reviewActions.sort((a, b) => a.review_action_id.localeCompare(b.review_action_id));
  return next;
}
