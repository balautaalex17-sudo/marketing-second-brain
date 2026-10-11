import {
  recordSourceAccess,
  selectContinuityRequests,
  sourceIdentity,
  type ContinuityRequest,
} from "@/lib/research-studio/continuity";
import { revise, type StudioWorkspace } from "@/lib/research-studio/model";

// A source remains editable in its open inspector after its request leaves the inbox.
export function updateSourceAssessment(
  workspace: StudioWorkspace,
  request: ContinuityRequest,
  access: string,
) {
  if (selectContinuityRequests(workspace).some((r) => r.id === request.id))
    return recordSourceAccess(workspace, request.id, access);
  if (
    !["Public", "User supplied", "Permission required", "Restricted"].includes(access) ||
    !request.source
  )
    throw Error("Choose an existing source access status.");
  const identity = sourceIdentity(request.source);
  const ids = new Set(request.members.map((m) => m.requirement.investigationId));
  if (
    [...ids].some(
      (id) =>
        !workspace.investigations
          .find((i) => i.id === id)
          ?.plan.sources.some((s) => sourceIdentity(s) === identity),
    )
  )
    throw Error("This source relationship changed. Reopen its current inspector.");
  const next = structuredClone(workspace);
  next.investigations = next.investigations.map((item) =>
    ids.has(item.id)
      ? revise(item, "Confirm shared source access", (draft) => {
          draft.plan.sources.find((s) => sourceIdentity(s) === identity)!.access = access;
        })
      : item,
  );
  return next;
}
