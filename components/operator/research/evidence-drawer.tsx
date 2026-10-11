"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { ArrowLeft, ArrowUpRight, Copy, Search } from "lucide-react";
import { ResearchObjectLink } from "./research-object-link";
import { Input } from "@/components/ui/input";
import type { Evidence } from "@/lib/ai-judgment/contracts";
import type { Opportunity, ResearchRun } from "@/lib/research-engine/contracts";
import {
  candidateHref,
  criticalUnknowns,
  economicLabel,
  humanLabel,
  researchDate,
} from "@/lib/research-engine/presentation";
import {
  candidateFinding,
  candidateRanking,
  evidenceComposition,
  evidenceLibraryScope,
  freshnessDistribution,
  relatedCandidates,
  sourceFreshness,
  sourceHref,
} from "@/lib/research-engine/intelligence-view";
import { EvidenceQuality, EvaluationPanel, useResearchClock } from "./intelligence-panels";
import { rememberResearchPosition, useResearchUrl } from "./url-state";
import type { Inspection } from "./briefing";

type Props = {
  run: ResearchRun;
  inspection: Inspection;
  base: string;
  sample: boolean;
  inspect: (value: Inspection) => void;
};

export function ResearchInspection({ run, inspection, base, sample, inspect }: Props) {
  const now = useResearchClock(run);
  if (inspection.kind === "library")
    return <EvidenceLibrary run={run} id={inspection.id} now={now} inspect={inspect} />;
  if (inspection.kind === "unknown") {
    const unknown = criticalUnknowns(run).find((item) => item.question === inspection.id);
    if (!unknown)
      return <Unavailable message="This unknown is not recorded in the selected mission." />;
    return (
      <div className="ri-inspection-content">
        <p className="ri-inspection-lead">{unknown.question}</p>
        <section>
          <h3>Decision exposure</h3>
          <p>
            {unknown.candidate?.title || "The overall mission depends on resolving this input."}
          </p>
          <p className="ri-meta">
            Impact and urgency have not been quantified. This is a recorded gap, not a scored risk.
          </p>
        </section>
        <section>
          <h3>Next informative action</h3>
          <p>{unknown.next}</p>
          <dl className="ri-detail-meta">
            <div>
              <dt>Resolution cost</dt>
              <dd>{unknown.candidate?.test.cost || "Not estimated"}</dd>
            </div>
            <div>
              <dt>Time to resolve</dt>
              <dd>{unknown.candidate?.test.duration || "Not estimated"}</dd>
            </div>
            <div>
              <dt>Expected information gain</dt>
              <dd>Not quantified</dd>
            </div>
          </dl>
        </section>
        {unknown.candidate && (
          <>
            <section>
              <h3>Measurement requirement</h3>
              <p>{unknown.candidate.test.metric}</p>
              <p>Baseline: {unknown.candidate.test.baseline}</p>
              <h3>What would challenge the hypothesis</h3>
              <p>{unknown.candidate.test.disconfirmingObservation}</p>
            </section>
            <button
              className="ri-text-action"
              onClick={() => inspect({ kind: "candidate", id: unknown.candidate!.id })}
            >
              Inspect the affected opportunity <ArrowUpRight size={12} aria-hidden="true" />
            </button>
            <AnalysisLink run={run} candidate={unknown.candidate} base={base} tab="opposition" />
          </>
        )}
      </div>
    );
  }
  if (inspection.kind === "candidate") {
    const candidate = run.candidates.find((item) => item.id === inspection.id);
    if (!candidate)
      return (
        <Unavailable message="This opportunity version is not recorded in the selected mission." />
      );
    const composition = evidenceComposition(run, candidate);
    return (
      <div className="ri-inspection-content">
        <div className="ri-inspection-line">
          <span className="ri-meta">
            Hypothesis v{candidate.version} · rank{" "}
            {candidateRanking(run, candidate)?.medianRank ?? "unknown"}
          </span>
          <EvidenceQuality run={run} candidate={candidate} />
        </div>
        <p className="ri-inspection-lead">{candidate.title}</p>
        <p>{candidate.intervention}</p>
        <section>
          <h3>Customer problem</h3>
          <p>{candidate.problem}</p>
          <p className="ri-meta">
            {candidate.customer} · {candidate.buyingSituation}
          </p>
        </section>
        <section>
          <h3>Profit mechanism</h3>
          <p>{candidate.profitMechanism}</p>
          <dl className="ri-detail-meta">
            <div>
              <dt>Modeled incremental profit</dt>
              <dd>{economicLabel(candidate).value}</dd>
            </div>
            <div>
              <dt>Economic basis</dt>
              <dd>{economicLabel(candidate).note}</dd>
            </div>
          </dl>
        </section>
        <section>
          <div className="ri-section-line">
            <h3>Evidence chain</h3>
            <button
              className="ri-text-action"
              onClick={() => inspect({ kind: "library", id: candidate.id })}
            >
              Inspect all <ArrowUpRight size={12} aria-hidden="true" />
            </button>
          </div>
          {composition.records.map((source) => (
            <SourceRow
              key={source.id}
              source={source}
              now={now}
              refreshHours={run.policy.refreshHours}
              relationship={
                candidate.opposingEvidenceIds.includes(source.id)
                  ? "Opposing record"
                  : "Cited record"
              }
              onClick={() => inspect({ kind: "evidence", id: source.id })}
            />
          ))}
          {composition.unavailable > 0 && (
            <p className="rd-notice">
              {composition.unavailable} linked records are unavailable in this snapshot.
            </p>
          )}
          {!composition.records.length && <p>No linked source records are available.</p>}
        </section>
        <section>
          <h3>Critical assumptions</h3>
          <ul className="ri-detail-list">
            {candidate.assumptions.map((assumption) => (
              <li key={assumption}>{assumption}</li>
            ))}
          </ul>
          <h3>Contradictions and missing inputs</h3>
          <p>
            {candidateFinding(run, candidate)?.rationale || "No verification assessment recorded."}
          </p>
          {criticalUnknowns(run)
            .filter((item) => item.candidate?.id === candidate.id)
            .map((item) => (
              <button
                key={item.question}
                className="ri-gap-link"
                onClick={() => inspect({ kind: "unknown", id: item.question })}
              >
                {item.question}
                <ArrowUpRight size={12} aria-hidden="true" />
              </button>
            ))}
        </section>
        <section>
          <h3>Proposed test</h3>
          <p>{candidate.test.description}</p>
          <dl className="ri-detail-meta">
            <div>
              <dt>Measurement</dt>
              <dd>{candidate.test.metric}</dd>
            </div>
            <div>
              <dt>Baseline</dt>
              <dd>{candidate.test.baseline}</dd>
            </div>
            <div>
              <dt>Cost / duration</dt>
              <dd>
                {candidate.test.cost} / {candidate.test.duration}
              </dd>
            </div>
            <div>
              <dt>Stopping rule</dt>
              <dd>{candidate.test.stoppingRule}</dd>
            </div>
          </dl>
          <AnalysisLink run={run} candidate={candidate} base={base} />
        </section>
        <EvaluationPanel run={run} candidate={candidate} sample={sample} />
      </div>
    );
  }
  const source = run.context.evidence.find((item) => item.id === inspection.id);
  if (!source)
    return (
      <Unavailable message="This linked evidence record is unavailable in the selected snapshot." />
    );
  return <SourceInspection run={run} source={source} now={now} inspect={inspect} />;
}

function EvidenceLibrary({
  run,
  id,
  now,
  inspect,
}: {
  run: ResearchRun;
  id: string;
  now: number;
  inspect: Props["inspect"];
}) {
  const [query, setQuery] = useState("");
  const scope = evidenceLibraryScope(run, id);
  const [kind, setKind] = useState<string>(scope.kind);
  const [bin, setBin] = useState<number | null>(scope.bin);
  const [limit, setLimit] = useState(25);
  const { candidate, records } = scope;
  const freshness = freshnessDistribution(records, now, run.policy.refreshHours);
  const matched = records.filter((source) => {
    const category =
      source.kind === "public_source"
        ? "public"
        : source.kind === "professional_prior"
          ? "method"
          : "private";
    const age = sourceFreshness(source, now, run.policy.refreshHours).ageHours;
    const bucket = age === null ? 4 : age <= 24 ? 0 : age <= 168 ? 1 : age <= 720 ? 2 : 3;
    return (
      (kind === "all" || kind === category) &&
      (bin === null || bucket === bin) &&
      `${source.content} ${source.locator} ${source.sourceId}`
        .toLowerCase()
        .includes(query.toLowerCase())
    );
  });
  const maximum = Math.max(1, ...freshness.bins.map((item) => item.count));
  if (scope.unavailable)
    return (
      <Unavailable message="This evidence view is unavailable in the selected mission. Open the evidence summary to review this mission's records." />
    );
  return (
    <div className="ri-inspection-content">
      <p>
        {candidate
          ? `Evidence linked to “${candidate.title}”.`
          : "All evidence records preserved in this mission snapshot."}
      </p>
      <section className="ri-freshness-distribution">
        <div className="ri-section-line">
          <h3>Retrieval recency</h3>
          <span className="ri-meta">{records.length} records</span>
        </div>
        <div className="ri-freshness-bins">
          {freshness.bins.map((item, index) => (
            <button
              key={item.label}
              onClick={() => setBin(bin === index ? null : index)}
              aria-pressed={bin === index}
              aria-label={`${item.count} records retrieved ${item.label}; filter evidence`}
            >
              <strong>{item.count}</strong>
              <span style={{ "--bin-height": `${(item.count / maximum) * 100}%` } as CSSProperties}>
                <i />
              </span>
              <small>{item.label}</small>
            </button>
          ))}
        </div>
        <dl className="ri-detail-meta">
          <div>
            <dt>Freshest retrieval</dt>
            <dd>{researchDate(freshness.latest)}</dd>
          </div>
          <div>
            <dt>Oldest retrieval</dt>
            <dd>{researchDate(freshness.oldest)}</dd>
          </div>
          <div>
            <dt>Review dates missing</dt>
            <dd>{freshness.reviewNeeded}</dd>
          </div>
          <div>
            <dt>Expired / refresh due</dt>
            <dd>
              {freshness.expired} / {freshness.refreshDue}
            </dd>
          </div>
        </dl>
        <p className="ri-meta">
          Age describes retrieval, not publication or credibility. Refresh due follows the saved{" "}
          {run.policy.refreshHours}h policy; expiry follows each source’s review date.
        </p>
      </section>
      <div className="ri-evidence-search">
        <Search size={14} aria-hidden="true" />
        <Input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setLimit(25);
          }}
          placeholder="Search evidence, source, or claim…"
          aria-label="Search evidence records"
        />
      </div>
      <div className="ri-source-filters" aria-label="Filter evidence type">
        {[
          ["all", "All records"],
          ["public", "Public sources"],
          ["private", "Business context"],
          ["method", "Methods"],
        ].map(([value, label]) => (
          <button
            key={value}
            aria-pressed={kind === value}
            onClick={() => {
              setKind(value);
              setLimit(25);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="ri-meta" role="status">
        {matched.length} matching records{bin !== null && ` · ${freshness.bins[bin].label}`}
      </p>
      {matched.slice(0, limit).map((source) => (
        <SourceRow
          key={source.id}
          source={source}
          now={now}
          refreshHours={run.policy.refreshHours}
          relationship={
            candidate?.opposingEvidenceIds.includes(source.id)
              ? "Opposing record"
              : humanLabel(source.kind)
          }
          onClick={() => inspect({ kind: "evidence", id: source.id })}
        />
      ))}
      {!matched.length && (
        <div className="ri-empty-inline">
          <p>
            {records.length
              ? "No evidence matches these filters."
              : "No evidence has been preserved in this mission."}
          </p>
          {records.length > 0 && (
            <button
              className="ri-text-action"
              onClick={() => {
                setQuery("");
                setKind("all");
                setBin(null);
              }}
            >
              Clear evidence filters
            </button>
          )}
        </div>
      )}
      {matched.length > limit && (
        <button className="ri-text-action" onClick={() => setLimit(limit + 25)}>
          Show 25 more records
        </button>
      )}
    </div>
  );
}

function SourceRow({
  source,
  now,
  refreshHours,
  relationship,
  onClick,
}: {
  source: Evidence;
  now: number;
  refreshHours: number;
  relationship: string;
  onClick: () => void;
}) {
  const freshness = sourceFreshness(source, now, refreshHours);
  return (
    <button className="ri-source-row" onClick={onClick}>
      <span className="ri-source-row-line">
        <span>{relationship}</span>
        <span>{freshness.validity}</span>
      </span>
      <strong>{source.locator || source.sourceId}</strong>
      <span className="ri-source-excerpt">{source.content}</span>
      <small>
        Retrieved {researchDate(source.retrievedAt)} · version {source.sourceVersion}
        <ArrowUpRight size={12} aria-hidden="true" />
      </small>
    </button>
  );
}

function SourceInspection({
  run,
  source,
  now,
  inspect,
}: {
  run: ResearchRun;
  source: Evidence;
  now: number;
  inspect: Props["inspect"];
}) {
  const [copyState, setCopyState] = useState("");
  const { update } = useResearchUrl();
  const related = relatedCandidates(run, source.id);
  const freshness = sourceFreshness(source, now, run.policy.refreshHours);
  const href = sourceHref(source);
  const claims = run.investigations
    .flatMap((item) => item.claims)
    .filter((claim) => [...claim.evidenceIds, ...claim.opposingEvidenceIds].includes(source.id));
  return (
    <div className="ri-inspection-content">
      <button className="ri-text-action" onClick={() => inspect({ kind: "library", id: "all" })}>
        <ArrowLeft size={12} aria-hidden="true" />
        Evidence library
      </button>
      <div className="ri-inspection-line">
        <span className="ri-meta">{humanLabel(source.kind)}</span>
        <span className="ri-freshness-state">{freshness.validity}</span>
      </div>
      <p className="ri-inspection-lead">{source.locator || source.sourceId}</p>
      <div className="ri-source-actions">
        {href ? (
          <ResearchObjectLink
            type="source"
            label="Open original source"
            href={href}
            description={source.locator || source.sourceId}
            variant="compact"
            target="_blank"
          />
        ) : (
          <span className="ri-meta">No public source URL recorded</span>
        )}
        <button
          className="ri-text-action"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(
                `${source.sourceId}@${source.sourceVersion}\n${source.locator}\n${source.content}`,
              );
              setCopyState("Citation copied");
            } catch {
              setCopyState("Copy unavailable in this browser");
            }
          }}
        >
          <Copy size={12} aria-hidden="true" />
          Copy citation
        </button>
      </div>
      <span className="ri-meta" role="status">
        {copyState}
      </span>
      <section>
        <h3>Preserved evidence excerpt</h3>
        <blockquote className="ri-evidence-quote">{source.content}</blockquote>
      </section>
      <dl className="ri-detail-meta">
        <div>
          <dt>Publication / source date</dt>
          <dd>{researchDate(source.sourceDate)}</dd>
        </div>
        <div>
          <dt>Retrieved</dt>
          <dd>{researchDate(source.retrievedAt)}</dd>
        </div>
        <div>
          <dt>Review date</dt>
          <dd>{researchDate(source.validUntil)}</dd>
        </div>
        <div>
          <dt>Refresh policy</dt>
          <dd>
            {freshness.refreshDue
              ? "Refresh due"
              : freshness.ageHours === null
                ? "Age unknown"
                : "Within refresh window"}
          </dd>
        </div>
        <div>
          <dt>Source version</dt>
          <dd>{source.sourceVersion}</dd>
        </div>
        <div>
          <dt>Dependence group</dt>
          <dd>{source.dependenceKey}</dd>
        </div>
      </dl>
      <section>
        <h3>Source limitations</h3>
        {source.limitations.length ? (
          <ul className="ri-detail-list">
            {source.limitations.map((limitation) => (
              <li key={limitation}>{limitation}</li>
            ))}
          </ul>
        ) : (
          <p>No limitations were recorded. This does not establish reliability.</p>
        )}
        <p className="ri-meta">
          Numeric source confidence is not recorded. Verification judgments apply to the
          opportunity, not automatically to this source.
        </p>
      </section>
      <section>
        <h3>Claims and interpretation</h3>
        {claims.length ? (
          claims.map((claim, index) => (
            <div className="ri-claim" key={index}>
              <span className="ri-meta">
                {claim.opposingEvidenceIds.includes(source.id)
                  ? "Opposing evidence"
                  : "Cited evidence"}
              </span>
              <p>{claim.statement}</p>
              {claim.limitations.map((limitation) => (
                <small key={limitation}>{limitation}</small>
              ))}
            </div>
          ))
        ) : (
          <p>No separate analyst claim is recorded for this source.</p>
        )}
      </section>
      <section>
        <h3>Why this evidence matters</h3>
        {related.length ? (
          related.map((candidate) => (
            <div className="ri-source-relation" key={candidate.id}>
              <span className="ri-meta">
                {candidate.opposingEvidenceIds.includes(source.id) ? "Opposes" : "Cited by"} ·
                opportunity v{candidate.version}
              </span>
              <button
                onClick={() => {
                  update({ focus: candidate.id });
                  inspect({ kind: "candidate", id: candidate.id });
                }}
              >
                {candidate.title}
                <ArrowUpRight size={12} aria-hidden="true" />
              </button>
              <p>{candidate.profitMechanism}</p>
              <small>
                {candidate.assumptions.length} related assumptions are available in the opportunity
                analysis. No assumption-level source mapping is recorded.
              </small>
            </div>
          ))
        ) : (
          <p>No current opportunity cites this source.</p>
        )}
      </section>
      <section>
        <h3>Source corroboration</h3>
        <p>
          Independent corroboration is not scored in this record. Other records cited by the same
          opportunity are inspectable in its evidence chain.
        </p>
      </section>
    </div>
  );
}

function AnalysisLink({
  run,
  candidate,
  base,
  tab = "thesis",
}: {
  run: ResearchRun;
  candidate: Opportunity;
  base: string;
  tab?: string;
}) {
  const { params } = useResearchUrl();
  return (
    <Link
      className="ri-test-link"
      href={candidateHref(base, run, candidate, tab, params.toString())}
      onClick={(event) => rememberResearchPosition(event.currentTarget)}
    >
      Open full analysis <ArrowUpRight size={12} aria-hidden="true" />
    </Link>
  );
}

function Unavailable({ message }: { message: string }) {
  return (
    <div className="ri-empty-inline">
      <h3>Record unavailable</h3>
      <p>{message}</p>
      <p>The saved briefing remains available.</p>
    </div>
  );
}
