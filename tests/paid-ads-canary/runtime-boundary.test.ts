import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  createCanaryMeasurementHealth,
  createPaidAdsCanaryPackage,
} from "@/lib/paid-ads-canary/v0";
import {
  PaidAdsCanaryRuntimeDisabledError,
  createPaidAdsCanaryRuntimeBoundary,
} from "@/lib/paid-ads-canary/v0/runtime-boundary";
import type { PaidAdsCanaryExecutor, PaidAdsCanaryRunRecord } from "@/lib/paid-ads-canary/v0";

import { paidAdsCanaryFixture } from "./fixtures";

const runId = "60000000-0000-4000-8000-000000000002";
const monitorId = "60000000-0000-4000-8000-000000000003";

function runRecord(state: PaidAdsCanaryRunRecord["state"]): PaidAdsCanaryRunRecord {
  const canary = createPaidAdsCanaryPackage(paidAdsCanaryFixture());
  return {
    run_id: runId,
    approval_id: "60000000-0000-4000-8000-000000000001",
    approval_expires_at: "2026-09-03T11:30:00.000Z",
    state,
    canary,
    known_objects: { ad_ids_by_creative_id: {} },
  };
}

describe("paid-ads production runtime boundary", () => {
  it("requests an immediate exact-run stop when authoritative Measurement loading fails", async () => {
    const record = runRecord("STOP_REQUESTED");
    const stop = vi.fn(async () => record);
    const monitor = vi.fn();
    const runtime = createPaidAdsCanaryRuntimeBoundary({
      enabled: true,
      createExecutor: () => ({
        provisionAndActivate: vi.fn(),
        monitor,
        enforceHeartbeat: vi.fn(),
        stop,
      }),
      healthSource: {
        loadForMonitor: async () => {
          throw new Error("Measurement unavailable");
        },
      },
    });
    await expect(runtime.monitor(runId, monitorId)).resolves.toBe(record);
    expect(stop).toHaveBeenCalledWith(runId, ["MEASUREMENT_HEALTH_UNAVAILABLE"], monitorId);
    expect(monitor).not.toHaveBeenCalled();
  });

  it("does not construct provider or Measurement dependencies while disabled", async () => {
    const createExecutor = vi.fn();
    const loadForMonitor = vi.fn();
    const runtime = createPaidAdsCanaryRuntimeBoundary({
      enabled: false,
      createExecutor,
      healthSource: { loadForMonitor },
    });

    await expect(runtime.provision(runId)).rejects.toBeInstanceOf(
      PaidAdsCanaryRuntimeDisabledError,
    );
    await expect(runtime.monitor(runId, monitorId)).rejects.toBeInstanceOf(
      PaidAdsCanaryRuntimeDisabledError,
    );
    expect(createExecutor).not.toHaveBeenCalled();
    expect(loadForMonitor).not.toHaveBeenCalled();
  });

  it("loads current Measurement health internally instead of accepting event booleans", async () => {
    const record = runRecord("RUNNING");
    const health = createCanaryMeasurementHealth({
      schema_version: "paid-ads-canary-measurement-health.v0.1",
      tenant_id: record.canary.tenant_id,
      business_id: record.canary.business_id,
      canary_id: record.canary.canary_id,
      run_id: runId,
      measurement_snapshot_id: record.canary.evidence_pins.measurement_snapshot_id,
      measurement_snapshot_hash: record.canary.evidence_pins.measurement_snapshot_hash,
      quality_assessment_ids: record.canary.evidence_pins.quality_assessment_ids,
      observed_at: "2026-09-03T10:05:00.000Z",
      measurement_healthy: true,
      tracking_definition_unchanged: true,
      guardrail_healthy: true,
      evidence_source: "FIRST_PARTY_MEASUREMENT",
      simulated: false,
      attribution_is_incrementality: false,
    });
    const executor = {
      provisionAndActivate: vi.fn(),
      monitor: vi.fn(async () => record),
      enforceHeartbeat: vi.fn(),
      stop: vi.fn(),
    } satisfies Pick<
      PaidAdsCanaryExecutor,
      "provisionAndActivate" | "monitor" | "enforceHeartbeat" | "stop"
    >;
    const loadForMonitor = vi.fn(async () => health);
    const runtime = createPaidAdsCanaryRuntimeBoundary({
      enabled: true,
      createExecutor: () => executor,
      healthSource: { loadForMonitor },
    });

    await expect(runtime.monitor(runId, monitorId)).resolves.toBe(record);

    expect(loadForMonitor).toHaveBeenCalledWith({ runId, monitorId });
    expect(executor.monitor).toHaveBeenCalledWith(runId, health, monitorId);
  });
});
