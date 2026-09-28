"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { KnowledgeHubModel } from "@/lib/operator/knowledge-hub";
import { recordCollection, sourceCollections } from "@/lib/operator/knowledge-hub";
import { buildBriefRecords, valueText, type BriefRecord } from "@/lib/operator/brief-explorer";
import { businessSections } from "@/lib/operator/business-sections";
import { BriefRecordDetail } from "../business/brief-record-detail";
import type { BriefAction } from "../business/business-brief";
import { OperatorIcon } from "../operator-icon";
import { keepDialogFocus } from "../dialog-focus";
import { RecordInspector } from "./record-inspector";

const resourceTypes = [
  ["all", "All"],
  ["knowledge", "Business"],
  ["sources", "Sources"],
  ["lessons", "Lessons"],
  ["instructions", "Instructions"],
] as const;
export function KnowledgeHub({
  model,
  reviewAction,
  confirmFactAction,
  mode = "knowledge",
  children,
  workContext,
  workspaceArea,
}: {
  model: KnowledgeHubModel;
  reviewAction: BriefAction;
  confirmFactAction: BriefAction;
  mode?: "knowledge" | "work" | "manage" | "workflow";
  children?: ReactNode;
  workContext?: ReactNode;
  workspaceArea?: "next" | "plan" | "create" | "results";
}) {
  const { brief } = model;
  const base = `/app/businesses/${brief.business.id}`;
  const params = useSearchParams();
  const navigationKey = params.toString();
  const previousNavigation = useRef(navigationKey);
  const router = useRouter();
  const collection = params.get("collection") ?? "all";
  const businessView =
    mode === "knowledge" &&
    !params.has("agent") &&
    !params.has("q") &&
    !["all", "sources", "lessons"].includes(params.get("type") ?? "");
  const businessTab =
    params.get("tab") ??
    (collection === "review"
      ? "questions"
      : params.get("type") === "instructions"
        ? "guidance"
        : "summary");
  const type = businessView
    ? businessTab === "guidance"
      ? "instructions"
      : "knowledge"
    : (params.get("type") ?? "all");
  const search = params.get("q") ?? "";
  const [searchDraft, setSearchDraft] = useState("");
  const agentId = mode === "knowledge" ? params.get("agent") : null;
  const agent = model.agents.find((item) => item.id === agentId);
  const runId = params.get("run");
  const run = model.runs.find((item) => item.id === runId);
  const selectedId =
    mode === "knowledge"
      ? (params.get("record") ?? params.get("candidate") ?? params.get("evidence"))
      : null;
  const records = useMemo(() => buildBriefRecords(brief), [brief]);
  const sources = useMemo(() => sourceCollections(brief), [brief]);
  const searchInput = useRef<HTMLInputElement>(null);
  const mobileSearchInput = useRef<HTMLInputElement>(null);
  const drawer = useRef<HTMLDialogElement>(null);
  const menu = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLDivElement>(null);
  function update(values: Record<string, string | null>, replace = false) {
    const next = new URLSearchParams(mode === "knowledge" ? params.toString() : "");
    Object.entries(values).forEach(([key, value]) =>
      value ? next.set(key, value) : next.delete(key),
    );
    if (mode !== "knowledge") {
      router.push(`${base}/memory${next.size ? `?${next}` : ""}`);
      return;
    }
    window.history[replace ? "replaceState" : "pushState"](
      null,
      "",
      `${base}/memory${next.size ? `?${next}` : ""}`,
    );
  }
  function closeDrawer() {
    drawer.current?.close();
    menu.current?.focus();
  }
  useEffect(() => {
    if (previousNavigation.current !== navigationKey && drawer.current?.open) {
      drawer.current.close();
      menu.current?.focus();
    }
    previousNavigation.current = navigationKey;
  }, [navigationKey]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k" &&
        !document.querySelector("dialog[open]") &&
        !(event.target as HTMLElement).closest("input,textarea,select")
      ) {
        event.preventDefault();
        (window.matchMedia("(max-width: 760px)").matches
          ? mobileSearchInput
          : searchInput
        ).current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const matching = (text: string) => text.toLowerCase().includes(search.trim().toLowerCase());
  const inCollection = (record: BriefRecord) =>
    collection === "all" ||
    (collection === "review"
      ? record.needsReview || record.ready || record.conflict
      : recordCollection(record, brief) === collection);
  const collectionRecords = records.filter(inCollection);
  const knowledge = collectionRecords.filter((record) => record.kind !== "DIRECTIVE");
  const instructions = collectionRecords.filter((record) => record.kind === "DIRECTIVE");
  const relevantSources =
    collection === "all"
      ? sources
      : sources.filter((source) =>
          source.records.some((id) => collectionRecords.some((record) => record.id === id)),
        );
  const lessons = collection === "all" ? (model.lessons ?? []) : [];
  const work = collection === "all" ? (model.work ?? []) : [];
  const counts: Record<string, number | null> = {
    knowledge: brief.product ? knowledge.length : null,
    instructions: brief.product ? instructions.length : null,
    sources: brief.product ? relevantSources.length : null,
    lessons: model.lessons ? lessons.length : null,
    all:
      brief.product && model.lessons && model.work
        ? collectionRecords.length + relevantSources.length + lessons.length + work.length
        : null,
  };
  const typeHref = (id: string) => {
    const query = new URLSearchParams();
    if (mode === "knowledge" && collection !== "all") query.set("collection", collection);
    if (mode === "knowledge" && search) query.set("q", search);
    query.set("type", id);
    return `${base}/memory${query.size ? `?${query}` : ""}`;
  };
  const visibleRecords = collectionRecords.filter(
    (record) =>
      (!businessView ||
        businessTab !== "questions" ||
        record.kind === "UNKNOWN" ||
        record.kind === "HYPOTHESIS" ||
        record.conflict ||
        record.needsReview ||
        record.ready) &&
      (type === "all" ||
        (type === "instructions"
          ? record.kind === "DIRECTIVE"
          : type === "knowledge" && record.kind !== "DIRECTIVE")) &&
      matching(`${record.title} ${valueText(record.value)}`),
  );
  const visibleSources =
    type === "all" || type === "sources"
      ? relevantSources.filter((source) => matching(`${source.title} ${source.url ?? ""}`))
      : [];
  const visibleLessons =
    type === "all" || type === "lessons"
      ? lessons.filter((lesson) => matching(`${lesson.title} ${lesson.statement}`))
      : [];
  const visibleWork =
    type === "all" ? work.filter((item) => matching(`${item.title} ${item.objective}`)) : [];
  const selectedRecord = records.find((item) => item.id === selectedId);
  const selectedSource = sources.find((item) => `source:${item.id}` === selectedId);
  const selectedLesson = model.lessons?.find((item) => `lesson:${item.id}` === selectedId);
  const selectedEvidence = run?.evidence.find((item) => `run:${item.id}` === selectedId);
  const destinations = [
    { id: "next", label: "Next actions", icon: "attention", href: `${base}/execution?area=next` },
    {
      id: "business",
      label: "Context & reasoning",
      icon: "business",
      href: `${base}/memory?area=business`,
    },
    { id: "plan", label: "Strategy & priorities", icon: "direction", href: `${base}/strategy` },
    { id: "create", label: "Create & test", icon: "orders", href: `${base}/execution?area=create` },
    {
      id: "results",
      label: "Results & learnings",
      icon: "data",
      href: `${base}/execution?area=results`,
    },
  ];
  const activeArea = agentId
    ? null
    : (workspaceArea ?? (mode === "work" ? "create" : businessView ? "business" : null));
  const title = activeArea
    ? destinations.find((item) => item.id === activeArea)!.label
    : mode === "workflow"
      ? "Growth plan"
      : mode === "work"
        ? "Work"
        : mode === "manage"
          ? "Manage knowledge"
          : (agent?.name ??
            (collection === "all"
              ? resourceTypes.find(([id]) => id === type)?.[1] === "All"
                ? "Search workspace"
                : (resourceTypes.find(([id]) => id === type)?.[1] ?? "All resources")
              : collection === "review"
                ? "Needs attention"
                : (businessSections.find((item) => item.id === collection)?.label ??
                  "Research & candidates")));
  const select = (id: string) => update({ record: id, candidate: null, evidence: null });
  const close = () => {
    update({ record: null, candidate: null, evidence: null });
    requestAnimationFrame(() => {
      const row = [
        ...root.current!.querySelectorAll<HTMLButtonElement>("[data-knowledge-record]"),
      ].find((item) => item.dataset.knowledgeRecord === selectedId);
      (
        row ??
        (window.matchMedia("(max-width: 760px)").matches
          ? mobileSearchInput.current
          : searchInput.current)
      )?.focus();
    });
  };
  const searchField = (mobile = false) => (
    <div className="kh-search">
      <OperatorIcon name="search" />
      <input
        ref={mobile ? mobileSearchInput : searchInput}
        type="search"
        aria-label="Search workspace resources"
        placeholder="Search workspace…"
        enterKeyHint="search"
        value={mode === "knowledge" ? search : searchDraft}
        onKeyDown={(event) => {
          if (event.key === "Enter" && mode !== "knowledge") {
            update({ q: searchDraft || null });
          }
        }}
        onChange={(event) => {
          if (mode !== "knowledge") {
            setSearchDraft(event.target.value);
            return;
          }
          update(
            {
              q: event.target.value || null,
              agent: null,
              run: null,
              record: null,
              candidate: null,
              evidence: null,
              area: null,
              tab: null,
              collection: null,
              type: "all",
            },
            true,
          );
        }}
      />
    </div>
  );
  const navigation = (withSearch = false) => (
    <>
      <div className="kh-library">
        <OperatorIcon name="data" />
        <div>
          <strong>Workspace</strong>
          <span>{brief.business.name}</span>
        </div>
      </div>
      {withSearch && <div className="kh-sidebar-search">{searchField()}</div>}
      <div className="kh-nav-section">
        <h2>Your workspace</h2>
        <nav aria-label="Workspace areas">
          {destinations.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              aria-current={activeArea === item.id ? "page" : undefined}
            >
              <OperatorIcon name={item.icon} />
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
      </div>
      <div className="kh-nav-section">
        <h2>Agents</h2>
        <nav aria-label="Agents">
          {model.agents.map((item, i) => (
            <Link
              key={item.id}
              href={`${base}/memory?agent=${item.id}`}
              aria-current={agentId === item.id ? "page" : undefined}
            >
              <span className={`kh-agent-initial kh-agent-${i % 4}`}>{item.initials}</span>
              <span>{item.name}</span>
              {item.runtime && <small>{model.runs.length}</small>}
            </Link>
          ))}
        </nav>
      </div>
      <Link className="kh-manage" href={`${base}/memory?view=manage`}>
        <OperatorIcon name="sliders" />
        Manage knowledge
      </Link>
    </>
  );
  const recordRows = (items: BriefRecord[]) =>
    items.map((record) => (
      <button
        className="kh-record"
        type="button"
        key={record.id}
        data-knowledge-record={record.id}
        onClick={() => select(record.id)}
        aria-pressed={selectedId === record.id}
      >
        <OperatorIcon name={record.kind === "DIRECTIVE" ? "check" : "business"} />
        <span className="kh-record-copy">
          <strong>{record.title}</strong>
          <span>
            {valueText(record.value) ||
              record.nextEvidence ||
              "Open to inspect the question and its context."}
          </span>
        </span>
        <span className={`kh-state ${record.kind === "FACT" ? "kh-state-confirmed" : ""}`}>
          {record.conflict ? "Conflicting evidence" : record.state}
        </span>
        <OperatorIcon name="arrow" />
      </button>
    ));
  return (
    <div className={`kh-shell kh-unified ${selectedId ? "kh-has-inspector" : ""}`} ref={root}>
      <aside className="kh-sidebar">{navigation(true)}</aside>
      <dialog
        ref={drawer}
        className="kh-drawer"
        aria-label="Workspace navigation"
        onKeyDown={keepDialogFocus}
        onCancel={() => menu.current?.focus()}
      >
        <button
          className="kh-drawer-close"
          onClick={closeDrawer}
          aria-label="Close workspace navigation"
        >
          <OperatorIcon name="close" />
        </button>
        {navigation()}
      </dialog>
      <section className="kh-main" aria-label="Workspace content">
        <header className="kh-header">
          <button
            className="kh-mobile-menu"
            ref={menu}
            onClick={() => drawer.current?.showModal()}
            aria-label="Open workspace navigation"
          >
            <OperatorIcon name="menu" />
          </button>
          <h1>{title}</h1>
          <span className="kh-business-label">{brief.business.name}</span>
        </header>
        {mode === "knowledge" &&
          !agentId &&
          (businessView ? (
            <nav className="kh-tabs" aria-label="Business and offer views">
              {[
                ["summary", "Summary"],
                ["questions", "Open questions"],
                ["guidance", "Guidance"],
              ].map(([id, label]) => (
                <Link
                  key={id}
                  href={`${base}/memory?area=business&tab=${id}`}
                  aria-current={businessTab === id ? "page" : undefined}
                >
                  {label}
                </Link>
              ))}
            </nav>
          ) : (
            <nav className="kh-tabs" aria-label="Workspace views">
              {resourceTypes.map(([id, label]) => (
                <Link
                  key={id}
                  href={typeHref(id)}
                  aria-current={mode === "knowledge" && type === id ? "page" : undefined}
                >
                  {label}
                  <span>{counts[id] ?? "—"}</span>
                </Link>
              ))}
            </nav>
          ))}
        <div className="kh-toolbar kh-mobile-tools">{searchField(true)}</div>
        {mode !== "knowledge" ? (
          <div className="kh-work-content">
            {params.has("record") && !params.has("run") ? (
              <>
                {children}
                {workContext}
              </>
            ) : (
              <>
                {workContext}
                {children}
              </>
            )}
          </div>
        ) : agentId ? (
          <div className="kh-agent-content">
            {!agent ? (
              <div className="kh-empty">
                <h2>Agent unavailable</h2>
                <p>This link does not identify a role in this workspace.</p>
              </div>
            ) : (
              <>
                <div className="kh-agent-heading">
                  <span className="kh-agent-initial kh-agent-large">{agent.initials}</span>
                  <div>
                    <h2>{agent.name}</h2>
                    <p>{agent.description}</p>
                    <span className="kh-state">
                      {agent.runtime ? "Connected to work" : "Defined role"}
                    </span>
                  </div>
                </div>
                <details className="kh-instructions">
                  <summary>Role instructions</summary>
                  {agent.instructions ? (
                    <pre>{agent.instructions}</pre>
                  ) : (
                    <p role="alert">Instructions could not load. Refresh to try again.</p>
                  )}
                </details>
                <div className="kh-agent-section">
                  <h3>Shared business knowledge</h3>
                  <p>
                    Business facts, sources and reviewed lessons are available through governed
                    retrieval. Each run records the evidence supplied to it.
                  </p>
                  <Link href={`${base}/memory`}>
                    Browse shared knowledge <OperatorIcon name="arrow" />
                  </Link>
                </div>
                {agent.runtime ? (
                  <div className="kh-agent-section">
                    <div className="kh-section-heading">
                      <h3>Recorded runs</h3>
                      <Link
                        href={`${base}/execution${run ? `?run=${run.id}` : ""}#marketing-decision`}
                      >
                        Open work
                      </Link>
                    </div>
                    <p className="kh-muted">{model.runMessage}</p>
                    {model.runs.length > 0 ? (
                      <label className="kh-run-select">
                        Inspect a run
                        <select
                          aria-label="Inspect a run"
                          value={runId ?? ""}
                          onChange={(event) =>
                            update({ run: event.target.value || null, record: null })
                          }
                        >
                          <option value="">Select a recorded run</option>
                          {model.runs.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.question} · {item.status.replaceAll("_", " ")}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : (
                      <p>No recorded runs are available to display.</p>
                    )}
                    {runId && !run && (
                      <p role="alert">
                        This run is unavailable in the accessible recent history. No other run has
                        been substituted.
                      </p>
                    )}
                    {run && (
                      <>
                        <div className="kh-run-meta">
                          <strong>{run.question}</strong>
                          <span>
                            {run.status.replaceAll("_", " ")} ·{" "}
                            {new Date(run.createdAt).toLocaleString("en-GB", { timeZone: "UTC" })}{" "}
                            UTC
                          </span>
                        </div>
                        <h4>Evidence supplied to this run</h4>
                        <p className="kh-muted">
                          “Cited” means the saved recommendation explicitly references this
                          evidence.
                        </p>
                        {run.evidence.length ? (
                          run.evidence.map((item) => (
                            <button
                              className="kh-record"
                              key={item.id}
                              data-knowledge-record={`run:${item.id}`}
                              onClick={() => select(`run:${item.id}`)}
                            >
                              <OperatorIcon name="business" />
                              <span className="kh-record-copy">
                                <strong>{item.content}</strong>
                                <span>{item.kind}</span>
                              </span>
                              <span className="kh-state">
                                {item.cited ? "Cited" : "Supplied context"}
                              </span>
                            </button>
                          ))
                        ) : (
                          <p>No evidence snapshot was stored for this run.</p>
                        )}
                      </>
                    )}
                  </div>
                ) : (
                  <div className="kh-agent-section">
                    <h3>Work connection</h3>
                    <p>
                      This role has saved instructions. Independent run history and agent-specific
                      knowledge assignments are not connected in this interface.
                    </p>
                    <Link href={`${base}/execution`}>
                      View business work <OperatorIcon name="arrow" />
                    </Link>
                  </div>
                )}
              </>
            )}
          </div>
        ) : (
          <>
            <div className="kh-content">
              {businessView && (
                <div className="kh-area-intro">
                  <p>
                    {businessTab === "questions"
                      ? "Close the gaps before relying on them. Missing information and assumptions are not failures."
                      : businessTab === "guidance"
                        ? "Your recorded objectives, boundaries and instructions for this business."
                        : "Who pays for what, and what do we know? Keep the facts separate from what still needs checking."}
                  </p>
                  <Link href={`${base}/memory?view=manage`}>
                    {businessTab === "guidance"
                      ? "Open knowledge tools"
                      : "Add or update information"}
                  </Link>
                </div>
              )}
              <div className="kh-column-head">
                <span>Name</span>
                <span>Status</span>
              </div>
              {!brief.product && (
                <div className="kh-empty" role="alert">
                  <h2>Knowledge could not load</h2>
                  <p>{brief.unavailableReason}</p>
                  <button onClick={() => router.refresh()}>Retry loading</button>
                </div>
              )}
              {businessSections.map((section) => {
                const items = visibleRecords.filter(
                  (record) => recordCollection(record, brief) === section.id,
                );
                return items.length ? (
                  <details className="kh-group" key={section.id} open>
                    <summary>
                      <span>{section.id === "summary" ? "Business context" : section.label}</span>
                      <small>{items.length}</small>
                    </summary>
                    {recordRows(items)}
                  </details>
                ) : null;
              })}
              {visibleRecords.some((item) => item.kind === "EXTRACTION_CANDIDATE") && (
                <details className="kh-group" open>
                  <summary>
                    <span>Research & candidates</span>
                    <small>
                      {visibleRecords.filter((item) => item.kind === "EXTRACTION_CANDIDATE").length}
                    </small>
                  </summary>
                  {recordRows(
                    visibleRecords.filter((item) => item.kind === "EXTRACTION_CANDIDATE"),
                  )}
                </details>
              )}
              {visibleSources.length > 0 && (
                <details className="kh-group" open>
                  <summary>
                    <span>Sources</span>
                    <small>{visibleSources.length}</small>
                  </summary>
                  {visibleSources.map((source) => (
                    <button
                      className="kh-record"
                      key={source.id}
                      data-knowledge-record={`source:${source.id}`}
                      onClick={() => select(`source:${source.id}`)}
                    >
                      <OperatorIcon name="data" />
                      <span className="kh-record-copy">
                        <strong>{source.title}</strong>
                        <span>{source.url || "Recorded source"}</span>
                      </span>
                      <span className="kh-state">{source.records.length} linked records</span>
                      <OperatorIcon name="arrow" />
                    </button>
                  ))}
                </details>
              )}
              {visibleLessons.length > 0 && (
                <details className="kh-group" open>
                  <summary>
                    <span>Lessons</span>
                    <small>{visibleLessons.length}</small>
                  </summary>
                  {visibleLessons.map((lesson) => (
                    <button
                      className="kh-record"
                      key={lesson.id}
                      data-knowledge-record={`lesson:${lesson.id}`}
                      onClick={() => select(`lesson:${lesson.id}`)}
                    >
                      <OperatorIcon name="check" />
                      <span className="kh-record-copy">
                        <strong>{lesson.title}</strong>
                        <span>{lesson.statement}</span>
                      </span>
                      <span className="kh-state">
                        {lesson.state.replaceAll("_", " ").toLowerCase()}
                      </span>
                    </button>
                  ))}
                </details>
              )}
              {visibleWork.length > 0 && (
                <details className="kh-group" open>
                  <summary>
                    <span>Work</span>
                    <small>{visibleWork.length}</small>
                  </summary>
                  {visibleWork.map((item) => (
                    <Link
                      className="kh-record"
                      key={item.id}
                      href={`${base}/execution?view=queue&lane=${item.lane}&record=${item.id}&section=brief`}
                    >
                      <OperatorIcon name="orders" />
                      <span className="kh-record-copy">
                        <strong>{item.title}</strong>
                        <span>{item.objective}</span>
                      </span>
                      <span className="kh-state">{item.state.replaceAll("_", " ")}</span>
                      <OperatorIcon name="arrow" />
                    </Link>
                  ))}
                </details>
              )}
              {model.work == null && type === "all" && collection === "all" && (
                <p className="kh-inline-notice" role="alert">
                  Work could not load. <button onClick={() => router.refresh()}>Retry</button>
                </p>
              )}
              {model.lessons === null && (type === "all" || type === "lessons") && (
                <p className="kh-inline-notice" role="alert">
                  Lessons could not load. <button onClick={() => router.refresh()}>Retry</button>
                </p>
              )}
              {brief.product &&
                !visibleRecords.length &&
                !visibleSources.length &&
                !visibleLessons.length &&
                !visibleWork.length && (
                  <div className="kh-empty">
                    <OperatorIcon name="search" />
                    <h2>
                      {search
                        ? "No matching knowledge"
                        : businessView && businessTab === "questions"
                          ? "No open questions in these records"
                          : "Nothing recorded here yet"}
                    </h2>
                    <p>
                      {search
                        ? "Try a different word or clear your search."
                        : businessView && businessTab === "questions"
                          ? "This describes the loaded records, not a complete assessment of your business."
                          : "Add what you know. You can save an assumption without treating it as a confirmed fact."}
                    </p>
                    {search ? (
                      <button onClick={() => update({ q: null })}>Clear search</button>
                    ) : (
                      <Link href={`${base}/memory?view=manage`}>Manage knowledge</Link>
                    )}
                  </div>
                )}
            </div>
            <footer className="kh-footer">
              <span>
                {brief.product
                  ? `${visibleRecords.length + visibleSources.length + visibleLessons.length + visibleWork.length} resources shown`
                  : "Knowledge unavailable"}
              </span>
              <span>
                {brief.role === "viewer" ? "Read-only access" : "Select a resource to inspect it"}
              </span>
            </footer>
          </>
        )}
      </section>
      {selectedId && (
        <RecordInspector title="Selected knowledge" onClose={close}>
          {selectedEvidence ? (
            <div className="ex-detail-body">
              <span className="kh-state">
                {selectedEvidence.cited ? "Cited in recommendation" : "Supplied context"}
              </span>
              <h2>Run evidence</h2>
              <p>{selectedEvidence.content}</p>
              <h3>Source</h3>
              <p>{selectedEvidence.source || "No locator recorded"}</p>
              {selectedEvidence.limitations.map((item, i) => (
                <p key={i}>{item}</p>
              ))}
            </div>
          ) : selectedRecord ? (
            <>
              <BriefRecordDetail
                record={selectedRecord}
                model={brief}
                base={base}
                reviewAction={reviewAction}
                confirmFactAction={confirmFactAction}
              />
              {brief.role !== "viewer" &&
                !brief.business.archived_at &&
                selectedRecord.kind !== "DIRECTIVE" && (
                  <div className="ex-detail-body">
                    <Link
                      href={`${base}/memory?view=manage&draftLabel=${encodeURIComponent(selectedRecord.title)}#business-hypothesis`}
                    >
                      Add an assumption to investigate
                    </Link>
                    <p className="kh-muted">
                      Save your proposed answer with a verification plan. It stays unconfirmed until
                      supported and reviewed.
                    </p>
                  </div>
                )}
            </>
          ) : selectedSource ? (
            <div className="ex-detail-body">
              <h2>{selectedSource.title}</h2>
              {selectedSource.url && /^https?:\/\//.test(selectedSource.url) && (
                <a href={selectedSource.url} target="_blank" rel="noreferrer">
                  Open original source
                </a>
              )}
              <h3>Linked knowledge</h3>
              {records
                .filter((item) => selectedSource.records.includes(item.id))
                .map((item) => (
                  <button className="kh-related" key={item.id} onClick={() => select(item.id)}>
                    {item.title}
                    <OperatorIcon name="arrow" />
                  </button>
                ))}
            </div>
          ) : selectedLesson ? (
            <div className="ex-detail-body">
              <span className="kh-state">{selectedLesson.state.replaceAll("_", " ")}</span>
              <h2>{selectedLesson.title}</h2>
              <p>{selectedLesson.statement}</p>
              <p>Review: {selectedLesson.review.replaceAll("_", " ").toLowerCase()}</p>
              <Link href={`${base}/memory?view=manage`}>Manage this lesson</Link>
            </div>
          ) : (
            <div className="ex-detail-body">
              <h2>Resource unavailable</h2>
              <p>
                This resource could not be found in your accessible knowledge. No other record has
                been substituted.
              </p>
              <button onClick={() => router.refresh()}>Retry loading</button>
            </div>
          )}
        </RecordInspector>
      )}
    </div>
  );
}
