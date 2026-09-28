"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  dateLabel,
  intelligencePage,
  intelligencePages,
  record,
  relatedIds,
  weakRecord,
  type IntelligenceModel,
  type IntelRecord,
  type IntelSource,
} from "@/lib/operator/intelligence";
import {
  Badge,
  Button,
  confidenceTone,
  Dialog,
  Empty,
  Icon,
  Inspector,
  Search,
  Tabs,
} from "./primitives";
import { IntelligenceGraph } from "./graph";
import { GapDetails, RecordDetails, SourceDetails, type IntelAction } from "./inspectors";
import { DecisionFlow } from "../decision-flow";
import { researchTabs } from "@/lib/research/contracts";
import { strategySchema } from "@/lib/strategy/contracts";
import { enrichResearchContext } from "@/lib/research/model";

const labels = {
  sources: "Sources",
  evidence: "Evidence",
  knowledge: "Knowledge",
  assumptions: "Assumptions",
  graph: "Graph",
  gaps: "Gaps",
  results: "Results",
};
const strategyTabs = ["Focus", "Direction", "Bottlenecks", "Priorities", "Roadmap"];
const descriptions = {
  sources: "The information your workspace uses, and where it comes from.",
  evidence:
    "Recorded observations and outcomes. Use them to test assumptions, with their sources and limitations intact.",
  knowledge:
    "Validated facts about your business, product, market and users. Review them when new evidence arrives.",
  assumptions: "Beliefs your strategy relies on. See the evidence, then put them to the test.",
  graph: "Explore how evidence, knowledge, assumptions and decisions connect.",
  gaps: "Unanswered questions and missing evidence that stand between you and a confident decision.",
  results: "What happened after the work. Each result returns as evidence for the next decision.",
};
type Editor = {
  action: IntelAction | "add" | "source" | "agent" | "destination";
  item?: IntelRecord;
  title?: string;
  description?: string;
};
const actionTitles: Record<IntelAction, string> = {
  edit: "Edit knowledge",
  evidence: "Add evidence",
  outdated: "Mark as outdated",
  delete: "Delete knowledge",
  promote: "Promote to knowledge",
  reject: "Reject assumption",
  archive: "Archive assumption",
  research: "Create research task",
  experiment: "Create experiment",
};

export function IntelligenceWorkspace({
  initialModel,
  planning,
  researching,
}: {
  initialModel: IntelligenceModel;
  planning?: ReactNode;
  researching?: ReactNode;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const page = intelligencePage(params.get("section"));
  const [sampleModel, setSampleModel] = useState(initialModel);
  useEffect(() => {
    if (!initialModel.sample || planning || researching) return;
    queueMicrotask(() => {
      try {
        const saved = localStorage.getItem("operator-strategy-preview-v1");
        if (!saved) return;
        const state = strategySchema.parse(JSON.parse(saved).state);
        if (state.businessId === "sample" && state.tenantId === "sample")
          setSampleModel(enrichResearchContext(initialModel, state));
      } catch {
        /* The owning planning preview reports invalid local sample data. */
      }
    });
  }, [initialModel, planning, researching]);
  const model = initialModel.sample ? sampleModel : initialModel;
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [filter, setFilter] = useState("All");
  const [extraFilter, setExtraFilter] = useState("All");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [weak, setWeak] = useState(false);
  const [includeUnlinked, setIncludeUnlinked] = useState(false);
  const [relationshipView, setRelationshipView] = useState("Graph");
  const [offset, setOffset] = useState(0);
  const [selectedRows, setSelectedRows] = useState<string[]>([]);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [notice, setNotice] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [contextOpen, setContextOpen] = useState(!planning && !researching);
  const [researchOpen, setResearchOpen] = useState(Boolean(researching));
  const [strategyOpen, setStrategyOpen] = useState(Boolean(planning));
  const lastTrigger = useRef<HTMLElement | null>(null);
  const search = useRef<HTMLFormElement>(null);
  const viewKey = params.get("section") ?? "sources";
  const previousView = useRef(viewKey);
  useEffect(() => {
    if (previousView.current === viewKey) return;
    previousView.current = viewKey;
    queueMicrotask(() => {
      setQuery("");
      setFilter("All");
      setExtraFilter("All");
      setOffset(0);
      setSelectedRows([]);
      setFiltersOpen(false);
    });
  }, [viewKey]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        search.current?.querySelector("input")?.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const base = model.sample
    ? "/preview/intelligence"
    : `/app/businesses/${model.businessId}/memory`;
  const businessBase = `/app/businesses/${model.businessId}`;
  function href(section: string, id?: string, source?: string) {
    const next = new URLSearchParams({ section });
    if (id) next.set("selected", id);
    if (source) next.set("source", source);
    return `${base}?${next}`;
  }
  function navigate(section: string, id?: string, source?: string) {
    setMobileNav(false);
    router.push(href(section, id, source), { scroll: false });
  }
  function select(id: string) {
    lastTrigger.current = document.activeElement as HTMLElement;
    const next = new URLSearchParams(params);
    next.set("selected", id);
    router.replace(`${base}?${next}`, { scroll: false });
  }
  function closeDetails() {
    const next = new URLSearchParams(params);
    next.set("selected", "none");
    router.replace(`${base}?${next}`, { scroll: false });
    requestAnimationFrame(() => lastTrigger.current?.focus());
  }
  const activeRecords = model.records.filter((item) => item.status !== "Archived");
  const sourceFilter = params.get("source");
  const pageRecords = activeRecords.filter((item) =>
    page === "evidence"
      ? item.kind === "evidence" || item.kind === "result"
      : page === "results"
        ? item.kind === "result"
        : page === "knowledge"
          ? item.kind === "knowledge"
          : page === "assumptions"
            ? item.kind === "assumption"
            : page === "gaps"
              ? item.kind === "gap"
              : true,
  );
  const filtered = pageRecords.filter((item) => {
    const match = `${item.title} ${item.description} ${item.category}`
      .toLowerCase()
      .includes(query.toLowerCase());
    const tabs =
      filter === "All" ||
      (["knowledge", "evidence", "results"].includes(page)
        ? item.category === filter
        : page === "gaps"
          ? item.status === filter
          : filter === "Low confidence"
            ? item.confidence === "Low"
            : item.status === filter);
    return (
      match &&
      tabs &&
      (!sourceFilter || item.sourceIds.includes(sourceFilter)) &&
      (extraFilter === "All" ||
        extraFilter === item.confidence ||
        (extraFilter === "Conflicting evidence" && item.conflict))
    );
  });
  const filteredSources = model.sources.filter(
    (item) =>
      (filter === "All" || item.kind === filter) &&
      `${item.name} ${item.usedFor.join(" ")}`.toLowerCase().includes(query.toLowerCase()) &&
      (extraFilter === "All" || item.status === extraFilter),
  );
  const chosen = params.get("selected");
  const defaultId =
    page === "sources"
      ? (filteredSources.find((item) => item.id === "analytics")?.id ?? filteredSources[0]?.id)
      : page === "graph"
        ? (activeRecords.find((item) => item.kind === "decision")?.id ??
          activeRecords.find((item) => item.kind !== "gap")?.id)
        : filtered[0]?.id;
  const selectedId = chosen ?? defaultId ?? null;
  const selectedSource =
    page === "sources" ? model.sources.find((item) => item.id === selectedId) : undefined;
  const selectedItem =
    page !== "sources" ? activeRecords.find((item) => item.id === selectedId) : undefined;
  const selected = selectedSource ?? selectedItem;
  const graphRecords = useMemo(() => {
    const gaps = new Set(
      model.records.filter((item) => item.kind === "gap").map((item) => item.id),
    );
    const mapped = new Set(
      model.edges
        .filter((edge) => !gaps.has(edge.from) && !gaps.has(edge.to))
        .flatMap((edge) => [edge.from, edge.to]),
    );
    return model.records.filter(
      (item) =>
        item.kind !== "gap" &&
        item.status !== "Archived" &&
        (includeUnlinked || !model.sample || item.position || mapped.has(item.id)),
    );
  }, [model, includeUnlinked]);
  const totalPages = Math.ceil(filtered.length / 10);
  const pageOffset = Math.min(offset, Math.max(0, (totalPages - 1) * 10));
  const visibleRows = filtered.slice(pageOffset, pageOffset + 10);
  function changeFilter(value: string) {
    setFilter(value);
    setOffset(0);
  }
  function changeQuery(value: string) {
    setQuery(value);
    setOffset(0);
  }
  function updateRecord(id: string, update: Partial<IntelRecord>, message: string) {
    setSampleModel((current) => ({
      ...current,
      records: current.records.map((item) =>
        item.id === id
          ? {
              ...item,
              ...update,
              updated: new Date().toISOString(),
              history: [...item.history, `${dateLabel(new Date().toISOString())} · ${message}`],
            }
          : item,
      ),
    }));
    setNotice(message);
  }
  function action(action: IntelAction, item: IntelRecord) {
    if (action === "research") {
      router.push(
        `${model.sample ? "/preview/research" : `${businessBase}/research`}?${new URLSearchParams({ tab: "research", create: "question", origin: item.id })}`,
      );
      return;
    }
    setEditor({ action, item });
  }
  function sourceAction(action: "refresh" | "disable") {
    if (!selectedSource || !model.sample) return;
    const status =
      action === "refresh"
        ? "Current"
        : selectedSource.status === "Disabled"
          ? "Recorded"
          : "Disabled";
    setSampleModel((current) => ({
      ...current,
      sources: current.sources.map((source) =>
        source.id === selectedSource.id
          ? {
              ...source,
              status,
              updated: action === "refresh" ? new Date().toISOString() : source.updated,
            }
          : source,
      ),
    }));
    setNotice(
      action === "refresh"
        ? "Sample source refreshed. No external service was contacted."
        : status === "Disabled"
          ? "Sample source disabled."
          : "Sample source enabled. Refresh it to update its status.",
    );
  }
  function selectRecord(id: string) {
    const item = model.records.find((entry) => entry.id === id);
    if (!item) return;
    navigate(
      item.kind === "knowledge"
        ? "knowledge"
        : item.kind === "assumption"
          ? "assumptions"
          : item.kind === "evidence"
            ? "evidence"
            : item.kind === "result"
              ? "results"
              : item.kind === "gap"
                ? "gaps"
                : "graph",
      id,
    );
  }
  function submitEditor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || !model.sample) return;
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title") ?? "").trim();
    const description = String(form.get("description") ?? "").trim();
    const category = String(form.get("category") ?? "Business");
    const item = editor.item;
    if (editor.action === "add") {
      const kind = page === "gaps" ? "gap" : "assumption";
      const entry = record({
        id: crypto.randomUUID(),
        kind,
        title,
        description,
        category,
        updated: new Date().toISOString(),
        status: kind === "assumption" ? "Needs validation" : kind === "gap" ? "Open" : "Recorded",
        priority: String(form.get("priority") ?? "Needs evidence") as IntelRecord["priority"],
        rationale: kind === "gap" ? title : description,
        missing: kind === "gap" ? description : "",
        validation: description ? ["Collect direct evidence", "Review the finding"] : [],
      });
      setSampleModel((current) => ({ ...current, records: [...current.records, entry] }));
      setFilter("All");
      setQuery("");
      navigate(kind === "gap" ? "gaps" : "assumptions", entry.id);
      setNotice(
        kind === "assumption"
          ? "Assumption added. Attach evidence and validate it before promotion to knowledge."
          : "Sample gap added.",
      );
    } else if (editor.action === "source") {
      const source: IntelSource = {
        id: crypto.randomUUID(),
        name: title,
        description,
        kind: String(form.get("kind")) as IntelSource["kind"],
        status: "Recorded",
        updated: new Date().toISOString(),
        usedFor: [category],
        icon: "document",
      };
      setSampleModel((current) => ({ ...current, sources: [...current.sources, source] }));
      select(source.id);
      setNotice("Sample source added.");
    } else if (item) {
      if (editor.action === "edit")
        updateRecord(item.id, { title, description, category }, "Knowledge updated.");
      else if (editor.action === "evidence") {
        const sourceId = String(form.get("source"));
        if (
          !description ||
          !model.sources.some(
            (source) => source.id === sourceId && !["Missing", "Disabled"].includes(source.status),
          )
        )
          return;
        const evidence = record({
          id: crypto.randomUUID(),
          kind: "evidence",
          title: `Evidence for ${item.title}`,
          description,
          category: item.category,
          sourceIds: [sourceId],
          status: "Recorded observation",
          updated: new Date().toISOString(),
        });
        setSampleModel((current) => ({
          ...current,
          records: [...current.records, evidence],
          edges: [
            ...current.edges,
            { from: evidence.id, to: item.id, label: "recorded context for" },
          ],
        }));
        updateRecord(
          item.id,
          {
            sourceIds: [...new Set([...item.sourceIds, sourceId])],
            notes: [item.notes, description].filter(Boolean).join("\n"),
          },
          "Evidence attached. Confidence is unchanged until review.",
        );
      } else if (editor.action === "delete") {
        setSampleModel((current) => ({
          ...current,
          records: current.records
            .filter((entry) => entry.id !== item.id)
            .map((entry) => ({
              ...entry,
              blockedIds: entry.blockedIds.filter((id) => id !== item.id),
            })),
          edges: current.edges.filter((edge) => edge.from !== item.id && edge.to !== item.id),
        }));
        closeDetails();
        setNotice("Sample knowledge deleted.");
      } else if (editor.action === "promote") {
        if (!item.sourceIds.length || !description || form.get("validated") !== "on") return;
        updateRecord(
          item.id,
          {
            kind: "knowledge",
            status: "Validated",
            notes: [item.notes, description].filter(Boolean).join("\n"),
          },
          "Sample assumption validated and promoted with its evidence and review rationale.",
        );
        navigate("knowledge", item.id);
      } else if (["research", "experiment"].includes(editor.action)) {
        const entry = record({
          id: crypto.randomUUID(),
          kind: "experiment",
          title,
          description,
          category: item.category,
          status: "Draft",
          updated: new Date().toISOString(),
        });
        setSampleModel((current) => ({
          ...current,
          records: [...current.records, entry],
          edges: [
            ...current.edges,
            {
              from: item.id,
              to: entry.id,
              label: editor.action === "research" ? "research task" : "leads to",
            },
          ],
        }));
        setIncludeUnlinked(true);
        navigate("graph", entry.id);
        setNotice("Sample draft created. Nothing has been launched.");
      } else
        updateRecord(
          item.id,
          {
            status:
              editor.action === "outdated"
                ? "Outdated"
                : editor.action === "reject"
                  ? "Rejected"
                  : "Archived",
          },
          `${item.kind === "knowledge" ? "Knowledge" : "Assumption"} ${editor.action === "outdated" ? "marked outdated" : editor.action === "reject" ? "rejected" : "archived"}.`,
        );
    }
    setEditor(null);
  }
  const strategyBase = model.sample ? "/preview/strategy" : `${businessBase}/strategy`;
  const activeStrategyTab =
    strategyTabs.find((item) => item.toLowerCase() === params.get("tab")) ?? strategyTabs[0];
  const strategyHref = (item: string) => {
    const next = new URLSearchParams({ tab: item.toLowerCase() });
    const cycle = params.get("cycle");
    if (planning && cycle) next.set("cycle", cycle);
    return `${strategyBase}?${next}`;
  };
  const destinations = [["Create & test", "orders", `${businessBase}/execution?area=create`]];
  const navigation = (
    <>
      <div className="in-workspace-title">
        <Icon name="data" />
        <div>
          <strong>Workspace</strong>
          <span>{model.businessName}</span>
        </div>
      </div>
      <form
        ref={search}
        onSubmit={(event) => {
          event.preventDefault();
          if (planning || researching)
            router.push(`${base}?section=knowledge&q=${encodeURIComponent(query)}`);
        }}
      >
        <Search placeholder="Search workspace…" value={query} onChange={changeQuery} />
      </form>
      <h2 className="in-nav-label">Your workspace</h2>
      <button
        className="in-context-toggle"
        onClick={() => setContextOpen(!contextOpen)}
        aria-expanded={contextOpen}
      >
        <Icon name="graph" />
        <span>Context & reasoning</span>
        <Icon name="down" />
      </button>
      {contextOpen && (
        <nav className="in-subnav" aria-label="Context and reasoning">
          {intelligencePages.map((key) => (
            <Link
              key={key}
              href={href(key)}
              aria-current={!planning && !researching && page === key ? "page" : undefined}
              onClick={() => setMobileNav(false)}
            >
              {labels[key]}
              {key === "gaps" && (
                <span>
                  {
                    activeRecords.filter(
                      (item) => item.kind === "gap" && item.status !== "Resolved",
                    ).length
                  }
                </span>
              )}
            </Link>
          ))}
        </nav>
      )}
      <button
        className="in-context-toggle in-research-toggle"
        onClick={() => setResearchOpen(!researchOpen)}
        aria-expanded={researchOpen}
      >
        <Icon name="search" />
        <span>Research & opportunities</span>
        <Icon name="down" />
      </button>
      {researchOpen && (
        <nav className="in-subnav" aria-label="Research and opportunities">
          {researchTabs.map((item) => {
            const next = new URLSearchParams({ tab: item.toLowerCase() });
            if ((planning || researching) && params.get("cycle"))
              next.set("cycle", params.get("cycle")!);
            return (
              <Link
                key={item}
                href={`${model.sample ? "/preview/research" : `${businessBase}/research`}?${next}`}
                aria-current={
                  researching && (params.get("tab") || "research") === item.toLowerCase()
                    ? "page"
                    : undefined
                }
                onClick={() => setMobileNav(false)}
              >
                {item}
              </Link>
            );
          })}
        </nav>
      )}
      <button
        className="in-context-toggle in-strategy-toggle"
        onClick={() => setStrategyOpen(!strategyOpen)}
        aria-expanded={strategyOpen}
      >
        <Icon name="direction" />
        <span>Strategy & priorities</span>
        <Icon name="down" />
      </button>
      {strategyOpen && (
        <nav className="in-subnav" aria-label="Strategy and priorities">
          {strategyTabs.map((item) => (
            <Link
              key={item}
              href={strategyHref(item)}
              aria-current={planning && activeStrategyTab === item ? "page" : undefined}
              onClick={() => setMobileNav(false)}
            >
              {item}
            </Link>
          ))}
        </nav>
      )}
      <nav className="in-other-nav" aria-label="Other workspace areas">
        {destinations.map(([title, icon, url]) =>
          model.sample ? (
            <button
              key={title}
              onClick={() =>
                setEditor({
                  action: "destination",
                  title,
                  description:
                    "Open your connected workspace to use saved research and execution work.",
                })
              }
            >
              <Icon name={icon} />
              <span>{title}</span>
            </button>
          ) : (
            <Link key={title} href={url}>
              <Icon name={icon} />
              <span>{title}</span>
            </Link>
          ),
        )}
        <Link href={model.sample ? href("results") : `${businessBase}/execution?area=results`}>
          <Icon name="data" />
          <span>Results & learnings</span>
        </Link>
      </nav>
      <h2 className="in-nav-label">Agents</h2>
      <nav className="in-agents" aria-label="Agents">
        {model.agents.map((agent, index) => {
          const content = (
            <>
              <span className={`in-agent-initial in-agent-${index % 4}`}>{agent.initials}</span>
              <span>{agent.name}</span>
            </>
          );
          return model.sample ? (
            <button
              key={agent.id}
              onClick={() =>
                setEditor({ action: "agent", title: agent.name, description: agent.description })
              }
            >
              {content}
            </button>
          ) : (
            <Link key={agent.id} href={`${businessBase}/memory?agent=${agent.id}`}>
              {content}
            </Link>
          );
        })}
      </nav>
      <div className="in-sidebar-bottom">
        <span>
          <i className="in-dot" />
          {model.sample ? "Sample workspace" : "Your business context"}
        </span>
        {model.sample && (
          <small>
            {planning
              ? "Illustrative data · saved in this browser"
              : "Illustrative data · changes reset on reload"}
          </small>
        )}
      </div>
    </>
  );
  const tabOptions =
    page === "sources"
      ? ["All", "Connected", "Files", "Web", "Manual"]
      : ["knowledge", "evidence", "results"].includes(page)
        ? ["All", ...new Set(pageRecords.map((item) => item.category))]
        : page === "assumptions"
          ? ["All", "Needs validation", "Low confidence", "Supported", "Rejected"]
          : page === "gaps"
            ? ["All", "Open", "In progress", "Resolved"]
            : [
                "All",
                "Knowledge",
                "Assumption",
                "Evidence",
                "Decision",
                "Experiment",
                "Result",
                "Learning",
              ];
  const detail = selected && (
    <Inspector
      focusOnMount={Boolean(chosen && chosen !== "none")}
      title={selectedSource?.name ?? selectedItem!.title}
      kind={
        selectedItem && selectedItem.kind !== "gap"
          ? selectedItem.kind[0].toUpperCase() + selectedItem.kind.slice(1)
          : undefined
      }
      onClose={closeDetails}
    >
      {selectedSource ? (
        <SourceDetails
          source={selectedSource}
          model={model}
          onNavigate={navigate}
          onSourceAction={sourceAction}
        />
      ) : selectedItem!.kind === "gap" ? (
        <GapDetails
          item={selectedItem!}
          model={model}
          onToggle={(index) => {
            const completed = selectedItem!.completed.includes(index)
              ? selectedItem!.completed.filter((value) => value !== index)
              : [...selectedItem!.completed, index];
            updateRecord(
              selectedItem!.id,
              {
                completed,
                status:
                  completed.length === selectedItem!.validation.length
                    ? "Resolved"
                    : completed.length
                      ? "In progress"
                      : "Open",
              },
              "Resolution progress updated.",
            );
          }}
          onSelect={selectRecord}
          onAction={() => action("research", selectedItem!)}
          onGraph={() => {
            const related = relatedIds(selectedItem!.id, model.edges);
            const first = model.records.find(
              (entry) => entry.kind !== "gap" && related.has(entry.id),
            );
            navigate("graph", first?.id);
            setFocused(true);
          }}
        />
      ) : (
        <RecordDetails
          key={selectedItem!.id}
          item={selectedItem!}
          model={model}
          onAction={action}
          onSelect={selectRecord}
          onSource={(id) => navigate("sources", id)}
        />
      )}
    </Inspector>
  );
  return (
    <div className={`in-workspace in-page-${page}`}>
      <aside className="in-sidebar">{navigation}</aside>
      {mobileNav && (
        <Dialog title="Workspace navigation" onClose={() => setMobileNav(false)}>
          <div className="in-mobile-nav">{navigation}</div>
        </Dialog>
      )}
      {planning || researching ? (
        <section
          className="in-content sp-shell"
          aria-label={researching ? "Research workspace" : "Strategy workspace"}
        >
          <Button
            className="in-mobile-menu sp-mobile-menu"
            icon="menu"
            aria-label="Open workspace navigation"
            onClick={() => setMobileNav(true)}
          />
          {!researching && (
            <DecisionFlow
              current={activeStrategyTab.toLowerCase()}
              businessId={model.sample ? undefined : model.businessId}
              cycle={params.get("cycle") ?? undefined}
            />
          )}
          {researching || planning}
        </section>
      ) : (
        <section
          className={`in-content ${selected ? "in-has-selection" : ""} ${chosen && chosen !== "none" && selected ? "in-selection-explicit" : ""}`}
          aria-label={`${labels[page]} workspace`}
        >
          <DecisionFlow current={page} businessId={model.sample ? undefined : model.businessId} />
          <header className="in-page-heading">
            <div>
              <div className="in-heading-title">
                <Button
                  className="in-mobile-menu"
                  icon="menu"
                  aria-label="Open workspace navigation"
                  onClick={() => setMobileNav(true)}
                />
                <h1>{labels[page]}</h1>
              </div>
              <p>{descriptions[page]}</p>
            </div>
            <div className="in-heading-actions">
              <span className="in-business-name">
                {model.businessName}
                {model.sample && <small>Sample data</small>}
              </span>
              {!["graph", "evidence", "results"].includes(page) && (
                <Button
                  primary
                  icon="plus"
                  onClick={() => setEditor({ action: page === "sources" ? "source" : "add" })}
                >
                  {page === "sources"
                    ? "Add source"
                    : page === "knowledge"
                      ? "Add assumption"
                      : page === "assumptions"
                        ? "Add assumption"
                        : "New gap"}
                </Button>
              )}
            </div>
          </header>
          {model.unavailable && (
            <div className="in-error" role="alert">
              <Icon name="attention" />
              <span>{model.unavailable}</span>
              <Button onClick={() => window.location.reload()}>Reload workspace</Button>
            </div>
          )}
          {notice && (
            <div className="in-notice" role="status">
              <Icon name="check" />
              <span>{notice}</span>
              <Button
                icon="close"
                aria-label="Dismiss notification"
                onClick={() => setNotice("")}
              />
            </div>
          )}
          {page === "sources" && (
            <div className="in-stats">
              {[
                [
                  model.sources.filter((source) => !["Disabled", "Missing"].includes(source.status))
                    .length,
                  model.sample ? "active sources" : "recorded sources",
                ],
                [
                  model.sources.filter((source) => ["Aging", "Missing"].includes(source.status))
                    .length,
                  "need attention",
                ],
                [
                  activeRecords.filter((item) => item.kind === "knowledge").length,
                  "knowledge items",
                ],
                [activeRecords.filter((item) => item.kind === "assumption").length, "assumptions"],
                [
                  activeRecords.filter((item) => item.kind === "gap" && item.status !== "Resolved")
                    .length,
                  "open gaps",
                ],
              ].map(([value, title]) => (
                <div key={title}>
                  <strong>{value}</strong>
                  <span>{title}</span>
                </div>
              ))}
            </div>
          )}
          <div className="in-toolbar">
            <Tabs
              values={tabOptions}
              value={filter}
              onChange={changeFilter}
              label={`${labels[page]} filters`}
            />
            <div className="in-toolbar-actions">
              <Search
                placeholder={`Search ${page === "graph" ? "the graph" : page}…`}
                value={query}
                onChange={changeQuery}
              />
              {page !== "graph" && (
                <Button
                  icon="filter"
                  aria-expanded={filtersOpen}
                  onClick={() => setFiltersOpen(!filtersOpen)}
                >
                  Filter{extraFilter !== "All" ? " · 1" : ""}
                </Button>
              )}
            </div>
          </div>
          {filtersOpen && (
            <div className="in-filter-panel">
              <label>
                {page === "sources" ? "Source status" : "Confidence"}
                <select
                  value={extraFilter}
                  onChange={(event) => {
                    setExtraFilter(event.target.value);
                    setOffset(0);
                  }}
                >
                  {(page === "sources"
                    ? ["All", "Current", "Aging", "Missing", "Disabled", "Recorded"]
                    : ["All", "High", "Medium", "Low", "Not assessed", "Conflicting evidence"]
                  ).map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>
              <Button
                onClick={() => {
                  setExtraFilter("All");
                  changeFilter("All");
                  changeQuery("");
                }}
              >
                Clear filters
              </Button>
            </div>
          )}
          {sourceFilter && (
            <div className="in-filter-summary">
              From{" "}
              {model.sources.find((source) => source.id === sourceFilter)?.name ??
                "selected source"}
              <Button
                icon="close"
                aria-label="Clear source filter"
                onClick={() => navigate(page)}
              />
            </div>
          )}
          {page === "knowledge" && (
            <div className="in-knowledge-summary">
              <span>
                <strong>{pageRecords.length}</strong> knowledge items
              </span>
              <span>
                <i className="in-dot in-dot-evidence" />
                {pageRecords.filter((item) => item.confidence === "High").length} high confidence
              </span>
              <span>
                {pageRecords.filter((item) => item.confidence === "Medium").length} partial evidence
              </span>
              <span>
                {pageRecords.filter((item) => item.confidence === "Low").length} low confidence
              </span>
              {pageRecords.some((item) => item.confidence === "Not assessed") && (
                <span>
                  {pageRecords.filter((item) => item.confidence === "Not assessed").length} not
                  assessed
                </span>
              )}
            </div>
          )}
          {page === "graph" && (
            <div className="in-graph-toolbar">
              <Tabs
                values={["Full graph", "Focused"]}
                value={focused ? "Focused" : "Full graph"}
                onChange={(value) => setFocused(value === "Focused")}
                label="Graph mode"
              />
              <label className="in-inline-checkbox">
                <input
                  type="checkbox"
                  checked={includeUnlinked}
                  onChange={(event) => setIncludeUnlinked(event.target.checked)}
                />
                Include unlinked
              </label>
              <Button icon="attention" aria-pressed={weak} onClick={() => setWeak(!weak)}>
                Show weak points
              </Button>
            </div>
          )}
          <div className={`in-body ${selected ? "in-with-inspector" : ""}`}>
            <div className="in-primary-content">
              {page === "sources" && (
                <>
                  <div className="in-list-heading">
                    <h2>
                      All sources <span>{filteredSources.length}</span>
                    </h2>
                    <span>Last updated</span>
                  </div>
                  <div className="in-table-scroll">
                    <table className="in-table in-source-table">
                      <thead>
                        <tr>
                          <th>Source</th>
                          <th>Status</th>
                          <th>Updated</th>
                          <th>Used for</th>
                          <th>
                            <span className="in-sr-only">Inspect</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredSources.map((source) => (
                          <tr
                            key={source.id}
                            className={selectedId === source.id ? "is-selected" : ""}
                          >
                            <td>
                              <button
                                className="in-row-button"
                                onClick={() => select(source.id)}
                                aria-pressed={selectedId === source.id}
                              >
                                <span className="in-source-icon">
                                  <Icon name={source.icon} />
                                </span>
                                <span>
                                  {source.name}
                                  <small>{source.kind}</small>
                                </span>
                              </button>
                            </td>
                            <td>
                              <Badge
                                dot
                                tone={
                                  source.status === "Current"
                                    ? "green"
                                    : source.status === "Aging"
                                      ? "amber"
                                      : source.status === "Missing"
                                        ? "red"
                                        : "neutral"
                                }
                              >
                                {source.status}
                              </Badge>
                            </td>
                            <td>{dateLabel(source.updated)}</td>
                            <td>{source.usedFor.join(", ") || "Not recorded"}</td>
                            <td>
                              <button
                                className="in-row-arrow"
                                aria-label={`Inspect ${source.name}`}
                                onClick={() => select(source.id)}
                              >
                                <Icon name="arrow" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {!filteredSources.length && <Empty />}
                </>
              )}
              {["knowledge", "assumptions", "evidence", "results"].includes(page) && (
                <>
                  {selectedRows.length > 0 && (
                    <div className="in-selection-bar">
                      <span>{selectedRows.length} selected</span>
                      <Button onClick={() => setSelectedRows([])}>Clear selection</Button>
                      <Button
                        icon="graph"
                        onClick={() => {
                          navigate("graph", selectedRows[0]);
                          setIncludeUnlinked(true);
                          setFocused(true);
                        }}
                      >
                        Inspect relationships
                      </Button>
                    </div>
                  )}
                  <div className="in-table-scroll">
                    <table
                      className={`in-table in-record-table ${page === "assumptions" ? "in-assumptions-table" : ""}`}
                    >
                      <thead>
                        <tr>
                          <th>
                            <span className="in-sr-only">Select</span>
                          </th>
                          <th>
                            {page === "knowledge"
                              ? "Knowledge item"
                              : page === "evidence"
                                ? "Evidence"
                                : page === "results"
                                  ? "Result"
                                  : "Assumption"}
                          </th>
                          {page !== "assumptions" && <th>Category</th>}
                          <th>Confidence</th>
                          <th>Sources</th>
                          <th>Updated</th>
                          <th>
                            <span className="in-sr-only">Inspect</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleRows.map((item) => (
                          <tr key={item.id} className={selectedId === item.id ? "is-selected" : ""}>
                            <td>
                              <input
                                type="checkbox"
                                aria-label={`Select ${item.title}`}
                                checked={selectedRows.includes(item.id)}
                                onChange={() =>
                                  setSelectedRows((rows) =>
                                    rows.includes(item.id)
                                      ? rows.filter((id) => id !== item.id)
                                      : [...rows, item.id],
                                  )
                                }
                              />
                            </td>
                            <td>
                              <button
                                className="in-row-button in-record-copy"
                                onClick={() => select(item.id)}
                                aria-pressed={selectedId === item.id}
                              >
                                <strong>{item.title}</strong>
                                <small>{item.description}</small>
                                {item.status === "Outdated" && <Badge tone="amber">Outdated</Badge>}
                                {(page === "evidence" || page === "results") && (
                                  <Badge>{item.status}</Badge>
                                )}
                              </button>
                            </td>
                            {page !== "assumptions" && (
                              <td>
                                <Badge
                                  tone={
                                    item.category === "Product"
                                      ? "blue"
                                      : item.category === "Audience"
                                        ? "violet"
                                        : "neutral"
                                  }
                                >
                                  {item.category}
                                </Badge>
                              </td>
                            )}
                            <td>
                              <Badge tone={confidenceTone(item.confidence)}>
                                {item.confidence}
                              </Badge>
                            </td>
                            <td>{item.sourceIds.length}</td>
                            <td>{dateLabel(item.updated)}</td>
                            <td>
                              <button
                                className="in-row-arrow"
                                aria-label={`Inspect ${item.title}`}
                                onClick={() => select(item.id)}
                              >
                                <Icon name="chevron" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {!filtered.length && (
                    <Empty title={query || filter !== "All" ? undefined : `No ${page} yet`}>
                      {query || filter !== "All"
                        ? "Try a different search or clear your filters."
                        : "Saved business records will appear here with their source evidence."}
                    </Empty>
                  )}
                  <footer className="in-pagination">
                    <span>
                      {filtered.length
                        ? `Showing ${pageOffset + 1}–${Math.min(pageOffset + 10, filtered.length)} of ${filtered.length}`
                        : "0"}{" "}
                      {page === "assumptions" ? "assumptions" : "items"}
                    </span>
                    <div>
                      <Button
                        disabled={pageOffset === 0}
                        aria-label="Previous page"
                        onClick={() => setOffset(Math.max(0, pageOffset - 10))}
                      >
                        ←
                      </Button>
                      {Array.from({ length: totalPages }, (_, index) => (
                        <Button
                          key={index}
                          aria-label={`Page ${index + 1}`}
                          aria-current={pageOffset / 10 === index ? "page" : undefined}
                          onClick={() => setOffset(index * 10)}
                        >
                          {index + 1}
                        </Button>
                      ))}
                      <Button
                        disabled={pageOffset + 10 >= filtered.length}
                        aria-label="Next page"
                        onClick={() => setOffset(pageOffset + 10)}
                      >
                        →
                      </Button>
                    </div>
                  </footer>
                </>
              )}
              {page === "gaps" && (
                <div className="in-gaps">
                  {(["Critical blockers", "Needs evidence", "Lower priority"] as const).map(
                    (priority) => {
                      const items = filtered.filter((item) => item.priority === priority);
                      return (
                        items.length > 0 && (
                          <section
                            key={priority}
                            className={`in-gap-group in-priority-${priority.split(" ")[0].toLowerCase()}`}
                          >
                            <header>
                              <h2>
                                <i />
                                {priority}
                                <span>{items.length}</span>
                              </h2>
                              <p>
                                {priority === "Critical blockers"
                                  ? "Missing answers that affect your current decisions."
                                  : priority === "Needs evidence"
                                    ? "Important questions to investigate next."
                                    : "Useful context, with no immediate decision blocked."}
                              </p>
                            </header>
                            {items.map((item, index) => (
                              <button
                                key={item.id}
                                className={`in-gap-row ${selectedId === item.id ? "is-selected" : ""}`}
                                onClick={() => select(item.id)}
                                aria-pressed={selectedId === item.id}
                              >
                                <span className="in-gap-number">{index + 1}</span>
                                <span className="in-gap-copy">
                                  <strong>{item.title}</strong>
                                  <span>{item.description}</span>
                                  <small>
                                    {item.category} · {item.status}
                                  </small>
                                </span>
                                <span className="in-gap-blocks">
                                  <strong>{item.blockedIds.length}</strong>
                                  {item.blockedIds.length === 1 ? "decision" : "decisions"}
                                  <small>affected</small>
                                </span>
                                <Icon name="chevron" />
                              </button>
                            ))}
                          </section>
                        )
                      );
                    },
                  )}
                  {!filtered.length && (
                    <Empty title="No gaps in this view">
                      Change your filters to see other questions.
                    </Empty>
                  )}
                </div>
              )}
              {page === "graph" && (
                <>
                  <IntelligenceGraph
                    records={graphRecords}
                    edges={model.edges}
                    selected={selectedItem?.id ?? null}
                    onSelect={select}
                    focused={focused}
                    weak={weak}
                    kind={filter}
                    query={query}
                  />
                  <div className="in-graph-summary">
                    <div>
                      <h3>Graph overview</h3>
                      <strong>{graphRecords.length}</strong>
                      <span> mapped records</span>
                      <span>
                        {" "}
                        ·{" "}
                        {
                          model.edges.filter(
                            (edge) =>
                              graphRecords.some((item) => item.id === edge.from) &&
                              graphRecords.some((item) => item.id === edge.to),
                          ).length
                        }{" "}
                        relationships
                      </span>
                    </div>
                    <div>
                      <h3>
                        <Icon name="attention" />
                        Weak points
                      </h3>
                      {graphRecords
                        .filter(weakRecord)
                        .slice(0, 3)
                        .map((item) => (
                          <button
                            key={item.id}
                            onClick={() => {
                              select(item.id);
                              setWeak(true);
                            }}
                          >
                            <span>{item.title}</span>
                            <Badge tone="amber">
                              {item.conflict ? "Conflict" : "Needs evidence"}
                            </Badge>
                            <Icon name="chevron" />
                          </button>
                        ))}
                      {!graphRecords.some(weakRecord) && (
                        <p>
                          No recorded low-confidence links. Unassessed confidence is still unknown.
                        </p>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
            {page === "assumptions" && selectedItem ? (
              <div className="in-assumption-context">
                <div className="in-relationship-toolbar">
                  <Tabs
                    values={["Graph", "List"]}
                    value={relationshipView}
                    onChange={setRelationshipView}
                    label="Relationship view"
                  />
                  <span>Connected context</span>
                </div>
                {relationshipView === "Graph" ? (
                  <IntelligenceGraph
                    local
                    records={model.records}
                    edges={model.edges}
                    selected={selectedItem.id}
                    onSelect={selectRecord}
                  />
                ) : (
                  <div className="in-relationship-list">
                    {model.edges
                      .filter(
                        (edge) => edge.from === selectedItem.id || edge.to === selectedItem.id,
                      )
                      .map((edge) => {
                        const otherId = edge.from === selectedItem.id ? edge.to : edge.from;
                        const other = model.records.find((item) => item.id === otherId);
                        return (
                          other && (
                            <button
                              key={`${edge.from}-${edge.to}`}
                              className="in-related"
                              onClick={() => selectRecord(other.id)}
                            >
                              <span>{other.title}</span>
                              <Badge>{edge.label}</Badge>
                              <Icon name="chevron" />
                            </button>
                          )
                        );
                      })}
                    {!model.edges.some(
                      (edge) => edge.from === selectedItem.id || edge.to === selectedItem.id,
                    ) && (
                      <Empty title="No recorded relationships">
                        Attach evidence to give this assumption traceable context.
                      </Empty>
                    )}
                  </div>
                )}
                {detail}
              </div>
            ) : (
              detail
            )}
          </div>
        </section>
      )}
      {editor && (
        <Dialog
          title={
            editor.title ??
            (editor.action === "add"
              ? `Add ${page === "gaps" ? "gap" : "assumption"}`
              : editor.action === "source"
                ? "Add source"
                : actionTitles[editor.action as IntelAction])
          }
          onClose={() => setEditor(null)}
        >
          {editor.action === "agent" || editor.action === "destination" ? (
            <>
              <p>{editor.description}</p>
              <Link className="in-button" href="/workspace">
                Open your workspace
                <Icon name="arrow" />
              </Link>
            </>
          ) : !model.sample ? (
            <>
              <p>
                This action uses the existing review workflow so the record retains its evidence,
                history and access controls.
              </p>
              <Link
                className="in-button in-primary"
                href={editor.item?.href ?? `${businessBase}/memory?view=manage`}
              >
                Open {editor.item ? "record for review" : "knowledge management"}
                <Icon name="arrow" />
              </Link>
            </>
          ) : (
            <form onSubmit={submitEditor}>
              <p className="in-form-hint">
                Sample workspace. Changes reset when you reload the page.
              </p>
              {["add", "source", "edit", "research", "experiment"].includes(editor.action) && (
                <>
                  <label>
                    Title
                    <input
                      name="title"
                      required
                      maxLength={240}
                      defaultValue={
                        editor.action === "research"
                          ? `Research: ${editor.item?.title}`
                          : editor.action === "experiment"
                            ? `Test: ${editor.item?.title}`
                            : (editor.item?.title ?? "")
                      }
                    />
                  </label>
                  <label>
                    Description
                    <textarea
                      name="description"
                      required
                      rows={4}
                      maxLength={2400}
                      defaultValue={editor.item?.description ?? ""}
                    />
                  </label>
                  {!["research", "experiment"].includes(editor.action) && (
                    <label>
                      Category
                      <select name="category" defaultValue={editor.item?.category ?? "Business"}>
                        {[
                          "Business",
                          "Product",
                          "Audience",
                          "Market",
                          "Acquisition",
                          "Pricing",
                          "Retention",
                          "Other",
                        ].map((category) => (
                          <option key={category}>{category}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  {editor.action === "source" && (
                    <label>
                      Source type
                      <select name="kind">
                        <option>Manual</option>
                        <option>Files</option>
                        <option>Web</option>
                      </select>
                    </label>
                  )}
                  {editor.action === "add" && page === "gaps" && (
                    <label>
                      Priority
                      <select name="priority">
                        <option>Needs evidence</option>
                        <option>Critical blockers</option>
                        <option>Lower priority</option>
                      </select>
                    </label>
                  )}
                </>
              )}
              {editor.action === "evidence" && (
                <>
                  <label>
                    Source
                    <select name="source" aria-label="Source" required defaultValue="">
                      <option value="" disabled>
                        Select a source
                      </option>
                      {model.sources
                        .filter((source) => !["Missing", "Disabled"].includes(source.status))
                        .map((source) => (
                          <option key={source.id} value={source.id}>
                            {source.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    What does this evidence show?
                    <textarea name="description" required rows={4} maxLength={2400} />
                  </label>
                </>
              )}
              {editor.action === "promote" &&
                (editor.item!.sourceIds.length ? (
                  <>
                    <p>
                      Review the attached evidence before treating this assumption as knowledge.
                    </p>
                    <label>
                      Why is the evidence sufficient?
                      <textarea name="description" required rows={4} />
                    </label>
                    <label className="in-inline-checkbox">
                      <input type="checkbox" name="validated" required />I validated this assumption
                      against the evidence and reviewed its limitations.
                    </label>
                  </>
                ) : (
                  <p role="alert">
                    Attach source evidence before promoting this assumption. Open Add evidence to
                    link a source first.
                  </p>
                ))}
              {["delete", "outdated", "reject", "archive"].includes(editor.action) && (
                <p>
                  {editor.action === "delete"
                    ? "Remove this sample knowledge item and its relationships?"
                    : `Update the status of “${editor.item?.title}”? Its evidence stays attached.`}
                </p>
              )}
              <footer>
                <Button onClick={() => setEditor(null)}>Cancel</Button>
                <Button
                  type="submit"
                  primary
                  danger={editor.action === "delete"}
                  disabled={editor.action === "promote" && !editor.item?.sourceIds.length}
                >
                  {editor.action === "delete"
                    ? "Delete item"
                    : ["research", "experiment"].includes(editor.action)
                      ? "Create draft"
                      : "Save changes"}
                </Button>
              </footer>
            </form>
          )}
        </Dialog>
      )}
    </div>
  );
}
