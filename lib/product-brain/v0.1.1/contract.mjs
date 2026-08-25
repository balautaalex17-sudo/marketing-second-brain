import { createHash } from "node:crypto";

/**
 * PRIVATE_PRODUCT_BRAIN_V0_1_1_CANDIDATE is an immutable contract candidate.
 * It tightens the v0.1 offline contracts without changing their historical
 * files. PostgreSQL is the production authority; this module is policy and
 * deterministic test material only.
 */
export const PRODUCT_BRAIN_V011_CONTRACT_ID = "PRIVATE_PRODUCT_BRAIN_V0_1_1_CANDIDATE";
export const PRODUCT_BRAIN_V011_CONTRACT_VERSION = "0.1.1-candidate.2";
export const PROFESSIONAL_BRAIN_AUDIT_BASELINE = "6848778cecc5365dd9d17b019e9c05d82f902f0f";

export const PRODUCT_BRAIN_V011_UNKNOWN_LIFECYCLE = Object.freeze([
  "OPEN",
  "IN_RESEARCH",
  "RESOLVED",
  "DEFERRED",
  "REJECTED",
]);

export const PRODUCT_BRAIN_V011_CONTEXT_PRIORITY = Object.freeze([
  "hard_directives",
  "critical_facts",
  "blocking_conflicts",
  "blocking_high_unknowns",
  "nonblocking_conflicts",
  "query_facts",
  "relevant_unknowns",
  "soft_directives",
  "hypotheses",
  "decisions",
  "professional",
  "optional",
]);

export const PRODUCT_BRAIN_V011_CONTEXT_PARTITIONS = Object.freeze([
  "directives",
  "facts",
  "conflicts",
  "unknowns",
  "hypotheses",
  "decisions",
  "professional",
  "optional",
]);

export const PRODUCT_BRAIN_V011_AUTHORITY_POLICY = Object.freeze({
  canonical_source: "POSTGRESQL_AND_AUTHENTICATED_SERVER_STATE",
  caller_authority_fields: "REJECTED",
  verified_business_precedence: "VERIFIED_FIRST_PARTY_BUSINESS_EVIDENCE",
  professional_role: "QUALIFY_QUESTION_SUGGEST_TEST_NEVER_OVERWRITE",
  professional_route_tags: "REQUIRED_AND_SERVER_MATCHED",
  claim_specific: true,
  external_text: "UNTRUSTED_STAGING_ONLY",
});

export const PRODUCT_BRAIN_V011_SCOPE_POLICY = Object.freeze({
  private: "BUSINESS",
  professional: "GLOBAL",
  global_tenant_id: null,
  global_business_id: null,
  selected_business_is_not_entitlement: true,
});

export const PRODUCT_BRAIN_V011_TOKEN_POLICY = Object.freeze({
  default_target: 1800,
  minimum_target: 1000,
  maximum_target: 2500,
  mandatory_overflow: "FAIL_CLOSED",
  omission_audit: true,
  full_serialized_envelope_bounded: true,
  omission_detail_policy: "BOUNDED_COUNTS_REASONS_AND_HASH",
});

export const PRODUCT_BRAIN_V011_TEST_FILES = Object.freeze([
  "tests/unit/product-brain-pb0.test.mjs",
  "tests/unit/product-brain-v0.1.test.mjs",
  "tests/unit/product-brain-v0.1.1.test.mjs",
  "tests/unit/product-brain-v0.1.1-website.test.mjs",
  "tests/unit/product-brain-authority-policy.test.ts",
  "tests/unit/product-brain-confirmation-queue.test.ts",
  "tests/integration/product-brain-persistence-contracts.test.ts",
  "supabase/tests/002_memory_foundation_rls.test.sql",
  "supabase/tests/004_product_brain_persistence_rls.test.sql",
]);

export const PRODUCT_BRAIN_V011_PB4_BOUNDARY = Object.freeze([
  "EXPERIMENT_PINS_BRAIN_REVISION",
  "EXPERIMENT_PINS_CONTEXT",
  "EXPERIMENT_PINS_METRIC_DEFINITION",
  "NON_RANDOMIZED_IS_NOT_CAUSAL",
  "SIMULATED_IS_NOT_CAUSAL",
  "LESSON_REMAINS_OBSERVATION_REVIEW_GATED",
]);

const definition = {
  contract_id: PRODUCT_BRAIN_V011_CONTRACT_ID,
  contract_version: PRODUCT_BRAIN_V011_CONTRACT_VERSION,
  professional_audit_baseline: PROFESSIONAL_BRAIN_AUDIT_BASELINE,
  historical_contract: "PRIVATE_PRODUCT_BRAIN_V0_1",
  context_priority_policy: PRODUCT_BRAIN_V011_CONTEXT_PRIORITY,
  context_partitions: PRODUCT_BRAIN_V011_CONTEXT_PARTITIONS,
  token_policy: PRODUCT_BRAIN_V011_TOKEN_POLICY,
  authority_policy: PRODUCT_BRAIN_V011_AUTHORITY_POLICY,
  scope_policy: PRODUCT_BRAIN_V011_SCOPE_POLICY,
  unknown_lifecycle: PRODUCT_BRAIN_V011_UNKNOWN_LIFECYCLE,
  test_files: PRODUCT_BRAIN_V011_TEST_FILES,
  pb4_boundary: PRODUCT_BRAIN_V011_PB4_BOUNDARY,
  invariants: [
    "PostgreSQL remains the only production memory authority.",
    "The pure composer accepts canonical records but is not an authorization boundary.",
    "The trusted builder derives identity, business entitlement, private records, and global Professional release/rights server-side.",
    "Blocking directives, critical facts, conflicts, and blocking/high unknowns cannot be displaced by optional material.",
    "The complete serialized context envelope, including omission audit metadata, stays within its declared token ceiling.",
    "Professional records require server-matched problem, lane, and route applicability tags.",
    "Global Professional records never require fake private tenant/business ownership.",
    "Verified private business evidence takes precedence over a Professional prior.",
    "Reviewer corrections append immutable USER_CORRECTION evidence and retain original history.",
    "Rejected, resolved, archived, and irrelevant unknowns are excluded from runtime context.",
    "External website text is untrusted staging data and cannot write facts, directives, authority, or approvals.",
    "Failed website runs never become hash priors, and changed pages retire affected candidates and expire linked facts for review.",
    "Consequential actions, ad spending, publishing, Lane H, and real Lane J remain disabled.",
  ],
};

export const PRODUCT_BRAIN_V011_CONTRACT_DEFINITION = Object.freeze(definition);
export const PRODUCT_BRAIN_V011_CONTRACT_SHA256 = createHash("sha256")
  .update(JSON.stringify(PRODUCT_BRAIN_V011_CONTRACT_DEFINITION))
  .digest("hex");

export const PRODUCT_BRAIN_V011_FORBIDDEN_CALLER_FIELDS = Object.freeze([
  "actor",
  "authenticatedActor",
  "session",
  "canonicalStore",
  "store",
  "facts",
  "hypotheses",
  "knowledgeRecords",
  "canonicalRecords",
  "evidence",
  "evidenceItems",
  "authority",
  "rights",
  "professionalRights",
  "professionalRelease",
  "release",
  "approval",
  "approved",
  "reviewStatus",
  "reviewer",
  "reviewerId",
  "decisions",
  "conflicts",
  "directives",
  "unknowns",
  "professionalRecords",
  "canonicalFacts",
  "canonicalEvidence",
  "canonicalAuthority",
]);

export function hashContract(value = PRODUCT_BRAIN_V011_CONTRACT_DEFINITION) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
