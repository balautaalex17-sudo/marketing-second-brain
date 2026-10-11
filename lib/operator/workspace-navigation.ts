export const strategyTitles = {
  focus: "Overview",
  direction: "Direction",
  bottlenecks: "Growth Constraints",
  priorities: "Priorities",
  roadmap: "Roadmap",
} as const;
export const researchTitles = {
  research: "Research",
  market: "Market Intelligence",
  customers: "Customer Insights",
  competitors: "Competitive Analysis",
  opportunities: "Opportunities",
} as const;
export const executionTitles = {
  work: "Production",
  experiments: "Experiments",
  campaigns: "Campaigns",
  creative: "Creative Assets",
  live: "Live Operations",
  review: "Performance",
  learnings: "Insights",
  decisions: "Decision Review",
} as const;
export const researchViews = [
  { id: "research", label: "Briefing" },
  { id: "market", label: "Market" },
  { id: "customers", label: "Customers" },
  { id: "competitors", label: "Competitors" },
  { id: "opportunities", label: "Opportunities" },
  { id: "gaps", label: "Gaps" },
] as const;
// Keep supporting views as deep links while Research exposes only its current scope.
export const researchNavigationViews = researchViews.filter(
  (view): boolean => view.id === "market" || view.id === "competitors",
);
export const executionGroups = [
  {
    id: "work",
    label: "Production",
    views: [
      { id: "work", label: "Work Queue" },
      { id: "campaigns", label: "Campaigns" },
      { id: "creative", label: "Creative Assets" },
      { id: "live", label: "Live Operations" },
    ],
  },
  { id: "experiments", label: "Experiments", views: [{ id: "experiments", label: "Experiments" }] },
  {
    id: "review",
    label: "Performance",
    views: [
      { id: "review", label: "Results" },
      { id: "learnings", label: "Insights" },
      { id: "decisions", label: "Decision Review" },
    ],
  },
] as const;
export function executionGroupForView(view: string | null) {
  return (
    executionGroups.find((group) => group.views.some((item) => item.id === view)) ??
    executionGroups[0]
  );
}
export const knowledgeViews = [
  { id: "claims", label: "Reviewed Claims", section: "knowledge" },
  { id: "evidence", label: "Evidence Library", section: "evidence" },
  { id: "sources", label: "Source Library", section: "sources" },
  { id: "graph", label: "Knowledge Map", section: "graph" },
] as const;
export type WorkspaceArea = "intelligence" | "strategy" | "execution";
export type WorkspaceDestination = {
  id: string;
  label: string;
  route: "memory" | "research" | "strategy" | "delivery";
  view: string;
};
export const workspaceAreas: {
  id: WorkspaceArea;
  label: string;
  description: string;
  icon: string;
  items: WorkspaceDestination[];
}[] = [
  {
    id: "intelligence",
    label: "Intelligence",
    description: "Research and learning",
    icon: "graph",
    items: [
      { id: "research", label: "Research", route: "research", view: "research" },
      { id: "assumptions", label: "Assumptions", route: "memory", view: "assumptions" },
      { id: "knowledge", label: "Knowledge", route: "memory", view: "knowledge" },
    ],
  },
  {
    id: "strategy",
    label: "Strategy",
    description: "Direction and priorities",
    icon: "fit",
    items: [
      { id: "focus", label: strategyTitles.focus, route: "strategy", view: "focus" },
      { id: "direction", label: strategyTitles.direction, route: "strategy", view: "direction" },
      {
        id: "opportunities",
        label: researchTitles.opportunities,
        route: "research",
        view: "opportunities",
      },
      { id: "priorities", label: strategyTitles.priorities, route: "strategy", view: "priorities" },
      { id: "roadmap", label: strategyTitles.roadmap, route: "strategy", view: "roadmap" },
    ],
  },
  {
    id: "execution",
    label: "Execution",
    description: "Delivery and results",
    icon: "orders",
    items: executionGroups.map(({ id, label }) => ({
      id,
      label,
      route: "delivery",
      view: id,
    })),
  },
];
export function workspaceDestinationHref(
  item: WorkspaceDestination,
  businessId?: string,
  cycle?: string,
) {
  const base = businessId ? `/app/businesses/${businessId}` : "/preview";
  const route = item.route === "memory" && !businessId ? "intelligence" : item.route;
  const params = new URLSearchParams({ [item.route === "memory" ? "section" : "tab"]: item.view });
  if (cycle) params.set("cycle", cycle);
  return `${base}/${route}?${params}`;
}
export function workspaceActiveDestination({
  planning,
  researching,
  delivery,
  section,
  tab,
  researchArea = false,
}: {
  planning: boolean;
  researching: boolean;
  delivery: boolean;
  section: string;
  tab: string | null;
  researchArea?: boolean;
}) {
  if (delivery) return executionGroupForView(tab).id;
  if (planning) {
    if (tab === "bottlenecks") return "direction";
    return tab && Object.hasOwn(strategyTitles, tab) ? tab : "focus";
  }
  if (researching) return tab === "opportunities" && !researchArea ? "opportunities" : "research";
  if (section === "assumptions") return "assumptions";
  if (section === "gaps") return "research";
  return "knowledge";
}
