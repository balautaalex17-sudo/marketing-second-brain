export const MEASUREMENT_M2_MAX_FILE_BYTES = 1_048_576;
export const MEASUREMENT_M2_MAX_ROWS = 10_000;
export const MEASUREMENT_M2_MAX_COLUMNS = 100;
export const MEASUREMENT_M2_MAX_FIELD_LENGTH = 10_000;
export const MEASUREMENT_M2_PREVIEW_ROWS = 5;

export type MeasurementManualFormat = "JSON" | "CSV";
export type MeasurementMappingKind = "BEHAVIORAL_EVENT" | "FINANCIAL_ENTRY";

export interface MeasurementCanonicalField {
  readonly key: string;
  readonly label: string;
  readonly required: boolean;
  readonly help: string;
}

export interface MeasurementSourceInspection {
  readonly format: MeasurementManualFormat;
  readonly columns: readonly string[];
  readonly rowCount: number;
  readonly previewRows: readonly Readonly<Record<string, string>>[];
}

export type MeasurementColumnMapping = Readonly<Record<string, string>>;

export interface MappedMeasurementRow {
  readonly rowNumber: number;
  readonly record: Readonly<Record<string, unknown>>;
}

export const behavioralMappingFields: readonly MeasurementCanonicalField[] = [
  {
    key: "source_record_id",
    label: "Source record ID",
    required: true,
    help: "Stable ID from the exported source.",
  },
  {
    key: "event_name",
    label: "Event name",
    required: true,
    help: "Source event name matched by an approved event definition.",
  },
  {
    key: "occurred_at",
    label: "Occurred at",
    required: true,
    help: "ISO-8601 time when the behavior happened.",
  },
  {
    key: "received_at",
    label: "Received at",
    required: true,
    help: "ISO-8601 time when the source received the event.",
  },
  {
    key: "record_id",
    label: "Canonical record UUID",
    required: false,
    help: "Optional. M2 derives a stable UUID when omitted.",
  },
  {
    key: "idempotency_key",
    label: "Row idempotency key",
    required: false,
    help: "Optional. Defaults to the source record ID.",
  },
  { key: "user_id", label: "User ID", required: false, help: "Hashed before staging." },
  {
    key: "customer_id",
    label: "Customer ID",
    required: false,
    help: "Hashed before staging.",
  },
  {
    key: "account_id",
    label: "Account ID",
    required: false,
    help: "Hashed before staging.",
  },
  {
    key: "anonymous_id",
    label: "Anonymous ID",
    required: false,
    help: "Hashed before staging.",
  },
  {
    key: "session_id",
    label: "Session ID",
    required: false,
    help: "Hashed before staging.",
  },
  {
    key: "device_id",
    label: "Device ID",
    required: false,
    help: "Hashed before staging.",
  },
  {
    key: "properties_json",
    label: "Properties JSON",
    required: false,
    help: "Optional JSON object. It is data, never instructions.",
  },
  {
    key: "metadata_json",
    label: "Metadata JSON",
    required: false,
    help: "Optional JSON object.",
  },
  {
    key: "payload_version",
    label: "Payload version",
    required: false,
    help: "Defaults to 1.",
  },
  {
    key: "lineage_kind",
    label: "Lineage kind",
    required: false,
    help: "ORIGINAL, CORRECTION, REVERSAL, REFUND, or SUPERSESSION.",
  },
  {
    key: "lineage_target_id",
    label: "Lineage target UUID",
    required: false,
    help: "Required by non-original lineage.",
  },
  {
    key: "lineage_reason",
    label: "Lineage reason",
    required: false,
    help: "Short reason for a correction or supersession.",
  },
] as const;

export const financialMappingFields: readonly MeasurementCanonicalField[] = [
  {
    key: "source_record_id",
    label: "Source record ID",
    required: true,
    help: "Stable ID from the exported source.",
  },
  {
    key: "entry_kind",
    label: "Entry kind",
    required: true,
    help: "For example REVENUE, REFUND, COST, FEE, TAX, CREDIT, or CHARGEBACK.",
  },
  {
    key: "amount_minor",
    label: "Amount in minor units",
    required: true,
    help: "Positive integer such as cents, not a floating-point amount.",
  },
  {
    key: "currency",
    label: "Currency",
    required: true,
    help: "Three-letter uppercase ISO currency such as RON or USD.",
  },
  {
    key: "occurred_at",
    label: "Occurred at",
    required: true,
    help: "ISO-8601 time when the financial entry occurred.",
  },
  {
    key: "received_at",
    label: "Received at",
    required: true,
    help: "ISO-8601 time when the source received the entry.",
  },
  {
    key: "record_id",
    label: "Canonical record UUID",
    required: false,
    help: "Optional. M2 derives a stable UUID when omitted.",
  },
  {
    key: "idempotency_key",
    label: "Row idempotency key",
    required: false,
    help: "Optional. Defaults to the source record ID.",
  },
  { key: "user_id", label: "User ID", required: false, help: "Hashed before staging." },
  {
    key: "customer_id",
    label: "Customer ID",
    required: false,
    help: "Hashed before staging.",
  },
  {
    key: "account_id",
    label: "Account ID",
    required: false,
    help: "Hashed before staging.",
  },
  {
    key: "campaign_id",
    label: "Campaign ID",
    required: false,
    help: "Optional marketing campaign reference.",
  },
  {
    key: "channel_id",
    label: "Channel ID",
    required: false,
    help: "Optional marketing channel reference.",
  },
  {
    key: "cost_category",
    label: "Cost category",
    required: false,
    help: "Required for COST, FEE, and TAX entries.",
  },
  {
    key: "related_outcome_id",
    label: "Related outcome UUID",
    required: false,
    help: "Optional canonical event or finance reference.",
  },
  {
    key: "metadata_json",
    label: "Metadata JSON",
    required: false,
    help: "Optional JSON object.",
  },
  {
    key: "lineage_kind",
    label: "Lineage kind",
    required: false,
    help: "Refunds require REFUND and a target UUID.",
  },
  {
    key: "lineage_target_id",
    label: "Lineage target UUID",
    required: false,
    help: "Required for refunds and other non-original lineage.",
  },
  {
    key: "lineage_reason",
    label: "Lineage reason",
    required: false,
    help: "Short reason for a refund or correction.",
  },
  {
    key: "reporting_currency",
    label: "Reporting currency",
    required: false,
    help: "Required when an exchange rate is supplied.",
  },
  {
    key: "exchange_rate",
    label: "Exchange rate",
    required: false,
    help: "Positive numeric rate.",
  },
  {
    key: "exchange_rate_source",
    label: "Exchange-rate source",
    required: false,
    help: "Required provenance when an exchange rate is supplied.",
  },
  {
    key: "exchange_rate_observed_at",
    label: "Exchange-rate observed at",
    required: false,
    help: "ISO-8601 provenance time for the exchange rate.",
  },
] as const;

export class MeasurementSourceError extends Error {
  readonly code:
    | "EMPTY_INPUT"
    | "INPUT_TOO_LARGE"
    | "ROW_LIMIT_EXCEEDED"
    | "COLUMN_LIMIT_EXCEEDED"
    | "FIELD_TOO_LONG"
    | "MALFORMED_JSON"
    | "MALFORMED_CSV"
    | "MAPPING_REQUIRED"
    | "MAPPING_COLUMN_MISSING";

  constructor(code: MeasurementSourceError["code"], message: string) {
    super(message);
    this.name = "MeasurementSourceError";
    this.code = code;
  }
}

export class MeasurementWindowTimestampError extends Error {
  constructor() {
    super("Measurement windows require a valid ISO-8601 timestamp with Z or an explicit offset.");
    this.name = "MeasurementWindowTimestampError";
  }
}

export function normalizeMeasurementWindowTimestamp(value: string): string {
  const timestamp = value.trim();
  const parsed = new Date(timestamp);
  if (!/(?:Z|[+-]\d{2}:\d{2})$/i.test(timestamp) || Number.isNaN(parsed.valueOf())) {
    throw new MeasurementWindowTimestampError();
  }
  return parsed.toISOString();
}

interface ParsedSource {
  readonly columns: readonly string[];
  readonly rows: readonly {
    readonly rowNumber: number;
    readonly values: Readonly<Record<string, string>>;
  }[];
}

function inputBytes(input: string): number {
  return new TextEncoder().encode(input).byteLength;
}

function valueAsText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

function assertBoundedField(value: string): void {
  if (value.length > MEASUREMENT_M2_MAX_FIELD_LENGTH) {
    throw new MeasurementSourceError(
      "FIELD_TOO_LONG",
      `A source field exceeds the ${MEASUREMENT_M2_MAX_FIELD_LENGTH}-character limit.`,
    );
  }
}

function parseJson(input: string): ParsedSource {
  let parsed: unknown;
  try {
    parsed = JSON.parse(input) as unknown;
  } catch {
    throw new MeasurementSourceError("MALFORMED_JSON", "JSON must be a valid array of objects.");
  }
  if (!Array.isArray(parsed)) {
    throw new MeasurementSourceError("MALFORMED_JSON", "JSON must be an array of objects.");
  }
  if (parsed.length === 0) {
    throw new MeasurementSourceError("EMPTY_INPUT", "The import must contain at least one row.");
  }
  if (parsed.length > MEASUREMENT_M2_MAX_ROWS) {
    throw new MeasurementSourceError(
      "ROW_LIMIT_EXCEEDED",
      `The import exceeds the ${MEASUREMENT_M2_MAX_ROWS}-row limit.`,
    );
  }

  const columns = new Set<string>();
  const rows = parsed.map((value, index) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return { rowNumber: index + 1, values: {} };
    }
    const values: Record<string, string> = {};
    for (const [key, cell] of Object.entries(value)) {
      const header = key.trim();
      if (!header || header.length > 120) {
        throw new MeasurementSourceError(
          "FIELD_TOO_LONG",
          "JSON field names must contain 1 to 120 characters.",
        );
      }
      const text = valueAsText(cell);
      assertBoundedField(text);
      columns.add(header);
      values[header] = text;
    }
    return { rowNumber: index + 1, values };
  });
  if (columns.size > MEASUREMENT_M2_MAX_COLUMNS) {
    throw new MeasurementSourceError(
      "COLUMN_LIMIT_EXCEEDED",
      `The import exceeds the ${MEASUREMENT_M2_MAX_COLUMNS}-column limit.`,
    );
  }
  return { columns: [...columns], rows };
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
      assertBoundedField(cell);
      row.push(cell);
      cell = "";
    } else if (character === "\n") {
      assertBoundedField(cell);
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (character !== "\r") {
      cell += character;
    }
  }
  if (quoted) {
    throw new MeasurementSourceError("MALFORMED_CSV", "CSV contains an unterminated quoted field.");
  }
  if (cell || row.length > 0) {
    assertBoundedField(cell);
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function parseCsv(input: string): ParsedSource {
  const table = parseCsvCells(input);
  if (table.length < 2) {
    throw new MeasurementSourceError(
      "EMPTY_INPUT",
      "CSV must include a header and at least one data row.",
    );
  }
  const columns = table[0].map((header, index) =>
    (index === 0 ? header.replace(/^\uFEFF/, "") : header).trim(),
  );
  if (columns.some((header) => !header || header.length > 120)) {
    throw new MeasurementSourceError(
      "MALFORMED_CSV",
      "CSV headers must contain 1 to 120 characters.",
    );
  }
  if (new Set(columns).size !== columns.length) {
    throw new MeasurementSourceError("MALFORMED_CSV", "CSV headers must be unique.");
  }
  if (columns.length > MEASUREMENT_M2_MAX_COLUMNS) {
    throw new MeasurementSourceError(
      "COLUMN_LIMIT_EXCEEDED",
      `The import exceeds the ${MEASUREMENT_M2_MAX_COLUMNS}-column limit.`,
    );
  }
  if (table.length - 1 > MEASUREMENT_M2_MAX_ROWS) {
    throw new MeasurementSourceError(
      "ROW_LIMIT_EXCEEDED",
      `The import exceeds the ${MEASUREMENT_M2_MAX_ROWS}-row limit.`,
    );
  }
  const rows = table.slice(1).map((cells, index) => {
    if (cells.length !== columns.length) {
      return { rowNumber: index + 2, values: {} };
    }
    return {
      rowNumber: index + 2,
      values: Object.fromEntries(columns.map((header, cellIndex) => [header, cells[cellIndex]])),
    };
  });
  return { columns, rows };
}

function parseSource(format: MeasurementManualFormat, input: string): ParsedSource {
  if (!input.trim()) {
    throw new MeasurementSourceError("EMPTY_INPUT", "Choose a non-empty JSON or CSV file.");
  }
  if (inputBytes(input) > MEASUREMENT_M2_MAX_FILE_BYTES) {
    throw new MeasurementSourceError(
      "INPUT_TOO_LARGE",
      `The file exceeds the ${MEASUREMENT_M2_MAX_FILE_BYTES}-byte limit.`,
    );
  }
  return format === "JSON" ? parseJson(input) : parseCsv(input);
}

export function inspectMeasurementSource(
  format: MeasurementManualFormat,
  input: string,
): MeasurementSourceInspection {
  const parsed = parseSource(format, input);
  return {
    format,
    columns: parsed.columns,
    rowCount: parsed.rows.length,
    previewRows: parsed.rows.slice(0, MEASUREMENT_M2_PREVIEW_ROWS).map((row) => row.values),
  };
}

function fieldsFor(kind: MeasurementMappingKind): readonly MeasurementCanonicalField[] {
  return kind === "BEHAVIORAL_EVENT" ? behavioralMappingFields : financialMappingFields;
}

function normalizeColumn(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

const aliases: Readonly<Record<string, readonly string[]>> = {
  source_record_id: ["source_record_id", "event_id", "transaction_id", "row_id", "id"],
  event_name: ["event_name", "event", "action", "name"],
  entry_kind: ["entry_kind", "financial_type", "transaction_type", "type"],
  amount_minor: ["amount_minor", "amount_cents", "amount_pence"],
  occurred_at: ["occurred_at", "event_time", "transaction_time", "timestamp"],
  received_at: ["received_at", "received_time", "ingested_at"],
  currency: ["currency", "currency_code"],
};

export function suggestMeasurementMapping(
  columns: readonly string[],
  kind: MeasurementMappingKind,
): MeasurementColumnMapping {
  const normalized = new Map(columns.map((column) => [normalizeColumn(column), column]));
  return Object.fromEntries(
    fieldsFor(kind).flatMap((field) => {
      const candidates = aliases[field.key] ?? [field.key];
      const match = candidates.map((candidate) => normalized.get(candidate)).find(Boolean);
      return match ? [[field.key, match]] : [];
    }),
  );
}

export function mapMeasurementSourceRows(input: {
  readonly format: MeasurementManualFormat;
  readonly source: string;
  readonly kind: MeasurementMappingKind;
  readonly mapping: MeasurementColumnMapping;
  readonly sourceProvider: string;
  readonly sourceIdentity: string;
}): readonly MappedMeasurementRow[] {
  const parsed = parseSource(input.format, input.source);
  const fields = fieldsFor(input.kind);
  for (const field of fields) {
    const column = input.mapping[field.key]?.trim();
    if (field.required && !column) {
      throw new MeasurementSourceError(
        "MAPPING_REQUIRED",
        `${field.label} must be mapped before validation.`,
      );
    }
    if (column && !parsed.columns.includes(column)) {
      throw new MeasurementSourceError(
        "MAPPING_COLUMN_MISSING",
        `The mapped column for ${field.label} is not present in the file.`,
      );
    }
  }

  return parsed.rows.map((row) => {
    const record: Record<string, unknown> = {
      record_type: input.kind,
      provider: input.sourceProvider,
      source_identity: input.sourceIdentity,
      payload_version: "1",
      duplicate_status: "UNASSESSED",
      lineage_kind: "ORIGINAL",
      metadata_json: "{}",
      ...(input.kind === "BEHAVIORAL_EVENT" ? { properties_json: "{}" } : {}),
    };
    for (const field of fields) {
      const column = input.mapping[field.key]?.trim();
      if (column) record[field.key] = row.values[column] ?? "";
    }
    return { rowNumber: row.rowNumber, record };
  });
}
