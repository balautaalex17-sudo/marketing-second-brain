"use client";
import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { RevenueChart, OrderChart } from "../overview-charts";
import { OperatorIcon } from "../operator-icon";
import { StatusBadge, DataTable } from "../primitives";
import { demoOverview } from "@/lib/operator/demo-fixtures";
type DemoState = "healthy" | "missing-costs" | "stale" | "failed";
const seedRows = [
  { id: "fw-aug-001", order: "2026-08-04", gross: "80", refund: "0", status: "accepted" },
  { id: "fw-aug-002", order: "2026-08-12", gross: "80", refund: "80", status: "duplicate" },
  { id: "fw-aug-003", order: "2026-08-22", gross: "80", refund: "0", status: "rejected" },
] as const;
const stateCopy: Record<DemoState, { label: string; detail: string }> = {
  healthy: {
    label: "Synthetic healthy",
    detail: "120 August orders reconciled. Fulfillment costs remain unknown.",
  },
  "missing-costs": {
    label: "Costs missing",
    detail: "Add product, shipping and fulfillment costs before assessing contribution profit.",
  },
  stale: {
    label: "Snapshot stale",
    detail: "This August snapshot is outside the review window. Refresh before making a decision.",
  },
  failed: {
    label: "Synthetic import failed",
    detail: "The simulated file could not be validated. No rows were committed.",
  },
};
function readCommitted() {
  try {
    return JSON.parse(localStorage.getItem("fieldwork-demo-data") ?? "{}").committed === true;
  } catch {
    return false;
  }
}
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("operator-import", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("operator-import", callback);
  };
}
export function DemoData({ scenario = "healthy" }: { readonly scenario?: string }) {
  const initial =
    scenario === "missing-costs" || scenario === "stale" || scenario === "failed"
      ? scenario
      : "healthy";
  const [state, setState] = useState<DemoState>(initial);
  const [mappingReady, setMappingReady] = useState(false);
  const [feedback, setFeedback] = useState("");
  const committed = useSyncExternalStore(subscribe, readCommitted, () => false);
  const copy = stateCopy[state];
  const data = demoOverview().reconciliation!;
  function persist(value: boolean) {
    try {
      localStorage.setItem(
        "fieldwork-demo-data",
        JSON.stringify({ rows: seedRows, committed: value }),
      );
      window.dispatchEvent(new Event("operator-import"));
      setFeedback("");
    } catch {
      setFeedback("Browser storage is unavailable. No demo commit was saved.");
    }
  }
  function preview() {
    setMappingReady(true);
    document.getElementById("sample-review")?.scrollIntoView({ block: "nearest" });
  }
  return (
    <div className="op-flow">
      <div className="op-data-summary">
        {[
          {
            label: "Reconciled revenue",
            value: "€9,280",
            note: "After €320 in refunds",
            icon: "revenue" as const,
          },
          {
            label: "Recorded orders",
            value: "120",
            note: "1–31 Aug 2026",
            icon: "orders" as const,
          },
          {
            label: "Contribution profit",
            value: "Unknown",
            note: "Fulfillment costs missing",
            icon: "profit" as const,
          },
        ].map((item) => (
          <section className="op-data-stat" key={item.label}>
            <div>
              <span>{item.label}</span>
              <OperatorIcon name={item.icon} />
            </div>
            <strong>{item.value}</strong>
            <p>{item.note}</p>
          </section>
        ))}
      </div>
      <div className="op-data-charts">
        <section className="op-chart-panel">
          <div className="op-section-heading">
            <h2>August reconciliation</h2>
            <span className="op-meta">Synthetic snapshot</span>
          </div>
          <p className="op-chart-subtitle">Gross revenue → refunds → revenue after refunds</p>
          <RevenueChart data={data} />
        </section>
        <section className="op-chart-panel">
          <div className="op-section-heading">
            <h2>Order outcomes</h2>
            <OperatorIcon name="orders" />
          </div>
          <OrderChart data={data} />
        </section>
        <aside className="op-data-quality">
          <span className="op-study-category">Data readiness</span>
          <h2>
            Revenue is clear.
            <br />
            Costs are still missing.
          </h2>
          <ul className="op-data-checks">
            <li>
              <OperatorIcon name="check" />
              Orders & gross revenue<span>Recorded</span>
            </li>
            <li>
              <OperatorIcon name="check" />
              Refunds<span>Recorded</span>
            </li>
            <li>
              <OperatorIcon name="attention" />
              Fulfillment costs<span>Missing</span>
            </li>
          </ul>
          <p>{copy.detail}</p>
          <Link className="op-button op-button-secondary" href="/demo/fieldwork/diagnosis">
            Inspect decision limits <OperatorIcon name="arrow" />
          </Link>
        </aside>
      </div>
      <section className="op-import-panel" id="sample-review">
        <div className="op-section-heading">
          <div>
            <h2>Import review</h2>
            <p className="op-meta">
              A three-row sample of the review workflow. It does not change the August snapshot.
            </p>
          </div>
          <StatusBadge
            tone={state === "failed" ? "danger" : state === "stale" ? "warning" : "neutral"}
          >
            {copy.label}
          </StatusBadge>
        </div>
        <div className="op-import-layout">
          <div className="op-sample-file">
            <OperatorIcon name="data" />
            <h3>fieldwork-aug-orders.csv</h3>
            <p>3 synthetic sample rows · EUR</p>
            <dl>
              <div>
                <dt>Gross amount</dt>
                <dd>gross</dd>
              </div>
              <div>
                <dt>Refund amount</dt>
                <dd>refund</dd>
              </div>
              <div>
                <dt>Record type</dt>
                <dd>Financial entries</dd>
              </div>
            </dl>
            <button className="op-button op-button-secondary" type="button" onClick={preview}>
              {mappingReady ? "Refresh row preview" : "Preview and map rows"}
              <OperatorIcon name="arrow" />
            </button>
          </div>
          <div className="op-import-review">
            <div className="op-import-counts">
              <span>
                <i />1 accepted
              </span>
              <span>
                <i />1 duplicate
              </span>
              <span>
                <i />1 rejected
              </span>
            </div>
            {mappingReady && state !== "failed" ? (
              <>
                <DataTable caption="Synthetic Fieldwork row review">
                  <thead>
                    <tr>
                      <th>Order date</th>
                      <th>Gross</th>
                      <th>Refund</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {seedRows.map((row) => (
                      <tr key={row.id}>
                        <td>{row.order}</td>
                        <td>€{row.gross}</td>
                        <td>€{row.refund}</td>
                        <td>
                          <StatusBadge
                            tone={
                              row.status === "accepted"
                                ? "success"
                                : row.status === "rejected"
                                  ? "danger"
                                  : "neutral"
                            }
                          >
                            {row.status}
                          </StatusBadge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </DataTable>
                {committed ? (
                  <p className="op-feedback" role="status">
                    Synthetic commit complete. One accepted sample row is saved in this browser.
                  </p>
                ) : (
                  <button type="button" className="op-button" onClick={() => persist(true)}>
                    Commit 1 accepted rows
                  </button>
                )}
              </>
            ) : (
              <div className="op-row-preview-empty">
                <OperatorIcon name={state === "failed" ? "attention" : "data"} />
                <h3>
                  {state === "failed"
                    ? "The sample could not be validated"
                    : "Review before you commit"}
                </h3>
                <p>
                  {state === "failed"
                    ? "Switch to another synthetic scenario to inspect the normal review flow."
                    : "Open the sample to inspect the accepted, duplicate and rejected rows."}
                </p>
              </div>
            )}
            {feedback ? (
              <p role="status" className="op-form-error">
                {feedback}
              </p>
            ) : null}
          </div>
        </div>
      </section>
      <details className="op-details">
        <summary>Change synthetic scenario</summary>
        <div className="op-actions">
          {(Object.keys(stateCopy) as DemoState[]).map((key) => (
            <button
              type="button"
              className="op-button op-button-secondary"
              key={key}
              aria-pressed={state === key}
              onClick={() => {
                setState(key);
                persist(false);
              }}
            >
              {stateCopy[key].label}
            </button>
          ))}
        </div>
      </details>
    </div>
  );
}
