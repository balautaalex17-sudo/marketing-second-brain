import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const migrationPath = "supabase/migrations/20260820144738_phase_2_memory_foundation.sql";

async function source(relativePath: string) {
  return readFile(path.join(projectRoot, relativePath), "utf8");
}

describe("Phase 2 database and server contracts", () => {
  it("keeps the pgTAP plan aligned with actual assertions and checks production emptiness first", async () => {
    const sql = await source("supabase/tests/002_memory_foundation_rls.test.sql");
    const plan = Number(sql.match(/select plan\((\d+)\);/)?.[1]);
    const assertions = sql.match(/\b(?:ok|is|throws_ok)\s*\(/g) ?? [];
    expect(plan).toBe(57);
    expect(assertions).toHaveLength(plan);
    expect(sql.indexOf("Phase 2 production knowledge tables are empty")).toBeLessThan(
      sql.indexOf("insert into auth.users"),
    );
    expect(sql).toContain("rollback;");
    expect(sql).toContain("coalesce(sum(row_count), 0)");
  });

  it("enables RLS on every authoritative, link, projection, and transition table", async () => {
    const sql = await source(migrationPath);
    for (const table of [
      "sources",
      "source_versions",
      "claims",
      "claim_evidence",
      "claim_relationships",
      "playbooks",
      "playbook_steps",
      "businesses",
      "business_facts",
      "business_hypotheses",
      "decision_records",
      "lessons",
      "memory_records",
      "memory_state_transitions",
    ]) {
      expect(sql).toContain(`alter table public.${table} enable row level security;`);
    }
    expect(sql).toContain("create function public.transition_memory_state(");
    expect(sql).toContain("create function public.supersede_business_fact(");
    expect(sql).toContain("revoke all on function public.transition_memory_state");
    expect(sql).toContain("current_setting('request.jwt.claim.role', true) = 'service_role'");
    expect(sql).not.toContain("auth.role()");
    expect(sql).toContain("for update");
    expect(sql).toContain("get diagnostics entity_row_count = row_count");
    expect(sql).toContain("if entity_row_count = 0 then");
    expect(sql).toContain("Initial memory states must use the governed draft state");
    expect(sql).toContain("grant update (");
    expect(sql).not.toMatch(/grant\s+update\s+on\s+public\./i);
  });

  it("contains no production fixtures and no external or AI path in Phase 2 modules", async () => {
    const [migration, modules] = await Promise.all([
      source(migrationPath),
      Promise.all(
        [
          "types",
          "validation",
          "transition-matrix",
          "ranking",
          "citations",
          "filtering",
          "repository",
          "services",
          "context-builder",
        ].map((name) => source(`lib/memory/${name}.ts`)),
      ),
    ]);
    expect(migration).not.toContain("Fixture");
    expect(migration).not.toMatch(/insert into public\.sources\s*\([^)]*\)\s*values\s*\(/i);
    expect(migration).not.toMatch(
      /insert into public\.(?:sources|source_versions|claims|claim_evidence|claim_relationships|playbooks|playbook_steps|businesses|business_facts|business_hypotheses|decision_records|lessons|memory_records|memory_state_transitions)\s*\([^)]*\)\s*values\s*\(\s*'[^']+/i,
    );
    expect(modules.join("\n")).not.toMatch(/\b(fetch|axios|OpenAI|Anthropic|embedding)\b/i);
  });

  it("keeps every required structured field, provenance boundary, and business isolation source contract", async () => {
    const [migration, builder, types, databaseTypes, services, validation] = await Promise.all([
      source(migrationPath),
      source("lib/memory/context-builder.ts"),
      source("lib/memory/types.ts"),
      source("lib/supabase/database.types.ts"),
      source("lib/memory/services.ts"),
      source("lib/memory/validation.ts"),
    ]);
    for (const field of [
      "slug text not null",
      "publisher text",
      "external_reference text",
      "metadata jsonb",
      "effective_from timestamptz",
      "conditions jsonb",
      "source_id uuid",
      "notes text",
      "business_types jsonb",
      "required_information jsonb",
      "verification_method text",
      "hypothesis_type text",
      "decision_type text",
      "selected_action jsonb not null",
      "decision_records_selected_action_object",
      "replication_count integer",
      "business_id uuid",
    ])
      expect(migration).toContain(field);
    expect(builder).toContain("filterEligibleContextRecords");
    expect(types).toContain("decisionHistory");
    expect(databaseTypes).toContain("selected_action: Json");
    expect(services).toContain("selectedAction: plainObjectSchema");
    expect(services).toContain("selected_action: toJsonObject(values.selectedAction)");
    expect(validation).toContain('z.enum(["HYPOTHESIS", "OBSERVATION"])');
    expect(migration).toContain("Derived full-text retrieval projection");
  });

  it("hardens projection refreshers, submission, provenance, and reverse-link indexes", async () => {
    const [migration, playbookPage] = await Promise.all([
      source(migrationPath),
      source("app/(protected)/app/knowledge/playbooks/page.tsx"),
    ]);
    expect(migration).toMatch(
      /create function public\.refresh_claim_projection_from_link\(\)[\s\S]*?security definer\nset search_path = public, pg_temp/,
    );
    expect(migration).toMatch(
      /create function public\.refresh_playbook_projection_from_step\(\)[\s\S]*?security definer\nset search_path = public, pg_temp/,
    );
    expect(migration).toContain("when 'REPLICATED'::public.evidence_quality then 6");
    expect(migration).toContain("can_submit_own_memory_draft");
    expect(migration).toContain("Business-scoped claim relationships must use the same business.");
    expect(migration).toContain("Source rights status does not permit knowledge support.");
    expect(migration).toContain("record_replication_count >= 2 and reviewed_replication");
    expect(migration).toContain("elsif row_json ? 'evidence_refs'");
    expect(migration).toContain("sources_business_tenant_idx");
    expect(migration).toContain("claim_evidence_source_version_idx");
    expect(migration).toContain("claim_relationships_related_claim_idx");
    expect(migration).toContain("business_facts_supersedes_idx");
    expect(playbookPage).toContain('.order("playbook_id", { ascending: true })');
    expect(playbookPage).toContain('.order("step_order", { ascending: true })');
  });

  it("does not grant draft-capable authenticated roles direct evidence-quality writes", async () => {
    const migration = await source(migrationPath);
    const updateGrants = new Map(
      [
        ...migration.matchAll(/grant update \(([\s\S]*?)\) on public\.(\w+) to authenticated;/g),
      ].map(([, columns, table]) => [table, columns]),
    );
    for (const table of ["claims", "playbooks", "business_hypotheses", "lessons"]) {
      const grant = updateGrants.get(table);
      expect(grant, `missing ${table} authenticated update grant`).toBeDefined();
      expect(grant).not.toMatch(/\bevidence_quality\b/);
    }
    expect(migration).toContain("evidence_quality = coalesce((");
    expect(migration).toContain(
      "grant update (\n  category, fact_key, label, statement, value, review_status, evidence_quality",
    );
  });

  it("keeps all required services in one server-side domain boundary", async () => {
    const services = await source("lib/memory/services.ts");
    for (const exportedName of [
      "createSource",
      "addSourceVersion",
      "submitSourceForReview",
      "approveSource",
      "updateSource",
      "archiveSource",
      "createClaim",
      "updateClaim",
      "attachClaimEvidence",
      "relateClaims",
      "submitClaimForReview",
      "approveClaim",
      "createPlaybook",
      "updatePlaybook",
      "addPlaybookStep",
      "submitPlaybookForReview",
      "approvePlaybook",
      "createBusiness",
      "addBusinessFact",
      "supersedeBusinessFact",
      "createBusinessHypothesis",
      "reviewBusinessHypothesis",
      "createLessonDraft",
      "createDecisionRecord",
      "transitionMemoryState",
      "archiveMemoryRecord",
    ])
      expect(services).toContain(`export async function ${exportedName}`);
    expect(services).toContain('import "server-only"');
    expect(services).toContain("requireTenantContext");
  });
});
