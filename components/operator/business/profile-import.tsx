"use client";
import { useActionState, useRef, useState } from "react";
import { businessProfileSchema, type BusinessProfile } from "@/lib/pilot/profile-contracts";

export function ProfileImport({
  action,
}: {
  action: (previous: { error: string }, form: FormData) => Promise<{ error: string }>;
}) {
  const [state, submit, pending] = useActionState(action, { error: "" });
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [fileError, setFileError] = useState("");
  const fileSelection = useRef(0);
  return (
    <form action={submit} className="op-flow">
      <label className="field">
        Business information file
        <input
          type="file"
          name="profile"
          accept="application/json,.json"
          required
          disabled={pending}
          onChange={async (event) => {
            const file = event.target.files?.[0];
            const selection = ++fileSelection.current;
            setProfile(null);
            setFileError("");
            if (!file) return;
            if (file.size > 262144) {
              setFileError("Use a profile smaller than 256 KB.");
              return;
            }
            try {
              const parsed = businessProfileSchema.parse(JSON.parse(await file.text()));
              if (selection === fileSelection.current) setProfile(parsed);
            } catch {
              if (selection === fileSelection.current)
                setFileError(
                  "This file is not a valid business profile. Check its sources and record types.",
                );
            }
          }}
        />
      </label>
      {fileError && <p role="alert">{fileError}</p>}
      {profile && (
        <section className="op-panel op-flow" aria-label="Profile preview">
          <h2>{profile.business.name}</h2>
          <p>{profile.business.description}</p>
          <p>
            {profile.facts.length} sourced facts · {profile.hypotheses.length} hypotheses ·{" "}
            {profile.unknowns.length} open questions
          </p>
          <h3>{profile.session.title}</h3>
          <p>{profile.session.question}</p>
          <details>
            <summary>Review the information to be saved</summary>
            {profile.facts.map((fact) => (
              <article key={fact.key}>
                <h4>{fact.label}</h4>
                <p>{fact.statement}</p>
                <p className="op-meta">
                  {profile.sources.find((s) => s.id === fact.sourceId)?.title}. {fact.limitation}
                </p>
              </article>
            ))}
            {profile.hypotheses.map((h) => (
              <article key={h.key}>
                <h4>Hypothesis: {h.label}</h4>
                <p>{h.statement}</p>
              </article>
            ))}
            <ul>
              {profile.unknowns.map((u) => (
                <li key={u.question}>{u.question}</li>
              ))}
            </ul>
          </details>
          <label>
            <input type="checkbox" name="confirmed" value="yes" required disabled={pending} /> I
            reviewed these statements and have permission to use their sources for this business.
          </label>
        </section>
      )}
      {state.error && <p role="alert">{state.error}</p>}
      <p className="op-meta">
        Saves the business, source records, and first session brief together. AI analysis starts
        separately when its connection and budget are ready.
      </p>
      <button className="op-button" disabled={!profile || !!fileError || pending}>
        {pending ? "Saving business…" : "Save business and session brief"}
      </button>
    </form>
  );
}
