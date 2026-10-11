import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const source = (relativePath: string) => readFile(path.join(projectRoot, relativePath), "utf8");

describe("Product Brain Candidate.5 implementation contracts", () => {
  it("keeps the Candidate.5 pgTAP plan aligned with all database assertions", async () => {
    const sql = await source("supabase/tests/005_product_brain_candidate_5_hardening.test.sql");
    const plan = Number(sql.match(/select plan\((\d+)\);/u)?.[1]);
    const assertions = sql.match(/\b(?:ok|is|isnt|throws_ok)\s*\(/gu) ?? [];

    expect(plan).toBe(74);
    expect(assertions).toHaveLength(plan);
    expect(sql).toContain("tenant revocation cascades away the business membership");
    expect(sql).toContain("a 26-page batch is rejected at the database boundary");
    expect(sql).toContain("an idempotency key cannot alias a different website request");
    expect(sql).toContain("unchanged confirmation creates USER_CONFIRMATION evidence");
    expect(sql).toContain("wrong-release related content is withheld from the packet");
    expect(sql).toContain("related claim cannot bypass its independent evidence gate");
    expect(sql).toContain("authenticated callers cannot forge route arrays");
    expect(sql).toContain("rollback;");
  });

  it("adds actor-bound business roles and separately authorized fact promotion", async () => {
    const migration = await source(
      "supabase/migrations/20260828211632_product_brain_candidate_5_hardening.sql",
    );

    for (const functionName of [
      "add_business_member",
      "change_business_member_role",
      "remove_business_member",
      "confirm_product_fact_from_evidence",
    ]) {
      expect(migration).toMatch(
        new RegExp(`create (?:or replace )?function public\\.${functionName}\\b`, "u"),
      );
    }
    expect(migration).toContain("actor_id uuid := auth.uid()");
    expect(migration).toContain("add value if not exists 'USER_CONFIRMATION'");
    expect(migration).toContain("AUTHENTICATED_USER_CONFIRMATION");
    expect(migration).toContain("security definer");
    expect(migration).toContain("set search_path = ''");
    expect(migration).toMatch(
      /grant execute on function[\s\S]{0,1000}public\.add_business_member[\s\S]{0,1000}to authenticated;/u,
    );
  });

  it("queues only a run ID and confines service-role work to narrow worker RPCs", async () => {
    const [eventContract, requestService, workerService, worker] = await Promise.all([
      source("lib/inngest/client.ts"),
      source("lib/product-brain/website-service.ts"),
      source("lib/product-brain/website-worker-service.ts"),
      source("workers/inngest/product-brain-website.ts"),
    ]);

    expect(eventContract).toContain("runId: z.string().uuid()");
    expect(requestService).toContain("create({ runId }, { id: runId })");
    expect(requestService).toContain('method: "USER_ATTESTED"');
    expect(requestService).toContain('status: "UNVERIFIED"');
    expect(requestService).not.toContain("service_role");
    expect(requestService).not.toContain("supabase/admin");
    expect(workerService).toContain(
      "The worker may use service role only through these four narrow RPC calls.",
    );
    expect(workerService).toContain("promotion_blocked: true");
    expect(workerService).toContain("maxPages: 1");
    expect(worker).toContain('idempotency: "event.data.runId"');
    expect(worker).toContain("retries: 3");
  });

  it("uses one server-owned multi-problem route plan and gates related claims", async () => {
    const [migration, builder, router] = await Promise.all([
      source("supabase/migrations/20260828211632_product_brain_candidate_5_hardening.sql"),
      source("lib/product-brain/server-context-builder.ts"),
      source("lib/product-brain/professional-routing.ts"),
    ]);

    expect(migration).toContain("create function public.load_product_brain_context_v2");
    expect(migration).toContain("create function public.register_product_brain_route_plan");
    expect(migration).toContain("product_brain_route_plan_tickets_select_own_active");
    expect(migration).toContain("A valid server-owned route-plan ticket is required.");
    expect(migration).toContain("eligible_relationships as (");
    expect(migration).toContain("related_claim.professional_release_id = active_release_id");
    expect(builder).toContain('rpc("load_product_brain_context_v2"');
    expect(builder).toContain('rpc("register_product_brain_route_plan"');
    expect(builder).toContain("p_route_plan_id: routePlanId");
    expect(builder).toContain("assertRoutePlanMetadata(packet, routing)");
    expect(builder).toContain("relation.selected_record_id");
    expect(router).toContain("buildCanonicalRoutePlan");
    expect(router).toContain("route_plan_hash");
  });

  it("renders business-role, status, member, and fact-promotion controls", async () => {
    const page = await source("app/(protected)/app/businesses/[businessId]/memory/page.tsx");
    const legacy = await source(
      "app/(protected)/app/businesses/[businessId]/memory/legacy-memory.tsx",
    );

    expect(page).toContain("<LegacyMemory");
    expect(legacy).toContain("canManageKnowledge(businessMembership.role)");
    expect(legacy).not.toContain("canManageKnowledge(tenant.role)");
    expect(legacy).toContain("Reviewed evidence awaiting fact confirmation");
    expect(legacy).toContain("Business members");
    expect(legacy).toContain("Website ingestion status");
    expect(legacy).toContain("promotionEvidenceId");
  });
});
