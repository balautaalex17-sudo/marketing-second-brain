"use client";

import Link from "next/link";
import { OperatorIcon } from "../operator-icon";
import { EvidenceInspector, EvidenceLink } from "@/components/operator/evidence-inspector";
import { FreshnessLabel, PageHeader, StatusBadge } from "@/components/operator/primitives";
import type { DiagnosisView } from "@/lib/operator/diagnosis-service";

function List({ items, empty }: { items: readonly string[]; empty: string }) {
  return items.length ? (
    <ul className="op-limitations">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  ) : (
    <p className="op-meta">{empty}</p>
  );
}

export function Diagnosis({ model }: { model: DiagnosisView }) {
  const available = model.status === "DIAGNOSIS_AVAILABLE";

  return (
    <>
      <PageHeader
        title="Diagnosis"
        description="A reading of the evidence, with the limits in view."
        action={<FreshnessLabel at={model.generatedAt} label="Evidence as of" />}
      />
      <EvidenceInspector evidence={model.evidence}>
        <div className="op-diagnosis-top">
          <section className="op-diagnosis-finding">
            <div className="op-section-heading">
              <h2>Decision brief</h2>
              <StatusBadge tone={available ? "info" : "warning"}>
                {available ? "Ready for review" : "Economics unavailable"}
              </StatusBadge>
            </div>
            <h3>{model.finding}</h3>
            <div className="op-diagnosis-facts">
              <div>
                <span>Supporting sources</span>
                <strong>{model.supportingEvidence.length}</strong>
              </div>
              <div>
                <span>Counterevidence</span>
                <strong>{model.counterevidence.length}</strong>
              </div>
              <div>
                <span>Engine weighting</span>
                <strong>
                  {Math.round(model.engineConfidence * 100)}
                  <small>%</small>
                </strong>
              </div>
            </div>
            <p className="op-meta">
              Engine weighting reflects the evidence rules. It is not a forecast, probability of
              success, or approval.
            </p>
          </section>
          <aside className="op-diagnosis-next">
            <span className="op-study-category">Next step</span>
            <OperatorIcon name="direction" />
            <h2>{available ? "Choose a question to test." : "Complete the cost picture."}</h2>
            <p>{model.nextStep}</p>
            {model.synthetic ? (
              <Link
                className="op-button"
                href={
                  available
                    ? "/demo/fieldwork/execution?view=experiments"
                    : "/demo/fieldwork/measurement"
                }
              >
                {available ? "Compare studies" : "Review data"}
                <OperatorIcon name="arrow" />
              </Link>
            ) : null}
          </aside>
        </div>
        <div className="op-diagnosis-evidence">
          {[
            {
              title: "Supporting evidence",
              items: model.supportingEvidence,
              icon: "check" as const,
            },
            { title: "Counterevidence", items: model.counterevidence, icon: "attention" as const },
          ].map((group) => (
            <section className="op-panel" key={group.title}>
              <div className="op-section-heading">
                <h2>{group.title}</h2>
                <OperatorIcon name={group.icon} />
              </div>
              {group.items.length ? (
                group.items.map((item) => (
                  <article className="op-evidence-article" key={item.id}>
                    <h3>{item.title}</h3>
                    <p>{item.excerpt}</p>
                    <EvidenceLink id={item.id}>Inspect source</EvidenceLink>
                  </article>
                ))
              ) : (
                <p className="op-meta">No {group.title.toLowerCase()} references were returned.</p>
              )}
            </section>
          ))}
        </div>
        <section className="op-record-panel op-reasoning-rows">
          {[
            { title: "Alternative explanations", items: model.alternatives },
            { title: "Important unknowns", items: model.unknowns },
            { title: "What would change this conclusion", items: model.conclusionChanges },
            { title: "Limits on this decision", items: model.prohibitedActions },
          ].map((group, index) => (
            <div className="op-reasoning-row" key={group.title}>
              <div>
                <span className="op-count">0{index + 1}</span>
                <h2>{group.title}</h2>
              </div>
              <List items={group.items} empty="No additional records were returned." />
            </div>
          ))}
          <footer className="op-record-footer">
            Advisory review only · Spending and publishing are disabled.
          </footer>
        </section>
      </EvidenceInspector>
    </>
  );
}

export function DemoDiagnosis({ scenario = "blocked" }: { scenario?: string }) {
  const available = scenario === "available";
  const supportingEvidence = [
    {
      id: "august-orders",
      title: "August orders and refunds",
      kind: "Measurement" as const,
      excerpt:
        "120 orders produced €9,600 gross revenue. Four refunds total €320, leaving €9,280 after refunds.",
      source: "Synthetic manual import",
      recordedAt: "2026-09-01T08:30:00Z",
      limitation: "Revenue after refunds is not profit.",
    },
  ];
  const counterevidence = [
    {
      id: "pricing-website",
      title: "Older €72 price page",
      kind: "Source" as const,
      excerpt: "An older website page still lists €72 while the current synthetic brief lists €80.",
      source: "Synthetic website excerpt",
      recordedAt: "2026-08-20T10:00:00Z",
      limitation: "This source must be reviewed before price-facing conclusions.",
    },
  ];
  const model: DiagnosisView = {
    status: available ? "DIAGNOSIS_AVAILABLE" : "ECONOMICS_UNAVAILABLE",
    finding: available
      ? "In this synthetic branch, pricing clarity is the leading explanation to test before changing acquisition."
      : "The synthetic Fieldwork records cannot support a profitability or acquisition conclusion because fulfillment costs are unknown.",
    engineConfidence: available ? 0.42 : 0,
    supportingEvidence,
    counterevidence,
    alternatives: available
      ? [
          "The price mismatch may be a page-maintenance issue rather than customer confusion.",
          "The sample does not show which channel or message created each order.",
        ]
      : ["Missing costs may conceal either healthy or weak contribution economics."],
    unknowns: available
      ? [
          "Whether five target customers can accurately explain the price and offer.",
          "Whether the old €72 page is receiving material traffic.",
        ]
      : ["Packaging, shipping, returns handling, and product costs for August."],
    conclusionChanges: [
      "A corrected price source or a new measurement snapshot changes the synthetic evidence bundle.",
      "Any fulfillment-cost record requires the profitability reading to be recomputed.",
    ],
    nextStep: available
      ? "Compare a pricing-clarity review with a five-customer interview study. Neither predicts uplift."
      : "Add fulfillment costs, then issue a new synthetic snapshot before comparing acquisition or profit decisions.",
    prohibitedActions: ["scale acquisition", "claim causation", "change pricing without approval"],
    evidence: [...supportingEvidence, ...counterevidence],
    generatedAt: "2026-09-01T08:35:00Z",
    synthetic: true,
  };
  return <Diagnosis model={model} />;
}
