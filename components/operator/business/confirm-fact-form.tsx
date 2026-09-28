"use client";

import { useActionState, useState } from "react";
import { recordTitle } from "@/lib/operator/brief-explorer";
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
  const [label, setLabel] = useState(recordTitle(candidate));
  const [factKey, setFactKey] = useState(
    candidate.title
      .toLowerCase()
      .replaceAll(/[^a-z0-9]+/g, "_")
      .replaceAll(/^_|_$/g, "")
      .slice(0, 200),
  );
  return (
    <form action={formAction} className="op-form" onReset={(event) => event.preventDefault()}>
      <input type="hidden" name="businessId" value={businessId} />
      <input type="hidden" name="evidenceId" value={candidate.promotionEvidenceId ?? ""} />
      <label>
        Fact label
        <input
          name="label"
          aria-label="Fact label"
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          required
          maxLength={300}
        />
      </label>
      <details>
        <summary>Advanced: fact identifier</summary>
        <label>
          Fact key
          <input
            name="factKey"
            aria-label="Fact key"
            value={factKey}
            onChange={(event) => setFactKey(event.target.value)}
            required
            maxLength={200}
          />
        </label>
      </details>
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
