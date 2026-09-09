"use client";

import { EvidenceInspector, EvidenceLink } from "@/components/operator/evidence-inspector";
import { BlockerPanel, DataTable, PageHeader, StatusBadge } from "@/components/operator/primitives";
import type { LedgerView } from "@/lib/operator/diagnosis-service";

export function Experiments({ model, base }: { model: LedgerView; base: string }) {
  return (
    <>
      <PageHeader
        title="Experiments"
        description="Compare reviewed work and inspect persisted Ledger history. Execution remains disabled."
      />
      <EvidenceInspector evidence={model.evidence}>
        <div className="op-flow">
          <BlockerPanel title="Real plan generation is blocked">
            <p>
              The production candidate-composition provider is missing. The workspace cannot
              generate candidates, construct a Ledger draft, or save a real plan without that
              authoritative chain.
            </p>
          </BlockerPanel>
          <section className="op-panel">
            <div className="op-section-heading">
              <div>
                <StatusBadge tone="info">READ ONLY</StatusBadge>
                <h2>Persisted Ledger history</h2>
              </div>
              <span className="op-meta">RLS-scoped business records</span>
            </div>
            {model.experiments.length ? (
              <DataTable caption="Persisted Experiment Ledger history">
                <thead>
                  <tr>
                    <th>Experiment</th>
                    <th>State</th>
                    <th>Primary metric</th>
                    <th>History</th>
                    <th>Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {model.experiments.map((experiment) => (
                    <tr key={experiment.id}>
                      <td>
                        <strong>{experiment.title}</strong>
                        <p className="op-meta">{experiment.hypothesis}</p>
                        <EvidenceLink id={experiment.evidenceId}>
                          Inspect Ledger record
                        </EvidenceLink>
                      </td>
                      <td>
                        <StatusBadge>{experiment.state.replaceAll("_", " ")}</StatusBadge>
                      </td>
                      <td>{experiment.primaryMetric}</td>
                      <td>{experiment.transitionCount} transitions</td>
                      <td>
                        <time dateTime={experiment.updatedAt}>
                          {new Intl.DateTimeFormat("en-GB", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          }).format(new Date(experiment.updatedAt))}
                        </time>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            ) : (
              <div className="op-inline-empty">
                <h3>No persisted Ledger experiments</h3>
                <p>
                  No historical records are available for this business. A real draft cannot be
                  created until candidate composition is integrated.
                </p>
              </div>
            )}
          </section>
          <section className="op-panel">
            <h2>What becomes available later</h2>
            <p className="op-prose">
              When an authoritative candidate-composition provider is present, it must feed the
              existing atomic Ledger adapter. This page does not substitute a client-side or
              UI-generated draft.
            </p>
            <a className="op-text-link" href={`${base}/diagnosis`}>
              Return to diagnosis <span aria-hidden="true">→</span>
            </a>
          </section>
        </div>
      </EvidenceInspector>
    </>
  );
}
