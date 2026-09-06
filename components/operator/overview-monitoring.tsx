"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { campaigns } from "@/lib/operator/marketing-demo";
import {
  coveredChannels,
  channelGroups,
  monitorMetrics,
  metricGroups,
  type CoverageChannel,
  type MonitorMetric,
} from "@/lib/operator/overview-catalog";
import { useDemoPreferences } from "@/lib/operator/demo-preferences";
import { csv, downloadText } from "@/lib/operator/browser-export";
import { ChannelMark } from "./channel-mark";
import { MeasurementMap } from "./measurement-map";

export function OverviewMonitoring({
  children,
  spendChart,
}: {
  children: (views: { channelOverview: ReactNode; journey: ReactNode }) => ReactNode;
  spendChart: ReactNode;
}) {
  const { preferences, save } = useDemoPreferences();
  const [channelGroup, setChannelGroup] = useState<string>("All channels");
  const [channelQuery, setChannelQuery] = useState("");
  const [channelView, setChannelView] = useState("Spend");
  const directoryDialog = useRef<HTMLDialogElement>(null);
  const [metricGroup, setMetricGroup] = useState<string>("All metrics");
  const [metricQuery, setMetricQuery] = useState("");
  const [watchedOnly, setWatchedOnly] = useState(false);
  const [showAllMetrics, setShowAllMetrics] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [detail, setDetail] = useState<{
    channel?: CoverageChannel;
    metric?: MonitorMetric;
    health?: string;
  } | null>(null);
  const detailDialog = useRef<HTMLDialogElement>(null);
  const library = useRef<HTMLDetailsElement>(null);
  const metricSearch = useRef<HTMLInputElement>(null);
  const channels = coveredChannels.filter(
    (channel) =>
      (channelGroup === "All channels" || channel.group === channelGroup) &&
      `${channel.name} ${channel.description}`
        .toLowerCase()
        .includes(channelQuery.toLowerCase().trim()),
  );
  const metrics = monitorMetrics.filter(
    (metric) =>
      (metricGroup === "All metrics" || metric.group === metricGroup) &&
      (!watchedOnly || preferences.watched.includes(metric.id)) &&
      `${metric.label} ${metric.definition}`
        .toLowerCase()
        .includes(metricQuery.toLowerCase().trim()),
  );
  const watched = monitorMetrics.filter((metric) => preferences.watched.includes(metric.id));
  const displayedMetrics = showAllMetrics ? metrics : metrics.slice(0, 8);
  function inspect(value: NonNullable<typeof detail>) {
    setDetail(value);
    detailDialog.current?.showModal();
  }
  function toggleWatch(id: string) {
    const saved = save((current) => ({
      ...current,
      watched: current.watched.includes(id)
        ? current.watched.filter((item) => item !== id)
        : [...current.watched, id],
    }));
    setFeedback(
      saved
        ? "Watchlist saved in this browser."
        : "Browser storage is unavailable. Your watchlist was not saved.",
    );
  }
  function openLibrary() {
    if (library.current) {
      library.current.open = true;
      library.current.scrollIntoView({ block: "start", behavior: "instant" });
      metricSearch.current?.focus({ preventScroll: true });
    }
  }
  function exportMetrics() {
    downloadText(
      "operator-metric-library.csv",
      csv([
        ["Metric", "Category", "Sample value", "Status", "Definition", "Required data"],
        ...metrics.map((metric) => [
          metric.label,
          metric.group,
          metric.value ?? "",
          metric.value ? "Reference sample" : "Needs data",
          metric.definition,
          metric.requirement,
        ]),
      ]),
      "text/csv;charset=utf-8",
    );
  }
  const summaryChannels = [
    ...coveredChannels.filter((channel) => channel.campaignId),
    ...coveredChannels.filter((channel) => !channel.campaignId),
  ].slice(0, 5);
  const channelOverview = (
    <div className="ov-combined-channels">
      <div className="ov-view-switch" role="group" aria-label="Channel view">
        {["Spend", "Performance"].map((view) => (
          <button
            key={view}
            type="button"
            aria-pressed={channelView === view}
            onClick={() => setChannelView(view)}
          >
            {view}
          </button>
        ))}
      </div>
      <div hidden={channelView !== "Spend"}>{spendChart}</div>
      <div hidden={channelView !== "Performance"}>
        <div
          className="ov-table-scroll"
          role="region"
          aria-label="Channel performance summary"
          tabIndex={0}
        >
          <table className="ov-channel-table ov-channel-summary">
            <thead>
              <tr>
                <th scope="col">Channel</th>
                <th scope="col">Spend</th>
                <th scope="col">Conv.</th>
                <th scope="col">ROAS</th>
              </tr>
            </thead>
            <tbody>
              {summaryChannels.map((channel) => {
                const campaign = campaigns.find((item) => item.id === channel.campaignId);
                return (
                  <tr key={channel.id}>
                    <th scope="row">
                      <button className="ov-channel-name" onClick={() => inspect({ channel })}>
                        <ChannelMark id={channel.id} />
                        <span>{channel.name}</span>
                      </button>
                    </th>
                    <td>{campaign ? "$" + campaign.spend.toLocaleString("en-US") : "—"}</td>
                    <td>{campaign ? campaign.conversions.toLocaleString("en-US") : "—"}</td>
                    <td>{campaign ? campaign.roas.toFixed(1) + "x" : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mk-spend-note">Campaign samples · not whole-channel totals</p>
      </div>
      <button
        type="button"
        className="op-text-link ov-all-channels"
        onClick={() => {
          setChannelGroup("All channels");
          setChannelQuery("");
          directoryDialog.current?.showModal();
        }}
      >
        View all {coveredChannels.length} channels & sources
      </button>
    </div>
  );
  const directory = (
    <section className="ov-channel-panel" aria-labelledby="ov-channels-title">
      <div className="mk-panel-heading">
        <div>
          <h2 id="ov-channels-title">
            Channels & sources <span className="ov-count">{coveredChannels.length}</span>
          </h2>
        </div>
        <button
          className="op-text-link"
          aria-label="Close channel directory"
          onClick={() => directoryDialog.current?.close()}
        >
          Close
        </button>
      </div>
      <div className="ov-category-tabs" role="group" aria-label="Channel categories">
        {["All channels", ...channelGroups].map((group) => (
          <button
            key={group}
            aria-pressed={channelGroup === group}
            onClick={() => setChannelGroup(group)}
          >
            {group}
          </button>
        ))}
      </div>
      <label className="ov-search">
        <input
          type="search"
          aria-label="Search channels"
          placeholder="Find a channel or source…"
          value={channelQuery}
          onChange={(event) => setChannelQuery(event.target.value)}
        />
      </label>
      <div
        className="ov-table-scroll"
        role="region"
        aria-label="Channel coverage table"
        tabIndex={0}
      >
        <table className="ov-channel-table">
          <caption className="sr-only">
            Covered channels and sources. Sample campaign data is separate from live connection
            status.
          </caption>
          <thead>
            <tr>
              <th scope="col">Channel / source</th>
              <th scope="col">Reporting</th>
              <th scope="col">Spend</th>
              <th scope="col">Conv.</th>
              <th scope="col">ROAS</th>
              <th scope="col">
                <span className="sr-only">Details</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {channels.map((channel) => {
              const campaign = campaigns.find((item) => item.id === channel.campaignId);
              return (
                <tr key={channel.id}>
                  <th scope="row">
                    <button className="ov-channel-name" onClick={() => inspect({ channel })}>
                      <ChannelMark id={channel.id} />
                      <span>
                        {channel.name}
                        <small>{channel.group}</small>
                      </span>
                    </button>
                  </th>
                  <td>
                    <span className={`ov-status ${campaign ? "ov-status-blue" : ""}`}>
                      {campaign ? "Sample data" : "No data"}
                    </span>
                  </td>
                  <td>{campaign ? "$" + campaign.spend.toLocaleString("en-US") : "—"}</td>
                  <td>{campaign ? campaign.conversions.toLocaleString("en-US") : "—"}</td>
                  <td>{campaign ? campaign.roas.toFixed(1) + "x" : "—"}</td>
                  <td>
                    <button
                      className="op-text-link"
                      aria-label={`Inspect ${channel.name}`}
                      onClick={() => inspect({ channel })}
                    >
                      Details
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {channels.length === 0 ? (
          <div className="ov-empty">
            <h3>No matching channels</h3>
            <p>Try another name or browse all channels.</p>
            <button
              className="op-text-link"
              onClick={() => {
                setChannelQuery("");
                setChannelGroup("All channels");
              }}
            >
              Clear channel filters
            </button>
          </div>
        ) : null}
      </div>
      <div className="ov-panel-footer">
        <span>
          {channels.length} of {coveredChannels.length} channels & sources
        </span>
        <span>Campaign sample · no live accounts connected</span>
      </div>
    </section>
  );
  return (
    <>
      {children({
        channelOverview,
        journey: (
          <MeasurementMap
            compact
            metrics={monitorMetrics}
            onInspect={(metric) => inspect({ metric })}
          />
        ),
      })}
      <div className="ov-monitoring">
        <div className="ov-section-intro">
          <div>
            <h2>Monitoring</h2>
          </div>
          <button className="op-button op-button-secondary" onClick={openLibrary}>
            Metric library
          </button>
        </div>
        <div className="ov-monitor-grid">
          <div className="ov-monitor-aside">
            <section className="mk-panel" aria-labelledby="ov-watch-title">
              <div className="mk-panel-heading">
                <h2 id="ov-watch-title">
                  Your watchlist <span className="ov-count">{watched.length}</span>
                </h2>
                <button className="op-text-link" onClick={openLibrary}>
                  Edit watchlist
                </button>
              </div>

              <div className="ov-watchlist">
                {watched.map((metric) => (
                  <button
                    key={metric.id}
                    className="ov-watch-row"
                    onClick={() => inspect({ metric })}
                  >
                    <span>
                      {metric.label}
                      <small>{metric.value ? "Reference sample" : "Needs data"}</small>
                    </span>
                    <strong>{metric.value ?? "—"}</strong>
                  </button>
                ))}
              </div>
              {watched.length === 0 ? (
                <div className="ov-empty">
                  <h3>Your watchlist is empty</h3>
                  <p>Add KPIs from the metric library to build your watchlist.</p>
                  <button className="op-text-link" onClick={openLibrary}>
                    Browse metrics
                  </button>
                </div>
              ) : null}
              <p className="ov-save-hint" role="status">
                {feedback || "Your selections stay in this browser."}
              </p>
            </section>
            <details className="ov-health-compact">
              <summary>
                <span>Data coverage</span>
                <span className="ov-health-count">3 gaps</span>
                <span className="ov-health-toggle">View details</span>
              </summary>
              <section aria-labelledby="ov-health-title">
                <div className="mk-panel-heading">
                  <h2 id="ov-health-title">Data health</h2>
                  <Link className="op-text-link" href="/demo/fieldwork/measurement">
                    Review data
                  </Link>
                </div>
                <div className="ov-health-list">
                  {[
                    {
                      name: "Source freshness",
                      state: "No live source",
                      detail:
                        "No live account is connected to this reference report. Source freshness cannot be evaluated without an authoritative update time.",
                    },
                    {
                      name: "Attribution",
                      state: "Needs definition",
                      detail:
                        "Set the conversion meaning, eligible touchpoints and reporting window before comparing results across platforms. Platform-reported outcomes can overlap.",
                    },
                    {
                      name: "Cost completeness",
                      state: "Needs records",
                      detail:
                        "Product, shipping, packaging, returns and payment costs are required before contribution profit can be calculated. Missing costs remain unknown.",
                    },
                  ].map((item) => (
                    <button key={item.name} onClick={() => inspect({ health: item.detail })}>
                      <span>{item.name}</span>
                      <span className="ov-status">{item.state}</span>
                    </button>
                  ))}
                </div>
              </section>
            </details>
          </div>
        </div>
        <details className="mk-panel ov-library" ref={library} id="overview-metric-library">
          <summary>
            <span>
              <strong>Metric library</strong>
              <span className="ov-count">{monitorMetrics.length} KPIs</span>
            </span>
            <span>
              View definitions{" "}
              <span className="ov-disclosure-mark" aria-hidden="true">
                +
              </span>
            </span>
          </summary>
          <div className="ov-library-body">
            <div className="ov-library-toolbar">
              <label className="ov-search">
                <input
                  ref={metricSearch}
                  type="search"
                  aria-label="Search metrics"
                  placeholder="Search metrics or definitions…"
                  value={metricQuery}
                  onChange={(event) => {
                    setMetricQuery(event.target.value);
                    setShowAllMetrics(false);
                  }}
                />
              </label>
              <label className="ov-check">
                <input
                  type="checkbox"
                  checked={watchedOnly}
                  onChange={(event) => {
                    setWatchedOnly(event.target.checked);
                    setShowAllMetrics(false);
                  }}
                />
                Watching only
              </label>
              <button
                className="op-button op-button-secondary"
                onClick={exportMetrics}
                disabled={metrics.length === 0}
              >
                Export library
              </button>
            </div>
            <div className="ov-category-tabs" role="group" aria-label="Metric categories">
              {["All metrics", ...metricGroups].map((group) => (
                <button
                  key={group}
                  aria-pressed={metricGroup === group}
                  onClick={() => {
                    setMetricGroup(group);
                    setShowAllMetrics(false);
                  }}
                >
                  {group}
                </button>
              ))}
            </div>
            <div
              className="ov-table-scroll"
              role="region"
              aria-label="Metric definitions table"
              tabIndex={0}
            >
              <table className="ov-metric-table">
                <thead>
                  <tr>
                    <th scope="col">Metric</th>
                    <th scope="col">Value</th>
                    <th scope="col">Definition & context</th>
                    <th scope="col">Watch</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedMetrics.map((metric) => (
                    <tr key={metric.id}>
                      <th scope="row">
                        <button className="op-text-link" onClick={() => inspect({ metric })}>
                          {metric.label}
                        </button>
                        <small>{metric.group}</small>
                      </th>
                      <td>
                        <strong>{metric.value ?? "—"}</strong>
                        <small>{metric.value ? "Reference sample" : "Needs data"}</small>
                      </td>
                      <td>
                        <p>{metric.definition}</p>
                        <small>{metric.value ? metric.scope : metric.requirement}</small>
                      </td>
                      <td>
                        <button
                          className="ov-watch-button"
                          aria-label={`${preferences.watched.includes(metric.id) ? "Unwatch" : "Watch"} ${metric.label}`}
                          aria-pressed={preferences.watched.includes(metric.id)}
                          onClick={() => toggleWatch(metric.id)}
                        >
                          {preferences.watched.includes(metric.id) ? "Added" : "Add"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {metrics.length === 0 ? (
              <div className="ov-empty">
                <h3>No matching metrics</h3>
                <p>Try another category, search term or watchlist filter.</p>
                <button
                  className="op-text-link"
                  onClick={() => {
                    setMetricGroup("All metrics");
                    setMetricQuery("");
                    setWatchedOnly(false);
                  }}
                >
                  Clear metric filters
                </button>
              </div>
            ) : null}
            <div className="ov-panel-footer">
              <span>
                {displayedMetrics.length} of {metrics.length} metrics
              </span>
              {metrics.length > 8 ? (
                <button className="op-text-link" onClick={() => setShowAllMetrics(!showAllMetrics)}>
                  {showAllMetrics ? "Show fewer metrics" : `Show all ${metrics.length} metrics`}
                </button>
              ) : null}
              <span role="status">{feedback}</span>
            </div>
          </div>
        </details>
        <dialog
          className="mk-insight-dialog ov-directory-dialog"
          ref={directoryDialog}
          aria-labelledby="ov-channels-title"
        >
          {directory}
        </dialog>
        <dialog
          className="mk-insight-dialog ov-detail-dialog"
          ref={detailDialog}
          aria-labelledby="ov-detail-title"
        >
          <div className="mk-panel-heading">
            <h2 id="ov-detail-title">
              {detail?.channel?.name ?? detail?.metric?.label ?? "Data health"}
            </h2>
            <button
              className="op-text-link"
              aria-label="Close monitoring details"
              onClick={() => detailDialog.current?.close()}
            >
              Close
            </button>
          </div>
          {detail?.channel ? (
            <>
              <span className="ov-status ov-status-blue">{detail.channel.group}</span>
              <p>{detail.channel.description}</p>
              <div className="ov-detail-facts">
                <div>
                  <span>Coverage</span>
                  <strong>Included in the knowledge library</strong>
                </div>
                <div>
                  <span>Account connection</span>
                  <strong>Not connected in this demo</strong>
                </div>
              </div>
              <h3>Metrics to monitor</h3>
              <div className="ov-metric-chips">
                {detail.channel.metrics.map((id) => {
                  const metric = monitorMetrics.find((item) => item.id === id);
                  return metric ? (
                    <button
                      key={id}
                      aria-pressed={preferences.watched.includes(id)}
                      onClick={() => toggleWatch(id)}
                    >
                      <span className="ov-selection-label">
                        {preferences.watched.includes(id) ? "Added" : "Add"}
                      </span>
                      {metric.label}
                    </button>
                  ) : null;
                })}
              </div>
              <p className="ov-caption">Select a metric to add or remove it from your watchlist.</p>
              <Link
                href="/demo/fieldwork/measurement"
                className="op-button"
                onClick={() => detailDialog.current?.close()}
              >
                Review available data
              </Link>
            </>
          ) : null}
          {detail?.metric ? (
            <>
              <span className="ov-status">{detail.metric.group}</span>
              <div className="ov-detail-value">
                {detail.metric.value ?? "Not available"}
                <small>
                  {detail.metric.value
                    ? detail.metric.scope
                    : "Required source data has not been supplied."}
                </small>
              </div>
              <p>{detail.metric.definition}</p>
              <div className="ov-detail-requirement">
                <h3>What this metric needs</h3>
                <p>{detail.metric.requirement}</p>
              </div>
              <button className="op-button" onClick={() => toggleWatch(detail.metric!.id)}>
                {preferences.watched.includes(detail.metric.id)
                  ? "Remove from watchlist"
                  : "Add to watchlist"}
              </button>
            </>
          ) : null}
          {detail?.health ? (
            <>
              <p>{detail.health}</p>
              <Link
                className="op-button"
                href="/demo/fieldwork/measurement"
                onClick={() => detailDialog.current?.close()}
              >
                Review data
              </Link>
            </>
          ) : null}
          <p className="ov-save-hint" role="status">
            {feedback}
          </p>
        </dialog>
      </div>
    </>
  );
}
