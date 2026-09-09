import Link from "next/link";
import type { ReactNode } from "react";
import type { StatusTone } from "@/lib/operator/contracts";
import { formatDate } from "@/lib/operator/contracts";

export function StatusBadge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: StatusTone;
}) {
  return (
    <span className={`op-badge op-badge-${tone}`}>
      <span aria-hidden="true" className="op-status-dot" />
      {children}
    </span>
  );
}
export function PageHeader({
  title,
  description,
  action,
  meta,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  meta?: ReactNode;
}) {
  return (
    <header className="op-page-header">
      <div>
        {meta ? <div className="op-header-meta">{meta}</div> : null}
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {action}
    </header>
  );
}
export function FreshnessLabel({ at, label = "Updated" }: { at?: string; label?: string }) {
  return (
    <span className="op-meta">
      {at ? (
        <>
          {label} <time dateTime={at}>{formatDate(at)}</time>
        </>
      ) : (
        "Freshness unknown"
      )}
    </span>
  );
}
export function BlockerPanel({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: { href: string; label: string };
}) {
  return (
    <section className="op-blocker" aria-label={title}>
      <div>
        <StatusBadge tone="warning">Needs attention</StatusBadge>
        <h3>{title}</h3>
        <div className="op-prose">{children}</div>
      </div>
      {action ? (
        <Link className="op-button op-button-secondary" href={action.href}>
          {action.label}
          <span aria-hidden="true">→</span>
        </Link>
      ) : null}
    </section>
  );
}
export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: { href: string; label: string };
}) {
  return (
    <section className="op-empty">
      <span className="op-empty-mark" aria-hidden="true">
        —
      </span>
      <h2>{title}</h2>
      <div className="op-prose">{children}</div>
      {action ? (
        <Link className="op-button" href={action.href}>
          {action.label}
        </Link>
      ) : null}
    </section>
  );
}
export function ErrorState({
  title = "This view could not load",
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  return (
    <section className="op-alert op-alert-danger" role="alert">
      <h2>{title}</h2>
      <div>{children}</div>
    </section>
  );
}
export function ActionAvailability({
  label,
  reason,
  children,
}: {
  label: string;
  reason?: string;
  children?: ReactNode;
}) {
  return (
    <div className="op-availability">
      {reason ? (
        <>
          <span className="op-unavailable">{label}</span>
          <p className="op-meta">{reason}</p>
        </>
      ) : (
        children
      )}
    </div>
  );
}
export function AsyncJobStatus({ status, detail }: { status: string; detail?: string }) {
  return (
    <div role="status" className="op-job-status">
      <StatusBadge tone={status.toLowerCase().includes("failed") ? "danger" : "neutral"}>
        {status}
      </StatusBadge>
      {detail ? <p>{detail}</p> : null}
    </div>
  );
}
export function ReviewDiff({
  before,
  after,
  beforeLabel = "Recorded",
  afterLabel = "Proposed",
}: {
  before: ReactNode;
  after: ReactNode;
  beforeLabel?: string;
  afterLabel?: string;
}) {
  return (
    <div className="op-review-diff">
      <div>
        <span className="op-meta">{beforeLabel}</span>
        <div>{before}</div>
      </div>
      <div>
        <span className="op-meta">{afterLabel}</span>
        <div>{after}</div>
      </div>
    </div>
  );
}
export function DataTable({ caption, children }: { caption: string; children: ReactNode }) {
  return (
    <div className="op-table-scroll" tabIndex={0} role="region" aria-label={caption}>
      <table className="op-table">
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  );
}
