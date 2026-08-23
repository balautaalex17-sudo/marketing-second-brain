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
const validator = path.join(root, "scripts", "validate-lane-g.mjs");
const bundle = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-g");
const temporaryDirectories = [];

const copyBundle = async () => {
  const temporary = await mkdtemp(path.join(os.tmpdir(), "lane-g-validation-"));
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

test("accepts the canonical Lane G candidate and manifest", async () => {
  const result = await runValidator(bundle);
  assert.match(result.stdout, /Lane G validation passed/);
});

test("rejects duplicate IDs and broken evidence references", async () => {
  const duplicate = await copyBundle();
  const file = path.join(duplicate, "sources.jsonl");
  const text = await readFile(file, "utf8");
  await writeFile(file, `${text.trimEnd()}\n${text.split(/\r?\n/)[0]}\n`, "utf8");
  await expectFailure(runValidator(duplicate), "Duplicate Lane G ID");

  const broken = await copyBundle();
  await mutateJsonlRecord(broken, "claims.jsonl", 0, (claim) => {
    claim.evidence_ids = ["LG-EVD-MISSING"];
  });
  await expectFailure(runValidator(broken), "invalid evidence reference LG-EVD-MISSING");

  const crossLane = await copyBundle();
  await mutateJsonlRecord(crossLane, "claims.jsonl", 0, (claim) => {
    claim.possible_lane_b_support = ["LB-CLM-MISSING"];
  });
  await expectFailure(runValidator(crossLane), "invalid Lane B reference LB-CLM-MISSING");
});

test("rejects missing rights and exact locators", async () => {
  const rights = await copyBundle();
  await mutateJsonlRecord(rights, "sources.jsonl", 0, (source) => {
    source.permissions.store_full_text = true;
  });
  await expectFailure(runValidator(rights), "permissions exceed reference-only rights");

  const locator = await copyBundle();
  await mutateJsonlRecord(locator, "evidence.jsonl", 0, (evidence) => {
    evidence.exact_locator = "";
  });
  await expectFailure(runValidator(locator), "lacks required field exact_locator");
});

test("rejects invalid memory state and unsupported causal wording", async () => {
  const memory = await copyBundle();
  await mutateJsonlRecord(memory, "claims.jsonl", 0, (claim) => {
    claim.memory_state = "BEST_PRACTICE";
  });
  await expectFailure(runValidator(memory), "invalid memory_state");

  const causality = await copyBundle();
  await mutateJsonlRecord(causality, "claims.jsonl", 0, (claim) => {
    claim.statement = "This heuristic always increases conversion.";
    claim.causal_strength = "NON_CAUSAL_PROCEDURAL";
  });
  await expectFailure(runValidator(causality), "unsupported causal wording");
});

test("rejects evidence-to-claim and source-version mismatches", async () => {
  const reciprocal = await copyBundle();
  await mutateJsonlRecord(reciprocal, "evidence.jsonl", 0, (evidence) => {
    evidence.claim_id = "LG-CLM-G0-002";
  });
  await expectFailure(runValidator(reciprocal), "not reciprocally linked");

  const version = await copyBundle();
  await mutateJsonlRecord(version, "evidence.jsonl", 0, (evidence) => {
    evidence.source_version_id = "wrong-version";
  });
  await expectFailure(runValidator(version), "source-version mismatch");
});

test("rejects incomplete research methods and weak diagnostic structure", async () => {
  const method = await copyBundle();
  await mutateJsonlRecord(method, "research_methods.jsonl", 0, (record) => {
    record.weak_for = [];
  });
  await expectFailure(runValidator(method), "weak_for must contain");

  const diagnostic = await copyBundle();
  await mutateJsonlRecord(diagnostic, "diagnostic_patterns.jsonl", 0, (record) => {
    record.possible_causes = ["Only one cause"];
  });
  await expectFailure(runValidator(diagnostic), "possible_causes must contain at least 2");
});

test("rejects malformed anti-patterns and executed held-out scenarios", async () => {
  const antiPattern = await copyBundle();
  await mutateJsonlRecord(antiPattern, "anti_patterns.jsonl", 0, (record) => {
    record.boundary_conditions = [];
  });
  await expectFailure(runValidator(antiPattern), "boundary_conditions must contain");

  const scenario = await copyBundle();
  await mutateJsonlRecord(scenario, "evaluation_scenarios.jsonl", 0, (record) => {
    record.execution_status = "PASSED";
  });
  await expectFailure(runValidator(scenario), "must remain held out and unexecuted");
});

test("rejects a stale manifest after canonical data changes", async () => {
  const temporary = await copyBundle();
  await mutateJsonlRecord(temporary, "claims.jsonl", 0, (claim) => {
    claim.context = { ...claim.context, altered_after_freeze: true };
  });
  await expectFailure(runValidator(temporary), "manifest mismatch for claims.jsonl");
});
