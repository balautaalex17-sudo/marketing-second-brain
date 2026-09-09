"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import {
  growthEvidence,
  growthVisuals,
  growthStudy,
  evidenceChecks,
  nextMoves,
} from "@/lib/operator/growth-brief";
import {
  BottleneckPath,
  ExperimentSplice,
  LearningRevision,
  EvidenceSeam,
  EvidenceTray,
} from "./growth-diagrams";
import { keepDialogFocus } from "./dialog-focus";
import { OverviewExecutionLink } from "./execution/linked-views";

type Detail =
  "bottleneck" | "experiment" | "learning" | "confidence" | (typeof evidenceChecks)[number]["id"];

function Sources({ ids }: { ids: readonly string[] }) {
  return (
    <div className="gd-sources">
      {ids.map((id) => {
        const source = growthEvidence.find((item) => item.id === id);
        return source ? (
          <article key={id}>
            <Link href={`/demo/fieldwork/brain?view=evidence&evidence=${id}`}>
              {source.title} <span aria-hidden="true">↗</span>
            </Link>
            <p>{source.excerpt}</p>
            <small>{source.source}</small>
          </article>
        ) : null;
      })}
    </div>
  );
}

export function GrowthBrief() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [move, setMove] = useState<(typeof nextMoves)[number]["id"]>("now");
  const check = evidenceChecks.find((item) => item.id === detail);
  const selectedMove = nextMoves.find((item) => item.id === move)!;
  const title =
    check?.title ??
    (detail === "bottleneck"
      ? "Why offer clarity needs attention"
      : detail === "experiment"
        ? growthStudy.title
        : detail === "learning"
          ? "What changed in the business evidence"
          : "Confidence in the growth diagnosis");
  function inspect(value: Detail) {
    setDetail(value);
    if (dialog.current?.open)
      dialog.current
        .querySelector<HTMLButtonElement>('[aria-label="Close growth details"]')
        ?.focus();
    else dialog.current?.showModal();
  }
  return (
    <section className="gd-brief" aria-label="Growth decision brief">
      <div className="gd-brief-grid">
        <article className="gd-bottleneck">
          <div className="gd-label">
            <h2>Current growth bottleneck</h2>
            <span>Suspected</span>
          </div>
          <button
            className="gd-diagram-button"
            aria-label="Inspect the offer bottleneck"
            onClick={() => inspect("bottleneck")}
          >
            <BottleneckPath stages={growthVisuals.stages} />
          </button>
          <button className="op-text-link gd-secondary" onClick={() => inspect("bottleneck")}>
            See why this was flagged <span aria-hidden="true">↗</span>
          </button>
        </article>
        <article className="gd-recommendation">
          <div className="gd-label">
            <h2>Recommended next action</h2>
            <span>No spend</span>
          </div>
          <ExperimentSplice steps={growthVisuals.steps} />
          <div className="gd-action-row">
            <OverviewExecutionLink />
          </div>
        </article>
        <article className="gd-learning">
          <div className="gd-label">
            <h2>What the Brain learned</h2>
          </div>
          <LearningRevision before={growthVisuals.before} after={growthVisuals.after} />
          <button className="op-text-link gd-secondary" onClick={() => inspect("learning")}>
            Inspect learning <span aria-hidden="true">↗</span>
          </button>
        </article>
      </div>
      <div className="gd-trust">
        <button className="gd-confidence" onClick={() => inspect("confidence")}>
          <strong>Evidence trust</strong>
          <span>Limited confidence in growth impact</span>
        </button>
        <EvidenceTray checks={evidenceChecks} onInspect={inspect} />
      </div>
      <p className="gd-scope">
        Fieldwork business sample · separate from the marketing chart samples
      </p>
      <dialog
        ref={dialog}
        className="gd-dialog"
        aria-labelledby="gd-detail-title"
        onKeyDown={keepDialogFocus}
        onClose={() => setDetail(null)}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const rect = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          )
            event.currentTarget.close();
        }}
      >
        <div className="gd-dialog-heading">
          <h2 id="gd-detail-title">{title}</h2>
          <button
            className="op-text-link"
            aria-label="Close growth details"
            onClick={() => dialog.current?.close()}
          >
            Close
          </button>
        </div>
        {detail === "bottleneck" ? (
          <>
            <BottleneckPath stages={growthVisuals.stages} />
            <dl className="gd-reasoning">
              <div>
                <dt>Known</dt>
                <dd>The retained website excerpt and founder-confirmed offer disagree.</dd>
              </div>
              <div>
                <dt>Suspected</dt>
                <dd>Inconsistent price presentation may cause confusion during consideration.</dd>
              </div>
              <div>
                <dt>Not established</dt>
                <dd>
                  No current page check or customer-response evidence proves that this is the main
                  cause of lost growth.
                </dd>
              </div>
            </dl>
            <Sources ids={["pricing-current", "pricing-website"]} />
            <button className="gd-primary" onClick={() => inspect("experiment")}>
              See the proposed intervention
            </button>
          </>
        ) : null}
        {detail === "experiment" ? (
          <>
            <ExperimentSplice steps={growthVisuals.steps} />
            <p className="gd-hypothesis">{growthStudy.hypothesis}</p>
            <div className="gd-move-tabs" role="group" aria-label="Experiment next moves">
              {nextMoves.map((item) => (
                <button
                  key={item.id}
                  aria-pressed={move === item.id}
                  onClick={() => setMove(item.id)}
                >
                  <span className="gd-plate" aria-hidden="true" />
                  {item.label}
                </button>
              ))}
            </div>
            <div className="gd-next-move" role="status">
              <h3>{selectedMove.title}</h3>
              <p>{selectedMove.body}</p>
              <strong>{selectedMove.measure}</strong>
            </div>
            <dl className="gd-reasoning">
              <div>
                <dt>Keep fixed</dt>
                <dd>The confirmed price, the actual offer, and advertising spend.</dd>
              </div>
              <div>
                <dt>Before starting</dt>
                <dd>Confirm the five surfaces and review the current authoritative price.</dd>
              </div>
              <div>
                <dt>What this proves</dt>
                <dd>Offer consistency only. Growth uplift needs a separate controlled test.</dd>
              </div>
            </dl>
            <Link
              className="gd-primary"
              href="/demo/fieldwork/execution?record=00000000-0000-4000-8000-000000000001"
            >
              Draft experiment <span aria-hidden="true">↗</span>
            </Link>
            <small className="gd-outcome-note">
              Opens the existing review. Saving creates a local demo draft.
            </small>
          </>
        ) : null}
        {detail === "learning" ? (
          <>
            <LearningRevision before={growthVisuals.before} after={growthVisuals.after} />
            <dl className="gd-reasoning">
              <div>
                <dt>20 August</dt>
                <dd>An older page lists €72.</dd>
              </div>
              <div>
                <dt>31 August</dt>
                <dd>
                  The founder brief confirms €80. Keep the earlier source visible as a conflict.
                </dd>
              </div>
              <div>
                <dt>Next learning</dt>
                <dd>
                  Record whether the reviewed surfaces agree, then test customer understanding.
                  Neither outcome has been recorded yet.
                </dd>
              </div>
            </dl>
            <Sources ids={["pricing-website", "pricing-current"]} />
            <Link className="gd-primary" href="/demo/fieldwork/brain?view=learnings">
              Open Brain
            </Link>
          </>
        ) : null}
        {detail === "confidence" ? (
          <>
            <p className="gd-hypothesis">
              The conflict is supported. Its effect on growth is not yet established.
            </p>
            <p>
              This is a qualitative assessment of the sample evidence, not an engine-generated
              probability. Current-page verification and customer-response results are the missing
              links.
            </p>
            <div className="gd-confidence-list">
              {evidenceChecks.map((item) => (
                <button key={item.id} onClick={() => inspect(item.id)}>
                  <EvidenceSeam broken={item.broken} />
                  <span>{item.label}</span>
                  <strong>{item.state}</strong>
                </button>
              ))}
            </div>
          </>
        ) : null}
        {check ? (
          <>
            <p className="gd-hypothesis">{check.detail}</p>
            <Sources ids={check.evidenceIds} />
            <button className="op-text-link" onClick={() => inspect("confidence")}>
              Back to confidence assessment
            </button>
          </>
        ) : null}
      </dialog>
    </section>
  );
}
