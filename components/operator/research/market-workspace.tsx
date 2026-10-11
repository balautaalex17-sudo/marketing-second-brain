"use client";

import {
  ArrowRight,
  FileText,
  Filter,
  Globe2,
  RefreshCw,
  Search,
  X,
  CircleHelp,
  ScanSearch,
  Files,
  Compass,
  Gauge,
  UsersRound,
  Target,
  FlaskConical,
  TriangleAlert,
  CalendarDays,
  CircleDashed,
  Info,
  Eye,
  Quote,
  Clock3,
} from "lucide-react";
import { Popover } from "radix-ui";
import { useMemo, useRef } from "react";
import dynamic from "next/dynamic";
import type { ReportSeries } from "@/components/ui/area-chart-1";

const IncidentReportCard = dynamic(() => import("@/components/ui/area-chart-1"), {
  ssr: false,
  loading: () => (
    <section className="report-card report-card-loading" role="status">
      Loading research history…
    </section>
  ),
});
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { ResearchRun } from "@/lib/research-engine/contracts";
import {
  marketFindingHistory,
  marketModes,
  marketWorkspaceView,
  type MarketMode,
} from "@/lib/research-engine/market-workspace";
import { humanLabel, researchDate } from "@/lib/research-engine/presentation";
import type { Inspection } from "./briefing";
import { useResearchUrl } from "./url-state";
import { MarketDisclosureSummary } from "./market-disclosure";
import { ReferenceMarketWorkspace } from "./reference-market-workspace";

const copy = {
  market: {
    description: "External changes that could affect our direction.",
    purpose: "What is changing, why it matters, and what deserves investigation next.",
    empty: "Your market evidence starts here",
    guidance:
      "No market or distribution findings are saved in this mission. Research will separate observed changes from source claims and unresolved questions.",
  },
  customers: {
    description: "Customer needs and buying decisions that could affect our direction.",
    purpose: "What customers want, what the evidence supports, and what to investigate next.",
    empty: "Build a clearer picture of your customers",
    guidance:
      "No customer or offer findings are saved in this mission. Customer evidence will appear here with its segment, source and commercial implication.",
  },
};
const kinds = [
  ["all", "All"],
  ["observation", "Observations"],
  ["source_claim", "Source claims"],
  ["interpretation", "Interpretations"],
  ["assumption", "Assumptions"],
  ["prediction", "Predictions"],
] as const;
type Finding = ReturnType<typeof marketWorkspaceView>["findings"][number];
const findingIcons = {
  observation: Eye,
  source_claim: Quote,
  interpretation: ScanSearch,
  assumption: CircleHelp,
  prediction: Clock3,
};

function FindingHistory({
  runs,
  mode,
  sample,
  run,
}: {
  runs: ResearchRun[];
  mode: MarketMode;
  sample: boolean;
  run?: ResearchRun;
}) {
  const series = useMemo<ReportSeries[]>(() => {
    const history = marketFindingHistory(runs, mode);
    const cycles = history.map((point) => ({
      at: new Date(point.at),
      findings: marketWorkspaceView(
        runs.find((item) => item.id === point.id),
        mode,
      ).findings,
    }));
    return [
      { key: "Observations", color: "#6951ad", accepts: (kind: string) => kind === "observation" },
      {
        key: "Source claims",
        color: "#9d81cc",
        accepts: (kind: string) => kind === "source_claim",
      },
      {
        key: "Other findings",
        color: "#c7b6df",
        accepts: (kind: string) => !["observation", "source_claim"].includes(kind),
      },
    ].map(({ key, color, accepts }) => ({
      key,
      color,
      data: cycles.map((cycle) => ({
        key: cycle.at,
        data: cycle.findings.filter((item) => accepts(item.claim.kind)).length,
      })),
    }));
  }, [runs, mode]);
  const selected = useMemo(() => marketWorkspaceView(run, mode), [run, mode]);
  return (
    <IncidentReportCard
      title={mode === "market" ? "Market activity" : "Customer activity"}
      description="Findings across saved research cycles"
      series={series}
      sample={sample}
      metrics={[
        { label: "Saved findings", value: selected.findings.length, Icon: ScanSearch },
        { label: "Linked evidence", value: selected.records.length, Icon: Files },
        { label: "Open questions", value: selected.gaps.length, Icon: CircleHelp },
      ]}
    />
  );
}

function FindingInspector({
  finding,
  mode,
  run,
  inspect,
  investigate,
  close,
}: {
  finding?: Finding;
  mode: MarketMode;
  run?: ResearchRun;
  inspect: (value: Inspection) => void;
  investigate: () => void;
  close: () => void;
}) {
  const cited =
    finding?.records.filter((source) => finding.claim.evidenceIds.includes(source.id)) ?? [];
  const opposing =
    finding?.records.filter((source) => finding.claim.opposingEvidenceIds.includes(source.id)) ??
    [];
  const limitations = [
    ...new Set([...(finding?.claim.limitations ?? []), ...(finding?.investigation.gaps ?? [])]),
  ];
  const next = finding?.opportunities[0];
  return (
    <section className="mw-inspector" aria-label="Selected finding details" tabIndex={0}>
      {finding ? (
        <>
          <header className="mw-inspector-heading">
            <span className="mw-detail-label">
              {mode === "market" ? "Market signal" : "Customer signal"}
            </span>
            <Button variant="ghost" aria-label="Close finding details" onClick={close}>
              <X size={12} aria-hidden="true" />
            </Button>
          </header>
          <h3>{finding.claim.statement}</h3>
          <p className="mw-inspector-meta">
            {humanLabel(finding.claim.kind)} · {finding.claim.geography} · {finding.claim.segment}
          </p>
          <section>
            <h4>{finding.claim.kind === "observation" ? "Observed change" : "Reported signal"}</h4>
            <p>{finding.claim.statement}</p>
          </section>
          <section>
            <h4>
              <Files size={14} aria-hidden="true" /> Evidence
            </h4>
            <div className="mw-evidence-ledger">
              <div>
                <strong>{cited.length}</strong>
                <span>cited records</span>
              </div>
              <div>
                <strong>{opposing.length}</strong>
                <span>opposing records</span>
              </div>
            </div>
            <Button
              variant="ghost"
              className="mw-view-evidence"
              disabled={!finding.records.length}
              onClick={() => inspect({ kind: "evidence", id: finding.records[0].id })}
            >
              <FileText size={12} aria-hidden="true" /> View evidence{" "}
              <ArrowRight size={12} aria-hidden="true" />
            </Button>
            {!!finding.unavailable.length && (
              <p className="mw-warning">
                {finding.unavailable.length} referenced records are unavailable.
              </p>
            )}
          </section>
          <section>
            <h4>Why this appears to be happening</h4>
            <p>{finding.investigation.summary}</p>
          </section>
          <section>
            <h4>
              <Compass size={14} aria-hidden="true" /> Business implication
            </h4>
            <p>{finding.investigation.changedDecision}</p>
          </section>
          <section>
            <h4>Affected opportunities</h4>
            {finding.opportunities.length ? (
              finding.opportunities.map((candidate) => {
                const rank = run?.ranking.find(
                  (item) => item.candidateId === candidate.id && item.version === candidate.version,
                )?.medianRank;
                return (
                  <Button
                    variant="outline"
                    className="mw-opportunity-link"
                    key={candidate.id}
                    onClick={() => inspect({ kind: "candidate", id: candidate.id })}
                  >
                    <span className="mw-opportunity-rank">
                      {rank == null ? "—" : String(rank).padStart(2, "0")}
                    </span>
                    <span>
                      {candidate.title}
                      <small>
                        {rank == null ? "Rank not established" : `Rank ${rank} in Briefing`}
                      </small>
                    </span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </Button>
                );
              })
            ) : (
              <p>No opportunity is linked to this evidence.</p>
            )}
          </section>
          <section>
            <h4>
              <TriangleAlert size={14} aria-hidden="true" /> Critical uncertainty
            </h4>
            {limitations.length ? (
              <ul>
                {limitations.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            ) : (
              <p>No limitations recorded. This does not establish certainty.</p>
            )}
          </section>
          <section className="mw-next-test">
            <h4>
              <FlaskConical size={14} aria-hidden="true" /> Next investigation
            </h4>
            <p>
              {next?.test.description ||
                "Review this signal against the mission objective and define the evidence needed for a decision."}
            </p>
            <Button
              onClick={next ? () => inspect({ kind: "candidate", id: next.id }) : investigate}
            >
              {next ? "Inspect proposed test" : "Launch investigation"}
              <ArrowRight size={13} aria-hidden="true" />
            </Button>
            {next && <small>Proposal only · review design and cost</small>}
          </section>
          <details className="mw-source-details mw-disclosure mw-disclosure-compact">
            <MarketDisclosureSummary
              icon={FileText}
              title="Source excerpts & retrieval dates"
              description="Read the original source context."
              meta={finding.records.length}
            />
            <div className="mw-disclosure-body">
              {finding.records.length ? (
                finding.records.map((source) => (
                  <div className="mw-source-excerpt" key={source.id}>
                    <p>
                      {source.content.length > 480
                        ? `${source.content.slice(0, 480)}…`
                        : source.content}
                    </p>
                    <Button
                      variant="ghost"
                      onClick={() => inspect({ kind: "evidence", id: source.id })}
                    >
                      <FileText size={12} aria-hidden="true" />
                      <span>{source.locator || source.sourceId}</span>
                      <ArrowRight size={12} aria-hidden="true" />
                    </Button>
                    <small>
                      {finding.claim.opposingEvidenceIds.includes(source.id)
                        ? "Opposing reference"
                        : "Cited reference"}{" "}
                      · {humanLabel(source.kind)} · Retrieved {researchDate(source.retrievedAt)}
                    </small>
                  </div>
                ))
              ) : (
                <p>No source record is available. This finding needs evidence.</p>
              )}
            </div>
          </details>
        </>
      ) : (
        <>
          <span className="mw-detail-label">Decision context</span>
          <h3>Select a finding to inspect</h3>
          <p>Its evidence, interpretation and business implications appear here.</p>
          <ol className="mw-context-path">
            <li>Observed change or customer signal</li>
            <li>Source evidence and opposing records</li>
            <li>Business implication and uncertainty</li>
            <li>Opportunity and proposed test</li>
          </ol>
          <p className="mw-inspector-footnote">
            Missing research stays visible. A source claim is not measured demand.
          </p>
        </>
      )}
    </section>
  );
}

export function MarketWorkspace(props: Parameters<typeof CustomerWorkspace>[0]) {
  return props.mode === "market" ? (
    <ReferenceMarketWorkspace {...props} />
  ) : (
    <CustomerWorkspace {...props} />
  );
}

function CustomerWorkspace({
  heading = "Market",
  run,
  runs,
  mode,
  inspect,
  investigate,
  configure,
  researchAction,
  actionLabel,
  actionDisabled,
  sample,
}: {
  heading?: string;
  run?: ResearchRun;
  runs: ResearchRun[];
  mode: MarketMode;
  inspect: (value: Inspection) => void;
  investigate: () => void;
  configure?: () => void;
  researchAction: () => void;
  actionLabel: string;
  actionDisabled: boolean;
  sample: boolean;
}) {
  const { params, update } = useResearchUrl();
  const workspace = useRef<HTMLDivElement>(null);
  const selectionTrigger = useRef<HTMLButtonElement>(null);
  const scope = useMemo(() => marketWorkspaceView(run, mode), [run, mode]);
  const queryKey = `${mode}Query`,
    kindKey = `${mode}Kind`,
    segmentKey = `${mode}Segment`,
    selectionKey = `${mode}Finding`,
    detailKey = `${mode}Detail`;
  const query = params.get(queryKey) || "",
    kind = params.get(kindKey) || "all",
    segment = params.get(segmentKey) || "all";
  const findings = scope.findings.filter(
    (finding) =>
      (kind === "all" || finding.claim.kind === kind) &&
      (segment === "all" || finding.claim.segment === segment) &&
      [
        finding.claim.statement,
        finding.claim.segment,
        finding.claim.geography,
        finding.investigation.changedDecision,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const selected =
    params.get(detailKey) === "closed"
      ? undefined
      : (findings.find((finding) => finding.id === params.get(selectionKey)) ?? findings[0]);
  const segments = [...new Set(scope.findings.map((finding) => finding.claim.segment))];
  const reset = () => update({ [queryKey]: null, [kindKey]: null, [segmentKey]: null });

  return (
    <Tabs
      ref={workspace}
      value={mode}
      className="mw-workspace"
      onValueChange={(next) => {
        if (marketModes.includes(next as MarketMode))
          update(
            {
              tab: next,
              inspect: null,
              inspectKind: null,
              focus: null,
              selected: null,
              q: null,
              filter: null,
              findings: null,
            },
            true,
          );
      }}
    >
      <header className="mw-page-header">
        <div className="mw-page-intro">
          <div className="mw-title-line">
            <h1>{heading}</h1>
            <TabsList aria-label="Market research scope" className="mw-view-tabs">
              <TabsTrigger value="market">
                <Globe2 size={14} aria-hidden="true" /> Market
              </TabsTrigger>
              <TabsTrigger value="customers">
                <UsersRound size={14} aria-hidden="true" /> Customers
              </TabsTrigger>
            </TabsList>
          </div>
          <p>{copy[mode].description}</p>
          <p className="mw-purpose">{copy[mode].purpose}</p>
          {sample && <span className="mw-sample-label">Sample data · illustrative findings</span>}
        </div>
        <div className="mw-page-actions">
          <div className="mw-last-cycle">
            <span>{sample ? "Illustrative research cycle" : "Last research cycle"}</span>
            <time dateTime={run?.createdAt}>
              {run ? researchDate(run.createdAt) : "Not started"}
            </time>
          </div>
          <Button variant="ghost" aria-label="Review research refresh" onClick={investigate}>
            <RefreshCw size={14} aria-hidden="true" />
          </Button>
          <Button disabled={actionDisabled} onClick={researchAction}>
            <FlaskConical size={14} aria-hidden="true" />
            {actionLabel}
          </Button>
        </div>
      </header>
      <TabsContent value={mode} className="mw-view-content">
        <div className="mw-analysis-layout">
          <div className="mw-main-column">
            <dl
              className="mw-summary"
              aria-label={`${mode === "market" ? "Market" : "Customers"} research summary`}
            >
              <div>
                <dt>
                  <ScanSearch size={14} aria-hidden="true" /> saved findings
                </dt>
                <dd>{scope.findings.length}</dd>
                <small>
                  {scope.records.length} linked evidence{" "}
                  {scope.records.length === 1 ? "record" : "records"}
                </small>
              </div>
              <div>
                <dt>
                  <Target size={14} aria-hidden="true" /> opportunities affected
                </dt>
                <dd>{scope.opportunities.length}</dd>
                <small>Connected through evidence</small>
              </div>
              <div>
                <dt>
                  <CircleHelp size={14} aria-hidden="true" /> unresolved gaps
                </dt>
                <dd>{scope.gaps.length}</dd>
                <small>Require investigation</small>
              </div>
              <div>
                <dt>
                  <FlaskConical size={14} aria-hidden="true" /> investigations running
                </dt>
                <dd>
                  {sample ? 0 : scope.tasks.filter((task) => task.status === "running").length}
                </dd>
                <small>
                  {sample
                    ? "Sample · no live agents"
                    : `${scope.tasks.filter((task) => task.status === "pending").length} queued in this mission`}
                </small>
              </div>
            </dl>
            <section
              className="mw-findings-region"
              aria-label={`${mode === "market" ? "Market" : "Customers"} findings`}
            >
              <header className="mw-findings-heading">
                <div>
                  <h2>
                    Findings <span>{scope.findings.length}</span>
                  </h2>
                  <p>
                    Select a finding to review its evidence and what it means for your business.
                  </p>
                </div>
                {(query || kind !== "all" || segment !== "all") && (
                  <Button variant="ghost" onClick={reset} className="mw-clear-filters">
                    <X size={13} aria-hidden="true" /> Clear filters
                  </Button>
                )}
              </header>
              <div className="mw-filter-bar">
                <div className="mw-kind-filters" role="group" aria-label="Filter finding type">
                  {kinds.map(([value, label]) => (
                    <Button
                      key={value}
                      variant="ghost"
                      aria-pressed={kind === value}
                      onClick={() => update({ [kindKey]: value === "all" ? null : value })}
                    >
                      {label}
                      <span className="mw-filter-count">
                        {value === "all"
                          ? scope.findings.length
                          : scope.findings.filter((finding) => finding.claim.kind === value).length}
                      </span>
                    </Button>
                  ))}
                </div>
                <label className="mw-search">
                  <Search size={12} aria-hidden="true" />
                  <Input
                    type="search"
                    aria-label={`Search ${mode} findings`}
                    placeholder="Search signals…"
                    value={query}
                    onChange={(event) => update({ [queryKey]: event.target.value || null })}
                  />
                </label>
                <Popover.Root>
                  <Popover.Trigger asChild>
                    <Button
                      variant="outline"
                      className="mw-filter-trigger"
                      aria-label="Finding filters and settings"
                    >
                      <Filter size={13} aria-hidden="true" />
                    </Button>
                  </Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Content
                      align="end"
                      sideOffset={6}
                      className="research-design-scope rd-market-theme mw-filter-popover"
                    >
                      <h3>Finding filters</h3>
                      <label>
                        Customer segment
                        <select
                          aria-label="Customer segment"
                          value={segment}
                          onChange={(event) =>
                            update({
                              [segmentKey]:
                                event.target.value === "all" ? null : event.target.value,
                            })
                          }
                        >
                          <option value="all">All segments</option>
                          {segments.map((value) => (
                            <option key={value} value={value}>
                              {value}
                            </option>
                          ))}
                        </select>
                      </label>
                      <Button variant="outline" onClick={reset}>
                        Clear filters
                      </Button>
                      {configure && (
                        <Popover.Close asChild>
                          <Button variant="ghost" onClick={configure}>
                            Research settings
                            <ArrowRight size={12} aria-hidden="true" />
                          </Button>
                        </Popover.Close>
                      )}
                    </Popover.Content>
                  </Popover.Portal>
                </Popover.Root>
              </div>
              <Table
                className="mw-findings-table"
                aria-label={`${mode === "market" ? "Market" : "Customers"} findings table`}
              >
                <TableHeader>
                  <TableRow>
                    <TableHead>Finding</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>
                      <span className="mw-column-label">
                        <Compass size={13} aria-hidden="true" /> Direction
                      </span>
                    </TableHead>
                    <TableHead>
                      <span className="mw-column-label">
                        <Gauge size={13} aria-hidden="true" /> Impact
                      </span>
                    </TableHead>
                    <TableHead>
                      <span className="mw-column-label">
                        <Files size={13} aria-hidden="true" /> Evidence
                      </span>
                    </TableHead>
                    <TableHead>Confidence</TableHead>
                    <TableHead>
                      <span className="mw-column-label">
                        <CalendarDays size={13} aria-hidden="true" /> Updated
                      </span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {findings.map((finding) => {
                    const FindingIcon = findingIcons[finding.claim.kind];
                    return (
                      <TableRow
                        key={finding.id}
                        data-state={finding.id === selected?.id ? "selected" : undefined}
                      >
                        <TableCell data-label="Finding">
                          <button
                            className="mw-finding-select"
                            aria-pressed={finding.id === selected?.id}
                            onClick={(event) => {
                              selectionTrigger.current = event.currentTarget;
                              update({ [selectionKey]: finding.id, [detailKey]: null }, true);
                            }}
                          >
                            {finding.claim.statement}
                          </button>
                        </TableCell>
                        <TableCell data-label="Type">
                          <span className="mw-claim-kind">
                            <FindingIcon size={13} aria-hidden="true" />
                            {humanLabel(finding.claim.kind)}
                          </span>
                        </TableCell>
                        <TableCell data-label="Direction">
                          <span
                            className="mw-unassessed mw-assessment"
                            title="No measured direction is recorded"
                            aria-label="Direction not assessed"
                          >
                            <Compass size={14} aria-hidden="true" />
                            <span>Not assessed</span>
                          </span>
                        </TableCell>
                        <TableCell data-label="Impact">
                          <span
                            className="mw-unassessed mw-assessment"
                            title="Business impact has not been measured"
                            aria-label="Impact not assessed"
                          >
                            <Gauge size={14} aria-hidden="true" />
                            <span>Not assessed</span>
                          </span>
                        </TableCell>
                        <TableCell data-label="Evidence">
                          <button
                            className="mw-evidence-count"
                            aria-label={`Inspect ${finding.records.length} linked evidence records`}
                            disabled={!finding.records.length}
                            onClick={() => inspect({ kind: "evidence", id: finding.records[0].id })}
                          >
                            <Files size={13} aria-hidden="true" />
                            {finding.records.length}
                          </button>
                        </TableCell>
                        <TableCell data-label="Confidence">
                          <span
                            className="mw-confidence"
                            title="This claim has no calibrated confidence assessment"
                          >
                            <CircleDashed size={12} aria-hidden="true" />
                            Unassessed
                          </span>
                        </TableCell>
                        <TableCell data-label="Updated">
                          <time
                            dateTime={finding.latestRetrieval || undefined}
                            title="Latest source retrieval, not a claim publication date"
                          >
                            {researchDate(finding.latestRetrieval)}
                          </time>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              {!findings.length && (
                <div className="mw-empty" role="status">
                  <Globe2 size={20} aria-hidden="true" />
                  <h3>
                    {scope.findings.length ? "No findings match these filters" : copy[mode].empty}
                  </h3>
                  <p>
                    {scope.findings.length
                      ? "Try another finding type, segment or search term."
                      : copy[mode].guidance}
                  </p>
                  <Button variant="outline" onClick={scope.findings.length ? reset : investigate}>
                    {scope.findings.length ? "Clear filters" : "Review research setup"}
                    <ArrowRight size={13} aria-hidden="true" />
                  </Button>
                  {!scope.findings.length && (
                    <small>
                      {sample
                        ? "Illustrative records · no research calls will be made."
                        : "Existing source permissions and research limits apply."}
                    </small>
                  )}
                </div>
              )}
              {!!findings.length && (
                <p className="mw-table-note">
                  <Info size={14} aria-hidden="true" />
                  <span>
                    Direction, impact and confidence remain unassessed until evidence establishes
                    them. Updated shows source retrieval.
                  </span>
                </p>
              )}
              <FindingHistory runs={runs} mode={mode} sample={sample} run={run} />
              <details className="mw-investigations mw-disclosure">
                <MarketDisclosureSummary
                  icon={FlaskConical}
                  title="Investigation record"
                  description="Questions investigated and the evidence still needed."
                  meta={`${scope.tasks.length} ${scope.tasks.length === 1 ? "task" : "tasks"}`}
                />
                <div className="mw-disclosure-body">
                  {scope.tasks.length ? (
                    scope.tasks.map((task) => (
                      <div className="mw-task" key={task.id}>
                        <span className="mw-task-status" data-state={task.status} />
                        <div>
                          <strong>{task.question}</strong>
                          <p>{task.error || task.completionCriteria}</p>
                        </div>
                        <small>{sample ? "Illustrative" : humanLabel(task.status)}</small>
                      </div>
                    ))
                  ) : (
                    <p className="mw-section-empty">
                      No investigation is recorded for this scope. Review the mission objective
                      before starting research.
                    </p>
                  )}
                </div>
              </details>
            </section>
          </div>
          <aside className="mw-context-column" aria-label="Finding context">
            <FindingInspector
              finding={selected}
              mode={mode}
              run={run}
              inspect={inspect}
              investigate={investigate}
              close={() => {
                update({ [detailKey]: "closed" });
                requestAnimationFrame(() => {
                  const opener = selectionTrigger.current?.isConnected
                    ? selectionTrigger.current
                    : workspace.current?.querySelector<HTMLButtonElement>(".mw-finding-select");
                  opener?.focus({ preventScroll: true });
                });
              }}
            />
          </aside>
        </div>
      </TabsContent>
    </Tabs>
  );
}
