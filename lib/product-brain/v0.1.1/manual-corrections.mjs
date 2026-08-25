import { createHash } from "node:crypto";
import { ProductContextAuthorityError } from "./context-builder.mjs";

const clone = (value) => JSON.parse(JSON.stringify(value));
const stableJson = (value) => {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`)
      .join(",")}}`;
  return JSON.stringify(value);
};
const hash = (value) => createHash("sha256").update(stableJson(value)).digest("hex");
const nonEmpty = (value) =>
  value !== null && value !== undefined && (typeof value !== "string" || value.trim() !== "");
const normalize = (value) =>
  typeof value === "string"
    ? value.trim()
    : Array.isArray(value)
      ? value.map(normalize)
      : value && typeof value === "object"
        ? Object.fromEntries(
            Object.entries(value)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([key, item]) => [key, normalize(item)]),
          )
        : (value ?? null);

function canonicalReviewer(reviewer) {
  const id = reviewer?.id ?? reviewer?.user_id ?? reviewer?.userId;
  if (!id || reviewer?.authenticated === false || reviewer?.isAuthenticated === false)
    throw new ProductContextAuthorityError(
      "Authenticated canonical reviewer is required",
      "REVIEWER_AUTHENTICATION_REQUIRED",
    );
  if (reviewer?.reviewerId !== undefined || reviewer?.reviewer_id !== undefined)
    throw new ProductContextAuthorityError(
      "Caller-supplied reviewer IDs are not accepted",
      "CALLER_REVIEWER_FORGED",
    );
  return { id: String(id), role: reviewer.role ?? "HUMAN_REVIEWER" };
}

function timestamp(value) {
  if (typeof value !== "string" || Number.isNaN(Date.parse(value)))
    throw new TypeError("reviewedAt must be an ISO timestamp");
  return value;
}

function targetRecord(bundle, decision) {
  const id = decision?.knowledge_record_id ?? decision?.record_id ?? decision?.target_record_id;
  const key = decision?.key;
  return bundle.knowledgeRecords.find(
    (record) =>
      (id &&
        [
          record.knowledge_record_id,
          record.record_id,
          record.business_fact_id,
          record.business_hypothesis_id,
          record.unknown_id,
        ].includes(id)) ||
      (key && record.key === key),
  );
}

/**
 * Append-only correction for a canonical in-memory bundle. This is an
 * internal promotion primitive; a server must derive reviewer identity from
 * the authenticated session before calling it.
 */
export function applyManualReviewCorrectionFromCanonicalRecords(
  bundle,
  { recordId, correctedValue, reviewer, reviewedAt } = {},
) {
  if (!bundle || !Array.isArray(bundle.knowledgeRecords) || !Array.isArray(bundle.evidenceItems))
    throw new TypeError("bundle must contain canonical knowledgeRecords and evidenceItems");
  const actor = canonicalReviewer(reviewer);
  const at = timestamp(reviewedAt);
  const next = clone(bundle);
  const record = next.knowledgeRecords.find((row) =>
    [
      row.knowledge_record_id,
      row.record_id,
      row.business_fact_id,
      row.business_hypothesis_id,
      row.unknown_id,
    ].includes(recordId),
  );
  if (!record) throw new TypeError(`Unknown Product record ${recordId}`);
  const canonicalRecordId =
    record.knowledge_record_id ??
    record.record_id ??
    record.business_fact_id ??
    record.business_hypothesis_id ??
    record.unknown_id;
  if (!nonEmpty(correctedValue)) throw new TypeError("correctedValue is required");
  if (record.state === "UNKNOWN" && !nonEmpty(correctedValue))
    throw new TypeError("UNKNOWN requires a non-null corrected value");
  const originalValueHash = hash(record.value);
  const correctionId = `PB1.1-USER-CORRECTION-${hash({ recordId: canonicalRecordId, originalValueHash, correctedValue: normalize(correctedValue), reviewerId: actor.id, reviewedAt: at }).slice(0, 16)}`;
  if (next.evidenceItems.some((evidence) => evidence.evidence_item_id === correctionId))
    throw new ProductContextAuthorityError(
      "Duplicate correction evidence would violate append-only provenance",
      "CORRECTION_DUPLICATE",
    );
  const evidence = {
    evidence_item_id: correctionId,
    stable_id: correctionId,
    tenant_id: record.tenant_id,
    business_id: record.business_id,
    created_at: at,
    evidence_kind: "USER_CORRECTION",
    evidence_status: "REVIEWED",
    original_value_hash: originalValueHash,
    corrected_value: normalize(correctedValue),
    reviewer_id: actor.id,
    reviewed_at: at,
    target_record_id: canonicalRecordId,
    immutable: true,
  };
  const reviewId = `PB1.1-REVIEW-${hash({ correctionId, reviewerId: actor.id, reviewedAt: at }).slice(0, 16)}`;
  const originalEvidenceIds = [...(record.evidence_item_ids ?? [])];
  next.evidenceItems.push(evidence);
  next.reviewActions = Array.isArray(next.reviewActions) ? next.reviewActions : [];
  next.reviewActions.push({
    review_action_id: reviewId,
    stable_id: reviewId,
    tenant_id: record.tenant_id,
    business_id: record.business_id,
    created_at: at,
    action_type: "CORRECT",
    decision: "CONFIRMED",
    target_id: canonicalRecordId,
    reviewer_role: actor.role,
    reviewer_id: actor.id,
    evidence_item_ids: [correctionId],
    original_evidence_item_ids: originalEvidenceIds,
  });
  record.value = normalize(correctedValue);
  record.state = record.key === "preferences.explanation_style" ? "PREFERENCE" : "FACT";
  record.authority = "VERIFIED_LOCAL";
  record.review_status = "CONFIRMED";
  record.review_action_ids = [...(record.review_action_ids ?? []), reviewId];
  record.evidence_item_ids = [...originalEvidenceIds, correctionId];
  record.next_collection_task = null;
  return next;
}

/** Apply canonical human decisions while retaining a distinct correction trail. */
export function applyManualReviewDecisionsFromCanonicalRecords(
  bundle,
  { decisions = [], reviewer, reviewedAt } = {},
) {
  let next = clone(bundle);
  const actor = canonicalReviewer(reviewer);
  const at = timestamp(reviewedAt);
  for (const decision of decisions) {
    const record = targetRecord(next, decision);
    if (!record) continue;
    const action = String(decision?.decision ?? decision?.action ?? "").toUpperCase();
    if (!["CONFIRM", "CORRECT", "REJECT", "LEAVE_UNKNOWN"].includes(action))
      throw new TypeError(`Unsupported review decision for ${record.key}`);
    if (action === "CORRECT") {
      next = applyManualReviewCorrectionFromCanonicalRecords(next, {
        recordId: record.knowledge_record_id,
        correctedValue: decision.correctedValue ?? decision.value,
        reviewer: actor,
        reviewedAt: at,
      });
      continue;
    }
    if (action === "CONFIRM" && record.state === "UNKNOWN" && !nonEmpty(decision.value))
      throw new TypeError(`Cannot CONFIRM UNKNOWN record ${record.key} without a value`);
    const reviewId = `PB1.1-REVIEW-${hash({ recordId: record.knowledge_record_id, action, reviewerId: actor.id, reviewedAt: at }).slice(0, 16)}`;
    next.reviewActions = Array.isArray(next.reviewActions) ? next.reviewActions : [];
    next.reviewActions.push({
      review_action_id: reviewId,
      stable_id: reviewId,
      tenant_id: record.tenant_id,
      business_id: record.business_id,
      created_at: at,
      action_type: action,
      decision:
        action === "REJECT" ? "REJECTED" : action === "LEAVE_UNKNOWN" ? "DEFERRED" : "CONFIRMED",
      target_id: record.knowledge_record_id,
      reviewer_role: actor.role,
      reviewer_id: actor.id,
      evidence_item_ids: [...(record.evidence_item_ids ?? [])],
    });
    record.review_action_ids = [...(record.review_action_ids ?? []), reviewId];
    if (action === "CONFIRM") {
      if (nonEmpty(decision.value)) record.value = normalize(decision.value);
      if (record.state === "UNKNOWN" && !nonEmpty(record.value))
        throw new TypeError(`Cannot confirm UNKNOWN record ${record.key} without a value`);
      record.state = record.key === "preferences.explanation_style" ? "PREFERENCE" : "FACT";
      record.authority = "VERIFIED_LOCAL";
      record.review_status = "CONFIRMED";
      record.next_collection_task = null;
    } else if (action === "REJECT") {
      record.review_status = "REJECTED";
      record.unknown_status = record.state === "UNKNOWN" ? "REJECTED" : record.unknown_status;
      record.authority = "LOCAL_OBSERVATION";
    } else if (action === "LEAVE_UNKNOWN") {
      record.state = "UNKNOWN";
      record.review_status = "PENDING_REVIEW";
      record.unknown_status = "DEFERRED";
    }
  }
  return next;
}
