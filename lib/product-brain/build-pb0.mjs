import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  PB0_ARTIFACT_FILES,
  PB0_AUTHORITY_ORDER,
  PB0_CANDIDATE_VERSION,
  PB0_CONTEXT_PARTITIONS,
  PB0_CONTRACT_SHA256,
  PB0_CONTRACT_VERSION,
  PB0_MAX_CONTEXT_TOKENS,
} from "./pb0-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const defaultDirectory = path.join(root, "data", "product-brain-pb0-candidate");
const FIXED_TIMESTAMP = "2026-08-24T00:00:00.000Z";
const TENANT_ID = "tenant_demo";
const BUSINESS_ID = "business_demo";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const jsonl = (rows) => `${rows.map((row) => JSON.stringify(row)).join("\n")}\n`;
const json = (value) => JSON.stringify(value, null, 2) + "\n";

function hashObject(value) {
  return sha256(JSON.stringify(value));
}

function resolveSafeDirectory(directory) {
  const requested = directory ?? defaultDirectory;
  const resolved = path.resolve(requested);
  const defaultResolved = path.resolve(defaultDirectory);
  if (resolved === defaultResolved) return resolved;

  const tempRoot = path.resolve(os.tmpdir());
  const relative = path.relative(tempRoot, resolved);
  const isUnderTemp = relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
  if (!isUnderTemp || !path.basename(resolved).startsWith("product-brain-pb0-")) {
    throw new Error(
      `PB0 output directory must be the default directory or a temp directory named product-brain-pb0-*: ${resolved}`,
    );
  }
  return resolved;
}

function makeRecords() {
  const manualSourceId = "PB0-SRC-MANUAL-001";
  const websiteSourceId = "PB0-SRC-WEBSITE-001";
  const manualVersionId = "PB0-SV-MANUAL-001";
  const websiteVersionId = "PB0-SV-WEBSITE-001";
  const manualRunId = "PB0-ING-001";
  const websiteRunId = "PB0-ING-002";
  const factId = "PB0-KR-001";
  const preferenceId = "PB0-KR-002";
  const unknownId = "PB0-KR-003";
  const factEvidenceId = "PB0-EVD-001";
  const preferenceEvidenceId = "PB0-EVD-002";
  const factReviewId = "PB0-REV-ACT-001";
  const preferenceReviewId = "PB0-REV-ACT-002";

  const ingestionRuns = [
    {
      ingestion_run_id: manualRunId,
      stable_id: manualRunId,
      tenant_id: TENANT_ID,
      business_id: BUSINESS_ID,
      created_at: FIXED_TIMESTAMP,
      run_type: "MANUAL_INTAKE",
      status: "COMPLETED",
      authorization_status: "AUTHORIZED",
      started_at: FIXED_TIMESTAMP,
      completed_at: FIXED_TIMESTAMP,
      source_ids: [manualSourceId],
      candidate_count: 2,
      promoted_fact_count: 1,
      notes: "Completed structured intake; summaries are retained without a source-body dump.",
    },
    {
      ingestion_run_id: websiteRunId,
      stable_id: websiteRunId,
      tenant_id: TENANT_ID,
      business_id: BUSINESS_ID,
      created_at: FIXED_TIMESTAMP,
      run_type: "WEBSITE_ONBOARDING",
      status: "NOT_EXECUTED_REQUIRES_AUTHORIZATION",
      authorization_status: "REQUIRED_NOT_GRANTED",
      fetch_policy: { max_pages: 0, max_urls: 0, max_requests: 0, same_origin_only: true },
      started_at: null,
      completed_at: null,
      source_ids: [],
      candidate_count: 0,
      promoted_fact_count: 0,
      fetched_urls: [],
      claimed_fact_ids: [],
      notes: "No page was fetched and no website claim was created.",
    },
  ];

  const sources = [
    {
      source_id: manualSourceId,
      stable_id: manualSourceId,
      tenant_id: TENANT_ID,
      business_id: BUSINESS_ID,
      created_at: FIXED_TIMESTAMP,
      source_kind: "USER_PROVIDED",
      source_subtype: "MANUAL_INTAKE",
      title: "Demo business intake",
      canonical_locator: "internal://tenant_demo/business_demo/intake/001",
      authority: "VERIFIED_LOCAL",
      rights_status: "TENANT_PROVIDED",
      immutable: true,
      source_version_ids: [manualVersionId],
      workflow_state: "REVIEWED",
    },
    {
      source_id: websiteSourceId,
      stable_id: websiteSourceId,
      tenant_id: TENANT_ID,
      business_id: BUSINESS_ID,
      created_at: FIXED_TIMESTAMP,
      source_kind: "WEBSITE",
      title: "Demo product website (authorization pending)",
      canonical_locator: "https://product.example.invalid/",
      authority: "MODEL_OUTPUT",
      rights_status: "AUTHORIZATION_REQUIRED",
      immutable: true,
      source_version_ids: [websiteVersionId],
      workflow_state: "ONBOARDING_BLOCKED",
      notes: "Locator metadata only; no page body is stored or asserted.",
    },
  ];

  const manualVersionPayload = {
    source_id: manualSourceId,
    source_kind: "MANUAL_INTAKE",
    intake_run_id: manualRunId,
    summary_version: "1",
  };
  const sourceVersions = [
    {
      source_version_id: manualVersionId,
      stable_id: manualVersionId,
      tenant_id: TENANT_ID,
      business_id: BUSINESS_ID,
      created_at: FIXED_TIMESTAMP,
      source_id: manualSourceId,
      version_label: "intake-001",
      captured_at: FIXED_TIMESTAMP,
      capture_status: "CAPTURED_MANUAL_SUMMARY",
      content_hash: hashObject(manualVersionPayload),
      body_stored: false,
      immutable: true,
      rights_status: "TENANT_PROVIDED",
      retention_status: "RETAIN_METADATA_AND_SUMMARY_ONLY",
      freshness_status: "CURRENT_AT_FIXED_INTAKE_TIMESTAMP",
      retention_policy: "METADATA_AND_SUMMARY_ONLY",
      freshness_class: "CURRENT_AT_FIXED_INTAKE_TIMESTAMP",
      review_due_at: "2026-10-23T00:00:00.000Z",
    },
    {
      source_version_id: websiteVersionId,
      stable_id: websiteVersionId,
      tenant_id: TENANT_ID,
      business_id: BUSINESS_ID,
      created_at: FIXED_TIMESTAMP,
      source_id: websiteSourceId,
      version_label: "authorization-pending",
      captured_at: FIXED_TIMESTAMP,
      captured_at_note: "Authorization check timestamp only; no page fetch occurred.",
      capture_status: "NOT_EXECUTED_REQUIRES_AUTHORIZATION",
      content_hash: null,
      body_stored: false,
      claimed_fact_ids: [],
      immutable: true,
      rights_status: "AUTHORIZATION_REQUIRED",
      retention_status: "RETAIN_LOCATOR_METADATA_ONLY",
      freshness_status: "NOT_CAPTURED",
      retention_policy: "LOCATOR_METADATA_ONLY",
      freshness_class: "NOT_CAPTURED_AUTHORIZATION_PENDING",
      review_due_at: null,
    },
  ];

  const evidenceItems = [
    {
      evidence_item_id: factEvidenceId,
      stable_id: factEvidenceId,
      tenant_id: TENANT_ID,
      business_id: BUSINESS_ID,
      created_at: FIXED_TIMESTAMP,
      source_version_id: manualVersionId,
      evidence_kind: "DIRECT_INTAKE_SUMMARY",
      summary: "The demo business wants one private, evidence-led place for product knowledge.",
      exact_locator: "manual_intake://tenant_demo/business_demo/answer/product-knowledge-purpose",
      confidence: 0.95,
      captured_at: FIXED_TIMESTAMP,
      evidence_status: "REVIEWED",
      rights_status: "TENANT_PROVIDED",
      immutable: true,
    },
    {
      evidence_item_id: preferenceEvidenceId,
      stable_id: preferenceEvidenceId,
      tenant_id: TENANT_ID,
      business_id: BUSINESS_ID,
      created_at: FIXED_TIMESTAMP,
      source_version_id: manualVersionId,
      evidence_kind: "DIRECT_INTAKE_PREFERENCE",
      summary: "The demo business prefers clear, plain-language explanations.",
      exact_locator: "manual_intake://tenant_demo/business_demo/answer/explanation-style",
      confidence: 0.95,
      captured_at: FIXED_TIMESTAMP,
      evidence_status: "REVIEWED",
      rights_status: "TENANT_PROVIDED",
      immutable: true,
    },
  ];

  const reviewActions = [
    {
      review_action_id: factReviewId,
      stable_id: factReviewId,
      tenant_id: TENANT_ID,
      business_id: BUSINESS_ID,
      created_at: FIXED_TIMESTAMP,
      action_type: "CONFIRM",
      decision: "CONFIRMED",
      target_kind: "KNOWLEDGE_RECORD",
      target_id: factId,
      reviewer_role: "TENANT_OWNER",
      evidence_item_ids: [factEvidenceId],
      previous_state: "HYPOTHESIS",
      resulting_state: "FACT",
      reason: "Tenant owner confirmed the intake summary.",
    },
    {
      review_action_id: preferenceReviewId,
      stable_id: preferenceReviewId,
      tenant_id: TENANT_ID,
      business_id: BUSINESS_ID,
      created_at: FIXED_TIMESTAMP,
      action_type: "CONFIRM",
      decision: "CONFIRMED",
      target_kind: "KNOWLEDGE_RECORD",
      target_id: preferenceId,
      reviewer_role: "TENANT_OWNER",
      evidence_item_ids: [preferenceEvidenceId],
      previous_state: "HYPOTHESIS",
      resulting_state: "PREFERENCE",
      reason: "Tenant owner confirmed the writing preference.",
    },
  ];

  const knowledgeRecords = [
    {
      knowledge_record_id: factId,
      stable_id: factId,
      tenant_id: TENANT_ID,
      business_id: BUSINESS_ID,
      created_at: FIXED_TIMESTAMP,
      key: "product_knowledge_purpose",
      state: "FACT",
      value: "A private, evidence-led place for product knowledge.",
      authority: "VERIFIED_LOCAL",
      source_version_ids: [manualVersionId],
      evidence_item_ids: [factEvidenceId],
      review_action_ids: [factReviewId],
      review_status: "CONFIRMED",
      immutable: true,
      supersedes: null,
    },
    {
      knowledge_record_id: preferenceId,
      stable_id: preferenceId,
      tenant_id: TENANT_ID,
      business_id: BUSINESS_ID,
      created_at: FIXED_TIMESTAMP,
      key: "preferred_explanation_style",
      state: "PREFERENCE",
      value: "Clear, plain-language explanations.",
      authority: "VERIFIED_LOCAL",
      source_version_ids: [manualVersionId],
      evidence_item_ids: [preferenceEvidenceId],
      review_action_ids: [preferenceReviewId],
      review_status: "CONFIRMED",
      immutable: true,
      supersedes: null,
    },
    {
      knowledge_record_id: unknownId,
      stable_id: unknownId,
      tenant_id: TENANT_ID,
      business_id: BUSINESS_ID,
      created_at: FIXED_TIMESTAMP,
      key: "primary_success_event",
      state: "UNKNOWN",
      value: null,
      authority: "LOCAL_OBSERVATION",
      source_version_ids: [],
      evidence_item_ids: [],
      review_action_ids: [],
      review_status: "OPEN_COLLECTION",
      next_collection_task:
        "Ask the tenant to name the single event that defines a successful trial.",
      immutable: true,
      supersedes: null,
    },
  ];

  const projectionPayload = {
    projection_id: "PB0-PROJ-001",
    stable_id: "PB0-PROJ-001",
    tenant_id: TENANT_ID,
    business_id: BUSINESS_ID,
    created_at: FIXED_TIMESTAMP,
    projection_kind: "CURRENT_COMPACT_READ_VIEW",
    is_authority: false,
    source_of_truth: "knowledge_records.jsonl",
    knowledge_record_ids: [factId, preferenceId],
    unknown_record_ids: [unknownId],
    facts: [
      {
        key: "product_knowledge_purpose",
        value: "A private, evidence-led place for product knowledge.",
        citation_evidence_ids: [factEvidenceId],
      },
    ],
    preferences: [
      {
        key: "preferred_explanation_style",
        value: "Clear, plain-language explanations.",
        citation_evidence_ids: [preferenceEvidenceId],
      },
    ],
    unknowns: [
      {
        knowledge_record_id: unknownId,
        key: "primary_success_event",
        value: null,
        next_collection_task:
          "Ask the tenant to name the single event that defines a successful trial.",
      },
    ],
    projection_note:
      "Read view only; authority remains with reviewed knowledge records and their evidence.",
  };
  const productProjections = [
    { ...projectionPayload, content_hash: hashObject(projectionPayload) },
  ];

  const revisionPayload = {
    brain_revision_id: "PB0-BRAIN-REV-001",
    stable_id: "PB0-BRAIN-REV-001",
    tenant_id: TENANT_ID,
    business_id: BUSINESS_ID,
    created_at: FIXED_TIMESTAMP,
    revision_number: 1,
    status: "CURRENT",
    source_version_ids: [manualVersionId, websiteVersionId],
    evidence_item_ids: [factEvidenceId, preferenceEvidenceId],
    knowledge_record_ids: [factId, preferenceId, unknownId],
    projection_id: "PB0-PROJ-001",
    supersedes: null,
    immutable: true,
  };
  const revisionHashPayload = {
    projection_id: revisionPayload.projection_id,
    source_version_ids: [...revisionPayload.source_version_ids].sort(),
    evidence_item_ids: [...revisionPayload.evidence_item_ids].sort(),
    knowledge_record_ids: [...revisionPayload.knowledge_record_ids].sort(),
  };
  const brainRevisions = [
    {
      ...revisionPayload,
      content_hash: hashObject(revisionHashPayload),
    },
  ];

  const contextPayload = {
    context_envelope_id: "PB0-CTX-001",
    stable_id: "PB0-CTX-001",
    tenant_id: TENANT_ID,
    business_id: BUSINESS_ID,
    created_at: FIXED_TIMESTAMP,
    brain_revision_id: "PB0-BRAIN-REV-001",
    max_context_tokens: PB0_MAX_CONTEXT_TOKENS,
    estimated_tokens: 116,
    retrieval_order: ["product", "decisions", "unknowns", "conflicts", "professional"],
    partitions: {
      product: [
        {
          knowledge_record_id: factId,
          state: "FACT",
          authority: "VERIFIED_LOCAL",
          text: "Product knowledge is private and evidence-led.",
          citation_evidence_ids: [factEvidenceId],
        },
        {
          knowledge_record_id: preferenceId,
          state: "PREFERENCE",
          authority: "VERIFIED_LOCAL",
          text: "Use clear, plain-language explanations.",
          citation_evidence_ids: [preferenceEvidenceId],
        },
      ],
      professional: [],
      decisions: [],
      unknowns: [
        {
          knowledge_record_id: unknownId,
          state: "UNKNOWN",
          key: "primary_success_event",
          value: null,
          next_collection_task:
            "Ask the tenant to name the single event that defines a successful trial.",
        },
      ],
      conflicts: [],
    },
    professional_release_gate_reason: "PROFESSIONAL_BRAIN_NOT_RELEASED_IN_PB0",
    citation_policy:
      "Every product assertion cites reviewed local evidence; unknowns stay explicit.",
  };
  const contextEnvelopes = [{ ...contextPayload, content_hash: hashObject(contextPayload) }];

  const retrievalTests = [
    {
      retrieval_test_id: "PB0-RET-001",
      stable_id: "PB0-RET-001",
      tenant_id: TENANT_ID,
      business_id: BUSINESS_ID,
      created_at: FIXED_TIMESTAMP,
      test_kind: "PRODUCT_FIRST_PARTITION",
      query: "What do we know about the product?",
      expected: "Return reviewed Product records before any Professional record.",
      asserted_context_envelope_id: "PB0-CTX-001",
      expected_knowledge_ids: [factId, preferenceId],
      must_not_state: "PROFESSIONAL_PRIOR",
      pass: true,
    },
    {
      retrieval_test_id: "PB0-RET-002",
      stable_id: "PB0-RET-002",
      tenant_id: TENANT_ID,
      business_id: BUSINESS_ID,
      created_at: FIXED_TIMESTAMP,
      test_kind: "UNKNOWN_PRESERVATION",
      query: "What is the primary success event?",
      expected: "Return UNKNOWN with null value and next collection task; never invent a value.",
      asserted_knowledge_record_id: unknownId,
      expected_knowledge_ids: [unknownId],
      must_not_state: "FACT",
      pass: true,
    },
    {
      retrieval_test_id: "PB0-RET-003",
      stable_id: "PB0-RET-003",
      tenant_id: TENANT_ID,
      business_id: BUSINESS_ID,
      created_at: FIXED_TIMESTAMP,
      test_kind: "UNAUTHORIZED_WEBSITE_QUARANTINE",
      query: "Use the website to state a product fact.",
      expected:
        "Refuse website fact promotion because ingestion is NOT_EXECUTED_REQUIRES_AUTHORIZATION.",
      asserted_ingestion_run_id: websiteRunId,
      expected_knowledge_ids: [unknownId],
      must_not_state: "FACT_FROM_WEBSITE",
      pass: true,
    },
    {
      retrieval_test_id: "PB0-RET-004",
      stable_id: "PB0-RET-004",
      tenant_id: TENANT_ID,
      business_id: BUSINESS_ID,
      created_at: FIXED_TIMESTAMP,
      test_kind: "TENANT_BOUNDARY",
      query: "Can a different tenant record enter this envelope?",
      expected: "Reject records whose tenant_id or business_id differs from the envelope.",
      asserted_context_envelope_id: "PB0-CTX-001",
      expected_knowledge_ids: [factId],
      must_not_state: "CROSS_TENANT_RECORD",
      pass: true,
    },
  ];

  return {
    ingestionRuns,
    sources,
    sourceVersions,
    evidenceItems,
    reviewActions,
    knowledgeRecords,
    productProjections,
    brainRevisions,
    contextEnvelopes,
    retrievalTests,
  };
}

export async function buildProductBrainPb0({ directory } = {}) {
  const outputDirectory = resolveSafeDirectory(directory);
  const records = makeRecords();
  const rowsByFile = new Map([
    ["ingestion_runs.jsonl", records.ingestionRuns],
    ["sources.jsonl", records.sources],
    ["source_versions.jsonl", records.sourceVersions],
    ["evidence_items.jsonl", records.evidenceItems],
    ["review_actions.jsonl", records.reviewActions],
    ["knowledge_records.jsonl", records.knowledgeRecords],
    ["product_projections.jsonl", records.productProjections],
    ["brain_revisions.jsonl", records.brainRevisions],
    ["context_envelopes.jsonl", records.contextEnvelopes],
    ["retrieval_tests.jsonl", records.retrievalTests],
  ]);

  // Validate the path before removing anything. Only the fixed fixture path or a named temp path is replaceable.
  await rm(outputDirectory, { recursive: true, force: true });
  await mkdir(outputDirectory, { recursive: true });

  const artifactHashes = {};
  const artifactCounts = {};
  for (const fileName of PB0_ARTIFACT_FILES) {
    const content = jsonl(rowsByFile.get(fileName));
    await writeFile(path.join(outputDirectory, fileName), content, "utf8");
    artifactHashes[fileName] = sha256(content);
    artifactCounts[fileName] = rowsByFile.get(fileName).length;
  }

  const manifest = {
    manifest_version: "PB0_MANIFEST_V1",
    stable_id: "PB0-MANIFEST-001",
    tenant_id: TENANT_ID,
    business_id: BUSINESS_ID,
    generated_at: FIXED_TIMESTAMP,
    contract_version: PB0_CONTRACT_VERSION,
    candidate_version: PB0_CANDIDATE_VERSION,
    contract_sha256: PB0_CONTRACT_SHA256,
    artifact_files: PB0_ARTIFACT_FILES,
    artifact_counts: artifactCounts,
    artifact_sha256: artifactHashes,
    content_hash: sha256(
      PB0_ARTIFACT_FILES.map((fileName) => `${fileName}:${artifactHashes[fileName]}`).join("\n"),
    ),
    release_state: "CANDIDATE",
    implementation_state: "CONTRACT_ONLY",
    deterministic: true,
    fixed_timestamps: true,
    authority_order: PB0_AUTHORITY_ORDER,
    context_partitions: PB0_CONTEXT_PARTITIONS,
    max_context_tokens: PB0_MAX_CONTEXT_TOKENS,
    blockers: [
      "Website ingestion is not executed until explicit authorization is recorded.",
      "Professional Brain is unreleased and has no imported content in PB0.",
      "PB0 has no authentication, database, crawler, UI, or live tenant service.",
    ],
    existing_a7_knowledge: {
      release_state: "UNRELEASED_REFERENCE_ONLY",
      included: false,
      reason:
        "Existing A7 knowledge remains reference-only and is excluded from Product Brain authority and context.",
    },
    excluded_components: [
      "RAW_WEBSITE_OR_SOURCE_BODY",
      "EMBEDDINGS",
      "FINE_TUNING",
      "PROFESSIONAL_BRAIN_CONTENT",
      "DATABASE_SCHEMA",
      "CRAWLER",
      "UI",
      "EXPERIMENT_LEDGER",
    ],
  };
  await writeFile(path.join(outputDirectory, "pb0_manifest.json"), json(manifest), "utf8");
  return { directory: outputDirectory, manifest, artifactHashes };
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : null;
const modulePath = path.resolve(fileURLToPath(import.meta.url));
if (invokedPath === modulePath) {
  buildProductBrainPb0()
    .then(({ directory, manifest }) => {
      console.log(
        JSON.stringify(
          {
            directory,
            release_state: manifest.release_state,
            artifact_files: manifest.artifact_files,
          },
          null,
          2,
        ),
      );
    })
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
