import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/require-user", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));

import { createExperiment } from "@/lib/experiment-ledger/v0/experiment";
import { syntheticExperimentDefinition } from "@/lib/experiment-ledger/v0/fixtures";
import { createExperimentLedgerService } from "@/lib/experiment-ledger/v0/persistence-service";
import {
  createExperimentLedgerRepository,
  type ExperimentLedgerRpcClient,
} from "@/lib/experiment-ledger/v0/repository";
import {
  assessMeasurementQuality,
  createObservedMeasurementSnapshot,
  validMeasurementBundleFixture,
  verifyObservedMeasurementSnapshot,
} from "@/lib/measurement";
import type {
  OperationalEvent,
  OperationalSignal,
  OperationalTransport,
} from "@/lib/observability";
import {
  asBestEffortOperationalReporter,
  createOperationalEmitter,
  createOperationalReporter,
  projectContextBuildStatus,
  projectDataErasureStatus,
  projectQueueWorkerStatus,
  projectTenantAccessDenialStatus,
  reportOperationally,
} from "@/lib/observability";

const aliasKey = "deterministic-observability-alias-key-for-tests-only";
const tenantId = "81000000-0000-4000-8000-000000000001";
const businessId = "81000000-0000-4000-8000-000000000002";
const qualityId = "81000000-0000-4000-8000-000000000003";

function observabilityHarness() {
  const events: OperationalEvent[] = [];
  let eventNumber = 0;
  let monotonicMs = 1_000;
  const transport: OperationalTransport = {
    emit(event) {
      events.push(event);
    },
  };
  const emitter = createOperationalEmitter({
    transport,
    clock: () => "2026-08-31T10:00:00.000Z",
    eventIdFactory: () => `obs_evt_${String(++eventNumber).padStart(16, "0")}`,
  });
  return {
    events,
    reporter: createOperationalReporter({ emitter, aliasKey }),
    clockMs: () => (monotonicMs += 10),
  };
}

describe("operational feature integration hooks", () => {
  it("propagates one correlation alias while hashing scope and quality references", async () => {
    const { events, reporter } = observabilityHarness();
    const correlationReference = `decision-context:${businessId}:snapshot-private-id`;
    const scope = { tenantId, businessId };

    await reporter.report({
      correlationReference,
      stage: "BUILD_CONTEXT",
      scope,
      versionRefs: ["decision-evidence-bundle.v0.1"],
      artifactHashes: ["a".repeat(64)],
      qualityReferenceIds: [qualityId],
      signal: projectContextBuildStatus({
        status: "STARTED",
        durationMs: 0,
        includedRecordCount: 0,
        omittedRecordCount: 0,
        routePlanState: "NOT_APPLICABLE",
      }),
    });
    await reporter.report({
      correlationReference,
      stage: "TERMINAL",
      scope,
      versionRefs: ["decision-evidence-bundle.v0.1"],
      artifactHashes: ["b".repeat(64)],
      qualityReferenceIds: [qualityId],
      signal: projectContextBuildStatus({
        status: "SUCCEEDED",
        durationMs: 12,
        includedRecordCount: 8,
        omittedRecordCount: 2,
        routePlanState: "MATCHED",
      }),
    });

    expect(events).toHaveLength(2);
    expect(events[0]?.correlation_alias).toBe(events[1]?.correlation_alias);
    expect(events[0]?.scope_alias).toBe(events[1]?.scope_alias);
    expect(events.map((event) => event.lifecycle?.stage)).toEqual(["BUILD_CONTEXT", "TERMINAL"]);
    expect(events[0]?.references?.quality_ref_hashes[0]).toMatch(/^[a-f0-9]{64}$/u);
    const serialized = JSON.stringify(events);
    expect(serialized).not.toContain(tenantId);
    expect(serialized).not.toContain(businessId);
    expect(serialized).not.toContain(qualityId);
    expect(serialized).not.toContain("snapshot-private-id");
  });

  it("drops a forbidden producer field before transport and does not affect the caller", async () => {
    const emit = vi.fn<OperationalTransport["emit"]>();
    const reporter = createOperationalReporter({
      aliasKey,
      emitter: createOperationalEmitter({
        transport: { emit },
        clock: () => "2026-08-31T10:00:00.000Z",
        eventIdFactory: () => "obs_evt_1234567890abcdef",
      }),
    });
    const signal = {
      ...projectContextBuildStatus({
        status: "SUCCEEDED",
        durationMs: 1,
        includedRecordCount: 1,
        omittedRecordCount: 0,
        routePlanState: "MATCHED",
      }),
      payload: { authorization: "Bearer private-secret" },
    } as unknown as OperationalSignal;

    await expect(
      reporter.report({ correlationReference: "safe-operation", stage: "TERMINAL", signal }),
    ).resolves.toBeNull();
    expect(emit).not.toHaveBeenCalled();

    const unavailable = asBestEffortOperationalReporter({
      async report() {
        throw new Error("Telemetry backend unavailable");
      },
    });
    await expect(
      unavailable.report({
        correlationReference: "safe-operation",
        stage: "TERMINAL",
        signal: projectContextBuildStatus({
          status: "SUCCEEDED",
          durationMs: 1,
          includedRecordCount: 1,
          omittedRecordCount: 0,
          routePlanState: "MATCHED",
        }),
      }),
    ).resolves.toBeNull();
    await expect(
      reportOperationally(unavailable, () => {
        throw new Error("Projection construction failed");
      }),
    ).resolves.toBeNull();
  });

  it("emits deterministic snapshot creation and failed-reproducibility lifecycle pairs", async () => {
    const { events, reporter, clockMs } = observabilityHarness();
    const qualityAssessment = assessMeasurementQuality(validMeasurementBundleFixture, {
      policyVersion: "measurement-quality-m0.1",
      evaluatedAt: "2026-08-31T09:00:00.000Z",
    });
    const snapshot = await createObservedMeasurementSnapshot(
      {
        snapshotId: "81000000-0000-4000-8000-000000000004",
        revision: 1,
        effectiveAt: "2026-08-31T09:05:00.000Z",
        createdAt: "2026-08-31T09:10:00.000Z",
        bundle: validMeasurementBundleFixture,
        qualityAssessment,
      },
      { operationalReporter: reporter, clockMs },
    );
    const valid = await verifyObservedMeasurementSnapshot(
      { ...snapshot, revision: 2 },
      { operationalReporter: reporter, clockMs },
    );

    expect(valid).toBe(false);
    expect(events.map((event) => event.signal.status)).toEqual([
      "CREATING",
      "CREATED",
      "VERIFYING",
      "REPRODUCIBILITY_FAILED",
    ]);
    expect(new Set(events.map((event) => event.correlation_alias)).size).toBe(1);
    expect(events.at(-1)?.signal).toMatchObject({ reason_code: "SNAPSHOT_HASH_MISMATCH" });
  });

  it("keeps retry, blocked, access-denial, and erasure events typed and payload-free", async () => {
    const { events, reporter } = observabilityHarness();
    await reporter.report({
      correlationReference: "website-run-private-id",
      stage: "RETRY",
      attempt: 2,
      scope: { tenantId, businessId },
      signal: projectQueueWorkerStatus({
        outcome: "PENDING",
        queueLagMs: 50,
        lagThresholdMs: 100,
        retryCount: 1,
        maxRetries: 3,
        retryAfterMs: 500,
      }),
    });
    await reporter.report({
      correlationReference: "context-block-private-id",
      stage: "TERMINAL",
      scope: { tenantId, businessId },
      signal: projectContextBuildStatus({
        status: "BLOCKED",
        durationMs: 4,
        includedRecordCount: 0,
        omittedRecordCount: 3,
        routePlanState: "MISSING",
        reasonCode: "QUALITY_GATE_BLOCKED",
      }),
    });
    await reporter.report({
      correlationReference: "denied-private-id",
      stage: "AUTHORIZE",
      signal: projectTenantAccessDenialStatus({
        boundary: "SERVER_AUTHORIZATION",
        attemptedOperation: "WRITE",
        reasonCode: "CROSS_TENANT_SCOPE_DENIED",
      }),
    });
    await reporter.report({
      correlationReference: "erasure-private-id",
      stage: "ERASE",
      signal: projectDataErasureStatus({
        status: "STARTED",
        deletedRecordCount: 0,
        auditReceiptRetained: false,
      }),
    });
    await reporter.report({
      correlationReference: "erasure-private-id",
      stage: "TERMINAL",
      signal: projectDataErasureStatus({
        status: "SUCCEEDED",
        deletedRecordCount: 12,
        auditReceiptRetained: true,
        durationMs: 8,
      }),
    });

    expect(events.map((event) => event.signal.event_kind)).toEqual([
      "QUEUE_WORKER",
      "CONTEXT_BUILD",
      "TENANT_ACCESS_DENIAL",
      "DATA_ERASURE",
      "DATA_ERASURE",
    ]);
    expect(events[0]?.signal).toMatchObject({ status: "RETRYING", retry_after_ms: 500 });
    expect(events[1]?.signal).toMatchObject({ status: "BLOCKED" });
    expect(events[2]?.scope_alias).toBeUndefined();
    expect(events.at(-1)?.signal).toMatchObject({ audit_receipt_retained: true });
  });

  it("emits started/applied and started/rejected pairs at the real Ledger service boundary", async () => {
    const { events, reporter, clockMs } = observabilityHarness();
    const client: ExperimentLedgerRpcClient = {
      async rpc(functionName, args) {
        if (functionName === "transition_experiment_ledger_experiment") {
          return { data: args.p_transition_id, error: null };
        }
        return { data: null, error: { message: "Unexpected test RPC." } };
      },
    };
    const ledger = createExperimentLedgerService(
      createExperimentLedgerRepository(client),
      "81000000-0000-4000-8000-000000000005",
      { operationalReporter: reporter, clockMs },
    );
    const experiment = createExperiment(syntheticExperimentDefinition());

    await ledger.transitionExperiment(experiment, {
      transition_id: "81000000-0000-4000-8000-000000000006",
      to_state: "READY_FOR_REVIEW",
      occurred_at: "2026-08-31T10:00:00.000Z",
      reason: "Submit immutable evidence for review.",
    });
    await expect(
      ledger.transitionExperiment(experiment, {
        transition_id: "81000000-0000-4000-8000-000000000007",
        to_state: "RUNNING",
        occurred_at: "2026-08-31T10:00:00.000Z",
        reason: "This edge must remain invalid.",
      }),
    ).rejects.toThrow(/Invalid experiment transition/u);

    expect(events.map((event) => event.signal.status)).toEqual([
      "STARTED",
      "APPLIED",
      "STARTED",
      "REJECTED",
    ]);
    expect(events.at(-1)?.signal).toMatchObject({ reason_code: "LEDGER_TRANSITION_REJECTED" });
    expect(events[0]?.references?.artifact_hashes).toContain(experiment.definition_hash);
    expect(JSON.stringify(events)).not.toContain(experiment.tenant_id);
    expect(JSON.stringify(events)).not.toContain(experiment.business_id);
  });
});
