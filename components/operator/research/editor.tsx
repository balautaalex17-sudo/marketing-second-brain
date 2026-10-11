"use client";
import { useState, type FormEvent } from "react";
import { Button, Dialog } from "../intelligence/primitives";
import {
  blankResearch,
  researchInputSchema,
  statuses,
  type ResearchCommand,
  type ResearchInput,
  type ResearchKind,
  type ResearchRecord,
} from "@/lib/research/contracts";
import type { Cycle, Reference } from "@/lib/strategy/contracts";
import type { IntelRecord } from "@/lib/operator/intelligence";

export type ResearchEditor = {
  action: "save" | "finding" | "opportunity" | "conclude" | "validate" | "status" | "send";
  kind?: ResearchKind;
  item?: ResearchRecord;
  originId?: string;
};
export function ResearchEditorDialog({
  editor,
  cycle,
  references,
  originContext,
  originDecisionIds,
  pending,
  error,
  close,
  submit,
}: {
  editor: ResearchEditor;
  cycle?: Cycle;
  references: Reference[];
  originContext?: IntelRecord;
  originDecisionIds?: string[];
  pending: boolean;
  error: string;
  close: () => void;
  submit: (command: ResearchCommand) => Promise<boolean>;
}) {
  const { item, action } = editor;
  const creating = ["save", "finding", "opportunity"].includes(action);
  const kind =
    action === "finding"
      ? "finding"
      : action === "opportunity"
        ? "opportunity"
        : (item?.kind ?? editor.kind ?? "question");
  const initial =
    action === "save" && item
      ? researchInputSchema.parse(
          Object.fromEntries(
            Object.keys(blankResearch(kind)).map((key) => [key, item[key as keyof ResearchRecord]]),
          ),
        )
      : blankResearch(kind);
  if (action !== "save" && item)
    Object.assign(initial, {
      linkedIds: [item.id],
      origin:
        item.kind === "segment"
          ? "Customer"
          : item.kind === "signal"
            ? "Market"
            : item.kind === "competitor"
              ? "Competitor"
              : "Research",
      area: item.area,
      evidenceIds: item.evidenceIds,
      why: item.why,
    });
  if (action === "opportunity" && item)
    initial.linkedIds = [
      item.id,
      ...(cycle?.research ?? [])
        .filter((f) => f.kind === "finding" && f.linkedIds.includes(item.id))
        .map((f) => f.id),
    ];
  if (editor.originId) {
    const origin = references.find((r) => r.id === editor.originId);
    if (origin)
      Object.assign(initial, {
        title: `Investigate: ${origin.title}`,
        origin:
          origin.kind === "assumption" ? "Assumption" : origin.kind === "gap" ? "Gap" : "Research",
        evidenceIds: [origin.id],
        why: origin.detail,
      });
    if (origin && originContext?.kind === "gap") {
      initial.summary = originContext.description;
      initial.why = originContext.gap?.why || originContext.rationale || origin.detail;
      initial.unknowns =
        originContext.gap?.missingEvidence ??
        (originContext.missing ? [originContext.missing] : []);
      initial.assumptions = originContext.assumed;
      initial.nextAction =
        originContext.gap?.recommendation?.title ?? originContext.validation[0] ?? "";
      const decisions = references.filter(
        (entry) =>
          entry.kind === "decision" &&
          (originDecisionIds ?? originContext.blockedIds).includes(entry.id),
      );
      if (decisions.length)
        initial.why += `\nDecisions affected: ${decisions.map((entry) => entry.title).join(", ")}.`;
    }
  }
  const [form, setForm] = useState<ResearchInput>(initial);
  const [localError, setLocalError] = useState("");
  const title =
    action === "finding"
      ? "Record finding"
      : action === "opportunity"
        ? "Create opportunity"
        : action === "conclude"
          ? "Conclude research"
          : action === "validate"
            ? "Validate as knowledge"
            : action === "send"
              ? "Send to priorities"
              : action === "status"
                ? "Review status"
                : `${item ? "Edit" : "Add"} ${kind === "question" ? "research question" : kind === "signal" ? "market signal" : kind === "segment" ? "customer segment" : kind}`;
  const set = <K extends keyof ResearchInput>(key: K, value: ResearchInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));
  const field = (label: string, key: keyof ResearchInput, required = false, multiline = true) => (
    <label key={key}>
      {label}
      {multiline ? (
        <textarea
          rows={2}
          value={String(form[key])}
          required={required}
          maxLength={4000}
          onChange={(e) => set(key, e.target.value as never)}
        />
      ) : (
        <input
          value={String(form[key])}
          required={required}
          maxLength={4000}
          onChange={(e) => set(key, e.target.value as never)}
        />
      )}
    </label>
  );
  const list = (
    label: string,
    key: "unknowns" | "assumptions" | "needs" | "pains" | "behaviours" | "strengths" | "weaknesses",
  ) => (
    <label key={key}>
      {label}
      <small>One item per line</small>
      <textarea
        rows={3}
        defaultValue={form[key].join("\n")}
        onBlur={(e) =>
          set(
            key,
            e.target.value
              .split("\n")
              .map((s) => s.trim())
              .filter(Boolean),
          )
        }
      />
    </label>
  );
  const select = (
    label: string,
    key: "origin" | "area" | "potential" | "confidence" | "signalType" | "direction",
    options: readonly string[],
  ) => (
    <label>
      {label}
      <select value={form[key]} onChange={(e) => set(key, e.target.value as never)}>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError("");
    const data = new FormData(event.currentTarget);
    const reason = String(data.get("reason") || "").trim();
    let command: ResearchCommand;
    if (creating) {
      const parsed = researchInputSchema.safeParse(form);
      if (!parsed.success) {
        setLocalError(parsed.error.issues[0]?.message || "Check the record fields.");
        return;
      }
      command =
        action === "finding"
          ? {
              action: "finding",
              input: parsed.data,
              stance: String(data.get("stance")) as "Supporting",
              reason,
            }
          : {
              action: "save",
              id: action === "save" ? (item?.id ?? "") : "",
              input: parsed.data,
              ...(kind === "finding" ? { stance: String(data.get("stance")) as "Supporting" } : {}),
              reason,
            };
    } else if (action === "conclude")
      command = {
        action,
        id: item!.id,
        conclusion: reason,
        verdict: String(data.get("verdict")) as "Supported",
      };
    else if (action === "send")
      command = {
        action,
        id: item!.id,
        reason,
        outcome: String(data.get("outcome")),
        stageId: String(data.get("stageId") || ""),
      };
    else if (action === "status")
      command = { action, id: item!.id, reason, status: String(data.get("status")) };
    else command = { action: "validate", id: item!.id, reason };
    if (await submit(command)) close();
  }
  return (
    <Dialog
      title={title}
      onClose={() => {
        if (!pending) close();
      }}
    >
      <form className="sp-form rw-form" onSubmit={save}>
        <fieldset disabled={pending}>
          {creating ? (
            <>
              {field(kind === "question" ? "Research question" : "Name", "title", true, false)}
              {field(
                kind === "finding" ? "What did you learn?" : "Summary",
                "summary",
                kind === "finding",
              )}
              {field("Why this matters", "why")}
              <div className="rw-form-pair">
                {select("Origin", "origin", researchInputSchema.shape.origin.options)}
                {select("Linked area", "area", researchInputSchema.shape.area.options)}
              </div>
              {["signal", "competitor", "finding"].includes(kind) && (
                <>
                  {field("Source / provenance", "source", kind === "finding", false)}
                  <label>
                    Observation date
                    <input
                      type="date"
                      required={kind === "finding"}
                      value={form.observedAt.slice(0, 10)}
                      onChange={(e) => set("observedAt", e.target.value)}
                    />
                  </label>
                </>
              )}
              {kind === "question" && (
                <label>
                  Planned evidence sources
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={form.targetSources}
                    onChange={(e) => set("targetSources", Number(e.target.value))}
                  />
                  <small>Leave at 0 until the research scope is defined.</small>
                </label>
              )}
              {kind === "signal" && (
                <div className="rw-form-pair">
                  {select(
                    "Signal type",
                    "signalType",
                    researchInputSchema.shape.signalType.options,
                  )}
                  {select(
                    "Demand direction",
                    "direction",
                    researchInputSchema.shape.direction.options,
                  )}
                </div>
              )}
              {kind === "segment" && (
                <>
                  {list("Needs / motivations", "needs")}
                  {list("Pain points / objections", "pains")}
                  {list("Behaviour patterns", "behaviours")}
                </>
              )}
              {kind === "competitor" && (
                <>
                  {field("Main focus", "focus")}
                  {field("Pricing and billing period", "price", false, false)}
                  {list("Strengths", "strengths")}
                  {list("Weaknesses", "weaknesses")}
                  {field("Positioning", "positioning")}
                </>
              )}
              <div className="rw-form-pair">
                {select(
                  kind === "opportunity" ? "Potential impact" : "Relevance",
                  "potential",
                  researchInputSchema.shape.potential.options,
                )}
                {select(
                  "Interpretation confidence",
                  "confidence",
                  researchInputSchema.shape.confidence.options,
                )}
              </div>
              {kind === "finding" && (
                <label>
                  Evidence stance
                  <select
                    aria-label="Evidence stance"
                    name="stance"
                    defaultValue={action === "save" ? (item?.stance ?? "Unknown") : "Unknown"}
                  >
                    <option>Supporting</option>
                    <option>Contradictory</option>
                    <option>Unknown</option>
                  </select>
                  <small>Relative to the linked research question or opportunity.</small>
                </label>
              )}
              {list("Unknowns / limitations", "unknowns")}
              {kind === "opportunity" && list("Key assumptions", "assumptions")}
              {field("Next action", "nextAction")}
              <fieldset className="rw-link-picker">
                <legend>Source evidence and context</legend>
                {references.filter((ref) => !ref.id.startsWith("research:")).length ? (
                  references
                    .filter((ref) => !ref.id.startsWith("research:"))
                    .map((ref) => (
                      <label key={ref.id}>
                        <input
                          type="checkbox"
                          checked={form.evidenceIds.includes(ref.id)}
                          onChange={(e) =>
                            set(
                              "evidenceIds",
                              e.target.checked
                                ? [...form.evidenceIds, ref.id]
                                : form.evidenceIds.filter((id) => id !== ref.id),
                            )
                          }
                        />
                        <span>
                          {ref.title}
                          <small>{ref.kind}</small>
                        </span>
                      </label>
                    ))
                ) : (
                  <p>No evidence yet. Add sources in Knowledge.</p>
                )}
              </fieldset>
              <fieldset className="rw-link-picker">
                <legend>Linked research records</legend>
                {(cycle?.research ?? [])
                  .filter((r) => r.id !== (action === "save" ? item?.id : undefined))
                  .map((r) => (
                    <label key={r.id}>
                      <input
                        type="checkbox"
                        checked={form.linkedIds.includes(r.id)}
                        onChange={(e) =>
                          set(
                            "linkedIds",
                            e.target.checked
                              ? [...form.linkedIds, r.id]
                              : form.linkedIds.filter((id) => id !== r.id),
                          )
                        }
                      />
                      <span>
                        {r.title}
                        <small>
                          {r.kind} · {r.status}
                        </small>
                      </span>
                    </label>
                  ))}
                {!cycle?.research?.length && <p>No research records yet.</p>}
              </fieldset>
            </>
          ) : (
            <>
              <p>{item?.title}</p>
              {action === "conclude" && (
                <label>
                  Conclusion
                  <select name="verdict">
                    <option>Unknown</option>
                    <option>Supported</option>
                    <option>Contradicted</option>
                    <option>Mixed</option>
                  </select>
                </label>
              )}
              {action === "status" && (
                <label>
                  Status
                  <select name="status" defaultValue={item?.status}>
                    {statuses[item!.kind]
                      .filter((s) => !["Completed", "Sent to priorities", "Validated"].includes(s))
                      .map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                  </select>
                </label>
              )}
              {action === "validate" && (
                <p className="sp-muted">
                  This adds the finding to Knowledge with your review and source links. Check its
                  limitations and contradictory evidence first.
                </p>
              )}
              {action === "send" && (
                <>
                  <p className="sp-muted">
                    Create a candidate for review in Priorities. The owner or admin approves
                    commitments there.
                  </p>
                  <label>
                    Expected outcome
                    <textarea name="outcome" required maxLength={4000} rows={3} />
                  </label>
                  <label>
                    Linked bottleneck
                    <select name="stageId">
                      <option value="">No diagnosed bottleneck</option>
                      {cycle?.stages.map((stage) => (
                        <option key={stage.id} value={stage.id}>
                          {stage.title}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              )}
            </>
          )}
          <label>
            {action === "conclude" ? "Conclusion and limitations" : "Reason / evidence note"}
            <textarea name="reason" required maxLength={4000} rows={3} />
          </label>
        </fieldset>
        {(error || localError) && (
          <p role="alert" className="sp-error">
            {error || localError}
          </p>
        )}
        <footer>
          <Button onClick={close} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" primary disabled={pending}>
            {pending ? "Saving…" : title}
          </Button>
        </footer>
      </form>
    </Dialog>
  );
}
