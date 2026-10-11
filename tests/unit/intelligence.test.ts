import { describe, expect, it } from "vitest";
import {
  connectedIntelligence,
  relatedIds,
  weakRecord,
  record,
  recordStatus,
  intelligencePages,
  intelligencePage,
  knowledgeView,
  supportingEvidence,
  evidenceClaims,
} from "@/lib/operator/intelligence";
import { decisionStageHref } from "@/lib/operator/decision-flow";
import { buildProductConfirmationExperience } from "@/lib/product-brain/confirmation-queue";
import type { KnowledgeHubModel } from "@/lib/operator/knowledge-hub";

function fixture(): KnowledgeHubModel {
  return {
    brief: {
      business: { id: "business-a", name: "Fixture business" },
      role: "owner",
      cabinetRecords: [
        { id: "fact", kind: "fact", title: "Offer", section: "offers", statement: "Saved offer" },
      ],
      evidence: [
        {
          id: "fact",
          title: "Offer",
          kind: "Confirmed fact",
          excerpt: "Saved offer",
          source: "Original website",
          sourceUrl: "https://example.com",
          recordedAt: "2026-09-20",
        },
      ],
      product: buildProductConfirmationExperience([
        {
          id: "fact",
          kind: "FACT",
          title: "Offer",
          value: "Saved offer",
          reviewStatus: "APPROVED",
        },
        {
          id: "assumption",
          kind: "HYPOTHESIS",
          title: "Price",
          value: "Customers may pay more",
          reviewStatus: "PENDING_REVIEW",
        },
        {
          id: "gap",
          kind: "UNKNOWN",
          title: "Costs",
          value: "What does delivery cost?",
          reviewStatus: "PENDING_REVIEW",
          blocking: true,
        },
      ]),
    },
    agents: [],
    runs: [],
    lessons: [],
    work: [],
    runMessage: "Fixture",
  } as unknown as KnowledgeHubModel;
}
describe("Intelligence evidence projection", () => {
  it("combines navigation while keeping legacy evidence URLs addressable", () => {
    expect(intelligencePages).toEqual(["sources", "assumptions", "knowledge", "graph", "gaps"]);
    expect(intelligencePage("evidence")).toBe("knowledge");
    expect(knowledgeView("evidence", null)).toBe("evidence");
    expect(knowledgeView("knowledge", "evidence")).toBe("evidence");
    expect(knowledgeView("knowledge", null)).toBe("claims");
    expect(decisionStageHref("evidence")).toBe(
      "/preview/intelligence?section=knowledge&view=evidence",
    );
    expect(decisionStageHref("evidence", "business-a")).toBe(
      "/app/businesses/business-a/memory?section=knowledge&view=evidence",
    );
  });
  it("links original observations to claims without inferring relationships from a shared source", () => {
    const model = connectedIntelligence(fixture());
    const observation = model.records.find((item) => item.id === "evidence:fact")!;
    const unrelated = record({
      id: "unrelated",
      kind: "evidence",
      title: "Unlinked observation",
      sourceIds: observation.sourceIds,
      limitations: ["Small sample"],
    });
    model.records.push(unrelated);
    expect(supportingEvidence("fact", model)).toEqual([observation]);
    expect(evidenceClaims(observation.id, model).map((item) => item.id)).toEqual(["fact"]);
    expect(evidenceClaims(unrelated.id, model)).toEqual([]);
    model.edges.push({ from: unrelated.id, to: "assumption", label: "contradicts" });
    expect(supportingEvidence("assumption", model)).toEqual([unrelated]);
    expect(model.edges.at(-1)?.label).toBe("contradicts");
    const claim = model.records.find((item) => item.id === "assumption")!;
    claim.kind = "knowledge";
    claim.status = "Validated";
    expect(supportingEvidence(claim.id, model)).toEqual([unrelated]);
    expect(unrelated.limitations).toEqual(["Small sample"]);
    expect(unrelated.kind).toBe("evidence");
  });
  it("preserves saved kinds without inventing confidence, dates or connector state", () => {
    const model = connectedIntelligence(fixture());
    expect(model.sample).toBe(false);
    expect(model.records.find((item) => item.id === "fact")).toMatchObject({
      kind: "knowledge",
      confidence: "Not assessed",
      sourceIds: ["https://example.com"],
      category: "Product",
    });
    expect(model.records.find((item) => item.id === "assumption")).toMatchObject({
      kind: "assumption",
      confidence: "Not assessed",
      sourceIds: [],
      updated: null,
    });
    expect(model.records.find((item) => item.id === "gap")).toMatchObject({
      kind: "gap",
      priority: "Critical blockers",
      blockedIds: [],
      known: [],
      assumed: [],
    });
    expect(model.sources[0]).toMatchObject({ status: "Recorded", kind: "Web" });
    expect(model.records.find((item) => item.id === "evidence:fact")).toMatchObject({
      kind: "evidence",
      description: "Saved offer",
      status: "Confirmed fact",
      confidence: "Not assessed",
      sourceIds: ["https://example.com"],
    });
    expect(model.edges).toEqual([
      { from: "evidence:fact", to: "fact", label: "recorded context for" },
    ]);
  });
  it("only draws exact cited relationships and keeps uncited context out", () => {
    const input = fixture();
    input.runs = [
      {
        id: "run",
        question: "What next?",
        status: "ready_for_review",
        createdAt: "2026-09-25",
        evidence: [
          {
            id: "fact",
            cited: true,
            content: "Saved offer",
            kind: "fact",
            source: "website",
            limitations: [],
          },
          {
            id: "assumption",
            cited: false,
            content: "Price",
            kind: "hypothesis",
            source: "notes",
            limitations: [],
          },
          {
            id: "unavailable",
            cited: true,
            content: "Missing",
            kind: "fact",
            source: "other",
            limitations: [],
          },
        ],
      },
    ];
    expect(connectedIntelligence(input).edges).toEqual([
      { from: "evidence:fact", to: "fact", label: "recorded context for" },
      { from: "fact", to: "run:run", label: "cited by" },
    ]);
  });
  it("does not manufacture success when saved reads failed", () => {
    const input = fixture();
    input.brief = { ...input.brief, product: null, unavailableReason: "Source read failed." };
    const model = connectedIntelligence(input);
    expect(model.unavailable).toBe("Source read failed.");
    expect(model.records).toEqual([]);
  });
  it("returns outcomes as evidence without promoting them to knowledge", () => {
    const input = fixture();
    input.outcomes = [
      {
        id: "outcome",
        recordId: "work",
        title: "Pricing test",
        version: 2,
        source: "operator_reported",
        recordedAt: "2026-09-26",
        primaryOutcome: "Two signups",
        evidence: "Manual tally",
        period: "One week",
        sample: "Ten visitors",
        dataQuality: "limited",
        attributionLimitations: "No control group",
      },
    ];
    const model = connectedIntelligence(input);
    expect(model.records.find((item) => item.id === "result:outcome")).toMatchObject({
      kind: "result",
      status: "Operator reported",
      confidence: "Not assessed",
      notes: "Manual tally",
      validation: ["No control group"],
      limitations: ["No control group"],
      sourceIds: [],
    });
    expect(
      model.records.filter((item) => item.kind === "knowledge").map((item) => item.id),
    ).toEqual(["fact"]);
    expect(model.edges.some((edge) => edge.from === "work:work")).toBe(false);
    input.outcomes[0].source = "synthetic";
    expect(
      connectedIntelligence(input).records.find((item) => item.id === "result:outcome")?.status,
    ).toBe("Synthetic result");
  });
  it("reports an unavailable results read separately from an empty results list", () => {
    const input = fixture();
    input.outcomes = null;
    expect(connectedIntelligence(input).unavailable).toContain("Saved results could not be loaded");
    input.outcomes = [];
    expect(connectedIntelligence(input).unavailable).toBeUndefined();
  });
  it("distinguishes missing evidence and contradictions from unassessed confidence", () => {
    expect(weakRecord(record({ id: "a", kind: "assumption", title: "Untested" }))).toBe(true);
    expect(weakRecord(record({ id: "b", kind: "knowledge", title: "Fact" }))).toBe(false);
    expect(
      weakRecord(record({ id: "c", kind: "knowledge", title: "Conflict", conflict: true })),
    ).toBe(true);
    expect([
      ...relatedIds("b", [
        { from: "a", to: "b", label: "supports" },
        { from: "b", to: "c", label: "informs" },
        { from: "x", to: "y", label: "other" },
      ]),
    ]).toEqual(["b", "a", "c"]);
  });
  it("uses low confidence only to flag assumptions, while retaining recorded conflicts", () => {
    for (const kind of ["evidence", "result", "knowledge", "decision"] as const) {
      const item = record({ id: kind, kind, title: "Recorded item", confidence: "Low" });
      expect(weakRecord(item)).toBe(false);
      expect(recordStatus(item)).toBe("Recorded");
      expect(weakRecord({ ...item, conflict: true })).toBe(true);
      expect(recordStatus({ ...item, conflict: true })).toBe("Conflicting records");
    }
    expect(
      weakRecord(
        record({
          id: "assumption",
          kind: "assumption",
          title: "Uncertain interpretation",
          confidence: "Low",
          sourceIds: ["interviews"],
        }),
      ),
    ).toBe(true);
    expect(
      recordStatus(
        record({
          id: "old",
          kind: "evidence",
          title: "Older observation",
          status: "Outdated",
        }),
      ),
    ).toBe("Outdated");
  });
});
