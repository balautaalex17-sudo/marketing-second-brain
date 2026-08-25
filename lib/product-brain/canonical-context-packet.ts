import { z } from "zod";

const recordSchema = z.record(z.string(), z.unknown());
const recordArraySchema = z.array(recordSchema);
const routeFilterMode = z.literal("PROBLEM_TYPE_APPLICABILITY_REQUIRED");

const professionalRouteFilterSchema = z.union([
  z
    .object({
      mode: routeFilterMode,
      problem_type: z.string().trim().min(1),
      route_compatible: z.literal(true),
      omission_reason: z.null(),
    })
    .strict(),
  z
    .object({
      mode: routeFilterMode,
      problem_type: z.null(),
      route_compatible: z.literal(false),
      omission_reason: z.literal("PROFESSIONAL_ROUTE_UNSPECIFIED"),
    })
    .strict(),
]);

export const canonicalProductContextPacketSchema = z
  .object({
    tenant_id: z.string().uuid(),
    business_id: z.string().uuid(),
    facts: recordArraySchema,
    hypotheses: recordArraySchema,
    directives: recordArraySchema,
    unknowns: recordArraySchema,
    decisions: recordArraySchema,
    conflicts: recordArraySchema,
    optional: recordArraySchema,
    evidenceItems: recordArraySchema,
    retrieval: recordSchema,
    professional: z
      .object({
        release: recordSchema.nullable(),
        rights: recordArraySchema,
        records: recordArraySchema,
        route_filter: professionalRouteFilterSchema,
      })
      .strict(),
  })
  .strict();

export type CanonicalProductContextPacket = z.infer<typeof canonicalProductContextPacketSchema>;

export function parseCanonicalProductContextPacket(value: unknown): CanonicalProductContextPacket {
  return canonicalProductContextPacketSchema.parse(value);
}
