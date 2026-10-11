import { beforeEach, it, expect, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/execution/service", () => ({
  loadExecutionWorkspace: vi.fn(),
  saveExecutionCommand: vi.fn(),
}));
vi.mock("@/lib/measurement/manual-import-service", () => ({
  loadMeasurementWorkspace: vi.fn(),
  createAndValidateMeasurementImport: vi.fn(),
}));
import { loadExecutionWorkspace, saveExecutionCommand } from "@/lib/execution/service";
import {
  loadMeasurementWorkspace,
  createAndValidateMeasurementImport,
} from "@/lib/measurement/manual-import-service";
import { mapMeasurementSourceRows } from "@/lib/measurement/manual-import-mapping";
import { importPilotObservation } from "@/lib/pilot/import-service";
import { creativeJob, actor } from "./fixtures";
const original = creativeJob(),
  asOf = "2026-09-14T10:00:00.000Z";
const row = {
  id: "synthetic-paid",
  event: "paid_access_granted",
  occurredAt: "2026-09-01T10:00:00.000Z",
  receivedAt: "2026-09-01T10:00:00.000Z",
  subjectKey: "a".repeat(64),
  cohort: "fixture",
  plan: null,
  workId: null,
  creativeVariantId: null,
  creativeVersion: null,
  attribution: "unknown",
  sourceVersion: "fixture.v1",
};
const input = () => ({
  action: "preview",
  recordId: original.record_id,
  revision: original.work!.revision,
  sourceIdentity: "synthetic-export",
  asOf,
  events: [row],
  economics: null,
});
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(loadExecutionWorkspace).mockResolvedValue({
    actor,
    records: [structuredClone(original.work!)],
    archived: false,
  } as never);
  vi.mocked(loadMeasurementWorkspace).mockResolvedValue({
    eventDefinitions: [{ id: crypto.randomUUID(), key: "paid_access_granted", status: "APPROVED" }],
  } as never);
  vi.mocked(createAndValidateMeasurementImport).mockImplementation(async (args) => {
    const mapped = mapMeasurementSourceRows({
      format: args.format,
      source: args.source,
      kind: args.mappingKind,
      mapping: args.mapping,
      sourceProvider: args.sourceProvider,
      sourceIdentity: args.sourceIdentity,
    });
    expect(mapped).toHaveLength(1);
    expect(mapped[0].record.event_name).toBe("paid_access_granted");
    return {
      id: "fixture-import",
      status: "VALIDATED",
      rowCount: 1,
      committedCount: 0,
      duplicateCount: 0,
      rejectedCount: 0,
    } as never;
  });
});
it("previews truthful unknown economics, then stages the existing Measurement review with stable identities", async () => {
  const preview = await importPilotObservation(actor.businessId, input());
  expect(preview.summary).toContain("remain unknown");
  expect(createAndValidateMeasurementImport).not.toHaveBeenCalled();
  const first = await importPilotObservation(actor.businessId, { ...input(), action: "stage" });
  await importPilotObservation(actor.businessId, { ...input(), action: "stage" });
  expect(first.imports[0].status).toBe("VALIDATED");
  const calls = vi.mocked(createAndValidateMeasurementImport).mock.calls;
  expect(calls[0][0].importIdempotencyKey).toBe(calls[1][0].importIdempotencyKey);
  expect(calls[0][0].source).toBe(calls[1][0].source);
  expect(saveExecutionCommand).not.toHaveBeenCalled();
});
it("requires exact business/variant/version attribution and approved definitions", async () => {
  await expect(
    importPilotObservation(actor.businessId, {
      ...input(),
      events: [
        {
          ...row,
          attribution: "source_attributed",
          workId: crypto.randomUUID(),
          creativeVariantId: "foreign",
          creativeVersion: 1,
        },
      ],
    }),
  ).rejects.toThrow(/real work/);
  vi.mocked(loadMeasurementWorkspace).mockResolvedValue({ eventDefinitions: [] } as never);
  await expect(
    importPilotObservation(actor.businessId, { ...input(), action: "stage" }),
  ).rejects.toThrow(/Approve matching/);
  expect(createAndValidateMeasurementImport).not.toHaveBeenCalled();
});
it("cannot record an uncommitted import or invent delivery from a dataset", async () => {
  await expect(
    importPilotObservation(actor.businessId, { ...input(), action: "record" }),
  ).rejects.toThrow(/commit every/);
  vi.mocked(createAndValidateMeasurementImport).mockResolvedValue({
    id: "fixture-import",
    status: "COMMITTED",
    rowCount: 1,
    committedCount: 1,
    duplicateCount: 0,
    rejectedCount: 0,
  } as never);
  await expect(
    importPilotObservation(actor.businessId, { ...input(), action: "record" }),
  ).rejects.toThrow(/actual work delivery/);
  expect(saveExecutionCommand).not.toHaveBeenCalled();
});
