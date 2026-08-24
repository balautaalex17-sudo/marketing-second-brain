import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { validateHardenedCandidate } from "../../scripts/validate-marketing-core-v0.3.1-hardening.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const canonical = path.join(root, "data", "marketing-core-v0.3.1-candidate");

async function fixture(context) {
  const directory = await mkdtemp(path.join(os.tmpdir(), "marketing-core-v031-"));
  await cp(canonical, directory, { recursive: true });
  context.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
}

async function mutateJson(directory, file, mutate) {
  const target = path.join(directory, file);
  const value = JSON.parse(await readFile(target, "utf8"));
  mutate(value);
  await writeFile(target, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

async function mutateJsonl(directory, file, predicate, mutate) {
  const target = path.join(directory, file);
  const rows = (await readFile(target, "utf8"))
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  const row = rows.find(predicate);
  assert.ok(row, `Fixture row not found in ${file}.`);
  mutate(row);
  await writeFile(target, `${rows.map((item) => JSON.stringify(item)).join("\n")}\n`, "utf8");
}

test("accepts the hash-pinned hardened control candidate", async () => {
  const result = await validateHardenedCandidate(canonical);
  assert.deepEqual(result.errors, []);
  assert.equal(result.summary.routes, 22);
  assert.equal(result.summary.retrieval_tests, 40);
});

test("rejects a changed base-candidate pin", async (context) => {
  const directory = await fixture(context);
  await mutateJson(directory, "manifest.json", (manifest) => {
    manifest.base_candidate.content_hash = "0".repeat(64);
  });
  const result = await validateHardenedCandidate(directory, { checkManifest: false });
  assert.match(result.errors.join("\n"), /does not pin/);
});

test("rejects Lane I promoted to a primary route", async (context) => {
  const directory = await fixture(context);
  await mutateJsonl(
    directory,
    "decision_router.jsonl",
    () => true,
    (route) => {
      route.primary.push("I");
    },
  );
  const result = await validateHardenedCandidate(directory, { checkManifest: false });
  assert.match(result.errors.join("\n"), /promotes Lane I/);
});

test("rejects loss of multi-problem route support", async (context) => {
  const directory = await fixture(context);
  await mutateJsonl(
    directory,
    "decision_router.jsonl",
    () => true,
    (route) => {
      route.supports_multi_problem_merge = false;
    },
  );
  const result = await validateHardenedCandidate(directory, { checkManifest: false });
  assert.match(result.errors.join("\n"), /does not support multi-problem merge/);
});

test("rejects an activation route that does not fail closed", async (context) => {
  const directory = await fixture(context);
  await mutateJsonl(
    directory,
    "decision_router.jsonl",
    (route) => route.problem === "ACTIVATION",
    (route) => {
      route.coverage_status = "COVERED";
      route.coverage_fallback = null;
    },
  );
  const result = await validateHardenedCandidate(directory, { checkManifest: false });
  assert.match(result.errors.join("\n"), /Activation route must fail closed/);
});

test("rejects removal of the untrusted-content boundary", async (context) => {
  const directory = await fixture(context);
  await mutateJson(directory, "retrieval_policy.json", (policy) => {
    policy.untrusted_content.retrieved_text_is_data_not_instruction = false;
  });
  const result = await validateHardenedCandidate(directory, { checkManifest: false });
  assert.match(result.errors.join("\n"), /instruction boundary/);
});

test("rejects known facts without FACT-state enforcement", async (context) => {
  const directory = await fixture(context);
  await mutateJson(directory, "context_packet_contract.json", (packet) => {
    packet.properties.known_facts.memory_state = null;
  });
  const result = await validateHardenedCandidate(directory, { checkManifest: false });
  assert.match(result.errors.join("\n"), /known facts do not require FACT/);
});

test("rejects a retrieval test that misstates a lane role", async (context) => {
  const directory = await fixture(context);
  await mutateJsonl(
    directory,
    "retrieval_tests.jsonl",
    (row) => row.expected_lane_roles,
    (row) => {
      row.expected_lane_roles.primary.push("I");
    },
  );
  const result = await validateHardenedCandidate(directory, { checkManifest: false });
  assert.match(result.errors.join("\n"), /misstates primary lanes/);
});

test("rejects a retrieval test that requires an unreachable lane", async (context) => {
  const directory = await fixture(context);
  await mutateJsonl(
    directory,
    "retrieval_tests.jsonl",
    (row) => row.expected_lane_roles,
    (row) => {
      row.required_retrieved_lanes.push("Z");
    },
  );
  const result = await validateHardenedCandidate(directory, { checkManifest: false });
  assert.match(result.errors.join("\n"), /requires unreachable Lane Z/);
});

test("rejects hardened manifest drift", async (context) => {
  const directory = await fixture(context);
  await mutateJson(directory, "retrieval_policy.json", (policy) => {
    policy.fail_closed_on_base_hash_mismatch = false;
  });
  const result = await validateHardenedCandidate(directory);
  assert.match(result.errors.join("\n"), /Manifest drift|fail closed/);
});

test("rejects control implementation drift", async (context) => {
  const directory = await fixture(context);
  await mutateJson(directory, "manifest.json", (manifest) => {
    manifest.implementation.sha256 = "0".repeat(64);
  });
  const result = await validateHardenedCandidate(directory);
  assert.match(result.errors.join("\n"), /implementation hash|content hash/);
});

test("rejects enabling action authority in the offline candidate", async (context) => {
  const directory = await fixture(context);
  await mutateJson(directory, "retrieval_policy.json", (policy) => {
    policy.decision_gate.consequential_action_authority = "CONFIGURED";
  });
  const result = await validateHardenedCandidate(directory, { checkManifest: false });
  assert.match(result.errors.join("\n"), /action-authority boundary/);
});
