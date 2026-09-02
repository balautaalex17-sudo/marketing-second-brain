import "server-only";

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { isAbsolute, join } from "node:path";

import {
  operationalEventKindValues,
  type OperationalEvent,
  type OperationalEventKind,
} from "./contracts";
import { parsePrivacySafeOperationalEvent } from "./privacy";
import type { OperationalTransport } from "./transport";

export const durableLocalOperationalStoreVersion = "durable-local-operational-store.v1" as const;

export const operationalStoreRoleValues = [
  "OPERATIONS_READER",
  "SECURITY_REVIEWER",
  "PRIVACY_REVIEWER",
  "RELEASE_REVIEWER",
] as const;

export type OperationalStoreRole = (typeof operationalStoreRoleValues)[number];

export interface DurableLocalOperationalStoreOptions {
  readonly directory: string;
  readonly capacity?: number;
  readonly retentionMs?: number;
  readonly now?: () => Date;
}

export interface OperationalStoreQuery {
  readonly role: OperationalStoreRole;
  readonly scopeAlias?: string;
  readonly correlationAlias?: string;
  readonly eventKinds?: readonly OperationalEventKind[];
  readonly occurredFrom?: string;
  readonly occurredThrough?: string;
  readonly limit?: number;
}

export interface OperationalStoreSnapshot {
  readonly version: typeof durableLocalOperationalStoreVersion;
  readonly status: "LOCAL_DURABLE_TEST_BACKEND";
  readonly retainedCount: number;
  readonly droppedByCapacity: number;
  readonly droppedByRetention: number;
  readonly productionPersistence: false;
}

export interface OperationalScopeDeletionReceipt {
  readonly version: typeof durableLocalOperationalStoreVersion;
  readonly status: "SCOPE_EVENTS_DELETED";
  readonly deletedCount: number;
  readonly retainedCount: number;
  readonly productionPersistence: false;
}

const scopeAliasPattern = /^obs_scope_[a-f0-9]{32}$/u;
const correlationAliasPattern = /^obs_corr_[A-Za-z0-9_-]{16,80}$/u;

function assertRole(role: string): asserts role is OperationalStoreRole {
  if (!(operationalStoreRoleValues as readonly string[]).includes(role)) {
    throw new Error("Operational store access requires an approved role.");
  }
}

function parseTime(value: string | undefined, label: string): number | undefined {
  if (value === undefined) return undefined;
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) throw new Error(`${label} must be an ISO timestamp.`);
  return parsed;
}

function cloneEvent(event: OperationalEvent): OperationalEvent {
  return structuredClone(event);
}

export function createDurableLocalOperationalStore(
  options: DurableLocalOperationalStoreOptions,
): OperationalTransport & {
  query(input: OperationalStoreQuery): Promise<readonly OperationalEvent[]>;
  deleteScope(input: {
    readonly role: OperationalStoreRole;
    readonly scopeAlias: string;
  }): Promise<OperationalScopeDeletionReceipt>;
  snapshot(input: { readonly role: OperationalStoreRole }): Promise<OperationalStoreSnapshot>;
  prune(): Promise<OperationalStoreSnapshot>;
} {
  if (!isAbsolute(options.directory)) {
    throw new Error("Durable local observability requires an absolute storage directory.");
  }
  const capacity = options.capacity ?? 10_000;
  const retentionMs = options.retentionMs ?? 7 * 86_400_000;
  const now = options.now ?? (() => new Date());
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100_000) {
    throw new Error("Durable local observability capacity must be between 1 and 100000.");
  }
  if (!Number.isInteger(retentionMs) || retentionMs < 1_000 || retentionMs > 30 * 86_400_000) {
    throw new Error(
      "Durable local observability retention must be between one second and 30 days.",
    );
  }

  const storagePath = join(options.directory, "operational-events.v1.jsonl");
  let loaded = false;
  let events: OperationalEvent[] = [];
  let droppedByCapacity = 0;
  let droppedByRetention = 0;
  let operation = Promise.resolve();

  function enqueue<T>(action: () => Promise<T>): Promise<T> {
    const next = operation.then(action, action);
    operation = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  async function persist(): Promise<void> {
    await mkdir(options.directory, { recursive: true });
    const serialized = events.map((event) => JSON.stringify(event)).join("\n");
    await writeFile(storagePath, serialized.length === 0 ? "" : `${serialized}\n`, {
      encoding: "utf8",
      flag: "w",
    });
  }

  async function ensureLoaded(): Promise<void> {
    if (loaded) return;
    await mkdir(options.directory, { recursive: true });
    try {
      const serialized = await readFile(storagePath, "utf8");
      events = serialized
        .split(/\r?\n/u)
        .filter(Boolean)
        .map((line) => parsePrivacySafeOperationalEvent(JSON.parse(line) as unknown));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      events = [];
    }
    loaded = true;
  }

  function pruneMemory(): boolean {
    const oldest = now().getTime() - retentionMs;
    const retained = events.filter((event) => Date.parse(event.occurred_at) >= oldest);
    droppedByRetention += events.length - retained.length;
    events = retained;
    if (events.length > capacity) {
      droppedByCapacity += events.length - capacity;
      events = events.slice(-capacity);
    }
    return retained.length !== events.length || droppedByRetention > 0 || droppedByCapacity > 0;
  }

  function snapshotBody(): OperationalStoreSnapshot {
    return Object.freeze({
      version: durableLocalOperationalStoreVersion,
      status: "LOCAL_DURABLE_TEST_BACKEND",
      retainedCount: events.length,
      droppedByCapacity,
      droppedByRetention,
      productionPersistence: false,
    });
  }

  async function pruneLocked(): Promise<OperationalStoreSnapshot> {
    await ensureLoaded();
    const before = events.length;
    pruneMemory();
    if (events.length !== before) await persist();
    return snapshotBody();
  }

  return Object.freeze({
    async emit(eventInput: OperationalEvent): Promise<void> {
      await enqueue(async () => {
        await ensureLoaded();
        events.push(cloneEvent(parsePrivacySafeOperationalEvent(eventInput)));
        pruneMemory();
        await persist();
      });
    },

    async query(input: OperationalStoreQuery): Promise<readonly OperationalEvent[]> {
      return enqueue(async () => {
        assertRole(input.role);
        if (input.scopeAlias && !scopeAliasPattern.test(input.scopeAlias)) {
          throw new Error("Operational store query has an invalid scope alias.");
        }
        if (input.correlationAlias && !correlationAliasPattern.test(input.correlationAlias)) {
          throw new Error("Operational store query has an invalid correlation alias.");
        }
        const kinds = input.eventKinds ?? operationalEventKindValues;
        if (kinds.some((kind) => !operationalEventKindValues.includes(kind))) {
          throw new Error("Operational store query has an unknown event kind.");
        }
        const from = parseTime(input.occurredFrom, "occurredFrom");
        const through = parseTime(input.occurredThrough, "occurredThrough");
        if (from !== undefined && through !== undefined && from > through) {
          throw new Error("Operational store query time range is inverted.");
        }
        const limit = input.limit ?? 1_000;
        if (!Number.isInteger(limit) || limit < 1 || limit > 10_000) {
          throw new Error("Operational store query limit must be between 1 and 10000.");
        }
        await ensureLoaded();
        const before = events.length;
        pruneMemory();
        if (events.length !== before) await persist();
        const allowedKinds = new Set(kinds);
        const result = events.filter((event) => {
          const occurredAt = Date.parse(event.occurred_at);
          return (
            allowedKinds.has(event.signal.event_kind) &&
            (!input.scopeAlias || event.scope_alias === input.scopeAlias) &&
            (!input.correlationAlias || event.correlation_alias === input.correlationAlias) &&
            (from === undefined || occurredAt >= from) &&
            (through === undefined || occurredAt <= through)
          );
        });
        return Object.freeze(result.slice(-limit).map((event) => Object.freeze(cloneEvent(event))));
      });
    },

    async deleteScope(input: {
      readonly role: OperationalStoreRole;
      readonly scopeAlias: string;
    }): Promise<OperationalScopeDeletionReceipt> {
      return enqueue(async () => {
        assertRole(input.role);
        if (input.role !== "PRIVACY_REVIEWER") {
          throw new Error("Only a privacy reviewer may delete scoped operational metadata.");
        }
        if (!scopeAliasPattern.test(input.scopeAlias)) {
          throw new Error("Operational scope deletion requires a valid pseudonymous alias.");
        }
        await ensureLoaded();
        const before = events.length;
        events = events.filter((event) => event.scope_alias !== input.scopeAlias);
        const deletedCount = before - events.length;
        await persist();
        return Object.freeze({
          version: durableLocalOperationalStoreVersion,
          status: "SCOPE_EVENTS_DELETED",
          deletedCount,
          retainedCount: events.length,
          productionPersistence: false,
        });
      });
    },

    async snapshot(input: {
      readonly role: OperationalStoreRole;
    }): Promise<OperationalStoreSnapshot> {
      return enqueue(async () => {
        assertRole(input.role);
        return pruneLocked();
      });
    },

    async prune(): Promise<OperationalStoreSnapshot> {
      return enqueue(pruneLocked);
    },
  });
}
