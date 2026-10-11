"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, Plus, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command";

export type ComboboxGroup = { label: string; options: readonly string[] };
// Adapted from Kibo UI Combobox (MIT). Values are caller-owned, including multiple selections.
export function Combobox({
  label,
  values,
  groups,
  onValueChange,
  multiple = false,
  placeholder = "Choose scope",
  icon,
}: {
  label: string;
  values: readonly string[];
  groups: readonly ComboboxGroup[];
  onValueChange: (values: string[]) => void;
  multiple?: boolean;
  placeholder?: string;
  icon?: ReactNode;
}) {
  const id = useId();
  const searchInput = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const allOptions = [...new Set(groups.flatMap((g) => [...g.options]))];
  const custom = values.filter((v) => !allOptions.includes(v));
  const trimmed = query.trim();
  const canCreate =
    trimmed.length > 0 &&
    trimmed.length <= 3000 &&
    ![...allOptions, ...values].some((v) => v.toLocaleLowerCase() === trimmed.toLocaleLowerCase());
  const atLimit = multiple && values.length >= 100;
  const choose = (v: string) => {
    if (multiple)
      onValueChange(values.includes(v) ? values.filter((x) => x !== v) : [...values, v]);
    else {
      onValueChange([v]);
      setOpen(false);
    }
    setQuery("");
  };
  const summary = values.length
    ? `${values[0]}${values.length > 1 ? ` +${values.length - 1}` : ""}`
    : placeholder;
  const renderGroup = (heading: string, options: readonly string[]) => (
    <CommandGroup key={heading} heading={heading}>
      {options.map((v) => (
        <CommandItem
          key={v}
          value={v}
          onSelect={() => choose(v)}
          disabled={atLimit && !values.includes(v)}
        >
          <span>{v}</span>
          <Check
            size={14}
            className={values.includes(v) ? "rp-check" : "rp-check rp-check-hidden"}
            aria-hidden="true"
          />
          <span className="st-sr-only">{values.includes(v) ? "Selected" : ""}</span>
        </CommandItem>
      ))}
    </CommandGroup>
  );
  return (
    <div className="rp-field">
      <span className="rp-label" id={`${id}-label`}>
        {label}
      </span>
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) setQuery("");
        }}
      >
        <PopoverTrigger asChild>
          <button
            type="button"
            className={`rp-control ${!values.length ? "rp-control-empty" : ""}`}
            role="combobox"
            aria-label={label}
            aria-controls={`${id}-list`}
            aria-expanded={open}
            title={values.join(", ") || placeholder}
          >
            {icon}
            <span>{summary}</span>
            <ChevronDown size={14} aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          className="rp-popover rp-combobox"
          aria-label={`Choose ${label.toLowerCase()}`}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            searchInput.current?.focus();
          }}
        >
          {values.length > 0 && (
            <div className="rp-selected-values" aria-label={`Selected ${label.toLowerCase()}`}>
              {values.map((v, index) => (
                <span key={`${v}-${index}`} title={v}>
                  <span>{v}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${v}`}
                    onClick={() => onValueChange(values.filter((_, i) => i !== index))}
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}
          <Command label={`Search ${label.toLowerCase()}`}>
            <CommandInput
              ref={searchInput}
              value={query}
              onValueChange={setQuery}
              placeholder={`Search or add ${label.toLowerCase()}…`}
              aria-label={`Search ${label.toLowerCase()}`}
              maxLength={3000}
            />
            <CommandList id={`${id}-list`} aria-multiselectable={multiple || undefined}>
              <CommandEmpty>No matching options.</CommandEmpty>
              {custom.length > 0 && renderGroup("Your selections", custom)}
              {groups.map((g) => renderGroup(g.label, g.options))}
              {canCreate && (
                <CommandGroup heading="Custom value">
                  <CommandItem value={trimmed} disabled={atLimit} onSelect={() => choose(trimmed)}>
                    <Plus size={14} />
                    <span>Add “{trimmed}”</span>
                  </CommandItem>
                </CommandGroup>
              )}
            </CommandList>
          </Command>
          {multiple && (
            <div className="rp-popover-footer">
              <span>{values.length} selected</span>
              <button type="button" className="rp-small-button" onClick={() => setOpen(false)}>
                Done
              </button>
            </div>
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
}
