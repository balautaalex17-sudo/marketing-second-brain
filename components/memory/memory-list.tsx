import type { ReactNode } from "react";

import { EmptyKnowledgeState } from "./empty-knowledge-state";

interface MemoryListProps {
  title: string;
  items: readonly {
    id: string;
    title: string;
    detail?: string | null;
    state?: string;
    review?: string;
  }[];
  children?: ReactNode;
}

export function MemoryList({ title, items, children }: MemoryListProps) {
  return (
    <section className="card stack memory-card">
      <h2>{title}</h2>
      {items.length === 0 ? (
        <EmptyKnowledgeState />
      ) : (
        <ul className="memory-list">
          {items.map((item) => (
            <li key={item.id}>
              <strong>{item.title}</strong>
              {item.detail ? <p>{item.detail}</p> : null}
              {item.state || item.review ? (
                <p className="muted">{[item.state, item.review].filter(Boolean).join(" · ")}</p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {children}
    </section>
  );
}
