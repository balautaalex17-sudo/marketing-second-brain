import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

const migrationUrl = new URL(
  "../../supabase/migrations/20260830230000_experiment_ledger_persistence.sql",
  import.meta.url,
);
const writeRlsMigrationUrl = new URL(
  "../../supabase/migrations/20260902230000_experiment_ledger_write_rls_hardening.sql",
  import.meta.url,
);
const tapUrl = new URL(
  "../../supabase/tests/010_experiment_ledger_persistence.test.sql",
  import.meta.url,
);
const repositoryUrl = new URL("../../lib/experiment-ledger/v0/repository.ts", import.meta.url);
const serviceUrl = new URL(
  "../../lib/experiment-ledger/v0/persistence-service.ts",
  import.meta.url,
);
const concurrencyHarnessUrl = new URL(
  "../experiment-ledger/archive-write-concurrency.ps1",
  import.meta.url,
);

const loadMigration = () => readFile(migrationUrl, "utf8");

describe("Experiment Ledger v0 persistence source contract", () => {
  it("keeps the pgTAP plan aligned with every rollback-only assertion", async () => {
    const sql = await readFile(tapUrl, "utf8");
    const plan = Number(sql.match(/select plan\((\d+)\);/u)?.[1]);
    const assertions = sql.match(/\b(?:ok|is|throws_ok)\s*\(/gu) ?? [];

    expect(plan).toBe(142);
    expect(assertions).toHaveLength(plan);
    expect(sql).toContain("same-tenant wrong-business definition write is denied");
    expect(sql).toContain("exact transition retry is idempotent after state advances");
    expect(sql).toContain("stale experiment state is rejected after a concurrent transition");
    expect(sql).toContain("stale lesson state is rejected after a concurrent promotion");
    expect(sql).toContain("causal overclaim is rejected");
    expect(sql).toContain("direct create rejects an RCT without random assignment");
    expect(sql).toContain("direct create rejects duplicate guardrail metrics");
    expect(sql).toContain("direct create rejects action and spend authority");
    expect(sql).toContain("direct create rejects a guardrail-harm stop");
    expect(sql).toContain("direct create rejects unexpected action-bearing definition fields");
    expect(sql).toContain(
      "initial lesson observation rejects caller-supplied reviewed_by identity",
    );
    expect(sql).toContain("archived business rejects experiment transitions");
    expect(sql).toContain("archived business rejects result and analysis retries");
    expect(sql).toContain("archived business rejects lesson promotions");
    expect(sql).toContain("reviewer deletion nulls the FK identity");
    expect(sql).toContain("user erasure anonymizes actor references");
    expect(sql).toContain("governed business erasure can remove append-only Ledger records");
    expect(sql).toContain("business erasure cascades through Ledger transition history");
    expect(sql).toContain("business erasure cascades through Ledger results");
    expect(sql).toContain("business erasure cascades through Ledger analyses");
    expect(sql).toContain("business erasure cascades through Ledger lessons");
    expect(sql).toContain("business erasure cascades through Ledger lesson transition history");
    expect(sql).toContain("rollback;");
  });

  it("creates only business-scoped RLS tables with composite ownership links", async () => {
    const migration = await loadMigration();
    const tables = [
      "experiment_ledger_experiments",
      "experiment_ledger_transitions",
      "experiment_ledger_results",
      "experiment_ledger_analyses",
      "experiment_ledger_lessons",
      "experiment_ledger_lesson_transitions",
    ];

    for (const table of tables) {
      expect(migration).toContain(`create table public.${table}`);
      expect(migration).toContain(`alter table public.${table} enable row level security`);
      expect(migration).toContain(`public.is_business_member(tenant_id, business_id)`);
    }
    expect(migration.match(/foreign key \(business_id, tenant_id\)/gu)).toHaveLength(1);
    expect(migration).toContain("foreign key (experiment_id, tenant_id, business_id)");
    expect(migration).toContain("on delete cascade");
  });

  it("keeps direct writes denied even if a table grant is accidentally reintroduced", async () => {
    const migration = await readFile(writeRlsMigrationUrl, "utf8");
    const tables = [
      "experiment_ledger_experiments",
      "experiment_ledger_transitions",
      "experiment_ledger_results",
      "experiment_ledger_analyses",
      "experiment_ledger_lessons",
      "experiment_ledger_lesson_transitions",
    ];

    for (const table of tables) {
      expect(migration).toContain(`on public.${table}`);
      expect(migration).toContain("for all");
      expect(migration).toContain("to public");
      expect(migration).toContain("using (false)");
      expect(migration).toContain("with check (false)");
    }
    expect(migration.match(/create policy/gu)).toHaveLength(6);
  });

  it("keeps writes actor-bound and role-specific", async () => {
    const migration = await loadMigration();

    expect(migration).toContain("array['owner', 'admin', 'editor']::public.tenant_role[]");
    expect(migration).toContain("array['owner', 'admin']::public.tenant_role[]");
    expect(migration).toContain(
      "grant execute on function public.create_experiment_ledger_experiment(jsonb, text)",
    );
    expect(migration).toContain("revoke all on table\n  public.experiment_ledger_experiments");
    expect(migration).toContain("from public, anon, authenticated, service_role;");
    expect(migration).not.toMatch(/allowed_user_id|reviewer_id\s+uuid\s*:=\s*p_/u);
  });

  it("serializes state, makes history append-only, and protects exact retries", async () => {
    const migration = await loadMigration();

    expect(migration).toMatch(
      /from public\.experiment_ledger_experiments experiment[\s\S]*for update;/u,
    );
    expect(migration).toMatch(/from public\.experiment_ledger_lessons lesson[\s\S]*for update;/u);
    expect(migration).toContain("experiment_ledger_transition_allowed");
    expect(migration).toContain("experiment_ledger_lesson_transition_allowed");
    expect(migration).toContain("experiment_ledger_guard_append_only");
    expect(migration).toContain("experiment_ledger_private.mutation_authorizations");
    expect(migration).toContain("p_expected_from_state");
    expect(migration).toContain("errcode = '40001'");
    expect(migration).toContain("v_existing_result.result = p_result");
    expect(migration).toContain("v_existing_analysis.analysis = p_analysis");
    expect(migration).toContain("unique (experiment_id)");
    expect(migration).toContain("unique (tenant_id, business_id, submission_key)");
    expect(migration).toContain("v_existing_definition = p_definition");
    expect(migration).toContain("v_existing_result.result = p_result");
    expect(migration).toContain("v_existing_analysis.analysis = p_analysis");
    expect(migration).toContain("v_existing_tenant_id = v_tenant_id");
  });

  it("pins context and records result, analysis, and observation in one RPC", async () => {
    const migration = await loadMigration();

    for (const pin of [
      "product_context_hash",
      "product_memory_snapshot_hash",
      "professional_release_hash",
      "route_plan_hash",
      "measurement_snapshot_hash",
      "diagnosis_hash",
      "metric_definition_versions",
      "quality_assessment_ids",
    ]) {
      expect(migration).toContain(pin);
    }
    const atomicBody = migration.match(
      /create or replace function public\.record_experiment_ledger_result_and_analysis[\s\S]*?\n\$\$;/u,
    )?.[0];
    expect(atomicBody).toContain("insert into public.experiment_ledger_results");
    expect(atomicBody).toContain("insert into public.experiment_ledger_analyses");
    expect(atomicBody).toContain("insert into public.experiment_ledger_lessons");
    expect(atomicBody).toContain("Result context or measurement snapshot pins do not match");
  });

  it("prevents causal, action, spend, and cross-business lesson promotion", async () => {
    const migration = (await loadMigration()).toLowerCase();

    expect(migration).toContain("causal_effect_claimed = false");
    expect(migration).toContain("causal_commercial_effect_claimed");
    expect(migration).toContain("advisory_only");
    expect(migration).toContain("action_authorized");
    expect(migration).toContain("spend_authorized");
    expect(migration).toContain("offline_contract_only");
    expect(migration).not.toContain("global_lesson'");
    expect(migration).not.toContain("industry_candidate'");
    expect(migration).not.toContain("execute_marketing_action");
    expect(migration).not.toContain("publish_campaign");
    expect(migration).not.toContain("send_message");
  });

  it("validates safety-critical definitions inside PostgreSQL before classification", async () => {
    const migration = await loadMigration();
    const createBody = migration.match(
      /create or replace function public\.create_experiment_ledger_experiment[\s\S]*?\n\$\$;/u,
    )?.[0];
    const classificationBody = migration.match(
      /create or replace function public\.experiment_ledger_expected_causal_status[\s\S]*?\n\$\$;/u,
    )?.[0];

    expect(migration).toContain("public.experiment_ledger_definition_is_safe(definition)");
    expect(migration).toContain("p_definition - array[");
    expect(migration).toContain("v_assignment ->> 'method' is distinct from 'RANDOM'");
    expect(migration).toContain("abs(v_allocation_total - 1) > 0.000000001");
    expect(migration).toContain("v_budget -> 'spend_authorized' is distinct from 'false'::jsonb");
    expect(migration).toContain(
      "v_exposure -> 'action_authorized' is distinct from 'false'::jsonb",
    );
    expect(migration).toContain(
      "v_guardrail -> 'required_for_scaling' is distinct from 'true'::jsonb",
    );
    expect(migration).toContain(
      "definition #> '{design,exposure,action_authorized}' = 'false'::jsonb",
    );
    expect(migration).toContain("definition #> '{budget,spend_authorized}' = 'false'::jsonb");
    expect(migration).toContain(
      "p_definition #> '{design,exposure,action_authorized}' is distinct from 'false'::jsonb",
    );
    expect(migration).toContain(
      "p_definition #> '{budget,spend_authorized}' is distinct from 'false'::jsonb",
    );
    expect(migration).toContain("analysis #> '{next_decision,action_authorized}' = 'false'::jsonb");
    expect(migration).toContain(
      "p_analysis #> '{next_decision,action_authorized}' is distinct from 'false'::jsonb",
    );
    expect(migration).toMatch(
      /analysis_validity'[\s\S]*?is distinct from\s*\(\s*case when v_expected_causal = 'INVALID_MEASUREMENT' then 'INVALID' else 'VALID' end\s*\) then/u,
    );
    expect(migration).not.toMatch(
      /(?:->>\s*'(?:action_authorized|spend_authorized|required_for_scaling)'|#>>\s*'\{[^}]*,(?:action_authorized|spend_authorized|required_for_scaling)\}')/u,
    );
    expect(migration).toContain("array_position(v_guardrail_keys, v_guardrail_key)");
    expect(migration).toContain("array_position(v_stop_ids, v_stop_id)");
    expect(createBody).toContain("experiment_ledger_definition_is_safe(p_definition)");
    expect(classificationBody).toContain("experiment_ledger_definition_is_safe(p_definition)");
    expect(migration).toContain(
      "revoke all on function public.experiment_ledger_definition_is_safe(jsonb)",
    );
  });

  it("keeps reviewer identity erasable and blocks writes for archived businesses", async () => {
    const migration = await loadMigration();

    expect(migration.match(/business\.archived_at is null/gu)).toHaveLength(4);
    expect(migration).toContain("p_lesson_candidate ? 'reviewed_by'");
    expect(migration).toContain("v_projection := (v_lesson.observation - 'reviewed_by')");
    expect(migration.match(/reviewed_by/gu)).toHaveLength(2);
    expect(migration).not.toContain("'reviewer_user_id', v_actor");
    expect(migration).toContain(
      "reviewer_user_id uuid references auth.users (id) on delete set null",
    );
  });

  it("enforces exact immutable JSON shapes inside every direct write RPC", async () => {
    const [migration, tap] = await Promise.all([loadMigration(), readFile(tapUrl, "utf8")]);

    for (const validator of [
      "experiment_ledger_transition_evidence_is_safe",
      "experiment_ledger_result_is_safe",
      "experiment_ledger_analysis_is_safe",
      "experiment_ledger_initial_lesson_is_safe",
    ]) {
      expect(migration).toContain(`public.${validator}`);
      expect(migration).toContain(`revoke all on function public.${validator}(jsonb)`);
    }
    for (const constraint of [
      "experiment_ledger_transition_evidence_safety",
      "experiment_ledger_result_safety",
      "experiment_ledger_analysis_safety",
      "experiment_ledger_observation_safety",
    ]) {
      expect(migration).toContain(`constraint ${constraint}`);
    }
    expect(migration).toContain("p_value - array[");
    expect(migration).toContain(
      "v_decision -> 'action_authorized' is distinct from 'false'::jsonb",
    );
    expect(tap).toContain("transition evidence rejects caller-supplied actor_id");
    expect(tap).toContain("direct create rejects string false for action_authorized");
    expect(tap).toContain("direct create rejects string false for spend_authorized");
    expect(tap).toContain("direct create rejects string true for required_for_scaling");
    expect(tap).toContain("result commercial effect rejects injected action authority");
    expect(tap).toContain("analysis commercial effect rejects reviewer_user_id");
    expect(tap).toContain("initial lesson rejects injected spend authority");
    expect(tap).toContain("no UUID in any immutable JSON column");
  });

  it("keeps every transition-evidence key optional while rejecting extras", async () => {
    const migration = await loadMigration();
    const transitionBody =
      migration.match(
        /create or replace function public\.experiment_ledger_transition_evidence_is_safe[\s\S]*?\n\$\$;/u,
      )?.[0] ?? "";
    const allowedBlock =
      transitionBody.match(/p_value - array\[([\s\S]*?)\] <> '\{\}'::jsonb/u)?.[1] ?? "";
    const allowedKeys = [...allowedBlock.matchAll(/'([^']+)'/gu)].map((match) => match[1]);

    expect(transitionBody).not.toMatch(/p_value \?& array\[/u);
    expect(allowedKeys).toEqual([
      "approval_id",
      "stop_condition_id",
      "result_id",
      "result_hash",
      "analysis_id",
      "analysis_hash",
      "lesson_candidate_id",
      "lesson_candidate_hash",
    ]);
  });

  it("requires the complete initial-lesson contract before validating field values", async () => {
    const migration = await loadMigration();
    const lessonBody =
      migration.match(
        /create or replace function public\.experiment_ledger_initial_lesson_is_safe[\s\S]*?\n\$\$;/u,
      )?.[0] ?? "";
    const requiredBlock = lessonBody.match(/not \(p_value \?& array\[([\s\S]*?)\]\)/u)?.[1] ?? "";
    const allowedBlock =
      lessonBody.match(/p_value - array\[([\s\S]*?)\] <> '\{\}'::jsonb/u)?.[1] ?? "";
    const requiredKeys = [...requiredBlock.matchAll(/'([^']+)'/gu)].map((match) => match[1]);
    const allowedKeys = [...allowedBlock.matchAll(/'([^']+)'/gu)].map((match) => match[1]);
    const contractKeys = [
      "schema_version",
      "lesson_candidate_id",
      "state",
      "tenant_id",
      "business_id",
      "statement",
      "applicable_conditions",
      "excluded_conditions",
      "experiment_ids",
      "analysis_ids",
      "causal_status",
      "created_at",
      "updated_at",
    ];

    expect(requiredKeys).toEqual(contractKeys);
    expect(allowedKeys).toEqual(contractKeys);
  });

  it("locks the active business before projections and provides a two-session race harness", async () => {
    const [migration, harness] = await Promise.all([
      loadMigration(),
      readFile(concurrencyHarnessUrl, "utf8"),
    ]);
    const functionNames = [
      "create_experiment_ledger_experiment",
      "transition_experiment_ledger_experiment",
      "record_experiment_ledger_result_and_analysis",
      "promote_experiment_ledger_lesson",
    ];

    for (const [index, functionName] of functionNames.entries()) {
      const nextName = functionNames[index + 1];
      const pattern = nextName
        ? new RegExp(
            `create or replace function public\\.${functionName}[\\s\\S]*?(?=create or replace function public\\.${nextName})`,
            "u",
          )
        : new RegExp(
            `create or replace function public\\.${functionName}[\\s\\S]*?(?=revoke all on function)`,
            "u",
          );
      const body = migration.match(pattern)?.[0] ?? "";
      const businessLock = body.indexOf("for share;");
      const projectionLock = body.indexOf("for update;", businessLock + 1);
      expect(businessLock).toBeGreaterThan(0);
      expect(projectionLock).toBeGreaterThan(businessLock);
    }
    expect(migration).not.toContain("for key share;");
    expect(harness.match(/Start-Process/gu)).toHaveLength(2);
    expect(harness).toContain("LEDGER_WRITE_LOCK_HELD");
    expect(harness).toContain("select pg_sleep(5)");
    expect(harness).toContain("update public.businesses");
    expect(harness).toContain("Archive UPDATE did not wait");
    expect(harness.match(/rollback;/gu)).toHaveLength(2);
  });

  it("allows deletion only through the existing governed business-erasure transaction", async () => {
    const migration = await loadMigration();

    expect(migration).toContain("product_brain_private.business_erasure_authorizations");
    expect(migration).toContain("erasure_auth.transaction_id = txid_current()");
    expect(migration).toContain("erasure_auth.actor_user_id = auth.uid()");
    expect(migration).not.toMatch(/\bauthorization\s*(?:\n|\r|\s)*where\b/u);
    expect(migration).toContain("Experiment Ledger evidence and history are append-only.");
  });

  it("indexes auth references and rejects incoherent samples and future clocks", async () => {
    const migration = await loadMigration();

    for (const index of [
      "experiment_ledger_experiments_created_by_idx",
      "experiment_ledger_transitions_actor_user_idx",
      "experiment_ledger_results_submitted_by_idx",
      "experiment_ledger_analyses_analyzed_by_idx",
      "experiment_ledger_lessons_created_by_idx",
      "experiment_ledger_lesson_transitions_reviewer_user_idx",
    ]) {
      expect(migration).toContain(`create index ${index}`);
    }
    expect(migration.match(/now\(\) \+ interval '5 minutes'/gu)).toHaveLength(7);
    expect(migration).toContain("Result sample counts must be non-negative");
    expect(migration).toContain(
      "(p_result #>> '{sample,analyzed}')::numeric > (p_result #>> '{sample,exposed}')::numeric",
    );
    expect(migration).toContain(
      "(p_result #>> '{sample,exposed}')::numeric\n          > (p_result #>> '{sample,assigned}')::numeric",
    );

    const createBody = migration.match(
      /create or replace function public\.create_experiment_ledger_experiment[\s\S]*?\n\$\$;/u,
    )?.[0];
    const recordBody = migration.match(
      /create or replace function public\.record_experiment_ledger_result_and_analysis[\s\S]*?\n\$\$;/u,
    )?.[0];
    expect(createBody).not.toContain("measurement_sha256(p_definition");
    expect(recordBody).not.toContain("measurement_sha256(p_result");
    expect(recordBody).not.toContain("measurement_sha256(p_analysis");
  });

  it("keeps the authenticated server service behind the pure contract and narrow repository", async () => {
    const [repository, service] = await Promise.all([
      readFile(repositoryUrl, "utf8"),
      readFile(serviceUrl, "utf8"),
    ]);

    expect(repository).toContain('import "server-only"');
    expect(repository).toContain("p_expected_from_state");
    expect(repository).not.toContain("service_role");
    expect(service).toContain('import "server-only"');
    expect(service).toContain("requireUser()");
    expect(service).toContain("submitExperimentResult(experiment, input.result)");
    expect(service).toContain("analyzeExperiment(experiment, result, input.analysis)");
    expect(service).toContain("analysis.next_decision.action_authorized !== false");
    expect(service).not.toContain("execute_marketing_action");
    expect(service).not.toContain("publish_campaign");
  });
});
