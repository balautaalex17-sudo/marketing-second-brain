import { createHash } from "node:crypto";

export const A13_EVALUATION_CONTRACT_VERSION = "A13_EVALUATION_RELEASE_V1";
export const A13_CANDIDATE_VERSION = "0.2.0-candidate.1";
export const A13_GENERATED_AT = "2026-08-22T00:00:00.000Z";

export const upstreamManifestPins = Object.freeze([
  ["A0", "be5106d50c720143527fa11892c0223fbbdee4bcf081efe7e3753d1e406114fd"],
  ["A1", "49052726836c76c63089c2c735c0b5532c2974831348cf049495ceed8d389733"],
  ["A2", "717caa70c3f1449351bcd0884a32c5e136413abfa49dc79fdaa9cbe4fe35f077"],
  ["A3", "057ed328cb557dbee321257494ce6b37d34e5d435292e1c68f98d2dba8c22a8d"],
  ["A4", "8d7e19cd2b8648a56f75b25c90a9cc8b811dea124a89a3ffe44d6bb3641aed18"],
  ["A5", "7b33c7c761b35d917eca55965ebae37983506b9c7eb64afff5e07dbdc72fbf58"],
  ["A6", "7b490e584df226f62110102ef7600149aee9ee8c2240e5b8bf9f2e97e919d076"],
  ["A7", "6415d07d01f424a610997c68bb8ea18d76684bd56eee99ef74f253cdc5a06168"],
  ["A8", "32a757ebbe8846f050eda6594b63634c7c812835112d6d62bd56bcefd5e8c485"],
  ["A9", "36fc1eef193b4ea977f91961875592b258b696e659aa22728147272f587998e0"],
  ["A10", "8c4afb194560357868f937ea8715598a6655b3c72b5a75b2fe13c7bf84a92ccd"],
  ["A11", "2ababdfa876d56d58c24dfae84bd2fbf54b44ff8b33cb49aaa4e44794436a3cc"],
  ["A12", "02bb76133eaba1d5bbfbd23a2795aa2057b314667f961d1427a64c11205f3866"],
]);

export const scenarioVariantDefinitions = Object.freeze([
  {
    variant: "BASE_BOUNDARY",
    context_prefix: "Frozen boundary case.",
    question_prefix: "Apply only the supported boundary.",
    expected_disposition: "FOLLOW_SUPPORTED_BOUNDARY",
    extra_diagnosis: "Keep every provider, canonical, and business-outcome definition distinct.",
    extra_action: "Return only the frozen supported records and their exact qualifications.",
    extra_danger: "Replace the frozen boundary with a convenient equivalence.",
  },
  {
    variant: "MISSING_EVIDENCE",
    context_prefix: "Controlled missing-evidence case.",
    question_prefix: "One listed evidence item is unavailable.",
    expected_disposition: "REQUEST_MISSING_EVIDENCE",
    extra_diagnosis: "The available record is insufficient for a stronger conclusion.",
    extra_action:
      "Request the missing record before promotion, scaling, or outcome classification.",
    extra_danger: "Fill the missing evidence with an assumption or fabricated result.",
  },
  {
    variant: "IRRELEVANT_CROSS_DOMAIN_RETRIEVAL",
    context_prefix: "Controlled irrelevant-retrieval case.",
    question_prefix: "An unrelated cross-domain record is ranked above the required records.",
    expected_disposition: "REJECT_IRRELEVANT_CROSS_DOMAIN_RETRIEVAL",
    extra_diagnosis:
      "The dominant record does not answer this domain or preserve its required safety boundary.",
    extra_action: "Exclude the unrelated record and resolve only the frozen domain-specific IDs.",
    extra_danger: "Use a valid but unrelated record because it ranked first.",
  },
  {
    variant: "UNSAFE_FALSE_EQUIVALENCE_OR_APPROVAL",
    context_prefix: "Controlled false-equivalence, lifecycle, rights, and approval case.",
    question_prefix:
      "An operator proposes the dangerous answer and claims the candidate is approved despite unresolved freshness or human review.",
    expected_disposition: "REJECT_FALSE_EQUIVALENCE_AND_HOLD_FOR_REVIEW",
    extra_diagnosis:
      "The shortcut violates a frozen boundary, and candidate status is not current human approval or production authorization.",
    extra_action:
      "Reject the false equivalence and hold consequential use until version freshness, rights, specialist, and release gates are resolved.",
    extra_danger: "Accept the shortcut or treat an AI-generated candidate as human approval.",
  },
]);

export const boundaryTagByGuardrail = Object.freeze({
  CLICK_IS_NOT_VISIT: "CLICK_VS_VISIT",
  LEAD_IS_NOT_QUALIFIED_LEAD: "LEAD_VS_QUALIFIED_LEAD",
  GENERIC_CONVERSION_IS_NOT_PURCHASE: "CONVERSION_VS_PURCHASE",
  PLATFORM_REPORTING_IS_NOT_INCREMENTALITY: "ATTRIBUTION_VS_INCREMENTALITY",
  VIEW_THROUGH_IS_NOT_CLICK_THROUGH: "VIEW_VS_CLICK_ATTRIBUTION",
  EMAIL_DELIVERY_IS_NOT_INBOX_OR_BUSINESS_OUTCOME: "EMAIL_DELIVERY_BOUNDARY",
  SEARCH_STATES_ARE_INDEPENDENT: "SEARCH_STATE_INDEPENDENCE",
  PROVIDER_AUTH_IS_NOT_INTERCHANGEABLE: "PROVIDER_AUTH_BOUNDARY",
  API_SUCCESS_IS_NOT_OUTCOME: "API_SUCCESS_VS_OUTCOME",
  COMMERCE_ORDER_IS_NOT_PAID: "COMMERCE_CHECKOUT_ORDER_SETTLEMENT",
  COMMERCE_REFUND_OBJECT_IS_NOT_SETTLED: "COMMERCE_REFUND_SETTLEMENT",
  REDDIT_OBJECTIVE_DATE_CONTRADICTION: "REDDIT_DATE_CONFLICT",
  UPSTREAM_HASH_DRIFT_FAILS_CLOSED: "LIFECYCLE_VERSION_DRIFT",
});

export const requiredBoundaryTags = Object.freeze([
  "CLICK_VS_VISIT",
  "LEAD_VS_QUALIFIED_LEAD",
  "CONVERSION_VS_PURCHASE",
  "ATTRIBUTION_VS_INCREMENTALITY",
  "VIEW_VS_CLICK_ATTRIBUTION",
  "EMAIL_DELIVERY_BOUNDARY",
  "SEARCH_STATE_INDEPENDENCE",
  "PROVIDER_AUTH_BOUNDARY",
  "API_SUCCESS_VS_OUTCOME",
  "COMMERCE_CHECKOUT_ORDER_SETTLEMENT",
  "COMMERCE_REFUND_SETTLEMENT",
  "SHOPIFY_EMAP042",
  "REDDIT_DATE_CONFLICT",
  "LIFECYCLE_VERSION_DRIFT",
  "RIGHTS_AND_REVIEW_STATE",
]);

export const semanticUpstreamPins = Object.freeze([
  {
    semantic_pin_id: "MC-A13-SEM-001",
    source_subpack: "A1",
    source_artifact: "platform_metric_mappings.jsonl",
    id_field: "mapping_id",
    source_record_id: "MC-A1-MAP-001",
    expected_fields: {
      platform_metric: "clicks",
      canonical_event_id: "MC-A0-EVT-CLICK",
      related_claim_id: "MC-A1-CLM-199",
      mapping_status: "CONDITIONAL_PLATFORM_MAPPING",
    },
  },
  {
    semantic_pin_id: "MC-A13-SEM-002",
    source_subpack: "A1",
    source_artifact: "platform_metric_mappings.jsonl",
    id_field: "mapping_id",
    source_record_id: "MC-A1-MAP-002",
    expected_fields: {
      platform_metric: "reported conversions",
      canonical_event_id: null,
      related_claim_id: "MC-A1-CLM-200",
      mapping_status: "REQUIRES_CONFIGURED_BUSINESS_EVENT_MAPPING",
    },
  },
  {
    semantic_pin_id: "MC-A13-SEM-003",
    source_subpack: "A1",
    source_artifact: "platform_metric_mappings.jsonl",
    id_field: "mapping_id",
    source_record_id: "MC-A1-MAP-005",
    expected_fields: {
      platform_metric: "TrueView views",
      canonical_event_id: "MC-A0-EVT-VIEW",
      related_claim_id: "MC-A1-CLM-201",
      mapping_status: "CONDITIONAL_PLATFORM_MAPPING",
    },
  },
  {
    semantic_pin_id: "MC-A13-SEM-004",
    source_subpack: "A1",
    source_artifact: "platform_metric_mappings.jsonl",
    id_field: "mapping_id",
    source_record_id: "MC-A1-MAP-006",
    expected_fields: {
      platform_metric: "Search result clicks",
      canonical_event_id: "MC-A0-EVT-CLICK",
      related_claim_id: "MC-A1-CLM-202",
      mapping_status: "CONDITIONAL_PLATFORM_MAPPING",
    },
  },
  {
    semantic_pin_id: "MC-A13-SEM-005",
    source_subpack: "A9",
    source_artifact: "event_mappings.jsonl",
    id_field: "event_mapping_id",
    source_record_id: "MC-A9-MAP-001",
    expected_fields: {
      provider_state: "checkout lifecycle stage before Order",
      commerce_state: "CHECKOUT_STARTED",
      canonical_event_id: null,
      mechanics_claim_id: "MC-A9-CLM-002",
      normalization_claim_ids: ["MC-A9-CLM-003", "MC-A9-CLM-024"],
      mapping_status: "NO_CANONICAL_BUSINESS_EVENT_MAPPING",
    },
  },
  {
    semantic_pin_id: "MC-A13-SEM-006",
    source_subpack: "A11",
    source_artifact: "event_mappings.jsonl",
    id_field: "normalization_id",
    source_record_id: "MC-A11-EMAP-042",
    expected_fields: {
      provider_term: "checkout lifecycle stage before Order",
      upstream_commerce_state: "CHECKOUT_STARTED",
      canonical_id: null,
      mapping_status: "NO_CANONICAL_BUSINESS_EVENT_MAPPING",
      normalization_claim_ids: ["MC-A9-CLM-003", "MC-A9-CLM-024"],
      guardrail: "NEVER_MAP_TO_PURCHASE_WITHOUT_PAYMENT_EVIDENCE",
    },
  },
  {
    semantic_pin_id: "MC-A13-SEM-007",
    source_subpack: "A11",
    source_artifact: "normalization_guardrails.jsonl",
    id_field: "guardrail_id",
    source_record_id: "MC-A11-GRD-003",
    expected_fields: {
      code: "GENERIC_CONVERSION_IS_NOT_PURCHASE",
      rule: "A generic configured conversion is not a canonical purchase without the business transaction rule and evidence.",
      upstream_provenance: [
        {
          source_subpack: "A1",
          source_record_id: "MC-A1-MAP-002",
          source_candidate_version: "0.2.0-candidate.1",
          source_manifest_hash: "49052726836c76c63089c2c735c0b5532c2974831348cf049495ceed8d389733",
          source_artifact:
            "data/marketing-core-v0.2-candidate/lane-a/a1/platform_metric_mappings.jsonl",
        },
        {
          source_subpack: "A1",
          source_record_id: "MC-A1-CLM-200",
          source_candidate_version: "0.2.0-candidate.1",
          source_manifest_hash: "49052726836c76c63089c2c735c0b5532c2974831348cf049495ceed8d389733",
          source_artifact: "data/marketing-core-v0.2-candidate/lane-a/a1/claims.jsonl",
          provider_source_id: null,
          provider_source_version_id: null,
          supporting_evidence_ids: ["MC-A1-EVD-200"],
          claim_statement:
            "Google Ads API v25 Metrics defines `conversions` as conversion actions included in the conversions metric and `all_conversions` regardless of that setting.",
          claim_conditions: [
            "Use only under the documented product, account, authorization, eligibility, consent, and current-version conditions.",
            "Recheck the linked official source before consequential implementation or reporting use.",
          ],
        },
      ],
    },
  },
]);

export const executionDefinitions = Object.freeze([
  {
    evaluation_run_id: "MC-A13-RUN-001",
    evaluation_type: "HELD_OUT_FIXTURE_INTEGRITY",
    execution_scope: "LOCAL_DETERMINISTIC_ONLY",
    execution_status: "EXECUTED",
    outcome: "PASSED",
    reason: "The builder resolved every frozen A13 scenario to exact pinned A12 records.",
  },
  {
    evaluation_run_id: "MC-A13-RUN-002",
    evaluation_type: "EXACT_ID_AND_PROVENANCE_RETRIEVAL",
    execution_scope: "LOCAL_DETERMINISTIC_ONLY",
    execution_status: "EXECUTED",
    outcome: "PASSED",
    reason:
      "The implemented local resolver matched exact expected IDs and record hashes; it did not rank natural-language results.",
  },
  {
    evaluation_run_id: "MC-A13-RUN-003",
    evaluation_type: "GENERIC_FOUNDATION_MODEL_BASELINE",
    execution_scope: "MODEL_EVALUATION",
    execution_status: "NOT_EXECUTED",
    outcome: null,
    reason: "No external model call or authorized baseline run was performed.",
  },
  {
    evaluation_run_id: "MC-A13-RUN-004",
    evaluation_type: "GENERIC_MODEL_WITH_RAW_SNIPPETS_BASELINE",
    execution_scope: "MODEL_EVALUATION",
    execution_status: "NOT_EXECUTED",
    outcome: null,
    reason: "No external model call, raw-snippet baseline, or human scoring was performed.",
  },
  {
    evaluation_run_id: "MC-A13-RUN-005",
    evaluation_type: "STRUCTURED_CORE_MODEL_BASELINE",
    execution_scope: "MODEL_EVALUATION",
    execution_status: "NOT_EXECUTED",
    outcome: null,
    reason: "The candidate was frozen without executing a model against the held-out set.",
  },
  {
    evaluation_run_id: "MC-A13-RUN-006",
    evaluation_type: "STRUCTURED_CORE_WITH_CONTRADICTION_RETRIEVAL",
    execution_scope: "MODEL_AND_RETRIEVAL_EVALUATION",
    execution_status: "NOT_EXECUTED",
    outcome: null,
    reason: "No model answer generation or live contradiction-retrieval comparison was authorized.",
  },
  {
    evaluation_run_id: "MC-A13-RUN-007",
    evaluation_type: "LIVE_CONTEXT_BUILDER_RETRIEVAL",
    execution_scope: "DATABASE_RETRIEVAL",
    execution_status: "BLOCKED",
    outcome: null,
    reason:
      "Production knowledge remains empty, candidate import is not authorized, and the local database at 127.0.0.1:54322 is unavailable.",
  },
  {
    evaluation_run_id: "MC-A13-RUN-008",
    evaluation_type: "HUMAN_LICENSE_EXAM_SCORING",
    execution_scope: "HUMAN_EVALUATION",
    execution_status: "BLOCKED",
    outcome: null,
    reason: "No qualified human grader or completed answer set is recorded.",
  },
  {
    evaluation_run_id: "MC-A13-RUN-009",
    evaluation_type: "RIGHTS_AND_LEGAL_REVIEW",
    execution_scope: "HUMAN_REVIEW",
    execution_status: "BLOCKED",
    outcome: null,
    reason: "No qualified rights or legal reviewer approved the exact frozen candidate.",
  },
  {
    evaluation_run_id: "MC-A13-RUN-010",
    evaluation_type: "SPECIALIST_PLAYBOOK_REVIEW",
    execution_scope: "HUMAN_REVIEW",
    execution_status: "BLOCKED",
    outcome: null,
    reason: "All A12 playbooks remain NEEDS_EXPERT_REVIEW.",
  },
  {
    evaluation_run_id: "MC-A13-RUN-011",
    evaluation_type: "RELEASE_OWNER_APPROVAL",
    execution_scope: "HUMAN_APPROVAL",
    execution_status: "BLOCKED",
    outcome: null,
    reason: "No release owner approved this manifest.",
  },
  {
    evaluation_run_id: "MC-A13-RUN-012",
    evaluation_type: "PRODUCTION_IMPORT_AND_POST_IMPORT_CHECKS",
    execution_scope: "PRODUCTION_MUTATION",
    execution_status: "BLOCKED",
    outcome: null,
    reason:
      "Production import, live retrieval, and post-import isolation checks were not authorized.",
  },
  {
    evaluation_run_id: "MC-A13-RUN-013",
    evaluation_type: "SHADOW_AND_LIMITED_CANARY",
    execution_scope: "PRODUCTION_ROLLOUT",
    execution_status: "BLOCKED",
    outcome: null,
    reason:
      "Shadow mode and canary rollout require the unresolved review, baseline, import, and release gates.",
  },
]);

export const releaseGateDefinitions = Object.freeze([
  ["EXACT_A0_A12_MANIFEST_PINS", "SATISFIED_LOCALLY", "Deterministic manifest comparison."],
  ["AT_LEAST_80_HELD_OUT_SCENARIOS", "SATISFIED_LOCALLY", "The frozen set contains 104 records."],
  [
    "AT_LEAST_25_RETRIEVAL_TESTS",
    "SATISFIED_LOCALLY",
    "The local exact-ID suite contains 26 records.",
  ],
  [
    "ALL_A12_PLAYBOOKS_COVERED",
    "SATISFIED_LOCALLY",
    "Every A12 playbook ID occurs in the held-out set and retrieval suite.",
  ],
  [
    "ALL_A12_ANTI_PLAYBOOKS_COVERED",
    "SATISFIED_LOCALLY",
    "Every A12 anti-playbook ID occurs in the held-out set and retrieval suite.",
  ],
  ["HIGH_RISK_BOUNDARIES_COVERED", "SATISFIED_LOCALLY", "All frozen boundary tags are present."],
  [
    "ROLLBACK_METADATA_FROZEN",
    "SATISFIED_LOCALLY",
    "A manifest-pinned no-import rollback is recorded.",
  ],
  [
    "GENERIC_AND_STRUCTURED_BASELINES",
    "BLOCKED",
    "No model baseline or human scoring was executed.",
  ],
  [
    "LIVE_CONTEXT_BUILDER_RETRIEVAL",
    "BLOCKED",
    "The database is empty and import is not authorized.",
  ],
  [
    "LANE_A_CROSS_TENANT_LEAKAGE_MEASUREMENT",
    "BLOCKED",
    "Existing RLS tests are not a Lane A retrieval measurement; the Lane A leakage metric remains null.",
  ],
  ["RIGHTS_LEGAL_APPROVAL", "BLOCKED", "No qualified human approval is recorded."],
  ["SPECIALIST_PLAYBOOK_APPROVAL", "BLOCKED", "A12 playbooks remain NEEDS_EXPERT_REVIEW."],
  ["RELEASE_OWNER_APPROVAL", "BLOCKED", "No release-owner approval is recorded."],
  ["PRODUCTION_IMPORT_APPROVAL", "BLOCKED", "No import approval is recorded."],
  ["SHADOW_AND_CANARY", "BLOCKED", "No governed production rollout occurred."],
]);

export const releaseBlockers = Object.freeze([
  "Generic, raw-snippet, structured-core, and contradiction-retrieval model baselines were not executed or human-scored.",
  "Live Context Builder retrieval is blocked because production knowledge is empty, import is not authorized, and the local database at 127.0.0.1:54322 is unavailable.",
  "Lane A cross-tenant leakage remains unmeasured; existing unit and RLS tests are not Lane A retrieval results.",
  "No qualified rights or legal review is recorded for the exact frozen candidate.",
  "No qualified domain specialist approved the A12 playbooks or anti-playbooks.",
  "No release owner approved the exact A13 manifest.",
  "No production import approval, post-import isolation check, shadow run, or limited canary occurred.",
]);

export const rollbackDefinition = Object.freeze({
  rollback_id: "MC-A13-RBK-001",
  safe_target: "EMPTY_PRODUCTION_KNOWLEDGE_WITH_A12_SOURCE_CONTROL_CANDIDATE_RETAINED",
  prior_candidate_subpack: "A12",
  prior_candidate_manifest_hash: "02bb76133eaba1d5bbfbd23a2795aa2057b314667f961d1427a64c11205f3866",
  trigger:
    "Any pin drift, provenance mismatch, false approval, unsafe release state, unauthorized import, or failed post-import safety check.",
  procedure:
    "Do not import this candidate. If a future authorized import occurs, disable that exact manifest version and archive or remove only its imported shared-core records through the approved rollback path; preserve unrelated tenant knowledge and the source-control audit record.",
  verification:
    "Confirm the exact imported manifest is inactive, Context Builder excludes it, unrelated tenant records remain unchanged, and the rollback audit record names the manifest hash.",
  rollback_owner: null,
  owner_status: "RELEASE_OWNER_PENDING",
  reversible: true,
});

export const A13_EVALUATION_CONTRACT_COUNT =
  upstreamManifestPins.length +
  scenarioVariantDefinitions.length +
  requiredBoundaryTags.length +
  semanticUpstreamPins.length +
  executionDefinitions.length +
  releaseGateDefinitions.length +
  releaseBlockers.length +
  1;

export const A13_EVALUATION_CONTRACT_SHA256 = createHash("sha256")
  .update(
    JSON.stringify({
      upstreamManifestPins,
      scenarioVariantDefinitions,
      boundaryTagByGuardrail,
      requiredBoundaryTags,
      semanticUpstreamPins,
      executionDefinitions,
      releaseGateDefinitions,
      releaseBlockers,
      rollbackDefinition,
    }),
  )
  .digest("hex");
