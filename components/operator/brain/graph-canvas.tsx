"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BrainGraphEngine, type GraphAppearance } from "./graph-engine";
import type { BrainGraph, BrainNode } from "@/lib/operator/brain-graph";

export function GraphCanvas({
  graph,
  visible,
  highlighted,
  selected,
  onSelect,
  appearance,
}: {
  graph: BrainGraph;
  visible: Set<string>;
  highlighted: Set<string>;
  selected: string | null;
  onSelect: (id: string) => void;
  appearance: GraphAppearance;
}) {
  const stage = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    engine = useRef<BrainGraphEngine | null>(null);
  const [ready, setReady] = useState(false),
    [failed, setFailed] = useState(false),
    [zoom, setZoom] = useState(100),
    [expanded, setExpanded] = useState(false),
    [hovered, setHovered] = useState<BrainNode | null>(null);
  const callbacks = useMemo(
    () => ({ select: onSelect, hover: setHovered, ready: () => setReady(true), zoom: setZoom }),
    [onSelect],
  );
  useEffect(() => {
    if (!canvas.current) return;
    let alive = true;
    try {
      engine.current = new BrainGraphEngine(canvas.current, {
        select: () => {},
        hover: setHovered,
        ready: () => setReady(true),
        zoom: setZoom,
      });
    } catch {
      queueMicrotask(() => {
        if (alive) setFailed(true);
      });
    }
    return () => {
      alive = false;
      engine.current?.destroy();
      engine.current = null;
    };
  }, []);
  useEffect(() => {
    engine.current?.setCallbacks(callbacks);
  }, [callbacks]);
  useEffect(() => {
    engine.current?.setGraph(graph);
  }, [graph]);
  useEffect(() => {
    engine.current?.setView(visible, selected, highlighted);
  }, [visible, selected, highlighted]);
  useEffect(() => {
    engine.current?.setAppearance(appearance);
  }, [appearance]);
  useEffect(() => {
    const change = () =>
      setExpanded(document.fullscreenElement === stage.current?.closest(".ng-shell"));
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  return (
    <div
      ref={stage}
      className="ng-stage ng-canvas-stage"
      data-expanded={expanded}
      data-dark={appearance.dark}
      data-ready={ready}
    >
      <canvas
        ref={canvas}
        className="ng-canvas"
        tabIndex={0}
        role="img"
        aria-label="Interactive knowledge graph. Drag to move, scroll to zoom. Use List for keyboard access to every record."
      />
      {(!ready || failed) && (
        <div className="ng-canvas-message" role="status">
          {failed ? "Graph unavailable. Your records are available in List." : "Loading graph…"}
        </div>
      )}
      {ready && !visible.size && <div className="ng-canvas-message">No matching records</div>}
      <div className="ng-canvas-hint" aria-live="polite">
        {hovered ? (
          <>
            <strong>{hovered.title}</strong>
            <span>{hovered.status}</span>
          </>
        ) : (
          <span>Drag to move · Scroll to zoom</span>
        )}
      </div>
      <div className="ng-camera-tools">
        <button aria-label="Zoom out" onClick={() => engine.current?.zoom(1 / 1.25)}>
          −
        </button>
        <span aria-label="Graph zoom">{zoom}%</span>
        <button aria-label="Zoom in" onClick={() => engine.current?.zoom(1.25)}>
          +
        </button>
        <button aria-label="Fit graph" onClick={() => engine.current?.fit()}>
          Fit
        </button>
        <button
          hidden={expanded}
          aria-label="Expand graph"
          onClick={async () => {
            try {
              if (document.fullscreenElement) await document.exitFullscreen();
              else await stage.current?.closest(".ng-shell")?.requestFullscreen();
            } catch {
              engine.current?.fit();
            }
          }}
        >
          ⤢
        </button>
      </div>
    </div>
  );
}
