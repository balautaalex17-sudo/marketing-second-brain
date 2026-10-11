// Called only by the existing disposable PostgreSQL harness. No environment or remote DB access.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

export async function verifyResearchDatabase({ db, check }) {
  const actor = "e1000000-0000-4000-8000-000000000001";
  const viewer = "e1000000-0000-4000-8000-000000000003";
  const business = "e3000000-0000-4000-8000-000000000001";
  const otherBusiness = "e3000000-0000-4000-8000-000000000002";
  const tenant = "e2000000-0000-4000-8000-000000000001";
  const policy = {
    version: 1,
    enabled: true,
    consentVersion: "disposable-research",
    ownerId: actor,
    objective: "Disposable research verification",
    horizon: "90 days",
    approvedModels: ["fixture-model"],
    maxRunMicrousd: 100000,
    dailyMicrousd: 150000,
    maxCalls: 40,
    maxTasks: 12,
    concurrency: 2,
    maxRefinements: 1,
    deadlineSeconds: 3600,
    refreshHours: 24,
    publicSources: [],
  };
  await db.query("reset role");
  await db.query(
    "update public.ai_judgment_policies set policy=jsonb_set(jsonb_set(policy,'{enabled}','true'),'{approvedModels}',$1::jsonb) where business_id=$2",
    [JSON.stringify(policy.approvedModels), business],
  );
  await db.query("set role service_role");
  const configure = (who = actor) =>
    db.query("select public.configure_research_engine($1,$2,$3)", [
      who,
      business,
      { ...policy, ownerId: who },
    ]);
  await check("research: viewer cannot configure autonomous research", async () => {
    await assert.rejects(configure(viewer));
  });
  await configure();
  const authority = (
    await db.query("select public.research_engine_authority($1,$2) value", [actor, business])
  ).rows[0].value;
  const make = () => {
    const id = randomUUID();
    return {
      version: "research-intelligence.v1",
      id,
      tenantId: tenant,
      businessId: business,
      actorId: actor,
      revision: 0,
      createdAt: new Date().toISOString(),
      deadline: new Date(Date.now() + 3600000).toISOString(),
      triggerKey: id,
      status: "active",
      phase: "plan",
      policy,
      context: {
        tenantId: tenant,
        businessId: business,
        sourceRevisions: { product: authority.product, professional: authority.professional },
        executionRevision: authority.execution,
        evidence: [],
      },
      tasks: [],
      candidates: [],
      ballots: [],
      handoffs: [],
      spentMicrousd: 0,
      stopReason: "",
    };
  };
  const rpc = async (operation, run, lease = null, who = actor, target = business) =>
    (
      await db.query("select public.mutate_research_engine($1,$2,$3,$4,$5,$6,$7) value", [
        operation,
        who,
        target,
        run.id,
        run.revision,
        lease,
        run,
      ])
    ).rows[0].value;
  let run = make();
  await check("research: tenant or business substitution is denied", async () => {
    await assert.rejects(rpc("begin", { ...run, tenantId: randomUUID() }));
    await assert.rejects(rpc("begin", run, null, actor, otherBusiness));
  });
  run = await rpc("begin", run);
  await check(
    "research: a retry returns the same persisted mission without charging twice",
    async () => {
      const again = await rpc("begin", run);
      assert.equal(again.id, run.id);
      assert.equal(
        (
          await db.query("select count(*)::int n from public.research_engine_runs where id=$1", [
            run.id,
          ])
        ).rows[0].n,
        1,
      );
    },
  );
  await check("research: authenticated readers cannot forge provider checkpoints", async () => {
    await db.query("reset role;set role authenticated");
    await assert.rejects(rpc("checkpoint", run, randomUUID()));
    await assert.rejects(
      db.query("update public.research_engine_runs set status='ready' where id=$1", [run.id]),
    );
    await db.query("reset role;set role service_role");
  });
  const lease = randomUUID();
  run = await rpc("claim", run, lease);
  await check("research: a second worker cannot acquire the same mission", async () => {
    await assert.rejects(rpc("claim", run, randomUUID()));
  });
  run = await rpc(
    "checkpoint",
    {
      ...run,
      tasks: [
        {
          id: "plan",
          phase: "plan",
          status: "running",
          operationId: `${run.id}:plan`,
          receipt: null,
        },
      ],
    },
    lease,
  );
  await check("research: reserved task is durable before external dispatch", async () => {
    const saved = (
      await db.query("select run from public.research_engine_runs where id=$1", [run.id])
    ).rows[0].run;
    assert.equal(saved.tasks[0].status, "running");
    assert.ok(
      (
        await db.query(
          "select count(*)::int n from public.research_engine_history where run_id=$1",
          [run.id],
        )
      ).rows[0].n >= 2,
    );
  });
  await db.query("reset role");
  await db.query(
    "update public.research_engine_runs set lease_until=now()-interval '1 second' where id=$1",
    [run.id],
  );
  await db.query("set role service_role");
  await check(
    "research: expired dispatch becomes unknown and retains its full budget hold",
    async () => {
      run = await rpc("read", run);
      assert.equal(run.status, "external_outcome_unknown");
      assert.equal(
        Number(
          (
            await db.query("select held_microusd from public.research_engine_runs where id=$1", [
              run.id,
            ])
          ).rows[0].held_microusd,
        ),
        100000,
      );
      const afterCancel = await rpc("cancel", run);
      assert.equal(afterCancel.status, "external_outcome_unknown");
    },
  );
  await check("research: unknown provider charges block excess daily spending", async () => {
    await assert.rejects(rpc("begin", make()), /budget/i);
  });
  await check(
    "research: signed-out and foreign business readers cannot read research",
    async () => {
      await db.query("reset role;set role anon");
      await assert.rejects(db.query("select * from public.research_engine_runs"));
      await db.query("reset role;set role authenticated");
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [randomUUID()]);
      assert.equal((await db.query("select * from public.research_engine_runs")).rowCount, 0);
      await db.query("reset role;set role service_role");
    },
  );
  // New, independent budget window for cancellation and revocation cases.
  await db.query("reset role");
  await db.query(
    "update public.research_engine_policies set policy=jsonb_set(policy,'{dailyMicrousd}','500000') where business_id=$1",
    [business],
  );
  await db.query("set role service_role");
  policy.dailyMicrousd = 500000;
  let cancelled = await rpc("begin", make());
  const cancelLease = randomUUID();
  cancelled = await rpc("claim", cancelled, cancelLease);
  const beforeCancel = structuredClone(cancelled);
  await rpc("cancel", cancelled);
  await check("research: a late worker cannot reactivate a cancelled mission", async () => {
    const saved = await rpc(
      "finish",
      { ...beforeCancel, phase: "investigate", status: "active" },
      cancelLease,
    );
    assert.equal(saved.status, "cancelled");
  });
  let revoked = await rpc("begin", make());
  await db.query("reset role");
  await db.query(
    "update public.research_engine_policies set policy=jsonb_set(policy,'{enabled}','false') where business_id=$1",
    [business],
  );
  await db.query("set role service_role");
  await check("research: revoked consent stops queued work before dispatch", async () => {
    revoked = await rpc("read", revoked);
    assert.equal(revoked.status, "stale_context");
  });
  await configure();
  await check(
    "research: trusted recovery closes a mission after owner membership is revoked",
    async () => {
      let orphan = await rpc("begin", make());
      await db.query("reset role");
      const remainingOwner = randomUUID();
      await db.query("insert into auth.users(id,email) values($1,$2)", [
        remainingOwner,
        "research-recovery-owner@example.test",
      ]);
      await db.query(
        "insert into public.tenant_memberships(tenant_id,user_id,role) values($1,$2,'owner')",
        [tenant, remainingOwner],
      );
      await db.query(
        "insert into public.business_memberships(tenant_id,business_id,user_id,role) values($1,$2,$3,'owner')",
        [tenant, business, remainingOwner],
      );
      const membership = (
        await db.query(
          "select role from public.business_memberships where user_id=$1 and business_id=$2",
          [actor, business],
        )
      ).rows[0];
      await db.query(
        "delete from public.business_memberships where user_id=$1 and business_id=$2",
        [actor, business],
      );
      await db.query("set role service_role");
      orphan = await rpc("read", orphan);
      assert.equal(orphan.status, "stale_context");
      await assert.rejects(rpc("claim", orphan, randomUUID()));
      await db.query("reset role");
      await db.query(
        "insert into public.business_memberships(tenant_id,business_id,user_id,role) values($1,$2,$3,$4)",
        [tenant, business, actor, membership.role],
      );
      await db.query("set role service_role");
    },
  );
  const fixture = JSON.parse(
    readFileSync(
      path.join(process.cwd(), "reports/research-engine/persisted-run-fixture.json"),
      "utf8",
    )
      .replaceAll("10000000-0000-4000-8000-000000000001", tenant)
      .replaceAll("20000000-0000-4000-8000-000000000001", business)
      .replaceAll("00000000-0000-4000-8000-000000000001", actor),
  );
  const completePolicy = { ...fixture.initial.policy, dailyMicrousd: 2_000_000 };
  await db.query("reset role");
  await db.query(
    "update public.ai_judgment_policies set policy=jsonb_set(policy,'{approvedModels}',$1::jsonb) where business_id=$2",
    [JSON.stringify(completePolicy.approvedModels), business],
  );
  await db.query("set role service_role");
  await db.query("select public.configure_research_engine($1,$2,$3)", [
    actor,
    business,
    completePolicy,
  ]);
  const current = (
    await db.query("select public.research_engine_authority($1,$2) value", [actor, business])
  ).rows[0].value;
  const deadline = new Date(Date.now() + 600000).toISOString();
  const snapshot = (input) => ({
    ...input,
    policy: completePolicy,
    deadline,
    context: {
      ...input.context,
      sourceRevisions: { product: current.product, professional: current.professional },
      executionRevision: current.execution,
    },
  });
  let persisted = await rpc("begin", snapshot(fixture.initial));
  await check(
    "research: actual worker checkpoints persist the entire sourced and judged mission",
    async () => {
      let workerLease = null;
      for (const checkpoint of fixture.history) {
        if (!workerLease) {
          workerLease = randomUUID();
          persisted = await rpc("claim", persisted, workerLease);
        }
        const reserved = checkpoint.tasks.some((task) => task.status === "running");
        persisted = await rpc(
          reserved ? "checkpoint" : "finish",
          { ...snapshot(checkpoint), revision: persisted.revision },
          workerLease,
        );
        if (!reserved) workerLease = null;
      }
      assert.equal(persisted.status, "ready");
      assert.deepEqual(persisted.candidates, fixture.run.candidates);
      assert.equal(persisted.ballots.length, 8);
      assert.equal(persisted.tasks.filter((task) => task.receipt).length, 14);
      assert.equal(
        (
          await db.query(
            "select count(*)::int n from public.research_engine_history where run_id=$1",
            [persisted.id],
          )
        ).rows[0].n,
        fixture.history.length + 1,
      );
    },
  );
  await check(
    "research: the generated experiment draft and its evidence link persist without launch",
    async () => {
      const draft = fixture.proposal;
      const saved = (
        await db.query(
          "select public.save_execution_workspace_record($1,$2,$3,$4,$5,$6,$7) value",
          [tenant, business, actor, draft.id, 0, draft.events.at(-1).id, draft],
        )
      ).rows[0].value;
      assert.equal(saved.state, "draft");
      assert.equal(saved.attempts.length, 0);
      assert.equal(saved.versions[0].plan.budget.lifetimeMinor, 0);
      assert.ok(saved.versions[0].plan.evidence.length > 0);
      persisted = await rpc("handoff", {
        ...persisted,
        handoffs: [{ candidateId: persisted.candidates[0].id, version: 1, recordId: draft.id }],
      });
      assert.equal((await rpc("read", persisted)).handoffs[0].recordId, draft.id);
    },
  );
  await check("research: expired evidence stops queued work", async () => {
    const expired = {
      ...snapshot(fixture.initial),
      id: randomUUID(),
      triggerKey: randomUUID(),
      context: {
        ...snapshot(fixture.initial).context,
        evidence: [
          {
            ...fixture.initial.context.evidence[0],
            validUntil: new Date(Date.now() - 1000).toISOString(),
          },
        ],
      },
    };
    expired.context.executionRevision = (
      await db.query("select public.research_engine_authority($1,$2) value", [actor, business])
    ).rows[0].value.execution;
    let saved = await rpc("begin", expired);
    saved = await rpc("read", saved);
    assert.equal(saved.status, "stale_context");
  });
}
