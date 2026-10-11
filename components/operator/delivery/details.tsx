"use client";
import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, type ReactNode } from "react";
import { Button, Badge, DetailSection } from "../intelligence/primitives";
import { currentVersion, label, type ExecutionRecord } from "@/lib/execution/contracts";
import { type Cycle, type Reference, type Strategy } from "@/lib/strategy/contracts";
import {
  type Consequence,
  type DeliveryPage,
  type DeliveryState,
  type Insight,
} from "@/lib/delivery/contracts";
import {
  assetApproval,
  costPerOutcome,
  difference,
  measurementValue,
  money,
  observedState,
  outcomeRows,
  placements,
  readiness,
  requestedState,
  sourceChanged,
  targetSnapshot,
  trackingHealth,
} from "@/lib/delivery/model";
import { planReviews, hasApproval } from "@/lib/execution/workflow";

export type Action = (action: string, id?: string) => void;
export function safeUrl(value: string) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}
export function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="dl-fact">
      <dt>{name}</dt>
      <dd>{children || "Not set"}</dd>
    </div>
  );
}
export function Status({ value }: { value: string }) {
  const lower = value.toLowerCase();
  const tone = /invalid|failed|issue detected|conflict|rejected/.test(lower)
    ? "red"
    : /approved|applied|reviewed|passed|supported|running|completed/.test(lower) &&
        !lower.includes("not ") &&
        !lower.includes("un")
      ? "green"
      : /waiting|review|blocked|stale|limited|deferred|mixed/.test(lower)
        ? "amber"
        : /progress|draft/.test(lower)
          ? "blue"
          : "neutral";
  return (
    <Badge tone={tone} dot>
      {value}
    </Badge>
  );
}
export function ContextInspector({
  title,
  close,
  children,
  wide,
  toggleWide,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  wide: boolean;
  toggleWide: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const media = window.matchMedia("(max-width: 1050px)");
    const show = () => {
      dialog.close();
      if (media.matches) dialog.showModal();
      else dialog.show();
      dialog.querySelector<HTMLButtonElement>('[aria-label="Close details"]')?.focus();
    };
    show();
    media.addEventListener("change", show);
    return () => {
      media.removeEventListener("change", show);
      dialog.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`dl-inspector ${wide ? "dl-wide" : ""}`}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          close();
        }
      }}
    >
      <header>
        <div>
          <h2>{title}</h2>
        </div>
        <div className="dl-inspector-controls">
          <Button
            className="dl-expand"
            aria-label={wide ? "Use side panel" : "Expand details"}
            icon="fit"
            onClick={toggleWide}
          />
          <Button icon="close" aria-label="Close details" onClick={close} />
        </div>
      </header>
      {children}
    </dialog>
  );
}
export function AssetPreview({
  record,
  version,
  compact = false,
}: {
  record: ExecutionRecord;
  version?: number;
  compact?: boolean;
}) {
  const v = record.versions.find((v) => v.number === (version ?? currentVersion(record).number))!;
  const asset = v.plan.assets[0];
  const url = safeUrl(asset?.assetUrl ?? "");
  return (
    <div className={`dl-asset-preview ${compact ? "dl-asset-compact" : ""}`}>
      {asset?.format === "image" && url ? (
        <Image
          src={url}
          alt={asset.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          width={640}
          height={420}
          unoptimized
        />
      ) : asset?.format === "video" && url ? (
        compact ? (
          <span className="dl-video-label">Video · open to preview</span>
        ) : (
          <video src={url} controls preload="metadata" aria-label={asset.name} />
        )
      ) : asset?.copy ? (
        <div className="dl-copy-preview">
          <small>
            {label(asset.format)} · v{v.number}
          </small>
          <p>{asset.copy}</p>
          {asset.cta && <span>{asset.cta}</span>}
        </div>
      ) : (
        <div className="dl-preview-empty">
          <span>{asset ? label(asset.format) : "Asset"}</span>
          <p>{url ? "Open the source to inspect this format" : "No preview added"}</p>
        </div>
      )}
    </div>
  );
}
export function LinkedEvidence({ ids, refs }: { ids: string[]; refs: Reference[] }) {
  return ids.length ? (
    <ul className="dl-links">
      {ids.map((id) => {
        const ref = refs.find((r) => r.id === id);
        return (
          <li key={id}>
            {ref ? (
              <Link href={ref.href}>
                {ref.title}
                <small>{ref.kind}</small>
              </Link>
            ) : (
              <span>
                {id}
                <small>Source unavailable</small>
              </span>
            )}
          </li>
        );
      })}
    </ul>
  ) : (
    <p className="dl-muted">No evidence linked.</p>
  );
}
export function RecordDetails({
  record,
  records,
  state,
  page,
  section,
  onSection,
  base,
  refs,
  action,
  readOnly,
  reviewer,
  now,
}: {
  record: ExecutionRecord;
  records: ExecutionRecord[];
  state: Strategy;
  page: DeliveryPage;
  section: string;
  onSection: (s: string) => void;
  base: string;
  refs: Reference[];
  action: Action;
  readOnly: boolean;
  reviewer: boolean;
  now: string;
}) {
  const version = currentVersion(record);
  const p = version.plan;
  const m = p.marketing;
  const d = state.delivery!;
  const reasons = readiness(record, records, state);
  const asset = record.workType === "creative_production";
  const experiment = record.workType === "experiment";
  const tabs =
    page === "live"
      ? ["Overview", "Health", "Linked", "History"]
      : asset
        ? ["Overview", "Versions", "Placements", "History"]
        : experiment
          ? ["Design", "Variants", "Measurement", "Readiness", "Linked", "History"]
          : ["Overview", "Readiness", "Linked", "History"];
  const tab = tabs.includes(section) ? section : tabs[0];
  const origin = state.cycles
    .flatMap((c) => c.priorities.map((pr) => ({ cycle: c, priority: pr })))
    .find(
      ({ cycle, priority }) =>
        record.versions[0].plan.decisionId === `strategy:${cycle.id}:${priority.id}` ||
        (m?.initiativeId === priority.id && m?.cycleId === cycle.id),
    );
  const editable =
    !record.attempts.length &&
    !["completed", "inconclusive", "cancelled", "stopped"].includes(record.state);
  const related = (id: string, tab: string) =>
    `${base}?tab=${tab}&selected=${encodeURIComponent(id)}`;
  const health = trackingHealth(d, record.id, now);
  return (
    <>
      <p className="dl-detail-intro">{p.objective}</p>
      <div className="dl-detail-tabs" role="group" aria-label="Record sections">
        {tabs.map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => onSection(t)}>
            {t}
          </button>
        ))}
      </div>
      <div className="dl-detail-body">
        {(tab === "Overview" || tab === "Design") && (
          <>
            {asset && <AssetPreview record={record} />}
            <dl>
              <Fact name={asset ? "Production" : "Work status"}>{label(record.state)}</Fact>
              <Fact name="Owner">{p.owner}</Fact>
              <Fact name="Channel">{p.channel}</Fact>
              <Fact name="Version">{version.number}</Fact>
              {asset ? (
                <>
                  <Fact name="Approval">
                    <Status value={assetApproval(record)} />
                  </Fact>
                  <Fact name="Placements">
                    {placements(records, record.id).length} linked placements
                  </Fact>
                </>
              ) : (
                <>
                  <Fact name="Observed delivery">
                    <Status value={observedState(record)} />
                  </Fact>
                  <Fact name="Requested action">{requestedState(record)}</Fact>
                </>
              )}
              <Fact name="Deadline / condition">{p.dueDate || "Not set"}</Fact>
              <Fact name="Origin">
                {origin ? (
                  <Link
                    href={`${base.replace("/delivery", "/strategy")}?tab=roadmap&cycle=${origin.cycle.id}&selected=priority:${origin.priority.id}`}
                  >
                    {origin.priority.title}
                  </Link>
                ) : (
                  "Manual draft · no roadmap commitment"
                )}
              </Fact>
            </dl>
            {page === "live" ? (
              <>
                <DetailSection title="Delivery health">
                  <Fact name="Tracking">
                    <Status value={health.label} />
                  </Fact>
                  <Fact name="Last recorded check">
                    {health.check?.checkedAt || "Not recorded"}
                  </Fact>
                  <Fact name="Provider sync">Integration unavailable</Fact>
                  <p>
                    Checks are operator reported. An expired check does not establish current
                    health.
                  </p>
                </DetailSection>
                <DetailSection title="Budget">
                  <Fact name="Approved version budget">
                    {hasApproval(record, "budget")
                      ? money(p.budget.lifetimeMinor, p.scope.currency)
                      : "Not authorised"}
                  </Fact>
                  <Fact name="Observed spend">
                    {record.results.at(-1)?.actualSpendMinor !== undefined
                      ? money(record.results.at(-1)!.actualSpendMinor, p.scope.currency)
                      : "Not measured"}
                  </Fact>
                  <Fact name="Next evaluation">
                    {m?.evaluation || p.measurementWindow || "Not set"}
                  </Fact>
                </DetailSection>
              </>
            ) : (
              <>
                <DetailSection title={experiment ? "Hypothesis" : "Brief"}>
                  {experiment ? (
                    <>
                      <p>{p.hypothesis || "Not set"}</p>
                      <Fact name="Question">{m?.question}</Fact>
                      <Fact name="What changes">{m?.change}</Fact>
                      <Fact name="Design">{m?.design || p.methodology}</Fact>
                      <Fact name="Comparison">{p.baseline}</Fact>
                      <Fact name="Assignment / unit">
                        {[p.assignment, m?.unit].filter(Boolean).join(" · ")}
                      </Fact>
                      <p className="dl-note">
                        {m?.design !== "Randomised"
                          ? "This comparison does not establish causality on its own."
                          : "A randomised design still needs validated assignment, sufficient data, and an appropriate analysis."}
                      </p>
                    </>
                  ) : (
                    <>
                      <Fact name="Audience">{p.audience}</Fact>
                      <Fact name="Offer">{p.offer}</Fact>
                      <Fact name="Message">{p.positioning || p.assets[0]?.copy}</Fact>
                      <Fact name="Deliverables">{m?.deliverables}</Fact>
                      <Fact name="Acceptance criteria">{m?.acceptance}</Fact>
                      <Fact name="Constraints">{m?.constraints}</Fact>
                    </>
                  )}
                </DetailSection>
                <DetailSection title="Preparation">
                  <Fact name="Success measure">{p.primaryMetric}</Fact>
                  <Fact name="Dependencies">{p.prerequisites}</Fact>
                  <Fact name="Next action">
                    {m?.nextAction || "Prepare and review the current version"}
                  </Fact>
                </DetailSection>
                {record.workType === "campaign" && (
                  <DetailSection title="Campaign configuration">
                    <Fact name="Account">{p.account || "Not connected"}</Fact>
                    <Fact name="Audience / exclusions">
                      {[p.audience, m?.exclusions].filter(Boolean).join(" · ")}
                    </Fact>
                    <Fact name="Platform settings">{m?.platformConfiguration}</Fact>
                    <Fact name="Schedule">
                      {[p.scheduleStart, p.scheduleEnd].filter(Boolean).join(" to ") ||
                        "Not scheduled"}
                    </Fact>
                    <Fact name="Proposed budget">
                      {money(p.budget.lifetimeMinor, p.scope.currency)}
                    </Fact>
                    <Fact name="Spend">
                      {money(record.results.at(-1)?.actualSpendMinor ?? null, p.scope.currency)}
                    </Fact>
                    <Fact name="Tracking / attribution">
                      {[p.tracking, m?.attribution].filter(Boolean).join(" · ")}
                    </Fact>
                    <Fact name="Destination">
                      {safeUrl(p.destination) ? (
                        <a href={safeUrl(p.destination)!} target="_blank" rel="noreferrer">
                          Open destination
                        </a>
                      ) : (
                        p.destination || "Not set"
                      )}
                    </Fact>
                  </DetailSection>
                )}
              </>
            )}
          </>
        )}
        {tab === "Variants" && (
          <DetailSection title="Comparison groups">
            {m?.variants.length ? (
              m.variants.map((v) => (
                <article className="dl-version" key={v.id}>
                  <strong>{v.name}</strong>
                  <p>{v.change}</p>
                  <small>
                    {m.design === "Randomised"
                      ? `${v.allocation}% planned assignment`
                      : "Comparison group; no random assignment claimed"}
                  </small>
                  {v.bindings.map((b) => (
                    <Link key={`${b.recordId}:${b.version}`} href={related(b.recordId, "creative")}>
                      Asset version {b.version}
                    </Link>
                  ))}
                </article>
              ))
            ) : (
              <p>No variants configured. Edit the design to add them.</p>
            )}
          </DetailSection>
        )}
        {tab === "Measurement" && (
          <>
            <DetailSection title="Measurement plan">
              <Fact name="Primary metric">{p.primaryMetric}</Fact>
              <Fact name="Definition">{m?.metricDefinition}</Fact>
              <Fact name="Secondary metrics">{p.secondaryMetrics}</Fact>
              <Fact name="Eligibility">{m?.eligibility}</Fact>
              <Fact name="Exclusions">{m?.exclusions}</Fact>
              <Fact name="Sample planning">
                {p.sampleRequirements || "No sample method recorded"}
              </Fact>
              <Fact name="Evaluation method">{m?.evaluation}</Fact>
              <Fact name="Window">{p.measurementWindow}</Fact>
              <Fact name="Stopping rule">{p.stopConditions}</Fact>
              <Fact name="Guardrails">{p.guardrails}</Fact>
              <Fact name="Contamination risks">{p.contaminationRisks}</Fact>
            </DetailSection>
            {record.state === "running" && (
              <p className="dl-note">
                Any current performance is provisional. No winner has been declared.
              </p>
            )}
          </>
        )}
        {tab === "Readiness" && (
          <>
            <DetailSection title="Launch readiness">
              {reasons.length ? (
                <ul className="dl-checklist">
                  {reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              ) : (
                <p>Recorded checks and approvals are complete for this exact version.</p>
              )}
            </DetailSection>
            <DetailSection title="Version approvals">
              {[
                ...planReviews(record),
                "execution" as const,
                ...((p.budget.lifetimeMinor ?? 0) > 0 ? ["budget" as const] : []),
              ].map((type) => {
                const review = [...record.reviews]
                  .reverse()
                  .find((r) => r.type === type && r.version === version.number);
                return (
                  <div className="dl-review-line" key={type}>
                    <div>
                      <strong>{label(type)}</strong>
                      <small>{review ? label(review.decision) : "Not requested"}</small>
                    </div>
                    {review?.decision === "pending" ? (
                      <Button
                        disabled={readOnly || !reviewer}
                        onClick={() => action(`review:${type}`)}
                      >
                        Review
                      </Button>
                    ) : review?.decision !== "approved" ? (
                      <Button
                        disabled={readOnly || !editable}
                        onClick={() => action(`request:${type}`)}
                      >
                        Request review
                      </Button>
                    ) : (
                      <Badge tone="green">Approved v{version.number}</Badge>
                    )}
                  </div>
                );
              })}
            </DetailSection>
          </>
        )}
        {tab === "Versions" && (
          <>
            {record.versions
              .slice()
              .reverse()
              .map((v) => (
                <DetailSection
                  key={v.id}
                  title={`Version ${v.number} · ${assetApproval(record, v.number)}`}
                >
                  <p>
                    {new Date(v.createdAt).toLocaleString()} · {v.author}
                  </p>
                  <AssetPreview record={record} version={v.number} />
                  <p>Changed: {v.changedFields.join(", ")}</p>
                  {record.reviews
                    .filter((r) => r.version === v.number && r.type === "creative")
                    .map((r) => (
                      <p key={r.id}>
                        {label(r.decision)}: {r.notes || "Awaiting review"}
                      </p>
                    ))}
                </DetailSection>
              ))}
          </>
        )}
        {tab === "Placements" && (
          <DetailSection title="Pinned asset versions">
            {placements(records, record.id).length ? (
              placements(records, record.id).map(({ record: r, binding, observed }) => (
                <div className="dl-version" key={`${r.id}:${binding.version}`}>
                  <Link
                    href={related(r.id, r.workType === "experiment" ? "experiments" : "campaigns")}
                  >
                    {currentVersion(r).plan.title}
                  </Link>
                  <p>
                    Version {binding.version} · {observed}
                  </p>
                </div>
              ))
            ) : (
              <p>
                This asset has no placements. Attach an approved version through a campaign or
                experiment configuration.
              </p>
            )}
          </DetailSection>
        )}
        {tab === "Health" && (
          <>
            <DetailSection title="Active incidents">
              {d.incidents
                .filter((i) => i.recordId === record.id && i.state !== "Resolved")
                .map((i) => (
                  <article className="dl-version" key={i.id}>
                    <strong>{i.title}</strong>
                    <p>
                      <Status value={i.state} /> · {i.owner}
                    </p>
                    <div className="dl-actions">
                      <Button disabled={readOnly} onClick={() => action("acknowledge", i.id)}>
                        Acknowledge / assign
                      </Button>
                      <Button disabled={readOnly} onClick={() => action("resolve", i.id)}>
                        Record resolution
                      </Button>
                    </div>
                  </article>
                ))}
              <Button disabled={readOnly} onClick={() => action("incident")}>
                Report incident
              </Button>
            </DetailSection>
            <DetailSection title="Tracking checks">
              <p>
                <Status value={health.label} /> · {health.check?.checkedAt || "No check recorded"}
              </p>
              <Button disabled={readOnly} onClick={() => action("health")}>
                Record tracking check
              </Button>
              {d.healthChecks
                .filter((c) => c.recordId === record.id)
                .slice()
                .reverse()
                .map((c) => (
                  <p key={c.id}>
                    {c.checkedAt} · {c.status}
                    <br />
                    {c.evidence}
                    <br />
                    Expires {c.expiresAt}
                  </p>
                ))}
            </DetailSection>
          </>
        )}
        {tab === "Linked" && (
          <>
            <DetailSection title="Execution links">
              {m?.parentWorkId && (
                <Link href={related(m.parentWorkId, "work")}>Originating work item</Link>
              )}
              {p.campaignId && (
                <Link href={related(p.campaignId, "campaigns")}>Linked campaign</Link>
              )}
              {m?.experimentId && (
                <Link href={related(m.experimentId, "experiments")}>Linked experiment</Link>
              )}
              {m?.bindings.map((b) => (
                <Link
                  key={`${b.recordId}:${b.version}:${b.assetId}`}
                  href={related(b.recordId, "creative")}
                >
                  {records
                    .find((r) => r.id === b.recordId)
                    ?.versions.find((v) => v.number === b.version)
                    ?.plan.assets.find((a) => a.id === b.assetId)?.name || "Asset"}{" "}
                  · v{b.version}
                </Link>
              ))}
              {records
                .filter(
                  (r) =>
                    currentVersion(r).plan.marketing?.parentWorkId === record.id ||
                    currentVersion(r).plan.campaignId === record.id ||
                    currentVersion(r).plan.marketing?.experimentId === record.id,
                )
                .map((r) => (
                  <Link
                    key={r.id}
                    href={related(
                      r.id,
                      r.workType === "experiment"
                        ? "experiments"
                        : r.workType === "campaign"
                          ? "campaigns"
                          : "work",
                    )}
                  >
                    {currentVersion(r).plan.title}
                  </Link>
                ))}
            </DetailSection>
            <DetailSection title="Evidence">
              <LinkedEvidence ids={p.evidence.map((e) => e.id)} refs={refs} />
            </DetailSection>
          </>
        )}
        {tab === "History" && (
          <DetailSection title="Activity history">
            <ol className="dl-history">
              {record.events
                .slice()
                .reverse()
                .map((e) => (
                  <li key={e.id}>
                    <strong>{label(e.action)}</strong>
                    <p>{e.detail}</p>
                    <small>
                      {e.at} · {e.actor} · v{e.version}
                    </small>
                  </li>
                ))}
            </ol>
            {d.incidents
              .filter((i) => i.recordId === record.id && i.state === "Resolved")
              .map((i) => (
                <p key={i.id}>
                  Resolved {i.resolvedAt}: {i.title}. {i.resolution}
                </p>
              ))}
          </DetailSection>
        )}
      </div>
      <footer className="dl-detail-actions">
        {editable && (
          <Button primary disabled={readOnly} onClick={() => action("edit")}>
            {asset ? "Edit asset / new version" : "Edit brief & configuration"}
          </Button>
        )}
        {asset ? (
          <>
            <Button disabled={readOnly} onClick={() => action("variation")}>
              Create variation
            </Button>
            {assetApproval(record) === "Needs review" ? (
              <Button disabled={readOnly || !reviewer} onClick={() => action("review:creative")}>
                Review version
              </Button>
            ) : (
              assetApproval(record) !== "Approved" && (
                <Button disabled={readOnly} onClick={() => action("request:creative")}>
                  Request asset review
                </Button>
              )
            )}
          </>
        ) : (
          <>
            {record.attempts.length === 0 && (
              <Button disabled={readOnly || !reviewer} onClick={() => action("launch")}>
                Review launch
              </Button>
            )}
            {record.state === "running" && (
              <>
                <Button disabled={readOnly || !reviewer} onClick={() => action("stop")}>
                  Request stop
                </Button>
                <Button disabled={readOnly} onClick={() => action("finish")}>
                  Finish execution
                </Button>
              </>
            )}
            {record.attempts.at(-1)?.simulation &&
              (["pending_dispatch", "provider_acknowledged", "unknown"].includes(
                record.attempts.at(-1)!.confirmation,
              ) ||
                ["pending_dispatch", "provider_acknowledged", "unknown"].includes(
                  record.attempts.at(-1)!.stop,
                )) && (
                <Button disabled={readOnly} onClick={() => action("confirm_test")}>
                  Test integration receipt
                </Button>
              )}
            {["awaiting_outcomes", "stopped", "failed", "ready_for_result_review"].includes(
              record.state,
            ) && (
              <Button disabled={readOnly} onClick={() => action("result")}>
                Record outcome
              </Button>
            )}
            {record.results.length > 0 && (
              <Link className="in-button" href={related(record.results.at(-1)!.id, "review")}>
                Open in Review
              </Link>
            )}
            {page !== "live" && record.attempts.length > 0 && (
              <Link className="in-button" href={related(record.id, "live")}>
                Inspect delivery
              </Link>
            )}
            {page === "work" && !["campaign", "experiment"].includes(record.workType) && (
              <>
                <Button disabled={readOnly} onClick={() => action("campaign")}>
                  Prepare campaign
                </Button>
                <Button disabled={readOnly} onClick={() => action("experiment")}>
                  Prepare experiment
                </Button>
              </>
            )}
          </>
        )}
        {safeUrl(m?.providerUrl ?? "") && (
          <a className="in-button" href={safeUrl(m!.providerUrl)!} target="_blank" rel="noreferrer">
            Open provider
          </a>
        )}
      </footer>
    </>
  );
}
export function OutcomeDetails({
  row,
  state,
  refs,
  action,
  readOnly,
}: {
  row: ReturnType<typeof outcomeRows>[number];
  state: DeliveryState;
  refs: Reference[];
  action: Action;
  readOnly: boolean;
}) {
  const { result, measurement, assessment } = row;
  const plan = row.plan;
  const m = measurement?.value;
  return (
    <>
      <div className="dl-detail-body">
        <div className="dl-statuses">
          <Status value={row.reviewState} />
          <Status value={row.validity} />
          <Badge>{assessment?.interpretation ?? "Unassessed"}</Badge>
        </div>
        <DetailSection title={m?.metric ?? plan.primaryMetric}>
          {m ? (
            <>
              <div className="dl-observation">
                <strong>
                  {measurementValue(m.baseline, m.unit)} <span>→</span>{" "}
                  {measurementValue(m.observed, m.unit)}
                </strong>
                <span>{difference(m)}</span>
              </div>
              {m.unit === "percent" && m.baseline !== null && m.observed !== null && (
                <figure
                  className="dl-comparison"
                  aria-label={`${m.metric}: baseline ${m.baseline} percent; observed ${m.observed} percent`}
                >
                  <div className="dl-chart-scale">
                    <span>0%</span>
                    <span>50%</span>
                    <span>100%</span>
                  </div>
                  {[
                    ["Baseline", m.baseline, m.baselineSample],
                    ["Observed", m.observed, m.observedSample],
                  ].map(([name, value, sample]) => (
                    <div className="dl-comparison-row" key={String(name)}>
                      <span>{name}</span>
                      <div>
                        <i style={{ width: `${value}%` }} />
                      </div>
                      <strong>{value}%</strong>
                      <small>
                        {sample === null
                          ? "Sample not set"
                          : `n = ${Number(sample).toLocaleString()}`}
                      </small>
                    </div>
                  ))}
                  <figcaption>
                    Descriptive comparison · {plan.marketing?.design ?? plan.methodology}
                  </figcaption>
                </figure>
              )}
              <p className="dl-note">
                {plan.marketing?.design !== "Randomised"
                  ? "Observed difference; a causal effect has not been established."
                  : "Design alone does not establish statistical significance. Review the analysis and limitations."}
              </p>
            </>
          ) : (
            <p>{result.primaryOutcome}</p>
          )}
        </DetailSection>
        <DetailSection title="Measurement provenance">
          <dl>
            <Fact name="Definition / denominator">
              {m ? [m.definition, m.denominator].join(" · ") : "Not recorded"}
            </Fact>
            <Fact name="Population">{m?.population || result.sample}</Fact>
            <Fact name="Observation window">{m?.window || result.period}</Fact>
            <Fact name="Source">{m?.source || result.evidence}</Fact>
            <Fact name="Extraction time">{m?.extractedAt || "Not recorded"}</Fact>
            <Fact name="Recorded">
              {result.recordedAt} · {result.recordedBy}
            </Fact>
            <Fact name="Data origin">{label(result.source)}</Fact>
            <Fact name="Attribution">{m?.attribution || result.attributionLimitations}</Fact>
            <Fact name="Uncertainty">{m?.uncertainty || "Not estimated"}</Fact>
          </dl>
          {safeUrl(m?.source ?? result.evidence) && (
            <a href={safeUrl(m?.source ?? result.evidence)!} target="_blank" rel="noreferrer">
              Open raw-data source
            </a>
          )}
        </DetailSection>
        {m && (
          <DetailSection title="Cost calculation">
            <Fact name="Observed spend">{money(m.spendMinor, m.currency)}</Fact>
            <Fact name="Outcome definition">{m.costDefinition || "Not set"}</Fact>
            <Fact name="Outcome count">{m.outcomeCount ?? "Not measured"}</Fact>
            <Fact name="Cost per defined outcome">
              {costPerOutcome(m.spendMinor, m.outcomeCount) === null || !m.costDefinition
                ? "Not calculated"
                : new Intl.NumberFormat("en", { style: "currency", currency: m.currency }).format(
                    costPerOutcome(m.spendMinor, m.outcomeCount)!,
                  )}
            </Fact>
            <p>
              Costs use this observation’s attribution boundary. Provider totals are not added to
              business outcomes.
            </p>
          </DetailSection>
        )}
        <DetailSection title="Question, guardrails and limitations">
          <Fact name="Original hypothesis">{plan.hypothesis || plan.objective}</Fact>
          <Fact name="Measurement design">{plan.marketing?.design || plan.methodology}</Fact>
          <Fact name="Secondary outcomes">{m?.secondary || result.secondaryOutcomes}</Fact>
          <Fact name="Guardrails">{m?.guardrails || "Not assessed"}</Fact>
          <Fact name="Limitations">{m?.limitations || result.attributionLimitations}</Fact>
          <Fact name="Deviations">{result.deviations}</Fact>
        </DetailSection>
        <DetailSection title="Review history">
          {state.assessments
            .filter((a) => a.resultId === result.id)
            .slice()
            .reverse()
            .map((a) => (
              <article className="dl-version" key={a.id}>
                <strong>
                  {a.reviewState} · {a.validity} · {a.interpretation}
                </strong>
                <p>{a.notes}</p>
                <small>
                  {a.at} · {a.actor}
                </small>
              </article>
            ))}
          {!assessment && <p>No interpretation reviewed yet.</p>}
        </DetailSection>
        <DetailSection title="Snapshot history">
          {state.measurements
            .filter((v) => v.resultId === result.id)
            .slice()
            .reverse()
            .map((v) => (
              <p key={v.id}>
                {v.at} · {v.corrects ? "Correction" : "Initial observation"}:{" "}
                {measurementValue(v.value.observed, v.value.unit)} · {v.value.source}
              </p>
            ))}
        </DetailSection>
        <DetailSection title="Original evidence">
          <LinkedEvidence ids={plan.evidence.map((e) => e.id)} refs={refs} />
        </DetailSection>
      </div>
      <footer className="dl-detail-actions">
        <Button primary disabled={readOnly} onClick={() => action("assess")}>
          Review outcome
        </Button>
        <Button disabled={readOnly} onClick={() => action("measure")}>
          {measurement ? "Correct measurement" : "Add measurement"}
        </Button>
        <Button disabled={readOnly} onClick={() => action("learning")}>
          Create learning
        </Button>
        <Button disabled={readOnly} onClick={() => action("proposal")}>
          Propose consequence
        </Button>
      </footer>
    </>
  );
}
export function InsightDetails({
  insight,
  refs,
  state,
  action,
  readOnly,
  base,
}: {
  insight: Insight;
  refs: Reference[];
  state: DeliveryState;
  action: Action;
  readOnly: boolean;
  base: string;
}) {
  return (
    <>
      <div className="dl-detail-body">
        <div className="dl-statuses">
          <Status value={insight.lifecycle} />
          <Status value={insight.assessment} />
        </div>
        <DetailSection title="Scope">
          <p>{insight.scope}</p>
          <small>{insight.topic}</small>
        </DetailSection>
        <DetailSection title="Evidence assessment">
          <p>{insight.rationale}</p>
          <p className="dl-muted">Linked sources are evidence, not a confidence score.</p>
        </DetailSection>
        <DetailSection title="Supporting evidence">
          <LinkedEvidence ids={insight.supportingIds} refs={refs} />
        </DetailSection>
        <DetailSection title="Contradictory evidence">
          <LinkedEvidence ids={insight.opposingIds} refs={refs} />
        </DetailSection>
        <DetailSection title="Uncertainty and limits">
          <p>{insight.limitations}</p>
        </DetailSection>
        <DetailSection title="Related context">
          <LinkedEvidence ids={insight.relatedIds} refs={refs} />
        </DetailSection>
        <DetailSection title="Decisions using this learning">
          {state.proposals
            .filter((p) => p.sourceIds.includes(insight.id))
            .map((p) => (
              <Link key={p.id} href={`${base}?tab=decisions&selected=${encodeURIComponent(p.id)}`}>
                {p.title} · {p.decision} · {p.application}
              </Link>
            ))}
          {!state.proposals.some((p) => p.sourceIds.includes(insight.id)) && (
            <p>No decisions yet.</p>
          )}
        </DetailSection>
        <DetailSection title="Provenance">
          <p>
            Version {insight.version} · {insight.at} · {insight.actor}
          </p>
          {insight.supersedes && <LinkedEvidence ids={[insight.supersedes]} refs={refs} />}
          <details>
            <summary>{insight.history.length} previous revisions</summary>
            {insight.history
              .slice()
              .reverse()
              .map((h, i) => (
                <p key={i}>
                  {h.at} · {h.snapshot.claim} · {h.snapshot.scope}
                </p>
              ))}
          </details>
        </DetailSection>
      </div>
      <footer className="dl-detail-actions">
        <Button primary disabled={readOnly} onClick={() => action("edit_learning")}>
          Edit / add evidence
        </Button>
        <Button disabled={readOnly} onClick={() => action("proposal")}>
          Propose consequence
        </Button>
        <Button disabled={readOnly} onClick={() => action("merge")}>
          Merge duplicate
        </Button>
      </footer>
    </>
  );
}
export function DecisionDetails({
  proposal,
  refs,
  cycle,
  state,
  action,
  readOnly,
  reviewer,
  base,
}: {
  proposal: Consequence;
  refs: Reference[];
  cycle: Cycle;
  state: Strategy;
  action: Action;
  readOnly: boolean;
  reviewer: boolean;
  base: string;
}) {
  let fields = "Target unavailable";
  try {
    fields = targetSnapshot(proposal, cycle, state, refs).fields;
  } catch {
    /* Keep a stale proposal readable. */
  }
  const changed = proposal.reviewRequired || sourceChanged(proposal, refs);
  const destination =
    proposal.kind === "Knowledge revision" || proposal.kind === "Assumption assessment"
      ? `${base.replace("/delivery", base.startsWith("/preview") ? "/intelligence" : "/memory")}?section=${proposal.kind === "Knowledge revision" ? "knowledge" : "assumptions"}&selected=${encodeURIComponent(proposal.appliedTarget)}`
      : proposal.kind === "Research question"
        ? `${base.replace("/delivery", "/research")}?tab=research&cycle=${cycle.id}&selected=${encodeURIComponent(proposal.appliedTarget.replace(/^research:/, ""))}`
        : `${base.replace("/delivery", "/strategy")}?tab=${proposal.kind === "Priority candidate" ? "priorities" : proposal.kind === "Strategic revision" ? "direction" : proposal.kind === "Close initiative" ? "roadmap" : "bottlenecks"}&cycle=${cycle.id}&selected=${encodeURIComponent(proposal.kind === "Priority candidate" ? `priority:${proposal.appliedTarget}` : proposal.appliedTarget)}`;
  return (
    <>
      <div className="dl-detail-body">
        <div className="dl-statuses">
          <Status value={proposal.decision} />
          <Status value={proposal.application} />
          {changed && <Badge tone="amber">Evidence changed · review required</Badge>}
        </div>
        <DetailSection title="Source evidence">
          <LinkedEvidence ids={proposal.sourceIds} refs={refs} />
        </DetailSection>
        <DetailSection title="Exact change">
          <Fact name="Consequence">{proposal.kind}</Fact>
          <Fact name="Target">{proposal.targetId || "New linked record"}</Fact>
          <Fact name="Fields">{fields}</Fact>
          <div className="dl-before-after">
            <div>
              <small>Current / captured state</small>
              <p>{proposal.before}</p>
            </div>
            <div>
              <small>Proposed state</small>
              <p>{proposal.proposed}</p>
            </div>
          </div>
        </DetailSection>
        <DetailSection title="Rationale">
          <p>{proposal.reason}</p>
        </DetailSection>
        <DetailSection title="Remaining uncertainty">
          <p>{proposal.uncertainty}</p>
        </DetailSection>
        <DetailSection title="Review and authority">
          <Fact name="Owner">{proposal.owner}</Fact>
          <Fact name="Required permission">Workspace owner or admin</Fact>
          <Fact name="Approval rationale">{proposal.decisionReason || "Not reviewed"}</Fact>
          <Fact name="Reconsideration">{proposal.reconsider || "Not deferred"}</Fact>
          <p>
            Planning candidates and draft Direction changes keep their downstream review
            requirements.
          </p>
        </DetailSection>
        <DetailSection title="Application history">
          <p>{proposal.applicationNote || "No change applied."}</p>
          {proposal.appliedAt && (
            <p>
              {proposal.appliedAt} · {proposal.appliedTarget}
            </p>
          )}
          {cycle.events
            .filter((e) => e.target === proposal.id)
            .slice()
            .reverse()
            .map((e) => (
              <p key={e.id}>
                {e.at} · {e.actor}
                <br />
                {e.detail}
              </p>
            ))}
          {proposal.application === "Applied" && (
            <Link href={destination}>Open affected record</Link>
          )}
        </DetailSection>
      </div>
      <footer className="dl-detail-actions">
        {proposal.application !== "Applied" && (
          <>
            <Button
              primary
              disabled={readOnly || !reviewer || changed}
              onClick={() => action(proposal.decision === "Approved" ? "apply" : "approve")}
            >
              {proposal.decision === "Approved" ? "Apply approved change" : "Approve proposal"}
            </Button>
            <Button disabled={readOnly} onClick={() => action("modify")}>
              Modify
            </Button>
            <Button disabled={readOnly || !reviewer} onClick={() => action("defer")}>
              Defer
            </Button>
            <Button disabled={readOnly || !reviewer} onClick={() => action("reject")}>
              Reject
            </Button>
            <Button disabled={readOnly || !reviewer} onClick={() => action("no_change")}>
              No change needed
            </Button>
          </>
        )}
      </footer>
    </>
  );
}
