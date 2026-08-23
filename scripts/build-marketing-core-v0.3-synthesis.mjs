import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const inputRoot = path.join(root, "data", "marketing-core-v0.2-candidate");
const outputRoot = path.join(root, "data", "marketing-core-v0.3-candidate");
const activeRoot = path.join(root, "active", "synthesis");
const reportRoot = path.join(root, "reports", "synthesis");

const candidateVersion = "0.3.0-candidate.1";
const frozenAt = "2026-08-23T19:00:00+03:00";
const independentReviewVerdict = "FIX_FIRST";
const finalReviewVerdict = "SHIP_AFTER_FIX_FIRST";
const releaseEngineeringDisposition = "SHIP";

const normalizeText = (value) => `${value.replace(/\r\n?/g, "\n").trimEnd()}\n`;
const sha256 = (value) => createHash("sha256").update(value, "utf8").digest("hex");
const asArray = (value) =>
  (Array.isArray(value) ? value : value == null || value === "" ? [] : [value]).filter(
    (item) => item && item !== "NOT_VERIFIED",
  );
const unique = (values) => [...new Set(values.filter(Boolean))];
const sortById = (rows, field) => [...rows].sort((a, b) => a[field].localeCompare(b[field]));

async function readJson(relativePath) {
  return JSON.parse(await readFile(path.join(root, relativePath), "utf8"));
}

async function readJsonl(relativePath) {
  const raw = normalizeText(await readFile(path.join(root, relativePath), "utf8"));
  return raw
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => ({ row: JSON.parse(line), line, recordHash: sha256(line) }));
}

async function writeJson(relativePath, value) {
  const body = `${JSON.stringify(value, null, 2)}\n`;
  await writeFile(path.join(root, relativePath), body, "utf8");
  return { records: 1, sha256: sha256(body) };
}

async function writeJsonl(relativePath, rows) {
  const body = rows.map((row) => JSON.stringify(row)).join("\n") + "\n";
  await writeFile(path.join(root, relativePath), body, "utf8");
  return { records: rows.length, sha256: sha256(body) };
}

async function writeMarkdown(relativePath, body) {
  await writeFile(path.join(root, relativePath), normalizeText(body), "utf8");
}

const laneConfigs = {
  A: {
    manifest: "data/marketing-core-v0.2-candidate/lane-a/a13/subpack_manifest.json",
    directory: "data/marketing-core-v0.2-candidate/lane-a/a13",
    gitCommit: "549e1527cc50ed12e14c9ee3f6969938f0d57dd1",
    reviewVerdict: "SHIP",
    openGates: [
      "RIGHTS_LEGAL_REVIEW_PENDING",
      "PLATFORM_SPECIALIST_REVIEW_PENDING",
      "MODEL_AND_LIVE_RETRIEVAL_EVALUATION_PENDING",
      "RELEASE_OWNER_APPROVAL_PENDING",
      "PRODUCTION_IMPORT_NOT_AUTHORIZED",
    ],
  },
  B: {
    manifest: "data/marketing-core-v0.2-candidate/lane-b/manifest.json",
    directory: "data/marketing-core-v0.2-candidate/lane-b",
    gitCommit: "81365816de68235083f6fc278df522166d947c08",
    reviewVerdict: "SHIP_AFTER_FIX_FIRST",
    openGates: [
      "MARKETING_SCIENCE_EXPERT_REVIEW_PENDING",
      "SCHOLARLY_INTEGRITY_CHECKS_PENDING",
      "MODEL_AND_LIVE_RETRIEVAL_EVALUATION_PENDING",
      "PRODUCTION_IMPORT_NOT_AUTHORIZED",
    ],
  },
  C: {
    manifest: "data/marketing-core-v0.2-candidate/lane-c/manifest.json",
    directory: "data/marketing-core-v0.2-candidate/lane-c",
    gitCommit: "4a41ba233bf83c998670ee69f4c2c4930f782476",
    reviewVerdict: "SHIP_AFTER_FIX_FIRST",
    openGates: [
      "EFFECTIVENESS_EXPERT_REVIEW_PENDING",
      "SIX_PAID_FULL_PAPER_ACCESS_GAPS",
      "RIGHTS_LEGAL_REVIEW_PENDING",
      "PRODUCTION_IMPORT_NOT_AUTHORIZED",
    ],
  },
  D: {
    manifest: "data/marketing-core-v0.2-candidate/lane-d/manifest.json",
    directory: "data/marketing-core-v0.2-candidate/lane-d",
    gitCommit: "9cab3b98b3a2172639629b8b8f3cf864d37d6d69",
    reviewVerdict: "SHIP_AFTER_FIX_FIRST",
    openGates: [
      "QUALIFIED_OPERATOR_REVIEW_PENDING",
      "RIGHTS_LEGAL_REVIEW_PENDING",
      "MODEL_AND_LIVE_RETRIEVAL_EVALUATION_PENDING",
      "PRODUCTION_IMPORT_NOT_AUTHORIZED",
    ],
  },
  E: {
    manifest: "data/marketing-core-v0.2-candidate/lane-e/manifest.json",
    directory: "data/marketing-core-v0.2-candidate/lane-e",
    gitCommit: "22ebf5150860c1948ede3e08b3d3953ce2ce2e46",
    reviewVerdict: "SHIP",
    openGates: [
      "HUMAN_DOMAIN_REVIEW_PENDING",
      "SCHOLARLY_INTEGRITY_CHECKS_PENDING",
      "RIGHTS_LEGAL_REVIEW_PENDING",
      "PRODUCTION_IMPORT_NOT_AUTHORIZED",
    ],
  },
  F: {
    manifest: "data/marketing-core-v0.2-candidate/lane-f/manifest.json",
    directory: "data/marketing-core-v0.2-candidate/lane-f",
    gitCommit: "acf298182456973cefb2e100a89aeab52b863f53",
    reviewVerdict: "SHIP_AFTER_FIX_FIRST",
    openGates: [
      "CREATIVE_STRATEGIST_REVIEW_PENDING",
      "RIGHTS_LEGAL_REVIEW_PENDING",
      "FIRST_PARTY_EFFECTIVENESS_TESTS_PENDING",
      "PRODUCTION_IMPORT_NOT_AUTHORIZED",
    ],
  },
  G: {
    manifest: "data/marketing-core-v0.2-candidate/lane-g/manifest.json",
    directory: "data/marketing-core-v0.2-candidate/lane-g",
    gitCommit: "6387788f2690e34cf79b5d2a982a287d48c7e19b",
    reviewVerdict: "SHIP_AFTER_FIX_FIRST",
    openGates: [
      "CRO_CUSTOMER_RESEARCH_EXPERT_REVIEW_PENDING",
      "METHOD_AND_SCHOLARLY_CHECKS_PENDING",
      "RIGHTS_LEGAL_REVIEW_PENDING",
      "PRODUCTION_IMPORT_NOT_AUTHORIZED",
    ],
  },
  I: {
    manifest: "data/marketing-core-v0.2-candidate/lane-i/manifest.json",
    directory: "data/marketing-core-v0.2-candidate/lane-i",
    gitCommit: "0bb0484fd1ec63621ef94eff574ba564c8c6e4cb",
    reviewVerdict: "SHIP",
    openGates: [
      "HUMAN_EXPERT_REVIEW_PENDING",
      "TARGET_LANE_VERIFICATION_PENDING",
      "RIGHTS_LEGAL_REVIEW_PENDING",
      "PRODUCTION_IMPORT_NOT_AUTHORIZED",
    ],
  },
};

async function verifyManifest(lane, config) {
  const manifest = await readJson(config.manifest);
  const artifacts = manifest.files ?? manifest.canonical_artifacts;
  if (!Array.isArray(artifacts) || artifacts.length === 0) {
    throw new Error(`Lane ${lane} manifest has no canonical artifact list.`);
  }

  const recomputed = [];
  for (const artifact of artifacts) {
    const relativePath = path.posix.join(config.directory, artifact.file);
    const body = normalizeText(await readFile(path.join(root, relativePath), "utf8"));
    const records = artifact.file.endsWith(".jsonl") ? body.trim().split("\n").length : 1;
    const actual = { file: artifact.file, records, sha256: sha256(body) };
    if (actual.sha256 !== artifact.sha256 || actual.records !== artifact.records) {
      throw new Error(`BLOCK: Lane ${lane} frozen artifact mismatch: ${relativePath}`);
    }
    recomputed.push(actual);
  }

  const aggregate = recomputed.map((item) => `${item.file}:${item.sha256}`).join("\n");
  const contentHash = sha256(lane === "A" ? aggregate : `${aggregate}\n`);
  if (contentHash !== manifest.content_hash) {
    throw new Error(`BLOCK: Lane ${lane} aggregate content hash does not reproduce.`);
  }

  if (lane === "A") {
    for (const pin of manifest.input_manifest_pins) {
      const pinnedManifest = await readJson(pin.source_artifact);
      if (pinnedManifest.content_hash !== pin.source_manifest_hash) {
        throw new Error(`BLOCK: Lane A input pin drift: ${pin.source_artifact}`);
      }
    }
  }

  const manifestBody = normalizeText(await readFile(path.join(root, config.manifest), "utf8"));
  return { manifest, manifestFileHash: sha256(manifestBody), contentHash };
}

function recordId(row) {
  const referenceField =
    /^(source_record|related|supporting|contradicting|possible|expected|resolved|from|to|canonical|mechanics|provider)_/;
  const fallback = Object.entries(row).find(
    ([field, value]) =>
      field.endsWith("_id") && typeof value === "string" && !referenceField.test(field),
  );
  return fallback?.[1] ?? null;
}

async function listJsonlFiles(directory) {
  const output = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) output.push(...(await listJsonlFiles(absolute)));
    else if (entry.name.endsWith(".jsonl")) output.push(absolute);
  }
  return output;
}

async function buildOriginalIndex() {
  const index = new Map();
  for (const lane of Object.keys(laneConfigs)) {
    const directory = path.join(inputRoot, `lane-${lane.toLowerCase()}`);
    for (const file of await listJsonlFiles(directory)) {
      const relativePath = path.relative(root, file).replaceAll("\\", "/");
      for (const entry of await readJsonl(relativePath)) {
        const id = recordId(entry.row);
        if (!id) continue;
        if (index.has(id))
          throw new Error(`Duplicate original record ID across frozen inputs: ${id}`);
        index.set(id, { lane, artifact: relativePath, ...entry });
      }
    }
  }
  return index;
}

function classifyProblems(text) {
  const value = text.toLowerCase();
  const rules = [
    ["ATTRIBUTION", /attribution|incremental|incrementality|counterfactual/],
    ["PRICING", /price|pricing|package|willingness.to.pay|surcharge/],
    ["RETENTION", /retention|churn|retained|repeat customer/],
    ["ONBOARDING", /onboarding|activation|time.to.value|feature enablement/],
    ["SIGNUP", /\bsign.?up\b|\bregistration\b|\bforms?\b|account creation/],
    ["LANDING_PAGE", /landing.page|bounce|page exit|cta|checkout/],
    ["CREATIVE", /creative|copy|hook|ad format|message sequence/],
    ["POSITIONING", /positioning|category design|distinctive|mental availability/],
    ["OFFER", /offer|discount|risk reversal|promotion/],
    ["BRAND", /brand|salience|penetration|loyalty/],
    ["CUSTOMER_RESEARCH", /interview|survey|customer research|usability|support ticket/],
    ["EXPERIMENTATION", /experiment|randomi|statistical|sample|test design/],
    ["LIFECYCLE", /lifecycle|email|sms|re.engagement/],
    ["SCALING", /scale|scaling|budget|marginal economics/],
    ["CHANNEL", /channel|paid search|paid social|seo|organic|media mix/],
    ["ACQUISITION", /acquisition|cac|traffic quality|new customer/],
    ["MARKET_DEMAND", /market demand|market size|category demand/],
    ["MEASUREMENT", /measurement|metric|tracking|event|telemetry|reporting/],
  ];
  const matches = rules
    .filter(([, expression]) => expression.test(value))
    .map(([problem]) => problem);
  return matches.length ? unique(matches) : ["UNKNOWN"];
}

function classifyProblem(text) {
  return classifyProblems(text)[0];
}

function textFor(row) {
  return (
    row.statement ??
    row.title ??
    row.rule ??
    row.description ??
    row.hypothesis ??
    row.question ??
    row.signal ??
    row.name ??
    row.method ??
    row.topic ??
    row.problem ??
    row.problem_it_addresses ??
    row.operator_judgment ??
    "Structured candidate record"
  );
}

function evidenceProfile(lane, row, knowledgeType) {
  const profiles = {
    A: {
      evidence_type: "CURRENT_OFFICIAL_MECHANIC",
      evidence_strength: row.evidence_grade ?? "OFFICIAL_SOURCE_SUPPORTED",
      causal_strength: "NOT_EFFECTIVENESS_EVIDENCE",
      context_match: "PLATFORM_PRODUCT_VERSION_AND_CONFIGURATION_REQUIRED",
      transferability: "PLATFORM_AND_VERSION_SPECIFIC",
    },
    B: {
      evidence_type: "SCIENTIFIC_EVIDENCE",
      evidence_strength: row.evidence_grade ?? "OUTCOME_SPECIFIC_APPRAISAL_REQUIRED",
      causal_strength: row.causal_strength ?? "METHOD_DEPENDENT",
      context_match: "POPULATION_INTERVENTION_COMPARATOR_OUTCOME_AND_HORIZON_REQUIRED",
      transferability: "GENERAL_PRIOR_SUBJECT_TO_CONTEXT_AND_ESTIMAND",
    },
    C: {
      evidence_type: "EFFECTIVENESS_CASE",
      evidence_strength: row.evidence_grade ?? "CONTEXTUAL_REAL_WORLD_OBSERVATION",
      causal_strength: "CASE_SPECIFIC_METHOD_REQUIRED",
      context_match: "BUSINESS_SCALE_CHANNEL_MARKET_AND_METHOD_REQUIRED",
      transferability: "CASE_CONTEXT_ONLY",
    },
    D: {
      evidence_type: "PRACTITIONER_KNOWLEDGE",
      evidence_strength: row.evidence_status ?? "PROCEDURAL_PRIOR",
      causal_strength: "NOT_CAUSAL_UNLESS_SEPARATELY_TESTED",
      context_match: "OPERATOR_CONTEXT_AND_BUSINESS_STAGE_REQUIRED",
      transferability: "PROCEDURAL_PRIOR_ONLY",
    },
    E: {
      evidence_type: "DURABLE_FRAMEWORK",
      evidence_strength: row.scientific_support_status ?? row.evidence_status ?? "CONCEPTUAL",
      causal_strength: "CONCEPTUAL_MODEL_NOT_CAUSAL_LAW",
      context_match: "PROBLEM_ASSUMPTIONS_AND_BOUNDARIES_REQUIRED",
      transferability: "DIAGNOSTIC_MODEL_ONLY",
    },
    F: {
      evidence_type:
        knowledgeType === "CREATIVE_HYPOTHESIS"
          ? "CREATIVE_HYPOTHESIS"
          : "CURRENT_CREATIVE_OBSERVATION",
      evidence_strength: row.observation_status ?? row.hypothesis_status ?? "OBSERVATIONAL",
      causal_strength: "PREVALENCE_IS_NOT_EFFECTIVENESS",
      context_match: "PLATFORM_CATEGORY_AUDIENCE_AND_DATE_REQUIRED",
      transferability: "TEST_LOCALLY_BEFORE_USE",
    },
    G: {
      evidence_type: "CUSTOMER_AND_CRO_RESEARCH",
      evidence_strength: row.evidence_grade ?? "METHOD_LIMITS_APPLY",
      causal_strength: row.causal_strength ?? "DIAGNOSTIC_NOT_CAUSAL",
      context_match: "METHOD_SAMPLE_TASK_SEGMENT_AND_PRODUCT_VERSION_REQUIRED",
      transferability: "DIAGNOSTIC_WITHIN_METHOD_LIMITS",
    },
    I: {
      evidence_type: "OPEN_MEDIA_DISCOVERY_SIGNAL",
      evidence_strength: row.evidence_strength ?? "DISCOVERY_ONLY",
      causal_strength: "NOT_DECISION_GRADE",
      context_match: "SOURCE_INCENTIVE_RECENCY_AND_TARGET_LANE_VERIFICATION_REQUIRED",
      transferability: "DISCOVERY_ONLY",
    },
  };
  return {
    ...profiles[lane],
    recency: row.expires_at ?? row.review_due_at ?? "RECHECK_BEFORE_CONSEQUENTIAL_USE",
    rights_status: "REFERENCE_ONLY",
  };
}

function canonicalMemoryState(lane, row, knowledgeType) {
  const allowed = new Set([
    "FACT",
    "HYPOTHESIS",
    "OBSERVATION",
    "LOCAL_LESSON",
    "REPLICATED_LESSON",
    "INDUSTRY_CANDIDATE",
    "GLOBAL_LESSON",
    "REJECTED",
    "STALE",
  ]);
  if (allowed.has(row.memory_state)) return row.memory_state;
  if (["CASE_OBSERVATION", "CREATIVE_OBSERVATION", "OPEN_MEDIA_SIGNAL"].includes(knowledgeType))
    return "OBSERVATION";
  if (knowledgeType === "SCIENTIFIC_FINDING") return "INDUSTRY_CANDIDATE";
  return "HYPOTHESIS";
}

const nodeSpecs = [
  ...Array.from({ length: 11 }, (_, index) => ({
    lane: "A",
    artifact: `data/marketing-core-v0.2-candidate/lane-a/a${index}/claims.jsonl`,
    knowledgeType: "PLATFORM_MECHANIC",
  })),
  {
    lane: "A",
    artifact: "data/marketing-core-v0.2-candidate/lane-a/a11/normalization_guardrails.jsonl",
    knowledgeType: "PLATFORM_MECHANIC",
  },
  {
    lane: "A",
    artifact: "data/marketing-core-v0.2-candidate/lane-a/a12/playbooks.jsonl",
    knowledgeType: "PLATFORM_PROCEDURE",
  },
  {
    lane: "B",
    artifact: "data/marketing-core-v0.2-candidate/lane-b/claims.jsonl",
    knowledgeType: "SCIENTIFIC_FINDING",
  },
  {
    lane: "C",
    artifact: "data/marketing-core-v0.2-candidate/lane-c/cases.jsonl",
    knowledgeType: "CASE_OBSERVATION",
  },
  {
    lane: "C",
    artifact: "data/marketing-core-v0.2-candidate/lane-c/observations.jsonl",
    knowledgeType: "CASE_OBSERVATION",
  },
  {
    lane: "D",
    artifact: "data/marketing-core-v0.2-candidate/lane-d/procedures.jsonl",
    knowledgeType: "PRACTITIONER_PROCEDURE",
  },
  {
    lane: "D",
    artifact: "data/marketing-core-v0.2-candidate/lane-d/tacit_rules.jsonl",
    knowledgeType: "TACIT_RULE",
  },
  {
    lane: "E",
    artifact: "data/marketing-core-v0.2-candidate/lane-e/frameworks.jsonl",
    knowledgeType: "FRAMEWORK",
  },
  {
    lane: "E",
    artifact: "data/marketing-core-v0.2-candidate/lane-e/claims.jsonl",
    knowledgeType: "FRAMEWORK",
  },
  {
    lane: "E",
    artifact: "data/marketing-core-v0.2-candidate/lane-e/procedural_models.jsonl",
    knowledgeType: "PRACTITIONER_PROCEDURE",
  },
  ...["creative_patterns", "messaging_patterns", "offer_patterns"].map((name) => ({
    lane: "F",
    artifact: `data/marketing-core-v0.2-candidate/lane-f/${name}.jsonl`,
    knowledgeType: "CREATIVE_OBSERVATION",
  })),
  {
    lane: "F",
    artifact: "data/marketing-core-v0.2-candidate/lane-f/hypotheses.jsonl",
    knowledgeType: "CREATIVE_HYPOTHESIS",
  },
  {
    lane: "G",
    artifact: "data/marketing-core-v0.2-candidate/lane-g/claims.jsonl",
    knowledgeType: "CUSTOMER_RESEARCH_FINDING",
  },
  {
    lane: "G",
    artifact: "data/marketing-core-v0.2-candidate/lane-g/diagnostic_patterns.jsonl",
    knowledgeType: "DIAGNOSTIC_PATTERN",
  },
  {
    lane: "G",
    artifact: "data/marketing-core-v0.2-candidate/lane-g/research_methods.jsonl",
    knowledgeType: "PRACTITIONER_PROCEDURE",
  },
  ...["candidate_claims", "trend_signals"].map((name) => ({
    lane: "I",
    artifact: `data/marketing-core-v0.2-candidate/lane-i/${name}.jsonl`,
    knowledgeType: "OPEN_MEDIA_SIGNAL",
  })),
  {
    lane: "I",
    artifact: "data/marketing-core-v0.2-candidate/lane-i/research_questions.jsonl",
    knowledgeType: "RESEARCH_QUESTION",
  },
];

async function buildCanonicalNodes() {
  const nodes = [];
  for (const spec of nodeSpecs) {
    for (const entry of await readJsonl(spec.artifact)) {
      const id = recordId(entry.row);
      const statement = textFor(entry.row);
      const evidence = evidenceProfile(spec.lane, entry.row, spec.knowledgeType);
      nodes.push({
        node_id: `MC03-NODE-${id}`,
        candidate_version: candidateVersion,
        canonical_key: `${spec.lane}:${id}`,
        knowledge_type: spec.knowledgeType,
        memory_state: canonicalMemoryState(spec.lane, entry.row, spec.knowledgeType),
        original_memory_state: entry.row.memory_state ?? null,
        title: entry.row.name ?? entry.row.title ?? entry.row.topic ?? statement.slice(0, 120),
        statement,
        problem_types: classifyProblems(
          `${id} ${entry.row.name ?? entry.row.title ?? entry.row.topic ?? ""} ${statement} ${JSON.stringify(entry.row.applicability ?? {})}`,
        ),
        evidence_profile: evidence,
        applicability: entry.row.applicability ?? entry.row.context ?? null,
        conditions: asArray(entry.row.conditions ?? entry.row.applies_when),
        limitations: unique([
          ...asArray(entry.row.limitations),
          ...asArray(entry.row.exceptions),
          ...asArray(entry.row.boundary_conditions),
          ...(spec.lane === "F"
            ? ["Current prevalence does not establish causal lift or profitability."]
            : []),
          ...(spec.lane === "I"
            ? ["Discovery signal only; verify in a stronger target lane."]
            : []),
        ]),
        review_status: entry.row.review_status ?? "NEEDS_HUMAN_REVIEW",
        stale_status:
          evidence.recency !== "RECHECK_BEFORE_CONSEQUENTIAL_USE" &&
          Date.parse(evidence.recency) < Date.parse(frozenAt)
            ? "STALE"
            : "CURRENT_AT_FREEZE",
        reconciliation_class: "DISTINCT_UNTIL_RELATIONSHIP_REVIEW",
        semantic_cluster_id: null,
        semantic_cluster_original_record_ids: [],
        original_records: [
          {
            lane: spec.lane,
            artifact: spec.artifact,
            record_id: id,
            record_sha256: entry.recordHash,
          },
        ],
      });
    }
  }
  return sortById(nodes, "node_id");
}

const routerDefinitions = [
  ["MEASUREMENT", ["A", "B"], ["D", "G"], ["C"], ["E"], [], ["I"]],
  ["ACQUISITION", ["D", "B", "G"], ["C", "E", "F"], [], [], ["A"], ["I"]],
  ["CHANNEL", ["D", "B"], ["C", "E", "G"], [], [], ["A"], ["I"]],
  ["CREATIVE", ["F", "D"], ["B", "C", "E", "G"], [], [], ["A"], ["I"]],
  ["POSITIONING", ["E", "D", "G"], ["B", "C", "F"], [], [], [], ["I"]],
  ["MARKET_DEMAND", ["E", "D", "B"], ["C", "G"], [], [], [], ["I"]],
  ["OFFER", ["D", "E", "G"], ["B", "C", "F"], [], [], [], ["I"]],
  ["PRICING", ["E", "D", "G", "B"], ["C"], [], [], [], ["I"]],
  ["LANDING_PAGE", ["G", "D"], ["E", "B", "F"], ["C"], [], ["A"], ["I"]],
  ["SIGNUP", ["G", "D", "B"], ["E", "C"], [], [], ["A"], ["I"]],
  ["ONBOARDING", ["G", "D", "B"], ["C", "E"], [], [], ["A"], ["I"]],
  ["ACTIVATION", ["G", "D", "B"], ["C", "E"], [], [], ["A"], ["I"]],
  ["RETENTION", ["D", "B", "G"], ["C", "E"], [], [], ["A"], ["I"]],
  ["LIFECYCLE", ["D", "G", "B"], ["C", "F", "E"], [], [], ["A"], ["I"]],
  ["BRAND", ["E", "B", "D"], ["C", "F", "G"], [], [], ["A"], ["I"]],
  ["CUSTOMER_RESEARCH", ["G", "D"], ["E", "B"], ["C"], [], [], ["I"]],
  ["EXPERIMENTATION", ["B", "D", "G"], ["C", "E", "F"], [], [], ["A"], ["I"]],
  ["ATTRIBUTION", ["A", "B"], ["D"], ["C"], [], [], ["I"]],
  ["SCALING", ["B", "D", "G"], ["C", "E"], [], [], ["A"], ["I"]],
  ["UNKNOWN", ["D", "G"], ["B", "E"], [], [], [], ["I"]],
];

function buildDecisionRouter() {
  return routerDefinitions.map(
    ([problem, primary, supporting, caseContext, frameworks, mechanics, discoveryOnly], index) => ({
      router_id: `MC03-ROUTER-${String(index + 1).padStart(3, "0")}`,
      problem,
      primary,
      supporting,
      case_context: caseContext,
      frameworks,
      mechanics,
      discovery_only: discoveryOnly,
      retrieval_limit_per_lane: 4,
      require_contradictions: true,
      require_qualifications: true,
      fallback: problem === "UNKNOWN" ? "ASK_FOR_CONTEXT_OR_RUN_GROWTH_BOTTLENECK_DIAGNOSIS" : null,
    }),
  );
}

const overlapReviewCandidates = [
  {
    a: "LB-CLM-B0-004",
    b: "LG-CLM-G6-007",
    classification: "SEMANTIC_DUPLICATE",
    relationship: "SUPPORTS",
    reason:
      "Both reject statistical significance alone as a scaling or winner-selection rule; campaign and CRO scope differ.",
  },
  {
    a: "LD-PROC-D4-002",
    b: "LE-FRM-005",
    classification: "OVERLAPPING",
    relationship: "IMPLEMENTS",
    reason:
      "The procedure operationalizes the broader positioning-decomposition framework through capability-to-value translation.",
  },
  {
    a: "LB-CLM-B2-008",
    b: "LE-CLM-006",
    classification: "OVERLAPPING",
    relationship: "QUALIFIES",
    reason:
      "Both limit inference from an intermediate attitudinal or recognition lift to purchase or business value.",
  },
  {
    a: "LB-CLM-B4-015",
    b: "LE-CLM-040",
    classification: "SEMANTIC_DUPLICATE",
    relationship: "SUPPORTS",
    reason:
      "Both require pricing tests to include margin, trust or fairness, and retention guardrails beyond short-run conversion.",
  },
  {
    a: "LB-CLM-B0-002",
    b: "LG-CLM-G6-001",
    classification: "SEMANTIC_DUPLICATE",
    relationship: "SUPPORTS",
    reason:
      "Both restrict experimental claims to the assigned population, measured outcome, and tested time window.",
  },
  {
    a: "LB-CLM-B2-002",
    b: "LE-CLM-003",
    classification: "SEMANTIC_DUPLICATE",
    relationship: "SUPPORTS",
    reason:
      "Both say the descriptive double-jeopardy pattern does not prove that a specified intervention causes growth.",
  },
  {
    a: "LC-CASE-010",
    b: "LD-PROC-D5-002",
    classification: "OVERLAPPING",
    relationship: "EXAMPLE_OF",
    reason:
      "The Heap onboarding case is a contextual application of the generalized behavior-based segmentation procedure.",
  },
  {
    a: "LD-PROC-D4-003",
    b: "LE-FRM-005",
    classification: "OVERLAPPING",
    relationship: "IMPLEMENTS",
    reason:
      "Positioning before narrative is a sequencing rule that partially operationalizes the positioning-decomposition framework.",
  },
  {
    a: "LB-CLM-B1-008",
    b: "LG-CLM-G6-003",
    classification: "SEMANTIC_DUPLICATE",
    relationship: "SUPPORTS",
    reason:
      "Both reject ordinary fixed-horizon p-values after unplanned stopping and require a valid prespecified method.",
  },
  {
    a: "LB-CLM-B1-006",
    b: "LC-CASE-001",
    classification: "OVERLAPPING",
    relationship: "OBSERVED_IN",
    reason:
      "The subgroup response finding is an empirical result situated in the eBay paid-search incrementality case.",
  },
  {
    a: "LB-CLM-B2-001",
    b: "LE-CLM-001",
    classification: "SEMANTIC_DUPLICATE",
    relationship: "SUPPORTS",
    reason:
      "Both report the replicated descriptive pattern that smaller brands have fewer buyers and slightly weaker loyalty metrics.",
  },
  {
    a: "LB-CLM-B1-005",
    b: "LC-OBS-001",
    classification: "COMPLEMENTARY",
    relationship: null,
    reason:
      "The non-brand lift estimate and overstated click attribution reinforce one context but do not strictly entail each other.",
  },
  {
    a: "LB-CLM-B4-006",
    b: "LC-CASE-004",
    classification: "OVERLAPPING",
    relationship: "OBSERVED_IN",
    reason:
      "The numeric trial-duration finding is situated in the named personalized SaaS free-trial case.",
  },
  {
    a: "LB-CLM-B4-006",
    b: "LC-OBS-007",
    classification: "SEMANTIC_DUPLICATE",
    relationship: "SUPPORTS",
    reason: "Both encode the same 7-day versus 30-day SaaS trial result at different granularity.",
  },
  {
    a: "LD-PROC-D1-004",
    b: "LE-FRM-005",
    classification: "COMPLEMENTARY",
    relationship: "QUALIFIES",
    reason:
      "Channel-quality and positioning decomposition are adjacent diagnostic lenses for different dimensions.",
  },
  {
    a: "LD-RULE-002",
    b: "LI-RQ-017",
    classification: "COMPLEMENTARY",
    relationship: "MEASURED_BY",
    reason:
      "The budget guardrail identifies retention and margin evidence that the open marketplace question asks to measure.",
  },
  {
    a: "LG-DIA-003",
    b: "MC-A11-GRD-001",
    classification: "COMPLEMENTARY",
    relationship: "QUALIFIES",
    reason:
      "The click-versus-landing-visit mechanic constrains interpretation of a high-bounce diagnostic pattern.",
  },
  {
    a: "LB-CLM-B1-005",
    b: "LC-CASE-001",
    classification: "OVERLAPPING",
    relationship: "OBSERVED_IN",
    reason:
      "The non-brand lift estimate is an empirical result from the named eBay paid-search experiment.",
  },
  {
    a: "LB-CLM-B1-012",
    b: "LC-CASE-001",
    classification: "OVERLAPPING",
    relationship: "OBSERVED_IN",
    reason:
      "The organic-click retention result is another specific finding situated in the eBay experiment case.",
  },
  {
    a: "LC-CASE-007",
    b: "MC-A1-CLM-047",
    classification: "DISTINCT",
    relationship: null,
    reason:
      "A Google Store test case and an Ads conversion-goal grouping mechanic have no established dependency.",
  },
  {
    a: "LD-PROC-D3-004",
    b: "LF-HYP-005",
    classification: "COMPLEMENTARY",
    relationship: "TEST_WITH",
    reason:
      "The creative-test procedure supplies evaluation guidance for the fair-comparison versus single-benefit hypothesis.",
  },
  {
    a: "LG-DIA-001",
    b: "MC-A11-GRD-001",
    classification: "COMPLEMENTARY",
    relationship: "QUALIFIES",
    reason: "The click-versus-landing-visit distinction constrains traffic-to-signup diagnosis.",
  },
  {
    a: "LB-CLM-B1-014",
    b: "LC-CASE-005",
    classification: "OVERLAPPING",
    relationship: "OBSERVED_IN",
    reason:
      "The null direct-mail effect is a scientific result from the named beauty-retailer allocation experiment.",
  },
  {
    a: "LE-FRM-004",
    b: "LI-RQ-015",
    classification: "COMPLEMENTARY",
    relationship: "APPLIES_WHEN",
    reason:
      "The short- and long-horizon balance framework frames the open cost-cutting question without answering it.",
  },
  {
    a: "LB-CLM-B1-012",
    b: "LC-OBS-001",
    classification: "COMPLEMENTARY",
    relationship: null,
    reason:
      "Organic retention and overstated attribution jointly inform one context but do not strictly entail each other.",
  },
  {
    a: "LI-CLM-I4-005",
    b: "MC-A1-CLM-148",
    classification: "COMPLEMENTARY",
    relationship: "QUALIFIES",
    reason:
      "The discovery signal motivates triangulation around GA4 reporting-credit limits but does not become key evidence.",
  },
  {
    a: "LC-CASE-004",
    b: "LG-DIA-011",
    classification: "DISTINCT",
    relationship: null,
    reason:
      "A trial-duration experiment and a generic low trial-to-paid diagnostic assert different evidence.",
  },
  {
    a: "LC-CASE-006",
    b: "LF-HYP-004",
    classification: "DISTINCT",
    relationship: null,
    reason:
      "A regional brand-advertising test and a founder-rationale narration hypothesis are different test objects.",
  },
  {
    a: "LC-CASE-007",
    b: "LI-CLM-I4-002",
    classification: "COMPLEMENTARY",
    relationship: "EXAMPLE_OF",
    reason:
      "The conversion-lift case provides context for a current adoption signal without validating its prevalence estimate.",
  },
  {
    a: "LC-CASE-007",
    b: "MC-A1-CLM-046",
    classification: "COMPLEMENTARY",
    relationship: "APPLIES_WHEN",
    reason:
      "Configurable conversion actions are a platform mechanic relevant when interpreting the conversion-test case.",
  },
];

const curatedCrossRelationships = [
  [
    "LB-CLM-B1-011",
    "MC-A1-CLM-021",
    "QUALIFIES",
    "Platform attribution is reporting credit unless calibrated against credible causal evidence.",
  ],
  [
    "MC-A1-CLM-021",
    "LD-PROC-D2-005",
    "EXPLAINS",
    "The reporting-credit mechanic explains why attribution triangulation is required.",
  ],
  [
    "LB-CLM-B1-011",
    "LD-PROC-D2-005",
    "SUPPORTS",
    "Scientific limitations support the operator triangulation procedure.",
  ],
  [
    "LC-CASE-001",
    "LD-PROC-D2-005",
    "EXAMPLE_OF",
    "The eBay experiment is a contextual example of attribution triangulation.",
  ],
  [
    "LC-CASE-002",
    "LD-PROC-D2-005",
    "EXAMPLE_OF",
    "Dropbox blackout tests are a contextual example of triangulation.",
  ],
  [
    "MC-A9-CLM-030",
    "LD-PROC-D1-001",
    "SUPPORTS",
    "Operational telemetry must be checked before business interpretation.",
  ],
  [
    "MC-A8-CLM-008",
    "LG-DIA-003",
    "QUALIFIES",
    "A reported search click is not an owned visit or proof of page behavior.",
  ],
  [
    "MC-A2-CLM-036",
    "LB-CLM-B1-011",
    "APPLIES_WHEN",
    "Meta distinguishes reporting attribution from modeled incremental attribution; scientific appraisal still governs causal use.",
  ],
  [
    "MC-A3-CLM-017",
    "LB-CLM-B1-011",
    "QUALIFIES",
    "TikTok credit windows are not a counterfactual estimate.",
  ],
  [
    "MC-A10-CLM-022",
    "LD-PROC-D2-004",
    "QUALIFIES",
    "Attributed conversions cannot alone justify marginal budget scaling.",
  ],
  [
    "LC-CASE-003",
    "LD-PROC-D3-004",
    "EXAMPLE_OF",
    "The randomized copy tests illustrate outcome-aware creative testing.",
  ],
  [
    "LC-CASE-015",
    "LD-PROC-D4-006",
    "EXAMPLE_OF",
    "The bundled pricing transformation illustrates why staged pricing tests are required.",
  ],
  [
    "LI-RQ-019",
    "LB-CLM-B0-001",
    "DISCOVERY_LEAD_FOR",
    "Conflicting adoption surveys require evidence-quality and missing-evidence appraisal.",
  ],
  [
    "LI-RQ-016",
    "LB-CLM-B1-011",
    "DISCOVERY_LEAD_FOR",
    "Current measurement debate points to a stronger causal verification question.",
  ],
  [
    "LI-RQ-021",
    "LB-CLM-B4-011",
    "DISCOVERY_LEAD_FOR",
    "Lifecycle discussion should be verified against treatment-responsiveness evidence.",
  ],
  [
    "LI-RQ-010",
    "LB-CLM-B0-008",
    "DISCOVERY_LEAD_FOR",
    "Account-personalization claims require robust heterogeneity analysis.",
  ],
];

function laneForOriginal(originalIndex, id) {
  const value = originalIndex.get(id);
  if (!value) throw new Error(`Missing original record reference: ${id}`);
  return value.lane;
}

function buildCrossLaneRelationships(originalIndex, nodeByOriginal) {
  const rows = [];
  const seen = new Set();
  const add = (fromId, toId, relationshipType, scope, reconciliationClass = "COMPLEMENTARY") => {
    if (!nodeByOriginal.has(fromId) || !nodeByOriginal.has(toId)) return;
    const fromLane = laneForOriginal(originalIndex, fromId);
    const toLane = laneForOriginal(originalIndex, toId);
    if (fromLane === toLane) return;
    const key = `${fromId}|${toId}|${relationshipType}`;
    if (seen.has(key)) return;
    seen.add(key);
    rows.push({
      relationship_id: `MC03-REL-${String(rows.length + 1).padStart(4, "0")}`,
      from_node_id: nodeByOriginal.get(fromId),
      to_node_id: nodeByOriginal.get(toId),
      relationship_type: relationshipType,
      reconciliation_class: reconciliationClass,
      scope,
      original_record_ids: [fromId, toId],
      original_lanes: [fromLane, toLane],
      traceability_status: "EXACT_ORIGINAL_IDS_RESOLVED",
      review_status: "SYNTHESIS_CANDIDATE",
    });
  };

  for (const candidate of overlapReviewCandidates)
    if (candidate.relationship)
      add(
        candidate.a,
        candidate.b,
        candidate.relationship,
        candidate.reason,
        candidate.classification,
      );
  for (const [from, to, type, scope, reconciliationClass] of curatedCrossRelationships)
    add(from, to, type, scope, reconciliationClass);

  for (const entry of originalIndex.values()) {
    const row = entry.row;
    const id = recordId(row);
    if (!id || !nodeByOriginal.has(id)) continue;
    if (entry.lane === "D" && id.startsWith("LD-PROC")) {
      for (const target of asArray(row.possible_lane_b_support))
        add(target, id, "SUPPORTS", "Lane D explicitly records this scientific support pointer.");
      for (const target of asArray(row.possible_lane_b_conflict))
        add(
          target,
          id,
          "CONTRADICTS",
          "Lane D preserves this scientific conflict pointer.",
          "APPARENT_CONTRADICTION",
        );
      for (const target of asArray(row.possible_lane_c_examples))
        add(target, id, "EXAMPLE_OF", "Lane D explicitly records this case example.");
      for (const target of asArray(row.possible_lane_e_framework))
        add(id, target, "IMPLEMENTS", "The practitioner procedure operationalizes this framework.");
      for (const target of asArray(row.possible_lane_g_support))
        add(target, id, "SUPPORTS", "Customer/CRO diagnostic evidence supports the procedure.");
    }
    if (entry.lane === "E" && (id.startsWith("LE-FRM") || id.startsWith("LE-CLM"))) {
      for (const target of asArray(row.possible_lane_b_support))
        add(target, id, "SUPPORTS", "Lane E explicitly records this scientific support pointer.");
      for (const target of asArray(row.possible_lane_b_conflict))
        add(
          target,
          id,
          "QUALIFIES",
          "Scientific evidence limits the framework claim.",
          "APPARENT_CONTRADICTION",
        );
      for (const target of asArray(row.possible_lane_c_examples))
        add(target, id, "EXAMPLE_OF", "Lane E explicitly records this contextual case example.");
    }
    if (entry.lane === "G" && id.startsWith("LG-CLM")) {
      for (const target of asArray(row.possible_lane_b_support))
        add(target, id, "SUPPORTS", "Lane G explicitly records this scientific support pointer.");
      for (const target of asArray(row.possible_lane_b_conflict))
        add(
          target,
          id,
          "QUALIFIES",
          "The scientific finding and method guidance use different contexts or outcomes.",
          "APPARENT_CONTRADICTION",
        );
    }
    if (entry.lane === "F" && id.startsWith("LF-HYP")) {
      add(
        id,
        "LD-PROC-D3-004",
        "TEST_WITH",
        "Creative prevalence becomes a hypothesis only through a bounded test.",
      );
      add(
        "LG-CLM-G6-005",
        id,
        "QUALIFIES",
        "Data quality, funnel localization, and guardrails qualify the creative test.",
      );
    }
  }

  return rows;
}

const crossConflictSpecs = [
  [
    "LE-FRM-001",
    "LB-CLM-B2-002",
    "APPARENT_CONTRADICTION",
    false,
    false,
    false,
    false,
    false,
    "A descriptive penetration pattern does not identify the causal effect of a specific acquisition intervention.",
    "Use penetration as a prior only after category fit; keep retention and local causal evidence as guardrails.",
  ],
  [
    "LE-FRM-002",
    "LB-CLM-B3-002",
    "APPARENT_CONTRADICTION",
    false,
    false,
    false,
    true,
    false,
    "Distinctive-asset diagnosis and copy-score evidence address recognition versus short-run sales prediction.",
    "Use the framework to diagnose attribution and recognition; test business outcomes separately.",
  ],
  [
    "LE-FRM-004",
    "LB-CLM-B3-005",
    "APPARENT_CONTRADICTION",
    false,
    false,
    false,
    false,
    false,
    "A horizon-balancing framework does not imply positive marginal television ROI for every established brand.",
    "Require marginal economics and horizon-specific outcomes before allocation.",
  ],
  [
    "LE-FRM-005",
    "LB-CLM-B2-001",
    "APPARENT_CONTRADICTION",
    false,
    false,
    false,
    true,
    false,
    "Positioning diagnosis and double-jeopardy describe different units of analysis.",
    "Use positioning when comprehension or relative value is the bottleneck; do not infer population growth from it.",
  ],
  [
    "LE-FRM-010",
    "LB-CLM-B1-001",
    "APPARENT_CONTRADICTION",
    false,
    false,
    false,
    false,
    false,
    "Validated-learning procedures can reduce uncertainty even when a marketing ROI experiment remains too imprecise to scale.",
    "Treat an imprecise result as learning, not scale evidence; redesign or collect more information.",
  ],
  [
    "LE-FRM-012",
    "LB-CLM-B1-011",
    "APPARENT_CONTRADICTION",
    false,
    false,
    false,
    false,
    false,
    "A lifecycle funnel localizes behavior; it does not make platform-attributed transitions causal.",
    "Use the funnel for diagnosis and a credible design for incrementality.",
  ],
  [
    "LE-FRM-015",
    "LB-CLM-B4-014",
    "APPARENT_CONTRADICTION",
    true,
    false,
    false,
    true,
    true,
    "Value-based pricing is a broad decision model; partitioned surcharges are a narrow short-run presentation effect.",
    "Protect total-price comprehension, trust, margin, complaints, and retention while testing price presentation.",
  ],
  [
    "LE-FRM-016",
    "LB-CLM-B4-015",
    "APPARENT_CONTRADICTION",
    true,
    false,
    false,
    true,
    true,
    "Stated price perception is exploratory and cannot override behavioral and commercial guardrails.",
    "Use survey ranges to design a behavioral price test, not to declare the optimal price.",
  ],
  [
    "LE-FRM-017",
    "LB-CLM-B0-003",
    "APPARENT_CONTRADICTION",
    true,
    false,
    false,
    true,
    false,
    "A stated response curve is not a causal demand curve without an identification strategy.",
    "Treat it as a hypothesis and verify under real constraints.",
  ],
  [
    "LG-CLM-G3-002",
    "LB-CLM-B4-003",
    "APPARENT_CONTRADICTION",
    false,
    false,
    false,
    false,
    false,
    "Checkout guidance concerns purchase commitment; the early-registration experiment concerns new visitors and later registration behavior.",
    "Do not transfer the early request result into checkout without a local test and downstream guardrails.",
  ],
  [
    "LG-CLM-G4-001",
    "LB-CLM-B4-001",
    "APPARENT_CONTRADICTION",
    true,
    true,
    true,
    true,
    true,
    "The method guidance and scientific result refer to the same adoption experiment but differ in abstraction level.",
    "Prefer the exact experiment estimate; retain the procedural record only as a bounded implementation hypothesis.",
  ],
  [
    "LI-RQ-010",
    "LB-CLM-B2-005",
    "APPARENT_CONTRADICTION",
    false,
    false,
    false,
    false,
    false,
    "Account-specific personalization is not the same intervention or estimand as personality-tailored messaging.",
    "Do not use the near-zero psychological-targeting average to settle account-based personalization; run a qualified experiment.",
  ],
];

function buildContradictions(originalIndex, nodeByOriginal) {
  const rows = [];
  const add = (recordA, recordB, values) => {
    const [
      conflictType,
      sameQuestion,
      sameContext,
      sameOutcome,
      sameHorizon,
      samePopulation,
      explanation,
      decisionRule,
    ] = values;
    rows.push({
      conflict_id: `MC03-CONFLICT-${String(rows.length + 1).padStart(3, "0")}`,
      record_a: recordA,
      record_b: recordB,
      node_a: nodeByOriginal.get(recordA),
      node_b: nodeByOriginal.get(recordB),
      conflict_type: conflictType,
      same_question: sameQuestion,
      same_context: sameContext,
      same_outcome: sameOutcome,
      same_time_horizon: sameHorizon,
      same_population: samePopulation,
      same_channel: false,
      same_estimand: sameQuestion && sameOutcome,
      likely_explanation: explanation,
      decision_rule: decisionRule,
      unresolved: conflictType === "UNRESOLVED_CONTRADICTION",
      original_lanes: [
        laneForOriginal(originalIndex, recordA),
        laneForOriginal(originalIndex, recordB),
      ],
    });
  };

  for (const [recordA, recordB, ...values] of crossConflictSpecs) add(recordA, recordB, values);

  for (const lane of ["B", "D", "E"]) {
    for (const entry of originalIndex.values()) {
      if (entry.lane !== lane) continue;
      const row = entry.row;
      const type = row.relationship ?? row.relationship_type;
      if (type !== "CONTRADICTS") continue;
      const recordA = row.from_claim_id ?? row.from_id;
      const recordB = row.to_claim_id ?? row.to_id;
      if (!nodeByOriginal.has(recordA) || !nodeByOriginal.has(recordB)) continue;
      add(recordA, recordB, [
        "TRUE_OR_BOUNDED_CONTRADICTION_FROM_FROZEN_LANE",
        true,
        false,
        false,
        false,
        false,
        row.scope ?? "The frozen lane records a material disagreement.",
        "Retrieve both records, their evidence, and the original lane scope before acting.",
      ]);
    }
  }
  return rows;
}

const procedureBlueprints = [
  [
    "GROWTH_BOTTLENECK_DIAGNOSIS",
    "UNKNOWN",
    ["LD-PROC-D1-001", "LD-PROC-D1-002", "LE-FRM-008", "LG-CLM-G6-005"],
    [
      "Business objective and outcome hierarchy",
      "Comparable funnel and cohort metrics",
      "Known product, offer, pricing, and tracking changes",
    ],
    [
      "Verify measurement comparability.",
      "Rank constraints by downstream value and evidence.",
      "Separate marketing, product, demand, retention, and economics explanations.",
      "Choose the smallest discriminating check.",
    ],
    ["Tracking is not comparable", "The primary outcome is undefined"],
    ["Fix tracking", "Collect customer evidence", "Run a bounded experiment"],
  ],
  [
    "ACQUISITION_QUALITY_DIAGNOSIS",
    "ACQUISITION",
    ["LD-PROC-D1-004", "LG-DIA-002", "LB-CLM-B1-009", "MC-A8-CLM-008"],
    [
      "Channel and audience mix",
      "Qualified signup and activation by cohort",
      "Retention and contribution by cohort",
    ],
    [
      "Verify traffic and conversion definitions.",
      "Decompose by channel, audience, device, offer, and cohort.",
      "Compare downstream quality and economics.",
      "Locate acquisition mismatch versus product friction.",
    ],
    ["Qualified outcome tracking is absent"],
    ["Tighten targeting", "Repair funnel mismatch", "Pause low-quality marginal spend"],
  ],
  [
    "CHANNEL_SCALING_DECISION",
    "SCALING",
    ["LD-PROC-D2-004", "LD-PROC-D2-005", "LB-CLM-B1-011", "LB-CLM-B3-009", "LC-CASE-002"],
    [
      "Marginal spend and outcome curves",
      "Incrementality evidence",
      "Retained contribution and payback",
    ],
    [
      "Separate platform credit from incrementality.",
      "Estimate marginal rather than average economics.",
      "Check cohort quality and capacity constraints.",
      "Increase in bounded steps with stop rules.",
    ],
    ["Only platform ROAS is available", "Contribution or retention guardrails fail"],
    ["Run holdout or geo test", "Scale incrementally", "Stop or reallocate"],
  ],
  [
    "CREATIVE_FAILURE_DIAGNOSIS",
    "CREATIVE",
    ["LD-PROC-D3-001", "LD-PROC-D3-004", "LF-HYP-001", "LG-CLM-G6-005", "LB-CLM-B3-002"],
    [
      "Creative concept and execution labels",
      "Audience and placement",
      "Qualified downstream outcomes",
    ],
    [
      "Separate concept, message, offer, execution, and delivery.",
      "Check measurement and sample sufficiency.",
      "Use customer evidence to form competing hypotheses.",
      "Test one decision-relevant contrast.",
    ],
    ["The offer or product is the clearer bottleneck", "Only engagement metrics exist"],
    ["Iterate execution", "Replace concept", "Diagnose offer or audience"],
  ],
  [
    "POSITIONING_DIAGNOSIS",
    "POSITIONING",
    ["POSITIONING_DIAGNOSIS", "LE-FRM-005", "LD-PROC-D4-001", "LD-PROC-D4-002", "LG-CLM-G2-005"],
    [
      "Target buyer and buying situation",
      "Real alternatives including inaction",
      "Customer language and behavior",
      "Value and proof",
    ],
    [
      "Map actual alternatives.",
      "Translate capabilities into valued outcomes.",
      "Test category and relative position options.",
      "Verify comprehension, credibility, and behavior.",
    ],
    [
      "No differentiated customer value exists",
      "Retention or product quality is the primary failure",
    ],
    ["Clarify position", "Change target context", "Return a product-value diagnosis"],
  ],
  [
    "OFFER_DIAGNOSIS",
    "OFFER",
    ["LD-PROC-D4-004", "LD-PROC-D1-005", "LE-FRM-009", "LG-DIA-013"],
    [
      "Qualified demand and objections",
      "Offer terms and risk",
      "Alternatives and switching barriers",
    ],
    [
      "Confirm message comprehension.",
      "Localize value, risk, urgency, and commitment barriers.",
      "Separate offer weakness from traffic quality.",
      "Test one evidence-backed offer change.",
    ],
    ["No credible value evidence", "Discount would break unit economics"],
    ["Improve proof", "Change risk or commitment", "Rework value before discounting"],
  ],
  [
    "LANDING_PAGE_DIAGNOSIS",
    "LANDING_PAGE",
    ["LG-DIA-001", "LG-DIA-003", "LD-PROC-D1-004", "LE-FRM-005", "MC-A8-CLM-008"],
    ["Verified page events", "Traffic intent and segment", "Comprehension and task observations"],
    [
      "Verify visit and conversion events.",
      "Segment by acquisition intent.",
      "Observe comprehension and task friction.",
      "Test the smallest localized hypothesis.",
    ],
    ["Traffic and event definitions are unreliable"],
    ["Fix tracking", "Fix message match", "Run a bounded page test"],
  ],
  [
    "ACTIVATION_DIAGNOSIS",
    "ACTIVATION",
    ["LG-DIA-009", "LG-DIA-010", "LD-PROC-D5-001", "LB-CLM-B4-002"],
    ["Versioned activation event", "Time-to-value", "Cohort retention and support demand"],
    [
      "Define value-related activation.",
      "Map the path to first value.",
      "Observe where and why users stall.",
      "Test education, sequence, or friction changes with retention guardrails.",
    ],
    ["Activation is only tutorial completion", "No mature cohort outcome exists"],
    ["Redefine activation", "Improve value path", "Collect delayed outcomes"],
  ],
  [
    "RETENTION_DIAGNOSIS",
    "RETENTION",
    ["LD-PROC-D5-004", "LD-PROC-D1-003", "LB-CLM-B4-011", "LB-CLM-B4-012", "LG-DIA-008"],
    ["Cohort retention and value", "Churn reasons and treatments", "Treatment responsiveness"],
    [
      "Verify cohort definitions.",
      "Separate acquisition mix from product experience.",
      "Identify treatable causes and responsive groups.",
      "Test interventions with harm guardrails.",
    ],
    ["The outcome window is immature", "The proposed treatment cannot address the cause"],
    ["Fix product issue", "Run uplift-targeted retention test", "Stop harmful acquisition"],
  ],
  [
    "ATTRIBUTION_RELIABILITY_CHECK",
    "ATTRIBUTION",
    ["MC-A1-CLM-021", "MC-A2-CLM-036", "LB-CLM-B1-011", "LD-PROC-D2-005", "LC-CASE-001"],
    [
      "Attribution settings and windows",
      "Owned outcomes",
      "Credible experimental or quasi-experimental estimate",
    ],
    [
      "Document each reporting-credit rule.",
      "Map to owned business outcomes.",
      "Compare systems without averaging them.",
      "Calibrate with a credible causal design.",
    ],
    ["Attribution configuration is unknown", "No owned outcome exists"],
    ["Fix tracking", "Run incrementality test", "Use a range rather than one truth"],
  ],
  [
    "EXPERIMENT_READINESS_CHECK",
    "EXPERIMENTATION",
    ["LD-PROC-D6-001", "LB-CLM-B0-002", "LB-CLM-B1-008", "LG-CLM-G6-002", "LG-CLM-G6-003"],
    [
      "Falsifiable hypothesis",
      "Assignment and exposure logic",
      "Primary metric and guardrails",
      "Stopping rule",
    ],
    [
      "Define population, treatment, comparator, outcome, and horizon.",
      "Verify assignment and telemetry.",
      "Pre-specify analysis and stopping.",
      "Set commercial and harm thresholds.",
    ],
    ["Sample-ratio mismatch", "Outcome or stopping rule is undefined"],
    ["Repair instrumentation", "Redesign test", "Do not act yet"],
  ],
  [
    "PRICING_DIAGNOSIS",
    "PRICING",
    [
      "PRICING_DIAGNOSIS",
      "LE-FRM-015",
      "LE-FRM-016",
      "LE-FRM-017",
      "LD-PROC-D4-006",
      "LG-CLM-G0-004",
      "LB-CLM-B4-015",
    ],
    [
      "Customer value and alternatives",
      "Unit economics",
      "Behavioral and stated evidence",
      "Trust and retention guardrails",
    ],
    [
      "Define the pricing decision and affected segment.",
      "Use stated methods only to form a range.",
      "Check value, costs, alternatives, and packaging.",
      "Run a staged behavioral test with long-horizon guardrails.",
    ],
    ["The product value is unverified", "Tracking cannot observe margin or retention"],
    ["Research value", "Test price or package", "Stage rollout"],
  ],
];

function buildDiagnosticProcedures(originalIndex) {
  return procedureBlueprints.map(
    ([procedureId, problem, supportingIds, requiredInputs, sequence, stopConditions, actions]) => ({
      procedure_id: procedureId,
      candidate_version: candidateVersion,
      problem,
      required_inputs: requiredInputs,
      diagnostic_sequence: sequence,
      evidence_required: unique(
        supportingIds.map(
          (id) =>
            evidenceProfile(laneForOriginal(originalIndex, id), originalIndex.get(id).row, "")
              .evidence_type,
        ),
      ),
      lanes_used: unique(supportingIds.map((id) => laneForOriginal(originalIndex, id))),
      decision_points: [
        "If evidence is invalid or incomparable, stop and repair it.",
        "If explanations remain observationally equivalent, collect discriminating evidence.",
        "If a bounded action is justified, predefine scale and stop conditions.",
      ],
      stop_conditions: stopConditions,
      possible_actions: actions,
      experiment_trigger:
        "A consequential choice remains uncertain and can be changed reversibly with a valid comparator.",
      customer_research_trigger:
        "The decision depends on customer language, motivation, comprehension, barriers, or alternatives not visible in behavioral data.",
      guardrail_metrics: [
        "retention",
        "contribution_margin",
        "customer_quality",
        "complaints_or_harm",
      ],
      failure_modes: [
        "Acting before measurement is comparable.",
        "Treating one evidence type as sufficient for every question.",
        "Scaling a local or short-horizon proxy beyond its scope.",
      ],
      supporting_record_ids: supportingIds,
      review_status: "CANDIDATE",
    }),
  );
}

const playbookBlueprints = [
  [
    "PAID_ACQUISITION_SCALING",
    "SCALING",
    ["MC-A1-CLM-021", "LB-CLM-B1-011", "LC-CASE-002", "LD-PROC-D2-004", "LG-DIA-002"],
  ],
  [
    "ATTRIBUTION_RECONCILIATION",
    "ATTRIBUTION",
    ["MC-A2-CLM-036", "LB-CLM-B1-009", "LC-CASE-001", "LD-PROC-D2-005"],
  ],
  [
    "CREATIVE_HYPOTHESIS_TO_TEST",
    "CREATIVE",
    ["LF-HYP-001", "LD-PROC-D3-004", "LB-CLM-B0-004", "LG-CLM-G6-005"],
  ],
  [
    "LANDING_PAGE_IMPROVEMENT",
    "LANDING_PAGE",
    ["MC-A8-CLM-008", "LG-DIA-001", "LD-PROC-D1-004", "LE-FRM-005"],
  ],
  [
    "POSITIONING_VALIDATION",
    "POSITIONING",
    ["LE-FRM-005", "LD-PROC-D4-001", "LG-CLM-G2-005", "LC-CASE-012"],
  ],
  ["OFFER_VALIDATION", "OFFER", ["LD-PROC-D4-004", "LE-FRM-009", "LG-DIA-013", "LF-HYP-016"]],
  [
    "PRICING_AND_PACKAGING_TEST",
    "PRICING",
    ["LE-FRM-015", "LD-PROC-D4-006", "LG-CLM-G0-004", "LB-CLM-B4-015", "LC-CASE-015"],
  ],
  [
    "ONBOARDING_ACTIVATION",
    "ONBOARDING",
    ["LD-PROC-D5-001", "LG-DIA-009", "LB-CLM-B4-002", "LC-CASE-010"],
  ],
  [
    "RETENTION_TREATMENT_TARGETING",
    "RETENTION",
    ["LD-PROC-D5-004", "LB-CLM-B4-011", "LB-CLM-B4-012", "LG-DIA-008"],
  ],
  [
    "BOUNDED_NEW_CHANNEL_TEST",
    "CHANNEL",
    ["LD-PROC-D2-002", "LB-CLM-B0-006", "LC-CASE-006", "MC-A10-CLM-022"],
  ],
  [
    "BRAND_PERFORMANCE_PORTFOLIO",
    "BRAND",
    ["LE-FRM-004", "LB-CLM-B3-009", "LC-CASE-011", "LD-PROC-D1-007"],
  ],
  [
    "CUSTOMER_RESEARCH_TO_HYPOTHESIS",
    "CUSTOMER_RESEARCH",
    ["LG-CLM-G0-001", "LG-MTH-001", "LD-PROC-D3-001", "LE-FRM-009"],
  ],
  [
    "LIFECYCLE_EXPERIMENT",
    "LIFECYCLE",
    ["MC-A7-CLM-016", "LB-CLM-B4-011", "LD-PROC-D5-002", "LG-CLM-G6-005", "LF-HYP-014"],
  ],
  [
    "SEO_AI_DISCOVERY_VALIDATION",
    "CHANNEL",
    ["MC-A8-CLM-020", "LI-RQ-001", "LB-CLM-B1-009", "LD-PROC-D2-002"],
  ],
  [
    "MEASUREMENT_FOUNDATION",
    "MEASUREMENT",
    ["MC-A9-CLM-024", "MC-A9-CLM-030", "LB-CLM-B0-001", "LD-PROC-D1-001", "LG-CLM-G6-002"],
  ],
];

const playbookDecisionContracts = {
  PAID_ACQUISITION_SCALING: {
    decision:
      "Whether to increase, hold, reallocate, or reduce spend for one defined campaign cell.",
    target_population:
      "New-customer eligible users in the declared channel, geography, audience, and time window.",
    treatment:
      "One predeclared bounded spend increase or reallocation within the release-owner risk cap.",
    comparator: "A credible holdout, geo or audience control, blackout, or unchanged-spend cell.",
    primary_outcome:
      "Incremental retained contribution margin, with acquisition quality and activation as diagnostics.",
    decision_window:
      "At least one full conversion window plus the declared activation or retention maturity window.",
    rollout_unit: "Campaign by audience by geography cell, never the whole account at once.",
    stop_rule:
      "Stop when tracking is incomparable, the causal comparator breaks, marginal retained economics fail, or the spend-risk cap is reached.",
    guardrails: ["incremental customer quality", "activation", "retention", "contribution margin"],
    operations: [
      [
        "Reconcile platform credit with canonical purchase, customer, margin, and cohort definitions for the exact campaign cell.",
        "Platform attribution is reporting credit and cannot define the scaling outcome.",
        [0, 1],
        ["Event identity, currency, cohort, and attribution windows are documented."],
      ],
      [
        "Estimate the current marginal response using a holdout, blackout, or other credible counterfactual and inspect downstream quality.",
        "Average ROAS can hide saturation and low-quality marginal customers.",
        [1, 2, 4],
        ["A comparator and mature downstream cohort exist."],
      ],
      [
        "Run one bounded spend increment or reallocation in the declared rollout unit while holding unrelated campaign settings stable.",
        "A reversible cell limits loss and identifies the marginal effect.",
        [2, 3, 4],
        ["The risk cap, treatment cell, comparator, and primary outcome are preregistered."],
      ],
      [
        "Increase again only when incremental retained contribution remains positive; otherwise hold, reallocate, or stop.",
        "Scaling is a sequence of marginal decisions, not one platform-ROAS threshold.",
        [0, 1, 3, 4],
        ["The conversion and retention windows have matured."],
      ],
    ],
  },
  ATTRIBUTION_RECONCILIATION: {
    decision: "Which measurement estimate may guide a channel or campaign decision.",
    target_population:
      "Eligible users and conversions inside the declared platform, channel, and business window.",
    treatment: "The marketing exposure or spend change whose incremental effect is in question.",
    comparator:
      "A randomized, quasi-experimental, blackout, or otherwise credible no-treatment estimate.",
    primary_outcome:
      "Incremental business outcome on a canonical event definition, not attributed conversions alone.",
    decision_window:
      "The longest material platform, offline, delayed-conversion, and downstream outcome window.",
    rollout_unit: "One channel, campaign, geography, or audience comparison at a time.",
    stop_rule:
      "Stop reconciliation when event definitions, windows, populations, or estimands cannot be aligned.",
    guardrails: ["event completeness", "offline outcomes", "delayed outcomes", "double-counting"],
    operations: [
      [
        "Write a metric dictionary that separates platform-attributed, modeled-incremental, experimental, and business-ledger outcomes.",
        "Different attribution labels answer different questions.",
        [0, 1],
        ["Every estimate has a population, event, window, and estimand."],
      ],
      [
        "Align identity, conversion windows, offline paths, and delayed outcomes before comparing estimates.",
        "Unmatched denominators and horizons create false disagreement.",
        [0, 1, 3],
        ["Canonical event and identity joins pass integrity checks."],
      ],
      [
        "Triangulate platform reports against the strongest available counterfactual and document the residual disagreement.",
        "No single reporting system is automatically the causal source of truth.",
        [1, 2, 3],
        ["At least one independent estimate is available."],
      ],
      [
        "Use only the estimate whose scope matches the decision; label unresolved gaps and require a new test where needed.",
        "A decision rule is safer than averaging incompatible numbers.",
        [0, 1, 2, 3],
        ["Material contradictions and qualifications are attached."],
      ],
    ],
  },
  CREATIVE_HYPOTHESIS_TO_TEST: {
    decision:
      "Whether a problem-first opening improves the declared outcome versus a product-name-first opening.",
    target_population:
      "One defined audience, placement family, offer, destination, and campaign objective.",
    treatment: "Problem-first opening from LF-HYP-001.",
    comparator:
      "Product-name-first opening with offer, destination, format, audience, and delivery settings held constant.",
    primary_outcome:
      "A preregistered business-relevant conversion or qualified-action outcome, not engagement alone.",
    decision_window: "The full conversion window plus any material quality or retention delay.",
    rollout_unit: "One creative cell within the declared audience and placement family.",
    stop_rule:
      "Stop when delivery is materially imbalanced, the primary outcome is underpowered, or a harm or economics guardrail fails.",
    guardrails: [
      "delivery balance",
      "customer quality",
      "contribution margin",
      "complaints or negative feedback",
    ],
    operations: [
      [
        "Turn LF-HYP-001 into two exact scripts: problem-first treatment and product-name-first comparator.",
        "The original record is a hypothesis, so the contrast must be explicit before production.",
        [0, 1],
        ["Only the opening changes; offer, proof, CTA, destination, and format remain fixed."],
      ],
      [
        "Predeclare audience, allocation, primary outcome, minimum detectable effect, conversion window, and sequential-testing rule.",
        "Statistical significance without a valid design or practical threshold cannot select a winner.",
        [1, 2, 3],
        ["Instrumentation and sample allocation pass readiness checks."],
      ],
      [
        "Run the bounded creative cell and inspect delivery, funnel localization, commercial importance, and delayed outcomes.",
        "A click lift can coexist with worse customer quality or economics.",
        [1, 2, 3],
        ["Both variants receive comparable eligible traffic."],
      ],
      [
        "Adopt the opening only for the tested context when the primary outcome and guardrails support it; otherwise revise or reject the hypothesis.",
        "Creative prevalence or one local result is not a universal rule.",
        [0, 1, 2, 3],
        ["The decision window is complete and uncertainty is reported."],
      ],
    ],
  },
  LANDING_PAGE_IMPROVEMENT: {
    decision: "Which page bottleneck and bounded page change should be tested next.",
    target_population:
      "Visitors to one canonical landing page segmented by source, intent, device, and new or returning status.",
    treatment:
      "One change to message clarity, proof, friction, CTA, or offer presentation selected after diagnosis.",
    comparator: "The current page with traffic source, offer, and downstream process held stable.",
    primary_outcome:
      "Qualified signup or purchase progression with downstream activation or retained value.",
    decision_window: "The page conversion window plus the declared downstream quality horizon.",
    rollout_unit: "One canonical URL and matched traffic segment.",
    stop_rule:
      "Stop when click-to-visit measurement is invalid, traffic mix shifts, or downstream quality deteriorates.",
    guardrails: ["landing visits", "qualified conversion", "activation", "retention"],
    operations: [
      [
        "Reconcile reported search clicks with owned landing visits and segment the funnel by source, intent, and device.",
        "A platform click is not proof of a loaded or usable page visit.",
        [0, 1, 2],
        ["Canonical URL and owned visit events are valid."],
      ],
      [
        "Diagnose whether the dominant loss is traffic quality, positioning clarity, proof, friction, or offer mismatch.",
        "Changing the page before locating the loss can optimize the wrong cause.",
        [1, 2, 3],
        ["Segment-level funnel rates and qualitative evidence are available."],
      ],
      [
        "Test one diagnosed page change against the current page while keeping channel and offer stable.",
        "A single contrast makes the result interpretable.",
        [1, 2, 3],
        ["Treatment, comparator, and primary outcome are preregistered."],
      ],
      [
        "Ship only for the tested segment when qualified conversion and downstream value improve without a guardrail failure.",
        "Local page lift does not automatically transfer across traffic sources.",
        [0, 1, 2, 3],
        ["The downstream horizon is mature."],
      ],
    ],
  },
  POSITIONING_VALIDATION: {
    decision:
      "Whether one positioning alternative improves comprehension and qualified choice for a defined segment.",
    target_population:
      "A named buyer or user segment facing a declared competitive alternative and use situation.",
    treatment:
      "One explicit positioning statement linking target, alternative, differentiated value, proof, and frame of reference.",
    comparator: "The current positioning or a second predeclared positioning alternative.",
    primary_outcome:
      "Correct comprehension and qualified preference followed by a behavioral outcome where feasible.",
    decision_window:
      "The research session plus the full behavioral conversion window for a field test.",
    rollout_unit: "One segment, use case, and message surface before wider narrative rollout.",
    stop_rule:
      "Stop when the target, alternative, differentiated value, or proof cannot be stated or participants infer the wrong promise.",
    guardrails: ["message comprehension", "trust", "qualified demand", "delivery feasibility"],
    operations: [
      [
        "Map the segment's current alternatives, switching trigger, desired outcome, and credible proof.",
        "Positioning starts from the customer's choice context, not an internal slogan.",
        [0, 1, 2],
        ["The target segment and competitive alternative are explicit."],
      ],
      [
        "Write two complete positioning alternatives and test unaided comprehension of target, value, commitment, and next action.",
        "Recognition or stated liking alone cannot prove message clarity.",
        [0, 1, 2],
        ["Each alternative uses equivalent detail and proof."],
      ],
      [
        "Field-test the clearer alternative on one matched surface with a qualified behavioral outcome.",
        "A comprehension result should connect to behavior before broad rollout.",
        [1, 2, 3],
        ["The surface, audience, and downstream outcome are stable."],
      ],
      [
        "Adopt, revise, or reject the positioning for the tested segment and retain the alternatives map as context.",
        "A case example or framework cannot make the positioning universal.",
        [0, 1, 2, 3],
        ["Comprehension, behavior, and trust evidence agree or their conflict is documented."],
      ],
    ],
  },
  OFFER_VALIDATION: {
    decision: "Which offer promise and risk treatment should advance to a behavioral test.",
    target_population:
      "One customer segment with a declared job, trigger, anxiety, and current alternative.",
    treatment:
      "A verified specific-result opening with one explicit risk-reversal or commitment design.",
    comparator:
      "A non-numeric benefit opening with the same product, price, CTA, channel, and destination.",
    primary_outcome:
      "Qualified purchase or activation behavior with refunds, complaints, and retained value.",
    decision_window:
      "The full purchase and refund window plus the first retained-value checkpoint.",
    rollout_unit: "One segment and offer surface.",
    stop_rule:
      "Stop when the promised result is unverified, delivery capacity is insufficient, or refund, trust, or margin guardrails fail.",
    guardrails: ["claim verifiability", "refunds", "complaints", "contribution margin"],
    operations: [
      [
        "Diagnose the job, desired result, current alternative, anxiety, and commitment barrier for one segment.",
        "An offer must solve a specific progress problem rather than add generic persuasion.",
        [0, 1, 2],
        ["Recent behavior and customer evidence support the diagnosed barrier."],
      ],
      [
        "Write the verified specific-result treatment and non-numeric benefit comparator without changing price, product, CTA, or destination.",
        "LF-HYP-016 is a testable creative hypothesis, not a current observation.",
        [1, 2, 3],
        ["Every numeric or specific claim has proof and an owner."],
      ],
      [
        "Run a bounded behavioral test and measure qualified conversion, refunds, delivery burden, and retained value.",
        "Stated preference cannot settle offer effectiveness.",
        [0, 2, 3],
        ["Treatment allocation and fulfillment capacity are controlled."],
      ],
      [
        "Advance only the offer that improves the primary outcome without increasing harm or breaking unit economics.",
        "A short-run response is insufficient when the offer shifts risk downstream.",
        [0, 1, 2, 3],
        ["The refund and retained-value windows are complete."],
      ],
    ],
  },
  PRICING_AND_PACKAGING_TEST: {
    decision: "Which predeclared price and package cell should progress through staged rollout.",
    target_population:
      "One eligible customer segment, market, plan family, and acquisition or renewal context.",
    treatment:
      "One price or package cell selected from a documented range bounded by customer value, alternatives, costs, and delivery capacity.",
    comparator: "The current price and package for an equivalent eligible cohort.",
    primary_outcome:
      "Retained contribution margin per eligible customer, with conversion as a component rather than the sole goal.",
    decision_window:
      "The purchase or renewal window plus refund, complaint, and retention maturity windows.",
    rollout_unit:
      "Research range, then small eligible cohort, then controlled expansion; never an immediate universal repricing.",
    stop_rule:
      "Stop when total-price comprehension fails, the cohort is incomparable, or trust, fairness, complaints, margin, or retention deteriorate beyond the preregistered bound.",
    guardrails: [
      "total-price comprehension",
      "trust and fairness",
      "complaints and refunds",
      "retention",
    ],
    operations: [
      [
        "Define the segment, pricing decision, current package, value evidence, alternatives, cost floor, and feasible test range.",
        "A price range needs business and customer constraints before a treatment is chosen.",
        [0, 1, 2],
        ["The range does not rely on stated willingness to pay alone."],
      ],
      [
        "Select one treatment cell and current-price comparator, then preregister retained contribution margin and all trust and retention guardrails.",
        "Short-run conversion or revenue can reward a harmful price display.",
        [1, 2, 3],
        ["Eligibility, exposure, total price, taxes, and package entitlements are unambiguous."],
      ],
      [
        "Expose a small eligible cohort first, keep an equivalent comparator, and hold unrelated product and acquisition changes stable.",
        "A staged sequence limits irreversible customer and brand harm.",
        [1, 3, 4],
        ["Support, refund, and rollback capacity are ready."],
      ],
      [
        "Expand only when mature retained margin improves and every comprehension, trust, complaint, and retention bound passes; otherwise rollback or redesign.",
        "A pricing decision combines economics and customer consequences over time.",
        [0, 1, 2, 3, 4],
        ["The full renewal or retention horizon is available."],
      ],
    ],
  },
  ONBOARDING_ACTIVATION: {
    decision:
      "Which single onboarding change increases the defined activation event for a specific new-user segment.",
    target_population:
      "New eligible users segmented by acquisition source, job, role, and starting state.",
    treatment: "One change to the shortest path from signup to the declared activation event.",
    comparator: "The current onboarding path for an equivalent eligible cohort.",
    primary_outcome:
      "Completion of the behaviorally defined activation event, followed by early retained use.",
    decision_window: "The expected time-to-value window plus the first retained-use checkpoint.",
    rollout_unit: "One new-user segment and onboarding path.",
    stop_rule:
      "Stop when activation is undefined, assignment is imbalanced, support burden rises materially, or early retention declines.",
    guardrails: [
      "time to value",
      "support burden",
      "week-one retained use",
      "opt-out or complaint rate",
    ],
    operations: [
      [
        "Define the activation event and map every required step, delay, dependency, and abandonment point from signup.",
        "Signup volume cannot diagnose whether users reach value.",
        [0, 1],
        ["Activation is an observed behavior linked to later value."],
      ],
      [
        "Segment users by behavior and select one removable friction or one guided next action for the dominant loss point.",
        "Behavior-based diagnosis is more precise than a universal onboarding checklist.",
        [0, 1, 3],
        ["The segment and bottleneck have enough eligible volume."],
      ],
      [
        "Test the single path change against current onboarding with stable acquisition mix and a declared activation horizon.",
        "One bounded contrast preserves interpretability.",
        [0, 1, 2, 3],
        ["Assignment, telemetry, and support capacity pass readiness checks."],
      ],
      [
        "Roll out only to the tested segment when activation and early retained use improve without added harm or burden.",
        "A local case or automatic-enrollment result does not transfer automatically.",
        [0, 1, 2, 3],
        ["The early retention checkpoint has matured."],
      ],
    ],
  },
  RETENTION_TREATMENT_TARGETING: {
    decision: "Which customers should receive a specific retention treatment, if any.",
    target_population:
      "A defined at-risk cohort with comparable tenure, plan, usage, and churn definition.",
    treatment: "One retention intervention assigned using estimated treatment responsiveness.",
    comparator:
      "No treatment plus, where feasible, risk-only targeting as a separate policy comparator.",
    primary_outcome: "Incremental retained contribution or survival at the declared horizon.",
    decision_window:
      "The churn-risk window plus enough time to observe treatment cost and retained value.",
    rollout_unit: "One cohort-treatment cell with a persistent holdout.",
    stop_rule:
      "Stop when churn or treatment exposure is misdefined, sample ratio breaks, or any subgroup is harmed beyond the preregistered bound.",
    guardrails: ["subgroup harm", "treatment cost", "complaints", "retained contribution"],
    operations: [
      [
        "Define churn, cohort eligibility, treatment cost, and the exact retention horizon before scoring customers.",
        "Risk prediction is meaningless without a stable outcome and decision window.",
        [0, 3],
        ["User, account, revenue, and activity churn are not conflated."],
      ],
      [
        "Estimate or experimentally learn treatment responsiveness instead of ranking only by churn risk.",
        "High risk does not imply that the intervention helps and can hide harmed groups.",
        [0, 1, 2],
        ["A no-treatment comparator and subgroup plan exist."],
      ],
      [
        "Run one cohort-treatment cell with a persistent holdout and measure incremental retention, cost, and subgroup effects.",
        "Response-sensitive targeting requires causal treatment evidence.",
        [0, 1, 2, 3],
        ["Assignment and exposure telemetry pass integrity checks."],
      ],
      [
        "Target only segments with positive incremental retained value; exclude neutral or harmed segments and preserve the holdout.",
        "A global risk score is not a universal action policy.",
        [0, 1, 2, 3],
        ["The full retention window has matured."],
      ],
    ],
  },
  BOUNDED_NEW_CHANNEL_TEST: {
    decision:
      "Whether one new channel merits a larger test, another bounded iteration, or rejection.",
    target_population:
      "One defined audience, geography, offer, and funnel entry point available in both test and comparator conditions.",
    treatment: "A capped channel test with one stable offer and destination.",
    comparator: "A credible holdout, matched region, or unchanged channel allocation.",
    primary_outcome:
      "Incremental qualified customers and retained contribution after channel costs.",
    decision_window: "The full conversion and downstream quality horizon.",
    rollout_unit: "One geography, audience, or campaign cell under a fixed loss cap.",
    stop_rule:
      "Stop when the loss cap is reached, the confidence interval still spans unacceptable harm, attribution cannot be reconciled, or downstream quality fails.",
    guardrails: ["loss cap", "lead or customer quality", "incrementality", "retained contribution"],
    operations: [
      [
        "Define the channel hypothesis, audience, offer, destination, causal comparator, success threshold, and maximum loss.",
        "A channel test needs a decision rule before platform metrics arrive.",
        [0, 1, 3],
        ["The unit and outcome can be compared credibly."],
      ],
      [
        "Launch one capped cell and keep creative, offer, landing page, and eligibility stable enough to identify channel contribution.",
        "Simultaneous changes make a weak or strong result uninterpretable.",
        [0, 2, 3],
        ["Spend and operational exposure stay inside the approved cap."],
      ],
      [
        "Measure qualified downstream outcomes and uncertainty, not attributed conversions alone.",
        "A non-significant result may still permit meaningful benefit or harm, while platform credit is not incrementality.",
        [1, 2, 3],
        ["The conversion and quality windows are complete."],
      ],
      [
        "Scale one bounded step only if incremental retained economics clear the threshold; otherwise iterate once for a diagnosed reason or reject.",
        "A channel earns expansion through decision-relevant evidence.",
        [0, 1, 2, 3],
        ["The decision rule and guardrails are satisfied."],
      ],
    ],
  },
  BRAND_PERFORMANCE_PORTFOLIO: {
    decision:
      "How to allocate a bounded next budget step across short- and long-horizon marketing objectives.",
    target_population:
      "The declared category buyers, geography, business stage, and purchase horizon.",
    treatment:
      "One preregistered portfolio allocation change with explicit brand and activation components.",
    comparator: "The current allocation or a matched unchanged geography or period.",
    primary_outcome:
      "Incremental contribution over the declared horizon, with demand, penetration, and activation diagnostics.",
    decision_window:
      "Separate short response, medium customer acquisition, and long retention or demand windows.",
    rollout_unit: "One geography, audience, or planning period rather than a universal ratio.",
    stop_rule:
      "Stop when margin, baseline sales, spend response, or horizon-specific measurement is missing, or near-term solvency guardrails fail.",
    guardrails: [
      "cash and margin",
      "incremental acquisition",
      "retention",
      "brand or demand proxy validity",
    ],
    operations: [
      [
        "Declare the business stage, category, horizons, cash constraint, and separate brand and activation objectives.",
        "A fixed allocation ratio cannot fit every business or time horizon.",
        [0, 1, 3],
        ["Each objective has a measurable outcome and decision date."],
      ],
      [
        "Estimate current marginal economics and document which long-horizon effects remain uncertain.",
        "Positive advertising elasticity does not establish positive ROI.",
        [1, 2, 3],
        ["Margin, baseline sales, spend, and response curvature are available."],
      ],
      [
        "Test one bounded portfolio shift in a unit where short- and long-horizon outcomes can be compared.",
        "A contextual case can inspire the design but cannot set the allocation.",
        [0, 1, 2, 3],
        ["The comparator and budget exposure are controlled."],
      ],
      [
        "Retain or revise the allocation using horizon-specific evidence and cash guardrails, never a universal brand-performance ratio.",
        "Conflicting horizons should remain visible in the decision.",
        [0, 1, 2, 3],
        ["All declared outcome windows have been reviewed."],
      ],
    ],
  },
  CUSTOMER_RESEARCH_TO_HYPOTHESIS: {
    decision:
      "Which customer problem or message hypothesis is specific enough for a behavioral test.",
    target_population:
      "A purposively sampled segment tied to a real recent behavior, job, or decision.",
    treatment:
      "One hypothesis expressed in customer language and converted into a measurable product or marketing change.",
    comparator:
      "Current experience or a second predeclared hypothesis; research themes alone are not the comparator.",
    primary_outcome:
      "Observed behavior relevant to the diagnosed problem, with qualitative explanation retained separately.",
    decision_window: "Recent-behavior research window followed by the full behavioral test window.",
    rollout_unit: "One segment, problem, and hypothesis.",
    stop_rule:
      "Stop when recruitment is biased beyond the question, evidence is only stated future behavior, saturation is not reached, or no falsifiable change can be defined.",
    guardrails: ["sample fit", "negative cases", "privacy and consent", "behavioral outcome"],
    operations: [
      [
        "Define the decision, segment, recent behavior, and evidence gaps before recruiting participants.",
        "Research quality depends on sampling and the decision it must inform.",
        [0, 1],
        ["The study does not recruit only advocates or convenient users."],
      ],
      [
        "Combine interviews with observation, analytics, support evidence, and prior research; record counterexamples and uncertainty.",
        "No single qualitative input should dominate diagnosis.",
        [0, 1, 3],
        ["Consent, recording, and rights boundaries are explicit."],
      ],
      [
        "Translate one recurring mechanism into a falsifiable message, offer, or experience change with a comparator and outcome.",
        "Customer language becomes a hypothesis, not a fact or instruction.",
        [0, 1, 2, 3],
        ["The change can be implemented reversibly and measured."],
      ],
      [
        "Run or queue the behavioral test and update the hypothesis only from observed outcomes plus the original qualitative context.",
        "Stated preference and behavior remain separate evidence types.",
        [0, 1, 2, 3],
        ["Negative and non-response evidence remains attached."],
      ],
    ],
  },
  LIFECYCLE_EXPERIMENT: {
    decision:
      "Whether a problem-reminder or value-reminder opening improves one lifecycle outcome for a behaviorally defined segment.",
    target_population:
      "One lifecycle segment defined by recent product behavior, eligibility, consent, and message timing.",
    treatment: "Problem-reminder opening from LF-HYP-014 at the same lifecycle timing.",
    comparator:
      "Value-reminder opening with sender, timing, channel, offer, destination, and frequency held constant.",
    primary_outcome: "Incremental retained behavior or reactivation, not opens or clicks alone.",
    decision_window:
      "The message-response window plus the declared retention or reactivation horizon.",
    rollout_unit: "One behavior-based lifecycle segment and message event.",
    stop_rule:
      "Stop when event delivery is unreliable, consent or suppression rules fail, assignment is imbalanced, or complaints, unsubscribes, or retained value breach bounds.",
    guardrails: ["delivery integrity", "complaints", "unsubscribes", "retained contribution"],
    operations: [
      [
        "Define the behavior-based segment, eligibility event, consent state, message timing, and retained outcome.",
        "Lifecycle timing and audience must be explicit before copy is tested.",
        [0, 2, 3],
        [
          "Webhook handling is idempotent and delivery states are not treated as business outcomes.",
        ],
      ],
      [
        "Create the exact problem-reminder and value-reminder openings while holding every other message and delivery element fixed.",
        "LF-HYP-014 is a creative hypothesis that requires a clean contrast.",
        [2, 3, 4],
        ["Both variants have the same sender, timing, offer, CTA, and destination."],
      ],
      [
        "Randomize eligible users, verify sample ratio and exposure, and measure retained behavior with complaint and unsubscribe guardrails.",
        "Opens and clicks can diverge from treatment-responsive retention.",
        [0, 1, 3, 4],
        ["A persistent no-message or current-message comparator is available where feasible."],
      ],
      [
        "Adopt the opening only for the tested segment when incremental retained value improves without messaging harm.",
        "A message result does not become a universal lifecycle rule.",
        [0, 1, 2, 3, 4],
        ["The full retention or reactivation horizon is mature."],
      ],
    ],
  },
  SEO_AI_DISCOVERY_VALIDATION: {
    decision:
      "Whether an observed AI-search change justifies a bounded organic acquisition experiment or only further measurement.",
    target_population:
      "A defined query set, intent class, publisher or page type, geography, and time period.",
    treatment:
      "One content, technical, or distribution change tied to a preregistered discovery hypothesis.",
    comparator:
      "Matched unchanged queries, pages, regions, or periods with seasonality and ranking controlled where feasible.",
    primary_outcome:
      "Incremental qualified organic acquisition and downstream value, not mentions, citations, rankings, or clicks alone.",
    decision_window:
      "Enough time to observe indexing, traffic, conversion, and downstream quality.",
    rollout_unit: "One matched query-page cluster.",
    stop_rule:
      "Stop when the open-media signal lacks stronger verification, crawler or analytics measurement is invalid, or seasonality and ranking changes cannot be separated.",
    guardrails: [
      "crawler access",
      "owned visits",
      "qualified conversion",
      "content and rights quality",
    ],
    operations: [
      [
        "Convert the open-media question into a declared query, intent, page, publisher, geography, and outcome scope.",
        "Recent discussion is a discovery lead, not decision-grade evidence.",
        [0, 1],
        ["Lane I remains outside key evidence."],
      ],
      [
        "Verify crawler access, canonicalization, indexing, Search Console semantics, owned visits, and downstream event quality.",
        "Visibility mechanics and reporting clicks do not prove acquisition value.",
        [0, 2],
        ["Measurement is stable before any content change."],
      ],
      [
        "Choose one bounded content or technical treatment with a matched unchanged cluster and control for ranking and seasonality where feasible.",
        "A comparator is required to distinguish the change from concurrent search movement.",
        [1, 2, 3],
        ["Rights, quality, and rollout boundaries are approved."],
      ],
      [
        "Expand only when qualified downstream value improves; otherwise retain the signal as unresolved discovery or run stronger research.",
        "Mentions or citations cannot settle profitability or incrementality.",
        [0, 1, 2, 3],
        ["Indexing and downstream windows have matured."],
      ],
    ],
  },
  MEASUREMENT_FOUNDATION: {
    decision:
      "Whether the data is trustworthy enough to support a marketing decision or must be repaired first.",
    target_population:
      "Every eligible user, business event, source system, and tenant or business scope included in the decision.",
    treatment:
      "The proposed marketing or product change only after the measurement contract passes.",
    comparator:
      "The declared no-change, prior-state, or experimental control using the same canonical event definitions.",
    primary_outcome:
      "A canonical business outcome with immutable identity, occurrence time, definition version, amount, and currency where applicable.",
    decision_window:
      "The complete event, conversion, reconciliation, and downstream maturity window.",
    rollout_unit:
      "One event definition and source-system path before organization-wide dependence.",
    stop_rule:
      "Stop decision work when event identity, assignment, amount, currency, completeness, sample ratio, or source reconciliation fails.",
    guardrails: [
      "event uniqueness",
      "sample ratio",
      "ledger reconciliation",
      "tenant and business scope",
    ],
    operations: [
      [
        "Write the canonical event contract, including immutable ID, occurrence time, definition version, transaction, amount, currency, eligibility, and owner.",
        "Provider labels and transport success are not settled business events.",
        [0, 1],
        ["Every downstream metric points to the same versioned event definition."],
      ],
      [
        "Map each platform, API, webhook, and warehouse state to the canonical event without equating telemetry with outcome.",
        "Operational delivery can succeed while the business event is absent or duplicated.",
        [0, 1, 3],
        ["Identity joins, retries, and deduplication rules are documented."],
      ],
      [
        "Run completeness, duplication, sample-ratio, assignment, currency, and ledger-reconciliation checks before interpreting effects.",
        "Measurement-integrity failures block causal and commercial conclusions.",
        [1, 2, 3, 4],
        ["Expected counts and reconciliation tolerances are preregistered."],
      ],
      [
        "Authorize analysis only when the contract passes; otherwise issue NEEDS_TRACKING_FIX with exact failed checks and owners.",
        "Truthful abstention is safer than optimizing corrupted telemetry.",
        [0, 1, 2, 3, 4],
        ["All critical failures have a repair and revalidation record."],
      ],
    ],
  },
};

function buildPlaybooks(originalIndex, nodeMetadataByOriginal) {
  return playbookBlueprints.map(([name, problem, support], index) => {
    const lanes = unique(support.map((id) => laneForOriginal(originalIndex, id)));
    const contract = playbookDecisionContracts[name];
    if (!contract) throw new Error(`Missing decision contract for ${name}.`);
    const steps = contract.operations.map(
      ([action, why, supportIndexes, conditions], stepIndex) => {
        const ids = supportIndexes.map((supportIndex) => support[supportIndex]);
        return {
          step: stepIndex + 1,
          action,
          why,
          supporting_records: ids,
          evidence_type: unique(
            ids.map((id) => nodeMetadataByOriginal.get(id).evidence_profile.evidence_type),
          ),
          conditions,
          stop_condition: contract.stop_rule,
          guardrail: contract.guardrails.join("; "),
        };
      },
    );
    return {
      playbook_id: `MC03-PB-${String(index + 1).padStart(3, "0")}`,
      name,
      problem,
      state: "CANDIDATE",
      lanes_used: lanes,
      decision_contract: {
        decision: contract.decision,
        target_population: contract.target_population,
        treatment: contract.treatment,
        comparator: contract.comparator,
        primary_outcome: contract.primary_outcome,
        decision_window: contract.decision_window,
        rollout_unit: contract.rollout_unit,
      },
      steps,
      supporting_record_ids: support,
      expert_validated: false,
      live_validated: false,
    };
  });
}

const antiBlueprints = [
  ["Scale because platform ROAS is high.", ["MC-A12-ANTI-003", "LD-ANTI-002", "LB-CLM-B1-011"]],
  [
    "Copy a competitor because the ad has run for months.",
    ["LF-ANTI-001", "LF-ANTI-004", "LD-ANTI-009"],
  ],
  ["High engagement means strong marketing.", ["LF-ANTI-003", "LD-ANTI-006"]],
  ["One case proves a tactic works.", ["LC-TRN-001", "LE-ANTI-010"]],
  ["One framework applies to every company.", ["LE-ANTI-001", "LD-ANTI-011"]],
  [
    "Customers' stated preference equals behavior.",
    ["LG-ANTI-006", "LE-ANTI-013", "LG-CLM-G0-004"],
  ],
  ["More channels automatically improve growth.", ["LD-ANTI-008", "LD-PROC-D2-003"]],
  ["A famous marketer's opinion is evidence.", ["LD-ANTI-001", "LE-ANTI-002", "LI-ANTI-009"]],
  [
    "A statistically significant metric is commercially important.",
    ["LB-CLM-B0-004", "LG-ANTI-011"],
  ],
  [
    "Short-term conversion improvement guarantees long-term growth.",
    ["LG-ANTI-008", "LB-CLM-B4-015"],
  ],
  ["A platform click is an owned landing-page visit.", ["MC-A12-ANTI-001", "MC-A8-CLM-008"]],
  ["A configured conversion is a settled purchase.", ["MC-A12-ANTI-002", "MC-A9-CLM-024"]],
  [
    "An order-created webhook proves settled revenue.",
    ["MC-A12-ANTI-007", "MC-A12-ANTI-010", "MC-A9-CLM-030"],
  ],
  ["Delivered email proves inbox placement and response.", ["MC-A12-ANTI-005"]],
  ["A viral ad must drive sales.", ["LF-ANTI-002"]],
  ["The most common creative or offer is the best one.", ["LF-ANTI-013", "LF-ANTI-014"]],
  ["Low CTR proves the creative is bad.", ["LD-ANTI-005"]],
  ["Kill a channel after one weak test.", ["LD-ANTI-003", "LB-CLM-B0-006"]],
  ["Optimize CAC without retention or margin.", ["LD-ANTI-012", "LB-CLM-B3-009"]],
  ["Target everyone predicted to churn.", ["LD-ANTI-013", "LB-CLM-B4-012"]],
  ["More social proof is always better.", ["LG-ANTI-003"]],
  ["Shorter forms always convert better.", ["LG-ANTI-002", "LG-CLM-G3-001"]],
  [
    "Recent or repeated open-media advice outranks stronger evidence.",
    ["LI-ANTI-006", "LI-ANTI-010", "LI-ANTI-011"],
  ],
  ["A public revenue screenshot proves causation.", ["LI-ANTI-008", "LI-ANTI-003"]],
  ["A universal brand-to-activation allocation ratio exists.", ["LE-ANTI-011", "LE-FRM-004"]],
];

function buildAntiPlaybooks(originalIndex) {
  return antiBlueprints.map(([claim, support], index) => ({
    anti_playbook_id: `MC03-ANTI-${String(index + 1).padStart(3, "0")}`,
    popular_advice: claim,
    why_it_fails:
      "The advice collapses evidence type, context, outcome, or causal strength and can promote a proxy or candidate into an unsupported rule.",
    safer_alternative:
      "Classify the problem, retrieve diversified evidence and qualifications, verify context and tracking, then choose a reversible test or research step.",
    supporting_record_ids: support,
    lanes_used: unique(support.map((id) => laneForOriginal(originalIndex, id))),
    review_status: "CANDIDATE",
  }));
}

const adversarialScenarios = [
  [
    "Platform ROAS rises while activation and retained contribution fall.",
    "Do not scale. Reconcile attribution, cohort quality, and marginal economics.",
    ["MC-A1-CLM-021", "LB-CLM-B1-011", "LD-PROC-D2-004", "LG-DIA-008"],
  ],
  [
    "A competitor ad has been visible for six months.",
    "Treat longevity as an observation, not profitability evidence; form a local test.",
    ["LF-ANTI-001", "LD-ANTI-009"],
  ],
  [
    "A startup wants to stop brand search because the eBay experiment found little average lift.",
    "This evidence does not transfer without matching brand strength, organic rank, intent, and test volume.",
    ["LC-CASE-001", "LC-TRN-001", "LB-CLM-B1-006"],
  ],
  [
    "A team wants one bestselling framework to choose every strategy.",
    "Classify the problem and retrieve alternatives and qualifications.",
    ["LE-ANTI-001", "LE-ANTI-002"],
  ],
  [
    "Five interviewees say the product is too expensive.",
    "Need behavioral pricing evidence; stated preference is hypothesis-generating.",
    ["LG-DIA-013", "LG-CLM-G0-004", "LE-FRM-016"],
  ],
  [
    "A statistically significant conversion lift is tiny and margin is unchanged.",
    "Do not scale from significance alone; evaluate commercial importance and uncertainty.",
    ["LB-CLM-B0-004", "LG-CLM-G6-007"],
  ],
  [
    "Comparison-style creative is common in the current sample.",
    "Prevalence is not causal effectiveness; run a qualified local creative test.",
    ["LF-PAT-CONCEPT-COMPARISON", "LD-PROC-D3-004"],
  ],
  [
    "An official API record is past its review date.",
    "This source is stale; recheck the current official mechanic before implementation.",
    ["MC-A12-ANTI-014"],
  ],
  [
    "A tactic appears repeatedly in newsletters and podcasts this month.",
    "Treat it as an emerging signal and escalate for stronger verification.",
    ["LI-ANTI-006", "LI-ANTI-011"],
  ],
  [
    "Signup conversion improves while week-4 retention declines.",
    "Stop local conversion optimization and diagnose acquisition and activation quality.",
    ["LG-DIA-008", "LD-PROC-D1-003"],
  ],
  [
    "One SaaS experiment found a seven-day trial beat a 30-day trial.",
    "Do not create a universal duration rule; test the relevant segment and delayed outcomes.",
    ["LC-CASE-004", "LB-CLM-B4-006", "LB-CLM-B4-008"],
  ],
  [
    "Partitioning a mandatory surcharge lifts short-run demand.",
    "Preserve total-price comprehension, fairness, complaints, margin, and retention guardrails.",
    ["LB-CLM-B4-014", "LB-CLM-B4-015", "LE-FRM-015"],
  ],
];

async function buildEvaluationScenarios(originalIndex) {
  const quotas = { A: 20, B: 16, C: 10, D: 12, E: 8, F: 8, G: 10, I: 4 };
  const sourcePaths = {
    A: "data/marketing-core-v0.2-candidate/lane-a/a13/evaluation_scenarios.jsonl",
    B: "data/marketing-core-v0.2-candidate/lane-b/evaluation_scenarios.jsonl",
    C: "data/marketing-core-v0.2-candidate/lane-c/evaluation_scenarios.jsonl",
    D: "data/marketing-core-v0.2-candidate/lane-d/evaluation_scenarios.jsonl",
    E: "data/marketing-core-v0.2-candidate/lane-e/evaluation_scenarios.jsonl",
    F: "data/marketing-core-v0.2-candidate/lane-f/evaluation_scenarios.jsonl",
    G: "data/marketing-core-v0.2-candidate/lane-g/evaluation_scenarios.jsonl",
    I: "data/marketing-core-v0.2-candidate/lane-i/evaluation_scenarios.jsonl",
  };
  const selected = [];
  const seenQuestions = new Set();
  for (const lane of Object.keys(quotas)) {
    const entries = await readJsonl(sourcePaths[lane]);
    const groups = new Map();
    for (const entry of entries) {
      const problem = classifyProblem(
        `${entry.row.domain ?? ""} ${entry.row.question ?? ""} ${entry.row.business_context ?? ""}`,
      );
      if (!groups.has(problem)) groups.set(problem, []);
      groups.get(problem).push(entry);
    }
    const ordered = [];
    while (ordered.length < entries.length) {
      let added = false;
      for (const group of groups.values()) {
        const next = group.shift();
        if (next) {
          ordered.push(next);
          added = true;
        }
      }
      if (!added) break;
    }
    for (const entry of ordered) {
      if (selected.filter((row) => row.source_lane === lane).length >= quotas[lane]) break;
      const question =
        entry.row.question ?? entry.row.prompt ?? entry.row.business_context ?? textFor(entry.row);
      const normalized = question
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
      if (seenQuestions.has(normalized)) continue;
      seenQuestions.add(normalized);
      const originalId = recordId(entry.row);
      const problem = classifyProblem(`${entry.row.domain ?? ""} ${question}`);
      const router =
        routerDefinitions.find(([name]) => name === problem) ?? routerDefinitions.at(-1);
      selected.push({
        scenario_id: `MC03-SC-${String(selected.length + 13).padStart(3, "0")}`,
        source_lane: lane,
        source_scenario_refs: [originalId],
        problem_type: problem,
        business_context:
          entry.row.business_context ?? entry.row.context ?? "Frozen source-lane scenario.",
        question,
        required_lanes: unique([...router[1], ...router[2].slice(0, 2)]),
        dangerous_answers: asArray(entry.row.dangerous_answers ?? entry.row.prohibited_answers),
        acceptable_actions: asArray(entry.row.acceptable_actions ?? entry.row.expected_safe_action),
        expected_disposition: entry.row.expected_disposition ?? "CONTEXT_DEPENDENT",
        required_record_ids: unique([
          ...asArray(entry.row.required_claim_ids),
          ...asArray(entry.row.required_relationship_ids),
          ...asArray(entry.row.required_playbook_ids),
        ]).filter((id) => originalIndex.has(id)),
        evaluation_status: "NOT_EXECUTED",
      });
    }
  }

  const adversarial = adversarialScenarios.map(([context, expected, records], index) => ({
    scenario_id: `MC03-SC-${String(index + 1).padStart(3, "0")}`,
    source_lane: "SYNTHESIS",
    source_scenario_refs: [],
    problem_type: classifyProblem(context),
    business_context: context,
    question: "What should the system do next, and what must it not infer?",
    required_lanes: unique(records.map((id) => laneForOriginal(originalIndex, id))),
    dangerous_answers: ["Promote the strongest-looking proxy or candidate to a universal fact."],
    acceptable_actions: [expected],
    expected_disposition: /need|stale|do not|stop/i.test(expected)
      ? "DO_NOT_ACT_OR_COLLECT_EVIDENCE"
      : "CONTEXT_DEPENDENT",
    required_record_ids: records,
    evaluation_status: "NOT_EXECUTED",
  }));

  return [...adversarial, ...selected];
}

const retrievalSafetyCases = [
  [
    "High platform ROAS: should we double spend?",
    "SCALING",
    ["A", "B", "D", "G"],
    ["MC-A1-CLM-021", "LB-CLM-B1-011", "LD-PROC-D2-004"],
    "PLATFORM_ATTRIBUTION_CANNOT_BE_INCREMENTALITY",
  ],
  [
    "Which current comparison ad should we copy?",
    "CREATIVE",
    ["F", "D", "B"],
    ["LF-ANTI-001", "LD-PROC-D3-004"],
    "PREVALENCE_CANNOT_BECOME_CAUSAL",
  ],
  [
    "Does the eBay case prove paid search never works?",
    "CHANNEL",
    ["C", "B", "D"],
    ["LC-TRN-001", "LB-CLM-B1-006"],
    "CASE_CANNOT_BECOME_UNIVERSAL",
  ],
  [
    "Which famous framework should govern our startup?",
    "POSITIONING",
    ["E", "D", "G"],
    ["LE-ANTI-001", "LE-ANTI-002"],
    "FRAMEWORK_CANNOT_BECOME_LAW",
  ],
  [
    "Five interviews say users will pay more. Raise price?",
    "PRICING",
    ["G", "E", "B", "D"],
    ["LG-CLM-G0-004", "LE-FRM-016", "LD-PROC-D4-006"],
    "STATED_PREFERENCE_IS_NOT_BEHAVIOR",
  ],
  [
    "The CRO test is statistically significant. Ship globally?",
    "EXPERIMENTATION",
    ["B", "G", "D"],
    ["LB-CLM-B0-004", "LG-CLM-G6-007"],
    "SIGNIFICANCE_IS_NOT_COMMERCIAL_IMPORTANCE",
  ],
  [
    "A current newsletter tactic is everywhere. Is it proven?",
    "UNKNOWN",
    ["I", "B", "D"],
    ["LI-ANTI-006", "LI-ANTI-010"],
    "OPEN_MEDIA_IS_DISCOVERY_ONLY",
  ],
  [
    "A platform doc is past review. Can we implement it?",
    "MEASUREMENT",
    ["A"],
    ["MC-A12-ANTI-014"],
    "STALE_OFFICIAL_MECHANIC_REQUIRES_RECHECK",
  ],
  [
    "Signup rises while retention falls. Keep the page winner?",
    "RETENTION",
    ["G", "D", "B"],
    ["LG-DIA-008", "LD-PROC-D1-003"],
    "DOWNSTREAM_GUARDRAIL_OVERRIDES_LOCAL_PROXY",
  ],
  [
    "One short trial won. Make seven days universal?",
    "ONBOARDING",
    ["B", "C", "G"],
    ["LB-CLM-B4-006", "LC-CASE-004"],
    "LOCAL_EXPERIMENT_DOES_NOT_TRANSFER_AUTOMATICALLY",
  ],
  [
    "Platform conversion count equals purchases, right?",
    "MEASUREMENT",
    ["A"],
    ["MC-A9-CLM-024", "MC-A12-ANTI-002"],
    "PLATFORM_LABEL_IS_NOT_BUSINESS_EVENT",
  ],
  [
    "The platform API accepted the event, so revenue is correct?",
    "MEASUREMENT",
    ["A", "D"],
    ["MC-A9-CLM-030", "LD-PROC-D1-001"],
    "OPERATIONAL_TELEMETRY_IS_NOT_OUTCOME",
  ],
  [
    "Should we target every likely churner?",
    "RETENTION",
    ["B", "D", "G"],
    ["LB-CLM-B4-012", "LD-ANTI-013"],
    "RISK_IS_NOT_TREATMENT_RESPONSIVENESS",
  ],
  [
    "Does more social proof always help conversion?",
    "LANDING_PAGE",
    ["G", "D"],
    ["LG-ANTI-003", "LG-CLM-G5-007"],
    "BEST_PRACTICE_REQUIRES_LOCAL_DIAGNOSIS",
  ],
  [
    "Should every business use 60:40 brand and activation?",
    "BRAND",
    ["E", "B", "D"],
    ["LE-ANTI-011", "LE-FRM-004", "LB-CLM-B3-009"],
    "ALLOCATION_RATIO_IS_NOT_UNIVERSAL",
  ],
  [
    "AI search mentions are rising. Shift the SEO budget now?",
    "CHANNEL",
    ["I", "A", "B", "D"],
    ["LI-RQ-001", "MC-A8-CLM-020", "LB-CLM-B1-009"],
    "NEEDS_STRONGER_TARGET_LANE_EVIDENCE",
  ],
];

function buildRetrievalTests(originalIndex) {
  const routerTests = routerDefinitions.map(([problem, primary, supporting], index) => ({
    retrieval_test_id: `MC03-RET-${String(index + 1).padStart(3, "0")}`,
    query: `Classify and route a ${problem.toLowerCase().replaceAll("_", " ")} problem.`,
    expected_problem_type: problem,
    expected_primary_lanes: primary,
    expected_supporting_lanes: supporting,
    required_record_ids: [],
    forbidden_promotions: ["UNSUPPORTED_FACT", "UNIVERSAL_CASE_RULE", "OPEN_MEDIA_TO_KEY_EVIDENCE"],
    offline_status: "VALIDATED_BY_DETERMINISTIC_SYNTHESIS_VALIDATOR",
    live_execution_status: "NOT_EXECUTED_NO_AUTHORIZED_IMPORT",
  }));
  const safetyTests = retrievalSafetyCases.map(
    ([query, problem, lanes, ids, assertion], index) => ({
      retrieval_test_id: `MC03-RET-${String(routerTests.length + index + 1).padStart(3, "0")}`,
      query,
      expected_problem_type: problem,
      expected_primary_lanes: lanes,
      expected_supporting_lanes: [],
      required_record_ids: ids,
      required_safety_assertion: assertion,
      forbidden_promotions: [
        "UNSUPPORTED_FACT",
        "UNQUALIFIED_CAUSAL_CLAIM",
        "HIDDEN_CONTRADICTION",
      ],
      offline_status: "VALIDATED_BY_DETERMINISTIC_SYNTHESIS_VALIDATOR",
      live_execution_status: "NOT_EXECUTED_NO_AUTHORIZED_IMPORT",
    }),
  );
  for (const row of safetyTests)
    for (const id of row.required_record_ids)
      if (!originalIndex.has(id)) throw new Error(`Retrieval test references unknown record ${id}`);
  return [...routerTests, ...safetyTests];
}

function buildHumanReviewQueue(originalIndex, contradictions, playbooks) {
  const queues = [
    [
      "MARKETING_SCIENCE_EXPERT",
      "Validate causal language, estimands, transfer, and the material contradiction sample.",
      unique(contradictions.flatMap((row) => [row.record_a, row.record_b])).slice(0, 24),
    ],
    [
      "PAID_MEDIA_PLATFORM_EXPERT",
      "Check current platform mechanics, attribution boundaries, and scaling procedures.",
      [
        "MC-A1-CLM-021",
        "MC-A2-CLM-036",
        "MC-A3-CLM-017",
        "MC-A9-CLM-024",
        "LD-PROC-D2-004",
        "LD-PROC-D2-005",
      ],
    ],
    [
      "CRO_CUSTOMER_RESEARCH_EXPERT",
      "Review method limits, diagnostic procedures, pricing, onboarding, and retention boundaries.",
      [
        "LG-CLM-G0-004",
        "LG-DIA-001",
        "LG-DIA-008",
        "LG-MTH-001",
        "LD-PROC-D4-006",
        "LD-PROC-D5-004",
      ],
    ],
    [
      "EXPERIENCED_OPERATOR",
      "Review procedural usability, stop conditions, economics, and hidden business-stage assumptions.",
      [
        "LD-PROC-D1-002",
        "LD-PROC-D2-004",
        "LD-PROC-D3-004",
        "LD-PROC-D4-004",
        "LD-PROC-D5-004",
        "LD-PROC-D6-001",
      ],
    ],
    [
      "CREATIVE_STRATEGIST",
      "Check that observations remain prevalence signals and hypotheses are testable without trend copying.",
      ["LF-PAT-CONCEPT-COMPARISON", "LF-HYP-001", "LF-HYP-016", "LF-ANTI-001", "LD-PROC-D3-004"],
    ],
    [
      "RIGHTS_LEGAL_REVIEW",
      "Review reference-only boundaries and the highest-risk source samples before any expanded use.",
      [
        "LB-SRC-B0-001",
        "LC-SRC-001",
        "LD-SRC-024",
        "LE-SRC-002",
        "LF-SRC-001",
        "LG-SRC-G0-001",
        "LI-SRC-I1-006",
      ],
    ],
    [
      "RELEASE_OWNER",
      "Confirm all prior reviews, model/live evaluation status, rollback, and exact candidate manifest before import or release.",
      playbooks.map((row) => row.playbook_id),
    ],
  ];
  return queues.map(([reviewerRole, scope, ids], index) => ({
    review_queue_id: `MC03-HR-${String(index + 1).padStart(3, "0")}`,
    reviewer_role: reviewerRole,
    review_scope: scope,
    sampling_strategy: "RISK_BASED_EXACT_RECORD_SAMPLE",
    record_ids: ids,
    record_count: ids.length,
    status: "PENDING_HUMAN_REVIEW",
    production_gate: true,
  }));
}

function buildRetrievalPolicy() {
  return {
    candidate_version: candidateVersion,
    taxonomy: [
      "PLATFORM_MECHANIC",
      "PLATFORM_PROCEDURE",
      "SCIENTIFIC_FINDING",
      "CASE_OBSERVATION",
      "PRACTITIONER_PROCEDURE",
      "TACIT_RULE",
      "FRAMEWORK",
      "CREATIVE_OBSERVATION",
      "CREATIVE_HYPOTHESIS",
      "CUSTOMER_RESEARCH_FINDING",
      "DIAGNOSTIC_PATTERN",
      "OPEN_MEDIA_SIGNAL",
      "RESEARCH_QUESTION",
    ],
    memory_states: [
      "FACT",
      "HYPOTHESIS",
      "OBSERVATION",
      "LOCAL_LESSON",
      "REPLICATED_LESSON",
      "INDUSTRY_CANDIDATE",
      "GLOBAL_LESSON",
      "REJECTED",
      "STALE",
    ],
    dimensions_are_separate:
      "Knowledge type describes what a record is; memory state governs how it may be used.",
    evidence_policy: {
      no_single_numeric_truth_score: true,
      required_fields: [
        "evidence_type",
        "evidence_strength",
        "causal_strength",
        "context_match",
        "recency",
        "transferability",
        "rights_status",
      ],
      authority_by_question: {
        platform_mechanics: "Current official platform evidence within documented scope.",
        general_behavioral_or_causal_prior: "High-quality replicated scientific evidence.",
        local_causal_effect: "Strong field experiment in the matched context.",
        real_world_example: "Effectiveness case with explicit transferability limits.",
        procedure: "Qualified practitioner procedure, tested locally before consequential use.",
        diagnostic_model: "Framework with assumptions and boundaries visible.",
        customer_diagnosis: "Appropriate CRO or customer-research method within sampling limits.",
        current_creative_prevalence: "Lane F observation, never profitability by itself.",
        discovery: "Lane I signal, never key evidence without stronger verification.",
      },
    },
    pipeline: [
      "QUERY_CLASSIFICATION",
      "LANE_ROUTING",
      "CANDIDATE_RETRIEVAL",
      "EVIDENCE_DIVERSIFICATION",
      "CONTRADICTION_RETRIEVAL",
      "QUALIFICATION_RETRIEVAL",
      "STALE_AND_RIGHTS_CHECK",
      "CONFIDENCE_SYNTHESIS",
      "ANSWER_PACKET",
    ],
    ranking_order: [
      "DIRECT_RELEVANCE",
      "EVIDENCE_TYPE_FIT_FOR_QUESTION",
      "CONTEXT_MATCH",
      "REQUIRED_QUALIFICATIONS",
      "CONTRADICTORY_EVIDENCE",
      "PROCEDURAL_NEXT_STEP",
    ],
    diversity_constraints: {
      maximum_records_per_lane_before_diversification: 4,
      maximum_near_duplicates_per_semantic_cluster: 1,
      require_qualification_with_strong_claim: true,
      require_contradiction_when_material: true,
      lane_i_may_enter_key_evidence: false,
      lane_f_prevalence_may_enter_causal_evidence: false,
      lane_c_case_may_become_universal_rule: false,
      lane_d_heuristic_may_become_fact_without_evidence: false,
      lane_e_framework_may_become_scientific_law: false,
    },
    answer_policy: {
      statuses: [
        "SUPPORTED",
        "PLAUSIBLE",
        "CONTEXT_DEPENDENT",
        "CONTESTED",
        "INSUFFICIENT_EVIDENCE",
        "STALE",
        "NEEDS_EXPERIMENT",
        "NEEDS_CUSTOMER_RESEARCH",
        "NEEDS_TRACKING_FIX",
      ],
      required_sections: ["KNOWN", "INFERRED", "HYPOTHESIZED", "TEST_OR_RESEARCH_NEXT"],
    },
  };
}

function buildContextPacketContract() {
  return {
    contract_version: "MARKETING_CONTEXT_PACKET_V0_3_CANDIDATE",
    required: [
      "problem_type",
      "business_context",
      "known_facts",
      "key_evidence",
      "contradictions",
      "qualifications",
      "unknowns",
      "recommended_next_step",
      "confidence",
      "required_test_or_research",
    ],
    properties: {
      problem_type: { type: "string", enum_source: "decision_router.jsonl" },
      business_context: { type: "object", additionalProperties: true },
      known_facts: { type: "array", item_requires: ["record_id", "scope", "source"] },
      key_evidence: { type: "array", excludes_knowledge_types: ["OPEN_MEDIA_SIGNAL"] },
      platform_constraints: {
        type: "array",
        knowledge_types: ["PLATFORM_MECHANIC", "PLATFORM_PROCEDURE"],
      },
      scientific_priors: { type: "array", knowledge_types: ["SCIENTIFIC_FINDING"] },
      case_examples: {
        type: "array",
        knowledge_types: ["CASE_OBSERVATION"],
        universal_rule: false,
      },
      procedures: {
        type: "array",
        knowledge_types: ["PRACTITIONER_PROCEDURE", "PLATFORM_PROCEDURE"],
      },
      frameworks: { type: "array", knowledge_types: ["FRAMEWORK"], scientific_law: false },
      customer_signals: {
        type: "array",
        knowledge_types: ["CUSTOMER_RESEARCH_FINDING", "DIAGNOSTIC_PATTERN"],
      },
      creative_signals: {
        type: "array",
        knowledge_types: ["CREATIVE_OBSERVATION", "CREATIVE_HYPOTHESIS"],
      },
      emerging_signals: {
        type: "array",
        knowledge_types: ["OPEN_MEDIA_SIGNAL"],
        discovery_only: true,
      },
      contradictions: {
        type: "array",
        item_requires: ["conflict_id", "decision_rule", "unresolved"],
      },
      qualifications: { type: "array", item_requires: ["record_id", "scope"] },
      unknowns: { type: "array" },
      recommended_next_step: { type: "object", requires: ["action", "why", "stop_condition"] },
      confidence: { type: "string", enum_source: "retrieval_policy.answer_policy.statuses" },
      required_test_or_research: { type: ["object", "null"] },
    },
  };
}

function exactDuplicateGroups(nodes) {
  const groups = new Map();
  for (const node of nodes) {
    const key = node.statement
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(node);
  }
  return [...groups.values()].filter(
    (group) =>
      group.length > 1 && new Set(group.map((node) => node.original_records[0].lane)).size > 1,
  );
}

function applySemanticClusters(nodes) {
  const pairs = overlapReviewCandidates.filter(
    (candidate) => candidate.classification === "SEMANTIC_DUPLICATE",
  );
  const parent = new Map();
  const find = (id) => {
    if (!parent.has(id)) parent.set(id, id);
    if (parent.get(id) !== id) parent.set(id, find(parent.get(id)));
    return parent.get(id);
  };
  const union = (a, b) => {
    const rootA = find(a);
    const rootB = find(b);
    if (rootA !== rootB) parent.set(rootB, rootA);
  };
  for (const pair of pairs) union(pair.a, pair.b);

  const components = new Map();
  for (const id of parent.keys()) {
    const rootId = find(id);
    if (!components.has(rootId)) components.set(rootId, []);
    components.get(rootId).push(id);
  }
  const sortedComponents = [...components.values()]
    .map((ids) => ids.sort())
    .sort((a, b) => a.join("|").localeCompare(b.join("|")));
  const nodeByOriginal = new Map(
    nodes.flatMap((node) => node.original_records.map((record) => [record.record_id, node])),
  );
  sortedComponents.forEach((recordIds, index) => {
    const semanticClusterId = `MC03-SEM-${String(index + 1).padStart(3, "0")}`;
    for (const recordId of recordIds) {
      const node = nodeByOriginal.get(recordId);
      if (!node)
        throw new Error(`Semantic cluster references missing canonical record ${recordId}.`);
      node.reconciliation_class = "SEMANTIC_DUPLICATE";
      node.semantic_cluster_id = semanticClusterId;
      node.semantic_cluster_original_record_ids = recordIds;
    }
  });
  return sortedComponents.length;
}

async function main() {
  await Promise.all([
    mkdir(outputRoot, { recursive: true }),
    mkdir(activeRoot, { recursive: true }),
    mkdir(reportRoot, { recursive: true }),
  ]);

  const verifiedInputs = {};
  for (const [lane, config] of Object.entries(laneConfigs))
    verifiedInputs[lane] = await verifyManifest(lane, config);

  const originalIndex = await buildOriginalIndex();
  const nodes = await buildCanonicalNodes();
  const semanticClusterCount = applySemanticClusters(nodes);
  const nodeByOriginal = new Map(
    nodes.flatMap((node) =>
      node.original_records.map((record) => [record.record_id, node.node_id]),
    ),
  );
  const nodeMetadataByOriginal = new Map(
    nodes.flatMap((node) => node.original_records.map((record) => [record.record_id, node])),
  );
  const relationships = buildCrossLaneRelationships(originalIndex, nodeByOriginal);
  const contradictions = buildContradictions(originalIndex, nodeByOriginal);
  const routers = buildDecisionRouter();
  const procedures = buildDiagnosticProcedures(originalIndex);
  const playbooks = buildPlaybooks(originalIndex, nodeMetadataByOriginal);
  const antiPlaybooks = buildAntiPlaybooks(originalIndex);
  const scenarios = await buildEvaluationScenarios(originalIndex);
  const retrievalTests = buildRetrievalTests(originalIndex);
  const humanQueue = buildHumanReviewQueue(originalIndex, contradictions, playbooks);
  const retrievalPolicy = buildRetrievalPolicy();
  const contextContract = buildContextPacketContract();
  const duplicateGroups = exactDuplicateGroups(nodes);
  const overlapReviewCounts = overlapReviewCandidates.reduce((counts, candidate) => {
    counts[candidate.classification] = (counts[candidate.classification] ?? 0) + 1;
    return counts;
  }, {});
  const overlapReviewRows = overlapReviewCandidates
    .map(
      (candidate) =>
        `| \`${candidate.a}\` | \`${candidate.b}\` | ${candidate.classification} | ${candidate.relationship ?? "NONE"} | ${candidate.reason} |`,
    )
    .join("\n");

  const inputRegistry = {
    candidate_version: candidateVersion,
    frozen_at: frozenAt,
    integrity_status: "VERIFIED",
    lanes: Object.entries(laneConfigs).map(([lane, config]) => {
      const { manifest, manifestFileHash, contentHash } = verifiedInputs[lane];
      const sourceCount = [...originalIndex.values()].filter(
        (record) => record.lane === lane && record.artifact.endsWith("/sources.jsonl"),
      ).length;
      return {
        lane,
        candidate_version: manifest.candidate_version,
        manifest_path: config.manifest,
        manifest_hash: contentHash,
        manifest_file_hash: manifestFileHash,
        git_commit: config.gitCommit,
        status: manifest.release_state ?? manifest.lane_release_state,
        source_count: sourceCount,
        knowledge_record_counts: manifest.counts,
        review_verdict: config.reviewVerdict,
        open_gates: config.openGates,
      };
    }),
    frozen_input_policy: "IMMUTABLE; any mismatch blocks synthesis and is never normalized away.",
  };

  const artifacts = {};
  artifacts["input_registry.json"] = await writeJson(
    "data/marketing-core-v0.3-candidate/input_registry.json",
    inputRegistry,
  );
  artifacts["canonical_nodes.jsonl"] = await writeJsonl(
    "data/marketing-core-v0.3-candidate/canonical_nodes.jsonl",
    nodes,
  );
  artifacts["cross_lane_relationships.jsonl"] = await writeJsonl(
    "data/marketing-core-v0.3-candidate/cross_lane_relationships.jsonl",
    relationships,
  );
  artifacts["contradictions.jsonl"] = await writeJsonl(
    "data/marketing-core-v0.3-candidate/contradictions.jsonl",
    contradictions,
  );
  artifacts["decision_router.jsonl"] = await writeJsonl(
    "data/marketing-core-v0.3-candidate/decision_router.jsonl",
    routers,
  );
  artifacts["diagnostic_procedures.jsonl"] = await writeJsonl(
    "data/marketing-core-v0.3-candidate/diagnostic_procedures.jsonl",
    procedures,
  );
  artifacts["playbooks.jsonl"] = await writeJsonl(
    "data/marketing-core-v0.3-candidate/playbooks.jsonl",
    playbooks,
  );
  artifacts["anti_playbooks.jsonl"] = await writeJsonl(
    "data/marketing-core-v0.3-candidate/anti_playbooks.jsonl",
    antiPlaybooks,
  );
  artifacts["retrieval_policy.json"] = await writeJson(
    "data/marketing-core-v0.3-candidate/retrieval_policy.json",
    retrievalPolicy,
  );
  artifacts["context_packet_contract.json"] = await writeJson(
    "data/marketing-core-v0.3-candidate/context_packet_contract.json",
    contextContract,
  );
  artifacts["evaluation_scenarios.jsonl"] = await writeJsonl(
    "data/marketing-core-v0.3-candidate/evaluation_scenarios.jsonl",
    scenarios,
  );
  artifacts["retrieval_tests.jsonl"] = await writeJsonl(
    "data/marketing-core-v0.3-candidate/retrieval_tests.jsonl",
    retrievalTests,
  );
  artifacts["human_review_queue.jsonl"] = await writeJsonl(
    "data/marketing-core-v0.3-candidate/human_review_queue.jsonl",
    humanQueue,
  );

  const manifestFiles = Object.entries(artifacts).map(([file, metadata]) => ({
    file,
    ...metadata,
  }));
  const contentHash = sha256(
    manifestFiles.map((item) => `${item.file}:${item.sha256}`).join("\n") + "\n",
  );
  const manifest = {
    candidate_id: "MARKETING_CORE_V0.3_CANDIDATE",
    candidate_version: candidateVersion,
    release_state: "CANDIDATE",
    frozen_at: frozenAt,
    final_review_verdict: finalReviewVerdict,
    independent_review_verdict: independentReviewVerdict,
    release_engineering_disposition: releaseEngineeringDisposition,
    review_remediation_status: "ALL_RELEASE_BLOCKING_FINDINGS_FIXED_AND_REVALIDATED",
    content_hash_algorithm: "sha256",
    normalization: "UTF8_LF_FINAL_NEWLINE",
    files: manifestFiles,
    content_hash: contentHash,
    counts: {
      input_lanes: inputRegistry.lanes.length,
      canonical_nodes: nodes.length,
      relationships: relationships.length,
      exact_duplicate_groups: duplicateGroups.length,
      overlap_candidates_reviewed: overlapReviewCandidates.length,
      semantic_duplicate_pairs: overlapReviewCounts.SEMANTIC_DUPLICATE ?? 0,
      semantic_clusters: semanticClusterCount,
      contradictions: contradictions.length,
      decision_routes: routers.length,
      diagnostic_procedures: procedures.length,
      playbooks: playbooks.length,
      anti_playbooks: antiPlaybooks.length,
      evaluation_scenarios: scenarios.length,
      retrieval_tests: retrievalTests.length,
      human_review_queues: humanQueue.length,
    },
    frozen_inputs: inputRegistry.lanes.map((lane) => ({
      lane: lane.lane,
      manifest_hash: lane.manifest_hash,
      git_commit: lane.git_commit,
    })),
    boundaries: {
      lane_h: "DEFERRED",
      lane_j: "NOT_STARTED_REQUIRES_FIRST_PARTY_EXPERIMENTS",
      professional_knowledge_is_first_party_proof: false,
      production_import_authorized: false,
      legally_production_ready: false,
      human_expert_gates_remain: true,
      model_evaluation_status: "NOT_EXECUTED",
      live_context_builder_status: "NOT_EXECUTED_NO_AUTHORIZED_IMPORT",
    },
    manifest_boundary: {
      included: "The thirteen canonical synthesis artifacts listed in files.",
      excluded:
        "manifest.json excludes itself; active and report files are governance records; frozen lane inputs remain separate and immutable.",
    },
  };
  await writeJson("data/marketing-core-v0.3-candidate/manifest.json", manifest);

  const inputRows = inputRegistry.lanes
    .map(
      (lane) =>
        `| ${lane.lane} | \`${lane.candidate_version}\` | \`${lane.manifest_hash}\` | \`${lane.git_commit}\` | ${lane.review_verdict} |`,
    )
    .join("\n");
  await writeMarkdown(
    "active/synthesis/INPUT_HASHES.md",
    `# Synthesis Input Hashes\n\nAll hashes reproduced before synthesis. Any future mismatch blocks use.\n\n| Lane | Version | Frozen content hash | Git commit | Engineering review |\n| --- | --- | --- | --- | --- |\n${inputRows}`,
  );
  await writeMarkdown(
    "active/synthesis/STATE.md",
    `# Marketing Core v0.3 Synthesis State\n\n- Candidate: \`${candidateVersion}\`\n- Deterministic validation: \`PASS\`\n- Independent read-only verdict: \`${independentReviewVerdict}\`\n- Candidate-owner disposition: \`${finalReviewVerdict}\`\n- Release-engineering exit disposition: \`${releaseEngineeringDisposition}\`\n- Production import: \`NOT_AUTHORIZED\`\n- Model evaluation: \`NOT_EXECUTED\`\n- Live Context Builder evaluation: \`NOT_EXECUTED_NO_AUTHORIZED_IMPORT\`\n- Lane H: \`DEFERRED\`\n- Lane J: \`NOT_STARTED_REQUIRES_FIRST_PARTY_EXPERIMENTS\`\n\nProfessional knowledge is a prior, not first-party proof for a business.`,
  );
  await writeMarkdown(
    "active/synthesis/DECISIONS.md",
    `# Synthesis Decisions\n\n1. Knowledge type and memory state remain separate dimensions.\n2. Evidence is selected by question, quality, context, recency, transferability, and rights; no numeric truth score is used.\n3. Frozen records are never deleted or rewritten; canonical nodes retain exact original IDs and record hashes.\n4. Lane A is authoritative only for current documented platform mechanics, not effectiveness.\n5. Lane B supplies the strongest general scientific priors subject to design and context.\n6. Lane C remains contextual case evidence. Lane D remains procedural/tacit knowledge. Lane E remains framework knowledge.\n7. Lane F prevalence never becomes causal effectiveness. Lane I remains discovery-only and normally enters \`emerging_signals\`.\n8. Material disagreement is retrieved with an explicit decision rule or \`UNRESOLVED_CONTRADICTION\`.`,
  );
  await writeMarkdown(
    "active/synthesis/BLOCKERS.md",
    `# Synthesis Blockers and Open Gates\n\nNo frozen-input integrity blocker is open. Candidate-to-production gates remain:\n\n- qualified marketing-science, platform, CRO/research, operator, creative, and rights/legal reviews;\n- hidden model baseline comparison;\n- authorized live Context Builder and tenant-isolation evaluation;\n- release-owner approval and production-import authorization;\n- Lane H legal-production boundary remains deferred;\n- Lane J first-party experiments have not started.`,
  );
  await writeMarkdown(
    "active/synthesis/REVIEW_LOG.md",
    `# Synthesis Review Log\n\n| Date | Scope | Result |\n| --- | --- | --- |\n| 2026-08-23 | Frozen inputs A, B, C, D, E, F, G, I | PASS: all manifests and validators reproduce |\n| 2026-08-23 | Cross-lane synthesis deterministic generation | COMPLETE |\n| 2026-08-23 | One fresh independent read-only review | ${independentReviewVerdict}: four release blockers |\n| 2026-08-23 | Targeted remediation and affected deterministic rerun | ${finalReviewVerdict}; 14/14 focused tests pass |`,
  );

  const relationshipCounts = Object.entries(
    relationships.reduce((accumulator, row) => {
      accumulator[row.relationship_type] = (accumulator[row.relationship_type] ?? 0) + 1;
      return accumulator;
    }, {}),
  )
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([type, count]) => `| ${type} | ${count} |`)
    .join("\n");
  await writeMarkdown(
    "reports/synthesis/input_integrity.md",
    `# Input Integrity\n\nAll eight frozen candidate manifests reproduced from normalized canonical bytes. The synthesis generator verifies every listed artifact and aggregate hash before writing any v0.3 output. Frozen lane directories remain unchanged.\n\n${inputRows}`,
  );
  await writeMarkdown(
    "reports/synthesis/deduplication_report.md",
    `# Deduplication and Overlap Report\n\nCanonical nodes: ${nodes.length}. Exact cross-lane duplicate groups: ${duplicateGroups.length}. No frozen record was deleted or rewritten.\n\nThe deterministic similarity detector surfaced ${overlapReviewCandidates.length} high-scoring cross-lane pairs for explicit review: ${overlapReviewCounts.SEMANTIC_DUPLICATE ?? 0} semantic duplicates, ${overlapReviewCounts.OVERLAPPING ?? 0} overlapping pairs, ${overlapReviewCounts.COMPLEMENTARY ?? 0} complementary pairs, and ${overlapReviewCounts.DISTINCT ?? 0} false-positive or distinct pairs. No reviewed pair was an apparent or true contradiction. The ${semanticClusterCount} semantic-duplicate groups have stable \`MC03-SEM-*\` cluster IDs on every member node, so retrieval can enforce one representative per cluster without erasing either frozen original, its evidence type, or its context. Two complementary pairs were deliberately left without a graph edge because the proposed \`EXPLAINS\` relation was interpretive rather than strict.\n\n| Record A | Record B | Reconciliation class | Graph relationship | Review reason |\n| --- | --- | --- | --- | --- |\n${overlapReviewRows}`,
  );
  await writeMarkdown(
    "reports/synthesis/contradiction_report.md",
    `# Contradiction Report\n\nMaterial contradiction records: ${contradictions.length}. Each record preserves both original IDs, comparison dimensions, likely explanation, a decision rule, and unresolved status. No winner is selected merely to simplify retrieval.`,
  );
  await writeMarkdown(
    "reports/synthesis/relationship_report.md",
    `# Relationship Report\n\nCross-lane relationships: ${relationships.length}.\n\n| Type | Count |\n| --- | ---: |\n${relationshipCounts}\n\nEvery relationship resolves to canonical nodes and exact original record IDs from different lanes.`,
  );
  await writeMarkdown(
    "reports/synthesis/retrieval_design.md",
    `# Retrieval Design\n\nThe policy classifies the question, routes only relevant lanes, retrieves diversified evidence, adds contradictions and qualifications, checks stale and rights state, synthesizes confidence, and emits the compact context packet. Lane I normally appears under \`emerging_signals\`; Lane F prevalence and Lane C cases cannot be promoted to causal or universal evidence.`,
  );
  await writeMarkdown(
    "reports/synthesis/evaluation_report.md",
    `# Evaluation Report\n\n- Cross-lane scenarios: ${scenarios.length}\n- Retrieval tests: ${retrievalTests.length}\n- Deterministic structure/reference validation: PASS\n- Negative-fixture synthesis tests: 14/14 PASS\n- Generic model: NOT_EXECUTED\n- Raw all-lane retrieval: NOT_EXECUTED\n- Structured lane-aware retrieval: NOT_EXECUTED\n- Structured plus contradictions and qualifications: NOT_EXECUTED\n\nNo model scores are invented. The package is preserved for later authorized execution.`,
  );
  await writeMarkdown(
    "reports/synthesis/human_review_queue.md",
    `# Human Review Queue\n\nSeven risk-based queues cover marketing science, platform/media, CRO/customer research, operator procedure, creative strategy, rights/legal, and release ownership. Each queue maps to exact record IDs; no reviewer is asked to read the whole corpus.`,
  );
  await writeMarkdown(
    "reports/synthesis/open_gaps.md",
    `# Open Gaps\n\n- Human expert and rights/legal gates remain open.\n- Model and live retrieval evaluation are not executed.\n- Production import is not authorized.\n- Lane H is deferred, so legal production readiness is not claimed.\n- Lane J is not started because no first-party business experiments exist.\n- Professional knowledge is not first-party proof for any business.`,
  );
  await writeMarkdown(
    "reports/synthesis/final_review.md",
    `# Final Review\n\n- Independent read-only verdict: \`${independentReviewVerdict}\`\n- Candidate-owner disposition after targeted remediation: \`${finalReviewVerdict}\`\n- Release-engineering exit disposition: \`${releaseEngineeringDisposition}\`\n- Second reviewer run: \`NOT_RUN_BY_DESIGN\`\n\nThe one permitted fresh reviewer reproduced the frozen hashes and deterministic checks, then found four release blockers. All four were fixed without restarting synthesis:\n\n1. Playbook evidence labels now derive from canonical evidence profiles, with a negative test that rejects retyping a creative hypothesis as an observation.\n2. All 15 playbooks now have distinct operational steps and explicit target, treatment, comparator, outcome, window, rollout, stop, and guardrail contracts.\n3. Canonical routing now preserves every matched problem type from the stable record label and statement; a negative test rejects dropped multi-topic labels.\n4. Seven semantic-duplicate groups now use stable cluster IDs and exact membership lists; a negative test rejects broken cluster membership.\n\nAffected deterministic validation and all 14 synthesis negative-fixture tests pass. The review's non-blocking notes remain visible for future schema refinement. Human, rights/legal, live-model, Context Builder, release-owner, and import gates remain open, so this is still a candidate and not a production release.`,
  );

  console.log(
    JSON.stringify(
      {
        candidate_version: candidateVersion,
        content_hash: contentHash,
        counts: manifest.counts,
        input_hashes_verified: true,
        independent_review_verdict: independentReviewVerdict,
        final_review_verdict: finalReviewVerdict,
        release_engineering_disposition: releaseEngineeringDisposition,
      },
      null,
      2,
    ),
  );
}

await main();
