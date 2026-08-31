import "server-only";

import { z } from "zod";

import { requireUser } from "@/lib/auth/require-user";
import {
  boundedOperationalDuration,
  asBestEffortOperationalReporter,
  projectDataErasureStatus,
  reportOperationally,
  sumDeletedRecordCounts,
  type OperationalReporter,
} from "@/lib/observability";
import { createSupabaseServerClient } from "@/lib/supabase/server";

interface ProductBrainLifecycleRpcClient {
  rpc(
    functionName: "export_product_brain_business" | "erase_product_brain_business",
    args: Readonly<Record<string, unknown>>,
  ): PromiseLike<{
    readonly data: unknown;
    readonly error: { readonly code?: string; readonly message: string } | null;
  }>;
}

const erasureReceiptSchema = z.object({
  deletion_id: z.string().uuid(),
  status: z.literal("ERASED"),
  deleted_counts: z.record(z.string(), z.number().int().nonnegative()),
  audit_receipt_retained: z.literal(true),
});

export interface ProductBrainLifecycleDependencies {
  readonly operationalReporter?: OperationalReporter;
  readonly clockMs?: () => number;
}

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

export async function eraseProductBrainBusiness(
  input: {
    readonly businessId: string;
    readonly confirmation: string;
  },
  dependencies: ProductBrainLifecycleDependencies = {},
) {
  await requireUser();
  const reporter = asBestEffortOperationalReporter(dependencies.operationalReporter);
  const clockMs = dependencies.clockMs ?? Date.now;
  const startedAtMs = clockMs();
  const values = z
    .object({ businessId: z.string().uuid(), confirmation: z.string().trim() })
    .parse(input);
  const correlationReference = `business-erasure:${values.businessId}`;
  await reportOperationally(reporter, () => ({
    correlationReference,
    stage: "ERASE",
    versionRefs: ["product-brain-business-export-v1"],
    signal: projectDataErasureStatus({
      status: "STARTED",
      deletedRecordCount: 0,
      auditReceiptRetained: false,
    }),
  }));
  const result = await (
    await client()
  ).rpc("erase_product_brain_business", {
    p_business_id: values.businessId,
    p_confirmation: values.confirmation,
  });
  if (result.error) {
    const denied = ["42501", "PGRST301"].includes(result.error.code ?? "");
    await reportOperationally(reporter, () => ({
      correlationReference,
      stage: "TERMINAL",
      versionRefs: ["product-brain-business-export-v1"],
      signal: projectDataErasureStatus({
        status: denied ? "DENIED" : "FAILED",
        deletedRecordCount: 0,
        auditReceiptRetained: false,
        durationMs: boundedOperationalDuration(startedAtMs, clockMs()),
        reasonCode: denied ? "BUSINESS_ERASURE_ACCESS_DENIED" : "BUSINESS_ERASURE_FAILED",
      }),
    }));
    throw new Error(`Business erasure failed: ${result.error.message}`);
  }
  let receipt: z.infer<typeof erasureReceiptSchema>;
  try {
    receipt = erasureReceiptSchema.parse(result.data);
  } catch (error) {
    await reportOperationally(reporter, () => ({
      correlationReference,
      stage: "TERMINAL",
      versionRefs: ["product-brain-business-export-v1"],
      signal: projectDataErasureStatus({
        status: "FAILED",
        deletedRecordCount: 0,
        auditReceiptRetained: false,
        durationMs: boundedOperationalDuration(startedAtMs, clockMs()),
        reasonCode: "BUSINESS_ERASURE_RECEIPT_INVALID",
      }),
    }));
    throw error;
  }
  await reportOperationally(reporter, () => ({
    correlationReference,
    stage: "TERMINAL",
    versionRefs: ["product-brain-business-export-v1"],
    signal: projectDataErasureStatus({
      status: "SUCCEEDED",
      deletedRecordCount: sumDeletedRecordCounts(receipt.deleted_counts),
      auditReceiptRetained: receipt.audit_receipt_retained,
      durationMs: boundedOperationalDuration(startedAtMs, clockMs()),
    }),
  }));
  return receipt;
}
