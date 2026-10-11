import { record, type IntelligenceModel } from "@/lib/operator/intelligence";
import type { ResearchRun } from "./contracts";

/** Findings enter the private evidence graph as attributed claims, never validated knowledge. */
export function researchGraph(context: IntelligenceModel, runs: ResearchRun[]): IntelligenceModel {
  const model = structuredClone(context);
  for (const run of runs) {
    const prefix = `engine:${run.id}:`;
    // Re-project this run's latest version without accumulating stale claims or duplicate edges.
    model.records = model.records.filter((record) => !record.id.startsWith(prefix));
    model.edges = model.edges.filter(
      (edge) => !edge.from.startsWith(prefix) && !edge.to.startsWith(prefix),
    );
    const href = `${model.sample ? "/preview" : `/app/businesses/${run.businessId}`}/research?run=${run.id}`;
    for (const evidence of run.context.evidence) {
      const id = `${prefix}${evidence.id}`;
      if (!model.records.some((r) => r.id === id))
        model.records.push(
          record({
            id,
            kind: "evidence",
            title: evidence.content.slice(0, 100),
            description: evidence.content,
            status: evidence.kind === "professional_prior" ? "Shared method" : "Source record",
            updated: evidence.retrievedAt,
            limitations: evidence.limitations,
            href,
            points: [evidence.locator, `Source version: ${evidence.sourceVersion}`],
          }),
        );
    }
    for (const investigation of run.investigations)
      for (const claim of investigation.claims) {
        const id = `${prefix}${investigation.taskId}:${claim.id}`;
        model.records.push(
          record({
            id,
            kind: ["assumption", "prediction", "interpretation"].includes(claim.kind)
              ? "assumption"
              : "evidence",
            title: claim.statement,
            description: claim.statement,
            status: claim.kind.replaceAll("_", " "),
            limitations: claim.limitations,
            category: "Research",
            updated: run.createdAt,
            href,
            conflict: claim.opposingEvidenceIds.length > 0,
          }),
        );
        for (const source of claim.evidenceIds)
          model.edges.push({ from: `${prefix}${source}`, to: id, label: "supports" });
        for (const source of claim.opposingEvidenceIds)
          model.edges.push({ from: `${prefix}${source}`, to: id, label: "contradicts" });
      }
    for (const candidate of run.candidates) {
      const id = `${prefix}${candidate.id}`;
      model.records.push(
        record({
          id,
          kind: "assumption",
          title: candidate.title,
          description: candidate.mechanism,
          status: "Commercial hypothesis",
          category: "Opportunity",
          updated: run.createdAt,
          assumed: candidate.assumptions,
          limitations: candidate.failureConditions,
          href,
        }),
      );
      for (const source of candidate.evidenceIds)
        model.edges.push({ from: `${prefix}${source}`, to: id, label: "informs opportunity" });
      for (const handoff of run.handoffs.filter((h) => h.candidateId === candidate.id)) {
        const experimentId = `${prefix}experiment:${handoff.recordId}`;
        model.records.push(
          record({
            id: experimentId,
            kind: "experiment",
            title: `Proposed test: ${candidate.title}`,
            status: "Draft proposal",
            href,
          }),
        );
        model.edges.push({ from: experimentId, to: id, label: "tests" });
      }
    }
  }
  return model;
}
