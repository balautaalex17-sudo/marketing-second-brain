import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { validateBundle } from "../scripts/validate-marketing-core-v0.3-synthesis.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const canonical = path.join(root, "data", "marketing-core-v0.3-candidate");

async function fixture() {
  const directory = await mkdtemp(path.join(os.tmpdir(), "marketing-core-v03-"));
  await cp(canonical, directory, { recursive: true });
  return directory;
}

async function mutateJsonl(directory, file, predicate, mutate) {
  const target = path.join(directory, file);
  const rows = (await readFile(target, "utf8"))
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  const row = rows.find(predicate);
  assert.ok(row, `Fixture row not found in ${file}`);
  mutate(row);
  await writeFile(target, `${rows.map((item) => JSON.stringify(item)).join("\n")}\n`, "utf8");
}

test("accepts the canonical synthesis candidate", async () => {
  const result = await validateBundle(canonical);
  assert.deepEqual(result.errors, []);
  assert.equal(result.summary.evaluation_scenarios >= 80, true);
  assert.equal(result.summary.retrieval_tests, 36);
});

test("rejects broken canonical relationship references", async (context) => {
  const directory = await fixture();
  context.after(() => rm(directory, { recursive: true, force: true }));
  await mutateJsonl(
    directory,
    "cross_lane_relationships.jsonl",
    () => true,
    (row) => {
      row.to_node_id = "MC03-NODE-MISSING";
    },
  );
  const result = await validateBundle(directory, { checkManifest: false });
  assert.match(result.errors.join("\n"), /missing canonical node/);
});

test("rejects Lane I promotion to FACT", async (context) => {
  const directory = await fixture();
  context.after(() => rm(directory, { recursive: true, force: true }));
  await mutateJsonl(
    directory,
    "canonical_nodes.jsonl",
    (row) => row.original_records[0].lane === "I",
    (row) => {
      row.memory_state = "FACT";
    },
  );
  const result = await validateBundle(directory, { checkManifest: false });
  assert.match(result.errors.join("\n"), /Lane I to FACT/);
});

test("rejects Lane F prevalence promoted toward causality", async (context) => {
  const directory = await fixture();
  context.after(() => rm(directory, { recursive: true, force: true }));
  await mutateJsonl(
    directory,
    "canonical_nodes.jsonl",
    (row) => row.original_records[0].lane === "F",
    (row) => {
      row.evidence_profile.causal_strength = "CAUSAL";
    },
  );
  const result = await validateBundle(directory, { checkManifest: false });
  assert.match(result.errors.join("\n"), /creative prevalence/);
});

test("rejects Lane C case promotion to universal transfer", async (context) => {
  const directory = await fixture();
  context.after(() => rm(directory, { recursive: true, force: true }));
  await mutateJsonl(
    directory,
    "canonical_nodes.jsonl",
    (row) => row.original_records[0].lane === "C",
    (row) => {
      row.evidence_profile.transferability = "UNIVERSAL";
    },
  );
  const result = await validateBundle(directory, { checkManifest: false });
  assert.match(result.errors.join("\n"), /case beyond its context/);
});

test("rejects practitioner heuristic promotion to FACT", async (context) => {
  const directory = await fixture();
  context.after(() => rm(directory, { recursive: true, force: true }));
  await mutateJsonl(
    directory,
    "canonical_nodes.jsonl",
    (row) => row.knowledge_type === "TACIT_RULE",
    (row) => {
      row.memory_state = "FACT";
    },
  );
  const result = await validateBundle(directory, { checkManifest: false });
  assert.match(result.errors.join("\n"), /practitioner heuristic/);
});

test("rejects framework retyping as a scientific finding", async (context) => {
  const directory = await fixture();
  context.after(() => rm(directory, { recursive: true, force: true }));
  await mutateJsonl(
    directory,
    "canonical_nodes.jsonl",
    (row) => row.original_records[0].record_id.startsWith("LE-FRM"),
    (row) => {
      row.knowledge_type = "SCIENTIFIC_FINDING";
    },
  );
  const result = await validateBundle(directory, { checkManifest: false });
  assert.match(result.errors.join("\n"), /typed as FRAMEWORK/);
});

test("rejects an unhandled stale record", async (context) => {
  const directory = await fixture();
  context.after(() => rm(directory, { recursive: true, force: true }));
  await mutateJsonl(
    directory,
    "canonical_nodes.jsonl",
    () => true,
    (row) => {
      row.stale_status = "STALE";
      row.memory_state = "FACT";
    },
  );
  const result = await validateBundle(directory, { checkManifest: false });
  assert.match(result.errors.join("\n"), /stale but remains/);
});

test("rejects a broken playbook support reference", async (context) => {
  const directory = await fixture();
  context.after(() => rm(directory, { recursive: true, force: true }));
  await mutateJsonl(
    directory,
    "playbooks.jsonl",
    () => true,
    (row) => {
      row.supporting_record_ids.push("MISSING-SUPPORT-ID");
    },
  );
  const result = await validateBundle(directory, { checkManifest: false });
  assert.match(result.errors.join("\n"), /missing support/);
});

test("rejects playbook evidence retyping", async (context) => {
  const directory = await fixture();
  context.after(() => rm(directory, { recursive: true, force: true }));
  await mutateJsonl(
    directory,
    "playbooks.jsonl",
    (row) => row.steps.some((step) => step.evidence_type.includes("CREATIVE_HYPOTHESIS")),
    (row) => {
      const step = row.steps.find((item) => item.evidence_type.includes("CREATIVE_HYPOTHESIS"));
      step.evidence_type = ["CURRENT_CREATIVE_OBSERVATION"];
    },
  );
  const result = await validateBundle(directory, { checkManifest: false });
  assert.match(result.errors.join("\n"), /retypes supporting evidence/);
});

test("rejects loss of multi-problem routing labels", async (context) => {
  const directory = await fixture();
  context.after(() => rm(directory, { recursive: true, force: true }));
  await mutateJsonl(
    directory,
    "canonical_nodes.jsonl",
    (row) => row.problem_types.length > 1,
    (row) => {
      row.problem_types = [row.problem_types[0]];
    },
  );
  const result = await validateBundle(directory, { checkManifest: false });
  assert.match(result.errors.join("\n"), /problem_types do not reproduce/);
});

test("rejects a semantic duplicate without shared cluster membership", async (context) => {
  const directory = await fixture();
  context.after(() => rm(directory, { recursive: true, force: true }));
  await mutateJsonl(
    directory,
    "canonical_nodes.jsonl",
    (row) => row.semantic_cluster_id,
    (row) => {
      row.semantic_cluster_id = "MC03-SEM-BROKEN";
    },
  );
  const result = await validateBundle(directory, { checkManifest: false });
  assert.match(result.errors.join("\n"), /semantic cluster|stable cluster/);
});

test("rejects generic duplicated playbook actions", async (context) => {
  const directory = await fixture();
  context.after(() => rm(directory, { recursive: true, force: true }));
  await mutateJsonl(
    directory,
    "playbooks.jsonl",
    () => true,
    (row) => {
      row.steps[1].action = row.steps[0].action;
    },
  );
  const result = await validateBundle(directory, { checkManifest: false });
  assert.match(result.errors.join("\n"), /duplicated generic step actions/);
});

test("rejects manifest drift", async (context) => {
  const directory = await fixture();
  context.after(() => rm(directory, { recursive: true, force: true }));
  const manifestPath = path.join(directory, "manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  manifest.files.find((row) => row.file === "retrieval_policy.json").records = 2;
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  const result = await validateBundle(directory);
  assert.match(
    result.errors.join("\n"),
    /Manifest hash or count mismatch|aggregate content hash mismatch/,
  );
});
