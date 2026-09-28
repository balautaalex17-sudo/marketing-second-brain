"use client";
import { CreativeControls } from "./creative-controls";
import { OutcomeImport } from "./outcome-import";
import { qualityChecks } from "@/lib/creative/contracts";

import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { EvidenceInspector, EvidenceLink } from "../evidence-inspector";
import { PageHeader, StatusBadge, ReviewDiff, BlockerPanel } from "../primitives";
import {
  currentVersion,
  label,
  reviewTypes,
  conclusions,
  type Command,
  type ExecutionRecord,
  type Plan,
  type ReviewType,
  type Result,
} from "@/lib/execution/contracts";
import { blockers, hasApproval, reviewTarget } from "@/lib/execution/workflow";
import { blankPlan } from "@/lib/execution/demo";
import { importLegacyDrafts, saveDemoCommand, useDemoExecution } from "@/lib/execution/storage";
import {
  executionLane,
  laneLabel,
  executionApps,
  matchesExecutionApp,
  appFilterQuery,
  type ExecutionApp,
  type MediaLane,
} from "@/lib/execution/threads";
import { ExecutionThreads } from "./threads";

export type SaveExecution = (
  id: string,
  revision: number,
  command: Command,
) => Promise<{ record?: ExecutionRecord; error?: string }>;
const views = ["threads", "queue", "campaigns", "experiments", "reviews", "results"] as const;
const sections = ["brief", "assets", "review", "run", "results"] as const;
export function DemoExecutionWorkspace() {
  const { records, error } = useDemoExecution();
  return (
    <ExecutionWorkspace
      records={records}
      base="/demo/fieldwork"
      demo
      error={error}
      save={async (id, revision, command) => ({
        record: await saveDemoCommand(id, revision, command),
      })}
    />
  );
}
export function AuthenticatedExecutionWorkspace({
  initialRecords,
  base,
  save,
  error,
  readOnly = false,
}: {
  initialRecords: ExecutionRecord[];
  base: string;
  save: SaveExecution;
  error: string | null;
  readOnly?: boolean;
}) {
  const [updates, setRecords] = useState<ExecutionRecord[]>([]);
  const latest = new Map(initialRecords.map((record) => [record.id, record]));
  for (const record of updates)
    if ((latest.get(record.id)?.revision ?? -1) < record.revision) latest.set(record.id, record);
  const records = [...latest.values()];
  return (
    <ExecutionWorkspace
      records={records}
      base={base}
      error={error}
      readOnly={readOnly}
      embedded
      save={async (id, revision, command) => {
        const result = await save(id, revision, command);
        if (result.record)
          setRecords((items) => [...items.filter((r) => r.id !== id), result.record!]);
        return result;
      }}
    />
  );
}
export function ExecutionWorkspace({
  records,
  base,
  save,
  demo = false,
  error,
  readOnly = false,
  embedded = false,
}: {
  records: ExecutionRecord[];
  base: string;
  save: SaveExecution;
  demo?: boolean;
  error: string | null;
  readOnly?: boolean;
  embedded?: boolean;
}) {
  const params = useSearchParams();
  const router = useRouter();
  const view =
    views.find((v) => v === params.get("view")) ?? (params.get("record") ? "queue" : "threads");
  const section = sections.find((v) => v === params.get("section")) ?? "brief";
  const requested = records.find((r) => r.id === params.get("record"));
  const lane: MediaLane =
    params.get("lane") === "paid"
      ? "paid"
      : params.get("lane") === "organic"
        ? "organic"
        : requested
          ? executionLane(requested)
          : "organic";
  const laneRecords = records.filter((r) => executionLane(r) === lane);
  const app: ExecutionApp =
    executionApps.find((option) => option.id === params.get("app"))?.id ?? "all";
  const appRecords = laneRecords.filter((record) => matchesExecutionApp(record, app));
  const selected = appRecords.find((r) => r.id === params.get("record"));
  const [query, setQuery] = useState("");
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const href = (record: ExecutionRecord, tab = "brief") =>
    `${base}/execution?view=${view}&lane=${executionLane(record)}&record=${record.id}&section=${tab}${matchesExecutionApp(record, app) ? appFilterQuery(app) : ""}`;
  async function dispatch(command: Command, record: ExecutionRecord | null | undefined = selected) {
    if (busy || readOnly || error) return false;
    setBusy(true);
    setFeedback("");
    try {
      const id = record?.id ?? crypto.randomUUID();
      const result = await save(id, record?.revision ?? 0, command);
      if (result.error || !result.record)
        throw new Error(result.error ?? "The change was not saved.");
      setFeedback(`Saved. ${result.record.events.at(-1)?.detail ?? ""}`);
      if (!record) router.push(href(result.record));
      return true;
    } catch (failure) {
      setFeedback(
        failure instanceof Error
          ? failure.message
          : "The change could not be saved. Reload and try again.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }
  const filtered = appRecords.filter((r) => {
    if (!currentVersion(r).plan.title.toLowerCase().includes(query.toLowerCase())) return false;
    if (view === "campaigns") return r.workType === "campaign";
    if (view === "experiments")
      return r.workType === "experiment" || r.workType === "research_study";
    if (view === "reviews")
      return r.reviews.some(
        (review) =>
          review.decision === "pending" &&
          review.version === currentVersion(r).number &&
          review.targetId === reviewTarget(r, review.type),
      );
    if (view === "results")
      return r.results.length > 0 || ["awaiting_outcomes", "stopped", "failed"].includes(r.state);
    return !["completed", "inconclusive", "cancelled", "stopped", "failed"].includes(r.state);
  });
  const evidence = (selected ? currentVersion(selected).plan.evidence : []).map((e) => ({
    ...e,
    kind: "Source" as const,
    excerpt: e.detail,
    limitation: demo
      ? "Synthetic evidence for this scenario; no measured causal effect."
      : "Operator-linked evidence; confirm authority in Business and Measurement.",
  }));
  const browseControls = (
    <>
      <nav className="xt-lanes" aria-label="Execution media">
        {(["organic", "paid"] as const).map((value) => (
          <Link
            key={value}
            href={`${base}/execution?view=${view}&lane=${value}${appFilterQuery(app)}`}
            aria-current={lane === value ? "page" : undefined}
          >
            {laneLabel(value)}
            <span>{records.filter((r) => executionLane(r) === value).length}</span>
          </Link>
        ))}
      </nav>
      <div className="ex-view-controls">
        <nav className="op-tabs ex-views" aria-label="Execution views">
          {views.map((v) => (
            <Link
              key={v}
              href={`${base}/execution?view=${v}&lane=${lane}${appFilterQuery(app)}`}
              aria-current={view === v ? "page" : undefined}
            >
              {label(v)}
            </Link>
          ))}
        </nav>
        <div className="ex-app-filter">
          <label>
            Filter by app
            <select
              value={app}
              onChange={(event) =>
                router.push(
                  `${base}/execution?view=${view}&lane=${lane}${appFilterQuery(event.target.value as ExecutionApp)}`,
                  { scroll: false },
                )
              }
            >
              <option value="all">All apps</option>
              {executionApps.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          {app !== "all" && (
            <Link
              href={`${base}/execution?view=${view}&lane=${lane}`}
              className="xt-text-button"
              scroll={false}
            >
              Clear app filter
            </Link>
          )}
        </div>
      </div>
    </>
  );
  return (
    <div
      className={`ex-workspace${view === "threads" ? " ex-thread-mode" : ""}${embedded && selected ? " ex-record-mode" : ""}`}
    >
      {embedded ? (
        !selected && <h2 className="kw-work-heading">Work</h2>
      ) : (
        <PageHeader
          title="Execution"
          description="Direct the work. Follow every step. Learn from the outcome."
          meta={
            <StatusBadge tone={demo ? "info" : "neutral"}>
              {demo ? "Local simulation · no real spend" : "Business records · guided work"}
            </StatusBadge>
          }
        />
      )}
      {embedded && selected ? (
        <details className="ex-browse-controls">
          <summary>Browse work · {laneLabel(lane)}</summary>
          {browseControls}
        </details>
      ) : (
        browseControls
      )}
      {app !== "all" && !appRecords.length && (
        <p className="ex-filter-empty">
          No work is planned for {executionApps.find((option) => option.id === app)?.label} in{" "}
          {laneLabel(lane)}.
        </p>
      )}
      {view === "reviews" && (
        <p>
          <Link href={`${base}/reviews`}>Open Business evidence review inbox →</Link>
        </p>
      )}
      {error && <BlockerPanel title="Execution records are unavailable">{error}</BlockerPanel>}
      {!demo && (
        <details className="ex-capabilities">
          <summary>Live execution remains blocked</summary>
          <p>
            Guided work and operator-reported outcomes can be saved. Automated candidate
            composition, current Measurement health, dispatch, secret resolution, alerts, and
            verified provider outcomes require their authoritative integrations. Paid execution
            remains NO_GO.
          </p>
          <Link href={`${base}/canary`}>Inspect existing canary readiness →</Link>
          <Link href={`${base}/execution/ledger`}>Inspect authoritative Ledger history →</Link>
        </details>
      )}
      <p className="ex-feedback" role="status" aria-live="polite">
        {busy ? "Saving…" : feedback}
      </p>
      {view === "threads" ? (
        <>
          {params.get("record") && !selected && (
            <p role="alert">
              That thread is not available in this business with the selected filters.
            </p>
          )}
          <ExecutionThreads
            key={`${lane}:${params.get("compose") === "1"}`}
            initiallyComposing={params.get("compose") === "1"}
            records={appRecords}
            app={app}
            selected={selected}
            lane={lane}
            base={base}
            demo={demo}
            disabled={busy || readOnly || !!error}
            create={(command) => dispatch(command, null)}
          />
        </>
      ) : selected ? (
        <EvidenceInspector evidence={evidence}>
          <div className="ex-record-head">
            <div>
              <Link
                href={`${base}/execution?view=${view}&lane=${lane}${appFilterQuery(app)}`}
                className="op-text-link"
              >
                ← {label(view)}
              </Link>
              <h2>{currentVersion(selected).plan.title}</h2>
              <p>
                {label(selected.workType)} · Version {currentVersion(selected).number} ·{" "}
                {currentVersion(selected).plan.owner}
              </p>
            </div>
            <StatusBadge tone={selected.state === "blocked" ? "warning" : "neutral"}>
              {label(selected.state)}
            </StatusBadge>
          </div>
          <nav className="ex-sections" aria-label="Execution record sections">
            {sections.map((s) => (
              <Link
                key={s}
                href={href(selected, s)}
                aria-current={section === s ? "page" : undefined}
              >
                {s === "assets" ? "Assets / variants" : label(s)}
              </Link>
            ))}
          </nav>
          <fieldset className="ex-disabled-scope" disabled={busy || readOnly || !!error}>
            <ExecutionDetail
              key={`${selected.id}:${section}`}
              record={selected}
              records={records}
              base={base}
              section={section}
              dispatch={async (command, record) => {
                await dispatch(command, record);
              }}
              demo={demo}
            />
          </fieldset>
        </EvidenceInspector>
      ) : (
        <>
          {params.get("record") && (
            <p role="alert">That execution record was not found in this business.</p>
          )}
          <div className="ex-toolbar">
            <label>
              Find work
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search titles"
              />
            </label>
            {view !== "results" && view !== "reviews" && (
              <button
                className="op-button"
                disabled={busy || readOnly || !!error}
                onClick={() =>
                  router.push(
                    `${base}/execution?view=threads&lane=${lane}&compose=1${appFilterQuery(app)}`,
                  )
                }
              >
                New thread
              </button>
            )}
          </div>
          <div className="ex-list" role="list" aria-label={`${label(view)} records`}>
            <div className="ex-list-labels" aria-hidden="true">
              <span>Work / next action</span>
              <span>Owner / due</span>
              <span>Status / mode</span>
              <span>Budget</span>
            </div>
            {filtered.map((record) => {
              const p = currentVersion(record).plan;
              const reasons = blockers(record);
              const next = record.results.length
                ? "Review outcome and learning"
                : record.state === "awaiting_outcomes"
                  ? "Record observed outcomes"
                  : record.state === "running"
                    ? "Finish work or request stop"
                    : record.attempts.length
                      ? "Inspect exact action outcome"
                      : (reasons[0] ?? "Start reviewed work");
              return (
                <article role="listitem" className="ex-row" key={record.id}>
                  <div>
                    <Link
                      className="ex-title"
                      href={href(
                        record,
                        view === "results" ? "results" : view === "reviews" ? "review" : "brief",
                      )}
                    >
                      {p.title}
                      <span aria-hidden="true">↗</span>
                    </Link>
                    <p>
                      {label(record.workType)} · {p.channel}
                    </p>
                    <span className="ex-next">{next}</span>
                    {p.campaignId && (
                      <Link
                        className="ex-association"
                        href={`${base}/execution?view=campaigns&record=${p.campaignId}`}
                      >
                        Linked campaign →
                      </Link>
                    )}
                  </div>
                  <div>
                    <span>{p.owner}</span>
                    <small>{p.dueDate || "No due date"}</small>
                  </div>
                  <div>
                    <StatusBadge>{label(record.state)}</StatusBadge>
                    <small>{demo ? "Local simulation" : "Guided / operator reported"}</small>
                  </div>
                  <div>
                    <span>{money(p.budget.lifetimeMinor, p.scope.currency)}</span>
                    <small>{demo ? "No real spend" : "Proposed only"}</small>
                  </div>
                </article>
              );
            })}
            {!filtered.length && (
              <div className="ex-empty">
                <h2>
                  {view === "results"
                    ? "Outcomes belong here"
                    : `No ${view === "queue" ? "open work" : view} in this view`}
                </h2>
                <p>
                  {view === "results"
                    ? "Finish a reviewed work item to record observations, costs, interpretation, and the next decision."
                    : view === "reviews"
                      ? "Open a thread and request a review. Pending reviews will appear here."
                      : "Start a new thread or open another view to continue."}
                </p>
              </div>
            )}
          </div>
          <p className="ex-scope">
            {demo
              ? "Fieldwork execution scenario · September 2026 · EUR · synthetic local records. Separate from August business records and marketing-reference charts."
              : "Only records returned for the current business and role. Outcomes entered here are operator reports, not verified provider measurements."}
          </p>
          {demo && view === "queue" && (
            <button
              className="op-text-link"
              disabled={busy || readOnly || !!error}
              onClick={async () => {
                try {
                  setFeedback(
                    `Imported ${await importLegacyDrafts()} earlier drafts. Original browser drafts are preserved.`,
                  );
                } catch (e) {
                  setFeedback(e instanceof Error ? e.message : "Import failed.");
                }
              }}
            >
              Bring earlier saved study drafts into Execution
            </button>
          )}
        </>
      )}
    </div>
  );
}

export function WorkflowExecutionPanel({
  record,
  records,
  base,
  section,
  save,
  readOnly,
  error,
  onRecordChange,
}: {
  record: ExecutionRecord;
  records: ExecutionRecord[];
  base: string;
  section: "brief" | "assets" | "review" | "run" | "results";
  save: SaveExecution;
  readOnly: boolean;
  error: string | null;
  onRecordChange: (record: ExecutionRecord) => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const version = currentVersion(record);
  const saveLock = useRef(false);
  const evidence = version.plan.evidence.map((item) => ({
    ...item,
    kind: "Source" as const,
    excerpt: item.detail,
    limitation: "Operator-linked evidence; confirm authority in Business and Measurement.",
  }));

  async function dispatch(command: Command, target: ExecutionRecord | null = record) {
    if (saveLock.current || readOnly || error) return;
    saveLock.current = true;
    setBusy(true);
    setFeedback("");
    try {
      const id = target?.id ?? crypto.randomUUID();
      const result = await save(id, target?.revision ?? 0, command);
      if (result.error || !result.record)
        throw new Error(result.error ?? "The change was not saved.");
      const saved = result.record;
      if (target) {
        onRecordChange(saved);
        setFeedback(`Saved. ${saved.events.at(-1)?.detail ?? ""}`);
      } else {
        setFeedback("New work saved. Opening the saved execution record.");
        router.push(
          `${base}/execution?view=queue&lane=${executionLane(saved)}&record=${saved.id}&section=${section}`,
        );
      }
    } catch (failure) {
      setFeedback(
        failure instanceof Error
          ? failure.message
          : "The change could not be saved. Reload and try again.",
      );
    } finally {
      saveLock.current = false;
      setBusy(false);
    }
  }

  return (
    <EvidenceInspector evidence={evidence}>
      <section className="ex-workflow-panel wf-execution" aria-label="Current execution work">
        <header className="ex-record-head">
          <div>
            <span className="xt-muted">Guided work · {label(record.workType)}</span>
            <h2>{version.plan.title}</h2>
            <p>
              Version {version.number} · {version.plan.owner}
            </p>
          </div>
          <StatusBadge tone={record.state === "blocked" ? "warning" : "neutral"}>
            {label(record.state)}
          </StatusBadge>
        </header>
        {error && <BlockerPanel title="Execution records are unavailable">{error}</BlockerPanel>}
        <p className="ex-feedback" role="status" aria-live="polite">
          {busy ? "Saving…" : feedback}
        </p>
        <fieldset className="ex-disabled-scope" disabled={busy || readOnly || !!error}>
          <ExecutionDetail
            key={`${record.id}:${section}:${record.revision}`}
            record={record}
            records={records}
            base={base}
            section={section}
            dispatch={async (command, target) => {
              await dispatch(command, target === undefined ? record : target);
            }}
            demo={false}
          />
        </fieldset>
      </section>
    </EvidenceInspector>
  );
}

type DetailProps = {
  record: ExecutionRecord;
  records: ExecutionRecord[];
  base: string;
  section: (typeof sections)[number];
  dispatch: (command: Command, record?: ExecutionRecord | null) => Promise<void>;
  demo: boolean;
};
function ExecutionDetail({ record, records, base, section, dispatch, demo }: DetailProps) {
  const version = currentVersion(record);
  const plan = version.plan;
  const [editing, setEditing] = useState(false);
  const [shownVersion, setShownVersion] = useState(version.number);
  const displayed = record.versions.find((v) => v.number === shownVersion) ?? version;
  const related = records.filter((r) => currentVersion(r).plan.campaignId === record.id);
  const learningSource = records.find((r) =>
    r.learnings.some((l) => l.id === plan.sourceLearningId),
  );
  if (section === "brief")
    return (
      <div className="ex-detail-grid">
        <section className="ex-main">
          {learningSource && (
            <p>
              <Link href={`${base}/execution?record=${learningSource.id}&section=results`}>
                Source candidate learning and reviewed result →
              </Link>
            </p>
          )}
          <div className="ex-heading">
            <h3>Brief</h3>
            {!record.attempts.length &&
              !["cancelled", "completed", "inconclusive"].includes(record.state) && (
                <button
                  className="op-button op-button-secondary"
                  onClick={() => setEditing(!editing)}
                >
                  {editing ? "Close editor" : "Edit as new version"}
                </button>
              )}
          </div>
          {editing ? (
            <PlanEditor
              key={version.number}
              plan={plan}
              records={records.filter((r) => r.workType === "campaign" && r.id !== record.id)}
              save={async (p) => {
                await dispatch({ type: "edit", plan: p });
              }}
            />
          ) : (
            <>
              <p className="ex-objective">{plan.objective}</p>
              <dl className="ex-facts">
                {Object.entries({
                  ...(plan.hypothesis ? { Hypothesis: plan.hypothesis } : {}),
                  Rationale: plan.rationale,
                  "Primary metric / completion": plan.primaryMetric,
                  "Secondary metrics": plan.secondaryMetrics,
                  Audience: plan.audience,
                  "Information value": plan.informationValue,
                  Counterevidence: plan.counterevidence,
                  Unknowns: plan.unknowns,
                  Guardrails: plan.guardrails,
                  Prerequisites: plan.prerequisites,
                  "Stop conditions": plan.stopConditions,
                }).map(([key, val]) => (
                  <Fact key={key} name={key}>
                    {val || "Not supplied"}
                  </Fact>
                ))}
              </dl>
              <div className="ex-evidence">
                <h3>Supporting evidence</h3>
                {plan.evidence.map((e) => (
                  <div key={e.id}>
                    <EvidenceLink id={e.id}>{e.title}</EvidenceLink>
                    <p>{e.detail}</p>
                  </div>
                ))}
                {!plan.evidence.length && <p>No supporting sources linked.</p>}
              </div>
              <details className="ex-panel">
                <summary>Study design and measurement limits</summary>
                <dl className="ex-facts">
                  {Object.entries({
                    Method: label(plan.methodology),
                    "Control / baseline": plan.baseline,
                    Assignment: plan.assignment,
                    "Sample requirements": plan.sampleRequirements,
                    "Measurement window": plan.measurementWindow,
                    "Contamination risks": plan.contaminationRisks,
                    "Delayed outcomes": plan.delayedOutcomes,
                  }).map(([key, val]) => (
                    <Fact key={key} name={key}>
                      {val || "Not supplied"}
                    </Fact>
                  ))}
                </dl>
                <p>
                  No statistical confidence, sample size, or causal effect is calculated from this
                  plan.
                </p>
              </details>
              {!!related.length && (
                <section className="ex-panel">
                  <h3>Campaign work</h3>
                  {related.map((r) => (
                    <p key={r.id}>
                      <Link href={`${base}/execution?record=${r.id}`}>
                        {currentVersion(r).plan.title} →
                      </Link>{" "}
                      · {label(r.workType)}
                    </p>
                  ))}
                </section>
              )}
            </>
          )}
        </section>
        <aside className="ex-aside">
          <Scope plan={plan} />
          <Budget record={record} />
          <section className="ex-panel">
            <h3>Version history</h3>
            <label>
              Inspect version
              <select
                value={displayed.number}
                onChange={(e) => setShownVersion(Number(e.target.value))}
              >
                {record.versions.map((v) => (
                  <option key={v.id} value={v.number}>
                    Version {v.number} · {v.author}
                  </option>
                ))}
              </select>
            </label>
            <p>
              {displayed.createdAt} ·{" "}
              {displayed.number === 1
                ? "Initial version"
                : displayed.changedFields.map(fieldLabel).join(", ")}
            </p>
            <p>{displayed.plan.title}</p>
            <p>{displayed.plan.objective}</p>
            <p>{displayed.plan.prerequisites}</p>
            {displayed.number > 1 && (
              <details>
                <summary>Compare this revision</summary>
                <ReviewDiff
                  beforeLabel={`Version ${displayed.number - 1}`}
                  afterLabel={`Version ${displayed.number}`}
                  before={
                    <VersionChanges
                      plan={record.versions[displayed.number - 2].plan}
                      fields={displayed.changedFields}
                    />
                  }
                  after={<VersionChanges plan={displayed.plan} fields={displayed.changedFields} />}
                />
              </details>
            )}
          </section>
          <Link href={`${base}/activity?record=${record.id}`}>Open full audit trail →</Link>
        </aside>
      </div>
    );
  if (section === "assets")
    return (
      <section className="ex-main">
        <div className="ex-heading">
          <h3>Creative comparison · version {version.number}</h3>
          <Link href={`${base}/execution?record=${record.id}&section=brief`}>
            Edit assets in a new brief version →
          </Link>
        </div>
        {plan.assets.length ? (
          <div className="ex-assets">
            {plan.assets.map((asset) => (
              <article className="ex-asset" key={asset.id}>
                {["/fieldwork/desk-kit.svg", "/fieldwork/workspace-cover.svg"].includes(
                  asset.assetUrl,
                ) && (
                  <Image
                    src={asset.assetUrl}
                    alt={asset.concept || asset.name}
                    width={720}
                    height={400}
                    unoptimized
                  />
                )}
                <small>
                  {asset.name} · {label(asset.format)} · version {version.number}
                </small>
                <h3>{asset.hook || asset.name}</h3>
                <p>{asset.copy}</p>
                <dl className="ex-facts">
                  {Object.entries({
                    Angle: asset.angle,
                    Claim: asset.claim,
                    Offer: asset.offer,
                    CTA: asset.cta,
                    Audience: asset.audience,
                    Channel: asset.channel,
                    Concept: asset.concept,
                    "Asset reference": asset.assetUrl,
                    "Destination / email version": asset.destinationVersion,
                    Rights: label(asset.rights),
                  }).map(([key, val]) => (
                    <Fact key={key} name={key}>
                      {val || "Not supplied"}
                    </Fact>
                  ))}
                </dl>
                <CreativeControls
                  key={`${asset.id}:${version.number}`}
                  record={record}
                  assetId={asset.id}
                />
              </article>
            ))}
          </div>
        ) : (
          <div className="ex-empty">
            <h3>No creative assets required yet</h3>
            <p>
              Add structured copy, image/video references, landing pages, or emails when the work
              needs them.
            </p>
          </div>
        )}
        <p className="ex-scope">
          Catalogue coverage does not imply connection or execution capability. No asset is
          published from this workspace.
        </p>
      </section>
    );
  if (section === "review") return <ReviewPanel record={record} dispatch={dispatch} demo={demo} />;
  if (section === "run") return <RunPanel record={record} dispatch={dispatch} demo={demo} />;
  return <ResultsPanel record={record} dispatch={dispatch} base={base} demo={demo} />;
}

function Field({
  name,
  value = "",
  label: title,
  area = false,
  required = false,
}: {
  name: string;
  value?: string | number | null;
  label: string;
  area?: boolean;
  required?: boolean;
}) {
  return (
    <label>
      {title}
      {area ? (
        <textarea
          name={name}
          defaultValue={value ?? ""}
          rows={3}
          maxLength={4000}
          required={required}
        />
      ) : (
        <input name={name} defaultValue={value ?? ""} maxLength={4000} required={required} />
      )}
    </label>
  );
}
function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}
function money(minor: number | null, currency: string) {
  return minor === null
    ? "Unknown"
    : new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(minor / 100);
}
function Scope({ plan }: { plan: Plan }) {
  return (
    <section className="ex-panel">
      <h3>Evidence and scope</h3>
      <dl className="ex-facts">
        <Fact name="Dataset">{plan.scope.dataset}</Fact>
        <Fact name="Period">{plan.scope.period}</Fact>
        <Fact name="Units / currency">
          {plan.scope.units} · {plan.scope.currency}
        </Fact>
        <Fact name="Source status">{label(plan.scope.status)}</Fact>
        <Fact name="Source freshness">{label(plan.evidenceState)}</Fact>
        <Fact name="Measurement health">{label(plan.measurementHealth)}</Fact>
        <Fact name="Attribution">{plan.scope.attribution}</Fact>
        <Fact name="Limits">{plan.scope.limitations}</Fact>
      </dl>
    </section>
  );
}
function Budget({ record }: { record: ExecutionRecord }) {
  const p = currentVersion(record).plan;
  const budget = p.budget;
  const attempt = record.attempts.at(-1);
  const result = record.results.at(-1);
  const remaining =
    result?.actualSpendMinor !== null &&
    result?.actualSpendMinor !== undefined &&
    budget.lifetimeMinor !== null
      ? budget.lifetimeMinor - result.actualSpendMinor
      : null;
  return (
    <section className="ex-panel">
      <h3>Budget and delivery</h3>
      <dl className="ex-facts">
        <Fact name="Account">{p.account || "Not connected"}</Fact>
        <Fact name="Destination">{p.destination || "Not supplied"}</Fact>
        <Fact name="Schedule">
          {p.scheduleStart || "Not scheduled"}
          {p.scheduleEnd ? ` → ${p.scheduleEnd}` : ""} · {p.timezone}
        </Fact>
        <Fact name="Proposed lifetime / daily">
          {money(budget.lifetimeMinor, p.scope.currency)} /{" "}
          {money(budget.dailyMinor, p.scope.currency)}
        </Fact>
        <Fact name="Allocated">{money(budget.allocatedMinor, p.scope.currency)}</Fact>
        <Fact name="Reserved">
          {record.mode === "demo" ? "Simulation only: " : ""}
          {money(attempt?.reservationMinor ?? 0, p.scope.currency)}
        </Fact>
        <Fact name="Actual spend">
          {record.mode === "demo"
            ? `${money(0, p.scope.currency)} real spend; no provider connected`
            : money(result?.actualSpendMinor ?? null, p.scope.currency)}
        </Fact>
        <Fact name="Remaining">{money(remaining, p.scope.currency)}</Fact>
        <Fact name="Production cost (reported / planned)">
          {money(result?.productionCostMinor ?? null, p.scope.currency)} /{" "}
          {money(budget.productionCostMinor, p.scope.currency)}
        </Fact>
        <Fact name="Authority / provider cap">
          {money(budget.authorityCapMinor, p.scope.currency)} /{" "}
          {money(budget.providerCapMinor, p.scope.currency)}
        </Fact>
        <Fact name="Pacing / projected overspend">
          Unknown; no live delivery or billing evidence
        </Fact>
      </dl>
      <p>A local budget governor does not guarantee a provider billing limit.</p>
    </section>
  );
}

function PlanEditor({
  plan,
  records,
  save,
}: {
  plan: Plan;
  records: ExecutionRecord[];
  save: (plan: Plan) => Promise<void>;
}) {
  const [assets, setAssets] = useState(plan.assets);
  const [sources, setSources] = useState(plan.evidence);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next = structuredClone(plan);
    for (const key of Object.keys(plan) as (keyof Plan)[])
      if (typeof plan[key] === "string" && form.has(key))
        (next as unknown as Record<string, unknown>)[key] = String(form.get(key));
    next.prerequisitesResolved = form.get("prerequisitesResolved") === "on";
    next.campaignId = String(form.get("campaignId") ?? "") || null;
    for (const key of Object.keys(plan.budget) as (keyof Plan["budget"])[]) {
      const value = form.get(`budget.${key}`);
      next.budget[key] = value === "" || value === null ? null : Math.round(Number(value) * 100);
    }
    for (const key of [
      "dataset",
      "period",
      "units",
      "currency",
      "attribution",
      "limitations",
    ] as const)
      next.scope[key] = String(form.get(`scope.${key}`));
    next.assets = assets.map(
      (asset, index) =>
        Object.fromEntries(
          Object.entries(asset).map(([key, value]) => [
            key,
            form.has(`asset.${index}.${key}`) ? String(form.get(`asset.${index}.${key}`)) : value,
          ]),
        ) as Plan["assets"][number],
    );
    next.evidence = sources.map(
      (source, index) =>
        Object.fromEntries(
          Object.keys(source).map((key) => [
            key,
            String(form.get(`source.${index}.${key}`) ?? source[key as keyof typeof source]),
          ]),
        ) as Plan["evidence"][number],
    );
    await save(next);
  }
  return (
    <form className="ex-form" onSubmit={submit}>
      <p>
        Saving creates a new version. Earlier versions and their review decisions remain in history.
      </p>
      <div className="ex-form-grid">
        <Field name="title" label="Title" value={plan.title} required />
        <Field name="owner" label="Owner" value={plan.owner} required />
        <Field name="objective" label="Objective" value={plan.objective} required area />
        <Field name="hypothesis" label="Hypothesis, if applicable" value={plan.hypothesis} area />
        <Field name="rationale" label="Rationale" value={plan.rationale} area />
        <Field
          name="primaryMetric"
          label="Primary metric / completion criteria"
          value={plan.primaryMetric}
          required
          area
        />
        <Field
          name="prerequisites"
          label="Prerequisites and exact scope"
          value={plan.prerequisites}
          required
          area
        />
        <Field
          name="stopConditions"
          label="Stop conditions"
          value={plan.stopConditions}
          required
          area
        />
        <label className="ex-checkbox">
          <input
            type="checkbox"
            name="prerequisitesResolved"
            defaultChecked={plan.prerequisitesResolved}
          />
          Prerequisites resolved for the scope written above
        </label>
        <label>
          Evidence state
          <select name="evidenceState" defaultValue={plan.evidenceState}>
            {["unknown", "current", "stale", "conflicting"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Measurement readiness
          <select name="measurementHealth" defaultValue={plan.measurementHealth}>
            {["unknown", "review_required", "fit_for_completion_check"].map((v) => (
              <option value={v} key={v}>
                {label(v)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Associated campaign
          <select name="campaignId" defaultValue={plan.campaignId ?? ""}>
            <option value="">None</option>
            {records.map((r) => (
              <option value={r.id} key={r.id}>
                {currentVersion(r).plan.title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <details open>
        <summary>Evidence and study design</summary>
        <div className="ex-form-grid">
          {(
            [
              "counterevidence",
              "unknowns",
              "informationValue",
              "secondaryMetrics",
              "guardrails",
              "baseline",
              "assignment",
              "sampleRequirements",
              "measurementWindow",
              "contaminationRisks",
              "delayedOutcomes",
            ] as const
          ).map((k) => (
            <Field key={k} name={k} label={fieldLabel(k)} value={plan[k]} area />
          ))}
          <label>
            Methodology
            <select name="methodology" defaultValue={plan.methodology}>
              {["operational_check", "qualitative", "exploratory", "controlled"].map((m) => (
                <option key={m} value={m}>
                  {label(m)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {sources.map((source, index) => (
          <div className="ex-form-grid ex-source-editor" key={source.id}>
            {Object.entries(source).map(([key, val]) => (
              <Field
                key={key}
                name={`source.${index}.${key}`}
                label={`Source ${index + 1} ${fieldLabel(key)}`}
                value={typeof val === "string" ? val : ""}
                required
              />
            ))}
          </div>
        ))}
        <button
          type="button"
          className="op-text-link"
          onClick={() =>
            setSources((items) => [
              ...items,
              { id: crypto.randomUUID(), title: "", detail: "", source: "", recordedAt: "" },
            ])
          }
        >
          Add source reference
        </button>
      </details>
      <details>
        <summary>Delivery, budget and reporting scope</summary>
        <div className="ex-form-grid">
          {(
            [
              "channel",
              "audience",
              "destination",
              "account",
              "positioning",
              "offer",
              "tracking",
              "dueDate",
              "scheduleStart",
              "scheduleEnd",
              "timezone",
              "decisionId",
            ] as const
          ).map((k) => (
            <Field key={k} name={k} label={fieldLabel(k)} value={plan[k]} />
          ))}
          {Object.entries(plan.budget).map(([key, val]) => (
            <Field
              key={key}
              name={`budget.${key}`}
              label={`${fieldLabel(key.replace("Minor", ""))} (${plan.scope.currency}; blank = unknown)`}
              value={val === null ? "" : val / 100}
            />
          ))}
          {(["dataset", "period", "units", "currency", "attribution", "limitations"] as const).map(
            (k) => (
              <Field
                key={k}
                name={`scope.${k}`}
                label={`Reporting ${k}`}
                value={plan.scope[k]}
                required
              />
            ),
          )}
        </div>
      </details>
      <details>
        <summary>Structured creative assets and variants ({assets.length})</summary>
        {assets.map((asset, index) => (
          <div className="ex-form-grid ex-source-editor" key={asset.id}>
            {Object.entries(asset)
              .filter(([key]) => key !== "creative" && !["id", "format", "rights"].includes(key))
              .map(([key, value]) => (
                <Field
                  key={key}
                  name={`asset.${index}.${key}`}
                  label={`${asset.name} · ${fieldLabel(key)}`}
                  value={typeof value === "object" ? "" : value}
                  area={key === "copy"}
                />
              ))}
            <label>
              Format
              <select name={`asset.${index}.format`} defaultValue={asset.format}>
                {["image", "video", "copy", "landing_page", "email"].map((v) => (
                  <option key={v} value={v}>
                    {label(v)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Rights review
              <select name={`asset.${index}.rights`} defaultValue={asset.rights}>
                {["unknown", "review_required", "reviewed"].map((v) => (
                  <option key={v} value={v}>
                    {label(v)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ))}
        <button
          type="button"
          className="op-text-link"
          onClick={() =>
            setAssets((items) => [
              ...items,
              {
                id: crypto.randomUUID(),
                name: `Variant ${items.length + 1}`,
                hook: "",
                angle: "",
                claim: "",
                offer: "",
                format: "copy",
                cta: "",
                audience: plan.audience,
                channel: plan.channel,
                concept: "",
                copy: "",
                assetUrl: "",
                destinationVersion: "",
                rights: "unknown",
              },
            ])
          }
        >
          Add creative variant
        </button>
      </details>
      <button className="op-button" type="submit">
        Save new version
      </button>
    </form>
  );
}
function fieldLabel(text: string) {
  return label(text.replace(/([a-z])([A-Z])/g, "$1 $2"));
}
function VersionChanges({ plan, fields }: { plan: Plan; fields: string[] }) {
  function value(item: unknown): ReactNode {
    if (item === null || item === "") return "Not specified";
    if (typeof item === "boolean") return item ? "Yes" : "No";
    if (Array.isArray(item))
      return item.length ? item.map((entry, i) => <div key={i}>{value(entry)}</div>) : "None";
    if (typeof item === "object")
      return (
        <dl>
          {Object.entries(item).map(([key, entry]) => (
            <div key={key}>
              <dt>{fieldLabel(key)}</dt>
              <dd>{value(entry)}</dd>
            </div>
          ))}
        </dl>
      );
    return String(item);
  }
  return (
    <dl className="ex-facts">
      {fields.map((field) => (
        <div key={field}>
          <dt>{fieldLabel(field)}</dt>
          <dd>{value(plan[field as keyof Plan])}</dd>
        </div>
      ))}
    </dl>
  );
}

function ReviewPanel({
  record,
  dispatch,
  demo,
}: Pick<DetailProps, "record" | "dispatch" | "demo">) {
  const [type, setType] = useState<ReviewType>(
    record.state === "ready_for_result_review" ? "result" : "study",
  );
  return (
    <section className="ex-main">
      <h3>Review exact version {currentVersion(record).number}</h3>
      <p>
        Study, creative, execution, budget, result, and learning decisions have separate meanings.{" "}
        {demo
          ? "All decisions here are local rehearsal records."
          : "Guided work reviews do not grant provider or spend authority."}
      </p>
      <div className="ex-toolbar">
        <label>
          Review type
          <select value={type} onChange={(e) => setType(e.target.value as ReviewType)}>
            {reviewTypes.map((t) => (
              <option value={t} key={t}>
                {label(t)} {t === "execution" || t === "budget" ? "authorization review" : "review"}
              </option>
            ))}
          </select>
        </label>
        <button
          className="op-button"
          onClick={() => dispatch({ type: "request_review", reviewType: type })}
        >
          Request exact-version review
        </button>
      </div>
      <div className="ex-reviews">
        {[...record.reviews].reverse().map((review) => (
          <article key={review.id} className="ex-panel">
            <div className="ex-heading">
              <h3>
                {label(review.type)} · version {review.version}
              </h3>
              <StatusBadge>{label(review.decision)}</StatusBadge>
            </div>
            <p>
              Requested by {review.requestedBy} · {review.requestedAt}
            </p>
            <small>Exact target: {review.targetId}</small>
            {review.decision === "pending" &&
            review.version === currentVersion(record).number &&
            review.targetId === reviewTarget(record, review.type) ? (
              <form
                className="ex-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  const submitter = (event.nativeEvent as SubmitEvent)
                    .submitter as HTMLButtonElement;
                  void dispatch({
                    type: "review",
                    reviewType: review.type,
                    decision: submitter.value as "approved" | "changes_requested" | "rejected",
                    notes: String(data.get("notes")),
                    conditions: String(data.get("conditions")),
                    creativeChecks: data.getAll(
                      "creativeCheck",
                    ) as (typeof qualityChecks)[number][],
                  });
                }}
              >
                {review.type === "creative" &&
                  currentVersion(record).plan.assets.some((a) => a.creative) && (
                    <fieldset>
                      <legend>Inspect the exact output and source rights</legend>
                      {qualityChecks.map((check) => (
                        <label key={check} style={{ display: "block" }}>
                          <input type="checkbox" name="creativeCheck" value={check} />{" "}
                          {check.replace(/([A-Z])/g, " $1")}
                        </label>
                      ))}
                    </fieldset>
                  )}
                <Field name="notes" label="Review reason / notes" required area />
                <Field
                  name="conditions"
                  label="Conditions (incorporate into a new version before execution)"
                />
                <div className="ex-actions">
                  <button className="op-button" value="approved">
                    Approve this version
                  </button>
                  <button className="op-button op-button-secondary" value="changes_requested">
                    Request changes
                  </button>
                  <button className="op-button op-button-secondary" value="rejected">
                    Reject
                  </button>
                </div>
              </form>
            ) : (
              <>
                <p>{review.notes}</p>
                {review.conditions && <p>Conditions: {review.conditions}</p>}
                <small>
                  {review.reviewer ?? "Superseded by a newer version or result"} ·{" "}
                  {review.reviewedAt ?? ""}
                </small>
              </>
            )}
          </article>
        ))}
      </div>
      {!record.reviews.length && <p className="ex-empty">No review requested for this record.</p>}
    </section>
  );
}

function RunPanel({ record, dispatch, demo }: Pick<DetailProps, "record" | "dispatch" | "demo">) {
  const attempt = record.attempts.at(-1);
  const reasons = blockers(record);
  const pendingStop = attempt && attempt.stop !== "not_requested";
  return (
    <div className="ex-detail-grid">
      <section className="ex-main">
        <h3>{demo ? "Rehearse the action" : "Guide the work"}</h3>
        <p>
          {demo
            ? "Every control below changes only this browser's synthetic record. No provider receives a request."
            : "Record the start and completion of manual work. Publishing and paid provider actions remain disabled."}
        </p>
        {!attempt && (
          <>
            <ul className="op-limitations">
              {reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
            <div className="ex-actions">
              <button
                className="op-button"
                disabled={!!reasons.length}
                onClick={() => dispatch({ type: "start" })}
              >
                {demo ? "Request simulated execution" : "Start guided work"}
              </button>
              <button
                className="op-button op-button-secondary"
                disabled={!!reasons.length}
                onClick={() => dispatch({ type: "schedule" })}
              >
                Record schedule
              </button>
              <button
                className="op-text-link"
                onClick={() =>
                  dispatch({ type: "cancel", reason: "Operator cancelled before execution." })
                }
              >
                Cancel work
              </button>
            </div>
          </>
        )}
        {attempt && (
          <section className="ex-panel">
            <h3>
              {demo ? "Attempt" : "Guided work record"} · version {attempt.version}
            </h3>
            <dl className="ex-facts">
              <Fact name={demo ? "Action confirmation" : "Guided action record"}>
                {label(attempt.confirmation)}
              </Fact>
              <Fact name={demo ? "Stop confirmation" : "Operator stop record"}>
                {label(attempt.stop)}
              </Fact>
              <Fact name="Requested">{attempt.requestedAt}</Fact>
              <Fact name={demo ? "Execution confirmed" : "Provider confirmation"}>
                {demo
                  ? (attempt.confirmedAt ?? "Not confirmed")
                  : "Not connected; operator report only"}
              </Fact>
              <Fact name="Exact account / channel">
                {attempt.account || "No provider account"} · {attempt.channel}
              </Fact>
              <Fact name="Receipt note">{attempt.note}</Fact>
            </dl>
            {demo &&
              !["confirmed_paused"].includes(attempt.stop) &&
              (pendingStop || attempt.confirmation !== "confirmed_executed") && (
                <div className="ex-actions">
                  <button
                    className="op-button op-button-secondary"
                    disabled={
                      (pendingStop ? attempt.stop : attempt.confirmation) !== "pending_dispatch"
                    }
                    onClick={() =>
                      dispatch({
                        type: "provider_update",
                        outcome: "acknowledged",
                        note: "Synthetic acknowledgement; final outcome not confirmed.",
                      })
                    }
                  >
                    Simulate acknowledgement
                  </button>
                  <button
                    className="op-button op-button-secondary"
                    onClick={() =>
                      dispatch({
                        type: "provider_update",
                        outcome: "unknown",
                        note: "Synthetic timeout; reconcile exact action instead of retrying.",
                      })
                    }
                  >
                    Simulate unknown outcome
                  </button>
                  <button
                    className="op-button"
                    onClick={() =>
                      dispatch({
                        type: "provider_update",
                        outcome: "confirmed",
                        note: pendingStop
                          ? "Synthetic exact-account pause readback."
                          : "Synthetic action delivery confirmed for the reviewed version.",
                      })
                    }
                  >
                    {pendingStop ? "Simulate confirmed pause" : "Simulate confirmed execution"}
                  </button>
                </div>
              )}
            <div className="ex-actions">
              {record.state === "running" && attempt.stop === "not_requested" && (
                <button className="op-button" onClick={() => dispatch({ type: "finish" })}>
                  Finish work; await outcomes
                </button>
              )}
              {["ready", "running", "blocked", "awaiting_outcomes"].includes(record.state) &&
                attempt.stop === "not_requested" && (
                  <button
                    className="op-button op-button-secondary"
                    onClick={() =>
                      dispatch({ type: "stop", reason: "Operator requested a bounded stop." })
                    }
                  >
                    {demo ? "Request simulated stop" : "Record manual stop"}
                  </button>
                )}
            </div>
            {record.state === "running" && attempt.stop === "not_requested" && (
              <form
                className="ex-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  void dispatch({
                    type: "fail",
                    reason: String(new FormData(event.currentTarget).get("failureReason")),
                  });
                }}
              >
                <Field name="failureReason" label="Known work failure" required />
                <button className="op-button op-button-secondary">Record work failure</button>
              </form>
            )}
          </section>
        )}
      </section>
      <aside className="ex-aside">
        <Budget record={record} />
        <Scope plan={currentVersion(record).plan} />
      </aside>
    </div>
  );
}

function ResultsPanel({
  record,
  dispatch,
  base,
  demo,
}: Pick<DetailProps, "record" | "dispatch" | "base" | "demo">) {
  const plan = currentVersion(record).plan;
  const result = record.results.at(-1);
  const learning = record.learnings.at(-1);
  const ready =
    ["awaiting_outcomes", "ready_for_result_review", "stopped", "failed"].includes(record.state) &&
    !hasApproval(record, "result");
  const [editing, setEditing] = useState(!result);
  return (
    <div className="ex-detail-grid">
      <section className="ex-main">
        <h3>Intention → observation → interpretation</h3>
        <OutcomeImport record={record} />
        <p className="ex-objective">{plan.objective}</p>
        <p>
          Approved delivery: version {record.attempts.at(-1)?.version ?? "not executed"} ·{" "}
          {plan.audience || "Audience unspecified"} · {plan.primaryMetric}
        </p>
        {!result && !ready && (
          <div className="ex-empty">
            <h3>No outcomes recorded yet</h3>
            <p>
              Review and finish this work before interpreting its outcome. Completion alone does not
              establish effectiveness.
            </p>
          </div>
        )}
        {result && (
          <>
            <ResultSummary result={result} currency={plan.scope.currency} demo={demo} />
            {!hasApproval(record, "result") && (
              <div className="ex-actions">
                <Link
                  className="op-button"
                  href={`${base}/execution?record=${record.id}&section=review`}
                >
                  Open result review
                </Link>
                <button
                  className="op-button op-button-secondary"
                  onClick={() => setEditing(!editing)}
                >
                  Append corrected outcome
                </button>
              </div>
            )}
          </>
        )}
        {ready && editing && (
          <ResultForm
            key={result?.id ?? "new"}
            record={record}
            demo={demo}
            save={async (input) => {
              await dispatch({ type: "result", result: input });
            }}
          />
        )}
        {hasApproval(record, "result") && !learning && (
          <form
            className="ex-form ex-panel"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              void dispatch({
                type: "learning",
                learning: {
                  statement: String(data.get("statement")),
                  evidence: String(data.get("evidence")),
                  counterevidence: String(data.get("counterevidence")),
                  conditions: String(data.get("conditions")),
                  applicabilityLimits: String(data.get("applicabilityLimits")),
                  replication: "replication_needed",
                },
              });
            }}
          >
            <h3>Create a candidate learning</h3>
            <p>
              This stays a business-specific observation candidate until separately reviewed. It
              never becomes a global rule automatically.
            </p>
            <Field name="statement" label="Candidate statement" required area />
            <Field name="evidence" label="Result evidence" required area value={result?.evidence} />
            <Field
              name="counterevidence"
              label="Counterevidence and unknowns"
              required
              area
              value={plan.counterevidence}
            />
            <Field
              name="conditions"
              label="Applicable conditions"
              required
              area
              value={`${plan.audience}; ${plan.channel}`}
            />
            <Field
              name="applicabilityLimits"
              label="Applicability limits"
              required
              area
              value="This business and recorded scope only. No causal or universal growth claim."
            />
            <button className="op-button">Create candidate learning</button>
          </form>
        )}
        {learning && (
          <section className="ex-panel">
            <h3>{learning.statement}</h3>
            <StatusBadge>{label(learning.promotionState)}</StatusBadge>
            <p>{learning.applicabilityLimits}</p>
            <p>
              {label(learning.replication)} · {learning.reviewer ?? "Not reviewed"}
            </p>
            <Link href={`${base}/${demo ? "brain?view=learnings" : "memory"}`}>
              Trace this candidate in Brain →
            </Link>
            <p>
              <Link href={`${base}/execution?record=${record.id}&section=review`}>
                Request separate learning review →
              </Link>
            </p>
            <button
              className="op-button op-button-secondary"
              onClick={() =>
                dispatch(
                  {
                    type: "create",
                    workType: "research_study",
                    plan: {
                      ...blankPlan(demo ? "demo" : "authenticated"),
                      title: `Investigate: ${learning.statement}`.slice(0, 180),
                      objective:
                        "Investigate the limits and open questions of this candidate learning.",
                      methodology: "qualitative",
                      rationale: learning.statement,
                      evidence: plan.evidence,
                      counterevidence: learning.counterevidence,
                      unknowns: learning.applicabilityLimits,
                      audience: plan.audience,
                      channel: plan.channel,
                      decisionId: plan.decisionId,
                      sourceLearningId: learning.id,
                    },
                  },
                  null,
                )
              }
            >
              Create linked follow-up research
            </button>
          </section>
        )}
      </section>
      <aside className="ex-aside">
        <Scope plan={plan} />
        <Budget record={record} />
        <Link href={`${base}/activity?record=${record.id}`}>
          Inspect delivery, stops, and review history →
        </Link>
      </aside>
    </div>
  );
}
function ResultSummary({
  result,
  currency,
  demo,
}: {
  result: Result;
  currency: string;
  demo: boolean;
}) {
  return (
    <section className="ex-panel">
      <h3>{label(result.conclusion)}</h3>
      <p>{result.interpretation}</p>
      <dl className="ex-facts">
        {Object.entries({
          "What happened": result.primaryOutcome,
          "Secondary outcomes": result.secondaryOutcomes,
          [demo ? "Actually delivered" : "Operator-reported delivery"]:
            `Version ${result.deliveredVersion} · ${result.actualAt} · ${result.actualChannel} · ${result.actualAccount}`,
          [demo ? "Confirmation" : "Outcome record"]: label(result.confirmation),
          Deviations: result.deviations,
          "Failures / interruptions": `${result.failures || "None reported"} / ${result.interruptions || "None reported"}`,
          "Actual spend": money(result.actualSpendMinor, currency),
          "Production cost": money(result.productionCostMinor, currency),
          "Control / baseline": result.baseline,
          "Period / sample": `${result.period} · ${result.sample}`,
          "Delayed outcomes": result.delayedOutcomes,
          "Attribution limits": result.attributionLimitations,
          "Data quality": label(result.dataQuality),
          Evidence: result.evidence,
          "Next action": label(result.nextAction),
          Source: label(result.source),
        }).map(([key, val]) => (
          <Fact key={key} name={key}>
            {val || "Not supplied"}
          </Fact>
        ))}
      </dl>
    </section>
  );
}
function ResultForm({
  record,
  demo,
  save,
}: {
  record: ExecutionRecord;
  demo: boolean;
  save: (result: Extract<Command, { type: "result" }>["result"]) => Promise<void>;
}) {
  const plan = currentVersion(record).plan;
  return (
    <form
      className="ex-form ex-panel"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const get = (key: string) => String(data.get(key) ?? "");
        void save({
          deliveredVersion: record.attempts.at(-1)?.version ?? 1,
          actualAt: get("actualAt"),
          actualChannel: get("actualChannel"),
          actualAccount: get("actualAccount"),
          deviations: get("deviations"),
          failures: get("failures"),
          interruptions: get("interruptions"),
          primaryOutcome: get("primaryOutcome"),
          secondaryOutcomes: get("secondaryOutcomes"),
          baseline: get("baseline"),
          period: get("period"),
          sample: get("sample"),
          delayedOutcomes: get("delayedOutcomes"),
          attributionLimitations: get("attributionLimitations"),
          dataQuality: get("dataQuality") as Result["dataQuality"],
          evidence: get("evidence"),
          actualSpendMinor: demo
            ? 0
            : get("actualSpend")
              ? Math.round(Number(get("actualSpend")) * 100)
              : null,
          productionCostMinor: get("productionCost")
            ? Math.round(Number(get("productionCost")) * 100)
            : null,
          conclusion: get("conclusion") as Result["conclusion"],
          interpretation: get("interpretation"),
          nextAction: get("nextAction") as Result["nextAction"],
        });
      }}
    >
      <h3>Record observed outcomes</h3>
      <div className="ex-form-grid">
        <Field name="primaryOutcome" label="Primary observed outcome" required area />
        <Field name="secondaryOutcomes" label="Secondary observations" area />
        <Field
          name="actualAt"
          label="Actual execution time (ISO, UTC)"
          value={record.attempts.at(-1)?.confirmedAt ?? ""}
          required
        />
        <Field name="actualChannel" label="Actual channel" value={plan.channel} required />
        <Field name="actualAccount" label="Actual account" value={plan.account} />
        <Field name="deviations" label="Deviations from approved plan" required area />
        <Field name="failures" label="Failures" area />
        <Field name="interruptions" label="Interruptions / stops" area />
        <Field name="baseline" label="Control or baseline" value={plan.baseline} />
        <Field name="period" label="Measurement period" required />
        <Field name="sample" label="Actual sample / completion count" required />
        <Field
          name="delayedOutcomes"
          label="Delayed outcomes and what remains unknown"
          required
          area
        />
        <Field
          name="attributionLimitations"
          label="Attribution limitations"
          value={plan.scope.attribution}
          required
          area
        />
        <Field name="evidence" label="Observed evidence / source references" required area />
        <Field name="interpretation" label="Interpretation and its limits" required area />
        {!demo && (
          <Field
            name="actualSpend"
            label={`Actual spend (${plan.scope.currency}; blank = unknown)`}
          />
        )}
        <Field
          name="productionCost"
          label={`Production cost (${plan.scope.currency}; blank = unknown)`}
        />
        <label>
          Data quality
          <select name="dataQuality">
            <option value="completion_only">Completion check only</option>
            <option value="limited">Limited evidence</option>
            <option value="invalid">Invalid evidence</option>
          </select>
        </label>
        <label>
          Conclusion
          <select name="conclusion" defaultValue="inconclusive">
            {conclusions
              .filter((c) => !["supported", "not_supported"].includes(c))
              .map((c) => (
                <option value={c} key={c}>
                  {label(c)}
                </option>
              ))}
          </select>
        </label>
        <label>
          Next action
          <select name="nextAction" defaultValue="gather_more_evidence">
            {[
              "continue",
              "stop",
              "revise",
              "replicate",
              "expand",
              "reduce_exposure",
              "gather_more_evidence",
              "propose_another_experiment",
              "no_further_action",
            ].map((a) => (
              <option value={a} key={a}>
                {label(a)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p>No statistical or causal verdict is generated here. Missing costs remain unknown.</p>
      <button className="op-button">Save outcome for review</button>
    </form>
  );
}
