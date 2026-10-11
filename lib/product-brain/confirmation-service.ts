import "server-only";

import { z } from "zod";

import { requireUser } from "@/lib/auth/require-user";
import {
  buildProductConfirmationExperience,
  type ProductConfirmationExperience,
  type ProductConfirmationRecord,
  type ProductReviewAction,
} from "@/lib/product-brain/confirmation-queue";
import { createSupabaseServerClient } from "@/lib/supabase/server";

interface ProductBrainRpcError {
  readonly message: string;
}

interface ProductBrainConfirmationRpcClient {
  rpc(
    functionName:
      | "load_product_confirmation_records"
      | "review_product_brain_candidate"
      | "confirm_product_fact_from_evidence",
    args: Readonly<Record<string, unknown>>,
  ): PromiseLike<{ readonly data: unknown; readonly error: ProductBrainRpcError | null }>;
}

const confirmationRecordSchema = z.object({
  id: z.string().uuid(),
  kind: z.enum(["FACT", "HYPOTHESIS", "UNKNOWN", "EXTRACTION_CANDIDATE"]),
  title: z.string().trim().min(1).max(500),
  value: z.unknown(),
  reviewStatus: z.enum(["PENDING_REVIEW", "APPROVED", "REJECTED", "ARCHIVED"]),
  consequence: z.number().min(0).max(1).optional(),
  sourceWeakness: z.number().min(0).max(1).optional(),
  uncertainty: z.number().min(0).max(1).optional(),
  conflict: z.boolean().optional(),
  decisionRelevance: z.number().min(0).max(1).optional(),
  blocking: z.boolean().optional(),
  archivedAt: z.string().datetime({ offset: true }).nullable().optional(),
  candidateStatus: z.string().optional(),
  confirmationEvidenceId: z.string().uuid().nullable().optional(),
  correctionEvidenceId: z.string().uuid().nullable().optional(),
  promotionEvidenceId: z.string().uuid().nullable().optional(),
  reviewerId: z.string().uuid().nullable().optional(),
  reviewedAt: z.string().datetime({ offset: true }).nullable().optional(),
  authorityCeiling: z.string().optional(),
  promotionAllowed: z.boolean().optional(),
  promotionReason: z.string().optional(),
  freshness: z.string().optional(),
  source: z.record(z.string(), z.unknown()).optional(),
});

const reviewInputSchema = z
  .object({
    candidateId: z.string().uuid(),
    disposition: z.enum(["CONFIRM", "CORRECT", "REJECT", "LEAVE_UNKNOWN"]),
    correctedValue: z.record(z.string(), z.unknown()).optional(),
  })
  .superRefine((value, context) => {
    if (value.disposition === "CORRECT" && !value.correctedValue) {
      context.addIssue({
        code: "custom",
        message: "A correction needs a corrected value.",
        path: ["correctedValue"],
      });
    }
  });

async function rpcClient(): Promise<ProductBrainConfirmationRpcClient> {
  return (await createSupabaseServerClient()) as unknown as ProductBrainConfirmationRpcClient;
}

export async function loadProductConfirmationExperience(
  businessId: string,
): Promise<ProductConfirmationExperience> {
  const parsedBusinessId = z.string().uuid().parse(businessId);
  await requireUser();
  const client = await rpcClient();
  const { data, error } = await client.rpc("load_product_confirmation_records", {
    p_business_id: parsedBusinessId,
  });
  if (error) throw new Error(`Product review could not be loaded: ${error.message}`);
  const records: readonly ProductConfirmationRecord[] = z
    .array(confirmationRecordSchema)
    .parse(data);
  return buildProductConfirmationExperience(records);
}

export async function reviewProductCandidate(input: {
  readonly candidateId: string;
  readonly disposition: ProductReviewAction;
  readonly correctedValue?: Readonly<Record<string, unknown>>;
}): Promise<string> {
  const values = reviewInputSchema.parse(input);
  await requireUser();
  const client = await rpcClient();
  const { data, error } = await client.rpc("review_product_brain_candidate", {
    p_candidate_id: values.candidateId,
    p_disposition: values.disposition,
    p_corrected_value: values.correctedValue ?? null,
  });
  if (error) throw new Error(`Product candidate could not be reviewed: ${error.message}`);
  return z.string().uuid().parse(data);
}

const factConfirmationInputSchema = z.object({
  evidenceId: z.string().uuid(),
  factKey: z.string().trim().min(1).max(200),
  label: z.string().trim().min(1).max(300),
  subjectEntityId: z.string().uuid().optional(),
});

/**
 * Promotes already-recorded evidence into a canonical business fact through
 * the owner/admin RPC. Candidate review never calls this function.
 */
export async function confirmProductFactFromEvidence(input: {
  readonly evidenceId: string;
  readonly factKey: string;
  readonly label: string;
  readonly subjectEntityId?: string;
}): Promise<string> {
  const values = factConfirmationInputSchema.parse(input);
  await requireUser();
  const client = await rpcClient();
  const { data, error } = await client.rpc("confirm_product_fact_from_evidence", {
    p_evidence_id: values.evidenceId,
    p_fact_key: values.factKey,
    p_label: values.label,
    p_subject_entity_id: values.subjectEntityId ?? null,
  });
  if (error) throw new Error(`Product fact could not be confirmed: ${error.message}`);
  return z.string().uuid().parse(data);
}

// Concise alias for server actions and UI callers.
export const confirmProductFact = confirmProductFactFromEvidence;
