import { businessRecords, businessSections, type BusinessRecord } from "./business-catalog";
import type { RecordDraft } from "./business-drafts";
import { demoEvidence, demoOverview, demoActivityRows, demoImportRows } from "./demo-fixtures";
import { demoStudyCandidates } from "./demo-studies";
import { coveredChannels, monitorMetrics } from "./overview-catalog";
import { campaigns, marketingMetrics, funnelStages, channelSpending } from "./marketing-demo";

export type BrainKind =
  | "business"
  | "field"
  | "source"
  | "metric"
  | "experiment"
  | "learning"
  | "issue"
  | "channel"
  | "campaign"
  | "group"
  | "activity"
  | "import"
  | "review"
  | "draft";
export type BrainScope = "business" | "catalogue" | "marketing";
export type BrainNode = {
  id: string;
  title: string;
  kind: BrainKind;
  group: string;
  scope: BrainScope;
  status: string;
  description: string;
  details: { label: string; value: string }[];
  href?: string;
  date?: string;
  missing?: boolean;
  evidenceId?: string;
};
export type BrainEdge = {
  id: string;
  source: string;
  target: string;
  label: string;
  conflict?: boolean;
};
export type BrainGraph = { nodes: BrainNode[]; edges: BrainEdge[] };
export const brainKinds: { id: BrainKind; label: string; color: string }[] = [
  { id: "business", label: "Business records", color: "#477ca6" },
  { id: "field", label: "Details", color: "#799ab8" },
  { id: "source", label: "Sources", color: "#9271bf" },
  { id: "metric", label: "Measurements", color: "#3e8e99" },
  { id: "experiment", label: "Experiments", color: "#6b65bd" },
  { id: "learning", label: "Learnings", color: "#aa78a7" },
  { id: "issue", label: "Open questions", color: "#c5786c" },
  { id: "channel", label: "Channels", color: "#669396" },
  { id: "campaign", label: "Campaign samples", color: "#9382b6" },
  { id: "draft", label: "Local drafts", color: "#ab7ba9" },
  { id: "activity", label: "Activity", color: "#8b93b3" },
  { id: "import", label: "Import rows", color: "#839aa8" },
  { id: "review", label: "Reviews", color: "#b99083" },
  { id: "group", label: "Collections", color: "#6c88a3" },
];
export const brainGroupLabels: Record<string, string> = {
  summary: "Identity",
  offers: "Products & offers",
  customers: "Customers",
  market: "Market & positioning",
  economics: "Economics",
  goals: "Goals & boundaries",
  operations: "Operations",
  brand: "Brand & assets",
  journey: "Customer journey",
  evidence: "Source evidence",
  studies: "Experiments & learning",
  measurements: "Measurements",
  channels: "Channel catalogue",
  definitions: "Metric definitions",
  marketing: "Marketing samples",
  history: "Activity & review",
  imports: "Import demonstration",
};
const base = "/demo/fieldwork";
export function buildBrainGraph(
  local: { records: BusinessRecord[]; edits: Record<string, RecordDraft> },
  studyDrafts: { id: string; note: string; savedAt: string }[] = [],
): BrainGraph {
  const nodes: BrainNode[] = [];
  const edges: BrainEdge[] = [];
  const nodeIds = new Set<string>();
  const edgeIds = new Set<string>();
  const add = (node: BrainNode) => {
    if (!nodeIds.has(node.id)) {
      nodes.push(node);
      nodeIds.add(node.id);
    }
  };
  const link = (source: string, target: string, label: string, conflict = false) => {
    const id = `${source}|${label}|${target}`;
    if (!edgeIds.has(id)) {
      edges.push({ id, source, target, label, conflict });
      edgeIds.add(id);
    }
  };
  for (const s of businessSections)
    add({
      id: `section:${s.id}`,
      title: s.id === "summary" ? "Fieldwork" : s.label,
      kind: "group",
      group: s.id,
      scope: "business",
      status: "Business section",
      description: s.description,
      details: [],
      href: `${base}/brief?section=${s.id}`,
    });
  for (const r of [...businessRecords, ...local.records]) {
    const rid = `record:${r.id}`;
    const draft = local.edits[r.id];
    add({
      id: rid,
      title: r.title,
      kind: "business",
      group: r.section,
      scope: "business",
      status: r.local ? "Local record" : "Business record",
      description: r.description,
      href: `${base}/brief?section=${r.section}&record=${encodeURIComponent(r.id)}`,
      details: r.fields.map((f) => ({ label: f.label, value: f.value || "Not supplied" })),
    });
    link(`section:${r.section}`, rid, "contains");
    if (draft?.note) {
      const id = `draft-note:${r.id}`;
      add({
        id,
        title: `${r.title} · draft note`,
        kind: "draft",
        group: r.section,
        scope: "business",
        status: "Unconfirmed local note",
        description: draft.note,
        date: draft.updatedAt,
        details: [],
        href: `${base}/brief?section=${r.section}&record=${encodeURIComponent(r.id)}`,
      });
      link(id, rid, "comments on");
    }
    for (const f of r.fields) {
      const fid = `field:${r.id}:${f.id}`;
      add({
        id: fid,
        title: f.label,
        kind: "field",
        group: r.section,
        scope: "business",
        status: f.value ? "Recorded in sample" : "Not supplied",
        missing: !f.value,
        description: f.value || f.hint || `This detail is missing from ${r.title}.`,
        details: [
          { label: "Record", value: r.title },
          ...(f.hint ? [{ label: "Context", value: f.hint }] : []),
        ],
        href: `${base}/brief?section=${r.section}&record=${encodeURIComponent(r.id)}`,
        evidenceId: f.source,
      });
      link(rid, fid, "has detail");
      if (f.source) {
        link(`source:${f.source}`, fid, f.value ? "supports" : "documents gap");
        link(`source:${f.source}`, rid, "informs");
      }
      if (draft?.values[f.id] !== undefined && draft.values[f.id] !== (f.value ?? "")) {
        const did = `draft:${r.id}:${f.id}`;
        add({
          id: did,
          title: `${f.label} · draft`,
          kind: "draft",
          group: r.section,
          scope: "business",
          status: "Unconfirmed local draft",
          description: draft.values[f.id] || "Proposed removal",
          date: draft.updatedAt,
          details: [
            { label: "Recorded value", value: f.value || "Not supplied" },
            { label: "Draft note", value: draft.note || "No note" },
          ],
          href: `${base}/brief?section=${r.section}&record=${encodeURIComponent(r.id)}`,
        });
        link(did, fid, "proposes change to");
      }
    }
    for (const target of r.related) {
      const pair = [rid, `record:${target}`].sort();
      link(pair[0], pair[1], "related record");
    }
  }
  for (const e of demoEvidence)
    add({
      id: `source:${e.id}`,
      title: e.title,
      kind: e.kind === "Unknown" ? "issue" : "source",
      group: "evidence",
      scope: "business",
      status: e.kind === "Confirmed fact" ? "Confirmed in sample" : e.kind,
      description: e.excerpt,
      date: e.recordedAt,
      evidenceId: e.id,
      details: [
        { label: "Source", value: e.source },
        {
          label: "Evidence limit",
          value: e.limitation || "Synthetic scenario. No live business evidence.",
        },
      ],
    });
  link("source:pricing-website", "source:pricing-current", "conflicts with", true);
  for (const m of demoOverview().metrics) {
    const id = `measurement:${m.label}`;
    add({
      id,
      title: m.label,
      kind: "metric",
      group: "measurements",
      scope: "business",
      status: m.value ? "Recorded sample" : "Blocked",
      missing: !m.value,
      description: m.value || "Not measurable yet",
      details: [
        { label: "Reporting context", value: m.detail },
        {
          label: "Scope",
          value: "Fieldwork · August 2026 · EUR. Separate from the marketing chart samples.",
        },
      ],
      href: `${base}/brain?view=data`,
      evidenceId: m.evidenceId,
    });
    if (m.evidenceId) link(`source:${m.evidenceId}`, id, m.value ? "measures" : "blocks", !m.value);
  }
  for (const s of demoStudyCandidates) {
    const id = `study:${s.id}`;
    add({
      id,
      title: s.title,
      kind: "experiment",
      group: "studies",
      scope: "business",
      status: "Proposed · not running",
      description: s.hypothesis,
      href: `${base}/execution?record=00000000-0000-4000-8000-000000000001`,
      details: [
        { label: "Evidence", value: s.evidence },
        { label: "Counterevidence", value: s.counterevidence },
        { label: "Success measure", value: s.metric },
        { label: "Prerequisite", value: s.prerequisite },
        { label: "Limits", value: s.guardrails },
        { label: "Stop condition", value: s.stop },
        { label: "Cost", value: s.costRisk },
      ],
    });
    link("source:pricing-current", id, "informs");
    link("source:pricing-website", id, "motivates");
    if (s.id === "customer-interviews") link("source:august-orders", id, "informs");
    link(id, "record:desk-kit", "tests understanding of");
  }
  add({
    id: "learning:offer",
    title: "Offer confirmation updated",
    kind: "business",
    group: "studies",
    scope: "business",
    status: "Business knowledge update",
    date: "2026-08-31T12:00:00Z",
    description: "The newer brief confirms €80. What customers currently see remains unresolved.",
    details: [
      { label: "Earlier source", value: "Retained website excerpt · €72 · 20 August 2026" },
      { label: "New confirmation", value: "Founder brief · €80 · 31 August 2026" },
      {
        label: "What this establishes",
        value:
          "The confirmed offer in this sample. It does not establish a conversion effect or a validated experiment outcome.",
      },
    ],
    href: `${base}/brain?view=learnings`,
  });
  link("source:pricing-current", "learning:offer", "establishes");
  link("source:pricing-website", "learning:offer", "provides earlier context");
  for (const s of studyDrafts)
    if (demoStudyCandidates.some((c) => c.id === s.id)) {
      const id = `study-draft:${s.id}`;
      add({
        id,
        title: "Saved experiment draft",
        kind: "draft",
        group: "studies",
        scope: "business",
        status: "Local draft · no execution approval",
        description: s.note,
        date: s.savedAt,
        details: [],
        href: `${base}/execution?record=00000000-0000-4000-8000-000000000001`,
      });
      link(id, `study:${s.id}`, "draft of");
    }
  // Catalogue relationships describe coverage, never a live connection or a measurement.
  for (const c of coveredChannels) {
    add({
      id: `channel:${c.id}`,
      title: c.name,
      kind: "channel",
      group: "channels",
      scope: "catalogue",
      status: "Catalogue · not connected",
      description: c.description,
      details: [
        { label: "Category", value: c.group },
        { label: "Reference", value: c.source },
      ],
      href: `${base}/brain?view=data`,
    });
    for (const mid of c.metrics) link(`channel:${c.id}`, `definition:${mid}`, "covers metric");
    if (c.campaignId) link(`campaign:${c.campaignId}`, `channel:${c.id}`, "uses channel in sample");
  }
  for (const m of monitorMetrics)
    add({
      id: `definition:${m.id}`,
      title: m.label,
      kind: "metric",
      group: "definitions",
      scope: "catalogue",
      status: "Metric definition",
      description: m.definition,
      details: [
        { label: "Category", value: m.group },
        { label: "Required input", value: m.requirement },
        { label: "Reference value", value: m.value || "No reference value" },
        { label: "Reference scope", value: m.scope || "Definition only. No measured value." },
      ],
      href: `${base}/brain?view=data`,
    });
  for (const c of campaigns)
    add({
      id: `campaign:${c.id}`,
      title: c.name,
      kind: "campaign",
      group: "marketing",
      scope: "marketing",
      status: "Screenshot sample",
      description: c.insight,
      details: [
        { label: "Spend", value: `$${c.spend.toLocaleString("en-US")}` },
        { label: "Conversions", value: String(c.conversions) },
        { label: "CAC", value: `$${c.cac}` },
        { label: "ROAS", value: `${c.roas}x` },
        {
          label: "Evidence limit",
          value:
            "Copied marketing reference content. These values and explanatory claims are not verified Fieldwork results.",
        },
      ],
      href: base,
    });
  for (const m of marketingMetrics)
    add({
      id: `marketing:${m.label}`,
      title: m.label,
      kind: "metric",
      group: "marketing",
      scope: "marketing",
      status: "Headline sample",
      description: m.value,
      details: [
        { label: "Change", value: `${m.direction} ${m.change}` },
        {
          label: "Scope",
          value:
            "Screenshot reference. Separate reporting sample from campaigns, funnel and Fieldwork financial records.",
        },
      ],
      href: base,
    });
  for (const m of funnelStages)
    add({
      id: `funnel:${m.label}`,
      title: `${m.label} · funnel`,
      kind: "metric",
      group: "marketing",
      scope: "marketing",
      status: "Funnel sample",
      description: m.value,
      details: [
        {
          label: "Scope",
          value: "Screenshot reference funnel, not measured Fieldwork attribution.",
        },
      ],
      href: base,
    });
  for (let i = 1; i < funnelStages.length; i++)
    link(
      `funnel:${funnelStages[i - 1].label}`,
      `funnel:${funnelStages[i].label}`,
      "next displayed stage",
    );
  for (const c of channelSpending)
    add({
      id: `spend-shape:${c.channel}`,
      title: `${c.channel} · spend illustration`,
      kind: "metric",
      group: "marketing",
      scope: "marketing",
      status: "Visual approximation",
      description: "Relative bar illustration; no exact channel spend dataset supplied.",
      details: [
        {
          label: "Drawing width",
          value: `${c.width}% of the chart track, not a measured spend share`,
        },
        ...(c.highlight ? [{ label: "Reference label", value: c.highlight }] : []),
      ],
      href: base,
    });
  for (const r of demoImportRows) {
    add({
      id: `import:${r.id}`,
      title: r.id,
      kind: "import",
      group: "imports",
      scope: "business",
      status: `Import example · ${r.status}`,
      description:
        "One of three synthetic workflow rows. These rows are not the full August order dataset.",
      date: `${r.order}T00:00:00Z`,
      details: [
        { label: "Gross amount", value: `€${r.gross}` },
        { label: "Refund amount", value: `€${r.refund}` },
        { label: "Import review", value: r.status },
        {
          label: "Reporting limit",
          value: "Committing this browser example does not change the 120-order aggregate.",
        },
      ],
      href: `${base}/brain?view=data&collection=imports`,
    });
  }
  for (const [i, r] of demoActivityRows.entries()) {
    add({
      id: `activity:${i}`,
      title: r.title,
      kind: "activity",
      group: "history",
      scope: "business",
      status: `Scenario · ${r.status}`,
      description: r.detail,
      details: [
        { label: "Recorded time", value: r.at },
        { label: "Scope", value: "Synthetic activity example, not a live agent event." },
      ],
      href: base + r.href,
    });
    const sources = ["august-orders", "pricing-website", "pricing-website", null];
    if (sources[i]) link(`source:${sources[i]}`, `activity:${i}`, "referenced by event");
  }
  for (const r of demoOverview().reviewItems) {
    add({
      id: `review:${r.id}`,
      title: r.title,
      kind: "review",
      group: "history",
      scope: "business",
      status: r.status,
      description: r.detail,
      details: [],
      href: r.href,
    });
    if (r.id === "price") {
      link("source:pricing-website", `review:${r.id}`, "requires review");
      link("source:pricing-current", `review:${r.id}`, "requires review");
    }
    if (r.id === "costs") link("source:costs", `review:${r.id}`, "requires review");
    if (r.id === "experiment")
      for (const s of demoStudyCandidates) link(`study:${s.id}`, `review:${r.id}`, "awaits review");
  }
  // Collections are explicitly derived from membership, not inferred evidence.
  for (const [group, title] of Object.entries(brainGroupLabels)) {
    if (businessSections.some((s) => s.id === group)) continue;
    const members = nodes.filter((n) => n.group === group);
    if (!members.length) continue;
    const id = `collection:${group}`;
    add({
      id,
      title,
      kind: "group",
      group,
      scope: members[0].scope,
      status: "Record collection",
      description: `${members.length} records in this collection. Membership is not evidence of a causal relationship.`,
      details: [],
    });
    for (const n of members) link(id, n.id, "contains");
  }
  // No relationship is fabricated to make a disconnected record look connected.
  return { nodes, edges: edges.filter((e) => nodeIds.has(e.source) && nodeIds.has(e.target)) };
}

export function graphNeighbourhood(
  graph: BrainGraph,
  id: string,
  depth: number,
  direction: "all" | "evidence" | "impact" = "all",
) {
  const found = new Set([id]);
  let frontier = new Set([id]);
  for (let i = 0; i < depth; i++) {
    const next = new Set<string>();
    for (const e of graph.edges) {
      // Structural and undirected links are context, not evidence dependencies.
      if (
        direction !== "all" &&
        [
          "contains",
          "has detail",
          "related record",
          "conflicts with",
          "next displayed stage",
        ].includes(e.label)
      )
        continue;
      if (direction !== "evidence" && frontier.has(e.source)) next.add(e.target);
      if (direction !== "impact" && frontier.has(e.target)) next.add(e.source);
    }
    for (const v of next) found.add(v);
    frontier = next;
  }
  return found;
}
