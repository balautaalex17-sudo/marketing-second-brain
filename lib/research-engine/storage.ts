import "server-only";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { policySchema, type ResearchRun } from "./contracts";
import { savedResearchSchema } from "./validation";

export interface ResearchQuery extends PromiseLike<{
  data: unknown;
  error: { code?: string; message: string } | null;
}> {
  select(columns: string): ResearchQuery;
  eq(column: string, value: unknown): ResearchQuery;
  order(column: string, options?: { ascending: boolean }): ResearchQuery;
  range(from: number, to: number): ResearchQuery;
  limit(count: number): ResearchQuery;
  maybeSingle(): ResearchQuery;
}
export interface ResearchClient {
  from(table: string): ResearchQuery;
  rpc(
    name: string,
    args: Record<string, unknown>,
  ): PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>;
}
export const researchClient = () => createSupabaseAdminClient() as unknown as ResearchClient;
export const authoritySchema = z.object({
  tenantId: z.uuid(),
  businessId: z.uuid(),
  actorId: z.uuid(),
  policy: policySchema,
  product: z.string().nullable(),
  professional: z.string().nullable(),
  execution: z.string(),
});
export async function researchAuthority(actorId: string, businessId: string) {
  const result = await researchClient().rpc("research_engine_authority", {
    p_actor_id: actorId,
    p_business_id: businessId,
  });
  if (result.error)
    throw new Error("Research permission or its saved configuration is unavailable.");
  return authoritySchema.parse(result.data);
}
/** Stored model output is data. Scope and the fixed state envelope are rechecked on every read. */
export function parseResearchRun(
  raw: unknown,
  scope: { tenantId: string; businessId: string },
): ResearchRun {
  const result = savedResearchSchema.parse(raw);
  if (
    result.tenantId !== scope.tenantId ||
    result.businessId !== scope.businessId ||
    result.context.tenantId !== scope.tenantId ||
    result.context.businessId !== scope.businessId ||
    result.context.evidence.some(
      (e) => e.tenantId !== scope.tenantId || e.businessId !== scope.businessId,
    )
  )
    throw new Error("Research data is outside this business.");
  return result;
}
export async function mutateResearch(
  operation: string,
  scope: { actorId: string; businessId: string; tenantId: string },
  id: string,
  revision = 0,
  lease: string | null = null,
  run: ResearchRun | null = null,
) {
  const result = await researchClient().rpc("mutate_research_engine", {
    p_operation: operation,
    p_actor_id: scope.actorId,
    p_business_id: scope.businessId,
    p_run_id: id,
    p_revision: revision,
    p_lease: lease,
    p_run: run,
  });
  if (result.error)
    throw new Error(
      result.error.code === "40001"
        ? "Research changed in another worker. Reload the saved run."
        : result.error.code === "22023"
          ? "The research allowance has been reached. Review the saved budget."
          : "Research storage or business permission is unavailable.",
    );
  return parseResearchRun(result.data, scope);
}
export async function readWorkerRun(id: string) {
  const result = await researchClient()
    .from("research_engine_runs")
    .select("tenant_id,business_id,actor_id,run")
    .eq("id", id)
    .maybeSingle();
  if (result.error || !result.data) throw new Error("Research run unavailable.");
  const row = z
    .object({
      tenant_id: z.string(),
      business_id: z.string(),
      actor_id: z.string(),
      run: z.unknown(),
    })
    .parse(result.data);
  return mutateResearch(
    "read",
    { tenantId: row.tenant_id, businessId: row.business_id, actorId: row.actor_id },
    id,
  );
}
