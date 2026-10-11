import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { requireUser, createSupabaseServerClient } = vi.hoisted(() => ({
  requireUser: vi.fn(),
  createSupabaseServerClient: vi.fn(),
}));

vi.mock("@/lib/auth/require-user", () => ({ requireUser }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient }));

import {
  confirmProductFactFromEvidence,
  loadProductConfirmationExperience,
  reviewProductCandidate,
} from "@/lib/product-brain/confirmation-service";

const businessId = "20000000-0000-4000-8000-000000000001";
const candidateId = "20000000-0000-4000-8000-000000000002";
const evidenceId = "20000000-0000-4000-8000-000000000003";
const factId = "20000000-0000-4000-8000-000000000004";

function client() {
  return {
    rpc: vi.fn(async (name: string) => {
      if (name === "review_product_brain_candidate") return { data: candidateId, error: null };
      if (name === "confirm_product_fact_from_evidence") return { data: factId, error: null };
      if (name === "load_product_confirmation_records") {
        return {
          data: [
            {
              id: candidateId,
              kind: "EXTRACTION_CANDIDATE",
              title: "PRICING: $10",
              value: { value: "$10" },
              reviewStatus: "PENDING_REVIEW",
              confirmationEvidenceId: evidenceId,
            },
          ],
          error: null,
        };
      }
      throw new Error(`Unexpected RPC ${name}`);
    }),
  };
}

describe("Product Brain confirmation service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireUser.mockResolvedValue({ id: "20000000-0000-4000-8000-000000000005" });
    createSupabaseServerClient.mockResolvedValue(client());
  });

  it("keeps candidate confirmation separate from fact confirmation", async () => {
    await expect(reviewProductCandidate({ candidateId, disposition: "CONFIRM" })).resolves.toBe(
      candidateId,
    );
    const reviewClient = await createSupabaseServerClient.mock.results[0].value;
    expect(reviewClient.rpc).toHaveBeenCalledWith("review_product_brain_candidate", {
      p_candidate_id: candidateId,
      p_disposition: "CONFIRM",
      p_corrected_value: null,
    });
    expect(reviewClient.rpc).not.toHaveBeenCalledWith(
      "confirm_product_fact_from_evidence",
      expect.anything(),
    );
  });

  it("uses the owner/admin RPC for explicit fact confirmation", async () => {
    await expect(
      confirmProductFactFromEvidence({
        evidenceId,
        factKey: "published_price",
        label: "Published price",
      }),
    ).resolves.toBe(factId);
    const factClient = await createSupabaseServerClient.mock.results[0].value;
    expect(factClient.rpc).toHaveBeenCalledWith("confirm_product_fact_from_evidence", {
      p_evidence_id: evidenceId,
      p_fact_key: "published_price",
      p_label: "Published price",
      p_subject_entity_id: null,
    });
  });

  it("preserves confirmation evidence metadata in the review experience", async () => {
    const experience = await loadProductConfirmationExperience(businessId);
    expect(experience.reviewQueue[0]).toMatchObject({ confirmationEvidenceId: evidenceId });
  });

  it.each(["2026-09-16T13:55:04.135161+00:00", "2026-09-16T16:55:04.135161+03:00"])(
    "loads reviewed records with the database timestamp %s",
    async (reviewedAt) => {
      createSupabaseServerClient.mockResolvedValue({
        rpc: vi.fn().mockResolvedValue({
          error: null,
          data: [
            {
              id: candidateId,
              kind: "EXTRACTION_CANDIDATE",
              title: "Owner-reviewed product evidence",
              value: { statement: "An owner-reviewed statement" },
              reviewStatus: "APPROVED",
              promotionEvidenceId: evidenceId,
              reviewedAt,
              archivedAt: null,
            },
            {
              id: factId,
              kind: "FACT",
              title: "Archived evidence",
              value: {},
              reviewStatus: "ARCHIVED",
              archivedAt: reviewedAt,
            },
          ],
        }),
      });

      const experience = await loadProductConfirmationExperience(businessId);
      expect(experience.factConfirmationQueue).toEqual([
        expect.objectContaining({ id: candidateId, reviewedAt }),
      ]);
      expect(experience.whatIKnow).toEqual([]);
    },
  );

  it("rejects malformed fact confirmations before calling the authority boundary", async () => {
    await expect(
      confirmProductFactFromEvidence({ evidenceId, factKey: "", label: "Price" }),
    ).rejects.toThrow();
    expect(requireUser).not.toHaveBeenCalled();
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
  });
});
