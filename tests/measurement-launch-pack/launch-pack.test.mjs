import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const packSchemaPath = path.join(
  projectRoot,
  "schemas/measurement/launch-pack/measurement-launch-pack.schema.json",
);
const casesSchemaPath = path.join(
  projectRoot,
  "schemas/measurement/launch-pack/quality-policy-cases.schema.json",
);
const packFixturePath = path.join(
  projectRoot,
  "fixtures/measurement/launch-pack/open-launch-pack.v1.json",
);
const casesFixturePath = path.join(
  projectRoot,
  "fixtures/measurement/launch-pack/quality-policy-cases.v1.json",
);

async function readJson(filePath) {
  return JSON.parse(await readFile(filePath, "utf8"));
}

function valueType(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (Number.isInteger(value)) return "integer";
  return typeof value;
}

function typeMatches(expected, value) {
  if (expected === "number") return typeof value === "number" && Number.isFinite(value);
  if (expected === "integer") return Number.isInteger(value);
  if (expected === "object") {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }
  return valueType(value) === expected;
}

function resolveLocalRef(rootSchema, reference) {
  assert.match(reference, /^#\//, `Only local JSON Schema references are supported: ${reference}`);
  return reference
    .slice(2)
    .split("/")
    .map((part) => part.replaceAll("~1", "/").replaceAll("~0", "~"))
    .reduce((current, part) => current?.[part], rootSchema);
}

function validateJsonSchema(schema, value, rootSchema = schema, location = "$") {
  if (schema.$ref) {
    const referenced = resolveLocalRef(rootSchema, schema.$ref);
    if (!referenced) return [`${location}: unresolved reference ${schema.$ref}`];
    return validateJsonSchema(referenced, value, rootSchema, location);
  }

  const errors = [];
  if (schema.const !== undefined && !isDeepStrictEqual(value, schema.const)) {
    errors.push(`${location}: expected const ${JSON.stringify(schema.const)}`);
  }
  if (schema.enum && !schema.enum.some((entry) => isDeepStrictEqual(entry, value))) {
    errors.push(`${location}: value is not in enum`);
  }

  if (schema.type) {
    const expectedTypes = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!expectedTypes.some((expected) => typeMatches(expected, value))) {
      errors.push(
        `${location}: expected type ${expectedTypes.join("|")}, received ${valueType(value)}`,
      );
      return errors;
    }
  }

  if (typeof value === "string") {
    if (schema.minLength !== undefined && value.length < schema.minLength) {
      errors.push(`${location}: string shorter than ${schema.minLength}`);
    }
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) {
      errors.push(`${location}: string does not match ${schema.pattern}`);
    }
  }

  if (typeof value === "number" && schema.minimum !== undefined && value < schema.minimum) {
    errors.push(`${location}: number is below ${schema.minimum}`);
  }

  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) {
      errors.push(`${location}: array has fewer than ${schema.minItems} items`);
    }
    if (schema.uniqueItems) {
      const duplicates = value.filter(
        (entry, index) =>
          value.findIndex((candidate) => isDeepStrictEqual(candidate, entry)) !== index,
      );
      if (duplicates.length > 0) errors.push(`${location}: array items are not unique`);
    }
    if (schema.items) {
      value.forEach((entry, index) => {
        errors.push(
          ...validateJsonSchema(schema.items, entry, rootSchema, `${location}[${index}]`),
        );
      });
    }
  }

  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    for (const key of schema.required ?? []) {
      if (!Object.hasOwn(value, key)) errors.push(`${location}: missing required property ${key}`);
    }
    for (const [key, childValue] of Object.entries(value)) {
      if (schema.properties?.[key]) {
        errors.push(
          ...validateJsonSchema(
            schema.properties[key],
            childValue,
            rootSchema,
            `${location}.${key}`,
          ),
        );
      } else if (schema.additionalProperties === false) {
        errors.push(`${location}: unexpected property ${key}`);
      }
    }
  }

  return errors;
}

function sorted(values) {
  return [...values].sort((left, right) => left.localeCompare(right));
}

function validatePackInvariants(pack) {
  const errors = [];
  const selectionFields = [
    "category",
    "businessName",
    "tenantId",
    "businessId",
    "primaryJob",
    "businessModel",
    "dataOwner",
    "reportingTimezone",
    "reportingCurrency",
  ];

  if (pack.launchSelection.status === "OPEN") {
    for (const field of selectionFields) {
      if (pack.launchSelection[field] !== null) {
        errors.push(`OPEN launch selection cannot assert ${field}`);
      }
    }
  }

  const approvalRoles = pack.humanApprovals.map((approval) => approval.role);
  if (new Set(approvalRoles).size !== approvalRoles.length) {
    errors.push("Human approval roles must be unique");
  }
  for (const approval of pack.humanApprovals) {
    const signatureFields = [approval.name, approval.approvalReference, approval.approvedAt];
    if (approval.status === "UNSIGNED" && signatureFields.some((value) => value !== null)) {
      errors.push(`${approval.role} is unsigned but contains signature data`);
    }
    if (approval.status === "SIGNED" && signatureFields.some((value) => value === null)) {
      errors.push(`${approval.role} is signed without complete signature data`);
    }
  }

  const metricKeys = pack.metricDefinitions.map((definition) => definition.metricKey);
  if (new Set(metricKeys).size !== metricKeys.length) {
    errors.push("Metric keys must be unique within a definition set");
  }
  for (const definition of pack.metricDefinitions) {
    const missingOpenParameters = definition.requiredParameters.filter(
      (parameter) => !definition.openParameters.includes(parameter),
    );
    if (definition.approvalStatus === "DRAFT" && missingOpenParameters.length > 0) {
      errors.push(`${definition.metricKey} hides unresolved required parameters`);
    }
    if (
      definition.approvalStatus === "APPROVED" &&
      (definition.openParameters.length > 0 ||
        definition.approvedBy === null ||
        definition.effectiveAt === null)
    ) {
      errors.push(
        `${definition.metricKey} cannot be approved with open parameters or missing authority`,
      );
    }
  }

  for (const threshold of pack.minimumSample.thresholds) {
    if (threshold.status === "OPEN" && threshold.value !== null) {
      errors.push(`${threshold.decisionUse} cannot assert an unsigned numeric threshold`);
    }
    if (
      threshold.status === "APPROVED" &&
      (threshold.value === null || threshold.methodEvidence === null)
    ) {
      errors.push(`${threshold.decisionUse} approved threshold lacks value or method evidence`);
    }
  }

  const ruleIds = pack.qualityPolicy.rules.map((rule) => rule.ruleId);
  if (new Set(ruleIds).size !== ruleIds.length) errors.push("Quality rule IDs must be unique");

  if (pack.status === "APPROVED") {
    if (pack.launchSelection.status !== "SELECTED") errors.push("Approved pack needs a selection");
    if (pack.humanApprovals.some((approval) => approval.status !== "SIGNED")) {
      errors.push("Approved pack needs all human signatures");
    }
    if (pack.metricDefinitions.some((definition) => definition.approvalStatus !== "APPROVED")) {
      errors.push("Approved pack needs approved metric definitions");
    }
    if (
      pack.reportingWindow.approvalStatus !== "APPROVED" ||
      pack.minimumSample.approvalStatus !== "APPROVED" ||
      pack.qualityPolicy.approvalStatus !== "APPROVED"
    ) {
      errors.push("Approved pack needs approved window, sample, and quality policy");
    }
  }

  return errors;
}

const requiredMetricKeys = [
  "qualified_customer",
  "activation_rate",
  "purchase_conversion",
  "retention_rate",
  "revenue",
  "refund",
  "included_costs",
  "contribution_margin",
];

const requiredPolicyBlocks = {
  MISSING_INCLUDED_COSTS: ["CONTRIBUTION_MARGIN_ANALYSIS", "UNIT_ECONOMICS", "CUSTOMER_LTV"],
  IDENTITY_UNAVAILABLE: ["RETENTION_RATE", "CUSTOMER_LTV", "COHORT_COMPARISON"],
  INCOMPLETE_OBSERVATION_WINDOW: ["RETENTION_RATE", "COHORT_COMPARISON"],
  DEFINITION_DRIFT: ["PERIOD_COMPARISON", "EXPERIMENT_ANALYSIS"],
  DUPLICATE_RISK: ["PURCHASE_CONVERSION", "REVENUE_ANALYSIS"],
  BROKEN_TRACKING: ["ACTIVATION_RATE", "RETENTION_RATE", "GROWTH_DIAGNOSIS"],
};

test("machine-readable fixtures validate against their JSON Schemas", async () => {
  const [packSchema, casesSchema, pack, cases] = await Promise.all([
    readJson(packSchemaPath),
    readJson(casesSchemaPath),
    readJson(packFixturePath),
    readJson(casesFixturePath),
  ]);

  assert.equal(packSchema.$schema, "https://json-schema.org/draft/2020-12/schema");
  assert.equal(casesSchema.$schema, "https://json-schema.org/draft/2020-12/schema");
  assert.deepEqual(validateJsonSchema(packSchema, pack), []);
  assert.deepEqual(validateJsonSchema(casesSchema, cases), []);
});

test("the fixture truthfully leaves the launch choice and human approval open", async () => {
  const pack = await readJson(packFixturePath);

  assert.equal(pack.status, "DRAFT_OPEN_DECISIONS");
  assert.equal(pack.launchSelection.status, "OPEN");
  assert.equal(pack.launchSelection.candidateListStatus, "PRIORITY_LIST_NOT_SELECTION");
  assert.equal(pack.launchSelection.nexasWorkStatus, "HYPOTHESIS_NOT_SELECTION");
  assert.equal(pack.releaseGate, "BLOCKED_PENDING_SELECTION");
  assert.ok(pack.humanApprovals.every((approval) => approval.status === "UNSIGNED"));
  assert.deepEqual(validatePackInvariants(pack), []);
});

test("all required definitions are versioned without fabricated parameters or sample values", async () => {
  const pack = await readJson(packFixturePath);

  assert.deepEqual(
    sorted(pack.metricDefinitions.map((definition) => definition.metricKey)),
    sorted(requiredMetricKeys),
  );
  assert.ok(
    pack.metricDefinitions.every(
      (definition) =>
        definition.definitionVersion === pack.definitionSetVersion &&
        definition.approvalStatus === "DRAFT" &&
        definition.approvedBy === null &&
        definition.effectiveAt === null &&
        definition.openParameters.length === definition.requiredParameters.length,
    ),
  );

  const definitions = Object.fromEntries(
    pack.metricDefinitions.map((definition) => [definition.metricKey, definition]),
  );
  assert.match(definitions.purchase_conversion.semanticDefinition, /does not prove revenue/i);
  assert.match(definitions.retention_rate.formula, /mature_eligible_cohort_entities/);
  assert.match(definitions.refund.semanticDefinition, /linked to an earlier revenue or payment/i);
  assert.match(definitions.contribution_margin.formula, /revenue.*refunds.*included_costs/i);
  assert.equal(definitions.refund.m0Kind, null);
  assert.equal(definitions.refund.mappingStatus, "DERIVED_FROM_REFUND_FINANCIAL_ENTRIES");

  assert.equal(pack.reportingWindow.approvalStatus, "DRAFT");
  assert.ok(
    [
      pack.reportingWindow.timezone,
      pack.reportingWindow.windowStartInclusive,
      pack.reportingWindow.windowEndExclusive,
      pack.reportingWindow.sourceCutoff,
      pack.reportingWindow.lateArrivalGrace,
    ].every((value) => value === null),
  );
  assert.ok(
    pack.minimumSample.thresholds.every(
      (threshold) =>
        threshold.status === "OPEN" &&
        threshold.value === null &&
        threshold.methodEvidence === null,
    ),
  );
});

test("quality cases match the policy and enforce every required affected-use block", async () => {
  const [pack, casesFixture] = await Promise.all([
    readJson(packFixturePath),
    readJson(casesFixturePath),
  ]);
  const rules = new Map(pack.qualityPolicy.rules.map((rule) => [rule.ruleId, rule]));

  for (const qualityCase of casesFixture.cases) {
    const rule = rules.get(qualityCase.ruleId);
    assert.ok(rule, `Missing policy rule ${qualityCase.ruleId}`);
    assert.deepEqual(sorted(qualityCase.expectedBlockedUses), sorted(rule.blockedUses));
    assert.deepEqual(sorted(qualityCase.expectedPreservedUses), sorted(rule.preservedUses));
  }

  for (const [ruleId, blockedUses] of Object.entries(requiredPolicyBlocks)) {
    const rule = rules.get(ruleId);
    assert.ok(rule, `Missing required rule ${ruleId}`);
    for (const use of blockedUses) {
      assert.ok(rule.blockedUses.includes(use), `${ruleId} must block ${use}`);
    }
  }

  assert.ok(rules.get("MISSING_INCLUDED_COSTS").preservedUses.includes("REVENUE_ANALYSIS"));
  assert.ok(rules.get("IDENTITY_UNAVAILABLE").preservedUses.includes("REVENUE_ANALYSIS"));
  assert.ok(rules.get("BROKEN_TRACKING").preservedUses.includes("REVENUE_ANALYSIS"));
  assert.ok(rules.get("HUMAN_APPROVAL_MISSING").blockedUses.includes("SCALE_OR_STOP_ACTION"));
});

test("invariants reject guessed selections, invented thresholds, and unsigned approvals", async () => {
  const pack = await readJson(packFixturePath);

  const guessedSelection = structuredClone(pack);
  guessedSelection.launchSelection.category = "SaaS and web applications";
  assert.ok(validatePackInvariants(guessedSelection).some((error) => error.includes("category")));

  const inventedThreshold = structuredClone(pack);
  inventedThreshold.minimumSample.thresholds[0].value = 100;
  assert.ok(
    validatePackInvariants(inventedThreshold).some((error) => error.includes("unsigned numeric")),
  );

  const fakeSignature = structuredClone(pack);
  fakeSignature.humanApprovals[0].status = "SIGNED";
  assert.ok(
    validatePackInvariants(fakeSignature).some((error) => error.includes("signature data")),
  );

  const fakeMetricApproval = structuredClone(pack);
  fakeMetricApproval.metricDefinitions[0].approvalStatus = "APPROVED";
  assert.ok(
    validatePackInvariants(fakeMetricApproval).some((error) =>
      error.includes("cannot be approved"),
    ),
  );
});

test("launch-pack Markdown links resolve locally", async () => {
  const docsDirectory = path.join(projectRoot, "docs/measurement/launch-pack");
  const documentNames = [
    "README.md",
    "FIRST_LAUNCH_DECISION_FORM.md",
    "METRIC_DEFINITIONS.md",
    "QUALITY_POLICY.md",
  ];
  const markdownLink = /!?(?:\[[^\]]*\])\(([^\s)]+)(?:\s+[^)]*)?\)/g;

  for (const documentName of documentNames) {
    const documentPath = path.join(docsDirectory, documentName);
    const content = await readFile(documentPath, "utf8");
    for (const match of content.matchAll(markdownLink)) {
      const rawTarget = match[1];
      if (/^(?:#|https?:|mailto:|tel:|data:)/.test(rawTarget)) continue;
      const target = decodeURIComponent(rawTarget.split("#", 1)[0]);
      await access(path.resolve(path.dirname(documentPath), target));
    }
  }
});
