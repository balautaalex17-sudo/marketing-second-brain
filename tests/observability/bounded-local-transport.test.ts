import { describe, expect, it } from "vitest";

import { createBoundedLocalOperationalTransport } from "../../lib/observability/bounded-local-transport";
import { projectTenantAccessDenialStatus } from "../../lib/observability/projections";
import { createOperationalEmitter } from "../../lib/observability/transport";

describe("bounded local observability transport", () => {
  it("retains only the configured number of privacy-safe events", async () => {
    const transport = createBoundedLocalOperationalTransport({
      capacity: 2,
      retentionMs: 60_000,
      now: () => new Date("2026-09-02T20:00:30.000Z"),
    });
    let tick = 0;
    const emitter = createOperationalEmitter({
      transport,
      clock: () => `2026-09-02T20:00:0${++tick}.000Z`,
      eventIdFactory: () => `obs_evt_local_transport_${tick}`,
    });

    for (let index = 0; index < 3; index += 1) {
      await emitter.emit(
        projectTenantAccessDenialStatus({
          boundary: "SERVER_AUTHORIZATION",
          attemptedOperation: "READ",
          reasonCode: "BUSINESS_MEMBERSHIP_REQUIRED",
        }),
      );
    }

    const snapshot = transport.snapshot();
    expect(snapshot.status).toBe("LOCAL_DEV_ONLY");
    expect(snapshot.retainedCount).toBe(2);
    expect(snapshot.droppedByCapacity).toBe(1);
    expect(snapshot.productionPersistence).toBe(false);
    expect(JSON.stringify(snapshot)).not.toMatch(/tenant[_-]?id|business[_-]?id|user[_-]?id/i);
  });

  it("prunes expired events deterministically", async () => {
    let current = new Date("2026-09-02T20:00:00.000Z");
    const transport = createBoundedLocalOperationalTransport({
      retentionMs: 1_000,
      now: () => current,
    });
    const emitter = createOperationalEmitter({
      transport,
      clock: () => current.toISOString(),
      eventIdFactory: () => "obs_evt_local_transport_prune",
    });
    await emitter.emit(
      projectTenantAccessDenialStatus({
        boundary: "DATABASE_RLS",
        attemptedOperation: "WRITE",
        reasonCode: "RLS_DENIED",
      }),
    );

    current = new Date("2026-09-02T20:00:02.000Z");
    const snapshot = transport.snapshot();
    expect(snapshot.retainedCount).toBe(0);
    expect(snapshot.droppedByRetention).toBe(1);
  });
});
