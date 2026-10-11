import { revise, type Investigation, type StudioWorkspace } from "./model";
import { selectContinuityRequests, type ContinuityRequest } from "./continuity";

export function activitySummary(workspace: StudioWorkspace) {
  const requests = selectContinuityRequests(workspace);
  const blocked = new Set(
    requests
      .filter((r) => r.state === "Blocked")
      .flatMap((r) => r.members.map((m) => m.requirement.investigationId)),
  ).size;
  const input = requests.filter((r) => r.state === "Needs input").length;
  const review = requests.filter((r) => r.state === "Ready for review").length;
  return (
    [
      blocked && `${blocked} blocked investigation${blocked === 1 ? "" : "s"}`,
      input && `${input} request${input === 1 ? " needs" : "s need"} input`,
      review && `${review} ready for review`,
    ]
      .filter(Boolean)
      .join(" · ") || "No outstanding research requirements"
  );
}

export function requirementValue(request: ContinuityRequest, item: Investigation) {
  return request.kind === "population"
    ? item.protocol.population
    : item.plan.branches.find((b) => b.id === request.members[0].requirement.target.objectId)
        ?.question || "";
}

export function requirementSuggestions(
  request: ContinuityRequest,
  item: Investigation,
  workspace: StudioWorkspace,
) {
  const values =
    request.kind === "population"
      ? [
          ...item.protocol.segments.map((value) => ({ value, origin: "Saved segment" })),
          ...workspace.investigations
            .filter((i) => i.id !== item.id)
            .map((i) => ({
              value: i.protocol.population,
              origin: i.brief.title || "Saved investigation",
            })),
        ]
      : (
          item.plan.branches.find((b) => b.id === request.members[0].requirement.target.objectId)
            ?.questions || []
        ).map((q) => ({ value: q.text, origin: "Saved branch question" }));
  const seen = new Set<string>();
  return values
    .filter((candidate) => {
      const value = candidate.value.trim();
      if (!value || value.length > 3000 || seen.has(value)) return false;
      seen.add(value);
      return true;
    })
    .slice(0, 3);
}

export function fieldError(value: string, label: string, required = true) {
  return required && !value.trim()
    ? `Enter ${label.toLowerCase()} before saving.`
    : value.length > 3000
      ? "Keep this field to 3,000 characters or fewer."
      : "";
}

export type ActivityReceipt = { id: string; revision: number; checkpoint: string }[];
export function activityReceipt(workspace: StudioWorkspace, ids: string[]): ActivityReceipt {
  return ids.map((id) => {
    const item = workspace.investigations.find((i) => i.id === id)!;
    return { id, revision: item.revision, checkpoint: item.history.at(-1)?.id || "" };
  });
}
export function canUndoActivity(workspace: StudioWorkspace, receipt: ActivityReceipt) {
  return (
    !!receipt.length &&
    receipt.every((r) => {
      const item = workspace.investigations.find((i) => i.id === r.id);
      return (
        item?.revision === r.revision && !!r.checkpoint && item.history.at(-1)?.id === r.checkpoint
      );
    })
  );
}
// Validate the whole group before creating a single atomic workspace update.
export function undoActivityChange(workspace: StudioWorkspace, receipt: ActivityReceipt) {
  if (!canUndoActivity(workspace, receipt))
    throw Error("Research changed after this save. Review its versions before restoring it.");
  const next = structuredClone(workspace);
  next.investigations = next.investigations.map((item) =>
    receipt.some((r) => r.id === item.id)
      ? revise(item, "Undo research activity change", (draft) =>
          Object.assign(draft, structuredClone(item.history.at(-1)!.snapshot)),
        )
      : item,
  );
  return next;
}
