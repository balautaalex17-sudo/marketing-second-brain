"use client";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { forceCollide, forceSimulation, forceX, forceY, type SimulationNodeDatum } from "d3-force";
import {
  relatedIds,
  weakRecord,
  type IntelEdge,
  type IntelRecord,
} from "@/lib/operator/intelligence";
import { Button, Empty } from "./primitives";

const kinds = [
  "knowledge",
  "assumption",
  "evidence",
  "decision",
  "experiment",
  "result",
  "learning",
];
const domains = [
  { name: "Audience", x: 230, y: 210 },
  { name: "Product", x: 705, y: 190 },
  { name: "Acquisition", x: 200, y: 530 },
  { name: "Pricing", x: 585, y: 490 },
  { name: "Retention", x: 940, y: 460 },
];
function lines(text: string, max = 25) {
  const output = [""];
  for (const word of text.split(" ")) {
    if ((output[output.length - 1] + word).length > max && output[output.length - 1])
      output.push(word);
    else output[output.length - 1] += `${output[output.length - 1] ? " " : ""}${word}`;
  }
  return output
    .slice(0, 3)
    .map((line, index) => (index === 2 && output.length > 3 ? `${line}…` : line));
}
export function IntelligenceGraph({
  records,
  edges,
  selected,
  onSelect,
  focused = false,
  weak = false,
  kind = "All",
  query = "",
  local = false,
}: {
  records: IntelRecord[];
  edges: IntelEdge[];
  selected: string | null;
  onSelect: (id: string) => void;
  focused?: boolean;
  weak?: boolean;
  kind?: string;
  query?: string;
  local?: boolean;
}) {
  const marker = useId().replaceAll(":", "");
  const stage = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  const [fitOverview, setFitOverview] = useState(false);
  const [browseNodes, setBrowseNodes] = useState(false);
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setNarrow(entry.contentRect.width < 600));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const [camera, setCamera] = useState({ x: 0, y: 0, zoom: 1 });
  const drag = useRef<{ x: number; y: number; originX: number; originY: number } | null>(null);
  const connected = useMemo(() => relatedIds(selected, edges), [selected, edges]);
  const candidates = useMemo(
    () => records.filter((item) => item.kind !== "gap" && item.status !== "Archived"),
    [records],
  );
  const layout = useMemo(() => {
    if (local) {
      const center = candidates.find((item) => item.id === selected);
      const neighbors = candidates.filter((item) => item.id !== selected && connected.has(item.id));
      if (!center) return [];
      return [
        { ...center, x: 410, y: 280 },
        ...neighbors.map((item, index) => ({
          ...item,
          x: index % 2 === 0 ? 125 : 690,
          y: 105 + Math.floor(index / 2) * 140,
        })),
      ];
    }
    const nodes = candidates.map((item, index) => {
      const domain =
        domains.find((entry) => entry.name === item.category) ?? domains[index % domains.length];
      return {
        ...item,
        x: item.position?.[0] ?? domain.x + Math.cos(index * 2.4) * 110,
        y: item.position?.[1] ?? domain.y + Math.sin(index * 2.4) * 75,
        anchorX: domain.x,
        anchorY: domain.y,
      };
    });
    if (nodes.every((node) => node.position)) return nodes;
    type Node = (typeof nodes)[number] & SimulationNodeDatum;
    const simulation = forceSimulation<Node>(nodes)
      .stop()
      .force("x", forceX<Node>((node) => node.anchorX).strength(0.1))
      .force("y", forceY<Node>((node) => node.anchorY).strength(0.15))
      .force("collision", forceCollide<Node>(73));
    simulation.tick(160);
    return nodes.map((node) => ({
      ...node,
      x: Math.min(1010, Math.max(100, node.x)),
      y: Math.min(610, Math.max(80, node.y)),
    }));
  }, [candidates, selected, connected, local]);
  const displayed = layout.filter(
    (item) =>
      (!focused || connected.has(item.id)) &&
      (kind === "All" || item.kind === kind.toLowerCase()) &&
      (!query || `${item.title} ${item.description}`.toLowerCase().includes(query.toLowerCase())),
  );
  const ids = new Set(displayed.map((item) => item.id));
  const displayedEdges = edges.filter((edge) => ids.has(edge.from) && ids.has(edge.to));
  const isActive = (item: IntelRecord) =>
    weak ? weakRecord(item) : !selected || connected.has(item.id);
  const changeZoom = (factor: number) =>
    setCamera((value) => ({ ...value, zoom: Math.max(0.55, Math.min(6, value.zoom * factor)) }));
  const worldWidth = local ? 820 : 1120;
  const worldHeight = local ? Math.max(480, Math.ceil((layout.length - 1) / 2) * 140 + 80) : 690;
  const cameraWidth = narrow && !fitOverview ? 440 : worldWidth;
  const cameraHeight = narrow && !fitOverview ? 480 : worldHeight;
  const cameraLeft = (worldWidth - cameraWidth) / 2;
  const cameraTop = (worldHeight - cameraHeight) / 2;
  return (
    <div
      ref={stage}
      className={`in-graph ${local ? "in-graph-local" : ""} ${narrow ? "in-graph-narrow" : ""}`}
    >
      <div className="in-graph-controls">
        {narrow && (
          <Button
            icon={browseNodes ? "graph" : "list"}
            aria-label={browseNodes ? "Show map" : "Browse graph nodes"}
            onClick={() => setBrowseNodes(!browseNodes)}
          />
        )}
        <Button icon="plus" aria-label="Zoom in" onClick={() => changeZoom(1.2)} />
        <Button icon="minus" aria-label="Zoom out" onClick={() => changeZoom(1 / 1.2)} />
        <Button
          icon="fit"
          aria-label="Fit graph"
          onClick={() => {
            setFitOverview(true);
            setCamera({ x: 0, y: 0, zoom: 1 });
          }}
        />
        <span aria-live="polite">{Math.round(camera.zoom * 100)}%</span>
      </div>
      {!local && !browseNodes && (
        <div className="in-legend" aria-label="Node types">
          {kinds.map((name) => (
            <span key={name}>
              <i className={`in-dot in-dot-${name}`} />
              {name}
            </span>
          ))}
        </div>
      )}
      {narrow && browseNodes ? (
        <div className="in-graph-node-list" aria-label="Graph records">
          {displayed.map((item) => (
            <button
              key={item.id}
              onClick={() => onSelect(item.id)}
              aria-pressed={selected === item.id}
            >
              <i className={`in-dot in-dot-${item.kind}`} />
              <span>
                <strong>{item.title}</strong>
                <small>
                  {item.kind} · {item.category}
                </small>
              </span>
            </button>
          ))}
          {!displayed.length && <Empty />}
        </div>
      ) : !displayed.length ? (
        <Empty title="No relationships to display">
          Choose a different filter or add records with traceable evidence.
        </Empty>
      ) : (
        <svg
          className="in-graph-svg"
          role="group"
          aria-label={local ? "Assumption relationships" : "Business intelligence graph"}
          viewBox={`${cameraLeft} ${cameraTop} ${cameraWidth} ${cameraHeight}`}
          onPointerDown={(event) => {
            if ((event.target as Element).closest("[data-node]")) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = {
              x: event.clientX,
              y: event.clientY,
              originX: camera.x,
              originY: camera.y,
            };
          }}
          onPointerMove={(event) => {
            if (!drag.current) return;
            const scale = cameraWidth / event.currentTarget.getBoundingClientRect().width;
            setCamera((current) => ({
              ...current,
              x: drag.current!.originX + (event.clientX - drag.current!.x) * scale,
              y: drag.current!.originY + (event.clientY - drag.current!.y) * scale,
            }));
          }}
          onPointerUp={() => {
            drag.current = null;
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
        >
          <defs>
            <marker
              id={marker}
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M0 0 10 5 0 10" fill="context-stroke" />
            </marker>
          </defs>
          <g
            transform={`translate(${camera.x + (local ? 410 : 560) * (1 - camera.zoom)} ${camera.y + (local ? 250 : 345) * (1 - camera.zoom)}) scale(${camera.zoom})`}
          >
            {!local &&
              domains.map((domain) => (
                <g key={domain.name} className="in-domain">
                  <ellipse cx={domain.x} cy={domain.y} rx="160" ry="125" />
                  <text x={domain.x - 55} y={domain.y - 135}>
                    {domain.name}
                  </text>
                </g>
              ))}
            {displayedEdges.map((edge) => {
              const from = displayed.find((item) => item.id === edge.from)!;
              const to = displayed.find((item) => item.id === edge.to)!;
              const active = isActive(from) && isActive(to);
              const dx = to.x - from.x,
                dy = to.y - from.y,
                length = Math.hypot(dx, dy) || 1;
              const targetIsCard = local || ["decision", "experiment", "result"].includes(to.kind);
              const targetPadding = targetIsCard
                ? Math.min(
                    99 / Math.max(Math.abs(dx / length), 0.001),
                    39 / Math.max(Math.abs(dy / length), 0.001),
                  )
                : 11;
              const x2 = to.x - (dx / length) * targetPadding,
                y2 = to.y - (dy / length) * targetPadding;
              return (
                <g
                  key={`${edge.from}-${edge.to}`}
                  className={`in-edge ${active ? "is-active" : "is-faded"}`}
                >
                  <line x1={from.x} y1={from.y} x2={x2} y2={y2} markerEnd={`url(#${marker})`} />
                  {local && (
                    <text x={(from.x + x2) / 2} y={(from.y + y2) / 2 - 9} textAnchor="middle">
                      {edge.label}
                    </text>
                  )}
                </g>
              );
            })}
            {displayed.map((item) => {
              const card = local || ["decision", "experiment", "result"].includes(item.kind);
              const labelLeft = !card && item.x > 900;
              const text = lines(item.graphLabel ?? item.title, local ? 19 : card ? 22 : 20);
              return (
                <g
                  key={item.id}
                  data-node={item.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`${item.kind}: ${item.title}`}
                  aria-pressed={selected === item.id}
                  transform={`translate(${item.x} ${item.y})`}
                  className={`in-node in-node-${item.kind} ${selected === item.id ? "is-selected" : ""} ${isActive(item) ? "" : "is-faded"} ${weak && weakRecord(item) ? "is-weak" : ""}`}
                  onClick={() => onSelect(item.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onSelect(item.id);
                    }
                  }}
                >
                  <title>{item.title}</title>
                  <rect
                    className="in-node-hit"
                    x={card ? -94 : labelLeft ? -160 : -12}
                    y={card ? -34 : -18}
                    width={card ? 188 : 172}
                    height={card ? 68 : 68}
                    rx="7"
                  />
                  {card && (
                    <rect className="in-node-card" x="-94" y="-34" width="188" height="68" rx="7" />
                  )}
                  <circle cx={card ? -76 : 0} cy={card ? -12 : 0} r={card ? 6 : 6.5} />
                  <text
                    x={card ? -61 : labelLeft ? -14 : 14}
                    y={card ? -10 : -2}
                    textAnchor={labelLeft ? "end" : "start"}
                  >
                    {text.map((line, index) => (
                      <tspan
                        key={index}
                        x={card ? -61 : labelLeft ? -14 : 14}
                        dy={index === 0 ? 0 : 16}
                      >
                        {line}
                      </tspan>
                    ))}
                  </text>
                  {local && (
                    <text className="in-node-type" x="-61" y="26">
                      {item.kind}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      )}
      <div className="in-graph-caption">
        <span>
          {displayed.length} nodes · {displayedEdges.length} relationships
        </span>
        <span>
          {narrow ? "Drag to explore · Fit for full map" : "Drag to pan · Select to inspect"}
        </span>
      </div>
    </div>
  );
}
