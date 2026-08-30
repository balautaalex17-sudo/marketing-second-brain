import { readFile, readdir } from "node:fs/promises";

import { describe, expect, it } from "vitest";

const migrationUrl = new URL(
  "../../supabase/migrations/20260829200000_measurement_m1_persistence.sql",
  import.meta.url,
);
const repositoryUrl = new URL(
  "../../lib/decision-context/v0/measurement-repository.ts",
  import.meta.url,
);
const serverUrl = new URL("../../lib/decision-context/v0/server.ts", import.meta.url);
const builderUrl = new URL("../../lib/decision-context/v0/builder.ts", import.meta.url);
const migrationsUrl = new URL("../../supabase/migrations/", import.meta.url);

describe("decision evidence database boundary", () => {
  it("reads M1 through existing business-scoped RLS policies", async () => {
    const migration = await readFile(migrationUrl, "utf8");

    for (const table of [
      "measurement_quality_assessments",
      "measurement_snapshots",
      "measurement_snapshot_records",
      "measurement_metric_definitions",
      "measurement_source_watermarks",
      "measurement_financial_coverage",
    ]) {
      expect(migration).toContain(`alter table public.${table} enable row level security`);
    }
    expect(migration).toContain(
      'create policy "measurement_snapshots_select_scoped" on public.measurement_snapshots for select to authenticated using (public.is_business_member(tenant_id, business_id));',
    );
  });

  it("relies on M1 append-only snapshots and normalized immutable manifests", async () => {
    const migration = await readFile(migrationUrl, "utf8");

    expect(migration).toContain("create table public.measurement_snapshot_records");
    expect(migration).toContain("content_hash := public.measurement_sha256(body::text)");
    expect(migration).toContain("create trigger measurement_snapshot_append_only");
    expect(migration).toContain("create trigger measurement_snapshot_records_append_only");
  });

  it("contains no database mutation or RPC call in the bridge adapter", async () => {
    const [source, server] = await Promise.all([
      readFile(repositoryUrl, "utf8"),
      readFile(serverUrl, "utf8"),
    ]);

    expect(source).not.toMatch(/\.(?:insert|update|upsert|delete|rpc)\s*\(/u);
    expect(server).not.toMatch(/\.(?:insert|update|upsert|delete|rpc)\s*\(/u);
    expect(server).not.toContain("buildDecisionContext");
    expect(server).not.toContain("register_product_brain_route_plan");
    expect(source).toContain('.from("measurement_snapshots")');
    expect(source).toContain('.from("measurement_snapshot_records")');
  });

  it("recomputes every current source row hash against its immutable pin", async () => {
    const source = await readFile(repositoryUrl, "utf8");

    expect(source).toContain("exactHashReader.loadExactRecordHashes");
    expect(source).toContain("sha256(to_jsonb(row)::text)");
    expect(source).not.toContain("calculateMeasurementSourceRecordHash");
  });

  it("adds no migration, diagnosis, connector, or action path", async () => {
    const migrationFiles = (await readdir(migrationsUrl)).filter((file) => file.endsWith(".sql"));
    const builder = await readFile(builderUrl, "utf8");

    expect(migrationFiles).not.toEqual(
      expect.arrayContaining([
        expect.stringMatching(
          /decision[-_]?context|decision[-_]?evidence|measurement[-_]?bridge/iu,
        ),
      ]),
    );
    expect(builder).toContain("diagnosis_added: false");
    expect(builder).toContain("actions_enabled: false");
    expect(builder).not.toMatch(/connector|execute.*action|write.*memory/iu);
  });
});
