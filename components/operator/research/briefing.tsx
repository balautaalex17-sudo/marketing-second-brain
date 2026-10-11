"use client";
import Link from "next/link";
import { Fragment } from "react";
import { ChevronDown, ArrowUpRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Opportunity, ResearchRun } from "@/lib/research-engine/contracts";
import { useResearchUrl, rememberResearchPosition } from "./url-state";
import { OpportunityComparison } from "./comparison";
import { EvidenceSignals } from "./evidence-signals";
import { decisionSummary } from "@/lib/research-engine/evaluation";
import { candidateRanking } from "@/lib/research-engine/intelligence-view";
import {
  CriticalUnknowns,
  DecisionFocus,
  DecisionTrace,
  EvidenceQuality,
  EvaluationPanel,
  IntelligenceSummary,
  OpportunityLandscape,
  ResearchActivity,
  ResearchChanges,
  ResearchCoverage,
  useResearchClock,
} from "./intelligence-panels";
import {
  candidateHref,
  economicLabel,
  humanLabel,
  orderedOpportunities,
  scopedInvestigations,
  usd,
} from "@/lib/research-engine/presentation";

export type Inspection = { kind: "candidate" | "evidence" | "library" | "unknown"; id: string };
export function EvidenceState({ run, candidate }: { run: ResearchRun; candidate: Opportunity }) {
  return <EvidenceQuality run={run} candidate={candidate} />;
}

export function OpportunityTable({
  run,
  base,
  inspect,
  searchable = false,
}: {
  run: ResearchRun;
  base: string;
  inspect: (value: Inspection) => void;
  searchable?: boolean;
}) {
  const { params, update } = useResearchUrl();
  const query = searchable ? params.get("q") || "" : "";
  const filter = searchable ? params.get("evidence") || "all" : "all";
  const sort = params.get("sort") || "priority";
  const focused = params.get("focus") || decisionSummary(run).candidate?.id;
  const expanded = params.get("expanded");
  const selected = params.getAll("compare").filter((id) => run.candidates.some((c) => c.id === id));
  const candidates = orderedOpportunities(run).filter(
    (candidate) =>
      [candidate.title, candidate.customer, candidate.profitMechanism]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      (filter === "all" ||
        (run.verification?.findings.find((f) => f.candidateId === candidate.id)?.status ||
          "insufficient") === filter),
  );
  if (sort === "title" || sort === "customer")
    candidates.sort((a, b) => a[sort].localeCompare(b[sort]));
  return (
    <>
      {searchable && (
        <div className="rd-table-toolbar">
          <Input
            aria-label="Search opportunities"
            placeholder="Search opportunity or customer…"
            value={query}
            onChange={(e) => update({ q: e.target.value })}
          />
          <label className="rd-filter">
            <span>Evidence</span>
            <select
              aria-label="Filter opportunity evidence"
              value={filter}
              onChange={(e) =>
                update({ evidence: e.target.value === "all" ? null : e.target.value })
              }
            >
              <option value="all">All evidence states</option>
              <option value="supported">Supported sources</option>
              <option value="mixed">Mixed evidence</option>
              <option value="insufficient">Needs evidence</option>
              <option value="contradicted">Contradicted</option>
            </select>
          </label>
          <label className="rd-filter">
            <span>Sort</span>
            <select
              aria-label="Sort opportunities"
              value={sort}
              onChange={(e) =>
                update({ sort: e.target.value === "priority" ? null : e.target.value })
              }
            >
              <option value="priority">Evaluation order</option>
              <option value="title">Title</option>
              <option value="customer">Customer</option>
            </select>
          </label>
          <Button
            variant="outline"
            disabled={selected.length < 2}
            onClick={() => update({ comparison: "1" }, true)}
          >
            Compare opportunities ({selected.length})
          </Button>
          <span className="rd-meta">{candidates.length} opportunities</span>
        </div>
      )}
      {candidates.length ? (
        <Table className="rd-opportunity-table" aria-label="Priority opportunities">
          <TableHeader>
            <TableRow>
              {searchable && (
                <TableHead className="rd-select-column">
                  <span className="rd-visually-hidden">Select for comparison</span>
                </TableHead>
              )}
              <TableHead>Opportunity</TableHead>
              <TableHead>Evidence</TableHead>
              <TableHead>Profit upside</TableHead>
              <TableHead>Next step</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {candidates.map((candidate) => {
              const economics = economicLabel(candidate);
              const ranking = candidateRanking(run, candidate);
              const evidenceCount = new Set([
                ...candidate.evidenceIds,
                ...candidate.opposingEvidenceIds,
              ]).size;
              const isExpanded = expanded === candidate.id;
              const handoff = run.handoffs.find(
                (h) => h.candidateId === candidate.id && h.version === candidate.version,
              );
              return (
                <Fragment key={candidate.id}>
                  <TableRow data-selected={focused === candidate.id}>
                    {searchable && (
                      <TableCell className="rd-select-column">
                        <input
                          type="checkbox"
                          aria-label={`Compare ${candidate.title}`}
                          checked={selected.includes(candidate.id)}
                          disabled={!selected.includes(candidate.id) && selected.length >= 3}
                          onChange={(e) =>
                            update({
                              compare: e.target.checked
                                ? [...selected, candidate.id]
                                : selected.filter((id) => id !== candidate.id),
                            })
                          }
                        />
                      </TableCell>
                    )}
                    <TableCell data-label="Opportunity">
                      <div className="ri-ranked-title">
                        <span
                          className="ri-table-rank"
                          aria-label={`Evaluation rank ${ranking?.medianRank ?? "unknown"}`}
                        >
                          {ranking?.medianRank ?? "—"}
                        </span>
                        <button
                          className="rd-row-title"
                          aria-expanded={isExpanded}
                          aria-controls={`opportunity-${candidate.id}`}
                          onClick={() =>
                            update(
                              { focus: candidate.id, expanded: isExpanded ? null : candidate.id },
                              true,
                            )
                          }
                        >
                          {candidate.title}
                          <ChevronDown size={12} aria-hidden="true" />
                        </button>
                      </div>
                      <p className="rd-meta">{candidate.customer}</p>
                    </TableCell>
                    <TableCell data-label="Evidence">
                      <EvidenceState run={run} candidate={candidate} />
                      <button
                        className="ri-record-link"
                        onClick={() => inspect({ kind: "library", id: candidate.id })}
                      >
                        {evidenceCount} linked {evidenceCount === 1 ? "record" : "records"}{" "}
                        <ArrowUpRight size={11} aria-hidden="true" />
                      </button>
                    </TableCell>
                    <TableCell data-label="Profit upside">
                      <p className="rd-economic-value">{economics.value}</p>
                      <p className="rd-meta">
                        {candidate.scenarios.length ? economics.note : "Economic inputs missing"}
                      </p>
                    </TableCell>
                    <TableCell data-label="Next step">
                      <Link
                        className="rd-next-link"
                        href={candidateHref(base, run, candidate, "thesis", params.toString())}
                        onClick={(e) => rememberResearchPosition(e.currentTarget)}
                      >
                        {handoff ? "Review proposal" : "Inspect proposed test"}
                      </Link>
                      <p className="rd-meta">
                        {handoff
                          ? "Unapproved experiment draft"
                          : candidate.requirements[0] || candidate.test.cost}
                      </p>
                    </TableCell>
                  </TableRow>
                  {isExpanded && (
                    <TableRow className="ri-expanded-row">
                      <TableCell colSpan={searchable ? 5 : 4} id={`opportunity-${candidate.id}`}>
                        <div className="ri-expanded-opportunity">
                          <div>
                            <h4>Customer problem</h4>
                            <p>{candidate.problem}</p>
                            <h4>Profit mechanism</h4>
                            <p>{candidate.profitMechanism}</p>
                            <h4>Critical assumptions</h4>
                            <ul>
                              {candidate.assumptions.map((assumption) => (
                                <li key={assumption}>{assumption}</li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <h4>Proposed test</h4>
                            <p>{candidate.test.description}</p>
                            <dl>
                              <div>
                                <dt>Primary metric</dt>
                                <dd>{candidate.test.metric}</dd>
                              </div>
                              <div>
                                <dt>Cost / duration</dt>
                                <dd>
                                  {candidate.test.cost} / {candidate.test.duration}
                                </dd>
                              </div>
                              <div>
                                <dt>Disconfirming result</dt>
                                <dd>{candidate.test.disconfirmingObservation}</dd>
                              </div>
                            </dl>
                            <button
                              className="ri-text-action"
                              onClick={() => inspect({ kind: "candidate", id: candidate.id })}
                            >
                              Inspect evidence and decision logic{" "}
                              <ArrowUpRight size={12} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
      ) : (
        <div className="rd-empty">
          <h3>{query || filter !== "all" ? "No opportunities match" : "No opportunities yet"}</h3>
          <p>
            {query || filter !== "all"
              ? "Clear your search or change the evidence filter."
              : "A bounded investigation can establish the evidence needed to propose alternatives."}
          </p>
          {(query || filter !== "all") && (
            <Button
              variant="outline"
              onClick={() => {
                update({ q: null, evidence: null });
              }}
            >
              Clear filters
            </Button>
          )}
        </div>
      )}
      {searchable && (
        <OpportunityComparison
          run={run}
          candidates={run.candidates.filter((c) => selected.includes(c.id))}
          base={base}
          open={params.get("comparison") === "1"}
          close={() => update({ comparison: null })}
          returnTo={params.toString()}
        />
      )}
    </>
  );
}

export function ResearchBriefing({
  run,
  runs,
  base,
  sample,
  inspect,
}: {
  run: ResearchRun;
  runs: ResearchRun[];
  base: string;
  sample: boolean;
  inspect: (value: Inspection) => void;
}) {
  const { params, update } = useResearchUrl();
  const now = useResearchClock(run);
  const summary = decisionSummary(run);
  const focused =
    run.candidates.find((candidate) => candidate.id === params.get("focus")) ??
    summary.candidate ??
    undefined;
  return (
    <div className="ri-briefing">
      <DecisionFocus
        run={run}
        runs={runs}
        candidate={focused}
        base={base}
        sample={sample}
        inspect={inspect}
      />
      <DecisionTrace run={run} candidate={focused} inspect={inspect} />
      <IntelligenceSummary run={run} now={now} inspect={inspect} />
      <div className="ri-dashboard-grid">
        <OpportunityLandscape
          run={run}
          selected={focused}
          select={(candidate) => update({ focus: candidate.id, expanded: candidate.id }, true)}
        />
        <EvidenceSignals run={run} candidate={focused} now={now} inspect={inspect} />
      </div>
      <div className="ri-analysis-surface">
        <div className="ri-opportunities">
          <section className="ri-priority" aria-label="Priority opportunities">
            <header className="ri-section-line">
              <h3>Priority opportunities</h3>
              <Link href={`${base}/research?tab=opportunities&area=research&run=${run.id}`}>
                Compare all <ArrowUpRight size={12} aria-hidden="true" />
              </Link>
            </header>
            <OpportunityTable run={run} base={base} inspect={inspect} />
          </section>
          <EvaluationPanel run={run} candidate={focused} sample={sample} />
        </div>
        <aside className="ri-decision-context" aria-label="Decision uncertainties">
          <CriticalUnknowns run={run} selected={focused} inspect={inspect} />
        </aside>
      </div>
      {summary.conflicts.length > 0 && (
        <div className="rd-notice">
          <strong>Portfolio overlap</strong>
          {summary.conflicts.map((conflict) => (
            <p key={`${conflict.left}:${conflict.right}`}>{conflict.reason}</p>
          ))}
        </div>
      )}
      <div className="ri-context-surface">
        <ResearchCoverage run={run} sample={sample} inspect={inspect} />
        <ResearchChanges run={run} runs={runs} inspect={inspect} />
      </div>
      <ResearchActivity run={run} sample={sample} inspect={inspect} />
    </div>
  );
}
export function InvestigationTable({ run, sample }: { run: ResearchRun; sample: boolean }) {
  const tasks = run.tasks.filter((t) => t.phase === "investigate" || t.phase === "refine");
  return (
    <Card className="rd-panel rd-investigations">
      <header>
        <h3>Active investigations</h3>
        <span className="rd-meta">
          {tasks.filter((t) => t.status === "running" || t.status === "pending").length} active
        </span>
      </header>
      {tasks.length ? (
        <Table aria-label="Investigations">
          <TableHeader>
            <TableRow>
              <TableHead>Question and scope</TableHead>
              <TableHead>State</TableHead>
              <TableHead>Material finding or blocker</TableHead>
              <TableHead>Budget usage</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tasks.map((task) => (
              <TableRow key={task.id}>
                <TableCell>
                  <strong>{task.question}</strong>
                  <p className="rd-meta">{humanLabel(task.capability)}</p>
                </TableCell>
                <TableCell>
                  <span className="rd-status">{humanLabel(task.status)}</span>
                </TableCell>
                <TableCell>
                  {task.error ||
                    run.investigations.find((i) => i.taskId === task.id)?.summary ||
                    "No finding recorded yet."}
                </TableCell>
                <TableCell>
                  {sample
                    ? "Illustrative"
                    : task.receipt
                      ? usd(task.receipt.costMicrousd)
                      : task.reservedMicrousd
                        ? `${usd(task.reservedMicrousd)} reserved`
                        : "No recorded charge"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <div className="rd-empty">
          <p>
            {sample
              ? "No live investigations in this illustrative workspace."
              : "No investigation assignments are recorded for this mission."}
          </p>
          <p className="rd-meta">
            The next useful evidence may come from measurement or a small customer test.
          </p>
        </div>
      )}
    </Card>
  );
}

const scopes: Record<string, { title: string; description: string; empty: string }> = {
  market: {
    title: "Market evidence",
    description:
      "Demand, category structure, substitutes and distribution changes, with implications for this business.",
    empty: "No market or distribution findings are recorded in this mission.",
  },
  customers: {
    title: "Customer evidence",
    description:
      "Buying situations, needs, objections and switching triggers grounded in customer evidence.",
    empty: "No customer or offer findings are recorded in this mission.",
  },
  competitors: {
    title: "Competitive intelligence",
    description: "Offers, pricing, positioning and observable changes relevant to this decision.",
    empty: "No competitor or contrarian findings are recorded in this mission.",
  },
};
export function ResearchFindings({
  run,
  tab,
  inspect,
}: {
  run: ResearchRun;
  tab: string;
  inspect: (value: Inspection) => void;
}) {
  const scope = scopes[tab];
  const investigations = scopedInvestigations(run, tab);
  return (
    <Card className="rd-panel rd-findings">
      <header>
        <div>
          <h3>{scope.title}</h3>
          <p>{scope.description}</p>
        </div>
        <span className="rd-meta">
          {investigations.reduce((n, i) => n + i.claims.length, 0)} claims
        </span>
      </header>
      {tab === "competitors" && (
        <p className="rd-panel-note">
          Observed behavior, source-reported claims and system interpretations remain separate.
          Company claims and customer reports require explicit source attribution. An active
          advertisement does not establish profitability.
        </p>
      )}
      {investigations.length ? (
        <Table aria-label={scope.title}>
          <TableHeader>
            <TableRow>
              <TableHead>Finding and implication</TableHead>
              <TableHead>Evidence type and context</TableHead>
              <TableHead>Supporting sources</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {investigations.flatMap((investigation) =>
              investigation.claims.map((claim) => (
                <TableRow key={`${investigation.taskId}:${claim.id}`}>
                  <TableCell>
                    <strong>{claim.statement}</strong>
                    <p>{investigation.changedDecision}</p>
                    {claim.limitations.length > 0 && (
                      <p className="rd-meta">Limitations: {claim.limitations.join(" ")}</p>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="rd-status">{humanLabel(claim.kind)}</span>
                    <p className="rd-meta">
                      {claim.segment} · {claim.geography}
                    </p>
                    {claim.kind === "source_claim" && tab === "competitors" && (
                      <small className="rd-meta">Source attribution needs classification</small>
                    )}
                  </TableCell>
                  <TableCell>
                    {[...new Set([...claim.evidenceIds, ...claim.opposingEvidenceIds])].map(
                      (id) => (
                        <button
                          className="rd-source-link"
                          key={id}
                          onClick={() => inspect({ kind: "evidence", id })}
                        >
                          {claim.opposingEvidenceIds.includes(id) ? "Opposes: " : ""}
                          {run.context.evidence.find((e) => e.id === id)?.locator || id}
                        </button>
                      ),
                    )}
                  </TableCell>
                </TableRow>
              )),
            )}
          </TableBody>
        </Table>
      ) : (
        <div className="rd-empty">
          <h3>{scope.empty}</h3>
          <p>
            Review the linked research notes below or configure a bounded investigation for this
            scope.
          </p>
        </div>
      )}
    </Card>
  );
}
