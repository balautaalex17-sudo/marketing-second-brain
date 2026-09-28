export const decisionFlow = [
  { id: "sources", label: "Sources" },
  { id: "evidence", label: "Evidence" },
  { id: "assumptions", label: "Assumptions" },
  { id: "knowledge", label: "Knowledge" },
  { id: "research", label: "Research" },
  { id: "opportunities", label: "Opportunities" },
  { id: "direction", label: "Direction" },
  { id: "bottlenecks", label: "Bottlenecks" },
  { id: "priorities", label: "Priorities" },
  { id: "roadmap", label: "Roadmap" },
  { id: "results", label: "Results" },
] as const;

export type DecisionStage = (typeof decisionFlow)[number]["id"];

export function decisionStageHref(stage: DecisionStage, businessId?: string, cycle?: string) {
  const base = businessId ? `/app/businesses/${businessId}` : "/preview";
  if (["research", "opportunities"].includes(stage)) {
    const query = new URLSearchParams({ tab: stage });
    if (cycle) query.set("cycle", cycle);
    return `${base}/research?${query}`;
  }
  if (["direction", "bottlenecks", "priorities", "roadmap"].includes(stage)) {
    const query = new URLSearchParams({ tab: stage });
    if (cycle) query.set("cycle", cycle);
    return `${base}/strategy?${query}`;
  }
  if (stage === "results" && businessId) return `${base}/execution?area=results`;
  return `${base}/${businessId ? "memory" : "intelligence"}?section=${stage}`;
}
