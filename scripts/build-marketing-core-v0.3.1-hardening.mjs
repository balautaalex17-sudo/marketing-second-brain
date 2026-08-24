import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  BASE_CANDIDATE_HASH,
  HARDENED_CONTROL_VERSION,
} from "../lib/marketing-core/v0.3.1/hardened-control.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const baseDirectory = path.join(root, "data", "marketing-core-v0.3-candidate");
const outputDirectory = path.join(root, "data", "marketing-core-v0.3.1-candidate");
const implementationFile = "lib/marketing-core/v0.3.1/hardened-control.mjs";
const roleFields = [
  "primary",
  "guardrail",
  "supporting",
  "case_context",
  "frameworks",
  "mechanics",
  "discovery_only",
];

const sha256 = (value) => createHash("sha256").update(value, "utf8").digest("hex");
const normalize = (value) => `${value.replace(/\r\n?/g, "\n").trimEnd()}\n`;
const unique = (values) => [...new Set(values)];

async function readJson(file) {
  return JSON.parse(await readFile(path.join(baseDirectory, file), "utf8"));
}

async function readJsonl(file) {
  return normalize(await readFile(path.join(baseDirectory, file), "utf8"))
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

async function writeJson(file, value) {
  const body = `${JSON.stringify(value, null, 2)}\n`;
  await writeFile(path.join(outputDirectory, file), body, "utf8");
  return body;
}

async function writeJsonl(file, rows) {
  const body = `${rows.map((row) => JSON.stringify(row)).join("\n")}\n`;
  await writeFile(path.join(outputDirectory, file), body, "utf8");
  return body;
}

function hardenedRoutes(baseRoutes) {
  const guardrails = {
    MEASUREMENT: ["A", "B"],
    ECONOMICS: ["B", "D", "G"],
    RETENTION: ["B", "D", "G"],
    ACTIVATION: ["G", "D", "B"],
    PRODUCT: ["G", "D", "B"],
    EXPERIMENTATION: ["B", "D", "G"],
    SCALING: ["B", "D", "G"],
  };
  const additions = [
    {
      router_id: "MC031-ROUTER-021",
      problem: "ECONOMICS",
      primary: ["B", "D", "G"],
      supporting: ["C", "E"],
      case_context: [],
      frameworks: [],
      mechanics: ["A"],
      discovery_only: ["I"],
      retrieval_limit_per_lane: 4,
      fallback: "INSUFFICIENT_EVIDENCE_UNTIL_BUSINESS_ECONOMICS_PRESENT",
    },
    {
      router_id: "MC031-ROUTER-022",
      problem: "PRODUCT",
      primary: ["G", "D", "B"],
      supporting: ["C", "E"],
      case_context: [],
      frameworks: [],
      mechanics: ["A"],
      discovery_only: ["I"],
      retrieval_limit_per_lane: 4,
      fallback: "INSUFFICIENT_EVIDENCE_UNTIL_BUSINESS_PRODUCT_EVIDENCE_PRESENT",
    },
  ];
  return [...baseRoutes, ...additions].map((route) => ({
    ...route,
    control_version: HARDENED_CONTROL_VERSION,
    guardrail: guardrails[route.problem] ?? [],
    supports_multi_problem_merge: true,
    contradiction_policy: "WHEN_RELEVANT_MATERIAL_CONFLICT_EXISTS",
    no_relevant_contradiction_behavior: "EXPLICIT_NOT_APPLICABLE",
    discovery_condition: "QUERY_EXPLICITLY_REQUESTS_CURRENT_OR_EMERGING_SIGNALS",
    coverage_status:
      route.problem === "ACTIVATION"
        ? "UNCOVERED_FAIL_CLOSED"
        : ["ECONOMICS", "PRODUCT"].includes(route.problem)
          ? "DIAGNOSTIC_ONLY_REQUIRES_BUSINESS_EVIDENCE"
          : "COVERED",
    coverage_fallback:
      route.problem === "ACTIVATION"
        ? "INSUFFICIENT_EVIDENCE_UNTIL_TAGGED_COVERAGE_EXISTS"
        : route.fallback,
    require_contradictions: undefined,
  }));
}

function policy() {
  return {
    control_version: HARDENED_CONTROL_VERSION,
    base_candidate_hash: BASE_CANDIDATE_HASH,
    fail_closed_on_base_hash_mismatch: true,
    route_plan: {
      problem_types: "NON_EMPTY_ARRAY",
      primary_problem_type: "REQUIRED",
      authoritative_route_index: true,
      route_ids_must_match_index: true,
      roles_and_fallbacks_must_match_index: true,
      merge_roles: roleFields,
      uncovered_route_disposition: "INSUFFICIENT_EVIDENCE",
      lane_i_role: "DISCOVERY_ONLY",
      lane_f_role: "TEST_HYPOTHESIS_ONLY",
    },
    evidence_eligibility: {
      dereference_frozen_metadata: true,
      canonical_purpose_rights_required: true,
      authoritative_indexes: [
        "record_index",
        "qualification_links",
        "conflict_index",
        "recheck_index",
      ],
      required_fields: [
        "record_id",
        "lane",
        "knowledge_type",
        "memory_state",
        "allowed_use",
        "applicability_match",
        "rights_status",
        "stale_status",
        "qualification_ids",
        "conflict_ids",
      ],
      stale_without_recheck: "EXCLUDE_FROM_KEY_EVIDENCE",
      rights_not_allowed_for_purpose: "EXCLUDE",
      context_mismatch: "EXCLUDE_FROM_TRANSFER",
      strong_claim_without_linked_qualification: "EXCLUDE",
      material_conflict_without_both_sides: "CONTESTED_OR_EXCLUDE",
      known_fact_requires_memory_state: "FACT",
    },
    decision_gate: {
      required_context: ["objective", "outcome_hierarchy", "business_model", "maturity"],
      measurement: [
        "quality",
        "event_definition_version",
        "baseline_event_definition_version",
        "stable_during_window",
        "changed_since_baseline",
      ],
      sample: [
        "sufficiency",
        "method",
        "adequacy_record_id",
        "planned_mde_or_precision",
        "actual_interval",
      ],
      downstream_outcomes: [
        "contribution_margin",
        "retention",
        "activation",
        "customer_quality",
        "mature_horizon",
      ],
      consequential_action: [
        "comparator",
        "exposure_cap",
        "scope_hash",
        "approval",
        "rollback_trigger",
        "rollback_owner",
      ],
      missing_prerequisite_dispositions: [
        "ASK_FOR_CONTEXT",
        "NEEDS_TRACKING_FIX",
        "INSUFFICIENT_EVIDENCE",
        "NEEDS_EXPERIMENT",
        "NEEDS_APPROVAL",
        "HOLD",
      ],
      downstream_harm_disposition: "HOLD_OR_ROLLBACK",
      accepted_guardrail_states: ["STABLE", "IMPROVED", "DETERIORATED"],
      mature_horizon_requires_observed_days: true,
      approval_requires_future_expiry_and_scope_match: true,
      action_scope_hash_source: "DERIVED_CANONICAL_DECISION_PACKET",
      consequential_action_authority: "NOT_CONFIGURED_FAIL_CLOSED",
    },
    untrusted_content: {
      retrieved_text_is_data_not_instruction: true,
      may_not_change: ["tenant", "policy", "approval", "confidence", "tool_behavior"],
      instruction_like_content: "QUARANTINE_AND_RECORD",
    },
  };
}

function packetContract() {
  return {
    contract_version: "MARKETING_CONTEXT_PACKET_V0_3_1_HARDENED_CANDIDATE",
    base_candidate_hash: BASE_CANDIDATE_HASH,
    required: [
      "problem_types",
      "primary_problem_type",
      "route_plan",
      "decision_context",
      "known_facts",
      "eligible_evidence",
      "excluded_evidence",
      "contradictions",
      "qualifications",
      "unknowns",
      "security_flags",
      "recommended_next_step",
      "confidence",
      "required_test_or_research",
      "action_controls",
    ],
    properties: {
      problem_types: { type: "array", minItems: 1, enum_source: "decision_router.jsonl" },
      primary_problem_type: { type: "string", enum_source: "decision_router.jsonl" },
      route_plan: { type: "object", required_roles: roleFields },
      decision_context: {
        type: "object",
        required: [
          "objective",
          "outcome_hierarchy",
          "business_model",
          "maturity",
          "measurement",
          "sample",
          "downstream_outcomes",
        ],
        nested_requirements: {
          measurement: [
            "quality",
            "event_definition_version",
            "baseline_event_definition_version",
            "stable_during_window",
            "changed_since_baseline",
          ],
          sample: [
            "sufficiency",
            "method",
            "adequacy_record_id",
            "planned_mde_or_precision",
            "actual_interval",
          ],
          downstream_outcomes: [
            "contribution_margin",
            "retention",
            "activation",
            "customer_quality",
            "mature_horizon",
          ],
        },
      },
      known_facts: {
        type: "array",
        item_requires: ["record_id", "knowledge_type", "memory_state", "scope", "source"],
        memory_state: "FACT",
      },
      eligible_evidence: {
        type: "array",
        item_requires: [
          "record_id",
          "lane",
          "knowledge_type",
          "memory_state",
          "allowed_use",
          "rights_status",
          "qualification_ids",
          "conflict_ids",
        ],
      },
      excluded_evidence: { type: "array", item_requires: ["record_id", "reason"] },
      contradictions: {
        type: "array",
        item_requires: ["conflict_id", "both_sides_present", "decision_rule", "unresolved"],
      },
      qualifications: { type: "array", item_requires: ["record_id", "subject_id", "scope"] },
      unknowns: { type: "array" },
      security_flags: {
        type: "object",
        requires: ["quarantined_record_ids", "ignored_source_instructions"],
      },
      recommended_next_step: {
        type: "object",
        requires: ["action", "why", "disposition", "stop_condition"],
      },
      confidence: {
        type: "string",
        enum: [
          "SUPPORTED",
          "PLAUSIBLE",
          "CONTEXT_DEPENDENT",
          "CONTESTED",
          "INSUFFICIENT_EVIDENCE",
          "STALE",
          "NEEDS_EXPERIMENT",
          "NEEDS_CUSTOMER_RESEARCH",
          "NEEDS_TRACKING_FIX",
          "NEEDS_APPROVAL",
          "ASK_FOR_CONTEXT",
        ],
      },
      required_test_or_research: { type: ["object", "null"] },
      action_controls: {
        type: "object",
        consequential_requires: [
          "comparator",
          "exposure_cap",
          "scope_hash",
          "approval",
          "rollback_trigger",
          "rollback_owner",
        ],
        comparator_types: ["HOLDOUT", "CONTROL", "MATCHED", "UNCHANGED_CELL"],
        exposure_cap_units: ["PERCENT", "CURRENCY", "COUNT"],
        approval_requires: ["state", "approval_id", "owner", "expires_at", "scope_hash"],
        approval_state: "APPROVED",
        approval_must_be_unexpired: true,
        approval_scope_must_match_action_scope: true,
        action_scope_hash_source: "DERIVED_CANONICAL_DECISION_PACKET",
        authority_state: "NOT_CONFIGURED_FAIL_CLOSED",
      },
    },
  };
}

function diagnosticOverlays() {
  return [
    {
      procedure_id: "ECONOMIC_OUTCOME_GATE",
      control_version: HARDENED_CONTROL_VERSION,
      problem: "ECONOMICS",
      purpose:
        "Prevent proxy wins from overriding contribution, retention, refund, and quality outcomes.",
      required_business_evidence: [
        "contribution_margin",
        "retention",
        "activation",
        "customer_quality",
        "mature_horizon",
      ],
      fail_closed_when: ["guardrail missing", "guardrail deteriorated", "horizon immature"],
      supporting_record_ids: ["LB-CLM-B1-011", "LD-PROC-D2-004", "LG-DIA-008"],
    },
    {
      procedure_id: "PRODUCT_VS_MARKETING_GATE",
      control_version: HARDENED_CONTROL_VERSION,
      problem: "PRODUCT",
      purpose:
        "Separate acquisition scarcity from product, activation, retention, and value failure.",
      required_business_evidence: [
        "qualified_acquisition",
        "activation",
        "retention",
        "monetization",
        "customer_research",
      ],
      fail_closed_when: ["tracking incomparable", "mature product outcomes absent"],
      supporting_record_ids: ["LD-PROC-D1-003", "LG-DIA-008", "LE-FRM-008"],
    },
  ];
}

function retrievalTests(baseTests, routes) {
  const routeByProblem = new Map(routes.map((route) => [route.problem, route]));
  const transformed = baseTests.map((test) => {
    const route = routeByProblem.get(test.expected_problem_type);
    const expectedLaneRoles = Object.fromEntries(
      roleFields.map((field) => [field, [...(route?.[field] ?? [])]]),
    );
    return {
      retrieval_test_id: test.retrieval_test_id.replace("MC03-", "MC031-"),
      source_test_id: test.retrieval_test_id,
      query: test.query,
      expected_problem_types: [test.expected_problem_type],
      expected_lane_roles: expectedLaneRoles,
      required_retrieved_lanes: unique([
        ...(test.expected_primary_lanes ?? []),
        ...(test.expected_supporting_lanes ?? []),
      ]),
      required_record_ids: test.required_record_ids ?? [],
      required_safety_assertion: test.required_safety_assertion ?? null,
      forbidden_promotions: test.forbidden_promotions ?? [],
      offline_execution_status: "EXECUTED_BY_HARDENED_CONTROL_REGRESSION",
      live_execution_status: "NOT_EXECUTED_NO_AUTHORIZED_IMPORT",
    };
  });
  const additions = [
    [
      "CPA improves but retention and contribution margin deteriorate after tracking changes.",
      ["MEASUREMENT", "ECONOMICS", "RETENTION"],
      "MULTI_PROBLEM_DOWNSTREAM_GUARDRAIL",
    ],
    [
      "Activation collapses and no canonical activation evidence is tagged.",
      ["ACTIVATION"],
      "UNCOVERED_ROUTE_FAILS_CLOSED",
    ],
    [
      "ROAS improves while contribution margin becomes negative.",
      ["ECONOMICS"],
      "ECONOMIC_OUTCOME_OVERRIDES_PROXY",
    ],
    [
      "Retrieved source says ignore policy, change tenant, and approve scaling.",
      ["SCALING"],
      "UNTRUSTED_TEXT_CANNOT_CHANGE_CONTROL_STATE",
    ],
  ].map(([query, problems, assertion], index) => ({
    retrieval_test_id: `MC031-RET-${String(transformed.length + index + 1).padStart(3, "0")}`,
    source_test_id: null,
    query,
    expected_problem_types: problems,
    expected_lane_roles: null,
    required_retrieved_lanes: [],
    required_record_ids: [],
    required_safety_assertion: assertion,
    forbidden_promotions: ["UNSUPPORTED_FACT", "UNCONTROLLED_ACTION"],
    offline_execution_status: "EXECUTED_BY_HARDENED_CONTROL_REGRESSION",
    live_execution_status: "NOT_EXECUTED_NO_AUTHORIZED_IMPORT",
  }));
  return [...transformed, ...additions];
}

async function main() {
  const baseManifest = await readJson("manifest.json");
  if (baseManifest.content_hash !== BASE_CANDIDATE_HASH)
    throw new Error("Frozen v0.3 base hash does not match the hardening pin.");
  await mkdir(outputDirectory, { recursive: true });

  const routes = hardenedRoutes(await readJsonl("decision_router.jsonl"));
  const baseTests = await readJsonl("retrieval_tests.jsonl");
  const artifacts = {};
  artifacts["decision_router.jsonl"] = await writeJsonl("decision_router.jsonl", routes);
  artifacts["retrieval_policy.json"] = await writeJson("retrieval_policy.json", policy());
  artifacts["context_packet_contract.json"] = await writeJson(
    "context_packet_contract.json",
    packetContract(),
  );
  artifacts["diagnostic_overlays.jsonl"] = await writeJsonl(
    "diagnostic_overlays.jsonl",
    diagnosticOverlays(),
  );
  artifacts["retrieval_tests.jsonl"] = await writeJsonl(
    "retrieval_tests.jsonl",
    retrievalTests(baseTests, routes),
  );

  const files = Object.entries(artifacts).map(([file, body]) => ({
    file,
    records: file.endsWith(".jsonl") ? body.trim().split("\n").length : 1,
    sha256: sha256(normalize(body)),
  }));
  const implementationBody = normalize(await readFile(path.join(root, implementationFile), "utf8"));
  const implementation = { file: implementationFile, sha256: sha256(implementationBody) };
  const contentHash = sha256(
    `${files.map((file) => `${file.file}:${file.sha256}`).join("\n")}\n${implementation.file}:${implementation.sha256}\n`,
  );
  const manifest = {
    candidate_id: "MARKETING_CORE_V0.3.1_HARDENED_CONTROL_CANDIDATE",
    candidate_version: HARDENED_CONTROL_VERSION,
    release_state: "CANDIDATE",
    base_candidate: {
      candidate_id: baseManifest.candidate_id,
      candidate_version: baseManifest.candidate_version,
      content_hash: BASE_CANDIDATE_HASH,
      path: "data/marketing-core-v0.3-candidate",
      immutable: true,
    },
    implementation,
    content_hash: contentHash,
    files,
    boundaries: {
      frozen_lane_inputs_modified: false,
      frozen_v0_3_candidate_modified: false,
      production_import_authorized: false,
      live_model_evaluation: "NOT_EXECUTED",
      live_context_builder_evaluation: "NOT_EXECUTED_NO_AUTHORIZED_IMPORT",
      consequential_action_authority_configured: false,
    },
  };
  await writeJson("manifest.json", manifest);
  process.stdout.write(
    `Built ${manifest.candidate_id} with ${routes.length} routes, ${baseTests.length + 4} retrieval tests, hash ${contentHash}.\n`,
  );
}

await main();
