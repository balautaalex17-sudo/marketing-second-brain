import { z } from "zod";

const optionalUrl = z.string().url();
const logLevelSchema = z.enum(["debug", "info", "warn", "error"]);
const optionalNonEmptyString = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.string().min(1).optional(),
);
const optionalNonEmptyUrl = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.string().url().optional(),
);
const disabledByDefaultFlag = z
  .enum(["true", "false"])
  .default("false")
  .transform((value) => value === "true");

export const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: optionalUrl,
  NEXT_PUBLIC_SUPABASE_URL: optionalUrl,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
});

export const serverEnvSchema = publicEnvSchema.extend({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  INNGEST_EVENT_KEY: optionalNonEmptyString,
  INNGEST_SIGNING_KEY: optionalNonEmptyString,
  PAID_ADS_CANARY_RUNTIME_ENABLED: disabledByDefaultFlag,
  LOG_LEVEL: logLevelSchema.optional(),
  SENTRY_DSN: optionalNonEmptyUrl,
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;
export type RuntimeEnvironment = Record<string, string | undefined>;

export class AppConfigurationError extends Error {
  constructor(scope: "public" | "server", issues: readonly string[]) {
    super(`${scope} environment configuration is missing or invalid: ${issues.join(", ")}`);
    this.name = "AppConfigurationError";
  }
}

function parseOrThrow<T>(
  schema: z.ZodType<T>,
  scope: "public" | "server",
  environment: RuntimeEnvironment,
): T {
  const result = schema.safeParse(environment);
  if (result.success) return result.data;

  const fields = result.error.issues.map((issue) => issue.path.join(".") || "environment");
  throw new AppConfigurationError(scope, fields);
}

export function parsePublicEnv(environment: RuntimeEnvironment): PublicEnv {
  return parseOrThrow(publicEnvSchema, "public", environment);
}

export function parseServerEnv(environment: RuntimeEnvironment): ServerEnv {
  return parseOrThrow(serverEnvSchema, "server", environment);
}

// This function is deliberately lazy. Next.js can compile without local credentials,
// while a browser client fails clearly only when it actually needs Supabase.
export function getPublicEnv(): PublicEnv {
  return parsePublicEnv({
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
}

export function getLogLevel(
  environment: RuntimeEnvironment = { LOG_LEVEL: process.env.LOG_LEVEL },
): z.infer<typeof logLevelSchema> {
  return logLevelSchema.catch("info").parse(environment.LOG_LEVEL);
}
