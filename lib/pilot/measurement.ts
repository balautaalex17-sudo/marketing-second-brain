import { z } from "zod";
import { canonicalBehavioralEventSchema } from "@/lib/measurement/contracts";
import { sha256Canonical } from "@/lib/decision-context/v0/canonical";
export const pilotEvents = [
  "attributed_arrival",
  "signup",
  "first_relevant_completion",
  "checkout_started",
  "paid_access_granted",
  "repeat_use",
  "renewal",
  "refund_recorded",
] as const;
// A narrow read-only export contract. Learner names, answers, recordings and messages are rejected.
export const pilotEventSchema = z.strictObject({
  id: z.string().min(1).max(160),
  event: z.enum(pilotEvents),
  occurredAt: z.iso.datetime(),
  receivedAt: z.iso.datetime(),
  subjectKey: z.string().regex(/^[a-f0-9]{64}$/),
  cohort: z.string().min(1).max(80),
  plan: z.string().max(80).nullable(),
  workId: z.uuid().nullable(),
  creativeVariantId: z.string().max(200).nullable(),
  creativeVersion: z.number().int().positive().nullable(),
  attribution: z.enum(["source_attributed", "unknown"]),
  sourceVersion: z.string().min(1).max(200),
});
const stableUuid = (value: unknown) => {
  const h = sha256Canonical(value);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};
export function importPilotEvents(
  raw: unknown,
  scope: { tenantId: string; businessId: string; sourceIdentity: string },
  receivedAt: string,
) {
  z.iso.datetime().parse(receivedAt);
  const rows = z.array(pilotEventSchema).max(10000).parse(raw),
    ids = new Map<string, string>();
  return rows.flatMap((row) => {
    const hash = sha256Canonical(row),
      prior = ids.get(row.id);
    if (prior && prior !== hash)
      throw new Error("Conflicting event identity. Preserve and reconcile the source export.");
    if (prior) return [];
    ids.set(row.id, hash);
    if (
      row.attribution === "source_attributed" &&
      (!row.workId || !row.creativeVariantId || !row.creativeVersion)
    )
      throw new Error("Source attribution needs an exact work and creative identity.");
    if (
      row.attribution === "unknown" &&
      (row.workId || row.creativeVariantId || row.creativeVersion)
    )
      throw new Error("Unknown attribution cannot assign a creative.");
    return [
      canonicalBehavioralEventSchema.parse({
        schemaVersion: "measurement.m0.1",
        recordType: "BEHAVIORAL_EVENT",
        recordId: stableUuid({ ...scope, id: row.id }),
        tenantId: scope.tenantId,
        businessId: scope.businessId,
        source: {
          provider: "read-only-pilot-export",
          sourceIdentity: scope.sourceIdentity,
          sourceRecordId: row.id,
          payloadVersion: row.sourceVersion,
        },
        idempotencyKey: `${scope.sourceIdentity}:${row.id}`,
        occurredAt: row.occurredAt,
        receivedAt: row.receivedAt,
        duplicateStatus: "UNASSESSED",
        lineage: { kind: "ORIGINAL" },
        eventName: row.event,
        identifiers: [
          {
            kind: "USER",
            value: sha256Canonical({
              tenantId: scope.tenantId,
              businessId: scope.businessId,
              sourceIdentity: scope.sourceIdentity,
              subjectKey: row.subjectKey,
            }),
          },
        ],
        properties: {
          cohort: row.cohort,
          plan: row.plan,
          workId: row.workId,
          creativeVariantId: row.creativeVariantId,
          creativeVersion: row.creativeVersion,
          attribution: row.attribution,
        },
        metadata: { sourceHash: hash, causalEffect: "not_estimated" },
      }),
    ];
  });
}
export function summarizePilotCohort(raw: unknown, asOf: string) {
  const parsed = z.array(pilotEventSchema).max(10000).parse(raw),
    byId = new Map<string, (typeof parsed)[number]>();
  for (const row of parsed) {
    const prior = byId.get(row.id);
    if (prior && sha256Canonical(prior) !== sha256Canonical(row))
      throw new Error("Conflicting event identity.");
    byId.set(row.id, row);
  }
  const rows = [...byId.values()];
  const end = Date.parse(z.iso.datetime().parse(asOf)),
    observed = rows.filter((r) => Date.parse(r.occurredAt) <= end);
  const signups = new Map<string, number>();
  for (const row of observed.filter((r) => r.event === "signup"))
    signups.set(
      row.subjectKey,
      Math.min(signups.get(row.subjectKey) ?? Infinity, Date.parse(row.occurredAt)),
    );
  const mature = [...signups].filter(([, time]) => time + 8 * 86400000 <= end);
  const returned = mature.filter(([subject, signup]) =>
    observed.some(
      (row) =>
        row.subjectKey === subject &&
        row.event === "repeat_use" &&
        Date.parse(row.occurredAt) >= signup + 7 * 86400000 &&
        Date.parse(row.occurredAt) < signup + 8 * 86400000,
    ),
  );
  return {
    counts: Object.fromEntries(
      pilotEvents.map((event) => [
        event,
        new Set(observed.filter((r) => r.event === event).map((r) => r.subjectKey)).size,
      ]),
    ),
    day7: {
      definition: "Return in [signup + 7 days, signup + 8 days); only fully observed cohorts",
      eligible: mature.length,
      returned: returned.length,
      rate: mature.length ? returned.length / mature.length : null,
    },
    attributedPaidAccess: observed.filter(
      (r) => r.event === "paid_access_granted" && r.attribution === "source_attributed",
    ).length,
    unknownAttributionPaidAccess: observed.filter(
      (r) => r.event === "paid_access_granted" && r.attribution === "unknown",
    ).length,
    limitation:
      "Paid access may precede day-seven return. Organic attribution is descriptive; incremental effects are not estimated. Paid access events are not reconciled revenue.",
  };
}
