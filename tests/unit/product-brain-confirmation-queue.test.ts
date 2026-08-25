import { describe, expect, it } from "vitest";

import {
  buildProductConfirmationExperience,
  type ProductConfirmationRecord,
} from "@/lib/product-brain/confirmation-queue";

const record = (
  id: string,
  kind: ProductConfirmationRecord["kind"],
  overrides: Partial<ProductConfirmationRecord> = {},
): ProductConfirmationRecord => ({
  id,
  kind,
  title: id,
  value: id,
  reviewStatus: "PENDING_REVIEW",
  consequence: 0.3,
  sourceWeakness: 0.3,
  uncertainty: 0.3,
  decisionRelevance: 0.3,
  ...overrides,
});

describe("Product Brain confirmation experience", () => {
  it("separates known, inferred, and unknown records without flattening their meaning", () => {
    const result = buildProductConfirmationExperience([
      record("fact", "FACT", { reviewStatus: "APPROVED" }),
      record("hypothesis", "HYPOTHESIS"),
      record("unknown", "UNKNOWN", { value: null }),
    ]);
    expect(result.whatIKnow.map(({ id }) => id)).toEqual(["fact"]);
    expect(result.whatIInferred.map(({ id }) => id)).toEqual(["hypothesis"]);
    expect(result.whatIStillNeed.map(({ id }) => id)).toEqual(["unknown"]);
  });

  it("caps the queue at seven and prioritizes blocking conflicts", () => {
    const rows = Array.from({ length: 10 }, (_, index) =>
      record(`candidate-${index}`, "EXTRACTION_CANDIDATE"),
    );
    rows.push(
      record("blocking-conflict", "UNKNOWN", {
        blocking: true,
        conflict: true,
        decisionRelevance: 1,
      }),
    );
    const result = buildProductConfirmationExperience(rows);
    expect(result.reviewQueue).toHaveLength(7);
    expect(result.reviewQueue[0]?.id).toBe("blocking-conflict");
    expect(result.reviewQueue[0]?.actions).toEqual([
      "CONFIRM",
      "CORRECT",
      "REJECT",
      "LEAVE_UNKNOWN",
    ]);
  });

  it("excludes rejected and archived records", () => {
    const result = buildProductConfirmationExperience([
      record("rejected", "UNKNOWN", { reviewStatus: "REJECTED" }),
      record("archived", "UNKNOWN", { archivedAt: "2026-08-25T00:00:00.000Z" }),
    ]);
    expect(result.whatIStillNeed).toEqual([]);
    expect(result.reviewQueue).toEqual([]);
  });
});
