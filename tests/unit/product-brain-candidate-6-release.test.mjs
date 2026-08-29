import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { buildProductBrainCandidate6 } from "../../lib/product-brain/v0.1.1-candidate.6/build-candidate.mjs";
import { validateProductBrainCandidate6 } from "../../lib/product-brain/v0.1.1-candidate.6/validate-candidate.mjs";

test("validates the frozen Candidate.6 contract and release manifest", async () => {
  const result = await validateProductBrainCandidate6();
  assert.deepEqual(result.errors, []);
  assert.equal(result.releaseTestCount, 18);
});

test("rebuilds Candidate.6 reproducibly in a safe temporary directory", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "product-brain-v011-c6-"));
  const built = await buildProductBrainCandidate6({ directory });
  const result = await validateProductBrainCandidate6(directory);
  assert.deepEqual(result.errors, []);

  const frozen = JSON.parse(
    await readFile(
      "active/product-brain/candidate-6/product_brain_v0.1.1_candidate_6_manifest.json",
      "utf8",
    ),
  );
  assert.equal(built.manifest.content_hash, frozen.content_hash);
});

test("rejects a Candidate.6 contract that enables consequential actions", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "product-brain-v011-c6-"));
  await buildProductBrainCandidate6({ directory });
  const contractPath = path.join(directory, "contract.json");
  const contract = JSON.parse(await readFile(contractPath, "utf8"));
  contract.status.consequential_actions_enabled = true;
  await writeFile(contractPath, `${JSON.stringify(contract, null, 2)}\n`);

  const result = await validateProductBrainCandidate6(directory);
  assert.ok(result.errors.includes("Contract definition drifted."));
});
