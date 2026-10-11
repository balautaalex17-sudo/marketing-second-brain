// Additional checks inside verify-ai-judgment-db.mjs's new loopback-only disposable database.
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
export async function verifyCreativeDatabase({ db, Client, port, root, check }) {
  const fixture = JSON.parse(
    fs.readFileSync(path.join(root, "reports/creative-pilot/fixture-work.json"), "utf8"),
  );
  const original = fixture.original,
    actor = original.actor_id,
    business = original.business_id,
    tenant = original.tenant_id;
  const call = async (sql, values = []) => (await db.query(sql, values)).rows[0]?.value;
  await db.query("reset role");
  await db.query("set role service_role");
  await call("select public.save_execution_workspace_record($1,$2,$3,$4,0,$4,$5) as value", [
    tenant,
    business,
    actor,
    original.record_id,
    original.work,
  ]);
  const queue = (cost = 0, settings = null) =>
    call("select public.queue_creative_job($1,$2,$3,$4,1,$5,$6,$7) as value", [
      actor,
      business,
      original.record_id,
      original.asset_id,
      original.input_hash,
      cost,
      settings,
    ]);
  let job;
  await check("creative jobs are persisted once for an exact work version", async () => {
    job = await queue();
    assert.equal(job.status, "queued");
    assert.equal((await queue()).id, job.id);
    assert.equal(
      (
        await db.query("select count(*)::int n from public.creative_jobs where record_id=$1", [
          original.record_id,
        ])
      ).rows[0].n,
      1,
    );
  });
  await check(
    "anonymous and authenticated roles cannot operate creative workers or write policies",
    async () => {
      for (const role of ["anon", "authenticated"]) {
        const privileges = (
          await db.query(
            "select has_function_privilege($1,'public.worker_creative_job(uuid,text,uuid,jsonb,jsonb,integer,text)','execute') as worker,has_table_privilege($1,'public.creative_policies','insert') as policy",
            [role],
          )
        ).rows[0];
        assert.equal(privileges.worker, false);
        assert.equal(privileges.policy, false);
      }
    },
  );
  await check(
    "creative RLS exposes only the current business and preserves audit reads",
    async () => {
      await db.query("set role authenticated");
      await db.query(
        "select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000002',false)",
      );
      assert.equal(
        (
          await call("select public.load_creative_jobs($1,$2) as value", [
            business,
            original.record_id,
          ])
        ).length,
        0,
      );
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [actor]);
      assert.equal(
        (
          await call("select public.load_creative_jobs($1,$2) as value", [
            business,
            original.record_id,
          ])
        ).length,
        1,
      );
      await db.query("reset role");
      await db.query("set role service_role");
    },
  );
  let lease;
  await check("two independent sessions cannot dispatch the same creative", async () => {
    const other = new Client({ host: "127.0.0.1", port, user: "postgres", database: "postgres" });
    await other.connect();
    try {
      await other.query("set role service_role");
      const leases = [randomUUID(), randomUUID()];
      const outcomes = await Promise.allSettled(
        [db, other].map((client, i) =>
          client.query("select public.worker_creative_job($1,'claim',$2) as value", [
            job.id,
            leases[i],
          ]),
        ),
      );
      assert.equal(outcomes.filter((r) => r.status === "fulfilled").length, 1);
      lease = leases[outcomes.findIndex((r) => r.status === "fulfilled")];
    } finally {
      await other.end();
    }
  });
  await check(
    "worker attaches the exact SVG and PNG receipt as an unapproved work version",
    async () => {
      const receipt = { ...fixture.receipt, jobId: job.id };
      const attached = JSON.parse(JSON.stringify(fixture.attached).replaceAll(original.id, job.id));
      // Fixture job UUID is also the workflow request/version identity.
      attached.versions.at(-1).plan.assets[0].creative.receipt = receipt;
      const result = await call(
        "select public.worker_creative_job($1,'finish',$2,$3,$4,1) as value",
        [job.id, lease, receipt, attached],
      );
      assert.equal(result.status, "completed");
      const stored = (
        await db.query("select record from public.execution_workspace_records where id=$1", [
          original.record_id,
        ])
      ).rows[0].record;
      assert.equal(stored.versions.length, 2);
      assert.equal(stored.state, "draft");
      assert.equal(stored.reviews.length, 0);
      assert.deepEqual(
        stored.versions.at(-1).plan.assets[0].creative.receipt.outputs,
        receipt.outputs,
      );
    },
  );
  async function anotherWork(engine = "svg", sources = []) {
    const record = structuredClone(original.work),
      id = randomUUID();
    record.id = id;
    record.events[0].id = id;
    record.events[0].recordId = id;
    record.versions[0].id = `${id}:v1`;
    record.versions[0].plan.assets[0].creative.input.sources = sources;
    if (engine !== "svg")
      record.versions[0].plan.assets[0].creative.input.spec = {
        engine,
        operation: "generate",
        prompt: "fixture",
        size: "1024x1024",
        quality: "low",
      };
    await call("select public.save_execution_workspace_record($1,$2,$3,$4,0,$4,$5) as value", [
      tenant,
      business,
      actor,
      id,
      record,
    ]);
    return id;
  }
  const admit = (id, cost = 0, settings = null) =>
    call("select public.queue_creative_job($1,$2,$3,'variant-a',1,$4,$5,$6) as value", [
      actor,
      business,
      id,
      "a".repeat(64),
      cost,
      settings,
    ]);
  await check("paid creative cannot reserve without an explicit policy", async () => {
    const id = await anotherWork("openai_image");
    await assert.rejects(admit(id, 10000, { version: "fixture-settings" }));
  });
  await check("foreign or expired source assets cannot enter a creative job", async () => {
    const source = {
      assetId: "capture",
      version: 1,
      tenantId: randomUUID(),
      businessId: business,
      validUntil: "2099-01-01T00:00:00Z",
    };
    await assert.rejects(admit(await anotherWork("svg", [source])));
    await assert.rejects(
      admit(
        await anotherWork("svg", [
          { ...source, tenantId: tenant, validUntil: "2020-01-01T00:00:00Z" },
        ]),
      ),
    );
  });
  await check("changed product evidence stops queued work without dispatch", async () => {
    const queued = await admit(await anotherWork());
    await db.query("reset role");
    await db.query(
      "update experiment_ledger_private.product_decision_revisions set revision=revision+1 where tenant_id=$1 and business_id=$2",
      [tenant, business],
    );
    await db.query("set role service_role");
    assert.equal(
      (await call("select public.worker_creative_job($1,'read') as value", [queued.id])).status,
      "blocked",
    );
  });
  await check(
    "cancelled and expired paid tasks keep their reservations across later jobs",
    async () => {
      const policy = {
        version: "fixture-policy",
        consent: "synthetic fixture only",
        validUntil: "2099-01-01T00:00:00Z",
        maxJobMicrousd: 10000,
        lifetimeMicrousd: 10000,
        allowedEngines: ["openai_image"],
        imageSettingsVersion: "fixture-settings",
        renderSettingsVersion: null,
      };
      await db.query(
        "insert into public.creative_policies(business_id,tenant_id,policy) values($1,$2,$3)",
        [business, tenant, policy],
      );
      const paid = await admit(await anotherWork("openai_image"), 10000, {
        version: "fixture-settings",
      });
      await call("select public.worker_creative_job($1,'claim',$2) as value", [
        paid.id,
        randomUUID(),
      ]);
      const cancelled = await call("select public.worker_creative_job($1,'cancel') as value", [
        paid.id,
      ]);
      assert.equal(cancelled.status, "cancelled");
      assert.equal(cancelled.held_microusd, 10000);
      await assert.rejects(
        admit(await anotherWork("openai_image"), 10000, { version: "fixture-settings" }),
      );
      const expiring = await admit(await anotherWork());
      await assert.rejects(
        call("select public.worker_creative_job($1,'claim',$2) as value", [
          expiring.id,
          randomUUID(),
        ]),
      );
      await db.query(
        "update public.creative_jobs set lease_until=now()-interval '1 second' where id=$1",
        [cancelled.id],
      );
      await call("select public.worker_creative_job($1,'claim',$2) as value", [
        expiring.id,
        randomUUID(),
      ]);
      await db.query(
        "update public.creative_jobs set lease_until=now()-interval '1 second' where id=$1",
        [expiring.id],
      );
      assert.equal(
        (await call("select public.worker_creative_job($1,'read') as value", [expiring.id])).status,
        "unknown",
      );
    },
  );
  await check(
    "the recovery scheduler discovers queued work after event delivery is lost",
    async () => {
      const queued = await admit(await anotherWork());
      const pending = await call("select public.pending_creative_judgment_tasks() as value");
      assert.ok(pending.creatives.includes(queued.id));
    },
  );
  await check(
    "browser-closed recovery executes the real creative worker against the disposable database",
    async () => {
      const guard = randomUUID();
      await db.query("reset role");
      await db.query("create table public.pilot_disposable_guard(marker text not null)");
      await db.query("insert into public.pilot_disposable_guard values($1)", [guard]);
      const child = spawnSync(
        process.execPath,
        [
          "node_modules/vitest/vitest.mjs",
          "run",
          "--configLoader",
          "runner",
          "tests/creative-pilot/browser-closed-db.test.ts",
        ],
        {
          cwd: root,
          windowsHide: true,
          encoding: "utf8",
          timeout: 90000,
          env: {
            ...process.env,
            PILOT_DISPOSABLE_PG_PORT: String(port),
            PILOT_DISPOSABLE_GUARD: guard,
          },
        },
      );
      if (child.status !== 0)
        throw new Error(`Browser-closed fixture failed: ${child.stdout} ${child.stderr}`);
      await db.query("set role service_role");
    },
  );
}
