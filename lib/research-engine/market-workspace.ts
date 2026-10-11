import type { ResearchRun } from "./contracts";
import { scopedInvestigations } from "./presentation";

export const marketModes = ["market", "customers"] as const;
export type MarketMode = (typeof marketModes)[number];

/** A history point is a saved mission, never a fabricated month or inferred trend. */
export function marketFindingHistory(runs: ResearchRun[], mode: MarketMode) {
  return [...new Map(runs.map((run) => [run.id, run])).values()]
    .filter((run) => Number.isFinite(Date.parse(run.createdAt)))
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
    .slice(-6)
    .map((run) => ({
      id: run.id,
      at: run.createdAt,
      findings: marketWorkspaceView(run, mode).findings.length,
    }));
}

/** Present saved claims without inferring impact, confidence, or a market trend. */
export function marketWorkspaceView(run: ResearchRun | undefined, mode: MarketMode) {
  const capabilities = mode === "market" ? ["market", "distribution"] : ["customers", "offer"];
  if (!run)
    return {
      findings: [],
      tasks: [],
      records: [],
      gaps: [],
      opportunities: [],
      coverage: capabilities.map((capability) => ({ capability, findings: 0 })),
    };
  const investigations = scopedInvestigations(run, mode);
  const findings = investigations.flatMap((investigation) =>
    investigation.claims.map((claim) => {
      const evidenceIds = [...new Set([...claim.evidenceIds, ...claim.opposingEvidenceIds])];
      const records = run.context.evidence.filter((source) => evidenceIds.includes(source.id));
      return {
        id: JSON.stringify([investigation.taskId, claim.id]),
        claim,
        investigation,
        task: run.tasks.find((task) => task.id === investigation.taskId),
        records,
        evidenceIds,
        unavailable: evidenceIds.filter((id) => !records.some((source) => source.id === id)),
        opportunities: run.candidates.filter((candidate) =>
          [...candidate.evidenceIds, ...candidate.opposingEvidenceIds].some((id) =>
            evidenceIds.includes(id),
          ),
        ),
        latestRetrieval:
          records
            .map((source) => source.retrievedAt)
            .sort()
            .at(-1) ?? null,
      };
    }),
  );
  const evidenceIds = new Set(findings.flatMap((finding) => finding.evidenceIds));
  return {
    findings,
    tasks: run.tasks.filter(
      (task) =>
        ["investigate", "refine"].includes(task.phase) && capabilities.includes(task.capability),
    ),
    records: run.context.evidence.filter((source) => evidenceIds.has(source.id)),
    gaps: [...new Set(investigations.flatMap((investigation) => investigation.gaps))],
    opportunities: run.candidates.filter((candidate) =>
      [...candidate.evidenceIds, ...candidate.opposingEvidenceIds].some((id) =>
        evidenceIds.has(id),
      ),
    ),
    coverage: capabilities.map((capability) => ({
      capability,
      findings: findings.filter((finding) => finding.task?.capability === capability).length,
    })),
  };
}
