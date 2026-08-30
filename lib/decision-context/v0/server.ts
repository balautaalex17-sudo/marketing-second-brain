import "server-only";

import { z } from "zod";

import { requireUser } from "@/lib/auth/require-user";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { createDecisionEvidenceBuilder } from "./builder";
import {
  DecisionEvidenceAuthorityError,
  type DecisionEvidenceBundle,
  type DecisionEvidenceInput,
} from "./contract";
import {
  createMeasurementSnapshotRepository,
  type MeasurementReadClient,
} from "./measurement-repository";
import {
  createProductProfessionalRepository,
  type DecisionContextReadClient,
} from "./product-professional-repository";
import {
  createSupabaseMeasurementExactRecordHashReader,
  type DecisionContextHashRpcClient,
} from "./supabase-hash-reader";

const businessScopeSchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().uuid(),
});

export type DecisionContextSupabaseClient = MeasurementReadClient &
  DecisionContextReadClient &
  DecisionContextHashRpcClient;

async function authenticatedReadClient(): Promise<DecisionContextSupabaseClient> {
  const client = await createSupabaseServerClient();
  type ReadTable =
    Parameters<DecisionContextReadClient["from"]>[0] | Parameters<MeasurementReadClient["from"]>[0];
  const from = (table: ReadTable) => client.from(table);
  return {
    from: from as DecisionContextSupabaseClient["from"],
    rpc: (functionName, args) => client.rpc(functionName, args),
  };
}

export interface DecisionEvidenceServerDependencies {
  /** Request-scoped authenticated transport override for deterministic adapter tests. */
  readonly readClientFactory?: () => Promise<DecisionContextSupabaseClient>;
  readonly clock?: () => string;
}

/**
 * Builds an authenticated server entry point from concrete read-only Product,
 * Measurement, and Professional adapters. The existing Candidate.6 route-ticket
 * loader is deliberately not imported because route registration writes metadata.
 */
export function createDecisionEvidenceServer(
  dependencies: DecisionEvidenceServerDependencies = {},
): Readonly<{
  buildDecisionEvidenceBundle(input: DecisionEvidenceInput): Promise<DecisionEvidenceBundle>;
}> {
  const readClientFactory = dependencies.readClientFactory ?? authenticatedReadClient;
  const builder = createDecisionEvidenceBuilder({
    resolveAuthenticatedActor: async () => {
      const user = await requireUser();
      return { id: user.id, authenticated: true as const };
    },
    verifyBusinessAccess: async ({ businessId }) => {
      const result = await (
        await readClientFactory()
      )
        .from("businesses")
        .select("id, tenant_id")
        .eq("id", businessId)
        .maybeSingle();
      if (result.error) {
        throw new DecisionEvidenceAuthorityError(
          "BUSINESS_ACCESS_CHECK_FAILED",
          `Business access could not be verified: ${result.error.message}`,
        );
      }
      if (result.data === null) return { allowed: false, tenantId: null };
      const business = businessScopeSchema.parse(result.data);
      return { allowed: true, tenantId: business.tenant_id };
    },
    loadProductDecisionContext: async (input) =>
      createProductProfessionalRepository(await readClientFactory(), {
        clock: dependencies.clock,
      }).loadProductDecisionContext(input),
    loadExactMeasurementSnapshot: async ({ snapshotId, businessId, tenantId, requestedUses }) => {
      const client = await readClientFactory();
      const repository = createMeasurementSnapshotRepository(
        client,
        createSupabaseMeasurementExactRecordHashReader(client),
      );
      return repository.loadExactSnapshot({ snapshotId, businessId, tenantId, requestedUses });
    },
    clock: dependencies.clock,
  });
  return Object.freeze({ buildDecisionEvidenceBundle: builder.build });
}

export async function buildDecisionEvidenceBundle(
  input: DecisionEvidenceInput,
  dependencies: DecisionEvidenceServerDependencies = {},
): Promise<DecisionEvidenceBundle> {
  return createDecisionEvidenceServer(dependencies).buildDecisionEvidenceBundle(input);
}
