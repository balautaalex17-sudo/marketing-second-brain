import "server-only";
import { z } from "zod";
import { JudgmentError, modelRouteSchema, type ModelRoute, type RunPolicy } from "./contracts";

export interface ModelRequest {
  operationId: string;
  task: "diagnose" | "assess";
  instructions: string;
  data: unknown;
  schema: Record<string, unknown>;
  route: ModelRoute;
  signal: AbortSignal;
}
export interface ModelResponse {
  output: unknown;
  responseId: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
}
export interface JudgmentProvider {
  generate(request: ModelRequest): Promise<ModelResponse>;
}
export interface ProviderConfiguration {
  key: string;
  routes: ModelRoute[];
}

export function configuredProvider(
  env: Readonly<Record<string, string | undefined>> = process.env,
): ProviderConfiguration | null {
  if (env.AI_JUDGMENT_ENABLED !== "true" || !env.OPENAI_API_KEY || !env.AI_JUDGMENT_ROUTES)
    return null;
  try {
    const routes = z
      .array(modelRouteSchema)
      .min(1)
      .max(10)
      .parse(JSON.parse(env.AI_JUDGMENT_ROUTES));
    if (
      routes.some(
        (r) =>
          r.provider !== "openai" ||
          r.inputUsdPerMillion <= 0 ||
          r.outputUsdPerMillion <= 0 ||
          !["developers.openai.com", "platform.openai.com"].includes(new URL(r.reference).hostname),
      )
    )
      return null;
    return { key: env.OPENAI_API_KEY, routes };
  } catch {
    return null;
  }
}
export function routeModel(
  routes: ModelRoute[],
  policy: RunPolicy,
  task: "diagnose" | "assess",
  now: string,
  requiredInputBytes = 0,
): ModelRoute {
  // Only configured/evaluated capabilities can select a cheaper route. Self-confidence is not an input.
  const route = routes.find(
    (r) =>
      policy.approvedModels.includes(r.model) &&
      r.evaluatedTasks.includes(task) &&
      r.capabilities.includes("reasoning") &&
      r.capabilities.includes("structured_output") &&
      r.maxInputTokens >= requiredInputBytes &&
      Date.parse(r.pricingValidUntil) > Date.parse(now),
  );
  if (!route)
    throw new JudgmentError(
      "MODEL_UNAVAILABLE",
      "No approved reasoning model with current cost limits is configured for this task.",
    );
  return route;
}
export function costMicrousd(route: ModelRoute, inputTokens: number, outputTokens: number): number {
  if (![inputTokens, outputTokens].every((n) => Number.isSafeInteger(n) && n >= 0))
    throw new JudgmentError(
      "INVALID_USAGE",
      "Provider usage must contain valid integer token counts.",
    );
  return Math.ceil(
    inputTokens * route.inputUsdPerMillion + outputTokens * route.outputUsdPerMillion,
  );
}
export function reserveModelCost(request: Omit<ModelRequest, "signal">): number {
  // UTF-8 bytes + a conservative protocol allowance are an upper bound used for routing,
  // not a tokenizer or a claimed actual usage count. Full route ceiling is reserved.
  const bytes =
    Buffer.byteLength(
      JSON.stringify({
        instructions: request.instructions,
        data: request.data,
        schema: request.schema,
      }),
      "utf8",
    ) + 4096;
  if (bytes > request.route.maxInputTokens)
    throw new JudgmentError(
      "CONTEXT_LIMIT",
      "Permitted evidence exceeds this model's configured input allowance. Narrow the decision question.",
    );
  return costMicrousd(request.route, request.route.maxInputTokens, request.route.maxOutputTokens);
}

export function createOpenAIProvider(
  configuration: ProviderConfiguration,
  fetcher: typeof fetch = fetch,
): JudgmentProvider {
  return {
    async generate(request) {
      // Account availability is checked for each dispatched call; it is not inferred from a model name.
      try {
        const model = await fetcher(
          `https://api.openai.com/v1/models/${encodeURIComponent(request.route.model)}`,
          {
            headers: { Authorization: `Bearer ${configuration.key}` },
            signal: request.signal,
            redirect: "error",
            cache: "no-store",
          },
        );
        if (!model.ok)
          throw new JudgmentError(
            "MODEL_UNAVAILABLE",
            "The configured model is unavailable to this API account.",
          );
        const identity = z.object({ id: z.string() }).parse(await model.json());
        if (identity.id !== request.route.model)
          throw new JudgmentError(
            "MODEL_MISMATCH",
            "Model availability verification returned a different identity.",
          );
      } catch {
        throw new JudgmentError(
          "MODEL_UNAVAILABLE",
          "The configured model could not be verified. No inference request was sent and no inference cost is charged.",
        );
      }
      let response: Response;
      try {
        response = await fetcher("https://api.openai.com/v1/responses", {
          method: "POST",
          signal: request.signal,
          redirect: "error",
          cache: "no-store",
          headers: {
            Authorization: `Bearer ${configuration.key}`,
            "Content-Type": "application/json",
            "X-Client-Request-Id": request.operationId,
          },
          body: JSON.stringify({
            model: request.route.model,
            store: false,
            instructions: request.instructions,
            input: [
              {
                role: "user",
                content: [{ type: "input_text", text: JSON.stringify(request.data) }],
              },
            ],
            text: {
              format: {
                type: "json_schema",
                name: `marketing_${request.task}`,
                strict: true,
                schema: request.schema,
              },
            },
            max_output_tokens: request.route.maxOutputTokens,
            // No shell, SQL, HTTP, publication or spending tools are exposed to the model.
            tools: [],
          }),
        });
      } catch {
        throw new JudgmentError(
          "EXTERNAL_OUTCOME_UNKNOWN",
          "The model request may have reached the provider. Its reserved cost remains held; this operation will not be blindly retried.",
        );
      }
      if (!response.ok) {
        // Do not expose provider response bodies, which may echo sensitive request material.
        throw new JudgmentError(
          response.status >= 500 ? "EXTERNAL_OUTCOME_UNKNOWN" : "PROVIDER_REJECTED",
          `The model provider could not complete the request (HTTP ${response.status}).`,
        );
      }
      const raw = z
        .object({
          id: z.string(),
          model: z.string(),
          status: z.string(),
          usage: z.object({
            input_tokens: z.number().int().nonnegative(),
            output_tokens: z.number().int().nonnegative(),
          }),
          output: z.array(
            z.object({
              type: z.string(),
              content: z
                .array(z.object({ type: z.string(), text: z.string().optional() }))
                .optional(),
            }),
          ),
        })
        .parse(await response.json());
      const parts = raw.output.flatMap((o) => (o.type === "message" ? (o.content ?? []) : []));
      const output = parts
        .filter((c) => c.type === "output_text")
        .map((c) => c.text ?? "")
        .join("");
      // Usage is returned even for refusals/invalid JSON, so the runner can account for charged work.
      let parsed: unknown = null;
      if (raw.status === "completed" && output) {
        try {
          parsed = JSON.parse(output);
        } catch {
          /* bounded repair belongs to the runner */
        }
      }
      return {
        output: parsed,
        responseId: raw.id,
        model: raw.model,
        inputTokens: raw.usage.input_tokens,
        outputTokens: raw.usage.output_tokens,
      };
    },
  };
}
