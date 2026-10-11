"use client";
import { Popover } from "radix-ui";
import { ChevronDown, X } from "lucide-react";
import { Button as PrimitiveButton } from "@/components/ui/button";
import { type ComponentProps, type ReactNode } from "react";
import { researchStatusState } from "@/lib/research-studio/status";
import { ResearchStatus } from "./research-status";
export function Button({
  primary,
  children,
  ...props
}: ComponentProps<typeof PrimitiveButton> & { primary?: boolean }) {
  return (
    <PrimitiveButton
      variant={primary ? "default" : "outline"}
      {...props}
      className={`st-button ${primary ? "st-primary" : ""} ${props.className || ""}`}
    >
      {children}
    </PrimitiveButton>
  );
}
export function Field({
  label,
  value,
  onChange,
  multiline,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  placeholder?: string;
  type?: string;
}) {
  return (
    <label className="st-field">
      <span>{label}</span>
      {multiline ? (
        <textarea
          aria-label={label}
          rows={3}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          aria-label={label}
          type={type}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </label>
  );
}
export function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="st-field">
      <span>{label}</span>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}
export function Tokens({
  label,
  values,
  onChange,
}: {
  label: string;
  values: string[];
  onChange: (value: string[]) => void;
}) {
  return (
    <div className="st-field">
      <span>{label}</span>
      <div className="st-tokens">
        {values.map((v, index) => (
          <span key={`${v}-${index}`}>
            {v}
            <button
              aria-label={`Remove ${v}`}
              onClick={() => onChange(values.filter((_, i) => i !== index))}
            >
              <X size={11} />
            </button>
          </span>
        ))}
        <input
          aria-label={`Add ${label}`}
          placeholder="Add, then Enter"
          onKeyDown={(e) => {
            if (e.key === "Enter" && e.currentTarget.value.trim()) {
              e.preventDefault();
              onChange([...new Set([...values, e.currentTarget.value.trim()])]);
              e.currentTarget.value = "";
            }
          }}
        />
      </div>
    </div>
  );
}
export function Section({
  title,
  children,
  meta,
  icon,
  id,
  collapsible = false,
}: {
  title: string;
  children: ReactNode;
  meta?: ReactNode;
  icon?: ReactNode;
  id?: string;
  collapsible?: boolean;
}) {
  return collapsible ? (
    <details className="st-section" id={id}>
      <summary>
        <span className="st-section-title">
          {icon}
          {title}
        </span>
        {meta && <span className="st-section-meta">{meta}</span>}
        <ChevronDown size={14} />
      </summary>
      <div className="st-section-body">{children}</div>
    </details>
  ) : (
    <section className="st-section" id={id}>
      <header>
        <h2 className="st-section-title">
          {icon}
          {title}
        </h2>
        {meta}
      </header>
      <div className="st-section-body">{children}</div>
    </section>
  );
}
export function SettingsPopover({
  id,
  label,
  summary,
  children,
}: {
  id?: string;
  label: string;
  summary: string;
  children: ReactNode;
}) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button className="st-protocol-row" id={id}>
          <span>{label}</span>
          <strong>{summary || "Not set"}</strong>
          <ChevronDown size={13} />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="st-popover"
          side="left"
          align="start"
          sideOffset={10}
          collisionPadding={16}
        >
          <div className="st-popover-head">
            <strong>{label}</strong>
            <Popover.Close aria-label={`Close ${label}`}>
              <X size={15} />
            </Popover.Close>
          </div>
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
export function Status({ value }: { value: string }) {
  return (
    <ResearchStatus state={researchStatusState(value)} label={value} variant="emphasized" compact />
  );
}
