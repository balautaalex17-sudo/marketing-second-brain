"use client";
import { useEffect, useMemo, useState } from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  useNodesInitialized,
  useReactFlow,
  useStore,
  Controls,
  Handle,
  MarkerType,
  Position,
  type NodeProps,
  type Node,
  type Connection,
  type EdgeChange,
  type NodeChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { ChevronDown, ChevronRight, GitBranch, Scan, X } from "lucide-react";
import { hasCycle, type ResearchBranch, type Investigation } from "@/lib/research-studio/model";
import { branchReadiness } from "@/lib/research-studio/presentation";
import { Status, Button } from "./primitives";
type ResearchNode = Node<{
  branch: ResearchBranch;
  collapse: () => void;
  collapsed: boolean;
  hasChildren: boolean;
  readiness: ReturnType<typeof branchReadiness>;
}>;
function ResearchNodeView({ data, selected }: NodeProps<ResearchNode>) {
  return (
    <div className={`st-map-node ${selected ? "selected" : ""}`}>
      <Handle type="target" position={Position.Top} />
      <div>
        <strong>{data.branch.title}</strong>
        {data.hasChildren && (
          <button
            className="nodrag nopan"
            aria-label={`${data.collapsed ? "Expand" : "Collapse"} map branch`}
            onClick={(e) => {
              e.stopPropagation();
              data.collapse();
            }}
          >
            {data.collapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
          </button>
        )}
      </div>
      <p>{data.branch.question || "Research question needed"}</p>
      <div className="st-map-node-meta">
        <span>
          {data.readiness.questionCount} questions · {data.readiness.assigned.length}{" "}
          {data.readiness.assigned.length === 1 ? "source" : "sources"}
        </span>
        <Status value={data.readiness.status} />
      </div>
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}
const nodeTypes = { research: ResearchNodeView };
type MapProps = {
  branches: ResearchBranch[];
  item: Investigation;
  selectedId: string;
  select: (id: string) => void;
  connect: (branchId: string, prerequisiteId: string) => void;
  removeDependency: (branchId: string, prerequisiteId: string) => void;
};
function FitLayout({ layoutKey }: { layoutKey: string }) {
  const initialized = useNodesInitialized();
  const size = useStore((state) => `${state.width}:${state.height}`);
  const { fitView } = useReactFlow();
  useEffect(() => {
    if (!initialized) return;
    const frame = requestAnimationFrame(() => {
      void fitView({ padding: 0.07, duration: 0 });
    });
    return () => cancelAnimationFrame(frame);
  }, [initialized, layoutKey, fitView, size]);
  return null;
}
export default function PlanMap(props: MapProps) {
  return (
    <ReactFlowProvider>
      <PlanMapCanvas {...props} />
    </ReactFlowProvider>
  );
}
function PlanMapCanvas({
  branches,
  item,
  selectedId,
  select,
  connect,
  removeDependency,
}: MapProps) {
  const { fitView } = useReactFlow();
  const canvasWidth = useStore((state) => state.width);
  const [collapsed, setCollapsed] = useState<string[]>([]),
    [error, setError] = useState(""),
    [selectedEdges, setSelectedEdges] = useState<string[]>([]),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [heights, setHeights] = useState<Record<string, number>>({});
  const nodes = useMemo<ResearchNode[]>(() => {
    const hidden = (b: ResearchBranch): boolean =>
      !!b.parentId &&
      (collapsed.includes(b.parentId) || !!branches.find((x) => x.id === b.parentId && hidden(x)));
    const depth = (b: ResearchBranch, seen = new Set<string>()): number => {
      if (seen.has(b.id)) return 0;
      seen.add(b.id);
      const prereqs = [...b.prerequisites, ...(b.parentId ? [b.parentId] : [])];
      return prereqs.length
        ? Math.max(
            ...prereqs.map((id) => {
              const p = branches.find((x) => x.id === id);
              return p ? depth(p, new Set(seen)) + 1 : 0;
            }),
          )
        : 0;
    };
    const visible = branches.filter((b) => !hidden(b));
    const levels = new Map<number, ResearchBranch[]>();
    visible.forEach((b) => {
      const d = depth(b);
      levels.set(d, [...(levels.get(d) || []), b]);
    });
    const capacity = Math.max(1, Math.min(3, Math.floor(((canvasWidth || 680) + 28) / 328)));
    const maxColumns = Math.min(
      capacity,
      Math.max(1, ...[...levels.values()].map((level) => level.length)),
    );
    const offsets: Record<number, number> = {};
    const rowOffsets: Record<string, number> = {};
    let y = 0;
    [...levels.keys()]
      .sort((a, b) => a - b)
      .forEach((d) => {
        offsets[d] = y;
        const level = levels.get(d)!;
        for (let row = 0; row < Math.ceil(level.length / maxColumns); row++) {
          rowOffsets[`${d}:${row}`] = y - offsets[d];
          y +=
            Math.max(
              ...level
                .slice(row * maxColumns, (row + 1) * maxColumns)
                .map((b) => heights[b.id] || 105 + Math.ceil(b.question.length / 40) * 20),
            ) + 30;
        }
      });
    return visible.map((b) => {
      const d = depth(b),
        level = levels.get(d)!,
        index = level.findIndex((node) => node.id === b.id),
        row = Math.floor(index / maxColumns),
        rowCount = Math.min(maxColumns, level.length - row * maxColumns),
        x = index % maxColumns;
      return {
        id: b.id,
        type: "research",
        deletable: false,
        selected: b.id === selectedId,
        position: {
          x: ((maxColumns - rowCount) / 2 + x) * 328,
          y: offsets[d] + rowOffsets[`${d}:${row}`],
        },
        data: {
          branch: b,
          readiness: branchReadiness(item, b),
          collapsed: collapsed.includes(b.id),
          hasChildren: branches.some((x) => x.parentId === b.id),
          collapse: () =>
            setCollapsed((ids) =>
              ids.includes(b.id) ? ids.filter((id) => id !== b.id) : [...ids, b.id],
            ),
        },
      };
    });
  }, [branches, item, collapsed, selectedId, heights, canvasWidth]);
  const layoutKey = nodes
    .map((n) => `${n.id}:${n.position.x}:${n.position.y}:${heights[n.id] || 0}`)
    .join("|");
  const measureNodes = (changes: NodeChange<ResearchNode>[]) => {
    const measured = changes.filter((change) => change.type === "dimensions" && change.dimensions);
    if (!measured.length) return;
    setHeights((previous) => {
      const next = { ...previous };
      let changed = false;
      measured.forEach((change) => {
        if (
          change.type === "dimensions" &&
          change.dimensions &&
          next[change.id] !== change.dimensions.height
        ) {
          next[change.id] = change.dimensions.height;
          changed = true;
        }
      });
      return changed ? next : previous;
    });
  };
  const shown = new Set(nodes.map((n) => n.id));
  const edges = branches
    .flatMap((b) =>
      b.prerequisites.map((p) => ({
        id: `${p}:${b.id}`,
        source: p,
        target: b.id,
        selected: selectedEdges.includes(`${p}:${b.id}`),
        deletable: true,
        data: { relationship: "dependency" },
        ariaLabel: `${b.title} requires ${branches.find((branch) => branch.id === p)?.title || p}`,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: b.id === selectedId || p === selectedId ? "#426483" : "#b4b7be",
          width: 18,
          height: 18,
        },
        style: {
          stroke: b.id === selectedId || p === selectedId ? "#426483" : "#b4b7be",
          strokeWidth: b.id === selectedId || p === selectedId ? 2 : 1,
        },
      })),
    )
    .filter((e) => shown.has(e.source) && shown.has(e.target));
  const hierarchy = branches
    .filter((b) => b.parentId && shown.has(b.id) && shown.has(b.parentId))
    .map((b) => ({
      id: `parent:${b.id}`,
      source: b.parentId!,
      target: b.id,
      deletable: false,
      selectable: false,
      data: { relationship: "hierarchy" },
      label: "sub-branch",
      style: { stroke: "#b4b7be", strokeDasharray: "4 4" },
    }));
  const selected = branches.find((b) => b.id === selectedId);
  const valid = (connection: Connection | { source: string; target: string }) => {
    const okay =
      !!connection.source &&
      !!connection.target &&
      !branches
        .find((b) => b.id === connection.target)
        ?.prerequisites.includes(connection.source) &&
      !hasCycle(branches, connection.target, connection.source);
    return okay;
  };
  const addDependency = (source: string, target: string) => {
    if (!valid({ source, target })) {
      setError(
        "Invalid dependency. Choose two different branches without a duplicate or circular dependency.",
      );
      return;
    }
    try {
      connect(target, source);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const changeEdges = (changes: EdgeChange[]) =>
    setSelectedEdges((previous) => {
      let ids = [...previous];
      for (const change of changes)
        if (change.type === "select")
          ids = change.selected
            ? [...new Set([...ids, change.id])]
            : ids.filter((id) => id !== change.id);
      return ids;
    });
  return (
    <div className="st-map">
      <div className="st-map-caption">
        <div className="st-map-heading">
          <span>
            <GitBranch size={16} />
            Dependencies
          </span>
          <Button
            onClick={() => {
              void fitView({ padding: 0.07, duration: 0 });
            }}
          >
            <Scan size={14} />
            Fit view
          </Button>
        </div>
        <div>
          <p>
            {branches.length} branches · {edges.length}{" "}
            {edges.length === 1 ? "prerequisite" : "prerequisites"}
          </p>
          <p>A → B means B requires A. Dashed lines show child branches.</p>
        </div>
      </div>
      {error && (
        <div role="alert" className="st-inline-error">
          {error}
        </div>
      )}
      <ReactFlow
        nodes={nodes}
        edges={[...edges, ...hierarchy]}
        nodeTypes={nodeTypes}
        nodesDraggable={false}
        onNodesChange={measureNodes}
        minZoom={0.25}
        maxZoom={1.4}
        onNodeClick={(_, node) => select(node.id)}
        isValidConnection={valid}
        onConnect={(c) => addDependency(c.source!, c.target!)}
        onEdgesChange={changeEdges}
        onConnectEnd={(_, state) => {
          if (!state.isValid && state.toNode)
            setError(
              "Invalid dependency. Self references and circular dependencies are not allowed.",
            );
        }}
        onEdgesDelete={(edges) =>
          edges
            .filter((e) => e.data?.relationship === "dependency")
            .forEach((e) => removeDependency(e.target, e.source))
        }
        proOptions={{ hideAttribution: false }}
      >
        <FitLayout layoutKey={layoutKey} />
        <Controls showInteractive={false} />
      </ReactFlow>
      <div className="st-map-footer">
        <div className="st-map-selection">
          <strong>{selected?.title || "Select a branch"}</strong>
          <span>
            {selected?.prerequisites.length
              ? `${selected.prerequisites.length} ${selected.prerequisites.length === 1 ? "prerequisite" : "prerequisites"}`
              : "Independent branch"}
          </span>
          {selected?.prerequisites.map((id) => (
            <button
              key={id}
              aria-label={`Remove dependency of ${selected.title} on ${branches.find((b) => b.id === id)?.title}`}
              onClick={() => removeDependency(selected.id, id)}
            >
              {branches.find((b) => b.id === id)?.title}
              <X size={12} />
            </button>
          ))}
        </div>
        <details className="st-map-connection-editor">
          <summary>
            Edit dependencies
            <ChevronDown size={13} />
          </summary>
          <div>
            <select
              aria-label="Prerequisite branch"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            >
              <option value="">Prerequisite branch</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </select>
            <select
              aria-label="Dependent branch"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            >
              <option value="">Dependent branch</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </select>
            <Button disabled={!from || !to} onClick={() => addDependency(from, to)}>
              Add dependency
            </Button>
          </div>
          <p>
            Connect graph handles, or use these controls. Select a prerequisite line and press
            Delete to remove it.
          </p>
        </details>
      </div>
    </div>
  );
}
