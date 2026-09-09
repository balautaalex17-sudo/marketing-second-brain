import { describe, expect, it } from "vitest";
import { buildBrainGraph, graphNeighbourhood } from "../../lib/operator/brain-graph";
import { businessRecords } from "../../lib/operator/business-catalog";
import { demoEvidence, demoImportRows } from "../../lib/operator/demo-fixtures";
import { coveredChannels, monitorMetrics } from "../../lib/operator/overview-catalog";

const empty = { records: [], edits: {} };
describe("demo Brain graph", () => {
  it("covers every supplied field, source, channel, definition and import example without dangling edges", () => {
    const graph = buildBrainGraph(empty);
    const ids = new Set(graph.nodes.map((n) => n.id));
    expect(ids.size).toBe(graph.nodes.length);
    expect(new Set(graph.edges.map((e) => e.id)).size).toBe(graph.edges.length);
    for (const r of businessRecords)
      for (const f of r.fields) expect(ids.has(`field:${r.id}:${f.id}`)).toBe(true);
    for (const s of demoEvidence) expect(ids.has(`source:${s.id}`)).toBe(true);
    for (const c of coveredChannels) expect(ids.has(`channel:${c.id}`)).toBe(true);
    for (const m of monitorMetrics) expect(ids.has(`definition:${m.id}`)).toBe(true);
    for (const r of demoImportRows) expect(ids.has(`import:${r.id}`)).toBe(true);
    for (const e of graph.edges) {
      expect(ids.has(e.source)).toBe(true);
      expect(ids.has(e.target)).toBe(true);
    }
  });
  it("preserves recorded facts and missing fields alongside unconfirmed local edits", () => {
    const record = businessRecords.find((r) => r.fields.some((f) => f.value))!;
    const field = record.fields.find((f) => f.value)!;
    const graph = buildBrainGraph({
      records: [],
      edits: {
        [record.id]: {
          values: { [field.id]: "Changed locally" },
          note: "Needs review",
          updatedAt: "2026-09-06T12:00:00Z",
        },
      },
    });
    expect(graph.nodes.find((n) => n.id === `field:${record.id}:${field.id}`)?.description).toBe(
      field.value,
    );
    expect(graph.nodes.find((n) => n.id === `draft:${record.id}:${field.id}`)?.description).toBe(
      "Changed locally",
    );
    expect(graph.nodes.find((n) => n.id === `draft-note:${record.id}`)?.description).toBe(
      "Needs review",
    );
    const expectedMissing = businessRecords.flatMap((r) => r.fields).filter((f) => !f.value).length;
    expect(graph.nodes.filter((n) => n.kind === "field" && n.missing)).toHaveLength(
      expectedMissing,
    );
    expect(field.value).not.toBe("Changed locally");
  });
  it("does not turn folder membership, related records or price conflicts into causal dependencies", () => {
    const graph = buildBrainGraph(empty);
    const impact = graphNeighbourhood(graph, "source:costs", 4, "impact");
    expect(impact.has("measurement:Contribution profit")).toBe(true);
    expect(
      [...impact].some(
        (id) =>
          id.startsWith("marketing:") || id.startsWith("campaign:") || id.startsWith("definition:"),
      ),
    ).toBe(false);
    const sourceEvidence = graphNeighbourhood(graph, "source:pricing-current", 4, "evidence");
    expect(sourceEvidence.has("source:pricing-website")).toBe(false);
    expect(
      [...sourceEvidence].some((id) => id.startsWith("collection:") || id.startsWith("section:")),
    ).toBe(false);
    const context = graphNeighbourhood(graph, "source:pricing-current", 1);
    expect(context.has("source:pricing-website")).toBe(true);
    const revenue = graph.nodes.find((n) => n.id === "measurement:Revenue after refunds")!;
    expect(graphNeighbourhood(graph, revenue.id, 4, "evidence").has("source:august-orders")).toBe(
      true,
    );
  });
  it("does not manufacture order rows or validated outcomes from aggregate values", () => {
    const graph = buildBrainGraph(empty, [
      { id: "unknown-study", note: "Should not enter graph", savedAt: "2026-09-06T12:00:00Z" },
    ]);
    expect(graph.nodes.filter((n) => n.kind === "import")).toHaveLength(3);
    expect(graph.nodes.find((n) => n.id === "study-draft:unknown-study")).toBeUndefined();
    expect(
      graph.nodes
        .filter((n) => n.kind === "experiment")
        .every((n) => n.status === "Proposed · not running"),
    ).toBe(true);
    expect(
      graph.nodes
        .filter((n) => n.kind === "channel")
        .every((n) => n.status === "Catalogue · not connected"),
    ).toBe(true);
  });
});
