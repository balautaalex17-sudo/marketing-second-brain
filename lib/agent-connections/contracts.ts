import { z } from "zod";

export const agentProviderSchema = z.enum(["chatgpt", "claude"]);
export type AgentProvider = z.infer<typeof agentProviderSchema>;
export const connectionSchema = z.object({
  connected: z.boolean(),
  email: z.string().nullable(),
  plan: z.string().nullable(),
});
export type AgentConnection = z.infer<typeof connectionSchema>;
export type AgentConnectionView = {
  configured: boolean;
  connection: AgentConnection | null;
  error: string;
};
export const loginSchema = z.object({
  url: z.url().refine((value) => {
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
  }),
  code: z.string().max(100).nullable(),
});
export type AgentLogin = z.infer<typeof loginSchema>;
export type ConnectionScope = { tenantId: string; actorId: string };
