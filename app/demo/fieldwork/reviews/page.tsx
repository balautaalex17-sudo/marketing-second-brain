import Link from "next/link";
import { PageHeader, StatusBadge, DataTable } from "@/components/operator/primitives";
import { OperatorIcon } from "@/components/operator/operator-icon";
import { demoOverview } from "@/lib/operator/demo-fixtures";
export default function DemoReviewsPage() {
  const model = demoOverview();
  return (
    <>
      <PageHeader title="Review inbox" description="Three decisions to move Fieldwork forward." />
      <div className="op-record-layout">
        <section className="op-record-panel">
          <div className="op-record-heading">
            <h2>
              Pending reviews <span className="op-count">{model.reviewItems.length}</span>
            </h2>
            <span className="op-meta">Priority order</span>
          </div>
          <DataTable caption="Pending Fieldwork reviews">
            <thead>
              <tr>
                <th>Review</th>
                <th>Area</th>
                <th>Status</th>
                <th>
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {model.reviewItems.map((item, index) => (
                <tr key={item.id}>
                  <td>
                    <div className={"op-record-title"}>
                      <span className={"op-record-icon op-record-icon-" + index}>
                        <OperatorIcon
                          name={index === 0 ? "business" : index === 1 ? "data" : "experiment"}
                        />
                      </span>
                      <div>
                        <Link href={item.href}>{item.title}</Link>
                        <p>{item.detail}</p>
                      </div>
                    </div>
                  </td>
                  <td>{["Business", "Data", "Experiments"][index]}</td>
                  <td>
                    <StatusBadge tone={item.tone}>{item.status}</StatusBadge>
                  </td>
                  <td>
                    <Link
                      className="op-icon-button"
                      aria-label={"Review " + item.title}
                      href={item.href}
                    >
                      <OperatorIcon name="arrow" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
          <footer className="op-record-footer">
            3 reviews · Sources are preserved when you inspect them.
          </footer>
        </section>
        <aside className="op-next-panel">
          <div className="op-next-body">
            <span className="op-study-category">Start here</span>
            <h3>
              One offer.
              <br />
              Two recorded prices.
            </h3>
            <div className="op-price-comparison">
              <span>
                <small>Older page</small>€72
              </span>
              <OperatorIcon name="arrow" />
              <span>
                <small>Confirmed</small>€80
              </span>
            </div>
            <p>
              The current offer and the old website disagree. Compare both before changing what
              customers see.
            </p>
            <Link className="op-button" href="/demo/fieldwork/brief?candidate=pricing-website">
              Review pricing
              <OperatorIcon name="arrow" />
            </Link>
          </div>
          <div className="op-next-footer">
            <OperatorIcon name="lock" />
            Reviewing does not publish a price.
          </div>
        </aside>
      </div>
    </>
  );
}
