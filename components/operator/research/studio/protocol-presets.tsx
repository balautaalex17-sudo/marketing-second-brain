"use client";

import { useState } from "react";
import { ArrowLeft, Check, ChevronDown, Copy, Pencil, RotateCcw, Save, Trash2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command";
import { defaultProtocol } from "@/lib/research-studio/model";
import { sameProtocol } from "@/lib/research-studio/protocol";
import { useStudio } from "./context";

type Action = "menu" | "save" | "update" | "rename" | "delete";
export function ProtocolPresets() {
  const { item, store, workspace } = useStudio();
  const [open, setOpen] = useState(false);
  const [action, setAction] = useState<Action>("menu");
  const [target, setTarget] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState("");
  if (!item) return null;
  // The active preset is derived from real values, never a second protocol copy.
  const active = workspace.presets.find((preset) => sameProtocol(preset.protocol, item.protocol));
  const chosen = workspace.presets.find((preset) => preset.name === target);
  const trimmed = name.trim();
  const duplicate = workspace.presets.some(
    (preset) =>
      preset.name.toLocaleLowerCase() === trimmed.toLocaleLowerCase() &&
      (action !== "rename" || preset.name !== target),
  );
  const nameError = !trimmed
    ? "Enter a preset name."
    : duplicate
      ? "A preset with this name already exists."
      : "";
  const start = (next: Action) => {
    setAction(next);
    setTarget(next === "save" ? "" : active?.name || "");
    setName(next === "rename" ? active?.name || "" : "");
    setError("");
  };
  const finish = (message: string, write: () => void) => {
    try {
      write();
      const state = store.getSnapshot();
      if (!state.saved || state.error || state.conflict) {
        setError(state.error || "Preset could not be saved. Keep this menu open and retry.");
        return;
      }
      setReceipt(message);
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Preset could not be saved.");
    }
  };
  const submit = () => {
    if ((action === "save" || action === "rename") && nameError) {
      setError(nameError);
      return;
    }
    if (action === "save") {
      if (workspace.presets.length >= 30) {
        setError("You have 30 presets. Delete a preset before saving another.");
        return;
      }
      finish(`“${trimmed}” saved locally.`, () =>
        store.commit({
          ...workspace,
          presets: [
            ...workspace.presets,
            { name: trimmed, protocol: structuredClone(item.protocol) },
          ],
        }),
      );
    } else if (chosen && action === "rename") {
      finish(`Preset renamed to “${trimmed}”.`, () =>
        store.commit({
          ...workspace,
          presets: workspace.presets.map((p) => (p.name === target ? { ...p, name: trimmed } : p)),
        }),
      );
    } else if (chosen && action === "update") {
      finish(`“${target}” updated locally.`, () =>
        store.commit({
          ...workspace,
          presets: workspace.presets.map((p) =>
            p.name === target ? { ...p, protocol: structuredClone(item.protocol) } : p,
          ),
        }),
      );
    } else if (chosen && action === "delete") {
      finish(`“${target}” deleted.`, () =>
        store.commit({ ...workspace, presets: workspace.presets.filter((p) => p.name !== target) }),
      );
    }
  };
  return (
    <div className="rp-preset-control">
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) {
            setAction("menu");
            setTarget("");
            setName("");
            setError("");
            setReceipt("");
          }
        }}
      >
        <PopoverTrigger asChild>
          <button
            type="button"
            className="rp-preset-trigger"
            aria-label={`Protocol presets: ${active?.name || "Custom configuration"}`}
          >
            <Copy size={14} aria-hidden="true" />
            <span>{active?.name || "Custom configuration"}</span>
            <ChevronDown size={13} aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className="rp-popover rp-preset-menu"
          aria-label="Protocol presets"
        >
          {action === "menu" ? (
            <Command label="Search protocol presets">
              <CommandInput
                aria-label="Search protocol presets"
                placeholder="Search presets and actions…"
              />
              <CommandList>
                <CommandEmpty>No matching presets or actions.</CommandEmpty>
                {!!workspace.presets.length && (
                  <CommandGroup heading="Load preset">
                    {workspace.presets.map((preset) => (
                      <CommandItem
                        key={preset.name}
                        value={`Load ${preset.name}`}
                        onSelect={() =>
                          finish(`“${preset.name}” loaded.`, () =>
                            store.change(item.id, `Apply ${preset.name}`, (next) => {
                              next.protocol = structuredClone(preset.protocol);
                            }),
                          )
                        }
                      >
                        <span>{preset.name}</span>
                        {active?.name === preset.name && <Check size={14} aria-hidden="true" />}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}
                <CommandGroup heading="Preset actions">
                  <CommandItem
                    value="Save as new preset"
                    disabled={workspace.presets.length >= 30}
                    onSelect={() => start("save")}
                  >
                    <Save size={14} />
                    <span>Save as new preset</span>
                  </CommandItem>
                  <CommandItem
                    value="Update preset"
                    disabled={!workspace.presets.length}
                    onSelect={() => start("update")}
                  >
                    <Save size={14} />
                    <span>Update preset…</span>
                  </CommandItem>
                  <CommandItem
                    value="Rename preset"
                    disabled={!workspace.presets.length}
                    onSelect={() => start("rename")}
                  >
                    <Pencil size={14} />
                    <span>Rename preset…</span>
                  </CommandItem>
                  <CommandItem
                    value="Delete preset"
                    disabled={!workspace.presets.length}
                    onSelect={() => start("delete")}
                  >
                    <Trash2 size={14} />
                    <span>Delete preset…</span>
                  </CommandItem>
                  <CommandItem
                    value="Restore defaults"
                    onSelect={() =>
                      finish("Default protocol restored.", () =>
                        store.change(item.id, "Restore default protocol", (next) => {
                          next.protocol = defaultProtocol();
                        }),
                      )
                    }
                  >
                    <RotateCcw size={14} />
                    <span>Restore defaults</span>
                  </CommandItem>
                </CommandGroup>
              </CommandList>
              {workspace.presets.length >= 30 && (
                <p className="rp-menu-hint">30 presets saved. Delete one to make room.</p>
              )}
            </Command>
          ) : (
            <div className="rp-preset-edit">
              <button
                type="button"
                className="rp-back"
                onClick={() => {
                  setAction("menu");
                  setError("");
                }}
              >
                <ArrowLeft size={14} />
                All presets
              </button>
              <h2>
                {action === "save"
                  ? "Save as new preset"
                  : action === "update"
                    ? "Update preset"
                    : action === "rename"
                      ? "Rename preset"
                      : "Delete preset"}
              </h2>
              {!chosen && action !== "save" ? (
                <Command label="Find saved preset">
                  <CommandInput aria-label="Find saved preset" placeholder="Find a saved preset…" />
                  <CommandList>
                    <CommandEmpty>No matching presets.</CommandEmpty>
                    <CommandGroup heading="Saved presets">
                      {workspace.presets.map((preset) => (
                        <CommandItem
                          value={preset.name}
                          key={preset.name}
                          onSelect={() => {
                            setTarget(preset.name);
                            setName(preset.name);
                          }}
                        >
                          <span>{preset.name}</span>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    submit();
                  }}
                >
                  {action === "save" || action === "rename" ? (
                    <label className="rp-field">
                      <span className="rp-label">Preset name</span>
                      <input
                        autoFocus
                        aria-label="Preset name"
                        maxLength={100}
                        value={name}
                        placeholder="e.g. European market comparison"
                        onChange={(e) => {
                          setName(e.target.value);
                          setError("");
                        }}
                      />
                      {duplicate && (
                        <span className="rp-error">A preset with this name already exists.</span>
                      )}
                    </label>
                  ) : (
                    <p>
                      {action === "delete" ? (
                        <>
                          Delete <strong>“{target}”</strong>? Your current research configuration
                          will remain available.
                        </>
                      ) : (
                        <>
                          Replace <strong>“{target}”</strong> with the current research
                          configuration?
                        </>
                      )}
                    </p>
                  )}
                  <div className="rp-popover-footer">
                    <button
                      type="button"
                      className="rp-small-button"
                      onClick={() => setOpen(false)}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className={`rp-small-button ${action === "delete" ? "rp-danger-button" : "rp-primary-button"}`}
                      disabled={(action === "save" || action === "rename") && !!nameError}
                    >
                      {action === "save"
                        ? "Save preset"
                        : action === "rename"
                          ? "Save name"
                          : action === "update"
                            ? "Update preset"
                            : "Delete preset"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
          {error && (
            <p className="rp-error rp-menu-error" role="alert">
              {error}
            </p>
          )}
        </PopoverContent>
      </Popover>
      {receipt && (
        <p className="rp-preset-receipt" role="status">
          <Check size={12} />
          {receipt}
        </p>
      )}
    </div>
  );
}
