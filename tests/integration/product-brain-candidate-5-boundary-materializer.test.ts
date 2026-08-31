import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  CANDIDATE_5_PGTAP_SHA256,
  materializeCandidate5HistoricalBoundaryTest,
} from "../../scripts/materialize-product-brain-candidate-5-pgtap.mjs";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const sourcePath = path.join(
  projectRoot,
  "supabase",
  "tests",
  "005_product_brain_candidate_5_hardening.test.sql",
);
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

describe("Candidate.5 historical pgTAP materializer", () => {
  it("moves only the trusted source fixture outside the service-role worker boundary", async () => {
    const source = (await readFile(sourcePath, "utf8")).replace(/\r\n/gu, "\n");
    const roleBlock = [
      "set local role service_role;",
      "select set_config('request.jwt.claim.role', 'service_role', true);",
    ].join("\n");
    const fixtureStart = "insert into public.sources (";
    const originalBoundary = `reset role;\n\n${roleBlock}\n\n${fixtureStart}`;
    const rollbackOnlyReadGrant = [
      "-- Test-only inspection access. The surrounding transaction rolls this grant back.",
      "grant select on table public.sources, public.source_versions, public.ingestion_runs,",
      "  public.ingestion_items, public.extraction_candidates, public.ingestion_run_pages",
      "  to service_role;",
    ].join("\n");
    const fixtureEnd = ["  '51000000-0000-0000-0000-000000000001'", ");", ""].join("\n");

    const withReadGrant = source.replace("begin;\n", `begin;\n\n${rollbackOnlyReadGrant}\n`);
    const withoutEarlyRole = withReadGrant.replace(
      originalBoundary,
      `reset role;\n\n${fixtureStart}`,
    );
    const insertionIndex =
      withoutEarlyRole.indexOf(fixtureEnd, withoutEarlyRole.indexOf(fixtureStart)) +
      fixtureEnd.length;
    const expected = `${withoutEarlyRole.slice(0, insertionIndex)}\n${roleBlock}\n\n${withoutEarlyRole.slice(insertionIndex)}`;
    const generated = materializeCandidate5HistoricalBoundaryTest(source);

    expect(sha256(source)).toBe(CANDIDATE_5_PGTAP_SHA256);
    expect(generated).toBe(expected);
    expect(generated).toContain(`reset role;\n\n${fixtureStart}`);
    expect(generated).not.toContain(originalBoundary);
    expect(generated).toContain(rollbackOnlyReadGrant);
    expect(generated.indexOf(rollbackOnlyReadGrant)).toBeLessThan(generated.indexOf("select plan"));
    expect(generated.indexOf(fixtureStart)).toBeLessThan(generated.indexOf(roleBlock));
    const roleIndex = generated.indexOf(roleBlock);
    const workerClaimIndex = generated.indexOf(
      "select is(\n  public.claim_product_brain_website_ingestion_run",
      roleIndex,
    );
    expect(roleIndex).toBeLessThan(workerClaimIndex);
  });
});
