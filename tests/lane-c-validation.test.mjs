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
const validator = path.join(root, "scripts", "validate-lane-c.mjs");
const bundle = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-c");
const temporaryDirectories = [];

const copyBundle = async () => {
  const temporary = await mkdtemp(path.join(os.tmpdir(), "lane-c-validation-"));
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

const readJsonl = async (target, fileName) =>
  (await readFile(path.join(target, fileName), "utf8"))
    .trim()
    .split(/\r?\n/)
    .map((line) => JSON.parse(line));

const writeJsonl = async (target, fileName, records) =>
  writeFile(
    path.join(target, fileName),
    `${records.map((record) => JSON.stringify(record)).join("\n")}\n`,
    "utf8",
  );

const mutateRecord = async (target, fileName, index, mutate) => {
  const records = await readJsonl(target, fileName);
  mutate(records[index]);
  await writeJsonl(target, fileName, records);
};

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((temporary) => rm(temporary, { recursive: true, force: true })),
  );
});

test("accepts the canonical Lane C candidate and reproducible manifest", async () => {
  const result = await runValidator(bundle);
  assert.match(result.stdout, /Lane C validation passed: 16 cases/);
});

test("normalizes CRLF before checking frozen hashes", async () => {
  const temporary = await copyBundle();
  for (const fileName of [
    "sources.jsonl",
    "cases.jsonl",
    "observations.jsonl",
    "transferability.jsonl",
    "evaluation_scenarios.jsonl",
    "retrieval_tests.jsonl",
  ]) {
    const file = path.join(temporary, fileName);
    const lf = (await readFile(file, "utf8")).replace(/\r\n?/g, "\n");
    await writeFile(file, lf.replace(/\n/g, "\r\n"), "utf8");
  }
  const result = await runValidator(temporary);
  assert.match(result.stdout, /Lane C validation passed/);
});

test("rejects duplicate IDs, broken source references, and missing locators", async () => {
  const duplicate = await copyBundle();
  const sources = await readJsonl(duplicate, "sources.jsonl");
  sources.push(structuredClone(sources[0]));
  await writeJsonl(duplicate, "sources.jsonl", sources);
  await expectFailure(runValidator(duplicate), "Duplicate Lane C ID LC-SRC-001");

  const brokenReference = await copyBundle();
  await mutateRecord(brokenReference, "cases.jsonl", 0, (item) => {
    item.source_ids = ["LC-SRC-MISSING"];
  });
  await expectFailure(
    runValidator(brokenReference),
    "Case LC-CASE-001 has invalid source reference LC-SRC-MISSING",
  );

  const missingLocator = await copyBundle();
  await mutateRecord(missingLocator, "cases.jsonl", 0, (item) => {
    item.exact_locators[0].locator = "";
  });
  await expectFailure(runValidator(missingLocator), "Case LC-CASE-001 lacks valid exact locators");
});

test("requires limitations, complete counter-analysis, transferability, and reference-only rights", async () => {
  const limitations = await copyBundle();
  await mutateRecord(limitations, "cases.jsonl", 0, (item) => {
    item.limitations = [];
  });
  await expectFailure(runValidator(limitations), "Case LC-CASE-001 lacks required limitations");

  const counterAnalysis = await copyBundle();
  await mutateRecord(counterAnalysis, "cases.jsonl", 0, (item) => {
    delete item.counter_analysis.pricing_change;
  });
  await expectFailure(
    runValidator(counterAnalysis),
    "Case LC-CASE-001 lacks counter-analysis field pricing_change",
  );

  const transferability = await copyBundle();
  await mutateRecord(transferability, "cases.jsonl", 0, (item) => {
    item.transferability.not_transferable_to = [];
  });
  await expectFailure(
    runValidator(transferability),
    "Case LC-CASE-001 transferability not_transferable_to must be non-empty",
  );

  const rights = await copyBundle();
  await mutateRecord(rights, "sources.jsonl", 0, (item) => {
    item.permissions.store_embeddings = true;
  });
  await expectFailure(
    runValidator(rights),
    "Source LC-SRC-001 permissions exceed Lane C reference-only rights",
  );
});

test("rejects unsupported causal wording, outcome mixing, and unsourced reported numbers", async () => {
  const causalWording = await copyBundle();
  await mutateRecord(causalWording, "observations.jsonl", 16, (item) => {
    item.statement = "The SMS campaign caused incremental profit growth.";
  });
  await expectFailure(
    runValidator(causalWording),
    "Observation LC-OBS-017 uses unsupported causal wording for WEAK attribution",
  );

  const outcomeMixing = await copyBundle();
  await mutateRecord(outcomeMixing, "cases.jsonl", 0, (item) => {
    item.business_outcomes[0].outcome_type = "MEDIA";
  });
  await expectFailure(
    runValidator(outcomeMixing),
    "Case LC-CASE-001 has invalid outcome classification in business_outcomes",
  );

  const unsourcedNumber = await copyBundle();
  await mutateRecord(unsourcedNumber, "cases.jsonl", 0, (item) => {
    item.business_outcomes[0].source_id = "NOT_REPORTED";
  });
  await expectFailure(
    runValidator(unsourcedNumber),
    "outcome LC-OUT-001-A has invalid source reference NOT_REPORTED",
  );
});

test("enforces one-to-three observations per case and rejects stale manifests", async () => {
  const missingObservations = await copyBundle();
  const observations = (await readJsonl(missingObservations, "observations.jsonl")).filter(
    (item) => item.case_id !== "LC-CASE-009",
  );
  await writeJsonl(missingObservations, "observations.jsonl", observations);
  await expectFailure(
    runValidator(missingObservations),
    "Case LC-CASE-009 must have 1-3 observations; found 0",
  );

  const staleManifest = await copyBundle();
  await mutateRecord(staleManifest, "observations.jsonl", 0, (item) => {
    item.statement = `${item.statement} Changed after freeze.`;
  });
  await expectFailure(
    runValidator(staleManifest),
    "Lane C manifest mismatch for observations.jsonl",
  );
});
