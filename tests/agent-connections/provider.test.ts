import { afterEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { configuredAgentProvider, createAccountProvider } from "@/lib/agent-connections/provider";
import { bridgeConfiguration } from "@/lib/agent-connections/server";
import { route } from "../ai-judgment/fixtures";
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
const env = {
  AI_JUDGMENT_ENABLED: "true",
  AGENT_BRIDGE_URL: "http://127.0.0.1:4319",
  AGENT_BRIDGE_SECRET: "disposable-fixture-secret-over-32-characters",
  AGENT_MODEL_ROUTES: JSON.stringify([{ ...route, inputUsdPerMillion: 0, outputUsdPerMillion: 0 }]),
};
it("requires configured account service and separates provider routes without API fallback", () => {
  expect(configuredAgentProvider("chatgpt", env)?.routes[0].inputUsdPerMillion).toBe(0);
  expect(configuredAgentProvider("claude", env)).toBeNull();
  expect(configuredAgentProvider("chatgpt", { OPENAI_API_KEY: "some-api-key" })).toBeNull();
  expect(bridgeConfiguration({ ...env, AGENT_BRIDGE_URL: "http://public.example" })).toBeNull();
});
it("checks connection before transmitting business evidence", async () => {
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
  const fetcher = vi
    .fn()
    .mockResolvedValue(new Response(JSON.stringify({ connected: false, email: null, plan: null })));
  vi.stubGlobal("fetch", fetcher);
  const provider = createAccountProvider(
    {
      tenantId: "10000000-0000-4000-8000-000000000001",
      actorId: "10000000-0000-4000-8000-000000000002",
    },
    "chatgpt",
  );
  await expect(
    provider.generate({
      operationId: "one",
      task: "diagnose",
      instructions: "private",
      data: "private business facts",
      schema: {},
      route,
      signal: new AbortController().signal,
    }),
  ).rejects.toThrow("Connect ChatGPT");
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(fetcher.mock.calls[0]?.[0]).toContain("/status");
  expect(fetcher.mock.calls[0]?.[1].body).not.toContain("private business facts");
});
