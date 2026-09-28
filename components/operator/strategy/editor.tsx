"use client";
import { useState, type FormEvent } from "react";
import { Button, Dialog } from "../intelligence/primitives";
import { approvedChoice } from "@/lib/strategy/model";
import {
  fields,
  sectionNames,
  type Cycle,
  type Priority,
  type Reference,
  type Section,
  type StrategyCommand,
} from "@/lib/strategy/contracts";
import { EvidenceLinks } from "./workspace";

export type Editor =
  | { type: "choice" | "reviewDraft"; section: Section }
  | { type: "cycle" | "settings" | "history" | "reset" }
  | { type: "stage"; id?: string }
  | { type: "propose"; stageId?: string; causeId?: string }
  | { type: "decide"; id: string; decision: Priority["state"] }
  | { type: "move"; id: string; horizon: "Now" | "Next" | "Later" }
  | { type: "investigate" | "details" | "resolve" | "complete" | "review_outcome"; id: string };
function Field({
  label,
  value = "",
  required = false,
  multiline = false,
  type = "text",
  hint,
}: {
  label: string;
  value?: string;
  required?: boolean;
  multiline?: boolean;
  type?: string;
  hint?: string;
}) {
  return (
    <label className="sp-field">
      <span>
        {label}
        {required && " *"}
      </span>
      {multiline ? (
        <textarea name={label} defaultValue={value} required={required} maxLength={4000} rows={3} />
      ) : (
        <input
          name={label}
          type={type}
          defaultValue={value}
          required={required}
          maxLength={4000}
          min={type === "number" ? 1 : undefined}
          max={type === "number" ? 1000 : undefined}
        />
      )}
      {hint && <small>{hint}</small>}
    </label>
  );
}
function RefPicker({
  references,
  selected = [],
  name = "references",
}: {
  references: Reference[];
  selected?: string[];
  name?: string;
}) {
  return (
    <fieldset className="sp-ref-picker">
      <legend>
        {name === "opposing" ? "Counter-evidence" : "Linked context, evidence & questions"}
      </legend>
      {references.length ? (
        <div>
          {references.map((r) => (
            <label key={r.id}>
              <input
                type="checkbox"
                name={name}
                value={r.id}
                defaultChecked={selected.includes(r.id)}
              />
              <span>
                {r.title}
                <small>{r.kind}</small>
              </span>
            </label>
          ))}
        </div>
      ) : (
        <p>No context records available. Add sources in Context & reasoning.</p>
      )}
    </fieldset>
  );
}
export function StrategyEditor({
  editor,
  cycle,
  references,
  priorities,
  readOnly,
  reviewer,
  pending,
  error,
  close,
  submit,
  reset,
}: {
  editor: Editor;
  cycle?: Cycle;
  references: Reference[];
  priorities: Priority[];
  readOnly: boolean;
  reviewer: boolean;
  pending: boolean;
  error: string;
  close: () => void;
  submit: (command: StrategyCommand) => Promise<void>;
  reset: () => void;
}) {
  const [validation, setValidation] = useState("");
  const p = "id" in editor ? priorities.find((p) => p.id === editor.id) : undefined;
  const choice = "section" in editor && cycle ? approvedChoice(cycle, editor.section) : undefined;
  const draft =
    "section" in editor ? cycle?.drafts.find((d) => d.id === editor.section) : undefined;
  const stage = editor.type === "stage" ? cycle?.stages.find((s) => s.id === editor.id) : undefined;
  const titles: Record<Editor["type"], string> = {
    cycle: "Create planning cycle",
    settings: "Planning cycle settings",
    choice: "Draft strategy revision",
    reviewDraft: "Review strategy revision",
    stage: stage ? "Edit observation & diagnosis" : "Add a journey stage",
    propose: "Propose a priority",
    decide: "Record a decision",
    investigate: "Request evidence",
    details: "Owner & decision checkpoint",
    move: "Change planning horizon",
    resolve: "Resolve prerequisites",
    complete: "Record implementation completed",
    review_outcome: "Review the business outcome",
    history: "Decision history",
    reset: "Reset sample workspace",
  };
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidation("");
    const f = new FormData(event.currentTarget);
    const v = (key: string) => String(f.get(key) ?? "").trim();
    const refs = f.getAll("references").map(String);
    let command: StrategyCommand | undefined;
    if (editor.type === "cycle" || editor.type === "settings")
      command = {
        type: editor.type,
        title: v("Cycle name"),
        capacity: v("Capacity (commitments)") ? Number(v("Capacity (commitments)")) : null,
        nextReview: v("Next review"),
      };
    if (editor.type === "choice")
      command = {
        type: "draft",
        section: editor.section,
        values: Object.fromEntries(fields[editor.section].map((field) => [field, v(field)])),
        rationale: v("Why this choice?"),
        alternatives: v("Alternatives considered"),
        evidenceIds: refs,
      };
    if (editor.type === "stage") {
      const causes = stage?.causes ?? [];
      const newCause = v("Possible contributor");
      command = {
        type: "stage",
        main: f.has("main"),
        stage: {
          id: stage?.id || crypto.randomUUID(),
          title: v("Stage name"),
          metric: v("Metric"),
          value: v("Measured value"),
          definition: v("Metric definition & denominator"),
          window: v("Measurement window / cohort"),
          measuredAt: v("Measured on"),
          assessment: v("Assessment") as "Provisional",
          observation: v("Observation"),
          evidenceIds: refs,
          checks: v("What would change this diagnosis?"),
          causes: newCause
            ? [
                ...causes,
                {
                  id: crypto.randomUUID(),
                  title: newCause,
                  observation: v("Contributor observation"),
                  rationale: v("Why it might contribute"),
                  checks: v("How to investigate"),
                  evidenceIds: refs,
                  opposingIds: f.getAll("opposing").map(String),
                  alternatives: v("Alternative explanations"),
                },
              ]
            : causes,
        },
      };
    }
    if (editor.type === "propose")
      command = {
        type: "propose",
        sourceKey: editor.causeId ? `cause:${editor.causeId}` : "",
        proposal: {
          title: v("Priority title"),
          outcome: v("Intended outcome"),
          measurement: v("How to measure success"),
          why: v("Why now?"),
          stageId: v("Linked bottleneck"),
          evidenceIds: refs,
          evidenceAssessment: v("Evidence assessment & uncertainty"),
          impact: v("Expected impact & basis (estimate)"),
          effort: v("Estimated effort"),
          cost: v("Estimated cost"),
          timeToLearn: v("Time to learn"),
          tradeoffs: v("Main trade-offs"),
          alternatives: v("Alternatives & opportunity cost"),
          dependencies: f.getAll("dependencies").map(String),
          prerequisites: v("Other prerequisites"),
        },
      };
    if (editor.type === "decide")
      command = {
        type: "decide",
        id: editor.id,
        decision: editor.decision,
        reason: v("Decision rationale"),
        reconsider: v("Review date or reconsideration condition"),
      };
    if (editor.type === "investigate")
      command = { type: "investigate", target: editor.id, question: v("Investigation question") };
    if (editor.type === "move")
      command = {
        type: "move",
        id: editor.id,
        horizon: editor.horizon,
        reason: v("Reason for this change"),
        condition: v("Start or reconsideration condition"),
      };
    if (editor.type === "details")
      command = {
        type: "details",
        id: editor.id,
        owner: v("Owner"),
        checkpoint: v("What will be reviewed?"),
        checkpointDate: v("Checkpoint date"),
        checkpointDecision: v("What decision does this enable?"),
      };
    if (editor.type === "resolve" || editor.type === "complete")
      command = { type: editor.type, id: editor.id, reason: v("Evidence or completion notes") };
    if (editor.type === "review_outcome")
      command = {
        type: "review_outcome",
        id: editor.id,
        finding: v("Finding, uncertainty & next decision"),
        evidenceIds: refs,
        reviewLinked: f.has("reviewLinked"),
      };
    if (command) await submit(command);
    else setValidation("This operation is unavailable.");
  }
  return (
    <Dialog
      title={titles[editor.type]}
      onClose={() => {
        if (!pending) close();
      }}
    >
      {(error || validation) && (
        <div className="sp-error" role="alert">
          {error || validation}
        </div>
      )}
      {editor.type === "history" ? (
        <div className="sp-full-history">
          {cycle?.events.length ? (
            [...cycle.events].reverse().map((e) => (
              <article key={e.id}>
                <h3>{e.detail}</h3>
                <p>
                  {new Date(e.at).toLocaleString()} · {e.actor} · Strategy v{e.strategyVersion}
                </p>
                <EvidenceLinks ids={e.evidenceIds} references={references} />
              </article>
            ))
          ) : (
            <p>No decisions recorded yet.</p>
          )}
        </div>
      ) : editor.type === "reset" ? (
        <>
          <p>
            Remove the saved changes to this illustrative sample and restore its initial state?
            Connected business records are unaffected.
          </p>
          <Button danger onClick={reset}>
            Reset sample
          </Button>
        </>
      ) : editor.type === "reviewDraft" ? (
        draft ? (
          <div className="sp-draft-review">
            <p>
              Compare the approved choice with proposed version {draft.version}. Applying it flags
              existing approvals for review and preserves their original scope.
            </p>
            <table>
              <thead>
                <tr>
                  <th>Field</th>
                  <th>Approved</th>
                  <th>Proposed</th>
                </tr>
              </thead>
              <tbody>
                {fields[editor.section].map((f) => (
                  <tr key={f}>
                    <th>{f}</th>
                    <td>{choice?.values[f] || "Not set"}</td>
                    <td>{draft.values[f] || "Not set"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <h3>Reason for revision</h3>
            <p>{draft.rationale}</p>
            <h3>Downstream effects</h3>
            <p>
              {priorities.filter((p) => p.state === "Approved").length} approved commitments will
              need review. No active work will be rewritten.
            </p>
            <ul>
              {priorities
                .filter((p) => p.state === "Approved")
                .map((p) => (
                  <li key={p.id}>{p.title}</li>
                ))}
            </ul>
            <EvidenceLinks ids={draft.evidenceIds} references={references} />
            <div className="sp-actions">
              <Button
                primary
                disabled={readOnly || !reviewer}
                onClick={() =>
                  submit({ type: "apply", section: editor.section, draftId: draft.draftId })
                }
              >
                {pending ? "Saving…" : "Apply reviewed revision"}
              </Button>
              <Button
                disabled={readOnly}
                onClick={() => submit({ type: "discard", section: editor.section })}
              >
                Discard draft
              </Button>
            </div>
            {!reviewer && <p>An owner or admin must approve this revision.</p>}
          </div>
        ) : (
          <p>No draft revision exists for this choice.</p>
        )
      ) : (
        <form className="sp-form" onSubmit={onSubmit}>
          {(editor.type === "cycle" || editor.type === "settings") && (
            <>
              <Field
                label="Cycle name"
                required
                value={editor.type === "settings" ? cycle?.title : ""}
              />
              <Field
                label="Capacity (commitments)"
                type="number"
                value={editor.type === "settings" ? cycle?.capacity?.toString() : ""}
                hint="Maximum unfinished commitments allocated to Now. Leave unset until you know."
              />
              <Field
                label="Next review"
                type="date"
                value={editor.type === "settings" ? cycle?.nextReview : ""}
              />
              {editor.type === "settings" && (
                <Button
                  disabled={readOnly}
                  onClick={() =>
                    submit({
                      type: "cycle",
                      title: "New planning cycle",
                      capacity: null,
                      nextReview: "",
                    })
                  }
                >
                  Create another empty cycle
                </Button>
              )}
            </>
          )}
          {editor.type === "choice" && (
            <>
              <p>
                Editing {sectionNames[editor.section]}. Save a draft first, then review its
                downstream effects before applying.
              </p>
              {fields[editor.section].map((f, i) => (
                <Field
                  key={f}
                  label={f}
                  required={i === 0}
                  value={(draft ?? choice)?.values[f]}
                  multiline={i === 1}
                />
              ))}
              <Field
                label="Why this choice?"
                required
                multiline
                value={(draft ?? choice)?.rationale}
              />
              <Field
                label="Alternatives considered"
                multiline
                value={(draft ?? choice)?.alternatives}
              />
              <RefPicker references={references} selected={(draft ?? choice)?.evidenceIds} />
            </>
          )}
          {editor.type === "stage" && (
            <>
              <Field label="Stage name" required value={stage?.title} />
              <Field label="Metric" value={stage?.metric} />
              <Field
                label="Measured value"
                value={stage?.value}
                hint="Leave empty when unmeasured. Missing data is not zero."
              />
              <Field label="Metric definition & denominator" value={stage?.definition} multiline />
              <Field label="Measurement window / cohort" value={stage?.window} />
              <Field label="Measured on" type="date" value={stage?.measuredAt?.slice(0, 10)} />
              <label className="sp-field">
                Assessment
                <select name="Assessment" defaultValue={stage?.assessment || "Not measured"}>
                  {["Not measured", "Provisional", "Supported", "Disputed"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <Field label="Observation" required multiline value={stage?.observation} />
              <Field label="What would change this diagnosis?" multiline value={stage?.checks} />
              <RefPicker references={references} selected={stage?.evidenceIds} />
              <details>
                <summary>Add a possible contributor</summary>
                <Field label="Possible contributor" />
                <Field label="Contributor observation" multiline />
                <Field label="Why it might contribute" multiline />
                <Field label="How to investigate" multiline />
                <Field label="Alternative explanations" multiline />
                <RefPicker references={references} name="opposing" />
              </details>
              <label className="sp-check">
                <input
                  type="checkbox"
                  name="main"
                  defaultChecked={!cycle?.mainStageId || cycle.mainStageId === stage?.id}
                />
                Use as the main constraint for this cycle
              </label>
            </>
          )}
          {editor.type === "propose" && (
            <>
              <p>This creates a candidate for review. It does not approve or start work.</p>
              <Field label="Priority title" required />
              <Field label="Intended outcome" required multiline />
              <Field label="Why now?" multiline />
              <Field label="How to measure success" />
              <label className="sp-field">
                Linked bottleneck
                <select name="Linked bottleneck" defaultValue={editor.stageId || ""}>
                  <option value="">Cycle goal</option>
                  {cycle?.stages.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </label>
              <RefPicker
                references={references}
                selected={cycle?.stages.find((s) => s.id === editor.stageId)?.evidenceIds}
              />
              <Field label="Evidence assessment & uncertainty" multiline />
              <Field label="Expected impact & basis (estimate)" multiline />
              <div className="sp-form-columns">
                <Field label="Estimated effort" />
                <Field label="Estimated cost" />
              </div>
              <Field label="Time to learn" />
              <Field label="Main trade-offs" multiline />
              <Field label="Alternatives & opportunity cost" multiline />
              <fieldset className="sp-ref-picker">
                <legend>Dependencies</legend>
                {priorities.map((p) => (
                  <label key={p.id}>
                    <input type="checkbox" name="dependencies" value={p.id} />
                    {p.title}
                  </label>
                ))}
              </fieldset>
              <Field label="Other prerequisites" multiline />
            </>
          )}
          {editor.type === "decide" && (
            <>
              <h3>{p?.title}</h3>
              <p>
                Decision: <strong>{editor.decision}</strong>
              </p>
              {editor.decision === "Approved" && (
                <p>
                  Approval creates or retains one roadmap commitment. New approvals enter Next.
                  Allocating capacity and starting execution require separate actions.
                </p>
              )}
              <Field label="Decision rationale" required multiline value={p?.reason} />
              {editor.decision === "Deferred" && (
                <Field
                  label="Review date or reconsideration condition"
                  required
                  value={p?.reconsider}
                  hint="Saved for manual review. No background monitoring is implied."
                />
              )}
              <EvidenceLinks ids={p?.evidenceIds ?? []} references={references} />
            </>
          )}
          {editor.type === "investigate" && (
            <>
              <p>
                Create one linked research draft in the existing workflow. A repeated request opens
                the same investigation.
              </p>
              <Field
                label="Investigation question"
                required
                multiline
                value={
                  p ? `What evidence would support or invalidate ${p.title.toLowerCase()}?` : ""
                }
              />
            </>
          )}
          {editor.type === "move" && (
            <>
              <h3>{p?.title}</h3>
              <p>
                Move to <strong>{editor.horizon}</strong>. Capacity and unresolved dependencies will
                be checked before allocation to Now.
              </p>
              <Field label="Reason for this change" required multiline />
              <Field
                label="Start or reconsideration condition"
                required={editor.horizon === "Later"}
                value={p?.commitment?.condition}
              />
            </>
          )}
          {editor.type === "details" && (
            <>
              <Field
                label="Owner"
                value={p?.commitment?.owner}
                hint="Leave empty to show Unassigned."
              />
              <Field label="What will be reviewed?" value={p?.commitment?.checkpoint} />
              <Field label="Checkpoint date" type="date" value={p?.commitment?.checkpointDate} />
              <Field
                label="What decision does this enable?"
                multiline
                value={p?.commitment?.checkpointDecision}
              />
            </>
          )}
          {(editor.type === "resolve" || editor.type === "complete") && (
            <>
              <p>
                {editor.type === "resolve"
                  ? "Record how the outstanding prerequisites were resolved. Linked initiative dependencies remain governed by their completion state."
                  : "Record implementation completion. The business outcome remains pending until reviewed against evidence."}
              </p>
              <Field label="Evidence or completion notes" required multiline />
            </>
          )}
          {editor.type === "review_outcome" && (
            <>
              <p>
                Describe the observed outcome, uncertainty and next decision. This review is a local
                observation, not proof of causal improvement or a promoted global lesson.
              </p>
              <Field label="Finding, uncertainty & next decision" required multiline />
              <label className="sp-checkbox">
                <input type="checkbox" name="reviewLinked" />
                Request review of priorities that share this evidence or depend on this work
              </label>
              <RefPicker references={references} />
            </>
          )}
          <footer>
            <Button disabled={pending} onClick={close}>
              Cancel
            </Button>
            <Button
              type="submit"
              primary
              disabled={
                readOnly || (["decide", "review_outcome"].includes(editor.type) && !reviewer)
              }
            >
              {pending ? "Saving…" : editor.type === "choice" ? "Save draft revision" : "Save"}
            </Button>
          </footer>
        </form>
      )}
    </Dialog>
  );
}
