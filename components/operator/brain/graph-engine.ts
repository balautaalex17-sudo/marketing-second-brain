import {
  forceLink,
  forceManyBody,
  forceSimulation,
  type Simulation,
  type SimulationNodeDatum,
} from "d3-force";
import type { BrainGraph, BrainNode } from "@/lib/operator/brain-graph";

type Point = SimulationNodeDatum & {
  id: string;
  data: BrainNode;
  x: number;
  y: number;
  degree: number;
  r: number;
};
type Edge = { source: Point; target: Point; conflict?: boolean };
type Camera = { x: number; y: number; k: number };
export type GraphAppearance = {
  dark: boolean;
  groups: boolean;
  nodeSize: number;
  links: number;
  labels: number;
};
export type GraphCallbacks = {
  select: (id: string) => void;
  hover: (node: BrainNode | null) => void;
  ready: () => void;
  zoom: (percent: number) => void;
};

/** Owns only canvas pixels and gestures. React owns the surrounding controls and records. */
export class BrainGraphEngine {
  private ctx: CanvasRenderingContext2D;
  private points: Point[] = [];
  private edges: Edge[] = [];
  private lookup = new Map<string, Point>();
  private adjacent = new Map<string, Set<string>>();
  private visible = new Set<string>();
  private shown: Point[] = [];
  private links: Edge[] = [];
  private selected: string | null = null;
  private hovered: string | null = null;
  private highlighted = new Set<string>();
  private appearance: GraphAppearance = {
    dark: false,
    groups: false,
    nodeSize: 1,
    links: 0.3,
    labels: 1,
  };
  private camera: Camera = { x: 0, y: 0, k: 1 };
  private target: Camera = { x: 0, y: 0, k: 1 };
  private width = 1000;
  private height = 650;
  private dpr = 1;
  private raf = 0;
  private lastFrame = 0;
  private disposed = false;
  private suspended = false;
  private graphKey = "";
  private viewKey = "";
  private version = 0;
  private loaded = false;
  private hoverAmount = 0;
  private lastZoom = 0;
  private drawFrames = 0;
  private totalDrawMs = 0;
  private velocity = { x: 0, y: 0 };
  private drag: {
    pointer: number;
    x: number;
    y: number;
    lastX: number;
    lastY: number;
    lastTime: number;
    camera: Camera;
    point?: Point;
    offsetX: number;
    offsetY: number;
    moved: boolean;
  } | null = null;
  private touches = new Map<number, { x: number; y: number }>();
  private pinch: { distance: number; x: number; y: number; camera: Camera } | null = null;
  private simulation: Simulation<Point, undefined> | null = null;
  private worker: Worker | null = null;
  private abort = new AbortController();
  private reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  private resizeObserver: ResizeObserver;
  private intersection: IntersectionObserver;
  constructor(
    private canvas: HTMLCanvasElement,
    private callbacks: GraphCallbacks,
  ) {
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw Error("Canvas rendering is unavailable");
    this.ctx = ctx;
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.intersection = new IntersectionObserver(([entry]) => {
      this.suspended = !entry.isIntersecting;
      if (this.suspended) this.pause();
      else this.invalidate();
    });
    this.intersection.observe(canvas);
    const signal = this.abort.signal;
    canvas.addEventListener("pointerdown", this.down, { signal });
    canvas.addEventListener("pointermove", this.move, { signal });
    canvas.addEventListener("pointerup", this.up, { signal });
    canvas.addEventListener("pointercancel", this.cancel, { signal });
    canvas.addEventListener(
      "pointerleave",
      () => {
        if (!this.drag) this.setHover(null);
      },
      { signal },
    );
    canvas.addEventListener("wheel", this.wheel, { passive: false, signal });
    canvas.addEventListener("keydown", this.key, { signal });
    canvas.addEventListener(
      "dblclick",
      (e) => {
        const p = this.eventPoint(e);
        this.zoomAt(1.5, p.x, p.y);
      },
      { signal },
    );
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) this.pause();
        else this.invalidate();
      },
      { signal },
    );
    this.reduced.addEventListener(
      "change",
      () => {
        if (this.reduced.matches) {
          this.camera = { ...this.target };
          this.velocity = { x: 0, y: 0 };
          this.simulation?.stop();
        }
        this.invalidate();
      },
      { signal },
    );
  }
  setCallbacks(callbacks: GraphCallbacks) {
    this.callbacks = callbacks;
  }
  setGraph(graph: BrainGraph) {
    const key = graph.nodes.map((n) => n.id).join("|") + graph.edges.map((e) => e.id).join("|");
    if (key === this.graphKey) {
      for (const n of graph.nodes) {
        const p = this.lookup.get(n.id);
        if (p) p.data = n;
      }
      this.invalidate();
      return;
    }
    this.graphKey = key;
    this.loaded = false;
    this.version++;
    this.simulation?.stop();
    this.worker?.terminate();
    this.adjacent = new Map(graph.nodes.map((n) => [n.id, new Set<string>()]));
    for (const e of graph.edges) {
      this.adjacent.get(e.source)?.add(e.target);
      this.adjacent.get(e.target)?.add(e.source);
    }
    this.points = graph.nodes.map((data, i) => {
      const degree = this.adjacent.get(data.id)?.size ?? 0;
      return {
        id: data.id,
        data,
        degree,
        r: Math.min(10, 1.8 + Math.sqrt(degree) * 0.8),
        x: Math.cos(i * 2.4) * Math.sqrt(i) * 14,
        y: Math.sin(i * 2.4) * Math.sqrt(i) * 14,
      };
    });
    this.lookup = new Map(this.points.map((n) => [n.id, n]));
    this.edges = graph.edges.map((e) => ({
      source: this.lookup.get(e.source)!,
      target: this.lookup.get(e.target)!,
      conflict: e.conflict,
    }));
    const finish = (nodes: { id: string; x: number; y: number }[]) => {
      if (this.disposed) return;
      for (const n of nodes) {
        const p = this.lookup.get(n.id);
        if (p) {
          p.x = n.x;
          p.y = n.y;
        }
      }
      this.loaded = true;
      this.rebuildView();
      this.fit(true);
      this.callbacks.ready();
      this.worker?.terminate();
      this.worker = null;
    };
    try {
      this.worker = new Worker(new URL("./graph-layout.worker.ts", import.meta.url));
      this.worker.onmessage = (e) => {
        if (e.data.version === this.version) finish(e.data.nodes);
      };
      this.worker.onerror = () => finish(this.fallbackLayout());
      this.worker.postMessage({
        version: this.version,
        nodes: this.points.map((n) => ({ id: n.id, degree: n.degree })),
        links: graph.edges.map((e) => ({ source: e.source, target: e.target })),
      });
    } catch {
      finish(this.fallbackLayout());
    }
  }
  private fallbackLayout() {
    // A usable deterministic fallback when worker creation is restricted.
    const simulation = forceSimulation(this.points)
      .stop()
      .force(
        "link",
        forceLink<Point, Edge>(this.edges.map((e) => ({ ...e })))
          .id((n) => n.id)
          .distance(45)
          .strength(0.42),
      )
      .force("charge", forceManyBody<Point>().strength(-48));
    simulation.tick(this.points.length > 650 ? 30 : 100);
    return this.points;
  }
  setView(visible: Set<string>, selected: string | null, highlighted: Set<string>) {
    const key = [...visible].join("|");
    const changed = key !== this.viewKey;
    this.viewKey = key;
    this.visible = visible;
    this.selected = selected;
    this.highlighted = highlighted;
    if (changed) {
      this.rebuildView();
      if (this.loaded) this.fit();
    }
    if (this.hovered && !visible.has(this.hovered)) this.setHover(null);
    this.invalidate();
  }
  setAppearance(appearance: GraphAppearance) {
    this.appearance = appearance;
    this.invalidate();
  }
  private rebuildView() {
    this.shown = this.points.filter((n) => this.visible.has(n.id));
    this.links = this.edges.filter(
      (e) => this.visible.has(e.source.id) && this.visible.has(e.target.id),
    );
    this.canvas.dataset.nodes = String(this.shown.length);
    this.canvas.dataset.links = String(this.links.length);
  }
  private resize() {
    const bounds = this.canvas.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) return;
    const oldW = this.width,
      oldH = this.height;
    this.width = bounds.width;
    this.height = bounds.height;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    if (this.loaded) {
      this.camera.x += (this.width - oldW) / 2;
      this.camera.y += (this.height - oldH) / 2;
      this.target = { ...this.camera };
    }
    this.invalidate();
  }
  fit(immediate = false) {
    if (!this.shown.length) return;
    const xs = this.shown.map((n) => n.x),
      ys = this.shown.map((n) => n.y);
    const left = Math.min(...xs),
      right = Math.max(...xs),
      top = Math.min(...ys),
      bottom = Math.max(...ys);
    const k = Math.max(
      0.1,
      Math.min(
        2,
        (this.width - 85) / Math.max(100, right - left + 40),
        (this.height - 100) / Math.max(100, bottom - top + 40),
      ),
    );
    this.target = {
      x: this.width / 2 - ((left + right) / 2) * k,
      y: this.height / 2 - ((top + bottom) / 2) * k,
      k,
    };
    this.velocity = { x: 0, y: 0 };
    if (immediate || this.reduced.matches) this.camera = { ...this.target };
    this.invalidate();
  }
  zoom(factor: number) {
    this.zoomAt(factor, this.width / 2, this.height / 2);
  }
  private zoomAt(factor: number, x: number, y: number) {
    const c = this.target,
      k = Math.max(0.1, Math.min(5, c.k * factor)),
      ratio = k / c.k;
    this.target = { k, x: x - (x - c.x) * ratio, y: y - (y - c.y) * ratio };
    this.velocity = { x: 0, y: 0 };
    if (this.reduced.matches) this.camera = { ...this.target };
    this.invalidate();
  }
  private eventPoint(e: { clientX: number; clientY: number }) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  private hit(x: number, y: number) {
    const c = this.camera,
      wx = (x - c.x) / c.k,
      wy = (y - c.y) / c.k;
    let closest: Point | undefined,
      min = Infinity;
    for (const p of this.shown) {
      const d = (p.x - wx) ** 2 + (p.y - wy) ** 2;
      if (d < Math.max(p.r * this.appearance.nodeSize + 3, 8 / c.k) ** 2 && d < min) {
        min = d;
        closest = p;
      }
    }
    return closest;
  }
  private setHover(id: string | null) {
    if (id === this.hovered) return;
    this.hovered = id;
    this.canvas.style.cursor = id ? "pointer" : "grab";
    this.callbacks.hover(id ? (this.lookup.get(id)?.data ?? null) : null);
    this.invalidate();
  }
  private down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    this.canvas.focus({ preventScroll: true });
    this.canvas.setPointerCapture(e.pointerId);
    const p = this.eventPoint(e);
    this.touches.set(e.pointerId, p);
    if (this.touches.size === 2) {
      const [a, b] = [...this.touches.values()];
      this.releaseNode();
      this.drag = null;
      this.pinch = {
        distance: Math.hypot(b.x - a.x, b.y - a.y),
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        camera: { ...this.camera },
      };
      return;
    }
    if (this.touches.size > 1) return;
    this.target = { ...this.camera };
    this.velocity = { x: 0, y: 0 };
    const point = this.hit(p.x, p.y);
    this.drag = {
      pointer: e.pointerId,
      x: p.x,
      y: p.y,
      lastX: p.x,
      lastY: p.y,
      lastTime: performance.now(),
      camera: { ...this.camera },
      point,
      offsetX: point ? point.x - (p.x - this.camera.x) / this.camera.k : 0,
      offsetY: point ? point.y - (p.y - this.camera.y) / this.camera.k : 0,
      moved: false,
    };
    this.canvas.style.cursor = point ? "grabbing" : "grab";
  };
  private move = (e: PointerEvent) => {
    const p = this.eventPoint(e);
    if (this.touches.has(e.pointerId)) this.touches.set(e.pointerId, p);
    if (this.pinch && this.touches.size === 2) {
      const [a, b] = [...this.touches.values()],
        start = this.pinch,
        ratio = Math.hypot(b.x - a.x, b.y - a.y) / Math.max(1, start.distance),
        k = Math.max(0.1, Math.min(5, start.camera.k * ratio));
      this.camera = {
        k,
        x: (a.x + b.x) / 2 - ((start.x - start.camera.x) * k) / start.camera.k,
        y: (a.y + b.y) / 2 - ((start.y - start.camera.y) * k) / start.camera.k,
      };
      this.target = { ...this.camera };
      this.invalidate();
      return;
    }
    const d = this.drag;
    if (!d) {
      this.setHover(this.hit(p.x, p.y)?.id ?? null);
      return;
    }
    if (d.pointer !== e.pointerId) return;
    const dx = p.x - d.x,
      dy = p.y - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
    if (!d.moved) return;
    if (d.point) {
      d.point.x = d.point.fx = (p.x - this.camera.x) / this.camera.k + d.offsetX;
      d.point.y = d.point.fy = (p.y - this.camera.y) / this.camera.k + d.offsetY;
      if (!this.reduced.matches && this.points.length <= 650) {
        if (!this.simulation)
          this.simulation = forceSimulation(this.points)
            .stop()
            .force(
              "link",
              forceLink<Point, Edge>(this.edges.map((e) => ({ ...e })))
                .id((n) => n.id)
                .distance(45)
                .strength(0.18),
            )
            .force("charge", forceManyBody<Point>().strength(-32))
            .alphaDecay(0.13)
            .velocityDecay(0.7)
            .on("tick", () => this.invalidate());
        this.simulation.alpha(0.06).restart();
      }
    } else {
      const now = performance.now(),
        dt = Math.max(8, now - d.lastTime);
      this.velocity = { x: ((p.x - d.lastX) / dt) * 16, y: ((p.y - d.lastY) / dt) * 16 };
      this.camera = { ...d.camera, x: d.camera.x + dx, y: d.camera.y + dy };
      this.target = { ...this.camera };
      d.lastTime = now;
      d.lastX = p.x;
      d.lastY = p.y;
    }
    this.invalidate();
  };
  private releaseNode() {
    if (this.drag?.point) {
      this.drag.point.fx = null;
      this.drag.point.fy = null;
    }
  }
  private up = (e: PointerEvent) => {
    const d = this.drag;
    this.touches.delete(e.pointerId);
    if (this.canvas.hasPointerCapture(e.pointerId)) this.canvas.releasePointerCapture(e.pointerId);
    if (this.pinch) {
      if (!this.touches.size) this.pinch = null;
      return;
    }
    if (!d || d.pointer !== e.pointerId) return;
    this.releaseNode();
    this.drag = null;
    if (!d.moved && d.point) this.callbacks.select(d.point.id);
    if (d.point || this.reduced.matches || performance.now() - d.lastTime > 70)
      this.velocity = { x: 0, y: 0 };
    this.canvas.style.cursor = this.hovered ? "pointer" : "grab";
    this.invalidate();
  };
  private cancel = (e: PointerEvent) => {
    this.touches.delete(e.pointerId);
    this.releaseNode();
    this.drag = null;
    this.pinch = null;
    this.velocity = { x: 0, y: 0 };
    this.simulation?.stop();
    this.invalidate();
  };
  private wheel = (e: WheelEvent) => {
    e.preventDefault();
    const p = this.eventPoint(e);
    this.zoomAt(Math.exp(-Math.max(-140, Math.min(140, e.deltaY)) * 0.002), p.x, p.y);
  };
  private key = (e: KeyboardEvent) => {
    if (["+", "=", "-", "Home", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key))
      e.preventDefault();
    if (e.key === "Home") this.fit();
    else if (e.key === "+" || e.key === "=") this.zoom(1.2);
    else if (e.key === "-") this.zoom(1 / 1.2);
    else if (e.key.startsWith("Arrow")) {
      const d = e.shiftKey ? 130 : 50;
      this.target = {
        ...this.target,
        x: this.target.x + (e.key === "ArrowLeft" ? d : e.key === "ArrowRight" ? -d : 0),
        y: this.target.y + (e.key === "ArrowUp" ? d : e.key === "ArrowDown" ? -d : 0),
      };
      if (this.reduced.matches) this.camera = { ...this.target };
      this.invalidate();
    }
  };
  private invalidate() {
    if (!this.raf && !this.disposed && !this.suspended && !document.hidden)
      this.raf = requestAnimationFrame(this.frame);
  }
  private frame = (time: number) => {
    this.raf = 0;
    const dt = Math.min(32, time - this.lastFrame || 16);
    this.lastFrame = time;
    if (!this.drag && !this.pinch && Math.abs(this.velocity.x) + Math.abs(this.velocity.y) > 0.15) {
      this.velocity.x *= 0.88;
      this.velocity.y *= 0.88;
      this.camera.x += this.velocity.x;
      this.camera.y += this.velocity.y;
      this.target = { ...this.camera };
    }
    const smoothing = this.reduced.matches ? 1 : 1 - Math.exp(-dt / 45);
    this.camera.x += (this.target.x - this.camera.x) * smoothing;
    this.camera.y += (this.target.y - this.camera.y) * smoothing;
    this.camera.k += (this.target.k - this.camera.k) * smoothing;
    const active =
      this.hovered || (this.selected && this.visible.has(this.selected)) || this.highlighted.size
        ? 1
        : 0;
    this.hoverAmount +=
      (active - this.hoverAmount) * (this.reduced.matches ? 1 : 1 - Math.exp(-dt / 65));
    const start = performance.now();
    this.draw();
    this.totalDrawMs += performance.now() - start;
    this.drawFrames++;
    // Compact diagnostics support real browser performance checks, with no visible debug UI.
    this.canvas.dataset.frames = String(this.drawFrames);
    this.canvas.dataset.drawMs = (this.totalDrawMs / this.drawFrames).toFixed(2);
    this.canvas.dataset.camera = `${this.camera.x.toFixed(2)},${this.camera.y.toFixed(2)},${this.camera.k.toFixed(4)}`;
    if (Math.round(this.camera.k * 100) !== this.lastZoom) {
      this.lastZoom = Math.round(this.camera.k * 100);
      this.callbacks.zoom(this.lastZoom);
    }
    if (
      Math.abs(this.target.x - this.camera.x) +
        Math.abs(this.target.y - this.camera.y) +
        Math.abs(this.target.k - this.camera.k) >
        0.04 ||
      Math.abs(active - this.hoverAmount) > 0.015 ||
      Math.abs(this.velocity.x) + Math.abs(this.velocity.y) > 0.15
    )
      this.invalidate();
  };
  private draw() {
    const ctx = this.ctx,
      { dark, nodeSize, groups, links: opacity, labels } = this.appearance,
      c = this.camera;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = dark ? "#1e1e1e" : "#f4f5f7";
    ctx.fillRect(0, 0, this.width, this.height);
    if (!this.loaded) return;
    const focus =
      this.hovered ?? (this.selected && this.visible.has(this.selected) ? this.selected : null);
    const neighbours = focus ? this.adjacent.get(focus) : undefined;
    const emphasized = (p: Point) =>
      this.highlighted.size
        ? this.highlighted.has(p.id)
        : p.id === focus || !!neighbours?.has(p.id);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(c.k, c.k);
    ctx.lineWidth = 0.65 / c.k;
    for (const strong of [false, true]) {
      ctx.beginPath();
      let any = false;
      for (const e of this.links) {
        const active = this.highlighted.size
          ? emphasized(e.source) && emphasized(e.target)
          : e.source.id === focus || e.target.id === focus;
        if (active !== strong) continue;
        ctx.moveTo(e.source.x, e.source.y);
        ctx.lineTo(e.target.x, e.target.y);
        any = true;
      }
      if (any) {
        ctx.strokeStyle = strong ? (dark ? "#a899ce" : "#84709f") : dark ? "#999b97" : "#a5a8ad";
        ctx.globalAlpha = strong ? 0.8 : opacity * (1 - this.hoverAmount * 0.83);
        ctx.stroke();
      }
    }
    const colours: Record<string, string> = {
      source: dark ? "#c2b5d9" : "#9282ad",
      metric: dark ? "#9eb9c2" : "#7c9eae",
      channel: dark ? "#a4bcb5" : "#7e9e95",
      issue: dark ? "#c7a69d" : "#b18478",
      learning: dark ? "#c9bad7" : "#a28dae",
    };
    for (const p of this.shown) {
      const sx = p.x * c.k + c.x,
        sy = p.y * c.k + c.y;
      if (sx < -15 || sx > this.width + 15 || sy < -15 || sy > this.height + 15) continue;
      const active = emphasized(p),
        r = p.r * nodeSize;
      ctx.globalAlpha = active ? 1 : 1 - this.hoverAmount * 0.8;
      ctx.fillStyle = active
        ? dark
          ? "#c5b4ea"
          : "#8b6cb3"
        : groups && colours[p.data.kind]
          ? colours[p.data.kind]
          : dark
            ? p.degree > 8
              ? "#c3c4bc"
              : "#abaea6"
            : p.degree > 8
              ? "#48545f"
              : "#7b8790";
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      if (p.data.missing) {
        ctx.globalAlpha *= 0.55;
      }
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    // Labels sit below nodes, fade with zoom, and use stable placement while the camera moves.
    const labelAlpha = Math.max(0, Math.min(1, (c.k - (1.15 - labels * 0.25)) / 0.5));
    const candidates = this.shown
      .filter(
        (p) =>
          p.id === focus ||
          (emphasized(p) && (focus || this.highlighted.size)) ||
          (labelAlpha > 0 && p.degree >= 4),
      )
      .sort((a, b) => (a.id === focus ? -1 : b.id === focus ? 1 : b.degree - a.degree));
    const boxes: { x: number; y: number; w: number; h: number }[] = [];
    ctx.font = `${this.width < 600 ? 10 : 11}px Operator, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const p of candidates) {
      const x = p.x * c.k + c.x,
        y = p.y * c.k + c.y + p.r * nodeSize * c.k + 6,
        active = emphasized(p);
      const label = p.data.title.length > 35 ? p.data.title.slice(0, 33) + "…" : p.data.title,
        w = ctx.measureText(label).width + 8;
      if (x - w / 2 < 10 || x + w / 2 > this.width - 10 || y < 10 || y > this.height - 40) continue;
      const b = { x: x - w / 2, y: y - 2, w, h: 16 };
      if (
        p.id !== focus &&
        boxes.some((a) => b.x < a.x + a.w && b.x + b.w > a.x && b.y < a.y + a.h && b.y + b.h > a.y)
      )
        continue;
      boxes.push(b);
      ctx.globalAlpha =
        p.id === focus ? 1 : active ? 0.85 : labelAlpha * (1 - this.hoverAmount * 0.9) * 0.72;
      ctx.lineWidth = 3;
      ctx.strokeStyle = dark ? "#1e1e1e" : "#f4f5f7";
      ctx.strokeText(label, x, y);
      ctx.fillStyle = active ? (dark ? "#d4c8eb" : "#70518e") : dark ? "#989b95" : "#777c75";
      ctx.fillText(label, x, y);
    }
    ctx.globalAlpha = 1;
  }
  private pause() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.simulation?.stop();
    this.velocity = { x: 0, y: 0 };
  }
  destroy() {
    this.disposed = true;
    this.pause();
    this.abort.abort();
    this.worker?.terminate();
    this.resizeObserver.disconnect();
    this.intersection.disconnect();
  }
}
