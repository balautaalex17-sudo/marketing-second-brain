"use client";
import { useState } from "react";
import { Dialog } from "radix-ui";
import { ArrowRight } from "lucide-react";
import { TreeProvider, TreeView, TreeNode } from "@/components/ui/revision-tree";
import { savedVersions, researchDiff } from "@/lib/research-studio/versions";
import { timestamp } from "@/lib/research-studio/activity";
import type { Investigation } from "@/lib/research-studio/model";
import { useStudio } from "./context";

export function VersionExplorer({ item }: { item: Investigation }) {
  const { store, saved, conflict } = useStudio();
  const versions = savedVersions(item);
  const [selected, setSelected] = useState(versions[1]?.id || versions[0].id);
  const [beforeId, setBeforeId] = useState(versions[1]?.id || versions[0].id);
  const [afterId, setAfterId] = useState("current");
  const [layout, setLayout] = useState("split");
  const [confirm, setConfirm] = useState<{ id: string; revision: number } | null>(null);
  const [undoRevision, setUndoRevision] = useState<number | null>(null);
  const [error, setError] = useState("");
  const picked = versions.find((v) => v.id === selected) || versions[0];
  const before = versions.find((v) => v.id === beforeId) || versions[0];
  const after =
    afterId === "current" ? versions[0] : versions.find((v) => v.id === afterId) || versions[0];
  const changes = researchDiff(before.snapshot, after.snapshot);
  const events = item.activity.filter((e) => e.revision === picked.number);
  const restore = () => {
    if (!confirm) return;
    try {
      setUndoRevision(store.restoreRevision(item.id, confirm.id, confirm.revision));
      setConfirm(null);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Restore failed");
      setConfirm(null);
    }
  };
  return (
    <section className="ct-versions" aria-label="Version explorer">
      <div className="ct-section-head">
        <div>
          <h3>Version explorer</h3>
          <p>Inspect how this research plan evolved.</p>
        </div>
        <span>
          {versions.length} retained {versions.length === 1 ? "version" : "versions"}
        </span>
      </div>
      <div className="ct-version-layout">
        <TreeProvider showIcons={false} showLines={false} animateExpand={false}>
          <TreeView
            className="ct-version-tree"
            role="tree"
            aria-label="Saved revisions"
            onKeyDown={(e) => {
              if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
              const nodes = Array.from(
                e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="treeitem"]'),
              );
              const i = nodes.indexOf(document.activeElement as HTMLButtonElement);
              if (i < 0) return;
              e.preventDefault();
              nodes[
                e.key === "Home"
                  ? 0
                  : e.key === "End"
                    ? nodes.length - 1
                    : Math.max(0, Math.min(nodes.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))
              ]?.focus();
            }}
          >
            {versions.map((v, index) => (
              <TreeNode key={v.id} nodeId={v.id}>
                <button
                  role="treeitem"
                  aria-level={1}
                  aria-selected={picked.id === v.id}
                  tabIndex={picked.id === v.id ? 0 : -1}
                  onFocus={() => setSelected(v.id)}
                  onClick={() => {
                    setSelected(v.id);
                    setBeforeId(v.id);
                  }}
                >
                  <span>
                    <strong>Revision {v.number}</strong>
                    {index === 0 && <span className="ct-current">Current</span>}
                  </span>
                  <span>
                    {index === 0
                      ? item.activity.at(-1)?.title || "Current research plan"
                      : `Before: ${v.label}`}
                  </span>
                  <time>{timestamp(v.at)}</time>
                </button>
              </TreeNode>
            ))}
          </TreeView>
        </TreeProvider>
        <div className="ct-version-detail">
          <h4>Revision {picked.number}</h4>
          <p>{picked.snapshot.brief.objective || "No objective recorded"}</p>
          <dl>
            <dt>Scope</dt>
            <dd>{picked.snapshot.protocol.population || "Population not specified"}</dd>
            <dt>Research branches</dt>
            <dd>
              {picked.snapshot.plan.branches.map((b) => b.title).join(" · ") || "No branches"}
            </dd>
            <dt>Recorded changes</dt>
            <dd>
              {events.map((e) => e.title).join(" · ") ||
                "No separate change record available for this snapshot."}
            </dd>
          </dl>
          {picked.id !== versions[0].id && (
            <button
              className="ct-button"
              disabled={!saved || conflict}
              onClick={() => setConfirm({ id: picked.id, revision: item.revision })}
            >
              Restore revision {picked.number}
            </button>
          )}
          <p className="ct-muted">
            Only retained snapshots are shown. No branching or author information was recorded.
          </p>
        </div>
      </div>
      <div className="ct-compare-heading">
        <h3>Compare revisions</h3>
        <div className="ct-segment ct-layout-controls" aria-label="Comparison layout">
          <button aria-pressed={layout === "unified"} onClick={() => setLayout("unified")}>
            Unified
          </button>
          <button aria-pressed={layout === "split"} onClick={() => setLayout("split")}>
            Side by side
          </button>
        </div>
        <span className="ct-layout-mobile ct-muted">Unified comparison</span>
      </div>
      <div className="ct-compare-select">
        <label>
          Before
          <select value={before.id} onChange={(e) => setBeforeId(e.target.value)}>
            {versions.map((v) => (
              <option key={v.id} value={v.id}>
                Revision {v.number}
                {v.id === versions[0].id ? " · Current" : ""}
              </option>
            ))}
          </select>
        </label>
        <ArrowRight size={16} />
        <label>
          After
          <select value={afterId} onChange={(e) => setAfterId(e.target.value)}>
            <option value="current">Revision {item.revision} · Current</option>
            {versions.slice(1).map((v) => (
              <option key={v.id} value={v.id}>
                Revision {v.number}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="ct-diff" data-layout={layout} aria-label="Research revision differences">
        {!changes.length && (
          <div className="ct-empty">
            <h4>No differences</h4>
            <p>
              {versions.length === 1
                ? "Save a research change to create another version."
                : "These revisions contain the same research content."}
            </p>
          </div>
        )}
        {changes.map((c) => (
          <section key={c.id} className="ct-diff-field">
            <header>
              <span>{c.section}</span>
              <strong>{c.field}</strong>
            </header>
            <div className="ct-diff-values">
              <div data-change="remove">
                <span>− Before</span>
                <p>{c.before || "Not specified"}</p>
              </div>
              <div data-change="add">
                <span>+ After</span>
                <p>{c.after || "Removed"}</p>
              </div>
            </div>
          </section>
        ))}
      </div>
      {undoRevision !== null && (
        <div className="ct-receipt" role="status">
          <span>Revision restored. Your previous plan is retained.</span>
          <button
            disabled={item.revision !== undoRevision || !saved || conflict}
            onClick={() => {
              store.undo(item.id);
              setUndoRevision(null);
            }}
          >
            Undo restore
          </button>
          {item.revision !== undoRevision && (
            <span>Newer edits exist. Use the version explorer to recover earlier work.</span>
          )}
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <Dialog.Root
        open={!!confirm}
        onOpenChange={(open) => {
          if (!open) setConfirm(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="ct-confirm-overlay" />
          <Dialog.Content className="ct-confirm">
            <Dialog.Title>Restore this research revision?</Dialog.Title>
            <Dialog.Description>
              Your current brief, protocol and plan will be checkpointed before replacement. The
              selected snapshot is validated before saving. You can undo immediately while no newer
              edits exist.
            </Dialog.Description>
            <div>
              <Dialog.Close className="ct-button">Keep current version</Dialog.Close>
              <button className="ct-button ct-primary" onClick={restore}>
                Confirm restore
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}
