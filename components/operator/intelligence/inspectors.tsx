"use client";
import { useState } from "react";
import Link from "next/link";
import {
  dateLabel,
  supportingEvidence,
  type IntelligenceModel,
  type IntelRecord,
  type IntelSource,
  type IntelEdge,
} from "@/lib/operator/intelligence";
import { Badge, Button, confidenceTone, DetailSection, Icon, Tabs } from "./primitives";

export type IntelAction =
  | "edit"
  | "evidence"
  | "outdated"
  | "delete"
  | "promote"
  | "reject"
  | "archive"
  | "research"
  | "experiment";
export function SourceDetails({
  source,
  model,
  onNavigate,
  onSourceAction,
}: {
  source: IntelSource;
  model: IntelligenceModel;
  onNavigate: (page: string, id?: string, source?: string) => void;
  onSourceAction: (action: "refresh" | "disable") => void;
}) {
  const extracted = model.records.filter((record) => record.sourceIds.includes(source.id));
  const influences = model.records.filter(
    (item) =>
      ["decision", "experiment"].includes(item.kind) &&
      (item.sourceIds.includes(source.id) ||
        model.edges.some(
          (edge) => edge.to === item.id && extracted.some((record) => record.id === edge.from),
        )),
  );
  return (
    <>
      <div className="in-source-identity">
        <span className="in-source-large">
          <Icon name={source.icon} />
        </span>
        <div>
          <Badge
            tone={
              source.status === "Current"
                ? "green"
                : source.status === "Aging"
                  ? "amber"
                  : "neutral"
            }
            dot
          >
            {source.status}
          </Badge>
          <span>{source.kind} source</span>
        </div>
      </div>
      <p className="in-detail-copy">{source.description}</p>
      <dl className="in-metadata">
        <div>
          <dt>Last updated</dt>
          <dd>{dateLabel(source.updated)}</dd>
        </div>
        {source.url && (
          <div>
            <dt>Source</dt>
            <dd>
              <a href={source.url} target="_blank" rel="noreferrer">
                Open original <Icon name="external" />
              </a>
            </dd>
          </div>
        )}
      </dl>
      <DetailSection title="What we use">
        <ul className="in-bullets">
          {source.usedFor.length ? (
            source.usedFor.map((item) => <li key={item}>{item}</li>)
          ) : (
            <li>No use has been recorded yet.</li>
          )}
        </ul>
      </DetailSection>
      <DetailSection title="Influences">
        {influences.length ? (
          influences.map((item) => (
            <button
              className="in-related"
              key={item.id}
              onClick={() => onNavigate("graph", item.id)}
            >
              <span>{item.title}</span>
              <Icon name="chevron" />
            </button>
          ))
        ) : (
          <p>No decision links recorded.</p>
        )}
      </DetailSection>
      <DetailSection title="Extracted knowledge">
        <div className="in-extracted">
          <strong>{extracted.filter((item) => item.kind === "knowledge").length}</strong>
          <span>knowledge items</span>
          <strong>{extracted.filter((item) => item.kind === "assumption").length}</strong>
          <span>assumptions</span>
        </div>
      </DetailSection>
      <div className="in-detail-actions">
        <button
          className="in-text-action"
          onClick={() => onNavigate("evidence", undefined, source.id)}
        >
          <Icon name="document" />
          View evidence
          <Icon name="arrow" />
        </button>
        <button
          className="in-text-action"
          onClick={() => onNavigate("knowledge", undefined, source.id)}
        >
          <Icon name="external" />
          View extracted knowledge
          <Icon name="arrow" />
        </button>
        {model.sample ? (
          <>
            <button
              className="in-text-action"
              onClick={() => onSourceAction("refresh")}
              disabled={source.status === "Disabled" || source.status === "Missing"}
            >
              <Icon name="refresh" />
              Refresh sample source
            </button>
            <button className="in-text-action" onClick={() => onSourceAction("disable")}>
              <Icon name="close" />
              {source.status === "Disabled" ? "Enable source" : "Disable source"}
            </button>
          </>
        ) : (
          <p>Refresh and connection controls are unavailable for this recorded source.</p>
        )}
      </div>
    </>
  );
}
function LinkedRecords({
  items,
  onSelect,
}: {
  items: IntelRecord[];
  onSelect: (id: string) => void;
}) {
  return items.length ? (
    items.map((item) => (
      <button key={item.id} className="in-related" onClick={() => onSelect(item.id)}>
        <i className={`in-dot in-dot-${item.kind}`} />
        <span>{item.title}</span>
        <Icon name="chevron" />
      </button>
    ))
  ) : (
    <p>No linked records yet.</p>
  );
}
function EvidenceRecords({
  items,
  onSelect,
  relations,
}: {
  items: IntelRecord[];
  onSelect: (id: string) => void;
  relations: IntelEdge[];
}) {
  return items.length ? (
    items.map((evidence) => (
      <button
        key={evidence.id}
        className="in-evidence-record"
        onClick={() => onSelect(evidence.id)}
      >
        <span>
          <strong>{evidence.title}</strong>
          <Icon name="chevron" />
        </span>
        <small>{evidence.description}</small>
        <span className="in-evidence-meta">
          {relations.find((edge) => edge.from === evidence.id)?.label} · {evidence.status} ·{" "}
          {dateLabel(evidence.updated)} · {evidence.sourceIds.length}{" "}
          {evidence.sourceIds.length === 1 ? "source" : "sources"}
        </span>
        {evidence.limitations.map((limitation, index) => (
          <small key={index}>Limitation: {limitation}</small>
        ))}
      </button>
    ))
  ) : (
    <p>No observation or result is linked yet. Original sources are listed below.</p>
  );
}
export function RecordDetails({
  item,
  model,
  onAction,
  onSelect,
  onSource,
}: {
  item: IntelRecord;
  model: IntelligenceModel;
  onAction: (action: IntelAction, item: IntelRecord) => void;
  onSelect: (id: string) => void;
  onSource: (id: string) => void;
}) {
  const [tab, setTab] = useState("Details");
  const sources = model.sources.filter((source) => item.sourceIds.includes(source.id));
  const evidence = supportingEvidence(item.id, model);
  const upstream = model.edges
    .filter((edge) => edge.to === item.id)
    .flatMap((edge) => model.records.find((entry) => entry.id === edge.from) ?? []);
  const downstream = model.edges
    .filter((edge) => edge.from === item.id)
    .flatMap((edge) => model.records.find((entry) => entry.id === edge.to) ?? []);
  const actualTab = tab.startsWith("Evidence")
    ? `Evidence (${evidence.length})`
    : tab.startsWith("Used in")
      ? `Used in (${downstream.length})`
      : tab;
  return (
    <>
      {item.kind === "knowledge" && (
        <Tabs
          values={[
            "Details",
            `Evidence (${evidence.length})`,
            `Used in (${downstream.length})`,
            "History",
          ]}
          value={actualTab}
          onChange={setTab}
          label="Knowledge detail views"
        />
      )}
      {actualTab.startsWith("Evidence") ? (
        <>
          <DetailSection title="Linked observations and results">
            <EvidenceRecords
              items={evidence}
              onSelect={onSelect}
              relations={model.edges.filter((edge) => edge.to === item.id)}
            />
          </DetailSection>
          <DetailSection title="Original sources">
            {sources.length ? (
              sources.map((source) => (
                <button key={source.id} className="in-related" onClick={() => onSource(source.id)}>
                  <Icon name={source.icon} />
                  <span>{source.name}</span>
                  <Icon name="chevron" />
                </button>
              ))
            ) : (
              <p>No source evidence is attached.</p>
            )}
          </DetailSection>
        </>
      ) : actualTab.startsWith("Used in") ? (
        <DetailSection title="Influences">
          <LinkedRecords items={downstream} onSelect={onSelect} />
        </DetailSection>
      ) : actualTab === "History" ? (
        <DetailSection title="Record history">
          {item.history.length ? (
            <ol className="in-history">
              {item.history.map((entry, index) => (
                <li key={index}>{entry}</li>
              ))}
            </ol>
          ) : (
            <p>Version history is available in the original record.</p>
          )}
        </DetailSection>
      ) : (
        <>
          {item.kind !== "knowledge" && (
            <div className="in-inline-badges">
              <Badge tone={item.kind === "assumption" ? "amber" : "neutral"}>{item.status}</Badge>
              {item.conflict && <Badge tone="red">Conflicting evidence</Badge>}
            </div>
          )}
          <DetailSection
            title={item.kind === "knowledge" ? "Description" : "Summary"}
            action={
              item.kind === "knowledge" ? (
                <Button icon="edit" onClick={() => onAction("edit", item)}>
                  Edit
                </Button>
              ) : undefined
            }
          >
            <p>{item.description || item.title}</p>
          </DetailSection>
          <dl className="in-metadata">
            <div>
              <dt>Category</dt>
              <dd>
                <Badge tone={item.category === "Product" ? "blue" : "neutral"}>
                  {item.category}
                </Badge>
              </dd>
            </div>
            {item.kind === "assumption" && (
              <div>
                <dt>Assumption confidence</dt>
                <dd>
                  <Badge tone={confidenceTone(item.confidence)}>{item.confidence}</Badge>
                </dd>
              </div>
            )}
            <div>
              <dt>Last updated</dt>
              <dd>{dateLabel(item.updated)}</dd>
            </div>
            <div>
              <dt>Evidence</dt>
              <dd>
                {sources.length} {sources.length === 1 ? "source" : "sources"}
              </dd>
            </div>
          </dl>
          {(item.kind === "knowledge" || item.kind === "assumption") && (
            <DetailSection title="Linked evidence">
              <EvidenceRecords
                items={evidence}
                onSelect={onSelect}
                relations={model.edges.filter((edge) => edge.to === item.id)}
              />
              {sources.map((source) => (
                <button className="in-related" key={source.id} onClick={() => onSource(source.id)}>
                  <Icon name={source.icon} />
                  <span>{source.name}</span>
                  <Icon name="chevron" />
                </button>
              ))}
            </DetailSection>
          )}
          {(item.kind === "evidence" || item.kind === "result") && (
            <DetailSection title="Recorded limitations">
              {item.limitations.length ? (
                <ul className="in-bullets">
                  {item.limitations.map((limitation, index) => (
                    <li key={index}>{limitation}</li>
                  ))}
                </ul>
              ) : (
                <p>No limitations recorded.</p>
              )}
            </DetailSection>
          )}
          {item.points.length > 0 && (
            <DetailSection title="Key points">
              <ul className="in-bullets">
                {item.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </DetailSection>
          )}
          {item.rationale && (
            <DetailSection title={item.kind === "assumption" ? "Why we think this" : "Reasoning"}>
              <p>{item.rationale}</p>
            </DetailSection>
          )}
          {item.kind !== "knowledge" && (
            <>
              <DetailSection title="Based on">
                <LinkedRecords
                  items={upstream.filter(
                    (entry) =>
                      item.kind !== "assumption" || !["evidence", "result"].includes(entry.kind),
                  )}
                  onSelect={onSelect}
                />
                {(item.kind === "assumption" ? [] : sources).map((source) => (
                  <button
                    key={source.id}
                    className="in-related"
                    onClick={() => onSource(source.id)}
                  >
                    <Icon name={source.icon} />
                    <span>{source.name}</span>
                    <Icon name="chevron" />
                  </button>
                ))}
              </DetailSection>
              <DetailSection
                title={item.kind === "assumption" ? "Decisions this influences" : "Leads to"}
              >
                <LinkedRecords items={downstream} onSelect={onSelect} />
              </DetailSection>
            </>
          )}
          {item.validation.length > 0 && (
            <DetailSection
              title={
                item.kind === "assumption" ? "What would validate this?" : "Validation / next step"
              }
            >
              <ul className="in-bullets">
                {item.validation.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </DetailSection>
          )}
          {item.notes && (
            <DetailSection title="Notes">
              <p className="in-note">{item.notes}</p>
            </DetailSection>
          )}
        </>
      )}
      <div className="in-detail-actions">
        {item.kind === "knowledge" && (
          <>
            <Button icon="link" onClick={() => onAction("evidence", item)}>
              Add evidence
            </Button>
            <Button icon="clock" onClick={() => onAction("outdated", item)}>
              Mark outdated
            </Button>
            <Button icon="trash" danger onClick={() => onAction("delete", item)}>
              Delete
            </Button>
          </>
        )}
        {item.kind === "assumption" && (
          <>
            <Button icon="document" onClick={() => onAction("evidence", item)}>
              Add evidence
            </Button>
            <Button icon="search" onClick={() => onAction("research", item)}>
              Create research task
            </Button>
            <Button icon="data" onClick={() => onAction("promote", item)}>
              Validate & promote
            </Button>
            <Button onClick={() => onAction("reject", item)}>Reject</Button>
            <Button onClick={() => onAction("archive", item)}>Archive</Button>
          </>
        )}
        {item.kind === "decision" && (
          <Button icon="experiment" onClick={() => onAction("experiment", item)}>
            Create experiment
          </Button>
        )}
        {item.href && (
          <Link className="in-text-action" href={item.href}>
            Open original record
            <Icon name="external" />
          </Link>
        )}
      </div>
    </>
  );
}
export function GapDetails({
  item,
  model,
  onToggle,
  onSelect,
  onAction,
  onGraph,
}: {
  item: IntelRecord;
  model: IntelligenceModel;
  onToggle: (index: number) => void;
  onSelect: (id: string) => void;
  onAction: () => void;
  onGraph: () => void;
}) {
  const blocked = model.records.filter((entry) => item.blockedIds.includes(entry.id));
  return (
    <>
      <div className="in-inline-badges">
        <Badge tone={item.priority === "Critical blockers" ? "red" : "neutral"}>
          {item.priority === "Critical blockers" ? "Critical blocker" : item.priority}
        </Badge>
        <Badge>Missing evidence</Badge>
        <Badge>{item.category}</Badge>
      </div>
      <DetailSection title="The unanswered question">
        <div className="in-question">
          <strong>{item.rationale || item.title}</strong>
          <p>{item.description}</p>
        </div>
      </DetailSection>
      <DetailSection title="Why this gap exists">
        <h4>We know</h4>
        {item.known.length ? (
          <ul className="in-evidence-list in-evidence-known">
            {item.known.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        ) : (
          <p>No verified context is linked to this question.</p>
        )}
        <h4>We assume</h4>
        {item.assumed.length ? (
          <ul className="in-evidence-list in-evidence-assumed">
            {item.assumed.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        ) : (
          <p>No related assumptions recorded.</p>
        )}
        <h4>Missing</h4>
        <ul className="in-evidence-list in-evidence-missing">
          <li>{item.missing || "Direct evidence that resolves this question."}</li>
        </ul>
      </DetailSection>
      <DetailSection title="What it blocks">
        <LinkedRecords items={blocked} onSelect={onSelect} />
      </DetailSection>
      <DetailSection
        title="How to resolve this gap"
        action={
          <span className="in-progress">
            <progress
              value={item.completed.length}
              max={Math.max(1, item.validation.length)}
              aria-label="Resolution progress"
            />
            {item.completed.length} / {item.validation.length}
          </span>
        }
      >
        {item.validation.length ? (
          <div className="in-checklist">
            {item.validation.map((text, index) => (
              <label key={text}>
                <input
                  type="checkbox"
                  checked={item.completed.includes(index)}
                  disabled={!model.sample}
                  onChange={() => onToggle(index)}
                />
                <span>{text}</span>
              </label>
            ))}
          </div>
        ) : (
          <p>Add an evidence plan in the original record.</p>
        )}
      </DetailSection>
      <DetailSection title="Best next action">
        <div className="in-next-action">
          <Icon name="experiment" />
          <div>
            <strong>
              {item.category === "Pricing"
                ? "Test willingness to pay"
                : "Collect the missing evidence"}
            </strong>
            <p>
              {item.completed.length === item.validation.length && item.validation.length > 0
                ? "All planned steps are complete. Review the evidence."
                : "Resolve this question before relying on the affected decision."}
            </p>
          </div>
          <Button onClick={onAction}>Create research task</Button>
        </div>
      </DetailSection>
      <div className="in-gap-context">
        <span>{item.blockedIds.length} linked decisions</span>
        <Button icon="graph" onClick={onGraph}>
          View in graph
        </Button>
      </div>
    </>
  );
}
