import { z } from "zod";

const recordSchema = z.record(z.string(), z.unknown());
const recordArraySchema = z.array(recordSchema);
const stringArraySchema = z.array(z.string());
const routeFilterMode = z.literal("PROBLEM_TYPE_APPLICABILITY_REQUIRED");
const hashSchema = z.string().regex(/^[a-f0-9]{64}$/u);

const professionalRouteFilterSchema = z.union([
  z
    .object({
      mode: routeFilterMode,
      problem_type: z.union([z.string().trim().min(1), z.array(z.string().trim().min(1)).min(1)]),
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
  z
    .object({
      mode: z.literal("CANONICAL_MULTI_PROBLEM_ROUTE_PLAN"),
      problem_types: z.array(z.string().trim().min(1)).min(1),
      route_ids: z.array(z.string().trim().min(1)).min(1),
      route_plan_hash: hashSchema,
      route_compatible: z.literal(true),
      omission_reason: z.null(),
    })
    .strict(),
]);

export const canonicalProductContextPacketSchema = z
  .object({
    tenant_id: z.string().uuid(),
    business_id: z.string().uuid(),
    // v2 RPC metadata is optional for parsing historical candidate packets;
    // the server boundary requires and verifies it before composition.
    problem_types: stringArraySchema.optional(),
    route_ids: stringArraySchema.optional(),
    route_plan_hash: hashSchema.optional(),
    facts: recordArraySchema,
    hypotheses: recordArraySchema,
    directives: recordArraySchema,
    unknowns: recordArraySchema,
    decisions: recordArraySchema,
    conflicts: recordArraySchema,
    optional: recordArraySchema,
    evidenceItems: recordArraySchema,
    retrieval: recordSchema,
    professional_qualifications: recordArraySchema.optional(),
    professional_conflicts: recordArraySchema.optional(),
    professional_unresolved_relationships: recordArraySchema.optional(),
    professional: z
      .object({
        release: recordSchema.nullable(),
        rights: recordArraySchema,
        records: recordArraySchema,
        qualifications: recordArraySchema.optional(),
        conflicts: recordArraySchema.optional(),
        unresolved_relationships: recordArraySchema.optional(),
        route_filter: professionalRouteFilterSchema,
      })
      .strict(),
  })
  .strict();

export type CanonicalProductContextPacket = z.infer<typeof canonicalProductContextPacketSchema>;

export function parseCanonicalProductContextPacket(value: unknown): CanonicalProductContextPacket {
  return canonicalProductContextPacketSchema.parse(value);
}
