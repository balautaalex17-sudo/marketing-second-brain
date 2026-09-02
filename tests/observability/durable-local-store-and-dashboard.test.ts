import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  buildOperationalDashboard,
  createOperationalEmitter,
  projectExperimentDraftStatus,
  projectSnapshotStatus,
  projectTenantAccessDenialStatus,
} from "@/lib/observability";
import {
  createDurableLocalOperationalStore,
  type OperationalStoreRole,
} from "@/lib/observability/durable-local-store";

const temporaryDirectories: string[] = [];
const scopeAlias = `obs_scope_${"a".repeat(32)}`;

async function temporaryDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "msb-observability-"));
  temporaryDirectories.push(directory);
  return directory;
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { force: true, recursive: true })),
  );
});

describe("durable local operational store", () => {
  it("persists privacy-safe events, gates reads, and supports scoped deletion", async () => {
    const directory = await temporaryDirectory();
    const firstStore = createDurableLocalOperationalStore({
      directory,
      now: () => new Date("2026-09-02T20:00:30.000Z"),
    });
    let sequence = 0;
    const emitter = createOperationalEmitter({
      transport: firstStore,
      clock: () => `2026-09-02T20:00:0${++sequence}.000Z`,
      eventIdFactory: () => `obs_evt_durable_store_event_${sequence}`,
    });
    await emitter.emit(projectExperimentDraftStatus({ status: "CREATED", candidateCount: 2 }), {
      scopeAlias,
      correlationAlias: "obs_corr_durable_store_trace",
    });
    await emitter.emit(
      projectSnapshotStatus({
        status: "STALE",
        revision: 2,
        recordCount: 12,
        reasonCode: "SNAPSHOT_STALE",
      }),
      { scopeAlias },
    );

    const reloadedStore = createDurableLocalOperationalStore({
      directory,
      now: () => new Date("2026-09-02T20:00:30.000Z"),
    });
    const events = await reloadedStore.query({
      role: "OPERATIONS_READER",
      scopeAlias,
    });
    expect(events).toHaveLength(2);
    expect(JSON.stringify(events)).not.toMatch(/tenant[_-]?id|business[_-]?id|access[_-]?token/i);
    await expect(
      reloadedStore.query({ role: "UNAPPROVED" as OperationalStoreRole }),
    ).rejects.toThrow(/approved role/u);
    await expect(
      reloadedStore.deleteScope({ role: "OPERATIONS_READER", scopeAlias }),
    ).rejects.toThrow(/privacy reviewer/u);

    const receipt = await reloadedStore.deleteScope({ role: "PRIVACY_REVIEWER", scopeAlias });
    expect(receipt).toMatchObject({
      deletedCount: 2,
      retainedCount: 0,
      productionPersistence: false,
    });
    await expect(reloadedStore.query({ role: "PRIVACY_REVIEWER", scopeAlias })).resolves.toEqual(
      [],
    );
  });

  it("enforces retention and capacity across persisted events", async () => {
    const directory = await temporaryDirectory();
    let current = new Date("2026-09-02T20:00:00.000Z");
    let sequence = 0;
    const store = createDurableLocalOperationalStore({
      directory,
      capacity: 2,
      retentionMs: 1_000,
      now: () => current,
    });
    const emitter = createOperationalEmitter({
      transport: store,
      clock: () => current.toISOString(),
      eventIdFactory: () => `obs_evt_durable_capacity_${++sequence}`,
    });
    for (let index = 0; index < 3; index += 1) {
      await emitter.emit(projectExperimentDraftStatus({ status: "CREATED", candidateCount: 1 }));
    }
    await expect(store.snapshot({ role: "RELEASE_REVIEWER" })).resolves.toMatchObject({
      retainedCount: 2,
      droppedByCapacity: 1,
    });

    current = new Date("2026-09-02T20:00:02.000Z");
    await expect(store.prune()).resolves.toMatchObject({ retainedCount: 0, droppedByRetention: 2 });
  });
});

describe("dashboard-ready operational views", () => {
  it("projects stale snapshots, drafts, RLS denials, SLOs, and alert-ready states", async () => {
    let sequence = 0;
    const emitter = createOperationalEmitter({
      clock: () => "2026-09-02T20:00:00.000Z",
      eventIdFactory: () => `obs_evt_dashboard_view_${++sequence}`,
    });
    const events = [
      await emitter.emit(
        projectSnapshotStatus({
          status: "STALE",
          revision: 3,
          recordCount: 20,
          reasonCode: "SNAPSHOT_STALE",
        }),
      ),
      await emitter.emit(projectExperimentDraftStatus({ status: "CREATED", candidateCount: 3 })),
      await emitter.emit(
        projectTenantAccessDenialStatus({
          boundary: "DATABASE_RLS",
          attemptedOperation: "READ",
          reasonCode: "CROSS_TENANT_READ_DENIED",
        }),
      ),
    ];

    const dashboard = buildOperationalDashboard({
      events,
      generatedAt: "2026-09-02T20:01:00.000Z",
      authorizationDecisionsObserved: 1,
    });
    expect(dashboard.views.find((view) => view.id === "STALE_SNAPSHOTS")?.eventCount).toBe(1);
    expect(dashboard.views.find((view) => view.id === "EXPERIMENT_DRAFTS")?.eventCount).toBe(1);
    expect(dashboard.views.find((view) => view.id === "RLS_DENIALS")?.eventCount).toBe(1);
    expect(dashboard.alertCandidates).toContainEqual({
      status: "ALERT_READY",
      sloId: "CROSS_TENANT_DENIAL",
      severity: "HIGH",
      notificationDispatched: false,
    });
    expect(dashboard.productionDashboard).toBe(false);
    expect(dashboard.notificationsEnabled).toBe(false);
  });
});
