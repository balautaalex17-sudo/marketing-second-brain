import { it, expect, vi } from "vitest";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { mkdtemp, readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
vi.mock("server-only", () => ({}));
import {
  processCreativeJob,
  type LoadedCreativeJob,
  type CreativeWorkerStore,
} from "@/lib/creative/worker";
import { CreativeBlobStore } from "@/lib/creative/blob-store";
import { sha256Canonical } from "@/lib/decision-context/v0/canonical";
import { creativeJob } from "./fixtures";

it.skipIf(!process.env.PILOT_DISPOSABLE_PG_PORT)(
  "closes the browser, recovers the durable queue, renders SVG, and persists an exact unapproved version in disposable PostgreSQL",
  async () => {
    const port = Number(process.env.PILOT_DISPOSABLE_PG_PORT);
    if (
      !Number.isInteger(port) ||
      port < 1024 ||
      port > 65535 ||
      !process.env.PILOT_DISPOSABLE_GUARD
    )
      throw new Error("Disposable fixture connection required");
    const require = createRequire(
      path.join(os.homedir(), ".cache/second-brain-db-test/package.json"),
    );
    const { Client } = require("pg");
    const db = new Client({ host: "127.0.0.1", port, user: "postgres", database: "postgres" });
    await db.connect();
    const browser = await chromium.launch({ headless: true });
    const original = creativeJob(),
      id = crypto.randomUUID();
    const work = structuredClone(original.work!);
    work.id = id;
    work.events[0].id = id;
    work.events[0].recordId = id;
    work.versions[0].id = `${id}:v1`;
    const query = async (sql: string, values: unknown[] = []) =>
      (await db.query(sql, values)).rows[0]?.value;
    let jobId = "";
    const server = createServer(async (request, response) => {
      if (request.method === "POST" && request.url === "/queue") {
        const job = await query(
          "select public.queue_creative_job($1,$2,$3,$4,1,$5,0,null) as value",
          [
            original.actor_id,
            original.business_id,
            id,
            original.asset_id,
            sha256Canonical(original.input),
          ],
        );
        jobId = job.id;
        response.end(JSON.stringify({ id: job.id }));
      } else {
        response.setHeader("Content-Type", "text/html");
        response.end(
          "<button onclick=\"fetch('/queue',{method:'POST'}).then(r=>r.json()).then(j=>document.body.dataset.job=j.id)\">Queue private fixture</button>",
        );
      }
    });
    try {
      expect(await query("select marker as value from public.pilot_disposable_guard")).toBe(
        process.env.PILOT_DISPOSABLE_GUARD,
      );
      await db.query("set role service_role");
      await query("select public.save_execution_workspace_record($1,$2,$3,$4,0,$4,$5) as value", [
        original.tenant_id,
        original.business_id,
        original.actor_id,
        id,
        work,
      ]);
      await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
      const address = server.address();
      if (!address || typeof address === "string") throw new Error("Missing local fixture address");
      const page = await browser.newPage();
      await page.goto(`http://127.0.0.1:${address.port}`);
      await page.getByRole("button").click();
      await page.waitForFunction(() => !!document.body.dataset.job);
      await browser.close();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      const pending = await query("select public.pending_creative_judgment_tasks() as value");
      expect(pending.creatives).toContain(jobId);
      const rpc = (
        operation: string,
        lease: string | null = null,
        receipt: unknown = null,
        record: unknown = null,
        revision = 0,
      ): Promise<LoadedCreativeJob> =>
        query("select public.worker_creative_job($1,$2,$3,$4,$5,$6) as value", [
          jobId,
          operation,
          lease,
          receipt,
          record,
          revision,
        ]);
      const store: CreativeWorkerStore = {
        read: () => rpc("read"),
        claim: (_, lease) => rpc("claim", lease),
        finish: (_, lease, receipt, record, revision) =>
          rpc("finish", lease, receipt, record, revision),
        fail: (_, lease, unknown) => rpc(unknown ? "unknown" : "blocked", lease),
      };
      const blobs = new CreativeBlobStore(
        await mkdtemp(path.join(os.tmpdir(), "closed-browser-creative-")),
      );
      expect((await processCreativeJob(jobId, { store, blobs })).status).toBe("completed");
      expect((await processCreativeJob(jobId, { store, blobs })).status).toBe("completed");
      const stored = await query(
        "select record as value from public.execution_workspace_records where id=$1",
        [id],
      );
      expect(stored.state).toBe("draft");
      expect(stored.versions).toHaveLength(2);
      expect(stored.reviews).toEqual([]);
      const receipt = stored.versions[1].plan.assets[0].creative.receipt;
      expect(receipt.jobId).toBe(jobId);
      expect(receipt.outputs.map((blob: { mime: string }) => blob.mime)).toEqual([
        "image/svg+xml",
        "image/png",
      ]);
      expect(
        (
          await blobs.get(
            { tenantId: original.tenant_id, businessId: original.business_id },
            receipt.outputs[1],
          )
        ).length,
      ).toBeGreaterThan(1000);
      const driver = await readFile("workers/inngest/creative-judgment.ts", "utf8");
      expect(driver).toContain("processCreativeJob");
    } finally {
      server.close();
      await browser.close();
      await db.end();
    }
  },
  60000,
);
