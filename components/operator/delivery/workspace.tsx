"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { IntelligenceWorkspace } from "../intelligence/workspace";
import {
  executionGroupForView,
  workspaceDestinationHref,
} from "@/lib/operator/workspace-navigation";
import { Button, Empty, Search } from "../intelligence/primitives";
import {
  currentVersion,
  label,
  type Command,
  type ExecutionRecord,
  type ReviewType,
  type WorkType,
} from "@/lib/execution/contracts";
import { parseExecutionRecord } from "@/lib/execution/validation";
import { applyCommand } from "@/lib/execution/workflow";
import { type StrategyView, type Strategy, strategySchema } from "@/lib/strategy/contracts";
import {
  deliveryPages,
  emptyDelivery,
  pageDescriptions,
  pageTitles,
  type DeliveryCommand,
} from "@/lib/delivery/contracts";
import {
  allInsights,
  applyDeliveryCommand,
  assetApproval,
  canReview,
  deliveryReferences,
  difference,
  enrichDeliveryContext,
  liveRecords,
  measurementValue,
  money,
  observedState,
  outcomeRows,
  placements,
  readiness,
  trackingHealth,
  validatePlanLinks,
  workGroup,
} from "@/lib/delivery/model";
import { enrichResearchContext, researchReferences } from "@/lib/research/model";
import {
  ContextInspector,
  RecordDetails,
  OutcomeDetails,
  InsightDetails,
  DecisionDetails,
  Status,
  AssetPreview,
  type Action,
} from "./details";
import {
  InsightEditor,
  MeasurementEditor,
  PlanEditor,
  ProposalEditor,
  FormErrorContext,
  ResultEditor,
  SimpleAction,
} from "./editors";

type SaveDelivery = (
  cycle: string,
  revision: number,
  command: DeliveryCommand,
  request: string,
) => Promise<{ state?: Strategy; execution?: ExecutionRecord[]; error?: string }>;
type SaveExecution = (
  id: string,
  revision: number,
  command: Command,
  request: string,
) => Promise<{ record?: ExecutionRecord; error?: string }>;
type SimpleProps = Parameters<typeof SimpleAction>[0];
type Editor =
  | {
      type: "plan";
      record?: ExecutionRecord;
      kind: WorkType;
      variation?: boolean;
      parent?: ExecutionRecord;
    }
  | { type: "insight"; id?: string; source?: string }
  | { type: "proposal"; id?: string; source?: string }
  | { type: "measure" }
  | { type: "result"; record: ExecutionRecord }
  | { type: "simple"; props: Omit<SimpleProps, "close" | "pending"> };
type Row = {
  id: string;
  title: string;
  description: string;
  status: string;
  owner: string;
  type: string;
  channel: string;
  topic?: string;
  validity?: string;
  cells: ReactNode[];
};
const storageKey = "operator-strategy-preview-v1";
export function DeliveryWorkspace({
  initial,
  save,
  saveExecution,
}: {
  initial: StrategyView;
  save?: SaveDelivery;
  saveExecution?: SaveExecution;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const page = deliveryPages.find((p) => p === params.get("tab")) ?? "work";
  const group = executionGroupForView(page);
  const [state, setState] = useState(initial.state);
  const [records, setRecords] = useState(initial.execution);
  const [ready, setReady] = useState(!initial.sample);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [now, setNow] = useState("");
  const lastTrigger = useRef<HTMLElement | null>(null);
  const main = useRef<HTMLDivElement>(null);
  const scrolls = useRef<Record<string, number>>({});
  const d = state.delivery ?? emptyDelivery();
  const cycle =
    state.cycles.find((c) => c.id === params.get("cycle")) ??
    (params.has("cycle") ? undefined : state.cycles[0]);
  const base = initial.sample
    ? "/preview/delivery"
    : `/app/businesses/${state.businessId}/delivery`;
  const refs = deliveryReferences(
    state,
    records,
    researchReferences(state, initial.references, initial.sample),
    initial.sample,
  );
  const outcomes = outcomeRows(records, d);
  const insights = allInsights(records, d);
  const proposals = d.proposals.filter((p) => p.cycleId === cycle?.id);
  const selected = params.get("selected");
  const selectedRecord = records.find((r) => r.id === selected);
  const selectedOutcome =
    outcomes.find((o) => o.id === selected) ??
    (page === "review" && selectedRecord
      ? outcomes.filter((o) => o.record.id === selectedRecord.id).at(-1)
      : undefined);
  const selectedInsight = insights.find((i) => i.id === selected);
  const selectedProposal = d.proposals.find((p) => p.id === selected);
  const query = params.get("q") ?? "";
  const status = params.get("status") ?? "All";
  const type = params.get("type") ?? "All";
  const owner = params.get("owner") ?? "All";
  const channel = params.get("channel") ?? "All";
  const validity = params.get("validity") ?? "All";
  const topic = params.get("topic") ?? "All";
  const readOnly = initial.readOnly || pending || !ready;
  const reviewer = canReview(initial.actor.role);
  useEffect(() => {
    queueMicrotask(() => {
      setNow(new Date().toISOString());
      if (initial.sample) {
        try {
          const stored = localStorage.getItem(storageKey);
          if (stored) {
            const saved = JSON.parse(stored);
            const loaded = strategySchema.parse(saved.state);
            if (loaded.tenantId !== "sample" || loaded.businessId !== "sample")
              throw new Error("Invalid sample scope");
            setState(loaded);
            setRecords((saved.execution ?? []).map(parseExecutionRecord));
          } else {
            localStorage.setItem(
              storageKey,
              JSON.stringify({ state: initial.state, execution: initial.execution }),
            );
          }
        } catch {
          setError(
            "The saved sample cannot be loaded. Use Reset sample to restore isolated fixtures.",
          );
        }
        setReady(true);
      }
    });
    const timer = window.setInterval(() => setNow(new Date().toISOString()), 30000);
    return () => window.clearInterval(timer);
  }, [initial.sample, initial.state, initial.execution]);
  useEffect(() => {
    main.current?.scrollTo({ top: scrolls.current[page] ?? 0 });
  }, [page]);
  function navigate(values: Record<string, string | null>, replace = false) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(values)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    window.history[replace ? "replaceState" : "pushState"](null, "", `${pathname}?${next}`);
  }
  function select(id: string) {
    lastTrigger.current = document.activeElement as HTMLElement;
    navigate({ selected: id, detail: null });
  }
  function close() {
    navigate({ selected: null, detail: null, wide: null });
    requestAnimationFrame(() =>
      lastTrigger.current?.isConnected
        ? lastTrigger.current.focus({ preventScroll: true })
        : main.current?.focus({ preventScroll: true }),
    );
  }
  function checkSampleRevision() {
    const stored = localStorage.getItem(storageKey);
    if (stored && JSON.parse(stored).state.revision !== state.revision)
      throw new Error("This sample changed in another tab. Reload before saving.");
  }
  function storeSample(next: Strategy, nextRecords: ExecutionRecord[]) {
    localStorage.setItem(storageKey, JSON.stringify({ state: next, execution: nextRecords }));
  }
  async function mutate(command: DeliveryCommand) {
    if (busy.current || initial.readOnly) return false;
    busy.current = true;
    setPending(true);
    setError("");
    setNotice("");
    try {
      if (!cycle) throw new Error("Select or create a planning cycle first.");
      let result;
      if (initial.sample) {
        checkSampleRevision();
        const next = applyDeliveryCommand(
          state,
          cycle.id,
          command,
          { ...initial.actor, mode: "demo" },
          records,
          refs,
          new Date().toISOString(),
          crypto.randomUUID(),
        );
        storeSample(next, records);
        result = { state: next, execution: records };
      } else {
        if (!save) throw new Error("Persistence is unavailable.");
        result = await save(cycle.id, state.revision, command, crypto.randomUUID());
      }
      if (result.error || !result.state)
        throw new Error(result.error || "The change was not saved.");
      setState(result.state);
      if (result.execution) setRecords(result.execution);
      setNotice(
        command.type === "apply" &&
          result.state.delivery?.proposals.find((p) => p.id === command.id)?.application ===
            "Conflict"
          ? "The change was not applied. Review the recorded conflict."
          : "Saved with history.",
      );
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed.");
      return false;
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  async function execute(command: Command, record?: ExecutionRecord) {
    if (busy.current || initial.readOnly) return false;
    busy.current = true;
    setPending(true);
    setError("");
    setNotice("");
    try {
      const id = record?.id ?? crypto.randomUUID();
      let result;
      if (initial.sample) {
        checkSampleRevision();
        const stored = localStorage.getItem(storageKey);
        if (
          stored &&
          record &&
          JSON.parse(stored).execution.find((r: ExecutionRecord) => r.id === record.id)
            ?.revision !== record.revision
        )
          throw new Error("The execution changed in another tab. Reload before saving.");
        if (["start", "schedule", "stop"].includes(command.type) && !reviewer)
          throw new Error("Owner or admin approval is required.");
        if (command.type === "create" || command.type === "edit")
          validatePlanLinks(command.plan, state, records, id);
        if (record && (command.type === "start" || command.type === "schedule")) {
          const reasons = readiness(record, records, state);
          if (reasons.length) throw new Error(reasons.join(" "));
        }
        const next = applyCommand(
          record ?? null,
          command,
          { ...initial.actor, mode: "demo" },
          id,
          crypto.randomUUID(),
          new Date().toISOString(),
        );
        const nextRecords = [...records.filter((r) => r.id !== id), next];
        storeSample(state, nextRecords);
        result = { record: next };
      } else {
        if (!saveExecution) throw new Error("Execution persistence is unavailable.");
        result = await saveExecution(id, record?.revision ?? 0, command, crypto.randomUUID());
      }
      if (result.error || !result.record)
        throw new Error(result.error || "The change was not saved.");
      setRecords((current) => [...current.filter((r) => r.id !== id), result.record!]);
      setNotice(
        command.type === "start"
          ? "Start request recorded. Inspect the observed state for confirmation."
          : "Saved execution record.",
      );
      if (command.type === "create") navigate({ selected: id, detail: null });
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed.");
      return false;
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  const simple = (props: Omit<SimpleProps, "close" | "pending">) =>
    setEditor({ type: "simple", props });
  const action: Action = (name, id) => {
    const r = selectedRecord;
    const p = r ? currentVersion(r).plan : undefined;
    if (name === "edit" && r) setEditor({ type: "plan", record: r, kind: r.workType });
    else if (name === "variation" && r)
      setEditor({ type: "plan", record: r, kind: r.workType, variation: true });
    else if (["campaign", "experiment"].includes(name) && r)
      setEditor({ type: "plan", kind: name as WorkType, parent: r });
    else if (name.startsWith("request:") && r)
      void execute({ type: "request_review", reviewType: name.slice(8) as ReviewType }, r);
    else if (name.startsWith("review:") && r)
      simple({
        title: `Review ${label(name.slice(7))} · v${currentVersion(r).number}`,
        fields: [
          {
            key: "decision",
            name: "Review decision",
            options: ["approved", "changes_requested", "rejected"],
          },
          { key: "notes", name: "Review rationale and checks", required: true, multiline: true },
          { key: "conditions", name: "Outstanding conditions", multiline: true },
        ],
        submit: (v) =>
          execute(
            {
              type: "review",
              reviewType: name.slice(7) as ReviewType,
              decision: v.decision as "approved",
              notes: v.notes,
              conditions: v.conditions,
            },
            r,
          ),
        action: "Record review",
        children: (
          <p>
            Review the exact content and version. This approval does not publish assets or authorise
            ad spend.
          </p>
        ),
      });
    else if (name === "launch" && r && p) {
      const reasons = readiness(r, records, state);
      simple({
        title: "Review execution request",
        fields: reasons.length
          ? []
          : [{ key: "action", name: "Requested action", options: ["Start", "Schedule"] }],
        submit: async (v) =>
          reasons.length
            ? true
            : execute({ type: v.action === "Schedule" ? "schedule" : "start" }, r),
        action: reasons.length ? "Close readiness check" : "Confirm request",
        children: (
          <>
            <dl className="dl-launch-preview">
              <dt>Account</dt>
              <dd>{p.account || "Not connected"}</dd>
              <dt>Destination</dt>
              <dd>{p.destination || p.channel}</dd>
              <dt>Version</dt>
              <dd>{currentVersion(r).number}</dd>
              <dt>Budget</dt>
              <dd>{money(p.budget.lifetimeMinor, p.scope.currency)}</dd>
              <dt>Schedule</dt>
              <dd>{p.scheduleStart || "On confirmation"}</dd>
            </dl>
            {reasons.length ? (
              <>
                <h3>Resolve before launch</h3>
                <ul>
                  {reasons.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </>
            ) : (
              <p>
                {initial.sample
                  ? "This uses the isolated test integration. The request stays pending until you record its test receipt. No provider is contacted."
                  : "Starts operator-managed work. No provider publication or paid delivery is available through this action."}
              </p>
            )}
          </>
        ),
      });
    } else if (name === "stop" && r)
      simple({
        title: "Confirm stop request",
        fields: [{ key: "reason", name: "Reason", required: true, multiline: true }],
        submit: (v) => execute({ type: "stop", reason: v.reason }, r),
        children: (
          <p>
            {p?.title} · {p?.account || "Operator-managed work"}. Requested and observed status
            remain separate until confirmed.
          </p>
        ),
        action: "Request stop",
      });
    else if (name === "finish" && r)
      simple({
        title: "Finish execution",
        fields: [],
        submit: () => execute({ type: "finish" }, r),
        children: (
          <p>Mark delivery finished. Its outcome will still need measurement and review.</p>
        ),
        action: "Finish and await outcomes",
      });
    else if (name === "confirm_test" && r)
      simple({
        title: "Isolated test integration receipt",
        fields: [
          {
            key: "outcome",
            name: "Test receipt",
            options: ["acknowledged", "confirmed", "unknown"],
          },
          { key: "note", name: "Receipt note", required: true },
        ],
        submit: (v) =>
          execute({ type: "provider_update", outcome: v.outcome as "confirmed", note: v.note }, r),
        children: (
          <p>Sample integration only. This records no real provider activity or spending.</p>
        ),
      });
    else if (name === "result" && r) setEditor({ type: "result", record: r });
    else if (name === "measure" && selectedOutcome) setEditor({ type: "measure" });
    else if (name === "assess" && selectedOutcome) {
      const a = selectedOutcome.assessment;
      simple({
        title: "Review outcome",
        fields: [
          {
            key: "reviewState",
            name: "Review state",
            value: a?.reviewState ?? "In review",
            options: ["Unreviewed", "In review", "Waiting", "Reviewed"],
          },
          {
            key: "validity",
            name: "Data validity",
            value: a?.validity ?? "Unassessed",
            options: ["Unassessed", "Usable", "Limited", "Invalid"],
          },
          {
            key: "interpretation",
            name: "Interpretation",
            value: a?.interpretation ?? "Unassessed",
            options: ["Unassessed", "Supported", "Not supported", "Inconclusive", "Not applicable"],
          },
          {
            key: "notes",
            name: "Interpretation, limitations and next action",
            value: a?.notes ?? "",
            required: true,
            multiline: true,
          },
        ],
        checks: [
          "I checked measurement and limitations",
          "I compared the result with the original question",
          "I assessed the relevant guardrails",
        ],
        submit: (v, c) =>
          mutate({
            type: "assess",
            recordId: selectedOutcome.record.id,
            resultId: selectedOutcome.id,
            input: {
              reviewState: v.reviewState as "Reviewed",
              validity: v.validity as "Usable",
              interpretation: v.interpretation as "Inconclusive",
              notes: v.notes,
              limitationsChecked: c.includes("I checked measurement and limitations"),
              questionChecked: c.includes("I compared the result with the original question"),
              guardrailsChecked: c.includes("I assessed the relevant guardrails"),
            },
          }),
        action: "Save interpretation",
      });
    } else if (name === "learning") setEditor({ type: "insight", source: selectedOutcome?.id });
    else if (name === "edit_learning" && selectedInsight)
      setEditor({ type: "insight", id: selectedInsight.id });
    else if (name === "proposal")
      setEditor({ type: "proposal", source: selectedInsight?.id ?? selectedOutcome?.id });
    else if (name === "modify" && selectedProposal)
      setEditor({ type: "proposal", id: selectedProposal.id });
    else if (name === "merge" && selectedInsight)
      simple({
        title: "Merge duplicate learning",
        fields: [
          { key: "into", name: "Destination learning ID", required: true },
          { key: "reason", name: "Merge rationale", required: true, multiline: true },
        ],
        children: (
          <ul>
            {insights
              .filter((i) => i.id !== selectedInsight.id)
              .map((i) => (
                <li key={i.id}>
                  {i.claim}
                  <br />
                  <code>{i.id}</code>
                </li>
              ))}
          </ul>
        ),
        submit: (v) =>
          mutate({ type: "merge", from: selectedInsight.id, into: v.into, reason: v.reason }),
      });
    else if (["approve", "defer", "reject", "no_change"].includes(name) && selectedProposal)
      simple({
        title: `${name === "no_change" ? "Record no change" : label(name)} proposal`,
        fields: [
          { key: "reason", name: "Decision rationale", required: true, multiline: true },
          ...(name === "defer"
            ? [{ key: "reconsider", name: "Reconsideration date or condition", required: true }]
            : []),
        ],
        submit: (v) =>
          mutate({
            type: "decide",
            id: selectedProposal.id,
            decision:
              name === "approve"
                ? "Approved"
                : name === "defer"
                  ? "Deferred"
                  : name === "reject"
                    ? "Rejected"
                    : "No change",
            reason: v.reason,
            reconsider: v.reconsider ?? "",
          }),
        children: <p>{selectedProposal.proposed}</p>,
      });
    else if (name === "apply" && selectedProposal)
      simple({
        title: "Apply approved consequence",
        fields: [],
        submit: () => mutate({ type: "apply", id: selectedProposal.id }),
        children: (
          <>
            <p>{selectedProposal.title}</p>
            <p>
              {selectedProposal.before} → {selectedProposal.proposed}
            </p>
            <p>
              The current target and evidence will be checked again. A stale change will not be
              applied.
            </p>
          </>
        ),
        action: "Apply once",
      });
    else if (name === "incident" && r)
      simple({
        title: "Report incident",
        fields: [
          { key: "title", name: "Issue", required: true },
          { key: "owner", name: "Responsible owner", value: p?.owner, required: true },
        ],
        submit: (v) => mutate({ type: "incident", recordId: r.id, title: v.title, owner: v.owner }),
      });
    else if (name === "acknowledge" && id)
      simple({
        title: "Acknowledge and assign incident",
        fields: [
          {
            key: "owner",
            name: "Responsible owner",
            value: d.incidents.find((i) => i.id === id)?.owner,
            required: true,
          },
        ],
        submit: (v) => mutate({ type: "acknowledge", id, owner: v.owner }),
        children: <p>Acknowledgment leaves the incident open until a resolution is recorded.</p>,
      });
    else if (name === "resolve" && id)
      simple({
        title: "Record incident resolution",
        fields: [
          {
            key: "evidence",
            name: "Resolution evidence or successful check",
            required: true,
            multiline: true,
          },
        ],
        submit: (v) => mutate({ type: "resolve_incident", id, evidence: v.evidence }),
      });
    else if (name === "health" && r)
      simple({
        title: "Record an actual tracking check",
        fields: [
          { key: "status", name: "Check result", options: ["Passed", "Failed"] },
          { key: "checkedAt", name: "Actual check time (ISO)", required: true },
          { key: "expiresAt", name: "Valid until (ISO)", required: true },
          {
            key: "evidence",
            name: "Evidence / verification source",
            required: true,
            multiline: true,
          },
        ],
        submit: (v) =>
          mutate({
            type: "health",
            recordId: r.id,
            status: v.status as "Passed",
            checkedAt: v.checkedAt,
            expiresAt: v.expiresAt,
            evidence: v.evidence,
          }),
        children: (
          <p>
            These are operator-reported checks. Missing or expired checks display as unknown or
            stale.
          </p>
        ),
      });
  };
  const inCycle = (r: ExecutionRecord) =>
    !cycle ||
    !currentVersion(r).plan.marketing?.cycleId ||
    currentVersion(r).plan.marketing?.cycleId === cycle.id;
  let columns: string[];
  let rows: Row[];
  if (page === "review") {
    columns = [
      "Outcome",
      "Metric / observation",
      "Data validity",
      "Review state",
      "Period / reviewer",
    ];
    rows = outcomes
      .filter((o) => inCycle(o.record))
      .map((o) => ({
        id: o.id,
        title: o.plan.title,
        description: label(o.record.workType),
        type: o.record.workType,
        channel: o.result.actualChannel || o.plan.channel,
        status: o.reviewState,
        validity: o.validity,
        owner: o.assessment?.actor ?? "Unassigned",
        cells: [
          <div key="metric">
            <small>{o.measurement?.value.metric || o.plan.primaryMetric || "Metric not set"}</small>
            <strong>
              {o.measurement
                ? measurementValue(o.measurement.value.observed, o.measurement.value.unit)
                : o.result.primaryOutcome}
            </strong>
            <small>{o.measurement ? difference(o.measurement.value) : o.plan.primaryMetric}</small>
          </div>,
          <Status key="validity" value={o.validity} />,
          <Status key="status" value={o.reviewState} />,
          <div key="period">
            {o.measurement?.value.window ?? o.result.period}
            <small>{o.assessment?.actor ?? "Unassigned"}</small>
          </div>,
        ],
      }));
  } else if (page === "learnings") {
    columns = ["Learning / scope", "Assessment", "Lifecycle", "Evidence", "Last updated"];
    rows = insights.map((i) => ({
      id: i.id,
      title: i.claim,
      description: i.scope,
      type: "learning",
      channel: "",
      status: i.lifecycle,
      owner: i.actor,
      topic: i.topic,
      validity: i.assessment,
      cells: [
        <Status key="evidence" value={i.assessment} />,
        <Status key="life" value={i.lifecycle} />,
        <span key="sources">
          {i.supportingIds.length} supporting<small>{i.opposingIds.length} opposing</small>
        </span>,
        <span key="date">
          {new Date(i.at).toLocaleDateString()}
          <small>{i.actor}</small>
        </span>,
      ],
    }));
  } else if (page === "decisions") {
    columns = ["Proposed change", "Affected area", "Decision", "Application", "Owner"];
    rows = proposals.map((p) => ({
      id: p.id,
      title: p.title,
      description: p.reason,
      type: p.kind,
      channel: "",
      status: p.decision,
      owner: p.owner,
      cells: [
        p.kind,
        <Status key="decision" value={p.decision} />,
        <Status
          key="apply"
          value={p.reviewRequired ? `${p.application} · review required` : p.application}
        />,
        p.owner,
      ],
    }));
  } else {
    const source = (page === "live" ? liveRecords(records) : records)
      .filter(inCycle)
      .filter((r) =>
        page === "campaigns"
          ? r.workType === "campaign" || r.workType === "paid_media"
          : page === "experiments"
            ? r.workType === "experiment"
            : page === "creative"
              ? r.workType === "creative_production"
              : true,
      );
    columns =
      page === "live"
        ? ["Execution", "Observed / requested", "Tracking", "Last check", "Owner / checkpoint"]
        : page === "campaigns"
          ? [
              "Campaign / channel",
              "Delivery state",
              "Budget / observed spend",
              "Schedule",
              "Owner / next action",
            ]
          : page === "experiments"
            ? ["Experiment / question", "Design / metric", "Observed state", "Readiness", "Owner"]
            : page === "creative"
              ? ["Asset / format", "Production", "Approval", "Placements", "Owner"]
              : [
                  "Work / intended outcome",
                  "Type / linked work",
                  "Status",
                  "Owner",
                  "Deadline / next action",
                ];
    rows = source.map((r) => {
      const p = currentVersion(r).plan;
      const m = p.marketing;
      const health = trackingHealth(d, r.id, now || new Date().toISOString());
      const group = workGroup(r, d);
      const title = p.title;
      const description =
        page === "campaigns"
          ? `${p.channel} · ${p.account || "Account not connected"}`
          : page === "creative"
            ? p.assets.map((a) => label(a.format)).join(", ") || "No content"
            : page === "experiments"
              ? m?.question || p.hypothesis || "Question not set"
              : p.objective;
      return {
        id: r.id,
        title,
        description,
        type: r.workType,
        channel: p.channel,
        status: page === "live" ? observedState(r) : page === "creative" ? assetApproval(r) : group,
        owner: p.owner,
        cells:
          page === "live"
            ? [
                <div key="state">
                  <Status value={observedState(r)} />
                  <small>
                    {r.attempts.at(-1)?.stop !== "not_requested"
                      ? "Stop requested"
                      : "Start requested"}
                  </small>
                </div>,
                <Status key="health" value={health.label} />,
                health.check?.checkedAt
                  ? new Date(health.check.checkedAt).toLocaleString()
                  : "Not recorded",
                <div key="owner">
                  {p.owner}
                  <small>{m?.evaluation || "No checkpoint set"}</small>
                </div>,
              ]
            : page === "campaigns"
              ? [
                  <Status key="state" value={observedState(r)} />,
                  <div key="budget">
                    {money(p.budget.lifetimeMinor, p.scope.currency)} proposed
                    <small>
                      {money(r.results.at(-1)?.actualSpendMinor ?? null, p.scope.currency)} observed
                    </small>
                  </div>,
                  p.scheduleStart || "Not scheduled",
                  <div key="owner">
                    {p.owner}
                    <small>{m?.nextAction || "Review configuration"}</small>
                  </div>,
                ]
              : page === "experiments"
                ? [
                    <div key="design">
                      {m?.design || label(p.methodology)}
                      <small>{p.primaryMetric}</small>
                    </div>,
                    <Status key="state" value={observedState(r)} />,
                    `${readiness(r, records, state).length} checks outstanding`,
                    p.owner,
                  ]
                : page === "creative"
                  ? [
                      <Status key="production" value={group} />,
                      <Status key="approval" value={assetApproval(r)} />,
                      `${placements(records, r.id).length} placements`,
                      p.owner,
                    ]
                  : [
                      <div key="type">
                        {label(r.workType)}
                        <small>
                          {p.campaignId
                            ? records.find((x) => x.id === p.campaignId)?.versions.at(-1)?.plan
                                .title
                            : m?.initiativeId
                              ? "Linked roadmap commitment"
                              : "Manual draft"}
                        </small>
                      </div>,
                      <Status key="status" value={group} />,
                      p.owner,
                      <div key="next">
                        {p.dueDate || "No deadline set"}
                        <small>{m?.nextAction || "Prepare the brief"}</small>
                      </div>,
                    ],
      };
    });
  }
  const filtered = rows.filter(
    (r) =>
      (!query || `${r.title} ${r.description}`.toLowerCase().includes(query.toLowerCase())) &&
      (status === "All" || r.status === status) &&
      (type === "All" || r.type === type) &&
      (owner === "All" || r.owner === owner) &&
      (channel === "All" || r.channel === channel) &&
      (validity === "All" || r.validity === validity) &&
      (topic === "All" || r.topic === topic),
  );
  const active = filtered.filter((r) => r.status !== "Completed");
  const shown = page === "work" && status === "All" ? active : filtered;
  const hasSelected =
    (selectedRecord && !["review", "learnings", "decisions"].includes(page)) ||
    (page === "review" && selectedOutcome) ||
    (page === "learnings" && selectedInsight) ||
    (page === "decisions" && selectedProposal);
  const selectedTitle =
    page === "review"
      ? selectedOutcome && currentVersion(selectedOutcome.record).plan.title
      : page === "learnings"
        ? selectedInsight?.claim
        : page === "decisions"
          ? selectedProposal?.title
          : selectedRecord && currentVersion(selectedRecord).plan.title;
  const table = (items: Row[]) => (
    <table className="dl-table">
      <caption className="dl-sr-only">{pageTitles[page]} register</caption>
      <thead>
        <tr>
          {columns.map((c) => (
            <th key={c} scope="col">
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {items.map((row) => (
          <tr key={row.id} className={row.id === selected ? "dl-selected-row" : ""}>
            <td>
              <button
                className="dl-record-button"
                onClick={() => select(row.id)}
                aria-pressed={row.id === selected}
              >
                <strong>{row.title}</strong>
                <span>{row.description}</span>
              </button>
            </td>
            {row.cells.map((cell, i) => (
              <td key={i} data-label={columns[i + 1]}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
  const filter = (name: string, key: string, value: string, values: string[]) => (
    <label className="dl-filter">
      <span className="dl-sr-only">{name}</span>
      <select
        aria-label={name}
        value={value}
        onChange={(e) =>
          navigate({ [key]: e.target.value === "All" ? null : e.target.value }, true)
        }
      >
        <option value="All">All {name.toLowerCase()}</option>
        {[...new Set(values)]
          .filter((v) => v && v !== "All")
          .map((v) => (
            <option key={v} value={v}>
              {label(v)}
            </option>
          ))}
      </select>
    </label>
  );
  const groups =
    page === "work"
      ? ["Ready to start", "In progress", "Needs review", "Blocked", "Completed"]
      : page === "review"
        ? ["Unreviewed", "In review", "Waiting", "Reviewed"]
        : null;
  const stats =
    page === "live"
      ? [
          { name: "Active executions", count: shown.length },
          {
            name: "Open incidents",
            count: d.incidents.filter(
              (i) => i.state !== "Resolved" && shown.some((r) => r.id === i.recordId),
            ).length,
          },
          {
            name: "Unknown or stale tracking",
            count: shown.filter((r) =>
              ["Unknown", "Stale"].includes(trackingHealth(d, r.id, now).label),
            ).length,
          },
        ]
      : page === "decisions"
        ? ["Needs review", "Approved", "Deferred", "Rejected", "No change"].map((name) => ({
            name,
            count: shown.filter((r) => r.status === name).length,
          }))
        : page === "learnings"
          ? ["Draft", "Reviewed", "Superseded"].map((name) => ({
              name,
              count: shown.filter((r) => r.status === name).length,
            }))
          : page === "review"
            ? ["Unreviewed", "In review", "Waiting", "Reviewed"].map((name) => ({
                name,
                count: shown.filter((r) => r.status === name).length,
              }))
            : page === "creative"
              ? ["Unreviewed", "Needs review", "Approved", "Changes requested"].map((name) => ({
                  name,
                  count: shown.filter((r) => r.status === name).length,
                }))
              : ["Ready to start", "In progress", "Needs review", "Blocked"].map((name) => ({
                  name,
                  count: shown.filter((r) => r.status === name).length,
                }));
  const create = () =>
    page === "learnings"
      ? setEditor({ type: "insight" })
      : page === "decisions"
        ? setEditor({ type: "proposal" })
        : setEditor({
            type: "plan",
            kind:
              page === "campaigns"
                ? "campaign"
                : page === "experiments"
                  ? "experiment"
                  : page === "creative"
                    ? "creative_production"
                    : "operational_verification",
          });
  const content = (
    <div
      className={`dl-workspace ${hasSelected ? "dl-has-inspector" : ""} ${params.get("wide") === "1" ? "dl-full-detail" : ""}`}
    >
      <header className="dl-header">
        <div>
          <h1>{pageTitles[page]}</h1>
          <p>{pageDescriptions[page]}</p>
        </div>
        <div className="dl-header-actions">
          <label className="dl-cycle">
            <span className="dl-sr-only">Planning cycle</span>
            <select
              aria-label="Planning cycle"
              value={cycle?.id ?? ""}
              onChange={(e) => navigate({ cycle: e.target.value, selected: null })}
            >
              <option disabled value="">
                No planning cycle
              </option>
              {state.cycles.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>
          {!["review", "live"].includes(page) && (
            <Button primary icon="plus" disabled={readOnly} onClick={create}>
              {page === "work"
                ? "Create draft"
                : page === "creative"
                  ? "New asset"
                  : page === "learnings"
                    ? "New learning"
                    : page === "decisions"
                      ? "New proposal"
                      : `New ${page.slice(0, -1)}`}
            </Button>
          )}
        </div>
      </header>
      {group.views.length > 1 && (
        <nav className="ws-context-views" aria-label={`${group.label} views`}>
          {group.views.map((view) => (
            <Link
              key={view.id}
              href={workspaceDestinationHref(
                { id: view.id, label: view.label, route: "delivery", view: view.id },
                initial.sample ? undefined : state.businessId,
                params.get("cycle") ?? cycle?.id,
              )}
              aria-current={page === view.id ? "page" : undefined}
            >
              {view.label}
            </Link>
          ))}
        </nav>
      )}
      {initial.sample && (
        <div className="dl-sample">
          <span>Sample workspace · illustrative data · saved only in this browser</span>
          <Button
            onClick={() =>
              simple({
                title: "Reset shared sample",
                fields: [],
                submit: async () => {
                  storeSample(initial.state, initial.execution);
                  setState(initial.state);
                  setRecords(initial.execution);
                  setError("");
                  return true;
                },
                children: (
                  <p>
                    This restores the connected Research, Strategy, execution, and learning fixtures
                    in this browser. Business records are unaffected.
                  </p>
                ),
                action: "Reset sample",
              })
            }
          >
            Reset sample
          </Button>
        </div>
      )}
      {initial.unavailable && (
        <p className="dl-message dl-error" role="alert">
          {initial.unavailable}
        </p>
      )}
      {error && !editor && (
        <p className="dl-message dl-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="dl-message" role="status">
          {notice}
        </p>
      )}
      {!cycle && (
        <p className="dl-message">
          Create a planning cycle in{" "}
          <Link href={base.replace("/delivery", "/strategy")}>Strategy</Link> to save reviews and
          consequences.
        </p>
      )}
      <div className="dl-layout">
        <div
          className="dl-main"
          ref={main}
          tabIndex={-1}
          onScroll={(e) => {
            scrolls.current[page] = e.currentTarget.scrollTop;
          }}
        >
          <section className="dl-summary" aria-label="Current filtered scope">
            <div>
              <strong>{shown.length}</strong>
              <span>
                {page === "work" && status === "All"
                  ? "Active work items"
                  : `${pageTitles[page]} in view`}
              </span>
            </div>
            {stats.map((s) => (
              <div key={s.name}>
                <strong>{s.count}</strong>
                <span>{s.name}</span>
              </div>
            ))}
          </section>
          {page === "live" && (
            <section className="dl-alerts" aria-label="Active incidents">
              <header>
                <h2>Needs attention</h2>
                <span>
                  {
                    d.incidents.filter(
                      (i) => i.state !== "Resolved" && shown.some((r) => r.id === i.recordId),
                    ).length
                  }{" "}
                  open incidents
                </span>
              </header>
              {d.incidents
                .filter((i) => i.state !== "Resolved" && shown.some((r) => r.id === i.recordId))
                .map((i) => (
                  <button
                    key={i.id}
                    onClick={() => {
                      select(i.recordId);
                      navigate({ selected: i.recordId, detail: "Health" });
                    }}
                  >
                    <span className="dl-incident-dot" />
                    <strong>{i.title}</strong>
                    <span>{i.owner}</span>
                    <Status value={i.state} />
                  </button>
                ))}
              <p>
                Missing or stale tracking stays unknown. Checks shown here are recorded
                observations, not a real-time feed.
              </p>
            </section>
          )}
          <div className="dl-toolbar">
            <Search
              label={`Search ${pageTitles[page].toLowerCase()}`}
              placeholder={`Search ${pageTitles[page].toLowerCase()}…`}
              value={query}
              onChange={(q) => navigate({ q: q || null }, true)}
            />
            {filter(
              page === "decisions"
                ? "Decision states"
                : page === "learnings"
                  ? "Lifecycle"
                  : "Statuses",
              "status",
              status,
              rows.map((r) => r.status),
            )}
            {!["learnings", "live"].includes(page) &&
              filter(
                "Types",
                "type",
                type,
                rows.map((r) => r.type),
              )}
            {!["learnings", "decisions"].includes(page) &&
              filter(
                "Channels",
                "channel",
                channel,
                rows.map((r) => r.channel),
              )}
            {filter(
              "Owners",
              "owner",
              owner,
              rows.map((r) => r.owner),
            )}
            {page === "review" &&
              filter("Validity", "validity", validity, [
                "Unassessed",
                "Usable",
                "Limited",
                "Invalid",
              ])}
            {page === "learnings" && (
              <>
                {filter(
                  "Topics",
                  "topic",
                  topic,
                  rows.map((r) => r.topic ?? ""),
                )}
                {filter("Evidence states", "validity", validity, [
                  "Unassessed",
                  "Supported",
                  "Mixed",
                  "Contradicted",
                ])}
              </>
            )}
            {page === "creative" && (
              <div className="dl-view-switch">
                <Button
                  aria-pressed={params.get("view") !== "list"}
                  onClick={() => navigate({ view: null })}
                >
                  Grid
                </Button>
                <Button
                  aria-pressed={params.get("view") === "list"}
                  onClick={() => navigate({ view: "list" })}
                >
                  List
                </Button>
              </div>
            )}
            {(query ||
              status !== "All" ||
              type !== "All" ||
              channel !== "All" ||
              owner !== "All" ||
              validity !== "All" ||
              topic !== "All") && (
              <Button
                onClick={() =>
                  navigate(
                    {
                      q: null,
                      status: null,
                      type: null,
                      owner: null,
                      channel: null,
                      validity: null,
                      topic: null,
                    },
                    true,
                  )
                }
              >
                Clear filters
              </Button>
            )}
          </div>
          {!shown.length ? (
            <Empty title={`No ${pageTitles[page].toLowerCase()} in this view`}>
              {page === "review"
                ? "Record a factual outcome from a finished execution to begin its review."
                : page === "live"
                  ? "Requested or running executions appear here from their original campaign or experiment."
                  : "Create a draft or change the current filters."}
            </Empty>
          ) : page === "creative" && params.get("view") !== "list" ? (
            <div className="dl-creative-grid">
              {shown.map((row) => {
                const r = records.find((r) => r.id === row.id)!;
                return (
                  <article
                    className={
                      row.id === selected ? "dl-creative-card dl-selected-card" : "dl-creative-card"
                    }
                    key={row.id}
                  >
                    <button onClick={() => select(row.id)} aria-label={`Open ${row.title}`}>
                      <AssetPreview record={r} compact />
                      <div className="dl-creative-caption">
                        <h2>{row.title}</h2>
                        <p>
                          {row.description} · v{currentVersion(r).number}
                        </p>
                        <div>
                          <Status value={assetApproval(r)} />
                          <span>{row.channel}</span>
                        </div>
                        <small>
                          {placements(records, r.id).length} linked placements · {row.owner}
                        </small>
                      </div>
                    </button>
                  </article>
                );
              })}
            </div>
          ) : groups ? (
            <div className="dl-register">
              {groups
                .filter((group) => shown.some((r) => r.status === group))
                .map((group) => (
                  <section className="dl-group" key={group}>
                    <h2>
                      {group}
                      <span>{shown.filter((r) => r.status === group).length}</span>
                    </h2>
                    <div className="dl-table-scroll">
                      {table(shown.filter((r) => r.status === group))}
                    </div>
                  </section>
                ))}
            </div>
          ) : (
            <div className="dl-register dl-table-scroll">{table(shown)}</div>
          )}
          <div className="dl-register-footer">
            <span>
              Showing {shown.length} of {rows.length} records in this scope
            </span>
            {page === "work" && status === "All" && rows.some((r) => r.status === "Completed") && (
              <Button onClick={() => navigate({ status: "Completed" })}>View completed work</Button>
            )}
          </div>
          {page === "campaigns" && (
            <p className="dl-muted dl-bottom-note">
              Provider publishing is unavailable in this workspace. Save configuration, validate
              readiness, and use approved provider workflows.
            </p>
          )}
          {page === "experiments" && (
            <p className="dl-muted dl-bottom-note">
              Running performance is provisional. Completed outcomes belong in Review. Authoritative
              experiment launches retain the existing Ledger approval gates.
            </p>
          )}
        </div>
        {hasSelected && selectedTitle ? (
          <ContextInspector
            title={selectedTitle}
            close={close}
            wide={params.get("wide") === "1"}
            toggleWide={() => navigate({ wide: params.get("wide") === "1" ? null : "1" })}
          >
            {page === "review" && selectedOutcome ? (
              <OutcomeDetails
                row={selectedOutcome}
                state={d}
                refs={refs}
                action={action}
                readOnly={readOnly}
              />
            ) : page === "learnings" && selectedInsight ? (
              <InsightDetails
                insight={selectedInsight}
                refs={refs}
                state={d}
                action={action}
                readOnly={readOnly}
                base={base}
              />
            ) : page === "decisions" && selectedProposal ? (
              <DecisionDetails
                proposal={selectedProposal}
                refs={refs}
                cycle={state.cycles.find((c) => c.id === selectedProposal.cycleId)!}
                state={state}
                action={action}
                readOnly={readOnly}
                reviewer={reviewer}
                base={base}
              />
            ) : selectedRecord ? (
              <RecordDetails
                record={selectedRecord}
                records={records}
                state={{ ...state, delivery: d }}
                page={page}
                section={params.get("detail") ?? ""}
                onSection={(detail) => navigate({ detail }, true)}
                base={base}
                refs={refs}
                action={action}
                readOnly={readOnly}
                reviewer={reviewer}
                now={now}
              />
            ) : null}
          </ContextInspector>
        ) : selected ? (
          <ContextInspector
            title="Record unavailable"
            close={close}
            wide={false}
            toggleWide={() => {}}
          >
            <p className="dl-detail-body">
              This record is missing or outside the current workspace. No other record has been
              selected in its place.
            </p>
          </ContextInspector>
        ) : null}
      </div>
      {editor?.type === "plan" && (
        <PlanEditor
          {...editor}
          state={state}
          cycleId={cycle?.id ?? ""}
          records={records}
          refs={refs}
          demo={initial.sample}
          pending={pending}
          close={() => setEditor(null)}
          save={execute}
        />
      )}
      {editor?.type === "insight" && (
        <InsightEditor
          insight={insights.find((i) => i.id === editor.id)}
          sourceId={editor.source}
          refs={refs}
          pending={pending}
          close={() => setEditor(null)}
          save={mutate}
        />
      )}
      {editor?.type === "proposal" && cycle && (
        <ProposalEditor
          proposal={d.proposals.find((p) => p.id === editor.id)}
          sourceId={editor.source}
          cycle={cycle}
          refs={refs}
          pending={pending}
          close={() => setEditor(null)}
          save={mutate}
        />
      )}
      {editor?.type === "measure" && selectedOutcome && (
        <MeasurementEditor
          record={selectedOutcome.record}
          result={selectedOutcome.result}
          existing={selectedOutcome.measurement}
          pending={pending}
          close={() => setEditor(null)}
          save={mutate}
        />
      )}
      {editor?.type === "result" && (
        <ResultEditor
          record={editor.record}
          pending={pending}
          close={() => setEditor(null)}
          save={execute}
        />
      )}
      {editor?.type === "simple" && (
        <SimpleAction {...editor.props} pending={pending} close={() => setEditor(null)} />
      )}
    </div>
  );
  return (
    <IntelligenceWorkspace
      initialModel={enrichDeliveryContext(enrichResearchContext(initial.context, state), state)}
      delivery={<FormErrorContext value={error}>{content}</FormErrorContext>}
    />
  );
}
