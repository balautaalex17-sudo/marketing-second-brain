import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defaultInputPath = path.join(
  projectRoot,
  "supabase",
  "tests",
  "005_product_brain_candidate_5_hardening.test.sql",
);
const defaultOutputPath = path.join(
  projectRoot,
  "supabase",
  "tests",
  "generated",
  "005_product_brain_candidate_5_hardening.test.sql",
);

export const CANDIDATE_5_PGTAP_SHA256 =
  "3fae6a0c906125fc06ea4ae86f912a767582b6fbfe26079db344431975ade6ba";

const roleBlock = [
  "set local role service_role;",
  "select set_config('request.jwt.claim.role', 'service_role', true);",
].join("\n");
const rollbackOnlyReadGrant = [
  "-- Test-only inspection access. The surrounding transaction rolls this grant back.",
  "grant select on table public.sources, public.source_versions, public.ingestion_runs,",
  "  public.ingestion_items, public.extraction_candidates, public.ingestion_run_pages",
  "  to service_role;",
].join("\n");
const fixtureStart = "insert into public.sources (";
const fixtureEnd = ["  '51000000-0000-0000-0000-000000000001'", ");", ""].join("\n");

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const occurrences = (value, fragment) => value.split(fragment).length - 1;

export function materializeCandidate5HistoricalBoundaryTest(source) {
  const normalized = source.replace(/\r\n/gu, "\n");
  if (sha256(normalized) !== CANDIDATE_5_PGTAP_SHA256) {
    throw new Error("Candidate.5 pgTAP source no longer matches its frozen SHA-256.");
  }

  const originalBoundary = `reset role;\n\n${roleBlock}\n\n${fixtureStart}`;
  if (occurrences(normalized, originalBoundary) !== 1) {
    throw new Error("Candidate.5 fixture role boundary is missing or ambiguous.");
  }
  if (occurrences(normalized, "begin;\n") !== 1) {
    throw new Error("Candidate.5 pgTAP transaction boundary is missing or ambiguous.");
  }

  let generated = normalized.replace("begin;\n", `begin;\n\n${rollbackOnlyReadGrant}\n`);
  generated = generated.replace(originalBoundary, `reset role;\n\n${fixtureStart}`);
  const fixtureStartIndex = generated.indexOf(fixtureStart);
  const fixtureEndIndex = generated.indexOf(fixtureEnd, fixtureStartIndex);
  if (fixtureStartIndex === -1 || fixtureEndIndex === -1) {
    throw new Error("Candidate.5 pre-existing source fixture is missing or ambiguous.");
  }

  const insertionIndex = fixtureEndIndex + fixtureEnd.length;
  generated = `${generated.slice(0, insertionIndex)}\n${roleBlock}\n\n${generated.slice(insertionIndex)}`;

  if (
    occurrences(generated, roleBlock) !== occurrences(normalized, roleBlock) ||
    occurrences(generated, rollbackOnlyReadGrant) !== 1 ||
    !generated.includes("select plan(74);") ||
    !generated.includes("rollback;")
  ) {
    throw new Error("Generated Candidate.5 boundary test changed its assertion contract.");
  }

  return generated;
}

export async function writeCandidate5HistoricalBoundaryTest(
  inputPath = defaultInputPath,
  outputPath = defaultOutputPath,
) {
  const generated = materializeCandidate5HistoricalBoundaryTest(await readFile(inputPath, "utf8"));
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, generated, "utf8");
  return outputPath;
}

if (path.resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  const outputPath = await writeCandidate5HistoricalBoundaryTest(
    process.argv[2] ? path.resolve(process.argv[2]) : defaultInputPath,
    process.argv[3] ? path.resolve(process.argv[3]) : defaultOutputPath,
  );
  console.log(
    `Materialized immutable Candidate.5 boundary test at ${path.relative(projectRoot, outputPath)}.`,
  );
}
