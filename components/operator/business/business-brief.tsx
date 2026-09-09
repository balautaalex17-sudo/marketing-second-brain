import Link from "next/link";
import { displayRecordTitle, type BusinessBriefView } from "@/lib/operator/business-service";
import { EvidenceInspector, EvidenceLink } from "@/components/operator/evidence-inspector";
import {
  BlockerPanel,
  EmptyState,
  PageHeader,
  StatusBadge,
} from "@/components/operator/primitives";
import { CandidateReview } from "./candidate-review";
import { ConfirmFactForm } from "./confirm-fact-form";

function RecordList({
  title,
  records,
  tone,
}: {
  title: string;
  records: NonNullable<BusinessBriefView["product"]>["whatIKnow"];
  tone: "success" | "info" | "warning";
}) {
  return (
    <section className="op-section">
      <div className="op-section-heading">
        <h2>{title}</h2>
        <span className="op-count">{records.length}</span>
      </div>
      {records.length ? (
        <ul className="op-task-list">
          {records.map((record) => (
            <li key={record.id}>
              <div className="op-task-content">
                <StatusBadge tone={record.conflict ? "warning" : tone}>
                  {record.conflict ? "Conflicting" : record.reviewStatus.replaceAll("_", " ")}
                </StatusBadge>
                <h3>{displayRecordTitle(record)}</h3>
                <p>
                  {typeof record.value === "string"
                    ? record.value
                    : "Structured business record. Inspect its source details before relying on it."}
                </p>
                <EvidenceLink id={record.id}>Inspect evidence</EvidenceLink>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="op-meta">No records in this section.</p>
      )}
    </section>
  );
}

export function BusinessBrief({
  model,
  base,
  candidateId,
  reviewAction,
  confirmFactAction,
}: {
  model: BusinessBriefView;
  base: string;
  candidateId?: string;
  reviewAction: typeof import("@/app/(protected)/app/businesses/[businessId]/brief/actions").reviewProductCandidateAction;
  confirmFactAction: typeof import("@/app/(protected)/app/businesses/[businessId]/brief/actions").confirmProductFactAction;
}) {
  const selected =
    model.product?.reviewQueue.find((record) => record.id === candidateId) ??
    model.product?.reviewQueue[0];
  return (
    <>
      <PageHeader
        title="Business brief"
        description="Keep facts, assumptions, unknowns, and conflicting evidence separate. Reviewing a candidate does not change a canonical fact."
        meta={<StatusBadge tone="success">Integrated</StatusBadge>}
      />
      <EvidenceInspector evidence={model.evidence}>
        <div className="op-flow">
          {model.unavailableReason ? (
            <BlockerPanel title="Business evidence needs a refresh">
              <p>{model.unavailableReason}</p>
            </BlockerPanel>
          ) : null}
          {model.product ? (
            <>
              <section className="op-brief">
                <div className="op-section-heading">
                  <h2>{model.business.name}</h2>
                  <Link className="op-text-link" href={`${base}/reviews`}>
                    Open review inbox <span aria-hidden="true">→</span>
                  </Link>
                </div>
                <p className="op-brief-statement">
                  {model.business.description ??
                    "No business description has been recorded yet. Add source-backed records before using this brief for a decision."}
                </p>
                <div className="op-fact-counts">
                  <span>{model.product.whatIKnow.length} confirmed facts</span>
                  <span>{model.product.whatIInferred.length} assumptions</span>
                  <span>{model.product.whatIStillNeed.length} unknowns</span>
                </div>
              </section>
              <div className="op-content-grid">
                <div>
                  <RecordList
                    title="Confirmed facts"
                    records={model.product.whatIKnow}
                    tone="success"
                  />
                  <RecordList
                    title="Assumptions and candidates"
                    records={model.product.whatIInferred}
                    tone="info"
                  />
                  <RecordList
                    title="Unknowns"
                    records={model.product.whatIStillNeed}
                    tone="warning"
                  />
                </div>
                <aside className="op-flow">
                  {selected ? (
                    <CandidateReview
                      candidate={selected}
                      businessId={model.business.id}
                      action={reviewAction}
                    />
                  ) : (
                    <EmptyState title="No candidate needs review">
                      <p>
                        New business evidence will appear here only when the governed review queue
                        returns it.
                      </p>
                    </EmptyState>
                  )}
                  {model.product.factConfirmationQueue.length ? (
                    <section className="op-panel">
                      <div className="op-section-heading">
                        <h2>Eligible fact promotion</h2>
                        <StatusBadge tone="warning">Separate step</StatusBadge>
                      </div>
                      <p className="op-prose">
                        A reviewed candidate still needs explicit evidence-based promotion before it
                        becomes a canonical fact.
                      </p>
                      {model.product.factConfirmationQueue.map((record) => (
                        <ConfirmFactForm
                          key={record.id}
                          businessId={model.business.id}
                          candidate={record}
                          action={confirmFactAction}
                        />
                      ))}
                    </section>
                  ) : null}
                </aside>
              </div>
            </>
          ) : (
            <EmptyState title="Business evidence is unavailable">
              <p>{model.unavailableReason ?? "Refresh this page to load the business brief."}</p>
            </EmptyState>
          )}
        </div>
      </EvidenceInspector>
    </>
  );
}
