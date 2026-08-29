import { createHash } from "node:crypto";

export const PRODUCT_BRAIN_CANDIDATE_6_CONTRACT_ID = "PRIVATE_PRODUCT_BRAIN_V0_1_1_CANDIDATE_6";
export const PRODUCT_BRAIN_CANDIDATE_6_CONTRACT_VERSION = "0.1.1-candidate.6";
export const PRODUCT_BRAIN_CANDIDATE_6_BASELINE_COMMIT = "fca95475a35730b0e64fa260819a845b950aa2f5";
export const PRODUCT_BRAIN_CANDIDATE_6_IMPLEMENTATION_COMMIT =
  "2a758d6c495c08564d80c8efd788a40d6ab34376";

export const PRODUCT_BRAIN_CANDIDATE_6_PREDECESSOR = Object.freeze({
  contract_id: "PRIVATE_PRODUCT_BRAIN_V0_1_1_CANDIDATE_5",
  contract_version: "0.1.1-candidate.5",
  freeze_commit: "621bb6ac7ae2c159e0dc140f1c6aa20d4afc4b8b",
  implementation_commit: "0bb0a0de5eccf684bc67fadb6f07d838623f1171",
  manifest_content_hash: "065074c2ee23fcf91a17d1aa7d9f3bcb0b68b8d3e922ca65108806422cd73c97",
  artifact_byte_hashes: {
    "contract.json": "ebd4486ef02ceffd8f6f2f041bf6033ce3d6e31e6eefcd517e8d2f001c259ffd",
    "product_brain_v0.1.1_candidate_5_manifest.json":
      "184786af4d0a0841ed47591afab9806624186ae067002ae410b92ad944ad7dd5",
    "release_tests.jsonl": "b07bb36c29d52e2c605ede15439fe3a010c97776ec9241da1bbd8e3cc5472de7",
  },
  immutable: true,
});

export const PRODUCT_BRAIN_CANDIDATE_6_PROFESSIONAL_RELEASE = Object.freeze({
  candidate_id: "MARKETING_CORE_V0.3.1_HARDENED_CONTROL_CANDIDATE",
  candidate_version: "0.3.1-candidate.1",
  content_hash: "049a86be4ce4bac9f27eab5fc9a1cbabf4479fc56de0c219502b5bd9b2716d8f",
  immutable: true,
});

export const PRODUCT_BRAIN_CANDIDATE_6_TEST_FILES = Object.freeze([
  "tests/unit/product-brain-routing-context.test.ts",
  "tests/unit/product-brain-website-service.test.ts",
  "tests/unit/product-brain-website-worker.test.ts",
  "tests/integration/product-brain-candidate-6-contracts.test.ts",
  "tests/unit/product-brain-candidate-6-release.test.mjs",
  "supabase/tests/006_product_brain_candidate_6_hardening.test.sql",
]);

export const PRODUCT_BRAIN_CANDIDATE_6_IMPLEMENTATION_FILES = Object.freeze([
  "app/(protected)/app/actions.ts",
  "app/(protected)/app/businesses/[businessId]/memory/page.tsx",
  "lib/product-brain/pb2-website-onboarding.d.mts",
  "lib/product-brain/server-context-builder.ts",
  "lib/product-brain/v0.1.1/context-builder.d.mts",
  "lib/product-brain/v0.1.1/context-builder.mjs",
  "lib/product-brain/v0.1.1/website-ingestion.d.mts",
  "lib/product-brain/website-service.ts",
  "lib/product-brain/website-worker-service.ts",
  "supabase/migrations/20260829120000_product_brain_candidate_6_hardening.sql",
  "workers/inngest/product-brain-website.ts",
]);

export const PRODUCT_BRAIN_CANDIDATE_6_RELEASE_KINDS = Object.freeze([
  "CANDIDATE_5_BYTE_FREEZE_VERIFIED",
  "LEGACY_CONTEXT_RPC_PRIVATE",
  "HASH_ONLY_SCOPED_ROUTE_TICKETS",
  "CURRENT_LINEAGE_FACT_PROMOTION",
  "IDEMPOTENT_FACT_CONFIRMATION",
  "CHANGED_PAGE_SUCCESS_RECONCILIATION",
  "IDENTICAL_CONTENT_PRESERVED",
  "URL_HASH_PARSER_PROVENANCE",
  "DATABASE_WORKER_LEASES",
  "FOREIGN_LEASE_RETRY_AFTER_EXPIRY",
  "PERSISTED_PAGE_LEVEL_RESUME",
  "STABLE_FORM_REQUEST_IDENTITY",
  "ACTIVE_BUSINESS_OWNER_INVARIANT",
  "COMPLETE_RELATED_EVIDENCE_AND_RIGHTS",
  "DIRECTIONAL_RELATIONSHIPS_PRESERVED",
  "RELATIONSHIP_BUDGET_DEDUPLICATED",
  "CONSEQUENTIAL_ACTIONS_DISABLED",
  "DATABASE_EXECUTION_RECORDED_AS_BLOCKED",
]);

const definition = {
  contract_id: PRODUCT_BRAIN_CANDIDATE_6_CONTRACT_ID,
  contract_version: PRODUCT_BRAIN_CANDIDATE_6_CONTRACT_VERSION,
  release_state: "INTERNAL_BETA_CANDIDATE_NOT_DEPLOYED",
  baseline_commit: PRODUCT_BRAIN_CANDIDATE_6_BASELINE_COMMIT,
  implementation_commit: PRODUCT_BRAIN_CANDIDATE_6_IMPLEMENTATION_COMMIT,
  predecessor: PRODUCT_BRAIN_CANDIDATE_6_PREDECESSOR,
  professional_release: PRODUCT_BRAIN_CANDIDATE_6_PROFESSIONAL_RELEASE,
  status: {
    live: false,
    deployed: false,
    production_customer_ready: false,
    ready_for_staged_deployment: false,
    ready_for_live_measurement_integration: false,
    consequential_actions_enabled: false,
  },
  validation_boundaries: {
    local_docker_validation: "BLOCKED_DOCKER_UNAVAILABLE",
    database_reset_executed: false,
    database_pgtap_executed: false,
    staged_migration_commit_cycle_executed: false,
    generated_database_types_refreshed: false,
    authenticated_browser_smoke_executed: false,
    export_deletion_complete: false,
    required_branch_checks_configured: false,
    human_legal_release_gates_passed: false,
  },
  authority: {
    canonical_source: "POSTGRESQL_AND_AUTHENTICATED_SERVER_STATE",
    public_context_entrypoint: "TICKET_BOUND_V2_ONLY",
    fact_promotion_roles: ["owner", "admin"],
    service_role_may_review_or_promote: false,
    website_worker_authority: "NARROW_LEASE_BOUND_RPCS_ONLY",
  },
  identity: {
    source_version: ["CANONICAL_PAGE_URL", "CONTENT_SHA256", "PARSER_VERSION"],
    fact_confirmation: ["BUSINESS_ID", "EVIDENCE_ID", "NORMALIZED_FACT_KEY"],
    website_request: "PRE_SUBMISSION_UUID",
    context_contract_version: PRODUCT_BRAIN_CANDIDATE_6_CONTRACT_VERSION,
  },
  retention: {
    route_ticket_raw_task_query_retained: false,
    route_ticket_max_ttl_minutes: 5,
    raw_website_body_retained: false,
    evidence_history_append_only: true,
  },
  test_files: PRODUCT_BRAIN_CANDIDATE_6_TEST_FILES,
  implementation_files: PRODUCT_BRAIN_CANDIDATE_6_IMPLEMENTATION_FILES,
  invariants: [
    "Candidate.5 artifacts remain byte-for-byte immutable.",
    "Only ticket-bound v2 context retrieval is a supported authenticated runtime entrypoint.",
    "Facts require current evidence, candidate, item, page, successful run, version, source rights, and owner/admin authority.",
    "Changed successful pages retire only older successful same-URL different-content history.",
    "Identical content is never superseded solely because it was reprocessed.",
    "Website jobs use database leases and persisted page checkpoints; foreign leases defer until reclaimable.",
    "An active business retains an active tenant-member owner under a business-row lock.",
    "Related Professional content passes independent release, rights, freshness, evidence, and applicability gates.",
    "Full Professional relationship payloads are budgeted once and directional edges retain stored endpoints.",
    "No live deployment, production readiness, Measurement M1, or consequential action is enabled.",
  ],
};

export const PRODUCT_BRAIN_CANDIDATE_6_CONTRACT_DEFINITION = Object.freeze(definition);
export const PRODUCT_BRAIN_CANDIDATE_6_CONTRACT_SHA256 = createHash("sha256")
  .update(JSON.stringify(PRODUCT_BRAIN_CANDIDATE_6_CONTRACT_DEFINITION))
  .digest("hex");
