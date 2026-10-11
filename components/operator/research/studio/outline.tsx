"use client";
import { useState } from "react";
import { ContextMenu, DropdownMenu } from "radix-ui";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronRight, Ellipsis, GripVertical, Plus, Search } from "lucide-react";
import { TreeProvider, TreeView, TreeNode } from "@/components/ui/kibo-tree";
import { deleteBranch, newBranch, uid, type ResearchBranch } from "@/lib/research-studio/model";
import { branchReadiness } from "@/lib/research-studio/presentation";
import { useStudio } from "./context";
import { Button } from "./primitives";
import { ResearchStatus } from "./research-status";
import { branchResearchStatus } from "@/lib/research-studio/status";
function OutlineNode({
  branch,
  children,
  select,
  selected,
  toggle,
  expanded,
  action,
  readiness,
}: {
  branch: ResearchBranch;
  children: React.ReactNode;
  select: () => void;
  selected: boolean;
  toggle: () => void;
  expanded: boolean;
  action: (value: string) => void;
  readiness: ReturnType<typeof branchReadiness>;
}) {
  const { setNodeRef, transform, transition, attributes, listeners, isDragging } = useSortable({
    id: branch.id,
  });
  const menu = [
    "Rename",
    "Add question",
    "Add child branch",
    "Duplicate",
    "Move up",
    "Move down",
    "Delete",
  ];
  const status = branchResearchStatus(readiness, branch.status === "Blocked");
  const actions = (
    <>
      {menu.map((m) => (
        <DropdownMenu.Item key={m} className="st-menu-item" onSelect={() => action(m)}>
          {m}
        </DropdownMenu.Item>
      ))}
    </>
  );
  return (
    <div
      ref={setNodeRef}
      className={isDragging ? "st-tree-dragging" : undefined}
      style={{ transform: CSS.Transform.toString(transform), transition: transition }}
    >
      <ContextMenu.Root>
        <ContextMenu.Trigger asChild>
          <TreeNode nodeId={branch.id} className={`st-tree-node ${selected ? "selected" : ""}`}>
            <div
              className="st-tree-row"
              role="treeitem"
              aria-selected={selected}
              aria-expanded={children ? expanded : undefined}
            >
              <button
                className="st-tree-toggle"
                aria-label={`${expanded ? "Collapse" : "Expand"} ${branch.title}`}
                disabled={!children}
                onClick={toggle}
              >
                <ChevronRight
                  size={12}
                  style={{ transform: expanded ? "rotate(90deg)" : undefined }}
                />
              </button>
              <button className="st-tree-select" onClick={select} title={readiness.label}>
                <span className="st-tree-copy">
                  <strong>{branch.title}</strong>
                  <small>
                    {readiness.questionCount} questions · {readiness.assigned.length}{" "}
                    {readiness.assigned.length === 1 ? "source" : "sources"}
                  </small>
                  <ResearchStatus
                    state={status.state}
                    label={status.label}
                    variant="emphasized"
                    compact
                  />
                </span>
              </button>
              <button
                aria-label={`Reorder ${branch.title}`}
                className="st-drag"
                {...attributes}
                {...listeners}
              >
                <GripVertical size={12} />
              </button>
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <button aria-label={`Actions for ${branch.title}`}>
                    <Ellipsis size={14} />
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content className="st-menu">{actions}</DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            </div>
            {expanded && children && (
              <div className="st-tree-children" role="group">
                {children}
              </div>
            )}
          </TreeNode>
        </ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Content className="st-menu">
            {menu.map((m) => (
              <ContextMenu.Item key={m} className="st-menu-item" onSelect={() => action(m)}>
                {m}
              </ContextMenu.Item>
            ))}
          </ContextMenu.Content>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    </div>
  );
}
export function ResearchOutline({
  selectedId,
  select,
}: {
  selectedId: string;
  select: (id: string) => void;
}) {
  const { item, workspace, store } = useStudio();
  const [query, setQuery] = useState("");
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  if (!item) return null;
  const branches = item.plan.branches;
  const modify = (label: string, fn: (branches: ResearchBranch[]) => void) =>
    store.change(item.id, label, (next) => fn(next.plan.branches));
  const action = (b: ResearchBranch, action: string) => {
    try {
      if (action === "Rename") {
        select(b.id);
        requestAnimationFrame(() =>
          document.querySelector<HTMLInputElement>('input[aria-label="Branch title"]')?.focus(),
        );
      }
      if (action === "Add question") {
        modify("Add question", (branches) =>
          branches.find((x) => x.id === b.id)!.questions.push({ id: uid(), text: "", notes: "" }),
        );
        select(b.id);
      }
      if (action === "Add child branch") {
        const child = newBranch("New child branch", item.protocol, b.id);
        modify("Add child branch", (list) => list.push(child));
        store.preferences({ expanded: [...new Set([...workspace.preferences.expanded, b.id])] });
        select(child.id);
      }
      if (action === "Duplicate") {
        const copy = structuredClone(b);
        copy.id = uid();
        copy.title += " copy";
        copy.questions = copy.questions.map((q) => ({ ...q, id: uid() }));
        modify("Duplicate branch", (list) =>
          list.splice(list.findIndex((x) => x.id === b.id) + 1, 0, copy),
        );
        select(copy.id);
      }
      if (action === "Delete")
        store.change(item.id, "Delete branch and descendants", (next) => deleteBranch(next, b.id));
      if (/Move/.test(action))
        modify(action, (list) => {
          const siblings = list.filter((x) => x.parentId === b.parentId),
            at = siblings.findIndex((x) => x.id === b.id),
            other = siblings[at + (action === "Move up" ? -1 : 1)];
          if (other) {
            const i = list.findIndex((x) => x.id === b.id),
              j = list.findIndex((x) => x.id === other.id);
            [list[i], list[j]] = [list[j], list[i]];
          }
        });
    } catch (error) {
      window.dispatchEvent(new CustomEvent("studio-error", { detail: (error as Error).message }));
    }
  };
  const reorder = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = branches.findIndex((b) => b.id === active.id),
      to = branches.findIndex((b) => b.id === over.id);
    if (from < 0 || to < 0) return;
    if (branches[from].parentId !== branches[to].parentId) {
      window.dispatchEvent(
        new CustomEvent("studio-error", {
          detail:
            "Reorder within the same parent. Change the parent in branch settings to move between groups.",
        }),
      );
      return;
    }
    store.change(item.id, "Reorder research outline", (next) => {
      next.plan.branches = arrayMove(next.plan.branches, from, to);
    });
  };
  const matches = (branch: ResearchBranch): boolean =>
    [branch.title, branch.question, ...branch.questions.map((question) => question.text)]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()) ||
    branches.filter((child) => child.parentId === branch.id).some(matches);
  const render = (parentId: string | null): React.ReactNode =>
    branches
      .filter((b) => b.parentId === parentId)
      .filter((branch) => !query || matches(branch))
      .map((b) => {
        const hasChildren =
            branches.some((child) => child.parentId === b.id) || b.questions.length > 0,
          expanded = workspace.preferences.expanded.includes(b.id) || !!query;
        return (
          <OutlineNode
            key={b.id}
            branch={b}
            readiness={branchReadiness(item, b)}
            selected={b.id === selectedId}
            select={() => select(b.id)}
            expanded={expanded}
            toggle={() =>
              store.preferences({
                expanded: expanded
                  ? workspace.preferences.expanded.filter((id) => id !== b.id)
                  : [...workspace.preferences.expanded, b.id],
              })
            }
            action={(a) => action(b, a)}
          >
            {hasChildren ? (
              <>
                {b.questions.map((q, index) => (
                  <button
                    key={q.id}
                    className="st-tree-question"
                    onClick={() => {
                      select(b.id);
                      requestAnimationFrame(() =>
                        document
                          .querySelector<HTMLTextAreaElement>(
                            `textarea[aria-label="Subquestion ${index + 1}"]`,
                          )
                          ?.focus(),
                      );
                    }}
                    title={q.text}
                  >
                    {q.text || "Untitled question"}
                  </button>
                ))}
                {render(b.id)}
              </>
            ) : null}
          </OutlineNode>
        );
      });
  return (
    <aside className="st-outline">
      <header>
        <h2>Research outline</h2>
        <span title={`${branches.length} branches in total, including children`}>
          {branches.filter((b) => !b.parentId).length} main
          {branches.some((b) => b.parentId)
            ? ` · ${branches.filter((b) => b.parentId).length} nested`
            : ""}
        </span>
      </header>
      <label className="st-outline-search">
        <Search size={13} />
        <input
          aria-label="Search research outline"
          value={query}
          placeholder="Find a question…"
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div className="st-tree-scroll">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={reorder}>
          <SortableContext items={branches.map((b) => b.id)} strategy={verticalListSortingStrategy}>
            <TreeProvider showIcons={false} showLines={false} selectedIds={[selectedId]}>
              <TreeView
                className="st-tree"
                aria-label="Research branches"
                onKeyDown={(e) => {
                  if (!(e.target instanceof Element) || !e.target.closest(".st-tree-select"))
                    return;
                  const buttons = Array.from(
                    e.currentTarget.querySelectorAll<HTMLButtonElement>(".st-tree-select"),
                  );
                  const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
                  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                    e.preventDefault();
                    buttons[
                      Math.max(
                        0,
                        Math.min(buttons.length - 1, index + (e.key === "ArrowDown" ? 1 : -1)),
                      )
                    ]?.focus();
                  }
                }}
              >
                {render(null)}
              </TreeView>
            </TreeProvider>
          </SortableContext>
        </DndContext>
        {!branches.length && (
          <p className="st-empty">Generate an outline from the Brief, or add your first branch.</p>
        )}
      </div>
      <footer>
        <Button
          onClick={() => {
            const b = newBranch("New research branch", item.protocol);
            modify("Add branch", (list) => list.push(b));
            select(b.id);
          }}
        >
          <Plus size={14} />
          Add branch
        </Button>
        <p>Drag to reorder. Every branch is editable.</p>
      </footer>
    </aside>
  );
}
