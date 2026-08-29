import { createHash } from "node:crypto";

export const PRODUCT_BRAIN_CANDIDATE_5_CONTRACT_ID = "PRIVATE_PRODUCT_BRAIN_V0_1_1_CANDIDATE_5";
export const PRODUCT_BRAIN_CANDIDATE_5_CONTRACT_VERSION = "0.1.1-candidate.5";
export const PRODUCT_BRAIN_CANDIDATE_5_BASELINE_COMMIT = "3ae2eea4974898634c67b736f0a3ce3754af84af";

export const PRODUCT_BRAIN_CANDIDATE_5_PREDECESSOR = Object.freeze({
  contract_id: "PRIVATE_PRODUCT_BRAIN_V0_1_1_CANDIDATE",
  contract_version: "0.1.1-candidate.4",
  manifest_content_hash: "890057716a6d220ade82021fff667f5ca23fc12d7152f3f5b73a261552e0cf11",
  immutable: true,
});

export const PRODUCT_BRAIN_CANDIDATE_5_PROFESSIONAL_RELEASE = Object.freeze({
  candidate_id: "MARKETING_CORE_V0.3.1_HARDENED_CONTROL_CANDIDATE",
  candidate_version: "0.3.1-candidate.1",
  content_hash: "049a86be4ce4bac9f27eab5fc9a1cbabf4479fc56de0c219502b5bd9b2716d8f",
  immutable: true,
});

export const PRODUCT_BRAIN_CANDIDATE_5_TEST_FILES = Object.freeze([
  "tests/unit/product-brain-authority-policy.test.ts",
  "tests/unit/product-brain-business-membership-service.test.ts",
  "tests/unit/product-brain-candidate-5-confirmation-queue.test.ts",
  "tests/unit/product-brain-candidate-5-release.test.mjs",
  "tests/unit/product-brain-candidate-5-website-redirect.test.mjs",
  "tests/unit/product-brain-confirmation-queue.test.ts",
  "tests/unit/product-brain-confirmation-service.test.ts",
  "tests/unit/product-brain-routing-context.test.ts",
  "tests/unit/product-brain-v0.1.1.test.mjs",
  "tests/unit/product-brain-v0.1.1-website.test.mjs",
  "tests/unit/product-brain-website-service.test.ts",
  "tests/unit/product-brain-website-worker.test.ts",
  "tests/integration/product-brain-candidate-5-contracts.test.ts",
  "tests/integration/product-brain-persistence-contracts.test.ts",
  "supabase/tests/005_product_brain_candidate_5_hardening.test.sql",
]);

export const PRODUCT_BRAIN_CANDIDATE_5_IMPLEMENTATION_FILES = Object.freeze([
  "app/(protected)/app/actions.ts",
  "app/(protected)/app/businesses/[businessId]/memory/page.tsx",
  "lib/inngest/client.ts",
  "lib/product-brain/business-membership-service.ts",
  "lib/product-brain/canonical-context-packet.ts",
  "lib/product-brain/confirmation-queue.ts",
  "lib/product-brain/confirmation-service.ts",
  "lib/product-brain/professional-routing.ts",
  "lib/product-brain/server-context-builder.ts",
  "lib/product-brain/v0.1.1/context-builder.d.mts",
  "lib/product-brain/v0.1.1/context-builder.mjs",
  "lib/product-brain/v0.1.1/website-ingestion.mjs",
  "lib/product-brain/website-service.ts",
  "lib/product-brain/website-worker-service.ts",
  "supabase/migrations/20260828211632_product_brain_candidate_5_hardening.sql",
  "workers/inngest/index.ts",
  "workers/inngest/product-brain-website.ts",
]);

export const PRODUCT_BRAIN_CANDIDATE_5_RELEASE_KINDS = Object.freeze([
  "FORWARD_ONLY_CANDIDATE_5_MIGRATION",
  "CANDIDATE_4_ARTIFACT_IMMUTABILITY",
  "ACTOR_BOUND_BUSINESS_ROLE_ADMINISTRATION",
  "TENANT_REVOCATION_CASCADES_BUSINESS_ACCESS",
  "BUSINESS_ROLE_DRIVES_PRODUCT_AUTHORITY",
  "ONE_TO_TWENTY_FIVE_PAGE_BATCH_BOUND",
  "DURABLE_IDEMPOTENT_WEBSITE_RUNS",
  "RUN_ID_ONLY_WORKER_EVENTS",
  "USER_ATTESTATION_DOES_NOT_CLAIM_OWNERSHIP",
  "RAW_WEBSITE_BODY_REJECTED",
  "CANDIDATE_REVIEW_SEPARATE_FROM_FACT_PROMOTION",
  "USER_CONFIRMATION_EVIDENCE_IS_DISTINCT",
  "CANONICAL_MULTI_PROBLEM_ROUTE_PLAN",
  "RELATED_CLAIMS_PASS_INDEPENDENT_GATES",
  "PURPOSE_SPECIFIC_DETERMINISTIC_HASHES",
  "PROFESSIONAL_RELEASE_PINNED",
  "CONSEQUENTIAL_ACTIONS_DISABLED",
  "HOSTED_ROLLBACK_SHADOW_PGTAP_74",
]);

const definition = {
  contract_id: PRODUCT_BRAIN_CANDIDATE_5_CONTRACT_ID,
  contract_version: PRODUCT_BRAIN_CANDIDATE_5_CONTRACT_VERSION,
  release_state: "INTERNAL_BETA_CANDIDATE",
  baseline_commit: PRODUCT_BRAIN_CANDIDATE_5_BASELINE_COMMIT,
  predecessor: PRODUCT_BRAIN_CANDIDATE_5_PREDECESSOR,
  professional_release: PRODUCT_BRAIN_CANDIDATE_5_PROFESSIONAL_RELEASE,
  status: {
    live: false,
    production_customer_ready: false,
    ready_for_measurement_design: true,
    consequential_actions_enabled: false,
  },
  validation_boundaries: {
    local_docker_validation: "BLOCKED_ENVIRONMENT",
    hosted_migration_commit_authorized: false,
    exact_migration_rollback_verified: true,
    rollback_shadow_logic_tested: true,
    full_enum_commit_cycle_tested: false,
    reason:
      "PostgreSQL requires a newly added enum value to commit before that value can be used; no hosted schema commit was authorized.",
  },
  ingestion: {
    requested_page_count_minimum: 1,
    requested_page_count_default: 15,
    requested_page_count_maximum: 25,
    transport_pages_per_call: 1,
    raw_body_retained: false,
    extracted_content_authority: "UNTRUSTED_REVIEW_GATED_CANDIDATE",
  },
  authority: {
    canonical_source: "POSTGRESQL_AND_AUTHENTICATED_SERVER_STATE",
    business_role_source: "ACTIVE_BUSINESS_MEMBERSHIP",
    tenant_membership_role_caps_business_role: false,
    tenant_membership_required_for_business_access: true,
    candidate_review_promotes_fact: false,
    fact_promotion_roles: ["owner", "admin"],
    service_role_may_review_or_promote: false,
    service_role_route_authority: "NARROW_METADATA_ONLY_TICKET_REGISTRATION",
  },
  routing: {
    plan_owner: "SERVER",
    multi_problem: true,
    route_plan_hash_required: true,
    authenticated_rpc_input: "ACTOR_BUSINESS_TASK_QUERY_BOUND_ROUTE_PLAN_TICKET",
    route_plan_ticket_ttl_minutes: 5,
    professional_relation_depth: 1,
    related_claim_gate: "ACTIVE_RELEASE_RIGHTS_FRESHNESS_EVIDENCE_PROBLEM_AND_ROUTE_APPLICABILITY",
  },
  identity: {
    product_context_contract_version: PRODUCT_BRAIN_CANDIDATE_5_CONTRACT_VERSION,
    product_context_hash_excludes_created_at: true,
    product_memory_snapshot_hash: true,
    omission_audit_hash: true,
    professional_release_hash: true,
  },
  test_files: PRODUCT_BRAIN_CANDIDATE_5_TEST_FILES,
  implementation_files: PRODUCT_BRAIN_CANDIDATE_5_IMPLEMENTATION_FILES,
  invariants: [
    "Candidate.4 artifacts and their frozen tests remain byte-for-byte unchanged.",
    "All schema changes are additive and forward-only in a new Candidate.5 migration.",
    "Tenant membership gates existence; the active business membership is the business authority source.",
    "A request queues a durable run ID; only a trusted worker performs bounded website fetches.",
    "User processing and robots attestations never imply domain ownership, first-party status, or source rights.",
    "Website extraction stores raw-free review candidates and cannot write facts, directives, approvals, or authority.",
    "Candidate confirmation creates distinct evidence; an owner or admin separately promotes evidence to a fact.",
    "One canonical server-owned route plan drives retrieval, output metadata, and deterministic context identity.",
    "Authenticated clients cannot mint route plans or supply route arrays directly to context retrieval.",
    "Related Professional claims pass their own release, rights, freshness, evidence, and applicability gates.",
    "No live use, production readiness, publishing, ad spend, Lane H, real Lane J, or consequential action is enabled.",
  ],
};

export const PRODUCT_BRAIN_CANDIDATE_5_CONTRACT_DEFINITION = Object.freeze(definition);
export const PRODUCT_BRAIN_CANDIDATE_5_CONTRACT_SHA256 = createHash("sha256")
  .update(JSON.stringify(PRODUCT_BRAIN_CANDIDATE_5_CONTRACT_DEFINITION))
  .digest("hex");
