"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { GridList, GridListItem } from "react-aria-components";
import { ArrowRight, ChevronRight, X, Check, ChevronLeft } from "lucide-react";
import { ResearchObjectLink } from "../research-object-link";
import { researchTargetHref } from "@/lib/research-studio/navigation";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import { AnimatedBackground } from "@/components/ui/animated-background";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import {
  selectContinuityRequests,
  investigationState,
  type ContinuityRequest,
} from "@/lib/research-studio/continuity";
import { updateSourceAssessment } from "@/lib/research-studio/source-assessment";
import {
  activitySummary,
  activityReceipt,
  canUndoActivity,
  undoActivityChange,
  fieldError,
  type ActivityReceipt,
} from "@/lib/research-studio/activity-editing";
import type { ResearchTarget } from "@/lib/research-studio/activity";
import type { Investigation } from "@/lib/research-studio/model";
import { VersionExplorer } from "./version-explorer";
import { ResearchAudit } from "./research-audit";
import { ContextPreview, RequirementEditor, Status } from "./activity-controls";
import { InspectorOverview } from "./activity-inspector";
import { useStudio } from "./context";
import "./research-continuity.css";
import { ResearchAttentionAction } from "./research-attention-action";
import { ResearchStatus } from "./research-status";

const simple = (request: ContinuityRequest) =>
  request.kind === "population" || request.kind === "question";
type Selection = { kind: "request" | "investigation"; id: string; request?: ContinuityRequest };

export function ResearchActivity({
  onOpen,
  onCreate,
}: {
  onOpen: (target: ResearchTarget) => void;
  onCreate: () => void;
}) {
  const { workspace, store, loaded, saved, conflict, error } = useStudio();
  const params = useSearchParams();
  const [view, setView] = useState<"attention" | "investigations">("attention");
  const [all, setAll] = useState(false);
  const [history, setHistory] = useState(params.get("activity") === "history");
  const [query, setQuery] = useState("");
  const [selection, setSelection] = useState<Selection | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [versions, setVersions] = useState(false);
  const [receipt, setReceipt] = useState<ActivityReceipt | null>(null);
  const root = useRef<HTMLElement>(null);
  const inspector = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const editFocus = useRef<HTMLElement | null>(null);
  const requests = selectContinuityRequests(workspace);
  const selectedRequest =
    selection?.kind === "request"
      ? requests.find((r) => r.id === selection.id) || selection.request
      : undefined;
  const item = workspace.investigations.find(
    (i) =>
      i.id ===
      (selectedRequest?.members[0].requirement.investigationId ||
        (selection?.kind === "investigation" ? selection.id : "")),
  );
  // Retain the inspected object after its requirement leaves the inbox, using its current source.
  const request =
    selectedRequest?.source && item
      ? {
          ...selectedRequest,
          source:
            item.plan.sources.find((s) => s.id === selectedRequest.source?.id) ||
            selectedRequest.source,
        }
      : selectedRequest;
  const inspect = (kind: Selection["kind"], id: string) => {
    returnFocus.current = document.activeElement as HTMLElement;
    setSelection({
      kind,
      id,
      request: kind === "request" ? requests.find((r) => r.id === id) : undefined,
    });
    setEditing(null);
    setVersions(false);
  };
  const edit = (id: string) => {
    editFocus.current = document.activeElement as HTMLElement;
    setEditing(id);
  };
  const cancelEdit = () => {
    setEditing(null);
    requestAnimationFrame(
      () => editFocus.current?.isConnected && editFocus.current.focus({ preventScroll: true }),
    );
  };
  useEffect(() => {
    const handler = (event: Event) => {
      const id = (event as CustomEvent<{ requestId: string }>).detail.requestId;
      const current = selectContinuityRequests(store.getSnapshot().workspace).find(
        (r) => r.id === id,
      );
      returnFocus.current = document.activeElement as HTMLElement;
      setView("attention");
      setAll(true);
      setQuery("");
      setHistory(false);
      setVersions(false);
      if (current && simple(current)) {
        editFocus.current = returnFocus.current;
        setEditing(id);
        setSelection(null);
      } else {
        setSelection({ kind: "request", id, request: current });
        setEditing(null);
      }
      root.current?.scrollIntoView({ behavior: "instant", block: "start" });
    };
    window.addEventListener("studio-attention", handler);
    return () => window.removeEventListener("studio-attention", handler);
  }, [store]);
  useEffect(() => {
    if (receipt && (!saved || conflict || !canUndoActivity(workspace, receipt)))
      toast.dismiss("research-activity-save");
  }, [workspace, receipt, saved, conflict]);
  const open = (target: ResearchTarget) => {
    setSelection(null);
    onOpen(target);
  };
  const undo = (savedReceipt: ActivityReceipt) => {
    try {
      const current = store.getSnapshot();
      if (!current.saved || current.conflict)
        throw Error("Resolve the browser saving issue before undoing this change.");
      store.commit(undoActivityChange(current.workspace, savedReceipt));
      const next = store.getSnapshot();
      if (!next.saved || next.conflict) throw Error(next.error || "Undo could not be saved.");
      setReceipt(null);
      toast.success("Change undone.", {
        id: "research-activity-save",
        duration: 4000,
        action: null,
      });
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  const finishSave = (ids: string[], label: string) => {
    const next = store.getSnapshot();
    if (!next.saved || next.conflict) {
      toast.error(next.error || "Change remains in this tab. Saving needs attention.");
      return false;
    }
    const nextReceipt = activityReceipt(next.workspace, ids);
    setReceipt(nextReceipt);
    toast.success(label, {
      id: "research-activity-save",
      duration: 7000,
      action: { label: "Undo", onClick: () => undo(nextReceipt) },
    });
    return true;
  };
  const change = (
    id: string,
    expectedRevision: number,
    label: string,
    mutate: (draft: Investigation) => void,
  ) => {
    try {
      const current = store.getSnapshot();
      if (current.conflict || current.error)
        throw Error(current.error || "Resolve the saving conflict before editing research.");
      if (current.workspace.investigations.find((i) => i.id === id)?.revision !== expectedRevision)
        throw Error("This investigation changed. Review the current revision before saving.");
      store.change(id, label, mutate);
      return finishSave([id], "Research change saved.");
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    }
  };
  const saveRequirement = (r: ContinuityRequest, value: string, expectedRevision: number) => {
    if (fieldError(value, r.kind === "population" ? "Target population" : "Research question"))
      return false;
    const member = r.members[0].requirement;
    const success = change(
      member.investigationId,
      expectedRevision,
      `Resolve ${r.title.toLowerCase()}`,
      (next) => {
        if (r.kind === "population") next.protocol.population = value;
        else if (r.kind === "question") {
          const branch = next.plan.branches.find((b) => b.id === member.target.objectId);
          if (!branch) throw Error("This research branch is no longer available.");
          branch.question = value;
        }
      },
    );
    if (success) {
      setEditing(null);
      if (selection?.kind === "request")
        setSelection({ kind: "investigation", id: member.investigationId });
      else
        requestAnimationFrame(() =>
          root.current
            ?.querySelector<HTMLButtonElement>('[data-view="attention"]')
            ?.focus({ preventScroll: true }),
        );
    }
    return success;
  };
  const saveSource = (r: ContinuityRequest, access: string, revisions: Record<string, number>) => {
    try {
      const current = store.getSnapshot();
      if (current.conflict || current.error)
        throw Error(current.error || "Resolve the saving conflict before editing source access.");
      if (
        Object.entries(revisions).some(
          ([id, revision]) =>
            current.workspace.investigations.find((i) => i.id === id)?.revision !== revision,
        )
      )
        throw Error("Affected research changed. Reopen its current access assessment.");
      store.commit(updateSourceAssessment(current.workspace, r, access));
      return finishSave(
        Object.keys(revisions),
        "Access assessment saved. Document access is unchanged.",
      );
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    }
  };
  const visibleRequests = requests.filter((r) =>
    `${r.title} ${r.summary} ${r.members.map((m) => m.requirement.investigation).join(" ")}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const investigations = [...workspace.investigations]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .filter((i) =>
      `${i.brief.title} ${i.brief.objective}`.toLowerCase().includes(query.toLowerCase()),
    );
  const count = view === "attention" ? visibleRequests.length : investigations.length;
  const selectView = (next: typeof view) => {
    setView(next);
    setQuery("");
    setEditing(null);
  };
  if (!loaded)
    return (
      <section className="ct-workspace" aria-busy="true">
        <p>Restoring research activity…</p>
      </section>
    );
  return (
    <section
      className="ct-workspace"
      aria-label="Research activity"
      ref={root}
      onKeyDownCapture={(event) => {
        // GridList captures row arrows; audience radios must receive their native behavior first.
        if (
          event.target instanceof HTMLInputElement &&
          event.target.type === "radio" &&
          event.key.startsWith("Arrow")
        )
          event.stopPropagation();
      }}
    >
      {(!selection || !item) && <Toaster />}
      {workspace.demoLabel && <p className="ct-demo">{workspace.demoLabel}</p>}
      <header className="ct-heading">
        <div>
          <h2>Research activity</h2>
          <p>{activitySummary(workspace)}</p>
        </div>
        <button
          className="ct-link"
          onClick={() => {
            setHistory(!history);
            setSelection(null);
          }}
        >
          {history ? (
            <>
              <ChevronLeft size={14} />
              Back to research activity
            </>
          ) : (
            <>
              Full research history
              <ChevronRight size={14} aria-hidden="true" />
            </>
          )}
        </button>
      </header>
      {history ? (
        <ResearchAudit onOpen={open} />
      ) : (
        <>
          <div className="ct-navigation">
            <div className="ct-tabs" role="group" aria-label="Research activity view">
              <AnimatedBackground value={view} className="ct-tab-indicator">
                <button
                  data-id="attention"
                  data-view="attention"
                  aria-pressed={view === "attention"}
                  onClick={() => selectView("attention")}
                >
                  Needs attention<span>{requests.length}</span>
                </button>
                <button
                  data-id="investigations"
                  aria-pressed={view === "investigations"}
                  onClick={() => selectView("investigations")}
                >
                  Investigations<span>{workspace.investigations.length}</span>
                </button>
              </AnimatedBackground>
            </div>
            {all && (
              <input
                aria-label="Search research activity"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search research"
              />
            )}
          </div>
          {view === "attention" ? (
            <GridList
              aria-label="Research requirements"
              className="ct-queue"
              selectionMode="single"
              selectedKeys={
                selection?.kind === "request"
                  ? new Set([selection.id])
                  : editing
                    ? new Set([editing])
                    : new Set()
              }
              onAction={(key) => {
                const r = requests.find((r) => r.id === key);
                if (r && simple(r)) edit(r.id);
                else inspect("request", String(key));
              }}
            >
              {(all ? visibleRequests : visibleRequests.slice(0, 4)).map((r) => {
                const investigation = workspace.investigations.find(
                  (i) => i.id === r.members[0].requirement.investigationId,
                )!;
                return (
                  <GridListItem
                    id={r.id}
                    key={r.id}
                    textValue={r.title}
                    className="ct-row"
                    data-editing={editing === r.id || undefined}
                  >
                    <Collapsible className="ct-row-layout" open={editing === r.id}>
                      <ResearchAttentionAction
                        variant="row"
                        summary={r.title}
                        aria-label={r.title}
                        description={
                          editing === r.id
                            ? `${investigation.brief.title}${r.kind === "question" ? ` · ${r.members[0].branches[0]?.title || "Research branch"}` : ""}`
                            : `${investigation.brief.title} · ${r.members.length > 1 ? `${r.members.length} affected requirements · ` : ""}${
                                r.kind === "population"
                                  ? "Research scope"
                                  : r.source
                                    ? r.source.title
                                    : r.summary
                              }`
                        }
                        state={r.state}
                        selected={selection?.id === r.id || editing === r.id}
                        preview={!selection && !editing ? r.why : undefined}
                        aria-expanded={simple(r) ? editing === r.id : undefined}
                        action={
                          simple(r)
                            ? editing === r.id
                              ? "Collapse editor"
                              : "Answer"
                            : r.state === "Ready for review"
                              ? "Review"
                              : ["methodology", "sources", "validation"].includes(r.kind)
                                ? "Configure"
                                : "Inspect"
                        }
                        onClick={(event) => {
                          event.stopPropagation();
                          if (simple(r)) {
                            if (editing === r.id) cancelEdit();
                            else edit(r.id);
                          } else inspect("request", r.id);
                        }}
                      />
                      {simple(r) && (
                        <CollapsibleContent className="ct-inline">
                          <RequirementEditor
                            request={r}
                            item={investigation}
                            onSave={(v, revision) => saveRequirement(r, v, revision)}
                            onCancel={cancelEdit}
                          />
                        </CollapsibleContent>
                      )}
                    </Collapsible>
                  </GridListItem>
                );
              })}
            </GridList>
          ) : (
            <GridList
              aria-label="Saved investigations"
              className="ct-queue"
              selectionMode="single"
              selectedKeys={
                selection?.kind === "investigation" ? new Set([selection.id]) : new Set()
              }
              onAction={(key) => inspect("investigation", String(key))}
            >
              {(all ? investigations : investigations.slice(0, 4)).map((investigation) => (
                <GridListItem
                  id={investigation.id}
                  key={investigation.id}
                  textValue={investigation.brief.title}
                  className="ct-row"
                >
                  <div className="ct-row-layout">
                    <div className="ct-row-content">
                      <ContextPreview
                        item={investigation}
                        disabled={!!selection || !!editing}
                        onInspect={() => inspect("investigation", investigation.id)}
                      >
                        <strong>{investigation.brief.title || "Untitled investigation"}</strong>
                      </ContextPreview>
                      <span>
                        {investigation.brief.objective ||
                          "Add an objective to begin shaping the research."}
                      </span>
                    </div>
                    <div className="ct-row-actions">
                      <Status>{investigationState(investigation)}</Status>
                      <ResearchObjectLink
                        type="investigation"
                        label={investigation.plan.branches.length ? "Open plan" : "Resume"}
                        description={`${investigation.brief.title} · ${investigation.brief.objective || "No objective recorded"}`}
                        variant="compact"
                        aria-label={`${investigation.plan.branches.length ? "Open plan" : "Resume"} for ${investigation.brief.title}`}
                        href={researchTargetHref({
                          investigationId: investigation.id,
                          view: investigation.plan.branches.length ? "Research Plan" : "Brief",
                        })}
                        onNavigate={(event) => {
                          event.preventDefault();
                          open({
                            investigationId: investigation.id,
                            view: investigation.plan.branches.length ? "Research Plan" : "Brief",
                          });
                        }}
                      />
                    </div>
                  </div>
                </GridListItem>
              ))}
            </GridList>
          )}
          {!count && (
            <div className="ct-empty">
              <Check size={20} />
              <div>
                <h3>
                  {query
                    ? "No matching research"
                    : view === "attention"
                      ? "Nothing needs your attention"
                      : "No investigations yet"}
                </h3>
                <p>
                  {query
                    ? "Try another title or requirement."
                    : view === "attention"
                      ? "Your saved research has no outstanding requirements."
                      : "Start with a question you need to answer."}
                </p>
                {!query && view === "investigations" && (
                  <button onClick={onCreate}>
                    Start a research brief
                    <ArrowRight size={14} />
                  </button>
                )}
              </div>
            </div>
          )}
          {(all || count > 4) && (
            <div className="ct-list-foot">
              <button
                className="ct-link"
                onClick={() => {
                  setAll(!all);
                  setQuery("");
                }}
              >
                {all
                  ? "Show less"
                  : `View all ${view === "attention" ? "requests" : "investigations"}`}
              </button>
            </div>
          )}
        </>
      )}
      <footer className="ct-foot">
        <ResearchStatus
          state={saved ? "Saved" : "Unavailable"}
          label={saved ? "Saved in this browser" : "Changes not saved"}
          compact
        />{" "}
        · Live research not connected
      </footer>
      {error && (
        <p className="ct-field-error" role="alert">
          {error}
        </p>
      )}
      <Sheet
        open={!!selection && !!item}
        onOpenChange={(isOpen) => {
          if (!isOpen) setSelection(null);
        }}
      >
        <SheetContent
          ref={inspector}
          className={`ct-inspector ${versions ? "ct-inspector-wide" : ""}`}
          showCloseButton={false}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            requestAnimationFrame(() => {
              const target =
                inspector.current?.querySelector<HTMLElement>('[role="combobox"]') ||
                inspector.current?.querySelector<HTMLElement>('[data-slot="sheet-title"]');
              target?.focus({ preventScroll: true });
            });
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (returnFocus.current?.isConnected)
              returnFocus.current.focus({ preventScroll: true });
            else
              root.current
                ?.querySelector<HTMLButtonElement>('[data-view="attention"]')
                ?.focus({ preventScroll: true });
          }}
        >
          {item && (
            <>
              <Toaster
                offset={!versions ? { bottom: 88 } : undefined}
                mobileOffset={!versions ? { bottom: 132 } : undefined}
              />
              <header className="ct-inspector-header">
                <div>
                  <SheetTitle tabIndex={-1}>
                    {versions
                      ? item.brief.title
                      : request?.source?.title || request?.title || item.brief.title}
                  </SheetTitle>
                  <SheetDescription>
                    {versions
                      ? "Saved research-plan revisions"
                      : request?.source
                        ? `Required ${request.source.kind === "Document" ? "document" : "source"} · ${item.brief.title}`
                        : request
                          ? item.brief.title
                          : "Investigation overview"}
                  </SheetDescription>
                  <div className="ct-inspector-state">
                    <Status>
                      {request?.source?.access || request?.state || investigationState(item)}
                    </Status>
                    <span>Revision {item.revision}</span>
                  </div>
                </div>
                <TooltipProvider delayDuration={350}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        className="ct-icon"
                        aria-label="Close inspector"
                        onClick={() => setSelection(null)}
                      >
                        <X size={18} />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent className="ct-tooltip" side="bottom" align="end" sideOffset={8}>
                      Close inspector · Esc
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </header>
              <div className="ct-inspector-body">
                {versions ? (
                  <>
                    <button className="ct-link" onClick={() => setVersions(false)}>
                      <ChevronLeft size={14} />
                      Overview
                    </button>
                    <VersionExplorer key={item.id} item={item} />
                  </>
                ) : (
                  <InspectorOverview
                    item={item}
                    request={request}
                    onOpen={open}
                    onCancel={() => setSelection(null)}
                    onRequirementSave={saveRequirement}
                    onSourceSave={saveSource}
                    onFieldSave={(field, value, revision) =>
                      change(
                        item.id,
                        revision,
                        field === "title" ? "Rename investigation" : "Update research exclusions",
                        (next) => {
                          if (field === "title") next.brief.title = value;
                          else next.protocol.exclusions = value;
                        },
                      )
                    }
                  />
                )}
                {error && (
                  <p className="ct-field-error" role="alert">
                    {error}
                  </p>
                )}
              </div>
              {!versions && (
                <div className="ct-inspector-actions">
                  <ResearchObjectLink
                    type="investigation"
                    label={
                      item.plan.branches.length ? "Open investigation plan" : "Resume investigation"
                    }
                    description={item.brief.title}
                    variant="compact"
                    href={researchTargetHref({
                      investigationId: item.id,
                      view: item.plan.branches.length ? "Research Plan" : "Brief",
                    })}
                    onNavigate={(event) => {
                      event.preventDefault();
                      open({
                        investigationId: item.id,
                        view: item.plan.branches.length ? "Research Plan" : "Brief",
                      });
                    }}
                  />
                  <button className="ct-button" onClick={() => setVersions(true)}>
                    Explore versions & compare
                  </button>
                </div>
              )}
            </>
          )}
        </SheetContent>
      </Sheet>
    </section>
  );
}
