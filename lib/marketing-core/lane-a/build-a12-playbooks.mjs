import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  A12_CANDIDATE_VERSION,
  A12_PLAYBOOKS_CONTRACT_COUNT,
  A12_PLAYBOOKS_CONTRACT_SHA256,
  A12_PLAYBOOKS_CONTRACT_VERSION,
  antiPlaybookDefinitions,
  playbookDefinitions,
  playbookStepSupportDefinitions,
  retrievalSpecDefinitions,
  scenarioDefinitions,
  upstreamManifestPins,
} from "./a12-playbooks-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const laneRoot = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a");
const output = path.join(laneRoot, "a12");
const resolvedOutput = path.resolve(output);
const generatedAt = "2026-08-22T00:00:00.000Z";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const jsonl = (rows) => `${rows.map((row) => JSON.stringify(row)).join("\n")}\n`;

const canonicalArtifactFiles = [
  "input_manifest_pins.jsonl",
  "playbooks.jsonl",
  "anti_playbooks.jsonl",
  "held_out_scenarios.jsonl",
  "retrieval_specs.jsonl",
  "retrieval_tests.jsonl",
];

async function readJsonl(filePath) {
  const body = await readFile(filePath, "utf8");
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

function packDirectory(subpack) {
  return path.join(laneRoot, subpack.toLowerCase());
}

function artifactPath(subpack, artifact) {
  return path.join(packDirectory(subpack), artifact);
}

async function loadUpstream() {
  const packs = new Map();
  for (const [subpack, expectedHash] of upstreamManifestPins) {
    const manifest = JSON.parse(
      await readFile(artifactPath(subpack, "subpack_manifest.json"), "utf8"),
    );
    if (manifest.content_hash !== expectedHash) {
      throw new Error(
        `${subpack} manifest hash drifted: expected ${expectedHash}, got ${manifest.content_hash}. Re-accept and repin before rebuilding A12.`,
      );
    }
    const claims = await readJsonlIfPresent(artifactPath(subpack, "claims.jsonl"));
    packs.set(subpack, {
      subpack,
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

function parseSubpackFromId(recordId) {
  const match = /^MC-(A\d+)-/.exec(recordId);
  if (!match) throw new Error(`Cannot derive source subpack from ${recordId}.`);
  return match[1];
}

function claimProvenance(packs, claimId) {
  const sourceSubpack = parseSubpackFromId(claimId);
  const pack = packs.get(sourceSubpack);
  const claim = pack?.claims.get(claimId);
  if (!claim) throw new Error(`A12 references missing upstream claim ${claimId}.`);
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

function normalizationProvenance(packs, normalizationId) {
  const entry = packs.get("A11")?.normalizations?.get(normalizationId);
  if (!entry) throw new Error(`A12 references missing A11 normalization ${normalizationId}.`);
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

function stepSupport(definition, packs) {
  const supportDefinition = playbookStepSupportDefinitions[definition.playbook_id];
  if (!supportDefinition) {
    throw new Error(`${definition.playbook_id} lacks explicit per-step support definitions.`);
  }
  return [
    ["diagnostic_steps", definition.diagnostic_steps],
    ["recommended_actions", definition.recommended_actions],
    ["success_metrics", definition.success_metrics],
    ["scale_conditions", definition.scale_conditions],
    ["stop_conditions", definition.stop_conditions],
  ].map(([field, steps]) => {
    const fieldSupport = supportDefinition[field];
    if (!Array.isArray(fieldSupport) || fieldSupport.length !== steps.length) {
      throw new Error(`${definition.playbook_id} has incomplete explicit ${field} support.`);
    }
    return {
      field,
      steps: steps.map((description, index) => {
        const support = fieldSupport[index];
        return {
          step_id: `${definition.playbook_id}-${field}-${String(index + 1).padStart(2, "0")}`,
          description,
          supporting_claim_ids: support.supporting_claim_ids,
          supporting_normalization_ids: support.supporting_normalization_ids,
          supporting_claim_provenance: support.supporting_claim_ids.map((claimId) =>
            claimProvenance(packs, claimId),
          ),
          supporting_normalization_provenance: support.supporting_normalization_ids.map(
            (normalizationId) => normalizationProvenance(packs, normalizationId),
          ),
        };
      }),
    };
  });
}

function inputPins(packs) {
  return upstreamManifestPins.map(([sourceSubpack]) => {
    const pack = packs.get(sourceSubpack);
    return {
      input_pin_id: `MC-A12-INP-${sourceSubpack}`,
      subpack: "A12",
      source_subpack: sourceSubpack,
      source_record_id: "subpack_manifest",
      source_candidate_version: pack.manifest.candidate_version,
      source_manifest_hash: pack.manifest.content_hash,
      source_artifact: `data/marketing-core-v0.2-candidate/lane-a/${sourceSubpack.toLowerCase()}/subpack_manifest.json`,
      accepted_status: "PASSED",
    };
  });
}

function projectPlaybook(definition, packs) {
  return {
    ...definition,
    subpack: "A12",
    supporting_claim_provenance: definition.supporting_claim_ids.map((claimId) =>
      claimProvenance(packs, claimId),
    ),
    supporting_normalization_provenance: definition.supporting_normalization_ids.map(
      (normalizationId) => normalizationProvenance(packs, normalizationId),
    ),
    step_support: stepSupport(definition, packs),
  };
}

function projectAntiPlaybook(definition, packs) {
  return {
    ...definition,
    subpack: "A12",
    supporting_claim_provenance: definition.supporting_claim_ids.map((claimId) =>
      claimProvenance(packs, claimId),
    ),
    supporting_normalization_provenance: definition.supporting_normalization_ids.map(
      (normalizationId) => normalizationProvenance(packs, normalizationId),
    ),
  };
}

function projectScenario(definition, packs) {
  const guardrailProvenance = definition.required_guardrail_codes.map((guardrailCode) => {
    const record = [...packs.get("A11").guardrails.values()].find(
      (candidate) => candidate.code === guardrailCode,
    );
    if (!record)
      throw new Error(`A12 scenario references unknown A11 guardrail code ${guardrailCode}.`);
    return normalizationProvenance(packs, record.guardrail_id);
  });
  return {
    ...definition,
    subpack: "A12",
    required_claim_provenance: definition.required_claim_ids.map((claimId) =>
      claimProvenance(packs, claimId),
    ),
    required_normalization_provenance: [
      ...definition.required_normalization_ids.map((normalizationId) =>
        normalizationProvenance(packs, normalizationId),
      ),
      ...guardrailProvenance,
    ],
  };
}

function projectRetrievalSpec(definition, packs) {
  const normalizationProvenanceRows = definition.expected_guardrail_codes.map((guardrailCode) => {
    const record = [...packs.get("A11").guardrails.values()].find(
      (candidate) => candidate.code === guardrailCode,
    );
    if (!record) {
      throw new Error(`A12 retrieval spec references unknown A11 guardrail code ${guardrailCode}.`);
    }
    return normalizationProvenance(packs, record.guardrail_id);
  });
  return {
    ...definition,
    subpack: "A12",
    expected_normalization_ids: [
      ...definition.expected_direct_normalization_ids,
      ...normalizationProvenanceRows.map((record) => record.source_record_id),
    ],
    supporting_claim_provenance: definition.expected_claim_ids.map((claimId) =>
      claimProvenance(packs, claimId),
    ),
    supporting_normalization_provenance: [
      ...definition.expected_direct_normalization_ids.map((normalizationId) =>
        normalizationProvenance(packs, normalizationId),
      ),
      ...normalizationProvenanceRows,
    ],
  };
}

function projectRetrievalTest(scenario, specs) {
  const matchingSpec = specs.find(
    (spec) => spec.retrieval_spec_id === scenario.scenario_id.replace("SCN", "RSP"),
  );
  if (!matchingSpec) {
    throw new Error(`${scenario.scenario_id} has no complete retrieval specification.`);
  }
  return {
    retrieval_test_id: scenario.scenario_id.replace("SCN", "RET"),
    subpack: "A12",
    scenario_id: scenario.scenario_id,
    domain: scenario.domain,
    query: scenario.question,
    retrieval_spec_id: matchingSpec.retrieval_spec_id,
    expected_playbook_ids: scenario.required_playbook_ids,
    expected_anti_playbook_ids: scenario.required_anti_playbook_ids,
    expected_claim_ids: scenario.required_claim_ids,
    expected_guardrail_codes: scenario.required_guardrail_codes,
    expected_normalization_ids: matchingSpec.expected_normalization_ids,
    incorrect_dominant_retrieval:
      "A record that omits the scenario's required safety boundary or substitutes another domain.",
    execution_status: "NOT_EXECUTED",
    review_status: "NEEDS_EXPERT_REVIEW",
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
    candidate_version: A12_CANDIDATE_VERSION,
    subpack: "A12",
    release_state: "CANDIDATE",
    implementation_state: "IN_PROGRESS",
    generated_at: generatedAt,
    hash_algorithm: "sha256",
    playbook_contract: {
      version: A12_PLAYBOOKS_CONTRACT_VERSION,
      definition_count: A12_PLAYBOOKS_CONTRACT_COUNT,
      sha256: A12_PLAYBOOKS_CONTRACT_SHA256,
    },
    source_policy: {
      new_vendor_source_pages: 0,
      new_claim_records: 0,
      rule: "A12 derives procedural candidate records only from accepted A0-A11 artifacts and introduces no vendor source, claim, experiment result, evaluation result, or expert-review record.",
    },
    input_manifest_pins: artifacts["input_manifest_pins.jsonl"],
    canonical_artifacts: canonicalArtifacts,
    content_hash: sha256(
      canonicalArtifacts.map((artifact) => `${artifact.file}:${artifact.sha256}`).join("\n"),
    ),
    manifest_boundary: {
      included:
        "A12 JSONL procedure, negative-knowledge, held-out scenario, retrieval-specification, and retrieval-test artifacts only.",
      excluded:
        "subpack_manifest.json is excluded from its own content hash; no CSV, workbook, report, vendor source, new claim, experiment result, or expert-review artifact is generated.",
    },
    counts,
    human_gates: [
      "PAID_MEDIA_EXPERT_REVIEW_PENDING",
      "DELIVERABILITY_EXPERT_REVIEW_PENDING",
      "RIGHTS_LEGAL_REVIEW_PENDING",
      "RELEASE_OWNER_APPROVAL_PENDING",
      "PRODUCTION_IMPORT_APPROVAL_PENDING",
    ],
    blockers: [
      "Every A12 record remains NEEDS_EXPERT_REVIEW with no recorded expert reviewer or approval.",
      "No evaluation, retrieval execution, live API action, send, publish, paid-media mutation, production import, or business-outcome measurement occurred.",
      "A12 preserves A11 non-equivalences, conditional mappings, independent A8 search states, A9 settlement boundaries, provider-specific authorization, and the unresolved Reddit date contradiction.",
    ],
  };
}

export async function buildA12Playbooks({ directory = output } = {}) {
  const resolvedDirectory = path.resolve(directory);
  if (resolvedDirectory !== resolvedOutput) {
    throw new Error("Refusing to clear a directory outside the fixed A12 output path.");
  }

  const packs = await loadUpstream();
  const artifacts = {
    "input_manifest_pins.jsonl": inputPins(packs),
    "playbooks.jsonl": playbookDefinitions.map((definition) => projectPlaybook(definition, packs)),
    "anti_playbooks.jsonl": antiPlaybookDefinitions.map((definition) =>
      projectAntiPlaybook(definition, packs),
    ),
    "held_out_scenarios.jsonl": scenarioDefinitions.map((definition) =>
      projectScenario(definition, packs),
    ),
    "retrieval_specs.jsonl": retrievalSpecDefinitions.map((definition) =>
      projectRetrievalSpec(definition, packs),
    ),
  };
  artifacts["retrieval_tests.jsonl"] = artifacts["held_out_scenarios.jsonl"].map((scenario) =>
    projectRetrievalTest(scenario, artifacts["retrieval_specs.jsonl"]),
  );

  await rm(resolvedOutput, { recursive: true, force: true });
  await mkdir(resolvedOutput, { recursive: true });
  for (const file of canonicalArtifactFiles) {
    await writeFile(path.join(resolvedOutput, file), jsonl(artifacts[file]), "utf8");
  }
  await writeFile(
    path.join(resolvedOutput, "subpack_manifest.json"),
    `${JSON.stringify(manifestFor(artifacts), null, 2)}\n`,
    "utf8",
  );
  console.log(
    `Built Lane A A12 candidate. playbooks=${artifacts["playbooks.jsonl"].length} anti_playbooks=${artifacts["anti_playbooks.jsonl"].length} scenarios=${artifacts["held_out_scenarios.jsonl"].length} retrieval_tests=${artifacts["retrieval_tests.jsonl"].length}`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  buildA12Playbooks().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
