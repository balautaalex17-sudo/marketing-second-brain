import "server-only";
import { z } from "zod";
import { JudgmentError } from "@/lib/ai-judgment/contracts";
import {
  connectionSchema,
  loginSchema,
  type AgentProvider,
  type ConnectionScope,
} from "./contracts";

export function bridgeConfiguration(
  env: Readonly<Record<string, string | undefined>> = process.env,
) {
  try {
    const url = new URL(env.AGENT_BRIDGE_URL ?? "");
    if (
      url.protocol !== "https:" &&
      !(url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
    )
      return null;
    if (url.username || url.password || url.search || url.hash || url.pathname !== "/") return null;
    const secret = env.AGENT_BRIDGE_SECRET;
    return secret && secret.length >= 32 ? { url: url.origin, secret } : null;
  } catch {
    return null;
  }
}

export async function bridgeRequest(
  scope: ConnectionScope,
  provider: AgentProvider,
  action: "status" | "login" | "logout" | "generate",
  input?: unknown,
  signal?: AbortSignal,
) {
  z.uuid().parse(scope.tenantId);
  z.uuid().parse(scope.actorId);
  const configuration = bridgeConfiguration();
  if (!configuration)
    throw new JudgmentError(
      "MODEL_UNAVAILABLE",
      "The account connection service is not configured. Ask the workspace administrator to finish setup.",
    );
  let response: Response;
  try {
    response = await fetch(`${configuration.url}/${provider}/${action}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${configuration.secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ scope, input }),
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(180_000)])
        : AbortSignal.timeout(30_000),
      cache: "no-store",
      redirect: "error",
    });
  } catch {
    throw new JudgmentError(
      action === "generate" ? "EXTERNAL_OUTCOME_UNKNOWN" : "MODEL_UNAVAILABLE",
      action === "generate"
        ? "The agent connection was interrupted. Usage may have occurred; this call will not be retried automatically."
        : "The account connection service is unavailable. Try again when it is online.",
    );
  }
  if (!response.ok)
    throw new JudgmentError(
      action === "generate" && response.status >= 500
        ? "EXTERNAL_OUTCOME_UNKNOWN"
        : "MODEL_UNAVAILABLE",
      response.status === 401 || response.status === 409
        ? "Connect your account in Channels before running agents. Finish any pending sign-in first."
        : "The agent service could not complete this request. Check its connection and account limits.",
    );
  return response.json() as Promise<unknown>;
}
export async function readAgentConnection(scope: ConnectionScope, provider: AgentProvider) {
  return connectionSchema.parse(await bridgeRequest(scope, provider, "status"));
}
export async function loadAgentConnectionView(scope: ConnectionScope, provider: AgentProvider) {
  const configured = !!bridgeConfiguration();
  if (!configured) return { configured, connection: null, error: "" };
  try {
    return { configured, connection: await readAgentConnection(scope, provider), error: "" };
  } catch {
    return {
      configured,
      connection: null,
      error: "The account service is unavailable. Check the connection to try again.",
    };
  }
}
export async function connectAgent(scope: ConnectionScope, provider: AgentProvider) {
  return loginSchema.parse(await bridgeRequest(scope, provider, "login"));
}
export async function disconnectAgent(scope: ConnectionScope, provider: AgentProvider) {
  return connectionSchema.parse(await bridgeRequest(scope, provider, "logout"));
}
export async function requireAgentConnection(scope: ConnectionScope, provider: AgentProvider) {
  if (!(await readAgentConnection(scope, provider)).connected)
    throw new JudgmentError(
      "MODEL_UNAVAILABLE",
      `Connect ${provider === "chatgpt" ? "ChatGPT" : "Claude"} in Channels before running agents.`,
    );
}
