import { z } from "zod";

export const operationalObservabilitySchemaVersion = "operational-observability.v1" as const;
export const operationalDataClassification = "INTERNAL_OPERATIONAL_METADATA" as const;

export const operationalEventKindValues = [
  "WEBSITE_INGESTION",
  "MEASUREMENT_IMPORT",
  "CONTEXT_BUILD",
  "ROUTE_PLAN_MISMATCH",
  "QUALITY_BLOCKER",
  "SNAPSHOT",
  "DIAGNOSTICIAN",
  "EXPERIMENT_DRAFT",
  "LEDGER_TRANSITION",
  "CONNECTOR_HEALTH",
  "QUEUE_WORKER",
  "TENANT_ACCESS_DENIAL",
  "DATA_ERASURE",
] as const;

export const operationalStageValues = [
  "QUEUE",
  "CLAIM",
  "PROCESS",
  "VALIDATE",
  "COMMIT",
  "ASSESS_QUALITY",
  "CREATE_SNAPSHOT",
  "VERIFY_SNAPSHOT",
  "BUILD_CONTEXT",
  "DIAGNOSE",
  "PLAN",
  "TRANSITION",
  "FETCH",
  "STAGE",
  "RECONCILE",
  "AUTHORIZE",
  "ERASE",
  "RETRY",
  "TERMINAL",
] as const;

export const websiteIngestionStatusValues = [
  "QUEUED",
  "LEASE_HELD",
  "RUNNING",
  "SUCCEEDED",
  "FAILED",
  "CANCELLED",
  "SKIPPED",
] as const;

export const measurementImportStatusValues = [
  "OPEN",
  "VALIDATING",
  "READY",
  "COMMITTED",
  "FAILED",
  "CANCELLED",
] as const;

export const diagnosisStatusValues = [
  "STARTED",
  "DIAGNOSIS_AVAILABLE",
  "NEEDS_TRACKING_FIX",
  "NEEDS_DEFINITION",
  "NEEDS_MORE_DATA",
  "NEEDS_CUSTOMER_RESEARCH",
  "BUSINESS_EVIDENCE_CONFLICT",
  "MEASUREMENT_WINDOW_INCOMPLETE",
  "ECONOMICS_UNAVAILABLE",
  "UNKNOWN",
  "FAILED",
] as const;

export const experimentStateValues = [
  "DRAFT",
  "READY_FOR_REVIEW",
  "APPROVED",
  "SCHEDULED",
  "RUNNING",
  "PAUSED",
  "STOPPED",
  "COMPLETED",
  "ANALYZED",
  "LESSON_CANDIDATE",
  "REJECTED",
  "INVALIDATED",
] as const;

export const affectedUseValues = [
  "ACTIVATION_ANALYSIS",
  "FUNNEL_ANALYSIS",
  "RETENTION_ANALYSIS",
  "REVENUE_ANALYSIS",
  "CONTRIBUTION_MARGIN_ANALYSIS",
  "ATTRIBUTION_REPORTING",
  "EXPERIMENT_ANALYSIS",
  "GROWTH_DIAGNOSIS",
  "LTV_ANALYSIS",
  "PERIOD_COMPARISON",
  "UNIT_ECONOMICS",
] as const;

const boundedCountSchema = z.number().int().min(0).max(1_000_000_000);
const durationMsSchema = z.number().int().min(0).max(2_592_000_000);
const safeCodeSchema = z
  .string()
  .trim()
  .regex(/^[A-Z][A-Z0-9_]{0,79}$/, "Use a stable uppercase operational code.");
const sha256Schema = z.string().regex(/^[a-f0-9]{64}$/, "Expected a lowercase SHA-256 hash.");
const safeVersionRefSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/, "Expected a controlled version reference.");
const eventIdSchema = z.string().regex(/^obs_evt_[A-Za-z0-9_-]{16,80}$/);
const correlationAliasSchema = z.string().regex(/^obs_corr_[A-Za-z0-9_-]{16,80}$/);
const scopeAliasSchema = z.string().regex(/^obs_scope_[a-f0-9]{32}$/);

export const operationalLifecycleSchema = z.strictObject({
  stage: z.enum(operationalStageValues),
  attempt: z.number().int().positive().max(1_000_000),
});

export const operationalReferencesSchema = z.strictObject({
  version_refs: z.array(safeVersionRefSchema).max(20),
  artifact_hashes: z.array(sha256Schema).max(20),
  quality_ref_hashes: z.array(sha256Schema).max(20),
});

const signalBaseShape = {
  event_kind: z.enum(operationalEventKindValues),
};

export const websiteIngestionSignalSchema = z
  .strictObject({
    ...signalBaseShape,
    event_kind: z.literal("WEBSITE_INGESTION"),
    status: z.enum(websiteIngestionStatusValues),
    pages_planned: boundedCountSchema,
    pages_processed: boundedCountSchema,
    candidates_staged: boundedCountSchema,
    retry_count: boundedCountSchema,
    queue_lag_ms: durationMsSchema.optional(),
    duration_ms: durationMsSchema.optional(),
    error_code: safeCodeSchema.optional(),
  })
  .superRefine((value, context) => {
    if (value.pages_processed > value.pages_planned) {
      context.addIssue({
        code: "custom",
        path: ["pages_processed"],
        message: "Processed pages cannot exceed planned pages.",
      });
    }
    if (value.status === "FAILED" && !value.error_code) {
      context.addIssue({
        code: "custom",
        path: ["error_code"],
        message: "A failed website ingestion requires a stable error code.",
      });
    }
    if (value.status !== "FAILED" && value.error_code) {
      context.addIssue({
        code: "custom",
        path: ["error_code"],
        message: "Only failed website ingestion may carry an error code.",
      });
    }
  });

export const measurementImportSignalSchema = z
  .strictObject({
    ...signalBaseShape,
    event_kind: z.literal("MEASUREMENT_IMPORT"),
    status: z.enum(measurementImportStatusValues),
    row_count: boundedCountSchema,
    accepted_count: boundedCountSchema,
    rejected_count: boundedCountSchema,
    committed_count: boundedCountSchema,
    duplicate_count: boundedCountSchema,
    duration_ms: durationMsSchema.optional(),
    error_code: safeCodeSchema.optional(),
  })
  .superRefine((value, context) => {
    if (value.accepted_count + value.rejected_count > value.row_count) {
      context.addIssue({
        code: "custom",
        path: ["accepted_count"],
        message: "Accepted and rejected rows cannot exceed the import row count.",
      });
    }
    if (value.committed_count > value.accepted_count || value.duplicate_count > value.row_count) {
      context.addIssue({
        code: "custom",
        path: ["committed_count"],
        message: "Committed and duplicate counts must stay within their parent counts.",
      });
    }
    if (value.status === "FAILED" && !value.error_code) {
      context.addIssue({
        code: "custom",
        path: ["error_code"],
        message: "A failed import requires a stable error code.",
      });
    }
    if (value.status !== "FAILED" && value.error_code) {
      context.addIssue({
        code: "custom",
        path: ["error_code"],
        message: "Only a failed import may carry an error code.",
      });
    }
  });

export const contextBuildSignalSchema = z
  .strictObject({
    ...signalBaseShape,
    event_kind: z.literal("CONTEXT_BUILD"),
    status: z.enum(["STARTED", "SUCCEEDED", "BLOCKED", "FAILED"]),
    duration_ms: durationMsSchema,
    included_record_count: boundedCountSchema,
    omitted_record_count: boundedCountSchema,
    route_plan_state: z.enum(["MATCHED", "MISSING", "NOT_APPLICABLE"]),
    reason_code: safeCodeSchema.optional(),
  })
  .superRefine((value, context) => {
    if (
      value.status === "STARTED" &&
      (value.duration_ms !== 0 ||
        value.included_record_count !== 0 ||
        value.omitted_record_count !== 0 ||
        value.route_plan_state !== "NOT_APPLICABLE")
    ) {
      context.addIssue({
        code: "custom",
        path: ["status"],
        message: "A started context build cannot claim output evidence.",
      });
    }
    if (value.status !== "SUCCEEDED" && !value.reason_code) {
      if (value.status === "STARTED") return;
      context.addIssue({
        code: "custom",
        path: ["reason_code"],
        message: "A blocked or failed context build requires a stable reason code.",
      });
    }
    if ((value.status === "SUCCEEDED" || value.status === "STARTED") && value.reason_code) {
      context.addIssue({
        code: "custom",
        path: ["reason_code"],
        message: "A successful context build cannot carry a failure reason.",
      });
    }
  });

export const routePlanMismatchSignalSchema = z
  .strictObject({
    ...signalBaseShape,
    event_kind: z.literal("ROUTE_PLAN_MISMATCH"),
    status: z.literal("MISMATCH_REJECTED"),
    mismatch_dimensions: z
      .array(z.enum(["PROBLEM_TYPES", "ROUTE_IDS", "ROUTE_PLAN_HASH"]))
      .min(1)
      .max(3),
    expected_route_plan_hash: sha256Schema,
    presented_route_plan_hash: sha256Schema,
  })
  .superRefine((value, context) => {
    if (
      value.mismatch_dimensions.includes("ROUTE_PLAN_HASH") &&
      value.expected_route_plan_hash === value.presented_route_plan_hash
    ) {
      context.addIssue({
        code: "custom",
        path: ["presented_route_plan_hash"],
        message: "A route-plan hash mismatch requires different hashes.",
      });
    }
  });

export const qualityBlockerSignalSchema = z
  .strictObject({
    ...signalBaseShape,
    event_kind: z.literal("QUALITY_BLOCKER"),
    status: z.enum(["ELIGIBLE", "REVIEW_REQUIRED", "BLOCKED"]),
    affected_use: z.enum(affectedUseValues),
    blocker_count: boundedCountSchema,
    reason_codes: z.array(safeCodeSchema).max(50),
  })
  .superRefine((value, context) => {
    if (
      value.status === "ELIGIBLE" &&
      (value.blocker_count !== 0 || value.reason_codes.length > 0)
    ) {
      context.addIssue({
        code: "custom",
        path: ["blocker_count"],
        message: "Eligible use cannot carry blockers.",
      });
    }
    if (value.status !== "ELIGIBLE" && value.reason_codes.length === 0) {
      context.addIssue({
        code: "custom",
        path: ["reason_codes"],
        message: "A blocked or review-required use must name stable reason codes.",
      });
    }
    if (value.blocker_count !== value.reason_codes.length) {
      context.addIssue({
        code: "custom",
        path: ["blocker_count"],
        message: "Blocker count must equal the number of unique reason codes.",
      });
    }
  });

export const snapshotSignalSchema = z
  .strictObject({
    ...signalBaseShape,
    event_kind: z.literal("SNAPSHOT"),
    status: z.enum([
      "CREATING",
      "CREATED",
      "VERIFYING",
      "VERIFIED",
      "STALE",
      "REPRODUCIBILITY_FAILED",
      "BLOCKED",
    ]),
    revision: z.number().int().positive().max(1_000_000),
    record_count: boundedCountSchema,
    hash_algorithm: z.literal("SHA-256"),
    duration_ms: durationMsSchema.optional(),
    reason_code: safeCodeSchema.optional(),
  })
  .superRefine((value, context) => {
    const requiresReason =
      value.status === "STALE" ||
      value.status === "REPRODUCIBILITY_FAILED" ||
      value.status === "BLOCKED";
    if (requiresReason !== Boolean(value.reason_code)) {
      context.addIssue({
        code: "custom",
        path: ["reason_code"],
        message: "Only a blocked or irreproducible snapshot requires a stable reason code.",
      });
    }
  });

const badDataDiagnosisStatusValues = [
  "NEEDS_TRACKING_FIX",
  "NEEDS_DEFINITION",
  "BUSINESS_EVIDENCE_CONFLICT",
  "MEASUREMENT_WINDOW_INCOMPLETE",
  "ECONOMICS_UNAVAILABLE",
] as const;

export const diagnosticianSignalSchema = z
  .strictObject({
    ...signalBaseShape,
    event_kind: z.literal("DIAGNOSTICIAN"),
    status: z.enum(diagnosisStatusValues),
    bad_data_blocked: z.boolean(),
    reason_codes: z.array(safeCodeSchema).max(50),
    duration_ms: durationMsSchema.optional(),
  })
  .superRefine((value, context) => {
    if (value.status === "STARTED" && (value.bad_data_blocked || value.reason_codes.length > 0)) {
      context.addIssue({
        code: "custom",
        path: ["status"],
        message: "A started diagnosis cannot claim a result or blocker.",
      });
    }
    if (value.status === "FAILED" && value.reason_codes.length === 0) {
      context.addIssue({
        code: "custom",
        path: ["reason_codes"],
        message: "A failed diagnosis requires a stable reason code.",
      });
    }
    const expectedBlocked = (badDataDiagnosisStatusValues as readonly string[]).includes(
      value.status,
    );
    if (value.bad_data_blocked !== expectedBlocked) {
      context.addIssue({
        code: "custom",
        path: ["bad_data_blocked"],
        message: "Bad-data blocking must be derived from the controlled diagnosis status.",
      });
    }
    if (expectedBlocked && value.reason_codes.length === 0) {
      context.addIssue({
        code: "custom",
        path: ["reason_codes"],
        message: "A bad-data-blocked diagnosis requires a stable reason code.",
      });
    }
  });

export const experimentDraftSignalSchema = z
  .strictObject({
    ...signalBaseShape,
    event_kind: z.literal("EXPERIMENT_DRAFT"),
    status: z.enum(["CREATED", "BLOCKED", "PERSIST_FAILED"]),
    candidate_count: boundedCountSchema,
    blocked_reason_codes: z.array(safeCodeSchema).max(50),
    duration_ms: durationMsSchema.optional(),
  })
  .superRefine((value, context) => {
    const blocked = value.status !== "CREATED";
    if (blocked !== value.blocked_reason_codes.length > 0) {
      context.addIssue({
        code: "custom",
        path: ["blocked_reason_codes"],
        message: "A blocked or failed experiment draft requires stable reason codes.",
      });
    }
  });

export const ledgerTransitionSignalSchema = z
  .strictObject({
    ...signalBaseShape,
    event_kind: z.literal("LEDGER_TRANSITION"),
    status: z.enum(["STARTED", "APPLIED", "REJECTED"]),
    from_state: z.enum(experimentStateValues),
    to_state: z.enum(experimentStateValues),
    duration_ms: durationMsSchema.optional(),
    reason_code: safeCodeSchema.optional(),
  })
  .superRefine((value, context) => {
    if ((value.status === "REJECTED") !== Boolean(value.reason_code)) {
      context.addIssue({
        code: "custom",
        path: ["reason_code"],
        message:
          "A rejected transition requires a stable reason code and an applied one forbids it.",
      });
    }
  });

export const connectorHealthSignalSchema = z
  .strictObject({
    ...signalBaseShape,
    event_kind: z.literal("CONNECTOR_HEALTH"),
    status: z.enum(["STARTED", "HEALTHY", "DEGRADED", "BLOCKED"]),
    authentication_state: z.enum([
      "AUTHENTICATED",
      "NOT_CONFIGURED",
      "EXPIRED",
      "REVOKED",
      "PERMISSION_LOST",
      "UNKNOWN",
    ]),
    rate_limit_state: z.enum(["AVAILABLE", "LIMITED", "UNKNOWN"]),
    schema_drift_state: z.enum(["STABLE", "DRIFTED", "UNKNOWN"]),
    watermark_status: z.enum(["COMPLETE", "PARTIAL", "STALE", "UNAVAILABLE"]),
    reconciliation_status: z.enum(["MATCH", "DISAGREEMENT", "UNAVAILABLE"]),
    issue_codes: z.array(safeCodeSchema).max(50),
    duration_ms: durationMsSchema.optional(),
  })
  .superRefine((value, context) => {
    if (
      value.status === "STARTED" &&
      (value.authentication_state !== "UNKNOWN" ||
        value.rate_limit_state !== "UNKNOWN" ||
        value.schema_drift_state !== "UNKNOWN" ||
        value.watermark_status !== "UNAVAILABLE" ||
        value.reconciliation_status !== "UNAVAILABLE" ||
        value.issue_codes.length > 0)
    ) {
      context.addIssue({
        code: "custom",
        path: ["status"],
        message: "A started connector observation cannot claim provider health.",
      });
    }
    if (value.status === "HEALTHY" && value.issue_codes.length > 0) {
      context.addIssue({
        code: "custom",
        path: ["issue_codes"],
        message: "A healthy connector cannot carry issue codes.",
      });
    }
    if (
      value.status !== "HEALTHY" &&
      value.status !== "STARTED" &&
      value.issue_codes.length === 0
    ) {
      context.addIssue({
        code: "custom",
        path: ["issue_codes"],
        message: "A degraded or blocked connector requires stable issue codes.",
      });
    }
    const degradedState =
      value.authentication_state !== "AUTHENTICATED" ||
      value.rate_limit_state === "LIMITED" ||
      value.schema_drift_state === "DRIFTED" ||
      value.watermark_status === "PARTIAL" ||
      value.watermark_status === "STALE" ||
      value.reconciliation_status === "DISAGREEMENT";
    if (value.status === "HEALTHY" && degradedState) {
      context.addIssue({
        code: "custom",
        path: ["status"],
        message: "A healthy connector cannot carry a known degraded component state.",
      });
    }
  });

export const queueWorkerSignalSchema = z
  .strictObject({
    ...signalBaseShape,
    event_kind: z.literal("QUEUE_WORKER"),
    status: z.enum(["ON_TIME", "LAGGING", "RETRYING", "COMPLETED", "EXHAUSTED", "BLOCKED"]),
    queue_lag_ms: durationMsSchema,
    lag_threshold_ms: durationMsSchema,
    retry_count: boundedCountSchema,
    max_retries: boundedCountSchema,
    retry_after_ms: durationMsSchema.optional(),
    reason_code: safeCodeSchema.optional(),
  })
  .superRefine((value, context) => {
    if (value.retry_count > value.max_retries) {
      context.addIssue({
        code: "custom",
        path: ["retry_count"],
        message: "Retry count cannot exceed the configured retry limit.",
      });
    }
    if (value.status === "ON_TIME" && value.queue_lag_ms > value.lag_threshold_ms) {
      context.addIssue({
        code: "custom",
        path: ["status"],
        message: "An on-time worker cannot exceed its queue-lag threshold.",
      });
    }
    if (value.status === "LAGGING" && value.queue_lag_ms <= value.lag_threshold_ms) {
      context.addIssue({
        code: "custom",
        path: ["status"],
        message: "A lagging worker must exceed its queue-lag threshold.",
      });
    }
    if (value.status === "RETRYING" && value.retry_count === 0) {
      context.addIssue({
        code: "custom",
        path: ["retry_count"],
        message: "A retrying worker must have at least one retry.",
      });
    }
    if (value.status === "EXHAUSTED" && value.retry_count !== value.max_retries) {
      context.addIssue({
        code: "custom",
        path: ["retry_count"],
        message: "An exhausted worker must reach its retry limit.",
      });
    }
    const requiresReason = value.status === "EXHAUSTED" || value.status === "BLOCKED";
    if (requiresReason !== Boolean(value.reason_code)) {
      context.addIssue({
        code: "custom",
        path: ["reason_code"],
        message: "Only an exhausted or blocked worker requires a stable reason code.",
      });
    }
  });

export const tenantAccessDenialSignalSchema = z.strictObject({
  ...signalBaseShape,
  event_kind: z.literal("TENANT_ACCESS_DENIAL"),
  status: z.literal("DENIED"),
  boundary: z.enum([
    "DATABASE_RLS",
    "SERVER_AUTHORIZATION",
    "BACKGROUND_JOB",
    "CACHE",
    "EXPORT",
    "CONNECTOR",
  ]),
  attempted_operation: z.enum(["READ", "WRITE", "EXECUTE"]),
  reason_code: safeCodeSchema,
});

export const dataErasureSignalSchema = z
  .strictObject({
    ...signalBaseShape,
    event_kind: z.literal("DATA_ERASURE"),
    status: z.enum(["STARTED", "SUCCEEDED", "DENIED", "FAILED"]),
    deleted_record_count: boundedCountSchema,
    audit_receipt_retained: z.boolean(),
    duration_ms: durationMsSchema.optional(),
    reason_code: safeCodeSchema.optional(),
  })
  .superRefine((value, context) => {
    const requiresReason = value.status === "DENIED" || value.status === "FAILED";
    if (requiresReason !== Boolean(value.reason_code)) {
      context.addIssue({
        code: "custom",
        path: ["reason_code"],
        message: "Only denied or failed erasure requires a stable reason code.",
      });
    }
    if (
      value.status === "STARTED" &&
      (value.deleted_record_count !== 0 || value.audit_receipt_retained)
    ) {
      context.addIssue({
        code: "custom",
        path: ["status"],
        message: "A started erasure cannot claim deletion or receipt evidence.",
      });
    }
    if (value.status === "SUCCEEDED" && !value.audit_receipt_retained) {
      context.addIssue({
        code: "custom",
        path: ["audit_receipt_retained"],
        message: "A successful governed erasure must retain its minimized audit receipt.",
      });
    }
  });

export const operationalSignalSchema = z.discriminatedUnion("event_kind", [
  websiteIngestionSignalSchema,
  measurementImportSignalSchema,
  contextBuildSignalSchema,
  routePlanMismatchSignalSchema,
  qualityBlockerSignalSchema,
  snapshotSignalSchema,
  diagnosticianSignalSchema,
  experimentDraftSignalSchema,
  ledgerTransitionSignalSchema,
  connectorHealthSignalSchema,
  queueWorkerSignalSchema,
  tenantAccessDenialSignalSchema,
  dataErasureSignalSchema,
]);

export const operationalEventSchema = z
  .strictObject({
    schema_version: z.literal(operationalObservabilitySchemaVersion),
    event_id: eventIdSchema,
    occurred_at: z.iso.datetime(),
    data_classification: z.literal(operationalDataClassification),
    correlation_alias: correlationAliasSchema.optional(),
    scope_alias: scopeAliasSchema.optional(),
    lifecycle: operationalLifecycleSchema.optional(),
    references: operationalReferencesSchema.optional(),
    signal: operationalSignalSchema,
  })
  .superRefine((value, context) => {
    if (value.signal.event_kind === "TENANT_ACCESS_DENIAL" && value.scope_alias) {
      context.addIssue({
        code: "custom",
        path: ["scope_alias"],
        message: "Cross-tenant denial events cannot identify either involved scope.",
      });
    }
  });

export type OperationalEventKind = (typeof operationalEventKindValues)[number];
export type OperationalStage = (typeof operationalStageValues)[number];
export type WebsiteIngestionStatus = (typeof websiteIngestionStatusValues)[number];
export type MeasurementImportStatus = (typeof measurementImportStatusValues)[number];
export type DiagnosisStatus = (typeof diagnosisStatusValues)[number];
export type ExperimentState = (typeof experimentStateValues)[number];
export type AffectedUse = (typeof affectedUseValues)[number];
export type OperationalSignal = z.infer<typeof operationalSignalSchema>;
export type OperationalEvent = z.infer<typeof operationalEventSchema>;
export type WebsiteIngestionSignal = z.infer<typeof websiteIngestionSignalSchema>;
export type MeasurementImportSignal = z.infer<typeof measurementImportSignalSchema>;
export type ContextBuildSignal = z.infer<typeof contextBuildSignalSchema>;
export type RoutePlanMismatchSignal = z.infer<typeof routePlanMismatchSignalSchema>;
export type QualityBlockerSignal = z.infer<typeof qualityBlockerSignalSchema>;
export type SnapshotSignal = z.infer<typeof snapshotSignalSchema>;
export type DiagnosticianSignal = z.infer<typeof diagnosticianSignalSchema>;
export type ExperimentDraftSignal = z.infer<typeof experimentDraftSignalSchema>;
export type LedgerTransitionSignal = z.infer<typeof ledgerTransitionSignalSchema>;
export type ConnectorHealthSignal = z.infer<typeof connectorHealthSignalSchema>;
export type QueueWorkerSignal = z.infer<typeof queueWorkerSignalSchema>;
export type TenantAccessDenialSignal = z.infer<typeof tenantAccessDenialSignalSchema>;
export type DataErasureSignal = z.infer<typeof dataErasureSignalSchema>;
export type OperationalLifecycle = z.infer<typeof operationalLifecycleSchema>;
export type OperationalReferences = z.infer<typeof operationalReferencesSchema>;

export const operationalPrimitiveSchemas = {
  boundedCountSchema,
  durationMsSchema,
  safeCodeSchema,
  sha256Schema,
  safeVersionRefSchema,
  eventIdSchema,
  correlationAliasSchema,
  scopeAliasSchema,
} as const;
