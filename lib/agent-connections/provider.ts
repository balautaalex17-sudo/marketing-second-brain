import "server-only";
import { z } from "zod";
import { JudgmentError, modelRouteSchema } from "@/lib/ai-judgment/contracts";
import type { JudgmentProvider } from "@/lib/ai-judgment/provider";
import { bridgeConfiguration, bridgeRequest, requireAgentConnection } from "./server";
import type { AgentProvider, ConnectionScope } from "./contracts";

// Routes still require evaluated capabilities and an expiry. Zero denotes no API bill;
// call/token/deadline limits and the provider's subscription limits remain enforced.
export function configuredAgentProvider(
  provider: AgentProvider,
  env: Readonly<Record<string, string | undefined>> = process.env,
) {
  if (env.AI_JUDGMENT_ENABLED !== "true" || !bridgeConfiguration(env)) return null;
  try {
    const routes = z
      .array(modelRouteSchema)
      .min(1)
      .max(10)
      .parse(JSON.parse(env.AGENT_MODEL_ROUTES ?? ""))
      .filter((route) => route.provider === (provider === "chatgpt" ? "openai" : "anthropic"));
    const domains =
      provider === "chatgpt"
        ? ["developers.openai.com", "platform.openai.com", "learn.chatgpt.com"]
        : ["platform.claude.com", "code.claude.com"];
    if (
      !routes.length ||
      routes.some(
        (route) =>
          route.inputUsdPerMillion !== 0 ||
          route.outputUsdPerMillion !== 0 ||
          !domains.includes(new URL(route.reference).hostname),
      )
    )
      return null;
    return { routes };
  } catch {
    return null;
  }
}
export function createAccountProvider(
  scope: ConnectionScope,
  provider: AgentProvider,
): JudgmentProvider {
  return {
    async generate(request) {
      await requireAgentConnection(scope, provider);
      const output = z
        .object({
          output: z.unknown(),
          responseId: z.string().min(1),
          model: z.string().min(1),
          inputTokens: z.number().int().nonnegative(),
          outputTokens: z.number().int().nonnegative(),
        })
        .parse(
          await bridgeRequest(
            scope,
            provider,
            "generate",
            {
              operationId: request.operationId,
              model: request.route.model,
              instructions: request.instructions,
              data: request.data,
              schema: request.schema,
              maxOutputTokens: request.route.maxOutputTokens,
            },
            request.signal,
          ),
        );
      if (output.model !== request.route.model)
        throw new JudgmentError(
          "MODEL_MISMATCH",
          "The account returned a different model. Review the configured route.",
        );
      return output;
    },
  };
}
