import { z } from "zod";

import {
  evidenceQualityValues,
  knowledgeScopeValues,
  memoryStateValues,
  reviewStatusValues,
  rightsStatusValues,
  sourceTypeValues,
  type KnowledgeScope,
  type RightsStatus,
} from "./types";

export const uuidSchema = z.uuid();
export const confidenceSchema = z.number().min(0).max(1);
export const plainObjectSchema = z.record(z.string(), z.unknown());
export const scopeSchema = z.enum(knowledgeScopeValues);
export const memoryStateSchema = z.enum(memoryStateValues);
export const reviewStatusSchema = z.enum(reviewStatusValues);
export const evidenceQualitySchema = z.enum(evidenceQualityValues);
export const sourceTypeSchema = z.enum(sourceTypeValues);
export const rightsStatusSchema = z.enum(rightsStatusValues);
export const sourceReferenceSchema = z
  .object({
    sourceId: uuidSchema.optional(),
    sourceVersionId: uuidSchema.optional(),
    relationship: z
      .enum(["SUPPORTS", "CONTRADICTS", "QUALIFIES", "DUPLICATES", "SUPERSEDES"])
      .optional(),
    quality: evidenceQualitySchema.optional(),
  })
  .superRefine((value, context) => {
    if (!value.sourceId && !value.sourceVersionId) {
      context.addIssue({
        code: "custom",
        message: "A source reference requires a source or source version UUID.",
      });
    }
  });

export const scopeOwnershipSchema = z
  .object({
    scope: scopeSchema,
    tenantId: uuidSchema.nullable(),
    businessId: uuidSchema.nullable(),
  })
  .superRefine((value, context) => {
    const valid =
      (value.scope === "GLOBAL" && value.tenantId === null && value.businessId === null) ||
      (value.scope === "TENANT" && value.tenantId !== null && value.businessId === null) ||
      (value.scope === "BUSINESS" && value.tenantId !== null && value.businessId !== null);
    if (!valid) {
      context.addIssue({
        code: "custom",
        message:
          "GLOBAL rows have no owner, TENANT rows have a tenant, and BUSINESS rows have both owners.",
      });
    }
  });

export const sourceInputSchema = z.object({
  scope: scopeSchema.default("TENANT"),
  businessId: uuidSchema.optional(),
  sourceType: sourceTypeSchema,
  rightsStatus: rightsStatusSchema.default("UNKNOWN"),
  title: z.string().trim().min(1).max(500),
  authorName: z.string().trim().max(300).optional(),
  publisher: z.string().trim().max(300).optional(),
  canonicalUrl: z.url().max(2000).optional(),
  externalReference: z.string().trim().max(1000).optional(),
  attribution: z.string().trim().max(1000).optional(),
  permittedUse: z.string().trim().max(1000).optional(),
  rightsNotes: z.string().trim().max(2000).optional(),
  summary: z.string().trim().max(4000).optional(),
  publishedAt: z.iso.datetime().optional(),
  accessedAt: z.iso.datetime().optional(),
  rightsExpiresAt: z.iso.datetime().optional(),
  metadata: plainObjectSchema.default({}),
});

export const claimInputSchema = z.object({
  scope: scopeSchema.default("TENANT"),
  businessId: uuidSchema.optional(),
  statement: z.string().trim().min(1).max(4000),
  // Creation never confirms a claim. FACT is available only via the transition RPC.
  memoryState: z.enum(["HYPOTHESIS", "OBSERVATION"]).optional(),
  confidence: confidenceSchema.default(0.5),
  confidenceBasis: z.string().trim().max(1000).optional(),
  applicability: plainObjectSchema.default({}),
  conditions: z.array(z.string().trim().min(1).max(1000)).default([]),
  exceptions: z.array(z.string().trim().min(1).max(1000)).default([]),
  validFrom: z.iso.datetime().optional(),
  validUntil: z.iso.datetime().optional(),
  reviewDueAt: z.iso.datetime().optional(),
  expiresAt: z.iso.datetime().optional(),
});

export const playbookInputSchema = z.object({
  scope: scopeSchema.default("TENANT"),
  businessId: uuidSchema.optional(),
  title: z.string().trim().min(1).max(300),
  description: z.string().trim().max(4000).optional(),
  version: z.string().trim().min(1).max(120).default("1.0.0"),
  businessTypes: z.array(z.string().trim().min(1).max(160)).default([]),
  channels: z.array(z.string().trim().min(1).max(160)).default([]),
  prerequisites: z.array(z.string().trim().min(1).max(1000)).default([]),
  requiredInformation: z.array(z.string().trim().min(1).max(1000)).default([]),
  recommendedActions: z.array(z.string().trim().min(1).max(1000)).default([]),
  prohibitedActions: z.array(z.string().trim().min(1).max(1000)).default([]),
  successMetrics: z.array(z.string().trim().min(1).max(1000)).default([]),
  scaleConditions: z.array(z.string().trim().min(1).max(1000)).default([]),
  stopConditions: z.array(z.string().trim().min(1).max(1000)).default([]),
  exceptions: z.array(z.string().trim().min(1).max(1000)).default([]),
  confidence: confidenceSchema.default(0.5),
  applicability: plainObjectSchema.default({}),
  reviewDueAt: z.iso.datetime().optional(),
  expiresAt: z.iso.datetime().optional(),
});

export function validateScopeOwnership(
  scope: KnowledgeScope,
  tenantId: string | null,
  businessId: string | null,
): void {
  scopeOwnershipSchema.parse({ scope, tenantId, businessId });
}

/** Restricted and unknown sources may be registered for governance, but cannot support reusable knowledge. */
export function sourceMaySupportKnowledge(rightsStatus: RightsStatus): boolean {
  return rightsStatus !== "UNKNOWN" && rightsStatus !== "RESTRICTED";
}

export function clampContextLimit(limit: number | undefined): number {
  if (!Number.isFinite(limit)) return 12;
  return Math.max(1, Math.min(Math.floor(limit ?? 12), 50));
}
