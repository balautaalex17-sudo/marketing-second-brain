import type { Evidence } from "@/lib/ai-judgment/contracts";
import type { Opportunity, ResearchRun } from "./contracts";
import { criticalUnknowns } from "./presentation";

export const evidenceStates = ["insufficient", "contradicted", "mixed", "supported"] as const;
export const evidenceLabels = {
  insufficient: "Needs evidence",
  contradicted: "Contradicted",
  mixed: "Mixed evidence",
  supported: "Supported sources",
};

export function candidateFinding(run: ResearchRun, candidate: Opportunity) {
  return run.verification?.findings.find((item) => item.candidateId === candidate.id);
}

export function candidateRanking(run: ResearchRun, candidate: Opportunity) {
  return run.ranking.find(
    (item) => item.candidateId === candidate.id && item.version === candidate.version,
  );
}

/** Scores are recorded ranks, not confidence probabilities or measured business results. */
export function currentBallots(run: ResearchRun) {
  return run.packetHash ? run.ballots.filter((ballot) => ballot.packetHash === run.packetHash) : [];
}

export function evidenceComposition(run: ResearchRun, candidate?: Opportunity) {
  const supports = new Set(candidate?.evidenceIds ?? run.candidates.flatMap((c) => c.evidenceIds));
  const opposes = new Set(
    candidate?.opposingEvidenceIds ?? run.candidates.flatMap((c) => c.opposingEvidenceIds),
  );
  const ids = new Set([...supports, ...opposes]);
  const records = run.context.evidence.filter((source) => ids.has(source.id));
  return {
    records,
    cited: records.filter((record) => supports.has(record.id)).length,
    opposing: records.filter((record) => opposes.has(record.id)).length,
    unavailable: [...ids].filter((id) => !records.some((record) => record.id === id)).length,
    origins: new Set(records.map((source) => source.dependenceKey)).size,
    private: records.filter(
      (source) => !["public_source", "professional_prior"].includes(source.kind),
    ),
    public: records.filter((source) => source.kind === "public_source"),
    methods: records.filter((source) => source.kind === "professional_prior"),
  };
}

type EvidenceKindFilter = "all" | "public" | "private" | "method";
type EvidenceScopeFilter = { kind?: EvidenceKindFilter; bin?: number | null };

/** Keep chart drill-downs in the same URL-backed inspector as existing source links. */
export function evidenceLibraryId(candidateId: string | undefined, filter: EvidenceScopeFilter) {
  return `scope:${JSON.stringify({
    candidateId: candidateId ?? null,
    kind: filter.kind ?? "all",
    bin: filter.bin ?? null,
  })}`;
}

export function evidenceLibraryScope(run: ResearchRun, id: string) {
  let candidateId: string | null = run.candidates.find((item) => item.id === id)?.id ?? null;
  let kind: EvidenceKindFilter = "all";
  let bin: number | null = null;
  let invalid = false;
  if (id.startsWith("scope:")) {
    try {
      const value: unknown = JSON.parse(id.slice(6));
      if (!value || typeof value !== "object") throw new Error("Invalid evidence scope");
      const scope = value as Record<string, unknown>;
      if (
        (scope.candidateId !== null && typeof scope.candidateId !== "string") ||
        !["all", "public", "private", "method"].includes(String(scope.kind)) ||
        (scope.bin !== null &&
          (typeof scope.bin !== "number" ||
            !Number.isInteger(scope.bin) ||
            scope.bin < 0 ||
            scope.bin > 4))
      )
        throw new Error("Invalid evidence filters");
      candidateId = scope.candidateId as string | null;
      kind = scope.kind as EvidenceKindFilter;
      bin = scope.bin as number | null;
    } catch {
      invalid = true;
    }
  }
  const candidate = run.candidates.find((item) => item.id === candidateId);
  const unavailable = invalid || (candidateId !== null && !candidate);
  return {
    candidate,
    kind,
    bin,
    unavailable,
    records: unavailable
      ? []
      : candidate
        ? evidenceComposition(run, candidate).records
        : run.context.evidence,
  };
}

export function relatedCandidates(run: ResearchRun, evidenceId: string) {
  return run.candidates.filter((candidate) =>
    [...candidate.evidenceIds, ...candidate.opposingEvidenceIds].includes(evidenceId),
  );
}

const timestamp = (value: string | null) => {
  const time = value ? Date.parse(value) : NaN;
  return Number.isFinite(time) ? time : null;
};

export function sourceFreshness(source: Evidence, now: number, refreshHours: number) {
  const retrieved = timestamp(source.retrievedAt);
  const expiry = timestamp(source.validUntil);
  const ageHours = retrieved === null || retrieved > now ? null : (now - retrieved) / 3_600_000;
  return {
    ageHours,
    expired: expiry !== null && expiry <= now,
    refreshDue: ageHours !== null && ageHours > refreshHours,
    validity: expiry === null ? "Review needed" : expiry <= now ? "Expired" : "Within review date",
  };
}

export function freshnessDistribution(records: Evidence[], now: number, refreshHours: number) {
  const bins = [
    { label: "≤24h", count: 0 },
    { label: "1–7d", count: 0 },
    { label: "8–30d", count: 0 },
    { label: ">30d", count: 0 },
    { label: "Unknown", count: 0 },
  ];
  let expired = 0;
  let refreshDue = 0;
  let reviewNeeded = 0;
  for (const source of records) {
    const freshness = sourceFreshness(source, now, refreshHours);
    const hours = freshness.ageHours;
    const index = hours === null ? 4 : hours <= 24 ? 0 : hours <= 168 ? 1 : hours <= 720 ? 2 : 3;
    bins[index].count += 1;
    expired += Number(freshness.expired);
    refreshDue += Number(freshness.refreshDue);
    reviewNeeded += Number(freshness.validity === "Review needed");
  }
  const dates = records
    .map((record) => timestamp(record.retrievedAt))
    .filter((time): time is number => time !== null && time <= now);
  return {
    bins,
    expired,
    refreshDue,
    reviewNeeded,
    latest: dates.length ? new Date(Math.max(...dates)).toISOString() : null,
    oldest: dates.length ? new Date(Math.min(...dates)).toISOString() : null,
  };
}

/** Only explicit HTTPS/HTTP source locators become outbound links. */
export function sourceHref(source: Evidence) {
  try {
    const url = new URL(source.locator);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export const coverageAreas = [
  ["market", "Market"],
  ["customers", "Customers"],
  ["competitors", "Competitors"],
  ["economics", "Economics"],
  ["distribution", "Distribution"],
  ["offer", "Offer & positioning"],
  ["contrarian", "Counterarguments"],
  ["measurement", "Measurement"],
] as const;

export function researchCoverage(run: ResearchRun) {
  return coverageAreas.map(([capability, label]) => {
    const tasks = run.tasks.filter(
      (task) => task.capability === capability && ["investigate", "refine"].includes(task.phase),
    );
    const findings = run.investigations.filter((item) =>
      tasks.some((task) => task.id === item.taskId),
    );
    const evidenceIds = new Set([
      ...tasks.flatMap((task) => task.evidenceIds),
      ...findings.flatMap((item) =>
        item.claims.flatMap((claim) => [...claim.evidenceIds, ...claim.opposingEvidenceIds]),
      ),
    ]);
    return {
      capability,
      label,
      tasks,
      findings,
      records: run.context.evidence.filter((source) => evidenceIds.has(source.id)),
      status: tasks.some((task) => task.status === "failed")
        ? "Needs attention"
        : tasks.some((task) => ["running", "pending"].includes(task.status))
          ? "In progress"
          : findings.length
            ? "Finding recorded"
            : tasks.length
              ? "No finding recorded"
              : "Not investigated",
    };
  });
}

export function researchDiff(runs: ResearchRun[], current: ResearchRun) {
  const previous = runs
    .filter(
      (run) =>
        run.id !== current.id &&
        run.tenantId === current.tenantId &&
        run.businessId === current.businessId &&
        run.createdAt < current.createdAt,
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  if (!previous) return null;
  const earlierSources = new Set(
    previous.context.evidence.map((e) => `${e.sourceId}:${e.sourceVersion}`),
  );
  const earlierUnknowns = new Set(criticalUnknowns(previous).map((item) => item.question));
  const currentUnknowns = new Set(criticalUnknowns(current).map((item) => item.question));
  const comparable =
    previous.policy.horizon === current.policy.horizon &&
    previous.candidates
      .map((c) => c.id)
      .sort()
      .join("|") ===
      current.candidates
        .map((c) => c.id)
        .sort()
        .join("|");
  const rankChanges = comparable
    ? current.candidates.flatMap((candidate) => {
        const earlier = previous.candidates.find((item) => item.id === candidate.id);
        const before = earlier ? candidateRanking(previous, earlier)?.medianRank : null;
        const after = candidateRanking(current, candidate)?.medianRank;
        return before != null && after != null && before !== after
          ? [{ candidate, before, after }]
          : [];
      })
    : [];
  return {
    previous,
    newSources: current.context.evidence.filter(
      (e) => !earlierSources.has(`${e.sourceId}:${e.sourceVersion}`),
    ),
    newUnknowns: [...currentUnknowns].filter((question) => !earlierUnknowns.has(question)),
    resolvedUnknowns: [...earlierUnknowns].filter((question) => !currentUnknowns.has(question)),
    rankChanges,
    comparable,
  };
}

export function rankHistory(runs: ResearchRun[], current: ResearchRun, candidate: Opportunity) {
  return runs
    .filter(
      (run) =>
        run.tenantId === current.tenantId &&
        run.businessId === current.businessId &&
        run.createdAt <= current.createdAt &&
        run.policy.horizon === current.policy.horizon &&
        run.candidates
          .map((c) => c.id)
          .sort()
          .join("|") ===
          current.candidates
            .map((c) => c.id)
            .sort()
            .join("|"),
    )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .flatMap((run) => {
      const version = run.candidates.find((item) => item.id === candidate.id);
      const rank = version ? candidateRanking(run, version)?.medianRank : null;
      return rank == null ? [] : [{ at: run.createdAt, rank }];
    });
}
