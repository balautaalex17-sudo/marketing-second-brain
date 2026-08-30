import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

const migrationUrl = new URL(
  "../../supabase/migrations/20260830190000_supabase_advisor_remediation.sql",
  import.meta.url,
);
const pgTapUrl = new URL(
  "../../supabase/tests/008_supabase_advisor_remediation.test.sql",
  import.meta.url,
);

async function loadMigration(): Promise<string> {
  return readFile(migrationUrl, "utf8");
}

describe("Supabase advisor remediation contract", () => {
  it("removes public from the lookup path without rewriting existing functions", async () => {
    const migration = await loadMigration();

    expect(migration).not.toContain("create or replace function");
    expect(migration).not.toMatch(/set search_path = public/iu);
    expect(migration.match(/alter function public\./gu)).toHaveLength(22);
    expect(migration).toContain(
      "alter function public.transition_memory_state(\n  text, uuid, public.memory_state, text, jsonb, jsonb, boolean, integer\n) set search_path = '';",
    );
    expect(migration).toContain(") set search_path = extensions, pg_temp;");
  });

  it("trims only evidence-backed helper grants", async () => {
    const migration = await loadMigration();

    const serviceOnlyPredicates = [
      "can_read_memory",
      "can_manage_memory",
      "can_edit_own_memory_draft",
      "can_submit_own_memory_draft",
      "can_read_own_memory_draft",
    ];
    for (const functionName of serviceOnlyPredicates) {
      expect(migration).toMatch(
        new RegExp(
          `revoke execute on function public\\.${functionName}\\([\\s\\S]*?\\) from service_role;`,
          "u",
        ),
      );
    }

    expect(migration).toContain(
      "revoke execute on function public.product_jsonb_dedupe_records(jsonb)\nfrom authenticated;",
    );
    expect(migration).not.toMatch(
      /revoke execute on function public\.(?:transition_memory_state|load_product_brain_context_v2|create_measurement_import|create_measurement_snapshot)/u,
    );
  });

  it("adds only the selected import, lineage, definition, and snapshot indexes", async () => {
    const migration = await loadMigration();
    const expectedIndexes = [
      "measurement_staging_import_scope_fk_idx",
      "measurement_staging_event_target_fk_idx",
      "measurement_staging_financial_target_fk_idx",
      "measurement_event_definition_supersedes_fk_idx",
      "measurement_metric_definition_supersedes_fk_idx",
      "measurement_identity_definition_supersedes_fk_idx",
      "measurement_events_definition_fk_idx",
      "measurement_identity_links_definition_fk_idx",
      "measurement_financial_coverage_definition_fk_idx",
      "measurement_events_lineage_fk_idx",
      "measurement_financial_lineage_fk_idx",
      "measurement_snapshots_replacement_fk_idx",
      "measurement_snapshots_quality_fk_idx",
      "measurement_snapshot_records_snapshot_fk_idx",
      "measurement_source_watermarks_business_fk_idx",
      "measurement_financial_coverage_business_fk_idx",
    ];

    expect(migration.match(/create index if not exists/gu)).toHaveLength(expectedIndexes.length);
    for (const indexName of expectedIndexes) {
      expect(migration).toContain(`create index if not exists ${indexName}`);
    }
    expect(migration).not.toMatch(/\bdrop (?:index|table|function)\b/iu);
    expect(migration).not.toMatch(/\bdelete from\b/iu);
  });

  it("ships rollback-only pgTAP coverage for configuration, privileges, and indexes", async () => {
    const pgTap = await readFile(pgTapUrl, "utf8");

    expect(pgTap).toMatch(/^begin;/u);
    expect(pgTap).toContain("select plan(12);");
    expect(pgTap).toContain("procedure.proconfig");
    expect(pgTap).toContain("has_function_privilege('service_role'");
    expect(pgTap).toContain("has_function_privilege('authenticated'");
    expect(pgTap).toContain("to_regclass('public.' || name)");
    expect(pgTap).toMatch(/rollback;\s*$/u);
  });
});
