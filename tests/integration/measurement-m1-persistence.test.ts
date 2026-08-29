import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

const migrationUrl = new URL(
  "../../supabase/migrations/20260829200000_measurement_m1_persistence.sql",
  import.meta.url,
);

async function loadMigration(): Promise<string> {
  return readFile(migrationUrl, "utf8");
}

describe("Measurement M1 persistence contract", () => {
  it("creates and RLS-protects every M1 private table", async () => {
    const migration = await loadMigration();
    const tables = [
      "measurement_import_runs",
      "measurement_staging_records",
      "measurement_event_definitions",
      "measurement_metric_definitions",
      "measurement_identity_definitions",
      "measurement_events",
      "measurement_financial_entries",
      "measurement_identity_links",
      "measurement_attribution_claims",
      "measurement_source_watermarks",
      "measurement_financial_coverage",
      "measurement_quality_assessments",
      "measurement_snapshots",
      "measurement_snapshot_records",
    ];

    for (const table of tables) {
      expect(migration).toContain(`create table public.${table}`);
      expect(migration).toContain(`alter table public.${table} enable row level security`);
    }
  });

  it("keeps direct canonical writes away from clients and service jobs", async () => {
    const migration = await loadMigration();

    expect(migration).toMatch(
      /revoke all on table public\.measurement_import_runs,[\s\S]*from public, anon, authenticated, service_role;/,
    );
    expect(migration).toContain(
      "grant execute on function public.commit_measurement_import(uuid) to authenticated",
    );
    expect(migration).toContain(
      "grant execute on function public.create_measurement_attribution_claim",
    );
  });

  it("revalidates app-accepted rows and rejects unhashed identifiers", async () => {
    const migration = await loadMigration();

    expect(migration).toContain(
      "when envelope_status = 'ACCEPTED' then 'PENDING'::public.measurement_staging_status",
    );
    expect(migration).toContain("IDENTIFIER_HASH_INVALID");
    expect(migration).toContain("coalesce(identifier ->> 'value', '') !~ '^[a-f0-9]{64}$'");
  });

  it("pins both metric and event definitions into immutable snapshots", async () => {
    const migration = await loadMigration();

    expect(migration).toContain("event_definition_refs jsonb not null");
    expect(migration).toContain("identity_definition_refs jsonb not null");
    expect(migration).toContain("window_from timestamptz not null");
    expect(migration).toContain("create table public.measurement_snapshot_records");
    expect(migration).toContain("'eventDefinitions', v_event_definition_refs");
    expect(migration).toContain("content_hash := public.measurement_sha256(body::text)");
    expect(migration).toContain("measurement_snapshot_append_only");
  });

  it("persists versioned identity governance and complete financial evidence fields", async () => {
    const migration = await loadMigration();

    expect(migration).toContain("create table public.measurement_identity_definitions");
    expect(migration).toContain("supersedes_link_id uuid");
    expect(migration).toContain("provenance_hash text not null");
    expect(migration).toContain("'CONFLICTED'");
    expect(migration).toContain("component_statuses jsonb not null");
    expect(migration).toContain("late_data_threshold_seconds integer not null");
    expect(migration).toContain("claim_hash text not null");
    expect(migration).toContain("amount_minor numeric(38,0) not null");
  });

  it("does not introduce marketing-action authority", async () => {
    const migration = (await loadMigration()).toLowerCase();

    expect(migration).not.toContain("execute_marketing_action");
    expect(migration).not.toContain("publish_campaign");
    expect(migration).not.toContain("send_message");
  });
});
