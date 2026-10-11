"use client";
import { useDemoExecution } from "@/lib/execution/storage";
import { addExecutionToBrain } from "@/lib/execution/projections";
import { DemoLearningCandidates } from "./execution/linked-views";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useBusinessDrafts } from "@/lib/operator/business-drafts";
import {
  buildBrainGraph,
  brainKinds,
  brainGroupLabels,
  graphNeighbourhood,
  type BrainNode,
  type BrainGraph,
} from "@/lib/operator/brain-graph";
import type { GraphAppearance } from "./brain/graph-engine";
import { GraphContext } from "./brain/graph-context";
import { downloadText } from "@/lib/operator/browser-export";
import { PageHeader } from "./primitives";
import { DemoData } from "./data/demo-data";
import { useBrainStorage, saveBrainNote, type BrainNote } from "./brain/brain-storage";

const GraphCanvas = dynamic(() => import("./brain/graph-canvas").then((m) => m.GraphCanvas), {
  loading: () => <div className="ng-stage ng-loading">Arranging your knowledge…</div>,
});
const base = "/demo/fieldwork/brain";
const emptySelection = new Set<string>();
const views = [
  { id: "graph", label: "Knowledge graph" },
  { id: "today", label: "Needs attention" },
  { id: "learnings", label: "Learnings" },
  { id: "data", label: "Sources & data" },
];
type Mode = "all" | "neighbours" | "evidence" | "impact";
function tagColor(node: BrainNode) {
  return brainKinds.find((k) => k.id === node.kind)?.color ?? "#536a81";
}
function dateLabel(date?: string) {
  return date
    ? new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(date))
    : "Not dated";
}

function RecordInspector({
  node,
  graph,
  onSelect,
  onClose,
  onTrace,
  onGraph,
  saved,
  error,
}: {
  node: BrainNode;
  graph: BrainGraph;
  onSelect: (id: string) => void;
  onClose: () => void;
  onTrace: (mode: Mode) => void;
  onGraph: () => void;
  saved?: BrainNote;
  error: string | null;
}) {
  const [note, setNote] = useState(saved?.note ?? "");
  const [feedback, setFeedback] = useState("");
  const related = graph.edges.filter((e) => e.source === node.id || e.target === node.id);
  const lookup = new Map(graph.nodes.map((n) => [n.id, n]));
  function save(reviewed: boolean) {
    try {
      if (error) throw Error();
      saveBrainNote(node.id, { note, reviewed, updatedAt: new Date().toISOString() });
      setFeedback(
        reviewed
          ? "Marked reviewed locally. Evidence status is unchanged."
          : "Review note saved in this browser.",
      );
    } catch {
      setFeedback("Could not save. Your note is still here; check browser storage.");
    }
  }
  return (
    <aside className="ng-inspector" aria-label="Brain record details">
      <header>
        <span>
          <i style={{ background: tagColor(node) }} />
          {brainKinds.find((k) => k.id === node.kind)?.label ?? "Business section"}
        </span>
        <button onClick={onClose} aria-label="Close record details">
          ×
        </button>
      </header>
      <div className="ng-inspector-scroll">
        <span
          className={`ng-status ${node.kind === "issue" || node.missing ? "ng-status-warning" : ""}`}
        >
          {node.status}
        </span>
        <h2>{node.title}</h2>
        <p className="ng-record-description">{node.description}</p>
        <div className="ng-record-context">
          <span>
            {node.scope === "business"
              ? "Fieldwork sample"
              : node.scope === "catalogue"
                ? "Coverage catalogue"
                : "Marketing reference sample"}
          </span>
          {node.date && <time>{dateLabel(node.date)}</time>}
        </div>
        <div className="ng-trace-actions">
          <button onClick={() => onTrace("evidence")}>
            Trace evidence <span>←</span>
          </button>
          <button onClick={() => onTrace("impact")}>
            Show impact <span>→</span>
          </button>
        </div>
        {node.kind !== "group" && (
          <div className="ng-confidence">
            <strong>Source context and limitations</strong>
            <p>
              {node.id === "source:pricing-website"
                ? "Conflicts with a newer confirmation. What customers currently see still needs checking."
                : node.kind === "draft"
                  ? "Unconfirmed proposal. Original records are preserved."
                  : node.missing || node.kind === "issue"
                    ? "Limited by missing or conflicting information."
                    : node.scope !== "business"
                      ? "Reference material only. Not evidence of this business’s performance."
                      : node.kind === "experiment"
                        ? "Hypothesis awaiting a completed test and measured outcome."
                        : "Traceable within this synthetic sample. No claim about live business performance."}
            </p>
          </div>
        )}
        {!!node.details.length && (
          <dl className="ng-record-fields">
            {node.details.map((d, i) => (
              <div key={`${d.label}:${i}`}>
                <dt>{d.label}</dt>
                <dd>{d.value}</dd>
              </div>
            ))}
          </dl>
        )}
        <section className="ng-connections">
          <h3>
            Connections <span>{related.length}</span>
          </h3>
          {related.length ? (
            related.map((e) => {
              const target = lookup.get(e.source === node.id ? e.target : e.source)!;
              return (
                <button key={e.id} onClick={() => onSelect(target.id)}>
                  <span className={e.conflict ? "ng-conflict-label" : ""}>
                    {e.source === node.id ? "→" : "←"} {e.label}
                  </span>
                  <strong>{target.title}</strong>
                </button>
              );
            })
          ) : (
            <p>No recorded relationships yet.</p>
          )}
        </section>
        <details className="ng-review-note">
          <summary>Your review {saved?.reviewed && <span>Reviewed</span>}</summary>
          <label htmlFor="brain-review-note">Private note</label>
          <textarea
            id="brain-review-note"
            value={note}
            maxLength={4000}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What should be checked or corrected?"
          />
          <div>
            <button onClick={() => save(saved?.reviewed ?? false)}>Save note</button>
            <button onClick={() => save(!saved?.reviewed)}>
              {saved?.reviewed ? "Reopen review" : "Mark reviewed"}
            </button>
          </div>
          <p role="status">{feedback}</p>
        </details>
      </div>
      <footer>
        {node.href && (
          <Link className="ng-open-record" href={node.href}>
            Open original record <span>↗</span>
          </Link>
        )}
        <button onClick={onGraph}>Locate in graph</button>
      </footer>
    </aside>
  );
}

export function BrainWorkspace() {
  const params = useSearchParams();
  const router = useRouter();
  const rawView = params.get("view");
  const view =
    rawView === "evidence" ? "data" : views.some((v) => v.id === rawView) ? rawView! : "graph";
  const local = useBusinessDrafts();
  const storage = useBrainStorage();
  const execution = useDemoExecution();
  const graph = useMemo(
    () => addExecutionToBrain(buildBrainGraph(local.data, storage.studies), execution.records),
    [local.data, storage.studies, execution.records],
  );
  const selectedId = params.get("node");
  const selected = graph.nodes.find((n) => n.id === selectedId);
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState("all");
  const [kind, setKind] = useState("all");
  const [includeMissing, setIncludeMissing] = useState(true);
  const [mode, setMode] = useState<Mode>("all");
  const [depth, setDepth] = useState(1);
  const [representation, setRepresentation] = useState("graph");
  const [dataTab, setDataTab] = useState(
    params.get("collection") === "imports" ? "imports" : "sources",
  );
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [appearance, setAppearance] = useState<GraphAppearance>({
    dark: false,
    groups: false,
    nodeSize: 1,
    links: 0.3,
    labels: 1,
  });
  const [exportFeedback, setExportFeedback] = useState("");
  const scrollDestination = useRef<"details" | "graph" | null>(null);
  useEffect(() => {
    const destination = scrollDestination.current;
    if (!destination) return;
    scrollDestination.current = null;
    if (window.matchMedia("(max-width: 850px)").matches)
      document
        .querySelector(destination === "details" ? ".ng-inspector" : ".ng-main")
        ?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [selectedId, view, mode]);
  const q = query.trim().toLowerCase();
  const matching = useMemo(
    () =>
      graph.nodes.filter(
        (n) =>
          (scope === "all" || n.scope === scope) &&
          (kind === "all" || n.kind === kind) &&
          (includeMissing || !n.missing) &&
          (!q ||
            `${n.title} ${n.status} ${n.description} ${n.details.map((d) => d.value).join(" ")} ${storage.notes[n.id]?.note ?? ""}`
              .toLowerCase()
              .includes(q)),
      ),
    [graph, scope, kind, includeMissing, q, storage.notes],
  );
  const neighbourhood = useMemo(
    () =>
      selected && mode !== "all"
        ? graphNeighbourhood(
            graph,
            selected.id,
            mode === "neighbours" ? depth : 4,
            mode === "neighbours" ? "all" : mode,
          )
        : emptySelection,
    [graph, selected, mode, depth],
  );
  const visible = useMemo(
    () =>
      new Set(
        matching.filter((n) => !neighbourhood.size || neighbourhood.has(n.id)).map((n) => n.id),
      ),
    [matching, neighbourhood],
  );
  const visibleEdges = graph.edges.filter(
    (e) => visible.has(e.source) && visible.has(e.target),
  ).length;
  const counts = useMemo(
    () =>
      Object.fromEntries(
        brainKinds.map((k) => [k.id, graph.nodes.filter((n) => n.kind === k.id).length]),
      ),
    [graph],
  );
  const select = useCallback(
    (id: string, forceGraph = false) => {
      scrollDestination.current = forceGraph ? "graph" : "details";
      window.history.replaceState(
        null,
        "",
        `${base}?view=${forceGraph ? "graph" : view}&node=${encodeURIComponent(id)}`,
      );
    },
    [view],
  );
  function reset() {
    setQuery("");
    setScope("all");
    setKind("all");
    setMode("all");
    setIncludeMissing(true);
    window.history.replaceState(null, "", `${base}?view=graph`);
  }
  function trace(next: Mode) {
    setScope("all");
    setKind("all");
    setQuery("");
    setIncludeMissing(true);
    setMode(next);
    setRepresentation("graph");

    if (selected) select(selected.id, true);
  }
  function jump(id: string) {
    setScope("all");
    setKind("all");
    setQuery("");
    setMode("neighbours");
    setDepth(1);
    setRepresentation("graph");
    select(id, true);
  }
  const needsAttention = graph.nodes.filter(
    (n) =>
      n.kind === "review" ||
      n.kind === "draft" ||
      (n.kind === "activity" && ["Scenario · Failed", "Scenario · Unknown"].includes(n.status)),
  );
  const dataNodes = graph.nodes
    .filter((n) =>
      dataTab === "sources"
        ? !!n.evidenceId && n.id.startsWith("source:")
        : dataTab === "channels"
          ? n.kind === "channel"
          : n.id.startsWith("definition:"),
    )
    .filter((n) => !q || `${n.title} ${n.description}`.toLowerCase().includes(q));
  const rows = (nodes: BrainNode[]) => (
    <div className="ng-record-list" aria-label="Brain records">
      {nodes.length ? (
        nodes.map((n) => (
          <button
            key={n.id}
            data-record-id={n.id}
            onClick={() => select(n.id)}
            aria-label={`Inspect ${n.title}, ${brainKinds.find((k) => k.id === n.kind)?.label}, ${brainGroupLabels[n.group] ?? n.group}`}
            aria-current={selectedId === n.id ? "true" : undefined}
          >
            <i style={{ background: tagColor(n) }} />
            <span>
              <strong>{n.title}</strong>
              <small>
                {n.kind === "field" ? n.description : (brainGroupLabels[n.group] ?? n.group)}
              </small>
            </span>
            <em>{n.status}</em>
            <span aria-hidden="true">↗</span>
          </button>
        ))
      ) : (
        <div className="ng-list-empty">No records match these filters.</div>
      )}
    </div>
  );
  return (
    <div className="mk-dashboard ng-workspace">
      <PageHeader
        title="Brain"
        action={
          <div className="ng-header-meta">
            <span className="ng-scope-dot" />
            Fieldwork
            <span className="ng-header-divider" />
            {graph.nodes.length} records in your knowledge map
          </div>
        }
      />
      <div className="ng-topline">
        <nav aria-label="Brain views">
          {views.map((v) => (
            <Link
              key={v.id}
              href={`${base}?view=${v.id}`}
              onClick={() => {
                setQuery("");
                setMode("all");
              }}
              aria-current={view === v.id ? "page" : undefined}
            >
              {v.label}
              {v.id === "today" && <span>{needsAttention.length}</span>}
            </Link>
          ))}
        </nav>
        <button
          className="ng-export"
          onClick={() => {
            try {
              downloadText(
                "fieldwork-brain-graph.json",
                JSON.stringify(
                  {
                    scope: "Synthetic Fieldwork demo and separate reference catalogues",
                    ...graph,
                    reviewNotes: storage.notes,
                  },
                  null,
                  2,
                ),
                "application/json",
              );
              setExportFeedback("Graph exported");
            } catch {
              setExportFeedback("Export unavailable");
            }
          }}
        >
          Export graph ↗
        </button>
      </div>
      {(local.error || storage.error) && (
        <p className="ng-storage-warning" role="alert">
          {local.error || storage.error}
        </p>
      )}
      <div
        className={`ng-shell ${selected ? "ng-has-selection" : ""}`}
        data-graph={view === "graph"}
        data-dark={appearance.dark}
      >
        <div className="ng-main">
          {view === "graph" ? (
            <>
              <div className="ng-graph-toolbar">
                <label className="ng-search">
                  <input
                    type="search"
                    aria-label="Search all Brain records"
                    placeholder="Search records…"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setMode("all");
                      setScope("all");
                    }}
                  />
                  {query && (
                    <button onClick={() => setQuery("")} aria-label="Clear graph search">
                      ×
                    </button>
                  )}
                </label>
                <div className="ng-toolbar-right">
                  <div className="ng-view-toggle" aria-label="Graph presentation">
                    <button
                      aria-pressed={representation === "graph"}
                      onClick={() => setRepresentation("graph")}
                    >
                      Graph
                    </button>
                    <button
                      aria-pressed={representation === "list"}
                      onClick={() => setRepresentation("list")}
                    >
                      List
                    </button>
                  </div>
                  <button
                    className="ng-exit-fullscreen"
                    onClick={() => void document.exitFullscreen()}
                  >
                    Exit full screen
                  </button>
                  <button
                    className="ng-options-toggle"
                    aria-expanded={optionsOpen}
                    onClick={() => setOptionsOpen((o) => !o)}
                  >
                    Filters <span aria-hidden="true">⌄</span>
                  </button>
                </div>
              </div>
              <div className="ng-options" hidden={!optionsOpen}>
                <div className="ng-filters">
                  <label>
                    Scope
                    <select
                      aria-label="Graph scope"
                      value={scope}
                      onChange={(e) => {
                        setScope(e.target.value);
                        setMode("all");
                      }}
                    >
                      <option value="all">All records</option>
                      <option value="business">Business evidence</option>
                      <option value="catalogue">Channel & metric catalogue</option>
                      <option value="marketing">Marketing samples</option>
                    </select>
                  </label>
                  <label>
                    Type
                    <select
                      aria-label="Record type"
                      value={kind}
                      onChange={(e) => {
                        setKind(e.target.value);
                        setMode("all");
                      }}
                    >
                      <option value="all">Every type</option>
                      {brainKinds.map((k) => (
                        <option key={k.id} value={k.id}>
                          {k.label} ({counts[k.id]})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="ng-missing-toggle">
                    <span>Include missing details</span>
                    <input
                      type="checkbox"
                      checked={includeMissing}
                      onChange={(e) => setIncludeMissing(e.target.checked)}
                    />
                  </label>
                  <button onClick={reset}>Reset filters</button>
                </div>
                <details className="ng-display-options">
                  <summary>Display</summary>
                  <label>
                    <span>Dark canvas</span>
                    <input
                      type="checkbox"
                      checked={appearance.dark}
                      onChange={(e) => setAppearance((a) => ({ ...a, dark: e.target.checked }))}
                    />
                  </label>
                  <label>
                    <span>Colour by type</span>
                    <input
                      type="checkbox"
                      checked={appearance.groups}
                      onChange={(e) => setAppearance((a) => ({ ...a, groups: e.target.checked }))}
                    />
                  </label>
                  <label>
                    <span>Node size</span>
                    <input
                      aria-label="Node size"
                      type="range"
                      min="0.6"
                      max="1.8"
                      step="0.1"
                      value={appearance.nodeSize}
                      onChange={(e) =>
                        setAppearance((a) => ({ ...a, nodeSize: Number(e.target.value) }))
                      }
                    />
                  </label>
                  <label>
                    <span>Links</span>
                    <input
                      aria-label="Link visibility"
                      type="range"
                      min="0.1"
                      max="0.7"
                      step="0.05"
                      value={appearance.links}
                      onChange={(e) =>
                        setAppearance((a) => ({ ...a, links: Number(e.target.value) }))
                      }
                    />
                  </label>
                  <label>
                    <span>Labels</span>
                    <input
                      aria-label="Label visibility"
                      type="range"
                      min="0"
                      max="3"
                      step="0.1"
                      value={appearance.labels}
                      onChange={(e) =>
                        setAppearance((a) => ({ ...a, labels: Number(e.target.value) }))
                      }
                    />
                  </label>
                </details>
              </div>
              {selected && (
                <div className="ng-focus-bar">
                  <span>
                    {mode === "all"
                      ? "Global graph"
                      : mode === "neighbours"
                        ? "Local graph"
                        : mode === "evidence"
                          ? "Evidence"
                          : "Dependencies"}
                  </span>
                  <button
                    aria-pressed={mode === "neighbours"}
                    onClick={() => trace(mode === "neighbours" ? "all" : "neighbours")}
                  >
                    Focus this record
                  </button>
                  {mode === "neighbours" && (
                    <label>
                      Depth
                      <select
                        aria-label="Connection depth"
                        value={depth}
                        onChange={(e) => setDepth(Number(e.target.value))}
                      >
                        {[1, 2, 3].map((n) => (
                          <option key={n}>{n}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  {mode !== "all" && <button onClick={() => setMode("all")}>Show all</button>}
                </div>
              )}
              <div hidden={representation !== "graph"}>
                <GraphCanvas
                  graph={graph}
                  visible={visible}
                  highlighted={
                    mode === "evidence" || mode === "impact" ? neighbourhood : emptySelection
                  }
                  selected={selectedId}
                  onSelect={select}
                  appearance={appearance}
                />
              </div>
              {representation === "list" && rows(graph.nodes.filter((n) => visible.has(n.id)))}
              <div className="ng-graph-footer">
                <span>
                  <strong>{visible.size}</strong> of {graph.nodes.length} records <span>·</span>{" "}
                  {visibleEdges} links
                </span>
                <span>Node size reflects connections</span>
                <span role="status">{exportFeedback}</span>
              </div>
            </>
          ) : view === "today" ? (
            <div className="ng-tab-content">
              <header>
                <h2>What needs a closer look</h2>
                <p>
                  Unresolved evidence and local proposals. A review never changes a fact by itself.
                </p>
              </header>
              {rows(needsAttention)}
              <div className="ng-attention-gap">
                <strong>
                  {graph.nodes.filter((n) => n.kind === "field" && n.missing).length} business
                  details still need information
                </strong>
                <button
                  onClick={() => {
                    setScope("all");
                    setKind("field");
                    setQuery("Not supplied");
                    setMode("all");
                    router.replace(`${base}?view=graph`);
                  }}
                >
                  Explore missing details ↗
                </button>
              </div>
            </div>
          ) : view === "learnings" ? (
            <div className="ng-tab-content">
              <header>
                <h2>Business knowledge updates</h2>
                <p>Recorded updates with their original sources preserved.</p>
              </header>
              <div className="ng-revision">
                <div>
                  <small>20 Aug 2026 · retained source</small>
                  <strong>€72</strong>
                  <button onClick={() => jump("source:pricing-website")}>Older website ↗</button>
                </div>
                <svg viewBox="0 0 140 60" aria-hidden="true">
                  <path d="M4 30H119m-12-9 12 9-12 9" fill="none" stroke="currentColor" />
                  <circle cx="30" cy="30" r="4" fill="currentColor" />
                </svg>
                <div>
                  <small>31 Aug 2026 · confirmation</small>
                  <strong>€80</strong>
                  <button onClick={() => jump("source:pricing-current")}>Founder brief ↗</button>
                </div>
              </div>
              <DemoLearningCandidates />
              {rows(graph.nodes.filter((n) => n.kind === "learning"))}
              <div className="ng-learning-empty">
                <strong>No validated experiment outcome yet</strong>
                <p>
                  The current update establishes the sample offer. Its effect on growth remains
                  untested.
                </p>
                <Link href="/demo/fieldwork/execution?view=results">Open execution results ↗</Link>
              </div>
            </div>
          ) : (
            <div className="ng-tab-content">
              <header>
                <h2>Sources & data</h2>
                <p>Inspect the inputs, their definitions, and what is still missing.</p>
              </header>
              <div className="ng-data-tabs" role="group" aria-label="Source categories">
                {[
                  { id: "sources", label: "Source register" },
                  { id: "channels", label: "Channels" },
                  { id: "definitions", label: "Metric definitions" },
                  { id: "imports", label: "Import review" },
                ].map((t) => (
                  <button
                    key={t.id}
                    aria-pressed={dataTab === t.id}
                    onClick={() => {
                      setDataTab(t.id);
                      setQuery("");
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              {dataTab === "imports" ? (
                <DemoData scenario="missing-costs" />
              ) : (
                <>
                  <input
                    className="ng-data-search"
                    type="search"
                    aria-label="Search sources and data"
                    placeholder="Search this collection…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  {dataTab === "channels" && (
                    <p className="ng-data-limit">
                      Coverage catalogue. No live accounts are connected in this demo.
                    </p>
                  )}
                  {rows(dataNodes)}
                </>
              )}
            </div>
          )}
        </div>
        {selected ? (
          <RecordInspector
            key={selected.id}
            node={selected}
            graph={graph}
            onSelect={(id) => select(id)}
            onClose={() => window.history.replaceState(null, "", `${base}?view=${view}`)}
            onTrace={trace}
            onGraph={() => jump(selected.id)}
            saved={storage.notes[selected.id]}
            error={storage.error}
          />
        ) : view === "graph" ? (
          <GraphContext
            graph={graph}
            onInspect={jump}
            onSources={() => {
              setQuery("");
              setDataTab("sources");
            }}
            onMissing={() => {
              reset();
              setScope("business");
              setKind("field");
              setQuery("Not supplied");
              setRepresentation("list");
            }}
          />
        ) : null}
      </div>
      <p className="ng-bottom-note">
        Synthetic workspace · Graph follows the records available in this demo. Source values stay
        intact when you add a review or draft.
      </p>
    </div>
  );
}
