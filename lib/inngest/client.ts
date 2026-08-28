import { eventType, Inngest } from "inngest";

import { z } from "zod";

export const healthCheckEvent = eventType("app/health-check.requested", {
  schema: z.object({
    requestId: z.string().uuid(),
    triggeredAt: z.string().datetime(),
    tenantId: z.string().uuid().optional(),
  }),
});

/** A durable Product Brain run is the only payload sent to the website worker. */
export const productBrainWebsiteIngestionEvent = eventType(
  "product-brain/website-ingestion.requested",
  {
    schema: z.object({
      runId: z.string().uuid(),
    }),
  },
);

// Short alias for callers that do not need the Product Brain namespace.
export const websiteIngestionEvent = productBrainWebsiteIngestionEvent;

export const inngest = new Inngest({
  id: "marketing-second-brain",
  eventKey: process.env.INNGEST_EVENT_KEY,
});
