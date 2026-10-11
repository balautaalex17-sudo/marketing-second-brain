import { type IntelRecord, type IntelligenceModel, type Confidence } from "./intelligence";

export const gapPriorities = ["Critical blockers", "Needs evidence", "Lower priority"] as const;
export const gapStatuses = [
  "Needs evidence",
  "Investigating",
  "Conflicting evidence",
  "Monitoring",
  "Resolved",
] as const;
export type GapPriority = (typeof gapPriorities)[number];
export type GapStatus = (typeof gapStatuses)[number];

export function gapEvidence(item: IntelRecord, model: IntelligenceModel) {
  const ids = new Set(model.edges.filter((edge) => edge.to === item.id).map((edge) => edge.from));
  return model.records.filter(
    (entry) =>
      ids.has(entry.id) &&
      ["evidence", "result", "knowledge"].includes(entry.kind) &&
      entry.status !== "Archived",
  );
}
export function gapDecisions(item: IntelRecord, model: IntelligenceModel) {
  const ids = new Set([
    ...item.blockedIds,
    ...model.edges.filter((edge) => edge.from === item.id).map((edge) => edge.to),
  ]);
  return model.records.filter(
    (entry) => entry.kind === "decision" && ids.has(entry.id) && entry.status !== "Archived",
  );
}
export function gapHasConflict(item: IntelRecord, model: IntelligenceModel) {
  return (
    !!item.conflict ||
    /conflict|mixed|contradict/i.test(item.status) ||
    model.edges.some(
      (edge) =>
        edge.to === item.id &&
        /contradict|challenge/i.test(edge.label) &&
        model.records.some((entry) => entry.id === edge.from && entry.status !== "Archived"),
    )
  );
}
export function gapStatus(item: IntelRecord, model: IntelligenceModel): GapStatus {
  if (gapHasConflict(item, model)) return "Conflicting evidence";
  if (item.status === "Resolved") return "Resolved";
  if (
    /progress|investigat/i.test(item.status) ||
    item.gap?.investigations?.some((entry) => !["Completed", "Archived"].includes(entry.status))
  )
    return "Investigating";
  if (/monitor|backlog/i.test(item.status)) return "Monitoring";
  return "Needs evidence";
}
export function gapPriority(item: IntelRecord, model: IntelligenceModel): GapPriority {
  if (gapStatus(item, model) === "Resolved") return "Lower priority";
  if (
    ["Critical", "High"].includes(item.gap?.impact ?? "") &&
    ["Low", "Very low"].includes(item.confidence) &&
    item.gap?.urgency === "Now" &&
    gapDecisions(item, model).length &&
    (item.missing || item.gap?.missingEvidence?.length || gapHasConflict(item, model))
  )
    return "Critical blockers";
  return item.priority;
}
export function gapPriorityReason(item: IntelRecord, model: IntelligenceModel) {
  if (gapStatus(item, model) === "Resolved")
    return "Resolved gaps are excluded from open priority totals.";
  if (gapPriority(item, model) === "Critical blockers")
    return item.gap?.impact && item.gap.urgency
      ? `${item.gap.impact} impact · ${item.gap.urgency.toLowerCase()} · ${item.confidence.toLowerCase()} confidence`
      : "Recorded blocker. Impact and urgency still need assessment.";
  return item.gap?.urgency
    ? `${item.gap.impact ?? "Unassessed"} impact · ${item.gap.urgency.toLowerCase()}`
    : "Recorded priority. Decision urgency is not assessed.";
}
export function resolutionEvidence(item: IntelRecord, model: IntelligenceModel) {
  return gapEvidence(item, model).filter(
    (entry) =>
      !["Outdated", "Stale", "Rejected"].includes(entry.status) &&
      entry.updated &&
      !Number.isNaN(new Date(entry.updated).valueOf()) &&
      entry.sourceIds.some((id) =>
        model.sources.some(
          (source) => source.id === id && !["Missing", "Disabled", "Aging"].includes(source.status),
        ),
      ) &&
      entry.evidenceQuality !== "Weak",
  );
}
export function gapResolutionError(
  item: IntelRecord,
  model: IntelligenceModel,
  conclusion: string,
  confidence: Confidence,
  evidenceIds: string[],
  reviewed: boolean,
) {
  if (gapHasConflict(item, model))
    return "Review the conflicting evidence before resolving this gap.";
  if (conclusion.trim().length < 15)
    return "Record a specific conclusion of at least 15 characters.";
  if (!["Medium", "High"].includes(confidence))
    return "A resolution needs medium or high confidence in the conclusion.";
  const eligible = new Set(resolutionEvidence(item, model).map((entry) => entry.id));
  if (!evidenceIds.length || evidenceIds.some((id) => !eligible.has(id)))
    return "Select dated evidence with an available, current source.";
  if (!reviewed)
    return "Confirm that the evidence addresses the missing information and its limitations.";
  return null;
}
