import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

async function source(relativePath: string): Promise<string> {
  return readFile(path.join(projectRoot, relativePath), "utf8");
}

describe("Measurement M2 manual import integration contracts", () => {
  it("adds the authenticated business Measurement route and business entry point", async () => {
    await expect(
      source("app/(protected)/app/businesses/[businessId]/measurement/page.tsx"),
    ).resolves.toContain("loadMeasurementWorkspace");
    await expect(source("app/(protected)/app/businesses/[businessId]/page.tsx")).resolves.toContain(
      "loadBusinessOverview",
    );
    await expect(source("components/operator/overview.tsx")).resolves.toContain("/measurement");
  });

  it("keeps tenant authority and canonical flags out of client form input", async () => {
    const actions = await source(
      "app/(protected)/app/businesses/[businessId]/measurement/actions.ts",
    );
    const wizard = await source("components/measurement/manual-import-wizard.tsx");
    expect(actions).not.toContain('text(data, "tenantId")');
    expect(wizard).not.toContain('name="tenantId"');
    expect(wizard).not.toContain('name="verified"');
    expect(wizard).not.toContain('name="canonical"');
    expect(actions).toContain("file.size > MEASUREMENT_M2_MAX_FILE_BYTES");
  });

  it("uses the existing M1 governed RPC sequence and revalidates on commit", async () => {
    const service = await source("lib/measurement/manual-import-service.ts");
    expect(service).toContain('client.rpc("create_measurement_import"');
    expect(service).toContain('client.rpc("stage_measurement_records"');
    expect(service).toContain('client.rpc("validate_measurement_import"');
    expect(service).toContain('client.rpc("commit_measurement_import"');
    expect(service).toContain('client.rpc("create_measurement_quality_assessment"');
    expect(service).toContain('client.rpc("create_measurement_snapshot"');
    expect(service).toContain('client.rpc("get_business_role"');
    expect(service).toContain("inputHash: workflowInputHash");
    expect(service).toContain("`manual-${workflowInputHash}`");
  });

  it("preserves explicit timezone authority for quality and snapshot windows", async () => {
    const actions = await source(
      "app/(protected)/app/businesses/[businessId]/measurement/actions.ts",
    );
    const review = await source("components/measurement/import-review.tsx");
    expect(actions).toContain("normalizeMeasurementWindowTimestamp");
    expect(review).not.toContain('type="datetime-local"');
    expect(review).toContain("defaultValue={exactDateTime(importView.windowFrom)}");
    expect(review).toContain("Keep the Z suffix or an explicit UTC offset.");
  });

  it("keeps commit, definition approval, quality, and snapshot controls owner/admin-only", async () => {
    const service = await source("lib/measurement/manual-import-service.ts");
    expect(service).toContain('scope.role !== "owner" && scope.role !== "admin"');
    expect(service).toContain(
      "A business owner or admin must explicitly commit canonical records.",
    );
    expect(service).toContain("A business owner or admin must approve Measurement definitions.");
    expect(service).toContain("A business owner or admin must create governed quality evidence.");
  });

  it("documents and fixes the reproduced viewer RPC and completed-import visibility defects", async () => {
    const migration = await source(
      "supabase/migrations/20260830082615_measurement_m2_completed_import_read_access.sql",
    );
    const databaseTest = await source(
      "supabase/tests/007_measurement_m2_manual_import_ui.test.sql",
    );
    expect(migration).toContain("measurement_m2_require_import_editor");
    expect(migration).toContain("status = 'COMMITTED'");
    expect(migration).toContain("array['owner','admin','editor']");
    expect(databaseTest).toContain("viewer cannot create a Measurement import through the RPC");
    expect(databaseTest).toContain("viewer cannot validate a previously existing open import");
    expect(databaseTest).toContain("viewer cannot read their own previously existing unfinished");
    expect(databaseTest).toContain("viewer can read row results for a completed import");
    expect(databaseTest).toContain("viewer cannot read row errors from another business");
    expect(databaseTest).toContain("viewer cannot read row errors from another tenant");
    expect(databaseTest).toContain("another tenant");
  });

  it("renders accepted and rejected rows separately with canonical IDs and safe row errors", async () => {
    const review = await source("components/measurement/import-review.tsx");
    expect(review).toContain("Accepted rows");
    expect(review).toContain("Rejected rows");
    expect(review).toContain("row.canonicalId");
    expect(review).toContain("row.errorCode");
    expect(review).not.toContain("record_data");
  });

  it("keeps formula-like CSV values inert and documents all hard input limits", async () => {
    const mapping = await source("lib/measurement/manual-import-mapping.ts");
    const service = await source("lib/measurement/manual-import-service.ts");
    const wizard = await source("components/measurement/manual-import-wizard.tsx");
    const nextConfig = await source("next.config.ts");
    expect(mapping).not.toMatch(/eval\s*\(/);
    expect(mapping).toContain("MEASUREMENT_M2_MAX_FILE_BYTES = 1_048_576");
    expect(mapping).toContain("MEASUREMENT_M2_MAX_ROWS = 10_000");
    expect(mapping).toContain("MEASUREMENT_M2_MAX_FIELD_LENGTH = 10_000");
    expect(service).toContain("MEASUREMENT_M2_MAX_MAPPED_BYTES = 16 * 1024 * 1024");
    expect(nextConfig).toContain('bodySizeLimit: "2mb"');
    expect(wizard).toContain("remains plain text and is never executed");
  });
});
