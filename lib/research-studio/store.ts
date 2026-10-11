import {
  LEGACY_KEYS,
  STORAGE_KEY,
  emptyWorkspace,
  newInvestigation,
  revise,
  uid,
  validatePlan,
  workspaceSchema,
  type Investigation,
  type StudioWorkspace,
} from "./model";
import { importText } from "./migration";
import { appendActivity, changeEvents } from "./audit";
import { populateOverview } from "./overview";
import { validatedRevision } from "./versions";

export type StoreState = {
  workspace: StudioWorkspace;
  loaded: boolean;
  error: string;
  saved: boolean;
  conflict: boolean;
};
export class StudioStore {
  private state: StoreState = {
    workspace: emptyWorkspace(),
    loaded: false,
    error: "",
    saved: false,
    conflict: false,
  };
  private listeners = new Set<() => void>();
  private writer = "";
  private expectedRaw: string | null = null;
  private blocked = false;
  private storage: Storage | null = null;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  getSnapshot = () => this.state;
  private emit(next: StoreState) {
    this.state = next;
    this.listeners.forEach((l) => l());
  }
  hydrate(storage: Storage) {
    if (this.state.loaded) return;
    this.storage = storage;
    this.writer = uid();
    try {
      this.expectedRaw = storage.getItem(STORAGE_KEY);
      const workspace = this.expectedRaw
        ? workspaceSchema.parse(JSON.parse(this.expectedRaw))
        : emptyWorkspace();
      workspace.investigations.forEach((i) => validatePlan(i.plan));
      if (!this.expectedRaw) {
        for (const key of LEGACY_KEYS) {
          const raw = storage.getItem(key);
          if (!raw) continue;
          const imported = importText(raw);
          const backup = `${STORAGE_KEY}:legacy-backup:${key}`;
          if (!storage.getItem(backup)) storage.setItem(backup, raw);
          if (storage.getItem(backup) !== raw)
            throw Error("Could not verify the legacy backup. Automatic migration paused.");
          workspace.investigations.push(
            ...imported.investigations.filter(
              (i) => !workspace.investigations.some((x) => x.id === i.id),
            ),
          );
          workspace.importedKeys.push(key);
          workspace.preferences = imported.preferences;
        }
        workspace.activeId = workspace.investigations[0]?.id || "";
      }
      const oldPin = storage.getItem("second-brain-sidebar-pinned");
      if (oldPin === "true" && !this.expectedRaw) workspace.preferences.pinned = true;
      this.emit({ workspace, loaded: true, error: "", saved: !!this.expectedRaw, conflict: false });
      if (!this.expectedRaw && workspace.investigations.length) this.commit(workspace);
    } catch (error) {
      this.blocked = true;
      this.emit({
        ...this.state,
        loaded: true,
        error: `Stored data was preserved. ${error instanceof Error ? error.message : "Storage could not be read."} Export it before recovering.`,
        saved: false,
      });
    }
  }
  initializeOverview() {
    if (!this.state.loaded || this.blocked || this.state.conflict || this.state.error) return;
    if (!this.state.workspace.overviewInitialized)
      this.commit(populateOverview(this.state.workspace));
  }
  commit(workspace: StudioWorkspace) {
    if (!this.state.loaded || this.blocked || this.state.conflict) {
      this.emit({
        ...this.state,
        error:
          "Saving is paused to preserve stored data. Export a recovery copy, then resolve recovery or load the other tab's changes.",
      });
      return;
    }
    const next = workspaceSchema.parse({
      ...workspace,
      writer: this.writer,
      version: this.state.workspace.version + 1,
    });
    for (const item of next.investigations) {
      const previous = this.state.workspace.investigations.find((i) => i.id === item.id);
      // Copilot proposal receipts may be saved without creating an editor revision.
      if (previous && JSON.stringify(previous.activity) === JSON.stringify(item.activity)) {
        const at = new Date().toISOString();
        const events = changeEvents(previous, item, at);
        if (events.length) {
          item.activity = appendActivity(item.activity, events);
          item.updatedAt = at;
        }
      }
    }
    try {
      if (!this.storage) throw Error("Browser storage is unavailable.");
      const latest = this.storage.getItem(STORAGE_KEY);
      if (latest !== this.expectedRaw) {
        this.emit({
          ...this.state,
          workspace: next,
          conflict: true,
          saved: false,
          error:
            "This workspace changed in another tab. Export your edits, then load the saved version.",
        });
        return;
      }
      const raw = JSON.stringify(next);
      this.storage.setItem(STORAGE_KEY, raw);
      if (this.storage.getItem(STORAGE_KEY) !== raw)
        throw Error("Saved data could not be verified.");
      this.expectedRaw = raw;
      this.emit({ workspace: next, loaded: true, error: "", saved: true, conflict: false });
    } catch (error) {
      if (!this.state.conflict)
        this.emit({
          ...this.state,
          workspace: next,
          saved: false,
          error: `${error instanceof Error ? error.message : "Save failed"} Your edits remain in this tab. Export a copy or retry saving.`,
        });
    }
  }
  change(id: string, label: string, mutate: (next: Investigation) => void) {
    const workspace = structuredClone(this.state.workspace),
      index = workspace.investigations.findIndex((i) => i.id === id);
    if (index < 0) throw Error("Investigation is unavailable.");
    workspace.investigations[index] = revise(workspace.investigations[index], label, mutate);
    this.commit(workspace);
  }
  create(objective = "") {
    const item = newInvestigation(objective);
    this.commit({
      ...this.state.workspace,
      activeId: item.id,
      investigations: [...this.state.workspace.investigations, item],
    });
    return item.id;
  }
  select(id: string) {
    this.commit({ ...this.state.workspace, activeId: id });
  }
  savePlan(id: string) {
    const beforeSave = this.state.workspace;
    this.change(id, "Save research plan", (next) => {
      next.savedPlanAt = new Date().toISOString();
    });
    if (!this.state.saved || this.state.conflict) {
      // Keep the user's existing edits, but record a successful save only after verified persistence.
      this.emit({ ...this.state, workspace: beforeSave });
      return false;
    }
    return true;
  }
  preferences(patch: Partial<StudioWorkspace["preferences"]>) {
    this.commit({
      ...this.state.workspace,
      preferences: { ...this.state.workspace.preferences, ...patch },
    });
  }
  merge(raw: string) {
    const imported = importText(raw),
      workspace = structuredClone(this.state.workspace);
    if (this.storage) {
      const key = `${STORAGE_KEY}:import-backup:${uid()}`;
      this.storage.setItem(key, raw);
      if (this.storage.getItem(key) !== raw) throw Error("Could not verify the import backup.");
    }
    for (const item of imported.investigations) {
      // Never overwrite a more recent saved plan. Duplicate imports become separate recoverable investigations.
      if (workspace.investigations.some((i) => i.id === item.id)) {
        item.id = uid();
        item.brief.title += " (imported copy)";
      }
      workspace.investigations.push(item);
    }
    workspace.activeId = workspace.investigations.at(-1)?.id || workspace.activeId;
    this.commit(workspace);
  }
  undo(id: string, redo = false) {
    const workspace = structuredClone(this.state.workspace),
      item = workspace.investigations.find((i) => i.id === id);
    if (!item) return;
    const from = redo ? item.future : item.history,
      to = redo ? item.history : item.future,
      revision = from.pop();
    if (!revision) return;
    to.push({
      id: uid(),
      number: item.revision,
      at: new Date().toISOString(),
      label: redo ? "Undo redo" : "Undo checkpoint",
      snapshot: { brief: item.brief, protocol: item.protocol, plan: item.plan },
    });
    Object.assign(item, revision.snapshot);
    item.revision++;
    item.updatedAt = new Date().toISOString();
    item.activity.push({
      id: uid(),
      at: item.updatedAt,
      kind: "revision.restored",
      title: redo ? "Change redone" : "Change undone",
      object: `Revision ${revision.number}`,
      objectId: item.id,
      view: "Research Plan",
      focus: "",
      revision: item.revision,
      fromRevision: to.at(-1)!.number,
      checkpointId: to.at(-1)!.id,
      changes: [
        {
          field: "Restored revision",
          before: String(to.at(-1)!.number),
          after: String(revision.number),
        },
      ],
    });
    this.commit(workspace);
  }
  restoreRevision(id: string, revisionId: string, expectedRevision: number) {
    if (this.blocked || this.state.conflict || !this.state.saved)
      throw Error("Save the current work and resolve storage conflicts before restoring.");
    const current = this.state.workspace.investigations.find((i) => i.id === id);
    if (!current) throw Error("Investigation is unavailable.");
    const revision = validatedRevision(current, revisionId, expectedRevision);
    this.change(id, `Restore revision ${revision.number}`, (next) => {
      Object.assign(next, structuredClone(revision.snapshot));
    });
    if (!this.state.saved || this.state.conflict)
      throw Error(this.state.error || "Restoration could not be saved.");
    return this.state.workspace.investigations.find((i) => i.id === id)!.revision;
  }
  externalChange(value: string | null) {
    if (value === this.expectedRaw) return;
    this.emit({
      ...this.state,
      conflict: true,
      error:
        "This workspace changed in another tab. Export your edits before loading the saved version.",
    });
  }
  reloadSaved() {
    this.blocked = false;
    this.emit({ ...this.state, loaded: false, conflict: false });
    if (this.storage) this.hydrate(this.storage);
  }
  recoverAfterExport() {
    if (!this.storage) return;
    const raw = this.storage.getItem(STORAGE_KEY);
    if (raw) {
      const key = `${STORAGE_KEY}:recovery:${Date.now()}`;
      this.storage.setItem(key, raw);
      if (this.storage.getItem(key) !== raw) throw Error("Recovery backup failed.");
    }
    this.blocked = false;
    this.expectedRaw = raw;
    this.emit({ ...this.state, conflict: false });
    this.commit(this.state.workspace);
  }
}
