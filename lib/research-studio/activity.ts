import type { ActivityEvent, Investigation, StudioWorkspace } from "./model";

export type AttentionState = "Needs input" | "Ready for review" | "Blocked";
export type ResearchTarget = {
  investigationId: string;
  view: "Brief" | "Research Plan" | "Sources";
  objectId?: string;
  focus?: string;
  proposalId?: string;
};
export type InboxItem = {
  id: string;
  investigationId: string;
  investigation: string;
  state: AttentionState;
  title: string;
  reason: string;
  context: string;
  action: "Answer" | "Inspect" | "Review";
  at: string;
  target: ResearchTarget;
};
export type HistoryEvent = Omit<ActivityEvent, "kind"> & {
  kind: ActivityEvent["kind"] | "revision.recorded" | "record.updated";
  investigationId: string;
  investigation: string;
  reconstructed: boolean;
  target: ResearchTarget;
};
export type InvestigationRecord = {
  id: string;
  title: string;
  objective: string;
  state: "Draft" | "Saved plan";
  scope: string;
  type: string;
  createdAt: string | null;
  updatedAt: string;
  latest: HistoryEvent | undefined;
  attention: InboxItem[];
};
export const validDate = (at: string | null | undefined) => !!at && Number.isFinite(Date.parse(at));
export function dateKey(at: string | Date, timeZone?: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone,
  }).formatToParts(new Date(at));
  return ["year", "month", "day"].map((k) => parts.find((p) => p.type === k)?.value).join("-");
}
export function timestamp(at: string | null, full = false, timeZone?: string) {
  if (!validDate(at)) return "Not recorded";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    ...(full ? { year: "numeric", second: "2-digit", timeZoneName: "short" as const } : {}),
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(new Date(at!));
}
export function age(at: string, now = new Date()) {
  if (!validDate(at)) return "Time not recorded";
  const minutes = Math.max(0, Math.floor((now.getTime() - Date.parse(at)) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  return `${Math.floor(minutes / 1440)}d ago`;
}

/** The condition is the authority. There is no dismissed/resolved flag to drift out of sync. */
export function investigationInbox(item: Investigation): InboxItem[] {
  const items: InboxItem[] = [];
  const add = (
    key: string,
    state: AttentionState,
    title: string,
    reason: string,
    action: InboxItem["action"],
    target: Omit<ResearchTarget, "investigationId">,
    context: string,
  ) =>
    items.push({
      id: `${item.id}:${key}`,
      investigationId: item.id,
      investigation: item.brief.title || "Untitled investigation",
      state,
      title,
      reason,
      context,
      action,
      at: item.updatedAt,
      target: { ...target, investigationId: item.id },
    });
  if (!item.brief.objective.trim())
    add(
      "objective",
      "Needs input",
      "Define the research objective",
      "The brief needs a clear question before an outline can be created.",
      "Answer",
      { view: "Brief", focus: "brief" },
      "Research brief",
    );
  if (!item.protocol.population.trim())
    add(
      "population",
      "Needs input",
      "Confirm target population",
      "Specify who this research covers in Scope & population.",
      "Answer",
      { view: "Brief", focus: "st-protocol-scope" },
      "Missing research scope",
    );
  for (const branch of item.plan.branches) {
    if (!branch.question.trim())
      add(
        `question:${branch.id}`,
        "Needs input",
        "Define the research question",
        `${branch.title || "Untitled branch"} has no primary question.`,
        "Answer",
        { view: "Research Plan", objectId: branch.id, focus: "questions" },
        branch.title,
      );
    if (!branch.corroboration.trim() || !branch.contradictions.trim() || !branch.quality.trim())
      add(
        `validation:${branch.id}`,
        "Needs input",
        "Complete validation requirements",
        `${branch.title} needs corroboration, contradiction handling and quality criteria.`,
        "Answer",
        { view: "Research Plan", objectId: branch.id, focus: "validation" },
        branch.title,
      );
  }
  const required = new Set([
    ...item.brief.referenceIds,
    ...item.plan.branches.flatMap((b) => b.sourceIds),
  ]);
  for (const source of item.plan.sources.filter((s) => required.has(s.id))) {
    const blocked = /restricted|denied|unavailable|inaccessible/i.test(source.access);
    const awaiting = /permission required|awaiting|pending/i.test(source.access);
    if (blocked || awaiting)
      add(
        `source:${source.id}`,
        blocked ? "Blocked" : "Needs input",
        blocked ? "Resolve source access" : "Confirm source access",
        `${source.title}: ${source.access}. This reference is required by the research.`,
        "Inspect",
        { view: "Sources", objectId: source.id },
        awaiting ? "Awaiting source access" : "Required source restricted",
      );
  }
  for (const proposal of item.proposals.filter((p) => p.status === "Pending")) {
    const current =
      proposal.baseRevision === item.revision &&
      item.plan.branches.some((b) => b.id === proposal.branchId);
    add(
      `proposal:${proposal.id}`,
      current ? "Ready for review" : "Needs input",
      current ? "Review planning proposal" : "Refresh planning proposal",
      current
        ? `${proposal.title}. Review the proposed changes before applying them.`
        : "The plan changed after this proposal. Inspect it and request a fresh proposal.",
      current ? "Review" : "Inspect",
      { view: "Research Plan", objectId: proposal.branchId, proposalId: proposal.id },
      "Local planning proposal",
    );
  }
  return items;
}
const attentionPriority: Record<AttentionState, number> = {
  Blocked: 0,
  "Needs input": 1,
  "Ready for review": 2,
};
const sortAttention = (a: InboxItem, b: InboxItem) =>
  attentionPriority[a.state] - attentionPriority[b.state] ||
  (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0) ||
  a.id.localeCompare(b.id);
export function selectInbox(workspace: StudioWorkspace) {
  return workspace.investigations.flatMap(investigationInbox).sort(sortAttention);
}

export function investigationActivity(item: Investigation): HistoryEvent[] {
  const events: HistoryEvent[] = item.activity
    .filter((e) => validDate(e.at))
    .map((e) => ({
      ...e,
      id: `${item.id}:${e.id}`,
      investigationId: item.id,
      investigation: item.brief.title || "Untitled investigation",
      reconstructed: false,
      target: {
        investigationId: item.id,
        view: e.view,
        objectId: e.objectId,
        focus: e.focus,
        ...(e.kind.startsWith("proposal.")
          ? {
              proposalId: e.objectId,
              objectId: item.proposals.find((p) => p.id === e.objectId)?.branchId,
            }
          : {}),
      },
    }));
  const firstKnownRevision = item.activity.length
    ? Math.min(...item.activity.map((e) => e.fromRevision))
    : Infinity;
  // Old undo checkpoints prove a revision was recorded, not an approval, source retrieval or run.
  for (const revision of item.history.filter(
    (r) => r.number < firstKnownRevision && validDate(r.at),
  ))
    events.push({
      id: `${item.id}:checkpoint:${revision.id}`,
      at: revision.at,
      kind: "revision.recorded",
      title: `Revision ${revision.number} recorded`,
      object: "Research plan",
      objectId: item.id,
      view: "Research Plan",
      focus: "",
      revision: revision.number,
      fromRevision: revision.number,
      checkpointId: revision.id,
      changes: [],
      investigationId: item.id,
      investigation: item.brief.title || "Untitled investigation",
      reconstructed: true,
      target: { investigationId: item.id, view: "Research Plan" },
    });
  if (!item.activity.length && validDate(item.updatedAt))
    events.push({
      id: `${item.id}:record:${item.revision}:${item.updatedAt}`,
      at: item.updatedAt,
      kind: "record.updated",
      title: "Local research record updated",
      object: item.plan.branches.length ? "Research plan" : "Research brief",
      objectId: item.id,
      view: item.plan.branches.length ? "Research Plan" : "Brief",
      focus: "",
      revision: item.revision,
      fromRevision: item.revision,
      checkpointId: "",
      changes: [],
      investigationId: item.id,
      investigation: item.brief.title || "Untitled investigation",
      reconstructed: true,
      target: {
        investigationId: item.id,
        view: item.plan.branches.length ? "Research Plan" : "Brief",
      },
    });
  return events.reverse().sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}
export function selectActivity(workspace: StudioWorkspace) {
  return workspace.investigations
    .flatMap(investigationActivity)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}
export function selectInvestigations(workspace: StudioWorkspace): InvestigationRecord[] {
  return workspace.investigations.map((item) => ({
    id: item.id,
    title: item.brief.title || "Untitled investigation",
    objective: item.brief.objective,
    state: item.plan.branches.length ? "Saved plan" : "Draft",
    scope: [item.protocol.population || "Population undefined", item.protocol.geography]
      .filter(Boolean)
      .join(" · "),
    type: item.protocol.approach,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    latest: investigationActivity(item)[0],
    attention: investigationInbox(item).sort(sortAttention),
  }));
}
export type HistoryFilters = {
  query: string;
  state: string;
  scope: string;
  type: string;
  from: string;
  to: string;
  sort: "updated-desc" | "updated-asc" | "created-desc" | "created-asc";
};
export const defaultHistoryFilters: HistoryFilters = {
  query: "",
  state: "All",
  scope: "",
  type: "",
  from: "",
  to: "",
  sort: "updated-desc",
};
export function filterInvestigations(records: InvestigationRecord[], filters: HistoryFilters) {
  const query = filters.query.trim().toLocaleLowerCase();
  const [column, direction] = filters.sort.split("-");
  return records
    .filter((r) => {
      const state =
        filters.state === "All" ||
        (filters.state === "Drafts" && r.state === "Draft") ||
        (filters.state === "Saved plans" && r.state === "Saved plan") ||
        r.attention.some((a) => a.state === filters.state);
      const date = validDate(r.updatedAt) ? dateKey(r.updatedAt) : "";
      return (
        state &&
        `${r.title} ${r.objective} ${r.scope} ${r.type} ${r.latest?.title || ""}`
          .toLocaleLowerCase()
          .includes(query) &&
        (!filters.scope || r.scope === filters.scope) &&
        (!filters.type || r.type === filters.type) &&
        (!filters.from || (!!date && date >= filters.from)) &&
        (!filters.to || (!!date && date <= filters.to))
      );
    })
    .sort((a, b) => {
      const av = column === "created" ? a.createdAt : a.updatedAt,
        bv = column === "created" ? b.createdAt : b.updatedAt;
      if (!validDate(av)) return validDate(bv) ? 1 : a.id.localeCompare(b.id);
      if (!validDate(bv)) return -1;
      return (
        (Date.parse(av!) - Date.parse(bv!)) * (direction === "asc" ? 1 : -1) ||
        a.id.localeCompare(b.id)
      );
    });
}
export function groupActivity(events: HistoryEvent[], now = new Date(), timeZone?: string) {
  const todayKey = dateKey(now, timeZone);
  const [year, month, day] = todayKey.split("-").map(Number);
  // Move by calendar date in the displayed timezone, including daylight-saving changes.
  const yesterdayKey = dateKey(new Date(Date.UTC(year, month - 1, day - 1)), "UTC");
  const groups = new Map<string, HistoryEvent[]>();
  for (const event of events) {
    const key = dateKey(event.at, timeZone);
    const label = key === todayKey ? "Today" : key === yesterdayKey ? "Yesterday" : "Earlier";
    groups.set(label, [...(groups.get(label) || []), event]);
  }
  return [...groups].map(([label, items]) => ({ label, items }));
}
