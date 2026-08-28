import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { buildProductBrainCandidate5 } from "../../lib/product-brain/v0.1.1-candidate.5/build-candidate.mjs";
import { validateProductBrainCandidate5 } from "../../scripts/validate-product-brain-candidate-5.mjs";

test("validates the separate Candidate.5 contract and immutable release manifest", async () => {
  const result = await validateProductBrainCandidate5();
  assert.deepEqual(result.errors, []);
  assert.equal(result.releaseTestCount, 18);
});

test("rebuilds Candidate.5 reproducibly without touching Candidate.4", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "product-brain-v011-c5-"));
  const built = await buildProductBrainCandidate5({ directory });
  const result = await validateProductBrainCandidate5(directory);
  assert.deepEqual(result.errors, []);

  const frozen = JSON.parse(
    await readFile(
      "data/product-brain-v0.1.1-candidate/product_brain_v0.1.1_manifest.json",
      "utf8",
    ),
  );
  assert.equal(built.manifest.predecessor.manifest_content_hash, frozen.content_hash);
});

test("rejects a Candidate.5 status that claims production readiness", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "product-brain-v011-c5-"));
  await buildProductBrainCandidate5({ directory });
  const contractPath = path.join(directory, "contract.json");
  const contract = JSON.parse(await readFile(contractPath, "utf8"));
  contract.status.production_customer_ready = true;
  await writeFile(contractPath, `${JSON.stringify(contract, null, 2)}\n`);

  const result = await validateProductBrainCandidate5(directory);
  assert.ok(result.errors.includes("Contract definition drifted."));
});
