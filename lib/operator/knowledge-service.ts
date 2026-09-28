import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { loadBusinessBrief } from "./business-service";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { judgmentWorkspaceView } from "@/lib/ai-judgment/server";
import { STRATEGIST_PROMPT } from "@/lib/ai-judgment/prompts";
import { knowledgeRun, type KnowledgeAgent, type KnowledgeHubModel } from "./knowledge-hub";
import { loadExecutionWorkspace } from "@/lib/execution/service";
import { currentVersion } from "@/lib/execution/contracts";
import { executionLane } from "@/lib/execution/threads";

const definitions = [
  ["growth", "Growth orchestrator", "GO", "GROWTH_ORCHESTRATOR"],
  ["research", "Research agent", "RA", "RESEARCH_AGENT"],
  ["experiments", "Experiment designer", "ED", "EXPERIMENT_DESIGNER"],
  ["analysis", "Causal analyst", "CA", "CAUSAL_ANALYST"],
  ["knowledge", "Knowledge curator", "KC", "KNOWLEDGE_CURATOR"],
  ["memory", "Memory curator", "MC", "MEMORY_CURATOR"],
] as const;

export async function loadKnowledgeHub(businessId: string): Promise<KnowledgeHubModel> {
  const brief = await loadBusinessBrief(businessId);
  const client = await createSupabaseServerClient();
  const [lessons, workspace, roles, work] = await Promise.all([
    client
      .from("lessons")
      .select("id,title,statement,memory_state,review_status")
      .eq("business_id", businessId)
      .is("archived_at", null)
      .order("updated_at", { ascending: false }),
    judgmentWorkspaceView(businessId),
    Promise.all(
      definitions.map(async ([id, name, initials, file]): Promise<KnowledgeAgent> => {
        const instructions = await readFile(
          join(process.cwd(), "prompts", `${file}.md`),
          "utf8",
        ).catch(() => null);
        return {
          id,
          name,
          initials,
          runtime: false,
          instructions,
          description:
            instructions?.match(/## Role\s+([\s\S]*?)(?=\n##|$)/)?.[1]?.trim() ??
            "Role instructions are unavailable.",
        };
      }),
    ),
    loadExecutionWorkspace(businessId).catch(() => null),
  ]);
  return {
    brief,
    outcomes: work
      ? work.records.flatMap((record) =>
          record.results.map((result) => ({
            id: result.id,
            recordId: record.id,
            title:
              record.versions.find((version) => version.number === result.version)?.plan.title ??
              `Result for work version ${result.version}`,
            version: result.version,
            recordedAt: result.recordedAt,
            source: result.source,
            primaryOutcome: result.primaryOutcome,
            evidence: result.evidence,
            period: result.period,
            sample: result.sample,
            dataQuality: result.dataQuality,
            attributionLimitations: result.attributionLimitations,
          })),
        )
      : null,
    work: work
      ? work.records.map((record) => ({
          id: record.id,
          title: currentVersion(record).plan.title,
          objective: currentVersion(record).plan.objective,
          state: record.state,
          lane: executionLane(record),
          updatedAt: record.updatedAt,
        }))
      : null,
    agents: [
      {
        id: "strategist",
        name: "Marketing strategist",
        initials: "MS",
        runtime: true,
        description:
          "Investigates a business decision, checks its evidence, and prepares a recommendation for review.",
        instructions: STRATEGIST_PROMPT,
      },
      ...roles,
    ],
    runs: workspace.runs.flatMap((run) => {
      const item = knowledgeRun(run, businessId);
      return item ? [item] : [];
    }),
    runMessage: workspace.message,
    lessons: lessons.error
      ? null
      : (lessons.data ?? []).map((lesson) => ({
          id: lesson.id,
          title: lesson.title,
          statement: lesson.statement,
          state: lesson.memory_state,
          review: lesson.review_status,
        })),
  };
}
