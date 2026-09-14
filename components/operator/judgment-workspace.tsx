"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { JudgmentRun } from "@/lib/ai-judgment/contracts";
import type { JudgmentWorkspaceView } from "@/lib/ai-judgment/server";

export function JudgmentWorkspace({
  businessId,
  initial,
}: {
  businessId: string;
  initial: JudgmentWorkspaceView;
}) {
  const router = useRouter();
  const [run, setRun] = useState<JudgmentRun | null>(initial.runs[0] ?? null);
  const [question, setQuestion] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const active = useRef<AbortController | null>(null);
  const latest = useRef(run);
  const requestId = useRef<string | null>(null);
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
  };
  async function drive(start: boolean) {
    setBusy(true);
    setError("");
    setMessage("");
    const controller = new AbortController();
    active.current = controller;
    try {
      if (start) requestId.current ??= crypto.randomUUID();
      let next = start
        ? await request(
            {
              action: "start",
              operationId: requestId.current,
              question,
              supersedesRunId: run?.id ?? null,
            },
            controller.signal,
          )
        : run!;
      update(next);
      for (let i = 0; i < 12 && next.status === "active" && !controller.signal.aborted; i++) {
        next = await request({ action: "advance", runId: next.id }, controller.signal);
        if (!controller.signal.aborted) update(next);
      }
      if (!controller.signal.aborted) {
        requestId.current = null;
        router.refresh();
      }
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
        setBusy(false);
      }
    }
  }
  async function command(action: "cancel" | "recover" | "prepare") {
    const current = latest.current;
    if (!current) return;
    if (action === "cancel") active.current?.abort();
    setError("");
    try {
      update(await request({ action, runId: current.id }));
      router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "This change could not be saved.");
    }
  }
  async function prepareLearning(evidenceId: string) {
    if (!run) return;
    try {
      await request({ action: "learn", runId: run.id, evidenceId });
      setMessage(
        "Learning candidate saved in the original work record. Review it there before using it as a local lesson.",
      );
      router.refresh();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "The learning candidate could not be saved.",
      );
    }
  }
  const p = run?.proposal;
  const selected = p?.candidates.find((c) => c.id === p.selection.candidateId);
  return (
    <section
      className="op-panel"
      aria-label="AI marketing judgment"
      style={{ marginBottom: 24, padding: 24 }}
    >
      <details open={!!run}>
        <summary>
          <strong>Marketing decision</strong> ·{" "}
          {run ? run.status.replaceAll("_", " ") : "AI reasoning"}
        </summary>
        <p className="op-meta">{initial.message}</p>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void drive(true);
          }}
        >
          <label htmlFor="judgment-question">What business decision should we investigate?</label>
          <textarea
            id="judgment-question"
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
            {run ? "Create a new recommendation" : "Investigate and recommend"}
          </button>
        </form>
        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        {run && (
          <>
            <p role="status">
              {busy
                ? `Working: ${run.phase}. ${run.calls.length} model calls recorded.`
                : run.stopReason || `Next reasoning task: ${run.phase}`}
            </p>
            <p className="op-meta">
              {run.createdAt} · {run.calls.length} calls · $
              {(run.spentMicrousd / 1_000_000).toFixed(4)} accounted or reserved · advisory only
            </p>
            {run.status === "active" && !initial.readOnly && (
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                <button disabled={busy || !initial.available} onClick={() => void drive(false)}>
                  Continue saved run
                </button>
                <button onClick={() => void command("cancel")}>Cancel reasoning</button>
                <button disabled={busy} onClick={() => void command("recover")}>
                  Reconcile expired task
                </button>
              </div>
            )}
            {p && (
              <>
                <h3>{selected?.title}</h3>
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
                  <summary>Business brief and strategic thesis</summary>
                  <p>
                    {p.strategicThesis.customer} · {p.strategicThesis.problem} ·{" "}
                    {p.strategicThesis.promise}
                  </p>
                  <p>
                    {p.strategicThesis.deliveryReason} {p.strategicThesis.distribution}
                  </p>
                  <dl>
                    {p.businessBrief.map((f) => (
                      <div key={f.field}>
                        <dt>
                          {f.field.replaceAll("_", " ")} ({f.status})
                        </dt>
                        <dd>{f.value ?? "Unknown"}</dd>
                      </div>
                    ))}
                  </dl>
                  <p>Not now: {p.strategicThesis.notNow.join("; ")}</p>
                </details>
                <details>
                  <summary>Competing explanations and alternatives</summary>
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
                    const c = p.candidates.find((c) => c.id === id)!;
                    return (
                      <div key={id}>
                        <h4>
                          {c.title} · {c.workType.replaceAll("_", " ")} ·{" "}
                          {c.readiness.replaceAll("_", " ")}
                        </h4>
                        <p>{c.proposedChange}</p>
                        <p>{c.mechanism}</p>
                        <p>Useful observation: {c.successObservation}</p>
                        <p>Risks: {c.risks.join("; ")}</p>
                        <p>
                          Unresolved:{" "}
                          {c.unresolvedDetails.join("; ") || "Review before preparation"}
                        </p>
                      </div>
                    );
                  })}
                </details>
                <details>
                  <summary>Sources, claim support and research</summary>
                  <p>
                    Semantic review is fallible. Repeated source material is not independent
                    confirmation.
                  </p>
                  {p.claims.map((c) => (
                    <div key={c.id}>
                      <p>
                        <strong>{c.kind.replaceAll("_", " ")}:</strong> {c.statement}
                      </p>
                      <p>
                        {run.assessment?.claims.find((a) => a.claimId === c.id)?.status ??
                          "Not yet assessed"}
                        : {run.assessment?.claims.find((a) => a.claimId === c.id)?.explanation}
                      </p>
                      <p>Sources: {c.evidenceIds.join(", ")}</p>
                    </div>
                  ))}
                  {run.context.evidence.map((e) => (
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
                  {run.research.map((r, i) => (
                    <p key={`${r.request.id}:${i}`}>
                      {r.request.question} · {r.status}: {r.limitation}
                    </p>
                  ))}
                  <p>
                    Omitted:{" "}
                    {run.context.omitted.map((o) => `${o.id}: ${o.reason}`).join("; ") ||
                      "None recorded"}
                  </p>
                </details>
                <details>
                  <summary>Baseline comparison, learning and challenge</summary>
                  <p>
                    Deterministic baseline: {run.context.baseline.primaryBottleneck}. Heuristic
                    weight: {run.context.baseline.heuristicWeight ?? "unavailable"}, not a
                    probability.
                  </p>
                  <p>{p.baselineComparison.explanation}</p>
                  <p>{p.baselineComparison.howToTestDisagreement}</p>
                  {p.memoryConsideration.map((m) => (
                    <p key={m.evidenceId}>
                      {m.effect.replaceAll("_", " ")}: {m.explanation}
                    </p>
                  ))}
                  {run.challenge?.objections.map((o) => (
                    <p key={o.id}>{o.objection}</p>
                  ))}
                  {run.assessment?.uncataloguedMaterialAssertions.map((a) => (
                    <p key={a}>{a}</p>
                  ))}
                  <p>
                    {run.proposalHistory.length} prior proposal versions retained.{" "}
                    {run.supersedesRunId ? `Supersedes run ${run.supersedesRunId}.` : ""}
                  </p>
                </details>
                {p.outcomeInterpretations.map((i) => (
                  <details key={i.resultEvidenceId}>
                    <summary>Outcome interpretation · {i.resultEvidenceId}</summary>
                    <p>Delivery: {i.delivery}</p>
                    <p>Observed performance: {i.observedPerformance}</p>
                    <p>Causal effect: {i.causalEffectEvidenceId ?? "Not established"}</p>
                    <p>{i.uncertainty}</p>
                    <p>{i.proposedLesson}</p>
                    <p>{i.applicabilityLimits}</p>
                    {run.status === "ready_for_review" && !initial.readOnly && (
                      <button onClick={() => void prepareLearning(i.resultEvidenceId)}>
                        Prepare learning candidate for review
                      </button>
                    )}
                  </details>
                ))}
                {selected?.executionBrief.draft && (
                  <details>
                    <summary>Unpublished draft</summary>
                    <p style={{ whiteSpace: "pre-wrap" }}>{selected.executionBrief.draft}</p>
                  </details>
                )}
                {run.ledgerExperimentId ? (
                  <Link
                    className="op-button"
                    href={`/app/businesses/${businessId}/execution/ledger`}
                  >
                    Review Ledger draft
                  </Link>
                ) : run.preparedRecordId ? (
                  <Link
                    className="op-button"
                    href={`/app/businesses/${businessId}/execution?record=${run.preparedRecordId}`}
                  >
                    Review prepared work
                  </Link>
                ) : selected && ["maintain", "wait"].includes(selected.workType) ? (
                  <p>
                    No new work record is needed. Revisit this decision at its stated condition.
                  </p>
                ) : run.status === "ready_for_review" && !initial.readOnly ? (
                  <button className="op-button" onClick={() => void command("prepare")}>
                    Prepare selected work for review
                  </button>
                ) : null}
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
                  onChange={(event) =>
                    update(initial.runs.find((r) => r.id === event.target.value)!)
                  }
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
