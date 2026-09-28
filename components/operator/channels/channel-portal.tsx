"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import type { ChannelSetup, SaveChannelInput } from "@/lib/channels/contracts";
import { recipesFor, type ChannelPortal, type RecipeId } from "@/lib/channels/catalog";

export function ChannelSetupForm({
  channel,
  initial,
  account: initialAccount,
  revision: initialRevision,
  recordId,
  base,
  readOnly,
  canSave,
  save,
}: {
  channel: ChannelPortal;
  initial: ChannelSetup;
  account: string;
  revision: number;
  recordId?: string;
  base: string;
  readOnly: boolean;
  canSave: boolean;
  save: (input: SaveChannelInput) => Promise<{ id?: string; revision?: number; error?: string }>;
}) {
  const [account, setAccount] = useState(initialAccount);
  const [setup, setSetup] = useState(initial);
  const [revision, setRevision] = useState(initialRevision);
  const [savedId, setSavedId] = useState(recordId);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="ch-setup op-panel"
      onSubmit={(event) => {
        event.preventDefault();
        setMessage("");
        setFailed(false);
        startTransition(async () => {
          try {
            const result = await save({ account, setup, revision });
            if (result.error) {
              setFailed(true);
              setMessage(result.error);
              return;
            }
            setRevision(result.revision!);
            setSavedId(result.id);
            setMessage("Setup saved. The account is still unconnected.");
          } catch {
            setFailed(true);
            setMessage(
              "The save did not finish. Your entries are still here; try again or reload to check the saved version.",
            );
          }
        });
      }}
    >
      <div className="ch-section-title">
        <span className="ch-number">01</span>
        <div>
          <h2>Account & setup</h2>
          <p>Record what you have prepared. Only check steps you have completed.</p>
        </div>
      </div>
      <fieldset disabled={readOnly || pending}>
        <legend className="ch-sr-only">{channel.name} setup details</legend>
        <label className="ch-field">
          {channel.accountLabel}
          <input
            value={account}
            onChange={(event) => setAccount(event.target.value)}
            maxLength={200}
            placeholder="Not recorded yet"
            autoComplete="off"
          />
        </label>
        <label className="ch-field">
          Account or profile link <span className="ch-optional">Optional</span>
          <input
            type="url"
            value={setup.profileUrl}
            onChange={(event) => setSetup({ ...setup, profileUrl: event.target.value })}
            maxLength={500}
            placeholder="https://…"
            autoComplete="off"
            aria-describedby="ch-link-help"
          />
        </label>
        <p id="ch-link-help" className="ch-help">
          Use the platform link without query parameters. Keep passwords and API keys out of this
          form.
        </p>
        <div className="ch-checklist">
          {channel.steps.map((step, index) => (
            <label className="ch-check" key={step.id}>
              <input
                type="checkbox"
                checked={setup.completedSteps.includes(step.id)}
                onChange={(event) => {
                  const checked = event.target.checked;
                  setSetup({
                    ...setup,
                    completedSteps: channel.steps
                      .filter((item) =>
                        item.id === step.id ? checked : setup.completedSteps.includes(item.id),
                      )
                      .map((item) => item.id),
                  });
                }}
              />
              <span>
                <strong>
                  {index + 1}. {step.title}
                </strong>
                <span>{step.detail}</span>
              </span>
            </label>
          ))}
        </div>
        <label className="ch-field">
          Setup notes <span className="ch-optional">Optional</span>
          <textarea
            rows={3}
            value={setup.notes}
            onChange={(event) => setSetup({ ...setup, notes: event.target.value })}
            maxLength={2000}
            placeholder="What is ready? What still needs attention?"
          />
        </label>
      </fieldset>
      <div className="ch-save-row">
        <button type="submit" className="op-button" disabled={readOnly || !canSave || pending}>
          {pending ? "Saving…" : "Save setup"}
        </button>
        {savedId && <Link href={`${base}/execution?record=${savedId}`}>View saved history →</Link>}
      </div>
      <p className="ch-help">
        Checked steps are your report, not platform verification. Saving never enables posting or
        spending.
      </p>
      {message && (
        <p className={failed ? "ch-error" : "ch-saved"} role={failed ? "alert" : "status"}>
          {message}
        </p>
      )}
    </form>
  );
}

export function ChannelWorkflows({
  channel,
  base,
  existing,
  readOnly,
  canSave,
  prepare,
}: {
  channel: ChannelPortal;
  base: string;
  existing: Partial<Record<RecipeId, string>>;
  readOnly: boolean;
  canSave: boolean;
  prepare: (recipeId: RecipeId) => Promise<{ id?: string; error?: string }>;
}) {
  const [records, setRecords] = useState(existing);
  const [error, setError] = useState("");
  const [active, setActive] = useState<RecipeId | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <section className="ch-workflows op-panel" aria-labelledby="ch-workflow-title">
      <div className="ch-section-title">
        <span className="ch-number">02</span>
        <div>
          <h2 id="ch-workflow-title">Build the workflow</h2>
          <p>Prepare reviewable work in Execution. These are drafts, not running automations.</p>
        </div>
      </div>
      {recipesFor(channel).map((recipe) => (
        <article className="ch-recipe" key={recipe.id}>
          <h3>{recipe.name}</h3>
          <p className="ch-recipe-flow">{recipe.detail}</p>
          <p>{recipe.output}</p>
          {records[recipe.id] ? (
            <Link
              className="op-button op-button-secondary"
              href={`${base}/execution?record=${records[recipe.id]}`}
            >
              Open saved draft →
            </Link>
          ) : (
            <button
              type="button"
              className="op-button op-button-secondary"
              disabled={readOnly || !canSave || pending}
              onClick={() => {
                setError("");
                setActive(recipe.id);
                startTransition(async () => {
                  try {
                    const result = await prepare(recipe.id);
                    if (result.error) setError(result.error);
                    else if (result.id)
                      setRecords((previous) => ({ ...previous, [recipe.id]: result.id }));
                  } catch {
                    setError(
                      "The draft could not be confirmed. Reload to check before trying again.",
                    );
                  }
                });
              }}
            >
              {pending && active === recipe.id ? "Preparing…" : "Prepare draft"}
            </button>
          )}
        </article>
      ))}
      {error && (
        <p className="ch-error" role="alert">
          {error}
        </p>
      )}
      <div className="ch-connection-note">
        <strong>Live automation: not connected</strong>
        <p>{channel.connectionRequirement}</p>
      </div>
    </section>
  );
}
