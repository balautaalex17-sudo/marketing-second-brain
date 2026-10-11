"use client";

import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Plus,
  Search,
  X,
} from "lucide-react";
import { Dialog, Popover, Tabs } from "radix-ui";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ResearchRecord } from "@/lib/research/contracts";
import type { Reference } from "@/lib/strategy/contracts";
import { competitorFromRecord, referenceCompetitors, type Competitor } from "./competitor-data";
import { useResearchUrl } from "./url-state";

const workspaceTabs = [
  "Overview",
  "Comparison",
  "Positioning",
  "Content",
  "Traffic",
  "Features",
  "Go-to-market",
];
const detailTabs = ["Overview", "Strategy", "Content", "Traffic", "Features"];
const formatGrowth = (value: number | null) =>
  value === null ? "Unknown" : `${value > 0 ? "+" : ""}${value}%`;
const formatVisits = (value: number | null) =>
  value === null ? "Unknown" : `${Number(value.toFixed(2))}M`;
const formatDate = (at: string) => {
  const date = new Date(at);
  return Number.isNaN(date.getTime())
    ? at || "Date not recorded"
    : date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "Europe/Bucharest",
      });
};

function CompanyMark({ name }: { name: string }) {
  const colors: Record<string, string> = {
    Notion: "#111719",
    Coda: "#151e25",
    ClickUp: "#f18c6b",
    Asana: "#e56b82",
    Linear: "#7875d1",
    Obsidian: "#9277b6",
    Anytype: "#171a1c",
    Tana: "#101416",
    Afforai: "#101416",
  };
  return (
    <svg className="cf-company-mark" viewBox="0 0 24 24" role="img" aria-label={`${name} mark`}>
      {name === "Asana" ? (
        <g fill={colors[name]}>
          <circle cx="12" cy="6" r="4" />
          <circle cx="6" cy="16" r="4" />
          <circle cx="18" cy="16" r="4" />
        </g>
      ) : name === "Linear" ? (
        <>
          <rect x="1" y="1" width="22" height="22" rx="5" fill={colors[name]} />
          <path d="M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16Z" fill="#172033" />
          <path
            d="m7.6 5.5 11 11M5.5 7.5l11 11M4.3 10.5l9.2 9.2M4.2 13.8l6 6"
            stroke={colors[name]}
            strokeWidth="1.3"
          />
        </>
      ) : name === "Obsidian" ? (
        <path d="M12 1 21 10 16 21 9 24 3 13Z" fill={colors[name]} stroke="#40344e" />
      ) : name === "Tana" ? (
        <>
          <path d="M1 3H23L12 23Z" fill={colors[name]} />
          <path d="m9 7 3 6 3-6Z" fill="white" />
        </>
      ) : name === "Afforai" ? (
        <>
          <path d="m12 1 11 22h-7l-2-5H9l-2 5H1Z" fill={colors[name]} />
          <path d="m12 8-2 5h4Z" fill="white" />
        </>
      ) : name === "Roam Research" ? (
        <g stroke="#21272d" strokeWidth="1.4" fill="none">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 3v18M3 12h18M7 5l10 14M5 17l14-10" />
        </g>
      ) : (
        <>
          <rect x="1" y="1" width="22" height="22" rx="5" fill={colors[name] || "#e7e9ed"} />
          {name === "Notion" && (
            <path d="M2 4q9-6 20 0" fill="none" stroke="#538abc" strokeWidth="4" />
          )}
          <text
            x="12"
            y="18"
            textAnchor="middle"
            fill={name === "Anytype" ? "#d7ad42" : colors[name] ? "white" : "#242932"}
            fontSize="18"
            fontWeight="700"
          >
            {name.charAt(0)}
          </text>
        </>
      )}
    </svg>
  );
}

function Sparkline({ competitor }: { competitor: Competitor }) {
  if (!competitor.trend.length) return <span className="cf-muted">Unknown</span>;
  const min = Math.min(...competitor.trend);
  const max = Math.max(...competitor.trend);
  const points = competitor.trend.map((value, index) => [
    3 + (index * 59) / (competitor.trend.length - 1),
    22 - ((value - min) / Math.max(0.1, max - min)) * 16,
  ]);
  return (
    <svg
      className="cf-sparkline"
      viewBox="0 0 66 28"
      role="img"
      aria-label={`${competitor.name}: illustrative monthly traffic trend`}
    >
      <path
        d={points.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
      />
      {points.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="1.45" fill="currentColor" />
      ))}
    </svg>
  );
}

function Threat({ value }: { value: Competitor["threat"] }) {
  return (
    <span className="cf-threat" data-threat={value}>
      {value}
    </span>
  );
}

function TrafficChart({ competitor, range }: { competitor: Competitor; range: string }) {
  const [metric, setMetric] = useState("visits");
  const raw = range === "3" ? competitor.trend.slice(-3) : competitor.trend;
  const values = metric === "index" ? raw.map((value) => (value / raw[0]) * 100) : raw;
  const maximum =
    metric === "index"
      ? Math.ceil(Math.max(100, ...values) / 100) * 100
      : Math.max(1, Math.ceil(Math.max(0, ...values) / 5) * 5);
  const points = values.map((value, index) => [
    42 + (index * 420) / Math.max(1, values.length - 1),
    115 - (value / maximum) * 99,
  ]);
  const months =
    range === "3" ? ["Jul", "Aug", "Sep"] : ["", "Apr", "May", "Jun", "Jul", "Aug", "Sep"];
  return (
    <section className="cf-traffic-card" aria-label="Traffic trend">
      <header>
        <h2>Traffic trend</h2>
        <select
          aria-label="Traffic chart metric"
          value={metric}
          onChange={(event) => setMetric(event.target.value)}
        >
          <option value="visits">Monthly visits</option>
          <option value="index">Traffic index</option>
        </select>
      </header>
      {values.length ? (
        <svg
          viewBox="0 0 480 142"
          preserveAspectRatio="none"
          role="img"
          aria-label={`${competitor.name} ${competitor.illustrative ? "illustrative" : "recorded"} traffic: ${values.map((value) => Number(value.toFixed(1))).join(", ")}${metric === "visits" ? " million visits" : " index points"}`}
        >
          {[0, 1, 2, 3].map((tick) => (
            <g key={tick}>
              <line
                x1="42"
                x2="462"
                y1={115 - tick * 33}
                y2={115 - tick * 33}
                className="cf-chart-grid"
              />
              <text x="32" y={118 - tick * 33} textAnchor="end">
                {tick === 0
                  ? "0"
                  : `${Number(((maximum * tick) / 3).toFixed(1))}${metric === "visits" ? "M" : ""}`}
              </text>
            </g>
          ))}
          {points.map(([x], i) => (
            <g key={i}>
              <line x1={x} x2={x} y1="16" y2="115" className="cf-chart-grid" />
              <text x={x} y="132" textAnchor="middle">
                {months[i]}
              </text>
            </g>
          ))}
          <path
            d={points.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" ")}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
          {points.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="2" fill="currentColor" />
          ))}
        </svg>
      ) : (
        <div className="cf-chart-empty">
          Traffic history is not recorded.
          <small>Add source-backed measurements before comparing growth.</small>
        </div>
      )}
    </section>
  );
}

function ListCard({ title, values }: { title: string; values: string[] }) {
  return (
    <section className="cf-list-card">
      <h2>{title}</h2>
      {values.length ? (
        <ul>
          {values.map((value, index) => (
            <li key={index}>{value}</li>
          ))}
        </ul>
      ) : (
        <p className="cf-muted">Not recorded yet.</p>
      )}
    </section>
  );
}

export function CompetitorWorkspace({
  records,
  findings,
  references,
  sample,
  disabled,
  add,
  edit,
  inspectEvidence,
  recordAction,
  resetSample,
}: {
  records: ResearchRecord[];
  findings: ResearchRecord[];
  references: Reference[];
  sample: boolean;
  disabled: boolean;
  add: () => void;
  edit: (record: ResearchRecord) => void;
  inspectEvidence: (id: string) => void;
  recordAction: (action: "finding" | "opportunity" | "status", record: ResearchRecord) => void;
  resetSample?: () => void;
}) {
  const { params, update } = useResearchUrl();
  const [inspection, setInspection] = useState<"moves" | "implications" | "evidence" | null>(null);
  const [asOf] = useState(() => (sample ? Date.parse("2026-10-04T00:00:00Z") : Date.now()));
  const inspectionTrigger = useRef<HTMLElement | null>(null);
  function openInspection(value: "moves" | "implications" | "evidence") {
    const active = document.activeElement as HTMLElement | null;
    const popover = active?.closest(".cf-popover");
    inspectionTrigger.current = popover
      ? Array.from(document.querySelectorAll<HTMLElement>("[aria-controls]")).find(
          (element) => element.getAttribute("aria-controls") === popover.id,
        ) || active
      : active;
    setInspection(value);
  }
  const competitors = useMemo(
    () => [
      ...(sample ? referenceCompetitors : []),
      ...records
        .filter(
          (record) =>
            record.status !== "Archived" &&
            (!sample || !["competitor-general", "competitor-tutor"].includes(record.id)),
        )
        .map((record) => competitorFromRecord(record, findings)),
    ],
    [records, findings, sample],
  );
  const view = workspaceTabs.includes(params.get("competitorView") || "")
    ? params.get("competitorView")!
    : "Overview";
  const detail = params.get("competitorDetail") || "Overview";
  const query = params.get("competitorQuery") || "";
  const kind = params.get("competitorType") || "All";
  const range = ["3", "6", "12"].includes(params.get("competitorRange") || "")
    ? params.get("competitorRange")!
    : "6";
  const filtered = competitors.filter(
    (competitor) =>
      (kind === "All" || competitor.kind === kind) &&
      `${competitor.name} ${competitor.domain} ${competitor.keyMove}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / 10));
  const requestedPage = Number(params.get("competitorPage")) || 1;
  const page = Math.max(1, Math.min(totalPages, Math.floor(requestedPage)));
  const shown = filtered.slice((page - 1) * 10, page * 10);
  const selected =
    filtered.find(
      (competitor) => competitor.id === (params.get("selected") || params.get("competitor")),
    ) || shown[0];
  const inspecting = params.get("competitorInspect") === "open";
  useEffect(() => {
    if (inspecting && window.matchMedia("(max-width: 1100px)").matches) {
      document.querySelector<HTMLButtonElement>(".cf-detail-close")?.focus();
    }
  }, [inspecting, selected?.id]);
  const metrics = [
    [
      competitors.length,
      "Competitors tracked",
      sample ? "+2 this month" : "Saved in this workspace",
    ],
    [sample ? 5 : "Unknown", "Growing faster", "vs. previous period"],
    [sample ? 3 : "Unknown", "New entrants", "in your market"],
    [sample ? 7 : "Unknown", "Key opportunities", "to exploit"],
  ];
  const choose = (competitor: Competitor) => {
    update({ competitor: competitor.id, selected: null, competitorInspect: "open" }, true);
  };
  const columns =
    view === "Overview"
      ? ["Competitor", "Type", "Market share", "Traffic (MoM)", "Growth", "Threat", "Key moves", ""]
      : view === "Comparison"
        ? ["Competitor", "Type", "Market share", "Pricing", "Threat"]
        : view === "Traffic"
          ? ["Competitor", "Monthly visits", "Traffic (MoM)", "Growth"]
          : ["Competitor", view === "Go-to-market" ? "Acquisition channels" : view];
  const cutoff = new Date(asOf);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - Number(range));
  const visibleMoves =
    selected?.moves.filter((move) => {
      const timestamp = Date.parse(move.at);
      return Number.isNaN(timestamp) || timestamp >= cutoff.getTime();
    }) || [];
  const showAllMoves = () => openInspection("moves");
  return (
    <div className={`cf-workspace${inspecting ? " cf-inspecting" : ""}`}>
      <header className="mf-page-header cf-page-header">
        <div className="mf-intro">
          <h1>Competitors</h1>
          <p>Understand who you’re up against, how they’re moving, and where we can win.</p>
        </div>
        <div className="mf-actions">
          <select
            className="cf-range"
            aria-label="Competitor date range"
            value={range}
            onChange={(event) =>
              update({ competitorRange: event.target.value === "6" ? null : event.target.value })
            }
          >
            <option value="3">Last 3 months</option>
            <option value="6">Last 6 months</option>
            <option value="12">Last 12 months</option>
          </select>
          <Button disabled={disabled} onClick={add}>
            <Plus size={14} /> Add competitor
          </Button>
        </div>
      </header>
      <Tabs.Root
        value={view}
        onValueChange={(value) => update({ competitorView: value === "Overview" ? null : value })}
        className="cf-primary-panel"
      >
        <Tabs.List className="cf-tabs cf-workspace-tabs" aria-label="Competitor workspace views">
          {workspaceTabs.map((label) => (
            <Tabs.Trigger key={label} value={label}>
              {label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        <dl className="cf-metrics" aria-label="Competitor research summary">
          {metrics.map(([value, label, note]) => (
            <div key={label}>
              <dd>{value}</dd>
              <dt>{label}</dt>
              <small data-positive={String(note).startsWith("+")}>{note}</small>
            </div>
          ))}
        </dl>
        <div className="cf-toolbar">
          <label className="cf-search">
            <Search size={14} aria-hidden="true" />
            <Input
              type="search"
              aria-label="Search competitors"
              placeholder="Search competitors..."
              value={query}
              onChange={(event) =>
                update({ competitorQuery: event.target.value || null, competitorPage: null })
              }
            />
          </label>
          <div className="cf-filters" role="group" aria-label="Filter competitor type">
            {["All", "Direct", "Indirect", "Emerging"].map((label) => (
              <Button
                variant="ghost"
                key={label}
                aria-pressed={kind === label}
                onClick={() =>
                  update({ competitorType: label === "All" ? null : label, competitorPage: null })
                }
              >
                {label}
              </Button>
            ))}
          </div>
        </div>
        <Tabs.Content value={view} className="cf-table-content">
          <div
            role="table"
            aria-label={`${view} competitor table`}
            aria-colcount={columns.length}
            aria-rowcount={filtered.length + 1}
            className={`cf-table cf-table-${view === "Overview" ? "overview" : view === "Comparison" ? "comparison" : view === "Traffic" ? "traffic" : "analysis"}`}
          >
            <div role="rowgroup" className="cf-table-head">
              <div role="row" className="cf-table-grid">
                {columns.map((column, index) => (
                  <span role="columnheader" key={index}>
                    {column || <span className="cf-sr-only">Actions</span>}
                  </span>
                ))}
              </div>
            </div>
            <div
              role="rowgroup"
              className="cf-table-body"
              aria-label="Competitor rows"
              tabIndex={0}
            >
              {shown.map((competitor) => (
                <div
                  role="row"
                  className="cf-table-grid cf-row"
                  key={competitor.id}
                  data-selected={selected?.id === competitor.id}
                  onClick={() => choose(competitor)}
                >
                  <div role="cell">
                    <button
                      className="cf-company"
                      aria-pressed={selected?.id === competitor.id}
                      onClick={(event) => {
                        event.stopPropagation();
                        choose(competitor);
                      }}
                    >
                      <CompanyMark name={competitor.name} />
                      <span>
                        <strong>{competitor.name}</strong>
                        <small>{competitor.domain}</small>
                      </span>
                    </button>
                  </div>
                  {view === "Overview" ? (
                    <>
                      <span role="cell">{competitor.kind}</span>
                      <span role="cell">
                        {competitor.share === null ? "Unknown" : `${competitor.share}%`}
                      </span>
                      <span role="cell">
                        <Sparkline competitor={competitor} />
                      </span>
                      <span
                        role="cell"
                        className="cf-growth"
                        data-negative={(competitor.growth ?? 0) < 0}
                      >
                        {formatGrowth(competitor.growth)}
                      </span>
                      <span role="cell">
                        <Threat value={competitor.threat} />
                      </span>
                      <span role="cell" className="cf-key-move" title={competitor.keyMove}>
                        {competitor.keyMove}
                      </span>
                      <span role="cell" onClick={(event) => event.stopPropagation()}>
                        <Popover.Root>
                          <Popover.Trigger asChild>
                            <Button
                              variant="ghost"
                              className="cf-row-menu"
                              aria-label={`Actions for ${competitor.name}`}
                            >
                              <MoreHorizontal size={15} />
                            </Button>
                          </Popover.Trigger>
                          <Popover.Portal>
                            <Popover.Content
                              className="research-design-scope rd-market-theme cf-popover"
                              align="end"
                              sideOffset={4}
                            >
                              <Popover.Close asChild>
                                <Button variant="ghost" onClick={() => choose(competitor)}>
                                  View intelligence
                                </Button>
                              </Popover.Close>
                              {competitor.record && (
                                <Popover.Close asChild>
                                  <Button
                                    variant="ghost"
                                    disabled={disabled}
                                    onClick={() => edit(competitor.record!)}
                                  >
                                    Edit competitor
                                  </Button>
                                </Popover.Close>
                              )}
                              <Popover.Close asChild>
                                <Button
                                  variant="ghost"
                                  onClick={() => {
                                    choose(competitor);
                                    openInspection("evidence");
                                  }}
                                >
                                  View evidence
                                </Button>
                              </Popover.Close>
                            </Popover.Content>
                          </Popover.Portal>
                        </Popover.Root>
                      </span>
                    </>
                  ) : view === "Comparison" ? (
                    <>
                      <span role="cell">{competitor.kind}</span>
                      <span role="cell">
                        {competitor.share === null ? "Unknown" : `${competitor.share}%`}
                      </span>
                      <span role="cell">
                        {competitor.intelligence.Pricing.join(" ") || "Not recorded"}
                      </span>
                      <span role="cell">
                        <Threat value={competitor.threat} />
                      </span>
                    </>
                  ) : view === "Traffic" ? (
                    <>
                      <span role="cell">{formatVisits(competitor.visits)}</span>
                      <span role="cell">
                        <Sparkline competitor={competitor} />
                      </span>
                      <span
                        role="cell"
                        className="cf-growth"
                        data-negative={(competitor.growth ?? 0) < 0}
                      >
                        {formatGrowth(competitor.growth)}
                      </span>
                    </>
                  ) : (
                    <span role="cell">
                      {competitor.intelligence[view]?.join(" ") ||
                        "Not recorded yet. Add evidence to assess this area."}
                    </span>
                  )}
                </div>
              ))}
              {!shown.length && (
                <div className="cf-empty" role="status">
                  <h2>
                    {competitors.length ? "No competitors match" : "Start tracking competitors"}
                  </h2>
                  <p>
                    {competitors.length
                      ? "Try another name or competitor type."
                      : "Add a competitor to build a profile from saved evidence."}
                  </p>
                  <Button
                    variant="outline"
                    disabled={!competitors.length && disabled}
                    onClick={
                      competitors.length
                        ? () =>
                            update({
                              competitorQuery: null,
                              competitorType: null,
                              competitorPage: null,
                            })
                        : add
                    }
                  >
                    {competitors.length ? "Clear filters" : "Add competitor"}
                  </Button>
                </div>
              )}
            </div>
          </div>
        </Tabs.Content>
        <footer className="cf-table-footer">
          <span>
            Showing {shown.length} of {filtered.length} competitors
            {sample && (
              <small title="Illustrative screenshot examples. Added records stay in this browser.">
                {" "}
                · Sample data
              </small>
            )}
          </span>
          <nav aria-label="Competitor pagination">
            <Button
              variant="outline"
              aria-label="Previous competitor page"
              disabled={page === 1}
              onClick={() => update({ competitorPage: String(page - 1), competitor: null })}
            >
              <ChevronLeft size={13} />
            </Button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((number) => (
              <Button
                variant="outline"
                key={number}
                aria-label={`Competitor page ${number}`}
                aria-current={page === number ? "page" : undefined}
                onClick={() => update({ competitorPage: String(number), competitor: null })}
              >
                {number}
              </Button>
            ))}
            <Button
              variant="outline"
              aria-label="Next competitor page"
              disabled={page === totalPages}
              onClick={() => update({ competitorPage: String(page + 1), competitor: null })}
            >
              <ChevronRight size={13} />
            </Button>
          </nav>
        </footer>
      </Tabs.Root>
      <aside
        key={selected?.id || "empty"}
        className="cf-detail-panel"
        aria-label="Selected competitor intelligence"
      >
        <Button
          variant="ghost"
          className="cf-detail-close"
          aria-label="Close competitor details"
          onClick={() => {
            update({ competitorInspect: null });
            requestAnimationFrame(() =>
              document
                .querySelector<HTMLButtonElement>('.cf-row[data-selected="true"] .cf-company')
                ?.focus(),
            );
          }}
        >
          <ChevronLeft size={14} /> Back to competitors
        </Button>
        {selected ? (
          <>
            <header className="cf-profile-header">
              <CompanyMark name={selected.name} />
              <div>
                <h2>{selected.name}</h2>
                <p>{selected.domain}</p>
              </div>
              <span>
                {selected.kind === "Not assessed"
                  ? "Type not assessed"
                  : `${selected.kind} competitor`}
              </span>
            </header>
            <Tabs.Root
              value={detail}
              onValueChange={(value) =>
                update({ competitorDetail: value === "Overview" ? null : value })
              }
              className="cf-detail-tabs-root"
            >
              <div className="cf-detail-navigation">
                <Tabs.List className="cf-tabs" aria-label="Selected competitor views">
                  {detailTabs.map((label) => (
                    <Tabs.Trigger key={label} value={label}>
                      {label}
                    </Tabs.Trigger>
                  ))}
                </Tabs.List>
                <Popover.Root>
                  <Popover.Trigger asChild>
                    <Button
                      variant="ghost"
                      className="cf-more"
                      aria-label="More competitor intelligence"
                    >
                      More <ChevronRight size={11} />
                    </Button>
                  </Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Content
                      className="research-design-scope rd-market-theme cf-popover"
                      align="end"
                      sideOffset={6}
                    >
                      {[
                        "Positioning",
                        "Pricing",
                        "Go-to-market",
                        "Campaigns",
                        "Funding",
                        "Hiring",
                      ].map((label) => (
                        <Popover.Close asChild key={label}>
                          <Button
                            variant="ghost"
                            onClick={() => update({ competitorDetail: label })}
                          >
                            {label}
                          </Button>
                        </Popover.Close>
                      ))}
                      <Popover.Close asChild>
                        <Button variant="ghost" onClick={() => openInspection("evidence")}>
                          Evidence
                        </Button>
                      </Popover.Close>
                      {selected.record && (
                        <>
                          <Popover.Close asChild>
                            <Button
                              variant="ghost"
                              disabled={disabled}
                              onClick={() => edit(selected.record!)}
                            >
                              Edit profile
                            </Button>
                          </Popover.Close>
                          {[
                            ["finding", "Record finding"],
                            ["opportunity", "Create opportunity"],
                            ["status", "Review status"],
                          ].map(([action, label]) => (
                            <Popover.Close asChild key={action}>
                              <Button
                                variant="ghost"
                                disabled={disabled}
                                onClick={() =>
                                  recordAction(
                                    action as "finding" | "opportunity" | "status",
                                    selected.record!,
                                  )
                                }
                              >
                                {label}
                              </Button>
                            </Popover.Close>
                          ))}
                        </>
                      )}
                      {resetSample && (
                        <Popover.Close asChild>
                          <Button variant="ghost" disabled={disabled} onClick={resetSample}>
                            Reset sample
                          </Button>
                        </Popover.Close>
                      )}
                    </Popover.Content>
                  </Popover.Portal>
                </Popover.Root>
              </div>
              <Tabs.Content
                value={detail}
                aria-label={`${selected.name} ${detail} intelligence`}
                className={`cf-detail-content${detail === "Overview" ? "" : " cf-deep-content"}`}
              >
                {detail === "Overview" ? (
                  <>
                    <p className="cf-description">{selected.description}</p>
                    <dl className="cf-kpis">
                      <div>
                        <dd>{selected.share === null ? "Unknown" : `${selected.share}%`}</dd>
                        <dt>Est. market share</dt>
                      </div>
                      <div>
                        <dd>{formatVisits(selected.visits)}</dd>
                        <dt>Monthly visits</dt>
                        {selected.growth !== null && (
                          <small className="cf-growth" data-negative={selected.growth < 0}>
                            {formatGrowth(selected.growth)}
                          </small>
                        )}
                      </div>
                      <div>
                        <dd>{selected.revenue || "Unknown"}</dd>
                        <dt>Est. revenue</dt>
                        {selected.revenueGrowth !== null && (
                          <small className="cf-growth">
                            {formatGrowth(selected.revenueGrowth)}
                          </small>
                        )}
                      </div>
                      <div data-threat={selected.threat}>
                        <dd>{selected.threat}</dd>
                        <dt>Competitive threat</dt>
                      </div>
                    </dl>
                    <TrafficChart competitor={selected} range={range} />
                    <div className="cf-strengths">
                      <ListCard title="Key strengths" values={selected.strengths} />
                      <ListCard title="Key weaknesses" values={selected.weaknesses} />
                    </div>
                    <section className="cf-moves">
                      <header>
                        <h2>Recent moves</h2>
                        <Button variant="ghost" onClick={showAllMoves}>
                          View all
                        </Button>
                      </header>
                      <div>
                        {visibleMoves.slice(0, 4).map((move, i) => (
                          <div className="cf-move" key={i}>
                            <time dateTime={move.at}>{formatDate(move.at)}</time>
                            <span>{move.text}</span>
                          </div>
                        ))}
                        {!visibleMoves.length && (
                          <p className="cf-muted">No competitor changes recorded in this period.</p>
                        )}
                      </div>
                    </section>
                    <section className="cf-implications">
                      <h2>Implications for us</h2>
                      {selected.implications.length ? (
                        <ul>
                          {selected.implications.map((text, i) => (
                            <li key={i}>{text}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="cf-muted">No implications recorded.</p>
                      )}
                      <Button
                        variant="ghost"
                        aria-label="Review competitive implications"
                        onClick={() => openInspection("implications")}
                      >
                        <ArrowRight size={14} />
                      </Button>
                    </section>
                  </>
                ) : detail === "Traffic" ? (
                  <>
                    <h2>{selected.name} traffic</h2>
                    <p className="cf-muted">
                      {selected.illustrative
                        ? "Illustrative monthly values from the reference scenario."
                        : "Only source-backed measurements appear here."}
                    </p>
                    <TrafficChart competitor={selected} range={range} />
                    <h3>Recorded measurements</h3>
                    {selected.trend.length ? (
                      <table className="cf-data-table">
                        <thead>
                          <tr>
                            <th>Period</th>
                            <th>Monthly visits</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selected.trend.map((value, i) => (
                            <tr key={i}>
                              <td>{["Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep"][i]}</td>
                              <td>{formatVisits(value)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <p>Traffic measurements are unknown.</p>
                    )}
                  </>
                ) : (
                  <>
                    <h2>{detail}</h2>
                    <p className="cf-muted">
                      {selected.name} ·{" "}
                      {selected.illustrative
                        ? "Illustrative intelligence"
                        : "Saved research profile"}
                    </p>
                    {selected.intelligence[detail]?.length ? (
                      <ul className="cf-analysis-lines">
                        {selected.intelligence[detail].map((line, i) => (
                          <li key={i}>{line}</li>
                        ))}
                      </ul>
                    ) : (
                      <p>No {detail.toLowerCase()} evidence recorded for this competitor.</p>
                    )}
                    <h3>Evidence and limitations</h3>
                    <p>
                      {selected.illustrative
                        ? "This preview uses the supplied reference scenario. Source documents and verified measurements were not supplied."
                        : selected.record?.unknowns.join(" ") ||
                          "Review the original sources before acting on this profile."}
                    </p>
                    <Button variant="outline" onClick={() => openInspection("evidence")}>
                      View evidence
                      <ArrowRight size={14} />
                    </Button>
                  </>
                )}
              </Tabs.Content>
            </Tabs.Root>
          </>
        ) : (
          <div className="cf-empty">
            <h2>Select a competitor</h2>
            <p>Its company profile and recorded intelligence will appear here.</p>
          </div>
        )}
      </aside>
      <Dialog.Root
        open={!!inspection && !!selected}
        onOpenChange={(open) => {
          if (!open) setInspection(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="mf-dialog-overlay" />
          <Dialog.Content
            className="research-design-scope rd-market-theme mf-preview-dialog cf-inspection-dialog"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              requestAnimationFrame(() => {
                if (inspectionTrigger.current?.isConnected)
                  inspectionTrigger.current.focus({ preventScroll: true });
              });
            }}
          >
            <Dialog.Title>
              {inspection === "moves"
                ? "Recent moves"
                : inspection === "implications"
                  ? "Implications for us"
                  : "Competitor evidence"}
            </Dialog.Title>
            <Dialog.Description>
              {selected?.name} ·{" "}
              {selected?.illustrative
                ? "Illustrative sample. These are not verified company claims."
                : "Saved workspace research and source references."}
            </Dialog.Description>
            <Dialog.Close asChild>
              <Button
                variant="ghost"
                className="mf-dialog-close"
                aria-label="Close competitor inspection"
              >
                <X size={17} />
              </Button>
            </Dialog.Close>
            {selected &&
              (inspection === "moves" ? (
                <div>
                  {visibleMoves.map((move, i) => (
                    <div className="cf-move" key={i}>
                      <time>{formatDate(move.at)}</time>
                      <span>{move.text}</span>
                    </div>
                  ))}
                  {!visibleMoves.length && <p>No moves recorded in this period.</p>}
                </div>
              ) : inspection === "implications" ? (
                <>
                  <ul>
                    {selected.implications.map((text, i) => (
                      <li key={i}>{text}</li>
                    ))}
                  </ul>
                  <p>
                    These are proposed responses. Review evidence and approve a plan before starting
                    work.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    {selected.illustrative
                      ? "The attached screenshot supplies this example's values and events. Original sources and retrieval dates are unavailable."
                      : selected.record?.source || "No source recorded."}
                  </p>
                  {selected.evidenceIds.length ? (
                    selected.evidenceIds.map((id) => (
                      <Button variant="outline" key={id} onClick={() => inspectEvidence(id)}>
                        {references.find((reference) => reference.id === id)?.title || id}
                        <ArrowRight size={14} />
                      </Button>
                    ))
                  ) : (
                    <p>No source evidence linked.</p>
                  )}
                  {selected.record && (
                    <>
                      <p>Observed: {selected.record.observedAt || "Date not recorded"}</p>
                      <p>Updated: {formatDate(selected.record.updatedAt)}</p>
                      <h3>Unresolved questions</h3>
                      <ul>
                        {selected.record.unknowns.map((line, i) => (
                          <li key={i}>{line}</li>
                        ))}
                      </ul>
                    </>
                  )}
                </>
              ))}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
