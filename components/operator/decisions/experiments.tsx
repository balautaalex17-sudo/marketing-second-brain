"use client";

import Image from "next/image";
import { useState, useSyncExternalStore } from "react";
import { OperatorIcon } from "../operator-icon";
import { EvidenceInspector, EvidenceLink } from "@/components/operator/evidence-inspector";
import { BlockerPanel, DataTable, PageHeader, StatusBadge } from "@/components/operator/primitives";
import type { LedgerView } from "@/lib/operator/diagnosis-service";

export function Experiments({ model, base }: { model: LedgerView; base: string }) {
  return (
    <>
      <PageHeader
        title="Experiments"
        description="Compare reviewed work and inspect persisted Ledger history. Execution remains disabled."
      />
      <EvidenceInspector evidence={model.evidence}>
        <div className="op-flow">
          <BlockerPanel title="Real plan generation is blocked">
            <p>
              The production candidate-composition provider is missing. The workspace cannot
              generate candidates, construct a Ledger draft, or save a real plan without that
              authoritative chain.
            </p>
          </BlockerPanel>
          <section className="op-panel">
            <div className="op-section-heading">
              <div>
                <StatusBadge tone="info">READ ONLY</StatusBadge>
                <h2>Persisted Ledger history</h2>
              </div>
              <span className="op-meta">RLS-scoped business records</span>
            </div>
            {model.experiments.length ? (
              <DataTable caption="Persisted Experiment Ledger history">
                <thead>
                  <tr>
                    <th>Experiment</th>
                    <th>State</th>
                    <th>Primary metric</th>
                    <th>History</th>
                    <th>Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {model.experiments.map((experiment) => (
                    <tr key={experiment.id}>
                      <td>
                        <strong>{experiment.title}</strong>
                        <p className="op-meta">{experiment.hypothesis}</p>
                        <EvidenceLink id={experiment.evidenceId}>
                          Inspect Ledger record
                        </EvidenceLink>
                      </td>
                      <td>
                        <StatusBadge>{experiment.state.replaceAll("_", " ")}</StatusBadge>
                      </td>
                      <td>{experiment.primaryMetric}</td>
                      <td>{experiment.transitionCount} transitions</td>
                      <td>
                        <time dateTime={experiment.updatedAt}>
                          {new Intl.DateTimeFormat("en-GB", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          }).format(new Date(experiment.updatedAt))}
                        </time>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            ) : (
              <div className="op-inline-empty">
                <h3>No persisted Ledger experiments</h3>
                <p>
                  No historical records are available for this business. A real draft cannot be
                  created until candidate composition is integrated.
                </p>
              </div>
            )}
          </section>
          <section className="op-panel">
            <h2>What becomes available later</h2>
            <p className="op-prose">
              When an authoritative candidate-composition provider is present, it must feed the
              existing atomic Ledger adapter. This page does not substitute a client-side or
              UI-generated draft.
            </p>
            <a className="op-text-link" href={`${base}/diagnosis`}>
              Return to diagnosis <span aria-hidden="true">→</span>
            </a>
          </section>
        </div>
      </EvidenceInspector>
    </>
  );
}

type DemoCandidate = {
  id: "pricing-clarity" | "customer-interviews";
  title: string;
  hypothesis: string;
  evidence: string;
  counterevidence: string;
  value: string;
  costRisk: string;
  metric: string;
  guardrails: string;
  prerequisite: string;
  stop: string;
};

const candidates: readonly DemoCandidate[] = [
  {
    id: "pricing-clarity",
    title: "Pricing-clarity review",
    hypothesis:
      "If the current €80 offer is presented consistently, target customers can explain the kit, price, and included items without confusing it with the older €72 page.",
    evidence: "The synthetic brief confirms €80; the older page lists €72.",
    counterevidence: "No customer comprehension evidence is recorded.",
    value: "Information value: medium",
    costRisk: "Cost and risk: low · no spend",
    metric: "Metric: 5 of 5 reviewed price surfaces match the confirmed offer",
    guardrails: "Guardrails: do not change the actual price; preserve the €72 source for review",
    prerequisite: "Prerequisite: confirm which surfaces are in scope",
    stop: "Stop if a current authoritative price conflict remains",
  },
  {
    id: "customer-interviews",
    title: "Five-customer interview study",
    hypothesis:
      "If pricing or offer clarity is limiting consideration, five target customers will describe a recurring misunderstanding about the €80 kit or the problem it solves.",
    evidence: "120 August orders show demand exists; the offer has a price conflict.",
    counterevidence: "Orders do not reveal why people bought, declined, or refunded.",
    value: "Information value: high",
    costRisk: "Cost and risk: low · research time only",
    metric: "Metric: interview guide completed with five eligible customers",
    guardrails: "Guardrails: consent, no sensitive collection, no price change",
    prerequisite: "Prerequisite: recruit five eligible customers and approve the guide",
    stop: "Stop if recruitment or consent conditions cannot be met",
  },
];

type DemoDraft = { id: string; title: string; note: string; savedAt: string; reviewValid: boolean };
const storageKey = "operator-desk:fieldwork:synthetic-drafts:v1";

function draftSnapshot() {
  try {
    return window.localStorage.getItem(storageKey) ?? "[]";
  } catch {
    return "[]";
  }
}
function subscribeDrafts(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("operator-drafts", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("operator-drafts", callback);
  };
}
function parseDrafts(value: string): DemoDraft[] {
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is DemoDraft =>
          Boolean(
            item &&
            typeof item.id === "string" &&
            typeof item.title === "string" &&
            typeof item.note === "string" &&
            typeof item.savedAt === "string" &&
            Number.isFinite(Date.parse(item.savedAt)) &&
            item.reviewValid === true,
          ),
        )
      : [];
  } catch {
    return [];
  }
}
export function DemoExperiments() {
  const [selected, setSelected] = useState<DemoCandidate["id"]>("pricing-clarity");
  const selectedCandidate =
    candidates.find((candidate) => candidate.id === selected) ?? candidates[0];
  const [note, setNote] = useState(candidates[0].hypothesis);
  const [feedback, setFeedback] = useState("");
  const drafts = parseDrafts(useSyncExternalStore(subscribeDrafts, draftSnapshot, () => "[]"));
  const reviewValid = note === selectedCandidate.hypothesis;
  function choose(id: DemoCandidate["id"]) {
    const candidate = candidates.find((item) => item.id === id) ?? candidates[0];
    setSelected(id);
    setNote(candidate.hypothesis);
    setFeedback("");
  }
  function saveDraft() {
    if (!reviewValid) return;
    const existing = parseDrafts(draftSnapshot());
    if (existing.some((draft) => draft.id === selected)) {
      setFeedback("That synthetic draft already exists. Duplicate drafts are prevented.");
      return;
    }
    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify([
          ...existing,
          {
            id: selected,
            title: selectedCandidate.title,
            note,
            savedAt: new Date().toISOString(),
            reviewValid: true,
          },
        ]),
      );
      window.dispatchEvent(new Event("operator-drafts"));
      setFeedback("Synthetic draft saved in this browser. It grants no approval or spend.");
    } catch {
      setFeedback("Browser storage is unavailable. This draft could not be saved.");
    }
  }
  const evidence = [
    {
      id: "pricing-current",
      title: "Confirmed €80 offer",
      kind: "Confirmed fact" as const,
      excerpt: "The current synthetic Fieldwork desk kit price is €80.",
      source: "Synthetic founder brief",
      limitation: "Demo-only source.",
    },
    {
      id: "pricing-website",
      title: "Older €72 page",
      kind: "Source" as const,
      excerpt: "An older synthetic page lists €72.",
      source: "Synthetic website excerpt",
      limitation: "Requires review; it does not change the confirmed offer.",
    },
    {
      id: "august-orders",
      title: "August reconciliation",
      kind: "Measurement" as const,
      excerpt: "120 orders, €9,600 gross, €320 refunds, €9,280 after refunds. Costs unknown.",
      source: "Synthetic manual import",
      limitation: "No uplift or profit is projected.",
    },
  ];
  return (
    <>
      <PageHeader
        title="Experiments"
        description="Turn a question into a small, reviewable next study."
        action={
          <span className="op-snapshot-date">
            <OperatorIcon name="experiment" />2 study options
          </span>
        }
      />
      <EvidenceInspector evidence={evidence}>
        <div className="op-board-toolbar">
          <span>
            <strong>Fieldwork studies</strong>
            <span className="op-meta"> · Fixed synthetic examples</span>
          </span>
          <span className="op-meta">Review → save locally</span>
        </div>
        <div className="op-study-board">
          <section className="op-board-lane">
            <div className="op-lane-heading">
              <h2>
                <i />
                Study options <span className="op-count">2</span>
              </h2>
              <OperatorIcon name="experiment" />
            </div>
            {candidates.map((candidate, index) => (
              <button
                type="button"
                key={candidate.id}
                aria-pressed={selected === candidate.id}
                onClick={() => choose(candidate.id)}
                className="op-study-card"
              >
                <div className="op-study-preview op-vector-preview" aria-hidden="true">
                  <Image
                    src={index === 0 ? "/fieldwork/desk-kit.svg" : "/fieldwork/research-study.svg"}
                    alt=""
                    fill
                    unoptimized
                    sizes="(max-width:650px) 100vw, 35vw"
                  />
                  <span className="op-art-caption">
                    {index === 0 ? "€80 · current offer" : "5 conversations · proposed"}
                  </span>
                </div>
                <div className="op-study-card-body">
                  <span className="op-study-category">
                    {index === 0 ? "Offer consistency" : "Customer research"}
                  </span>
                  <h3>{candidate.title}</h3>
                  <p>
                    {index === 0
                      ? "Bring five price surfaces into agreement with the confirmed offer."
                      : "Understand what customers think the kit includes and why it matters."}
                  </p>
                  <div className="op-study-card-footer">
                    <span>
                      <OperatorIcon name="lock" />
                      No spend
                    </span>
                    <span>
                      {selected === candidate.id ? "Selected" : "Review study"}{" "}
                      <OperatorIcon name={selected === candidate.id ? "check" : "arrow"} />
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </section>
          <section className="op-board-lane">
            <div className="op-lane-heading">
              <h2>
                <i />
                Review selected <span className="op-count">1</span>
              </h2>
              <OperatorIcon name="business" />
            </div>
            <div className="op-study-editor">
              <div className="op-form">
                <label>
                  Study
                  <select
                    value={selected}
                    onChange={(event) => choose(event.target.value as DemoCandidate["id"])}
                  >
                    {candidates.map((candidate) => (
                      <option key={candidate.id} value={candidate.id}>
                        {candidate.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Reviewed hypothesis
                  <textarea
                    rows={6}
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    aria-describedby="review-state"
                  />
                </label>
              </div>
              <p id="review-state" className={reviewValid ? "op-review-match" : "op-form-error"}>
                {reviewValid ? (
                  <>
                    <OperatorIcon name="check" />
                    Matches the reviewed study
                  </>
                ) : (
                  "Material edit: review invalidated. Restore the reviewed hypothesis to save."
                )}
              </p>
              <div className="op-study-evidence">
                <h3>Why this study</h3>
                <p>{selectedCandidate.evidence}</p>
                <EvidenceLink
                  id={selected === "pricing-clarity" ? "pricing-current" : "august-orders"}
                >
                  Inspect supporting evidence
                </EvidenceLink>
                <h3>What we don’t know</h3>
                <p>{selectedCandidate.counterevidence}</p>
                <EvidenceLink id="pricing-website">Inspect conflicting source</EvidenceLink>
              </div>
              <details className="op-details">
                <summary>Success measure & boundaries</summary>
                <dl className="op-definition-pairs">
                  <div>
                    <dt>Success</dt>
                    <dd>{selectedCandidate.metric.replace("Metric: ", "")}</dd>
                  </div>
                  <div>
                    <dt>Value</dt>
                    <dd>{selectedCandidate.value.replace("Information value: ", "")}</dd>
                  </div>
                  <div>
                    <dt>Cost / risk</dt>
                    <dd>{selectedCandidate.costRisk.replace("Cost and risk: ", "")}</dd>
                  </div>
                  <div>
                    <dt>Guardrails</dt>
                    <dd>{selectedCandidate.guardrails.replace("Guardrails: ", "")}</dd>
                  </div>
                  <div>
                    <dt>Prerequisite</dt>
                    <dd>{selectedCandidate.prerequisite.replace("Prerequisite: ", "")}</dd>
                  </div>
                  <div>
                    <dt>Stop</dt>
                    <dd>{selectedCandidate.stop}</dd>
                  </div>
                </dl>
              </details>
              <button
                type="button"
                className="op-button op-board-save"
                disabled={!reviewValid}
                onClick={saveDraft}
              >
                Save synthetic draft
                <OperatorIcon name="arrow" />
              </button>
              {!reviewValid ? (
                <button
                  type="button"
                  className="op-button op-button-secondary op-board-save"
                  onClick={() => setNote(selectedCandidate.hypothesis)}
                >
                  Restore reviewed hypothesis
                </button>
              ) : null}
              {feedback ? (
                <p className="op-feedback" role="status">
                  {feedback}
                </p>
              ) : null}
            </div>
          </section>
          <section className="op-board-lane">
            <div className="op-lane-heading">
              <h2>
                <i />
                Saved drafts <span className="op-count">{drafts.length}</span>
              </h2>
              <OperatorIcon name="inbox" />
            </div>
            {drafts.length ? (
              <ul className="op-draft-list" aria-label="Synthetic local drafts">
                {drafts.map((draft) => (
                  <li key={draft.id}>
                    <div className="op-section-heading">
                      <span className="op-study-category">Browser draft</span>
                      <OperatorIcon name="check" />
                    </div>
                    <h3>{draft.title}</h3>
                    <p>{draft.note}</p>
                    <footer>
                      <OperatorIcon name="calendar" />
                      {new Intl.DateTimeFormat("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      }).format(new Date(draft.savedAt))}
                    </footer>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="op-draft-empty">
                <OperatorIcon name="inbox" />
                <h3>A place for your next step</h3>
                <p>Review a study and save it here. Your drafts stay in this browser.</p>
              </div>
            )}
            <div className="op-board-note">
              <OperatorIcon name="lock" />
              <p>
                These drafts are local examples. Real planning is unavailable until candidate
                composition is connected. Nothing is launched or approved.
              </p>
            </div>
          </section>
        </div>
      </EvidenceInspector>
    </>
  );
}
