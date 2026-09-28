"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, type ReactNode } from "react";
import type { EvidenceReference } from "@/lib/operator/contracts";
import { FreshnessLabel, StatusBadge } from "./primitives";

export function EvidenceLink({ id, children }: { id: string; children: ReactNode }) {
  const pathname = usePathname();
  const query = new URLSearchParams(useSearchParams().toString());
  query.set("evidence", id);
  return (
    <Link
      scroll={false}
      className="op-evidence-link"
      data-evidence-trigger={id}
      href={`${pathname}?${query}`}
    >
      {children}
      <span aria-hidden="true">↗</span>
    </Link>
  );
}

export function EvidenceInspector({
  evidence,
  children,
}: {
  evidence: readonly EvidenceReference[];
  children: ReactNode;
}) {
  const query = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const selectedId = query.get("evidence");
  const selected = evidence.find((item) => item.id === selectedId);
  const panel = useRef<HTMLElement>(null);
  const closeQuery = new URLSearchParams(query.toString());
  closeQuery.delete("evidence");
  const closeHref = `${pathname}${closeQuery.size ? `?${closeQuery}` : ""}`;
  const close = useCallback(() => {
    router.push(closeHref, { scroll: false });
    const trigger = [
      ...document.querySelectorAll<HTMLAnchorElement>("[data-evidence-trigger]"),
    ].find((item) => item.dataset.evidenceTrigger === selectedId);
    trigger?.focus({ preventScroll: true });
  }, [closeHref, router, selectedId]);
  useEffect(() => {
    if (!selectedId) return;
    panel.current?.focus({ preventScroll: true });
    function onEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;
      event.preventDefault();
      close();
    }
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [selectedId, close]);
  return (
    <div className={`op-evidence-layout ${selectedId ? "op-evidence-open" : ""}`}>
      <div className="op-evidence-content">{children}</div>
      {selectedId ? (
        <aside className="op-inspector" ref={panel} tabIndex={-1} aria-label="Evidence inspector">
          <div className="op-inspector-header">
            <h2>Evidence</h2>
            <button
              type="button"
              className="op-icon-button"
              aria-label="Close evidence"
              onClick={close}
            >
              ×
            </button>
          </div>
          {selected ? (
            <>
              <StatusBadge tone={selected.kind === "Confirmed fact" ? "success" : "neutral"}>
                {selected.kind}
              </StatusBadge>
              <h3>{selected.title}</h3>
              <blockquote>{selected.excerpt}</blockquote>
              <dl className="op-definition-pairs">
                <div>
                  <dt>Source</dt>
                  <dd>
                    {selected.source}
                    {selected.sourceUrl && /^https?:\/\//.test(selected.sourceUrl) && (
                      <p>
                        <a href={selected.sourceUrl} target="_blank" rel="noreferrer">
                          Open original source ↗
                        </a>
                      </p>
                    )}
                  </dd>
                </div>
              </dl>
              <FreshnessLabel at={selected.recordedAt} label="Recorded" />
              {selected.limitation ? (
                <div className="op-inspector-limitation">
                  <h4>How to use this evidence</h4>
                  <p>{selected.limitation}</p>
                </div>
              ) : null}
              {selected.technical ? (
                <details className="op-details">
                  <summary>Structured reference</summary>
                  <pre>{JSON.stringify(selected.technical, null, 2)}</pre>
                </details>
              ) : null}
            </>
          ) : (
            <p>
              This reference is unavailable in the current view. Refresh the source before using it
              in a decision.
            </p>
          )}
        </aside>
      ) : null}
    </div>
  );
}
