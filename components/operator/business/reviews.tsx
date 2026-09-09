import Link from "next/link";
import type { ReviewInboxView } from "@/lib/operator/business-service";
import { EmptyState, PageHeader, StatusBadge } from "@/components/operator/primitives";

export function Reviews({ model, base }: { model: ReviewInboxView; base: string }) {
  return (
    <>
      <PageHeader
        title="Review inbox"
        description="Resolve business evidence and Measurement definitions in their own governed workflows."
        meta={<StatusBadge tone="success">Integrated</StatusBadge>}
      />
      <div className="op-flow">
        {model.unavailableReason ? (
          <p className="op-alert" role="status">
            {model.unavailableReason}
          </p>
        ) : null}
        <section className="op-section">
          <div className="op-section-heading">
            <h2>Business evidence</h2>
            <span className="op-count">{model.candidates.length}</span>
          </div>
          {model.candidates.length ? (
            <ul className="op-task-list">
              {model.candidates.map((candidate) => (
                <li key={candidate.id}>
                  <div className="op-task-content">
                    <StatusBadge tone={candidate.conflict ? "warning" : "info"}>
                      {candidate.conflict ? "Conflicting evidence" : "Candidate review"}
                    </StatusBadge>
                    <h3>
                      {candidate.title
                        .replace(/^([A-Z_]+):.*$/, "$1")
                        .toLowerCase()
                        .replaceAll("_", " ")}
                    </h3>
                    <p>
                      {candidate.blocking
                        ? "This record blocks a decision until it is reviewed."
                        : "Inspect the source and choose a disposition."}
                    </p>
                  </div>
                  <Link
                    className="op-row-arrow"
                    aria-label={`Review ${candidate.title}`}
                    href={`${base}/brief?candidate=${candidate.id}`}
                  >
                    →
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No business candidates waiting">
              <p>
                New candidates will appear here after the governed business review queue returns
                them.
              </p>
            </EmptyState>
          )}
        </section>
        <section className="op-section">
          <div className="op-section-heading">
            <h2>Draft Measurement definitions</h2>
            <span className="op-count">{model.draftDefinitions.length}</span>
          </div>
          {model.draftDefinitions.length ? (
            <ul className="op-task-list">
              {model.draftDefinitions.map((definition) => (
                <li key={definition.id}>
                  <div className="op-task-content">
                    <StatusBadge tone="warning">{definition.kind} definition</StatusBadge>
                    <h3>{definition.title}</h3>
                    <p>{definition.detail}</p>
                  </div>
                  <Link
                    className="op-row-arrow"
                    aria-label={`Review ${definition.title}`}
                    href={`${base}/measurement#definition-${definition.id}`}
                  >
                    →
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="op-inline-empty">No draft Measurement definitions were returned.</p>
          )}
        </section>
      </div>
    </>
  );
}
