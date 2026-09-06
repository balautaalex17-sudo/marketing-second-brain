"use client";

import { Fragment, useRef, useState, type ReactNode } from "react";
import { PageHeader } from "./primitives";
import { OperatorIcon } from "./operator-icon";
import { ChannelIcon } from "./channel-mark";
import { GoalFingerprint } from "./goal-fingerprint";
import { OverviewMonitoring } from "./overview-monitoring";
import { useDemoPreferences } from "@/lib/operator/demo-preferences";
import { csv, downloadText } from "@/lib/operator/browser-export";
import {
  campaigns,
  channelSpending,
  funnelStages,
  marketingMetrics,
  performanceBars,
  trafficPaths,
  type Channel,
} from "@/lib/operator/marketing-demo";

function InsightIcon() {
  return (
    <svg
      className="op-icon"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 19H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v7M7 8h10M7 12h6M7 16h3" />
      <path
        d="m18 14 1.4 3.6L23 19l-3.6 1.4L18 24l-1.4-3.6L13 19l3.6-1.4Z"
        transform="translate(0 -1) scale(1 .95)"
      />
    </svg>
  );
}

function ExpandIcon() {
  return (
    <svg
      className="op-icon"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 18 18 6M6 6h12v12" />
    </svg>
  );
}

function Panel({
  title,
  name,
  onInsight,
  children,
  className = "",
}: {
  title: string;
  name: string;
  onInsight?: () => void;
  children: ReactNode;
  className?: string;
}) {
  const panel = useRef<HTMLElement>(null);
  const enlarged = useRef<HTMLDialogElement>(null);
  const [expandedHeight, setExpandedHeight] = useState<number | null>(null);
  const expanded = expandedHeight !== null;
  return (
    <section
      ref={panel}
      className={`mk-panel ${className}`}
      style={expanded ? { height: expandedHeight } : undefined}
      aria-labelledby={`mk-${name}-heading`}
    >
      <div className="mk-panel-heading">
        <h2 id={`mk-${name}-heading`}>{title}</h2>
        <div className="mk-panel-actions">
          {onInsight ? (
            <button className="mk-icon-button" aria-label={`${title} insights`} onClick={onInsight}>
              <InsightIcon />
            </button>
          ) : null}
          <button
            className="mk-icon-button"
            aria-label={`${expanded ? "Restore" : "Expand"} ${title}`}
            aria-haspopup="dialog"
            onClick={() => {
              setExpandedHeight(panel.current!.getBoundingClientRect().height);
              enlarged.current?.showModal();
            }}
          >
            <ExpandIcon />
          </button>
        </div>
      </div>
      <dialog
        ref={enlarged}
        className="mk-stat-dialog"
        role={expanded ? "dialog" : "presentation"}
        aria-label={expanded ? title : undefined}
        onClose={() => setExpandedHeight(null)}
        onKeyDown={(event) => {
          if (
            event.key !== "Tab" ||
            !expanded ||
            (event.target as HTMLElement).closest("dialog") !== event.currentTarget
          )
            return;
          const controls = Array.from(
            event.currentTarget.querySelectorAll<HTMLElement>(
              'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])',
            ),
          ).filter(
            (element) =>
              !element.matches(":disabled") &&
              element.getClientRects().length > 0 &&
              element.closest("dialog") === event.currentTarget,
          );
          const first = controls[0],
            last = controls.at(-1);
          if (event.shiftKey && event.target === first) {
            event.preventDefault();
            last?.focus();
          } else if (!event.shiftKey && event.target === last) {
            event.preventDefault();
            first?.focus();
          }
        }}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const rect = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          ) {
            event.currentTarget.close();
          }
        }}
      >
        {expanded ? (
          <div className="mk-panel-heading mk-stat-heading">
            <h2>{title}</h2>
            <button
              type="button"
              className="op-text-link"
              aria-label={`Close ${title}`}
              onClick={() => enlarged.current?.close()}
              autoFocus
            >
              Close
            </button>
          </div>
        ) : null}
        {children}
      </dialog>
    </section>
  );
}

function FunnelChart() {
  return (
    <figure className="mk-funnel" aria-label="Funnel conversion breakdown">
      {funnelStages.map((stage, index) => (
        <div className="mk-funnel-column" key={stage.label}>
          <span className="mk-funnel-label">{stage.label}</span>
          <div className="mk-funnel-track">
            <div
              className={`mk-funnel-bar ${index === 0 ? "mk-funnel-first" : ""}`}
              style={{ width: `${stage.height}%` }}
            />
            {"drop" in stage ? (
              <span className="mk-funnel-drop">
                <span aria-hidden="true">▼</span> {stage.drop}
              </span>
            ) : null}
          </div>
          <span className="mk-funnel-value">{stage.value}</span>
        </div>
      ))}
    </figure>
  );
}

function roundedTrafficPath(path: string) {
  const points: number[][] = [];
  let x = 0,
    y = 0;
  for (const command of path.matchAll(/([MHV])([\d.]+)(?: ([\d.]+))?/g)) {
    if (command[1] === "M") {
      x = Number(command[2]);
      y = Number(command[3]);
    }
    if (command[1] === "H") x = Number(command[2]);
    if (command[1] === "V") y = Number(command[2]);
    if (!points.length || points.at(-1)![0] !== x || points.at(-1)![1] !== y) points.push([x, y]);
  }
  let result = `M${points[0].join(" ")}`;
  for (let index = 1; index < points.length - 1; index++) {
    const previous = points[index - 1],
      point = points[index],
      next = points[index + 1];
    const before = Math.hypot(point[0] - previous[0], point[1] - previous[1]);
    const after = Math.hypot(next[0] - point[0], next[1] - point[1]);
    const radius = Math.min(6, before / 2, after / 2);
    result += `L${point[0] + ((previous[0] - point[0]) * radius) / before} ${point[1] + ((previous[1] - point[1]) * radius) / before}Q${point.join(" ")} ${point[0] + ((next[0] - point[0]) * radius) / after} ${point[1] + ((next[1] - point[1]) * radius) / after}`;
  }
  return result + `L${points.at(-1)!.join(" ")}`;
}

function TrafficChart() {
  const [visible, setVisible] = useState({ paid: true, organic: true });
  return (
    <div className="mk-traffic">
      <div className="mk-traffic-legend">
        {(["paid", "organic"] as const).map((series) => (
          <label key={series} className={`mk-series-${series}`}>
            <input
              type="checkbox"
              checked={visible[series]}
              onChange={(event) => setVisible({ ...visible, [series]: event.target.checked })}
            />
            {series === "paid" ? "Paid" : "Organic"}
          </label>
        ))}
      </div>
      <svg
        viewBox="0 0 320 244"
        preserveAspectRatio="none"
        role="img"
        aria-label={`Traffic trend from 1 to 31 December. ${visible.paid ? "Paid visible." : "Paid hidden."} ${visible.organic ? "Organic visible." : "Organic hidden."} Illustrative series reproduced from the reference.`}
      >
        <defs>
          <linearGradient id="mk-paid-fill" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="var(--op-blue)" stopOpacity=".14" />
            <stop offset="1" stopColor="var(--op-blue)" stopOpacity=".02" />
          </linearGradient>
          <linearGradient id="mk-organic-fill" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="var(--op-purple)" stopOpacity=".12" />
            <stop offset="1" stopColor="var(--op-purple)" stopOpacity=".02" />
          </linearGradient>
        </defs>
        {[60, 120, 180, 243].map((y) => (
          <line
            key={y}
            x1="0"
            y1={y}
            x2="320"
            y2={y}
            stroke="var(--op-divider)"
            strokeDasharray={y === 243 ? undefined : "2 5"}
          />
        ))}
        {(["paid", "organic"] as const).map((series) =>
          visible[series] ? (
            <g key={series}>
              <path
                d={`${roundedTrafficPath(trafficPaths[series])}V244H0Z`}
                fill={`url(#mk-${series}-fill)`}
                opacity=".45"
              />
              <path
                d={roundedTrafficPath(trafficPaths[series])}
                fill="none"
                stroke={`var(--op-${series === "paid" ? "blue" : "purple"})`}
                strokeWidth="2.2"
                vectorEffect="non-scaling-stroke"
              />
            </g>
          ) : null,
        )}
      </svg>
      <div className="mk-chart-dates">
        <span>1 Dec</span>
        <span>15 Dec</span>
        <span>31 Dec</span>
      </div>
    </div>
  );
}

function SpendChart() {
  return (
    <div
      className="mk-spend"
      role="img"
      aria-label="Spend by Channel: Meta, Google Ads, TikTok, LinkedIn and Email. TikTok is highlighted at +24.3%. Bar lengths are approximated from the reference; exact spend values are not supplied."
    >
      {channelSpending.map((item) => (
        <div className="mk-spend-row" data-channel={item.channel} key={item.channel}>
          <span className="mk-spend-logo" title={item.channel}>
            <ChannelIcon channel={item.channel} />
          </span>
          <div className="mk-spend-detail">
            <div className="mk-spend-label">
              <span>{item.channel}</span>
              {item.highlight ? <span className="mk-spend-lift">{item.highlight}</span> : null}
            </div>
            <div className="mk-spend-track">
              <span
                className={`mk-spend-bar ${item.highlight ? "mk-spend-highlight" : ""}`}
                style={{ width: `${item.width}%` }}
              />
            </div>
          </div>
        </div>
      ))}
      <p className="mk-spend-note">Relative spend · sample distribution</p>
    </div>
  );
}

function Performance({ negative }: { negative: boolean }) {
  return (
    <svg
      className={`mk-performance ${negative ? "mk-performance-negative" : ""}`}
      viewBox="0 0 100 28"
      width="82"
      height="28"
      role="img"
      aria-label="Illustrative performance bars"
    >
      {performanceBars.map((height, index) => (
        <line
          key={index}
          x1={index * 3}
          x2={index * 3}
          y1={27 - (negative ? height * (1 - index / 45) : height)}
          y2="27"
          stroke="currentColor"
          strokeWidth="1"
        />
      ))}
    </svg>
  );
}

type SortKey = "name" | "channel" | "spend" | "conversions" | "cac" | "roas" | "tone";
const columns: { label: string; key: SortKey }[] = [
  { label: "Campaign", key: "name" },
  { label: "Channel", key: "channel" },
  { label: "Spend", key: "spend" },
  { label: "Conv.", key: "conversions" },
  { label: "CAC", key: "cac" },
  { label: "ROAS", key: "roas" },
  { label: "Performance", key: "tone" },
];
const formatNumber = (value: number) => value.toLocaleString("en-US");

function CampaignTable({
  channels,
  onInsight,
}: {
  channels: Channel[];
  onInsight: (title: string, body: string) => void;
}) {
  const [open, setOpen] = useState<string[]>(["summer"]);
  const { preferences, save } = useDemoPreferences();
  const [query, setQuery] = useState("");
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; ascending: boolean } | null>(null);
  const rows = campaigns.filter(
    (campaign) =>
      channels.includes(campaign.channel) &&
      (!pinnedOnly || preferences.pinned.includes(campaign.id)) &&
      `${campaign.name} ${campaign.channel}`.toLowerCase().includes(query.toLowerCase().trim()),
  );
  if (sort)
    rows.sort((a, b) => {
      const left = a[sort.key],
        right = b[sort.key];
      const result =
        typeof left === "number" && typeof right === "number"
          ? left - right
          : String(left).localeCompare(String(right));
      return sort.ascending ? result : -result;
    });
  return (
    <>
      <div className="ov-campaign-tools">
        <label className="ov-search">
          <input
            type="search"
            aria-label="Search campaigns"
            placeholder="Search campaigns…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <button
          className="ov-pinned-filter"
          aria-pressed={pinnedOnly}
          onClick={() => setPinnedOnly(!pinnedOnly)}
        >
          Pinned{" "}
          <span>
            {
              preferences.pinned.filter((id) => campaigns.some((campaign) => campaign.id === id))
                .length
            }
          </span>
        </button>
        <button
          className="op-text-link ov-export-campaigns"
          aria-label="Download campaign report"
          title="Download visible campaigns"
          disabled={rows.length === 0}
          onClick={() =>
            downloadText(
              "operator-campaign-report.csv",
              csv([
                ["Report", "Reference sample · Last 30 days"],
                ["Campaign", "Channel", "Spend USD", "Conversions", "CAC USD", "ROAS"],
                ...rows.map((campaign) => [
                  campaign.name,
                  campaign.channel,
                  campaign.spend,
                  campaign.conversions,
                  campaign.cac,
                  campaign.roas,
                ]),
              ]),
              "text/csv;charset=utf-8",
            )
          }
        >
          Export CSV
        </button>
      </div>
      <div
        className="mk-table-scroll"
        role="region"
        aria-label="Campaign insights table"
        tabIndex={0}
      >
        <table className="mk-campaign-table">
          <caption className="sr-only">
            Campaign Insights. Sample metrics reproduced from the reference.
          </caption>
          <thead>
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={
                    sort?.key === column.key
                      ? sort.ascending
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                >
                  <button
                    aria-label={`Sort by ${column.label}`}
                    onClick={() =>
                      setSort({
                        key: column.key,
                        ascending: sort?.key === column.key ? !sort.ascending : true,
                      })
                    }
                  >
                    {column.label}
                    <span className="mk-sort" aria-hidden="true">
                      ▴<br />▾
                    </span>
                  </button>
                </th>
              ))}
              <th scope="col">
                <span className="sr-only">Insights</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((campaign) => (
              <Fragment key={campaign.id}>
                <tr className={open.includes(campaign.id) ? "mk-campaign-open" : undefined}>
                  <th scope="row">
                    <button
                      className="mk-campaign-toggle"
                      aria-expanded={open.includes(campaign.id)}
                      aria-controls={`mk-insight-${campaign.id}`}
                      onClick={() =>
                        setOpen(
                          open.includes(campaign.id)
                            ? open.filter((id) => id !== campaign.id)
                            : [...open, campaign.id],
                        )
                      }
                    >
                      <OperatorIcon name="chevron" />
                      {campaign.name}
                      {campaign.id === "summer" ? (
                        <span className="mk-campaign-status" aria-label="Needs attention" />
                      ) : null}
                    </button>
                  </th>
                  <td>
                    <span className="mk-channel-badge">
                      <ChannelIcon channel={campaign.channel} />
                      {campaign.channel}
                    </span>
                  </td>
                  <td>${formatNumber(campaign.spend)}</td>
                  <td>{formatNumber(campaign.conversions)}</td>
                  <td>${campaign.cac.toFixed(2)}</td>
                  <td>{campaign.roas.toFixed(1)}x</td>
                  <td>
                    <Performance negative={campaign.tone === "negative"} />
                  </td>
                  <td>
                    <button
                      className="op-text-link ov-pin"
                      aria-label={`${preferences.pinned.includes(campaign.id) ? "Unpin" : "Pin"} ${campaign.name}`}
                      aria-pressed={preferences.pinned.includes(campaign.id)}
                      onClick={() => {
                        const saved = save((current) => ({
                          ...current,
                          pinned: current.pinned.includes(campaign.id)
                            ? current.pinned.filter((id) => id !== campaign.id)
                            : [...current.pinned, campaign.id],
                        }));
                        setFeedback(
                          saved
                            ? "Pinned campaigns saved in this browser."
                            : "Browser storage is unavailable. Your pin was not saved.",
                        );
                      }}
                    >
                      {preferences.pinned.includes(campaign.id) ? "Pinned" : "Pin"}
                    </button>
                    <button
                      className="mk-icon-button"
                      aria-label={`Insights for ${campaign.name}`}
                      onClick={() => onInsight(campaign.name, campaign.insight)}
                    >
                      <InsightIcon />
                    </button>
                  </td>
                </tr>
                <tr
                  id={`mk-insight-${campaign.id}`}
                  className="mk-insight-row"
                  hidden={!open.includes(campaign.id)}
                >
                  <td colSpan={8}>
                    <div className="mk-inline-insight">
                      <p>
                        <span>Insight:</span> {campaign.insight}
                      </p>
                    </div>
                  </td>
                </tr>
              </Fragment>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="mk-no-campaigns">
                  No campaigns match this view. Adjust the channel Filter, search or Pinned view.
                  {query || pinnedOnly ? (
                    <button
                      className="op-text-link"
                      onClick={() => {
                        setQuery("");
                        setPinnedOnly(false);
                      }}
                    >
                      Clear search and pinned filter
                    </button>
                  ) : null}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <div className="ov-panel-footer">
        <span>
          {rows.length} campaigns · $
          {formatNumber(rows.reduce((sum, campaign) => sum + campaign.spend, 0))} spend ·{" "}
          {formatNumber(rows.reduce((sum, campaign) => sum + campaign.conversions, 0))} conversions
        </span>
        <span>Shown campaigns only</span>
      </div>
      {feedback ? (
        <p className="ov-save-hint" role="status">
          {feedback}
        </p>
      ) : null}
    </>
  );
}

function GoalTracking() {
  const { preferences, save } = useDemoPreferences();
  const editor = useRef<HTMLDialogElement>(null);
  const [cpc, setCpc] = useState("1500");
  const [conversion, setConversion] = useState("");
  const [feedback, setFeedback] = useState("");
  const position = Math.min(100, (1200 / preferences.cpcTarget) * 100);
  function editTargets() {
    setCpc(String(preferences.cpcTarget));
    setConversion(
      preferences.conversionTarget === null ? "" : String(preferences.conversionTarget),
    );
    setFeedback("");
    editor.current?.showModal();
  }
  return (
    <div className="mk-goals">
      <GoalFingerprint onEditTargets={editTargets} />
      <div className="mk-goal-item">
        <h3>
          <ChannelIcon channel="Google Ads" />
          Google Ads — CPC Target
        </h3>
        <div className="mk-goal-labels">
          <span>Current</span>
          <span>Target</span>
        </div>
        <div
          className="mk-goal-track"
          role="img"
          aria-label={`Google Ads CPC target: current 1200, target ${preferences.cpcTarget}`}
        >
          <span style={{ width: `${position}%` }} />
          <i style={{ left: `calc(${position}% - 4px)` }} />
        </div>
        <div className="mk-goal-values">
          <span>1200</span>
          <span>{preferences.cpcTarget}</span>
        </div>
      </div>
      <div className="mk-goal-item">
        <h3>
          <ChannelIcon channel="Google Ads" />
          Google Ads — Conversions Goal
        </h3>
        <div className="mk-goal-labels">
          <span>Current</span>
          <span>Target</span>
        </div>
        <div className="mk-goal-values ov-conversion-goal">
          <span>—</span>
          <span>{preferences.conversionTarget ?? "Not set"}</span>
        </div>
        <details className="mk-goal-unavailable">
          <summary>View goal details</summary>
          <p>
            The reference image ends before these goal values. No values are supplied for this
            sample.
          </p>
        </details>
      </div>
      <div className="ov-goal-actions">
        <span className="ov-caption">Demo targets</span>
        <button className="op-text-link" onClick={editTargets}>
          Edit targets
        </button>
      </div>
      {feedback ? (
        <p className="ov-save-hint" role="status">
          {feedback}
        </p>
      ) : null}
      <dialog ref={editor} className="mk-insight-dialog" aria-labelledby="ov-target-title">
        <div className="mk-panel-heading">
          <h2 id="ov-target-title">Set your demo targets</h2>
          <button
            className="op-text-link"
            aria-label="Close target editor"
            onClick={() => editor.current?.close()}
          >
            Close
          </button>
        </div>
        <p>
          Choose the targets you want to track. Measured values and the sample status mix stay
          separate.
        </p>
        <form
          className="ov-target-form"
          onSubmit={(event) => {
            event.preventDefault();
            const nextCpc = Number(cpc),
              nextConversion = conversion.trim() === "" ? null : Number(conversion);
            if (
              !Number.isFinite(nextCpc) ||
              nextCpc <= 0 ||
              (nextConversion !== null &&
                (!Number.isSafeInteger(nextConversion) || nextConversion <= 0))
            ) {
              setFeedback(
                "Enter a positive CPC target and a positive whole-number conversion target, or leave conversions empty.",
              );
              return;
            }
            const saved = save((current) => ({
              ...current,
              cpcTarget: nextCpc,
              conversionTarget: nextConversion,
            }));
            setFeedback(
              saved
                ? "Targets saved in this browser."
                : "Browser storage is unavailable. Your targets were not saved.",
            );
            if (saved) editor.current?.close();
          }}
        >
          <label>
            Google Ads CPC target
            <input
              type="number"
              min="0.001"
              step="any"
              required
              value={cpc}
              onChange={(event) => setCpc(event.target.value)}
            />
          </label>
          <label>
            Google Ads conversion target
            <input
              type="number"
              min="1"
              step="1"
              value={conversion}
              placeholder="Set a target"
              onChange={(event) => setConversion(event.target.value)}
            />
            <small>Optional. The current conversion value is not available.</small>
          </label>
          <div className="op-actions">
            <button type="submit" className="op-button">
              Save targets
            </button>
            <button
              type="button"
              className="op-button op-button-secondary"
              onClick={() => {
                setCpc("1500");
                setConversion("");
              }}
            >
              Restore reference targets
            </button>
          </div>
          {feedback ? (
            <p className="ov-save-hint" role="status">
              {feedback}
            </p>
          ) : null}
        </form>
      </dialog>
    </div>
  );
}

export function MarketingOverview() {
  const [channels, setChannels] = useState<Channel[]>(channelSpending.map((item) => item.channel));
  const [funnelView, setFunnelView] = useState("Conversion");
  const [insight, setInsight] = useState({ title: "", body: "" });
  const dialog = useRef<HTMLDialogElement>(null);
  function showInsight(title: string, body: string) {
    setInsight({ title, body });
    dialog.current?.showModal();
  }
  return (
    <div className="mk-dashboard">
      <OverviewMonitoring spendChart={<SpendChart />}>
        {({ channelOverview, journey }) => (
          <>
            <PageHeader
              title="Marketing Performance"
              action={
                <div className="op-actions mk-toolbar">
                  <button
                    className="mk-assistant-button"
                    aria-label="Marketing performance insights"
                    onClick={() =>
                      showInsight(
                        "Marketing performance insights",
                        "Summer Launch: Performance drop caused by increased competition and higher CPM. These are the sample metrics and insight text from the reference, not live measurements.",
                      )
                    }
                  >
                    <InsightIcon />
                  </button>
                  <button
                    className="op-snapshot-date"
                    onClick={() =>
                      showInsight(
                        "Last 30 days",
                        "The reference shows a December reporting view with axis labels from 1 Dec to 31 Dec. This demo reproduces that fixed sample; other reporting periods are not supplied.",
                      )
                    }
                  >
                    <OperatorIcon name="calendar" />
                    Last 30 days
                  </button>
                  <details className="mk-filter">
                    <summary className="op-button op-button-secondary">
                      <span className="mk-plus" aria-hidden="true">
                        +
                      </span>
                      Filter
                      {channels.length < channelSpending.length ? (
                        <span className="mk-filter-count">{channels.length}</span>
                      ) : null}
                    </summary>
                    <fieldset>
                      <legend>Campaign channels</legend>
                      {channelSpending.map(({ channel }) => (
                        <label key={channel}>
                          <input
                            type="checkbox"
                            checked={channels.includes(channel)}
                            onChange={(event) =>
                              setChannels(
                                event.target.checked
                                  ? [...channels, channel]
                                  : channels.filter((item) => item !== channel),
                              )
                            }
                          />
                          <ChannelIcon channel={channel} />
                          {channel}
                        </label>
                      ))}
                      <button
                        className="op-text-link"
                        onClick={() => setChannels(channelSpending.map((item) => item.channel))}
                      >
                        Reset filters
                      </button>
                    </fieldset>
                  </details>
                </div>
              }
            />
            <section className="mk-metrics" aria-label="Marketing performance metrics">
              {[
                marketingMetrics[0],
                marketingMetrics[1],
                marketingMetrics[4],
                marketingMetrics[2],
                marketingMetrics[3],
              ].map((metric, index) => (
                <div
                  className={`mk-metric ${index > 2 ? "mk-metric-support" : "mk-metric-primary"}`}
                  key={metric.label}
                >
                  <h2>{metric.label}</h2>
                  <strong>{metric.value}</strong>
                  <p>
                    <span className={`mk-change mk-change-${metric.tone}`}>
                      <span aria-hidden="true">{metric.direction === "up" ? "▲" : "▼"}</span>
                      <span className="sr-only">{metric.direction === "up" ? "Up " : "Down "}</span>
                      {metric.change}
                    </span>
                    <span>vs prev. period</span>
                  </p>
                </div>
              ))}
            </section>
            <div className="mk-charts">
              <Panel
                title="Funnel Conversion Breakdown"
                name="funnel"
                className="mk-funnel-panel"
                onInsight={() =>
                  showInsight(
                    "Funnel Conversion Breakdown",
                    "185,256 impressions · 112,125 clicks · 85,256 views · 41,527 signups. The 16.9%, 23.4%, and 59.8% labels retain the supplied sample percentages. Bar lengths are illustrative, not recalculated conversion rates.",
                  )
                }
              >
                <div className="ov-view-switch" role="group" aria-label="Funnel view">
                  {["Conversion", "Customer journey"].map((view) => (
                    <button
                      key={view}
                      type="button"
                      aria-pressed={funnelView === view}
                      onClick={() => setFunnelView(view)}
                    >
                      {view}
                    </button>
                  ))}
                </div>
                <div hidden={funnelView !== "Conversion"}>
                  <FunnelChart />
                </div>
                <div hidden={funnelView !== "Customer journey"}>{journey}</div>
              </Panel>
              <Panel
                title="Traffic Trend"
                name="traffic"
                onInsight={() =>
                  showInsight(
                    "Traffic Trend",
                    "Toggle Paid and Organic to compare the two sample series. The lines reproduce the reference's shape; daily measurement values were not provided.",
                  )
                }
              >
                <TrafficChart />
              </Panel>
              <Panel
                title="Channel Performance"
                name="spend"
                onInsight={() =>
                  showInsight(
                    "Spend by Channel",
                    "TikTok is highlighted at +24.3%. Channel bar lengths reproduce the reference visually. Exact channel spend totals and the comparison basis were not provided.",
                  )
                }
              >
                {channelOverview}
              </Panel>
            </div>
            <div className="mk-lower">
              <Panel title="Channel Goal Tracking" name="goals">
                <GoalTracking />
              </Panel>
              <Panel title="Campaign Insights" name="campaigns">
                <CampaignTable channels={channels} onInsight={showInsight} />
              </Panel>
            </div>
          </>
        )}
      </OverviewMonitoring>
      <dialog className="mk-insight-dialog" ref={dialog} aria-labelledby="mk-dialog-title">
        <div className="mk-panel-heading">
          <h2 id="mk-dialog-title">{insight.title}</h2>
          <button
            className="mk-icon-button"
            aria-label="Close insight"
            onClick={() => dialog.current?.close()}
          >
            <OperatorIcon name="close" />
          </button>
        </div>
        <p>{insight.body}</p>
        <span className="mk-dialog-note">Reference sample · no live account data</span>
      </dialog>
    </div>
  );
}
