"use client";

import { useId, useMemo } from "react";
import type { LucideIcon } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import {
  AreaChart,
  LinearXAxis,
  LinearXAxisTickSeries,
  LinearXAxisTickLabel,
  LinearYAxis,
  LinearYAxisTickSeries,
  AreaSeries,
  Area,
  Gradient,
  GradientStop,
  GridlineSeries,
  Gridline,
} from "reaviz";

export type ReportSeries = {
  key: string;
  color: string;
  data: { key: Date; data: number | null | undefined }[];
};

export type ReportMetric = {
  label: string;
  value: number | string;
  Icon: LucideIcon;
};

type IncidentReportCardProps = {
  title: string;
  description: string;
  series: ReportSeries[];
  metrics: ReportMetric[];
  sample?: boolean;
};

const dateLabel = (value: Date | number | string) =>
  new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

/** Supplied report-card composition, with caller-owned data and scoped styling. */
export default function IncidentReportCard({
  title,
  description,
  series,
  metrics,
  sample = false,
}: IncidentReportCardProps) {
  const id = useId().replace(/:/g, "");
  const reduceMotion = useReducedMotion();
  // Missing measurements are omitted, never silently converted into zero.
  const data = useMemo(
    () =>
      series.map((item) => ({
        key: item.key,
        data: item.data.flatMap((point) =>
          Number.isFinite(point.key.getTime()) &&
          typeof point.data === "number" &&
          Number.isFinite(point.data)
            ? [{ key: point.key, data: point.data }]
            : [],
        ),
      })),
    [series],
  );
  const dates = [...new Set(data.flatMap((item) => item.data.map((point) => +point.key)))].sort(
    (a, b) => a - b,
  );
  const hasHistory = dates.length > 1;

  return (
    <section className="report-card" aria-labelledby={`${id}-title`}>
      <header className="report-card-header">
        <div>
          <h3 id={`${id}-title`}>{title}</h3>
          <p>{description}</p>
        </div>
        {sample && <span className="report-card-sample">Sample</span>}
      </header>
      <ul className="report-card-legend" aria-label="Chart series">
        {series.map((item) => (
          <li key={item.key}>
            <span style={{ backgroundColor: item.color }} aria-hidden="true" />
            {item.key}
          </li>
        ))}
      </ul>
      {hasHistory ? (
        <div
          className="report-card-chart"
          role="img"
          aria-label={`${title}. Counts per saved cycle; exact values follow in Chart data.`}
        >
          <AreaChart
            height={170}
            id={`report-${id}`}
            data={data}
            xAxis={
              <LinearXAxis
                type="time"
                tickSeries={
                  <LinearXAxisTickSeries
                    tickSize={8}
                    tickValues={[
                      dates[0],
                      dates[Math.floor((dates.length - 1) / 2)],
                      dates.at(-1)!,
                    ]}
                    label={
                      <LinearXAxisTickLabel
                        format={dateLabel}
                        fill="var(--text-secondary, #5e6673)"
                        fontSize={11}
                      />
                    }
                  />
                }
              />
            }
            yAxis={
              <LinearYAxis
                axisLine={null}
                tickSeries={<LinearYAxisTickSeries line={null} label={null} tickSize={48} />}
              />
            }
            series={
              <AreaSeries
                type="grouped"
                interpolation="smooth"
                animated={reduceMotion === false}
                colorScheme={series.map((item) => item.color)}
                area={
                  <Area
                    gradient={
                      <Gradient
                        stops={[
                          <GradientStop key="top" stopOpacity={0.05} />,
                          <GradientStop key="bottom" offset="100%" stopOpacity={0.28} />,
                        ]}
                      />
                    }
                  />
                }
              />
            }
            gridlines={
              <GridlineSeries
                line={<Gridline direction="y" strokeColor="var(--border-subtle, #e9ebef)" />}
              />
            }
          />
        </div>
      ) : (
        <p className="report-card-empty">
          {dates.length
            ? "One saved cycle. More cycles are needed to compare findings."
            : "No saved research history yet."}
        </p>
      )}
      <dl className="report-card-metrics" aria-label="Selected cycle totals">
        {metrics.map(({ label, value, Icon }, index) => (
          <motion.div
            key={label}
            initial={false}
            animate={{ opacity: 1 }}
            transition={{
              duration: reduceMotion ? 0 : 0.18,
              delay: reduceMotion ? 0 : index * 0.04,
            }}
          >
            <dt>
              <Icon size={16} aria-hidden="true" />
              <span>{label}</span>
            </dt>
            <dd>{value}</dd>
          </motion.div>
        ))}
      </dl>
      <p className="report-card-footnote">
        {sample
          ? "Illustrative records, not live market measurements."
          : "Saved findings, not a measure of market demand."}
      </p>
      {!!dates.length && (
        <details className="report-card-data">
          <summary>Chart data</summary>
          <div className="report-card-data-scroll">
            <table>
              <caption>Saved findings by cycle</caption>
              <thead>
                <tr>
                  <th scope="col">Cycle</th>
                  {data.map((item) => (
                    <th scope="col" key={item.key}>
                      {item.key}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {dates.map((at) => (
                  <tr key={at}>
                    <th scope="row">{dateLabel(at)}</th>
                    {data.map((item) => (
                      <td key={item.key}>
                        {item.data.find((point) => +point.key === at)?.data ?? "Unavailable"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </section>
  );
}
