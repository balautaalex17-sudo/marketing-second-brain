"use client";
import { useRef, type ReactNode } from "react";

export function ConfirmationDialog({
  label,
  title,
  children,
  danger = false,
}: {
  label: string;
  title: string;
  children: ReactNode;
  danger?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={`op-button ${danger ? "op-button-danger" : "op-button-secondary"}`}
        onClick={() => dialog.current?.showModal()}
      >
        {label}
      </button>
      <dialog
        ref={dialog}
        className="op-dialog"
        aria-labelledby="operator-confirmation-title"
        onClose={() => trigger.current?.focus()}
      >
        <h2 id="operator-confirmation-title">{title}</h2>
        {children}
        <div className="op-actions">
          <button
            className="op-button op-button-secondary"
            type="button"
            onClick={() => dialog.current?.close()}
          >
            Cancel
          </button>
        </div>
      </dialog>
    </>
  );
}
