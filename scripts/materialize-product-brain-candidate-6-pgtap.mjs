import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defaultInputPath = path.join(
  projectRoot,
  "supabase",
  "tests",
  "006_product_brain_candidate_6_hardening.test.sql",
);
const defaultOutputPath = path.join(
  projectRoot,
  "supabase",
  "tests",
  "generated",
  "006_product_brain_candidate_6_hardening.test.sql",
);

export const CANDIDATE_6_PGTAP_SHA256 =
  "0b23ca4179364bdd442ab67218bc0e74452b7a5781d461beb6a62f9f8920555f";

const rollbackOnlyReadGrant = [
  "-- Test-only inspection access. The surrounding transaction rolls this grant back.",
  "grant select on table public.ingestion_runs, public.ingestion_items,",
  "  public.ingestion_run_pages, public.extraction_candidates, public.source_versions,",
  "  public.business_facts to service_role;",
].join("\n");

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const occurrences = (value, fragment) => value.split(fragment).length - 1;

export function materializeCandidate6HistoricalBoundaryTest(source) {
  const normalized = source.replace(/\r\n/gu, "\n");
  if (sha256(normalized) !== CANDIDATE_6_PGTAP_SHA256) {
    throw new Error("Candidate.6 pgTAP source no longer matches its frozen SHA-256.");
  }
  if (occurrences(normalized, "begin;\n") !== 1) {
    throw new Error("Candidate.6 pgTAP transaction boundary is missing or ambiguous.");
  }

  const generated = normalized.replace("begin;\n", `begin;\n\n${rollbackOnlyReadGrant}\n`);
  if (
    occurrences(generated, rollbackOnlyReadGrant) !== 1 ||
    occurrences(generated, "set local role service_role;") !==
      occurrences(normalized, "set local role service_role;") ||
    !generated.includes("select no_plan();") ||
    !generated.includes("select * from finish();") ||
    !generated.includes("rollback;")
  ) {
    throw new Error("Generated Candidate.6 boundary test changed its assertion contract.");
  }

  return generated;
}

export async function writeCandidate6HistoricalBoundaryTest(
  inputPath = defaultInputPath,
  outputPath = defaultOutputPath,
) {
  const generated = materializeCandidate6HistoricalBoundaryTest(await readFile(inputPath, "utf8"));
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, generated, "utf8");
  return outputPath;
}

if (path.resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  const outputPath = await writeCandidate6HistoricalBoundaryTest(
    process.argv[2] ? path.resolve(process.argv[2]) : defaultInputPath,
    process.argv[3] ? path.resolve(process.argv[3]) : defaultOutputPath,
  );
  console.log(
    `Materialized immutable Candidate.6 boundary test at ${path.relative(projectRoot, outputPath)}.`,
  );
}
