"use client";

import { useActionState } from "react";
import type { ProductConfirmationRecord } from "@/lib/product-brain/confirmation-queue";
import type { CandidateActionState } from "./candidate-review";

export function ConfirmFactForm({
  candidate,
  businessId,
  action,
}: {
  candidate: ProductConfirmationRecord;
  businessId: string;
  action: (state: CandidateActionState, data: FormData) => Promise<CandidateActionState>;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="op-form">
      <input type="hidden" name="businessId" value={businessId} />
      <input type="hidden" name="evidenceId" value={candidate.promotionEvidenceId ?? ""} />
      <label>
        Fact label
        <input name="label" defaultValue={candidate.title} required maxLength={300} />
      </label>
      <label>
        Fact key
        <input
          name="factKey"
          defaultValue={candidate.title
            .toLowerCase()
            .replaceAll(/[^a-z0-9]+/g, "_")
            .replaceAll(/^_|_$/g, "")
            .slice(0, 200)}
          required
          maxLength={200}
        />
      </label>
      {state.message ? (
        <p
          className={state.status === "error" ? "op-form-error" : "op-feedback"}
          role={state.status === "error" ? "alert" : "status"}
        >
          {state.message}
        </p>
      ) : null}
      <button className="op-button op-button-secondary" type="submit" disabled={pending}>
        {pending ? "Promoting…" : "Confirm as fact"}
      </button>
    </form>
  );
}
