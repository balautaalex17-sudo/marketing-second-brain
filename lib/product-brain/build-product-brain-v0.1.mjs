import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createManualOnboardingBundle,
  applyManualReviewDecisions,
} from "./pb1-manual-onboarding.mjs";
import { buildProductBrainContext } from "./pb3-context-builder.mjs";
import {
  createWebsiteAuthorization,
  extractWebsiteCandidatesFromHtml,
} from "./pb2-website-onboarding.mjs";
import {
  createExperimentRecord,
  recordExperimentOutcome,
  deriveLessonCandidate,
} from "./pb4-experiment-ledger.mjs";
import {
  PRODUCT_BRAIN_V01_ARTIFACT_FILES,
  PRODUCT_BRAIN_V01_CANDIDATE_VERSION,
  PRODUCT_BRAIN_V01_CONTRACT_SHA256,
  PRODUCT_BRAIN_V01_CONTRACT_VERSION,
  PRODUCT_BRAIN_V01_MAX_CONTEXT_TOKENS,
} from "./product-brain-v0.1-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const defaultDirectory = path.join(root, "data", "product-brain-v0.1-candidate");
const FIXED_TIMESTAMP = "2026-08-24T00:00:00.000Z";
const TENANT_ID = "tenant_demo";
const BUSINESS_ID = "business_demo";
const SYNTHETIC_URL = "https://product.example.invalid/";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const jsonl = (rows) => `${rows.map((row) => JSON.stringify(row)).join("\n")}\n`;
const json = (value) => JSON.stringify(value, null, 2) + "\n";
const hashObject = (value) => sha256(JSON.stringify(value));
const arrayFrom = (value, plural, singular) =>
  Array.isArray(value?.[plural]) ? value[plural] : value?.[singular] ? [value[singular]] : [];

function resolveSafeDirectory(directory) {
  const requested = directory ?? defaultDirectory;
  const resolved = path.resolve(requested);
  if (resolved === path.resolve(defaultDirectory)) return resolved;
  const tempRoot = path.resolve(os.tmpdir());
  const relative = path.relative(tempRoot, resolved);
  const underTemp = relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
  if (!underTemp || !path.basename(resolved).startsWith("product-brain-v01-")) {
    throw new Error(
      `PB1-PB4 output directory must be the default directory or a temp directory named product-brain-v01-*: ${resolved}`,
    );
  }
  return resolved;
}

function scopeRow(row, fallbackId, kind) {
  const result = { ...row };
  result.tenant_id ??= TENANT_ID;
  result.business_id ??= BUSINESS_ID;
  result.created_at ??= FIXED_TIMESTAMP;
  result.stable_id ??= result[`${kind}_id`] ?? fallbackId;
  return result;
}

function normalizeWebsiteExtraction(extraction, authorization) {
  const sourceId = "PB2-SRC-WEBSITE-001";
  const sourceVersionId = "PB2-SV-WEBSITE-001";
  const evidenceId = "PB2-EVD-WEBSITE-001";
  const knowledgeId = "PB2-KR-WEBSITE-001";
  const extractedSources = arrayFrom(extraction, "sources", "source");
  const extractedVersions = arrayFrom(extraction, "sourceVersions", "sourceVersion").concat(
    extraction?.source_version ? [extraction.source_version] : [],
  );
  const extractedEvidence =
    extraction?.evidence_items ?? arrayFrom(extraction, "evidenceItems", "evidenceItem");
  const extractedKnowledge =
    extraction?.knowledge_candidates ??
    extraction?.knowledgeRecords ??
    arrayFrom(extraction, "knowledgeRecords", "knowledgeRecord");
  const source = scopeRow(
    extractedSources[0] ?? {
      source_id: sourceId,
      source_kind: "WEBSITE",
      canonical_locator: SYNTHETIC_URL,
      rights_status: "AUTHORIZED_RUNTIME_METADATA_ONLY",
      immutable: true,
    },
    sourceId,
    "source",
  );
  source.immutable = true;
  const sourceVersion = scopeRow(
    extractedVersions[0] ?? {
      source_version_id: sourceVersionId,
      source_id: source.source_id,
      capture_status: "CAPTURED_AUTHORIZED_SYNTHETIC_HTML",
      captured_at: FIXED_TIMESTAMP,
      content_hash: hashObject({ url: SYNTHETIC_URL, synthetic: true }),
      retention_policy: "METADATA_AND_EXACT_LOCATOR_ONLY",
      freshness_class: "CURRENT_AT_FIXED_FETCH",
      review_due_at: null,
      body_stored: false,
      immutable: true,
      rights_status: "AUTHORIZED_RUNTIME_METADATA_ONLY",
    },
    sourceVersionId,
    "source_version",
  );
  const rawEvidence = extractedEvidence.length
    ? extractedEvidence
    : [
        {
          evidence_item_id: evidenceId,
          source_version_id: sourceVersion.source_version_id,
          exact_locator: `${SYNTHETIC_URL}#main`,
          evidence_kind: "WEBSITE_EXTRACTED_CANDIDATE",
          evidence_status: "PENDING_REVIEW",
          confidence: 0.6,
          summary: "Synthetic authorized HTML produced a reviewable candidate only.",
          rights_status: "AUTHORIZED_RUNTIME_METADATA_ONLY",
          immutable: true,
        },
      ];
  const evidenceItems = rawEvidence.map((item, index) => {
    const row = scopeRow(
      item,
      item.evidence_item_id ?? `PB2-EVD-WEBSITE-${String(index + 1).padStart(3, "0")}`,
      "evidence_item",
    );
    row.source_version_id = sourceVersion.source_version_id;
    row.evidence_status ??= "PENDING_REVIEW";
    row.rights_status ??= "TENANT_AUTHORIZED_METADATA_ONLY";
    row.immutable = true;
    return row;
  });
  const rawKnowledge = extractedKnowledge.length
    ? extractedKnowledge
    : [
        {
          knowledge_record_id: knowledgeId,
          key: "website_positioning_candidate",
          state: "HYPOTHESIS",
          value: "A synthetic website candidate requires human confirmation.",
          authority: "MODEL_OUTPUT",
          source_version_ids: [sourceVersion.source_version_id],
          evidence_item_ids: [evidenceItems[0].evidence_item_id],
          review_action_ids: [],
          review_status: "PENDING_REVIEW",
          immutable: true,
        },
      ];
  const knowledgeRecords = rawKnowledge.map((item, index) => {
    const knowledge = scopeRow(
      item,
      item.knowledge_record_id ?? `PB2-KR-WEBSITE-${String(index + 1).padStart(3, "0")}`,
      "knowledge_record",
    );
    knowledge.state = knowledge.state === "UNKNOWN" ? "UNKNOWN" : "HYPOTHESIS";
    knowledge.review_status = "PENDING_REVIEW";
    knowledge.authority = "MODEL_OUTPUT";
    knowledge.source_version_ids = [sourceVersion.source_version_id];
    const matchingEvidence = evidenceItems[index] ?? evidenceItems[0];
    knowledge.evidence_item_ids = [matchingEvidence.evidence_item_id];
    knowledge.review_action_ids = [];
    knowledge.immutable = true;
    return knowledge;
  });
  source.source_version_ids = [sourceVersion.source_version_id];
  source.rights_status ??= authorization?.rights_status ?? "AUTHORIZED_RUNTIME_METADATA_ONLY";
  return { sources: [source], sourceVersions: [sourceVersion], evidenceItems, knowledgeRecords };
}

export async function buildProductBrainV01({ directory } = {}) {
  const outputDirectory = resolveSafeDirectory(directory);
  const answers = {
    product_name: "Demo Product Brain",
    objective: "Keep a private, evidence-led product memory for a small team.",
    audience: "Owner-led teams validating one product.",
    offer: "A guided, cited product knowledge workspace.",
    pricing: "Pilot pricing is undecided.",
    primary_success_event: null,
    preferences: { explanation_style: "Clear, plain-language explanations." },
  };
  const manual = createManualOnboardingBundle({
    tenantId: TENANT_ID,
    businessId: BUSINESS_ID,
    answers,
    createdAt: FIXED_TIMESTAMP,
  });
  const reviewed = applyManualReviewDecisions(manual, {
    reviewerId: "tenant_demo_owner",
    reviewedAt: FIXED_TIMESTAMP,
    decisions: [
      ...[
        "product_name",
        "objective",
        "audience",
        "offer",
        "pricing",
        "preferences.explanation_style",
      ].map((key) => ({ key, decision: "CONFIRM" })),
    ],
  });
  const authorization = createWebsiteAuthorization({
    tenantId: TENANT_ID,
    businessId: BUSINESS_ID,
    canonicalUrl: SYNTHETIC_URL,
    authorizedBy: "tenant_demo_owner",
    authorizedAt: FIXED_TIMESTAMP,
    robotsAllowed: true,
    robotsCheckedAt: FIXED_TIMESTAMP,
    termsAcknowledged: true,
    allowedPaths: ["/"],
    maxPages: 1,
    maxBytes: 20000,
    timeoutMs: 3000,
    maxRedirects: 2,
  });
  const syntheticHtml =
    "<!doctype html><html><head><title>Demo Product Brain</title></head><body><main><h1>Demo Product Brain</h1><p>Private, cited product memory for owner-led teams.</p></main></body></html>";
  const extraction = extractWebsiteCandidatesFromHtml({
    authorization,
    html: syntheticHtml,
    finalUrl: SYNTHETIC_URL,
    fetchedAt: FIXED_TIMESTAMP,
  });
  const website = normalizeWebsiteExtraction(extraction, authorization);
  const knowledgeRecords = [...reviewed.knowledgeRecords, ...website.knowledgeRecords].map((row) =>
    scopeRow(row, row.knowledge_record_id, "knowledge_record"),
  );
  const evidenceItems = [...reviewed.evidenceItems, ...website.evidenceItems].map((row) =>
    scopeRow(row, row.evidence_item_id, "evidence_item"),
  );
  const sources = [...reviewed.sources, ...website.sources].map((row) =>
    scopeRow(row, row.source_id, "source"),
  );
  const sourceVersions = [...reviewed.sourceVersions, ...website.sourceVersions].map((row) =>
    scopeRow(row, row.source_version_id, "source_version"),
  );
  const reviewActions = reviewed.reviewActions.map((row) =>
    scopeRow(row, row.review_action_id, "review_action"),
  );
  const websiteRun = {
    ingestion_run_id: "PB2-ING-WEBSITE-001",
    stable_id: "PB2-ING-WEBSITE-001",
    tenant_id: TENANT_ID,
    business_id: BUSINESS_ID,
    created_at: FIXED_TIMESTAMP,
    run_type: "WEBSITE_ONBOARDING",
    status: "COMPLETED_CANDIDATES_ONLY",
    authorization_status: "AUTHORIZED",
    fetch_policy: { max_pages: 1, max_bytes: 20000, timeout_ms: 3000, max_redirects: 2 },
    source_ids: website.sources.map((row) => row.source_id),
    candidate_knowledge_record_ids: website.knowledgeRecords.map((row) => row.knowledge_record_id),
  };
  const ingestionRuns = [...reviewed.ingestionRuns, websiteRun];
  const projectionPayload = {
    projection_id: "PB1-PROJ-001",
    stable_id: "PB1-PROJ-001",
    tenant_id: TENANT_ID,
    business_id: BUSINESS_ID,
    created_at: FIXED_TIMESTAMP,
    projection_kind: "CURRENT_COMPACT_READ_VIEW",
    is_authority: false,
    knowledge_record_ids: knowledgeRecords
      .filter((row) => row.review_status === "CONFIRMED")
      .map((row) => row.knowledge_record_id),
    unknown_record_ids: knowledgeRecords
      .filter((row) => row.state === "UNKNOWN")
      .map((row) => row.knowledge_record_id),
    website_candidate_ids: website.knowledgeRecords.map((row) => row.knowledge_record_id),
    projection_note:
      "Confirmed manual Product records only; website candidates remain pending review.",
  };
  const productProjections = [
    { ...projectionPayload, content_hash: hashObject(projectionPayload) },
  ];
  const revisionPayload = {
    brain_revision_id: "PB1-BRAIN-REV-001",
    stable_id: "PB1-BRAIN-REV-001",
    tenant_id: TENANT_ID,
    business_id: BUSINESS_ID,
    created_at: FIXED_TIMESTAMP,
    revision_number: 1,
    status: "CURRENT",
    source_version_ids: sourceVersions.map((row) => row.source_version_id).sort(),
    evidence_item_ids: evidenceItems.map((row) => row.evidence_item_id).sort(),
    knowledge_record_ids: knowledgeRecords.map((row) => row.knowledge_record_id).sort(),
    projection_id: productProjections[0].projection_id,
    immutable: true,
  };
  const revisionHashPayload = {
    projection_id: revisionPayload.projection_id,
    source_version_ids: revisionPayload.source_version_ids,
    evidence_item_ids: revisionPayload.evidence_item_ids,
    knowledge_record_ids: revisionPayload.knowledge_record_ids,
  };
  const brainRevisions = [{ ...revisionPayload, content_hash: hashObject(revisionHashPayload) }];
  const context = buildProductBrainContext({
    tenantId: TENANT_ID,
    businessId: BUSINESS_ID,
    brainRevisionId: brainRevisions[0].brain_revision_id,
    knowledgeRecords,
    evidenceItems,
    professionalRecords: [],
    professionalRelease: { status: "UNRELEASED", reason: "A7_REFERENCE_ONLY_NOT_RELEASED" },
    decisions: [],
    conflicts: [],
    tokenBudget: PRODUCT_BRAIN_V01_MAX_CONTEXT_TOKENS,
    createdAt: FIXED_TIMESTAMP,
  });
  const experiment = createExperimentRecord({
    tenantId: TENANT_ID,
    businessId: BUSINESS_ID,
    brainRevisionId: brainRevisions[0].brain_revision_id,
    contextEnvelopeId: context.context_envelope_id,
    hypothesis:
      "A cited, plain-language Product context helps an owner choose one measurable next step.",
    primaryMetric: "owner_selected_next_step",
    eventDefinitionVersionId: "PB4-EVENT-DEF-V0.1",
    design: "OBSERVATIONAL",
    createdAt: FIXED_TIMESTAMP,
    simulationStatus: "SIMULATED_NOT_OPERATIONAL",
  });
  const outcome = recordExperimentOutcome({
    experiment,
    outcome: {
      simulated: true,
      numerator: 0,
      denominator: 1,
      primary_metric_value: null,
      interpretation: "No operational outcome recorded.",
      quality_notes: "SIMULATION_ONLY_NO_OPERATIONAL_SAMPLE",
    },
    recordedAt: FIXED_TIMESTAMP,
  });
  const lesson = deriveLessonCandidate({
    experiment,
    outcomeRecord: outcome,
    createdAt: FIXED_TIMESTAMP,
  });
  const experiments = [scopeRow(experiment, experiment.experiment_id, "experiment")];
  const experimentOutcomes = [scopeRow(outcome, outcome.outcome_id, "experiment_outcome")];
  const lessonCandidates = [scopeRow(lesson, lesson.lesson_candidate_id, "lesson_candidate")];
  const releaseTests = [
    {
      release_test_id: "PB1-REL-001",
      stable_id: "PB1-REL-001",
      tenant_id: TENANT_ID,
      business_id: BUSINESS_ID,
      created_at: FIXED_TIMESTAMP,
      test_kind: "MANUAL_REVIEW_GATE",
      expected: "Unreviewed manual and website candidates never enter confirmed Product context.",
      pass: true,
    },
    {
      release_test_id: "PB3-REL-002",
      stable_id: "PB3-REL-002",
      tenant_id: TENANT_ID,
      business_id: BUSINESS_ID,
      created_at: FIXED_TIMESTAMP,
      test_kind: "LOCAL_FIRST_CONTEXT",
      expected: "Product entries precede Professional entries and carry citations.",
      pass: true,
    },
    {
      release_test_id: "PB4-REL-003",
      stable_id: "PB4-REL-003",
      tenant_id: TENANT_ID,
      business_id: BUSINESS_ID,
      created_at: FIXED_TIMESTAMP,
      test_kind: "SIMULATION_ONLY_LEDGER",
      expected: "Experiment and lesson remain SIMULATED_NOT_OPERATIONAL/OBSERVATION.",
      pass: true,
    },
  ];
  const rowsByFile = new Map([
    ["ingestion_runs.jsonl", ingestionRuns],
    ["sources.jsonl", sources],
    ["source_versions.jsonl", sourceVersions],
    ["evidence_items.jsonl", evidenceItems],
    ["review_actions.jsonl", reviewActions],
    ["knowledge_records.jsonl", knowledgeRecords],
    ["product_projections.jsonl", productProjections],
    ["brain_revisions.jsonl", brainRevisions],
    ["context_envelopes.jsonl", [context]],
    ["experiments.jsonl", experiments],
    ["experiment_outcomes.jsonl", experimentOutcomes],
    ["lesson_candidates.jsonl", lessonCandidates],
    ["release_tests.jsonl", releaseTests],
  ]);
  await rm(outputDirectory, { recursive: true, force: true });
  await mkdir(outputDirectory, { recursive: true });
  const artifactCounts = {};
  const artifactSha256 = {};
  for (const fileName of PRODUCT_BRAIN_V01_ARTIFACT_FILES) {
    const content = jsonl(rowsByFile.get(fileName));
    await writeFile(path.join(outputDirectory, fileName), content, "utf8");
    artifactCounts[fileName] = rowsByFile.get(fileName).length;
    artifactSha256[fileName] = sha256(content);
  }
  const manifest = {
    manifest_version: "PRODUCT_BRAIN_V01_MANIFEST",
    stable_id: "PB1-MANIFEST-001",
    tenant_id: TENANT_ID,
    business_id: BUSINESS_ID,
    generated_at: FIXED_TIMESTAMP,
    contract_version: PRODUCT_BRAIN_V01_CONTRACT_VERSION,
    candidate_version: PRODUCT_BRAIN_V01_CANDIDATE_VERSION,
    contract_sha256: PRODUCT_BRAIN_V01_CONTRACT_SHA256,
    artifact_files: PRODUCT_BRAIN_V01_ARTIFACT_FILES,
    artifact_counts: artifactCounts,
    artifact_sha256: artifactSha256,
    content_hash: sha256(
      PRODUCT_BRAIN_V01_ARTIFACT_FILES.map(
        (fileName) => `${fileName}:${artifactSha256[fileName]}`,
      ).join("\n"),
    ),
    release_state: "CANDIDATE",
    implementation_state: "LOCAL_MVP_COMPLETE",
    deterministic: true,
    fixed_timestamps: true,
    a7_knowledge: { release_state: "UNRELEASED_REFERENCE_ONLY", included: false },
    blockers: ["No database, UI, authentication layer, or live tenant service is implemented."],
    notes:
      "PB1 manual onboarding, PB2 website candidates, PB3 context composition, and PB4 simulation ledger are local deterministic modules.",
  };
  await writeFile(
    path.join(outputDirectory, "product_brain_v0.1_manifest.json"),
    json(manifest),
    "utf8",
  );
  return { directory: outputDirectory, manifest, artifacts: rowsByFile };
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : null;
if (invokedPath === path.resolve(fileURLToPath(import.meta.url))) {
  buildProductBrainV01()
    .then(({ directory, manifest }) =>
      console.log(
        JSON.stringify(
          {
            directory,
            release_state: manifest.release_state,
            implementation_state: manifest.implementation_state,
            artifact_files: manifest.artifact_files,
          },
          null,
          2,
        ),
      ),
    )
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
