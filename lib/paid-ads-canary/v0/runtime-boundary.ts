import "server-only";

import { z } from "zod";

import { getServerEnv } from "@/lib/validation/env.server";

import type { PaidAdsCanaryExecutor, PaidAdsCanaryRunRecord } from "./executor";
import type { CanaryMeasurementHealth } from "./monitoring";

const uuidSchema = z.uuid();

export class PaidAdsCanaryRuntimeDisabledError extends Error {
  readonly code = "PAID_ADS_CANARY_RUNTIME_DISABLED";

  constructor() {
    super("The consequential paid-ads canary runtime is disabled.");
    this.name = "PaidAdsCanaryRuntimeDisabledError";
  }
}

export interface PaidAdsCanaryAuthoritativeHealthSource {
  loadForMonitor(input: {
    readonly runId: string;
    readonly monitorId: string;
  }): Promise<CanaryMeasurementHealth>;
}

type RuntimeExecutor = Pick<
  PaidAdsCanaryExecutor,
  "provisionAndActivate" | "monitor" | "enforceHeartbeat" | "stop"
>;

export function paidAdsCanaryRuntimeIsEnabled(): boolean {
  return getServerEnv().PAID_ADS_CANARY_RUNTIME_ENABLED;
}

/**
 * Server-only orchestration boundary. Event payloads carry identifiers only;
 * current Measurement health is loaded behind this boundary and can never be
 * asserted by an event sender.
 */
export function createPaidAdsCanaryRuntimeBoundary(input: {
  readonly enabled: boolean;
  readonly createExecutor: () => RuntimeExecutor;
  readonly healthSource: PaidAdsCanaryAuthoritativeHealthSource;
}) {
  let executor: RuntimeExecutor | undefined;

  function requireExecutor(): RuntimeExecutor {
    if (!input.enabled) throw new PaidAdsCanaryRuntimeDisabledError();
    executor ??= input.createExecutor();
    return executor;
  }

  return Object.freeze({
    async provision(runId: string): Promise<PaidAdsCanaryRunRecord> {
      return requireExecutor().provisionAndActivate(uuidSchema.parse(runId));
    },

    async monitor(runId: string, monitorId: string): Promise<PaidAdsCanaryRunRecord> {
      const parsedRunId = uuidSchema.parse(runId);
      const parsedMonitorId = uuidSchema.parse(monitorId);
      const runtime = requireExecutor();
      let measurementHealth: CanaryMeasurementHealth;
      try {
        measurementHealth = await input.healthSource.loadForMonitor({
          runId: parsedRunId,
          monitorId: parsedMonitorId,
        });
      } catch {
        return runtime.stop(parsedRunId, ["MEASUREMENT_HEALTH_UNAVAILABLE"], parsedMonitorId);
      }
      return runtime.monitor(parsedRunId, measurementHealth, parsedMonitorId);
    },

    async enforceHeartbeat(runId: string, checkId: string): Promise<PaidAdsCanaryRunRecord> {
      return requireExecutor().enforceHeartbeat(uuidSchema.parse(runId), uuidSchema.parse(checkId));
    },
  });
}
