"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import type { ProductConfirmationExperience } from "@/lib/product-brain/confirmation-queue";
import { EvidenceLink } from "@/components/operator/evidence-inspector";
import { ReviewDiff, StatusBadge } from "@/components/operator/primitives";

export interface CandidateActionState {
  readonly status?: "success" | "error";
  readonly message?: string;
  readonly correctedValue?: string;
}
const initialState: CandidateActionState = {};
function titleFor(record: { title: string; value: unknown }) {
  const key = record.title.match(/^([A-Z][A-Z0-9_]+):/)?.[1];
  if (key === "PRODUCT_PRICE" && record.value && typeof record.value === "object") {
    const value = record.value as Record<string, unknown>;
    if (typeof value.amount_minor === "number")
      return `Product price: ${typeof value.currency === "string" ? `${value.currency} ` : ""}${(value.amount_minor / 100).toFixed(2)}`;
  }
  if (key) {
    const text = key.toLowerCase().replaceAll("_", " ");
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  return record.title;
}

export function CandidateReview({
  candidate,
  businessId,
  action,
  inline = false,
}: {
  candidate: ProductConfirmationExperience["reviewQueue"][number];
  businessId: string;
  action: (state: CandidateActionState, data: FormData) => Promise<CandidateActionState>;
  inline?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const [correction, setCorrection] = useState("");
  const [disposition, setDisposition] = useState("CONFIRM");
  const sourceText =
    candidate.source?.source_title && typeof candidate.source.source_title === "string"
      ? candidate.source.source_title
      : "Governed source record";
  if (candidate.kind !== "EXTRACTION_CANDIDATE") {
    return (
      <section className="op-panel op-flow">
        <h2>{candidate.kind === "UNKNOWN" ? "Evidence needed" : "Hypothesis to investigate"}</h2>
        <h3>{titleFor(candidate)}</h3>
        {typeof candidate.value === "string" && <p>{candidate.value}</p>}
        <p>
          Bring supporting evidence into the Brain before reviewing a factual claim. This record
          remains {candidate.kind === "UNKNOWN" ? "an open question" : "an untested hypothesis"}.
        </p>
        <Link className="op-text-link" href={`/app/businesses/${businessId}/memory`}>
          Open business Brain →
        </Link>
      </section>
    );
  }
  return (
    <section className="op-panel">
      <div className="op-section-heading">
        <h2>Review candidate</h2>
        <StatusBadge tone={candidate.conflict ? "warning" : "info"}>
          {candidate.conflict ? "Conflicting evidence" : "Pending review"}
        </StatusBadge>
      </div>
      {!inline && (
        <>
          <p className="op-meta">
            Priority {Math.round(candidate.priorityScore)} · source: {sourceText}
          </p>
          <h3>{titleFor(candidate)}</h3>
          <ReviewDiff
            before={
              <p>
                {candidate.conflict
                  ? "A conflicting record is present. Inspect the linked source before deciding."
                  : "No canonical change is made by this review."}
              </p>
            }
            after={
              <p>
                {typeof candidate.value === "string"
                  ? candidate.value
                  : "This candidate contains structured details. Use a short correction if needed."}
              </p>
            }
            beforeLabel="Current status"
            afterLabel="Candidate statement"
          />
          <EvidenceLink id={candidate.id}>Inspect source evidence</EvidenceLink>
        </>
      )}
      <form action={formAction} className="op-form" onReset={(event) => event.preventDefault()}>
        <input type="hidden" name="businessId" value={businessId} />
        <input type="hidden" name="candidateId" value={candidate.id} />
        <input
          type="hidden"
          name="candidateSnapshot"
          value={`${candidate.id}:${candidate.reviewStatus}:${candidate.reviewedAt ?? "pending"}`}
        />
        <label>
          Decision
          <select
            aria-label="Decision"
            name="disposition"
            value={disposition}
            onChange={(event) => setDisposition(event.target.value)}
          >
            <option value="CONFIRM">Accept candidate for review</option>
            <option value="CORRECT">Correct candidate</option>
            <option value="REJECT">Reject candidate</option>
            <option value="LEAVE_UNKNOWN">Leave unknown</option>
          </select>
        </label>
        <label>
          Correction, if correcting
          <textarea
            aria-label="Correction, if correcting"
            name="correctedValue"
            value={correction}
            onChange={(event) => setCorrection(event.target.value)}
            placeholder="Write the corrected statement in plain language."
            maxLength={1000}
          />
        </label>
        <p className="op-meta">
          Candidate review records a disposition only. It never promotes a canonical fact.
        </p>
        {state.message ? (
          <p
            className={state.status === "error" ? "op-form-error" : "op-feedback"}
            role={state.status === "error" ? "alert" : "status"}
          >
            {state.message}
          </p>
        ) : null}
        <div className="op-actions">
          <button className="op-button" disabled={pending} type="submit">
            {pending ? "Saving review…" : "Save review"}
          </button>
        </div>
      </form>
    </section>
  );
}
