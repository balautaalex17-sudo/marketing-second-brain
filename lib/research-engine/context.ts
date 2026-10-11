import "server-only";
import { z } from "zod";
import { createDecisionEvidenceBuilder } from "@/lib/decision-context/v0/builder";
import {
  createProductProfessionalRepository,
  type DecisionContextReadClient,
} from "@/lib/decision-context/v0/product-professional-repository";
import {
  createMeasurementSnapshotRepository,
  type MeasurementReadClient,
} from "@/lib/decision-context/v0/measurement-repository";
import {
  createSupabaseMeasurementExactRecordHashReader,
  type DecisionContextHashRpcClient,
} from "@/lib/decision-context/v0/supabase-hash-reader";
import { contextFromBundle } from "@/lib/ai-judgment/evidence";
import { parseExecutionRecord } from "@/lib/execution/validation";
import { sha256Canonical } from "@/lib/decision-context/v0/canonical";
import { researchAuthority, researchClient } from "./storage";

export async function buildResearchContext(actorId: string, businessId: string, question?: string) {
  const before = await researchAuthority(actorId, businessId);
  const client = researchClient();
  const repository = createProductProfessionalRepository(
    client as unknown as DecisionContextReadClient,
  );
  const measurement = createMeasurementSnapshotRepository(
    client as unknown as MeasurementReadClient,
    createSupabaseMeasurementExactRecordHashReader(
      client as unknown as DecisionContextHashRpcClient,
    ),
  );
  const snapshots = await client
    .from("measurement_snapshots")
    .select("id")
    .eq("tenant_id", before.tenantId)
    .eq("business_id", businessId)
    .order("created_at", { ascending: false })
    .limit(1);
  if (snapshots.error)
    throw new Error(
      "Measurement evidence could not be read; research did not substitute missing data.",
    );
  const snapshotId = z.array(z.object({ id: z.string() })).parse(snapshots.data)[0]?.id ?? null;
  const builder = createDecisionEvidenceBuilder({
    resolveAuthenticatedActor: async () => ({ id: actorId, authenticated: true }),
    verifyBusinessAccess: async () => {
      await researchAuthority(actorId, businessId);
      return { allowed: true, tenantId: before.tenantId };
    },
    loadProductDecisionContext: (input) => repository.loadProductDecisionContext(input),
    loadExactMeasurementSnapshot: ({ snapshotId, businessId, tenantId, requestedUses }) =>
      measurement.loadExactSnapshot({ snapshotId, businessId, tenantId, requestedUses }),
  });
  const bundle = await builder.build({
    businessId,
    task: "Research the next commercial decision",
    query: question ?? before.policy.objective,
    requestedUses: ["GROWTH_DIAGNOSIS", "EXPERIMENT_ANALYSIS", "CONTRIBUTION_MARGIN_ANALYSIS"],
    measurementSnapshotId: snapshotId,
  });
  const records = [];
  for (let from = 0; ; from += 500) {
    const page = await client
      .from("execution_workspace_records")
      .select("record")
      .eq("tenant_id", before.tenantId)
      .eq("business_id", businessId)
      .order("id", { ascending: true })
      .range(from, from + 499);
    if (page.error) throw new Error("Reviewed business outcomes could not be read completely.");
    const rows = z.array(z.object({ record: z.unknown() })).parse(page.data);
    records.push(...rows.map((r) => parseExecutionRecord(r.record)));
    if (rows.length < 500) break;
    if (from >= 9500)
      throw new Error("Research needs a narrower outcome history before continuing.");
  }
  const after = await researchAuthority(actorId, businessId);
  if (sha256Canonical(before) !== sha256Canonical(after))
    throw new Error("The business context changed during retrieval. A fresh mission is needed.");
  const context = contextFromBundle(bundle, records, new Date().toISOString(), 30);
  context.sourceRevisions =
    before.product && before.professional
      ? { product: before.product, professional: before.professional }
      : null;
  context.executionRevision = before.execution;
  return { context, authority: after };
}
