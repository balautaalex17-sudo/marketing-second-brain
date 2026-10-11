"use client";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FileText, Plus, X, Search, Quote, ArrowLeft, Clock3, GitBranch } from "lucide-react";
import { uid, type SourceReference } from "@/lib/research-studio/model";
import { researchTargetHref } from "@/lib/research-studio/navigation";
import { ResearchObjectLink } from "../research-object-link";
import { useStudio } from "./context";
import { Button, Field, Select, Status } from "./primitives";
import { ResearchStatus } from "./research-status";
import { researchStatusState } from "@/lib/research-studio/status";
function sourceLink(value: string): string | null {
  try {
    const url = new URL(value);
    return /^https?:$/.test(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}
export function SourceWorkspace({
  selectedId,
  select,
  returnToPlan,
}: {
  selectedId: string | null;
  select: (id: string | null) => void;
  returnToPlan: () => void;
}) {
  const { item, store, workspace } = useStudio();
  const root = useRef<HTMLElement>(null);
  const params = useSearchParams();
  const focus = params.get("focus"),
    focusRequest = params.get("focusRequest");
  useEffect(() => {
    if (!item?.id || !focus) return;
    const frame = requestAnimationFrame(() => {
      const control = root.current?.querySelector<HTMLElement>(
        focus === "source-access" ? 'select[aria-label="Access permissions"]' : "[data-source-add]",
      );
      control?.scrollIntoView({ block: "center" });
      control?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [focus, focusRequest, selectedId, item?.id]);
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState("All"),
    [citation, setCitation] = useState<string | null>(null),
    [adding, setAdding] = useState(false),
    [url, setUrl] = useState(""),
    [title, setTitle] = useState(""),
    [error, setError] = useState("");
  if (!item) return null;
  const branch = params.get("branch") || workspace.preferences.selectedId;
  const source = item.plan.sources.find((s) => s.id === selectedId),
    listed = item.plan.sources.filter(
      (s) =>
        (filter === "All" || s.stage === filter) &&
        [s.title, s.type, s.url].join(" ").toLowerCase().includes(query.toLowerCase()),
    );
  const add = () => {
    try {
      if (!title.trim()) throw Error("Give this source a title.");
      if (url && !/^https?:$/.test(new URL(url).protocol))
        throw Error("Use an HTTP or HTTPS source URL.");
      const identity = url ? new URL(url).href.replace(/\/$/, "") : "";
      if (
        identity &&
        item.plan.sources.some((s) => sourceLink(s.url)?.replace(/\/$/, "") === identity)
      )
        throw Error("This URL is already in the source register.");
      const source: SourceReference = {
        id: uid(),
        title,
        kind: url ? "URL" : "Planned source",
        stage: "Planned",
        url,
        type: "Research reference",
        publishedAt: "",
        retrievedAt: "",
        freshness: "Not checked",
        access: "Permission required",
        excerpt: "",
        size: 0,
        content: "",
        limitations: "Planned source. No retrieval or evaluation has occurred.",
      };
      store.change(item.id, "Add planned source", (next) => next.plan.sources.push(source));
      select(source.id);
      setAdding(false);
      setTitle("");
      setUrl("");
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const change = (key: keyof SourceReference, value: string) =>
    store.change(item.id, `Source: ${key}`, (next) => {
      Object.assign(
        next.plan.sources.find((s) => s.id === source!.id)!,
        { [key]: value },
      );
    });
  return (
    <section className="st-sources" ref={root}>
      <header className="st-view-heading">
        <div>
          <h1>Sources</h1>
          <p>Inspect references, access requirements, and the evidence behind your research.</p>
        </div>
        <Button data-source-add onClick={() => setAdding(!adding)}>
          <Plus size={14} />
          Add source
        </Button>
      </header>
      <button className="st-back-to-plan" onClick={returnToPlan}>
        <ArrowLeft size={13} />
        Return to selected research branch
      </button>
      <div className="st-source-freshness">
        <Clock3 size={15} />
        <div>
          <strong>Retrieval is not connected</strong>
          <span>
            Freshness and dates below are saved source metadata. Adding a reference does not
            retrieve or evaluate it.
          </span>
        </div>
      </div>
      <div className="st-source-toolbar">
        <label>
          <Search size={14} />
          <input
            aria-label="Search sources"
            placeholder="Search the source register…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <select
          aria-label="Source stage filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          {["All", "Planned", "Assigned", "Retrieved", "Evaluated"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <span>
          {item.plan.sources.length} sources · {item.plan.evidence.length} evidence records
        </span>
      </div>
      {adding && (
        <form
          className="st-source-add"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <Field label="Source title" value={title} onChange={setTitle} />
          <Field label="Source URL (optional)" value={url} onChange={setUrl} />
          <Button primary type="submit">
            Add planned source
          </Button>
          <Button
            onClick={() => {
              setAdding(false);
              setError("");
            }}
          >
            Cancel
          </Button>
        </form>
      )}
      {error && (
        <p role="alert" className="st-inline-error">
          {error}
        </p>
      )}
      {item.plan.evidence.length > 0 && (
        <section className="st-citation-rail" aria-label="Finding citations">
          <header>
            <h2>
              <Quote size={15} />
              Findings and sources
            </h2>
            <span>{item.plan.evidence.length} saved evidence records</span>
          </header>
          <p>Select a finding to inspect its cited source.</p>
          {item.plan.evidence.map((e) => {
            const reference = item.plan.sources.find((s) => s.id === e.sourceId);
            return (
              <button
                key={e.id}
                className={citation === e.id ? "selected" : ""}
                aria-pressed={citation === e.id}
                onClick={() => {
                  setCitation(e.id);
                  select(e.sourceId);
                }}
              >
                <Quote size={14} />
                <span>
                  <strong>{e.statement}</strong>
                  <small>{reference?.title || "Source unavailable"}</small>
                </span>
                <Status value={e.classification} />
              </button>
            );
          })}
        </section>
      )}
      <div className={`st-source-layout ${source ? "inspecting" : ""}`}>
        <div className="st-source-list">
          {listed.map((s) => (
            <ResearchObjectLink
              key={s.id}
              type="source"
              label={s.title}
              description={[s.url || s.type, s.stage, s.freshness].filter(Boolean).join(" · ")}
              variant="preview"
              aria-current={selectedId === s.id ? "true" : undefined}
              href={researchTargetHref(
                {
                  investigationId: item.id,
                  view: "Sources",
                  objectId: s.id,
                },
                item.plan.branches.some((b) => b.id === branch) ? branch : undefined,
              )}
              onNavigate={(event) => {
                event.preventDefault();
                select(s.id);
                setCitation(null);
              }}
            />
          ))}
          {!listed.length && (
            <div className="st-empty">
              <FileText size={24} />
              <h2>
                {item.plan.sources.length ? "No matching sources" : "Build your source register"}
              </h2>
              <p>
                Attach documents in Brief or add URLs and planned source requirements here.
                References become evidence only after collection and evaluation.
              </p>
              <Button onClick={() => setAdding(true)}>Add source</Button>
            </div>
          )}
        </div>
        {source && (
          <aside className="st-source-inspector">
            <header>
              <h2>Source inspection</h2>
              <button aria-label="Close source inspection" onClick={() => select(null)}>
                <X size={15} />
              </button>
            </header>
            <ResearchStatus
              state={researchStatusState(source.access)}
              label={source.access}
              variant="emphasized"
              description="Recorded access assessment only. This does not grant permission or retrieve source material."
            />
            <Status value={source.stage} />
            <h3>{source.title}</h3>
            <p className="st-retrieval-date">
              <Clock3 size={12} />
              {source.retrievedAt ? `Retrieved ${source.retrievedAt}` : "No retrieval recorded"}
            </p>
            {sourceLink(source.url) && (
              <ResearchObjectLink
                type="source"
                label="Open original source"
                href={sourceLink(source.url)!}
                description={`${source.title} · ${source.url}`}
                variant="compact"
                target="_blank"
              />
            )}
            <Field label="Source type" value={source.type} onChange={(v) => change("type", v)} />
            <Field
              label="Publication date"
              value={source.publishedAt}
              type="date"
              onChange={(v) => change("publishedAt", v)}
            />
            <Field
              label="Source freshness notes"
              value={source.freshness}
              onChange={(v) => change("freshness", v)}
            />
            <Select
              label="Access permissions"
              value={source.access}
              options={["Permission required", "Public", "User supplied", "Restricted"]}
              onChange={(v) => change("access", v)}
            />
            <Field
              label="Relevant excerpt"
              value={source.excerpt}
              multiline
              onChange={(v) => change("excerpt", v)}
            />
            <p className="st-source-limitation">{source.limitations}</p>
            {source.content && (
              <details>
                <summary>Attached text content</summary>
                <pre>{source.content}</pre>
              </details>
            )}
            <h4>Citation rail</h4>
            {item.plan.evidence
              .filter((e) => e.sourceId === source.id)
              .map((e) => (
                <p key={e.id} className={`st-cited-finding ${citation === e.id ? "selected" : ""}`}>
                  {e.statement}
                  <Status value={e.classification} />
                </p>
              ))}
            {!item.plan.evidence.some((e) => e.sourceId === source.id) && (
              <p className="st-muted">No evaluated findings cite this reference.</p>
            )}
            <h4>Assigned branches</h4>
            {item.plan.branches
              .filter((b) => b.sourceIds.includes(source.id))
              .map((b) => (
                <button
                  className="st-source-branch-link"
                  key={b.id}
                  onClick={() => {
                    store.preferences({ selectedId: b.id });
                    returnToPlan();
                  }}
                >
                  <GitBranch size={13} />
                  {b.title}
                </button>
              ))}
            <Button
              onClick={() => {
                if (item.plan.evidence.some((e) => e.sourceId === source.id)) {
                  setError("This source supports evidence and must be retained.");
                  return;
                }
                store.change(item.id, "Remove source reference", (next) => {
                  next.plan.sources = next.plan.sources.filter((s) => s.id !== source.id);
                  next.plan.branches.forEach((b) => {
                    b.sourceIds = b.sourceIds.filter((id) => id !== source.id);
                  });
                  next.brief.referenceIds = next.brief.referenceIds.filter(
                    (id) => id !== source.id,
                  );
                });
                select(null);
              }}
            >
              Remove source reference
            </Button>
          </aside>
        )}
      </div>
      <div className="st-source-knowledge">
        <h3>Previous research</h3>
        {workspace.investigations
          .filter((i) => i.id !== item.id)
          .map((i) => (
            <button
              key={i.id}
              onClick={() =>
                store.change(item.id, "Reference previous research", (next) => {
                  if (next.plan.sources.some((s) => s.id === i.id)) return;
                  next.plan.sources.push({
                    id: i.id,
                    title: i.brief.title,
                    kind: "Previous research",
                    stage: "Assigned",
                    url: "",
                    type: "Saved plan",
                    publishedAt: i.updatedAt,
                    retrievedAt: "",
                    freshness: "Saved plan reference",
                    access: "User supplied",
                    excerpt: i.brief.objective,
                    size: 0,
                    content: "",
                    limitations: "A saved plan is context, not verified findings.",
                  });
                })
              }
            >
              {i.brief.title}
              <Plus size={13} />
            </button>
          ))}
        {workspace.investigations.length < 2 && (
          <p className="st-muted">Saved investigations will be available as context references.</p>
        )}
      </div>
    </section>
  );
}
