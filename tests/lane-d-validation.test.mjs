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
const validator = path.join(root, "scripts", "validate-lane-d.mjs");
const bundle = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-d");
const temporaryDirectories = [];

const copyBundle = async () => {
  const temporary = await mkdtemp(path.join(os.tmpdir(), "lane-d-validation-"));
  temporaryDirectories.push(temporary);
  await cp(bundle, temporary, { recursive: true });
  return temporary;
};

const runValidator = (target) =>
  run(process.execPath, [validator, target], { maxBuffer: 4 * 1024 * 1024 });
const expectFailure = async (promise, expectedMessage) =>
  assert.rejects(promise, (error) => {
    assert.match(error.stderr, new RegExp(expectedMessage));
    return true;
  });
const mutateJsonlRecord = async (target, fileName, index, mutate) => {
  const file = path.join(target, fileName);
  const records = (await readFile(file, "utf8"))
    .trim()
    .split(/\r?\n/)
    .map((line) => JSON.parse(line));
  mutate(records[index]);
  await writeFile(file, `${records.map((record) => JSON.stringify(record)).join("\n")}\n`, "utf8");
};

afterEach(async () =>
  Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  ),
);

test("accepts the canonical Lane D candidate and reproducible manifest", async () => {
  const result = await runValidator(bundle);
  assert.match(result.stdout, /Lane D validation passed/);
  assert.match(result.stdout, /"unsupported_fact_promotions":0/);
});

test("rejects duplicate IDs and broken practitioner-source linkage", async () => {
  const duplicate = await copyBundle();
  const sourceFile = path.join(duplicate, "sources.jsonl");
  const sourceText = await readFile(sourceFile, "utf8");
  await writeFile(sourceFile, `${sourceText.trimEnd()}\n${sourceText.split(/\r?\n/)[0]}\n`, "utf8");
  await expectFailure(runValidator(duplicate), "Duplicate Lane D ID");

  const linkage = await copyBundle();
  await mutateJsonlRecord(linkage, "practitioners.jsonl", 0, (record) => {
    record.source_ids = ["LD-SRC-999"];
  });
  await expectFailure(runValidator(linkage), "references missing source LD-SRC-999");
});

test("rejects rights expansion and missing copyright boundaries", async () => {
  const rights = await copyBundle();
  await mutateJsonlRecord(rights, "sources.jsonl", 0, (record) => {
    record.permissions.store_full_text = true;
  });
  await expectFailure(runValidator(rights), "permissions exceed reference-only rights");

  const copyright = await copyBundle();
  await mutateJsonlRecord(copyright, "source_notes.jsonl", 0, (record) => {
    record.copyright_boundary = "Stored.";
  });
  await expectFailure(runValidator(copyright), "lacks a clear copyright boundary");
});

test("rejects incomplete procedure stop conditions and failure modes", async () => {
  const stop = await copyBundle();
  await mutateJsonlRecord(stop, "procedures.jsonl", 0, (record) => {
    record.stop_conditions = [];
  });
  await expectFailure(runValidator(stop), "stop_conditions must contain at least 2");

  const failure = await copyBundle();
  await mutateJsonlRecord(failure, "procedures.jsonl", 0, (record) => {
    record.failure_modes = [];
  });
  await expectFailure(runValidator(failure), "failure_modes must contain at least 2");
});

test("rejects unsupported FACT promotion and invalid evidence status", async () => {
  const fact = await copyBundle();
  await mutateJsonlRecord(fact, "procedures.jsonl", 0, (record) => {
    record.memory_state = "FACT";
  });
  await expectFailure(runValidator(fact), "invalid memory state");

  const hierarchy = await copyBundle();
  await mutateJsonlRecord(hierarchy, "tacit_rules.jsonl", 0, (record) => {
    record.evidence_status = "FAMOUS_EXPERT_PROOF";
  });
  await expectFailure(runValidator(hierarchy), "invalid evidence status");
});

test("rejects malformed cross-lane links and broken knowledge references", async () => {
  const laneB = await copyBundle();
  await mutateJsonlRecord(laneB, "procedures.jsonl", 0, (record) => {
    record.possible_lane_b_support = ["LB-CLM-MISSING"];
  });
  await expectFailure(runValidator(laneB), "invalid Lane B reference LB-CLM-MISSING");

  const relationship = await copyBundle();
  await mutateJsonlRecord(relationship, "relationships.jsonl", 0, (record) => {
    record.to_id = "LD-PROC-MISSING";
  });
  await expectFailure(runValidator(relationship), "references a missing endpoint");
});

test("rejects malformed anti-patterns and executed held-out scenarios", async () => {
  const antiPattern = await copyBundle();
  await mutateJsonlRecord(antiPattern, "anti_patterns.jsonl", 0, (record) => {
    record.conditions = [];
  });
  await expectFailure(runValidator(antiPattern), "conditions must contain at least 1");

  const scenario = await copyBundle();
  await mutateJsonlRecord(scenario, "evaluation_scenarios.jsonl", 0, (record) => {
    record.execution_status = "PASSED";
  });
  await expectFailure(runValidator(scenario), "must remain held out and unexecuted");
});

test("rejects a stale manifest after canonical content changes", async () => {
  const temporary = await copyBundle();
  await mutateJsonlRecord(temporary, "anti_patterns.jsonl", 0, (record) => {
    record.better_operator_behavior = `${record.better_operator_behavior} Recheck the context.`;
  });
  await expectFailure(runValidator(temporary), "manifest mismatch for anti_patterns.jsonl");
});

test("rejects non-reciprocal procedure and tacit-rule attributions", async () => {
  const procedure = await copyBundle();
  await mutateJsonlRecord(procedure, "procedures.jsonl", 0, (record) => {
    record.practitioner_ids.push("LD-PRAC-008");
  });
  await expectFailure(
    runValidator(procedure),
    "Procedure LD-PROC-D1-001 practitioner LD-PRAC-008 has no linked source",
  );

  const rule = await copyBundle();
  await mutateJsonlRecord(rule, "tacit_rules.jsonl", 0, (record) => {
    record.source_ids.push("LD-SRC-021");
  });
  await expectFailure(
    runValidator(rule),
    "Tacit rule LD-RULE-001 source LD-SRC-021 is missing linked practitioner LD-PRAC-008",
  );
});

test("rejects multiple-experts status supported by only one practitioner group", async () => {
  const temporary = await copyBundle();
  await mutateJsonlRecord(temporary, "tacit_rules.jsonl", 0, (record) => {
    record.source_ids = ["LD-SRC-010"];
    record.practitioner_ids = ["LD-PRAC-004"];
  });
  await expectFailure(
    runValidator(temporary),
    "Tacit rule LD-RULE-001 multiple-experts status requires at least two practitioner groups",
  );
});
