import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const validator = path.join(root, "scripts", "validate-lane-e.mjs");
const bundle = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-e");
const temporaryDirectories = [];

const copyBundle = async () => {
  const temporary = await mkdtemp(path.join(os.tmpdir(), "lane-e-validation-"));
  temporaryDirectories.push(temporary);
  await cp(bundle, temporary, { recursive: true });
  return temporary;
};

const runValidator = (target) =>
  run(process.execPath, [validator, target], { maxBuffer: 4 * 1024 * 1024 });

const expectFailure = async (promise, expectedMessage) => {
  await assert.rejects(promise, (error) => {
    assert.match(error.stderr, new RegExp(expectedMessage));
    return true;
  });
};

const mutateJsonlRecord = async (target, fileName, index, mutate) => {
  const file = path.join(target, fileName);
  const records = (await readFile(file, "utf8"))
    .trim()
    .split(/\r?\n/)
    .map((line) => JSON.parse(line));
  mutate(records[index]);
  await writeFile(file, `${records.map((record) => JSON.stringify(record)).join("\n")}\n`, "utf8");
};

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

test("accepts the canonical Lane E candidate and reproducible manifest", async () => {
  const result = await runValidator(bundle);
  assert.match(result.stdout, /Lane E validation passed/);
  assert.match(result.stdout, /"unsupported_fact_promotions":0/);
});

test("rejects duplicate IDs and invalid source references", async () => {
  const duplicate = await copyBundle();
  const sourceFile = path.join(duplicate, "sources.jsonl");
  const sourceText = await readFile(sourceFile, "utf8");
  await writeFile(sourceFile, `${sourceText.trimEnd()}\n${sourceText.split(/\r?\n/)[0]}\n`, "utf8");
  await expectFailure(runValidator(duplicate), "Duplicate Lane E ID");

  const missingSource = await copyBundle();
  await mutateJsonlRecord(missingSource, "frameworks.jsonl", 0, (framework) => {
    framework.source_ids = ["LE-SRC-MISSING"];
  });
  await expectFailure(runValidator(missingSource), "references missing source LE-SRC-MISSING");
});

test("rejects rights expansion and invalid framework types", async () => {
  const rights = await copyBundle();
  await mutateJsonlRecord(rights, "sources.jsonl", 0, (source) => {
    source.permissions.store_full_text = true;
  });
  await expectFailure(runValidator(rights), "permissions exceed reference-only rights");

  const invalidType = await copyBundle();
  await mutateJsonlRecord(invalidType, "frameworks.jsonl", 0, (framework) => {
    framework.framework_type = "BESTSELLER_TRUTH";
  });
  await expectFailure(runValidator(invalidType), "invalid framework_type");
});

test("rejects frameworks without assumptions, boundaries, or do-not-use conditions", async () => {
  const assumptions = await copyBundle();
  await mutateJsonlRecord(assumptions, "frameworks.jsonl", 0, (framework) => {
    framework.assumptions = [];
  });
  await expectFailure(runValidator(assumptions), "assumptions must contain");

  const boundaries = await copyBundle();
  await mutateJsonlRecord(boundaries, "frameworks.jsonl", 0, (framework) => {
    framework.boundary_conditions = [];
  });
  await expectFailure(runValidator(boundaries), "boundary_conditions must contain");

  const doNotUse = await copyBundle();
  await mutateJsonlRecord(doNotUse, "frameworks.jsonl", 0, (framework) => {
    framework.do_not_use_when = [];
  });
  await expectFailure(runValidator(doNotUse), "do_not_use_when must contain");
});

test("rejects unsupported FACT promotion and invalid Lane B support status", async () => {
  const fact = await copyBundle();
  await mutateJsonlRecord(fact, "claims.jsonl", 0, (claim) => {
    claim.claim_classification = "FACT";
    delete claim.fact_basis;
  });
  await expectFailure(runValidator(fact), "unsupported FACT promotion");

  const supportStatus = await copyBundle();
  await mutateJsonlRecord(supportStatus, "claims.jsonl", 0, (claim) => {
    claim.scientific_support_status = "PROVEN_BY_AUTHOR";
  });
  await expectFailure(runValidator(supportStatus), "invalid scientific_support_status");

  const laneB = await copyBundle();
  await mutateJsonlRecord(laneB, "claims.jsonl", 0, (claim) => {
    claim.possible_lane_b_support = ["LB-CLM-MISSING"];
  });
  await expectFailure(runValidator(laneB), "invalid Lane B reference LB-CLM-MISSING");
});

test("rejects broken procedure, relationship, and held-out scenario references", async () => {
  const procedure = await copyBundle();
  await mutateJsonlRecord(procedure, "procedural_models.jsonl", 0, (record) => {
    record.framework_sources = ["LE-FRM-MISSING"];
  });
  await expectFailure(runValidator(procedure), "references missing framework LE-FRM-MISSING");

  const relationship = await copyBundle();
  await mutateJsonlRecord(relationship, "relationships.jsonl", 0, (record) => {
    record.to_framework_id = "LE-FRM-MISSING";
  });
  await expectFailure(runValidator(relationship), "references a missing framework");

  const scenario = await copyBundle();
  await mutateJsonlRecord(scenario, "evaluation_scenarios.jsonl", 0, (record) => {
    record.execution_status = "PASSED";
  });
  await expectFailure(runValidator(scenario), "must remain held out and unexecuted");
});

test("rejects a stale manifest after canonical content changes", async () => {
  const temporary = await copyBundle();
  await mutateJsonlRecord(temporary, "anti_patterns.jsonl", 0, (record) => {
    record.better_behavior = `${record.better_behavior} Re-review the context.`;
  });
  await expectFailure(runValidator(temporary), "manifest mismatch for anti_patterns.jsonl");
});
