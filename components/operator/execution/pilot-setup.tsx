"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export function PilotSetup({
  readOnly,
  profile,
  prepare,
}: {
  readOnly: boolean;
  profile: { id: string; businessName: string; asOf: string; reviewConclusion: string };
  prepare: () => Promise<{ error?: string }>;
}) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <details className="op-panel" style={{ padding: 20, marginBottom: 20 }}>
      <summary>Prepare a business profitability pilot</summary>
      <p>
        Create an unapproved work plan in the currently selected business. This does not enable
        billing, paid tools or publication.
      </p>
      <p>
        {profile.businessName} · {profile.asOf}
      </p>
      <p>{profile.reviewConclusion}</p>
      <button
        disabled={readOnly || busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            const result = await prepare();
            if (result.error) throw new Error(result.error);
            router.refresh();
          } catch {
            setError(
              "The pilot plan could not be saved. Verify the selected business and current write access.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        Prepare payment-readiness work
      </button>
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
