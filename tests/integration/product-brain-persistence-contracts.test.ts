import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { parseCanonicalProductContextPacket } from "@/lib/product-brain/canonical-context-packet";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const migrationPath = "supabase/migrations/20260825103714_product_brain_persistence_and_rls.sql";
const hardeningMigrationPath =
  "supabase/migrations/20260825152000_product_brain_adversarial_hardening.sql";
const hostedCompatibilityMigrationPath =
  "supabase/migrations/20260825173000_product_brain_hosted_pgcrypto_compatibility.sql";
const liveVerificationMigrationPath =
  "supabase/migrations/20260825174500_product_brain_live_verification_fixes.sql";
const memorySubmissionCompatibilityMigrationPath =
  "supabase/migrations/20260825180000_product_brain_memory_submission_compatibility.sql";
const foreignKeyIndexMigrationPath =
  "supabase/migrations/20260825181500_product_brain_foreign_key_indexes.sql";
const source = (relativePath: string) => readFile(path.join(projectRoot, relativePath), "utf8");
const migrationSource = async () =>
  `${await source(migrationPath)}\n${await source(hardeningMigrationPath)}\n${await source(hostedCompatibilityMigrationPath)}\n${await source(liveVerificationMigrationPath)}\n${await source(memorySubmissionCompatibilityMigrationPath)}\n${await source(foreignKeyIndexMigrationPath)}`;

describe("Product Brain authoritative persistence contracts", () => {
  it("keeps the pgTAP plan aligned with all security assertions", async () => {
    const sql = await source("supabase/tests/004_product_brain_persistence_rls.test.sql");
    const plan = Number(sql.match(/select plan\((\d+)\);/u)?.[1]);
    const assertions = sql.match(/\b(?:ok|is|throws_ok)\s*\(/gu) ?? [];
    expect(plan).toBe(93);
    expect(assertions).toHaveLength(plan);
    expect(sql).toContain("same-tenant wrong-business staging write is denied");
    expect(sql).toContain("cross-tenant staging write is denied");
    expect(sql).toContain("caller cannot forge correction reviewer");
    expect(sql).toContain("control-plane directives can never be promoted");
    expect(sql).toContain("failed-run versions cannot cause an unchanged-content skip");
    expect(sql).toContain("candidate payload rejects nested raw HTML content");
    expect(sql).toContain("nested authority fixture cannot bypass candidate validation");
    expect(sql).toContain("changed page retires its old unreviewed candidates");
    expect(sql).toContain("changed page expires a confirmed fact");
    expect(sql).toContain("rollback;");
  });

  it("adds only the minimum typed Product model with business-level RLS", async () => {
    const migration = await migrationSource();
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
    const [migration, hardening, hostedCompatibility, liveVerification, memorySubmission] =
      await Promise.all([
        migrationSource(),
        source(hardeningMigrationPath),
        source(hostedCompatibilityMigrationPath),
        source(liveVerificationMigrationPath),
        source(memorySubmissionCompatibilityMigrationPath),
      ]);
    expect(migration).toMatch(
      /create function public\.record_user_correction_evidence\([\s\S]*?actor_id uuid := auth\.uid\(\)/u,
    );
    expect(migration).toContain("encode(digest(original_value::text, 'sha256'), 'hex')");
    expect(migration).toContain("evidence.asserted_statement, evidence.asserted_value");
    expect(migration).toContain("Control-plane directives are never fact-confirmation evidence.");
    expect(migration).toContain("revoke insert, update, delete on table public.business_facts");
    expect(migration).toContain("revoke all on table public.business_memberships");
    expect(migration).toContain("revoke all on function public.supersede_business_fact");
    expect(migration).toContain("HYPOTHESIS to FACT promotion requires");
    expect(hardening).not.toMatch(/grant execute[\s\S]*?to authenticated,\s*service_role/iu);
    expect(hardening).toMatch(
      /revoke all on function public\.is_business_member[\s\S]*?from service_role/iu,
    );
    expect(hostedCompatibility).toContain(
      "alter function public.record_user_correction_evidence(uuid, text, uuid, text, jsonb)",
    );
    expect(hostedCompatibility).toContain(
      "alter function public.load_product_brain_context(uuid, text, text, text, integer)",
    );
    expect(
      hostedCompatibility.match(/set search_path = public, extensions, pg_temp;/gu),
    ).toHaveLength(2);
    expect(hostedCompatibility).not.toMatch(/\bgrant\b/iu);
    expect(liveVerification).toContain(
      "Only a business owner or admin can transition business memory.",
    );
    expect(liveVerification).toContain(
      "websearch_to_tsquery('simple', btrim(p_task))\n    || websearch_to_tsquery",
    );
    expect(liveVerification).toContain("set search_path = public, extensions, pg_temp");
    expect(liveVerification).not.toMatch(/\bgrant\b/iu);
    expect(memorySubmission.match(/public\.can_submit_own_memory_draft/gu)).toHaveLength(3);
    expect(memorySubmission).toContain("review_status in ('DRAFT'::public.review_status");
    expect(memorySubmission).toContain("evidence_quality = 'UNVERIFIED'::public.evidence_quality");
    expect(memorySubmission).not.toContain("'APPROVED'::public.review_status");
    const foreignKeyIndexes = await source(foreignKeyIndexMigrationPath);
    expect(foreignKeyIndexes.match(/create index if not exists/gu)).toHaveLength(30);
    expect(foreignKeyIndexes).toContain("business_memberships_business_fk_idx");
    expect(foreignKeyIndexes).toContain("extraction_candidates_item_scope_fk_idx");
    expect(foreignKeyIndexes).toContain("professional_releases_approved_by_fk_idx");
    expect(migration).not.toMatch(/record_user_correction_evidence\([^)]*reviewer/iu);
    expect(migration).not.toMatch(/resolve_product_claim_authority\([^)]*authority/iu);
  });

  it("makes external ingestion staging-only, scoped, bounded, and raw-body free", async () => {
    const [migration, websiteService, websitePipeline] = await Promise.all([
      migrationSource(),
      source("lib/product-brain/website-service.ts"),
      source("lib/product-brain/v0.1.1/website-ingestion.mjs"),
    ]);
    expect(migration).toContain("The ingestion item is not available to this actor.");
    expect(migration).toContain("extraction_candidates_no_directive_payload");
    expect(migration).toContain("'authority', 'approved', 'approval', 'rights'");
    expect(migration).toContain("ingestion_items_active_url_hash_idx");
    expect(migration).toContain("not (metadata ? 'raw_html')");
    expect(migration).toContain(
      "create or replace function public.product_json_has_forbidden_keys",
    );
    expect(migration).toContain("ingestion_runs_no_nested_raw_body");
    expect(migration).toContain("extraction_candidates_no_nested_authority_payload");
    expect(migration).toContain("extraction_candidates_source_locator_is_not_body");
    expect(migration).toContain("and ingestion_run.status = 'SUCCEEDED'");
    expect(migration).toContain("set superseded_at = coalesce(superseded_at, now())");
    expect(migration).toContain(
      "Extraction can stage candidates only for an active ingestion item.",
    );
    expect(migration).toContain("retire_superseded_product_ingestion_item");
    expect(migration).toContain("set valid_until = now()");
    expect(migration).toContain("content_hash\n  ) values");
    expect(websiteService).toContain("The extraction code never receives a database client.");
    expect(websiteService).toContain("promotion_blocked: true");
    expect(websiteService).not.toContain("service_role");
    expect(websiteService).not.toContain("supabase/admin");
    expect(websitePipeline).toContain("PRODUCT_BRAIN_V011_WEBSITE_MAX_PAGES = 25");
    expect(websitePipeline).toContain('status: "UNCHANGED_SKIP"');
    expect(websitePipeline).toContain("raw_html_retained: false");
  });

  it("loads query-specific private context and release-gated global Professional evidence", async () => {
    const [migration, serverBuilder, packetContract] = await Promise.all([
      migrationSource(),
      source("lib/product-brain/server-context-builder.ts"),
      source("lib/product-brain/canonical-context-packet.ts"),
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
    expect(migration).toContain("claim_evidence.relationship = 'SUPPORTS'");
    expect(migration).toContain("claim.applicability -> 'problem_types'");
    expect(migration).toContain("claim.applicability -> 'lane_ids'");
    expect(migration).toContain("claim.applicability -> 'route_ids'");
    expect(migration).toContain("'problem_types', claim.problem_types");
    expect(migration).toContain("'kind', 'BUSINESS_EVIDENCE_CONFLICT'");
    expect(migration).toContain("'mandatory_truncated', false");
    expect(serverBuilder).toContain('import "server-only"');
    expect(serverBuilder).toContain("requireUser()");
    expect(serverBuilder).toContain('rpc("load_product_brain_context"');
    expect(serverBuilder).toContain("createTrustedProductContextBuilder");
    expect(serverBuilder).toContain("resolveRoutePlan");
    expect(serverBuilder).toContain("routeProfessionalPacket");
    expect(serverBuilder).toContain("allowedLaneIds");
    expect(serverBuilder).toContain("allowedRouteIds");
    expect(serverBuilder).toContain("parseCanonicalProductContextPacket");
    expect(packetContract).toContain("route_filter: professionalRouteFilterSchema");
    expect(packetContract).toContain("retrieval: recordSchema");
    expect(packetContract).toContain(".strict()");
    expect(serverBuilder).not.toMatch(/interface BuildProductContextInput\s*\{[^}]*tenantId/iu);
    expect(serverBuilder).not.toMatch(
      /interface BuildProductContextInput\s*\{[^}]*professionalRelease/iu,
    );
  });

  it("accepts the exact live RPC route filter and rejects packet drift", () => {
    const packet = {
      tenant_id: "00000000-0000-4000-8000-000000000001",
      business_id: "00000000-0000-4000-8000-000000000002",
      facts: [],
      hypotheses: [],
      directives: [],
      unknowns: [],
      decisions: [],
      conflicts: [],
      optional: [],
      evidenceItems: [],
      retrieval: { mandatory_truncated: false },
      professional: {
        release: null,
        rights: [],
        records: [],
        route_filter: {
          mode: "PROBLEM_TYPE_APPLICABILITY_REQUIRED",
          problem_type: "PRICING",
          route_compatible: true,
          omission_reason: null,
        },
      },
    };

    expect(parseCanonicalProductContextPacket(packet)).toEqual(packet);
    expect(() =>
      parseCanonicalProductContextPacket({
        ...packet,
        professional: { ...packet.professional, caller_release_override: true },
      }),
    ).toThrow();
  });

  it("removes ordinary request paths that used to claim a fact was confirmed", async () => {
    const [actions, page, legacy] = await Promise.all([
      source("app/(protected)/app/actions.ts"),
      source("app/(protected)/app/businesses/[businessId]/memory/page.tsx"),
      source("app/(protected)/app/businesses/[businessId]/memory/legacy-memory.tsx"),
    ]);
    expect(actions).not.toContain("addBusinessFactAction");
    expect(actions).not.toContain("supersedeBusinessFactAction");
    expect(actions).not.toContain("reviewBusinessHypothesisAction");
    expect(actions).toContain("reviewProductCandidateAction");
    expect(page).toContain("<LegacyMemory");
    expect(legacy).not.toContain("Add confirmed business fact");
    expect(legacy).toContain("Reviewed website text still remains");
    expect(legacy).toContain("What I still need");
  });
});
