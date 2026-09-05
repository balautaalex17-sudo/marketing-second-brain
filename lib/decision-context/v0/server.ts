import "server-only";

import { z } from "zod";

import { requireUser } from "@/lib/auth/require-user";
import {
  boundedOperationalDuration,
  asBestEffortOperationalReporter,
  operationalErrorCode,
  projectContextBuildStatus,
  projectQualityBlockerStatus,
  projectTenantAccessDenialStatus,
  reportOperationally,
  type AffectedUse,
  type OperationalReporter,
} from "@/lib/observability";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { createDecisionEvidenceBuilder } from "./builder";
import { deepFreeze, sha256Canonical } from "./canonical";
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

const authorityRevisionSchema = z.strictObject({
  tenant_id: z.uuid(),
  business_id: z.uuid(),
  product_revision: z.string().regex(/^[1-9]\d*$/u),
  professional_revision: z.string().regex(/^[1-9]\d*$/u),
  observed_at: z.iso.datetime(),
});

export type DecisionAuthorityRevision = z.infer<typeof authorityRevisionSchema>;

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

async function readAuthenticatedAuthorityRevision(
  businessId: string,
): Promise<DecisionAuthorityRevision> {
  const client = await createSupabaseServerClient();
  const result = await (
    client as unknown as {
      rpc(
        name: "read_decision_source_revisions",
        args: { p_business_id: string },
      ): PromiseLike<{ data: unknown; error: { message: string } | null }>;
    }
  ).rpc("read_decision_source_revisions", { p_business_id: businessId });
  if (result.error) {
    throw new DecisionEvidenceAuthorityError(
      "DECISION_REVISION_READ_FAILED",
      `Decision source revisions could not be read: ${result.error.message}`,
    );
  }
  return authorityRevisionSchema.parse(result.data);
}

export interface DecisionEvidenceServerDependencies {
  /** Request-scoped authenticated transport override for deterministic adapter tests. */
  readonly readClientFactory?: () => Promise<DecisionContextSupabaseClient>;
  readonly readAuthorityRevision?: (businessId: string) => Promise<DecisionAuthorityRevision>;
  readonly clock?: () => string;
  readonly clockMs?: () => number;
  readonly operationalReporter?: OperationalReporter;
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
  const reporter = asBestEffortOperationalReporter(dependencies.operationalReporter);
  const clockMs = dependencies.clockMs ?? Date.now;
  const readAuthorityRevision =
    dependencies.readAuthorityRevision ??
    (dependencies.readClientFactory ? null : readAuthenticatedAuthorityRevision);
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
      if (result.data === null) {
        await reportOperationally(reporter, () => ({
          correlationReference: `decision-context:${businessId}`,
          stage: "AUTHORIZE",
          versionRefs: ["decision-evidence-bundle.v0.1"],
          signal: projectTenantAccessDenialStatus({
            boundary: "SERVER_AUTHORIZATION",
            attemptedOperation: "READ",
            reasonCode: "DECISION_CONTEXT_ACCESS_DENIED",
          }),
        }));
        return { allowed: false, tenantId: null };
      }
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
  return Object.freeze({
    async buildDecisionEvidenceBundle(input: DecisionEvidenceInput) {
      const startedAtMs = clockMs();
      const correlationReference = `decision-context:${input.businessId}:${
        input.measurementSnapshotId ?? "no-snapshot"
      }`;
      await reportOperationally(reporter, () => ({
        correlationReference,
        stage: "BUILD_CONTEXT",
        versionRefs: ["decision-evidence-bundle.v0.1"],
        signal: projectContextBuildStatus({
          status: "STARTED",
          durationMs: 0,
          includedRecordCount: 0,
          omittedRecordCount: 0,
          routePlanState: "NOT_APPLICABLE",
        }),
      }));

      try {
        const beforeRevision = readAuthorityRevision
          ? await readAuthorityRevision(input.businessId)
          : null;
        const builtBundle = await builder.build(input);
        const afterRevision = readAuthorityRevision
          ? await readAuthorityRevision(input.businessId)
          : null;
        if (
          beforeRevision &&
          afterRevision &&
          (beforeRevision.tenant_id !== afterRevision.tenant_id ||
            beforeRevision.business_id !== afterRevision.business_id ||
            beforeRevision.product_revision !== afterRevision.product_revision ||
            beforeRevision.professional_revision !== afterRevision.professional_revision)
        ) {
          throw new DecisionEvidenceAuthorityError(
            "DECISION_SOURCES_CHANGED_DURING_READ",
            "Product or Professional evidence changed while Decision Context was being built.",
          );
        }
        const bundle = afterRevision
          ? (() => {
              const provenanceWithoutHash = Object.fromEntries(
                Object.entries(builtBundle.provenance).filter(([key]) => key !== "bundle_hash"),
              ) as Omit<DecisionEvidenceBundle["provenance"], "bundle_hash">;
              const body = {
                ...builtBundle,
                provenance: {
                  ...provenanceWithoutHash,
                  authority_revision: afterRevision,
                },
              };
              return deepFreeze({
                ...body,
                provenance: {
                  ...body.provenance,
                  bundle_hash: sha256Canonical(body),
                },
              }) as DecisionEvidenceBundle;
            })()
          : builtBundle;
        const artifactHashes = [
          bundle.product.product_context_hash,
          bundle.product.product_memory_snapshot_hash,
          bundle.measurement.snapshot_hash,
          bundle.professional.release_hash,
          bundle.professional.evidence_hash,
          bundle.professional.route_plan_hash,
          bundle.provenance.bundle_hash,
        ].filter((value): value is string => value !== null);
        const qualityReferenceIds = bundle.measurement.quality_assessments.map(
          (assessment) => assessment.id,
        );
        const scope = { tenantId: bundle.tenant_id, businessId: bundle.business_id };

        for (const requestedUse of input.requestedUses) {
          const reasonCodes = bundle.measurement.blocking_reasons
            .filter((reason) => reason.use === requestedUse)
            .map((reason) => reason.code);
          const status = bundle.measurement.allowed_uses.includes(requestedUse)
            ? "ELIGIBLE"
            : bundle.measurement.blocked_uses.includes(requestedUse)
              ? "BLOCKED"
              : "REVIEW_REQUIRED";
          await reportOperationally(reporter, () => ({
            correlationReference,
            stage: "ASSESS_QUALITY",
            scope,
            versionRefs: ["decision-evidence-quality.v0.1"],
            artifactHashes,
            qualityReferenceIds,
            signal: projectQualityBlockerStatus({
              affectedUse: requestedUse as AffectedUse,
              status,
              reasonCodes:
                status === "ELIGIBLE"
                  ? []
                  : reasonCodes.length > 0
                    ? reasonCodes
                    : ["USE_NOT_ASSESSED"],
            }),
          }));
        }

        await reportOperationally(reporter, () => ({
          correlationReference,
          stage: "TERMINAL",
          scope,
          versionRefs: [bundle.decision_evidence_bundle_version],
          artifactHashes,
          qualityReferenceIds,
          signal: projectContextBuildStatus({
            status: "SUCCEEDED",
            durationMs: boundedOperationalDuration(startedAtMs, clockMs()),
            includedRecordCount: bundle.provenance.included_record_ids.length,
            omittedRecordCount: bundle.provenance.omission_audit.length,
            routePlanState: bundle.professional.route_plan_hash ? "MATCHED" : "MISSING",
          }),
        }));
        return bundle;
      } catch (error) {
        await reportOperationally(reporter, () => ({
          correlationReference,
          stage: "TERMINAL",
          versionRefs: ["decision-evidence-bundle.v0.1"],
          signal: projectContextBuildStatus({
            status: "FAILED",
            durationMs: boundedOperationalDuration(startedAtMs, clockMs()),
            includedRecordCount: 0,
            omittedRecordCount: 0,
            routePlanState: "NOT_APPLICABLE",
            reasonCode: operationalErrorCode(error, "DECISION_CONTEXT_BUILD_FAILED"),
          }),
        }));
        throw error;
      }
    },
  });
}

export async function buildDecisionEvidenceBundle(
  input: DecisionEvidenceInput,
  dependencies: DecisionEvidenceServerDependencies = {},
): Promise<DecisionEvidenceBundle> {
  return createDecisionEvidenceServer(dependencies).buildDecisionEvidenceBundle(input);
}
