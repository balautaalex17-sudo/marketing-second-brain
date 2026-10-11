"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { ArrowRight, Check, ChevronRight, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  dateLabel,
  type IntelligenceModel,
  type IntelRecord,
  type Confidence,
} from "@/lib/operator/intelligence";
import {
  gapDecisions,
  gapEvidence,
  gapPriorities,
  gapPriority,
  gapPriorityReason,
  gapResolutionError,
  gapStatus,
  gapStatuses,
  resolutionEvidence,
  type GapPriority,
} from "@/lib/operator/gaps";

const narrowQuery = "(max-width: 1100px)";
const subscribeReady = () => () => {};
function subscribeWidth(callback: () => void) {
  const media = window.matchMedia(narrowQuery);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}
const priorityTone = (priority: GapPriority) =>
  priority === "Critical blockers"
    ? "critical"
    : priority === "Needs evidence"
      ? "evidence"
      : "lower";
const priorityDescriptions = [
  "Must resolve before proceeding",
  "Important unresolved questions",
  "Useful context; no immediate blocker",
];
function Status({ item, model }: { item: IntelRecord; model: IntelligenceModel }) {
  const value = gapStatus(item, model);
  return (
    <span className={`gp-tag gp-status-${value.toLowerCase().replaceAll(" ", "-")}`}>{value}</span>
  );
}

function ImpactConfidenceMap({
  gaps,
  model,
  selected,
  select,
}: {
  gaps: IntelRecord[];
  model: IntelligenceModel;
  selected?: string;
  select: (id: string) => void;
}) {
  const assessed = gaps.filter((item) => item.gap?.impact && item.confidence !== "Not assessed");
  const impact = { Low: 1, Medium: 2, High: 3, Critical: 4 };
  const confidence = { "Very low": 0, Low: 1, Medium: 2, High: 3, "Not assessed": 0 };
  const clusters = new Map<string, IntelRecord[]>();
  for (const item of assessed) {
    const key = `${item.confidence}:${item.gap!.impact}`;
    clusters.set(key, [...(clusters.get(key) ?? []), item]);
  }
  return (
    <section className="gp-map" aria-label="Impact and confidence map">
      <header>
        <strong>Impact × confidence</strong>
        <span>
          {gaps.length - assessed.length
            ? `${gaps.length - assessed.length} unassessed`
            : "Open gaps"}
        </span>
      </header>
      <div className="gp-map-plot">
        <span className="gp-map-impact">Higher impact</span>
        {[...clusters.values()].map((items) => {
          const item = items[0];
          const next =
            items[(items.findIndex((entry) => entry.id === selected) + 1) % items.length];
          return (
            <button
              key={item.id}
              type="button"
              className={`gp-map-point gp-dot-${priorityTone(gapPriority(item, model))}${items.length > 1 ? " gp-map-cluster" : ""}${items.some((entry) => entry.id === selected) ? " is-selected" : ""}`}
              style={{
                left: `${16 + confidence[item.confidence] * 24}%`,
                bottom: `${12 + (impact[item.gap!.impact!] - 1) * 24}%`,
              }}
              aria-label={`Select ${next.title}. ${items.length} ${items.length === 1 ? "gap" : "gaps"} at ${item.gap!.impact} impact and ${item.confidence.toLowerCase()} confidence${items.length > 1 ? "; click again to cycle through this group" : ""}`}
              title={`${items.map((entry) => entry.title).join("\n")}\n${item.gap!.impact} impact · ${item.confidence} confidence${items.length > 1 ? " · click to cycle" : ""}`}
              onClick={() => select(next.id)}
            >
              {items.length > 1 && items.length}
            </button>
          );
        })}
        {!assessed.length && (
          <span className="gp-map-empty">Assess impact and confidence to map gaps.</span>
        )}
        <span className="gp-map-confidence">Higher confidence →</span>
      </div>
    </section>
  );
}

export function GapsWorkspace({
  model,
  base,
  onNew,
  onOpenRecord,
  onResearch,
  onUpdate,
}: {
  model: IntelligenceModel;
  base: string;
  onNew: () => void;
  onOpenRecord: (id: string) => void;
  onResearch: (item: IntelRecord) => void;
  onUpdate: (id: string, update: Partial<IntelRecord>, message: string) => void;
}) {
  const params = useSearchParams();
  const ready = useSyncExternalStore(
    subscribeReady,
    () => true,
    () => false,
  );
  const narrow = useSyncExternalStore(
    subscribeWidth,
    () => window.matchMedia(narrowQuery).matches,
    () => false,
  );
  const [resolutionFor, setResolutionFor] = useState<string | null>(null);
  const queue = useRef<HTMLElement>(null);
  const detailScroll = useRef<HTMLElement>(null);
  const lastTrigger = useRef<HTMLButtonElement | null>(null);
  const all = model.records.filter((item) => item.kind === "gap" && item.status !== "Archived");
  const open = all.filter((item) => gapStatus(item, model) !== "Resolved");
  const query = params.get("q") ?? "";
  const priority = params.get("priority") ?? "all";
  const status = params.get("status") ?? "open";
  const owner = params.get("owner") ?? "all";
  const decision = params.get("decision") ?? "all";
  const decisions = model.records.filter(
    (item) =>
      item.kind === "decision" &&
      all.some((gap) => gapDecisions(gap, model).some((linked) => linked.id === item.id)),
  );
  const owners = [...new Set(all.map((item) => item.gap?.owner ?? "Unassigned"))];
  const filtered = all.filter(
    (item) =>
      `${item.title} ${item.description}`.toLowerCase().includes(query.toLowerCase()) &&
      (priority === "all" || gapPriority(item, model) === priority) &&
      (status === "all" ||
        (status === "open"
          ? gapStatus(item, model) !== "Resolved"
          : gapStatus(item, model) === status)) &&
      (owner === "all" || (item.gap?.owner ?? "Unassigned") === owner) &&
      (decision === "all" || gapDecisions(item, model).some((entry) => entry.id === decision)),
  );
  const selected = filtered.find((item) => item.id === params.get("selected")) ?? filtered[0];
  useEffect(() => {
    detailScroll.current?.scrollTo({ top: 0 });
  }, [selected?.id]);
  const resolutionItem = all.find((item) => item.id === resolutionFor);
  const filteredActive =
    query || priority !== "all" || status !== "open" || owner !== "all" || decision !== "all";
  function url(values: Record<string, string | null>) {
    const next = new URLSearchParams(params);
    next.set("section", "gaps");
    for (const [key, value] of Object.entries(values)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    window.history.replaceState(null, "", `${base}?${next}`);
  }
  function select(id: string) {
    lastTrigger.current =
      document.activeElement instanceof HTMLButtonElement ? document.activeElement : null;
    url({ selected: id });
  }
  function closeDrawer() {
    url({ selected: "none" });
    requestAnimationFrame(() =>
      lastTrigger.current?.isConnected
        ? lastTrigger.current.focus({ preventScroll: true })
        : queue.current?.focus({ preventScroll: true }),
    );
  }
  function clear() {
    url({ q: null, priority: null, status: null, owner: null, decision: null, selected: null });
  }
  const detail = selected && (
    <GapDetail
      item={selected}
      model={model}
      onOpenRecord={onOpenRecord}
      onResearch={() => onResearch(selected)}
      onResolve={() => setResolutionFor(selected.id)}
    />
  );
  return (
    <main className="gp-workspace" aria-label="Gaps workspace" data-ready={ready}>
      <header className="gp-page-header">
        <div>
          <h1>Gaps</h1>
          <p>What must become known before we can decide confidently.</p>
        </div>
        <Button onClick={onNew}>New gap</Button>
      </header>
      {model.unavailable && (
        <p className="gp-error" role="alert">
          {model.unavailable}
        </p>
      )}
      <div className="gp-overview">
        <div className="gp-summaries">
          {gapPriorities.map((value, index) => (
            <button
              type="button"
              key={value}
              className="gp-summary"
              aria-pressed={priority === value}
              onClick={() => url({ priority: priority === value ? null : value, selected: null })}
            >
              <span
                className={`gp-priority-dot gp-dot-${priorityTone(value)}`}
                aria-hidden="true"
              />
              <strong>{open.filter((item) => gapPriority(item, model) === value).length}</strong>
              <span>
                <b>{value === "Needs evidence" ? "Need evidence" : value}</b>
                <small>{priorityDescriptions[index]}</small>
              </span>
            </button>
          ))}
        </div>
        <ImpactConfidenceMap
          gaps={open}
          model={model}
          selected={selected?.id}
          select={(id) => {
            url({
              q: null,
              priority: null,
              status: null,
              owner: null,
              decision: null,
              selected: id,
            });
          }}
        />
      </div>
      <div className="gp-browser">
        <section className="gp-queue" aria-label="Gap queue" ref={queue} tabIndex={-1}>
          <header className="gp-queue-header">
            <h2>Gap queue</h2>
            <span aria-live="polite">
              {filtered.length} {filtered.length === 1 ? "gap" : "gaps"}
              {filteredActive ? ` of ${all.length}` : ""}
            </span>
          </header>
          <div className="gp-filters">
            <label className="gp-search">
              <Search size={14} aria-hidden="true" />
              <Input
                type="search"
                aria-label="Search gaps"
                placeholder="Search gaps…"
                value={query}
                onChange={(event) => url({ q: event.target.value || null })}
              />
            </label>
            <div className="gp-filter-row">
              <select
                aria-label="Priority"
                value={priority}
                onChange={(event) =>
                  url({ priority: event.target.value === "all" ? null : event.target.value })
                }
              >
                <option value="all">All priorities</option>
                {gapPriorities.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
              <select
                aria-label="Status"
                value={status}
                onChange={(event) =>
                  url({ status: event.target.value === "open" ? null : event.target.value })
                }
              >
                <option value="open">Open gaps</option>
                <option value="all">All statuses</option>
                {gapStatuses.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
              <select
                aria-label="Affected decision"
                value={decision}
                onChange={(event) =>
                  url({ decision: event.target.value === "all" ? null : event.target.value })
                }
              >
                <option value="all">Any decision</option>
                {decisions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
              <select
                aria-label="Owner"
                value={owner}
                onChange={(event) =>
                  url({ owner: event.target.value === "all" ? null : event.target.value })
                }
              >
                <option value="all">Any owner</option>
                {owners.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </div>
            {filteredActive && (
              <Button variant="ghost" className="gp-clear" onClick={clear}>
                <X size={12} />
                Clear filters
              </Button>
            )}
          </div>
          <div className="gp-queue-scroll">
            {gapPriorities.map((value) => {
              const items = filtered.filter((item) => gapPriority(item, model) === value);
              return items.length ? (
                <section className="gp-priority-group" key={value}>
                  <h3>
                    <span
                      className={`gp-priority-dot gp-dot-${priorityTone(value)}`}
                      aria-hidden="true"
                    />
                    {value}
                    <span>{items.length}</span>
                  </h3>
                  {items.map((item) => (
                    <button
                      type="button"
                      className={`gp-queue-item${selected?.id === item.id ? " is-selected" : ""}`}
                      key={item.id}
                      onClick={() => select(item.id)}
                      aria-pressed={selected?.id === item.id}
                    >
                      <span className="gp-row-copy">
                        <strong>{item.title}</strong>
                        <span>{item.description}</span>
                        <span className="gp-row-footer">
                          <Status item={item} model={model} />
                          <small>
                            {gapDecisions(item, model).length}{" "}
                            {gapDecisions(item, model).length === 1 ? "decision" : "decisions"}{" "}
                            affected
                          </small>
                        </span>
                      </span>
                      <ChevronRight size={14} aria-hidden="true" />
                    </button>
                  ))}
                </section>
              ) : null;
            })}
            {!filtered.length && (
              <div className="gp-empty">
                <h3>{all.length ? "No gaps match these filters" : "No gaps recorded yet"}</h3>
                <p>
                  {all.length
                    ? "Clear the filters to return to your gap queue."
                    : "Record an unknown that affects a decision, then link the evidence needed to answer it."}
                </p>
                <Button variant="outline" onClick={all.length ? clear : onNew}>
                  {all.length ? "Clear filters" : "New gap"}
                </Button>
              </div>
            )}
          </div>
          <footer className="gp-queue-footer">
            {model.sample ? "Sample data · illustrative records" : "Saved business context"}
            <span>{all.length - open.length} resolved</span>
          </footer>
        </section>
        {!narrow && (
          <section className="gp-detail-scroll" aria-label="Selected gap" ref={detailScroll}>
            {detail ?? (
              <div className="gp-empty">
                <h2>
                  {all.length ? "No gap selected" : "Turn uncertainty into a clear investigation"}
                </h2>
                <p>
                  {all.length
                    ? "Choose a gap from the queue to review its evidence and affected decisions."
                    : "Each gap connects a missing answer to the decisions that depend on it."}
                </p>
              </div>
            )}
          </section>
        )}
      </div>
      {narrow && (
        <Sheet
          open={!!selected && !!params.get("selected") && params.get("selected") !== "none"}
          onOpenChange={(value) => {
            if (!value) closeDrawer();
          }}
        >
          <SheetContent side="right" className="research-design-scope rd-market-theme gp-drawer">
            <SheetHeader className="gp-sr-only">
              <SheetTitle>Gap details</SheetTitle>
              <SheetDescription>
                Evidence, missing information and decisions for the selected gap.
              </SheetDescription>
            </SheetHeader>
            {detail}
          </SheetContent>
        </Sheet>
      )}
      {resolutionItem && (
        <GapResolution
          item={resolutionItem}
          model={model}
          close={() => setResolutionFor(null)}
          resolve={(conclusion, confidence, evidenceIds) => {
            onUpdate(
              resolutionItem.id,
              {
                status: "Resolved",
                confidence,
                gap: {
                  ...resolutionItem.gap,
                  resolution: {
                    conclusion,
                    confidence,
                    evidenceIds,
                    resolvedAt: new Date().toISOString(),
                  },
                },
              },
              "Sample gap resolved after evidence review. Linked decisions still require their own review.",
            );
            setResolutionFor(null);
            url({
              q: null,
              priority: null,
              owner: null,
              decision: null,
              status: "Resolved",
              selected: resolutionItem.id,
            });
          }}
        />
      )}
    </main>
  );
}

function GapDetail({
  item,
  model,
  onOpenRecord,
  onResearch,
  onResolve,
}: {
  item: IntelRecord;
  model: IntelligenceModel;
  onOpenRecord: (id: string) => void;
  onResearch: () => void;
  onResolve: () => void;
}) {
  const decisions = gapDecisions(item, model);
  const evidence = gapEvidence(item, model);
  const missing = item.gap?.missingEvidence ?? (item.missing ? [item.missing] : []);
  const recommendation = item.gap?.recommendation ?? {
    title: item.validation[0] ?? "Define and collect the missing evidence",
    description:
      item.missing ||
      "Define the evidence needed to answer this question, then review it against the affected decisions.",
  };
  const resolved = gapStatus(item, model) === "Resolved";
  return (
    <article className="gp-detail" key={item.id}>
      <header className="gp-detail-header">
        <div>
          <h2>{item.title}</h2>
          <p>{item.description}</p>
        </div>
        {!resolved &&
          (model.sample ? (
            <Button variant="outline" onClick={onResolve}>
              Review resolution
            </Button>
          ) : item.href ? (
            <Button variant="outline" asChild>
              <Link href={item.href}>Review resolution</Link>
            </Button>
          ) : null)}
      </header>
      <dl className="gp-metadata">
        <div>
          <dt>Status</dt>
          <dd>
            <Status item={item} model={model} />
          </dd>
        </div>
        <div>
          <dt>Confidence</dt>
          <dd title="Confidence in the current understanding, separate from source quality.">
            {item.confidence}
          </dd>
        </div>
        <div>
          <dt>Impact</dt>
          <dd>{item.gap?.impact ?? "Not assessed"}</dd>
        </div>
        <div>
          <dt>Decisions affected</dt>
          <dd>{decisions.length}</dd>
        </div>
        <div>
          <dt>Owner</dt>
          <dd>{item.gap?.owner ?? "Unassigned"}</dd>
        </div>
        <div>
          <dt>Updated</dt>
          <dd>{dateLabel(item.updated)}</dd>
        </div>
      </dl>
      <section className="gp-context">
        <h3>Why it matters</h3>
        <p>
          {item.gap?.why ||
            (decisions.length
              ? `${decisions.map((entry) => entry.title).join(", ")} ${decisions.length === 1 ? "depends" : "depend"} on a clearer answer. ${item.description}`
              : item.rationale ||
                "Record which decision depends on this answer and the consequence of getting it wrong.")}
        </p>
        <p className="gp-priority-reason">{gapPriorityReason(item, model)}</p>
        <h3>Linked decisions</h3>
        <div className="gp-decision-links">
          {decisions.map((entry) => (
            <button
              type="button"
              key={entry.id}
              onClick={() => onOpenRecord(entry.id)}
              title={entry.description}
            >
              <span>{entry.title}</span>
              <small>{entry.status}</small>
              <ChevronRight size={12} />
            </button>
          ))}
          {!decisions.length && <p className="gp-muted">No decision linked yet.</p>}
        </div>
      </section>
      <div className="gp-synthesis">
        <section>
          <h3>What we know</h3>
          <GapLines lines={item.known} empty="No evidence synthesis recorded yet." />
          {!!item.assumed.length && (
            <>
              <h4>Still assumed</h4>
              <GapLines lines={item.assumed} empty="" />
            </>
          )}
        </section>
        <section>
          <h3>Missing evidence</h3>
          <GapLines
            lines={missing}
            empty="The evidence required to answer this question has not been defined."
          />
        </section>
      </div>
      <section className="gp-evidence">
        <header>
          <h3>
            Current evidence{" "}
            <span>
              {evidence.length} {evidence.length === 1 ? "record" : "records"}
            </span>
          </h3>
          <span>Quality applies to the source</span>
        </header>
        {evidence.length ? (
          <div className="gp-evidence-scroll">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Source / record</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Finding & limitations</TableHead>
                  <TableHead>Quality</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {evidence.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell>
                      <button
                        type="button"
                        className="gp-evidence-link"
                        onClick={() => onOpenRecord(entry.id)}
                      >
                        {entry.title}
                        <ArrowRight size={11} />
                      </button>
                      <small>
                        {entry.sourceIds
                          .map((id) => model.sources.find((source) => source.id === id)?.name)
                          .filter(Boolean)
                          .join(", ") || "No source recorded"}
                      </small>
                    </TableCell>
                    <TableCell>{dateLabel(entry.updated)}</TableCell>
                    <TableCell>
                      {entry.description || "No finding recorded."}
                      {entry.limitations.length > 0 && <small>{entry.limitations.join(" ")}</small>}
                    </TableCell>
                    <TableCell>
                      <span className="gp-tag">{entry.evidenceQuality ?? "Not assessed"}</span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <p className="gp-muted">
            No evidence linked to this gap. Shared sources alone do not establish a relationship.
          </p>
        )}
      </section>
      {resolved ? (
        <section className="gp-resolution-record">
          <h3>
            <Check size={14} />
            Resolution
          </h3>
          <p>
            {item.gap?.resolution?.conclusion ??
              "No conclusion recorded. Review the original resolution before relying on this answer."}
          </p>
          {item.gap?.resolution && (
            <p className="gp-muted">
              {item.gap.resolution.confidence} confidence · {item.gap.resolution.evidenceIds.length}{" "}
              supporting records · {dateLabel(item.gap.resolution.resolvedAt)}
            </p>
          )}
          <p className="gp-muted">
            Affected decisions require their own review; resolution does not approve them.
          </p>
        </section>
      ) : (
        <section className="gp-investigation">
          <header>
            <h3>Recommended next investigation</h3>
            <span>{item.gap?.owner ?? "Owner unassigned"}</span>
          </header>
          <div className="gp-investigation-body">
            <div>
              <h4>{recommendation.title}</h4>
              <p>{recommendation.description}</p>
              <div className="gp-investigation-meta">
                {recommendation.effort && <span>Effort: {recommendation.effort}</span>}
                {recommendation.target && <span>Target: {recommendation.target}</span>}
                <span>{decisions.length} decisions informed</span>
              </div>
            </div>
            <Button onClick={onResearch}>
              Create research plan
              <ArrowRight size={14} />
            </Button>
          </div>
          <p className="gp-investigation-note">
            Research gathers evidence. Confidence changes after review.
          </p>
          {item.gap?.investigations?.map((investigation) => (
            <Link
              key={investigation.id}
              className="gp-existing-investigation"
              href={investigation.href}
            >
              <span>{investigation.title}</span>
              <small>{investigation.status}</small>
              <ArrowRight size={12} />
            </Link>
          ))}
        </section>
      )}
      {item.notes && (
        <section className="gp-notes">
          <h3>Notes</h3>
          <p>{item.notes}</p>
        </section>
      )}
    </article>
  );
}
function GapLines({ lines, empty }: { lines: string[]; empty: string }) {
  return lines.length ? (
    <ul>
      {lines.map((line, index) => (
        <li key={`${index}-${line}`}>{line}</li>
      ))}
    </ul>
  ) : (
    <p className="gp-muted">{empty}</p>
  );
}

function GapResolution({
  item,
  model,
  close,
  resolve,
}: {
  item: IntelRecord;
  model: IntelligenceModel;
  close: () => void;
  resolve: (conclusion: string, confidence: Confidence, evidenceIds: string[]) => void;
}) {
  const [error, setError] = useState("");
  const eligible = resolutionEvidence(item, model);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const conclusion = String(data.get("conclusion") ?? "").trim();
    const confidence = String(data.get("confidence")) as Confidence;
    const evidenceIds = data.getAll("evidence").map(String);
    const reason = gapResolutionError(
      item,
      model,
      conclusion,
      confidence,
      evidenceIds,
      data.get("reviewed") === "on",
    );
    if (reason) {
      setError(reason);
      return;
    }
    resolve(conclusion, confidence, evidenceIds);
  }
  return (
    <Dialog
      open
      onOpenChange={(value) => {
        if (!value) close();
      }}
    >
      <DialogContent className="research-design-scope rd-market-theme gp-resolution-dialog">
        <DialogHeader>
          <DialogTitle>Resolve gap</DialogTitle>
          <DialogDescription>
            Record the conclusion and the evidence that addresses this question.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit}>
          <p>{item.title}</p>
          <p className="gp-muted">Sample workspace. This review resets on reload.</p>
          <label>
            Resulting conclusion
            <textarea name="conclusion" required minLength={15} maxLength={2400} rows={3} />
          </label>
          <label>
            Confidence in conclusion
            <select name="confidence" defaultValue="Medium">
              <option>Medium</option>
              <option>High</option>
            </select>
          </label>
          <fieldset>
            <legend>Supporting evidence</legend>
            {eligible.length ? (
              eligible.map((entry) => (
                <label className="gp-check" key={entry.id}>
                  <input type="checkbox" name="evidence" value={entry.id} />
                  {entry.title}
                </label>
              ))
            ) : (
              <p className="gp-error">
                Link dated evidence with an available source before resolving this gap.
              </p>
            )}
          </fieldset>
          <label className="gp-check">
            <input name="reviewed" type="checkbox" />I reviewed the limitations and confirmed that
            this evidence addresses the missing information.
          </label>
          {error && (
            <p role="alert" className="gp-error">
              {error}
            </p>
          )}
          <footer>
            <Button variant="outline" type="button" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" disabled={!eligible.length}>
              Mark as resolved
            </Button>
          </footer>
        </form>
      </DialogContent>
    </Dialog>
  );
}
