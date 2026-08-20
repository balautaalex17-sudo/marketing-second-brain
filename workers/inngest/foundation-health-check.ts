import { logger } from "@/lib/observability/logger";
import { healthCheckEvent, inngest } from "@/lib/inngest/client";

export const foundationHealthCheck = inngest.createFunction(
  {
    id: "foundation-health-check",
    retries: 2,
    idempotency: "event.data.requestId",
    triggers: [{ event: healthCheckEvent }],
    onFailure: async ({ event, error }) => {
      logger.error("inngest.foundation_health_check.failed", {
        requestId: event.data.run_id,
        action: "app.health_check",
        errorCode: error.name,
        metadata: { functionId: event.data.function_id },
      });
    },
  },
  async ({ event, step }) => {
    return step.run("confirm-foundation-health", () => {
      logger.info("inngest.foundation_health_check.completed", {
        requestId: event.data.requestId,
        tenantId: event.data.tenantId,
        action: "app.health_check",
        metadata: { triggeredAt: event.data.triggeredAt },
      });

      return {
        idempotencyKey: event.data.requestId,
        receivedAt: event.data.triggeredAt,
        status: "ok" as const,
      };
    });
  },
);
