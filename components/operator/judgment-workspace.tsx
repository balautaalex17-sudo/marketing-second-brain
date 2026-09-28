"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { JudgmentRun } from "@/lib/ai-judgment/contracts";
import type { JudgmentWorkspaceView } from "@/lib/ai-judgment/server";

export type JudgmentWorkspacePanel = "goal" | "decision" | "learn";

export type JudgmentWorkspaceProps = {
  businessId: string;
  initial: JudgmentWorkspaceView;
  initialQuestion?: string;
  embedded?: boolean;
  hideHistory?: boolean;
  panel?: JudgmentWorkspacePanel;
  onRunChange?: (run: JudgmentRun) => void;
  onPrepared?: (run: JudgmentRun) => void;
};

export function JudgmentWorkspace(props: JudgmentWorkspaceProps) {
  const params = useSearchParams();
  const requestedRun = params.get("run");
  return (
    <JudgmentRunWorkspace
      key={`${props.businessId}:${requestedRun ?? "latest"}`}
      {...props}
      requestedRun={requestedRun}
      selectedRecord={params.has("record")}
    />
  );
}

function JudgmentRunWorkspace({
  businessId,
  initial,
  initialQuestion = "",
  embedded = false,
  hideHistory = false,
  panel,
  onRunChange,
  onPrepared,
  requestedRun,
  selectedRecord,
}: JudgmentWorkspaceProps & { requestedRun: string | null; selectedRecord: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const [run, setRun] = useState<JudgmentRun | null>(
    (requestedRun ? initial.runs.find((item) => item.id === requestedRun) : initial.runs[0]) ??
      null,
  );
  const [question, setQuestion] = useState(initialQuestion);
  const [agentProvider, setAgentProvider] = useState<"chatgpt" | "claude">(
    run?.agentProvider ?? "chatgpt",
  );
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [editingDirection, setEditingDirection] = useState(!run && !!initialQuestion);
  const busyRef = useRef(false);
  const [pollVersion, setPollVersion] = useState(0);
  const active = useRef<AbortController | null>(null);
  const latest = useRef(run);
  const requestId = useRef<string | null>(null);
  const mutationGeneration = useRef(0);
  const onRunChangeRef = useRef(onRunChange);
  const onPreparedRef = useRef(onPrepared);

  useEffect(() => {
    onRunChangeRef.current = onRunChange;
    onPreparedRef.current = onPrepared;
  }, [onPrepared, onRunChange]);
  useEffect(() => () => active.current?.abort(), []);

  async function request(body: unknown, signal?: AbortSignal) {
    const response = await fetch(`/api/businesses/${businessId}/judgment`, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
    const data = (await response.json()) as { run?: JudgmentRun; error?: string };
    if (!response.ok || !data.run)
      throw new Error(
        data.error ?? "The run is unavailable. Reload before trying another operation.",
      );
    return data.run;
  }

  const update = (next: JudgmentRun) => {
    latest.current = next;
    setRun(next);
    onRunChangeRef.current?.(next);
  };

  async function drive(start: boolean) {
    if (busyRef.current || initial.readOnly || !initial.available) return;
    const generation = ++mutationGeneration.current;
    busyRef.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    const controller = new AbortController();
    active.current = controller;
    try {
      const current = latest.current;
      if (start) requestId.current ??= crypto.randomUUID();
      const next = start
        ? await request(
            {
              action: "start",
              agentProvider,
              operationId: requestId.current,
              question,
              supersedesRunId: current?.id ?? null,
            },
            controller.signal,
          )
        : current
          ? await request({ action: "advance", runId: current.id }, controller.signal)
          : null;
      if (!next || generation !== mutationGeneration.current) return;
      update(next);
      requestId.current = null;
      setEditingDirection(false);
      setMessage("Saved for server processing. You can close this tab and return to the same run.");
      router.refresh();
    } catch (error) {
      if (!controller.signal.aborted)
        setError(
          error instanceof Error
            ? error.message
            : "The task was interrupted. Its request will not be automatically repeated.",
        );
    } finally {
      if (active.current === controller) {
        active.current = null;
      }
      if (mutationGeneration.current === generation) {
        busyRef.current = false;
        setBusy(false);
        setPollVersion((version) => version + 1);
      }
    }
  }

  useEffect(() => {
    const runId = run?.id;
    if (!runId || run.status !== "active") return;
    const generation = mutationGeneration.current;
    const controller = new AbortController();
    const timer = setInterval(() => {
      void fetch(`/api/businesses/${businessId}/judgment?runId=${runId}`, {
        credentials: "same-origin",
        cache: "no-store",
        signal: controller.signal,
      })
        .then(async (response) => {
          if (!response.ok) return;
          const data = (await response.json()) as { run: JudgmentRun };
          const current = latest.current;
          if (
            controller.signal.aborted ||
            generation !== mutationGeneration.current ||
            current?.id !== runId ||
            current.status !== "active" ||
            data.run.revision < current.revision
          )
            return;
          update(data.run);
        })
        .catch(() => undefined);
    }, 3000);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [businessId, pollVersion, run?.id, run?.revision, run?.status]);

  async function command(action: "cancel" | "recover" | "prepare") {
    if (busyRef.current) return null;
    const current = latest.current;
    if (!current || initial.readOnly) return null;
    const generation = ++mutationGeneration.current;
    if (action === "cancel") active.current?.abort();
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      const next = await request({ action, runId: current.id });
      if (generation !== mutationGeneration.current) return null;
      update(next);
      if (action === "prepare") onPreparedRef.current?.(next);
      router.refresh();
      return next;
    } catch (error) {
      setError(error instanceof Error ? error.message : "This change could not be saved.");
      return null;
    } finally {
      if (mutationGeneration.current === generation) {
        busyRef.current = false;
        setBusy(false);
        setPollVersion((version) => version + 1);
      }
    }
  }

  async function beginRevision() {
    if (busyRef.current || initial.readOnly) return;
    const current = latest.current;
    if (current?.status === "active") {
      const cancelled = await command("cancel");
      if (!cancelled || cancelled.status !== "cancelled") {
        setError("The active run was not cancelled, so its direction was not opened for revision.");
        return;
      }
      setQuestion(cancelled.question);
    } else {
      setQuestion(current?.question ?? initialQuestion);
    }
    setEditingDirection(true);
    setMessage("Revise the saved goal or direction, then submit to start a new run.");
  }

  async function prepareLearning(evidenceId: string) {
    if (busyRef.current || initial.readOnly || !run) return;
    const generation = ++mutationGeneration.current;
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      const next = await request({ action: "learn", runId: run.id, evidenceId });
      if (generation !== mutationGeneration.current) return;
      update(next);
      setMessage(
        "Learning candidate saved in the original work record. Review it there before using it as a local lesson.",
      );
      router.refresh();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "The learning candidate could not be saved.",
      );
    } finally {
      if (mutationGeneration.current === generation) {
        busyRef.current = false;
        setBusy(false);
        setPollVersion((version) => version + 1);
      }
    }
  }

  function selectHistory(id: string) {
    const next = new URLSearchParams(params.toString());
    next.set("run", id);
    next.set("view", "flow");
    next.delete("record");
    next.delete("new");
    next.delete("section");
    router.push(`?${next.toString()}`, { scroll: false });
  }

  const p = run?.proposal;
  const selected = p?.candidates.find((c) => c.id === p.selection.candidateId);
  const activeControls = run?.status === "active" && !initial.readOnly;
  const rootClass = embedded ? "op-panel wf-judgment" : "op-panel";

  function directionComposer() {
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void drive(true);
        }}
      >
        <label htmlFor={`judgment-question-${embedded ? (panel ?? "all") : "full"}`}>
          Goal or direction
        </label>
        <textarea
          id={`judgment-question-${embedded ? (panel ?? "all") : "full"}`}
          value={question}
          onChange={(event) => {
            setQuestion(event.target.value);
            requestId.current = null;
          }}
          maxLength={2000}
          minLength={5}
          required
          rows={3}
          disabled={busy || initial.readOnly}
          style={{ display: "block", width: "100%", margin: "8px 0" }}
          placeholder="For example: leads are increasing, but fewer become paying customers. What should we change next?"
        />
        <button
          className="op-button"
          disabled={busy || !initial.available || initial.readOnly || run?.status === "active"}
        >
          {run ? "Start revised direction" : "Investigate and recommend"}
        </button>
        {run && (
          <button
            type="button"
            className="op-text-link"
            disabled={busy}
            onClick={() => {
              setQuestion(run.question);
              setEditingDirection(false);
            }}
          >
            Keep saved direction
          </button>
        )}
      </form>
    );
  }

  function renderActiveControls() {
    if (!activeControls) return null;
    return (
      <div className="wf-judgment-controls" style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <button disabled={busy || !initial.available} onClick={() => void drive(false)}>
          Wake saved run
        </button>
        <button disabled={busy} onClick={() => void command("cancel")}>
          Stop reasoning
        </button>
        <button disabled={busy} onClick={() => void command("recover")}>
          Reconcile expired task
        </button>
        <button disabled={busy} onClick={() => void beginRevision()}>
          Revise direction
        </button>
      </div>
    );
  }

  function renderGoalPanel() {
    return (
      <section className="wf-judgment-panel" aria-label="Goal and direction">
        {!embedded && <h3 id="judgment-goal-heading">Goal and direction</h3>}
        {run ? (
          <>
            <p>
              <strong>Saved original goal:</strong> {run.question}
            </p>
            {selected && (
              <p>
                <strong>Current direction:</strong> {selected.proposedChange}
              </p>
            )}
            <p className="op-meta">
              {run.status.replaceAll("_", " ")} · {run.nextStep.action} ({run.nextStep.owner})
            </p>
            {editingDirection ? (
              directionComposer()
            ) : (
              <button
                className="op-button op-button-secondary"
                disabled={busy}
                onClick={() => void beginRevision()}
              >
                Revise goal or direction
              </button>
            )}
          </>
        ) : (
          directionComposer()
        )}
      </section>
    );
  }

  function renderDecisionPanel() {
    return (
      <section className="wf-judgment-panel" aria-label="Decision">
        {!embedded && <h3 id="judgment-decision-heading">Decision</h3>}
        {p ? (
          <>
            <h4>{selected?.title}</h4>
            <p>{p.observedProblemOrOpportunity}</p>
            <p>{p.selection.whyThis}</p>
            <p>{p.selection.whyNow}</p>
            <p>
              <strong>Strongest alternative:</strong> {p.selection.whyNotAlternative}
            </p>
            <p>
              <strong>What would change the decision:</strong>{" "}
              {p.selection.wouldChangeDecision.join(" ")}
            </p>
            <p>
              <strong>Uncertainty:</strong> {p.uncertainty.recommendationUncertainty}
            </p>
            <details>
              <summary>Evidence and alternatives</summary>
              <p>
                Semantic review is fallible. Repeated source material is not independent
                confirmation.
              </p>
              {p.mechanisms.map((m) => (
                <div key={m.id}>
                  <p>
                    <strong>{m.explanation}</strong>
                  </p>
                  <p>Distinguish by: {m.discriminatingObservation}</p>
                  <p>Assumptions: {m.assumptions.join("; ")}</p>
                </div>
              ))}
              {p.selection.orderedCandidateIds.map((id) => {
                const candidate = p.candidates.find((item) => item.id === id);
                return candidate ? (
                  <div key={id}>
                    <h4>{candidate.title}</h4>
                    <p>{candidate.proposedChange}</p>
                    <p>Useful observation: {candidate.successObservation}</p>
                    <p>Risks: {candidate.risks.join("; ")}</p>
                  </div>
                ) : null;
              })}
              {run?.context.evidence.map((e) => (
                <details key={e.id}>
                  <summary>
                    {e.kind.replaceAll("_", " ")} · {e.id}
                  </summary>
                  <p>{e.content}</p>
                  <p>
                    Source date: {e.sourceDate ?? "unknown"}. Retrieved: {e.retrievedAt}.
                    Dependence: {e.dependenceKey}
                  </p>
                  <p>{e.limitations.join("; ")}</p>
                  <Link href={e.locator}>Inspect original record</Link>
                </details>
              ))}
              {p.claims.length > 0 && (
                <details>
                  <summary>Claim support and research</summary>
                  {p.claims.map((claim) => (
                    <div key={claim.id}>
                      <p>
                        <strong>{claim.kind.replaceAll("_", " ")}:</strong> {claim.statement}
                      </p>
                      <p>
                        {run?.assessment?.claims.find((item) => item.claimId === claim.id)
                          ?.status ?? "Not yet assessed"}
                        :{" "}
                        {
                          run?.assessment?.claims.find((item) => item.claimId === claim.id)
                            ?.explanation
                        }
                      </p>
                      <p>Sources: {claim.evidenceIds.join(", ")}</p>
                    </div>
                  ))}
                  {run?.research.map((research, index) => (
                    <p key={`${research.request.id}:${index}`}>
                      {research.request.question} · {research.status}: {research.limitation}
                    </p>
                  ))}
                  <p>
                    Omitted:{" "}
                    {run?.context.omitted.map((item) => `${item.id}: ${item.reason}`).join("; ") ||
                      "None recorded"}
                  </p>
                </details>
              )}
              <details>
                <summary>Business brief, baseline and challenge</summary>
                <p>
                  {p.strategicThesis.customer} · {p.strategicThesis.problem} ·{" "}
                  {p.strategicThesis.promise}
                </p>
                <p>
                  {p.strategicThesis.deliveryReason} {p.strategicThesis.distribution}
                </p>
                <p>
                  Deterministic baseline: {run?.context.baseline.primaryBottleneck}.{" "}
                  {p.baselineComparison.explanation}
                </p>
                <p>{p.baselineComparison.howToTestDisagreement}</p>
                {run?.challenge?.objections.map((objection) => (
                  <p key={objection.id}>{objection.objection}</p>
                ))}
              </details>
            </details>
            {run?.status === "ready_for_review" &&
              selected &&
              !["maintain", "wait"].includes(selected.workType) &&
              !initial.readOnly &&
              !run.preparedRecordId &&
              !run.ledgerExperimentId && (
                <button
                  className="op-button"
                  disabled={busy}
                  onClick={() => void command("prepare")}
                >
                  Prepare selected work for review
                </button>
              )}
            {run?.ledgerExperimentId && (
              <Link className="op-button" href={`/app/businesses/${businessId}/execution/ledger`}>
                Review Ledger draft
              </Link>
            )}
            {run?.preparedRecordId && (
              <Link
                className="op-button"
                href={`/app/businesses/${businessId}/execution?view=flow&run=${run.id}&stage=prepare&record=${run.preparedRecordId}`}
              >
                Review prepared work
              </Link>
            )}
            {run?.status === "ready_for_review" &&
              selected &&
              ["maintain", "wait"].includes(selected.workType) &&
              !run.preparedRecordId &&
              !run.ledgerExperimentId && (
                <p>No new work record is needed. Revisit this decision at its stated condition.</p>
              )}
            {run?.status === "ready_for_review" &&
              !initial.readOnly &&
              !run.preparedRecordId &&
              !run.ledgerExperimentId &&
              selected &&
              !["maintain", "wait"].includes(selected.workType) && (
                <button
                  className="op-button op-button-secondary"
                  disabled={busy}
                  onClick={() => void beginRevision()}
                >
                  Revise direction before preparation
                </button>
              )}
            {selected?.executionBrief.draft && (
              <details>
                <summary>Unpublished draft</summary>
                <p style={{ whiteSpace: "pre-wrap" }}>{selected.executionBrief.draft}</p>
              </details>
            )}
          </>
        ) : (
          <>
            <p>Submit a goal or direction to receive a decision with evidence and alternatives.</p>
            {run && run.status !== "active" && !editingDirection && (
              <button
                className="op-button op-button-secondary"
                disabled={busy}
                onClick={() => void beginRevision()}
              >
                Revise direction
              </button>
            )}
          </>
        )}
        {editingDirection && directionComposer()}
      </section>
    );
  }

  function renderLearnPanel() {
    return (
      <section className="wf-judgment-panel" aria-label="Results and learning">
        {!embedded && <h3 id="judgment-learn-heading">Results and learning</h3>}
        {!run?.proposal?.outcomeInterpretations.length ? (
          <p>
            No outcome interpretation is saved in this run. Record and review the work results, then
            ask the agent to interpret them.
          </p>
        ) : (
          run.proposal.outcomeInterpretations.map((interpretation) => (
            <details key={interpretation.resultEvidenceId} open>
              <summary>Outcome interpretation · {interpretation.resultEvidenceId}</summary>
              <p>Delivery: {interpretation.delivery}</p>
              <p>Observed performance: {interpretation.observedPerformance}</p>
              <p>Causal effect: {interpretation.causalEffectEvidenceId ?? "Not established"}</p>
              <p>{interpretation.uncertainty}</p>
              <p>{interpretation.proposedLesson}</p>
              <p>{interpretation.applicabilityLimits}</p>
              {run.status === "ready_for_review" && !initial.readOnly && (
                <button
                  disabled={busy}
                  onClick={() => void prepareLearning(interpretation.resultEvidenceId)}
                >
                  Prepare learning candidate for review
                </button>
              )}
            </details>
          ))
        )}
        {run && (
          <button
            className="op-button op-button-secondary"
            disabled={busy || initial.readOnly}
            onClick={() => {
              setQuestion(`${run.nextStep.action}. ${run.nextStep.resolvesWhen}`);
              setEditingDirection(true);
            }}
          >
            Set next-cycle goal
          </button>
        )}
        {editingDirection && directionComposer()}
      </section>
    );
  }

  function renderEmbedded() {
    return (
      <section id="marketing-decision" className={rootClass} aria-label="AI marketing judgment">
        <header>
          <p className="op-meta">
            {initial.message}{" "}
            <Link href={`/app/businesses/${businessId}/channels`}>Manage AI accounts →</Link>
          </p>
          <label>
            Agent account{" "}
            <select
              value={agentProvider}
              disabled={busy || run?.status === "active"}
              onChange={(event) => {
                setAgentProvider(event.target.value as "chatgpt" | "claude");
                requestId.current = null;
              }}
            >
              <option value="chatgpt">ChatGPT</option>
              <option value="claude">Claude</option>
            </select>
          </label>
        </header>
        {requestedRun && !initial.runs.some((item) => item.id === requestedRun) && (
          <p role="alert">The requested run is unavailable. No other run has been substituted.</p>
        )}
        {run && (
          <p>
            <Link href={`/app/businesses/${businessId}/memory?agent=strategist&run=${run.id}`}>
              View knowledge supplied to this run →
            </Link>
          </p>
        )}
        {renderActiveControls()}
        {panel === "decision"
          ? renderDecisionPanel()
          : panel === "learn"
            ? renderLearnPanel()
            : renderGoalPanel()}
        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        {run && (
          <p>
            <strong>Next step:</strong> {run.nextStep.action} ({run.nextStep.owner}).{" "}
            {run.nextStep.resolvesWhen}
          </p>
        )}
        {!hideHistory && run && initial.runs.length > 1 && (
          <label>
            Decision history{" "}
            <select
              value={run.id}
              disabled={busy}
              onChange={(event) => selectHistory(event.target.value)}
            >
              {initial.runs.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.createdAt} · {item.question.slice(0, 60)}
                </option>
              ))}
            </select>
          </label>
        )}
      </section>
    );
  }

  if (embedded) return renderEmbedded();

  return (
    <section
      id="marketing-decision"
      className={rootClass}
      aria-label="AI marketing judgment"
      style={{ marginBottom: 24, padding: 24 }}
    >
      <details open={!!requestedRun || (!selectedRecord && (!!run || !!initialQuestion))}>
        <summary>
          <strong>Marketing decision</strong> ·{" "}
          {run ? run.status.replaceAll("_", " ") : "AI reasoning"}
        </summary>
        <p className="op-meta">
          {initial.message}{" "}
          <Link href={`/app/businesses/${businessId}/channels`}>Manage AI accounts →</Link>
        </p>
        <label>
          Agent account{" "}
          <select
            value={agentProvider}
            disabled={busy || run?.status === "active"}
            onChange={(event) => {
              setAgentProvider(event.target.value as "chatgpt" | "claude");
              requestId.current = null;
            }}
          >
            <option value="chatgpt">ChatGPT</option>
            <option value="claude">Claude</option>
          </select>
        </label>
        {requestedRun && !initial.runs.some((item) => item.id === requestedRun) && (
          <p role="alert">
            The requested run is unavailable in recent history. No other run has been substituted.
          </p>
        )}
        {run && (
          <p>
            <Link href={`/app/businesses/${businessId}/memory?agent=strategist&run=${run.id}`}>
              View knowledge supplied to this run →
            </Link>
          </p>
        )}
        {renderActiveControls()}
        {run && !editingDirection ? (
          <>
            <p>
              <strong>Saved original goal:</strong> {run.question}
            </p>
            <button
              className="op-button op-button-secondary"
              disabled={busy}
              onClick={() => void beginRevision()}
            >
              Revise goal or direction
            </button>
          </>
        ) : (
          directionComposer()
        )}
        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        {run && (
          <>
            <p role="status">
              {busy
                ? `Working: ${run.phase}. ${run.calls.length} model calls recorded.`
                : run.stopReason || `Server task: ${run.phase}`}
            </p>
            <p className="op-meta">
              {run.createdAt} · {run.calls.length} calls · $
              {(run.spentMicrousd / 1_000_000).toFixed(4)} accounted or reserved · advisory only
            </p>
            {p && (
              <>
                {renderDecisionPanel()}
                {renderLearnPanel()}
              </>
            )}
            <p>
              <strong>Next step:</strong> {run.nextStep.action} ({run.nextStep.owner}).{" "}
              {run.nextStep.resolvesWhen}
            </p>
            {initial.runs.length > 1 && (
              <label>
                Decision history{" "}
                <select
                  value={run.id}
                  disabled={busy}
                  onChange={(event) => selectHistory(event.target.value)}
                >
                  {initial.runs.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.createdAt} · {r.question.slice(0, 60)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </>
        )}
      </details>
    </section>
  );
}
