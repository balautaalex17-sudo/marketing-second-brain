"use client";

import Link from "next/link";
import { useId, useState } from "react";

export type FingerprintItem = { label: string; value: number | null; href?: string };
const regions = [
  { color: "#00a1bd", cx: 70, cy: 135, radius: 365 },
  { color: "#4080ff", cx: 305, cy: 230, radius: 245 },
  { color: "#a489f2", cx: 130, cy: 495, radius: 230 },
];

export function GoalFingerprint({
  items,
  caption = "Business fingerprint",
  note = "Saved record counts. The fingerprint is an illustration, not a measure of performance.",
  unit = "records",
  onEditTargets,
}: {
  items: readonly [FingerprintItem, FingerprintItem, FingerprintItem];
  caption?: string;
  note?: string;
  unit?: "records" | "%";
  onEditTargets?: () => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const id = useId().replaceAll(":", "");
  const active = selected === null ? null : items[selected];
  const available = items.every((item) => item.value !== null);
  const total = available ? items.reduce((sum, item) => sum + (item.value ?? 0), 0) : null;
  return (
    <figure className="mk-goal-summary op-live-fingerprint">
      <div className="mk-fingerprint-stage">
        <svg
          className="mk-goal-fingerprint"
          viewBox="0 0 371 539"
          role="img"
          aria-label={
            caption +
            ". " +
            items
              .map(
                (item) =>
                  item.label + ": " + (item.value ?? "unavailable") + (unit === "%" ? "%" : ""),
              )
              .join(". ") +
            ". Color regions are decorative."
          }
        >
          <defs>
            {regions.map((region, index) => (
              <radialGradient
                key={index}
                id={id + "-wash-" + index}
                gradientUnits="userSpaceOnUse"
                cx={region.cx}
                cy={region.cy}
                r={region.radius}
              >
                <stop offset="0%" stopColor={region.color} />
                <stop offset="96%" stopColor={region.color} />
                <stop offset="100%" stopColor={region.color} stopOpacity="0" />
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
          <g mask={"url(#" + id + "-print)"}>
            <rect
              width="371"
              height="539"
              fill={active || !available || total === 0 ? "#dce2e8" : regions[0].color}
            />
            {regions.map((region, index) => (
              <rect
                key={index}
                data-print-status={items[index].label}
                width="371"
                height="539"
                fill={"url(#" + id + "-wash-" + index + ")"}
                opacity={
                  !available || total === 0
                    ? 0.12
                    : selected === null || selected === index
                      ? 1
                      : 0.08
                }
              />
            ))}
          </g>
        </svg>
        <span className="mk-print-caption">
          {caption}
          <span>{total === null ? "Unavailable" : total + (unit === "%" ? "%" : " records")}</span>
        </span>
      </div>
      <figcaption className="mk-goal-legend">
        {items.map((item, index) => (
          <button
            key={item.label}
            type="button"
            aria-pressed={selected === index}
            disabled={item.value === null}
            style={{ borderBottomColor: selected === index ? regions[index].color : undefined }}
            onClick={() => setSelected(selected === index ? null : index)}
          >
            <span>
              <i style={{ background: regions[index].color }} />
              {item.label}
            </span>
            <strong>
              {item.value ?? "—"}
              {item.value !== null && unit === "%" ? "%" : ""}
            </strong>
          </button>
        ))}
      </figcaption>
      <div className="mk-fingerprint-detail">
        <p role="status">
          {active
            ? active.value +
              (unit === "%" ? "%" : " saved records") +
              " · " +
              active.label.toLowerCase() +
              "."
            : available
              ? "Select a color to explore your records."
              : "Evidence counts could not load. Refresh to try again."}
        </p>
        {active?.href ? (
          <Link className="op-text-link" href={active.href}>
            Explore {active.label.toLowerCase()} ↗
          </Link>
        ) : null}
        {active && onEditTargets ? (
          <button type="button" className="op-text-link" onClick={onEditTargets}>
            Review targets
          </button>
        ) : null}
        <small>{note}</small>
      </div>
    </figure>
  );
}
