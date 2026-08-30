import "server-only";

import { z } from "zod";

import { requireUser } from "@/lib/auth/require-user";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { createDecisionEvidenceBuilder, type DecisionEvidencePorts } from "./builder";
import {
  DecisionEvidenceAuthorityError,
  type DecisionEvidenceBundle,
  type DecisionEvidenceInput,
} from "./contract";
import {
  createMeasurementSnapshotRepository,
  type MeasurementExactRecordHashReader,
  type MeasurementReadClient,
} from "./measurement-repository";

const businessScopeSchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().uuid(),
});

async function authenticatedReadClient(): Promise<MeasurementReadClient> {
  return (await createSupabaseServerClient()) as unknown as MeasurementReadClient;
}

export interface DecisionEvidenceServerDependencies {
  /** Candidate.6-compatible reader that performs no registration, mutation, or writeback. */
  readonly loadProductDecisionContext: DecisionEvidencePorts["loadProductDecisionContext"];
  /** PostgreSQL-side exact row hashes; no JavaScript reserialization is accepted. */
  readonly measurementExactRecordHashReader: MeasurementExactRecordHashReader;
}

/**
 * Builds an authenticated server entry point from a strictly read-only Product
 * reader. The existing Candidate.6 route-ticket loader is deliberately not
 * imported because route registration writes metadata.
 */
export function createDecisionEvidenceServer(
  dependencies: DecisionEvidenceServerDependencies,
): Readonly<{
  buildDecisionEvidenceBundle(input: DecisionEvidenceInput): Promise<DecisionEvidenceBundle>;
}> {
  const builder = createDecisionEvidenceBuilder({
    resolveAuthenticatedActor: async () => {
      const user = await requireUser();
      return { id: user.id, authenticated: true as const };
    },
    verifyBusinessAccess: async ({ businessId }) => {
      const result = await (
        await authenticatedReadClient()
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
    loadProductDecisionContext: dependencies.loadProductDecisionContext,
    loadExactMeasurementSnapshot: async ({ snapshotId, businessId, tenantId, requestedUses }) => {
      const repository = createMeasurementSnapshotRepository(
        await authenticatedReadClient(),
        dependencies.measurementExactRecordHashReader,
      );
      return repository.loadExactSnapshot({ snapshotId, businessId, tenantId, requestedUses });
    },
  });
  return Object.freeze({ buildDecisionEvidenceBundle: builder.build });
}

export async function buildDecisionEvidenceBundle(
  input: DecisionEvidenceInput,
  dependencies: DecisionEvidenceServerDependencies,
): Promise<DecisionEvidenceBundle> {
  return createDecisionEvidenceServer(dependencies).buildDecisionEvidenceBundle(input);
}
