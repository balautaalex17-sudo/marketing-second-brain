"use client";
import { deliveryReferences } from "@/lib/delivery/model";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { IntelligenceWorkspace } from "../intelligence/workspace";
import { strategyTitles, workspaceDestinationHref } from "@/lib/operator/workspace-navigation";
import { Badge, Button, Dialog, Empty, Icon, Search } from "../intelligence/primitives";
import { keepDialogFocus } from "../dialog-focus";
import {
  approvedChoice,
  applyStrategyCommand,
  blockers,
  commitmentStatus,
  executionState,
  staleDecisions,
  strategySentence,
  summary,
} from "@/lib/strategy/model";
import {
  decisionStates,
  fields,
  sections,
  sectionNames,
  strategySchema,
  type Priority,
  type Reference,
  type SaveStrategy,
  type StrategyCommand,
  type StrategyView,
} from "@/lib/strategy/contracts";
import { StrategyEditor, type Editor } from "./editor";
import { blankPlan } from "@/lib/execution/demo";
import { applyCommand } from "@/lib/execution/workflow";
import { researchReferences, researchHref } from "@/lib/research/model";

const tabs = ["Focus", "Direction", "Bottlenecks", "Priorities", "Roadmap"];
const storageKey = "operator-strategy-preview-v1";
const show = (value?: string | null) => value || "Not set";
export function Status({ value }: { value: string }) {
  const tone = /approved|completed|reviewed|supported/i.test(value)
    ? "green"
    : /blocked|review|provisional|needs|pending/i.test(value)
      ? "amber"
      : /progress/i.test(value)
        ? "blue"
        : "neutral";
  return <Badge tone={tone}>{value}</Badge>;
}
export function EvidenceLinks({ ids, references }: { ids: string[]; references: Reference[] }) {
  if (!ids.length) return <p className="sp-muted">No evidence linked yet.</p>;
  return (
    <ul className="sp-evidence">
      {ids.map((id) => {
        const r = references.find((r) => r.id === id);
        return (
          <li key={id}>
            {r ? (
              <>
                <Link href={r.href}>
                  <Icon name="document" />
                  {r.title}
                </Link>
                <small>{r.kind}</small>
              </>
            ) : (
              <span>Linked record is unavailable. Review required.</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
function Detail({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="sp-detail">
      <h3>{title}</h3>
      {children}
    </section>
  );
}
export function Inspector({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  }, [close]);
  useEffect(() => {
    const panel = ref.current;
    const media = window.matchMedia("(max-width: 1150px)");
    const display = () => {
      panel?.close();
      if (media.matches) panel?.showModal();
      else panel?.show();
      panel?.focus({ preventScroll: true });
    };
    display();
    media.addEventListener("change", display);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog.in-dialog[open]")) {
        e.preventDefault();
        closeRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      media.removeEventListener("change", display);
      panel?.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      className="sp-inspector"
      tabIndex={-1}
      aria-label={`${title} details`}
      onKeyDown={(event) => {
        if (window.matchMedia("(max-width: 1150px)").matches) keepDialogFocus(event);
      }}
    >
      <header>
        <h2>{title}</h2>
        <Button icon="close" aria-label="Close details" onClick={close} />
      </header>
      {children}
    </dialog>
  );
}
export function StrategyWorkspace({
  initial,
  save,
}: {
  initial: StrategyView;
  save?: SaveStrategy;
}) {
  const params = useSearchParams();
  const pathname = usePathname();
  const [state, setState] = useState(initial.state);
  const [execution, setExecution] = useState(initial.execution);
  const references = deliveryReferences(
    state,
    execution,
    researchReferences(state, initial.references, initial.sample),
    initial.sample,
  );
  const [editor, setEditor] = useState<Editor | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [ready, setReady] = useState(!initial.sample);
  const [comparison, setComparison] = useState(false);
  const [selectedRows, setSelectedRows] = useState<string[]>([]);
  const lastTrigger = useRef<HTMLElement | null>(null);
  const content = useRef<HTMLDivElement>(null);
  const scrolls = useRef<Record<string, number>>({});
  const requestedTab = params.get("tab") || "focus";
  const tab = tabs.find((t) => t.toLowerCase() === requestedTab) ?? "Focus";
  const savedCycle =
    state.cycles.find((c) => c.id === params.get("cycle")) ??
    (params.has("cycle") ? undefined : state.cycles[0]);
  const stale = savedCycle ? staleDecisions(savedCycle, references) : [];
  const cycle = savedCycle
    ? {
        ...savedCycle,
        priorities: savedCycle.priorities.map((p) =>
          stale.includes(p.id) ? { ...p, reviewRequired: true } : p,
        ),
      }
    : undefined;
  const selected = params.get("selected");
  const filter = params.get("filter") || "All";
  const query = params.get("q") || "";
  const sort = params.get("sort") || "recommended";
  const data = cycle && summary(cycle, execution, references, initial.actor.id);
  const priorities = cycle?.priorities ?? [];
  const priority = priorities.find(
    (p) => selected === `priority:${p.id}` || selected === `initiative:${p.id}`,
  );
  const choiceId = sections.find((s) => selected === `choice:${s}`);
  const current = choiceId && cycle ? approvedChoice(cycle, choiceId) : undefined;
  const draft = cycle?.drafts.find((d) => d.id === choiceId);
  const stage =
    cycle?.stages.find((s) => s.id === (params.get("stage") || cycle.mainStageId)) ??
    cycle?.stages[0];
  const selectedStage = cycle?.stages.find((s) => selected === `stage:${s.id}`);
  const cause = cycle?.stages.flatMap((s) => s.causes).find((c) => selected === `cause:${c.id}`);
  const hasInspector = Boolean(selected && cycle);
  const readOnly = initial.readOnly || pending || !ready;
  const reviewer = ["owner", "admin"].includes(initial.actor.role);
  const memory = initial.sample
    ? "/preview/intelligence"
    : `/app/businesses/${initial.state.businessId}/memory`;
  const executionHref = (id: string) =>
    initial.sample
      ? `/preview/delivery?tab=work&selected=${encodeURIComponent(id)}${cycle ? `&cycle=${cycle.id}` : ""}`
      : `/app/businesses/${initial.state.businessId}/delivery?tab=work&selected=${encodeURIComponent(id)}`;
  const investigationHref = (id: string) => {
    const question = cycle?.research?.find((r) => r.executionId === id);
    return question && cycle
      ? researchHref(initial.sample ? undefined : state.businessId, cycle.id, question)
      : executionHref(id);
  };
  useEffect(() => {
    if (!initial.sample) return;
    queueMicrotask(() => {
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved) {
          const value = JSON.parse(saved);
          const parsed = strategySchema.parse(value.state);
          if (parsed.businessId !== "sample" || parsed.tenantId !== "sample")
            throw new Error("Wrong sample scope");
          setState(parsed);
          setExecution(value.execution ?? []);
        }
      } catch {
        setError(
          "The saved sample could not load. Reset the sample to start again; no business records are affected.",
        );
      }
      setReady(true);
    });
  }, [initial.sample]);
  useEffect(() => {
    content.current?.scrollTo({ top: scrolls.current[tab] ?? 0 });
  }, [tab]);
  function url(values: Record<string, string | null>) {
    const next = new URLSearchParams(params);
    Object.entries(values).forEach(([key, value]) =>
      value === null ? next.delete(key) : next.set(key, value),
    );
    return `${pathname}?${next}`;
  }
  function navigate(values: Record<string, string | null>, replace = false) {
    window.history[replace ? "replaceState" : "pushState"](null, "", url(values));
  }
  function select(id: string, nextTab?: string) {
    lastTrigger.current = document.activeElement as HTMLElement;
    navigate({ selected: id, ...(nextTab ? { tab: nextTab.toLowerCase() } : {}) });
  }
  function close() {
    navigate({ selected: null });
    requestAnimationFrame(() =>
      lastTrigger.current?.isConnected
        ? lastTrigger.current.focus({ preventScroll: true })
        : content.current?.focus({ preventScroll: true }),
    );
  }
  async function mutate(command: StrategyCommand) {
    if (pending || initial.readOnly) return false;
    setPending(true);
    setError("");
    setNotice("");
    try {
      let result;
      if (initial.sample) {
        const stored = localStorage.getItem(storageKey);
        if (stored && JSON.parse(stored).state.revision !== state.revision)
          throw new Error("This sample changed in another tab. Reload before saving.");
        let nextExecution = execution;
        let linked = "";
        const operation = crypto.randomUUID();
        const at = new Date().toISOString();
        if (command.type === "prepare" || command.type === "investigate") {
          const target = command.type === "prepare" ? command.id : command.target;
          const p = cycle?.priorities.find((p) => p.id === target);
          linked =
            (command.type === "prepare"
              ? p?.commitment?.executionId
              : cycle?.investigations[target]) || crypto.randomUUID();
          if (!execution.some((r) => r.id === linked)) {
            const plan = blankPlan("demo");
            plan.methodology = command.type === "investigate" ? "exploratory" : "operational_check";
            plan.title = command.type === "prepare" ? p!.title : command.question;
            plan.objective = p?.outcome || "Resolve the linked uncertainty";
            plan.decisionId = `strategy:${cycle?.id}:${target}`;
            nextExecution = [
              ...execution,
              applyCommand(
                null,
                {
                  type: "create",
                  workType:
                    command.type === "prepare" ? "operational_verification" : "research_study",
                  plan,
                },
                { ...initial.actor, mode: "demo" },
                linked,
                operation,
                at,
              ),
            ];
          }
        }
        const next = applyStrategyCommand(
          state,
          cycle?.id ?? "",
          command,
          initial.actor,
          references,
          execution,
          at,
          operation,
          linked,
        );
        localStorage.setItem(storageKey, JSON.stringify({ state: next, execution: nextExecution }));
        result = { state: next, execution: nextExecution };
      } else {
        if (!save) throw new Error("Planning persistence is unavailable.");
        result = await save(cycle?.id ?? "", state.revision, command);
      }
      if (result.error || !result.state)
        throw new Error(result.error || "The change was not saved.");
      setState(result.state);
      if (result.execution) setExecution(result.execution);
      if (command.type === "cycle")
        navigate({ cycle: result.state.cycles.at(-1)!.id, tab: "direction", selected: null });
      setNotice(
        initial.sample ? "Saved in this browser's sample workspace." : "Saved to your workspace.",
      );
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "The change could not be saved.");
      return false;
    } finally {
      setPending(false);
    }
  }
  const edit = (value: Editor) => {
    setError("");
    setEditor(value);
  };
  const refs = (ids: string[]) => <EvidenceLinks ids={ids} references={references} />;
  const openPriority = (p: Priority, initiative = false) =>
    select(
      `${initiative ? "initiative" : "priority"}:${p.id}`,
      initiative ? "Roadmap" : "Priorities",
    );
  const history = (target: string) => (
    <details className="sp-history">
      <summary>Decision history</summary>
      {cycle?.events
        .filter(
          (e) =>
            e.target === target ||
            (target.startsWith("initiative:") &&
              e.target === target.replace("initiative:", "priority:")),
        )
        .reverse()
        .map((event) => (
          <article key={event.id}>
            <strong>{event.detail}</strong>
            <small>
              {new Date(event.at).toLocaleString()} · {event.actor} · Strategy v
              {event.strategyVersion}
            </small>
            {refs(event.evidenceIds)}
          </article>
        ))}
    </details>
  );
  const detailTitle = choiceId
    ? sectionNames[choiceId]
    : priority?.title ||
      cause?.title ||
      selectedStage?.title ||
      (selected?.startsWith("execution:") ? "Linked sample work" : "Record unavailable");
  const drawer = hasInspector && (
    <Inspector key={selected} title={detailTitle} close={close}>
      {choiceId && (
        <>
          <Detail title="Current approved choice">
            {current ? (
              <>
                <Status value={`Approved · version ${current.version}`} />
                <dl className="sp-definition">
                  {fields[choiceId].map((field) => (
                    <div key={field}>
                      <dt>{field}</dt>
                      <dd>{show(current.values[field])}</dd>
                    </div>
                  ))}
                </dl>
              </>
            ) : (
              <p>No approved choice yet.</p>
            )}
          </Detail>
          <Detail title="Why this choice?">{show(current?.rationale)}</Detail>
          <Detail title="Evidence, assumptions & questions">
            {refs(current?.evidenceIds ?? [])}
            <Link href={`${memory}?section=gaps`}>
              Open unanswered questions <Icon name="arrow" />
            </Link>
          </Detail>
          <Detail title="Alternatives considered">{show(current?.alternatives)}</Detail>
          <Detail title="Downstream effects">
            <p>
              Changes to the strategy require review of {data!.commitments.length} approved
              commitment{data!.commitments.length === 1 ? "" : "s"}. Active work retains its
              recorded scope.
            </p>
            {data!.commitments.map((p) => (
              <button className="sp-link" key={p.id} onClick={() => openPriority(p, true)}>
                {p.title}
              </button>
            ))}
          </Detail>
          {draft && (
            <Detail title={`Proposed version ${draft.version}`}>
              <p>{draft.values[fields[choiceId][0]]}</p>
              <Button
                disabled={readOnly}
                onClick={() => edit({ type: "reviewDraft", section: choiceId })}
              >
                Review proposed changes
              </Button>
            </Detail>
          )}
          <Button
            primary
            disabled={readOnly}
            onClick={() => edit({ type: "choice", section: choiceId })}
          >
            {current ? "Edit choice" : "Draft this choice"}
          </Button>
          {history(`choice:${choiceId}`)}
        </>
      )}
      {(cause || selectedStage) && (
        <>
          <Status value={cause ? "Possible contributor" : selectedStage!.assessment} />
          <Detail title="Observed">
            <p>{show(cause?.observation || selectedStage?.observation)}</p>
          </Detail>
          <Detail title={cause ? "Rationale" : "Metric definition"}>
            <p>{show(cause?.rationale || selectedStage?.definition)}</p>
            {selectedStage && (
              <p className="sp-muted">
                {show(selectedStage.window)} · measured {show(selectedStage.measuredAt)}
              </p>
            )}
          </Detail>
          <Detail title="Original evidence & uncertainty">
            {refs((cause || selectedStage)!.evidenceIds)}
          </Detail>
          {cause && (
            <>
              <Detail title="Counter-evidence">{refs(cause.opposingIds ?? [])}</Detail>
              <Detail title="Alternative explanations">
                <p>{show(cause.alternatives)}</p>
              </Detail>
            </>
          )}
          <Detail title="What would change this diagnosis?">
            <p>{show((cause || selectedStage)!.checks)}</p>
          </Detail>
          <Detail title="Affected priorities">
            {priorities
              .filter(
                (p) =>
                  p.stageId ===
                  (selectedStage?.id ||
                    cycle!.stages.find((s) => s.causes.some((c) => c.id === cause?.id))?.id),
              )
              .map((p) => (
                <button key={p.id} className="sp-link" onClick={() => openPriority(p)}>
                  {p.title}
                </button>
              ))}
          </Detail>
          <div className="sp-actions">
            <Button
              primary
              disabled={readOnly}
              onClick={() =>
                edit({
                  type: "propose",
                  stageId: selectedStage?.id || stage?.id,
                  causeId: cause?.id,
                })
              }
            >
              Propose response
            </Button>
            {cycle!.investigations[(cause || selectedStage)!.id] ? (
              <Link
                className="in-button"
                href={investigationHref(cycle!.investigations[(cause || selectedStage)!.id])}
              >
                Open investigation
              </Link>
            ) : (
              <Button
                disabled={readOnly}
                onClick={() => edit({ type: "investigate", id: (cause || selectedStage)!.id })}
              >
                Create investigation
              </Button>
            )}
          </div>
          {selectedStage && (
            <Button
              disabled={readOnly}
              onClick={() => edit({ type: "stage", id: selectedStage.id })}
            >
              Edit observation
            </Button>
          )}
        </>
      )}
      {priority && !selected?.startsWith("initiative:") && (
        <>
          <Status value={priority.state} />
          {priority.reviewRequired && (
            <p className="sp-callout">Supporting context changed. Review this decision.</p>
          )}
          <Detail title="What is proposed?">
            <p>{priority.outcome}</p>
          </Detail>
          <Detail title="Why now?">
            <p>{show(priority.why)}</p>
          </Detail>
          <Detail title="Outcome & measurement">
            <p>{show(priority.measurement)}</p>
          </Detail>
          <Detail title="Evidence & unresolved assumptions">
            <p>{show(priority.evidenceAssessment)}</p>
            {refs(priority.evidenceIds)}
          </Detail>
          <Detail title="Expected impact · estimate">
            <p>{show(priority.impact)}</p>
          </Detail>
          <dl className="sp-definition">
            <div>
              <dt>Effort</dt>
              <dd>{show(priority.effort)}</dd>
            </div>
            <div>
              <dt>Cost</dt>
              <dd>{show(priority.cost)}</dd>
            </div>
            <div>
              <dt>Time to learn</dt>
              <dd>{show(priority.timeToLearn)}</dd>
            </div>
            <div>
              <dt>Capacity</dt>
              <dd>
                {data!.now.length} allocated / {cycle!.capacity ?? "not set"}
              </dd>
            </div>
          </dl>
          <Detail title="Dependencies & unlocks">
            {priority.dependencies.length ? (
              priority.dependencies.map((id) => (
                <button key={id} className="sp-link" onClick={() => select(`priority:${id}`)}>
                  {cycle!.priorities.find((p) => p.id === id)?.title ?? "Unavailable dependency"}
                </button>
              ))
            ) : (
              <p>No linked dependency.</p>
            )}
            <p>{show(priority.prerequisites)}</p>
            {priorities
              .filter((p) => p.dependencies.includes(priority.id))
              .map((p) => (
                <button key={p.id} className="sp-link" onClick={() => openPriority(p)}>
                  Unlocks: {p.title}
                </button>
              ))}
          </Detail>
          <Detail title="Alternatives & trade-offs">
            <p>{show(priority.alternatives)}</p>
            <p>{show(priority.tradeoffs)}</p>
          </Detail>
          {priority.reason && (
            <Detail title="Saved decision">
              <p>{priority.reason}</p>
              {priority.reconsider && (
                <p>Reconsider: {priority.reconsider}. This condition is checked manually.</p>
              )}
            </Detail>
          )}
          <div className="sp-actions">
            <Button
              primary
              disabled={readOnly || !reviewer}
              onClick={() => edit({ type: "decide", id: priority.id, decision: "Approved" })}
            >
              {priority.state === "Approved" ? "Review approval" : "Approve"}
            </Button>
            {priority.commitment && (
              <Button onClick={() => openPriority(priority, true)}>Open Roadmap</Button>
            )}
            {!priority.commitment && (
              <>
                <Button
                  disabled={readOnly || !reviewer}
                  onClick={() => edit({ type: "decide", id: priority.id, decision: "Deferred" })}
                >
                  Defer
                </Button>
                <Button
                  disabled={readOnly || !reviewer}
                  onClick={() => edit({ type: "decide", id: priority.id, decision: "Rejected" })}
                >
                  Reject
                </Button>
                <Button
                  disabled={readOnly || !reviewer}
                  onClick={() =>
                    edit({ type: "decide", id: priority.id, decision: "Ready to decide" })
                  }
                >
                  Mark ready to decide
                </Button>
              </>
            )}
          </div>
          {priority.investigationId ? (
            <Link className="sp-link" href={investigationHref(priority.investigationId)}>
              Open linked investigation
            </Link>
          ) : (
            <Button
              disabled={readOnly}
              onClick={() => edit({ type: "investigate", id: priority.id })}
            >
              Request evidence
            </Button>
          )}
          {!reviewer && (
            <p className="sp-muted">An owner or admin must approve, defer or reject.</p>
          )}
          {history(`priority:${priority.id}`)}
        </>
      )}
      {priority?.commitment && selected?.startsWith("initiative:") && (
        <>
          <Status value={commitmentStatus(cycle!, priority, execution)} />
          <Detail title="Approved commitment">
            <button className="sp-link" onClick={() => openPriority(priority)}>
              Open related priority and approval
            </button>
            <p>{priority.outcome}</p>
            <p>
              Strategy v{priority.strategyVersion} · {priority.commitment.horizon}
            </p>
          </Detail>
          <Detail title="Owner & resource estimate">
            <p>{priority.commitment.owner || "Unassigned"}</p>
            <p>{show(priority.effort)}</p>
            <Button disabled={readOnly} onClick={() => edit({ type: "details", id: priority.id })}>
              Edit owner & checkpoint
            </Button>
          </Detail>
          <Detail title="Dependencies">
            {blockers(cycle!, priority, execution).length ? (
              <ul>
                {blockers(cycle!, priority, execution).map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            ) : (
              <p>No unresolved dependency.</p>
            )}
            {priority.dependencies.map((id) => (
              <button className="sp-link" key={id} onClick={() => select(`initiative:${id}`)}>
                {cycle!.priorities.find((p) => p.id === id)?.title}
              </button>
            ))}
            {priority.prerequisites && !priority.prerequisitesResolved && (
              <Button
                disabled={readOnly}
                onClick={() => edit({ type: "resolve", id: priority.id })}
              >
                Resolve prerequisites
              </Button>
            )}
          </Detail>
          <Detail title="Planning horizon">
            <p>{show(priority.commitment.condition)}</p>
            <div className="sp-actions">
              {["Now", "Next", "Later"]
                .filter((h) => h !== priority.commitment!.horizon)
                .map((h) => (
                  <Button
                    key={h}
                    disabled={readOnly}
                    onClick={() =>
                      edit({
                        type: "move",
                        id: priority.id,
                        horizon: h as "Now" | "Next" | "Later",
                      })
                    }
                  >
                    Move to {h}
                  </Button>
                ))}
            </div>
          </Detail>
          <Detail title="Decision checkpoint">
            <p>{show(priority.commitment.checkpoint)}</p>
            <p>{show(priority.commitment.checkpointDate)}</p>
            <p>{show(priority.commitment.checkpointDecision)}</p>
          </Detail>
          <Detail title="Execution & results">
            {priority.commitment.executionId ? (
              <Link
                className="in-button in-primary"
                href={executionHref(priority.commitment.executionId)}
              >
                Open in Execution <Icon name="arrow" />
              </Link>
            ) : (
              <>
                <p>No execution record linked yet.</p>
                <Button
                  primary
                  disabled={readOnly}
                  onClick={() => mutate({ type: "prepare", id: priority.id })}
                >
                  Prepare in Execution
                </Button>
              </>
            )}
            <p className="sp-muted">Preparing a draft does not start work, publish or spend.</p>
            {executionState(priority, execution) !== "Completed" &&
              !priority.commitment.executionId && (
                <Button
                  disabled={readOnly}
                  onClick={() => edit({ type: "complete", id: priority.id })}
                >
                  Record implementation completed
                </Button>
              )}
            {executionState(priority, execution) === "Completed" && (
              <>
                <p>
                  <Status
                    value={
                      priority.commitment.outcomeReview === "Reviewed"
                        ? "Outcome reviewed"
                        : "Outcome review pending"
                    }
                  />
                </p>
                <p>{show(priority.commitment.outcome)}</p>
                <Button
                  disabled={readOnly || !reviewer}
                  onClick={() => edit({ type: "review_outcome", id: priority.id })}
                >
                  Review outcome
                </Button>
              </>
            )}
          </Detail>
          {history(`initiative:${priority.id}`)}
        </>
      )}
      {selected?.startsWith("execution:") &&
        (() => {
          const work = execution.find((e) => `execution:${e.id}` === selected);
          return work ? (
            <>
              <Status value={work.state} />
              <Detail title="Linked research or execution draft">
                <h3>{work.versions.at(-1)!.plan.title}</h3>
                <p>{work.versions.at(-1)!.plan.objective}</p>
                <p>{work.versions.at(-1)!.plan.decisionId}</p>
              </Detail>
              <p>
                This sample shows the saved draft. The connected workspace opens the existing Create
                & test workflow for reviews, execution, results and learnings.
              </p>
            </>
          ) : (
            <p>The linked record is unavailable.</p>
          );
        })()}
      {!choiceId &&
        !priority &&
        !cause &&
        !selectedStage &&
        !selected?.startsWith("execution:") && (
          <p>
            This record is not available in the selected cycle. Close details or choose another
            cycle.
          </p>
        )}
    </Inspector>
  );
  return (
    <IntelligenceWorkspace
      initialModel={initial.context}
      planning={
        <>
          <header className="sp-header">
            <div>
              <h1>{strategyTitles[tab.toLowerCase() as keyof typeof strategyTitles]}</h1>
              <p>Set direction and priorities for the current planning cycle.</p>
            </div>
            <div className="sp-cycle">
              <Icon name="calendar" />
              <select
                aria-label="Planning cycle"
                value={cycle?.id ?? ""}
                onChange={(e) => {
                  setSelectedRows([]);
                  navigate({ cycle: e.target.value, selected: null, stage: null });
                }}
              >
                <option value="" disabled>
                  {state.cycles.length ? "Choose a cycle" : "No planning cycle"}
                </option>
                {state.cycles.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
              <Button
                aria-label="Planning cycle settings"
                icon="sliders"
                disabled={readOnly}
                onClick={() => edit({ type: cycle ? "settings" : "cycle" })}
              />
            </div>
          </header>
          {["Direction", "Bottlenecks"].includes(tab) && (
            <nav className="ws-context-views" aria-label="Direction views">
              {(["direction", "bottlenecks"] as const).map((view) => (
                <Link
                  key={view}
                  href={workspaceDestinationHref(
                    { id: view, label: strategyTitles[view], route: "strategy", view },
                    initial.sample ? undefined : state.businessId,
                    params.get("cycle") ?? cycle?.id,
                  )}
                  aria-current={tab.toLowerCase() === view ? "page" : undefined}
                >
                  {strategyTitles[view]}
                </Link>
              ))}
            </nav>
          )}
          {initial.sample && (
            <div className="sp-sample">
              <span>Sample workspace · illustrative data · saved only in this browser</span>
              <button onClick={() => edit({ type: "reset" })}>Reset sample</button>
            </div>
          )}
          {initial.unavailable && (
            <div className="sp-callout" role="alert">
              {initial.unavailable}
            </div>
          )}
          {initial.readOnly && !initial.unavailable && (
            <div className="sp-callout">
              Read-only workspace. Saved records remain available for inspection.
            </div>
          )}
          {error && !editor && (
            <div className="sp-error" role="alert">
              {error}
              <Button onClick={() => window.location.reload()}>Reload</Button>
            </div>
          )}
          {notice && (
            <div className="sp-notice" role="status">
              {notice}
              <Button
                icon="close"
                aria-label="Dismiss saved notification"
                onClick={() => setNotice("")}
              />
            </div>
          )}
          <div className={`sp-layout ${hasInspector ? "sp-selected" : ""}`}>
            <div
              ref={content}
              tabIndex={-1}
              className="sp-main"
              aria-busy={pending || !ready}
              onScroll={(event) => {
                scrolls.current[tab] = event.currentTarget.scrollTop;
              }}
            >
              {!ready ? (
                <p role="status">Loading saved sample…</p>
              ) : !cycle ? (
                <Empty
                  title={
                    state.cycles.length
                      ? "Planning cycle unavailable"
                      : "Give your next cycle a clear direction"
                  }
                >
                  <span>
                    {state.cycles.length
                      ? "Choose an available planning cycle above."
                      : "Start with a goal and the choices that support it. Your focus, priorities and roadmap will grow from those decisions."}
                  </span>
                  <Button primary disabled={readOnly} onClick={() => edit({ type: "cycle" })}>
                    Create planning cycle
                  </Button>
                </Empty>
              ) : (
                <>
                  {tab === "Focus" && (
                    <div className="sp-focus">
                      <div>
                        <section className="sp-objective">
                          <h2>{data!.goal?.values.Outcome || "Choose what matters this cycle"}</h2>
                          <p>
                            {data!.goal?.values.Explanation ||
                              "Start in Direction. Define an outcome before committing your team's capacity."}
                          </p>
                          {data!.goal && (
                            <div className="sp-metrics">
                              {["Baseline", "Target"].map((f) => (
                                <div key={f}>
                                  <strong>
                                    {data!.goal!.values["Metric definition"]
                                      ? show(data!.goal!.values[f])
                                      : "Not measured"}
                                  </strong>
                                  <span>{f}</span>
                                </div>
                              ))}
                            </div>
                          )}
                          {data!.goal?.values["Measurement status"] && (
                            <p className="sp-muted">{data!.goal.values["Measurement status"]}</p>
                          )}
                          <button
                            className="sp-link"
                            onClick={() => select("choice:goal", "Direction")}
                          >
                            Review goal in Direction <Icon name="arrow" />
                          </button>
                        </section>
                        <div className="sp-state-strip">
                          <div>
                            <span>Main bottleneck</span>
                            <button
                              onClick={() =>
                                data!.main
                                  ? select(`stage:${data!.main.id}`, "Bottlenecks")
                                  : navigate({ tab: "bottlenecks", selected: null })
                              }
                            >
                              {data!.main?.title || "Not assessed"}
                            </button>
                            <small>{data!.main?.assessment || "No diagnosis yet"}</small>
                          </div>
                          <div>
                            <span>Current commitment</span>
                            {data!.now[0] ? (
                              <button onClick={() => openPriority(data!.now[0], true)}>
                                {data!.now[0].title}
                              </button>
                            ) : (
                              <strong>None allocated</strong>
                            )}
                            <small>
                              {data!.now[0]
                                ? executionState(data!.now[0], execution)
                                : "Review priorities to begin"}
                            </small>
                          </div>
                          <div>
                            <span>Next checkpoint</span>
                            {data!.checkpoints[0] ? (
                              <button onClick={() => openPriority(data!.checkpoints[0], true)}>
                                {data!.checkpoints[0].commitment!.checkpoint}
                              </button>
                            ) : (
                              <strong>Not scheduled</strong>
                            )}
                            <small>{data!.checkpoints[0]?.commitment!.checkpointDate}</small>
                          </div>
                          <div>
                            <span>Roadmap · Now</span>
                            <button onClick={() => navigate({ tab: "roadmap", selected: null })}>
                              {data!.now.length} allocated · {data!.blocked} blocked
                            </button>
                            <small>{data!.inProgress} in progress</small>
                          </div>
                        </div>
                        <section className="sp-section">
                          <div className="sp-section-title">
                            <h3>Needs your attention</h3>
                            <span>
                              {data!.attention.length +
                                cycle.drafts.length +
                                stale.filter((id) => !data!.attention.some((p) => p.id === id))
                                  .length}
                            </span>
                          </div>
                          <div className="sp-attention">
                            {cycle.drafts.map((d) => (
                              <article key={d.id}>
                                <div>
                                  <strong>
                                    Review {sectionNames[d.id].toLowerCase()} revision
                                  </strong>
                                  <p>The approved strategy stays unchanged until reviewed.</p>
                                </div>
                                <Status value="Needs review" />
                                <Button
                                  onClick={() => {
                                    select(`choice:${d.id}`, "Direction");
                                    edit({ type: "reviewDraft", section: d.id });
                                  }}
                                >
                                  Review
                                </Button>
                              </article>
                            ))}
                            {data!.attention.slice(0, 5).map((p) => (
                              <article key={p.id}>
                                <div>
                                  <strong>
                                    {p.reviewRequired ? `Review ${p.title.toLowerCase()}` : p.title}
                                  </strong>
                                  <p>
                                    {p.reviewRequired
                                      ? "Strategy or supporting context has changed."
                                      : show(p.why)}
                                  </p>
                                </div>
                                <Status value={p.reviewRequired ? "Needs review" : p.state} />
                                <Button onClick={() => openPriority(p)}>
                                  {p.state === "Ready to decide" ? "Decide" : "Review"}
                                  <Icon name="arrow" />
                                </Button>
                              </article>
                            ))}
                            {!data!.attention.length && !cycle.drafts.length && !stale.length && (
                              <p className="sp-muted">No outstanding decision requests.</p>
                            )}
                          </div>
                        </section>
                        <section className="sp-section">
                          <div className="sp-section-title">
                            <h3>Since your last review</h3>
                            <Button disabled={readOnly} onClick={() => mutate({ type: "review" })}>
                              Mark reviewed
                            </Button>
                          </div>
                          {data!.changes.length ? (
                            data!.changes
                              .slice(-5)
                              .reverse()
                              .map((event) => (
                                <div className="sp-change" key={event.id}>
                                  <Icon name="clock" />
                                  <button
                                    onClick={() =>
                                      event.target
                                        ? select(
                                            event.target,
                                            event.target.startsWith("choice:")
                                              ? "Direction"
                                              : event.target.startsWith("initiative:")
                                                ? "Roadmap"
                                                : event.target.startsWith("stage:")
                                                  ? "Bottlenecks"
                                                  : "Priorities",
                                          )
                                        : edit({ type: "history" })
                                    }
                                  >
                                    {event.detail}
                                  </button>
                                  <time>{new Date(event.at).toLocaleDateString()}</time>
                                </div>
                              ))
                          ) : (
                            <p className="sp-muted">No changes since your stored review point.</p>
                          )}
                          <button className="sp-link" onClick={() => edit({ type: "history" })}>
                            View decision history <Icon name="arrow" />
                          </button>
                        </section>
                      </div>
                      <aside className="sp-context">
                        <section>
                          <h3>Current cycle</h3>
                          <strong>{cycle.title}</strong>
                          <dl>
                            <div>
                              <dt>Strategy</dt>
                              <dd>Version {cycle.strategyVersion}</dd>
                            </div>
                            <div>
                              <dt>Capacity</dt>
                              <dd>{cycle.capacity ?? "Not set"} commitments</dd>
                            </div>
                            <div>
                              <dt>Next review</dt>
                              <dd>{show(cycle.nextReview)}</dd>
                            </div>
                          </dl>
                          <Button disabled={readOnly} onClick={() => edit({ type: "settings" })}>
                            Edit cycle
                          </Button>
                        </section>
                        <section>
                          <h3>Knowledge gaps</h3>
                          <p>{data!.gaps.length} recorded unanswered questions</p>
                          <p>
                            {initial.references.filter((r) => r.kind === "assumption").length}{" "}
                            assumptions in Context
                          </p>
                          <Link href={`${memory}?section=gaps`}>
                            Review missing evidence <Icon name="arrow" />
                          </Link>
                        </section>
                      </aside>
                    </div>
                  )}
                  {tab === "Direction" && (
                    <>
                      <section className="sp-strategy-sentence">
                        <h2>Strategy in one sentence</h2>
                        <p>{strategySentence(cycle)}</p>
                        <small>Generated from the approved choices below.</small>
                      </section>
                      {cycle.drafts.length > 0 && (
                        <div className="sp-callout">
                          {cycle.drafts.length} proposed revision
                          {cycle.drafts.length === 1 ? "" : "s"} awaiting review.{" "}
                          {cycle.drafts.map((d) => (
                            <button
                              className="sp-link"
                              key={d.id}
                              onClick={() => edit({ type: "reviewDraft", section: d.id })}
                            >
                              Review {sectionNames[d.id]}
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="sp-direction">
                        {sections.map((id) => {
                          const choice = approvedChoice(cycle, id);
                          return (
                            <section key={id} className={choiceId === id ? "sp-highlight" : ""}>
                              <button
                                className="sp-choice-label"
                                onClick={() => select(`choice:${id}`)}
                              >
                                {sectionNames[id]}
                                <Icon name="arrow" />
                              </button>
                              <div>
                                <button
                                  className="sp-choice-title"
                                  onClick={() => select(`choice:${id}`)}
                                >
                                  {choice?.values[fields[id][0]] ||
                                    `Define your ${sectionNames[id].toLowerCase()}`}
                                </button>
                                {choice ? (
                                  <dl
                                    className={`sp-choice-fields ${id === "goal" ? "sp-goal-fields" : ""}`}
                                  >
                                    {fields[id].slice(1).map((field) => (
                                      <div key={field}>
                                        <dt>{field}</dt>
                                        <dd>{show(choice.values[field])}</dd>
                                      </div>
                                    ))}
                                  </dl>
                                ) : (
                                  <p className="sp-muted">
                                    No approved choice. Select this section to draft one.
                                  </p>
                                )}
                              </div>
                              {cycle.drafts.some((d) => d.id === id) && (
                                <Status value="Draft revision" />
                              )}
                            </section>
                          );
                        })}
                      </div>
                      <button className="sp-link" onClick={() => edit({ type: "history" })}>
                        View decision history <Icon name="arrow" />
                      </button>
                    </>
                  )}
                  {tab === "Bottlenecks" && (
                    <>
                      {data!.main ? (
                        <div className="sp-constraint">
                          <div>
                            <h2>Main constraint: {data!.main.title}</h2>
                            <p>{data!.main.observation}</p>
                          </div>
                          <Status value={data!.main.assessment} />
                        </div>
                      ) : (
                        <div className="sp-constraint">
                          <div>
                            <h2>No constraint identified yet</h2>
                            <p>
                              Record observations or import a saved diagnosis before making a causal
                              claim.
                            </p>
                          </div>
                        </div>
                      )}
                      <div className="sp-section-title">
                        <h3>Business journey</h3>
                        <Button
                          disabled={readOnly}
                          icon="plus"
                          onClick={() => edit({ type: "stage" })}
                        >
                          Add stage
                        </Button>
                      </div>
                      <p className="sp-muted">
                        A journey overview. Stages may use different cohorts and denominators.
                      </p>
                      <div className="sp-journey">
                        {cycle.stages.map((s) => (
                          <button
                            key={s.id}
                            aria-pressed={stage?.id === s.id}
                            onClick={() => navigate({ stage: s.id, selected: `stage:${s.id}` })}
                          >
                            <strong>{s.title}</strong>
                            <b>{s.value || "Not measured"}</b>
                            <small>{s.metric || "Metric not defined"}</small>
                            <Status value={s.assessment} />
                          </button>
                        ))}
                      </div>
                      {stage ? (
                        <div className="sp-diagnosis">
                          <section>
                            <h2>{stage.title} diagnosis</h2>
                            <h3>Observed</h3>
                            <p>{show(stage.observation)}</p>
                            <p className="sp-muted">
                              {show(stage.definition)} · {show(stage.window)}
                            </p>
                            <h3>Possible contributors</h3>
                            {stage.causes.length ? (
                              stage.causes.map((c) => (
                                <button
                                  className="sp-cause-row"
                                  key={c.id}
                                  onClick={() => select(`cause:${c.id}`)}
                                >
                                  <strong>{c.title}</strong>
                                  <span>Hypothesis · {c.evidenceIds.length} linked records</span>
                                  <Icon name="arrow" />
                                </button>
                              ))
                            ) : (
                              <p className="sp-muted">
                                No possible contributors recorded. Missing data is not evidence of
                                health.
                              </p>
                            )}
                            <h3>Cause view</h3>
                            <details className="sp-tree" open>
                              <summary>{stage.title} · proposed relationships</summary>
                              <ul>
                                {stage.causes.map((c) => (
                                  <li key={c.id}>
                                    <button onClick={() => select(`cause:${c.id}`)}>
                                      {c.title}
                                    </button>
                                    <small>Possible contributor</small>
                                  </li>
                                ))}
                              </ul>
                            </details>
                          </section>
                          <section>
                            <h3>Diagnosis support</h3>
                            {refs(stage.evidenceIds)}
                            <h3>What would change this diagnosis?</h3>
                            <p>{show(stage.checks)}</p>
                            <h3>Next investigation</h3>
                            <p>
                              {stage.causes[0]?.checks ||
                                "Define the highest-value uncertainty and its verification method."}
                            </p>
                            <div className="sp-actions">
                              <Button
                                primary
                                disabled={readOnly}
                                onClick={() => edit({ type: "propose", stageId: stage.id })}
                              >
                                Propose response <Icon name="arrow" />
                              </Button>
                              {cycle.investigations[stage.id] ? (
                                <Link
                                  className="in-button"
                                  href={investigationHref(cycle.investigations[stage.id])}
                                >
                                  Open investigation
                                </Link>
                              ) : (
                                <Button
                                  disabled={readOnly}
                                  onClick={() => edit({ type: "investigate", id: stage.id })}
                                >
                                  Create investigation
                                </Button>
                              )}
                              <Button
                                disabled={readOnly}
                                onClick={() => edit({ type: "stage", id: stage.id })}
                              >
                                Edit diagnosis
                              </Button>
                            </div>
                          </section>
                        </div>
                      ) : (
                        <Empty title="No journey stages recorded">
                          Use the actual journey of your business. Add a stage with its metric
                          definition, sources and uncertainty.
                        </Empty>
                      )}
                    </>
                  )}
                  {tab === "Priorities" && (
                    <>
                      <div className="sp-planning-strip">
                        <div>
                          <small>Current goal</small>
                          <strong>{data!.goal?.values.Outcome || "Not chosen"}</strong>
                        </div>
                        <div>
                          <small>Relevant bottleneck</small>
                          <strong>{data!.main?.title || "Not assessed"}</strong>
                        </div>
                        <div>
                          <small>Main constraint</small>
                          <strong>
                            {approvedChoice(cycle, "guardrails")?.values["Hard limits"] ||
                              "Not set"}
                          </strong>
                        </div>
                        <div>
                          <small>Capacity</small>
                          <strong>
                            {data!.now.length} / {cycle.capacity ?? "not set"} allocated
                          </strong>
                        </div>
                      </div>
                      <details className="sp-order">
                        <summary>Why this order?</summary>
                        <p>
                          {priorities.find((p) => p.orderReason)?.orderReason ||
                            "No recommendation order has been recorded. The list uses its saved creation order. Display sorting does not change it."}
                        </p>
                      </details>
                      <div className="sp-filters" role="group" aria-label="Decision state">
                        {["All", ...decisionStates].map((s) => (
                          <button
                            key={s}
                            aria-pressed={filter === s}
                            onClick={() => navigate({ filter: s })}
                          >
                            {s}
                            <span>{data!.counts[s]}</span>
                          </button>
                        ))}
                      </div>
                      <div className="sp-toolbar">
                        <Search
                          label="Search priorities"
                          placeholder="Search priorities…"
                          value={query}
                          onChange={(q) => navigate({ q: q || null }, true)}
                        />
                        <select
                          aria-label="Sort priorities"
                          value={sort}
                          onChange={(e) => navigate({ sort: e.target.value })}
                        >
                          <option value="recommended">Recommended order</option>
                          <option value="title">Title</option>
                          <option value="state">Decision state</option>
                          <option value="effort">Estimated effort</option>
                        </select>
                        <Button
                          disabled={selectedRows.length < 2 || selectedRows.length > 3}
                          onClick={() => setComparison(true)}
                        >
                          Compare ({selectedRows.length}/3)
                        </Button>
                        <Button
                          disabled={readOnly}
                          icon="plus"
                          onClick={() => edit({ type: "propose" })}
                        >
                          Add priority
                        </Button>
                      </div>
                      <div className="sp-table-wrap">
                        <table className="sp-table">
                          <thead>
                            <tr>
                              <th>
                                <span className="sr-only">Compare</span>
                              </th>
                              <th scope="col">Priority & intended outcome</th>
                              <th scope="col">Linked constraint</th>
                              <th scope="col">Evidence</th>
                              <th scope="col">Effort</th>
                              <th scope="col">Decision state</th>
                            </tr>
                          </thead>
                          <tbody>
                            {priorities
                              .filter(
                                (p) =>
                                  (filter === "All" || p.state === filter) &&
                                  `${p.title} ${p.outcome}`
                                    .toLowerCase()
                                    .includes(query.toLowerCase()),
                              )
                              .sort((a, b) =>
                                sort === "title"
                                  ? a.title.localeCompare(b.title)
                                  : sort === "state"
                                    ? a.state.localeCompare(b.state)
                                    : sort === "effort"
                                      ? a.effort.localeCompare(b.effort)
                                      : (a.rank ?? 9999) - (b.rank ?? 9999),
                              )
                              .map((p) => (
                                <tr
                                  key={p.id}
                                  className={priority?.id === p.id ? "sp-highlight" : ""}
                                >
                                  <td>
                                    <input
                                      type="checkbox"
                                      aria-label={`Compare ${p.title}`}
                                      checked={selectedRows.includes(p.id)}
                                      disabled={
                                        !selectedRows.includes(p.id) && selectedRows.length >= 3
                                      }
                                      onChange={() =>
                                        setSelectedRows((ids) =>
                                          ids.includes(p.id)
                                            ? ids.filter((id) => id !== p.id)
                                            : [...ids, p.id],
                                        )
                                      }
                                    />
                                  </td>
                                  <td>
                                    <button onClick={() => openPriority(p)}>
                                      {p.rank !== null && <span className="sp-rank">{p.rank}</span>}
                                      <span>
                                        <strong>{p.title}</strong>
                                        <small>{p.outcome}</small>
                                      </span>
                                    </button>
                                  </td>
                                  <td>
                                    {cycle.stages.find((s) => s.id === p.stageId)?.title ||
                                      "Cycle goal"}
                                    {blockers(cycle, p, execution).length > 0 && (
                                      <small>
                                        {blockers(cycle, p, execution).length} unresolved
                                        dependencies
                                      </small>
                                    )}
                                  </td>
                                  <td>
                                    <span>{p.evidenceAssessment || "Unassessed"}</span>
                                    <small>{p.evidenceIds.length} linked records</small>
                                  </td>
                                  <td>{show(p.effort)}</td>
                                  <td>
                                    <Status value={p.state} />
                                    {p.reviewRequired && <small>Review required</small>}
                                  </td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                      {!priorities.some(
                        (p) =>
                          (filter === "All" || p.state === filter) &&
                          `${p.title} ${p.outcome}`.toLowerCase().includes(query.toLowerCase()),
                      ) && (
                        <Empty title="No priorities match this view">
                          Add a candidate response or change the current filters.
                        </Empty>
                      )}
                      {initial.availableRuns.length > 0 && (
                        <div className="sp-section">
                          <h3>Saved reasoning</h3>
                          <p className="sp-muted">
                            Import existing recommendations and their recorded reasoning. No new AI
                            run is started.
                          </p>
                          {initial.availableRuns.map((r) => (
                            <div className="sp-import" key={r.id}>
                              <span>{r.title}</span>
                              <Button
                                disabled={readOnly}
                                onClick={() => mutate({ type: "import", runId: r.id })}
                              >
                                Import candidates
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                  {tab === "Roadmap" && (
                    <>
                      <div className="sp-section-title">
                        <div>
                          <h2>Roadmap</h2>
                          <p className="sp-muted">
                            Approved commitments, their dependencies, and the decisions ahead.
                          </p>
                        </div>
                      </div>
                      <div className="sp-planning-strip">
                        <div>
                          <small>Cycle goal</small>
                          <strong>{data!.goal?.values.Outcome || "Not chosen"}</strong>
                        </div>
                        <div>
                          <small>Now allocation</small>
                          <strong>
                            {data!.now.length} / {cycle.capacity ?? "not set"} allocated
                          </strong>
                        </div>
                        <div>
                          <small>Execution in Now</small>
                          <strong>
                            {data!.inProgress} in progress · {data!.blocked} blocked
                          </strong>
                        </div>
                        <div>
                          <small>Next review</small>
                          <strong>{show(cycle.nextReview)}</strong>
                        </div>
                      </div>
                      {data!.commitments.some((p) => p.dependencies.length) && (
                        <section className="sp-section sp-path">
                          <h3>Dependency path</h3>
                          {data!.commitments
                            .filter((p) => p.dependencies.length)
                            .map((p) => (
                              <div key={p.id}>
                                {p.dependencies.map((id) => (
                                  <button key={id} onClick={() => select(`initiative:${id}`)}>
                                    {cycle.priorities.find((p) => p.id === id)?.title}
                                  </button>
                                ))}
                                <Icon name="arrow" />
                                <button onClick={() => openPriority(p, true)}>{p.title}</button>
                              </div>
                            ))}
                        </section>
                      )}
                      <div className="sp-roadmap">
                        {(["Now", "Next", "Later"] as const).map((horizon) => {
                          const items = priorities.filter(
                            (p) => p.state === "Approved" && p.commitment?.horizon === horizon,
                          );
                          return (
                            <section key={horizon}>
                              <header>
                                <h3>
                                  {horizon} <span>{items.length}</span>
                                </h3>
                                <p>
                                  {horizon === "Now"
                                    ? "Allocated to this cycle"
                                    : horizon === "Next"
                                      ? "Approved, awaiting a start condition"
                                      : "Approved for a later horizon"}
                                </p>
                              </header>
                              {items.length ? (
                                items.map((p) => (
                                  <article
                                    key={p.id}
                                    className={priority?.id === p.id ? "sp-highlight" : ""}
                                  >
                                    <button
                                      className="sp-initiative-title"
                                      onClick={() => openPriority(p, true)}
                                    >
                                      {p.title}
                                    </button>
                                    <Status value={commitmentStatus(cycle, p, execution)} />
                                    <p>{p.outcome}</p>
                                    <dl>
                                      <div>
                                        <dt>Owner</dt>
                                        <dd>{p.commitment!.owner || "Unassigned"}</dd>
                                      </div>
                                      {blockers(cycle, p, execution).length > 0 && (
                                        <div>
                                          <dt>
                                            {commitmentStatus(cycle, p, execution) === "Waiting"
                                              ? "Waiting on"
                                              : "Blocked by"}
                                          </dt>
                                          <dd>{blockers(cycle, p, execution).join("; ")}</dd>
                                        </div>
                                      )}
                                      {p.commitment!.condition && (
                                        <div>
                                          <dt>
                                            {horizon === "Later"
                                              ? "Reconsider when"
                                              : "Starts when"}
                                          </dt>
                                          <dd>{p.commitment!.condition}</dd>
                                        </div>
                                      )}
                                      {p.commitment!.checkpointDate && (
                                        <div>
                                          <dt>Checkpoint</dt>
                                          <dd>{p.commitment!.checkpointDate}</dd>
                                        </div>
                                      )}
                                    </dl>
                                    <Button
                                      aria-label={`Plan ${p.title}`}
                                      onClick={() => openPriority(p, true)}
                                    >
                                      Details & actions <Icon name="arrow" />
                                    </Button>
                                  </article>
                                ))
                              ) : (
                                <p className="sp-roadmap-empty">No commitments here.</p>
                              )}
                            </section>
                          );
                        })}
                      </div>
                      <div className="sp-roadmap-footer">
                        <section>
                          <h3>Recent changes</h3>
                          {cycle.events
                            .filter((e) =>
                              ["decide", "move", "complete", "prepare"].includes(e.action),
                            )
                            .slice(-4)
                            .reverse()
                            .map((e) => (
                              <p key={e.id}>{e.detail}</p>
                            ))}
                        </section>
                        <section>
                          <h3>Upcoming checkpoints</h3>
                          {data!.checkpoints.length ? (
                            data!.checkpoints.map((p) => (
                              <button
                                key={p.id}
                                className="sp-checkpoint"
                                onClick={() => openPriority(p, true)}
                              >
                                <strong>{p.commitment!.checkpoint}</strong>
                                <span>{p.commitment!.checkpointDate}</span>
                                <small>{p.commitment!.checkpointDecision}</small>
                              </button>
                            ))
                          ) : (
                            <p>No decision checkpoints scheduled.</p>
                          )}
                        </section>
                      </div>
                      <p className="sp-muted">
                        Deferred proposals remain in Priorities. Implementation completion still
                        requires outcome review.
                      </p>
                    </>
                  )}
                </>
              )}
            </div>
            {drawer}
          </div>
          {editor && (
            <StrategyEditor
              editor={editor}
              cycle={cycle}
              references={references}
              priorities={priorities}
              readOnly={readOnly}
              reviewer={reviewer}
              pending={pending}
              error={error}
              close={() => setEditor(null)}
              submit={async (command) => {
                if (await mutate(command)) setEditor(null);
              }}
              reset={() => {
                try {
                  localStorage.removeItem(storageKey);
                  setState(initial.state);
                  setExecution(initial.execution);
                  setEditor(null);
                  setError("");
                  navigate({ tab: "focus", cycle: null, selected: null });
                } catch {
                  setError("Browser storage is unavailable. The sample was not reset.");
                }
              }}
            />
          )}
          {comparison && cycle && (
            <Dialog title="Compare priorities" onClose={() => setComparison(false)}>
              <div className="sp-comparison">
                <table>
                  <thead>
                    <tr>
                      <th>Decision dimension</th>
                      {priorities
                        .filter((p) => selectedRows.includes(p.id))
                        .map((p) => (
                          <th key={p.id}>{p.title}</th>
                        ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      "Goal relevance",
                      "Bottleneck relevance",
                      "Evidence & uncertainty",
                      "Expected impact · estimate",
                      "Effort & cost",
                      "Dependencies",
                      "Time to learn",
                      "Trade-offs",
                    ].map((label, index) => (
                      <tr key={label}>
                        <th>{label}</th>
                        {priorities
                          .filter((p) => selectedRows.includes(p.id))
                          .map((p) => (
                            <td key={p.id}>
                              {[
                                p.outcome,
                                cycle.stages.find((s) => s.id === p.stageId)?.title || "Not linked",
                                p.evidenceAssessment,
                                p.impact,
                                `${show(p.effort)} · ${show(p.cost)}`,
                                blockers(cycle, p, execution).join("; ") || "None unresolved",
                                p.timeToLearn,
                                p.tradeoffs,
                              ][index] || "Not assessed"}
                            </td>
                          ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Dialog>
          )}
        </>
      }
    />
  );
}
