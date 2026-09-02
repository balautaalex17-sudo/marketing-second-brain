import { describe, expect, it, vi } from "vitest";

import type { OperationalSignal, OperationalTransport } from "@/lib/observability";
import {
  OperationalPrivacyError,
  createOperationalEmitter,
  createOperationalScopeAlias,
  errorReporter,
  logger,
  parsePrivacySafeOperationalEvent,
  projectContextBuildStatus,
  projectTenantAccessDenialStatus,
  redactRejectedOperationalInput,
  summarizeOperationalRejection,
} from "@/lib/observability";

const fixedClock = () => "2026-08-30T10:00:00.000Z";
const fixedEventId = () => "obs_evt_1234567890abcdef";

describe("privacy-safe operational transport", () => {
  it("uses a no-op transport by default and returns a validated event", async () => {
    const emitter = createOperationalEmitter({ clock: fixedClock, eventIdFactory: fixedEventId });
    const event = await emitter.emit(
      projectContextBuildStatus({
        status: "SUCCEEDED",
        durationMs: 15,
        includedRecordCount: 4,
        omittedRecordCount: 1,
        routePlanState: "MATCHED",
      }),
      { correlationAlias: "obs_corr_1234567890abcdef" },
    );

    expect(event).toMatchObject({
      schema_version: "operational-observability.v1",
      data_classification: "INTERNAL_OPERATIONAL_METADATA",
      signal: { event_kind: "CONTEXT_BUILD", status: "SUCCEEDED" },
    });
  });

  it("injects a provider-neutral transport only after privacy validation", async () => {
    const emit = vi.fn<OperationalTransport["emit"]>();
    const emitter = createOperationalEmitter({
      transport: { emit },
      clock: fixedClock,
      eventIdFactory: fixedEventId,
    });

    await emitter.emit(
      projectContextBuildStatus({
        status: "BLOCKED",
        durationMs: 20,
        includedRecordCount: 0,
        omittedRecordCount: 7,
        routePlanState: "MISSING",
        reasonCode: "ROUTE_PLAN_MISSING",
      }),
    );

    expect(emit).toHaveBeenCalledOnce();
    expect(emit.mock.calls[0]?.[0].signal).toMatchObject({
      event_kind: "CONTEXT_BUILD",
      reason_code: "ROUTE_PLAN_MISSING",
    });
  });

  it.each([
    ["website content", { html: "private page body" }],
    ["secret", { access_token: "secret-value" }],
    ["identity", { tenant_id: "2b76a080-45e2-4d52-ab5e-4f648054b1df" }],
    ["customer payload", { payload: { order: "private" } }],
    ["free-form error", { error_message: "private provider response" }],
  ])("rejects forbidden %s before transport", async (_label, forbiddenField) => {
    const emit = vi.fn<OperationalTransport["emit"]>();
    const emitter = createOperationalEmitter({
      transport: { emit },
      clock: fixedClock,
      eventIdFactory: fixedEventId,
    });
    const signal = {
      ...projectContextBuildStatus({
        status: "SUCCEEDED",
        durationMs: 1,
        includedRecordCount: 1,
        omittedRecordCount: 0,
        routePlanState: "MATCHED",
      }),
      ...forbiddenField,
    } as unknown as OperationalSignal;

    await expect(emitter.emit(signal)).rejects.toBeInstanceOf(OperationalPrivacyError);
    expect(emit).not.toHaveBeenCalled();
  });

  it("redacts rejected input for local diagnostics without making it emit-worthy", () => {
    expect(
      redactRejectedOperationalInput({
        signal: { html: "private", error_message: "private", status: "FAILED" },
      }),
    ).toEqual({
      signal: {
        html: "[REDACTED:FORBIDDEN_OPERATIONAL_DATA]",
        error_message: "[REDACTED:FORBIDDEN_OPERATIONAL_DATA]",
        status: "FAILED",
      },
    });
  });

  it("summarizes validation failures without copying rejected values", () => {
    let rejection: unknown;
    try {
      parsePrivacySafeOperationalEvent({ tenant_id: "private-tenant" });
    } catch (error) {
      rejection = error;
    }

    expect(summarizeOperationalRejection(rejection)).toEqual({
      code: "OPERATIONAL_EVENT_REJECTED",
      issue_count: 1,
      issue_codes: ["FORBIDDEN_OPERATIONAL_FIELD"],
    });
  });

  it("creates stable keyed scope aliases without exposing raw tenant or business IDs", () => {
    const input = {
      key: "a-private-observability-alias-key-with-more-than-32-characters",
      tenantId: "tenant-raw-id",
      businessId: "business-raw-id",
    };
    const alias = createOperationalScopeAlias(input);

    expect(alias).toMatch(/^obs_scope_[a-f0-9]{32}$/);
    expect(alias).toBe(createOperationalScopeAlias(input));
    expect(alias).not.toContain(input.tenantId);
    expect(alias).not.toBe(
      createOperationalScopeAlias({ ...input, businessId: "another-business-raw-id" }),
    );
  });

  it("forbids scope aliases on cross-tenant denial events", async () => {
    const emitter = createOperationalEmitter({ clock: fixedClock, eventIdFactory: fixedEventId });
    await expect(
      emitter.emit(
        projectTenantAccessDenialStatus({
          boundary: "DATABASE_RLS",
          attemptedOperation: "READ",
          reasonCode: "CROSS_TENANT_SCOPE_DENIED",
        }),
        { scopeAlias: "obs_scope_1234567890abcdef1234567890abcdef" },
      ),
    ).rejects.toThrow(/cannot identify either involved scope/u);
  });

  it("hardens the compatibility logger without changing its caller interface", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    logger.info("raw private website text", {
      requestId: "raw-request-id",
      tenantId: "raw-tenant-id",
      userId: "raw-user-id",
      metadata: { html: "private body", value: "private body under generic key", safeCount: 2 },
      injectedPrivateField: "must-not-survive",
    } as never);

    const serialized = String(log.mock.calls[0]?.[0]);
    expect(JSON.parse(serialized)).toMatchObject({
      message: "application.error.redacted",
      requestId: "[REDACTED]",
      tenantId: "[REDACTED]",
      userId: "[REDACTED]",
      metadata: { html: "[REDACTED]", value: "[REDACTED]", safeCount: 2 },
    });
    expect(serialized).not.toContain("private body");
    expect(serialized).not.toContain("generic key");
    expect(serialized).not.toContain("raw-tenant-id");
    expect(serialized).not.toContain("injectedPrivateField");
    expect(serialized).not.toContain("must-not-survive");
    log.mockRestore();
  });

  it("reports exception type without logging raw exception text", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    errorReporter.capture(new TypeError("private customer payload appeared here"));

    const serialized = String(log.mock.calls[0]?.[0]);
    expect(JSON.parse(serialized)).toMatchObject({
      message: "application.error.captured",
      errorCode: "TypeError",
    });
    expect(serialized).not.toContain("private customer payload appeared here");
    log.mockRestore();
  });
});
