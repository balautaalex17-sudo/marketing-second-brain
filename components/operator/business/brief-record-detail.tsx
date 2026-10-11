import Link from "next/link";
import type { BusinessBriefView } from "@/lib/operator/business-service";
import type { BriefRecord } from "@/lib/operator/brief-explorer";
import { readableLabel } from "@/lib/operator/brief-explorer";
import { buildProductConfirmationExperience } from "@/lib/product-brain/confirmation-queue";
import { CandidateReview } from "./candidate-review";
import { ConfirmFactForm } from "./confirm-fact-form";
import type { BriefAction } from "./business-brief";

export function ReadableValue({ value }: { value: unknown }) {
  if (
    value &&
    typeof value === "object" &&
    "amount_minor" in value &&
    "currency" in value &&
    typeof value.amount_minor === "number" &&
    typeof value.currency === "string"
  ) {
    return (
      <>
        <p>
          {value.currency} {(value.amount_minor / 100).toFixed(2)}
        </p>
        <ReadableValue
          value={Object.fromEntries(
            Object.entries(value).filter(([key]) => key !== "amount_minor" && key !== "currency"),
          )}
        />
      </>
    );
  }
  if (value == null || value === "") return <p className="ex-muted">No value recorded.</p>;
  if (Array.isArray(value))
    return (
      <ul className="ex-value-list">
        {value.map((item, index) => (
          <li key={index}>
            <ReadableValue value={item} />
          </li>
        ))}
      </ul>
    );
  if (typeof value === "object")
    return (
      <dl className="ex-value">
        {Object.entries(value).map(([key, item]) => (
          <div key={key}>
            <dt>{readableLabel(key)}</dt>
            <dd>
              <ReadableValue value={item} />
            </dd>
          </div>
        ))}
      </dl>
    );
  return <p>{typeof value === "boolean" ? (value ? "Yes" : "No") : String(value)}</p>;
}
export function BriefRecordDetail({
  record,
  model,
  base,
  reviewAction,
  confirmFactAction,
}: {
  record: BriefRecord;
  model: BusinessBriefView;
  base: string;
  reviewAction: BriefAction;
  confirmFactAction: BriefAction;
}) {
  const evidence = model.evidence.find((item) => item.id === record.id);
  const candidate = record.product;
  const review =
    candidate?.kind === "EXTRACTION_CANDIDATE" && record.needsReview
      ? buildProductConfirmationExperience([candidate]).reviewQueue[0]
      : undefined;
  const canReview = ["owner", "admin", "editor"].includes(model.role);
  const canConfirm = ["owner", "admin"].includes(model.role);
  return (
    <div className="ex-detail-body">
      <span className={`ex-state ${record.kind === "FACT" ? "ex-confirmed" : ""}`}>
        {record.state}
      </span>
      <h2>{record.title}</h2>
      {record.conflict && (
        <p className="ex-notice" role="note">
          Conflicting evidence. Resolve the disagreement before relying on this record.
        </p>
      )}
      <div className="ex-record-value">
        <ReadableValue value={record.value} />
      </div>
      {record.detail && <p>{record.detail}</p>}
      {record.nextEvidence && (
        <section>
          <h3>Evidence needed</h3>
          <p>{record.nextEvidence}</p>
        </section>
      )}
      <section id="record-evidence">
        <h3>Supporting evidence</h3>
        {evidence ? (
          <>
            <p>{evidence.source}</p>
            {evidence.sourceUrl && /^https?:\/\//.test(evidence.sourceUrl) && (
              <a href={evidence.sourceUrl} target="_blank" rel="noreferrer">
                Open original source ↗
              </a>
            )}
            {evidence.recordedAt && (
              <p className="ex-muted">
                Source recorded{" "}
                {new Date(evidence.recordedAt).toLocaleDateString("en-GB", { timeZone: "UTC" })}
              </p>
            )}
            {evidence.limitation && <p className="ex-muted">{evidence.limitation}</p>}
          </>
        ) : (
          <p>Supporting evidence is unavailable. Reload this record before relying on it.</p>
        )}
      </section>
      {review && (
        <section>
          {canReview ? (
            <CandidateReview
              candidate={review}
              businessId={model.business.id}
              action={reviewAction}
              inline
            />
          ) : (
            <p className="ex-notice">
              Read-only access. Ask a business editor, admin, or owner to review this candidate.
            </p>
          )}
        </section>
      )}
      {candidate?.kind === "EXTRACTION_CANDIDATE" && !record.needsReview && (
        <section>
          <h3>Fact confirmation</h3>
          {record.ready && canConfirm ? (
            <>
              <p>
                Reviewing a candidate does not make it a fact. Confirm only after checking the
                supporting evidence.
              </p>
              <ConfirmFactForm
                candidate={candidate}
                businessId={model.business.id}
                action={confirmFactAction}
              />
            </>
          ) : (
            <p className="ex-notice">
              {!canConfirm
                ? "A business owner or admin must confirm facts."
                : candidate.promotionReason
                  ? readableLabel(candidate.promotionReason)
                  : "This candidate is not eligible for fact confirmation. Review its evidence in knowledge & sources."}
            </p>
          )}
        </section>
      )}
      {(record.kind === "UNKNOWN" ||
        record.kind === "HYPOTHESIS" ||
        (candidate?.kind === "EXTRACTION_CANDIDATE" && !record.ready && !record.needsReview)) && (
        <Link href={`${base}/memory`}>Open knowledge & sources →</Link>
      )}
      <details className="ex-metadata">
        <summary>Details</summary>
        <dl className="ex-value">
          <div>
            <dt>Record type</dt>
            <dd>{readableLabel(record.kind)}</dd>
          </div>
          {candidate && (
            <>
              <div>
                <dt>Review status</dt>
                <dd>{readableLabel(candidate.reviewStatus)}</dd>
              </div>
              {candidate.authorityCeiling && (
                <div>
                  <dt>Evidence authority</dt>
                  <dd>{readableLabel(candidate.authorityCeiling)}</dd>
                </div>
              )}
            </>
          )}
          <div>
            <dt>Record reference</dt>
            <dd>{record.id}</dd>
          </div>
        </dl>
        {evidence?.technical && <ReadableValue value={evidence.technical} />}
      </details>
    </div>
  );
}
