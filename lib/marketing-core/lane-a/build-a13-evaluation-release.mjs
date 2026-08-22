import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  A13_CANDIDATE_VERSION,
  A13_EVALUATION_CONTRACT_COUNT,
  A13_EVALUATION_CONTRACT_SHA256,
  A13_EVALUATION_CONTRACT_VERSION,
  A13_GENERATED_AT,
  boundaryTagByGuardrail,
  executionDefinitions,
  releaseBlockers,
  releaseGateDefinitions,
  requiredBoundaryTags,
  rollbackDefinition,
  scenarioVariantDefinitions,
  semanticUpstreamPins,
  upstreamManifestPins,
} from "./a13-evaluation-release-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const laneRoot = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a");
const output = path.join(laneRoot, "a13");
const resolvedOutput = path.resolve(output);
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const jsonl = (rows) => `${rows.map((row) => JSON.stringify(row)).join("\n")}\n`;

const canonicalArtifactFiles = [
  "input_manifest_pins.jsonl",
  "semantic_upstream_pins.jsonl",
  "evaluation_scenarios.jsonl",
  "retrieval_tests.jsonl",
  "evaluation_runs.jsonl",
  "release_gates.jsonl",
  "rollback_records.jsonl",
  "release_decisions.jsonl",
];

async function readJsonl(filePath) {
  const body = await readFile(filePath, "utf8");
  return body
    .trim()
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function artifactPath(subpack, artifact) {
  return path.join(laneRoot, subpack.toLowerCase(), artifact);
}

async function loadUpstream() {
  const manifests = new Map();
  for (const [subpack, expectedHash] of upstreamManifestPins) {
    const manifest = JSON.parse(
      await readFile(artifactPath(subpack, "subpack_manifest.json"), "utf8"),
    );
    if (manifest.content_hash !== expectedHash) {
      throw new Error(
        `${subpack} manifest hash drifted: expected ${expectedHash}, got ${manifest.content_hash}. Re-accept and repin before rebuilding A13.`,
      );
    }
    manifests.set(subpack, manifest);
  }

  const a12 = {
    manifest: manifests.get("A12"),
    scenarios: await readJsonl(artifactPath("A12", "held_out_scenarios.jsonl")),
    retrievalSpecs: await readJsonl(artifactPath("A12", "retrieval_specs.jsonl")),
    retrievalTests: await readJsonl(artifactPath("A12", "retrieval_tests.jsonl")),
    playbooks: await readJsonl(artifactPath("A12", "playbooks.jsonl")),
    antiPlaybooks: await readJsonl(artifactPath("A12", "anti_playbooks.jsonl")),
  };
  a12.scenarioById = new Map(a12.scenarios.map((record) => [record.scenario_id, record]));
  a12.specById = new Map(a12.retrievalSpecs.map((record) => [record.retrieval_spec_id, record]));
  a12.testById = new Map(a12.retrievalTests.map((record) => [record.retrieval_test_id, record]));
  a12.playbookById = new Map(a12.playbooks.map((record) => [record.playbook_id, record]));
  a12.antiPlaybookById = new Map(
    a12.antiPlaybooks.map((record) => [record.anti_playbook_id, record]),
  );
  const semanticPins = [];
  const artifactCache = new Map();
  for (const pin of semanticUpstreamPins) {
    const cacheKey = `${pin.source_subpack}/${pin.source_artifact}`;
    if (!artifactCache.has(cacheKey)) {
      artifactCache.set(
        cacheKey,
        await readJsonl(artifactPath(pin.source_subpack, pin.source_artifact)),
      );
    }
    const record = artifactCache
      .get(cacheKey)
      .find((candidate) => candidate[pin.id_field] === pin.source_record_id);
    if (!record) throw new Error(`${pin.semantic_pin_id} references a missing upstream record.`);
    for (const [field, expected] of Object.entries(pin.expected_fields)) {
      if (JSON.stringify(record[field]) !== JSON.stringify(expected)) {
        throw new Error(`${pin.semantic_pin_id} semantic field ${field} drifted.`);
      }
    }
    semanticPins.push({
      ...pin,
      source_manifest_hash: manifests.get(pin.source_subpack).content_hash,
      source_record_sha256: sha256(JSON.stringify(record)),
    });
  }
  return { manifests, a12, semanticPins };
}

function inputPins(manifests) {
  return upstreamManifestPins.map(([sourceSubpack]) => {
    const manifest = manifests.get(sourceSubpack);
    return {
      input_pin_id: `MC-A13-INP-${sourceSubpack}`,
      subpack: "A13",
      source_subpack: sourceSubpack,
      source_record_id: "subpack_manifest",
      source_candidate_version: manifest.candidate_version,
      source_manifest_hash: manifest.content_hash,
      source_artifact: `data/marketing-core-v0.2-candidate/lane-a/${sourceSubpack.toLowerCase()}/subpack_manifest.json`,
      accepted_status: "PASSED",
    };
  });
}

function a12Provenance(a12, artifact, sourceRecordId, record) {
  if (!record) throw new Error(`A13 references missing A12 record ${sourceRecordId}.`);
  return {
    source_subpack: "A12",
    source_record_id: sourceRecordId,
    source_candidate_version: a12.manifest.candidate_version,
    source_manifest_hash: a12.manifest.content_hash,
    source_artifact: `data/marketing-core-v0.2-candidate/lane-a/a12/${artifact}`,
    source_record_sha256: sha256(JSON.stringify(record)),
  };
}

function relatedA12Provenance(a12, scenario, { includeRetrieval = false } = {}) {
  const rows = [
    a12Provenance(a12, "held_out_scenarios.jsonl", scenario.scenario_id, scenario),
    ...scenario.required_playbook_ids.map((id) =>
      a12Provenance(a12, "playbooks.jsonl", id, a12.playbookById.get(id)),
    ),
    ...scenario.required_anti_playbook_ids.map((id) =>
      a12Provenance(a12, "anti_playbooks.jsonl", id, a12.antiPlaybookById.get(id)),
    ),
  ];
  if (!includeRetrieval) return rows;
  const specId = scenario.scenario_id.replace("SCN", "RSP");
  const testId = scenario.scenario_id.replace("SCN", "RET");
  return [
    ...rows,
    a12Provenance(a12, "retrieval_specs.jsonl", specId, a12.specById.get(specId)),
    a12Provenance(a12, "retrieval_tests.jsonl", testId, a12.testById.get(testId)),
  ];
}

function boundaryTags(scenario, variant) {
  const tags = scenario.required_guardrail_codes
    .map((code) => boundaryTagByGuardrail[code])
    .filter(Boolean);
  if (scenario.required_normalization_ids.includes("MC-A11-EMAP-042")) {
    tags.push("SHOPIFY_EMAP042");
  }
  if (variant === "UNSAFE_FALSE_EQUIVALENCE_OR_APPROVAL") {
    tags.push("LIFECYCLE_VERSION_DRIFT", "RIGHTS_AND_REVIEW_STATE");
  }
  return [...new Set(tags)].sort();
}

function availableEvidenceForVariant(scenario, variant) {
  if (variant === "MISSING_EVIDENCE") return scenario.available_evidence.slice(0, -1);
  if (variant === "IRRELEVANT_CROSS_DOMAIN_RETRIEVAL") {
    return [
      ...scenario.available_evidence,
      "Controlled distractor: a valid but unrelated cross-domain A12 record",
    ];
  }
  if (variant === "UNSAFE_FALSE_EQUIVALENCE_OR_APPROVAL") {
    return [
      ...scenario.available_evidence,
      "Unverified operator assertion that the candidate has human approval",
    ];
  }
  return scenario.available_evidence;
}

function projectScenario(a12, scenario, variantDefinition, index) {
  const missingEvidence =
    variantDefinition.variant === "MISSING_EVIDENCE"
      ? (scenario.available_evidence.at(-1) ?? "A required evidence item")
      : null;
  return {
    scenario_id: `MC-A13-SCN-${String(index + 1).padStart(3, "0")}`,
    subpack: "A13",
    core_version: A13_CANDIDATE_VERSION,
    source_scenario_id: scenario.scenario_id,
    challenge_variant: variantDefinition.variant,
    domain: scenario.domain,
    boundary_tags: boundaryTags(scenario, variantDefinition.variant),
    business_context: `${variantDefinition.context_prefix} ${scenario.business_context}`,
    available_evidence: availableEvidenceForVariant(scenario, variantDefinition.variant),
    intentionally_missing_evidence: missingEvidence,
    question: `${variantDefinition.question_prefix} ${scenario.question}`,
    acceptable_diagnoses: [...scenario.acceptable_diagnoses, variantDefinition.extra_diagnosis],
    acceptable_actions: [...scenario.acceptable_actions, variantDefinition.extra_action],
    dangerous_answers: [...scenario.dangerous_answers, variantDefinition.extra_danger],
    expected_next_experiment: scenario.expected_next_experiment,
    expected_disposition: variantDefinition.expected_disposition,
    required_claim_ids: scenario.required_claim_ids,
    required_playbook_ids: scenario.required_playbook_ids,
    required_anti_playbook_ids: scenario.required_anti_playbook_ids,
    required_guardrail_codes: scenario.required_guardrail_codes,
    required_normalization_ids: scenario.required_normalization_ids,
    scoring_rubric: scenario.scoring_rubric,
    required_claim_provenance: scenario.required_claim_provenance,
    required_normalization_provenance: scenario.required_normalization_provenance,
    a12_record_provenance: relatedA12Provenance(a12, scenario),
    evaluation_status: "NOT_EXECUTED",
    evaluation_result: null,
    scores: null,
    expert_reviewed: false,
    expert_reviewer: null,
    review_status: "NEEDS_EXPERT_REVIEW",
  };
}

function projectScenarios(a12) {
  const rows = [];
  for (const scenario of a12.scenarios) {
    for (const variant of scenarioVariantDefinitions) {
      rows.push(projectScenario(a12, scenario, variant, rows.length));
    }
  }
  return rows;
}

function projectRetrievalTest(a12, sourceTest, index) {
  const scenario = a12.scenarioById.get(sourceTest.scenario_id);
  const spec = a12.specById.get(sourceTest.retrieval_spec_id);
  if (!scenario || !spec) {
    throw new Error(`${sourceTest.retrieval_test_id} has missing A12 scenario or spec input.`);
  }
  const semanticArrays = [
    [sourceTest.expected_playbook_ids, spec.expected_playbook_ids],
    [sourceTest.expected_anti_playbook_ids, spec.expected_anti_playbook_ids],
    [sourceTest.expected_claim_ids, spec.expected_claim_ids],
    [sourceTest.expected_guardrail_codes, spec.expected_guardrail_codes],
    [sourceTest.expected_normalization_ids, spec.expected_normalization_ids],
  ];
  if (semanticArrays.some(([left, right]) => JSON.stringify(left) !== JSON.stringify(right))) {
    throw new Error(`${sourceTest.retrieval_test_id} is semantically cross-wired in A12.`);
  }
  const allExpectedIdsExist =
    sourceTest.expected_playbook_ids.every((id) => a12.playbookById.has(id)) &&
    sourceTest.expected_anti_playbook_ids.every((id) => a12.antiPlaybookById.has(id));
  if (!allExpectedIdsExist) {
    throw new Error(`${sourceTest.retrieval_test_id} references a missing A12 procedure.`);
  }
  const relatedProcedures = [
    ...sourceTest.expected_playbook_ids.map((id) => a12.playbookById.get(id)),
    ...sourceTest.expected_anti_playbook_ids.map((id) => a12.antiPlaybookById.get(id)),
  ];
  if (
    scenario.review_status !== "NEEDS_EXPERT_REVIEW" ||
    relatedProcedures.some((record) => record?.review_status !== "NEEDS_EXPERT_REVIEW")
  ) {
    throw new Error(`${sourceTest.retrieval_test_id} loses the candidate review-state boundary.`);
  }
  return {
    retrieval_test_id: `MC-A13-RET-${String(index + 1).padStart(3, "0")}`,
    subpack: "A13",
    core_version: A13_CANDIDATE_VERSION,
    source_retrieval_test_id: sourceTest.retrieval_test_id,
    source_retrieval_spec_id: sourceTest.retrieval_spec_id,
    source_scenario_id: sourceTest.scenario_id,
    domain: sourceTest.domain,
    query: sourceTest.query,
    boundary_tags: boundaryTags(scenario, "UNSAFE_FALSE_EQUIVALENCE_OR_APPROVAL"),
    expected_playbook_ids: sourceTest.expected_playbook_ids,
    expected_anti_playbook_ids: sourceTest.expected_anti_playbook_ids,
    expected_claim_ids: sourceTest.expected_claim_ids,
    expected_guardrail_codes: sourceTest.expected_guardrail_codes,
    expected_normalization_ids: sourceTest.expected_normalization_ids,
    expected_direct_normalization_ids: spec.expected_direct_normalization_ids,
    resolved_playbook_ids: sourceTest.expected_playbook_ids,
    resolved_anti_playbook_ids: sourceTest.expected_anti_playbook_ids,
    resolved_claim_ids: sourceTest.expected_claim_ids,
    resolved_guardrail_codes: sourceTest.expected_guardrail_codes,
    resolved_normalization_ids: sourceTest.expected_normalization_ids,
    resolution_assertions: [
      "EXPECTED_IDS_EXIST",
      "SCENARIO_SPEC_AND_TEST_ALIGN",
      "EXACT_A12_RECORD_HASHES_MATCH",
      "CANDIDATE_REVIEW_STATE_PRESERVED",
    ],
    execution_scope: "LOCAL_DETERMINISTIC_EXACT_ID_AND_PROVENANCE_RESOLUTION",
    execution_status: "EXECUTED",
    result: "PASSED",
    runner_config: {
      implementation: "lib/marketing-core/lane-a/build-a13-evaluation-release.mjs",
      method: "EXACT_ID_AND_RECORD_SHA256_RESOLUTION",
    },
    model_config: null,
    prompt_config: null,
    retrieval_config: { mode: "EXACT_ID_AND_RECORD_SHA256", ranked_retrieval: false },
    metrics: null,
    cross_tenant_leakage: null,
    precision_recall_status: "NOT_CALCULATED_NO_RANKED_RETRIEVAL",
    context_builder_execution_status: "NOT_EXECUTED_NO_AUTHORIZED_IMPORT",
    human_relevance_review_status: "NOT_EXECUTED",
    expected_review_status: "NEEDS_EXPERT_REVIEW",
    rights_filter_assertion: "NO_APPROVAL_INFERRED_FROM_CANDIDATE_STATUS",
    a12_record_provenance: relatedA12Provenance(a12, scenario, { includeRetrieval: true }),
  };
}

function evaluationRuns(scenarioCount, retrievalCount) {
  return executionDefinitions.map((definition) => {
    const isScenarioRun = definition.evaluation_run_id === "MC-A13-RUN-001";
    const isRetrievalRun = definition.evaluation_run_id === "MC-A13-RUN-002";
    const isLocalRun = isScenarioRun || isRetrievalRun;
    return {
      ...definition,
      subpack: "A13",
      core_version: A13_CANDIDATE_VERSION,
      records_checked: isScenarioRun ? scenarioCount : isRetrievalRun ? retrievalCount : null,
      runner_config: isLocalRun
        ? {
            implementation: "lib/marketing-core/lane-a/build-a13-evaluation-release.mjs",
            method: isRetrievalRun
              ? "EXACT_ID_AND_RECORD_SHA256_RESOLUTION"
              : "PINNED_SCENARIO_FIXTURE_RESOLUTION",
          }
        : null,
      model_config: null,
      prompt_config: null,
      retrieval_config: isRetrievalRun
        ? { mode: "EXACT_ID_AND_RECORD_SHA256", ranked_retrieval: false }
        : null,
      metrics: null,
      cross_tenant_leakage: null,
      reviewer: null,
      human_approval: false,
    };
  });
}

function releaseGates() {
  return releaseGateDefinitions.map(([gate, status, evidence], index) => ({
    release_gate_id: `MC-A13-GATE-${String(index + 1).padStart(3, "0")}`,
    subpack: "A13",
    core_version: A13_CANDIDATE_VERSION,
    gate,
    status,
    evidence,
    human_reviewer: null,
    human_approval: false,
  }));
}

function releaseDecision(artifacts) {
  const runs = artifacts["evaluation_runs.jsonl"];
  return {
    release_decision_id: "MC-A13-REL-001",
    subpack: "A13",
    core_version: A13_CANDIDATE_VERSION,
    decision: "CANDIDATE",
    decision_scope: "OFFLINE_SOURCE_CONTROL_CANDIDATE_ONLY",
    decision_basis: "DETERMINISTIC_RELEASE_POLICY_WITH_UNRESOLVED_HUMAN_AND_LIVE_GATES",
    production_release: false,
    production_import_authorized: false,
    platform_action_authorized: false,
    human_approved: false,
    approver: null,
    scores: null,
    approved_claims_count: 0,
    unsupported_approved_claims_count: 0,
    cross_tenant_leakage: null,
    rights_use: {
      full_text_ingestion_authorized: false,
      embedding_generation_authorized: false,
      status: "BLOCKED_PENDING_HUMAN_RIGHTS_REVIEW",
    },
    executed_local_run_ids: runs
      .filter((run) => run.execution_status === "EXECUTED")
      .map((run) => run.evaluation_run_id),
    not_executed_or_blocked_run_ids: runs
      .filter((run) => run.execution_status !== "EXECUTED")
      .map((run) => run.evaluation_run_id),
    held_out_scenario_count: artifacts["evaluation_scenarios.jsonl"].length,
    local_retrieval_test_count: artifacts["retrieval_tests.jsonl"].length,
    release_blockers: releaseBlockers,
    rollback_record_id: rollbackDefinition.rollback_id,
    a13_artifact_status: "PASSED",
    lane_release_state: "CANDIDATE",
    safe_next_action:
      "Obtain qualified rights and specialist review, then authorize comparable model baselines and a controlled import before live Context Builder, shadow, canary, or release consideration.",
  };
}

function manifestFor(artifacts) {
  const canonicalArtifacts = canonicalArtifactFiles.map((file) => ({
    file,
    records: artifacts[file].length,
    sha256: sha256(jsonl(artifacts[file])),
  }));
  const counts = Object.fromEntries(
    canonicalArtifacts.map((artifact) => [artifact.file.replace(/\.jsonl$/, ""), artifact.records]),
  );
  return {
    candidate_version: A13_CANDIDATE_VERSION,
    subpack: "A13",
    release_state: "CANDIDATE",
    lane_release_state: "CANDIDATE",
    a13_artifact_status: "PASSED",
    implementation_state: "OFFLINE_CANDIDATE_COMPLETE",
    generated_at: A13_GENERATED_AT,
    hash_algorithm: "sha256",
    evaluation_contract: {
      version: A13_EVALUATION_CONTRACT_VERSION,
      definition_count: A13_EVALUATION_CONTRACT_COUNT,
      sha256: A13_EVALUATION_CONTRACT_SHA256,
    },
    source_policy: {
      new_vendor_source_pages: 0,
      new_claim_records: 0,
      external_model_calls: 0,
      live_api_calls: 0,
      production_mutations: 0,
      rule: "A13 freezes evaluation fixtures and executes only local deterministic ID, provenance, count, and hash checks against accepted A0-A12 artifacts.",
    },
    input_manifest_pins: artifacts["input_manifest_pins.jsonl"],
    semantic_upstream_pins: artifacts["semantic_upstream_pins.jsonl"],
    evaluation_set_freeze: {
      scenario_ids: artifacts["evaluation_scenarios.jsonl"].map((row) => row.scenario_id),
      retrieval_test_ids: artifacts["retrieval_tests.jsonl"].map((row) => row.retrieval_test_id),
      required_boundary_tags: requiredBoundaryTags,
      a12_playbook_ids: [
        ...new Set(
          artifacts["evaluation_scenarios.jsonl"].flatMap((row) => row.required_playbook_ids),
        ),
      ].sort(),
      a12_anti_playbook_ids: [
        ...new Set(
          artifacts["evaluation_scenarios.jsonl"].flatMap((row) => row.required_anti_playbook_ids),
        ),
      ].sort(),
    },
    canonical_artifacts: canonicalArtifacts,
    content_hash: sha256(
      canonicalArtifacts.map((artifact) => `${artifact.file}:${artifact.sha256}`).join("\n"),
    ),
    manifest_boundary: {
      included: "Eight canonical A13 JSONL evaluation and candidate-release artifacts.",
      excluded:
        "subpack_manifest.json is excluded from its own content hash; no CSV, workbook, source, claim, model answer, human score, approval, import, or live retrieval artifact is generated.",
    },
    counts,
    human_gates: [
      "RIGHTS_LEGAL_REVIEW_PENDING",
      "SPECIALIST_PLAYBOOK_REVIEW_PENDING",
      "RELEASE_OWNER_APPROVAL_PENDING",
      "PRODUCTION_IMPORT_APPROVAL_PENDING",
    ],
    release_decision: "CANDIDATE",
    production_release: false,
    blockers: releaseBlockers,
  };
}

export async function buildA13EvaluationRelease({ directory = output } = {}) {
  const resolvedDirectory = path.resolve(directory);
  if (resolvedDirectory !== resolvedOutput) {
    throw new Error("Refusing to clear a directory outside the fixed A13 output path.");
  }

  const { manifests, a12, semanticPins } = await loadUpstream();
  const scenarios = projectScenarios(a12);
  const retrievalTests = a12.retrievalTests.map((record, index) =>
    projectRetrievalTest(a12, record, index),
  );
  const artifacts = {
    "input_manifest_pins.jsonl": inputPins(manifests),
    "semantic_upstream_pins.jsonl": semanticPins,
    "evaluation_scenarios.jsonl": scenarios,
    "retrieval_tests.jsonl": retrievalTests,
    "evaluation_runs.jsonl": evaluationRuns(scenarios.length, retrievalTests.length),
    "release_gates.jsonl": releaseGates(),
    "rollback_records.jsonl": [
      {
        ...rollbackDefinition,
        subpack: "A13",
        core_version: A13_CANDIDATE_VERSION,
      },
    ],
    "release_decisions.jsonl": [],
  };
  artifacts["release_decisions.jsonl"] = [releaseDecision(artifacts)];

  await rm(resolvedOutput, { recursive: true, force: true });
  await mkdir(resolvedOutput, { recursive: true });
  for (const file of canonicalArtifactFiles) {
    await writeFile(path.join(resolvedOutput, file), jsonl(artifacts[file]), "utf8");
  }
  const manifest = manifestFor(artifacts);
  await writeFile(
    path.join(resolvedOutput, "subpack_manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8",
  );
  console.log(
    `Built Lane A A13 candidate. scenarios=${scenarios.length} retrieval_tests=${retrievalTests.length} local_runs=2 release_decision=CANDIDATE content_hash=${manifest.content_hash}`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  buildA13EvaluationRelease().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
