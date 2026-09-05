import { describe, expect, it } from "vitest";

import {
  createCreativeDraftReviewPacket,
  verifyCreativeDraftReviewPacket,
  type CreativeDraftReviewInput,
} from "@/lib/paid-ads-canary/v0";

const hash = (character: string) => character.repeat(64);

function fixture(): CreativeDraftReviewInput {
  const facts = [
    {
      fact_id: "claim-1",
      fact_hash: hash("a"),
      kind: "PRODUCT_CLAIM" as const,
      statement: "Build a documented marketing decision in one workspace.",
      approval_id: "10000000-0000-4000-8000-000000000001",
      approved_by: "10000000-0000-4000-8000-000000000002",
      approved_at: "2026-09-01T09:00:00.000Z",
      valid_until: null,
    },
    {
      fact_id: "price-1",
      fact_hash: hash("b"),
      kind: "PRICE" as const,
      statement: "The pilot price is 49 EUR.",
      approval_id: "10000000-0000-4000-8000-000000000003",
      approved_by: "10000000-0000-4000-8000-000000000002",
      approved_at: "2026-09-01T09:00:00.000Z",
      valid_until: "2026-10-01T09:00:00.000Z",
    },
    {
      fact_id: "segment-1",
      fact_hash: hash("c"),
      kind: "CUSTOMER_SEGMENT" as const,
      statement: "Small ecommerce teams operating in Romania.",
      approval_id: "10000000-0000-4000-8000-000000000004",
      approved_by: "10000000-0000-4000-8000-000000000002",
      approved_at: "2026-09-01T09:00:00.000Z",
      valid_until: null,
    },
  ];
  return {
    schema_version: "paid-ads-canary-creative-draft-input.v0.1",
    tenant_id: "20000000-0000-4000-8000-000000000001",
    business_id: "20000000-0000-4000-8000-000000000002",
    experiment_id: "20000000-0000-4000-8000-000000000003",
    product_context_hash: hash("d"),
    product_memory_snapshot_hash: hash("e"),
    professional_release_hash: hash("f"),
    professional_evidence_ids: ["evidence-1"],
    diagnosis_hash: hash("1"),
    planner_proposal_hash: hash("2"),
    experiment_hypothesis: "A concrete workflow message will earn qualified visits.",
    schedule: {
      starts_at: "2026-09-03T10:00:00.000Z",
      ends_at: "2026-09-05T10:00:00.000Z",
    },
    channel_constraints: {
      platform: "META",
      prohibited_phrases: ["guaranteed results"],
      allowed_customer_segment_fact_ids: ["segment-1"],
    },
    approved_product_facts: facts,
    candidates: ["a", "b"].map((suffix) => ({
      variant_id: `variant-${suffix}`,
      primary_text:
        "Build a documented marketing decision in one workspace. The pilot price is 49 EUR.",
      headline: "A documented marketing workspace",
      creative_brief: "A quiet product screen showing the decision trail.",
      asset_reference_ids: [`asset-${suffix}`],
      assertions: [
        {
          text: "Build a documented marketing decision in one workspace.",
          supporting_fact_ids: ["claim-1"],
        },
        { text: "The pilot price is 49 EUR.", supporting_fact_ids: ["price-1"] },
      ],
      customer_segment_fact_ids: ["segment-1"],
    })),
  };
}

describe("paid canary creative drafts", () => {
  it("creates only an immutable, human-review-required draft", () => {
    const packet = createCreativeDraftReviewPacket(fixture());

    expect(packet.review_status).toBe("DRAFT_READY_FOR_HUMAN_REVIEW");
    expect(packet.human_review_required).toBe(true);
    expect(packet.publication_authorized).toBe(false);
    expect(packet.provider_write_authorized).toBe(false);
    expect(packet.automatic_fact_promotion).toBe(false);
    expect(verifyCreativeDraftReviewPacket(packet)).toBe(true);
    expect(Object.isFrozen(packet)).toBe(true);
  });

  it("blocks an unsupported claim and a price that lacks approved support", () => {
    const input = fixture();
    input.candidates[0]!.primary_text = "Guaranteed in 7 days for 99 EUR.";
    input.candidates[0]!.assertions = [
      { text: "Guaranteed in 7 days for 99 EUR.", supporting_fact_ids: ["missing-fact"] },
    ];

    const packet = createCreativeDraftReviewPacket(input);

    expect(packet.review_status).toBe("DRAFT_BLOCKED");
    expect(packet.issues.map((issue) => issue.code)).toContain("UNSUPPORTED_PRODUCT_CLAIM");
    expect(packet.issues.map((issue) => issue.code)).toContain("PRICING_MISMATCH");
  });

  it("blocks prohibited language", () => {
    const input = fixture();
    input.candidates[0]!.headline = "Guaranteed results";

    const packet = createCreativeDraftReviewPacket(input);

    expect(packet.issues.map((issue) => issue.code)).toContain("PROHIBITED_CLAIM");
  });

  it("blocks prices or offers that expire before the paid flight ends", () => {
    const input = fixture();
    input.approved_product_facts[1]!.valid_until = "2026-09-04T09:00:00.000Z";

    const packet = createCreativeDraftReviewPacket(input);

    expect(packet.issues.map((issue) => issue.code)).toContain("STALE_OFFER");
  });

  it("blocks a customer segment outside the reviewed audience", () => {
    const input = fixture();
    input.candidates[0]!.customer_segment_fact_ids = ["claim-1"];

    const packet = createCreativeDraftReviewPacket(input);

    expect(packet.issues.map((issue) => issue.code)).toContain("WRONG_CUSTOMER_SEGMENT");
  });
});
