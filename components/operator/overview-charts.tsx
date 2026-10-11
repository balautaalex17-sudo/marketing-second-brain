import type { BusinessOverviewVM } from "@/lib/operator/contracts";
import { EvidenceLink } from "./evidence-inspector";
import { GoalFingerprint } from "./goal-fingerprint";
import { OperatorIcon } from "./operator-icon";

export function money(value: number, currency = "EUR") {
  return new Intl.NumberFormat("en-IE", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}
export function RevenueChart({
  data,
}: {
  data: NonNullable<BusinessOverviewVM["reconciliation"]>;
}) {
  const scale = 178 / Math.max(data.gross, data.net, 1);
  const grossHeight = data.gross * scale,
    netHeight = data.net * scale,
    refundHeight = data.refunds * scale;
  return (
    <figure className="op-revenue-figure">
      <svg
        role="img"
        aria-label={`Revenue reconciliation: ${money(data.gross, data.currency)} gross, ${money(data.refunds, data.currency)} refunds, ${money(data.net, data.currency)} after refunds. Not profit.`}
        viewBox="0 0 560 244"
      >
        <line x1="20" y1="207" x2="540" y2="207" stroke="var(--op-line)" />
        {[28, 104, 180].map((x) => (
          <line
            key={x}
            x1="20"
            y1={x}
            x2="540"
            y2={x}
            stroke="var(--op-line)"
            strokeDasharray="3 5"
          />
        ))}
        <rect x="32" y="29" width="124" height="178" rx="7" fill="var(--chart-subtle)" />
        <rect x="218" y="29" width="124" height="178" rx="7" fill="var(--chart-subtle)" />
        <rect x="404" y="29" width="124" height="178" rx="7" fill="var(--chart-subtle)" />
        <path
          d={`M156 ${207 - grossHeight}H218M342 ${207 - netHeight}H404`}
          stroke="var(--op-muted)"
          strokeWidth="1.3"
          strokeDasharray="4 4"
        />
        <rect
          x="32"
          y={207 - grossHeight}
          width="124"
          height={grossHeight}
          rx="7"
          fill="var(--chart-a)"
        />
        <rect
          x="218"
          y={207 - grossHeight}
          width="124"
          height={Math.max(refundHeight, 2)}
          rx="2"
          fill="var(--chart-c)"
        />
        <rect
          x="404"
          y={207 - netHeight}
          width="124"
          height={netHeight}
          rx="7"
          fill="var(--chart-b)"
        />
        <text x="94" y="15" textAnchor="middle">
          {money(data.gross, data.currency)}
        </text>
        <text x="280" y="15" textAnchor="middle">
          −{money(data.refunds, data.currency)}
        </text>
        <text x="466" y="15" textAnchor="middle">
          {money(data.net, data.currency)}
        </text>
        <text x="94" y="233" textAnchor="middle" className="op-chart-axis">
          Gross revenue
        </text>
        <text x="280" y="233" textAnchor="middle" className="op-chart-axis">
          Refunds
        </text>
        <text x="466" y="233" textAnchor="middle" className="op-chart-axis">
          After refunds
        </text>
      </svg>
    </figure>
  );
}
export function OrderChart({ data }: { data: NonNullable<BusinessOverviewVM["reconciliation"]> }) {
  const percentage =
    data.orders > 0 ? ((data.orders - data.refundedOrders) / data.orders) * 100 : 0;
  return (
    <>
      <div className="op-donut-wrap">
        <svg
          viewBox="0 0 200 200"
          role="img"
          aria-label={`${data.orders - data.refundedOrders} orders not refunded; ${data.refundedOrders} refunded`}
        >
          <circle cx="100" cy="100" r="75" fill="none" stroke="var(--chart-c)" strokeWidth="22" />
          <circle
            cx="100"
            cy="100"
            r="75"
            fill="none"
            stroke="var(--chart-a)"
            strokeWidth="22"
            pathLength="100"
            strokeDasharray={`${percentage} 100`}
            transform="rotate(-90 100 100)"
          />
          <text x="100" y="98" textAnchor="middle" className="op-donut-value">
            {data.orders}
          </text>
          <text x="100" y="121" textAnchor="middle" className="op-chart-axis">
            total orders
          </text>
        </svg>
      </div>
      <div className="op-chart-legend">
        <span>
          <i style={{ background: "var(--chart-a)" }} />
          Not refunded<strong>{data.orders - data.refundedOrders}</strong>
        </span>
        <span>
          <i style={{ background: "var(--chart-c)" }} />
          Refunded<strong>{data.refundedOrders}</strong>
        </span>
      </div>
    </>
  );
}
export function KnowledgeChart({ model }: { model: BusinessOverviewVM }) {
  const rows = [
    { label: "Confirmed", value: model.facts, color: "var(--chart-a)" },
    { label: "Assumptions", value: model.assumptions, color: "var(--chart-b)" },
    { label: "Unknowns", value: model.unknowns, color: "var(--chart-c)" },
  ];
  const max = Math.max(...rows.map((item) => item.value ?? 0), 1);
  return (
    <div className="op-evidence-bars">
      {rows.map((row) => (
        <div key={row.label}>
          <div className="op-bar-label">
            <span>{row.label}</span>
            <strong>{row.value ?? "Unknown"}</strong>
          </div>
          <div className="op-bar-track">
            <span style={{ width: `${((row.value ?? 0) / max) * 100}%`, background: row.color }} />
          </div>
        </div>
      ))}
      <p>Records in your business brief</p>
    </div>
  );
}
export function PerformancePanels({ model, base }: { model: BusinessOverviewVM; base?: string }) {
  return (
    <div className="op-visual-grid">
      <section className="op-chart-panel op-chart-wide">
        <div className="op-section-heading">
          <h2>Revenue reconciliation</h2>
          {model.reconciliation ? (
            <EvidenceLink id={model.reconciliation.evidenceId}>View source</EvidenceLink>
          ) : null}
        </div>
        <p className="op-chart-subtitle">
          {model.reconciliation?.period ?? "No reconciled period"} · Revenue after refunds is not
          profit
        </p>
        {model.reconciliation ? (
          <RevenueChart data={model.reconciliation} />
        ) : (
          <div className="op-chart-empty">
            <OperatorIcon name="data" />
            <h3>No reconciled revenue yet</h3>
            <p>Import revenue and refunds to see how the total is calculated.</p>
          </div>
        )}
      </section>
      <section className="op-chart-panel op-chart-orders">
        <div className="op-section-heading">
          <h2>Order outcomes</h2>
          <OperatorIcon name="orders" />
        </div>
        {model.reconciliation ? (
          <OrderChart data={model.reconciliation} />
        ) : (
          <div className="op-chart-empty">
            <p>Order and refund counts are unavailable.</p>
          </div>
        )}
      </section>
      <section className="op-chart-panel op-chart-evidence">
        <div className="op-section-heading">
          <h2>Your business fingerprint</h2>
          <OperatorIcon name="business" />
        </div>
        <GoalFingerprint
          items={[
            {
              label: "Confirmed",
              value: model.facts,
              href: base ? `${base}/brief?kind=fact` : undefined,
            },
            {
              label: "Hypotheses",
              value: model.assumptions,
              href: base ? `${base}/brief?kind=hypothesis` : undefined,
            },
            {
              label: "Open questions",
              value: model.unknowns,
              href: base ? `${base}/brief?kind=unknown` : undefined,
            },
          ]}
        />
      </section>
    </div>
  );
}
