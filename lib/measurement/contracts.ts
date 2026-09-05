import { z } from "zod";

export const measurementSchemaVersion = "measurement.m0.1" as const;

export const financialEntryKindValues = [
  "REVENUE",
  "REFUND",
  "COST",
  "FEE",
  "TAX",
  "CREDIT",
  "CHARGEBACK",
] as const;

export const identityKindValues = [
  "ANONYMOUS",
  "DEVICE",
  "SESSION",
  "USER",
  "CUSTOMER",
  "ACCOUNT",
] as const;

export const metricKindValues = [
  "ACTIVATION",
  "RETENTION",
  "QUALIFIED_LEAD",
  "PURCHASE",
  "REVENUE",
  "COST",
  "CAC",
  "LTV",
  "CONTRIBUTION_MARGIN",
  "OTHER",
] as const;

export const affectedUseValues = [
  "FUNNEL_ANALYSIS",
  "RETENTION_ANALYSIS",
  "REVENUE_ANALYSIS",
  "CONTRIBUTION_MARGIN_ANALYSIS",
  "ATTRIBUTION_REPORTING",
  "EXPERIMENT_ANALYSIS",
  "GROWTH_DIAGNOSIS",
] as const;

const stableIdSchema = z.string().trim().min(1).max(200);
const utcTimestampSchema = z.iso.datetime();
const currencySchema = z
  .string()
  .trim()
  .regex(/^[A-Z]{3}$/, "Currency must be ISO 4217 uppercase.");
const ownershipShape = {
  tenantId: z.uuid(),
  businessId: z.uuid(),
};

export const sourceReferenceSchema = z.object({
  provider: stableIdSchema,
  sourceIdentity: stableIdSchema,
  sourceRecordId: stableIdSchema,
  payloadVersion: stableIdSchema,
});

export const identityIdentifierSchema = z.object({
  kind: z.enum(identityKindValues),
  value: stableIdSchema,
});

export const recordLineageSchema = z
  .object({
    kind: z.enum(["ORIGINAL", "CORRECTION", "REVERSAL", "REFUND", "SUPERSESSION"]),
    targetRecordId: z.uuid().optional(),
    reason: z.string().trim().min(1).max(500).optional(),
  })
  .superRefine((value, context) => {
    if (value.kind === "ORIGINAL" && value.targetRecordId) {
      context.addIssue({
        code: "custom",
        message: "An original record cannot target another record.",
        path: ["targetRecordId"],
      });
    }
    if (value.kind !== "ORIGINAL" && !value.targetRecordId) {
      context.addIssue({
        code: "custom",
        message: `${value.kind} requires a target record.`,
        path: ["targetRecordId"],
      });
    }
  });

const canonicalRecordShape = {
  schemaVersion: z.literal(measurementSchemaVersion),
  recordId: z.uuid(),
  ...ownershipShape,
  source: sourceReferenceSchema,
  idempotencyKey: stableIdSchema,
  occurredAt: utcTimestampSchema,
  receivedAt: utcTimestampSchema,
  duplicateStatus: z.enum(["UNASSESSED", "UNIQUE", "DUPLICATE", "CONFLICT"]),
  lineage: recordLineageSchema,
  metadata: z.record(z.string(), z.unknown()).default({}),
};

export const canonicalBehavioralEventSchema = z.object({
  ...canonicalRecordShape,
  recordType: z.literal("BEHAVIORAL_EVENT"),
  eventName: stableIdSchema,
  identifiers: z.array(identityIdentifierSchema).default([]),
  properties: z.record(z.string(), z.unknown()).default({}),
});

export const canonicalFinancialEntrySchema = z
  .object({
    ...canonicalRecordShape,
    recordType: z.literal("FINANCIAL_ENTRY"),
    entryKind: z.enum(financialEntryKindValues),
    amountMinor: z.number().int().positive(),
    currency: currencySchema,
    identifiers: z.array(identityIdentifierSchema).default([]),
    campaignId: stableIdSchema.optional(),
    channelId: stableIdSchema.optional(),
    costCategory: z.string().trim().min(1).max(200).optional(),
    relatedOutcomeId: z.uuid().optional(),
    exchangeRate: z
      .object({
        reportingCurrency: currencySchema,
        rate: z.number().positive(),
        source: stableIdSchema,
        observedAt: utcTimestampSchema,
      })
      .optional(),
  })
  .superRefine((value, context) => {
    if (["COST", "FEE", "TAX"].includes(value.entryKind) && !value.costCategory) {
      context.addIssue({
        code: "custom",
        message: `${value.entryKind} requires a cost category.`,
        path: ["costCategory"],
      });
    }
    if (value.entryKind === "REFUND" && value.lineage.kind !== "REFUND") {
      context.addIssue({
        code: "custom",
        message: "A refund entry must use REFUND lineage.",
        path: ["lineage", "kind"],
      });
    }
  });

export const identityResolutionSchema = z
  .object({
    schemaVersion: z.literal(measurementSchemaVersion),
    resolutionId: z.uuid(),
    ...ownershipShape,
    version: z.number().int().positive(),
    rulesVersion: stableIdSchema,
    status: z.enum(["UNRESOLVED", "RESOLVED", "CONFLICT", "REJECTED"]),
    identifiers: z.array(identityIdentifierSchema).min(1),
    resolvedEntity: z
      .object({
        kind: z.enum(["USER", "CUSTOMER", "ACCOUNT"]),
        id: stableIdSchema,
      })
      .optional(),
    confidence: z.number().min(0).max(1).optional(),
    decidedAt: utcTimestampSchema,
  })
  .superRefine((value, context) => {
    if (value.status === "RESOLVED" && (!value.resolvedEntity || value.confidence === undefined)) {
      context.addIssue({
        code: "custom",
        message: "A resolved identity requires an entity and confidence basis.",
      });
    }
    if (value.status !== "RESOLVED" && value.resolvedEntity) {
      context.addIssue({
        code: "custom",
        message: "Only a resolved identity may select an entity.",
        path: ["resolvedEntity"],
      });
    }
  });

export const metricDefinitionSchema = z
  .object({
    schemaVersion: z.literal(measurementSchemaVersion),
    definitionId: z.uuid(),
    ...ownershipShape,
    metricKey: stableIdSchema,
    kind: z.enum(metricKindValues),
    version: z.number().int().positive(),
    status: z.enum(["DRAFT", "APPROVED", "REJECTED"]),
    ownerId: stableIdSchema,
    approvedBy: stableIdSchema.optional(),
    effectiveAt: utcTimestampSchema,
    eventNames: z.array(stableIdSchema).default([]),
    financialEntryKinds: z.array(z.enum(financialEntryKindValues)).default([]),
    includedCostCategories: z.array(stableIdSchema).default([]),
    reportingCurrency: currencySchema.optional(),
    cohortWindow: z
      .object({
        cohortEntryEvent: stableIdSchema,
        returnEventNames: z.array(stableIdSchema).min(1),
        windowDays: z.number().int().positive(),
      })
      .optional(),
  })
  .superRefine((value, context) => {
    if (value.status === "APPROVED" && !value.approvedBy) {
      context.addIssue({
        code: "custom",
        message: "An approved metric definition requires an approver.",
        path: ["approvedBy"],
      });
    }
    if (value.kind === "ACTIVATION" && value.eventNames.length === 0) {
      context.addIssue({
        code: "custom",
        message: "Activation must map at least one business event.",
        path: ["eventNames"],
      });
    }
    if (
      ["ACTIVATION", "QUALIFIED_LEAD", "PURCHASE"].includes(value.kind) &&
      !(
        (value.eventNames.length === 1 && value.financialEntryKinds.length === 0) ||
        (value.eventNames.length === 0 && value.financialEntryKinds.length === 1)
      )
    ) {
      context.addIssue({
        code: "custom",
        message:
          "A count metric must select exactly one event name or exactly one financial entry kind.",
        path: ["eventNames"],
      });
    }
    if (value.kind === "RETENTION" && !value.cohortWindow) {
      context.addIssue({
        code: "custom",
        message: "Retention requires a cohort and time window.",
        path: ["cohortWindow"],
      });
    }
    if (
      value.kind === "CONTRIBUTION_MARGIN" &&
      (!value.financialEntryKinds.includes("REVENUE") ||
        value.includedCostCategories.length === 0 ||
        !value.reportingCurrency)
    ) {
      context.addIssue({
        code: "custom",
        message: "Contribution margin requires revenue, included costs, and reporting currency.",
      });
    }
  });

export const attributionClaimSchema = z.object({
  schemaVersion: z.literal(measurementSchemaVersion),
  claimId: z.uuid(),
  ...ownershipShape,
  outcomeRecordId: z.uuid(),
  method: stableIdSchema,
  modelVersion: stableIdSchema,
  window: z.object({
    kind: z.enum(["CLICK_THROUGH", "VIEW_THROUGH", "CUSTOM"]),
    days: z.number().int().nonnegative(),
  }),
  touchpointIds: z.array(stableIdSchema).default([]),
  confidence: z.number().min(0).max(1),
  status: z.enum(["ACTIVE", "SUPERSEDED", "REJECTED"]),
  supersedesClaimId: z.uuid().optional(),
  createdAt: utcTimestampSchema,
});

export const sourceWatermarkSchema = z.object({
  provider: stableIdSchema,
  sourceIdentity: stableIdSchema,
  occurredThrough: utcTimestampSchema,
  receivedThrough: utcTimestampSchema,
  capturedAt: utcTimestampSchema,
  status: z.enum(["COMPLETE", "PARTIAL", "STALE"]),
});

export const financialCoverageSchema = z
  .object({
    definitionId: z.uuid(),
    definitionVersion: z.number().int().positive(),
    reportingCurrency: currencySchema,
    status: z.enum(["COMPLETE", "PARTIAL", "UNAVAILABLE"]),
    includedCostCategories: z.array(stableIdSchema),
    missingCostCategories: z.array(stableIdSchema),
    evaluatedAt: utcTimestampSchema,
  })
  .superRefine((value, context) => {
    if (value.status === "COMPLETE" && value.missingCostCategories.length > 0) {
      context.addIssue({
        code: "custom",
        message: "Complete financial coverage cannot list missing costs.",
        path: ["missingCostCategories"],
      });
    }
    if (value.status !== "COMPLETE" && value.missingCostCategories.length === 0) {
      context.addIssue({
        code: "custom",
        message: "Partial or unavailable coverage must name missing costs.",
        path: ["missingCostCategories"],
      });
    }
  });

export const measurementBundleSchema = z
  .object({
    schemaVersion: z.literal(measurementSchemaVersion),
    ...ownershipShape,
    reportingCurrency: currencySchema,
    events: z.array(canonicalBehavioralEventSchema),
    financialEntries: z.array(canonicalFinancialEntrySchema),
    metricDefinitions: z.array(metricDefinitionSchema),
    identityResolutions: z.array(identityResolutionSchema),
    attributionClaims: z.array(attributionClaimSchema),
    sourceWatermarks: z.array(sourceWatermarkSchema),
    financialCoverage: z.array(financialCoverageSchema),
  })
  .superRefine((value, context) => {
    if (value.events.length + value.financialEntries.length === 0) {
      context.addIssue({
        code: "custom",
        message: "A measurement bundle requires at least one observed record.",
      });
    }
  });

export type FinancialEntryKind = (typeof financialEntryKindValues)[number];
export type IdentityKind = (typeof identityKindValues)[number];
export type MetricKind = (typeof metricKindValues)[number];
export type AffectedUse = (typeof affectedUseValues)[number];
export type CanonicalBehavioralEvent = z.infer<typeof canonicalBehavioralEventSchema>;
export type CanonicalFinancialEntry = z.infer<typeof canonicalFinancialEntrySchema>;
export type IdentityResolution = z.infer<typeof identityResolutionSchema>;
export type MetricDefinition = z.infer<typeof metricDefinitionSchema>;
export type AttributionClaim = z.infer<typeof attributionClaimSchema>;
export type SourceWatermark = z.infer<typeof sourceWatermarkSchema>;
export type FinancialCoverage = z.infer<typeof financialCoverageSchema>;
export type MeasurementBundle = z.infer<typeof measurementBundleSchema>;

export interface AdapterRejection {
  readonly rowNumber: number;
  readonly issues: readonly string[];
  readonly raw: Readonly<Record<string, unknown>>;
}

export interface AdapterResult {
  readonly events: readonly CanonicalBehavioralEvent[];
  readonly financialEntries: readonly CanonicalFinancialEntry[];
  readonly rejected: readonly AdapterRejection[];
}

export interface MeasurementAdapter<TInput> {
  readonly provider: string;
  adapt(input: TInput): AdapterResult;
}
