import { describe, expect, it, vi } from "vitest";
import { mkdtemp, readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
vi.mock("server-only", () => ({}));
import { CreativeBlobStore } from "@/lib/creative/blob-store";
import {
  attachCreative,
  processCreativeJob,
  validateJob,
  type CreativeWorkerStore,
} from "@/lib/creative/worker";
import { currentVersion } from "@/lib/execution/contracts";
import { applyCommand, hasApproval } from "@/lib/execution/workflow";
import { executeStoredCommand } from "@/lib/execution/service";
import { qualityChecks } from "@/lib/creative/contracts";
import { creativeJob, actor } from "./fixtures";
describe("connected private creative worker", () => {
  it("rejects fabricated receipts submitted through the normal work editor", async () => {
    const fixture = JSON.parse(await readFile("reports/creative-pilot/fixture-work.json", "utf8"));
    const job = creativeJob(),
      plan = structuredClone(currentVersion(job.work!).plan),
      persist = vi.fn();
    plan.assets[0].creative!.receipt = fixture.receipt;
    await expect(
      executeStoredCommand(
        { load: async () => ({ records: [job.work!], actor, archived: false }), persist },
        {
          id: job.record_id,
          revision: job.work!.revision,
          requestId: crypto.randomUUID(),
          command: { type: "edit", plan },
        },
        new Date().toISOString(),
      ),
    ).rejects.toThrow(/Only the creative worker/);
    expect(persist).not.toHaveBeenCalled();
  });
  it("finishes without browser requests, links real artifacts, rejects duplicate dispatch and requires exact review", async () => {
    let job = creativeJob();
    const original = structuredClone(job);
    const dir = await mkdtemp(path.join(os.tmpdir(), "creative-fixture-")),
      blobs = new CreativeBlobStore(dir);
    let claims = 0;
    const store: CreativeWorkerStore = {
      read: async () => structuredClone(job),
      claim: async (_, lease) => {
        if (job.status !== "queued") throw new Error("already leased");
        claims++;
        job = { ...job, status: "running", lease_id: lease };
        return structuredClone(job);
      },
      finish: async (_, lease, receipt, record) => {
        expect(lease).toBe(job.lease_id);
        job = { ...job, status: "completed", receipt, work: record };
        return structuredClone(job);
      },
      fail: async (_, __, unknown, note) => {
        job = { ...job, status: unknown ? "unknown" : "blocked", note };
        return job;
      },
    };
    expect(await processCreativeJob(job.id, { store, blobs })).toMatchObject({
      status: "completed",
    });
    expect((await processCreativeJob(job.id, { store, blobs })).status).toBe("completed");
    expect(claims).toBe(1);
    const receipt = job.receipt!,
      output = job.work!;
    expect(currentVersion(output).number).toBe(2);
    expect(output.state).toBe("draft");
    expect(hasApproval(output, "creative")).toBe(false);
    expect(receipt.outputs.map((o) => o.mime)).toEqual(["image/svg+xml", "image/png"]);
    const png = await blobs.get(actor, receipt.outputs[1]);
    expect(png.length).toBeGreaterThan(1000);
    await expect(
      blobs.get({ ...actor, businessId: crypto.randomUUID() }, receipt.outputs[1]),
    ).rejects.toThrow();
    let reviewed = applyCommand(
      output,
      { type: "request_review", reviewType: "creative" },
      actor,
      output.id,
      crypto.randomUUID(),
      new Date().toISOString(),
    );
    const review = {
      type: "review" as const,
      reviewType: "creative" as const,
      decision: "approved" as const,
      notes: "Synthetic inspection only",
      conditions: "",
    };
    expect(() =>
      applyCommand(
        reviewed,
        review,
        actor,
        output.id,
        crypto.randomUUID(),
        new Date().toISOString(),
      ),
    ).toThrow(/Inspect readability/);
    reviewed = applyCommand(
      reviewed,
      { ...review, creativeChecks: [...qualityChecks] },
      actor,
      output.id,
      crypto.randomUUID(),
      new Date().toISOString(),
    );
    expect(hasApproval(reviewed, "creative")).toBe(true);
    const changed = applyCommand(
      reviewed,
      { type: "edit", plan: { ...currentVersion(reviewed).plan, title: "Changed copy" } },
      actor,
      output.id,
      crypto.randomUUID(),
      new Date().toISOString(),
    );
    expect(hasApproval(changed, "creative")).toBe(false);
    if (process.env.WRITE_CREATIVE_FIXTURE === "1") {
      const root = path.join(process.cwd(), "reports/creative-pilot");
      await mkdir(root, { recursive: true });
      await writeFile(
        path.join(root, "fixture-work.json"),
        JSON.stringify(
          {
            provenance:
              "Synthetic fixture. Real deterministic SVG/PNG; no live provider call or commercial outcome.",
            original,
            attached: output,
            receipt,
          },
          null,
          2,
        ),
      );
      await writeFile(path.join(root, "fixture.svg"), await blobs.get(actor, receipt.outputs[0]));
      await writeFile(path.join(root, "fixture.png"), png);
    }
  });
  it("rejects foreign assets and source/version mismatches", () => {
    const job = creativeJob();
    job.input_hash = "f".repeat(64);
    expect(() => validateJob(job)).toThrow(/changed/);
    const other = creativeJob();
    other.work!.businessId = crypto.randomUUID();
    expect(() => validateJob(other)).toThrow(/version changed/);
  });
  it("cancellation prevents production and a stale lease cannot attach output", async () => {
    const job = { ...creativeJob(), status: "cancelled" as const },
      claim = vi.fn();
    const store = { read: async () => job, claim } as unknown as CreativeWorkerStore;
    const blobs = new CreativeBlobStore(await mkdtemp(path.join(os.tmpdir(), "creative-cancel-")));
    expect((await processCreativeJob(job.id, { store, blobs })).status).toBe("cancelled");
    expect(claim).not.toHaveBeenCalled();
    job.work!.versions[0].number = 2;
    expect(() => attachCreative(job, {} as never, new Date().toISOString())).toThrow(
      /Invalid execution trace|version changed/,
    );
  });
  it("the browser only observes persisted judgment instead of driving inference", async () => {
    const source = await readFile(
      path.join(process.cwd(), "components/operator/judgment-workspace.tsx"),
      "utf8",
    );
    expect(source).not.toContain("i < 12");
    expect(source).toContain('cache: "no-store"');
  });
});
