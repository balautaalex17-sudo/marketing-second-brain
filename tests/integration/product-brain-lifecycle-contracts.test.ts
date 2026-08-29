import { readFile } from "node:fs/promises";
import path from "node:path";

import { describe, expect, it } from "vitest";

const migrationPath = path.join(
  process.cwd(),
  "supabase/migrations/20260829193000_product_brain_export_and_erasure.sql",
);

async function migration() {
  return (await readFile(migrationPath, "utf8")).replace(/\s+/g, " ").toLowerCase();
}

describe("Product Brain export and erasure database contracts", () => {
  it("keeps export and erasure authority in security-definer RPCs", async () => {
    const sql = await migration();
    expect(sql).toContain("security definer");
    expect(sql).toContain("array['owner', 'admin']::public.tenant_role[]");
    expect(sql).toContain("array['owner']::public.tenant_role[]");
    expect(sql).toContain(
      "grant execute on function public.export_product_brain_business(uuid) to authenticated",
    );
    expect(sql).toContain(
      "grant execute on function public.erase_product_brain_business(uuid, text) to authenticated",
    );
    expect(sql).toContain("p_confirmation <> 'delete ' || p_business_id::text");
  });

  it("uses a private transaction authorization for append-only evidence deletion", async () => {
    const sql = await migration();
    expect(sql).toContain("product_brain_private.business_erasure_authorizations");
    expect(sql).toContain("authz.transaction_id = txid_current()");
    expect(sql).toContain("authz.actor_user_id = auth.uid()");
    expect(sql).toContain(
      "revoke all on table product_brain_private.business_erasure_authorizations",
    );
  });

  it("covers Product Brain content and provenance in export and deletion", async () => {
    const sql = await migration();
    for (const table of [
      "business_facts",
      "business_hypotheses",
      "business_unknowns",
      "business_directives",
      "business_evidence",
      "extraction_candidates",
      "ingestion_runs",
      "ingestion_run_pages",
      "ingestion_items",
      "source_versions",
      "product_brain_route_plan_tickets",
    ]) {
      expect(sql).toContain(`public.${table}`);
    }
  });

  it("retains and minimizes audit records instead of deleting them", async () => {
    const sql = await migration();
    expect(sql).toContain("set actor_user_id = null, entity_id = null, request_id = null");
    expect(sql).toContain("'erasure_status', 'business_content_removed'");
    expect(sql).toContain("'security_accountability_and_legal_defense'");
    expect(sql).not.toContain("delete from public.audit_logs");
  });
});
