import { ChevronDown, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Keeps the browser's disclosure behavior while giving supporting records a clear hierarchy. */
export function MarketDisclosureSummary({
  icon: Icon,
  title,
  description,
  meta,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  meta?: ReactNode;
}) {
  return (
    <summary className="mw-disclosure-summary">
      <span className="mw-disclosure-icon" aria-hidden="true">
        <Icon size={18} strokeWidth={1.7} />
      </span>
      <span className="mw-disclosure-copy">
        <strong>{title}</strong>
        <span>{description}</span>
      </span>
      {meta != null && <span className="mw-disclosure-meta">{meta}</span>}
      <ChevronDown className="mw-disclosure-chevron" size={16} aria-hidden="true" />
    </summary>
  );
}

export function MarketDisclosureBody({
  children,
  enabled,
  className = "",
}: {
  children: ReactNode;
  enabled: boolean;
  className?: string;
}) {
  return enabled ? <div className={`mw-disclosure-body ${className}`}>{children}</div> : children;
}
