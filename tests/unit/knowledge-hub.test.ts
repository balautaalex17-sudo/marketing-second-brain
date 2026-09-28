import { describe, it, expect } from "vitest";
import {
  knowledgeRun,
  sourceCollections,
  profileRecords,
  recordCollection,
} from "@/lib/operator/knowledge-hub";
import { buildProductConfirmationExperience } from "@/lib/product-brain/confirmation-queue";
import type { BusinessBriefView } from "@/lib/operator/business-service";
import type { JudgmentRun } from "@/lib/ai-judgment/contracts";

const brief = {
  business: { id: "a" },
  cabinetRecords: [],
  evidence: [],
  product: buildProductConfirmationExperience([]),
} as unknown as BusinessBriefView;
describe("Connected knowledge views", () => {
  it("keeps unreviewed research out of the business profile without hiding it from knowledge", () => {
    const model = {
      ...brief,
      product: buildProductConfirmationExperience([
        {
          id: "fact",
          title: "An offer",
          kind: "FACT",
          value: "A real offer",
          reviewStatus: "APPROVED",
        },
        {
          id: "candidate",
          title: "A possible claim",
          kind: "EXTRACTION_CANDIDATE",
          value: "Unverified",
          reviewStatus: "PENDING_REVIEW",
        },
      ]),
    };
    expect(profileRecords(model).map((item) => item.id)).toEqual(["fact"]);
  });
  it("groups real source identities without turning missing sources into a fabricated resource", () => {
    const model = {
      ...brief,
      evidence: [
        {
          id: "one",
          title: "One",
          kind: "Confirmed fact",
          excerpt: "One",
          source: "Site",
          sourceUrl: "https://example.com",
        },
        {
          id: "two",
          title: "Two",
          kind: "Confirmed fact",
          excerpt: "Two",
          source: "Site",
          sourceUrl: "https://example.com",
        },
        {
          id: "three",
          title: "Three",
          kind: "Assumption",
          excerpt: "Three",
          source: "Governed business evidence",
        },
      ],
    } as BusinessBriefView;
    expect(sourceCollections(model)).toEqual([
      {
        id: "https://example.com",
        title: "Site",
        url: "https://example.com",
        records: ["one", "two"],
      },
    ]);
  });
  it("uses saved categories instead of guessing topics from text", () => {
    const model = {
      ...brief,
      cabinetRecords: [
        { id: "pricing", title: "Offer", section: "economics", statement: "A price", kind: "fact" },
      ],
    } as BusinessBriefView;
    expect(recordCollection({ id: "pricing", kind: "FACT" } as never, model)).toBe("economics");
    expect(recordCollection({ id: "other", kind: "FACT" } as never, model)).toBe("summary");
  });
  it("distinguishes cited evidence from context, deduplicates and excludes cross-business evidence", () => {
    const ev = (id: string, businessId = "a", tenantId = "t") => ({
      id,
      businessId,
      tenantId,
      content: id,
      kind: "business_fact",
      locator: "source",
      limitations: [],
    });
    const run = {
      id: "run",
      businessId: "a",
      tenantId: "t",
      question: "What next?",
      status: "completed",
      createdAt: "2026-09-19",
      context: {
        evidence: [
          ev("cited"),
          ev("context"),
          ev("cited"),
          ev("private", "other"),
          ev("wrong-tenant", "a", "other"),
        ],
      },
      proposal: { claims: [{ evidenceIds: ["cited"] }], candidates: [], businessBrief: [] },
    } as unknown as JudgmentRun;
    expect(knowledgeRun(run, "a")?.evidence.map((item) => [item.id, item.cited])).toEqual([
      ["cited", true],
      ["context", false],
    ]);
    expect(knowledgeRun(run, "other")).toBeNull();
  });
});
