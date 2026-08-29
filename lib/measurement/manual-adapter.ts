import {
  canonicalBehavioralEventSchema,
  canonicalFinancialEntrySchema,
  measurementSchemaVersion,
  type AdapterRejection,
  type AdapterResult,
  type CanonicalBehavioralEvent,
  type CanonicalFinancialEntry,
  type IdentityKind,
  type MeasurementAdapter,
} from "./contracts";

type ManualRow = Readonly<Record<string, unknown>>;
interface NumberedManualRow {
  readonly row: ManualRow;
  readonly rowNumber: number;
}

const identifierColumns: readonly [column: string, kind: IdentityKind][] = [
  ["anonymous_id", "ANONYMOUS"],
  ["device_id", "DEVICE"],
  ["session_id", "SESSION"],
  ["user_id", "USER"],
  ["customer_id", "CUSTOMER"],
  ["account_id", "ACCOUNT"],
];

function optionalString(value: unknown): string | undefined {
  if (typeof value !== "string" && typeof value !== "number") return undefined;
  const normalized = String(value).trim();
  return normalized || undefined;
}

function requiredString(row: ManualRow, key: string): string {
  return optionalString(row[key]) ?? "";
}

function optionalNumber(value: unknown): number | undefined {
  if (typeof value === "number") return value;
  const normalized = optionalString(value);
  if (!normalized) return undefined;
  return Number(normalized);
}

function jsonObject(value: unknown): Readonly<Record<string, unknown>> {
  if (value === undefined || value === null || value === "") return {};
  const parsed = typeof value === "string" ? (JSON.parse(value) as unknown) : value;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("JSON metadata and properties must be objects.");
  }
  return parsed as Readonly<Record<string, unknown>>;
}

function identifiers(row: ManualRow) {
  return identifierColumns.flatMap(([column, kind]) => {
    const value = optionalString(row[column]);
    return value ? [{ kind, value }] : [];
  });
}

function commonRecord(row: ManualRow) {
  const lineageKind = optionalString(row.lineage_kind) ?? "ORIGINAL";
  return {
    schemaVersion: measurementSchemaVersion,
    recordId: requiredString(row, "record_id"),
    tenantId: requiredString(row, "tenant_id"),
    businessId: requiredString(row, "business_id"),
    source: {
      provider: requiredString(row, "provider"),
      sourceIdentity: requiredString(row, "source_identity"),
      sourceRecordId: requiredString(row, "source_record_id"),
      payloadVersion: optionalString(row.payload_version) ?? "1",
    },
    idempotencyKey: requiredString(row, "idempotency_key"),
    occurredAt: requiredString(row, "occurred_at"),
    receivedAt: requiredString(row, "received_at"),
    duplicateStatus: optionalString(row.duplicate_status) ?? "UNASSESSED",
    lineage: {
      kind: lineageKind,
      targetRecordId: optionalString(row.lineage_target_id),
      reason: optionalString(row.lineage_reason),
    },
    metadata: jsonObject(row.metadata_json),
  };
}

function adaptRow(row: ManualRow): CanonicalBehavioralEvent | CanonicalFinancialEntry {
  const recordType = requiredString(row, "record_type").toUpperCase();
  const common = commonRecord(row);

  if (recordType === "BEHAVIORAL_EVENT") {
    return canonicalBehavioralEventSchema.parse({
      ...common,
      recordType,
      eventName: requiredString(row, "event_name"),
      identifiers: identifiers(row),
      properties: jsonObject(row.properties_json),
    });
  }

  if (recordType === "FINANCIAL_ENTRY") {
    const exchangeRateValue = optionalNumber(row.exchange_rate);
    return canonicalFinancialEntrySchema.parse({
      ...common,
      recordType,
      entryKind: requiredString(row, "entry_kind").toUpperCase(),
      amountMinor: optionalNumber(row.amount_minor),
      currency: requiredString(row, "currency").toUpperCase(),
      identifiers: identifiers(row),
      campaignId: optionalString(row.campaign_id),
      channelId: optionalString(row.channel_id),
      costCategory: optionalString(row.cost_category),
      relatedOutcomeId: optionalString(row.related_outcome_id),
      exchangeRate:
        exchangeRateValue === undefined
          ? undefined
          : {
              reportingCurrency: requiredString(row, "reporting_currency").toUpperCase(),
              rate: exchangeRateValue,
              source: requiredString(row, "exchange_rate_source"),
              observedAt: requiredString(row, "exchange_rate_observed_at"),
            },
    });
  }

  throw new Error("record_type must be BEHAVIORAL_EVENT or FINANCIAL_ENTRY.");
}

function issueMessages(error: unknown): readonly string[] {
  if (error && typeof error === "object" && "issues" in error) {
    const issues = (
      error as { issues?: readonly { path?: readonly PropertyKey[]; message: string }[] }
    ).issues;
    if (issues) {
      return issues.map((issue) => {
        const path = issue.path?.length ? `${issue.path.join(".")}: ` : "";
        return `${path}${issue.message}`;
      });
    }
  }
  return [error instanceof Error ? error.message : "Unknown manual-adapter error."];
}

function adaptRows(rows: readonly NumberedManualRow[]): AdapterResult {
  const events: CanonicalBehavioralEvent[] = [];
  const financialEntries: CanonicalFinancialEntry[] = [];
  const rejected: AdapterRejection[] = [];

  rows.forEach(({ row, rowNumber }) => {
    try {
      const record = adaptRow(row);
      if (record.recordType === "BEHAVIORAL_EVENT") events.push(record);
      else financialEntries.push(record);
    } catch (error) {
      rejected.push({ rowNumber, issues: issueMessages(error), raw: row });
    }
  });

  return { events, financialEntries, rejected };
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

function parseCsvRows(input: string): {
  readonly rows: readonly NumberedManualRow[];
  readonly rejected: readonly AdapterRejection[];
} {
  const table = parseCsvCells(input);
  if (table.length === 0) return { rows: [], rejected: [] };

  const headers = table[0].map((header, index) =>
    (index === 0 ? header.replace(/^\uFEFF/, "") : header).trim(),
  );
  if (headers.some((header) => !header)) throw new Error("CSV headers cannot be empty.");
  if (new Set(headers).size !== headers.length) throw new Error("CSV headers must be unique.");

  const rows: NumberedManualRow[] = [];
  const rejected: AdapterRejection[] = [];
  table.slice(1).forEach((cells, index) => {
    const rowNumber = index + 2;
    if (cells.length !== headers.length) {
      rejected.push({
        rowNumber,
        issues: [`Expected ${headers.length} columns but received ${cells.length}.`],
        raw: {},
      });
      return;
    }
    rows.push({
      row: Object.fromEntries(headers.map((header, cellIndex) => [header, cells[cellIndex]])),
      rowNumber,
    });
  });
  return { rows, rejected };
}

export const manualJsonAdapter: MeasurementAdapter<string | readonly unknown[]> = {
  provider: "MANUAL_JSON",
  adapt(input) {
    try {
      const parsed = typeof input === "string" ? (JSON.parse(input) as unknown) : input;
      if (!Array.isArray(parsed)) {
        throw new Error("Manual JSON input must be an array of records.");
      }
      const rows: NumberedManualRow[] = [];
      const rejected: AdapterRejection[] = [];
      parsed.forEach((value, index) => {
        if (!value || typeof value !== "object" || Array.isArray(value)) {
          rejected.push({
            rowNumber: index + 1,
            issues: ["Every manual JSON row must be an object."],
            raw: {},
          });
        } else {
          rows.push({ row: value as ManualRow, rowNumber: index + 1 });
        }
      });
      const result = adaptRows(rows);
      return { ...result, rejected: [...rejected, ...result.rejected] };
    } catch (error) {
      return {
        events: [],
        financialEntries: [],
        rejected: [{ rowNumber: 0, issues: issueMessages(error), raw: {} }],
      };
    }
  },
};

export const manualCsvAdapter: MeasurementAdapter<string> = {
  provider: "MANUAL_CSV",
  adapt(input) {
    try {
      const parsed = parseCsvRows(input);
      const result = adaptRows(parsed.rows);
      return { ...result, rejected: [...parsed.rejected, ...result.rejected] };
    } catch (error) {
      return {
        events: [],
        financialEntries: [],
        rejected: [{ rowNumber: 0, issues: issueMessages(error), raw: {} }],
      };
    }
  },
};
