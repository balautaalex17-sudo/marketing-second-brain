import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

// Local Docker only. No URL, credentials, provider, or hosted database option.
const container = "supabase_db_marketing-second-brain";
const database = `canary_race_${randomUUID().replaceAll("-", "")}`;
assert.match(database, /^canary_race_[a-f0-9]{32}$/);

function command(args, input = "", onOutput = () => {}) {
  const child = spawn("docker", ["exec", "-i", container, ...args], {
    windowsHide: true,
    stdio: ["pipe", "pipe", "pipe"],
  });
  let stdout = "";
  let stderr = "";
  const done = new Promise((resolve, reject) => {
    child.on("error", reject);
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
      onOutput(stdout);
    });
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("close", (code) => resolve({ code, stdout, stderr }));
  });
  child.stdin.on("error", () => {});
  child.stdin.end(input);
  return done;
}

async function sql(statement, db = database, onOutput) {
  return command(
    ["psql", "-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", db],
    statement,
    onOutput,
  );
}

async function checked(statement, db = database) {
  const result = await sql(statement, db);
  assert.equal(result.code, 0, result.stderr);
  return result.stdout.trim();
}

const actor = "81000000-0000-0000-0000-000000000002";
const business = "83000000-0000-0000-0000-000000000001";
const experiment = "84000000-0000-0000-0000-000000000001";
const identity = `set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claim.sub','${actor}',true);`;
const fixture = await readFile(
  new URL("../../supabase/tests/010_experiment_ledger_persistence.test.sql", import.meta.url),
  "utf8",
);
assert.equal(fixture.split("-- RLS and least-privilege shape.").length, 2);
const setup = fixture
  .split("-- RLS and least-privilege shape.")[0]
  .replace(/select plan\(\d+\);/, "")
  .replaceAll("pg_temp.", "race_fixture.");

function transition(id = randomUUID(), from = "DRAFT", to = "READY_FOR_REVIEW", day = 21) {
  return `select public.transition_experiment_ledger_experiment(
    '${id}','${experiment}','${from}','${to}','2026-08-${day}T09:00:00Z',
    'Synthetic concurrency fixture.', '${to === "APPROVED" ? '{"approval_id":"synthetic:race"}' : "{}"}'::jsonb);`;
}

async function seed(completed = false) {
  await checked(`create schema race_fixture; grant usage on schema race_fixture to authenticated;
    ${setup}
    ${identity}
    select public.create_experiment_ledger_experiment(race_fixture.ledger_definition(
      '${experiment}','82000000-0000-0000-0000-000000000001','${business}'),repeat('1',64));
    commit;`);
  if (completed) {
    const states = ["DRAFT", "READY_FOR_REVIEW", "APPROVED", "SCHEDULED", "RUNNING", "COMPLETED"];
    await checked(
      `begin; ${identity} ${states
        .slice(1)
        .map((state, i) => transition(randomUUID(), states[i], state, 21 + i))
        .join("\n")} commit;`,
    );
  }
}

async function race(name, first, second, expectedSecondSuccess, expectedCounts) {
  let signal;
  const ready = new Promise((resolve) => (signal = resolve));
  const a = sql(
    `begin; set local statement_timeout='15s'; ${first}
     select 'RACE_LOCK_HELD'; select pg_sleep(2); commit;`,
    database,
    (output) => {
      if (output.includes("RACE_LOCK_HELD")) signal(true);
    },
  );
  void a.then(() => signal(false));
  assert.equal(await ready, true, `${name}: first writer failed before lock signal`);
  const started = Date.now();
  const b = await sql(`begin; set local statement_timeout='15s'; ${second} commit;`);
  const elapsed = Date.now() - started;
  const firstResult = await a;
  assert.equal(firstResult.code, 0, firstResult.stderr);
  assert.equal(b.code === 0, expectedSecondSuccess, `${name}: ${b.stderr}`);
  assert.ok(elapsed >= 1200, `${name}: competing writer did not wait for the lock (${elapsed}ms)`);
  const counts = await checked(`select concat_ws(',',
    (select count(*) from public.experiment_ledger_experiments),
    (select count(*) from public.experiment_ledger_transitions),
    (select count(*) from public.experiment_ledger_results),
    (select count(*) from public.experiment_ledger_analyses),
    (select count(*) from public.experiment_ledger_lessons));`);
  assert.equal(counts, expectedCounts, `${name}: partial or unexpected durable state`);
  console.log(`PASS ${name}: lock wait ${elapsed}ms; durable counts ${counts}`);
}

let created = false;
try {
  assert.equal(
    await checked(`select count(*) from pg_database where datname='${database}';`, "postgres"),
    "0",
  );
  const dump = await command([
    "pg_dump",
    "-U",
    "postgres",
    "-d",
    "postgres",
    "--schema-only",
    "--no-owner",
  ]);
  assert.equal(dump.code, 0, dump.stderr);
  await checked(`create database ${database};`, "postgres");
  created = true;
  await checked(dump.stdout);
  await seed();
  await race(
    "transition vs transition",
    `${identity}${transition()}`,
    `${identity}${transition()}`,
    false,
    "1,1,0,0,0",
  );
} finally {
  // Drop only the random database created by this invocation, never postgres or a supplied name.
  if (created) await checked(`drop database ${database} with (force);`, "postgres");
}
