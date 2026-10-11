"use client";
import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { OperatorIcon } from "../operator-icon";
import { keepDialogFocus } from "../dialog-focus";

export function Icon({ name }: { name: string }) {
  const paths: Record<string, ReactNode> = {
    channel: (
      <>
        <path d="m4 9 13-5v16L4 15zM4 9H2v6h2M7 16l1 5h3l-1-4M20 8l2-2M20 16l2 2" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    minus: <path d="M5 12h14" />,
    refresh: (
      <>
        <path d="M20 7v5h-5M4 17v-5h5" />
        <path d="M6 7a7 7 0 0 1 12-1l2 3M4 15l2 3a7 7 0 0 0 12-1" />
      </>
    ),
    filter: <path d="M4 6h16M7 12h10M10 18h4" />,
    fit: <path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5" />,
    graph: (
      <>
        <circle cx="5" cy="7" r="2" />
        <circle cx="18" cy="5" r="2" />
        <circle cx="12" cy="18" r="2" />
        <path d="m7 7 9-2M6 9l5 7m6-9-4 9" />
      </>
    ),
    globe: (
      <>
        <circle cx="12" cy="12" r="9" />
        <ellipse cx="12" cy="12" rx="4" ry="9" />
        <path d="M3 12h18" />
      </>
    ),
    document: (
      <>
        <path d="M13 3H5v18h14V9zM13 3v6h6M8 13h8M8 17h6" />
      </>
    ),
    chart: (
      <>
        <path d="M5 20v-6m7 6V9m7 11V4" strokeWidth="4" />
      </>
    ),
    edit: (
      <>
        <path d="m4 16 12-12 4 4L8 20H4zM13 7l4 4" />
      </>
    ),
    trash: (
      <>
        <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 6v6l4 2" />
      </>
    ),
    link: (
      <>
        <path
          d="m10 14 4-4M8 16l-2 2a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0m4 8a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2"
          transform="translate(2 0) scale(.83 1)"
        />
      </>
    ),
    down: <path d="m6 9 6 6 6-6" />,
    list: <path d="M8 5h13M8 12h13M8 19h13M3 5h.1M3 12h.1M3 19h.1" />,
  };
  return paths[name] ? (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  ) : (
    <OperatorIcon name={name} />
  );
}
export function Button({
  children,
  icon,
  primary,
  danger,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  icon?: string;
  primary?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      className={`in-button ${primary ? "in-primary" : ""} ${danger ? "in-danger" : ""} ${className}`}
      {...props}
    >
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}
export function Badge({
  children,
  tone = "neutral",
  dot = false,
}: {
  children: ReactNode;
  tone?: string;
  dot?: boolean;
}) {
  return (
    <span className={`in-badge in-tone-${tone}`}>
      {dot && <i aria-hidden="true" />}
      {children}
    </span>
  );
}
export function confidenceTone(confidence: string) {
  return confidence === "High"
    ? "green"
    : confidence === "Medium"
      ? "amber"
      : confidence === "Low"
        ? "red"
        : "neutral";
}
export function Search({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label?: string;
}) {
  return (
    <label className="in-search">
      <Icon name="search" />
      <input
        type="search"
        aria-label={label ?? placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}
export function Tabs({
  values,
  value,
  onChange,
  label,
}: {
  values: readonly string[];
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  return (
    <div className="in-tabs" role="group" aria-label={label}>
      {values.map((item) => (
        <button
          key={item}
          type="button"
          aria-pressed={value === item}
          onClick={() => onChange(item)}
        >
          {item}
        </button>
      ))}
    </div>
  );
}
export function Empty({
  title = "No matching records",
  children,
}: {
  title?: string;
  children?: ReactNode;
}) {
  return (
    <div className="in-empty">
      <Icon name="search" />
      <h3>{title}</h3>
      <p>{children ?? "Try a different search or clear your filters."}</p>
    </div>
  );
}
export function Inspector({
  title,
  children,
  onClose,
  kind,
  focusOnMount = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  kind?: string;
  focusOnMount?: boolean;
}) {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (focusOnMount && window.matchMedia("(max-width: 1050px)").matches) {
      panel.current?.focus({ preventScroll: true });
      panel.current?.scrollIntoView({ block: "start" });
    }
  }, [title, focusOnMount]);
  return (
    <aside
      ref={panel}
      tabIndex={-1}
      className="in-inspector"
      aria-label={`${title} details`}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <div className="in-inspector-heading">
        <div>
          <h2>{title}</h2>
          {kind && (
            <span className="in-kind">
              <i className={`in-dot in-dot-${kind.toLowerCase()}`} />
              {kind}
            </span>
          )}
        </div>
        <Button icon="close" aria-label="Close details" onClick={onClose} />
      </div>
      {children}
    </aside>
  );
}
export function DetailSection({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="in-detail-section">
      <div className="in-section-heading">
        <h3>{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Dialog({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const dialog = ref.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
      previous?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="in-dialog"
      aria-label={title}
      onCancel={onClose}
      onKeyDown={keepDialogFocus}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          const rect = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          )
            onClose();
        }
      }}
    >
      <header>
        <h2>{title}</h2>
        <Button icon="close" aria-label={`Close ${title}`} onClick={onClose} />
      </header>
      {children}
    </dialog>
  );
}
