"use client";
import { useId, useState } from "react";
const statuses = [
  { label: "On Track", value: 42, color: "#00a1bd", cx: 70, cy: 135, radius: 365 },
  { label: "At Risk", value: 34, color: "#4080ff", cx: 305, cy: 230, radius: 245 },
  { label: "Off Track", value: 24, color: "#a489f2", cx: 130, cy: 495, radius: 230 },
];
export function GoalFingerprint({ onEditTargets }: { onEditTargets: () => void }) {
  const [selected, setSelected] = useState<number | null>(null);
  const id = useId().replaceAll(":", "");
  const active = selected === null ? null : statuses[selected];
  return (
    <figure className="mk-goal-summary">
      <div className="mk-fingerprint-stage">
        <svg
          className="mk-goal-fingerprint"
          viewBox="0 0 371 539"
          role="img"
          aria-label={
            active
              ? `Fingerprint highlighting ${active.label}: ${active.value}% of the sample goal distribution. Decorative ridges, not individual goal records.`
              : "Detailed fingerprint with distinct rounded cyan, blue and lavender regions matching the charts above. Select a goal status below to inspect the sample distribution. Color placement is decorative."
          }
        >
          <defs>
            {statuses.map((status, index) => (
              <radialGradient
                key={status.label}
                id={`${id}-wash-${index}`}
                gradientUnits="userSpaceOnUse"
                cx={status.cx}
                cy={status.cy}
                r={status.radius}
              >
                <stop offset="0%" stopColor={status.color} />
                <stop offset="96%" stopColor={status.color} />
                <stop offset="100%" stopColor={status.color} stopOpacity="0" />
              </radialGradient>
            ))}
            <mask
              id={id + "-print"}
              maskUnits="userSpaceOnUse"
              x="0"
              y="0"
              width="371"
              height="539"
              style={{ maskType: "alpha" }}
            >
              <image href="/fieldwork/goal-fingerprint.svg" width="371" height="539" />
            </mask>
          </defs>
          <g mask={`url(#${id}-print)`}>
            <rect width="371" height="539" fill={active ? "#e2e5e9" : statuses[0].color} />
            {statuses.map((status, index) => (
              <rect
                key={status.label}
                data-print-status={status.label}
                x="0"
                y="0"
                width="371"
                height="539"
                fill={`url(#${id}-wash-${index})`}
                opacity={selected === null || selected === index ? 1 : 0.08}
              />
            ))}
          </g>
        </svg>
        <span className="mk-print-caption">
          GOAL PROFILE <span>01</span>
        </span>
      </div>
      <figcaption className="mk-goal-legend">
        {statuses.map((status, index) => (
          <button
            key={status.label}
            type="button"
            aria-pressed={selected === index}
            style={{ borderBottomColor: selected === index ? status.color : undefined }}
            onClick={() => setSelected(selected === index ? null : index)}
          >
            <span>
              <i style={{ background: status.color }} />
              {status.label}
            </span>
            <strong>{status.value}%</strong>
          </button>
        ))}
      </figcaption>
      <div className="mk-fingerprint-detail">
        <p role="status">
          {active
            ? `${active.value}% of the supplied goal-status mix is ${active.label.toLowerCase()}.`
            : "Select a status to inspect its share of the sample."}
        </p>
        {active ? (
          <>
            <div className="mk-fingerprint-share" aria-hidden="true">
              <span style={{ width: `${active.value}%`, background: active.color }} />
            </div>
            <button type="button" className="op-text-link" onClick={onEditTargets}>
              Review targets
            </button>
            <button
              type="button"
              className="op-text-link mk-print-reset"
              onClick={() => setSelected(null)}
            >
              Show all
            </button>
          </>
        ) : null}
        <small>Sample distribution. Individual goal records are not available.</small>
      </div>
    </figure>
  );
}
