import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export class BridgeError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export function scopeKey(scope) {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!scope || !uuid.test(scope.tenantId) || !uuid.test(scope.actorId))
    throw new BridgeError(400, "Invalid account scope.");
  return createHash("sha256")
    .update(`${scope.tenantId.toLowerCase()}:${scope.actorId.toLowerCase()}`)
    .digest("hex");
}
export function childEnvironment(directory, source = process.env) {
  const env = {};
  // Never inherit API keys, alternate providers, personal CLI homes, plugins, or session tokens.
  for (const key of [
    "PATH",
    "Path",
    "SystemRoot",
    "WINDIR",
    "COMSPEC",
    "PATHEXT",
    "TEMP",
    "TMP",
    "LANG",
  ])
    if (source[key]) env[key] = source[key];
  return {
    ...env,
    CODEX_HOME: path.join(directory, "codex"),
    CLAUDE_CONFIG_DIR: path.join(directory, "claude"),
    CLAUDE_CODE_SAFE_MODE: "1",
  };
}
export function officialLoginUrl(value) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      [
        "auth.openai.com",
        "chatgpt.com",
        "claude.ai",
        "platform.claude.com",
        "console.anthropic.com",
      ].includes(url.hostname)
    );
  } catch {
    return false;
  }
}

export class CodexSession {
  constructor(directory, env, executable = "codex", launch = spawn) {
    this.pending = new Map();
    this.listeners = new Set();
    this.nextId = 0;
    this.closed = false;
    this.process = launch(
      executable,
      [
        "app-server",
        "-c",
        'cli_auth_credentials_store="file"',
        "-c",
        'forced_login_method="chatgpt"',
        "-c",
        "features.shell_tool=false",
        "-c",
        "features.unified_exec=false",
        "-c",
        "features.multi_agent=false",
        "-c",
        "agents.enabled=false",
        "-c",
        "features.image_generation=false",
        "-c",
        "features.view_image=false",
        "-c",
        "features.code_mode=false",
        "-c",
        "features.tool_suggest=false",
        "-c",
        "features.shell_snapshot=false",
        "-c",
        "features.apps=false",
        "-c",
        "features.remote_plugin=false",
        "-c",
        "features.hooks=false",
        "-c",
        'web_search="disabled"',
      ],
      { cwd: directory, env, windowsHide: true, stdio: ["pipe", "pipe", "ignore"] },
    );
    this.process.on("error", () => this.close());
    this.process.on("exit", () => this.close());
    this.process.stdin.on("error", () => this.close());
    this.lines = createInterface({ input: this.process.stdout });
    this.lines.on("line", (line) => {
      try {
        const message = JSON.parse(line);
        if (message.id !== undefined && message.method) {
          // No tool calls, approvals, or credential requests are delegated back to the app.
          this.send({
            id: message.id,
            error: { code: -32601, message: "Client operations are disabled." },
          });
        } else if (message.id !== undefined) {
          const pending = this.pending.get(message.id);
          if (!pending) return;
          this.pending.delete(message.id);
          clearTimeout(pending.timer);
          if (message.error)
            pending.reject(new BridgeError(409, "Codex could not complete the operation."));
          else pending.resolve(message.result);
        } else for (const listener of this.listeners) listener(message);
      } catch {
        this.close();
      }
    });
    this.ready = this.call("initialize", {
      clientInfo: { name: "second_brain", title: "Second Brain", version: "0.1.0" },
      capabilities: { experimentalApi: true },
    }).then(() => this.send({ method: "initialized", params: {} }));
    this.ready.catch(() => {});
  }
  send(message) {
    if (!this.closed) this.process.stdin.write(`${JSON.stringify(message)}\n`);
  }
  call(method, params = {}) {
    if (this.closed) return Promise.reject(new BridgeError(503, "Codex is unavailable."));
    return new Promise((resolve, reject) => {
      const id = ++this.nextId;
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new BridgeError(503, "Codex operation timed out."));
      }, 25_000);
      this.pending.set(id, { resolve, reject, timer });
      this.send({ id, method, params });
    });
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    this.process.kill();
    this.lines?.close();
    for (const item of this.pending.values()) {
      clearTimeout(item.timer);
      item.reject(new BridgeError(503, "Codex connection closed."));
    }
    this.pending.clear();
    for (const listener of this.listeners) listener({ method: "bridge/closed" });
  }
}

export class AccountRuntime {
  constructor(root, options = {}) {
    this.root = path.resolve(root);
    this.options = options;
    this.accounts = new Map();
  }
  async account(scope) {
    const key = scopeKey(scope);
    if (!this.accounts.has(key)) {
      if (this.accounts.size >= 100)
        throw new BridgeError(503, "Account service capacity reached.");
      const directory = path.join(this.root, key);
      this.accounts.set(
        key,
        (async () => {
          for (const part of ["", "codex", "claude", "work", "operations"])
            await mkdir(path.join(directory, part), { recursive: true, mode: 0o700 });
          return {
            directory,
            env: childEnvironment(directory),
            codex: null,
            login: null,
            loginProcess: null,
            active: new Set(),
            busy: false,
          };
        })(),
      );
    }
    return this.accounts.get(key);
  }
  async codex(account) {
    if (!account.codex || account.codex.closed)
      account.codex = new CodexSession(
        path.join(account.directory, "work"),
        account.env,
        this.options.codex,
      );
    await account.codex.ready;
    return account.codex;
  }
  async claude(account, args, input = "", signal, timeout = 25_000) {
    return new Promise((resolve, reject) => {
      const child = spawn(this.options.claude ?? "claude", args, {
        cwd: path.join(account.directory, "work"),
        env: account.env,
        windowsHide: true,
        stdio: ["pipe", "pipe", "pipe"],
      });
      account.active.add(child);
      let output = "";
      const cancel = () => child.kill();
      const timer = setTimeout(cancel, timeout);
      signal?.addEventListener("abort", cancel, { once: true });
      child.stdin.on("error", () => {});
      child.stdout.on("data", (chunk) => {
        output += chunk;
        if (output.length > 2_000_000) child.kill();
      });
      child.stderr.resume();
      child.on("error", () => reject(new BridgeError(503, "Claude Code is unavailable.")));
      child.on("close", (code) => {
        clearTimeout(timer);
        account.active.delete(child);
        signal?.removeEventListener("abort", cancel);
        if (args[0] === "auth" && args[1] === "logout" && code === 0) return resolve({});
        try {
          resolve(JSON.parse(output));
        } catch {
          reject(new BridgeError(503, "Claude Code did not return a complete response."));
        }
      });
      child.stdin.end(input);
      if (signal?.aborted) cancel();
    });
  }
  async status(scope, provider) {
    const account = await this.account(scope);
    if (provider === "chatgpt") {
      const rpc = await this.codex(account);
      const { account: identity } = await rpc.call("account/read", { refreshToken: true });
      return {
        connected: identity?.type === "chatgpt",
        email: identity?.type === "chatgpt" ? (identity.email ?? null) : null,
        plan: identity?.type === "chatgpt" ? (identity.planType ?? null) : null,
      };
    }
    const identity = await this.claude(account, ["auth", "status", "--json"]);
    return {
      connected: identity.loggedIn === true && identity.authMethod === "claude.ai",
      email: identity.authMethod === "claude.ai" ? (identity.email ?? null) : null,
      plan: identity.authMethod === "claude.ai" ? (identity.subscriptionType ?? null) : null,
    };
  }
  async login(scope, provider) {
    const account = await this.account(scope);
    if (account.busy) throw new BridgeError(409, "An agent is still running.");
    if (account.login) throw new BridgeError(409, "Finish or cancel the existing sign-in.");
    account.login = provider;
    try {
      if (provider === "chatgpt") {
        const rpc = await this.codex(account);
        const reset = (event) => {
          if (event.method === "account/login/completed" || event.method === "bridge/closed") {
            account.login = null;
            rpc.listeners.delete(reset);
          }
        };
        rpc.listeners.add(reset);
        const result = await rpc.call("account/login/start", { type: "chatgptDeviceCode" });
        if (!officialLoginUrl(result.verificationUrl))
          throw new BridgeError(502, "Invalid sign-in URL.");
        return { url: result.verificationUrl, code: result.userCode };
      }
      return await new Promise((resolve, reject) => {
        // The unmodified binary owns OAuth, the browser callback, and credential storage.
        const child = spawn(this.options.claude ?? "claude", ["auth", "login"], {
          cwd: path.join(account.directory, "work"),
          env: account.env,
          windowsHide: true,
          stdio: ["pipe", "pipe", "pipe"],
        });
        account.loginProcess = child;
        let text = "",
          found = false;
        const timer = setTimeout(() => child.kill(), 300_000);
        const receive = (chunk) => {
          text = (text + chunk.toString()).slice(-20_000);
          for (const match of text.matchAll(/https:\/\/[^\s\x1b<>]+/g))
            if (officialLoginUrl(match[0])) {
              found = true;
              resolve({ url: match[0], code: null });
              break;
            }
        };
        child.stdout.on("data", receive);
        child.stderr.on("data", receive);
        child.stdin.on("error", () => {});
        child.on("error", () => reject(new BridgeError(503, "Claude Code is unavailable.")));
        child.on("close", () => {
          clearTimeout(timer);
          account.login = null;
          account.loginProcess = null;
          if (!found) reject(new BridgeError(503, "Claude sign-in could not start."));
        });
      });
    } catch (error) {
      account.login = null;
      throw error;
    }
  }
  async logout(scope, provider) {
    const account = await this.account(scope);
    if (account.login && account.login !== provider)
      throw new BridgeError(409, "Finish the other sign-in first.");
    // Stop work and pending login before revoking so late callbacks cannot reconnect it.
    if (provider === "chatgpt") {
      account.codex?.close();
      account.codex = null;
      const rpc = await this.codex(account);
      await rpc.call("account/logout");
    } else {
      if (account.loginProcess) {
        const child = account.loginProcess;
        await new Promise((resolve) => {
          child.once("close", resolve);
          child.kill();
        });
      }
      for (const child of account.active) child.kill();
      await this.claude(account, ["auth", "logout"]);
    }
    account.login = null;
    return this.status(scope, provider);
  }
  async generate(scope, provider, input, signal) {
    const account = await this.account(scope);
    if (account.busy || account.login)
      throw new BridgeError(409, "Account busy or sign-in pending.");
    account.busy = true;
    try {
      if (!(await this.status(scope, provider)).connected)
        throw new BridgeError(409, "Account not connected.");
      const operation = createHash("sha256").update(input.operationId).digest("hex");
      // Durable, exclusive marker prevents redispatch after timeout or service restart.
      try {
        await writeFile(path.join(account.directory, "operations", operation), provider, {
          flag: "wx",
          mode: 0o600,
        });
      } catch {
        throw new BridgeError(409, "Operation already attempted; reconcile before retrying.");
      }
      if (signal?.aborted) throw new BridgeError(503, "Request cancelled.");
      return provider === "chatgpt"
        ? await this.generateCodex(account, input, signal)
        : await this.generateClaude(account, input, signal);
    } finally {
      account.busy = false;
    }
  }
  async generateCodex(account, input, signal) {
    const rpc = await this.codex(account);
    const started = await rpc.call("thread/start", {
      model: input.model,
      modelProvider: "openai",
      allowProviderModelFallback: false,
      ephemeral: true,
      cwd: path.join(account.directory, "work"),
      approvalPolicy: "never",
      sandbox: "read-only",
      environments: [],
      dynamicTools: [],
      selectedCapabilityRoots: [],
      baseInstructions: input.instructions,
      config: { model_max_output_tokens: input.maxOutputTokens },
    });
    if (started.model !== input.model) throw new BridgeError(409, "Model unavailable.");
    const threadId = started.thread.id;
    return new Promise((resolve, reject) => {
      let text = "",
        usage = null,
        turnId = null,
        settled = false;
      const finish = (error, result) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        rpc.listeners.delete(listener);
        signal?.removeEventListener("abort", cancel);
        rpc.call("thread/unsubscribe", { threadId }).catch(() => {});
        if (error) reject(error);
        else resolve(result);
      };
      const cancel = () => {
        rpc.close();
      };
      const timer = setTimeout(cancel, 170_000);
      const listener = (event) => {
        if (event.method === "bridge/closed")
          return finish(new BridgeError(503, "Agent connection interrupted; reconcile usage."));
        const p = event.params;
        if (p?.threadId !== threadId) return;
        if (event.method === "thread/tokenUsage/updated") usage = p.tokenUsage.total;
        if (event.method === "item/completed" && p.item.type === "agentMessage") text = p.item.text;
        if (event.method === "turn/completed") {
          turnId = p.turn.id;
          if (p.turn.status !== "completed" || !usage)
            return finish(new BridgeError(503, "Agent output or usage is incomplete."));
          let output = null;
          try {
            output = JSON.parse(text);
          } catch {
            /* runner accounts usage and handles invalid output */
          }
          finish(null, {
            output,
            responseId: `codex:${threadId}:${turnId}`,
            model: started.model,
            inputTokens: usage.inputTokens,
            outputTokens: usage.outputTokens,
          });
        }
      };
      rpc.listeners.add(listener);
      signal?.addEventListener("abort", cancel, { once: true });
      if (signal?.aborted) return cancel();
      rpc
        .call("turn/start", {
          threadId,
          input: [{ type: "text", text: JSON.stringify(input.data) }],
          outputSchema: input.schema,
        })
        .catch((error) => finish(error));
    });
  }
  async generateClaude(account, input, signal) {
    const result = await this.claude(
      account,
      [
        "-p",
        "--safe-mode",
        "--output-format",
        "json",
        "--model",
        input.model,
        "--tools",
        "",
        "--strict-mcp-config",
        "--mcp-config",
        '{"mcpServers":{}}',
        "--disable-slash-commands",
        "--no-session-persistence",
        "--system-prompt",
        input.instructions,
        "--json-schema",
        JSON.stringify(input.schema),
      ],
      JSON.stringify(input.data),
      signal,
      170_000,
    );
    const models = Object.keys(result.modelUsage ?? {});
    if (models.length !== 1 || models[0] !== input.model || result.is_error || !result.usage)
      throw new BridgeError(503, "Claude result or model usage could not be verified.");
    const usage = result.usage;
    return {
      output: result.structured_output ?? null,
      responseId: `claude:${result.session_id}`,
      model: models[0],
      inputTokens:
        usage.input_tokens +
        (usage.cache_read_input_tokens ?? 0) +
        (usage.cache_creation_input_tokens ?? 0),
      outputTokens: usage.output_tokens,
    };
  }
  async close() {
    for (const value of this.accounts.values()) {
      const account = await value;
      account.codex?.close();
      account.loginProcess?.kill();
      for (const child of account.active) child.kill();
    }
  }
}
