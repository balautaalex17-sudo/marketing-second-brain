"use client";
import { createContext, useContext, useState, type FormEvent, type ReactNode } from "react";
import { Button, Dialog } from "../intelligence/primitives";
import { blankPlan } from "@/lib/execution/demo";
import {
  currentVersion,
  label,
  type Command,
  type ExecutionRecord,
  type Plan,
  type Result,
  type WorkType,
} from "@/lib/execution/contracts";
import type { Cycle, Reference, Strategy } from "@/lib/strategy/contracts";
import {
  blankMarketing,
  channels,
  consequenceKinds,
  readinessKeys,
  type Consequence,
  type ConsequenceInput,
  type DeliveryCommand,
  type Insight,
  type InsightInput,
  type Measurement,
} from "@/lib/delivery/contracts";
import { assetApproval, executionOrigin } from "@/lib/delivery/model";
export const FormErrorContext = createContext("");

export function Field({
  name,
  value,
  onChange,
  options,
  required,
  multiline,
  type = "text",
  step = "any",
  min,
  hint,
}: {
  name: string;
  value: string;
  onChange: (v: string) => void;
  options?: readonly string[];
  required?: boolean;
  multiline?: boolean;
  type?: string;
  step?: string | number;
  min?: number;
  hint?: string;
}) {
  return (
    <label className="dl-field">
      <span>
        {name}
        {required && <span aria-hidden="true"> *</span>}
      </span>
      {options ? (
        <select aria-label={name} value={value} onChange={(e) => onChange(e.target.value)}>
          {options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      ) : multiline ? (
        <textarea
          aria-label={name}
          value={value}
          required={required}
          rows={3}
          maxLength={4000}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          aria-label={name}
          type={type}
          step={type === "number" ? step : undefined}
          min={min}
          value={value}
          required={required}
          maxLength={4000}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function RefPicker({
  title,
  refs,
  value,
  onChange,
}: {
  title: string;
  refs: Reference[];
  value: string[];
  onChange: (v: string[]) => void;
}) {
  return (
    <fieldset className="dl-reference-picker">
      <legend>{title}</legend>
      {refs.length ? (
        refs.map((r) => (
          <label key={r.id}>
            <input
              type="checkbox"
              checked={value.includes(r.id)}
              onChange={(e) =>
                onChange(e.target.checked ? [...value, r.id] : value.filter((id) => id !== r.id))
              }
            />
            <span>
              {r.title}
              <small>{r.kind}</small>
            </span>
          </label>
        ))
      ) : (
        <p>No records available in this workspace.</p>
      )}
    </fieldset>
  );
}
function FormDialog({
  title,
  close,
  submit,
  pending,
  children,
  action = "Save",
}: {
  title: string;
  close: () => void;
  submit: (e: FormEvent<HTMLFormElement>) => void;
  pending: boolean;
  children: ReactNode;
  action?: string;
}) {
  const error = useContext(FormErrorContext);
  return (
    <Dialog title={title} onClose={close}>
      <form className="dl-form" onSubmit={submit}>
        {error && (
          <p className="dl-message dl-error" role="alert">
            {error}
          </p>
        )}
        <fieldset disabled={pending} className="dl-form-fields">
          {children}
        </fieldset>
        <footer className="dl-form-footer">
          <Button onClick={close} disabled={pending}>
            Cancel
          </Button>
          <Button primary type="submit" disabled={pending}>
            {pending ? "Saving…" : action}
          </Button>
        </footer>
      </form>
    </Dialog>
  );
}
export function PlanEditor({
  record,
  kind,
  state,
  cycleId,
  records,
  refs,
  demo,
  close,
  save,
  pending,
  variation = false,
  parent,
}: {
  record?: ExecutionRecord;
  kind: WorkType;
  state: Strategy;
  cycleId: string;
  records: ExecutionRecord[];
  refs: Reference[];
  demo: boolean;
  close: () => void;
  save: (command: Command, record?: ExecutionRecord) => Promise<boolean>;
  pending: boolean;
  variation?: boolean;
  parent?: ExecutionRecord;
}) {
  const initial = record
    ? structuredClone(currentVersion(record).plan)
    : blankPlan(demo ? "demo" : "authenticated");
  if (!record) {
    initial.title = "";
    initial.objective = "";
    initial.primaryMetric = "";
    initial.channel = "Manual";
    initial.owner = "Unassigned";
    initial.evidence = [];
    initial.marketing = {
      ...blankMarketing(),
      cycleId: (parent && currentVersion(parent).plan.marketing?.cycleId) || cycleId,
      parentWorkId: parent?.id ?? "",
    };
    if (parent) {
      initial.decisionId = currentVersion(parent).plan.decisionId;
      initial.marketing.initiativeId = currentVersion(parent).plan.marketing?.initiativeId ?? "";
    }
  }
  initial.marketing ??= blankMarketing();
  const origin = executionOrigin(state, records, record?.id ?? parent?.id ?? "");
  if (origin) {
    initial.marketing.cycleId = origin.cycle.id;
    initial.marketing.initiativeId = origin.priority.id;
  } else if (!initial.marketing.cycleId) initial.marketing.cycleId = cycleId;
  if (kind === "experiment" && !record) {
    initial.methodology = "exploratory";
    initial.marketing.design = "Observational";
  }
  if (variation) {
    initial.title = `${initial.title} · variation`;
    initial.assets = initial.assets.map((a) => ({
      ...a,
      id: crypto.randomUUID(),
      creative: undefined,
    }));
  }
  const [plan, setPlan] = useState(initial);
  const [workType, setWorkType] = useState(kind);
  const m = plan.marketing!;
  const set = (key: keyof Plan, value: unknown) => setPlan((p) => ({ ...p, [key]: value }));
  const marketing = (key: keyof typeof m, value: unknown) =>
    setPlan((p) => ({ ...p, marketing: { ...p.marketing!, [key]: value } }));
  const field = (key: keyof Plan, name: string, required = false, multiline = false) => (
    <Field
      key={key}
      name={name}
      value={String(plan[key] ?? "")}
      onChange={(v) => set(key, v)}
      required={required}
      multiline={multiline}
    />
  );
  const mf = (key: keyof typeof m, name: string, required = false, multiline = false) => (
    <Field
      key={key}
      name={name}
      value={String(m[key] ?? "")}
      onChange={(v) => marketing(key, v)}
      required={required}
      multiline={multiline}
    />
  );
  const isAsset = workType === "creative_production";
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const next = { ...plan };
    if (workType === "experiment")
      next.methodology = m.design === "Randomised" ? "controlled" : "exploratory";
    if (
      await save(
        record && !variation
          ? { type: "edit", plan: next }
          : { type: "create", workType, plan: next },
        record && !variation ? record : undefined,
      )
    )
      close();
  }
  return (
    <FormDialog
      title={
        variation
          ? "Create asset variation"
          : record
            ? `Edit ${isAsset ? "asset version" : "brief & configuration"}`
            : isAsset
              ? "Create asset"
              : "Create draft"
      }
      close={close}
      submit={submit}
      pending={pending}
      action={record && !variation ? "Save new draft version" : "Save draft"}
    >
      <p className="dl-form-intro">
        Save the intended work first. Reviews apply to the exact saved version.
      </p>
      <div className="dl-form-grid">
        {field("title", "Title", true)}
        {!record && (
          <label className="dl-field">
            <span>Work type</span>
            <select value={workType} onChange={(e) => setWorkType(e.target.value as WorkType)}>
              {[
                "campaign",
                "experiment",
                "creative_production",
                "landing_page_change",
                "lifecycle_email",
                "paid_media",
                "measurement_reconciliation",
                "operational_verification",
                "monitoring",
              ].map((t) => (
                <option value={t} key={t}>
                  {label(t)}
                </option>
              ))}
            </select>
          </label>
        )}
        {field("objective", "Objective", true, true)}
        {field("owner", "Owner", true)}
        <Field
          name="Channel"
          value={plan.channel}
          onChange={(v) => set("channel", v)}
          options={[...new Set([...channels, plan.channel])]}
        />
        {field("primaryMetric", "Success measure", true)}
        {field("audience", "Audience")}
        {field("offer", "Offer")}
        {field("positioning", "Message", false, true)}
        {mf("deliverables", "Deliverables", false, true)}
        {mf("acceptance", "Acceptance criteria", false, true)}
        {mf("constraints", "Constraints", false, true)}
        {field("dueDate", "Deadline or start condition")}
        {mf("nextAction", "Next action or blocker", false, true)}
        <Field
          name="Production status"
          value={m.workStatus}
          options={["Ready to start", "In progress", "Needs review", "Blocked", "Completed"]}
          onChange={(v) => marketing("workStatus", v)}
        />
      </div>
      <details open={!record}>
        <summary>Origin and related work</summary>
        <div className="dl-form-grid">
          <label className="dl-field">
            <span>Approved initiative</span>
            <select
              value={`${m.cycleId}|${m.initiativeId}`}
              onChange={(e) => {
                const [cycleId, initiativeId] = e.target.value.split("|");
                setPlan((p) => ({
                  ...p,
                  decisionId: initiativeId ? `strategy:${cycleId}:${initiativeId}` : "",
                  marketing: { ...p.marketing!, cycleId, initiativeId },
                }));
              }}
            >
              <option value={`${m.cycleId || cycleId}|`}>Manual draft · no commitment</option>
              {state.cycles.flatMap((c) =>
                c.priorities
                  .filter((p) => p.state === "Approved" && p.commitment)
                  .map((p) => (
                    <option key={`${c.id}:${p.id}`} value={`${c.id}|${p.id}`}>
                      {p.title} · {c.title}
                    </option>
                  )),
              )}
            </select>
          </label>
          <label className="dl-field">
            <span>Linked campaign</span>
            <select
              value={plan.campaignId ?? ""}
              onChange={(e) => set("campaignId", e.target.value || null)}
            >
              <option value="">None</option>
              {records
                .filter((r) => r.workType === "campaign" && r.id !== record?.id)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {currentVersion(r).plan.title}
                  </option>
                ))}
            </select>
          </label>
          <label className="dl-field">
            <span>Linked experiment</span>
            <select
              value={m.experimentId}
              onChange={(e) => marketing("experimentId", e.target.value)}
            >
              <option value="">None</option>
              {records
                .filter((r) => r.workType === "experiment" && r.id !== record?.id)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {currentVersion(r).plan.title}
                  </option>
                ))}
            </select>
          </label>
        </div>
        <RefPicker
          title="Context and research evidence"
          refs={refs.filter((r) => !["result", "learning"].includes(r.kind))}
          value={plan.evidence.map((e) => e.id)}
          onChange={(ids) =>
            set(
              "evidence",
              ids.map((id) => {
                const r = refs.find((r) => r.id === id)!;
                return {
                  id,
                  title: r.title,
                  detail: r.detail || r.title,
                  source: r.href,
                  recordedAt: "",
                };
              }),
            )
          }
        />
      </details>
      {workType === "experiment" && (
        <details open>
          <summary>Experiment design</summary>
          <div className="dl-form-grid">
            {mf("question", "Research question", true, true)}
            {field("hypothesis", "Hypothesis", true, true)}
            {mf("change", "What changes", true, true)}
            <Field
              name="Comparison design"
              value={m.design}
              options={["Randomised", "Before / after", "Observational", "Qualitative"]}
              onChange={(v) => marketing("design", v)}
            />
            {field("baseline", "Control or comparison")}
            {field("assignment", "Assignment method")}
            {mf("unit", "Experimental unit")}
            {mf("eligibility", "Audience eligibility")}
            {mf("exclusions", "Exclusions")}
            {mf("metricDefinition", "Metric definition and denominator", true, true)}
            {field("secondaryMetrics", "Secondary metrics")}
            {field("sampleRequirements", "Sample planning method and requirements", false, true)}
            {field("measurementWindow", "Observation window")}
            {mf("evaluation", "Evaluation method", true, true)}
            {field("stopConditions", "Stopping rule", true, true)}
            {field("contaminationRisks", "Contamination and confounders", false, true)}
          </div>
          <p>
            No automatic significance or sample-size calculation is implied. Record the method you
            will use.
          </p>
          <h3>Variants</h3>
          {m.variants.map((v, i) => (
            <div className="dl-variant-editor" key={v.id}>
              <Field
                name={`Variant ${i + 1} name`}
                value={v.name}
                onChange={(name) =>
                  marketing(
                    "variants",
                    m.variants.map((item, j) => (j === i ? { ...item, name } : item)),
                  )
                }
              />
              <Field
                name={`Variant ${i + 1} change`}
                value={v.change}
                onChange={(change) =>
                  marketing(
                    "variants",
                    m.variants.map((item, j) => (j === i ? { ...item, change } : item)),
                  )
                }
              />
              <Field
                name={`Variant ${i + 1} allocation (%)`}
                value={String(v.allocation)}
                type="number"
                onChange={(allocation) =>
                  marketing(
                    "variants",
                    m.variants.map((item, j) =>
                      j === i ? { ...item, allocation: Number(allocation) } : item,
                    ),
                  )
                }
              />
              <RefPicker
                title={`Approved assets for ${v.name || `variant ${i + 1}`}`}
                refs={records
                  .filter((r) => r.workType === "creative_production")
                  .flatMap((r) =>
                    r.versions
                      .filter((version) => assetApproval(r, version.number) === "Approved")
                      .flatMap((version) =>
                        version.plan.assets.map((asset) => ({
                          id: JSON.stringify({
                            recordId: r.id,
                            version: version.number,
                            assetId: asset.id,
                          }),
                          title: `${asset.name} · v${version.number}`,
                          kind: "creative",
                          detail: "Approved version",
                          version: String(version.number),
                          href: "",
                        })),
                      ),
                  )}
                value={v.bindings.map((binding) => JSON.stringify(binding))}
                onChange={(values) =>
                  marketing(
                    "variants",
                    m.variants.map((item, j) =>
                      j === i
                        ? { ...item, bindings: values.map((value) => JSON.parse(value)) }
                        : item,
                    ),
                  )
                }
              />
              <Button
                onClick={() =>
                  marketing(
                    "variants",
                    m.variants.filter((_, j) => i !== j),
                  )
                }
              >
                Remove variant
              </Button>
            </div>
          ))}
          <Button
            onClick={() =>
              marketing("variants", [
                ...m.variants,
                {
                  id: crypto.randomUUID(),
                  name: `Variant ${m.variants.length + 1}`,
                  change: "",
                  allocation: 0,
                  bindings: [],
                },
              ])
            }
          >
            Add variant
          </Button>
        </details>
      )}
      {isAsset && (
        <details open>
          <summary>Asset content and source</summary>
          {!plan.assets.length ? (
            <Button
              onClick={() =>
                set("assets", [
                  {
                    id: crypto.randomUUID(),
                    name: plan.title || "New asset",
                    hook: "",
                    angle: "",
                    claim: "",
                    offer: plan.offer,
                    format: "copy",
                    cta: "",
                    audience: plan.audience,
                    channel: plan.channel,
                    concept: "",
                    copy: "",
                    assetUrl: "",
                    destinationVersion: "",
                    rights: "unknown",
                  },
                ])
              }
            >
              Add content
            </Button>
          ) : (
            plan.assets.map((a, i) => (
              <div key={a.id} className="dl-form-grid">
                {(
                  [
                    ["name", "Asset name"],
                    ["copy", "Copy, script, or email content"],
                    ["assetUrl", "Media URL"],
                    ["concept", "Concept / hypothesis"],
                    ["destinationVersion", "Format and placement"],
                    ["cta", "Call to action"],
                  ] as const
                ).map(([key, name]) => (
                  <Field
                    key={key}
                    name={name}
                    value={a[key]}
                    multiline={key === "copy"}
                    required={key === "name"}
                    onChange={(v) =>
                      set(
                        "assets",
                        plan.assets.map((asset, j) =>
                          j === i ? { ...asset, [key]: v, creative: undefined } : asset,
                        ),
                      )
                    }
                  />
                ))}
                <Field
                  name="Format"
                  value={a.format}
                  options={["copy", "image", "video", "email", "landing_page"]}
                  onChange={(format) =>
                    set(
                      "assets",
                      plan.assets.map((asset, j) =>
                        j === i ? { ...asset, format, creative: undefined } : asset,
                      ),
                    )
                  }
                />
                <Field
                  name="Usage rights"
                  value={a.rights}
                  options={["unknown", "review_required", "reviewed"]}
                  onChange={(rights) =>
                    set(
                      "assets",
                      plan.assets.map((asset, j) => (j === i ? { ...asset, rights } : asset)),
                    )
                  }
                />
              </div>
            ))
          )}
          <p>
            Use an existing hosted media URL, or create text content here. Media upload and
            generation are available only through the configured channel tools.
          </p>
        </details>
      )}
      {!isAsset && (
        <details>
          <summary>Approved asset versions</summary>
          <div className="dl-reference-picker">
            {records
              .filter((r) => r.workType === "creative_production")
              .flatMap((r) =>
                r.versions
                  .filter((v) => assetApproval(r, v.number) === "Approved")
                  .flatMap((v) =>
                    v.plan.assets.map((a) => {
                      const selected = m.bindings.some(
                        (b) => b.recordId === r.id && b.version === v.number && b.assetId === a.id,
                      );
                      return (
                        <label key={`${r.id}:${v.number}:${a.id}`}>
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={(e) =>
                              marketing(
                                "bindings",
                                e.target.checked
                                  ? [
                                      ...m.bindings,
                                      { recordId: r.id, version: v.number, assetId: a.id },
                                    ]
                                  : m.bindings.filter(
                                      (b) =>
                                        !(
                                          b.recordId === r.id &&
                                          b.version === v.number &&
                                          b.assetId === a.id
                                        ),
                                    ),
                              )
                            }
                          />
                          {a.name} · v{v.number}
                        </label>
                      );
                    }),
                  ),
              )}
            {!records.some(
              (r) =>
                r.workType === "creative_production" &&
                r.reviews.some((v) => v.type === "creative" && v.decision === "approved"),
            ) && <p>No approved versions available. Create and review an asset in Creative.</p>}
          </div>
        </details>
      )}
      <details>
        <summary>Delivery configuration</summary>
        <div className="dl-form-grid">
          {field("account", "Channel account")}
          {field("destination", "Destination URL")}
          {mf("providerUrl", "Provider URL")}
          {field("tracking", "Tracking configuration", false, true)}
          {mf("attribution", "Attribution definition", false, true)}
          {mf("platformConfiguration", "Platform-specific configuration", false, true)}
          {field("scheduleStart", "Scheduled start (ISO date/time)")}
          {field("scheduleEnd", "Scheduled end (ISO date/time)")}
          {field("timezone", "Time zone", true)}
          <Field
            name="Currency"
            value={plan.scope.currency}
            onChange={(currency) =>
              set("scope", { ...plan.scope, currency: currency.toUpperCase() })
            }
          />
          {(
            [
              ["lifetimeMinor", "Proposed total budget"],
              ["dailyMinor", "Proposed daily budget"],
              ["authorityCapMinor", "Requested authority cap"],
            ] as const
          ).map(([key, name]) => (
            <Field
              key={key}
              name={`${name} (${plan.scope.currency})`}
              type="number"
              value={plan.budget[key] === null ? "" : String(plan.budget[key]! / 100)}
              onChange={(v) =>
                set("budget", {
                  ...plan.budget,
                  [key]: v === "" ? null : Math.round(Number(v) * 100),
                })
              }
            />
          ))}
        </div>
        <p>
          Entering a budget does not authorise spend. Connected provider launches remain subject to
          the existing release gates.
        </p>
      </details>
      <details>
        <summary>Readiness and review requirements</summary>
        <div className="dl-form-grid">
          {field("prerequisites", "Dependencies and prerequisites", true, true)}
          {field("guardrails", "Guardrails", true, true)}
          {workType !== "experiment" && field("stopConditions", "Stop conditions", true, true)}
          <Field
            name="Evidence freshness"
            value={plan.evidenceState}
            options={["unknown", "current", "stale", "conflicting"]}
            onChange={(v) => set("evidenceState", v)}
          />
          <Field
            name="Measurement readiness"
            value={plan.measurementHealth}
            options={["unknown", "review_required", "fit_for_completion_check"]}
            onChange={(v) => set("measurementHealth", v)}
          />
        </div>
        <label className="dl-check">
          <input
            type="checkbox"
            checked={plan.prerequisitesResolved}
            onChange={(e) => set("prerequisitesResolved", e.target.checked)}
          />
          Prerequisites are resolved and recorded
        </label>
        {readinessKeys.map((key) => (
          <label className="dl-check" key={key}>
            <input
              type="checkbox"
              checked={m.readiness.includes(key)}
              onChange={(e) =>
                marketing(
                  "readiness",
                  e.target.checked ? [...m.readiness, key] : m.readiness.filter((c) => c !== key),
                )
              }
            />
            {key}
          </label>
        ))}
      </details>
    </FormDialog>
  );
}
export function InsightEditor({
  insight,
  sourceId,
  refs,
  pending,
  close,
  save,
}: {
  insight?: Insight;
  sourceId?: string;
  refs: Reference[];
  pending: boolean;
  close: () => void;
  save: (c: DeliveryCommand) => Promise<boolean>;
}) {
  const [input, set] = useState<InsightInput>(
    insight
      ? { ...insight }
      : {
          claim: "",
          scope: "",
          topic: "General",
          supportingIds: sourceId ? [sourceId] : [],
          opposingIds: [],
          limitations: "",
          assessment: "Unassessed",
          lifecycle: "Draft",
          rationale: "",
          relatedIds: [],
          supersedes: "",
        },
  );
  const change = (key: keyof InsightInput, v: unknown) => set((s) => ({ ...s, [key]: v }));
  return (
    <FormDialog
      title={insight ? "Revise learning" : "Create draft learning"}
      close={close}
      pending={pending}
      submit={async (e) => {
        e.preventDefault();
        const clean: InsightInput = {
          claim: input.claim,
          scope: input.scope,
          topic: input.topic,
          supportingIds: input.supportingIds,
          opposingIds: input.opposingIds,
          limitations: input.limitations,
          assessment: input.assessment,
          lifecycle: input.lifecycle,
          rationale: input.rationale,
          relatedIds: input.relatedIds,
          supersedes: input.supersedes,
        };
        if (await save({ type: "insight", id: insight?.id ?? "", input: clean })) close();
      }}
    >
      <div className="dl-form-grid">
        {(
          [
            ["claim", "Precise claim"],
            ["scope", "Scope: audience, channel, version, conditions"],
            ["topic", "Topic"],
            ["limitations", "Limitations and uncertainty"],
            ["rationale", "Evidence assessment rationale"],
          ] as const
        ).map(([key, name]) => (
          <Field
            key={key}
            name={name}
            value={input[key]}
            onChange={(v) => change(key, v)}
            required
            multiline={key !== "topic"}
          />
        ))}
        <Field
          name="Evidence assessment"
          value={input.assessment}
          options={["Unassessed", "Supported", "Mixed", "Contradicted"]}
          onChange={(v) => change("assessment", v)}
        />
        <Field
          name="Learning lifecycle"
          value={input.lifecycle}
          options={["Draft", "Reviewed", "Superseded"]}
          onChange={(v) => change("lifecycle", v)}
        />
      </div>
      <RefPicker
        title="Supporting evidence"
        refs={refs.filter((r) => r.id !== insight?.id)}
        value={input.supportingIds}
        onChange={(v) => change("supportingIds", v)}
      />
      <RefPicker
        title="Contradictory evidence"
        refs={refs.filter((r) => r.id !== insight?.id)}
        value={input.opposingIds}
        onChange={(v) => change("opposingIds", v)}
      />
      <RefPicker
        title="Related assumptions and knowledge"
        refs={refs.filter((r) => ["assumption", "knowledge"].includes(r.kind))}
        value={input.relatedIds}
        onChange={(v) => change("relatedIds", v)}
      />
      <label className="dl-field">
        <span>Supersedes learning</span>
        <select value={input.supersedes} onChange={(e) => change("supersedes", e.target.value)}>
          <option value="">None</option>
          {refs
            .filter((r) => r.kind === "learning" && r.id !== insight?.id)
            .map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
        </select>
      </label>
    </FormDialog>
  );
}
export function ProposalEditor({
  proposal,
  sourceId,
  cycle,
  refs,
  pending,
  close,
  save,
}: {
  proposal?: Consequence;
  sourceId?: string;
  cycle: Cycle;
  refs: Reference[];
  pending: boolean;
  close: () => void;
  save: (c: DeliveryCommand) => Promise<boolean>;
}) {
  const [input, set] = useState<ConsequenceInput>(
    proposal
      ? {
          title: proposal.title,
          kind: proposal.kind,
          sourceIds: proposal.sourceIds,
          targetId: proposal.targetId,
          proposed: proposal.proposed,
          reason: proposal.reason,
          uncertainty: proposal.uncertainty,
          owner: proposal.owner,
        }
      : {
          title: "",
          kind: "Research question",
          sourceIds: sourceId ? [sourceId] : [],
          targetId: "",
          proposed: "",
          reason: "",
          uncertainty: "",
          owner: "Unassigned",
        },
  );
  const change = (key: keyof ConsequenceInput, v: unknown) => set((s) => ({ ...s, [key]: v }));
  const targets =
    input.kind === "Close initiative"
      ? cycle.priorities.filter((p) => p.commitment).map((p) => ({ id: p.id, title: p.title }))
      : input.kind === "Bottleneck reassessment"
        ? cycle.stages
        : input.kind === "Strategic revision"
          ? cycle.choices.map((c) => ({ id: c.id, title: label(c.id) }))
          : refs.filter((r) =>
              input.kind === "Assumption assessment"
                ? r.kind === "assumption"
                : input.kind === "Knowledge revision"
                  ? r.id.startsWith("delivery:")
                  : false,
            );
  return (
    <FormDialog
      title={proposal ? "Modify proposal" : "Propose consequence"}
      close={close}
      pending={pending}
      action="Save proposal"
      submit={async (e) => {
        e.preventDefault();
        if (
          await save(
            proposal ? { type: "modify", id: proposal.id, input } : { type: "propose", input },
          )
        )
          close();
      }}
    >
      <div className="dl-form-grid">
        <Field
          name="Proposal title"
          value={input.title}
          onChange={(v) => change("title", v)}
          required
        />
        <Field
          name="Consequence"
          value={input.kind}
          options={consequenceKinds}
          onChange={(v) =>
            set((s) => ({ ...s, kind: v as ConsequenceInput["kind"], targetId: "" }))
          }
        />
        <label className="dl-field">
          <span>Target record</span>
          <select value={input.targetId} onChange={(e) => change("targetId", e.target.value)}>
            <option value="">
              {["Knowledge revision", "Research question", "Priority candidate"].includes(
                input.kind,
              )
                ? "Create a new linked record"
                : "Select a record"}
            </option>
            {targets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </label>
        <Field name="Owner" value={input.owner} onChange={(v) => change("owner", v)} required />
        {(
          [
            ["proposed", "Exact proposed content / change"],
            ["reason", "Why this change is recommended"],
            ["uncertainty", "Remaining uncertainty and review requirements"],
          ] as const
        ).map(([key, name]) => (
          <Field
            key={key}
            name={name}
            value={input[key]}
            onChange={(v) => change(key, v)}
            required
            multiline
          />
        ))}
      </div>
      <RefPicker
        title="Source results and learnings"
        refs={refs.filter((r) => ["result", "learning"].includes(r.kind))}
        value={input.sourceIds}
        onChange={(v) => change("sourceIds", v)}
      />
      <p>
        Approval and application are separate steps. New priorities and strategic revisions still
        need their own planning review.
      </p>
    </FormDialog>
  );
}
export function MeasurementEditor({
  record,
  result,
  existing,
  pending,
  close,
  save,
}: {
  record: ExecutionRecord;
  result: Result;
  existing?: { id: string; value: Measurement };
  pending: boolean;
  close: () => void;
  save: (c: DeliveryCommand) => Promise<boolean>;
}) {
  const deliveredPlan =
    record.versions.find((v) => v.number === result.deliveredVersion)?.plan ??
    record.versions.find((v) => v.number === result.version)!.plan;
  const [m, set] = useState<Measurement>(
    existing?.value ?? {
      metric: deliveredPlan.primaryMetric,
      definition: "",
      unit: "percent",
      baseline: null,
      observed: null,
      denominator: "",
      population: deliveredPlan.audience,
      window: result.period,
      source: result.evidence,
      extractedAt: "",
      baselineSample: null,
      observedSample: null,
      attribution: "Unattributed",
      spendMinor: result.actualSpendMinor,
      currency: deliveredPlan.scope.currency,
      outcomeCount: null,
      costDefinition: "",
      guardrails: "",
      limitations: result.attributionLimitations,
      secondary: result.secondaryOutcomes,
      uncertainty: "No uncertainty estimator applied",
    },
  );
  const change = (key: keyof Measurement, v: unknown) => set((s) => ({ ...s, [key]: v }));
  return (
    <FormDialog
      title={existing ? "Correct measurement snapshot" : "Record measurement"}
      close={close}
      pending={pending}
      submit={async (e) => {
        e.preventDefault();
        if (
          await save({
            type: "measure",
            recordId: record.id,
            resultId: result.id,
            input: m,
            corrects: existing?.id ?? "",
          })
        )
          close();
      }}
    >
      <p>
        Use measured values and their actual extraction time. Corrections preserve previous
        snapshots and reopen review.
      </p>
      <div className="dl-form-grid">
        {(
          [
            ["metric", "Metric"],
            ["definition", "Metric definition"],
            ["denominator", "Denominator"],
            ["population", "Population / cohort"],
            ["window", "Observation window"],
            ["source", "Source or raw-data URL"],
            ["extractedAt", "Extracted at (ISO date/time)"],
            ["guardrails", "Guardrail results"],
            ["limitations", "Limitations"],
            ["secondary", "Secondary outcomes"],
            ["uncertainty", "Uncertainty / implemented analysis method"],
            ["costDefinition", "Cost per which outcome?"],
          ] as const
        ).map(([key, name]) => (
          <Field
            key={key}
            name={name}
            value={m[key]}
            onChange={(v) => change(key, v)}
            required={!["secondary", "costDefinition"].includes(key)}
            multiline={["limitations", "definition", "guardrails"].includes(key)}
          />
        ))}
        <Field
          name="Unit"
          value={m.unit}
          options={["percent", "count", "currency", "seconds"]}
          onChange={(v) => change("unit", v)}
        />
        <Field
          name="Attribution boundary"
          value={m.attribution}
          options={["Provider attributed", "Deduplicated business outcomes", "Unattributed"]}
          onChange={(v) => change("attribution", v)}
        />
        {(
          [
            ["baseline", "Baseline value"],
            ["observed", "Observed value"],
            ["baselineSample", "Baseline sample size"],
            ["observedSample", "Observed sample size"],
            ["outcomeCount", "Outcome count"],
          ] as const
        ).map(([key, name]) => (
          <Field
            key={key}
            name={name}
            value={m[key] === null ? "" : String(m[key])}
            type="number"
            step={["baselineSample", "observedSample", "outcomeCount"].includes(key) ? 1 : "any"}
            min={["baselineSample", "observedSample", "outcomeCount"].includes(key) ? 0 : undefined}
            onChange={(v) => change(key, v === "" ? null : Number(v))}
          />
        ))}
        <Field
          name={`Observed spend (${m.currency})`}
          value={m.spendMinor === null ? "" : String(m.spendMinor / 100)}
          type="number"
          onChange={(v) => change("spendMinor", v === "" ? null : Math.round(Number(v) * 100))}
        />
      </div>
    </FormDialog>
  );
}
export function ResultEditor({
  record,
  pending,
  close,
  save,
}: {
  record: ExecutionRecord;
  pending: boolean;
  close: () => void;
  save: (c: Command, r?: ExecutionRecord) => Promise<boolean>;
}) {
  const p = currentVersion(record).plan;
  const [input, set] = useState({
    actualAt: "",
    primaryOutcome: "",
    period: "",
    sample: "",
    evidence: "",
    interpretation: "",
    deviations: "None recorded",
    attributionLimitations: "",
    delayedOutcomes: "Not measured",
    secondaryOutcomes: "",
    dataQuality: "limited",
    conclusion: "inconclusive",
  });
  return (
    <FormDialog
      title="Record factual outcome"
      close={close}
      pending={pending}
      submit={async (e) => {
        e.preventDefault();
        if (
          await save(
            {
              type: "result",
              result: {
                ...input,
                dataQuality: input.dataQuality as "limited",
                conclusion: input.conclusion as "inconclusive",
                deliveredVersion: record.attempts.at(-1)!.version,
                actualChannel: p.channel,
                actualAccount: p.account,
                failures: "",
                interruptions: "",
                baseline: p.baseline,
                actualSpendMinor: null,
                productionCostMinor: null,
                nextAction: "gather_more_evidence",
              },
            },
            record,
          )
        )
          close();
      }}
    >
      <div className="dl-form-grid">
        {Object.entries({
          actualAt: "Actual completion (ISO date/time)",
          primaryOutcome: "Observed outcome",
          period: "Measurement period",
          sample: "Sample and denominator",
          evidence: "Source / evidence",
          interpretation: "Provisional interpretation",
          deviations: "Deviations from plan",
          attributionLimitations: "Attribution limitations",
          delayedOutcomes: "Delayed outcomes",
          secondaryOutcomes: "Secondary outcomes",
        }).map(([key, name]) => (
          <Field
            key={key}
            name={name}
            value={input[key as keyof typeof input]}
            required={key !== "secondaryOutcomes"}
            multiline
            onChange={(v) => set((s) => ({ ...s, [key]: v }))}
          />
        ))}
        <Field
          name="Initial data quality"
          value={input.dataQuality}
          options={["limited", "invalid", "completion_only"]}
          onChange={(v) => set((s) => ({ ...s, dataQuality: v }))}
        />
        <Field
          name="Provisional conclusion"
          value={input.conclusion}
          options={[
            "inconclusive",
            "operationally_completed",
            "insufficient_data",
            "invalid_experiment",
            "stopped_before_interpretation",
          ]}
          onChange={(v) => set((s) => ({ ...s, conclusion: v }))}
        />
      </div>
    </FormDialog>
  );
}
export function SimpleAction({
  title,
  children,
  close,
  submit,
  pending,
  fields,
  checks,
  action = "Record",
}: {
  title: string;
  children?: ReactNode;
  close: () => void;
  submit: (values: Record<string, string>, checked: string[]) => Promise<boolean>;
  pending: boolean;
  fields: {
    name: string;
    key: string;
    value?: string;
    options?: readonly string[];
    required?: boolean;
    multiline?: boolean;
  }[];
  checks?: string[];
  action?: string;
}) {
  const [values, set] = useState(
    Object.fromEntries(fields.map((f) => [f.key, f.value ?? f.options?.[0] ?? ""])),
  );
  const [checked, setChecked] = useState<string[]>([]);
  return (
    <FormDialog
      title={title}
      close={close}
      pending={pending}
      action={action}
      submit={async (e) => {
        e.preventDefault();
        if (await submit(values, checked)) close();
      }}
    >
      {children}
      {fields.map((f) => (
        <Field
          key={f.key}
          name={f.name}
          value={values[f.key]}
          options={f.options}
          required={f.required}
          multiline={f.multiline}
          onChange={(v) => set((s) => ({ ...s, [f.key]: v }))}
        />
      ))}
      {checks?.map((c) => (
        <label className="dl-check" key={c}>
          <input
            type="checkbox"
            checked={checked.includes(c)}
            onChange={(e) =>
              setChecked(e.target.checked ? [...checked, c] : checked.filter((v) => v !== c))
            }
          />
          {c}
        </label>
      ))}
    </FormDialog>
  );
}
