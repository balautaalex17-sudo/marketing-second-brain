import type { ActivityEvent, Investigation } from "./model";

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const value = (v: unknown): string => {
  if (Array.isArray(v)) return v.map(value).join(", ").slice(0, 1200);
  if (v && typeof v === "object") {
    if ("text" in v) return String(v.text);
    return JSON.stringify(v).slice(0, 1200);
  }
  return String(v ?? "").slice(0, 1200);
};
const fieldName = (key: string) =>
  ({
    population: "Target population",
    geography: "Geography",
    sourceTypes: "Required source types",
    requiredTypes: "Required source types",
    sourceIds: "Assigned sources",
    permissions: "Access requirements",
    question: "Primary question",
    corroboration: "Corroboration",
    contradictions: "Contradiction checks",
    objective: "Objective",
    title: "Title",
    access: "Access permissions",
    evidenceRequirements: "Evidence requirements",
  })[key] || key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());

/** Record differences in research data, never navigation, typing in chat, or inferred execution. */
export function changeEvents(
  before: Investigation,
  after: Investigation,
  at: string,
  checkpointId = "",
) {
  const events: ActivityEvent[] = [];
  const add = (
    kind: ActivityEvent["kind"],
    title: string,
    object: string,
    objectId: string,
    view: ActivityEvent["view"],
    changes: ActivityEvent["changes"] = [],
    focus = "",
  ) =>
    events.push({
      id: crypto.randomUUID(),
      at,
      kind,
      title,
      object,
      objectId,
      view,
      focus,
      revision: after.revision,
      fromRevision: before.revision,
      checkpointId,
      changes,
    });
  const diff = (a: Record<string, unknown>, b: Record<string, unknown>) =>
    Object.keys(b)
      .filter((k) => k !== "id" && !same(a[k], b[k]))
      .map((k) => ({ field: fieldName(k), before: value(a[k]), after: value(b[k]) }));
  if (before.brief.title !== after.brief.title)
    add(
      "investigation.renamed",
      "Investigation renamed",
      "Research brief",
      after.id,
      "Brief",
      diff({ title: before.brief.title }, { title: after.brief.title }),
    );
  if (before.brief.objective !== after.brief.objective)
    add(
      "objective.edited",
      "Objective edited",
      "Research brief",
      after.id,
      "Brief",
      diff({ objective: before.brief.objective }, { objective: after.brief.objective }),
      "brief",
    );
  else if (!same(before.brief.document, after.brief.document))
    add("brief.edited", "Research brief edited", "Research brief", after.id, "Brief", [], "brief");
  const protocolKeys = Object.keys(after.protocol).filter(
    (k) =>
      !same(
        before.protocol[k as keyof typeof before.protocol],
        after.protocol[k as keyof typeof after.protocol],
      ),
  );
  if (protocolKeys.length) {
    const scope = protocolKeys.every((k) =>
      [
        "population",
        "geography",
        "segments",
        "timeframe",
        "startDate",
        "endDate",
        "languages",
        "exclusions",
      ].includes(k),
    );
    const source = protocolKeys.some((k) =>
      ["sourceTypes", "permissions", "includedDomains", "excludedDomains", "freshness"].includes(k),
    );
    add(
      source ? "source.requirement" : scope ? "scope.changed" : "protocol.updated",
      source
        ? "Source requirement changed"
        : scope
          ? "Research scope changed"
          : "Research protocol updated",
      "Research protocol",
      after.id,
      "Brief",
      diff(before.protocol, after.protocol),
      scope ? "st-protocol-scope" : source ? "st-protocol-sources" : "rp-title",
    );
  }
  for (const branch of after.plan.branches) {
    const previous = before.plan.branches.find((b) => b.id === branch.id);
    if (!previous)
      add(
        "branch.created",
        "Research branch created",
        branch.title,
        branch.id,
        "Research Plan",
        [],
        "questions",
      );
    else if (!same(previous, branch)) {
      const source = ["requiredTypes", "sourceIds", "discover", "restrictions", "freshness"].some(
        (k) => !same(previous[k as keyof typeof previous], branch[k as keyof typeof branch]),
      );
      add(
        source ? "source.requirement" : "branch.updated",
        source ? "Source requirement changed" : "Research branch updated",
        branch.title,
        branch.id,
        "Research Plan",
        diff(previous, branch),
        source ? "sources" : "questions",
      );
    }
  }
  for (const branch of before.plan.branches.filter(
    (b) => !after.plan.branches.some((n) => n.id === b.id),
  ))
    add("branch.removed", "Research branch removed", branch.title, branch.id, "Research Plan");
  for (const source of after.plan.sources) {
    const previous = before.plan.sources.find((s) => s.id === source.id);
    if (!previous)
      add("source.added", "Source reference added", source.title, source.id, "Sources");
    else if (!same(previous, source))
      add(
        "source.updated",
        previous.access !== source.access ? "Source access updated" : "Source reference updated",
        source.title,
        source.id,
        "Sources",
        diff(previous, source),
      );
  }
  for (const source of before.plan.sources.filter(
    (s) => !after.plan.sources.some((n) => n.id === s.id),
  ))
    add("source.removed", "Source reference removed", source.title, source.id, "Sources");
  for (const proposal of after.proposals) {
    const previous = before.proposals.find((p) => p.id === proposal.id);
    if (!previous || previous.status !== proposal.status)
      add(
        proposal.status === "Pending"
          ? "proposal.ready"
          : proposal.status === "Applied"
            ? "proposal.applied"
            : "proposal.rejected",
        proposal.status === "Pending"
          ? "Planning proposal ready"
          : proposal.status === "Applied"
            ? "Planning proposal applied"
            : "Planning proposal rejected",
        proposal.title,
        proposal.id,
        "Research Plan",
      );
  }
  if (before.savedPlanAt !== after.savedPlanAt && after.savedPlanAt)
    add("plan.saved", "Plan saved", "Research plan", after.id, "Research Plan");
  return events;
}

/** Consecutive keystrokes are one edit. Preserve its original before-value and revision reference. */
export function appendActivity(existing: ActivityEvent[], incoming: ActivityEvent[]) {
  const result = structuredClone(existing);
  const editable = new Set([
    "objective.edited",
    "brief.edited",
    "investigation.renamed",
    "scope.changed",
    "protocol.updated",
    "branch.updated",
    "source.updated",
    "source.requirement",
  ]);
  for (const event of incoming) {
    const last = result.at(-1);
    if (
      last &&
      editable.has(event.kind) &&
      last.kind === event.kind &&
      last.objectId === event.objectId &&
      event.fromRevision === last.revision &&
      Date.parse(event.at) >= Date.parse(last.at) &&
      Date.parse(event.at) - Date.parse(last.at) < 1500
    ) {
      const changes = new Map(last.changes.map((c) => [c.field, c]));
      for (const change of event.changes)
        changes.set(change.field, {
          ...change,
          before: changes.get(change.field)?.before ?? change.before,
        });
      result[result.length - 1] = {
        ...event,
        id: last.id,
        fromRevision: last.fromRevision,
        checkpointId: last.checkpointId,
        changes: [...changes.values()],
      };
    } else result.push(event);
  }
  return result;
}
