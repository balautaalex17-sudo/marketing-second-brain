// Local disposable PostgreSQL only. Never reads .env, a DATABASE_URL, or production credentials.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import net from "node:net";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const runtime = path.resolve(os.homedir(), ".cache/second-brain-db-test");
const require = createRequire(path.join(runtime, "package.json"));
const { Client } = require("pg");
const bin = path.join(runtime, "node_modules/@embedded-postgres/windows-x64/native/bin");
const dir = fs.mkdtempSync(path.join(runtime, "judgment-disposable-"));
const report = {
  kind: "disposable PostgreSQL 17; Auth identity functions are local fixtures, not Supabase Auth runtime",
  startedAt: new Date().toISOString(),
  migrations: [],
  checks: [],
  status: "running",
};
const execute = (name, args) => {
  const r = spawnSync(path.join(bin, `${name}.exe`), args, {
    encoding: "utf8",
    windowsHide: true,
    timeout: 60000,
  });
  if (r.status !== 0) throw new Error(`${name}: ${r.error?.message ?? r.stderr ?? r.stdout}`);
  return r.stdout;
};
const listener = net.createServer();
await new Promise((resolve) => listener.listen(0, "127.0.0.1", resolve));
const port = listener.address().port;
await new Promise((resolve) => listener.close(resolve));
let started = false,
  db;
const check = async (name, fn) => {
  await fn();
  report.checks.push(name);
  console.log(`PASS ${name}`);
};
try {
  execute("initdb", ["-D", dir, "-U", "postgres", "-A", "trust", "--encoding=UTF8", "--locale=C"]);
  execute("pg_ctl", [
    "-D",
    dir,
    "-l",
    path.join(dir, "postgres.log"),
    "-o",
    `-p ${port} -h 127.0.0.1`,
    "-w",
    "start",
  ]);
  started = true;
  db = new Client({ host: "127.0.0.1", port, user: "postgres", database: "postgres" });
  await db.connect();
  await db.query(`create role anon nologin;create role authenticated nologin;create role service_role nologin bypassrls;
 create schema auth;create schema extensions;create extension pgcrypto with schema extensions;
 create table auth.users(id uuid primary key,instance_id uuid,aud text,role text,email text,encrypted_password text,email_confirmed_at timestamptz,raw_app_meta_data jsonb default '{}',raw_user_meta_data jsonb default '{}',created_at timestamptz default now(),updated_at timestamptz default now());
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth,public,extensions to anon,authenticated,service_role;grant execute on function auth.uid() to anon,authenticated,service_role;
 alter default privileges in schema public grant all on tables to service_role;
 alter default privileges in schema public grant all on sequences to service_role;`);
  for (const filename of fs
    .readdirSync(path.join(root, "supabase/migrations"))
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    try {
      await db.query(fs.readFileSync(path.join(root, "supabase/migrations", filename), "utf8"));
      report.migrations.push(filename);
    } catch (e) {
      throw new Error(`Migration ${filename}: ${e.message}`, { cause: e });
    }
  }
  console.log(`Applied ${report.migrations.length} exact migration files to a new local database.`);
  const seed = fs.readFileSync(
    path.join(root, "supabase/tests/013_execution_workspace.test.sql"),
    "utf8",
  );
  const fixture = seed
    .slice(seed.indexOf("insert into auth.users"), seed.indexOf("select ok("))
    .replace(/(insert into public\.business_memberships[\s\S]*?);/, "$1 on conflict do nothing;");
  await db.query(fixture);
  const actor = "e1000000-0000-4000-8000-000000000001",
    viewer = "e1000000-0000-4000-8000-000000000003",
    business = "e3000000-0000-4000-8000-000000000001",
    otherBusiness = "e3000000-0000-4000-8000-000000000002",
    tenant = "e2000000-0000-4000-8000-000000000001";
  const policy = {
    version: 1,
    enabled: true,
    consentVersion: "synthetic-test-consent",
    approvedModels: ["fixture-model"],
    maxRunMicrousd: 100000,
    dailyMicrousd: 150000,
    maxCalls: 4,
    maxResearch: 2,
    deadlineSeconds: 600,
    memoryMaxAgeDays: 30,
  };
  await db.query(
    "insert into public.ai_judgment_policies(business_id,tenant_id,policy) values($1,$2,$3)",
    [business, tenant, policy],
  );
  const revisions = await db.query(
    "select revision::text from experiment_ledger_private.product_decision_revisions where business_id=$1",
    [business],
  );
  const professional = (
    await db.query(
      "select revision::text from experiment_ledger_private.professional_decision_revision where singleton",
    )
  ).rows[0].revision;
  const makeRun = (id) => ({
    version: "marketing-judgment.v1",
    id,
    operationId: id,
    actorId: actor,
    businessId: business,
    tenantId: tenant,
    revision: 0,
    question: "Which customer friction should be investigated?",
    status: "active",
    phase: "diagnose",
    spentMicrousd: 0,
    calls: [],
    proposal: null,
    preparedRecordId: null,
    ledgerExperimentId: null,
    policy,
    context: {
      executionRevision: "0",
      sourceRevisions: { product: revisions.rows[0].revision, professional },
    },
    createdAt: new Date().toISOString(),
    deadline: new Date(Date.now() + 600000).toISOString(),
    supersedesRunId: null,
  });
  const runId = "e4000000-0000-4000-8000-000000000010",
    r = makeRun(runId);
  const rpc = async (
    client,
    actorId,
    op,
    runId,
    revision = 0,
    lease = null,
    run = null,
    record = null,
  ) =>
    (
      await client.query("select public.mutate_ai_judgment($1,$2,$3,$4,$5,$6,$7,$8) as run", [
        actorId,
        business,
        runId,
        op,
        revision,
        lease,
        run,
        record,
      ])
    ).rows[0].run;
  const service = async (client) =>
    client.query(
      "set role service_role;select set_config('request.jwt.claim.role','service_role',false)",
    );
  await check("all judgment tables enforce RLS", async () => {
    const result = await db.query(
      "select relrowsecurity from pg_class where oid in ('public.ai_judgment_runs'::regclass,'public.ai_judgment_history'::regclass,'public.ai_judgment_policies'::regclass)",
    );
    assert.equal(result.rows.length, 3);
    assert(result.rows.every((r) => r.relrowsecurity));
  });
  await check("anonymous and authenticated clients cannot dispatch trusted mutations", async () => {
    for (const role of ["anon", "authenticated"]) {
      assert.equal(
        (
          await db.query(
            "select has_function_privilege($1,'public.mutate_ai_judgment(uuid,uuid,uuid,text,integer,uuid,jsonb,jsonb)','execute') as allowed",
            [role],
          )
        ).rows[0].allowed,
        false,
      );
    }
  });
  await service(db);
  await check("viewer cannot create a reasoning run", async () => {
    await assert.rejects(rpc(db, viewer, "begin", runId, 0, null, r), (e) => e.code === "42501");
  });
  await check("authoritative run and immutable history persist", async () => {
    const result = await rpc(db, actor, "begin", runId, 0, null, r);
    assert.equal(result.revision, 1);
    assert.equal(result.status, "active");
  });
  await check("same operation replays without duplicate charge", async () => {
    assert.equal((await rpc(db, actor, "begin", runId, 0, null, r)).revision, 1);
    const total = await db.query(
      "select count(*)::int as count,sum(held_microusd)::int as held from public.ai_judgment_runs",
    );
    assert.deepEqual(total.rows[0], { count: 1, held: 100000 });
  });
  await check("different input cannot reuse operation identity", async () => {
    await assert.rejects(
      rpc(db, actor, "begin", runId, 0, null, { ...r, question: "different question" }),
      (e) => e.code === "40001",
    );
  });
  await check("daily budget blocks another reservation", async () => {
    const id = "e4000000-0000-4000-8000-000000000011";
    await assert.rejects(
      rpc(db, actor, "begin", id, 0, null, makeRun(id)),
      (e) => e.code === "22023",
    );
  });
  await db.query("reset role;set role authenticated");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [viewer]);
  await check("viewer reads only its business's run", async () => {
    assert.equal(
      (await db.query("select count(*)::int as count from public.ai_judgment_runs")).rows[0].count,
      1,
    );
    assert.equal(
      (await db.query("select public.load_ai_judgment_workspace($1) as workspace", [otherBusiness]))
        .rows[0].workspace.runs.length,
      0,
    );
  });
  await check("direct edits cannot forge reasoning or approvals", async () => {
    await assert.rejects(
      db.query("update public.ai_judgment_runs set status='ready_for_review'"),
      (e) => e.code === "42501",
    );
  });
  await db.query("reset role");
  await service(db);
  const lease = "e5000000-0000-4000-8000-000000000010";
  const second = new Client({ host: "127.0.0.1", port, user: "postgres", database: "postgres" });
  await second.connect();
  await service(second);
  try {
    await check("two sessions cannot claim the same task", async () => {
      const results = await Promise.allSettled([
        rpc(db, actor, "claim", runId, 1, lease),
        rpc(second, actor, "claim", runId, 1, "e5000000-0000-4000-8000-000000000011"),
      ]);
      const reasons = results
        .filter((r) => r.status === "rejected")
        .map((r) => r.reason.message)
        .join("; ");
      assert.equal(results.filter((r) => r.status === "fulfilled").length, 1, reasons);
      assert.equal(results.filter((r) => r.status === "rejected").length, 1);
    });
  } finally {
    await second.end();
  }
  const realLease = (
    await db.query("select lease_id from public.ai_judgment_runs where id=$1", [runId])
  ).rows[0].lease_id;
  await check("wrong lease cannot finish another task", async () => {
    await assert.rejects(
      rpc(db, actor, "finish", runId, 1, "e5000000-0000-4000-8000-000000000099", {
        ...r,
        status: "ready_for_review",
      }),
      (e) => e.code === "40001",
    );
  });
  await check("cancellation persists while holding an uncertain charge", async () => {
    const cancelled = await rpc(db, actor, "cancel", runId);
    assert.equal(cancelled.status, "cancelled");
    assert.equal(
      (
        await db.query(
          "select held_microusd::int as held from public.ai_judgment_runs where id=$1",
          [runId],
        )
      ).rows[0].held,
      100000,
    );
    await assert.rejects(
      rpc(db, actor, "finish", runId, 1, realLease, { ...r, status: "ready_for_review" }),
      (e) => e.code === "40001",
    );
  });
  await check("history is append-only to the service role", async () => {
    await assert.rejects(
      db.query("update public.ai_judgment_history set run='{}'"),
      (e) => e.code === "42501",
    );
  });
  await db.query("reset role");
  await db.query("delete from public.business_memberships where user_id=$1", [viewer]);
  await db.query("set role authenticated");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [viewer]);
  await check("access revocation removes cached run reads", async () => {
    assert.equal(
      (await db.query("select count(*)::int as count from public.ai_judgment_runs")).rows[0].count,
      0,
    );
  });
  await db.query("reset role");
  policy.dailyMicrousd = 300000;
  await db.query("update public.ai_judgment_policies set policy=$1 where business_id=$2", [
    policy,
    business,
  ]);
  const specimen = JSON.parse(
    fs
      .readFileSync(path.join(root, "reports/ai-judgment/synthetic-loop.json"), "utf8")
      .replaceAll("10000000-0000-4000-8000-000000000001", tenant)
      .replaceAll("10000000-0000-4000-8000-000000000002", business)
      .replaceAll("10000000-0000-4000-8000-000000000004", actor),
  );
  const ready = specimen.run;
  ready.policy = policy;
  ready.context.sourceRevisions = { product: revisions.rows[0].revision, professional };
  ready.context.executionRevision = "0";
  ready.context.executionKey = createHash("sha256").update("[]").digest("hex");
  ready.deadline = new Date(Date.now() + 600000).toISOString();
  const initial = {
    ...ready,
    status: "active",
    phase: "diagnose",
    calls: [],
    proposal: null,
    assessment: null,
    spentMicrousd: 0,
    revision: 0,
  };
  await service(db);
  await check("a completed model step persists exact output and its charge", async () => {
    await rpc(db, actor, "begin", ready.id, 0, null, initial);
    await rpc(db, actor, "claim", ready.id, 1, lease);
    const result = await rpc(db, actor, "finish", ready.id, 1, lease, ready);
    assert.equal(result.status, "ready_for_review");
    assert.deepEqual(result.proposal, ready.proposal);
    assert.equal(result.spentMicrousd, ready.spentMicrousd);
  });
  await check("a forged Ledger confirmation cannot be linked", async () => {
    await assert.rejects(
      rpc(db, actor, "link_ledger", ready.id, 2, null, null, {
        experimentId: "e9000000-0000-4000-8000-000000000001",
        definitionHash: "f".repeat(64),
      }),
      (e) => e.code === "42501",
    );
  });
  const states = specimen.executionVersions,
    draft = states[0];
  await check(
    "the actual compiler draft and judgment link persist atomically and replay once",
    async () => {
      const prepared = await rpc(db, actor, "prepare", ready.id, 2, null, null, draft);
      assert.equal(prepared.preparedRecordId, draft.id);
      assert.equal((await rpc(db, actor, "prepare", ready.id, 3, null, null, draft)).revision, 3);
      const saved = (
        await db.query("select record from public.execution_workspace_records where id=$1", [
          draft.id,
        ])
      ).rows[0].record;
      assert.deepEqual(saved, draft);
      assert.equal(saved.reviews.length, 0);
      assert.equal(saved.attempts.length, 0);
    },
  );
  const save = async (record) =>
    (
      await db.query(
        "select public.save_execution_workspace_record($1,$2,$3,$4,$5,$6,$7) as record",
        [tenant, business, actor, record.id, record.revision - 1, record.events.at(-1).id, record],
      )
    ).rows[0].record;
  for (const state of states.slice(1)) {
    if (state.events.at(-1).action === "start") {
      await check(
        "consent revoked after review prevents actual execution persistence",
        async () => {
          await db.query(
            "update public.ai_judgment_policies set policy=jsonb_set(policy,'{enabled}','false') where business_id=$1",
            [business],
          );
          await assert.rejects(save(state), (e) => e.code === "42501");
          await db.query("update public.ai_judgment_policies set policy=$1 where business_id=$2", [
            policy,
            business,
          ]);
        },
      );
      await check(
        "source revision changed after review prevents actual execution persistence",
        async () => {
          await db.query("reset role");
          await db.query(
            "update experiment_ledger_private.product_decision_revisions set revision=revision+1 where business_id=$1",
            [business],
          );
          await service(db);
          await assert.rejects(save(state), (e) => e.code === "40001");
          await db.query("reset role");
          await db.query(
            "update experiment_ledger_private.product_decision_revisions set revision=revision-1 where business_id=$1",
            [business],
          );
          await service(db);
        },
      );
    }
    await save(state);
  }
  await check(
    "actual workflow versions persist through guided delivery, result review, and learning review",
    async () => {
      const saved = (
        await db.query("select record from public.execution_workspace_records where id=$1", [
          draft.id,
        ])
      ).rows[0].record;
      assert.deepEqual(saved, states.at(-1));
      assert.equal(saved.state, "completed");
      assert.equal(saved.attempts[0].confirmation, "operator_reported");
      assert.equal(saved.learnings[0].promotionState, "reviewed_local_candidate");
      assert.equal(
        (
          await db.query(
            "select count(*)::int as n from public.execution_workspace_revisions where record_id=$1",
            [draft.id],
          )
        ).rows[0].n,
        states.length,
      );
    },
  );
  report.syntheticLoopProvenance = specimen.provenance;
  report.persistedExecutionVersions = states.length;
  if (process.env.VERIFY_RESEARCH_DB === "1") {
    const { verifyResearchDatabase } = await import("./verify-research-engine-db.mjs");
    await verifyResearchDatabase({ db, check });
  }
  if (process.env.VERIFY_CREATIVE_DB === "1") {
    const { verifyCreativeDatabase } = await import("./verify-creative-db.mjs");
    await verifyCreativeDatabase({ db, Client, port, root, check });
  }
  report.status = "passed";
  if (process.env.VERIFY_PROFILE_DB === "1") {
    const { verifyProfileDatabase } = await import("./verify-profile-db.mjs");
    await verifyProfileDatabase({ db, root, check });
  }
} catch (error) {
  report.status = "failed";
  report.error = error.message;
  console.error(error.message);
  process.exitCode = 1;
} finally {
  if (db) await db.end();
  if (started) {
    try {
      execute("pg_ctl", ["-D", dir, "-m", "fast", "-w", "stop"]);
      report.serverStopped = true;
    } catch (error) {
      report.stopError = error.message;
      process.exitCode = 1;
    }
  }
  report.completedAt = new Date().toISOString();
  report.disposableDirectory = dir;
  const output = path.join(root, "reports/ai-judgment");
  fs.mkdirSync(output, { recursive: true });
  fs.writeFileSync(
    path.join(output, "database-verification.json"),
    JSON.stringify(report, null, 2) + "\n",
  );
}
