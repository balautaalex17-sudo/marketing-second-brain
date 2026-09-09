import { currentVersion, label, type ExecutionRecord } from "./contracts";
import type { BrainGraph, BrainNode } from "@/lib/operator/brain-graph";
import { interviewId, pricingId } from "./demo";

export function executionActivity(records: readonly ExecutionRecord[]) {
  return records
    .flatMap((record) =>
      record.events.map((event) => ({
        ...event,
        title: currentVersion(record).plan.title,
        mode: record.mode,
      })),
    )
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}
export function nextExecutionDecision(records: readonly ExecutionRecord[]) {
  const price = records.find((record) => record.id === pricingId);
  const candidate = price?.learnings.at(-1);
  if (candidate && ["candidate", "reviewed_local_candidate"].includes(candidate.promotionState))
    return {
      recordId: interviewId,
      title: "Study customer comprehension next",
      reason:
        "The reviewed consistency result does not tell us how customers understand the offer.",
      learningId: candidate.id,
      sourceRecordId: price!.id,
    };
  return {
    recordId: pricingId,
    title: "Check five price surfaces",
    reason: "Resolve which surfaces match the confirmed offer before studying customer response.",
    learningId: null,
    sourceRecordId: null,
  };
}
export function addExecutionToBrain(
  graph: BrainGraph,
  records: readonly ExecutionRecord[],
  base = "/demo/fieldwork",
): BrainGraph {
  const nodes = graph.nodes.filter(
    (n) => !n.id.startsWith("study:") && !n.id.startsWith("study-draft:"),
  );
  const retained = new Set(nodes.map((n) => n.id));
  const edges = graph.edges.filter((e) => retained.has(e.source) && retained.has(e.target));
  const edgeIds = new Set(edges.map((edge) => edge.id));
  const add = (node: BrainNode) => {
    if (!retained.has(node.id)) {
      nodes.push(node);
      retained.add(node.id);
    }
  };
  const link = (source: string, target: string, text: string) => {
    const id = `${source}|${text}|${target}`;
    if (retained.has(source) && retained.has(target) && !edgeIds.has(id)) {
      edges.push({ id, source, target, label: text });
      edgeIds.add(id);
    }
  };
  for (const record of records) {
    const version = currentVersion(record);
    const plan = version.plan;
    const id = `execution:${record.id}`;
    add({
      id,
      title: plan.title,
      kind:
        record.workType === "campaign"
          ? "campaign"
          : record.workType === "experiment"
            ? "experiment"
            : "draft",
      group: "studies",
      scope: "business",
      status: label(record.state),
      description: `${label(record.workType)}. ${plan.objective}`,
      date: record.updatedAt,
      href: `${base}/execution?record=${record.id}`,
      details: [
        { label: "Version", value: String(version.number) },
        {
          label: "Scope",
          value: `${plan.scope.dataset} · ${plan.scope.period} · ${plan.scope.status}`,
        },
        { label: "Counterevidence", value: plan.counterevidence },
        { label: "Decision", value: plan.decisionId || "Operator-authored work" },
      ],
    });
    if (plan.decisionId) {
      const decisionId = `decision:${plan.decisionId}`;
      add({
        id: decisionId,
        title:
          plan.decisionId === "offer-clarity"
            ? "Offer clarity needs investigation"
            : plan.decisionId,
        kind: "issue",
        group: "studies",
        scope: "business",
        status: "Decision rationale",
        description: plan.rationale,
        href: `${base}/diagnosis`,
        details: [{ label: "Unknowns", value: plan.unknowns }],
      });
      link(decisionId, id, "informs");
    }
    for (const evidence of plan.evidence) {
      const sourceId = `source:${evidence.id}`;
      add({
        id: sourceId,
        title: evidence.title,
        kind: "source",
        group: "studies",
        scope: "business",
        status: plan.scope.status,
        description: evidence.detail,
        details: [{ label: "Source", value: evidence.source }],
        href: `${base}/execution?record=${record.id}&evidence=${encodeURIComponent(evidence.id)}`,
      });
      link(sourceId, id, "informs");
      if (plan.decisionId) link(sourceId, `decision:${plan.decisionId}`, "informs");
    }
    for (const result of record.results) {
      const resultId = `result:${result.id}`;
      add({
        id: resultId,
        title: `${label(result.conclusion)} · ${plan.title}`,
        kind: "review",
        group: "studies",
        scope: "business",
        status: "Execution result",
        description: result.interpretation,
        date: result.recordedAt,
        href: `${base}/execution?record=${record.id}&section=results`,
        details: [
          { label: "Outcome", value: result.primaryOutcome },
          { label: "Data quality", value: result.dataQuality },
          { label: "Attribution limits", value: result.attributionLimitations },
        ],
      });
      link(id, resultId, "produced observation");
    }
    for (const learning of record.learnings) {
      const learningId = `learning:${learning.id}`;
      add({
        id: learningId,
        title: learning.statement,
        kind: "learning",
        group: "studies",
        scope: "business",
        status: label(learning.promotionState),
        description: learning.applicabilityLimits,
        date: learning.date,
        href: `${base}/execution?record=${record.id}&section=results`,
        details: [
          {
            label: "Evidence state",
            value: "Business-specific observation candidate; no global authority",
          },
          { label: "Evidence", value: learning.evidence },
          { label: "Counterevidence", value: learning.counterevidence },
          {
            label: "Context",
            value: `${learning.businessId} · ${learning.audience} · ${learning.channel}`,
          },
          { label: "Conditions", value: learning.conditions },
          { label: "Replication", value: label(learning.replication) },
          { label: "Reviewer", value: learning.reviewer ?? "Pending" },
        ],
      });
      link(`result:${learning.resultId}`, learningId, "supports candidate");
      for (const evidenceId of learning.evidenceIds)
        link(`source:${evidenceId}`, learningId, "informs");
    }
  }
  for (const record of records) {
    const source = currentVersion(record).plan.sourceLearningId;
    if (source) link(`learning:${source}`, `execution:${record.id}`, "informs next work");
  }
  const next = nextExecutionDecision(records);
  if (next.learningId)
    link(
      `learning:${next.learningId}`,
      `execution:${next.recordId}`,
      "suggests next investigation",
    );
  return { nodes, edges };
}
