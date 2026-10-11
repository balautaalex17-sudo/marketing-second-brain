"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { currentReviewCandidate, loadBusinessBrief } from "@/lib/operator/business-service";
import {
  confirmProductFactFromEvidence,
  reviewProductCandidate,
} from "@/lib/product-brain/confirmation-service";
import type { CandidateActionState } from "@/components/operator/business/candidate-review";

function value(data: FormData, name: string) {
  const item = data.get(name);
  return typeof item === "string" ? item.trim() : "";
}

function boundedError(error: unknown) {
  if (error instanceof z.ZodError) return "Check the required fields and try again.";
  if (error instanceof Error && /unavailable|refresh|changed|not available/i.test(error.message))
    return error.message;
  return "The review could not be saved. Refresh and try again.";
}

export async function reviewProductCandidateAction(
  _previous: CandidateActionState,
  data: FormData,
): Promise<CandidateActionState> {
  const correctedValue = value(data, "correctedValue");
  try {
    const businessId = z.string().uuid().parse(value(data, "businessId"));
    const candidateId = z.string().uuid().parse(value(data, "candidateId"));
    const disposition = z
      .enum(["CONFIRM", "CORRECT", "REJECT", "LEAVE_UNKNOWN"])
      .parse(value(data, "disposition"));
    const snapshot = value(data, "candidateSnapshot");
    const candidate = await currentReviewCandidate(businessId, candidateId);
    if (!candidate || candidate.kind !== "EXTRACTION_CANDIDATE")
      throw new Error(
        "This candidate is no longer pending for this business. Refresh the brief before reviewing it.",
      );
    if (
      snapshot !== `${candidate.id}:${candidate.reviewStatus}:${candidate.reviewedAt ?? "pending"}`
    ) {
      throw new Error(
        "This candidate changed in another session. Review the latest source before deciding.",
      );
    }
    if (disposition === "CORRECT" && !correctedValue) {
      return {
        status: "error",
        message: "Add the corrected statement before saving.",
        correctedValue,
      };
    }
    await reviewProductCandidate({
      candidateId,
      disposition,
      ...(disposition === "CORRECT" ? { correctedValue: { statement: correctedValue } } : {}),
    });
    revalidatePath(`/app/businesses/${businessId}/brief`);
    revalidatePath(`/app/businesses/${businessId}/memory`);
    revalidatePath(`/app/businesses/${businessId}/reviews`);
    return {
      status: "success",
      message: "Review saved. No canonical fact was changed.",
      correctedValue,
    };
  } catch (error) {
    return { status: "error", message: boundedError(error), correctedValue };
  }
}

export async function confirmProductFactAction(
  _previous: CandidateActionState,
  data: FormData,
): Promise<CandidateActionState> {
  try {
    const businessId = z.string().uuid().parse(value(data, "businessId"));
    const evidenceId = z.string().uuid().parse(value(data, "evidenceId"));
    const brief = await loadBusinessBrief(businessId);
    if (
      !brief.product ||
      !brief.product.factConfirmationQueue.some(
        (record) => record.promotionEvidenceId === evidenceId,
      )
    ) {
      throw new Error(
        "This evidence is no longer eligible for fact promotion. Refresh the brief first.",
      );
    }
    await confirmProductFactFromEvidence({
      evidenceId,
      factKey: z.string().trim().min(1).max(200).parse(value(data, "factKey")),
      label: z.string().trim().min(1).max(300).parse(value(data, "label")),
    });
    revalidatePath(`/app/businesses/${businessId}/brief`);
    revalidatePath(`/app/businesses/${businessId}/memory`);
    return { status: "success", message: "Canonical fact confirmed from the selected evidence." };
  } catch (error) {
    return { status: "error", message: boundedError(error) };
  }
}
