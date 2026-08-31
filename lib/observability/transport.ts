import { createHmac, randomUUID } from "node:crypto";

import {
  operationalDataClassification,
  operationalObservabilitySchemaVersion,
  type OperationalEvent,
  type OperationalLifecycle,
  type OperationalReferences,
  type OperationalSignal,
} from "./contracts";
import { parsePrivacySafeOperationalEvent } from "./privacy";

export interface OperationalTransport {
  emit(event: OperationalEvent): void | Promise<void>;
}

/** Default transport: validates the event and deliberately sends it nowhere. */
export const noOpOperationalTransport: OperationalTransport = Object.freeze({
  emit(): void {},
});

export interface OperationalEventContext {
  readonly correlationAlias?: string;
  readonly scopeAlias?: string;
  readonly lifecycle?: OperationalLifecycle;
  readonly references?: OperationalReferences;
}

export interface OperationalEmitter {
  emit(signal: OperationalSignal, context?: OperationalEventContext): Promise<OperationalEvent>;
}

export interface CreateOperationalEmitterOptions {
  readonly transport?: OperationalTransport;
  readonly clock?: () => string;
  readonly eventIdFactory?: () => string;
}

export function createOperationalEmitter(
  options: CreateOperationalEmitterOptions = {},
): OperationalEmitter {
  const transport = options.transport ?? noOpOperationalTransport;
  const clock = options.clock ?? (() => new Date().toISOString());
  const eventIdFactory = options.eventIdFactory ?? (() => `obs_evt_${randomUUID()}`);

  return Object.freeze({
    async emit(
      signal: OperationalSignal,
      context: OperationalEventContext = {},
    ): Promise<OperationalEvent> {
      const event = parsePrivacySafeOperationalEvent({
        schema_version: operationalObservabilitySchemaVersion,
        event_id: eventIdFactory(),
        occurred_at: clock(),
        data_classification: operationalDataClassification,
        ...(context.correlationAlias ? { correlation_alias: context.correlationAlias } : {}),
        ...(context.scopeAlias ? { scope_alias: context.scopeAlias } : {}),
        ...(context.lifecycle ? { lifecycle: context.lifecycle } : {}),
        ...(context.references ? { references: context.references } : {}),
        signal,
      });
      await transport.emit(event);
      return event;
    },
  });
}

/**
 * Creates a keyed, truncated HMAC alias. The key and raw scope identifiers are
 * never returned and must not be placed in an operational event.
 */
export function createOperationalScopeAlias(input: {
  readonly key: string;
  readonly tenantId: string;
  readonly businessId: string;
}): string {
  if (input.key.length < 32) {
    throw new Error("Operational scope aliasing requires at least 32 characters of key material.");
  }
  const digest = createHmac("sha256", input.key)
    .update(`${input.tenantId}\u0000${input.businessId}`)
    .digest("hex")
    .slice(0, 32);
  return `obs_scope_${digest}`;
}

export function createOperationalCorrelationAlias(): string {
  return `obs_corr_${randomUUID()}`;
}
