"use client";

import {
  ArrowRight,
  ArrowUp,
  ChevronRight,
  FileText,
  Filter,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { Dialog, Popover } from "radix-ui";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ResearchRun } from "@/lib/research-engine/contracts";
import { marketFindingHistory, marketWorkspaceView } from "@/lib/research-engine/market-workspace";
import { humanLabel, researchDate } from "@/lib/research-engine/presentation";
import type { Inspection } from "./briefing";
import { useResearchUrl } from "./url-state";
import {
  referenceMarketFilters,
  referenceMarketSignals,
  referenceSignalPoints,
  type MarketSignal,
} from "./market-reference-data";

type Props = {
  run?: ResearchRun;
  runs: ResearchRun[];
  inspect: (value: Inspection) => void;
  investigate: () => void;
  configure?: () => void;
  researchAction: () => void;
  actionLabel: string;
  actionDisabled: boolean;
  sample: boolean;
};

function SignalChart({ runs, sample }: { runs: ResearchRun[]; sample: boolean }) {
  const history = marketFindingHistory(runs, "market");
  const values = sample ? referenceSignalPoints : history.map((point) => point.findings);
  const ceiling = Math.max(1, ...values);
  const floor = sample ? Math.min(...values) : 0;
  const points = values.map((value, index) => [
    values.length === 1 ? 170 : (index * 340) / (values.length - 1),
    54 - ((value - floor) / Math.max(1, ceiling - floor)) * 52,
  ]);
  const path = points
    .map(([x, y], index) => `${index ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(" ");
  const months = sample
    ? ["Apr", "May", "Jun", "Jul", "Aug", "Sep"]
    : history.map((point) =>
        new Date(point.at).toLocaleDateString("en", { month: "short", timeZone: "UTC" }),
      );
  return (
    <section
      className="mf-chart"
      aria-label={
        sample
          ? "Illustrative market signals over six months"
          : "Saved market findings by research cycle"
      }
    >
      <h2>{sample ? "Market signals (last 6 months)" : "Market signals (saved cycles)"}</h2>
      {values.length ? (
        <>
          <svg
            viewBox="0 0 340 60"
            preserveAspectRatio="none"
            role="img"
            aria-label={
              sample
                ? "Illustrative signals gradually increasing from April to September"
                : `${history.length} saved cycles; ${values.join(", ")} findings`
            }
          >
            {points.length > 1 && <path d={`${path} L340,60 L0,60 Z`} fill="#f5f6f8" />}
            <path
              d={path}
              fill="none"
              stroke="#727884"
              strokeWidth="1.05"
              vectorEffect="non-scaling-stroke"
            />
            {points.length === 1 && (
              <circle cx={points[0][0]} cy={points[0][1]} r="2" fill="#727884" />
            )}
          </svg>
          <div className="mf-chart-months">
            {months.map((month, index) => (
              <span key={`${month}-${index}`}>{month}</span>
            ))}
          </div>
        </>
      ) : (
        <p className="mf-chart-empty">No saved research cycles yet.</p>
      )}
    </section>
  );
}

function SignalDetail({
  signal,
  close,
  evidence,
  opportunity,
  investigate,
}: {
  signal?: MarketSignal;
  close: () => void;
  evidence: (signal: MarketSignal) => void;
  opportunity: (id: string) => void;
  investigate: () => void;
}) {
  return (
    <section
      className={`mf-detail${signal ? "" : " mf-detail-empty"}`}
      aria-label="Selected finding details"
    >
      {signal ? (
        <>
          <header className="mf-detail-heading">
            <span className="mf-sr-only">Market signal</span>
            <Button variant="ghost" aria-label="Close finding details" onClick={close}>
              <X size={14} />
            </Button>
          </header>
          <h3>{signal.statement}</h3>
          <div className="mf-detail-meta">
            {signal.meta.map((item) => (
              <span key={item}>{item}</span>
            ))}
          </div>
          <section className="mf-observed">
            <h4>{signal.observationLabel || "Observed change"}</h4>
            <p title={signal.observed}>{signal.observed}</p>
          </section>
          <section className="mf-evidence-section">
            <h4>Evidence</h4>
            <div className="mf-evidence-ledger">
              <div>
                <strong>{signal.supporting}</strong>
                <span>supporting records</span>
              </div>
              <div>
                <strong>{signal.opposing}</strong>
                <span>contradicting records</span>
              </div>
            </div>
            <Button
              variant="ghost"
              className="mf-view-evidence"
              disabled={!signal.supporting && !signal.opposing}
              onClick={() => evidence(signal)}
            >
              <FileText size={13} />
              View evidence
              <ArrowRight size={13} />
            </Button>
            {!!signal.unavailable && (
              <p className="mf-missing-evidence">
                {signal.unavailable} referenced records are unavailable.
              </p>
            )}
          </section>
          <section className="mf-explanation">
            <h4>Why this appears to be happening</h4>
            <p title={signal.explanation}>{signal.explanation}</p>
          </section>
          <section className="mf-implication">
            <h4>Business implication</h4>
            <p title={signal.implication}>{signal.implication}</p>
          </section>
          <section className="mf-opportunities">
            <h4>Affected opportunities</h4>
            {signal.opportunities.length ? (
              signal.opportunities.slice(0, 2).map((item, index) => (
                <Button
                  key={item.id}
                  variant="outline"
                  className="mf-opportunity"
                  onClick={() => opportunity(item.id)}
                >
                  <span className="mf-opportunity-number">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span>
                    {item.title}
                    <small>
                      {item.rank == null
                        ? "Rank not established"
                        : `Rank #${item.rank} in Briefing`}
                    </small>
                  </span>
                  <ChevronRight size={15} />
                </Button>
              ))
            ) : (
              <p>No opportunity linked yet.</p>
            )}
          </section>
          <section className="mf-uncertainty">
            <h4>Critical uncertainty</h4>
            <p title={signal.uncertainty}>{signal.uncertainty}</p>
          </section>
          <section className="mf-next">
            <h4>Next investigation</h4>
            <p title={signal.next}>{signal.next}</p>
            <Button onClick={investigate}>
              Launch investigation
              <ArrowRight size={14} />
            </Button>
          </section>
        </>
      ) : (
        <>
          <span className="mf-sr-only">Market signal</span>
          <h3>Select a finding to inspect</h3>
          <p>Its evidence, business implication and next investigation appear here.</p>
        </>
      )}
    </section>
  );
}

export function ReferenceMarketWorkspace({
  run,
  runs,
  inspect,
  investigate,
  configure,
  researchAction,
  actionLabel,
  actionDisabled,
  sample,
}: Props) {
  const { params, update } = useResearchUrl();
  const router = useRouter();
  const workspace = useRef<HTMLDivElement>(null);
  const selectionTrigger = useRef<HTMLButtonElement>(null);
  const [refreshed, setRefreshed] = useState(false);
  const [mobileInspect, setMobileInspect] = useState(false);
  const [previewInspection, setPreviewInspection] = useState<{
    kind: "evidence" | "opportunity";
    signal: MarketSignal;
  } | null>(null);
  const scope = useMemo(() => marketWorkspaceView(run, "market"), [run]);
  const signals = useMemo<MarketSignal[]>(
    () =>
      sample
        ? referenceMarketSignals
        : scope.findings.map((finding) => ({
            id: finding.id,
            statement: finding.claim.statement,
            category:
              finding.task?.capability === "distribution"
                ? "Distribution"
                : humanLabel(finding.claim.kind),
            direction: null,
            impact: "Unassessed",
            confidence: "Unassessed",
            updated: researchDate(finding.latestRetrieval),
            updatedAt: finding.latestRetrieval || undefined,
            supporting: finding.records.filter((record) =>
              finding.claim.evidenceIds.includes(record.id),
            ).length,
            opposing: finding.records.filter((record) =>
              finding.claim.opposingEvidenceIds.includes(record.id),
            ).length,
            evidenceIds: finding.records.map((record) => record.id),
            meta: [humanLabel(finding.claim.kind), finding.claim.geography, finding.claim.segment],
            observed: finding.claim.statement,
            observationLabel:
              finding.claim.kind === "observation" ? "Observed change" : "Reported signal",
            unavailable: finding.unavailable.length,
            explanation: finding.investigation.summary,
            implication: finding.investigation.changedDecision,
            uncertainty:
              [...new Set([...finding.claim.limitations, ...finding.investigation.gaps])].join(
                " ",
              ) || "No limitations recorded. This does not establish certainty.",
            next:
              finding.opportunities[0]?.test.description ||
              "Review this signal against the mission objective and define the evidence needed for a decision.",
            opportunities: finding.opportunities.map((candidate) => ({
              id: candidate.id,
              title: candidate.title,
              rank:
                run?.ranking.find(
                  (item) => item.candidateId === candidate.id && item.version === candidate.version,
                )?.medianRank ?? null,
            })),
          })),
    [run, sample, scope],
  );
  const category = params.get("marketCategory") || "All";
  const query = params.get("marketQuery") || "";
  const impact = params.get("marketImpact") || "all";
  const confidence = params.get("marketConfidence") || "all";
  const filters = sample
    ? referenceMarketFilters
    : ["All", ...new Set(signals.map((signal) => signal.category))];
  const findings = signals.filter(
    (signal) =>
      (category === "All" ||
        signal.category === (category === "Substitutes" ? "Substitute" : category)) &&
      (impact === "all" || signal.impact === impact) &&
      (confidence === "all" || signal.confidence === confidence) &&
      `${signal.statement} ${signal.category} ${signal.meta.join(" ")}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const selected =
    params.get("marketDetail") === "closed"
      ? undefined
      : findings.find((signal) => signal.id === params.get("marketFinding")) || findings[0];
  useEffect(() => {
    if (mobileInspect && window.matchMedia("(max-width: 1100px)").matches) {
      workspace.current
        ?.querySelector<HTMLButtonElement>('[aria-label="Close finding details"]')
        ?.focus();
    }
  }, [mobileInspect, selected?.id]);
  const reset = () =>
    update({ marketQuery: null, marketCategory: null, marketImpact: null, marketConfidence: null });
  const showEvidence = (signal: MarketSignal) =>
    sample
      ? setPreviewInspection({ kind: "evidence", signal })
      : signal.evidenceIds[0] && inspect({ kind: "evidence", id: signal.evidenceIds[0] });
  const showOpportunity = (id: string) =>
    sample && selected
      ? setPreviewInspection({ kind: "opportunity", signal: selected })
      : inspect({ kind: "candidate", id });
  const metrics = sample
    ? [
        [14, "meaningful signals", "+3 since last cycle"],
        [4, "opportunities affected", "Across current portfolio"],
        [3, "unresolved unknowns", "Require investigation"],
        [2, "investigations running", "41 sources in progress"],
      ]
    : [
        [signals.length, "saved signals", `${scope.records.length} linked evidence records`],
        [scope.opportunities.length, "opportunities affected", "Connected through evidence"],
        [scope.gaps.length, "unresolved unknowns", "Require investigation"],
        [
          scope.tasks.filter((task) => task.status === "running").length,
          "investigations running",
          `${scope.tasks.filter((task) => task.status === "pending").length} queued in this mission`,
        ],
      ];
  return (
    <div
      ref={workspace}
      className={`mf-workspace${mobileInspect && selected ? " mf-mobile-inspecting" : ""}`}
    >
      <header className="mf-page-header">
        <div className="mf-intro">
          <h1>Market</h1>
          <p>External changes that could affect our direction.</p>
          <p>What is changing, why it matters, and what deserves investigation next.</p>
        </div>
        <div className="mf-actions">
          <div className="mf-cycle">
            <span>Last research cycle</span>
            <time dateTime={!sample ? run?.createdAt : undefined}>
              {sample ? "2 hours ago" : run ? researchDate(run.createdAt) : "Not started"}
            </time>
          </div>
          <Button
            variant="ghost"
            aria-label="Refresh market signals"
            onClick={() => {
              router.refresh();
              setRefreshed(true);
            }}
          >
            <RefreshCw size={17} />
          </Button>
          <Button disabled={actionDisabled} onClick={researchAction}>
            {actionLabel}
          </Button>
        </div>
      </header>
      <div className="mf-board">
        <dl className="mf-metrics" aria-label="Market research summary">
          {metrics.map(([number, label, description]) => (
            <div key={label}>
              <dd>{number}</dd>
              <dt>{label}</dt>
              <small>{description}</small>
            </div>
          ))}
        </dl>
        <SignalChart runs={runs} sample={sample} />
        <section className="mf-findings" aria-label="Market findings">
          <div className="mf-filters">
            <div className="mf-chips" role="group" aria-label="Filter signal category">
              {filters.map((label) => (
                <Button
                  key={label}
                  variant="ghost"
                  aria-pressed={category === label}
                  onClick={() => update({ marketCategory: label === "All" ? null : label })}
                >
                  {label}
                </Button>
              ))}
            </div>
            <label className="mf-search">
              <Search size={14} />
              <Input
                type="search"
                aria-label="Search market findings"
                placeholder="Search signals…"
                value={query}
                onChange={(event) => update({ marketQuery: event.target.value || null })}
              />
            </label>
            <Popover.Root>
              <Popover.Trigger asChild>
                <Button
                  variant="outline"
                  className="mf-filter-trigger"
                  aria-label="Finding filters and settings"
                  data-active={impact !== "all" || confidence !== "all"}
                >
                  <Filter size={14} />
                </Button>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content
                  align="end"
                  sideOffset={6}
                  className="research-design-scope rd-market-theme mf-filter-popover"
                >
                  <h3>Finding filters</h3>
                  <label className="mf-category-select">
                    Category
                    <select
                      aria-label="Filter by category"
                      value={category}
                      onChange={(event) =>
                        update({
                          marketCategory: event.target.value === "All" ? null : event.target.value,
                        })
                      }
                    >
                      {filters.map((value) => (
                        <option key={value}>{value}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Impact
                    <select
                      aria-label="Filter by impact"
                      value={impact}
                      onChange={(event) =>
                        update({
                          marketImpact: event.target.value === "all" ? null : event.target.value,
                        })
                      }
                    >
                      <option value="all">All impacts</option>
                      {[...new Set(signals.map((signal) => signal.impact))].map((value) => (
                        <option key={value}>{value}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Confidence
                    <select
                      aria-label="Filter by confidence"
                      value={confidence}
                      onChange={(event) =>
                        update({
                          marketConfidence:
                            event.target.value === "all" ? null : event.target.value,
                        })
                      }
                    >
                      <option value="all">All confidence levels</option>
                      {[...new Set(signals.map((signal) => signal.confidence))].map((value) => (
                        <option key={value}>{value}</option>
                      ))}
                    </select>
                  </label>
                  <Button variant="outline" onClick={reset}>
                    Clear filters
                  </Button>
                  <Popover.Close asChild>
                    <Button
                      variant="ghost"
                      onClick={() => update({ tab: "customers", marketDetail: null }, true)}
                    >
                      Customer research
                      <ArrowRight size={13} />
                    </Button>
                  </Popover.Close>
                  {configure && (
                    <Popover.Close asChild>
                      <Button variant="ghost" onClick={configure}>
                        Research settings
                        <ArrowRight size={13} />
                      </Button>
                    </Popover.Close>
                  )}
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          </div>
          <div
            className="mf-table"
            role="table"
            aria-label="Market findings table"
            aria-rowcount={findings.length + 1}
            aria-colcount={7}
          >
            <div className="mf-table-head" role="rowgroup">
              <div className="mf-table-grid" role="row">
                {[
                  "Finding",
                  "Type",
                  "Direction",
                  "Impact",
                  "Evidence",
                  "Confidence",
                  "Updated",
                ].map((label) => (
                  <span role="columnheader" key={label}>
                    {label}
                  </span>
                ))}
              </div>
            </div>
            <div
              className="mf-table-body"
              role="rowgroup"
              tabIndex={0}
              aria-label="Scrollable findings"
            >
              {findings.map((signal) => (
                <div
                  className="mf-table-grid mf-row"
                  role="row"
                  key={signal.id}
                  data-selected={signal.id === selected?.id}
                >
                  <div role="cell">
                    <button
                      className="mf-finding-select"
                      aria-pressed={signal.id === selected?.id}
                      onClick={(event) => {
                        selectionTrigger.current = event.currentTarget;
                        update({ marketFinding: signal.id, marketDetail: null }, true);
                        setMobileInspect(true);
                      }}
                    >
                      {sample && signal.id === "reference-signal-1" ? (
                        <>
                          Enterprise buyers are shifting toward smaller,
                          <br />
                          lower-commitment plans
                        </>
                      ) : (
                        signal.statement
                      )}
                    </button>
                  </div>
                  <span role="cell" className="mf-type" data-label="Type">
                    {signal.category}
                  </span>
                  <span role="cell" data-label="Direction" className="mf-direction">
                    {signal.direction ? (
                      signal.direction === "up" ? (
                        <ArrowUp size={17} aria-label="Increasing" />
                      ) : (
                        <ArrowRight size={16} aria-label="Moving sideways" />
                      )
                    ) : (
                      <span className="mf-unassessed" title="No measured direction is recorded">
                        Not assessed
                      </span>
                    )}
                  </span>
                  <span role="cell" data-label="Impact">
                    <span className="mf-badge" data-impact={signal.impact}>
                      {signal.impact}
                    </span>
                  </span>
                  <span role="cell" data-label="Evidence">
                    <button
                      className="mf-evidence-count"
                      disabled={!signal.supporting && !signal.opposing}
                      aria-label={`Inspect ${signal.supporting} supporting evidence records for ${signal.statement}`}
                      onClick={() => showEvidence(signal)}
                    >
                      {signal.supporting}
                    </button>
                  </span>
                  <span role="cell" data-label="Confidence">
                    <span className="mf-badge" data-confidence={signal.confidence}>
                      {signal.confidence}
                    </span>
                  </span>
                  <span role="cell" data-label="Updated">
                    <time dateTime={signal.updatedAt}>{signal.updated}</time>
                  </span>
                </div>
              ))}
              {!findings.length && (
                <div className="mf-empty" role="status">
                  <h3>
                    {signals.length
                      ? "No signals match these filters"
                      : "Your market evidence starts here"}
                  </h3>
                  <p>
                    {signals.length
                      ? "Try another category or search term."
                      : "Saved research findings and their source evidence will appear here."}
                  </p>
                  <Button variant="outline" onClick={signals.length ? reset : investigate}>
                    {signals.length ? "Clear filters" : "Review research setup"}
                  </Button>
                </div>
              )}
            </div>
          </div>
        </section>
        <SignalDetail
          key={selected?.id || "empty"}
          signal={selected}
          evidence={showEvidence}
          opportunity={showOpportunity}
          investigate={investigate}
          close={() => {
            update({ marketDetail: "closed" });
            setMobileInspect(false);
            requestAnimationFrame(() => {
              const opener = selectionTrigger.current?.isConnected
                ? selectionTrigger.current
                : workspace.current?.querySelector<HTMLButtonElement>(".mf-finding-select");
              opener?.focus({ preventScroll: true });
            });
          }}
        />
      </div>
      {sample && <span className="mf-sample-label">Sample data · illustrative findings</span>}
      <span className="mf-sr-only" role="status">
        {refreshed ? "Saved market signals refresh requested." : ""}
      </span>
      <Dialog.Root
        open={!!previewInspection}
        onOpenChange={(open) => {
          if (!open) setPreviewInspection(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="mf-dialog-overlay" />
          <Dialog.Content className="research-design-scope rd-market-theme mf-preview-dialog">
            <Dialog.Title>
              {previewInspection?.kind === "evidence"
                ? "Signal evidence"
                : "Lightweight entry product"}
            </Dialog.Title>
            <Dialog.Description>
              Illustrative preview records. These are examples from the supplied reference, not live
              research.
            </Dialog.Description>
            <Dialog.Close asChild>
              <Button
                variant="ghost"
                className="mf-dialog-close"
                aria-label="Close preview inspection"
              >
                <X size={17} />
              </Button>
            </Dialog.Close>
            {previewInspection && (
              <>
                <h3>{previewInspection.signal.statement}</h3>
                {previewInspection.kind === "evidence" ? (
                  <>
                    <p>
                      {previewInspection.signal.supporting} supporting records ·{" "}
                      {previewInspection.signal.opposing} contradicting records in the reference
                      scenario.
                    </p>
                    <h4>Example supporting observation</h4>
                    <p>{previewInspection.signal.observed}</p>
                    <h4>What still needs verification</h4>
                    <p>{previewInspection.signal.uncertainty}</p>
                    <p>
                      Original documents, retrieval dates and source links are not supplied by the
                      screenshot.
                    </p>
                  </>
                ) : (
                  <>
                    <p>{previewInspection.signal.implication}</p>
                    <h4>Proposed test</h4>
                    <p>{previewInspection.signal.next}</p>
                    <p>
                      Rank #2 in the illustrative Briefing. Proposal only; no research or spending
                      has started.
                    </p>
                    <Button
                      onClick={() => {
                        setPreviewInspection(null);
                        investigate();
                      }}
                    >
                      Review investigation
                      <ArrowRight size={14} />
                    </Button>
                  </>
                )}
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
