"use client";

import { ArrowUpRight } from "lucide-react";
import type { CSSProperties } from "react";
import {
  ShareBarList,
  ShareBarListContent,
  ShareBarListFill,
  ShareBarListItem,
  ShareBarListLabel,
  ShareBarListValue,
} from "@/components/share-bar-list";
import type { Opportunity, ResearchRun } from "@/lib/research-engine/contracts";
import { researchDate } from "@/lib/research-engine/presentation";
import {
  evidenceComposition,
  evidenceLibraryId,
  freshnessDistribution,
} from "@/lib/research-engine/intelligence-view";
import type { Inspection } from "./briefing";

/** Dashboard 5's source bars, populated only by this mission's preserved evidence. */
export function EvidenceSignals({
  run,
  candidate,
  now,
  inspect,
}: {
  run: ResearchRun;
  candidate?: Opportunity;
  now: number;
  inspect: (value: Inspection) => void;
}) {
  const composition = evidenceComposition(run, candidate);
  const records = candidate ? composition.records : run.context.evidence;
  const freshness = freshnessDistribution(records, now, run.policy.refreshHours);
  const maximum = Math.max(1, ...freshness.bins.map((bin) => bin.count));
  const sources = [
    {
      kind: "private",
      label: "Business context",
      count: records.filter(
        (record) => !["public_source", "professional_prior"].includes(record.kind),
      ).length,
    },
    {
      kind: "public",
      label: "Public sources",
      count: records.filter((record) => record.kind === "public_source").length,
    },
    {
      kind: "method",
      label: "Methods",
      count: records.filter((record) => record.kind === "professional_prior").length,
    },
  ] as const;
  return (
    <section
      className="ri-evidence-signals"
      aria-label={candidate ? "Selected opportunity evidence profile" : "Mission evidence profile"}
    >
      <header className="ri-section-line">
        <h3>Evidence profile</h3>
        <button
          className="ri-text-action"
          aria-label="Inspect evidence profile records"
          onClick={() => inspect({ kind: "library", id: candidate?.id ?? "all" })}
        >
          {records.length} {records.length === 1 ? "record" : "records"}
          <ArrowUpRight size={12} aria-hidden="true" />
        </button>
      </header>
      <p className="ri-meta">
        {candidate ? "Linked to the selected opportunity" : "Preserved in this mission snapshot"}
      </p>
      {records.length ? (
        <>
          <ShareBarList
            className="ri-source-mix"
            aria-label={
              candidate ? "Linked evidence by source type" : "Mission evidence by source type"
            }
          >
            {sources.map((source) => (
              <ShareBarListItem
                key={source.kind}
                value={(source.count / records.length) * 100}
                data-empty={source.count === 0}
              >
                <ShareBarListFill />
                <button
                  disabled={!source.count}
                  aria-label={`Inspect ${source.count} ${source.label.toLowerCase()} ${source.count === 1 ? "record" : "records"} for ${candidate?.title ?? "this mission"}`}
                  onClick={() =>
                    inspect({
                      kind: "library",
                      id: evidenceLibraryId(candidate?.id, { kind: source.kind }),
                    })
                  }
                >
                  <ShareBarListContent>
                    <ShareBarListLabel>{source.label}</ShareBarListLabel>
                    <ShareBarListValue>{source.count}</ShareBarListValue>
                  </ShareBarListContent>
                </button>
              </ShareBarListItem>
            ))}
          </ShareBarList>
          <div className="ri-source-age">
            <div className="ri-section-line">
              <h4>Retrieval age</h4>
              <span className="ri-meta">{freshness.refreshDue} refresh due</span>
            </div>
            <div
              className="ri-source-age-chart"
              aria-label={
                candidate ? "Linked source retrieval ages" : "Mission source retrieval ages"
              }
            >
              {freshness.bins.map((bin, index) => (
                <button
                  key={bin.label}
                  disabled={!bin.count}
                  aria-label={`Inspect ${bin.count} ${candidate ? "linked " : ""}${bin.count === 1 ? "record" : "records"} retrieved ${bin.label}`}
                  onClick={() =>
                    inspect({
                      kind: "library",
                      id: evidenceLibraryId(candidate?.id, { bin: index }),
                    })
                  }
                >
                  <strong>{bin.count}</strong>
                  <span
                    style={{ "--bin-height": `${(bin.count / maximum) * 100}%` } as CSSProperties}
                  >
                    <i aria-hidden="true" />
                  </span>
                  <small>{bin.label}</small>
                </button>
              ))}
            </div>
            <p className="ri-meta">Latest retrieval {researchDate(freshness.latest)}</p>
          </div>
          <div className="ri-source-review">
            <span>{freshness.reviewNeeded} review dates missing</span>
            <span>{freshness.expired} expired</span>
          </div>
          <p className="ri-evidence-note">Retrieval age describes recency, not credibility.</p>
        </>
      ) : (
        <div className="ri-evidence-empty">
          <h4>No linked sources yet</h4>
          <p>Preserved evidence will reveal source mix and retrieval age here.</p>
          {composition.unavailable > 0 && (
            <p>{composition.unavailable} linked records are unavailable.</p>
          )}
        </div>
      )}
    </section>
  );
}
