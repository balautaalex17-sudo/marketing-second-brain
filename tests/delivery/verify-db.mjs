// Real migration checks in a disposable in-memory PostgreSQL instance. No hosted access.
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const modulePath = process.env.PGLITE_TEST_MODULE;
if (!modulePath)
  throw new Error("Set PGLITE_TEST_MODULE to the existing local PGlite entry point.");
const { PGlite } = await import(pathToFileURL(modulePath).href);
const db = new PGlite();
const owner = "10000000-0000-4000-8000-000000000001",
  editor = "10000000-0000-4000-8000-000000000002",
  viewer = "10000000-0000-4000-8000-000000000003",
  outsider = "10000000-0000-4000-8000-000000000004",
  tenant = "20000000-0000-4000-8000-000000000001",
  business = "30000000-0000-4000-8000-000000000001",
  otherBusiness = "30000000-0000-4000-8000-000000000002";
let checks = 0;
const ok = (value) => {
  assert.ok(value);
  checks++;
};
const denied = async (fn, re) => {
  await assert.rejects(fn, re);
  checks++;
};
async function role(name, id = owner) {
  await db.exec(
    `reset role;set role ${name};select set_config('request.jwt.claim.sub','${id}',false)`,
  );
}
try {
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
create schema auth;create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create type public.tenant_role as enum('owner','admin','editor','viewer');
create table public.tenants(id uuid primary key);create table public.businesses(id uuid primary key,tenant_id uuid not null,archived_at timestamptz);
create table public.tenant_memberships(tenant_id uuid,user_id uuid);create table public.business_memberships(tenant_id uuid,business_id uuid,user_id uuid,role public.tenant_role);
create function public.has_business_role(t uuid,b uuid,roles public.tenant_role[]) returns boolean language sql stable security invoker as $$select exists(select 1 from public.business_memberships bm join public.tenant_memberships tm on tm.tenant_id=bm.tenant_id and tm.user_id=bm.user_id where bm.tenant_id=t and bm.business_id=b and bm.user_id=auth.uid() and bm.role=any(roles))$$;
grant usage on schema public,auth to anon,authenticated,service_role;grant select on all tables in schema public,auth to authenticated,service_role;grant update on public.business_memberships,public.tenant_memberships,public.businesses to service_role;
insert into auth.users values('${owner}'),('${editor}'),('${viewer}'),('${outsider}');insert into public.tenants values('${tenant}');insert into public.businesses values('${business}','${tenant}',null),('${otherBusiness}','${tenant}',null);insert into public.tenant_memberships values('${tenant}','${owner}'),('${tenant}','${editor}'),('${tenant}','${viewer}'),('${tenant}','${outsider}');insert into public.business_memberships values('${tenant}','${business}','${owner}','owner'),('${tenant}','${business}','${editor}','editor'),('${tenant}','${business}','${viewer}','viewer'),('${tenant}','${otherBusiness}','${outsider}','owner');`);
  for (const file of [
    "20260907153724_execution_workspace.sql",
    "20260925205540_strategy_workspace.sql",
    "20260929160914_delivery_review_workspaces.sql",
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
          { id: crypto.randomUUID(), actor: owner, action: "cycle", at: "2026-09-29T00:00:00Z" },
        ],
      },
    ],
    delivery: {
      assessments: [],
      measurements: [],
      insights: [],
      incidents: [],
      healthChecks: [],
      proposals: [],
      knowledge: [],
      contextAssessments: [],
    },
  };
  await role("service_role");
  await db.query("select public.save_strategy_workspace($1,$2,$3,0,$4,$5::jsonb,null)", [
    business,
    tenant,
    owner,
    state.cycles[0].events[0].id,
    JSON.stringify(state),
  ]);
  const next = (action, actor = owner) => ({
    ...structuredClone(state),
    revision: state.revision + 1,
    cycles: state.cycles.map((c) => ({
      ...structuredClone(c),
      events: [
        ...structuredClone(c.events),
        { id: crypto.randomUUID(), actor, action, at: "2026-09-29T12:00:00Z" },
      ],
    })),
  });
  async function save(
    input,
    actor = owner,
    pins = [],
    scope = business,
    revision = state.revision,
  ) {
    return (
      await db.query(
        "select public.save_delivery_workspace($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb) as state",
        [
          scope,
          tenant,
          actor,
          revision,
          input.cycles[0].events.at(-1).id,
          JSON.stringify(input),
          JSON.stringify(pins),
        ],
      )
    ).rows[0].state;
  }
  let update = next("delivery_incident", editor);
  update.delivery.incidents.push({ id: "incident", recordId: "execution", state: "Open" });
  state = await save(update, editor);
  ok(state.delivery.incidents.length === 1);
  assert.deepEqual(await save(state, editor, [], business, 1), state);
  checks++;
  await denied(() => save(next("delivery_apply", editor), editor), /Reviewer/);
  await denied(() => save(next("delivery_decide", editor), editor), /Reviewer/);
  await denied(() => save(next("delivery_merge", editor), editor), /Reviewer/);
  update = next("delivery_assess", editor);
  update.delivery.assessments.push({ id: "review", reviewState: "Reviewed" });
  await denied(() => save(update, editor), /Reviewer/);
  update = next("delivery_insight", editor);
  update.delivery.insights.push({
    id: "learning",
    lifecycle: "Reviewed",
    at: "2026-09-29T12:00:00Z",
  });
  await denied(() => save(update, editor), /Reviewer/);
  await denied(() => save(next("delivery_incident", viewer), viewer), /write access/);
  await denied(() => save(next("delivery_incident", outsider), outsider), /write access/);
  await denied(() => save(next("delivery_apply"), owner, [], otherBusiness), /write access/);
  await denied(
    () =>
      save(next("delivery_apply"), owner, [
        { id: "40000000-0000-4000-8000-000000000001", revision: 1 },
      ]),
    /Source execution changed/,
  );
  update = next("delivery_measure");
  update.delivery.measurements.push({ id: "measurement", value: 30 });
  state = await save(update);
  ok(state.delivery.measurements.length === 1);
  update = next("delivery_measure");
  update.delivery.measurements[0].value = 90;
  await denied(() => save(update), /immutable/);
  update = next("delivery_assess");
  update.delivery.assessments.push({ id: "assessment", reviewState: "Reviewed" });
  state = await save(update);
  ok(state.delivery.assessments.length === 1);
  update = next("delivery_assess");
  update.delivery.assessments[0].reviewState = "Unreviewed";
  await denied(() => save(update), /immutable/);
  await denied(
    () => save(next("delivery_apply"), owner, [], business, state.revision - 1),
    /revision changed/,
  );
  update = next("delivery_acknowledge", editor);
  update.cycles[0].events[0].action = "deleted";
  await denied(() => save(update, editor), /immutable/);
  await role("authenticated", viewer);
  ok(
    (
      await db.query("select state from public.strategy_workspaces where business_id=$1", [
        business,
      ])
    ).rows.length === 1,
  );
  await denied(() => save(next("delivery_apply")), /permission denied/);
  await role("authenticated", outsider);
  ok(
    (
      await db.query("select state from public.strategy_workspaces where business_id=$1", [
        business,
      ])
    ).rows.length === 0,
  );
  await role("anon");
  await denied(() => db.query("select * from public.strategy_workspaces"), /permission denied/);
  await role("service_role");
  const marketing = (actor, record, planRevision = state.revision, pins = []) =>
    db.query("select public.save_marketing_execution($1,$2,$3,$4,0,$5,$6::jsonb,$7,$8::jsonb)", [
      business,
      tenant,
      actor,
      "40000000-0000-4000-8000-000000000001",
      crypto.randomUUID(),
      JSON.stringify(record),
      planRevision,
      JSON.stringify(pins),
    ]);
  await denied(() => marketing(owner, {}, state.revision - 1), /Planning authority changed/);
  await denied(
    () =>
      marketing(owner, {}, state.revision, [
        { id: "40000000-0000-4000-8000-000000000099", revision: 1 },
      ]),
    /Source execution changed/,
  );
  await denied(() => marketing(editor, { events: [{ action: "stop" }] }), /authorisation/);
  await denied(
    () => marketing(owner, { workType: "experiment", events: [{ action: "start" }] }),
    /Ledger/,
  );
  await db.exec(
    `reset role;update public.businesses set archived_at=now() where id='${business}';set role service_role;`,
  );
  await denied(() => save(next("delivery_apply")), /write access/);
  console.log(
    `${checks} disposable PostgreSQL checks passed: migration, tenant RLS, reviewer and archive gates, immutable snapshots, stale-source pins, concurrency, and idempotent retries.`,
  );
} finally {
  await db.close();
}
