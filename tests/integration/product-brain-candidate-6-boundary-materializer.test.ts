import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  CANDIDATE_6_PGTAP_SHA256,
  materializeCandidate6HistoricalBoundaryTest,
} from "../../scripts/materialize-product-brain-candidate-6-pgtap.mjs";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const sourcePath = path.join(
  projectRoot,
  "supabase",
  "tests",
  "006_product_brain_candidate_6_hardening.test.sql",
);
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

describe("Candidate.6 historical pgTAP materializer", () => {
  it("adds only rollback-scoped service-role inspection access", async () => {
    const source = (await readFile(sourcePath, "utf8")).replace(/\r\n/gu, "\n");
    const rollbackOnlyReadGrant = [
      "-- Test-only inspection access. The surrounding transaction rolls this grant back.",
      "grant select on table public.ingestion_runs, public.ingestion_items,",
      "  public.ingestion_run_pages, public.extraction_candidates, public.source_versions,",
      "  public.business_facts to service_role;",
    ].join("\n");
    const expected = source.replace("begin;\n", `begin;\n\n${rollbackOnlyReadGrant}\n`);
    const generated = materializeCandidate6HistoricalBoundaryTest(source);

    expect(sha256(source)).toBe(CANDIDATE_6_PGTAP_SHA256);
    expect(generated).toBe(expected);
    expect(generated.indexOf(rollbackOnlyReadGrant)).toBeLessThan(
      generated.indexOf("select no_plan"),
    );
    expect(generated).toContain("select * from finish();\nrollback;");
  });
});
