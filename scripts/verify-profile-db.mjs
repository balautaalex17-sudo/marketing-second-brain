import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

// Invoked only by the disposable PostgreSQL harness. Never reads credentials.
export async function verifyProfileDatabase({ db, root, check }) {
  const profile = JSON.parse(
    fs.readFileSync(path.join(root, "data/business-pilots/nexas-work-workspace.json"), "utf8"),
  );
  const owner = "e1000000-0000-4000-8000-000000000001";
  const viewer = "e1000000-0000-4000-8000-000000000003";
  const tenant = "e2000000-0000-4000-8000-000000000001";
  const foreignTenant = "e2000000-0000-4000-8000-000000000002";
  const asUser = async (user, fn) => {
    await db.query("begin");
    try {
      await db.query("set local role authenticated");
      await db.query(
        "select set_config('request.jwt.claim.sub',$1,true), set_config('request.jwt.claim.role','authenticated',true)",
        [user],
      );
      const value = await fn();
      await db.query("commit");
      return value;
    } catch (error) {
      await db.query("rollback");
      throw error;
    }
  };
  const run = (value = profile, tenantId = tenant) =>
    db
      .query("select public.import_business_profile($1,$2) as receipt", [tenantId, value])
      .then((r) => r.rows[0].receipt);
  let receipt;
  await check(
    "business profile import saves source-backed memory and a draft session atomically",
    async () => {
      receipt = await asUser(owner, () => run());
      assert.equal(receipt.replayed, false);
      const r = await asUser(owner, () =>
        db.query("select public.load_product_confirmation_records($1) as records", [
          receipt.businessId,
        ]),
      );
      const records = r.rows[0].records;
      assert.equal(records.filter((r) => r.kind === "FACT").length, profile.facts.length);
      assert.equal(
        records.filter((r) => r.kind === "HYPOTHESIS").length,
        profile.hypotheses.length,
      );
      assert.equal(records.filter((r) => r.kind === "UNKNOWN").length, profile.unknowns.length);
      assert.equal(
        (
          await db.query(
            "select count(*)::int as n from public.memory_records where business_id=$1",
            [receipt.businessId],
          )
        ).rows[0].n,
        profile.facts.length + profile.hypotheses.length + 1,
      );
      const session = (
        await db.query("select * from public.decision_records where id=$1", [receipt.sessionId])
      ).rows[0];
      assert.equal(session.question, profile.session.question);
      assert.equal(session.decision_status, "DRAFT");
      assert.deepEqual(session.selected_action, {});
      assert.equal(
        (
          await db.query(
            "select count(*)::int as n from public.ai_judgment_runs where business_id=$1",
            [receipt.businessId],
          )
        ).rows[0].n,
        0,
      );
      assert.equal(
        (
          await db.query(
            "select count(*)::int as n from public.ai_judgment_policies where business_id=$1",
            [receipt.businessId],
          )
        ).rows[0].n,
        0,
      );
    },
  );
  await check(
    "business profile retry returns the same business and session without duplicates",
    async () => {
      assert.deepEqual(await asUser(owner, () => run()), { ...receipt, replayed: true });
      const count = await db.query(
        "select count(*)::int as n from public.decision_records where business_id=$1",
        [receipt.businessId],
      );
      assert.equal(count.rows[0].n, 1);
    },
  );
  await check("changed profile cannot overwrite an existing import", async () => {
    await assert.rejects(
      asUser(owner, () =>
        run({ ...profile, session: { ...profile.session, question: "Changed question" } }),
      ),
      { code: "23505" },
    );
  });
  await check(
    "viewer, foreign tenant, and anonymous caller cannot import or read private profile",
    async () => {
      await assert.rejects(
        asUser(viewer, () => run()),
        { code: "42501" },
      );
      await assert.rejects(
        asUser(owner, () => run(profile, foreignTenant)),
        { code: "42501" },
      );
      const hidden = await asUser(viewer, () =>
        db.query("select id from public.business_facts where business_id=$1", [receipt.businessId]),
      );
      assert.equal(hidden.rows.length, 0);
      assert.equal(
        (
          await db.query(
            "select has_function_privilege('anon', 'public.import_business_profile(uuid,jsonb)', 'EXECUTE') as allowed",
          )
        ).rows[0].allowed,
        false,
      );
    },
  );
  await check("missing source rolls back the entire new business import", async () => {
    const broken = {
      ...profile,
      id: "rollback-profile",
      business: { ...profile.business, slug: "rollback-business" },
      facts: [{ ...profile.facts[0], sourceId: "missing" }],
    };
    await assert.rejects(
      asUser(owner, () => run(broken)),
      { code: "22023" },
    );
    assert.equal(
      (
        await db.query(
          "select count(*)::int as n from public.businesses where slug='rollback-business'",
        )
      ).rows[0].n,
      0,
    );
  });
  await check(
    "import preserves source locators and never imports historical financial projections as facts",
    async () => {
      const rows = (
        await db.query(
          "select f.fact_key, f.statement, v.locator from public.business_facts f join public.source_versions v on v.id=f.source_version_id where f.business_id=$1",
          [receipt.businessId],
        )
      ).rows;
      assert.equal(rows.length, profile.facts.length);
      assert(rows.every((r) => r.locator));
      assert(
        rows.some((r) => r.fact_key === "payment-readiness" && r.statement.includes("no paywall")),
      );
      assert(!rows.some((r) => /\$7\.99|\$19\/|zero revenue|zero customers/.test(r.statement)));
    },
  );
}
