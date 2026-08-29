import "server-only";

import { z } from "zod";

import { requireUser } from "@/lib/auth/require-user";
import { createSupabaseServerClient } from "@/lib/supabase/server";

interface ProductBrainLifecycleRpcClient {
  rpc(
    functionName: "export_product_brain_business" | "erase_product_brain_business",
    args: Readonly<Record<string, unknown>>,
  ): PromiseLike<{ readonly data: unknown; readonly error: { readonly message: string } | null }>;
}

const erasureReceiptSchema = z.object({
  deletion_id: z.string().uuid(),
  status: z.literal("ERASED"),
  deleted_counts: z.record(z.string(), z.number().int().nonnegative()),
  audit_receipt_retained: z.literal(true),
});

async function client(): Promise<ProductBrainLifecycleRpcClient> {
  return (await createSupabaseServerClient()) as unknown as ProductBrainLifecycleRpcClient;
}

export async function exportProductBrainBusiness(businessId: string): Promise<unknown> {
  await requireUser();
  const parsedBusinessId = z.string().uuid().parse(businessId);
  const result = await (
    await client()
  ).rpc("export_product_brain_business", {
    p_business_id: parsedBusinessId,
  });
  if (result.error) throw new Error(`Business export failed: ${result.error.message}`);
  return result.data;
}

export async function eraseProductBrainBusiness(input: {
  readonly businessId: string;
  readonly confirmation: string;
}) {
  await requireUser();
  const values = z
    .object({ businessId: z.string().uuid(), confirmation: z.string().trim() })
    .parse(input);
  const result = await (
    await client()
  ).rpc("erase_product_brain_business", {
    p_business_id: values.businessId,
    p_confirmation: values.confirmation,
  });
  if (result.error) throw new Error(`Business erasure failed: ${result.error.message}`);
  return erasureReceiptSchema.parse(result.data);
}
