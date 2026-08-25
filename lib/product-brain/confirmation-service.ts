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
    functionName: "load_product_confirmation_records" | "review_product_brain_candidate",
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
  archivedAt: z.string().datetime().nullable().optional(),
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
