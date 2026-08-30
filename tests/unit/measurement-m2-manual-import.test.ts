import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  inspectMeasurementSource,
  mapMeasurementSourceRows,
  MEASUREMENT_M2_MAX_FIELD_LENGTH,
  MEASUREMENT_M2_MAX_FILE_BYTES,
  MeasurementSourceError,
  normalizeMeasurementWindowTimestamp,
  suggestMeasurementMapping,
} from "@/lib/measurement/manual-import-mapping";
import { prepareMeasurementManualImport } from "@/lib/measurement/persistence";

const tenantId = "81000000-0000-4000-8000-000000000001";
const businessId = "81000000-0000-4000-8000-000000000002";
const definitionId = "81000000-0000-4000-8000-000000000003";

describe("Measurement M2 manual source mapping", () => {
  it("maps a valid behavioral JSON export into the existing M1 preparation boundary", () => {
    const source = JSON.stringify([
      {
        record_uuid: "81000000-0000-4000-8000-000000000010",
        event_id: "evt-1",
        event: "signup",
        event_time: "2026-08-29T10:00:00.000Z",
        received_time: "2026-08-29T10:00:01.000Z",
        user: "person-1",
      },
    ]);
    const mapped = mapMeasurementSourceRows({
      format: "JSON",
      source,
      kind: "BEHAVIORAL_EVENT",
      mapping: {
        record_id: "record_uuid",
        source_record_id: "event_id",
        event_name: "event",
        occurred_at: "event_time",
        received_at: "received_time",
        user_id: "user",
      },
      sourceProvider: "MANUAL",
      sourceIdentity: "behavior-export",
    });
    const preparation = prepareMeasurementManualImport({
      tenantId,
      businessId,
      format: "JSON",
      input: mapped.map((row) => ({
        ...row.record,
        idempotency_key: row.record.source_record_id,
      })),
      eventDefinitionResolver: () => ({
        definitionId,
        version: 1,
        canonicalEventName: "signup",
        status: "APPROVED",
      }),
    });

    expect(preparation.acceptedRows).toHaveLength(1);
    expect(preparation.rejectedRows).toHaveLength(0);
    expect(preparation.acceptedRecords[0]).toMatchObject({
      recordType: "BEHAVIORAL_EVENT",
      eventName: "signup",
      tenantId,
      businessId,
    });
    expect(preparation.acceptedRecords[0]?.identifiers[0]?.value).toMatch(/^[a-f0-9]{64}$/);
  });

  it("maps a valid financial CSV export and keeps formula-like cells inert", () => {
    const source = [
      "record_uuid,transaction_id,type,amount_cents,currency,event_time,received_time,customer",
      '81000000-0000-4000-8000-000000000020,pay-1,REVENUE,2500,EUR,2026-08-29T11:00:00.000Z,2026-08-29T11:00:01.000Z,"=SUM(1,2)"',
    ].join("\n");
    const inspection = inspectMeasurementSource("CSV", source);
    expect(inspection.previewRows[0]?.customer).toBe("=SUM(1,2)");

    const mapped = mapMeasurementSourceRows({
      format: "CSV",
      source,
      kind: "FINANCIAL_ENTRY",
      mapping: {
        record_id: "record_uuid",
        source_record_id: "transaction_id",
        entry_kind: "type",
        amount_minor: "amount_cents",
        currency: "currency",
        occurred_at: "event_time",
        received_at: "received_time",
        customer_id: "customer",
      },
      sourceProvider: "MANUAL",
      sourceIdentity: "finance-export",
    });
    expect(mapped[0]?.record.customer_id).toBe("=SUM(1,2)");

    const preparation = prepareMeasurementManualImport({
      tenantId,
      businessId,
      format: "JSON",
      input: mapped.map((row) => ({
        ...row.record,
        idempotency_key: row.record.source_record_id,
      })),
    });
    expect(preparation.acceptedRecords[0]).toMatchObject({
      recordType: "FINANCIAL_ENTRY",
      entryKind: "REVENUE",
      amountMinor: 2500,
      currency: "EUR",
    });
    expect(JSON.stringify(preparation.acceptedRecords[0])).not.toContain("=SUM");
  });

  it("keeps valid and invalid financial rows separate", () => {
    const source = JSON.stringify([
      {
        record_uuid: "81000000-0000-4000-8000-000000000030",
        id: "pay-2",
        kind: "REVENUE",
        amount: "1000",
        currency: "USD",
        occurred: "2026-08-29T12:00:00.000Z",
        received: "2026-08-29T12:00:01.000Z",
      },
      {
        record_uuid: "81000000-0000-4000-8000-000000000031",
        id: "cost-1",
        kind: "COST",
        amount: "0",
        currency: "usd",
        occurred: "not-a-time",
        received: "2026-08-29T12:00:01.000Z",
      },
    ]);
    const mapped = mapMeasurementSourceRows({
      format: "JSON",
      source,
      kind: "FINANCIAL_ENTRY",
      mapping: {
        record_id: "record_uuid",
        source_record_id: "id",
        entry_kind: "kind",
        amount_minor: "amount",
        currency: "currency",
        occurred_at: "occurred",
        received_at: "received",
      },
      sourceProvider: "MANUAL",
      sourceIdentity: "mixed-export",
    });
    const preparation = prepareMeasurementManualImport({
      tenantId,
      businessId,
      format: "JSON",
      input: mapped.map((row) => ({
        ...row.record,
        idempotency_key: row.record.source_record_id,
      })),
    });

    expect(preparation.acceptedRows).toHaveLength(1);
    expect(preparation.rejectedRows).toHaveLength(1);
    expect(preparation.rejectedRows[0]?.errorMessage).not.toContain("not-a-time");
  });

  it("rejects a mapped cost row when its required cost category is missing", () => {
    const mapped = mapMeasurementSourceRows({
      format: "JSON",
      source: JSON.stringify([
        {
          id: "cost-2",
          kind: "COST",
          amount: "500",
          currency: "EUR",
          occurred: "2026-08-29T12:00:00.000Z",
          received: "2026-08-29T12:00:01.000Z",
        },
      ]),
      kind: "FINANCIAL_ENTRY",
      mapping: {
        source_record_id: "id",
        entry_kind: "kind",
        amount_minor: "amount",
        currency: "currency",
        occurred_at: "occurred",
        received_at: "received",
      },
      sourceProvider: "MANUAL",
      sourceIdentity: "missing-cost-category",
    });
    const preparation = prepareMeasurementManualImport({
      tenantId,
      businessId,
      format: "JSON",
      input: mapped.map((row) => ({
        ...row.record,
        record_id: "81000000-0000-4000-8000-000000000032",
        idempotency_key: row.record.source_record_id,
      })),
    });

    expect(preparation.acceptedRows).toHaveLength(0);
    expect(preparation.rejectedRows).toHaveLength(1);
    expect(preparation.rejectedRows[0]?.errorMessage).toContain("costCategory");
  });

  it("suggests mappings from common export column names", () => {
    expect(
      suggestMeasurementMapping(
        ["transaction_id", "type", "amount_cents", "currency", "event_time", "received_time"],
        "FINANCIAL_ENTRY",
      ),
    ).toMatchObject({
      source_record_id: "transaction_id",
      entry_kind: "type",
      amount_minor: "amount_cents",
      occurred_at: "event_time",
      received_at: "received_time",
    });
  });

  it("rejects malformed JSON before a staging run is created", () => {
    expect(() => inspectMeasurementSource("JSON", "[{broken]")).toThrowError(
      expect.objectContaining<Partial<MeasurementSourceError>>({ code: "MALFORMED_JSON" }),
    );
  });

  it("rejects oversized input and oversized individual fields", () => {
    expect(() =>
      inspectMeasurementSource("JSON", `"${"x".repeat(MEASUREMENT_M2_MAX_FILE_BYTES)}"`),
    ).toThrowError(
      expect.objectContaining<Partial<MeasurementSourceError>>({ code: "INPUT_TOO_LARGE" }),
    );
    expect(() =>
      inspectMeasurementSource(
        "JSON",
        JSON.stringify([{ field: "x".repeat(MEASUREMENT_M2_MAX_FIELD_LENGTH + 1) }]),
      ),
    ).toThrowError(
      expect.objectContaining<Partial<MeasurementSourceError>>({ code: "FIELD_TOO_LONG" }),
    );
  });

  it("requires every canonical field marked as required", () => {
    expect(() =>
      mapMeasurementSourceRows({
        format: "JSON",
        source: JSON.stringify([{ id: "row-1" }]),
        kind: "BEHAVIORAL_EVENT",
        mapping: { source_record_id: "id" },
        sourceProvider: "MANUAL",
        sourceIdentity: "incomplete",
      }),
    ).toThrowError(
      expect.objectContaining<Partial<MeasurementSourceError>>({ code: "MAPPING_REQUIRED" }),
    );
  });

  it("preserves explicit Measurement window timezones and rejects timezone-less values", () => {
    expect(normalizeMeasurementWindowTimestamp("2026-08-29T10:00:00.000Z")).toBe(
      "2026-08-29T10:00:00.000Z",
    );
    expect(normalizeMeasurementWindowTimestamp("2026-08-29T10:00:00+03:00")).toBe(
      "2026-08-29T07:00:00.000Z",
    );
    expect(() => normalizeMeasurementWindowTimestamp("2026-08-29T10:00")).toThrowError(
      "Measurement windows require a valid ISO-8601 timestamp with Z or an explicit offset.",
    );
  });
});
