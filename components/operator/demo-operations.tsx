"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  PageHeader,
  StatusBadge,
  BlockerPanel,
  ReviewDiff,
  ActionAvailability,
  DataTable,
} from "./primitives";
import { OperatorIcon } from "./operator-icon";
import { DEMO_BASE } from "@/lib/operator/demo-fixtures";

export function DemoActivity() {
  const query = useSearchParams();
  const failuresOnly = query.get("filter") === "failures";
  const rows = [
    {
      title: "August orders reconciled",
      detail: "120 orders and four refunds reviewed. Fulfillment costs remain unknown.",
      status: "Confirmed",
      href: "/measurement",
      at: "1 September · 08:35 UTC",
    },
    {
      title: "Website ingestion failed",
      detail:
        "The synthetic source returned an unavailable response. Open Business to review retained evidence.",
      status: "Failed",
      href: "/brief",
      at: "1 September · 08:20 UTC",
    },
    {
      title: "Pricing conflict recorded",
      detail: "An older source lists €72; the founder brief confirms €80.",
      status: "Needs review",
      href: "/brief?candidate=pricing-website",
      at: "1 September · 08:15 UTC",
    },
    {
      title: "Provider stop outcome unknown",
      detail:
        "The example stop request has no provider confirmation. Do not assume the campaign is paused.",
      status: "Unknown",
      href: "/canary?scenario=unknown",
      at: "Synthetic scenario · no provider contacted",
    },
  ];

  const visibleRows = rows.filter((row) => !failuresOnly || row.status === "Failed");
  return (
    <>
      <PageHeader title="Activity" description="Follow the evidence, from source to decision." />
      <div className="op-record-layout">
        <section className="op-record-panel">
          <div className="op-record-heading">
            <nav className="op-tabs" aria-label="Activity filters">
              <Link
                href={DEMO_BASE + "/activity"}
                aria-current={!failuresOnly ? "page" : undefined}
              >
                All activity <span className="op-count">4</span>
              </Link>
              <Link
                href={DEMO_BASE + "/activity?filter=failures"}
                aria-current={failuresOnly ? "page" : undefined}
              >
                Failures <span className="op-count">1</span>
              </Link>
            </nav>
            <span className="op-meta">Latest first</span>
          </div>
          <DataTable caption="Fieldwork activity">
            <thead>
              <tr>
                <th>Event</th>
                <th>Status</th>
                <th>
                  <span className="sr-only">Inspect</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr key={row.title}>
                  <td>
                    <div className="op-record-title">
                      <span
                        className={
                          "op-record-icon " + (row.status === "Failed" ? "op-record-icon-2" : "")
                        }
                      >
                        <OperatorIcon
                          name={
                            row.status === "Failed"
                              ? "attention"
                              : row.status === "Confirmed"
                                ? "data"
                                : "activity"
                          }
                        />
                      </span>
                      <div>
                        <Link href={DEMO_BASE + row.href}>{row.title}</Link>
                        <p>{row.detail}</p>
                        <time>{row.at}</time>
                      </div>
                    </div>
                  </td>
                  <td>
                    <StatusBadge
                      tone={
                        row.status === "Failed"
                          ? "danger"
                          : row.status === "Confirmed"
                            ? "success"
                            : "warning"
                      }
                    >
                      {row.status}
                    </StatusBadge>
                  </td>
                  <td>
                    <Link
                      className="op-icon-button"
                      href={DEMO_BASE + row.href}
                      aria-label={"Inspect " + row.title}
                    >
                      <OperatorIcon name="arrow" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
          <footer className="op-record-footer">
            {visibleRows.length} synthetic events · 1 September 2026
          </footer>
        </section>
        <aside className="op-activity-aside">
          <h2>At a glance</h2>
          <div className="op-activity-number">
            <strong>4</strong>
            <span>recorded events</span>
          </div>
          <div
            className="op-event-strip"
            aria-label="One confirmed, one failed, one needs review, one unknown"
          >
            <i />
            <i />
            <i />
            <i />
          </div>
          <ul className="op-event-legend">
            {["Confirmed", "Failed", "Needs review", "Unknown"].map((label, index) => (
              <li key={label}>
                <span>
                  <i className={"op-event-dot-" + index} />
                  {label}
                </span>
                <strong>1</strong>
              </li>
            ))}
          </ul>
          <div className="op-activity-note">
            <OperatorIcon name="info" />
            <p>
              Each event retains its source and outcome. A failed import keeps the last available
              evidence.
            </p>
          </div>
          <Link className="op-text-link" href={DEMO_BASE + "/reviews"}>
            Open review inbox <OperatorIcon name="arrow" />
          </Link>
        </aside>
      </div>
    </>
  );
}

export function DemoCanary() {
  const query = useSearchParams();
  const pathname = usePathname();
  const [requested, setRequested] = useState(false);
  const scenario = query.get("scenario") ?? "package";
  const stop =
    scenario === "confirmed"
      ? "Confirmed paused"
      : scenario === "acknowledged"
        ? "Acknowledged"
        : scenario === "unknown"
          ? "Unknown outcome"
          : requested
            ? "Pending dispatch"
            : "Not requested";
  return (
    <>
      <PageHeader
        title="Campaign package review"
        description="Inspect the exact package, limits and stopping conditions."
        meta={<StatusBadge tone="warning">Simulation · no real spending</StatusBadge>}
      />
      <div className="op-content-grid op-package-layout">
        <div className="op-flow">
          <section className="op-panel">
            <div className="op-section-heading">
              <h2>Fieldwork · Pricing clarity check</h2>
              <StatusBadge>Draft package</StatusBadge>
            </div>
            <dl className="op-definition-pairs">
              <div>
                <dt>Exact account</dt>
                <dd>Synthetic Meta account · DEMO-01</dd>
              </div>
              <div>
                <dt>Destination</dt>
                <dd>fieldwork.example/desk-kit · fictional, not connected</dd>
              </div>
              <div>
                <dt>Proposed limit</dt>
                <dd>€30 lifetime · no approval recorded</dd>
              </div>
              <div>
                <dt>Schedule</dt>
                <dd>
                  6 Sep, 09:00 → 7 Sep, 09:00, 2026
                  <br />
                  Europe/Bucharest · 24 hours
                </dd>
              </div>
              <div>
                <dt>Audience</dt>
                <dd>Independent professionals working from home</dd>
              </div>
            </dl>
          </section>
          <section className="op-panel op-creative-panel">
            <h2>Creative comparison</h2>
            <ReviewDiff
              beforeLabel="Creative A · synthetic draft"
              afterLabel="Creative B · synthetic draft"
              before={
                <>
                  <Image
                    src="/fieldwork/desk-kit.svg"
                    alt="Illustrated Fieldwork desk kit"
                    width={720}
                    height={400}
                    unoptimized
                    className="op-creative-art"
                  />
                  <h3>Your desk, ready for focus</h3>
                  <p>Desk mat, reusable planning pad and cable organiser. Complete kit €80.</p>
                </>
              }
              after={
                <>
                  <Image
                    src="/fieldwork/workspace-cover.svg"
                    alt="Illustrated desk kit arranged for a workday"
                    width={1440}
                    height={240}
                    unoptimized
                    className="op-creative-art op-creative-art-wide"
                  />
                  <h3>A reusable setup for your workday</h3>
                  <p>One desk kit. Three everyday essentials. €80, delivery shown at checkout.</p>
                </>
              }
            />
          </section>
          <section className="op-panel">
            <h2>Prerequisites and stop rules</h2>
            <ul className="op-limitations">
              <li>Resolve the €72 / €80 source conflict before package approval.</li>
              <li>Supply fulfillment costs before assessing acquisition economics.</li>
              <li>Stop on destination-price drift, stale evidence or monitoring failure.</li>
              <li>The local budget governor is not a guaranteed provider billing cap.</li>
            </ul>
          </section>
        </div>
        <aside className="op-flow">
          <BlockerPanel title="Review does not authorize spending">
            No live account or approval is attached. This fixture cannot publish a campaign.
          </BlockerPanel>
          <section className="op-panel">
            <h2>Stop status</h2>
            <div role="status" className="op-feedback">
              <StatusBadge tone={scenario === "confirmed" ? "success" : "warning"}>
                {stop}
              </StatusBadge>
            </div>
            <p className="op-prose">
              A request is not confirmation. Provider acknowledgement and confirmed pause are
              separate states.
            </p>
            <ol className="op-timeline">
              <li>Requested</li>
              <li>Pending dispatch</li>
              <li>Acknowledged by provider</li>
              <li>Confirmed paused</li>
            </ol>
            {scenario === "package" ? (
              <button
                type="button"
                className="op-button op-button-secondary"
                disabled={requested}
                onClick={() => setRequested(true)}
              >
                {requested ? "Request recorded in simulation" : "Request simulated stop"}
              </button>
            ) : null}
            {requested ? (
              <p className="op-meta">No dispatcher is running. The simulation remains pending.</p>
            ) : null}
          </section>
          <ActionAvailability
            label="Authorize spending"
            reason="Unavailable in this task. No real spending approvals can be created."
          />
        </aside>
      </div>
      <section className="op-section">
        <h2>Inspect a synthetic monitoring state</h2>
        <nav className="op-actions" aria-label="Simulation monitoring states">
          {[
            ["package", "Package"],
            ["unknown", "Unknown outcome"],
            ["acknowledged", "Acknowledged"],
            ["confirmed", "Confirmed paused"],
          ].map(([id, label]) => (
            <Link
              key={id}
              className="op-button op-button-secondary"
              href={`${pathname}?scenario=${id}`}
              aria-current={scenario === id ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
      </section>
    </>
  );
}
