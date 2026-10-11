"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Dialog, Tooltip } from "radix-ui";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Download,
  FileText,
  Flag,
  FolderOpen,
  Grid2X2,
  History,
  Layers,
  Menu,
  PanelLeft,
  Pin,
  Search,
  Settings,
  Undo2,
  Redo2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { preflight, STORAGE_KEY, type Investigation } from "@/lib/research-studio/model";
import { StudioProvider, downloadJson, useStudio } from "./context";
import { type ResearchTarget } from "@/lib/research-studio/activity";
import {
  OVERVIEW_PATH,
  overviewSectionHref,
  researchTargetHref,
  type OverviewSection,
} from "@/lib/research-studio/navigation";
import { ResearchActivity } from "./activity-workspace";
import { Button } from "./primitives";
import {
  preflightResearchState,
  preflightResearchTarget,
  type ResearchStatusState,
} from "@/lib/research-studio/status";
import { ResearchStatus } from "./research-status";
import { ResearchAttentionAction } from "./research-attention-action";
import { ProtocolInspector } from "./protocol";
import { ResearchOutline } from "./outline";
import { BranchEditor } from "./branch-editor";
import { ResearchCopilot } from "./copilot";
import { Coverage } from "./coverage";
import { SourceWorkspace } from "./sources";
import { ResearchObjectLink } from "../research-object-link";
import "./studio.css";
import "./research-components.css";
import "./director.css";
import "./workspace-heading.css";
import "./brief-workspace.css";
import "./overview-research.css";
import "@/app/research-visual-system.css";
const OverviewResearch = dynamic(() => import("./overview-research"), {
  loading: () => (
    <main id="research-main" className="st-research-main" tabIndex={-1}>
      <p className="st-empty" role="status">
        Opening research findings…
      </p>
    </main>
  ),
});
const BriefEditor = dynamic(() => import("./brief-editor"), {
  ssr: false,
  loading: () => <p className="st-empty">Loading the research editor…</p>,
});
const PlanMap = dynamic(() => import("./plan-map"), {
  ssr: false,
  loading: () => <p className="st-empty">Loading the dependency map…</p>,
});
const links = [
  { label: "Overview", href: OVERVIEW_PATH, icon: Grid2X2, section: "overview" as const },
  {
    label: "Market",
    href: overviewSectionHref("market"),
    icon: Layers,
    section: "market" as const,
  },
  {
    label: "Customers",
    href: overviewSectionHref("customers"),
    icon: Users,
    section: "customers" as const,
  },
  {
    label: "Competitors",
    href: overviewSectionHref("competitors"),
    icon: Flag,
    section: "competitors" as const,
  },
];
function navigateSection(event: MouseEvent<HTMLAnchorElement>, href: string) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    return false;
  event.preventDefault();
  window.history.pushState(null, "", href);
  return true;
}
function Sidebar({
  onSearch,
  onImport,
  onExport,
}: {
  onSearch: () => void;
  onImport: () => void;
  onExport: () => void;
}) {
  const { workspace, store } = useStudio(),
    [mobile, setMobile] = useState(false);
  const params = useSearchParams();
  const activeSection = ["market", "customers", "competitors"].includes(params.get("tab") || "")
    ? params.get("tab")
    : "overview";
  const mobileMenu = useRef<HTMLButtonElement>(null);
  const content = (
    <>
      <Link className="st-brand" href={OVERVIEW_PATH} aria-label="Second Brain research home">
        <span className="st-brand-mark">
          <BookOpen size={19} />
        </span>
        <strong>Second Brain</strong>
      </Link>
      <div className="st-nav-label">Research</div>
      <nav aria-label="Research navigation">
        {links.map(({ label, href, icon: Icon, section }) => (
          <Tooltip.Root key={label}>
            <Tooltip.Trigger asChild>
              <Link
                className={`st-nav-link ${section === activeSection ? "active" : ""}`}
                href={section ? overviewSectionHref(section, params) : href}
                prefetch={section ? false : undefined}
                aria-current={section === activeSection ? "page" : undefined}
                onClick={(event) => {
                  if (section && navigateSection(event, overviewSectionHref(section, params)))
                    setMobile(false);
                }}
              >
                <Icon size={17} />
                <span>{label}</span>
              </Link>
            </Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content side="right" className="st-tooltip" sideOffset={8}>
                {label}
              </Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        ))}
      </nav>
      <div className="st-nav-divider" />
      <Link className="st-nav-link" href="/preview/intelligence">
        <FolderOpen size={17} />
        <span>Knowledge library</span>
      </Link>
      <Link className="st-nav-link" href="/preview/research?legacy=1">
        <History size={17} />
        <span>Research engine</span>
      </Link>
      <div className="st-nav-bottom">
        <button
          className="st-nav-link"
          aria-label="Search research workspace"
          title="Search research workspace"
          onClick={onSearch}
        >
          <Search size={17} />
          <span>Search workspace</span>
        </button>
        <button
          className="st-nav-link"
          aria-label="Import legacy research data"
          title="Import research data"
          onClick={onImport}
        >
          <Upload size={17} />
          <span>Import research data</span>
        </button>
        <button
          className="st-nav-link"
          aria-label="Export research workspace"
          title="Export research workspace"
          onClick={onExport}
        >
          <Download size={17} />
          <span>Export workspace</span>
        </button>
        <Link className="st-nav-link" href="/workspace/settings">
          <Settings size={17} />
          <span>Settings</span>
        </Link>
        <button
          className="st-nav-link"
          aria-label={workspace.preferences.pinned ? "Unpin sidebar" : "Pin sidebar"}
          aria-pressed={workspace.preferences.pinned}
          onClick={() => store.preferences({ pinned: !workspace.preferences.pinned })}
        >
          <Pin size={16} />
          <span>{workspace.preferences.pinned ? "Unpin sidebar" : "Pin sidebar"}</span>
        </button>
      </div>
    </>
  );
  return (
    <Tooltip.Provider delayDuration={250}>
      <aside className={`st-sidebar ${workspace.preferences.pinned ? "pinned" : ""}`}>
        {content}
      </aside>
      <button
        className="st-mobile-menu"
        ref={mobileMenu}
        aria-label="Open research navigation"
        onClick={() => setMobile(true)}
      >
        <Menu size={18} />
      </button>
      <Dialog.Root open={mobile} onOpenChange={setMobile}>
        <Dialog.Portal>
          <Dialog.Overlay className="st-modal-overlay" />
          <Dialog.Content
            className="st-mobile-drawer"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              mobileMenu.current?.focus();
            }}
          >
            <Dialog.Title className="st-sr-only">Research navigation</Dialog.Title>
            <Dialog.Description className="st-sr-only">
              Choose a research workspace.
            </Dialog.Description>
            <Dialog.Close className="st-drawer-close" aria-label="Close navigation">
              <X size={17} />
            </Dialog.Close>
            {content}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </Tooltip.Provider>
  );
}
function PreflightSheet({
  open,
  setOpen,
  onOpenTarget,
}: {
  open: boolean;
  setOpen: (value: boolean) => void;
  onOpenTarget: (target: ResearchTarget) => void;
}) {
  const { item, store, error } = useStudio();
  if (!item) return null;
  const checks = preflight(item).map((check) => ({
    ...check,
    state: preflightResearchState(item, check.title, check.status),
  }));
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="st-modal-overlay" />
        <Dialog.Content className="st-preflight-sheet">
          <header>
            <div>
              <Dialog.Title>Review investigation</Dialog.Title>
              <Dialog.Description>
                Check scope, evidence requirements, and execution readiness.
              </Dialog.Description>
            </div>
            <Dialog.Close aria-label="Close preflight">
              <X size={18} />
            </Dialog.Close>
          </header>
          <div className="st-preflight-body">
            <h3>{item.brief.title}</h3>
            <div className="st-readiness" aria-label="Investigation readiness">
              {(["Configured", "Needs input", "Blocked"] as ResearchStatusState[]).map((s) => (
                <div key={s}>
                  <ResearchStatus state={s} variant="emphasized" compact />
                  <strong>
                    {
                      checks.filter(
                        (c) => c.state === s || (s === "Blocked" && c.state === "Unavailable"),
                      ).length
                    }
                  </strong>
                </div>
              ))}
            </div>
            <div className="st-preflight-checks">
              {checks.map((c) => {
                const target = preflightResearchTarget(item, c.title);
                return target ? (
                  <ResearchAttentionAction
                    key={c.title}
                    summary={c.title}
                    description={c.detail}
                    state={c.state}
                    variant="row"
                    action={
                      c.title === "Scope & resources"
                        ? "Open Scope"
                        : c.title === "Validation configured"
                          ? "Open Validation"
                          : c.title === "Source access"
                            ? "Review access"
                            : `Review ${c.view}`
                    }
                    onClick={() => {
                      setOpen(false);
                      onOpenTarget(target);
                    }}
                  />
                ) : (
                  <div key={c.title} className="st-preflight-unavailable">
                    <ResearchStatus
                      state="Unavailable"
                      label={`${c.title} unavailable`}
                      variant="emphasized"
                      marker
                    />
                    <p>{c.detail}</p>
                  </div>
                );
              })}
            </div>
            <dl>
              <dt>Methodology</dt>
              <dd>{item.protocol.approach}</dd>
              <dt>Prerequisite relationships</dt>
              <dd>{item.plan.branches.reduce((n, b) => n + b.prerequisites.length, 0)}</dd>
              <dt>Expected outputs</dt>
              <dd>{item.protocol.outputs.join(", ")}</dd>
              <dt>Requested time / cost</dt>
              <dd>
                {item.protocol.timeLimit || "Not specified"} /{" "}
                {item.protocol.costLimit || "Not specified"}
              </dd>
              <dt>Unresolved questions</dt>
              <dd>{item.plan.branches.filter((b) => !b.question.trim()).length}</dd>
            </dl>
          </div>
          <footer>
            <p>
              Studio plans can be saved locally. The existing research engine cannot execute this
              edited plan yet.
            </p>
            <Button
              primary
              onClick={() => {
                if (store.savePlan(item.id)) setOpen(false);
              }}
            >
              Save research plan
            </Button>
            {error && <p role="alert">{error}</p>}
            <Button disabled>Launch investigation</Button>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
function ResearchPlanWorkspace({
  item,
  view,
  setView,
  inspectSource,
}: {
  item: Investigation;
  view: string;
  setView: (view: string) => void;
  inspectSource: (id: string) => void;
}) {
  const { workspace, store } = useStudio();
  const params = useSearchParams();
  const [preview, setPreview] = useState<string | null>(params.get("review")),
    [requirement, setRequirement] = useState<{ branchId: string; id: string } | null>(null),
    [mobilePane, setMobilePane] = useState("Editor");
  const linkedBranch = params.get("branch");
  const selectedId = item.plan.branches.some((b) => b.id === linkedBranch)
    ? linkedBranch!
    : item.plan.branches.some((b) => b.id === workspace.preferences.selectedId)
      ? workspace.preferences.selectedId
      : item.plan.branches[0]?.id || "";
  const select = useCallback(
    (id: string) => {
      store.preferences({ selectedId: id });
      const next = new URLSearchParams(window.location.search);
      next.set("branch", id);
      window.history.replaceState(null, "", `${OVERVIEW_PATH}?${next}`);
    },
    [store],
  );
  const branch = item.plan.branches.find((b) => b.id === selectedId),
    proposal = item.proposals.find(
      (p) => p.id === preview && p.status === "Pending" && p.baseRevision === item.revision,
    );
  const center =
    view === "Map" ? (
      <PlanMap
        item={item}
        branches={item.plan.branches}
        selectedId={selectedId}
        select={select}
        connect={(branchId, prerequisiteId) =>
          store.change(item.id, "Add dependency", (next) => {
            const b = next.plan.branches.find((b) => b.id === branchId)!;
            b.prerequisites = [...new Set([...b.prerequisites, prerequisiteId])];
          })
        }
        removeDependency={(branchId, prerequisiteId) =>
          store.change(item.id, "Remove dependency", (next) => {
            const b = next.plan.branches.find((b) => b.id === branchId)!;
            b.prerequisites = b.prerequisites.filter((id) => id !== prerequisiteId);
          })
        }
      />
    ) : view === "Coverage" ? (
      <Coverage
        item={item}
        select={(id, target) => {
          select(id);
          setRequirement(target ? { branchId: id, id: target } : null);
          setView("Outline");
        }}
      />
    ) : branch ? (
      <BranchEditor
        key={branch.id}
        branch={branch}
        initialRequirement={
          requirement?.branchId === branch.id
            ? requirement.id
            : params.get("requirement") || undefined
        }
        preview={proposal?.branchId === branch.id ? proposal : undefined}
        inspectSource={inspectSource}
      />
    ) : (
      <div className="st-empty">
        <PanelLeft size={24} />
        <h2>Design the research outline</h2>
        <p>Generate a starting outline in Brief, or add a branch using the navigator.</p>
      </div>
    );
  const scrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (scrollTimer.current) clearTimeout(scrollTimer.current);
    },
    [],
  );
  const scrollKey = `${item.id}:${view === "Map" ? "canvas" : selectedId}:${view}`;
  const restoreScroll = useCallback(
    (node: HTMLDivElement | null) => {
      if (node) node.scrollTop = store.getSnapshot().workspace.preferences.scroll[scrollKey] || 0;
    },
    [scrollKey, store],
  );
  return (
    <div className="st-plan">
      <div className="st-mobile-plan-tabs" aria-label="Research workspace panes">
        {["Outline", "Editor", "Copilot"].map((p) => (
          <button key={p} aria-pressed={mobilePane === p} onClick={() => setMobilePane(p)}>
            {p}
          </button>
        ))}
      </div>
      <ResizablePanelGroup
        className={`st-plan-panes mobile-${mobilePane.toLowerCase()}`}
        orientation="horizontal"
        defaultLayout={
          Object.keys(workspace.preferences.panes).length ? workspace.preferences.panes : undefined
        }
        onLayoutChanged={(layout, meta) => {
          if (meta.isUserInteraction) store.preferences({ panes: layout });
        }}
      >
        <ResizablePanel
          id="outline"
          defaultSize={256}
          minSize={230}
          maxSize={330}
          className="st-outline-pane"
        >
          <ResearchOutline
            selectedId={selectedId}
            select={(id) => {
              select(id);
              setMobilePane("Editor");
            }}
          />
        </ResizablePanel>
        <ResizableHandle aria-label="Resize research outline" />
        <ResizablePanel id="editor" minSize={300} className="st-center-pane">
          <div className="st-canvas-toolbar">
            <div className="st-segment" aria-label="Research plan views">
              {["Outline", "Map", "Coverage"].map((v) => (
                <button key={v} aria-pressed={v === view} onClick={() => setView(v)}>
                  {v}
                </button>
              ))}
            </div>
            <span>
              {view === "Outline"
                ? "Branch editor"
                : view === "Map"
                  ? "Dependencies"
                  : "Source coverage"}
            </span>
          </div>
          <div
            className={`st-center-scroll ${view === "Map" ? "is-map" : ""}`}
            key={scrollKey}
            ref={restoreScroll}
            onScroll={(e) => {
              const position = e.currentTarget.scrollTop;
              if (scrollTimer.current) clearTimeout(scrollTimer.current);
              scrollTimer.current = setTimeout(() => {
                try {
                  const current = store.getSnapshot().workspace;
                  store.preferences({
                    scroll: { ...current.preferences.scroll, [scrollKey]: position },
                  });
                } catch {
                  /* The existing recovery notice explains paused saving. */
                }
              }, 300);
            }}
          >
            {center}
          </div>
        </ResizablePanel>
        <ResizableHandle aria-label="Resize Research Copilot" />
        <ResizablePanel
          id="copilot"
          defaultSize={380}
          minSize={340}
          maxSize={500}
          className="st-copilot-pane"
        >
          <ResearchCopilot
            initialProposalId={params.get("review") || undefined}
            inspectSource={inspectSource}
            selectedId={selectedId}
            preview={preview}
            onPreview={(id) => {
              setPreview(id);
              const p = item.proposals.find((p) => p.id === id);
              if (p) {
                select(p.branchId);
                setView("Outline");
                setMobilePane("Editor");
              }
            }}
          />
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}
function StudioContent() {
  const { item, workspace, store, loaded, saved, error, conflict } = useStudio();
  const params = useSearchParams();
  const section: OverviewSection =
    params.get("tab") === "market"
      ? "market"
      : params.get("tab") === "customers"
        ? "customers"
        : params.get("tab") === "competitors"
          ? "competitors"
          : "overview";
  const [launch, setLaunch] = useState(false),
    [notice, setNotice] = useState(""),
    [search, setSearch] = useState(false),
    [query, setQuery] = useState("");
  const fileInput = useRef<HTMLInputElement>(null),
    reduced = useReducedMotion();
  const view = ["Brief", "Research Plan", "Sources"].includes(params.get("view") || "")
      ? params.get("view")!
      : "Brief",
    planView = ["Outline", "Map", "Coverage"].includes(params.get("planView") || "")
      ? params.get("planView")!
      : "Outline";
  const go = (value: string, plan = false, openEditor = false) => {
    const next = new URLSearchParams(params);
    next.set(plan ? "planView" : "view", value);
    if (openEditor && value === "Research Plan") next.set("planView", "Outline");
    // These are views of the same browser-local plan. Native history integrates with
    // Next's useSearchParams without issuing competing server navigation requests.
    window.history.replaceState(null, "", `${OVERVIEW_PATH}?${next}`);
  };
  const open = (id: string) => {
    window.history.pushState(null, "", `${OVERVIEW_PATH}?id=${encodeURIComponent(id)}`);
    store.select(id);
  };
  const inspectSource = (id: string) => {
    const next = new URLSearchParams(params);
    next.set("view", "Sources");
    if (id) next.set("source", id);
    else next.delete("source");
    window.history.replaceState(null, "", `${OVERVIEW_PATH}?${next}`);
  };
  const create = (objective: string) => open(store.create(objective));
  const openAttention = (target: ResearchTarget) => {
    const investigation = workspace.investigations.find((i) => i.id === target.investigationId);
    if (!investigation) return;
    const objectId =
      target.view === "Sources"
        ? investigation.plan.sources.some((s) => s.id === target.objectId)
          ? target.objectId
          : undefined
        : target.view === "Research Plan"
          ? investigation.plan.branches.some((b) => b.id === target.objectId)
            ? target.objectId
            : undefined
          : undefined;
    const next = new URL(researchTargetHref({ ...target, objectId }), window.location.origin);
    if (target.view === "Sources" && target.focus) {
      next.searchParams.set("focus", target.focus);
      next.searchParams.set("focusRequest", String(Date.now()));
    }
    if (target.view === "Brief" && target.focus) {
      next.searchParams.set("focusRequest", String(Date.now()));
    }
    const href = `${next.pathname}${next.search}`;
    window.history.replaceState(null, "", href);
    store.select(target.investigationId);
    if (target.view === "Research Plan")
      store.preferences({
        selectedId: investigation.plan.branches.some((b) => b.id === target.objectId)
          ? target.objectId!
          : investigation.plan.branches[0]?.id || "",
      });
  };
  const attentionFocus = params.get("focus");
  const attentionRequest = params.get("focusRequest");
  useEffect(() => {
    const focus = attentionFocus;
    if (section !== "overview" || view !== "Brief" || !loaded || !item?.id || !focus) return;
    const reveal = () => {
      const element =
        focus === "brief"
          ? document.querySelector<HTMLElement>('[aria-label="Research brief document"]')
          : document.getElementById(focus);
      if (!element) return false;
      if (element instanceof HTMLDetailsElement) element.open = true;
      element.scrollIntoView({ block: "center", behavior: "auto" });
      (
        element.querySelector<HTMLElement>('[role="combobox"], input, [role="textbox"], button') ||
        element.querySelector<HTMLElement>("summary") ||
        element
      ).focus({
        preventScroll: true,
      });
      return true;
    };
    if (reveal()) return;
    const observer = new MutationObserver(() => {
      if (reveal()) observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [attentionFocus, attentionRequest, item?.id, loaded, view, section]);
  useEffect(() => {
    const listener = (e: Event) => setNotice((e as CustomEvent<string>).detail);
    window.addEventListener("studio-error", listener);
    const keys = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setSearch(true);
      }
    };
    window.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("studio-error", listener);
      window.removeEventListener("keydown", keys);
    };
  }, []);
  useEffect(() => {
    const id = params.get("id");
    if (
      loaded &&
      id &&
      workspace.activeId !== id &&
      workspace.investigations.some((i) => i.id === id)
    )
      store.select(id);
  }, [loaded, params, workspace.activeId, workspace.investigations, store]);
  return (
    <div
      className={`st-app studio-active ${section !== "overview" ? "research-active" : view === "Research Plan" ? "plan-active" : view === "Brief" ? "brief-active" : ""}`}
    >
      <a className="st-skip" href="#research-main">
        Skip to research
      </a>
      <Sidebar
        onSearch={() => setSearch(true)}
        onImport={() => fileInput.current?.click()}
        onExport={() => downloadJson(workspace)}
      />
      <div className="st-workspace">
        <input
          ref={fileInput}
          hidden
          aria-label="Import research JSON file"
          type="file"
          accept="application/json,.json"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file)
              void file
                .text()
                .then((raw) => {
                  store.merge(raw);
                  setNotice("Research imported. Original records retained.");
                })
                .catch((e) => setNotice(e.message));
            e.target.value = "";
          }}
        />
        {(error || notice) && (
          <div className="st-notice" role={error ? "alert" : "status"}>
            <span>{error || notice}</span>
            {error && (
              <button
                onClick={() =>
                  downloadJson(
                    { currentEdits: workspace, storedRaw: localStorage.getItem(STORAGE_KEY) },
                    "second-brain-recovery.json",
                  )
                }
              >
                Export recovery copy
              </button>
            )}
            {conflict ? (
              <button onClick={() => store.reloadSaved()}>Load saved version</button>
            ) : error ? (
              <button
                onClick={() => {
                  try {
                    store.commit(workspace);
                  } catch (e) {
                    setNotice((e as Error).message);
                  }
                }}
              >
                Retry save
              </button>
            ) : (
              <button aria-label="Dismiss notice" onClick={() => setNotice("")}>
                <X size={13} />
              </button>
            )}
            {error.startsWith("Stored data was preserved") ||
            error.startsWith("Saving is paused") ? (
              <button
                onClick={() => {
                  try {
                    store.recoverAfterExport();
                  } catch (e) {
                    setNotice((e as Error).message);
                  }
                }}
              >
                Create recovery workspace
              </button>
            ) : null}
          </div>
        )}
        {section !== "overview" ? (
          <OverviewResearch section={section} />
        ) : !loaded ? (
          <div className="st-empty">Restoring your research workspace…</div>
        ) : !item ? (
          <>
            <main id="research-main" className="st-studio-empty" tabIndex={-1}>
              <FileText size={32} />
              <h1>Design an investigation</h1>
              <p>
                Start with a question. Then compose a brief, customize the protocol, and build a
                research plan.
              </p>
              <Button primary onClick={() => create("")}>
                Create investigation
                <ArrowRight size={14} />
              </Button>
            </main>
            <div className="st-main">
              <ResearchActivity onOpen={openAttention} onCreate={() => create("")} />
            </div>
          </>
        ) : (
          <>
            <header className="st-investigation-heading">
              <div className="st-investigation-copy">
                <input
                  aria-label="Investigation title"
                  className="st-title-input"
                  placeholder="Untitled investigation"
                  value={item.brief.title}
                  onChange={(e) =>
                    store.change(item.id, "Rename investigation", (next) => {
                      next.brief.title = e.target.value;
                    })
                  }
                />
                {view !== "Brief" && (
                  <p>
                    {view === "Research Plan"
                      ? "Shape the outline, connect evidence, and review the investigation."
                      : "Review the references and evidence attached to this investigation."}
                  </p>
                )}
              </div>
              <div className="st-investigation-actions">
                <Button onClick={() => create("")}>New investigation</Button>
                <details className="st-connection-details">
                  <summary>
                    <ResearchStatus
                      className="st-save-status"
                      state={saved ? "Saved" : "Unavailable"}
                      label={
                        view === "Brief"
                          ? "Workspace status"
                          : saved
                            ? "Saved locally"
                            : "Not saved"
                      }
                      compact
                      announce
                    />
                  </summary>
                  <div>
                    <strong>Planning in this browser</strong>
                    <p>
                      Briefs, sources and plan changes are saved locally. Copilot uses local editing
                      rules. Live AI, source retrieval and research execution are not connected.
                    </p>
                  </div>
                </details>
                <div className="st-revision-controls">
                  <button
                    aria-label="Undo change"
                    title="Undo change"
                    disabled={!item.history.length}
                    onClick={() => store.undo(item.id)}
                  >
                    <Undo2 size={14} />
                  </button>
                  <button
                    aria-label="Redo change"
                    title="Redo change"
                    disabled={!item.future.length}
                    onClick={() => store.undo(item.id, true)}
                  >
                    <Redo2 size={14} />
                  </button>
                </div>
                <Button primary={view !== "Brief"} onClick={() => setLaunch(true)}>
                  {view === "Brief" ? "Review plan" : "Launch"} <ArrowUpRight size={13} />
                </Button>
              </div>
            </header>
            <div className="st-investigation-navigation">
              <nav className="st-workspace-tabs" aria-label="Investigation workspace">
                {["Brief", "Research Plan", "Sources"].map((v) => (
                  <button
                    key={v}
                    aria-label={v}
                    aria-current={v === view ? "page" : undefined}
                    onClick={() => go(v)}
                  >
                    {v}
                    {v === "Sources" && item.plan.sources.length > 0 && (
                      <span>{item.plan.sources.length}</span>
                    )}
                  </button>
                ))}
              </nav>
            </div>
            <main
              id="research-main"
              className={view === "Research Plan" ? "st-plan-main" : "st-main"}
              tabIndex={-1}
            >
              {view === "Brief" ? (
                <>
                  <motion.div
                    className="st-brief"
                    initial={false}
                    animate={{ opacity: 1 }}
                    transition={{ duration: reduced ? 0 : 0.16 }}
                  >
                    <div className="st-brief-primary">
                      <BriefEditor
                        key={item.id}
                        onOpenSource={inspectSource}
                        onOpenResearch={open}
                        onOpenPlan={() => go("Research Plan")}
                      />
                    </div>
                    <ProtocolInspector />
                  </motion.div>
                  <ResearchActivity onOpen={openAttention} onCreate={() => create("")} />
                </>
              ) : view === "Research Plan" ? (
                <ResearchPlanWorkspace
                  key={`${item.id}:${params.get("review") || ""}`}
                  item={item}
                  view={planView}
                  setView={(v) => go(v, true)}
                  inspectSource={inspectSource}
                />
              ) : (
                <SourceWorkspace
                  selectedId={params.get("source")}
                  select={(id) => inspectSource(id || "")}
                  returnToPlan={() => go("Research Plan")}
                />
              )}
            </main>
          </>
        )}
      </div>
      <PreflightSheet open={launch} setOpen={setLaunch} onOpenTarget={openAttention} />
      <Dialog.Root open={search} onOpenChange={setSearch}>
        <Dialog.Portal>
          <Dialog.Overlay className="st-modal-overlay" />
          <Dialog.Content className="st-search-dialog">
            <Dialog.Title>Search research</Dialog.Title>
            <Dialog.Description className="st-sr-only">
              Find saved investigations or open a workspace.
            </Dialog.Description>
            <input
              aria-label="Workspace search query"
              value={query}
              placeholder="Find an investigation…"
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
            {workspace.investigations
              .filter((i) => i.brief.title.toLowerCase().includes(query.toLowerCase()))
              .map((i) => (
                <ResearchObjectLink
                  key={i.id}
                  type="investigation"
                  label={i.brief.title}
                  description={i.brief.objective}
                  variant="preview"
                  href={researchTargetHref({ investigationId: i.id, view: "Brief" })}
                  onNavigate={(event) => {
                    event.preventDefault();
                    open(i.id);
                    setSearch(false);
                  }}
                />
              ))}
            {links
              .filter((l) => l.label.toLowerCase().includes(query.toLowerCase()))
              .map((l) => (
                <Link
                  key={l.label}
                  href={overviewSectionHref(l.section, params)}
                  prefetch={false}
                  onClick={(event) => {
                    navigateSection(event, overviewSectionHref(l.section, params));
                    setSearch(false);
                  }}
                >
                  {l.label}
                  <ArrowUpRight size={14} />
                </Link>
              ))}
            <Dialog.Close className="st-text-button">Close search</Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
export function ResearchStudioApp() {
  return (
    <StudioProvider>
      <StudioContent />
    </StudioProvider>
  );
}
