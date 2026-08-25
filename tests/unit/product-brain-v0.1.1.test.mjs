import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  composeProductContextFromCanonicalRecords,
  createTrustedProductContextBuilder,
  ContextBudgetOverflowError,
  estimateContextTokens,
  ProductContextAuthorityError,
} from "../../lib/product-brain/v0.1.1/index.mjs";
import {
  applyManualReviewCorrectionFromCanonicalRecords,
  applyManualReviewDecisionsFromCanonicalRecords,
} from "../../lib/product-brain/v0.1.1/manual-corrections.mjs";
import { buildProductBrainV011 } from "../../lib/product-brain/v0.1.1/build-candidate.mjs";
import { validateProductBrainV011 } from "../../scripts/validate-product-brain-v0.1.1.mjs";

const at = "2026-08-25T00:00:00.000Z";
const tenant = "tenant-a";
const business = "business-a";
const evidence = (id, scope = { tenant_id: tenant, business_id: business }) => ({
  evidence_item_id: id,
  stable_id: id,
  ...scope,
  evidence_status: "REVIEWED",
  qualified: true,
  created_at: at,
});
const fact = (id, key, value, extra = {}) => ({
  business_fact_id: id,
  stable_id: id,
  tenant_id: tenant,
  business_id: business,
  key,
  claim_key: key,
  value,
  state: "FACT",
  review_status: "CONFIRMED",
  authority: "VERIFIED_LOCAL",
  evidence_item_ids: [`E-${id}`],
  importance: "HIGH",
  ...extra,
});
const hypothesis = (id, key, value, extra = {}) => ({
  business_hypothesis_id: id,
  stable_id: id,
  tenant_id: tenant,
  business_id: business,
  key,
  value,
  state: "HYPOTHESIS",
  authority: "LOCAL_OBSERVATION",
  evidence_item_ids: [`E-${id}`],
  ...extra,
});

function records(overrides = {}) {
  const facts = [
    fact("F-PRICE", "pricing", "$49/month"),
    fact("F-AUDIENCE", "customer segment", "indie SaaS founders", { importance: "CRITICAL" }),
    ...Array.from({ length: 310 }, (_, index) =>
      fact(
        `F-IRRELEVANT-${String(index).padStart(3, "0")}`,
        `unrelated-${index}`,
        `unrelated detail ${index}`,
        { importance: "LOW" },
      ),
    ),
  ];
  const unknowns = [
    {
      unknown_id: "U-BLOCKING",
      stable_id: "U-BLOCKING",
      tenant_id: tenant,
      business_id: business,
      state: "UNKNOWN",
      status: "OPEN",
      blocking: true,
      question: "Which activation event is required?",
      importance: "HIGH",
      unresolved: true,
    },
    {
      unknown_id: "U-REJECTED",
      stable_id: "U-REJECTED",
      tenant_id: tenant,
      business_id: business,
      state: "UNKNOWN",
      status: "REJECTED",
      question: "Rejected question",
      unresolved: true,
    },
    {
      unknown_id: "U-RESOLVED",
      stable_id: "U-RESOLVED",
      tenant_id: tenant,
      business_id: business,
      state: "UNKNOWN",
      status: "RESOLVED",
      question: "Resolved question",
      unresolved: false,
    },
    {
      unknown_id: "U-ARCHIVED",
      stable_id: "U-ARCHIVED",
      tenant_id: tenant,
      business_id: business,
      state: "UNKNOWN",
      status: "OPEN",
      question: "Archived question",
      archived_at: at,
      unresolved: true,
    },
  ];
  const directives = [
    {
      directive_id: "D-CONSTRAINT",
      stable_id: "D-CONSTRAINT",
      tenant_id: tenant,
      business_id: business,
      directive_type: "CONSTRAINT",
      value: "No paid ads",
      blocking: true,
    },
  ];
  const conflicts = [
    {
      conflict_id: "C-BLOCK",
      stable_id: "C-BLOCK",
      tenant_id: tenant,
      business_id: business,
      severity: "CRITICAL",
      blocking: true,
      key: "pricing",
      value: "Conflicting price",
    },
  ];
  const globalEvidence = evidence("PE-1", { tenant_id: null, business_id: null });
  const professional = [
    {
      professional_record_id: "P-GLOBAL",
      stable_id: "P-GLOBAL",
      tenant_id: null,
      business_id: null,
      scope: "GLOBAL",
      key: "pricing",
      text: "Test price sensitivity before scaling",
      problem_types: ["PRICING"],
      lane_ids: ["E"],
      route_ids: ["MC03-ROUTER-008"],
      evidence_item_ids: ["PE-1"],
      rights: { runtime_use: true },
      qualification_status: "QUALIFIED",
      contradiction_status: "CLEAR",
    },
  ];
  return {
    facts,
    hypotheses: [hypothesis("H-LANDING", "landing page", "clarify value proposition")],
    unknowns,
    directives,
    conflicts,
    evidenceItems: [
      ...facts.map((row) => evidence(`E-${row.business_fact_id}`)),
      evidence("E-H-LANDING"),
      globalEvidence,
    ],
    decisions: [
      {
        decision_id: "DEC-PRICING",
        tenant_id: tenant,
        business_id: business,
        key: "pricing review",
        value: "Review monthly price",
        status: "RECENT",
      },
    ],
    professional,
    professionalRelease: { release_id: "MC-RELEASE-1", status: "APPROVED", rights_allowed: true },
    professionalRights: professional.map((row) => ({
      professional_record_id: row.professional_record_id,
      runtime_use: true,
      status: "APPROVED_RUNTIME_USE",
    })),
    ...overrides,
  };
}

function compose(overrides = {}, options = {}) {
  return composeProductContextFromCanonicalRecords({
    tenantId: tenant,
    businessId: business,
    task: "improve pricing conversion",
    query: "pricing conversion",
    problemType: "pricing",
    tokenBudget: 2200,
    createdAt: at,
    records: records(overrides),
    ...options,
  });
}

function store(overrides = {}) {
  const source = records(overrides);
  return {
    businesses: [{ business_id: business, tenant_id: tenant, owner_id: "user-1" }],
    memberships: [
      { business_id: business, tenant_id: tenant, user_id: "user-1", status: "ACTIVE" },
    ],
    ...source,
    professionalRecords: source.professional,
    professionalRelease: source.professionalRelease,
    professionalRights: source.professionalRights,
  };
}

test("pure composer is canonical-record-only and runtime builder rejects forged authority fields", async () => {
  const runtime = createTrustedProductContextBuilder({
    canonicalStore: store(),
    resolveAuthenticatedActor: async () => ({ id: "user-1", authenticated: true }),
    clock: () => at,
  });
  await assert.rejects(
    () =>
      runtime.buildProductContext({
        actor: { id: "forged" },
        businessId: business,
        task: "pricing",
        query: "price",
      }),
    /forbidden/i,
  );
  await assert.rejects(
    () =>
      runtime.buildProductContext({
        canonicalStore: store(),
        businessId: business,
        task: "pricing",
        query: "price",
      }),
    ProductContextAuthorityError,
  );
  await assert.rejects(
    () =>
      runtime.buildProductContext({
        businessId: business,
        task: "pricing",
        query: "price",
        professionalRelease: { status: "APPROVED" },
      }),
    ProductContextAuthorityError,
  );
  const context = await runtime.buildProductContext({
    businessId: business,
    task: "pricing conversion",
    query: "pricing",
    problemType: "pricing",
    tokenBudget: 10,
  });
  assert.equal(context.tenant_id, tenant);
  assert.equal(context.professional_records_are_global, true);
  assert.equal(context.consequential_actions_enabled, false);
  assert.equal(context.max_context_tokens, 1000);
  const decision = await runtime.buildDecisionContext({
    businessId: business,
    decisionTask: "pricing decision",
    query: "pricing",
  });
  assert.equal(decision.task, "pricing decision");
});

test("hard priority reserves directives, conflicts, and blocking unknowns before optional Professional material", () => {
  const context = compose(
    {
      professional: Array.from({ length: 20 }, (_, i) => ({
        professional_record_id: `P-${i}`,
        tenant_id: null,
        business_id: null,
        scope: "GLOBAL",
        key: "pricing",
        text: "professional price guidance",
        problem_types: ["PRICING"],
        lane_ids: ["E"],
        route_ids: ["MC03-ROUTER-008"],
        evidence_item_ids: ["PE-1"],
        rights: { runtime_use: true },
        qualification_status: "QUALIFIED",
      })),
    },
    { tokenBudget: 1000 },
  );
  assert.equal(
    context.partitions.directives.some((row) => row.record_id === "D-CONSTRAINT"),
    true,
  );
  assert.equal(
    context.partitions.conflicts.some((row) => row.record_id === "C-BLOCK"),
    true,
  );
  assert.equal(
    context.partitions.unknowns.some((row) => row.record_id === "U-BLOCKING"),
    true,
  );
  assert.equal(context.partitions.professional.length < 20, true);
  assert.equal(context.omitted_record_ids.length > 0, true);
});

test("query-specific deterministic retrieval excludes 300+ unrelated Product rows", () => {
  const first = compose();
  const second = compose();
  assert.equal(first.content_hash, second.content_hash);
  assert.equal(
    first.partitions.facts.some((row) => row.record_id === "F-PRICE"),
    true,
  );
  assert.equal(
    first.partitions.facts.some((row) => row.record_id.startsWith("F-IRRELEVANT")),
    false,
  );
  assert.equal(
    first.included_record_ids.some((id) => id.startsWith("F-IRRELEVANT")),
    false,
  );
  assert.equal(first.omission_reasons["F-IRRELEVANT-000"], "QUERY_MISMATCH");
  assert.equal(first.estimated_tokens, estimateContextTokens(first));
  assert.equal(first.estimated_tokens <= first.max_context_tokens, true);
  assert.equal(first.omitted_record_count >= 300, true);
  assert.equal(first.omitted_details_truncated, true);
});

test("GLOBAL Professional retrieval is approved, qualified, rights-gated, and cannot overwrite a private fact", () => {
  const context = compose();
  const professional = context.partitions.professional.find((row) => row.record_id === "P-GLOBAL");
  assert.ok(professional);
  assert.equal(professional.scope, "GLOBAL");
  assert.equal(
    context.partitions.facts.find((row) => row.record_id === "F-PRICE").value,
    "$49/month",
  );
  const unreleased = compose({ professionalRelease: { status: "UNRELEASED" } });
  assert.equal(unreleased.partitions.professional.length, 0);
  const wrongRoute = compose({
    professional: records().professional.map((row) => ({
      ...row,
      problem_types: ["RETENTION"],
    })),
  });
  assert.equal(wrongRoute.partitions.professional.length, 0);
});

test("rejected, stale, expired hypotheses and decisions never enter runtime context", () => {
  const context = compose({
    hypotheses: [
      hypothesis("H-OK", "pricing hypothesis", "test pricing"),
      hypothesis("H-REJECTED", "pricing rejected", "bad", { review_status: "REJECTED" }),
      hypothesis("H-STALE", "pricing stale", "old", { freshness: "STALE" }),
      hypothesis("H-EXPIRED", "pricing expired", "old", {
        expires_at: "2020-01-01T00:00:00.000Z",
      }),
    ],
    decisions: [
      {
        decision_id: "DEC-CURRENT",
        tenant_id: tenant,
        business_id: business,
        key: "pricing decision",
        value: "Current pricing decision",
      },
      {
        decision_id: "DEC-REJECTED",
        tenant_id: tenant,
        business_id: business,
        key: "pricing rejected",
        value: "Rejected decision",
        review_status: "REJECTED",
      },
      {
        decision_id: "DEC-STALE",
        tenant_id: tenant,
        business_id: business,
        key: "pricing stale",
        value: "Stale decision",
        freshness: "STALE",
      },
    ],
    evidenceItems: [
      ...records().evidenceItems,
      evidence("E-H-OK"),
      evidence("E-H-REJECTED"),
      evidence("E-H-STALE"),
      evidence("E-H-EXPIRED"),
    ],
  });
  assert.deepEqual(
    context.partitions.hypotheses.map((row) => row.record_id),
    ["H-OK"],
  );
  assert.deepEqual(
    context.partitions.decisions.map((row) => row.record_id),
    ["DEC-CURRENT"],
  );
});

test("soft preferences are omittable and cannot cause mandatory overflow", () => {
  const context = compose(
    {
      directives: [
        {
          directive_id: "D-HARD",
          tenant_id: tenant,
          business_id: business,
          directive_type: "CONSTRAINT",
          value: "Never publish without approval",
        },
        ...Array.from({ length: 20 }, (_, index) => ({
          directive_id: `D-PREFERENCE-${index}`,
          tenant_id: tenant,
          business_id: business,
          directive_type: "PREFERENCE",
          value: `Optional tone preference ${index} ${"detail ".repeat(30)}`,
        })),
      ],
    },
    { tokenBudget: 1000 },
  );
  assert.equal(
    context.partitions.directives.some((row) => row.record_id === "D-HARD"),
    true,
  );
  assert.equal(context.omission_reason_counts.LOWER_PRIORITY_TOKEN_BUDGET > 0, true);
  assert.equal(context.estimated_tokens <= context.max_context_tokens, true);
});

test("authoritative business disagreement emits BUSINESS_EVIDENCE_CONFLICT prominently", () => {
  const conflictingFacts = [fact("F-1", "price", "$49"), fact("F-2", "price", "$99")];
  const context = compose({
    facts: conflictingFacts,
    evidenceItems: conflictingFacts.map((row) => evidence(`E-${row.business_fact_id}`)),
  });
  const conflict = context.partitions.conflicts.find(
    (row) => row.conflict_type === "BUSINESS_EVIDENCE_CONFLICT",
  );
  assert.ok(conflict);
  assert.equal(conflict.blocking, true);
  assert.equal(conflict.severity, "CRITICAL");
});

test("manual correction appends immutable USER_CORRECTION evidence and preserves original evidence", () => {
  const bundle = {
    tenant_id: tenant,
    business_id: business,
    knowledgeRecords: [fact("F-CORRECT", "offer", "Wrong answer")],
    evidenceItems: [evidence("E-F-CORRECT")],
    reviewActions: [],
  };
  const next = applyManualReviewCorrectionFromCanonicalRecords(bundle, {
    recordId: "F-CORRECT",
    correctedValue: "Correct answer",
    reviewer: { id: "reviewer-1", authenticated: true },
    reviewedAt: at,
  });
  const corrected = next.knowledgeRecords[0];
  const correction = next.evidenceItems.find((row) => row.evidence_kind === "USER_CORRECTION");
  assert.equal(corrected.value, "Correct answer");
  assert.equal(corrected.evidence_item_ids.includes("E-F-CORRECT"), true);
  assert.equal(corrected.evidence_item_ids.includes(correction.evidence_item_id), true);
  assert.equal(
    correction.original_value_hash,
    createHash("sha256").update('"Wrong answer"').digest("hex"),
  );
  assert.equal(correction.corrected_value, "Correct answer");
  assert.equal(correction.reviewer_id, "reviewer-1");
  assert.equal(correction.target_record_id, "F-CORRECT");
  assert.equal(bundle.knowledgeRecords[0].value, "Wrong answer");
  assert.throws(
    () =>
      applyManualReviewCorrectionFromCanonicalRecords(bundle, {
        recordId: "F-CORRECT",
        correctedValue: "X",
        reviewer: { reviewerId: "forged", id: "reviewer-1" },
        reviewedAt: at,
      }),
    /CALLER_REVIEWER_FORGED|reviewer/i,
  );
});

test("rejected, resolved, archived, and null-confirmed UNKNOWN records never enter Product context", () => {
  const context = compose();
  const unknownIds = context.partitions.unknowns.map((row) => row.record_id);
  assert.deepEqual(unknownIds, ["U-BLOCKING"]);
  const bundle = {
    knowledgeRecords: [{ ...records().unknowns[0], review_status: "PENDING_REVIEW", value: null }],
    evidenceItems: [],
    reviewActions: [],
  };
  assert.throws(
    () =>
      applyManualReviewDecisionsFromCanonicalRecords(bundle, {
        decisions: [{ record_id: "U-BLOCKING", decision: "CONFIRM" }],
        reviewer: { id: "reviewer-1" },
        reviewedAt: at,
      }),
    /UNKNOWN/i,
  );
});

test("mandatory overflow fails closed instead of omitting blockers", () => {
  assert.throws(
    () =>
      compose(
        {
          directives: Array.from({ length: 8 }, (_, i) => ({
            directive_id: `D-${i}`,
            tenant_id: tenant,
            business_id: business,
            directive_type: "CONSTRAINT",
            value: "A very large hard constraint that must not be silently dropped.",
          })),
        },
        { tokenBudget: 100 },
      ),
    ContextBudgetOverflowError,
  );
});

test("validator passes frozen candidate and old v0.1 remains an independent artifact", async () => {
  const result = await validateProductBrainV011();
  assert.deepEqual(result.errors, []);
  assert.equal(result.counts.release_tests >= 10, true);
  const old = await readFile(
    "data/product-brain-v0.1-candidate/product_brain_v0.1_manifest.json",
    "utf8",
  );
  assert.match(old, /PRIVATE_PRODUCT_BRAIN_V0_1/);
});

test("candidate builder reproduces every frozen v0.1.1 artifact byte-for-byte", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "product-brain-v011-"));
  try {
    await buildProductBrainV011({ directory });
    for (const name of [
      "contract.json",
      "context_priority_policy.json",
      "unknown_lifecycle.json",
      "release_tests.jsonl",
      "product_brain_v0.1.1_manifest.json",
    ]) {
      const [actual, frozen] = await Promise.all([
        readFile(path.join(directory, name)),
        readFile(path.join("data", "product-brain-v0.1.1-candidate", name)),
      ]);
      assert.deepEqual(actual, frozen, `${name} drifted from deterministic build output`);
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
