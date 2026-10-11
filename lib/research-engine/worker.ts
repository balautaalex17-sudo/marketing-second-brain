import "server-only";
import type { ModelRoute, Evidence } from "@/lib/ai-judgment/contracts";
import type { JudgmentProvider } from "@/lib/ai-judgment/provider";
import { configuredAgentProvider, createAccountProvider } from "@/lib/agent-connections/provider";
import { advancePhase, executeWave, reserveWave, mergeResearchEvidence, stop } from "./engine";
import type { ResearchRun } from "./contracts";
import { mutateResearch, readWorkerRun } from "./storage";
import { retrieveResearchSources } from "./sources";
import { buildResearchContext } from "./context";

export interface ResearchStore {
  read(id: string): Promise<ResearchRun>;
  claim(run: ResearchRun, lease: string): Promise<ResearchRun>;
  save(run: ResearchRun, lease: string, release: boolean): Promise<ResearchRun>;
}
const store: ResearchStore = {
  read: readWorkerRun,
  claim: (run, lease) => mutateResearch("claim", run, run.id, run.revision, lease),
  save: (run, lease, release) =>
    mutateResearch(release ? "finish" : "checkpoint", run, run.id, run.revision, lease, run),
};
export function researchRoutes() {
  return [configuredAgentProvider("chatgpt"), configuredAgentProvider("claude")].flatMap(
    (c) => c?.routes ?? [],
  );
}
export async function processResearchWave(
  id: string,
  deps?: {
    store: ResearchStore;
    routes: ModelRoute[];
    provider: (route: ModelRoute) => JudgmentProvider;
    retrieve?: (
      run: ResearchRun,
      urls: string[],
      authorize: () => Promise<void>,
    ) => Promise<Evidence[]>;
    now?: () => string;
  },
) {
  const persistence = deps?.store ?? store;
  let run = await persistence.read(id);
  if (run.status !== "active") return run;
  const routes = deps?.routes ?? researchRoutes();
  const lease = crypto.randomUUID();
  run = await persistence.claim(run, lease);
  if (run.status !== "active") return run;
  const authorize = async () => {
    const current = await persistence.read(id);
    if (current.status !== "active") throw new Error("Research authorization changed.");
  };
  const now = deps?.now ?? (() => new Date().toISOString());
  try {
    if (!deps && run.phase === "investigate" && run.refinementRound > 0) {
      const question = run.tasks.find((t) => t.id === `followup-${run.refinementRound}`)?.question;
      const refreshed = await buildResearchContext(run.actorId, run.businessId, question);
      // Preserve the pinned source versions. Reuse identical IDs instead of rewriting receipts.
      mergeResearchEvidence(
        run,
        refreshed.context.evidence.filter(
          (e) => !run.context.evidence.some((old) => old.id === e.id),
        ),
      );
    }
    const urls = run.tasks
      .filter((t) => t.phase === run.phase && t.status === "pending")
      .slice(0, run.policy.concurrency)
      .flatMap((t) => t.sourceUrls);
    if (urls.length) {
      try {
        mergeResearchEvidence(
          run,
          await (deps?.retrieve ?? retrieveResearchSources)(run, urls, authorize),
        );
      } catch {
        run.gaps.push(
          "A requested public source could not be retrieved. Its claims remain unverified; inspect the permitted sources.",
        );
      }
    }
    run = reserveWave(run, routes, now());
    run = await persistence.save(run, lease, run.status !== "active");
    if (run.status !== "active") return run;
    run = await executeWave(run, {
      authorize,
      now,
      provider:
        deps?.provider ??
        ((route) =>
          createAccountProvider(
            { tenantId: run.tenantId, actorId: run.actorId },
            route.provider === "openai" ? "chatgpt" : "claude",
          )),
    });
    run = advancePhase(run, routes);
    return await persistence.save(run, lease, true);
  } catch (error) {
    // Failure after reservation can be billable. Retain the hold instead of repeating a call.
    const uncertain = run.tasks.some((t) => t.status === "running");
    stop(
      run,
      uncertain ? "external_outcome_unknown" : "unavailable",
      error instanceof Error ? error.message : "Research dependency is unavailable.",
    );
    return persistence.save(run, lease, true);
  }
}
