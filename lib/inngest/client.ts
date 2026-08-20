import { eventType, Inngest } from "inngest";

import { z } from "zod";

export const healthCheckEvent = eventType("app/health-check.requested", {
  schema: z.object({
    requestId: z.string().uuid(),
    triggeredAt: z.string().datetime(),
    tenantId: z.string().uuid().optional(),
  }),
});

export const inngest = new Inngest({
  id: "marketing-second-brain",
  eventKey: process.env.INNGEST_EVENT_KEY,
});
