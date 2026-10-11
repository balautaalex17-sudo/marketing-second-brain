"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Circle,
  GitBranch,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type {
  Opportunity,
  Phase,
  ResearchPolicy,
  ResearchRun,
} from "@/lib/research-engine/contracts";
import {
  candidateHref,
  criticalUnknowns,
  economicLabel,
  humanLabel,
  orderedOpportunities,
  researchDate,
  usd,
} from "@/lib/research-engine/presentation";
import {
  candidateFinding,
  candidateRanking,
  currentBallots,
  evidenceComposition,
  evidenceLabels,
  evidenceStates,
  freshnessDistribution,
  rankHistory,
  researchCoverage,
  researchDiff,
} from "@/lib/research-engine/intelligence-view";
import type { Inspection } from "./briefing";
import { rememberResearchPosition, useResearchUrl } from "./url-state";

export function useResearchClock(run: ResearchRun) {
  const [now, setNow] = useState(Date.parse(run.createdAt));
  useEffect(() => {
    queueMicrotask(() => setNow(Date.now()));
    if (run.status !== "active") return;
    const timer = setInterval(() => setNow(Date.now()), 10_000);
    return () => clearInterval(timer);
  }, [run.id, run.status]);
  return now;
}

export function EvidenceQuality({ run, candidate }: { run: ResearchRun; candidate: Opportunity }) {
  const finding = candidateFinding(run, candidate);
  const composition = evidenceComposition(run, candidate);
  const state = finding?.status ?? "insufficient";
  return (
    <details className="ri-quality" data-evidence={state}>
      <summary>
        <span className="ri-quality-mark" aria-hidden="true">
          {[0, 1, 2, 3].map((index) => (
            <i
              key={index}
              data-filled={
                state === "supported" ||
                (state === "mixed" && index < 2) ||
                (state === "contradicted" && index === 0)
              }
            />
          ))}
        </span>
        <span>{evidenceLabels[state]}</span>
      </summary>
      <div className="ri-quality-explanation">
        <p>{finding?.rationale || "No verification finding is recorded for this hypothesis."}</p>
        <p>
          {composition.cited} cited · {composition.opposing} opposing · {composition.origins} source{" "}
          {composition.origins === 1 ? "group" : "groups"}
        </p>
        <p>
          Segments identify the verification state. They are not a confidence percentage or a
          source-quality score.
        </p>
        {composition.unavailable > 0 && (
          <p>
            {composition.unavailable} linked{" "}
            {composition.unavailable === 1 ? "record is" : "records are"} unavailable.
          </p>
        )}
      </div>
    </details>
  );
}

const steps: { phase: Phase; label: string }[] = [
  { phase: "plan", label: "Brief" },
  { phase: "investigate", label: "Research" },
  { phase: "ideate", label: "Hypotheses" },
  { phase: "verify", label: "Verification" },
  { phase: "judge", label: "Evaluation" },
  { phase: "complete", label: "Next test" },
];

export function ResearchOrchestration({ run, sample }: { run: ResearchRun; sample: boolean }) {
  const [opened, setOpened] = useState<Phase | null>(null);
  const now = useResearchClock(run);
  const running = run.tasks.filter((task) => task.status === "running").length;
  const pending = run.tasks.filter((task) => task.status === "pending").length;
  const failed = run.tasks.filter((task) => task.status === "failed").length;
  const current = run.phase === "refine" ? "investigate" : run.phase;
  const recorded: Record<string, boolean> = {
    plan: !!run.brief,
    investigate: !!run.investigations.length,
    ideate: !!run.candidates.length,
    verify: !!run.verification,
    judge: !!currentBallots(run).length,
    complete: run.phase === "complete",
  };
  const tasks = run.tasks.filter(
    (task) => task.phase === opened || (opened === "investigate" && task.phase === "refine"),
  );
  return (
    <section className="ri-orchestration" aria-label="Research orchestration">
      <div className="ri-engine-state">
        <span
          className="ri-state-dot"
          data-active={!sample && run.status === "active"}
          aria-hidden="true"
        />
        <strong>
          {sample
            ? "Illustrative mission"
            : run.status === "active"
              ? "Research in progress"
              : humanLabel(run.status)}
        </strong>
        <span>
          {sample
            ? "No live model calls"
            : `${running} running · ${pending} queued${failed ? ` · ${failed} failed` : ""}`}
        </span>
        {!sample && run.status === "active" && (
          <time aria-label="Elapsed mission time">
            {Math.max(0, Math.floor((now - Date.parse(run.createdAt)) / 60_000))}m elapsed
          </time>
        )}
      </div>
      <ol className="ri-pipeline">
        {steps.map((step, index) => (
          <li key={step.phase}>
            <button
              type="button"
              aria-pressed={opened === step.phase}
              onClick={() => setOpened(opened === step.phase ? null : step.phase)}
              data-current={current === step.phase}
              data-recorded={recorded[step.phase]}
            >
              <span className="ri-step-symbol" aria-hidden="true">
                {recorded[step.phase] ? <Check size={12} /> : <Circle size={9} />}
              </span>
              {step.label}
              <ChevronDown size={11} />
            </button>
            {index < steps.length - 1 && (
              <ArrowRight size={12} className="ri-pipeline-edge" aria-hidden="true" />
            )}
          </li>
        ))}
      </ol>
      {opened && (
        <div
          className="ri-phase-inspection"
          role="region"
          aria-label={`${steps.find((step) => step.phase === opened)?.label} phase details`}
        >
          {opened === "plan" ? (
            <p>{run.brief?.objective || "The research brief has not been recorded."}</p>
          ) : opened === "complete" ? (
            <p>{run.stopReason || "A recommended test is not yet available."}</p>
          ) : tasks.length ? (
            tasks.map((task) => (
              <div key={task.id}>
                <span className="ri-task-state" data-status={task.status}>
                  {humanLabel(task.status)}
                </span>
                <p>{task.question}</p>
                <small>
                  {task.receipt
                    ? `${task.receipt.provider} · ${task.receipt.model} · receipt ${task.receipt.responseId}`
                    : sample
                      ? "Illustrative assignment. No provider receipt."
                      : "No provider receipt yet."}
                </small>
                {task.error && <p className="rd-error">{task.error}</p>}
              </div>
            ))
          ) : (
            <p>
              {recorded[opened]
                ? "A saved output is available for this phase. No task receipts are recorded."
                : "No tasks or output are recorded for this phase yet."}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

export function DecisionFocus({
  run,
  runs,
  candidate,
  base,
  sample,
  inspect,
}: {
  run: ResearchRun;
  runs: ResearchRun[];
  candidate?: Opportunity;
  base: string;
  sample: boolean;
  inspect: (value: Inspection) => void;
}) {
  const { params } = useResearchUrl();
  if (!candidate)
    return (
      <section className="ri-decision-surface ri-no-decision">
        <h3>No evaluated next decision yet</h3>
        <p>
          Review the available evidence while independent evaluations compare the hypotheses. A
          missing ranking is not a recommendation.
        </p>
      </section>
    );
  const rank = candidateRanking(run, candidate);
  const finding = candidateFinding(run, candidate);
  const history = rankHistory(runs, run, candidate);
  const handoff = run.handoffs.find(
    (item) => item.candidateId === candidate.id && item.version === candidate.version,
  );
  return (
    <section className="ri-decision-surface" aria-label="Selected opportunity decision">
      <div className="ri-decision-thesis">
        <div className="ri-section-line">
          <h3>Next decision</h3>
          <span className="ri-meta">
            {rank?.medianRank != null
              ? `Evaluation rank ${rank.medianRank}`
              : "Unranked hypothesis"}{" "}
            · version {candidate.version}
          </span>
        </div>
        <button
          className="ri-decision-title"
          onClick={() => inspect({ kind: "candidate", id: candidate.id })}
        >
          {candidate.title}
          <ArrowUpRight size={16} aria-hidden="true" />
        </button>
        <p>{finding?.rationale || candidate.mechanism}</p>
        <div className="ri-decision-footnote">
          <span>{candidate.customer}</span>
          <span>
            {history.length > 1 ? <RankHistory points={history} /> : "First recorded ranking"}
          </span>
        </div>
      </div>
      <div className="ri-next-test">
        <div className="ri-section-line">
          <h3>Most informative next test</h3>
          <GitBranch size={14} aria-hidden="true" />
        </div>
        <p>{candidate.test.description}</p>
        <div className="ri-test-meta">
          <span>
            Cost <strong>{candidate.test.cost}</strong>
          </span>
          <span>
            Baseline <strong>{candidate.test.baseline}</strong>
          </span>
        </div>
        <Link
          href={candidateHref(base, run, candidate, "thesis", params.toString())}
          className="ri-test-link"
          onClick={(event) => rememberResearchPosition(event.currentTarget)}
        >
          {handoff ? "Review experiment proposal" : "Inspect proposed test"}
          <ArrowRight size={13} aria-hidden="true" />
        </Link>
        <small>
          {sample
            ? "Illustrative hypothesis · test design needs review"
            : "Research recommendation · experiment approval required"}
        </small>
      </div>
    </section>
  );
}

function RankHistory({ points }: { points: { at: string; rank: number }[] }) {
  const maximum = Math.max(2, ...points.map((point) => point.rank));
  const path = points
    .map(
      (point, index) =>
        `${index ? "L" : "M"}${3 + (index / (points.length - 1)) * 86},${3 + ((point.rank - 1) / (maximum - 1)) * 20}`,
    )
    .join(" ");
  return (
    <span className="ri-spark">
      <svg
        viewBox="0 0 92 28"
        role="img"
        aria-label={`Recorded rank history: ${points.map((point) => `${researchDate(point.at)} rank ${point.rank}`).join(", ")}`}
      >
        <path d={path} fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>
      {points.length} comparable missions
    </span>
  );
}

export function DecisionTrace({
  candidate,
  run,
  inspect,
}: {
  candidate?: Opportunity;
  run: ResearchRun;
  inspect: (value: Inspection) => void;
}) {
  if (!candidate) return null;
  const unknowns = criticalUnknowns(run).filter((item) => item.candidate?.id === candidate.id);
  return (
    <nav className="ri-trace" aria-label="Selected opportunity relationships">
      <button onClick={() => inspect({ kind: "library", id: candidate.id })}>
        <strong>{evidenceComposition(run, candidate).records.length}</strong> evidence records
      </button>
      <ArrowRight size={12} aria-hidden="true" />
      <button onClick={() => inspect({ kind: "candidate", id: candidate.id })}>
        <strong>{candidate.assumptions.length}</strong> assumptions
      </button>
      <ArrowRight size={12} aria-hidden="true" />
      <button onClick={() => inspect({ kind: "candidate", id: candidate.id })}>
        Opportunity <strong>{candidateRanking(run, candidate)?.medianRank ?? "unranked"}</strong>
      </button>
      <ArrowRight size={12} aria-hidden="true" />
      <button
        onClick={() =>
          inspect(
            unknowns[0]
              ? { kind: "unknown", id: unknowns[0].question }
              : { kind: "candidate", id: candidate.id },
          )
        }
      >
        <strong>{unknowns.length}</strong> evidence {unknowns.length === 1 ? "gap" : "gaps"}
      </button>
      <ArrowRight size={12} aria-hidden="true" />
      <button onClick={() => inspect({ kind: "candidate", id: candidate.id })}>
        Proposed test
      </button>
    </nav>
  );
}

export function IntelligenceSummary({
  run,
  now,
  inspect,
}: {
  run: ResearchRun;
  now: number;
  inspect: (value: Inspection) => void;
}) {
  const composition = evidenceComposition(run);
  const freshness = freshnessDistribution(composition.records, now, run.policy.refreshHours);
  const unknowns = criticalUnknowns(run);
  const modeled = run.candidates.find((candidate) => candidate.scenarios.length > 0);
  return (
    <div className="ri-summary-strip" aria-label="Intelligence summary">
      <button onClick={() => inspect({ kind: "library", id: "all" })}>
        <span>Decision-critical evidence</span>
        <strong>
          {composition.records.length} linked{" "}
          {composition.records.length === 1 ? "record" : "records"}
        </strong>
        <small>
          {composition.origins} source {composition.origins === 1 ? "group" : "groups"} ·{" "}
          {composition.opposing} opposing
        </small>
      </button>
      <button onClick={() => inspect({ kind: "library", id: "freshness" })}>
        <span>Source freshness</span>
        <strong>
          {freshness.expired
            ? `${freshness.expired} expired`
            : freshness.reviewNeeded
              ? "Review needed"
              : composition.records.length
                ? "Within review dates"
                : "No records"}
        </strong>
        <small>
          {freshness.refreshDue} due for refresh · latest{" "}
          {freshness.latest ? researchDate(freshness.latest) : "not recorded"}
        </small>
      </button>
      <button
        onClick={() => inspect({ kind: "unknown", id: unknowns[0]?.question ?? "" })}
        disabled={!unknowns.length}
      >
        <span>Critical unknowns</span>
        <strong>{unknowns.length} unresolved</strong>
        <small>{unknowns.filter((item) => item.candidate).length} linked to an opportunity</small>
      </button>
      {modeled ? (
        <button onClick={() => inspect({ kind: "candidate", id: modeled.id })}>
          <span>Profit upside</span>
          <strong>Inspect scenarios</strong>
          <small>Estimates are not realized profit</small>
        </button>
      ) : (
        <div>
          <span>Profit upside</span>
          <strong>Unquantified</strong>
          <small>Economic inputs not established</small>
        </div>
      )}
    </div>
  );
}

export function OpportunityLandscape({
  run,
  selected,
  select,
}: {
  run: ResearchRun;
  selected?: Opportunity;
  select: (candidate: Opportunity) => void;
}) {
  const candidates = orderedOpportunities(run);
  const maxRank = Math.max(
    2,
    ...candidates.map((candidate) => candidateRanking(run, candidate)?.medianRank ?? 2),
  );
  const positions = candidates.map((candidate) => {
    const rank = candidateRanking(run, candidate)?.medianRank;
    const state = candidateFinding(run, candidate)?.status ?? "insufficient";
    return { candidate, rank, state, column: evidenceStates.indexOf(state) };
  });
  return (
    <section className="ri-landscape" aria-label="Opportunity landscape">
      <div className="ri-section-line">
        <h3>Opportunity landscape</h3>
        <span className="ri-meta">Evaluation priority × verification state</span>
      </div>
      {candidates.length ? (
        <>
          <div
            className="ri-map"
            role="group"
            aria-label="Select an opportunity by recorded rank and evidence state"
          >
            <div className="ri-map-y">
              <span>Higher priority</span>
              <span>Lower / unranked</span>
            </div>
            <div className="ri-map-grid">
              {evidenceStates.map((state) => (
                <div className="ri-map-band" data-evidence={state} key={state}>
                  <span>{evidenceLabels[state]}</span>
                </div>
              ))}
              {positions.map(({ candidate, rank, state, column }) => {
                const peers = positions.filter(
                  (point) => point.column === column && point.rank === rank,
                );
                const peer = peers.findIndex((point) => point.candidate.id === candidate.id);
                const left =
                  column * 25 +
                  12.5 +
                  (peer - (peers.length - 1) / 2) * Math.min(8, 18 / Math.max(1, peers.length));
                return (
                  <button
                    key={candidate.id}
                    className="ri-map-point"
                    aria-pressed={selected?.id === candidate.id}
                    data-evidence={state}
                    style={
                      {
                        "--point-x": `${left}%`,
                        "--point-y": `${rank == null ? 60 : 18 + ((rank - 1) / (maxRank - 1)) * 42}%`,
                      } as CSSProperties
                    }
                    onClick={() => select(candidate)}
                    aria-label={`${candidate.title}, ${rank == null ? "unranked" : `rank ${rank}`}, ${evidenceLabels[state]}`}
                    title={`${candidate.title} · ${candidate.customer}`}
                  >
                    <span>{rank == null ? "?" : `#${rank}`}</span>
                    <small>{candidate.customer}</small>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="ri-landscape-list">
            {candidates.map((candidate) => (
              <button
                key={candidate.id}
                aria-pressed={candidate.id === selected?.id}
                onClick={() => select(candidate)}
              >
                <strong>
                  {candidateRanking(run, candidate)?.medianRank == null
                    ? "?"
                    : `#${candidateRanking(run, candidate)!.medianRank}`}
                </strong>
                <span>{candidate.title}</span>
                <small>
                  {evidenceLabels[candidateFinding(run, candidate)?.status ?? "insufficient"]}
                </small>
              </button>
            ))}
          </div>
          <p className="ri-map-note">
            {selected
              ? `${economicLabel(selected).value} profit upside for the selected hypothesis. `
              : ""}
            Verification categories are not numeric confidence scores.
          </p>
          {selected && (
            <div className="ri-landscape-selection" aria-live="polite">
              <span className="ri-rank" aria-label="Selected evaluation rank">
                {candidateRanking(run, selected)?.medianRank ?? "?"}
              </span>
              <span>
                <strong>{selected.title}</strong>
                <small>
                  {evidenceLabels[candidateFinding(run, selected)?.status ?? "insufficient"]}
                  {" · "}
                  {evidenceComposition(run, selected).records.length} linked{" "}
                  {evidenceComposition(run, selected).records.length === 1 ? "record" : "records"}
                </small>
              </span>
            </div>
          )}
        </>
      ) : (
        <p className="ri-empty-inline">
          A landscape appears when research records commercial hypotheses.
        </p>
      )}
    </section>
  );
}

export function CriticalUnknowns({
  run,
  selected,
  inspect,
}: {
  run: ResearchRun;
  selected?: Opportunity;
  inspect: (value: Inspection) => void;
}) {
  const unknowns = criticalUnknowns(run);
  return (
    <section className="ri-unknowns" aria-label="Critical unknowns">
      <div className="ri-section-line">
        <h3>Critical unknowns</h3>
        <span className="ri-count">{unknowns.length}</span>
      </div>
      <p className="ri-meta">Resolve the gaps that could change the decision.</p>
      <div className="ri-unknown-list">
        {unknowns.length ? (
          unknowns.map((item, index) => (
            <button
              key={item.question}
              onClick={() => inspect({ kind: "unknown", id: item.question })}
              data-related={!!selected && item.candidate?.id === selected.id}
            >
              <span className="ri-unknown-id">U{index + 1}</span>
              <span>
                <strong>{item.question}</strong>
                <small>
                  {item.candidate
                    ? `Affects rank ${candidateRanking(run, item.candidate)?.medianRank ?? "unknown"} · ${item.candidate.test.cost}`
                    : "Mission context · cost unknown"}
                </small>
              </span>
              <ArrowUpRight size={12} aria-hidden="true" />
            </button>
          ))
        ) : (
          <p className="ri-empty-inline">
            No unresolved gaps are recorded. Source limitations still need review.
          </p>
        )}
      </div>
      <p className="ri-unknown-note">
        Information gain and resolution cost remain unknown unless recorded in the test design.
      </p>
    </section>
  );
}

export function EvaluationPanel({
  run,
  candidate,
  sample,
}: {
  run: ResearchRun;
  candidate?: Opportunity;
  sample: boolean;
}) {
  const ballots = currentBallots(run);
  const families = [...new Set(ballots.map((ballot) => ballot.provider))];
  const portfolio = ballots.filter((ballot) => ballot.comparison !== "pairwise");
  const ranking =
    candidate &&
    portfolio.some((ballot) =>
      ballot.judgments.some(
        (judgment) => judgment.candidateId === candidate.id && judgment.rank != null,
      ),
    )
      ? candidateRanking(run, candidate)
      : null;
  return (
    <section className="ri-evaluations" aria-label="Independent evaluations">
      <div className="ri-section-line">
        <h3>Independent evaluations</h3>
        <span className="ri-meta">
          {sample ? "Illustrative ballots" : `${families.length} provider families`}
        </span>
      </div>
      <div className="ri-consensus-summary">
        <strong>
          {ranking?.topShare != null && Number.isFinite(ranking.topShare)
            ? `${Math.round(ranking.topShare * 100)}%`
            : "Unknown"}
        </strong>
        <span>
          top-choice agreement
          <small>
            {sample
              ? "Fixture agreement, not live model consensus"
              : "Equal weighting per provider family"}
          </small>
        </span>
      </div>
      <details className="ri-consensus-definition">
        <summary>How agreement is calculated</summary>
        <p>
          Each provider family receives equal weight. Agreement is the average share of portfolio
          ballots ranking this hypothesis first. It measures evaluator preference, not the
          probability of commercial success.
        </p>
        <p>
          Rank range {ranking?.minRank ?? "unknown"}–{ranking?.maxRank ?? "unknown"}. Conservative
          and current scenarios remain identified in each ballot.
        </p>
      </details>
      {candidate && ranking?.minRank != null && ranking.maxRank != null && (
        <div
          className="ri-dispersion"
          aria-label={`Observed rank range ${ranking.minRank} to ${ranking.maxRank}`}
        >
          <span>Rank dispersion</span>
          <div>
            {Array.from({ length: Math.max(2, run.candidates.length) }, (_, index) => (
              <i
                key={index}
                data-observed={index + 1 >= ranking.minRank! && index + 1 <= ranking.maxRank!}
              >
                {index + 1}
              </i>
            ))}
          </div>
          <small>
            {ranking.minRank === ranking.maxRank
              ? "No rank dispersion recorded"
              : "Evaluators disagree on priority"}
          </small>
        </div>
      )}
      <div className="ri-ballot-list">
        {families.map((family, index) => {
          const grouped = portfolio.filter((ballot) => ballot.provider === family);
          return (
            <details key={family}>
              <summary>
                <span className="ri-family-index">{index + 1}</span>
                <span>{sample ? `Illustrative family ${index + 1}` : family}</span>
                <span>
                  {candidate
                    ? grouped
                        .flatMap((ballot) =>
                          ballot.judgments
                            .filter(
                              (item) => item.candidateId === candidate.id && item.rank != null,
                            )
                            .map((item) => `#${item.rank}`),
                        )
                        .join(" / ") || "No rank"
                    : "No selected hypothesis"}
                </span>
              </summary>
              <div>
                {grouped.map((ballot) => {
                  const judgment = ballot.judgments.find(
                    (item) => item.candidateId === candidate?.id,
                  );
                  return (
                    <article key={ballot.taskId}>
                      <strong>{ballot.model}</strong>
                      <small>
                        {humanLabel(ballot.scenario)} scenario · round {ballot.round + 1}
                      </small>
                      <p>{judgment?.rationale || "No judgment for this hypothesis."}</p>
                      {judgment?.objections.map((objection) => (
                        <p className="ri-contested" key={objection}>
                          {objection}
                        </p>
                      ))}
                      {ballot.materialUncertainty && <p>{ballot.materialUncertainty}</p>}
                    </article>
                  );
                })}
              </div>
            </details>
          );
        })}
      </div>
      {!ballots.length && (
        <p className="ri-empty-inline">
          No independent evaluations are recorded. Agreement and disagreement are unavailable.
        </p>
      )}
    </section>
  );
}

export function ResearchCoverage({
  run,
  sample,
  inspect,
}: {
  run: ResearchRun;
  sample: boolean;
  inspect: (value: Inspection) => void;
}) {
  const areas = researchCoverage(run);
  return (
    <section className="ri-coverage" aria-label="Research coverage">
      <div className="ri-section-line">
        <h3>Research coverage</h3>
        <span className="ri-meta">
          {areas.filter((area) => area.findings.length).length} / {areas.length} areas with findings
        </span>
      </div>
      <p className="ri-meta">
        {sample
          ? "Illustrative assignments and findings"
          : "Recorded assignments, findings, and cited evidence"}
        . Coverage does not establish completeness.
      </p>
      <table>
        <thead>
          <tr>
            <th scope="col">Research area</th>
            <th scope="col">Assigned</th>
            <th scope="col">Findings</th>
            <th scope="col">Sources</th>
          </tr>
        </thead>
        <tbody>
          {areas.map((area) => (
            <tr key={area.capability}>
              <th scope="row">
                {area.label}
                <small>{area.status}</small>
              </th>
              <td>
                <span className="ri-coverage-cell" data-known={!!area.tasks.length}>
                  {area.tasks.length || "—"}
                </span>
              </td>
              <td>
                <span className="ri-coverage-cell" data-known={!!area.findings.length}>
                  {area.findings.length || "—"}
                </span>
              </td>
              <td>
                {area.records.length ? (
                  <button
                    aria-label={`Inspect ${area.label} evidence`}
                    onClick={() => inspect({ kind: "evidence", id: area.records[0].id })}
                  >
                    {area.records.length}
                    <ArrowUpRight size={10} aria-hidden="true" />
                  </button>
                ) : (
                  "—"
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function ResearchChanges({
  run,
  runs,
  inspect,
}: {
  run: ResearchRun;
  runs: ResearchRun[];
  inspect: (value: Inspection) => void;
}) {
  const diff = researchDiff(runs, run);
  return (
    <section className="ri-changes" aria-label="Research changes">
      <div className="ri-section-line">
        <h3>What changed</h3>
        <span className="ri-meta">
          {diff ? `Since ${researchDate(diff.previous.createdAt)}` : "First recorded mission"}
        </span>
      </div>
      {diff ? (
        <>
          <dl className="ri-diff-counts">
            <div>
              <dt>New / revised evidence</dt>
              <dd>+{diff.newSources.length}</dd>
            </div>
            <div>
              <dt>Unknowns no longer listed</dt>
              <dd>{diff.resolvedUnknowns.length}</dd>
            </div>
            <div>
              <dt>New unknowns</dt>
              <dd>+{diff.newUnknowns.length}</dd>
            </div>
            <div>
              <dt>Opportunities reranked</dt>
              <dd>{diff.comparable ? diff.rankChanges.length : "Not comparable"}</dd>
            </div>
          </dl>
          <div className="ri-diff-records">
            {diff.newSources.map((source) => (
              <button key={source.id} onClick={() => inspect({ kind: "evidence", id: source.id })}>
                <span>Evidence</span>
                {source.locator || source.sourceId}
                <ArrowUpRight size={12} aria-hidden="true" />
              </button>
            ))}
            {diff.rankChanges.map(({ candidate, before, after }) => (
              <button
                key={candidate.id}
                onClick={() => inspect({ kind: "candidate", id: candidate.id })}
              >
                <span>
                  #{before} → #{after}
                </span>
                {candidate.title}
              </button>
            ))}
            {diff.newUnknowns.map((question) => (
              <button key={question} onClick={() => inspect({ kind: "unknown", id: question })}>
                <span>New gap</span>
                {question}
              </button>
            ))}
          </div>
          <small>
            Text removed from the unknowns list is not proof that the underlying issue was resolved.
          </small>
        </>
      ) : (
        <div className="ri-first-comparison">
          <GitBranch size={22} aria-hidden="true" />
          <h4>No comparison yet</h4>
          <p>
            A later mission will reveal new evidence, changed priorities, and newly recorded gaps
            against this baseline.
          </p>
          <span>
            {run.context.evidence.length} evidence records · {run.candidates.length} hypotheses in
            this snapshot
          </span>
        </div>
      )}
    </section>
  );
}

export function ResearchActivity({
  run,
  sample,
  inspect,
}: {
  run: ResearchRun;
  sample: boolean;
  inspect: (value: Inspection) => void;
}) {
  const tasks = run.tasks;
  return (
    <section className="ri-activity" aria-label="Research activity">
      <div className="ri-section-line">
        <h3>{run.status === "active" ? "Live research activity" : "Recorded research activity"}</h3>
        <span className="ri-meta">
          {sample
            ? "Illustrative"
            : `${tasks.filter((task) => task.receipt).length} provider receipts`}
        </span>
      </div>
      {!tasks.length && (
        <p className="ri-empty-inline">No research assignments have been recorded.</p>
      )}
      {tasks.map((task) => {
        const finding = run.investigations.find((item) => item.taskId === task.id);
        return (
          <details className="ri-activity-item" key={task.id}>
            <summary>
              <span className="ri-task-state" data-status={task.status}>
                {humanLabel(task.status)}
              </span>
              <span>
                {humanLabel(task.capability)}
                <strong>{task.question}</strong>
              </span>
              <time>{task.receipt ? researchDate(task.receipt.at) : "No receipt"}</time>
              <ChevronDown size={12} aria-hidden="true" />
            </summary>
            <div>
              <p>{finding?.summary || task.completionCriteria}</p>
              {task.error && (
                <p role="alert" className="rd-error">
                  {task.error}
                </p>
              )}
              {finding?.gaps.map((gap) => (
                <p className="ri-contested" key={gap}>
                  {gap}
                </p>
              ))}
              <p className="ri-meta">
                {task.receipt
                  ? `${task.receipt.provider} / ${task.receipt.model}`
                  : sample
                    ? "No research was executed for this illustration."
                    : task.status === "running"
                      ? "Assignment is running; provider completion is not yet recorded."
                      : "No provider completion receipt is recorded."}
              </p>
              {task.evidenceIds.map((id) => (
                <button
                  className="ri-inline-evidence"
                  key={id}
                  onClick={() => inspect({ kind: "evidence", id })}
                >
                  <Search size={12} aria-hidden="true" />
                  Inspect linked evidence
                </button>
              ))}
            </div>
          </details>
        );
      })}
    </section>
  );
}

export function RunPreflight({
  run,
  policy,
  sample,
  pending,
  available,
  start,
  settings,
  canConfigure = true,
}: {
  run?: ResearchRun;
  policy?: ResearchPolicy | null;
  sample: boolean;
  pending: boolean;
  available: boolean;
  start: () => void;
  settings: () => void;
  canConfigure?: boolean;
}) {
  return (
    <div className="ri-preflight">
      <p>
        Review the saved research bounds before starting. Research can propose a test; it cannot
        approve or launch it.
      </p>
      <dl>
        {[
          ["Decision horizon", policy?.horizon ?? "Not set"],
          [
            "Maximum allowance",
            policy
              ? `${usd(policy.maxRunMicrousd)} per mission / ${usd(policy.dailyMicrousd)} in 24h`
              : "Not set",
          ],
          ["Maximum model calls", String(policy?.maxCalls ?? "Not set")],
          ["Parallel assignments", String(policy?.concurrency ?? "Not set")],
          ["Permitted public pages", String(policy?.publicSources.length ?? "Not set")],
          ["Approved models", policy?.approvedModels.join(", ") || "None configured"],
          [
            "Stopping limit",
            policy
              ? `${Math.round(policy.deadlineSeconds / 60)} minutes · ${policy.maxRefinements} refinement rounds`
              : "Not set",
          ],
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {sample && (
        <p className="rd-notice">
          Illustrative settings. No research will execute in this preview.
        </p>
      )}
      {run?.brief?.stoppingConditions.length ? (
        <div>
          <h4>Recorded mission stopping conditions</h4>
          {run.brief.stoppingConditions.map((condition) => (
            <p key={condition}>{condition}</p>
          ))}
        </div>
      ) : null}
      <div className="ri-preflight-actions">
        <Button variant="outline" onClick={settings} disabled={!canConfigure}>
          Review research settings
        </Button>
        <Button disabled={sample || pending || !available} onClick={start}>
          {pending ? "Starting research…" : "Start bounded research"}
          <ArrowRight size={13} aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
