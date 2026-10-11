import { describe, expect, it } from "vitest";
import { buildBriefRecords, filterBriefRecords, inBriefView } from "@/lib/operator/brief-explorer";
import {
  buildProductConfirmationExperience,
  type ProductConfirmationRecord,
} from "@/lib/product-brain/confirmation-queue";
import type { BusinessBriefView } from "@/lib/operator/business-service";

const record = (
  id: string,
  props: Partial<ProductConfirmationRecord> = {},
): ProductConfirmationRecord => ({
  id,
  title: `Record ${id}`,
  kind: "HYPOTHESIS",
  value: "Evidence",
  reviewStatus: "PENDING_REVIEW",
  ...props,
});
function model(records: ProductConfirmationRecord[]): BusinessBriefView {
  return {
    business: {
      id: "business-a",
      name: "Business A",
      description: null,
      industry: null,
      website_url: null,
      archived_at: null,
    },
    role: "owner",
    product: buildProductConfirmationExperience(records),
    evidence: [],
    cabinetRecords: [],
  };
}
describe("Business brief explorer", () => {
  it("deduplicates stable IDs across views while retaining conflicts", () => {
    const data = model([record("a", { conflict: true }), record("a")]);
    const records = buildBriefRecords(data);
    expect(records).toHaveLength(1);
    expect(inBriefView(records[0], "conflicts")).toBe(true);
    expect(inBriefView(records[0], "assumptions")).toBe(true);
  });
  it("searches beyond the seven-record review shortlist", () => {
    const data = model(
      Array.from({ length: 15 }, (_, index) =>
        record(String(index), { kind: "EXTRACTION_CANDIDATE", title: `Candidate ${index}` }),
      ),
    );
    expect(data.product?.reviewQueue).toHaveLength(7);
    const records = buildBriefRecords(data);
    expect(records).toHaveLength(15);
    expect(filterBriefRecords(records, "all", "Candidate 9", "all", "az")[0].id).toBe("9");
  });
  it("does not equate a reviewed candidate or assumption with a fact", () => {
    const records = buildBriefRecords(
      model([
        record("a", { reviewStatus: "APPROVED" }),
        record("b", {
          kind: "EXTRACTION_CANDIDATE",
          reviewStatus: "APPROVED",
          promotionEvidenceId: "evidence",
          promotionAllowed: true,
        }),
      ]),
    );
    expect(records.filter((record) => inBriefView(record, "confirmed"))).toHaveLength(0);
    expect(
      records.filter((record) => inBriefView(record, "ready")).map((record) => record.id),
    ).toEqual(["b"]);
  });
  it("keeps blocked reviewed candidates visible without offering promotion", () => {
    const records = buildBriefRecords(
      model([
        record("a", {
          kind: "EXTRACTION_CANDIDATE",
          reviewStatus: "APPROVED",
          promotionAllowed: false,
          promotionReason: "SOURCE_VERSION_SUPERSEDED",
          promotionEvidenceId: "evidence",
        }),
      ]),
    );
    expect(records).toHaveLength(1);
    expect(records[0].ready).toBe(false);
    expect(records[0].needsReview).toBe(false);
  });
  it("does not reoffer an already-promoted candidate", () => {
    const data = model([
      record("a", {
        kind: "EXTRACTION_CANDIDATE",
        reviewStatus: "APPROVED",
        promotionAllowed: true,
        promotionEvidenceId: "evidence",
      }),
    ]);
    const promoted = { ...data, product: { ...data.product!, factConfirmationQueue: [] } };
    expect(buildBriefRecords(promoted)[0].ready).toBe(false);
  });
  it("includes instructions without treating them as confirmed facts", () => {
    const data = {
      ...model([]),
      cabinetRecords: [
        {
          id: "directive",
          title: "Budget boundary",
          kind: "directive" as const,
          section: "goals" as const,
          statement: "No spending",
        },
      ],
    };
    expect(buildBriefRecords(data)[0].state).toBe("Instruction");
    expect(inBriefView(buildBriefRecords(data)[0], "confirmed")).toBe(false);
  });
  it("combines saved view, conflict filter, nested-value search, and stable sorting", () => {
    const records = buildBriefRecords(
      model([
        record("a", { title: "Zebra", conflict: true, value: { regions: ["Romania"] } }),
        record("b", { title: "Apple", conflict: true, value: "Romania" }),
        record("c", { title: "Alpha", value: "Romania" }),
      ]),
    );
    expect(
      filterBriefRecords(records, "assumptions", "Romania", "conflicts", "az").map(
        (record) => record.id,
      ),
    ).toEqual(["b", "a"]);
    expect(filterBriefRecords(records, "all", "", "all", "za").map((record) => record.id)).toEqual([
      "a",
      "b",
      "c",
    ]);
  });
  it("does not carry records across businesses or fabricate unavailable data", () => {
    expect(buildBriefRecords({ ...model([record("a")]), product: null })).toEqual([]);
    expect(buildBriefRecords(model([record("b")])).map((record) => record.id)).toEqual(["b"]);
  });
});
