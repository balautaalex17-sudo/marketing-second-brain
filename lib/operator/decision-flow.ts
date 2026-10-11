export const decisionFlow = [
  { id: "sources", label: "Sources" },
  { id: "assumptions", label: "Assumptions" },
  { id: "knowledge", label: "Knowledge" },
  { id: "research", label: "Research" },
  { id: "opportunities", label: "Opportunities" },
  { id: "direction", label: "Direction" },
  { id: "bottlenecks", label: "Bottlenecks" },
  { id: "priorities", label: "Priorities" },
  { id: "roadmap", label: "Roadmap" },
  { id: "results", label: "Review" },
] as const;

export type DecisionStage = (typeof decisionFlow)[number]["id"] | "evidence";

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
  if (stage === "results") return `${base}/delivery?tab=review`;
  if (stage === "evidence")
    return `${base}/${businessId ? "memory" : "intelligence"}?section=knowledge&view=evidence`;
  return `${base}/${businessId ? "memory" : "intelligence"}?section=${stage}`;
}
