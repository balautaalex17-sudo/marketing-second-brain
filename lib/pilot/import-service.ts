import "server-only";
import { z } from "zod";
import { loadExecutionWorkspace, saveExecutionCommand } from "@/lib/execution/service";
import {
  loadMeasurementWorkspace,
  createAndValidateMeasurementImport,
} from "@/lib/measurement/manual-import-service";
import { currentVersion } from "@/lib/execution/contracts";
import { sha256Canonical } from "@/lib/decision-context/v0/canonical";
import { importPilotEvents, pilotEventSchema, summarizePilotCohort } from "./measurement";
import { calculatePilotEconomics, economicsInputSchema } from "./economics";

export const pilotImportSchema = z.strictObject({
  action: z.enum(["preview", "stage", "record"]),
  recordId: z.uuid(),
  revision: z.number().int().positive(),
  sourceIdentity: z.string().trim().min(1).max(160),
  asOf: z.iso.datetime(),
  events: z.array(pilotEventSchema).max(500),
  economics: economicsInputSchema.nullable(),
});
export async function importPilotObservation(businessId: string, raw: unknown) {
  const input = pilotImportSchema.parse(raw),
    workspace = await loadExecutionWorkspace(businessId);
  const record = workspace.records.find((work) => work.id === input.recordId);
  if (!record || workspace.archived || workspace.actor.role === "viewer")
    throw new Error("Current business write access required.");
  if (record.revision !== input.revision)
    throw new Error("The work changed; reload before importing.");
  if (
    Date.parse(input.asOf) > Date.now() ||
    input.events.some((event) => Date.parse(event.occurredAt) > Date.parse(input.asOf))
  )
    throw new Error("Use an observed reporting cutoff; future events cannot be results.");
  for (const event of input.events)
    if (event.workId) {
      const work = workspace.records.find((work) => work.id === event.workId);
      if (
        !work?.versions.some(
          (version) =>
            version.number === event.creativeVersion &&
            version.plan.assets.some((asset) => asset.id === event.creativeVariantId),
        )
      )
        throw new Error(
          "Attribution must reference a real work, variant and content version in this business.",
        );
    }
  if (
    input.economics &&
    (input.economics.tenantId !== workspace.actor.tenantId ||
      input.economics.businessId !== businessId)
  )
    throw new Error("Economic records belong to another business.");
  const scope = {
    tenantId: workspace.actor.tenantId,
    businessId,
    sourceIdentity: input.sourceIdentity,
  };
  const canonical = importPilotEvents(input.events, scope, input.asOf);
  const cohort = summarizePilotCohort(input.events, input.asOf);
  const economics = input.economics ? calculatePilotEconomics(input.economics) : null;
  const sourceHash = sha256Canonical({
    scope,
    asOf: input.asOf,
    events: input.events,
    economics: input.economics,
  });
  const summary = JSON.stringify({
    sourceHash,
    sourceIdentity: input.sourceIdentity,
    asOf: input.asOf,
    cohort,
    economics,
    economicsBoundary: economics
      ? economics.boundary
      : "No economic export supplied. Revenue, costs, contribution and operating result remain unknown.",
  });
  if (input.action === "preview") return { summary, imports: [] };
  const measurement = await loadMeasurementWorkspace(businessId);
  const imports: { id: string; event: string; status: string }[] = [];
  const eventNames = [...new Set(canonical.map((event) => event.eventName))];
  const definitions = eventNames.map((event) => ({
    event,
    definition: measurement.eventDefinitions.find(
      (definition) => definition.key === event && definition.status === "APPROVED",
    ),
  }));
  if (definitions.some((item) => !item.definition))
    throw new Error(
      "Approve matching event definitions in Measurement before staging the export. No event definition is created automatically.",
    );
  for (const { event, definition } of definitions) {
    const rows = canonical
      .filter((row) => row.eventName === event)
      .map((row) => ({
        source_record_id: row.source.sourceRecordId,
        record_id: row.recordId,
        idempotency_key: row.idempotencyKey,
        event_name: row.eventName,
        occurred_at: row.occurredAt,
        received_at: row.receivedAt,
        user_id: row.identifiers[0].value,
        properties_json: JSON.stringify(row.properties),
        metadata_json: JSON.stringify(row.metadata),
        payload_version: row.source.payloadVersion,
      }));
    const imported = await createAndValidateMeasurementImport({
      businessId,
      format: "JSON",
      mappingKind: "BEHAVIORAL_EVENT",
      source: JSON.stringify(rows),
      mapping: Object.fromEntries(Object.keys(rows[0]).map((key) => [key, key])),
      sourceProvider: "read-only-pilot-export",
      sourceIdentity: input.sourceIdentity,
      importIdempotencyKey: `pilot-${sourceHash}-${event}`,
      eventDefinitionId: definition!.id,
    });
    imports.push({ id: imported.id, event, status: imported.status });
    if (
      input.action === "record" &&
      imported.status === "COMMITTED" &&
      (imported.rejectedCount > 0 ||
        imported.rowCount !== rows.length ||
        imported.committedCount + imported.duplicateCount !== rows.length)
    )
      throw new Error(
        "Reconcile rejected, missing or duplicate Measurement rows before interpreting this export.",
      );
  }
  if (input.action === "stage") return { summary, imports };
  if (imports.some((item) => item.status !== "COMMITTED"))
    throw new Error(
      "Review and commit every staged Measurement import before recording this outcome. Reuse the same export and cutoff.",
    );
  const attempt = record.attempts.at(-1);
  if (!attempt)
    throw new Error(
      "Confirm actual work delivery before recording its result. Importing evidence cannot manufacture delivery.",
    );
  await saveExecutionCommand(businessId, record.id, record.revision, {
    type: "result",
    result: {
      deliveredVersion: attempt.version,
      actualAt: new Date().toISOString(),
      actualChannel: currentVersion(record).plan.channel,
      actualAccount: currentVersion(record).plan.account,
      deviations:
        "Source-export observation; no incremental-effect estimate. Delivery confirmation remains the existing recorded attempt.",
      failures: "",
      interruptions: "",
      primaryOutcome: economics
        ? economics.label
        : "Observed funnel export; financial outcome unknown",
      secondaryOutcomes: summary.slice(0, 3900),
      baseline: "No controlled counterfactual supplied",
      period: `Observed through ${input.asOf}`,
      sample: `${canonical.length} deduplicated events from ${input.sourceIdentity}`,
      delayedOutcomes: cohort.day7.definition,
      attributionLimitations: cohort.limitation,
      dataQuality: "limited",
      evidence:
        `${summary}\nMeasurement imports: ${imports.map((item) => item.id).join(", ")}`.slice(
          0,
          4000,
        ),
      actualSpendMinor: null,
      productionCostMinor: null,
      conclusion: "inconclusive",
      interpretation:
        "Descriptive result awaiting exact human review. Missing costs prevent a profitability claim; review payment readiness and cost coverage before acquisition.",
      nextAction: "gather_more_evidence",
    },
  });
  return { summary, imports };
}
