import type { Cycle, Reference, Strategy, StrategyActor } from "@/lib/strategy/contracts";
import { newPriority } from "@/lib/strategy/model";
import { record, type IntelligenceModel } from "@/lib/operator/intelligence";
import { enrichDeliveryContext } from "@/lib/delivery/model";
import {
  newResearch,
  statuses,
  kindTab,
  type ResearchCommand,
  type ResearchRecord,
} from "./contracts";

export function findingsFor(records: ResearchRecord[], id: string) {
  return records.filter((r) => r.kind === "finding" && r.linkedIds.includes(id));
}
export function usableEvidence(ref: Reference) {
  return ![
    "assumption",
    "gap",
    "question",
    "signal",
    "segment",
    "competitor",
    "opportunity",
    "recorded finding",
    "contradicted finding",
  ].includes(ref.kind);
}
export function evidenceFor(records: ResearchRecord[], item: ResearchRecord, refs?: Reference[]) {
  const linked = new Set([item.id, ...item.linkedIds]);
  const findings = records.filter(
    (r) => r.kind === "finding" && (linked.has(r.id) || r.linkedIds.some((id) => linked.has(id))),
  );
  return {
    findings,
    sources: [...new Set([...item.evidenceIds, ...findings.flatMap((f) => f.evidenceIds)])].filter(
      (id) => !refs || refs.some((ref) => ref.id === id && usableEvidence(ref)),
    ),
    supporting: findings.filter((f) => f.stance === "Supporting").length,
    contradictory: findings.filter((f) => f.stance === "Contradictory").length,
    unknown: findings.filter((f) => f.stance === "Unknown").length + item.unknowns.length,
  };
}
export function researchHref(businessId: string | undefined, cycle: string, item: ResearchRecord) {
  const base = businessId ? `/app/businesses/${businessId}/research` : "/preview/research";
  return `${base}?${new URLSearchParams({ tab: kindTab[item.kind], cycle, selected: item.id })}`;
}
export function researchReferences(
  state: Strategy,
  base: Reference[],
  sample = false,
): Reference[] {
  const refs = base.filter((r) => !r.id.startsWith("research:"));
  for (const cycle of state.cycles) {
    for (const item of cycle.research ?? []) {
      // Include evidence snapshots so changing a source also invalidates downstream decisions.
      const evidence = evidenceFor(cycle.research ?? [], item);
      refs.push({
        id: `research:${item.id}`,
        title: item.title,
        kind: item.kind === "finding" ? `${item.status.toLowerCase()} finding` : item.kind,
        href: researchHref(sample ? undefined : state.businessId, cycle.id, item),
        detail: item.conclusion || item.summary || item.why,
        version: fingerprint(
          JSON.stringify([
            item,
            evidence.findings,
            evidence.sources.map((id) => base.find((r) => r.id === id)?.version ?? "unavailable"),
          ]),
        ),
      });
    }
  }
  return refs;
}
// Change detection only; permissions and record identity never depend on this fingerprint.
function fingerprint(value: string) {
  let first = 2166136261;
  let second = 5381;
  for (let i = 0; i < value.length; i++) {
    first = Math.imul(first ^ value.charCodeAt(i), 16777619);
    second = Math.imul(second, 33) ^ value.charCodeAt(i);
  }
  return `${(first >>> 0).toString(16)}-${(second >>> 0).toString(16)}-${value.length}`;
}
export function enrichResearchContext(
  context: IntelligenceModel,
  state: Strategy,
): IntelligenceModel {
  const model = structuredClone(context);
  for (const item of model.records) {
    if (item.kind === "gap" && item.gap?.investigations)
      item.gap = { ...item.gap, investigations: [] };
  }
  model.records = model.records.filter((r) => !r.id.startsWith("research:"));
  model.edges = model.edges.filter(
    (e) => !e.from.startsWith("research:") && !e.to.startsWith("research:"),
  );
  for (const cycle of state.cycles) {
    for (const item of cycle.research ?? []) {
      const id = `research:${item.id}`;
      if (item.kind === "question") {
        for (const ref of item.evidenceIds) {
          const gap = model.records.find((entry) => entry.id === ref && entry.kind === "gap");
          if (!gap) continue;
          gap.gap = {
            ...gap.gap,
            investigations: [
              ...(gap.gap?.investigations ?? []),
              {
                id,
                title: item.title,
                status: item.status,
                href: researchHref(model.sample ? undefined : state.businessId, cycle.id, item),
              },
            ],
          };
        }
      }
      if (item.kind === "finding") {
        model.records.push(
          record({
            id,
            kind: item.status === "Validated" ? "knowledge" : "evidence",
            title: item.title,
            description: item.summary,
            status: item.status,
            category: item.area,
            confidence: item.confidence,
            limitations: item.unknowns,
            updated: item.updatedAt,
            rationale: item.reviewReason || item.why,
            points: [item.source, item.observedAt && `Observed: ${item.observedAt}`].filter(
              Boolean,
            ),
            notes: item.unknowns.join("; "),
            sourceIds: item.evidenceIds
              .filter((ref) => ref.startsWith("source:"))
              .map((ref) => ref.slice(7)),
            history: cycle.events
              .filter((e) => e.target === id)
              .map((e) => `${e.at} · ${e.actor}: ${e.detail}`),
            href: researchHref(model.sample ? undefined : state.businessId, cycle.id, item),
          }),
        );
        for (const ref of item.evidenceIds)
          if (model.records.some((r) => r.id === ref))
            model.edges.push({ from: ref, to: id, label: "supports finding" });
      }
      if (item.kind === "question" && item.status === "Completed") {
        for (const ref of item.evidenceIds) {
          const target = model.records.find(
            (r) => r.id === ref && ["assumption", "gap"].includes(r.kind),
          );
          if (!target) continue;
          target.history.push(
            `${item.updatedAt} · Research conclusion (${item.verdict}): ${item.conclusion}`,
          );
          target.validation.push(`Research ${item.verdict.toLowerCase()}: ${item.conclusion}`);
          // Preserve the original claim; the research assessment is explicitly attributed.
          target.status = `Research: ${item.verdict.toLowerCase()}`;
          target.conflict = target.conflict || ["Mixed", "Contradicted"].includes(item.verdict);
          const findings = findingsFor(cycle.research ?? [], item.id);
          for (const finding of findings)
            model.edges.push({
              from: `research:${finding.id}`,
              to: target.id,
              label: finding.stance.toLowerCase(),
            });
        }
      }
    }
  }
  return enrichDeliveryContext(model, state);
}
export function applyResearch(
  cycle: Cycle,
  command: ResearchCommand,
  actor: StrategyActor,
  refs: Reference[],
  at: string,
  operation: string,
) {
  const records = (cycle.research ??= []);
  const reviewer = ["owner", "admin"].includes(actor.role);
  const item = "id" in command ? records.find((r) => r.id === command.id) : undefined;
  const requireItem = () => {
    if (!item) throw new Error("Research record is unavailable in this cycle.");
    return item;
  };
  const validateInput = (input: { evidenceIds: string[]; linkedIds: string[] }) => {
    if (input.evidenceIds.some((id) => !refs.some((ref) => ref.id === id)))
      throw new Error("Linked evidence is unavailable. Reload and review the source.");
    if (input.linkedIds.some((id) => !records.some((r) => r.id === id)))
      throw new Error("Linked research is outside this cycle.");
  };
  const target = item?.id ?? operation;
  let detail: string;
  let evidenceIds: string[] = [];
  if (command.action === "save" || command.action === "finding") {
    const affectedLinks = new Set([...(item?.linkedIds ?? []), ...command.input.linkedIds]);
    validateInput(command.input);
    if (
      (command.action === "finding" && command.input.kind !== "finding") ||
      (command.input.kind === "finding" && !command.input.linkedIds.length)
    )
      throw new Error(
        "A finding must link to an investigation, signal, segment, competitor or opportunity.",
      );
    if (command.input.kind === "finding" && (!command.input.source || !command.input.observedAt))
      throw new Error("A finding needs its source and observation date.");
    if (command.action === "save" && command.id) {
      const existing = requireItem();
      if (existing.kind !== command.input.kind) throw new Error("A record's type cannot change.");
      if (command.input.linkedIds.includes(existing.id))
        throw new Error("A record cannot link to itself.");
      Object.assign(existing, command.input, { updatedAt: at });
      if (existing.kind === "finding" && command.stance) existing.stance = command.stance;
      if (existing.status === "Validated")
        Object.assign(existing, {
          status: "Recorded",
          validatedAt: "",
          validatedBy: "",
          reviewReason: "",
        });
      if (existing.kind === "question" && existing.status === "Completed")
        Object.assign(existing, { status: "In progress", conclusion: "", verdict: "Unknown" });
      if (existing.kind === "opportunity" && existing.status === "Ready")
        existing.status = "Needs review";
    } else {
      const created = newResearch(command.input, operation, actor.id, at);
      if (command.stance) created.stance = command.stance;
      records.push(created);
    }
    detail = `${command.action === "save" && item ? "Updated" : "Recorded"} ${command.input.kind}: ${command.reason}`;
    evidenceIds = command.input.evidenceIds;
    // New or revised findings require a fresh review of affected research and approvals.
    for (const linked of affectedLinks) {
      const parent = records.find((r) => r.id === linked);
      if (parent?.kind === "opportunity" && parent.status === "Ready")
        parent.status = "Needs review";
      if (parent?.kind === "question" && parent.status === "Completed")
        Object.assign(parent, {
          status: "In progress",
          conclusion: "",
          verdict: "Unknown",
          updatedAt: at,
        });
    }
    if (command.input.kind === "finding") {
      for (const opportunity of records.filter(
        (r) => r.kind === "opportunity" && r.status === "Ready",
      )) {
        if (
          opportunity.linkedIds.includes(target) ||
          opportunity.linkedIds.some((id) => affectedLinks.has(id))
        )
          opportunity.status = "Needs review";
      }
    }
  } else if (command.action === "send") {
    const opportunity = requireItem();
    if (opportunity.kind !== "opportunity")
      throw new Error("Only an opportunity can be sent to priorities.");
    if (cycle.priorities.some((p) => p.sourceKey === `opportunity:${opportunity.id}`)) return null;
    if (opportunity.status !== "Ready")
      throw new Error("Review the opportunity and mark it Ready before sending.");
    if (
      !evidenceFor(records, opportunity).findings.some(
        (f) =>
          f.status === "Validated" &&
          f.evidenceIds.some((id) => refs.some((r) => r.id === id && usableEvidence(r))),
      )
    )
      throw new Error(
        "The opportunity needs a currently validated finding with available source evidence.",
      );
    if (command.stageId && !cycle.stages.some((s) => s.id === command.stageId))
      throw new Error("The linked bottleneck is unavailable.");
    const evidence = evidenceFor(records, opportunity, refs);
    validateInput(opportunity);
    const priority = newPriority(
      {
        title: opportunity.title,
        outcome: command.outcome,
        why: command.reason,
        measurement: "",
        stageId: command.stageId,
        evidenceIds: [
          ...new Set([
            `research:${opportunity.id}`,
            ...evidence.sources,
            ...evidence.findings.map((f) => `research:${f.id}`),
          ]),
        ],
        evidenceAssessment: `${evidence.supporting} supporting; ${evidence.contradictory} contradictory; ${evidence.unknown} unknown. Review before approval.`,
        impact: opportunity.potential,
        effort: "Not estimated",
        cost: "Not estimated",
        timeToLearn: "Not estimated",
        tradeoffs: opportunity.unknowns.join("; "),
        alternatives: "",
        dependencies: [],
        prerequisites: "",
      },
      operation,
      cycle.strategyVersion,
      `opportunity:${opportunity.id}`,
    );
    priority.state = "Ready to decide";
    cycle.priorities.push(priority);
    opportunity.status = "Sent to priorities";
    opportunity.updatedAt = at;
    detail = `Sent opportunity to priorities for review: ${command.reason}`;
    evidenceIds = priority.evidenceIds;
  } else if (command.action === "conclude") {
    const question = requireItem();
    if (question.kind !== "question") throw new Error("Only a research question can be concluded.");
    if (!reviewer) throw new Error("An owner or admin must review a research conclusion.");
    const evidence = evidenceFor(records, question);
    if (!evidence.findings.length) throw new Error("Record findings before concluding research.");
    if (command.verdict === "Supported" && (!evidence.supporting || evidence.contradictory))
      throw new Error(
        "Supporting evidence without unresolved contradiction is required. Use Mixed when evidence disagrees.",
      );
    if (command.verdict === "Contradicted" && !evidence.contradictory)
      throw new Error("Record contradictory evidence first.");
    if (command.verdict === "Mixed" && (!evidence.supporting || !evidence.contradictory))
      throw new Error("A mixed conclusion needs supporting and contradictory findings.");
    Object.assign(question, {
      status: "Completed",
      conclusion: command.conclusion,
      verdict: command.verdict,
      updatedAt: at,
    });
    detail = `Concluded research (${command.verdict}): ${command.conclusion}`;
    evidenceIds = evidence.sources;
  } else if (command.action === "validate") {
    const finding = requireItem();
    if (!reviewer) throw new Error("An owner or admin must validate knowledge.");
    if (
      finding.kind !== "finding" ||
      !finding.source ||
      !finding.observedAt ||
      !finding.evidenceIds.some((id) => refs.some((ref) => ref.id === id && usableEvidence(ref)))
    )
      throw new Error(
        "Knowledge needs a finding with dated, linked source evidence; an assumption alone is not evidence.",
      );
    validateInput(finding);
    Object.assign(finding, {
      status: "Validated",
      validatedAt: at,
      validatedBy: actor.id,
      reviewReason: command.reason,
      updatedAt: at,
    });
    detail = `Validated finding as knowledge: ${command.reason}`;
    evidenceIds = finding.evidenceIds;
  } else {
    const record = requireItem();
    if (
      !statuses[record.kind].includes(command.status) ||
      ["Completed", "Sent to priorities", "Validated"].includes(command.status)
    )
      throw new Error("Use the dedicated review action for this status.");
    if (
      record.kind === "opportunity" &&
      command.status === "Ready" &&
      !evidenceFor(records, record).findings.some((f) => f.status === "Validated")
    )
      throw new Error("Validate at least one linked finding before marking an opportunity Ready.");
    if (record.status === "Sent to priorities" || record.status === "Completed")
      throw new Error("This record has a recorded decision. Edit it to request a fresh review.");
    record.status = command.status;
    record.updatedAt = at;
    detail = `${command.status}: ${command.reason}`;
    evidenceIds = record.evidenceIds;
  }
  for (const priority of cycle.priorities)
    if (
      priority.state === "Approved" &&
      priority.evidenceIds.some(
        (id) =>
          id === `research:${target}` ||
          ("input" in command &&
            command.input.linkedIds.some((linked) => id === `research:${linked}`)),
      )
    )
      priority.reviewRequired = true;
  return { target: `research:${target}`, detail, evidenceIds };
}
