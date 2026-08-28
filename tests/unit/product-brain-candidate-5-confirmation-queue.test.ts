import { describe, expect, it } from "vitest";

import {
  buildProductConfirmationExperience,
  type ProductConfirmationRecord,
} from "@/lib/product-brain/confirmation-queue";

const candidate = (
  id: string,
  overrides: Partial<ProductConfirmationRecord> = {},
): ProductConfirmationRecord => ({
  id,
  kind: "EXTRACTION_CANDIDATE",
  title: id,
  value: id,
  reviewStatus: "PENDING_REVIEW",
  ...overrides,
});

describe("Product Brain Candidate.5 fact confirmation queue", () => {
  it("keeps reviewed candidates separate until evidence-backed fact promotion is available", () => {
    const result = buildProductConfirmationExperience([
      candidate("pending"),
      candidate("reviewed-without-promotion", { reviewStatus: "APPROVED" }),
      candidate("ready-for-owner", {
        reviewStatus: "APPROVED",
        promotionEvidenceId: "00000000-0000-4000-8000-000000000101",
        promotionAllowed: true,
      }),
    ]);

    expect(result.reviewQueue.map(({ id }) => id)).toEqual(["pending"]);
    expect(result.factConfirmationQueue.map(({ id }) => id)).toEqual(["ready-for-owner"]);
    expect(result.whatIKnow).toEqual([]);
  });
});
