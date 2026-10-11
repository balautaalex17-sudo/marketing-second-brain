import { createServer } from "node:http";
import { timingSafeEqual } from "node:crypto";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import { AccountRuntime, BridgeError } from "./runtime.mjs";

const requestSchema = z.strictObject({
  scope: z.strictObject({ tenantId: z.uuid(), actorId: z.uuid() }),
  input: z.unknown().optional(),
});
const generationSchema = z.strictObject({
  operationId: z.string().min(1).max(200),
  model: z.string().min(1).max(200),
  instructions: z.string().max(100_000),
  data: z.unknown(),
  schema: z.record(z.string(), z.unknown()),
  maxOutputTokens: z.number().int().min(1000).max(20000),
});
export function createBridgeServer(runtime, secret) {
  if (!secret || secret.length < 32)
    throw new Error("AGENT_BRIDGE_SECRET must contain at least 32 characters.");
  return createServer(async (request, response) => {
    const send = (status, value) => {
      if (!response.destroyed) {
        response.writeHead(status, {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        });
        response.end(JSON.stringify(value));
      }
    };
    const supplied = Buffer.from(request.headers.authorization ?? "");
    const expected = Buffer.from(`Bearer ${secret}`);
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected))
      return send(401, { error: "Unauthorized." });
    const route = /^\/(chatgpt|claude)\/(status|login|logout|generate)$/.exec(request.url ?? "");
    if (request.method !== "POST" || !route) return send(404, { error: "Not found." });
    const controller = new AbortController();
    response.on("close", () => {
      if (!response.writableEnded) controller.abort();
    });
    try {
      let body = "";
      for await (const chunk of request) {
        body += chunk;
        if (Buffer.byteLength(body) > 1_000_000) throw new BridgeError(413, "Request too large.");
      }
      const { scope, input } = requestSchema.parse(JSON.parse(body));
      const [, provider, action] = route;
      const result =
        action === "generate"
          ? await runtime.generate(
              scope,
              provider,
              generationSchema.parse(input),
              controller.signal,
            )
          : await runtime[action](scope, provider);
      send(200, result);
    } catch (error) {
      send(
        error instanceof BridgeError
          ? error.status
          : error instanceof z.ZodError || error instanceof SyntaxError
            ? 400
            : 503,
        { error: "The account operation could not complete." },
      );
    }
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.env.AGENT_BRIDGE_STORAGE)
    throw new Error(
      "Set AGENT_BRIDGE_STORAGE to a private persistent directory outside the repository.",
    );
  const runtime = new AccountRuntime(process.env.AGENT_BRIDGE_STORAGE, {
    codex: process.env.CODEX_BINARY,
    claude: process.env.CLAUDE_BINARY,
  });
  const server = createBridgeServer(runtime, process.env.AGENT_BRIDGE_SECRET);
  server.requestTimeout = 200_000;
  server.listen(Number(process.env.AGENT_BRIDGE_PORT ?? 4319), "127.0.0.1", () =>
    console.log("Agent account service listening on loopback."),
  );
  for (const signal of ["SIGTERM", "SIGINT"])
    process.on(signal, () => {
      server.close();
      void runtime.close();
    });
}
