import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const source = (relativePath: string) => readFile(path.join(projectRoot, relativePath), "utf8");

describe("database migration-chain contracts", () => {
  it("commits USER_CONFIRMATION before Candidate.5 uses it", async () => {
    const [enumMigration, candidate5Migration, migrations] = await Promise.all([
      source("supabase/migrations/20260828211631_product_brain_user_confirmation_enum.sql"),
      source("supabase/migrations/20260828211632_product_brain_candidate_5_hardening.sql"),
      readdir(path.join(projectRoot, "supabase/migrations")),
    ]);

    const orderedMigrations = [...migrations].sort();
    const enumIndex = orderedMigrations.indexOf(
      "20260828211631_product_brain_user_confirmation_enum.sql",
    );
    const candidate5Index = orderedMigrations.indexOf(
      "20260828211632_product_brain_candidate_5_hardening.sql",
    );

    expect(enumMigration).toContain("add value if not exists 'USER_CONFIRMATION'");
    expect(candidate5Migration).toContain(
      "'USER_CONFIRMATION'::text::public.product_evidence_kind",
    );
    expect(enumIndex).toBeGreaterThan(-1);
    expect(candidate5Index).toBeGreaterThan(enumIndex);
  });

  it("tests each historical Product boundary before the final source schema suites", async () => {
    const workflowSource = await source(".github/workflows/ci.yml");
    const packageJson = JSON.parse(await source("package.json"));
    expect(workflowSource).toContain("npm run db:test");
    const workflow = workflowSource.replace("npm run db:test", packageJson.scripts["db:test"]);
    const candidate5Reset = workflow.indexOf("db reset --version 20260828211632");
    const candidate5Materializer = workflow.indexOf(
      "materialize-product-brain-candidate-5-pgtap.mjs",
    );
    const candidate5Test = workflow.indexOf(
      "generated/005_product_brain_candidate_5_hardening.test.sql",
    );
    const measurementM1Reset = workflow.indexOf("db reset --version 20260829200000");
    const candidate6Materializer = workflow.indexOf(
      "materialize-product-brain-candidate-6-pgtap.mjs",
    );
    const candidate6Test = workflow.indexOf(
      "generated/006_product_brain_candidate_6_hardening.test.sql",
    );
    const finalReset = workflow.indexOf("npm run db:reset", candidate6Test);
    const measurementM2Test = workflow.indexOf("007_measurement_m2_manual_import_ui.test.sql");
    const advisorTest = workflow.indexOf("008_supabase_advisor_remediation.test.sql");
    const decisionContextTest = workflow.indexOf(
      "009_decision_context_exact_measurement_hashes.test.sql",
    );
    const experimentLedgerTest = workflow.indexOf("010_experiment_ledger_persistence.test.sql");
    const paidAdsCanaryTest = workflow.indexOf("011_paid_ads_canary_persistence.test.sql");
    const paidAdsCanaryLifecycleTest = workflow.indexOf("012_paid_ads_canary_lifecycle.test.sql");

    expect(candidate5Reset).toBeGreaterThan(-1);
    expect(candidate5Materializer).toBeGreaterThan(candidate5Reset);
    expect(candidate5Test).toBeGreaterThan(candidate5Materializer);
    expect(measurementM1Reset).toBeGreaterThan(candidate5Test);
    expect(candidate6Materializer).toBeGreaterThan(measurementM1Reset);
    expect(candidate6Test).toBeGreaterThan(candidate6Materializer);
    expect(finalReset).toBeGreaterThan(candidate6Test);
    expect(measurementM2Test).toBeGreaterThan(finalReset);
    expect(advisorTest).toBeGreaterThan(measurementM2Test);
    expect(decisionContextTest).toBeGreaterThan(advisorTest);
    expect(experimentLedgerTest).toBeGreaterThan(decisionContextTest);
    expect(paidAdsCanaryTest).toBeGreaterThan(experimentLedgerTest);
    expect(paidAdsCanaryLifecycleTest).toBeGreaterThan(paidAdsCanaryTest);
  });
});
