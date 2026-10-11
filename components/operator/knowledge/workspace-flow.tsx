"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { JudgmentRun } from "@/lib/ai-judgment/contracts";
import type { JudgmentWorkspaceView } from "@/lib/ai-judgment/server";
import { currentVersion, label, type ExecutionRecord } from "@/lib/execution/contracts";
import {
  currentWorkflowStage,
  linkedWorkflowRecord,
  workflowStages,
  type WorkflowStageId,
} from "@/lib/operator/workspace-flow";
import { JudgmentWorkspace } from "../judgment-workspace";
import { WorkflowExecutionPanel, type SaveExecution } from "../execution/workspace";
import { OperatorIcon } from "../operator-icon";

const stageNames: WorkflowStageId[] = ["goal", "evidence", "decision", "prepare", "run", "learn"];
const statuses = {
  pending: "Not started",
  active: "In progress",
  ready: "Ready",
  attention: "Needs attention",
  recorded: "Saved",
};

export function WorkspaceFlow({
  businessId,
  initial,
  initialRecords,
  initialQuestion,
  save,
  readOnly,
  error,
  context,
  area,
}: {
  businessId: string;
  initial: JudgmentWorkspaceView;
  initialRecords: ExecutionRecord[];
  initialQuestion?: string;
  save: SaveExecution;
  readOnly: boolean;
  error: string | null;
  context?: ReactNode;
  area?: "plan" | "create" | "results";
}) {
  const base = `/app/businesses/${businessId}`;
  const params = useSearchParams();
  const router = useRouter();
  const [runUpdates, setRunUpdates] = useState<JudgmentRun[]>([]);
  const [recordUpdates, setRecordUpdates] = useState<ExecutionRecord[]>([]);
  const runs = mergeRevisions(initial.runs, runUpdates);
  const records = mergeRevisions(initialRecords, recordUpdates);
  const requestedRun = params.get("run");
  const requestedRecord = params.get("record");
  const newGoal = params.get("new") === "1";
  const run = newGoal
    ? null
    : requestedRun
      ? (runs.find((item) => item.id === requestedRun) ?? null)
      : requestedRecord
        ? (runs.find((item) => item.preparedRecordId === requestedRecord) ?? null)
        : (runs[0] ?? null);
  const record = newGoal
    ? null
    : run
      ? linkedWorkflowRecord(run, records)
      : requestedRecord
        ? (records.find((item) => item.id === requestedRecord) ?? null)
        : null;
  const selectionError =
    !newGoal &&
    ((requestedRun && !run) ||
      (requestedRecord && !record) ||
      (run && requestedRecord && record?.id !== requestedRecord));
  const input = {
    run,
    record,
    available: initial.available,
    readOnly: record ? readOnly : initial.readOnly,
  };
  const stages = workflowStages(input);
  const current = currentWorkflowStage(input);
  const requestedStage = stageNames.find((id) => id === params.get("stage"));
  const stage: WorkflowStageId =
    area === "results"
      ? "learn"
      : area === "create"
        ? requestedStage === "run"
          ? "run"
          : "prepare"
        : area === "plan"
          ? requestedStage && ["goal", "evidence", "decision"].includes(requestedStage)
            ? requestedStage
            : run
              ? "decision"
              : "goal"
          : (requestedStage ?? current);
  const selectedStage = stages.find((item) => item.id === stage)!;
  const section = params.get("section");
  const activeSection =
    stage === "run"
      ? "run"
      : stage === "learn"
        ? "results"
        : section === "assets" || section === "review"
          ? section
          : "brief";
  function href(next: WorkflowStageId, extra: Record<string, string> = {}) {
    const query = new URLSearchParams({ view: "flow", stage: next });
    if (area)
      query.set(
        "area",
        next === "learn" ? "results" : next === "prepare" || next === "run" ? "create" : "plan",
      );
    if (run) query.set("run", run.id);
    else if (record) query.set("record", record.id);
    else if (newGoal) query.set("new", "1");
    Object.entries(extra).forEach(([key, value]) => query.set(key, value));
    return `${base}/execution?${query}`;
  }
  const updateRun = useCallback((next: JudgmentRun) => {
    setRunUpdates((items) => mergeRevisions(items, [next]));
  }, []);
  useEffect(() => {
    if (run?.status !== "active" || stage !== "evidence") return;
    const controller = new AbortController();
    const timer = setInterval(() => {
      void fetch(`/api/businesses/${businessId}/judgment?runId=${run.id}`, {
        credentials: "same-origin",
        cache: "no-store",
        signal: controller.signal,
      })
        .then(async (response) => {
          if (!response.ok) return;
          const data = (await response.json()) as { run: JudgmentRun };
          if (!controller.signal.aborted) updateRun(data.run);
        })
        .catch(() => undefined);
    }, 3000);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [businessId, run?.id, run?.status, stage, updateRun]);
  function receiveRun(next: JudgmentRun) {
    updateRun(next);
    if (next.id !== run?.id)
      router.replace(`${base}/execution?area=plan&view=flow&run=${next.id}&stage=decision`, {
        scroll: false,
      });
  }
  const unlinked = records.filter((item) => !runs.some((r) => r.preparedRecordId === item.id));
  const selectedCandidate = run?.proposal?.candidates.find(
    (item) => item.id === run.proposal?.selection.candidateId,
  );
  const noWorkNeeded =
    run?.status === "ready_for_review" &&
    (selectedCandidate?.workType === "maintain" || selectedCandidate?.workType === "wait");
  const selectedValue = run ? `run:${run.id}` : record ? `work:${record.id}` : "new";
  const judgmentView = {
    ...initial,
    runs: run ? [run, ...runs.filter((r) => r.id !== run.id)] : [],
  };

  return (
    <div className={`wf-shell ${area ? "wf-in-area" : ""}`}>
      {!area && (
        <div className="wf-heading">
          <div>
            <h2>
              {run
                ? "Your growth cycle"
                : record
                  ? "Your saved work"
                  : "What should we improve next?"}
            </h2>
            <p>Set a goal. Inspect the evidence. Review the work. Learn from the result.</p>
          </div>
          <a
            className="wf-map-link"
            href="https://second-brain-graph-delta.vercel.app/"
            target="_blank"
            rel="noreferrer"
          >
            System map <OperatorIcon name="arrow" />
          </a>
        </div>
      )}

      {!area && (runs.length > 0 || records.length > 0) && (
        <div className="wf-cycle-select">
          <label htmlFor="workflow-cycle">Saved cycle</label>
          <select
            id="workflow-cycle"
            value={selectionError ? "unavailable" : selectedValue}
            onChange={(event) => {
              const value = event.target.value;
              const query =
                value === "new"
                  ? "area=plan&view=flow&new=1&stage=goal"
                  : value.startsWith("run:")
                    ? `area=plan&view=flow&run=${encodeURIComponent(value.slice(4))}`
                    : `area=create&view=flow&record=${encodeURIComponent(value.slice(5))}`;
              router.push(`${base}/execution?${query}`, { scroll: false });
            }}
          >
            {selectionError && (
              <option value="unavailable" disabled>
                Requested cycle unavailable
              </option>
            )}
            <option value="new">Start a new goal</option>
            {runs.map((item) => (
              <option key={item.id} value={`run:${item.id}`}>
                {item.question.slice(0, 110)}
              </option>
            ))}
            {unlinked.map((item) => (
              <option key={item.id} value={`work:${item.id}`}>
                Saved work: {currentVersion(item).plan.title}
              </option>
            ))}
          </select>
          <Link href={`${base}/execution?area=create`}>Browse work</Link>
        </div>
      )}
      {selectionError ? (
        <div className="wf-empty" role="alert">
          <h3>This cycle is unavailable</h3>
          <p>
            Its run and work could not be matched in this business.
            {!area && " Select an accessible saved cycle above."}
          </p>
          {area && (
            <Link href={`${base}/execution?area=${area}${area === "plan" ? "&tab=history" : ""}`}>
              {area === "plan"
                ? "Open plan history"
                : area === "create"
                  ? "Back to work"
                  : "Back to results"}
            </Link>
          )}
        </div>
      ) : (
        <>
          {!area && (
            <nav className="wf-stages" aria-label="Growth cycle steps">
              {stages.map((item, index) => (
                <Link
                  key={item.id}
                  href={href(item.id)}
                  aria-current={stage === item.id ? "step" : undefined}
                  data-status={item.status}
                  scroll={false}
                >
                  <span className="wf-step-number">{index + 1}</span>
                  <span>
                    <strong>{item.title}</strong>
                    <small>{statuses[item.status]}</small>
                  </span>
                </Link>
              ))}
            </nav>
          )}
          {area === "plan" && run && (
            <nav className="wf-subtabs" aria-label="Growth plan detail">
              {(
                [
                  ["goal", "Direction"],
                  ["decision", "Recommendation"],
                  ["evidence", "Evidence"],
                ] as const
              ).map(([id, name]) => (
                <Link key={id} href={href(id)} aria-current={stage === id ? "page" : undefined}>
                  {name}
                </Link>
              ))}
            </nav>
          )}
          {area === "create" && record && (
            <nav className="wf-subtabs" aria-label="Work detail">
              <Link href={href("prepare")} aria-current={stage === "prepare" ? "page" : undefined}>
                Prepare & review
              </Link>
              <Link href={href("run")} aria-current={stage === "run" ? "page" : undefined}>
                Track attempts
              </Link>
              <Link href={href("learn")}>Record a result</Link>
            </nav>
          )}
          {(run || record) && (
            <div className="wf-direction">
              <div>
                <span>Saved goal</span>
                <p>{run?.question ?? (record && currentVersion(record).plan.objective)}</p>
              </div>
              <Link href={href("goal")} scroll={false}>
                Guide this cycle <OperatorIcon name="sliders" />
              </Link>
            </div>
          )}
          <section className="wf-stage-panel" aria-label={selectedStage.title}>
            <div className="wf-stage-heading">
              <div>
                <h3>
                  {area
                    ? {
                        goal: "What would you like to improve?",
                        evidence: "What supports this plan?",
                        decision: "Recommended direction",
                        prepare: "Prepare this work",
                        run: "Track this attempt",
                        learn: "What happened?",
                      }[stage]
                    : selectedStage.title}
                </h3>
                <p>{selectedStage.summary}</p>
              </div>
              <span className={`wf-status wf-status-${selectedStage.status}`}>
                {statuses[selectedStage.status]}
              </span>
            </div>
            <p className="wf-next">
              <strong>Next:</strong> {selectedStage.action}
            </p>
            {!area && stage !== current && (
              <p className="wf-return">
                <Link href={href(current)} scroll={false}>
                  Go to the current step: {stages.find((item) => item.id === current)?.title} →
                </Link>
              </p>
            )}
            {initial.readOnly && (
              <p className="wf-notice">
                This business is read only. You can inspect its saved work.
              </p>
            )}
            {(!record || run) &&
              (stage === "goal" || stage === "decision" || (stage === "learn" && !record)) && (
                <JudgmentWorkspace
                  key={`${businessId}:${run?.id ?? "new"}:${stage}`}
                  businessId={businessId}
                  initial={judgmentView}
                  initialQuestion={initialQuestion}
                  embedded
                  hideHistory={!!area}
                  panel={stage === "learn" ? "learn" : stage}
                  onRunChange={receiveRun}
                  onPrepared={(next) => {
                    updateRun(next);
                    router.push(
                      `${base}/execution?area=create&view=flow&run=${next.id}&stage=prepare`,
                      {
                        scroll: false,
                      },
                    );
                  }}
                />
              )}
            {(stage === "goal" || stage === "decision") && record && !run && (
              <div className="wf-empty">
                <h4>{currentVersion(record).plan.title}</h4>
                <p>
                  This work was saved without an attached reasoning run. Its plan contains the
                  objective, evidence and constraints.
                </p>
                <div className="wf-actions">
                  <Link className="op-button op-button-secondary" href={href("prepare")}>
                    Inspect or edit the plan
                  </Link>
                  <Link href={`${base}/execution?view=flow&new=1&stage=goal`}>
                    Set a new direction
                  </Link>
                </div>
              </div>
            )}
            {stage === "evidence" && (
              <div className="wf-evidence">
                <div className="wf-actions">
                  <Link className="op-button op-button-secondary" href={`${base}/memory`}>
                    Review business knowledge
                  </Link>
                  <Link href={`${base}/memory?view=manage`}>Add or correct evidence</Link>
                </div>
                {run ? (
                  <>
                    <p>
                      {run.context.evidence.length} sources saved with this run. A source being
                      included does not make its claims confirmed facts.
                    </p>
                    {run.context.evidence.map((evidence) => (
                      <details key={evidence.id} className="wf-source">
                        <summary>
                          <span>{label(evidence.kind)}</span>
                          <strong>{evidence.content.slice(0, 150)}</strong>
                        </summary>
                        <p>{evidence.content}</p>
                        <p className="wf-muted">
                          Source version {evidence.sourceVersion}. Retrieved{" "}
                          {new Date(evidence.retrievedAt).toLocaleDateString("en-GB", {
                            timeZone: "UTC",
                          })}
                          .
                        </p>
                        {evidence.limitations.length > 0 && <p>{evidence.limitations.join(" ")}</p>}
                        <Link href={evidence.locator}>Inspect original source</Link>
                      </details>
                    ))}
                    {run.context.omitted.length > 0 && (
                      <details className="wf-source">
                        <summary>Evidence not used ({run.context.omitted.length})</summary>
                        <ul>
                          {run.context.omitted.map((item) => (
                            <li key={item.id}>{item.reason}</li>
                          ))}
                        </ul>
                      </details>
                    )}
                    {run.research.map((item, index) => (
                      <p key={`${item.request.id}:${index}`}>
                        <strong>{item.request.question}</strong>
                        <br />
                        {label(item.status)}. {item.limitation}
                      </p>
                    ))}
                    <Link href={href("decision")} scroll={false}>
                      Open recommendation and run controls →
                    </Link>
                  </>
                ) : record ? (
                  <p>
                    The saved plan contains {currentVersion(record).plan.evidence.length} linked
                    sources. <Link href={href("prepare")}>Inspect its plan and prerequisites</Link>.
                  </p>
                ) : (
                  <p>
                    Start a goal to save the exact evidence used by the agent. You can review or add
                    business knowledge first.
                  </p>
                )}
              </div>
            )}
            {(stage === "prepare" || stage === "run" || stage === "learn") &&
              (record ? (
                <>
                  {stage === "prepare" && (
                    <nav className="wf-subtabs" aria-label="Prepare work">
                      {(["brief", "assets", "review"] as const).map((item) => (
                        <Link
                          key={item}
                          href={href("prepare", { section: item })}
                          aria-current={activeSection === item ? "page" : undefined}
                          scroll={false}
                        >
                          {item === "brief"
                            ? "Plan & direction"
                            : item === "assets"
                              ? "Assets"
                              : "Approvals"}
                        </Link>
                      ))}
                    </nav>
                  )}
                  {stage === "run" && (
                    <p className="wf-notice">
                      These controls track guided work. Live publishing and automatic provider stops
                      are not connected.
                    </p>
                  )}
                  <WorkflowExecutionPanel
                    record={record}
                    records={records}
                    base={base}
                    section={activeSection}
                    save={save}
                    readOnly={readOnly}
                    error={error}
                    onRecordChange={(next) =>
                      setRecordUpdates((items) => mergeRevisions(items, [next]))
                    }
                  />
                  {stage === "learn" && (
                    <div className="wf-next-cycle">
                      <h4>Use the outcome for the next decision</h4>
                      <p>
                        Review the result and lesson above. The next reasoning run can retrieve
                        eligible reviewed evidence.
                      </p>
                      <Link
                        className="op-button op-button-secondary"
                        href={run ? href("goal") : `${base}/execution?view=flow&new=1&stage=goal`}
                      >
                        Set the next direction
                      </Link>
                    </div>
                  )}
                </>
              ) : stage !== "learn" ? (
                <div className="wf-empty">
                  {noWorkNeeded ? (
                    <>
                      <h4>No new work is needed for this recommendation</h4>
                      <p>{selectedCandidate?.nextDecision}</p>
                      <Link href={href("decision")}>
                        Review the recommendation and revisit conditions
                      </Link>
                    </>
                  ) : run?.ledgerExperimentId ? (
                    <>
                      <h4>Experiment draft saved</h4>
                      <p>This cycle uses the experiment ledger for its design and approval.</p>
                      <Link
                        className="op-button op-button-secondary"
                        href={`${base}/execution/ledger`}
                      >
                        Review experiment draft
                      </Link>
                    </>
                  ) : (
                    <>
                      <h4>
                        {run?.preparedRecordId
                          ? "Prepared work could not load"
                          : "No work prepared for this cycle"}
                      </h4>
                      <p>
                        {error ??
                          "Inspect the recommendation and prepare the selected work when it is ready for review."}
                      </p>
                      <Link href={href("decision")}>Open the decision</Link>
                    </>
                  )}
                </div>
              ) : null)}
          </section>
          {run && (
            <details className="wf-system-notes">
              <summary>Saved run activity · {run.calls.length} model calls</summary>
              <p>
                {label(run.status)} · {label(run.phase)}. {run.stopReason}
              </p>
              <p>
                Reasoning cost recorded or reserved: ${(run.spentMicrousd / 1_000_000).toFixed(4)}.
                Run limit: ${(run.policy.maxRunMicrousd / 1_000_000).toFixed(2)}.
              </p>
              {run.calls.length === 0 ? (
                <p>No model call receipts have been saved yet.</p>
              ) : (
                <ol>
                  {run.calls.map((call) => (
                    <li key={call.operationId}>
                      {label(call.task)} · {call.model} · {label(call.status)}
                    </li>
                  ))}
                </ol>
              )}
              <p>{run.proposalHistory.length} earlier proposal versions retained.</p>
              {run.supersedesRunId && (
                <Link href={`${base}/execution?view=flow&run=${run.supersedesRunId}`}>
                  Inspect the previous direction
                </Link>
              )}
            </details>
          )}
          <details className="wf-system-notes">
            <summary>How this connects to the system map</summary>
            <a href="https://second-brain-graph-delta.vercel.app/" target="_blank" rel="noreferrer">
              Open the system map
            </a>
            <p>
              This step covers processes {selectedStage.modules}. Business knowledge and permissions
              support every step. Only saved model calls count as agent activity.
            </p>
            <p>
              Marketing strategist runs reasoning, research requests and evidence checks when an AI
              account and limits are configured. Other specialist roles remain definitions until
              their services are connected.
            </p>
            <p>
              Public research, live publishing, paid dispatch and continuous monitoring have
              separate connection requirements. A recorded operator outcome is not a provider
              receipt.
            </p>
          </details>
          {context && <div className="wf-context">{context}</div>}
        </>
      )}
    </div>
  );
}

function mergeRevisions<T extends { id: string; revision: number }>(
  original: T[],
  updates: T[],
): T[] {
  const merged = new Map(original.map((item) => [item.id, item]));
  for (const item of updates)
    if ((merged.get(item.id)?.revision ?? -1) <= item.revision) merged.set(item.id, item);
  return [...merged.values()];
}
