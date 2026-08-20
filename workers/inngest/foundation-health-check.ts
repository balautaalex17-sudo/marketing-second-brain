import { logger } from "@/lib/observability/logger";
import { healthCheckEvent, inngest } from "@/lib/inngest/client";

export const foundationHealthCheck = inngest.createFunction(
  {
    id: "foundation-health-check",
    retries: 2,
    idempotency: "event.data.requestId",
    triggers: [{ event: healthCheckEvent }],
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
