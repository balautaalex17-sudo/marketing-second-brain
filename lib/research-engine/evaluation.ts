import type { Ballot, Opportunity, Ranking, ResearchRun } from "./contracts";

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length
    ? (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.floor(sorted.length / 2)]) / 2
    : null;
};
/** Each provider family contributes one aggregate, irrespective of repeated calls. */
export function rankCandidates(
  candidates: Opportunity[],
  ballots: Ballot[],
  packetHash: string,
): Ranking[] {
  const all = ballots.filter((b) => b.packetHash === packetHash);
  const current = all.filter((b) => b.comparison !== "pairwise");
  const families = [...new Set(current.map((b) => b.provider))];
  const averages = (values: number[]) =>
    values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
  return candidates
    .map((candidate) => {
      const ranks = current.flatMap((b) =>
        b.judgments
          .filter((j) => j.candidateId === candidate.id && j.rank !== null)
          .map((j) => j.rank!),
      );
      const byFamily = families.map((family) => current.filter((b) => b.provider === family));
      const familyRanks = byFamily
        .map((group) =>
          median(
            group.flatMap((b) =>
              b.judgments
                .filter((j) => j.candidateId === candidate.id && j.rank !== null)
                .map((j) => j.rank!),
            ),
          ),
        )
        .filter((v): v is number => v !== null);
      const topShare = averages(
        byFamily.map((group) => {
          const judgments = group.flatMap((b) =>
            b.judgments.filter((j) => j.candidateId === candidate.id),
          );
          return judgments.filter((j) => j.rank === 1).length / judgments.length;
        }),
      );
      return {
        candidateId: candidate.id,
        version: candidate.version,
        medianRank: median(familyRanks),
        minRank: ranks.length ? Math.min(...ranks) : null,
        maxRank: ranks.length ? Math.max(...ranks) : null,
        topShare,
        familyCount: familyRanks.length,
        evaluations: current.length,
        objections: [
          ...new Set(
            current.flatMap((b) =>
              b.judgments
                .filter((j) => j.candidateId === candidate.id)
                .flatMap((j) => j.objections),
            ),
          ),
        ],
        pairwise: candidates
          .filter((c) => c.id !== candidate.id)
          .map((other) => ({
            against: other.id,
            preference: averages(
              byFamily
                .map((group) => {
                  const paired = all.filter(
                    (b) =>
                      b.provider === group[0]?.provider &&
                      b.comparison === "pairwise" &&
                      b.order.includes(candidate.id) &&
                      b.order.includes(other.id),
                  );
                  const comparisons = (paired.length ? paired : group).flatMap((b) => {
                    const left = b.judgments.find((j) => j.candidateId === candidate.id)?.rank;
                    const right = b.judgments.find((j) => j.candidateId === other.id)?.rank;
                    return left == null || right == null
                      ? []
                      : [left < right ? 1 : left === right ? 0.5 : 0];
                  });
                  return averages(comparisons);
                })
                .filter((v): v is number => v !== null),
            ),
          })),
      };
    })
    .sort(
      (a, b) =>
        (a.medianRank ?? Infinity) - (b.medianRank ?? Infinity) ||
        a.candidateId.localeCompare(b.candidateId),
    );
}

export function netProfit(scenario: Opportunity["scenarios"][number]) {
  const ids = scenario.costs.map((c) => c.id);
  if (new Set(ids).size !== ids.length)
    throw new Error("A cost cannot be counted twice in one scenario.");
  return (
    scenario.incrementalRevenue - scenario.costs.reduce((total, cost) => total + cost.amount, 0)
  );
}
export function portfolioConflicts(candidates: Opportunity[]) {
  return candidates.flatMap((candidate, index) =>
    candidates.slice(index + 1).flatMap((other) => {
      const common = candidate.dependencies.filter((id) => other.dependencies.includes(id));
      return candidate.overlapKey === other.overlapKey || common.length
        ? [
            {
              left: candidate.id,
              right: other.id,
              reason:
                candidate.overlapKey === other.overlapKey
                  ? "Overlapping upside; do not add the profit scenarios together."
                  : `Shared dependencies: ${common.join(", ")}`,
            },
          ]
        : [];
    }),
  );
}
export function decisionSummary(run: ResearchRun) {
  const first = run.ranking.find(
    (ranking) =>
      ranking.medianRank !== null &&
      run.candidates.some(
        (candidate) =>
          candidate.id === ranking.candidateId && candidate.version === ranking.version,
      ),
  );
  const candidate = run.candidates.find((c) => c.id === first?.candidateId);
  return {
    candidate,
    familyCount: new Set(
      run.ballots.filter((b) => b.packetHash === run.packetHash).map((b) => b.provider),
    ).size,
    conflicts: portfolioConflicts(run.candidates),
    professionalSources: run.context.evidence.filter((e) => e.kind === "professional_prior").length,
    privateSources: run.context.evidence.filter(
      (e) => e.kind !== "professional_prior" && e.kind !== "public_source",
    ).length,
  };
}
