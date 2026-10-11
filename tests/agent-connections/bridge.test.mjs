import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import {
  AccountRuntime,
  CodexSession,
  childEnvironment,
  officialLoginUrl,
  scopeKey,
} from "../../workers/agent-bridge/runtime.mjs";
import { createBridgeServer } from "../../workers/agent-bridge/server.mjs";

const scope = {
  tenantId: "10000000-0000-4000-8000-000000000001",
  actorId: "10000000-0000-4000-8000-000000000002",
};
test("Codex generation uses isolated tools, exact model and structured output with real usage fields", async () => {
  const calls = [];
  const rpc = {
    listeners: new Set(),
    async call(method, params) {
      calls.push({ method, params });
      if (method === "thread/start") return { model: "approved-model", thread: { id: "thread-1" } };
      if (method === "turn/start")
        queueMicrotask(() => {
          const emit = (method, params) => {
            for (const listener of rpc.listeners)
              listener({ method, params: { threadId: "thread-1", ...params } });
          };
          emit("thread/tokenUsage/updated", {
            tokenUsage: { total: { inputTokens: 123, outputTokens: 45 } },
          });
          emit("item/completed", { item: { type: "agentMessage", text: '{"answer":"ok"}' } });
          emit("turn/completed", { turn: { id: "turn-1", status: "completed" } });
        });
      return {};
    },
  };
  const runtime = new AccountRuntime("/unused");
  runtime.codex = async () => rpc;
  const schema = { type: "object" };
  const result = await runtime.generateCodex(
    { directory: "/isolated" },
    {
      model: "approved-model",
      instructions: "Use supplied evidence",
      data: { fact: "private" },
      schema,
      maxOutputTokens: 1000,
    },
  );
  assert.deepEqual(result.output, { answer: "ok" });
  assert.equal(result.inputTokens, 123);
  assert.deepEqual(calls[0].params.environments, []);
  assert.deepEqual(calls[0].params.dynamicTools, []);
  assert.equal(calls[0].params.allowProviderModelFallback, false);
  assert.deepEqual(calls[1].params.outputSchema, schema);
  assert.equal(calls.at(-1).method, "thread/unsubscribe");
});
test("disconnect interrupts an active Codex request rather than returning a fabricated result", async () => {
  const rpc = {
    listeners: new Set(),
    async call(method) {
      return method === "thread/start"
        ? { model: "approved-model", thread: { id: "thread-1" } }
        : {};
    },
    close() {
      for (const listener of this.listeners) listener({ method: "bridge/closed" });
    },
  };
  const runtime = new AccountRuntime("/unused");
  runtime.codex = async () => rpc;
  const controller = new AbortController();
  const pending = runtime.generateCodex(
    { directory: "/isolated" },
    {
      model: "approved-model",
      instructions: "fixture",
      data: {},
      schema: {},
      maxOutputTokens: 1000,
    },
    controller.signal,
  );
  await new Promise((resolve) => setImmediate(resolve));
  controller.abort();
  await assert.rejects(pending, /interrupted/);
  assert.equal(rpc.listeners.size, 0);
});
test("credentials and processes are isolated by tenant and actor", () => {
  assert.notEqual(
    scopeKey(scope),
    scopeKey({ ...scope, actorId: "10000000-0000-4000-8000-000000000003" }),
  );
  assert.notEqual(
    scopeKey(scope),
    scopeKey({ ...scope, tenantId: "10000000-0000-4000-8000-000000000003" }),
  );
  assert.throws(() => scopeKey({ ...scope, actorId: "../../other" }));
  const env = childEnvironment("/isolated", {
    OPENAI_API_KEY: "secret",
    ANTHROPIC_API_KEY: "secret",
    CLAUDE_CODE_OAUTH_TOKEN: "secret",
    CODEX_HOME: "/personal",
    PATH: "/bin",
  });
  assert.equal(env.OPENAI_API_KEY, undefined);
  assert.equal(env.ANTHROPIC_API_KEY, undefined);
  assert.equal(env.CLAUDE_CODE_OAUTH_TOKEN, undefined);
  assert.notEqual(env.CODEX_HOME, "/personal");
  assert.equal(officialLoginUrl("https://claude.ai/oauth/authorize"), true);
  assert.equal(officialLoginUrl("https://claude.ai.evil.test/oauth"), false);
});
test("durable operation marker prevents retry even after a service restart", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "sb-agent-test-"));
  let calls = 0;
  class FakeRuntime extends AccountRuntime {
    async status() {
      return { connected: true };
    }
    async generateClaude() {
      calls++;
      throw new Error("interrupted");
    }
  }
  try {
    const input = { operationId: "one-operation" };
    await assert.rejects(new FakeRuntime(root).generate(scope, "claude", input), /interrupted/);
    await assert.rejects(
      new FakeRuntime(root).generate(scope, "claude", input),
      /already attempted/,
    );
    assert.equal(calls, 1);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
test("disconnected accounts cannot dispatch inference", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "sb-agent-test-"));
  class Disconnected extends AccountRuntime {
    async status() {
      return { connected: false };
    }
    async generateCodex() {
      assert.fail("must not dispatch");
    }
  }
  try {
    await assert.rejects(
      new Disconnected(root).generate(scope, "chatgpt", { operationId: "none" }),
      /not connected/,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
test("RPC initializes and rejects unsolicited tool or credential requests", async () => {
  const child = new EventEmitter();
  child.stdin = new PassThrough();
  child.stdout = new PassThrough();
  child.kill = () => {};
  const sent = [];
  child.stdin.on("data", (chunk) => {
    const message = JSON.parse(chunk.toString());
    sent.push(message);
    if (message.method === "initialize")
      queueMicrotask(() =>
        child.stdout.write(JSON.stringify({ id: message.id, result: {} }) + "\n"),
      );
  });
  const rpc = new CodexSession("/empty", {}, "codex", () => child);
  await rpc.ready;
  child.stdout.write(JSON.stringify({ id: 42, method: "item/tool/call", params: {} }) + "\n");
  assert.equal(sent[0].method, "initialize");
  assert.equal(sent[1].method, "initialized");
  assert.equal(sent[2].error.code, -32601);
  const pending = rpc.call("account/read");
  rpc.close();
  await assert.rejects(pending, /closed/);
});
test("HTTP service requires its private secret and validates identity before dispatch", async () => {
  let calls = 0;
  const runtime = {
    status: async () => {
      calls++;
      return { connected: false, email: null, plan: null };
    },
  };
  const secret = "disposable-test-secret-not-a-real-credential";
  const server = createBridgeServer(runtime, secret);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${server.address().port}/chatgpt/status`;
  try {
    assert.equal(
      (await fetch(url, { method: "POST", body: JSON.stringify({ scope }) })).status,
      401,
    );
    assert.equal(calls, 0);
    const send = (body) =>
      fetch(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${secret}` },
        body: JSON.stringify(body),
      });
    assert.equal((await send({ scope: { ...scope, actorId: "bad" } })).status, 400);
    assert.equal(calls, 0);
    assert.equal((await send({ scope })).status, 200);
    assert.equal(calls, 1);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});
