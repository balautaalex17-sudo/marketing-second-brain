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
const validator = path.join(root, "scripts", "validate-lane-b.mjs");
const bundle = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-b");
const temporaryDirectories = [];

const copyBundle = async () => {
  const temporary = await mkdtemp(path.join(os.tmpdir(), "lane-b-validation-"));
  temporaryDirectories.push(temporary);
  await cp(bundle, temporary, { recursive: true });
  return temporary;
};

const runValidator = (target) =>
  run(process.execPath, [validator, target], { maxBuffer: 2 * 1024 * 1024 });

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
      .map((temporary) => rm(temporary, { recursive: true, force: true })),
  );
});

test("accepts the canonical Lane B candidate and its manifest", async () => {
  const result = await runValidator(bundle);
  assert.match(result.stdout, /Lane B validation passed/);
});

test("normalizes LF and CRLF before checking manifest hashes", async () => {
  const temporary = await copyBundle();
  for (const fileName of [
    "sources.jsonl",
    "source_notes.jsonl",
    "claims.jsonl",
    "evidence.jsonl",
    "relationships.jsonl",
    "counterevidence.jsonl",
    "evaluation_scenarios.jsonl",
    "retrieval_tests.jsonl",
  ]) {
    const file = path.join(temporary, fileName);
    const lf = (await readFile(file, "utf8")).replace(/\r\n?/g, "\n");
    await writeFile(file, lf.replace(/\n/g, "\r\n"), "utf8");
  }
  const result = await runValidator(temporary);
  assert.match(result.stdout, /Lane B validation passed/);
});

test("rejects duplicate IDs and broken references", async () => {
  const duplicate = await copyBundle();
  const sourceFile = path.join(duplicate, "sources.jsonl");
  const sourceText = await readFile(sourceFile, "utf8");
  await writeFile(sourceFile, `${sourceText.trimEnd()}\n${sourceText.split(/\r?\n/)[0]}\n`, "utf8");
  await expectFailure(runValidator(duplicate), "Duplicate Lane B ID");

  const brokenReference = await copyBundle();
  await mutateJsonlRecord(brokenReference, "claims.jsonl", 0, (claim) => {
    claim.supporting_evidence_ids = ["LB-EVD-MISSING"];
  });
  await expectFailure(runValidator(brokenReference), "invalid evidence reference LB-EVD-MISSING");
});

test("rejects confidence, effect-unit, rights, and approval violations", async () => {
  const confidence = await copyBundle();
  await mutateJsonlRecord(confidence, "claims.jsonl", 0, (claim) => {
    claim.confidence = 0.99;
  });
  await expectFailure(runValidator(confidence), "exceeds its valid confidence ceiling");

  const unit = await copyBundle();
  await mutateJsonlRecord(unit, "evidence.jsonl", 11, (evidence) => {
    evidence.effect_size.unit = "incompatible_unit";
  });
  await expectFailure(runValidator(unit), "effect-size or unit mismatch with its claim");

  const rights = await copyBundle();
  await mutateJsonlRecord(rights, "sources.jsonl", 0, (source) => {
    source.permissions.store_full_text = true;
  });
  await expectFailure(runValidator(rights), "permissions exceed Lane B reference-only rights");

  const approval = await copyBundle();
  await mutateJsonlRecord(approval, "claims.jsonl", 0, (claim) => {
    claim.review_status = "APPROVED";
  });
  await expectFailure(runValidator(approval), "unsupported approval state");
});

test("requires direct claim-level counterevidence coverage", async () => {
  const temporary = await copyBundle();
  const file = path.join(temporary, "counterevidence.jsonl");
  const records = (await readFile(file, "utf8"))
    .trim()
    .split(/\r?\n/)
    .map((line) => JSON.parse(line))
    .filter((record) => record.counterevidence_id !== "LB-CTR-B4-007");
  await writeFile(file, `${records.map((record) => JSON.stringify(record)).join("\n")}\n`, "utf8");
  await expectFailure(
    runValidator(temporary),
    "High-impact claim LB-CLM-B4-002 lacks counterevidence coverage",
  );
});

test("rejects a stale or altered manifest", async () => {
  const temporary = await copyBundle();
  await mutateJsonlRecord(temporary, "claims.jsonl", 0, (claim) => {
    claim.confidence_rationale = `${claim.confidence_rationale} Altered after freeze.`;
  });
  await expectFailure(runValidator(temporary), "Lane B manifest mismatch for claims.jsonl");
});
