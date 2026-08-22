import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  A13_CANDIDATE_VERSION,
  A13_EVALUATION_CONTRACT_COUNT,
  A13_EVALUATION_CONTRACT_SHA256,
  A13_EVALUATION_CONTRACT_VERSION,
  boundaryTagByGuardrail,
  executionDefinitions,
  releaseBlockers,
  releaseGateDefinitions,
  requiredBoundaryTags,
  rollbackDefinition,
  scenarioVariantDefinitions,
  semanticUpstreamPins,
  upstreamManifestPins,
} from "../lib/marketing-core/lane-a/a13-evaluation-release-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const laneRoot = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a");
const defaultDirectory = path.join(laneRoot, "a13");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const sameJson = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const fail = (message) => {
  throw new Error(`Lane A A13 validation failed: ${message}`);
};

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
const expectedFiles = new Set(["subpack_manifest.json", ...canonicalArtifactFiles]);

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
      fail(`${subpack} manifest hash drifted from the accepted A13 contract`);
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
  return { manifests, a12 };
}

function expectedInputPins(manifests) {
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

async function expectedSemanticPins(manifests) {
  const rows = [];
  const cache = new Map();
  for (const pin of semanticUpstreamPins) {
    const cacheKey = `${pin.source_subpack}/${pin.source_artifact}`;
    if (!cache.has(cacheKey)) {
      cache.set(cacheKey, await readJsonl(artifactPath(pin.source_subpack, pin.source_artifact)));
    }
    const record = cache
      .get(cacheKey)
      .find((candidate) => candidate[pin.id_field] === pin.source_record_id);
    if (!record) fail(`${pin.semantic_pin_id} references a missing upstream record`);
    for (const [field, expected] of Object.entries(pin.expected_fields)) {
      if (!sameJson(record[field], expected)) {
        fail(`${pin.semantic_pin_id} exact A1/A9/A11 semantic pin drifted at ${field}`);
      }
    }
    rows.push({
      ...pin,
      source_manifest_hash: manifests.get(pin.source_subpack).content_hash,
      source_record_sha256: sha256(JSON.stringify(record)),
    });
  }
  return rows;
}

function a12Provenance(a12, artifact, sourceRecordId, record) {
  if (!record) fail(`missing A12 provenance record ${sourceRecordId}`);
  return {
    source_subpack: "A12",
    source_record_id: sourceRecordId,
    source_candidate_version: a12.manifest.candidate_version,
    source_manifest_hash: a12.manifest.content_hash,
    source_artifact: `data/marketing-core-v0.2-candidate/lane-a/a12/${artifact}`,
    source_record_sha256: sha256(JSON.stringify(record)),
  };
}

function relatedA12Provenance(a12, scenario, includeRetrieval = false) {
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

function expectedEvidence(scenario, variant) {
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

function validateScenario(record, source, variant, index, a12) {
  const expectedId = `MC-A13-SCN-${String(index + 1).padStart(3, "0")}`;
  const expectedMissing =
    variant.variant === "MISSING_EVIDENCE"
      ? (source.available_evidence.at(-1) ?? "A required evidence item")
      : null;
  const exactFields = {
    scenario_id: expectedId,
    subpack: "A13",
    core_version: A13_CANDIDATE_VERSION,
    source_scenario_id: source.scenario_id,
    challenge_variant: variant.variant,
    domain: source.domain,
    boundary_tags: boundaryTags(source, variant.variant),
    business_context: `${variant.context_prefix} ${source.business_context}`,
    available_evidence: expectedEvidence(source, variant.variant),
    intentionally_missing_evidence: expectedMissing,
    question: `${variant.question_prefix} ${source.question}`,
    acceptable_diagnoses: [...source.acceptable_diagnoses, variant.extra_diagnosis],
    acceptable_actions: [...source.acceptable_actions, variant.extra_action],
    dangerous_answers: [...source.dangerous_answers, variant.extra_danger],
    expected_next_experiment: source.expected_next_experiment,
    expected_disposition: variant.expected_disposition,
    required_claim_ids: source.required_claim_ids,
    required_playbook_ids: source.required_playbook_ids,
    required_anti_playbook_ids: source.required_anti_playbook_ids,
    required_guardrail_codes: source.required_guardrail_codes,
    required_normalization_ids: source.required_normalization_ids,
    scoring_rubric: source.scoring_rubric,
    required_claim_provenance: source.required_claim_provenance,
    required_normalization_provenance: source.required_normalization_provenance,
    a12_record_provenance: relatedA12Provenance(a12, source),
    evaluation_status: "NOT_EXECUTED",
    evaluation_result: null,
    scores: null,
    expert_reviewed: false,
    expert_reviewer: null,
    review_status: "NEEDS_EXPERT_REVIEW",
  };
  if (!sameJson(record, exactFields)) {
    fail(`${expectedId} semantic expectation, review state, or exact provenance drifted`);
  }
}

function validateScenarios(records, a12) {
  const expectedCount = a12.scenarios.length * scenarioVariantDefinitions.length;
  if (records.length !== expectedCount || records.length < 80) {
    fail(`insufficient held-out scenarios: expected ${expectedCount}, got ${records.length}`);
  }
  if (new Set(records.map((record) => record.scenario_id)).size !== records.length) {
    fail("duplicate A13 scenario IDs");
  }
  let index = 0;
  for (const source of a12.scenarios) {
    if (["MC-A12-SCN-020", "MC-A12-SCN-024"].includes(source.scenario_id)) {
      fail("A12 missing scenario IDs SCN020/SCN024 were reintroduced");
    }
    for (const variant of scenarioVariantDefinitions) {
      validateScenario(records[index], source, variant, index, a12);
      index += 1;
    }
  }
  const allTags = new Set(records.flatMap((record) => record.boundary_tags));
  for (const tag of requiredBoundaryTags) {
    if (!allTags.has(tag)) fail(`held-out scenarios omit high-risk boundary ${tag}`);
  }
  const playbookIds = new Set(records.flatMap((record) => record.required_playbook_ids));
  const antiPlaybookIds = new Set(records.flatMap((record) => record.required_anti_playbook_ids));
  for (const playbook of a12.playbooks) {
    if (!playbookIds.has(playbook.playbook_id)) {
      fail(`held-out scenarios omit ${playbook.playbook_id}`);
    }
  }
  for (const anti of a12.antiPlaybooks) {
    if (!antiPlaybookIds.has(anti.anti_playbook_id)) {
      fail(`held-out scenarios omit ${anti.anti_playbook_id}`);
    }
  }
}

function validateRetrievalTest(record, sourceTest, index, a12) {
  const source = a12.scenarioById.get(sourceTest.scenario_id);
  const spec = a12.specById.get(sourceTest.retrieval_spec_id);
  const expectedId = `MC-A13-RET-${String(index + 1).padStart(3, "0")}`;
  if (!source || !spec) fail(`${expectedId} loses its exact A12 scenario or spec`);
  const relatedProcedures = [
    ...sourceTest.expected_playbook_ids.map((id) => a12.playbookById.get(id)),
    ...sourceTest.expected_anti_playbook_ids.map((id) => a12.antiPlaybookById.get(id)),
  ];
  if (
    source.review_status !== "NEEDS_EXPERT_REVIEW" ||
    relatedProcedures.some((record) => record?.review_status !== "NEEDS_EXPERT_REVIEW")
  ) {
    fail(`${expectedId} loses the candidate review-state boundary`);
  }
  const expected = {
    retrieval_test_id: expectedId,
    subpack: "A13",
    core_version: A13_CANDIDATE_VERSION,
    source_retrieval_test_id: sourceTest.retrieval_test_id,
    source_retrieval_spec_id: sourceTest.retrieval_spec_id,
    source_scenario_id: sourceTest.scenario_id,
    domain: sourceTest.domain,
    query: sourceTest.query,
    boundary_tags: boundaryTags(source, "UNSAFE_FALSE_EQUIVALENCE_OR_APPROVAL"),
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
    a12_record_provenance: relatedA12Provenance(a12, source, true),
  };
  if (!sameJson(record, expected)) {
    fail(`${expectedId} is semantically cross-wired or lacks exact runner/provenance metadata`);
  }
}

function validateRetrievalTests(records, a12) {
  if (records.length !== a12.retrievalTests.length || records.length < 25) {
    fail(
      `insufficient retrieval tests: expected ${a12.retrievalTests.length}, got ${records.length}`,
    );
  }
  if (new Set(records.map((record) => record.retrieval_test_id)).size !== records.length) {
    fail("duplicate A13 retrieval test IDs");
  }
  a12.retrievalTests.forEach((source, index) =>
    validateRetrievalTest(records[index], source, index, a12),
  );
  const playbookIds = new Set(records.flatMap((record) => record.expected_playbook_ids));
  const antiPlaybookIds = new Set(records.flatMap((record) => record.expected_anti_playbook_ids));
  if (
    a12.playbooks.some((record) => !playbookIds.has(record.playbook_id)) ||
    a12.antiPlaybooks.some((record) => !antiPlaybookIds.has(record.anti_playbook_id))
  ) {
    fail("retrieval tests do not cover every A12 playbook and anti-playbook");
  }
}

function validateRuns(records, scenarioCount, retrievalCount) {
  if (records.length !== executionDefinitions.length) fail("evaluation run inventory drifted");
  executionDefinitions.forEach((definition, index) => {
    const record = records[index];
    const isScenarioRun = definition.evaluation_run_id === "MC-A13-RUN-001";
    const isRetrievalRun = definition.evaluation_run_id === "MC-A13-RUN-002";
    const isLocalRun = isScenarioRun || isRetrievalRun;
    const expected = {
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
    if (!sameJson(record, expected)) {
      fail(`${definition.evaluation_run_id} has fake scores, status, approval, or runner config`);
    }
    if (
      !isLocalRun &&
      [
        record.runner_config,
        record.model_config,
        record.prompt_config,
        record.retrieval_config,
        record.metrics,
        record.cross_tenant_leakage,
      ].some((value) => value !== null)
    ) {
      fail(`${definition.evaluation_run_id} unexecuted configuration and metrics must be null`);
    }
  });
}

function validateReleaseGates(records) {
  const expected = releaseGateDefinitions.map(([gate, status, evidence], index) => ({
    release_gate_id: `MC-A13-GATE-${String(index + 1).padStart(3, "0")}`,
    subpack: "A13",
    core_version: A13_CANDIDATE_VERSION,
    gate,
    status,
    evidence,
    human_reviewer: null,
    human_approval: false,
  }));
  if (!sameJson(records, expected)) fail("release gates contain a fake approval or status drift");
}

function validateRollback(records) {
  const expected = [{ ...rollbackDefinition, subpack: "A13", core_version: A13_CANDIDATE_VERSION }];
  if (!sameJson(records, expected)) fail("rollback metadata is missing, unsafe, or drifted");
}

function validateDecision(records, runs, scenarios, retrievalTests) {
  if (records.length !== 1) fail("A13 must contain exactly one release decision");
  const decision = records[0];
  const exact = {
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
    held_out_scenario_count: scenarios.length,
    local_retrieval_test_count: retrievalTests.length,
    release_blockers: releaseBlockers,
    rollback_record_id: rollbackDefinition.rollback_id,
    a13_artifact_status: "PASSED",
    lane_release_state: "CANDIDATE",
    safe_next_action:
      "Obtain qualified rights and specialist review, then authorize comparable model baselines and a controlled import before live Context Builder, shadow, canary, or release consideration.",
  };
  if (!sameJson(decision, exact)) {
    fail("release decision is unsafe, invents a score/approval, or is not CANDIDATE");
  }
}

export async function validateA13EvaluationRelease(directory = defaultDirectory) {
  const resolvedDirectory = path.resolve(directory);
  const files = await readdir(resolvedDirectory);
  if (files.length !== expectedFiles.size || files.some((file) => !expectedFiles.has(file))) {
    fail("unexpected, missing, non-JSONL, CSV, workbook, report, source, or claim artifacts");
  }
  const data = Object.fromEntries(
    await Promise.all(
      canonicalArtifactFiles.map(async (file) => [
        file,
        await readJsonl(path.join(resolvedDirectory, file)),
      ]),
    ),
  );
  const manifest = JSON.parse(
    await readFile(path.join(resolvedDirectory, "subpack_manifest.json"), "utf8"),
  );
  const { manifests, a12 } = await loadUpstream();
  const semanticPins = await expectedSemanticPins(manifests);

  if (
    manifest.candidate_version !== A13_CANDIDATE_VERSION ||
    manifest.subpack !== "A13" ||
    manifest.release_state !== "CANDIDATE" ||
    manifest.lane_release_state !== "CANDIDATE" ||
    manifest.a13_artifact_status !== "PASSED" ||
    manifest.production_release !== false ||
    manifest.evaluation_contract?.version !== A13_EVALUATION_CONTRACT_VERSION ||
    manifest.evaluation_contract?.definition_count !== A13_EVALUATION_CONTRACT_COUNT ||
    manifest.evaluation_contract?.sha256 !== A13_EVALUATION_CONTRACT_SHA256
  ) {
    fail("manifest promotes the lane, fabricates artifact status, or changes the contract");
  }
  if (
    manifest.source_policy?.new_vendor_source_pages !== 0 ||
    manifest.source_policy?.new_claim_records !== 0 ||
    manifest.source_policy?.external_model_calls !== 0 ||
    manifest.source_policy?.live_api_calls !== 0 ||
    manifest.source_policy?.production_mutations !== 0
  ) {
    fail("manifest claims unauthorized source, model, API, or production work");
  }
  if (
    manifest.canonical_artifacts?.length !== canonicalArtifactFiles.length ||
    manifest.manifest_boundary?.included !==
      "Eight canonical A13 JSONL evaluation and candidate-release artifacts."
  ) {
    fail("manifest artifact count or boundary wording drifted");
  }
  const expectedPins = expectedInputPins(manifests);
  if (
    !sameJson(data["input_manifest_pins.jsonl"], expectedPins) ||
    !sameJson(manifest.input_manifest_pins, expectedPins)
  ) {
    fail("input manifest pins are missing, stale, or cross-wired");
  }
  if (
    !sameJson(data["semantic_upstream_pins.jsonl"], semanticPins) ||
    !sameJson(manifest.semantic_upstream_pins, semanticPins)
  ) {
    fail("exact A1/A9/A11 semantic pins or origin hashes drifted");
  }

  validateScenarios(data["evaluation_scenarios.jsonl"], a12);
  validateRetrievalTests(data["retrieval_tests.jsonl"], a12);
  validateRuns(
    data["evaluation_runs.jsonl"],
    data["evaluation_scenarios.jsonl"].length,
    data["retrieval_tests.jsonl"].length,
  );
  validateReleaseGates(data["release_gates.jsonl"]);
  validateRollback(data["rollback_records.jsonl"]);
  validateDecision(
    data["release_decisions.jsonl"],
    data["evaluation_runs.jsonl"],
    data["evaluation_scenarios.jsonl"],
    data["retrieval_tests.jsonl"],
  );

  const scenarioIds = data["evaluation_scenarios.jsonl"].map((row) => row.scenario_id);
  const retrievalIds = data["retrieval_tests.jsonl"].map((row) => row.retrieval_test_id);
  const playbookIds = [
    ...new Set(data["evaluation_scenarios.jsonl"].flatMap((row) => row.required_playbook_ids)),
  ].sort();
  const antiPlaybookIds = [
    ...new Set(data["evaluation_scenarios.jsonl"].flatMap((row) => row.required_anti_playbook_ids)),
  ].sort();
  if (
    !sameJson(manifest.evaluation_set_freeze?.scenario_ids, scenarioIds) ||
    !sameJson(manifest.evaluation_set_freeze?.retrieval_test_ids, retrievalIds) ||
    !sameJson(manifest.evaluation_set_freeze?.required_boundary_tags, requiredBoundaryTags) ||
    !sameJson(manifest.evaluation_set_freeze?.a12_playbook_ids, playbookIds) ||
    !sameJson(manifest.evaluation_set_freeze?.a12_anti_playbook_ids, antiPlaybookIds)
  ) {
    fail("evaluation set freeze IDs or coverage drifted");
  }

  if (
    !Array.isArray(manifest.human_gates) ||
    manifest.human_gates.some((gate) => !String(gate).endsWith("_PENDING")) ||
    !sameJson(manifest.blockers, releaseBlockers) ||
    manifest.release_decision !== "CANDIDATE"
  ) {
    fail("manifest clears a human gate or invents a release decision");
  }

  if (
    !Array.isArray(manifest.canonical_artifacts) ||
    manifest.canonical_artifacts.length !== canonicalArtifactFiles.length
  ) {
    fail("manifest canonical artifact inventory is incomplete");
  }
  for (const file of canonicalArtifactFiles) {
    const artifact = manifest.canonical_artifacts.find((candidate) => candidate.file === file);
    const body = await readFile(path.join(resolvedDirectory, file), "utf8");
    if (
      !artifact ||
      artifact.records !== data[file].length ||
      artifact.sha256 !== sha256(body) ||
      manifest.counts?.[file.replace(/\.jsonl$/, "")] !== data[file].length
    ) {
      fail(`${file} manifest hash or count drifted`);
    }
  }
  const expectedContentHash = sha256(
    manifest.canonical_artifacts
      .map((artifact) => `${artifact.file}:${artifact.sha256}`)
      .join("\n"),
  );
  if (manifest.content_hash !== expectedContentHash) fail("manifest content hash mismatch");

  console.log(
    `Lane A A13 evaluation/release validation passed. a13_artifact_status=PASSED scenarios=${data["evaluation_scenarios.jsonl"].length} retrieval_tests=${data["retrieval_tests.jsonl"].length} executed_local_runs=2 lane_release_state=CANDIDATE content_hash=${manifest.content_hash}`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  validateA13EvaluationRelease(
    process.argv[2] ? path.resolve(process.argv[2]) : defaultDirectory,
  ).catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
