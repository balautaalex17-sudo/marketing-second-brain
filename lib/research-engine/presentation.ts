import type { Opportunity, ResearchRun } from "./contracts";
import { netProfit } from "./evaluation";

export const humanLabel = (value: string) => value.replaceAll("_", " ");
export const usd = (microusd: number) =>
  new Intl.NumberFormat("en", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 4,
  }).format(microusd / 1_000_000);
export const researchDate = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Europe/Bucharest",
      }).format(new Date(value))
    : "Date not recorded";

export function orderedOpportunities(run: ResearchRun) {
  const rank = new Map(
    run.ranking
      .filter(
        (r) =>
          r.medianRank !== null &&
          run.candidates.some((c) => c.id === r.candidateId && c.version === r.version),
      )
      .map((r, i) => [r.candidateId, i]),
  );
  return [...run.candidates].sort(
    (a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity),
  );
}

/** Compare ranges only within a common currency and horizon, never across portfolios. */
export function economicLabel(candidate: Opportunity) {
  const scenarios = candidate.scenarios;
  if (!scenarios.length)
    return {
      value: "Unquantified",
      note: candidate.unquantifiedReason || "Economic inputs are missing.",
    };
  const consistent = scenarios.every(
    (s) => s.currency === scenarios[0].currency && s.horizon === scenarios[0].horizon,
  );
  if (!consistent)
    return {
      value: "Separate scenarios",
      note: "Currencies or horizons differ. Inspect each scenario.",
    };
  const format = new Intl.NumberFormat("en", {
    style: "currency",
    currency: scenarios[0].currency,
    maximumFractionDigits: 0,
  });
  const amounts = scenarios.map(netProfit);
  return {
    value: `${format.format(Math.min(...amounts))} to ${format.format(Math.max(...amounts))}`,
    note: `Scenario estimate · ${scenarios[0].horizon}`,
  };
}

export function criticalUnknowns(run: ResearchRun) {
  const result = new Map<string, { question: string; candidate?: Opportunity; next: string }>();
  for (const candidate of run.candidates) {
    const finding = run.verification?.findings.find((f) => f.candidateId === candidate.id);
    for (const question of finding?.missingEvidence ?? []) {
      if (!result.has(question))
        result.set(question, { question, candidate, next: candidate.test.description });
    }
  }
  for (const question of [
    ...(run.brief?.unknowns ?? []),
    ...run.gaps,
    ...(run.verification?.contradictions ?? []),
  ]) {
    if (!result.has(question))
      result.set(question, {
        question,
        next: "Frame a bounded investigation before committing to this decision.",
      });
  }
  return [...result.values()];
}

export function scopedInvestigations(run: ResearchRun, tab: string) {
  const capabilities =
    tab === "market"
      ? ["market", "distribution"]
      : tab === "customers"
        ? ["customers", "offer"]
        : tab === "competitors"
          ? ["competitors", "contrarian"]
          : null;
  return run.investigations.filter(
    (i) =>
      !capabilities ||
      run.tasks.some((t) => t.id === i.taskId && capabilities.includes(t.capability)),
  );
}

export function materialChanges(runs: ResearchRun[], current: ResearchRun) {
  const previous = runs
    .filter((r) => r.id !== current.id && r.createdAt < current.createdAt)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  if (!previous) return null;
  const earlier = new Set(previous.context.evidence.map((e) => `${e.sourceId}:${e.sourceVersion}`));
  return current.context.evidence.filter((e) => !earlier.has(`${e.sourceId}:${e.sourceVersion}`));
}

export function candidateHref(
  base: string,
  run: ResearchRun,
  candidate: Opportunity,
  tab = "thesis",
  returnTo?: string,
) {
  const params = new URLSearchParams({
    run: run.id,
    version: String(candidate.version),
    detail: tab,
  });
  if (returnTo) params.set("return", returnTo);
  return `${base}/research/opportunities/${encodeURIComponent(candidate.id)}?${params}`;
}

export function researchReturnHref(base: string, runId: string, returnTo?: string | null) {
  const next = new URLSearchParams(returnTo || "tab=opportunities&area=research");
  const allowed = [
    "tab",
    "area",
    "cycle",
    "q",
    "evidence",
    "sort",
    "compare",
    "comparison",
    "inspect",
    "inspectKind",
    "focus",
    "expanded",
  ];
  for (const key of [...next.keys()]) if (!allowed.includes(key)) next.delete(key);
  next.set("run", runId);
  return `${base}/research?${next}`;
}
