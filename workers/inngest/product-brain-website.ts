import { inngest, productBrainWebsiteIngestionEvent } from "@/lib/inngest/client";
import {
  createSupabaseWebsiteWorkerAdapter,
  processProductBrainWebsiteIngestion,
} from "@/lib/product-brain/website-worker-service";

/**
 * Durable website ingestion. The event carries only a run ID; all URL,
 * attestation, page-limit, and prior-version data comes from the claimed run.
 */
export const productBrainWebsiteIngestion = inngest.createFunction(
  {
    id: "product-brain-website-ingestion",
    retries: 3,
    idempotency: "event.data.runId",
    triggers: [{ event: productBrainWebsiteIngestionEvent }],
    onFailure: async ({ event }) => {
      // Inngest invokes onFailure only after retries are exhausted. A terminal
      // failure is recorded through the narrow worker adapter, never a table
      // write with the service-role client.
      const originalEvent = event.data.event;
      const runId =
        originalEvent && typeof originalEvent === "object" && "data" in originalEvent
          ? (originalEvent as { data?: { runId?: string } }).data?.runId
          : undefined;
      if (!runId) return;
      await createSupabaseWebsiteWorkerAdapter()
        .finish(runId, "FAILED", "WEBSITE_INGESTION_FAILED")
        .catch(() => undefined);
    },
  },
  async ({ event, step }) =>
    step.run("process-product-brain-website", () =>
      processProductBrainWebsiteIngestion(event.data.runId),
    ),
);
