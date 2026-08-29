import "server-only";

import { createHash } from "node:crypto";

import { z } from "zod";

import {
  measurementSchemaVersion,
  type CanonicalBehavioralEvent,
  type CanonicalFinancialEntry,
} from "./contracts";
import { manualCsvAdapter, manualJsonAdapter } from "./manual-adapter";
import { canonicalJson } from "./snapshot";

/**
 * M1 only prepares rows for the persistence boundary. It does not write to
 * PostgreSQL, and it deliberately keeps M0's provider-neutral schemas intact.
 */

export const DEFAULT_MEASUREMENT_IMPORT_MAX_BYTES = 1_048_576;
export const DEFAULT_MEASUREMENT_IMPORT_MAX_ROWS = 10_000;
export const MEASUREMENT_IDENTITY_HASH_VERSION = "measurement.identity.sha256.v1";

const uuidSchema = z.uuid();
const stableStringSchema = z.string().trim().min(1).max(200);

export type MeasurementImportFormat = "JSON" | "CSV";

export interface ApprovedEventDefinitionBinding {
  /** The business-scoped, owner-approved event-definition UUID. */
  readonly definitionId: string;
  /** The immutable version of the approved definition. */
  readonly version: number;
  /** Optional canonical name supplied by the trusted definition resolver. */
  readonly canonicalEventName?: string;
  /** If present, this must be APPROVED. The resolver itself remains trusted. */
  readonly status?: "APPROVED";
}

export type EventDefinitionResolver = (
  event: CanonicalBehavioralEvent,
) => ApprovedEventDefinitionBinding | undefined;

export interface MeasurementImportPreparationInput {
  /** These values are trusted service arguments, not values read from input rows. */
  readonly tenantId: string;
  readonly businessId: string;
  readonly format: MeasurementImportFormat | "json" | "csv" | "MANUAL_JSON" | "MANUAL_CSV";
  readonly input: string | readonly unknown[];
  readonly maxInputBytes?: number;
  readonly maxRows?: number;
  /** Prefer the resolver when both a resolver and a map are supplied. */
  readonly eventDefinitionResolver?: EventDefinitionResolver;
  readonly resolveEventDefinition?: EventDefinitionResolver;
  readonly eventDefinitionMap?: Readonly<Record<string, ApprovedEventDefinitionBinding>>;
}

export type MeasurementStagingRecordStatus = "ACCEPTED" | "REJECTED";

export interface MeasurementStagingRecord {
  readonly schemaVersion: typeof measurementSchemaVersion;
  readonly rowNumber: number;
  readonly rowHash: string;
  readonly inputHash: string;
  readonly tenantId: string;
  readonly businessId: string;
  readonly status: MeasurementStagingRecordStatus;
  readonly recordType?: "BEHAVIORAL_EVENT" | "FINANCIAL_ENTRY";
  readonly record?: CanonicalBehavioralEvent | CanonicalFinancialEntry;
  readonly eventDefinitionId?: string;
  readonly eventDefinitionVersion?: number;
  readonly canonicalEventName?: string;
  readonly errorCode?: string;
  readonly errorMessage?: string;
}

export interface MeasurementImportPreparation {
  readonly schemaVersion: typeof measurementSchemaVersion;
  readonly provider: "MANUAL_JSON" | "MANUAL_CSV";
  readonly format: MeasurementImportFormat;
  readonly tenantId: string;
  readonly businessId: string;
  readonly inputHash: string;
  readonly inputBytes: number;
  /** Number of data rows. CSV headers are not counted. */
  readonly rowCount: number;
  readonly stagingRecords: readonly MeasurementStagingRecord[];
  readonly acceptedRows: readonly MeasurementStagingRecord[];
  readonly rejectedRows: readonly MeasurementStagingRecord[];
  readonly acceptedRecords: readonly (CanonicalBehavioralEvent | CanonicalFinancialEntry)[];
  /** Convenience alias for callers that treat all staging rows as records. */
  readonly records: readonly MeasurementStagingRecord[];
}

export class MeasurementImportBoundsError extends Error {
  readonly code: "INPUT_TOO_LARGE" | "ROW_LIMIT_EXCEEDED";

  constructor(code: "INPUT_TOO_LARGE" | "ROW_LIMIT_EXCEEDED", message: string) {
    super(message);
    this.name = "MeasurementImportBoundsError";
    this.code = code;
  }
}

export class MeasurementImportInputError extends Error {
  readonly code: "INPUT_FORMAT_INVALID" | "SCOPE_INVALID" | "LIMIT_INVALID";

  constructor(code: "INPUT_FORMAT_INVALID" | "SCOPE_INVALID" | "LIMIT_INVALID", message: string) {
    super(message);
    this.name = "MeasurementImportInputError";
    this.code = code;
  }
}

function sha256Text(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function safeCanonicalText(value: unknown): string {
  try {
    return canonicalJson(value);
  } catch {
    // This branch is only for malformed in-memory input (for example, a
    // cyclic object). The adapter will reject that row; it must not prevent a
    // deterministic input hash or cause raw input to be retained.
    return String(value);
  }
}

export function hashMeasurementInput(input: string | readonly unknown[]): string {
  return sha256Text(typeof input === "string" ? input : safeCanonicalText(input));
}

/** Hashes an identity with its kind to prevent cross-kind collisions. */
export function hashMeasurementIdentity(kind: string, value: string): string {
  const normalizedKind = kind.trim().toUpperCase();
  const normalizedValue = value.trim();
  return sha256Text(`${MEASUREMENT_IDENTITY_HASH_VERSION}|${normalizedKind}|${normalizedValue}`);
}

function normalizeFormat(
  value: MeasurementImportPreparationInput["format"],
): MeasurementImportFormat {
  const normalized = String(value).trim().toUpperCase();
  if (normalized === "JSON" || normalized === "MANUAL_JSON") return "JSON";
  if (normalized === "CSV" || normalized === "MANUAL_CSV") return "CSV";
  throw new MeasurementImportInputError(
    "INPUT_FORMAT_INVALID",
    "Manual measurement format must be JSON or CSV.",
  );
}

function validatePositiveLimit(value: number | undefined, fallback: number, label: string): number {
  if (value === undefined) return fallback;
  if (!Number.isInteger(value) || value < 1) {
    throw new MeasurementImportInputError("LIMIT_INVALID", `${label} must be a positive integer.`);
  }
  return value;
}

function validateScope(input: MeasurementImportPreparationInput): void {
  try {
    uuidSchema.parse(input.tenantId);
    uuidSchema.parse(input.businessId);
  } catch {
    throw new MeasurementImportInputError(
      "SCOPE_INVALID",
      "Trusted tenantId and businessId must be UUIDs.",
    );
  }
}

function inputText(input: string | readonly unknown[]): string {
  return typeof input === "string" ? input : safeCanonicalText(input);
}

function inputByteLength(input: string | readonly unknown[]): number {
  return Buffer.byteLength(inputText(input), "utf8");
}

function optionalRecord(value: unknown): Readonly<Record<string, unknown>> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  return value as Readonly<Record<string, unknown>>;
}

function withTrustedScope(value: unknown, tenantId: string, businessId: string): unknown {
  const record = optionalRecord(value);
  if (!record) return value;
  // Caller-provided tenant/business values are intentionally overwritten. The
  // service arguments are the only scope authority in this preparation step.
  return { ...record, tenant_id: tenantId, business_id: businessId };
}

function parseCsvCells(input: string): readonly (readonly string[])[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (quoted) {
      if (character === '"' && input[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        cell += character;
      }
      continue;
    }

    if (character === '"') quoted = true;
    else if (character === ",") {
      row.push(cell);
      cell = "";
    } else if (character === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (character !== "\r") {
      cell += character;
    }
  }

  if (quoted) throw new Error("CSV contains an unterminated quoted field.");
  if (cell || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function csvCell(value: string): string {
  return `"${value.replaceAll('"', '""')}"`;
}

function serializeCsv(rows: readonly (readonly string[])[]): string {
  return rows.map((row) => row.map(csvCell).join(",")).join("\n");
}

function scopedCsvInput(input: string, tenantId: string, businessId: string): string {
  const table = parseCsvCells(input);
  if (table.length === 0) return input;

  const originalHeaders = table[0].map((header, index) =>
    (index === 0 ? header.replace(/^\uFEFF/, "") : header).trim(),
  );
  const headers = [...originalHeaders];
  const tenantIndex = headers.indexOf("tenant_id");
  const businessIndex = headers.indexOf("business_id");
  if (tenantIndex < 0) headers.push("tenant_id");
  if (businessIndex < 0) headers.push("business_id");

  const dataRows = table.slice(1).map((cells) => {
    const next = [...cells];
    if (tenantIndex >= 0 && tenantIndex < next.length) next[tenantIndex] = tenantId;
    if (businessIndex >= 0 && businessIndex < next.length) next[businessIndex] = businessId;
    if (tenantIndex < 0) next.push(tenantId);
    if (businessIndex < 0) next.push(businessId);
    return next;
  });
  return serializeCsv([headers, ...dataRows]);
}

function countJsonRows(input: string | readonly unknown[]): number {
  if (typeof input !== "string") return Array.isArray(input) ? input.length : 0;
  try {
    const parsed = JSON.parse(input) as unknown;
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

function countCsvRows(input: string): number {
  try {
    return Math.max(0, parseCsvCells(input).length - 1);
  } catch {
    // A malformed CSV is still bounded by physical lines before the adapter
    // returns its row-0 parse rejection.
    return input.length === 0 ? 0 : input.split("\n").length;
  }
}

interface AdaptedImportRow {
  readonly rowNumber: number;
  readonly rawForHash: unknown;
  readonly record?: CanonicalBehavioralEvent | CanonicalFinancialEntry;
  readonly issues?: readonly string[];
}

function normalizeAcceptedRecord(
  record: CanonicalBehavioralEvent | CanonicalFinancialEntry,
  tenantId: string,
  businessId: string,
): CanonicalBehavioralEvent | CanonicalFinancialEntry {
  if (record.recordType !== "BEHAVIORAL_EVENT") {
    return { ...record, tenantId, businessId };
  }

  return {
    ...record,
    tenantId,
    businessId,
    identifiers: record.identifiers.map((identifier) => ({
      ...identifier,
      value: hashMeasurementIdentity(identifier.kind, identifier.value),
    })),
  };
}

function adapterIssues(result: {
  readonly rejected: readonly { readonly issues: readonly string[] }[];
}): readonly string[] {
  return result.rejected[0]?.issues ?? ["Manual row did not produce a canonical record."];
}

function adaptJsonRows(
  input: string | readonly unknown[],
  tenantId: string,
  businessId: string,
): readonly AdaptedImportRow[] {
  let parsed: unknown;
  try {
    parsed = typeof input === "string" ? (JSON.parse(input) as unknown) : input;
  } catch {
    const result = manualJsonAdapter.adapt(input);
    return result.rejected.map((rejection) => ({
      rowNumber: rejection.rowNumber,
      rawForHash: {},
      issues: rejection.issues,
    }));
  }

  if (!Array.isArray(parsed)) {
    const result = manualJsonAdapter.adapt(input);
    return result.rejected.map((rejection) => ({
      rowNumber: rejection.rowNumber,
      rawForHash: {},
      issues: rejection.issues,
    }));
  }

  return parsed.map((value, index) => {
    const scoped = withTrustedScope(value, tenantId, businessId);
    const result = manualJsonAdapter.adapt([scoped]);
    const record = result.events[0] ?? result.financialEntries[0];
    return {
      rowNumber: index + 1,
      rawForHash: value,
      ...(record
        ? { record: normalizeAcceptedRecord(record, tenantId, businessId) }
        : { issues: adapterIssues(result) }),
    };
  });
}

function adaptCsvRows(
  input: string,
  tenantId: string,
  businessId: string,
): readonly AdaptedImportRow[] {
  let table: readonly (readonly string[])[];
  try {
    table = parseCsvCells(input);
  } catch {
    const result = manualCsvAdapter.adapt(input);
    return result.rejected.map((rejection) => ({
      rowNumber: rejection.rowNumber,
      rawForHash: {},
      issues: rejection.issues,
    }));
  }

  const scopedInput = scopedCsvInput(input, tenantId, businessId);
  const wholeResult = manualCsvAdapter.adapt(scopedInput);
  // Header and parser failures apply to the whole input and are represented by
  // the adapter as row 0. Keep that row-isolated error instead of trying to
  // reinterpret it one data row at a time.
  if (wholeResult.rejected.some((rejection) => rejection.rowNumber === 0)) {
    return wholeResult.rejected.map((rejection) => ({
      rowNumber: rejection.rowNumber,
      rawForHash: {},
      issues: rejection.issues,
    }));
  }

  if (table.length === 0) return [];
  const headers = table[0];
  const dataRows = table.slice(1);
  const normalizedHeaders = headers.map((header, headerIndex) =>
    (headerIndex === 0 ? header.replace(/^\uFEFF/, "") : header).trim(),
  );
  const scopedHeaders = [...normalizedHeaders];
  const tenantIndex = normalizedHeaders.indexOf("tenant_id");
  const businessIndex = normalizedHeaders.indexOf("business_id");
  if (tenantIndex < 0) scopedHeaders.push("tenant_id");
  if (businessIndex < 0) scopedHeaders.push("business_id");

  return dataRows.map((cells, index) => {
    const scopedCells = [...cells];
    if (tenantIndex >= 0 && tenantIndex < scopedCells.length) scopedCells[tenantIndex] = tenantId;
    if (businessIndex >= 0 && businessIndex < scopedCells.length)
      scopedCells[businessIndex] = businessId;
    if (tenantIndex < 0) scopedCells.push(tenantId);
    if (businessIndex < 0) scopedCells.push(businessId);

    const singleRowInput = serializeCsv([scopedHeaders, scopedCells]);
    const result = manualCsvAdapter.adapt(singleRowInput);
    const record = result.events[0] ?? result.financialEntries[0];
    return {
      rowNumber: index + 2,
      rawForHash: { headers: normalizedHeaders, cells: [...cells] },
      ...(record
        ? { record: normalizeAcceptedRecord(record, tenantId, businessId) }
        : { issues: adapterIssues(result) }),
    };
  });
}

function normalizeBinding(
  candidate: ApprovedEventDefinitionBinding | undefined,
  event: CanonicalBehavioralEvent,
): ApprovedEventDefinitionBinding | undefined {
  if (!candidate) return undefined;
  const parsed = z
    .object({
      definitionId: z.uuid(),
      version: z.number().int().positive(),
      canonicalEventName: stableStringSchema.optional(),
      status: z.literal("APPROVED").optional(),
    })
    .parse(candidate);
  return {
    ...parsed,
    canonicalEventName: parsed.canonicalEventName ?? event.eventName,
  };
}

function resolveBinding(
  event: CanonicalBehavioralEvent,
  input: MeasurementImportPreparationInput,
): ApprovedEventDefinitionBinding | undefined {
  const resolver = input.eventDefinitionResolver ?? input.resolveEventDefinition;
  const candidate = resolver ? resolver(event) : input.eventDefinitionMap?.[event.eventName];
  return normalizeBinding(candidate, event);
}

function truncate(value: string, maxLength = 500): string {
  return value.length <= maxLength ? value : `${value.slice(0, maxLength - 1)}…`;
}

function makeRejectedStagingRecord(
  row: AdaptedImportRow,
  inputHash: string,
  tenantId: string,
  businessId: string,
  code = row.rowNumber === 0 ? "MANUAL_INPUT_INVALID" : "M0_SCHEMA_INVALID",
  message = (row.issues ?? ["Manual row validation failed."]).join(" "),
): MeasurementStagingRecord {
  return {
    schemaVersion: measurementSchemaVersion,
    rowNumber: row.rowNumber,
    rowHash: sha256Text(
      safeCanonicalText({
        row: row.rawForHash,
        rowNumber: row.rowNumber,
        code,
        message,
      }),
    ),
    inputHash,
    tenantId,
    businessId,
    status: "REJECTED",
    errorCode: code,
    errorMessage: truncate(message),
  };
}

function makeAcceptedStagingRecord(
  row: AdaptedImportRow,
  inputHash: string,
  tenantId: string,
  businessId: string,
  binding?: ApprovedEventDefinitionBinding,
): MeasurementStagingRecord {
  if (!row.record) throw new Error("Cannot stage an empty accepted row.");
  const hashValue = {
    record: row.record,
    ...(binding
      ? {
          eventDefinition: {
            definitionId: binding.definitionId,
            version: binding.version,
            canonicalEventName: binding.canonicalEventName,
          },
        }
      : {}),
  };
  return {
    schemaVersion: measurementSchemaVersion,
    rowNumber: row.rowNumber,
    rowHash: sha256Text(safeCanonicalText(hashValue)),
    inputHash,
    tenantId,
    businessId,
    status: "ACCEPTED",
    recordType: row.record.recordType,
    record: row.record,
    ...(binding
      ? {
          eventDefinitionId: binding.definitionId,
          eventDefinitionVersion: binding.version,
          canonicalEventName: binding.canonicalEventName,
        }
      : {}),
  };
}

/**
 * Parse and normalize one manual import without writing any persistence row.
 * The returned envelope is safe to hand to a staging RPC: rejected rows carry
 * only hashes and bounded error text, while every accepted row is scoped to the
 * trusted service arguments and has hashed subject identifiers.
 */
export function prepareMeasurementManualImport(
  input: MeasurementImportPreparationInput,
): MeasurementImportPreparation {
  validateScope(input);
  const format = normalizeFormat(input.format);
  const maxInputBytes = validatePositiveLimit(
    input.maxInputBytes,
    DEFAULT_MEASUREMENT_IMPORT_MAX_BYTES,
    "maxInputBytes",
  );
  const maxRows = validatePositiveLimit(
    input.maxRows,
    DEFAULT_MEASUREMENT_IMPORT_MAX_ROWS,
    "maxRows",
  );

  if (format === "CSV" && typeof input.input !== "string") {
    throw new MeasurementImportInputError(
      "INPUT_FORMAT_INVALID",
      "CSV manual imports require a string input.",
    );
  }

  const inputBytes = inputByteLength(input.input);
  if (inputBytes > maxInputBytes) {
    throw new MeasurementImportBoundsError(
      "INPUT_TOO_LARGE",
      `Manual measurement input exceeds the ${maxInputBytes}-byte limit.`,
    );
  }

  const rowCount =
    format === "JSON" ? countJsonRows(input.input) : countCsvRows(input.input as string);
  if (rowCount > maxRows) {
    throw new MeasurementImportBoundsError(
      "ROW_LIMIT_EXCEEDED",
      `Manual measurement input exceeds the ${maxRows}-row limit.`,
    );
  }

  const inputHash = hashMeasurementInput(input.input);
  const adaptedRows =
    format === "JSON"
      ? adaptJsonRows(input.input, input.tenantId, input.businessId)
      : adaptCsvRows(input.input as string, input.tenantId, input.businessId);

  const stagingRecords: MeasurementStagingRecord[] = [];
  for (const row of adaptedRows) {
    if (!row.record) {
      stagingRecords.push(
        makeRejectedStagingRecord(row, inputHash, input.tenantId, input.businessId),
      );
      continue;
    }

    let binding: ApprovedEventDefinitionBinding | undefined;
    if (row.record.recordType === "BEHAVIORAL_EVENT") {
      try {
        binding = resolveBinding(row.record, input);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Event definition binding failed.";
        stagingRecords.push(
          makeRejectedStagingRecord(
            { ...row, issues: [message], record: undefined },
            inputHash,
            input.tenantId,
            input.businessId,
            "EVENT_DEFINITION_INVALID",
            message,
          ),
        );
        continue;
      }
    }

    stagingRecords.push(
      makeAcceptedStagingRecord(row, inputHash, input.tenantId, input.businessId, binding),
    );
  }

  stagingRecords.sort((left, right) => left.rowNumber - right.rowNumber);
  const acceptedRows = stagingRecords.filter((row) => row.status === "ACCEPTED");
  const rejectedRows = stagingRecords.filter((row) => row.status === "REJECTED");
  return {
    schemaVersion: measurementSchemaVersion,
    provider: format === "JSON" ? "MANUAL_JSON" : "MANUAL_CSV",
    format,
    tenantId: input.tenantId,
    businessId: input.businessId,
    inputHash,
    inputBytes,
    rowCount,
    stagingRecords,
    acceptedRows,
    rejectedRows,
    acceptedRecords: acceptedRows.flatMap((row) => (row.record ? [row.record] : [])),
    records: stagingRecords,
  };
}

// Short aliases make the preparation primitive easy to discover without
// creating a second implementation or changing the M0 adapter interface.
export const prepareManualMeasurementImport = prepareMeasurementManualImport;
export const prepareMeasurementImport = prepareMeasurementManualImport;
