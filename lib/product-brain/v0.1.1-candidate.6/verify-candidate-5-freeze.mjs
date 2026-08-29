import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const freezeDirectory = path.join(projectRoot, "data", "product-brain-v0.1.1-candidate-5");
export const CANDIDATE_5_FROZEN_ARTIFACT_SHA256 = Object.freeze({
  "contract.json": "ebd4486ef02ceffd8f6f2f041bf6033ce3d6e31e6eefcd517e8d2f001c259ffd",
  "product_brain_v0.1.1_candidate_5_manifest.json":
    "184786af4d0a0841ed47591afab9806624186ae067002ae410b92ad944ad7dd5",
  "release_tests.jsonl": "b07bb36c29d52e2c605ede15439fe3a010c97776ec9241da1bbd8e3cc5472de7",
});

const sha256 = (value) => createHash("sha256").update(value).digest("hex");

export async function verifyCandidate5Freeze() {
  const errors = [];
  for (const [name, expectedHash] of Object.entries(CANDIDATE_5_FROZEN_ARTIFACT_SHA256)) {
    const actualHash = sha256(await readFile(path.join(freezeDirectory, name)));
    if (actualHash !== expectedHash)
      errors.push(`${name} changed from the frozen Candidate.5 byte hash.`);
  }
  const manifest = JSON.parse(
    await readFile(
      path.join(freezeDirectory, "product_brain_v0.1.1_candidate_5_manifest.json"),
      "utf8",
    ),
  );
  if (
    manifest.content_hash !== "065074c2ee23fcf91a17d1aa7d9f3bcb0b68b8d3e922ca65108806422cd73c97"
  ) {
    errors.push("Candidate.5 manifest content hash changed.");
  }
  return errors;
}

if (process.argv[1]?.endsWith("verify-candidate-5-freeze.mjs")) {
  const errors = await verifyCandidate5Freeze();
  if (errors.length) throw new Error(errors.join("\n"));
  console.log("Candidate.5 frozen artifacts are byte-for-byte unchanged.");
}
