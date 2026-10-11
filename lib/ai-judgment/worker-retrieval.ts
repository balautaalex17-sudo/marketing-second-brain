import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createDecisionEvidenceBuilder } from "@/lib/decision-context/v0/builder";
import {
  createProductProfessionalRepository,
  type DecisionContextReadClient,
} from "@/lib/decision-context/v0/product-professional-repository";
import { contextFromBundle } from "./evidence";
import { JudgmentError, type JudgmentRun, type ResearchRequest } from "./contracts";

/** Reuses the governed read-only adapters; the stored actor and current DB lease authorize access. */
export async function retrieveForWorker(
  run: JudgmentRun,
  request: ResearchRequest,
  authorize: () => Promise<unknown>,
) {
  await authorize();
  const repository = createProductProfessionalRepository(
    createSupabaseAdminClient() as unknown as DecisionContextReadClient,
  );
  const builder = createDecisionEvidenceBuilder({
    resolveAuthenticatedActor: async () => {
      await authorize();
      return { id: run.actorId, authenticated: true as const };
    },
    verifyBusinessAccess: async ({ actorId, businessId }) => {
      await authorize();
      return {
        allowed: actorId === run.actorId && businessId === run.businessId,
        tenantId: run.tenantId,
      };
    },
    loadProductDecisionContext: (input) => repository.loadProductDecisionContext(input),
    // Research cannot select a new Measurement snapshot. Numerical tools use the original exact snapshot.
    loadExactMeasurementSnapshot: async () => null,
  });
  const bundle = await builder.build({
    businessId: run.businessId,
    task: "Targeted permitted private research",
    query: request.question,
    requestedUses: ["GROWTH_DIAGNOSIS"],
    measurementSnapshotId: null,
  });
  const context = contextFromBundle(
    bundle,
    [],
    new Date().toISOString(),
    run.policy.memoryMaxAgeDays,
  );
  if (context.tenantId !== run.tenantId || context.businessId !== run.businessId)
    throw new JudgmentError("ACCESS_DENIED", "Research scope changed.");
  await authorize();
  return {
    evidence: context.evidence,
    limitation:
      "Targeted governed Product/Professional retrieval. Numerical inputs and reviewed outcomes remain pinned to the original run; no new Measurement snapshot is selected.",
  };
}
