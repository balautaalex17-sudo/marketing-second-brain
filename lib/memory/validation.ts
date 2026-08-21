import { z } from "zod";

import {
  evidenceQualityValues,
  knowledgeScopeValues,
  memoryStateValues,
  reviewStatusValues,
  rightsStatusValues,
  sourceTypeValues,
  conservativeSourcePermissions,
  type KnowledgeScope,
  type SourcePermissions,
  type RightsStatus,
} from "./types";

export const uuidSchema = z.uuid();
export const confidenceSchema = z.number().min(0).max(1);
export const plainObjectSchema = z.record(z.string(), z.unknown());
const utcDateTimeLocalPattern = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/;

/** Formats a stored instant for a timezone-less control whose documented semantics are UTC. */
export function formatUtcDateTimeLocal(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error("Rights expiry must be a valid ISO timestamp.");
  }
  return date.toISOString().slice(0, 23);
}

/**
 * Parses a timezone-less datetime-local value as UTC rather than the server's local timezone.
 * The browser control can express minutes, seconds, and milliseconds.
 */
export function parseUtcDateTimeLocal(value: string): string {
  const normalized = value.trim();
  const match = utcDateTimeLocalPattern.exec(normalized);
  if (!match) {
    throw new Error("Rights expiry must use UTC format YYYY-MM-DDTHH:mm[:ss[.sss]].");
  }
  const [minute, seconds = "00", fractionalSeconds = ""] = match.slice(1);
  const milliseconds = fractionalSeconds.padEnd(3, "0");
  const date = new Date(`${minute}:${seconds}.${milliseconds}Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 16) !== minute) {
    throw new Error("Rights expiry must be a valid UTC date and time.");
  }
  return date.toISOString();
}

export function optionalUtcDateTimeLocal(value: string | undefined): string | undefined;
export function optionalUtcDateTimeLocal(
  value: string | undefined,
  emptyValue: null,
): string | null;
export function optionalUtcDateTimeLocal(
  value: string | undefined,
  emptyValue: null | undefined = undefined,
): string | null | undefined {
  return value ? parseUtcDateTimeLocal(value) : emptyValue;
}

/**
 * Produces the update value for a draft-source expiry. Empty edits intentionally clear the
 * column; an unchanged control value returns undefined so PostgreSQL preserves any precision
 * (for example microseconds) that datetime-local cannot represent.
 */
export function updateUtcDateTimeLocal(
  value: string | undefined,
  originalValue: string | undefined | null,
): string | null | undefined {
  if (!value?.trim()) return null;
  const parsed = parseUtcDateTimeLocal(value);
  if (!originalValue) return parsed;

  const original = new Date(originalValue);
  if (Number.isNaN(original.getTime())) {
    throw new Error("Original rights expiry must be a valid ISO timestamp.");
  }
  if (original.getTime() === new Date(parsed).getTime()) return undefined;
  return parsed;
}

export const scopeSchema = z.enum(knowledgeScopeValues);
export const memoryStateSchema = z.enum(memoryStateValues);
export const reviewStatusSchema = z.enum(reviewStatusValues);
export const evidenceQualitySchema = z.enum(evidenceQualityValues);
export const sourceTypeSchema = z.enum(sourceTypeValues);
export const rightsStatusSchema = z.enum(rightsStatusValues);
export const sourcePermissionsSchema = z
  .object({
    storeMetadata: z.boolean().default(true),
    storeOriginalSummary: z.boolean().default(true),
    storeShortExcerpt: z.boolean().default(false),
    storeFullText: z.boolean().default(false),
    createEmbeddings: z.boolean().default(false),
    fineTune: z.boolean().default(false),
    redistribute: z.boolean().default(false),
    commercialInternalUse: z.boolean().default(false),
  })
  .superRefine((value, context) => {
    if (value.fineTune && !value.storeFullText) {
      context.addIssue({
        code: "custom",
        message: "Fine-tuning requires explicit full-text storage permission.",
      });
    }
  });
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

export const sourceInputSchema = z
  .object({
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
    sourcePermissions: sourcePermissionsSchema.default(conservativeSourcePermissions),
    metadata: plainObjectSchema.default({}),
  })
  .superRefine((value, context) => {
    const referenceOnly = ["UNKNOWN", "REFERENCE_ONLY", "RESTRICTED"].includes(value.rightsStatus);
    const derivedUseRequested =
      value.sourcePermissions.storeShortExcerpt ||
      value.sourcePermissions.storeFullText ||
      value.sourcePermissions.createEmbeddings ||
      value.sourcePermissions.fineTune ||
      value.sourcePermissions.redistribute ||
      value.sourcePermissions.commercialInternalUse;
    if (referenceOnly && derivedUseRequested) {
      context.addIssue({
        code: "custom",
        message:
          "Unknown, reference-only, and restricted sources permit metadata and original notes only.",
      });
    }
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

/**
 * Checks a requested content use before it reaches the database guard. A citation
 * and an original atomic note are not a request to copy the source body.
 */
export function sourcePermissionAllows(
  rightsStatus: RightsStatus,
  permissions: SourcePermissions,
  requested:
    | "storeMetadata"
    | "storeOriginalSummary"
    | "storeShortExcerpt"
    | "storeFullText"
    | "createEmbeddings"
    | "fineTune"
    | "redistribute"
    | "commercialInternalUse",
  rightsExpiresAt?: string | null,
): boolean {
  const expired = rightsExpiresAt ? Date.parse(rightsExpiresAt) <= Date.now() : false;
  const referenceOnly = ["UNKNOWN", "REFERENCE_ONLY", "RESTRICTED"].includes(rightsStatus);
  if (
    referenceOnly &&
    [
      "storeShortExcerpt",
      "storeFullText",
      "createEmbeddings",
      "fineTune",
      "redistribute",
      "commercialInternalUse",
    ].includes(requested)
  ) {
    return false;
  }
  if (expired && requested !== "storeMetadata" && requested !== "storeOriginalSummary")
    return false;
  return permissions[requested];
}

export function clampContextLimit(limit: number | undefined): number {
  if (!Number.isFinite(limit)) return 12;
  return Math.max(1, Math.min(Math.floor(limit ?? 12), 50));
}
