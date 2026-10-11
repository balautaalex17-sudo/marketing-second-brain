import {
  currentVersion,
  type Actor,
  type ExecutionRecord,
  type Plan,
} from "@/lib/execution/contracts";
import { blockers } from "@/lib/execution/workflow";
import { newPriority } from "@/lib/strategy/model";
import {
  type Reference,
  type Strategy,
  type Cycle,
  strategySchema,
  sections,
} from "@/lib/strategy/contracts";
import { blankResearch, newResearch } from "@/lib/research/contracts";
import { record, type IntelligenceModel } from "@/lib/operator/intelligence";
import {
  deliveryCommandSchema,
  insightInputSchema,
  emptyDelivery,
  type DeliveryCommand,
  type DeliveryState,
  type Insight,
  type Consequence,
  type ConsequenceInput,
  type Measurement,
  readinessKeys,
} from "./contracts";

function requireRule(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
export const canReview = (role: Actor["role"]) => role === "owner" || role === "admin";
export function fingerprint(value: unknown) {
  const data = JSON.stringify(value);
  let hash = 2166136261;
  for (let i = 0; i < data.length; i++) hash = Math.imul(hash ^ data.charCodeAt(i), 16777619);
  return `${hash >>> 0}:${data.length}`;
}
export function percentChange(baseline: number, observed: number) {
  return {
    points: observed - baseline,
    relative: baseline === 0 ? null : ((observed - baseline) / Math.abs(baseline)) * 100,
  };
}
export function costPerOutcome(spendMinor: number | null, count: number | null) {
  return spendMinor === null || count === null || count <= 0 ? null : spendMinor / 100 / count;
}
export function money(minor: number | null, currency: string) {
  return minor === null
    ? "Not measured"
    : new Intl.NumberFormat("en", { style: "currency", currency }).format(minor / 100);
}
export function difference(m: Measurement) {
  if (m.baseline === null || m.observed === null) return "No comparison";
  const change = percentChange(m.baseline, m.observed);
  const format = (n: number) => `${n > 0 ? "+" : ""}${Number(n.toFixed(1))}`;
  return m.unit === "percent"
    ? `${format(change.points)} pp${change.relative === null ? "" : ` · ${format(change.relative)}% relative`}`
    : `${format(change.points)} ${m.unit}${change.relative === null ? "" : ` · ${format(change.relative)}% relative`}`;
}
export function measurementValue(value: number | null, unit: Measurement["unit"]) {
  return value === null
    ? "Not measured"
    : `${value.toLocaleString("en", { maximumFractionDigits: 2 })}${unit === "percent" ? "%" : unit === "seconds" ? " s" : ""}`;
}
export function observedState(r: ExecutionRecord) {
  const a = r.attempts.at(-1);
  if (!a) return r.state === "scheduled" ? "Scheduled locally" : "Not started";
  if (a.stop === "confirmed_paused") return "Stopped";
  if (["pending_dispatch", "provider_acknowledged", "unknown"].includes(a.confirmation))
    return "Awaiting confirmation";
  if (r.state === "running")
    return a.simulation ? "Running · test integration" : "Running · operator reported";
  return ["completed", "inconclusive", "ready_for_result_review", "awaiting_outcomes"].includes(
    r.state,
  )
    ? "Finished"
    : r.state;
}
export function requestedState(r: ExecutionRecord) {
  const a = r.attempts.at(-1);
  return a?.stop !== undefined && a.stop !== "not_requested"
    ? `Stop: ${a.stop.replaceAll("_", " ")}`
    : a
      ? "Start requested"
      : "No request";
}
export function workGroup(r: ExecutionRecord, delivery?: DeliveryState) {
  if (
    r.state === "ready_for_result_review" &&
    delivery &&
    outcomeRows([r], delivery)
      .filter((o) => o.result.version === currentVersion(r).number)
      .some((o) => o.reviewState === "Reviewed")
  )
    return "Completed";
  if (r.workType === "creative_production" && currentVersion(r).plan.marketing)
    return currentVersion(r).plan.marketing!.workStatus;
  if (["completed", "inconclusive", "cancelled", "stopped"].includes(r.state)) return "Completed";
  if (["blocked", "failed"].includes(r.state)) return "Blocked";
  if (["awaiting_review", "changes_requested", "ready_for_result_review"].includes(r.state))
    return "Needs review";
  if (["running", "awaiting_outcomes"].includes(r.state)) return "In progress";
  return currentVersion(r).plan.marketing?.workStatus ?? "Ready to start";
}
export function liveRecords(records: ExecutionRecord[]) {
  return records.filter(
    (r) =>
      r.attempts.length > 0 &&
      ![
        "completed",
        "inconclusive",
        "cancelled",
        "stopped",
        "ready_for_result_review",
        "awaiting_outcomes",
      ].includes(r.state) &&
      r.attempts.at(-1)?.stop !== "confirmed_paused",
  );
}
export function trackingHealth(state: DeliveryState, id: string, now: string) {
  const check = state.healthChecks.filter((c) => c.recordId === id).at(-1);
  if (!check) return { label: "Unknown", check: undefined };
  if (Date.parse(check.expiresAt) <= Date.parse(now)) return { label: "Stale", check };
  return { label: check.status === "Passed" ? "Check passed" : "Issue detected", check };
}
export function outcomeRows(records: ExecutionRecord[], state: DeliveryState) {
  return records.flatMap((record) =>
    record.results.map((result) => ({
      id: result.id,
      record,
      result,
      plan:
        record.versions.find((v) => v.number === result.deliveredVersion)?.plan ??
        record.versions.find((v) => v.number === result.version)!.plan,
      measurement: state.measurements.filter((m) => m.resultId === result.id).at(-1),
      assessment: state.assessments.filter((a) => a.resultId === result.id).at(-1),
      reviewState:
        state.assessments.filter((a) => a.resultId === result.id).at(-1)?.reviewState ??
        (record.reviews.some((r) => r.targetId === result.id && r.decision === "approved")
          ? "Reviewed"
          : "Unreviewed"),
      validity:
        state.assessments.filter((a) => a.resultId === result.id).at(-1)?.validity ??
        (result.dataQuality === "invalid"
          ? "Invalid"
          : result.dataQuality === "limited"
            ? "Limited"
            : "Unassessed"),
    })),
  );
}
export function allInsights(records: ExecutionRecord[], state: DeliveryState): Insight[] {
  return [
    ...state.insights,
    ...records.flatMap((r) =>
      r.learnings
        .filter((l) => !state.insights.some((i) => i.id === l.id))
        .map((l) => ({
          id: l.id,
          claim: l.statement,
          scope: l.conditions,
          topic: l.channel || "General",
          supportingIds: [l.resultId, ...l.evidenceIds],
          opposingIds: [],
          limitations: `${l.applicabilityLimits}\nCounter-evidence: ${l.counterevidence}`,
          assessment: "Unassessed" as const,
          lifecycle:
            l.promotionState === "reviewed_local_candidate"
              ? ("Reviewed" as const)
              : ("Draft" as const),
          rationale: l.evidence,
          relatedIds: l.decisionId ? [l.decisionId] : [],
          supersedes: "",
          version: l.version,
          at: l.date,
          actor: l.reviewer || "Original author",
          history: [],
        })),
    ),
  ];
}
export function deliveryReferences(
  state: Strategy,
  records: ExecutionRecord[],
  refs: Reference[],
  sample: boolean,
): Reference[] {
  const delivery = state.delivery ?? emptyDelivery();
  const base = sample ? "/preview/delivery" : `/app/businesses/${state.businessId}/delivery`;
  const outcomes = outcomeRows(records, delivery);
  const insights = allInsights(records, delivery);
  const derivedIds = new Set([...outcomes.map((r) => r.id), ...insights.map((i) => i.id)]);
  const items = [...refs.filter((r) => !r.id.startsWith("delivery:") && !derivedIds.has(r.id))];
  for (const row of outcomes)
    items.push({
      id: row.id,
      title: row.plan.title,
      kind: "result",
      detail: row.result.primaryOutcome,
      version: fingerprint([row.result, row.measurement, row.assessment]),
      href: `${base}?tab=review&selected=${encodeURIComponent(row.id)}`,
    });
  const insightVersion = (insight: Insight, visited = new Set<string>()): string => {
    if (visited.has(insight.id)) return fingerprint(insight);
    const seen = new Set([...visited, insight.id]);
    return fingerprint([
      insight,
      [...insight.supportingIds, ...insight.opposingIds].map((id) => {
        const linked = insights.find((i) => i.id === id);
        return [
          id,
          linked
            ? insightVersion(linked, seen)
            : (items.find((r) => r.id === id)?.version ?? "unavailable"),
        ];
      }),
    ]);
  };
  for (const insight of insights)
    items.push({
      id: insight.id,
      title: insight.claim,
      kind: "learning",
      detail: insight.scope,
      version: insightVersion(insight),
      href: `${base}?tab=learnings&selected=${encodeURIComponent(insight.id)}`,
    });
  for (const k of delivery.knowledge)
    items.push({
      id: `delivery:${k.id}`,
      title: k.claim,
      kind: "knowledge",
      detail: k.scope,
      version: String(k.version),
      href: `${sample ? "/preview/intelligence" : `/app/businesses/${state.businessId}/memory`}?section=knowledge&selected=delivery:${k.id}`,
    });
  return items;
}
export function enrichDeliveryContext(
  context: IntelligenceModel,
  state: Strategy,
): IntelligenceModel {
  const model = structuredClone(context);
  const delivery = state.delivery ?? emptyDelivery();
  model.records = model.records.filter((r) => !r.id.startsWith("delivery:"));
  for (const k of delivery.knowledge)
    model.records.push(
      record({
        id: `delivery:${k.id}`,
        kind: "knowledge",
        title: k.claim,
        description: k.scope,
        category: "Local learning",
        status: "Reviewed locally",
        confidence: "Not assessed",
        updated: k.reviewedAt,
        rationale: k.rationale,
        notes: k.limitations,
        points: [`Scope: ${k.scope}`, `Reviewed by ${k.reviewedBy}`],
        history: [`${k.reviewedAt}: Applied decision ${k.proposalId}`],
        href: `${model.sample ? "/preview/delivery" : `/app/businesses/${state.businessId}/delivery`}?tab=decisions&selected=${k.proposalId}`,
      }),
    );
  for (const a of delivery.contextAssessments) {
    const target = model.records.find((r) => r.id === a.targetId);
    if (!target) continue;
    target.validation.push(a.assessment);
    target.history.push(`${a.at}: Decision ${a.proposalId}: ${a.assessment}`);
    target.status = "Reassessed";
  }
  return model;
}
export function readiness(r: ExecutionRecord, records: ExecutionRecord[], state?: Strategy) {
  const plan = currentVersion(r).plan;
  const reasons = blockers(r);
  const origin = state && executionOrigin(state, records, r.id);
  if (origin) {
    const { priority, cycle } = origin;
    if (
      priority.state !== "Approved" ||
      priority.reviewRequired ||
      !priority.commitment ||
      priority.dependencies.some(
        (id) =>
          cycle.priorities.find((p) => p.id === id)?.commitment?.implementation !== "Completed",
      )
    )
      reasons.push("The initiative or its dependencies need review before starting.");
  }
  if (plan.marketing) {
    for (const check of readinessKeys)
      if (
        (check !== "Assignment verified" || plan.marketing.design === "Randomised") &&
        !plan.marketing.readiness.includes(check)
      )
        reasons.push(check);
    if (r.workType === "experiment" && !plan.marketing.evaluation)
      reasons.push("Record the evaluation method.");
    for (const binding of [
      ...plan.marketing.bindings,
      ...plan.marketing.variants.flatMap((v) => v.bindings),
    ]) {
      const asset = records.find((r) => r.id === binding.recordId);
      const version = asset?.versions.find((v) => v.number === binding.version);
      if (
        !asset ||
        !version?.plan.assets.some((a) => a.id === binding.assetId) ||
        assetApproval(asset, binding.version) !== "Approved"
      )
        reasons.push("A linked asset version is unavailable or unapproved.");
    }
  }
  return [...new Set(reasons)];
}
export function validatePlanLinks(
  plan: Plan,
  state: Strategy,
  records: ExecutionRecord[],
  self: string,
) {
  const m = plan.marketing;
  if (!m) return;
  if (m.cycleId)
    requireRule(
      state.cycles.some((c) => c.id === m.cycleId),
      "The planning cycle is unavailable.",
    );
  if (m.initiativeId) {
    const initiative = state.cycles
      .find((c) => c.id === m.cycleId)
      ?.priorities.find((p) => p.id === m.initiativeId);
    requireRule(
      initiative?.state === "Approved" && initiative.commitment,
      "Select an approved roadmap commitment in this workspace.",
    );
  }
  for (const [id, kind] of [
    [plan.campaignId, "campaign"],
    [m.experimentId, "experiment"],
  ] as const)
    if (id)
      requireRule(
        id !== self && records.some((r) => r.id === id && r.workType === kind),
        `The linked ${kind} is unavailable in this workspace.`,
      );
  if (m.parentWorkId)
    requireRule(
      m.parentWorkId !== self && records.some((r) => r.id === m.parentWorkId),
      "Linked work is unavailable.",
    );
  for (const b of [...m.bindings, ...m.variants.flatMap((v) => v.bindings)]) {
    const r = records.find((r) => r.id === b.recordId && r.workType === "creative_production");
    requireRule(
      r &&
        r.versions.find((v) => v.number === b.version)?.plan.assets.some((a) => a.id === b.assetId),
      "The exact asset version is unavailable.",
    );
    requireRule(assetApproval(r, b.version) === "Approved", "Attach an approved asset version.");
  }
  if (m.design === "Randomised" && m.variants.length)
    requireRule(
      Math.abs(m.variants.reduce((sum, v) => sum + v.allocation, 0) - 100) < 0.001,
      "Randomised variant allocations must total 100%.",
    );
}
export function executionOrigin(state: Strategy, records: ExecutionRecord[], recordId: string) {
  const visited = new Set<string>();
  let id = recordId;
  while (id && !visited.has(id)) {
    visited.add(id);
    const marketing = records.find((r) => r.id === id)?.versions.at(-1)?.plan.marketing;
    for (const cycle of state.cycles) {
      const priority = cycle.priorities.find(
        (p) =>
          p.commitment?.executionId === id ||
          (cycle.id === marketing?.cycleId && p.id === marketing?.initiativeId),
      );
      if (priority) return { cycle, priority };
    }
    id = marketing?.parentWorkId ?? "";
  }
  return undefined;
}
export function sourceChanged(proposal: Consequence, refs: Reference[]) {
  return proposal.sourceIds.some(
    (id) => !refs.some((r) => r.id === id && r.version === proposal.sourceVersions[id]),
  );
}
export function targetSnapshot(
  input: ConsequenceInput,
  cycle: Cycle,
  state: Strategy,
  refs: Reference[],
) {
  if (input.kind === "Close initiative") {
    const p = cycle.priorities.find((p) => p.id === input.targetId);
    requireRule(p?.commitment && p.state === "Approved", "Select an approved initiative.");
    return {
      before: p.commitment.implementation,
      version: fingerprint(p),
      fields: "commitment.implementation; outcomeReview; outcome",
    };
  }
  if (input.kind === "Bottleneck reassessment") {
    const s = cycle.stages.find((s) => s.id === input.targetId);
    requireRule(s, "Select a bottleneck.");
    return {
      before: `${s.assessment}: ${s.checks}`,
      version: fingerprint(s),
      fields: "assessment = Provisional; checks",
    };
  }
  if (input.kind === "Strategic revision") {
    const c = cycle.choices.find((c) => c.id === input.targetId);
    requireRule(c, "Select a Direction section.");
    return {
      before: JSON.stringify(c.values),
      version: fingerprint([c, cycle.drafts.find((d) => d.id === c.id)]),
      fields: "draft.values.Explanation; rationale (approval remains required)",
    };
  }
  if (input.kind === "Assumption assessment") {
    const r = refs.find((r) => r.id === input.targetId && r.kind === "assumption");
    requireRule(r, "Select an existing assumption.");
    return {
      before: r.detail,
      version: fingerprint([
        r.version,
        state.delivery?.contextAssessments.filter((a) => a.targetId === r.id),
      ]),
      fields: "Append attributed assessment; preserve original claim",
    };
  }
  if (input.kind === "Knowledge revision" && input.targetId) {
    const k = state.delivery?.knowledge.find((k) => `delivery:${k.id}` === input.targetId);
    requireRule(
      k,
      "Select knowledge created through a prior learning decision, or create a new linked knowledge record.",
    );
    return {
      before: k.claim,
      version: String(k.version),
      fields: "claim; scope; sourceIds; rationale; limitations; review date",
    };
  }
  return {
    before: "No record yet",
    version: "new",
    fields:
      input.kind === "Knowledge revision"
        ? "New scoped knowledge record with provenance"
        : input.kind === "Research question"
          ? "New question in Research, origin Result"
          : "New unapproved candidate in Priorities",
  };
}
export function applyDeliveryCommand(
  previous: Strategy,
  cycleId: string,
  raw: DeliveryCommand,
  actor: Actor,
  records: ExecutionRecord[],
  baseRefs: Reference[],
  at: string,
  requestId: string,
): Strategy {
  const command = deliveryCommandSchema.parse(raw);
  requireRule(
    actor.role !== "viewer" &&
      actor.tenantId === previous.tenantId &&
      actor.businessId === previous.businessId,
    "This workspace is read-only or outside your access.",
  );
  requireRule(Number.isFinite(Date.parse(at)), "A valid timestamp is required.");
  if (previous.cycles.some((c) => c.events.some((e) => e.id === requestId))) return previous;
  const state = structuredClone(previous);
  state.delivery ??= emptyDelivery();
  const d = state.delivery;
  const cycle = state.cycles.find((c) => c.id === cycleId);
  requireRule(cycle, "Create or select a planning cycle first.");
  const refs = deliveryReferences(state, records, baseRefs, actor.mode === "demo");
  const reviewer = () =>
    requireRule(
      canReview(actor.role),
      "An owner or admin must approve, review, or apply this change.",
    );
  const execution = (id: string) => {
    const r = records.find(
      (r) => r.id === id && r.businessId === actor.businessId && r.tenantId === actor.tenantId,
    );
    requireRule(r, "Execution record is unavailable in this workspace.");
    return r;
  };
  let target = "";
  let detail = "";
  let evidenceIds: string[] = [];
  if (command.type === "assess" || command.type === "measure") {
    const r = execution(command.recordId);
    const result = r.results.find((v) => v.id === command.resultId);
    requireRule(result, "The result is unavailable.");
    target = result.id;
    if (command.type === "assess") {
      const input = command.input;
      if (input.reviewState === "Reviewed") {
        reviewer();
        requireRule(
          input.validity !== "Unassessed" &&
            input.interpretation !== "Unassessed" &&
            input.limitationsChecked &&
            input.questionChecked &&
            input.guardrailsChecked,
          "Review measurement, the original question, guardrails, validity, and interpretation before completing review.",
        );
      }
      requireRule(
        input.validity !== "Invalid" ||
          !["Supported", "Not supported"].includes(input.interpretation),
        "Invalid data cannot support a directional conclusion.",
      );
      d.assessments.push({
        ...input,
        id: requestId,
        recordId: r.id,
        resultId: result.id,
        at,
        actor: actor.id,
      });
      if (r.results.at(-1)?.id === result.id) {
        for (const planningCycle of state.cycles)
          for (const priority of planningCycle.priorities) {
            if (priority.commitment?.executionId === r.id) {
              priority.commitment.outcomeReview =
                input.reviewState === "Reviewed" ? "Reviewed" : "Pending";
              priority.commitment.outcome = input.notes;
            }
          }
      }
      detail = `Result review: ${input.reviewState}; validity ${input.validity}; interpretation ${input.interpretation}. ${input.notes}`;
    } else {
      const latest = d.measurements.filter((m) => m.resultId === result.id).at(-1);
      requireRule(
        (latest?.id ?? "") === command.corrects,
        "The measurement changed. Reload before recording a correction.",
      );
      requireRule(
        Date.parse(command.input.extractedAt) <= Date.parse(at),
        "Extraction time cannot be in the future.",
      );
      if (command.input.unit === "percent")
        requireRule(
          [command.input.baseline, command.input.observed].every(
            (v) => v === null || (v >= 0 && v <= 100),
          ),
          "Percentage observations must be between 0 and 100.",
        );
      d.measurements.push({
        id: requestId,
        recordId: r.id,
        resultId: result.id,
        value: command.input,
        corrects: command.corrects,
        at,
        actor: actor.id,
      });
      const prior = d.assessments.filter((a) => a.resultId === result.id).at(-1);
      if (prior)
        d.assessments.push({
          ...prior,
          id: `${requestId}:review`,
          reviewState: "Unreviewed",
          interpretation: "Unassessed",
          validity: "Unassessed",
          notes: "Measurement corrected; review the new snapshot.",
          at,
          actor: actor.id,
        });
      if (r.results.at(-1)?.id === result.id) {
        for (const planningCycle of state.cycles)
          for (const priority of planningCycle.priorities) {
            if (priority.commitment?.executionId === r.id) {
              priority.commitment.outcomeReview = "Pending";
              priority.commitment.outcome = "Measurement corrected; review the new snapshot.";
            }
          }
      }
      detail = latest
        ? "Appended a measurement correction; prior snapshots retained."
        : "Recorded a sourced measurement snapshot.";
    }
  } else if (command.type === "insight") {
    const input = command.input;
    const old = allInsights(records, d).find((i) => i.id === command.id);
    requireRule(!command.id || old, "The learning is unavailable.");
    for (const id of [...input.supportingIds, ...input.opposingIds, ...input.relatedIds])
      requireRule(
        refs.some((r) => r.id === id),
        "Evidence must belong to this workspace.",
      );
    requireRule(
      !input.supportingIds.some((id) => input.opposingIds.includes(id)),
      "Record an evidence source as supporting or opposing, not both.",
    );
    if (input.lifecycle === "Reviewed") {
      reviewer();
      requireRule(
        input.supportingIds.length + input.opposingIds.length > 0 &&
          input.assessment !== "Unassessed",
        "Assess linked evidence before reviewing a learning.",
      );
    }
    if (input.supersedes)
      requireRule(
        input.supersedes !== command.id &&
          allInsights(records, d).some((i) => i.id === input.supersedes),
        "Select a different learning to supersede.",
      );
    target = old?.id ?? requestId;
    const next: Insight = {
      ...input,
      id: target,
      version: (old?.version ?? 0) + 1,
      at,
      actor: actor.id,
      history: [
        ...(old?.history ?? []),
        ...(old
          ? [
              {
                at: old.at,
                actor: old.actor,
                snapshot: {
                  claim: old.claim,
                  scope: old.scope,
                  topic: old.topic,
                  supportingIds: old.supportingIds,
                  opposingIds: old.opposingIds,
                  limitations: old.limitations,
                  assessment: old.assessment,
                  lifecycle: old.lifecycle,
                  rationale: old.rationale,
                  relatedIds: old.relatedIds,
                  supersedes: old.supersedes,
                },
              },
            ]
          : []),
      ],
    };
    d.insights = [...d.insights.filter((i) => i.id !== target), next];
    if (input.supersedes) {
      const replaced = allInsights(records, d).find((i) => i.id === input.supersedes)!;
      d.insights = [
        ...d.insights.filter((i) => i.id !== replaced.id),
        {
          ...replaced,
          lifecycle: "Superseded",
          at,
          actor: actor.id,
          version: replaced.version + 1,
          history: [
            ...replaced.history,
            {
              at: replaced.at,
              actor: replaced.actor,
              snapshot: insightInputSchema.strip().parse(replaced),
            },
          ],
        },
      ];
    }
    detail = `Saved scoped learning v${next.version}: ${input.claim}`;
    evidenceIds = [...input.supportingIds, ...input.opposingIds];
  } else if (command.type === "merge") {
    reviewer();
    const from = allInsights(records, d).find((i) => i.id === command.from);
    const into = allInsights(records, d).find((i) => i.id === command.into);
    requireRule(from && into && from.id !== into.id, "Choose two different learnings.");
    const revised = {
      ...into,
      lifecycle: "Draft" as const,
      version: into.version + 1,
      supportingIds: [...new Set([...into.supportingIds, ...from.supportingIds])],
      opposingIds: [...new Set([...into.opposingIds, ...from.opposingIds])],
      relatedIds: [...new Set([...into.relatedIds, ...from.relatedIds, from.id])],
      history: [
        ...into.history,
        { at: into.at, actor: into.actor, snapshot: insightInputSchema.strip().parse(into) },
      ],
      rationale: `${into.rationale}\nMerged ${from.id}: ${command.reason}`.slice(0, 4000),
      at,
      actor: actor.id,
    };
    const overlap = revised.supportingIds.filter((id) => revised.opposingIds.includes(id));
    requireRule(!overlap.length, "Resolve conflicting evidence roles before merging.");
    d.insights = [
      ...d.insights.filter((i) => ![from.id, into.id].includes(i.id)),
      {
        ...from,
        lifecycle: "Superseded",
        at,
        actor: actor.id,
        version: from.version + 1,
        history: [
          ...from.history,
          { at: from.at, actor: from.actor, snapshot: insightInputSchema.strip().parse(from) },
        ],
      },
      revised,
    ];
    target = into.id;
    detail = `Merged ${from.id} into ${into.id}; retained original claim and sources. ${command.reason}`;
  } else if (command.type === "incident") {
    execution(command.recordId);
    target = command.recordId;
    d.incidents.push({
      id: requestId,
      recordId: command.recordId,
      title: command.title,
      owner: command.owner,
      openedAt: at,
      state: "Open",
      acknowledgedAt: "",
      resolvedAt: "",
      resolution: "",
    });
    detail = `Incident opened: ${command.title}`;
  } else if (command.type === "acknowledge" || command.type === "resolve_incident") {
    const incident = d.incidents.find((i) => i.id === command.id);
    requireRule(incident && incident.state !== "Resolved", "The open incident is unavailable.");
    target = incident.recordId;
    if (command.type === "acknowledge") {
      incident.state = "Acknowledged";
      incident.acknowledgedAt = at;
      incident.owner = command.owner;
      detail = "Alert acknowledged; resolution is still required.";
    } else {
      incident.state = "Resolved";
      incident.resolvedAt = at;
      incident.resolution = command.evidence;
      detail = `Incident resolved with recorded evidence: ${command.evidence}`;
    }
  } else if (command.type === "health") {
    execution(command.recordId);
    requireRule(
      Date.parse(command.checkedAt) <= Date.parse(at) &&
        Date.parse(command.expiresAt) > Date.parse(command.checkedAt),
      "Use an actual check time and a later expiry.",
    );
    d.healthChecks.push({ ...command, id: requestId, at, checkedBy: actor.id });
    // Keep persisted envelopes strict; command metadata is not part of a health observation.
    const saved = d.healthChecks.at(-1)! as (typeof d.healthChecks)[number] & { type?: string };
    delete saved.type;
    target = command.recordId;
    detail = `Operator reported tracking check ${command.status}: ${command.evidence}`;
    if (
      command.status === "Failed" &&
      !d.incidents.some((i) => i.recordId === command.recordId && i.state !== "Resolved")
    )
      d.incidents.push({
        id: `${requestId}:incident`,
        recordId: command.recordId,
        title: "Tracking check failed",
        owner: currentVersion(execution(command.recordId)).plan.owner,
        openedAt: at,
        state: "Open",
        acknowledgedAt: "",
        resolvedAt: "",
        resolution: "",
      });
  } else if (command.type === "propose" || command.type === "modify") {
    for (const id of command.input.sourceIds)
      requireRule(
        refs.some((r) => r.id === id && ["result", "learning"].includes(r.kind)),
        "Select a result or learning from this workspace.",
      );
    const old =
      command.type === "modify" ? d.proposals.find((p) => p.id === command.id) : undefined;
    requireRule(
      command.type !== "modify" || (old && old.application !== "Applied"),
      "Applied proposals cannot be modified.",
    );
    const snapshot = targetSnapshot(command.input, cycle, state, refs);
    target = old?.id ?? requestId;
    const p: Consequence = {
      ...command.input,
      id: target,
      cycleId,
      version: (old?.version ?? 0) + 1,
      at,
      actor: actor.id,
      decision: "Needs review",
      application: "Not applied",
      before: snapshot.before.slice(0, 4000),
      targetVersion: snapshot.version,
      sourceVersions: Object.fromEntries(
        command.input.sourceIds.map((id) => [id, refs.find((r) => r.id === id)!.version]),
      ),
      reviewRequired: false,
      decisionReason: "",
      reconsider: "",
      appliedAt: "",
      appliedTarget: "",
      applicationNote: "",
    };
    d.proposals = [...d.proposals.filter((p) => p.id !== target), p];
    detail = `Proposed ${p.kind}: ${p.title}. ${snapshot.fields}`;
    evidenceIds = p.sourceIds;
  } else {
    reviewer();
    const p = d.proposals.find((p) => p.id === command.id && p.cycleId === cycleId);
    requireRule(p, "The proposal is unavailable in this cycle.");
    target = p.id;
    evidenceIds = p.sourceIds;
    if (command.type === "decide") {
      requireRule(p.application !== "Applied", "Applied decisions retain their approval history.");
      requireRule(
        command.decision !== "Deferred" || command.reconsider.trim(),
        "Deferral needs a reconsideration date or condition.",
      );
      requireRule(
        command.decision !== "Approved" ||
          (!sourceChanged(p, refs) &&
            targetSnapshot(p, cycle, state, refs).version === p.targetVersion),
        "The evidence or target changed. Modify and review the proposal again.",
      );
      p.decision = command.decision;
      p.decisionReason = command.reason;
      p.reconsider = command.reconsider;
      p.reviewRequired = false;
      detail = `${p.decision}: ${command.reason}`;
    } else {
      if (p.application === "Applied") return previous;
      requireRule(p.decision === "Approved", "Approve this exact proposal before applying it.");
      if (
        p.reviewRequired ||
        sourceChanged(p, refs) ||
        targetSnapshot(p, cycle, state, refs).version !== p.targetVersion
      ) {
        p.application = "Conflict";
        p.reviewRequired = true;
        p.applicationNote =
          "The target or evidence changed. Modify and review this proposal again.";
        detail = p.applicationNote;
      } else {
        const newId = `consequence:${p.id}`;
        if (p.kind === "Knowledge revision") {
          const insights = allInsights(records, d).filter((i) => p.sourceIds.includes(i.id));
          requireRule(
            insights.length > 0 &&
              insights.every((i) => i.lifecycle === "Reviewed" && i.assessment === "Supported"),
            "Knowledge promotion needs a reviewed, supported, scoped learning.",
          );
          const old = d.knowledge.find((k) => `delivery:${k.id}` === p.targetId);
          const id = old?.id ?? newId;
          const next = {
            id,
            claim: p.proposed,
            scope: insights
              .map((i) => i.scope)
              .join("; ")
              .slice(0, 4000),
            sourceIds: [
              ...new Set([
                ...p.sourceIds,
                ...insights.flatMap((i) => [...i.supportingIds, ...i.opposingIds]),
              ]),
            ],
            proposalId: p.id,
            rationale: p.decisionReason,
            limitations: insights
              .map((i) => i.limitations)
              .join("; ")
              .slice(0, 4000),
            reviewedAt: at,
            reviewedBy: actor.id,
            version: (old?.version ?? 0) + 1,
          };
          d.knowledge = [...d.knowledge.filter((k) => k.id !== id), next];
          p.appliedTarget = `delivery:${id}`;
        } else if (p.kind === "Assumption assessment") {
          d.contextAssessments.push({
            id: newId,
            targetId: p.targetId,
            proposalId: p.id,
            assessment: p.proposed,
            at,
            actor: actor.id,
            evidenceIds: p.sourceIds,
          });
          p.appliedTarget = p.targetId;
        } else if (p.kind === "Bottleneck reassessment") {
          const stage = cycle.stages.find((s) => s.id === p.targetId)!;
          stage.assessment = "Provisional";
          stage.checks = p.proposed;
          p.appliedTarget = `stage:${stage.id}`;
          cycle.priorities
            .filter((pr) => pr.stageId === stage.id && pr.state === "Approved")
            .forEach((pr) => {
              pr.reviewRequired = true;
            });
        } else if (p.kind === "Close initiative") {
          const priority = cycle.priorities.find((pr) => pr.id === p.targetId)!;
          const r = execution(priority.commitment!.executionId);
          requireRule(
            ["completed", "inconclusive", "ready_for_result_review"].includes(r.state) &&
              outcomeRows([r], d).some((o) => o.reviewState === "Reviewed"),
            "Verify completion and review the linked outcome before closing the initiative.",
          );
          priority.commitment!.implementation = "Completed";
          priority.commitment!.outcomeReview = "Reviewed";
          priority.commitment!.outcome = p.proposed;
          p.appliedTarget = priority.id;
        } else if (p.kind === "Research question") {
          const input = {
            ...blankResearch("question"),
            title: p.title,
            summary: p.proposed,
            why: p.reason,
            origin: "Result" as const,
            evidenceIds: p.sourceIds,
            unknowns: [p.uncertainty],
          };
          cycle.research ??= [];
          cycle.research.push(newResearch(input, newId, actor.id, at));
          p.appliedTarget = `research:${newId}`;
        } else if (p.kind === "Priority candidate") {
          cycle.priorities.push(
            newPriority(
              {
                title: p.title,
                outcome: p.proposed,
                why: p.reason,
                measurement: "Define during prioritisation",
                stageId: "",
                evidenceIds: p.sourceIds,
                evidenceAssessment: p.uncertainty,
                impact: "Not estimated",
                effort: "Not estimated",
                cost: "Not authorised",
                timeToLearn: "Not estimated",
                tradeoffs: p.uncertainty,
                alternatives: "Keep the current plan",
                dependencies: [],
                prerequisites: "Prioritisation and separate execution approval",
              },
              newId,
              cycle.strategyVersion,
              `decision:${p.id}`,
            ),
          );
          p.appliedTarget = newId;
        } else {
          const choice = cycle.choices.find((c) => c.id === p.targetId)!;
          requireRule(
            sections.includes(choice.id) && !cycle.drafts.some((d) => d.id === choice.id),
            "A Direction revision already exists; review it before adding another.",
          );
          cycle.drafts.push({
            ...choice,
            values: { ...choice.values, Explanation: p.proposed },
            rationale: p.reason,
            evidenceIds: p.sourceIds,
            draftId: newId,
            basedOn: choice.version,
            approvedAt: null,
            approvedBy: null,
          });
          p.appliedTarget = choice.id;
        }
        p.application = "Applied";
        p.appliedAt = at;
        p.applicationNote =
          "Applied the recorded fields. External execution and spending are unchanged.";
        detail = `Applied ${p.kind} to ${p.appliedTarget}. ${p.proposed}`;
      }
    }
  }
  const updatedRefs = deliveryReferences(state, records, baseRefs, actor.mode === "demo");
  d.proposals.forEach((p) => {
    if (sourceChanged(p, updatedRefs)) p.reviewRequired = true;
  });
  cycle.events.push({
    id: requestId,
    at,
    actor: actor.id,
    action: `delivery_${command.type}`,
    target,
    detail: detail.slice(0, 4000),
    strategyVersion: cycle.strategyVersion,
    evidenceIds,
  });
  state.revision++;
  return strategySchema.parse(state);
}

export function assetApproval(record: ExecutionRecord, version = currentVersion(record).number) {
  const review = [...record.reviews]
    .reverse()
    .find((r) => r.type === "creative" && r.version === version);
  return review?.decision === "approved" && review.conditions.trim()
    ? "Changes requested"
    : review?.decision === "approved"
      ? "Approved"
      : review?.decision === "pending"
        ? "Needs review"
        : review?.decision === "changes_requested"
          ? "Changes requested"
          : "Unreviewed";
}
export function placements(records: ExecutionRecord[], assetRecordId: string) {
  return records.flatMap((r) => {
    const delivered = r.attempts.at(-1);
    const version = delivered
      ? r.versions.find((v) => v.number === delivered.version)
      : currentVersion(r);
    return (version?.plan.marketing?.bindings ?? [])
      .filter((b) => b.recordId === assetRecordId)
      .map((b) => ({ record: r, binding: b, observed: observedState(r) }));
  });
}
