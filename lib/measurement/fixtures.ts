import {
  measurementBundleSchema,
  measurementSchemaVersion,
  type MeasurementBundle,
  type SourceWatermark,
} from "./contracts";

const tenantId = "10000000-0000-4000-8000-000000000001";
const businessId = "10000000-0000-4000-8000-000000000002";
const sourceIdentity = "manual-m0-fixture";
const contributionMarginDefinitionId = "10000000-0000-4000-8000-000000001403";

function source(sourceRecordId: string) {
  return {
    provider: "MANUAL_FIXTURE",
    sourceIdentity,
    sourceRecordId,
    payloadVersion: "1",
  };
}

function originalLineage() {
  return { kind: "ORIGINAL" as const };
}

export const validMeasurementBundleFixture: MeasurementBundle = measurementBundleSchema.parse({
  schemaVersion: measurementSchemaVersion,
  tenantId,
  businessId,
  reportingCurrency: "EUR",
  events: [
    {
      schemaVersion: measurementSchemaVersion,
      recordType: "BEHAVIORAL_EVENT",
      recordId: "10000000-0000-4000-8000-000000001101",
      tenantId,
      businessId,
      source: source("event-signup-1"),
      idempotencyKey: "event-signup-1",
      eventName: "MC-A0-EVT-SIGNUP",
      occurredAt: "2026-08-28T10:00:00.000Z",
      receivedAt: "2026-08-28T10:00:02.000Z",
      identifiers: [{ kind: "CUSTOMER", value: "customer-fixture-1" }],
      duplicateStatus: "UNIQUE",
      lineage: originalLineage(),
      properties: {},
      metadata: { fixture: true },
    },
    {
      schemaVersion: measurementSchemaVersion,
      recordType: "BEHAVIORAL_EVENT",
      recordId: "10000000-0000-4000-8000-000000001102",
      tenantId,
      businessId,
      source: source("event-activation-1"),
      idempotencyKey: "event-activation-1",
      eventName: "MC-A0-EVT-ACTIVATION",
      occurredAt: "2026-08-28T10:10:00.000Z",
      receivedAt: "2026-08-28T10:10:02.000Z",
      identifiers: [{ kind: "CUSTOMER", value: "customer-fixture-1" }],
      duplicateStatus: "UNIQUE",
      lineage: originalLineage(),
      properties: { activationDefinitionVersion: 1 },
      metadata: { fixture: true },
    },
    {
      schemaVersion: measurementSchemaVersion,
      recordType: "BEHAVIORAL_EVENT",
      recordId: "10000000-0000-4000-8000-000000001103",
      tenantId,
      businessId,
      source: source("event-purchase-1"),
      idempotencyKey: "event-purchase-1",
      eventName: "MC-A0-EVT-PURCHASE",
      occurredAt: "2026-08-28T11:00:00.000Z",
      receivedAt: "2026-08-28T11:00:03.000Z",
      identifiers: [{ kind: "CUSTOMER", value: "customer-fixture-1" }],
      duplicateStatus: "UNIQUE",
      lineage: originalLineage(),
      properties: {},
      metadata: { fixture: true },
    },
  ],
  financialEntries: [
    {
      schemaVersion: measurementSchemaVersion,
      recordType: "FINANCIAL_ENTRY",
      recordId: "10000000-0000-4000-8000-000000001201",
      tenantId,
      businessId,
      source: source("finance-revenue-1"),
      idempotencyKey: "finance-revenue-1",
      entryKind: "REVENUE",
      amountMinor: 10_000,
      currency: "EUR",
      relatedOutcomeId: "10000000-0000-4000-8000-000000001103",
      occurredAt: "2026-08-28T11:00:00.000Z",
      receivedAt: "2026-08-28T11:00:05.000Z",
      duplicateStatus: "UNIQUE",
      lineage: originalLineage(),
      metadata: { fixture: true },
    },
    {
      schemaVersion: measurementSchemaVersion,
      recordType: "FINANCIAL_ENTRY",
      recordId: "10000000-0000-4000-8000-000000001202",
      tenantId,
      businessId,
      source: source("finance-processing-fee-1"),
      idempotencyKey: "finance-processing-fee-1",
      entryKind: "FEE",
      amountMinor: 300,
      currency: "EUR",
      costCategory: "PAYMENT_PROCESSING",
      relatedOutcomeId: "10000000-0000-4000-8000-000000001103",
      occurredAt: "2026-08-28T11:00:00.000Z",
      receivedAt: "2026-08-28T11:00:05.000Z",
      duplicateStatus: "UNIQUE",
      lineage: originalLineage(),
      metadata: { fixture: true },
    },
  ],
  metricDefinitions: [
    {
      schemaVersion: measurementSchemaVersion,
      definitionId: "10000000-0000-4000-8000-000000001401",
      tenantId,
      businessId,
      metricKey: "activation",
      kind: "ACTIVATION",
      version: 1,
      status: "APPROVED",
      ownerId: "data-owner-fixture",
      approvedBy: "data-owner-fixture",
      effectiveAt: "2026-08-28T00:00:00.000Z",
      eventNames: ["MC-A0-EVT-ACTIVATION"],
      financialEntryKinds: [],
      includedCostCategories: [],
    },
    {
      schemaVersion: measurementSchemaVersion,
      definitionId: "10000000-0000-4000-8000-000000001402",
      tenantId,
      businessId,
      metricKey: "retained_customer_28d",
      kind: "RETENTION",
      version: 1,
      status: "APPROVED",
      ownerId: "data-owner-fixture",
      approvedBy: "data-owner-fixture",
      effectiveAt: "2026-08-28T00:00:00.000Z",
      eventNames: [],
      financialEntryKinds: [],
      includedCostCategories: [],
      cohortWindow: {
        cohortEntryEvent: "MC-A0-EVT-ACTIVATION",
        returnEventNames: ["MC-A0-EVT-RETAINED_CUSTOMER"],
        windowDays: 28,
      },
    },
    {
      schemaVersion: measurementSchemaVersion,
      definitionId: contributionMarginDefinitionId,
      tenantId,
      businessId,
      metricKey: "contribution_margin",
      kind: "CONTRIBUTION_MARGIN",
      version: 1,
      status: "APPROVED",
      ownerId: "data-owner-fixture",
      approvedBy: "data-owner-fixture",
      effectiveAt: "2026-08-28T00:00:00.000Z",
      eventNames: [],
      financialEntryKinds: ["REVENUE", "REFUND", "FEE", "COST"],
      includedCostCategories: ["PAYMENT_PROCESSING"],
      reportingCurrency: "EUR",
    },
  ],
  identityResolutions: [
    {
      schemaVersion: measurementSchemaVersion,
      resolutionId: "10000000-0000-4000-8000-000000001301",
      tenantId,
      businessId,
      version: 1,
      rulesVersion: "identity-rules-fixture-v1",
      status: "RESOLVED",
      identifiers: [{ kind: "CUSTOMER", value: "customer-fixture-1" }],
      resolvedEntity: { kind: "CUSTOMER", id: "customer-fixture-1" },
      confidence: 1,
      decidedAt: "2026-08-28T12:00:00.000Z",
    },
  ],
  attributionClaims: [
    {
      schemaVersion: measurementSchemaVersion,
      claimId: "10000000-0000-4000-8000-000000001501",
      tenantId,
      businessId,
      outcomeRecordId: "10000000-0000-4000-8000-000000001103",
      method: "LAST_NON_DIRECT_CLICK",
      modelVersion: "fixture-attribution-v1",
      window: { kind: "CLICK_THROUGH", days: 7 },
      touchpointIds: ["touchpoint-fixture-1"],
      confidence: 0.6,
      status: "ACTIVE",
      createdAt: "2026-08-28T12:00:00.000Z",
    },
  ],
  sourceWatermarks: [
    {
      provider: "MANUAL_FIXTURE",
      sourceIdentity,
      occurredThrough: "2026-08-28T23:59:59.000Z",
      receivedThrough: "2026-08-29T00:05:00.000Z",
      capturedAt: "2026-08-29T00:05:00.000Z",
      status: "COMPLETE",
    },
  ],
  financialCoverage: [
    {
      definitionId: contributionMarginDefinitionId,
      definitionVersion: 1,
      reportingCurrency: "EUR",
      status: "COMPLETE",
      includedCostCategories: ["PAYMENT_PROCESSING"],
      missingCostCategories: [],
      evaluatedAt: "2026-08-29T00:05:00.000Z",
    },
  ],
});

export const previousWatermarkFixture: SourceWatermark = {
  provider: "MANUAL_FIXTURE",
  sourceIdentity,
  occurredThrough: "2026-08-28T23:59:59.000Z",
  receivedThrough: "2026-08-29T00:05:00.000Z",
  capturedAt: "2026-08-29T00:05:00.000Z",
  status: "COMPLETE",
};

function cloneFixture(): MeasurementBundle {
  return structuredClone(validMeasurementBundleFixture);
}

export function duplicateRevenueFixture(): MeasurementBundle {
  const bundle = cloneFixture();
  bundle.financialEntries.push({
    ...bundle.financialEntries[0],
    recordId: "10000000-0000-4000-8000-000000001211",
  });
  return measurementBundleSchema.parse(bundle);
}

export function partialMarginFixture(): MeasurementBundle {
  const bundle = cloneFixture();
  bundle.financialCoverage[0] = {
    ...bundle.financialCoverage[0],
    status: "PARTIAL",
    missingCostCategories: ["CUSTOMER_SUPPORT"],
  };
  return measurementBundleSchema.parse(bundle);
}

export function identityConflictFixture(): MeasurementBundle {
  const bundle = cloneFixture();
  bundle.identityResolutions[0] = {
    schemaVersion: measurementSchemaVersion,
    resolutionId: bundle.identityResolutions[0].resolutionId,
    tenantId,
    businessId,
    version: 2,
    rulesVersion: "identity-rules-fixture-v2",
    status: "CONFLICT",
    identifiers: [
      { kind: "CUSTOMER", value: "customer-fixture-1" },
      { kind: "CUSTOMER", value: "customer-fixture-2" },
    ],
    decidedAt: "2026-08-29T01:00:00.000Z",
  };
  return measurementBundleSchema.parse(bundle);
}

export function crossTenantLeakFixture(): MeasurementBundle {
  const bundle = cloneFixture();
  bundle.events[0] = {
    ...bundle.events[0],
    tenantId: "20000000-0000-4000-8000-000000000001",
  };
  return measurementBundleSchema.parse(bundle);
}

export function lateCorrectionFixture(): MeasurementBundle {
  const bundle = cloneFixture();
  bundle.events.push({
    ...bundle.events[1],
    recordId: "10000000-0000-4000-8000-000000001111",
    source: source("event-activation-correction-1"),
    idempotencyKey: "event-activation-correction-1",
    occurredAt: "2026-08-28T10:10:00.000Z",
    receivedAt: "2026-08-29T02:00:00.000Z",
    lineage: {
      kind: "CORRECTION",
      targetRecordId: "10000000-0000-4000-8000-000000001102",
      reason: "Fixture correction received after the previous watermark.",
    },
  });
  bundle.sourceWatermarks[0] = {
    ...bundle.sourceWatermarks[0],
    receivedThrough: "2026-08-29T02:05:00.000Z",
    capturedAt: "2026-08-29T02:05:00.000Z",
  };
  return measurementBundleSchema.parse(bundle);
}

export function unlinkedRefundFixture(): MeasurementBundle {
  const bundle = cloneFixture();
  bundle.financialEntries.push({
    schemaVersion: measurementSchemaVersion,
    recordType: "FINANCIAL_ENTRY",
    recordId: "10000000-0000-4000-8000-000000001212",
    tenantId,
    businessId,
    source: source("refund-unlinked-1"),
    idempotencyKey: "refund-unlinked-1",
    entryKind: "REFUND",
    amountMinor: 1_000,
    currency: "EUR",
    identifiers: [],
    occurredAt: "2026-08-29T03:00:00.000Z",
    receivedAt: "2026-08-29T03:00:01.000Z",
    duplicateStatus: "UNIQUE",
    lineage: {
      kind: "REFUND",
      targetRecordId: "30000000-0000-4000-8000-000000000001",
      reason: "Fixture references a missing purchase.",
    },
    metadata: { fixture: true },
  });
  return measurementBundleSchema.parse(bundle);
}

export function sourceConflictFixture(): MeasurementBundle {
  const bundle = cloneFixture();
  bundle.events[0] = { ...bundle.events[0], duplicateStatus: "CONFLICT" };
  return measurementBundleSchema.parse(bundle);
}

export function metricDriftFixture(): MeasurementBundle {
  const bundle = cloneFixture();
  bundle.metricDefinitions.push({
    ...bundle.metricDefinitions[0],
    eventNames: ["MC-A0-EVT-PURCHASE"],
  });
  return measurementBundleSchema.parse(bundle);
}
