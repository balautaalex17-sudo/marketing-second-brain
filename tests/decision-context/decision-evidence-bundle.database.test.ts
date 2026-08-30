import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

const migrationUrl = new URL(
  "../../supabase/migrations/20260829200000_measurement_m1_persistence.sql",
  import.meta.url,
);
const exactHashMigrationUrl = new URL(
  "../../supabase/migrations/20260830210000_decision_context_exact_measurement_hashes.sql",
  import.meta.url,
);
const exactHashDatabaseTestUrl = new URL(
  "../../supabase/tests/009_decision_context_exact_measurement_hashes.test.sql",
  import.meta.url,
);
const repositoryUrl = new URL(
  "../../lib/decision-context/v0/measurement-repository.ts",
  import.meta.url,
);
const productRepositoryUrl = new URL(
  "../../lib/decision-context/v0/product-professional-repository.ts",
  import.meta.url,
);
const hashReaderUrl = new URL(
  "../../lib/decision-context/v0/supabase-hash-reader.ts",
  import.meta.url,
);
const databaseTypesUrl = new URL("../../lib/supabase/database.types.ts", import.meta.url);
const serverUrl = new URL("../../lib/decision-context/v0/server.ts", import.meta.url);
const builderUrl = new URL("../../lib/decision-context/v0/builder.ts", import.meta.url);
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

  it("contains no database mutation and uses only the named read-only hash RPC", async () => {
    const [source, product, hashReader, server] = await Promise.all([
      readFile(repositoryUrl, "utf8"),
      readFile(productRepositoryUrl, "utf8"),
      readFile(hashReaderUrl, "utf8"),
      readFile(serverUrl, "utf8"),
    ]);

    expect(source).not.toMatch(/\.(?:insert|update|upsert|delete|rpc)\s*\(/u);
    expect(product).not.toMatch(/\.(?:insert|update|upsert|delete|rpc)\s*\(/u);
    expect(hashReader).not.toMatch(/\.(?:insert|update|upsert|delete)\s*\(/u);
    expect(hashReader).toContain('"load_measurement_snapshot_record_hashes" satisfies keyof');
    expect(server).not.toMatch(/\.(?:insert|update|upsert|delete)\s*\(/u);
    expect(server).not.toContain("buildDecisionContext");
    expect(server).not.toContain("register_product_brain_route_plan");
    expect(server).not.toContain("createSupabaseAdminClient");
    expect(server).not.toContain("readonly loadProductDecisionContext");
    expect(server).not.toContain("measurementExactRecordHashReader");
    expect(server).toContain("readonly readClientFactory?");
    expect(source).toContain('.from("measurement_snapshots")');
    expect(source).toContain('.from("measurement_snapshot_records")');
    expect(product).toContain('.from(table).select("*")');
    expect(product).toContain('readSingle(client, "business_memberships"');
    expect(product).toContain('readSingle(client, "tenant_memberships"');
  });

  it("recomputes every current source row hash against its immutable pin", async () => {
    const [source, migration] = await Promise.all([
      readFile(repositoryUrl, "utf8"),
      readFile(exactHashMigrationUrl, "utf8"),
    ]);

    expect(source).toContain("exactHashReader.loadExactRecordHashes");
    expect(source).toContain("sha256(to_jsonb(row)::text)");
    expect(source).not.toContain("calculateMeasurementSourceRecordHash");
    expect(migration).toContain(
      "create or replace function public.load_measurement_snapshot_record_hashes",
    );
    expect(migration).toContain("actor_id uuid := (select auth.uid())");
    expect(migration).toContain("join public.business_memberships");
    expect(migration).toContain("join public.tenant_memberships");
    expect(migration).toContain("public.measurement_sha256(to_jsonb(source_row)::text)");
    expect(migration).toContain("source_row.amount_minor::text");
    expect(migration).toContain("jsonb_array_length(p_records) > 200");
    expect(migration).toContain(
      "item.value - array['record_kind', 'record_id']::text[] <> '{}'::jsonb",
    );
    expect(migration).not.toContain("jsonb_object_length");
    expect(migration).not.toMatch(/\b(?:insert|update|delete)\b/iu);
  });

  it("exposes only the authenticated read function and tests denial paths", async () => {
    const [migration, databaseTest, databaseTypes, hashReader] = await Promise.all([
      readFile(exactHashMigrationUrl, "utf8"),
      readFile(exactHashDatabaseTestUrl, "utf8"),
      readFile(databaseTypesUrl, "utf8"),
      readFile(hashReaderUrl, "utf8"),
    ]);

    expect(migration).toContain("language plpgsql\nstable\nsecurity definer");
    expect(migration).toContain("set search_path = ''");
    expect(migration).toContain(
      "grant execute on function public.load_measurement_snapshot_record_hashes(uuid, uuid, jsonb)\n  to authenticated",
    );
    expect(databaseTest).toContain("same-tenant wrong-business access is denied");
    expect(databaseTest).toContain("cross-tenant access is denied");
    expect(databaseTest).toContain(
      "tenant-membership foreign key rejects an orphan business membership",
    );
    expect(databaseTest).toContain("caller-supplied hash fields are rejected");
    expect(databaseTest).toContain("9007199254740993");
    expect(databaseTypes).toContain("load_measurement_snapshot_record_hashes:");
    expect(databaseTypes).toContain("amount_minor: string");
    expect(hashReader).toContain('Database["public"]["Functions"]');
    expect(hashReader).toContain("{ amount_minor: string | null }");
    expect(hashReader).toContain("generator marks RETURNS TABLE output columns as non-null");
  });

  it("adds no diagnosis, connector, or action path", async () => {
    const builder = await readFile(builderUrl, "utf8");

    expect(builder).toContain("diagnosis_added: false");
    expect(builder).toContain("actions_enabled: false");
    expect(builder).not.toMatch(/connector|execute.*action|write.*memory/iu);
  });
});
