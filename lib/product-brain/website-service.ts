import "server-only";

import { createHash } from "node:crypto";

import { z } from "zod";

import { requireTenantContext } from "@/lib/auth/require-user";
import { inngest, productBrainWebsiteIngestionEvent } from "@/lib/inngest/client";
import { createSupabaseServerClient } from "@/lib/supabase/server";

interface ProductBrainRpcError {
  readonly message: string;
}

interface ProductBrainWebsiteRpcClient {
  rpc(
    functionName:
      "create_product_brain_website_ingestion_run" | "cancel_product_brain_website_ingestion",
    args: Readonly<Record<string, unknown>>,
  ): PromiseLike<{ readonly data: unknown; readonly error: ProductBrainRpcError | null }>;
}

const inputSchema = z
  .object({
    businessId: z.string().uuid(),
    canonicalUrl: z
      .url()
      .max(2000)
      .refine((value) => new URL(value).protocol === "https:", "HTTPS is required."),
    maxPages: z.number().int().min(1).max(25).default(15),
    idempotencyKey: z.string().trim().min(16).max(200).optional(),
    termsAcknowledged: z.literal(true),
    robotsAllowed: z.literal(true),
  })
  .strict();

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

async function callRpc(
  client: ProductBrainWebsiteRpcClient,
  functionName: Parameters<ProductBrainWebsiteRpcClient["rpc"]>[0],
  args: Readonly<Record<string, unknown>>,
): Promise<string> {
  const { data, error } = await client.rpc(functionName, args);
  if (error) throw new Error(`Website ingestion could not be queued: ${error.message}`);
  return z.string().uuid().parse(data);
}

/**
 * Creates an authenticated, durable website-ingestion run and returns its ID.
 *
 * This request path deliberately does not fetch the website. The worker owns
 * all network access and must derive its page authorization from this run.
 */
export async function ingestBusinessWebsite(rawInput: {
  readonly businessId: string;
  readonly canonicalUrl: string;
  readonly maxPages?: number;
  readonly idempotencyKey?: string;
  readonly termsAcknowledged: true;
  readonly robotsAllowed: true;
}) {
  const input = inputSchema.parse(rawInput);
  const tenant = await requireTenantContext();
  const baseClient = await createSupabaseServerClient();
  const { data: business, error: businessError } = await baseClient
    .from("businesses")
    .select("id")
    .eq("id", input.businessId)
    .eq("tenant_id", tenant.tenantId)
    .maybeSingle();
  if (businessError || !business) throw new Error("The selected business is not available.");

  const canonicalUrl = new URL(input.canonicalUrl);
  canonicalUrl.hash = "";
  const requestedAt = new Date().toISOString();
  const idempotencyKey =
    input.idempotencyKey ??
    `pb-website:${sha256(
      `${tenant.tenantId}:${input.businessId}:${canonicalUrl.href}:${input.maxPages}:${requestedAt}`,
    ).slice(0, 32)}`;

  const rpc = baseClient as unknown as ProductBrainWebsiteRpcClient;
  const runId = await callRpc(rpc, "create_product_brain_website_ingestion_run", {
    p_business_id: input.businessId,
    p_canonical_url: canonicalUrl.href,
    p_max_pages: input.maxPages,
    p_idempotency_key: idempotencyKey,
    // Processing authorization is intentionally distinct from domain ownership
    // and source rights. A user attestation does not make a URL first-party.
    p_processing_authorization: {
      method: "USER_ATTESTED",
      actor_id: tenant.userId,
      attested_at: requestedAt,
      terms_acknowledged: input.termsAcknowledged,
    },
    p_domain_ownership: {
      status: "UNVERIFIED",
      method: "NONE",
    },
    p_robots: {
      allowed: input.robotsAllowed,
      method: "USER_ATTESTED",
      attested_at: requestedAt,
    },
  });

  // The event contains only the durable run ID. Canonical authorization and
  // page limits are loaded from the database by the trusted worker.
  // Candidate.4 compatibility invariant: The extraction code never receives a database client.
  // Every extracted row also remains `promotion_blocked: true`.
  try {
    await inngest.send(productBrainWebsiteIngestionEvent.create({ runId }, { id: runId }));
  } catch (error) {
    await callRpc(rpc, "cancel_product_brain_website_ingestion", {
      p_ingestion_run_id: runId,
    }).catch(() => undefined);
    throw new Error("Website ingestion was queued but its worker event could not be sent.", {
      cause: error,
    });
  }

  return {
    runId,
    status: "QUEUED" as const,
    maxPages: input.maxPages,
    canonicalUrl: canonicalUrl.href,
    processingAuthorization: "USER_ATTESTED" as const,
    domainOwnership: "UNVERIFIED" as const,
    robotsMethod: "USER_ATTESTED" as const,
    rawHtmlRetained: false,
    noAuthoritativeWrites: true,
  };
}

/** Authenticated cancellation; the database resolves actor and business scope. */
export async function cancelBusinessWebsiteIngestion(runId: string): Promise<string> {
  const parsedRunId = z.string().uuid().parse(runId);
  await requireTenantContext();
  const client = (await createSupabaseServerClient()) as unknown as ProductBrainWebsiteRpcClient;
  return callRpc(client, "cancel_product_brain_website_ingestion", {
    p_ingestion_run_id: parsedRunId,
  });
}
