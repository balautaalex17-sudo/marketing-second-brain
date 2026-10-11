import type { ResearchTarget } from "./activity";

export const OVERVIEW_PATH = "/preview/overview";

export type OverviewSection = "overview" | "market" | "customers" | "competitors";

/** Switch the visible section without discarding the investigation or research filters. */
export function overviewSectionHref(
  section: OverviewSection,
  params?: Pick<URLSearchParams, "toString">,
) {
  const query = new URLSearchParams(params?.toString());
  if (section === "overview") query.delete("tab");
  else query.set("tab", section);
  return query.size ? `${OVERVIEW_PATH}?${query}` : OVERVIEW_PATH;
}

/** Include the selected object so copied links and new tabs retain research context. */
export function researchTargetHref(target: ResearchTarget, selectedBranchId?: string) {
  const query = new URLSearchParams({ id: target.investigationId, view: target.view });
  if (target.view === "Sources" && target.objectId) query.set("source", target.objectId);
  if (target.view === "Sources" && selectedBranchId) query.set("branch", selectedBranchId);
  if (target.view === "Research Plan") {
    query.set("planView", "Outline");
    if (target.objectId) query.set("branch", target.objectId);
    if (target.focus) query.set("requirement", target.focus);
    if (target.proposalId) query.set("review", target.proposalId);
  }
  if ((target.view === "Brief" || target.view === "Sources") && target.focus)
    query.set("focus", target.focus);
  return `${OVERVIEW_PATH}?${query}`;
}

/** Keep saved investigation and view links when an older route forwards to Overview. */
export function overviewHref(params: Record<string, string | string[] | undefined>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    for (const entry of Array.isArray(value) ? value : value === undefined ? [] : [value])
      query.append(key, entry);
  }
  return query.size ? `${OVERVIEW_PATH}?${query}` : OVERVIEW_PATH;
}
