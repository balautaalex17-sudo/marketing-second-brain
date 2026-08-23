import path from "node:path";
import { writeManifest } from "./validate-lane-e.mjs";

const bundlePath = path.resolve(process.argv[2] ?? "data/marketing-core-v0.2-candidate/lane-e");
const result = await writeManifest(bundlePath);

if (result.errors.length > 0) {
  console.error("Lane E manifest finalization failed:");
  for (const error of result.errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(
  `Lane E manifest finalized: ${JSON.stringify({ ...result.counts, conflicts: result.conflicts, unsupported_fact_promotions: result.unsupportedFactPromotions })}.`,
);
