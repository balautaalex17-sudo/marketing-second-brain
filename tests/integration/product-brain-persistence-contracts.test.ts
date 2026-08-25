import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const migrationPath = "supabase/migrations/20260825103714_product_brain_persistence_and_rls.sql";
const source = (relativePath: string) => readFile(path.join(projectRoot, relativePath), "utf8");

describe("Product Brain authoritative persistence contracts", () => {
  it("keeps the pgTAP plan aligned with all security assertions", async () => {
    const sql = await source("supabase/tests/004_product_brain_persistence_rls.test.sql");
    const plan = Number(sql.match(/select plan\((\d+)\);/u)?.[1]);
    const assertions = sql.match(/\b(?:ok|is|throws_ok)\s*\(/gu) ?? [];
    expect(plan).toBe(54);
    expect(assertions).toHaveLength(plan);
    expect(sql).toContain("same-tenant wrong-business staging write is denied");
    expect(sql).toContain("cross-tenant staging write is denied");
    expect(sql).toContain("caller cannot forge correction reviewer");
    expect(sql).toContain("control-plane directives can never be promoted");
    expect(sql).toContain("rollback;");
  });

  it("adds only the minimum typed Product model with business-level RLS", async () => {
    const migration = await source(migrationPath);
    for (const table of [
      "business_memberships",
      "business_entities",
      "business_unknowns",
      "business_directives",
      "ingestion_runs",
      "ingestion_items",
      "extraction_candidates",
      "business_evidence",
      "business_fact_evidence",
    ]) {
      expect(migration).toContain(`create table public.${table}`);
      expect(migration).toContain(`alter table public.${table} enable row level security;`);
    }
    expect(migration).toContain("foreign key (business_id, tenant_id)");
    expect(migration).toContain("foreign key (subject_entity_id, tenant_id, business_id)");
    expect(migration).toContain("public.is_business_member(tenant_id, business_id)");
    expect(migration).not.toMatch(
      /insert into public\.(?:business_entities|business_unknowns|business_directives|ingestion_runs|ingestion_items|extraction_candidates|business_evidence)\b[\s\S]{0,500}?values\s*\(\s*'[^']+'/iu,
    );
  });

  it("keeps authority and reviewer identity inside actor-bound database functions", async () => {
    const migration = await source(migrationPath);
    expect(migration).toMatch(
      /create function public\.record_user_correction_evidence\([\s\S]*?actor_id uuid := auth\.uid\(\)/u,
    );
    expect(migration).toContain("encode(digest(original_value::text, 'sha256'), 'hex')");
    expect(migration).toContain("evidence.asserted_statement, evidence.asserted_value");
    expect(migration).toContain("Control-plane directives are never fact-confirmation evidence.");
    expect(migration).toContain("revoke insert, update, delete on table public.business_facts");
    expect(migration).toContain("revoke all on table public.business_memberships");
    expect(migration).not.toMatch(/record_user_correction_evidence\([^)]*reviewer/iu);
    expect(migration).not.toMatch(/resolve_product_claim_authority\([^)]*authority/iu);
  });

  it("makes external ingestion staging-only, scoped, bounded, and raw-body free", async () => {
    const [migration, websiteService, websitePipeline] = await Promise.all([
      source(migrationPath),
      source("lib/product-brain/website-service.ts"),
      source("lib/product-brain/v0.1.1/website-ingestion.mjs"),
    ]);
    expect(migration).toContain("The ingestion item is not available to this actor.");
    expect(migration).toContain("extraction_candidates_no_directive_payload");
    expect(migration).toContain("'authority', 'approved', 'approval', 'rights'");
    expect(migration).toContain("ingestion_items_active_url_hash_idx");
    expect(migration).toContain("not (metadata ? 'raw_html')");
    expect(websiteService).toContain("The extraction code never receives a database client.");
    expect(websiteService).toContain("promotion_blocked: true");
    expect(websiteService).not.toContain("service_role");
    expect(websitePipeline).toContain("PRODUCT_BRAIN_V011_WEBSITE_MAX_PAGES = 25");
    expect(websitePipeline).toContain('status: "UNCHANGED_SKIP"');
    expect(websitePipeline).toContain("raw_html_retained: false");
  });

  it("loads query-specific private context and release-gated global Professional evidence", async () => {
    const [migration, serverBuilder] = await Promise.all([
      source(migrationPath),
      source("lib/product-brain/server-context-builder.ts"),
    ]);
    expect(migration).toContain("create function public.load_product_brain_context(");
    expect(migration).toMatch(
      /create function public\.load_product_brain_context\([\s\S]*?security invoker/iu,
    );
    expect(migration).toContain("fact.search_document @@ search_query");
    expect(migration).toContain("unknown_record.blocks_decisions");
    expect(migration).toContain("claim.professional_release_id = active_release.id");
    expect(migration).toContain("source.rights_status not in");
    expect(migration).toContain("scope = 'GLOBAL'::public.knowledge_scope");
    expect(serverBuilder).toContain('import "server-only"');
    expect(serverBuilder).toContain("requireUser()");
    expect(serverBuilder).toContain('rpc("load_product_brain_context"');
    expect(serverBuilder).toContain("createTrustedProductContextBuilder");
    expect(serverBuilder).toContain("resolveRoutePlan");
    expect(serverBuilder).toContain(".strict()");
    expect(serverBuilder).not.toMatch(/interface BuildProductContextInput\s*\{[^}]*tenantId/iu);
    expect(serverBuilder).not.toMatch(
      /interface BuildProductContextInput\s*\{[^}]*professionalRelease/iu,
    );
  });

  it("removes ordinary request paths that used to claim a fact was confirmed", async () => {
    const [actions, page] = await Promise.all([
      source("app/(protected)/app/actions.ts"),
      source("app/(protected)/app/businesses/[businessId]/memory/page.tsx"),
    ]);
    expect(actions).not.toContain("addBusinessFactAction");
    expect(actions).not.toContain("supersedeBusinessFactAction");
    expect(actions).not.toContain("reviewBusinessHypothesisAction");
    expect(actions).toContain("reviewProductCandidateAction");
    expect(page).not.toContain("Add confirmed business fact");
    expect(page).toContain("Reviewed website text still remains");
    expect(page).toContain("What I still need");
  });
});
