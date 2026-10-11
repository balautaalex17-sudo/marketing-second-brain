import type { ResearchTarget } from "./activity";
import type { Investigation } from "./model";
import type { branchReadiness } from "./presentation";

export type ResearchStatusState =
  | "Blocked"
  | "Needs input"
  | "Ready for review"
  | "Running"
  | "Saved"
  | "Unavailable"
  | "Configured"
  | "Completed";

export const RESEARCH_STATUS_TONES = {
  Blocked: "danger",
  "Needs input": "warning",
  "Ready for review": "success",
  Running: "active",
  Saved: "neutral",
  Unavailable: "danger",
  Configured: "success",
  Completed: "success",
} as const;

// Exact labels keep phrases such as "Not ready" from accidentally becoming green.
export function researchStatusState(value: string): ResearchStatusState {
  const states: Record<string, ResearchStatusState> = {
    ...Object.fromEntries(Object.keys(RESEARCH_STATUS_TONES).map((state) => [state, state])),
    Ready: "Configured",
    Warning: "Needs input",
    "Missing input": "Needs input",
    "Permission required": "Needs input",
    "Access needed": "Needs input",
    Pending: "Needs input",
    Restricted: "Unavailable",
    Public: "Configured",
    "User supplied": "Configured",
    Applied: "Completed",
    Evaluated: "Completed",
    Complete: "Completed",
    "In progress": "Running",
  };
  return states[value] || "Saved";
}

export function branchResearchStatus(
  readiness: ReturnType<typeof branchReadiness>,
  explicitlyBlocked: boolean,
): { state: ResearchStatusState; label: string } {
  const blocked =
    explicitlyBlocked || readiness.unavailable.some((source) => source.access === "Restricted");
  return {
    state: blocked ? "Blocked" : readiness.missing.length ? "Needs input" : "Configured",
    label: !blocked && readiness.unavailable.length ? "Source access required" : readiness.label,
  };
}

export function preflightResearchState(
  item: Investigation,
  title: string,
  status: string,
): ResearchStatusState {
  if (title === "Exact-plan execution") return "Unavailable";
  if (title === "Source access")
    return item.plan.sources.some((source) => source.access === "Restricted")
      ? "Blocked"
      : "Needs input";
  return status === "Ready" ? "Configured" : "Needs input";
}

// These targets reuse the same navigation contract as the requirements queue.
// Execution has no recovery control yet, so it is informational rather than clickable.
export function preflightResearchTarget(item: Investigation, title: string): ResearchTarget | null {
  const base = { investigationId: item.id };
  const firstBranch = item.plan.branches[0];
  switch (title) {
    case "Research objective":
      return { ...base, view: "Brief", focus: "brief" };
    case "Question coverage":
      return firstBranch
        ? {
            ...base,
            view: "Research Plan",
            objectId: (item.plan.branches.find((branch) => !branch.question.trim()) || firstBranch)
              .id,
            focus: "questions",
          }
        : { ...base, view: "Brief", focus: "brief" };
    case "Source access": {
      const source =
        item.plan.sources.find((reference) => /Restricted/i.test(reference.access)) ||
        item.plan.sources.find((reference) => /Permission required/i.test(reference.access)) ||
        item.plan.sources[0];
      return {
        ...base,
        view: "Sources",
        objectId: source?.id,
        focus: source ? "source-access" : "add-source",
      };
    }
    case "Validation configured":
      return firstBranch
        ? {
            ...base,
            view: "Research Plan",
            objectId: (
              item.plan.branches.find(
                (branch) =>
                  !branch.corroboration.trim() ||
                  !branch.contradictions.trim() ||
                  !branch.quality.trim(),
              ) || firstBranch
            ).id,
            focus: "validation",
          }
        : { ...base, view: "Brief", focus: "brief" };
    case "Evidence validated":
      return {
        ...base,
        view: "Sources",
        objectId: item.plan.evidence[0]?.sourceId || item.plan.sources[0]?.id,
        focus: item.plan.sources.length ? undefined : "add-source",
      };
    case "Scope & resources":
      return { ...base, view: "Brief", focus: "st-protocol-scope" };
    default:
      return null;
  }
}
