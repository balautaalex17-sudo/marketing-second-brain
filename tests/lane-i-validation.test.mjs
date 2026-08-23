import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import { canonicalFiles } from "../scripts/validate-lane-i.mjs";

const run = promisify(execFile);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const validator = path.join(root, "scripts", "validate-lane-i.mjs");
const builder = path.join(root, "scripts", "build-lane-i-data.mjs");
const bundle = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-i");
const temporaryDirectories = [];

const makeTemporaryDirectory = async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "lane-i-validation-"));
  temporaryDirectories.push(directory);
  return directory;
};

const copyBundle = async () => {
  const directory = await makeTemporaryDirectory();
  await cp(bundle, directory, { recursive: true });
  return directory;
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

test("accepts the canonical Lane I candidate and manifest", async () => {
  const result = await runValidator(bundle);
  assert.match(result.stdout, /Lane I validation passed/);
});

test("rebuilds byte-identical canonical data and manifest", async () => {
  const generated = await makeTemporaryDirectory();
  await run(process.execPath, [builder, generated], { maxBuffer: 4 * 1024 * 1024 });
  for (const file of [...canonicalFiles, "manifest.json"]) {
    assert.equal(
      await readFile(path.join(generated, file), "utf8"),
      await readFile(path.join(bundle, file), "utf8"),
      `${file} differs after deterministic rebuild`,
    );
  }
});

test("rejects duplicate IDs and broken source references", async () => {
  const duplicate = await copyBundle();
  const sourceFile = path.join(duplicate, "sources.jsonl");
  const sourceText = await readFile(sourceFile, "utf8");
  await writeFile(sourceFile, `${sourceText.trimEnd()}\n${sourceText.split(/\r?\n/)[0]}\n`, "utf8");
  await expectFailure(runValidator(duplicate), "Duplicate Lane I ID");

  const broken = await copyBundle();
  await mutateJsonlRecord(broken, "candidate_claims.jsonl", 0, (record) => {
    record.source_ids = ["LI-SRC-MISSING"];
  });
  await expectFailure(runValidator(broken), "references missing source LI-SRC-MISSING");
});

test("rejects future publications and stale review dates", async () => {
  const future = await copyBundle();
  await mutateJsonlRecord(future, "sources.jsonl", 0, (record) => {
    record.published_at = "2027-01-01";
  });
  await expectFailure(runValidator(future), "publication date is after observed_at");

  const stale = await copyBundle();
  await mutateJsonlRecord(stale, "sources.jsonl", 0, (record) => {
    record.review_due_at = "2026-08-22T00:00:00.000+03:00";
  });
  await expectFailure(runValidator(stale), "is stale at observation");
});

test("rejects rights expansion", async () => {
  const temporary = await copyBundle();
  await mutateJsonlRecord(temporary, "sources.jsonl", 0, (record) => {
    record.permissions.store_full_article = true;
  });
  await expectFailure(runValidator(temporary), "permissions exceed reference-only rights");
});

test("rejects approved claims and disabled verification", async () => {
  const approved = await copyBundle();
  await mutateJsonlRecord(approved, "candidate_claims.jsonl", 0, (record) => {
    record.memory_state = "FACT";
  });
  await expectFailure(runValidator(approved), "unsupported or approved memory_state");

  const verification = await copyBundle();
  await mutateJsonlRecord(verification, "candidate_claims.jsonl", 0, (record) => {
    record.requires_verification = false;
  });
  await expectFailure(
    runValidator(verification),
    "must remain unapproved and require verification",
  );
});

test("rejects popularity-to-truth or causal inference", async () => {
  const temporary = await copyBundle();
  await mutateJsonlRecord(temporary, "candidate_claims.jsonl", 0, (record) => {
    record.statement = "Everyone repeats this tactic, so it works and increases conversion.";
  });
  await expectFailure(runValidator(temporary), "popularity-to-truth or causal inference");
});

test("rejects invalid escalation and contradiction references", async () => {
  const escalation = await copyBundle();
  await mutateJsonlRecord(escalation, "escalation_queue.jsonl", 0, (record) => {
    record.source_claim_ids = ["LI-CLM-MISSING"];
  });
  await expectFailure(runValidator(escalation), "references missing claim LI-CLM-MISSING");

  const contradiction = await copyBundle();
  await mutateJsonlRecord(contradiction, "contradictions.jsonl", 0, (record) => {
    record.claim_b = record.claim_a;
  });
  await expectFailure(runValidator(contradiction), "must reference two different claims");
});

test("rejects non-discussion claims routed into Lane F", async () => {
  const temporary = await copyBundle();
  await mutateJsonlRecord(temporary, "candidate_claims.jsonl", 0, (record) => {
    record.possible_target_lane = "ESCALATE_TO_F";
  });
  await expectFailure(runValidator(temporary), "targeting Lane F must be a DISCUSSION_SIGNAL");
});

test("rejects executed held-out scenarios and stale manifests", async () => {
  const scenario = await copyBundle();
  await mutateJsonlRecord(scenario, "evaluation_scenarios.jsonl", 0, (record) => {
    record.execution_status = "PASSED";
  });
  await expectFailure(runValidator(scenario), "must remain held out and unexecuted");

  const manifest = await copyBundle();
  await mutateJsonlRecord(manifest, "candidate_claims.jsonl", 0, (record) => {
    record.context = `${record.context} Altered after freeze.`;
  });
  await expectFailure(runValidator(manifest), "manifest mismatch for candidate_claims.jsonl");
});
