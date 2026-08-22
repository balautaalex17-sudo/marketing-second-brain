import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  A12_CANDIDATE_VERSION,
  A12_EXPIRY,
  A12_PLAYBOOKS_CONTRACT_COUNT,
  A12_PLAYBOOKS_CONTRACT_SHA256,
  A12_PLAYBOOKS_CONTRACT_VERSION,
  antiPlaybookDefinitions,
  playbookDefinitions,
  playbookStepSupportDefinitions,
  requiredDomains,
  requiredGuardrailCodes,
  retrievalSpecDefinitions,
  scenarioDefinitions,
  upstreamManifestPins,
} from "../lib/marketing-core/lane-a/a12-playbooks-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const laneRoot = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a");
const defaultDirectory = path.join(laneRoot, "a12");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const canonicalArtifactFiles = [
  "input_manifest_pins.jsonl",
  "playbooks.jsonl",
  "anti_playbooks.jsonl",
  "held_out_scenarios.jsonl",
  "retrieval_specs.jsonl",
  "retrieval_tests.jsonl",
];
const expectedFiles = new Set(["subpack_manifest.json", ...canonicalArtifactFiles]);
const playbookFields = [
  "playbook_id",
  "name",
  "version",
  "domain",
  "description",
  "applies_when",
  "does_not_apply_when",
  "prerequisites",
  "required_information",
  "diagnostic_steps",
  "recommended_actions",
  "prohibited_actions",
  "success_metrics",
  "scale_conditions",
  "stop_conditions",
  "exceptions",
  "failure_modes",
  "supporting_claim_ids",
  "contradicting_claim_ids",
  "evidence_quality",
  "confidence",
  "review_status",
  "expires_at",
  "expert_reviewer",
];
const antiFields = [
  "anti_playbook_id",
  "popular_advice",
  "common_misuse",
  "fails_when",
  "dangerous_interpretations",
  "contradicting_evidence",
  "products_or_contexts_where_it_failed",
  "warning_signals",
  "safer_alternative",
  "supporting_claim_ids",
  "review_status",
];

function fail(message) {
  throw new Error(message);
}

function sameJson(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function unique(values) {
  return new Set(values).size === values.length;
}

async function readJsonl(filePath) {
  const body = await readFile(filePath, "utf8");
  if (!body.endsWith("\n")) fail(`${path.basename(filePath)} must end with a newline`);
  return body
    .trim()
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

async function readJsonlIfPresent(filePath) {
  try {
    return await readJsonl(filePath);
  } catch (error) {
    if (error?.code === "ENOENT") return [];
    throw error;
  }
}

function artifactPath(subpack, artifact) {
  return path.join(laneRoot, subpack.toLowerCase(), artifact);
}

function sourceSubpackFromId(id) {
  const match = /^MC-(A\d+)-/.exec(id);
  if (!match) fail(`Cannot derive source subpack from ${id}`);
  return match[1];
}

async function loadUpstream() {
  const packs = new Map();
  for (const [subpack, expectedHash] of upstreamManifestPins) {
    const manifest = JSON.parse(
      await readFile(artifactPath(subpack, "subpack_manifest.json"), "utf8"),
    );
    if (manifest.content_hash !== expectedHash) {
      fail(`${subpack} manifest hash drifted from A12's accepted pin`);
    }
    const claims = await readJsonlIfPresent(artifactPath(subpack, "claims.jsonl"));
    packs.set(subpack, {
      manifest,
      claims: new Map(claims.map((claim) => [claim.claim_id, claim])),
    });
  }
  const a11 = packs.get("A11");
  const guardrails = await readJsonl(artifactPath("A11", "normalization_guardrails.jsonl"));
  const eventMappings = await readJsonl(artifactPath("A11", "event_mappings.jsonl"));
  a11.guardrails = new Map(guardrails.map((record) => [record.guardrail_id, record]));
  a11.normalizations = new Map([
    ...guardrails.map((record) => [
      record.guardrail_id,
      { artifact: "normalization_guardrails.jsonl", record },
    ]),
    ...eventMappings.map((record) => [
      record.normalization_id,
      { artifact: "event_mappings.jsonl", record },
    ]),
  ]);
  return packs;
}

function expectedClaimProvenance(packs, claimId) {
  const sourceSubpack = sourceSubpackFromId(claimId);
  const pack = packs.get(sourceSubpack);
  const claim = pack?.claims.get(claimId);
  if (!claim) fail(`A12 references a missing upstream claim ${claimId}`);
  return {
    source_subpack: sourceSubpack,
    source_record_id: claimId,
    source_candidate_version: pack.manifest.candidate_version,
    source_manifest_hash: pack.manifest.content_hash,
    source_artifact: `data/marketing-core-v0.2-candidate/lane-a/${sourceSubpack.toLowerCase()}/claims.jsonl`,
    provider_source_id: claim.source_id ?? null,
    claim_statement: claim.statement,
    claim_expiry: claim.expires_at ?? claim.expiry_date ?? null,
  };
}

function expectedNormalizationProvenance(packs, normalizationId) {
  const entry = packs.get("A11")?.normalizations?.get(normalizationId);
  if (!entry) fail(`A12 references missing A11 normalization ${normalizationId}`);
  const { artifact, record } = entry;
  const manifest = packs.get("A11").manifest;
  return {
    source_subpack: "A11",
    source_record_id: normalizationId,
    source_candidate_version: manifest.candidate_version,
    source_manifest_hash: manifest.content_hash,
    source_artifact: `data/marketing-core-v0.2-candidate/lane-a/a11/${artifact}`,
    guardrail_code: record.code ?? null,
    guardrail_rule: record.rule ?? record.guardrail ?? null,
    normalization_record: record,
    normalization_upstream_provenance: record.upstream_provenance,
  };
}

function checkProvenance(packs, claimIds, normalizationIds, claimRows, normalizationRows, label) {
  if (
    !sameJson(
      claimRows,
      claimIds.map((claimId) => expectedClaimProvenance(packs, claimId)),
    )
  ) {
    fail(`${label} loses exact upstream claim provenance`);
  }
  if (
    !sameJson(
      normalizationRows,
      normalizationIds.map((normalizationId) =>
        expectedNormalizationProvenance(packs, normalizationId),
      ),
    )
  ) {
    fail(`${label} loses exact A11 normalization provenance`);
  }
}

function validateShopifyCheckoutBoundary(normalizationIds, normalizationRows, label) {
  const checkoutId = "MC-A11-EMAP-042";
  const row = normalizationRows.find((candidate) => candidate.source_record_id === checkoutId);
  const mapping = row?.normalization_record;
  if (
    !normalizationIds.includes(checkoutId) ||
    !row ||
    row.source_artifact !== "data/marketing-core-v0.2-candidate/lane-a/a11/event_mappings.jsonl" ||
    mapping?.platform_or_system !== "Shopify" ||
    mapping?.provider_term !== "checkout lifecycle stage before Order" ||
    mapping?.upstream_commerce_state !== "CHECKOUT_STARTED" ||
    mapping?.canonical_type !== "NONE" ||
    mapping?.canonical_id !== null
  ) {
    fail(`${label} loses the Shopify pre-Order checkout boundary`);
  }
}

function textOf(value) {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(textOf).join(" ");
  if (value && typeof value === "object") return Object.values(value).map(textOf).join(" ");
  return "";
}

function checkCandidateLanguage(record, label) {
  const text = textOf({
    description: record.description,
    actions: record.recommended_actions,
    metrics: record.success_metrics,
    scale: record.scale_conditions,
    anti: record.popular_advice,
    alternative: record.safer_alternative,
  });
  if (/\b(?:guarantee|guaranteed|guarantees|always|never|universally|best)\b/i.test(text)) {
    fail(`${label} contains an outcome guarantee or universal advice`);
  }
  if (
    /\b(?:will|can)\s+(?:increase|improve|deliver|ensure|prove|cause|rank|index|place)\b/i.test(
      text,
    )
  ) {
    fail(`${label} promises an outcome`);
  }
  if (/\b(?:CAC|LTV|ROAS|profit(?:ability)?)\b/i.test(text)) {
    fail(`${label} introduces unsupported economics advice`);
  }
  if (/\b\d+(?:\.\d+)?\s*(?:%|days?|weeks?|months?)\b/i.test(text)) {
    fail(`${label} introduces an unsupported numeric threshold`);
  }
}

function validateStepSupport(record, packs) {
  const expectedFields = [
    "diagnostic_steps",
    "recommended_actions",
    "success_metrics",
    "scale_conditions",
    "stop_conditions",
  ];
  if (!Array.isArray(record.step_support) || record.step_support.length !== expectedFields.length) {
    fail(`${record.playbook_id} is missing step-level provenance`);
  }
  const expectedByField = playbookStepSupportDefinitions[record.playbook_id];
  if (!expectedByField) fail(`${record.playbook_id} lacks explicit per-step support definitions`);
  for (const field of expectedFields) {
    const expectedSteps = record[field];
    const entry = record.step_support.find((candidate) => candidate.field === field);
    const expectedSupport = expectedByField[field];
    if (
      !entry ||
      !Array.isArray(entry.steps) ||
      entry.steps.length !== expectedSteps.length ||
      !Array.isArray(expectedSupport) ||
      expectedSupport.length !== expectedSteps.length
    ) {
      fail(`${record.playbook_id} has incomplete ${field} support`);
    }
    entry.steps.forEach((step, index) => {
      if (
        step.description !== expectedSteps[index] ||
        !sameJson(step.supporting_claim_ids, expectedSupport[index].supporting_claim_ids) ||
        !sameJson(
          step.supporting_normalization_ids,
          expectedSupport[index].supporting_normalization_ids,
        )
      ) {
        fail(`${record.playbook_id} has a semantic or provenance cross-wire in ${field}`);
      }
      if (
        !Array.isArray(step.supporting_claim_ids) ||
        !Array.isArray(step.supporting_normalization_ids) ||
        step.supporting_claim_ids.length + step.supporting_normalization_ids.length < 1 ||
        !step.supporting_claim_ids.every((id) => record.supporting_claim_ids.includes(id)) ||
        !step.supporting_normalization_ids.every((id) =>
          record.supporting_normalization_ids.includes(id),
        )
      ) {
        fail(`${record.playbook_id} has unsupported or detached ${field} step support`);
      }
      checkProvenance(
        packs,
        step.supporting_claim_ids,
        step.supporting_normalization_ids,
        step.supporting_claim_provenance,
        step.supporting_normalization_provenance,
        `${record.playbook_id} ${field} step ${index + 1}`,
      );
    });
  }
}

function checkRequiredArray(record, field, label) {
  if (!Array.isArray(record[field]) || record[field].length === 0) {
    fail(`${label} lacks ${field}`);
  }
}

function checkExpiry(record, packs) {
  const expiry = Date.parse(record.expires_at);
  if (!Number.isFinite(expiry) || record.expires_at !== A12_EXPIRY) {
    fail(`${record.playbook_id ?? record.anti_playbook_id} has invalid candidate expiry`);
  }
  const sourceExpiries = record.supporting_claim_ids
    .map((claimId) => expectedClaimProvenance(packs, claimId).claim_expiry)
    .filter(Boolean)
    .map((value) => Date.parse(value));
  if (sourceExpiries.length === 0 || expiry > Math.min(...sourceExpiries)) {
    fail(`${record.playbook_id ?? record.anti_playbook_id} outlives its earliest supporting claim`);
  }
}

function validatePlaybook(record, definition, packs) {
  if (!record) fail(`missing ${definition.playbook_id}`);
  for (const [key, value] of Object.entries(definition)) {
    if (!sameJson(record[key], value))
      fail(`${definition.playbook_id} semantic contract drifted at ${key}`);
  }
  for (const field of playbookFields) {
    if (!(field in record)) fail(`${record.playbook_id} lacks required ${field}`);
  }
  for (const field of [
    "applies_when",
    "does_not_apply_when",
    "prerequisites",
    "required_information",
    "diagnostic_steps",
    "recommended_actions",
    "prohibited_actions",
    "success_metrics",
    "scale_conditions",
    "stop_conditions",
    "exceptions",
    "failure_modes",
  ]) {
    checkRequiredArray(record, field, record.playbook_id);
  }
  if (
    record.subpack !== "A12" ||
    record.version !== A12_CANDIDATE_VERSION ||
    record.review_status !== "NEEDS_EXPERT_REVIEW" ||
    record.expert_reviewer !== null ||
    record.execution_status !== "NOT_EXECUTED"
  ) {
    fail(`${record.playbook_id} fabricates review, approval, or execution`);
  }
  if (
    !Array.isArray(record.supporting_claim_ids) ||
    record.supporting_claim_ids.length < 2 ||
    record.supporting_claim_ids.length > 5 ||
    !unique(record.supporting_claim_ids) ||
    !Array.isArray(record.supporting_normalization_ids) ||
    record.supporting_normalization_ids.length < 1 ||
    !unique(record.supporting_normalization_ids)
  ) {
    fail(`${record.playbook_id} has insufficient or duplicated support`);
  }
  if (
    record.supporting_claim_ids.includes("MC-A1-CLM-003") &&
    (record.playbook_id !== "MC-A12-PBK-005" || record.domain !== "EXPERIMENT_READINESS")
  ) {
    fail("MC-A1-CLM-003 may support only A12 experiment-readiness mechanics");
  }
  checkProvenance(
    packs,
    record.supporting_claim_ids,
    record.supporting_normalization_ids,
    record.supporting_claim_provenance,
    record.supporting_normalization_provenance,
    record.playbook_id,
  );
  if (record.playbook_id === "MC-A12-PBK-011") {
    validateShopifyCheckoutBoundary(
      record.supporting_normalization_ids,
      record.supporting_normalization_provenance,
      record.playbook_id,
    );
  }
  validateStepSupport(record, packs);
  checkExpiry(record, packs);
  checkCandidateLanguage(record, record.playbook_id);
}

function validateAntiPlaybook(record, definition, packs) {
  if (!record) fail(`missing ${definition.anti_playbook_id}`);
  for (const [key, value] of Object.entries(definition)) {
    if (!sameJson(record[key], value))
      fail(`${definition.anti_playbook_id} semantic contract drifted at ${key}`);
  }
  for (const field of antiFields) {
    if (!(field in record)) fail(`${record.anti_playbook_id} lacks required ${field}`);
  }
  for (const field of [
    "fails_when",
    "dangerous_interpretations",
    "products_or_contexts_where_it_failed",
    "warning_signals",
  ]) {
    checkRequiredArray(record, field, record.anti_playbook_id);
  }
  if (
    record.subpack !== "A12" ||
    record.version !== A12_CANDIDATE_VERSION ||
    record.review_status !== "NEEDS_EXPERT_REVIEW" ||
    record.expert_reviewer !== null ||
    record.execution_status !== "NOT_EXECUTED"
  ) {
    fail(`${record.anti_playbook_id} fabricates review, approval, or execution`);
  }
  if (
    record.supporting_claim_ids.length < 2 ||
    record.supporting_claim_ids.length > 5 ||
    !unique(record.supporting_claim_ids) ||
    record.supporting_normalization_ids.length < 1 ||
    !unique(record.supporting_normalization_ids)
  ) {
    fail(`${record.anti_playbook_id} has insufficient or duplicated support`);
  }
  checkProvenance(
    packs,
    record.supporting_claim_ids,
    record.supporting_normalization_ids,
    record.supporting_claim_provenance,
    record.supporting_normalization_provenance,
    record.anti_playbook_id,
  );
  if (record.anti_playbook_id === "MC-A12-ANTI-007") {
    validateShopifyCheckoutBoundary(
      record.supporting_normalization_ids,
      record.supporting_normalization_provenance,
      record.anti_playbook_id,
    );
  }
  checkExpiry(record, packs);
  checkCandidateLanguage(record, record.anti_playbook_id);
}

function validateScenario(record, definition, packs, playbooks, antiPlaybooks) {
  if (!record) fail(`missing ${definition.scenario_id}`);
  for (const [key, value] of Object.entries(definition)) {
    if (!sameJson(record[key], value))
      fail(`${definition.scenario_id} semantic scenario contract drifted at ${key}`);
  }
  if (
    record.subpack !== "A12" ||
    record.execution_status !== "NOT_EXECUTED" ||
    record.expert_reviewed !== false ||
    record.review_status !== "NEEDS_EXPERT_REVIEW"
  ) {
    fail(`${record.scenario_id} fabricates held-out execution or review`);
  }
  if (
    !record.required_playbook_ids.every((id) => playbooks.has(id)) ||
    !record.required_anti_playbook_ids.every((id) => antiPlaybooks.has(id)) ||
    !record.required_guardrail_codes.every((code) => requiredGuardrailCodes.includes(code))
  ) {
    fail(`${record.scenario_id} has a semantic playbook, anti-playbook, or guardrail cross-wire`);
  }
  const guardrailNormalizedIds = record.required_guardrail_codes.map((code) => {
    const guardrail = [...packs.get("A11").guardrails.values()].find(
      (candidate) => candidate.code === code,
    );
    if (!guardrail) fail(`${record.scenario_id} has an unknown A11 guardrail code`);
    return guardrail.guardrail_id;
  });
  checkProvenance(
    packs,
    record.required_claim_ids,
    [...record.required_normalization_ids, ...guardrailNormalizedIds],
    record.required_claim_provenance,
    record.required_normalization_provenance,
    record.scenario_id,
  );
  if (record.scenario_id === "MC-A12-SCN-025") {
    validateShopifyCheckoutBoundary(
      [...record.required_normalization_ids, ...guardrailNormalizedIds],
      record.required_normalization_provenance,
      record.scenario_id,
    );
  }
}

function validateRetrievalSpec(record, definition, packs, playbooks, antiPlaybooks) {
  if (!record) fail(`missing ${definition.retrieval_spec_id}`);
  for (const [key, value] of Object.entries(definition)) {
    if (!sameJson(record[key], value))
      fail(`${definition.retrieval_spec_id} semantic retrieval contract drifted at ${key}`);
  }
  const expectedGuardrailNormalizationIds = definition.expected_guardrail_codes.map((code) => {
    const guardrail = [...packs.get("A11").guardrails.values()].find(
      (candidate) => candidate.code === code,
    );
    if (!guardrail) fail(`${definition.retrieval_spec_id} references an unknown A11 guardrail`);
    return guardrail.guardrail_id;
  });
  if (
    !sameJson(
      record.expected_direct_normalization_ids,
      definition.expected_direct_normalization_ids,
    ) ||
    !sameJson(record.expected_normalization_ids, [
      ...definition.expected_direct_normalization_ids,
      ...expectedGuardrailNormalizationIds,
    ]) ||
    !record.expected_playbook_ids.every((id) => playbooks.has(id)) ||
    !record.expected_anti_playbook_ids.every((id) => antiPlaybooks.has(id)) ||
    record.execution_status !== "NOT_EXECUTED" ||
    record.review_status !== "NEEDS_EXPERT_REVIEW"
  ) {
    fail(`${definition.retrieval_spec_id} has an execution, semantic, or provenance cross-wire`);
  }
  checkProvenance(
    packs,
    record.expected_claim_ids,
    record.expected_normalization_ids,
    record.supporting_claim_provenance,
    record.supporting_normalization_provenance,
    record.retrieval_spec_id,
  );
  if (record.retrieval_spec_id === "MC-A12-RSP-025") {
    validateShopifyCheckoutBoundary(
      record.expected_normalization_ids,
      record.supporting_normalization_provenance,
      record.retrieval_spec_id,
    );
  }
}

function validateRetrievalTest(record, scenario, specs) {
  if (!record || record.retrieval_test_id !== scenario.scenario_id.replace("SCN", "RET")) {
    fail(`${scenario.scenario_id} lacks its aligned retrieval test`);
  }
  const spec = specs.get(record.retrieval_spec_id);
  if (
    !spec ||
    record.subpack !== "A12" ||
    record.query !== scenario.question ||
    !sameJson(record.expected_playbook_ids, scenario.required_playbook_ids) ||
    !sameJson(record.expected_anti_playbook_ids, scenario.required_anti_playbook_ids) ||
    !sameJson(record.expected_claim_ids, scenario.required_claim_ids) ||
    !sameJson(record.expected_guardrail_codes, scenario.required_guardrail_codes) ||
    !sameJson(record.expected_normalization_ids, spec.expected_normalization_ids) ||
    record.execution_status !== "NOT_EXECUTED" ||
    record.review_status !== "NEEDS_EXPERT_REVIEW" ||
    record.retrieval_spec_id !== scenario.scenario_id.replace("SCN", "RSP") ||
    !sameJson(spec.expected_playbook_ids, scenario.required_playbook_ids) ||
    !sameJson(spec.expected_anti_playbook_ids, scenario.required_anti_playbook_ids) ||
    !sameJson(spec.expected_claim_ids, scenario.required_claim_ids) ||
    !sameJson(spec.expected_direct_normalization_ids, scenario.required_normalization_ids) ||
    !sameJson(spec.expected_guardrail_codes, scenario.required_guardrail_codes)
  ) {
    fail(`${scenario.scenario_id} retrieval test is semantically cross-wired`);
  }
}

export async function validateA12Playbooks(directory = defaultDirectory) {
  const resolvedDirectory = path.resolve(directory);
  const files = await readdir(resolvedDirectory);
  if (files.length !== expectedFiles.size || files.some((file) => !expectedFiles.has(file))) {
    fail(
      "A12 has unexpected, missing, non-JSONL, CSV, workbook, report, source, or claim artifacts",
    );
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
  const packs = await loadUpstream();

  if (
    manifest.candidate_version !== A12_CANDIDATE_VERSION ||
    manifest.subpack !== "A12" ||
    manifest.release_state !== "CANDIDATE" ||
    manifest.playbook_contract?.version !== A12_PLAYBOOKS_CONTRACT_VERSION ||
    manifest.playbook_contract?.definition_count !== A12_PLAYBOOKS_CONTRACT_COUNT ||
    manifest.playbook_contract?.sha256 !== A12_PLAYBOOKS_CONTRACT_SHA256 ||
    manifest.source_policy?.new_vendor_source_pages !== 0 ||
    manifest.source_policy?.new_claim_records !== 0
  ) {
    fail(
      "A12 manifest promotes a candidate, changes the contract, or introduces source/claim scope",
    );
  }
  if (manifest.human_gates?.some((gate) => !String(gate).endsWith("_PENDING"))) {
    fail("A12 clears a human gate without a human record");
  }

  const expectedPins = upstreamManifestPins.map(([subpack]) => {
    const pack = packs.get(subpack);
    return {
      input_pin_id: `MC-A12-INP-${subpack}`,
      subpack: "A12",
      source_subpack: subpack,
      source_record_id: "subpack_manifest",
      source_candidate_version: pack.manifest.candidate_version,
      source_manifest_hash: pack.manifest.content_hash,
      source_artifact: `data/marketing-core-v0.2-candidate/lane-a/${subpack.toLowerCase()}/subpack_manifest.json`,
      accepted_status: "PASSED",
    };
  });
  if (
    !sameJson(data["input_manifest_pins.jsonl"], expectedPins) ||
    !sameJson(manifest.input_manifest_pins, expectedPins)
  ) {
    fail("A12 input manifest pins are missing, stale, or semantically cross-wired");
  }

  const playbooks = new Map(data["playbooks.jsonl"].map((record) => [record.playbook_id, record]));
  const antiPlaybooks = new Map(
    data["anti_playbooks.jsonl"].map((record) => [record.anti_playbook_id, record]),
  );
  const scenarios = new Map(
    data["held_out_scenarios.jsonl"].map((record) => [record.scenario_id, record]),
  );
  const retrievalSpecs = new Map(
    data["retrieval_specs.jsonl"].map((record) => [record.retrieval_spec_id, record]),
  );
  const retrievalTests = new Map(
    data["retrieval_tests.jsonl"].map((record) => [record.scenario_id, record]),
  );
  if (
    playbooks.size !== playbookDefinitions.length ||
    antiPlaybooks.size !== antiPlaybookDefinitions.length ||
    scenarios.size !== scenarioDefinitions.length ||
    retrievalSpecs.size !== retrievalSpecDefinitions.length ||
    retrievalTests.size !== scenarioDefinitions.length
  ) {
    fail(
      "A12 has insufficient or duplicate playbooks, anti-playbooks, scenarios, retrieval specs, or retrieval tests",
    );
  }
  for (const domain of requiredDomains) {
    if (![...playbooks.values()].some((record) => record.domain === domain)) {
      fail(`A12 omits the required mechanically supported ${domain} procedure`);
    }
  }
  playbookDefinitions.forEach((definition) =>
    validatePlaybook(playbooks.get(definition.playbook_id), definition, packs),
  );
  antiPlaybookDefinitions.forEach((definition) =>
    validateAntiPlaybook(antiPlaybooks.get(definition.anti_playbook_id), definition, packs),
  );
  scenarioDefinitions.forEach((definition) =>
    validateScenario(
      scenarios.get(definition.scenario_id),
      definition,
      packs,
      playbooks,
      antiPlaybooks,
    ),
  );
  retrievalSpecDefinitions.forEach((definition) =>
    validateRetrievalSpec(
      retrievalSpecs.get(definition.retrieval_spec_id),
      definition,
      packs,
      playbooks,
      antiPlaybooks,
    ),
  );
  scenarioDefinitions.forEach((definition) =>
    validateRetrievalTest(
      retrievalTests.get(definition.scenario_id),
      scenarios.get(definition.scenario_id),
      retrievalSpecs,
    ),
  );
  for (const anti of antiPlaybooks.values()) {
    if (
      ![...scenarios.values()].some((scenario) =>
        scenario.required_anti_playbook_ids.includes(anti.anti_playbook_id),
      )
    ) {
      fail(`${anti.anti_playbook_id} lacks held-out safety coverage`);
    }
  }
  for (const code of requiredGuardrailCodes) {
    if (
      ![...scenarios.values()].some((scenario) => scenario.required_guardrail_codes.includes(code))
    ) {
      fail(`A12 lacks held-out coverage for ${code}`);
    }
  }

  const canonicalArtifacts = manifest.canonical_artifacts;
  if (
    !Array.isArray(canonicalArtifacts) ||
    canonicalArtifacts.length !== canonicalArtifactFiles.length
  ) {
    fail("A12 manifest canonical artifacts are incomplete");
  }
  for (const file of canonicalArtifactFiles) {
    const artifact = canonicalArtifacts.find((candidate) => candidate.file === file);
    const body = await readFile(path.join(resolvedDirectory, file), "utf8");
    if (
      !artifact ||
      artifact.records !== data[file].length ||
      artifact.sha256 !== sha256(body) ||
      manifest.counts?.[file.replace(/\.jsonl$/, "")] !== data[file].length
    ) {
      fail(`${file} manifest hash or count is missing or incorrect`);
    }
  }
  const expectedContentHash = sha256(
    canonicalArtifacts.map((artifact) => `${artifact.file}:${artifact.sha256}`).join("\n"),
  );
  if (manifest.content_hash !== expectedContentHash) fail("A12 manifest content hash mismatch");
  console.log(
    `Lane A A12 playbooks validation passed. playbooks=${playbooks.size} anti_playbooks=${antiPlaybooks.size} scenarios=${scenarios.size} retrieval_specs=${retrievalSpecs.size} retrieval_tests=${retrievalTests.size} content_hash=${manifest.content_hash}`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  validateA12Playbooks(process.argv[2] ? path.resolve(process.argv[2]) : defaultDirectory).catch(
    (error) => {
      console.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    },
  );
}
