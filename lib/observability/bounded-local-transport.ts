import type { OperationalEvent } from "./contracts";
import type { OperationalTransport } from "./transport";

export interface BoundedLocalTransportOptions {
  readonly capacity?: number;
  readonly retentionMs?: number;
  readonly now?: () => Date;
}

export interface BoundedLocalTransportSnapshot {
  readonly status: "LOCAL_DEV_ONLY";
  readonly events: readonly OperationalEvent[];
  readonly retainedCount: number;
  readonly droppedByCapacity: number;
  readonly droppedByRetention: number;
  readonly productionPersistence: false;
}

function cloneEvent(event: OperationalEvent): OperationalEvent {
  return structuredClone(event);
}

/**
 * In-memory development sink. It never opens a network connection or claims
 * production persistence, and it enforces both age and count limits.
 */
export function createBoundedLocalOperationalTransport(
  options: BoundedLocalTransportOptions = {},
): OperationalTransport & {
  snapshot(): BoundedLocalTransportSnapshot;
  prune(): void;
  clear(): void;
} {
  const capacity = options.capacity ?? 1_000;
  const retentionMs = options.retentionMs ?? 24 * 60 * 60 * 1000;
  const now = options.now ?? (() => new Date());
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100_000) {
    throw new Error("Local observability capacity must be between 1 and 100000.");
  }
  if (!Number.isInteger(retentionMs) || retentionMs < 1_000 || retentionMs > 30 * 86_400_000) {
    throw new Error("Local observability retention must be between one second and 30 days.");
  }

  const events: OperationalEvent[] = [];
  let droppedByCapacity = 0;
  let droppedByRetention = 0;

  function prune() {
    const oldest = now().getTime() - retentionMs;
    while (events.length > 0 && Date.parse(events[0].occurred_at) < oldest) {
      events.shift();
      droppedByRetention += 1;
    }
  }

  async function emit(event: OperationalEvent) {
    prune();
    events.push(cloneEvent(event));
    while (events.length > capacity) {
      events.shift();
      droppedByCapacity += 1;
    }
  }

  function snapshot(): BoundedLocalTransportSnapshot {
    prune();
    return Object.freeze({
      status: "LOCAL_DEV_ONLY",
      events: Object.freeze(events.map((event) => Object.freeze(cloneEvent(event)))),
      retainedCount: events.length,
      droppedByCapacity,
      droppedByRetention,
      productionPersistence: false,
    });
  }

  function clear() {
    events.length = 0;
  }

  return Object.freeze({ emit, snapshot, prune, clear });
}
