"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { OperatorIcon } from "../operator-icon";

export function RecordInspector({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    panel.current?.focus();
  }, [title]);
  return (
    <aside
      className="kh-inspector ex-shell ex-detail"
      ref={panel}
      tabIndex={-1}
      aria-label={title}
      onKeyDown={(event) => {
        if (
          event.key === "Escape" &&
          !(event.target as HTMLElement).closest("input,textarea,select")
        ) {
          event.preventDefault();
          onClose();
        }
      }}
    >
      <div className="kh-inspector-bar">
        <span>Record details</span>
        <button type="button" onClick={onClose} aria-label="Close record">
          <OperatorIcon name="close" />
        </button>
      </div>
      {children}
    </aside>
  );
}
