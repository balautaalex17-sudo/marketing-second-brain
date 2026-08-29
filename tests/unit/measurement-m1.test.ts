import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  hashMeasurementIdentity,
  prepareMeasurementManualImport,
  MeasurementImportBoundsError,
} from "@/lib/measurement/persistence";

const trustedTenantId = "10000000-0000-4000-8000-000000000001";
const trustedBusinessId = "10000000-0000-4000-8000-000000000002";
const foreignTenantId = "20000000-0000-4000-8000-000000000001";
const foreignBusinessId = "20000000-0000-4000-8000-000000000002";

function eventRow(overrides: Record<string, unknown> = {}) {
  return {
    record_type: "BEHAVIORAL_EVENT",
    record_id: "10000000-0000-4000-8000-000000009001",
    tenant_id: foreignTenantId,
    business_id: foreignBusinessId,
    provider: "MANUAL",
    source_identity: "m1-test",
    source_record_id: "event-1",
    payload_version: "1",
    idempotency_key: "event-1",
    occurred_at: "2026-08-29T01:00:00.000Z",
    received_at: "2026-08-29T01:00:01.000Z",
    duplicate_status: "UNIQUE",
    lineage_kind: "ORIGINAL",
    event_name: "MC-A0-EVT-SIGNUP",
    customer_id: "customer-raw-1",
    properties_json: JSON.stringify({ plan: "pro" }),
    metadata_json: JSON.stringify({ fixture: true }),
    ...overrides,
  };
}

const definitionId = "10000000-0000-4000-8000-000000009901";

describe("Measurement M1 manual-import preparation", () => {
  it("accepts JSON rows, overrides row scope, and hashes identity values", () => {
    const result = prepareMeasurementManualImport({
      tenantId: trustedTenantId,
      businessId: trustedBusinessId,
      format: "json",
      input: [eventRow()],
    });

    expect(result.provider).toBe("MANUAL_JSON");
    expect(result.rowCount).toBe(1);
    expect(result.acceptedRows).toHaveLength(1);
    expect(result.rejectedRows).toHaveLength(0);
    expect(result.acceptedRows[0].tenantId).toBe(trustedTenantId);
    expect(result.acceptedRows[0].businessId).toBe(trustedBusinessId);
    expect(result.acceptedRows[0].record).toMatchObject({
      tenantId: trustedTenantId,
      businessId: trustedBusinessId,
      properties: { plan: "pro" },
    });
    expect(result.acceptedRows[0].record?.recordType).toBe("BEHAVIORAL_EVENT");
    const identifiers = (result.acceptedRows[0].record as { identifiers: { value: string }[] })
      .identifiers;
    expect(identifiers[0].value).toBe(hashMeasurementIdentity("CUSTOMER", "customer-raw-1"));
    expect(identifiers[0].value).not.toContain("customer-raw-1");
  });

  it("accepts CSV without trusting caller-supplied scope", () => {
    const headers = Object.keys(eventRow()).join(",");
    const cells = Object.values(eventRow())
      .map((value) => `"${String(value).replaceAll('"', '""')}"`)
      .join(",");
    const result = prepareMeasurementManualImport({
      tenantId: trustedTenantId,
      businessId: trustedBusinessId,
      format: "CSV",
      input: `${headers}\n${cells}`,
    });

    expect(result.provider).toBe("MANUAL_CSV");
    expect(result.acceptedRows).toHaveLength(1);
    expect(result.acceptedRows[0].record).toMatchObject({
      tenantId: trustedTenantId,
      businessId: trustedBusinessId,
    });

    const rowWithoutScope = Object.fromEntries(
      Object.entries(eventRow()).filter(([key]) => key !== "tenant_id" && key !== "business_id"),
    );
    const scopeFreeHeaders = Object.keys(rowWithoutScope).join(",");
    const scopeFreeCells = Object.values(rowWithoutScope)
      .map((value) => `"${String(value).replaceAll('"', '""')}"`)
      .join(",");
    const scopeFreeResult = prepareMeasurementManualImport({
      tenantId: trustedTenantId,
      businessId: trustedBusinessId,
      format: "CSV",
      input: `${scopeFreeHeaders}\n${scopeFreeCells}`,
    });

    expect(scopeFreeResult.acceptedRows).toHaveLength(1);
    expect(scopeFreeResult.acceptedRows[0].record).toMatchObject({
      tenantId: trustedTenantId,
      businessId: trustedBusinessId,
    });
  });

  it("keeps invalid rows isolated and does not return rejected raw input", () => {
    const result = prepareMeasurementManualImport({
      tenantId: trustedTenantId,
      businessId: trustedBusinessId,
      format: "JSON",
      input: [eventRow(), null, eventRow({ record_id: "not-a-uuid", customer_id: "secret" })],
    });

    expect(result.rowCount).toBe(3);
    expect(result.acceptedRows).toHaveLength(1);
    expect(result.rejectedRows).toHaveLength(2);
    expect(result.rejectedRows.map((row) => row.rowNumber)).toEqual([2, 3]);
    for (const row of result.rejectedRows) {
      expect(row).not.toHaveProperty("raw");
      expect(row).not.toHaveProperty("issues");
      expect(row.errorCode).toBe("M0_SCHEMA_INVALID");
      expect(row.errorMessage).not.toContain("secret");
      expect(row.rowHash).toMatch(/^[a-f0-9]{64}$/);
    }
  });

  it("hashes financial customer/account identities and keeps campaign linkage", () => {
    const result = prepareMeasurementManualImport({
      tenantId: trustedTenantId,
      businessId: trustedBusinessId,
      format: "JSON",
      input: [
        {
          record_type: "FINANCIAL_ENTRY",
          record_id: "10000000-0000-4000-8000-000000009101",
          tenant_id: foreignTenantId,
          business_id: foreignBusinessId,
          provider: "MANUAL",
          source_identity: "m1-finance-test",
          source_record_id: "revenue-1",
          payload_version: "1",
          idempotency_key: "revenue-1",
          occurred_at: "2026-08-29T01:00:00.000Z",
          received_at: "2026-08-29T01:00:01.000Z",
          duplicate_status: "UNIQUE",
          lineage_kind: "ORIGINAL",
          entry_kind: "REVENUE",
          amount_minor: 5000,
          currency: "EUR",
          customer_id: "customer-raw-1",
          account_id: "account-raw-1",
          campaign_id: "campaign-1",
          channel_id: "paid-search",
          metadata_json: "{}",
        },
      ],
    });

    expect(result.acceptedRows).toHaveLength(1);
    expect(result.acceptedRows[0].record).toMatchObject({
      recordType: "FINANCIAL_ENTRY",
      campaignId: "campaign-1",
      channelId: "paid-search",
      identifiers: [
        { kind: "CUSTOMER", value: hashMeasurementIdentity("CUSTOMER", "customer-raw-1") },
        { kind: "ACCOUNT", value: hashMeasurementIdentity("ACCOUNT", "account-raw-1") },
      ],
    });
  });

  it("replays deterministically and carries trusted approved event-definition binding", () => {
    const input = JSON.stringify([eventRow()]);
    const options = {
      tenantId: trustedTenantId,
      businessId: trustedBusinessId,
      format: "JSON" as const,
      input,
      eventDefinitionMap: {
        "MC-A0-EVT-SIGNUP": {
          definitionId,
          version: 3,
          canonicalEventName: "signup",
          status: "APPROVED" as const,
        },
      },
    };
    const first = prepareMeasurementManualImport(options);
    const second = prepareMeasurementManualImport(options);
    expect(second.inputHash).toBe(first.inputHash);
    expect(second.stagingRecords).toEqual(first.stagingRecords);
    expect(first.acceptedRows[0]).toMatchObject({
      eventDefinitionId: definitionId,
      eventDefinitionVersion: 3,
      canonicalEventName: "signup",
    });
  });

  it("rejects invalid resolver bindings while preserving row isolation", () => {
    const result = prepareMeasurementManualImport({
      tenantId: trustedTenantId,
      businessId: trustedBusinessId,
      format: "JSON",
      input: [eventRow()],
      eventDefinitionResolver: () => ({
        definitionId: "not-a-uuid",
        version: 0,
      }),
    });

    expect(result.acceptedRows).toHaveLength(0);
    expect(result.rejectedRows).toMatchObject([
      { rowNumber: 1, errorCode: "EVENT_DEFINITION_INVALID" },
    ]);
  });

  it("enforces byte and row bounds before adaptation", () => {
    expect(() =>
      prepareMeasurementManualImport({
        tenantId: trustedTenantId,
        businessId: trustedBusinessId,
        format: "JSON",
        input: [eventRow()],
        maxInputBytes: 10,
      }),
    ).toThrow(MeasurementImportBoundsError);

    expect(() =>
      prepareMeasurementManualImport({
        tenantId: trustedTenantId,
        businessId: trustedBusinessId,
        format: "json",
        input: [eventRow(), eventRow({ record_id: "10000000-0000-4000-8000-000000009002" })],
        maxRows: 1,
      }),
    ).toThrow(/row limit/);
  });
});
