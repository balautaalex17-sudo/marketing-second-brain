import { inngest } from "@/lib/inngest/client";
import { processResearchWave } from "@/lib/research-engine/worker";
import { scheduleResearch } from "@/lib/research-engine/server";

export const researchMissions = inngest.createFunction(
  {
    id: "research-intelligence-mission",
    retries: 2,
    concurrency: [{ limit: 1, key: "event.data.runId" }, { limit: 4 }],
    triggers: [{ event: "research/mission.requested" }],
  },
  async ({ event, step }) => {
    for (let wave = 0; wave < 80; wave++) {
      const status = await step.run(
        `research-wave-${wave}`,
        async () => (await processResearchWave(event.data.runId)).status,
      );
      if (status !== "active") return { status };
    }
    return { status: "bounded_driver_stopped" };
  },
);
export const researchRefresh = inngest.createFunction(
  {
    id: "research-intelligence-refresh",
    retries: 1,
    concurrency: { limit: 1 },
    triggers: [{ cron: "*/5 * * * *" }],
  },
  async ({ step }) => {
    const result = await step.run("refresh-and-recover-research", scheduleResearch);
    if (result.pending.length)
      await step.sendEvent(
        "wake-research",
        result.pending.map((runId) => ({ name: "research/mission.requested", data: { runId } })),
      );
    return {
      active: result.pending.length,
      started: result.started.length,
      unavailable: result.unavailable.length,
    };
  },
);
