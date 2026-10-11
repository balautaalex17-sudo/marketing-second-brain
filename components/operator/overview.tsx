import Link from "next/link";
import type { BusinessOverviewVM } from "@/lib/operator/contracts";
import { EvidenceInspector, EvidenceLink } from "./evidence-inspector";
import { PageHeader, StatusBadge } from "./primitives";
import { OperatorIcon } from "./operator-icon";
import { FolderMetric } from "./folder-metric";
import { PerformancePanels, money } from "./overview-charts";

export function Overview({ model, base }: { model: BusinessOverviewVM; base: string }) {
  const data = model.reconciliation;
  const metrics = [
    {
      label: "Revenue after refunds",
      value:
        model.metrics.find((item) => item.label === "Revenue after refunds")?.value ??
        "Not available",
      detail: data
        ? money(data.gross, data.currency) +
          " gross · " +
          money(data.refunds, data.currency) +
          " refunded"
        : "Awaiting revenue and refund records",
      id: data?.evidenceId,
      tone: "mint" as const,
    },
    {
      label: "Orders recorded",
      value: model.metrics.find((item) => item.label === "Orders")?.value ?? "Not available",
      detail: data ? data.refundedOrders + " refunded · " + data.period : "Awaiting order records",
      id: data?.evidenceId,
      tone: "blue" as const,
    },
    {
      label: "Contribution profit",
      value: model.metrics.find((item) => item.label === "Contribution profit")?.value ?? "Unknown",
      detail:
        model.metrics.find((item) => item.label === "Contribution profit")?.detail ??
        "Cost records unavailable",
      id: "costs",
      tone: "coral" as const,
    },
  ];
  return (
    <>
      <PageHeader
        title="Overview"
        description={model.business.name}
        action={
          <div className="op-actions">
            <span className="op-snapshot-date">
              <OperatorIcon name="calendar" />
              {data?.period ?? "Latest available"}
            </span>
            <Link className="op-button op-button-secondary" href={base + "/measurement"}>
              <OperatorIcon name="data" />
              View data
            </Link>
          </div>
        }
      />
      <EvidenceInspector evidence={model.evidence}>
        <section className="op-folder-grid" aria-label="Business performance">
          {metrics.map((metric) => (
            <FolderMetric
              key={metric.label}
              {...metric}
              action={
                metric.id && model.evidence.some((item) => item.id === metric.id) ? (
                  <EvidenceLink id={metric.id}>
                    <span className="sr-only">Inspect {metric.label.toLowerCase()}</span>
                    <OperatorIcon name="arrow" />
                  </EvidenceLink>
                ) : undefined
              }
            />
          ))}
        </section>
        <PerformancePanels model={model} base={base} />
        <div className="op-dashboard-bottom">
          <section className="op-review-panel">
            <div className="op-section-heading">
              <h2>
                Needs your attention <span className="op-count">{model.reviewItems.length}</span>
              </h2>
              <Link className="op-text-link" href={base + "/reviews"}>
                All reviews <OperatorIcon name="arrow" />
              </Link>
            </div>
            {model.reviewItems.length ? (
              <div className="op-review-rows">
                <div className="op-review-columns" aria-hidden="true">
                  <span>Decision</span>
                  <span>Status</span>
                  <span>Review</span>
                </div>
                {model.reviewItems.map((item, index) => (
                  <details className="op-review-row" key={item.id}>
                    <summary>
                      <span className="op-review-number">{String(index + 1).padStart(2, "0")}</span>
                      <span className="op-review-title">{item.title}</span>
                      <StatusBadge tone={item.tone}>{item.status}</StatusBadge>
                      <OperatorIcon name="chevron" />
                    </summary>
                    <div className="op-review-expanded">
                      <p>{item.detail}</p>
                      <Link className="op-text-link" href={item.href}>
                        Open review <OperatorIcon name="arrow" />
                      </Link>
                    </div>
                  </details>
                ))}
              </div>
            ) : (
              <div className="op-inline-empty">
                <h3>No pending reviews returned</h3>
                <p>Keep the business brief current as new evidence arrives.</p>
              </div>
            )}
            <div className="op-review-footnote">
              <OperatorIcon name="info" />
              <span>
                {model.dataStatus}. {model.dataDetail}
              </span>
            </div>
          </section>
          <section className="op-next-panel">
            <div className="op-section-heading">
              <h2>Your next decision</h2>
              <OperatorIcon name="direction" />
            </div>
            <div className="op-next-body">
              <span className="op-next-kicker">Needs your review</span>
              <h3>{model.nextAction.reason ?? "Review the business evidence"}</h3>
              <p>
                {model.synthetic && model.reviewItems.length > 0
                  ? "The older website price and the confirmed offer disagree. Inspect both sources before making a change."
                  : model.brief}
              </p>
              <Link className="op-button" href={model.nextAction.href}>
                {model.nextAction.label}
                <OperatorIcon name="arrow" />
              </Link>
            </div>
            <div className="op-next-footer">
              <OperatorIcon name="lock" />
              Review and draft only. Execution disabled.
            </div>
          </section>
        </div>
        <div className="op-dashboard-notes">
          <details>
            <summary>
              Recent changes <span>{model.changes.length}</span>
            </summary>
            <ol className="op-timeline">
              {model.changes.map((change) => (
                <li key={change.id}>
                  <Link href={change.href}>{change.title}</Link>
                  <p>{change.detail}</p>
                </li>
              ))}
            </ol>
          </details>
          <details>
            <summary>
              Context and limitations <OperatorIcon name="info" />
            </summary>
            <p>{model.brief}</p>
            <ul className="op-limitations">
              {model.limitations.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <Link className="op-text-link" href={base + "/diagnosis"}>
              Inspect diagnosis →
            </Link>
          </details>
        </div>
      </EvidenceInspector>
    </>
  );
}
