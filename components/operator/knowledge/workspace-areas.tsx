"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, type ReactNode } from "react";
import type { JudgmentWorkspaceView } from "@/lib/ai-judgment/server";
import { currentVersion, label, type ExecutionRecord } from "@/lib/execution/contracts";
import type { KnowledgeHubModel } from "@/lib/operator/knowledge-hub";
import { workspaceActions } from "@/lib/operator/workspace-actions";
import { DecisionFlow } from "../decision-flow";

export type WorkspaceArea = "next" | "plan" | "create" | "results";

const groupLabels: Record<string, string> = {
  missing: "Missing input",
  review: "Awaiting review",
  setup: "Setup needed",
  failed: "Failed",
  uncertain: "Outcome uncertain",
};

const groupOrder = ["missing", "review", "setup", "failed", "uncertain"];

export function WorkspaceAreas({
  area,
  hub,
  judgment,
  records,
  executionError,
  children,
}: {
  area: WorkspaceArea;
  hub: KnowledgeHubModel;
  judgment: JudgmentWorkspaceView;
  records: ExecutionRecord[];
  executionError: string | null;
  children?: ReactNode;
}) {
  const params = useSearchParams();
  const businessId = hub.brief.business.id;
  const base = `/app/businesses/${businessId}`;
  const tab = params.get("tab");
  const selectedRecordId = params.get("record");
  const selectedRunId = params.get("run");
  const newWork = params.get("new") === "1";
  const hasRecordSelection = selectedRecordId !== null;
  const lessonsError =
    hub.lessons === null ? "Refresh to try loading your saved lessons again." : null;
  const actions = useMemo(
    () =>
      workspaceActions({
        businessId,
        hub,
        judgment,
        records,
        executionError,
      }),
    [businessId, executionError, hub, judgment, records],
  );

  function flowHref(recordId: string | null, stage: "prepare" | "run" | "learn") {
    const query = new URLSearchParams({ area, view: "flow", stage });
    if (recordId) query.set("record", recordId);
    else query.set("new", "1");
    return `${base}/execution?${query}`;
  }

  const primaryCreateHref = `${base}/execution?view=threads&lane=organic&compose=1`;

  return (
    <div className="wa-shell">
      <div className="wa-content">
        {area === "next" && (
          <NextActions tab={tab} actions={actions} executionError={executionError} base={base} />
        )}
        {area === "plan" && (
          <PlanArea
            tab={tab}
            judgment={judgment}
            records={records}
            executionError={executionError}
            base={base}
          >
            {children}
          </PlanArea>
        )}
        {area === "create" && (
          <CreateArea
            tab={tab}
            records={records}
            hasRecordSelection={hasRecordSelection}
            selectedRunId={selectedRunId}
            newWork={newWork}
            executionError={executionError}
            base={base}
            primaryCreateHref={primaryCreateHref}
            flowHref={flowHref}
          >
            {children}
          </CreateArea>
        )}
        {area === "results" && (
          <ResultsArea
            tab={tab}
            records={records}
            lessons={hub.lessons}
            hasRecordSelection={hasRecordSelection}
            selectedRunId={selectedRunId}
            base={base}
            executionError={executionError}
            lessonsError={lessonsError}
          >
            {children}
          </ResultsArea>
        )}
      </div>
    </div>
  );
}

function AreaIntro({ question, children }: { question: string; children?: ReactNode }) {
  return (
    <header className="wa-heading">
      <p>{question}</p>
      {children}
    </header>
  );
}

function NextActions({
  tab,
  actions,
  executionError,
  base,
}: {
  tab: string | null;
  actions: ReturnType<typeof workspaceActions>;
  executionError: string | null;
  base: string;
}) {
  const issueActions = actions.filter((item) => item.group !== "running");
  const runningActions = actions.filter((item) => item.group === "running");
  const showingProgress = tab === "progress";
  const visibleIssues = showingProgress ? [] : issueActions;
  const hasRows = showingProgress ? runningActions.length > 0 : issueActions.length > 0;
  return (
    <section className="wa-area">
      <AreaIntro question="What needs your attention now?">
        <nav className="wa-subtabs" aria-label="Next action views">
          <Link
            href={`${base}/execution?area=next`}
            aria-current={!showingProgress ? "page" : undefined}
          >
            Needs you
          </Link>
          <Link
            href={`${base}/execution?area=next&tab=progress`}
            aria-current={showingProgress ? "page" : undefined}
          >
            In progress
          </Link>
        </nav>
      </AreaIntro>
      {executionError && (
        <p className="wa-notice">Some execution records could not be loaded: {executionError}</p>
      )}
      {!hasRows && (
        <p className="wa-empty">
          {showingProgress
            ? "No in-progress work in the loaded records"
            : "No items requiring input in the loaded records"}
        </p>
      )}
      {groupOrder.map((group) => {
        const grouped = visibleIssues.filter((item) => item.group === group);
        if (!grouped.length) return null;
        return (
          <section className="wa-group" key={group} aria-labelledby={`wa-group-${group}`}>
            <h3 id={`wa-group-${group}`}>{groupLabels[group]}</h3>
            <div className="wa-rows">
              {grouped.map((item) => (
                <ActionRow key={item.id} item={item} />
              ))}
            </div>
          </section>
        );
      })}
      {showingProgress && runningActions.length > 0 && (
        <section className="wa-group" aria-labelledby="wa-group-running">
          <h3 id="wa-group-running">In progress</h3>
          <div className="wa-rows">
            {runningActions.map((item) => (
              <ActionRow key={item.id} item={item} />
            ))}
          </div>
        </section>
      )}
      <p className="wa-footnote">Showing the records available for this business.</p>
    </section>
  );
}

function ActionRow({ item }: { item: ReturnType<typeof workspaceActions>[number] }) {
  return (
    <article className="wa-row">
      <div className="wa-row-copy">
        <h4>{item.title}</h4>
        <p>{item.consequence}</p>
      </div>
      <span className="wa-state">{label(item.state)}</span>
      {item.reload ? (
        <a className="wa-row-action" href={item.href}>
          {item.action} <span aria-hidden="true">→</span>
        </a>
      ) : (
        <Link className="wa-row-action" href={item.href}>
          {item.action} <span aria-hidden="true">→</span>
        </Link>
      )}
    </article>
  );
}

function PlanArea({
  tab,
  judgment,
  records,
  executionError,
  base,
  children,
}: {
  tab: string | null;
  judgment: JudgmentWorkspaceView;
  records: ExecutionRecord[];
  executionError: string | null;
  base: string;
  children: ReactNode;
}) {
  return (
    <section className="wa-area">
      <AreaIntro question="What direction are you working from?">
        <nav className="wa-subtabs" aria-label="Growth plan views">
          <Link href={`${base}/execution?area=plan`} aria-current={!tab ? "page" : undefined}>
            Current direction
          </Link>
          <Link
            href={`${base}/execution?area=plan&tab=history`}
            aria-current={tab === "history" ? "page" : undefined}
          >
            History
          </Link>
          <Link
            href={`${base}/execution?area=plan&view=flow&stage=goal&new=1`}
            className="wa-plan-action"
          >
            New direction
          </Link>
        </nav>
      </AreaIntro>
      {!judgment.available && <p className="wa-notice">{judgment.message}</p>}
      {executionError && (
        <p className="wa-notice">Some execution records could not be loaded: {executionError}</p>
      )}
      {tab === "history" ? (
        judgment.available || judgment.runs.length > 0 ? (
          <RunHistory runs={judgment.runs} base={base} />
        ) : (
          <p className="wa-empty">Saved run history is unavailable until growth reasoning loads.</p>
        )
      ) : (
        children
      )}
      {tab !== "history" &&
        judgment.available &&
        !executionError &&
        records.length === 0 &&
        judgment.runs.length === 0 && (
          <p className="wa-empty">No saved direction is available in the loaded records.</p>
        )}
    </section>
  );
}

function RunHistory({ runs, base }: { runs: JudgmentWorkspaceView["runs"]; base: string }) {
  if (!runs.length)
    return <p className="wa-empty">No saved runs are available in the loaded records.</p>;
  return (
    <div className="wa-rows" role="list" aria-label="Growth run history">
      {runs.map((run) => (
        <article className="wa-row" role="listitem" key={run.id}>
          <div className="wa-row-copy">
            <h4>{run.question}</h4>
            <p>{run.createdAt}</p>
          </div>
          <span className="wa-state">{label(run.status)}</span>
          <Link
            className="wa-row-action"
            href={`${base}/execution?area=plan&view=flow&run=${encodeURIComponent(run.id)}&stage=decision`}
          >
            Open run <span aria-hidden="true">→</span>
          </Link>
        </article>
      ))}
    </div>
  );
}

function CreateArea({
  tab,
  records,
  hasRecordSelection,
  selectedRunId,
  newWork,
  executionError,
  base,
  primaryCreateHref,
  flowHref,
  children,
}: {
  tab: string | null;
  records: ExecutionRecord[];
  hasRecordSelection: boolean;
  selectedRunId: string | null;
  newWork: boolean;
  executionError: string | null;
  base: string;
  primaryCreateHref: string;
  flowHref: (recordId: string | null, stage: "prepare" | "run" | "learn") => string;
  children: ReactNode;
}) {
  const view = tab === "run" ? "run" : tab === "review" ? "review" : "prepare";
  const stage = view === "run" ? "run" : "prepare";
  const candidates = records.filter((record) =>
    view === "review"
      ? record.reviews.some(
          (review) =>
            review.version === currentVersion(record).number &&
            review.decision === "pending" &&
            review.type !== "result" &&
            review.type !== "learning",
        )
      : view === "run"
        ? ["running", "awaiting_outcomes", "ready_for_result_review"].includes(record.state) ||
          record.attempts.some((attempt) => attempt.version === currentVersion(record).number)
        : !record.attempts.some((attempt) => attempt.version === currentVersion(record).number),
  );
  const showingFlow = hasRecordSelection || !!selectedRunId || newWork;
  return (
    <section className="wa-area">
      <AreaIntro question="What are you preparing or testing?">
        <Link className="wa-primary" href={primaryCreateHref}>
          Create new work
        </Link>
      </AreaIntro>
      {executionError && (
        <p className="wa-notice">Some execution records could not be loaded: {executionError}</p>
      )}
      <nav className="wa-subtabs" aria-label="Create and test views">
        <Link
          href={`${base}/execution?area=create&tab=prepare`}
          aria-current={view === "prepare" ? "page" : undefined}
        >
          In preparation
        </Link>
        <Link
          href={`${base}/execution?area=create&tab=review`}
          aria-current={view === "review" ? "page" : undefined}
        >
          Awaiting review
        </Link>
        <Link
          href={`${base}/execution?area=create&tab=run`}
          aria-current={view === "run" ? "page" : undefined}
        >
          Attempts
        </Link>
      </nav>
      {showingFlow ? (
        <div className="wa-flow-selection">
          <Link href={areaBackHref(base)}>Back to work</Link>
          {children}
        </div>
      ) : executionError ? null : candidates.length ? (
        <div
          className="wa-rows"
          role="list"
          aria-label={
            view === "run"
              ? "Recorded attempts"
              : view === "review"
                ? "Work awaiting review"
                : "Work in preparation"
          }
        >
          {candidates.map((record) => {
            const plan = currentVersion(record).plan;
            return (
              <article className="wa-row" role="listitem" key={record.id}>
                <div className="wa-row-copy">
                  <h4>{plan.title}</h4>
                  <p>{plan.objective}</p>
                </div>
                <span className="wa-state">{label(record.state)}</span>
                <Link
                  className="wa-row-action"
                  href={
                    view === "review"
                      ? `${flowHref(record.id, stage)}&section=review`
                      : flowHref(record.id, stage)
                  }
                >
                  {view === "run"
                    ? "Open attempt"
                    : view === "review"
                      ? "Open review"
                      : "Inspect plan"}{" "}
                  <span aria-hidden="true">→</span>
                </Link>
              </article>
            );
          })}
        </div>
      ) : (
        <p className="wa-empty">
          {view === "run"
            ? "No attempts are available in the loaded records."
            : view === "review"
              ? "No work is awaiting review in the loaded records."
              : "No work is in preparation in the loaded records."}
        </p>
      )}
    </section>
  );
}

function areaBackHref(base: string) {
  return `${base}/execution?area=create`;
}

function ResultsArea({
  tab,
  records,
  lessons,
  hasRecordSelection,
  selectedRunId,
  base,
  executionError,
  lessonsError,
  children,
}: {
  tab: string | null;
  records: ExecutionRecord[];
  lessons: KnowledgeHubModel["lessons"];
  hasRecordSelection: boolean;
  selectedRunId: string | null;
  base: string;
  executionError: string | null;
  lessonsError?: string | null;
  children: ReactNode;
}) {
  const view = tab === "learning" || tab === "lessons" ? tab : "outcomes";
  const versionedResults = records.flatMap((record) => {
    const version = currentVersion(record).number;
    return record.results
      .filter((result) => result.version === version)
      .map((result) => ({ record, result }));
  });
  const versionedLearning = records.flatMap((record) => {
    const version = currentVersion(record).number;
    return record.learnings
      .filter(
        (learning) =>
          learning.version === version &&
          ["candidate", "changes_requested"].includes(learning.promotionState),
      )
      .map((learning) => ({ record, learning }));
  });
  const showingFlow = hasRecordSelection || !!selectedRunId;
  return (
    <section className="wa-area">
      <AreaIntro question="What did the work teach you?" />
      <DecisionFlow current="results" businessId={base.split("/").at(-1)} />
      <p className="wa-notice">
        Results become new evidence. Validate what they show before changing knowledge or direction.
      </p>
      {executionError && (
        <p className="wa-notice">Some execution records could not be loaded: {executionError}</p>
      )}
      {lessonsError && (
        <p className="wa-notice">Saved lessons could not be loaded: {lessonsError}</p>
      )}
      <nav className="wa-subtabs" aria-label="Results and learning views">
        <Link
          href={`${base}/execution?area=results&tab=outcomes`}
          aria-current={view === "outcomes" ? "page" : undefined}
        >
          Outcomes
        </Link>
        <Link
          href={`${base}/execution?area=results&tab=learning`}
          aria-current={view === "learning" ? "page" : undefined}
        >
          Learning to review
        </Link>
        <Link
          href={`${base}/execution?area=results&tab=lessons`}
          aria-current={view === "lessons" ? "page" : undefined}
        >
          Saved lessons
        </Link>
      </nav>
      {showingFlow ? (
        <div className="wa-flow-selection">
          <Link href={`${base}/execution?area=results&tab=${view}`}>Back to results</Link>
          {children}
        </div>
      ) : executionError && view !== "lessons" ? null : lessonsError &&
        view === "lessons" ? null : view === "outcomes" ? (
        <ResultRows items={versionedResults} base={base} />
      ) : view === "learning" ? (
        <LearningRows items={versionedLearning} base={base} />
      ) : (
        <LessonRows lessons={lessons} base={base} />
      )}
    </section>
  );
}

function ResultRows({
  items,
  base,
}: {
  items: { record: ExecutionRecord; result: ExecutionRecord["results"][number] }[];
  base: string;
}) {
  if (!items.length)
    return <p className="wa-empty">No outcomes are available in the loaded records.</p>;
  return (
    <div className="wa-rows" role="list" aria-label="Recorded outcomes">
      {items.map(({ record, result }) => (
        <article className="wa-row" role="listitem" key={result.id}>
          <div className="wa-row-copy">
            <h4>
              {currentVersion(record).plan.title} · {label(result.conclusion)}
            </h4>
            <p>{result.interpretation || result.primaryOutcome}</p>
          </div>
          <span className="wa-state">Version {result.version}</span>
          <Link
            className="wa-row-action"
            href={`${base}/execution?area=results&tab=outcomes&view=flow&record=${record.id}&stage=learn`}
          >
            Inspect outcome <span aria-hidden="true">→</span>
          </Link>
        </article>
      ))}
    </div>
  );
}

function LearningRows({
  items,
  base,
}: {
  items: { record: ExecutionRecord; learning: ExecutionRecord["learnings"][number] }[];
  base: string;
}) {
  if (!items.length)
    return <p className="wa-empty">No learning candidates are available in the loaded records.</p>;
  return (
    <div className="wa-rows" role="list" aria-label="Learning candidates">
      {items.map(({ record, learning }) => (
        <article className="wa-row" role="listitem" key={learning.id}>
          <div className="wa-row-copy">
            <h4>{learning.statement}</h4>
            <p>{learning.applicabilityLimits}</p>
          </div>
          <span className="wa-state">{label(learning.promotionState)}</span>
          <Link
            className="wa-row-action"
            href={`${base}/execution?area=results&tab=learning&view=flow&record=${record.id}&stage=learn`}
          >
            Review learning <span aria-hidden="true">→</span>
          </Link>
        </article>
      ))}
    </div>
  );
}

function LessonRows({ lessons, base }: { lessons: KnowledgeHubModel["lessons"]; base: string }) {
  if (!lessons?.length)
    return <p className="wa-empty">No saved lessons are available in the loaded records.</p>;
  return (
    <div className="wa-rows" role="list" aria-label="Saved lessons">
      {lessons.map((lesson) => (
        <article className="wa-row" role="listitem" key={lesson.id}>
          <div className="wa-row-copy">
            <h4>{lesson.title}</h4>
            <p>{lesson.statement}</p>
          </div>
          <span className="wa-state">{label(lesson.state)}</span>
          <Link
            className="wa-row-action"
            href={`${base}/memory?type=lessons&record=${encodeURIComponent(`lesson:${lesson.id}`)}`}
          >
            Open lesson <span aria-hidden="true">→</span>
          </Link>
        </article>
      ))}
    </div>
  );
}
