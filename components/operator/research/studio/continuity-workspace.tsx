"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  FileText,
  GitBranch,
  History,
  Inbox,
  CircleHelp,
  MoreHorizontal,
  ShieldAlert,
  X,
} from "lucide-react";
import { Item, ItemActions, ItemGroup } from "@/components/ui/item";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  investigationActivity,
  timestamp,
  age,
  type ResearchTarget,
} from "@/lib/research-studio/activity";
import {
  changeSummary,
  investigationState,
  meaningfulChange,
  recordSourceAccess,
  selectContinuityRequests,
  type ContinuityRequest,
} from "@/lib/research-studio/continuity";
import type { Investigation, PlanRevision } from "@/lib/research-studio/model";
import { useStudio } from "./context";
import "./continuity.css";

type Peek = { kind: "request" | "investigation"; id: string; title: string };
const tone = (state: string) =>
  state === "Blocked"
    ? "blocked"
    : state === "Needs input" || state === "Awaiting source access"
      ? "input"
      : state === "Ready for review"
        ? "ready"
        : "neutral";
function State({ value }: { value: string }) {
  return (
    <span className="rc-state" data-tone={tone(value)}>
      <i aria-hidden="true" />
      {value}
    </span>
  );
}
function moveRow(event: KeyboardEvent<HTMLElement>) {
  if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
  const rows = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("[data-activity-row]")];
  const index = rows.indexOf(document.activeElement as HTMLButtonElement);
  if (index < 0) return;
  event.preventDefault();
  const next =
    event.key === "Home"
      ? 0
      : event.key === "End"
        ? rows.length - 1
        : Math.max(0, Math.min(rows.length - 1, index + (event.key === "ArrowDown" ? 1 : -1)));
  rows[next]?.focus();
}

function RecordedRevision({ revision }: { revision: PlanRevision }) {
  return (
    <section className="rc-recorded-revision" aria-label={`Recorded revision ${revision.number}`}>
      <header>
        <h3>Revision {revision.number}</h3>
        <time dateTime={revision.at}>{timestamp(revision.at)}</time>
      </header>
      <strong>{revision.label}</strong>
      <p>{revision.snapshot.brief.objective || "No objective recorded"}</p>
      <dl>
        <div>
          <dt>Population</dt>
          <dd>{revision.snapshot.protocol.population || "Not specified"}</dd>
        </div>
        <div>
          <dt>Source policy</dt>
          <dd>{revision.snapshot.protocol.preference}</dd>
        </div>
      </dl>
      {revision.snapshot.plan.branches.map((branch) => (
        <div className="rc-revision-branch" key={branch.id}>
          <strong>{branch.title}</strong>
          <p>{branch.question || "Primary question not recorded"}</p>
        </div>
      ))}
    </section>
  );
}

function InvestigationDetails({
  item,
  onOpen,
  onHistory,
}: {
  item: Investigation;
  onOpen: (target: ResearchTarget) => void;
  onHistory: () => void;
}) {
  const { workspace } = useStudio();
  const [revisionId, setRevisionId] = useState("");
  const events = investigationActivity(item);
  const requests = selectContinuityRequests(workspace).filter((request) =>
    request.members.some((m) => m.requirement.investigationId === item.id),
  );
  const revisions = [...item.history, ...item.future].sort((a, b) => b.number - a.number);
  const revision = revisions.find((r) => r.id === revisionId);
  const [more, setMore] = useState(false);
  return (
    <>
      <div className="rc-peek-state">
        <State value={investigationState(item)} />
        <span>Revision {item.revision}</span>
      </div>
      <section className="rc-detail-section">
        <h3>Research objective</h3>
        <p>{item.brief.objective || "An objective has not been recorded."}</p>
      </section>
      <section className="rc-detail-section">
        <h3>Scope</h3>
        <p>
          {[item.protocol.population || "Population not confirmed", item.protocol.geography]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <span className="rc-secondary">
          {item.protocol.approach} · {item.protocol.depth} depth
        </span>
      </section>
      <section className="rc-detail-section">
        <h3>Latest meaningful update</h3>
        {events[0] ? (
          <>
            <p>{meaningfulChange(events[0])}</p>
            <span className="rc-secondary">{changeSummary(events[0])}</span>
          </>
        ) : (
          <p>No dated changes recorded.</p>
        )}
      </section>
      <section className="rc-detail-section">
        <h3>
          Research requirements <span>{requests.length}</span>
        </h3>
        {requests.length ? (
          <ul className="rc-requirement-links">
            {requests.map((request) => (
              <li key={request.id}>
                <button onClick={() => onOpen(request.members[0].requirement.target)}>
                  <State value={request.state} />
                  <span>{request.title}</span>
                  <ArrowUpRight size={13} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rc-ready-copy">
            <Check size={14} />
            No outstanding requirements
          </p>
        )}
      </section>
      <section className="rc-detail-section">
        <header>
          <h3>Recent activity</h3>
          <button className="rc-text-action" onClick={onHistory}>
            Full history
            <ArrowUpRight size={13} />
          </button>
        </header>
        <ol className="rc-timeline" aria-label="Investigation changes">
          {(more ? events : events.slice(0, 4)).map((event) => {
            const checkpoint = revisions.find((r) => r.id === event.checkpointId);
            const exists =
              event.view === "Sources"
                ? item.plan.sources.some((s) => s.id === event.objectId)
                : event.view === "Research Plan" && event.kind.startsWith("branch.")
                  ? item.plan.branches.some((b) => b.id === event.objectId)
                  : true;
            return (
              <li key={event.id}>
                <details>
                  <summary>
                    <span className="rc-event-node" aria-hidden="true" />
                    <span>
                      <strong>{meaningfulChange(event)}</strong>
                      <time dateTime={event.at} title={timestamp(event.at, true)}>
                        {timestamp(event.at)}
                      </time>
                    </span>
                    <ChevronRight size={13} />
                  </summary>
                  <div className="rc-event-details">
                    <p>
                      {event.object} · r{event.fromRevision}
                      {event.revision !== event.fromRevision ? ` → r${event.revision}` : ""}
                    </p>
                    {event.reconstructed && (
                      <p>Only the saved record is known. Earlier changes were not recorded.</p>
                    )}
                    {event.changes.map((change, index) => (
                      <dl key={`${change.field}:${index}`}>
                        <dt>{change.field}</dt>
                        <dd>
                          <del>{change.before || "Not specified"}</del>
                          <span>{change.after || "Not specified"}</span>
                        </dd>
                      </dl>
                    ))}
                    <div className="rc-event-links">
                      {exists && (
                        <button onClick={() => onOpen(event.target)}>
                          Open affected object
                          <ArrowUpRight size={12} />
                        </button>
                      )}
                      {checkpoint ? (
                        <button onClick={() => setRevisionId(checkpoint.id)}>
                          View revision {checkpoint.number}
                          <History size={12} />
                        </button>
                      ) : (
                        event.revision !== item.revision && (
                          <span>Snapshot no longer retained; audit preserved.</span>
                        )
                      )}
                    </div>
                  </div>
                </details>
              </li>
            );
          })}
        </ol>
        {!events.length && <p>Future recorded changes will appear here.</p>}
        {events.length > 4 && (
          <button className="rc-text-action" onClick={() => setMore(!more)}>
            {more ? "Show recent changes" : `Show all ${events.length} changes`}
          </button>
        )}
      </section>
      <section className="rc-detail-section">
        <h3>
          Plan revisions <span>{revisions.length}</span>
        </h3>
        {revisions.length ? (
          <div className="rc-revisions">
            {revisions.slice(0, 4).map((r) => (
              <button
                key={r.id}
                aria-pressed={r.id === revisionId}
                onClick={() => setRevisionId(r.id)}
              >
                <span>
                  r{r.number} · {r.label}
                </span>
                <ChevronRight size={13} />
              </button>
            ))}
          </div>
        ) : (
          <p>No retained revisions.</p>
        )}
        {revisions.length > 4 && (
          <button className="rc-text-action" onClick={onHistory}>
            Browse retained revisions
            <ArrowUpRight size={12} />
          </button>
        )}
        {revision && <RecordedRevision revision={revision} />}
      </section>
      <section className="rc-detail-section">
        <h3>
          Linked sources <span>{item.plan.sources.length}</span>
        </h3>
        {item.plan.sources.length ? (
          <div className="rc-source-links">
            {item.plan.sources.map((source) => (
              <button
                key={source.id}
                onClick={() =>
                  onOpen({ investigationId: item.id, view: "Sources", objectId: source.id })
                }
              >
                <FileText size={15} />
                <span>
                  <strong>{source.title}</strong>
                  <small>{source.access || "Access not recorded"}</small>
                </span>
                <ArrowUpRight size={13} />
              </button>
            ))}
          </div>
        ) : (
          <p>No sources attached.</p>
        )}
      </section>
    </>
  );
}

function RequestDetails({
  request,
  onOpen,
}: {
  request: ContinuityRequest;
  onOpen: (target: ResearchTarget) => void;
}) {
  const { store, saved, error, conflict } = useStudio();
  const [access, setAccess] = useState(request.source?.access || "Permission required");
  const [failure, setFailure] = useState("");
  const groups = [...new Set(request.members.map((m) => m.requirement.investigationId))].map(
    (id) => {
      const members = request.members.filter((m) => m.requirement.investigationId === id);
      return {
        id,
        title: members[0].requirement.investigation,
        members,
        branches: [...new Map(members.flatMap((m) => m.branches).map((b) => [b.id, b])).values()],
      };
    },
  );
  return (
    <>
      <div className="rc-peek-state">
        <State value={request.state} />
        <span>
          {groups.length} {groups.length === 1 ? "investigation" : "investigations"}
        </span>
      </div>
      <section className="rc-detail-section">
        <h3>Issue</h3>
        <p>
          {request.source
            ? `${request.source.title}: ${request.source.access}. This is a required research reference.`
            : request.members[0].requirement.reason}
        </p>
      </section>
      <section className="rc-detail-section">
        <h3>Affected research</h3>
        <div className="rc-affected">
          {groups.map((group) => (
            <div key={group.id}>
              <button
                className="rc-investigation-link"
                onClick={() => onOpen({ investigationId: group.id, view: "Brief" })}
              >
                {group.title}
                <ArrowUpRight size={13} />
              </button>
              {group.branches.map((branch) => (
                <button
                  className="rc-branch-link"
                  key={branch.id}
                  onClick={() =>
                    onOpen({
                      investigationId: group.id,
                      view: "Research Plan",
                      objectId: branch.id,
                      focus:
                        request.kind === "source"
                          ? "sources"
                          : group.members[0].requirement.target.focus,
                    })
                  }
                >
                  <GitBranch size={13} />
                  {branch.title}
                  <ChevronRight size={12} />
                </button>
              ))}
              {!group.branches.length && (
                <span className="rc-secondary">
                  {request.kind === "source"
                    ? "Attached brief context"
                    : "Research brief & protocol"}
                </span>
              )}
            </div>
          ))}
        </div>
      </section>
      <section className="rc-detail-section">
        <h3>Why it matters</h3>
        <p>{request.why}</p>
      </section>
      <section className="rc-detail-section">
        <h3>Resolution</h3>
        <p>{request.resolution}</p>
        {request.source ? (
          <>
            <button
              className="rc-source-record"
              onClick={() => onOpen(request.members[0].requirement.target)}
            >
              <FileText size={17} />
              <span>
                <strong>{request.source.title}</strong>
                <small>
                  {request.source.type || request.source.kind} · {request.source.access}
                </small>
              </span>
              <ArrowUpRight size={14} />
            </button>
            <form
              className="rc-access-form"
              onSubmit={(event) => {
                event.preventDefault();
                try {
                  store.commit(
                    recordSourceAccess(store.getSnapshot().workspace, request.id, access),
                  );
                  const snapshot = store.getSnapshot();
                  if (!snapshot.saved)
                    throw Error(snapshot.error || "Access status could not be saved.");
                } catch (error) {
                  setFailure((error as Error).message);
                }
              }}
            >
              <label htmlFor="rc-source-access">Confirmed access status</label>
              <select
                id="rc-source-access"
                value={access}
                onChange={(e) => setAccess(e.target.value)}
              >
                {!["Permission required", "Public", "User supplied", "Restricted"].includes(
                  access,
                ) && <option>{access}</option>}
                {["Permission required", "Public", "User supplied", "Restricted"].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
              <p className="rc-secondary">
                Records your confirmation. It does not grant permission or retrieve the source.
              </p>
              <button
                className="rc-primary"
                type="submit"
                disabled={conflict || access === request.source.access}
              >
                Save access status
                <ArrowRight size={14} />
              </button>
            </form>
          </>
        ) : (
          <div className="rc-resolution-actions">
            {request.members.map((member) => (
              <button
                key={member.requirement.id}
                className="rc-primary"
                onClick={() => onOpen(member.requirement.target)}
              >
                {request.kind === "population"
                  ? "Confirm target population"
                  : request.kind === "validation"
                    ? `Complete ${member.branches[0]?.title || "validation"}`
                    : request.kind === "sources"
                      ? `Configure ${member.branches[0]?.title || "source requirements"}`
                      : request.kind === "methodology"
                        ? `Clarify ${member.branches[0]?.title || "methods"}`
                        : request.kind === "question"
                          ? "Define research question"
                          : request.kind === "proposal"
                            ? "Review planning proposal"
                            : "Edit research objective"}
                <ArrowRight size={14} />
              </button>
            ))}
          </div>
        )}
        {(failure || (!saved && error)) && (
          <p role="alert" className="rc-error">
            {failure || error}
          </p>
        )}
      </section>
      <p className="rc-inspection-note">
        This request clears when its underlying requirement is satisfied.
      </p>
    </>
  );
}

export function InvestigationInbox({
  onOpen,
  onHistory,
  onShowAll,
  onSelect,
  selected,
  showAll = false,
}: {
  onOpen: (target: ResearchTarget) => void;
  onHistory: (id?: string) => void;
  onShowAll: () => void;
  onSelect: (id: string) => void;
  selected: string;
  showAll?: boolean;
}) {
  const { workspace, saved, error } = useStudio();
  const requests = useMemo(() => selectContinuityRequests(workspace), [workspace]);
  const [filter, setFilter] = useState("All");
  const reduced = useReducedMotion();
  const [peek, setPeek] = useState<Peek | null>(null);
  const [mobile, setMobile] = useState(false);
  const root = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const restoreFocus = useRef(true);
  const request = peek?.kind === "request" ? requests.find((r) => r.id === peek.id) : undefined;
  const investigation =
    peek?.kind === "investigation"
      ? workspace.investigations.find((i) => i.id === peek.id)
      : undefined;
  useEffect(() => {
    const query = window.matchMedia("(max-width: 720px)");
    const update = () => setMobile(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    const listener = (event: Event) => {
      const id = (event as CustomEvent<{ requestId: string }>).detail.requestId;
      const selected = requests.find((r) => r.id === id);
      if (!selected) return;
      opener.current = document.activeElement as HTMLElement;
      restoreFocus.current = true;
      setFilter("All");
      onSelect(selected.members[0].requirement.investigationId);
      setPeek({ kind: "request", id, title: selected.title });
    };
    const inspectInvestigation = (event: Event) => {
      const id = (event as CustomEvent<{ investigationId: string }>).detail.investigationId;
      const item = workspace.investigations.find((i) => i.id === id);
      if (!item) return;
      opener.current = document.activeElement as HTMLElement;
      restoreFocus.current = true;
      onSelect(id);
      setPeek({ kind: "investigation", id, title: item.brief.title });
    };
    window.addEventListener("studio-attention", listener);
    window.addEventListener("studio-inspect-investigation", inspectInvestigation);
    return () => {
      window.removeEventListener("studio-attention", listener);
      window.removeEventListener("studio-inspect-investigation", inspectInvestigation);
    };
  }, [requests, workspace.investigations, onSelect]);
  const inspect = (selection: Peek, trigger: HTMLElement) => {
    opener.current = trigger;
    restoreFocus.current = true;
    setPeek(selection);
  };
  const open = (target: ResearchTarget) => {
    restoreFocus.current = false;
    setPeek(null);
    onOpen(target);
  };
  const history = (id?: string) => {
    restoreFocus.current = false;
    setPeek(null);
    onHistory(id);
  };
  const visible = requests.filter((request) => filter === "All" || request.state === filter);
  const inspectRequest = (request: ContinuityRequest, trigger: HTMLElement) => {
    onSelect(request.members[0].requirement.investigationId);
    inspect({ kind: "request", id: request.id, title: request.title }, trigger);
  };
  return (
    <section className="ia-inbox-section" ref={root} aria-label="Investigation Inbox">
      <header className="ia-section-heading">
        <div>
          <Inbox size={16} aria-hidden="true" />
          <h2>Investigation Inbox</h2>
          <span className="ia-count" aria-label={`${requests.length} outstanding items`}>
            {requests.length}
          </span>
        </div>
        {(visible.length > 4 || showAll) && (
          <button className="ia-text-action" onClick={onShowAll}>
            {showAll ? "Show fewer" : "View all"}
            <ArrowUpRight size={12} aria-hidden="true" />
          </button>
        )}
      </header>
      <p className="ia-section-description">What needs your attention.</p>
      <div className="ia-filter-row ia-inbox-filters" role="group" aria-label="Inbox triage">
        {[
          ["All", "All"],
          ["Needs input", "Needs input"],
          ["Ready for review", "Ready"],
          ["Blocked", "Blocked"],
        ].map(([value, label]) => {
          const count =
            value === "All" ? requests.length : requests.filter((r) => r.state === value).length;
          return (
            <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>
              {label}
              <span>{count}</span>
            </button>
          );
        })}
      </div>
      <ItemGroup
        className="ia-inbox-list"
        aria-label="Outstanding research requirements"
        onKeyDown={moveRow}
      >
        <AnimatePresence initial={false} mode="popLayout">
          {(showAll ? visible : visible.slice(0, 4)).map((r) => {
            const investigations = [...new Set(r.members.map((m) => m.requirement.investigation))];
            const Icon =
              r.kind === "source" ? ShieldAlert : r.kind === "proposal" ? Check : CircleHelp;
            const at = r.members
              .map((m) => m.requirement.at)
              .sort((a, b) => Date.parse(b) - Date.parse(a))[0];
            const action = r.members[0].requirement.action;
            return (
              <motion.div
                key={r.id}
                initial={reduced ? false : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduced ? 0 : 0.18 }}
              >
                <Item
                  role="listitem"
                  size="sm"
                  className="ia-inbox-item"
                  data-tone={tone(r.state)}
                  data-selected={peek?.id === r.id || undefined}
                  data-related={
                    r.members.some((m) => m.requirement.investigationId === selected) || undefined
                  }
                >
                  <button
                    className="ia-inbox-open"
                    data-activity-row
                    aria-label={`Inspect ${r.title}: ${investigations.join(", ")}`}
                    aria-haspopup="dialog"
                    onClick={(e) => inspectRequest(r, e.currentTarget)}
                  >
                    <span className="ia-inbox-marker">
                      <Icon size={15} aria-hidden="true" />
                    </span>
                    <span className="ia-inbox-copy">
                      <strong>{r.title}</strong>
                      <span className="ia-inbox-reason" title={r.members[0].requirement.reason}>
                        {r.members[0].requirement.reason}
                      </span>
                      <span className="ia-inbox-investigation" title={investigations.join(" · ")}>
                        {investigations.join(" · ")}
                      </span>
                      <span className="ia-inbox-meta">
                        <State
                          value={
                            r.source && r.state === "Needs input"
                              ? "Awaiting source access"
                              : r.state
                          }
                        />
                        <time dateTime={at} title={`Last updated ${timestamp(at, true)}`}>
                          {age(at)}
                        </time>
                      </span>
                    </span>
                  </button>
                  <ItemActions className="ia-inbox-actions">
                    <button
                      className="ia-primary-action"
                      aria-label={`${action} ${r.title}: ${investigations.join(", ")}`}
                      onClick={(e) =>
                        r.kind === "source" || r.members.length > 1
                          ? inspectRequest(r, e.currentTarget)
                          : open(r.members[0].requirement.target)
                      }
                    >
                      {action}
                      <ArrowRight size={12} aria-hidden="true" />
                    </button>
                    <button
                      className="ia-inbox-details"
                      aria-label={`Details for ${r.title}: ${investigations.join(", ")}`}
                      onClick={(e) => inspectRequest(r, e.currentTarget)}
                    >
                      <MoreHorizontal size={15} aria-hidden="true" />
                    </button>
                  </ItemActions>
                </Item>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </ItemGroup>
      {!visible.length && (
        <div className="ia-empty" role="status">
          <Inbox size={18} aria-hidden="true" />
          <div>
            <h3>{requests.length ? "No items in this view." : "Nothing needs your attention."}</h3>
            <p>
              {requests.length
                ? "Choose another state to see outstanding items."
                : "Your recorded research requirements are up to date."}
            </p>
            {requests.length > 0 && (
              <button className="ia-text-action" onClick={() => setFilter("All")}>
                Show all items
                <ArrowRight size={12} />
              </button>
            )}
          </div>
        </div>
      )}
      {visible.length > 4 && (
        <footer className="ia-inbox-footer">
          <span role="status">
            {showAll ? visible.length : 4} of {visible.length} items
          </span>
          <button className="ia-text-action" onClick={onShowAll}>
            {showAll ? "Show fewer" : `View all ${visible.length} items`}
            <ChevronRight size={12} aria-hidden="true" />
          </button>
        </footer>
      )}
      <Sheet
        open={!!peek}
        onOpenChange={(value) => {
          if (!value) setPeek(null);
        }}
        modal={mobile}
      >
        <SheetContent
          className="rc-peek"
          showCloseButton={false}
          onInteractOutside={() => {
            restoreFocus.current = false;
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (!restoreFocus.current) return;
            if (opener.current?.isConnected) opener.current.focus({ preventScroll: true });
            else
              root.current
                ?.querySelector<HTMLElement>('[aria-pressed="true"]')
                ?.focus({ preventScroll: true });
          }}
        >
          <SheetHeader className="rc-peek-header">
            <div>
              <SheetTitle>{peek?.title || "Research details"}</SheetTitle>
              <SheetClose className="rc-close" aria-label="Close research inspector">
                <X size={18} />
              </SheetClose>
            </div>
            <SheetDescription>
              {workspace.demoLabel
                ? workspace.demoLabel
                : peek?.kind === "request"
                  ? "Inspect the dependency and continue the affected research."
                  : "Saved research, requirements and recorded changes."}
            </SheetDescription>
          </SheetHeader>
          <div className="rc-peek-body">
            {request ? (
              <RequestDetails key={request.id} request={request} onOpen={open} />
            ) : investigation ? (
              <InvestigationDetails
                key={investigation.id}
                item={investigation}
                onOpen={open}
                onHistory={() => history(investigation.id)}
              />
            ) : peek?.kind === "request" ? (
              <div className="rc-resolved" role="status">
                <Check size={21} />
                <h3>{saved ? "Requirement satisfied" : "Update has not been saved"}</h3>
                <p>
                  {saved
                    ? "The underlying research condition has been updated. Readiness and affected requests now reflect the change."
                    : error || "Retry saving before continuing."}
                </p>
                <SheetClose className="rc-primary">
                  Back to research activity
                  <ArrowRight size={14} />
                </SheetClose>
              </div>
            ) : (
              <p>This investigation is no longer available.</p>
            )}
          </div>
          {investigation && (
            <footer className="rc-peek-footer">
              <span>
                {investigation.plan.branches.length} branches · {investigation.plan.sources.length}{" "}
                sources
              </span>
              <button
                className="rc-primary"
                onClick={() =>
                  open({
                    investigationId: investigation.id,
                    view: investigation.plan.branches.length ? "Research Plan" : "Brief",
                  })
                }
              >
                {investigation.plan.branches.length ? "Open research plan" : "Resume investigation"}
                <ArrowRight size={14} />
              </button>
            </footer>
          )}
        </SheetContent>
      </Sheet>
    </section>
  );
}
