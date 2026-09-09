"use client";

import { useActionState } from "react";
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
}: {
  candidate: ProductConfirmationExperience["reviewQueue"][number];
  businessId: string;
  action: (state: CandidateActionState, data: FormData) => Promise<CandidateActionState>;
}) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const sourceText =
    candidate.source?.source_title && typeof candidate.source.source_title === "string"
      ? candidate.source.source_title
      : "Governed source record";
  return (
    <section className="op-panel">
      <div className="op-section-heading">
        <h2>Review candidate</h2>
        <StatusBadge tone={candidate.conflict ? "warning" : "info"}>
          {candidate.conflict ? "Conflicting evidence" : "Pending review"}
        </StatusBadge>
      </div>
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
      <form action={formAction} className="op-form">
        <input type="hidden" name="businessId" value={businessId} />
        <input type="hidden" name="candidateId" value={candidate.id} />
        <input
          type="hidden"
          name="candidateSnapshot"
          value={`${candidate.id}:${candidate.reviewStatus}:${candidate.reviewedAt ?? "pending"}`}
        />
        <label>
          Decision
          <select name="disposition" defaultValue="CONFIRM">
            <option value="CONFIRM">Confirm candidate</option>
            <option value="CORRECT">Correct candidate</option>
            <option value="REJECT">Reject candidate</option>
            <option value="LEAVE_UNKNOWN">Leave unknown</option>
          </select>
        </label>
        <label>
          Correction, if correcting
          <textarea
            name="correctedValue"
            defaultValue={state.correctedValue}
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
