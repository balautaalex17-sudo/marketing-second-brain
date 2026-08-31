import "server-only";

import { createHash } from "node:crypto";

import { z } from "zod";

import { requireUser } from "@/lib/auth/require-user";
import {
  boundedOperationalDuration,
  isOperationalAccessDenied,
  asBestEffortOperationalReporter,
  operationalErrorCode,
  projectMeasurementImportStatus,
  projectTenantAccessDenialStatus,
  reportOperationally,
  type MeasurementImportStatus,
  type OperationalReporter,
} from "@/lib/observability";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { TenantRole } from "@/lib/tenancy/roles";

import {
  mapMeasurementSourceRows,
  MEASUREMENT_M2_MAX_FILE_BYTES,
  MEASUREMENT_M2_MAX_ROWS,
  type MeasurementColumnMapping,
  type MeasurementManualFormat,
  type MeasurementMappingKind,
} from "./manual-import-mapping";
import { prepareMeasurementManualImport, type MeasurementStagingRecord } from "./persistence";

const businessIdSchema = z.string().uuid();
const roleSchema = z.enum(["owner", "admin", "editor", "viewer"]);
const formatSchema = z.enum(["JSON", "CSV"]);
const mappingKindSchema = z.enum(["BEHAVIORAL_EVENT", "FINANCIAL_ENTRY"]);
const stableTextSchema = z.string().trim().min(1).max(200);
const sourceProviderSchema = z.string().trim().min(1).max(120);
const timestampSchema = z.iso.datetime();
export const MEASUREMENT_M2_MAX_MAPPED_BYTES = 16 * 1024 * 1024;
const mappingSchema = z
  .record(z.string().min(1).max(60), z.string().trim().min(1).max(120))
  .refine((value) => Object.keys(value).length <= 30);

interface DatabaseError {
  readonly code?: string;
  readonly message: string;
}

interface DatabaseResult {
  readonly data: unknown;
  readonly error: DatabaseError | null;
  readonly count?: number | null;
}

export interface MeasurementQuery extends PromiseLike<DatabaseResult> {
  select(columns: string, options?: Readonly<Record<string, unknown>>): MeasurementQuery;
  eq(column: string, value: unknown): MeasurementQuery;
  gte(column: string, value: unknown): MeasurementQuery;
  in(column: string, values: readonly unknown[]): MeasurementQuery;
  lte(column: string, value: unknown): MeasurementQuery;
  order(column: string, options?: Readonly<Record<string, unknown>>): MeasurementQuery;
  limit(count: number): MeasurementQuery;
  maybeSingle(): PromiseLike<DatabaseResult>;
}

export interface MeasurementDatabaseClient {
  from(table: string): MeasurementQuery;
  rpc(functionName: string, args: Readonly<Record<string, unknown>>): PromiseLike<DatabaseResult>;
}

export interface MeasurementDefinitionView {
  readonly id: string;
  readonly kind: "EVENT" | "METRIC";
  readonly key: string;
  readonly category?: string;
  readonly version: number;
  readonly status: string;
  readonly effectiveFrom: string;
}

export interface MeasurementImportRowView {
  readonly id: string;
  readonly rowNumber: number;
  readonly recordType?: string;
  readonly status: string;
  readonly duplicateStatus: string;
  readonly errorCode?: string;
  readonly errorMessage?: string;
  readonly canonicalId?: string;
}

export interface MeasurementImportView {
  readonly id: string;
  readonly format: string;
  readonly status: string;
  readonly rowCount: number;
  readonly acceptedCount: number;
  readonly rejectedCount: number;
  readonly committedCount: number;
  readonly duplicateCount: number;
  readonly createdAt: string;
  readonly committedAt?: string;
  readonly acceptedRows: readonly MeasurementImportRowView[];
  readonly rejectedRows: readonly MeasurementImportRowView[];
  readonly windowFrom?: string;
  readonly windowTo?: string;
}

export interface MeasurementQualityView {
  readonly id: string;
  readonly status: string;
  readonly comparability: string;
  readonly windowFrom: string;
  readonly windowTo: string;
  readonly evaluatedAt: string;
  readonly blockers: readonly {
    readonly code: string;
    readonly affectedUses: readonly string[];
    readonly count?: number;
  }[];
}

export interface MeasurementSnapshotView {
  readonly id: string;
  readonly revision: number;
  readonly windowFrom: string;
  readonly windowTo: string;
  readonly comparability: string;
  readonly contentHash: string;
  readonly createdAt: string;
}

export interface MeasurementWorkspaceView {
  readonly business: { readonly id: string; readonly tenantId: string; readonly name: string };
  readonly role: TenantRole;
  readonly recentImports: readonly MeasurementImportView[];
  readonly selectedImport?: MeasurementImportView;
  readonly eventDefinitions: readonly MeasurementDefinitionView[];
  readonly metricDefinitions: readonly MeasurementDefinitionView[];
  readonly canonicalEventCount: number;
  readonly canonicalFinancialCount: number;
  readonly qualityAssessments: readonly MeasurementQualityView[];
  readonly snapshots: readonly MeasurementSnapshotView[];
}

export interface CreateMeasurementImportInput {
  readonly businessId: string;
  readonly format: MeasurementManualFormat;
  readonly mappingKind: MeasurementMappingKind;
  readonly source: string;
  readonly mapping: MeasurementColumnMapping;
  readonly sourceProvider: string;
  readonly sourceIdentity: string;
  readonly importIdempotencyKey?: string;
  readonly eventDefinitionId?: string;
}

export class MeasurementWorkflowError extends Error {
  readonly code:
    | "ACCESS_DENIED"
    | "IMPORT_NOT_FOUND"
    | "INPUT_INVALID"
    | "IDEMPOTENCY_CONFLICT"
    | "DEFINITION_MISSING"
    | "DATABASE_UNAVAILABLE";

  constructor(code: MeasurementWorkflowError["code"], message: string) {
    super(message);
    this.name = "MeasurementWorkflowError";
    this.code = code;
  }
}

export interface MeasurementWorkflowDependencies {
  readonly operationalReporter?: OperationalReporter;
  readonly clockMs?: () => number;
}

const observableImportStatuses = new Set<MeasurementImportStatus>([
  "OPEN",
  "VALIDATING",
  "READY",
  "COMMITTED",
  "FAILED",
  "CANCELLED",
]);

function observableImportStatus(status: string): MeasurementImportStatus {
  return observableImportStatuses.has(status as MeasurementImportStatus)
    ? (status as MeasurementImportStatus)
    : "FAILED";
}

const businessSchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().uuid(),
  name: z.string(),
});
const importRunSchema = z.object({
  id: z.string().uuid(),
  input_format: z.string(),
  status: z.string(),
  row_count: z.number().int().nonnegative(),
  accepted_count: z.number().int().nonnegative(),
  rejected_count: z.number().int().nonnegative(),
  committed_count: z.number().int().nonnegative(),
  duplicate_count: z.number().int().nonnegative(),
  created_at: z.string(),
  committed_at: z.string().nullable().optional(),
});
const stagingRowSchema = z.object({
  id: z.string().uuid(),
  row_number: z.number().int().positive(),
  record_type: z.string().nullable().optional(),
  status: z.string(),
  duplicate_status: z.string(),
  error_code: z.string().nullable().optional(),
  error_message: z.string().nullable().optional(),
  canonical_event_id: z.string().uuid().nullable().optional(),
  canonical_financial_entry_id: z.string().uuid().nullable().optional(),
  record_data: z.record(z.string(), z.unknown()).optional().default({}),
});
const stagingPositionSchema = z.object({
  row_number: z.number().int().positive(),
});
const eventDefinitionSchema = z.object({
  id: z.string().uuid(),
  canonical_event_name: z.string(),
  version: z.number().int().positive(),
  status: z.string(),
  effective_from: z.string(),
});
const metricDefinitionSchema = z.object({
  id: z.string().uuid(),
  metric_key: z.string(),
  kind: z.string(),
  version: z.number().int().positive(),
  status: z.string(),
  effective_from: z.string(),
});
const qualitySchema = z.object({
  id: z.string().uuid(),
  status: z.string(),
  comparability: z.string(),
  window_from: z.string(),
  window_to: z.string(),
  evaluated_at: z.string(),
  issues: z.array(z.record(z.string(), z.unknown())).default([]),
});
const snapshotSchema = z.object({
  id: z.string().uuid(),
  revision: z.number().int().positive(),
  window_from: z.string(),
  window_to: z.string(),
  comparability: z.string(),
  content_hash: z.string(),
  created_at: z.string(),
});

function safeDatabaseError(error: DatabaseError): MeasurementWorkflowError {
  if (error.code === "42501") {
    return new MeasurementWorkflowError(
      "ACCESS_DENIED",
      "Your business role does not allow this Measurement operation.",
    );
  }
  if (error.message.includes("Idempotency key was already used with different input")) {
    return new MeasurementWorkflowError(
      "IDEMPOTENCY_CONFLICT",
      "That import idempotency key was already used with different mapped input.",
    );
  }
  return new MeasurementWorkflowError(
    "DATABASE_UNAVAILABLE",
    "Measurement could not complete the database operation.",
  );
}

async function resultData(resultPromise: PromiseLike<DatabaseResult>): Promise<unknown> {
  const result = await resultPromise;
  if (result.error) throw safeDatabaseError(result.error);
  return result.data;
}

function deterministicUuid(seed: string): string {
  const bytes = createHash("sha256").update(seed, "utf8").digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function measurementWorkflowInputHash(input: {
  readonly format: MeasurementManualFormat;
  readonly mappingKind: MeasurementMappingKind;
  readonly preparedInputHash: string;
  readonly eventDefinition?: z.infer<typeof eventDefinitionSchema>;
}): string {
  return createHash("sha256")
    .update(
      JSON.stringify({
        format: input.format,
        mappingKind: input.mappingKind,
        preparedInputHash: input.preparedInputHash,
        eventDefinition: input.eventDefinition
          ? {
              id: input.eventDefinition.id,
              version: input.eventDefinition.version,
              canonicalEventName: input.eventDefinition.canonical_event_name,
            }
          : null,
      }),
      "utf8",
    )
    .digest("hex");
}

function occurredAt(recordData: Readonly<Record<string, unknown>>): string | undefined {
  const candidate = recordData.occurredAt ?? recordData.occurred_at;
  if (typeof candidate !== "string") return undefined;
  const date = new Date(candidate);
  return Number.isNaN(date.valueOf()) ? undefined : date.toISOString();
}

function qualityBlockers(issues: readonly Readonly<Record<string, unknown>>[]) {
  return issues.flatMap((issue) => {
    const code = typeof issue.code === "string" ? issue.code : undefined;
    if (!code) return [];
    return [
      {
        code,
        affectedUses: Array.isArray(issue.affectedUses)
          ? issue.affectedUses.filter((value): value is string => typeof value === "string")
          : [],
        ...(typeof issue.count === "number" ? { count: issue.count } : {}),
      },
    ];
  });
}

function mapImportRows(rows: readonly z.infer<typeof stagingRowSchema>[]) {
  const times = rows.flatMap((row) => {
    const value = occurredAt(row.record_data);
    return value ? [value] : [];
  });
  const views: MeasurementImportRowView[] = rows.map((row) => ({
    id: row.id,
    rowNumber: row.row_number,
    ...(row.record_type ? { recordType: row.record_type } : {}),
    status: row.status,
    duplicateStatus: row.duplicate_status,
    ...(row.error_code ? { errorCode: row.error_code } : {}),
    ...(row.error_message ? { errorMessage: row.error_message } : {}),
    ...(row.canonical_event_id || row.canonical_financial_entry_id
      ? { canonicalId: row.canonical_event_id ?? row.canonical_financial_entry_id ?? undefined }
      : {}),
  }));
  const earliest = times.length
    ? new Date(Math.min(...times.map((time) => Date.parse(time))))
    : null;
  const latest = times.length
    ? new Date(Math.max(...times.map((time) => Date.parse(time))) + 60_000)
    : null;
  return {
    acceptedRows: views.filter((row) => row.status !== "REJECTED"),
    rejectedRows: views.filter((row) => row.status === "REJECTED"),
    ...(earliest ? { windowFrom: earliest.toISOString() } : {}),
    ...(latest ? { windowTo: latest.toISOString() } : {}),
  };
}

export function createMeasurementWorkflow(
  client: MeasurementDatabaseClient,
  dependencies: MeasurementWorkflowDependencies = {},
) {
  const reporter = asBestEffortOperationalReporter(dependencies.operationalReporter);
  const clockMs = dependencies.clockMs ?? Date.now;

  async function reportAccessDenial(businessId: string): Promise<void> {
    await reportOperationally(reporter, () => ({
      correlationReference: `measurement-access:${businessId}`,
      stage: "AUTHORIZE",
      versionRefs: ["measurement.m2.manual-import.v1"],
      signal: projectTenantAccessDenialStatus({
        boundary: "SERVER_AUTHORIZATION",
        attemptedOperation: "WRITE",
        reasonCode: "MEASUREMENT_ACCESS_DENIED",
      }),
    }));
  }

  async function reportImport(
    scope: { readonly business: { readonly id: string; readonly tenant_id: string } },
    correlationReference: string,
    stage: "VALIDATE" | "COMMIT" | "TERMINAL",
    view: Pick<
      MeasurementImportView,
      | "status"
      | "rowCount"
      | "acceptedCount"
      | "rejectedCount"
      | "committedCount"
      | "duplicateCount"
    >,
    startedAtMs: number,
    errorCode?: string,
    artifactHashes: readonly string[] = [],
  ): Promise<void> {
    await reportOperationally(reporter, () => ({
      correlationReference,
      stage,
      scope: { tenantId: scope.business.tenant_id, businessId: scope.business.id },
      versionRefs: ["measurement.m2.manual-import.v1", "measurement.m1.persistence.v1"],
      artifactHashes,
      signal: projectMeasurementImportStatus({
        status: errorCode ? "FAILED" : observableImportStatus(view.status),
        rowCount: view.rowCount,
        acceptedCount: view.acceptedCount,
        rejectedCount: view.rejectedCount,
        committedCount: view.committedCount,
        duplicateCount: view.duplicateCount,
        durationMs: boundedOperationalDuration(startedAtMs, clockMs()),
        ...(errorCode ? { errorCode } : {}),
      }),
    }));
  }

  async function businessScope(businessId: string) {
    const parsedBusinessId = businessIdSchema.parse(businessId);
    const roleResult = await client.rpc("get_business_role", { p_business_id: parsedBusinessId });
    if (roleResult.error) {
      const error = safeDatabaseError(roleResult.error);
      if (isOperationalAccessDenied(error)) await reportAccessDenial(parsedBusinessId);
      throw error;
    }
    const parsedRole = roleSchema.safeParse(roleResult.data);
    if (!parsedRole.success) {
      await reportAccessDenial(parsedBusinessId);
      throw new MeasurementWorkflowError(
        "ACCESS_DENIED",
        "You are not an active member of this business.",
      );
    }
    const businessResult = await client
      .from("businesses")
      .select("id, tenant_id, name")
      .eq("id", parsedBusinessId)
      .maybeSingle();
    if (businessResult.error) {
      const error = safeDatabaseError(businessResult.error);
      if (isOperationalAccessDenied(error)) await reportAccessDenial(parsedBusinessId);
      throw error;
    }
    const business = businessSchema.safeParse(businessResult.data);
    if (!business.success) {
      await reportAccessDenial(parsedBusinessId);
      throw new MeasurementWorkflowError(
        "ACCESS_DENIED",
        "You are not an active member of this business.",
      );
    }
    return { business: business.data, role: parsedRole.data };
  }

  async function loadImport(businessId: string, importId: string): Promise<MeasurementImportView> {
    const runResult = await client
      .from("measurement_import_runs")
      .select(
        "id, input_format, status, row_count, accepted_count, rejected_count, committed_count, duplicate_count, created_at, committed_at",
      )
      .eq("business_id", businessId)
      .eq("id", z.string().uuid().parse(importId))
      .maybeSingle();
    if (runResult.error) throw safeDatabaseError(runResult.error);
    const run = importRunSchema.safeParse(runResult.data);
    if (!run.success) {
      throw new MeasurementWorkflowError(
        "IMPORT_NOT_FOUND",
        "The import is not available for this business.",
      );
    }
    const rowResult = await client
      .from("measurement_staging_records")
      .select(
        "id, row_number, record_type, status, duplicate_status, error_code, error_message, canonical_event_id, canonical_financial_entry_id, record_data",
      )
      .eq("business_id", businessId)
      .eq("import_run_id", run.data.id)
      .order("row_number");
    if (rowResult.error) throw safeDatabaseError(rowResult.error);
    const rows = z.array(stagingRowSchema).parse(rowResult.data ?? []);
    return {
      id: run.data.id,
      format: run.data.input_format,
      status: run.data.status,
      rowCount: run.data.row_count,
      acceptedCount: run.data.accepted_count,
      rejectedCount: run.data.rejected_count,
      committedCount: run.data.committed_count,
      duplicateCount: run.data.duplicate_count,
      createdAt: run.data.created_at,
      ...(run.data.committed_at ? { committedAt: run.data.committed_at } : {}),
      ...mapImportRows(rows),
    };
  }

  async function loadWorkspace(
    businessId: string,
    selectedImportId?: string,
  ): Promise<MeasurementWorkspaceView> {
    const scope = await businessScope(businessId);
    const importQuery = client
      .from("measurement_import_runs")
      .select(
        "id, input_format, status, row_count, accepted_count, rejected_count, committed_count, duplicate_count, created_at, committed_at",
      )
      .eq("business_id", scope.business.id)
      .order("created_at", { ascending: false })
      .limit(10);
    const eventDefinitionQuery = client
      .from("measurement_event_definitions")
      .select("id, canonical_event_name, version, status, effective_from")
      .eq("business_id", scope.business.id)
      .order("canonical_event_name")
      .order("version", { ascending: false });
    const metricDefinitionQuery = client
      .from("measurement_metric_definitions")
      .select("id, metric_key, kind, version, status, effective_from")
      .eq("business_id", scope.business.id)
      .order("metric_key")
      .order("version", { ascending: false });
    const eventCountQuery = client
      .from("measurement_events")
      .select("id", { count: "exact", head: true })
      .eq("business_id", scope.business.id);
    const financeCountQuery = client
      .from("measurement_financial_entries")
      .select("id", { count: "exact", head: true })
      .eq("business_id", scope.business.id);
    const qualityQuery = client
      .from("measurement_quality_assessments")
      .select("id, status, comparability, window_from, window_to, evaluated_at, issues")
      .eq("business_id", scope.business.id)
      .order("evaluated_at", { ascending: false })
      .limit(5);
    const snapshotQuery = client
      .from("measurement_snapshots")
      .select("id, revision, window_from, window_to, comparability, content_hash, created_at")
      .eq("business_id", scope.business.id)
      .order("created_at", { ascending: false })
      .limit(5);

    const [
      importsResult,
      eventDefinitionsResult,
      metricDefinitionsResult,
      eventCountResult,
      financeCountResult,
      qualityResult,
      snapshotResult,
    ] = await Promise.all([
      importQuery,
      eventDefinitionQuery,
      metricDefinitionQuery,
      eventCountQuery,
      financeCountQuery,
      qualityQuery,
      snapshotQuery,
    ]);
    for (const result of [
      importsResult,
      eventDefinitionsResult,
      metricDefinitionsResult,
      eventCountResult,
      financeCountResult,
      qualityResult,
      snapshotResult,
    ]) {
      if (result.error) throw safeDatabaseError(result.error);
    }

    const imports = z
      .array(importRunSchema)
      .parse(importsResult.data ?? [])
      .map((run) => ({
        id: run.id,
        format: run.input_format,
        status: run.status,
        rowCount: run.row_count,
        acceptedCount: run.accepted_count,
        rejectedCount: run.rejected_count,
        committedCount: run.committed_count,
        duplicateCount: run.duplicate_count,
        createdAt: run.created_at,
        ...(run.committed_at ? { committedAt: run.committed_at } : {}),
        acceptedRows: [],
        rejectedRows: [],
      }));
    const eventDefinitions = z
      .array(eventDefinitionSchema)
      .parse(eventDefinitionsResult.data ?? []);
    const metricDefinitions = z
      .array(metricDefinitionSchema)
      .parse(metricDefinitionsResult.data ?? []);
    const quality = z.array(qualitySchema).parse(qualityResult.data ?? []);
    const snapshots = z.array(snapshotSchema).parse(snapshotResult.data ?? []);
    let selectedImport: MeasurementImportView | undefined;
    if (selectedImportId) selectedImport = await loadImport(scope.business.id, selectedImportId);

    return {
      business: {
        id: scope.business.id,
        tenantId: scope.business.tenant_id,
        name: scope.business.name,
      },
      role: scope.role,
      recentImports: imports,
      ...(selectedImport ? { selectedImport } : {}),
      eventDefinitions: eventDefinitions.map((definition) => ({
        id: definition.id,
        kind: "EVENT",
        key: definition.canonical_event_name,
        version: definition.version,
        status: definition.status,
        effectiveFrom: definition.effective_from,
      })),
      metricDefinitions: metricDefinitions.map((definition) => ({
        id: definition.id,
        kind: "METRIC",
        key: definition.metric_key,
        category: definition.kind,
        version: definition.version,
        status: definition.status,
        effectiveFrom: definition.effective_from,
      })),
      canonicalEventCount: eventCountResult.count ?? 0,
      canonicalFinancialCount: financeCountResult.count ?? 0,
      qualityAssessments: quality.map((assessment) => ({
        id: assessment.id,
        status: assessment.status,
        comparability: assessment.comparability,
        windowFrom: assessment.window_from,
        windowTo: assessment.window_to,
        evaluatedAt: assessment.evaluated_at,
        blockers: qualityBlockers(assessment.issues),
      })),
      snapshots: snapshots.map((snapshot) => ({
        id: snapshot.id,
        revision: snapshot.revision,
        windowFrom: snapshot.window_from,
        windowTo: snapshot.window_to,
        comparability: snapshot.comparability,
        contentHash: snapshot.content_hash,
        createdAt: snapshot.created_at,
      })),
    };
  }

  async function createAndValidateImport(
    input: CreateMeasurementImportInput,
  ): Promise<MeasurementImportView> {
    const startedAtMs = clockMs();
    const values = z
      .object({
        businessId: businessIdSchema,
        format: formatSchema,
        mappingKind: mappingKindSchema,
        source: z.string().min(1),
        mapping: mappingSchema,
        sourceProvider: sourceProviderSchema,
        sourceIdentity: stableTextSchema,
        importIdempotencyKey: z.string().trim().max(200).optional(),
        eventDefinitionId: z.string().uuid().optional(),
      })
      .parse(input);
    const scope = await businessScope(values.businessId);
    const correlationReference = `measurement-import:${scope.business.id}:${
      values.importIdempotencyKey ?? createHash("sha256").update(values.source).digest("hex")
    }`;
    let reportedWorkflowInputHash: string | undefined;
    await reportImport(
      scope,
      correlationReference,
      "VALIDATE",
      {
        status: "VALIDATING",
        rowCount: 0,
        acceptedCount: 0,
        rejectedCount: 0,
        committedCount: 0,
        duplicateCount: 0,
      },
      startedAtMs,
    );

    try {
      if (scope.role === "viewer") {
        throw new MeasurementWorkflowError(
          "ACCESS_DENIED",
          "Viewers can read completed Measurement imports but cannot upload files.",
        );
      }
      if (new TextEncoder().encode(values.source).byteLength > MEASUREMENT_M2_MAX_FILE_BYTES) {
        throw new MeasurementWorkflowError(
          "INPUT_INVALID",
          `The file exceeds the ${MEASUREMENT_M2_MAX_FILE_BYTES}-byte limit.`,
        );
      }

      let eventDefinition: z.infer<typeof eventDefinitionSchema> | undefined;
      if (values.mappingKind === "BEHAVIORAL_EVENT") {
        if (!values.eventDefinitionId) {
          throw new MeasurementWorkflowError(
            "DEFINITION_MISSING",
            "Choose an approved event definition before validating behavioral rows.",
          );
        }
        const definitionResult = await client
          .from("measurement_event_definitions")
          .select("id, canonical_event_name, version, status, effective_from")
          .eq("business_id", scope.business.id)
          .eq("id", values.eventDefinitionId)
          .eq("status", "APPROVED")
          .maybeSingle();
        if (definitionResult.error) throw safeDatabaseError(definitionResult.error);
        const parsedDefinition = eventDefinitionSchema.safeParse(definitionResult.data);
        if (!parsedDefinition.success || parsedDefinition.data.status !== "APPROVED") {
          throw new MeasurementWorkflowError(
            "DEFINITION_MISSING",
            "The selected event definition is not approved for this business.",
          );
        }
        eventDefinition = parsedDefinition.data;
      }

      let mappedRows: ReturnType<typeof mapMeasurementSourceRows>;
      try {
        mappedRows = mapMeasurementSourceRows({
          format: values.format,
          source: values.source,
          kind: values.mappingKind,
          mapping: values.mapping,
          sourceProvider: values.sourceProvider,
          sourceIdentity: values.sourceIdentity,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "The file or mapping is invalid.";
        throw new MeasurementWorkflowError("INPUT_INVALID", message);
      }

      const enrichedRows = mappedRows.map((row) => {
        const sourceRecordId = String(row.record.source_record_id ?? "").trim();
        const mappedRecordId = String(row.record.record_id ?? "").trim();
        return {
          ...row.record,
          record_id:
            mappedRecordId ||
            deterministicUuid(
              `${scope.business.id}|${values.mappingKind}|${values.sourceProvider}|${values.sourceIdentity}|${sourceRecordId}|${row.rowNumber}`,
            ),
          idempotency_key: String(row.record.idempotency_key ?? "").trim() || sourceRecordId,
        };
      });
      let preparation;
      try {
        preparation = prepareMeasurementManualImport({
          tenantId: scope.business.tenant_id,
          businessId: scope.business.id,
          format: "JSON",
          input: enrichedRows,
          maxInputBytes: MEASUREMENT_M2_MAX_MAPPED_BYTES,
          maxRows: MEASUREMENT_M2_MAX_ROWS,
          ...(eventDefinition
            ? {
                eventDefinitionResolver: () => ({
                  definitionId: eventDefinition.id,
                  version: eventDefinition.version,
                  canonicalEventName: eventDefinition.canonical_event_name,
                  status: "APPROVED" as const,
                }),
              }
            : {}),
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "The mapped rows are invalid.";
        throw new MeasurementWorkflowError("INPUT_INVALID", message);
      }
      const workflowInputHash = measurementWorkflowInputHash({
        format: values.format,
        mappingKind: values.mappingKind,
        preparedInputHash: preparation.inputHash,
        ...(eventDefinition ? { eventDefinition } : {}),
      });
      reportedWorkflowInputHash = workflowInputHash;
      const stagingRecords = preparation.stagingRecords.map((record, index) => ({
        ...record,
        inputHash: workflowInputHash,
        rowNumber: mappedRows[index]?.rowNumber ?? record.rowNumber,
      }));
      const importIdempotencyKey = values.importIdempotencyKey || `manual-${workflowInputHash}`;

      const importId = z
        .string()
        .uuid()
        .parse(
          await resultData(
            client.rpc("create_measurement_import", {
              p_business_id: scope.business.id,
              p_input_hash: workflowInputHash,
              p_input_format: values.format,
              p_idempotency_key: importIdempotencyKey,
              p_atomicity_policy: "ROW_ISOLATED",
            }),
          ),
        );
      const existingResult = await client
        .from("measurement_import_runs")
        .select(
          "id, input_format, status, row_count, accepted_count, rejected_count, committed_count, duplicate_count, created_at, committed_at",
        )
        .eq("business_id", scope.business.id)
        .eq("id", importId)
        .maybeSingle();
      if (existingResult.error) throw safeDatabaseError(existingResult.error);
      const existing = importRunSchema.parse(existingResult.data);
      if (existing.status === "OPEN") {
        if (existing.row_count > stagingRecords.length) {
          throw new MeasurementWorkflowError(
            "IDEMPOTENCY_CONFLICT",
            "The existing import contains more staged rows than this mapped input.",
          );
        }
        let stagedRowCount = existing.row_count;
        for (let index = 0; index < stagingRecords.length; index += 1000) {
          const batch: readonly MeasurementStagingRecord[] = stagingRecords.slice(
            index,
            index + 1000,
          );
          const rowNumbers = batch.map((record) => record.rowNumber);
          const firstRowNumber = rowNumbers[0];
          const lastRowNumber = rowNumbers.at(-1);
          if (firstRowNumber === undefined || lastRowNumber === undefined) continue;
          const stagedResult = await client
            .from("measurement_staging_records")
            .select("row_number")
            .eq("business_id", scope.business.id)
            .eq("import_run_id", importId)
            .gte("row_number", firstRowNumber)
            .lte("row_number", lastRowNumber);
          if (stagedResult.error) throw safeDatabaseError(stagedResult.error);
          const stagedPositions = z.array(stagingPositionSchema).parse(stagedResult.data ?? []);
          const stagedNumbers = new Set(stagedPositions.map((row) => row.row_number));
          const missing = batch.filter((record) => !stagedNumbers.has(record.rowNumber));
          if (missing.length > 0) {
            const inserted = z
              .number()
              .int()
              .nonnegative()
              .parse(
                await resultData(
                  client.rpc("stage_measurement_records", {
                    p_import_run_id: importId,
                    p_records: missing,
                  }),
                ),
              );
            if (inserted !== missing.length) {
              throw new MeasurementWorkflowError(
                "DATABASE_UNAVAILABLE",
                "Measurement did not confirm every staged row.",
              );
            }
            stagedRowCount += inserted;
          }
          const completedBatchResult = await client
            .from("measurement_staging_records")
            .select("row_number")
            .eq("business_id", scope.business.id)
            .eq("import_run_id", importId)
            .gte("row_number", firstRowNumber)
            .lte("row_number", lastRowNumber);
          if (completedBatchResult.error) throw safeDatabaseError(completedBatchResult.error);
          const completedBatch = z
            .array(stagingPositionSchema)
            .parse(completedBatchResult.data ?? []);
          if (completedBatch.length !== batch.length) {
            throw new MeasurementWorkflowError(
              "DATABASE_UNAVAILABLE",
              "Measurement did not retain every staged row in this batch.",
            );
          }
        }
        if (stagedRowCount !== stagingRecords.length) {
          throw new MeasurementWorkflowError(
            "IDEMPOTENCY_CONFLICT",
            "The existing import row count does not match this mapped input.",
          );
        }
        await resultData(client.rpc("validate_measurement_import", { p_import_run_id: importId }));
      }
      const view = await loadImport(scope.business.id, importId);
      await reportImport(
        scope,
        correlationReference,
        "TERMINAL",
        view,
        startedAtMs,
        undefined,
        reportedWorkflowInputHash ? [reportedWorkflowInputHash] : [],
      );
      return view;
    } catch (error) {
      if (isOperationalAccessDenied(error)) await reportAccessDenial(scope.business.id);
      await reportImport(
        scope,
        correlationReference,
        "TERMINAL",
        {
          status: "FAILED",
          rowCount: 0,
          acceptedCount: 0,
          rejectedCount: 0,
          committedCount: 0,
          duplicateCount: 0,
        },
        startedAtMs,
        operationalErrorCode(error, "MEASUREMENT_IMPORT_FAILED"),
        reportedWorkflowInputHash ? [reportedWorkflowInputHash] : [],
      );
      throw error;
    }
  }

  async function commitImport(businessId: string, importId: string) {
    const startedAtMs = clockMs();
    const scope = await businessScope(businessId);
    const correlationReference = `measurement-import:${scope.business.id}:${importId}`;
    let current: MeasurementImportView | undefined;
    try {
      if (scope.role !== "owner" && scope.role !== "admin") {
        throw new MeasurementWorkflowError(
          "ACCESS_DENIED",
          "A business owner or admin must explicitly commit canonical records.",
        );
      }
      current = await loadImport(scope.business.id, importId);
      await reportImport(scope, correlationReference, "COMMIT", current, startedAtMs);
      await resultData(
        client.rpc("commit_measurement_import", {
          p_import_run_id: z.string().uuid().parse(importId),
        }),
      );
      const committed = await loadImport(scope.business.id, importId);
      await reportImport(scope, correlationReference, "TERMINAL", committed, startedAtMs);
      return committed;
    } catch (error) {
      if (isOperationalAccessDenied(error)) await reportAccessDenial(scope.business.id);
      await reportImport(
        scope,
        correlationReference,
        "TERMINAL",
        current ?? {
          status: "FAILED",
          rowCount: 0,
          acceptedCount: 0,
          rejectedCount: 0,
          committedCount: 0,
          duplicateCount: 0,
        },
        startedAtMs,
        operationalErrorCode(error, "MEASUREMENT_COMMIT_FAILED"),
      );
      throw error;
    }
  }

  async function createQualityAssessment(input: {
    readonly businessId: string;
    readonly windowFrom: string;
    readonly windowTo: string;
    readonly createSnapshot: boolean;
  }) {
    const values = z
      .object({
        businessId: businessIdSchema,
        windowFrom: timestampSchema,
        windowTo: timestampSchema,
        createSnapshot: z.boolean(),
      })
      .refine((value) => value.windowTo > value.windowFrom, {
        message: "The quality window end must be after its start.",
      })
      .parse(input);
    const scope = await businessScope(values.businessId);
    if (scope.role !== "owner" && scope.role !== "admin") {
      throw new MeasurementWorkflowError(
        "ACCESS_DENIED",
        "A business owner or admin must create governed quality evidence.",
      );
    }
    const assessmentId = z
      .string()
      .uuid()
      .parse(
        await resultData(
          client.rpc("create_measurement_quality_assessment", {
            p_business_id: scope.business.id,
            p_window_from: values.windowFrom,
            p_window_to: values.windowTo,
            p_policy_version: "measurement.m1.quality.v1",
          }),
        ),
      );
    let snapshotId: string | undefined;
    if (values.createSnapshot) {
      snapshotId = z
        .string()
        .uuid()
        .parse(
          await resultData(
            client.rpc("create_measurement_snapshot", {
              p_business_id: scope.business.id,
              p_window_from: values.windowFrom,
              p_window_to: values.windowTo,
              p_quality_assessment_id: assessmentId,
              p_effective_at: new Date().toISOString(),
            }),
          ),
        );
    }
    return { assessmentId, ...(snapshotId ? { snapshotId } : {}) };
  }

  async function approveDefinition(input: {
    readonly businessId: string;
    readonly definitionId: string;
    readonly kind: "EVENT" | "METRIC";
  }) {
    const values = z
      .object({
        businessId: businessIdSchema,
        definitionId: z.string().uuid(),
        kind: z.enum(["EVENT", "METRIC"]),
      })
      .parse(input);
    const scope = await businessScope(values.businessId);
    if (scope.role !== "owner" && scope.role !== "admin") {
      throw new MeasurementWorkflowError(
        "ACCESS_DENIED",
        "A business owner or admin must approve Measurement definitions.",
      );
    }
    const table =
      values.kind === "EVENT" ? "measurement_event_definitions" : "measurement_metric_definitions";
    const definitionResult = await client
      .from(table)
      .select("id")
      .eq("business_id", scope.business.id)
      .eq("id", values.definitionId)
      .maybeSingle();
    if (definitionResult.error) throw safeDatabaseError(definitionResult.error);
    if (!definitionResult.data) {
      throw new MeasurementWorkflowError(
        "DEFINITION_MISSING",
        "The definition is not available for this business.",
      );
    }
    const rpcName =
      values.kind === "EVENT"
        ? "approve_measurement_event_definition"
        : "approve_measurement_metric_definition";
    await resultData(client.rpc(rpcName, { p_definition_id: values.definitionId }));
  }

  return {
    approveDefinition,
    commitImport,
    createAndValidateImport,
    createQualityAssessment,
    loadImport,
    loadWorkspace,
  };
}

async function productionWorkflow() {
  await requireUser();
  const client = (await createSupabaseServerClient()) as unknown as MeasurementDatabaseClient;
  return createMeasurementWorkflow(client);
}

export async function loadMeasurementWorkspace(businessId: string, selectedImportId?: string) {
  return (await productionWorkflow()).loadWorkspace(businessId, selectedImportId);
}

export async function createAndValidateMeasurementImport(input: CreateMeasurementImportInput) {
  return (await productionWorkflow()).createAndValidateImport(input);
}

export async function commitMeasurementImport(businessId: string, importId: string) {
  return (await productionWorkflow()).commitImport(businessId, importId);
}

export async function createMeasurementQualityAssessment(input: {
  readonly businessId: string;
  readonly windowFrom: string;
  readonly windowTo: string;
  readonly createSnapshot: boolean;
}) {
  return (await productionWorkflow()).createQualityAssessment(input);
}

export async function approveMeasurementDefinition(input: {
  readonly businessId: string;
  readonly definitionId: string;
  readonly kind: "EVENT" | "METRIC";
}) {
  return (await productionWorkflow()).approveDefinition(input);
}
