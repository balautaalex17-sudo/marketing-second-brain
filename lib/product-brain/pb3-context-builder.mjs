import { createHash } from "node:crypto";
import {
  PRODUCT_BRAIN_V01_CONTEXT_PARTITIONS,
  PRODUCT_BRAIN_V01_MAX_CONTEXT_TOKENS,
} from "./product-brain-v0.1-contract.mjs";

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const clone = (value) => JSON.parse(JSON.stringify(value));
const idOf = (value, fallback = "") =>
  value?.knowledge_record_id ??
  value?.record_id ??
  value?.professional_record_id ??
  value?.decision_id ??
  value?.conflict_id ??
  fallback;
const sameScope = (row, tenantId, businessId) =>
  row?.tenant_id === tenantId && row?.business_id === businessId;
const stableSort = (rows) => [...rows].sort((left, right) => idOf(left).localeCompare(idOf(right)));

export function estimateContextTokens(value) {
  if (value === undefined || value === null || value === "") return 0;
  const serialized = typeof value === "string" ? value : JSON.stringify(value);
  return Math.max(1, Math.ceil(serialized.length / 4));
}

function deepFreeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  for (const child of Object.values(value)) deepFreeze(child);
  return Object.freeze(value);
}

function rightsAllowRuntime(record) {
  const rights = record?.rights ?? record?.permissions ?? {};
  if (rights.runtime_use === false || rights.allow_runtime_use === false) return false;
  if (
    record?.rights_status &&
    /REVOKED|AUTHORIZATION_REQUIRED|REFERENCE_ONLY|DENIED/i.test(String(record.rights_status))
  )
    return false;
  return (
    rights.runtime_use === true ||
    rights.allow_runtime_use === true ||
    record?.rights_status === "APPROVED_RUNTIME_USE"
  );
}

function professionalAllowed(record, release) {
  if (release?.status !== "APPROVED" || !rightsAllowRuntime(record)) return false;
  const serialized = JSON.stringify(record);
  const citations = record.evidence_item_ids ?? record.citation_evidence_ids ?? [];
  return citations.length > 0 && !/A7|REFERENCE_ONLY/i.test(serialized);
}

function productEntry(record, evidenceById) {
  const citationIds = (record.evidence_item_ids ?? []).filter((evidenceId) => {
    const evidence = evidenceById.get(evidenceId);
    return (
      evidence &&
      evidence.tenant_id === record.tenant_id &&
      evidence.business_id === record.business_id &&
      evidence.evidence_status === "REVIEWED"
    );
  });
  if (citationIds.length === 0) return null;
  return {
    knowledge_record_id: record.knowledge_record_id,
    key: record.key,
    state: record.state,
    value: clone(record.value),
    authority: record.authority,
    citation_evidence_ids: citationIds,
  };
}

function tryAdd(partition, entry, budgetState) {
  const cost = estimateContextTokens(entry);
  if (budgetState.used + cost > budgetState.limit) {
    budgetState.omitted_record_ids.push(idOf(entry));
    return false;
  }
  partition.push(entry);
  budgetState.used += cost;
  return true;
}

export function buildProductBrainContext({
  tenantId,
  businessId,
  brainRevisionId,
  knowledgeRecords = [],
  evidenceItems = [],
  professionalRecords = [],
  professionalRelease = { status: "UNRELEASED" },
  decisions = [],
  conflicts = [],
  tokenBudget = PRODUCT_BRAIN_V01_MAX_CONTEXT_TOKENS,
  createdAt,
} = {}) {
  if (
    typeof tenantId !== "string" ||
    typeof businessId !== "string" ||
    typeof brainRevisionId !== "string"
  )
    throw new TypeError("tenantId, businessId, and brainRevisionId are required");
  if (typeof createdAt !== "string" || Number.isNaN(Date.parse(createdAt)))
    throw new TypeError("createdAt must be an ISO timestamp");
  const limit = Math.min(
    PRODUCT_BRAIN_V01_MAX_CONTEXT_TOKENS,
    Number.isFinite(tokenBudget) && tokenBudget > 0
      ? Math.floor(tokenBudget)
      : PRODUCT_BRAIN_V01_MAX_CONTEXT_TOKENS,
  );
  const evidenceById = new Map(
    evidenceItems
      .filter((item) => sameScope(item, tenantId, businessId))
      .map((item) => [item.evidence_item_id, item]),
  );
  const product = stableSort(
    knowledgeRecords
      .filter(
        (record) =>
          sameScope(record, tenantId, businessId) &&
          ["FACT", "PREFERENCE"].includes(record.state) &&
          record.review_status === "CONFIRMED" &&
          record.authority === "VERIFIED_LOCAL",
      )
      .map((record) => productEntry(record, evidenceById))
      .filter(Boolean),
  );
  const unknowns = stableSort(
    knowledgeRecords.filter(
      (record) => sameScope(record, tenantId, businessId) && record.state === "UNKNOWN",
    ),
  ).map((record) => ({
    knowledge_record_id: record.knowledge_record_id,
    key: record.key,
    state: "UNKNOWN",
    value: null,
    next_collection_task: record.next_collection_task,
  }));
  const professionals = stableSort(
    professionalRecords.filter(
      (record) =>
        sameScope(record, tenantId, businessId) && professionalAllowed(record, professionalRelease),
    ),
  ).map((record) => ({
    professional_record_id: idOf(record),
    key: record.key,
    state: record.state ?? "PROFESSIONAL_PRIOR",
    value: clone(record.value ?? record.text ?? null),
    authority: "PROFESSIONAL_PRIOR",
    citation_evidence_ids: [...(record.evidence_item_ids ?? record.citation_evidence_ids ?? [])],
  }));
  const scopedDecisions = stableSort(
    decisions.filter((decision) => sameScope(decision, tenantId, businessId)).map(clone),
  );
  const scopedConflicts = stableSort(
    conflicts.filter((conflict) => sameScope(conflict, tenantId, businessId)).map(clone),
  );
  const partitions = { product: [], professional: [], decisions: [], unknowns: [], conflicts: [] };
  const budgetState = { used: 0, limit, omitted_record_ids: [] };
  for (const entry of product) tryAdd(partitions.product, entry, budgetState);
  for (const entry of professionals) tryAdd(partitions.professional, entry, budgetState);
  for (const entry of scopedDecisions) tryAdd(partitions.decisions, entry, budgetState);
  for (const entry of unknowns) tryAdd(partitions.unknowns, entry, budgetState);
  for (const entry of scopedConflicts) tryAdd(partitions.conflicts, entry, budgetState);
  const payload = {
    context_envelope_id: `PB3-CTX-${sha256(JSON.stringify({ tenantId, businessId, brainRevisionId, createdAt })).slice(0, 16)}`,
    stable_id: `PB3-CTX-${sha256(JSON.stringify({ tenantId, businessId, brainRevisionId, createdAt })).slice(0, 16)}`,
    tenant_id: tenantId,
    business_id: businessId,
    created_at: createdAt,
    brain_revision_id: brainRevisionId,
    max_context_tokens: limit,
    estimated_tokens: budgetState.used,
    retrieval_order: [...PRODUCT_BRAIN_V01_CONTEXT_PARTITIONS],
    partitions,
    omitted_record_ids: budgetState.omitted_record_ids,
    professional_release: clone(professionalRelease),
    professional_release_gate_reason:
      professionalRelease?.status === "APPROVED" ? null : "PROFESSIONAL_BRAIN_RELEASE_NOT_APPROVED",
  };
  const envelope = { ...payload, content_hash: sha256(JSON.stringify(payload)), immutable: true };
  return deepFreeze(envelope);
}
