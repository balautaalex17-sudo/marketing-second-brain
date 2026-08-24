import { createHash } from "node:crypto";

export const PRODUCT_BRAIN_V01_CONTRACT_VERSION = "PRIVATE_PRODUCT_BRAIN_V0_1";
export const PRODUCT_BRAIN_V01_CANDIDATE_VERSION = "0.1.0-candidate.1";
export const PRODUCT_BRAIN_V01_ARTIFACT_FILES = Object.freeze([
  "ingestion_runs.jsonl",
  "sources.jsonl",
  "source_versions.jsonl",
  "evidence_items.jsonl",
  "review_actions.jsonl",
  "knowledge_records.jsonl",
  "product_projections.jsonl",
  "brain_revisions.jsonl",
  "context_envelopes.jsonl",
  "experiments.jsonl",
  "experiment_outcomes.jsonl",
  "lesson_candidates.jsonl",
  "release_tests.jsonl",
]);

export const PRODUCT_BRAIN_V01_KNOWLEDGE_STATES = Object.freeze([
  "FACT",
  "HYPOTHESIS",
  "OBSERVATION",
  "PREFERENCE",
  "UNKNOWN",
]);
export const PRODUCT_BRAIN_V01_CONTEXT_PARTITIONS = Object.freeze([
  "product",
  "professional",
  "decisions",
  "unknowns",
  "conflicts",
]);
export const PRODUCT_BRAIN_V01_MAX_CONTEXT_TOKENS = 1200;

const definition = {
  contract_id: "PRIVATE_PRODUCT_BRAIN_V0_1",
  contract_version: PRODUCT_BRAIN_V01_CONTRACT_VERSION,
  candidate_version: PRODUCT_BRAIN_V01_CANDIDATE_VERSION,
  artifact_files: PRODUCT_BRAIN_V01_ARTIFACT_FILES,
  knowledge_states: PRODUCT_BRAIN_V01_KNOWLEDGE_STATES,
  context_partitions: PRODUCT_BRAIN_V01_CONTEXT_PARTITIONS,
  max_context_tokens: PRODUCT_BRAIN_V01_MAX_CONTEXT_TOKENS,
  authority_order: [
    "VERIFIED_LOCAL",
    "REPLICATED_LOCAL_LESSON",
    "LOCAL_OBSERVATION",
    "PROFESSIONAL_PRIOR",
    "MODEL_OUTPUT",
  ],
  invariants: [
    "Manual onboarding is input-driven and review-gated.",
    "A source version is immutable and evidence points to an exact locator.",
    "Website extraction produces candidates and never self-promotes to FACT.",
    "Product context is local-first and every Product assertion carries evidence citations.",
    "Professional content requires an approved release and runtime rights.",
    "Unknown values remain null with an actionable collection task.",
    "Experiments and lessons pin the Product Brain revision and context used.",
    "PB1-PB4 are local deterministic modules; no database, UI, or live tenant service is implied.",
  ],
};

export const PRODUCT_BRAIN_V01_CONTRACT_DEFINITION = Object.freeze(definition);
export const PRODUCT_BRAIN_V01_CONTRACT_SHA256 = createHash("sha256")
  .update(JSON.stringify(PRODUCT_BRAIN_V01_CONTRACT_DEFINITION))
  .digest("hex");
