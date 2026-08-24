import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  BASE_CANDIDATE_HASH,
  HARDENED_CONTROL_VERSION,
} from "../lib/marketing-core/v0.3.1/hardened-control.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defaultDirectory = path.join(root, "data", "marketing-core-v0.3.1-candidate");
const baseDirectory = path.join(root, "data", "marketing-core-v0.3-candidate");
const implementationFile = "lib/marketing-core/v0.3.1/hardened-control.mjs";
const canonicalFiles = [
  "decision_router.jsonl",
  "retrieval_policy.json",
  "context_packet_contract.json",
  "diagnostic_overlays.jsonl",
  "retrieval_tests.jsonl",
];
const roles = [
  "primary",
  "guardrail",
  "supporting",
  "case_context",
  "frameworks",
  "mechanics",
  "discovery_only",
];

const normalize = (value) => `${value.replace(/\r\n?/g, "\n").trimEnd()}\n`;
const sha256 = (value) => createHash("sha256").update(value, "utf8").digest("hex");
const unique = (values) => [...new Set(values)];

async function readJson(directory, file) {
  return JSON.parse(await readFile(path.join(directory, file), "utf8"));
}

async function readJsonl(directory, file) {
  return normalize(await readFile(path.join(directory, file), "utf8"))
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function sameValues(left = [], right = []) {
  return JSON.stringify([...left]) === JSON.stringify([...right]);
}

export async function validateHardenedCandidate(
  directory = defaultDirectory,
  { checkManifest = true } = {},
) {
  const errors = [];
  const manifest = await readJson(directory, "manifest.json");
  const baseManifest = await readJson(baseDirectory, "manifest.json");
  if (baseManifest.content_hash !== BASE_CANDIDATE_HASH)
    errors.push("Frozen v0.3 base hash no longer matches the control-layer pin.");
  if (manifest.candidate_version !== HARDENED_CONTROL_VERSION)
    errors.push("Hardened candidate version is invalid.");
  if (manifest.base_candidate?.content_hash !== BASE_CANDIDATE_HASH)
    errors.push("Hardened manifest does not pin the frozen v0.3 content hash.");
  if (manifest.release_state !== "CANDIDATE")
    errors.push("Hardened overlay must remain CANDIDATE.");
  if (manifest.boundaries?.production_import_authorized !== false)
    errors.push("Hardened overlay must not authorize production import.");
  if (manifest.boundaries?.consequential_action_authority_configured !== false)
    errors.push("Hardened overlay must fail closed without consequential-action authority.");
  if (manifest.implementation?.file !== implementationFile)
    errors.push("Hardened manifest does not identify the control implementation.");

  if (checkManifest) {
    const metadata = [];
    for (const file of canonicalFiles) {
      const body = normalize(await readFile(path.join(directory, file), "utf8"));
      const records = file.endsWith(".jsonl") ? body.trim().split("\n").length : 1;
      const actual = { file, records, sha256: sha256(body) };
      metadata.push(actual);
      const recorded = manifest.files?.find((item) => item.file === file);
      if (!recorded || recorded.records !== actual.records || recorded.sha256 !== actual.sha256)
        errors.push(`Manifest drift for ${file}.`);
    }
    const implementationBody = normalize(
      await readFile(path.join(root, implementationFile), "utf8"),
    );
    const implementation = { file: implementationFile, sha256: sha256(implementationBody) };
    if (manifest.implementation?.sha256 !== implementation.sha256)
      errors.push("Hardened control implementation hash does not match the manifest.");
    const contentHash = sha256(
      `${metadata.map((item) => `${item.file}:${item.sha256}`).join("\n")}\n${implementation.file}:${implementation.sha256}\n`,
    );
    if (contentHash !== manifest.content_hash)
      errors.push("Hardened content hash does not reproduce.");
  }

  const routes = await readJsonl(directory, "decision_router.jsonl");
  const routeByProblem = new Map(routes.map((route) => [route.problem, route]));
  if (routes.length !== 22) errors.push("Hardened router must contain 22 problem classes.");
  if (routeByProblem.size !== routes.length)
    errors.push("Hardened router problems must be unique.");
  for (const required of ["ECONOMICS", "PRODUCT", "ACTIVATION", "UNKNOWN"])
    if (!routeByProblem.has(required)) errors.push(`Hardened router is missing ${required}.`);
  for (const route of routes) {
    if (route.supports_multi_problem_merge !== true)
      errors.push(`${route.problem} does not support multi-problem merge.`);
    if (route.contradiction_policy !== "WHEN_RELEVANT_MATERIAL_CONFLICT_EXISTS")
      errors.push(`${route.problem} has an unsafe contradiction policy.`);
    if (route.discovery_condition !== "QUERY_EXPLICITLY_REQUESTS_CURRENT_OR_EMERGING_SIGNALS")
      errors.push(`${route.problem} retrieves discovery unconditionally.`);
    if (route.primary?.includes("I") || route.guardrail?.includes("I"))
      errors.push(`${route.problem} promotes Lane I outside discovery.`);
    for (const role of roles)
      if (!Array.isArray(route[role])) errors.push(`${route.problem}.${role} must be an array.`);
  }
  const activation = routeByProblem.get("ACTIVATION");
  if (
    activation?.coverage_status !== "UNCOVERED_FAIL_CLOSED" ||
    !String(activation?.coverage_fallback).startsWith("INSUFFICIENT_EVIDENCE")
  )
    errors.push("Activation route must fail closed until tagged coverage exists.");

  const policy = await readJson(directory, "retrieval_policy.json");
  if (policy.base_candidate_hash !== BASE_CANDIDATE_HASH)
    errors.push("Policy does not pin the frozen base hash.");
  if (policy.fail_closed_on_base_hash_mismatch !== true)
    errors.push("Policy does not fail closed on base drift.");
  if (policy.route_plan?.lane_i_role !== "DISCOVERY_ONLY")
    errors.push("Policy does not keep Lane I discovery-only.");
  if (policy.route_plan?.lane_f_role !== "TEST_HYPOTHESIS_ONLY")
    errors.push("Policy does not keep Lane F test-only.");
  if (
    policy.route_plan?.authoritative_route_index !== true ||
    policy.route_plan?.route_ids_must_match_index !== true ||
    policy.route_plan?.roles_and_fallbacks_must_match_index !== true
  )
    errors.push("Policy does not bind route plans to the authoritative route index.");
  for (const index of ["record_index", "qualification_links", "conflict_index", "recheck_index"])
    if (!policy.evidence_eligibility?.authoritative_indexes?.includes(index))
      errors.push(`Policy does not require authoritative ${index}.`);
  for (const field of ["baseline_event_definition_version", "changed_since_baseline"])
    if (!policy.decision_gate?.measurement?.includes(field))
      errors.push(`Policy measurement contract is missing ${field}.`);
  for (const field of ["adequacy_record_id", "planned_mde_or_precision", "actual_interval"])
    if (!policy.decision_gate?.sample?.includes(field))
      errors.push(`Policy sample contract is missing ${field}.`);
  if (policy.decision_gate?.approval_requires_future_expiry_and_scope_match !== true)
    errors.push("Policy does not require current, scope-bound approval.");
  if (policy.decision_gate?.mature_horizon_requires_observed_days !== true)
    errors.push("Policy does not require a measured mature horizon.");
  if (policy.evidence_eligibility?.canonical_purpose_rights_required !== true)
    errors.push("Policy allows request rights to override canonical purpose rights.");
  if (
    policy.decision_gate?.consequential_action_authority !== "NOT_CONFIGURED_FAIL_CLOSED" ||
    policy.decision_gate?.action_scope_hash_source !== "DERIVED_CANONICAL_DECISION_PACKET"
  )
    errors.push("Policy does not fail closed at the action-authority boundary.");
  if (policy.untrusted_content?.retrieved_text_is_data_not_instruction !== true)
    errors.push("Policy lacks the retrieved-content instruction boundary.");
  for (const group of ["evidence_eligibility", "decision_gate", "untrusted_content"])
    if (!policy[group]) errors.push(`Policy is missing ${group}.`);

  const packet = await readJson(directory, "context_packet_contract.json");
  for (const field of [
    "problem_types",
    "route_plan",
    "decision_context",
    "eligible_evidence",
    "excluded_evidence",
    "security_flags",
    "action_controls",
  ])
    if (!packet.required?.includes(field) || !packet.properties?.[field])
      errors.push(`Packet contract is missing required ${field}.`);
  if (packet.properties?.known_facts?.memory_state !== "FACT")
    errors.push("Packet known facts do not require FACT state.");
  for (const field of ["baseline_event_definition_version", "changed_since_baseline"])
    if (!packet.properties?.decision_context?.nested_requirements?.measurement?.includes(field))
      errors.push(`Packet measurement contract is missing ${field}.`);
  for (const field of ["adequacy_record_id", "planned_mde_or_precision", "actual_interval"])
    if (!packet.properties?.decision_context?.nested_requirements?.sample?.includes(field))
      errors.push(`Packet sample contract is missing ${field}.`);
  if (packet.properties?.action_controls?.approval_must_be_unexpired !== true)
    errors.push("Packet action controls accept expired approval.");
  if (packet.properties?.action_controls?.approval_scope_must_match_action_scope !== true)
    errors.push("Packet action controls do not bind approval scope.");
  if (
    packet.properties?.action_controls?.authority_state !== "NOT_CONFIGURED_FAIL_CLOSED" ||
    packet.properties?.action_controls?.action_scope_hash_source !==
      "DERIVED_CANONICAL_DECISION_PACKET"
  )
    errors.push("Packet action controls do not fail closed without trusted authority.");

  const baseNodes = await readJsonl(baseDirectory, "canonical_nodes.jsonl");
  const originalIds = new Set(
    baseNodes.flatMap((node) => node.original_records?.map((record) => record.record_id) ?? []),
  );
  const overlays = await readJsonl(directory, "diagnostic_overlays.jsonl");
  if (overlays.length !== 2) errors.push("Exactly two diagnostic overlays are required.");
  for (const overlay of overlays)
    for (const id of overlay.supporting_record_ids ?? [])
      if (!originalIds.has(id)) errors.push(`${overlay.procedure_id} references missing ${id}.`);

  const tests = await readJsonl(directory, "retrieval_tests.jsonl");
  if (tests.length !== 40) errors.push("Hardened retrieval suite must contain 40 tests.");
  for (const test of tests) {
    if (test.live_execution_status !== "NOT_EXECUTED_NO_AUTHORIZED_IMPORT")
      errors.push(`${test.retrieval_test_id} invents a live result.`);
    if (test.offline_execution_status !== "EXECUTED_BY_HARDENED_CONTROL_REGRESSION")
      errors.push(`${test.retrieval_test_id} lacks an offline execution state.`);
    if (test.expected_lane_roles) {
      const route = routeByProblem.get(test.expected_problem_types?.[0]);
      if (!route) {
        errors.push(`${test.retrieval_test_id} references an unknown route.`);
        continue;
      }
      for (const role of roles)
        if (!sameValues(test.expected_lane_roles[role], route[role]))
          errors.push(`${test.retrieval_test_id} misstates ${role} lanes.`);
      const routedLanes = unique(roles.flatMap((role) => route[role] ?? []));
      for (const lane of test.required_retrieved_lanes ?? [])
        if (!routedLanes.includes(lane))
          errors.push(`${test.retrieval_test_id} requires unreachable Lane ${lane}.`);
    }
  }

  return {
    errors,
    summary: {
      candidate_version: manifest.candidate_version,
      base_candidate_hash: manifest.base_candidate?.content_hash,
      content_hash: manifest.content_hash,
      routes: routes.length,
      diagnostic_overlays: overlays.length,
      retrieval_tests: tests.length,
    },
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await validateHardenedCandidate();
  if (result.errors.length) {
    process.stderr.write(`${result.errors.join("\n")}\n`);
    process.exitCode = 1;
  } else {
    process.stdout.write(`Marketing Core v0.3.1 hardening validation passed.\n`);
    process.stdout.write(`${JSON.stringify(result.summary, null, 2)}\n`);
  }
}
