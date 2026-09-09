"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useDemoExecution } from "@/lib/execution/storage";
import { executionActivity, nextExecutionDecision } from "@/lib/execution/projections";
import { label, type ExecutionRecord } from "@/lib/execution/contracts";
import { PageHeader, StatusBadge } from "../primitives";

export function DemoExecutionActivity() {
  const { records, error } = useDemoExecution();
  return (
    <>
      <PageHeader
        title="Activity"
        description="Actions, versions, reviews, and outcomes recorded by this browser's execution scenario."
        meta={<StatusBadge>Local simulation</StatusBadge>}
      />
      {error && <p role="alert">{error}</p>}
      <ExecutionActivity records={records} base="/demo/fieldwork" />
      <details className="ex-panel">
        <summary>Earlier business and source history</summary>
        <p>
          The original price and source updates remain in Brain. They are business knowledge
          updates, separate from execution outcomes.
        </p>
        <Link href="/demo/fieldwork/brain?view=learnings">Inspect business evidence →</Link>
      </details>
    </>
  );
}
export function ExecutionActivity({ records, base }: { records: ExecutionRecord[]; base: string }) {
  const params = useSearchParams();
  const id = params.get("record");
  const failures = params.get("filter") === "failures";
  const events = executionActivity(records).filter(
    (e) =>
      (!id || e.recordId === id) &&
      (!failures || e.outcome === "unknown" || ["failed", "blocked", "stopped"].includes(e.to)),
  );
  return (
    <section className="ex-workspace">
      <nav className="op-tabs" aria-label="Execution activity filters">
        <Link href={`${base}/activity${id ? `?record=${id}` : ""}`}>All activity</Link>
        <Link href={`${base}/activity?filter=failures${id ? `&record=${id}` : ""}`}>
          Failures and unknown outcomes
        </Link>
        {id && <Link href={`${base}/activity`}>All records</Link>}
      </nav>
      <div>
        {events.map((event) => (
          <article className="ex-panel" key={event.id}>
            <div className="ex-heading">
              <h3>
                <Link
                  href={`${base}/execution?record=${event.recordId}&section=${event.action === "result" || event.action === "learning" ? "results" : event.action.includes("review") ? "review" : "run"}`}
                >
                  {event.title} ↗
                </Link>
              </h3>
              <StatusBadge>{label(event.outcome === "unknown" ? "unknown" : event.to)}</StatusBadge>
            </div>
            <p>{event.detail}</p>
            <small>
              {event.at} · {event.actor} · version {event.version} · {label(event.action)}
            </small>
            <details>
              <summary>Trace references</summary>
              <p>Record: {event.recordId}</p>
              {event.reviewId && <p>Review: {event.reviewId}</p>}
              {event.attemptId && <p>Action attempt: {event.attemptId}</p>}
              {event.resultId && <p>Result: {event.resultId}</p>}
              {event.learningId && <p>Candidate: {event.learningId}</p>}
              <p>Evidence: {event.evidenceIds.join(", ") || "None supplied"}</p>
            </details>
          </article>
        ))}
        {!events.length && (
          <p className="ex-empty">
            No matching execution events returned. This does not establish provider health.
          </p>
        )}
      </div>
    </section>
  );
}
export function LearningCandidates({
  records,
  base,
}: {
  records: ExecutionRecord[];
  base: string;
}) {
  return (
    <section className="ex-workspace">
      <h3>Execution learning candidates</h3>
      <p>
        Business-specific observations from reviewed results. Separate review preserves their
        context and limitations.
      </p>
      {records.flatMap((record) =>
        record.learnings.map((learning) => (
          <article key={learning.id} className="ex-learning-links">
            <StatusBadge>{label(learning.promotionState)}</StatusBadge>
            <h4>{learning.statement}</h4>
            <p>{learning.evidence}</p>
            <p>Counterevidence: {learning.counterevidence}</p>
            <p>Conditions: {learning.conditions}</p>
            <p>
              {learning.applicabilityLimits} · {label(learning.replication)}
            </p>
            <Link href={`${base}/execution?record=${record.id}&section=results`}>
              Result → action → decision → evidence ↗
            </Link>
            <p>
              {learning.reviewer ?? "Learning review pending"} · {learning.date}
            </p>
          </article>
        )),
      )}
      {!records.some((record) => record.learnings.length) && (
        <p>No execution learning candidate yet. Review a recorded result before creating one.</p>
      )}
    </section>
  );
}
export function DemoLearningCandidates() {
  const { records, error } = useDemoExecution();
  return (
    <>
      {error && <p role="alert">{error}</p>}
      <LearningCandidates records={records} base="/demo/fieldwork" />
    </>
  );
}
export function OverviewExecutionLink() {
  const { records } = useDemoExecution();
  const next = nextExecutionDecision(records);
  return (
    <div className="ex-overview-next">
      <Link className="gd-primary" href={`/demo/fieldwork/execution?record=${next.recordId}`}>
        {next.title} ↗
      </Link>
      {next.learningId && (
        <p>
          {next.reason}{" "}
          <Link href={`/demo/fieldwork/execution?record=${next.sourceRecordId}&section=results`}>
            Result evidence →
          </Link>
        </p>
      )}
    </div>
  );
}
