import { inngest } from "@/lib/inngest/client";
import { processJudgmentTask } from "@/lib/ai-judgment/worker";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { processCreativeJob } from "@/lib/creative/worker";

export const judgmentTasks = inngest.createFunction(
  {
    id: "judgment-task-driver",
    retries: 2,
    concurrency: { limit: 1, key: "event.data.runId" },
    triggers: [{ event: "judgment/run.requested" }],
  },
  async ({ event, step }) => {
    for (let i = 0; i < 12; i++) {
      const status = await step.run(
        `judgment-task-${i}`,
        async () => (await processJudgmentTask(event.data.runId)).status,
      );
      if (status !== "active") return { status };
    }
    return { status: "bounded_driver_stopped" };
  },
);
export const creativeTasks = inngest.createFunction(
  {
    id: "creative-task-driver",
    retries: 2,
    concurrency: { limit: 1 },
    triggers: [{ event: "creative/job.requested" }],
  },
  async ({ event, step }) =>
    step.run("produce-private-creative", () => processCreativeJob(event.data.jobId)),
);

// The DB queue is the outbox: lost event delivery or a closed tab cannot lose queued work.
export const taskRecovery = inngest.createFunction(
  {
    id: "creative-judgment-recovery",
    retries: 1,
    triggers: [{ cron: "* * * * *" }],
  },
  async ({ step }) => {
    const pending = await step.run("read-persisted-task-queue", async () => {
      const client = createSupabaseAdminClient() as unknown as {
        rpc(
          name: string,
        ): Promise<{ data: { judgments: string[]; creatives: string[] }; error: unknown }>;
      };
      const result = await client.rpc("pending_creative_judgment_tasks");
      if (result.error) throw new Error("Task queue is unavailable.");
      return result.data;
    });
    const events = [
      ...pending.judgments.map((runId) => ({ name: "judgment/run.requested", data: { runId } })),
      ...pending.creatives.map((jobId) => ({ name: "creative/job.requested", data: { jobId } })),
    ];
    if (events.length) await step.sendEvent("wake-persisted-tasks", events);
    return { pending: events.length };
  },
);
