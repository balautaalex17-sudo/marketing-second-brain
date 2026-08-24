import { createHash } from "node:crypto";

/** PB0 is a file-backed contract, not a database or a live tenant service. */
export const PB0_CONTRACT_VERSION = "PB0_PRODUCT_BRAIN_V1";
export const PB0_CANDIDATE_VERSION = "0.1.0-candidate.1";

export const PB0_ARTIFACT_FILES = Object.freeze([
  "ingestion_runs.jsonl",
  "sources.jsonl",
  "source_versions.jsonl",
  "evidence_items.jsonl",
  "review_actions.jsonl",
  "knowledge_records.jsonl",
  "product_projections.jsonl",
  "brain_revisions.jsonl",
  "context_envelopes.jsonl",
  "retrieval_tests.jsonl",
]);

export const PB0_KNOWLEDGE_STATES = Object.freeze([
  "FACT",
  "HYPOTHESIS",
  "OBSERVATION",
  "PREFERENCE",
  "UNKNOWN",
]);

export const PB0_AUTHORITY_ORDER = Object.freeze([
  "VERIFIED_LOCAL",
  "REPLICATED_LOCAL_LESSON",
  "LOCAL_OBSERVATION",
  "PROFESSIONAL_PRIOR",
  "MODEL_OUTPUT",
]);

export const PB0_CONTEXT_PARTITIONS = Object.freeze([
  "product",
  "professional",
  "decisions",
  "unknowns",
  "conflicts",
]);

// A small budget keeps the context envelope usable by the existing runtime.
export const PB0_MAX_CONTEXT_TOKENS = 1200;

const contractDefinition = {
  contract_id: "PRIVATE_PRODUCT_BRAIN_PB0",
  contract_version: PB0_CONTRACT_VERSION,
  candidate_version: PB0_CANDIDATE_VERSION,
  storage: "DETERMINISTIC_FILE_BACKED_JSONL",
  artifact_files: PB0_ARTIFACT_FILES,
  knowledge_states: PB0_KNOWLEDGE_STATES,
  authority_order: PB0_AUTHORITY_ORDER,
  context_partitions: PB0_CONTEXT_PARTITIONS,
  max_context_tokens: PB0_MAX_CONTEXT_TOKENS,
  rules: [
    "Every linked record carries tenant_id and business_id.",
    "A source version and evidence item are immutable once written.",
    "Website and model output are candidates and never promote themselves to FACT.",
    "A current product projection is a read view and is not an authority source.",
    "A brain revision pins source versions, evidence, knowledge records, and projection content.",
    "Product context is retrieved before Professional context; unreleased Professional context is empty.",
    "Unknown values remain explicit and may include a next collection task.",
    "No source body, embedding, fine-tuning payload, crawler, or database schema is part of PB0.",
  ],
  required_record_fields: ["stable_id", "tenant_id", "business_id", "created_at"],
};

export const PB0_CONTRACT_DEFINITION = Object.freeze(contractDefinition);
export const PB0_CONTRACT_SHA256 = createHash("sha256")
  .update(JSON.stringify(PB0_CONTRACT_DEFINITION))
  .digest("hex");
