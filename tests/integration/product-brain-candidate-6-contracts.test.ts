import { readFile } from "node:fs/promises";
import path from "node:path";

import { describe, expect, it } from "vitest";

const root = process.cwd();
const migrationPath = path.join(
  root,
  "supabase/migrations/20260829120000_product_brain_candidate_6_hardening.sql",
);

async function migration() {
  return (await readFile(migrationPath, "utf8")).replace(/\s+/g, " ").toLowerCase();
}

describe("Product Brain Candidate.6 database contracts", () => {
  it("makes ticket-bound v2 retrieval the only exposed context authority", async () => {
    const sql = await migration();
    expect(sql).toContain("alter function public.load_product_brain_context");
    expect(sql).toContain("set schema product_brain_private");
    expect(sql).toContain("revoke all on schema product_brain_private");
    expect(sql).toContain("grant execute on function public.load_product_brain_context_v2");
    expect(sql).toContain("to authenticated");
  });

  it("stores route request hashes and deterministically removes expired tickets", async () => {
    const sql = await migration();
    expect(sql).toContain("add column if not exists task_hash text");
    expect(sql).toContain("add column if not exists query_hash text");
    expect(sql).toContain("drop column if exists task");
    expect(sql).toContain("drop column if exists query");
    expect(
      sql.match(
        /delete from public\.product_brain_route_plan_tickets where expires_at <= now\(\)/g,
      ),
    ).toHaveLength(2);
  });

  it("requires a current lease for planning, heartbeat, checkpoint, retry, and finish", async () => {
    const sql = await migration();
    expect(sql).toContain("add column if not exists lease_token uuid");
    expect(sql).toContain("lease_expires_at > now()");
    expect(sql).toContain("product_brain_private.assert_worker_lease");
    expect(sql).toContain("plan_product_brain_website_ingestion_pages");
    expect(sql).toContain("heartbeat_product_brain_website_ingestion_run");
    expect(sql).toContain("checkpoint_product_brain_website_page_v2");
    expect(sql).toContain("finish_product_brain_website_ingestion_v2");
    expect(sql).toContain("from public, anon, authenticated, service_role; grant execute");
    const leaseGuard = sql.slice(
      sql.indexOf("product_brain_private.assert_worker_lease"),
      sql.indexOf("revoke all on function product_brain_private.assert_worker_lease"),
    );
    expect(leaseGuard).toContain("from public.businesses business");
    expect(leaseGuard).toContain("for update");
  });

  it("binds source-version identity to URL, content, and parser provenance", async () => {
    const sql = await migration();
    expect(sql).toContain("p_source_url || e'\\n' || p_content_hash || e'\\n' || parser_version");
    expect(sql).toContain("'reprocesses_source_version_id'");
    expect(sql).toContain("'version_identity_sha256'");
    expect(sql).toContain(
      "and item.source_url = p_source_url and item.content_hash = p_content_hash",
    );
  });

  it("serializes successful finish and retires only older changed-content history", async () => {
    const sql = await migration();
    const finishPosition = sql.indexOf(
      "create function public.finish_product_brain_website_ingestion_v2",
    );
    const statusPosition = sql.indexOf(
      "update public.ingestion_runs set status = final_status",
      finishPosition,
    );
    const retirePosition = sql.indexOf("update public.ingestion_items older_item", finishPosition);
    const retirement = sql.slice(retirePosition, retirePosition + 2400);
    expect(finishPosition).toBeGreaterThan(0);
    expect(statusPosition).toBeGreaterThan(finishPosition);
    expect(retirePosition).toBeGreaterThan(statusPosition);
    expect(retirement).toContain("newer_item.content_hash <> older_item.content_hash");
    expect(retirement).toContain("older_run.status = 'succeeded'");
  });

  it("fails fact authority closed across candidate, item, run, page, version, source, and actor", async () => {
    const sql = await migration();
    expect(sql).toContain("candidate.status not in");
    expect(sql).toContain("candidate.stale_at is not null");
    expect(sql).toContain(
      "source.rights_expires_at is not null and source.rights_expires_at <= now()",
    );
    expect(sql).toContain("and source.archived_at is null");
    expect(sql).not.toContain("update public.business_evidence evidence set expires_at");
    expect(sql).toContain("item.superseded_at is not null");
    expect(sql).toContain("parent_run.status <> 'succeeded'");
    expect(sql).toContain("page.state <> 'staged'");
    expect(sql).toContain("version.locator is distinct from item.source_url");
    expect(sql).toContain("source.rights_status in");
    expect(sql).toContain("array['owner', 'admin']");
  });

  it("serializes final-owner changes on the business row", async () => {
    const sql = await migration();
    const start = sql.indexOf("enforce_active_business_owner_invariant");
    const invariant = sql.slice(start, start + 2600);
    expect(invariant).toContain("from public.businesses business");
    expect(invariant).toContain("for update");
    expect(invariant).toContain("active business must retain at least one active owner");
  });

  it("keeps related evidence, rights, and stored relationship direction explicit", async () => {
    const sql = await migration();
    expect(sql).toContain("'stored_source_record_id'");
    expect(sql).toContain("'stored_target_record_id'");
    expect(sql).toContain("'selected_endpoint'");
    expect(sql).toContain("related_evidence_items");
    expect(sql).toContain("professional_rights || related_rights");
    expect(sql).not.toContain("consequential_actions_enabled', true");
  });
});
