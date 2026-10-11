// Disposable PostgreSQL verification. No network, credentials or hosted database connection.
// Run with PGLITE_TEST_MODULE pointing to an installed @electric-sql/pglite module.
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const modulePath = process.env.PGLITE_TEST_MODULE;
if (!modulePath)
  throw new Error(
    "Set PGLITE_TEST_MODULE to an installed PGlite entry point. This test never connects to hosted storage.",
  );
const { PGlite } = await import(pathToFileURL(modulePath).href);
const db = new PGlite();
const owner = "10000000-0000-4000-8000-000000000001";
const editor = "10000000-0000-4000-8000-000000000002";
const viewer = "10000000-0000-4000-8000-000000000003";
const outsider = "10000000-0000-4000-8000-000000000004";
const tenant = "20000000-0000-4000-8000-000000000001";
const business = "30000000-0000-4000-8000-000000000001";
const otherBusiness = "30000000-0000-4000-8000-000000000002";
let checks = 0;
async function denied(fn, pattern) {
  await assert.rejects(fn, pattern);
  checks++;
}
async function role(name, id) {
  await db.exec(
    `reset role; set role ${name}; select set_config('request.jwt.claim.sub','${id}',false);`,
  );
}
try {
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    create type public.tenant_role as enum ('owner','admin','editor','viewer');
    create table public.tenants(id uuid primary key);
    create table public.businesses(id uuid primary key,tenant_id uuid not null,archived_at timestamptz);
    create table public.tenant_memberships(tenant_id uuid,user_id uuid);
    create table public.business_memberships(tenant_id uuid,business_id uuid,user_id uuid,role public.tenant_role);
    create function public.has_business_role(t uuid,b uuid,roles public.tenant_role[]) returns boolean language sql stable security invoker as $$
      select exists(select 1 from public.business_memberships bm join public.tenant_memberships tm on tm.tenant_id=bm.tenant_id and tm.user_id=bm.user_id where bm.tenant_id=t and bm.business_id=b and bm.user_id=auth.uid() and bm.role=any(roles));
    $$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    grant select on all tables in schema public,auth to authenticated,service_role;
    grant update on public.business_memberships,public.tenant_memberships,public.businesses to service_role;
    insert into auth.users values('${owner}'),('${editor}'),('${viewer}'),('${outsider}');
    insert into public.tenants values('${tenant}');
    insert into public.businesses values('${business}','${tenant}',null),('${otherBusiness}','${tenant}',null);
    insert into public.tenant_memberships values('${tenant}','${owner}'),('${tenant}','${editor}'),('${tenant}','${viewer}'),('${tenant}','${outsider}');
    insert into public.business_memberships values('${tenant}','${business}','${owner}','owner'),('${tenant}','${business}','${editor}','editor'),('${tenant}','${business}','${viewer}','viewer'),('${tenant}','${otherBusiness}','${outsider}','owner');
  `);
  for (const file of [
    "20260907153724_execution_workspace.sql",
    "20260925205540_strategy_workspace.sql",
  ])
    await db.exec(
      await readFile(new URL(`../../supabase/migrations/${file}`, import.meta.url), "utf8"),
    );
  let state = {
    schemaVersion: 1,
    businessId: business,
    tenantId: tenant,
    revision: 1,
    cycles: [
      {
        id: "cycle",
        priorities: [],
        events: [
          {
            id: "40000000-0000-4000-8000-000000000001",
            actor: owner,
            action: "cycle",
            at: "2026-09-26T00:00:00Z",
          },
        ],
      },
    ],
  };
  async function save(input, expected, actor, execution = null) {
    return (
      await db.query(
        "select public.save_strategy_workspace($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb) as state",
        [
          business,
          tenant,
          actor,
          expected,
          input.cycles.flatMap((c) => c.events).at(-1).id,
          JSON.stringify(input),
          execution && JSON.stringify(execution),
        ],
      )
    ).rows[0].state;
  }
  await role("service_role", owner);
  assert.deepEqual(await save(state, 0, owner), state);
  checks++;
  assert.deepEqual(await save(state, 0, owner), state);
  checks++; // identical transport retry
  const next = (action, actor = owner) => ({
    ...structuredClone(state),
    revision: state.revision + 1,
    cycles: state.cycles.map((c) => ({
      ...structuredClone(c),
      events: [
        ...structuredClone(c.events),
        { id: crypto.randomUUID(), actor, action, at: "2026-09-26T00:01:00Z" },
      ],
    })),
  });
  await denied(() => save(next("review"), 0, owner), /revision changed/);
  await denied(() => save(next("review", viewer), 1, viewer), /write access/);
  await denied(() => save(next("review", outsider), 1, outsider), /write access/);
  await denied(() => save(next("decide", editor), 1, editor), /Reviewer required/);
  const altered = next("review");
  altered.cycles[0].events[0].action = "tampered";
  await denied(() => save(altered, 1, owner), /immutable/);
  for (const user of [owner, editor, viewer]) {
    await role("authenticated", user);
    assert.equal(
      (await db.query("select count(*)::int n from public.strategy_workspaces")).rows[0].n,
      1,
    );
    checks++;
    await denied(
      () => db.exec("update public.strategy_workspaces set revision=999"),
      /permission denied/,
    );
  }
  await role("authenticated", outsider);
  assert.equal(
    (await db.query("select count(*)::int n from public.strategy_workspaces")).rows[0].n,
    0,
  );
  checks++;
  assert.equal(
    (await db.query("select count(*)::int n from public.strategy_workspace_revisions")).rows[0].n,
    0,
  );
  checks++;
  await denied(() => save(next("review"), 1, owner), /permission denied/);
  await role("anon", outsider);
  await denied(() => db.exec("select * from public.strategy_workspaces"), /permission denied/);
  await role("service_role", owner);
  const failedExecution = { id: crypto.randomUUID(), workType: "paid_media", state: "running" };
  await denied(() => save(next("prepare"), 1, owner, failedExecution), /non-executing drafts/);
  assert.equal(
    (await db.query("select revision from public.strategy_workspaces")).rows[0].revision,
    1,
  );
  checks++;
  const atomic = next("investigate");
  const request = atomic.cycles[0].events.at(-1).id;
  const workId = crypto.randomUUID();
  const work = {
    id: workId,
    tenantId: tenant,
    businessId: business,
    mode: "authenticated",
    schemaVersion: 1,
    revision: 1,
    workType: "research_study",
    state: "draft",
    createdAt: "2026-09-26T00:00:00Z",
    versions: [],
    events: [{ id: request, actor: owner, recordId: workId, action: "create" }],
    attempts: [],
    results: [],
    reviews: [],
    learnings: [],
  };
  state = await save(atomic, 1, owner, work);
  checks++;
  assert.equal(
    (await db.query("select count(*)::int n from public.execution_workspace_records")).rows[0].n,
    1,
  );
  checks++;
  assert.equal(
    (await db.query("select count(*)::int n from public.strategy_workspace_revisions")).rows[0].n,
    2,
  );
  checks++;
  const multi = next("review");
  multi.cycles.push({ id: "other-cycle", priorities: [], events: [] });
  state = await save(multi, 2, owner);
  checks++;
  await db.exec(
    `reset role; update public.businesses set archived_at=now() where id='${business}'; set role service_role;`,
  );
  await denied(() => save(next("review"), 3, owner), /write access/);
  console.log(
    `${checks} isolated PostgreSQL checks passed: migration, tenant RLS, role grants, reviewer gates, atomic research drafts, immutable history, concurrency, retry and archive boundaries.`,
  );
} finally {
  await db.close();
}
