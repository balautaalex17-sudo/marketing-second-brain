import {
  investigationInbox,
  selectInbox,
  selectInvestigations,
  type InboxItem,
  type HistoryEvent,
} from "./activity";
import { revise, type Investigation, type SourceReference, type StudioWorkspace } from "./model";
import { branchReadiness } from "./presentation";

export type RequestMember = {
  requirement: InboxItem;
  branches: { id: string; title: string }[];
};
export type ContinuityRequest = {
  id: string;
  kind:
    | "source"
    | "sources"
    | "methodology"
    | "validation"
    | "question"
    | "population"
    | "objective"
    | "proposal";
  title: string;
  summary: string;
  state: InboxItem["state"];
  why: string;
  resolution: string;
  source?: SourceReference;
  members: RequestMember[];
};

// Identity, rather than a matching title, establishes a shared dependency.
export const sourceIdentity = (source: SourceReference) =>
  JSON.stringify([source.id, source.kind, source.url, source.fileKey || ""]);

export function selectContinuityRequests(workspace: StudioWorkspace): ContinuityRequest[] {
  const grouped = new Map<string, ContinuityRequest>();
  const requirements = selectInbox(workspace);
  for (const item of workspace.investigations) {
    for (const branch of item.plan.branches) {
      for (const requirement of branchReadiness(item, branch).missing.filter(
        (r) => r.id === "methodology" || (r.id === "sources" && r.status === "Warning"),
      )) {
        requirements.push({
          id: `${item.id}:${requirement.id}:${branch.id}`,
          investigationId: item.id,
          investigation: item.brief.title || "Untitled investigation",
          state: "Needs input",
          title:
            requirement.id === "sources"
              ? "Complete source requirements"
              : "Clarify research methods",
          reason: `${branch.title}: ${requirement.detail}.`,
          context: requirement.label,
          action: "Answer",
          at: item.updatedAt,
          target: {
            investigationId: item.id,
            view: "Research Plan",
            objectId: branch.id,
            focus: requirement.id,
          },
        });
      }
    }
  }
  for (const requirement of requirements) {
    const investigation = workspace.investigations.find(
      (i) => i.id === requirement.investigationId,
    )!;
    const source =
      requirement.target.view === "Sources"
        ? investigation.plan.sources.find((s) => s.id === requirement.target.objectId)
        : undefined;
    const kind: ContinuityRequest["kind"] = source
      ? "source"
      : requirement.target.proposalId
        ? "proposal"
        : requirement.target.focus === "validation"
          ? "validation"
          : requirement.target.focus === "questions"
            ? "question"
            : requirement.target.focus === "sources"
              ? "sources"
              : requirement.target.focus === "methodology"
                ? "methodology"
                : requirement.target.focus === "st-protocol-scope"
                  ? "population"
                  : "objective";
    const id = source
      ? `source:${sourceIdentity(source)}`
      : ["validation", "sources", "methodology"].includes(kind)
        ? `${investigation.id}:${kind}`
        : requirement.id;
    const branches = investigation.plan.branches
      .filter((branch) =>
        source ? branch.sourceIds.includes(source.id) : branch.id === requirement.target.objectId,
      )
      .map(({ id, title }) => ({ id, title }));
    const existing = grouped.get(id);
    if (existing) {
      existing.members.push({ requirement, branches });
      continue;
    }
    const why =
      kind === "source"
        ? "The affected research depends on this reference. Its material cannot be collected or used for validation while access is unavailable."
        : kind === "population"
          ? "The population defines whose needs and behavior the investigation covers. Without it, findings have no clear scope."
          : kind === "validation"
            ? "Claims need corroboration, contradiction checks and quality criteria before they can be validated."
            : kind === "sources"
              ? "The plan needs assigned references covering its required source types. A saved outline alone does not supply research evidence."
              : kind === "methodology"
                ? "Each branch needs an approach and methods so its questions can be investigated consistently."
                : kind === "question"
                  ? "A branch needs a primary question to guide its sources and analysis."
                  : kind === "proposal"
                    ? "Proposed plan changes require review against the current revision before they can be applied."
                    : "A research objective defines what the plan should investigate and the decision it should inform.";
    grouped.set(id, {
      id,
      kind,
      title: requirement.title,
      state: requirement.state,
      source,
      summary: "",
      why,
      resolution:
        kind === "source"
          ? "Confirm this reference's actual access status. The update applies to each affected investigation."
          : kind === "population"
            ? "Choose or enter the target population in Scope & population."
            : kind === "validation"
              ? "Complete the missing validation fields in each affected branch."
              : kind === "sources"
                ? "Assign references for the missing source types in each affected branch."
                : kind === "methodology"
                  ? "Choose the research approach and methods for each affected branch."
                  : kind === "question"
                    ? "Write a primary research question in the selected branch."
                    : kind === "proposal"
                      ? "Inspect the proposal's exact changes in Research Plan."
                      : "Add a clear objective to the research brief.",
      members: [{ requirement, branches }],
    });
  }
  return [...grouped.values()]
    .map((request) => {
      const branches = request.members.flatMap((member) => member.branches);
      request.summary = request.source
        ? `${request.source.title} · ${branches.length ? `${branches.length} ${branches.length === 1 ? "branch depends" : "branches depend"} on this reference` : "Required brief context"}`
        : request.kind === "validation"
          ? `${branches.map((b) => b.title).join(", ")} · Validation criteria incomplete`
          : request.kind === "sources"
            ? `${branches.length} ${branches.length === 1 ? "branch needs" : "branches need"} assigned source coverage`
            : request.kind === "methodology"
              ? `${branches.length} ${branches.length === 1 ? "branch needs" : "branches need"} an approach and methods`
              : request.kind === "population"
                ? "Scope & population · Who should this research cover?"
                : request.kind === "question"
                  ? `${branches[0]?.title || "Research branch"} · Primary question missing`
                  : request.kind === "proposal"
                    ? request.members[0].requirement.reason
                    : "Research brief · Define what you need to learn";
      return request;
    })
    .sort(
      (a, b) =>
        ({ Blocked: 0, "Needs input": 1, "Ready for review": 2 })[a.state] -
        { Blocked: 0, "Needs input": 1, "Ready for review": 2 }[b.state],
    );
}

export function recordSourceAccess(workspace: StudioWorkspace, requestId: string, access: string) {
  if (!["Public", "User supplied", "Permission required", "Restricted"].includes(access))
    throw Error("Choose an existing source access status.");
  const request = selectContinuityRequests(workspace).find((r) => r.id === requestId && r.source);
  if (!request?.source)
    throw Error("This source requirement has changed. Reopen its current request.");
  const identity = sourceIdentity(request.source);
  const affected = new Set(request.members.map((m) => m.requirement.investigationId));
  const next = structuredClone(workspace);
  next.investigations = next.investigations.map((item) =>
    affected.has(item.id)
      ? revise(item, "Confirm shared source access", (draft) => {
          const source = draft.plan.sources.find((s) => sourceIdentity(s) === identity);
          if (source) source.access = access;
        })
      : item,
  );
  return next;
}

export function readinessRequests(workspace: StudioWorkspace, investigationId: string) {
  return selectContinuityRequests(workspace).filter((r) =>
    r.members.some((m) => m.requirement.investigationId === investigationId),
  );
}

export function selectContinuityInvestigations(workspace: StudioWorkspace) {
  const requests = selectContinuityRequests(workspace);
  return selectInvestigations(workspace).map((record) => ({
    ...record,
    attention: requests.flatMap((request) =>
      request.members
        .filter((member) => member.requirement.investigationId === record.id)
        .map((member) => member.requirement),
    ),
  }));
}

export function investigationState(item: Investigation) {
  const requirements = investigationInbox(item);
  return requirements.some((r) => r.state === "Blocked")
    ? "Blocked"
    : requirements.some((r) => r.state === "Needs input") ||
        item.plan.branches.some((b) => branchReadiness(item, b).missing.length)
      ? "Needs input"
      : requirements.length
        ? "Ready for review"
        : item.plan.branches.length
          ? "Saved plan"
          : "Draft";
}

export function meaningfulChange(event: HistoryEvent) {
  const fields = event.changes.map((c) => c.field);
  if (fields.includes("Preference")) return "Source policy changed";
  if (event.kind === "protocol.updated" && fields.length === 1) return `${fields[0]} changed`;
  if (event.kind === "scope.changed" && fields.length === 1 && fields[0] === "Target population") {
    const change = event.changes[0];
    return !change.after.trim()
      ? "Target population cleared"
      : change.before.trim()
        ? "Target population changed"
        : "Target population specified";
  }
  return event.title;
}

export const changeSummary = (event: HistoryEvent) =>
  event.changes.length === 1
    ? `${event.changes[0].before || "Not specified"} → ${event.changes[0].after || "Not specified"}`
    : event.changes.length
      ? `${event.changes.length} recorded changes · ${event.object}`
      : event.object;
