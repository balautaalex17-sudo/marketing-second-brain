"use client";
import { deliveryReferences } from "@/lib/delivery/model";
import Link from "next/link";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { IntelligenceWorkspace } from "../intelligence/workspace";
import {
  researchTitles,
  researchViews,
  researchNavigationViews,
} from "@/lib/operator/workspace-navigation";
import { Badge, Button, Empty, Search } from "../intelligence/primitives";
import { EvidenceLinks, Inspector } from "../strategy/workspace";
import { ResearchEditorDialog, type ResearchEditor } from "./editor";
import { ResearchEngineOverview } from "./engine-overview";
import { ResearchLayout } from "./layout";
import { gapDecisions } from "@/lib/operator/gaps";
import type { EngineView, ResearchRun } from "@/lib/research-engine/contracts";
import { experimentProposal } from "@/lib/research-engine/handoff";
import { applyCommand as applyExecutionCommand } from "@/lib/execution/workflow";
import {
  tabKind,
  statuses,
  kindTab,
  type ResearchCommand,
  type ResearchRecord,
} from "@/lib/research/contracts";
import { evidenceFor, findingsFor, researchReferences } from "@/lib/research/model";
import { applyStrategyCommand } from "@/lib/strategy/model";
import { strategySchema, type SaveStrategy, type StrategyView } from "@/lib/strategy/contracts";
import { dateLabel } from "@/lib/operator/intelligence";
import { NotebookPen } from "lucide-react";
import { MarketDisclosureSummary } from "./market-disclosure";
import { CompetitorWorkspace } from "./competitor-workspace";

const storageKey = "operator-strategy-preview-v1";
const descriptions: Record<string, string> = {
  research:
    "Connect what changed, what matters economically, and the evidence for your next decision.",
  market: "Track demand, category changes, and external signals that may affect strategy.",
  customers: "Understand customer needs, behaviours, objections, and segments through evidence.",
  competitors:
    "Compare alternatives, identify gaps, and learn from their strengths and weaknesses.",
  opportunities:
    "Turn research findings into opportunities, then bring the best ones into strategy.",
};
const titles: Record<string, string> = {
  research: "Research questions",
  market: "Current market signals",
  customers: "Customer segments",
  competitors: "Competitor comparison",
  opportunities: "Opportunities",
};
const addLabels: Record<string, string> = {
  research: "Add research question",
  market: "Add market signal",
  customers: "Add customer segment",
  competitors: "Add competitor",
  opportunities: "Add opportunity",
};
function Status({ value }: { value: string }) {
  return (
    <Badge
      tone={
        /Validated|Ready$|Completed|High relevance|Relevant/.test(value)
          ? "green"
          : /Waiting|Watch|Validating|Needs/.test(value)
            ? "amber"
            : /Contradict/.test(value)
              ? "red"
              : /progress|Tracked|Observed|Sent/.test(value)
                ? "blue"
                : "neutral"
      }
    >
      {value}
    </Badge>
  );
}
function Section({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="rw-section">
      <header>
        <h2>{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}
function Lines({ values, empty = "Not recorded yet." }: { values: string[]; empty?: string }) {
  return values.length ? (
    <ul className="rw-lines">
      {values.map((value, i) => (
        <li key={`${i}-${value}`}>{value}</li>
      ))}
    </ul>
  ) : (
    <p className="sp-muted">{empty}</p>
  );
}
export function ResearchWorkspace({
  initial,
  save,
  engine,
  detailCandidateId,
  embedded = false,
}: {
  initial: StrategyView;
  save?: SaveStrategy;
  engine?: EngineView;
  detailCandidateId?: string;
  embedded?: boolean;
}) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [state, setState] = useState(initial.state);
  const [execution, setExecution] = useState(initial.execution);
  const [sampleRevision, setSampleRevision] = useState(0);
  const [ready, setReady] = useState(!initial.sample);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editor, setEditor] = useState<ResearchEditor | null>(null);
  const lastTrigger = useRef<HTMLElement | null>(null);
  const main = useRef<HTMLDivElement>(null);
  const tab = detailCandidateId
    ? "opportunities"
    : Object.keys(tabKind).includes(params.get("tab") || "")
      ? params.get("tab")!
      : "research";
  const cycle = params.has("cycle")
    ? state.cycles.find((c) => c.id === params.get("cycle"))
    : state.cycles[0];
  const records = cycle?.research ?? [];
  const references = deliveryReferences(
    state,
    execution,
    researchReferences(state, initial.references, initial.sample),
    initial.sample,
  );
  const selected = records.find((r) => r.id === params.get("selected"));
  const query = params.get("q") || "";
  const filter = params.get("filter") || "All";
  const relevance = params.get("relevance") || "All";
  const origin = params.get("origin") || "All";
  const filtersOpen = params.get("filters") === "1";
  const items = records.filter((r) => r.kind === tabKind[tab]);
  const sorted = items
    .filter(
      (r) =>
        (filter === "All" || r.status === filter) &&
        (relevance === "All" || r.potential === relevance) &&
        (origin === "All" || r.origin === origin) &&
        [r.title, r.summary, r.why, r.area, r.focus]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      params.get("sort") === "name"
        ? a.title.localeCompare(b.title)
        : b.updatedAt.localeCompare(a.updatedAt),
    );
  const disabled = initial.readOnly || pending || !ready || (params.has("cycle") && !cycle);
  const reviewer = ["owner", "admin"].includes(initial.actor.role);
  const base = initial.sample ? "/preview" : `/app/businesses/${state.businessId}`;
  const strategy = (tab: string, selection?: string) =>
    `${base}/strategy?${new URLSearchParams({ tab, ...(cycle ? { cycle: cycle.id } : {}), ...(selection ? { selected: selection } : {}) })}`;
  const memory = `${base}/${initial.sample ? "intelligence" : "memory"}`;
  function url(values: Record<string, string | null>) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(values)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    return `${pathname}?${next}`;
  }
  function navigate(values: Record<string, string | null>, replace = false) {
    window.history[replace ? "replaceState" : "pushState"](null, "", url(values));
  }
  function select(item: ResearchRecord) {
    lastTrigger.current = document.activeElement as HTMLElement;
    navigate({
      selected: item.id,
      tab: kindTab[item.kind],
      ...(kindTab[item.kind] !== tab
        ? { q: null, filter: null, relevance: null, origin: null, findings: null, findingFor: null }
        : {}),
    });
  }
  function close() {
    navigate({ selected: null });
    requestAnimationFrame(() =>
      lastTrigger.current?.isConnected
        ? lastTrigger.current.focus({ preventScroll: true })
        : main.current?.focus({ preventScroll: true }),
    );
  }
  function edit(value: ResearchEditor) {
    setError("");
    setEditor(value);
  }
  useEffect(() => {
    if (!initial.sample) return;
    queueMicrotask(() => {
      try {
        const stored = localStorage.getItem(storageKey);
        if (stored) {
          const value = JSON.parse(stored);
          const parsed = strategySchema.parse(value.state);
          if (parsed.businessId !== "sample" || parsed.tenantId !== "sample")
            throw new Error("Sample scope mismatch");
          setState(parsed);
          setExecution(value.execution ?? []);
        }
      } catch {
        setError("The saved sample could not load. Reset the sample to continue.");
      }
      setReady(true);
    });
  }, [initial.sample]);
  async function mutate(command: ResearchCommand) {
    if (disabled) return false;
    setPending(true);
    setError("");
    setNotice("");
    try {
      let result;
      const wrapped = { type: "research", command } as const;
      if (initial.sample) {
        const stored = localStorage.getItem(storageKey);
        if (stored && JSON.parse(stored).state.revision !== state.revision)
          throw new Error("The sample changed in another tab. Reload before saving.");
        const next = applyStrategyCommand(
          state,
          cycle?.id ?? "",
          wrapped,
          initial.actor,
          references,
          execution,
          new Date().toISOString(),
          crypto.randomUUID(),
        );
        localStorage.setItem(storageKey, JSON.stringify({ state: next, execution }));
        result = { state: next };
      } else {
        if (!save) throw new Error("Workspace saving is unavailable.");
        result = await save(cycle?.id ?? "", state.revision, wrapped);
      }
      if (result.error || !result.state)
        throw new Error(result.error || "The change was not saved.");
      setState(result.state);
      const nextCycle =
        result.state.cycles.find((c) => c.id === cycle?.id) ?? result.state.cycles[0];
      if (["save", "finding"].includes(command.action)) {
        const id =
          command.action === "save" && command.id ? command.id : nextCycle.research?.at(-1)?.id;
        const record = nextCycle.research?.find((r) => r.id === id);
        if (record)
          navigate({
            cycle: nextCycle.id,
            selected: record.id,
            tab: kindTab[record.kind],
            create: null,
            origin: null,
            ...(record.kind === "competitor"
              ? {
                  competitor: null,
                  competitorType: null,
                  competitorQuery: null,
                  competitorPage: null,
                }
              : {}),
          });
      }
      setNotice(
        command.action === "send"
          ? "Sent to Priorities as a candidate. Review and approval happen there."
          : initial.sample
            ? "Saved in this browser's sample workspace."
            : "Saved to your workspace.",
      );
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "The change could not be saved.");
      return false;
    } finally {
      setPending(false);
    }
  }
  function sampleProposal(run: ResearchRun, candidateId: string, version: number) {
    const plan = experimentProposal(run, candidateId, version, "demo");
    const old = execution.find((record) => record.versions[0].plan.decisionId === plan.decisionId);
    if (old) return old.id;
    const stored = localStorage.getItem(storageKey);
    if (stored && JSON.parse(stored).state.revision !== state.revision)
      throw new Error("The sample changed in another tab. Reload before saving.");
    const id = crypto.randomUUID();
    const record = applyExecutionCommand(
      null,
      { type: "create", workType: "experiment", plan },
      { ...initial.actor, mode: "demo" },
      id,
      crypto.randomUUID(),
      new Date().toISOString(),
    );
    const nextRecords = [...execution, record];
    localStorage.setItem(storageKey, JSON.stringify({ state, execution: nextRecords }));
    setExecution(nextRecords);
    return id;
  }
  const allFindings = records
    .filter((r) => r.kind === "finding")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const tabFindings = allFindings.filter(
    (f) =>
      tab === "research" ||
      f.linkedIds.some((id) => items.some((r) => r.id === id)) ||
      items.some((r) => r.linkedIds.includes(f.id)),
  );
  const findingTarget = records.find((r) => r.id === params.get("findingFor")) ?? selected;
  const findings =
    params.get("findings") === "all"
      ? allFindings
      : params.get("findings") === "selected" && findingTarget
        ? evidenceFor(records, findingTarget, references).findings
        : tabFindings;
  const totals =
    tab === "research"
      ? [
          [
            "Active research questions",
            items.filter((r) => r.status !== "Completed").length,
            "Being investigated this cycle",
          ],
          [
            "Priorities needing evidence",
            cycle?.priorities.filter((p) => p.state === "Needs evidence").length ?? 0,
            "Open decisions in this cycle",
          ],
          [
            "Open assumptions",
            initial.context.records.filter(
              (r) =>
                r.kind === "assumption" &&
                ![
                  "Validated",
                  "Rejected",
                  "Archived",
                  "Research: supported",
                  "Research: contradicted",
                ].includes(r.status),
            ).length,
            "In Intelligence",
          ],
          [
            "Completed this cycle",
            items.filter((r) => r.status === "Completed").length,
            "Research questions concluded",
          ],
        ]
      : tab === "market"
        ? [
            ["Market signals", items.length, "Recorded this cycle"],
            [
              "High relevance",
              items.filter((r) => r.potential === "High").length,
              "Potential effect on strategy",
            ],
            [
              "Pricing changes",
              items.filter((r) => r.signalType === "Pricing").length,
              "Competitor or category pricing",
            ],
            [
              "Tracked trends",
              items.filter((r) => r.direction !== "Not assessed").length,
              "With a recorded direction",
            ],
          ]
        : tab === "customers"
          ? [
              ["Customer findings", tabFindings.length, "Linked to tracked segments"],
              ["Customer segments", items.length, "With recorded profiles"],
              [
                "Open unknowns",
                items.reduce((n, r) => n + r.unknowns.length, 0),
                "Require further evidence",
              ],
              [
                "Validated findings",
                tabFindings.filter((f) => f.status === "Validated").length,
                "Reviewed and added to Knowledge",
              ],
            ]
          : tab === "competitors"
            ? [
                [
                  "Competitors tracked",
                  items.filter((r) => r.status !== "Archived").length,
                  "Alternatives recorded this cycle",
                ],
                ["Recorded changes", tabFindings.length, "Findings linked to competitors"],
                [
                  "Linked opportunities",
                  records.filter(
                    (r) =>
                      r.kind === "opportunity" &&
                      (r.origin === "Competitor" ||
                        r.linkedIds.some((id) => items.some((i) => i.id === id))),
                  ).length,
                  "Gaps to investigate",
                ],
                [
                  "Profiles needing evidence",
                  items.filter((r) => !evidenceFor(records, r, references).sources.length).length,
                  "Source links not yet recorded",
                ],
              ]
            : [
                [
                  "Active opportunities",
                  items.filter((r) => r.status !== "Sent to priorities").length,
                  "Identified from research",
                ],
                [
                  "Ready for prioritization",
                  items.filter((r) => r.status === "Ready").length,
                  "Reviewed and ready",
                ],
                [
                  "Need more validation",
                  items.filter((r) => ["Validating", "Needs review"].includes(r.status)).length,
                  "Require additional evidence",
                ],
                [
                  "Sent to priorities",
                  items.filter((r) => r.status === "Sent to priorities").length,
                  "Candidates for strategy planning",
                ],
              ];
  const evidence = selected ? evidenceFor(records, selected, references) : undefined;
  const linkedPriority =
    selected && cycle?.priorities.find((p) => p.sourceKey === `opportunity:${selected.id}`);
  const referencesList = (ids: string[]) => <EvidenceLinks ids={ids} references={references} />;
  const repeated = (field: "needs" | "pains") => {
    const counts = new Map<string, { title: string; count: number }>();
    for (const item of items)
      for (const title of [...new Set(item[field])]) {
        const key = title.toLowerCase();
        counts.set(key, { title, count: (counts.get(key)?.count ?? 0) + 1 });
      }
    return [...counts.values()].sort((a, b) => b.count - a.count);
  };
  const panel = selected && (
    <Inspector key={selected.id} title={selected.title} close={close}>
      <div className="rw-inspector-meta">
        <Status value={selected.status} />
        <span>
          {selected.origin} · {dateLabel(selected.updatedAt)}
        </span>
      </div>
      <section className="sp-detail">
        <h3>Why this matters</h3>
        <p>{selected.why || "The strategic relevance has not been recorded."}</p>
        {selected.summary && <p>{selected.summary}</p>}
      </section>
      {selected.kind === "signal" && (
        <>
          <section className="sp-detail">
            <h3>Source</h3>
            <p>{selected.source || "No source recorded"}</p>
            <small>
              {selected.observedAt
                ? `Observed ${dateLabel(selected.observedAt)}`
                : "Observation date not recorded"}
            </small>
          </section>
          <section className="sp-detail">
            <h3>Potential relevance</h3>
            <p>
              {selected.area} · {selected.potential}
            </p>
            <p>
              {selected.signalType} · {selected.direction} · {selected.confidence} interpretation
              confidence
            </p>
          </section>
        </>
      )}
      {selected.kind === "segment" && (
        <>
          <section className="sp-detail">
            <h3>Top needs / motivations</h3>
            <Lines values={selected.needs} />
          </section>
          <section className="sp-detail">
            <h3>Top pain points / objections</h3>
            <Lines values={selected.pains} />
          </section>
          <section className="sp-detail">
            <h3>Behaviour patterns</h3>
            <Lines values={selected.behaviours} />
          </section>
        </>
      )}
      {selected.kind === "competitor" && (
        <>
          <section className="sp-detail">
            <h3>Main focus and pricing</h3>
            <p>{selected.focus || "Focus not recorded"}</p>
            <p>{selected.price || "Pricing not recorded"}</p>
            <small>
              {selected.source || "Source not recorded"} · {dateLabel(selected.observedAt)}
            </small>
          </section>
          <section className="sp-detail">
            <h3>Strengths</h3>
            <Lines values={selected.strengths} />
            <h3>Weaknesses</h3>
            <Lines values={selected.weaknesses} />
          </section>
          <section className="sp-detail">
            <h3>Positioning</h3>
            <p>{selected.positioning || "Positioning not assessed."}</p>
          </section>
          <section className="sp-detail">
            <h3>Recent changes</h3>
            <Lines values={findingsFor(records, selected.id).map((f) => f.title)} />
          </section>
        </>
      )}
      {selected.kind !== "finding" && (
        <section className="sp-detail">
          <h3>Findings so far</h3>
          <div className="rw-evidence-counts">
            <div>
              <strong>{evidence!.supporting}</strong>
              <span>Supporting</span>
            </div>
            <div>
              <strong>{evidence!.contradictory}</strong>
              <span>Contradictory</span>
            </div>
            <div>
              <strong>{evidence!.unknown}</strong>
              <span>Unknowns</span>
            </div>
          </div>
          <Lines
            values={evidence!.findings.map((f) => `${f.stance}: ${f.summary || f.title}`)}
            empty="No findings recorded yet."
          />
        </section>
      )}
      {selected.kind === "finding" && (
        <section className="sp-detail">
          <h3>Finding provenance</h3>
          <p>{selected.source}</p>
          <p>
            {selected.stance} · Observed {dateLabel(selected.observedAt)}
          </p>
          {selected.validatedAt && (
            <p>
              Validated {dateLabel(selected.validatedAt)} by {selected.validatedBy}.{" "}
              {selected.reviewReason}
            </p>
          )}
        </section>
      )}
      <section className="sp-detail">
        <h3>Sources being used</h3>
        {referencesList(evidence!.sources)}
      </section>
      {selected.assumptions.length > 0 && (
        <section className="sp-detail">
          <h3>Key assumptions</h3>
          <Lines values={selected.assumptions} />
        </section>
      )}
      {selected.unknowns.length > 0 && (
        <section className="sp-detail">
          <h3>Unknowns / limitations</h3>
          <Lines values={selected.unknowns} />
        </section>
      )}
      {selected.conclusion && (
        <section className="sp-detail">
          <h3>Research conclusion · {selected.verdict}</h3>
          <p>{selected.conclusion}</p>
        </section>
      )}
      <section className="sp-detail">
        <h3>Linked records</h3>
        {referencesList(selected.evidenceIds.filter((id) => !evidence!.sources.includes(id)))}
        <div className="rw-record-links">
          {Object.entries(cycle?.investigations ?? {})
            .filter(
              ([, executionId]) =>
                Boolean(selected.executionId) && executionId === selected.executionId,
            )
            .map(([target]) => {
              const priority = cycle?.priorities.find((p) => p.id === target);
              const stage = cycle?.stages.find(
                (s) => s.id === target || s.causes.some((c) => c.id === target),
              );
              return (
                <Link
                  key={target}
                  href={strategy(
                    priority ? "priorities" : "bottlenecks",
                    priority
                      ? `priority:${target}`
                      : stage?.id === target
                        ? `stage:${target}`
                        : `cause:${target}`,
                  )}
                >
                  Originating {priority ? "priority" : "bottleneck"}:{" "}
                  {priority?.title ?? stage?.title ?? target}
                </Link>
              );
            })}
          {records
            .filter(
              (r) =>
                r.id !== selected.id &&
                (selected.linkedIds.includes(r.id) || r.linkedIds.includes(selected.id)),
            )
            .map((r) => (
              <button key={r.id} className="sp-link" onClick={() => select(r)}>
                {r.title}
                <small>{r.kind}</small>
              </button>
            ))}
          <Link
            href={strategy(
              "direction",
              `choice:${selected.area === "Target customer" ? "customer" : selected.area === "Offer & positioning" ? "offer" : selected.area === "Goal" ? "goal" : selected.area === "Guardrails" ? "guardrails" : "growth"}`,
            )}
          >
            {selected.area === "Unassigned" ? "Explore strategic direction" : selected.area}
          </Link>
          {linkedPriority && (
            <Link href={strategy("priorities", `priority:${linkedPriority.id}`)}>
              Priority: {linkedPriority.title} · {linkedPriority.state}
            </Link>
          )}
          {selected.executionId && (
            <Link
              href={
                initial.sample
                  ? strategy("bottlenecks", `execution:${selected.executionId}`)
                  : `${base}/execution?view=work&record=${encodeURIComponent(selected.executionId)}`
              }
            >
              Open linked research work
            </Link>
          )}
        </div>
      </section>
      {selected.kind === "opportunity" && (
        <section className="sp-detail">
          <h3>Potential impact</h3>
          <p>
            {selected.potential} · {selected.area}
          </p>
          <p className="sp-muted">An assessment to review, not a measured outcome.</p>
        </section>
      )}
      <section className="sp-detail">
        <h3>Suggested next action</h3>
        <p>{selected.nextAction || "Review the evidence and record the next step."}</p>
      </section>
      <div className="rw-actions">
        {selected.kind !== "finding" && (
          <>
            <Button
              primary
              onClick={() => {
                navigate({ findings: "selected", findingFor: selected.id, selected: null });
                requestAnimationFrame(() => {
                  document
                    .getElementById("research-findings")
                    ?.scrollIntoView({ behavior: "instant", block: "start" });
                  main.current?.focus({ preventScroll: true });
                });
              }}
            >
              View findings
            </Button>
            <Button disabled={disabled} onClick={() => edit({ action: "finding", item: selected })}>
              Record finding
            </Button>
          </>
        )}
        {selected.kind === "question" && selected.status !== "Completed" && (
          <Button
            disabled={disabled || !reviewer}
            onClick={() => edit({ action: "conclude", item: selected })}
          >
            Conclude research
          </Button>
        )}
        {!["opportunity", "finding"].includes(selected.kind) && (
          <Button
            disabled={disabled}
            onClick={() => edit({ action: "opportunity", item: selected })}
          >
            Create opportunity
          </Button>
        )}
        {selected.kind === "finding" && (
          <>
            <Button
              disabled={disabled || !reviewer || selected.status === "Validated"}
              onClick={() => edit({ action: "validate", item: selected })}
            >
              Validate as knowledge
            </Button>
            <Button
              disabled={disabled}
              onClick={() => edit({ action: "opportunity", item: selected })}
            >
              Create opportunity
            </Button>
          </>
        )}
        {selected.kind === "opportunity" && !linkedPriority && (
          <Button
            disabled={disabled || selected.status !== "Ready"}
            onClick={() => edit({ action: "send", item: selected })}
          >
            Send to priorities
          </Button>
        )}
        <Button disabled={disabled} onClick={() => edit({ action: "save", item: selected })}>
          Edit record
        </Button>
        {!["Completed", "Sent to priorities", "Validated"].includes(selected.status) && (
          <Button disabled={disabled} onClick={() => edit({ action: "status", item: selected })}>
            Review status
          </Button>
        )}
      </div>
      {selected.kind === "opportunity" && selected.status !== "Ready" && !linkedPriority && (
        <p className="rw-hint">
          Validate a linked finding, then review the opportunity as Ready to send it to Priorities.
        </p>
      )}
      <details className="sp-history">
        <summary>Change history</summary>
        {cycle?.events
          .filter((e) => e.target === `research:${selected.id}`)
          .slice()
          .reverse()
          .map((e) => (
            <article key={e.id}>
              <strong>{e.detail}</strong>
              <small>
                {new Date(e.at).toLocaleString()} · {e.actor}
              </small>
              {referencesList(e.evidenceIds)}
            </article>
          ))}
      </details>
    </Inspector>
  );
  const originRecord =
    params.get("create") === "question" && params.get("origin")
      ? initial.references.find((r) => r.id === params.get("origin"))
      : undefined;
  const editorOrigin = initial.context.records.find((entry) => entry.id === editor?.originId);
  const researchNavigation = (
    <nav className="sp-tabs rw-tabs ws-research-views" aria-label="Research views">
      {researchNavigationViews
        .filter((view) => view.id !== "gaps")
        .map(({ id, label }) => (
          <Link
            key={id}
            href={`${base}/research?${new URLSearchParams({
              tab: id,
              area: "research",
              ...(cycle ? { cycle: cycle.id } : {}),
              ...(params.get("run") ? { run: params.get("run")! } : {}),
            })}`}
            aria-current={
              !detailCandidateId && (tab === id || (id === "market" && tab === "customers"))
                ? "page"
                : undefined
            }
          >
            {label}
          </Link>
        ))}
    </nav>
  );
  const marketLayout = !!engine && (tab === "market" || tab === "customers");
  const competitorLayout = tab === "competitors";
  const pageHeader = (
    <header className={`sp-header${engine ? " rd-workspace-header" : ""}`}>
      <div>
        <h1>
          {engine
            ? detailCandidateId
              ? "Opportunity analysis"
              : tab === "research"
                ? "Research briefing"
                : tab === "customers"
                  ? "Market"
                  : researchViews.find((view) => view.id === tab)?.label
            : researchTitles[tab as keyof typeof researchTitles]}
        </h1>
        <p>{descriptions[tab]}</p>
      </div>
      <label className="sp-cycle">
        <span>Planning cycle</span>
        <select
          aria-label="Planning cycle"
          value={cycle?.id || ""}
          onChange={(e) =>
            navigate({
              cycle: e.target.value,
              selected: null,
              q: null,
              filter: null,
              findings: null,
            })
          }
        >
          {!cycle && (
            <option value="">{params.has("cycle") ? "Cycle unavailable" : "Not started"}</option>
          )}
          {state.cycles.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      </label>
    </header>
  );
  function resetSample() {
    localStorage.removeItem(storageKey);
    setState(initial.state);
    setExecution(initial.execution);
    setSampleRevision((revision) => revision + 1);
    setError("");
    setNotice("");
    navigate({
      selected: null,
      cycle: null,
      findings: null,
      competitor: null,
      competitorQuery: null,
      competitorType: null,
      competitorPage: null,
    });
  }
  const sampleNotice = initial.sample && (
    <div className="sp-sample">
      <span>Sample workspace · illustrative records · changes stay in this browser</span>
      <button disabled={pending} onClick={resetSample}>
        Reset sample
      </button>
    </div>
  );
  const researchContent = (
    <div className={engine ? "research-design-scope rd-workspace" : undefined}>
      {!marketLayout && !competitorLayout && pageHeader}
      {!engine && researchNavigation}
      {!marketLayout && !competitorLayout && sampleNotice}
      {initial.unavailable && (
        <p role="alert" className="sp-error">
          {initial.unavailable}
        </p>
      )}
      {error && !editor && (
        <p role="alert" className="sp-error">
          {error}
          {competitorLayout && initial.sample && (
            <Button disabled={pending} onClick={resetSample}>
              Reset sample
            </Button>
          )}
        </p>
      )}
      {notice && (
        <div role="status" className="sp-notice">
          {notice}
          <Button aria-label="Dismiss notification" icon="close" onClick={() => setNotice("")} />
        </div>
      )}
      {competitorLayout && (
        <CompetitorWorkspace
          records={items}
          findings={records.filter((record) => record.kind === "finding")}
          references={references}
          sample={initial.sample}
          disabled={disabled}
          add={() => edit({ action: "save", kind: "competitor" })}
          edit={(item) => edit({ action: "save", item })}
          recordAction={(action, item) => edit({ action, item })}
          resetSample={initial.sample ? resetSample : undefined}
          inspectEvidence={(id) => {
            router.push(`${memory}?section=evidence&selected=${encodeURIComponent(id)}`);
          }}
        />
      )}
      {engine && !competitorLayout && (
        <ResearchEngineOverview
          key={`${params.get("run") ?? "latest"}:${sampleRevision}`}
          initialRunId={params.get("run")}
          initial={engine}
          businessId={initial.state.businessId}
          businessName={initial.context.businessName}
          actorId={initial.actor.id}
          sample={initial.sample}
          records={execution}
          tab={tab}
          detailCandidateId={detailCandidateId}
          navigation={null}
          onSampleProposal={sampleProposal}
          embedded={embedded}
        />
      )}
      {!detailCandidateId && !competitorLayout && (
        <details
          className={`re-manual-records${marketLayout ? " mw-disclosure" : ""}`}
          open={!engine || !!params.get("selected") || !!params.get("create")}
        >
          {marketLayout ? (
            <MarketDisclosureSummary
              icon={NotebookPen}
              title="Research records and notes"
              description="Your saved signals, questions and working notes."
              meta={`${items.length} ${items.length === 1 ? "record" : "records"}`}
            />
          ) : (
            <summary>Research records and notes</summary>
          )}
          <div className={`sp-layout rw-layout ${params.get("selected") ? "sp-selected" : ""}`}>
            <div className="sp-main rw-main" ref={main} tabIndex={-1}>
              {originRecord && (
                <div className="rw-origin">
                  <div>
                    <strong>Investigate from {originRecord.kind}</strong>
                    <p>{originRecord.title}</p>
                  </div>
                  <Button
                    primary
                    disabled={disabled}
                    onClick={() =>
                      edit({ action: "save", kind: "question", originId: originRecord.id })
                    }
                  >
                    Create linked research question
                  </Button>
                </div>
              )}
              {params.has("cycle") && !cycle ? (
                <Empty title="This planning cycle is unavailable">
                  Choose an available cycle to inspect its research.
                </Empty>
              ) : (
                <>
                  <details className="ws-research-summary" key={tab}>
                    <summary>View overview</summary>
                    <div className="rw-summary" aria-label="Cycle summary">
                      {totals.map(([label, value, detail], i) => (
                        <div key={String(label)} className={`rw-metric rw-metric-${i}`}>
                          <span>{label}</span>
                          <strong>{value}</strong>
                          <small>{detail}</small>
                        </div>
                      ))}
                    </div>
                  </details>
                  <section className="rw-records">
                    <div className="rw-section-title">
                      <div>
                        <h2>{titles[tab]}</h2>
                        <p>
                          {tab === "opportunities"
                            ? "Possibilities to investigate and bring into a planning decision."
                            : tab === "customers"
                              ? "Segments, their needs, problems, and supporting evidence."
                              : `${items.length} ${items.length === 1 ? "record" : "records"} in this cycle`}
                        </p>
                      </div>
                      <Button
                        primary
                        icon="plus"
                        disabled={disabled}
                        onClick={() => edit({ action: "save", kind: tabKind[tab] })}
                      >
                        {addLabels[tab]}
                      </Button>
                    </div>
                    <div className="rw-toolbar">
                      <div className="rw-filters" aria-label="Status filters">
                        {["All", ...statuses[tabKind[tab]]]
                          .filter(
                            (value) =>
                              value === "All" ||
                              value === filter ||
                              items.some((r) => r.status === value),
                          )
                          .map((value) => (
                            <button
                              key={value}
                              aria-pressed={filter === value}
                              onClick={() => navigate({ filter: value, selected: null })}
                            >
                              {value}
                              <span>
                                {value === "All"
                                  ? items.length
                                  : items.filter((r) => r.status === value).length}
                              </span>
                            </button>
                          ))}
                      </div>
                      <div className="rw-search-controls">
                        <Search
                          value={query}
                          onChange={(q) => navigate({ q: q || null }, true)}
                          placeholder={`Search ${titles[tab].toLowerCase()}…`}
                        />
                        <Button
                          icon="filter"
                          aria-expanded={filtersOpen}
                          onClick={() => navigate({ filters: filtersOpen ? null : "1" })}
                        >
                          Filter
                        </Button>
                      </div>
                    </div>
                    {filtersOpen && (
                      <div className="rw-advanced">
                        <label>
                          Relevance
                          <select
                            value={relevance}
                            onChange={(e) => navigate({ relevance: e.target.value })}
                          >
                            {["All", "High", "Medium", "Low", "Not assessed"].map((value) => (
                              <option key={value}>{value}</option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Origin
                          <select
                            value={origin}
                            onChange={(e) => navigate({ origin: e.target.value })}
                          >
                            {["All", ...new Set(items.map((r) => r.origin))].map((value) => (
                              <option key={value}>{value}</option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Sort
                          <select
                            value={params.get("sort") || "updated"}
                            onChange={(e) => navigate({ sort: e.target.value })}
                          >
                            <option value="updated">Recently updated</option>
                            <option value="name">Name</option>
                          </select>
                        </label>
                        <Button
                          onClick={() =>
                            navigate({
                              q: null,
                              filter: null,
                              relevance: null,
                              origin: null,
                              sort: null,
                            })
                          }
                        >
                          Clear filters
                        </Button>
                      </div>
                    )}
                    {!sorted.length ? (
                      <Empty
                        title={
                          items.length
                            ? "No matching records"
                            : `No ${titles[tab].toLowerCase()} yet`
                        }
                      >
                        {items.length
                          ? "Adjust the search or filters to see more records."
                          : tab === "research"
                            ? "Start with a question about customer needs, market demand, or your business idea. Existing sources are optional."
                            : "Add your first record from research, or explore a question in Research."}
                      </Empty>
                    ) : (
                      <div className="rw-table-wrap">
                        <table className="rw-table">
                          <thead>
                            <tr>
                              {(tab === "customers"
                                ? [
                                    "Segment",
                                    "Primary need",
                                    "Top problem",
                                    "Interpretation confidence",
                                    "Status",
                                  ]
                                : tab === "competitors"
                                  ? [
                                      "Competitor",
                                      "Main focus",
                                      "Pricing",
                                      "Strength / weakness",
                                      "Updated",
                                    ]
                                  : tab === "opportunities"
                                    ? [
                                        "Opportunity",
                                        "Origin",
                                        "Linked area",
                                        "Evidence / unknowns",
                                        "Potential",
                                        "Status",
                                      ]
                                    : tab === "market"
                                      ? [
                                          "Signal",
                                          "Origin",
                                          "Relevance",
                                          "Interpretation confidence / type",
                                          "Status",
                                        ]
                                      : [
                                          "Research question",
                                          "Origin",
                                          "Why it matters / area",
                                          "Evidence progress",
                                          "Status",
                                        ]
                              ).map((heading) => (
                                <th key={heading} scope="col">
                                  {heading}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {sorted.map((item) => {
                              const e = evidenceFor(records, item, references);
                              return (
                                <tr
                                  key={item.id}
                                  className={selected?.id === item.id ? "rw-selected-row" : ""}
                                >
                                  <td>
                                    <button
                                      onClick={() => select(item)}
                                      aria-label={`Inspect ${item.title}`}
                                    >
                                      {item.title}
                                    </button>
                                    {tab === "competitors" && (
                                      <small>{item.positioning || item.summary}</small>
                                    )}
                                  </td>
                                  {tab === "customers" ? (
                                    <>
                                      <td>{item.needs[0] || "Not recorded"}</td>
                                      <td>{item.pains[0] || "Not recorded"}</td>
                                      <td>
                                        {item.confidence}
                                        <small>{e.findings.length} findings</small>
                                      </td>
                                      <td>
                                        <Status value={item.status} />
                                      </td>
                                    </>
                                  ) : tab === "competitors" ? (
                                    <>
                                      <td>{item.focus || "Not recorded"}</td>
                                      <td>{item.price || "Not recorded"}</td>
                                      <td>
                                        {item.strengths[0] || "Not assessed"}
                                        <small>
                                          {item.weaknesses[0] || "Weakness not assessed"}
                                        </small>
                                      </td>
                                      <td>{dateLabel(item.updatedAt)}</td>
                                    </>
                                  ) : (
                                    <>
                                      <td>
                                        <Badge>{item.origin}</Badge>
                                      </td>
                                      <td>
                                        {tab === "market"
                                          ? item.potential
                                          : item.area === "Unassigned"
                                            ? item.why || "Not assessed"
                                            : item.area}
                                      </td>
                                      <td>
                                        {tab === "market" ? (
                                          <>
                                            {item.confidence}
                                            <small>{item.signalType}</small>
                                          </>
                                        ) : (
                                          <>
                                            <span>
                                              {tab === "opportunities"
                                                ? `${e.findings.length} findings / ${e.unknown} unknowns`
                                                : `${e.sources.length}${item.targetSources ? ` / ${item.targetSources}` : ""} sources`}
                                            </span>
                                            {item.targetSources > 0 && (
                                              <progress
                                                max={item.targetSources}
                                                value={Math.min(
                                                  e.sources.length,
                                                  item.targetSources,
                                                )}
                                                aria-label={`Evidence sources for ${item.title}`}
                                              />
                                            )}
                                          </>
                                        )}
                                      </td>
                                      {tab === "opportunities" && <td>{item.potential}</td>}
                                      <td>
                                        <Status value={item.status} />
                                      </td>
                                    </>
                                  )}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                  {tab === "market" && (
                    <Section title="Demand and category view">
                      <div className="rw-split">
                        <div>
                          <h3>Demand trends</h3>
                          {items
                            .filter((r) => r.signalType === "Demand")
                            .map((r) => (
                              <button
                                className="rw-compact-row"
                                key={r.id}
                                onClick={() => select(r)}
                              >
                                <span>{r.title}</span>
                                <Badge tone={r.direction === "Rising" ? "green" : "neutral"}>
                                  {r.direction}
                                </Badge>
                              </button>
                            ))}
                          {!items.some((r) => r.signalType === "Demand") && (
                            <p className="sp-muted">
                              No demand observations recorded. Add a dated signal and source.
                            </p>
                          )}
                        </div>
                        <div>
                          <h3>Category changes</h3>
                          {items
                            .filter((r) => r.signalType !== "Demand")
                            .map((r) => (
                              <button
                                className="rw-compact-row"
                                key={r.id}
                                onClick={() => select(r)}
                              >
                                <span>
                                  {r.title}
                                  <small>{r.why || "Implication not assessed"}</small>
                                </span>
                              </button>
                            ))}
                          {!items.some((r) => r.signalType !== "Demand") && (
                            <p className="sp-muted">No category changes recorded.</p>
                          )}
                        </div>
                      </div>
                    </Section>
                  )}
                  {tab === "customers" && (
                    <div className="rw-split rw-customer-patterns">
                      {(["needs", "pains"] as const).map((key) => (
                        <Section
                          key={key}
                          title={
                            key === "needs"
                              ? "Repeated needs / motivations"
                              : "Repeated pain points / objections"
                          }
                        >
                          <p className="rw-hint">
                            Number of tracked segments mentioning each pattern.
                          </p>
                          {repeated(key)
                            .slice(0, 6)
                            .map((r) => (
                              <div key={r.title} className="rw-compact-row">
                                <span>{r.title}</span>
                                <Badge>{r.count}</Badge>
                              </div>
                            ))}
                          {!repeated(key).length && (
                            <p className="sp-muted">
                              Add patterns to customer profiles to compare recurring themes.
                            </p>
                          )}
                        </Section>
                      ))}
                    </div>
                  )}
                  {tab === "competitors" && (
                    <div className="rw-split">
                      <Section title="Opportunities from competitor analysis">
                        {records
                          .filter(
                            (r) =>
                              r.kind === "opportunity" &&
                              (r.origin === "Competitor" ||
                                r.linkedIds.some((id) => items.some((i) => i.id === id))),
                          )
                          .map((r) => (
                            <button key={r.id} className="rw-compact-row" onClick={() => select(r)}>
                              <span>
                                {r.title}
                                <small>{r.why}</small>
                              </span>
                              <Badge>{r.potential}</Badge>
                            </button>
                          ))}
                        {!records.some(
                          (r) =>
                            r.kind === "opportunity" &&
                            (r.origin === "Competitor" ||
                              r.linkedIds.some((id) => items.some((i) => i.id === id))),
                        ) && (
                          <p className="sp-muted">
                            Open a competitor and create an opportunity from its recorded gaps.
                          </p>
                        )}
                      </Section>
                      <Section title="Key takeaways">
                        <Lines
                          values={tabFindings
                            .filter((r) => r.status === "Validated")
                            .map((r) => r.summary || r.title)}
                          empty="Validated competitor findings will appear here. Review source evidence before drawing conclusions."
                        />
                      </Section>
                    </div>
                  )}
                  <div id="research-findings">
                    <Section
                      title={
                        tab === "competitors"
                          ? "Recent competitor activity / findings"
                          : `Recent ${tab === "research" ? "research" : tab === "customers" ? "customer" : tab === "opportunities" ? "opportunity" : "market"} findings`
                      }
                      action={
                        <Button
                          onClick={() =>
                            navigate({
                              findings: params.get("findings") === "all" ? null : "all",
                            })
                          }
                        >
                          {params.get("findings") === "all"
                            ? "Show related findings"
                            : "View all findings"}
                        </Button>
                      }
                    >
                      {params.get("findings") === "selected" && findingTarget && (
                        <p className="rw-hint">Evidence linked to {findingTarget.title}</p>
                      )}
                      {findings.slice(0, params.get("findings") ? undefined : 5).map((finding) => (
                        <button
                          className="rw-finding"
                          key={finding.id}
                          onClick={() => select(finding)}
                        >
                          <span
                            className={`rw-finding-dot ${finding.status === "Validated" ? "rw-validated" : ""}`}
                            aria-hidden="true"
                          />
                          <span>
                            {finding.title}
                            <small>
                              {finding.source || "Source not recorded"} · {finding.stance} ·{" "}
                              {finding.status}
                            </small>
                          </span>
                          <time dateTime={finding.observedAt}>{dateLabel(finding.observedAt)}</time>
                        </button>
                      ))}
                      {!findings.length && (
                        <p className="rw-empty-inline">
                          No findings recorded here yet. Select a record and use Record finding to
                          add evidence.
                        </p>
                      )}
                    </Section>
                  </div>
                  <Section title="From research to strategy">
                    <p className="rw-hint">
                      Follow the evidence into a decision and back into what you know.
                    </p>
                    <div className="rw-flow">
                      {[
                        [
                          `${memory}?section=assumptions`,
                          "Assumption / gap",
                          "What we need to learn",
                        ],
                        [url({ tab: "research", selected: null }), "Research", "Gather evidence"],
                        [url({ findings: "all" }), "Findings", "What we learned"],
                        [`${memory}?section=knowledge`, "Knowledge", "Validated insight"],
                        [
                          url({ tab: "opportunities", selected: null }),
                          "Opportunity",
                          "What may be worth doing",
                        ],
                        [strategy("priorities"), "Priority", "Decide and commit"],
                      ].map(([href, name, description], index) => (
                        <div key={name}>
                          {index > 0 && <span aria-hidden="true">→</span>}
                          <Link href={href}>
                            <strong>{name}</strong>
                            <small>{description}</small>
                          </Link>
                        </div>
                      ))}
                    </div>
                  </Section>
                </>
              )}
            </div>
            {panel ||
              (params.get("selected") && (
                <Inspector title="Record unavailable" close={close}>
                  <p>
                    This record does not belong to the selected cycle or is no longer available.
                  </p>
                </Inspector>
              ))}
          </div>
        </details>
      )}
      {marketLayout && pageHeader}
      {marketLayout && sampleNotice}
      {editor && (
        <ResearchEditorDialog
          editor={editor}
          cycle={cycle}
          references={references}
          pending={pending}
          originContext={editorOrigin}
          originDecisionIds={
            editorOrigin?.kind === "gap"
              ? gapDecisions(editorOrigin, initial.context).map((entry) => entry.id)
              : undefined
          }
          error={error}
          close={() => {
            setEditor(null);
            setError("");
          }}
          submit={mutate}
        />
      )}
    </div>
  );
  if (embedded)
    return (
      <div
        className={`research-design-scope rd-market-theme rd-market-view st-research-content${tab === "market" ? " rd-market-reference" : tab === "competitors" ? " rd-competitor-reference" : ""}`}
      >
        {researchContent}
      </div>
    );
  return engine || competitorLayout ? (
    <ResearchLayout
      businessName={initial.context.businessName}
      businessId={initial.state.businessId}
      sample={initial.sample}
      navigation={researchNavigation}
      light
      marketView={marketLayout || competitorLayout}
      activeView={tab}
      viewLabel={
        detailCandidateId
          ? "Opportunity analysis"
          : tab === "customers"
            ? "Market"
            : researchViews.find((view) => view.id === tab)?.label || "Briefing"
      }
    >
      {researchContent}
    </ResearchLayout>
  ) : (
    <IntelligenceWorkspace initialModel={initial.context} researching={researchContent} />
  );
}
